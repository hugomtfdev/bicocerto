import { useEffect, useState } from "react";
import { Alert, View, StyleSheet, ScrollView } from "react-native";
import { Texto as Text, CampoTexto as TextInput, Acao as Pressable } from "../components/Controles";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { ServiceCategory } from "../lib/types";
import type { RootStackParamList } from "../navigation/types";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";
import { tokens } from "../lib/design-tokens.generated";

const { cor, espaco, fonte, raio, sombra, sombraOffset, alvoToque } = tokens;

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
      {completar && <Pressable accessibilityRole="button" style={styles.linkAcao} disabled={carregando} onPress={async () => {
        const { error } = await supabase.auth.signOut({ scope: "local" });
        if (error) { setErro(error.message); return; }
        navigation.reset({ index: 0, routes: [{ name: "Login" }] });
      }}><Text>Sair desta conta</Text></Pressable>}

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
              {r === "contratante" ? "Sou contratante" : "Sou trabalhador"}
            </Text>
          </Pressable>
        ))}
      </View>

      <TextInput style={styles.input} accessibilityLabel="Nome completo" placeholder="Nome completo" value={nome} onChangeText={setNome} />
      <TextInput
        style={styles.input}
        accessibilityLabel="Telefone"
        placeholder="Telefone"
        keyboardType="phone-pad"
        value={telefone}
        onChangeText={setTelefone}
      />
      <TextInput
        style={styles.input}
        accessibilityLabel="E-mail"
        placeholder="E-mail"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        editable={!completar}
      />
      <TextInput
        style={styles.input}
        accessibilityLabel="Senha"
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
            <Pressable key={c.value} accessibilityRole="checkbox" accessibilityState={{ checked: categorias.includes(c.value) }} onPress={() => toggleCategoria(c.value)} style={styles.checkboxRow}>
              <View style={[styles.checkbox, categorias.includes(c.value) && styles.checkboxChecked]} />
              <Text>{c.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {erro && <Text accessibilityRole="alert" style={styles.erro}>{erro}</Text>}

      <Pressable accessibilityRole="button" style={styles.button} onPress={handleCadastro} disabled={carregando}>
        <Text style={styles.buttonText}>{carregando ? "Salvando..." : completar ? "Salvar perfil" : "Criar conta"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: espaco[24], gap: espaco[12], backgroundColor: cor.creme },
  title: { color: cor.petroleo, fontSize: fonte.titulo, fontWeight: "600", marginBottom: espaco[8] },
  roleSwitch: { flexDirection: "row", backgroundColor: cor.creme, borderRadius: raio.pill, padding: espaco[4] },
  roleOption: { flex: 1, minHeight: alvoToque, justifyContent: "center", paddingVertical: espaco[8], borderRadius: raio.pill, alignItems: "center" },
  roleOptionActive: { backgroundColor: cor.branco, ...sombra, shadowOffset: sombraOffset },
  roleText: { color: cor.secundario, fontSize: fonte.menor },
  roleTextActive: { color: cor.texto, fontSize: fonte.menor, fontWeight: "600" },
  input: { minHeight: alvoToque, backgroundColor: cor.branco, borderWidth: 1, borderColor: cor.secundario, borderRadius: raio.campo, padding: espaco[12] },
  categorias: { gap: espaco[8], marginTop: espaco[4] },
  legend: { fontSize: fonte.menor, color: cor.secundario, marginBottom: espaco[4] },
  checkboxRow: { minHeight: alvoToque, flexDirection: "row", alignItems: "center", gap: espaco[10] },
  checkbox: { width: 18, height: 18, borderRadius: raio.marcador, borderWidth: 1, borderColor: cor.secundario },
  checkboxChecked: { backgroundColor: cor.petroleo, borderColor: cor.petroleo },
  linkAcao: { minHeight: alvoToque, justifyContent: "center" },
  button: { minHeight: alvoToque, justifyContent: "center", backgroundColor: cor.ambar, borderRadius: raio.pill, padding: espaco[14], alignItems: "center", marginTop: espaco[8] },
  buttonText: { color: cor.texto, fontWeight: "600" },
  erro: { borderLeftWidth: espaco[4], borderLeftColor: cor.recusado, paddingLeft: espaco[8], color: cor.texto, fontSize: fonte.menor },
});
