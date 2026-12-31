'use strict';

/**
 * Routing API. Handler lama (Vercel Serverless Functions di folder api/)
 * dipasang ulang apa adanya agar seluruh kontrak API tetap kompatibel:
 *   /api/auth/login, /api/auth/logout, /api/auth/session,
 *   /api/articles, /api/gallery, /api/upload, /api/settings, /api/blocked
 */

const express = require('express');
const router = express.Router();

const handlers = {
    login: require('../../api/auth/login'),
    logout: require('../../api/auth/logout'),
    session: require('../../api/auth/session'),
    articles: require('../../api/articles'),
    gallery: require('../../api/gallery'),
    upload: require('../../api/upload'),
    settings: require('../../api/settings'),
    blocked: require('../../api/blocked')
};

function mount(path, handler) {
    // Semua method diteruskan; handler lama yang menentukan 405 + header Allow.
    router.all(path, function (req, res) {
        return handler(req, res);
    });
}

mount('/auth/login', handlers.login);
mount('/auth/logout', handlers.logout);
mount('/auth/session', handlers.session);
mount('/articles', handlers.articles);
mount('/gallery', handlers.gallery);
mount('/upload', handlers.upload);
mount('/settings', handlers.settings);
mount('/blocked', handlers.blocked);

router.use(function (req, res) {
    res.status(404).json({ error: 'Endpoint tidak ditemukan.', code: 'NOT_FOUND' });
});

module.exports = router;
