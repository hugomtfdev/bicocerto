import { useState, useCallback } from "react";
import { Alert, Pressable, View, Text, FlatList, StyleSheet, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import type { ServiceRequest } from "../lib/types";
import { apiFetch } from "../lib/api";
import BottomMenu from "../components/BottomMenu";
import { tokens } from "../lib/design-tokens.generated";

const { cor, espaco, fonte, raio, sombra, sombraOffset, alvoToque } = tokens;

type Props = NativeStackScreenProps<RootStackParamList, "MinhasSolicitacoes">;

// Menu do contratante: Solicitar e Histórico.
const MENU_CONTRATANTE = [
  { screen: "SolicitarServico" as const, label: "Solicitar" },
  { screen: "MinhasSolicitacoes" as const, label: "Histórico" },
];

export default function MinhasSolicitacoesScreen(_props: Props) {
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
              {(item.status === "pendente" || item.status === "aceito") && <Pressable accessibilityRole="button"
                disabled={!!atualizando} style={styles.cancelar} onPress={() => Alert.alert("Cancelar pedido?",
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
  wrapper: { flex: 1, backgroundColor: cor.creme },
  content: { flex: 1, paddingTop: espaco[16], paddingHorizontal: espaco[20] },
  title: { fontSize: fonte.titulo, fontWeight: "600" },
  subtitle: { color: cor.secundario, marginTop: espaco[2], marginBottom: espaco[12] },
  erro: { borderLeftWidth: espaco[4], borderLeftColor: cor.recusado, paddingLeft: espaco[8], color: cor.texto, fontSize: fonte.menor, marginBottom: espaco[8] },
  flatList: { flex: 1 },
  listContent: { paddingBottom: espaco[24], gap: espaco[10] },
  vazio: { color: cor.secundario, fontSize: fonte.menor, textAlign: "center", marginTop: espaco[32] },
  card: {
    ...sombra,
    shadowOffset: sombraOffset,
    borderWidth: 1,
    borderColor: cor.borda,
    borderRadius: raio.card,
    padding: espaco[14],
    backgroundColor: cor.branco,
  },
  cancelar: { minHeight: alvoToque, justifyContent: "center", paddingVertical: espaco[14] },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  status: { fontSize: fonte.menor, fontWeight: "700", color: cor.secundario },
  data: { fontSize: fonte.menor, color: cor.secundario },
  categoria: { fontSize: fonte.menor, fontWeight: "600", marginTop: espaco[6] },
  descricao: { fontSize: fonte.menor, color: cor.secundario, marginTop: espaco[2] },
});
