const { Pool, neonConfig } = require('@neondatabase/serverless');
neonConfig.webSocketConstructor = require('ws'); // needed on Node 18-21; harmless on 22+
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');
const sm = new SecretsManagerClient({});
let pool; // reused while the Lambda stays warm

async function getPool() {
if (pool) return pool;
const out = await sm.send(new GetSecretValueCommand({ SecretId: process.env.DB_SECRET_ID }));
pool = new Pool({ connectionString: out.SecretString, max: 2 }); // TLS is always on
return pool;
}
module.exports = { getPool };