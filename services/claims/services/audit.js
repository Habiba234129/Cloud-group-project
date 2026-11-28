// Audit trail: one record per action, written to DynamoDB.
// The write role may only PutItem here (it cannot edit or delete records).
const crypto = require('crypto');
const { DynamoDBClient, PutItemCommand } = require('@aws-sdk/client-dynamodb');

const db = new DynamoDBClient({ region: 'us-east-1' });
const TABLE = process.env.AUDIT_TABLE || 'g27-claims-audit';

async function record(actorId, action, claimId) {
  try {
    await db.send(new PutItemCommand({
      TableName: TABLE,
      Item: {
        auditId: { S: crypto.randomUUID() },
        at: { S: new Date().toISOString() },
        actorId: { S: String(actorId) },
        action: { S: action },
        claimId: { S: String(claimId) }
      },
      ConditionExpression: 'attribute_not_exists(auditId)'
    }));
  } catch (error) {
    console.error('audit write failed:', error.message);
  }
}

module.exports = { record };