import { useCallback, useState } from "react";
import { Image, ActivityIndicator, ScrollView, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { lerPublico } from "../lib/api";
import { CATEGORIAS } from "../lib/categorias";
import type { WorkerProfile } from "../lib/types";
import { ui } from "../lib/ui";
import Acao from "../components/Acao";

export default function PerfilPublicoScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, "PerfilPublico">) {
  const { id } = route.params;
  const [perfil, setPerfil] = useState<WorkerProfile | null>(null);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setPerfil(null);
    setErro("");
    lerPublico<WorkerProfile>("/api/workers/" + id, { signal: controller.signal })
      .then(p => { if (!controller.signal.aborted) setPerfil(p); })
      .catch(e => { if (!controller.signal.aborted) setErro(e.message); });
    return () => controller.abort();
  }, [id, tentativa]));

  return <ScrollView style={ui.tela} contentContainerStyle={ui.conteudo}>
    {erro ? <><Text accessibilityRole="alert">{erro}</Text><Acao texto="Tentar novamente" onPress={() => setTentativa(n => n + 1)} /></>
      : !perfil ? <ActivityIndicator accessibilityLabel="Carregando perfil" /> : <>
      <Text accessibilityRole="header" style={ui.titulo}>{perfil.nome}</Text>
      <Text>{perfil.cidade}</Text>
      <Text>{perfil.categorias.map(c => CATEGORIAS[c].nome).join(" · ")}</Text>
      {!!perfil.service_areas?.length && <Text>Atende em {perfil.service_areas.join(", ")}</Text>}
      {!!perfil.bio && <Text>{perfil.bio}</Text>}
      {!!perfil.media?.length && <>
        <Text accessibilityRole="header" style={ui.rotulo}>Fotos de trabalhos</Text>
        {perfil.media.map(photo => photo.url && <Image key={photo.id} accessible accessibilityRole="image"
          accessibilityLabel={photo.description} source={{ uri: photo.url }}
          style={{ width: "100%", height: photo.kind === "avatar" ? 112 : 180, borderRadius: 8, resizeMode: "contain" }} />)}
      </>}
      <Text accessibilityRole="header" style={ui.rotulo}>Serviços</Text>
      {perfil.servicos.length === 0 && <Text>Ainda sem ofertas. Você pode descrever o que precisa em um pedido.</Text>}
      {perfil.servicos.map(s => <View key={s.id} style={ui.card}><Text style={ui.rotulo}>{s.titulo}</Text>
        {!!s.descricao && <Text>{s.descricao}</Text>}</View>)}
      {perfil.prefere_whatsapp && <Text style={ui.rotulo}>Prefere conversar pelo WhatsApp</Text>}
      <Acao texto="Fazer pedido pelo BicoCerto" onPress={() => navigation.push("Login", { profissional: id })} />
      <Text accessibilityRole="header" style={ui.rotulo}>Avaliações</Text>
      {!perfil.avaliacoes.length && <Text>Ainda sem avaliações.</Text>}
      {perfil.avaliacoes.map((a, i) => <View key={i} style={ui.card}><Text>Nota {a.nota} de 5</Text>
        {!!a.comentario && <Text>{a.comentario}</Text>}</View>)}
    </>}
  </ScrollView>;
}
