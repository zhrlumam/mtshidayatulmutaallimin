'use strict';

const { sendJson, withErrorHandling } = require('../lib/http');

// Endpoint tujuan rewrite untuk memblokir akses publik ke folder /data (sumber data CMS).
module.exports = withErrorHandling(async function handler(req, res) {
    sendJson(res, 404, { error: 'Tidak ditemukan.' });
});
