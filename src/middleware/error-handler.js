'use strict';

/**
 * Penanganan 404 & error terpusat. Tidak pernah membocorkan detail internal
 * (stack trace / nilai secret) ke pengguna.
 */

function notFound(req, res, next) {
    if (res.headersSent) return next();
    const isApi = /^\/api(?:\/|$)/.test(req.path || '');
    if (isApi) {
        return res.status(404).json({ error: 'Endpoint tidak ditemukan.', code: 'NOT_FOUND' });
    }
    const seo = require('../utils/seo');
    const site = res.locals.site || {};
    const meta = seo.buildMeta(site, {
        title: 'Halaman Tidak Ditemukan — ' + (site.siteName || "MTs Hidayatul Muta'allimin"),
        description: 'Halaman yang Anda cari tidak tersedia atau telah dipindahkan.',
        canonicalPath: '/404',
        robots: 'noindex, follow',
        css: ['/css/home.css', '/css/pages.css'],
        extraHead: '<style>.notfound-wrap { min-height: 60vh; display: flex; align-items: center; justify-content: center; padding: 64px 20px; text-align: center; } .notfound-card { max-width: 560px; } .notfound-code { font-size: 72px; font-weight: 800; color: #46022f; line-height: 1; margin: 0 0 12px; } .notfound-card p { color: #6b5a64; margin: 12px 0 24px; }</style>'
    });
    res.locals.meta = meta;
    res.locals.active = '';
    res.locals.scripts = [];
    res.status(404);
    if (typeof res.renderPage === 'function') {
        return res.renderPage('pages/404', { status: 404 });
    }
    return res.status(404).type('text/plain').send('Halaman tidak ditemukan.');
}

function errorHandler(err, req, res, next) {
    if (res.headersSent) return next(err);
    const status = Number(err && err.status) >= 400 && Number(err && err.status) < 600 ? Number(err.status) : 500;
    const isApi = /^\/api(?:\/|$)/.test(req.path || '') || (req.headers.accept || '').indexOf('application/json') !== -1 && status !== 404;

    if (status >= 500) {
        console.error('[server] Error:', err && err.stack ? err.stack : err);
    }

    if (isApi) {
        const message = err && err.expose === true ? err.message : (status === 413 ? 'Ukuran permintaan terlalu besar.' : (status === 400 ? 'Permintaan tidak valid.' : 'Terjadi kesalahan pada server.'));
        return res.status(status).json({ error: message, code: err && err.code ? err.code : undefined });
    }

    const friendly = status === 413 ? 'Permintaan terlalu besar.' : 'Terjadi kesalahan pada server. Silakan coba lagi beberapa saat.';
    return res.status(status).type('text/plain').send(friendly);
}

module.exports = { notFound, errorHandler };
