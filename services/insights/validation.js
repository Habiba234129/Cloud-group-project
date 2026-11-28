const { httpError } = require('@g27/shared/errors');

// Which claim statuses each filter value means (draft/withdrawn/returned are never counted as spending)
const STATUS_GROUPS = {
  approved:   ['finance_approved', 'reimbursed'],
  reimbursed: ['reimbursed'],
  pending:    ['submitted', 'manager_approved'],
  rejected:   ['rejected'],
  all:        ['submitted', 'manager_approved', 'finance_approved', 'reimbursed']
};
const MAX_DAYS = 366;   // limit so nobody can run a huge, slow query

// true only for a real calendar date like 2026-11-28 (2026-02-30 is rejected)
function isRealDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

function validateSpendQuery(query) {
  // 1. no unknown parameters (stops people sending extra fields)
  const allowed = ['groupBy', 'from', 'to', 'status'];
  const unknown = Object.keys(query).filter(k => !allowed.includes(k));
  if (unknown.length) throw httpError(400, 'VALIDATION_ERROR', `Unknown parameter: ${unknown.join(', ')}`);

  // 2. each value must be a single text value (?status=a&status=b arrives as an array)
  for (const k of allowed) {
    if (query[k] !== undefined && typeof query[k] !== 'string')
      throw httpError(400, 'VALIDATION_ERROR', `${k} must be given once`);
  }

  // 3. defaults: by category, approved claims, from the 1st of this month until today
  const today = new Date().toISOString().slice(0, 10);
  const groupBy = query.groupBy || 'category';
  const status = query.status || 'approved';
  const from = query.from || today.slice(0, 8) + '01';
  const to = query.to || today;

  if (!['category', 'team'].includes(groupBy)) throw httpError(400, 'VALIDATION_ERROR', 'groupBy must be category or team');
  if (!STATUS_GROUPS[status]) throw httpError(400, 'VALIDATION_ERROR', 'Unknown status filter');
  if (!isRealDate(from) || !isRealDate(to)) throw httpError(400, 'VALIDATION_ERROR', 'Dates must be YYYY-MM-DD');
  if (from > to) throw httpError(400, 'VALIDATION_ERROR', '"from" must be before "to"');
  const days = (new Date(to) - new Date(from)) / 86400000 + 1;
  if (days > MAX_DAYS) throw httpError(400, 'VALIDATION_ERROR', `Maximum range is ${MAX_DAYS} days`);

  return { groupBy, status, statuses: STATUS_GROUPS[status], from, to };
}

module.exports = { validateSpendQuery, isRealDate, STATUS_GROUPS };