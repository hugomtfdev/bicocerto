"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORIAS, nomeSubcategoria } from "@/lib/categorias";
import {
  OPEN_STATUS, POSTS, PROPOSAL_STATUS, URGENCY_LABELS, budgetText, usePostPages, usePostResource,
  type Post, type PostOptions, type PostProposal,
} from "@/lib/service-posts";
import { postInput, postSecondary } from "./service-post-form";

function Filters({ areas, values, onChange }: { areas: PostOptions["areas"]; values: Record<string, string>; onChange: (name: string, value: string) => void }) {
  return <fieldset className="grid gap-3 rounded-xl bg-white p-3 sm:grid-cols-3">
    <legend className="font-semibold">Filtrar pedidos</legend>
    <div className="grid gap-1">
      <label htmlFor="post-filter-categoria">Tipo de serviço</label>
      <select id="post-filter-categoria" className={postInput} value={values.categoria || ""} onChange={event => onChange("categoria", event.target.value)}>
        <option value="">Todos os tipos</option>
        {Object.entries(CATEGORIAS).map(([value, group]) => <option value={value} key={value}>{group.label}</option>)}
      </select>
    </div>
    <div className="grid gap-1">
      <label htmlFor="post-filter-bairro">Bairro</label>
      <select id="post-filter-bairro" className={postInput} value={values.bairro || ""} onChange={event => onChange("bairro", event.target.value)}>
        <option value="">Todos os bairros</option>
        {areas.map(area => <option value={area.id} key={area.id}>{area.name}</option>)}
      </select>
    </div>
    <div className="grid gap-1">
      <label htmlFor="post-filter-urgencia">Quando precisa</label>
      <select id="post-filter-urgencia" className={postInput} value={values.urgencia || ""} onChange={event => onChange("urgencia", event.target.value)}>
        <option value="">Qualquer prazo</option>
        {Object.entries(URGENCY_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select>
    </div>
  </fieldset>;
}

export function PageFeedback({ loading, error, empty, retry, moreError, hasMore, moreBusy, next }: {
  loading: boolean; error: string; empty: string; retry: () => void;
  moreError: string; hasMore: boolean; moreBusy: boolean; next: () => void;
}) {
  if (loading) return <p role="status">Carregando…</p>;
  if (error) return <div className="grid gap-2">
    <p role="alert">{error}</p><button className="acao justify-self-start" type="button" onClick={retry}>Tentar de novo</button>
  </div>;
  return <>
    {empty && <p role="status" className="rounded-xl bg-white p-3">{empty}</p>}
    {moreError && <p role="alert">{moreError}</p>}
    {hasMore && <button type="button" disabled={moreBusy} className="acao justify-self-start" onClick={next}>
      {moreBusy ? "Carregando…" : moreError ? "Tentar carregar de novo" : "Ver mais"}
    </button>}
  </>;
}

export default function ServicePostList({ worker = false }: { worker?: boolean }) {
  const [view, setView] = useState<"feed" | "assigned" | "proposals">("feed");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [reload, setReload] = useState(0);
  const criteria = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const list = usePostPages<Post>(!worker ? POSTS + "/mine"
    : view === "proposals" ? null : view === "assigned" ? POSTS + "?view=assigned" : POSTS + "?" + criteria.toString(), reload);
  const proposals = usePostPages<PostProposal>(worker && view === "proposals" ? POSTS + "/proposals/mine" : null, reload);
  const { data: options } = usePostResource<PostOptions>(worker ? POSTS + "/options" : null, reload);
  const base = worker ? "/painel/pedidos-abertos/" : "/minhas-solicitacoes/publicacoes/";
  const retry = () => setReload(value => value + 1);
  const listHeading = !worker ? "Suas publicações" : view === "assigned" ? "Pedidos aceitos por mim" : "Pedidos disponíveis";

  return <div className="grid gap-4">
    {!worker && <Link className="acao justify-self-start" href={base + "nova"}>Publicar pedido</Link>}
    {worker && <div role="group" aria-label="Lista de pedidos" className="flex flex-wrap gap-2">
      {([["feed", "Disponíveis"], ["assigned", "Aceitos por mim"], ["proposals", "Minhas propostas"]] as const).map(([name, label]) => (
        <button type="button" key={name} aria-pressed={view === name} onClick={() => setView(name)}
          className={view === name ? "acao" : postSecondary}>{label}</button>
      ))}
    </div>}
    {worker && view === "feed" && <Filters areas={options?.areas ?? []} values={filters}
      onChange={(name, value) => setFilters(current => ({ ...current, [name]: value }))} />}
    {worker && view === "proposals" ? <>
      <h2 className="text-xl font-bold text-petroleo">Minhas propostas</h2>
      <ul className="grid gap-3">
        {proposals.items.map(proposal => <li key={proposal.id} className="grid gap-2 rounded-xl bg-white p-4">
          <h3 className="font-bold">{proposal.titulo || "Pedido"}</h3>
          <p>{PROPOSAL_STATUS[proposal.state]}</p>
          {proposal.note && <p>{proposal.note}</p>}
          {proposal.request_id && (proposal.status === "aberto" || proposal.state === "accepted") &&
            <Link href={base + proposal.request_id} className={postSecondary}>Ver pedido</Link>}
        </li>)}
      </ul>
      <PageFeedback {...proposals} retry={retry} empty={proposals.items.length ? "" : "Você ainda não enviou propostas."} />
    </> : <>
      <h2 className="text-xl font-bold text-petroleo">{listHeading}</h2>
      <ul className="grid gap-3">
        {list.items.map(post => <li key={post.id} className="grid gap-2 rounded-xl bg-white p-4">
          <p className="font-semibold text-petroleo">{OPEN_STATUS[post.status]}</p>
          <h3 className="text-xl font-bold">{post.titulo}</h3>
          <p>{nomeSubcategoria(post.subcategoria)} · {post.bairro_nome || post.cidade}</p>
          {post.urgencia && <p>{URGENCY_LABELS[post.urgencia]} · {budgetText(post.orcamento_min_centavos, post.orcamento_max_centavos)}</p>}
          <Link className={postSecondary + " justify-self-start"} href={base + post.id}>
            {post.status === "rascunho" ? "Ver rascunho" : "Ver pedido"}<span className="sr-only"> de {post.titulo}</span>
          </Link>
        </li>)}
      </ul>
      <PageFeedback {...list} retry={retry} empty={list.items.length ? "" : worker
        ? view === "feed" ? "Nenhum pedido combina com seus serviços e os filtros de agora." : "Você ainda não foi escolhido para um pedido aberto."
        : "Você ainda não publicou pedidos."} />
    </>}
  </div>;
}
