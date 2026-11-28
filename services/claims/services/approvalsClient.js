// Tells the Approvals function that a claim was submitted.
// Best effort: if Approvals is down, the submit still succeeds.
const { LambdaClient, InvokeCommand } = require('@aws-sdk/client-lambda');

const client = new LambdaClient({ region: 'us-east-1' });
const APPROVALS_FUNCTION = process.env.APPROVALS_FUNCTION || 'g27-approvals-fn';

async function notifyApprover(claimId) {
  try {
    const out = await client.send(new InvokeCommand({
      FunctionName: APPROVALS_FUNCTION,
      Payload: Buffer.from(JSON.stringify({ internal: 'notifyApprover', claimId }))
    }));
    if (out.FunctionError) console.error('approvals notify failed:', out.FunctionError);
  } catch (error) {
    console.error('approvals notify failed:', error.message);
  }
}

module.exports = { notifyApprover };