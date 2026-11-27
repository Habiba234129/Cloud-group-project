const r = require('express').Router();
const c = require('../controllers/notificationController');
r.get('/', c.listMine);
r.patch('/:id/read', c.markRead); // the frontend sends the id with encodeURIComponent(id)
module.exports = r;