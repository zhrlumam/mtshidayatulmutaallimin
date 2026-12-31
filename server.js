'use strict';

/**
 * Server lokal untuk pengembangan / pengujian.
 * Di Vercel file ini tidak dipakai; Vercel memakai api/index.js tanpa listen().
 *
 * Jalankan: npm run dev  (default http://localhost:3000)
 */

const app = require('./src/app');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

if (require.main === module) {
    app.listen(PORT, HOST, function () {
        console.log('[dev] Server lokal berjalan di http://' + HOST + ':' + PORT);
    });
}

module.exports = app;
