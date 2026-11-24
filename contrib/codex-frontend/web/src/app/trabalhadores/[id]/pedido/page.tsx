"use client";

import { FORM_LIMITS } from "@/lib/policies";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import { createLatestRequest } from "@/lib/async-requests";
import { apiFetch } from "@/lib/api";
import { useApiResource } from "@/lib/use-api-resource";
import { useSessionDraft } from "@/lib/use-session-draft";
import { useNetworkStatus } from "@/lib/use-network-status";
import { useAuthenticatedSession } from "@/components/session-provider";
import { isRequestDraft } from "@/lib/form-drafts";
import ResourceFeedback from "@/components/resource-feedback";
import FormError from "@/components/form-error";
import DraftStatus from "@/components/draft-status";
import { CATEGORIAS, nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import ExigirLogin from "@/components/exigir-login";
import type { ServiceCategory, WorkerProfile } from "@/lib/types";

// RF02 — Solicitação de Atendimento (proposta direta para um trabalhador).
// O contratante pode escolher um serviço específico do cardápio do trabalhador
// (servico_id) ou descrever outro serviço dentro das categorias que ele atende.

export default function EnviarPedidoPage() {
  return <ExigirLogin role="contratante"><PedidoProtegido /></ExigirLogin>;
}

function PedidoProtegido() {
  const { id } = useParams<{ id: string }>();
  return <FormularioPedido key={id} id={id} />;
}

function FormularioPedido({ id }: { id: string }) {
  const resource = useApiResource<WorkerProfile>("/api/workers/" + id, "Não foi possível carregar o trabalhador.");
  if (resource.data) return <EditorPedido key={id} id={id} perfil={resource.data} />;
  return <div><Navbar /><main id="conteudo-principal" tabIndex={-1} className="mx-auto max-w-2xl p-6">
    <ResourceFeedback loading={resource.loading} error={resource.error} errorId="erro-carga-pedido" onRetry={resource.retry} focusError />
  </main></div>;
}

function EditorPedido({ id, perfil }: { id: string; perfil: WorkerProfile }) {
  const router = useRouter();
  const { userId } = useAuthenticatedSession();
  const online = useNetworkStatus();
  const primeiraCategoria = perfil.categorias[0] ?? "manutencao_residencial";
  const draft = useSessionDraft(userId, "pedido:" + id, {
    servicoId: perfil.servicos[0]?.id ?? "", categoria: primeiraCategoria,
    subcategoria: CATEGORIAS[primeiraCategoria].subcategorias[0].value, descricao: "",
  }, isRequestDraft);
  // Opções removidas desde o rascunho voltam à escolha manual; preserva a descrição.
  const servicoId = perfil.servicos.some(service => service.id === draft.value.servicoId) ? draft.value.servicoId : "";
  const categoria = perfil.categorias.includes(draft.value.categoria) ? draft.value.categoria : primeiraCategoria;
  const subcategoria = CATEGORIAS[categoria].subcategorias.some(sub => sub.value === draft.value.subcategoria)
    ? draft.value.subcategoria : CATEGORIAS[categoria].subcategorias[0].value;
  const descricao = draft.value.descricao;
  const setServicoId = (value: string) => draft.update(current => ({ ...current, servicoId: value }));
  const setSubcategoria = (value: string) => draft.update(current => ({ ...current, subcategoria: value }));
  const setDescricao = (value: string) => draft.update(current => ({ ...current, descricao: value }));
  function trocarCategoria(value: ServiceCategory) {
    draft.update(current => ({ ...current, categoria: value, subcategoria: CATEGORIAS[value].subcategorias[0].value }));
  }
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [envio] = useState(createLatestRequest);
  const envioEmCurso = useRef(false);
  useEffect(() => () => envio.cancel(), [envio]);

  async function enviarPedido(e: FormEvent) {
    e.preventDefault();
    if (envioEmCurso.current || !online) return;
    const snapshot = draft.value;
    setErro(null);

    if (descricao.trim().length < FORM_LIMITS.requestDescriptionMin) {
      setErro("Conte um pouco mais sobre o que você precisa (pelo menos " + FORM_LIMITS.requestDescriptionMin + " letras).");
      return;
    }

    envioEmCurso.current = true;
    setEnviando(true);
    await envio.run((signal) => apiFetch("/api/service-requests", {
      signal,
      method: "POST",
      body: JSON.stringify(
        servicoId
          ? {
              trabalhador_id: id,
              servico_id: servicoId,
              descricao: descricao.trim(),
            }
          : {
              trabalhador_id: id,
              categoria,
              subcategoria,
              descricao: descricao.trim(),
            }
      ),
    }), {
      onSuccess: () => { draft.clearIfUnchanged(snapshot); router.push("/minhas-solicitacoes"); },
      onError: (err) => setErro(err instanceof Error ? err.message : "Erro ao enviar pedido."),
      onSettled: () => {
        envioEmCurso.current = false;
        setEnviando(false);
      },
    });
  }

  const primeiroNome = perfil ? perfil.nome.split(" ")[0] : "";

  return (
    <div className="min-h-screen">
      <Navbar />

      <main id="conteudo-principal" tabIndex={-1} className="mx-auto w-full max-w-2xl px-6 py-10">
        <Link href={`/trabalhadores/${id}`} className="font-semibold text-petroleo underline">
          ← Voltar para o perfil
        </Link>

        {perfil && (
          <div className="mt-6 space-y-6">
            {/* Resumo de para quem o pedido está indo */}
            <section className="flex items-center gap-4 rounded-2xl border-2 border-zinc-200 bg-white p-5 shadow-sm">
              <Avatar nome={perfil.nome} />
              <div>
                <p className="text-sm font-medium text-zinc-600">Novo pedido para</p>
                <h1 className="text-2xl font-bold text-petroleo">{perfil.nome}</h1>
                <p className="text-zinc-600">{perfil.categorias.map(nomeCategoria).join(" · ")}</p>
              </div>
            </section>

            <form
              onSubmit={enviarPedido}
              aria-busy={enviando}
              aria-describedby={erro ? "rascunho-pedido erro-pedido" : "rascunho-pedido"}
              className="space-y-6 rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm"
            >
              <DraftStatus id="rascunho-pedido" saved={draft.saved} available={draft.available} />
              {/* Se o trabalhador cadastrou serviços no cardápio, deixa escolher um deles */}
              {perfil.servicos.length > 0 && (
                <fieldset className="space-y-3">
                  <legend className="text-xl font-bold text-petroleo">
                    1. Qual serviço você precisa?
                  </legend>

                  {perfil.servicos.map((s) => {
                    const selecionado = servicoId === s.id;
                    return (
                      <label
                        key={s.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${
                          selecionado
                            ? "border-petroleo bg-petroleo/5"
                            : "border-zinc-300 bg-white hover:border-zinc-400"
                        }`}
                      >
                        <input
                          type="radio"
                          name="servico"
                          checked={selecionado}
                          onChange={() => setServicoId(s.id)}
                          className="mt-1.5 h-5 w-5 accent-petroleo"
                        />
                        <div>
                          <span className="block font-bold text-zinc-900">{s.titulo}</span>
                          <span className="text-sm text-zinc-600">
                            {nomeCategoria(s.categoria)} • {nomeSubcategoria(s.subcategoria)}
                          </span>
                          {s.descricao && <p className="mt-1 text-zinc-700">{s.descricao}</p>}
                        </div>
                      </label>
                    );
                  })}

                  <label
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition ${
                      servicoId === ""
                        ? "border-petroleo bg-petroleo/5"
                        : "border-zinc-300 bg-white hover:border-zinc-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name="servico"
                      checked={servicoId === ""}
                      onChange={() => setServicoId("")}
                      className="h-5 w-5 accent-petroleo"
                    />
                    <span className="font-semibold text-zinc-900">
                      Outro serviço (escolher categoria)
                    </span>
                  </label>
                </fieldset>
              )}

              {/* Seleção manual de categoria e subcategoria quando não escolheu item do cardápio */}
              {servicoId === "" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="categoria" className="mb-1 block font-semibold text-zinc-900">
                      Categoria
                    </label>
                    <select
                      id="categoria"
                      value={categoria}
                      onChange={(e) => trocarCategoria(e.target.value as ServiceCategory)}
                      className="min-h-12 w-full rounded-xl border-2 border-zinc-300 bg-white px-3"
                    >
                      {perfil.categorias.map((cat) => (
                        <option key={cat} value={cat}>
                          {nomeCategoria(cat)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="subcategoria"
                      className="mb-1 block font-semibold text-zinc-900"
                    >
                      Tipo de serviço
                    </label>
                    <select
                      id="subcategoria"
                      value={subcategoria}
                      onChange={(e) => setSubcategoria(e.target.value)}
                      className="min-h-12 w-full rounded-xl border-2 border-zinc-300 bg-white px-3"
                    >
                      {CATEGORIAS[categoria].subcategorias.map((sub) => (
                        <option key={sub.value} value={sub.value}>
                          {sub.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="descricao" className="mb-1 block text-xl font-bold text-petroleo">
                  {perfil.servicos.length > 0
                    ? "2. Explique o que precisa ser feito"
                    : "Explique o que precisa ser feito"}
                </label>
                <p id="ajuda-descricao" className="mb-2 text-zinc-600">
                  Conte qual é o problema, seu bairro e qual horário fica melhor para você.
                </p>
                <textarea
                  id="descricao"
                  maxLength={FORM_LIMITS.requestDescriptionMax}
                  aria-describedby="ajuda-descricao rascunho-pedido"
                  rows={4}
                  required
                  minLength={FORM_LIMITS.requestDescriptionMin}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex.: Preciso trocar a resistência do chuveiro aqui no Centro. Posso receber na parte da tarde."
                  className="w-full campo-formulario py-3"
                />
              </div>

              <FormError id="erro-pedido" message={erro} />

              <button
                type="submit"
                disabled={enviando || !online}
                className="flex min-h-14 w-full items-center justify-center rounded-full bg-ambar px-6 text-xl font-bold text-zinc-900 hover:bg-ambar-escuro disabled:opacity-50"
              >
                {enviando ? "Enviando pedido..." : `Enviar pedido para ${primeiroNome}`}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

