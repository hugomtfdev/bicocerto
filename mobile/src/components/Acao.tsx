import { Pressable, StyleSheet, Text } from "react-native";
import { cores, ui } from "../lib/ui";
import Icone, { type NomeIcone } from "./Icone";

export default function Acao({ texto, onPress, disabled = false, secundaria = false, variante, icone }: {
  texto: string;
  onPress: () => void;
  disabled?: boolean;
  secundaria?: boolean;
  variante?: "primaria" | "tonal" | "destrutiva";
  icone?: NomeIcone;
}) {
  const tonal = variante === "tonal";
  const destrutiva = variante === "destrutiva";
  let cor = cores.superficie;
  if (disabled) cor = cores.textoSecundario;
  else if (destrutiva) cor = cores.textoCritico;
  else if (tonal || secundaria) cor = cores.textoVerde;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        ui.botao,
        !variante && secundaria && ui.card,
        !!variante && styles.botao,
        tonal && styles.tonal,
        destrutiva && styles.destrutiva,
        !!variante && disabled && styles.desabilitado,
        (variante ? pressed : disabled) && styles.atenuado,
      ]}
    >
      {icone && <Icone nome={icone} tamanho={20} cor={cor} />}
      <Text style={variante ? [styles.rotulo, { color: cor }] : secundaria ? ui.rotulo : ui.textoBotao}>
        {texto}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  botao: { flexDirection: "row", justifyContent: "center", columnGap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  tonal: { backgroundColor: cores.selecao },
  destrutiva: { backgroundColor: cores.superficie, borderWidth: 1, borderColor: cores.borda },
  desabilitado: { backgroundColor: cores.fundoDesabilitado },
  atenuado: { opacity: 0.65 },
  rotulo: { flexShrink: 1, textAlign: "center", fontSize: 14, fontWeight: "700" },
});
