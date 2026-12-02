import { StyleSheet } from "react-native";

export const cores = {
  fundo: "#f7f8f5",
  superficie: "#ffffff",
  texto: "#252b28",
  textoSecundario: "#4e6056",
  textoApoio: "#5e6d64",
  textoVerde: "#234936",
  acao: "#305943",
  marcaClara: "#dcefd9",
  selecao: "#e8f0e9",
  fundoSeletor: "#eef1eb",
  fundoContexto: "#f0f4ec",
  fundoMensagem: "#dfeee2",
  fundoDesabilitado: "#e2e8e2",
  borda: "#d6ddd7",
  bordaCampo: "#89978e",
  online: "#387b48",
  fundoCritico: "#fae8e7",
  textoCritico: "#842f35",
};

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
