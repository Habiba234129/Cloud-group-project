// FX adapter: returns how many EGP one unit of a currency is worth.
// Order: 24h cache (DynamoDB) -> live rate service -> built-in fallback.
const { DynamoDBClient, GetItemCommand, PutItemCommand } = require('@aws-sdk/client-dynamodb');

const db = new DynamoDBClient({ region: 'us-east-1' });
const TABLE = process.env.FX_TABLE || 'g27-claims-fx-cache';
const ALLOWED = ['USD', 'EUR', 'GBP', 'SAR', 'AED'];
// Rough placeholder rates, used only when the live service is down.
const FALLBACK = { USD: 50, EUR: 54, GBP: 63, SAR: 13.3, AED: 13.6 };
const TTL_SECONDS = 24 * 60 * 60;

async function fetchLive(currency) {
  const res = await fetch(`https://open.er-api.com/v6/latest/${currency}`, {
    signal: AbortSignal.timeout(3000)
  });
  if (!res.ok) throw new Error(`rate service status ${res.status}`);
  const body = await res.json();
  const rate = body.rates && body.rates.EGP;
  if (typeof rate !== 'number' || rate <= 0) throw new Error('bad rate in response');
  return rate;
}

exports.handler = async (event) => {
  const currency = String((event && event.currency) || '').toUpperCase();

  if (currency === 'EGP') return { currency, rateToEgp: 1, source: 'identity' };
  if (!ALLOWED.includes(currency)) return { error: 'UNSUPPORTED_CURRENCY' };

  const now = Math.floor(Date.now() / 1000);
  const cached = await db.send(new GetItemCommand({
    TableName: TABLE,
    Key: { currency: { S: currency } }
  }));
  if (cached.Item && Number(cached.Item.expiresAt.N) > now) {
    return { currency, rateToEgp: Number(cached.Item.rate.N), source: 'cache' };
  }

  try {
    const rate = await fetchLive(currency);
    await db.send(new PutItemCommand({
      TableName: TABLE,
      Item: {
        currency: { S: currency },
        rate: { N: String(rate) },
        expiresAt: { N: String(now + TTL_SECONDS) }
      }
    }));
    return { currency, rateToEgp: rate, source: 'live' };
  } catch (error) {
    console.error('live rate failed:', error.message);
    return { currency, rateToEgp: FALLBACK[currency], source: 'fallback' };
  }
};