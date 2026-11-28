// frontend/js/config.js (shared by the whole team)
// Each owner fills in their own API base URL after Step 9 (it ends in /prod).
const API = {
  identity:  'http://<identity-api-id>.execute-api.localhost.floci.io:4566/prod',
     claims:    'http://137b6615e4.execute-api.localhost.floci.io:4566/prod',
  approvals: 'http://1bfa1fa549.execute-api.localhost.floci.io:4566/prod',
     insights:  'http://localhost:3003',   // local dev; replace with the Floci API URL after deployment
};

// One helper for everyone: picks the right API and adds the JWT.
async function api(service, path, opts = {}) {
      const headers = { Authorization: `Bearer ${sessionStorage.getItem('token')}`, ...(opts.headers || {}) };
  if (opts.body) headers['Content-Type'] = 'application/json';
  const res = await fetch(API[service] + path, { ...opts, headers });
  if (res.status === 401) goLogin();          // no token or expired token
  return res;
}

// Who is logged in? Read from the token, for the UI only (the backend checks it for real).
function currentUser() {
  const t = sessionStorage.getItem('token');
  if (!t) return null;
  try {
    const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return { id: p.sub, role: p.role, teamId: p.teamId };
  } catch { return null; }
}

function goLogin() { window.location.href = 'login.html'; }   // Identity's login page
