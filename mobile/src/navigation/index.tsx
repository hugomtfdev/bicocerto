import { cores } from "../lib/ui";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { RootStackParamList } from "./types";
import MuralScreen from "../screens/MuralScreen";
import PerfilPublicoScreen from "../screens/PerfilPublicoScreen";
import EntradaScreen from "../screens/EntradaScreen";
import LoginScreen from "../screens/LoginScreen";
import CadastroScreen from "../screens/CadastroScreen";
import SolicitarServicoScreen from "../screens/SolicitarServicoScreen";
import PedidosScreen from "../screens/PedidosScreen";
import DetalhePedidoScreen from "../screens/DetalhePedidoScreen";
import ConversaPedidoScreen from "../screens/ConversaPedidoScreen";
import MeuPerfilScreen from "../screens/MeuPerfilScreen";
import AvaliarPedidoScreen from "../screens/AvaliarPedidoScreen";

import ServicosScreen from "../screens/ServicosScreen";

import AdicionarServicoScreen from "../screens/AdicionarServicoScreen";

import EditarPerfilScreen from "../screens/EditarPerfilScreen";

import ContaScreen from "../screens/ContaScreen";

const Stack = createNativeStackNavigator<RootStackParamList>();

// Pilha de telas do app. Cada tela é uma "página"; navegar entre elas
// empilha/desempilha (por isso "stack navigator").
export default function RootNavigation() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator initialRouteName="Entrada" screenOptions={{ headerTitleAlign: "left", headerTintColor: cores.acao, contentStyle: { backgroundColor: cores.fundo } }}>
          <Stack.Screen name="Mural" component={MuralScreen} options={{
            title: "Encontrar profissional",
            headerStyle: { backgroundColor: cores.superficie },
            headerTitleStyle: { color: cores.texto, fontWeight: "700" },
          }} />
          <Stack.Screen name="PerfilPublico" component={PerfilPublicoScreen} options={{ title: "Perfil público" }} />
          <Stack.Screen name="Entrada" component={EntradaScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Login" component={LoginScreen} options={{ title: "Entrar" }} />
          <Stack.Screen name="Cadastro" component={CadastroScreen} options={{ title: "Criar conta" }} />
          <Stack.Screen
            name="SolicitarServico"
            component={SolicitarServicoScreen}
            options={{ title: "Solicitar serviço" }}
          />
          <Stack.Screen
            name="MinhasSolicitacoes"
            component={PedidosScreen}
            options={{ title: "Meus pedidos", headerShown: false }}
          />
          <Stack.Screen
            name="PainelTrabalhador"
            component={PedidosScreen}
            options={{ title: "Pedidos recebidos", headerShown: false }}
          />
          <Stack.Screen
            name="ConversaPedido"
            component={ConversaPedidoScreen}
            options={{ title: "Conversa do pedido", headerShown: false }}
          />
          <Stack.Screen name="DetalhePedido" component={DetalhePedidoScreen} options={{
            title: "Detalhes do pedido",
            headerStyle: { backgroundColor: cores.superficie },
            headerTitleStyle: { color: cores.texto, fontWeight: "700" },
          }} />
          <Stack.Screen name="Servicos" component={ServicosScreen} options={{ title: "Meus serviços" }} />
          <Stack.Screen name="AdicionarServico" component={AdicionarServicoScreen} options={{ title: "Adicionar serviço" }} />
          <Stack.Screen name="EditarPerfil" component={EditarPerfilScreen} options={{ title: "Editar perfil" }} />
          <Stack.Screen name="Conta" component={ContaScreen} options={{ title: "Conta" }} />
          <Stack.Screen name="MeuPerfil" component={MeuPerfilScreen} options={{ title: "Meu perfil" }} />
          <Stack.Screen name="AvaliarPedido" component={AvaliarPedidoScreen} options={{
            title: "Avaliar serviço",
            headerStyle: { backgroundColor: cores.superficie },
            headerTitleStyle: { color: cores.texto, fontWeight: "700" },
          }} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
