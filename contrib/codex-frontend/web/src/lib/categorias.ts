import { SERVICE_CATEGORIES, type ServiceCategory } from "./types";

// Nomes bonitos das categorias e subcategorias, para mostrar nas telas.
// (No banco e na API ficam os valores sem acento, ex.: "manutencao_residencial".)
export const CATEGORIAS: Record<ServiceCategory, { label: string; exemplos: string; icone: string; subcategorias: { value: string; label: string }[] }> = {
  manutencao_residencial: {
    label: "Manutenção residencial",
    exemplos: "Elétrica, hidráulica, pequenos reparos",
    icone: "🔧",
    subcategorias: [
      { value: "eletrica", label: "Elétrica" },
      { value: "hidraulica", label: "Hidráulica" },
      { value: "pequenos_reparos", label: "Pequenos reparos" },
    ],
  },
  servicos_domesticos: {
    label: "Serviços domésticos",
    exemplos: "Faxina, jardinagem",
    icone: "🧹",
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

// A ordem e os valores vêm do domínio; rótulos e exemplos têm uma única fonte.
export const OPCOES_CATEGORIAS = SERVICE_CATEGORIES.map(value => ({ value, ...CATEGORIAS[value] }));
