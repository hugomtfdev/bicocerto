import { Pressable, Text } from "react-native";
import { ui } from "../lib/ui";

export default function Acao({ texto, onPress, disabled = false }: {
  texto: string; onPress: () => void; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={[ui.botao, disabled && { opacity: 0.65 }]}>
    <Text style={ui.textoBotao}>{texto}</Text>
  </Pressable>;
}
