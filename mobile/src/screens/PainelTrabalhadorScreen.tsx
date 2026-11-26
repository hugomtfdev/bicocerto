import { useCallback, useState } from "react";
import { View, FlatList, StyleSheet, RefreshControl } from "react-native";
import { Texto as Text, Acao as Pressable } from "../components/Controles";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import type { ServiceRequest, ServiceRequestStatus } from "../lib/types";
import { apiFetch } from "../lib/api";
import BottomMenu from "../components/BottomMenu";
import { tokens } from "../lib/design-tokens.generated";
import EtiquetaStatus from "../components/EtiquetaStatus";
import Icone, { type NomeIcone } from "../components/Icone";

const { cor, espaco, fonte, raio, sombra, sombraOffset, alvoToque } = tokens;

type Props = NativeStackScreenProps<RootStackParamList, "PainelTrabalhador">;

// Menu do trabalhador: Painel
const MENU_TRABALHADOR = [
  { screen: "PainelTrabalhador" as const, label: "Painel" },
];

const PROXIMO_STATUS: Partial<Record<ServiceRequestStatus, { next: ServiceRequestStatus; label: string; icone: NomeIcone }>> = {
  pendente: { next: "aceito", label: "Aceitar", icone: "check" },
  aceito: { next: "em_andamento", label: "Iniciar", icone: "wrench" },
  em_andamento: { next: "concluido", label: "Concluir", icone: "check-check" },
};

export default function PainelTrabalhadorScreen(_props: Props) {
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
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <EtiquetaStatus status={item.status} />
                <Text style={styles.data}>{new Date(item.criado_em).toLocaleDateString("pt-BR")}</Text>
              </View>
              <Text style={styles.categoria}>
                {item.categoria.replaceAll("_", " ")} · {item.subcategoria.replaceAll("_", " ")}
              </Text>
              <Text style={styles.descricao}>{item.descricao}</Text>
              <Text>Contratante: {item.contratante?.nome ?? "Não informado"}</Text>

              {acao && (
                <Pressable accessibilityRole="button" disabled={!!atualizando} style={styles.button} onPress={() => avancarStatus(item.id, acao.next)}>
                  {atualizando !== item.id && <Icone nome={acao.icone} cor={cor.texto} />}
                  <Text style={styles.buttonText}>{atualizando === item.id ? "Salvando..." : acao.label}</Text>
                </Pressable>
              )}
              {item.status === "pendente" && <Pressable accessibilityRole="button" disabled={!!atualizando}
                style={[styles.button, styles.buttonSecundario]} onPress={() => avancarStatus(item.id, "recusado")}>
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
  wrapper: { flex: 1, backgroundColor: cor.creme },
  content: { flex: 1, paddingTop: espaco[16], paddingHorizontal: espaco[20] },
  title: { fontSize: fonte.titulo, fontWeight: "600" },
  subtitle: { color: cor.secundario, marginTop: espaco[2], marginBottom: espaco[12] },
  erro: { borderLeftWidth: espaco[4], borderLeftColor: cor.recusado, paddingLeft: espaco[8], color: cor.texto, fontSize: fonte.menor, marginBottom: espaco[8] },
  list: { paddingBottom: espaco[24], gap: espaco[10] },
  vazio: { color: cor.secundario, fontSize: fonte.menor, textAlign: "center", marginTop: espaco[32] },
  card: { ...sombra, shadowOffset: sombraOffset, borderWidth: 1, borderColor: cor.borda, borderRadius: raio.card, padding: espaco[14], backgroundColor: cor.branco },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", gap: espaco[6], alignItems: "center" },
  data: { fontSize: fonte.menor, color: cor.secundario },
  categoria: { fontSize: fonte.menor, fontWeight: "600", marginTop: espaco[6] },
  descricao: { fontSize: fonte.menor, color: cor.secundario, marginTop: espaco[2] },
  button: {
    marginTop: espaco[10],
    alignSelf: "flex-start",
    minHeight: alvoToque,
    flexDirection: "row",
    alignItems: "center",
    gap: espaco[6],
    justifyContent: "center",
    backgroundColor: cor.ambar,
    borderRadius: raio.pill,
    paddingVertical: espaco[8],
    paddingHorizontal: espaco[16],
  },
  buttonSecundario: { backgroundColor: cor.branco, borderWidth: 1, borderColor: cor.secundario },
  buttonText: { color: cor.texto, fontSize: fonte.menor, fontWeight: "600" },
});
