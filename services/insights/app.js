const express = require('express');
const cors = require('cors');
const { requestLogger } = require('@g27/shared/logger');
const { authenticate } = require('@g27/shared/auth');
const { errorHandler } = require('@g27/shared/errors');
const { securityHeaders } = require('@g27/shared/security');

const app = express();
app.disable('x-powered-by');               // don't tell attackers we use Express
app.use(securityHeaders);                   // nosniff, no framing, no caching
const origins = (process.env.CORS_ORIGINS || '').split(',');
app.use(cors({ origin: origins, methods: ['GET', 'POST', 'PUT'] }));
app.use(express.json({ limit: '10kb' }));   // small JSON bodies only
app.use((req, res, next) =>                 // POST/PUT must send JSON, else 415
  ['POST', 'PUT'].includes(req.method) && !req.is('application/json')
    ? res.status(415).json({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Use JSON' } })
    : next());
app.use(requestLogger);                     // one JSON log line per request

// Public health check: no login, no data
app.get('/api/insights/health', (req, res) => res.status(200).json({ service: 'insights', status: 'ok' }));

app.use('/api', authenticate);              // every route below needs a valid token (401)
app.use('/api/insights', require('./routes/reports'));
app.use(errorHandler);                      // turns errors into { error: { code, message } }
module.exports = app;