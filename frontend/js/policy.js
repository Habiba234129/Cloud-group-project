// frontend/js/policy.js  (Rawan): Finance edits max_amount; everyone else can only read.
const $ = (s) => document.querySelector(s);
const me = currentUser();
const isFinance = me && me.role === 'finance';

function showMessage(text, kind = 'error') { const m = $('#msg'); m.textContent = text; m.className = `msg ${kind}`; }

async function loadCategories() {
  $('#note').textContent = isFinance
    ? 'Change a limit and press Save. New claims above the limit get an "Over limit" flag.'
    : 'Read only: only Finance can change limits.';
  const res = await api('approvals', '/api/policy/categories');
  if (!res.ok) return showMessage('Could not load categories.');
  const body = $('#cats');
  body.replaceChildren();
  for (const c of await res.json()) {
    const tr = document.createElement('tr');
    const name = document.createElement('td'); name.textContent = c.name; tr.appendChild(name);
    const amount = document.createElement('td');
    const save = document.createElement('td');
    if (isFinance) {
      const input = document.createElement('input');
      input.type = 'number'; input.min = '1'; input.max = '1000000'; input.step = '0.01';
      input.value = c.max_amount;
      amount.appendChild(input);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.textContent = 'Save';
      btn.addEventListener('click', () => saveLimit(c.id, c.name, Number(input.value)));
      save.appendChild(btn);
    } else {
      amount.textContent = Number(c.max_amount).toLocaleString('en-EG');
    }
    tr.append(amount, save);
    body.appendChild(tr);
  }
}

async function saveLimit(id, name, value) {
  if (!(value > 0 && value <= 1000000)) return showMessage('The limit must be between 1 and 1,000,000 EGP.');
  const res = await api('approvals', `/api/policy/categories/${id}`, {
    method: 'PATCH', body: JSON.stringify({ max_amount: value }) });
  if (res.ok) { showMessage(`Saved: ${name} limit is now ${value.toLocaleString('en-EG')} EGP.`, 'ok'); return loadCategories(); }
  const { error } = await res.json().catch(() => ({ error: {} }));
  showMessage(error.message || 'Could not save.');      // a non-Finance user gets 403 from the backend
}

if (!me) goLogin(); else loadCategories();
