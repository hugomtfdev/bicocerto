import { HttpError } from "../middlewares/error.middleware";
import { SUBCATEGORIAS_POR_CATEGORIA, type ServiceCategory } from "../types";

export const PILOT_CITY = "Morro Agudo - SP";

export const SERVICE_NEIGHBORHOODS = [
  { id: "centro", name: "Centro" },
  { id: "jardim_canada", name: "Jardim Canadá" },
  { id: "jose_benedetti", name: "Conjunto Habitacional José Benedetti" },
  { id: "humberto_theodoro_de_castro", name: "Humberto Theodoro de Castro" },
  { id: "monte_cristo", name: "Monte Cristo" },
  { id: "norberto_jose_ribeiro", name: "Norberto José Ribeiro" },
];

export interface WorkerFormValues {
  nome?: string;
  telefone?: string;
  cidade?: string;
  categorias?: ServiceCategory[];
  service_neighborhoods?: string[];
  bio?: string | null;
  media_ids?: string[];
  profile_revision?: number;
}

export const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function record(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new HttpError(400, "Confira os dados e tente de novo.");
  }
  return value as Record<string, unknown>;
}

export function readVersion(value: unknown, field: string = "version") {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 2147483646) {
    throw new HttpError(400, "Reabra o formulário e tente de novo.", "invalid_version", { [field]: "Abra o formulário de novo." });
  }
  return value;
}

export function readDraftValues(input: unknown): WorkerFormValues {
  const source = record(input);
  const result: WorkerFormValues = {};
  if (source.profile_revision !== undefined) result.profile_revision = readVersion(source.profile_revision, "profile_revision");
  const textLimit = { nome: 120, telefone: 40, cidade: 120, bio: 500 };
  for (const key of ["nome", "telefone", "cidade", "bio"] as const) {
    const value = source[key];
    if (value === undefined) continue;
    if (key === "bio" && value === null) {
      result.bio = null;
      continue;
    }
    if (typeof value !== "string" || value.length > textLimit[key]) {
      throw new HttpError(400, "Confira o tamanho do texto.", "invalid_fields", { [key]: "Escreva um texto mais curto." });
    }
    result[key] = value;
  }

  const listFields = [
    ["categorias", Object.keys(SUBCATEGORIAS_POR_CATEGORIA), 2],
    ["service_neighborhoods", SERVICE_NEIGHBORHOODS.map(area => area.id), SERVICE_NEIGHBORHOODS.length],
    ["media_ids", null, 5],
  ] as const;
  for (const [key, allowed, limit] of listFields) {
    const items = source[key];
    if (items === undefined) continue;
    if (!Array.isArray(items) || items.length > limit || items.some(item =>
      typeof item !== "string" || (allowed ? !allowed.includes(item) : !UUID.test(item)))) {
      throw new HttpError(400, "Confira as opções marcadas.", "invalid_fields", { [key]: "Escolha uma das opções disponíveis." });
    }
    const unique = [...new Set<string>(items)];
    if (key === "categorias") result.categorias = unique as ServiceCategory[];
    else result[key] = unique;
  }
  return result;
}

export function normalizePhone(input: string): string | null {
  if (!/^\+?[\d\s().-]+$/u.test(input.trim())) return null;
  const digits = input.replace(/\D/g, "");
  const local = /^55\d{10,11}$/.test(digits) ? digits.slice(2) : digits;
  if (!/^[1-9]{2}\d{8,9}$/.test(local)) return null;
  return "(" + local.slice(0, 2) + ") " + local.slice(2, -4) + "-" + local.slice(-4);
}

export function prepareWorkerProfile(input: WorkerFormValues, previous: WorkerFormValues = {}) {
  const fields = { ...previous, ...input };
  const errors: Record<string, string> = {};
  const name = fields.nome?.trim() ?? "";
  const phone = fields.telefone === previous.telefone && previous.telefone
    ? previous.telefone
    : normalizePhone(fields.telefone ?? "");
  const city = fields.cidade?.trim() || PILOT_CITY;
  if (name.length < 2) errors.nome = "Digite seu nome, por exemplo Maria da Silva.";
  if (!phone) errors.telefone = "Digite o telefone com DDD, por exemplo 11 91234-5678.";
  if (!fields.categorias?.length) errors.categorias = "Marque pelo menos um tipo de trabalho que você faz.";
  if (city !== PILOT_CITY && city !== previous.cidade) errors.cidade = "Escolha Morro Agudo ou use a cidade que já está no seu perfil.";
  if (city !== PILOT_CITY && input.service_neighborhoods?.length) {
    errors.service_neighborhoods = "Os bairros desta lista ficam em Morro Agudo.";
  }
  if (Object.keys(errors).length) {
    throw new HttpError(400, "Confira os campos indicados.", "invalid_fields", errors);
  }
  return {
    ...input,
    nome: fields.nome === previous.nome ? previous.nome : name,
    telefone: phone,
    cidade: city,
    categorias: fields.categorias,
    bio: input.bio === undefined ? previous.bio ?? null : input.bio?.trim() || null,
    service_neighborhoods: fields.service_neighborhoods ?? [],
    media_ids: fields.media_ids ?? [],
  };
}
