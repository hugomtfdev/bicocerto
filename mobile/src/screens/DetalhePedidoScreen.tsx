import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import Acao from "../components/Acao";
import EtiquetaPedido from "../components/EtiquetaPedido";
import Icone from "../components/Icone";
import { CATEGORIAS, nomeTipo } from "../lib/categorias";
import { contextoConversa, interlocutor, usePedidos } from "../lib/usePedidos";
import { podeAbrirConversa, type ServiceRequestStatus } from "../lib/types";
import { cores, ui } from "../lib/ui";

const formatoData = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

function InformacaoPedido({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={styles.informacao}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <Text style={styles.valor}>{valor}</Text>
    </View>
  );
}

export default function DetalhePedidoScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, "DetalhePedido">) {
  const { pedidoId, papel } = route.params;
  const { pedidos, carregando, atualizandoLista, erro, erroAcao, carregar, mudarStatus, alterando } = usePedidos(papel);
  const pedido = pedidos.find(p => p.id === pedidoId);
  const profissional = papel === "trabalhador";
  const avaliacao = Array.isArray(pedido?.avaliacao) ? pedido.avaliacao[0] : pedido?.avaliacao;
  const conversa = pedido && podeAbrirConversa(pedido.status) ? contextoConversa(pedido, papel) : null;
  const podeRecusar = profissional && pedido?.status === "pendente";
  const podeCancelar = !profissional && (pedido?.status === "pendente" || pedido?.status === "aceito");

  function confirmar(status: ServiceRequestStatus, titulo: string, mensagem: string, acao: string) {
    Alert.alert(titulo, mensagem, [{ text: "Voltar", style: "cancel" },
      { text: acao, style: status === "concluido" ? "default" : "destructive", onPress: () => mudarStatus(pedidoId, status) }]);
  }

  const pessoa = pedido ? interlocutor(pedido, papel) : "";
  const criadoEm = pedido ? new Date(pedido.criado_em) : null;
  const data = criadoEm && !Number.isNaN(criadoEm.getTime()) ? formatoData.format(criadoEm) : "";
  let acaoPrincipal: { texto: string; onPress: () => void } | undefined;

  if (profissional && pedido?.status === "pendente") {
    acaoPrincipal = { texto: "Aceitar pedido", onPress: () => void mudarStatus(pedidoId, "aceito") };
  } else if (profissional && pedido?.status === "aceito") {
    acaoPrincipal = { texto: "Iniciar serviço", onPress: () => void mudarStatus(pedidoId, "em_andamento") };
  } else if (profissional && pedido?.status === "em_andamento") {
    acaoPrincipal = {
      texto: "Concluir serviço",
      onPress: () => confirmar("concluido", "O serviço terminou?", "O cliente poderá avaliar o serviço.", "Concluir serviço"),
    };
  } else if (!profissional && pedido?.status === "concluido" && pedido.trabalhador_id && !avaliacao) {
    acaoPrincipal = {
      texto: "Avaliar serviço",
      onPress: () => navigation.navigate("AvaliarPedido", { pedidoId, nomeTrabalhador: pessoa, descricao: pedido.descricao }),
    };
  }

  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={ui.tela}>
      <ScrollView style={ui.tela} contentContainerStyle={ui.conteudo}>
        {!!erro && (
          <View style={[ui.card, styles.painel]}>
            <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>
            <Acao variante="tonal" texto="Tentar novamente" disabled={atualizandoLista} onPress={() => void carregar(true)} />
          </View>
        )}

        {pedido && (
          <>
            <View style={styles.resumo}>
              <EtiquetaPedido status={pedido.status} anunciarMudancas />
              <Text accessibilityRole="header" style={styles.descricao} selectable>{pedido.descricao}</Text>
            </View>

            <View style={[ui.card, styles.painel]}>
              <Text accessibilityRole="header" style={styles.tituloSecao}>Informações do pedido</Text>
              <View style={styles.pessoa}>
                <View style={styles.iconePessoa}><Icone nome="pessoa" tamanho={20} /></View>
                <InformacaoPedido rotulo={profissional ? "Cliente" : "Profissional"} valor={pessoa} />
              </View>
              <View style={styles.divisor} />
              <View style={styles.categoriaETipo}>
                <InformacaoPedido rotulo="Categoria" valor={CATEGORIAS[pedido.categoria]?.nome ?? pedido.categoria} />
                <InformacaoPedido rotulo="Tipo de serviço" valor={nomeTipo(pedido.categoria, pedido.subcategoria)} />
              </View>
              {!!pedido.servico?.titulo && <InformacaoPedido rotulo="Serviço do catálogo" valor={pedido.servico.titulo} />}
              {!!data && <InformacaoPedido rotulo="Solicitado em" valor={data} />}
            </View>

            {avaliacao && (
              <View style={[ui.card, styles.painel]}>
                <View style={styles.avaliacao}>
                  <Text accessibilityRole="header" style={styles.tituloSecao}>Avaliação</Text>
                  <Text style={styles.nota}>{avaliacao.nota} de 5</Text>
                </View>
                {!!avaliacao.comentario && <Text style={styles.comentario}>{avaliacao.comentario}</Text>}
              </View>
            )}

            {(acaoPrincipal || conversa || podeRecusar || podeCancelar || erroAcao || alterando) && (
              <View style={styles.acoes}>
                {!!erroAcao && <Text accessibilityRole="alert" style={ui.erro}>{erroAcao}</Text>}
                {!!alterando && <Text accessibilityLiveRegion="polite" style={styles.apoio}>Atualizando pedido…</Text>}
                {acaoPrincipal && <Acao variante="primaria" disabled={!!alterando} {...acaoPrincipal} />}
                {conversa && (
                  <Acao
                    variante={acaoPrincipal ? "tonal" : "primaria"}
                    icone="conversar"
                    texto="Conversar"
                    onPress={() => navigation.push("ConversaPedido", conversa)}
                  />
                )}
                {podeRecusar && (
                  <Acao
                    variante="destrutiva"
                    texto="Recusar pedido"
                    disabled={!!alterando}
                    onPress={() => confirmar("recusado", "Recusar pedido?", "Este pedido será encerrado.", "Recusar pedido")}
                  />
                )}
                {podeCancelar && (
                  <Acao
                    variante="destrutiva"
                    texto="Cancelar pedido"
                    disabled={!!alterando}
                    onPress={() => confirmar("cancelado", "Cancelar pedido?", "Essa ação encerra a solicitação.", "Cancelar pedido")}
                  />
                )}
              </View>
            )}
          </>
        )}

        {!pedido && !erro && (
          <View style={styles.estado}>
            {carregando ? (
              <>
                <ActivityIndicator color={cores.acao} />
                <Text accessibilityLiveRegion="polite" style={styles.apoio}>Carregando pedido…</Text>
              </>
            ) : (
              <>
                <View style={styles.iconeEstado}><Icone nome="pedidos" /></View>
                <Text accessibilityRole="header" style={styles.tituloSecao}>Pedido indisponível</Text>
                <Acao variante="tonal" texto="Voltar" onPress={() => navigation.goBack()} />
              </>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  resumo: {
    backgroundColor: cores.fundoContexto, padding: 16, borderRadius: 16, gap: 10,
  },
  descricao: { fontSize: 24, fontWeight: "700", color: cores.texto, letterSpacing: -0.3 },
  painel: { borderRadius: 16, gap: 12 },
  tituloSecao: { color: cores.texto, fontSize: 17, fontWeight: "700" },
  pessoa: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconePessoa: {
    width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: cores.selecao,
  },
  informacao: { gap: 2, flexShrink: 1 },
  rotulo: { fontSize: 13, fontWeight: "500", color: cores.textoApoio },
  valor: { fontSize: 15, fontWeight: "600", color: cores.texto },
  divisor: { height: StyleSheet.hairlineWidth, backgroundColor: cores.borda },
  categoriaETipo: { flexDirection: "row", flexWrap: "wrap", columnGap: 24, rowGap: 10 },
  avaliacao: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  nota: {
    color: cores.textoVerde, backgroundColor: cores.selecao, borderRadius: 16, overflow: "hidden",
    paddingHorizontal: 10, paddingVertical: 4, fontSize: 13, fontWeight: "700",
  },
  comentario: { color: cores.textoSecundario, fontSize: 15, lineHeight: 22 },
  acoes: { gap: 8 },
  estado: { alignItems: "center", paddingTop: 40, gap: 12 },
  iconeEstado: {
    width: 56, height: 56, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: cores.selecao,
  },
  apoio: { color: cores.textoSecundario, fontSize: 14, textAlign: "center" },
});
