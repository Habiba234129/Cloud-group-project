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
                                fx_source, amount_egp, policy_flag,
                                over_limit_total, status, routing, round, created_at, updated_at
                         FROM claims WHERE id = ${claimId} AND employee_id = ${employeeId}`;
  if (!rows.length) return null;
  const items = await sql`SELECT id, category_id, description, expense_date::text AS expense_date, amount, amount_egp,
                                 over_limit, date_flag, possible_duplicate
                          FROM claim_items WHERE claim_id = ${claimId} ORDER BY expense_date, id`;
  return { ...rows[0], items };
}

module.exports = { listCategories, createDraft, listMine, getMine };