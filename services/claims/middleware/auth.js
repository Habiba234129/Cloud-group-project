// Login and role checks. The user's identity comes ONLY from the signed token,
// never from the request body, so nobody can pretend to be someone else.
// Signing key: .env JWT_SECRET on your laptop, Secrets Manager (g27/jwt-key) in Lambda.
const jwt = require('jsonwebtoken');
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

const ROLES = ['employee', 'manager', 'finance', 'admin'];
let cachedKey;

async function getKey() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (cachedKey) return cachedKey;
  const client = new SecretsManagerClient({ region: 'us-east-1' });
  const out = await client.send(new GetSecretValueCommand({
    SecretId: process.env.JWT_SECRET_ID || 'g27/jwt-key'
  }));
  cachedKey = out.SecretString;
  return cachedKey;
}

function deny(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return deny(res, 401, 'UNAUTHENTICATED', 'Login required.');
  }

  let key;
  try {
    key = await getKey();
  } catch (error) {
    console.error('Could not load signing key:', error.message);
    return deny(res, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
  }

  try {
    const claims = jwt.verify(token, key, { algorithms: ['HS256'] });
    if (!claims.sub || !ROLES.includes(claims.role)) throw new Error('bad claims');
    req.user = { id: claims.sub, role: claims.role, email: claims.email };
    return next();
  } catch {
    return deny(res, 401, 'UNAUTHENTICATED', 'Invalid or expired token.');
  }
}

function requireRole(...allowed) {
  return (req, res, next) =>
    allowed.includes(req.user.role)
      ? next()
      : deny(res, 403, 'FORBIDDEN', 'You do not have permission for this action.');
}

module.exports = { requireAuth, requireRole };