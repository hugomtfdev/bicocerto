import { cores } from "../lib/ui";
import { useEffect, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { usePreventRemove } from "@react-navigation/native";
import { Keyboard, Alert, View, Text, TextInput, Pressable, StyleSheet, ScrollView } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { ServiceCategory } from "../lib/types";
import type { RootStackParamList } from "../navigation/types";
import { supabase } from "../lib/supabase";
import SeletorAreasServico from "../components/SeletorAreasServico";
import { ApiError, apiFetch, lerPublico } from "../lib/api";
import {
  avaliarRequisitosSenha,
  formatarTelefone,
  limparTelefone,
  traduzirErroAuth,
  validarCamposCadastro,
  type CamposErroCadastro,
} from "../lib/validacaoCadastro";

type Props = NativeStackScreenProps<RootStackParamList, "Cadastro">;

type Role = "trabalhador" | "contratante";



function IconeOlho({ visivel }: { visivel: boolean }) {
  return (
    <View style={styles.eyeIconBox} accessible={false}>
      <View style={styles.eyeOutline}>
        <View style={styles.eyePupil} />
      </View>
      {!visivel && <View style={styles.eyeSlash} />}
    </View>
  );
}

export default function CadastroScreen({ navigation, route }: Props) {
  const [escolhendoAreas, setEscolhendoAreas] = useState(false);
  const [role, setRole] = useState<Role>(route.params?.oferecer ? "trabalhador" : "contratante");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [categorias, setCategorias] = useState<ServiceCategory[]>([]);
  const [subcategorias, setSubcategorias] = useState<string[]>([]);
  const [errosCampos, setErrosCampos] = useState<CamposErroCadastro>({});
  const [tentouEnviar, setTentouEnviar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [completar, setCompletar] = useState(false);

  usePreventRemove(escolhendoAreas && !carregando, () => setEscolhendoAreas(false));

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setCompletar(true);
        setEmail(data.session.user.email ?? "");
      }
    });
  }, []);

  const requisitosSenha = avaliarRequisitosSenha(senha);
  const itensSenha = [
    { chave: "minimo6", texto: "Pelo menos 6 caracteres", atendido: requisitosSenha.minimo6 },
    { chave: "maiuscula", texto: "Pelo menos 1 letra maiúscula (A-Z)", atendido: requisitosSenha.maiuscula },
    { chave: "minuscula", texto: "Pelo menos 1 letra minúscula (a-z)", atendido: requisitosSenha.minuscula },
    {
      chave: "numero",
      texto: "Pelo menos 1 número (0-9)",
      atendido: requisitosSenha.numero,
    },
  ] as const;

  function limparErroCampo(campo: keyof CamposErroCadastro) {
    setErrosCampos((prev) => {
      if (!prev[campo]) return prev;
      const proximo = { ...prev };
      delete proximo[campo];
      return proximo;
    });
  }

  async function handleCadastro() {
    setErro(null);
    setTentouEnviar(true);

    const errosValidacao = validarCamposCadastro({
      role,
      nome,
      telefone,
      email,
      senha,
      categorias,
      subcategorias,
      completar,
    });

    if (role === "trabalhador" && !escolhendoAreas) {
      delete errosValidacao.categorias;
      delete errosValidacao.subcategorias;
      if (Object.keys(errosValidacao).length === 0) {
        Keyboard.dismiss();
        setErrosCampos({});
        setTentouEnviar(false);
        setEscolhendoAreas(true);
        return;
      }
    }
    if (Object.keys(errosValidacao).length > 0) {
      setErrosCampos(errosValidacao);
      return;
    }

    setErrosCampos({});
    setCarregando(true);

    const telefoneLimpo = limparTelefone(telefone);
    const nomeLimpo = nome.trim();
    const emailLimpo = email.trim();
    const corpoPerfil =
      role === "trabalhador"
        ? { role, nome: nomeLimpo, telefone: telefoneLimpo, cidade: "Morro Agudo - SP", categorias, subcategorias }
        : { role, nome: nomeLimpo, telefone: telefoneLimpo, cidade: "Morro Agudo - SP" };

    try {
      // A conta pode existir sem perfil se a API falhou ou exigiu confirmação de e-mail.
      const { data: sessao } = await supabase.auth.getSession();
      if (!sessao.session) {
        await lerPublico("/api/users/validate-signup", {
          method: "POST",
          body: JSON.stringify({
            ...corpoPerfil,
            email: emailLimpo,
          }),
        });

        const { data, error } = await supabase.auth.signUp({ email: emailLimpo, password: senha });
        if (error) throw error;
        if (!data.session) {
          Alert.alert(
            "Confirme seu e-mail",
            "Abra o link enviado ao seu e-mail e depois entre no aplicativo para completar o perfil."
          );
          navigation.reset({
            index: 0,
            routes: [{ name: "Login", params: { profissional: route.params?.profissional } }],
          });
          return;
        }
        setCompletar(true);
      }

      await apiFetch("/api/users/profile", {
        method: "POST",
        body: JSON.stringify(corpoPerfil),
      });

      const profissional = route.params?.profissional;
      if (role === "contratante" && profissional) {
        navigation.reset({ index: 0, routes: [{ name: "SolicitarServico", params: { profissional } }] });
      } else {
        navigation.reset({
          index: 0,
          routes: [{ name: role === "trabalhador" ? "PainelTrabalhador" : "MinhasSolicitacoes" }],
        });
      }
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        const campos = err.fields as CamposErroCadastro;
        setErrosCampos(campos);
        if (campos.nome || campos.telefone || campos.email || campos.senha) setEscolhendoAreas(false);
      } else {
        setErro(traduzirErroAuth(err));
      }
    } finally {
      setCarregando(false);
    }
  }

  return (
    <SafeAreaView edges={["bottom", "left", "right"]} style={{ flex: 1, backgroundColor: cores.fundo }}>
    <ScrollView key={escolhendoAreas ? "areas" : "dados"} automaticallyAdjustKeyboardInsets contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {role === "trabalhador" && <Text accessibilityLiveRegion="polite">Etapa {escolhendoAreas ? 2 : 1} de 2</Text>}
      {!escolhendoAreas && <>
      {completar && <Text>Sua conta já existe. Complete os dados abaixo para continuar.</Text>}
      {completar && (
        <Pressable
          disabled={carregando}
          onPress={async () => {
            const { error } = await supabase.auth.signOut({ scope: "local" });
            if (error) {
              setErro(error.message);
              return;
            }
            navigation.reset({
              index: 0,
              routes: [{ name: "Login", params: { profissional: route.params?.profissional } }],
            });
          }}
        >
          <Text>Sair desta conta</Text>
        </Pressable>
      )}

      <Text style={styles.legend}>O que você quer fazer?</Text>
      <View style={styles.roleSwitch}>
        {(["contratante", "trabalhador"] as const).map((r) => (
          <Pressable
            key={r}
            accessibilityRole="radio"
            accessibilityState={{ checked: role === r }}
            onPress={() => {
              setRole(r);
              limparErroCampo("categorias");
              limparErroCampo("subcategorias");
            }}
            style={[styles.roleOption, role === r && styles.roleOptionActive]}
          >
            <Text style={role === r ? styles.roleTextActive : styles.roleText}>
              {r === "contratante" ? "Contratar um serviço" : "Oferecer meu trabalho"}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.fieldGroup}>
        <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: "600" }}>Dados da conta</Text>
        <Text style={styles.legend}>Nome completo</Text>
        <TextInput
          style={[styles.input, errosCampos.nome && styles.inputError]}
          accessibilityLabel="Nome completo"
          autoComplete="name"
          value={nome}
          onChangeText={(texto) => {
            setNome(texto);
            limparErroCampo("nome");
          }}
        />
        {errosCampos.nome && (
          <Text accessibilityLiveRegion="polite" style={styles.fieldError}>
            {errosCampos.nome}
          </Text>
        )}
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.legend}>Telefone</Text>
        <TextInput
          style={[styles.input, errosCampos.telefone && styles.inputError]}
          accessibilityLabel="Telefone"
          placeholder="Ex.: (16) 99999-9999"
          keyboardType="number-pad"
          textContentType="telephoneNumber"
          maxLength={15}
          value={telefone}
          onChangeText={(texto) => {
            setTelefone(formatarTelefone(texto));
            limparErroCampo("telefone");
          }}
        />
        {errosCampos.telefone && (
          <Text accessibilityLiveRegion="polite" style={styles.fieldError}>
            {errosCampos.telefone}
          </Text>
        )}
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.legend}>E-mail</Text>
        <TextInput
          style={[
            styles.input,
            completar && styles.inputDisabled,
            completar && styles.textDisabled,
            errosCampos.email && styles.inputError,
          ]}
          accessibilityLabel="E-mail"
          placeholder="seu@email.com"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={(texto) => {
            setEmail(texto);
            limparErroCampo("email");
          }}
          editable={!completar}
        />
        {errosCampos.email && (
          <Text accessibilityLiveRegion="polite" style={styles.fieldError}>
            {errosCampos.email}
          </Text>
        )}
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.legend}>Senha (mínimo de 6 caracteres)</Text>
        <View
          style={[
            styles.passwordContainer,
            completar && styles.inputDisabled,
            errosCampos.senha && styles.inputError,
          ]}
        >
          <TextInput
            style={[styles.passwordInput, completar && styles.textDisabled]}
            accessibilityLabel="Senha"
            placeholder="Mínimo de 6 caracteres"
            autoCapitalize="none"
            autoComplete="new-password"
            secureTextEntry={!mostrarSenha}
            value={senha}
            onChangeText={(texto) => {
              setSenha(texto);
              limparErroCampo("senha");
            }}
            editable={!completar}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
            accessibilityState={{ checked: mostrarSenha }}
            disabled={completar}
            hitSlop={8}
            onPress={() => setMostrarSenha((prev) => !prev)}
            style={styles.eyeButton}
          >
            <IconeOlho visivel={mostrarSenha} />
          </Pressable>
        </View>

        {!completar && (
          <View style={styles.checklist}>
            {itensSenha.map((item) => {
              const mostrarErro = !item.atendido && tentouEnviar;
              return (
                <View key={item.chave} style={styles.checklistItem}>
                  <View
                    style={[
                      styles.checklistBadge,
                      item.atendido
                        ? styles.badgeOk
                        : mostrarErro
                          ? styles.badgeError
                          : styles.badgePending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.checklistIcon,
                        item.atendido
                          ? styles.iconOk
                          : mostrarErro
                            ? styles.iconError
                            : styles.iconPending,
                      ]}
                    >
                      {item.atendido ? "✓" : mostrarErro ? "✕" : "•"}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.checklistText,
                      item.atendido
                        ? styles.textOk
                        : mostrarErro
                          ? styles.textError
                          : styles.textPending,
                    ]}
                  >
                    {item.texto}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {errosCampos.senha && (
          <Text accessibilityLiveRegion="polite" style={styles.fieldError}>
            {errosCampos.senha}
          </Text>
        )}
      </View>

      </>}
      {escolhendoAreas && <>
        <Text accessibilityRole="header" style={styles.title}>Áreas de atuação</Text>
        <SeletorAreasServico
          categorias={categorias}
          subcategorias={subcategorias}
          onChange={(novasCategorias, novasAreas) => {
            setCategorias(novasCategorias);
            setSubcategorias(novasAreas);
            limparErroCampo("categorias");
            limparErroCampo("subcategorias");
          }}
          erroCategorias={errosCampos.categorias}
          erroSubcategorias={errosCampos.subcategorias}
        />
      </>}

      {erro && (
        <Text accessibilityLiveRegion="polite" style={styles.erro}>
          {erro}
        </Text>
      )}

      <Pressable accessibilityRole="button" style={styles.button} onPress={handleCadastro} disabled={carregando}>
        <Text style={styles.buttonText}>{carregando ? "Salvando..." : role === "trabalhador" && !escolhendoAreas ? "Continuar para áreas de atuação" : completar ? "Salvar perfil" : "Criar conta"}</Text>
      </Pressable>
      {escolhendoAreas && <Pressable accessibilityRole="button" disabled={carregando} style={styles.voltar} onPress={() => setEscolhendoAreas(false)}>
        <Text style={styles.roleText}>Voltar aos dados</Text>
      </Pressable>}
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  voltar: { minHeight: 48, justifyContent: "center" },
  container: { flexGrow: 1, padding: 24, gap: 14, backgroundColor: cores.fundo },
  title: { fontSize: 28, fontWeight: "600", marginBottom: 4 },
  roleSwitch: { flexDirection: "row", backgroundColor: "#f4f4f5", borderRadius: 999, padding: 4 },
  roleOption: {
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: "center",
  },
  roleOptionActive: { backgroundColor: cores.acao },
  roleText: { textAlign: "center", color: "#374151", fontSize: 16 },
  roleTextActive: { textAlign: "center", color: "#fff", fontSize: 16, fontWeight: "600" },
  fieldGroup: { gap: 4 },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#d4d4d8", borderRadius: 10, padding: 12 },
  inputDisabled: { backgroundColor: "#f4f4f5" },
  textDisabled: { color: "#71717a" },
  inputError: { borderColor: "#dc2626", borderWidth: 1.5 },
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#d4d4d8",
    borderRadius: 10,
  },
  passwordInput: { flex: 1, padding: 12 },
  eyeButton: { width: 46, height: 46, alignItems: "center", justifyContent: "center" },
  eyeIconBox: { width: 24, height: 18, alignItems: "center", justifyContent: "center" },
  eyeOutline: {
    width: 22,
    height: 13,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#52525b",
    alignItems: "center",
    justifyContent: "center",
  },
  eyePupil: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#52525b" },
  eyeSlash: {
    position: "absolute",
    width: 22,
    height: 2,
    backgroundColor: "#52525b",
    transform: [{ rotate: "-35deg" }],
  },
  checklist: { gap: 6, marginTop: 6 },
  checklistItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  checklistBadge: { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  badgeOk: { backgroundColor: "#dcfce7" },
  badgeError: { backgroundColor: "#fee2e2" },
  badgePending: { backgroundColor: "#e4e4e7" },
  checklistIcon: { fontSize: 11, fontWeight: "700" },
  iconOk: { color: "#15803d" },
  iconError: { color: "#b91c1c" },
  iconPending: { color: "#71717a" },
  checklistText: { fontSize: 13, flex: 1 },
  textOk: { color: "#15803d", fontWeight: "600" },
  textError: { color: "#b91c1c", fontWeight: "500" },
  textPending: { color: "#52525b" },
  categorias: { gap: 8, marginTop: 4 },
  legend: { fontSize: 13, color: "#52525b", marginBottom: 2 },
  checkboxRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  checkbox: { width: 18, height: 18, borderRadius: 4, borderWidth: 1, borderColor: "#a1a1aa" },
  checkboxChecked: { backgroundColor: cores.acao, borderColor: cores.texto },
  fieldError: { color: "#dc2626", fontSize: 13, fontWeight: "500", marginTop: 2 },
  button: { backgroundColor: cores.acao, borderRadius: 999, padding: 14, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#fff", fontWeight: "600" },
  erro: { color: "#dc2626", fontSize: 13, fontWeight: "500" },
});
