// Tipos usados só dentro do app mobile. Campos em snake_case de propósito
// — é o formato que a API do backend devolve (mesmo formato do banco).

export type ServiceCategory = "manutencao_residencial" | "servicos_domesticos";

export type ServiceRequestStatus =
  | "pendente"
  | "aceito"
  | "recusado"
  | "em_andamento"
  | "concluido"
  | "cancelado";

export function podeAbrirConversa(status: ServiceRequestStatus): boolean {
  return status === "aceito" || status === "em_andamento" || status === "concluido";
}

export interface ServiceRequest {
  id: string;
  contratante_id: string;
  trabalhador_id: string | null;
  trabalhador?: { nome: string } | null;
  contratante?: { nome: string } | null;
  categoria: ServiceCategory;
  subcategoria: string;
  descricao: string;
  status: ServiceRequestStatus;
  criado_em: string;
  atualizado_em: string;
}

export interface WorkerSummary {
  id: string;
  nome: string;
  cidade: string;
  categorias: ServiceCategory[];
  bio: string | null;
  nota_media: number | null;
  total_avaliacoes: number;
}
