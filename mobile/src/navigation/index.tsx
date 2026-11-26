import { useContext } from "react";
import { DefaultTheme, NavigationContainer, type Theme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { RootStackParamList } from "./types";
import LoginScreen from "../screens/LoginScreen";
import CadastroScreen from "../screens/CadastroScreen";
import SolicitarServicoScreen from "../screens/SolicitarServicoScreen";
import MinhasSolicitacoesScreen from "../screens/MinhasSolicitacoesScreen";
import PainelTrabalhadorScreen from "../screens/PainelTrabalhadorScreen";

import { tokens } from "../lib/design-tokens.generated";
import { familiasInter, FonteInterCarregada } from "../lib/tipografia";

const { cor } = tokens;

const tema: Theme = {
  ...DefaultTheme,
  colors: {
    primary: cor.petroleo,
    background: cor.creme,
    card: cor.branco,
    text: cor.texto,
    border: cor.borda,
    notification: cor.petroleo,
  },
};

const temaInter: Theme = {
  ...tema,
  fonts: {
    regular: { fontFamily: familiasInter.regular, fontWeight: "normal" },
    medium: { fontFamily: familiasInter.medium, fontWeight: "normal" },
    bold: { fontFamily: familiasInter.bold, fontWeight: "normal" },
    heavy: { fontFamily: familiasInter.bold, fontWeight: "normal" },
  },
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// Pilha de telas do app. Cada tela é uma "página"; navegar entre elas
// empilha/desempilha (por isso "stack navigator").
export default function RootNavigation() {
  const interCarregada = useContext(FonteInterCarregada);

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={interCarregada ? temaInter : tema}>
        <Stack.Navigator initialRouteName="Login" screenOptions={{ headerTitleAlign: "center" }}>
          <Stack.Screen name="Login" component={LoginScreen} options={{ title: "Entrar" }} />
          <Stack.Screen name="Cadastro" component={CadastroScreen} options={{ title: "Criar conta" }} />
          <Stack.Screen
            name="SolicitarServico"
            component={SolicitarServicoScreen}
            options={{ title: "Solicitar serviço" }}
          />
          <Stack.Screen
            name="MinhasSolicitacoes"
            component={MinhasSolicitacoesScreen}
            options={{ title: "Minhas solicitações" }}
          />
          <Stack.Screen
            name="PainelTrabalhador"
            component={PainelTrabalhadorScreen}
            options={{ title: "Painel do trabalhador" }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
