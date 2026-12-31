'use strict';

/**
 * Controller halaman publik statis (home, profil, informasi, kontak),
 * sitemap.xml dinamis, dan robots.txt.
 */

const seo = require('../utils/seo');
const { getPublishedArticles } = require('../services/article-service');

const NAV_ITEMS = [
    { key: 'home', href: '/', label: 'Home' },
    { key: 'artikel', href: '/artikel', label: 'Artikel' },
    { key: 'galeri', href: '/galeri', label: 'Galeri' },
    { key: 'ekstrakurikuler', href: '/ekstrakulikuler', label: 'Ekstrakurikuler' },
    { key: 'prestasi', href: '/prestasi', label: 'Prestasi' },
    { key: 'informasi', href: '/informasi', label: 'Informasi' },
    { key: 'kontak', href: '/kontak', label: 'Kontak' }
];

function home(req, res) {
    const site = res.locals.site;
    res.locals.active = 'home';
    res.locals.scripts = ['/js/home.js'];
    res.locals.meta = seo.buildMeta(site, {
        title: (site.seo && site.seo.title) || (site.siteNameFull + ' — ' + site.tagline),
        description: (site.seo && site.seo.description) || site.description,
        keywords: site.keywords,
        canonicalPath: '/',
        css: ['/css/home.css?v=2'],
        jsonLd: [seo.organizationJsonLd(site), seo.websiteJsonLd(site)]
    });
    res.renderPage('pages/home');
}

function profil(req, res) {
    const site = res.locals.site;
    res.locals.active = 'home';
    res.locals.scripts = ['/js/home.js', '/js/pages.js'];
    res.locals.meta = seo.buildMeta(site, {
        title: 'Profil Madrasah — ' + site.siteNameFull,
        description: 'Profil ' + site.siteNameFull + ': sejarah, visi, misi, dan fasilitas madrasah di Bugoharjo, Pucuk, Lamongan.',
        canonicalPath: '/profil',
        keywords: site.keywords,
        css: ['/css/home.css', '/css/pages.css'],
        jsonLd: [
            seo.webpageJsonLd('Profil Madrasah', '/profil', 'Profil ' + site.siteNameFull),
            seo.breadcrumbJsonLd([{ name: 'Beranda', url: '/' }, { name: 'Profil', url: '/profil' }])
        ]
    });
    res.renderPage('pages/profil');
}

function informasi(req, res) {
    const site = res.locals.site;
    const description = 'Pusat informasi resmi MTs Hidayatul Muta\'allimin Bugoharjo: Pengumuman, Agenda Madrasah, dan Unduhan Dokumen.';
    res.locals.active = 'informasi';
    res.locals.scripts = [
        '/js/home.js', '/js/pages.js', '/js/data-informasi.js', '/js/informasi.js',
        '/js/data-artikel.js', '/js/artikel-cms.js', '/js/informasi-berita.js'
    ];
    res.locals.meta = seo.buildMeta(site, {
        title: 'Informasi ' + site.siteNameFull,
        description: description,
        keywords: site.keywords,
        canonicalPath: '/informasi',
        css: ['/css/home.css', '/css/pages.css', '/css/artikel.css'],
        jsonLd: [
            seo.webpageJsonLd('Informasi, Pengumuman, dan Agenda', '/informasi', description),
            seo.breadcrumbJsonLd([{ name: 'Beranda', url: '/' }, { name: 'Informasi', url: '/informasi' }])
        ]
    });
    res.renderPage('pages/informasi');
}

function kontak(req, res) {
    const site = res.locals.site;
    const description = 'Hubungi MTs Hidayatul Muta\'allimin Bugoharjo, Pucuk, Lamongan: alamat, telepon, WhatsApp, email, dan formulir pesan.';
    res.locals.active = 'kontak';
    res.locals.scripts = ['/js/home.js', '/js/pages.js', '/js/kontak.js'];
    res.locals.meta = seo.buildMeta(site, {
        title: 'Kontak — ' + site.siteNameFull,
        description: description,
        keywords: site.keywords,
        canonicalPath: '/kontak',
        css: ['/css/home.css', '/css/pages.css'],
        jsonLd: [
            seo.webpageJsonLd('Kontak', '/kontak', description),
            seo.breadcrumbJsonLd([{ name: 'Beranda', url: '/' }, { name: 'Kontak', url: '/kontak' }])
        ]
    });
    res.renderPage('pages/kontak');
}

function xmlEscape(value) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

const STATIC_SITEMAP_PATHS = [
    '/', '/profil', '/informasi', '/artikel', '/galeri', '/kontak',
    '/ekstrakulikuler', '/eskulbanjari', '/eskulfutsal', '/eskuljurnalistik',
    '/eskulpaskibra', '/eskulpk', '/eskulpramuka', '/eskulsilat',
    '/galeridoloe', '/galerikemah', '/galerimatsama', '/galeripramuka',
    '/galeriwisuda', '/galeriwisudawan', '/galeriziarah',
    '/ppdb', '/prestasi',
    '/artikel1', '/artikel2', '/artikel3', '/artikel4',
    '/artikel5', '/artikel6', '/artikel7', '/artikel8'
];

async function sitemap(req, res) {
    let published = [];
    try {
        published = await getPublishedArticles({ fresh: true });
    } catch (err) {
        published = [];
    }
    const legacySlug = /^artikel[1-8]$/i;
    const dynamic = published.filter(function (a) { return a.slug && !legacySlug.test(a.slug); });

    const rows = [];
    STATIC_SITEMAP_PATHS.forEach(function (p) {
        rows.push({ loc: seo.absUrl(p), lastmod: '' });
    });
    dynamic.forEach(function (a) {
        rows.push({ loc: seo.absUrl('/artikel/' + encodeURIComponent(a.slug)), lastmod: a.updatedAt || a.tanggal || '' });
    });

    const body = rows.map(function (row) {
        return '  <url>\n    <loc>' + xmlEscape(row.loc) + '</loc>' +
            (row.lastmod ? '\n    <lastmod>' + xmlEscape(String(row.lastmod).slice(0, 10)) + '</lastmod>' : '') +
            '\n  </url>';
    }).join('\n');

    res.type('application/xml').set('Cache-Control', 'public, max-age=0, s-maxage=300').send(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + body + '\n</urlset>\n'
    );
}

function robots(req, res) {
    res.type('text/plain').send(
        'User-agent: *\nAllow: /\n\n# Halaman admin CMS\nDisallow: /admin\nDisallow: /admin/\nDisallow: /generator-artikel\nDisallow: /api/\n\nSitemap: ' + seo.absUrl('/sitemap.xml') + '\n'
    );
}

module.exports = { NAV_ITEMS, home, profil, informasi, kontak, sitemap, robots };
