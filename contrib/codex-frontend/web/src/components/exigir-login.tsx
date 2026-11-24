"use client";

import ResourceFeedback from "./resource-feedback";
import { Fragment } from "react";
import { useExigirLogin } from "@/lib/use-exigir-login";
import type { UserRole } from "@/lib/types";

export default function ExigirLogin({ children, role }: { children: React.ReactNode; role?: UserRole }) {
  const { state, retry } = useExigirLogin(role);
  if (state.status === "error") return (
    <main id="conteudo-principal" tabIndex={-1} className="mx-auto w-full max-w-xl p-6">
      <ResourceFeedback error={state.message} errorId="erro-sessao" onRetry={retry} />
    </main>
  );
  if (state.status !== "ready" || (role && state.role !== role)) {
    return <main id="conteudo-principal" tabIndex={-1} className="p-6"><p role="status">Verificando acesso...</p></main>;
  }
  return <Fragment key={state.userId}>{children}</Fragment>;
}
