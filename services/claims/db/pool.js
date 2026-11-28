// Gets the database login from Secrets Manager (never from a file or code),
// then talks to Neon over HTTPS.
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');
const { neon } = require('@neondatabase/serverless');

let cached;

async function getSql() {
  if (cached) return cached;
  const client = new SecretsManagerClient({ region: 'us-east-1' });
  const out = await client.send(new GetSecretValueCommand({
    SecretId: process.env.DB_SECRET_ID || 'g27/db/claims'
  }));
  cached = neon(out.SecretString);
  return cached;
}

module.exports = { getSql };