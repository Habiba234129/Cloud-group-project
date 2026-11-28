// frontend/js/notifications.js (shared navigation bell; every page loads it after config.js)
(function () {
  const bell = document.getElementById('bell');
  const count = document.getElementById('bell-count');
  const list = document.getElementById('bell-list');
  if (!bell || !sessionStorage.getItem('token')) return;
  let items = [];

  async function refresh() {
    const res = await api('approvals', '/api/notifications');
    if (!res.ok) return;
    items = await res.json();
    count.textContent = String(items.filter((n) => !n.read).length);
    render();
  }

  function render() {
    list.replaceChildren();
    if (!items.length) { const li = document.createElement('li'); li.textContent = 'No notifications'; list.appendChild(li); }
    for (const n of items) {
      const li = document.createElement('li');
      li.className = n.read ? '' : 'unread';
      li.textContent = n.message;                      // textContent: no HTML from the API
      li.addEventListener('click', () => open(n));
      list.appendChild(li);
    }
  }

  async function open(n) {
    if (!n.read) await api('approvals', `/api/notifications/${encodeURIComponent(n.id)}/read`, { method: 'PATCH', body: '{}' });
    const user = currentUser();
    const approver = user && (user.role === 'manager' || user.role === 'finance') && n.type === 'SUBMITTED';
    window.location.href = approver ? `approvals.html?claim=${encodeURIComponent(n.claimId)}`
                                    : `claims.html?id=${encodeURIComponent(n.claimId)}`;   // Habiba's claim page
  }

  bell.addEventListener('click', () => list.classList.toggle('hidden'));
  refresh();
  setInterval(refresh, 60000);                         // check every 60 seconds
})();
