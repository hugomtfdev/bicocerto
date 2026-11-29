const { readFileSync } = require("node:fs");
const path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");

const root = path.resolve(__dirname, "../../..");
const migrations = path.join(root, "backend/migrations");
const phase = "20261129_service_posts";
const tables = ["workers", "contractors", "worker_services", "service_requests",
  "service_request_proposals", "service_request_media", "service_request_contact", "service_request_reports"];
const functions = new Set([
  "create_service_post_draft", "change_service_post", "send_service_post_proposal", "accept_service_post_proposal",
  "service_post_contact", "report_service_post", "reserve_service_post_media", "change_service_post_media",
]);

async function setupPostDatabase({ automaticDataApiGrants = false } = {}) {
  const db = new PGlite();
  await db.exec(`create role service_role bypassrls;
    create role anon;
    create role authenticated;
    create role visitor;
    create schema auth;
    create table auth.users (id uuid primary key);
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit integer, allowed_mime_types text[]);
    create table storage.objects (bucket_id text)`);
  if (automaticDataApiGrants) {
    await db.exec(`alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role`);
  }
  const schema = readFileSync(path.join(root, "docs/DER.md"), "utf8").split("```sql")[1].split("```")[0];
  await db.exec(schema);
  for (const name of ["20261128_preferencia_whatsapp", "20261129_worker_profile_forms", phase]) {
    await db.exec(readFileSync(path.join(migrations, name + ".sql"), "utf8"));
  }
  return {
    db,
    rollback: readFileSync(path.join(migrations, phase + ".rollback.sql"), "utf8"),
    async seedResident(user) {
      await db.query("insert into auth.users values ($1)", [user.id]);
      await db.query("insert into contractors(id,nome,email,telefone) values($1,$2,$3,'16000000000')", [user.id, user.name, user.email]);
    },
    async seedWorker(user, categories = ["manutencao_residencial"], areas = [], city = "Morro Agudo - SP") {
      await db.query("insert into auth.users values ($1)", [user.id]);
      await db.query("insert into workers(id,nome,email,telefone,categorias,service_neighborhoods,cidade) values($1,$2,$3,'16000000000',$4,$5,$6)",
        [user.id, user.name, user.email, categories, areas, city]);
    },
    async rpc(name, fields) {
      if (!functions.has(name)) throw Error("Unknown test function");
      const values = Object.entries(fields);
      if (values.some(([field]) => !/^[a-z_]+$/.test(field))) throw Error("Unknown parameter name");
      const params = values.map(([field], index) => field + " => $" + (index + 1)).join(", ");
      const { rows } = await db.transaction(async transaction => {
        await transaction.exec("set local role service_role");
        return transaction.query("select " + name + "(" + params + ") as result",
          values.map(([, value]) => typeof value === "object" && value !== null ? JSON.stringify(value) : value));
      });
      return { data: rows[0].result, error: null };
    },
    async sync(target) {
      for (const table of tables) {
        const { rows } = await db.query("select * from " + table);
        target[table] = rows.map(row => Object.fromEntries(Object.entries(row)
          .map(([field, value]) => [field, value instanceof Date ? value.toISOString() : value])));
      }
    },
  };
}

module.exports = { setupPostDatabase };
