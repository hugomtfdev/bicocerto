const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = require('./load-typescript.cjs');
const { completeProfile } = load('registration');
const { mergeMessages, readCursor } = load('chat-messages');
const statusOf = e => e.status;
test('falha de perfil após Auth permite repetir apenas a conclusão', async () => {
  let stored, creates = 0;
  const read = async () => { if (!stored) throw { status: 404 }; return stored; };
  const create = async () => { if (++creates === 1) throw { status: 503 }; return stored = { role: 'trabalhador' }; };
  await assert.rejects(completeProfile(read, create, statusOf));
  assert.equal((await completeProfile(read, create, statusOf)).role, 'trabalhador');
  await completeProfile(read, create, statusOf);
  assert.equal(creates, 2);
});
test('503 ao consultar não autoriza criar e 409 recupera perfil existente', async () => {
  await assert.rejects(completeProfile(async () => { throw { status: 503 }; }, async () => assert.fail('não criar'), statusOf));
  let reads = 0;
  const profile = { role: 'contratante' };
  assert.equal(await completeProfile(async () => { if (++reads === 1) throw { status: 404 }; return profile; }, async () => { throw { status: 409 }; }, statusOf), profile);
});
const message = (id, criado_em) => ({ id, criado_em, texto: id, autor_id: 'autor', solicitacao_id: 'pedido' });
test('POST posterior não pula mensagem intermediária ainda não lida', () => {
  const first = message('a', '2026-11-15T10:00:00.000001Z');
  const middle = message('b', '2026-11-15T10:00:00.000002Z');
  const sent = message('c', '2026-11-15T10:00:00.000003Z');
  let cursor = readCursor(null, [first]);
  let displayed = mergeMessages([first], [sent]);
  assert.equal(cursor, first.criado_em);
  displayed = mergeMessages(displayed, [first, middle, sent]);
  cursor = readCursor(cursor, [first, middle, sent]);
  assert.deepEqual(displayed.map(m => m.id), ['a', 'b', 'c']);
  assert.equal(cursor, sent.criado_em);
  assert.equal(readCursor(cursor, [first]), cursor);
});
test('fronteira inclusiva mantém mensagens simultâneas sem duplicação', () => {
  const a = message('a', '2026-11-15T10:00:00Z');
  const b = message('b', a.criado_em);
  assert.deepEqual(mergeMessages([a], [b, a]).map(m => m.id), ['a', 'b']);
  const backend = fs.readFileSync(path.join(__dirname, '../../backend/src/controllers/messages.controller.ts'), 'utf8');
  assert.match(backend, /consulta\.gte\("criado_em", depoisDe\)/);
});
