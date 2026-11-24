type Handlers<T> = {
  onSuccess: (value: T) => void;
  onError: (error: unknown) => void;
};

// Cada recurso mantém sua própria trava síncrona. Outra ação do mesmo recurso
// é ignorada; ações de recursos diferentes não se cancelam entre si.
export function createKeyedMutations(onChange: (keys: string[]) => void) {
  const pending = new Map<string, AbortController>();
  const isBusy = (key: string) => pending.has(key);

  async function run<T>(key: string, action: (signal: AbortSignal) => Promise<T>, handlers: Handlers<T>) {
    if (isBusy(key)) return false;
    const controller = new AbortController();
    pending.set(key, controller);
    onChange([...pending.keys()]);
    const isCurrent = () => pending.get(key) === controller && !controller.signal.aborted;
    try {
      const value = await action(controller.signal);
      if (isCurrent()) handlers.onSuccess(value);
    } catch (error) {
      if (isCurrent()) handlers.onError(error);
    } finally {
      if (isCurrent()) {
        pending.delete(key);
        onChange([...pending.keys()]);
      }
    }
    return true;
  }

  function cancelAll() {
    pending.forEach(controller => controller.abort());
    pending.clear();
  }
  return { run, isBusy, hasPending: () => pending.size > 0, cancelAll };
}
