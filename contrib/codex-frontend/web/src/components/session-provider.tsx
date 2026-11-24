"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { supabase, supabaseConfigurationError } from "@/lib/supabase";
import { ApiError, apiFetch } from "@/lib/api";
import { isOnline, subscribeNetworkChanges } from "@/lib/network";
import { purgeOtherDrafts } from "@/lib/session-drafts";
import { subscribeUnauthorized } from "@/lib/session-events";
import type { UserProfile } from "@/lib/types";
import { watchSession, type SessionState } from "@/lib/session-state";

const SessionContext = createContext<{ state: SessionState; retry: () => void } | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>(supabaseConfigurationError ? { status: "error", message: supabaseConfigurationError } : { status: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (supabaseConfigurationError) return;
    const observer = watchSession(
      supabase.auth,
      (signal) => apiFetch<UserProfile>("/api/users/me", { signal }),
      (next) => {
        if (next.status === "anonymous" || next.status === "ready" || next.status === "incomplete") {
          try { purgeOtherDrafts(window.sessionStorage, next.status === "anonymous" ? undefined : next.userId); } catch { /* Armazenamento indisponível não bloqueia Auth. */ }
        }
        setState(next);
      },
      (error) => error instanceof ApiError ? error.status : undefined,
    );
    const unsubscribe = subscribeUnauthorized(observer.rejectToken);
    return () => { unsubscribe(); observer.stop(); };
  }, [attempt]);

  useEffect(() => subscribeNetworkChanges(() => {
    if (isOnline() && state.status === "error" && state.retryable) setAttempt(value => value + 1);
  }), [state]);

  return <SessionContext.Provider value={{ state, retry: () => { setState(supabaseConfigurationError ? { status: "error", message: supabaseConfigurationError } : { status: "checking" }); setAttempt(value => value + 1); } }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession requer SessionProvider.");
  return context;
}

export function useAuthenticatedSession() {
  const { state } = useSession();
  if (state.status !== "ready") throw new Error("Conteúdo autenticado requer ExigirLogin.");
  return state;
}
