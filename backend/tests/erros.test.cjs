const { test } = require("node:test");
const assert = require("node:assert/strict");
const { errorHandler } = require("../dist/middlewares/error.middleware");

test("erros de JSON e tamanho não registram o corpo recebido", t => {
  const log = t.mock.method(console, "error", () => {});
  for (const [type, status] of [["entity.parse.failed", 400], ["entity.too.large", 413]]) {
    const res = {
      status(code) { assert.equal(code, status); return this; },
      json(body) { assert.ok(!JSON.stringify(body).includes("conteudo-privado")); }
    };
    errorHandler({ type, body: "conteudo-privado" }, { method: "POST" }, res, () => {});
  }
  assert.equal(log.mock.callCount(), 0);
});
