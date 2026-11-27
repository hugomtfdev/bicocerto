const { test } = require("node:test");
const assert = require("node:assert/strict");
const { apiLocal } = require("./fixtures/api-local.cjs");

test("jornada de Morro Agudo pela API HTTP com dados fictícios", async t => {
  const api = await apiLocal();
  t.after(api.fechar);
  const worker = api.identidade("trabalhadora");
  const morador = api.identidade("morador");
  const vizinho = api.identidade("vizinho");
  const telefone = "(16) 00000-0000";
  const categoria = "manutencao_residencial";
  const perfil = "workers/" + worker.id;
  let servico, pedido;

  async function chamar(status, path, method, user, body) {
    const result = await api.chamar(path, { method, user, body });
    assert.equal(result.status, status, path + " " + JSON.stringify(result.body));
    return result.body;
  }
  async function contatos(ligar, whatsapp, user = worker, status = 204) {
    return chamar(status, "workers/me/contatos", "PUT", user, {
      divulgar_ligacao: ligar, divulgar_whatsapp: whatsapp, telefone,
    });
  }

  await t.test("a conta é privada e o cadastro ignora consentimento injetado", async () => {
    for (const [user, role] of [[worker, "trabalhador"], [morador, "contratante"], [vizinho, "contratante"]]) {
      await chamar(201, "users/profile", "POST", user, { nome: "Pessoa de teste", role, telefone,
        categorias: [categoria], divulgar_ligacao: true, divulgar_whatsapp: true });
    }
    assert.equal((await chamar(200, "users/me", "GET", worker)).telefone, telefone);
    const publico = await chamar(200, perfil);
    assert.deepEqual(publico.contatos, {});
    assert.deepEqual(publico.avaliacoes, []);
    assert.deepEqual(publico.servicos, []);
    assert.equal(publico.nota_media, null);
    assert.equal(publico.email, undefined);
    assert.equal(publico.telefone, undefined);
    for (const [path, method] of [
      ["users/me","GET"], ["workers/me","PUT"], ["workers/me/contatos","PUT"], ["workers/me/services","POST"],
      ["service-requests","POST"], ["service-requests/mine","GET"], ["service-requests/worker-panel","GET"],
      ["service-requests/x/messages","GET"], ["service-requests/x/messages","POST"], ["service-requests/x/review","POST"],
      ["service-requests/x/status","PATCH"],
    ]) await chamar(401, path, method);
    await contatos(true, true, vizinho, 403);
  });

  await t.test("cada canal só aparece enquanto autorizado e o mural nunca retorna o número", async () => {
    for (const [ligar, whatsapp] of [[true,false], [true,true], [false,true], [false,false]]) {
      await contatos(ligar, whatsapp);
      const res = await api.chamar(perfil);
      assert.equal(res.headers.get("cache-control"), "no-store");
      assert.deepEqual(res.body.contatos, {
        ...(ligar && { ligacao: "tel:+5516000000000" }),
        ...(whatsapp && { whatsapp: "https://wa.me/5516000000000" }),
      });
      assert.equal(res.body.telefone, undefined);
      assert.equal(res.body.divulgar_ligacao, undefined);
      const [resumo] = await chamar(200, "workers");
      assert.equal(resumo.telefone, undefined);
      assert.equal(resumo.email, undefined);
      assert.equal(resumo.contatos, undefined);
      if (!ligar && !whatsapp) assert.ok(!JSON.stringify(res.body).includes("5516000000000"));
    }
    await contatos("false", false, worker, 400);
    await chamar(400, "workers/me/contatos", "PUT", worker, { telefone: "inválido", divulgar_ligacao: true, divulgar_whatsapp: false });
    assert.deepEqual(await chamar(200, "service-requests/worker-panel", "GET", worker), []);
  });

  await t.test("publicar, localizar por título e tipo e completar a descrição", async () => {
    servico = await chamar(201, "workers/me/services", "POST", worker, { categoria, subcategoria: "hidraulica", titulo: "Troca de torneira" });
    assert.equal(servico.descricao, null);
    await chamar(404, "workers/me/services/" + servico.id, "PATCH", vizinho, { descricao: "Outra descrição" });
    await chamar(200, "workers/me/services/" + servico.id, "PATCH", worker, { descricao: "Pias de cozinha" });
    for (const filtro of ["busca=TORNEIRA", "busca=pessoa", "subcategoria=hidraulica"]) {
      const lista = await chamar(200, "workers?" + filtro);
      assert.deepEqual(lista.map(p => p.id), [worker.id]);
      assert.equal(lista[0].servicos[0].titulo, servico.titulo);
    }
    assert.deepEqual(await chamar(200, "workers?subcategoria=faxina"), []);
    assert.equal((await chamar(200, perfil)).servicos[0].descricao, "Pias de cozinha");
  });

  await t.test("pedido direcionado, conversa dos participantes, avaliação e histórico", async () => {
    const corpo = { trabalhador_id: worker.id, servico_id: servico.id, descricao: "A torneira da cozinha está pingando." };
    await chamar(403, "service-requests", "POST", worker, corpo);
    pedido = await chamar(201, "service-requests", "POST", morador, corpo);
    const path = "service-requests/" + pedido.id;
    const avaliar = (status, user) => chamar(status, path + "/review", "POST", user, { nota: 5, comentario: "Resolveu o vazamento." });
    await avaliar(409, morador);
    await chamar(409, path + "/messages", "GET", morador);
    assert.deepEqual(await chamar(200, "service-requests/mine", "GET", vizinho), []);
    const [painel] = await chamar(200, "service-requests/worker-panel", "GET", worker);
    assert.equal(painel.servico.titulo, servico.titulo);
    for (const status of ["aceito", "em_andamento", "concluido"]) {
      await chamar(200, path + "/status", "PATCH", worker, { status });
      if (status === "aceito") {
        await chamar(403, path + "/messages", "GET", vizinho);
        for (const user of [worker, morador]) await chamar(201, path + "/messages", "POST", user, { texto: "Combinado para a demonstração." });
      }
    }
    await avaliar(403, vizinho);
    await avaliar(201, morador);
    await avaliar(409, morador);
    const [historico] = await chamar(200, "service-requests/mine", "GET", morador);
    assert.equal(historico.status, "concluido");
    assert.equal(historico.avaliacao[0].nota, 5);
    assert.equal((await chamar(200, path + "/messages", "GET", worker)).length, 2);
    const publico = await chamar(200, perfil);
    assert.equal(publico.nota_media, 5);
    assert.deepEqual(Object.keys(publico.avaliacoes[0]).sort(), ["comentario", "criado_em", "nota"]);
    await chamar(201, "service-requests", "POST", morador, corpo);
    assert.deepEqual((await chamar(200, "service-requests/worker-panel", "GET", worker)).map(p => p.status), ["pendente", "concluido"]);
  });
});
