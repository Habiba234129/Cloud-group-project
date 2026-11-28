const r = require('express').Router();
const c = require('../controllers/reportController');
const rc = require('../controllers/reviewController');
const { requireRole } = require('@g27/shared/roles');

r.get('/spend', requireRole('manager', 'finance'), c.spend);                          // F1/F2
r.get('/spend/export', requireRole('finance'), c.spendCsv);                           // F3
r.get('/date-check', requireRole('employee', 'manager', 'finance', 'admin'), rc.dateCheck); // F4
r.get('/date-reviews', requireRole('finance'), rc.list);                              // F5a
r.post('/date-reviews', requireRole('finance'), rc.review);                           // F5b

module.exports = r;