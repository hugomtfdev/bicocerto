import { createClient } from "@supabase/supabase-js";
import { env } from "./env";

// Cliente com a service_role key: usado só no backend, nunca no front-end.
// Ignora Row Level Security — por isso toda checagem de permissão
// (ex.: "só o dono da solicitação pode alterá-la") deve ser feita
// explicitamente nos controllers.
export const supabase = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

export const publico = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export function clienteDoUsuario(authorization: string) {
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
