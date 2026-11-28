const { getSql } = require('../db/pool');

(async () => {
  const sql = await getSql();
  const rows = await sql.query(
    'SELECT current_user AS who, (SELECT count(*)::int FROM claims) AS claims'
  );
  console.log(rows);
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});