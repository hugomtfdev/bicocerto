import type { ServiceCategory } from "./types";

export interface TipoServico {
  id: string;
  nome: string;
  exemplos: string;
  icone: string;
}

// Taxonomia em 2 níveis: Categoria -> Área de serviço (tipo).
export const CATEGORIAS: Record<
  ServiceCategory,
  { nome: string; descricao: string; icone: string; tipos: TipoServico[] }
> = {
  manutencao_residencial: {
    nome: "Manutenção residencial",
    descricao: "Consertos e reparos na casa",
    icone: "🛠️",
    tipos: [
      { id: "eletrica", nome: "Eletricidade", exemplos: "Chuveiro, tomadas, lâmpadas", icone: "⚡" },
      { id: "hidraulica", nome: "Encanamento", exemplos: "Torneira, vazamento, canos", icone: "🚰" },
      { id: "pequenos_reparos", nome: "Pequenos reparos", exemplos: "Portas, móveis, prateleiras", icone: "🔧" },
    ],
  },
  servicos_domesticos: {
    nome: "Serviços domésticos",
    descricao: "Limpeza e cuidado da casa",
    icone: "🏠",
    tipos: [
      { id: "faxina", nome: "Faxina", exemplos: "Limpeza da casa", icone: "🧹" },
      { id: "jardinagem", nome: "Jardinagem", exemplos: "Cortar grama, podar plantas", icone: "🌱" },
    ],
  },
};

export const IDS_CATEGORIAS = Object.keys(CATEGORIAS) as ServiceCategory[];

export function nomeTipo(categoria: ServiceCategory, id: string): string {
  return CATEGORIAS[categoria]?.tipos.find((tipo) => tipo.id === id)?.nome ?? id.replaceAll("_", " ");
}

export function tipoPorId(id: string): TipoServico | undefined {
  for (const categoria of Object.values(CATEGORIAS)) {
    const achado = categoria.tipos.find((tipo) => tipo.id === id);
    if (achado) return achado;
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

// Texto curto com as áreas (ou as categorias, se não houver áreas).
export function resumoAreas(perfil: {
  categorias: ServiceCategory[];
  subcategorias?: string[];
  servicos?: { subcategoria: string }[];
}): string {
  const areas = areasDoTrabalhador(perfil);
  if (areas.length === 0) return perfil.categorias.map((c) => CATEGORIAS[c].nome).join(" · ");
  return areas.map((a) => `${tipoPorId(a)?.icone ?? "•"} ${tipoPorId(a)?.nome ?? a}`).join("  ·  ");
}
