const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const claims = require('../controllers/claims');

const router = express.Router();

// Every route here needs a valid login AND the employee role
router.use(requireAuth, requireRole('employee'));

router.get('/', claims.listMine);
router.post('/', claims.create);
router.get('/:id', claims.getOne);

module.exports = router;