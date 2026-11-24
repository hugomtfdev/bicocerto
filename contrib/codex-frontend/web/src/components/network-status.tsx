"use client";
import { useState } from "react";
import { useNetworkStatus } from "@/lib/use-network-status";
export default function NetworkStatus() {
  const online = useNetworkStatus();
  const [interrupted, setInterrupted] = useState(false);
  if (!online && !interrupted) setInterrupted(true);
  return <div role="status" aria-live="polite" aria-atomic="true">
    {!online ? <p className="bg-amber-50 px-6 py-3 text-zinc-900">Sem conexão. Continue preenchendo; os envios aguardam sua confirmação quando a conexão voltar.</p>
      : interrupted ? <p className="bg-emerald-50 px-6 py-3 text-zinc-900">Conexão disponível. Confira os campos e confirme qualquer envio pendente.</p> : null}
  </div>;
}
