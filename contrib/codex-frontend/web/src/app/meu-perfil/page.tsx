"use client";

import { FORM_LIMITS } from "@/lib/policies";

import { FormEvent, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import Nota from "@/components/nota";
import { useSessionDraft } from "@/lib/use-session-draft";
import { useNetworkStatus } from "@/lib/use-network-status";
import { isProfileDraft, isServiceDraft, type ServiceDraft } from "@/lib/form-drafts";
import SeletorCategorias from "@/components/seletor-categorias";
import ResourceFeedback from "@/components/resource-feedback";
import FormError from "@/components/form-error";
import DraftStatus from "@/components/draft-status";
import { useApiResource } from "@/lib/use-api-resource";
import { useKeyedMutations } from "@/lib/use-keyed-mutations";
import { useAuthenticatedSession } from "@/components/session-provider";
import { apiFetch } from "@/lib/api";
import { CATEGORIAS, nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import ExigirLogin from "@/components/exigir-login";
import type { ServiceCategory, WorkerProfile, WorkerPresentation, WorkerService } from "@/lib/types";

// Tela onde o próprio trabalhador edita sua apresentação (bio e categorias)
// e monta o seu "cardápio" de serviços específicos (sem preço, pois o valor
// é combinado diretamente pela conversa).

export default function MeuPerfilPage() {
  return <ExigirLogin role="trabalhador"><MeuPerfil /></ExigirLogin>;
}

function MeuPerfil() {
  const { userId } = useAuthenticatedSession();
  const resource = useApiResource<WorkerProfile>("/api/workers/" + userId, "Erro ao carregar seu perfil.");
  if (resource.data) return <EditorPerfil key={userId} initial={resource.data} />;
  return (
    <div><Navbar /><main id="conteudo-principal" tabIndex={-1} className="mx-auto max-w-3xl p-6">
      <ResourceFeedback loading={resource.loading} loadingText="Carregando seu perfil..." error={resource.error} errorId="erro-carga-perfil" onRetry={resource.retry} />
    </main></div>
  );
}

function EditorPerfil({ initial }: { initial: WorkerProfile }) {
  const [perfil, setPerfil] = useState(initial);
  const online = useNetworkStatus();
  const profileDraft = useSessionDraft(initial.id, "apresentacao", { bio: initial.bio ?? "", categorias: initial.categorias }, isProfileDraft);
  const { bio, categorias } = profileDraft.value;
  const setBio = (value: string) => profileDraft.update(current => ({ ...current, bio: value }));
  const setCategorias = (apply: (current: ServiceCategory[]) => ServiceCategory[]) => profileDraft.update(current => ({ ...current, categorias: apply(current.categorias) }));
  const [mensagemPerfil, setMensagemPerfil] = useState<string | null>(null);
  const [erroValidacaoPerfil, setErroValidacaoPerfil] = useState<string | null>(null);
  const [erroValidacaoServico, setErroValidacaoServico] = useState<string | null>(null);
  const initialService: ServiceDraft = { categoria: "manutencao_residencial", subcategoria: "eletrica", titulo: "", descricao: "" };
  const serviceDraft = useSessionDraft(initial.id, "novo-servico", initialService, isServiceDraft);
  const { categoria: novaCategoria, titulo: novoTitulo, descricao: novaDescricao } = serviceDraft.value;
  const novaSubcategoria = CATEGORIAS[novaCategoria].subcategorias.some(sub => sub.value === serviceDraft.value.subcategoria)
    ? serviceDraft.value.subcategoria : CATEGORIAS[novaCategoria].subcategorias[0].value;
  const setNovaSubcategoria = (value: string) => serviceDraft.update(current => ({ ...current, subcategoria: value }));
  const setNovoTitulo = (value: string) => serviceDraft.update(current => ({ ...current, titulo: value }));
  const setNovaDescricao = (value: string) => serviceDraft.update(current => ({ ...current, descricao: value }));
  const mutations = useKeyedMutations();
  const salvandoPerfil = mutations.busy.includes("perfil");
  const adicionandoServico = mutations.busy.includes("novo-servico");
  const erroPerfil = erroValidacaoPerfil ?? mutations.errors.perfil;
  const erroServico = erroValidacaoServico ?? mutations.errors["novo-servico"];

  function alternarCategoria(cat: ServiceCategory) {
    setCategorias((atuais) =>
      atuais.includes(cat) ? atuais.filter((c) => c !== cat) : [...atuais, cat]
    );
  }

  function trocarCategoriaNovoServico(cat: ServiceCategory) {
    serviceDraft.update(current => ({ ...current, categoria: cat, subcategoria: CATEGORIAS[cat].subcategorias[0].value }));
  }

  async function salvarPerfil(e: FormEvent) {
    e.preventDefault();
    if (mutations.isBusy("perfil") || !online) return;
    const snapshot = profileDraft.value;
    setErroValidacaoPerfil(null);
    setMensagemPerfil(null);
    if (categorias.length === 0) {
      setErroValidacaoPerfil("Marque pelo menos uma categoria de atendimento.");
      return;
    }
    await mutations.run("perfil", (signal) => apiFetch<WorkerPresentation>("/api/workers/me", {
      method: "PUT", signal, body: JSON.stringify({ bio: bio.trim() || null, categorias }),
    }), (saved) => {
      // Atualiza apenas os campos retornados pelo PUT, preservando o catálogo.
      setPerfil(current => ({ ...current, bio: saved.bio, categorias: saved.categorias }));
      profileDraft.clearIfUnchanged(snapshot);
      setMensagemPerfil("Suas informações foram salvas com sucesso!");
    }, "Erro ao salvar alterações.");
  }

  async function adicionarServico(e: FormEvent) {
    e.preventDefault();
    if (mutations.isBusy("novo-servico") || !online) return;
    const snapshot = serviceDraft.value;
    setErroValidacaoServico(null);
    if (novoTitulo.trim().length < FORM_LIMITS.serviceTitleMin) {
      setErroValidacaoServico("Digite um nome curto para o serviço (pelo menos " + FORM_LIMITS.serviceTitleMin + " letras).");
      return;
    }
    await mutations.run("novo-servico", (signal) => apiFetch<WorkerService>("/api/workers/me/services", {
      method: "POST", signal,
      body: JSON.stringify({ categoria: novaCategoria, subcategoria: novaSubcategoria, titulo: novoTitulo.trim(), descricao: novaDescricao.trim() || null }),
    }), (created) => {
      setPerfil(current => ({ ...current, servicos: [created, ...current.servicos] }));
      serviceDraft.clearIfUnchanged(snapshot, initialService);
    }, "Erro ao adicionar serviço.");
  }

  async function removerServico(servicoId: string) {
    await mutations.run("servico:" + servicoId, (signal) => apiFetch("/api/workers/me/services/" + servicoId, {
      method: "DELETE", signal,
    }), () => {
      setPerfil(current => ({ ...current, servicos: current.servicos.filter(service => service.id !== servicoId) }));
    }, "Erro ao remover serviço.");
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main id="conteudo-principal" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8">
        {perfil && (
          <div className="space-y-8">
            {/* Cabeçalho do trabalhador */}
            <section className="flex flex-col gap-4 rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <Avatar nome={perfil.nome} tamanho="grande" />
                <div>
                  <h1 className="text-2xl font-bold text-petroleo">{perfil.nome}</h1>
                  <p className="text-zinc-600">{perfil.cidade}</p>
                  <div className="mt-1">
                    <Nota nota={perfil.nota_media} total={perfil.total_avaliacoes} />
                  </div>
                </div>
              </div>

              <Link
                href={`/trabalhadores/${perfil.id}`}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-petroleo px-4 py-2 text-center font-semibold text-petroleo hover:bg-petroleo hover:text-white"
              >
                Ver meu perfil público
              </Link>
            </section>

            {/* Formulário de Apresentação e Categorias */}
            <section className="rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-petroleo">Sua apresentação</h2>
              <p className="mt-1 text-zinc-600">
                Escolha os tipos de trabalho que você faz e conte um pouco sobre a sua experiência.
              </p>

              <form onSubmit={salvarPerfil} aria-busy={salvandoPerfil} aria-describedby={erroPerfil ? "rascunho-perfil erro-perfil" : "rascunho-perfil"} className="mt-5 space-y-5">
                <DraftStatus id="rascunho-perfil" saved={profileDraft.saved} available={profileDraft.available} />
                <SeletorCategorias value={categorias} onToggle={alternarCategoria} disabled={salvandoPerfil} />

                <div>
                  <label htmlFor="bio" className="mb-1 block font-semibold text-zinc-900">
                    Sobre você (aparece no seu perfil)
                  </label>
                  <textarea
                    id="bio"
                    disabled={salvandoPerfil}
                    maxLength={FORM_LIMITS.bioMax}
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Ex.: Trabalho com elétrica residencial há 10 anos em Morro Agudo. Atendimento rápido e cuidadoso."
                    className="w-full campo-formulario py-3"
                  />
                </div>

                <FormError id="erro-perfil" message={erroPerfil} />

                {mensagemPerfil && (
                  <p
                    role="status"
                    className="rounded-xl bg-emerald-50 p-3 font-medium text-emerald-900"
                  >
                    {mensagemPerfil}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={salvandoPerfil || !online}
                  className="min-h-12 rounded-xl bg-petroleo px-6 py-3 font-bold text-white hover:bg-petroleo-escuro disabled:opacity-50"
                >
                  {salvandoPerfil ? "Salvando..." : "Salvar apresentação"}
                </button>
              </form>
            </section>

            {/* Catálogo de Serviços do Trabalhador */}
            <section className="rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-petroleo">Serviços que você oferece</h2>
              <p className="mt-1 text-zinc-600">
                Cadastre os serviços específicos que você faz (por exemplo: &ldquo;Troca de
                chuveiro&rdquo; ou &ldquo;Limpeza de quintal&rdquo;). Assim o morador já escolhe
                direto ao mandar um pedido.
              </p>

              {/* Lista dos serviços já cadastrados */}
              <div className="mt-5">
                {perfil.servicos.length === 0 ? (
                  <p className="rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 p-4 text-zinc-600">
                    Você ainda não cadastrou nenhum serviço específico. Use o formulário abaixo
                    para adicionar o primeiro!
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {perfil.servicos.map((servico) => (
                      <li
                        key={servico.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border-2 border-zinc-200 p-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <span className="inline-block rounded-full bg-creme px-3 py-0.5 text-sm font-medium text-petroleo">
                            {nomeCategoria(servico.categoria)} •{" "}
                            {nomeSubcategoria(servico.subcategoria)}
                          </span>
                          <h3 className="mt-1 font-bold text-zinc-900">{servico.titulo}</h3>
                          {servico.descricao && (
                            <p className="mt-1 text-zinc-700">{servico.descricao}</p>
                          )}
                        </div>

                        {mutations.errors["servico:" + servico.id] && <p role="alert" className="text-red-800">{mutations.errors["servico:" + servico.id]}</p>}
                        <button
                          type="button"
                          aria-label={"Remover serviço " + servico.titulo}
                          onClick={() => removerServico(servico.id)}
                          disabled={!online || mutations.busy.includes("servico:" + servico.id)}
                          className="min-h-11 shrink-0 rounded-xl border-2 border-red-300 px-4 py-2 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          {mutations.busy.includes("servico:" + servico.id) ? "Removendo..." : "Remover"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Formulário para adicionar novo serviço */}
              <form
                onSubmit={adicionarServico}
                aria-busy={adicionandoServico}
                aria-describedby={erroServico ? "rascunho-servico erro-servico" : "rascunho-servico"}
                className="mt-6 space-y-4 border-t-2 border-zinc-200 pt-6"
              >
                <h3 className="text-lg font-bold text-petroleo">Adicionar novo serviço</h3>
                <DraftStatus id="rascunho-servico" saved={serviceDraft.saved} available={serviceDraft.available} />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="nova-categoria"
                      className="mb-1 block font-semibold text-zinc-900"
                    >
                      Categoria
                    </label>
                    <select
                      id="nova-categoria"
                      disabled={adicionandoServico}
                      value={novaCategoria}
                      onChange={(e) =>
                        trocarCategoriaNovoServico(e.target.value as ServiceCategory)
                      }
                      className="min-h-12 w-full rounded-xl border-2 border-zinc-300 bg-white px-3"
                    >
                      {Object.entries(CATEGORIAS).map(([valor, info]) => (
                        <option key={valor} value={valor}>
                          {info.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="nova-subcategoria"
                      className="mb-1 block font-semibold text-zinc-900"
                    >
                      Tipo de serviço
                    </label>
                    <select
                      id="nova-subcategoria"
                      disabled={adicionandoServico}
                      value={novaSubcategoria}
                      onChange={(e) => setNovaSubcategoria(e.target.value)}
                      className="min-h-12 w-full rounded-xl border-2 border-zinc-300 bg-white px-3"
                    >
                      {CATEGORIAS[novaCategoria].subcategorias.map((sub) => (
                        <option key={sub.value} value={sub.value}>
                          {sub.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="novo-titulo" className="mb-1 block font-semibold text-zinc-900">
                    Nome do serviço
                  </label>
                  <input
                    id="novo-titulo"
                    maxLength={FORM_LIMITS.serviceTitleMax}
                    disabled={adicionandoServico}
                    type="text"
                    required
                    value={novoTitulo}
                    onChange={(e) => setNovoTitulo(e.target.value)}
                    placeholder="Ex.: Instalação e troca de chuveiro"
                    className="min-h-12 w-full rounded-xl border-2 border-zinc-300 px-4"
                  />
                </div>

                <div>
                  <label
                    htmlFor="nova-descricao"
                    className="mb-1 block font-semibold text-zinc-900"
                  >
                    Detalhes (opcional)
                  </label>
                  <textarea
                    id="nova-descricao"
                    maxLength={FORM_LIMITS.serviceDescriptionMax}
                    disabled={adicionandoServico}
                    rows={2}
                    value={novaDescricao}
                    onChange={(e) => setNovaDescricao(e.target.value)}
                    placeholder="Ex.: Levo as ferramentas necessárias. Valor combinado pelo chat."
                    className="w-full campo-formulario py-3"
                  />
                </div>

                <FormError id="erro-servico" message={erroServico} />

                <button
                  type="submit"
                  disabled={adicionandoServico || !online}
                  className="min-h-12 rounded-xl bg-ambar px-6 py-3 font-bold text-zinc-950 hover:bg-ambar-escuro disabled:opacity-50"
                >
                  {adicionandoServico ? "Adicionando..." : "+ Adicionar serviço ao meu perfil"}
                </button>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
