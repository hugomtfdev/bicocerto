import type { CSSProperties } from "react";

export type NomeIcone =
  | "ban"
  | "check"
  | "check-check"
  | "circle-check"
  | "circle-x"
  | "clock"
  | "map-pin"
  | "message-circle"
  | "spray-can"
  | "star"
  | "users"
  | "wrench";

export default function Icone({ nome, className }: { nome: NomeIcone; className?: string }) {
  const style = { "--icone-imagem": `url("/icons/lucide/${nome}.svg")` } as CSSProperties;

  return <span aria-hidden="true" className={className ? `icone ${className}` : "icone"} style={style} />;
}

export function Estrelas({ nota }: { nota: number }) {
  return Array.from({ length: nota }, (_, index) => <Icone key={index} nome="star" />);
}
