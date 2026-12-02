import { useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase";

const DEBOUNCE_PEDIDOS_MS = 250;
const FALLBACK_PEDIDOS_MS = 15_000;
const FALLBACK_CHAT_MS = 5_000;

export interface MensagemRealtime {
  id: string;
  solicitacao_id: string;
  autor_id: string;
  texto: string;
  criado_em: string;
}

export function useAppAtivo(): boolean {
  const [appAtivo, setAppAtivo] = useState<boolean>(AppState.currentState === "active");

  useEffect(() => {
    const sub = AppState.addEventListener("change", (proximoEstado: AppStateStatus) => {
      setAppAtivo(proximoEstado === "active");
    });
    return () => sub.remove();
  }, []);

  return appAtivo;
}

interface UsePedidosTempoRealOptions {
  papel: "contratante" | "trabalhador";
  ativo: boolean;
  onAtualizar: () => void;
}

/**
 * Assina mudanças em `service_requests` via Supabase Realtime enquanto a tela
 * está em foco e o app está em primeiro plano (`AppState === "active"`).
 * Revalida ao voltar do background e ativa fallback adaptativo só se o WebSocket cair.
 */
export function usePedidosTempoReal({ papel, ativo, onAtualizar }: UsePedidosTempoRealOptions) {
  const appAtivo = useAppAtivo();
  const onAtualizarRef = useRef(onAtualizar);
  const appAtivoAnteriorRef = useRef(appAtivo);

  useEffect(() => {
    onAtualizarRef.current = onAtualizar;
  }, [onAtualizar]);

  useEffect(() => {
    const voltouParaPrimeiroPlano = !appAtivoAnteriorRef.current && appAtivo;
    appAtivoAnteriorRef.current = appAtivo;
    if (voltouParaPrimeiroPlano && ativo) {
      onAtualizarRef.current();
    }
  }, [appAtivo, ativo]);

  useEffect(() => {
    if (!ativo || !appAtivo) return;

    let montado = true;
    let canal: RealtimeChannel | null = null;
    let userIdConectado: string | null = null;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let fallbackInterval: ReturnType<typeof setInterval> | null = null;
    let jaInscreveu = false;

    function agendarAtualizacao() {
      if (!montado) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (montado) onAtualizarRef.current();
      }, DEBOUNCE_PEDIDOS_MS);
    }

    function pararFallback() {
      if (fallbackInterval) {
        clearInterval(fallbackInterval);
        fallbackInterval = null;
      }
    }

    function iniciarFallback() {
      if (!montado || fallbackInterval) return;
      fallbackInterval = setInterval(() => {
        if (montado && AppState.currentState === "active") {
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
      if (!montado) return;
      if (accessToken) {
        await supabase.realtime.setAuth(accessToken);
      }
      if (!montado || userIdConectado === userId) return;
      removerCanal();
      userIdConectado = userId;

      const coluna = papel === "trabalhador" ? "trabalhador_id" : "contratante_id";
      canal = supabase
        .channel(`mobile:pedidos:${papel}:${userId}`)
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
          if (!montado) return;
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
      if (montado && uid) {
        void conectarComUsuario(uid, data.session?.access_token);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!montado) return;
      const uid = session?.user?.id;
      if (uid) {
        void conectarComUsuario(uid, session?.access_token);
      } else {
        pararFallback();
        removerCanal();
      }
    });

    return () => {
      montado = false;
      if (debounceTimer) clearTimeout(debounceTimer);
      pararFallback();
      removerCanal();
      authListener.subscription.unsubscribe();
    };
  }, [papel, ativo, appAtivo]);
}

interface UseChatTempoRealOptions {
  solicitacaoId: string;
  ativo: boolean;
  onNovaMensagem: (mensagem: MensagemRealtime) => void;
  onReconectar: () => void;
}

/**
 * Assina novos `INSERT`s em `messages` via Supabase Realtime enquanto o chat
 * está em foco e o app está ativo, evitando polling constante em background.
 */
export function useChatTempoReal({
  solicitacaoId,
  ativo,
  onNovaMensagem,
  onReconectar,
}: UseChatTempoRealOptions) {
  const appAtivo = useAppAtivo();
  const onNovaMensagemRef = useRef(onNovaMensagem);
  const onReconectarRef = useRef(onReconectar);
  const appAtivoAnteriorRef = useRef(appAtivo);

  useEffect(() => {
    onNovaMensagemRef.current = onNovaMensagem;
    onReconectarRef.current = onReconectar;
  }, [onNovaMensagem, onReconectar]);

  useEffect(() => {
    const voltouParaPrimeiroPlano = !appAtivoAnteriorRef.current && appAtivo;
    appAtivoAnteriorRef.current = appAtivo;
    if (voltouParaPrimeiroPlano && ativo) {
      onReconectarRef.current();
    }
  }, [appAtivo, ativo]);

  useEffect(() => {
    if (!ativo || !appAtivo || !solicitacaoId) return;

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
        if (montado && AppState.currentState === "active") {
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
        .channel(`mobile:chat:${solicitacaoId}`)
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
            const nova = payload.new as Partial<MensagemRealtime> | null;
            if (nova?.id && nova.solicitacao_id && nova.autor_id && typeof nova.texto === "string" && nova.criado_em) {
              onNovaMensagemRef.current(nova as MensagemRealtime);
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

    return () => {
      montado = false;
      pararFallback();
      if (canal) supabase.removeChannel(canal);
      authListener.subscription.unsubscribe();
    };
  }, [solicitacaoId, ativo, appAtivo]);
}
