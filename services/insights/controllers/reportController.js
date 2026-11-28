const svc = require('../services/reportService');
const { validateSpendQuery } = require('../validation');
const { toCsv } = require('../csv');

// F1 + F2: GET /api/insights/spend?groupBy=category|team&from=...&to=...&status=...
// Returns the report as JSON (for the web page)
exports.spend = async (req, res) =>
  res.status(200).json(await svc.spendReport(req.user, validateSpendQuery(req.query)));

// F3: GET /api/insights/spend/export  (Finance only)
// Same report, but returned as a CSV file that downloads
exports.spendCsv = async (req, res) => {
  const filters = validateSpendQuery(req.query);              // 1. check the filters
  const report = await svc.spendReport(req.user, filters);    // 2. get the same data as F1/F2

  // 3. build the table: a header row, one row per category/team, and a TOTAL row
  const rows = [[report.groupBy === 'team' ? 'Team' : 'Category', 'Claims', 'Total (EGP)', 'Share (%)']];
  for (const r of report.rows) rows.push([r.label, r.claims, r.totalEgp, r.sharePercent]);
  rows.push(['TOTAL', '', report.totalEgp, 100]);

  // 4. tell the browser "this is a CSV file, download it with this name"
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="spend-by-${report.groupBy}-${report.from}-to-${report.to}.csv"`);

  // 5. send the CSV text (toCsv makes every cell safe)
  res.status(200).send(toCsv(rows));
};