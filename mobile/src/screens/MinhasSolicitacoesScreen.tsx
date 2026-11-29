import { useState, useCallback } from "react";
import { Alert, Pressable, View, Text, FlatList, StyleSheet, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { CATEGORIAS, nomeTipo } from "../lib/categorias";
import { ROTULO_STATUS, podeAbrirConversa, type ServiceRequest } from "../lib/types";
import { apiFetch } from "../lib/api";
import BottomMenu from "../components/BottomMenu";
import Acao from "../components/Acao";

type Props = NativeStackScreenProps<RootStackParamList, "MinhasSolicitacoes">;

// Menu do contratante: Solicitar e Histórico.
const MENU_CONTRATANTE = [
  { screen: "Mural" as const, label: "Encontrar profissional" },
  { screen: "MinhasSolicitacoes" as const, label: "Histórico" },
];

export default function MinhasSolicitacoesScreen({ navigation }: Props) {
  const [pedidos, setPedidos] = useState<ServiceRequest[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState<string | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      const data = await apiFetch<ServiceRequest[]>("/api/service-requests/mine");
      setPedidos(data);
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar solicitações.");
    } finally {
      setCarregando(false);
    }
  }

  async function cancelar(id: string) {
    if (atualizando) return;
    setAtualizando(id); setErro(null);
    try {
      await apiFetch(`/api/service-requests/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: "cancelado" }) });
      await carregar();
    } catch (err) { setErro(err instanceof Error ? err.message : "Erro ao cancelar."); }
    finally { setAtualizando(null); }
  }

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [])
  );

  return (
    <View style={styles.wrapper}>
      <View style={styles.content}>
        <Text style={styles.title}>Meus pedidos</Text>
        <Acao texto="Publicar pedido" onPress={() => navigation.navigate("ServicePostForm", undefined)} />
        <Acao texto="Minhas publicações" onPress={() => navigation.navigate("OpenServicePosts", { mode: "author" })} />
        <Text style={styles.subtitle}>
          Acompanhe o status dos serviços que você solicitou.
        </Text>

        {erro && <Text accessibilityRole="alert" style={styles.erro}>{erro}</Text>}

        <FlatList
          data={pedidos}
          keyExtractor={(item) => item.id}
          style={styles.flatList}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregar} />}
          ListEmptyComponent={
            !carregando ? (
              <Text style={styles.vazio}>
                Você ainda não solicitou nenhum serviço.
              </Text>
            ) : null
          }
          renderItem={({ item }) => {
            const avaliacao = Array.isArray(item.avaliacao) ? item.avaliacao[0] : item.avaliacao;
            return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.status}>
                  {ROTULO_STATUS[item.status]}
                </Text>
                <Text style={styles.data}>
                  {new Date(item.criado_em).toLocaleDateString("pt-BR")}
                </Text>
              </View>
              <Text style={styles.categoria}>
                {CATEGORIAS[item.categoria]?.nome ?? item.categoria} ·{" "}
                {nomeTipo(item.categoria, item.subcategoria)}
              </Text>
              <Text style={styles.descricao}>{item.descricao}</Text>
              <Text>Trabalhador: {item.trabalhador?.nome ?? "Não informado"}</Text>
              {podeAbrirConversa(item.status) && (
                <Pressable accessibilityRole="button" style={styles.conversa} onPress={() =>
                  navigation.navigate("ConversaPedido", { pedidoId: item.id, meuId: item.contratante_id })
                }>
                  <Text style={styles.conversaTexto}>Abrir conversa</Text>
                </Pressable>
              )}
              {avaliacao && <View style={{ marginTop: 10 }}>
                <Text>Sua avaliação: nota {avaliacao.nota} de 5</Text>
                {!!avaliacao.comentario && <Text>{avaliacao.comentario}</Text>}
              </View>}
              {item.status === "concluido" && item.trabalhador_id && !avaliacao && (
                <Pressable accessibilityRole="button" disabled={carregando} style={styles.conversa} onPress={() =>
                  navigation.navigate("AvaliarPedido", {
                    pedidoId: item.id,
                    nomeTrabalhador: item.trabalhador?.nome ?? "trabalhador do pedido",
                  })
                }>
                  <Text style={styles.conversaTexto}>Avaliar serviço</Text>
                </Pressable>
              )}
              {(item.status === "pendente" || item.status === "aceito") && <Pressable accessibilityRole="button"
                disabled={!!atualizando} style={{ paddingVertical: 14 }} onPress={() => Alert.alert("Cancelar pedido?",
                  "Essa ação encerra a solicitação.", [{ text: "Voltar", style: "cancel" },
                    { text: "Cancelar pedido", style: "destructive", onPress: () => cancelar(item.id) }])}>
                <Text>{atualizando === item.id ? "Cancelando..." : "Cancelar pedido"}</Text></Pressable>}
            </View>
            );
          }}
        />
      </View>

      <BottomMenu items={MENU_CONTRATANTE} activeScreen="MinhasSolicitacoes" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: "#faf7f2" },
  content: { flex: 1, paddingTop: 16, paddingHorizontal: 20 },
  title: { fontSize: 26, fontWeight: "600" },
  subtitle: { color: "#71717a", marginTop: 2, marginBottom: 12 },
  erro: { color: "#dc2626", fontSize: 13, marginBottom: 8 },
  flatList: { flex: 1 },
  listContent: { paddingBottom: 24, gap: 10 },
  vazio: { color: "#71717a", fontSize: 13, textAlign: "center", marginTop: 32 },
  card: {
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 12,
    padding: 14,
    backgroundColor: "#fff",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  status: { fontSize: 15, fontWeight: "700", color: "#0f4c5c", flexShrink: 1 },
  data: { fontSize: 14, color: "#52525b" },
  categoria: { fontSize: 14, fontWeight: "600", marginTop: 6 },
  descricao: { fontSize: 16, color: "#27272a", marginTop: 2 },
  conversa: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  conversaTexto: { color: "#0f4c5c", fontWeight: "600" },
});
