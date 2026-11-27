const { randomUUID } = require('crypto');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, QueryCommand, UpdateCommand } = require ('@aws-sdk/lib-dynamodb');
const { getPool } = require('@g27/shared/db');
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.NOTIFICATIONS_TABLE; // G27Notifications
async function notify(userId, claimId, type, message) {
const now = new Date();
await ddb.send(new PutCommand({ TableName: TABLE, Item: {
userId, sk:`${now.toISOString()}#${randomUUID()}`, claimId, type, message: String(message).slice(0, 200), read: false,
expiresAt: Math.floor(now.getTime() / 1000) + 90 * 24 * 3600 } }));
}
async function notifyApprover(claimId) { // called by g27-claims-fn on submit
const pool = await getPool();
const { rows } = await pool.query(`SELECT current_approver_id, routing, round FROM claims WHERE id = $1 AND status = $2`, [claimId, 'submitted']);
if (!rows[0]) return; // claim not found or not submitted
if (rows[0].routing === 'standard' && rows[0].current_approver_id)
    return notify(rows[0].current_approver_id, claimId, 'SUBMITTED',`New claim to review (round ${rows[0].round})`);
//finance only: notify every finance user 
const fin = await pool.query(`SELECT id FROM users_public WHERE role ='finance'`);
await Promise.all(fin.rows.map(f => notify(f.id, claimId,'SUBMITTED','New claim for Finance review')));
}
async function listMine(userId) {
const out = await ddb.send(new QueryCommand({ TableName: TABLE,
KeyConditionExpression: 'userId = :u', ExpressionAttributeValues: { ':u': userId },
ScanIndexForward: false, Limit: 50 }));
return out.Items.map(({ userId, expiresAt, ...n }) => ({ id: n.sk, ...n }));
}
async function markRead(userId, id) {  // the key includes userId, so you can only touch your own
try {
await ddb.send(new UpdateCommand({ TableName: TABLE, Key: { userId, sk: id },
UpdateExpression: 'SET #r = :t', ConditionExpression: 'attribute_exists(sk)',
ExpressionAttributeNames: { '#r': 'read' }, ExpressionAttributeValues: { ':t': true }
}));
return true;
} catch (e) { if (e.name === 'ConditionalCheckFailedException') return false; throw e; }
// → 404
}
module.exports = { notify, notifyApprover, listMine, markRead };

