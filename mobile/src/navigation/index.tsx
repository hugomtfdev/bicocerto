import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { RootStackParamList } from "./types";
import MuralScreen from "../screens/MuralScreen";
import PerfilPublicoScreen from "../screens/PerfilPublicoScreen";
import LoginScreen from "../screens/LoginScreen";
import CadastroScreen from "../screens/CadastroScreen";
import SolicitarServicoScreen from "../screens/SolicitarServicoScreen";
import MinhasSolicitacoesScreen from "../screens/MinhasSolicitacoesScreen";
import PainelTrabalhadorScreen from "../screens/PainelTrabalhadorScreen";
import ConversaPedidoScreen from "../screens/ConversaPedidoScreen";
import MeuPerfilScreen from "../screens/MeuPerfilScreen";
import EditarPerfilScreen from "../screens/EditarPerfilScreen";
import OpenServicePostsScreen from "../screens/OpenServicePostsScreen";
import ServicePostFormScreen from "../screens/ServicePostFormScreen";
import ServicePostDetailsScreen from "../screens/ServicePostDetailsScreen";
import AvaliarPedidoScreen from "../screens/AvaliarPedidoScreen";

const Stack = createNativeStackNavigator<RootStackParamList>();

// Pilha de telas do app. Cada tela é uma "página"; navegar entre elas
// empilha/desempilha (por isso "stack navigator").
export default function RootNavigation() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator initialRouteName="Login" screenOptions={{ headerTitleAlign: "center" }}>
          <Stack.Screen name="Mural" component={MuralScreen} options={{ title: "Encontrar profissional" }} />
          <Stack.Screen name="PerfilPublico" component={PerfilPublicoScreen} options={{ title: "Perfil público" }} />
          <Stack.Screen name="Login" component={LoginScreen} options={{ title: "Entrar" }} />
          <Stack.Screen name="Cadastro" component={CadastroScreen} options={{ title: "Criar conta", animation: "none" }} />
          <Stack.Screen
            name="SolicitarServico"
            component={SolicitarServicoScreen}
            options={{ title: "Solicitar serviço" }}
          />
          <Stack.Screen
            name="MinhasSolicitacoes"
            component={MinhasSolicitacoesScreen}
            options={{ title: "Meus pedidos" }}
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
          <Stack.Screen name="MeuPerfil" component={MeuPerfilScreen} options={{ title: "Meu perfil" }} />
          <Stack.Screen name="EditarPerfil" component={EditarPerfilScreen} options={{ title: "Editar meu perfil", animation: "none" }} />
          <Stack.Screen name="OpenServicePosts" component={OpenServicePostsScreen}
            options={({ route }) => ({ title: route.params.mode === "author" ? "Minhas publicações" : "Pedidos na sua região", animation: "none" })} />
          <Stack.Screen name="ServicePostForm" component={ServicePostFormScreen} options={{ title: "Pedido de serviço", animation: "none" }} />
          <Stack.Screen name="ServicePostDetails" component={ServicePostDetailsScreen} options={{ title: "Detalhes do pedido", animation: "none" }} />
          <Stack.Screen name="AvaliarPedido" component={AvaliarPedidoScreen} options={{ title: "Avaliar serviço" }} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
