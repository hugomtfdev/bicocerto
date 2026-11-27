"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ContatosPerfil from "@/components/contatos-perfil";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import Nota from "@/components/nota";
import { apiFetch } from "@/lib/api";
import { CATEGORIAS, nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import { useExigirLogin } from "@/lib/use-exigir-login";
import type { PreferenciasContato, ServiceCategory, WorkerProfile, WorkerService } from "@/lib/types";

// Tela onde o próprio trabalhador edita sua apresentação (bio e categorias)
// e monta o seu "cardápio" de serviços específicos (sem preço, pois o valor
// é combinado diretamente pela conversa).

const OPCOES_CATEGORIAS: { value: ServiceCategory; label: string; exemplos: string }[] = [
  {
    value: "manutencao_residencial",
    label: "Manutenção residencial",
    exemplos: "Elétrica, hidráulica, pequenos reparos",
  },
  {
    value: "servicos_domesticos",
    label: "Serviços domésticos",
    exemplos: "Faxina, jardinagem",
  },
];

export default function MeuPerfilPage() {
  useExigirLogin();
  const router = useRouter();

  const [perfil, setPerfil] = useState<WorkerProfile | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);

  // Campos de edição do perfil (PUT /api/workers/me)
  const [contatos, setContatos] = useState<PreferenciasContato | null>(null);
  const [publicado, setPublicado] = useState(false);
  const [compartilhamento, setCompartilhamento] = useState("");
  const [editando, setEditando] = useState("");
  const [detalhes, setDetalhes] = useState("");
  const [bio, setBio] = useState("");
  const [categorias, setCategorias] = useState<ServiceCategory[]>([]);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [mensagemPerfil, setMensagemPerfil] = useState<string | null>(null);
  const [erroPerfil, setErroPerfil] = useState<string | null>(null);

  // Campos para adicionar novo serviço (POST /api/workers/me/services)
  const [novaCategoria, setNovaCategoria] = useState<ServiceCategory>("manutencao_residencial");
  const [novaSubcategoria, setNovaSubcategoria] = useState("eletrica");
  const [novoTitulo, setNovoTitulo] = useState("");
  const [novaDescricao, setNovaDescricao] = useState("");
  const [adicionandoServico, setAdicionandoServico] = useState(false);
  const [erroServico, setErroServico] = useState<string | null>(null);
  const [removendoId, setRemovendoId] = useState<string | null>(null);

  useEffect(() => {
    async function carregarMeuPerfil() {
      setCarregando(true);
      setErroCarregamento(null);
      try {
        // 1. Descobre quem está logado e se realmente é trabalhador.
        const eu = await apiFetch<PreferenciasContato & { id: string; role: "trabalhador" | "contratante" }>(
          "/api/users/me"
        );
        if (eu.role !== "trabalhador") {
          router.replace("/trabalhadores");
          return;
        }

        // 2. Busca o perfil completo (com lista de serviços e avaliações).
        const dados = await apiFetch<WorkerProfile>(`/api/workers/${eu.id}`);
        setContatos({ telefone: eu.telefone, divulgar_ligacao: eu.divulgar_ligacao === true, divulgar_whatsapp: eu.divulgar_whatsapp === true });
        setPerfil(dados);
        setBio(dados.bio ?? "");
        setCategorias(dados.categorias);
      } catch (err) {
        setErroCarregamento(err instanceof Error ? err.message : "Erro ao carregar seu perfil.");
      } finally {
        setCarregando(false);
      }
    }

    carregarMeuPerfil();
  }, [router]);

  useEffect(() => {
    if (perfil && window.location.hash === "#adicionar-servico") {
      document.getElementById("novo-titulo")?.focus();
    }
  }, [perfil?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function alternarCategoria(cat: ServiceCategory) {
    setCategorias((atuais) =>
      atuais.includes(cat) ? atuais.filter((c) => c !== cat) : [...atuais, cat]
    );
  }

  function trocarCategoriaNovoServico(cat: ServiceCategory) {
    setNovaCategoria(cat);
    setNovaSubcategoria(CATEGORIAS[cat].subcategorias[0].value);
  }

  async function salvarPerfil(e: FormEvent) {
    e.preventDefault();
    setErroPerfil(null);
    setMensagemPerfil(null);

    if (categorias.length === 0) {
      setErroPerfil("Marque pelo menos uma categoria de atendimento.");
      return;
    }

    setSalvandoPerfil(true);
    try {
      await apiFetch("/api/workers/me", {
        method: "PUT",
        body: JSON.stringify({
          bio: bio.trim() || null,
          categorias,
        }),
      });
      setMensagemPerfil("Suas informações foram salvas com sucesso!");
      setPerfil((anterior) =>
        anterior ? { ...anterior, bio: bio.trim() || null, categorias } : anterior
      );
    } catch (err) {
      setErroPerfil(err instanceof Error ? err.message : "Erro ao salvar alterações.");
    } finally {
      setSalvandoPerfil(false);
    }
  }

  async function adicionarServico(e: FormEvent) {
    e.preventDefault();
    setErroServico(null);

    if (novoTitulo.trim().length < 3) {
      setErroServico("Digite um nome curto para o serviço (pelo menos 3 letras).");
      return;
    }

    setAdicionandoServico(true);
    try {
      const criado = await apiFetch<WorkerService>("/api/workers/me/services", {
        method: "POST",
        body: JSON.stringify({
          categoria: novaCategoria,
          subcategoria: novaSubcategoria,
          titulo: novoTitulo.trim(),
          descricao: novaDescricao.trim() || null,
        }),
      });

      // Coloca o serviço novo no topo da lista sem precisar recarregar a página.
      setPerfil((anterior) =>
        anterior ? { ...anterior, servicos: [criado, ...anterior.servicos] } : anterior
      );
      setPublicado(true);
      setNovoTitulo("");
      setNovaDescricao("");
    } catch (err) {
      setErroServico(err instanceof Error ? err.message : "Erro ao adicionar serviço.");
    } finally {
      setAdicionandoServico(false);
    }
  }

  async function compartilhar(id: string) {
    const base = process.env.NEXT_PUBLIC_WEB_URL || "https://bicocerto.vercel.app";
    const url = new URL("/trabalhadores/" + id, base).href;
    try {
      if (navigator.share) await navigator.share({ title: "Meu perfil no BicoCerto", url });
      else {
        await navigator.clipboard.writeText(url);
        setCompartilhamento("Link copiado.");
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) setCompartilhamento(url);
    }
  }

  async function salvarDetalhes(id: string) {
    setErroServico(null);
    setAdicionandoServico(true);
    try {
      const salvo = await apiFetch<WorkerService>("/api/workers/me/services/" + id, {
        method: "PATCH", body: JSON.stringify({ descricao: detalhes }),
      });
      setPerfil(p => p && { ...p, servicos: p.servicos.map(s => s.id === id ? salvo : s) });
      setEditando("");
    } catch (erro) {
      setErroServico(erro instanceof Error ? erro.message : "Tente salvar novamente.");
    } finally {
      setAdicionandoServico(false);
    }
  }

  async function removerServico(servicoId: string) {
    setErroServico(null);
    setRemovendoId(servicoId);
    try {
      await apiFetch(`/api/workers/me/services/${servicoId}`, {
        method: "DELETE",
      });
      setPerfil((anterior) =>
        anterior
          ? {
              ...anterior,
              servicos: anterior.servicos.filter((s) => s.id !== servicoId),
            }
          : anterior
      );
    } catch (err) {
      setErroServico(err instanceof Error ? err.message : "Erro ao remover serviço.");
    } finally {
      setRemovendoId(null);
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-3xl px-4 py-8">
        {carregando && <p className="text-zinc-700">Carregando seu perfil...</p>}

        {erroCarregamento && (
          <p role="alert" className="rounded-xl bg-red-50 p-4 font-medium text-red-800">
            {erroCarregamento} <button className="acao" onClick={() => window.location.reload()}>Tentar novamente</button>
          </p>
        )}

        {!carregando && perfil && (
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
                Ver como ficou
              </Link>
            </section>

            <div className="flex flex-wrap items-center gap-3">
              <button className="acao" onClick={() => compartilhar(perfil.id)}>Compartilhar meu perfil</button>
              <span role="status">{compartilhamento}</span>
            </div>
            {contatos && <ContatosPerfil inicial={contatos} />}

            {/* Formulário de Apresentação e Categorias */}
            <section className="rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-petroleo">Sua apresentação</h2>
              <p className="mt-1 text-zinc-600">
                Escolha os tipos de trabalho que você faz e conte um pouco sobre a sua experiência.
              </p>

              <form onSubmit={salvarPerfil} className="mt-5 space-y-5">
                <fieldset>
                  <legend className="mb-2 block font-semibold text-zinc-900">
                    Categorias que você atende
                  </legend>
                  <div className="space-y-2">
                    {OPCOES_CATEGORIAS.map((cat) => {
                      const marcada = categorias.includes(cat.value);
                      return (
                        <label
                          key={cat.value}
                          className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition ${
                            marcada
                              ? "border-petroleo bg-petroleo/5"
                              : "border-zinc-300 bg-white hover:border-zinc-400"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={marcada}
                            onChange={() => alternarCategoria(cat.value)}
                            className="h-5 w-5 accent-petroleo"
                          />
                          <div>
                            <span className="block font-semibold text-zinc-900">{cat.label}</span>
                            <span className="text-sm text-zinc-600">{cat.exemplos}</span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div>
                  <label htmlFor="bio" className="mb-1 block font-semibold text-zinc-900">
                    Sobre você (aparece no seu perfil)
                  </label>
                  <textarea
                    id="bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Ex.: Trabalho com elétrica residencial há 10 anos em Morro Agudo. Atendimento rápido e cuidadoso."
                    className="w-full rounded-xl border-2 border-zinc-300 px-4 py-3"
                  />
                </div>

                {erroPerfil && (
                  <p role="alert" className="rounded-xl bg-red-50 p-3 font-medium text-red-800">
                    {erroPerfil}
                  </p>
                )}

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
                  disabled={salvandoPerfil}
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

                        {editando === servico.id ? <div className="grid gap-2">
                          <label htmlFor="editar-descricao">Descrição de {servico.titulo}</label>
                          <textarea id="editar-descricao" className="rounded border p-2" value={detalhes}
                            maxLength={300} onChange={e => setDetalhes(e.target.value)} />
                          <button className="acao" disabled={adicionandoServico} onClick={() => salvarDetalhes(servico.id)}>Salvar descrição</button>
                          <button onClick={() => setEditando("")}>Cancelar edição</button>
                        </div> : <button className="min-h-12 underline" onClick={() => { setEditando(servico.id); setDetalhes(servico.descricao ?? ""); }}>Editar descrição</button>}
                        <button
                          type="button"
                          onClick={() => { if (window.confirm("Remover este serviço do catálogo?")) removerServico(servico.id); }}
                          disabled={removendoId === servico.id}
                          className="min-h-11 shrink-0 rounded-xl border-2 border-red-300 px-4 py-2 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          {removendoId === servico.id ? "Removendo..." : "Remover"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Formulário para adicionar novo serviço */}
              <form
                id="adicionar-servico"
                onSubmit={adicionarServico}
                className="mt-6 space-y-4 border-t-2 border-zinc-200 pt-6"
              >
                <h3 className="text-lg font-bold text-petroleo">Adicionar novo serviço</h3>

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
                    type="text"
                    required
                    value={novoTitulo}
                    onChange={(e) => setNovoTitulo(e.target.value)}
                    placeholder="Ex.: Troca de torneira"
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
                    rows={2}
                    value={novaDescricao}
                    onChange={(e) => setNovaDescricao(e.target.value)}
                    placeholder="Ex.: Levo as ferramentas necessárias. Valor combinado pelo chat."
                    className="w-full rounded-xl border-2 border-zinc-300 px-4 py-3"
                  />
                </div>

                {publicado && <p role="status">Seu serviço foi publicado. <Link className="font-bold underline" href={`/trabalhadores/${perfil.id}`}>Ver como ficou</Link></p>}
                {erroServico && (
                  <p role="alert" className="rounded-xl bg-red-50 p-3 font-medium text-red-800">
                    {erroServico}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={adicionandoServico}
                  className="min-h-12 rounded-xl bg-ambar px-6 py-3 font-bold text-zinc-950 hover:bg-ambar-escuro disabled:opacity-50"
                >
                  {adicionandoServico ? "Adicionando..." : "Publicar serviço"}
                </button>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
