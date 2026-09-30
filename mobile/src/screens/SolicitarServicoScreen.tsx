import { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { ServiceCategory } from "../lib/types";
import type { RootStackParamList } from "../navigation/types";
import { apiFetch } from "../lib/api";
import BottomMenu from "../components/BottomMenu";

type Props = NativeStackScreenProps<RootStackParamList, "SolicitarServico">;

// Menu do contratante: Solicitar e Histórico.
const MENU_CONTRATANTE = [
  { screen: "SolicitarServico" as const, label: "Solicitar" },
  { screen: "MinhasSolicitacoes" as const, label: "Histórico" },
];

const CATEGORIAS: Record<ServiceCategory, { label: string; subcategorias: { value: string; label: string }[] }> = {
  manutencao_residencial: {
    label: "Manutenção residencial",
    subcategorias: [
      { value: "eletrica", label: "Elétrica" },
      { value: "hidraulica", label: "Hidráulica" },
      { value: "pequenos_reparos", label: "Pequenos reparos" },
    ],
  },
  servicos_domesticos: {
    label: "Serviços domésticos",
    subcategorias: [
      { value: "faxina", label: "Faxina" },
      { value: "jardinagem", label: "Jardinagem" },
    ],
  },
};

export default function SolicitarServicoScreen(_props: Props) {
  const [categoria, setCategoria] = useState<ServiceCategory>("manutencao_residencial");
  const [subcategoria, setSubcategoria] = useState(CATEGORIAS.manutencao_residencial.subcategorias[0].value);
  const [descricao, setDescricao] = useState("");
  const [status, setStatus] = useState<"idle" | "enviando" | "enviado" | "erro">("idle");
  const [erro, setErro] = useState<string | null>(null);

  function selecionarCategoria(value: ServiceCategory) {
    setCategoria(value);
    setSubcategoria(CATEGORIAS[value].subcategorias[0].value);
  }

  async function handleEnviar() {
    if (descricao.trim().length < 10) {
      setErro("Descreva a demanda com pelo menos 10 caracteres.");
      return;
    }

    setStatus("enviando");
    setErro(null);
    try {
      await apiFetch("/api/service-requests", {
        method: "POST",
        body: JSON.stringify({ categoria, subcategoria, descricao }),
      });
      setStatus("enviado");
      setDescricao("");
    } catch (err) {
      setStatus("erro");
      setErro(err instanceof Error ? err.message : "Erro ao enviar solicitação.");
    }
  }

  return (
    <View style={styles.wrapper}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Solicitar serviço</Text>
      <Text style={styles.subtitle}>RF02 — descreva o que você precisa.</Text>

      <Text style={styles.legend}>Categoria</Text>
      <View style={styles.chipRow}>
        {(Object.keys(CATEGORIAS) as ServiceCategory[]).map((c) => (
          <Pressable
            key={c}
            onPress={() => selecionarCategoria(c)}
            style={[styles.chip, categoria === c && styles.chipActive]}
          >
            <Text style={categoria === c ? styles.chipTextActive : styles.chipText}>
              {CATEGORIAS[c].label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.legend}>Tipo de serviço</Text>
      <View style={styles.chipRow}>
        {CATEGORIAS[categoria].subcategorias.map((s) => (
          <Pressable
            key={s.value}
            onPress={() => setSubcategoria(s.value)}
            style={[styles.chip, subcategoria === s.value && styles.chipActive]}
          >
            <Text style={subcategoria === s.value ? styles.chipTextActive : styles.chipText}>{s.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.legend}>Descreva a demanda</Text>
      <TextInput
        style={styles.textarea}
        value={descricao}
        onChangeText={setDescricao}
        multiline
        numberOfLines={4}
        placeholder="Ex.: torneira da cozinha vazando, preciso trocar o registro."
      />

      {erro && <Text style={styles.erro}>{erro}</Text>}
      {status === "enviado" && <Text style={styles.sucesso}>Solicitação enviada com sucesso!</Text>}

        <Pressable style={styles.button} onPress={handleEnviar} disabled={status === "enviando"}>
          <Text style={styles.buttonText}>{status === "enviando" ? "Enviando..." : "Enviar solicitação"}</Text>
        </Pressable>
      </ScrollView>
      <BottomMenu items={MENU_CONTRATANTE} activeScreen="SolicitarServico" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: "#fafafa" },
  container: { flexGrow: 1, padding: 24, gap: 10, backgroundColor: "#fafafa" },
  title: { fontSize: 26, fontWeight: "600" },
  subtitle: { color: "#71717a", marginBottom: 8 },
  legend: { fontSize: 13, color: "#52525b", marginTop: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: "#d4d4d8", borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  chipActive: { backgroundColor: "#18181b", borderColor: "#18181b" },
  chipText: { color: "#3f3f46", fontSize: 13 },
  chipTextActive: { color: "#fff", fontSize: 13, fontWeight: "600" },
  textarea: {
    borderWidth: 1,
    borderColor: "#d4d4d8",
    borderRadius: 10,
    padding: 12,
    minHeight: 100,
    textAlignVertical: "top",
  },
  button: { backgroundColor: "#18181b", borderRadius: 999, padding: 14, alignItems: "center", marginTop: 12 },
  buttonText: { color: "#fff", fontWeight: "600" },
  erro: { color: "#dc2626", fontSize: 13 },
  sucesso: { color: "#15803d", fontSize: 13 },
});
