import { useCallback, useState } from "react";
import { View, ScrollView, ActivityIndicator } from "react-native";
import { Texto as Text, CampoTexto as TextInput, Acao as Pressable } from "../components/Controles";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import type { ServiceCategory, WorkerSummary } from "../lib/types";
import { apiFetch } from "../lib/api";
import BottomMenu from "../components/BottomMenu";
import { ui } from "../lib/ui";
import { tokens } from "../lib/design-tokens.generated";

const { cor } = tokens;

const CATEGORIAS = {
  manutencao_residencial: { nome: "Manutenção residencial", tipos: ["eletrica", "hidraulica", "pequenos_reparos"] },
  servicos_domesticos: { nome: "Serviços domésticos", tipos: ["faxina", "jardinagem"] },
};

export default function SolicitarServicoScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "SolicitarServico">) {
  const [categoria, setCategoria] = useState<ServiceCategory>("manutencao_residencial");
  const [subcategoria, setSubcategoria] = useState("eletrica");
  const [trabalhadores, setTrabalhadores] = useState<WorkerSummary[]>([]);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [descricao, setDescricao] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  useFocusEffect(useCallback(() => {
    let ativo = true;
    setCarregando(true); setErro(null);
    apiFetch<WorkerSummary[]>("/api/workers").then(data => {
      if (ativo) { setTrabalhadores(data); setSelecionado(null); }
    }).catch(err => { if (ativo) setErro(err.message); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [tentativa]));

  async function enviar() {
    if (!selecionado) { setErro("Escolha um trabalhador."); return; }
    if (descricao.trim().length < 10) { setErro("Descreva a demanda com pelo menos 10 caracteres."); return; }
    setEnviando(true); setErro(null);
    try {
      await apiFetch("/api/service-requests", { method: "POST", body: JSON.stringify({
        trabalhador_id: selecionado, categoria, subcategoria, descricao: descricao.trim(),
      }) });
      setDescricao("");
      navigation.reset({ index: 0, routes: [{ name: "MinhasSolicitacoes" }] });
    } catch (err) { setErro(err instanceof Error ? err.message : "Erro ao enviar pedido."); }
    finally { setEnviando(false); }
  }

  const disponiveis = trabalhadores.filter(t => t.categorias.includes(categoria));
  return <View style={ui.tela}>
    <ScrollView contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled">
      <Text style={ui.titulo}>Solicitar serviço</Text>
      <Text>Escolha o tipo de serviço e para quem deseja enviar o pedido.</Text>
      <Text style={ui.rotulo}>Categoria</Text>
      {(Object.keys(CATEGORIAS) as ServiceCategory[]).map(c => <Pressable key={c} accessibilityRole="radio"
        accessibilityState={{ checked: categoria === c }} disabled={enviando}
        style={[ui.card, categoria === c && ui.selecionado]} onPress={() => {
          setCategoria(c); setSubcategoria(CATEGORIAS[c].tipos[0]); setSelecionado(null); setErro(null);
        }}><Text>{CATEGORIAS[c].nome}</Text></Pressable>)}
      <Text style={ui.rotulo}>Tipo de serviço</Text>
      {CATEGORIAS[categoria].tipos.map(s => <Pressable key={s} accessibilityRole="radio"
        accessibilityState={{ checked: subcategoria === s }} disabled={enviando}
        style={[ui.card, subcategoria === s && ui.selecionado]} onPress={() => setSubcategoria(s)}>
        <Text>{s.replaceAll("_", " ")}</Text></Pressable>)}
      <Text style={ui.rotulo}>Trabalhador</Text>
      {carregando && <ActivityIndicator color={cor.petroleo} accessibilityLabel="Buscando trabalhadores" />}
      {!carregando && disponiveis.length === 0 && <Text>Nenhum trabalhador nesta categoria.</Text>}
      <Pressable accessibilityRole="button" style={ui.alvo} disabled={carregando || enviando} onPress={() => setTentativa(t => t + 1)}><Text>Atualizar trabalhadores</Text></Pressable>
      {disponiveis.map(t => <Pressable key={t.id} accessibilityRole="radio" disabled={enviando}
        accessibilityState={{ checked: selecionado === t.id }} onPress={() => setSelecionado(t.id)}
        style={[ui.card, selecionado === t.id && ui.selecionado]}>
        <Text style={ui.rotulo}>{t.nome}</Text><Text>{t.cidade}</Text>
        {!!t.bio && <Text>{t.bio}</Text>}
        <Text>{t.nota_media === null ? "Sem avaliações" : `Nota ${t.nota_media} • ${t.total_avaliacoes} avaliações`}</Text>
      </Pressable>)}
      <Text style={ui.rotulo}>Descreva o que precisa</Text>
      <TextInput accessibilityLabel="Descrição da demanda" style={[ui.campo, { minHeight: 100, textAlignVertical: "top" }]}
        value={descricao} onChangeText={setDescricao} multiline editable={!enviando} maxLength={3000}
        placeholder="Ex.: preciso trocar a torneira da cozinha que está vazando." />
      {erro && <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>}
      <Pressable accessibilityRole="button" style={ui.botao} disabled={enviando || carregando || !selecionado} onPress={enviar}>
        <Text style={ui.textoBotao}>{enviando ? "Enviando..." : "Enviar pedido"}</Text></Pressable>
    </ScrollView>
    <BottomMenu activeScreen="SolicitarServico" items={[
      { screen: "SolicitarServico", label: "Solicitar" }, { screen: "MinhasSolicitacoes", label: "Meus pedidos" },
    ]} />
  </View>;
}
