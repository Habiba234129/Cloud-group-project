const svc = require('../services/policyService');
const { httpError } = require('@g27/shared/errors');
exports.list = async (req, res) => res.status(200).json(await svc.listCategories());
exports.setLimit = async (req, res) => {
if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) throw httpError(400,'VALIDATION_ERROR','Invalid category id');
res.status(200).json(await svc.setLimit(req.params.id, req.body?.max_amount, req.user));
};