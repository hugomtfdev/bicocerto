import type { NextFunction, Request, Response } from "express";
import { supabase } from "../config/supabase";
import type { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { HttpError } from "../middlewares/error.middleware";
import { normalizePhone, PILOT_CITY, readVersion, record } from "../lib/worker-profile-validation";
import {
  POST_AREAS, REPORT_REASONS, TIMES, URGENCY, category, checkReady, choice, containsDirectContact, cursorFilter, inPilotCity,
  invalidField, matchesPost, pagination, pageResult, postFields, service, shortText, uuid, type OpenPostRow, type WorkerArea,
} from "../lib/service-post-validation";
import { listServicePostPhotos } from "../lib/service-post-media";

export const OPEN_FIELDS = "id, contratante_id, trabalhador_id, status, categoria, subcategoria, titulo, descricao, cidade, bairro, urgencia, prazo, orcamento_min_centavos, orcamento_max_centavos, horarios, revision, criado_em, atualizado_em, publicado_em";
const PROPOSAL_FIELDS = "id, note, state, request_revision, submitted_at";
const ASSIGNED = ["aceito", "em_andamento", "concluido", "cancelado"];

export function actor(req: Request) {
  return (req as AuthenticatedRequest).user.id;
}

export async function loadPost(id: string) {
  const { data, error } = await supabase.from("service_requests").select(OPEN_FIELDS)
    .eq("request_kind", "open").eq("id", uuid(id)).maybeSingle();
  if (error) throw new HttpError(503, "Não foi possível abrir este pedido. Tente de novo.");
  if (!data) throw new HttpError(404, "Não encontramos este pedido.");
  return data as OpenPostRow;
}

async function workerArea(user: string) {
  const { data, error } = await supabase.from("workers").select("categorias, cidade, service_neighborhoods")
    .eq("id", user).maybeSingle();
  if (error) throw new HttpError(503, "Não foi possível conferir onde você atende.");
  if (!data) throw new HttpError(403, "Entre com sua conta de trabalhador.");
  return data as WorkerArea;
}

async function resident(user: string) {
  const { data, error } = await supabase.from("contractors").select("id").eq("id", user).maybeSingle();
  if (error) throw new HttpError(503, "Não foi possível conferir sua conta.");
  if (!data) throw new HttpError(403, "Entre com sua conta de morador.");
}

export function requireAuthor(post: OpenPostRow, user: string) {
  if (post.contratante_id !== user) throw new HttpError(403, "Somente quem publicou pode alterar este pedido.");
}

type Viewer = "author" | "assignee" | "worker";
function viewPost(post: OpenPostRow, viewer: Viewer) {
  return {
    id: post.id, status: post.status, categoria: post.categoria, subcategoria: post.subcategoria,
    titulo: post.titulo, descricao: post.descricao, cidade: post.cidade, bairro: post.bairro,
    bairro_nome: POST_AREAS.find(area => area.id === post.bairro)?.name ?? null,
    urgencia: post.urgencia, prazo: post.prazo, horarios: post.horarios, revision: post.revision,
    orcamento_min_centavos: post.orcamento_min_centavos, orcamento_max_centavos: post.orcamento_max_centavos,
    criado_em: post.criado_em, atualizado_em: post.atualizado_em, publicado_em: post.publicado_em, viewer,
  };
}

const actionErrors: Record<string, [number, string]> = {
  missing: [404, "Não encontramos este pedido ou item."],
  forbidden: [403, "Sua conta não pode fazer esta alteração."],
  conflict: [409, "Este pedido mudou. Atualize para conferir a versão mais recente."],
  contact_locked: [409, "Os dados de contato só ficam disponíveis depois que o morador escolhe um profissional."],
  media_limit: [400, "Você pode incluir até três fotos. Remova uma para adicionar outra."],
  limited: [429, "Você atingiu o limite de envios. Aguarde um pouco e tente de novo."],
};

export async function postAction<T extends { result: string }>(
  res: Response, action: string, params: Record<string, unknown>, retryAfter = 3600,
) {
  const { data, error } = await supabase.rpc(action, params);
  if (error || !data) throw new HttpError(503, "Não foi possível concluir esta ação. Tente de novo.");
  const info = data as T;
  if (info.result === "saved" || info.result === "created") return info;
  const [status, message] = actionErrors[info.result] ?? actionErrors.conflict;
  if (status === 429) res.set("Retry-After", String(retryAfter));
  throw new HttpError(status, message, info.result);
}

type PostResult = { result: string; post: OpenPostRow };

export function listPostOptions(_req: Request, res: Response) {
  res.json({ cidade: PILOT_CITY, areas: POST_AREAS, urgencias: URGENCY, horarios: TIMES });
}

export async function createPostDraft(req: Request, res: Response, next: NextFunction) {
  try {
    const body = record(req.body);
    const group = category(body.categoria);
    const title = shortText(body.titulo, 80, "titulo");
    const result = await postAction<PostResult>(res, "create_service_post_draft", {
      actor: actor(req), draft_key: uuid(body.client_draft_id), category: group,
      subcategory: service(body.subcategoria, group), title,
    });
    res.status(result.result === "created" ? 201 : 200).json(viewPost(result.post, "author"));
  } catch (error) { next(error); }
}

export async function listOwnPosts(req: Request, res: Response, next: NextFunction) {
  try {
    const user = actor(req);
    await resident(user);
    const { limit, cursor } = pagination(req.query);
    let query = supabase.from("service_requests").select(OPEN_FIELDS)
      .eq("request_kind", "open").eq("contratante_id", user)
      .order("criado_em", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
    if (cursor) query = query.or(cursorFilter("criado_em", cursor));
    const { data, error } = await query;
    if (error) throw new HttpError(503, "Não foi possível abrir suas publicações. Tente de novo.");
    res.json(pageResult((data as OpenPostRow[]).map(post => viewPost(post, "author")), limit, row => row.criado_em));
  } catch (error) { next(error); }
}

export async function listWorkerPosts(req: Request, res: Response, next: NextFunction) {
  try {
    const user = actor(req);
    const worker = await workerArea(user);
    const assigned = req.query.view === "assigned";
    if (req.query.view !== undefined && !assigned) invalidField("view", "Escolha uma lista de pedidos.");
    const { limit, cursor } = pagination(req.query);
    const group = req.query.categoria === undefined ? null : category(req.query.categoria);
    const area = req.query.bairro === undefined ? null
      : choice(req.query.bairro, POST_AREAS.map(item => item.id), "bairro", "Escolha um bairro na lista.");
    const urgency = req.query.urgencia === undefined ? null
      : choice(req.query.urgencia, URGENCY, "urgencia", "Escolha um prazo na lista.");
    if (!assigned && (!inPilotCity(worker.cidade) || !worker.categorias.length)) {
      return res.json({ items: [], nextCursor: null });
    }
    const date = assigned ? "atualizado_em" : "publicado_em";
    let query = supabase.from("service_requests").select(OPEN_FIELDS).eq("request_kind", "open")
      .order(date, { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
    if (assigned) query = query.eq("trabalhador_id", user).in("status", ASSIGNED);
    else {
      query = query.eq("status", "aberto").eq("cidade", PILOT_CITY).in("categoria", worker.categorias);
      if (worker.service_neighborhoods.length) query = query.in("bairro", worker.service_neighborhoods);
    }
    if (group) query = query.eq("categoria", group);
    if (area) query = query.eq("bairro", area);
    if (urgency) query = query.eq("urgencia", urgency);
    if (cursor) query = query.or(cursorFilter(date, cursor));
    const { data, error } = await query;
    if (error) throw new HttpError(503, "Não foi possível carregar os pedidos. Tente de novo.");
    res.json(pageResult((data as OpenPostRow[]).map(row => viewPost(row, assigned ? "assignee" : "worker")), limit, row => row[date]));
  } catch (error) { next(error); }
}

export async function getPost(req: Request, res: Response, next: NextFunction) {
  try {
    const post = await loadPost(req.params.id);
    const user = actor(req);
    let viewer: Viewer = "worker";
    if (post.contratante_id === user) viewer = "author";
    else if (post.trabalhador_id === user) viewer = "assignee";
    else if (post.status !== "aberto" || !matchesPost(await workerArea(user), post)) {
      throw new HttpError(404, "Este pedido não está disponível.");
    }
    const canChat = post.trabalhador_id !== null && ["aceito", "em_andamento", "concluido"].includes(post.status);
    const reviews = viewer === "author" && post.trabalhador_id && post.status === "concluido"
      ? await supabase.from("reviews").select("id").eq("solicitacao_id", post.id).maybeSingle() : null;
    const media = await listServicePostPhotos(post.id);
    res.json({ ...viewPost(post, viewer), media, canChat,
      canReview: Boolean(reviews && !reviews.error && !reviews.data), myId: user });
  } catch (error) { next(error); }
}

export function changePost(operation: "save" | "publish" | "status") {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = record(req.body);
      const user = actor(req);
      const post = await loadPost(req.params.id);
      let fields = {};
      if (operation === "save") {
        requireAuthor(post, user);
        const changes = postFields(body, post);
        if (post.status === "aberto") checkReady(changes,
          changes.prazo !== post.prazo);
        fields = changes;
      }
      if (operation === "publish") {
        requireAuthor(post, user);
        checkReady(post, post.status === "rascunho");
      }
      const action = operation === "status"
        ? choice(body.action, ["cancel", "start", "finish"], "action", "Escolha o que deseja fazer.") : operation;
      const result = await postAction<PostResult>(res, "change_service_post", {
        actor: user, post_id: post.id, expected_revision: readVersion(body.expected_revision), operation: action, fields,
      });
      res.json(viewPost(result.post, result.post.contratante_id === user ? "author" : "assignee"));
    } catch (error) { next(error); }
  };
}

export async function sendProposal(req: Request, res: Response, next: NextFunction) {
  try {
    const body = record(req.body);
    const message = shortText(body.note, 500, "note");
    if (containsDirectContact(message)) invalidField("note", "Combine o contato depois que o morador escolher uma proposta.");
    type Result = { result: string; proposal: Record<string, unknown> };
    const outcome = await postAction<Result>(res, "send_service_post_proposal", {
      actor: actor(req), post_id: uuid(req.params.id), expected_revision: readVersion(body.expected_revision),
      message: message || null,
    });
    res.json({ id: outcome.proposal.id, note: outcome.proposal.note, state: outcome.proposal.state });
  } catch (error) { next(error); }
}

export async function listPostProposals(req: Request, res: Response, next: NextFunction) {
  try {
    const post = await loadPost(req.params.id);
    requireAuthor(post, actor(req));
    const { limit, cursor } = pagination(req.query);
    let query = supabase.from("service_request_proposals")
      .select("id, note, state, request_revision, submitted_at, worker_id, worker:workers(nome)")
      .eq("request_id", post.id).order("submitted_at", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
    if (cursor) query = query.or(cursorFilter("submitted_at", cursor));
    const { data, error } = await query;
    if (error) throw new HttpError(503, "Não foi possível carregar as propostas.");
    const items = (data ?? []).map(item => ({ ...item,
      state: item.state === "pending" && item.request_revision !== post.revision ? "stale" : item.state }));
    res.json(pageResult(items, limit, row => row.submitted_at));
  } catch (error) { next(error); }
}

export async function ownPostProposal(req: Request, res: Response, next: NextFunction) {
  try {
    const user = actor(req);
    await workerArea(user);
    const { data, error } = await supabase.from("service_request_proposals").select(PROPOSAL_FIELDS)
      .eq("request_id", uuid(req.params.id)).eq("worker_id", user).maybeSingle();
    if (error) throw new HttpError(503, "Não foi possível conferir sua proposta.");
    if (data?.state === "pending") {
      const post = await loadPost(req.params.id);
      if (data.request_revision !== post.revision) return res.json({ ...data, state: "stale" });
    }
    res.json(data);
  } catch (error) { next(error); }
}

export async function listOwnProposals(req: Request, res: Response, next: NextFunction) {
  try {
    const user = actor(req);
    await workerArea(user);
    const { limit, cursor } = pagination(req.query);
    let query = supabase.from("service_request_proposals")
      .select("id, request_id, state, request_revision, note, submitted_at, post:service_requests(titulo, status, revision)")
      .eq("worker_id", user).order("submitted_at", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
    if (cursor) query = query.or(cursorFilter("submitted_at", cursor));
    const { data, error } = await query;
    if (error) throw new HttpError(503, "Não foi possível carregar suas propostas.");
    const items = (data ?? []).map(item => {
      const post = item.post as unknown as { titulo: string; status: string; revision: number };
      const state = item.state === "pending" && post?.revision !== item.request_revision ? "stale" : item.state;
      return { id: item.id, request_id: item.request_id, state, note: item.note,
        submitted_at: item.submitted_at, titulo: post?.titulo, status: post?.status };
    });
    res.json(pageResult(items, limit, row => row.submitted_at));
  } catch (error) { next(error); }
}

export async function selectProposal(req: Request, res: Response, next: NextFunction) {
  try {
    const { expected_revision } = record(req.body);
    const result = await postAction<PostResult>(res, "accept_service_post_proposal", {
      actor: actor(req), post_id: uuid(req.params.id), proposal_id: uuid(req.params.proposalId),
      expected_revision: readVersion(expected_revision),
    });
    res.json(viewPost(result.post, "author"));
  } catch (error) { next(error); }
}

export function postContact(operation: "read" | "share" | "revoke") {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      let address: string | null = null;
      let phone: string | null = null;
      if (operation === "share") {
        const body = record(req.body);
        if (body.confirmar !== true) invalidField("confirmar", "Confirme que quer mostrar esses dados ao profissional escolhido.");
        address = shortText(body.endereco, 240, "endereco") || null;
        const typedPhone = shortText(body.telefone, 40, "telefone");
        phone = typedPhone ? normalizePhone(typedPhone) : null;
        if (typedPhone && !phone) invalidField("telefone", "Digite o telefone com DDD, por exemplo 11 91234-5678.");
        if (address && address.length < 8) invalidField("endereco", "Digite rua e número, por exemplo Rua das Flores, 20.");
        if (!address && !phone) invalidField("endereco", "Preencha um endereço ou um telefone para compartilhar.");
      }
      const result = await postAction<{ result: string; contact: unknown }>(res, "service_post_contact", {
        actor: actor(req), post_id: uuid(req.params.id), operation, address, phone,
      });
      res.json(result.contact);
    } catch (error) { next(error); }
  };
}

export async function reportPost(req: Request, res: Response, next: NextFunction) {
  try {
    const body = record(req.body);
    const reason = choice(body.reason, REPORT_REASONS, "reason", "Escolha o motivo da denúncia.");
    await postAction(res, "report_service_post", {
      actor: actor(req), post_id: uuid(req.params.id), report_reason: reason,
      report_note: shortText(body.note, 300, "note") || null,
    }, 86400);
    res.status(204).send();
  } catch (error) { next(error); }
}
