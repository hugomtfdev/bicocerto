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

  };

  await t.test("clientes atuais validam o cadastro sem transmitir senha", async () => {
    const res = await api.chamar("users/validate-signup", { method: "POST", body: basePayload });
    assert.equal(res.status, 200);
  });

  await t.test("aceita cadastro válido com número na senha e sanitiza telefone", async () => {
    for (const senhaValida of ["Abcdef1", "A1b2c3", "Senha@123"]) {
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
        subcategorias: ["eletrica"],
      },
    });
    assert.equal(trabalhadorRes.status, 200);
    assert.equal(trabalhadorRes.body.telefone, "16988887777");
  });

  await t.test("trabalhador precisa escolher áreas de serviço coerentes com as categorias", async () => {
    const trabalhador = { ...basePayload, role: "trabalhador", categorias: ["manutencao_residencial"] };
    const casos = [
      [undefined, "sem áreas"],
      [[], "lista vazia"],
      [["faxina"], "área de outra categoria"],
      [["inexistente"], "área inválida"],
    ];
    for (const [subcategorias, descricao] of casos) {
      const res = await api.chamar("users/validate-signup", { method: "POST", body: { ...trabalhador, subcategorias } });
      assert.equal(res.status, 400, descricao);
      assert.ok(res.body.fields.subcategorias, descricao);
    }
    const duas = await api.chamar("users/validate-signup", {
      method: "POST",
      body: { ...trabalhador, categorias: ["manutencao_residencial", "servicos_domesticos"], subcategorias: ["eletrica"] },
    });
    assert.equal(duas.status, 400);
    assert.match(duas.body.fields.subcategorias, /Serviços domésticos/);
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
    for (const senhaInvalida of ["", "Ab1!", "Abcdef!", "abcdef1", "ABCDEF1", "Abcdef", "Abcdef "]) {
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

  await t.test("áreas de serviço são gravadas, filtradas e editadas pelo trabalhador", async () => {
    const eletricista = api.identidade("eletricista");
    const diarista = api.identidade("diarista");
    const perfil = (user, categorias, subcategorias, nome) => api.chamar("users/profile", {
      method: "POST", user,
      body: { role: "trabalhador", nome, telefone: "16988887777", categorias, subcategorias },
    });
    assert.equal((await perfil(eletricista, ["manutencao_residencial"], ["eletrica", "eletrica"], "Joao Eletricista")).status, 201);
    assert.equal((await perfil(diarista, ["servicos_domesticos"], ["faxina"], "Ana Diarista")).status, 201);

    const publico = await api.chamar("workers/" + eletricista.id);
    assert.deepEqual(publico.body.subcategorias, ["eletrica"]);
    const lista = async (q) => (await api.chamar("workers?" + q)).body.map((w) => w.nome);
    assert.deepEqual(await lista("categoria=manutencao_residencial&subcategoria=eletrica"), ["Joao Eletricista"]);
    assert.deepEqual(await lista("subcategoria=faxina"), ["Ana Diarista"]);
    assert.deepEqual(await lista("busca=eletrica"), ["Joao Eletricista"]);
    assert.equal((await api.chamar("workers?categoria=manutencao_residencial&subcategoria=faxina")).status, 400);

    const editar = (body) => api.chamar("workers/me", { method: "PUT", user: eletricista, body });
    assert.equal((await editar({ categorias: ["manutencao_residencial"], subcategorias: ["faxina"] })).status, 400);
    const salvo = await editar({ categorias: ["manutencao_residencial"], subcategorias: ["eletrica", "hidraulica"] });
    assert.equal(salvo.status, 200);
    assert.deepEqual(salvo.body.subcategorias, ["eletrica", "hidraulica"]);
    assert.deepEqual(await lista("subcategoria=hidraulica"), ["Joao Eletricista"]);
  });
});
