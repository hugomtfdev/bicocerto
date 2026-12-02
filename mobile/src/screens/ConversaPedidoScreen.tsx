import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { FlatList, useWindowDimensions, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Acao from "../components/Acao";
import BalaoMensagem from "../components/BalaoMensagem";
import Icone from "../components/Icone";
import { PresencaDaConversa } from "../components/Presenca";
import { ApiError, apiFetch } from "../lib/api";
import { useChatTempoReal, type MensagemRealtime } from "../lib/realtime";
import { cores, ui } from "../lib/ui";
import type { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "ConversaPedido">;

interface Mensagem {
  id: string;
  autor_id: string;
  texto: string;
  criado_em: string;
}

const formatoDia = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long" });
const formatoDiaComAno = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

function mesclarMensagens(atuais: Mensagem[], novas: Mensagem[]): Mensagem[] {
  const ids = new Set(atuais.map((mensagem) => mensagem.id));
  const adicionadas = novas.filter((mensagem) => !ids.has(mensagem.id));
  return adicionadas.length ? [...atuais, ...adicionadas].sort((a, b) =>
    b.criado_em.localeCompare(a.criado_em) || b.id.localeCompare(a.id)
  ) : atuais;
}

export default function ConversaPedidoScreen({ navigation, route }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const compacto = (width - left - right) / fontScale < 320;
  const { pedidoId, meuId, nome, descricao } = route.params;
  const partesNome = nome.trim().split(/\s+/);
  const iniciais = (partesNome.length > 1 ? [partesNome[0], partesNome[partesNome.length - 1]] : partesNome)
    .map((parte) => Array.from(parte)[0] ?? "").join("").toLocaleUpperCase("pt-BR");
  const isFocused = useIsFocused();
  const caminho = `/api/service-requests/${pedidoId}/messages`;
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState("");
  const [campoEmFoco, setCampoEmFoco] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroConsulta, setErroConsulta] = useState<string | null>(null);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const envioEmCurso = useRef(false);
  const cursorRef = useRef<string | undefined>(undefined);

  // Como a FlatList é invertida e `mensagens` fica em ordem decrescente,
  // a mensagem mais recente está no índice 0.
  useEffect(() => {
    if (mensagens.length > 0) {
      cursorRef.current = mensagens[0].criado_em;
    }
  }, [mensagens]);

  const consultarMensagens = useCallback(async (signal?: AbortSignal) => {
    const cursor = cursorRef.current;
    const url = cursor ? `${caminho}?depois_de=${encodeURIComponent(cursor)}` : caminho;
    try {
      const novas = await apiFetch<Mensagem[]>(url, signal ? { signal } : undefined);
      if (signal?.aborted) return;
      if (novas.length > 0) {
        cursorRef.current = novas[novas.length - 1].criado_em;
      }
      setMensagens((atuais) => mesclarMensagens(atuais, novas));
      setErroConsulta(null);
      setPronto(true);
    } catch (erro) {
      if (signal?.aborted) return;
      const indisponivel = erro instanceof ApiError && erro.status === 409;
      setErroConsulta(indisponivel
        ? "A conversa está indisponível para o status atual do pedido."
        : erro instanceof Error ? erro.message : "Erro ao carregar mensagens.");
      setPronto(false);
      if (erro instanceof ApiError && [401, 403, 404, 409].includes(erro.status)) {
        setMensagens([]);
      }
    }
  }, [caminho]);

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    void consultarMensagens(controller.signal);
    return () => {
      controller.abort();
    };
  }, [consultarMensagens]));

  const aoReceberMensagem = useCallback((nova: MensagemRealtime) => {
    setMensagens((atuais) => mesclarMensagens(atuais, [nova]));
  }, []);

  const sincronizarDelta = useCallback(() => {
    void consultarMensagens();
  }, [consultarMensagens]);

  useChatTempoReal({
    solicitacaoId: pedidoId,
    ativo: isFocused && pronto,
    onNovaMensagem: aoReceberMensagem,
    onReconectar: sincronizarDelta,
  });

  async function enviar() {
    const mensagem = texto.trim();
    if (!pronto || !mensagem || envioEmCurso.current) return;
    envioEmCurso.current = true;
    setEnviando(true);
    setErroEnvio(null);
    try {
      const criada = await apiFetch<Mensagem>(caminho, {
        method: "POST",
        body: JSON.stringify({ texto: mensagem }),
      });
      setMensagens((atuais) => mesclarMensagens(atuais, [criada]));
      setTexto("");
    } catch (erro) {
      setErroEnvio(erro instanceof Error ? erro.message : "Erro ao enviar mensagem.");
    } finally {
      envioEmCurso.current = false;
      setEnviando(false);
    }
  }

  const desabilitado = !pronto || enviando || !texto.trim();

  return (
    <SafeAreaView edges={["left", "right"]} style={ui.tela}>
      {isFocused && <StatusBar style="dark" />}
      <KeyboardAvoidingView style={ui.tela} behavior="padding">
        <SafeAreaView edges={["top"]} style={styles.topo}>
          <View style={styles.cabecalho}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voltar"
              onPress={() => navigation.goBack()}
              style={({ pressed }) => [styles.voltar, pressed && styles.pressionado]}
            >
              <Icone nome="voltar" cor={cores.texto} />
            </Pressable>
            <View style={styles.avatar} importantForAccessibility="no-hide-descendants">
              <Text style={styles.iniciais} allowFontScaling={false}>{iniciais}</Text>
            </View>
            <View style={styles.interlocutor}>
              <Text accessibilityRole="header" numberOfLines={2} style={styles.nome}>{nome}</Text>
              {isFocused && pronto && <PresencaDaConversa pedidoId={pedidoId} />}
            </View>
          </View>
        </SafeAreaView>

        <View accessible accessibilityLabel={`Pedido. ${descricao}`} style={styles.contexto}>
          <View style={styles.iconePedido}><Icone nome="pedidos" tamanho={20} /></View>
          <View style={styles.resumo}>
            <Text style={styles.rotuloPedido}>Pedido</Text>
            <Text style={styles.descricaoPedido} numberOfLines={2}>{descricao}</Text>
          </View>
        </View>

        {!!erroConsulta && <Text accessibilityRole="alert" style={[ui.erro, styles.erroConsulta]}>{erroConsulta}</Text>}
        <FlatList
          style={styles.lista}
          data={mensagens}
          inverted={mensagens.length > 0}
          keyExtractor={(mensagem) => mensagem.id}
          contentContainerStyle={[styles.mensagens, mensagens.length === 0 && styles.listaVazia]}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={!erroConsulta ? (
            <Text style={styles.legenda}>{pronto ? "Nenhuma mensagem ainda." : "Carregando mensagens…"}</Text>
          ) : null}
          renderItem={({ item, index }) => {
            const data = new Date(item.criado_em);
            const maisAntiga = mensagens[index + 1];
            // A lista invertida exibe o separador acima da mensagem mais antiga de cada dia.
            const iniciaDia = !Number.isNaN(data.getTime())
              && (!maisAntiga || new Date(maisAntiga.criado_em).toDateString() !== data.toDateString());
            const proprio = item.autor_id === meuId;
            return (
              <View style={styles.grupoMensagem}>
                {iniciaDia && (
                  <Text style={styles.data}>
                    {(data.getFullYear() === new Date().getFullYear() ? formatoDia : formatoDiaComAno).format(data)}
                  </Text>
                )}
                <BalaoMensagem
                  autor={proprio ? "Você" : nome}
                  texto={item.texto}
                  criadoEm={data}
                  proprio={proprio}
                  compacto={compacto}
                />
              </View>
            );
          }}
        />

        <SafeAreaView edges={{ bottom: "maximum" }} style={styles.rodape}>
          {!!erroEnvio && <Text accessibilityRole="alert" style={ui.erro}>{erroEnvio}</Text>}
          <View style={[styles.compositor, compacto && styles.compositorEmpilhado]}>
            <TextInput
              accessibilityLabel="Mensagem"
              style={[styles.campo, !compacto && styles.campoNaLinha, campoEmFoco && styles.campoEmFoco]}
              placeholder="Escreva uma mensagem"
              placeholderTextColor={cores.textoApoio}
              underlineColorAndroid="transparent"
              value={texto}
              onChangeText={setTexto}
              onFocus={() => setCampoEmFoco(true)}
              onBlur={() => setCampoEmFoco(false)}
              editable={pronto && !enviando}
              multiline
              maxLength={1000}
            />
            <Acao
              variante="primaria"
              texto={enviando ? "Enviando…" : "Enviar"}
              disabled={desabilitado}
              onPress={() => void enviar()}
            />
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topo: { backgroundColor: cores.superficie, borderBottomWidth: 1, borderColor: cores.borda },
  cabecalho: {
    flexDirection: "row", alignItems: "center", columnGap: 10, paddingHorizontal: 16, paddingVertical: 8,
  },
  voltar: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: cores.fundoContexto },
  pressionado: { opacity: 0.65 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: cores.selecao },
  iniciais: { fontSize: 14, fontWeight: "700", color: cores.textoVerde },
  interlocutor: { flex: 1, minWidth: 0, gap: 2 },
  nome: { fontSize: 20, fontWeight: "700", color: cores.texto },
  contexto: {
    flexDirection: "row", alignItems: "center", columnGap: 10, marginHorizontal: 20, marginTop: 12,
    marginBottom: 4, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, backgroundColor: cores.fundoContexto,
  },
  iconePedido: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: cores.selecao },
  resumo: { flex: 1, minWidth: 0, gap: 2 },
  rotuloPedido: { fontSize: 12, color: cores.textoVerde, fontWeight: "500" },
  descricaoPedido: { fontSize: 14, color: cores.texto, fontWeight: "700" },
  erroConsulta: { marginHorizontal: 20, marginVertical: 8 },
  lista: { flex: 1, minHeight: 0 },
  mensagens: { paddingHorizontal: 20, paddingVertical: 10, gap: 8 },
  listaVazia: { flexGrow: 1, justifyContent: "center" },
  grupoMensagem: { gap: 8 },
  data: {
    alignSelf: "center", maxWidth: "100%", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 24,
    overflow: "hidden", backgroundColor: cores.fundoSeletor, color: cores.textoSecundario, fontSize: 12, textAlign: "center",
  },
  legenda: { color: cores.textoSecundario, fontSize: 14, textAlign: "center" },
  rodape: {
    borderTopWidth: 1, borderColor: cores.borda, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10,
    gap: 8, backgroundColor: cores.superficie,
  },
  compositor: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  compositorEmpilhado: { flexDirection: "column", alignItems: "stretch" },
  campo: {
    minHeight: 48, maxHeight: 120, borderWidth: 1, borderColor: cores.bordaCampo, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 10, textAlignVertical: "top", fontSize: 15, color: cores.texto,
    backgroundColor: cores.superficie,
  },
  campoNaLinha: { flex: 1, minWidth: 0 },
  campoEmFoco: { borderColor: cores.acao },
});
