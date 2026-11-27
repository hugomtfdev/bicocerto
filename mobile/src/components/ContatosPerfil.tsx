import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { apiFetch } from "../lib/api";
import type { PreferenciasContato } from "../lib/types";
import { ui } from "../lib/ui";
import Acao from "./Acao";

export default function ContatosPerfil({ inicial }: { inicial: PreferenciasContato }) {
  const [dados, setDados] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  async function salvar() {
    setSalvando(true);
    setMensagem("");
    try {
      await apiFetch("/api/workers/me/contatos", { method: "PUT", body: JSON.stringify(dados) });
      setMensagem("Opções de contato salvas.");
    } catch (err) {
      setMensagem(err instanceof Error ? err.message : "Tente salvar novamente.");
    } finally {
      setSalvando(false);
    }
  }
  return <View style={ui.card}>
    <Text accessibilityRole="header" style={ui.rotulo}>Contato no perfil público</Text>
    <Text>Confira o número com DDD que deseja divulgar</Text>
    <TextInput style={ui.campo} accessibilityLabel="Número com DDD" keyboardType="phone-pad"
      editable={!salvando} value={dados.telefone} onChangeText={telefone => setDados({ ...dados, telefone })} />
    {(["divulgar_ligacao", "divulgar_whatsapp"] as const).map(canal => <Pressable key={canal}
      accessibilityRole="checkbox" accessibilityState={{ checked: dados[canal], disabled: salvando }} disabled={salvando}
      style={[ui.card, dados[canal] && ui.selecionado]} onPress={() => setDados({ ...dados, [canal]: !dados[canal] })}>
      <Text>{dados[canal] ? "☑" : "☐"} {canal === "divulgar_ligacao" ? "Exibir Ligar" : "Exibir Chamar no WhatsApp"}</Text>
    </Pressable>)}
    <Text>Quem abrir o WhatsApp poderá ver seu número. Desmarque as duas opções para receber apenas pedidos pelo BicoCerto.</Text>
    <Acao disabled={salvando} texto={salvando ? "Salvando…" : "Salvar contatos"} onPress={salvar} />
    {!!mensagem && <Text accessibilityLiveRegion="polite">{mensagem}</Text>}
  </View>;
}
