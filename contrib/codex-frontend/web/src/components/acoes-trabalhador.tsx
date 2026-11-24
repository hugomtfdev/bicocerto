"use client";

import type { ServiceRequestStatus } from "@/lib/types";

type Action = { status: ServiceRequestStatus; label: string; busyLabel?: string; classes: string };
const ACTIONS: Partial<Record<ServiceRequestStatus, readonly Action[]>> = {
  pendente: [
    { status: "aceito", label: "✓ Aceitar pedido", busyLabel: "Salvando...", classes: "flex-1 bg-ambar font-bold text-zinc-950 hover:bg-ambar-escuro" },
    { status: "recusado", label: "Agora não posso", classes: "border-2 border-zinc-300 font-semibold text-zinc-800 hover:bg-zinc-100" },
  ],
  aceito: [{ status: "em_andamento", label: "🛠️ Começar serviço", busyLabel: "Salvando...", classes: "bg-petroleo font-bold text-white hover:bg-petroleo-escuro" }],
  em_andamento: [{ status: "concluido", label: "✅ Marcar como concluído", busyLabel: "Salvando...", classes: "bg-emerald-700 font-bold text-white hover:bg-emerald-800" }],
};

type Props = {
  status: ServiceRequestStatus;
  busy: boolean;
  online: boolean;
  onChange: (status: ServiceRequestStatus) => void;
};

// Uma única política de disabled para todas as ações. Quem executa e mantém
// a trava por pedido é a página, sem introduzir estado/efeitos no componente.
export default function AcoesTrabalhador({ status, busy, online, onChange }: Props) {
  return <>{ACTIONS[status]?.map(action => (
    <button key={action.status} type="button" disabled={busy || !online} onClick={() => onChange(action.status)}
      className={"min-h-12 rounded-xl px-5 py-3 disabled:opacity-50 " + action.classes}>
      {busy && action.busyLabel ? action.busyLabel : action.label}
    </button>
  ))}</>;
}
