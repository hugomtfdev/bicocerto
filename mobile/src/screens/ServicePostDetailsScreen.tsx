import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Alert, Image, Platform, ScrollView, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import Acao from "../components/Acao";
import { Field, Secondary } from "../components/WorkerProfileForm";
import { nomeTipo } from "../lib/categorias";
import {
  OPEN_STATUS, POSTS, PROPOSAL_STATUS, REPORT_LABELS, TIME_LABELS, URGENCY_LABELS, budgetText, dateText,
  postError, postFetch, usePostPages, usePostResource, type PostDetail, type PostProposal, type SharedContact,
} from "../lib/service-posts";
import { ui } from "../lib/ui";
import { PostChoice } from "./ServicePostFormScreen";
import { PostPageFeedback } from "./OpenServicePostsScreen";

type Props = NativeStackScreenProps<RootStackParamList, "ServicePostDetails">;
const text = { fontSize: 16, color: "#1f2937" };

function Feedback({ error, status }: { error?: string; status?: string }) {
  useEffect(() => {
    const message = error || status;
    if (message && Platform.OS === "ios") AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
  }, [error, status]);
  if (error) return <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={ui.erro}>{error}</Text>;
  return status ? <Text accessibilityLiveRegion="polite" style={text}>{status}</Text> : null;
}

function RequestContact({ path, author }: { path: string; author: boolean }) {
  const [reload, setReload] = useState(0);
  const result = usePostResource<SharedContact | null>(path + "/contact", reload);
  const [editing, setEditing] = useState(false);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function share(revoke = false) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await postFetch(path + "/contact", revoke ? { method: "DELETE" } : {
        method: "PUT", body: JSON.stringify({ endereco: address, telefone: phone, confirmar: confirmed }),
      });
      setEditing(false); setConfirmed(false);
      setReload(value => value + 1);
      setNotice(revoke ? "Compartilhamento retirado." : "Dados compartilhados com o profissional escolhido.");
    } catch (failure) { setError(postError(failure)); }
    finally { setBusy(false); }
  }

  return <View style={ui.card}>
    <Text accessibilityRole="header" style={ui.rotulo}>Contato compartilhado</Text>
    {result.loading && <ActivityIndicator accessibilityLabel="Carregando contato" />}
    {result.error && <>
      <Feedback error={result.error} /><Secondary label="Tentar de novo" onPress={() => setReload(value => value + 1)} />
    </>}
    {result.data ? <>
      {result.data.endereco && <Text style={text}>{result.data.endereco}</Text>}
      {result.data.telefone && <Text style={text}>{result.data.telefone}</Text>}
    </> : !result.loading && !result.error && <Text style={text}>O morador ainda não compartilhou telefone ou endereço.</Text>}
    {author && <>
      {!editing && <Secondary label={result.data ? "Alterar dados compartilhados" : "Compartilhar endereço ou telefone"}
        onPress={() => {
          setAddress(result.data?.endereco || ""); setPhone(result.data?.telefone || ""); setConfirmed(false); setEditing(true);
        }} />}
      {editing && <>
        <Field title="Endereço (opcional)" hint="Por exemplo, Rua das Flores, 20. Só o profissional escolhido vai ver."
          value={address} maxLength={240} onChangeText={setAddress} />
        <Field title="Telefone (opcional)" hint="Por exemplo, 11 91234-5678. Digite o número que deseja compartilhar."
          value={phone} maxLength={40} autoComplete="tel" keyboardType="phone-pad" onChangeText={setPhone} />
        <PostChoice name="Quero que o profissional escolhido veja os dados acima" selected={confirmed} onPress={() => setConfirmed(!confirmed)} />
        <Acao texto={busy ? "Salvando…" : "Compartilhar dados"} disabled={busy} onPress={() => void share()} />
      </>}
      {result.data && !busy && <Secondary label="Retirar compartilhamento" onPress={() => void share(true)} />}
    </>}
    <Feedback error={error} status={notice} />
  </View>;
}

export default function ServicePostDetailsScreen({ navigation, route }: Props) {
  const { id, feedback } = route.params;
  const path = POSTS + "/" + id;
  const [reload, setReload] = useState(0);
  const detail = usePostResource<PostDetail>(path, reload);
  const post = detail.data;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(feedback === "published" ? "Seu pedido foi publicado." : feedback === "saved" ? "Alterações salvas." : "");
  const [error, setError] = useState("");
  const [proposal, setProposal] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [reportNote, setReportNote] = useState("");
  const proposals = usePostPages<PostProposal>(post?.viewer === "author" && post.status !== "rascunho" ? path + "/proposals" : null, reload);
  const mine = usePostResource<PostProposal | null>(post?.viewer === "worker" ? path + "/proposals/mine" : null, reload);
  const refresh = useCallback(() => setReload(value => value + 1), []);
  useFocusEffect(refresh);

  async function mutate(url: string, method: string, data: Record<string, unknown>, status: string) {
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await postFetch(url, { method, body: JSON.stringify(data) });
      setMessage(status);
      refresh();
    } catch (failure) { setError(postError(failure)); }
    finally { setBusy(false); }
  }

  if (detail.loading) return <ActivityIndicator accessibilityLabel="Carregando pedido" />;
  if (!post) return <View style={ui.conteudo}>
    <Feedback error={detail.error || "Pedido indisponível."} /><Acao texto="Tentar de novo" onPress={refresh} />
  </View>;

  function status(action: "cancel" | "start" | "finish", notice: string) {
    if (!post) return;
    void mutate(path + "/status", "PATCH", { action, expected_revision: post.revision }, notice);
  }
  const author = post.viewer === "author";
  return <ScrollView style={ui.tela} contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled">
    <Feedback error={error} status={message} />
    {error && <Secondary label="Atualizar pedido" onPress={refresh} />}
    <View style={ui.card}>
      <Text style={ui.rotulo}>{OPEN_STATUS[post.status]}</Text>
      <Text accessibilityRole="header" style={ui.titulo}>{post.titulo}</Text>
      <Text style={text}>{post.categoria ? nomeTipo(post.categoria, post.subcategoria) : ""} · {post.bairro_nome || post.cidade}</Text>
      {post.urgencia && <Text style={text}>{URGENCY_LABELS[post.urgencia]} · {post.horarios.map(time => TIME_LABELS[time]).join(", ")}</Text>}
      {post.prazo && <Text style={text}>Até {dateText(post.prazo)}</Text>}
      <Text style={text}>{post.descricao}</Text>
      <Text style={text}>Orçamento {budgetText(post.orcamento_min_centavos, post.orcamento_max_centavos)}</Text>
      {post.media.map(photo => photo.url && <Image key={photo.id} accessible accessibilityRole="image"
        accessibilityLabel={photo.description || "Foto do pedido"} source={{ uri: photo.url }} style={{ width: "100%", height: 180, borderRadius: 8, resizeMode: "contain" }} />)}
      {author && ["rascunho", "aberto"].includes(post.status) && <Acao texto={post.status === "rascunho" ? "Continuar rascunho" : "Editar pedido"}
        disabled={busy} onPress={() => navigation.push("ServicePostForm", { id })} />}
      {author && ["rascunho", "aberto", "aceito"].includes(post.status) && !busy &&
        <Secondary label="Cancelar pedido" onPress={() => Alert.alert("Cancelar pedido?", "O pedido será fechado.", [
          { text: "Voltar", style: "cancel" }, { text: "Cancelar pedido", style: "destructive", onPress: () => status("cancel", "Pedido cancelado.") },
        ])} />}
      {post.viewer === "assignee" && post.status === "aceito" && <Acao texto="Iniciar serviço" disabled={busy} onPress={() => status("start", "Serviço iniciado.")} />}
      {post.viewer === "assignee" && post.status === "em_andamento" && <Acao texto="Concluir serviço" disabled={busy} onPress={() => status("finish", "Serviço concluído.")} />}
      {post.canChat && <Secondary label="Abrir conversa" onPress={() => navigation.navigate("ConversaPedido", { pedidoId: post.id, meuId: post.myId })} />}
    </View>
    {author && post.status !== "rascunho" && <View style={ui.card}>
      <Text accessibilityRole="header" style={ui.rotulo}>Propostas</Text>
      {proposals.items.map(item => <View key={item.id} style={ui.card}>
        <Text style={ui.rotulo}>{item.worker?.nome || "Profissional"}</Text>
        <Text style={text}>{PROPOSAL_STATUS[item.state]}</Text>
        {item.note && <Text style={text}>{item.note}</Text>}
        {item.state === "pending" && post.status === "aberto" && <Acao texto="Escolher proposta" disabled={busy}
          onPress={() => Alert.alert("Escolher esta proposta?", "O pedido será fechado para novas respostas.", [
            { text: "Voltar", style: "cancel" }, { text: "Escolher proposta", onPress: () => {
              void mutate(path + "/proposals/" + item.id + "/accept", "POST", { expected_revision: post.revision }, "Proposta escolhida.");
            } },
          ])} />}
      </View>)}
      <PostPageFeedback {...proposals} retry={refresh} empty={proposals.items.length ? "" : "Você ainda não recebeu propostas."} />
    </View>}
    {post.viewer === "worker" && post.status === "aberto" && <View style={ui.card}>
      <Text accessibilityRole="header" style={ui.rotulo}>Quer fazer este serviço?</Text>
      {mine.data && <Text style={text}>{PROPOSAL_STATUS[mine.data.state]}</Text>}
      <Field title="Mensagem (opcional)" hint="Por exemplo, consigo fazer o serviço à tarde."
        value={proposal} maxLength={500} multiline onChangeText={setProposal} />
      <Acao texto={proposal ? "Enviar proposta" : mine.data?.state === "stale" ? "Confirmar proposta" : "Tenho interesse"}
        disabled={busy} onPress={() => void mutate(path + "/proposals", "POST",
          { expected_revision: post.revision, note: proposal || mine.data?.note || "" }, "Sua proposta foi enviada.")} />
    </View>}
    {post.canChat && <RequestContact path={path} author={author} />}
    {post.canReview && <Acao texto="Avaliar serviço" onPress={() => navigation.navigate("AvaliarPedido", { pedidoId: id, nomeTrabalhador: "profissional" })} />}
    {!author && <View style={ui.card}>
      <Secondary label="Denunciar pedido" onPress={() => setReporting(!reporting)} />
      {reporting && <>
        <Text style={ui.rotulo}>Motivo (obrigatório)</Text>
        {Object.entries(REPORT_LABELS).map(([key, label]) => <PostChoice single key={key} name={label}
          selected={reason === key} onPress={() => setReason(key)} />)}
        <Field title="Observação (opcional)" hint="Conte o que chamou sua atenção, sem repetir dados pessoais."
          value={reportNote} maxLength={300} multiline onChangeText={setReportNote} />
        <Acao texto="Enviar denúncia" disabled={busy || !reason} onPress={() => void mutate(path + "/reports", "POST",
          { reason, note: reportNote }, "Denúncia enviada.")} />
      </>}
    </View>}
  </ScrollView>;
}
