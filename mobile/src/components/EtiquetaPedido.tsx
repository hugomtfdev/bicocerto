import { StyleSheet, Text, View } from "react-native";
import { ROTULO_STATUS, type ServiceRequestStatus } from "../lib/types";
import { cores } from "../lib/ui";

const coresPorStatus: Record<ServiceRequestStatus, { fundo: string; texto: string }> = {
  pendente: { fundo: "#fff1d8", texto: "#744607" },
  aceito: { fundo: cores.selecao, texto: cores.textoVerde },
  em_andamento: { fundo: "#e4edf9", texto: "#294d77" },
  concluido: { fundo: cores.selecao, texto: cores.textoVerde },
  cancelado: { fundo: "#f0eeeb", texto: "#615950" },
  recusado: { fundo: cores.fundoCritico, texto: cores.textoCritico },
};

export default function EtiquetaPedido({ status, anunciarMudancas = false }: {
  status: ServiceRequestStatus;
  anunciarMudancas?: boolean;
}) {
  const tom = coresPorStatus[status];
  return (
    <View style={[styles.etiqueta, { backgroundColor: tom.fundo }]}>
      <View style={[styles.marcador, { backgroundColor: tom.texto }]} />
      <Text style={[styles.rotulo, { color: tom.texto }]} accessibilityLiveRegion={anunciarMudancas ? "polite" : undefined}>
        {ROTULO_STATUS[status]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: {
    alignSelf: "flex-start", flexDirection: "row", alignItems: "center",
    maxWidth: "100%", columnGap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 24,
  },
  marcador: { width: 6, height: 6, borderRadius: 3 },
  rotulo: { flexShrink: 1, fontSize: 12, fontWeight: "600" },
});
