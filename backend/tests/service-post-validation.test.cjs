const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  checkReady, matchesPost, postFields, pagination, pageResult,
} = require("../dist/lib/service-post-validation");
const { randomUUID } = require("node:crypto");

const fields = {
  categoria: "manutencao_residencial", subcategoria: "hidraulica", titulo: "Preciso de encanamento",
  descricao: "A torneira da cozinha está pingando.", bairro: "centro", urgencia: "hoje", prazo: null,
  orcamento_min_centavos: 8000, orcamento_max_centavos: 15000, horarios: ["tarde"],
};

test("validates publishing fields and catches common contact details before publication", () => {
  assert.doesNotThrow(() => checkReady(fields, true));
  for (const text of ["Use o e-mail teste@example.invalid para acertar.", "Meu telefone é (16) 91234-5678.", "O serviço é na Rua das Flores, 20."]) {
    assert.throws(() => checkReady({ ...fields, descricao: text }, true),
      error => error.status === 400 && Boolean(error.fieldErrors.descricao));
  }
  assert.throws(() => postFields({ subcategoria: "faxina" }, fields), { status: 400 });
  assert.throws(() => postFields({ prazo: "2026-02-31" }, fields), { status: 400 });
  assert.throws(() => postFields({ orcamento_max_centavos: 5000 }, fields), { status: 400 });
  assert.throws(() => checkReady({ ...fields, orcamento_min_centavos: null }, true), { status: 400 });
  assert.equal(postFields({ descricao: "  É a torneira da cozinha.  " }, fields).descricao, "É a torneira da cozinha.");
});

test("matches only the worker category and area with a city-wide default for legacy profiles", () => {
  const post = { ...fields, cidade: "Morro Agudo - SP" };
  const worker = { categorias: [fields.categoria], cidade: "Morro Agudo/SP", service_neighborhoods: [] };
  assert.equal(matchesPost(worker, post), true);
  assert.equal(matchesPost({ ...worker, service_neighborhoods: ["centro"] }, post), true);
  assert.equal(matchesPost({ ...worker, service_neighborhoods: ["jardim_canada"] }, post), false);
  assert.equal(matchesPost({ ...worker, categorias: ["servicos_domesticos"] }, post), false);
  assert.equal(matchesPost({ ...worker, cidade: "Ribeirão Preto - SP" }, post), false);
});

test("keeps cursor pages bounded and rejects malformed cursors", () => {
  const timestamp = "2026-11-29T14:57:00.123456+00:00";
  const rows = Array.from({ length: 2 }, () => ({ id: randomUUID(), timestamp }));
  const page = pageResult(rows, 1, row => row.timestamp);
  assert.deepEqual(page.items, [rows[0]]);
  assert.deepEqual(pagination({ limit: "1", cursor: page.nextCursor }),
    { limit: 1, cursor: { id: rows[0].id, timestamp } });
  assert.throws(() => pagination({ limit: "100" }), { status: 400 });
  assert.throws(() => pagination({ cursor: "bad" }), { status: 400 });
});
