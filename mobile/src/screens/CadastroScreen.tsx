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

export default function CadastroScreen({ navigation }: Props) {
  const [role, setRole] = useState<Role>("contratante");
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
          navigation.reset({ index: 0, routes: [{ name: "Login" }] });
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

      navigation.reset({
        index: 0,
        routes: [{ name: role === "trabalhador" ? "PainelTrabalhador" : "SolicitarServico" }],
      });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao criar conta.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{completar ? "Completar perfil" : "Criar conta"}</Text>
      {completar && <Text>Sua conta já existe. Complete os dados abaixo para continuar.</Text>}
      {completar && <Pressable disabled={carregando} onPress={async () => {
        const { error } = await supabase.auth.signOut({ scope: "local" });
        if (error) { setErro(error.message); return; }
        navigation.reset({ index: 0, routes: [{ name: "Login" }] });
      }}><Text>Sair desta conta</Text></Pressable>}

      <View style={styles.roleSwitch}>
        {(["contratante", "trabalhador"] as const).map((r) => (
          <Pressable
            key={r}
            onPress={() => setRole(r)}
            style={[styles.roleOption, role === r && styles.roleOptionActive]}
          >
            <Text style={role === r ? styles.roleTextActive : styles.roleText}>
              {r === "contratante" ? "Sou contratante" : "Sou trabalhador"}
            </Text>
          </Pressable>
        ))}
      </View>

      <TextInput style={styles.input} placeholder="Nome completo" value={nome} onChangeText={setNome} />
      <TextInput
        style={styles.input}
        placeholder="Telefone"
        keyboardType="phone-pad"
        value={telefone}
        onChangeText={setTelefone}
      />
      <TextInput
        style={styles.input}
        placeholder="E-mail"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        editable={!completar}
      />
      <TextInput
        style={styles.input}
        placeholder="Senha"
        secureTextEntry
        value={senha}
        onChangeText={setSenha}
        editable={!completar}
      />

      {role === "trabalhador" && (
        <View style={styles.categorias}>
          <Text style={styles.legend}>Categorias que você atende</Text>
          {CATEGORIAS.map((c) => (
            <Pressable key={c.value} onPress={() => toggleCategoria(c.value)} style={styles.checkboxRow}>
              <View style={[styles.checkbox, categorias.includes(c.value) && styles.checkboxChecked]} />
              <Text>{c.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {erro && <Text style={styles.erro}>{erro}</Text>}

      <Pressable style={styles.button} onPress={handleCadastro} disabled={carregando}>
        <Text style={styles.buttonText}>{carregando ? "Salvando..." : completar ? "Salvar perfil" : "Criar conta"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, gap: 12, backgroundColor: "#fafafa" },
  title: { fontSize: 28, fontWeight: "600", marginBottom: 8 },
  roleSwitch: { flexDirection: "row", backgroundColor: "#f4f4f5", borderRadius: 999, padding: 4 },
  roleOption: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: "center" },
  roleOptionActive: { backgroundColor: "#fff", shadowOpacity: 0.1, shadowRadius: 2 },
  roleText: { color: "#71717a", fontSize: 13 },
  roleTextActive: { color: "#18181b", fontSize: 13, fontWeight: "600" },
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
