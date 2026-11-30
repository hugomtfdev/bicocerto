const { test } = require("node:test");
const assert = require("node:assert/strict");
const { apiLocal } = require("./fixtures/api-local.cjs");

test("validação de telefone e senha no cadastro pela API", async (t) => {
  const api = await apiLocal();
  t.after(api.fechar);

  const basePayload = {
    role: "contratante",
    nome: "Maria Silva",
    telefone: "(16) 99999-9999",
    email: "maria@example.com",
    senha: "Password1",
  };

  await t.test("aceita cadastro válido com número ou símbolo na senha e sanitiza telefone", async () => {
    for (const senhaValida of ["Abcdef1", "Abcdef!", "A1b2c3", "Senha@123"]) {
      const res = await api.chamar("users/validate-signup", {
        method: "POST",
        body: { ...basePayload, senha: senhaValida },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.ok, true);
      assert.equal(res.body.telefone, "16999999999");
    }

    const trabalhadorRes = await api.chamar("users/validate-signup", {
      method: "POST",
      body: {
        ...basePayload,
        role: "trabalhador",
        telefone: "16988887777",
        categorias: ["manutencao_residencial"],
      },
    });
    assert.equal(trabalhadorRes.status, 200);
    assert.equal(trabalhadorRes.body.telefone, "16988887777");
  });

  await t.test("rejeita telefones com menos/mais de 11 dígitos ou caracteres inválidos", async () => {
    for (const telefoneInvalido of ["", "1699999999", "169999999999", "(16) 9999-9999", "1699999999a", "(16) 99999-999@"]) {
      const res = await api.chamar("users/validate-signup", {
        method: "POST",
        body: { ...basePayload, telefone: telefoneInvalido },
      });
      assert.equal(res.status, 400);
      assert.ok(res.body.fields.telefone, `Esperava erro de telefone para "${telefoneInvalido}"`);
    }
  });

  await t.test("rejeita senhas fora da política obrigatória", async () => {
    for (const senhaInvalida of ["", "Ab1!", "abcdef1", "ABCDEF1", "Abcdef", "Abcdef "]) {
      const res = await api.chamar("users/validate-signup", {
        method: "POST",
        body: { ...basePayload, senha: senhaInvalida },
      });
      assert.equal(res.status, 400);
      assert.ok(res.body.fields.senha, `Esperava erro de senha para "${senhaInvalida}"`);
    }
  });

  await t.test("POST /api/users/profile aplica mesmas regras no telefone e salva somente os 11 dígitos", async () => {
    const user = api.identidade("maria");

    const erroCurto = await api.chamar("users/profile", {
      method: "POST",
      user,
      body: { role: "contratante", nome: "Maria Silva", telefone: "(16) 9999-9999" },
    });
    assert.equal(erroCurto.status, 400);
    assert.ok(erroCurto.body.fields.telefone);

    const erroLetra = await api.chamar("users/profile", {
      method: "POST",
      user,
      body: { role: "contratante", nome: "Maria Silva", telefone: "1699999999a" },
    });
    assert.equal(erroLetra.status, 400);
    assert.ok(erroLetra.body.fields.telefone);

    const ok = await api.chamar("users/profile", {
      method: "POST",
      user,
      body: { role: "contratante", nome: "  Maria Silva  ", telefone: "(16) 99999-9999" },
    });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.telefone, "16999999999");
    assert.equal(ok.body.nome, "Maria Silva");
  });
});
