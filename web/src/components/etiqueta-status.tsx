import type { ServiceRequestStatus } from "@/lib/types";
import Icone, { type NomeIcone } from "./icone";

const CONFIG_STATUS: Record<ServiceRequestStatus, { texto: string; icone: NomeIcone; cor: string }> = {
  pendente: { texto: "Aguardando resposta", icone: "clock", cor: "text-foreground" },
  aceito: { texto: "Pedido aceito", icone: "circle-check", cor: "text-status-aceito" },
  em_andamento: { texto: "Serviço em andamento", icone: "wrench", cor: "text-status-em-andamento" },
  concluido: { texto: "Serviço concluído", icone: "check-check", cor: "text-status-concluido" },
  recusado: { texto: "Indisponível no momento", icone: "circle-x", cor: "text-status-recusado" },
  cancelado: { texto: "Pedido cancelado", icone: "ban", cor: "text-secundario" },
};

export default function EtiquetaStatus({ status }: { status: ServiceRequestStatus }) {
  const info = CONFIG_STATUS[status];
  const fundo = status === "pendente" ? "bg-status-pendente" : "bg-white";

  return (
    <span className={`etiqueta-status inline-flex max-w-full items-center rounded-pill border border-borda text-sm font-bold text-foreground ${fundo}`}>
      <Icone nome={info.icone} className={info.cor} />
      {info.texto}
    </span>
  );
}
