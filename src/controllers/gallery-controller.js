'use strict';

/**
 * Controller galeri publik: merender halaman /galeri beserta item galeri
 * dinamis dari data/gallery.json (server-side), sehingga tetap terbaca
 * mesin pencari dan tetap tampil bila JavaScript gagal dimuat.
 */

const seo = require('../utils/seo');
const { readGallery } = require('../services/gallery-service');
const { sanitizeImagePath } = require('../utils/validation');

const STATIC_FILTER_KEYS = ['all', 'wisudawan', 'pramuka', 'wisuda', 'kemah', 'matsama', 'ziarah', 'doloe'];
const STATIC_PHOTO_COUNT = 81;

function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function gallerySlug(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/['\u2018\u2019]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .replace(/-{2,}/g, '-')
        .slice(0, 60);
}

function prepareDynamicGallery(items) {
    const chips = [];
    const out = [];
    (Array.isArray(items) ? items : []).forEach(function (item) {
        if (!item || !item.gambar) return;
        const src = sanitizeImagePath(item.gambar);
        if (!src) return;
        const title = String(item.judul || 'Galeri Madrasah');
        const desc = String(item.deskripsi || '');
        const categoryLabel = String(item.kategori || '').trim() || 'Lainnya';
        const key = gallerySlug(categoryLabel) || 'lainnya';
        if (STATIC_FILTER_KEYS.indexOf(key) === -1 && !chips.some(function (c) { return c.key === key; })) {
            chips.push({ key: key, label: categoryLabel });
        }
        const alt = desc
            ? title + ' — ' + desc.slice(0, 140) + " | MTs Hidayatul Muta'allimin"
            : 'Foto kegiatan ' + title + " MTs Hidayatul Muta'allimin";
        out.push({
            src: src,
            key: key,
            title: title,
            alt: alt,
            html: (
                '<figure class="gallery-item" data-cat="' + escapeHtml(key) + '">\n' +
                '  <button type="button" class="gallery-btn" data-src="' + escapeHtml(src) + '" data-cat="' + escapeHtml(key) +
                '" data-title="' + escapeHtml(title) + '" aria-label="Perbesar foto ' + escapeHtml(title) + '">\n' +
                '    <img loading="lazy" decoding="async" src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) + '">\n' +
                '    <span class="gallery-overlay"><i class="fas fa-arrows-alt" aria-hidden="true"></i><span class="gallery-overlay-text">Perbesar</span></span>\n' +
                '  </button>\n' +
                '</figure>'
            )
        });
    });
    return { chips: chips, items: out };
}

async function galeri(req, res) {
    const site = res.locals.site;
    let items = [];
    try {
        const store = await readGallery({ fresh: true });
        items = store.items || [];
    } catch (err) {
        console.error('[galeri] gagal memuat galeri dinamis:', err && err.message ? err.message : err);
    }
    const dynamic = prepareDynamicGallery(items);
    const description = 'Galeri foto kegiatan siswa dan madrasah ' + site.siteNameFull + ': wisuda, pramuka, kemah, matsama, ziarah, dan dokumentasi lainnya.';
    res.locals.active = 'galeri';
    res.locals.scripts = ['/js/home.js', '/js/pages.js'];
    res.locals.meta = seo.buildMeta(site, {
        title: 'Galeri Kegiatan — ' + site.siteNameFull,
        description: description,
        keywords: site.keywords,
        canonicalPath: '/galeri',
        css: ['/css/home.css', '/css/pages.css'],
        jsonLd: [
            seo.webpageJsonLd('Galeri Kegiatan', '/galeri', description),
            seo.breadcrumbJsonLd([{ name: 'Beranda', url: '/' }, { name: 'Galeri', url: '/galeri' }])
        ]
    });
    res.renderPage('pages/galeri', {
        dynamicGallery: dynamic,
        totalPhotos: STATIC_PHOTO_COUNT + dynamic.items.length
    });
}

module.exports = { galeri, prepareDynamicGallery, gallerySlug, escapeHtml };
