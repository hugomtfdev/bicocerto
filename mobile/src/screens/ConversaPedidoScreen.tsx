import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError, apiFetch } from "../lib/api";
import { ui } from "../lib/ui";
import type { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "ConversaPedido">;

interface Mensagem {
  id: string;
  autor_id: string;
  texto: string;
  criado_em: string;
}

function mesclarMensagens(atuais: Mensagem[], novas: Mensagem[]): Mensagem[] {
  const ids = new Set(atuais.map((mensagem) => mensagem.id));
  const adicionadas = novas.filter((mensagem) => !ids.has(mensagem.id));
  return adicionadas.length ? [...atuais, ...adicionadas].sort((a, b) =>
    b.criado_em.localeCompare(a.criado_em) || b.id.localeCompare(a.id)
  ) : atuais;
}

export default function ConversaPedidoScreen({ route }: Props) {
  const { pedidoId, meuId } = route.params;
  const caminho = `/api/service-requests/${pedidoId}/messages`;
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState("");
  const [pronto, setPronto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroConsulta, setErroConsulta] = useState<string | null>(null);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const envioEmCurso = useRef(false);

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let cursor: string | undefined;

    async function atualizar() {
      const url = cursor ? `${caminho}?depois_de=${encodeURIComponent(cursor)}` : caminho;
      try {
        const novas = await apiFetch<Mensagem[]>(url, { signal: controller.signal });
        if (controller.signal.aborted) return;
        cursor = novas.at(-1)?.criado_em ?? cursor;
        setMensagens((atuais) => mesclarMensagens(atuais, novas));
        setErroConsulta(null);
        setPronto(true);
      } catch (erro) {
        if (controller.signal.aborted) return;
        const indisponivel = erro instanceof ApiError && erro.status === 409;
        setErroConsulta(indisponivel
          ? "A conversa está indisponível para o status atual do pedido."
          : erro instanceof Error ? erro.message : "Erro ao carregar mensagens.");
        setPronto(false);
        if (erro instanceof ApiError && [401, 403, 404, 409].includes(erro.status)) {
          setMensagens([]);
          return;
        }
      }
      timer = setTimeout(atualizar, 4000);
    }

    void atualizar();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [caminho]));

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
    <SafeAreaView edges={["left", "right", "bottom"]} style={[ui.tela, styles.container]}>
      <Text>Combine valor, horário e endereço com a outra pessoa.</Text>
      {erroConsulta && <Text accessibilityRole="alert" style={ui.erro}>{erroConsulta}</Text>}
      <FlatList
        style={styles.lista}
        data={mensagens}
        inverted={mensagens.length > 0}
        keyExtractor={(mensagem) => mensagem.id}
        contentContainerStyle={styles.mensagens}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={!erroConsulta ? (
          <Text>{pronto ? "Nenhuma mensagem ainda." : "Carregando mensagens…"}</Text>
        ) : null}
        renderItem={({ item }) => (
          <View style={[ui.card, item.autor_id === meuId && ui.selecionado]}>
            <Text style={ui.rotulo}>{item.autor_id === meuId ? "Você" : "Outra pessoa"}</Text>
            <Text>{item.texto}</Text>
          </View>
        )}
      />
      {erroEnvio && <Text accessibilityRole="alert" style={ui.erro}>{erroEnvio}</Text>}
      <TextInput
        accessibilityLabel="Mensagem"
        style={[ui.campo, styles.campo]}
        placeholder="Escreva uma mensagem"
        value={texto}
        onChangeText={setTexto}
        editable={pronto && !enviando}
        multiline
        maxLength={1000}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: desabilitado }}
        style={[ui.botao, desabilitado && styles.desabilitado]}
        disabled={desabilitado}
        onPress={enviar}
      >
        <Text style={ui.textoBotao}>{enviando ? "Enviando…" : "Enviar mensagem"}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
  lista: { flex: 1 },
  mensagens: { gap: 8 },
  campo: { maxHeight: 120 },
  desabilitado: { opacity: 0.55 },
});
