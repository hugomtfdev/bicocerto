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

// Nomes legíveis das áreas, usados na busca por texto (ex.: "eletric" acha "eletrica").
export const ROTULOS_SUBCATEGORIAS: Record<string, string> = {
  eletrica: "Eletricidade Elétrica",
  hidraulica: "Encanamento Hidráulica",
  pequenos_reparos: "Pequenos reparos",
  faxina: "Faxina Diarista",
  jardinagem: "Jardinagem",
};

export interface WorkerRow {
  id: string; // igual ao id do Supabase Auth
  nome: string;
  email: string;
  telefone: string;
  cidade: string;
  categorias: ServiceCategory[];
  subcategorias: string[]; // áreas de serviço (ex.: "eletrica"), sempre dentro das categorias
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
  | "recusado"
  | "em_andamento"
  | "concluido"
  | "cancelado";

export interface ServiceRequestRow {
  id: string;
  contratante_id: string;
  trabalhador_id: string | null;
  servico_id: string | null; // serviço do cardápio do trabalhador (null = descrição livre)
  categoria: ServiceCategory;
  subcategoria: string;
  descricao: string;
  status: ServiceRequestStatus;
  criado_em: string;
  atualizado_em: string;
}

// "Cardápio" do trabalhador: cada linha é um serviço que ele faz.
export interface WorkerServiceRow {
  id: string;
  trabalhador_id: string;
  categoria: ServiceCategory;
  subcategoria: string;
  titulo: string;
  descricao: string | null;
  criado_em: string;
}

// Chat: uma mensagem de uma solicitação.
export interface MessageRow {
  id: string;
  solicitacao_id: string;
  autor_id: string;
  texto: string;
  criado_em: string;
}

// Avaliação (nota de 1 a 5) feita pelo contratante depois do serviço concluído.
export interface ReviewRow {
  id: string;
  solicitacao_id: string;
  trabalhador_id: string;
  contratante_id: string;
  nota: number;
  comentario: string | null;
  criado_em: string;
}
