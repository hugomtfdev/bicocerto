"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { nomeSubcategoria } from "@/lib/categorias";
import {
  OPEN_STATUS, POSTS, PROPOSAL_STATUS, REPORT_LABELS, TIME_LABELS, URGENCY_LABELS, budgetText, dateText,
  postError, postFetch, usePostPages, usePostResource, type PostDetail, type PostProposal, type SharedContact,
} from "@/lib/service-posts";
import ServicePostForm, { PostField, postInput, postSecondary } from "./service-post-form";
import { PageFeedback } from "./service-post-list";

const section = "grid gap-3 rounded-xl bg-white p-4";

function RequestContact({ post, path, refreshKey }: { post: PostDetail; path: string; refreshKey: number }) {
  const [reload, setReload] = useState(0);
  const result = usePostResource<SharedContact | null>(path + "/contact", refreshKey + reload);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function share(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await postFetch(path + "/contact", {
        method: "PUT", body: JSON.stringify({ endereco: address, telefone: phone, confirmar: consent }),
      });
      setAddress(""); setPhone(""); setConsent(false);
      setReload(value => value + 1);
      setNotice("Dados compartilhados com o profissional escolhido.");
    } catch (failure) { setError(postError(failure)); }
    finally { setBusy(false); }
  }

  async function revoke() {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await postFetch(path + "/contact", { method: "DELETE" });
      setReload(value => value + 1);
      setNotice("Compartilhamento retirado.");
    } catch (failure) { setError(postError(failure)); }
    finally { setBusy(false); }
  }

  return <section className={section}>
    <h2 className="text-lg font-bold text-petroleo">Contato compartilhado</h2>
    {result.loading && <p role="status">Carregando contato…</p>}
    {result.error && <p role="alert">{result.error} <button type="button" className={postSecondary} onClick={() => setReload(value => value + 1)}>Tentar de novo</button></p>}
    {result.data ? <>
      {result.data.endereco && <p>{result.data.endereco}</p>}
      {result.data.telefone && <p>{result.data.telefone}</p>}
    </> : !result.loading && !result.error && <p>O morador ainda não compartilhou telefone ou endereço.</p>}
    {post.viewer === "author" && <>
      <details>
        <summary className={postSecondary + " cursor-pointer"} onClick={() => {
          setAddress(result.data?.endereco || ""); setPhone(result.data?.telefone || ""); setConsent(false);
        }}>{result.data ? "Alterar dados compartilhados" : "Compartilhar endereço ou telefone"}</summary>
        <form onSubmit={share} className="grid gap-3 py-2">
          <PostField name="endereco" label="Endereço (opcional)" hint="Por exemplo, Rua das Flores, 20. Só o profissional escolhido vai ver.">
            <input id="post-endereco" aria-describedby="post-endereco-hint" className={postInput}
              maxLength={240} value={address} onChange={event => setAddress(event.target.value)} />
          </PostField>
          <PostField name="telefone" label="Telefone (opcional)" hint="Por exemplo, 11 91234-5678. Digite o número que deseja compartilhar.">
            <input id="post-telefone" aria-describedby="post-telefone-hint" type="tel" autoComplete="tel"
              className={postInput} maxLength={40} value={phone} onChange={event => setPhone(event.target.value)} />
          </PostField>
          <label className="flex min-h-12 items-center gap-2">
            <input type="checkbox" className="h-6 w-6 accent-petroleo" checked={consent} onChange={event => setConsent(event.target.checked)} />
            Quero que o profissional escolhido veja os dados acima.
          </label>
          <button className="acao justify-self-start" type="submit" disabled={busy}>{busy ? "Salvando…" : "Compartilhar dados"}</button>
        </form>
      </details>
      {result.data && <button type="button" className={postSecondary + " justify-self-start"} onClick={revoke} disabled={busy}>Retirar compartilhamento</button>}
    </>}
    {error && <p role="alert" className="text-red-900">{error}</p>}
    <p role="status">{notice}</p>
  </section>;
}

export default function ServicePostDetail({ id }: { id: string }) {
  const path = POSTS + "/" + id;
  const [reload, setReload] = useState(0);
  const detail = usePostResource<PostDetail>(path, reload);
  const post = detail.data;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [proposalText, setProposalText] = useState("");
  const [reason, setReason] = useState("");
  const [reportNote, setReportNote] = useState("");
  const [rating, setRating] = useState("5");
  const [reviewText, setReviewText] = useState("");
  const proposals = usePostPages<PostProposal>(post?.viewer === "author" && post.status !== "rascunho" ? path + "/proposals" : null, reload);
  const mine = usePostResource<PostProposal | null>(post?.viewer === "worker" ? path + "/proposals/mine" : null, reload);
  const refresh = () => setReload(value => value + 1);

  async function mutate(url: string, method: string, fields: Record<string, unknown>, confirmation: string) {
    if (busy) return;
    setBusy(true); setMessage(""); setError("");
    try {
      await postFetch(url, { method, body: JSON.stringify(fields) });
      setMessage(confirmation);
      refresh();
    } catch (failure) { setError(postError(failure)); }
    finally { setBusy(false); }
  }

  if (detail.loading) return <p role="status">Carregando pedido…</p>;
  if (detail.error || !post) return <div className={section}>
    <p role="alert">{detail.error || "Pedido indisponível."}</p>
    <button className="acao justify-self-start" type="button" onClick={refresh}>Tentar de novo</button>
  </div>;
  if (editing) return <ServicePostForm initial={post} onExit={() => { setEditing(false); refresh(); }} onFinish={() => {
    setMessage(post.status === "rascunho" ? "Seu pedido foi publicado." : "Alterações salvas.");
    setEditing(false); refresh();
  }} />;

  function status(action: "cancel" | "start" | "finish", confirmation: string) {
    if (!post) return;
    void mutate(path + "/status", "PATCH", { action, expected_revision: post.revision }, confirmation);
  }

  return <div className="grid gap-4">
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-900">
      {error} <button type="button" className={postSecondary} onClick={refresh}>Atualizar pedido</button>
    </p>}

    <p role="status">{message}</p>
    {!error && <button type="button" className={postSecondary + " justify-self-start"} onClick={refresh} disabled={busy}>Atualizar pedido</button>}
    <section className={section}>
      <p className="font-bold text-petroleo">{OPEN_STATUS[post.status]}</p>
      <h2 className="text-2xl font-bold">{post.titulo}</h2>
      <p>{nomeSubcategoria(post.subcategoria)} · {post.bairro_nome || post.cidade}</p>
      {post.urgencia && <p>{URGENCY_LABELS[post.urgencia]} · {post.horarios.map(time => TIME_LABELS[time]).join(", ")}</p>}
      {post.prazo && <p>Até {dateText(post.prazo)}</p>}
      <p>{post.descricao}</p>
      <p>Orçamento {budgetText(post.orcamento_min_centavos, post.orcamento_max_centavos)}</p>
      {post.media.length > 0 && <ul className="grid gap-3 sm:grid-cols-2">
        {post.media.map(photo => photo.url && <li key={photo.id}>
          <Image src={photo.url} unoptimized width={360} height={240} alt={photo.description || "Foto do pedido"} className="w-full rounded-lg" />
        </li>)}
      </ul>}
      <div className="flex flex-wrap gap-2">
        {post.viewer === "author" && ["rascunho", "aberto"].includes(post.status) &&
          <button type="button" className="acao" disabled={busy} onClick={() => setEditing(true)}>{post.status === "rascunho" ? "Continuar rascunho" : "Editar pedido"}</button>}
        {post.viewer === "author" && ["rascunho", "aberto", "aceito"].includes(post.status) &&
          <button type="button" className={postSecondary} disabled={busy} onClick={() => {
            if (window.confirm("Quer cancelar e fechar este pedido?")) status("cancel", "Pedido cancelado.");
          }}>Cancelar pedido</button>}
        {post.viewer === "assignee" && post.status === "aceito" && <button type="button" className="acao" disabled={busy}
          onClick={() => status("start", "Serviço iniciado.")}>Iniciar serviço</button>}
        {post.viewer === "assignee" && post.status === "em_andamento" && <button type="button" className="acao" disabled={busy}
          onClick={() => status("finish", "Serviço concluído.")}>Concluir serviço</button>}
        {post.canChat && <Link className={postSecondary} href={"/pedidos/" + post.id}>Abrir conversa</Link>}
      </div>
    </section>
    {post.viewer === "author" && post.status !== "rascunho" && <section className={section}>
      <h2 className="text-lg font-bold text-petroleo">Propostas</h2>
      <ul className="grid gap-3">
        {proposals.items.map(item => <li key={item.id} className="grid gap-1 rounded-lg border border-zinc-400 p-3">
          <p className="font-bold">{item.worker?.nome || "Profissional"}</p>
          <p>{PROPOSAL_STATUS[item.state]}</p>{item.note && <p>{item.note}</p>}
          {item.state === "pending" && post.status === "aberto" && <button className="acao justify-self-start" type="button" disabled={busy}
            onClick={() => {
              if (window.confirm("Escolher esta proposta e fechar o pedido para novas respostas?")) {
                void mutate(path + "/proposals/" + item.id + "/accept", "POST", { expected_revision: post.revision }, "Proposta escolhida.");
              }
            }}>Escolher proposta<span className="sr-only"> de {item.worker?.nome || "profissional"}</span></button>}
        </li>)}
      </ul>
      <PageFeedback {...proposals} retry={refresh} empty={proposals.items.length ? "" : "Você ainda não recebeu propostas."} />
    </section>}
    {post.viewer === "worker" && post.status === "aberto" && <section className={section}>
      <h2 className="text-lg font-bold text-petroleo">Quer fazer este serviço?</h2>
      {mine.data && <p role="status">{PROPOSAL_STATUS[mine.data.state]}</p>}
      <PostField name="proposal-note" label="Mensagem (opcional)" hint="Por exemplo, consigo fazer o serviço à tarde.">
        <textarea id="post-proposal-note" aria-describedby="post-proposal-note-hint" rows={3} maxLength={500}
          className={postInput} value={proposalText} onChange={event => setProposalText(event.target.value)} />
      </PostField>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="acao" disabled={busy}
          onClick={() => void mutate(path + "/proposals", "POST",
            { expected_revision: post.revision, note: proposalText || mine.data?.note || "" }, "Sua proposta foi enviada.")}>
          {proposalText ? "Enviar proposta" : mine.data?.state === "stale" ? "Confirmar proposta" : "Tenho interesse"}
        </button>
      </div>
    </section>}
    {post.canChat && <RequestContact post={post} path={path} refreshKey={reload} />}
    {post.canReview && <section className={section}>
      <h2 className="text-lg font-bold text-petroleo">Avaliar serviço</h2>
      <label className="grid gap-1">Nota (obrigatória)
        <select className={postInput} value={rating} onChange={event => setRating(event.target.value)}>
          {[5, 4, 3, 2, 1].map(value => <option key={value} value={value}>{value} de 5</option>)}
        </select>
      </label>
      <PostField name="review" label="Comentário (opcional)" hint="Por exemplo, o serviço foi bem feito.">
        <textarea id="post-review" aria-describedby="post-review-hint" maxLength={300}
          className={postInput} value={reviewText} onChange={event => setReviewText(event.target.value)} />
      </PostField>
      <button type="button" disabled={busy} className="acao justify-self-start" onClick={() =>
        void mutate("/api/service-requests/" + id + "/review", "POST", { nota: Number(rating), comentario: reviewText }, "Avaliação salva.")}>Enviar avaliação</button>
    </section>}
    {post.viewer !== "author" && <details className={section}>
      <summary className={postSecondary + " cursor-pointer"}>Denunciar pedido</summary>
      <PostField name="reason" label="Motivo (obrigatório)" hint="Escolha o motivo que melhor descreve o problema.">
        <select id="post-reason" aria-describedby="post-reason-hint" className={postInput} value={reason} onChange={event => setReason(event.target.value)}>
          <option value="">Escolha um motivo</option>
          {Object.entries(REPORT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </PostField>
      <PostField name="report-note" label="Observação (opcional)" hint="Conte o que chamou sua atenção, sem repetir dados pessoais.">
        <textarea id="post-report-note" aria-describedby="post-report-note-hint" maxLength={300}
          className={postInput} value={reportNote} onChange={event => setReportNote(event.target.value)} />
      </PostField>
      <button type="button" className="acao justify-self-start" disabled={busy || !reason} onClick={() =>
        void mutate(path + "/reports", "POST", { reason, note: reportNote }, "Denúncia enviada.")}>Enviar denúncia</button>
    </details>}
  </div>;
}
