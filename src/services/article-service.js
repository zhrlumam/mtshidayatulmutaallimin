'use strict';

/**
 * Layanan artikel: membaca data dari GitHub (utama) dengan fallback ke
 * data/artikel.json lokal bila GitHub belum dikonfigurasi / tidak dapat dihubungi.
 */

const github = require('./github');
const { sanitizeHtml } = require('../../lib/sanitize');
const localData = require('../fallback/artikel.fallback.json');

const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function formatTanggal(iso) {
    const value = String(iso || '');
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) return value;
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    const day = parseInt(match[3], 10);
    if (!BULAN[month - 1]) return value;
    return day + ' ' + BULAN[month - 1] + ' ' + year;
}

function sortArticles(articles) {
    return articles.slice().sort(function (a, b) {
        const dateA = new Date(a.tanggal || 0).getTime() || 0;
        const dateB = new Date(b.tanggal || 0).getTime() || 0;
        if (dateB !== dateA) return dateB - dateA;
        const upA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const upB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        if (upB !== upA) return upB - upA;
        return Number(b.id) - Number(a.id);
    });
}

/**
 * Mengubah src/href relatif ("images/...", "assets/images/...") menjadi
 * root-absolute ("/images/...") agar konten artikel tetap benar saat
 * dirender di URL bertingkat seperti /artikel/:slug.
 */
function rootAbsoluteHtml(html) {
    return String(html || '').replace(/\b(src|href)=(["'])([^"']+)\2/gi, function (match, attr, quote, rawValue) {
        const value = String(rawValue).trim();
        if (!value) return match;
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#)/i.test(value)) return match;
        return attr + '=' + quote + '/' + value.replace(/^\.?\//, '') + quote;
    });
}

function normalizeArticle(article) {
    const src = article || {};
    const konten = rootAbsoluteHtml(sanitizeHtml(String(src.konten || '')));
    return {
        id: src.id,
        slug: String(src.slug || '').trim(),
        judul: String(src.judul || ''),
        tanggal: String(src.tanggal || ''),
        tanggalTampil: formatTanggal(src.tanggal),
        kategori: String(src.kategori || ''),
        penulis: String(src.penulis || ''),
        gambar: String(src.gambar || ''),
        ringkasan: String(src.ringkasan || ''),
        konten: konten,
        status: String(src.status || 'draft').toLowerCase() === 'published' ? 'published' : 'draft',
        createdAt: src.createdAt || null,
        updatedAt: src.updatedAt || null
    };
}

function localArticles() {
    return Array.isArray(localData.articles) ? localData.articles : [];
}

let cache = { at: 0, value: null };
const CACHE_TTL_MS = 15 * 1000;

/**
 * @param {object} [options] { fresh: boolean }
 * @returns {Promise<{articles: object[], sha: string|null, source: string}>}
 */
async function readArticles(options) {
    const opts = options || {};
    if (!opts.fresh && cache.value && Date.now() - cache.at < CACHE_TTL_MS) {
        return cache.value;
    }

    let value;
    if (github.githubConfigured()) {
        try {
            const store = await github.readArtikelStore();
            value = {
                articles: (store.articles || []).map(normalizeArticle),
                sha: store.sha || null,
                source: 'github'
            };
        } catch (err) {
            // Jangan gagalkan rendering halaman publik hanya karena GitHub bermasalah.
            console.error('[article-service] gagal membaca GitHub, memakai data lokal:', err && err.message ? err.message : err);
        }
    }
    if (!value) {
        value = {
            articles: localArticles().map(normalizeArticle),
            sha: null,
            source: 'local'
        };
    }
    cache = { at: Date.now(), value: value };
    return value;
}

async function getPublishedArticles(options) {
    const store = await readArticles(options);
    return sortArticles(store.articles.filter(function (item) { return item.status === 'published'; }));
}

async function findPublishedBySlug(slug, options) {
    const key = String(slug || '').trim().toLowerCase();
    if (!key) return null;
    const list = await getPublishedArticles(options);
    return list.find(function (item) { return item.slug.toLowerCase() === key; }) || null;
}

function clearCache() {
    cache = { at: 0, value: null };
}

module.exports = {
    formatTanggal,
    sortArticles,
    normalizeArticle,
    rootAbsoluteHtml,
    readArticles,
    getPublishedArticles,
    findPublishedBySlug,
    clearCache
};
