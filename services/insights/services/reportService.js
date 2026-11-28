const { getPool } = require('@g27/shared/db');
const { httpError } = require('@g27/shared/errors');
const { audit } = require('@g27/shared/audit');

// Which team may this user see?  Finance: all teams.  Manager: only their own team,
// read from the database (users_public), NOT from the request, so it cannot be faked.
async function teamScope(user, pool) {
  if (user.role === 'finance') return null;                       // null = all teams
  if (user.role === 'manager') {
    const { rows } = await pool.query('SELECT team_id FROM users_public WHERE id = $1', [user.id]);
    if (!rows[0] || !rows[0].team_id) throw httpError(403, 'NO_TEAM', 'You do not manage a team');
    return rows[0].team_id;
  }
  throw httpError(403, 'FORBIDDEN', 'Your role cannot do this');
}

// F1 + F2: total spending grouped by category or by team
async function spendReport(user, filters) {
  const pool = await getPool();
  const teamId = await teamScope(user, pool);

  // the GROUP BY column comes from this fixed list, never from the user (no SQL injection)
  const group = filters.groupBy === 'team'
    ? "COALESCE(t.name, 'No team')"
    : 'cat.name';

  const sql = `
    SELECT ${group} AS label,
           COUNT(DISTINCT c.id)::int AS claims,
           SUM(i.amount_egp)::float  AS total_egp
      FROM claim_items i
      JOIN claims c        ON c.id = i.claim_id
      JOIN categories cat  ON cat.id = i.category_id
      JOIN users_public u  ON u.id = c.employee_id
      LEFT JOIN teams t    ON t.id = u.team_id
     WHERE c.status = ANY($1)
       AND c.submitted_at >= $2::date
       AND c.submitted_at <  $3::date + 1
       AND ($4::uuid IS NULL OR u.team_id = $4::uuid)
     GROUP BY ${group}
     ORDER BY total_egp DESC`;
  const { rows } = await pool.query(sql, [filters.statuses, filters.from, filters.to, teamId]);

  const total = rows.reduce((sum, r) => sum + r.total_egp, 0);
  const result = rows.map(r => ({
    label: r.label,
    claims: r.claims,
    totalEgp: Math.round(r.total_egp * 100) / 100,
    sharePercent: total ? Math.round((r.total_egp / total) * 1000) / 10 : 0
  }));

  await audit(user.id, 'REPORT_VIEWED', { groupBy: filters.groupBy, from: filters.from, to: filters.to, status: filters.status });
  return {
    groupBy: filters.groupBy, from: filters.from, to: filters.to, status: filters.status,
    scope: teamId ? 'own team' : 'all teams',
    rows: result,
    totalEgp: Math.round(total * 100) / 100
  };
}

module.exports = { spendReport, teamScope };