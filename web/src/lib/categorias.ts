import type { ServiceCategory } from "./types";

// Nomes bonitos das categorias e subcategorias, para mostrar nas telas.
// (No banco e na API ficam os valores sem acento, ex.: "manutencao_residencial".)
export const CATEGORIAS: Record<ServiceCategory, { label: string; subcategorias: { value: string; label: string }[] }> = {
  manutencao_residencial: {
    label: "Manutenção residencial",
    subcategorias: [
      { value: "eletrica", label: "Eletricidade" },
      { value: "hidraulica", label: "Encanamento" },
      { value: "pequenos_reparos", label: "Pequenos reparos" },
    ],
  },
  servicos_domesticos: {
    label: "Serviços domésticos",
    subcategorias: [
      { value: "faxina", label: "Faxina" },
      { value: "jardinagem", label: "Jardinagem" },
    ],
  },
};

export function nomeCategoria(categoria: ServiceCategory): string {
  return CATEGORIAS[categoria].label;
}

export function nomeSubcategoria(subcategoria: string): string {
  for (const categoria of Object.values(CATEGORIAS)) {
    const achada = categoria.subcategorias.find((s) => s.value === subcategoria);
    if (achada) return achada.label;
  }
  return subcategoria;
}
