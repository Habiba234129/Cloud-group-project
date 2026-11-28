const r = require('express').Router();
const c = require('../controllers/approvalController');
const {requireRole} = require('@g27/shared/roles');
r.get('/', requireRole('manager','finance'), c.queue); // GET /api/approvals
r.post('/:id/decisions', requireRole('manager','finance'), c.decide); // POST /api/approvals/:id/decision
r.patch('/:id/reimbursement', requireRole('finance'), c.reimburse); // PATCH /api/approvals/:id/reimbursement
module.exports = r;