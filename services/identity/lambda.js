// services/identity/lambda.js: API Gateway -> Express. Keeps the caller's IP for the login throttle.
const serverless = require('serverless-http');
const app = require('./app');
module.exports.handler = serverless(app, {
  request(req, event) { req.sourceIp = event?.requestContext?.identity?.sourceIp; },
});
