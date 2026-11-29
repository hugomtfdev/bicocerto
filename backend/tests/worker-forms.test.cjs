const { test } = require("node:test");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const { apiLocal } = require("./fixtures/api-local.cjs");

test("worker form drafts, uploads and profile permissions over HTTP", async t => {
  const api = await apiLocal();
  t.after(api.fechar);
  const worker = api.identidade("worker");
  const resident = api.identidade("resident");
  const outsider = api.identidade("another-worker");
  const draft = "users/worker-draft";
  const profile = "users/profile";
  const workerPath = "workers/" + worker.id;
  const fields = {
    nome: "Maria de Sá", telefone: " +55 (16) 91234-5678 ", cidade: "Morro Agudo - SP",
    categorias: ["manutencao_residencial"], bio: "Troco torneiras", service_neighborhoods: ["centro"],
    password: "placeholder-not-for-storage",
  };

  async function call(path, status, user, method = "GET", body) {
    const result = await api.chamar(path, { user, method, body });
    assert.equal(result.status, status, JSON.stringify(result.body));
    return result;
  }

  await t.test("requires authentication and isolates the draft and private profile by account", async () => {
    await call(draft, 401);
    await call(profile, 201, resident, "POST", { role: "contratante", nome: "Morador", telefone: "16987654321" });
    await call(draft, 403, resident);
    await call(draft, 403, resident, "PUT", { step: 2, version: null, form_values: {} });
    await call("workers/me", 403, resident);
    const saved = await call(draft, 200, worker, "PUT", { step: 2, version: null, form_values: fields });
    assert.equal(saved.body.version, 1);
    assert.equal(saved.body.form_values.password, undefined);
    assert.equal(saved.headers.get("cache-control"), "no-store");
    assert.equal((await call(draft, 200, outsider)).body.draft, null);
    assert.equal((await call(draft, 200, worker)).body.draft.form_values.nome, fields.nome);
    await call(draft, 409, worker, "PUT", { step: 3, version: null, form_values: fields });
  });

  let image;
  await t.test("normalizes the actual bytes and keeps staged media private", async () => {
    const media = draft + "/media";
    await call(media, 400, worker, "POST", { kind: "portfolio", description: "Foto", size: 3_000_000 });
    const result = await call(media, 201, worker, "POST", { kind: "portfolio", description: "Torneira que instalei", size: 24_000 });
    image = result.body.id;
    const complete = media + "/" + image + "/complete";
    await call(complete, 404, outsider, "POST");
    const raw = await sharp({ create: { width: 1800, height: 250, channels: 3, background: "white" } })
      .withMetadata({ orientation: 1 }).jpeg().toBuffer();
    api.photos.set(result.body.path, new Blob([raw]));
    const saved = await call(complete, 200, worker, "POST");
    assert.equal(saved.body.description, "Torneira que instalei");
    const processed = api.photos.get("photos/" + image + ".jpg");
    const metadata = await sharp(Buffer.from(await processed.arrayBuffer())).metadata();
    assert.equal(metadata.width, 1600);
    assert.equal(metadata.exif, undefined);
    await call(complete, 200, worker, "POST");
    await call(workerPath, 404);
    assert.equal((await call(draft, 200, outsider)).body.media.length, 0);
  });

  await t.test("validates the final form and publishes only the approved fields and photos", async () => {
    const body = { ...fields, role: "trabalhador", draft_version: 1, media_ids: [image] };
    const invalid = await call(profile, 400, worker, "POST", { ...body, telefone: "123" });
    assert.match(invalid.body.fieldErrors.telefone, /DDD/);
    assert.equal((await call(draft, 200, worker)).body.draft.version, 1);

    const result = await call(profile, 201, worker, "POST", body);
    assert.equal(result.body.telefone, "(16) 91234-5678");
    await call(profile, 409, worker, "POST", body);
    const visible = (await call(workerPath, 200)).body;
    assert.equal(visible.telefone, undefined);
    assert.equal(visible.email, undefined);
    assert.equal(visible.media[0].id, image);
    assert.deepEqual(visible.service_areas, ["Centro"]);
    assert.equal((await call(draft, 200, worker)).body.draft, null);
  });

  await t.test("keeps changes private on conflict and saves later edits", async () => {
    const before = (await call("workers/me", 200, worker)).body;
    assert.equal(before.profile_revision, 0);
    assert.equal(before.telefone, "(16) 91234-5678");
    const patch = { telefone: "16911112222", draft_version: 1, expected_revision: 0 };
    await call(draft, 200, worker, "PUT", { step: 5, version: null, form_values: { telefone: patch.telefone } });
    await call("workers/me", 409, worker, "PUT", { ...patch, expected_revision: 8 });
    await call("workers/me", 200, worker, "PUT", patch);
    assert.equal((await call("workers/me", 200, worker)).body.telefone, "(16) 91111-2222");
    assert.equal((await call(workerPath, 200)).body.media[0].id, image);
    assert.equal((await call(draft, 200, worker)).body.draft, null);
    await call(draft, 200, worker, "PUT", { step: 5, version: null, form_values: { media_ids: [] } });
    await call("workers/me", 200, worker, "PUT", { draft_version: 1, expected_revision: 1, media_ids: [] });
    assert.equal((await call(workerPath, 200)).body.media, undefined);
  });
});
