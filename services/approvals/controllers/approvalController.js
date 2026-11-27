const svc = require('../services/approvalService');
const { httpError } = require('@g27/shared/errors');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const claimId = (req) => {
    if (!UUID.test(req.params.id)) throw httpError(400,'VALIDATION_ERROR','Invalid claim id');
    return req.params.id;
};
exports.queue = async (req, res) => res.status(200).json(await svc.queue(req.user));
exports.decide = async (req, res) => res.status(201).json(await svc.decide(claimId(req), req.user, req.body || {}));
exports.reimburse = async (req, res) => res.status(200).json(await svc.reimburse(claimId(req), req.user, req.body || {}));
exports.history = async (req, res) => res.status(200).json(await svc.history(claimId(req), req.user));