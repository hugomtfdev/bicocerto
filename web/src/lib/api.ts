import { supabase } from "./supabase";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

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
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error ?? `Erro ${res.status} ao chamar ${path}`, body.code, body.fieldErrors);
  }

  // Respostas 204 (como apagar um serviço) vêm sem corpo JSON.
  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}
