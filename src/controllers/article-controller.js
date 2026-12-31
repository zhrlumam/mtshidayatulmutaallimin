'use strict';

/**
 * Controller artikel publik: daftar artikel (/artikel) dan detail SSR
 * (/artikel/:slug). Hanya artikel berstatus "published" yang dirender.
 */

const seo = require('../utils/seo');
const { getPublishedArticles, findPublishedBySlug, formatTanggal } = require('../services/article-service');

const PAGE_SIZE = 6;
const LEGACY_SLUG = /^artikel[1-8]$/i;

function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function detailUrl(slug) {
    return '/artikel/' + encodeURIComponent(slug);
}

function assetUrl(pathOrUrl) {
    const value = String(pathOrUrl || '');
    if (!value) return '';
    if (/^https?:\/\//i.test(value)) return value;
    return '/' + value.replace(/^\/+/, '');
}

function buildCardHtml(item, isFeatured) {
    const cardClass = isFeatured ? 'post-card post-card--featured' : 'post-card';
    return (
        '<article class="' + cardClass + '">' +
        '  <a class="post-link" href="' + escapeHtml(detailUrl(item.slug)) + '">' +
        '    <div class="post-media">' +
        '      <span class="post-tag">' + escapeHtml(item.kategori) + '</span>' +
        '      <img src="' + escapeHtml(item.gambar) + '" alt="' + escapeHtml(item.judul) + '" loading="lazy">' +
        '    </div>' +
        '    <div class="post-body">' +
        '      <div class="post-meta">' +
        '        <i class="fas fa-user" aria-hidden="true"></i>' +
        '        <span>' + escapeHtml(item.penulis) + '</span>' +
        '        <span aria-hidden="true">&middot;</span>' +
        '        <i class="fas fa-calendar-alt" aria-hidden="true"></i>' +
        '        <time datetime="' + escapeHtml(item.tanggal) + '">' + escapeHtml(item.tanggalTampil || formatTanggal(item.tanggal)) + '</time>' +
        '      </div>' +
        '      <h3>' + escapeHtml(item.judul) + '</h3>' +
        '      <p class="post-summary">' + escapeHtml(item.ringkasan) + '</p>' +
        '      <span class="read-more">Baca selengkapnya <i class="fas fa-arrow-right" aria-hidden="true"></i></span>' +
        '    </div>' +
        '  </a>' +
        '</article>'
    );
}

function buildListHtml(articles, visibleCount) {
    const toShow = articles.slice(0, visibleCount);
    if (!toShow.length) return '';
    let html = '';
    html += buildCardHtml(toShow[0], true);
    if (toShow.length > 1) {
        html += '<div class="articles-grid">';
        for (let i = 1; i < toShow.length; i++) html += buildCardHtml(toShow[i], false);
        html += '</div>';
    }
    return html;
}

function buildFilterHtml(articles) {
    const categories = ['Semua'];
    articles.forEach(function (item) {
        if (item.kategori && categories.indexOf(item.kategori) === -1) categories.push(item.kategori);
    });
    return categories.map(function (cat) {
        const active = cat === 'Semua';
        return '<button type="button" class="filter-chip' + (active ? ' is-active' : '') + '"' +
            ' data-category="' + escapeHtml(cat) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
            escapeHtml(cat) + '</button>';
    }).join('');
}

async function listArtikel(req, res) {
    // Kompatibilitas URL lama: /artikel?slug=... -> /artikel/:slug (SSR).
    const legacySlug = typeof req.query.slug === 'string' ? req.query.slug.trim() : '';
    if (legacySlug) {
        return res.redirect(301, detailUrl(legacySlug));
    }

    const site = res.locals.site;
    let published = [];
    try {
        published = await getPublishedArticles({ fresh: true });
    } catch (err) {
        console.error('[artikel] gagal memuat artikel:', err && err.message ? err.message : err);
    }
    const description = 'Kumpulan berita, prestasi, kegiatan, dan informasi terbaru ' + site.siteNameFull + '.';
    res.locals.active = 'artikel';
    res.locals.scripts = ['/js/home.js', '/js/pages.js', '/js/data-artikel.js', '/js/artikel-cms.js', '/js/artikel.js'];
    res.locals.meta = seo.buildMeta(site, {
        title: 'Artikel ' + site.siteNameFull,
        description: description,
        keywords: site.keywords,
        canonicalPath: '/artikel',
        css: ['/css/home.css', '/css/pages.css', '/css/artikel.css'],
        jsonLd: [
            seo.webpageJsonLd('Artikel Terbaru', '/artikel', description),
            seo.breadcrumbJsonLd([{ name: 'Beranda', url: '/' }, { name: 'Artikel', url: '/artikel' }])
        ]
    });
    res.renderPage('pages/artikel', {
        ssrArticlesHtml: buildListHtml(published, PAGE_SIZE),
        ssrFiltersHtml: buildFilterHtml(published),
        ssrHasMore: published.length > PAGE_SIZE,
        ssrTotal: published.length
    });
}

async function detailArtikel(req, res, next) {
    const site = res.locals.site;
    const slug = String(req.params.slug || '').trim();
    if (!slug) return next();

    if (LEGACY_SLUG.test(slug)) {
        // Artikel lama tetap memakai URL lamanya (/artikel1 … /artikel8).
        return res.redirect(301, '/' + slug.toLowerCase());
    }

    let article;
    let all = [];
    try {
        article = await findPublishedBySlug(slug, { fresh: true });
        all = await getPublishedArticles({ fresh: true });
    } catch (err) {
        console.error('[artikel] gagal memuat detail:', err && err.message ? err.message : err);
        return next(err);
    }
    if (!article) return next();

    // Lindungi URL lama: bila ada halaman statis artikelN.html untuk slug ini, arahkan ke sana.
    const legacyMatch = /^artikel([1-8])$/i.exec(article.slug || '');
    if (legacyMatch) return res.redirect(301, '/' + String(article.slug).toLowerCase());

    const related = all
        .filter(function (item) { return item.slug !== article.slug; })
        .slice(0, 3)
        .map(function (item) {
            return {
                judul: item.judul,
                slug: item.slug,
                url: detailUrl(item.slug),
                gambarUrl: assetUrl(item.gambar),
                kategori: item.kategori
            };
        });
    const coverUrl = assetUrl(article.gambar);
    const canonicalPath = detailUrl(article.slug);
    const image = article.gambar ? seo.absUrl(article.gambar) : seo.absUrl((site.seo && site.seo.ogImage) || '/images/logo.png');
    const description = article.ringkasan || ('Artikel ' + site.siteNameFull);

    res.locals.active = 'artikel';
    res.locals.scripts = ['/js/home.js', '/js/pages.js'];
    res.locals.meta = seo.buildMeta(site, {
        title: article.judul + ' — Artikel ' + site.siteName,
        description: description,
        keywords: [site.keywords, article.kategori, article.judul].filter(Boolean).join(', '),
        canonicalPath: canonicalPath,
        image: image,
        ogType: 'article',
        ogTitle: article.judul,
        ogDescription: description,
        css: ['/css/home.css', '/css/pages.css', '/css/artikel.css'],
        article: {
            publishedTime: article.tanggal,
            modifiedTime: article.updatedAt || article.tanggal,
            author: article.penulis || 'Admin Madrasah',
            section: article.kategori || 'Artikel'
        },
        jsonLd: [
            seo.articleJsonLd(article, site),
            seo.breadcrumbJsonLd([
                { name: 'Beranda', url: '/' },
                { name: 'Artikel', url: '/artikel' },
                { name: article.judul, url: canonicalPath }
            ])
        ]
    });
    // Tautan berbagi dirender di server agar tetap berfungsi tanpa JavaScript.
    const shareTarget = encodeURIComponent(seo.absUrl(canonicalPath));
    const shareText = encodeURIComponent(article.judul);
    const share = {
        wa: 'https://api.whatsapp.com/send?text=' + shareText + '%20-%20' + shareTarget,
        fb: 'https://www.facebook.com/sharer/sharer.php?u=' + shareTarget,
        ig: 'https://www.instagram.com/?url=' + shareTarget,
        yt: 'https://www.youtube.com/share?url=' + shareTarget,
        li: 'https://www.linkedin.com/sharing/share-offsite/?url=' + shareTarget
    };
    res.renderPage('pages/artikel-detail', {
        article: article,
        coverUrl: coverUrl,
        related: related,
        shareTitle: article.judul,
        share: share
    });
}

module.exports = { listArtikel, detailArtikel, buildCardHtml, escapeHtml, detailUrl, assetUrl };
