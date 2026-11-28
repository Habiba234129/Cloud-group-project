require('dotenv').config({ quiet: true });
const jwt = require('jsonwebtoken');

const [id = 'emp-1', role = 'employee'] = process.argv.slice(2);
const token = jwt.sign(
  { sub: id, role, email: `${id}@example.com` },
  process.env.JWT_SECRET,
  { algorithm: 'HS256', expiresIn: '1h' }
);
console.log(token);
