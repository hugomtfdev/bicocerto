const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs');
const { startSerialPolling } = load('async-requests');
const { withRequestDeadline, isRecoverableReadError } = load('network');
const { draftKey, readDraft, saveDraft, purgeOtherDrafts, clearDraftIfUnchanged } = load('session-drafts');
const { isRequestDraft, isProfileDraft, isServiceDraft } = load('form-drafts');

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
async function flush() { for (let i = 0; i < 20; i++) await Promise.resolve(); }
function networkHarness(online = true) {
  let listener;
  return {
    online: () => online,
    subscribe: fn => { listener = fn; return () => { listener = undefined; }; },
    change: value => { online = value; listener?.(); },
    get subscribed() { return Boolean(listener); },
  };
}
function storageHarness() {
  const items = new Map();
  return {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: key => items.delete(key),
    key: index => [...items.keys()][index] ?? null,
    get length() { return items.size; },
  };
}
function navigatorHarness(t, initial) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const navigator = { onLine: initial };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: navigator });
  t.after(() => { if (original) Object.defineProperty(globalThis, 'navigator', original); else delete globalThis.navigator; });
  return navigator;
}
function apiHarness() {
  return load('api', {
    './supabase': { assertSupabaseConfigured() {}, supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'teste' } }, error: null }) } } },
    './session-events': { notifyUnauthorized: () => {} },
  });
}

test('offline pausa GET, reconexão lê imediatamente e cleanup remove eventos/timers', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const network = networkHarness(false);
  let calls = 0, offline = 0;
  const stop = startSerialPolling(async () => ++calls, { onSuccess() {}, onError: error => { throw error; } }, 3000,
    { ...network, onOffline: () => offline++ });
  t.mock.timers.tick(30000); await flush();
  assert.equal(calls, 0); assert.equal(offline, 1);
  network.change(true); await flush();
  assert.equal(calls, 1);
  stop();
  assert.equal(network.subscribed, false);
  network.change(false); network.change(true);
  t.mock.timers.tick(30000); await flush();
  assert.equal(calls, 1);
});

test('backoff cresce até 30s e sucesso restaura intervalo de 3s', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let calls = 0, fail = true;
  const stop = startSerialPolling(async () => { calls++; if (fail) throw { status: 503 }; return []; },
    { onSuccess() {}, onError() {} }, 3000, { recoverable: isRecoverableReadError, maxDelay: 30000 });
  await flush();
  for (const delay of [3000, 6000, 12000, 24000, 30000, 30000]) {
    const before = calls;
    t.mock.timers.tick(delay - 1); await flush();
    assert.equal(calls, before);
    t.mock.timers.tick(1); await flush();
    assert.equal(calls, before + 1);
  }
  fail = false;
  t.mock.timers.tick(30000); await flush();
  const before = calls;
  t.mock.timers.tick(3000); await flush();
  assert.equal(calls, before + 1);
  stop();
});

test('403 não é repetido por timer ou reconexão; nova tentativa é explícita', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const network = networkHarness();
  let calls = 0;
  const stop = startSerialPolling(async () => { calls++; throw { status: 403 }; }, { onSuccess() {}, onError() {} },
    3000, { ...network, recoverable: isRecoverableReadError, maxDelay: 30000 });
  await flush();
  t.mock.timers.tick(90000); network.change(false); network.change(true); await flush();
  assert.equal(calls, 1);
  stop.retry(); await flush();
  assert.equal(calls, 2);
  stop();
});

test('reconexão durante GET cancelado não sobrepõe transporte que ignora abort', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const network = networkHarness(), reads = [], applied = [];
  const stop = startSerialPolling(signal => { const value = deferred(); reads.push({ ...value, signal }); return value.promise; },
    { onSuccess: data => applied.push(data), onError() {} }, 3000, network);
  network.change(false); network.change(true); await flush();
  assert.equal(reads.length, 1); assert.equal(reads[0].signal.aborted, true);
  reads[0].resolve('antiga'); await flush();
  t.mock.timers.tick(0); await flush();
  assert.equal(reads.length, 2);
  reads[1].resolve('atual'); await flush();
  assert.deepEqual(applied, ['atual']);
  stop();
});

test('prazo libera leitura travada e aborta o transporte', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let signal;
  const result = withRequestDeadline(value => { signal = value; return new Promise(() => {}); }, null, 15000);
  const rejected = assert.rejects(result, error => error.name === 'RequestTimeoutError');
  await flush(); t.mock.timers.tick(15000); await rejected;
  assert.equal(signal.aborted, true);
});

test('abort anterior não inicia operação e listener do pai é removido após sucesso', async () => {
  const parent = new AbortController(); parent.abort();
  await assert.rejects(withRequestDeadline(() => assert.fail('operação cancelada iniciou'), parent.signal), error => error.name === 'AbortError');
  const next = new AbortController(); let child;
  await withRequestDeadline(async signal => { child = signal; return 'ok'; }, next.signal);
  next.abort();
  assert.equal(child.aborted, false);
});

test('preenchimento offline sobrevive à recarga; reconectar não reenvia o pedido', async t => {
  const navigator = navigatorHarness(t, false), storage = storageHarness();
  const key = draftKey('contratante', 'pedido:worker');
  const fields = { servicoId: '', categoria: 'servicos_domesticos', subcategoria: 'faxina', descricao: 'Limpeza de quintal amanhã à tarde.' };
  saveDraft(storage, key, fields);
  const { apiFetch } = apiHarness(); let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => { calls++; return new Response(JSON.stringify({ id: 'pedido' })); });
  await assert.rejects(apiFetch('/api/service-requests', { method: 'POST', body: JSON.stringify(fields) }), error => error.name === 'NetworkError' && !error.uncertain);
  assert.equal(calls, 0);
  assert.deepEqual(readDraft(storage, key, isRequestDraft), fields);
  navigator.onLine = true; await flush();
  assert.equal(calls, 0);
  await apiFetch('/api/service-requests', { method: 'POST', body: JSON.stringify(fields) });
  assert.equal(calls, 1);
  assert.equal(clearDraftIfUnchanged(storage, key, fields, fields), true);
  assert.equal(readDraft(storage, key, isRequestDraft), undefined);
});

test('resposta perdida ou inválida de POST sinaliza resultado incerto sem replay', async t => {
  navigatorHarness(t, true);
  const { apiFetch } = apiHarness(); let calls = 0;
  const fetch = t.mock.method(globalThis, 'fetch', async () => { calls++; throw new TypeError('conexão interrompida'); });
  await assert.rejects(apiFetch('/api/service-requests', { method: 'POST' }), error => error.name === 'NetworkError' && error.uncertain);
  assert.equal(calls, 1);
  fetch.mock.mockImplementation(async () => { calls++; return new Response('corpo interrompido'); });
  await assert.rejects(apiFetch('/api/service-requests', { method: 'POST' }), error => error.name === 'NetworkError' && error.uncertain);
  assert.equal(calls, 2);
});

test('prazo aguardando sessão não envia escrita tardia quando Auth finalmente responde', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); navigatorHarness(t, true);
  const auth = deferred(); let calls = 0;
  const { apiFetch } = load('api', { './supabase': { assertSupabaseConfigured() {}, supabase: { auth: { getSession: () => auth.promise } } }, './session-events': { notifyUnauthorized() {} } });
  t.mock.method(globalThis, 'fetch', async () => { calls++; return new Response('{}'); });
  const rejected = assert.rejects(apiFetch('/api/service-requests', { method: 'POST' }), error => error.name === 'NetworkError' && !error.uncertain);
  await flush(); t.mock.timers.tick(15000); await rejected;
  auth.resolve({ data: { session: { access_token: 'tardio' } }, error: null });
  await flush(); assert.equal(calls, 0);
});

test('rascunhos têm contexto/usuário, expiração, versão e validação de conteúdo', () => {
  const storage = storageHarness();
  const a = draftKey('a', 'perfil'), b = draftKey('b', 'perfil');
  saveDraft(storage, a, { bio: 'rascunho A', categorias: ['servicos_domesticos'] }, 100);
  saveDraft(storage, b, { bio: 'rascunho B', categorias: ['manutencao_residencial'] }, 100);
  assert.equal(readDraft(storage, a, isProfileDraft, 101).bio, 'rascunho A');
  assert.equal(readDraft(storage, b, isProfileDraft, 101).bio, 'rascunho B');
  assert.equal(readDraft(storage, a, isProfileDraft, 100 + 86400001), undefined);
  assert.equal(readDraft(storage, a, isProfileDraft, 99), undefined);
  storage.setItem(a, '{inválido'); assert.equal(readDraft(storage, a, isProfileDraft), undefined);
  storage.setItem(a, JSON.stringify({ version: 2, savedAt: 100, value: {} }));
  assert.equal(readDraft(storage, a, isProfileDraft, 101), undefined);
  assert.equal(isServiceDraft({ categoria: 'inválida', titulo: 'Teste', descricao: '', subcategoria: '' }), false);
});

test('confirmação não apaga edição posterior e troca/logout preservam chaves externas', () => {
  const storage = storageHarness(), key = draftKey('a', 'chat:1');
  saveDraft(storage, key, 'novo texto');
  assert.equal(clearDraftIfUnchanged(storage, key, 'novo texto', 'enviado'), false);
  assert.equal(readDraft(storage, key, value => typeof value === 'string'), 'novo texto');
  storage.setItem('preferencia-externa', 'manter');
  saveDraft(storage, draftKey('b', 'pedido:1'), {});
  purgeOtherDrafts(storage, 'b');
  assert.equal(storage.getItem(key), null);
  assert.notEqual(storage.getItem(draftKey('b', 'pedido:1')), null);
  purgeOtherDrafts(storage);
  assert.equal(storage.length, 1);
  assert.equal(storage.getItem('preferencia-externa'), 'manter');
});

test('storage bloqueado/cota não transforma digitação em exceção', () => {
  const blocked = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('cota'); }, removeItem() { throw new Error('bloqueado'); } };
  assert.equal(readDraft(blocked, 'key', isProfileDraft), undefined);
  assert.equal(saveDraft(blocked, 'key', {}), false);
  assert.equal(clearDraftIfUnchanged(blocked, 'key', 'enviado', 'enviado'), true);
});

test('feedback de formulário expõe alerta focalizável e estado do rascunho no HTML', () => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const FormError = load('../components/form-error.tsx').default;
  const DraftStatus = load('../components/draft-status.tsx').default;
  const error = renderToStaticMarkup(React.createElement(FormError, { id: 'erro', message: 'Revise os dados.' }));
  assert.match(error, /role="alert"/); assert.match(error, /tabindex="-1"/); assert.match(error, /id="erro"/);
  assert.equal(renderToStaticMarkup(React.createElement(FormError, { id: 'erro', message: null })), '');
  assert.match(renderToStaticMarkup(React.createElement(DraftStatus, { id: 'draft', saved: true, available: true })), /24 horas/);
  assert.match(renderToStaticMarkup(React.createElement(DraftStatus, { id: 'draft', saved: false, available: false })), /Mantenha a tela aberta/);
});
