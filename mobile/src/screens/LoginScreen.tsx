import { useEffect, useState } from "react";
import { ScrollView, Text, TextInput, Pressable, StyleSheet } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import Acao from "../components/Acao";
import { ui } from "../lib/ui";
import { supabase } from "../lib/supabase";
import { apiFetch, ApiError } from "../lib/api";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export default function LoginScreen({ navigation, route }: Props) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function abrirPerfil() {
    try {
      const perfil = await apiFetch<{ role: "trabalhador" | "contratante" }>("/api/users/me");
      const profissional = route.params?.profissional;
      if (perfil.role === "contratante" && profissional) {
        navigation.replace("SolicitarServico", { profissional });
      } else {
        navigation.reset({ index: 0, routes: [{ name: perfil.role === "trabalhador" ? "PainelTrabalhador" : "MinhasSolicitacoes" }] });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        const { data } = await supabase.auth.getSession();
        const worker = route.params?.oferecer || data.session?.user.user_metadata?.onboarding_role === "trabalhador";
        navigation.replace("Cadastro", { ...route.params, oferecer: worker });
      } else setErro(err instanceof Error ? err.message : "Erro ao carregar perfil.");
    }
  }

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!ativo) return;
      if (error) throw error;
      if (data.session) await abrirPerfil();
    }).catch(err => { if (ativo) setErro(err.message); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  async function handleLogin() {
    if (!email.trim() || !senha) {
      setErro("Preencha o e-mail e a senha para entrar.");
      return;
    }
    setErro(null);
    setCarregando(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
      if (error?.code === "invalid_credentials") throw new Error("Confira o e-mail e a senha e tente novamente.");
      if (error) throw error;
      await abrirPerfil();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao entrar.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <ScrollView style={ui.tela} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={ui.titulo}>BicoCerto</Text>
      {!route.params?.profissional && <>
        <Acao texto="Encontrar profissional" onPress={() => navigation.navigate("Mural")} />
        <Acao texto="Oferecer meu trabalho" onPress={() => navigation.navigate("Cadastro", { oferecer: true })} />
      </>}
      <Text style={styles.intro}>{route.params?.profissional ? "Entre para fazer o pedido ao profissional escolhido." : "Entre para acompanhar seus pedidos."}</Text>
      <Text style={ui.rotulo}>E-mail</Text>

      <TextInput
        style={ui.campo}
        accessibilityLabel="E-mail"
        autoComplete="email"
        placeholder="seu@email.com"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Text style={ui.rotulo}>Senha</Text>
      <TextInput
        style={ui.campo}
        accessibilityLabel="Senha"
        autoComplete="current-password"
        secureTextEntry
        value={senha}
        onChangeText={setSenha}
      />

      {erro && <Text accessibilityLiveRegion="polite" style={ui.erro}>{erro}</Text>}

      <Pressable accessibilityRole="button" style={ui.botao} onPress={handleLogin} disabled={carregando}>
        <Text style={ui.textoBotao}>{carregando ? "Entrando..." : "Entrar"}</Text>
      </Pressable>

      <Pressable accessibilityRole="button" style={styles.criar} onPress={() => navigation.navigate("Cadastro", route.params)}>
        <Text style={styles.link}>Não tem conta? Criar conta</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: "center", padding: 24, gap: 10 },
  intro: { fontSize: 17, color: "#374151", marginBottom: 12 },
  criar: { minHeight: 48, justifyContent: "center" },
  link: { textAlign: "center", color: "#0f4c5c", fontSize: 16, fontWeight: "600" },
});
