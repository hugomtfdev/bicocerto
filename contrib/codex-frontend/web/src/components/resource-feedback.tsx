"use client";

import FormError from "./form-error";

type Props = {
  loading?: boolean;
  loadingText?: string;
  error?: string | null;
  errorId: string;
  onRetry?: () => void;
  retryDisabled?: boolean;
  focusError?: boolean;
};

// Falhas de GET são passivas por padrão; apenas fluxos que já focavam o erro
// optam por focusError. Polling/reconexão não passam a capturar foco.
export default function ResourceFeedback({ loading = false, loadingText = "Carregando...", error, errorId,
  onRetry, retryDisabled = false, focusError = false }: Props) {
  if (loading) return <p role="status" className="mt-6 text-zinc-700">{loadingText}</p>;
  if (!error) return null;
  return (
    <div className="my-4">
      {focusError ? <FormError id={errorId} message={error} />
        : <p id={errorId} role="alert" className="rounded-xl bg-red-50 p-4 font-semibold text-red-800">{error}</p>}
      {onRetry && <button type="button" onClick={onRetry} disabled={retryDisabled}
        className="mt-4 min-h-12 rounded-xl bg-ambar px-5 font-bold disabled:opacity-50">Tentar novamente</button>}
    </div>
  );
}
