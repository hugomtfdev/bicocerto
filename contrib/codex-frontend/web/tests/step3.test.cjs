const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs');
const { watchSession } = load('session-state');
const { createKeyedMutations } = load('keyed-mutations');
const { mergeItem } = load('collection-updates');

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
async function flush() { for (let i = 0; i < 10; i++) await Promise.resolve(); }
const session = (id, token = id) => ({ user: { id }, access_token: token });
const statusOf = error => error?.status;
function authHarness() {
  const initial = deferred();
  let listener, unsubscribed = false;
  return {
    initial,
    auth: {
      getSession: () => initial.promise,
      onAuthStateChange: callback => {
        listener = callback;
        return { data: { subscription: { unsubscribe: () => { unsubscribed = true; } } } };
      },
    },
    emit: (event, value) => listener(event, value),
    get unsubscribed() { return unsubscribed; },
  };
}

test('logout vence snapshot inicial atrasado: perfil não é consultado', async () => {
  const harness = authHarness(), states = [];
  const observer = watchSession(harness.auth, () => assert.fail('não carregar perfil antigo'), state => states.push(state), statusOf);
  harness.emit('SIGNED_OUT', null);
  harness.initial.resolve({ data: { session: session('anterior') }, error: null });
  await flush();
  assert.deepEqual(states, [{ status: 'anonymous' }]);
  observer.stop();
  assert.equal(harness.unsubscribed, true);
});

test('troca de conta descarta perfil antigo e cleanup impede publicações', async () => {
  const harness = authHarness(), states = [], reads = [];
  const observer = watchSession(harness.auth, signal => {
    const pending = deferred(); reads.push({ ...pending, signal }); return pending.promise;
  }, state => states.push(state), statusOf);
  harness.emit('SIGNED_IN', session('a'));
  await flush();
  harness.emit('SIGNED_IN', session('b'));
  await flush();
  assert.equal(reads[0].signal.aborted, true);
  reads[1].resolve({ role: 'trabalhador' });
  await flush();
  reads[0].resolve({ role: 'contratante' });
  await flush();
  assert.deepEqual(states.at(-1), { status: 'ready', userId: 'b', role: 'trabalhador' });
  harness.emit('SIGNED_IN', session('c'));
  await flush();
  const count = states.length;
  observer.stop();
  reads[2].resolve({ role: 'contratante' });
  await flush();
  assert.equal(states.length, count);
});

test('renovação mantém o estado da pessoa e 401 do token anterior é ignorado', async () => {
  const harness = authHarness(), states = [];
  let reads = 0;
  const observer = watchSession(harness.auth, async () => { reads++; return { role: 'contratante' }; }, state => states.push(state), statusOf);
  harness.emit('SIGNED_IN', session('a', 'token-1'));
  await flush();
  const ready = states.at(-1), count = states.length;
  harness.emit('TOKEN_REFRESHED', session('a', 'token-2'));
  observer.rejectToken('token-1');
  await flush();
  assert.equal(reads, 1);
  assert.equal(states.length, count);
  assert.equal(states.at(-1), ready);
  observer.rejectToken('token-2');
  assert.equal(states.at(-1).status, 'anonymous');
  observer.stop();
});

test('perfil 404, 503 e sessão com falha têm destinos distintos', async () => {
  for (const [status, expected] of [[404, 'incomplete'], [503, 'error'], [401, 'anonymous']]) {
    const harness = authHarness(), states = [];
    const observer = watchSession(harness.auth, async () => { throw { status }; }, state => states.push(state), statusOf);
    harness.initial.resolve({ data: { session: session('a') }, error: null });
    await flush();
    assert.equal(states.at(-1).status, expected);
    observer.stop();
  }
  const harness = authHarness(), states = [];
  const observer = watchSession(harness.auth, () => assert.fail('não consultar perfil sem sessão válida'), state => states.push(state), statusOf);
  harness.initial.reject(new Error('offline'));
  await flush();
  assert.equal(states.at(-1).status, 'error');
  observer.stop();
});

test('evento Auth síncrono também vence snapshot inicial', async () => {
  const states = [], initial = deferred();
  const observer = watchSession({
    getSession: () => initial.promise,
    onAuthStateChange: callback => {
      callback('SIGNED_IN', session('nova'));
      return { data: { subscription: { unsubscribe() {} } } };
    },
  }, async () => ({ role: 'trabalhador' }), state => states.push(state), statusOf);
  initial.resolve({ data: { session: null }, error: null });
  await flush();
  assert.equal(states.at(-1).userId, 'nova');
  observer.stop();
});

test('duas ações em pedidos distintos terminam invertidas sem perder dados ou travas', async () => {
  const busy = [];
  const mutations = createKeyedMutations(keys => busy.push(keys));
  const first = deferred(), second = deferred();
  let items = [
    { id: 'a', status: 'pendente', contratante: { nome: 'Ana' } },
    { id: 'b', status: 'pendente', contratante: { nome: 'Bia' } },
  ];
  const handlers = { onSuccess: patch => { items = mergeItem(items, patch); }, onError: error => { throw error; } };
  const a = mutations.run('a', () => first.promise, handlers);
  const b = mutations.run('b', () => second.promise, handlers);
  assert.deepEqual(busy.at(-1), ['a', 'b']);
  assert.equal(await mutations.run('a', () => assert.fail('duplicou ação'), handlers), false);
  second.resolve({ id: 'b', status: 'aceito' });
  await b;
  assert.deepEqual(busy.at(-1), ['a']);
  first.resolve({ id: 'a', status: 'recusado' });
  await a;
  assert.deepEqual(items.map(item => item.status), ['recusado', 'aceito']);
  assert.equal(items[0].contratante.nome, 'Ana');
  assert.equal(items[1].contratante.nome, 'Bia');
  assert.deepEqual(busy.at(-1), []);
});

test('falha libera somente sua trava e cleanup invalida callbacks de escrita', async () => {
  const mutations = createKeyedMutations(() => {});
  const first = deferred(), second = deferred();
  const errors = [];
  const a = mutations.run('a', () => first.promise, { onSuccess: () => assert.fail('não confirmar falha'), onError: error => errors.push(error.message) });
  const b = mutations.run('b', () => second.promise, { onSuccess: () => assert.fail('escrita desmontada'), onError: () => assert.fail('erro desmontado') });
  first.reject(new Error('falha de avaliação'));
  await a;
  assert.equal(mutations.isBusy('a'), false);
  assert.equal(mutations.isBusy('b'), true);
  assert.deepEqual(errors, ['falha de avaliação']);
  mutations.cancelAll();
  second.resolve({ id: 'b' });
  await b;
  assert.equal(mutations.hasPending(), false);
});

test('remoções distintas e criação de serviço preservam alterações já confirmadas', async () => {
  const mutations = createKeyedMutations(() => {});
  const pending = [deferred(), deferred(), deferred()];
  let services = [{ id: 'a' }, { id: 'b' }];
  const unexpected = error => { throw error; };
  const actions = [
    mutations.run('servico:a', () => pending[0].promise, { onSuccess: () => { services = services.filter(s => s.id !== 'a'); }, onError: unexpected }),
    mutations.run('servico:b', () => pending[1].promise, { onSuccess: () => { services = services.filter(s => s.id !== 'b'); }, onError: unexpected }),
    mutations.run('novo-servico', () => pending[2].promise, { onSuccess: created => { services = [created, ...services]; }, onError: unexpected }),
  ];
  pending[1].resolve(); await actions[1];
  pending[2].resolve({ id: 'c' }); await actions[2];
  pending[0].resolve(); await actions[0];
  assert.deepEqual(services, [{ id: 'c' }]);
});

test('apiFetch interrompe falha de sessão/abort antes da rede e não repete POST após 401', async t => {
  let authResult = { data: { session: null }, error: null }, notified;
  const { apiFetch, ApiError } = load('api', {
    './supabase': { assertSupabaseConfigured() {}, supabase: { auth: { getSession: async () => authResult } } },
    './session-events': { notifyUnauthorized: token => { notified = token; } },
  });
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => { calls++; return new Response('indisponível', { status: 401 }); });
  await assert.rejects(apiFetch('/api/users/me'), error => error instanceof ApiError && error.status === 401);
  assert.equal(calls, 0);
  const sessionError = new Error('falha ao ler sessão');
  authResult = { data: { session: null }, error: sessionError };
  await assert.rejects(apiFetch('/api/users/me'), error => error === sessionError);
  assert.equal(calls, 0);
  authResult = { data: { session: session('a', 'rejeitado') }, error: null };
  const controller = new AbortController(); controller.abort();
  await assert.rejects(apiFetch('/api/users/me', { signal: controller.signal }), error => error.name === 'AbortError');
  assert.equal(calls, 0);
  await assert.rejects(apiFetch('/api/service-requests', { method: 'POST', body: '{}' }), error => error.status === 401);
  assert.equal(calls, 1);
  assert.equal(notified, 'rejeitado');
});

test('perfil incompleto pode ser reconsultado após conclusão e Auth não chama API dentro do callback', async () => {
  const harness = authHarness(), states = [];
  let insideCallback = false, complete = false, calls = 0;
  const observer = watchSession(harness.auth, async () => {
    assert.equal(insideCallback, false);
    calls++;
    if (!complete) throw { status: 404 };
    return { role: 'contratante' };
  }, state => states.push(state), statusOf);
  insideCallback = true;
  harness.emit('SIGNED_IN', session('a'));
  insideCallback = false;
  await flush();
  assert.equal(states.at(-1).status, 'incomplete');
  complete = true;
  harness.emit('SIGNED_IN', session('a'));
  await flush();
  assert.equal(states.at(-1).status, 'ready');
  assert.equal(calls, 2);
  observer.stop();
});
