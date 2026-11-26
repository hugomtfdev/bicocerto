"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import Nota from "@/components/nota";
import { apiFetch } from "@/lib/api";
import { CATEGORIAS, nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import { useExigirLogin } from "@/lib/use-exigir-login";
import type { ServiceCategory, WorkerProfile, WorkerService } from "@/lib/types";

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
        const eu = await apiFetch<{ id: string; role: "trabalhador" | "contratante" }>(
          "/api/users/me"
        );
        if (eu.role !== "trabalhador") {
          router.replace("/trabalhadores");
          return;
        }

        // 2. Busca o perfil completo (com lista de serviços e avaliações).
        const dados = await apiFetch<WorkerProfile>(`/api/workers/${eu.id}`);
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
      setNovoTitulo("");
      setNovaDescricao("");
    } catch (err) {
      setErroServico(err instanceof Error ? err.message : "Erro ao adicionar serviço.");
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
        {carregando && <p className="text-secundario">Carregando seu perfil...</p>}

        {erroCarregamento && (
          <p role="alert" className="rounded-xl bg-creme border-l-4 border-status-recusado p-4 font-medium text-foreground">
            {erroCarregamento}
          </p>
        )}

        {!carregando && perfil && (
          <div className="space-y-8">
            {/* Cabeçalho do trabalhador */}
            <section className="flex flex-col gap-4 rounded-2xl border-2 border-borda bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <Avatar nome={perfil.nome} tamanho="grande" />
                <div>
                  <h1 className="text-2xl font-bold text-petroleo">{perfil.nome}</h1>
                  <p className="text-secundario">{perfil.cidade}</p>
                  <div className="mt-1">
                    <Nota nota={perfil.nota_media} total={perfil.total_avaliacoes} />
                  </div>
                </div>
              </div>

              <Link
                href={`/trabalhadores/${perfil.id}`}
                className="inline-flex min-h-12 items-center justify-center rounded-pill border-2 border-petroleo px-4 py-2 text-center font-semibold text-petroleo hover:bg-petroleo hover:text-white"
              >
                Ver meu perfil público
              </Link>
            </section>

            {/* Formulário de Apresentação e Categorias */}
            <section className="rounded-2xl border-2 border-borda bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-petroleo">Sua apresentação</h2>
              <p className="mt-1 text-secundario">
                Escolha os tipos de trabalho que você faz e conte um pouco sobre a sua experiência.
              </p>

              <form onSubmit={salvarPerfil} className="mt-5 space-y-5">
                <fieldset>
                  <legend className="mb-2 block font-semibold text-foreground">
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
                              ? "border-petroleo bg-creme"
                              : "border-secundario bg-white hover:border-petroleo"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={marcada}
                            onChange={() => alternarCategoria(cat.value)}
                            className="h-5 w-5 accent-petroleo"
                          />
                          <div>
                            <span className="block font-semibold text-foreground">{cat.label}</span>
                            <span className="text-sm text-secundario">{cat.exemplos}</span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div>
                  <label htmlFor="bio" className="mb-1 block font-semibold text-foreground">
                    Sobre você (aparece no seu perfil)
                  </label>
                  <textarea
                    id="bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Ex.: Trabalho com elétrica residencial há 10 anos em Morro Agudo. Atendimento rápido e cuidadoso."
                    className="w-full rounded-xl border-2 border-secundario px-4 py-3"
                  />
                </div>

                {erroPerfil && (
                  <p role="alert" className="rounded-xl bg-creme border-l-4 border-status-recusado p-3 font-medium text-foreground">
                    {erroPerfil}
                  </p>
                )}

                {mensagemPerfil && (
                  <p
                    role="status"
                    className="rounded-xl bg-creme p-3 font-medium text-foreground"
                  >
                    {mensagemPerfil}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={salvandoPerfil}
                  className="min-h-12 rounded-pill bg-ambar px-6 py-3 font-bold text-foreground hover:bg-ambar-escuro disabled:opacity-50"
                >
                  {salvandoPerfil ? "Salvando..." : "Salvar apresentação"}
                </button>
              </form>
            </section>

            {/* Catálogo de Serviços do Trabalhador */}
            <section className="rounded-2xl border-2 border-borda bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-petroleo">Serviços que você oferece</h2>
              <p className="mt-1 text-secundario">
                Cadastre os serviços específicos que você faz (por exemplo: &ldquo;Troca de
                chuveiro&rdquo; ou &ldquo;Limpeza de quintal&rdquo;). Assim o morador já escolhe
                direto ao mandar um pedido.
              </p>

              {/* Lista dos serviços já cadastrados */}
              <div className="mt-5">
                {perfil.servicos.length === 0 ? (
                  <p className="rounded-xl border-2 border-dashed border-secundario bg-creme p-4 text-secundario">
                    Você ainda não cadastrou nenhum serviço específico. Use o formulário abaixo
                    para adicionar o primeiro!
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {perfil.servicos.map((servico) => (
                      <li
                        key={servico.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border-2 border-borda p-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <span className="inline-block rounded-pill bg-creme px-3 py-0.5 text-sm font-medium text-petroleo">
                            {nomeCategoria(servico.categoria)} •{" "}
                            {nomeSubcategoria(servico.subcategoria)}
                          </span>
                          <h3 className="mt-1 font-bold text-foreground">{servico.titulo}</h3>
                          {servico.descricao && (
                            <p className="mt-1 text-secundario">{servico.descricao}</p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => removerServico(servico.id)}
                          disabled={removendoId === servico.id}
                          className="min-h-11 shrink-0 rounded-pill border-2 border-secundario px-4 py-2 font-semibold text-foreground hover:bg-creme disabled:opacity-50"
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
                onSubmit={adicionarServico}
                className="mt-6 space-y-4 border-t-2 border-borda pt-6"
              >
                <h3 className="text-lg font-bold text-petroleo">Adicionar novo serviço</h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="nova-categoria"
                      className="mb-1 block font-semibold text-foreground"
                    >
                      Categoria
                    </label>
                    <select
                      id="nova-categoria"
                      value={novaCategoria}
                      onChange={(e) =>
                        trocarCategoriaNovoServico(e.target.value as ServiceCategory)
                      }
                      className="min-h-12 w-full rounded-xl border-2 border-secundario bg-white px-3"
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
                      className="mb-1 block font-semibold text-foreground"
                    >
                      Tipo de serviço
                    </label>
                    <select
                      id="nova-subcategoria"
                      value={novaSubcategoria}
                      onChange={(e) => setNovaSubcategoria(e.target.value)}
                      className="min-h-12 w-full rounded-xl border-2 border-secundario bg-white px-3"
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
                  <label htmlFor="novo-titulo" className="mb-1 block font-semibold text-foreground">
                    Nome do serviço
                  </label>
                  <input
                    id="novo-titulo"
                    type="text"
                    required
                    value={novoTitulo}
                    onChange={(e) => setNovoTitulo(e.target.value)}
                    placeholder="Ex.: Instalação e troca de chuveiro"
                    className="min-h-12 w-full rounded-xl border-2 border-secundario px-4"
                  />
                </div>

                <div>
                  <label
                    htmlFor="nova-descricao"
                    className="mb-1 block font-semibold text-foreground"
                  >
                    Detalhes (opcional)
                  </label>
                  <textarea
                    id="nova-descricao"
                    rows={2}
                    value={novaDescricao}
                    onChange={(e) => setNovaDescricao(e.target.value)}
                    placeholder="Ex.: Levo as ferramentas necessárias. Valor combinado pelo chat."
                    className="w-full rounded-xl border-2 border-secundario px-4 py-3"
                  />
                </div>

                {erroServico && (
                  <p role="alert" className="rounded-xl bg-creme border-l-4 border-status-recusado p-3 font-medium text-foreground">
                    {erroServico}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={adicionandoServico}
                  className="min-h-12 rounded-pill bg-petroleo px-6 py-3 font-bold text-white hover:underline disabled:opacity-50"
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
