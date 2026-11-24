const { test } = require('node:test');
const assert = require('node:assert/strict');

// Substitui somente o acesso ao banco; executa o controller compilado real.
const configPath = require.resolve('../dist/config/supabase');
let existing, current, changed;
const client = { from() {
  let update, filters = [];
  const query = {
    select() { return query; },
    eq(key, value) { filters.push([key, value]); return query; },
    update(value) { update = value; return query; },
    async maybeSingle() {
      if (!update) return { data: existing, error: null };
      if (!filters.every(([key, value]) => current[key] === value)) return { data: null, error: null };
      changed = { ...current, ...update };
      return { data: changed, error: null };
    },
  };
  return query;
} };
require.cache[configPath] = { id: configPath, filename: configPath, loaded: true, exports: { supabase: client } };
const { updateServiceRequestStatus } = require('../dist/controllers/service-requests.controller');

async function attempt(user, status, initial = 'pendente', concurrentStatus) {
  existing = { id: 'pedido', trabalhador_id: 'worker', contratante_id: 'contractor', status: initial };
  current = { ...existing, status: concurrentStatus ?? initial }; changed = null;
  let body, error;
  await updateServiceRequestStatus({ user: { id: user }, params: { id: 'pedido' }, body: { status } },
    { json(value) { body = value; } }, err => { error = err; });
  return { body, error, changed };
}

test('atendimento completo respeita cada etapa', async () => {
  for (const [before, after] of [['pendente', 'aceito'], ['aceito', 'em_andamento'], ['em_andamento', 'concluido']]) {
    const result = await attempt('worker', after, before);
    assert.equal(result.error, undefined); assert.equal(result.body.status, after);
  }
});
test('terceiro e contratante não podem assumir ações do trabalhador', async () => {
  for (const user of ['outsider', 'contractor']) assert.equal((await attempt(user, 'aceito')).error.status, 403);
});
test('não permite pular etapas ou reabrir pedido concluído', async () => {
  for (const [before, after] of [['pendente', 'concluido'], ['concluido', 'em_andamento']]) {
    const result = await attempt('worker', after, before);
    assert.equal(result.error.status, 409); assert.equal(result.changed, null);
  }
});
test('recusa e cancelamento respeitam autor e estado', async () => {
  assert.equal((await attempt('worker', 'recusado')).body.status, 'recusado');
  assert.equal((await attempt('contractor', 'cancelado', 'aceito')).body.status, 'cancelado');
  assert.equal((await attempt('worker', 'cancelado')).error.status, 403);
  assert.equal((await attempt('contractor', 'cancelado', 'em_andamento')).error.status, 409);
});
test('cancelamento concorrente não é sobrescrito pelo aceite atrasado', async () => {
  const result = await attempt('worker', 'aceito', 'pendente', 'cancelado');
  assert.equal(result.error.status, 409); assert.equal(result.changed, null);
});
