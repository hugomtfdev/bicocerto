"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Navbar from "@/components/navbar";
import { apiFetch } from "@/lib/api";
import { useChatTempoReal } from "@/lib/realtime";
import { useExigirLogin } from "@/lib/use-exigir-login";
import type { Message } from "@/lib/types";

// RF04 — Chat da solicitação
// Recebe novas mensagens instantaneamente via Supabase Realtime (postgres_changes),
// com sincronização delta (?depois_de=...) apenas na reconexão ou retorno da aba.

function mesclarMensagens(atuais: Message[], novas: Message[]): Message[] {
  if (novas.length === 0) return atuais;
  const ids = new Set(atuais.map((m) => m.id));
  const semRepetidas = novas.filter((n) => !ids.has(n.id));
  if (semRepetidas.length === 0) return atuais;
  return [...atuais, ...semRepetidas].sort(
    (a, b) => a.criado_em.localeCompare(b.criado_em) || a.id.localeCompare(b.id)
  );
}

export default function ChatPedidoPage() {
  useExigirLogin();

  const { id } = useParams<{ id: string }>();

  const [meuId, setMeuId] = useState<string | null>(null);
  const [meuRole, setMeuRole] = useState<"trabalhador" | "contratante" | null>(null);
  const [mensagens, setMensagens] = useState<Message[]>([]);
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [pronto, setPronto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Guarda o criado_em da última mensagem para sincronizar só novidades na reconexão.
  const ultimaDataRef = useRef<string | null>(null);
  const fimListaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (mensagens.length > 0) {
      ultimaDataRef.current = mensagens[mensagens.length - 1].criado_em;
      fimListaRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [mensagens]);

  useEffect(() => {
    let ativo = true;

    async function carregarInicial() {
      setCarregando(true);
      setPronto(false);
      setErro(null);
      try {
        const [eu, listaInicial] = await Promise.all([
          apiFetch<{ id: string; role: "trabalhador" | "contratante" }>("/api/users/me"),
          apiFetch<Message[]>(`/api/service-requests/${id}/messages`),
        ]);
        if (!ativo) return;
        setMeuId(eu.id);
        setMeuRole(eu.role);
        setMensagens(listaInicial);
        setPronto(true);
      } catch (err) {
        if (!ativo) return;
        setErro(err instanceof Error ? err.message : "Erro ao abrir a conversa.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    void carregarInicial();

    return () => {
      ativo = false;
    };
  }, [id]);

  const aoReceberMensagem = useCallback((nova: Message) => {
    setMensagens((atuais) => mesclarMensagens(atuais, [nova]));
  }, []);

  const sincronizarDelta = useCallback(async () => {
    if (!id) return;
    try {
      const depoisDe = ultimaDataRef.current;
      const url = depoisDe
        ? `/api/service-requests/${id}/messages?depois_de=${encodeURIComponent(depoisDe)}`
        : `/api/service-requests/${id}/messages`;

      const novas = await apiFetch<Message[]>(url);
      if (novas.length > 0) {
        setMensagens((atuais) => mesclarMensagens(atuais, novas));
      }
    } catch {
      // Ignora falhas momentâneas de rede durante a sincronização automática.
    }
  }, [id]);

  useChatTempoReal({
    solicitacaoId: id,
    ativo: pronto,
    onNovaMensagem: aoReceberMensagem,
    onReconectar: sincronizarDelta,
  });

  async function enviarMensagem(e: FormEvent) {
    e.preventDefault();
    if (texto.trim().length === 0) return;

    setErro(null);
    setEnviando(true);
    try {
      const criada = await apiFetch<Message>(`/api/service-requests/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ texto: texto.trim() }),
      });

      setMensagens((atuais) => mesclarMensagens(atuais, [criada]));
      setTexto("");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao enviar mensagem.");
    } finally {
      setEnviando(false);
    }
  }

  const linkVoltar = meuRole === "trabalhador" ? "/painel" : "/minhas-solicitacoes";
  const textoVoltar =
    meuRole === "trabalhador" ? "← Voltar para pedidos recebidos" : "← Voltar para meus pedidos";

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-6">
        <div className="mb-4">
          <Link href={linkVoltar} className="font-semibold text-petroleo underline">
            {textoVoltar}
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-petroleo">Conversa do pedido</h1>
          <p className="text-zinc-600">
            Combine aqui o endereço, o horário e o valor do serviço.
          </p>
        </div>

        {erro && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 font-semibold text-red-800">
            {erro}
          </p>
        )}

        {/* Lista de mensagens */}
        <section
          aria-label="Mensagens da conversa"
          className="flex flex-1 flex-col gap-3 rounded-2xl border-2 border-zinc-200 bg-white p-5 shadow-sm"
        >
          {carregando && <p className="text-zinc-600">Carregando mensagens...</p>}

          {!carregando && mensagens.length === 0 && (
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
                    {minha ? "Você" : "Outra pessoa"} • {horario}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-lg">{msg.texto}</p>
                </div>
              </div>
            );
          })}
          <div ref={fimListaRef} />
        </section>

        {/* Formulário de envio */}
        <form onSubmit={enviarMensagem} className="mt-4 grid gap-3">
          <label htmlFor="campo-mensagem" className="font-semibold">
            Digite sua mensagem
          </label>
          <input
            id="campo-mensagem"
            type="text"
            maxLength={1000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Escreva sua mensagem aqui..."
            className="min-h-14 flex-1 rounded-xl border-2 border-zinc-300 bg-white px-4 text-lg focus:border-petroleo"
          />
          <button
            type="submit"
            disabled={enviando || texto.trim().length === 0}
            className="min-h-14 shrink-0 rounded-xl bg-ambar px-6 font-bold text-zinc-950 hover:bg-ambar-escuro disabled:opacity-50"
          >
            {enviando ? "Enviando..." : "Enviar"}
          </button>
        </form>
      </main>
    </div>
  );
}

