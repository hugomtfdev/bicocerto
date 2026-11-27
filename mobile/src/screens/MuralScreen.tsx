import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { lerPublico } from "../lib/api";
import { CATEGORIAS } from "../lib/categorias";
import type { WorkerSummary } from "../lib/types";
import { ui } from "../lib/ui";
import Acao from "../components/Acao";

const tipos = Object.values(CATEGORIAS).flatMap(c => c.tipos);
export default function MuralScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "Mural">) {
  const [texto, setTexto] = useState("");
  const [filtro, setFiltro] = useState({ busca: "", subcategoria: "" });
  const [lista, setLista] = useState<WorkerSummary[]>([]);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setCarregando(true);
    setErro("");
    lerPublico<WorkerSummary[]>("/api/workers?" + new URLSearchParams(filtro), { signal: controller.signal })
      .then(itens => { if (!controller.signal.aborted) setLista(itens); })
      .catch(e => { if (!controller.signal.aborted) setErro(e.message); })
      .finally(() => { if (!controller.signal.aborted) setCarregando(false); });
    return () => controller.abort();
  }, [filtro]);
  const buscar = () => setFiltro({ ...filtro, busca: texto.trim() });
  return <ScrollView style={ui.tela} contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled">
    <Text accessibilityRole="header" style={ui.titulo}>Qual serviço você precisa?</Text>
    <Text style={ui.rotulo}>Nome do profissional ou serviço</Text>
    <TextInput accessibilityLabel="Nome do profissional ou serviço" style={ui.campo} value={texto}
      onChangeText={setTexto} onSubmitEditing={buscar} placeholder="Ex.: Troca de torneira" returnKeyType="search" />
    <Acao texto="Buscar" onPress={buscar} />
    {tipos.map(tipo => {
      const ativo = filtro.subcategoria === tipo.id;
      return <Pressable key={tipo.id} accessibilityRole="button" accessibilityState={{ selected: ativo }}
        style={[ui.card, ativo && ui.selecionado]} onPress={() => setFiltro({ busca: texto.trim(), subcategoria: ativo ? "" : tipo.id })}>
        <Text>{tipo.nome}</Text>
      </Pressable>;
    })}
    {carregando ? <ActivityIndicator accessibilityLabel="Buscando profissionais" /> : erro ? <>
      <Text accessibilityRole="alert">{erro}</Text><Acao texto="Tentar novamente" onPress={() => setFiltro({ ...filtro })} />
    </> : lista.length === 0 ? <>
      <Text>Nenhum profissional encontrado para {[filtro.busca, tipos.find(t => t.id === filtro.subcategoria)?.nome].filter(Boolean).join(" · ") || "todos os serviços"}.</Text>
      <Acao texto="Ver todos os profissionais" onPress={() => { setTexto(""); setFiltro({ busca: "", subcategoria: "" }); }} />
    </> : lista.map(p => <View key={p.id} style={ui.card}>
      <Text style={ui.rotulo}>{p.nome}</Text>
      <Text>{p.servicos.map(s => s.titulo).join(" · ") || p.categorias.map(c => CATEGORIAS[c].nome).join(" · ")}</Text>
      <Acao texto="Ver perfil" onPress={() => navigation.navigate("PerfilPublico", { id: p.id })} />
    </View>)}
    <Acao texto="Acompanhar meus pedidos" onPress={() => navigation.navigate("Login")} />
  </ScrollView>;
}
