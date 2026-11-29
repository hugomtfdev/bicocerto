"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { CATEGORIAS } from "@/lib/categorias";
import { supabase } from "@/lib/supabase";
import {
  PILOT_CITY, WORKER_DRAFT, checkWorkerStep, formatPhone, stepForField,
  useWorkerDraft, useWorkerSessionWarning, workerError, workerFetch,
} from "@/lib/worker-form-draft";
import type { ServiceCategory } from "@/lib/types";
import WorkerPhotoFields from "./worker-photo-fields";

type Account = { id: string; email?: string };
type FormErrors = Record<string, string>;

const fieldLabels: Record<string, string> = {
  email: "E-mail", password: "Senha", nome: "Nome", telefone: "Telefone com DDD",
  categorias: "Tipos de trabalho", cidade: "Cidade", service_neighborhoods: "Bairros",
  bio: "Apresentação", media_ids: "Fotos",
};

const fieldStyle = "min-h-12 w-full rounded-xl border-2 border-zinc-600 bg-white px-3 py-2";
const secondary = "inline-flex min-h-12 items-center rounded-xl px-3 py-2 font-semibold text-petroleo underline";

function Field({ field, label, hint, error, children }: {
  field: string; label: string; hint: string; error?: string; children: ReactNode;
}) {
  return <div className="grid gap-1">
    <label className="font-semibold" htmlFor={"worker-" + field}>{label}</label>
    <p id={"worker-" + field + "-help"}>{hint}</p>
    {children}
    {error && <p className="font-semibold text-red-800" id={"worker-" + field + "-error"}>{error}</p>}
  </div>;
}

function inputProps(field: string, errors: FormErrors) {
  const id = "worker-" + field;
  return {
    id,
    className: fieldStyle,
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": id + "-help" + (errors[field] ? " " + id + "-error" : ""),
  };
}

function ErrorSummary({ errors, message, onField }: {
  errors: FormErrors; message: string; onField?: (field: string) => void;
}) {
  const summary = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (message || Object.keys(errors).length) summary.current?.focus();
  }, [errors, message]);
  if (!message && Object.keys(errors).length === 0) return null;
  return <div ref={summary} tabIndex={-1} role="alert" className="rounded-xl bg-red-50 p-4 text-red-900">
    <p className="font-semibold">{message || "Confira os campos indicados para continuar."}</p>
    {Object.entries(errors).length > 0 && <ul className="mt-1 list-disc pl-5">
      {Object.entries(errors).map(([field, error]) => (
        <li key={field}>
          {fieldLabels[field] ? <a href={"#worker-" + field} className={secondary}
            onClick={event => { event.preventDefault(); onField?.(field); }}>
            {fieldLabels[field]} · {error}
          </a> : <p>{error}</p>}
        </li>
      ))}
    </ul>}
  </div>;
}

function confirmLeave() {
  return window.confirm("Você tem mudanças que ainda não foram salvas. Quer sair mesmo assim?");
}

function useLeaveWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

function AccountForm({ onAccount, onExit }: { onAccount: (account: Account) => void; onExit: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const confirmationHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (confirmation) confirmationHeading.current?.focus(); }, [confirmation]);
  const entered = Boolean(email || password) && !confirmation;
  useLeaveWarning(entered);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid: FormErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) invalid.email = "Digite um e-mail, por exemplo maria@exemplo.com.";
    if (password.length < 6) invalid.password = "Crie uma senha com pelo menos 6 caracteres.";
    setErrors(invalid);
    setMessage("");
    if (Object.keys(invalid).length || busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(), password, options: { data: { onboarding_role: "trabalhador" } },
      });
      if (error) {
        setMessage(error.status === 429
          ? "Você tentou mais de uma vez. Aguarde um pouco e tente de novo."
          : "Não foi possível criar a conta. Confira o e-mail e a senha ou tente entrar.");
        return;
      }
      setPassword("");
      if (data.session) onAccount(data.session.user);
      else setConfirmation(true);
    } catch {
      setMessage("Não foi possível conectar. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (confirmation) return <section className="grid gap-4 rounded-2xl bg-white p-5">
    <h2 ref={confirmationHeading} tabIndex={-1} className="text-2xl font-bold text-petroleo">Confirme seu e-mail</h2>
    <p role="status">Abra a mensagem que enviamos para {email}. Toque no link da mensagem e volte para terminar seu cadastro.</p>
    <Link href="/login?oferecer=1" className="acao justify-self-start">Entrar depois de confirmar</Link>
  </section>;

  return <form onSubmit={register} noValidate className="grid gap-5 rounded-2xl bg-white p-5">
    <a className="worker-skip-link" href="#worker-email">Pular para o formulário</a>
    <div><p>Etapa 1 de 5</p><h2 className="text-2xl font-bold text-petroleo">Sua conta</h2></div>
    <ErrorSummary errors={errors} message={message} onField={field => document.getElementById("worker-" + field)?.focus()} />
    <Field field="email" label="E-mail (obrigatório)" hint="Você usa este e-mail para entrar. Por exemplo, maria@exemplo.com." error={errors.email}>
      <input {...inputProps("email", errors)} name="email" type="email" autoComplete="email" required
        value={email} onChange={event => setEmail(event.target.value)} />
    </Field>
    <Field field="password" label="Senha (obrigatória)" hint="Use pelo menos 6 caracteres. Por exemplo, escolha palavras de que você se lembra." error={errors.password}>
      <input {...inputProps("password", errors)} name="password" type={visible ? "text" : "password"}
        autoComplete="new-password" required value={password} onChange={event => setPassword(event.target.value)} />
      <button type="button" className={secondary + " justify-self-start"} onClick={() => setVisible(!visible)}>
        {visible ? "Ocultar senha" : "Mostrar senha"}
      </button>
    </Field>
    <button type="submit" className="acao" disabled={busy}>{busy ? "Criando conta…" : "Continuar"}</button>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={secondary} onClick={() => { if (!entered || confirmLeave()) onExit(); }} disabled={busy}>
        Escolher outro tipo de conta
      </button>
      <Link href="/login?oferecer=1" className={secondary}
        onClick={event => { if (entered && !confirmLeave()) event.preventDefault(); }}>Já tenho conta</Link>
    </div>
  </form>;
}

export default function WorkerProfileForm({ editing = false, onExit, onRegistered }: {
  editing?: boolean; onExit: () => void; onRegistered?: () => void;
}) {
  const [account, setAccount] = useState<Account | null | undefined>();
  useEffect(() => {
    let active = true;
    supabase.auth.getSession()
      .then(({ data }) => { if (active) setAccount(data.session?.user ?? null); })
      .catch(() => { if (active) setAccount(null); });
    return () => { active = false; };
  }, []);

  if (account === undefined) return <p role="status">Abrindo seu formulário…</p>;
  if (!account && !editing) return <AccountForm onAccount={setAccount} onExit={onExit} />;
  if (!account) return <Link className="acao" href="/login">Entrar para editar seu perfil</Link>;
  return <WorkerWizard key={account.id} account={account} editing={editing} onExit={onExit} onRegistered={onRegistered} />;
}

function WorkerWizard({ account, editing, onExit, onRegistered }: {
  account: Account; editing: boolean; onExit: () => void; onRegistered?: () => void;
}) {
  const form = useWorkerDraft(account.id, editing);
  const sessionWarning = useWorkerSessionWarning(account.id);
  const [errors, setErrors] = useState<FormErrors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [cep, setCep] = useState("");
  const [lookup, setLookup] = useState("");
  const [looking, setLooking] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const nextFocus = useRef<string | null>(null);
  useLeaveWarning((form.dirty || photoBusy) && !done);

  useEffect(() => {
    if (!form.loaded) return;
    if (nextFocus.current) {
      document.getElementById("worker-" + nextFocus.current)?.focus();
      nextFocus.current = null;
    } else heading.current?.focus();
  }, [form.loaded, form.step, done]);

  function update<K extends keyof typeof form.values>(field: K, value: (typeof form.values)[K]) {
    form.setValues(values => ({ ...values, [field]: value }));
  }

  function toggleCategory(category: ServiceCategory) {
    form.setValues(values => ({
      ...values,
      categorias: values.categorias.includes(category)
        ? values.categorias.filter(item => item !== category) : [...values.categorias, category],
    }));
  }

  async function findArea() {
    setLooking(true);
    setLookup("");
    try {
      const area = await workerFetch<{ cidade: string; neighborhood: string | null }>(account.id, WORKER_DRAFT + "/area-lookup", {
        method: "POST", body: JSON.stringify({ cep }),
      });
      form.setValues(values => ({
        ...values,
        cidade: area.cidade,
        service_neighborhoods: area.neighborhood && !values.service_neighborhoods.includes(area.neighborhood)
          ? [...values.service_neighborhoods, area.neighborhood] : values.service_neighborhoods,
      }));
      setLookup(area.neighborhood ? "Bairro adicionado. Confira a seleção." : "Cidade encontrada. Escolha seu bairro, se quiser.");
    } catch (error) {
      setLookup(workerError(error));
    } finally {
      setLooking(false);
    }
  }

  function focusField(field: string) {
    const step = stepForField(field);
    if (step === form.step) document.getElementById("worker-" + field)?.focus();
    else {
      nextFocus.current = field;
      form.setStep(step);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || photoBusy) return;
    setMessage("");
    const invalid = checkWorkerStep(form.step, form.values, form.original);
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) return;
    if (form.step < 5) {
      if (form.dirty) void form.flush();
      form.setStep(form.step + 1);
      return;
    }
    setBusy(true);
    try {
      const draftVersion = await form.flush();
      if (draftVersion === null) return;
      await workerFetch(account.id, editing ? "/api/workers/me" : "/api/users/profile", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify({
          ...form.payload, role: "trabalhador", draft_version: draftVersion, expected_revision: form.profileRevision,
        }),
      });
      form.markSaved();
      if (editing) setDone(true);
      else onRegistered?.();
    } catch (error) {
      if (!editing && error instanceof ApiError && error.code === "profile_exists") {
        const profile = await workerFetch<{ role: string }>(account.id, "/api/users/me").catch(() => null);
        if (profile?.role === "trabalhador") {
          form.markSaved();
          onRegistered?.();
          return;
        }
      }
      setErrors(error instanceof ApiError ? error.fieldErrors ?? {} : {});
      setMessage(workerError(error));
    } finally {
      setBusy(false);
    }
  }

  async function refreshSession() {
    const { error } = await supabase.auth.refreshSession();
    if (error) setMessage("Entre de novo com a mesma conta para retomar seu rascunho.");
    else await form.flush();
  }

  async function discard() {
    if (!window.confirm("Quer apagar este rascunho e voltar aos dados salvos?")) return;
    try {
      await form.discard();
      setErrors({});
      setMessage("");
    } catch (error) {
      setMessage(workerError(error));
    }
  }

  if (form.loadError) return <section className="grid gap-3">
    <p role="alert">{form.loadError}</p>
    <button type="button" className="acao justify-self-start" onClick={form.retryLoad}>Tentar abrir novamente</button>
    <button type="button" className={secondary} onClick={onExit}>Voltar</button>
  </section>;
  if (!form.loaded) return <p role="status">Carregando seus dados…</p>;
  if (done) return <section className="grid gap-4 rounded-2xl bg-white p-5">
    <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold text-petroleo">Seu perfil foi salvo</h2>
    <p role="status">Suas alterações já aparecem no seu perfil.</p>
    <button type="button" className="acao justify-self-start" onClick={onExit}>Voltar ao meu perfil</button>
    <button type="button" className={secondary + " justify-self-start"} onClick={() => { setDone(false); form.retryLoad(); }}>Editar de novo</button>
  </section>;

  const values = form.values;
  const chosen = form.media.filter(photo => values.media_ids.includes(photo.id));
  const stepNumber = editing ? form.step - 1 : form.step;
  const totalSteps = editing ? 4 : 5;
  const titles: Record<number, string> = {
    2: "Seu nome e telefone", 3: "Onde e com o que você trabalha", 4: "Fotos do seu trabalho", 5: "Confira seus dados",
  };
  const saveMessages = {
    idle: "", saving: "Salvando rascunho…", saved: "Rascunho salvo.",
    error: "Não foi possível salvar. Seus dados continuam nesta tela.",
    conflict: "Outra sessão alterou estes dados. Confira a versão salva antes de continuar.",
    expired: "Sua sessão precisa ser renovada.",
  };

  return <>
    <a className="worker-skip-link" href="#worker-form-content">Pular para o formulário</a>
    <form id="worker-form-content" onSubmit={submit} noValidate className="grid gap-5 rounded-2xl bg-white p-5" tabIndex={-1}>
      <div>
        <p id="worker-progress">Etapa {stepNumber} de {totalSteps}</p>
        <h2 ref={heading} tabIndex={-1} aria-describedby="worker-progress" className="text-2xl font-bold text-petroleo">{titles[form.step]}</h2>
      </div>
      <ErrorSummary errors={errors} message={message} onField={focusField} />
      {form.step === 2 && <>
        <Field field="nome" label="Nome (obrigatório)" hint="Este nome aparece no seu perfil. Por exemplo, Maria da Silva." error={errors.nome}>
          <input {...inputProps("nome", errors)} name="name" autoComplete="name" required maxLength={120}
            value={values.nome} onChange={event => update("nome", event.target.value)} />
        </Field>
        <Field field="telefone" label="Telefone com DDD (obrigatório)" hint="É o telefone de contato da sua conta. Por exemplo, 11 91234-5678." error={errors.telefone}>
          <input {...inputProps("telefone", errors)} name="tel" type="tel" autoComplete="tel" required maxLength={40}
            value={values.telefone} onChange={event => update("telefone", event.target.value)}
            onBlur={() => { const formatted = formatPhone(values.telefone); if (formatted && values.telefone !== form.original.telefone) update("telefone", formatted); }} />
        </Field>
        {account.email && <p>Seu e-mail de acesso é {account.email}.</p>}
      </>}
      {form.step === 3 && <>
        <fieldset id="worker-categorias" tabIndex={-1} aria-describedby={"worker-categorias-help" + (errors.categorias ? " worker-categorias-error" : "")} className="grid gap-2">
          <legend className="font-semibold">Que tipo de trabalho você faz? (obrigatório)</legend>
          <p id="worker-categorias-help">Marque uma ou mais opções. Por exemplo, faxina é um serviço doméstico.</p>
          {(Object.keys(CATEGORIAS) as ServiceCategory[]).map(category => (
            <label className="flex min-h-12 cursor-pointer flex-wrap items-center gap-2 rounded-xl border-2 border-zinc-600 p-2" key={category}>
              <input type="checkbox" className="h-6 w-6 accent-petroleo" checked={values.categorias.includes(category)}
                onChange={() => toggleCategory(category)} />
              <span aria-hidden="true">{category === "servicos_domesticos" ? "🧹" : "🛠"}</span>
              <span>{CATEGORIAS[category].label}</span>
            </label>
          ))}
          {errors.categorias && <p id="worker-categorias-error" className="font-semibold text-red-800">{errors.categorias}</p>}
        </fieldset>
        <Field field="cidade" label="Cidade onde trabalha (obrigatória)" hint="Por exemplo, Morro Agudo. A cidade aparece no seu perfil." error={errors.cidade}>
          <select {...inputProps("cidade", errors)} value={values.cidade} onChange={event => form.setValues(current => ({
            ...current, cidade: event.target.value, service_neighborhoods: [],
          }))}>
            <option value={PILOT_CITY}>{PILOT_CITY}</option>
            {form.original.cidade !== PILOT_CITY && <option value={form.original.cidade}>{form.original.cidade}</option>}
          </select>
        </Field>
        {values.cidade === PILOT_CITY && <fieldset id="worker-service_neighborhoods" tabIndex={-1} className="grid gap-2">
          <legend className="font-semibold">Em quais bairros você trabalha? (opcional)</legend>
          <p>Escolha a cidade toda ou marque os bairros que atende. Por exemplo, Centro.</p>
          <label className="flex min-h-12 items-center gap-2">
            <input className="h-6 w-6 accent-petroleo" type="checkbox" checked={values.service_neighborhoods.length === 0}
              onChange={() => update("service_neighborhoods", [])} />
            <span>📍 Toda a cidade</span>
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            {form.areas.map(area => <label key={area.id} className="flex min-h-12 items-center gap-2 rounded-xl border-2 border-zinc-600 p-2">
              <input type="checkbox" className="h-6 w-6 shrink-0 accent-petroleo" checked={values.service_neighborhoods.includes(area.id)}
                onChange={() => update("service_neighborhoods", values.service_neighborhoods.includes(area.id)
                  ? values.service_neighborhoods.filter(id => id !== area.id) : [...values.service_neighborhoods, area.id])} />
              {area.name}
            </label>)}
          </div>
          {errors.service_neighborhoods && <p className="font-semibold text-red-800">{errors.service_neighborhoods}</p>}
        </fieldset>}
        <Field field="cep" label="Buscar por CEP (opcional)" hint="Por exemplo, 14640-000. A busca sugere a cidade ou o bairro.">
          <input {...inputProps("cep", {})} inputMode="numeric" autoComplete="off" maxLength={12} value={cep}
            onChange={event => setCep(event.target.value)} />
          <button type="button" className={secondary + " justify-self-start"} disabled={looking} onClick={findArea}>
            {looking ? "Buscando…" : "Buscar CEP"}
          </button>
          <p role="status">{lookup}</p>
        </Field>
        <Field field="bio" label="Conte sobre seu trabalho (opcional)" hint="Aparece no perfil. Por exemplo, faço troca de torneiras e pequenos reparos." error={errors.bio}>
          <textarea {...inputProps("bio", errors)} rows={3} maxLength={500} value={values.bio}
            onChange={event => update("bio", event.target.value)} />
        </Field>
      </>}
      {form.step === 4 && <WorkerPhotoFields
        accountId={account.id} media={chosen} selectedIds={values.media_ids} onBusy={setPhotoBusy}
        onAdd={photo => {
          form.setMedia(current => [...current.filter(item => item.id !== photo.id), photo]);
          const replace = photo.kind === "avatar" ? chosen.find(item => item.kind === "avatar")?.id : undefined;
          update("media_ids", [...values.media_ids.filter(id => id !== replace && id !== photo.id), photo.id]);
        }}
        onChoose={id => { if (id) update("media_ids", [...values.media_ids, id]); }}
        onRemove={id => update("media_ids", values.media_ids.filter(item => item !== id))}
      />}
      {form.step === 5 && <div className="grid gap-4">
        <section className="rounded-xl border-2 border-zinc-600 p-4">
          <h3 className="font-bold">Vai aparecer no seu perfil</h3>
          <p>{values.nome} · {values.cidade}</p>
          <p>{values.categorias.map(category => CATEGORIAS[category].label).join(", ")}</p>
          <p>{form.areas.filter(area => values.service_neighborhoods.includes(area.id)).map(area => area.name).join(", ") || "Toda a cidade"}</p>
          {values.bio && <p>{values.bio}</p>}
          <ul className="mt-2 grid gap-2">
            {chosen.map(photo => <li key={photo.id} className="flex flex-wrap items-center gap-2">
              {photo.url && <Image unoptimized src={photo.url} width={80} height={80} className="rounded" alt={photo.description} />}
              <span>{photo.description}</span>
            </li>)}
          </ul>
          <button type="button" className={secondary} onClick={() => form.setStep(3)}>Editar trabalho e área</button>
          <button type="button" className={secondary} onClick={() => form.setStep(4)}>Editar fotos</button>
        </section>
        <section className="rounded-xl border-2 border-zinc-600 p-4">
          <h3 className="font-bold">Fica na sua conta</h3>
          <p>{account.email}</p><p>{values.telefone}</p>
          <button type="button" className={secondary} onClick={() => form.setStep(2)}>Editar nome ou telefone</button>
        </section>
      </div>}
      <p role="status">{saveMessages[form.syncState]}</p>
      {form.syncState === "error" && <button type="button" className={secondary} onClick={() => void form.flush()}>Tentar salvar rascunho novamente</button>}
      {sessionWarning && form.syncState !== "expired" && <p role="status">Sua sessão pode expirar em breve.</p>}
      {(sessionWarning || form.syncState === "expired") &&
        <button type="button" className={secondary} onClick={refreshSession}>Continuar conectado</button>}
      {form.syncState === "conflict" && <button type="button" className={secondary}
        onClick={() => {
          if (window.confirm("Quer abrir a versão salva e conferir os dados antes de continuar?")) form.reviewSavedVersion();
        }}>Abrir versão salva</button>}
      <button type="submit" className="acao" disabled={busy || photoBusy || (form.step === 5 && form.syncState === "conflict")}>
        {busy ? "Salvando perfil…" : form.step < 5 ? "Continuar" : editing ? "Salvar alterações" : "Criar meu perfil"}
      </button>
      <div className="flex flex-wrap gap-1">
        <button type="button" className={secondary} disabled={busy || photoBusy} onClick={() => {
          setErrors({}); setMessage("");
          if (form.step > 2) form.setStep(form.step - 1);
          else if (!form.dirty || confirmLeave()) onExit();
        }}>Voltar</button>
        {form.hasDraft && <button type="button" className={secondary} disabled={busy} onClick={discard}>Apagar rascunho</button>}
      </div>
    </form>
  </>;
}
