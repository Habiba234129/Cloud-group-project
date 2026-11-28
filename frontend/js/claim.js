// frontend/js/claim.js (Habiba, Claims): one claim, its items and receipts, plus submit / withdraw / upload / download.
// Rule: every value from the API goes in with textContent, never innerHTML.
const $ = (s) => document.querySelector(s);
const me = currentUser();
const claimId = new URLSearchParams(location.search).get('id');
const MAX_BYTES = 2 * 1024 * 1024;
const money = (n) => Number(n).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function showMessage(text, kind = 'error') {
  const m = $('#msg');
  m.textContent = text;
  m.className = `msg ${kind}`;
}

function cell(row, text) { const td = document.createElement('td'); td.textContent = text; row.appendChild(td); return td; }

function badge(text, extra = '') {
  const b = document.createElement('span');
  b.className = `badge ${extra}`.trim();
  b.textContent = text;
  return b;
}

async function errorText(res) {
  const data = await res.json().catch(() => ({}));
  return (data.error && data.error.message) || 'Something went wrong. Try again.';
}

// Download one receipt. The API checks ownership; the file arrives as base64 and is saved from memory.
async function downloadReceipt(r) {
  const res = await api('claims', `/api/claims/${encodeURIComponent(claimId)}/receipts/${encodeURIComponent(r.id)}`);
  if (!res.ok) return showMessage(await errorText(res));
  const { receipt } = await res.json();
  const bytes = Uint8Array.from(atob(receipt.dataBase64), (c) => c.charCodeAt(0));
  const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg' }[receipt.mimeType] || 'bin';
  const url = URL.createObjectURL(new Blob([bytes], { type: receipt.mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `receipt-${receipt.sha256.slice(0, 12)}.${ext}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function load() {
  const [claimRes, catRes, recRes] = await Promise.all([
    api('claims', `/api/claims/${encodeURIComponent(claimId)}`),
    api('claims', '/api/claims/categories'),
    api('claims', `/api/claims/${encodeURIComponent(claimId)}/receipts`)
  ]);
  if (claimRes.status === 404) return showMessage('Claim not found.');
  if (!claimRes.ok) return showMessage('Could not load the claim. Try again.');
  const { claim } = await claimRes.json();
  const names = {};
  if (catRes.ok) for (const c of (await catRes.json()).categories) names[c.id] = c.name;
  const receipts = recRes.ok ? (await recRes.json()).receipts : [];

  $('#title').textContent = claim.title;
  $('#summary').classList.remove('hidden');
  $('#status').textContent = claim.status.replace('_', ' ');
  $('#policy').textContent = claim.policy_flag === 'over_limit' ? 'Over limit' : 'Within limit';
  $('#policy').className = claim.policy_flag === 'over_limit' ? 'badge over' : 'badge';
  $('#amounts').textContent = `Total: ${money(claim.total_amount)} ${claim.currency} = ${money(claim.amount_egp)} EGP (round ${claim.round})`;
  $('#fx').textContent = claim.fx_rate
    ? `Exchange rate: 1 ${claim.currency} = ${Number(claim.fx_rate).toFixed(4)} EGP on ${claim.fx_rate_date} (${claim.fx_source})`
    : '';

  const editable = claim.status === 'draft' || claim.status === 'returned';
  $('#btn-submit').classList.toggle('hidden', !editable);
  $('#btn-withdraw').classList.toggle('hidden', claim.status !== 'submitted');
  $('#upload-box').classList.toggle('hidden', !editable);
  $('#edit-link').classList.toggle('hidden', !editable);
  $('#edit-link').href = `claim-new.html?id=${encodeURIComponent(claimId)}`;

  const body = $('#items');
  body.replaceChildren();
  for (const it of claim.items) {
    const tr = document.createElement('tr');
    cell(tr, it.expense_date);
    cell(tr, it.description);
    cell(tr, names[it.category_id] || 'Category');
    cell(tr, money(it.amount));
    cell(tr, money(it.amount_egp));
    const flags = cell(tr, '');
    if (it.over_limit) flags.appendChild(badge('Over limit', 'over'));
    if (it.date_flag) flags.appendChild(badge(it.date_flag));
    if (it.possible_duplicate) flags.appendChild(badge('Possible duplicate', 'over'));
    body.appendChild(tr);
  }

  const list = $('#receipts');
  list.replaceChildren();
  if (!receipts.length) { const li = document.createElement('li'); li.textContent = 'No receipts yet.'; list.appendChild(li); }
  for (const r of receipts) {
    const li = document.createElement('li');
    li.textContent = `${r.mime_type}, ${r.size_bytes} bytes, fingerprint ${r.sha256.slice(0, 12)}…, uploaded ${new Date(r.uploaded_at).toLocaleString()} `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Download';
    btn.addEventListener('click', () => downloadReceipt(r));
    li.appendChild(btn);
    list.appendChild(li);
  }
}

// A fresh key per click: a retry of the same click cannot act twice.
async function act(path, okText) {
  const res = await api('claims', `/api/claims/${encodeURIComponent(claimId)}/${path}`, {
    method: 'POST', body: '{}', headers: { 'Idempotency-Key': crypto.randomUUID() }
  });
  if (!res.ok) return showMessage(await errorText(res));
  showMessage(okText, 'ok');
  return load();
}

function readBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function upload() {
  const file = $('#file').files[0];
  if (!file) return showMessage('Choose a file first.');
  if (file.size > MAX_BYTES) return showMessage('The file is larger than 2 MB.');
  $('#btn-upload').disabled = true;
  const res = await api('claims', `/api/claims/${encodeURIComponent(claimId)}/receipts`, {
    method: 'POST',
    body: JSON.stringify({ dataBase64: await readBase64(file) }),
    headers: { 'Idempotency-Key': crypto.randomUUID() }
  });
  $('#btn-upload').disabled = false;
  if (res.status === 201) { $('#file').value = ''; showMessage('Receipt uploaded.', 'ok'); return load(); }
  showMessage(res.status === 415 ? 'Only PDF, PNG or JPEG files are accepted.' : await errorText(res));
}

$('#btn-submit').addEventListener('click', () => act('submit', 'Claim submitted for approval.'));
$('#btn-withdraw').addEventListener('click', () => act('withdraw', 'Claim withdrawn.'));
$('#btn-upload').addEventListener('click', upload);

if (!me) goLogin();
else if (!claimId) window.location.href = 'claims.html';
else load().then(() => {
  if (new URLSearchParams(location.search).get('saved')) showMessage('Changes saved.', 'ok');
});