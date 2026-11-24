import type { ReviewSummary, ServiceRequest, ServiceRequestStatus } from "./types";

const CHAT_STATUSES: readonly ServiceRequestStatus[] = ["aceito", "em_andamento", "concluido"];
// Regras de apresentação apenas; o servidor continua conferindo participante/status.
export function hasChat(status: ServiceRequestStatus) { return CHAT_STATUSES.includes(status); }
export function canCancel(status: ServiceRequestStatus) { return status === "pendente" || status === "aceito"; }

// Supabase pode representar a relação 1-para-1 como objeto ou lista.
export function getReviewSummary(request: Pick<ServiceRequest, "avaliacao">): ReviewSummary | null {
  if (Array.isArray(request.avaliacao)) return request.avaliacao[0] ?? null;
  return request.avaliacao ?? null;
}
