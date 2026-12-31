'use strict';

const { HttpError, sendJson, methodNotAllowed, getJsonBody, getQuery, checkOrigin, withErrorHandling } = require('../lib/http');
const { getSession, requireAuth } = require('../lib/auth');
const { readArtikelStore, writeArtikelStore } = require('../lib/github');
const { sanitizeHtml, htmlToText, cleanText, slugify, isValidDate, sanitizeImagePath } = require('../lib/sanitize');

const STATUSES = ['draft', 'published'];

function has(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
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

function withoutKonten(article) {
    const copy = Object.assign({}, article);
    delete copy.konten;
    return copy;
}

function nextId(articles) {
    let max = 0;
    articles.forEach(function (item) {
        const n = Number(item && item.id);
        if (Number.isFinite(n) && n > max) max = n;
    });
    return Math.floor(max) + 1;
}

function uniqueSlug(articles, baseSlug, excludeId) {
    const base = slugify(baseSlug) || 'berita';
    const used = new Set();
    articles.forEach(function (item) {
        if (!item || String(item.id) === String(excludeId)) return;
        if (item.slug) used.add(String(item.slug).toLowerCase());
    });
    if (!used.has(base)) return base;
    let n = 2;
    while (used.has(base + '-' + n) && n < 10000) n++;
    return base + '-' + n;
}

function normalizeFields(body, base) {
    const b = base || {};
    const pick = function (key, fallback) {
        return has(body, key) ? body[key] : fallback;
    };

    const judulRaw = pick('judul', b.judul || '');
    const tanggalRaw = pick('tanggal', b.tanggal || '');
    const kategoriRaw = pick('kategori', b.kategori || '');
    const penulisRaw = pick('penulis', b.penulis || '');
    const ringkasanRaw = pick('ringkasan', b.ringkasan || '');
    const gambarRaw = pick('gambar', b.gambar || '');
    const kontenRaw = pick('konten', b.konten || '');

    const judul = cleanText(judulRaw, 220);
    const tanggal = cleanText(tanggalRaw, 10);
    const kategori = cleanText(kategoriRaw, 60);
    const penulis = cleanText(penulisRaw, 100);
    const ringkasan = cleanText(ringkasanRaw, 600);
    const gambar = gambarRaw ? sanitizeImagePath(gambarRaw) : '';
    const konten = sanitizeHtml(kontenRaw || '');

    if (!judul) {
        throw new HttpError(400, 'Judul artikel wajib diisi.');
    }
    if (!isValidDate(tanggal)) {
        throw new HttpError(400, 'Tanggal tidak valid. Gunakan format YYYY-MM-DD.');
    }
    if (gambarRaw && !gambar) {
        throw new HttpError(400, 'Path gambar utama tidak valid. Unggah gambar melalui CMS.');
    }

    return {
        judul: judul,
        tanggal: tanggal,
        kategori: kategori,
        penulis: penulis,
        gambar: gambar,
        ringkasan: ringkasan,
        konten: konten
    };
}

function assertPublishable(fields) {
    const missing = [];
    if (!fields.judul) missing.push('judul');
    if (!fields.tanggal) missing.push('tanggal');
    if (!fields.kategori) missing.push('kategori');
    if (!fields.penulis) missing.push('penulis');
    if (!fields.ringkasan) missing.push('ringkasan');
    if (!fields.gambar) missing.push('gambar utama');
    const text = htmlToText(fields.konten);
    if (!text || text.length < 10) missing.push('isi artikel');
    if (missing.length) {
        throw new HttpError(400, 'Lengkapi data berikut sebelum menerbitkan artikel: ' + missing.join(', ') + '.');
    }
}

function assertStatus(value) {
    if (STATUSES.indexOf(value) === -1) {
        throw new HttpError(400, 'Status artikel tidak dikenal.');
    }
    return value;
}

function findById(articles, id) {
    return articles.findIndex(function (item) {
        return String(item && item.id) === String(id);
    });
}

function checkClientSha(body, currentSha) {
    if (has(body, 'sha') && body.sha !== null && body.sha !== undefined && body.sha !== '') {
        if (!currentSha || String(body.sha) !== String(currentSha)) {
            throw new HttpError(409, 'Data telah diubah oleh admin lain. Muat ulang data lalu coba lagi.', 'CONFLICT');
        }
    }
}

async function handleGet(req, res) {
    const query = getQuery(req);
    const session = getSession(req);
    const store = await readArtikelStore();
    const articles = store.articles;

    // Detail artikel berdasarkan slug atau id
    const slugKey = query.slug !== undefined ? String(query.slug) : '';
    const idKey = query.id !== undefined ? String(query.id) : '';

    if (slugKey || idKey) {
        let found = null;
        if (slugKey) {
            found = articles.find(function (item) {
                return String(item.slug || '').toLowerCase() === slugKey.toLowerCase();
            });
        } else {
            const idx = findById(articles, idKey);
            if (idx !== -1) found = articles[idx];
        }
        if (!found) {
            throw new HttpError(404, 'Artikel tidak ditemukan.', 'NOT_FOUND');
        }
        if (!session && found.status !== 'published') {
            throw new HttpError(404, 'Artikel tidak ditemukan.', 'NOT_FOUND');
        }
        return sendJson(res, 200, { article: found });
    }

    const sorted = sortArticles(articles);
    if (session) {
        return sendJson(res, 200, {
            articles: sorted,
            sha: store.sha,
            total: sorted.length
        });
    }

    const published = sorted
        .filter(function (item) { return item.status === 'published'; })
        .map(withoutKonten);

    return sendJson(res, 200, {
        articles: published,
        total: published.length
    });
}

async function handlePost(req, res) {
    requireAuth(req);
    checkOrigin(req);
    const body = await getJsonBody(req);

    const store = await readArtikelStore();
    const articles = store.articles;
    checkClientSha(body, store.sha);

    const fields = normalizeFields(body, null);
    let status = has(body, 'status') ? assertStatus(body.status) : 'draft';
    if (status === 'published') {
        assertPublishable(fields);
    }

    const requestedSlug = has(body, 'slug') && body.slug ? slugify(body.slug) : slugify(fields.judul);
    const slug = uniqueSlug(articles, requestedSlug || fields.judul, null);
    const now = new Date().toISOString();
    const article = Object.assign({
        id: nextId(articles),
        slug: slug
    }, fields, {
        status: status,
        createdAt: now,
        updatedAt: now
    });

    const nextArticles = articles.concat([article]);
    const commitMessage = status === 'published'
        ? 'CMS: terbitkan artikel "' + article.judul + '"'
        : 'CMS: tambah draft artikel "' + article.judul + '"';
    const result = await writeArtikelStore(nextArticles, store.sha, commitMessage);

    return sendJson(res, 201, {
        ok: true,
        article: article,
        sha: result.sha,
        message: status === 'published' ? 'Artikel berhasil diterbitkan.' : 'Draft artikel berhasil disimpan.'
    });
}

async function handlePut(req, res) {
    requireAuth(req);
    checkOrigin(req);
    const body = await getJsonBody(req);

    if (!has(body, 'id') && !has(body, 'slug')) {
        throw new HttpError(400, 'ID artikel wajib disertakan.');
    }

    const store = await readArtikelStore();
    const articles = store.articles;
    checkClientSha(body, store.sha);

    let index = -1;
    if (has(body, 'id')) {
        index = findById(articles, body.id);
    } else {
        index = articles.findIndex(function (item) {
            return String(item.slug || '').toLowerCase() === String(body.slug).toLowerCase();
        });
    }
    if (index === -1) {
        throw new HttpError(404, 'Artikel tidak ditemukan.', 'NOT_FOUND');
    }

    const existing = articles[index];
    const action = typeof body.action === 'string' ? body.action : '';

    // Aksi cepat: publish / unpublish
    if (action === 'publish' || action === 'unpublish') {
        const nextStatus = action === 'publish' ? 'published' : 'draft';
        if (nextStatus === 'published') {
            assertPublishable(existing);
        }
        const updated = Object.assign({}, existing, {
            status: nextStatus,
            updatedAt: new Date().toISOString()
        });
        const nextArticles = articles.slice();
        nextArticles[index] = updated;
        const commitMessage = nextStatus === 'published'
            ? 'CMS: terbitkan artikel "' + updated.judul + '"'
            : 'CMS: batalkan publikasi artikel "' + updated.judul + '"';
        const result = await writeArtikelStore(nextArticles, store.sha, commitMessage);
        return sendJson(res, 200, {
            ok: true,
            article: updated,
            sha: result.sha,
            message: nextStatus === 'published' ? 'Artikel berhasil diterbitkan.' : 'Publikasi artikel dibatalkan (kini draft).'
        });
    }

    // Update penuh
    const fields = normalizeFields(body, existing);
    let status = existing.status || 'draft';
    if (has(body, 'status')) {
        status = assertStatus(body.status);
    }

    let slug = existing.slug;
    if (has(body, 'slug')) {
        const candidate = slugify(body.slug);
        if (candidate && candidate !== slug) {
            slug = uniqueSlug(articles, candidate, existing.id);
        }
    }
    if (!slug) {
        slug = uniqueSlug(articles, fields.judul, existing.id);
    }

    if (status === 'published') {
        assertPublishable(fields);
    }

    const updated = Object.assign({}, existing, fields, {
        slug: slug,
        status: status,
        updatedAt: new Date().toISOString()
    });
    const nextArticles = articles.slice();
    nextArticles[index] = updated;

    const commitMessage = status === 'published'
        ? 'CMS: perbarui artikel "' + updated.judul + '"'
        : 'CMS: perbarui draft "' + updated.judul + '"';
    const result = await writeArtikelStore(nextArticles, store.sha, commitMessage);

    return sendJson(res, 200, {
        ok: true,
        article: updated,
        sha: result.sha,
        message: status === 'published' ? 'Perubahan artikel disimpan dan diterbitkan.' : 'Draft artikel berhasil diperbarui.'
    });
}

async function handleDelete(req, res) {
    requireAuth(req);
    checkOrigin(req);

    const query = getQuery(req);
    let body = {};
    if (req.method === 'DELETE') {
        // Body boleh kosong; ambil dari query agar kompatibel dengan berbagai klien.
        const rawBody = req.body;
        if (rawBody && typeof rawBody === 'object' && !Buffer.isBuffer(rawBody)) {
            body = rawBody;
        }
    }

    const id = has(query, 'id') ? query.id : body.id;
    if (id === undefined || id === null || id === '') {
        throw new HttpError(400, 'ID artikel wajib disertakan.');
    }

    const store = await readArtikelStore();
    const articles = store.articles;

    const clientSha = has(query, 'sha') ? query.sha : body.sha;
    if (clientSha && String(clientSha) !== String(store.sha)) {
        throw new HttpError(409, 'Data telah diubah oleh admin lain. Muat ulang data lalu coba lagi.', 'CONFLICT');
    }

    const index = findById(articles, id);
    if (index === -1) {
        throw new HttpError(404, 'Artikel tidak ditemukan.', 'NOT_FOUND');
    }

    const removed = articles[index];
    const nextArticles = articles.slice();
    nextArticles.splice(index, 1);
    const result = await writeArtikelStore(nextArticles, store.sha, 'CMS: hapus artikel "' + removed.judul + '"');

    return sendJson(res, 200, {
        ok: true,
        deletedId: removed.id,
        sha: result.sha,
        message: 'Artikel berhasil dihapus.'
    });
}

module.exports = withErrorHandling(async function handler(req, res) {
    switch (req.method) {
        case 'GET':
            return handleGet(req, res);
        case 'POST':
            return handlePost(req, res);
        case 'PUT':
            return handlePut(req, res);
        case 'DELETE':
            return handleDelete(req, res);
        default:
            return methodNotAllowed(res, ['GET', 'POST', 'PUT', 'DELETE']);
    }
});
