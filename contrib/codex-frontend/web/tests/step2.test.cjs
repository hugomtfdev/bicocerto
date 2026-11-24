const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs');
const { createLatestRequest, startSerialPolling } = load('async-requests');
const { mergeMessages, readCursor } = load('chat-messages');

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
async function flush() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
}

test('filtros respondem na ordem inversa: somente o último resultado é aplicado', async () => {
  const request = createLatestRequest();
  const first = deferred();
  const second = deferred();
  let firstSignal;
  let data, error, settled = 0;
  const handlers = {
    onSuccess: value => { data = value; },
    onError: value => { error = value; },
    onSettled: () => { settled++; },
  };
  const a = request.run(signal => { firstSignal = signal; return first.promise; }, handlers);
  const b = request.run(() => second.promise, handlers);
  assert.equal(firstSignal.aborted, true);
  second.resolve(['domésticos']);
  await b;
  first.resolve(['manutenção']); // Transporte que ignora cancelamento.
  await a;
  assert.deepEqual(data, ['domésticos']);
  assert.equal(error, undefined);
  assert.equal(settled, 1);
});

test('erro e finally de consulta antiga não encerram o carregamento atual', async () => {
  const request = createLatestRequest();
  const first = deferred(), second = deferred();
  let loading = true, error;
  const handlers = {
    onSuccess: () => {},
    onError: value => { error = value; },
    onSettled: () => { loading = false; },
  };
  const a = request.run(() => first.promise, handlers);
  const b = request.run(() => second.promise, handlers);
  first.reject(new Error('filtro antigo indisponível'));
  await a;
  assert.equal(loading, true);
  assert.equal(error, undefined);
  second.resolve([]);
  await b;
  assert.equal(loading, false);
});

test('desmontagem invalida sucesso, erro e finally inclusive de um envio', async () => {
  for (const fail of [false, true]) {
    const request = createLatestRequest();
    const pending = deferred();
    let signal;
    const unexpected = () => assert.fail('resposta cancelada não deve alterar estado ou navegar');
    const done = request.run(value => { signal = value; return pending.promise; }, {
      onSuccess: unexpected, onError: unexpected, onSettled: unexpected,
    });
    request.cancel();
    assert.equal(signal.aborted, true);
    if (fail) pending.reject(new Error('envio atrasado')); else pending.resolve({ id: 'conversa-anterior' });
    await done;
  }
});

test('polling serializa a carga inicial, retoma após erro e para no cleanup', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const reads = [], results = [], errors = [];
  const stop = startSerialPolling(signal => {
    const pending = deferred();
    reads.push({ ...pending, signal });
    return pending.promise;
  }, {
    onSuccess: value => results.push(value),
    onError: error => errors.push(error.message),
  });
  assert.equal(reads.length, 1);
  t.mock.timers.tick(9000); // Carga inicial lenta: nenhum GET adicional.
  await flush();
  assert.equal(reads.length, 1);
  reads[0].resolve(['inicial']);
  await flush();
  t.mock.timers.tick(2999);
  assert.equal(reads.length, 1);
  t.mock.timers.tick(1);
  assert.equal(reads.length, 2);
  reads[1].reject(new Error('offline'));
  await flush();
  t.mock.timers.tick(3000);
  assert.equal(reads.length, 3);
  stop();
  assert.equal(reads[2].signal.aborted, true);
  reads[2].resolve(['resposta antiga']);
  await flush();
  t.mock.timers.tick(30000);
  assert.equal(reads.length, 3);
  assert.deepEqual(results, [['inicial']]);
  assert.deepEqual(errors, ['offline']);
});

test('cleanup também remove um próximo polling já agendado', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let count = 0;
  const stop = startSerialPolling(async () => ++count, {
    onSuccess: () => {}, onError: error => { throw error; },
  });
  await flush();
  stop();
  t.mock.timers.tick(30000);
  await flush();
  assert.equal(count, 1);
});

test('timestamp normaliza fuso e preserva microssegundos com precisões diferentes', () => {
  const message = (id, criado_em) => ({ id, criado_em });
  const zero = message('zero', '2026-11-15T10:00:00Z');
  const micro = message('micro', '2026-11-15T10:00:00.000001+00:00');
  const later = message('later', '2026-11-15T07:00:00.000002-03:00');
  const batch = mergeMessages([], [later, zero, micro]);
  assert.deepEqual(batch.map(m => m.id), ['zero', 'micro', 'later']);
  assert.equal(readCursor(zero.criado_em, batch), later.criado_em);
  assert.equal(mergeMessages(batch, [zero, micro]), batch);
});

test('apiFetch encaminha AbortSignal e preserva o status HTTP', async t => {
  const { apiFetch, ApiError } = load('api', {
    './session-events': { notifyUnauthorized: () => {} },
    './supabase': { assertSupabaseConfigured() {}, supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'teste' } } }) } } },
  });
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.signal instanceof AbortSignal, true);
    assert.equal(options.signal.aborted, false);
    assert.equal(options.headers.get('Authorization'), 'Bearer teste');
    return new Response(JSON.stringify({ error: 'perfil ausente' }), { status: 404 });
  });
  await assert.rejects(apiFetch('/api/users/me', { signal: controller.signal }),
    error => error instanceof ApiError && error.status === 404);
});
