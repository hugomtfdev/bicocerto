import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Share, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import Acao from "../components/Acao";
import PreferenciaWhatsApp from "../components/PreferenciaWhatsApp";
import SeletorAreasServico from "../components/SeletorAreasServico";
import BottomMenu from "../components/BottomMenu";
import { apiFetch } from "../lib/api";
import { CATEGORIAS, IDS_CATEGORIAS, areasDoTrabalhador, nomeTipo } from "../lib/categorias";
import type { ServiceCategory, WorkerProfile, WorkerService } from "../lib/types";
import { ui } from "../lib/ui";

const MENU_TRABALHADOR = [
  { screen: "PainelTrabalhador" as const, label: "Painel" },
  { screen: "MeuPerfil" as const, label: "Meu perfil" },
];

export default function MeuPerfilScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "MeuPerfil">) {
  const [editando, setEditando] = useState("");
  const [detalhes, setDetalhes] = useState("");
  const [perfil, setPerfil] = useState<WorkerProfile | null>(null);
  const [bio, setBio] = useState("");
  const [categorias, setCategorias] = useState<ServiceCategory[]>([]);
  const [subcategorias, setSubcategorias] = useState<string[]>([]);
  const [semAreasSalvas, setSemAreasSalvas] = useState(false);
  const [errosAreas, setErrosAreas] = useState<{ categorias?: string; subcategorias?: string }>({});
  const [categoria, setCategoria] = useState<ServiceCategory>("manutencao_residencial");
  const [subcategoria, setSubcategoria] = useState("eletrica");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [alteracao, setAlteracao] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmacao, setConfirmacao] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const alteracaoEmCurso = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };

    async function carregar() {
      setCarregando(true);
      setErro(null);
      try {
        const conta = await apiFetch<{ id: string; role: string }>("/api/users/me", options);
        if (controller.signal.aborted) return;
        if (conta.role !== "trabalhador") throw new Error("Apenas trabalhadores podem editar o catálogo.");
        const dados = await apiFetch<WorkerProfile>(`/api/workers/${conta.id}`, options);
        if (controller.signal.aborted) return;
        setPerfil(dados);
        setBio(dados.bio ?? "");
        setCategorias(dados.categorias);
        const areas = areasDoTrabalhador(dados);
        setSubcategorias(areas);
        setSemAreasSalvas((dados.subcategorias ?? []).length === 0);
        // O formulário de novo serviço já começa na área do próprio trabalhador.
        const cat = dados.categorias.find((c) => CATEGORIAS[c].tipos.some((t) => areas.includes(t.id))) ?? dados.categorias[0];
        if (cat) {
          setCategoria(cat);
          setSubcategoria(areas.find((a) => CATEGORIAS[cat].tipos.some((t) => t.id === a)) ?? CATEGORIAS[cat].tipos[0].id);
        }
      } catch (err) {
        if (!controller.signal.aborted) setErro(err instanceof Error ? err.message : "Erro ao carregar seu perfil.");
      } finally {
        if (!controller.signal.aborted) setCarregando(false);
      }
    }

    void carregar();
    return () => controller.abort();
  }, [tentativa]);

  async function alterar(chave: string, mensagem: string, executar: () => Promise<void>) {
    if (alteracaoEmCurso.current) return;
    alteracaoEmCurso.current = true;
    setAlteracao(chave);
    setErro(null);
    setConfirmacao(null);
    try {
      await executar();
      setConfirmacao(mensagem);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar a alteração.");
    } finally {
      alteracaoEmCurso.current = false;
      setAlteracao(null);
    }
  }

  function salvarPerfil() {
    setErrosAreas({});
    if (categorias.length === 0) {
      setConfirmacao(null);
      setErrosAreas({ categorias: "Marque pelo menos um tipo de trabalho que você faz." });
      return;
    }
    const semArea = IDS_CATEGORIAS.find((id) => categorias.includes(id) && !CATEGORIAS[id].tipos.some((t) => subcategorias.includes(t.id)));
    if (semArea) {
      setConfirmacao(null);
      setErrosAreas({ subcategorias: `Escolha pelo menos uma área em ${CATEGORIAS[semArea].nome}.` });
      return;
    }
    void alterar("perfil", "Perfil atualizado.", async () => {
      const salvo = await apiFetch<Pick<WorkerProfile, "bio" | "categorias" | "subcategorias">>("/api/workers/me", {
        method: "PUT",
        body: JSON.stringify({ bio: bio.trim() || null, categorias, subcategorias }),
      });
      setBio(salvo.bio ?? "");
      setCategorias(salvo.categorias);
      setSubcategorias(salvo.subcategorias);
      setSemAreasSalvas(false);
    });
  }

  function publicarServico() {
    if (titulo.trim().length < 3) {
      setConfirmacao(null);
      setErro("Informe um nome de serviço com pelo menos 3 caracteres.");
      return;
    }
    void alterar("publicar", "Seu serviço foi publicado.", async () => {
      const servico = await apiFetch<WorkerService>("/api/workers/me/services", {
        method: "POST",
        body: JSON.stringify({ categoria, subcategoria, titulo: titulo.trim(), descricao: descricao.trim() || null }),
      });
      setPerfil((atual) => atual && { ...atual, servicos: [...atual.servicos, servico] });
      setTitulo("");
      setDescricao("");
    });
  }

  function confirmarRemocao(servico: WorkerService) {
    Alert.alert("Remover serviço?", `“${servico.titulo}” sairá do seu catálogo.`, [
      { text: "Voltar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: () => alterar(servico.id, "Serviço removido do catálogo.", async () => {
          await apiFetch(`/api/workers/me/services/${servico.id}`, { method: "DELETE" });
          setPerfil((atual) => atual && { ...atual, servicos: atual.servicos.filter((item) => item.id !== servico.id) });
        }),
      },
    ]);
  }

  const ocupado = alteracao !== null;

  return <View style={ui.tela}>
    <ScrollView contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled">
      <Text style={ui.titulo}>Meu perfil</Text>
      {carregando && <ActivityIndicator accessibilityLabel="Carregando perfil" />}
      {perfil && <>
        <Text style={ui.rotulo}>{perfil.nome}</Text>
        <Text>{perfil.cidade}</Text>
        <Text>{perfil.nota_media === null ? "Sem avaliações" : `Nota ${perfil.nota_media} de 5 · ${perfil.total_avaliacoes} avaliações`}</Text>

        <Text accessibilityRole="header" style={ui.titulo}>Adicionar serviço</Text>
        <Text style={ui.rotulo}>Nome do serviço</Text>
        <TextInput accessibilityLabel="Nome do serviço" placeholder="Ex.: Troca de torneira" style={ui.campo} value={titulo}
          onChangeText={setTitulo} editable={!ocupado} maxLength={80} />
        <Text style={ui.rotulo}>Descrição do serviço (opcional)</Text>
        <TextInput accessibilityLabel="Descrição do serviço (opcional)" placeholder="Descrição (opcional)"
          style={ui.campo} value={descricao} onChangeText={setDescricao} editable={!ocupado} multiline maxLength={300} />
        <Text style={ui.rotulo}>Categoria da oferta</Text>
        {IDS_CATEGORIAS.map((id) => <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: categoria === id }}
          disabled={ocupado} style={[ui.card, categoria === id && ui.selecionado]} onPress={() => {
            if (id === categoria) return;
            setCategoria(id);
            setSubcategoria(CATEGORIAS[id].tipos[0].id);
          }}>
          <Text>{CATEGORIAS[id].nome}</Text>
        </Pressable>)}
        <Text style={ui.rotulo}>Tipo de serviço</Text>
        {CATEGORIAS[categoria].tipos.map((tipo) => <Pressable key={tipo.id} accessibilityRole="radio"
          accessibilityState={{ checked: subcategoria === tipo.id }} disabled={ocupado}
          style={[ui.card, subcategoria === tipo.id && ui.selecionado]} onPress={() => setSubcategoria(tipo.id)}>
          <Text>{tipo.nome}</Text>
        </Pressable>)}
        <Pressable accessibilityRole="button" style={ui.botao} disabled={ocupado} onPress={publicarServico}>
          <Text style={ui.textoBotao}>{alteracao === "publicar" ? "Publicando…" : "Publicar serviço"}</Text>
        </Pressable>
        <Acao texto="Ver como ficou" onPress={() => navigation.navigate("PerfilPublico", { id: perfil.id })} />
        <Acao texto="Compartilhar meu perfil" onPress={() => {
          const base = process.env.EXPO_PUBLIC_WEB_URL || "https://bicocerto.vercel.app";
          const url = new URL("/trabalhadores/" + perfil.id, base).href;
          Share.share({ message: url }).catch(() => setErro("Não foi possível compartilhar. Tente novamente."));
        }} />
        <PreferenciaWhatsApp inicial={perfil.prefere_whatsapp === true} />

        <Text style={ui.rotulo}>Apresentação</Text>
        <TextInput accessibilityLabel="Apresentação" style={ui.campo} value={bio} onChangeText={setBio}
          editable={!ocupado} multiline maxLength={500} />
        {semAreasSalvas && <Text accessibilityLiveRegion="polite" style={ui.rotulo}>
          Escolha abaixo o que você faz. Assim os moradores encontram você mais fácil na busca.
        </Text>}
        <SeletorAreasServico categorias={categorias} subcategorias={subcategorias} desabilitado={ocupado}
          onChange={(novasCategorias, novasAreas) => { setCategorias(novasCategorias); setSubcategorias(novasAreas); setErrosAreas({}); }}
          erroCategorias={errosAreas.categorias} erroSubcategorias={errosAreas.subcategorias} />
        <Pressable accessibilityRole="button" style={ui.botao} disabled={ocupado} onPress={salvarPerfil}>
          <Text style={ui.textoBotao}>{alteracao === "perfil" ? "Salvando…" : "Salvar perfil"}</Text>
        </Pressable>

        <Text style={ui.titulo}>Meu catálogo</Text>
        {perfil.servicos.length === 0 && <Text>Você ainda não publicou serviços.</Text>}
        {perfil.servicos.map((servico) => <View key={servico.id} style={ui.card}>
          <Text style={ui.rotulo}>{servico.titulo}</Text>
          <Text>{nomeTipo(servico.categoria, servico.subcategoria)}</Text>
          {!!servico.descricao && <Text>{servico.descricao}</Text>}
          {editando === servico.id ? <>
            <Text style={ui.rotulo}>Descrição de {servico.titulo}</Text>
            <TextInput accessibilityLabel="Descrição do serviço" style={ui.campo} multiline maxLength={300}
              editable={!ocupado} value={detalhes} onChangeText={setDetalhes} />
            <Acao texto="Salvar descrição" disabled={ocupado} onPress={() => alterar("descricao", "Descrição salva.", async () => {
              const salvo = await apiFetch<WorkerService>("/api/workers/me/services/" + servico.id, {
                method: "PATCH", body: JSON.stringify({ descricao: detalhes }),
              });
              setPerfil(p => p && { ...p, servicos: p.servicos.map(s => s.id === salvo.id ? salvo : s) });
              setEditando("");
            })} />
            <Acao texto="Cancelar edição" disabled={ocupado} onPress={() => setEditando("")} />
          </> : <Acao texto="Editar descrição" disabled={ocupado} onPress={() => { setEditando(servico.id); setDetalhes(servico.descricao ?? ""); }} />}
          <Pressable accessibilityRole="button" accessibilityLabel={`Remover ${servico.titulo}`} disabled={ocupado}
            style={ui.campo} onPress={() => confirmarRemocao(servico)}>
            <Text style={ui.erro}>{alteracao === servico.id ? "Removendo…" : "Remover serviço"}</Text>
          </Pressable>
        </View>)}


      </>}
      {!carregando && !perfil && <Pressable accessibilityRole="button" style={ui.botao}
        onPress={() => setTentativa((numero) => numero + 1)}>
        <Text style={ui.textoBotao}>Tentar novamente</Text>
      </Pressable>}
    </ScrollView>
    {(erro || confirmacao) && <View style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
      {erro && <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>}
      {confirmacao && <Text accessibilityLiveRegion="polite">{confirmacao}</Text>}
    </View>}
    <BottomMenu items={MENU_TRABALHADOR} activeScreen="MeuPerfil" />
  </View>;
}
