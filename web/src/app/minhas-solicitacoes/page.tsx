"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import EtiquetaStatus from "@/components/etiqueta-status";
import { apiFetch } from "@/lib/api";
import { nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import { usePedidosTempoReal } from "@/lib/realtime";
import { useExigirLogin } from "@/lib/use-exigir-login";
import type { ServiceRequest, ServiceRequestStatus } from "@/lib/types";

// RF02 (acompanhamento) + RF05 (avaliação após conclusão)
// Lista os pedidos feitos pelo morador, permite abrir o chat quando aceito,
// cancelar se necessário e avaliar o trabalhador quando concluído.

const STATUS_COM_CHAT: ServiceRequestStatus[] = ["aceito", "em_andamento", "concluido"];

// O Supabase pode devolver a relação 1-para-1 como objeto ou lista de 1 item.
function obterAvaliacao(
  pedido: ServiceRequest
): { nota: number; comentario: string | null } | null {
  if (!pedido.avaliacao) return null;
  if (Array.isArray(pedido.avaliacao)) return pedido.avaliacao[0] ?? null;
  return pedido.avaliacao;
}

export default function MinhasSolicitacoesPage() {
  useExigirLogin();

  const [pedidos, setPedidos] = useState<ServiceRequest[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [cancelandoId, setCancelandoId] = useState<string | null>(null);

  // Estado do formulário de avaliação inline
  const [avaliandoId, setAvaliandoId] = useState<string | null>(null);
  const [nota, setNota] = useState<number>(5);
  const [comentario, setComentario] = useState("");
  const [enviandoAvaliacao, setEnviandoAvaliacao] = useState(false);

  const requisicaoSeqRef = useRef(0);

  const carregar = useCallback(async (opcoes?: { silencioso?: boolean }) => {
    const seq = ++requisicaoSeqRef.current;
    try {
      const data = await apiFetch<ServiceRequest[]>("/api/service-requests/mine");
      if (seq !== requisicaoSeqRef.current) return;
      setPedidos(data);
      if (opcoes?.silencioso) setErro(null);
    } catch (err) {
      if (seq !== requisicaoSeqRef.current) return;
      if (!opcoes?.silencioso) {
        setErro(err instanceof Error ? err.message : "Erro ao carregar seus pedidos.");
      }
    } finally {
      if (seq === requisicaoSeqRef.current) setCarregando(false);
    }
  }, []);

  useEffect(() => {
    const seq = ++requisicaoSeqRef.current;
    apiFetch<ServiceRequest[]>("/api/service-requests/mine")
      .then((data) => {
        if (seq === requisicaoSeqRef.current) setPedidos(data);
      })
      .catch((err) => {
        if (seq === requisicaoSeqRef.current) {
          setErro(err instanceof Error ? err.message : "Erro ao carregar seus pedidos.");
        }
      })
      .finally(() => {
        if (seq === requisicaoSeqRef.current) setCarregando(false);
      });
  }, []);

  const atualizarSilencioso = useCallback(() => {
    void carregar({ silencioso: true });
  }, [carregar]);

  usePedidosTempoReal({ papel: "contratante", onAtualizar: atualizarSilencioso });

  async function cancelarPedido(id: string) {
    setErro(null);
    setCancelandoId(id);
    try {
      const atualizado = await apiFetch<ServiceRequest>(`/api/service-requests/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "cancelado" }),
      });
      setPedidos((atuais) =>
        atuais.map((item) =>
          item.id === id
            ? { ...item, status: atualizado.status, atualizado_em: atualizado.atualizado_em }
            : item
        )
      );
      void carregar({ silencioso: true });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível cancelar o pedido.");
    } finally {
      setCancelandoId(null);
    }
  }

  function abrirAvaliacao(id: string) {
    setAvaliandoId(id);
    setNota(5);
    setComentario("");
    setErro(null);
  }

  async function enviarAvaliacao(e: FormEvent, solicitacaoId: string) {
    e.preventDefault();
    setErro(null);
    setEnviandoAvaliacao(true);
    try {
      await apiFetch(`/api/service-requests/${solicitacaoId}/review`, {
        method: "POST",
        body: JSON.stringify({
          nota,
          comentario: comentario.trim() || null,
        }),
      });
      setAvaliandoId(null);
      await carregar({ silencioso: true });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao enviar avaliação.");
    } finally {
      setEnviandoAvaliacao(false);
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto w-full max-w-2xl px-6 py-10">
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

        {erro && (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 font-semibold text-red-800">
            {erro}
          </p>
        )}

        {carregando && <p className="mt-6 text-zinc-700">Carregando seus pedidos...</p>}

        {!carregando && pedidos.length === 0 && (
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
            const temChat = STATUS_COM_CHAT.includes(p.status);
            const podeCancelar = p.status === "pendente" || p.status === "aceito";
            const avaliacao = obterAvaliacao(p);

            return (
              <li
                key={p.id}
                className="rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <EtiquetaStatus status={p.status} />
                  <span className="text-sm text-zinc-600">
                    Pedido em {new Date(p.criado_em).toLocaleDateString("pt-BR")}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <Avatar nome={nomeTrabalhador} />
                  <div>
                    <p className="text-sm text-zinc-600">Trabalhador escolhido</p>
                    {p.trabalhador_id ? (
                      <Link
                        href={`/trabalhadores/${p.trabalhador_id}`}
                        className="text-xl font-bold text-petroleo hover:underline"
                      >
                        {nomeTrabalhador}
                      </Link>
                    ) : (
                      <h2 className="text-xl font-bold text-petroleo">{nomeTrabalhador}</h2>
                    )}
                  </div>
                </div>

                <p className="mt-4 inline-block rounded-full bg-creme px-3 py-1 text-sm font-semibold text-petroleo">
                  {nomeCategoria(p.categoria)} • {nomeSubcategoria(p.subcategoria)}
                </p>

                <p className="mt-3 text-lg text-zinc-800">{p.descricao}</p>

                <div className="mt-5 flex flex-wrap gap-3">
                  {temChat && (
                    <Link
                      href={`/pedidos/${p.id}`}
                      className="inline-flex min-h-12 items-center justify-center rounded-xl bg-petroleo px-5 py-3 font-bold text-white hover:bg-petroleo-escuro"
                    >
                      Abrir conversa
                    </Link>
                  )}

                  {p.status === "concluido" && !avaliacao && avaliandoId !== p.id && (
                    <button
                      type="button"
                      onClick={() => abrirAvaliacao(p.id)}
                      className="min-h-12 rounded-xl bg-ambar px-5 py-3 font-bold text-zinc-950 hover:bg-ambar-escuro"
                    >
                      ⭐ Avaliar atendimento
                    </button>
                  )}

                  {podeCancelar && (
                    <button
                      type="button"
                      disabled={cancelandoId === p.id}
                      onClick={() => cancelarPedido(p.id)}
                      className="min-h-12 rounded-xl border-2 border-red-300 px-5 py-3 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      {cancelandoId === p.id ? "Cancelando..." : "Cancelar pedido"}
                    </button>
                  )}
                </div>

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
                {avaliandoId === p.id && (
                  <form
                    onSubmit={(e) => enviarAvaliacao(e, p.id)}
                    className="mt-5 space-y-4 rounded-xl border-2 border-petroleo bg-creme p-5"
                  >
                    <h3 className="text-lg font-bold text-petroleo">
                      Como foi o atendimento de {primeiroNome}?
                    </h3>

                    <fieldset>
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
                        rows={2}
                        maxLength={300}
                        value={comentario}
                        onChange={(e) => setComentario(e.target.value)}
                        placeholder="Ex.: Chegou no horário combinado e resolveu o problema rápido!"
                        className="w-full rounded-xl border-2 border-zinc-300 bg-white px-4 py-2"
                      />
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="submit"
                        disabled={enviandoAvaliacao}
                        className="min-h-12 rounded-xl bg-ambar px-6 py-2 font-bold text-zinc-950 hover:bg-ambar-escuro disabled:opacity-50"
                      >
                        {enviandoAvaliacao ? "Enviando..." : "Confirmar avaliação"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvaliandoId(null)}
                        className="min-h-12 rounded-xl border-2 border-zinc-300 bg-white px-5 py-2 font-semibold text-zinc-800 hover:bg-zinc-100"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
