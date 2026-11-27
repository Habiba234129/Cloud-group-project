const { randomUUID } = require('crypto');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
async function audit(userId, event, details = {}) {
    try { await ddb.send(new PutCommand({ TableName: process.env.AUDIT_TABLE,
        Item: { id: randomUUID(), userId, event, details, createdAt: new Date().toISOString() }
})); }
catch (e) { console.error(JSON.stringify({ level: 'warn', msg: 'audit failed', event }));
} // never breaks the request
}
module.exports = { audit };