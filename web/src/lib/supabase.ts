import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Placeholder evita que `next build`/prerender quebre antes de existir
  // um projeto Supabase configurado. Em runtime, login/cadastro vão
  // falhar com um erro claro até você preencher web/.env.local.
  console.warn(
    "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY não configurados. Veja web/.env.local.example"
  );
}

export const supabase = createClient(
  supabaseUrl ?? "https://placeholder.supabase.co",
  supabaseAnonKey ?? "placeholder-anon-key",
  { auth: {
    detectSessionInUrl: (_url, params) => params.type !== "recovery" && Boolean(
      params.access_token || params.error || params.error_description || params.error_code
    ),
  } }
);

export function criarAuthRecuperacao() {
  return createClient(
    supabaseUrl ?? "https://placeholder.supabase.co",
    supabaseAnonKey ?? "placeholder-anon-key",
    { auth: {
      storageKey: "bicocerto-recuperacao",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    } }
  ).auth;
}
