import { StyleSheet, View } from "react-native";
import { Texto as Text } from "./Controles";
import { tokens } from "../lib/design-tokens.generated";
import type { ServiceRequestStatus } from "../lib/types";
import Icone, { type NomeIcone } from "./Icone";

const { cor, espaco, fonte, raio } = tokens;

const CONFIG_STATUS: Record<ServiceRequestStatus, { texto: string; icone: NomeIcone; cor: string }> = {
  pendente: { texto: "Aguardando resposta", icone: "clock", cor: cor.texto },
  aceito: { texto: "Pedido aceito", icone: "circle-check", cor: cor.aceito },
  em_andamento: { texto: "Serviço em andamento", icone: "wrench", cor: cor.emAndamento },
  concluido: { texto: "Serviço concluído", icone: "check-check", cor: cor.concluido },
  recusado: { texto: "Indisponível no momento", icone: "circle-x", cor: cor.recusado },
  cancelado: { texto: "Pedido cancelado", icone: "ban", cor: cor.secundario },
};

export default function EtiquetaStatus({ status }: { status: ServiceRequestStatus }) {
  const info = CONFIG_STATUS[status];

  return (
    <View style={[styles.etiqueta, status === "pendente" && styles.pendente]}>
      <Icone nome={info.icone} cor={info.cor} />
      <Text style={styles.texto}>{info.texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    gap: espaco[6],
    paddingHorizontal: espaco[12],
    paddingVertical: espaco[4],
    backgroundColor: cor.branco,
    borderColor: cor.borda,
    borderWidth: 1,
    borderRadius: raio.pill,
  },
  pendente: { backgroundColor: cor.pendente },
  texto: { flexShrink: 1, fontSize: fonte.menor, lineHeight: fonte.menorAltura, fontWeight: "700", color: cor.texto },
});
