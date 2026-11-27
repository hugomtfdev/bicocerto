const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");

test("migração local preserva perfis, consentimento e RLS", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const raiz = path.resolve(__dirname, "../..");
  const der = fs.readFileSync(path.join(raiz, "docs/DER.md"), "utf8");
  const esquema = der.split("```sql")[1].split("```")[0];
  const migracao = fs.readFileSync(path.join(raiz, "backend/migrations/20261126_contatos_publicos.sql"), "utf8");
  await db.exec("create schema auth; create table auth.users (id uuid primary key)");
  await db.exec(esquema);
  const criar = `with u as (insert into auth.users values (gen_random_uuid()) returning id)
    insert into workers (id, nome, email, telefone, categorias)
    select id, 'Pessoa fictícia', 'teste@example.invalid', '16000000000', array['manutencao_residencial'] from u
    returning id`;
  const antigo = (await db.query(criar)).rows[0].id;
  await db.exec(migracao);
  await db.query(criar);
  const opcoes = "select divulgar_ligacao, divulgar_whatsapp from workers";
  const { rows } = await db.query(opcoes);
  assert.equal(rows.length, 2);
  for (const row of rows) assert.deepEqual(row, { divulgar_ligacao: false, divulgar_whatsapp: false });
  await db.query("update workers set divulgar_ligacao = true where id = $1", [antigo]);
  await db.exec(migracao);
  assert.deepEqual((await db.query(opcoes + " where id = $1", [antigo])).rows[0],
    { divulgar_ligacao: true, divulgar_whatsapp: false });
  await db.exec("create role visitante; grant select on workers to visitante; set role visitante");
  assert.equal((await db.query("select id from workers")).rows.length, 0);
});
