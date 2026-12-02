import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import AreaProfissional from "../components/AreaProfissional";
import Acao from "../components/Acao";
import { ui } from "../lib/ui";
import { Alert, Share, Text, View } from "react-native";
import PreferenciaWhatsApp from "../components/PreferenciaWhatsApp";
import BottomMenu from "../components/BottomMenu";
import { resumoAreas } from "../lib/categorias";
import { usePerfilProfissional } from "../lib/usePerfilProfissional";

export default function MeuPerfilScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "MeuPerfil">) {
  const { perfil, erro, recarregar } = usePerfilProfissional();
  return <AreaProfissional carregado={!!perfil} erro={erro} recarregar={recarregar} menu={<BottomMenu activeScreen="MeuPerfil" />}>
    {perfil && <>
      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.titulo}>{perfil.nome}</Text>
        <Text>{perfil.cidade}</Text>
        <Text>{perfil.nota_media === null ? "Sem avaliações" : `Nota ${perfil.nota_media} de 5 · ${perfil.total_avaliacoes} avaliações`}</Text>
        <Text style={ui.rotulo}>Apresentação</Text>
        <Text>{perfil.bio || "Apresentação ainda não preenchida."}</Text>
        <Text style={ui.rotulo}>Áreas de atuação</Text>
        <Text>{resumoAreas(perfil) || "Nenhuma área informada."}</Text>
      </View>
      <Acao texto="Editar perfil" onPress={() => navigation.navigate("EditarPerfil")} />
      <Acao secundaria texto="Ver perfil público" onPress={() => navigation.navigate("PerfilPublico", { id: perfil.id, origem: "previa" })} />
      <Acao secundaria texto="Compartilhar perfil" onPress={async () => {
        try {
          const base = process.env.EXPO_PUBLIC_WEB_URL || "https://bicocerto.vercel.app";
          await Share.share({ message: new URL("/trabalhadores/" + perfil.id, base).href });
        } catch { Alert.alert("Não foi possível compartilhar", "Tente novamente."); }
      }} />
      <PreferenciaWhatsApp inicial={perfil.prefere_whatsapp === true} />
    </>}
    <Acao secundaria texto="Conta" onPress={() => navigation.navigate("Conta", { profissional: true })} />
  </AreaProfissional>;
}
