// services/identity/app.js: the shared login service (Express app, no listen)
const express = require('express');
const cors = require('cors');
const { requestLogger } = require('@g27/shared/logger');
const { errorHandler } = require('@g27/shared/errors');
const { securityHeaders } = require('@g27/shared/security');

const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);
const origins = (process.env.CORS_ORIGINS || '').split(',');
app.use(cors({ origin: origins, methods: ['GET', 'POST'] }));
app.use(express.json({ limit: '2kb' }));
app.use((req, res, next) =>               // non-JSON bodies -> 415
  req.method === 'POST' && !req.is('application/json')
    ? res.status(415).json({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Use JSON' } })
    : next());
app.use((req, res, next) => {             // on Lambda, serverless-http hands Express 5 the body as a Buffer
  if (Buffer.isBuffer(req.body)) {
    if (req.body.length > 2048) return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Body too large' } });
    try { req.body = req.body.length ? JSON.parse(req.body.toString('utf8')) : {}; }
    catch { return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Invalid JSON' } }); }
  }
  next();
});
app.use(requestLogger);                   // one JSON line per request, never the body (no passwords in logs)
app.use('/api/auth', require('./routes/auth'));
app.use(errorHandler);                    // 500 without internal details
module.exports = app;
