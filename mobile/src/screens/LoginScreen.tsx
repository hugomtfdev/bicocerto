import { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export default function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function handleLogin() {
    setErro(null);
    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });

    if (error) {
      setCarregando(false);
      setErro("E-mail ou senha inválidos.");
      return;
    }

    // Identifica o papel do usuário logado e redireciona pra tela correspondente
    try {
      const perfil = await apiFetch<{ role: "trabalhador" | "contratante" }>("/api/users/me");
      if (perfil.role === "trabalhador") {
        navigation.reset({ index: 0, routes: [{ name: "PainelTrabalhador" }] });
      } else {
        navigation.reset({ index: 0, routes: [{ name: "SolicitarServico" }] });
      }
    } catch {
      navigation.reset({ index: 0, routes: [{ name: "SolicitarServico" }] });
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
