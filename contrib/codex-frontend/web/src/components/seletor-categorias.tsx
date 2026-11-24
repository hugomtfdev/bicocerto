"use client";

import { OPCOES_CATEGORIAS } from "@/lib/categorias";
import type { ServiceCategory } from "@/lib/types";

type Props = {
  value: readonly ServiceCategory[];
  onToggle: (category: ServiceCategory) => void;
  disabled?: boolean;
};

// Controlado pela tela: não cria estado, rascunho nem efeito de sincronização.
export default function SeletorCategorias({ value, onToggle, disabled = false }: Props) {
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="mb-2 font-semibold text-zinc-900">Categorias que você atende</legend>
      {OPCOES_CATEGORIAS.map(category => {
        const selected = value.includes(category.value);
        return (
          <label key={category.value} className={"flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition " +
            (selected ? "border-petroleo bg-petroleo/5" : "border-zinc-300 bg-white hover:border-zinc-400")}>
            <input type="checkbox" checked={selected} onChange={() => onToggle(category.value)} className="h-5 w-5 accent-petroleo" />
            <span>
              <span className="block font-semibold text-zinc-900">{category.label}</span>
              <span className="text-sm text-zinc-600">{category.exemplos}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
