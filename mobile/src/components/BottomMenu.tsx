import { Alert, View, StyleSheet } from "react-native";
import { Texto as Text, Acao as Pressable } from "./Controles";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { supabase } from "../lib/supabase";
import { tokens } from "../lib/design-tokens.generated";

const { cor, espaco, fonte, alvoToque } = tokens;

type NavProp = NativeStackNavigationProp<RootStackParamList>;

interface MenuItem {
  screen: keyof RootStackParamList;
  label: string;
}

interface Props {
  items: MenuItem[];
  activeScreen: keyof RootStackParamList;
}

// Menu fixo na parte de baixo das telas autenticadas. Mostra os links
// de navegação e um botão "Sair" pra fazer logout.
export default function BottomMenu({ items, activeScreen }: Props) {
  const navigation = useNavigation<NavProp>();
  const insets = useSafeAreaInsets();

  async function handleLogout() {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) { Alert.alert("Não foi possível sair", error.message); return; }
    // Volta pra tela de login limpando toda a pilha de navegação.
    navigation.reset({ index: 0, routes: [{ name: "Login" }] });
  }

  return (
    <View style={[styles.container, { paddingBottom: Math.max(espaco[12], insets.bottom) }]}>
      {items.map((item) => (
        <Pressable
          key={item.screen}
          accessibilityRole="tab"
          accessibilityState={{ selected: item.screen === activeScreen }}
          onPress={() => {
            if (item.screen !== activeScreen) {
              // reset (em vez de navigate) evita empilhar telas —
              // cada toque troca a tela atual sem acumular histórico.
              navigation.reset({ index: 0, routes: [{ name: item.screen as any }] });
            }
          }}
          style={styles.item}
        >
          <Text style={item.screen === activeScreen ? styles.labelActive : styles.label}>
            {item.label}
          </Text>
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" onPress={handleLogout} style={styles.item}>
        <Text style={styles.labelLogout}>Sair</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: cor.borda,
    backgroundColor: cor.branco,
    paddingVertical: espaco[12],
    paddingHorizontal: espaco[16],
  },
  item: {
    flex: 1,
    minHeight: alvoToque,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: espaco[4],
  },
  label: {
    fontSize: fonte.menor,
    color: cor.secundario,
  },
  labelActive: {
    fontSize: fonte.menor,
    color: cor.texto,
    fontWeight: "700",
  },
  labelLogout: {
    fontSize: fonte.menor,
    color: cor.petroleo,
  },
});
