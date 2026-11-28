const { getPool } = require('@g27/shared/db');
const { httpError } = require('@g27/shared/errors');
const { audit } = require('@g27/shared/audit');
const { sanitize } = require('@g27/shared/security');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OPEN_STATUSES = ['submitted', 'manager_approved', 'finance_approved'];   // not paid yet

// F5a: flagged items that Finance still has to decide on
async function pendingReviews() {
  const pool = await getPool();
  const { rows } = await pool.query(`
    SELECT i.id AS item_id, i.description, to_char(i.expense_date, 'YYYY-MM-DD') AS expense_date,
           i.amount_egp::float AS amount_egp, i.date_flag, i.justification,
           c.id AS claim_id, c.title AS claim_title, c.status,
           u.name AS employee, t.name AS team,
           r.result AS last_result, r.comment AS last_comment
      FROM claim_items i
      JOIN claims c       ON c.id = i.claim_id
      JOIN users_public u ON u.id = c.employee_id
      LEFT JOIN teams t   ON t.id = u.team_id
      LEFT JOIN date_reviews r ON r.claim_item_id = i.id
     WHERE i.date_flag IS NOT NULL
       AND c.status = ANY($1)
       AND (r.id IS NULL OR r.result = 'needs_justification')
     ORDER BY i.expense_date`, [OPEN_STATUSES]);
  return rows;
}

// F5b: Finance accepts the date, or asks the employee to justify it
async function reviewItem(user, body) {
  const { claimItemId, result } = body;
  const extra = Object.keys(body).filter(k => !['claimItemId', 'result', 'comment'].includes(k));
  if (extra.length) throw httpError(400, 'VALIDATION_ERROR', `Unknown field: ${extra.join(', ')}`);
  if (!UUID.test(claimItemId || '')) throw httpError(400, 'VALIDATION_ERROR', 'Invalid claimItemId');
  if (!['accepted', 'needs_justification'].includes(result))
    throw httpError(400, 'VALIDATION_ERROR', 'result must be accepted or needs_justification');
  const comment = body.comment == null ? null : sanitize(body.comment);
  if (comment && comment.length > 500) throw httpError(400, 'VALIDATION_ERROR', 'Comment max 500 characters');
  if (result === 'needs_justification' && !comment)
    throw httpError(400, 'COMMENT_REQUIRED', 'Tell the employee what to justify');

  const pool = await getPool();
  const { rows } = await pool.query(`
    SELECT i.id, i.date_flag, c.employee_id, c.status
      FROM claim_items i JOIN claims c ON c.id = i.claim_id
     WHERE i.id = $1`, [claimItemId]);
  const item = rows[0];
  if (!item) throw httpError(404, 'ITEM_NOT_FOUND', 'Not found');
  if (!item.date_flag) throw httpError(409, 'NOT_FLAGGED', 'This item is not on a holiday or weekend');
  if (!OPEN_STATUSES.includes(item.status)) throw httpError(409, 'INVALID_STATUS', `Claim is ${item.status}`);
  if (item.employee_id === user.id) throw httpError(403, 'SELF_REVIEW', 'You cannot review your own claim');

  // one review per item: update it if it exists, otherwise create it
  const existing = await pool.query('SELECT id FROM date_reviews WHERE claim_item_id = $1', [claimItemId]);
  let review, created;
  if (existing.rowCount) {
    review = (await pool.query(
      `UPDATE date_reviews SET result = $2, comment = $3, reviewer_id = $4, created_at = now()
        WHERE id = $1 RETURNING *`, [existing.rows[0].id, result, comment, user.id])).rows[0];
    created = false;
  } else {
    review = (await pool.query(
      `INSERT INTO date_reviews (claim_item_id, reviewer_id, result, comment)
       VALUES ($1, $2, $3, $4) RETURNING *`, [claimItemId, user.id, result, comment])).rows[0];
    created = true;
  }
  await audit(user.id, 'DATE_REVIEWED', { claimItemId, result });
  return { review, created };
}

module.exports = { pendingReviews, reviewItem };