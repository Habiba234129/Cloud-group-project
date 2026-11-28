const r = require('express').Router();
const { authenticate } = require('@g27/shared/auth');
const c = require('../controllers/authController');
r.post('/login', c.login);                // public: email + password -> JWT
r.get('/me', authenticate, c.me);         // needs a valid token
module.exports = r;
