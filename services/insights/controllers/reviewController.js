const holidays = require('../services/holidayService');
const reviews = require('../services/reviewService');
const { isRealDate } = require('../validation');
const { httpError } = require('@g27/shared/errors');

// F4: GET /api/insights/date-check?date=YYYY-MM-DD
exports.dateCheck = async (req, res) => {
  const keys = Object.keys(req.query);
  if (keys.length !== 1 || keys[0] !== 'date' || !isRealDate(req.query.date))
    throw httpError(400, 'VALIDATION_ERROR', 'Send one parameter: date=YYYY-MM-DD');
  res.status(200).json(await holidays.checkDate(req.query.date));
};

// F5a: GET /api/insights/date-reviews  (Finance)
exports.list = async (req, res) => res.status(200).json(await reviews.pendingReviews());

// F5b: POST /api/insights/date-reviews  (Finance)  -> 201 created, 200 updated
exports.review = async (req, res) => {
  const out = await reviews.reviewItem(req.user, req.body || {});
  res.status(out.created ? 201 : 200).json(out.review);
};