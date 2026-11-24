"use client";

import { FORM_LIMITS } from "@/lib/policies";

import { FormEvent } from "react";
import Link from "next/link";
import Navbar from "@/components/navbar";
import PedidoCard from "@/components/pedido-card";
import ResourceFeedback from "@/components/resource-feedback";
import { useAuthenticatedSession } from "@/components/session-provider";
import { useSessionDraft } from "@/lib/use-session-draft";
import { useNetworkStatus } from "@/lib/use-network-status";
import { isReviewDraft, type ReviewDraft } from "@/lib/form-drafts";
import FormError from "@/components/form-error";
import DraftStatus from "@/components/draft-status";
import { useApiResource } from "@/lib/use-api-resource";
import { useKeyedMutations } from "@/lib/use-keyed-mutations";
import { mergeItem } from "@/lib/collection-updates";
import { apiFetch } from "@/lib/api";
import { hasChat, canCancel, getReviewSummary } from "@/lib/service-requests";
import ExigirLogin from "@/components/exigir-login";
import type { ServiceRequest, ReviewSummary } from "@/lib/types";

// RF02 (acompanhamento) + RF05 (avaliação após conclusão)
// Lista os pedidos feitos pelo morador, permite abrir o chat quando aceito,
// cancelar se necessário e avaliar o trabalhador quando concluído.

export default function MinhasSolicitacoesPage() {
  return <ExigirLogin role="contratante"><MinhasSolicitacoes /></ExigirLogin>;
}

function MinhasSolicitacoes() {

  const resource = useApiResource<ServiceRequest[]>("/api/service-requests/mine", "Erro ao carregar seus pedidos.");
  const pedidos = resource.data ?? [];
  const carregando = resource.loading;
  const erro = resource.error;
  const mutations = useKeyedMutations();

  function atualizarLista() {
    if (mutations.hasPending()) return;
    mutations.clearErrors();
    resource.retry();
  }

  // A avaliação mantém seus campos enquanto falhar e não troca de pedido durante o envio.
  const { userId } = useAuthenticatedSession();
  const online = useNetworkStatus();
  const initialReview: ReviewDraft = { id: null, nota: 5, comentario: "" };
  const draft = useSessionDraft(userId, "avaliacao", initialReview, isReviewDraft);
  const { id: avaliandoId, nota, comentario } = draft.value;
  const setNota = (value: number) => draft.update(current => ({ ...current, nota: value }));
  const setComentario = (value: string) => draft.update(current => ({ ...current, comentario: value }));
  const enviandoAvaliacao = avaliandoId !== null && mutations.busy.includes(avaliandoId);

  async function cancelarPedido(id: string) {
    await mutations.run(id, (signal) => apiFetch<ServiceRequest>("/api/service-requests/" + id + "/status", {
      method: "PATCH", signal, body: JSON.stringify({ status: "cancelado" }),
    }), (updated) => resource.update(items => mergeItem(items, updated)), "Não foi possível cancelar o pedido.");
  }

  function abrirAvaliacao(id: string) {
    if (avaliandoId && mutations.isBusy(avaliandoId)) return;
    draft.update({ id, nota: 5, comentario: "" });
  }

  async function enviarAvaliacao(e: FormEvent, solicitacaoId: string) {
    e.preventDefault();
    if (!online) return;
    const snapshot = draft.value;
    await mutations.run(solicitacaoId, (signal) => apiFetch<ReviewSummary>("/api/service-requests/" + solicitacaoId + "/review", {
      method: "POST", signal, body: JSON.stringify({ nota, comentario: comentario.trim() || null }),
    }), (review) => {
      resource.update(items => mergeItem(items, { id: solicitacaoId, avaliacao: { nota: review.nota, comentario: review.comentario } }));
      draft.clearIfUnchanged(snapshot, initialReview);
    }, "Erro ao enviar avaliação.");
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main id="conteudo-principal" tabIndex={-1} className="mx-auto w-full max-w-2xl px-6 py-10">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-petroleo">Meus pedidos</h1>
            <p className="mt-1 text-zinc-700">
              Acompanhe seus pedidos, converse com o trabalhador e avalie o atendimento.
            </p>
          </div>
          <Link
            href="/trabalhadores"
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-ambar px-5 py-2 font-bold text-zinc-900 hover:bg-ambar-escuro"
          >
            + Novo pedido
          </Link>
        </div>

        <ResourceFeedback loading={carregando} loadingText="Carregando seus pedidos..." error={erro} errorId="erro-lista-minhas-solicitacoes" />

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
            <p className="text-xl font-bold text-petroleo">Você ainda não fez nenhum pedido</p>
            <p className="mt-2 text-zinc-700">
              Escolha um trabalhador da nossa cidade e envie seu primeiro pedido de serviço.
            </p>
            <Link
              href="/trabalhadores"
              className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full bg-ambar px-6 font-bold text-zinc-900 hover:bg-ambar-escuro"
            >
              Buscar trabalhadores
            </Link>
          </div>
        )}

        <ul className="mt-6 space-y-4">
          {pedidos.map((p) => {
            const nomeTrabalhador = p.trabalhador?.nome ?? "Trabalhador";
            const primeiroNome = nomeTrabalhador.split(" ")[0];
            const temChat = hasChat(p.status);
            const podeCancelar = canCancel(p.status);
            const avaliacao = getReviewSummary(p);

            return (
              <PedidoCard key={p.id} pedido={p} pessoa={{ nome: nomeTrabalhador, label: "Trabalhador escolhido", href: p.trabalhador_id ? `/trabalhadores/${p.trabalhador_id}` : undefined }}>

                <div className="mt-5 flex flex-wrap gap-3">
                  {temChat && (
                    <Link
                      href={`/pedidos/${p.id}`}
                      className="inline-flex min-h-12 items-center justify-center rounded-xl bg-petroleo px-5 py-3 font-bold text-white hover:bg-petroleo-escuro"
                    >
                      💬 Conversar com {primeiroNome}
                    </Link>
                  )}

                  {p.status === "concluido" && !avaliacao && avaliandoId !== p.id && (
                    <button
                      type="button"
                      disabled={enviandoAvaliacao}
                      onClick={() => abrirAvaliacao(p.id)}
                      className="min-h-12 rounded-xl bg-ambar px-5 py-3 font-bold text-zinc-950 hover:bg-ambar-escuro"
                    >
                      ⭐ Avaliar atendimento
                    </button>
                  )}

                  {podeCancelar && (
                    <button
                      type="button"
                      disabled={!online || mutations.busy.includes(p.id)}
                      onClick={() => cancelarPedido(p.id)}
                      className="min-h-12 rounded-xl border-2 border-red-300 px-5 py-3 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      {mutations.busy.includes(p.id) ? "Cancelando..." : "Cancelar pedido"}
                    </button>
                  )}
                </div>

                <FormError id={"erro-" + p.id} message={mutations.errors[p.id]} />

                {/* Avaliação já enviada */}
                {avaliacao && (
                  <div className="mt-5 rounded-xl border-2 border-amber-200 bg-amber-50/60 p-4">
                    <p className="font-bold text-zinc-900">
                      <span aria-hidden="true" className="text-ambar">
                        {"★".repeat(avaliacao.nota)}
                      </span>{" "}
                      Sua avaliação: nota {avaliacao.nota} de 5
                    </p>
                    {avaliacao.comentario && (
                      <p className="mt-1 text-zinc-800">{avaliacao.comentario}</p>
                    )}
                  </div>
                )}

                {/* Formulário inline para avaliar quando concluído */}
                {avaliandoId === p.id && p.status === "concluido" && !avaliacao && (
                  <form
                    onSubmit={(e) => enviarAvaliacao(e, p.id)}
                    aria-busy={enviandoAvaliacao}
                    aria-describedby={mutations.errors[p.id] ? "rascunho-avaliacao erro-" + p.id : "rascunho-avaliacao"}
                    className="mt-5 space-y-4 rounded-xl border-2 border-petroleo bg-creme p-5"
                  >
                    <h3 className="text-lg font-bold text-petroleo">
                      Como foi o atendimento de {primeiroNome}?
                    </h3>

                    <DraftStatus id="rascunho-avaliacao" saved={draft.saved} available={draft.available} />
                    <fieldset disabled={enviandoAvaliacao}>
                      <legend className="mb-2 block font-semibold text-zinc-900">
                        Escolha uma nota de 1 a 5 estrelas
                      </legend>
                      <div className="flex flex-wrap gap-2">
                        {[1, 2, 3, 4, 5].map((valor) => {
                          const escolhida = nota === valor;
                          return (
                            <button
                              key={valor}
                              type="button"
                              aria-pressed={escolhida}
                              aria-label={valor + (valor === 1 ? " estrela" : " estrelas")}
                              onClick={() => setNota(valor)}
                              className={`min-h-12 rounded-xl border-2 px-4 py-2 font-bold transition ${
                                escolhida
                                  ? "border-petroleo bg-petroleo text-white"
                                  : "border-zinc-300 bg-white text-zinc-900 hover:border-petroleo"
                              }`}
                            >
                              {"★".repeat(valor)} ({valor})
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <div>
                      <label
                        htmlFor={`comentario-${p.id}`}
                        className="mb-1 block font-semibold text-zinc-900"
                      >
                        Deixe um elogio ou comentário (opcional)
                      </label>
                      <textarea
                        id={`comentario-${p.id}`}
                        disabled={enviandoAvaliacao}
                        rows={2}
                        maxLength={FORM_LIMITS.reviewCommentMax}
                        value={comentario}
                        onChange={(e) => setComentario(e.target.value)}
                        placeholder="Ex.: Chegou no horário combinado e resolveu o problema rápido!"
                        className="w-full campo-formulario bg-white py-2"
                      />
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="submit"
                        disabled={enviandoAvaliacao || !online}
                        className="min-h-12 rounded-xl bg-ambar px-6 py-2 font-bold text-zinc-950 hover:bg-ambar-escuro disabled:opacity-50"
                      >
                        {enviandoAvaliacao ? "Enviando..." : "Confirmar avaliação"}
                      </button>
                      <button
                        type="button"
                        disabled={enviandoAvaliacao}
                        onClick={() => { if (!avaliandoId || !mutations.isBusy(avaliandoId)) draft.clearIfUnchanged(draft.value, initialReview); }}
                        className="min-h-12 rounded-xl border-2 border-zinc-300 bg-white px-5 py-2 font-semibold text-zinc-800 hover:bg-zinc-100"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </PedidoCard>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
