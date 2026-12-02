const { test } = require("node:test");
const assert = require("node:assert/strict");
const { apiLocal } = require("./fixtures/api-local.cjs");
const { contatosPublicos } = require("../dist/validators/contatos.validator.js");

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
  function preferencia(ativa, user = worker, status = 200) {
    return chamar(status, "workers/me", "PUT", user, { prefere_whatsapp: ativa });
  }

  await t.test("a conta é privada e o cadastro ignora preferência enviada no cadastro", async () => {
    for (const [user, role] of [[worker, "trabalhador"], [morador, "contratante"], [vizinho, "contratante"]]) {
      await chamar(201, "users/profile", "POST", user, { nome: "Pessoa de teste", role, telefone,
        categorias: [categoria], subcategorias: ["hidraulica"], prefere_whatsapp: true });
    }
    assert.equal((await chamar(200, "users/me", "GET", worker)).telefone, "16000000000");
    const publico = await chamar(200, perfil);
    assert.equal(publico.prefere_whatsapp, undefined);
    assert.deepEqual(publico.avaliacoes, []);
    assert.deepEqual(publico.servicos, []);
    assert.equal(publico.nota_media, null);
    assert.equal(publico.email, undefined);
    assert.equal(publico.telefone, undefined);
    for (const [path, method] of [
      ["users/me","GET"], ["workers/me","PUT"], ["workers/me/services","POST"],
      ["service-requests","POST"], ["service-requests/mine","GET"], ["service-requests/worker-panel","GET"],
      ["service-requests/x/messages","GET"], ["service-requests/x/messages","POST"], ["service-requests/x/review","POST"],
      ["service-requests/x/status","PATCH"],
    ]) await chamar(401, path, method);
    await preferencia(true, vizinho, 403);
  });

  await t.test("a preferência aparece apenas quando ativa e o telefone continua privado", async () => {
    for (const ativa of [true, false]) {
      await preferencia(ativa);
      await chamar(200, "workers/me", "PUT", worker, { bio: "Atendo em Morro Agudo." });
      const res = await api.chamar(perfil);
      assert.equal(res.headers.get("cache-control"), "no-store");
      assert.equal(res.body.prefere_whatsapp, ativa ? true : undefined);
      assert.equal(res.body.telefone, undefined);
      assert.equal(res.body.contatos, undefined);
      const [resumo] = await chamar(200, "workers");
      assert.equal(resumo.telefone, undefined);
      assert.equal(resumo.email, undefined);
      assert.equal(resumo.prefere_whatsapp, undefined);
      const privado = await chamar(200, "users/me", "GET", worker);
      assert.equal(privado.telefone, "16000000000");
      assert.equal(privado.prefere_whatsapp, ativa);
    }
    await preferencia("false", worker, 400);
    assert.deepEqual(await chamar(200, "service-requests/worker-panel", "GET", worker), []);
  });

  await t.test("contatos do trabalhador exigem consentimento por canal", async () => {
    const salvar = (contatos, user = worker, status = 200) => chamar(status, "workers/me", "PUT", user, { contatos });
    const whatsapp = "+55 (16) 98888-7777";
    const instagram = "https://instagram.com/perfil.teste/?igsh=teste";

    await salvar({ whatsapp: { valor: whatsapp, publico: true } }, morador, 403);
    await chamar(401, "workers/me", "PUT", undefined, { contatos: { whatsapp: { valor: whatsapp, publico: true } } });
    const telefoneLegado = { valor: "1633332222", publico: true };
    await salvar({ telefone: telefoneLegado }, worker, 400);
    assert.deepEqual(contatosPublicos({ contato_telefone: telefoneLegado }), {});
    const invalido = await salvar({
      whatsapp: { valor: "abc", publico: true },
      instagram: { valor: "https://instagram.com.example.invalid/perfil", publico: true },
      facebook: { valor: null, publico: true },
    }, worker, 400);
    assert.deepEqual(Object.keys(invalido.fields).sort(), ["facebook", "instagram", "whatsapp"]);
    assert.equal((await chamar(200, perfil)).contatos, undefined);

    await salvar({
      whatsapp: { valor: whatsapp, publico: false },
      instagram: { valor: instagram, publico: true },
      facebook: { valor: "https://m.facebook.com/profile.php?id=1234&source=teste", publico: true },
    });
    const privado = await chamar(200, "users/me", "GET", worker);
    assert.deepEqual(privado.contato_whatsapp, { valor: "16988887777", publico: false });
    assert.equal(privado.telefone, "16000000000");
    assert.equal((await chamar(200, "users/me", "GET", morador)).contato_whatsapp, undefined);
    assert.equal((await api.chamar("users/me", { user: worker })).headers.get("cache-control"), "no-store");
    const publico = await chamar(200, perfil);
    assert.deepEqual(publico.contatos, {
      instagram: "https://www.instagram.com/perfil.teste/",
      facebook: "https://www.facebook.com/profile.php?id=1234",
    });
    assert.equal(publico.telefone, undefined);
    assert.equal(publico.contato_whatsapp, undefined);
    assert.equal((await chamar(200, "workers"))[0].contatos, undefined);

    await Promise.all([
      salvar({ whatsapp: { valor: whatsapp, publico: true } }),
      salvar({ instagram: { valor: instagram, publico: false } }),
    ]);
    assert.deepEqual((await chamar(200, perfil)).contatos, {
      whatsapp: "16988887777", facebook: "https://www.facebook.com/profile.php?id=1234",
    });
    await salvar({ whatsapp: { valor: null, publico: false } });
    assert.equal((await chamar(200, perfil)).contatos.whatsapp, undefined);
    assert.deepEqual((await chamar(200, "users/me", "GET", worker)).contato_whatsapp, { valor: null, publico: false });
  });

  await t.test("esconder contatos em uma aba desatualizada preserva edições feitas em outra", async () => {
    const ler = () => chamar(200, "users/me", "GET", worker);
    const revisao = ({ contato_whatsapp, contato_instagram, contato_facebook }) => ({
      whatsapp: contato_whatsapp, instagram: contato_instagram, facebook: contato_facebook,
    });
    const anterior = revisao(await ler());
    const novoFacebook = { valor: "https://www.facebook.com/bicocerto.teste", publico: true };
    await chamar(200, "workers/me", "PUT", worker, { contatos: { facebook: novoFacebook }, revisao_contatos: anterior });
    await chamar(409, "workers/me", "PUT", worker, {
      contatos: { facebook: { ...anterior.facebook, publico: false } }, revisao_contatos: anterior,
    });
    assert.equal((await chamar(200, perfil)).contatos.facebook, novoFacebook.valor);
    await chamar(200, "workers/me", "PUT", worker, {
      contatos: { facebook: { ...novoFacebook, publico: false } }, revisao_contatos: revisao(await ler()),
    });
    assert.equal((await chamar(200, perfil)).contatos, undefined);
    assert.deepEqual((await ler()).contato_facebook, { ...novoFacebook, publico: false });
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
    await chamar(409, path + "/presence", "GET", morador);
    assert.deepEqual(await chamar(200, "service-requests/mine", "GET", vizinho), []);
    const [painel] = await chamar(200, "service-requests/worker-panel", "GET", worker);
    assert.equal(painel.servico.titulo, servico.titulo);
    for (const status of ["aceito", "em_andamento", "concluido"]) {
      await chamar(200, path + "/status", "PATCH", worker, { status });
      if (status === "aceito") {
        await chamar(403, path + "/messages", "GET", vizinho);
        await chamar(401, path + "/presence", "GET");
        await chamar(403, path + "/presence", "GET", vizinho);
        assert.equal(await chamar(200, path + "/presence", "GET", worker), null);
        const agora = new Date().toISOString();
        const anterior = new Date(Date.now() - 90_000).toISOString();
        api.definirPresenca(morador, agora);
        api.definirPresenca(worker, anterior);
        const presenca = await api.chamar(path + "/presence", { user: worker });
        assert.equal(presenca.status, 200);
        assert.equal(presenca.headers.get("cache-control"), "no-store");
        assert.equal(presenca.body.ultimo_sinal_em, agora);
        assert.ok(presenca.body.online_por_ms > 0 && presenca.body.online_por_ms <= 75_000);
        assert.deepEqual(await chamar(200, path + "/presence", "GET", morador), {
          ultimo_sinal_em: anterior, online_por_ms: 0,
        });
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
