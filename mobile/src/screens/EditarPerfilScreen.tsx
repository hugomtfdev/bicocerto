import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import AreaProfissional from "../components/AreaProfissional";
import { ui } from "../lib/ui";
import { useState } from "react";
import { Pressable, Text, TextInput } from "react-native";
import { apiFetch } from "../lib/api";
import { useAlteracao, usePerfilProfissional } from "../lib/usePerfilProfissional";
import { areasDoTrabalhador, CATEGORIAS, IDS_CATEGORIAS } from "../lib/categorias";
import type { WorkerProfile, ServiceCategory } from "../lib/types";
import SeletorAreasServico from "../components/SeletorAreasServico";

export default function EditarPerfilScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "EditarPerfil">) {
  const { perfil, erro, recarregar } = usePerfilProfissional();
  return <AreaProfissional carregado={!!perfil} erro={erro} recarregar={recarregar}>
    {perfil && <Formulario perfil={perfil} concluir={() => navigation.goBack()} />}
  </AreaProfissional>;
}

function Formulario({ perfil, concluir }: { perfil: WorkerProfile; concluir: () => void }) {
  const [bio, setBio] = useState(perfil.bio ?? "");
  const [categorias, setCategorias] = useState<ServiceCategory[]>(perfil.categorias);
  const [subcategorias, setSubcategorias] = useState<string[]>(areasDoTrabalhador(perfil));
  const semAreasSalvas = !perfil.subcategorias?.length;
  const [errosAreas, setErrosAreas] = useState<{ categorias?: string; subcategorias?: string }>({});
  const { alterar, alteracao, erro, ocupado, setConfirmacao } = useAlteracao();
  function salvarPerfil() {
    setErrosAreas({});
    if (categorias.length === 0) {
      setConfirmacao(null);
      setErrosAreas({ categorias: "Marque pelo menos um tipo de trabalho que você faz." });
      return;
    }
    const semArea = IDS_CATEGORIAS.find((id) => categorias.includes(id) && !CATEGORIAS[id].tipos.some((t) => subcategorias.includes(t.id)));
    if (semArea) {
      setConfirmacao(null);
      setErrosAreas({ subcategorias: `Escolha pelo menos uma área em ${CATEGORIAS[semArea].nome}.` });
      return;
    }
    void alterar("perfil", "Perfil atualizado.", async () => {
      await apiFetch("/api/workers/me", {
        method: "PUT",
        body: JSON.stringify({ bio: bio.trim() || null, categorias, subcategorias }),
      });
      concluir();
    });
  }

  return <>
        <Text style={ui.rotulo}>Apresentação</Text>
        <TextInput accessibilityLabel="Apresentação" style={ui.campo} value={bio} onChangeText={setBio}
          editable={!ocupado} multiline maxLength={500} />
        {semAreasSalvas && <Text accessibilityLiveRegion="polite" style={ui.rotulo}>
          Escolha abaixo o que você faz. Assim os moradores encontram você mais fácil na busca.
        </Text>}
        <SeletorAreasServico categorias={categorias} subcategorias={subcategorias} desabilitado={ocupado}
          onChange={(novasCategorias, novasAreas) => { setCategorias(novasCategorias); setSubcategorias(novasAreas); setErrosAreas({}); }}
          erroCategorias={errosAreas.categorias} erroSubcategorias={errosAreas.subcategorias} />
        <Pressable accessibilityRole="button" style={ui.botao} disabled={ocupado} onPress={salvarPerfil}>
          <Text style={ui.textoBotao}>{alteracao === "perfil" ? "Salvando…" : "Salvar perfil"}</Text>
        </Pressable>

    {erro && <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>}
  </>;
}
