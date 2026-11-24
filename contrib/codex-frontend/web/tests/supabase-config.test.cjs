const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-typescript.cjs');
const { configurationError, assertConfiguration, configuredFetch, authErrorMessage } = load('supabase-config');

test('configuração ausente ou de exemplo não pode liberar autenticação', () => {
  for (const [url, key] of [[undefined, undefined], ['', ''], ['https://placeholder.supabase.co', 'placeholder-anon-key'], ['https://your-project.supabase.co', 'your-anon-key']]) {
    const error = configurationError(url, key);
    assert.match(error, /web\/.env.local/);
    assert.throws(() => assertConfiguration(error));
  }
});
test('URL inválida/secret são rejeitadas e chave pública configurada é aceita sem expor valores', () => {
  assert.match(configurationError('não é URL', 'publica'), /URL/);
  assert.match(configurationError('ftp://test.invalid', 'publica'), /https/);
  assert.match(configurationError('https://projeto.supabase.co', 'sb_secret_nao_usar'), /somente ao backend/);
  assert.equal(configurationError(' https://projeto.supabase.co ', ' sb_publishable_exemplo_teste '), null);
});
test('fallback de build não realiza fetch; transporte válido mantém argumentos', async () => {
  let calls = 0;
  const transport = async (url) => { calls++; assert.equal(url, 'https://projeto.supabase.co/auth/v1/health'); return new Response('{}'); };
  await assert.rejects(configuredFetch(configurationError(), transport)('https://placeholder.supabase.co/auth/v1/signup'));
  assert.equal(calls, 0);
  await configuredFetch(null, transport)('https://projeto.supabase.co/auth/v1/health');
  assert.equal(calls, 1);
});
test('API bloqueia erro de configuração antes mesmo de obter sessão', async () => {
  const error = configurationError();
  const { apiFetch } = load('api', { './supabase': {
    assertSupabaseConfigured: () => assertConfiguration(error),
    supabase: { auth: { getSession() { assert.fail('Não deveria consultar sessão com configuração inválida'); } } },
  } });
  await assert.rejects(apiFetch('/api/users/profile', { method: 'POST' }), /web\/.env.local/);
});
test('falha de transporte tem orientação e erro específico do Auth é preservado', () => {
  const network = new Error('Failed to fetch'); network.name = 'AuthRetryableFetchError';
  assert.match(authErrorMessage(network, 'fallback'), /conectar ao Supabase/);
  assert.equal(authErrorMessage(new Error('E-mail já cadastrado'), 'fallback'), 'E-mail já cadastrado');
});
