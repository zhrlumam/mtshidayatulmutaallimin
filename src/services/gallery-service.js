'use strict';

/**
 * Layanan galeri: data/items dari GitHub (utama) dengan fallback lokal.
 */

const github = require('./github');
const localData = require('../fallback/gallery.fallback.json');

function sortItems(items) {
    return items.slice().sort(function (a, b) {
        const ta = a && a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b && b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (tb !== ta) return tb - ta;
        return Number(b && b.id) - Number(a && a.id);
    });
}

function normalizeItem(item) {
    const src = item || {};
    return {
        id: src.id,
        judul: String(src.judul || ''),
        deskripsi: String(src.deskripsi || ''),
        kategori: String(src.kategori || ''),
        gambar: String(src.gambar || ''),
        createdAt: src.createdAt || null,
        updatedAt: src.updatedAt || null
    };
}

let cache = { at: 0, value: null };
const CACHE_TTL_MS = 15 * 1000;

async function readGallery(options) {
    const opts = options || {};
    if (!opts.fresh && cache.value && Date.now() - cache.at < CACHE_TTL_MS) {
        return cache.value;
    }
    let value;
    if (github.githubConfigured()) {
        try {
            const file = await github.getFile(github.GALLERY_PATH);
            let items = [];
            if (file) {
                const parsed = JSON.parse(file.content);
                items = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.items) ? parsed.items : []);
            }
            value = { items: sortItems(items.map(normalizeItem)), sha: file ? file.sha : null, source: 'github' };
        } catch (err) {
            console.error('[gallery-service] gagal membaca GitHub, memakai data lokal:', err && err.message ? err.message : err);
        }
    }
    if (!value) {
        const items = Array.isArray(localData.items) ? localData.items : [];
        value = { items: sortItems(items.map(normalizeItem)), sha: null, source: 'local' };
    }
    cache = { at: Date.now(), value: value };
    return value;
}

function clearCache() {
    cache = { at: 0, value: null };
}

module.exports = { readGallery, clearCache, normalizeItem, sortItems };
