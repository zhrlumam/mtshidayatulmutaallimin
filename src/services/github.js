'use strict';

/**
 * Layanan GitHub (Contents API) — titik akses tunggal untuk semua data CMS.
 * Token hanya dibaca dari Environment Variables di sisi server, tidak pernah
 * dikirim ke browser. Semua penulisan memakai SHA terbaru (optimistic lock).
 */

const legacy = require('../../lib/github');

const ARTIKEL_PATH = legacy.ARTIKEL_PATH;
const GALLERY_PATH = 'data/gallery.json';
const SETTINGS_PATH = 'data/settings.json';

function githubConfigured() {
    return legacy.missingGithubEnv().length === 0;
}

module.exports = {
    ARTIKEL_PATH,
    GALLERY_PATH,
    SETTINGS_PATH,
    githubConfigured,
    missingGithubEnv: legacy.missingGithubEnv,
    getFile: legacy.getFile,
    putFile: legacy.putFile,
    readArtikelStore: legacy.readArtikelStore,
    writeArtikelStore: legacy.writeArtikelStore
};
