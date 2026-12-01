import { cores } from "../lib/ui";
import { useCallback, useRef, useState } from "react";
import { Alert, View, Text, FlatList, Pressable, StyleSheet, RefreshControl } from "react-native";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { CATEGORIAS, nomeTipo } from "../lib/categorias";
import { ROTULO_STATUS, podeAbrirConversa, type ServiceRequest, type ServiceRequestStatus } from "../lib/types";
import { apiFetch } from "../lib/api";
import { usePedidosTempoReal } from "../lib/realtime";
import Acao from "../components/Acao";
import BottomMenu from "../components/BottomMenu";

type Props = NativeStackScreenProps<RootStackParamList, "PainelTrabalhador">;

const MENU_TRABALHADOR = [
  { screen: "PainelTrabalhador" as const, label: "Painel" },
  { screen: "MeuPerfil" as const, label: "Meu perfil" },
];

const PROXIMO_STATUS: Partial<Record<ServiceRequestStatus, { next: ServiceRequestStatus; label: string }>> = {
  pendente: { next: "aceito", label: "Aceitar pedido" },
  aceito: { next: "em_andamento", label: "Iniciar serviço" },
  em_andamento: { next: "concluido", label: "Concluir serviço" },
};

export default function PainelTrabalhadorScreen({ navigation }: Props) {
  const isFocused = useIsFocused();
  const [pedidos, setPedidos] = useState<ServiceRequest[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizandoLista, setAtualizandoLista] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState<string | null>(null);
  const jaCarregouRef = useRef(false);
  const requisicaoSeqRef = useRef(0);

  const carregar = useCallback(async (modo: "inicial" | "manual" | "silencioso" = "inicial") => {
    const seq = ++requisicaoSeqRef.current;
    if (modo === "inicial") setCarregando(true);
    if (modo === "manual") setAtualizandoLista(true);
    try {
      const data = await apiFetch<ServiceRequest[]>("/api/service-requests/worker-panel");
      if (seq !== requisicaoSeqRef.current) return;
      setPedidos(data);
      setErro(null);
      jaCarregouRef.current = true;
    } catch (err) {
      if (seq !== requisicaoSeqRef.current) return;
      if (modo !== "silencioso") {
        setErro(err instanceof Error ? err.message : "Erro ao carregar solicitações.");
      }
    } finally {
      if (seq === requisicaoSeqRef.current) {
        setCarregando(false);
        setAtualizandoLista(false);
      }
    }
  }, []);

  // Recarrega toda vez que a tela ganha foco (ex.: voltando de outra tela),
  // sem piscar o estado de carregamento quando já existem dados em tela.
  useFocusEffect(
    useCallback(() => {
      void carregar(jaCarregouRef.current ? "silencioso" : "inicial");
    }, [carregar])
  );

  const atualizarSilencioso = useCallback(() => {
    void carregar("silencioso");
  }, [carregar]);

  usePedidosTempoReal({
    papel: "trabalhador",
    ativo: isFocused,
    onAtualizar: atualizarSilencioso,
  });

  async function avancarStatus(id: string, next: ServiceRequestStatus) {
    if (atualizando) return;
    setAtualizando(id); setErro(null);
    try {
      const atualizado = await apiFetch<ServiceRequest>(`/api/service-requests/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      setPedidos((atuais) => {
        const atualizados = atuais.map((item) =>
          item.id === id
            ? { ...item, status: atualizado.status, atualizado_em: atualizado.atualizado_em }
            : item
        );
        return [
          ...atualizados.filter((p) => p.status === "pendente"),
          ...atualizados.filter((p) => p.status !== "pendente"),
        ];
      });
      void carregar("silencioso");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao atualizar status.");
    } finally {
      setAtualizando(null);
    }
  }

  function confirmarEncerramento(id: string, status: "recusado" | "concluido") {
    const recusar = status === "recusado";
    Alert.alert(recusar ? "Recusar este pedido?" : "O serviço terminou?",
      recusar ? "Este pedido será encerrado." : "Ao concluir, o cliente poderá avaliar o serviço.",
      [{ text: "Voltar", style: "cancel" }, {
        text: recusar ? "Recusar pedido" : "Concluir serviço",
        onPress: () => avancarStatus(id, status),
      }]);
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.content}>
      <FlatList
        ListHeaderComponent={<View>
          <Text accessibilityRole="header" style={styles.title}>Painel do trabalhador</Text>
          <Text style={styles.subtitle}>Aceite o pedido para conversar com o cliente e combinar o serviço.</Text>
          {erro && <><Text accessibilityRole="alert" style={styles.erro}>{erro}</Text>
            <Acao texto="Tentar novamente" onPress={() => void carregar("inicial")} /></>}
          {carregando && <Text accessibilityLiveRegion="polite">Carregando pedidos…</Text>}
        </View>}
        data={pedidos}
        style={{ flex: 1 }}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={atualizandoLista} onRefresh={() => void carregar("manual")} />}
        ListEmptyComponent={
          !carregando && !erro ? <View><Text style={styles.vazio}>Seus pedidos aparecerão aqui. Comece publicando um serviço que você faz.</Text>
            <Acao texto="Adicionar serviço" onPress={() => navigation.navigate("MeuPerfil")} /></View> : null
        }
        renderItem={({ item }) => {
          const acao = PROXIMO_STATUS[item.status];
          const meuId = item.trabalhador_id;
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.status}>{ROTULO_STATUS[item.status]}</Text>
                <Text style={styles.data}>{new Date(item.criado_em).toLocaleDateString("pt-BR")}</Text>
              </View>
              <Text style={styles.categoria}>
                {item.servico?.titulo ?? nomeTipo(item.categoria, item.subcategoria)} · {CATEGORIAS[item.categoria].nome}
              </Text>
              <Text style={styles.descricao}>{item.descricao}</Text>
              <Text>Contratante: {item.contratante?.nome ?? "Não informado"}</Text>

              {meuId && podeAbrirConversa(item.status) && (
                <Pressable accessibilityRole="button" style={styles.conversa} onPress={() =>
                  navigation.navigate("ConversaPedido", { pedidoId: item.id, meuId })
                }>
                  <Text style={styles.conversaTexto}>Abrir conversa</Text>
                </Pressable>
              )}

              {acao && (
                <Pressable accessibilityRole="button" disabled={!!atualizando} style={styles.button} onPress={() => acao.next === "concluido" ? confirmarEncerramento(item.id, "concluido") : avancarStatus(item.id, acao.next)}>
                  <Text style={styles.buttonText}>{atualizando === item.id ? "Salvando..." : acao.label}</Text>
                </Pressable>
              )}
              {item.status === "pendente" && <Pressable accessibilityRole="button" disabled={!!atualizando}
                style={styles.conversa} onPress={() => confirmarEncerramento(item.id, "recusado")}>
                <Text style={styles.conversaTexto}>Recusar pedido</Text></Pressable>}
            </View>
          );
        }}
      />
      </View>
      <BottomMenu items={MENU_TRABALHADOR} activeScreen="PainelTrabalhador" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: cores.fundo },
  content: { flex: 1, paddingTop: 16, paddingHorizontal: 20 },
  title: { fontSize: 26, fontWeight: "600" },
  subtitle: { color: "#71717a", marginTop: 2, marginBottom: 12 },
  erro: { color: "#dc2626", fontSize: 13, marginBottom: 8 },
  list: { paddingBottom: 24, gap: 10 },
  vazio: { color: "#71717a", fontSize: 13, textAlign: "center", marginTop: 32 },
  card: { borderWidth: 1, borderColor: "#e4e4e7", borderRadius: 12, padding: 14, backgroundColor: "#fff" },
  cardHeader: { flexDirection: "row", flexWrap: "wrap", gap: 4, justifyContent: "space-between", alignItems: "center" },
  status: { fontSize: 15, fontWeight: "700", color: cores.acao, flexShrink: 1 },
  data: { fontSize: 14, color: "#52525b" },
  categoria: { fontSize: 14, fontWeight: "600", marginTop: 6 },
  descricao: { fontSize: 16, color: "#27272a", marginTop: 2 },
  conversa: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  conversaTexto: { color: cores.acao, fontWeight: "600" },
  button: {
    marginTop: 10,
    alignSelf: "flex-start",
    minHeight: 48,
    justifyContent: "center",
    backgroundColor: cores.acao,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
