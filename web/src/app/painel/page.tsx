"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import EtiquetaStatus from "@/components/etiqueta-status";
import { apiFetch } from "@/lib/api";
import { nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import { useExigirLogin } from "@/lib/use-exigir-login";
import type { ServiceRequest, ServiceRequestStatus } from "@/lib/types";
import Icone from "@/components/icone";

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

  async function carregar() {
    try {
      const data = await apiFetch<ServiceRequest[]>("/api/service-requests/worker-panel");
      setPedidos(data);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar seus pedidos.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    apiFetch<ServiceRequest[]>("/api/service-requests/worker-panel")
      .then((data) => setPedidos(data))
      .catch((err) =>
        setErro(err instanceof Error ? err.message : "Erro ao carregar seus pedidos.")
      )
      .finally(() => setCarregando(false));
  }, []);

  async function mudarStatus(id: string, novoStatus: ServiceRequestStatus) {
    setErro(null);
    setAtualizandoId(id);
    try {
      await apiFetch(`/api/service-requests/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: novoStatus }),
      });
      await carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao atualizar o pedido.");
    } finally {
      setAtualizandoId(null);
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto w-full max-w-2xl px-6 py-10">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-petroleo">Pedidos recebidos</h1>
            <p className="mt-1 text-secundario">
              Veja quem pediu seus serviços, responda e combine os detalhes pelo chat.
            </p>
          </div>
          <Link
            href="/meu-perfil"
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-pill border-2 border-petroleo px-4 py-2 font-semibold text-petroleo hover:bg-petroleo hover:text-white"
          >
            Editar meu perfil
          </Link>
        </div>

        {erro && (
          <p role="alert" className="mt-6 rounded-xl bg-creme border-l-4 border-status-recusado p-4 font-semibold text-foreground">
            {erro}
          </p>
        )}

        {carregando && <p className="mt-6 text-secundario">Carregando seus pedidos...</p>}

        {!carregando && pedidos.length === 0 && (
          <div className="mt-8 rounded-2xl border-2 border-dashed border-secundario bg-white p-8 text-center">
            <p className="text-xl font-bold text-petroleo">Nenhum pedido por enquanto</p>
            <p className="mt-2 text-secundario">
              Capriche na sua apresentação e nos serviços do seu perfil para os moradores
              encontrarem você com facilidade!
            </p>
            <Link
              href="/meu-perfil"
              className="mt-5 inline-flex min-h-12 items-center justify-center rounded-pill bg-petroleo px-6 font-bold text-white hover:underline"
            >
              Completar meu perfil
            </Link>
          </div>
        )}

        <ul className="mt-6 space-y-4">
          {pedidos.map((p) => {
            const nomeMorador = p.contratante?.nome ?? "Morador";
            const primeiroNome = nomeMorador.split(" ")[0];
            const temChat = STATUS_COM_CHAT.includes(p.status);
            const ocupado = atualizandoId === p.id;

            return (
              <li
                key={p.id}
                className="rounded-2xl border-2 border-borda bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <EtiquetaStatus status={p.status} />
                  <span className="text-sm text-secundario">
                    Pedido em {new Date(p.criado_em).toLocaleDateString("pt-BR")}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <Avatar nome={nomeMorador} />
                  <div>
                    <p className="text-sm text-secundario">Cliente</p>
                    <h2 className="text-xl font-bold text-petroleo">{nomeMorador}</h2>
                  </div>
                </div>

                <p className="mt-4 inline-block rounded-pill bg-creme px-3 py-1 text-sm font-semibold text-petroleo">
                  {nomeCategoria(p.categoria)} • {nomeSubcategoria(p.subcategoria)}
                </p>

                <p className="mt-3 text-lg text-foreground">{p.descricao}</p>

                {/* Botões de ação conforme o status atual */}
                <div className="mt-5 flex flex-wrap gap-3">
                  {p.status === "pendente" && (
                    <>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => mudarStatus(p.id, "aceito")}
                        className="min-h-12 flex-1 rounded-pill bg-ambar px-5 py-3 font-bold text-foreground hover:bg-ambar-escuro disabled:opacity-50"
                      >
                        {ocupado ? "Salvando..." : <><Icone nome="check" /> Aceitar pedido</>}
                      </button>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => mudarStatus(p.id, "recusado")}
                        className="min-h-12 rounded-pill border-2 border-secundario px-5 py-3 font-semibold text-foreground hover:bg-creme disabled:opacity-50"
                      >
                        Agora não posso
                      </button>
                    </>
                  )}

                  {p.status === "aceito" && (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => mudarStatus(p.id, "em_andamento")}
                      className="min-h-12 rounded-pill bg-ambar px-5 py-3 font-bold text-foreground hover:bg-ambar-escuro disabled:opacity-50"
                    >
                      {ocupado ? "Salvando..." : <><Icone nome="wrench" /> Começar serviço</>}
                    </button>
                  )}

                  {p.status === "em_andamento" && (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => mudarStatus(p.id, "concluido")}
                      className="min-h-12 rounded-pill bg-ambar px-5 py-3 font-bold text-foreground hover:bg-ambar-escuro disabled:opacity-50"
                    >
                      {ocupado ? "Salvando..." : <><Icone nome="check-check" /> Marcar como concluído</>}
                    </button>
                  )}

                  {temChat && (
                    <Link
                      href={`/pedidos/${p.id}`}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-pill border-2 border-petroleo px-5 py-3 font-bold text-petroleo hover:bg-petroleo hover:text-white"
                    >
                      <Icone nome="message-circle" /> Conversar com {primeiroNome}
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
