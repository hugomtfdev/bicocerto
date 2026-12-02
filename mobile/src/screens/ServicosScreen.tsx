import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import AreaProfissional from "../components/AreaProfissional";
import Acao from "../components/Acao";
import { ui } from "../lib/ui";
import { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { useAlteracao, usePerfilProfissional } from "../lib/usePerfilProfissional";
import { apiFetch } from "../lib/api";
import type { WorkerService } from "../lib/types";
import { nomeTipo } from "../lib/categorias";
import BottomMenu from "../components/BottomMenu";

export default function ServicosScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "Servicos">) {
  const { perfil, setPerfil, erro: erroCarga, recarregar } = usePerfilProfissional();
  const { alterar, alteracao, erro, confirmacao, ocupado } = useAlteracao();
  const [editando, setEditando] = useState("");
  const [detalhes, setDetalhes] = useState("");
  function confirmarRemocao(servico: WorkerService) {
    Alert.alert("Remover serviço?", `“${servico.titulo}” sairá do seu catálogo.`, [
      { text: "Voltar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: () => alterar(servico.id, "Serviço removido do catálogo.", async () => {
          await apiFetch(`/api/workers/me/services/${servico.id}`, { method: "DELETE" });
          setPerfil((atual) => atual && { ...atual, servicos: atual.servicos.filter((item) => item.id !== servico.id) });
        }),
      },
    ]);
  }

  return <AreaProfissional carregado={!!perfil} erro={erroCarga} recarregar={recarregar} menu={<BottomMenu activeScreen="Servicos" />}>
    {perfil && <>
      <Acao texto="Adicionar serviço" disabled={ocupado} onPress={() => navigation.navigate("AdicionarServico")} />
      {erro && <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>}
    {confirmacao && <Text accessibilityLiveRegion="polite">{confirmacao}</Text>}
        {perfil.servicos.length === 0 && <Text>Você ainda não publicou serviços.</Text>}
        {perfil.servicos.map((servico) => <View key={servico.id} style={ui.card}>
          <Text style={ui.rotulo}>{servico.titulo}</Text>
          <Text>{nomeTipo(servico.categoria, servico.subcategoria)}</Text>
          {!!servico.descricao && <Text>{servico.descricao}</Text>}
          {editando === servico.id ? <>
            <Text style={ui.rotulo}>Descrição de {servico.titulo}</Text>
            <TextInput accessibilityLabel="Descrição do serviço" style={ui.campo} multiline maxLength={300}
              editable={!ocupado} value={detalhes} onChangeText={setDetalhes} />
            <Acao texto="Salvar descrição" disabled={ocupado} onPress={() => alterar("descricao", "Descrição salva.", async () => {
              const salvo = await apiFetch<WorkerService>("/api/workers/me/services/" + servico.id, {
                method: "PATCH", body: JSON.stringify({ descricao: detalhes }),
              });
              setPerfil(p => p && { ...p, servicos: p.servicos.map(s => s.id === salvo.id ? salvo : s) });
              setEditando("");
            })} />
            <Acao secundaria texto="Cancelar edição" disabled={ocupado} onPress={() => setEditando("")} />
          </> : <Acao secundaria texto="Editar descrição" disabled={ocupado} onPress={() => { setEditando(servico.id); setDetalhes(servico.descricao ?? ""); }} />}
          <Pressable accessibilityRole="button" accessibilityLabel={`Remover ${servico.titulo}`} disabled={ocupado}
            style={ui.campo} onPress={() => confirmarRemocao(servico)}>
            <Text style={ui.erro}>{alteracao === servico.id ? "Removendo…" : "Remover serviço"}</Text>
          </Pressable>
        </View>)}
    </>}
  </AreaProfissional>;
}
