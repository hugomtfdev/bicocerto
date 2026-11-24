import { NETWORK_POLICY } from "./policies";

type RequestHandlers<T> = {
  onSuccess: (data: T) => void;
  onError: (error: unknown) => void;
  onSettled?: () => void;
};

// Abortar economiza rede; verificar a identidade também protege quando o transporte
// já concluiu ou ignora o signal. Sucesso, erro e finally têm a mesma validade.
export function createLatestRequest() {
  let current: AbortController | null = null;

  function cancel() {
    current?.abort();
    current = null;
  }

  async function run<T>(load: (signal: AbortSignal) => Promise<T>, handlers: RequestHandlers<T>) {
    cancel();
    const controller = new AbortController();
    current = controller;
    const isCurrent = () => current === controller && !controller.signal.aborted;

    try {
      const data = await load(controller.signal);
      if (isCurrent()) handlers.onSuccess(data);
    } catch (error) {
      if (isCurrent()) handlers.onError(error);
    } finally {
      if (isCurrent()) handlers.onSettled?.();
    }
  }

  return { run, cancel };
}

type PollingRecovery = {
  online?: () => boolean;
  subscribe?: (listener: () => void) => () => void;
  recoverable?: (error: unknown) => boolean;
  maxDelay?: number;
  onOffline?: () => void;
};

// Uma única sequência, incluindo carga inicial, reconexão e nova tentativa manual.
// Sem opções de recuperação, mantém o contrato de intervalo fixo da Etapa 2.
export function startSerialPolling<T>(
  load: (signal: AbortSignal) => Promise<T>, handlers: RequestHandlers<T>, delay: number = NETWORK_POLICY.pollIntervalMs,
  recovery: PollingRecovery = {},
) {
  const request = createLatestRequest();
  const online = recovery.online ?? (() => true);
  let stopped = false, running = false, immediate = false, terminal = false, failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function poll() {
    if (stopped || running || terminal) return;
    if (!online()) { recovery.onOffline?.(); return; }
    running = true;
    immediate = false;
    let wait = delay;
    await request.run(load, {
      onSuccess: (data) => { failures = 0; handlers.onSuccess(data); },
      onError: (error) => {
        failures++;
        terminal = recovery.recoverable ? !recovery.recoverable(error) : false;
        if (recovery.maxDelay) wait = Math.min(recovery.maxDelay, delay * 2 ** Math.min(failures - 1, 10));
        handlers.onError(error);
      },
      onSettled: handlers.onSettled,
    });
    running = false;
    if (!stopped && online() && !terminal) timer = setTimeout(poll, immediate ? 0 : wait);
  }

  function retry() {
    if (stopped) return;
    clearTimeout(timer);
    terminal = false;
    failures = 0;
    if (running) immediate = true;
    else void poll();
  }
  const unsubscribe = recovery.subscribe?.(() => {
    clearTimeout(timer);
    if (!online()) {
      request.cancel();
      immediate = false;
      recovery.onOffline?.();
    } else if (!terminal) retry();
  });
  void poll();
  function stop() {
    stopped = true;
    clearTimeout(timer);
    unsubscribe?.();
    request.cancel();
  }
  return Object.assign(stop, { retry });
}
