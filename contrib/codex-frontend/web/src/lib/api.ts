import { supabase, assertSupabaseConfigured } from "./supabase";
import { assertOnline, NetworkError, RequestTimeoutError, withRequestDeadline } from "./network";
import { notifyUnauthorized } from "./session-events";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const writing = !["GET", "HEAD"].includes((options.method ?? "GET").toUpperCase());
  let sent = false;
  try {
    assertSupabaseConfigured();
    assertOnline();
    return await withRequestDeadline(async (signal) => {
      const { data, error } = await supabase.auth.getSession();
      signal.throwIfAborted();
      if (error) throw error;
      const token = data.session?.access_token;
      if (!token) throw new ApiError(401, "Sua sessão terminou. Entre novamente.");
      const headers = new Headers(options.headers);
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      headers.set("Authorization", "Bearer " + token);
      sent = true;
      const res = await fetch(API_URL + path, { ...options, headers, signal });
      signal.throwIfAborted();
      if (!res.ok) {
        if (res.status === 401) notifyUnauthorized(token);
        const body = await res.json().catch(() => null);
        throw new ApiError(res.status, body?.error ?? "Erro " + res.status + " ao chamar " + path);
      }
      if (res.status === 204) return undefined as T;
      try { return await res.json() as T; }
      catch (error) { if (writing) throw new NetworkError(true); throw error; }
    }, options.signal);
  } catch (error) {
    if (options.signal?.aborted) throw options.signal.reason;
    if (error instanceof TypeError || error instanceof RequestTimeoutError) throw new NetworkError(sent && writing);
    throw error;
  }
}
