"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CATEGORIAS, nomeSubcategoria } from "@/lib/categorias";
import {
  POSTS, TIME_LABELS, URGENCY_LABELS, budgetText, dateText, stepForPostField, usePostResource,
  useServicePostEditor, type PostDetail, type PostOptions, type PostFields,
} from "@/lib/service-posts";
import type { ServiceCategory } from "@/lib/types";
import ServicePostPhotoFields from "./service-post-photo-fields";

export const postInput = "min-h-12 w-full rounded-xl border-2 border-zinc-600 bg-white px-3 py-2";
export const postSecondary = "inline-flex min-h-12 items-center rounded-xl px-2 py-2 font-semibold text-petroleo underline";
const panel = "grid gap-4 rounded-2xl border-2 border-zinc-300 bg-white p-4 sm:p-6";
const titles = ["", "O que você precisa?", "Onde e quando?", "Conte um pouco mais", "Confira seu pedido"];
const ICONS: Record<string, string> = { eletrica: "💡", hidraulica: "🚰", pequenos_reparos: "🛠", faxina: "🧹", jardinagem: "🌱" };

export function PostField({ name, label, hint, error, children }: {
  name: string; label: string; hint: string; error?: string; children: ReactNode;
}) {
  return <div className="grid gap-1">
    <label htmlFor={"post-" + name} className="font-semibold">{label}</label>
    <p id={"post-" + name + "-hint"}>{hint}</p>
    {children}
    {error && <p id={"post-" + name + "-error"} className="font-semibold text-red-800">{error}</p>}
  </div>;
}

function selectGroup<T extends Record<string, string>>(value: T) {
  return Object.entries(value) as [keyof T & string, string][];
}

export default function ServicePostForm({ initial = null, onFinish, onExit }: {
  initial?: PostDetail | null; onFinish?: () => void; onExit: () => void;
}) {
  const [saved, setSaved] = useState<string | null>(null);
  const form = useServicePostEditor(initial, id => onFinish ? onFinish() : setSaved(id));
  const [reload, setReload] = useState(0);
  const [photoBusy, setPhotoBusy] = useState(false);
  const { data: options, error, loading } = usePostResource<PostOptions>(POSTS + "/options", reload);
  const heading = useRef<HTMLHeadingElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  const focusField = useRef<string | null>(null);
  const dirty = (form.dirty || photoBusy) && !saved;
  useEffect(() => {
    if (!dirty) return;
    const leave = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", leave);
    const navigate = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      const href = link?.getAttribute("href");
      if (!href || href.startsWith("#") || link?.getAttribute("target") === "_blank") return;
      if (!window.confirm("Quer sair com mudanças que ainda não foram salvas?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener("click", navigate, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", navigate, true);
    };
  }, [dirty]);
  useEffect(() => {
    if (focusField.current) {
      document.getElementById("post-" + focusField.current)?.focus();
      focusField.current = null;
    } else heading.current?.focus();
  }, [form.step, saved]);
  useEffect(() => {
    if (form.message || Object.keys(form.errors).length) summary.current?.focus();
  }, [form.errors, form.message]);

  function leaveForm() {
    if (!dirty || window.confirm("Você tem mudanças que ainda não foram salvas. Quer sair mesmo assim?")) onExit();
  }

  function field(name: string) {
    const id = "post-" + name;
    return {
      id, className: postInput, "aria-invalid": form.errors[name] ? true : undefined,
      "aria-describedby": id + "-hint" + (form.errors[name] ? " " + id + "-error" : ""),
    };
  }

  function goToField(name: string) {
    const step = stepForPostField(name);
    if (step === form.step) document.getElementById("post-" + name)?.focus();
    else { focusField.current = name; form.setStep(step); }
  }

  function toggleTime(time: PostFields["horarios"][number]) {
    const times = form.fields.horarios.filter(item => item !== "combinar");
    if (time === "combinar") form.update("horarios", ["combinar"]);
    else {
      const selected = times.includes(time) ? times.filter(item => item !== time) : [...times, time];
      form.update("horarios", selected.length ? selected : ["combinar"]);
    }
  }

  if (saved) return <section className={panel}>
    <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold text-petroleo">Seu pedido foi publicado</h2>
    <p role="status">Profissionais que atendem esse tipo de serviço e essa região já podem responder.</p>
    <Link className="acao justify-self-start" href={"/minhas-solicitacoes/publicacoes/" + saved}>Ver meu pedido</Link>
  </section>;
  if (loading) return <p role="status">Abrindo o formulário…</p>;
  if (error || !options) return <div className={panel}>
    <p role="alert">{error || "Não foi possível carregar as opções."}</p>
    <button type="button" className="acao justify-self-start" onClick={() => setReload(value => value + 1)}>Tentar de novo</button>
  </div>;

  const values = form.fields;
  const editingOpen = form.post?.status === "aberto";
  const hasError = Boolean(form.message || Object.keys(form.errors).length);
  return <>
    <a className="worker-skip-link" href="#post-form">Pular para o formulário</a>
    <form id="post-form" tabIndex={-1} className={panel} noValidate
      onSubmit={event => { event.preventDefault(); if (!photoBusy) void form.save(form.step === 4 ? "submit" : "next"); }}>
      <div>
        <p id="post-progress">Etapa {form.step} de 4</p>
        <h2 ref={heading} tabIndex={-1} aria-describedby="post-progress" className="text-2xl font-bold text-petroleo">{titles[form.step]}</h2>
      </div>
      {hasError && <div ref={summary} role="alert" tabIndex={-1} className="rounded-xl bg-red-50 p-4 text-red-900">
        <p className="font-semibold">{form.message || "Confira os campos indicados para continuar."}</p>
        {Object.entries(form.errors).map(([name, text]) => (
          <a key={name} href={"#post-" + name} className={postSecondary + " block"}
            onClick={event => { event.preventDefault(); goToField(name); }}>{text}</a>
        ))}
      </div>}
      {form.step === 1 && <>
        <fieldset id="post-subcategoria" tabIndex={-1} className="grid gap-3"
          aria-describedby={"post-subcategoria-hint" + (form.errors.subcategoria ? " post-subcategoria-error" : "")}>
          <legend className="font-semibold">Serviço (obrigatório)</legend>
          <p id="post-subcategoria-hint">Escolha uma opção. Por exemplo, Encanamento para uma torneira que pinga.</p>
          {(Object.keys(CATEGORIAS) as ServiceCategory[]).map(category => <div key={category} className="grid gap-2">
            <p className="font-semibold">{CATEGORIAS[category].label}</p>
            {CATEGORIAS[category].subcategorias.map(service => <label key={service.value}
              className="flex min-h-12 cursor-pointer flex-wrap items-center gap-2 rounded-xl border-2 border-zinc-600 p-2">
              <input type="radio" name="service" required className="h-6 w-6 accent-petroleo" checked={values.subcategoria === service.value}
                onChange={() => form.chooseService(category, service.value, "Preciso de " + service.label.toLowerCase())} />
              <span aria-hidden="true">{ICONS[service.value]}</span>{service.label}
            </label>)}
          </div>)}
          {form.errors.subcategoria && <p id="post-subcategoria-error" className="font-semibold text-red-800">{form.errors.subcategoria}</p>}
        </fieldset>
        <PostField name="titulo" label="Título (obrigatório)" hint="Você pode usar o título sugerido. Por exemplo, Preciso de encanamento." error={form.errors.titulo}>
          <input {...field("titulo")} maxLength={80} value={values.titulo} onChange={event => form.update("titulo", event.target.value)} />
        </PostField>
      </>}
      {form.step === 2 && <>
        <p className="font-semibold">{options.cidade}</p>
        <PostField name="bairro" label="Bairro do serviço (obrigatório)" hint="Por exemplo, Centro. Compartilhe rua e número depois de escolher um profissional." error={form.errors.bairro}>
          <select {...field("bairro")} value={values.bairro ?? ""} onChange={event => form.update("bairro", event.target.value || null)}>
            <option value="">Escolha um bairro</option>
            {options.areas.map(area => <option value={area.id} key={area.id}>{area.name}</option>)}
          </select>
        </PostField>
        <fieldset id="post-urgencia" tabIndex={-1} className="grid gap-2"
          aria-describedby={"post-urgencia-hint" + (form.errors.urgencia ? " post-urgencia-error" : "")}>
          <legend className="font-semibold">Quando precisa do serviço? (obrigatório)</legend>
          <p id="post-urgencia-hint">Por exemplo, marque Hoje se precisar de ajuda agora.</p>
          {selectGroup(URGENCY_LABELS).map(([value, label]) => <label key={value} className="flex min-h-12 items-center gap-2">
            <input type="radio" className="h-6 w-6 accent-petroleo" name="urgencia" required checked={values.urgencia === value}
              onChange={() => form.update("urgencia", value)} />{label}
          </label>)}
          {form.errors.urgencia && <p id="post-urgencia-error" className="font-semibold text-red-800">{form.errors.urgencia}</p>}
        </fieldset>
        <fieldset id="post-horarios" tabIndex={-1} className="grid gap-2"
          aria-describedby={"post-horarios-hint" + (form.errors.horarios ? " post-horarios-error" : "")}>
          <legend className="font-semibold">Qual horário funciona? (obrigatório)</legend>
          <p id="post-horarios-hint">Por exemplo, marque À tarde. Se preferir decidir depois, marque A combinar.</p>
          {selectGroup(TIME_LABELS).map(([value, label]) => <label key={value} className="flex min-h-12 items-center gap-2">
            <input type="checkbox" className="h-6 w-6 accent-petroleo" checked={values.horarios.includes(value)}
              onChange={() => toggleTime(value)} />{label}
          </label>)}
          {form.errors.horarios && <p id="post-horarios-error" className="font-semibold text-red-800">{form.errors.horarios}</p>}
        </fieldset>
        <PostField name="prazo" label="Data limite (opcional)" hint="Escolha uma data se houver um último dia para fazer o serviço." error={form.errors.prazo}>
          <input {...field("prazo")} type="date" value={values.prazo ?? ""} onChange={event => form.update("prazo", event.target.value || null)} />
        </PostField>
      </>}
      {form.step === 3 && <>
        <PostField name="descricao" label="O que precisa ser feito? (obrigatório)"
          hint="Por exemplo, a torneira da cozinha está pingando. Você pode usar o microfone do teclado para ditar. Compartilhe contatos depois do aceite."
          error={form.errors.descricao}>
          <textarea {...field("descricao")} rows={4} maxLength={1000} value={values.descricao} onChange={event => form.update("descricao", event.target.value)} />
        </PostField>
        <PostField name="orcamento_min_centavos" label="Orçamento mínimo (opcional)" hint="Digite em reais, por exemplo 80,00." error={form.errors.orcamento_min_centavos}>
          <input {...field("orcamento_min_centavos")} inputMode="decimal" value={form.min} maxLength={20} onChange={event => form.setMin(event.target.value)} />
        </PostField>
        <PostField name="orcamento_max_centavos" label="Orçamento máximo (opcional)" hint="Digite em reais, por exemplo 150,00." error={form.errors.orcamento_max_centavos}>
          <input {...field("orcamento_max_centavos")} inputMode="decimal" value={form.max} maxLength={20} onChange={event => form.setMax(event.target.value)} />
        </PostField>
        {editingOpen && <p>Ao mudar uma foto, as propostas precisam ser confirmadas de novo.</p>}
        {form.post && <ServicePostPhotoFields postId={form.post.id} photos={form.photos} onChange={form.photoChanged} onBusy={setPhotoBusy} />}
      </>}
      {form.step === 4 && <>
        <p>Confira o que os profissionais da sua região podem ver.</p>
        <section className="grid gap-2 rounded-xl border-2 border-zinc-600 p-3">
          <h3 className="text-xl font-bold text-petroleo">{values.titulo}</h3>
          <p>{nomeSubcategoria(values.subcategoria)} · {options.areas.find(area => area.id === values.bairro)?.name}</p>
          <p>{values.urgencia && URGENCY_LABELS[values.urgencia]} · {values.horarios.map(time => TIME_LABELS[time]).join(", ")}</p>
          {values.prazo && <p>Até {dateText(values.prazo)}</p>}
          <p>{values.descricao}</p>
          <p>{form.min && form.max ? "R$ " + form.min + " a R$ " + form.max : budgetText(null, null)}</p>
          {form.photos.map(photo => photo.url && <Image key={photo.id} unoptimized src={photo.url} alt={photo.description || "Foto do pedido"}
            width={100} height={100} className="rounded-lg" />)}
          {editingOpen && <p>Ao salvar novas informações, os profissionais precisam confirmar as propostas de novo.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => form.setStep(1)} className={postSecondary}>Editar serviço</button>
            <button type="button" onClick={() => form.setStep(2)} className={postSecondary}>Editar bairro e horário</button>
            <button type="button" onClick={() => form.setStep(3)} className={postSecondary}>Editar detalhes</button>
          </div>
        </section>
      </>}
      <p role="status">{form.notice}</p>
      {form.conflict && <button type="button" className={postSecondary} disabled={form.busy}
        onClick={() => { if (window.confirm("Quer reabrir o pedido e rever suas alterações?")) void form.reviewLatest(); }}>
        Rever pedido atualizado
      </button>}
      <button type="submit" className="acao" disabled={form.busy || photoBusy || form.conflict}>
        {form.busy ? "Salvando…" : form.step < 4 ? "Continuar" : editingOpen ? "Salvar alterações" : "Publicar pedido"}
      </button>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={postSecondary} disabled={form.busy || photoBusy}
          onClick={() => form.step > 1 ? form.setStep(form.step - 1) : leaveForm()}>Voltar</button>
        {!editingOpen && values.subcategoria && <button type="button" className={postSecondary} disabled={form.busy || photoBusy}
          onClick={() => void form.save("draft")}>Salvar rascunho</button>}
      </div>
    </form>
  </>;
}
