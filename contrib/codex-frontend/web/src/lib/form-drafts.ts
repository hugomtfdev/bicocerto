import { FORM_LIMITS, DRAFT_POLICY } from "./policies";
import { isServiceCategory, SERVICE_CATEGORIES, type ServiceCategory } from "./types";
const object = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
export const isChatDraft = (value: unknown): value is string => text(value, FORM_LIMITS.messageMax);
export type RequestDraft = { servicoId: string; categoria: ServiceCategory; subcategoria: string; descricao: string };
export function isRequestDraft(value: unknown): value is RequestDraft {
  return object(value) && text(value.servicoId, DRAFT_POLICY.contextTextMax) && isServiceCategory(value.categoria) && text(value.subcategoria, DRAFT_POLICY.contextTextMax) && text(value.descricao, FORM_LIMITS.requestDescriptionMax);
}
export type ProfileDraft = { bio: string; categorias: ServiceCategory[] };
export function isProfileDraft(value: unknown): value is ProfileDraft {
  return object(value) && text(value.bio, FORM_LIMITS.bioMax) && Array.isArray(value.categorias) && value.categorias.length <= SERVICE_CATEGORIES.length && value.categorias.every(isServiceCategory);
}
export type ServiceDraft = { categoria: ServiceCategory; subcategoria: string; titulo: string; descricao: string };
export function isServiceDraft(value: unknown): value is ServiceDraft {
  return object(value) && isServiceCategory(value.categoria) && text(value.subcategoria, DRAFT_POLICY.contextTextMax) && text(value.titulo, FORM_LIMITS.serviceTitleMax) && text(value.descricao, FORM_LIMITS.serviceDescriptionMax);
}
export type ReviewDraft = { id: string | null; nota: number; comentario: string };
export function isReviewDraft(value: unknown): value is ReviewDraft {
  return object(value) && (value.id === null || text(value.id, DRAFT_POLICY.contextTextMax)) && typeof value.nota === "number" && Number.isInteger(value.nota) && value.nota >= 1 && value.nota <= 5 && text(value.comentario, FORM_LIMITS.reviewCommentMax);
}
