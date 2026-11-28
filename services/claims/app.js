// The Express app: middleware + routes of the Claims service.
// It does NOT start a server. Two files use it:
//   server.js  -> runs it on your PC (npm run dev)
//   lambda.js  -> runs it on AWS Lambda
require('dotenv').config({ quiet: true });

const express = require('express');
const cors = require('cors');
const claimRoutes = require('./routes/claims');

const app = express();

// Log every request (method and path only, never bodies or tokens)
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
});

// Allowed frontend origins come from the environment (comma-separated)
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:8080')
  .split(',')
  .map((origin) => origin.trim());

app.use(cors({
  origin: allowedOrigins
}));

// Parse JSON bodies
app.use(express.json({ limit: '3mb' }));

// Some API Gateway emulators hand Lambda the body as raw bytes or base64 text.
// serverless-http then leaves it as a Buffer/string that express.json() skipped.
// Turn it into an object here.
app.use((req, res, next) => {
  if (Buffer.isBuffer(req.body) || typeof req.body === 'string') {
    const text = req.body.toString('utf8').trim();
    const decoded = /^[A-Za-z0-9+/=\s]+$/.test(text) && !text.startsWith('{')
      ? Buffer.from(text, 'base64').toString('utf8')
      : text;
    try {
      req.body = decoded ? JSON.parse(decoded) : {};
    } catch {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Request body is not valid JSON.' }
      });
    }
  }
  if (req.body === undefined || req.body === null) req.body = {};
  next();
});

// Root route: tells a person who opens the API in a browser where to go
app.get('/', (req, res) => {
  res.status(200).json({
    name: 'Claims API',
    endpoints: ['/api/health', '/api/claims']
  });
});

// Health check: proves the deployment is running without touching the database.
// AWS sets AWS_LAMBDA_FUNCTION_NAME inside every Lambda function,
// so runtime is "lambda" in the cloud and "pc" on your laptop.
app.get('/api/health', (req, res) => {
  const runtime = process.env.AWS_LAMBDA_FUNCTION_NAME ? 'lambda' : 'pc';
  res.status(200).json({ status: 'ok',
    environment: process.env.NODE_ENV || 'development', runtime });
});

// Claim routes (login and employee role required)
app.use('/api/claims', claimRoutes);

// Route not found
app.use((req, res) => {
  res.status(404).json({
    error: { code: 'ROUTE_NOT_FOUND', message: 'Route not found.' }
  });
});

// Central error handler
app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Request body is not valid JSON.' }
    });
  }
  console.error(error);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' }
  });
});

module.exports = app;