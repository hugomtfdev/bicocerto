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

export const ROTULO_STATUS: Record<ServiceRequestStatus, string> = {
  pendente: "Aguardando resposta",
  aceito: "Pedido aceito",
  em_andamento: "Serviço em andamento",
  concluido: "Serviço concluído",
  cancelado: "Pedido cancelado",
  recusado: "Pedido recusado",
};

export function podeAbrirConversa(status: ServiceRequestStatus): boolean {
  return status === "aceito" || status === "em_andamento" || status === "concluido";
}

export interface ServiceRequest {
  servico?: { titulo: string } | null;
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
  avaliacao?: Review | Review[] | null;
}

export interface WorkerSummary {
  servicos: Pick<WorkerService, "titulo" | "subcategoria">[];
  id: string;
  nome: string;
  cidade: string;
  categorias: ServiceCategory[];
  bio: string | null;
  nota_media: number | null;
  total_avaliacoes: number;
}

export interface WorkerService {
  id: string;
  categoria: ServiceCategory;
  subcategoria: string;
  titulo: string;
  descricao: string | null;
}

export interface Review {
  nota: number;
  comentario: string | null;
}

export interface WorkerProfile extends WorkerSummary {
  contatos: { ligacao?: string; whatsapp?: string };
  servicos: WorkerService[];
  avaliacoes: (Review & { criado_em: string })[];
}

export interface PreferenciasContato {
  telefone: string;
  divulgar_ligacao: boolean;
  divulgar_whatsapp: boolean;
}
