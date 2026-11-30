import { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import type { ServiceCategory, WorkerProfile } from "../lib/types";
import { apiFetch } from "../lib/api";
import { CATEGORIAS, areasDoTrabalhador, nomeTipo, resumoAreas } from "../lib/categorias";
import BottomMenu from "../components/BottomMenu";
import { ui } from "../lib/ui";

export default function SolicitarServicoScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, "SolicitarServico">) {
  const [categoria, setCategoria] = useState<ServiceCategory>("manutencao_residencial");
  const [subcategoria, setSubcategoria] = useState("eletrica");
  const selecionado = route.params.profissional;
  const [perfil, setPerfil] = useState<WorkerProfile | null>(null);
  const [erroPerfil, setErroPerfil] = useState<string | null>(null);
  const [tentativaPerfil, setTentativaPerfil] = useState(0);
  const [servicoId, setServicoId] = useState<string | null>(null);
  const [descricao, setDescricao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const envioEmCurso = useRef(false);

  useEffect(() => {
    setPerfil(null);
    setErroPerfil(null);
    setServicoId(null);
    if (!selecionado) return;

    const controller = new AbortController();
    apiFetch<WorkerProfile>(`/api/workers/${selecionado}`, { signal: controller.signal })
      .then((dados) => {
        if (controller.signal.aborted) return;
        setPerfil(dados);
        setServicoId(dados.servicos[0]?.id ?? null);
        const inicial = dados.categorias[0];
        setCategoria(inicial);
        setSubcategoria(tiposDaCategoria(dados, inicial)[0].id);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setErroPerfil(err instanceof Error ? err.message : "Erro ao abrir o perfil.");
      });
    return () => controller.abort();
  }, [selecionado, tentativaPerfil]);

  const perfilSelecionado = perfil?.id === selecionado ? perfil : null;

  // Áreas que o trabalhador atende dentro da categoria (perfil antigo: todas da categoria).
  function tiposDaCategoria(dados: WorkerProfile, cat: ServiceCategory) {
    const atendidas = areasDoTrabalhador(dados);
    const daCategoria = CATEGORIAS[cat].tipos.filter((t) => atendidas.includes(t.id));
    return daCategoria.length > 0 ? daCategoria : CATEGORIAS[cat].tipos;
  }

  async function enviar() {
    if (!perfilSelecionado || envioEmCurso.current) return;
    if (descricao.trim().length < 10) { setErro("Descreva a demanda com pelo menos 10 caracteres."); return; }
    envioEmCurso.current = true;
    setEnviando(true); setErro(null);
    try {
      await apiFetch("/api/service-requests", { method: "POST", body: JSON.stringify({
        trabalhador_id: perfilSelecionado.id,
        descricao: descricao.trim(),
        ...(servicoId ? { servico_id: servicoId } : { categoria, subcategoria }),
      }) });
      setDescricao("");
      navigation.reset({ index: 0, routes: [{ name: "MinhasSolicitacoes" }] });
    } catch (err) { setErro(err instanceof Error ? err.message : "Erro ao enviar pedido."); }
    finally { envioEmCurso.current = false; setEnviando(false); }
  }

  return <View style={ui.tela}>
    <ScrollView contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled">
      <Text style={ui.titulo}>Solicitar serviço</Text>
      {selecionado && !perfilSelecionado && (erroPerfil ? <>
        <Text accessibilityRole="alert" style={ui.erro}>{erroPerfil}</Text>
        <Pressable accessibilityRole="button" style={ui.card} onPress={() => setTentativaPerfil((n) => n + 1)}>
          <Text>Tentar abrir perfil novamente</Text>
        </Pressable>
      </> : <ActivityIndicator accessibilityLabel="Carregando perfil e catálogo" />)}
      {perfilSelecionado && <>
        <View style={ui.card}>
          <Text style={ui.rotulo}>{perfilSelecionado.nome}</Text>
          <Text>{perfilSelecionado.cidade}</Text>
          <Text>{resumoAreas(perfilSelecionado)}</Text>
          {!!perfilSelecionado.bio && <Text>{perfilSelecionado.bio}</Text>}
        </View>
        <Text style={ui.rotulo}>Catálogo de {perfilSelecionado.nome}</Text>
        {perfilSelecionado.servicos.length === 0 && <Text>Nenhuma oferta cadastrada.</Text>}
        {perfilSelecionado.servicos.map((servico) => <Pressable
          key={servico.id}
          accessibilityRole="radio"
          accessibilityState={{ checked: servicoId === servico.id }}
          disabled={enviando}
          style={[ui.card, servicoId === servico.id && ui.selecionado]}
          onPress={() => { setServicoId(servico.id); setErro(null); }}
        >
          <Text style={ui.rotulo}>{servico.titulo}</Text>
          <Text>{nomeTipo(servico.categoria, servico.subcategoria)}</Text>
          {!!servico.descricao && <Text>{servico.descricao}</Text>}
        </Pressable>)}
        <Pressable accessibilityRole="radio" accessibilityState={{ checked: servicoId === null }} disabled={enviando}
          style={[ui.card, servicoId === null && ui.selecionado]} onPress={() => { setServicoId(null); setErro(null); }}>
          <Text>Outro serviço desta categoria</Text>
        </Pressable>
        {servicoId === null && <>
          <Text style={ui.rotulo}>Categoria</Text>
          {perfilSelecionado.categorias.map(c => <Pressable key={c} accessibilityRole="radio" accessibilityState={{ checked: categoria === c }}
            disabled={enviando} style={[ui.card, categoria === c && ui.selecionado]}
            onPress={() => { setCategoria(c); setSubcategoria(tiposDaCategoria(perfilSelecionado, c)[0].id); }}><Text>{CATEGORIAS[c].nome}</Text></Pressable>)}
          <Text style={ui.rotulo}>Tipo de serviço</Text>
          {tiposDaCategoria(perfilSelecionado, categoria).map((tipo) => <Pressable key={tipo.id} accessibilityRole="radio"
            accessibilityState={{ checked: subcategoria === tipo.id }} disabled={enviando}
            style={[ui.card, subcategoria === tipo.id && ui.selecionado]} onPress={() => setSubcategoria(tipo.id)}>
            <Text>{tipo.nome}</Text>
          </Pressable>)}
        </>}
        <Text style={ui.rotulo}>Descreva o que precisa</Text>
        <TextInput accessibilityLabel="Descrição da demanda" style={[ui.campo, { minHeight: 100, textAlignVertical: "top" }]}
          value={descricao} onChangeText={setDescricao} multiline editable={!enviando} maxLength={3000}
          placeholder="Ex.: preciso trocar a torneira da cozinha que está vazando." />
        {erro && <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>}
        <Pressable accessibilityRole="button" style={ui.botao} disabled={enviando} onPress={enviar}>
          <Text style={ui.textoBotao}>{enviando ? "Enviando…" : "Enviar pedido"}</Text>
        </Pressable>
        <Text style={ui.rotulo}>Avaliações do profissional</Text>
        {perfilSelecionado.avaliacoes.length === 0 && <Text>Ainda sem avaliações.</Text>}
        {perfilSelecionado.avaliacoes.map((avaliacao, indice) => <View key={`${avaliacao.criado_em}-${indice}`} style={ui.card}>
          <Text style={ui.rotulo}>Nota {avaliacao.nota} de 5</Text>
          {!!avaliacao.comentario && <Text>{avaliacao.comentario}</Text>}
          <Text>{new Date(avaliacao.criado_em).toLocaleDateString("pt-BR")}</Text>
        </View>)}
      </>}
      {!perfilSelecionado && erro && <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>}
    </ScrollView>
    <BottomMenu activeScreen="SolicitarServico" items={[
      { screen: "Mural", label: "Encontrar profissional" }, { screen: "MinhasSolicitacoes", label: "Meus pedidos" },
    ]} />
  </View>;
}
