function httpError(status, code, message) { const e = new Error(message); e.status = status;e.code = code; return e; }
function errorHandler(err, req, res, next) {
    const status = err.status || 500;
    if (status === 500) console.error(JSON.stringify({ level: 'error', path: req.path, msg: err.message }));
    res.locals.code = err.code;
    res.status(status).json({ error: { code: err.code || 'INTERNAL', message: status === 500 ? 'Unexpected error' : err.message } });
}
module.exports = { httpError, errorHandler };