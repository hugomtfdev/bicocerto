"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ContatosPerfil from "@/components/contatos-perfil";
import PreferenciaWhatsApp from "@/components/preferencia-whatsapp";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import Nota from "@/components/nota";
import SeletorAreasServico from "@/components/seletor-areas-servico";
import { apiFetch } from "@/lib/api";
import { CATEGORIAS, IDS_CATEGORIAS, areasDoTrabalhador, nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import { useExigirLogin } from "@/lib/use-exigir-login";
import type { ContatosSalvos, ServiceCategory, WorkerProfile, WorkerService } from "@/lib/types";

// Tela onde o próprio trabalhador edita sua apresentação (bio, categorias e
// áreas de serviço) e monta o seu "cardápio" de serviços específicos (sem
// preço, pois o valor é combinado diretamente pela conversa).

export default function MeuPerfilPage() {
  useExigirLogin();
  const router = useRouter();

  const [perfil, setPerfil] = useState<WorkerProfile | null>(null);
  const [contatosIniciais, setContatosIniciais] = useState<(ContatosSalvos & { telefone: string }) | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);

  // Campos de edição do perfil (PUT /api/workers/me)
  const [publicado, setPublicado] = useState(false);
  const [compartilhamento, setCompartilhamento] = useState("");
  const [editando, setEditando] = useState("");
  const [detalhes, setDetalhes] = useState("");
  const [bio, setBio] = useState("");
  const [categorias, setCategorias] = useState<ServiceCategory[]>([]);
  const [subcategorias, setSubcategorias] = useState<string[]>([]);
  const [semAreasSalvas, setSemAreasSalvas] = useState(false);
  const [errosAreas, setErrosAreas] = useState<{ categorias?: string; subcategorias?: string }>({});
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
        const eu = await apiFetch<ContatosSalvos & { id: string; role: "trabalhador" | "contratante"; telefone: string }>(
          "/api/users/me"
        );
        if (eu.role !== "trabalhador") {
          router.replace("/trabalhadores");
          return;
        }

        // 2. Busca o perfil completo (com lista de serviços e avaliações).
        const dados = await apiFetch<WorkerProfile>(`/api/workers/${eu.id}`);
        setPerfil(dados);
        setContatosIniciais(eu);
        setBio(dados.bio ?? "");
        setCategorias(dados.categorias);
        const areas = areasDoTrabalhador(dados);
        setSubcategorias(areas);
        setSemAreasSalvas((dados.subcategorias ?? []).length === 0);
        // O formulário de novo serviço já começa na área do próprio trabalhador.
        if (dados.categorias.length > 0) {
          const cat = dados.categorias.find((c) => CATEGORIAS[c].subcategorias.some((s) => areas.includes(s.value))) ?? dados.categorias[0];
          setNovaCategoria(cat);
          setNovaSubcategoria(areas.find((a) => CATEGORIAS[cat].subcategorias.some((s) => s.value === a)) ?? CATEGORIAS[cat].subcategorias[0].value);
        }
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

  function trocarCategoriaNovoServico(cat: ServiceCategory) {
    setNovaCategoria(cat);
    setNovaSubcategoria(CATEGORIAS[cat].subcategorias[0].value);
  }

  async function salvarPerfil(e: FormEvent) {
    e.preventDefault();
    setErroPerfil(null);
    setMensagemPerfil(null);
    setErrosAreas({});

    if (categorias.length === 0) {
      setErrosAreas({ categorias: "Marque pelo menos um tipo de trabalho que você faz." });
      return;
    }
    const semArea = IDS_CATEGORIAS.find(
      (id) => categorias.includes(id) && !CATEGORIAS[id].subcategorias.some((s) => subcategorias.includes(s.value))
    );
    if (semArea) {
      setErrosAreas({ subcategorias: `Escolha pelo menos uma área em ${CATEGORIAS[semArea].label}.` });
      return;
    }

    setSalvandoPerfil(true);
    try {
      await apiFetch("/api/workers/me", {
        method: "PUT",
        body: JSON.stringify({
          bio: bio.trim() || null,
          categorias,
          subcategorias,
        }),
      });
      setMensagemPerfil("Suas informações foram salvas com sucesso!");
      setSemAreasSalvas(false);
      setPerfil((anterior) =>
        anterior ? { ...anterior, bio: bio.trim() || null, categorias, subcategorias } : anterior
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

      <main className="mx-auto w-full max-w-6xl px-4 py-8">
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
                  <h1 className="text-2xl font-bold text-floresta">{perfil.nome}</h1>
                  <p className="text-zinc-600">{perfil.cidade}</p>
                  <div className="mt-1">
                    <Nota nota={perfil.nota_media} total={perfil.total_avaliacoes} />
                  </div>
                </div>
              </div>

              <Link
                href={`/trabalhadores/${perfil.id}`}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-floresta px-4 py-2 text-center font-semibold text-floresta hover:bg-floresta hover:text-white"
              >
                Ver como ficou
              </Link>
            </section>

            <div className="flex flex-wrap items-center gap-3">
              <button className="acao" onClick={() => compartilhar(perfil.id)}>Compartilhar meu perfil</button>
              <span role="status">{compartilhamento}</span>
            </div>
            <PreferenciaWhatsApp inicial={perfil.prefere_whatsapp === true} />

            <div className="grid items-start gap-6 lg:grid-cols-2">
            {/* Formulário de Apresentação e Categorias */}
            <section className="rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-floresta">Sua apresentação</h2>
              <p className="mt-1 text-zinc-600">
                Escolha os tipos de trabalho que você faz e conte um pouco sobre a sua experiência.
              </p>

              <form onSubmit={salvarPerfil} className="mt-5 space-y-5">
                {semAreasSalvas && (
                  <p role="status" className="rounded-xl bg-amber-50 p-3 font-medium text-amber-900">
                    Escolha abaixo o que você faz. Assim os moradores encontram você mais fácil na busca.
                  </p>
                )}
                <SeletorAreasServico
                  categorias={categorias}
                  subcategorias={subcategorias}
                  onChange={(novasCategorias, novasAreas) => {
                    setCategorias(novasCategorias);
                    setSubcategorias(novasAreas);
                    setErrosAreas({});
                  }}
                  erroCategorias={errosAreas.categorias}
                  erroSubcategorias={errosAreas.subcategorias}
                  desabilitado={salvandoPerfil}
                />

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
                  className="min-h-12 rounded-xl bg-floresta px-6 py-3 font-bold text-white hover:bg-bosque disabled:opacity-50"
                >
                  {salvandoPerfil ? "Salvando..." : "Salvar apresentação"}
                </button>
              </form>
              {contatosIniciais && <ContatosPerfil key={perfil.id} iniciais={contatosIniciais} />}
            </section>

            {/* Catálogo de Serviços do Trabalhador */}
            <section className="rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-floresta">Serviços que você oferece</h2>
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
                          <span className="inline-block rounded-full bg-creme px-3 py-0.5 text-sm font-medium text-floresta">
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
                <h3 className="text-lg font-bold text-floresta">Adicionar novo serviço</h3>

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
                  className="min-h-12 rounded-xl bg-floresta px-6 py-3 font-bold text-white hover:bg-bosque disabled:opacity-50"
                >
                  {adicionandoServico ? "Adicionando..." : "Publicar serviço"}
                </button>
              </form>
            </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
