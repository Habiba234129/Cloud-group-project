const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idempotent } = require('../services/idempotency');
const { listMine, create, edit, getOne, submit, withdraw, remove, summary, uploadReceipt, listReceipts, downloadReceipt, categories } = require('../controllers/claims');

const router = express.Router();

// Every claims route needs a login and the employee role.
router.use(requireAuth, requireRole('employee'));
router.get('/', listMine);
router.get('/categories', categories);   // must stay above '/:id'
router.get('/summary', summary);         // must stay above '/:id'
router.get('/:id', getOne);
router.get('/:id/receipts', listReceipts);
router.get('/:id/receipts/:receiptId', downloadReceipt);

// Actions that change data accept an Idempotency-Key header.
router.post('/', idempotent, create);
router.put('/:id', idempotent, edit);
router.delete('/:id', idempotent, remove);
router.post('/:id/submit', idempotent, submit);
router.post('/:id/withdraw', idempotent, withdraw);
router.post('/:id/receipts', idempotent, uploadReceipt);

module.exports = router;