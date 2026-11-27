import { StyleSheet } from "react-native";

export const ui = StyleSheet.create({
  tela: { flex: 1, backgroundColor: "#faf7f2" },
  conteudo: { padding: 20, gap: 12, paddingBottom: 32 },
  titulo: { fontSize: 26, fontWeight: "700", color: "#0f4c5c" },
  rotulo: { fontSize: 16, fontWeight: "600" },
  card: { minHeight: 48, justifyContent: "center", backgroundColor: "white", borderWidth: 2, borderColor: "#ddd", borderRadius: 12, padding: 14, gap: 6 },
  selecionado: { borderColor: "#0f4c5c", backgroundColor: "#e3f0f2" },
  campo: { backgroundColor: "white", borderWidth: 1, borderColor: "#888", borderRadius: 10, padding: 12 },
  botao: { backgroundColor: "#0f4c5c", borderRadius: 12, minHeight: 48, padding: 14, alignItems: "center" },
  textoBotao: { color: "white", fontWeight: "600" },
  erro: { color: "#b91c1c" },
});
