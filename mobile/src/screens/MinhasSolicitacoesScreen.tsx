import { useState, useCallback } from "react";
import { Alert, Pressable, View, Text, FlatList, StyleSheet, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { podeAbrirConversa, type ServiceRequest } from "../lib/types";
import { apiFetch } from "../lib/api";
import BottomMenu from "../components/BottomMenu";

type Props = NativeStackScreenProps<RootStackParamList, "MinhasSolicitacoes">;

// Menu do contratante: Solicitar e Histórico.
const MENU_CONTRATANTE = [
  { screen: "SolicitarServico" as const, label: "Solicitar" },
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
        <Text style={styles.title}>Minhas solicitações</Text>
        <Text style={styles.subtitle}>
          Acompanhe o status dos serviços que você solicitou.
        </Text>

        {erro && <Text style={styles.erro}>{erro}</Text>}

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
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.status}>
                  {item.status.replaceAll("_", " ").toUpperCase()}
                </Text>
                <Text style={styles.data}>
                  {new Date(item.criado_em).toLocaleDateString("pt-BR")}
                </Text>
              </View>
              <Text style={styles.categoria}>
                {item.categoria.replaceAll("_", " ")} ·{" "}
                {item.subcategoria.replaceAll("_", " ")}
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
              {(item.status === "pendente" || item.status === "aceito") && <Pressable accessibilityRole="button"
                disabled={!!atualizando} style={{ paddingVertical: 14 }} onPress={() => Alert.alert("Cancelar pedido?",
                  "Essa ação encerra a solicitação.", [{ text: "Voltar", style: "cancel" },
                    { text: "Cancelar pedido", style: "destructive", onPress: () => cancelar(item.id) }])}>
                <Text>{atualizando === item.id ? "Cancelando..." : "Cancelar pedido"}</Text></Pressable>}
            </View>
          )}
        />
      </View>

      <BottomMenu items={MENU_CONTRATANTE} activeScreen="MinhasSolicitacoes" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: "#fafafa" },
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
  status: { fontSize: 11, fontWeight: "700", color: "#71717a" },
  data: { fontSize: 11, color: "#a1a1aa" },
  categoria: { fontSize: 14, fontWeight: "600", marginTop: 6 },
  descricao: { fontSize: 13, color: "#52525b", marginTop: 2 },
  conversa: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  conversaTexto: { color: "#0f4c5c", fontWeight: "600" },
});
