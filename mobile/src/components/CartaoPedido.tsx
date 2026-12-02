import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CATEGORIAS } from "../lib/categorias";
import { ROTULO_STATUS, type ServiceRequest } from "../lib/types";
import { cores, ui } from "../lib/ui";
import EtiquetaPedido from "./EtiquetaPedido";

const formatoData = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric" });

export default function CartaoPedido({ pedido, pessoa, abrirDetalhes, acao }: {
  pedido: ServiceRequest;
  pessoa: string;
  abrirDetalhes: () => void;
  acao?: ReactNode;
}) {
  const status = ROTULO_STATUS[pedido.status];
  const categoria = CATEGORIAS[pedido.categoria]?.nome;
  const criadoEm = new Date(pedido.criado_em);
  const data = Number.isNaN(criadoEm.getTime()) ? "" : formatoData.format(criadoEm);
  const resumo = [pedido.descricao, pessoa, categoria, status, data].filter(Boolean).join(", ");

  return (
    <View style={[ui.card, styles.cartao]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={resumo}
        accessibilityHint="Abre os detalhes do pedido"
        onPress={abrirDetalhes}
        style={({ pressed }) => [styles.detalhes, pressed && styles.pressionado]}
      >
        <View style={styles.etiqueta}>
          <EtiquetaPedido status={pedido.status} />
        </View>
        <Text style={styles.descricao} numberOfLines={2}>{pedido.descricao}</Text>
        <Text style={styles.metadados}>
          <Text style={styles.pessoa}>{pessoa}</Text>{categoria ? ` · ${categoria}` : ""}
        </Text>
      </Pressable>
      {(data || acao) ? (
        <View style={styles.rodape}>
          {!!data && <Text style={styles.data}>{data}</Text>}
          {!!acao && <View style={styles.acao}>{acao}</View>}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: { borderRadius: 16, padding: 14 },
  detalhes: { minHeight: 48, gap: 4 },
  pressionado: { opacity: 0.7 },
  etiqueta: { marginBottom: 4 },
  descricao: { fontSize: 20, fontWeight: "700", color: cores.texto, letterSpacing: -0.2 },
  metadados: { fontSize: 14, color: cores.textoApoio },
  pessoa: { fontWeight: "700", color: cores.texto },
  rodape: {
    borderTopWidth: 1, borderColor: cores.borda, paddingTop: 8,
    flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 8,
  },
  data: { flexShrink: 1, fontSize: 13, fontWeight: "500", color: cores.textoApoio },
  acao: { marginLeft: "auto", maxWidth: "100%" },
});
