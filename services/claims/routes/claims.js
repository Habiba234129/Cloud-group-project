const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { listMine, create, getOne, submit, withdraw } = require('../controllers/claims');

const router = express.Router();

// Every claims route needs a login and the employee role.
router.use(requireAuth, requireRole('employee'));
router.get('/', listMine);
router.post('/', create);
router.get('/:id', getOne);
router.post('/:id/submit', submit);
router.post('/:id/withdraw', withdraw);

module.exports = router;