import type { ServiceCategory } from "./types";

export const CATEGORIAS: Record<ServiceCategory, { nome: string; tipos: { id: string; nome: string }[] }> = {
  manutencao_residencial: {
    nome: "Manutenção residencial",
    tipos: [
      { id: "eletrica", nome: "Eletricidade" },
      { id: "hidraulica", nome: "Encanamento" },
      { id: "pequenos_reparos", nome: "Pequenos reparos" },
    ],
  },
  servicos_domesticos: {
    nome: "Serviços domésticos",
    tipos: [
      { id: "faxina", nome: "Faxina" },
      { id: "jardinagem", nome: "Jardinagem" },
    ],
  },
};

export const IDS_CATEGORIAS = Object.keys(CATEGORIAS) as ServiceCategory[];

export function nomeTipo(categoria: ServiceCategory, id: string): string {
  return CATEGORIAS[categoria]?.tipos.find((tipo) => tipo.id === id)?.nome ?? id.replaceAll("_", " ");
}
