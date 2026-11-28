const store = require('../services/claimStore');
const { buildDraft } = require('../services/claimRules');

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
    // Foreign currencies need the FX function; that is wired in the next step.
    if (body.currency !== undefined && body.currency !== 'EGP') {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Only EGP claims are supported for now.' } });
    }
    const categories = await store.listCategories();
    const result = buildDraft(body, categories, 1);
    if (!result.ok) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid claim.', details: result.errors } });
    }
    const id = await store.createDraft(req.user.id, result.claim, result.items);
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

module.exports = { listMine, create, getOne };