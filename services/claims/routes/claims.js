const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { listMine, create, getOne } = require('../controllers/claims');

const router = express.Router();

// Every claims route needs a login and the employee role.
router.use(requireAuth, requireRole('employee'));
router.get('/', listMine);
router.post('/', create);
router.get('/:id', getOne);

module.exports = router;