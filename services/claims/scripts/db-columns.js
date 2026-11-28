// Prints the tables/columns the database exposes to g27_claims, and what it may do with them.
const { getSql } = require('../db/pool');

(async () => {
  const sql = await getSql();

  const cols = await sql`
    SELECT table_name, column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position`;
  const byTable = {};
  for (const c of cols) {
    (byTable[c.table_name] ||= []).push(
      `${c.column_name} ${c.data_type}${c.is_nullable === 'NO' ? ' NOT NULL' : ''}`
    );
  }
  for (const [table, list] of Object.entries(byTable)) {
    console.log(`\n${table}\n  ${list.join('\n  ')}`);
  }

  const grants = await sql`
    SELECT table_name, privilege_type
    FROM information_schema.role_table_grants
    WHERE grantee = current_user AND table_schema = 'public'
    ORDER BY table_name, privilege_type`;
  console.log('\nGRANTS for g27_claims');
  const g = {};
  for (const r of grants) (g[r.table_name] ||= []).push(r.privilege_type);
  for (const [table, list] of Object.entries(g)) console.log(`  ${table}: ${list.join(', ')}`);
})().catch((e) => { console.error(e.message); process.exit(1); });