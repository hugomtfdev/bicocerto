"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import type { ContatoSalvo, ContatosSalvos, TipoContato } from "@/lib/types";

const campos = [
  { tipo: "whatsapp", rotulo: "WhatsApp", input: "tel", exemplo: "(16) 99999-9999" },
  { tipo: "instagram", rotulo: "Instagram", input: "url", exemplo: "https://www.instagram.com/seu.perfil/" },
  { tipo: "facebook", rotulo: "Facebook", input: "url", exemplo: "https://www.facebook.com/seu.perfil" },
] as const;

type Acao = "salvar" | "esconder" | "mostrar";

export default function ContatosPerfil({ iniciais }: { iniciais: ContatosSalvos & { telefone: string } }) {
  const [salvos, setSalvos] = useState<ContatosSalvos>(iniciais);
  const [alteracoes, setAlteracoes] = useState<Partial<Record<TipoContato, string>>>({});
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [acao, setAcao] = useState<Acao | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (acao && !dialogo.current?.open) dialogo.current?.showModal();
  }, [acao]);

  const sugestao = salvos.contato_whatsapp == null ? iniciais.telefone : "";
  const guardados = campos.filter(({ tipo }) => salvos[`contato_${tipo}`]?.valor);
  const escondidos = !guardados.some(({ tipo }) => salvos[`contato_${tipo}`]?.publico);

  function valorNoFormulario(tipo: TipoContato) {
    return alteracoes[tipo] ?? salvos[`contato_${tipo}`]?.valor ?? (tipo === "whatsapp" ? sugestao : "");
  }

  const temPreenchidos = campos.some(({ tipo }) => valorNoFormulario(tipo).trim());
  const podeSalvar = Boolean(sugestao) || campos.some(({ tipo }) => valorNoFormulario(tipo).trim() !== (salvos[`contato_${tipo}`]?.valor ?? ""));
  const confirmacao = acao === "esconder"
    ? { titulo: "Esconder seus contatos?", texto: "Seus contatos vão sumir do perfil, mas ficarão salvos.", botao: "Esconder contatos" }
    : acao === "salvar" && !temPreenchidos
      ? { titulo: "Salvar sem contatos?", texto: "Seu perfil ficará sem contatos. Os campos que você apagou ficarão vazios.", botao: "Salvar sem contatos" }
      : { titulo: "Mostrar seus contatos?", texto: "Quem visitar seu perfil poderá ver seus contatos.", botao: "Mostrar contatos" };

  function alterar(tipo: TipoContato, valor: string) {
    setAlteracoes((anteriores) => ({ ...anteriores, [tipo]: valor }));
    setErros((anteriores) => ({ ...anteriores, [tipo]: "" }));
    setErro("");
    setMensagem("");
  }

  function pedirParaSalvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!salvando && podeSalvar) setAcao("salvar");
  }

  async function confirmar() {
    if (!acao || salvando) return;
    dialogo.current?.close();
    const editando = acao === "salvar";
    const contatos: Partial<Record<TipoContato, ContatoSalvo>> = {};
    const canais = editando ? campos : guardados;
    for (const { tipo } of canais) {
      const valor = editando ? valorNoFormulario(tipo).trim() || null : salvos[`contato_${tipo}`]?.valor ?? null;
      contatos[tipo] = { valor, publico: valor !== null && acao !== "esconder" };
    }

    const revisao_contatos = Object.fromEntries(campos.map(({ tipo }) => [tipo, salvos[`contato_${tipo}`] ?? null]));
    setSalvando(true);
    setErros({});
    setErro("");
    setMensagem("");
    try {
      const resposta = await apiFetch<ContatosSalvos>("/api/workers/me", {
        method: "PUT",
        body: JSON.stringify({ contatos, revisao_contatos }),
      });
      if (canais.some(({ tipo }) => !resposta[`contato_${tipo}`])) {
        throw new Error("A API ainda não está pronta para salvar contatos.");
      }
      setSalvos(resposta);
      if (editando) setAlteracoes({});
      setMensagem(acao === "esconder" ? "Contatos escondidos." : editando && !temPreenchidos ? "Contatos removidos." : "Seus contatos estão visíveis no perfil.");
    } catch (falha) {
      if (falha instanceof ApiError && falha.fields) setErros(falha.fields);
      setErro(falha instanceof Error ? falha.message : "Não foi possível salvar os contatos. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section aria-labelledby="titulo-contatos" className="rounded-2xl border-2 border-zinc-200 bg-white p-6 shadow-sm">
      <h2 id="titulo-contatos" className="text-xl font-bold text-floresta">Contatos</h2>
      <p className="mt-1 text-zinc-600">Preencha os contatos que quer mostrar no seu perfil.</p>

      <form onSubmit={pedirParaSalvar} className="mt-4 space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          {campos.map(({ tipo, rotulo, input, exemplo }) => {
            const id = `contato-${tipo}`;
            const erroCampo = erros[tipo];
            const mostrarSugestao = tipo === "whatsapp" && sugestao && alteracoes.whatsapp === undefined;
            return (
              <div key={tipo}>
                <label htmlFor={id} className="mb-1 block font-semibold text-zinc-900">{rotulo}</label>
                <input
                  id={id}
                  type={input}
                  value={valorNoFormulario(tipo)}
                  placeholder={exemplo}
                  maxLength={input === "tel" ? 30 : 300}
                  disabled={salvando}
                  onChange={(evento) => alterar(tipo, evento.target.value)}
                  aria-invalid={erroCampo ? true : undefined}
                  aria-describedby={erroCampo || mostrarSugestao ? `${id}-ajuda` : undefined}
                  className="w-full min-w-0 rounded-xl border-2 border-zinc-300 px-4 py-2"
                />
                {erroCampo ? (
                  <p id={`${id}-ajuda`} className="mt-1 text-sm text-red-800">{erroCampo}</p>
                ) : mostrarSugestao && (
                  <p id={`${id}-ajuda`} className="mt-1 text-sm text-zinc-600">Este é o número do cadastro. Você pode trocar.</p>
                )}
              </div>
            );
          })}
        </div>

        {erro && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{erro}</p>}
        {mensagem && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-emerald-900">{mensagem}</p>}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="submit" disabled={salvando || !podeSalvar} className="acao disabled:opacity-50">
            {salvando ? "Salvando…" : "Salvar contatos"}
          </button>
          <label className="flex min-h-10 items-center gap-2 font-semibold text-zinc-800">
            <input type="checkbox" checked={escondidos} disabled={salvando || guardados.length === 0}
              onChange={(evento) => setAcao(evento.target.checked ? "esconder" : "mostrar")}
              className="h-5 w-5 shrink-0 accent-floresta" />
            Esconder contatos
          </label>
        </div>
      </form>

      <dialog ref={dialogo} onClose={() => setAcao(null)} aria-labelledby="confirmacao-contatos-titulo" aria-describedby="confirmacao-contatos-texto"
        className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-2xl bg-white p-6 text-zinc-900 shadow-xl backdrop:bg-black/50">
        <h3 id="confirmacao-contatos-titulo" className="text-xl font-bold text-floresta">{confirmacao.titulo}</h3>
        <p id="confirmacao-contatos-texto" className="mt-2 text-zinc-700">{confirmacao.texto}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => dialogo.current?.close()} className="min-h-12 rounded-xl border-2 border-zinc-300 px-4 font-semibold">Cancelar</button>
          <button type="button" onClick={confirmar} className="acao">{confirmacao.botao}</button>
        </div>
      </dialog>
    </section>
  );
}
