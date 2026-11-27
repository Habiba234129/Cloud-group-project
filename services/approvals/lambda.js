const serverless = require('serverless-http');
const app = require('./app');
const { notifyApprover } = require('./services/notificationService');
const http = serverless(app);
module.exports.handler = async (event, context) => {
// Internal call from g27-claims-fn (allowed only by IAM lambda:InvokeFunction).
// API Gateway events never have a top-level "internal" field, so the browser cannot reach
if (event && event.internal === 'notifyApprover') {
    await notifyApprover(event.claimId);
    return { ok: true };
}
return http(event, context);
};