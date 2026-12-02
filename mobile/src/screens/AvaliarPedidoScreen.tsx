import { useRef, useState } from "react";
import { useHeaderHeight } from "@react-navigation/elements";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import Acao from "../components/Acao";
import Icone from "../components/Icone";
import { apiFetch } from "../lib/api";
import { cores, ui } from "../lib/ui";
import type { RootStackParamList } from "../navigation/types";

const NOTAS = [
  { valor: 1, rotulo: "Muito ruim" },
  { valor: 2, rotulo: "Ruim" },
  { valor: 3, rotulo: "Regular" },
  { valor: 4, rotulo: "Bom" },
  { valor: 5, rotulo: "Excelente" },
];
const LIMITE_COMENTARIO = 300;

export default function AvaliarPedidoScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, "AvaliarPedido">) {
  const { pedidoId, nomeTrabalhador, descricao } = route.params;
  const alturaCabecalho = useHeaderHeight();
  const [nota, setNota] = useState<number | null>(null);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const envioEmCurso = useRef(false);
  const notaSelecionada = NOTAS.find(opcao => opcao.valor === nota);

  async function enviar() {
    if (nota === null || envioEmCurso.current) return;
    envioEmCurso.current = true;
    setEnviando(true);
    setErro(null);
    try {
      await apiFetch(`/api/service-requests/${pedidoId}/review`, {
        method: "POST",
        body: JSON.stringify({ nota, comentario: comentario.trim() || null }),
      });
      navigation.goBack();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível enviar a avaliação.");
    } finally {
      envioEmCurso.current = false;
      setEnviando(false);
    }
  }

  return (
    <SafeAreaView edges={["left", "right"]} style={ui.tela}>
      <KeyboardAvoidingView style={ui.tela} behavior="padding" keyboardVerticalOffset={alturaCabecalho}>
        <ScrollView style={ui.tela} contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled">
          <View style={styles.resumo}>
            <Text accessibilityRole="header" style={styles.titulo}>Como foi o atendimento?</Text>
            <View style={styles.profissional}>
              <View style={styles.iconePessoa}><Icone nome="pessoa" tamanho={20} /></View>
              <View style={styles.identidade}>
                <Text style={styles.apoio}>Profissional</Text>
                <Text style={styles.nome}>{nomeTrabalhador}</Text>
              </View>
            </View>
            {!!descricao && <Text style={styles.descricao} numberOfLines={3}>{descricao}</Text>}
          </View>

          <View style={[ui.card, styles.painel]}>
            <Text accessibilityRole="header" style={styles.tituloSecao}>Sua nota</Text>
            <View accessibilityRole="radiogroup" style={styles.notas}>
              {NOTAS.map(({ valor, rotulo }) => {
                const selecionada = nota === valor;
                return (
                  <Pressable
                    key={valor}
                    accessibilityRole="radio"
                    accessibilityLabel={`Nota ${valor} de 5, ${rotulo}`}
                    accessibilityState={{ checked: selecionada, disabled: enviando }}
                    disabled={enviando}
                    onPress={() => setNota(valor)}
                    style={({ pressed }) => [styles.opcao, selecionada && styles.opcaoSelecionada, pressed && styles.pressionada]}
                  >
                    <Icone nome="estrela" tamanho={18} cor={selecionada ? cores.superficie : cores.textoVerde} />
                    <Text style={[styles.numero, selecionada && styles.numeroSelecionado]}>{valor}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.apoio}>
              {notaSelecionada ? `Nota ${notaSelecionada.valor} de 5 · ${notaSelecionada.rotulo}` : "Selecione uma nota de 1 a 5."}
            </Text>
          </View>

          <View style={[ui.card, styles.painel]}>
            <View style={styles.cabecalhoComentario}>
              <Text style={styles.tituloSecao}>Comentário (opcional)</Text>
              <Text style={styles.apoio}>{`${comentario.length}/${LIMITE_COMENTARIO}`}</Text>
            </View>
            <TextInput
              accessibilityLabel="Comentário opcional"
              style={styles.campo}
              value={comentario}
              placeholder="Conte como foi o serviço."
              placeholderTextColor={cores.textoApoio}
              underlineColorAndroid="transparent"
              onChangeText={setComentario}
              editable={!enviando}
              multiline
              maxLength={LIMITE_COMENTARIO}
            />
          </View>
        </ScrollView>

        <SafeAreaView edges={{ bottom: "maximum" }} style={styles.rodape}>
          {!!erro && <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>}
          <Acao
            variante="primaria"
            texto={enviando ? "Enviando…" : "Enviar avaliação"}
            disabled={enviando || nota === null}
            onPress={() => void enviar()}
          />
        </SafeAreaView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  resumo: { backgroundColor: cores.fundoContexto, borderRadius: 16, padding: 16, gap: 12 },
  titulo: { fontSize: 24, fontWeight: "700", letterSpacing: -0.3, color: cores.texto },
  profissional: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconePessoa: {
    width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: cores.selecao,
  },
  identidade: { flex: 1, gap: 2 },
  nome: { fontSize: 16, fontWeight: "700", color: cores.texto },
  descricao: { fontSize: 14, color: cores.textoSecundario },
  painel: { borderRadius: 16, gap: 12 },
  tituloSecao: { fontSize: 17, fontWeight: "700", color: cores.texto },
  notas: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  opcao: {
    flexBasis: 48, flexGrow: 1, maxWidth: 72, minHeight: 60, alignItems: "center", justifyContent: "center",
    gap: 4, paddingVertical: 8, borderWidth: 1, borderColor: cores.bordaCampo, borderRadius: 12,
    backgroundColor: cores.superficie,
  },
  opcaoSelecionada: { borderColor: cores.acao, backgroundColor: cores.acao },
  pressionada: { opacity: 0.7 },
  numero: { fontSize: 15, fontWeight: "700", color: cores.texto },
  numeroSelecionado: { color: cores.superficie },
  apoio: { fontSize: 13, color: cores.textoApoio },
  cabecalhoComentario: {
    flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between",
    columnGap: 12, rowGap: 4,
  },
  campo: {
    minHeight: 112, maxHeight: 180, paddingHorizontal: 12, paddingVertical: 10, textAlignVertical: "top",
    borderWidth: 1, borderColor: cores.bordaCampo, borderRadius: 12, backgroundColor: cores.superficie,
    fontSize: 15, color: cores.texto,
  },
  rodape: {
    borderTopWidth: 1, borderColor: cores.borda, backgroundColor: cores.superficie,
    paddingHorizontal: 20, paddingVertical: 12, gap: 8,
  },
});
