"use client";

import { FORM_LIMITS, NETWORK_POLICY } from "@/lib/policies";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Navbar from "@/components/navbar";
import { createLatestRequest, startSerialPolling } from "@/lib/async-requests";
import { useAuthenticatedSession } from "@/components/session-provider";
import { useNetworkStatus } from "@/lib/use-network-status";
import { useSessionDraft } from "@/lib/use-session-draft";
import { isChatDraft } from "@/lib/form-drafts";
import { isOnline, subscribeNetworkChanges, isRecoverableReadError } from "@/lib/network";
import FormError from "@/components/form-error";
import DraftStatus from "@/components/draft-status";
import { apiFetch } from "@/lib/api";
import ExigirLogin from "@/components/exigir-login";
import { mergeMessages, readCursor } from "@/lib/chat-messages";
import type { Message } from "@/lib/types";

// RF04 — Chat da solicitação
// Usa HTTP polling simples: busca ao abrir e aguarda 3 segundos após cada
// leitura antes de consultar novidades novamente, usando o
// parâmetro ?depois_de=<criado_em da última mensagem lida por GET>.

export default function ChatPedidoPage() {
  return <ExigirLogin><ChatProtegido /></ExigirLogin>;
}

function ChatProtegido() {
  const { id } = useParams<{ id: string }>();
  // Cada conversa possui estado e ciclos próprios, mesmo em navegação sem recarga.
  return <ConversaPedido key={id} id={id} />;
}

function ConversaPedido({ id }: { id: string }) {

  const { userId: meuId, role: meuRole } = useAuthenticatedSession();
  const online = useNetworkStatus();
  const draft = useSessionDraft(meuId, "chat:" + id, "", isChatDraft);
  const [mensagens, setMensagens] = useState<Message[]>([]);
  const texto = draft.value;
  const setTexto = draft.update;
  const [acesso, setAcesso] = useState(false);
  const polling = useRef<ReturnType<typeof startSerialPolling> | null>(null);
  const logRef = useRef<HTMLElement>(null);
  const pertoDoFim = useRef(true);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erroLeitura, setErroLeitura] = useState<string | null>(null);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [envio] = useState(createLatestRequest);
  const envioEmCurso = useRef(false);


  useEffect(() => {
    // Cursor local à sequência de leituras. O POST nunca o avança.
    let ultimaData: string | null = null;

    const runner = startSerialPolling(async (signal) => {
      const url = ultimaData
        ? "/api/service-requests/" + id + "/messages?depois_de=" + encodeURIComponent(ultimaData)
        : "/api/service-requests/" + id + "/messages";
      return apiFetch<Message[]>(url, { signal });
    }, {
      onSuccess: (novas) => {
        ultimaData = readCursor(ultimaData, novas);
        setAcesso(true);
        setMensagens((atuais) => mergeMessages(atuais, novas));
        setErroLeitura(null);
        setCarregando(false);
      },
      onError: (err) => {
        if (!isRecoverableReadError(err)) setAcesso(false);
        setErroLeitura(err instanceof Error ? err.message : "Erro ao atualizar a conversa. Tentando novamente...");
        setCarregando(false);
      },
    }, NETWORK_POLICY.pollIntervalMs, {
      online: isOnline, subscribe: subscribeNetworkChanges, recoverable: isRecoverableReadError, maxDelay: NETWORK_POLICY.pollMaxDelayMs,
      onOffline: () => { setErroLeitura("Sem conexão. As mensagens serão atualizadas ao reconectar."); setCarregando(false); },
    });
    polling.current = runner;
    return () => { runner(); polling.current = null; };
  }, [id]);

  useEffect(() => {
    const log = logRef.current;
    if (log && pertoDoFim.current) log.scrollTop = log.scrollHeight;
  }, [mensagens]);

  useEffect(() => () => envio.cancel(), [envio]);

  async function enviarMensagem(e: FormEvent) {
    e.preventDefault();
    const snapshot = texto;
    const textoEnviado = texto.trim();
    if (envioEmCurso.current || !online || !acesso || textoEnviado.length === 0) return;

    envioEmCurso.current = true;
    setErroEnvio(null);
    setEnviando(true);
    await envio.run((signal) => apiFetch<Message>("/api/service-requests/" + id + "/messages", {
      method: "POST",
      signal,
      body: JSON.stringify({ texto: textoEnviado }),
    }), {
      onSuccess: (criada) => {
        setMensagens((atuais) => mergeMessages(atuais, [criada]));
        // Digitação feita durante o envio pertence ao próximo rascunho.
        draft.clearIfUnchanged(snapshot, "");
      },
      onError: (err) => setErroEnvio(err instanceof Error ? err.message : "Erro ao enviar mensagem."),
      onSettled: () => {
        envioEmCurso.current = false;
        setEnviando(false);
      },
    });
  }

  const linkVoltar = meuRole === "trabalhador" ? "/painel" : "/minhas-solicitacoes";
  const textoVoltar =
    meuRole === "trabalhador" ? "← Voltar para pedidos recebidos" : "← Voltar para meus pedidos";

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main id="conteudo-principal" tabIndex={-1} className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-6">
        <div className="mb-4">
          <Link href={linkVoltar} className="font-semibold text-petroleo underline">
            {textoVoltar}
          </Link>
          <h1 id="titulo-chat" className="mt-2 text-2xl font-bold text-petroleo">Conversa do pedido</h1>
          <p className="text-zinc-600">
            Combine aqui o endereço, o horário e o valor do serviço.
          </p>
        </div>

        {erroLeitura && <div className="mb-4 rounded-xl bg-amber-50 p-4">
          <p role="status">{erroLeitura}</p>
          <button type="button" disabled={!online} onClick={() => polling.current?.retry()} className="mt-2 min-h-12 rounded-xl border-2 border-petroleo px-4 font-bold disabled:opacity-50">Atualizar mensagens</button>
        </div>}
        <FormError id="erro-envio" message={erroEnvio} />
        <p role="status" className="mb-2 text-zinc-600">{carregando ? "Carregando mensagens..." : enviando ? "Enviando mensagem..." : ""}</p>
        {/* Lista de mensagens */}
        <section
          ref={logRef}
          role="log"
          aria-label="Mensagens da conversa"
          aria-live={carregando ? "off" : "polite"}
          aria-relevant="additions"
          aria-atomic="false"
          tabIndex={0}
          onScroll={() => { const log = logRef.current; if (log) pertoDoFim.current = log.scrollHeight - log.scrollTop - log.clientHeight < 80; }}
          className="flex max-h-[60vh] min-h-48 flex-col gap-3 overflow-y-auto rounded-2xl border-2 border-zinc-200 bg-white p-5 shadow-sm"
        >

          {!carregando && !erroLeitura && mensagens.length === 0 && (
            <p className="my-auto text-center text-zinc-600">
              Nenhuma mensagem ainda. Escreva abaixo para começar a conversa!
            </p>
          )}

          {mensagens.map((msg) => {
            const minha = msg.autor_id === meuId;
            const horario = new Date(msg.criado_em).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${minha ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                    minha
                      ? "bg-petroleo text-white"
                      : "border-2 border-zinc-200 bg-creme text-zinc-900"
                  }`}
                >
                  <p className="text-xs font-bold opacity-85">
                    {minha ? "Você" : "Outra pessoa"} • <time dateTime={msg.criado_em} title={new Date(msg.criado_em).toLocaleString("pt-BR")}>{horario}</time>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-lg [overflow-wrap:anywhere]">{msg.texto}</p>
                </div>
              </div>
            );
          })}
        </section>

        <button type="button" className="mt-2 min-h-12 self-end rounded-xl px-3 font-semibold text-petroleo underline" onClick={() => { const log = logRef.current; if (log) { pertoDoFim.current = true; log.scrollTop = log.scrollHeight; log.focus(); } }}>Ir para a última mensagem</button>
        <DraftStatus id="rascunho-chat" saved={draft.saved} available={draft.available} />

        {/* Formulário de envio */}
        <form onSubmit={enviarMensagem} aria-busy={enviando} aria-describedby={erroEnvio ? "rascunho-chat erro-envio" : "rascunho-chat"} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="campo-mensagem" className="sr-only">
            Digite sua mensagem
          </label>
          <input
            id="campo-mensagem"
            type="text"
            maxLength={FORM_LIMITS.messageMax}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Escreva sua mensagem aqui..."
            className="min-h-14 min-w-0 flex-1 campo-formulario bg-white text-lg focus:border-petroleo"
          />
          <button
            type="submit"
            disabled={enviando || !online || !acesso || texto.trim().length === 0}
            className="min-h-14 shrink-0 rounded-xl bg-ambar px-6 font-bold text-zinc-950 hover:bg-ambar-escuro disabled:opacity-50"
          >
            {enviando ? "Enviando..." : "Enviar"}
          </button>
        </form>
      </main>
    </div>
  );
}

