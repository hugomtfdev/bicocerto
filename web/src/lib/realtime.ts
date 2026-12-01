"use client";

import { useEffect, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { Message } from "./types";

const DEBOUNCE_PEDIDOS_MS = 250;
const FALLBACK_PEDIDOS_MS = 15_000;
const FALLBACK_CHAT_MS = 5_000;

interface UsePedidosTempoRealOptions {
  papel: "contratante" | "trabalhador";
  onAtualizar: () => void;
}

/**
 * Assina mudanças em `service_requests` via Supabase Realtime para o usuário logado,
 * revalida ao voltar para a aba/recuperar conexão e usa fallback de polling adaptativo
 * (apenas com a aba visível) se o WebSocket cair.
 */
export function usePedidosTempoReal({ papel, onAtualizar }: UsePedidosTempoRealOptions) {
  const onAtualizarRef = useRef(onAtualizar);
  useEffect(() => {
    onAtualizarRef.current = onAtualizar;
  }, [onAtualizar]);

  useEffect(() => {
    let ativo = true;
    let canal: RealtimeChannel | null = null;
    let userIdConectado: string | null = null;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let fallbackInterval: ReturnType<typeof setInterval> | null = null;
    let jaInscreveu = false;

    function agendarAtualizacao() {
      if (!ativo) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (ativo) onAtualizarRef.current();
      }, DEBOUNCE_PEDIDOS_MS);
    }

    function pararFallback() {
      if (fallbackInterval) {
        clearInterval(fallbackInterval);
        fallbackInterval = null;
      }
    }

    function iniciarFallback() {
      if (!ativo || fallbackInterval) return;
      fallbackInterval = setInterval(() => {
        if (ativo && document.visibilityState === "visible") {
          onAtualizarRef.current();
        }
      }, FALLBACK_PEDIDOS_MS);
    }

    function removerCanal() {
      if (canal) {
        supabase.removeChannel(canal);
        canal = null;
      }
      userIdConectado = null;
      jaInscreveu = false;
    }

    async function conectarComUsuario(userId: string, accessToken?: string) {
      if (!ativo) return;
      if (accessToken) {
        await supabase.realtime.setAuth(accessToken);
      }
      if (!ativo || userIdConectado === userId) return;
      removerCanal();
      userIdConectado = userId;

      const coluna = papel === "trabalhador" ? "trabalhador_id" : "contratante_id";
      canal = supabase
        .channel(`pedidos:${papel}:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "service_requests",
            filter: `${coluna}=eq.${userId}`,
          },
          () => {
            agendarAtualizacao();
          }
        )
        .subscribe((status) => {
          if (!ativo) return;
          if (status === "SUBSCRIBED") {
            pararFallback();
            if (jaInscreveu) {
              agendarAtualizacao();
            } else {
              jaInscreveu = true;
            }
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            iniciarFallback();
          }
        });
    }

    void supabase.auth.getSession().then(({ data }) => {
      const uid = data.session?.user?.id;
      if (ativo && uid) {
        void conectarComUsuario(uid, data.session?.access_token);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!ativo) return;
      const uid = session?.user?.id;
      if (uid) {
        void conectarComUsuario(uid, session?.access_token);
      } else {
        pararFallback();
        removerCanal();
      }
    });

    function aoVoltarVisivel() {
      if (document.visibilityState === "visible") {
        agendarAtualizacao();
      }
    }

    function aoVoltarOnline() {
      agendarAtualizacao();
    }

    document.addEventListener("visibilitychange", aoVoltarVisivel);
    window.addEventListener("online", aoVoltarOnline);

    return () => {
      ativo = false;
      if (debounceTimer) clearTimeout(debounceTimer);
      pararFallback();
      removerCanal();
      authListener.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", aoVoltarVisivel);
      window.removeEventListener("online", aoVoltarOnline);
    };
  }, [papel]);
}

interface UseChatTempoRealOptions {
  solicitacaoId: string | undefined;
  ativo?: boolean;
  onNovaMensagem: (mensagem: Message) => void;
  onReconectar: () => void;
}

/**
 * Assina novos `INSERT`s em `messages` para a solicitação via Supabase Realtime.
 * Injeta novas mensagens direto no estado (zero HTTP extra) e sincroniza o delta
 * ao voltar para a aba/recuperar internet ou em fallback caso o WebSocket caia.
 */
export function useChatTempoReal({
  solicitacaoId,
  ativo = true,
  onNovaMensagem,
  onReconectar,
}: UseChatTempoRealOptions) {
  const onNovaMensagemRef = useRef(onNovaMensagem);
  const onReconectarRef = useRef(onReconectar);

  useEffect(() => {
    onNovaMensagemRef.current = onNovaMensagem;
    onReconectarRef.current = onReconectar;
  }, [onNovaMensagem, onReconectar]);

  useEffect(() => {
    if (!ativo || !solicitacaoId) return;

    let montado = true;
    let canal: RealtimeChannel | null = null;
    let fallbackInterval: ReturnType<typeof setInterval> | null = null;
    let jaInscreveu = false;

    function pararFallback() {
      if (fallbackInterval) {
        clearInterval(fallbackInterval);
        fallbackInterval = null;
      }
    }

    function iniciarFallback() {
      if (!montado || fallbackInterval) return;
      fallbackInterval = setInterval(() => {
        if (montado && document.visibilityState === "visible") {
          onReconectarRef.current();
        }
      }, FALLBACK_CHAT_MS);
    }

    async function conectarChat(accessToken?: string) {
      if (!montado) return;
      if (accessToken) {
        await supabase.realtime.setAuth(accessToken);
      }
      if (!montado || canal) return;

      canal = supabase
        .channel(`chat:${solicitacaoId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `solicitacao_id=eq.${solicitacaoId}`,
          },
          (payload) => {
            if (!montado) return;
            const nova = payload.new as Partial<Message> | null;
            if (nova?.id && nova.solicitacao_id && nova.autor_id && typeof nova.texto === "string" && nova.criado_em) {
              onNovaMensagemRef.current(nova as Message);
            } else {
              onReconectarRef.current();
            }
          }
        )
        .subscribe((status) => {
          if (!montado) return;
          if (status === "SUBSCRIBED") {
            pararFallback();
            if (jaInscreveu) {
              onReconectarRef.current();
            } else {
              jaInscreveu = true;
            }
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            iniciarFallback();
          }
        });
    }

    void supabase.auth.getSession().then(({ data }) => {
      if (montado && data.session?.access_token) {
        void conectarChat(data.session.access_token);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!montado) return;
      if (session?.access_token) {
        void conectarChat(session.access_token);
      }
    });

    function aoVoltarVisivel() {
      if (document.visibilityState === "visible") {
        onReconectarRef.current();
      }
    }

    function aoVoltarOnline() {
      onReconectarRef.current();
    }

    document.addEventListener("visibilitychange", aoVoltarVisivel);
    window.addEventListener("online", aoVoltarOnline);

    return () => {
      montado = false;
      pararFallback();
      if (canal) supabase.removeChannel(canal);
      authListener.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", aoVoltarVisivel);
      window.removeEventListener("online", aoVoltarOnline);
    };
  }, [solicitacaoId, ativo]);
}
