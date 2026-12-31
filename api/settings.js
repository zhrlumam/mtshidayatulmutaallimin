'use strict';

/**
 * API Pengaturan Website & SEO — tanpa database.
 * Data disimpan di data/settings.json pada repository GitHub (Contents API + SHA).
 * - GET publik: pengaturan situs (tanpa data rahasia).
 * - GET admin (cookie sesi valid): pengaturan + sha untuk penulisan.
 * - PUT: khusus admin, memerlukan sha terbaru.
 */

const { HttpError, sendJson, methodNotAllowed, getJsonBody, checkOrigin, withErrorHandling } = require('../lib/http');
const { getSession, requireAuth } = require('../lib/auth');
const { putFile } = require('../lib/github');
const { readSettingsStore, sanitizeSettingsInput, mergeSettings, defaults, clearCache } = require('../src/services/settings-service');

module.exports = withErrorHandling(async function handler(req, res) {
    if (req.method === 'GET') {
        const session = getSession(req);
        const store = await readSettingsStore();
        const payload = { settings: store.settings, total: Object.keys(store.settings).length };
        if (session) payload.sha = store.sha;
        return sendJson(res, 200, payload);
    }

    requireAuth(req);
    checkOrigin(req);

    if (req.method === 'PUT') {
        const body = await getJsonBody(req);
        const store = await readSettingsStore();
        if (body.sha !== null && body.sha !== undefined && body.sha !== '' && String(body.sha) !== String(store.sha)) {
            throw new HttpError(409, 'Data telah diubah oleh admin lain. Muat ulang data lalu coba lagi.', 'CONFLICT');
        }
        const input = body.settings && typeof body.settings === 'object' && !Array.isArray(body.settings) ? body.settings : body;
        const clean = sanitizeSettingsInput(input, store.settings);
        const merged = mergeSettings(defaults(), clean);
        const content = JSON.stringify(merged, null, 2) + '\n';
        const result = await putFile('data/settings.json', content, 'CMS: perbarui pengaturan website & SEO', store.sha || undefined);
        clearCache();
        return sendJson(res, 200, {
            ok: true,
            settings: merged,
            sha: result.sha,
            message: 'Pengaturan website berhasil disimpan.'
        });
    }

    return methodNotAllowed(res, ['GET', 'PUT']);
});
