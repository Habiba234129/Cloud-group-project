// Idempotency: a repeated request with the same Idempotency-Key gets the first answer back.
// DynamoDB's conditional write makes "first request wins" safe even if two arrive together.
const { DynamoDBClient, PutItemCommand, GetItemCommand, UpdateItemCommand } = require('@aws-sdk/client-dynamodb');

const db = new DynamoDBClient({ region: 'us-east-1' });
const TABLE = process.env.IDEMPOTENCY_TABLE || 'g27-claims-idempotency';
const CLIENT_KEY = /^[A-Za-z0-9_-]{8,64}$/;
const TTL_SECONDS = 24 * 60 * 60;
const nowSeconds = () => Math.floor(Date.now() / 1000);

async function begin(key) {
  try {
    await db.send(new PutItemCommand({
      TableName: TABLE,
      Item: { key: { S: key }, status: { S: 'in_progress' }, expiresAt: { N: String(nowSeconds() + TTL_SECONDS) } },
      ConditionExpression: 'attribute_not_exists(#k)',
      ExpressionAttributeNames: { '#k': 'key' }
    }));
    return { state: 'new' };
  } catch (error) {
    if (error.name !== 'ConditionalCheckFailedException') throw error;
  }

  const got = await db.send(new GetItemCommand({ TableName: TABLE, Key: { key: { S: key } }, ConsistentRead: true }));
  const item = got.Item;
  if (item && item.status.S === 'done') {
    return { state: 'replay', statusCode: Number(item.statusCode.N), body: item.body.S };
  }
  if (item && item.status.S === 'failed') {
    // The first attempt hit a server error: allow one retry to take over.
    try {
      await db.send(new UpdateItemCommand({
        TableName: TABLE,
        Key: { key: { S: key } },
        UpdateExpression: 'SET #s = :p',
        ConditionExpression: '#s = :f',
        ExpressionAttributeNames: { '#s': 'status' },
        ExpressionAttributeValues: { ':p': { S: 'in_progress' }, ':f': { S: 'failed' } }
      }));
      return { state: 'new' };
    } catch (error) {
      if (error.name !== 'ConditionalCheckFailedException') throw error;
    }
  }
  return { state: 'in_progress' };
}

async function finish(key, statusCode, body) {
  const failed = statusCode >= 500;
  await db.send(new UpdateItemCommand({
    TableName: TABLE,
    Key: { key: { S: key } },
    UpdateExpression: failed ? 'SET #s = :s' : 'SET #s = :s, statusCode = :c, body = :b',
    ExpressionAttributeNames: { '#s': 'status' },
    ExpressionAttributeValues: failed
      ? { ':s': { S: 'failed' } }
      : { ':s': { S: 'done' }, ':c': { N: String(statusCode) }, ':b': { S: JSON.stringify(body) } }
  }));
}

// Express middleware. Runs after the login check, so req.user is always set.
function idempotent(req, res, next) {
  const clientKey = req.get('Idempotency-Key');
  if (!clientKey) return next();
  if (!CLIENT_KEY.test(clientKey)) {
    return res.status(400).json({ error: { code: 'BAD_IDEMPOTENCY_KEY', message: 'Idempotency-Key must be 8-64 letters, digits, - or _.' } });
  }

  // The key belongs to this user and this exact route.
  const key = `${req.user.id}#${req.method} ${req.baseUrl}${req.path}#${clientKey}`;

  begin(key).then((started) => {
    if (started.state === 'replay') {
      res.set('Idempotent-Replay', 'true');
      return res.status(started.statusCode).type('application/json').send(started.body);
    }
    if (started.state === 'in_progress') {
      return res.status(409).json({ error: { code: 'REQUEST_IN_PROGRESS', message: 'The same request is still being processed.' } });
    }
    const send = res.json.bind(res);
    res.json = (body) => {
      finish(key, res.statusCode, body)
        .catch((error) => console.error('idempotency finish failed:', error.message))
        .finally(() => send(body));
      return res;
    };
    return next();
  }).catch((error) => {
    console.error('idempotency error:', error.message);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' } });
  });
}

module.exports = { idempotent };