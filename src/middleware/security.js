'use strict';

/**
 * Middleware keamanan: security headers, Content-Security-Policy, rate limit
 * sederhana (in-memory per instance) dan proteksi path sensitif.
 * Catatan: proteksi CSRF utama ada di checkOrigin() pada setiap endpoint tulis.
 */

const CSP = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
    "font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com data:",
    "img-src 'self' data: https:",
    "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'"
].join('; ');

function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Content-Security-Policy', CSP);
    if (req.secure || process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
}

/**
 * Rate limiter sliding-window sederhana per IP. Cukup untuk melindungi dari
 * penyalahgunaan dasar; di Vercel setiap instance memiliki hitungannya sendiri.
 */
function rateLimit(options) {
    const opts = options || {};
    const windowMs = opts.windowMs || 60 * 1000;
    const max = opts.max || 240;
    const hits = new Map();

    return function limiter(req, res, next) {
        const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
        const ip = forwarded || (req.socket && req.socket.remoteAddress) || 'unknown';
        const now = Date.now();
        let entry = hits.get(ip);
        if (!entry || now > entry.resetAt) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(ip, entry);
        }
        entry.count += 1;
        if (entry.count > max) {
            const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
            res.setHeader('Retry-After', String(retryAfter));
            if (req.path && req.path.indexOf('/api/') === 0) {
                return res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi beberapa saat lagi.', code: 'RATE_LIMITED' });
            }
            return res.status(429).type('text/plain').send('Terlalu banyak permintaan. Coba lagi beberapa saat lagi.');
        }
        if (hits.size > 5000) {
            // Bersihkan entri kedaluwarsa agar memori tidak tumbuh tanpa batas.
            hits.forEach(function (value, key) {
                if (now > value.resetAt) hits.delete(key);
            });
        }
        return next();
    };
}

const SENSITIVE_PATHS = /^\/(?:data|lib|src|views|scripts|node_modules|\.git|\.env)(?:\/|$)|^\/(?:package(?:-lock)?\.json|server\.js|vercel\.json|PANDUAN-BERITA\.md|clay-DESIGN\.md)(?:\/|$)/i;

function blockSensitivePaths(req, res, next) {
    const p = decodeURIComponentSafe(req.path || '/');
    if (SENSITIVE_PATHS.test(p) || /^\/api\/index(?:\.js)?\/?$/i.test(p)) {
        return res.status(404).type('text/plain').send('Not found');
    }
    return next();
}

function decodeURIComponentSafe(value) {
    try {
        return decodeURIComponent(value);
    } catch (err) {
        return value;
    }
}

module.exports = { securityHeaders, rateLimit, blockSensitivePaths };
