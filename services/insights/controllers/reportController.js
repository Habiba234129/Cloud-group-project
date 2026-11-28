const svc = require('../services/reportService');
const { validateSpendQuery } = require('../validation');

// GET /api/insights/spend?groupBy=category|team&from=YYYY-MM-DD&to=YYYY-MM-DD&status=approved
exports.spend = async (req, res) =>
  res.status(200).json(await svc.spendReport(req.user, validateSpendQuery(req.query)));