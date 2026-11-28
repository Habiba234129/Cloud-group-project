const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idempotent } = require('../services/idempotency');
const { listMine, create, getOne, submit, withdraw } = require('../controllers/claims');

const router = express.Router();

// Every claims route needs a login and the employee role.
router.use(requireAuth, requireRole('employee'));
router.get('/', listMine);
router.get('/:id', getOne);

// Actions that change data accept an Idempotency-Key header.
router.post('/', idempotent, create);
router.post('/:id/submit', idempotent, submit);
router.post('/:id/withdraw', idempotent, withdraw);

module.exports = router;