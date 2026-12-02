import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { acompanharPresenca, manterPresenca, type Presenca } from "../../../shared/presenca";
import { apiFetch } from "../lib/api";
import { useAppAtivo } from "../lib/realtime";
import { supabase } from "../lib/supabase";
import { cores } from "../lib/ui";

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

  if (!texto) return null;

  return (
    <View style={styles.presenca}>
      {texto === "Online" && <View style={styles.marcador} />}
      <Text style={styles.rotulo}>{texto}</Text>
    </View>
  );
}

export function PresencaDaConversa({ pedidoId }: { pedidoId: string }) {
  const ativo = useAppAtivo();
  return ativo ? <StatusPresenca key={pedidoId} pedidoId={pedidoId} /> : null;
}

const styles = StyleSheet.create({
  presenca: { flexDirection: "row", alignItems: "center", gap: 6 },
  marcador: { width: 7, height: 7, borderRadius: 4, backgroundColor: cores.online },
  rotulo: { flexShrink: 1, color: cores.textoVerde, fontSize: 12, fontWeight: "500" },
});
