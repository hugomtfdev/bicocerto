import type { ServiceCategory } from "./types";

export interface AreaServico {
  value: string;
  label: string;
  exemplos: string;
  icone: string;
}

// Taxonomia em 2 níveis: Categoria -> Área de serviço.
// (No banco e na API ficam os valores sem acento, ex.: "manutencao_residencial".)
export const CATEGORIAS: Record<
  ServiceCategory,
  { label: string; descricao: string; icone: string; subcategorias: AreaServico[] }
> = {
  manutencao_residencial: {
    label: "Manutenção residencial",
    descricao: "Consertos e reparos na casa",
    icone: "🛠️",
    subcategorias: [
      { value: "eletrica", label: "Eletricidade", exemplos: "Chuveiro, tomadas, lâmpadas", icone: "⚡" },
      { value: "hidraulica", label: "Encanamento", exemplos: "Torneira, vazamento, canos", icone: "🚰" },
      { value: "pequenos_reparos", label: "Pequenos reparos", exemplos: "Portas, móveis, prateleiras", icone: "🔧" },
    ],
  },
  servicos_domesticos: {
    label: "Serviços domésticos",
    descricao: "Limpeza e cuidado da casa",
    icone: "🏠",
    subcategorias: [
      { value: "faxina", label: "Faxina", exemplos: "Limpeza da casa", icone: "🧹" },
      { value: "jardinagem", label: "Jardinagem", exemplos: "Cortar grama, podar plantas", icone: "🌱" },
    ],
  },
};

export const IDS_CATEGORIAS = Object.keys(CATEGORIAS) as ServiceCategory[];

export function nomeCategoria(categoria: ServiceCategory): string {
  return CATEGORIAS[categoria].label;
}

export function nomeSubcategoria(subcategoria: string): string {
  return areaPorValor(subcategoria)?.label ?? subcategoria;
}

export function areaPorValor(subcategoria: string): AreaServico | undefined {
  for (const categoria of Object.values(CATEGORIAS)) {
    const achada = categoria.subcategorias.find((s) => s.value === subcategoria);
    if (achada) return achada;
  }
  return undefined;
}

// Áreas que o trabalhador atende. Perfis antigos sem áreas salvas usam as áreas
// do cardápio; sem cardápio, a lista fica vazia e as telas mostram a categoria.
export function areasDoTrabalhador(perfil: {
  subcategorias?: string[];
  servicos?: { subcategoria: string }[];
}): string[] {
  const salvas = perfil.subcategorias ?? [];
  if (salvas.length > 0) return salvas;
  return [...new Set((perfil.servicos ?? []).map((s) => s.subcategoria))];
}
