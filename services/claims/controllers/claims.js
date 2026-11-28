const store = require('../services/claimStore');
const receiptClient = require('../services/receiptClient');
const audit = require('../services/audit');
const { buildDraft, CURRENCIES } = require('../services/claimRules');
const { getRate } = require('../services/fxClient');

function fail(res, error) {
  console.error('claims error:', error.message);
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' } });
}

async function listMine(req, res) {
  try {
    res.json({ claims: await store.listMine(req.user.id) });
  } catch (error) { fail(res, error); }
}

async function create(req, res) {
  try {
    const body = req.body || {};
    const currency = body.currency === undefined ? 'EGP' : body.currency;

    // Foreign currency: ask the FX function for the rate. EGP needs no conversion.
    let rate = 1;
    let fx = null;
    if (currency !== 'EGP' && CURRENCIES.includes(currency)) {
      try {
        fx = await getRate(currency);
        rate = fx.rate;
      } catch (error) {
        console.error('fx error:', error.message);
        return res.status(503).json({ error: { code: 'FX_UNAVAILABLE', message: 'Exchange rate is not available right now.' } });
      }
    }

    const categories = await store.listCategories();
    const result = buildDraft(body, categories, rate);
    if (!result.ok) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid claim.', details: result.errors } });
    }
    if (fx) {
      result.claim.fxSource = fx.source;
      result.claim.fxRateDate = new Date().toISOString().slice(0, 10);
    }

    const id = await store.createDraft(req.user.id, result.claim, result.items);
    await audit.record(req.user.id, 'claim.create', id);
    return res.status(201).json({ claim: await store.getMine(req.user.id, id) });
  } catch (error) { fail(res, error); }
}

async function getOne(req, res) {
  try {
    const claim = await store.getMine(req.user.id, req.params.id);
    if (!claim) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found.' } });
    return res.json({ claim });
  } catch (error) { fail(res, error); }
}

// Shared answer for submit/withdraw outcomes. Records the audit entry only when the action really happened.
async function answer(req, res, outcome, verb, auditName) {
  if (outcome.result === 'not_found') {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found.' } });
  }
  if (outcome.result === 'no_items') {
    return res.status(409).json({ error: { code: 'NO_ITEMS', message: 'Add at least one item before submitting.' } });
  }
  if (outcome.result === 'wrong_state') {
    return res.status(409).json({ error: { code: 'WRONG_STATE', message: `A claim with status "${outcome.status}" cannot be ${verb}.` } });
  }
  await audit.record(req.user.id, auditName, req.params.id);
  return res.json({ claim: await store.getMine(req.user.id, req.params.id) });
}

async function submit(req, res) {
  try {
    return await answer(req, res, await store.submitMine(req.user.id, req.params.id), 'submitted', 'claim.submit');
  } catch (error) { fail(res, error); }
}

async function withdraw(req, res) {
  try {
    return await answer(req, res, await store.withdrawMine(req.user.id, req.params.id), 'withdrawn', 'claim.withdraw');
  } catch (error) { fail(res, error); }
}
const REASON_STATUS = { FILE_TOO_LARGE: 413, UNSUPPORTED_FILE_TYPE: 415, EMPTY_FILE: 400, BAD_ID: 400 };

async function uploadReceipt(req, res) {
  try {
    const dataBase64 = req.body && req.body.dataBase64;
    if (typeof dataBase64 !== 'string' || dataBase64.length === 0) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'dataBase64 is required.' } });
    }

    // Check ownership and state BEFORE anything is stored.
    const claim = await store.getMine(req.user.id, req.params.id);
    if (!claim) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found.' } });
    if (!['draft', 'returned'].includes(claim.status)) {
      return res.status(409).json({ error: { code: 'WRONG_STATE', message: 'Receipts can only be added to a draft or returned claim.' } });
    }

    let stored;
    try {
      stored = await receiptClient.storeReceipt(req.user.id, claim.id, dataBase64);
    } catch (error) {
      console.error('receipt function error:', error.message);
      return res.status(503).json({ error: { code: 'RECEIPT_UNAVAILABLE', message: 'Receipt storage is not available right now.' } });
    }
    if (!stored.ok) {
      return res.status(REASON_STATUS[stored.reason] || 400).json({ error: { code: stored.reason, message: 'The file was rejected.' } });
    }

    const receipt = await store.addReceipt(req.user.id, claim.id, stored);
    if (!receipt) {
      return res.status(409).json({ error: { code: 'RECEIPT_NOT_ALLOWED', message: 'This claim cannot take more receipts.' } });
    }
    await audit.record(req.user.id, 'receipt.add', claim.id);
    return res.status(201).json({ receipt });
  } catch (error) { fail(res, error); }
}

async function listReceipts(req, res) {
  try {
    const receipts = await store.listReceipts(req.user.id, req.params.id);
    if (!receipts) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found.' } });
    return res.json({ receipts });
  } catch (error) { fail(res, error); }
}
async function categories(req, res) {
  try {
    const rows = await store.listCategories();
    res.json({
      categories: rows.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name, max_amount: Number(c.max_amount) }))
    });
  } catch (error) { fail(res, error); }
}
module.exports = { listMine, create, getOne, submit, withdraw, uploadReceipt, listReceipts, categories };