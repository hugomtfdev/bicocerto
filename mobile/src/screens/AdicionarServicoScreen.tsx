import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import AreaProfissional from "../components/AreaProfissional";
import { ui } from "../lib/ui";
import { useState } from "react";
import { Pressable, Text, TextInput } from "react-native";
import { apiFetch } from "../lib/api";
import { useAlteracao, usePerfilProfissional } from "../lib/usePerfilProfissional";
import { areasDoTrabalhador, CATEGORIAS, IDS_CATEGORIAS } from "../lib/categorias";
import type { WorkerProfile, ServiceCategory, WorkerService } from "../lib/types";

export default function AdicionarServicoScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "AdicionarServico">) {
  const { perfil, erro, recarregar } = usePerfilProfissional();
  return <AreaProfissional carregado={!!perfil} erro={erro} recarregar={recarregar}>
    {perfil && <Formulario perfil={perfil} concluir={() => navigation.popTo("Servicos")} />}
  </AreaProfissional>;
}

function Formulario({ perfil, concluir }: { perfil: WorkerProfile; concluir: () => void }) {
  const areas = areasDoTrabalhador(perfil);
  const inicial = perfil.categorias.find(c => CATEGORIAS[c].tipos.some(t => areas.includes(t.id))) ?? perfil.categorias[0] ?? "manutencao_residencial";
  const [categoria, setCategoria] = useState<ServiceCategory>(inicial);
  const [subcategoria, setSubcategoria] = useState(CATEGORIAS[inicial].tipos.find(t => areas.includes(t.id))?.id ?? CATEGORIAS[inicial].tipos[0].id);
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const { alterar, alteracao, erro, ocupado, setErro, setConfirmacao } = useAlteracao();
  function publicarServico() {
    if (titulo.trim().length < 3) {
      setConfirmacao(null);
      setErro("Informe um nome de serviço com pelo menos 3 caracteres.");
      return;
    }
    void alterar("publicar", "Seu serviço foi publicado.", async () => {
      await apiFetch<WorkerService>("/api/workers/me/services", {
        method: "POST",
        body: JSON.stringify({ categoria, subcategoria, titulo: titulo.trim(), descricao: descricao.trim() || null }),
      });
      concluir();
    });
  }

  return <>
        <Text style={ui.rotulo}>Nome do serviço</Text>
        <TextInput accessibilityLabel="Nome do serviço" placeholder="Ex.: Troca de torneira" style={ui.campo} value={titulo}
          onChangeText={setTitulo} editable={!ocupado} maxLength={80} />
        <Text style={ui.rotulo}>Descrição do serviço (opcional)</Text>
        <TextInput accessibilityLabel="Descrição do serviço (opcional)" placeholder="Descrição (opcional)"
          style={ui.campo} value={descricao} onChangeText={setDescricao} editable={!ocupado} multiline maxLength={300} />
        <Text style={ui.rotulo}>Categoria da oferta</Text>
        {IDS_CATEGORIAS.map((id) => <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: categoria === id }}
          disabled={ocupado} style={[ui.card, categoria === id && ui.selecionado]} onPress={() => {
            if (id === categoria) return;
            setCategoria(id);
            setSubcategoria(CATEGORIAS[id].tipos[0].id);
          }}>
          <Text>{categoria === id ? "✓ " : ""}{CATEGORIAS[id].nome}</Text>
        </Pressable>)}
        <Text style={ui.rotulo}>Tipo de serviço</Text>
        {CATEGORIAS[categoria].tipos.map((tipo) => <Pressable key={tipo.id} accessibilityRole="radio"
          accessibilityState={{ checked: subcategoria === tipo.id }} disabled={ocupado}
          style={[ui.card, subcategoria === tipo.id && ui.selecionado]} onPress={() => setSubcategoria(tipo.id)}>
          <Text>{subcategoria === tipo.id ? "✓ " : ""}{tipo.nome}</Text>
        </Pressable>)}
        <Pressable accessibilityRole="button" style={ui.botao} disabled={ocupado} onPress={publicarServico}>
          <Text style={ui.textoBotao}>{alteracao === "publicar" ? "Publicando…" : "Publicar serviço"}</Text>
        </Pressable>
    {erro && <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>}
  </>;
}
