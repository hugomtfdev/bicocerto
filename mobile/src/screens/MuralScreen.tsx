import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { lerPublico } from "../lib/api";
import { CATEGORIAS, IDS_CATEGORIAS, resumoAreas, tipoPorId } from "../lib/categorias";
import type { ServiceCategory, WorkerSummary } from "../lib/types";
import { ui } from "../lib/ui";
import Acao from "../components/Acao";

type Filtro = { busca: string; categoria: ServiceCategory | ""; subcategoria: string };
const SEM_FILTRO: Filtro = { busca: "", categoria: "", subcategoria: "" };

export default function MuralScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "Mural">) {
  const [pagina, setPagina] = useState(1);
  function setFiltro(valor: Filtro) { setPagina(1); definirFiltro(valor); }
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [texto, setTexto] = useState("");
  const [filtro, definirFiltro] = useState<Filtro>(SEM_FILTRO);
  const [lista, setLista] = useState<WorkerSummary[]>([]);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setCarregando(true);
    setErro("");
    lerPublico<WorkerSummary[]>("/api/workers?" + new URLSearchParams({ ...filtro, pagina: String(pagina) }), { signal: controller.signal })
      .then(itens => { if (!controller.signal.aborted) setLista(itens); })
      .catch(e => { if (!controller.signal.aborted) setErro(e.message); })
      .finally(() => { if (!controller.signal.aborted) setCarregando(false); });
    return () => controller.abort();
  }, [filtro, pagina]);
  const buscar = () => setFiltro({ ...filtro, busca: texto.trim() });
  const trilha = [
    filtro.categoria && CATEGORIAS[filtro.categoria].nome,
    filtro.subcategoria && tipoPorId(filtro.subcategoria)?.nome,
  ].filter(Boolean).join(" › ");
  const limpar = () => { setTexto(""); setFiltro(SEM_FILTRO); };

  return <ScrollView style={ui.tela} contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled">
    <Text accessibilityRole="header" style={ui.titulo}>Qual serviço você precisa?</Text>
    <Text style={ui.rotulo}>Nome do profissional ou serviço</Text>
    <TextInput accessibilityLabel="Nome do profissional ou serviço" style={ui.campo} value={texto}
      onChangeText={setTexto} onSubmitEditing={buscar} placeholder="Ex.: Troca de torneira" returnKeyType="search" />
    <Acao texto="Buscar" onPress={buscar} />

    <Pressable accessibilityRole="button" accessibilityState={{ expanded: filtrosAbertos }} onPress={() => setFiltrosAbertos(!filtrosAbertos)} style={ui.card}>
      <Text style={ui.rotulo}>{filtrosAbertos ? "Recolher filtros" : "Filtrar por serviço"}</Text>
    </Pressable>
    {filtrosAbertos && <View style={{ gap: 8 }}>
    <Text style={ui.rotulo}>Tipo de trabalho</Text>
    {[{ id: "" as const, nome: "Todos" }, ...IDS_CATEGORIAS.map(id => ({ id, nome: CATEGORIAS[id].nome }))].map(cat => {
      const ativo = filtro.categoria === cat.id;
      return <Pressable key={cat.id || "todos"} accessibilityRole="button" accessibilityState={{ selected: ativo }}
        style={[ui.card, ativo && ui.selecionado]}
        onPress={() => setFiltro({ busca: texto.trim(), categoria: ativo && cat.id ? "" : cat.id, subcategoria: "" })}>
        <Text>{cat.nome}</Text>
      </Pressable>;
    })}
    {!!filtro.categoria && <>
      <Text style={ui.rotulo}>Área de serviço</Text>
      {[{ id: "", nome: "Todas" }, ...CATEGORIAS[filtro.categoria].tipos].map(tipo => {
        const ativo = filtro.subcategoria === tipo.id;
        return <Pressable key={tipo.id || "todas"} accessibilityRole="button" accessibilityState={{ selected: ativo }}
          style={[ui.card, ativo && ui.selecionado]}
          onPress={() => setFiltro({ ...filtro, busca: texto.trim(), subcategoria: ativo ? "" : tipo.id })}>
          <Text>{tipo.nome}</Text>
        </Pressable>;
      })}
    </>}
    </View>}
    {!!trilha && <>
      <Text style={ui.rotulo}>Mostrando: {trilha}</Text>
      <Acao texto="Limpar filtros" onPress={limpar} />
    </>}

    {carregando ? <ActivityIndicator accessibilityLabel="Buscando profissionais" /> : erro ? <>
      <Text accessibilityRole="alert">{erro}</Text><Acao texto="Tentar novamente" onPress={() => setFiltro({ ...filtro })} />
    </> : lista.length === 0 ? <>
      <Text>Nenhum profissional encontrado para {[filtro.busca, trilha].filter(Boolean).join(" · ") || "todos os serviços"}.</Text>
      <Acao texto="Ver todos os profissionais" onPress={limpar} />
    </> : lista.map(p => <View key={p.id} style={ui.card}>
      <Text style={ui.rotulo}>{p.nome}</Text>
      <Text>{resumoAreas(p)}</Text>
      {p.servicos.length > 0 && <Text>{p.servicos.map(s => s.titulo).join(" · ")}</Text>}
      <Acao texto="Ver perfil" onPress={() => navigation.navigate("PerfilPublico", { id: p.id })} />
    </View>)}
    {pagina > 1 && <Acao texto="Página anterior" onPress={() => setPagina(pagina - 1)} />}
    {lista.length === 30 && !carregando && <Acao texto="Próxima página" onPress={() => setPagina(pagina + 1)} />}
    <Acao texto="Acompanhar meus pedidos" onPress={() => navigation.navigate("Login")} />
  </ScrollView>;
}
