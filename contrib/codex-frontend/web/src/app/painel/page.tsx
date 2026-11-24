"use client";

import Link from "next/link";
import Navbar from "@/components/navbar";
import AcoesTrabalhador from "@/components/acoes-trabalhador";
import PedidoCard from "@/components/pedido-card";
import ResourceFeedback from "@/components/resource-feedback";
import { useNetworkStatus } from "@/lib/use-network-status";
import FormError from "@/components/form-error";
import { useApiResource } from "@/lib/use-api-resource";
import { useKeyedMutations } from "@/lib/use-keyed-mutations";
import { mergeItem } from "@/lib/collection-updates";
import { apiFetch } from "@/lib/api";
import { hasChat } from "@/lib/service-requests";
import ExigirLogin from "@/components/exigir-login";
import type { ServiceRequest, ServiceRequestStatus } from "@/lib/types";

// RF03 — Painel do Trabalhador
// Mostra os pedidos enviados diretamente para este trabalhador, permitindo
// aceitar ou recusar pedidos novos, avançar o andamento e abrir o chat.

export default function PainelTrabalhadorPage() {
  return <ExigirLogin role="trabalhador"><PainelTrabalhador /></ExigirLogin>;
}

function PainelTrabalhador() {

  const resource = useApiResource<ServiceRequest[]>("/api/service-requests/worker-panel", "Erro ao carregar seus pedidos.");
  const pedidos = resource.data ?? [];
  const carregando = resource.loading;
  const erro = resource.error;
  const mutations = useKeyedMutations();
  const online = useNetworkStatus();

  function atualizarLista() {
    if (mutations.hasPending()) return;
    mutations.clearErrors();
    resource.retry();
  }

  async function mudarStatus(id: string, novoStatus: ServiceRequestStatus) {
    await mutations.run(id, (signal) => apiFetch<ServiceRequest>("/api/service-requests/" + id + "/status", {
      method: "PATCH", signal, body: JSON.stringify({ status: novoStatus }),
    }), (updated) => resource.update(items => mergeItem(items, updated)), "Erro ao atualizar o pedido.");
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main id="conteudo-principal" tabIndex={-1} className="mx-auto w-full max-w-2xl px-6 py-10">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-petroleo">Pedidos recebidos</h1>
            <p className="mt-1 text-zinc-700">
              Veja quem pediu seus serviços, responda e combine os detalhes pelo chat.
            </p>
          </div>
          <Link
            href="/meu-perfil"
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl border-2 border-petroleo px-4 py-2 font-semibold text-petroleo hover:bg-petroleo hover:text-white"
          >
            Editar meu perfil
          </Link>
        </div>

        <ResourceFeedback loading={carregando} loadingText="Carregando seus pedidos..." error={erro} errorId="erro-lista-painel" />

        <button
          type="button"
          onClick={atualizarLista}
          disabled={carregando || mutations.busy.length > 0}
          className="mt-4 min-h-12 rounded-xl border-2 border-petroleo px-4 font-semibold disabled:opacity-50"
        >
          {erro ? "Tentar novamente" : "Atualizar lista"}
        </button>

        {!carregando && !erro && pedidos.length === 0 && (
          <div className="mt-8 rounded-2xl border-2 border-dashed border-zinc-300 bg-white p-8 text-center">
            <p className="text-xl font-bold text-petroleo">Nenhum pedido por enquanto</p>
            <p className="mt-2 text-zinc-700">
              Capriche na sua apresentação e nos serviços do seu perfil para os moradores
              encontrarem você com facilidade!
            </p>
            <Link
              href="/meu-perfil"
              className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full bg-ambar px-6 font-bold text-zinc-900 hover:bg-ambar-escuro"
            >
              Completar meu perfil
            </Link>
          </div>
        )}

        <ul className="mt-6 space-y-4">
          {pedidos.map((p) => {
            const nomeMorador = p.contratante?.nome ?? "Morador";
            const primeiroNome = nomeMorador.split(" ")[0];
            const temChat = hasChat(p.status);
            const ocupado = mutations.busy.includes(p.id);

            return (
              <PedidoCard key={p.id} pedido={p} pessoa={{ nome: nomeMorador, label: "Cliente" }}>

                <FormError id={"erro-" + p.id} message={mutations.errors[p.id]} />

                {/* Botões de ação conforme o status atual */}
                <div className="mt-5 flex flex-wrap gap-3">
                  <AcoesTrabalhador status={p.status} busy={ocupado} online={online} onChange={(status) => mudarStatus(p.id, status)} />

                  {temChat && (
                    <Link
                      href={`/pedidos/${p.id}`}
                      className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-petroleo px-5 py-3 font-bold text-petroleo hover:bg-petroleo hover:text-white"
                    >
                      💬 Conversar com {primeiroNome}
                    </Link>
                  )}
                </div>
              </PedidoCard>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
