"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Navbar from "@/components/navbar";
import { PresencaDaConversa } from "@/components/presenca";
import { apiFetch } from "@/lib/api";
import { useChatTempoReal } from "@/lib/realtime";
import { useExigirLogin } from "@/lib/use-exigir-login";
import EtiquetaStatus from "@/components/etiqueta-status";
import { nomeSubcategoria } from "@/lib/categorias";
import type { Message, ServiceRequest } from "@/lib/types";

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
  const { id } = useParams<{ id: string }>();

  return <Conversa key={id} id={id} />;
}

function Conversa({ id }: { id: string }) {
  useExigirLogin();
  const [meuId, setMeuId] = useState<string | null>(null);
  const [meuRole, setMeuRole] = useState<"trabalhador" | "contratante" | null>(null);
  const [mensagens, setMensagens] = useState<Message[]>([]);
  const [pedido, setPedido] = useState<ServiceRequest | null>(null);
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [pronto, setPronto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Guarda o criado_em da última mensagem para sincronizar só novidades na reconexão.
  const ultimaDataRef = useRef<string | null>(null);
  const listaMensagensRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (mensagens.length > 0) {
      ultimaDataRef.current = mensagens[mensagens.length - 1].criado_em;
      const lista = listaMensagensRef.current;
      lista?.scrollTo({ top: lista.scrollHeight });
    }
  }, [mensagens]);

  useEffect(() => {
    let ativo = true;

    async function carregarInicial() {
      setCarregando(true);
      setPronto(false);
      setErro(null);
      try {
        const conta = apiFetch<{ id: string; role: "trabalhador" | "contratante" }>("/api/users/me");
        const contexto = conta.then(async ({ role }) => {
          const lista = role === "trabalhador" ? "worker-panel" : "mine";
          const pedidos = await apiFetch<ServiceRequest[]>(`/api/service-requests/${lista}`);
          return pedidos.find(p => p.id === id) ?? null;
        }).catch(() => null);
        const [eu, listaInicial, pedidoAtual] = await Promise.all([
          conta,
          apiFetch<Message[]>(`/api/service-requests/${id}/messages`),
          contexto,
        ]);
        if (!ativo) return;
        setMeuId(eu.id);
        setMeuRole(eu.role);
        setPedido(pedidoAtual);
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

  const nomeInterlocutor = meuRole === "trabalhador"
    ? pedido?.contratante?.nome?.trim() || "Cliente"
    : pedido?.trabalhador?.nome?.trim() || "Profissional";
  const linkVoltar = meuRole === "trabalhador" ? "/painel" : "/minhas-solicitacoes";
  const textoVoltar =
    meuRole === "trabalhador" ? "← Voltar para pedidos recebidos" : "← Voltar para meus pedidos";

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-5 px-4 py-6 lg:grid-cols-[17rem_1fr]">
        <div className="mb-4">
          <Link href={linkVoltar} className="font-semibold text-floresta underline">
            {textoVoltar}
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-floresta">{meuRole ? nomeInterlocutor : "Conversa do pedido"}</h1>
          {pedido && <p className="my-2 line-clamp-2 font-semibold">{pedido.descricao}</p>}
          <p className="text-zinc-600">
            Combine aqui o endereço, o horário e o valor do serviço.
          </p>
          {pronto && <PresencaDaConversa pedidoId={id} />}
          {pedido?.id === id && <details className="mt-4 rounded-xl bg-folha p-4">
            <summary className="cursor-pointer font-semibold">Resumo do pedido</summary>
            <h2 className="mt-3 font-semibold">{pedido.servico?.titulo || nomeSubcategoria(pedido.subcategoria)}</h2>
            <p className="my-2">{pedido.descricao}</p>
            <EtiquetaStatus status={pedido.status} />
          </details>}
        </div>
        <div className="flex flex-col">
        {erro && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 font-semibold text-red-800">
            {erro}
          </p>
        )}

        {/* Lista de mensagens */}
        <section
          ref={listaMensagensRef}
          aria-label="Mensagens da conversa"
          tabIndex={0}
          className="flex max-h-[60dvh] min-h-40 flex-1 flex-col gap-3 overflow-y-auto rounded-2xl border-2 border-zinc-200 bg-white p-5 shadow-sm"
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
                      ? "bg-floresta text-white"
                      : "border-2 border-zinc-200 bg-folha text-zinc-900"
                  }`}
                >
                  <p className="text-xs font-bold opacity-85">
                    {minha ? "Você" : nomeInterlocutor} • {horario}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-lg">{msg.texto}</p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Formulário de envio */}
        <form onSubmit={enviarMensagem} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
          <label htmlFor="campo-mensagem" className="font-semibold sm:col-span-2">
            Digite sua mensagem
          </label>
          <input
            id="campo-mensagem"
            type="text"
            maxLength={1000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Escreva sua mensagem aqui..."
            className="min-h-14 flex-1 rounded-xl border-2 border-zinc-300 bg-white px-4 text-lg focus:border-floresta"
          />
          <button
            type="submit"
            disabled={enviando || texto.trim().length === 0}
            className="min-h-14 shrink-0 rounded-xl bg-floresta px-6 font-bold text-white hover:bg-bosque disabled:opacity-50"
          >
            {enviando ? "Enviando..." : "Enviar"}
          </button>
        </form>
        </div>
      </main>
    </div>
  );
}

