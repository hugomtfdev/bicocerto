"use client";
import { useRef, useState } from "react";
import { draftKey, readDraft, clearDraftIfUnchanged, saveDraft } from "./session-drafts";

function storage() { try { return typeof window === "undefined" ? null : window.sessionStorage; } catch { return null; } }

// Usado somente em filhos de ExigirLogin: eles montam no cliente após validar
// a pessoa. A chave é estável na instância (pedido/usuário são isolados por key).
export function useSessionDraft<T>(userId: string, form: string, initial: T, validate: (value: unknown) => value is T) {
  const key = draftKey(userId, form);
  const [loaded] = useState(() => readDraft(storage(), key, validate));
  const [value, setValue] = useState<T>(loaded ?? initial);
  const current = useRef(value);
  const [saved, setSaved] = useState(loaded !== undefined);
  const [available, setAvailable] = useState(() => storage() !== null);

  // Escreve no evento de edição, nunca dentro de updater React/efeito de mount.
  // Assim cleanup/StrictMode não recriam um rascunho apagado após sucesso.
  function update(next: T | ((previous: T) => T)) {
    const result = typeof next === "function" ? (next as (previous: T) => T)(current.current) : next;
    current.current = result;
    setValue(result);
    const stored = saveDraft(storage(), key, result);
    setSaved(stored);
    setAvailable(stored);
  }
  function clearIfUnchanged(snapshot: T, replacement?: T) {
    if (!clearDraftIfUnchanged(storage(), key, current.current, snapshot)) return false;
    setSaved(false);
    if (replacement !== undefined) { current.current = replacement; setValue(replacement); }
    return true;
  }
  return { value, update, clearIfUnchanged, saved, available };
}
