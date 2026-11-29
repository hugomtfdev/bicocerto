const { test } = require("node:test");
const assert = require("node:assert/strict");
const { setupPostDatabase } = require("./fixtures/service-post-db.cjs");

const privateTables = [
  "service_post_rate_limits", "service_request_contact", "service_request_media",
  "service_request_proposals", "service_request_reports", "worker_form_drafts", "worker_media",
];

const backendFunctions = [
  "accept_service_post_proposal", "change_service_post", "change_service_post_media",
  "commit_worker_form", "consume_service_post_action", "create_service_post_draft",
  "prepare_service_post_cleanup", "prepare_worker_form_cleanup", "report_service_post",
  "reserve_service_post_media", "reserve_worker_media", "save_worker_form_draft",
  "send_service_post_proposal", "service_post_contact", "worker_matches_service_post",
];
const triggerFunctions = ["advance_worker_revision", "enforce_single_profile"];

for (const automaticGrants of [true, false]) {
  const setting = automaticGrants ? "enabled" : "disabled";
  test("feature privileges with Supabase automatic Data API grants " + setting, async t => {
    const { db } = await setupPostDatabase({ automaticDataApiGrants: automaticGrants });
    t.after(() => db.close());

    const tableRights = (await db.query(`
      select c.relname as name, c.relrowsecurity as rls,
        has_table_privilege('service_role', c.oid, 'select') and
        has_table_privilege('service_role', c.oid, 'insert') and
        has_table_privilege('service_role', c.oid, 'update') and
        has_table_privilege('service_role', c.oid, 'delete') as backend_crud,
        has_table_privilege('anon', c.oid, 'select,insert,update,delete,truncate,references,trigger') as anon_access,
        has_table_privilege('authenticated', c.oid, 'select,insert,update,delete,truncate,references,trigger') as member_access
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = any($1::text[]) order by c.relname
    `, [privateTables])).rows;
    assert.deepEqual(tableRights, privateTables.map(name =>
      ({ name, rls: true, backend_crud: true, anon_access: false, member_access: false })));

    const functionNames = [...backendFunctions, ...triggerFunctions].sort();
    const functionRights = (await db.query(`
      select p.proname as name, has_function_privilege('service_role', p.oid, 'execute') as backend_execute,
        has_function_privilege('anon', p.oid, 'execute') as anon_execute,
        has_function_privilege('authenticated', p.oid, 'execute') as member_execute
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = any($1::text[]) order by p.proname
    `, [functionNames])).rows;
    assert.deepEqual(functionRights.map(({ name }) => name), functionNames);
    for (const rights of functionRights) {
      assert.equal(rights.anon_execute, false, rights.name);
      assert.equal(rights.member_execute, false, rights.name);
      if (backendFunctions.includes(rights.name)) assert.equal(rights.backend_execute, true, rights.name);
    }
  });
}
