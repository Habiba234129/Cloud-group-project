const r = require('express').Router();
const c = require('../controllers/policyController');
const { requireRole } = require('@g27/shared/roles');
r.get('/categories', c.list); // any logged-in user
r.patch('/categories/:id', requireRole('finance'), c.setLimit); // Finance only
module.exports = r;