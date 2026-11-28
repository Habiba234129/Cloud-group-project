const r = require('express').Router();
const c = require('../controllers/reportController');
const { requireRole } = require('@g27/shared/roles');

r.get('/spend', requireRole('manager', 'finance'), c.spend);   // employees get 403

module.exports = r;