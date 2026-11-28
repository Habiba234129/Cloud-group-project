// frontend/js/approvals.js  (Rawan, Approvals & Policy)
// Rule: every value from the API goes in with textContent, never innerHTML.
const $ = (s) => document.querySelector(s);
const me = currentUser();
let claims = [];
let selected = null;

function cell(row, text) { const td = document.createElement('td'); td.textContent = text; row.appendChild(td); return td; }

function showMessage(text, kind = 'error') {
  const m = $('#msg');
  m.textContent = text;
  m.className = `msg ${kind}`;
}

const egp = (n) => Number(n).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function loadQueue() {
  const res = await api('approvals', '/api/approvals');
  if (res.status === 403) return showMessage('Only managers and Finance can see the approval queue.');
  if (!res.ok) return showMessage('Could not load the queue. Try again.');
  claims = await res.json();
  const body = $('#queue');
  body.replaceChildren();
  $('#empty').classList.toggle('hidden', claims.length > 0);
  for (const c of claims) {
    const tr = document.createElement('tr');
    if (selected && selected.id === c.id) tr.className = 'selected';
    cell(tr, c.title);
    cell(tr, c.employee);
    cell(tr, egp(c.amount_egp));
    const badge = document.createElement('span');
    badge.className = c.policy_flag === 'over_limit' ? 'badge over' : 'badge';
    badge.textContent = c.policy_flag === 'over_limit' ? 'Over limit' : 'Within limit';
    cell(tr, '').appendChild(badge);
    cell(tr, String(c.round));
    cell(tr, (c.status || 'submitted').replace('_', ' '));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Open';
    btn.addEventListener('click', () => openClaim(c));
    cell(tr, '').appendChild(btn);
    body.appendChild(tr);
  }
  // opened from a notification: approvals.html?claim=<id>
  const wanted = new URLSearchParams(location.search).get('claim');
  if (wanted && !selected) { const c = claims.find((x) => x.id === wanted); if (c) openClaim(c); }
}

async function openClaim(c) {
  selected = c;
  $('#detail').classList.remove('hidden');
  $('#d-title').textContent = `${c.title} (${egp(c.amount_egp)} EGP, round ${c.round})`;
  $('#comment').value = '';
  const payStage = c.status === 'finance_approved';
  $('#decide-box').classList.toggle('hidden', payStage);
  $('#reimburse-box').classList.toggle('hidden', !(payStage && me && me.role === 'finance'));
  await loadHistory(c.id);
  loadQueue();
}

async function loadHistory(id) {
  const list = $('#history');
  list.replaceChildren();
  const res = await api('approvals', `/api/claims/${id}/decisions`);
  if (!res.ok) { const li = document.createElement('li'); li.textContent = 'History not available.'; list.appendChild(li); return; }
  const rows = await res.json();
  if (!rows.length) { const li = document.createElement('li'); li.textContent = 'No decisions yet.'; list.appendChild(li); }
  for (const d of rows) {
    const li = document.createElement('li');
    const when = new Date(d.created_at).toLocaleString();
    li.textContent = `${when}: ${d.approver} (${d.stage}) ${d.action}, round ${d.round}${d.comment ? ` – "${d.comment}"` : ''}`;
    list.appendChild(li);
  }
}

async function decide(action) {
  if (!selected) return;
  const comment = $('#comment').value.trim();
  // Same rule as the backend (the backend is what really enforces it):
  if ((action === 'return' || action === 'reject') && !comment) return showMessage('Give a reason for Return or Reject.');
  if (action === 'approve' && selected.policy_flag === 'over_limit' && !comment)
    return showMessage('This claim is over the category limit: explain why you approve.');
  const res = await api('approvals', `/api/approvals/${selected.id}/decisions`, {
    method: 'POST', body: JSON.stringify({ action, comment: comment || null }) });
  if (res.status === 201) {
    showMessage(`Done: claim ${action === 'approve' ? 'approved' : action === 'return' ? 'returned' : 'rejected'}.`, 'ok');
    selected = null;
    $('#detail').classList.add('hidden');
    return loadQueue();
  }
  if (res.status === 409) { showMessage('This claim changed, reload.'); selected = null; return loadQueue(); }
  const { error } = await res.json().catch(() => ({ error: { message: 'Something went wrong.' } }));
  showMessage(error.message);
}

async function reimburse() {
  if (!selected) return;
  const paymentReference = $('#ref').value.trim().toUpperCase();
  const paidOn = $('#paid').value;
  if (!/^[A-Z0-9-]{4,30}$/.test(paymentReference)) return showMessage('Payment reference: 4–30 letters, digits or dashes.');
  if (!paidOn) return showMessage('Choose the payment date.');
  const res = await api('approvals', `/api/approvals/${selected.id}/reimbursement`, {
    method: 'PATCH', body: JSON.stringify({ paymentReference, paidOn }) });
  if (res.ok) { showMessage('Marked as reimbursed.', 'ok'); selected = null; $('#detail').classList.add('hidden'); return loadQueue(); }
  const { error } = await res.json().catch(() => ({ error: {} }));
  if (error.code === 'DATE_REVIEW_PENDING') {
    showMessage('Waiting for the holiday/weekend review. ');
    const a = document.createElement('a');
    a.href = 'insights.html';
    a.textContent = 'Open date reviews';
    $('#msg').appendChild(a);
    return;
  }
  showMessage(error.message || 'Could not reimburse.');
}

$('#btn-approve').addEventListener('click', () => decide('approve'));
$('#btn-return').addEventListener('click', () => decide('return'));
$('#btn-reject').addEventListener('click', () => decide('reject'));
$('#btn-reimburse').addEventListener('click', reimburse);

if (!me) goLogin(); else loadQueue();
