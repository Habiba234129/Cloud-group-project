const jwt = require('jsonwebtoken');
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');
const sm = new SecretsManagerClient({}); let secret;
async function getSecret() {
    if (!secret) secret = (await sm.send(new GetSecretValueCommand({ SecretId:process.env.JWT_SECRET_ID }))).SecretString;
    return secret;
}
async function authenticate(req, res, next) {
    if (req.method ==='OPTIONS') return next();
    const [type, token] = (req.headers.authorization || '').split(' ');
    if (type !== 'Bearer' || !token)
        return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Log in first'} 
    });
    try {
        const p = jwt.verify(token, await getSecret(), { algorithms: ['HS256'] });
        req.user = { id: p.sub, role: p.role, teamId: p.teamId };
        next();
} catch { res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Invalid or expired token' } }); }
}
module.exports = { authenticate, getSecret };