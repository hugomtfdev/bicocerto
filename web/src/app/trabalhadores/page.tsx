"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { WorkerResumo } from "@/lib/types";
import { lerPublico } from "@/lib/api";
import { CATEGORIAS, nomeCategoria } from "@/lib/categorias";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import Nota from "@/components/nota";

const FILTROS = Object.values(CATEGORIAS).flatMap(c => c.subcategorias);

export default function BuscarTrabalhadoresPage() {
  const [texto, setTexto] = useState("");
  const [filtro, setFiltro] = useState({ busca: "", subcategoria: "" });
  const [trabalhadores, setTrabalhadores] = useState<WorkerResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    lerPublico<WorkerResumo[]>("/api/workers?" + new URLSearchParams(filtro), { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setTrabalhadores(data); })
      .catch(err => { if (!controller.signal.aborted) setErro(err.message); })
      .finally(() => { if (!controller.signal.aborted) setCarregando(false); });
    return () => controller.abort();
  }, [filtro]);

  function buscar(busca: string, subcategoria: string) {
    setErro(null);
    setCarregando(true);
    setFiltro({ busca: busca.trim(), subcategoria });
  }

  function limpar() {
    setTexto("");
    buscar("", "");
  }

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-bold text-petroleo">Qual serviço você precisa?</h1>
        <p className="mt-2 text-zinc-700">Encontre profissionais em Morro Agudo e veja como falar com eles.</p>

        <form className="mt-5 grid gap-2" onSubmit={e => { e.preventDefault(); buscar(texto, filtro.subcategoria); }}>
          <label htmlFor="busca" className="font-semibold">Nome do profissional ou serviço</label>
          <input id="busca" type="search" value={texto} onChange={e => setTexto(e.target.value)}
            placeholder="Ex.: Troca de torneira" className="min-h-12 rounded-xl border bg-white px-4" />
          <button className="acao">Buscar</button>
        </form>
        <div role="group" aria-label="Filtrar por tipo de serviço" className="mt-6 flex flex-wrap gap-3">
          {FILTROS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => buscar(texto, filtro.subcategoria === f.value ? "" : f.value)}
              aria-pressed={filtro.subcategoria === f.value}
              className={`min-h-12 rounded-full border-2 px-5 font-semibold ${
                filtro.subcategoria === f.value
                  ? "border-petroleo bg-petroleo text-white"
                  : "border-zinc-300 bg-white text-zinc-800 hover:border-petroleo"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {erro && (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-800">
            {erro} <button className="acao" onClick={() => buscar(filtro.busca, filtro.subcategoria)}>Tentar novamente</button>
          </p>
        )}
        {carregando && <p className="mt-6 text-zinc-700">Carregando...</p>}

        <ul className="mt-6 flex flex-col gap-4">
          {!carregando && !erro && trabalhadores.map((t) => (
            <li key={t.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-center gap-4">
                <Avatar nome={t.nome} />
                <div>
                  <h2 className="text-xl font-bold">{t.nome}</h2>
                  <p className="text-zinc-700">{t.servicos.map(s => s.titulo).join(" · ") || t.categorias.map(nomeCategoria).join(" · ")}</p>
                </div>
              </div>

              <p className="mt-3">
                <Nota nota={t.nota_media} total={t.total_avaliacoes} />
              </p>
              {t.bio && <p className="mt-2 line-clamp-2 text-zinc-700">{t.bio}</p>}

              <Link
                href={`/trabalhadores/${t.id}`}
                className="mt-4 flex min-h-12 items-center justify-center rounded-full bg-ambar text-lg font-bold text-zinc-900 hover:bg-ambar-escuro"
              >
                Ver perfil<span className="sr-only"> de {t.nome}</span>
              </Link>
            </li>
          ))}
        </ul>

        {!carregando && !erro && trabalhadores.length === 0 && (
          <p className="mt-6 rounded-xl bg-white p-5 text-zinc-700">
            Nenhum profissional encontrado para {[
              filtro.busca, FILTROS.find(f => f.value === filtro.subcategoria)?.label
            ].filter(Boolean).join(" · ") || "todos os serviços"}.
            <button className="acao mt-3 block" onClick={limpar}>Ver todos os profissionais</button>
          </p>
        )}
      </main>
    </>
  );
}
