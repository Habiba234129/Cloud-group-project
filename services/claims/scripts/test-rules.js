const { buildDraft } = require('../services/claimRules');

const travel = { id: 'df8d442f-2e3e-4e22-baf5-b6e5dadb289b', name: 'Travel', max_amount: '1200.00', active: true };
const item = (over) => ({ categoryId: travel.id, description: 'Taxi', expenseDate: '2026-11-25', amount: 300, ...over });
const run = (name, input, rate = 1) => {
  const r = buildDraft(input, [travel], rate);
  console.log(`\n${name}\n  ${JSON.stringify(r.ok ? { claim: r.claim, flags: r.items.map((x) => [x.overLimit, x.dateFlag]) } : r.errors)}`);
};

run('valid EGP claim', { title: 'Cairo trip', items: [item()] });
run('over the category limit', { title: 'Big trip', items: [item({ amount: 1500 })] });
run('weekend expense', { title: 'Weekend', items: [item({ expenseDate: '2026-11-27' })] });
run('USD claim at rate 50', { title: 'Abroad', currency: 'USD', items: [item({ amount: 10 })] }, 50);
run('client tries to send its own total', { title: 'Cheat', totalAmount: 1, policyFlag: 'ok', items: [item({ amount: 1500 })] });
run('unknown category', { title: 'x', items: [item({ categoryId: '00000000-0000-4000-8000-000000000000' })] });
run('negative amount', { title: 'x', items: [item({ amount: -5 })] });
run('future date', { title: 'x', items: [item({ expenseDate: '2030-01-01' })] });
run('unsupported currency', { title: 'x', currency: 'XYZ', items: [item()] });
run('no items', { title: 'x', items: [] });