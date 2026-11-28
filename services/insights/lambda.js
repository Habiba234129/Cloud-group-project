const serverless = require('serverless-http');
const app = require('./app');
const { checkDate } = require('./services/holidayService');
const { isRealDate } = require('./validation');
const http = serverless(app);

module.exports.handler = async (event, context) => {
  // Internal call from g27-claims-fn (allowed only by IAM lambda:InvokeFunction).
  // API Gateway events never have a top-level "internal" field, so browsers cannot use this.
  if (event && event.internal === 'checkDate') {
    if (!isRealDate(event.date)) return { error: 'date must be YYYY-MM-DD' };
    return checkDate(event.date);
  }
  return http(event, context);
};