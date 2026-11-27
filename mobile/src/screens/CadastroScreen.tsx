import { useEffect, useState } from "react";
import { Alert, View, Text, TextInput, Pressable, StyleSheet, ScrollView } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { ServiceCategory } from "../lib/types";
import type { RootStackParamList } from "../navigation/types";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";

type Props = NativeStackScreenProps<RootStackParamList, "Cadastro">;

type Role = "trabalhador" | "contratante";

const CATEGORIAS: { value: ServiceCategory; label: string }[] = [
  { value: "manutencao_residencial", label: "Manutenção residencial" },
  { value: "servicos_domesticos", label: "Serviços domésticos" },
];

export default function CadastroScreen({ navigation, route }: Props) {
  const [role, setRole] = useState<Role>(route.params?.oferecer ? "trabalhador" : "contratante");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [categorias, setCategorias] = useState<ServiceCategory[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [completar, setCompletar] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) { setCompletar(true); setEmail(data.session.user.email ?? ""); }
    });
  }, []);

  function toggleCategoria(value: ServiceCategory) {
    setCategorias((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value]
    );
  }

  async function handleCadastro() {
    setErro(null);

    if (nome.trim().length < 2 || telefone.trim().length < 8) {
      setErro("Informe nome e telefone válidos."); return;
    }

    if (role === "trabalhador" && categorias.length === 0) {
      setErro("Selecione ao menos uma categoria de atendimento.");
      return;
    }

    setCarregando(true);
    try {
      // A conta pode existir sem perfil se a API falhou ou exigiu confirmação de e-mail.
      const { data: sessao } = await supabase.auth.getSession();
      if (!sessao.session) {
        if (senha.length < 6) throw new Error("Use uma senha com pelo menos 6 caracteres.");
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha });
        if (error) throw error;
        if (!data.session) {
          Alert.alert("Confirme seu e-mail", "Abra o link enviado ao seu e-mail e depois entre no aplicativo para completar o perfil.");
          navigation.reset({ index: 0, routes: [{ name: "Login", params: { profissional: route.params?.profissional } }] });
          return;
        }
        setCompletar(true);
      }

      await apiFetch("/api/users/profile", {
        method: "POST",
        body: JSON.stringify(
          role === "trabalhador"
            ? { role, nome, telefone, cidade: "Morro Agudo - SP", categorias }
            : { role, nome, telefone, cidade: "Morro Agudo - SP" }
        ),
      });

      const profissional = route.params?.profissional;
      if (role === "contratante" && profissional) {
        navigation.reset({ index: 0, routes: [{ name: "SolicitarServico", params: { profissional } }] });
      } else {
        navigation.reset({ index: 0, routes: [{ name: role === "trabalhador" ? "PainelTrabalhador" : "MinhasSolicitacoes" }] });
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao criar conta.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{completar ? "Completar perfil" : "Criar conta"}</Text>
      {completar && <Text>Sua conta já existe. Complete os dados abaixo para continuar.</Text>}
      {completar && <Pressable disabled={carregando} onPress={async () => {
        const { error } = await supabase.auth.signOut({ scope: "local" });
        if (error) { setErro(error.message); return; }
        navigation.reset({ index: 0, routes: [{ name: "Login", params: { profissional: route.params?.profissional } }] });
      }}><Text>Sair desta conta</Text></Pressable>}

      <Text style={styles.legend}>O que você quer fazer?</Text>
      <View style={styles.roleSwitch}>
        {(["contratante", "trabalhador"] as const).map((r) => (
          <Pressable
            key={r}
            accessibilityRole="radio"
            accessibilityState={{ checked: role === r }}
            onPress={() => setRole(r)}
            style={[styles.roleOption, role === r && styles.roleOptionActive]}
          >
            <Text style={role === r ? styles.roleTextActive : styles.roleText}>
              {r === "contratante" ? "Contratar um serviço" : "Oferecer meu trabalho"}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.legend}>Nome completo</Text>
      <TextInput style={styles.input} accessibilityLabel="Nome completo" autoComplete="name" value={nome} onChangeText={setNome} />
      <Text style={styles.legend}>Telefone</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel="Telefone"
        placeholder="DDD e número"
        keyboardType="phone-pad"
        value={telefone}
        onChangeText={setTelefone}
      />
      <Text style={styles.legend}>E-mail</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel="E-mail"
        placeholder="seu@email.com"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        editable={!completar}
      />
      <Text style={styles.legend}>Senha</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel="Senha"
        placeholder="Pelo menos 6 caracteres"
        secureTextEntry
        value={senha}
        onChangeText={setSenha}
        editable={!completar}
      />

      {role === "trabalhador" && (
        <View style={styles.categorias}>
          <Text style={styles.legend}>Categorias que você atende</Text>
          {CATEGORIAS.map((c) => (
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: categorias.includes(c.value) }} key={c.value} onPress={() => toggleCategoria(c.value)} style={styles.checkboxRow}>
              <View style={[styles.checkbox, categorias.includes(c.value) && styles.checkboxChecked]} />
              <Text>{c.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {erro && <Text accessibilityLiveRegion="polite" style={styles.erro}>{erro}</Text>}

      <Pressable accessibilityRole="button" style={styles.button} onPress={handleCadastro} disabled={carregando}>
        <Text style={styles.buttonText}>{carregando ? "Salvando..." : completar ? "Salvar perfil" : "Criar conta"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, gap: 12, backgroundColor: "#faf7f2" },
  title: { fontSize: 28, fontWeight: "600", marginBottom: 8 },
  roleSwitch: { flexDirection: "row", backgroundColor: "#f4f4f5", borderRadius: 999, padding: 4 },
  roleOption: { flex: 1, minHeight: 48, justifyContent: "center", paddingVertical: 8, borderRadius: 999, alignItems: "center" },
  roleOptionActive: { backgroundColor: "#0f4c5c" },
  roleText: { textAlign: "center", color: "#374151", fontSize: 16 },
  roleTextActive: { textAlign: "center", color: "#fff", fontSize: 16, fontWeight: "600" },
  input: { borderWidth: 1, borderColor: "#d4d4d8", borderRadius: 10, padding: 12 },
  categorias: { gap: 8, marginTop: 4 },
  legend: { fontSize: 13, color: "#52525b", marginBottom: 4 },
  checkboxRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  checkbox: { width: 18, height: 18, borderRadius: 4, borderWidth: 1, borderColor: "#a1a1aa" },
  checkboxChecked: { backgroundColor: "#18181b", borderColor: "#18181b" },
  button: { backgroundColor: "#18181b", borderRadius: 999, padding: 14, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#fff", fontWeight: "600" },
  erro: { color: "#dc2626", fontSize: 13 },
});
