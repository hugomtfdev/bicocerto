"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "./api";
import { isOnline, isRecoverableReadError, subscribeNetworkChanges } from "./network";
import { createLatestRequest } from "./async-requests";

type Resource<T> = {
  url: string;
  attempt: number;
  data: T | null;
  error: string | null;
  loading: boolean;
};

// O resultado pertence à URL que o produziu. Uma troca de filtro/rota oculta
// os dados anteriores já no render, antes mesmo de o efeito cancelar o GET.
export function useApiResource<T>(url: string, fallbackError: string) {
  const [attempt, setAttempt] = useState(0);
  const [resource, setResource] = useState<Resource<T>>({
    url, attempt, data: null, error: null, loading: true,
  });

  useEffect(() => {
    const request = createLatestRequest();
    let failed = false;
    function load() {
      failed = false;
      void request.run((signal) => apiFetch<T>(url, { signal }), {
        onSuccess: (data) => setResource({ url, attempt, data, error: null, loading: false }),
        onError: (error) => {
          failed = isRecoverableReadError(error);
          setResource({ url, attempt, data: null, error: error instanceof Error ? error.message : fallbackError, loading: false });
        },
      });
    }
    load();
    const unsubscribe = subscribeNetworkChanges(() => {
      // Só recupera uma leitura falha. Não recarrega editores já preenchidos.
      if (isOnline() && failed) {
        setResource({ url, attempt, data: null, error: null, loading: true });
        load();
      }
    });
    return () => { unsubscribe(); request.cancel(); };
  }, [url, fallbackError, attempt]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);
  const update = useCallback((apply: (data: T) => T) => {
    setResource(current => current.url === url && current.data !== null
      ? { ...current, data: apply(current.data) } : current);
  }, [url]);

  if (resource.url !== url || resource.attempt !== attempt) {
    const pending: Resource<T> = { url, attempt, data: null, error: null, loading: true };
    // Ajuste condicionado à chave: também cobre A → B → A sem reutilizar erro/dados antigos.
    setResource(pending);
    return { ...pending, retry, update };
  }
  return { ...resource, retry, update };
}
