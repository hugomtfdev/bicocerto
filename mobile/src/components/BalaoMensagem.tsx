import { StyleSheet, Text, View } from "react-native";
import { cores } from "../lib/ui";

const formatoHora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export default function BalaoMensagem({ autor, texto, criadoEm, proprio, compacto }: {
  autor: string;
  texto: string;
  criadoEm: Date;
  proprio: boolean;
  compacto: boolean;
}) {
  const hora = Number.isNaN(criadoEm.getTime()) ? "" : formatoHora.format(criadoEm);

  return (
    <View style={[styles.balao, proprio ? styles.enviado : styles.recebido, compacto && styles.balaoCompacto]}>
      <View style={styles.metadados}>
        <Text style={[styles.autor, proprio && styles.autorProprio]}>{autor}</Text>
        {!!hora && <Text style={styles.hora}>{hora}</Text>}
      </View>
      <Text selectable style={styles.mensagem}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  balao: {
    width: "82%", maxWidth: 360, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderRadius: 16, gap: 4,
  },
  balaoCompacto: { width: "88%" },
  recebido: {
    alignSelf: "flex-start", backgroundColor: cores.superficie, borderColor: cores.borda, borderBottomLeftRadius: 6,
  },
  enviado: {
    alignSelf: "flex-end", backgroundColor: cores.fundoMensagem, borderColor: cores.fundoMensagem, borderBottomRightRadius: 6,
  },
  metadados: {
    flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline",
    columnGap: 8, rowGap: 2,
  },
  autor: { flexShrink: 1, color: cores.texto, fontSize: 13, fontWeight: "700" },
  autorProprio: { color: cores.textoVerde },
  hora: { flexShrink: 1, color: cores.textoApoio, fontSize: 11 },
  mensagem: { color: cores.texto, fontSize: 16, lineHeight: 24 },
});
