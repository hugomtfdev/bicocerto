"use client";

import { useEffect, useState } from "react";
import { createKeyedMutations } from "./keyed-mutations";

export function useKeyedMutations() {
  const [busy, setBusy] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [mutations] = useState(() => createKeyedMutations(setBusy));
  useEffect(() => () => mutations.cancelAll(), [mutations]);

  async function run<T>(
    key: string,
    action: (signal: AbortSignal) => Promise<T>,
    onSuccess: (value: T) => void,
    fallbackError: string,
  ) {
    if (mutations.isBusy(key)) return;
    setErrors(current => ({ ...current, [key]: undefined }));
    await mutations.run(key, action, {
      onSuccess,
      onError: error => setErrors(current => ({
        ...current, [key]: error instanceof Error ? error.message : fallbackError,
      })),
    });
  }
  return {
    busy, errors, run,
    clearErrors: () => setErrors({}),
    isBusy: mutations.isBusy,
    hasPending: mutations.hasPending,
  };
}
