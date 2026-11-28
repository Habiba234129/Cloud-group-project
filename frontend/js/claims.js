// frontend/js/claims.js (Habiba, Claims): my claims list.
// Rule: every value from the API goes in with textContent, never innerHTML.
const $ = (s) => document.querySelector(s);
const me = currentUser();

// Notifications link to claims.html?id=<claimId>: forward to the detail page.
const wanted = new URLSearchParams(location.search).get('id');
if (wanted) location.replace(`claim.html?id=${encodeURIComponent(wanted)}`);

function cell(row, text) { const td = document.createElement('td'); td.textContent = text; row.appendChild(td); return td; }

function showMessage(text, kind = 'error') {
  const m = $('#msg');
  m.textContent = text;
  m.className = `msg ${kind}`;
}

const money = (n) => Number(n).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function loadClaims() {
  const res = await api('claims', '/api/claims');
  if (res.status === 403) return showMessage('This page is for employees. Managers and Finance use the Approvals page.');
  if (!res.ok) return showMessage('Could not load your claims. Try again.');
  const { claims } = await res.json();

  const body = $('#list');
  body.replaceChildren();
  $('#empty').classList.toggle('hidden', claims.length > 0);

  for (const c of claims) {
    const tr = document.createElement('tr');
    cell(tr, c.title);
    cell(tr, c.currency);
    cell(tr, money(c.total_amount));
    cell(tr, money(c.amount_egp));
    const badge = document.createElement('span');
    badge.className = c.policy_flag === 'over_limit' ? 'badge over' : 'badge';
    badge.textContent = c.policy_flag === 'over_limit' ? 'Over limit' : 'Within limit';
    cell(tr, '').appendChild(badge);
    cell(tr, c.status.replace('_', ' '));
    cell(tr, new Date(c.created_at).toLocaleDateString());
    const link = document.createElement('a');
    link.href = `claim.html?id=${encodeURIComponent(c.id)}`;
    link.textContent = 'Open';
    cell(tr, '').appendChild(link);
    body.appendChild(tr);
  }
}

if (!me) goLogin(); else if (!wanted) loadClaims();