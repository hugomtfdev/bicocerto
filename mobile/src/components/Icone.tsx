import { Image, type ImageSourcePropType } from "react-native";
import { tokens } from "../lib/design-tokens.generated";

const imagens = {
  ban: require("../../assets/icons/lucide/ban.png"),
  check: require("../../assets/icons/lucide/check.png"),
  "check-check": require("../../assets/icons/lucide/check-check.png"),
  "circle-check": require("../../assets/icons/lucide/circle-check.png"),
  "circle-x": require("../../assets/icons/lucide/circle-x.png"),
  clock: require("../../assets/icons/lucide/clock.png"),
  wrench: require("../../assets/icons/lucide/wrench.png"),
} satisfies Record<string, ImageSourcePropType>;

export type NomeIcone = keyof typeof imagens;

export default function Icone({ nome, cor }: { nome: NomeIcone; cor: string }) {
  return (
    <Image
      source={imagens[nome]}
      accessible={false}
      importantForAccessibility="no"
      style={{ width: tokens.tamanhoIcone, height: tokens.tamanhoIcone, tintColor: cor }}
    />
  );
}
