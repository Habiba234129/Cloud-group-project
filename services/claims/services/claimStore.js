// Database access for claims. Every query that touches a claim also filters on the employee,
// so a user can never read or change someone else's claim. All values go in as parameters.
const crypto = require('crypto');
const { getSql } = require('../db/pool');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function listCategories() {
  const sql = await getSql();
  return sql`SELECT id, name, max_amount, active FROM categories`;
}

async function createDraft(employeeId, claim, items) {
  const sql = await getSql();
  const claimId = crypto.randomUUID();
  await sql.transaction([
    sql`INSERT INTO claims
          (id, employee_id, title, currency, total_amount, fx_rate, fx_rate_date, fx_source,
           amount_egp, policy_flag, over_limit_total)
        VALUES
          (${claimId}, ${employeeId}, ${claim.title}, ${claim.currency}, ${claim.totalAmount},
           ${claim.fxRate}, ${claim.fxRateDate ?? null}, ${claim.fxSource ?? null},
           ${claim.amountEgp}, ${claim.policyFlag}, ${claim.overLimitTotal})`,
    ...items.map((it) => sql`INSERT INTO claim_items
          (claim_id, category_id, description, expense_date, amount, amount_egp, over_limit, date_flag)
        VALUES
          (${claimId}, ${it.categoryId}, ${it.description}, ${it.expenseDate}, ${it.amount},
           ${it.amountEgp}, ${it.overLimit}, ${it.dateFlag})`)
  ]);
  return claimId;
}

async function listMine(employeeId) {
  const sql = await getSql();
  return sql`SELECT id, title, currency, total_amount, amount_egp, policy_flag, status, created_at
             FROM claims WHERE employee_id = ${employeeId} ORDER BY created_at DESC`;
}

// Returns null when the claim does not exist OR belongs to someone else (the caller answers 404 for both).
async function getMine(employeeId, claimId) {
  if (!UUID.test(String(claimId))) return null;
  const sql = await getSql();
  const rows = await sql`SELECT id, title, currency, total_amount, fx_rate, fx_rate_date::text AS fx_rate_date,
                                fx_source, amount_egp, policy_flag, over_limit_total, status, routing, round,
                                submitted_at, created_at, updated_at
                         FROM claims WHERE id = ${claimId} AND employee_id = ${employeeId}`;
  if (!rows.length) return null;
  const items = await sql`SELECT id, category_id, description, expense_date::text AS expense_date, amount,
                                 amount_egp, over_limit, date_flag, possible_duplicate
                          FROM claim_items WHERE claim_id = ${claimId} ORDER BY expense_date, id`;
  return { ...rows[0], items };
}

// Submit: draft -> submitted, or returned -> submitted (next round, max 3).
// The approver is chosen here from the users table, never by the client.
async function submitMine(employeeId, claimId) {
  if (!UUID.test(String(claimId))) return { result: 'not_found' };
  const sql = await getSql();

  const users = await sql`SELECT line_manager_id FROM users_public WHERE id = ${employeeId} AND active`;
  if (!users.length) return { result: 'not_found' };
  const approver = users[0].line_manager_id; // null when the employee has no line manager
  const routing = approver ? 'standard' : 'finance_only';

  const done = await sql`UPDATE claims
      SET status = 'submitted', routing = ${routing}, current_approver_id = ${approver},
          round = CASE WHEN status = 'returned' THEN round + 1 ELSE round END,
          submitted_at = now(), updated_at = now()
      WHERE id = ${claimId} AND employee_id = ${employeeId}
        AND (status = 'draft' OR (status = 'returned' AND round < 3))
        AND EXISTS (SELECT 1 FROM claim_items WHERE claim_id = ${claimId})
      RETURNING id`;
  if (done.length) return { result: 'ok' };

  const claim = await getMine(employeeId, claimId);
  if (!claim) return { result: 'not_found' };
  if (claim.items.length === 0) return { result: 'no_items' };
  return { result: 'wrong_state', status: claim.status };
}

// Withdraw: only while the claim is submitted (nobody has decided yet).
async function withdrawMine(employeeId, claimId) {
  if (!UUID.test(String(claimId))) return { result: 'not_found' };
  const sql = await getSql();
  const done = await sql`UPDATE claims
      SET status = 'withdrawn', current_approver_id = NULL, updated_at = now()
      WHERE id = ${claimId} AND employee_id = ${employeeId} AND status = 'submitted'
      RETURNING id`;
  if (done.length) return { result: 'ok' };

  const claim = await getMine(employeeId, claimId);
  if (!claim) return { result: 'not_found' };
  return { result: 'wrong_state', status: claim.status };
}
const MAX_RECEIPTS = 5;

// Records a receipt for a claim, but only if the claim belongs to the employee, is still editable,
// and has fewer than 5 receipts. One statement, so the checks and the insert cannot be split apart.
async function addReceipt(employeeId, claimId, file) {
  if (!UUID.test(String(claimId))) return null;
  const sql = await getSql();
  const rows = await sql`INSERT INTO receipts (claim_id, employee_id, s3_key, mime_type, size_bytes, sha256)
      SELECT ${claimId}::uuid, ${employeeId}::uuid, ${file.key}::text, ${file.mime}::text,
             ${file.size}::int, ${file.sha256}::text
      WHERE EXISTS (SELECT 1 FROM claims
                    WHERE id = ${claimId} AND employee_id = ${employeeId} AND status IN ('draft', 'returned'))
        AND (SELECT count(*) FROM receipts WHERE claim_id = ${claimId}) < ${MAX_RECEIPTS}
            RETURNING id, mime_type, size_bytes, sha256, uploaded_at`;
  return rows[0] || null;
}

// Returns null when the claim is not the employee's; otherwise the list (possibly empty).
async function listReceipts(employeeId, claimId) {
  if (!UUID.test(String(claimId))) return null;
  const sql = await getSql();
  const owned = await sql`SELECT id FROM claims WHERE id = ${claimId} AND employee_id = ${employeeId}`;
  if (!owned.length) return null;
  return sql`SELECT id, mime_type, size_bytes, sha256, uploaded_at
             FROM receipts WHERE claim_id = ${claimId} ORDER BY uploaded_at`;
}
// One receipt of one claim, only if the claim is the employee's. Otherwise null.
async function getReceiptMine(employeeId, claimId, receiptId) {
  if (!UUID.test(String(claimId)) || !UUID.test(String(receiptId))) return null;
  const sql = await getSql();
  const rows = await sql`SELECT r.id, r.s3_key, r.mime_type, r.size_bytes, r.sha256
      FROM receipts r JOIN claims c ON c.id = r.claim_id
      WHERE r.id = ${receiptId} AND r.claim_id = ${claimId} AND c.employee_id = ${employeeId}`;
  return rows[0] || null;
}
// Deletes the employee's own DRAFT claim with its items and receipt records, in one transaction.
// Every statement re-checks owner and status. Returns true when the claim was deleted.
async function deleteDraftMine(employeeId, claimId) {
  if (!UUID.test(String(claimId))) return false;
  const sql = await getSql();
  const results = await sql.transaction([
    sql`DELETE FROM receipts WHERE claim_id = ${claimId}
        AND EXISTS (SELECT 1 FROM claims WHERE id = ${claimId} AND employee_id = ${employeeId} AND status = 'draft')`,
    sql`DELETE FROM claim_items WHERE claim_id = ${claimId}
        AND EXISTS (SELECT 1 FROM claims WHERE id = ${claimId} AND employee_id = ${employeeId} AND status = 'draft')`,
    sql`DELETE FROM claims WHERE id = ${claimId} AND employee_id = ${employeeId} AND status = 'draft' RETURNING id`
  ]);
  return results[2].length > 0;
}

// Counts and EGP totals of the employee's own claims, one row per status.
async function summaryMine(employeeId) {
  const sql = await getSql();
  return sql`SELECT status, count(*)::int AS count, COALESCE(SUM(amount_egp), 0)::text AS total_egp
             FROM claims WHERE employee_id = ${employeeId} GROUP BY status ORDER BY status`;
}
// Every statement re-checks owner and state; the first one locks the claim row.
// Returns true when the edit was applied, false when the claim is not editable (or not the employee's).
async function replaceDraft(employeeId, claimId, claim, items) {
  if (!UUID.test(String(claimId))) return false;
  const sql = await getSql();
  const results = await sql.transaction([
    sql`UPDATE claims
        SET title = ${claim.title}, currency = ${claim.currency}, total_amount = ${claim.totalAmount},
            fx_rate = ${claim.fxRate}, fx_rate_date = ${claim.fxRateDate ?? null}, fx_source = ${claim.fxSource ?? null},
            amount_egp = ${claim.amountEgp}, policy_flag = ${claim.policyFlag},
            over_limit_total = ${claim.overLimitTotal}, updated_at = now()
        WHERE id = ${claimId} AND employee_id = ${employeeId} AND status IN ('draft', 'returned')
        RETURNING id`,
    sql`DELETE FROM claim_items
        WHERE claim_id = ${claimId}
          AND EXISTS (SELECT 1 FROM claims WHERE id = ${claimId} AND employee_id = ${employeeId}
                      AND status IN ('draft', 'returned'))`,
    ...items.map((it) => sql`INSERT INTO claim_items
          (claim_id, category_id, description, expense_date, amount, amount_egp, over_limit, date_flag)
        SELECT ${claimId}::uuid, ${it.categoryId}::uuid, ${it.description}::text, ${it.expenseDate}::date,
               ${it.amount}::numeric, ${it.amountEgp}::numeric, ${it.overLimit}::boolean, ${it.dateFlag}::text
        WHERE EXISTS (SELECT 1 FROM claims WHERE id = ${claimId} AND employee_id = ${employeeId}
                      AND status IN ('draft', 'returned'))`)
  ]);
  return results[0].length === 1;
}
module.exports = { listCategories, createDraft, listMine, getMine, submitMine, withdrawMine, addReceipt, listReceipts, getReceiptMine, deleteDraftMine, summaryMine, replaceDraft };