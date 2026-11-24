"use client";

import { useState } from "react";
import Link from "next/link";
import type { ServiceCategory, WorkerResumo } from "@/lib/types";
import { useApiResource } from "@/lib/use-api-resource";
import { OPCOES_CATEGORIAS, nomeCategoria } from "@/lib/categorias";
import ExigirLogin from "@/components/exigir-login";
import ResourceFeedback from "@/components/resource-feedback";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import Nota from "@/components/nota";

// "" = todos. Os outros valores são as categorias do banco.
type Filtro = "" | ServiceCategory;

const FILTROS: { valor: Filtro; label: string; icone: string }[] = [
  { valor: "", label: "Todos", icone: "👥" },
  ...OPCOES_CATEGORIAS.map(category => ({ valor: category.value, label: category.label, icone: category.icone })),
];

export default function BuscarTrabalhadoresPage() {
  return <ExigirLogin><BuscarTrabalhadores /></ExigirLogin>;
}

function BuscarTrabalhadores() {

  const [filtro, setFiltro] = useState<Filtro>("");
  const { data, loading: carregando, error: erro, retry } = useApiResource<WorkerResumo[]>(
    filtro ? `/api/workers?categoria=${filtro}` : "/api/workers",
    "Não foi possível carregar os trabalhadores.",
  );
  const trabalhadores = data ?? [];

  return (
    <>
      <Navbar />
      <main id="conteudo-principal" tabIndex={-1} className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-bold text-petroleo">Quem você precisa hoje?</h1>
        <p className="mt-2 text-zinc-700">Escolha um trabalhador, veja o que ele faz e envie seu pedido.</p>

        <div role="group" aria-label="Filtrar por tipo de serviço" className="mt-6 flex flex-wrap gap-3">
          {FILTROS.map((f) => (
            <button
              key={f.valor}
              type="button"
              onClick={() => setFiltro(f.valor)}
              aria-pressed={filtro === f.valor}
              className={`min-h-12 rounded-full border-2 px-5 font-semibold ${
                filtro === f.valor
                  ? "border-petroleo bg-petroleo text-white"
                  : "border-zinc-300 bg-white text-zinc-800 hover:border-petroleo"
              }`}
            >
              <span aria-hidden="true">{f.icone}</span> {f.label}
            </button>
          ))}
        </div>

        <ResourceFeedback loading={carregando} error={erro} errorId="erro-busca" onRetry={retry} />

        <ul className="mt-6 flex flex-col gap-4">
          {trabalhadores.map((t) => (
            <li key={t.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-center gap-4">
                <Avatar nome={t.nome} />
                <div>
                  <h2 className="text-xl font-bold">{t.nome}</h2>
                  <p className="text-zinc-700">{t.categorias.map(nomeCategoria).join(" · ")}</p>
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
                Ver perfil de {t.nome.split(" ")[0]}
              </Link>
            </li>
          ))}
        </ul>

        {!carregando && !erro && trabalhadores.length === 0 && (
          <p className="mt-6 rounded-xl bg-white p-5 text-zinc-700">
            Nenhum trabalhador encontrado nesse tipo de serviço ainda.
          </p>
        )}
      </main>
    </>
  );
}
