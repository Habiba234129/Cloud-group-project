const express = require('express');
const cors = require('cors');
const { requestLogger } = require('@g27/shared/logger');
const { authenticate } = require('@g27/shared/auth');
const { errorHandler } = require('@g27/shared/errors');
const { securityHeaders } = require('@g27/shared/security');
const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);
const origins = (process.env.CORS_ORIGINS || '').split(',');app.use(cors({ origin: origins, methods: ['GET','POST','PATCH'] }));
app.use(express.json({ limit: '10kb' }));
app.use((req, res, next) =>               // non-JSON bodies → 415
  ['POST', 'PATCH'].includes(req.method) && !req.is('application/json')
    ? res.status(415).json({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Use JSON' } })
    : next());
app.use((req, res, next) => {// non-JSON bodies → 415
if (Buffer.isBuffer(req.body)) {
    if (req.body.length > 10240) 
        return res.status(413).json({ 
    error: { code: 'TOO_LARGE', message: 'Body too large' } });
    try { req.body = req.body.length ? JSON.parse(req.body.toString('utf8')) : {}; }
    catch { return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Invalid JSON' } }); }
  }
  next();
});
app.use(requestLogger);
app.use('/api', authenticate); // every route below needs a valid token (401)
app.use('/api/approvals', require('./routes/approvals'));
app.use('/api/claims', require('./routes/history')); // GET /api/claims/:id/decisions
app.use('/api/policy', require('./routes/policy'));
app.use('/api/notifications', require('./routes/notifications'));
app.use(errorHandler);
module.exports = app;