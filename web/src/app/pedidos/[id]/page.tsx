"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Navbar from "@/components/navbar";
import { apiFetch } from "@/lib/api";
import { useExigirLogin } from "@/lib/use-exigir-login";
import type { Message } from "@/lib/types";

// RF04 — Chat da solicitação
// Usa HTTP polling simples: busca as mensagens ao abrir a tela e, a cada
// 3 segundos, pergunta ao backend se chegou alguma mensagem nova usando o
// parâmetro ?depois_de=<criado_em da última mensagem>.

export default function ChatPedidoPage() {
  useExigirLogin();

  const { id } = useParams<{ id: string }>();

  const [meuId, setMeuId] = useState<string | null>(null);
  const [meuRole, setMeuRole] = useState<"trabalhador" | "contratante" | null>(null);
  const [mensagens, setMensagens] = useState<Message[]>([]);
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Guarda o criado_em da última mensagem para o setInterval consultar só novidades.
  const ultimaDataRef = useRef<string | null>(null);

  useEffect(() => {
    if (mensagens.length > 0) {
      ultimaDataRef.current = mensagens[mensagens.length - 1].criado_em;
    }
  }, [mensagens]);

  useEffect(() => {
    let ativo = true;

    async function carregarInicial() {
      setCarregando(true);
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
      } catch (err) {
        if (!ativo) return;
        setErro(err instanceof Error ? err.message : "Erro ao abrir a conversa.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    carregarInicial();

    // A cada 3 segundos busca apenas as mensagens mais novas que a última recebida.
    const intervalo = setInterval(async () => {
      try {
        const depoisDe = ultimaDataRef.current;
        const url = depoisDe
          ? `/api/service-requests/${id}/messages?depois_de=${encodeURIComponent(depoisDe)}`
          : `/api/service-requests/${id}/messages`;

        const novas = await apiFetch<Message[]>(url);
        if (!ativo || novas.length === 0) return;

        setMensagens((atuais) => {
          const semRepetidas = novas.filter((n) => !atuais.some((a) => a.id === n.id));
          return semRepetidas.length > 0 ? [...atuais, ...semRepetidas] : atuais;
        });
      } catch {
        // Ignora falhas momentâneas de rede durante a busca automática.
      }
    }, 3000);

    return () => {
      ativo = false;
      clearInterval(intervalo);
    };
  }, [id]);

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

      setMensagens((atuais) =>
        atuais.some((m) => m.id === criada.id) ? atuais : [...atuais, criada]
      );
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
          <p className="text-secundario">
            Combine aqui o endereço, o horário e o valor do serviço.
          </p>
        </div>

        {erro && (
          <p role="alert" className="mb-4 rounded-xl bg-creme border-l-4 border-status-recusado p-4 font-semibold text-foreground">
            {erro}
          </p>
        )}

        {/* Lista de mensagens */}
        <section
          aria-label="Mensagens da conversa"
          className="flex flex-1 flex-col gap-3 rounded-2xl border-2 border-borda bg-white p-5 shadow-sm"
        >
          {carregando && <p className="text-secundario">Carregando mensagens...</p>}

          {!carregando && mensagens.length === 0 && (
            <p className="my-auto text-center text-secundario">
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
                      : "border-2 border-borda bg-creme text-foreground"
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
        </section>

        {/* Formulário de envio */}
        <form onSubmit={enviarMensagem} className="mt-4 flex gap-3">
          <label htmlFor="campo-mensagem" className="sr-only">
            Digite sua mensagem
          </label>
          <input
            id="campo-mensagem"
            type="text"
            maxLength={1000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Escreva sua mensagem aqui..."
            className="min-h-14 flex-1 rounded-xl border-2 border-secundario bg-white px-4 text-lg focus:border-petroleo"
          />
          <button
            type="submit"
            disabled={enviando || texto.trim().length === 0}
            className="min-h-14 shrink-0 rounded-pill bg-ambar px-6 font-bold text-foreground hover:bg-ambar-escuro disabled:opacity-50"
          >
            {enviando ? "Enviando..." : "Enviar"}
          </button>
        </form>
      </main>
    </div>
  );
}

