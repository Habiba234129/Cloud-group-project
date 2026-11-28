// DEVELOPMENT ONLY: makes 1-hour test tokens for the seeded users in db/insights-seed.sql,
// signed with the JWT secret from Secrets Manager (Floci). Never used in production.
const jwt = require('jsonwebtoken');
const { getSecret } = require('@g27/shared/auth');

const users = {
  FIN:      { sub: 'b0000000-0000-4000-8000-000000000001', role: 'finance' },                                                // Mona Finance
  FIN2:     { sub: 'b0000000-0000-4000-8000-000000000002', role: 'finance' },                                                // Karim Finance
  MGR:      { sub: 'b0000000-0000-4000-8000-000000000003', role: 'manager', teamId: 'a0000000-0000-4000-8000-000000000001' }, // Sara, Sales
  MGR_ENG:  { sub: 'b0000000-0000-4000-8000-000000000004', role: 'manager', teamId: 'a0000000-0000-4000-8000-000000000002' }, // Omar, Engineering
  MGR_NONE: { sub: 'b0000000-0000-4000-8000-000000000008', role: 'manager' },                                                // Hana, no team
  EMP:      { sub: 'b0000000-0000-4000-8000-000000000005', role: 'employee', teamId: 'a0000000-0000-4000-8000-000000000001' } // Ali
};

(async () => {
  const secret = await getSecret();
  for (const [name, payload] of Object.entries(users)) {
    console.log(`export ${name}=${jwt.sign(payload, secret, { algorithm: 'HS256', expiresIn: '1h' })}`);
  }
  console.log(`export BAD=${jwt.sign(users.FIN, 'a-wrong-secret-a-wrong-secret-123', { algorithm: 'HS256' })}`);
})();