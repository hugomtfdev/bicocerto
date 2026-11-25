import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { RootStackParamList } from "./types";
import LoginScreen from "../screens/LoginScreen";
import CadastroScreen from "../screens/CadastroScreen";
import SolicitarServicoScreen from "../screens/SolicitarServicoScreen";
import MinhasSolicitacoesScreen from "../screens/MinhasSolicitacoesScreen";
import PainelTrabalhadorScreen from "../screens/PainelTrabalhadorScreen";
import ConversaPedidoScreen from "../screens/ConversaPedidoScreen";

const Stack = createNativeStackNavigator<RootStackParamList>();

// Pilha de telas do app. Cada tela é uma "página"; navegar entre elas
// empilha/desempilha (por isso "stack navigator").
export default function RootNavigation() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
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
          <Stack.Screen
            name="ConversaPedido"
            component={ConversaPedidoScreen}
            options={{ title: "Conversa do pedido" }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
