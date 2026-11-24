const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { summarize, extractAssets, assetPath } = require('../scripts/measure-production.cjs');

test('medição calcula mediana/p95 por nearest-rank sem alterar as amostras', () => {
  const values = Array.from({ length: 20 }, (_, i) => 20 - i);
  const result = summarize(values);
  assert.deepEqual(result, { samples: 20, minMs: 1, medianMs: 10.5, p95Ms: 19, maxMs: 20 });
  assert.equal(values[0], 20);
  assert.equal(summarize([9, 1, 3]).medianMs, 3);
});

test('medição rejeita conjunto vazio ou inválido em vez de publicar latência falsa', () => {
  for (const values of [[], [NaN], [Infinity], [-1]]) assert.throws(() => summarize(values));
});

test('inventário de HTML separa legado/modernos, deduplica e decodifica query', () => {
  const html = '<script src="/_next/static/a.js?a=1&amp;b=2"></script>' +
    '<script async src="/_next/static/a.js?a=1&amp;b=2"></script>' +
    '<script noModule="" src="/_next/static/legacy.js"></script>' +
    '<link rel="stylesheet" href="/_next/static/style.css"/>' +
    '<link rel="preload" href="/_next/static/style.css"/>';
  assert.deepEqual(extractAssets(html), {
    modernJs: ['/_next/static/a.js?a=1&b=2'], legacyJs: ['/_next/static/legacy.js'], css: ['/_next/static/style.css'],
  });
});

test('inventário acessa somente arquivos estáticos do próprio build local', () => {
  const base = 'http://127.0.0.1:3210';
  assert.equal(assetPath('/_next/static/chunks/app.js', base), path.resolve(__dirname, '../.next/static/chunks/app.js'));
  for (const reference of ['https://externo.invalid/_next/static/a.js', '/api/users/me', '/_next/static/%2e%2e%2f%2e%2e%2fpackage.json']) {
    assert.throws(() => assetPath(reference, base));
  }
});
