import { useCallback, useRef, useState } from "react";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import { apiFetch } from "./api";
import { usePedidosTempoReal } from "./realtime";
import type { ServiceRequest, ServiceRequestStatus } from "./types";

export type PapelPedido = "trabalhador" | "contratante";

export function interlocutor(pedido: ServiceRequest, papel: PapelPedido) {
  return papel === "trabalhador" ? pedido.contratante?.nome || "Cliente" : pedido.trabalhador?.nome || "Profissional";
}

export function contextoConversa(pedido: ServiceRequest, papel: PapelPedido) {
  const meuId = papel === "trabalhador" ? pedido.trabalhador_id : pedido.contratante_id;
  return meuId ? { meuId, pedidoId: pedido.id, nome: interlocutor(pedido, papel), descricao: pedido.descricao } : null;
}

export function usePedidos(papel: PapelPedido) {
  const ativo = useIsFocused();
  const [pedidos, setPedidos] = useState<ServiceRequest[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizandoLista, setAtualizandoLista] = useState(false);
  const [erro, setErro] = useState("");
  const [erroAcao, setErroAcao] = useState("");
  const [alterando, setAlterando] = useState<string | null>(null);
  const ocupado = useRef(false);
  const sequencia = useRef(0);
  const caminho = papel === "trabalhador" ? "worker-panel" : "mine";
  const carregar = useCallback(async (manual = false) => {
    const seq = ++sequencia.current;
    if (manual) setAtualizandoLista(true);
    try {
      const lista = await apiFetch<ServiceRequest[]>("/api/service-requests/" + caminho);
      if (seq !== sequencia.current) return;
      setPedidos(lista);
      setErro("");
    } catch (e) {
      if (seq === sequencia.current) setErro(e instanceof Error ? e.message : "Erro ao carregar pedidos.");
    } finally {
      if (seq === sequencia.current) {
        setCarregando(false);
        setAtualizandoLista(false);
      }
    }
  }, [caminho]);
  useFocusEffect(useCallback(() => {
    void carregar();
    return () => { sequencia.current++; };
  }, [carregar]));
  usePedidosTempoReal({ papel, ativo, onAtualizar: carregar });

  async function mudarStatus(id: string, status: ServiceRequestStatus) {
    if (ocupado.current) return;
    ocupado.current = true;
    setAlterando(id);
    setErroAcao("");
    try {
      const salvo = await apiFetch<ServiceRequest>(`/api/service-requests/${id}/status`, {
        method: "PATCH", body: JSON.stringify({ status }),
      });
      setPedidos(atuais => atuais.map(p => p.id === id ? { ...p, status: salvo.status, atualizado_em: salvo.atualizado_em } : p));
    } catch (e) {
      setErroAcao(e instanceof Error ? e.message : "Erro ao atualizar pedido.");
    } finally {
      ocupado.current = false;
      setAlterando(null);
      void carregar();
    }
  }
  return { pedidos, carregando, atualizandoLista, carregar, erro, erroAcao, alterando, mudarStatus };
}
