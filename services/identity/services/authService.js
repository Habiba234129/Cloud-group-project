// Login: check the bcrypt password hash in Neon, then sign the same JWT every service verifies.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getPool } = require('@g27/shared/db');
const { getSecret } = require('@g27/shared/auth');
const { httpError } = require('@g27/shared/errors');
const { audit } = require('@g27/shared/audit');
const attempts = require('./attemptService');

// Compared when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);
const badLogin = () => httpError(401, 'INVALID_LOGIN', 'Wrong email or password');   // same message for both cases
const emailTag = (email) => crypto.createHash('sha256').update(email).digest('hex').slice(0, 12);   // no email in logs

async function login(body, ip) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!email || email.length > 255 || !password || password.length > 128)
    throw httpError(400, 'VALIDATION_ERROR', 'Email and password are required');

  const pk = `${email}#${ip}`;
  const state = await attempts.check(pk);
  if (attempts.blocked(state))
    throw httpError(429, 'TOO_MANY_ATTEMPTS', 'Too many failed logins. Try again in 15 minutes');

  const pool = await getPool();
  const { rows } = await pool.query(
    'SELECT id, role, team_id, password_hash, active FROM users WHERE lower(email) = $1', [email]);
  const u = rows[0];
  const ok = await bcrypt.compare(password, u && u.active ? u.password_hash : DUMMY_HASH);
  if (!u || !u.active || !ok) {
    await attempts.recordFailure(pk, state);
    console.log(JSON.stringify({ t: new Date().toISOString(), event: 'LOGIN_FAILED', account: emailTag(email), ip }));
    throw badLogin();
  }

  await attempts.reset(pk, state);
  const token = jwt.sign({ sub: u.id, role: u.role, teamId: u.team_id }, await getSecret(),
    { algorithm: 'HS256', expiresIn: '1h' });
  await audit(u.id, 'LOGIN_SUCCESS', {});
  return { token, expiresIn: 3600, user: { id: u.id, role: u.role, teamId: u.team_id } };
}

async function me(id) {
  const pool = await getPool();
  const { rows } = await pool.query(
    'SELECT id, email, name, role, team_id AS "teamId" FROM users_public WHERE id = $1 AND active', [id]);
  if (!rows[0]) throw httpError(404, 'NOT_FOUND', 'User not found');
  return rows[0];
}
module.exports = { login, me };
