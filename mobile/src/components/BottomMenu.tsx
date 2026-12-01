import { cores } from "../lib/ui";
import { Alert, View, Text, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { supabase } from "../lib/supabase";

type NavProp = NativeStackNavigationProp<RootStackParamList>;

interface MenuItem {
  screen: "Mural" | "MinhasSolicitacoes" | "PainelTrabalhador" | "MeuPerfil";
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
    <View style={[styles.container, { paddingBottom: Math.max(12, insets.bottom) }]}>
      {items.map((item) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: item.screen === activeScreen }}
          key={item.screen}
          onPress={() => {
            if (item.screen !== activeScreen) {
              // reset (em vez de navigate) evita empilhar telas —
              // cada toque troca a tela atual sem acumular histórico.
              navigation.reset({ index: 0, routes: [{ name: item.screen }] });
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
    borderTopColor: "#e4e4e7",
    backgroundColor: "#fff",
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  item: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 6,
    minHeight: 48,
    justifyContent: "center",
  },
  label: {
    fontSize: 13,
    color: "#71717a",
  },
  labelActive: {
    fontSize: 13,
    color: cores.texto,
    fontWeight: "700",
  },
  labelLogout: {
    fontSize: 13,
    color: "#dc2626",
  },
});
