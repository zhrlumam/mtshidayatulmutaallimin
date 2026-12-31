'use strict';

/**
 * API Galeri Madrasah — tanpa database.
 * Data disimpan di data/gallery.json pada repository GitHub (via Contents API + SHA).
 * - GET publik: daftar item galeri.
 * - GET admin (cookie sesi valid): daftar item + sha untuk penulisan.
 * - POST / PUT / DELETE: khusus admin.
 */

const { HttpError, sendJson, methodNotAllowed, getJsonBody, getQuery, checkOrigin, withErrorHandling } = require('../lib/http');
const { getSession, requireAuth } = require('../lib/auth');
const { getFile, putFile } = require('../lib/github');
const { cleanText, sanitizeImagePath } = require('../lib/sanitize');

const GALLERY_PATH = 'data/gallery.json';

async function readGalleryStore() {
    const file = await getFile(GALLERY_PATH);
    if (!file) return { items: [], sha: null };
    let parsed;
    try {
        parsed = JSON.parse(file.content);
    } catch (err) {
        throw new HttpError(500, 'File data/gallery.json rusak atau bukan JSON yang valid.', 'DATA_CORRUPT');
    }
    const items = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.items) ? parsed.items : null);
    if (!items) throw new HttpError(500, 'Struktur data/gallery.json tidak dikenali.', 'DATA_CORRUPT');
    return { items: items, sha: file.sha };
}

async function writeGalleryStore(items, sha, message) {
    const content = JSON.stringify({ items: items }, null, 2) + '\n';
    return putFile(GALLERY_PATH, content, message, sha);
}

function has(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
}

function sortItems(items) {
    return items.slice().sort(function (a, b) {
        const ta = a && a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b && b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (tb !== ta) return tb - ta;
        return Number(b && b.id) - Number(a && a.id);
    });
}

function nextId(items) {
    let max = 0;
    items.forEach(function (it) {
        const n = Number(it && it.id);
        if (Number.isFinite(n) && n > max) max = n;
    });
    return Math.floor(max) + 1;
}

function toPublic(item) {
    return {
        id: item.id,
        judul: item.judul,
        deskripsi: item.deskripsi || '',
        kategori: item.kategori || '',
        gambar: item.gambar,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt
    };
}

function normalizeFields(body, base) {
    const b = base || {};
    const pick = function (key, fallback) { return has(body, key) ? body[key] : fallback; };
    const judul = cleanText(pick('judul', b.judul || ''), 160);
    const deskripsi = cleanText(pick('deskripsi', b.deskripsi || ''), 600);
    const kategori = cleanText(pick('kategori', b.kategori || ''), 60);
    const gambarRaw = pick('gambar', b.gambar || '');
    const gambar = gambarRaw ? sanitizeImagePath(gambarRaw) : '';

    if (!judul) throw new HttpError(400, 'Judul gambar wajib diisi.');
    if (!gambar) throw new HttpError(400, 'Gambar wajib diunggah terlebih dahulu.');
    if (gambar.indexOf('assets/images/galeri/') !== 0) {
        throw new HttpError(400, 'Path gambar tidak valid. Unggah gambar melalui menu Galeri CMS.');
    }
    return { judul: judul, deskripsi: deskripsi, kategori: kategori, gambar: gambar };
}

function checkClientSha(body, currentSha) {
    if (has(body, 'sha') && body.sha !== null && body.sha !== undefined && body.sha !== '') {
        if (!currentSha || String(body.sha) !== String(currentSha)) {
            throw new HttpError(409, 'Data telah diubah oleh admin lain. Muat ulang data lalu coba lagi.', 'CONFLICT');
        }
    }
}

function findIndexById(items, id) {
    return items.findIndex(function (it) { return String(it && it.id) === String(id); });
}

module.exports = withErrorHandling(async function handler(req, res) {
    if (req.method === 'GET') {
        const session = getSession(req);
        const store = await readGalleryStore();
        const sorted = sortItems(store.items);
        const payload = { items: sorted.map(toPublic), total: sorted.length };
        if (session) payload.sha = store.sha;
        return sendJson(res, 200, payload);
    }

    requireAuth(req);
    checkOrigin(req);

    if (req.method === 'POST') {
        const body = await getJsonBody(req);
        const store = await readGalleryStore();
        checkClientSha(body, store.sha);

        const fields = normalizeFields(body, null);
        const now = new Date().toISOString();
        const item = Object.assign({ id: nextId(store.items) }, fields, { createdAt: now, updatedAt: now });
        const nextItems = store.items.concat([item]);
        const result = await writeGalleryStore(nextItems, store.sha, 'CMS: tambah galeri "' + item.judul + '"');
        return sendJson(res, 201, { ok: true, item: toPublic(item), sha: result.sha, message: 'Gambar galeri berhasil ditambahkan.' });
    }

    if (req.method === 'PUT') {
        const body = await getJsonBody(req);
        if (!has(body, 'id')) throw new HttpError(400, 'ID galeri wajib disertakan.');
        const store = await readGalleryStore();
        checkClientSha(body, store.sha);
        const index = findIndexById(store.items, body.id);
        if (index === -1) throw new HttpError(404, 'Item galeri tidak ditemukan.', 'NOT_FOUND');

        const existing = store.items[index];
        const fields = normalizeFields(body, existing);
        const updated = Object.assign({}, existing, fields, { updatedAt: new Date().toISOString() });
        const nextItems = store.items.slice();
        nextItems[index] = updated;
        const result = await writeGalleryStore(nextItems, store.sha, 'CMS: perbarui galeri "' + updated.judul + '"');
        return sendJson(res, 200, { ok: true, item: toPublic(updated), sha: result.sha, message: 'Item galeri berhasil diperbarui.' });
    }

    if (req.method === 'DELETE') {
        const query = getQuery(req);
        let body = {};
        if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) body = req.body;
        const id = has(query, 'id') ? query.id : body.id;
        if (id === undefined || id === null || id === '') throw new HttpError(400, 'ID galeri wajib disertakan.');

        const store = await readGalleryStore();
        const clientSha = has(query, 'sha') ? query.sha : body.sha;
        if (clientSha && String(clientSha) !== String(store.sha)) {
            throw new HttpError(409, 'Data telah diubah oleh admin lain. Muat ulang data lalu coba lagi.', 'CONFLICT');
        }
        const index = findIndexById(store.items, id);
        if (index === -1) throw new HttpError(404, 'Item galeri tidak ditemukan.', 'NOT_FOUND');
        const removed = store.items[index];
        const nextItems = store.items.slice();
        nextItems.splice(index, 1);
        const result = await writeGalleryStore(nextItems, store.sha, 'CMS: hapus galeri "' + removed.judul + '"');
        return sendJson(res, 200, { ok: true, deletedId: removed.id, sha: result.sha, message: 'Item galeri berhasil dihapus.' });
    }

    return methodNotAllowed(res, ['GET', 'POST', 'PUT', 'DELETE']);
});
