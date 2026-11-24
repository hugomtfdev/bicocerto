// Políticas locais do web: os valores mantêm o comportamento das Etapas 1–4.
// A validação/autorização definitiva continua no backend/Supabase.
export const FORM_LIMITS = {
  nameMin: 2,
  phoneMin: 8,
  passwordMin: 6,
  bioMax: 500,
  serviceTitleMin: 3,
  serviceTitleMax: 80,
  serviceDescriptionMax: 300,
  reviewCommentMax: 300,
  messageMax: 1000,
  requestDescriptionMin: 10,
  requestDescriptionMax: 5000, // Limite local de edição/rascunho, não limite novo na API.
} as const;
export const NETWORK_POLICY = {
  timeoutMs: 15000,
  pollIntervalMs: 3000,
  pollMaxDelayMs: 30000,
} as const;
const maxAgeHours = 24;
export const DRAFT_POLICY = {
  version: 1,
  maxAgeHours,
  maxAgeMs: maxAgeHours * 60 * 60 * 1000,
  contextTextMax: 100,
} as const;
