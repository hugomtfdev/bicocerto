const MISSING = "Supabase não configurado. Preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY em web/.env.local e reinicie o Next.js (em produção, refaça o build).";

export function configurationError(url?: string, key?: string): string | null {
  if (!url?.trim() || !key?.trim()) return MISSING;
  let parsed: URL;
  try { parsed = new URL(url.trim()); } catch { return "NEXT_PUBLIC_SUPABASE_URL inválida. Use a Project URL do painel Supabase."; }
  if (!["https:", "http:"].includes(parsed.protocol)) return "A Project URL do Supabase deve usar https:// ou http://.";
  if (["placeholder.supabase.co", "your-project.supabase.co"].includes(parsed.hostname)
    || ["your-anon-key", "placeholder-anon-key"].includes(key.trim())) return MISSING;
  if (key.trim().startsWith("sb_secret_")) return "Use a chave pública publishable/anon no web. A chave secret pertence somente ao backend.";
  return null;
}
export function assertConfiguration(error: string | null): void {
  if (error) throw new Error(error);
}

// Defesa adicional: mesmo um futuro consumidor que esqueça a guarda não pode
// transformar o fallback de prerender em uma chamada de rede de verdade.
export function configuredFetch(error: string | null, transport: typeof fetch = (...args) => fetch(...args)): typeof fetch {
  return async (...args) => { assertConfiguration(error); return transport(...args); };
}
export function authErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    if (error.name === "AuthRetryableFetchError" || /failed to fetch|fetch failed|networkerror|network request failed/i.test(error.message)) {
      return "Não foi possível conectar ao Supabase. Confira a Project URL, a conexão e se o projeto está ativo. O resultado da tentativa pode ser incerto; confira seu e-mail ou tente entrar antes de repetir o cadastro.";
    }
    return error.message;
  }
  return fallback;
}
