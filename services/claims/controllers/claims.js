const store = require('../services/claimStore');
const audit = require('../services/audit');
const receiptClient = require('../services/receiptClient');
const approvalsClient = require('../services/approvalsClient');
const { buildDraft, CURRENCIES } = require('../services/claimRules');
const { getRate } = require('../services/fxClient');
const crypto = require('crypto');
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');

const s3 = new S3Client({ region: 'us-east-1', forcePathStyle: true });
const RECEIPT_BUCKET = process.env.RECEIPT_BUCKET || 'g27-claims-receipts';
function fail(res, error) {
  console.error('claims error:', error.message);
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' } });
}

async function listMine(req, res) {
  try {
    res.json({ claims: await store.listMine(req.user.id) });
  } catch (error) { fail(res, error); }
}

// Shared by create and edit: gets the exchange rate, validates, and calculates everything on the server.
async function prepare(body) {
  const currency = body.currency === undefined ? 'EGP' : body.currency;
  let rate = 1;
  let fx = null;
  if (currency !== 'EGP' && CURRENCIES.includes(currency)) {
    try {
      fx = await getRate(currency);
      rate = fx.rate;
    } catch (error) {
      console.error('fx error:', error.message);
      return { status: 503, error: { code: 'FX_UNAVAILABLE', message: 'Exchange rate is not available right now.' } };
    }
  }
  const categories = await store.listCategories();
  const result = buildDraft(body, categories, rate);
  if (!result.ok) {
    return { status: 400, error: { code: 'VALIDATION_ERROR', message: 'Invalid claim.', details: result.errors } };
  }
  if (fx) {
    result.claim.fxSource = fx.source;
    result.claim.fxRateDate = new Date().toISOString().slice(0, 10);
  }
  return { result };
}

async function create(req, res) {
  try {
    const prepared = await prepare(req.body || {});
    if (prepared.error) return res.status(prepared.status).json({ error: prepared.error });
    const id = await store.createDraft(req.user.id, prepared.result.claim, prepared.result.items);
    await audit.record(req.user.id, 'claim.create', id);
    return res.status(201).json({ claim: await store.getMine(req.user.id, id) });
  } catch (error) { fail(res, error); }
}

async function edit(req, res) {
  try {
    const current = await store.getMine(req.user.id, req.params.id);
    if (!current) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found.' } });
    if (!['draft', 'returned'].includes(current.status)) {
      return res.status(409).json({ error: { code: 'WRONG_STATE', message: 'Only a draft or returned claim can be edited.' } });
    }
    const prepared = await prepare(req.body || {});
    if (prepared.error) return res.status(prepared.status).json({ error: prepared.error });

    let applied;
    try {
      applied = await store.replaceDraft(req.user.id, current.id, prepared.result.claim, prepared.result.items);
    } catch (error) {
      // An item that already has a review attached cannot be replaced.
      if (error.code === '23503') {
        return res.status(409).json({ error: { code: 'ITEMS_LOCKED', message: 'Items that were already reviewed cannot be replaced.' } });
      }
      throw error;
    }
    if (!applied) {
      return res.status(409).json({ error: { code: 'WRONG_STATE', message: 'This claim can no longer be edited.' } });
    }
    await audit.record(req.user.id, 'claim.edit', current.id);
    return res.json({ claim: await store.getMine(req.user.id, current.id) });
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
    const outcome = await store.submitMine(req.user.id, req.params.id);
    if (outcome.result === 'ok') await approvalsClient.notifyApprover(req.params.id);
    return await answer(req, res, outcome, 'submitted', 'claim.submit');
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
// Download one receipt. Ownership is checked in the database first; the file is then read from
// the private bucket and returned as JSON, so the bucket is never exposed to the browser.
async function downloadReceipt(req, res) {
  try {
    const receipt = await store.getReceiptMine(req.user.id, req.params.id, req.params.receiptId);
    if (!receipt) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Receipt not found.' } });

    const file = await s3.send(new GetObjectCommand({ Bucket: RECEIPT_BUCKET, Key: receipt.s3_key }));
    const bytes = Buffer.from(await file.Body.transformToByteArray());

    // The stored fingerprint must still match the file.
    if (crypto.createHash('sha256').update(bytes).digest('hex') !== receipt.sha256) {
      throw new Error('receipt fingerprint mismatch');
    }
    res.set('Cache-Control', 'no-store');
    return res.json({ receipt: {
      id: receipt.id, mimeType: receipt.mime_type, sizeBytes: receipt.size_bytes,
      sha256: receipt.sha256, dataBase64: bytes.toString('base64')
    } });
  } catch (error) { fail(res, error); }
}
// Delete my own draft claim. A claim that is not mine is 404; one that is not a draft is 409.
async function remove(req, res) {
  try {
    const id = req.params.id;
    if (await store.deleteDraftMine(req.user.id, id)) {
      await audit.record(req.user.id, 'claim.delete', id);
      return res.json({ deleted: true });
    }
    const claim = await store.getMine(req.user.id, id);
    if (!claim) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found.' } });
    return res.status(409).json({ error: { code: 'WRONG_STATE', message: 'Only a draft claim can be deleted.' } });
  } catch (error) { fail(res, error); }
}

// My totals: how many claims in each status, and their EGP amounts.
async function summary(req, res) {
  try {
    const rows = await store.summaryMine(req.user.id);
    const sum = (list) => list.reduce((total, r) => total + Number(r.total_egp), 0).toFixed(2);
    const pick = (...statuses) => rows.filter((r) => statuses.includes(r.status));
    res.json({ summary: {
      byStatus: rows,
      totalClaims: rows.reduce((total, r) => total + r.count, 0),
      totalEgp: sum(rows),
      pendingEgp: sum(pick('submitted', 'manager_approved', 'finance_approved')),
      reimbursedEgp: sum(pick('reimbursed'))
    } });
  } catch (error) { fail(res, error); }
}
module.exports = { listMine, create, edit, getOne, submit, withdraw, remove, summary, uploadReceipt, listReceipts, downloadReceipt, categories };