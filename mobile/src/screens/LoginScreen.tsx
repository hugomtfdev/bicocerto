import { useEffect, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { supabase } from "../lib/supabase";
import { apiFetch, ApiError } from "../lib/api";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export default function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function abrirPerfil() {
    try {
      const perfil = await apiFetch<{ role: "trabalhador" | "contratante" }>("/api/users/me");
      navigation.reset({ index: 0, routes: [{ name: perfil.role === "trabalhador" ? "PainelTrabalhador" : "SolicitarServico" }] });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) navigation.replace("Cadastro");
      else setErro(err instanceof Error ? err.message : "Erro ao carregar perfil.");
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
    setErro(null);
    setCarregando(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
      if (error) throw error;
      await abrirPerfil();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao entrar.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Entrar</Text>

      <TextInput
        style={styles.input}
        placeholder="E-mail"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Senha"
        secureTextEntry
        value={senha}
        onChangeText={setSenha}
      />

      {erro && <Text style={styles.erro}>{erro}</Text>}

      <Pressable style={styles.button} onPress={handleLogin} disabled={carregando}>
        <Text style={styles.buttonText}>{carregando ? "Entrando..." : "Entrar"}</Text>
      </Pressable>

      <Pressable onPress={() => navigation.navigate("Cadastro")}>
        <Text style={styles.link}>Não tem conta? Criar conta</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, gap: 12, backgroundColor: "#fafafa" },
  title: { fontSize: 28, fontWeight: "600", marginBottom: 8 },
  input: { borderWidth: 1, borderColor: "#d4d4d8", borderRadius: 10, padding: 12 },
  button: { backgroundColor: "#18181b", borderRadius: 999, padding: 14, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#fff", fontWeight: "600" },
  link: { textAlign: "center", marginTop: 16, color: "#3f3f46" },
  erro: { color: "#dc2626", fontSize: 13 },
});
