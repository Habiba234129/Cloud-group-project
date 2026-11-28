const {getPool} = require('@g27/shared/db');
const {httpError} = require('@g27/shared/errors');
const {notify} = require('./notificationService');
const {audit} = require('@g27/shared/audit');
const {sanitize} = require('@g27/shared/security');
const {publish} = require('@g27/shared/events');
const UUID = /^[0-9a-f-]{36}$/i;
//which stage is this user acting at, or why not?
function stageFor(claim, user) {
    if (claim.employee_id === user.id) throw httpError(403,'SELF_APPROVAL','You cannot approve your own claim');
    if (claim.status ==='submitted' && claim.routing === 'standard') {
        if (claim.current_approver_id !== user.id) {
            throw httpError(403,'NOT_YOUR_APPROVAL','You are not the current approver');
        }
        return 'manager';
    }
    if (claim.status ==='manager_approved' || (claim.status ==='submitted' && claim.routing === 'finance')) {
        if (user.role !== 'finance') {
            throw httpError(403,'FINANCE_ONLY','Only the finance team can access this stage');
        }
        return 'finance';
    }
    throw httpError(409,'INVALID_STATUS',`Claim is ${claim.status}`);
}
async function decide(claimId, user, { action, comment: rawComment }) {
    const comment = rawComment == null ? null : sanitize(rawComment); // '<script>…
    if (!UUID.test(claimId)) throw httpError(404,'CLAIM_NOT_FOUND','Not found');
    if (!['approve','reject','return'].includes(action)) 
        throw httpError(400,'Validation_ERROR','Bad action');
    if (comment != null && (typeof comment !=='string' || comment.length > 500))
        throw httpError(400,'VALIDATION_ERROR','Comment max 500 characters');
    if ((action ==='reject' || action ==='return') && !comment?.trim())
        throw httpError(400,'COMMENT_REQUIRED','Give a reason');
    const db = await (await getPool()).connect();
    try {
        await db.query('BEGIN');
        const {rows} = (await db.query('SELECT id, employee_id, status, routing, current_approver_id , policy_flag, round  FROM claims WHERE id=$1 FOR UPDATE', [claimId]));
        const claim = rows[0];
        if (!claim) throw httpError(404,'CLAIM_NOT_FOUND','Not found');
        const stage = stageFor(claim, user);
        if (action ==='approve' && claim.policy_flag == 'over_limit' && !comment?.trim())
            throw httpError(400,'COMMENT_REQUIRED','Give a reason for approving an over-limit claim');
        let next;
        if (action ==='approve') next = stage ==='manager' ? 'manager_approved' : 'finance_approved';
        else if (action ==='reject') next = 'rejected';
        else next = claim.round >= 3 ? 'rejected' : 'returned'; // 3 rounds max
        const upd = await db.query('UPDATE claims SET status=$2, current_approver_id=NULL, updated_at=NOW(),  WHERE id=$1 AND status=$3 ', [next, claimId, claim.status]);
        if (upd.rowCount !== 1) throw httpError(409,'CONFLICT','Claim status changed, try again');

        const dec = await db.query('INSERT INTO decisions (claim_id, approver_id, action, comment, round) VALUES ($1,$2,$3,$4,$5, $6) RETURNING *', [claimId, user.id, stage, action, comment || null, claim.round]);
        await db.query('COMMIT');

        await notify(claim.employee_id, claimId, next.toUpperCase(), `Your claim is now ${next.replace('_',' ')}`);
        await audit(user.id, 'APPROVAL_DECISION', { claimId, action, stage });
        await publish('g27.approvals', 'ClaimDecided', { claimId, action, stage, approverId: user.id, newStatus: next });
        return dec.rows[0];
} catch (e) { await db.query('ROLLBACK'); throw e; }
finally { db.release(); }
}
async function reimburse(claimId, user, { paymentReference, paidOn }) {
if (!/^[A-Z0-9-]{4,30}$/.test(paymentReference || '')) throw httpError(400,'VALIDATION_ERROR','Bad reference');
if (isNaN(Date.parse(paidOn))) throw httpError(400,'VALIDATION_ERROR','Bad date');
const pool = await getPool();
const { rows } = await pool.query('SELECT employee_id, status FROM claims WHERE id=$1', [claimId]);
if (!rows[0]) throw httpError(404,'CLAIM_NOT_FOUND','Claim not found');
if (rows[0].employee_id === user.id) throw httpError(403,'SELF_APPROVAL','You cannot approve your own claim');
const pending = await pool.query(
`SELECT count(*)::int AS n FROM claim_items i
LEFT JOIN date_reviews r ON r.claim_item_id = i.id AND r.result = 'accepted'
WHERE i.claim_id = $1 AND i.date_flag IS NOT NULL AND r.id IS NULL` , [claimId]);
if (pending.rows[0].n > 0) throw httpError(409,'DATE_REVIEW_PENDING','Finance date review not finished');

const upd = await pool.query(`UPDATE claims SET status = 'reimbursed', payment_reference = $2, reimbursed_at = $3, updated_at = now()
WHERE id = $1 AND status ='finance_approved' RETURNING id, status, payment_reference,reimbursed_at`,[claimId, paymentReference, paidOn]);
if (upd.rowCount !== 1) throw httpError(409,'INVALID_STATUS','Only finance_approved claims');
await pool.query(`INSERT INTO decisions (claim_id, approver_id, stage, action, round)
SELECT id, $2, 'finance','reimburse', round FROM claims WHERE id = $1`,[claimId, user.id]);
await notify(rows[0].employee_id, claimId, 'REIMBURSED', `Paid, reference: ${paymentReference}`);
await publish('g27.approvals', 'ClaimReimbursed', { claimId, financeId: user.id });
return upd.rows[0];
}

async function queue(user) {
const pool = await getPool();
const sql = user.role === 'manager' ? `SELECT c.id, c.title, u.name AS employee, c.amount_egp, c.policy_flag, c.round, c.submitted_at
 FROM claims c JOIN users_public u ON u.id = c.employee_id
WHERE c.status ='submitted' AND c.routing ='standard' AND c.current_approver_id =$1
ORDER BY c.submitted_at`:
`SELECT c.id, c.title, u.name AS employee, c.amount_egp, c.policy_flag, c.round,c.status
FROM claims c JOIN users_public u ON u.id = c.employee_id
WHERE (c.status IN ('manager_approved','finance_approved') OR (c.status ='submitted' AND c.routing = 'finance_only'))
approved') OR (c.status ='submitted' AND c.routing = 'finance_only'))
AND c.employee_id <> $1 ORDER BY c.submitted_at` ;
return (await pool.query(sql, [user.id])).rows;
}

async function history(claimId, user) {
const pool = await getPool();
const { rows } = await pool.query('SELECT employee_id FROM claims WHERE id = $1',[claimId]);
const c = rows[0];
const decided = c && (await pool.query('SELECT 1 FROM decisions WHERE claim_id = $1 AND approver_id = $2 LIMIT 1', [claimId, user.id])).rowCount;
// 404 (not 403) so nobody can probe which claim IDs exist
if (!c || !(c.employee_id === user.id || user.role === 'finance' || decided))
throw httpError(404, 'CLAIM_NOT_FOUND', 'Not found');
return (await pool.query(`SELECT d.stage, d.action, d.comment, d.round, d.created_at, u.name AS approver 
    FROM decisions d JOIN users_public u ON u.id = d.approver_id
WHERE d.claim_id = $1 ORDER BY d.created_at`, [claimId])).rows;
}
module.exports = { decide, reimburse, queue, history };