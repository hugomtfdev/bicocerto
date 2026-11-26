// Círculo com as iniciais do nome (no lugar da foto de perfil).
function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  const primeira = partes[0]?.[0] ?? "?";
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}

export default function Avatar({ nome, tamanho = "pequeno" }: { nome: string; tamanho?: "pequeno" | "grande" }) {
  const classeTamanho = tamanho === "grande" ? "h-24 w-24 text-3xl" : "h-14 w-14 text-xl";

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-pill bg-petroleo font-bold text-white ${classeTamanho}`}
    >
      {iniciais(nome)}
    </span>
  );
}
