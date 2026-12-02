import { useEffect, useState } from "react";
import { useHeaderHeight } from "@react-navigation/elements";
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { lerPublico } from "../lib/api";
import { CATEGORIAS, IDS_CATEGORIAS, resumoAreas, tipoPorId } from "../lib/categorias";
import type { ServiceCategory, WorkerSummary } from "../lib/types";
import { cores, ui } from "../lib/ui";
import Acao from "../components/Acao";
import BottomMenu from "../components/BottomMenu";
import Icone from "../components/Icone";

type Filtro = { busca: string; categoria: ServiceCategory | ""; subcategoria: string };
const SEM_FILTRO: Filtro = { busca: "", categoria: "", subcategoria: "" };
const TAMANHO_PAGINA = 30;
const categorias = [{ id: "" as const, nome: "Todos" }, ...IDS_CATEGORIAS.map(id => ({ id, nome: CATEGORIAS[id].nome }))];
const formatoNota = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function CartaoProfissional({ perfil, onPress }: { perfil: WorkerSummary; onPress: () => void }) {
  const areas = resumoAreas(perfil);
  const servico = perfil.servicos[0]?.titulo;
  const avaliacao = perfil.nota_media != null && perfil.total_avaliacoes > 0
    ? `${formatoNota.format(perfil.nota_media)} de 5 · ${perfil.total_avaliacoes} ${perfil.total_avaliacoes === 1 ? "avaliação" : "avaliações"}`
    : "";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Abre o perfil público"
      onPress={onPress}
      style={({ pressed }) => [ui.card, styles.cartao, pressed && styles.pressionado]}
    >
      <View style={styles.identificacao}>
        <View style={styles.iconePessoa}><Icone nome="pessoa" tamanho={22} /></View>
        <View style={styles.pessoa}>
          <Text style={styles.nome}>{perfil.nome}</Text>
          {!!perfil.cidade && <Text style={styles.apoio}>{perfil.cidade}</Text>}
        </View>
        <Icone nome="avancar" tamanho={20} />
      </View>
      {!!areas && <Text style={styles.areas}>{areas}</Text>}
      {!!servico && <Text numberOfLines={2} style={styles.servico}>{servico}</Text>}
      {!!avaliacao && (
        <View style={styles.avaliacao}>
          <Icone nome="estrela" tamanho={16} />
          <Text style={styles.nota}>{avaliacao}</Text>
        </View>
      )}
    </Pressable>
  );
}

function OpcaoFiltro({ nome, selecionada, onPress }: { nome: string; selecionada: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selecionada }}
      onPress={onPress}
      style={({ pressed }) => [styles.opcao, selecionada && styles.opcaoSelecionada, pressed && styles.pressionado]}
    >
      <View style={[styles.radio, selecionada && styles.radioSelecionado]}>
        {selecionada && <View style={styles.marcador} />}
      </View>
      <Text style={[styles.rotuloOpcao, selecionada && styles.rotuloSelecionado]}>{nome}</Text>
    </Pressable>
  );
}

export default function MuralScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, "Mural">) {
  const alturaCabecalho = useHeaderHeight();
  const autenticado = route.params?.autenticado;
  const [pagina, setPagina] = useState(1);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [rascunho, setRascunho] = useState<Filtro>(SEM_FILTRO);
  const [texto, setTexto] = useState("");
  const [filtro, definirFiltro] = useState<Filtro>(SEM_FILTRO);
  const [lista, setLista] = useState<WorkerSummary[]>([]);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);

  function aplicarFiltro(valor: Filtro) {
    setPagina(1);
    definirFiltro(valor);
  }

  useEffect(() => {
    const controller = new AbortController();
    setCarregando(true);
    setErro("");
    lerPublico<WorkerSummary[]>("/api/workers?" + new URLSearchParams({ ...filtro, pagina: String(pagina) }), { signal: controller.signal })
      .then(itens => { if (!controller.signal.aborted) setLista(itens); })
      .catch(e => {
        if (!controller.signal.aborted) setErro(e instanceof Error ? e.message : "Não foi possível carregar os profissionais.");
      })
      .finally(() => { if (!controller.signal.aborted) setCarregando(false); });
    return () => controller.abort();
  }, [filtro, pagina]);
  const trilha = [
    filtro.categoria && CATEGORIAS[filtro.categoria].nome,
    filtro.subcategoria && tipoPorId(filtro.subcategoria)?.nome,
  ].filter(Boolean).join(" › ");
  const criterios = [filtro.busca && `“${filtro.busca}”`, trilha].filter(Boolean).join(" · ");
  const areasDisponiveis = rascunho.categoria
    ? [{ id: "", nome: "Todas" }, ...CATEGORIAS[rascunho.categoria].tipos]
    : [];
  const fecharFiltros = () => setFiltrosAbertos(false);
  const limpar = () => {
    setTexto("");
    aplicarFiltro({ ...SEM_FILTRO });
  };
  const buscar = () => {
    Keyboard.dismiss();
    aplicarFiltro({ ...filtro, busca: texto.trim() });
  };
  const abrirFiltros = () => {
    Keyboard.dismiss();
    setRascunho(filtro);
    setFiltrosAbertos(true);
  };
  const totalPagina = `${lista.length} ${lista.length === 1 ? "profissional nesta página" : "profissionais nesta página"}`;

  return (
    <SafeAreaView edges={["left", "right"]} style={ui.tela}>
      <KeyboardAvoidingView style={ui.tela} behavior="padding" keyboardVerticalOffset={alturaCabecalho}>
        <ScrollView style={ui.tela} contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled">
          <View style={styles.busca}>
            <View style={styles.apresentacao}>
              <Text accessibilityRole="header" style={styles.tituloBusca}>Qual serviço você precisa?</Text>
            </View>
            <View style={styles.formulario}>
              <Text style={styles.rotuloBusca}>Nome do profissional ou serviço</Text>
              <View style={styles.campo}>
                <Icone nome="buscar" tamanho={20} />
                <TextInput
                  accessibilityLabel="Nome do profissional ou serviço"
                  style={styles.entrada}
                  value={texto}
                  onChangeText={setTexto}
                  onSubmitEditing={buscar}
                  placeholder="Ex.: Troca de torneira"
                  placeholderTextColor={cores.textoApoio}
                  underlineColorAndroid="transparent"
                  returnKeyType="search"
                />
              </View>
              <View style={styles.acoesBusca}>
                <View style={styles.botaoBusca}><Acao variante="primaria" texto="Buscar" onPress={buscar} /></View>
                <View style={styles.botaoFiltro}>
                  <Acao variante="tonal" icone="filtros" texto={trilha ? "Alterar filtros" : "Filtrar por serviço"} onPress={abrirFiltros} />
                </View>
              </View>
              {!!criterios && (
                <View style={styles.criterios}>
                  <Text style={styles.apoio}>Mostrando resultados para</Text>
                  <Text style={styles.areas}>{criterios}</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={limpar}
                    style={({ pressed }) => [styles.limpar, pressed && styles.pressionado]}
                  >
                    <Text style={styles.acaoTexto}>
                      {filtro.busca && trilha ? "Limpar busca e filtros" : trilha ? "Limpar filtros" : "Limpar busca"}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          </View>

          <View style={styles.resultados}>
            <View style={styles.cabecalhoResultados}>
              <Text accessibilityRole="header" style={styles.tituloSecao}>Profissionais</Text>
              {!carregando && !erro && lista.length > 0 && (
                <Text accessibilityLiveRegion="polite" style={styles.apoio}>{totalPagina}</Text>
              )}
            </View>
            {carregando ? (
              <View style={styles.estado}>
                <ActivityIndicator color={cores.acao} />
                <Text accessibilityLiveRegion="polite" style={styles.apoio}>Buscando profissionais…</Text>
              </View>
            ) : erro ? (
              <View style={[ui.card, styles.cartao]}>
                <Text accessibilityRole="alert" style={ui.erro}>{erro}</Text>
                <Acao variante="tonal" texto="Tentar novamente" onPress={() => definirFiltro({ ...filtro })} />
              </View>
            ) : lista.length === 0 ? (
              <View style={[ui.card, styles.cartao, styles.estado]}>
                <View style={styles.iconePessoa}><Icone nome="buscar" tamanho={22} /></View>
                <Text style={styles.tituloVazio}>Nenhum profissional encontrado</Text>
                {!!criterios && (
                  <>
                    <Text style={styles.textoVazio}>Tente outro termo ou amplie os filtros da busca.</Text>
                    <Acao variante="tonal" texto="Ver todos os profissionais" onPress={limpar} />
                  </>
                )}
              </View>
            ) : lista.map(perfil => (
              <CartaoProfissional
                key={perfil.id}
                perfil={perfil}
                onPress={() => navigation.navigate("PerfilPublico", { id: perfil.id, origem: autenticado ? "contratante" : undefined })}
              />
            ))}
            {(pagina > 1 || (!erro && lista.length === TAMANHO_PAGINA)) && (
              <View style={styles.paginacao}>
                <Text style={styles.apoio}>Página {pagina}</Text>
                {pagina > 1 && (
                  <Acao variante="tonal" texto="Página anterior" disabled={carregando} onPress={() => setPagina(pagina - 1)} />
                )}
                {!erro && lista.length === TAMANHO_PAGINA && (
                  <Acao variante="tonal" texto="Próxima página" disabled={carregando} onPress={() => setPagina(pagina + 1)} />
                )}
              </View>
            )}
          </View>
        </ScrollView>

        {autenticado ? <BottomMenu activeScreen="Mural" comIcones /> : (
          <SafeAreaView edges={{ bottom: "maximum" }} style={styles.rodape}>
            <Acao variante="tonal" texto="Acompanhar meus pedidos" onPress={() => navigation.navigate("Login")} />
          </SafeAreaView>
        )}
      </KeyboardAvoidingView>

      <Modal visible={filtrosAbertos} animationType="slide" onRequestClose={fecharFiltros}>
        <SafeAreaView edges={["top", "left", "right"]} style={ui.tela}>
          <View style={styles.cabecalhoModal}>
            <Pressable
              accessibilityRole="button" accessibilityLabel="Fechar filtros" onPress={fecharFiltros}
              style={({ pressed }) => [styles.voltar, pressed && styles.pressionado]}
            >
              <Icone nome="voltar" cor={cores.texto} />
            </Pressable>
            <Text accessibilityRole="header" style={styles.tituloModal}>Filtrar profissionais</Text>
          </View>
          <ScrollView style={ui.tela} contentContainerStyle={ui.conteudo}>
            <View accessibilityRole="radiogroup" accessibilityLabel="Tipo de trabalho" style={styles.grupoFiltro}>
              <Text accessibilityRole="header" style={styles.tituloSecao}>Tipo de trabalho</Text>
              {categorias.map(cat => (
                <OpcaoFiltro
                  key={cat.id || "todos"} nome={cat.nome} selecionada={rascunho.categoria === cat.id}
                  onPress={() => setRascunho({ ...rascunho, categoria: cat.id, subcategoria: "" })}
                />
              ))}
            </View>
            {areasDisponiveis.length > 0 && (
              <View accessibilityRole="radiogroup" accessibilityLabel="Área de serviço" style={styles.grupoFiltro}>
                <Text accessibilityRole="header" style={styles.tituloSecao}>Área de serviço</Text>
                {areasDisponiveis.map(tipo => (
                  <OpcaoFiltro
                    key={tipo.id || "todas"} nome={tipo.nome} selecionada={rascunho.subcategoria === tipo.id}
                    onPress={() => setRascunho({ ...rascunho, subcategoria: tipo.id })}
                  />
                ))}
              </View>
            )}
          </ScrollView>
          <SafeAreaView edges={{ bottom: "maximum" }} style={styles.rodape}>
            <Acao variante="primaria" texto="Aplicar filtros" onPress={() => {
              aplicarFiltro({ ...rascunho, busca: texto.trim() });
              fecharFiltros();
            }} />
            <Acao variante="tonal" texto="Cancelar" onPress={fecharFiltros} />
          </SafeAreaView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  busca: {
    backgroundColor: cores.superficie, borderWidth: 1, borderColor: cores.borda, borderRadius: 20, overflow: "hidden",
  },
  apresentacao: { backgroundColor: cores.acao, paddingHorizontal: 16, paddingVertical: 16 },
  tituloBusca: { color: cores.superficie, fontSize: 26, fontWeight: "700", letterSpacing: -0.4 },
  formulario: { padding: 16, gap: 10 },
  rotuloBusca: { color: cores.texto, fontSize: 14, fontWeight: "700" },
  campo: {
    flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48,
    paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: cores.bordaCampo,
  },
  entrada: { flex: 1, minWidth: 0, minHeight: 46, paddingVertical: 10, paddingHorizontal: 0, color: cores.texto, fontSize: 15 },
  acoesBusca: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  botaoBusca: { flexBasis: 104, flexGrow: 1 },
  botaoFiltro: { flexBasis: 154, flexGrow: 1 },
  criterios: { gap: 4, backgroundColor: cores.fundoContexto, paddingHorizontal: 12, paddingTop: 10, borderRadius: 12 },
  limpar: { alignSelf: "flex-start", justifyContent: "center", minHeight: 44 },
  acaoTexto: { color: cores.textoVerde, fontSize: 14, fontWeight: "700", textDecorationLine: "underline" },
  resultados: { gap: 10 },
  cabecalhoResultados: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", justifyContent: "space-between", gap: 6 },
  tituloSecao: { color: cores.texto, fontSize: 18, fontWeight: "700" },
  apoio: { color: cores.textoApoio, fontSize: 13 },
  cartao: { borderRadius: 16, gap: 8 },
  pressionado: { opacity: 0.7 },
  identificacao: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconePessoa: {
    width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: cores.selecao,
  },
  pessoa: { flex: 1, minWidth: 0, gap: 2 },
  nome: { color: cores.texto, fontSize: 18, fontWeight: "700" },
  areas: { color: cores.textoVerde, fontSize: 14, fontWeight: "700" },
  servico: { color: cores.textoSecundario, fontSize: 14 },
  avaliacao: { flexDirection: "row", alignItems: "center", gap: 6 },
  nota: { flexShrink: 1, color: cores.textoSecundario, fontSize: 13 },
  estado: { alignItems: "center", paddingVertical: 20, gap: 10 },
  tituloVazio: { color: cores.texto, textAlign: "center", fontSize: 17, fontWeight: "700" },
  textoVazio: { color: cores.textoSecundario, textAlign: "center", fontSize: 14 },
  paginacao: { gap: 8, paddingTop: 4 },
  cabecalhoModal: {
    flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8,
    borderBottomWidth: 1, borderColor: cores.borda, backgroundColor: cores.superficie,
  },
  voltar: {
    width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: cores.fundoContexto,
  },
  tituloModal: { flex: 1, color: cores.texto, fontSize: 20, fontWeight: "700" },
  grupoFiltro: { gap: 8 },
  opcao: {
    flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 12, borderWidth: 1, borderColor: cores.borda, backgroundColor: cores.superficie,
  },
  opcaoSelecionada: { borderColor: cores.acao, backgroundColor: cores.selecao },
  radio: {
    width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: cores.bordaCampo, alignItems: "center", justifyContent: "center",
  },
  radioSelecionado: { borderColor: cores.acao },
  marcador: { width: 8, height: 8, borderRadius: 4, backgroundColor: cores.acao },
  rotuloOpcao: { flex: 1, color: cores.texto, fontSize: 15, fontWeight: "500" },
  rotuloSelecionado: { color: cores.textoVerde, fontWeight: "700" },
  rodape: {
    paddingHorizontal: 20, paddingVertical: 10, gap: 8,
    borderTopWidth: 1, borderColor: cores.borda, backgroundColor: cores.superficie,
  },
});
