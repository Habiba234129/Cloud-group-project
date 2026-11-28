// frontend/js/login.js: calls Identity's POST /api/auth/login and stores the JWT for every page.
// Opening login.html also logs you out (the old token is removed).
sessionStorage.removeItem('token');

// Where each role lands after logging in. Change employee to 'claims.html' once the Claims page exists.
const HOME = { manager: 'approvals.html', finance: 'approvals.html', employee: 'claims.html', admin: 'approvals.html' };

const msg = document.getElementById('msg');
function show(text) { msg.textContent = text; msg.className = 'msg error'; }   // textContent, never innerHTML

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  if (!email || !password) return show('Enter your email and password.');
  const btn = document.getElementById('login-btn');
  btn.disabled = true;
  try {
    const res = await fetch(API.identity + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.token) {
      sessionStorage.setItem('token', data.token);          // same key the other pages read
      window.location.href = HOME[data.user?.role] || 'approvals.html';
      return;
    }
    if (res.status === 429) show('Too many failed attempts. Try again in 15 minutes.');
    else if (res.status === 401) show('Wrong email or password.');
    else show(data.error?.message || 'Login failed. Try again.');
  } catch {
    show('Cannot reach the login service.');
  } finally {
    document.getElementById('password').value = '';
    btn.disabled = false;
  }
});
