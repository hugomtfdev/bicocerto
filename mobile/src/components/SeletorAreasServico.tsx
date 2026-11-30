import { Pressable, Text, View } from "react-native";
import { CATEGORIAS, IDS_CATEGORIAS, nomeTipo } from "../lib/categorias";
import type { ServiceCategory } from "../lib/types";
import { ui } from "../lib/ui";

interface Props {
  categorias: ServiceCategory[];
  subcategorias: string[];
  onChange: (categorias: ServiceCategory[], subcategorias: string[]) => void;
  erroCategorias?: string;
  erroSubcategorias?: string;
  desabilitado?: boolean;
}

// Passo 1: tipo de trabalho. Passo 2: áreas de cada tipo marcado.
// Desmarcar um tipo limpa as áreas dele.
export default function SeletorAreasServico({
  categorias, subcategorias, onChange, erroCategorias, erroSubcategorias, desabilitado,
}: Props) {
  function alternarCategoria(id: ServiceCategory) {
    if (categorias.includes(id)) {
      const areas = CATEGORIAS[id].tipos.map((t) => t.id);
      onChange(categorias.filter((c) => c !== id), subcategorias.filter((s) => !areas.includes(s)));
    } else {
      onChange([...categorias, id], subcategorias);
    }
  }

  function alternarArea(area: string) {
    onChange(categorias, subcategorias.includes(area) ? subcategorias.filter((s) => s !== area) : [...subcategorias, area]);
  }

  return (
    <View style={{ gap: 10 }}>
      <Text accessibilityRole="header" style={ui.rotulo}>1. Qual tipo de trabalho você faz?</Text>
      <Text>Toque para marcar. Você pode marcar os dois.</Text>
      {IDS_CATEGORIAS.map((id) => {
        const marcada = categorias.includes(id);
        return (
          <Pressable key={id} accessibilityRole="checkbox" accessibilityState={{ checked: marcada, disabled: !!desabilitado }}
            disabled={desabilitado} onPress={() => alternarCategoria(id)}
            style={[ui.card, { minHeight: 64, flexDirection: "row", alignItems: "center" }, marcada && ui.selecionado,
              !!erroCategorias && !marcada && { borderColor: "#b91c1c" }]}>
            <Text style={{ fontSize: 30 }}>{CATEGORIAS[id].icone}</Text>
            <View style={{ flex: 1 }}>
              <Text style={ui.rotulo}>{CATEGORIAS[id].nome}</Text>
              <Text>{CATEGORIAS[id].descricao}</Text>
            </View>
            <Text style={{ fontSize: 22 }}>{marcada ? "✓" : ""}</Text>
          </Pressable>
        );
      })}
      {!!erroCategorias && <Text accessibilityLiveRegion="polite" style={ui.erro}>{erroCategorias}</Text>}

      {categorias.length > 0 && <>
        <Text accessibilityRole="header" style={ui.rotulo}>2. O que você faz?</Text>
        {IDS_CATEGORIAS.filter((id) => categorias.includes(id)).map((id) => <View key={id} style={{ gap: 8 }}>
          <Text style={ui.rotulo}>{CATEGORIAS[id].icone} {CATEGORIAS[id].nome}</Text>
          {CATEGORIAS[id].tipos.map((tipo) => {
            const marcada = subcategorias.includes(tipo.id);
            return (
              <Pressable key={tipo.id} accessibilityRole="checkbox" accessibilityState={{ checked: marcada, disabled: !!desabilitado }}
                disabled={desabilitado} onPress={() => alternarArea(tipo.id)}
                style={[ui.card, { minHeight: 64, flexDirection: "row", alignItems: "center" }, marcada && ui.selecionado]}>
                <Text style={{ fontSize: 26 }}>{tipo.icone}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={ui.rotulo}>{tipo.nome}</Text>
                  <Text>{tipo.exemplos}</Text>
                </View>
                <Text style={{ fontSize: 22 }}>{marcada ? "✓" : ""}</Text>
              </Pressable>
            );
          })}
        </View>)}
        {!!erroSubcategorias && <Text accessibilityLiveRegion="polite" style={ui.erro}>{erroSubcategorias}</Text>}
        {subcategorias.length > 0 && (
          <Text accessibilityLiveRegion="polite" style={ui.rotulo}>
            Você escolheu: {subcategorias.map((s) => nomeTipo(categorias.find((c) => CATEGORIAS[c].tipos.some((t) => t.id === s)) ?? categorias[0], s)).join(" · ")}
          </Text>
        )}
      </>}
    </View>
  );
}
