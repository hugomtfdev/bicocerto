const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");

const root = path.resolve(__dirname, "../..");
const url = name => path.join(root, "backend/migrations", name);
const up = readFileSync(url("20261129_worker_profile_forms.sql"), "utf8");
const down = readFileSync(url("20261129_worker_profile_forms.rollback.sql"), "utf8");

test("worker form migration preserves legacy records and guards the transaction", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role service_role bypassrls;
    create role anon;
    create role authenticated;
    create role visitor;
    create schema auth;
    create table auth.users (id uuid primary key);
    create schema storage;
    create table storage.buckets (
      id text primary key, name text, public boolean, file_size_limit integer, allowed_mime_types text[]
    );
    create table storage.objects (bucket_id text)`);
  const schema = readFileSync(path.join(root, "docs/DER.md"), "utf8").split("```sql")[1].split("```")[0];
  await db.exec(schema);
  await db.exec(readFileSync(url("20261128_preferencia_whatsapp.sql"), "utf8"));
  const ids = (await db.query("insert into auth.users values (gen_random_uuid()), (gen_random_uuid()) returning id")).rows;
  const [legacy, newcomer] = ids.map(row => row.id);
  await db.query(`insert into workers (id,nome,email,telefone,categorias,prefere_whatsapp)
    values ($1,'Perfil antigo','legacy@example.invalid','Telefone antigo',array['servicos_domesticos'],true)`, [legacy]);

  await db.exec(up);
  assert.deepEqual((await db.query("select telefone, profile_revision, service_neighborhoods, prefere_whatsapp from workers")).rows[0],
    { telefone: "Telefone antigo", profile_revision: 0, service_neighborhoods: [], prefere_whatsapp: true });
  assert.equal((await db.query("select public from storage.buckets")).rows[0].public, false);
  await assert.rejects(db.query(`insert into contractors (id,nome,email,telefone)
    values ($1,'Outra conta','legacy@example.invalid','16912345678')`, [legacy]), { code: "23505" });

  const fields = { nome: "Trabalhador novo", telefone: "(16) 91234-5678", cidade: "Morro Agudo - SP",
    categorias: ["manutencao_residencial"], service_neighborhoods: ["centro"], bio: null };
  const save = async (user, version) => (await db.query(
    "select save_worker_form_draft($1, 5, $2::jsonb, $3) as result", [user, JSON.stringify(fields), version],
  )).rows[0].result;
  const finish = async (user, editing, draft, revision, ids) => (await db.query(
    "select commit_worker_form($1, $2, $3, $4, $5, $6::jsonb, $7::uuid[]) as result",
    [user, "worker@example.invalid", editing, draft, revision, JSON.stringify(fields), ids],
  )).rows[0].result;
  assert.equal((await save(legacy, null)).draft.version, 1);
  assert.equal((await save(legacy, null)).status, "conflict");
  await db.query("update workers set bio = 'Edição anterior' where id = $1", [legacy]);
  assert.equal((await finish(legacy, true, 1, 0, [])).status, "conflict");
  assert.equal((await db.query("select bio from workers where id = $1", [legacy])).rows[0].bio, "Edição anterior");

  assert.equal((await save(newcomer, null)).status, "saved");
  const photo = (await db.query("select reserve_worker_media($1,'portfolio','Foto de uma torneira') as result", [newcomer])).rows[0].result.id;
  assert.equal((await finish(newcomer, false, 1, null, [photo])).status, "invalid_media");
  await db.query("update worker_media set status = 'ready' where id = $1", [photo]);
  assert.equal((await finish(newcomer, false, 1, null, [photo])).status, "saved");
  assert.equal((await db.query("select status from worker_media where id = $1", [photo])).rows[0].status, "published");
  assert.equal((await db.query("select 1 from worker_form_drafts where user_id = $1", [newcomer])).rows.length, 0);
  assert.equal((await save(newcomer, null)).status, "saved");
  assert.equal((await finish(newcomer, true, 1, 0, null)).status, "saved");
  assert.equal((await db.query("select status from worker_media where id = $1", [photo])).rows[0].status, "published");

  const unused = (await db.query("select reserve_worker_media($1,'avatar','Foto de perfil') as result", [legacy])).rows[0].result.id;
  await db.query("update worker_media set created_at = now() - interval '4 hours' where id in ($1,$2)", [photo, unused]);
  const eligible = (await db.query("select * from prepare_worker_form_cleanup(100)")).rows;
  assert.deepEqual(new Map(eligible.map(item => [item.asset_id, item.remove_photo])), new Map([[photo, false], [unused, true]]));

  await db.exec("grant select on worker_form_drafts, worker_media to visitor; set role visitor");
  assert.equal((await db.query("select * from worker_form_drafts")).rows.length, 0);
  assert.equal((await db.query("select * from worker_media")).rows.length, 0);
  await assert.rejects(db.query("select save_worker_form_draft($1, 2, '{}'::jsonb, null)", [legacy]), { code: "42501" });
  await db.exec("reset role");

  await assert.rejects(db.exec(down), /Export and clear/);
  await db.exec("rollback; delete from worker_media; delete from worker_form_drafts; update workers set service_neighborhoods = '{}'");
  await assert.rejects(db.exec(down), /Remove the empty worker media bucket/);
  await db.exec("rollback; delete from storage.buckets where id = 'bicocerto-worker-media'");
  await db.exec(down);
  assert.equal((await db.query("select 1 from workers")).rows.length, 2);
  assert.deepEqual((await db.query("select telefone,prefere_whatsapp from workers where id = $1", [legacy])).rows[0],
    { telefone: "Telefone antigo", prefere_whatsapp: true });
});
