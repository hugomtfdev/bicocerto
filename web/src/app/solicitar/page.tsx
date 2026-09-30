"use client";

import { useState } from "react";
import type { ServiceCategory } from "@/lib/types";
import { apiFetch } from "@/lib/api";
import Navbar from "@/components/navbar";

const CATEGORIAS: Record<ServiceCategory, { label: string; subcategorias: { value: string; label: string }[] }> = {
  manutencao_residencial: {
    label: "Manutenção residencial",
    subcategorias: [
      { value: "eletrica", label: "Elétrica" },
      { value: "hidraulica", label: "Hidráulica" },
      { value: "pequenos_reparos", label: "Pequenos reparos" },
    ],
  },
  servicos_domesticos: {
    label: "Serviços domésticos",
    subcategorias: [
      { value: "faxina", label: "Faxina" },
      { value: "jardinagem", label: "Jardinagem" },
    ],
  },
} as const;

export default function SolicitarServicoPage() {
  const [categoria, setCategoria] = useState<ServiceCategory>("manutencao_residencial");
  const [subcategoria, setSubcategoria] = useState<string>(
    CATEGORIAS.manutencao_residencial.subcategorias[0].value
  );
  const [descricao, setDescricao] = useState("");
  const [status, setStatus] = useState<"idle" | "enviando" | "enviado" | "erro">("idle");
  const [erro, setErro] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("enviando");
    setErro(null);

    try {
      await apiFetch("/api/service-requests", {
        method: "POST",
        body: JSON.stringify({ categoria, subcategoria, descricao }),
      });
      setStatus("enviado");
      setDescricao("");
    } catch (err) {
      setStatus("erro");
      setErro(err instanceof Error ? err.message : "Erro ao enviar solicitação.");
    }
  }

  return (
    <>
      <Navbar />
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-16">
      <h1 className="text-2xl font-semibold">Solicitar serviço</h1>
      <p className="mt-1 text-sm text-zinc-600">RF02 — descreva o que você precisa.</p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          Categoria
          <select
            className="rounded-lg border border-zinc-300 px-4 py-2"
            value={categoria}
            onChange={(e) => {
              const novaCategoria = e.target.value as ServiceCategory;
              setCategoria(novaCategoria);
              setSubcategoria(CATEGORIAS[novaCategoria].subcategorias[0].value);
            }}
          >
            {Object.entries(CATEGORIAS).map(([value, info]) => (
              <option key={value} value={value}>
                {info.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Tipo de serviço
          <select
            className="rounded-lg border border-zinc-300 px-4 py-2"
            value={subcategoria}
            onChange={(e) => setSubcategoria(e.target.value)}
          >
            {CATEGORIAS[categoria].subcategorias.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Descreva a demanda
          <textarea
            className="min-h-28 rounded-lg border border-zinc-300 px-4 py-2"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            minLength={10}
            required
          />
        </label>

        {erro && <p className="text-sm text-red-600">{erro}</p>}
        {status === "enviado" && (
          <p className="text-sm text-green-700">Solicitação enviada com sucesso!</p>
        )}

        <button
          type="submit"
          disabled={status === "enviando"}
          className="mt-2 rounded-full bg-zinc-900 py-3 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          {status === "enviando" ? "Enviando..." : "Enviar solicitação"}
        </button>
      </form>
      </main>
    </>
  );
}
