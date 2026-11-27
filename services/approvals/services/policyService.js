const { getPool } = require('@g27/shared/db');
const { httpError } = require('@g27/shared/errors');
const { audit } = require('@g27/shared/audit');
const { publish } = require('@g27/shared/events');

async function setLimit(categoryId, maxAmount, user) {
if (typeof maxAmount !== 'number' || maxAmount <= 0 || maxAmount > 1000000)
throw httpError(400,'VALIDATION_ERROR','max amount must be 1 to 1,000,000 EGP');

const r = await (await getPool()).query(
    'UPDATE categories SET max_amount = $2 WHERE id = $1 RETURNING id, name, max_amount',[categoryId, maxAmount]);
    if (!r.rowCount) throw httpError(404, 'CATEGORY_NOT_FOUND', 'Not found');
        await audit(user.id, 'POLICY_LIMIT_CHANGED', { categoryId, maxAmount });
        await publish('g27.approvals', 'PolicyLimitChanged', { categoryId, maxAmount, financeId: user.id });
        return r.rows[0];
    }

    async function listCategories() {
        return (await (await getPool()).query('SELECT id, name, max_amount FROM categories ORDER BY name')).rows;
    }

    module.exports = { setLimit, listCategories };