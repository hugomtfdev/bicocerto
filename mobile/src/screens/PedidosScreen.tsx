import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import type { RootStackParamList } from "../navigation/types";
import { contextoConversa, interlocutor, usePedidos } from "../lib/usePedidos";
import { podeAbrirConversa, type ServiceRequestStatus } from "../lib/types";
import { cores, ui } from "../lib/ui";
import BottomMenu from "../components/BottomMenu";
import Acao from "../components/Acao";
import CartaoPedido from "../components/CartaoPedido";
import Icone from "../components/Icone";

const ativos: ServiceRequestStatus[] = ["pendente", "aceito", "em_andamento"];

export default function PedidosScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, "PainelTrabalhador" | "MinhasSolicitacoes">) {
  const profissional = route.name === "PainelTrabalhador";
  const papel = profissional ? "trabalhador" : "contratante";
  const emFoco = useIsFocused();
  const [historico, setHistorico] = useState(false);
  const { pedidos, carregando, atualizandoLista, carregar, erro, erroAcao, alterando, mudarStatus } = usePedidos(papel);
  const emAberto = pedidos.filter(p => ativos.includes(p.status));
  const encerrados = pedidos.filter(p => !ativos.includes(p.status));
  const mostrarAcaoVazia = !historico && pedidos.length === 0;
  const opcoes = [
    { titulo: "Em aberto", quantidade: emAberto.length, abaHistorico: false },
    { titulo: "Histórico", quantidade: encerrados.length, abaHistorico: true },
  ];

  return (
    <View style={ui.tela}>
      {emFoco && <StatusBar style="light" />}
      <SafeAreaView edges={["top", "left", "right"]} style={styles.topo}>
        <View style={styles.cabecalho}>
          <Text style={styles.marca}>BicoCerto</Text>
          <Text accessibilityRole="header" style={styles.titulo}>
            {profissional ? "Pedidos recebidos" : "Meus pedidos"}
          </Text>
        </View>
      </SafeAreaView>

      <SafeAreaView edges={["left", "right"]} style={ui.tela}>
        <FlatList
          data={historico ? encerrados : emAberto}
          keyExtractor={item => item.id}
          refreshing={atualizandoLista}
          onRefresh={() => void carregar(true)}
          contentContainerStyle={styles.lista}
          ListHeaderComponent={
            <View style={styles.filtros}>
              <View accessibilityRole="tablist" style={styles.seletor}>
                {opcoes.map(({ titulo, quantidade, abaHistorico }) => {
                  const selecionado = historico === abaHistorico;
                  return (
                    <Pressable
                      key={titulo}
                      accessibilityRole="tab"
                      accessibilityLabel={`${titulo}, ${quantidade} ${quantidade === 1 ? "pedido" : "pedidos"}`}
                      accessibilityState={{ selected: selecionado }}
                      onPress={() => setHistorico(abaHistorico)}
                      style={[styles.opcao, selecionado && styles.opcaoSelecionada]}
                    >
                      <Text style={[styles.rotuloOpcao, selecionado && styles.rotuloSelecionado]}>{titulo}</Text>
                      <View style={[styles.contagem, selecionado && styles.contagemSelecionada]}>
                        <Text style={styles.numero}>{quantidade}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              {!!erro && <>
                <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>
                <Acao variante="tonal" texto="Tentar novamente" onPress={() => void carregar(true)} />
              </>}
              {!!erroAcao && <Text accessibilityRole="alert" style={ui.erro}>{erroAcao}</Text>}
            </View>
          }
          ListEmptyComponent={carregando ? (
            <View style={styles.carregando}>
              <ActivityIndicator color={cores.acao} />
              <Text style={styles.apoio}>Carregando pedidos…</Text>
            </View>
          ) : !erro ? (
            <View style={styles.vazio}>
              <View style={styles.iconeVazio}><Icone nome="pasta" /></View>
              <Text style={styles.tituloVazio}>
                {historico ? "Nenhum pedido encerrado" : "Nenhum pedido em aberto"}
              </Text>
              {mostrarAcaoVazia && (
                <>
                  <Text style={styles.apoio}>
                    {profissional
                      ? "Adicione um serviço ao seu catálogo para receber pedidos."
                      : "Encontre um profissional para solicitar um serviço."}
                  </Text>
                  <Acao
                    variante="primaria"
                    texto={profissional ? "Adicionar serviço" : "Encontrar profissional"}
                    onPress={() => profissional ? navigation.navigate("AdicionarServico") : navigation.navigate("Mural", { autenticado: true })}
                  />
                </>
              )}
            </View>
          ) : null}
          renderItem={({ item }) => {
            const conversa = contextoConversa(item, papel);
            const aceitar = profissional && item.status === "pendente";
            const conversar = conversa && podeAbrirConversa(item.status);
            return (
              <CartaoPedido
                pedido={item}
                pessoa={interlocutor(item, papel)}
                abrirDetalhes={() => navigation.navigate("DetalhePedido", { pedidoId: item.id, papel })}
                acao={aceitar ? (
                  <Acao
                    variante="primaria"
                    texto={alterando === item.id ? "Aceitando…" : "Aceitar pedido"}
                    disabled={!!alterando}
                    onPress={() => mudarStatus(item.id, "aceito")}
                  />
                ) : conversar ? (
                  <Acao variante="tonal" icone="conversar" texto="Conversar" onPress={() => navigation.push("ConversaPedido", conversa)} />
                ) : undefined}
              />
            );
          }}
        />
        <BottomMenu activeScreen={route.name} comIcones />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  topo: { backgroundColor: cores.acao },
  cabecalho: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, gap: 4 },
  marca: { fontSize: 13, fontWeight: "700", color: cores.marcaClara, letterSpacing: 0.6 },
  titulo: { fontSize: 32, fontWeight: "700", color: cores.superficie, letterSpacing: -0.5 },
  lista: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20, gap: 12 },
  filtros: { gap: 12, marginBottom: 4 },
  seletor: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 16, backgroundColor: cores.fundoSeletor },
  opcao: {
    flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center",
    minWidth: 0, minHeight: 48, borderRadius: 12, columnGap: 8, rowGap: 4, paddingHorizontal: 8, paddingVertical: 6,
  },
  opcaoSelecionada: { backgroundColor: cores.acao },
  rotuloOpcao: { flexShrink: 1, textAlign: "center", fontSize: 14, fontWeight: "700", color: cores.textoSecundario },
  rotuloSelecionado: { color: cores.superficie },
  contagem: {
    minWidth: 22, minHeight: 22, maxWidth: "100%", alignItems: "center", justifyContent: "center",
    paddingHorizontal: 6, borderRadius: 24, backgroundColor: cores.superficie,
  },
  contagemSelecionada: { backgroundColor: cores.marcaClara },
  numero: { fontSize: 12, fontWeight: "600", color: cores.textoVerde },
  carregando: { paddingVertical: 20, alignItems: "center", gap: 8 },
  vazio: { paddingHorizontal: 12, paddingTop: 60, alignItems: "center", gap: 12 },
  iconeVazio: { width: 64, height: 64, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: cores.selecao },
  tituloVazio: { textAlign: "center", fontSize: 20, fontWeight: "700", color: cores.texto },
  apoio: { textAlign: "center", fontSize: 16, color: cores.textoSecundario },
});
