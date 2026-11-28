// Login throttle without account lockout: one counter per email#ip, 15-minute window (DynamoDB TTL cleans up).
// After 5 failures that email+IP pair gets 429; the real user on another network can still log in.
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, GetCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.ATTEMPTS_TABLE || 'G27LoginAttempts';
const MAX_FAILURES = 5;
const WINDOW_S = 15 * 60;
const now = () => Math.floor(Date.now() / 1000);

async function check(pk) {
  try {
    const { Item } = await ddb.send(new GetCommand({ TableName: TABLE, Key: { pk } }));
    if (!Item || Item.expiresAt <= now()) return { failures: 0, fresh: true };   // TTL deletion can lag, so check the time too
    return { failures: Item.failures || 0, fresh: false };
  } catch (e) {                            // fail open: API Gateway throttling still protects the route
    console.error(JSON.stringify({ level: 'warn', msg: 'attempt check failed' }));
    return { failures: 0, fresh: false, broken: true };
  }
}
const blocked = (state) => state.failures >= MAX_FAILURES;

async function recordFailure(pk, state) {
  if (state.broken) return;
  try {
    await ddb.send(new UpdateCommand(state.fresh
      ? { TableName: TABLE, Key: { pk }, UpdateExpression: 'SET failures = :one, expiresAt = :exp',
          ExpressionAttributeValues: { ':one': 1, ':exp': now() + WINDOW_S } }
      : { TableName: TABLE, Key: { pk }, UpdateExpression: 'ADD failures :one',
          ExpressionAttributeValues: { ':one': 1 } }));
  } catch (e) { console.error(JSON.stringify({ level: 'warn', msg: 'attempt record failed' })); }
}

async function reset(pk, state) {
  if (state.fresh || state.broken) return;
  try {
    await ddb.send(new UpdateCommand({ TableName: TABLE, Key: { pk }, UpdateExpression: 'SET failures = :zero',
      ExpressionAttributeValues: { ':zero': 0 } }));
  } catch (e) { console.error(JSON.stringify({ level: 'warn', msg: 'attempt reset failed' })); }
}
module.exports = { check, blocked, recordFailure, reset };
