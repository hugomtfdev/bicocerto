import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, apiFetch } from "./api";
import { supabase } from "./supabase";
import type { ServiceCategory } from "./types";

export const PILOT_CITY = "Morro Agudo - SP";
export const WORKER_DRAFT = "/api/users/worker-draft";
export const WORKER_MEDIA_BUCKET = "bicocerto-worker-media";

export interface WorkerPhoto {
  id: string;
  kind: "avatar" | "portfolio";
  description: string;
  url: string | null;
}

export interface WorkerFormValues {
  nome: string;
  telefone: string;
  cidade: string;
  categorias: ServiceCategory[];
  service_neighborhoods: string[];
  bio: string;
  media_ids: string[];
}

type SnapshotValues = Partial<WorkerFormValues> & { profile_revision?: number };
type Area = { id: string; name: string };
type Draft = { step: number; version: number; form_values: SnapshotValues };
type DraftResult = { draft: Draft | null; media: WorkerPhoto[]; areas: Area[] };
type WorkerProfile = Omit<WorkerFormValues, "bio" | "media_ids"> & {
  bio: string | null;
  profile_revision: number;
  media: WorkerPhoto[];
};

const initialValues: WorkerFormValues = {
  nome: "", telefone: "", cidade: PILOT_CITY, categorias: [],
  service_neighborhoods: [], bio: "", media_ids: [],
};

export function formatPhone(value: string) {
  if (!/^\+?[\d\s().-]+$/u.test(value.trim())) return null;
  const digits = value.replace(/\D/g, "");
  const local = /^55\d{10,11}$/.test(digits) ? digits.slice(2) : digits;
  if (!/^[1-9]{2}\d{8,9}$/.test(local)) return null;
  return "(" + local.slice(0, 2) + ") " + local.slice(2, -4) + "-" + local.slice(-4);
}

export function checkWorkerStep(step: number, fields: WorkerFormValues, original: WorkerFormValues) {
  const errors: Record<string, string> = {};
  if (step === 2 || step === 5) {
    if (fields.nome.trim().length < 2 && (!original.nome || fields.nome !== original.nome)) {
      errors.nome = "Digite seu nome, por exemplo Maria da Silva.";
    }
    if (!formatPhone(fields.telefone) && (!original.telefone || fields.telefone !== original.telefone)) {
      errors.telefone = "Digite o telefone com DDD, por exemplo 11 91234-5678.";
    }
  }
  if ((step === 3 || step === 5) && fields.categorias.length === 0) {
    errors.categorias = "Marque pelo menos um tipo de trabalho que você faz.";
  }
  return errors;
}

export function stepForField(field: string) {
  if (field === "email" || field === "password") return 1;
  if (field === "nome" || field === "telefone") return 2;
  if (field === "media_ids") return 4;
  return 3;
}

export function workerError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Sua sessão precisa ser renovada. Entre de novo para continuar.";
    return error.message;
  }
  return "Não foi possível conectar. Seus dados continuam nesta tela. Tente de novo.";
}

export async function workerFetch<T>(userId: string, path: string, options: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.id !== userId) throw new ApiError(401, "Entre com a mesma conta para continuar.");
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 15_000);
  options.signal?.addEventListener("abort", abort, { once: true });
  if (options.signal?.aborted) abort();

  try {
    return await apiFetch<T>(path, {
      ...options,
      signal: controller.signal,
      headers: { Authorization: "Bearer " + data.session.access_token },
    });
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
  }
}

function workerSnapshot(fields: WorkerFormValues, original: WorkerFormValues, revision: number | null) {
  if (revision === null) return fields;
  const changed = (Object.keys(fields) as (keyof WorkerFormValues)[]).filter(key =>
    key === "media_ids" || JSON.stringify(fields[key]) !== JSON.stringify(original[key]));
  return Object.assign(Object.fromEntries(changed.map(key => [key, fields[key]])), {
    profile_revision: revision,
  }) as SnapshotValues;
}


export function useWorkerSessionWarning(userId: string) {
  const [warning, setWarning] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (timer) clearTimeout(timer);
      const expires = session?.user.id === userId ? session.expires_at : undefined;
      if (!expires) {
        setWarning(true);
        return;
      }
      setWarning(false);
      timer = setTimeout(() => setWarning(true), Math.max(0, expires * 1000 - Date.now() - 60_000));
    });
    return () => {
      if (timer) clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, [userId]);
  return warning;
}

export function useWorkerDraft(userId: string | null, editing: boolean) {
  const [values, setValues] = useState(initialValues);
  const [original, setOriginal] = useState(initialValues);
  const [profileRevision, setProfileRevision] = useState<number | null>(null);
  const [step, setStep] = useState(2);
  const [media, setMedia] = useState<WorkerPhoto[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [hydratedUser, setHydratedUser] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [syncState, setSyncState] = useState<"idle" | "saving" | "saved" | "error" | "expired" | "conflict">("idle");
  const [savedKey, setSavedKey] = useState("");
  const [hasDraft, setHasDraft] = useState(false);
  const [reload, setReload] = useState(0);
  const persisted = useRef<{ key: string; version: number | null }>({ key: "", version: null });
  const saves = useRef<Promise<number | null>>(Promise.resolve(null));
  const closed = useRef(false);
  const reviewLatest = useRef(false);
  const fields = useMemo(() => workerSnapshot(values, original, profileRevision), [values, original, profileRevision]);
  const snapshot = JSON.stringify({ step, form_values: fields });
  const loaded = Boolean(userId && hydratedUser === userId && !loadError);
  const dirty = loaded && savedKey !== snapshot;

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const profile = editing ? workerFetch<WorkerProfile>(userId, "/api/workers/me", options) : Promise.resolve(null);
    Promise.all([workerFetch<DraftResult>(userId, WORKER_DRAFT, options), profile]).then(([result, existing]) => {
      if (controller.signal.aborted) return;
      const baseline = existing ? {
        nome: existing.nome, telefone: existing.telefone, cidade: existing.cidade,
        categorias: existing.categorias, service_neighborhoods: existing.service_neighborhoods,
        bio: existing.bio ?? "", media_ids: existing.media.map(photo => photo.id),
      } : initialValues;
      const restored: WorkerFormValues = { ...baseline, ...result.draft?.form_values,
        bio: result.draft?.form_values.bio ?? baseline.bio };
      const savedStep = result.draft?.step ?? 2;
      const savedRevision = result.draft?.form_values.profile_revision ?? existing?.profile_revision ?? null;
      const nextStep = reviewLatest.current && existing ? 5 : savedStep;
      const revision = reviewLatest.current && existing ? existing.profile_revision : savedRevision;
      reviewLatest.current = false;
      const key = JSON.stringify({ step: savedStep, form_values: workerSnapshot(restored, baseline, savedRevision) });
      persisted.current = { key, version: result.draft?.version ?? null };
      closed.current = false;
      setValues(restored);
      setOriginal(baseline);
      setMedia([...new Map([...(existing?.media ?? []), ...result.media].map(photo => [photo.id, photo])).values()]);
      setAreas(result.areas);
      setStep(nextStep);
      setProfileRevision(revision);
      setSavedKey(key);
      setHasDraft(Boolean(result.draft));
      setSyncState(revision !== null && revision !== existing?.profile_revision ? "conflict" : "idle");
      setHydratedUser(userId);
    }).catch(error => {
      if (!controller.signal.aborted) setLoadError(workerError(error));
    });
    return () => controller.abort();
  }, [editing, reload, userId]);

  const save = useCallback((key: string, ensureVersion = false) => {
    const next = saves.current.then(async () => {
      if (!userId || closed.current) return null;
      if (key === persisted.current.key && (!ensureVersion || persisted.current.version !== null)) {
        return persisted.current.version;
      }
      setSyncState("saving");
      try {
        const draft = await workerFetch<Draft>(userId, WORKER_DRAFT, {
          method: "PUT",
          body: JSON.stringify({ ...JSON.parse(key), version: persisted.current.version }),
        });
        persisted.current = { key, version: draft.version };
        setSavedKey(key);
        setHasDraft(true);
        setSyncState("saved");
        return draft.version;
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) setSyncState("conflict");
        else if (error instanceof ApiError && error.status === 401) setSyncState("expired");
        else setSyncState("error");
        return null;
      }
    });
    saves.current = next;
    return next;
  }, [userId]);

  useEffect(() => {
    if (!dirty || syncState === "conflict" || syncState === "error" || syncState === "expired") return;
    const timer = setTimeout(() => void save(snapshot), 650);
    return () => clearTimeout(timer);
  }, [dirty, save, snapshot, syncState]);

  function retryLoad() {
    setHydratedUser(null);
    setLoadError("");
    setReload(value => value + 1);
  }

  function reviewSavedVersion() {
    reviewLatest.current = true;
    retryLoad();
  }

  async function discard() {
    if (!userId) return;
    await saves.current;
    if (persisted.current.version !== null) {
      await workerFetch(userId, WORKER_DRAFT, {
        method: "DELETE", body: JSON.stringify({ version: persisted.current.version }),
      });
    }
    closed.current = true;
    retryLoad();
  }

  function markSaved() {
    closed.current = true;
    setSavedKey(snapshot);
    setHasDraft(false);
  }

  return {
    values, setValues, original, media, setMedia, areas, step, setStep, profileRevision,
    loaded, loadError, hasDraft, dirty, retryLoad, reviewSavedVersion, discard, markSaved,
    syncState: dirty && (syncState === "idle" || syncState === "saved") ? "saving" as const : syncState,
    payload: fields,
    flush: () => save(snapshot, true),
  };
}
