"use client";

import { useEffect, useState } from "react";
import type { ServiceRequest, ServiceRequestStatus } from "@/lib/types";
import { apiFetch } from "@/lib/api";
import Navbar from "@/components/navbar";

const PROXIMO_STATUS: Partial<Record<ServiceRequestStatus, { next: ServiceRequestStatus; label: string }>> = {
  pendente: { next: "aceito", label: "Aceitar" },
  aceito: { next: "em_andamento", label: "Iniciar" },
  em_andamento: { next: "concluido", label: "Concluir" },
};

export default function PainelTrabalhadorPage() {
  const [pedidos, setPedidos] = useState<ServiceRequest[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      const data = await apiFetch<ServiceRequest[]>("/api/service-requests/worker-panel");
      setPedidos(data);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar solicitações.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    // Busca os dados ao montar a tela (padrão comum de data-fetching).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar();
  }, []);

  async function avancarStatus(id: string, next: ServiceRequestStatus) {
    try {
      await apiFetch(`/api/service-requests/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao atualizar status.");
    }
  }

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-lg flex-1 px-6 py-16">
      <h1 className="text-2xl font-semibold">Painel do trabalhador</h1>
      <p className="mt-1 text-sm text-zinc-600">RF03 — suas solicitações e as disponíveis na sua categoria.</p>

      {erro && <p className="mt-4 text-sm text-red-600">{erro}</p>}
      {carregando && <p className="mt-6 text-sm text-zinc-500">Carregando...</p>}

      <ul className="mt-6 flex flex-col gap-3">
        {pedidos.map((p) => {
          const acao = PROXIMO_STATUS[p.status];
          return (
            <li key={p.id} className="rounded-xl border border-zinc-200 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase text-zinc-500">{p.status}</span>
                <span className="text-xs text-zinc-400">
                  {new Date(p.criado_em).toLocaleDateString("pt-BR")}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium">
                {p.categoria.replaceAll("_", " ")} · {p.subcategoria.replaceAll("_", " ")}
              </p>
              <p className="mt-1 text-sm text-zinc-600">{p.descricao}</p>

              {acao && (
                <button
                  onClick={() => avancarStatus(p.id, acao.next)}
                  className="mt-3 rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-700"
                >
                  {acao.label}
                </button>
              )}
            </li>
          );
        })}

        {!carregando && pedidos.length === 0 && (
          <p className="text-sm text-zinc-500">Nenhuma solicitação disponível no momento.</p>
        )}
      </ul>
      </main>
    </>
  );
}
