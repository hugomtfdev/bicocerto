const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const load = require('./load-typescript.cjs');
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));

test('ações do trabalhador bloqueiam todas as transições offline/ocupadas e não oferecem ações terminais', () => {
  const Actions = load('../components/acoes-trabalhador.tsx').default;
  for (const status of ['pendente', 'aceito', 'em_andamento']) {
    for (const state of [{ busy: false, online: false }, { busy: true, online: true }]) {
      const html = render(Actions, { status, ...state, onChange() {} });
      const buttons = html.match(/<button[^>]*>/g) ?? [];
      assert.ok(buttons.length > 0);
      assert.ok(buttons.every(button => button.includes('disabled=""') && button.includes('type="button"')));
    }
    assert.doesNotMatch(render(Actions, { status, busy: false, online: true, onChange() {} }), /disabled=/);
  }
  for (const status of ['concluido', 'cancelado', 'recusado']) {
    assert.equal(render(Actions, { status, busy: false, online: true, onChange() {} }), '');
  }
});

test('feedback de consulta distingue loading/erro e mantém erro passivo por padrão', () => {
  const Feedback = load('../components/resource-feedback.tsx').default;
  assert.equal(render(Feedback, { errorId: 'error' }), '');
  const loading = render(Feedback, { errorId: 'error', loading: true, loadingText: 'Consultando...', error: 'antigo' });
  assert.match(loading, /role="status"/); assert.doesNotMatch(loading, /antigo/);
  const error = render(Feedback, { errorId: 'error', error: 'Indisponível', onRetry() {}, retryDisabled: true });
  assert.match(error, /role="alert"/); assert.doesNotMatch(error, /tabindex/);
  assert.match(error, /type="button"/); assert.match(error, /disabled=""/);
  assert.match(render(Feedback, { errorId: 'error', error: 'Revise', focusError: true }), /tabindex="-1"/);
});

test('seletor controlado preserva categoria escolhida, legendas e bloqueio do fieldset', () => {
  const Selector = load('../components/seletor-categorias.tsx').default;
  const value = Object.freeze(['servicos_domesticos']);
  const html = render(Selector, { value, onToggle() {}, disabled: true });
  assert.match(html, /<fieldset[^>]*disabled=""/);
  assert.match(html, /<legend[^>]*>Categorias que você atende/);
  assert.equal((html.match(/type="checkbox"/g) ?? []).length, 2);
  assert.equal((html.match(/checked=""/g) ?? []).length, 1);
  assert.match(html, /Manutenção residencial/); assert.match(html, /Faxina, jardinagem/);
  assert.deepEqual(value, ['servicos_domesticos']);
});

test('cartão preserva pessoa/link/contexto e renderiza ações recebidas sem assumir o fluxo', () => {
  const Card = load('../components/pedido-card.tsx').default;
  const pedido = { id: 'pedido', status: 'aceito', criado_em: '2026-11-15T12:00:00Z', categoria: 'servicos_domesticos', subcategoria: 'faxina', descricao: 'Limpeza do quintal' };
  const html = render(Card, { pedido, pessoa: { nome: 'Bia', label: 'Trabalhador escolhido', href: '/trabalhadores/bia' },
    children: React.createElement('button', { type: 'button', disabled: true }, 'Ação da tela') });
  assert.match(html, /href="\/trabalhadores\/bia"/); assert.match(html, /<h2/);
  assert.match(html, /datetime="2026-11-15T12:00:00Z"/i);
  assert.match(html, /Limpeza do quintal/); assert.match(html, /Ação da tela/); assert.match(html, /disabled=""/);
  const worker = render(Card, { pedido, pessoa: { nome: 'Ana', label: 'Cliente' }, children: null });
  assert.match(worker, /Cliente/); assert.doesNotMatch(worker, /href=/);
});

test('relação de avaliação objeto/lista/vazia preserva a mesma avaliação confirmada', () => {
  const { getReviewSummary, hasChat, canCancel } = load('service-requests');
  const review = Object.freeze({ nota: 5, comentario: 'Muito bom' });
  assert.equal(getReviewSummary({ avaliacao: review }), review);
  assert.equal(getReviewSummary({ avaliacao: [review] }), review);
  for (const avaliacao of [undefined, null, []]) assert.equal(getReviewSummary({ avaliacao }), null);
  assert.equal(hasChat('aceito'), true); assert.equal(hasChat('cancelado'), false);
  assert.equal(canCancel('aceito'), true); assert.equal(canCancel('em_andamento'), false);
});

test('compilador Tailwind gera creme, paleta original de avatares e base de campos com foco', async () => {
  const { compile } = require('@tailwindcss/node');
  const filename = path.join(__dirname, '../src/app/globals.css');
  const source = fs.readFileSync(filename, 'utf8');
  const compiler = await compile(source, { base: path.dirname(filename), from: filename, onDependency() {} });
  const css = compiler.build(['bg-creme', 'bg-petroleo', 'text-ambar', 'campo-formulario']);
  assert.match(css, /\.bg-creme\s*\{\s*background-color: var\(--background\)/);
  assert.match(css, /\.campo-formulario\s*\{/);
  assert.match(css, /\.campo-formulario:focus\s*\{\s*border-color: var\(--color-petroleo\)/);
  assert.match(css, /--avatar-cobre: #9a3412/); assert.match(css, /--color-petroleo: #0f4c5c/);
});
