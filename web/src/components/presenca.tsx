"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { acompanharPresenca, manterPresenca, type Presenca } from "../../../shared/presenca";
import { apiFetch } from "@/lib/api";
import { supabase } from "@/lib/supabase";

function observarVisibilidade(aoMudar: () => void) {
  document.addEventListener("visibilitychange", aoMudar);
  return () => document.removeEventListener("visibilitychange", aoMudar);
}

function abaVisivel() {
  return document.visibilityState === "visible";
}

function useAbaVisivel() {
  return useSyncExternalStore(observarVisibilidade, abaVisivel, () => false);
}

export function SinalDePresenca() {
  const visivel = useAbaVisivel();
  useEffect(() => {
    if (!visivel) return;
    return manterPresenca((aoMudar) => {
      const { data } = supabase.auth.onAuthStateChange((_, sessao) => aoMudar(sessao?.user.id ?? null));
      return () => data.subscription.unsubscribe();
    }, (signal) => supabase.rpc("registrar_presenca").abortSignal(signal));
  }, [visivel]);
  return null;
}

function StatusPresenca({ pedidoId }: { pedidoId: string }) {
  const [texto, setTexto] = useState<string | null>(null);
  useEffect(() => acompanharPresenca((signal) =>
    apiFetch<Presenca | null>(`/api/service-requests/${pedidoId}/presence`, { signal }), setTexto), [pedidoId]);

  return texto && <p className="mt-1 text-sm font-medium text-floresta">{texto}</p>;
}

export function PresencaDaConversa({ pedidoId }: { pedidoId: string }) {
  const visivel = useAbaVisivel();
  return visivel && <StatusPresenca key={pedidoId} pedidoId={pedidoId} />;
}
