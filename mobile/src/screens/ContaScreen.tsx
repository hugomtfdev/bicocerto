import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { supabase } from "../lib/supabase";
import { ui } from "../lib/ui";
import Acao from "../components/Acao";
import BottomMenu from "../components/BottomMenu";

export default function ContaScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, "Conta">) {
  const [email, setEmail] = useState("");
  const [saindo, setSaindo] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? "")).catch(() => {});
  }, []);
  async function sair() {
    setSaindo(true);
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      navigation.reset({ index: 0, routes: [{ name: "Entrada" }] });
    } catch {
      Alert.alert("Não foi possível sair", "Tente novamente.");
      setSaindo(false);
    }
  }
  return <View style={ui.tela}>
    <View style={[ui.conteudo, { flex: 1 }]}>
      {!!email && <Text style={ui.rotulo}>{email}</Text>}
      <Acao secundaria texto={saindo ? "Saindo…" : "Sair da conta"} disabled={saindo} onPress={sair} />
    </View>
    {!route.params?.profissional && <BottomMenu activeScreen="Conta" />}
  </View>;
}
