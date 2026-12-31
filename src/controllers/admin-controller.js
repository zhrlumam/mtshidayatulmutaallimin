'use strict';

/**
 * Controller halaman admin (SSR EJS). Data artikel/galeri/pengaturan dimuat
 * oleh js/admin.js melalui API yang sama (/api/articles, /api/gallery,
 * /api/upload, /api/settings, /api/auth/*) sehingga kontrak API tetap satu.
 */

function render(req, res, view, locals) {
    const data = locals || {};
    res.locals.admin = res.locals.admin || null;
    res.locals.adminPage = data.page;
    res.locals.adminActive = data.active || '';
    res.locals.pageTitle = data.title;
    res.render('admin/' + view, data.extra || {});
}

function login(req, res) {
    render(req, res, 'login', { page: 'login', title: 'Masuk Admin' });
}

function dashboard(req, res) {
    render(req, res, 'dashboard', { page: 'dashboard', active: 'dashboard', title: 'Dashboard' });
}

function articles(req, res) {
    render(req, res, 'articles', { page: 'articles', active: 'artikel', title: 'Daftar Artikel' });
}

function editorCreate(req, res) {
    render(req, res, 'article-editor', {
        page: 'editor', active: 'artikel', title: 'Tambah Artikel Baru',
        extra: { editId: '' }
    });
}

function editorEdit(req, res) {
    const id = String(req.params.id || '').trim();
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return res.redirect(302, '/admin/artikel');
    render(req, res, 'article-editor', {
        page: 'editor', active: 'artikel', title: 'Edit Artikel',
        extra: { editId: id }
    });
}

function gallery(req, res) {
    render(req, res, 'gallery', { page: 'gallery', active: 'galeri', title: 'Kelola Galeri' });
}

function settings(req, res) {
    render(req, res, 'settings', { page: 'settings', active: 'pengaturan', title: 'Pengaturan Website & SEO' });
}

module.exports = { login, dashboard, articles, editorCreate, editorEdit, gallery, settings };
