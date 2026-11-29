import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, apiFetch } from "./api";
import type { ServiceCategory } from "./types";

export const POSTS = "/api/service-requests/posts";
export const POST_MEDIA_BUCKET = "bicocerto-service-post-media";

export const OPEN_STATUS = {
  rascunho: "Rascunho", aberto: "Aberto", aceito: "Aguardando início",
  em_andamento: "Em andamento", concluido: "Concluído", cancelado: "Cancelado",
};
export const URGENCY_LABELS = { hoje: "Hoje", proximos_dias: "Nos próximos dias", pode_esperar: "Pode esperar" };
export const TIME_LABELS = { manha: "De manhã", tarde: "À tarde", noite: "À noite", combinar: "A combinar" };
export const PROPOSAL_STATUS = { pending: "Enviada", stale: "Pedido mudou. Confirme de novo.", accepted: "Escolhida", declined: "Outra proposta foi escolhida ou o pedido foi fechado." };
export const REPORT_LABELS = { dados_pessoais: "Dados pessoais", conteudo_inadequado: "Conteúdo inadequado", spam: "Spam ou repetição", outro: "Outro motivo" };

export interface PostFields {
  categoria: ServiceCategory | "";
  subcategoria: string;
  titulo: string;
  descricao: string;
  bairro: string | null;
  urgencia: keyof typeof URGENCY_LABELS | null;
  prazo: string | null;
  orcamento_min_centavos: number | null;
  orcamento_max_centavos: number | null;
  horarios: (keyof typeof TIME_LABELS)[];
}

export interface Post extends PostFields {
  id: string;
  status: keyof typeof OPEN_STATUS;
  cidade: string;
  bairro_nome: string | null;
  revision: number;
  viewer: "author" | "worker" | "assignee";
}
export interface PostPhoto { id: string; url: string | null; description: string | null }
export interface PostDetail extends Post {
  media: PostPhoto[];
  canChat: boolean;
  canReview: boolean;
  myId: string;
}
export interface PostProposal {
  id: string;
  state: keyof typeof PROPOSAL_STATUS;
  note: string | null;
  worker?: { nome: string } | null;
  titulo?: string;
  status?: keyof typeof OPEN_STATUS;
  request_id?: string;
}
export interface PostOptions { cidade: string; areas: { id: string; name: string }[] }
export interface SharedContact { endereco: string | null; telefone: string | null }

type Page<T> = { items: T[]; nextCursor: string | null };
const emptyFields: PostFields = {
  categoria: "", subcategoria: "", titulo: "", descricao: "", bairro: null, urgencia: null, prazo: null,
  orcamento_min_centavos: null, orcamento_max_centavos: null, horarios: ["combinar"],
};

export function postError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Entre na sua conta para continuar.";
    return Object.values(error.fieldErrors ?? {})[0] || error.message;
  }
  return "Não foi possível conectar. Seus dados continuam nesta tela. Tente de novo.";
}

export async function postFetch<T = unknown>(path: string, options: RequestInit = {}) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 15_000);
  if (options.signal?.aborted) abort();
  else options.signal?.addEventListener("abort", abort, { once: true });
  try {
    return await apiFetch<T>(path, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
  }
}

export function usePostResource<T>(path: string | null, refreshKey = 0) {
  const key = path + ":" + refreshKey;
  const [resource, setResource] = useState<{ key: string; data: T | null; error: string }>({ key: "", data: null, error: "" });
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    postFetch<T>(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResource({ key, data, error: "" });
    }).catch(error => {
      if (!controller.signal.aborted) setResource({ key, data: null, error: postError(error) });
    });
    return () => controller.abort();
  }, [key, path]);
  const current = resource.key === key;
  return { data: current ? resource.data : null, error: current ? resource.error : "", loading: Boolean(path && !current) };
}

export function usePostPages<T extends { id: string }>(path: string | null, refreshKey = 0) {
  const initial = usePostResource<Page<T>>(path, refreshKey);
  const [extension, setExtension] = useState<{ page: Page<T>; current: Page<T> }>({ page: { items: [], nextCursor: null }, current: { items: [], nextCursor: null } });
  const [moreError, setMoreError] = useState<{ initial: Page<T>; text: string } | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const moreRequest = useRef<AbortController | null>(null);
  const extra = extension.page === initial.data ? extension.current : null;
  const items = [...new Map([...(initial.data?.items ?? []), ...(extra?.items ?? [])].map(item => [item.id, item])).values()];
  const cursor = extra ? extra.nextCursor : initial.data?.nextCursor;
  useEffect(() => () => { moreRequest.current?.abort(); moreRequest.current = null; }, [path, refreshKey]);

  async function next() {
    if (!path || !cursor || !initial.data || moreRequest.current) return;
    const first = initial.data;
    const controller = new AbortController();
    moreRequest.current = controller;
    setMoreError(null);
    setMoreBusy(true);
    try {
      const result = await postFetch<Page<T>>(path + (path.includes("?") ? "&" : "?") + "cursor=" + encodeURIComponent(cursor),
        { signal: controller.signal });
      if (controller.signal.aborted) return;
      setExtension({ page: first, current: { items: [...(extra?.items ?? []), ...result.items], nextCursor: result.nextCursor } });
    } catch (error) {
      if (!controller.signal.aborted) setMoreError({ initial: first, text: postError(error) });
    } finally {
      if (moreRequest.current === controller) moreRequest.current = null;
      setMoreBusy(false);
    }
  }
  return { ...initial, items, next, hasMore: Boolean(cursor), moreBusy, moreError: moreError?.initial === initial.data ? moreError.text : "" };
}

function draftKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const digits = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16));
  digits[12] = "4";
  digits[16] = "8";
  return [digits.slice(0, 8), digits.slice(8, 12), digits.slice(12, 16), digits.slice(16, 20), digits.slice(20)].map(part => part.join("")).join("-");
}

export function moneyText(value: number | null) {
  return value === null ? "" : (value / 100).toFixed(2).replace(".", ",");
}
export function budgetText(min: number | null, max: number | null) {
  if (min === null || max === null) return "A combinar";
  const format = (value: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value / 100);
  return min === max ? format(min) : format(min) + " a " + format(max);
}
export function dateText(value: string | null) {
  return value ? value.split("-").reverse().join("/") : "";
}
export function dateInput(value: string) {
  return /^\d{2}\/\d{2}\/\d{4}$/.test(value) ? value.split("/").reverse().join("-") : value;
}
function parseMoney(value: string) {
  const text = value.trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
  if (!text) return null;
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text) && !/^\d+\.\d{1,2}$/.test(text)) return NaN;
  const normalized = /^\d+\.\d{1,2}$/.test(text) ? text : text.replace(/\./g, "").replace(",", ".");
  const cents = Math.round(Number(normalized) * 100);
  return Number.isSafeInteger(cents) && cents <= 100_000_000 ? cents : NaN;
}

export function stepForPostField(field: string) {
  if (["categoria", "subcategoria", "titulo"].includes(field)) return 1;
  if (["bairro", "urgencia", "prazo", "horarios"].includes(field)) return 2;
  return 3;
}

export function useServicePostEditor(initial: PostDetail | null, onSaved: (id: string) => void) {
  const [fields, setFields] = useState<PostFields>(initial ? {
    categoria: initial.categoria, subcategoria: initial.subcategoria, titulo: initial.titulo,
    descricao: initial.descricao, bairro: initial.bairro, urgencia: initial.urgencia,
    prazo: initial.prazo, orcamento_min_centavos: initial.orcamento_min_centavos,
    orcamento_max_centavos: initial.orcamento_max_centavos, horarios: initial.horarios.length ? initial.horarios : ["combinar"],
  } : emptyFields);
  const [min, setMin] = useState(moneyText(initial?.orcamento_min_centavos ?? null));
  const [max, setMax] = useState(moneyText(initial?.orcamento_max_centavos ?? null));
  const [post, setPost] = useState<Post | null>(initial);
  const [photos, setPhotos] = useState(initial?.media ?? []);
  const [key] = useState(draftKey);
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const locked = useRef(false);
  const [savedKey, setSavedKey] = useState(() => JSON.stringify({ fields, min, max }));
  const dirty = savedKey !== JSON.stringify({ fields, min, max });

  const update = useCallback(<K extends keyof PostFields>(name: K, value: PostFields[K]) => {
    setFields(previous => ({ ...previous, [name]: value }));
  }, []);
  function chooseService(category: ServiceCategory, value: string, title: string) {
    setFields(current => ({
      ...current, categoria: category, subcategoria: value,
      titulo: !current.titulo || current.subcategoria !== value ? title : current.titulo,
    }));
  }
  function photoChanged(photo: PostPhoto | null, revision: number, removed?: string) {
    setPost(current => current ? { ...current, revision } : current);
    setPhotos(current => photo ? [...current.filter(item => item.id !== photo.id), photo] : current.filter(item => item.id !== removed));
  }

  async function save(action: "next" | "draft" | "submit") {
    if (locked.current || conflict) return;
    setMessage("");
    setNotice("");
    const invalid: Record<string, string> = {};
    if (!fields.categoria || !fields.subcategoria) invalid.subcategoria = "Escolha o serviço na lista.";
    const complete = action === "submit";
    if ((action === "next" && step === 1 || complete) && fields.titulo.trim().length < 3) invalid.titulo = "Digite um nome curto para o pedido.";
    if ((action === "next" && step === 2 || complete) && !fields.bairro) invalid.bairro = "Escolha o bairro ou a opção Outro bairro.";
    if ((action === "next" && step === 2 || complete) && !fields.urgencia) invalid.urgencia = "Escolha quando precisa do serviço.";
    if ((action === "next" && step === 3 || complete) && fields.descricao.trim().length < 10) {
      invalid.descricao = "Conte o que precisa em pelo menos 10 caracteres.";
    }
    const low = parseMoney(min);
    const high = parseMoney(max);
    if (Number.isNaN(low)) invalid.orcamento_min_centavos = "Digite um valor em reais, por exemplo 100,00.";
    if (Number.isNaN(high) || (low !== null && high !== null && high < low)) {
      invalid.orcamento_max_centavos = "Digite um valor igual ou maior que o mínimo.";
    }
    if ((action === "next" && step === 3 || complete) && (low === null) !== (high === null)) {
      invalid.orcamento_min_centavos = "Preencha os dois valores ou deixe os dois em branco.";
    }
    if (fields.prazo && !/^\d{4}-\d{2}-\d{2}$/.test(fields.prazo)) invalid.prazo = "Informe dia, mês e ano, por exemplo 30/11/2026.";
    setErrors(invalid);
    if (Object.keys(invalid).length) return;

    // Published edits are reviewed together before applying changes.
    if (post?.status === "aberto" && action === "next") {
      setStep(step + 1);
      return;
    }

    locked.current = true;
    setBusy(true);
    try {
      const current = post ?? await postFetch<Post>(POSTS, {
        method: "POST", body: JSON.stringify({ client_draft_id: key, categoria: fields.categoria, subcategoria: fields.subcategoria, titulo: fields.titulo }),
      });
      setPost(current);
      const path = POSTS + "/" + current.id;
      const updated = await postFetch<Post>(path, {
        method: "PATCH", body: JSON.stringify({
          ...fields, orcamento_min_centavos: low, orcamento_max_centavos: high, expected_revision: current.revision,
        }),
      });
      setPost(updated);
      setSavedKey(JSON.stringify({ fields, min, max }));
      if (complete && updated.status === "rascunho") {
        await postFetch(path + "/publish", { method: "POST", body: JSON.stringify({ expected_revision: updated.revision }) });
        onSaved(updated.id);
      } else if (complete) onSaved(updated.id);
      else {
        setNotice("Rascunho salvo.");
        if (action === "next") setStep(step + 1);
      }
    } catch (error) {
      setErrors(error instanceof ApiError ? error.fieldErrors ?? {} : {});
      if (error instanceof ApiError && error.status === 409) setConflict(true);
      setMessage(postError(error));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  async function reviewLatest() {
    if (!post || locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const latest = await postFetch<PostDetail>(POSTS + "/" + post.id);
      if (!["aberto", "rascunho"].includes(latest.status)) {
        setMessage("Este pedido já está fechado para alterações.");
        return;
      }
      setPost(latest);
      setPhotos(latest.media);
      setConflict(false);
      setErrors({});
      setMessage("");
      setStep(4);
      setNotice("O pedido mudou. Confira suas alterações antes de salvar.");
    } catch (error) {
      setMessage(postError(error));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return { fields, update, chooseService, post, photos, photoChanged, min, setMin, max, setMax,
    step, setStep, errors, message, notice, busy, save, dirty, conflict, reviewLatest };
}
