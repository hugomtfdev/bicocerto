import { NETWORK_POLICY } from "./policies";

export class NetworkError extends Error {
  constructor(public readonly uncertain = false) {
    super(uncertain
      ? "A conexão falhou após o envio. A operação pode ter sido salva. Confira o resultado antes de enviar novamente."
      : "Não foi possível conectar. Seus campos foram mantidos; tente novamente quando a conexão voltar.");
    this.name = "NetworkError";
  }
}
export class RequestTimeoutError extends Error {
  constructor() { super("A requisição demorou demais."); this.name = "RequestTimeoutError"; }
}

// onLine é apenas um indício. Estar online não garante que a API esteja acessível.
export function isOnline() { return typeof navigator === "undefined" || navigator.onLine !== false; }
export function assertOnline() { if (!isOnline()) throw new NetworkError(); }
export function subscribeNetworkChanges(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}
export function isRecoverableReadError(error: unknown) {
  if (!(error instanceof Error) && (typeof error !== "object" || error === null)) return false;
  const status = "status" in error ? error.status : undefined;
  return error instanceof TypeError || (error instanceof Error && ["NetworkError", "RequestTimeoutError", "AuthRetryableFetchError"].includes(error.name))
    || status === 408 || status === 429 || (typeof status === "number" && status >= 500);
}

// O limite inclui Auth, fetch e leitura do corpo. A corrida libera o consumidor
// mesmo se um transporte ignorar abort; a operação verifica signal antes de escrever.
export async function withRequestDeadline<T>(
  operation: (signal: AbortSignal) => Promise<T>, parent?: AbortSignal | null, milliseconds: number = NETWORK_POLICY.timeoutMs,
): Promise<T> {
  const controller = new AbortController();
  const abortParent = () => controller.abort(parent?.reason);
  if (parent?.aborted) abortParent();
  else parent?.addEventListener("abort", abortParent, { once: true });
  const timer = setTimeout(() => controller.abort(new RequestTimeoutError()), milliseconds);
  let onAbort: () => void = () => {};
  const aborted = new Promise<never>((_resolve, reject) => {
    onAbort = () => reject(controller.signal.reason);
    if (controller.signal.aborted) onAbort();
    else controller.signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    return await Promise.race([aborted, Promise.resolve().then(() => {
      controller.signal.throwIfAborted();
      return operation(controller.signal);
    })]);
  } finally {
    clearTimeout(timer);
    controller.signal.removeEventListener("abort", onAbort);
    parent?.removeEventListener("abort", abortParent);
  }
}
