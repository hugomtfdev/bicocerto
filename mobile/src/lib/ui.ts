import { StyleSheet } from "react-native";

export const cores = { fundo: "#f7f8f5", texto: "#252b28", acao: "#305943", selecao: "#e8f0e9", borda: "#d6ddd7" };

export const ui = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 20, gap: 16, paddingBottom: 32 },
  titulo: { fontSize: 26, fontWeight: "700", color: cores.acao },
  rotulo: { fontSize: 16, fontWeight: "600" },
  card: { minHeight: 48, justifyContent: "center", backgroundColor: "white", borderWidth: 1, borderColor: cores.borda, borderRadius: 12, padding: 16, gap: 8 },
  selecionado: { borderColor: cores.acao, backgroundColor: cores.selecao },
  campo: { backgroundColor: "white", borderWidth: 1, borderColor: "#888", borderRadius: 10, padding: 12 },
  botao: { backgroundColor: cores.acao, borderRadius: 12, minHeight: 48, padding: 14, alignItems: "center" },
  textoBotao: { color: "white", fontWeight: "600" },
  erro: { color: "#b91c1c" },
});
