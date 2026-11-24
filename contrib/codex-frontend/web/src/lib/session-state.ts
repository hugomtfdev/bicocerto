import { isRecoverableReadError } from "./network";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { UserRole, UserProfile } from "./types";
export type SessionState =
  | { status: "checking" }
  | { status: "anonymous" }
  | { status: "error"; message: string; retryable?: boolean }
  | { status: "incomplete"; userId: string }
  | { status: "ready"; userId: string; role: UserRole };

type Auth = Pick<SupabaseClient["auth"], "getSession" | "onAuthStateChange">;

// Coordena snapshot inicial, eventos de Auth e perfil com uma revisão comum.
// O callback Auth é síncrono: nenhuma chamada Supabase ocorre dentro do lock dele.
export function watchSession(
  auth: Auth,
  readProfile: (signal: AbortSignal) => Promise<Pick<UserProfile, "role">>,
  publish: (state: SessionState) => void,
  statusOf: (error: unknown) => number | undefined,
) {
  let active = true;
  let revision = 0;
  let token: string | null = null;
  let userId: string | null = null;
  let state: SessionState = { status: "checking" };
  let controller: AbortController | null = null;

  function emit(next: SessionState) {
    state = next;
    publish(next);
  }

  function apply(session: { access_token: string; user: { id: string } } | null) {
    if (!active) return;
    revision++;
    token = session?.access_token ?? null;
    // TOKEN_REFRESHED/SIGNED_IN da mesma pessoa não apagam formulários abertos.
    if (session && userId === session.user.id && state.status === "ready") return;
    userId = session?.user.id ?? null;
    controller?.abort();
    if (!session) { emit({ status: "anonymous" }); return; }
    emit({ status: "checking" });
    const current = new AbortController();
    controller = current;
    const version = revision;
    const id = session.user.id;
    void Promise.resolve().then(async () => {
      if (!active || current.signal.aborted) return;
      try {
        const profile = await readProfile(current.signal);
        if (active && version === revision) emit({ status: "ready", userId: id, role: profile.role });
      } catch (error) {
        if (!active || version !== revision) return;
        if (statusOf(error) === 404) emit({ status: "incomplete", userId: id });
        else if (statusOf(error) === 401) emit({ status: "anonymous" });
        else emit({ status: "error", message: error instanceof Error ? error.message : "Não foi possível verificar seu perfil.", retryable: isRecoverableReadError(error) });
      }
    });
  }

  const initialRevision = revision;
  const { data: { subscription } } = auth.onAuthStateChange((_event, session) => apply(session));
  void auth.getSession().then(({ data, error }) => {
    if (!active || initialRevision !== revision) return;
    if (error) emit({ status: "error", message: error.message, retryable: isRecoverableReadError(error) });
    else apply(data.session);
  }).catch((error) => {
    if (active && initialRevision === revision) emit({ status: "error", message: "Não foi possível verificar sua sessão. Tente novamente.", retryable: isRecoverableReadError(error) });
  });

  return {
    rejectToken(rejected: string) { if (active && token === rejected) apply(null); },
    stop() {
      active = false;
      revision++;
      controller?.abort();
      subscription.unsubscribe();
    },
  };
}
