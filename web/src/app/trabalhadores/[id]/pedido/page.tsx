"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/navbar";
import Avatar from "@/components/avatar";
import { apiFetch } from "@/lib/api";
import { CATEGORIAS, areasDoTrabalhador, nomeCategoria, nomeSubcategoria } from "@/lib/categorias";
import { useExigirLogin } from "@/lib/use-exigir-login";
import type { ServiceCategory, WorkerProfile } from "@/lib/types";

// RF02 — Solicitação de Atendimento (proposta direta para um trabalhador).
// O contratante pode escolher um serviço específico do cardápio do trabalhador
// (servico_id) ou descrever outro serviço dentro das categorias que ele atende.

export default function EnviarPedidoPage() {
  useExigirLogin();

  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [perfil, setPerfil] = useState<WorkerProfile | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // "" significa "Outro serviço (escolher categoria manualmente)".
  const [servicoId, setServicoId] = useState<string>("");
  const [categoria, setCategoria] = useState<ServiceCategory>("manutencao_residencial");
  const [subcategoria, setSubcategoria] = useState<string>("eletrica");
  const [descricao, setDescricao] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    apiFetch<WorkerProfile>(`/api/workers/${id}`)
      .then((dados) => {
        setPerfil(dados);
        // Se o trabalhador já tem serviços no cardápio, pré-seleciona o primeiro.
        if (dados.servicos.length > 0) {
          setServicoId(dados.servicos[0].id);
        }
        // Inicializa a categoria manual com a primeira categoria que ele atende.
        if (dados.categorias.length > 0) {
          const primeiraCat = dados.categorias[0];
          setCategoria(primeiraCat);
          setSubcategoria(areasDaCategoria(dados, primeiraCat)[0].value);
        }
      })
      .catch((err) =>
        setErro(err instanceof Error ? err.message : "Não foi possível carregar o trabalhador.")
      )
      .finally(() => setCarregando(false));
  }, [id]);

  // Áreas que o trabalhador atende dentro da categoria (perfil antigo: todas da categoria).
  function areasDaCategoria(dados: WorkerProfile, cat: ServiceCategory) {
    const atendidas = areasDoTrabalhador(dados);
    const daCategoria = CATEGORIAS[cat].subcategorias.filter((s) => atendidas.includes(s.value));
    return daCategoria.length > 0 ? daCategoria : CATEGORIAS[cat].subcategorias;
  }

  function trocarCategoria(novaCat: ServiceCategory) {
    setCategoria(novaCat);
    if (perfil) setSubcategoria(areasDaCategoria(perfil, novaCat)[0].value);
  }

  async function enviarPedido(e: FormEvent) {
    e.preventDefault();
    setErro(null);

    if (descricao.trim().length < 10) {
      setErro("Conte um pouco mais sobre o que você precisa (pelo menos 10 letras).");
      return;
    }

    setEnviando(true);
    try {
      await apiFetch("/api/service-requests", {
        method: "POST",
        body: JSON.stringify(
          servicoId
            ? {
                trabalhador_id: id,
                servico_id: servicoId,
                descricao: descricao.trim(),
              }
            : {
                trabalhador_id: id,
                categoria,
                subcategoria,
                descricao: descricao.trim(),
              }
        ),
      });

      router.push("/minhas-solicitacoes");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao enviar pedido.");
      setEnviando(false);
    }
  }

  const primeiroNome = perfil ? perfil.nome.split(" ")[0] : "";

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto w-full max-w-2xl px-6 py-10">
        <Link href={`/trabalhadores/${id}`} className="font-semibold text-petroleo underline">
          ← Voltar para o perfil
        </Link>

        {carregando && <p className="mt-6 text-zinc-700">Carregando...</p>}

        {!carregando && !perfil && erro && (
          <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 font-semibold text-red-800">
            {erro}
          </p>
        )}

        {perfil && (
          <div className="mt-6 space-y-6">
            {/* Resumo de para quem o pedido está indo */}
            <section className="flex items-center gap-4 rounded-2xl border-2 border-zinc-200 bg-white p-5 shadow-sm">
              <Avatar nome={perfil.nome} />
              <div>
                <p className="text-sm font-medium text-zinc-600">Novo pedido para</p>
                <h1 className="text-2xl font-bold text-petroleo">{perfil.nome}</h1>
                <p className="text-zinc-600">
                  {areasDoTrabalhador(perfil).map(nomeSubcategoria).join(" · ") || perfil.categorias.map(nomeCategoria).join(" · ")}
                </p>
              </div>
            </section>

            <form
              onSubmit={enviarPedido}
              className="space-y-6 rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm"
            >
              {/* Se o trabalhador cadastrou serviços no cardápio, deixa escolher um deles */}
              {perfil.servicos.length > 0 && (
                <fieldset className="space-y-3">
                  <legend className="text-xl font-bold text-petroleo">
                    1. Qual serviço você precisa?
                  </legend>

                  {perfil.servicos.map((s) => {
                    const selecionado = servicoId === s.id;
                    return (
                      <label
                        key={s.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${
                          selecionado
                            ? "border-petroleo bg-petroleo/5"
                            : "border-zinc-300 bg-white hover:border-zinc-400"
                        }`}
                      >
                        <input
                          type="radio"
                          name="servico"
                          checked={selecionado}
                          onChange={() => setServicoId(s.id)}
                          className="mt-1.5 h-5 w-5 accent-petroleo"
                        />
                        <div>
                          <span className="block font-bold text-zinc-900">{s.titulo}</span>
                          <span className="text-sm text-zinc-600">
                            {nomeCategoria(s.categoria)} • {nomeSubcategoria(s.subcategoria)}
                          </span>
                          {s.descricao && <p className="mt-1 text-zinc-700">{s.descricao}</p>}
                        </div>
                      </label>
                    );
                  })}

                  <label
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition ${
                      servicoId === ""
                        ? "border-petroleo bg-petroleo/5"
                        : "border-zinc-300 bg-white hover:border-zinc-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name="servico"
                      checked={servicoId === ""}
                      onChange={() => setServicoId("")}
                      className="h-5 w-5 accent-petroleo"
                    />
                    <span className="font-semibold text-zinc-900">
                      Outro serviço (escolher categoria)
                    </span>
                  </label>
                </fieldset>
              )}

              {/* Seleção manual de categoria e subcategoria quando não escolheu item do cardápio */}
              {servicoId === "" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="categoria" className="mb-1 block font-semibold text-zinc-900">
                      Categoria
                    </label>
                    <select
                      id="categoria"
                      value={categoria}
                      onChange={(e) => trocarCategoria(e.target.value as ServiceCategory)}
                      className="min-h-12 w-full rounded-xl border-2 border-zinc-300 bg-white px-3"
                    >
                      {perfil.categorias.map((cat) => (
                        <option key={cat} value={cat}>
                          {nomeCategoria(cat)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="subcategoria"
                      className="mb-1 block font-semibold text-zinc-900"
                    >
                      Tipo de serviço
                    </label>
                    <select
                      id="subcategoria"
                      value={subcategoria}
                      onChange={(e) => setSubcategoria(e.target.value)}
                      className="min-h-12 w-full rounded-xl border-2 border-zinc-300 bg-white px-3"
                    >
                      {areasDaCategoria(perfil, categoria).map((sub) => (
                        <option key={sub.value} value={sub.value}>
                          {sub.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="descricao" className="mb-1 block text-xl font-bold text-petroleo">
                  {perfil.servicos.length > 0
                    ? "2. Explique o que precisa ser feito"
                    : "Explique o que precisa ser feito"}
                </label>
                <p className="mb-2 text-zinc-600">
                  Conte qual é o problema, seu bairro e qual horário fica melhor para você.
                </p>
                <textarea
                  id="descricao"
                  rows={4}
                  required
                  minLength={10}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex.: Preciso trocar a resistência do chuveiro aqui no Centro. Posso receber na parte da tarde."
                  className="w-full rounded-xl border-2 border-zinc-300 px-4 py-3"
                />
              </div>

              {erro && (
                <p role="alert" className="rounded-xl bg-red-50 p-3 font-semibold text-red-800">
                  {erro}
                </p>
              )}

              <button
                type="submit"
                disabled={enviando}
                className="flex min-h-14 w-full items-center justify-center rounded-full bg-ambar px-6 text-xl font-bold text-zinc-900 hover:bg-ambar-escuro disabled:opacity-50"
              >
                {enviando ? "Enviando pedido..." : `Enviar pedido para ${primeiroNome}`}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

