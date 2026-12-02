"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import EtiquetaStatus from "@/components/etiqueta-status";
import { apiFetch } from "@/lib/api";
import { nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import { usePedidosTempoReal } from "@/lib/realtime";
import { useExigirLogin } from "@/lib/use-exigir-login";
import type { ServiceRequest, ServiceRequestStatus } from "@/lib/types";

// RF03 — Painel do Trabalhador
// Mostra os pedidos enviados diretamente para este trabalhador, permitindo
// aceitar ou recusar pedidos novos, avançar o andamento e abrir o chat.

const STATUS_COM_CHAT: ServiceRequestStatus[] = ["aceito", "em_andamento", "concluido"];

export default function PainelTrabalhadorPage() {
  useExigirLogin();

  const [pedidos, setPedidos] = useState<ServiceRequest[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizandoId, setAtualizandoId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const requisicaoSeqRef = useRef(0);

  const carregar = useCallback(async (opcoes?: { silencioso?: boolean }) => {
    const seq = ++requisicaoSeqRef.current;
    try {
      const data = await apiFetch<ServiceRequest[]>("/api/service-requests/worker-panel");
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
    apiFetch<ServiceRequest[]>("/api/service-requests/worker-panel")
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

  usePedidosTempoReal({ papel: "trabalhador", onAtualizar: atualizarSilencioso });

  async function mudarStatus(id: string, novoStatus: ServiceRequestStatus) {
    setErro(null);
    setAtualizandoId(id);
    try {
      const atualizado = await apiFetch<ServiceRequest>(`/api/service-requests/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: novoStatus }),
      });
      setPedidos((atuais) => {
        const atualizados = atuais.map((item) =>
          item.id === id
            ? { ...item, status: atualizado.status, atualizado_em: atualizado.atualizado_em }
            : item
        );
        return [
          ...atualizados.filter((p) => p.status === "pendente"),
          ...atualizados.filter((p) => p.status !== "pendente"),
        ];
      });
      void carregar({ silencioso: true });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao atualizar o pedido.");
    } finally {
      setAtualizandoId(null);
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-floresta">Pedidos recebidos</h1>
            <p className="mt-1 text-zinc-700">
              Veja quem pediu seus serviços, responda e combine os detalhes pelo chat.
            </p>
          </div>
          <Link
            href="/meu-perfil"
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl border-2 border-floresta px-4 py-2 font-semibold text-floresta hover:bg-floresta hover:text-white"
          >
            Editar meu perfil
          </Link>
        </div>

        {erro && (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 font-semibold text-red-800">
            {erro} <button className="acao" onClick={() => { setErro(null); setCarregando(true); void carregar(); }}>Tentar novamente</button>
          </p>
        )}

        {carregando && <p className="mt-6 text-zinc-700">Carregando seus pedidos...</p>}

        {!erro && !carregando && pedidos.length === 0 && (
          <div className="mt-8 rounded-2xl border-2 border-dashed border-zinc-300 bg-white p-8 text-center">
            <p className="text-xl font-bold text-floresta">Nenhum pedido por enquanto</p>
            <p className="mt-2 text-zinc-700">
              Comece publicando um serviço que você faz. Depois, compartilhe seu perfil.
            </p>
            <Link
              href="/meu-perfil#adicionar-servico"
              className="mt-5 inline-flex min-h-12 items-center justify-center rounded-full bg-floresta px-6 font-bold text-white hover:bg-bosque"
            >
              Adicionar serviço
            </Link>
          </div>
        )}

        <ul className="mt-6 grid items-start gap-5 lg:grid-cols-2">
          {pedidos.map((p) => {
            const nomeMorador = p.contratante?.nome ?? "Morador";
            const temChat = STATUS_COM_CHAT.includes(p.status);
            const ocupado = atualizandoId === p.id;

            return (
              <li
                key={p.id}
                className="rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm"
              >
                <h2 className="whitespace-pre-wrap text-xl font-bold text-floresta">{p.descricao}</h2>

                <div className="mt-4 flex items-center gap-3">
                  <Avatar nome={nomeMorador} />
                  <div>
                    <p className="text-sm text-zinc-600">Cliente</p>
                    <p className="font-semibold text-floresta">{nomeMorador}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <EtiquetaStatus status={p.status} />
                  <span className="text-sm text-zinc-600">
                    Pedido em {new Date(p.criado_em).toLocaleDateString("pt-BR")}
                  </span>
                </div>

                <p className="mt-4 inline-block rounded-full bg-creme px-3 py-1 text-sm font-semibold text-floresta">
                  {p.servico?.titulo ?? nomeSubcategoria(p.subcategoria)} · {nomeCategoria(p.categoria)}
                </p>

                {/* Botões de ação conforme o status atual */}
                <div className="mt-5 flex flex-wrap gap-3">
                  {p.status === "pendente" && (
                    <>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => mudarStatus(p.id, "aceito")}
                        className="min-h-12 flex-1 rounded-xl bg-floresta px-5 py-3 font-bold text-white hover:bg-bosque disabled:opacity-50"
                      >
                        {ocupado ? "Salvando..." : "Aceitar pedido"}
                      </button>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => { if (window.confirm("Recusar este pedido? Ele será encerrado.")) mudarStatus(p.id, "recusado"); }}
                        className="min-h-12 rounded-xl border-2 border-zinc-300 px-5 py-3 font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
                      >
                        Recusar pedido
                      </button>
                    </>
                  )}

                  {p.status === "aceito" && (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => mudarStatus(p.id, "em_andamento")}
                      className="min-h-12 rounded-xl bg-floresta px-5 py-3 font-bold text-white hover:bg-bosque disabled:opacity-50"
                    >
                      {ocupado ? "Salvando..." : "Iniciar serviço"}
                    </button>
                  )}

                  {p.status === "em_andamento" && (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => { if (window.confirm("O serviço terminou? Ao concluir, o cliente poderá avaliar o serviço.")) mudarStatus(p.id, "concluido"); }}
                      className="min-h-12 rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {ocupado ? "Salvando..." : "Concluir serviço"}
                    </button>
                  )}

                  {temChat && (
                    <Link
                      href={`/pedidos/${p.id}`}
                      className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-floresta px-5 py-3 font-bold text-floresta hover:bg-floresta hover:text-white"
                    >
                      Abrir conversa
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
