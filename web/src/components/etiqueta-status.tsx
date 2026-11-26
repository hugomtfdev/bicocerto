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
    classes: "bg-status-pendente text-foreground border-borda",
  },
  aceito: {
    texto: "Pedido aceito",
    icone: "👍",
    classes: "bg-white text-foreground border-borda",
  },
  em_andamento: {
    texto: "Serviço em andamento",
    icone: "🛠️",
    classes: "bg-white text-foreground border-borda",
  },
  concluido: {
    texto: "Serviço concluído",
    icone: "✅",
    classes: "bg-white text-foreground border-borda",
  },
  recusado: {
    texto: "Indisponível no momento",
    icone: "✖️",
    classes: "bg-white text-foreground border-secundario",
  },
  cancelado: {
    texto: "Pedido cancelado",
    icone: "🚫",
    classes: "bg-white text-foreground border-secundario",
  },
};

export default function EtiquetaStatus({ status }: { status: ServiceRequestStatus }) {
  const info = CONFIG_STATUS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill border px-3 py-1 text-sm font-bold ${info.classes}`}
    >
      <span aria-hidden="true">{info.icone}</span>
      {info.texto}
    </span>
  );
}

