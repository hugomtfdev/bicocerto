import { useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { apiFetch } from "../lib/api";
import { ui } from "../lib/ui";
import type { RootStackParamList } from "../navigation/types";

const NOTAS = [1, 2, 3, 4, 5];

export default function AvaliarPedidoScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, "AvaliarPedido">) {
  const { pedidoId, nomeTrabalhador } = route.params;
  const [nota, setNota] = useState<number | null>(null);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const envioEmCurso = useRef(false);

  async function enviar() {
    if (nota === null || envioEmCurso.current) return;
    envioEmCurso.current = true;
    setEnviando(true);
    setErro(null);
    try {
      await apiFetch(`/api/service-requests/${pedidoId}/review`, {
        method: "POST",
        body: JSON.stringify({ nota, comentario: comentario.trim() || null }),
      });
      navigation.goBack();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível enviar a avaliação.");
    } finally {
      envioEmCurso.current = false;
      setEnviando(false);
    }
  }

  return <ScrollView style={ui.tela} contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled">
    <Text style={ui.titulo}>Avaliar serviço</Text>
    <Text>Atendimento de {nomeTrabalhador}</Text>
    <Text style={ui.rotulo}>Selecione uma nota de 1 a 5</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {NOTAS.map((valor) => <Pressable key={valor} accessibilityRole="radio" accessibilityLabel={`Nota ${valor} de 5`}
        accessibilityState={{ checked: nota === valor }} disabled={enviando}
        style={[ui.card, nota === valor && ui.selecionado]} onPress={() => setNota(valor)}>
        <Text>{valor}</Text>
      </Pressable>)}
    </View>
    <Text style={ui.rotulo}>Comentário (opcional)</Text>
    <TextInput accessibilityLabel="Comentário opcional" style={ui.campo} value={comentario} onChangeText={setComentario}
      editable={!enviando} multiline maxLength={300} />
    {erro && <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: enviando || nota === null }}
      disabled={enviando || nota === null} style={[ui.botao, (enviando || nota === null) && { opacity: 0.55 }]} onPress={enviar}>
      <Text style={ui.textoBotao}>{enviando ? "Enviando…" : "Enviar avaliação"}</Text>
    </Pressable>
  </ScrollView>;
}
