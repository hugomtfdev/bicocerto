import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import {
  AccessibilityInfo, ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps,
} from "react-native";
import { useNavigation, usePreventRemove, type NavigationProp } from "@react-navigation/native";
import type { RootStackParamList } from "../navigation/types";
import { ApiError } from "../lib/api";
import { CATEGORIAS, IDS_CATEGORIAS } from "../lib/categorias";
import { supabase } from "../lib/supabase";
import {
  PILOT_CITY, WORKER_DRAFT, checkWorkerStep, formatPhone, stepForField, useWorkerDraft, useWorkerSessionWarning, workerError, workerFetch,
} from "../lib/worker-form-draft";
import { ui } from "../lib/ui";
import Acao from "./Acao";
import WorkerPhotoFields from "./WorkerPhotoFields";

type Account = { id: string; email?: string };
type Errors = Record<string, string>;
type RootNavigation = NavigationProp<RootStackParamList>;

const fieldNames: Record<string, string> = {
  email: "E-mail", password: "Senha", nome: "Nome", telefone: "Telefone com DDD", categorias: "Tipos de trabalho",
  service_neighborhoods: "Bairros", cidade: "Cidade", bio: "Apresentação", media_ids: "Fotos",
};

const stepTitles: Record<number, string> = {
  2: "Seu nome e telefone", 3: "Onde e com o que você trabalha", 4: "Fotos do seu trabalho", 5: "Confira seus dados",
};

function announce(announcement: string) {
  if (Platform.OS === "ios" && announcement) {
    AccessibilityInfo.announceForAccessibilityWithOptions(announcement, { queue: true });
  }
}

function confirmLeave(exit: () => void) {
  Alert.alert("Sair do formulário?", "Você tem mudanças que ainda não foram salvas.", [
    { text: "Continuar aqui", style: "cancel" },
    { text: "Sair", onPress: exit },
  ]);
}

function useExitWarning(dirty: boolean) {
  const navigation = useNavigation<RootNavigation>();
  usePreventRemove(dirty, ({ data }) => confirmLeave(() => navigation.dispatch(data.action)));
}

export function Secondary({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.secondary}>
    <Text style={styles.secondaryText}>{label}</Text>
  </Pressable>;
}

function Choice({ label, icon, selected, single = false, onPress }: {
  label: string; icon?: string; selected: boolean; single?: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole={single ? "radio" : "checkbox"} accessibilityLabel={label} accessibilityState={{ checked: selected }}
    onPress={onPress} style={[styles.choice, selected && ui.selecionado]}>
    <Text style={styles.text}>{selected ? "✓  " : ""}{icon ? icon + "  " : ""}{label}</Text>
  </Pressable>;
}

export function Field({ title, hint, error, inputRef, ...props }: TextInputProps & {
  title: string; hint: string; error?: string; inputRef?: (ref: TextInput | null) => void;
}) {
  const [focused, setFocused] = useState(false);
  return <View style={styles.group}>
    <Text style={ui.rotulo}>{title}</Text>
    <Text style={styles.text}>{hint}</Text>
    <TextInput {...props} ref={inputRef} accessibilityLabel={title} accessibilityHint={error ? hint + " " + error : hint}
      onFocus={() => setFocused(true)} style={[styles.field, focused && styles.focused, props.multiline && styles.multiline]}
      onBlur={event => { setFocused(false); props.onBlur?.(event); }} />
    {error && <Text style={ui.erro}>{error}</Text>}
  </View>;
}

function Summary({ message, errors, onField }: { message: string; errors: Errors; onField: (field: string) => void }) {
  const details = Object.entries(errors);
  const text = message || (details.length ? "Confira os campos indicados para continuar." : "");
  useEffect(() => { announce(text); }, [text]);
  if (!text) return null;
  return <View style={styles.warning}>
    <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={ui.erro}>{text}</Text>
    {details.map(([field, error]) => fieldNames[field]
      ? <Secondary key={field} label={fieldNames[field] + " · " + error} onPress={() => onField(field)} />
      : <Text key={field} style={ui.erro}>{error}</Text>)}
  </View>;
}

function WorkerAccount({ onAccount, onExit }: { onAccount: (account: Account) => void; onExit: () => void }) {
  const navigation = useNavigation<RootNavigation>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const inputs = useRef<Record<string, TextInput | null>>({});
  const dirty = Boolean(email || password) && !confirmation;
  useExitWarning(dirty);

  async function register() {
    if (busy) return;
    const invalid: Errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) invalid.email = "Digite um e-mail, por exemplo maria@exemplo.com.";
    if (password.length < 6) invalid.password = "Crie uma senha com pelo menos 6 caracteres.";
    setErrors(invalid);
    setMessage("");
    if (Object.keys(invalid).length) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(), password, options: { data: { onboarding_role: "trabalhador" } },
      });
      if (error) {
        setMessage(error.status === 429 ? "Aguarde um pouco e tente de novo." : "Não foi possível criar a conta. Confira o e-mail e a senha ou tente entrar.");
        return;
      }
      setPassword("");
      if (data.session) onAccount(data.session.user);
      else {
        setConfirmation(true);
        announce("Confirme seu e-mail para terminar o cadastro.");
      }
    } catch {
      setMessage("Não foi possível conectar. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (confirmation) return <>
    <Text accessibilityRole="header" style={ui.titulo}>Confirme seu e-mail</Text>
    <Text accessibilityLiveRegion="polite" style={styles.text}>Abra o link da mensagem que enviamos para {email}. Depois volte para terminar seu cadastro.</Text>
    <Acao texto="Entrar depois de confirmar" onPress={() => navigation.navigate("Login", { oferecer: true })} />
  </>;

  return <>
    <Text style={styles.text}>Etapa 1 de 5</Text>
    <Text accessibilityRole="header" style={ui.titulo}>Sua conta</Text>
    <Summary errors={errors} message={message} onField={field => inputs.current[field]?.focus()} />
    <Field title="E-mail (obrigatório)" hint="Você usa este e-mail para entrar. Por exemplo, maria@exemplo.com."
      inputRef={ref => { inputs.current.email = ref; }} autoComplete="email" keyboardType="email-address"
      autoCapitalize="none" value={email} onChangeText={setEmail} error={errors.email} />
    <Field title="Senha (obrigatória)" hint="Use pelo menos 6 caracteres. Por exemplo, escolha palavras de que você se lembra."
      inputRef={ref => { inputs.current.password = ref; }} autoComplete="new-password"
      autoCapitalize="none" secureTextEntry={!visible} value={password} onChangeText={setPassword} error={errors.password} />
    <Secondary label={visible ? "Ocultar senha" : "Mostrar senha"} onPress={() => setVisible(!visible)} />
    <Acao texto={busy ? "Criando conta…" : "Continuar"} onPress={register} disabled={busy} />
    <Secondary label="Escolher outro tipo de conta" onPress={() => { if (dirty) confirmLeave(onExit); else onExit(); }} />
    <Secondary label="Já tenho conta" onPress={() => {
      const login = () => navigation.navigate("Login", { oferecer: true });
      if (dirty) confirmLeave(login); else login();
    }} />
  </>;
}

export default function WorkerProfileForm({ editing = false, onExit, onRegistered }: {
  editing?: boolean; onExit: () => void; onRegistered?: () => void;
}) {
  const [account, setAccount] = useState<Account | null | undefined>();
  const scroll = useRef<ScrollView>(null);
  const scrollToStart = useCallback(() => scroll.current?.scrollTo({ y: 0, animated: false }), []);
  const navigation = useNavigation<RootNavigation>();
  useEffect(() => {
    let active = true;
    supabase.auth.getSession()
      .then(({ data }) => { if (active) setAccount(data.session?.user ?? null); })
      .catch(() => { if (active) setAccount(null); });
    return () => { active = false; };
  }, []);

  return <KeyboardAvoidingView style={ui.tela} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView ref={scroll} contentContainerStyle={ui.conteudo} keyboardShouldPersistTaps="handled">
      {account === undefined ? <ActivityIndicator accessibilityLabel="Abrindo seu formulário" />
        : account ? <WorkerWizard key={account.id} account={account} editing={editing} onExit={onExit} onRegistered={onRegistered} scrollToStart={scrollToStart} />
        : editing ? <Acao texto="Entrar para editar seu perfil" onPress={() => navigation.navigate("Login")} />
        : <WorkerAccount onAccount={setAccount} onExit={onExit} />}
    </ScrollView>
  </KeyboardAvoidingView>;
}

function WorkerWizard({ account, editing, onExit, onRegistered, scrollToStart }: {
  account: Account; editing: boolean; onExit: () => void; onRegistered?: () => void; scrollToStart: () => void;
}) {
  const form = useWorkerDraft(account.id, editing);
  const sessionWarning = useWorkerSessionWarning(account.id);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [cep, setCep] = useState("");
  const [lookup, setLookup] = useState("");
  const [looking, setLooking] = useState(false);
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const inputs = useRef<Record<string, TextInput | null>>({});
  const groupHeadings = useRef<Record<string, ComponentRef<typeof Text> | null>>({});
  const pendingFocus = useRef<string | null>(null);
  const moveFocus = useCallback((field: string | null) => {
    const input = field ? inputs.current[field] : null;
    if (input) {
      input.focus();
      return;
    }
    const target = (field ? groupHeadings.current[field] : null) ?? heading.current;
    if (target) AccessibilityInfo.sendAccessibilityEvent(target, "focus");
  }, []);
  useExitWarning((form.dirty || photoBusy) && !done);

  const saveMessage = {
    idle: "", saving: "Salvando rascunho…", saved: "Rascunho salvo.",
    error: "Não foi possível salvar. Seus dados continuam nesta tela.",
    conflict: "Outra sessão alterou estes dados. Confira a versão salva antes de continuar.",
    expired: "Sua sessão precisa ser renovada.",
  }[form.syncState];

  useEffect(() => { announce(saveMessage); }, [saveMessage]);
  useEffect(() => {
    if (done && !editing) onRegistered?.();
  }, [done, editing, onRegistered]);
  useEffect(() => {
    if (!form.loaded) return;
    scrollToStart();
    const focus = requestAnimationFrame(() => {
      moveFocus(pendingFocus.current);
      pendingFocus.current = null;
    });
    return () => cancelAnimationFrame(focus);
  }, [done, form.loaded, form.step, moveFocus, scrollToStart]);

  function update<K extends keyof typeof form.values>(field: K, value: (typeof form.values)[K]) {
    form.setValues(current => ({ ...current, [field]: value }));
  }

  function focusField(field: string) {
    const target = stepForField(field);
    if (target !== form.step) {
      pendingFocus.current = field;
      form.setStep(target);
    } else moveFocus(field);
  }

  async function findArea() {
    setLooking(true);
    setLookup("");
    try {
      const area = await workerFetch<{ cidade: string; neighborhood: string | null }>(account.id, WORKER_DRAFT + "/area-lookup", {
        method: "POST", body: JSON.stringify({ cep }),
      });
      form.setValues(values => ({
        ...values, cidade: area.cidade,
        service_neighborhoods: area.neighborhood && !values.service_neighborhoods.includes(area.neighborhood)
          ? [...values.service_neighborhoods, area.neighborhood] : values.service_neighborhoods,
      }));
      const status = area.neighborhood ? "Bairro adicionado. Confira a seleção." : "Cidade encontrada. Escolha seu bairro, se quiser.";
      setLookup(status);
      announce(status);
    } catch (error) {
      const status = workerError(error);
      setLookup(status);
      announce(status);
    } finally {
      setLooking(false);
    }
  }

  async function submit() {
    if (busy || photoBusy) return;
    setMessage("");
    const invalid = checkWorkerStep(form.step, form.values, form.original);
    setErrors(invalid);
    if (Object.keys(invalid).length) return;
    if (form.step < 5) {
      if (form.dirty) void form.flush();
      form.setStep(form.step + 1);
      return;
    }
    setBusy(true);
    try {
      const version = await form.flush();
      if (version === null) return;
      await workerFetch(account.id, editing ? "/api/workers/me" : "/api/users/profile", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify({ ...form.payload, role: "trabalhador", draft_version: version, expected_revision: form.profileRevision }),
      });
      form.markSaved();
      setDone(true);
    } catch (error) {
      if (!editing && error instanceof ApiError && error.code === "profile_exists") {
        const profile = await workerFetch<{ role: string }>(account.id, "/api/users/me").catch(() => null);
        if (profile?.role === "trabalhador") {
          form.markSaved();
          setDone(true);
          return;
        }
      }
      setErrors(error instanceof ApiError ? error.fieldErrors ?? {} : {});
      setMessage(workerError(error));
    } finally {
      setBusy(false);
    }
  }

  function discard() {
    Alert.alert("Apagar o rascunho?", "Você pode recomeçar com os dados que já salvou.", [
      { text: "Voltar", style: "cancel" },
      { text: "Apagar rascunho", style: "destructive", onPress: () => {
        form.discard().then(() => { setErrors({}); setMessage(""); }).catch(error => setMessage(workerError(error)));
      } },
    ]);
  }

  if (form.loadError) return <>
    <Text accessibilityRole="alert" style={ui.erro}>{form.loadError}</Text>
    <Acao texto="Tentar abrir novamente" onPress={form.retryLoad} /><Secondary label="Voltar" onPress={onExit} />
  </>;
  if (!form.loaded) return <ActivityIndicator accessibilityLabel="Carregando seus dados" />;
  if (done) return <>
    <Text ref={heading} accessible accessibilityRole="header" style={ui.titulo}>Seu perfil foi salvo</Text>
    <Text accessibilityLiveRegion="polite" style={styles.text}>Suas informações já aparecem no seu perfil.</Text>
    <Acao texto="Voltar ao meu perfil" onPress={onExit} />
    {editing && <Secondary label="Editar de novo" onPress={() => { setDone(false); form.retryLoad(); }} />}
  </>;

  const fields = form.values;
  const photos = form.media.filter(photo => fields.media_ids.includes(photo.id));
  const stepNumber = editing ? form.step - 1 : form.step;
  const totalSteps = editing ? 4 : 5;

  return <>
    <Text importantForAccessibility="no" accessibilityElementsHidden style={styles.text}>
      Etapa {stepNumber} de {totalSteps}
    </Text>
    <Text ref={heading} accessible accessibilityRole="header" accessibilityLabel={"Etapa " + stepNumber + " de " + totalSteps + ". " + stepTitles[form.step]} style={ui.titulo}>{stepTitles[form.step]}</Text>
    <Summary errors={errors} message={message} onField={focusField} />
    {form.step === 2 && <>
      <Field title="Nome (obrigatório)" hint="Este nome aparece no seu perfil. Por exemplo, Maria da Silva."
        inputRef={ref => { inputs.current.nome = ref; }} autoComplete="name" maxLength={120}
        value={fields.nome} onChangeText={value => update("nome", value)} error={errors.nome} />
      <Field title="Telefone com DDD (obrigatório)" hint="É o telefone de contato da sua conta. Por exemplo, 11 91234-5678."
        inputRef={ref => { inputs.current.telefone = ref; }} keyboardType="phone-pad" autoComplete="tel" maxLength={40}
        value={fields.telefone} onChangeText={value => update("telefone", value)} error={errors.telefone}
        onBlur={() => {
          const formatted = formatPhone(fields.telefone);
          if (formatted && fields.telefone !== form.original.telefone) update("telefone", formatted);
        }} />
      {account.email && <Text style={styles.text}>Seu e-mail de acesso é {account.email}.</Text>}
    </>}
    {form.step === 3 && <>
      <Text ref={node => { groupHeadings.current.categorias = node; }} accessible accessibilityRole="header" style={ui.rotulo}>
        Que tipo de trabalho você faz? (obrigatório)
      </Text>
      <Text style={styles.text}>Marque uma ou mais opções. Por exemplo, faxina é um serviço doméstico.</Text>
      {IDS_CATEGORIAS.map(category => <Choice key={category} label={CATEGORIAS[category].nome}
        icon={category === "servicos_domesticos" ? "🧹" : "🛠"} selected={fields.categorias.includes(category)}
        onPress={() => update("categorias", fields.categorias.includes(category)
          ? fields.categorias.filter(item => item !== category) : [...fields.categorias, category])} />)}
      {errors.categorias && <Text style={ui.erro}>{errors.categorias}</Text>}
      <Text ref={node => { groupHeadings.current.cidade = node; }} accessible accessibilityRole="header" style={ui.rotulo}>
        Cidade onde trabalha (obrigatória)
      </Text>
      <Text style={styles.text}>Por exemplo, Morro Agudo. A cidade aparece no seu perfil.</Text>
      {[...new Set([PILOT_CITY, form.original.cidade])].map(city => (
        <Choice key={city} label={city} icon="📍" single selected={fields.cidade === city}
          onPress={() => {
            if (fields.cidade !== city) form.setValues(values => ({ ...values, cidade: city, service_neighborhoods: [] }));
          }} />
      ))}
      {fields.cidade === PILOT_CITY && <>
        <Text ref={node => { groupHeadings.current.service_neighborhoods = node; }} accessible accessibilityRole="header" style={ui.rotulo}>
          Em quais bairros você trabalha? (opcional)
        </Text>
        <Text style={styles.text}>Escolha a cidade toda ou marque bairros. Por exemplo, Centro.</Text>
        <Choice label="Toda a cidade" selected={fields.service_neighborhoods.length === 0}
          onPress={() => update("service_neighborhoods", [])} />
        {form.areas.map(area => <Choice key={area.id} label={area.name}
          selected={fields.service_neighborhoods.includes(area.id)}
          onPress={() => update("service_neighborhoods", fields.service_neighborhoods.includes(area.id)
            ? fields.service_neighborhoods.filter(id => id !== area.id) : [...fields.service_neighborhoods, area.id])} />)}
      </>}
      <Field title="Buscar por CEP (opcional)" hint="Por exemplo, 14640-000. A busca sugere uma cidade ou um bairro."
        keyboardType="number-pad" maxLength={12} value={cep} onChangeText={setCep} />
      {!looking && <Secondary label="Buscar CEP" onPress={findArea} />}
      {looking && <ActivityIndicator accessibilityLabel="Buscando CEP" />}
      {lookup && <Text accessibilityLiveRegion="polite" style={styles.text}>{lookup}</Text>}
      <Field title="Conte sobre seu trabalho (opcional)" hint="Aparece no perfil. Por exemplo, faço troca de torneiras e pequenos reparos."
        inputRef={ref => { inputs.current.bio = ref; }} maxLength={500} value={fields.bio}
        onChangeText={value => update("bio", value)} multiline error={errors.bio} />
    </>}
    {form.step === 4 && <WorkerPhotoFields accountId={account.id} media={photos} selectedIds={fields.media_ids} onBusy={setPhotoBusy}
      onAdd={photo => {
        form.setMedia(current => [...current.filter(item => item.id !== photo.id), photo]);
        const replace = photo.kind === "avatar" ? photos.find(item => item.kind === "avatar")?.id : undefined;
        update("media_ids", [...fields.media_ids.filter(id => id !== replace && id !== photo.id), photo.id]);
      }}
      onRemove={id => update("media_ids", fields.media_ids.filter(item => item !== id))}
      onUndo={id => update("media_ids", [...fields.media_ids, id])}
    />}
    {form.step === 5 && <>
      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.rotulo}>Vai aparecer no seu perfil</Text>
        <Text style={styles.text}>{fields.nome} · {fields.cidade}</Text>
        <Text style={styles.text}>{fields.categorias.map(category => CATEGORIAS[category].nome).join(", ")}</Text>
        <Text style={styles.text}>{form.areas.filter(area => fields.service_neighborhoods.includes(area.id)).map(area => area.name).join(", ") || "Toda a cidade"}</Text>
        {!!fields.bio && <Text style={styles.text}>{fields.bio}</Text>}
        {photos.map(photo => <View key={photo.id} style={styles.group}>
          {photo.url && <Image accessible accessibilityRole="image" accessibilityLabel={photo.description}
            source={{ uri: photo.url }} style={styles.preview} />}
          <Text style={styles.text}>{photo.description}</Text>
        </View>)}
        <Secondary label="Editar trabalho e área" onPress={() => form.setStep(3)} />
        <Secondary label="Editar fotos" onPress={() => form.setStep(4)} />
      </View>
      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.rotulo}>Fica na sua conta</Text>
        <Text style={styles.text}>{account.email}</Text><Text style={styles.text}>{fields.telefone}</Text>
        <Secondary label="Editar nome ou telefone" onPress={() => form.setStep(2)} />
      </View>
    </>}
    {saveMessage && <Text accessibilityLiveRegion="polite" style={styles.text}>{saveMessage}</Text>}
    {form.syncState === "error" && <Secondary label="Tentar salvar rascunho novamente" onPress={() => void form.flush()} />}
    {sessionWarning && form.syncState !== "expired" &&
      <Text accessibilityLiveRegion="polite" style={styles.text}>Sua sessão pode expirar em breve.</Text>}
    {(sessionWarning || form.syncState === "expired") && <Secondary label="Continuar conectado" onPress={() => {
      supabase.auth.refreshSession().then(({ error }) => {
        if (error) setMessage("Entre de novo com a mesma conta para retomar seu rascunho.");
        else void form.flush();
      }).catch(() => setMessage("Não foi possível renovar sua sessão. Tente de novo."));
    }} />}
    {form.syncState === "conflict" && <Secondary label="Abrir versão salva" onPress={() => {
      Alert.alert("Abrir a versão salva?", "Confira os dados antes de continuar.", [
        { text: "Voltar", style: "cancel" },
        { text: "Abrir para conferir", onPress: form.reviewSavedVersion },
      ]);
    }} />}
    <Acao texto={busy ? "Salvando perfil…" : form.step < 5 ? "Continuar" : editing ? "Salvar alterações" : "Criar meu perfil"}
      onPress={submit} disabled={busy || photoBusy || (form.step === 5 && form.syncState === "conflict")} />
    <Secondary label="Voltar" onPress={() => {
      if (busy || photoBusy) return;
      setErrors({}); setMessage("");
      if (form.step > 2) form.setStep(form.step - 1);
      else if (!editing && form.dirty) confirmLeave(onExit);
      else onExit();
    }} />
    {form.hasDraft && !busy && <Secondary label="Apagar rascunho" onPress={discard} />}
  </>;
}

const styles = StyleSheet.create({
  text: { fontSize: 16, color: "#1f2937" },
  group: { gap: 4 },
  field: { backgroundColor: "white", borderWidth: 2, borderColor: "#52525b", borderRadius: 10, padding: 10, minHeight: 48, fontSize: 16, color: "#1f2937" },
  focused: { borderColor: "#0f4c5c", backgroundColor: "#f0fbfd" },
  multiline: { minHeight: 96, textAlignVertical: "top" },
  secondary: { minHeight: 48, padding: 10, justifyContent: "center" },
  secondaryText: { fontSize: 16, color: "#0f4c5c", fontWeight: "600", textDecorationLine: "underline" },
  choice: { ...ui.card, borderColor: "#52525b" },
  warning: { padding: 12, borderRadius: 10, backgroundColor: "#fef2f2" },
  preview: { width: 88, height: 88, borderRadius: 8 },
});
