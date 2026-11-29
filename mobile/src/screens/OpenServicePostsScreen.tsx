import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import Acao from "../components/Acao";
import { Secondary } from "../components/WorkerProfileForm";
import { CATEGORIAS, IDS_CATEGORIAS, nomeTipo } from "../lib/categorias";
import {
  OPEN_STATUS, POSTS, PROPOSAL_STATUS, URGENCY_LABELS, budgetText, usePostPages, usePostResource,
  type Post, type PostOptions, type PostProposal,
} from "../lib/service-posts";
import { ui } from "../lib/ui";
import { PostChoice } from "./ServicePostFormScreen";

type Props = NativeStackScreenProps<RootStackParamList, "OpenServicePosts">;
const textStyle = { fontSize: 16, color: "#1f2937" };

export function PostPageFeedback({ loading, error, empty, retry, moreError, hasMore, moreBusy, next }: {
  loading: boolean; error: string; empty: string; retry: () => void; moreError: string; hasMore: boolean; moreBusy: boolean; next: () => void;
}) {
  if (loading) return <ActivityIndicator accessibilityLabel="Carregando" />;
  if (error) return <View style={ui.card}>
    <Text accessibilityRole="alert" style={ui.erro}>{error}</Text><Acao texto="Tentar de novo" onPress={retry} />
  </View>;
  return <>
    {empty && <Text accessibilityLiveRegion="polite" style={textStyle}>{empty}</Text>}
    {moreError && <Text accessibilityRole="alert" style={ui.erro}>{moreError}</Text>}
    {hasMore && <Acao texto={moreBusy ? "Carregando…" : moreError ? "Tentar carregar de novo" : "Ver mais"} disabled={moreBusy} onPress={next} />}
  </>;
}

function Filters({ options, filters, select }: {
  options: PostOptions["areas"]; filters: Record<string, string>; select: (name: string, value: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const groups = [
    { key: "categoria", label: "Tipo de serviço", entries: IDS_CATEGORIAS.map(id => [id, CATEGORIAS[id].nome] as const) },
    { key: "bairro", label: "Bairro", entries: options.map(area => [area.id, area.name] as const) },
    { key: "urgencia", label: "Quando precisa", entries: Object.entries(URGENCY_LABELS) },
  ];
  return <View style={ui.card}>
    <Text accessibilityRole="header" style={ui.rotulo}>Filtrar pedidos</Text>
    {groups.map(group => <View key={group.key}>
      <Secondary label={group.label + " · " + (group.entries.find(([id]) => id === filters[group.key])?.[1] ?? "Todos")}
        onPress={() => setOpen(open === group.key ? null : group.key)} />
      {open === group.key && <>
        <PostChoice single name="Todos" selected={!filters[group.key]} onPress={() => { select(group.key, ""); setOpen(null); }} />
        {group.entries.map(([id, label]) => <PostChoice single key={id} name={label} selected={filters[group.key] === id}
          onPress={() => { select(group.key, id); setOpen(null); }} />)}
      </>}
    </View>)}
  </View>;
}

export default function OpenServicePostsScreen({ navigation, route }: Props) {
  const mode = route.params.mode;
  const worker = mode === "worker";
  const [view, setView] = useState<"feed" | "assigned" | "proposals">("feed");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [reload, setReload] = useState(0);
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const list = usePostPages<Post>(!worker ? POSTS + "/mine"
    : view === "proposals" ? null : view === "assigned" ? POSTS + "?view=assigned" : POSTS + "?" + query.toString(), reload);
  const proposals = usePostPages<PostProposal>(worker && view === "proposals" ? POSTS + "/proposals/mine" : null, reload);
  const options = usePostResource<PostOptions>(worker ? POSTS + "/options" : null, reload);
  const retry = useCallback(() => setReload(value => value + 1), []);
  useFocusEffect(retry);
  const show = (id: string) => navigation.navigate("ServicePostDetails", { id, mode });

  return <ScrollView style={ui.tela} contentContainerStyle={ui.conteudo}>
    <Text accessibilityRole="header" style={ui.titulo}>{worker ? "Pedidos na sua região" : "Minhas publicações"}</Text>
    {!worker && <Acao texto="Publicar pedido" onPress={() => navigation.navigate("ServicePostForm", undefined)} />}
    {worker && <>
      <PostChoice single name="Disponíveis" selected={view === "feed"} onPress={() => setView("feed")} />
      <PostChoice single name="Aceitos por mim" selected={view === "assigned"} onPress={() => setView("assigned")} />
      <PostChoice single name="Minhas propostas" selected={view === "proposals"} onPress={() => setView("proposals")} />
      {view === "feed" && <Filters options={options.data?.areas ?? []} filters={filters}
        select={(name, value) => setFilters(current => ({ ...current, [name]: value }))} />}
    </>}
    {worker && view === "proposals" ? <>
      {proposals.items.map(proposal => <View key={proposal.id} style={ui.card}>
        <Text accessibilityRole="header" style={ui.rotulo}>{proposal.titulo || "Pedido"}</Text>
        <Text style={textStyle}>{PROPOSAL_STATUS[proposal.state]}</Text>
        {proposal.note && <Text style={textStyle}>{proposal.note}</Text>}
        {proposal.request_id && (proposal.status === "aberto" || proposal.state === "accepted") &&
          <Secondary label="Ver pedido" onPress={() => show(proposal.request_id!)} />}
      </View>)}
      <PostPageFeedback {...proposals} retry={retry} empty={proposals.items.length ? "" : "Você ainda não enviou propostas."} />
    </> : <>
      {list.items.map(post => <View key={post.id} style={ui.card}>
        <Text style={ui.rotulo}>{OPEN_STATUS[post.status]}</Text>
        <Text accessibilityRole="header" style={ui.rotulo}>{post.titulo}</Text>
        <Text style={textStyle}>{post.categoria ? nomeTipo(post.categoria, post.subcategoria) : ""} · {post.bairro_nome || post.cidade}</Text>
        {post.urgencia && <Text style={textStyle}>{URGENCY_LABELS[post.urgencia]} · {budgetText(post.orcamento_min_centavos, post.orcamento_max_centavos)}</Text>}
        <Secondary label={post.status === "rascunho" ? "Ver rascunho" : "Ver pedido"} onPress={() => show(post.id)} />
      </View>)}
      <PostPageFeedback {...list} retry={retry} empty={list.items.length ? "" : worker
        ? view === "feed" ? "Nenhum pedido combina com seus serviços e os filtros de agora." : "Você ainda não foi escolhido para um pedido aberto."
        : "Você ainda não publicou pedidos."} />
    </>}
  </ScrollView>;
}
