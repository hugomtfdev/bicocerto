import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { apiFetch } from "../lib/api";
import type { WorkerProfile } from "../lib/types";

export function usePerfilProfissional() {
  const [perfil, setPerfil] = useState<WorkerProfile | null>(null);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setErro("");
    async function carregar() {
      const conta = await apiFetch<{ id: string; role: string }>("/api/users/me", options);
      if (conta.role !== "trabalhador") throw new Error("Área exclusiva do profissional.");
      const dados = await apiFetch<WorkerProfile>(`/api/workers/${conta.id}`, options);
      if (!controller.signal.aborted) setPerfil(dados);
    }
    carregar().catch(e => {
      if (!controller.signal.aborted) setErro(e instanceof Error ? e.message : "Erro ao carregar seu perfil.");
    });
    return () => controller.abort();
  }, [tentativa]));
  return { perfil, setPerfil, erro, recarregar: () => setTentativa(n => n + 1) };
}

export function useAlteracao() {
  const [alteracao, setAlteracao] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmacao, setConfirmacao] = useState<string | null>(null);
  const alteracaoEmCurso = useRef(false);
  async function alterar(chave: string, mensagem: string, executar: () => Promise<void>) {
    if (alteracaoEmCurso.current) return;
    alteracaoEmCurso.current = true;
    setAlteracao(chave);
    setErro(null);
    setConfirmacao(null);
    try {
      await executar();
      setConfirmacao(mensagem);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar a alteração.");
    } finally {
      alteracaoEmCurso.current = false;
      setAlteracao(null);
    }
  }

  return { alterar, alteracao, erro, setErro, confirmacao, setConfirmacao, ocupado: alteracao !== null };
}
