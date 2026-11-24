// Tipos usados só dentro do web. Os campos são snake_case de propósito —
// é o formato que a API do backend devolve (mesmo formato do banco,
// sem nenhuma tradução no meio do caminho).

// Valores de domínio usados também na validação de dados locais (rascunhos).
export const USER_ROLES = ["trabalhador", "contratante"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const SERVICE_CATEGORIES = ["manutencao_residencial", "servicos_domesticos"] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];
export const SERVICE_REQUEST_STATUSES = ["pendente", "aceito", "recusado", "em_andamento", "concluido", "cancelado"] as const;
export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];

// Campos necessários ao web; a API pode devolver outros dados do perfil.
export interface UserProfile { id: string; role: UserRole; }
export interface ReviewSummary { nota: number; comentario: string | null; }

export function isServiceCategory(value: unknown): value is ServiceCategory {
  return SERVICE_CATEGORIES.some(category => category === value);
}

export interface ServiceRequest {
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
  avaliacao?: ReviewSummary | ReviewSummary[] | null;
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
  categoria: ServiceCategory;
  subcategoria: string;
  titulo: string;
  descricao: string | null;
  criado_em: string;
}

export interface WorkerReview extends ReviewSummary {
  criado_em: string;
}

// Perfil público completo: resumo + serviços + avaliações.
export interface WorkerProfile extends WorkerResumo {
  servicos: WorkerService[];
  avaliacoes: WorkerReview[];
}

// O PUT altera somente a apresentação, sem substituir serviços/avaliações.
export type WorkerPresentation = Pick<WorkerResumo, "bio" | "categorias">;
