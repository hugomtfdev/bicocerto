import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { apiFetch } from "../lib/api";
import { ui } from "../lib/ui";

export default function PreferenciaWhatsApp({ inicial }: { inicial: boolean }) {
  const [preferencia, setPreferencia] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState("");

  async function alterar() {
    const ativa = !preferencia;
    setSalvando(true);
    setMensagem("");
    try {
      await apiFetch("/api/workers/me", {
        method: "PUT",
        body: JSON.stringify({ prefere_whatsapp: ativa }),
      });
      setPreferencia(ativa);
      setMensagem("Preferência salva.");
    } catch {
      setMensagem("Não foi possível salvar. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  const rotulo = "Mostrar no perfil que prefiro conversar pelo WhatsApp";
  return <View>
    <Pressable accessibilityRole="checkbox" accessibilityLabel={rotulo}
      accessibilityState={{ checked: preferencia, disabled: salvando }} disabled={salvando}
      onPress={alterar} style={[ui.card, preferencia && ui.selecionado]}>
      <Text style={ui.rotulo}>{preferencia ? "☑" : "☐"} {rotulo}</Text>
    </Pressable>
    {(salvando || !!mensagem) && <Text accessibilityLiveRegion="polite">{salvando ? "Salvando…" : mensagem}</Text>}
  </View>;
}
