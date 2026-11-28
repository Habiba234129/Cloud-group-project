// scripts/password-sql.js  (LOCAL ONLY): gives the test users a real login password.
// Prints one UPDATE with a bcrypt hash. Paste the output into the Neon SQL Editor (as neondb_owner).
// Usage:  TEST_PASSWORD='choose-one' node scripts/password-sql.js
// The password itself is never written to a file; the hash is only printed.
const bcrypt = require('bcryptjs');
const pw = process.env.TEST_PASSWORD || '';
if (pw.length < 10) { console.error('Set TEST_PASSWORD (at least 10 characters).'); process.exit(1); }
const hash = bcrypt.hashSync(pw, 10);
console.log(`UPDATE users SET password_hash = '${hash}' WHERE email LIKE '%@test.g27';`);
console.log("SELECT email, role, left(password_hash, 7) AS hash_start FROM users WHERE email LIKE '%@test.g27' ORDER BY email;");
