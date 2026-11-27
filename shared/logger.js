function requestLogger(req, res, next) {
    const start = Date.now();
    res.on('finish', () => console.log(JSON.stringify({
        t: new Date().toISOString(),
        user: req.user?.id || null,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        code: res.locals.code || null,
        ms: Date.now() - start
    })));
    next();
}
module.exports = { requestLogger };