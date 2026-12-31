'use strict';

const crypto = require('crypto');
const { HttpError, sendJson, methodNotAllowed, getJsonBody, checkOrigin, withErrorHandling } = require('../lib/http');
const { requireAuth } = require('../lib/auth');
const { putFile } = require('../lib/github');
const { slugify } = require('../lib/sanitize');

const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB
const UPLOAD_DIRS = {
    artikel: 'assets/images/artikel/',
    galeri: 'assets/images/galeri/'
};
const UPLOAD_DIR = UPLOAD_DIRS.artikel;

const TYPES = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
};

function sniffExtension(buffer) {
    if (buffer.length >= 3 && buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) return 'jpg';
    if (buffer.length >= 8 &&
        buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47 &&
        buffer[4] === 0x0D && buffer[5] === 0x0A && buffer[6] === 0x1A && buffer[7] === 0x0A) return 'png';
    if (buffer.length >= 12 &&
        buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
        buffer.slice(8, 12).toString('ascii') === 'WEBP') return 'webp';
    return null;
}

function baseNameWithoutExt(filename) {
    const base = String(filename || 'gambar').split(/[\\/]/).pop() || 'gambar';
    const withoutExt = base.replace(/\.[a-z0-9]+$/i, '');
    const slug = slugify(withoutExt).slice(0, 40);
    return slug || 'gambar';
}

module.exports = withErrorHandling(async function handler(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
    requireAuth(req);
    checkOrigin(req);

    const body = await getJsonBody(req);
    const filename = typeof body.filename === 'string' ? body.filename : '';
    const contentType = typeof body.contentType === 'string' ? body.contentType.toLowerCase().trim() : '';
    const folder = typeof body.folder === 'string' && UPLOAD_DIRS[body.folder] ? body.folder : 'artikel';
    const uploadDir = UPLOAD_DIRS[folder] || UPLOAD_DIR;

    let data = typeof body.data === 'string' ? body.data : '';
    if (!data) {
        throw new HttpError(400, 'Data gambar wajib dikirim.');
    }

    // Terima juga format data URL: data:image/png;base64,....
    const commaIdx = data.indexOf(',');
    if (data.startsWith('data:') && commaIdx !== -1) {
        const header = data.slice(0, commaIdx);
        const headerType = header.slice(5).split(';')[0].toLowerCase();
        if (!contentType && TYPES[headerType]) {
            // gunakan tipe dari data URL bila contentType tidak dikirim
        }
        data = data.slice(commaIdx + 1);
    }

    data = data.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
        throw new HttpError(400, 'Format data gambar (base64) tidak valid.');
    }
    if (data.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 16) {
        throw new HttpError(413, 'Ukuran gambar melebihi batas maksimal 3 MB.');
    }

    const buffer = Buffer.from(data, 'base64');
    if (!buffer.length) {
        throw new HttpError(400, 'File gambar kosong.');
    }
    if (buffer.length > MAX_IMAGE_BYTES) {
        throw new HttpError(413, 'Ukuran gambar melebihi batas maksimal 3 MB.');
    }

    const sniffed = sniffExtension(buffer);
    if (!sniffed) {
        throw new HttpError(400, 'Format gambar tidak didukung. Gunakan JPG, JPEG, PNG, atau WebP.');
    }

    let ext = sniffed;
    if (contentType && TYPES[contentType]) {
        const declared = TYPES[contentType];
        // JPG/JPEG dianggap sama
        if (declared !== sniffed) {
            throw new HttpError(400, 'Tipe konten gambar tidak sesuai dengan isi file.');
        }
        ext = declared;
    } else if (contentType && !TYPES[contentType]) {
        throw new HttpError(400, 'Tipe gambar tidak didukung. Gunakan JPG, JPEG, PNG, atau WebP.');
    }

    const unique = Date.now().toString(36) + '-' + crypto.randomBytes(4).toString('hex');
    const name = baseNameWithoutExt(filename) + '-' + unique + '.' + ext;
    const path = uploadDir + name;

    await putFile(path, buffer, 'Upload gambar ' + folder + ': ' + name);

    sendJson(res, 201, {
        ok: true,
        path: path,
        url: '/' + path,
        name: name,
        size: buffer.length,
        contentType: contentType || ('image/' + (ext === 'jpg' ? 'jpeg' : ext))
    });
});
