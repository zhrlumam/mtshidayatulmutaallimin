'use strict';

/**
 * Layanan pengaturan website: data/settings.json di GitHub (utama) dengan
 * fallback ke data/settings.json lokal. Dipakai untuk SEO, identitas, dan kontak.
 */

const github = require('./github');
const localDefaults = require('../fallback/settings.fallback.json');
const { cleanText } = require('../../lib/sanitize');
const { HttpError } = require('../../lib/http');

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function mergeSettings(base, override) {
    const out = Object.assign({}, base);
    const src = override && typeof override === 'object' ? override : {};
    Object.keys(src).forEach(function (key) {
        if (key === 'social' || key === 'seo') return;
        if (typeof src[key] === 'string' || typeof src[key] === 'number' || typeof src[key] === 'boolean') {
            out[key] = src[key];
        }
    });
    out.social = Object.assign({}, base.social || {}, src.social && typeof src.social === 'object' ? src.social : {});
    out.seo = Object.assign({}, base.seo || {}, src.seo && typeof src.seo === 'object' ? src.seo : {});
    return out;
}

function defaults() {
    return clone(localDefaults);
}

let cache = { at: 0, value: null };
const CACHE_TTL_MS = 30 * 1000;

async function getSettings(options) {
    const opts = options || {};
    if (!opts.fresh && cache.value && Date.now() - cache.at < CACHE_TTL_MS) {
        return cache.value;
    }
    let value = null;
    if (github.githubConfigured()) {
        try {
            const file = await github.getFile(github.SETTINGS_PATH);
            if (file) {
                const parsed = JSON.parse(file.content);
                value = mergeSettings(defaults(), parsed && typeof parsed === 'object' ? parsed : {});
            } else {
                value = defaults();
            }
        } catch (err) {
            console.error('[settings-service] gagal membaca GitHub, memakai pengaturan lokal:', err && err.message ? err.message : err);
        }
    }
    if (!value) value = defaults();
    cache = { at: Date.now(), value: value };
    return value;
}

async function readSettingsStore() {
    const file = await github.getFile(github.SETTINGS_PATH);
    if (!file) return { settings: defaults(), sha: null };
    let parsed;
    try {
        parsed = JSON.parse(file.content);
    } catch (err) {
        throw new HttpError(500, 'File data/settings.json rusak atau bukan JSON yang valid.', 'DATA_CORRUPT');
    }
    return { settings: mergeSettings(defaults(), parsed), sha: file.sha };
}

function sanitizeSettingsInput(body, base) {
    const b = base || defaults();
    const src = body && typeof body === 'object' ? body : {};
    const pick = function (key, max) {
        if (!Object.prototype.hasOwnProperty.call(src, key)) return b[key];
        return cleanText(src[key], max);
    };
    const socialSrc = src.social && typeof src.social === 'object' ? src.social : {};
    const seoSrc = src.seo && typeof src.seo === 'object' ? src.seo : {};
    const socialBase = b.social || {};
    const seoBase = b.seo || {};

    function urlField(value, max) {
        const v = cleanText(value, max || 300);
        if (!v) return '';
        if (/^https?:\/\//i.test(v)) return v;
        if (/^(mailto:|tel:)/i.test(v)) return v;
        if (v.startsWith('/')) return v;
        return '';
    }

    const ga = pick('gaMeasurementId', 40).toUpperCase();
    const result = {
        siteName: pick('siteName', 120) || b.siteName,
        siteNameFull: pick('siteNameFull', 160) || b.siteNameFull,
        tagline: pick('tagline', 160),
        description: pick('description', 400),
        keywords: pick('keywords', 400),
        footerName: pick('footerName', 160) || b.footerName,
        address: pick('address', 300),
        streetAddress: pick('streetAddress', 200),
        locality: pick('locality', 100),
        region: pick('region', 120),
        postalCode: pick('postalCode', 20),
        phone: pick('phone', 40),
        phoneIntl: pick('phoneIntl', 40),
        whatsapp: pick('whatsapp', 30).replace(/[^0-9]/g, ''),
        email: pick('email', 120),
        social: {
            facebook: urlField(socialSrc.facebook !== undefined ? socialSrc.facebook : socialBase.facebook),
            instagram: urlField(socialSrc.instagram !== undefined ? socialSrc.instagram : socialBase.instagram),
            youtube: urlField(socialSrc.youtube !== undefined ? socialSrc.youtube : socialBase.youtube)
        },
        seo: {
            title: cleanText(seoSrc.title !== undefined ? seoSrc.title : seoBase.title, 220),
            description: cleanText(seoSrc.description !== undefined ? seoSrc.description : seoBase.description, 400),
            ogImage: urlField(seoSrc.ogImage !== undefined ? seoSrc.ogImage : seoBase.ogImage) || '/images/logo.png'
        },
        googleSiteVerification: pick('googleSiteVerification', 120),
        gaMeasurementId: /^G-[A-Z0-9]{4,}$/.test(ga) ? ga : ''
    };
    return result;
}

function clearCache() {
    cache = { at: 0, value: null };
}

module.exports = {
    defaults,
    mergeSettings,
    getSettings,
    readSettingsStore,
    sanitizeSettingsInput,
    clearCache
};
