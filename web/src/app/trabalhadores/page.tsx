"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ServiceCategory, WorkerResumo } from "@/lib/types";
import { apiFetch } from "@/lib/api";
import { CATEGORIAS, nomeCategoria } from "@/lib/categorias";
import { useExigirLogin } from "@/lib/use-exigir-login";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import Nota from "@/components/nota";
import Icone, { type NomeIcone } from "@/components/icone";

// "" = todos. Os outros valores são as categorias do banco.
type Filtro = "" | ServiceCategory;

const FILTROS: { valor: Filtro; label: string; icone: NomeIcone }[] = [
  { valor: "", label: "Todos", icone: "users" },
  { valor: "manutencao_residencial", label: CATEGORIAS.manutencao_residencial.label, icone: "wrench" },
  { valor: "servicos_domesticos", label: CATEGORIAS.servicos_domesticos.label, icone: "spray-can" },
];

export default function BuscarTrabalhadoresPage() {
  useExigirLogin();

  const [filtro, setFiltro] = useState<Filtro>("");
  const [trabalhadores, setTrabalhadores] = useState<WorkerResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  async function carregar(categoria: Filtro) {
    setCarregando(true);
    setErro(null);
    try {
      const url = categoria ? `/api/workers?categoria=${categoria}` : "/api/workers";
      const data = await apiFetch<WorkerResumo[]>(url);
      setTrabalhadores(data);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível carregar os trabalhadores.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    // Busca a lista ao abrir a tela (mesmo padrão do painel do trabalhador).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar("");
  }, []);

  function escolherFiltro(novo: Filtro) {
    setFiltro(novo);
    carregar(novo);
  }

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-bold text-petroleo">Quem você precisa hoje?</h1>
        <p className="mt-2 text-secundario">Escolha um trabalhador, veja o que ele faz e envie seu pedido.</p>

        <div role="group" aria-label="Filtrar por tipo de serviço" className="mt-6 flex flex-wrap gap-3">
          {FILTROS.map((f) => (
            <button
              key={f.valor}
              type="button"
              onClick={() => escolherFiltro(f.valor)}
              aria-pressed={filtro === f.valor}
              className={`min-h-12 rounded-pill border-2 px-5 font-semibold ${
                filtro === f.valor
                  ? "border-petroleo bg-petroleo text-white"
                  : "border-secundario bg-white text-foreground hover:border-petroleo"
              }`}
            >
              <Icone nome={f.icone} /> {f.label}
            </button>
          ))}
        </div>

        {erro && (
          <p role="alert" className="mt-6 rounded-xl bg-creme border-l-4 border-status-recusado px-4 py-3 font-semibold text-foreground">
            {erro}
          </p>
        )}
        {carregando && <p className="mt-6 text-secundario">Carregando...</p>}

        <ul className="mt-6 flex flex-col gap-4">
          {trabalhadores.map((t) => (
            <li key={t.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-center gap-4">
                <Avatar nome={t.nome} />
                <div>
                  <h2 className="text-xl font-bold">{t.nome}</h2>
                  <p className="text-secundario">{t.categorias.map(nomeCategoria).join(" · ")}</p>
                </div>
              </div>

              <p className="mt-3">
                <Nota nota={t.nota_media} total={t.total_avaliacoes} />
              </p>
              {t.bio && <p className="mt-2 line-clamp-2 text-secundario">{t.bio}</p>}

              <Link
                href={`/trabalhadores/${t.id}`}
                className="mt-4 flex min-h-12 items-center justify-center rounded-pill bg-ambar text-lg font-bold text-foreground hover:bg-ambar-escuro"
              >
                Ver perfil de {t.nome.split(" ")[0]}
              </Link>
            </li>
          ))}
        </ul>

        {!carregando && !erro && trabalhadores.length === 0 && (
          <p className="mt-6 rounded-xl bg-white p-5 text-secundario">
            Nenhum trabalhador encontrado nesse tipo de serviço ainda.
          </p>
        )}
      </main>
    </>
  );
}
