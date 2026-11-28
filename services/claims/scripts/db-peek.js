const { getSql } = require('../db/pool');

(async () => {
  const sql = await getSql();
  console.log('CATEGORIES');
  console.log(await sql.query('SELECT id, name, max_amount, active FROM categories ORDER BY name'));
  console.log('USERS (public view)');
  console.log(await sql.query('SELECT * FROM users_public LIMIT 10'));
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});