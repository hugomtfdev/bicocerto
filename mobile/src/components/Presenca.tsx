import { useEffect, useState } from "react";
import { Text } from "react-native";
import { acompanharPresenca, manterPresenca, type Presenca } from "../../../shared/presenca";
import { apiFetch } from "../lib/api";
import { useAppAtivo } from "../lib/realtime";
import { supabase } from "../lib/supabase";
import { ui } from "../lib/ui";

export function SinalDePresenca() {
  const ativo = useAppAtivo();
  useEffect(() => {
    if (!ativo) return;
    return manterPresenca((aoMudar) => {
      const { data } = supabase.auth.onAuthStateChange((_, sessao) => aoMudar(sessao?.user.id ?? null));
      return () => data.subscription.unsubscribe();
    }, (signal) => supabase.rpc("registrar_presenca").abortSignal(signal));
  }, [ativo]);
  return null;
}

function StatusPresenca({ pedidoId }: { pedidoId: string }) {
  const [texto, setTexto] = useState<string | null>(null);
  useEffect(() => acompanharPresenca((signal) =>
    apiFetch<Presenca | null>(`/api/service-requests/${pedidoId}/presence`, { signal }), setTexto), [pedidoId]);

  return texto ? <Text style={ui.rotulo}>{texto}</Text> : null;
}

export function PresencaDaConversa({ pedidoId }: { pedidoId: string }) {
  const ativo = useAppAtivo();
  return ativo ? <StatusPresenca key={pedidoId} pedidoId={pedidoId} /> : null;
}
