'use strict';

/**
 * Routing halaman publik (SSR EJS):
 *   /                      Homepage
 *   /profil                Profil Madrasah
 *   /informasi             Informasi Madrasah
 *   /artikel               Daftar Artikel
 *   /artikel/:slug         Detail Artikel (SSR, hanya published)
 *   /galeri                Galeri (statis + dinamis)
 *   /kontak                Kontak
 *   /sitemap.xml           Sitemap dinamis
 *   /robots.txt            Robots
 */

const express = require('express');
const router = express.Router();
const page = require('../controllers/page-controller');
const article = require('../controllers/article-controller');
const gallery = require('../controllers/gallery-controller');

router.get('/', page.home);
router.get('/profil', page.profil);
router.get('/informasi', page.informasi);
router.get('/artikel', article.listArtikel);
router.get('/artikel/:slug', article.detailArtikel);
router.get('/galeri', gallery.galeri);
router.get('/kontak', page.kontak);
router.get('/sitemap.xml', page.sitemap);
router.get('/robots.txt', page.robots);

module.exports = router;
