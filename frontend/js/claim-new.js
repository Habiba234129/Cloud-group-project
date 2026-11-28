// frontend/js/claim-new.js (Habiba, Claims): create a draft claim.
// Rule: every value from the API goes in with textContent, never innerHTML.
const $ = (s) => document.querySelector(s);
const me = currentUser();
let categories = [];
// One key per form: a double click (or a retry) cannot create two claims.
const idempotencyKey = crypto.randomUUID();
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

function addItem() {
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
  const res = await api('claims', '/api/claims', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Idempotency-Key': idempotencyKey }
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 201) { window.location.href = `claim.html?id=${encodeURIComponent(data.claim.id)}`; return; }
  $('#save').disabled = false;
  const details = data.error && data.error.details ? `: ${data.error.details.join('; ')}` : '';
  showMessage((data.error && data.error.message ? data.error.message : 'Could not save the claim.') + details);
}

async function start() {
  const res = await api('claims', '/api/claims/categories');
  if (!res.ok) return showMessage('Could not load the categories. Try again.');
  categories = (await res.json()).categories;
  if (!categories.length) return showMessage('No categories are available yet.');
  addItem();
}

$('#add').addEventListener('click', addItem);
$('#form').addEventListener('submit', save);
if (!me) goLogin(); else start();