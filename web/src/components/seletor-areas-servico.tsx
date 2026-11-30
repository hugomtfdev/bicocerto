"use client";

import { CATEGORIAS, IDS_CATEGORIAS, nomeSubcategoria } from "@/lib/categorias";
import type { ServiceCategory } from "@/lib/types";

interface Props {
  categorias: ServiceCategory[];
  subcategorias: string[];
  onChange: (categorias: ServiceCategory[], subcategorias: string[]) => void;
  erroCategorias?: string;
  erroSubcategorias?: string;
  desabilitado?: boolean;
}

// Passo 1: tipo de trabalho (cartões grandes). Passo 2: áreas de serviço de cada
// tipo marcado. Desmarcar um tipo limpa as áreas dele.
export default function SeletorAreasServico({
  categorias, subcategorias, onChange, erroCategorias, erroSubcategorias, desabilitado,
}: Props) {
  function alternarCategoria(categoria: ServiceCategory) {
    if (categorias.includes(categoria)) {
      const areasDaCategoria = CATEGORIAS[categoria].subcategorias.map((s) => s.value);
      onChange(categorias.filter((c) => c !== categoria), subcategorias.filter((s) => !areasDaCategoria.includes(s)));
    } else {
      onChange([...categorias, categoria], subcategorias);
    }
  }

  function alternarArea(area: string) {
    onChange(categorias, subcategorias.includes(area) ? subcategorias.filter((s) => s !== area) : [...subcategorias, area]);
  }

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2" disabled={desabilitado}>
        <legend className="mb-1 text-lg font-bold text-petroleo">1. Qual tipo de trabalho você faz?</legend>
        <p className="text-sm text-zinc-600">Toque para marcar. Você pode marcar os dois.</p>
        {IDS_CATEGORIAS.map((id) => {
          const marcada = categorias.includes(id);
          return (
            <label
              key={id}
              className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition ${
                marcada ? "border-petroleo bg-petroleo/5" : erroCategorias ? "border-red-600 bg-white" : "border-zinc-300 bg-white hover:border-zinc-400"
              }`}
            >
              <input type="checkbox" checked={marcada} onChange={() => alternarCategoria(id)} className="h-6 w-6 shrink-0 accent-petroleo" />
              <span aria-hidden="true" className="text-3xl">{CATEGORIAS[id].icone}</span>
              <span>
                <span className="block font-semibold text-zinc-900">{CATEGORIAS[id].label}</span>
                <span className="text-sm text-zinc-600">{CATEGORIAS[id].descricao}</span>
              </span>
            </label>
          );
        })}
        {erroCategorias && <p role="alert" className="text-sm font-medium text-red-700">{erroCategorias}</p>}
      </fieldset>

      {categorias.length > 0 && (
        <fieldset className="flex flex-col gap-4" disabled={desabilitado}>
          <legend className="mb-1 text-lg font-bold text-petroleo">2. O que você faz?</legend>
          {IDS_CATEGORIAS.filter((id) => categorias.includes(id)).map((id) => (
            <div key={id} role="group" aria-label={`Áreas de ${CATEGORIAS[id].label}`} className="flex flex-col gap-2">
              <p className="font-semibold text-zinc-800">
                <span aria-hidden="true">{CATEGORIAS[id].icone}</span> {CATEGORIAS[id].label}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {CATEGORIAS[id].subcategorias.map((area) => {
                  const marcada = subcategorias.includes(area.value);
                  return (
                    <label
                      key={area.value}
                      className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition ${
                        marcada ? "border-petroleo bg-petroleo/5" : "border-zinc-300 bg-white hover:border-zinc-400"
                      }`}
                    >
                      <input type="checkbox" checked={marcada} onChange={() => alternarArea(area.value)} className="h-5 w-5 shrink-0 accent-petroleo" />
                      <span aria-hidden="true" className="text-2xl">{area.icone}</span>
                      <span>
                        <span className="block font-semibold text-zinc-900">{area.label}</span>
                        <span className="text-sm text-zinc-600">{area.exemplos}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
          {erroSubcategorias && <p role="alert" className="text-sm font-medium text-red-700">{erroSubcategorias}</p>}
          {subcategorias.length > 0 && (
            <p role="status" className="rounded-xl bg-emerald-50 px-4 py-2 font-medium text-emerald-900">
              Você escolheu: {subcategorias.map(nomeSubcategoria).join(" · ")}
            </p>
          )}
        </fieldset>
      )}
    </div>
  );
}
