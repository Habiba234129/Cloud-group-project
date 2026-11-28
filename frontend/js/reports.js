// Insights page. Uses the team's shared config.js (api(), currentUser()).
// Values from the API are shown with textContent only (XSS protection).
// Hiding Finance-only parts is just for a cleaner page: the API checks every request.
const $ = (id) => document.getElementById(id);
const user = currentUser();

function msg(text) { $('msg').textContent = text; }

async function call(path, opts) {
  const res = await api('insights', path, opts);
  if (!res.ok) {
    let text = `Error ${res.status}`;
    try { text += ': ' + (await res.json()).error.message; } catch {}
    throw new Error(text);
  }
  return res;
}

function cell(tr, value) { const td = document.createElement('td'); td.textContent = value; tr.append(td); return td; }

const filters = () => new URLSearchParams({ groupBy: $('groupBy').value, from: $('from').value, to: $('to').value, status: $('status').value });

// F1 / F2
async function loadReport() {
  try {
    const data = await (await call('/api/insights/spend?' + filters())).json();
    $('scope').textContent = `${data.scope}: ${data.from} to ${data.to}, total ${data.totalEgp} EGP`;
    $('rows').replaceChildren();
    for (const r of data.rows) {
      const tr = document.createElement('tr');
      cell(tr, r.label); cell(tr, r.claims); cell(tr, r.totalEgp); cell(tr, r.sharePercent + '%');
      $('rows').append(tr);
    }
    msg(data.rows.length ? '' : 'No claims match these filters.');
  } catch (e) { msg(e.message); }
}

// F3: fetch with the token, then download (a normal link cannot send the token)
async function downloadCsv() {
  try {
    const blob = await (await call('/api/insights/spend/export?' + filters())).blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `spend-${$('groupBy').value}.csv`; a.click();
  } catch (e) { msg(e.message); }
}

// F5: list flagged items, Finance decides
async function loadReviews() {
  try {
    const items = await (await call('/api/insights/date-reviews')).json();
    $('reviews').replaceChildren();
    for (const it of items) {
      const tr = document.createElement('tr');
      cell(tr, it.expense_date); cell(tr, it.date_flag); cell(tr, it.claim_title);
      cell(tr, it.description); cell(tr, it.employee); cell(tr, it.amount_egp);
      const td = cell(tr, '');
      const comment = document.createElement('input'); comment.placeholder = 'comment';
      const ok = document.createElement('button'); ok.type = 'button'; ok.textContent = 'Accept';
      const ask = document.createElement('button'); ask.type = 'button'; ask.textContent = 'Needs justification';
      ok.onclick = () => decide(it.item_id, 'accepted', comment.value);
      ask.onclick = () => decide(it.item_id, 'needs_justification', comment.value);
      td.append(comment, ok, ask);
      $('reviews').append(tr);
    }
    msg(items.length ? '' : 'Nothing to review.');
  } catch (e) { msg(e.message); }
}

async function decide(claimItemId, result, comment) {
  try {
    await call('/api/insights/date-reviews', { method: 'POST', body: JSON.stringify({ claimItemId, result, comment: comment || undefined }) });
    msg(`Saved: ${result}`);
    loadReviews();
  } catch (e) { msg(e.message); }
}

if (!user) goLogin();
else if (!['manager', 'finance'].includes(user.role)) msg('Reports are for managers and Finance only.');
else {
  if (user.role === 'finance') { $('csv').classList.remove('hidden'); $('review-box').classList.remove('hidden'); }
  $('load').onclick = loadReport;
  $('csv').onclick = downloadCsv;
  $('load-reviews').onclick = loadReviews;
  loadReport();
}