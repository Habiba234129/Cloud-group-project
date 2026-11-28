// Business rules for a draft claim. Pure logic: no database, no AWS.
// The client sends only title, currency and items. Totals and flags are always calculated here.
const CURRENCIES = ['EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ITEMS = 20;

const round2 = (n) => Math.round(n * 100) / 100;

function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

// Egypt's weekend is Friday and Saturday.
function dateFlag(text) {
  const day = new Date(`${text}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return day === 5 || day === 6 ? 'weekend' : null;
}

// categories: rows from the database. rate: how many EGP one unit of the claim currency is worth.
function buildDraft(input, categories, rate) {
  const errors = [];
  const body = input || {};
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const currency = body.currency === undefined ? 'EGP' : body.currency;

  if (title.length < 1 || title.length > 120) errors.push('title must be 1-120 characters');
  if (!CURRENCIES.includes(currency)) errors.push('currency is not supported');
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > MAX_ITEMS) {
    errors.push(`items must contain 1-${MAX_ITEMS} entries`);
  }
  if (typeof rate !== 'number' || !(rate > 0)) errors.push('exchange rate is not available');
  if (errors.length) return { ok: false, errors };

  const today = new Date().toISOString().slice(0, 10);
  const items = [];

  body.items.forEach((raw, i) => {
    const at = `items[${i}]`;
    const item = raw || {};
    const category = categories.find((c) => c.id === item.categoryId && c.active);
    const description = typeof item.description === 'string' ? item.description.trim() : '';
    const amount = typeof item.amount === 'number' && Number.isFinite(item.amount) ? round2(item.amount) : NaN;

    if (!UUID.test(String(item.categoryId)) || !category) errors.push(`${at}.categoryId is not a valid category`);
    if (description.length < 1 || description.length > 200) errors.push(`${at}.description must be 1-200 characters`);
    if (!isRealDate(String(item.expenseDate)) || item.expenseDate > today) errors.push(`${at}.expenseDate must be a real date, not in the future`);
    if (!(amount > 0) || amount > 10000000) errors.push(`${at}.amount must be a positive number`);
    if (errors.length) return;

    const amountEgp = round2(amount * rate);
    if (!(amountEgp > 0)) { errors.push(`${at}.amount is too small`); return; }

    items.push({
      categoryId: category.id,
      description,
      expenseDate: item.expenseDate,
      amount,
      amountEgp,
      overLimit: amountEgp > Number(category.max_amount),
      overBy: Math.max(0, round2(amountEgp - Number(category.max_amount))),
      dateFlag: dateFlag(item.expenseDate)
    });
  });

  if (errors.length) return { ok: false, errors };

  return {
    ok: true,
    claim: {
      title,
      currency,
      totalAmount: round2(items.reduce((s, x) => s + x.amount, 0)),
      amountEgp: round2(items.reduce((s, x) => s + x.amountEgp, 0)),
      fxRate: currency === 'EGP' ? null : rate,
      policyFlag: items.some((x) => x.overLimit) ? 'over_limit' : 'ok',
      overLimitTotal: round2(items.reduce((s, x) => s + x.overBy, 0))
    },
    items
  };
}

module.exports = { buildDraft, CURRENCIES };