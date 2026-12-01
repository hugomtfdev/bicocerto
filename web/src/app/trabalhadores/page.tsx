"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import type { ServiceCategory, WorkerResumo } from "@/lib/types";
import { lerPublico } from "@/lib/api";
import { CATEGORIAS, IDS_CATEGORIAS, areasDoTrabalhador, nomeSubcategoria } from "@/lib/categorias";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import BadgesAreasServico from "@/components/badges-areas-servico";
import Nota from "@/components/nota";

type Filtro = { busca: string; categoria: ServiceCategory | ""; subcategoria: string };
const SEM_FILTRO: Filtro = { busca: "", categoria: "", subcategoria: "" };

export default function BuscarTrabalhadoresPage() {
  return <Suspense fallback={<p>Carregando busca…</p>}><BuscaPorCategoria /></Suspense>;
}

function BuscaPorCategoria() {
  const params = useSearchParams();
  const categoria = IDS_CATEGORIAS.find(id => id === params.get("categoria")) ?? "";
  return <Busca key={categoria} inicial={categoria} />;
}

function Busca({ inicial }: { inicial: ServiceCategory | "" }) {
  const [pagina, setPagina] = useState(1);
  function setFiltro(valor: Filtro) { setPagina(1); definirFiltro(valor); }
  const [texto, setTexto] = useState("");
  const [filtro, definirFiltro] = useState<Filtro>({ ...SEM_FILTRO, categoria: inicial });
  const [trabalhadores, setTrabalhadores] = useState<WorkerResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    lerPublico<WorkerResumo[]>("/api/workers?" + new URLSearchParams({ ...filtro, pagina: String(pagina) }), { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setTrabalhadores(data); })
      .catch(err => { if (!controller.signal.aborted) setErro(err.message); })
      .finally(() => { if (!controller.signal.aborted) setCarregando(false); });
    return () => controller.abort();
  }, [filtro, pagina]);

  function buscar(proximo: Filtro) {
    setErro(null);
    setCarregando(true);
    setFiltro({ ...proximo, busca: proximo.busca.trim() });
  }

  function limpar() {
    setTexto("");
    buscar(SEM_FILTRO);
  }

  function escolherCategoria(categoria: ServiceCategory | "") {
    buscar({ busca: texto, categoria, subcategoria: "" });
  }

  const areasDaCategoria = filtro.categoria ? CATEGORIAS[filtro.categoria].subcategorias : [];
  const trilha = [
    filtro.categoria && CATEGORIAS[filtro.categoria].label,
    filtro.subcategoria && nomeSubcategoria(filtro.subcategoria),
  ].filter(Boolean).join(" › ");

  const botaoFiltro = (ativo: boolean) =>
    `min-h-12 rounded-full border-2 px-5 font-semibold ${
      ativo
        ? "border-floresta bg-floresta text-white"
        : "border-zinc-300 bg-white text-zinc-800 hover:border-floresta"
    }`;

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-bold text-floresta">Qual serviço você precisa?</h1>
        <p className="mt-2 text-zinc-700">Encontre profissionais em Morro Agudo e veja como falar com eles.</p>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[18rem_1fr]">
        <aside className="rounded-xl border border-zinc-200 bg-white p-5">
        <form className="grid gap-2" onSubmit={e => { e.preventDefault(); buscar({ ...filtro, busca: texto }); }}>
          <label htmlFor="busca" className="font-semibold">Nome do profissional ou serviço</label>
          <input id="busca" type="search" value={texto} onChange={e => setTexto(e.target.value)}
            placeholder="Ex.: Troca de torneira" className="min-h-12 rounded-xl border bg-white px-4" />
          <button className="acao">Buscar</button>
        </form>

        <div role="group" aria-label="Filtrar por tipo de trabalho" className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => escolherCategoria("")} aria-pressed={filtro.categoria === ""} className={botaoFiltro(filtro.categoria === "")}>
            Todos
          </button>
          {IDS_CATEGORIAS.map((id) => (
            <button key={id} type="button" onClick={() => escolherCategoria(filtro.categoria === id ? "" : id)}
              aria-pressed={filtro.categoria === id} className={botaoFiltro(filtro.categoria === id)}>
              {CATEGORIAS[id].label}
            </button>
          ))}
        </div>

        {filtro.categoria && (
          <div role="group" aria-label={`Áreas de ${CATEGORIAS[filtro.categoria].label}`} className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={() => buscar({ ...filtro, busca: texto, subcategoria: "" })}
              aria-pressed={filtro.subcategoria === ""} className={botaoFiltro(filtro.subcategoria === "")}>
              Todas
            </button>
            {areasDaCategoria.map((f) => (
              <button key={f.value} type="button"
                onClick={() => buscar({ ...filtro, busca: texto, subcategoria: filtro.subcategoria === f.value ? "" : f.value })}
                aria-pressed={filtro.subcategoria === f.value} className={botaoFiltro(filtro.subcategoria === f.value)}>
                {f.label}
              </button>
            ))}
          </div>
        )}

        {trilha && (
          <p className="mt-4 flex flex-wrap items-center gap-3 font-semibold text-floresta">
            Mostrando: {trilha}
            <button type="button" className="underline" onClick={limpar}>Limpar filtros</button>
          </p>
        )}

        </aside>
        <section aria-label="Resultados da busca">
        {erro && (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-800">
            {erro} <button className="acao" onClick={() => buscar(filtro)}>Tentar novamente</button>
          </p>
        )}
        {carregando && <p className="mt-6 text-zinc-700">Carregando...</p>}

        <ul className="flex flex-col gap-4">
          {!carregando && !erro && trabalhadores.map((t) => (
            <li key={t.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-center gap-4">
                <Avatar nome={t.nome} />
                <div>
                  <h2 className="text-xl font-bold">{t.nome}</h2>
                  <div className="mt-1">
                    <BadgesAreasServico areas={areasDoTrabalhador(t)} categorias={t.categorias} />
                  </div>
                  {t.servicos.length > 0 && (
                    <p className="mt-1 text-sm text-zinc-700">{t.servicos.map(s => s.titulo).join(" · ")}</p>
                  )}
                </div>
              </div>

              <p className="mt-3">
                <Nota nota={t.nota_media} total={t.total_avaliacoes} />
              </p>
              {t.bio && <p className="mt-2 line-clamp-2 text-zinc-700">{t.bio}</p>}

              <Link
                href={`/trabalhadores/${t.id}`}
                className="mt-4 flex min-h-12 items-center justify-center rounded-full bg-floresta text-lg font-bold text-white hover:bg-bosque"
              >
                Ver perfil<span className="sr-only"> de {t.nome}</span>
              </Link>
            </li>
          ))}
        </ul>

        {!carregando && !erro && trabalhadores.length === 0 && (
          <p className="mt-6 rounded-xl bg-white p-5 text-zinc-700">
            Nenhum profissional encontrado para {[filtro.busca, trilha].filter(Boolean).join(" · ") || "todos os serviços"}.
            <button className="acao mt-3 block" onClick={limpar}>Ver todos os profissionais</button>
          </p>
        )}
        {pagina > 1 && <button onClick={() => setPagina(pagina - 1)}>Página anterior</button>}
        {trabalhadores.length === 30 && !carregando && <button onClick={() => setPagina(pagina + 1)}>Próxima página</button>}
        </section>
        </div>
      </main>
    </>
  );
}
