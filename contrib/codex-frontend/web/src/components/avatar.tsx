// Círculo com as iniciais do nome (no lugar da foto de perfil).
// As cores são escuras o bastante para o texto branco ficar bem legível.
const CORES = ["var(--color-petroleo)", "var(--avatar-cobre)", "var(--avatar-verde)", "var(--avatar-azul)", "var(--avatar-roxo)", "var(--avatar-vinho)"];

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  const primeira = partes[0]?.[0] ?? "?";
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}

// Mesma pessoa = sempre a mesma cor (soma dos códigos das letras do nome).
function corDoNome(nome: string): string {
  let soma = 0;
  for (const letra of nome) soma += letra.charCodeAt(0);
  return CORES[soma % CORES.length];
}

export default function Avatar({ nome, tamanho = "pequeno" }: { nome: string; tamanho?: "pequeno" | "grande" }) {
  const classeTamanho = tamanho === "grande" ? "h-24 w-24 text-3xl" : "h-14 w-14 text-xl";

  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: corDoNome(nome) }}
      className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white ${classeTamanho}`}
    >
      {iniciais(nome)}
    </span>
  );
}
