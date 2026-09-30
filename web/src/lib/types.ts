// Tipos usados só dentro do web. Os campos são snake_case de propósito —
// é o formato que a API do backend devolve (mesmo formato do banco,
// sem nenhuma tradução no meio do caminho).

export type ServiceCategory = "manutencao_residencial" | "servicos_domesticos";

export type ServiceRequestStatus =
  | "pendente"
  | "aceito"
  | "em_andamento"
  | "concluido"
  | "cancelado";

export interface ServiceRequest {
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
