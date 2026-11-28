// scripts/test-tokens.js  (LOCAL TESTING ONLY)
// Writes tests/.env with 2-hour test tokens for the 6 Step 12 test users.
// tests/approvals.http reads them with {{$dotenv TOKEN_...}}, so no token is ever written in the .http file.
// Run from the repo root:  node --env-file=.env scripts/test-tokens.js
const fs = require('fs');
const jwt = require('jsonwebtoken');
if (!process.env.JWT_SECRET) { console.error('JWT_SECRET missing: run with --env-file=.env'); process.exit(1); }
const teamA = '10000000-0000-4000-8000-000000000001';
const teamB = '10000000-0000-4000-8000-000000000010';
const users = {
  TOKEN_FINANCE:    ['10000000-0000-4000-8000-000000000002', 'finance',  teamA],
  TOKEN_MANAGER:    ['10000000-0000-4000-8000-000000000003', 'manager',  teamA],
  TOKEN_EMPLOYEE:   ['10000000-0000-4000-8000-000000000004', 'employee', teamA],
  TOKEN_MANAGER_B:  ['10000000-0000-4000-8000-000000000005', 'manager',  teamB],
  TOKEN_SENIOR:     ['10000000-0000-4000-8000-000000000006', 'manager',  teamA],
  TOKEN_EMPLOYEE_B: ['10000000-0000-4000-8000-000000000007', 'employee', teamB],
};
const lines = Object.entries(users).map(([k, [sub, role, teamId]]) =>
  `${k}=${jwt.sign({ sub, role, teamId }, process.env.JWT_SECRET, { expiresIn: '2h' })}`);
fs.writeFileSync('tests/.env', '# TEST TOKENS, 2 hours. NEVER COMMIT THIS FILE.\n' + lines.join('\n') + '\n');
console.log('tests/.env written (6 tokens, valid 2 hours). Do NOT commit it.');
