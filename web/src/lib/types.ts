// Tipos usados só dentro do web. Os campos são snake_case de propósito —
// é o formato que a API do backend devolve (mesmo formato do banco,
// sem nenhuma tradução no meio do caminho).

export type ServiceCategory = "manutencao_residencial" | "servicos_domesticos";

export type ServiceRequestStatus =
  | "pendente"
  | "aceito"
  | "recusado"
  | "em_andamento"
  | "concluido"
  | "cancelado";

export interface ServiceRequest {
  servico?: { titulo: string } | null;
  id: string;
  contratante_id: string;
  trabalhador_id: string | null;
  servico_id: string | null;
  categoria: ServiceCategory;
  subcategoria: string;
  descricao: string;
  status: ServiceRequestStatus;
  criado_em: string;
  atualizado_em: string;
  // A API junta o nome da outra pessoa e a avaliação, quando existem:
  trabalhador?: { nome: string } | null; // lista do contratante
  contratante?: { nome: string } | null; // painel do trabalhador
  avaliacao?:
    | { nota: number; comentario: string | null }
    | { nota: number; comentario: string | null }[]
    | null;
}

export interface Message {
  id: string;
  solicitacao_id: string;
  autor_id: string;
  texto: string;
  criado_em: string;
}

// Trabalhador como aparece na busca (sem e-mail nem telefone).
export interface WorkerResumo {
  servicos: Pick<WorkerService, "titulo" | "subcategoria">[];
  id: string;
  nome: string;
  cidade: string;
  categorias: ServiceCategory[];
  bio: string | null;
  criado_em: string;
  nota_media: number | null; // null = ainda sem avaliações
  total_avaliacoes: number;
}

// Um serviço do "cardápio" do trabalhador.
export interface WorkerService {
  id: string;
  trabalhador_id: string;
  criado_em: string;
  categoria: ServiceCategory;
  subcategoria: string;
  titulo: string;
  descricao: string | null;
}

export interface WorkerReview {
  nota: number;
  comentario: string | null;
  criado_em: string;
}

// Perfil público completo: resumo + serviços + avaliações.
export interface WorkerProfile extends WorkerResumo {
  contatos: { ligacao?: string; whatsapp?: string };
  servicos: WorkerService[];
  avaliacoes: WorkerReview[];
}

export interface PreferenciasContato {
  telefone: string;
  divulgar_ligacao: boolean;
  divulgar_whatsapp: boolean;
}
