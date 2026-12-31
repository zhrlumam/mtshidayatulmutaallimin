'use strict';

const { sendJson, methodNotAllowed, checkOrigin, withErrorHandling } = require('../../lib/http');
const { clearSessionCookie } = require('../../lib/auth');

module.exports = withErrorHandling(async function handler(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
    checkOrigin(req);
    sendJson(res, 200, { ok: true, message: 'Berhasil keluar.' }, {
        'Set-Cookie': clearSessionCookie(req)
    });
});
