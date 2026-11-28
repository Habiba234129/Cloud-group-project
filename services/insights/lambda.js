const serverless = require('serverless-http');
const app = require('./app');

// API Gateway sends an event; serverless-http turns it into a normal Express request
module.exports.handler = serverless(app);