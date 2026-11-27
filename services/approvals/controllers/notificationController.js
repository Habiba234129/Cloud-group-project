const svc = require('../services/notificationService');
const { httpError } = require('@g27/shared/errors');
exports.listMine = async (req, res) => res.status(200).json(await svc.listMine(req.user.id));
exports.markRead = async (req, res) => {
const ok = await svc.markRead(req.user.id, req.params.id); //the user id always comes from the JWT
if (!ok) throw httpError(404,'NOTIFICATION_NOT_FOUND');
res.status(200).json({ id: req.params.id, read: true });
};