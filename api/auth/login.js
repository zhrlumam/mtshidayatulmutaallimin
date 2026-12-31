'use strict';

const { HttpError, sendJson, methodNotAllowed, getJsonBody, checkOrigin, withErrorHandling, getHeader } = require('../../lib/http');
const { checkCredentials, createSessionCookie, credentialsConfigured } = require('../../lib/auth');

// Pembatas percobaan login sederhana (per instance serverless).
const attempts = new Map();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

function clientKey(req) {
    const forwarded = getHeader(req, 'x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();
    return getHeader(req, 'x-real-ip') || 'unknown';
}

function isRateLimited(key) {
    const now = Date.now();
    const entry = attempts.get(key);
    if (!entry || now > entry.resetAt) {
        attempts.set(key, { count: 0, resetAt: now + WINDOW_MS });
        return false;
    }
    return entry.count >= MAX_ATTEMPTS;
}

function recordFailure(key) {
    const now = Date.now();
    const entry = attempts.get(key);
    if (!entry || now > entry.resetAt) {
        attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    } else {
        entry.count += 1;
    }
}

function clearFailures(key) {
    attempts.delete(key);
}

function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

module.exports = withErrorHandling(async function handler(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
    checkOrigin(req);

    const key = clientKey(req);
    if (isRateLimited(key)) {
        throw new HttpError(429, 'Terlalu banyak percobaan login. Coba lagi beberapa menit lagi.', 'RATE_LIMITED');
    }

    const body = await getJsonBody(req);
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
        throw new HttpError(400, 'Username dan password wajib diisi.');
    }
    if (!credentialsConfigured()) {
        throw new HttpError(500, 'Akun admin belum dikonfigurasi di Environment Variables (ADMIN_USERNAME, ADMIN_PASSWORD).', 'NOT_CONFIGURED');
    }

    let valid = false;
    try {
        valid = checkCredentials(username, password);
    } catch (err) {
        throw err;
    }

    if (!valid) {
        recordFailure(key);
        await delay(350);
        throw new HttpError(401, 'Username atau password salah.');
    }

    clearFailures(key);
    const cookie = createSessionCookie(req, username);
    sendJson(res, 200, {
        ok: true,
        username: username,
        message: 'Berhasil masuk.'
    }, { 'Set-Cookie': cookie });
});
