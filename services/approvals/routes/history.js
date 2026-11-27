const r = require('express').Router();
const c = require('../controllers/approvalsController');
r.get('/:id/decisions', c.history); // GET /api/claims/:id/decisions, access is checked in the service
module.exports = r;