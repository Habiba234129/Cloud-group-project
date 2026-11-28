const store = require('../services/claimStore');

const CATEGORIES = ['travel', 'meals', 'accommodation', 'equipment', 'other'];
const round2 = (n) => Math.round(n * 100) / 100;

function bad(res, message) {
  return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message } });
}

exports.create = (req, res) => {
  const { title, category, items } = req.body;
  if (typeof title !== 'string' || !title.trim() || title.length > 120) {
    return bad(res, 'Title is required (max 120 characters).');
  }
  if (!CATEGORIES.includes(category)) return bad(res, 'Invalid category.');
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
    return bad(res, 'A claim needs 1 to 50 items.');
  }

  const clean = [];
  for (const it of items) {
    const amount = Number(it.amount);
    if (typeof it.description !== 'string' || !it.description.trim()) {
      return bad(res, 'Each item needs a description.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(it.expenseDate || '')) {
      return bad(res, 'Each item needs an expenseDate like 2026-11-27.');
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
      return bad(res, 'Each item needs a valid amount.');
    }
    if ((it.currency || 'EGP') !== 'EGP') {
      return bad(res, 'Only EGP is supported for now.');
    }
    clean.push({
      description: it.description.trim(),
      expenseDate: it.expenseDate,
      amount: round2(amount),
      currency: 'EGP',
      amountEgp: round2(amount)
    });
  }

  // The server calculates the total. Any total, status or employeeId
  // sent by the browser is ignored.
  const totalEgp = round2(clean.reduce((sum, i) => sum + i.amountEgp, 0));
  const claim = store.create({
    employeeId: req.user.id,
    title: title.trim(),
    category,
    items: clean,
    totalEgp
  });
  return res.status(201).json(claim);
};

exports.listMine = (req, res) => {
  res.json({ claims: store.listByEmployee(req.user.id) });
};

exports.getOne = (req, res) => {
  const claim = store.getById(req.params.id);
  // Ownership check. Someone else's claim looks the same as a missing one.
  if (!claim || claim.employeeId !== req.user.id) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found.' } });
  }
  return res.json(claim);
};