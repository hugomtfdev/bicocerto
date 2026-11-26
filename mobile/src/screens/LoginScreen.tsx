import { useEffect, useState } from "react";
import { View, StyleSheet } from "react-native";
import { Texto as Text, CampoTexto as TextInput, Acao as Pressable } from "../components/Controles";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { supabase } from "../lib/supabase";
import { apiFetch, ApiError } from "../lib/api";
import { tokens } from "../lib/design-tokens.generated";

const { cor, espaco, fonte, raio, alvoToque } = tokens;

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
        accessibilityLabel="E-mail"
        placeholder="E-mail"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        accessibilityLabel="Senha"
        placeholder="Senha"
        secureTextEntry
        value={senha}
        onChangeText={setSenha}
      />

      {erro && <Text accessibilityRole="alert" style={styles.erro}>{erro}</Text>}

      <Pressable accessibilityRole="button" style={styles.button} onPress={handleLogin} disabled={carregando}>
        <Text style={styles.buttonText}>{carregando ? "Entrando..." : "Entrar"}</Text>
      </Pressable>

      <Pressable accessibilityRole="link" style={styles.linkAcao} onPress={() => navigation.navigate("Cadastro")}>
        <Text style={styles.link}>Não tem conta? Criar conta</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: espaco[24], gap: espaco[12], backgroundColor: cor.creme },
  title: { color: cor.petroleo, fontSize: fonte.titulo, fontWeight: "600", marginBottom: espaco[8] },
  input: { minHeight: alvoToque, backgroundColor: cor.branco, borderWidth: 1, borderColor: cor.secundario, borderRadius: raio.campo, padding: espaco[12] },
  button: { minHeight: alvoToque, justifyContent: "center", backgroundColor: cor.ambar, borderRadius: raio.pill, padding: espaco[14], alignItems: "center", marginTop: espaco[8] },
  buttonText: { color: cor.texto, fontWeight: "600" },
  linkAcao: { justifyContent: "center", minHeight: alvoToque, marginTop: espaco[16] },
  link: { textAlign: "center", color: cor.petroleo, textDecorationLine: "underline" },
  erro: { borderLeftWidth: espaco[4], borderLeftColor: cor.recusado, paddingLeft: espaco[8], color: cor.texto, fontSize: fonte.menor },
});
