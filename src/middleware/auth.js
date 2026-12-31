'use strict';

/**
 * Middleware autentikasi halaman admin (SSR).
 * Sesi dibaca dari cookie HttpOnly bertanda tangan HMAC (lib/auth.js).
 */

const { getSession } = require('../../lib/auth');

function requireAdminPage(req, res, next) {
    const session = getSession(req);
    if (!session) {
        const nextUrl = encodeURIComponent(req.originalUrl || '/admin');
        return res.redirect(302, '/admin/login?next=' + nextUrl);
    }
    res.locals.admin = session;
    return next();
}

function redirectIfAuthenticated(req, res, next) {
    if (getSession(req)) return res.redirect(302, '/admin');
    return next();
}

module.exports = { requireAdminPage, redirectIfAuthenticated };
