'use strict';

/**
 * Routing halaman admin (SSR EJS, dilindungi cookie sesi HttpOnly):
 *   /admin                        Dashboard
 *   /admin/login                  Login admin
 *   /admin/artikel                Daftar artikel
 *   /admin/artikel/tambah         Tambah artikel
 *   /admin/artikel/edit/:id       Edit artikel
 *   /admin/galeri                 Kelola galeri
 *   /admin/pengaturan             Pengaturan website & SEO
 *   /admin/logout                 Keluar (hapus cookie sesi)
 */

const express = require('express');
const router = express.Router();
const { requireAdminPage, redirectIfAuthenticated } = require('../middleware/auth');
const adminController = require('../controllers/admin-controller');
const { clearSessionCookie } = require('../../lib/auth');

router.get('/login', redirectIfAuthenticated, adminController.login);

router.get('/logout', function (req, res) {
    res.setHeader('Set-Cookie', clearSessionCookie(req));
    res.redirect(302, '/admin/login');
});

router.get('/', requireAdminPage, adminController.dashboard);
router.get('/artikel', requireAdminPage, adminController.articles);
router.get('/artikel/tambah', requireAdminPage, adminController.editorCreate);
router.get('/artikel/edit/:id', requireAdminPage, adminController.editorEdit);
router.get('/galeri', requireAdminPage, adminController.gallery);
router.get('/pengaturan', requireAdminPage, adminController.settings);

module.exports = router;
