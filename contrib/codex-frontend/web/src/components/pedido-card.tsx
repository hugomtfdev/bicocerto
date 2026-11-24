import type { ReactNode } from "react";
import Link from "next/link";
import Avatar from "./avatar";
import EtiquetaStatus from "./etiqueta-status";
import { nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import type { ServiceRequest } from "@/lib/types";

type Props = {
  pedido: ServiceRequest;
  pessoa: { nome: string; label: string; href?: string };
  children: ReactNode;
};

// Somente apresentação compartilhada. Ações, erros, avaliação e suas travas
// continuam na página; não há GET ou estado de formulário dentro do cartão.
export default function PedidoCard({ pedido, pessoa, children }: Props) {
  return (
    <li className="rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <EtiquetaStatus status={pedido.status} />
        <time dateTime={pedido.criado_em} className="text-sm text-zinc-600">
          Pedido em {new Date(pedido.criado_em).toLocaleDateString("pt-BR")}
        </time>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Avatar nome={pessoa.nome} />
        <div>
          <p className="text-sm text-zinc-600">{pessoa.label}</p>
          <h2 className="text-xl font-bold text-petroleo">
            {pessoa.href ? <Link href={pessoa.href} className="hover:underline">{pessoa.nome}</Link> : pessoa.nome}
          </h2>
        </div>
      </div>
      <p className="mt-4 inline-block rounded-full bg-creme px-3 py-1 text-sm font-semibold text-petroleo">
        {nomeCategoria(pedido.categoria)} • {nomeSubcategoria(pedido.subcategoria)}
      </p>
      <p className="mt-3 text-lg text-zinc-800">{pedido.descricao}</p>
      {children}
    </li>
  );
}
