import { DRAFT_POLICY } from "./policies";
const PREFIX = "bicocerto:draft:v" + DRAFT_POLICY.version + ":";
export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
export function draftKey(userId: string, form: string) { return PREFIX + encodeURIComponent(userId) + ":" + encodeURIComponent(form); }
export function readDraft<T>(storage: DraftStorage | null, key: string, validate: (value: unknown) => value is T, now = Date.now()): T | undefined {
  try {
    const item = JSON.parse(storage?.getItem(key) ?? "null");
    if (!item || item.version !== DRAFT_POLICY.version || typeof item.savedAt !== "number" || now - item.savedAt < 0 || now - item.savedAt > DRAFT_POLICY.maxAgeMs || !validate(item.value)) return undefined;
    return item.value;
  } catch { return undefined; }
}
export function saveDraft<T>(storage: DraftStorage | null, key: string, value: T, now = Date.now()) {
  try { if (!storage) return false; storage.setItem(key, JSON.stringify({ version: DRAFT_POLICY.version, savedAt: now, value })); return true; }
  catch { return false; }
}
export function removeDraft(storage: DraftStorage | null, key: string) {
  try { storage?.removeItem(key); } catch { /* Mantém o formulário utilizável se o navegador bloquear storage. */ }
}
export function sameDraft(a: unknown, b: unknown) { return JSON.stringify(a) === JSON.stringify(b); }
export function clearDraftIfUnchanged(storage: DraftStorage | null, key: string, current: unknown, snapshot: unknown) {
  if (!sameDraft(current, snapshot)) return false;
  removeDraft(storage, key);
  return true;
}
export function purgeOtherDrafts(storage: DraftStorage, userId?: string) {
  const keep = userId ? PREFIX + encodeURIComponent(userId) + ":" : undefined;
  for (let index = storage.length - 1; index >= 0; index--) {
    const key = storage.key(index);
    if (key?.startsWith(PREFIX) && (!keep || !key.startsWith(keep))) storage.removeItem(key);
  }
}
