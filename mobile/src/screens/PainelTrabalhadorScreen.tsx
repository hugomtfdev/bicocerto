import { useCallback, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { podeAbrirConversa, type ServiceRequest, type ServiceRequestStatus } from "../lib/types";
import { apiFetch } from "../lib/api";
import BottomMenu from "../components/BottomMenu";

type Props = NativeStackScreenProps<RootStackParamList, "PainelTrabalhador">;

// Menu do trabalhador: Painel
const MENU_TRABALHADOR = [
  { screen: "PainelTrabalhador" as const, label: "Painel" },
];

const PROXIMO_STATUS: Partial<Record<ServiceRequestStatus, { next: ServiceRequestStatus; label: string }>> = {
  pendente: { next: "aceito", label: "Aceitar" },
  aceito: { next: "em_andamento", label: "Iniciar" },
  em_andamento: { next: "concluido", label: "Concluir" },
};

export default function PainelTrabalhadorScreen({ navigation }: Props) {
  const [pedidos, setPedidos] = useState<ServiceRequest[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState<string | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      const data = await apiFetch<ServiceRequest[]>("/api/service-requests/worker-panel");
      setPedidos(data);
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar solicitações.");
    } finally {
      setCarregando(false);
    }
  }

  // Recarrega toda vez que a tela ganha foco (ex.: voltando de outra tela),
  // não só na primeira montagem.
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [])
  );

  async function avancarStatus(id: string, next: ServiceRequestStatus) {
    if (atualizando) return;
    setAtualizando(id); setErro(null);
    try {
      await apiFetch(`/api/service-requests/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      await carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao atualizar status.");
    } finally {
      setAtualizando(null);
    }
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.content}>
        <Text style={styles.title}>Painel do trabalhador</Text>
      <Text style={styles.subtitle}>Pedidos enviados para você. Puxe a lista para atualizar.</Text>

      {erro && <Text style={styles.erro}>{erro}</Text>}

      <FlatList
        data={pedidos}
        style={{ flex: 1 }}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregar} />}
        ListEmptyComponent={
          !carregando ? <Text style={styles.vazio}>Nenhuma solicitação disponível no momento.</Text> : null
        }
        renderItem={({ item }) => {
          const acao = PROXIMO_STATUS[item.status];
          const meuId = item.trabalhador_id;
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.status}>{item.status.replaceAll("_", " ").toUpperCase()}</Text>
                <Text style={styles.data}>{new Date(item.criado_em).toLocaleDateString("pt-BR")}</Text>
              </View>
              <Text style={styles.categoria}>
                {item.categoria.replaceAll("_", " ")} · {item.subcategoria.replaceAll("_", " ")}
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
                <Pressable accessibilityRole="button" disabled={!!atualizando} style={styles.button} onPress={() => avancarStatus(item.id, acao.next)}>
                  <Text style={styles.buttonText}>{atualizando === item.id ? "Salvando..." : acao.label}</Text>
                </Pressable>
              )}
              {item.status === "pendente" && <Pressable accessibilityRole="button" disabled={!!atualizando}
                style={styles.button} onPress={() => avancarStatus(item.id, "recusado")}>
                <Text style={styles.buttonText}>Recusar</Text></Pressable>}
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
  wrapper: { flex: 1, backgroundColor: "#fafafa" },
  content: { flex: 1, paddingTop: 16, paddingHorizontal: 20 },
  title: { fontSize: 26, fontWeight: "600" },
  subtitle: { color: "#71717a", marginTop: 2, marginBottom: 12 },
  erro: { color: "#dc2626", fontSize: 13, marginBottom: 8 },
  list: { paddingBottom: 24, gap: 10 },
  vazio: { color: "#71717a", fontSize: 13, textAlign: "center", marginTop: 32 },
  card: { borderWidth: 1, borderColor: "#e4e4e7", borderRadius: 12, padding: 14, backgroundColor: "#fff" },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  status: { fontSize: 11, fontWeight: "700", color: "#71717a" },
  data: { fontSize: 11, color: "#a1a1aa" },
  categoria: { fontSize: 14, fontWeight: "600", marginTop: 6 },
  descricao: { fontSize: 13, color: "#52525b", marginTop: 2 },
  conversa: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  conversaTexto: { color: "#0f4c5c", fontWeight: "600" },
  button: {
    marginTop: 10,
    alignSelf: "flex-start",
    backgroundColor: "#18181b",
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  buttonText: { color: "#fff", fontSize: 12, fontWeight: "600" },
});
