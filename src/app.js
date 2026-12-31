'use strict';

/**
 * Aplikasi Express utama MTs Hidayatul Muta'allimin.
 * - SSR EJS untuk halaman publik & admin.
 * - API lama (Vercel Serverless Functions di folder api/) dipasang ulang apa adanya.
 * - Tidak ada database: konten dibaca dari GitHub Contents API (fallback lokal).
 * - Tidak memanggil app.listen(); entry Vercel ada di api/index.js,
 *   sedangkan server lokal ada di server.js.
 */

const path = require('path');
const express = require('express');

const { securityHeaders, rateLimit, blockSensitivePaths } = require('./middleware/security');
const { notFound, errorHandler } = require('./middleware/error-handler');
const { getSettings } = require('./services/settings-service');
const { NAV_ITEMS } = require('./controllers/page-controller');
const apiRoutes = require('./routes/api');
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');

const ROOT = path.join(__dirname, '..');
const STATIC_ASSET_PATH = /^\/(?:css|js|images|assets|fonts)\//;
const STATIC_FILE_EXT = /\.(?:css|js|mjs|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|map|webmanifest)$/i;
const { defaults: defaultSettings } = require('./services/settings-service');
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(ROOT, 'views'));

/* ---------- Keamanan dasar & parser body ---------- */
app.use(securityHeaders);

// Rate limit global untuk halaman & API dinamis. Aset statis (gambar/CSS/JS)
// tidak dihitung karena di Vercel dilayani CDN dan tidak melewati fungsi.
const globalLimiter = rateLimit({ windowMs: 60 * 1000, max: 1000 });
app.use(function dynamicRateLimit(req, res, next) {
    if (STATIC_ASSET_PATH.test(req.path) || STATIC_FILE_EXT.test(req.path)) return next();
    return globalLimiter(req, res, next);
});

// Parsing JSON global: handler API lama (lib/http.js getJsonBody) kompatibel
// dengan req.body yang sudah diparse. Batas 4.5 MB mengikuti batas Vercel.
app.use(express.json({ limit: '4.5mb', strict: true }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

/* ---------- API (kontrak lama dipertahankan) ---------- */
app.use('/api/auth/login', rateLimit({ windowMs: 5 * 60 * 1000, max: 30 }));
app.use('/api', apiRoutes);

/* ---------- Data situs untuk semua halaman non-API ---------- */
app.use(async function loadSiteSettings(req, res, next) {
    if (req.path === '/api' || req.path.indexOf('/api/') === 0) {
        return next();
    }
    try {
        const site = await getSettings();
        res.locals.site = site;
        res.locals.meta = null;
        res.locals.active = '';
        res.locals.scripts = [];
        res.locals.navItems = NAV_ITEMS;
        res.locals.currentYear = new Date().getFullYear();
        res.locals.verification = process.env.GOOGLE_SITE_VERIFICATION || site.googleSiteVerification || '';
        res.locals.gaId = process.env.GA_MEASUREMENT_ID || site.gaMeasurementId || '';
        return next();
    } catch (err) {
        return next(err);
    }
});

/* ---------- Redirect URL lama berakhiran .html (mirror cleanUrls Vercel) ---------- */
app.get(/\.html$/i, function legacyHtmlRedirect(req, res, next) {
    if (req.path === '/404.html') return next();
    const queryIndex = req.originalUrl.indexOf('?');
    const query = queryIndex === -1 ? '' : req.originalUrl.slice(queryIndex);
    const clean = req.path === '/index.html' ? '/' : req.path.replace(/\.html$/i, '');
    return res.redirect(301, clean + query);
});

/* ---------- Helper render halaman publik dengan layout ---------- */
app.use(function attachPageRenderer(req, res, next) {
    res.renderPage = function renderPage(view, locals) {
        const data = Object.assign({}, res.locals, locals || {});
        if (!data.site) data.site = defaultSettings();
        if (!data.navItems) data.navItems = NAV_ITEMS;
        if (!data.currentYear) data.currentYear = new Date().getFullYear();
        if (typeof data.verification === 'undefined') data.verification = '';
        if (typeof data.gaId === 'undefined') data.gaId = '';
        if (!data.meta) {
            data.meta = {
                title: 'Halaman Tidak Ditemukan — ' + (data.site.siteName || "MTs Hidayatul Muta'allimin"),
                description: data.site.description || '',
                keywords: data.site.keywords || '',
                canonical: 'https://mtshidayatulmutaallimin.vercel.app/',
                robots: 'noindex, follow',
                ogType: 'website',
                ogTitle: 'Halaman Tidak Ditemukan',
                ogDescription: '',
                ogImage: '/images/logo.png',
                twitterTitle: 'Halaman Tidak Ditemukan',
                twitterDescription: '',
                twitterImage: '/images/logo.png',
                css: ['/css/home.css'],
                jsonLd: [],
                extraHead: ''
            };
        }
        req.app.render(view, data, function (err, body) {
            if (err) return next(err);
            data.body = body;
            return req.app.render('layouts/main', data, function (err2, html) {
                if (err2) return next(err2);
                return res.type('html').send(html);
            });
        });
    };
    next();
});

/* ---------- Halaman publik & admin ---------- */
app.use('/', publicRoutes);
app.use('/admin', adminRoutes);

/* ---------- Proteksi file sensitif ---------- */
app.use(blockSensitivePaths);

/* ---------- File statis (halaman lama, CSS, JS, gambar) ---------- */
// Di Vercel, aset statis dilayani CDN sebelum fungsi dipanggil; middleware ini
// dipakai untuk server lokal (npm run dev) dan sebagai lapisan cadangan.
app.use(express.static(ROOT, {
    index: false,
    dotfiles: 'deny',
    extensions: ['html'],
    setHeaders: function (res, filePath) {
        if (/[\\/]data[\\/]/i.test(filePath) || /[\\/]src[\\/]/i.test(filePath) || /[\\/]lib[\\/]/i.test(filePath) || /[\\/]views[\\/]/i.test(filePath)) {
            res.status(404);
        }
        if (/\.html$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache');
        }
    }
}));

/* ---------- 404 & error ---------- */
app.use(notFound);
app.use(errorHandler);

module.exports = app;
