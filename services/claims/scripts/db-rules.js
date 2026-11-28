// Prints the database's CHECK rules and column defaults for the Claims tables.
const { getSql } = require('../db/pool');

(async () => {
  const sql = await getSql();

  const checks = await sql`
    SELECT conrelid::regclass AS tbl, pg_get_constraintdef(oid) AS def
    FROM pg_constraint
    WHERE contype = 'c' AND connamespace = 'public'::regnamespace
    ORDER BY 1`;
  console.log('CHECK RULES');
  for (const c of checks) console.log(`  ${c.tbl}: ${c.def}`);

  const defaults = await sql`
    SELECT table_name, column_name, column_default
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_default IS NOT NULL
      AND table_name IN ('claims', 'claim_items', 'receipts')
    ORDER BY 1, 2`;
  console.log('\nDEFAULTS');
  for (const d of defaults) console.log(`  ${d.table_name}.${d.column_name} = ${d.column_default}`);
})().catch((e) => { console.error(e.message); process.exit(1); });