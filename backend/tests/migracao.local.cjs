const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");

test("migraÃ§Ã£o local preserva perfis, preferÃªncia e RLS", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const raiz = path.resolve(__dirname, "../..");
  const esquema = fs.readFileSync(path.join(raiz, "backend/migrations/20261101_inicial.sql"), "utf8");
  const migracao = fs.readFileSync(path.join(raiz, "backend/migrations/20261128_preferencia_whatsapp.sql"), "utf8");
  await db.exec("create schema auth; create table auth.users (id uuid primary key)");
  await db.exec(esquema);
  const criar = `with u as (insert into auth.users values (gen_random_uuid()) returning id)
    insert into workers (id, nome, email, telefone, categorias)
    select id, 'Pessoa fictÃ­cia', 'teste@example.invalid', '16000000000', array['manutencao_residencial'] from u
    returning id`;
  const antigo = (await db.query(criar)).rows[0].id;
  await db.exec(migracao);
  await db.query(criar);
  const opcoes = "select prefere_whatsapp from workers";
  const { rows } = await db.query(opcoes);
  assert.equal(rows.length, 2);
  for (const row of rows) assert.deepEqual(row, { prefere_whatsapp: false });
  await db.query("update workers set prefere_whatsapp = true where id = $1", [antigo]);
  await db.exec(migracao);
  assert.deepEqual((await db.query(opcoes + " where id = $1", [antigo])).rows[0],
    { prefere_whatsapp: true });

  const areas = fs.readFileSync(path.join(raiz, "backend/migrations/20261130_areas_servico_trabalhador.sql"), "utf8");
  await db.query(`insert into worker_services (trabalhador_id, categoria, subcategoria, titulo)
    values ($1, 'manutencao_residencial', 'eletrica', 'Troca de tomada'), ($1, 'manutencao_residencial', 'hidraulica', 'Torneira')`, [antigo]);
  await db.exec(areas);
  const listar = "select id, subcategorias from workers order by subcategorias";
  const depois = (await db.query(listar)).rows;
  assert.deepEqual(depois.find(r => r.id === antigo).subcategorias, ["eletrica", "hidraulica"]);
  assert.deepEqual(depois.find(r => r.id !== antigo).subcategorias, []);
  await db.query("update workers set subcategorias = array['eletrica'] where id = $1", [antigo]);
  await db.exec(areas);
  assert.deepEqual((await db.query("select subcategorias from workers where id = $1", [antigo])).rows[0].subcategorias, ["eletrica"]);
  await db.exec("create role service_role; create role anon; create role authenticated; create function auth.uid() returns uuid language sql as $$select nullif(current_setting('app.test_uid', true),'')::uuid$$");
  await db.exec(fs.readFileSync(path.join(raiz, "backend/migrations/20261201_seguranca.sql"), "utf8").replace(/^\uFEFF/, ""));
  await assert.rejects(db.query("insert into contractors (id,nome,email,telefone) values ($1,'Teste','a@b.c','0')", [antigo]), { code: "23505" });
  await db.exec("set role anon");
  const mural = await db.query("select * from mural('','eletrica','tomada',0)");
  assert.equal(mural.rows.length, 1);
  assert.equal(mural.rows[0].telefone, undefined);
  assert.equal(mural.rows[0].email, undefined);
  await db.exec("reset role");
  await db.query("select set_config('app.test_uid',$1,false)", [antigo]);
  await db.exec("set role authenticated");
  assert.deepEqual((await db.query("select id from workers")).rows, [{ id: antigo }]);
  await db.exec("reset role");
  await db.exec("create role visitante; grant select on workers to visitante; set role visitante");
  assert.equal((await db.query("select id from workers")).rows.length, 0);
  await db.exec("reset role");

  const realtime = fs.readFileSync(path.join(raiz, "backend/migrations/20261202_realtime_indices.sql"), "utf8").replace(/^\uFEFF/, "");
  await db.exec(realtime);
  await db.exec(realtime);
  const indices = await db.query(
    "select indexname from pg_indexes where schemaname = 'public' and indexname in ('idx_service_requests_contratante_criado','idx_service_requests_trabalhador_criado','idx_messages_solicitacao_criado') order by indexname"
  );
  assert.equal(indices.rows.length, 3);

  await t.test("migração de contatos preserva os números de cadastro e a leitura do próprio perfil", async () => {
    const contatos = fs.readFileSync(path.join(raiz, "backend/migrations/20261204_contatos_trabalhador.sql"), "utf8");
    await db.exec(contatos);
    const consulta = "select telefone, contato_telefone, contato_whatsapp, contato_instagram, contato_facebook from workers where id = $1";
    assert.deepEqual((await db.query(consulta, [antigo])).rows, [{
      telefone: "16000000000", contato_telefone: null, contato_whatsapp: null, contato_instagram: null, contato_facebook: null,
    }]);
    const whatsapp = { valor: "16988887777", publico: false };
    await db.query("update workers set contato_whatsapp = $2 where id = $1", [antigo, whatsapp]);
    await db.exec(contatos);

    await db.exec("set role anon");
    await assert.rejects(db.query(consulta, [antigo]), { code: "42501" });
    const [resumo] = (await db.query("select * from mural('','eletrica','tomada',0)")).rows;
    assert.equal(resumo.contato_whatsapp, undefined);
    await db.exec("reset role");

    const outro = (await db.query("select id from workers where id <> $1", [antigo])).rows[0].id;
    await db.query("select set_config('app.test_uid',$1,false)", [outro]);
    await db.exec("set role authenticated");
    assert.deepEqual((await db.query(consulta, [antigo])).rows, []);
    await db.query("select set_config('app.test_uid',$1,false)", [antigo]);
    assert.deepEqual((await db.query(consulta, [antigo])).rows[0].contato_whatsapp, whatsapp);
    await db.exec("reset role");
  });

  await t.test("presença registra apenas a conta autenticada e limita gravações repetidas", async () => {
    const presenca = fs.readFileSync(path.join(raiz, "backend/migrations/20261203_presenca.sql"), "utf8");
    await db.exec(presenca);
    const [morador, semPerfil] = (await db.query("insert into auth.users values (gen_random_uuid()), (gen_random_uuid()) returning id")).rows;
    await db.query("insert into contractors (id,nome,email,telefone) values ($1,'Morador','morador@example.invalid','0')", [morador.id]);
    await db.exec("set role anon");
    await assert.rejects(db.query("select registrar_presenca()"), { code: "42501" });
    await db.exec("reset role");

    async function registrar(id) {
      await db.query("select set_config('app.test_uid',$1,false)", [id]);
      await db.exec("set role authenticated");
      await db.query("select registrar_presenca()");
      await db.exec("reset role");
    }

    await registrar(semPerfil.id);
    await registrar(morador.id);
    await registrar(antigo);
    const obter = () => db.query("select * from user_presence order by user_id").then(({ rows }) => rows);
    const primeira = await obter();
    assert.deepEqual(primeira.map(p => p.user_id).sort(), [antigo, morador.id].sort());
    await registrar(antigo);
    assert.deepEqual(await obter(), primeira);
    await db.query("update user_presence set ultimo_sinal_em = now() - interval '30 seconds' where user_id = $1", [antigo]);
    await registrar(antigo);
    const renovada = (await obter()).find(r => r.user_id === antigo);
    assert.ok(Date.parse(renovada.ultimo_sinal_em) >= Date.parse(primeira.find(r => r.user_id === antigo).ultimo_sinal_em));

    await db.exec("set role authenticated");
    await assert.rejects(db.query("select * from user_presence"), { code: "42501" });
    await assert.rejects(db.query("update user_presence set ultimo_sinal_em = now()"), { code: "42501" });
    await db.exec("reset role");
    await db.query("delete from auth.users where id = $1", [morador.id]);
    assert.deepEqual((await obter()).map(p => p.user_id), [antigo]);
  });
});
