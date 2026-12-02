import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import Acao from "../components/Acao";
import { supabase } from "../lib/supabase";
import { ui } from "../lib/ui";

export default function EntradaScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "Entrada">) {
  const [verificando, setVerificando] = useState(true);
  useEffect(() => {
    let ativa = true;
    supabase.auth.getSession().then(({ data }) => {
      if (ativa && data.session) navigation.replace("Login");
    }).finally(() => { if (ativa) setVerificando(false); }).catch(() => {});
    return () => { ativa = false; };
  }, [navigation]);

  return <SafeAreaView style={ui.tela}>
    <ScrollView contentContainerStyle={[ui.conteudo, { flexGrow: 1, justifyContent: "center" }]}>
      <Text accessibilityRole="header" style={ui.titulo}>BicoCerto</Text>
      {verificando ? <ActivityIndicator accessibilityLabel="Verificando sessão" /> : <>
        <Acao texto="Encontrar profissional" onPress={() => navigation.navigate("Mural")} />
        <Acao secundaria texto="Oferecer meu trabalho" onPress={() => navigation.navigate("Cadastro", { oferecer: true })} />
        <Acao secundaria texto="Já tenho conta" onPress={() => navigation.navigate("Login")} />
      </>}
    </ScrollView>
  </SafeAreaView>;
}
