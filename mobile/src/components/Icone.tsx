import Svg, { Path } from "react-native-svg";
import { cores } from "../lib/ui";

const desenhos = {
  voltar: "M19 12H5m7-7-7 7 7 7",
  buscar: "M16 16l4 4M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  pedidos: "M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1",
  pessoa: "M15.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM5 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2Z",
  servicos: "M9 7V4h6v3M4 7h16v13H4ZM4 12h16m-10 0v2h4v-2",
  conversar: "M3 4h18v13H8l-5 4Z",
  pasta: "M3 6h7l2 2h9v11H3Z",
  estrela: "m12 3 2.7 5.6 6.2.9-4.5 4.4 1.1 6.2-5.5-2.9-5.5 2.9 1.1-6.2-4.5-4.4 6.2-.9Z",
  filtros: "M4 6h16M7 12h10m-7 6h4",
  avancar: "m9 6 6 6-6 6",
};

export type NomeIcone = keyof typeof desenhos;

export default function Icone({ nome, cor = cores.textoVerde, tamanho = 24 }: {
  nome: NomeIcone;
  cor?: string;
  tamanho?: number;
}) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" accessible={false} pointerEvents="none">
      <Path d={desenhos[nome]} fill="none" stroke={cor} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
