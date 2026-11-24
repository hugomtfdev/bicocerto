"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/session-provider";
import type { UserRole } from "./types";
import { homeForRole } from "./navigation";

// A tela só monta seus efeitos após sessão/perfil válidos. Um refresh do token
// mantém a pessoa atual; troca de conta desmonta todo o estado protegido.
export function useExigirLogin(role?: UserRole) {
  const router = useRouter();
  const session = useSession();
  const { state } = session;
  useEffect(() => {
    if (state.status === "anonymous") router.replace("/login");
    if (state.status === "incomplete") router.replace("/cadastro");
    if (state.status === "ready" && role && state.role !== role) {
      router.replace(homeForRole(state.role));
    }
  }, [state, role, router]);
  return session;
}
