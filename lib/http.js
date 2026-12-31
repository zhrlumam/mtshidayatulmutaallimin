'use strict';

/**
 * Helper HTTP untuk Vercel Serverless Functions (Node.js).
 * Tidak memakai dependensi eksternal.
 */

const MAX_BODY_BYTES = 4.5 * 1024 * 1024; // batas aman body request Vercel

class HttpError extends Error {
    constructor(status, message, code) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
        this.code = code || undefined;
    }
}

function sendJson(res, status, payload, extraHeaders) {
    const body = JSON.stringify(payload);
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (extraHeaders && typeof extraHeaders === 'object') {
        Object.keys(extraHeaders).forEach(function (key) {
            res.setHeader(key, extraHeaders[key]);
        });
    }
    res.end(body);
}

function methodNotAllowed(res, allowed) {
    res.setHeader('Allow', allowed.join(', '));
    sendJson(res, 405, { error: 'Metode tidak diizinkan.' });
}

function getQuery(req) {
    if (req.query && typeof req.query === 'object') {
        return req.query;
    }
    const out = {};
    try {
        const url = new URL(req.url || '/', 'http://localhost');
        url.searchParams.forEach(function (value, key) {
            if (Object.prototype.hasOwnProperty.call(out, key)) {
                out[key] = Array.isArray(out[key]) ? out[key].concat(value) : [out[key], value];
            } else {
                out[key] = value;
            }
        });
    } catch (err) {
        // abaikan URL tidak valid
    }
    return out;
}

async function getJsonBody(req) {
    let body = req.body;

    if (body === undefined || body === null) {
        const chunks = [];
        let size = 0;
        try {
            for await (const chunk of req) {
                const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                size += buf.length;
                if (size > MAX_BODY_BYTES) {
                    throw new HttpError(413, 'Ukuran permintaan terlalu besar.', 'PAYLOAD_TOO_LARGE');
                }
                chunks.push(buf);
            }
        } catch (err) {
            if (err instanceof HttpError) throw err;
            throw new HttpError(400, 'Gagal membaca data permintaan.');
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        if (!raw.trim()) return {};
        try {
            body = JSON.parse(raw);
        } catch (err) {
            throw new HttpError(400, 'Format JSON tidak valid.');
        }
    } else if (Buffer.isBuffer(body)) {
        try {
            body = JSON.parse(body.toString('utf8'));
        } catch (err) {
            throw new HttpError(400, 'Format JSON tidak valid.');
        }
    } else if (typeof body === 'string') {
        try {
            body = JSON.parse(body);
        } catch (err) {
            throw new HttpError(400, 'Format JSON tidak valid.');
        }
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'Data permintaan tidak valid.');
    }
    return body;
}

function getHeader(req, name) {
    if (!req || !req.headers) return '';
    const value = req.headers[name.toLowerCase()];
    if (Array.isArray(value)) return String(value[0] || '');
    return value ? String(value) : '';
}

/**
 * Perlindungan CSRF sederhana: jika browser mengirim header Origin,
 * pastikan host-nya sama dengan host situs.
 */
function checkOrigin(req) {
    const origin = getHeader(req, 'origin');
    if (!origin) return;
    let originHost;
    try {
        originHost = new URL(origin).host;
    } catch (err) {
        throw new HttpError(403, 'Asal permintaan tidak diizinkan.');
    }
    const host = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host');
    if (!host || originHost !== host) {
        throw new HttpError(403, 'Asal permintaan tidak diizinkan.');
    }
}

/**
 * Membungkus handler agar semua error dikembalikan sebagai JSON yang rapi.
 */
function withErrorHandling(handler) {
    return async function wrapped(req, res) {
        try {
            await handler(req, res);
        } catch (err) {
            if (err instanceof HttpError) {
                sendJson(res, err.status, { error: err.message, code: err.code });
            } else {
                console.error('[api] Unhandled error:', err && err.stack ? err.stack : err);
                sendJson(res, 500, { error: 'Terjadi kesalahan pada server.' });
            }
        }
    };
}

module.exports = {
    MAX_BODY_BYTES,
    HttpError,
    sendJson,
    methodNotAllowed,
    getQuery,
    getJsonBody,
    getHeader,
    checkOrigin,
    withErrorHandling
};
