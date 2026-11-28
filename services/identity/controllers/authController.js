const auth = require('../services/authService');

function clientIp(req) {
  return req.sourceIp || (req.headers['x-forwarded-for'] || '').split(',')[0].trim()
    || req.socket?.remoteAddress || 'unknown';
}
exports.login = async (req, res, next) => {
  try { res.json(await auth.login(req.body, clientIp(req))); } catch (e) { next(e); }
};
exports.me = async (req, res, next) => {
  try { res.json(await auth.me(req.user.id)); } catch (e) { next(e); }
};
