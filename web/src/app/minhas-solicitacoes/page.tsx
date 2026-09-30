"use client";

import { useEffect, useState } from "react";
import type { ServiceRequest } from "@/lib/types";
import { apiFetch } from "@/lib/api";
import Navbar from "@/components/navbar";

export default function MinhasSolicitacoesPage() {
  const [pedidos, setPedidos] = useState<ServiceRequest[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<ServiceRequest[]>("/api/service-requests/mine")
      .then((data) => setPedidos(data))
      .catch((err) =>
        setErro(err instanceof Error ? err.message : "Erro ao carregar solicitações.")
      )
      .finally(() => setCarregando(false));
  }, []);

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-lg flex-1 px-6 py-16">
        <h1 className="text-2xl font-semibold">Minhas solicitações</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Acompanhe o status dos serviços que você solicitou.
        </p>

        {erro && <p className="mt-4 text-sm text-red-600">{erro}</p>}
        {carregando && <p className="mt-6 text-sm text-zinc-500">Carregando...</p>}

        <ul className="mt-6 flex flex-col gap-3">
          {pedidos.map((p) => (
            <li key={p.id} className="rounded-xl border border-zinc-200 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase text-zinc-500">
                  {p.status.replaceAll("_", " ")}
                </span>
                <span className="text-xs text-zinc-400">
                  {new Date(p.criado_em).toLocaleDateString("pt-BR")}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium">
                {p.categoria.replaceAll("_", " ")} · {p.subcategoria.replaceAll("_", " ")}
              </p>
              <p className="mt-1 text-sm text-zinc-600">{p.descricao}</p>
            </li>
          ))}

          {!carregando && pedidos.length === 0 && (
            <p className="text-sm text-zinc-500">
              Você ainda não solicitou nenhum serviço.
            </p>
          )}
        </ul>
      </main>
    </>
  );
}
