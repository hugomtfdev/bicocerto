const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const sharp = require("sharp");
const { apiLocal } = require("./fixtures/api-local.cjs");
const { setupPostDatabase } = require("./fixtures/service-post-db.cjs");

test("open service posts use the API and database transactions with the legacy request flow", async t => {
  const database = await setupPostDatabase();
  t.after(() => database.db.close());
  const api = await apiLocal(database);
  t.after(api.fechar);
  const resident = { ...api.identidade("resident"), name: "Moradora" };
  const otherResident = { ...api.identidade("other-resident"), name: "Outro morador" };
  const worker = { ...api.identidade("worker"), name: "Profissional A" };
  const backup = { ...api.identidade("backup"), name: "Profissional B" };
  const wrongArea = { ...api.identidade("wrong-area"), name: "Outro bairro" };
  const wrongCategory = { ...api.identidade("wrong-category"), name: "Outra categoria" };
  await database.seedResident(resident);
  await database.seedResident(otherResident);
  await database.seedWorker(worker, ["manutencao_residencial"], ["centro"]);
  await database.seedWorker(backup, ["manutencao_residencial"], [], "Morro Agudo");
  await database.seedWorker(wrongArea, ["manutencao_residencial"], ["jardim_canada"]);
  await database.seedWorker(wrongCategory, ["servicos_domesticos"]);
  const direct = (await database.db.query(`insert into service_requests(contratante_id,trabalhador_id,categoria,subcategoria,descricao)
    values ($1,$2,'manutencao_residencial','hidraulica','Pedido direto de teste') returning id`, [resident.id, worker.id])).rows[0].id;
  await api.sync();

  const root = "service-requests/posts";
  const defaults = {
    titulo: "Troca de torneira", categoria: "manutencao_residencial", subcategoria: "hidraulica",
    descricao: "A torneira da cozinha está pingando.", bairro: "centro", urgencia: "hoje",
    orcamento_min_centavos: 8000, orcamento_max_centavos: 15000, horarios: ["tarde"],
  };
  async function call(path, code, user, method = "GET", body) {
    const result = await api.chamar(path, { user, method, body });
    assert.equal(result.status, code, JSON.stringify({ path, body: result.body }));
    return result;
  }
  const owned = async key => (await call(root, 201, resident, "POST", { ...defaults, client_draft_id: key || randomUUID() })).body;
  const edit = async (post, fields, code = 200) => (await call(root + "/" + post.id, code, resident, "PATCH",
    { ...fields, expected_revision: post.revision })).body;
  const publish = async post => (await call(root + "/" + post.id + "/publish", 200, resident, "POST", { expected_revision: post.revision })).body;

  let target, alternate;
  await t.test("isolates drafts, keeps the directed API shape and validates before publication", async () => {
    await call(root, 401);
    await call(root, 403, resident);
    await call(root, 403, worker, "POST", { ...defaults, client_draft_id: randomUUID() });
    const key = randomUUID();
    target = await owned(key);
    assert.equal((await call(root, 200, resident, "POST", { ...defaults, client_draft_id: key })).body.id, target.id);
    assert.equal((await call(root, 200, worker)).body.items.length, 0);
    await call(root + "/" + target.id, 404, worker);
    await call(root + "/" + target.id, 404, otherResident);
    await call(root + "/" + target.id + "/publish", 400, resident, "POST", { expected_revision: target.revision });
    const unsafe = await edit(target, { ...defaults, descricao: "A torneira na Rua das Flores, 20 está pingando." });
    await call(root + "/" + target.id + "/publish", 400, resident, "POST", { expected_revision: unsafe.revision });
    target = await edit(unsafe, defaults);
    const legacy = (await call("service-requests/mine", 200, resident)).body;
    assert.deepEqual(legacy.map(post => post.id), [direct]);
    assert.equal(legacy[0].request_kind, undefined);
    assert.equal(legacy[0].titulo, undefined);
    await call("service-requests/" + target.id + "/status", 404, resident, "PATCH", { status: "cancelado" });
  });

  await t.test("stages photos, matches region and category and returns stable filtered pages", async () => {
    const path = root + "/" + target.id;
    await call(path + "/media", 403, worker, "POST", { size: 500, description: "Foto" });
    const asset = (await call(path + "/media", 201, resident, "POST", { size: 500, description: "Torneira da cozinha" })).body;
    api.photos.set(asset.path, new Blob([await sharp({ create: { width: 30, height: 40, channels: 3, background: "white" } }).png().toBuffer()]));
    const photo = (await call(path + "/media/" + asset.id + "/complete", 200, resident, "POST")).body;
    assert.equal(photo.photo.id, asset.id);
    target = await publish({ ...target, revision: photo.revision });
    assert.equal((await call(path, 200, worker)).body.media[0].description, "Torneira da cozinha");
    assert.equal((await call(path, 200, worker)).body.contratante_id, undefined);
    assert.equal((await call(root, 200, wrongArea)).body.items.length, 0);
    assert.equal((await call(root, 200, wrongCategory)).body.items.length, 0);
    assert.equal((await call(root + "?bairro=jardim_canada", 200, worker)).body.items.length, 0);
    assert.equal((await call(root + "?urgencia=pode_esperar", 200, worker)).body.items.length, 0);
    alternate = await publish(await edit(await owned(), { ...defaults, titulo: "Segundo pedido" }));
    const first = (await call(root + "?limit=1&categoria=manutencao_residencial", 200, worker)).body;
    const second = (await call(root + "?limit=1&categoria=manutencao_residencial&cursor=" + first.nextCursor, 200, worker)).body;
    assert.equal(first.items.length, 1);
    assert.equal(second.items.length, 1);
    assert.deepEqual(new Set([...first.items, ...second.items].map(post => post.id)), new Set([target.id, alternate.id]));
    await call(root + "?cursor=invalid", 400, worker);
  });

  await t.test("moderates without exposing reports and expires proposals when terms change", async () => {
    const path = root + "/" + target.id;
    await call(path + "/reports", 403, wrongArea, "POST", { reason: "spam" });
    await call(path + "/reports", 204, worker, "POST", { reason: "spam" });
    await call(path + "/reports", 204, worker, "POST", { reason: "spam" });
    assert.equal((await database.db.query("select count(*)::int as count from service_request_reports")).rows[0].count, 1);
    assert.equal((await call(path, 200, worker)).body.reports, undefined);
    const offer = (await call(path + "/proposals", 200, worker, "POST", { expected_revision: target.revision, note: "Posso ir à tarde." })).body;
    assert.equal((await call(path + "/proposals", 200, worker, "POST", { expected_revision: target.revision, note: "Posso ir à tarde." })).body.id, offer.id);
    target = await edit(target, { descricao: "A torneira da cozinha está vazando há dois dias." });
    assert.equal((await call(path + "/proposals/mine", 200, worker)).body.state, "stale");
    await call(path + "/proposals/" + offer.id + "/accept", 409, resident, "POST", { expected_revision: target.revision });
  });

  let chosen;
  await t.test("assigns one professional and restricts contact and job transitions", async () => {
    const path = root + "/" + target.id;
    await call(path + "/contact", 409, resident);
    const offers = await Promise.all([worker, backup].map(user => call(path + "/proposals", 200, user, "POST", { expected_revision: target.revision })));
    const results = await Promise.all(offers.map(offer => api.chamar(path + "/proposals/" + offer.body.id + "/accept",
      { user: resident, method: "POST", body: { expected_revision: target.revision } })));
    assert.deepEqual(results.map(item => item.status).sort(), [200, 409]);
    chosen = results[0].status === 200 ? worker : backup;
    const notChosen = chosen === worker ? backup : worker;
    target = results.find(item => item.status === 200).body;
    assert.equal(target.status, "aceito");
    await call(path, 404, notChosen);
    await call(path + "/contact", 403, notChosen);
    await call(path + "/contact", 400, resident, "PUT", { endereco: "Rua das Flores, 20", confirmar: false });
    await call(path + "/contact", 200, resident, "PUT", { confirmar: true, endereco: "Rua das Flores, 20", telefone: "16912345678" });
    assert.deepEqual((await call(path + "/contact", 200, chosen)).body, { endereco: "Rua das Flores, 20", telefone: "(16) 91234-5678" });
    assert.equal((await call(path, 200, chosen)).body.endereco, undefined);
    assert.equal((await call(root + "?view=assigned", 200, chosen)).body.items[0].id, target.id);
    await call("service-requests/" + target.id + "/messages", 200, chosen);
    await call("service-requests/" + target.id + "/messages", 403, notChosen);
    await call(path + "/status", 403, resident, "PATCH", { action: "start", expected_revision: target.revision });
    target = (await call(path + "/status", 200, chosen, "PATCH", { action: "start", expected_revision: target.revision })).body;
    await call(path + "/status", 409, resident, "PATCH", { action: "cancel", expected_revision: target.revision });
    target = (await call(path + "/status", 200, chosen, "PATCH", { action: "finish", expected_revision: target.revision })).body;
    assert.equal(target.status, "concluido");
    await call(path + "/contact", 200, resident, "DELETE");
    assert.equal((await call(path + "/contact", 200, chosen)).body, null);
    await call(root + "/" + alternate.id + "/status", 200, resident, "PATCH", { action: "cancel", expected_revision: alternate.revision });
    assert.equal((await call(root, 200, worker)).body.items.length, 0);
  });

  await t.test("enforces quotas, row security and the guarded rollback", async () => {
    const next = await publish(await edit(await owned(), defaults));
    await database.db.query(`insert into service_post_rate_limits(actor_id,action,window_start,attempts)
      values ($1,'proposal',date_trunc('hour',now()),20) on conflict (actor_id,action,window_start) do update set attempts = 20`, [worker.id]);
    const rate = await call(root + "/" + next.id + "/proposals", 429, worker, "POST", { expected_revision: next.revision });
    assert.equal(rate.headers.get("retry-after"), "3600");
    await database.db.exec("grant select on service_request_proposals, service_request_media to visitor; set role visitor");
    assert.equal((await database.db.query("select * from service_request_proposals")).rows.length, 0);
    assert.equal((await database.db.query("select * from service_request_media")).rows.length, 0);
    await database.db.exec("reset role");
    await assert.rejects(database.db.exec(database.rollback), /Export and clear/);
    await database.db.exec("rollback; delete from service_requests where request_kind = 'open'");
    await assert.rejects(database.db.exec(database.rollback), /Remove the empty/);
    await database.db.exec("rollback; delete from storage.buckets where id = 'bicocerto-service-post-media'");
    await database.db.exec(database.rollback);
    assert.deepEqual((await database.db.query("select id,status from service_requests")).rows, [{ id: direct, status: "pendente" }]);
  });
});
