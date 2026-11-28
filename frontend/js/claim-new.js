// frontend/js/claim-new.js (Habiba, Claims): create a draft claim, or edit one (claim-new.html?id=...).
// Rule: every value from the API goes in with textContent, never innerHTML.
const $ = (s) => document.querySelector(s);
const me = currentUser();
const editId = new URLSearchParams(location.search).get('id');
let categories = [];
// The same key is reused only for a retry of the SAME request (network error, double click).
// After the server answers with a rejection it is replaced, so a corrected form is not treated as a repeat.
let idempotencyKey = crypto.randomUUID();
const today = new Date().toISOString().slice(0, 10);

function showMessage(text, kind = 'error') {
  const m = $('#msg');
  m.textContent = text;
  m.className = `msg ${kind}`;
}

function field(box, labelText, input) {
  const label = document.createElement('label');
  label.textContent = labelText;
  box.appendChild(label);
  box.appendChild(input);
  return input;
}

function addItem(prefill) {
  const box = document.createElement('div');
  box.className = 'item';

  const cat = document.createElement('select');
  for (const c of categories) {
    const o = document.createElement('option');
    o.value = c.id;
    o.textContent = `${c.name} (limit ${c.max_amount} EGP)`;
    cat.appendChild(o);
  }
  field(box, 'Category', cat);

  const desc = document.createElement('input');
  desc.maxLength = 200;
  desc.required = true;
  field(box, 'Description', desc);

  const row = document.createElement('div');
  row.className = 'row';
  const left = document.createElement('div');
  const right = document.createElement('div');
  const date = document.createElement('input');
  date.type = 'date';
  date.max = today;
  date.required = true;
  field(left, 'Expense date', date);
  const amount = document.createElement('input');
  amount.type = 'number';
  amount.min = '0.01';
  amount.step = '0.01';
  amount.required = true;
  field(right, 'Amount (in the claim currency)', amount);
  row.appendChild(left);
  row.appendChild(right);
  box.appendChild(row);

  if (prefill) {
    cat.value = prefill.category_id;
    desc.value = prefill.description;
    date.value = prefill.expense_date;
    amount.value = prefill.amount;
  }

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Remove item';
  remove.addEventListener('click', () => { if ($('#items').children.length > 1) box.remove(); });
  box.appendChild(remove);

  box._read = () => ({
    categoryId: cat.value,
    description: desc.value.trim(),
    expenseDate: date.value,
    amount: Number(amount.value)
  });
  $('#items').appendChild(box);
}

async function save(event) {
  event.preventDefault();
  const body = {
    title: $('#title').value.trim(),
    currency: $('#currency').value,
    items: [...$('#items').children].map((box) => box._read())
  };
  $('#save').disabled = true;
  let res;
  try {
    res = await api('claims', editId ? `/api/claims/${encodeURIComponent(editId)}` : '/api/claims', {
      method: editId ? 'PUT' : 'POST',
      body: JSON.stringify(body),
      headers: { 'Idempotency-Key': idempotencyKey }
    });
  } catch {
    $('#save').disabled = false;
    return showMessage('Could not reach the server. Try again (nothing was duplicated).');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 201 || (editId && res.status === 200)) {
        window.location.href = `claim.html?id=${encodeURIComponent(editId || data.claim.id)}${editId ? '&saved=1' : ''}`;
    return;
  }
  idempotencyKey = crypto.randomUUID();   // a rejected request is not a repeat of the corrected one
  $('#save').disabled = false;
  const details = data.error && data.error.details ? `: ${data.error.details.join('; ')}` : '';
  showMessage((data.error && data.error.message ? data.error.message : 'Could not save the claim.') + details);
}

async function start() {
  const res = await api('claims', '/api/claims/categories');
  if (!res.ok) return showMessage('Could not load the categories. Try again.');
  categories = (await res.json()).categories;
  if (!categories.length) return showMessage('No categories are available yet.');

  if (!editId) return addItem();

  $('#page-title').textContent = 'Edit claim';
  $('#save').textContent = 'Save changes';
  const claimRes = await api('claims', `/api/claims/${encodeURIComponent(editId)}`);
  if (claimRes.status === 404) return showMessage('Claim not found.');
  if (!claimRes.ok) return showMessage('Could not load the claim. Try again.');
  const { claim } = await claimRes.json();
  if (!['draft', 'returned'].includes(claim.status)) return showMessage('This claim can no longer be edited.');
  $('#title').value = claim.title;
  $('#currency').value = claim.currency;
  if (claim.items.length) claim.items.forEach((it) => addItem(it)); else addItem();
}

$('#add').addEventListener('click', () => addItem());
$('#form').addEventListener('submit', save);
if (!me) goLogin(); else start();