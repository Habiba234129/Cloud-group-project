function securityHeaders(req, res, next) {
res.set({ 'X-Content-Type-Options': 'nosniff','X-Frame-Options': 'DENY',
'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",'Referrer-Policy': 'no-referrer','Cache-Control': 'no-store' });
next();
}
// remove <script> blocks and tags, then escape what is left (defence in depth; the frontend also uses textContent)
function sanitize(text) {
    return String(text).replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])).trim();
}
module.exports = { securityHeaders, sanitize };