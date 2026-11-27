// Login and role checks. The user's identity comes ONLY from the signed token,
// never from the request body, so nobody can pretend to be someone else.
const jwt = require('jsonwebtoken');

const ROLES = ['employee', 'manager', 'finance', 'admin'];

function deny(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return deny(res, 401, 'UNAUTHENTICATED', 'Login required.');
  }
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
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