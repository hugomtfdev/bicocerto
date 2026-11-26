import { StyleSheet } from "react-native";
import { tokens } from "./design-tokens.generated";

const { cor, espaco, fonte, raio, sombra, sombraOffset, alvoToque } = tokens;

export const ui = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cor.creme },
  conteudo: { padding: espaco[20], gap: espaco[12], paddingBottom: espaco[32] },
  titulo: { fontSize: fonte.titulo, fontWeight: "700", color: cor.petroleo },
  rotulo: { fontSize: fonte.corpo, fontWeight: "600" },
  card: { ...sombra, shadowOffset: sombraOffset, backgroundColor: cor.branco, borderWidth: 2, borderColor: cor.borda, borderRadius: raio.card, padding: espaco[14], gap: espaco[6] },
  selecionado: { borderColor: cor.petroleo, backgroundColor: cor.creme },
  campo: { minHeight: alvoToque, backgroundColor: cor.branco, borderWidth: 1, borderColor: cor.secundario, borderRadius: raio.campo, padding: espaco[12] },
  botao: { backgroundColor: cor.ambar, borderRadius: raio.pill, minHeight: alvoToque, justifyContent: "center", padding: espaco[14], alignItems: "center" },
  textoBotao: { color: cor.texto, fontWeight: "600" },
  alvo: { minHeight: alvoToque, justifyContent: "center" },
  erro: { color: cor.texto, borderLeftWidth: espaco[4], borderLeftColor: cor.recusado, paddingLeft: espaco[8] },
});
