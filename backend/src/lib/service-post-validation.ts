import { HttpError } from "../middlewares/error.middleware";
import { SUBCATEGORIAS_POR_CATEGORIA, type ServiceCategory } from "../types";
import { PILOT_CITY, SERVICE_NEIGHBORHOODS, UUID, record } from "./worker-profile-validation";

export const POST_AREAS = [...SERVICE_NEIGHBORHOODS, { id: "outro", name: "Outro bairro de Morro Agudo" }];
export const URGENCY = ["hoje", "proximos_dias", "pode_esperar"] as const;
export const TIMES = ["manha", "tarde", "noite", "combinar"] as const;
export const REPORT_REASONS = ["dados_pessoais", "conteudo_inadequado", "spam", "outro"] as const;

export type OpenPostStatus = "rascunho" | "aberto" | "aceito" | "em_andamento" | "concluido" | "cancelado";
export type PostFields = {
  categoria: ServiceCategory; subcategoria: string; titulo: string; descricao: string;
  bairro: string | null; urgencia: (typeof URGENCY)[number] | null; prazo: string | null;
  orcamento_min_centavos: number | null; orcamento_max_centavos: number | null;
  horarios: (typeof TIMES)[number][];
};
export interface OpenPostRow extends PostFields {
  id: string; status: OpenPostStatus; cidade: string; revision: number;
  contratante_id: string; trabalhador_id: string | null;
  criado_em: string; atualizado_em: string; publicado_em: string | null;
}

export function invalidField(field: string, message: string): never {
  throw new HttpError(400, "Confira os campos indicados.", "invalid_fields", { [field]: message });
}

export function uuid(value: unknown) {
  if (typeof value !== "string" || !UUID.test(value)) throw new HttpError(404, "Não encontramos este item.");
  return value.toLowerCase();
}

export function choice<T extends string>(value: unknown, choices: readonly T[], field: string, message: string): T {
  if (typeof value !== "string" || !(choices as readonly string[]).includes(value)) invalidField(field, message);
  return value as T;
}

export function category(value: unknown): ServiceCategory {
  return choice(value, Object.keys(SUBCATEGORIAS_POR_CATEGORIA) as ServiceCategory[], "categoria", "Escolha um tipo de serviço.");
}

export function service(value: unknown, group: ServiceCategory) {
  return choice(value, SUBCATEGORIAS_POR_CATEGORIA[group], "subcategoria", "Escolha o serviço na lista.");
}

export function shortText(value: unknown, limit: number, field: string) {
  if (value == null) return "";
  if (typeof value !== "string" || value.trim().length > limit) {
    invalidField(field, "Escreva até " + limit + " caracteres.");
  }
  return value.trim();
}

function money(value: unknown, field: string) {
  if (value == null) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 100_000_000) {
    invalidField(field, "Informe um valor entre R$ 0 e R$ 1.000.000.");
  }
  return value;
}

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
function deadline(value: unknown) {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !datePattern.test(value)) invalidField("prazo", "Escolha uma data válida.");
  const parsed = new Date(value + "T00:00:00Z");
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) invalidField("prazo", "Escolha uma data válida.");
  return value;
}

export function postFields(input: unknown, previous: PostFields): PostFields {
  const body = { ...previous, ...record(input) };
  const group = category(body.categoria);
  const min = money(body.orcamento_min_centavos, "orcamento_min_centavos");
  const max = money(body.orcamento_max_centavos, "orcamento_max_centavos");
  if (min !== null && max !== null && min > max) invalidField("orcamento_max_centavos", "O valor máximo precisa ser igual ou maior que o mínimo.");
  if (!Array.isArray(body.horarios) || body.horarios.length > TIMES.length) {
    invalidField("horarios", "Escolha os horários na lista.");
  }
  const times = [...new Set(body.horarios.map(item => choice(item, TIMES, "horarios", "Escolha os horários na lista.")))];
  return {
    categoria: group, subcategoria: service(body.subcategoria, group),
    titulo: shortText(body.titulo, 80, "titulo"), descricao: shortText(body.descricao, 1000, "descricao"),
    bairro: body.bairro == null ? null : choice(body.bairro, POST_AREAS.map(area => area.id), "bairro", "Escolha o bairro ou a opção Outro bairro."),
    urgencia: body.urgencia == null ? null : choice(body.urgencia, URGENCY, "urgencia", "Escolha quando você precisa do serviço."),
    prazo: deadline(body.prazo), orcamento_min_centavos: min, orcamento_max_centavos: max,
    horarios: times.includes("combinar") ? ["combinar"] : times,
  };
}

const emailPattern = /\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i;
const phonePattern = /(?:^|[^\d])(?:\+?55[- .]?)?(?:(?:\(\d{2}\)|\d{2})[- .]?)?9?\d{4}[- .]?\d{4}(?:$|[^\d])/;
const streetPattern = /\b(?:rua|avenida|alameda|travessa|pra\u00e7a)\s+[\p{L} ]{2,55},?\s+\d{1,6}\b/iu;

export function containsDirectContact(text: string) {
  return [emailPattern, phonePattern, streetPattern].some(pattern => pattern.test(text));
}

export function checkReady(fields: PostFields, verifyDate: boolean) {
  const errors: Record<string, string> = {};
  if (fields.titulo.length < 3) errors.titulo = "Digite um nome curto para o pedido.";
  if (fields.descricao.length < 10) errors.descricao = "Conte o que precisa em pelo menos 10 caracteres.";
  for (const field of ["titulo", "descricao"] as const) {
    if (containsDirectContact(fields[field])) {
      errors[field] = "Compartilhe telefone e endereço com o profissional depois de aceitar uma proposta.";
    }
  }
  if (!fields.bairro) errors.bairro = "Escolha o bairro ou a opção Outro bairro.";
  if (!fields.urgencia) errors.urgencia = "Escolha quando precisa do serviço.";
  if (!fields.horarios.length) errors.horarios = "Escolha um horário ou marque A combinar.";
  if ((fields.orcamento_min_centavos === null) !== (fields.orcamento_max_centavos === null)) {
    errors.orcamento_min_centavos = "Preencha os dois valores do orçamento ou deixe os dois em branco.";
  }
  const current = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  if (verifyDate && fields.prazo && fields.prazo < current) errors.prazo = "Escolha uma data a partir de hoje.";
  if (Object.keys(errors).length) throw new HttpError(400, "Confira os campos indicados.", "invalid_fields", errors);
}

export type WorkerArea = { categorias: ServiceCategory[]; cidade: string; service_neighborhoods: string[] };
export function inPilotCity(city: string) {
  return ["morroagudo", "morroagudosp"].includes(city.toLowerCase().replace(/[^a-z]/g, ""));
}

export function matchesPost(worker: WorkerArea, post: Pick<OpenPostRow, "categoria" | "bairro" | "cidade">) {
  return post.cidade === PILOT_CITY && inPilotCity(worker.cidade) && worker.categorias.includes(post.categoria)
    && (!worker.service_neighborhoods.length || (post.bairro !== null && worker.service_neighborhoods.includes(post.bairro)));
}

type Cursor = { timestamp: string; id: string };
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
export function pagination(query: Record<string, unknown>) {
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50 ||
      (query.limit !== undefined && typeof query.limit !== "string")) {
    throw new HttpError(400, "Escolha entre 1 e 50 pedidos por página.");
  }
  if (query.cursor === undefined) return { limit, cursor: null };
  try {
    if (typeof query.cursor !== "string" || !/^[a-zA-Z0-9_-]{1,200}$/.test(query.cursor)) throw new Error();
    const cursor: Cursor = JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8"));
    if (!timestampPattern.test(cursor.timestamp) || Number.isNaN(Date.parse(cursor.timestamp)) || !UUID.test(cursor.id)) throw new Error();
    return { limit, cursor };
  } catch {
    throw new HttpError(400, "Atualize a lista e tente novamente.");
  }
}

export function cursorFilter(key: "criado_em" | "publicado_em" | "atualizado_em" | "submitted_at", cursor: Cursor) {
  return key + ".lt." + cursor.timestamp + ",and(" + key + ".eq." + cursor.timestamp + ",id.lt." + cursor.id + ")";
}

export function pageResult<T extends { id: string }>(values: T[], limit: number, timestamp: (row: T) => string | null) {
  const items = values.slice(0, limit);
  const last = items[items.length - 1];
  const nextCursor = values.length > limit && last
    ? Buffer.from(JSON.stringify({ timestamp: timestamp(last), id: last.id })).toString("base64url") : null;
  return { items, nextCursor };
}
