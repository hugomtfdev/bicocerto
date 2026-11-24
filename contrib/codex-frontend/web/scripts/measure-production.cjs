/* Medição local reproduzível: build real, next start em loopback e GETs sem sessão.
 * Não mede Core Web Vitals, banco, auth real, carga concorrente ou rede móvel.
 * Nenhuma escrita HTTP é enviada. O servidor criado aqui é encerrado no finally.
 */
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { performance } = require('node:perf_hooks');

const webDir = path.resolve(__dirname, '..');
const nextCli = path.join(webDir, 'node_modules/next/dist/bin/next');
const ROUTES = [
  { path: '/', kind: 'public', expected: [200] },
  { path: '/login', kind: 'public-auth-form', expected: [200] },
  { path: '/cadastro', kind: 'public-auth-form', expected: [200] },
  ...['/trabalhadores', '/painel', '/minhas-solicitacoes', '/meu-perfil',
    '/pedidos/medicao', '/trabalhadores/medicao', '/trabalhadores/medicao/pedido']
    .map(route => ({ path: route, kind: 'protected-shell-without-session', expected: [200] })),
  { path: '/solicitar', kind: 'redirect', expected: [307, 308] },
  { path: '/rota-inexistente-medicao', kind: 'not-found', expected: [404] },
];

function summarize(values) {
  if (!values.length || values.some(value => !Number.isFinite(value) || value < 0)) throw new Error('Amostras inválidas.');
  const sorted = [...values].sort((a, b) => a - b);
  const round = value => Math.round(value * 1000) / 1000;
  const rank = percentile => sorted[Math.max(0, Math.ceil(percentile * sorted.length) - 1)];
  const middle = Math.floor(sorted.length / 2);
  return { samples: sorted.length, minMs: round(sorted[0]),
    medianMs: round(sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2),
    p95Ms: round(rank(0.95)), maxMs: round(sorted.at(-1)) };
}
function extractAssets(html) {
  const modernJs = new Set(), legacyJs = new Set(), css = new Set();
  for (const tag of html.matchAll(/<script\b[^>]*>/gi)) {
    const src = tag[0].match(/\bsrc="([^"]+)"/i)?.[1];
    if (src) (/\bnomodule\b/i.test(tag[0]) ? legacyJs : modernJs).add(src.replaceAll('&amp;', '&'));
  }
  for (const tag of html.matchAll(/<link\b[^>]*>/gi)) {
    if (!/\brel="stylesheet"/i.test(tag[0])) continue;
    const href = tag[0].match(/\bhref="([^"]+)"/i)?.[1];
    if (href) css.add(href.replaceAll('&amp;', '&'));
  }
  return { modernJs: [...modernJs], legacyJs: [...legacyJs], css: [...css] };
}
function assetPath(reference, baseUrl) {
  const url = new URL(reference, baseUrl);
  if (url.origin !== new URL(baseUrl).origin || !url.pathname.startsWith('/_next/static/')) {
    throw new Error('Asset fora do build local: ' + url.pathname);
  }
  const root = path.join(webDir, '.next/static');
  const resolved = path.resolve(root, decodeURIComponent(url.pathname.slice('/_next/static/'.length)));
  if (!resolved.startsWith(root + path.sep)) throw new Error('Caminho de asset inválido.');
  return resolved;
}
function get(url) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const request = http.get(url, { agent: false, headers: { 'Accept-Encoding': 'identity', 'User-Agent': 'BicoCerto-local-production-measurement' } }, response => {
      const ttfbMs = performance.now() - start;
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers,
        body: Buffer.concat(chunks), ttfbMs, totalMs: performance.now() - start }));
    });
    request.on('error', reject);
    request.setTimeout(10000, () => request.destroy(new Error('Timeout de medição HTTP.')));
  });
}
async function listFiles(directory) {
  const result = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await listFiles(filename)); else result.push(filename);
  }
  return result;
}
async function fingerprint() {
  const inputs = [...await listFiles(path.join(webDir, 'src')),
    ...['next.config.ts', 'postcss.config.mjs', 'tsconfig.json', 'package.json', 'package-lock.json'].map(name => path.join(webDir, name))];
  const hash = createHash('sha256');
  for (const filename of inputs.sort()) {
    hash.update(path.relative(webDir, filename).replaceAll(path.sep, '/'));
    hash.update('\0'); hash.update(await fs.readFile(filename)); hash.update('\0');
  }
  return hash.digest('hex');
}
function launch(args) {
  const start = performance.now();
  const child = spawn(process.execPath, [nextCli, ...args], { cwd: webDir, windowsHide: true,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  const record = { command: ['next', ...args].join(' '), stdout: '', stderr: '', exitCode: null };
  child.stdout.on('data', chunk => { record.stdout += chunk; });
  child.stderr.on('data', chunk => { record.stderr += chunk; });
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', code => { record.exitCode = code; record.wallMs = Math.round(performance.now() - start); resolve(record); });
  });
  return { child, record, done };
}
async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => { probe.once('error', reject); probe.listen(0, '127.0.0.1', resolve); });
  const port = probe.address().port;
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  return port;
}
async function waitUntilReady(baseUrl, process) {
  const start = performance.now();
  while (performance.now() - start < 30000) {
    if (process.record.exitCode !== null) throw new Error('Servidor não iniciou: ' + process.record.stderr);
    try { if ((await get(baseUrl)).status === 200) return Math.round(performance.now() - start); } catch { /* Aguarda socket de produção. */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Servidor de produção não ficou pronto em 30s.');
}
async function measure(baseUrl, samples = 20) {
  const cache = new Map();
  async function assets(references) {
    return Promise.all(references.map(async reference => {
      if (!cache.has(reference)) cache.set(reference, (async () => {
        const body = await fs.readFile(assetPath(reference, baseUrl));
        return { url: reference, bytes: body.length, gzipEstimateBytes: gzipSync(body, { level: 9 }).length };
      })());
      return cache.get(reference);
    }));
  }
  const routes = [];
  for (const route of ROUTES) {
    const url = new URL(route.path, baseUrl);
    // Dois aquecimentos por rota; não são apresentados como amostras frias.
    for (let warm = 0; warm < 2; warm++) await get(url);
    const ttfb = [], totals = [], raw = [];
    let response;
    for (let index = 0; index < samples; index++) {
      response = await get(url);
      if (!route.expected.includes(response.status)) throw new Error('HTTP inesperado em ' + route.path + ': ' + response.status);
      ttfb.push(response.ttfbMs); totals.push(response.totalMs);
      raw.push({ ttfbMs: response.ttfbMs, totalMs: response.totalMs });
    }
    const extracted = extractAssets(response.body.toString('utf8'));
    const modernJs = await assets(extracted.modernJs), legacyJs = await assets(extracted.legacyJs), css = await assets(extracted.css);
    const sum = (items, field) => items.reduce((total, item) => total + item[field], 0);
    routes.push({ path: route.path, kind: route.kind, status: response.status,
      location: response.headers.location ?? null, cacheControl: response.headers['cache-control'] ?? null,
      ttfb: summarize(ttfb), response: summarize(totals), samples: raw,
      htmlBytes: response.body.length, htmlGzipEstimateBytes: gzipSync(response.body, { level: 9 }).length,
      modernJsBytes: sum(modernJs, 'bytes'), modernJsGzipEstimateBytes: sum(modernJs, 'gzipEstimateBytes'),
      cssBytes: sum(css, 'bytes'), cssGzipEstimateBytes: sum(css, 'gzipEstimateBytes'),
      modernJs, legacyJs, css });
  }
  return routes;
}
async function main() {
  const outputArg = process.argv.find(arg => arg.startsWith('--output='));
  const output = path.resolve(webDir, outputArg?.slice('--output='.length) ?? '../docs/performance/production.json');
  const inputHash = await fingerprint();
  const built = launch(['build']);
  const build = await built.done;
  if (build.exitCode !== 0) throw new Error('Build falhou.\n' + build.stdout + build.stderr);
  if (await fingerprint() !== inputHash) throw new Error('Fontes mudaram durante o build; medição interrompida.');
  const port = await freePort(), baseUrl = 'http://127.0.0.1:' + port;
  const server = launch(['start', '--hostname', '127.0.0.1', '--port', String(port)]);
  try {
    const readyMs = await waitUntilReady(baseUrl, server);
    const routes = await measure(baseUrl);
    if (await fingerprint() !== inputHash) throw new Error('Fontes mudaram durante a medição; descarte a execução.');
    const report = {
      schemaVersion: 1, generatedAt: new Date().toISOString(),
      sourceSha256: inputHash, methodSha256: createHash('sha256').update(await fs.readFile(__filename)).digest('hex'),
      buildId: (await fs.readFile(path.join(webDir, '.next/BUILD_ID'), 'utf8')).trim(),
      environment: { node: process.version, platform: process.platform, arch: process.arch,
        next: require('next/package.json').version,
        envFiles: (await fs.readdir(webDir)).filter(name => /^\.env(\.local|\.production|\.production\.local)?$/.test(name)),
        supabaseInParentEnv: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) },
      methodology: { loopback: true, buildCommand: 'next build', serverCommand: 'next start --hostname 127.0.0.1',
        samplesPerRoute: 20, warmupsPerRoute: 2, concurrency: 1, newTcpConnectionPerRequest: true,
        responseEncoding: 'identity', gzipEstimateLevel: 9, percentile: 'nearest-rank',
        notes: ['Sem sessão/cookies; rotas privadas medem somente a barreira SSR.',
          'gzip é estimativa por arquivo, não transferência medida no navegador.',
          'Não mede LCP/FCP/CLS/INP, hidratação, rede móvel ou banco.',
          'Tempos locais não são comparáveis a latência de produção hospedada.'] },
      build, startupReadyMs: readyMs, routes,
    };
    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n');
    console.log('Relatório: ' + path.relative(webDir, output));
    console.log('Build: ' + build.wallMs + 'ms; pronto: ' + readyMs + 'ms; ' + routes.length + ' rotas × 20 amostras.');
    for (const route of routes) console.log(route.path + ' HTTP ' + route.status + ': mediana TTFB ' + route.ttfb.medianMs + 'ms; JS gzip estimado ' + route.modernJsGzipEstimateBytes + 'B');
  } finally {
    server.child.kill();
    await server.done;
  }
}
module.exports = { summarize, extractAssets, assetPath, measure };
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
