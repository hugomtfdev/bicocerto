// Tipos usados só dentro do backend. Os nomes dos campos são snake_case
// de propósito — é assim que as colunas existem no banco (Postgres) e é
// exatamente isso que o Supabase devolve, então a API repassa do mesmo jeito
// pro front-end. Sem tradução, sem mapper: o que está no banco é o que
// chega no cliente.

export type UserRole = "trabalhador" | "contratante";

export type ServiceCategory = "manutencao_residencial" | "servicos_domesticos";

export const SUBCATEGORIAS_POR_CATEGORIA: Record<ServiceCategory, string[]> = {
  manutencao_residencial: ["eletrica", "hidraulica", "pequenos_reparos"],
  servicos_domesticos: ["faxina", "jardinagem"],
};

export interface WorkerRow {
  id: string; // igual ao id do Supabase Auth
  nome: string;
  email: string;
  telefone: string;
  cidade: string;
  categorias: ServiceCategory[];
  bio: string | null;
  criado_em: string;
}

export interface ContractorRow {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  cidade: string;
  criado_em: string;
}

export type ServiceRequestStatus =
  | "pendente"
  | "aceito"
  | "em_andamento"
  | "concluido"
  | "cancelado";

export interface ServiceRequestRow {
  id: string;
  contratante_id: string;
  trabalhador_id: string | null;
  categoria: ServiceCategory;
  subcategoria: string;
  descricao: string;
  status: ServiceRequestStatus;
  criado_em: string;
  atualizado_em: string;
}
