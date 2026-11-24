import type { ServiceRequestStatus } from "@/lib/types";

// Mostra o status do pedido em português simples, com cor E texto + símbolo
// (regra de acessibilidade: nunca depender só da cor).

const CONFIG_STATUS: Record<
  ServiceRequestStatus,
  { texto: string; icone: string; classes: string }
> = {
  pendente: {
    texto: "Aguardando resposta",
    icone: "⏳",
    classes: "bg-amber-100 text-amber-900 border-amber-300",
  },
  aceito: {
    texto: "Pedido aceito",
    icone: "👍",
    classes: "bg-sky-100 text-sky-900 border-sky-300",
  },
  em_andamento: {
    texto: "Serviço em andamento",
    icone: "🛠️",
    classes: "bg-teal-100 text-teal-900 border-teal-300",
  },
  concluido: {
    texto: "Serviço concluído",
    icone: "✅",
    classes: "bg-emerald-100 text-emerald-900 border-emerald-300",
  },
  recusado: {
    texto: "Indisponível no momento",
    icone: "✖️",
    classes: "bg-zinc-200 text-zinc-800 border-zinc-300",
  },
  cancelado: {
    texto: "Pedido cancelado",
    icone: "🚫",
    classes: "bg-red-100 text-red-900 border-red-300",
  },
};

export default function EtiquetaStatus({ status }: { status: ServiceRequestStatus }) {
  const info = CONFIG_STATUS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold ${info.classes}`}
    >
      <span aria-hidden="true">{info.icone}</span>
      {info.texto}
    </span>
  );
}

