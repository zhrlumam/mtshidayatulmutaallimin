'use strict';

/**
 * Kumpulan helper validasi & sanitasi yang dipakai controller.
 * Implementasi inti berada di lib/sanitize.js agar konsisten dengan API lama.
 */

const sanitize = require('../../lib/sanitize');

function isNonEmptyString(value, max) {
    return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= (max || 10000);
}

function isValidHttpUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return false;
    try {
        const parsed = new URL(value.trim());
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (err) {
        return false;
    }
}

module.exports = {
    sanitizeHtml: sanitize.sanitizeHtml,
    htmlToText: sanitize.htmlToText,
    cleanText: sanitize.cleanText,
    slugify: sanitize.slugify,
    isValidDate: sanitize.isValidDate,
    sanitizeImagePath: sanitize.sanitizeImagePath,
    isNonEmptyString,
    isValidHttpUrl
};
