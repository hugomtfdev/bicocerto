import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { usePreventRemove } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import Acao from "../components/Acao";
import { Field, Secondary } from "../components/WorkerProfileForm";
import ServicePostPhotoFields from "../components/ServicePostPhotoFields";
import { CATEGORIAS, IDS_CATEGORIAS, nomeTipo } from "../lib/categorias";
import {
  POSTS, TIME_LABELS, URGENCY_LABELS, dateInput, dateText, stepForPostField, usePostResource, useServicePostEditor,
  type PostDetail, type PostFields, type PostOptions,
} from "../lib/service-posts";
import { ui } from "../lib/ui";

type Props = NativeStackScreenProps<RootStackParamList, "ServicePostForm">;
const titles = ["", "O que você precisa?", "Onde e quando?", "Conte um pouco mais", "Confira seu pedido"];
const icons: Record<string, string> = { eletrica: "💡", hidraulica: "🚰", pequenos_reparos: "🛠", faxina: "🧹", jardinagem: "🌱" };

export function PostChoice({ name, selected, single = false, icon, onPress }: {
  name: string; selected: boolean; single?: boolean; icon?: string; onPress: () => void;
}) {
  return <Pressable accessibilityRole={single ? "radio" : "checkbox"} accessibilityLabel={name}
    accessibilityState={{ checked: selected }} style={[styles.choice, selected && ui.selecionado]} onPress={onPress}>
    <Text style={styles.text}>{selected ? "✓  " : ""}{icon ? icon + "  " : ""}{name}</Text>
  </Pressable>;
}

function keys<T extends Record<string, string>>(record: T) {
  return Object.keys(record) as (keyof T & string)[];
}

export default function ServicePostFormScreen({ navigation, route }: Props) {
  const id = route.params?.id;
  const [reload, setReload] = useState(0);
  const options = usePostResource<PostOptions>(POSTS + "/options", reload);
  const previous = usePostResource<PostDetail>(id ? POSTS + "/" + id : null, reload);
  if (options.loading || previous.loading) return <ActivityIndicator accessibilityLabel="Abrindo formulário" />;
  if (!options.data || (id && (!previous.data || previous.data.viewer !== "author" || !["rascunho", "aberto"].includes(previous.data.status)))) {
    return <View style={ui.conteudo}>
      <Text accessibilityRole="alert" style={ui.erro}>{options.error || previous.error || "Este pedido não está disponível para edição."}</Text>
      <Acao texto="Tentar de novo" onPress={() => setReload(value => value + 1)} />
      <Secondary label="Voltar" onPress={() => navigation.goBack()} />
    </View>;
  }
  return <PostEditor initial={previous.data} options={options.data} navigation={navigation} />;
}

function PostEditor({ initial, options, navigation }: { initial: PostDetail | null; options: PostOptions; navigation: Props["navigation"] }) {
  const [finished, setFinished] = useState<string | null>(null);
  const form = useServicePostEditor(initial, setFinished);
  const scroll = useRef<ScrollView>(null);
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const inputs = useRef<Record<string, TextInput | null>>({});
  const groupHeadings = useRef<Record<string, ComponentRef<typeof Text> | null>>({});
  const focus = useRef<string | null>(null);
  const moveFocus = useCallback((field: string | null) => {
    const input = field ? inputs.current[field] : null;
    if (input) {
      input.focus();
      return;
    }
    const target = (field ? groupHeadings.current[field] : null) ?? heading.current;
    if (target) AccessibilityInfo.sendAccessibilityEvent(target, "focus");
  }, []);
  const [photoBusy, setPhotoBusy] = useState(false);
  usePreventRemove((form.dirty || photoBusy) && !finished, ({ data }) => Alert.alert(
    "Sair do formulário?", "Você tem mudanças que ainda não foram salvas.",
    [{ text: "Continuar aqui", style: "cancel" }, { text: "Sair", onPress: () => navigation.dispatch(data.action) }],
  ));
  useEffect(() => {
    if (finished) navigation.replace("ServicePostDetails", {
      id: finished, mode: "author", feedback: initial?.status === "aberto" ? "saved" : "published",
    });
  }, [finished, initial?.status, navigation]);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    const frame = requestAnimationFrame(() => {
      moveFocus(focus.current);
      focus.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [form.step, moveFocus]);

  const field = (name: string) => ({
    error: form.errors[name], inputRef: (input: TextInput | null) => { inputs.current[name] = input; },
  });
  function goTo(name: string) {
    const step = stepForPostField(name);
    if (step !== form.step) { focus.current = name; form.setStep(step); }
    else moveFocus(name);
  }
  function toggleTime(time: PostFields["horarios"][number]) {
    const times = form.fields.horarios.filter(item => item !== "combinar");
    if (time === "combinar") form.update("horarios", ["combinar"]);
    else {
      const selected = times.includes(time) ? times.filter(item => item !== time) : [...times, time];
      form.update("horarios", selected.length ? selected : ["combinar"]);
    }
  }

  const details = form.fields;
  const editingOpen = form.post?.status === "aberto";
  const waiting = form.busy || photoBusy;
  return <ScrollView ref={scroll} contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled" style={ui.tela}>
    <Text importantForAccessibility="no" accessibilityElementsHidden style={styles.text}>Etapa {form.step} de 4</Text>
    <Text ref={heading} accessible accessibilityRole="header" style={ui.titulo}
      accessibilityLabel={"Etapa " + form.step + " de 4. " + titles[form.step]}>{titles[form.step]}</Text>
    {(form.message || Object.keys(form.errors).length > 0) && <View style={ui.card}>
      <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={ui.erro}>{form.message || "Confira os campos indicados."}</Text>
      {Object.entries(form.errors).map(([name, message]) => <Secondary key={name} label={message} onPress={() => goTo(name)} />)}
    </View>}
    {form.step === 1 && <>
      <Text ref={node => { groupHeadings.current.subcategoria = node; }} accessible accessibilityRole="header" style={ui.rotulo}>
        Serviço (obrigatório)
      </Text>
      <Text style={styles.text}>Escolha uma opção. Por exemplo, Encanamento para uma torneira que pinga.</Text>
      {IDS_CATEGORIAS.map(group => <View key={group} style={styles.group}>
        <Text accessibilityRole="header" style={ui.rotulo}>{CATEGORIAS[group].nome}</Text>
        {CATEGORIAS[group].tipos.map(item => <PostChoice key={item.id} name={item.nome} icon={icons[item.id]} single
          selected={details.subcategoria === item.id} onPress={() => form.chooseService(group, item.id, "Preciso de " + item.nome.toLowerCase())} />)}
      </View>)}
      {form.errors.subcategoria && <Text style={ui.erro}>{form.errors.subcategoria}</Text>}
      <Field {...field("titulo")} title="Título (obrigatório)" hint="Você pode usar o título sugerido, por exemplo Preciso de encanamento."
        value={details.titulo} maxLength={80} onChangeText={value => form.update("titulo", value)} />
    </>}
    {form.step === 2 && <>
      <Text ref={node => { groupHeadings.current.bairro = node; }} accessible accessibilityRole="header" style={ui.rotulo}>
        Bairro do serviço (obrigatório)
      </Text>
      <Text style={styles.text}>{options.cidade}. Por exemplo, Centro. Compartilhe rua e número após escolher um profissional.</Text>
      {options.areas.map(area => <PostChoice key={area.id} name={area.name} icon="📍" single selected={details.bairro === area.id}
        onPress={() => form.update("bairro", area.id)} />)}
      {form.errors.bairro && <Text style={ui.erro}>{form.errors.bairro}</Text>}
      <Text ref={node => { groupHeadings.current.urgencia = node; }} accessible accessibilityRole="header" style={ui.rotulo}>
        Quando precisa? (obrigatório)
      </Text>
      <Text style={styles.text}>Por exemplo, toque em Hoje se precisar de ajuda agora.</Text>
      {keys(URGENCY_LABELS).map(value => <PostChoice key={value} name={URGENCY_LABELS[value]} single selected={details.urgencia === value}
        onPress={() => form.update("urgencia", value)} />)}
      {form.errors.urgencia && <Text style={ui.erro}>{form.errors.urgencia}</Text>}
      <Text ref={node => { groupHeadings.current.horarios = node; }} accessible accessibilityRole="header" style={ui.rotulo}>
        Qual horário funciona? (obrigatório)
      </Text>
      <Text style={styles.text}>Por exemplo, marque À tarde. Se preferir decidir depois, marque A combinar.</Text>
      {keys(TIME_LABELS).map(value => <PostChoice key={value} name={TIME_LABELS[value]} selected={details.horarios.includes(value)}
        onPress={() => toggleTime(value)} />)}
      {form.errors.horarios && <Text style={ui.erro}>{form.errors.horarios}</Text>}
      <Field {...field("prazo")} title="Data limite (opcional)" hint="Digite dia, mês e ano, por exemplo 15/12/2027."
        maxLength={10} value={details.prazo?.includes("-") ? dateText(details.prazo) : details.prazo || ""}
        onChangeText={value => form.update("prazo", value ? dateInput(value) : null)} />
    </>}
    {form.step === 3 && <>
      <Field {...field("descricao")} title="O que precisa ser feito? (obrigatório)"
        hint="Por exemplo, a torneira da cozinha está pingando. Você pode ditar pelo teclado. Compartilhe contatos depois do aceite."
        value={details.descricao} maxLength={1000} multiline onChangeText={value => form.update("descricao", value)} />
      <Field {...field("orcamento_min_centavos")} title="Orçamento mínimo (opcional)" hint="Digite em reais, por exemplo 80,00."
        value={form.min} maxLength={20} keyboardType="decimal-pad" onChangeText={form.setMin} />
      <Field {...field("orcamento_max_centavos")} title="Orçamento máximo (opcional)" hint="Digite em reais, por exemplo 150,00."
        value={form.max} maxLength={20} keyboardType="decimal-pad" onChangeText={form.setMax} />
      {editingOpen && <Text style={styles.text}>Ao mudar uma foto, as propostas precisam ser confirmadas de novo.</Text>}
      {form.post && <ServicePostPhotoFields postId={form.post.id} photos={form.photos} onChange={form.photoChanged} onBusy={setPhotoBusy} />}
    </>}
    {form.step === 4 && <View style={ui.card}>
      <Text style={styles.text}>Confira o que os profissionais da região podem ver.</Text>
      <Text accessibilityRole="header" style={ui.rotulo}>{details.titulo}</Text>
      <Text style={styles.text}>{details.categoria ? nomeTipo(details.categoria, details.subcategoria) : ""} · {options.areas.find(area => area.id === details.bairro)?.name}</Text>
      <Text style={styles.text}>{details.urgencia && URGENCY_LABELS[details.urgencia]} · {details.horarios.map(time => TIME_LABELS[time]).join(", ")}</Text>
      {details.prazo && <Text style={styles.text}>Até {dateText(details.prazo)}</Text>}
      <Text style={styles.text}>{details.descricao}</Text>
      <Text style={styles.text}>{form.min && form.max ? "R$ " + form.min + " a R$ " + form.max : "Orçamento a combinar"}</Text>
      {form.photos.map(photo => photo.url && <Image key={photo.id} accessible accessibilityRole="image" accessibilityLabel={photo.description || "Foto do pedido"}
        source={{ uri: photo.url }} style={{ width: 100, height: 100, borderRadius: 8 }} />)}
      {editingOpen && <Text style={styles.text}>Ao salvar novas informações, os profissionais precisam confirmar as propostas de novo.</Text>}
      <Secondary label="Editar serviço" onPress={() => form.setStep(1)} />
      <Secondary label="Editar bairro e horário" onPress={() => form.setStep(2)} />
      <Secondary label="Editar detalhes" onPress={() => form.setStep(3)} />
    </View>}
    {form.notice && <Text accessibilityLiveRegion="polite" style={styles.text}>{form.notice}</Text>}
    {form.conflict && <Secondary label="Rever pedido atualizado" onPress={() => Alert.alert(
      "Reabrir pedido?", "Confira suas alterações antes de salvar.", [
        { text: "Voltar", style: "cancel" }, { text: "Rever pedido", onPress: () => void form.reviewLatest() },
      ],
    )} />}
    <Acao texto={form.busy ? "Salvando…" : form.step < 4 ? "Continuar" : editingOpen ? "Salvar alterações" : "Publicar pedido"}
      disabled={waiting || form.conflict} onPress={() => void form.save(form.step === 4 ? "submit" : "next")} />
    {!waiting && <>
      <Secondary label="Voltar" onPress={() => form.step > 1 ? form.setStep(form.step - 1) : navigation.goBack()} />
      {!editingOpen && details.subcategoria && <Secondary label="Salvar rascunho" onPress={() => void form.save("draft")} />}
    </>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  text: { fontSize: 16, color: "#1f2937" },
  choice: { ...ui.card, borderColor: "#52525b" },
  group: { gap: 8 },
});
