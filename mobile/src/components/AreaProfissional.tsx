import type { ReactNode } from "react";
import { ActivityIndicator, ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ui } from "../lib/ui";
import Acao from "./Acao";

interface Props {
  children: ReactNode;
  carregado: boolean;
  erro: string;
  recarregar: () => void;
  menu?: ReactNode;
}

export default function AreaProfissional({ children, carregado, erro, recarregar, menu }: Props) {
  return <SafeAreaView edges={menu ? ["left", "right"] : ["left", "right", "bottom"]} style={ui.tela}>
    <ScrollView contentContainerStyle={ui.conteudo} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
      {!!erro && <><Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>
        <Acao texto="Tentar novamente" onPress={recarregar} /></>}
      {!erro && !carregado && <ActivityIndicator accessibilityLabel="Carregando perfil" />}
      {children}
    </ScrollView>
    {menu}
  </SafeAreaView>;
}
