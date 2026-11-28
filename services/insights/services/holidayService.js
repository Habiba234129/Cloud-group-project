const { httpError } = require('@g27/shared/errors');

const API = process.env.HOLIDAY_API_URL || 'https://date.nager.at/api/v3/PublicHolidays';
const ONE_DAY = 24 * 60 * 60 * 1000;
const cache = new Map();   // year -> { holidays: Map(date -> name), fetchedAt }

// Egypt's public holidays for one year. Cached for 24 hours so we don't call the API every time.
async function holidaysFor(year) {
  const cached = cache.get(year);
  if (cached && Date.now() - cached.fetchedAt < ONE_DAY) return cached.holidays;

  try {
    const res = await fetch(`${API}/${year}/EG`, { signal: AbortSignal.timeout(5000) }); // give up after 5 s
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('unexpected answer');

    const holidays = new Map();
    for (const h of data) {                       // keep only well-formed entries
      if (h && /^\d{4}-\d{2}-\d{2}$/.test(h.date) && typeof h.name === 'string') {
        holidays.set(h.date, h.name.slice(0, 100));
      }
    }
    cache.set(year, { holidays, fetchedAt: Date.now() });
    return holidays;
  } catch (e) {
    console.error(JSON.stringify({ level: 'warn', msg: 'holiday API failed', year, reason: e.message }));
    if (cached) return cached.holidays;           // an old list is better than nothing
    throw httpError(502, 'HOLIDAY_API_UNAVAILABLE', 'Public holiday service is unavailable, try again later');
  }
}

// F4: is this date a public holiday or a weekend (Friday/Saturday) in Egypt?
async function checkDate(date) {
  const holidays = await holidaysFor(Number(date.slice(0, 4)));
  if (holidays.has(date)) return { date, flag: 'holiday', reason: holidays.get(date) };

  const day = new Date(date + 'T00:00:00Z').getUTCDay();   // 5 = Friday, 6 = Saturday
  if (day === 5 || day === 6) return { date, flag: 'weekend', reason: day === 5 ? 'Friday' : 'Saturday' };

  return { date, flag: null, reason: null };
}

module.exports = { checkDate };