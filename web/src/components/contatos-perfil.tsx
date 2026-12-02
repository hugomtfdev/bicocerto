"use client";

import { useState, type FormEvent } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import type { ContatoSalvo, ContatosSalvos, TipoContato } from "@/lib/types";

const campos = [
  { tipo: "whatsapp", rotulo: "WhatsApp", input: "tel", exemplo: "(16) 99999-9999" },
  { tipo: "instagram", rotulo: "Instagram", input: "url", exemplo: "https://www.instagram.com/seu.perfil/" },
  { tipo: "facebook", rotulo: "Facebook", input: "url", exemplo: "https://www.facebook.com/seu.perfil" },
] as const;

export default function ContatosPerfil({ iniciais }: { iniciais: ContatosSalvos & { telefone: string } }) {
  const [salvos, setSalvos] = useState<ContatosSalvos>(iniciais);
  const [alteracoes, setAlteracoes] = useState<Partial<Record<TipoContato, ContatoSalvo>>>({});
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");

  function alterar(tipo: TipoContato, contato: ContatoSalvo) {
    setAlteracoes((anteriores) => ({ ...anteriores, [tipo]: contato }));
    setErros((anteriores) => ({ ...anteriores, [tipo]: "" }));
    setErro("");
    setMensagem("");
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const tiposAlterados = campos.filter(({ tipo }) => alteracoes[tipo]);
    if (salvando || tiposAlterados.length === 0) return;

    setSalvando(true);
    setErros({});
    setErro("");
    setMensagem("");
    try {
      const resposta = await apiFetch<ContatosSalvos>("/api/workers/me", {
        method: "PUT",
        body: JSON.stringify({ contatos: alteracoes }),
      });
      if (tiposAlterados.some(({ tipo }) => !resposta[`contato_${tipo}`])) {
        throw new Error("A API ainda não está pronta para salvar contatos.");
      }
      setSalvos(resposta);
      setAlteracoes({});
      setMensagem("Contatos salvos.");
    } catch (falha) {
      if (falha instanceof ApiError && falha.fields) setErros(falha.fields);
      setErro(falha instanceof Error ? falha.message : "Não foi possível salvar os contatos. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section aria-labelledby="titulo-contatos" className="mt-6 border-t border-zinc-200 pt-6">
      <h2 id="titulo-contatos" className="text-xl font-bold text-floresta">Contatos</h2>
      <p className="mt-1 text-zinc-600">Só os contatos marcados aparecem no seu perfil público.</p>

      <form onSubmit={salvar} className="mt-4 space-y-4">
        {campos.map(({ tipo, rotulo, input, exemplo }) => {
          const salvo = salvos[`contato_${tipo}`];
          const sugestao = tipo === "whatsapp" && !salvo && !alteracoes.whatsapp ? iniciais.telefone : "";
          const contato = alteracoes[tipo] ?? salvo ?? { valor: sugestao, publico: false };
          const id = `contato-${tipo}`;
          const erroCampo = erros[tipo];
          return (
            <div key={tipo}>
              <label htmlFor={id} className="mb-1 block font-semibold text-zinc-900">{rotulo}</label>
              <input
                id={id}
                type={input}
                value={contato.valor ?? ""}
                placeholder={exemplo}
                maxLength={input === "tel" ? 30 : 300}
                disabled={salvando}
                onChange={(evento) => alterar(tipo, { valor: evento.target.value, publico: false })}
                aria-invalid={erroCampo ? true : undefined}
                aria-describedby={erroCampo || sugestao ? `${id}-ajuda` : undefined}
                className="w-full min-w-0 rounded-xl border-2 border-zinc-300 px-4 py-2"
              />
              {erroCampo ? (
                <p id={`${id}-ajuda`} className="mt-1 text-sm text-red-800">{erroCampo}</p>
              ) : sugestao && (
                <p id={`${id}-ajuda`} className="mt-1 text-sm text-zinc-600">Sugerido a partir do cadastro. Confira o número antes de publicar.</p>
              )}
              <label className="mt-1 flex min-h-10 items-center gap-2 text-zinc-800">
                <input
                  type="checkbox"
                  checked={contato.publico}
                  disabled={salvando || !contato.valor?.trim()}
                  onChange={(evento) => alterar(tipo, { ...contato, publico: evento.target.checked })}
                  className="h-5 w-5 shrink-0 accent-floresta"
                />
                Mostrar {rotulo} no perfil público
              </label>
            </div>
          );
        })}

        {erro && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{erro}</p>}
        {mensagem && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-emerald-900">{mensagem}</p>}
        <button
          type="submit"
          disabled={salvando || Object.keys(alteracoes).length === 0}
          className="min-h-12 rounded-xl bg-floresta px-6 py-3 font-bold text-white hover:bg-bosque disabled:opacity-50"
        >
          {salvando ? "Salvando…" : "Salvar contatos"}
        </button>
      </form>
    </section>
  );
}
