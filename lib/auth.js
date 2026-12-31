'use strict';

/**
 * Autentikasi admin berbasis session cookie bertanda tangan HMAC-SHA256.
 * Tidak ada database: kredensial berasal dari Environment Variables.
 */

const crypto = require('crypto');
const { HttpError } = require('./http');

const COOKIE_NAME = 'cms_session';
const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 jam

function env(name) {
    const value = process.env[name];
    return value ? String(value).trim() : '';
}

function b64url(input) {
    return Buffer.from(input).toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
}

function fromB64url(input) {
    let value = String(input).replace(/-/g, '+').replace(/_/g, '/');
    while (value.length % 4) value += '=';
    return Buffer.from(value, 'base64');
}

function timingSafeEqualStr(a, b) {
    const hashA = crypto.createHash('sha256').update(String(a), 'utf8').digest();
    const hashB = crypto.createHash('sha256').update(String(b), 'utf8').digest();
    return crypto.timingSafeEqual(hashA, hashB);
}

function getSecret() {
    const secret = env('SESSION_SECRET');
    if (!secret || secret.length < 16) {
        throw new HttpError(500, 'SESSION_SECRET belum dikonfigurasi (minimal 16 karakter).', 'NOT_CONFIGURED');
    }
    return secret;
}

function credentialsConfigured() {
    return Boolean(env('ADMIN_USERNAME') && (env('ADMIN_PASSWORD') || env('ADMIN_PASSWORD_HASH')));
}

/**
 * Daftar Environment Variable admin yang belum diisi / tidak valid.
 * Hanya berisi NAMA variabel (tidak pernah berisi nilai/rahasia).
 */
function missingAuthEnv() {
    const missing = [];
    if (!env('ADMIN_USERNAME')) missing.push('ADMIN_USERNAME');
    if (!env('ADMIN_PASSWORD') && !env('ADMIN_PASSWORD_HASH')) missing.push('ADMIN_PASSWORD');
    const secret = env('SESSION_SECRET');
    if (!secret || secret.length < 16) missing.push('SESSION_SECRET');
    return missing;
}

/**
 * Verifikasi password terhadap hash scrypt.
 * Format hash: "scrypt:<saltHex>:<keyHex>" (64-byte key, salt 16-byte).
 * Dibuat dengan `npm run hash-password -- <password>`.
 */
function verifyPasswordHash(password, stored) {
    const parts = String(stored || '').split(':');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    if (!salt.length || !expected.length) return false;
    try {
        const actual = crypto.scryptSync(String(password), salt, expected.length, { N: 16384, r: 8, p: 1 });
        return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
    } catch (err) {
        return false;
    }
}

function checkCredentials(username, password) {
    const expectedUser = env('ADMIN_USERNAME');
    const expectedPass = env('ADMIN_PASSWORD');
    const expectedHash = env('ADMIN_PASSWORD_HASH');
    if (!expectedUser || (!expectedPass && !expectedHash)) {
        throw new HttpError(500, 'Akun admin belum dikonfigurasi di Environment Variables (ADMIN_USERNAME, ADMIN_PASSWORD / ADMIN_PASSWORD_HASH).', 'NOT_CONFIGURED');
    }
    const userOk = timingSafeEqualStr(username, expectedUser);
    if (!userOk) return false;
    if (expectedHash) return verifyPasswordHash(password, expectedHash);
    return timingSafeEqualStr(password, expectedPass);
}

function signSession(username) {
    const now = Math.floor(Date.now() / 1000);
    const payload = b64url(JSON.stringify({
        sub: username,
        iat: now,
        exp: now + SESSION_TTL_SECONDS
    }));
    const signature = crypto.createHmac('sha256', getSecret()).update(payload).digest();
    return payload + '.' + b64url(signature);
}

function parseCookies(req) {
    const header = req && req.headers ? req.headers.cookie : '';
    const out = {};
    if (!header) return out;
    String(header).split(';').forEach(function (part) {
        const idx = part.indexOf('=');
        if (idx === -1) return;
        const key = part.slice(0, idx).trim();
        const value = part.slice(idx + 1).trim();
        if (key) {
            try {
                out[key] = decodeURIComponent(value);
            } catch (err) {
                out[key] = value;
            }
        }
    });
    return out;
}

function getSession(req) {
    if (!req) return null;
    const cookies = parseCookies(req);
    const token = cookies[COOKIE_NAME];
    if (!token) return null;

    try {
        const parts = token.split('.');
        if (parts.length !== 2) return null;
        const payload = parts[0];
        const given = fromB64url(parts[1]);
        const expected = crypto.createHmac('sha256', getSecret()).update(payload).digest();
        if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
            return null;
        }
        const data = JSON.parse(fromB64url(payload).toString('utf8'));
        const now = Math.floor(Date.now() / 1000);
        if (!data || typeof data.sub !== 'string' || !data.sub || !data.exp || data.exp <= now) {
            return null;
        }
        return { username: data.sub, exp: data.exp };
    } catch (err) {
        return null;
    }
}

function requireAuth(req) {
    const session = getSession(req);
    if (!session) {
        throw new HttpError(401, 'Silakan masuk sebagai admin terlebih dahulu.', 'UNAUTHORIZED');
    }
    return session;
}

function isSecureRequest(req) {
    if (env('VERCEL') === '1' || env('FORCE_SECURE_COOKIE') === '1') return true;
    const proto = req && req.headers ? String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase() : '';
    return proto === 'https';
}

function buildCookie(req, token, maxAge) {
    const parts = [
        COOKIE_NAME + '=' + token,
        'Path=/',
        'HttpOnly',
        'SameSite=Lax',
        'Max-Age=' + maxAge
    ];
    if (isSecureRequest(req)) parts.push('Secure');
    return parts.join('; ');
}

function createSessionCookie(req, username) {
    return buildCookie(req, signSession(username), SESSION_TTL_SECONDS);
}

function clearSessionCookie(req) {
    return buildCookie(req, '', 0);
}

module.exports = {
    COOKIE_NAME,
    SESSION_TTL_SECONDS,
    credentialsConfigured,
    missingAuthEnv,
    checkCredentials,
    createSessionCookie,
    clearSessionCookie,
    getSession,
    requireAuth
};
