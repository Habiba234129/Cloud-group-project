// Asks the FX function for a rate. Only the write function's role may invoke it.
const { LambdaClient, InvokeCommand } = require('@aws-sdk/client-lambda');

const client = new LambdaClient({ region: 'us-east-1' });
const FX_FUNCTION = process.env.FX_FUNCTION || 'g27-claims-fx-fn';

async function getRate(currency) {
  const out = await client.send(new InvokeCommand({
    FunctionName: FX_FUNCTION,
    Payload: Buffer.from(JSON.stringify({ currency }))
  }));
  if (out.FunctionError) throw new Error('fx function failed');
  const body = JSON.parse(Buffer.from(out.Payload).toString('utf8'));
  if (body.error || typeof body.rateToEgp !== 'number') throw new Error('fx function returned no rate');
  return { rate: body.rateToEgp, source: body.source };
}

module.exports = { getRate };