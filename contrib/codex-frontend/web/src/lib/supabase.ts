import { createClient } from "@supabase/supabase-js";
import { assertConfiguration, configurationError, configuredFetch } from "./supabase-config";

// Referências diretas são necessárias para o Next incluir NEXT_PUBLIC_* no bundle.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
export const supabaseConfigurationError = configurationError(url, key);
export function assertSupabaseConfigured() { assertConfiguration(supabaseConfigurationError); }

// O objeto continua existindo no prerender sem exigir credenciais de produção,
// mas o fallback nunca pode ser usado por login/cadastro/API em runtime.
export const supabase = createClient(
  supabaseConfigurationError ? "https://placeholder.supabase.co" : url!,
  supabaseConfigurationError ? "placeholder-anon-key" : key!,
  { global: { fetch: configuredFetch(supabaseConfigurationError) } },
);
