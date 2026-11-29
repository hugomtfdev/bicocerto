import { supabase } from "./supabase";

// No emulador Android, "localhost" não aponta pro seu PC — use o IP da
// máquina na rede local (ex.: http://192.168.0.10:3333) ou o túnel do
// `expo start --tunnel`. Configure em EXPO_PUBLIC_API_URL.
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3333";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public fieldErrors?: Record<string, string>,
  ) { super(message); }
}

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  return requisitar<T>(path, options, await authHeaders());
}

export function lerPublico<T>(path: string, options: Pick<RequestInit, "signal"> = {}): Promise<T> {
  return requisitar<T>(path, options, {});
}

async function requisitar<T>(path: string, options: RequestInit, autorizacao: Record<string, string>): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...autorizacao,
      ...options.headers,
    },
  }).catch(() => { throw new Error("Não foi possível acessar a API. Confira a conexão e o IP em EXPO_PUBLIC_API_URL."); });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error ?? `Erro ${res.status} ao chamar ${path}`, body.code, body.fieldErrors);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
