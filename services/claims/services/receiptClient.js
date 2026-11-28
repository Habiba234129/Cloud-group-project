// Calls the receipt function. Only the write function's role may invoke it.
const { LambdaClient, InvokeCommand } = require('@aws-sdk/client-lambda');

const client = new LambdaClient({ region: 'us-east-1' });
const RECEIPT_FUNCTION = process.env.RECEIPT_FUNCTION || 'g27-claims-receipt-fn';

async function storeReceipt(userId, claimId, dataBase64) {
  const out = await client.send(new InvokeCommand({
    FunctionName: RECEIPT_FUNCTION,
    Payload: Buffer.from(JSON.stringify({ userId, claimId, dataBase64 }))
  }));
  if (out.FunctionError) throw new Error('receipt function failed');
  return JSON.parse(Buffer.from(out.Payload).toString('utf8'));
}

module.exports = { storeReceipt };