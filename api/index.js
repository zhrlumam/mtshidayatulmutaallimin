'use strict';

/**
 * Entry Vercel Function untuk aplikasi Express (SSR EJS + API).
 * Vercel memanggil handler ini untuk route yang di-rewrite di vercel.json.
 * Tidak ada server.listen() di produksi; Express app bersifat callable (req, res).
 */

const app = require('../src/app');

module.exports = function handler(req, res) {
    return app(req, res);
};
