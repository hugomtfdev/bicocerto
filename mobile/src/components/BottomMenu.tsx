import { Pressable, Text, View, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { cores } from "../lib/ui";
import Icone from "./Icone";

const contratante = [["Mural", "Buscar", "buscar"], ["MinhasSolicitacoes", "Pedidos", "pedidos"], ["Conta", "Conta", "pessoa"]] as const;
const profissional = [["PainelTrabalhador", "Pedidos", "pedidos"], ["Servicos", "Serviços", "servicos"], ["MeuPerfil", "Perfil", "pessoa"]] as const;
type Destino = (typeof contratante | typeof profissional)[number][0];

export default function BottomMenu({ activeScreen, comIcones = false }: { activeScreen: Destino; comIcones?: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { bottom } = useSafeAreaInsets();
  const itens = profissional.some(([tela]) => tela === activeScreen) ? profissional : contratante;
  function abrir(tela: Destino) {
    if (tela === activeScreen) return;
    if (tela === "Mural") navigation.navigate("Mural", { autenticado: true }, { pop: true });
    else navigation.navigate(tela, undefined, { pop: true });
  }
  return <View style={[styles.barra, { paddingBottom: Math.max(bottom, 6) }]}>
    {itens.map(([tela, nome, icone]) => {
      const ativo = activeScreen === tela;
      return <Pressable key={tela} accessibilityRole="tab" accessibilityState={{ selected: ativo }}
        onPress={() => abrir(tela)}
        style={[styles.item, comIcones && styles.itemComIcone, !comIcones && ativo && styles.selecionado]}>
        {comIcones && (
          <View style={[styles.indicador, ativo && styles.selecionado]}>
            <Icone nome={icone} tamanho={20} cor={ativo ? cores.textoVerde : cores.textoSecundario} />
          </View>
        )}
        <Text style={[styles.texto, comIcones && styles.textoComIcone, ativo && styles.ativo]}>{nome}</Text>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  barra: { flexDirection: "row", backgroundColor: "#fff", borderTopWidth: 1, borderColor: cores.borda, paddingHorizontal: 12, paddingTop: 6, gap: 6 },
  item: { flex: 1, minHeight: 48, justifyContent: "center", alignItems: "center", borderRadius: 10 },
  itemComIcone: { gap: 4, paddingVertical: 4, paddingHorizontal: 2 },
  indicador: { width: "100%", maxWidth: 64, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  selecionado: { backgroundColor: cores.selecao },
  texto: { fontSize: 15, color: cores.texto },
  textoComIcone: { textAlign: "center", fontSize: 12, fontWeight: "500" },
  ativo: { color: cores.acao, fontWeight: "700" },
});
