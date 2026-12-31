/* ==========================================================================
   CMS Berita — MTs Hidayatul Muta'allimin
   Antarmuka admin tanpa database: login, daftar artikel, editor WYSIWYG,
   unggah gambar, draft/terbit/batalkan publikasi, preview, dan hapus.
   Semua data disimpan melalui Vercel Serverless Functions (/api/*) ke GitHub.
   ========================================================================== */
(function () {
    "use strict";

    var CMS = window.ArtikelCMS;
    if (!CMS) return;

    var esc = CMS.escapeHtml;
    function $(id) { return document.getElementById(id); }

    var JSON_HEADERS = { "Content-Type": "application/json", "Accept": "application/json" };
    var MAX_IMAGE_BYTES = 3 * 1024 * 1024;
    var ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

    /* ---------- Kumpulan elemen ---------- */
    var el = {
        viewLogin: $("viewLogin"),
        viewDashboard: $("viewDashboard"),
        viewEditor: $("viewEditor"),

        cmsNav: $("cmsNav"),
        cmsUserChip: $("cmsUserChip"),
        cmsUserChipName: $("cmsUserChipName"),
        cmsLogoutBtn: $("cmsLogoutBtn"),

        loginForm: $("loginForm"),
        loginUsername: $("loginUsername"),
        loginPassword: $("loginPassword"),
        loginError: $("loginError"),
        loginConfigNote: $("loginConfigNote"),
        loginSubmit: $("loginSubmit"),

        dashNewBtn: $("dashNewBtn"),
        dashRefreshBtn: $("dashRefreshBtn"),
        dashAlert: $("dashAlert"),
        dashSearch: $("dashSearch"),
        dashCategory: $("dashCategory"),
        dashStatus: $("dashStatus"),
        dashCount: $("dashCount"),
        dashTableBody: $("dashTableBody"),
        dashEmpty: $("dashEmpty"),
        dashLoading: $("dashLoading"),

        statTotalArtikel: $("statTotalArtikel"),
        statPublished: $("statPublished"),
        statDraft: $("statDraft"),
        statGallery: $("statGallery"),

        viewGallery: $("viewGallery"),
        galleryAlert: $("galleryAlert"),
        galleryRefreshBtn: $("galleryRefreshBtn"),
        galleryForm: $("galleryForm"),
        galleryFormTitle: $("galleryFormTitle"),
        fGalleryJudul: $("fGalleryJudul"),
        fGalleryKategori: $("fGalleryKategori"),
        fGalleryDeskripsi: $("fGalleryDeskripsi"),
        galleryImageBtn: $("galleryImageBtn"),
        galleryImageInput: $("galleryImageInput"),
        galleryImageStatus: $("galleryImageStatus"),
        galleryPreviewImg: $("galleryPreviewImg"),
        galleryPreviewEmpty: $("galleryPreviewEmpty"),
        gallerySaveBtn: $("gallerySaveBtn"),
        gallerySaveLabel: $("gallerySaveLabel"),
        galleryCancelBtn: $("galleryCancelBtn"),
        gallerySearch: $("gallerySearch"),
        galleryCount: $("galleryCount"),
        galleryList: $("galleryList"),
        galleryEmpty: $("galleryEmpty"),
        galleryLoading: $("galleryLoading"),

        editorBackBtn: $("editorBackBtn"),
        editorHeading: $("editorHeading"),
        editorStatusBadge: $("editorStatusBadge"),
        editorAlert: $("editorAlert"),
        editorForm: $("editorForm"),

        fJudul: $("fJudul"),
        fSlug: $("fSlug"),
        fTanggal: $("fTanggal"),
        fKategori: $("fKategori"),
        fPenulis: $("fPenulis"),
        fRingkasan: $("fRingkasan"),
        fGambar: $("fGambar"),
        kategoriOptions: $("kategoriOptions"),

        kontenEditor: $("kontenEditor"),
        editorWrap: $("editorWrap"),
        blockFormat: $("blockFormat"),
        alignFormat: $("alignFormat"),
        imageSizeSelect: $("imageSizeSelect"),
        insertLinkBtn: $("insertLinkBtn"),
        insertImageBtn: $("insertImageBtn"),
        contentImageInput: $("contentImageInput"),

        coverPreview: $("coverPreview"),
        coverEmpty: $("coverEmpty"),
        coverImg: $("coverImg"),
        coverInput: $("coverInput"),
        coverUploadBtn: $("coverUploadBtn"),
        coverStatus: $("coverStatus"),

        previewBtn: $("previewBtn"),
        viewLiveBtn: $("viewLiveBtn"),
        saveDraftBtn: $("saveDraftBtn"),
        publishBtn: $("publishBtn"),
        unpublishBtn: $("unpublishBtn"),
        publishHint: $("publishHint"),

        previewModal: $("previewModal"),
        previewTitle: $("previewTitle"),
        previewBody: $("previewBody"),
        previewCloseBtn: $("previewCloseBtn"),
        cmsToast: $("cmsToast")
    };

    var state = {
        session: null,
        articles: [],
        sha: null,
        editingId: null,
        busy: false,
        filter: { q: "", kategori: "", status: "" },
        gallery: [],
        gallerySha: null,
        editingGalleryId: null,
        galleryImagePath: "",
        galleryBusy: false,
        galleryFilter: { q: "" }
    };

    var selectedImg = null;
    var savedRange = null;

    /* ================= UTIL ================= */

    async function api(path, options) {
        var opts = Object.assign({ credentials: "same-origin" }, options || {});
        opts.headers = Object.assign({ "Accept": "application/json" }, opts.headers || {});
        if (opts.body && typeof opts.body === "string") {
            opts.headers = Object.assign({ "Content-Type": "application/json" }, opts.headers);
        }
        var response;
        try {
            response = await fetch(path, opts);
        } catch (err) {
            var netErr = new Error("Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.");
            netErr.status = 0;
            throw netErr;
        }
        var text = await response.text();
        var data = null;
        if (text) {
            try { data = JSON.parse(text); } catch (err) { data = null; }
        }
        if (!response.ok) {
            var error = new Error((data && data.error) || ("Permintaan gagal (HTTP " + response.status + ")."));
            error.status = response.status;
            error.code = data && data.code;
            throw error;
        }
        return data || {};
    }

    function showAlert(node, message, type) {
        if (!node) return;
        if (!message) { node.hidden = true; node.textContent = ""; return; }
        node.className = "cms-alert cms-alert--" + (type || "error");
        node.textContent = message;
        node.hidden = false;
    }

    function hideAlert(node) {
        if (!node) return;
        node.hidden = true;
        node.textContent = "";
    }

    var toastTimer = null;
    function toast(message, type) {
        var node = el.cmsToast;
        if (!node) return;
        node.textContent = message || "";
        node.className = "cms-toast" + (type ? " cms-toast--" + type : "");
        node.hidden = false;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { node.hidden = true; }, 3800);
    }

    function todayStr() {
        var d = new Date();
        var m = String(d.getMonth() + 1);
        var day = String(d.getDate());
        if (m.length < 2) m = "0" + m;
        if (day.length < 2) day = "0" + day;
        return d.getFullYear() + "-" + m + "-" + day;
    }

    function plainText(html) {
        var tmp = document.createElement("div");
        tmp.innerHTML = html || "";
        return (tmp.textContent || "").replace(/\s+/g, " ").trim();
    }

    function findArticle(id) {
        for (var i = 0; i < state.articles.length; i++) {
            if (String(state.articles[i].id) === String(id)) return state.articles[i];
        }
        return null;
    }

    function replaceArticle(article) {
        for (var i = 0; i < state.articles.length; i++) {
            if (String(state.articles[i].id) === String(article.id)) {
                state.articles[i] = article;
                return;
            }
        }
        state.articles.push(article);
    }

    function sortArticles() {
        state.articles = CMS.sortByDate(state.articles);
    }

    /* ================= NAVIGASI TAMPILAN ================= */

    function showView(name) {
        var views = {
            login: el.viewLogin,
            dashboard: el.viewDashboard,
            gallery: el.viewGallery,
            editor: el.viewEditor
        };
        Object.keys(views).forEach(function (key) {
            if (views[key]) views[key].hidden = key !== name;
        });
        if (el.cmsNav) {
            el.cmsNav.hidden = name === "login";
            var active = name === "editor" ? "dashboard" : name;
            Array.prototype.forEach.call(el.cmsNav.querySelectorAll("[data-cms-view]"), function (btn) {
                btn.classList.toggle("is-active", btn.getAttribute("data-cms-view") === active);
            });
        }
    }

    /**
     * Menyusun catatan konfigurasi dari status /api/auth/session.
     * Hanya menyebut NAMA variabel yang belum terbaca di deployment (tanpa nilai).
     */
    function buildConfigNote(data) {
        if (!data || typeof data !== "object") return "";
        var missing = [];
        if (Array.isArray(data.missingAdmin)) missing = missing.concat(data.missingAdmin);
        if (Array.isArray(data.missingGithub)) missing = missing.concat(data.missingGithub);
        if (data.configured === false && missing.length === 0) {
            missing = ["ADMIN_USERNAME", "ADMIN_PASSWORD", "SESSION_SECRET"];
        }
        if (missing.length === 0) return "";

        var groups = [];
        if (Array.isArray(data.missingAdmin) && data.missingAdmin.length) groups.push("admin: " + data.missingAdmin.join(", "));
        if (Array.isArray(data.missingGithub) && data.missingGithub.length) groups.push("GitHub: " + data.missingGithub.join(", "));
        var detail = groups.length ? " (" + groups.join("; ") + ")" : "";

        return "Konfigurasi server belum lengkap. Variabel berikut belum terbaca di deployment Vercel" + detail +
            ". Isi Environment Variables tersebut untuk environment Production, lalu lakukan Redeploy.";
    }

    function showLogin(configData, message) {
        el.cmsUserChip.hidden = true;
        el.cmsLogoutBtn.hidden = true;
        hideAlert(el.loginError);
        if (message) showAlert(el.loginError, message);

        var note = buildConfigNote(configData);
        if (note) {
            el.loginConfigNote.textContent = note;
            el.loginConfigNote.hidden = false;
        } else {
            el.loginConfigNote.textContent = "";
            el.loginConfigNote.hidden = true;
        }
        showView("login");
        setTimeout(function () { try { el.loginUsername.focus(); } catch (err) { /* abaikan */ } }, 60);
    }

    function resetGalleryState() {
        state.gallery = [];
        state.gallerySha = null;
        state.editingGalleryId = null;
        state.galleryImagePath = "";
        state.galleryBusy = false;
        state.galleryFilter.q = "";
    }

    function sessionExpired(message) {
        state.session = null;
        state.articles = [];
        state.sha = null;
        state.editingId = null;
        resetGalleryState();
        showLogin(null, message || "Sesi Anda telah berakhir. Silakan masuk kembali.");
    }

    function showDashboard() {
        showView("dashboard");
        renderDashboard();
        window.scrollTo(0, 0);
    }

    async function enterApp() {
        el.cmsUserChipName.textContent = state.session.username;
        el.cmsUserChip.hidden = false;
        el.cmsLogoutBtn.hidden = false;
        hideAlert(el.loginError);
        // Tampilkan dashboard lebih dulu agar admin tetap melihat isi CMS beserta
        // pesan kesalahan (mis. GITHUB_TOKEN belum diatur), bukan halaman kosong.
        showDashboard();
        await Promise.all([loadArticles(), loadGallery(true)]);
        if (state.session) showDashboard();
    }

    /* ================= DATA & DASHBOARD ================= */

    async function loadArticles() {
        if (el.dashLoading) el.dashLoading.hidden = false;
        try {
            var data = await api("/api/articles");
            state.articles = Array.isArray(data.articles) ? data.articles : [];
            state.sha = data.sha || null;
            renderCategoryOptions();
            renderDashboard();
            return true;
        } catch (err) {
            if (err.status === 401) {
                sessionExpired("Sesi Anda telah berakhir. Silakan masuk kembali.");
                return false;
            }
            showAlert(el.dashAlert, err.message || "Gagal memuat artikel.");
            state.articles = [];
            state.sha = null;
            renderCategoryOptions();
            renderDashboard();
            return false;
        } finally {
            if (el.dashLoading) el.dashLoading.hidden = true;
        }
    }

    function renderCategoryOptions() {
        var current = state.filter.kategori;
        var cats = [];
        state.articles.forEach(function (a) {
            if (a && a.kategori && cats.indexOf(a.kategori) === -1) cats.push(a.kategori);
        });
        if (current && cats.indexOf(current) === -1) cats.push(current);

        el.dashCategory.innerHTML = '<option value="">Semua Kategori</option>' + cats.map(function (c) {
            return '<option value="' + esc(c) + '">' + esc(c) + "</option>";
        }).join("");
        el.dashCategory.value = current;

        var defaults = ["Kegiatan", "Prestasi", "Teknologi", "Pengumuman"];
        var all = defaults.slice();
        cats.forEach(function (c) { if (all.indexOf(c) === -1) all.push(c); });
        el.kategoriOptions.innerHTML = all.map(function (c) {
            return '<option value="' + esc(c) + '"></option>';
        }).join("");
    }

    function getFilteredArticles() {
        var q = state.filter.q.trim().toLowerCase();
        return state.articles.filter(function (item) {
            if (!item) return false;
            if (state.filter.kategori && item.kategori !== state.filter.kategori) return false;
            if (state.filter.status && String(item.status || "draft") !== state.filter.status) return false;
            if (!q) return true;
            var haystack = [item.judul, item.slug, item.kategori, item.penulis, item.ringkasan].join(" ").toLowerCase();
            return haystack.indexOf(q) !== -1;
        });
    }

    function buildRow(item) {
        var status = item.status === "published" ? "published" : "draft";
        var badge = status === "published" ? "Terbit" : "Draft";
        var thumb = item.gambar
            ? '<img class="cms-thumb" src="' + esc(item.gambar) + '" alt="" loading="lazy">'
            : '<span class="cms-thumb cms-thumb--empty" aria-hidden="true"><i class="fas fa-image"></i></span>';
        var liveLink = status === "published"
            ? '<a class="cms-action" href="' + esc(CMS.detailUrl(item.slug)) + '" target="_blank" rel="noopener" title="Lihat artikel di website"><i class="fas fa-external-link-alt" aria-hidden="true"></i> Lihat</a>'
            : "";
        var toggleLabel = status === "published" ? "Jadikan Draft" : "Terbitkan";
        var toggleIcon = status === "published" ? "fa-eye-slash" : "fa-paper-plane";

        return (
            "<tr>" +
            "  <td>" +
            '    <div class="cms-row-title">' + thumb +
            "      <div><strong>" + esc(item.judul) + "</strong><small>/artikel?slug=" + esc(item.slug) + "</small></div>" +
            "    </div>" +
            "  </td>" +
            "  <td>" + esc(item.kategori || "-") + "</td>" +
            "  <td>" + esc(CMS.formatTanggal(item.tanggal)) + "</td>" +
            '  <td><span class="cms-badge cms-badge--' + status + '">' + badge + "</span></td>" +
            '  <td class="cms-actions-cell">' +
            '    <button type="button" class="cms-action" data-action="edit" data-id="' + esc(item.id) + '"><i class="fas fa-pen" aria-hidden="true"></i> Edit</button>' +
            '    <button type="button" class="cms-action" data-action="preview" data-id="' + esc(item.id) + '" title="Preview artikel"><i class="fas fa-eye" aria-hidden="true"></i> Preview</button>' +
            liveLink +
            '    <button type="button" class="cms-action' + (status === "published" ? "" : " cms-action--primary") + '" data-action="toggle" data-id="' + esc(item.id) + '"><i class="fas ' + toggleIcon + '" aria-hidden="true"></i> ' + toggleLabel + "</button>" +
            '    <button type="button" class="cms-action cms-action--danger" data-action="delete" data-id="' + esc(item.id) + '"><i class="fas fa-trash" aria-hidden="true"></i> Hapus</button>' +
            "  </td>" +
            "</tr>"
        );
    }

    function renderDashboard() {
        var filtered = getFilteredArticles();
        var wrap = el.dashTableBody.closest(".cms-table-wrap");

        el.dashTableBody.innerHTML = filtered.map(buildRow).join("");
        if (wrap) wrap.hidden = filtered.length === 0;
        el.dashEmpty.hidden = filtered.length !== 0;

        var total = state.articles.length;
        if (total === 0) {
            el.dashCount.textContent = "";
        } else if (filtered.length === total) {
            el.dashCount.textContent = total + " artikel";
        } else {
            el.dashCount.textContent = "Menampilkan " + filtered.length + " dari " + total + " artikel";
        }
        updateDashboardStats();
    }

    function updateDashboardStats() {
        var published = 0;
        var draft = 0;
        state.articles.forEach(function (item) {
            if (item && item.status === "published") published++;
            else draft++;
        });
        if (el.statTotalArtikel) el.statTotalArtikel.textContent = String(state.articles.length);
        if (el.statPublished) el.statPublished.textContent = String(published);
        if (el.statDraft) el.statDraft.textContent = String(draft);
        if (el.statGallery) el.statGallery.textContent = String(state.gallery.length);
    }

    async function refreshDashboardAfterConflict(err) {
        showAlert(el.dashAlert, err.message);
        try {
            var fresh = await api("/api/articles");
            state.articles = Array.isArray(fresh.articles) ? fresh.articles : [];
            state.sha = fresh.sha || null;
            renderCategoryOptions();
            renderDashboard();
        } catch (e) {
            // biarkan pesan error sebelumnya tampil
        }
    }

    async function handleDashboardError(err) {
        if (err.status === 401) { sessionExpired(); return; }
        if (err.status === 409) { await refreshDashboardAfterConflict(err); return; }
        showAlert(el.dashAlert, err.message || "Terjadi kesalahan.");
        toast(err.message || "Terjadi kesalahan.", "error");
    }

    async function togglePublish(id) {
        var article = findArticle(id);
        if (!article) return;
        var action = article.status === "published" ? "unpublish" : "publish";
        if (action === "unpublish" && !window.confirm('Batalkan publikasi artikel "' + article.judul + '"? Artikel akan menjadi draft dan tidak tampil di website.')) {
            return;
        }
        hideAlert(el.dashAlert);
        try {
            var res = await api("/api/articles", {
                method: "PUT",
                headers: JSON_HEADERS,
                body: JSON.stringify({ id: article.id, action: action, sha: state.sha })
            });
            state.sha = res.sha || state.sha;
            replaceArticle(res.article);
            sortArticles();
            renderCategoryOptions();
            renderDashboard();
            toast(res.message || "Berhasil diperbarui.", "success");
        } catch (err) {
            await handleDashboardError(err);
        }
    }

    async function deleteArticle(id) {
        var article = findArticle(id);
        if (!article) return;
        if (!window.confirm('Hapus artikel "' + article.judul + '" secara permanen? Tindakan ini tidak dapat dibatalkan.')) {
            return;
        }
        hideAlert(el.dashAlert);
        try {
            var res = await api("/api/articles?id=" + encodeURIComponent(id) + "&sha=" + encodeURIComponent(state.sha || ""), {
                method: "DELETE"
            });
            state.sha = res.sha || state.sha;
            state.articles = state.articles.filter(function (item) {
                return String(item.id) !== String(article.id);
            });
            if (String(state.editingId) === String(article.id)) state.editingId = null;
            renderCategoryOptions();
            renderDashboard();
            toast(res.message || "Artikel berhasil dihapus.", "success");
        } catch (err) {
            await handleDashboardError(err);
        }
    }

    /* ================= EDITOR ================= */

    function updateSlugHint() {
        var slugHint = $("slugHint");
        if (!slugHint) return;
        if (state.editingId != null) {
            slugHint.textContent = "Ubah slug hanya bila perlu. URL artikel: /artikel?slug=" + (el.fSlug.value.trim() || "…");
        } else {
            slugHint.textContent = "Kosongkan agar slug dibuat otomatis dari judul. Gunakan huruf kecil, angka, dan tanda hubung.";
        }
    }

    function renderCover(path) {
        var value = path || "";
        el.fGambar.value = value;
        if (value) {
            el.coverImg.src = value;
            el.coverImg.hidden = false;
            el.coverEmpty.hidden = true;
        } else {
            el.coverImg.removeAttribute("src");
            el.coverImg.hidden = true;
            el.coverEmpty.hidden = false;
        }
    }

    function resetCoverStatus() {
        el.coverStatus.textContent = "Format JPG/JPEG, PNG, atau WebP. Maksimal 3 MB. Gambar diunggah ke repository GitHub pada folder assets/images/artikel/.";
    }

    function updateEditorChrome() {
        var article = state.editingId != null ? findArticle(state.editingId) : null;
        var status = article ? (article.status === "published" ? "published" : "draft") : "draft";
        var isPublished = status === "published";
        var isNew = state.editingId == null;

        el.editorHeading.textContent = isNew ? "Tambah Artikel Baru" : "Edit Artikel";

        if (isNew) {
            el.editorStatusBadge.textContent = "Belum disimpan";
            el.editorStatusBadge.className = "cms-badge cms-badge--draft";
        } else if (isPublished) {
            el.editorStatusBadge.textContent = "Terbit";
            el.editorStatusBadge.className = "cms-badge cms-badge--published";
        } else {
            el.editorStatusBadge.textContent = "Draft";
            el.editorStatusBadge.className = "cms-badge cms-badge--draft";
        }

        el.saveDraftBtn.innerHTML = isPublished
            ? '<i class="fas fa-save" aria-hidden="true"></i> Simpan Perubahan'
            : '<i class="fas fa-save" aria-hidden="true"></i> Simpan Draft';
        el.publishBtn.hidden = isPublished;
        el.unpublishBtn.hidden = !isPublished;
        el.viewLiveBtn.hidden = !isPublished || !article || !article.slug;
        el.viewLiveBtn.href = article && article.slug ? CMS.detailUrl(article.slug) : "#";

        if (isPublished) {
            el.publishHint.innerHTML = "Artikel sudah terbit. <em>Simpan Perubahan</em> akan memperbarui artikel yang tayang di website.";
        } else {
            el.publishHint.innerHTML = "Draft belum tampil di website. Klik <em>Terbitkan Artikel</em> setelah semua data lengkap.";
        }
        updateSlugHint();
    }

    function openEditor(id) {
        hideAlert(el.dashAlert);
        hideAlert(el.editorAlert);

        // Reset form
        el.fJudul.value = "";
        el.fSlug.value = "";
        el.fTanggal.value = "";
        el.fKategori.value = "";
        el.fPenulis.value = "";
        el.fRingkasan.value = "";
        el.kontenEditor.innerHTML = "";
        renderCover("");
        resetCoverStatus();

        selectedImg = null;
        savedRange = null;
        el.imageSizeSelect.value = "";
        el.blockFormat.value = "p";

        state.editingId = (id === undefined || id === null || id === "") ? null : String(id);

        if (state.editingId != null) {
            var article = findArticle(state.editingId);
            if (!article) {
                state.editingId = null;
                toast("Artikel tidak ditemukan. Muat ulang daftar artikel.", "error");
            } else {
                el.fJudul.value = article.judul || "";
                el.fSlug.value = article.slug || "";
                el.fTanggal.value = article.tanggal || "";
                el.fKategori.value = article.kategori || "";
                el.fPenulis.value = article.penulis || "";
                el.fRingkasan.value = article.ringkasan || "";
                el.kontenEditor.innerHTML = article.konten || "";
                renderCover(article.gambar || "");
            }
        }

        if (state.editingId == null) {
            el.fTanggal.value = todayStr();
            el.fPenulis.value = "Admin Madrasah";
            el.fKategori.value = "Kegiatan";
        }

        updateEditorChrome();
        showView("editor");
        window.scrollTo(0, 0);
    }

    function collectForm() {
        var konten = el.kontenEditor.innerHTML.trim();
        if (/^(<br\s*\/?>|<p>\s*(<br\s*\/?>)?\s*<\/p>|<div>\s*(<br\s*\/?>)?\s*<\/div>)$/i.test(konten)) konten = "";
        return {
            judul: el.fJudul.value.trim(),
            slug: el.fSlug.value.trim(),
            tanggal: el.fTanggal.value,
            kategori: el.fKategori.value.trim(),
            penulis: el.fPenulis.value.trim(),
            ringkasan: el.fRingkasan.value.trim(),
            gambar: el.fGambar.value.trim(),
            konten: konten
        };
    }

    function validateForm(status) {
        var data = collectForm();
        var missing = [];
        if (!data.judul) missing.push("Judul");
        if (!data.tanggal) missing.push("Tanggal");
        if (!data.kategori) missing.push("Kategori");
        if (!data.penulis) missing.push("Penulis");

        if (status === "published") {
            if (!data.ringkasan) missing.push("Ringkasan");
            if (!data.gambar) missing.push("Gambar utama");
            if (plainText(data.konten).length < 10) missing.push("Isi artikel (minimal 10 karakter)");
        }

        if (missing.length) {
            showAlert(el.editorAlert, "Lengkapi data berikut" + (status === "published" ? " sebelum menerbitkan" : "") + ": " + missing.join(", ") + ".");
            return null;
        }
        return data;
    }

    function setEditorBusy(busy) {
        state.busy = busy;
        [el.saveDraftBtn, el.publishBtn, el.unpublishBtn].forEach(function (btn) {
            if (!btn) return;
            btn.disabled = busy;
            btn.classList.toggle("is-loading", busy);
        });
    }

    async function saveArticle(status) {
        if (state.busy) return;
        hideAlert(el.editorAlert);
        var data = validateForm(status);
        if (!data) return;

        var payload = {
            judul: data.judul,
            tanggal: data.tanggal,
            kategori: data.kategori,
            penulis: data.penulis,
            ringkasan: data.ringkasan,
            gambar: data.gambar,
            konten: data.konten,
            status: status
        };
        if (data.slug) payload.slug = data.slug;
        if (state.sha) payload.sha = state.sha;

        setEditorBusy(true);
        try {
            var res;
            if (state.editingId != null) {
                payload.id = state.editingId;
                res = await api("/api/articles", { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(payload) });
            } else {
                res = await api("/api/articles", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(payload) });
            }

            state.sha = res.sha || state.sha;
            if (state.editingId != null) {
                replaceArticle(res.article);
            } else {
                state.articles.push(res.article);
                state.editingId = res.article.id;
            }
            sortArticles();
            el.fSlug.value = res.article.slug || el.fSlug.value;
            renderCategoryOptions();
            hideAlert(el.editorAlert);
            updateEditorChrome();
            toast(res.message || "Artikel berhasil disimpan.", "success");
        } catch (err) {
            await handleEditorError(err);
        } finally {
            setEditorBusy(false);
        }
    }

    async function handleEditorError(err) {
        if (err.status === 401) {
            sessionExpired("Sesi Anda telah berakhir. Silakan masuk kembali.");
            return;
        }
        if (err.status === 409) {
            // Konflik: data di GitHub berubah. Muat ulang daftar untuk memperbarui SHA,
            // tetapi jangan timpa isian editor yang sedang dikerjakan admin.
            try {
                var fresh = await api("/api/articles");
                state.articles = Array.isArray(fresh.articles) ? fresh.articles : state.articles;
                state.sha = fresh.sha || null;
                renderCategoryOptions();
            } catch (e) { /* abaikan */ }
            showAlert(el.editorAlert, err.message || "Data telah diubah oleh admin lain. Muat ulang data lalu coba lagi.");
            return;
        }
        showAlert(el.editorAlert, err.message || "Terjadi kesalahan saat menyimpan artikel.");
    }

    async function unpublishCurrent() {
        if (state.busy || state.editingId == null) return;
        var article = findArticle(state.editingId);
        if (!article || article.status !== "published") return;
        if (!window.confirm("Batalkan publikasi artikel ini? Artikel akan menjadi draft dan tidak tampil di website. Perubahan yang belum disimpan akan hilang.")) {
            return;
        }
        hideAlert(el.editorAlert);
        setEditorBusy(true);
        try {
            var res = await api("/api/articles", {
                method: "PUT",
                headers: JSON_HEADERS,
                body: JSON.stringify({ id: article.id, action: "unpublish", sha: state.sha })
            });
            state.sha = res.sha || state.sha;
            replaceArticle(res.article);
            sortArticles();
            renderCategoryOptions();
            updateEditorChrome();
            toast(res.message || "Publikasi artikel dibatalkan.", "success");
        } catch (err) {
            await handleEditorError(err);
        } finally {
            setEditorBusy(false);
        }
    }

    /* ================= PREVIEW ================= */

    function showPreview(data, status) {
        var tanggalTampil = CMS.formatTanggal(data.tanggal);
        var statusLabel = status === "published" ? "Terbit" : "Draft";
        var cover = data.gambar
            ? '<figure class="article-hero-media"><img src="' + esc(data.gambar) + '" alt="' + esc(data.judul) + '"></figure>'
            : "";

        el.previewTitle.textContent = "Preview Artikel (" + statusLabel + ")";
        el.previewBody.innerHTML =
            '<article class="cms-preview-article">' +
            '  <div class="cms-preview-hero">' +
            '    <span class="hero-eyebrow">' + esc(data.kategori || "Tanpa kategori") + "</span>" +
            "    <h1>" + esc(data.judul || "(Judul belum diisi)") + "</h1>" +
            "    <p>Ditulis oleh " + esc(data.penulis || "-") + " &middot; " + esc(tanggalTampil || "-") + " &middot; " + statusLabel + "</p>" +
            "  </div>" +
            cover +
            '  <div class="article-prose">' + (data.konten || "<p><em>Belum ada isi artikel.</em></p>") + "</div>" +
            "</article>";

        el.previewModal.hidden = false;
        document.body.style.overflow = "hidden";
    }

    function openEditorPreview() {
        var data = collectForm();
        var article = state.editingId != null ? findArticle(state.editingId) : null;
        showPreview(data, article ? article.status : "draft");
    }

    function openTablePreview(id) {
        var article = findArticle(id);
        if (!article) return;
        showPreview(article, article.status);
    }

    function closePreview() {
        el.previewModal.hidden = true;
        document.body.style.overflow = "";
    }

    /* ================= GAMBAR ================= */

    function validateImageFile(file) {
        if (!file) return "Pilih file gambar terlebih dahulu.";
        if (ALLOWED_IMAGE_TYPES.indexOf(String(file.type || "").toLowerCase()) === -1) {
            return "Format gambar tidak didukung. Gunakan JPG/JPEG, PNG, atau WebP.";
        }
        if (file.size === 0) return "File gambar kosong.";
        if (file.size > MAX_IMAGE_BYTES) return "Ukuran gambar melebihi batas maksimal 3 MB.";
        return "";
    }

    function uploadImage(file, folder) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onerror = function () {
                reject(new Error("Gagal membaca file gambar. Coba pilih ulang file."));
            };
            reader.onload = async function () {
                try {
                    var dataUrl = String(reader.result || "");
                    var idx = dataUrl.indexOf(",");
                    var base64 = idx !== -1 ? dataUrl.slice(idx + 1) : dataUrl;
                    var res = await api("/api/upload", {
                        method: "POST",
                        headers: JSON_HEADERS,
                        body: JSON.stringify({ filename: file.name, contentType: file.type, data: base64, folder: folder || "artikel" })
                    });
                    resolve(res);
                } catch (err) {
                    reject(err);
                }
            };
            reader.readAsDataURL(file);
        });
    }

    async function handleCoverUpload(file) {
        hideAlert(el.editorAlert);
        var error = validateImageFile(file);
        if (error) {
            showAlert(el.editorAlert, error);
            restoreCoverStatus();
            return;
        }
        el.coverUploadBtn.disabled = true;
        el.coverUploadBtn.classList.add("is-loading");
        el.coverStatus.textContent = "Mengunggah gambar ke GitHub... mohon tunggu.";
        try {
            var res = await uploadImage(file);
            renderCover(res.path);
            el.coverStatus.textContent = "Gambar berhasil diunggah: " + res.path;
            toast("Gambar utama berhasil diunggah.", "success");
        } catch (err) {
            if (err.status === 401) { sessionExpired("Sesi Anda telah berakhir. Silakan masuk kembali."); return; }
            restoreCoverStatus();
            showAlert(el.editorAlert, err.message || "Gagal mengunggah gambar.");
        } finally {
            el.coverUploadBtn.disabled = false;
            el.coverUploadBtn.classList.remove("is-loading");
        }
    }

    function restoreCoverStatus() {
        var current = el.fGambar.value;
        if (current) {
            el.coverStatus.textContent = "Gambar utama: " + current;
        } else {
            resetCoverStatus();
        }
    }

    /* ---------- Seleksi & gambar di editor ---------- */

    function saveSelection() {
        try {
            var sel = window.getSelection();
            if (!sel || !sel.rangeCount) return;
            var range = sel.getRangeAt(0);
            if (el.kontenEditor.contains(range.commonAncestorContainer)) {
                savedRange = range.cloneRange();
            }
        } catch (err) { /* abaikan */ }
    }

    function restoreSelection() {
        el.kontenEditor.focus();
        if (savedRange) {
            try {
                var sel = window.getSelection();
                sel.removeAllRanges();
                sel.addRange(savedRange);
            } catch (err) { /* abaikan */ }
        }
    }

    function applyImageSize(size) {
        if (!selectedImg || !el.kontenEditor.contains(selectedImg)) return;
        if (size) {
            selectedImg.style.width = size;
        } else {
            selectedImg.style.removeProperty("width");
        }
    }

    function execEditorCommand(cmd, value) {
        restoreSelection();
        try {
            document.execCommand(cmd, false, value === undefined ? null : value);
        } catch (err) { /* abaikan */ }
        el.kontenEditor.focus();
        saveSelection();
    }

    async function handleContentImage(file) {
        var error = validateImageFile(file);
        if (error) {
            toast(error, "error");
            return;
        }
        toast("Mengunggah gambar...", "");
        try {
            var res = await uploadImage(file);
            var size = el.imageSizeSelect.value;
            var alt = file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim() || "Gambar artikel";
            var html = '<p><img src="' + esc(res.path) + '" alt="' + esc(alt) + '"' +
                (size ? ' style="width: ' + size + '"' : "") +
                "></p><p><br></p>";

            restoreSelection();
            el.kontenEditor.focus();
            try {
                if (!document.execCommand("insertHTML", false, html)) {
                    el.kontenEditor.insertAdjacentHTML("beforeend", html);
                }
            } catch (err2) {
                el.kontenEditor.insertAdjacentHTML("beforeend", html);
            }
            savedRange = null;
            selectedImg = null;
            toast("Gambar berhasil disisipkan ke artikel.", "success");
        } catch (err) {
            if (err.status === 401) { sessionExpired("Sesi Anda telah berakhir. Silakan masuk kembali."); return; }
            toast(err.message || "Gagal mengunggah gambar.", "error");
        }
    }

    /* ================= GALERI ================= */

    function findGalleryItem(id) {
        for (var i = 0; i < state.gallery.length; i++) {
            if (String(state.gallery[i].id) === String(id)) return state.gallery[i];
        }
        return null;
    }

    async function loadGallery(silent) {
        if (el.galleryLoading) el.galleryLoading.hidden = false;
        try {
            var data = await api("/api/gallery");
            state.gallery = Array.isArray(data.items) ? data.items : [];
            if (data.sha) state.gallerySha = data.sha;
            renderGallery();
            updateDashboardStats();
            return true;
        } catch (err) {
            if (err.status === 401) {
                sessionExpired("Sesi Anda telah berakhir. Silakan masuk kembali.");
                return false;
            }
            if (!silent) {
                showAlert(el.galleryAlert, err.message || "Gagal memuat data galeri.");
                toast(err.message || "Gagal memuat data galeri.", "error");
            }
            return false;
        } finally {
            if (el.galleryLoading) el.galleryLoading.hidden = true;
        }
    }

    function galleryMatches(item, q) {
        if (!q) return true;
        var haystack = [item.judul, item.kategori, item.deskripsi].join(" ").toLowerCase();
        return haystack.indexOf(q) !== -1;
    }

    function buildGalleryCard(item) {
        var img = item.gambar
            ? '<img class="cms-gallery-admin-thumb" src="' + esc(item.gambar) + '" alt="' + esc(item.judul || "Gambar galeri") + '" loading="lazy" width="400" height="300">'
            : '<div class="cms-gallery-admin-thumb cms-thumb--empty"><i class="fas fa-image" aria-hidden="true"></i></div>';
        var desc = item.deskripsi ? '<p class="cms-gallery-admin-desc">' + esc(item.deskripsi) + "</p>" : "";
        return (
            '<article class="cms-gallery-admin-card">' +
            img +
            '<div class="cms-gallery-admin-body">' +
            "<strong>" + esc(item.judul || "(Tanpa judul)") + "</strong>" +
            '<div class="cms-gallery-admin-meta">' +
            '<span class="cms-badge cms-badge--draft">' + esc(item.kategori || "Umum") + "</span>" +
            "<span>" + esc(CMS.formatTanggal(item.createdAt)) + "</span>" +
            "</div>" +
            desc +
            '<div class="cms-gallery-admin-actions">' +
            '<button type="button" class="cms-action" data-gallery-action="edit" data-id="' + esc(item.id) + '"><i class="fas fa-pen" aria-hidden="true"></i> Edit</button>' +
            '<button type="button" class="cms-action cms-action--danger" data-gallery-action="delete" data-id="' + esc(item.id) + '"><i class="fas fa-trash" aria-hidden="true"></i> Hapus</button>' +
            "</div>" +
            "</div>" +
            "</article>"
        );
    }

    function renderGallery() {
        var q = String(state.galleryFilter.q || "").trim().toLowerCase();
        var filtered = state.gallery.filter(function (item) { return galleryMatches(item, q); });

        el.galleryList.innerHTML = filtered.map(buildGalleryCard).join("");
        el.galleryEmpty.hidden = filtered.length !== 0;
        if (state.gallery.length === 0) {
            el.galleryCount.textContent = "";
        } else if (filtered.length === state.gallery.length) {
            el.galleryCount.textContent = state.gallery.length + " gambar";
        } else {
            el.galleryCount.textContent = "Menampilkan " + filtered.length + " dari " + state.gallery.length + " gambar";
        }
    }

    function showGalleryPreview(path) {
        if (path) {
            el.galleryPreviewImg.src = path;
            el.galleryPreviewImg.hidden = false;
            el.galleryPreviewEmpty.hidden = true;
        } else {
            el.galleryPreviewImg.removeAttribute("src");
            el.galleryPreviewImg.hidden = true;
            el.galleryPreviewEmpty.hidden = false;
        }
    }

    function resetGalleryForm() {
        state.editingGalleryId = null;
        state.galleryImagePath = "";
        el.galleryForm.reset();
        showGalleryPreview("");
        el.galleryFormTitle.textContent = "Tambah Gambar Galeri";
        el.gallerySaveLabel.textContent = "Tambah ke Galeri";
        el.galleryCancelBtn.hidden = true;
        el.galleryImageStatus.textContent = "Format JPG/JPEG, PNG, atau WebP. Maksimal 3 MB.";
        el.galleryImageBtn.disabled = false;
        el.galleryImageBtn.classList.remove("is-loading");
    }

    async function showGallery() {
        hideAlert(el.galleryAlert);
        showView("gallery");
        renderGallery();
        window.scrollTo(0, 0);
        await loadGallery(false);
    }

    async function handleGalleryImage(file) {
        hideAlert(el.galleryAlert);
        var error = validateImageFile(file);
        if (error) {
            showAlert(el.galleryAlert, error);
            return;
        }
        el.galleryImageBtn.disabled = true;
        el.galleryImageBtn.classList.add("is-loading");
        el.galleryImageStatus.textContent = "Mengunggah gambar ke GitHub... mohon tunggu.";
        try {
            var res = await uploadImage(file, "galeri");
            state.galleryImagePath = res.path;
            showGalleryPreview(res.path);
            el.galleryImageStatus.textContent = "Gambar berhasil diunggah: " + res.path;
            toast("Gambar galeri berhasil diunggah.", "success");
        } catch (err) {
            if (err.status === 401) { sessionExpired("Sesi Anda telah berakhir. Silakan masuk kembali."); return; }
            el.galleryImageStatus.textContent = state.galleryImagePath
                ? "Gambar saat ini: " + state.galleryImagePath
                : "Format JPG/JPEG, PNG, atau WebP. Maksimal 3 MB.";
            showAlert(el.galleryAlert, err.message || "Gagal mengunggah gambar galeri.");
        } finally {
            el.galleryImageBtn.disabled = false;
            el.galleryImageBtn.classList.remove("is-loading");
        }
    }

    function openGalleryEdit(id) {
        var item = findGalleryItem(id);
        if (!item) return;
        hideAlert(el.galleryAlert);
        state.editingGalleryId = item.id;
        state.galleryImagePath = item.gambar || "";
        el.fGalleryJudul.value = item.judul || "";
        el.fGalleryKategori.value = item.kategori || "";
        el.fGalleryDeskripsi.value = item.deskripsi || "";
        showGalleryPreview(state.galleryImagePath);
        el.galleryImageStatus.textContent = state.galleryImagePath
            ? "Gambar saat ini: " + state.galleryImagePath + ". Pilih gambar baru untuk menggantinya."
            : "Belum ada gambar. Unggah gambar terlebih dahulu.";
        el.galleryFormTitle.textContent = "Edit Gambar Galeri";
        el.gallerySaveLabel.textContent = "Simpan Perubahan";
        el.galleryCancelBtn.hidden = false;
        try { el.galleryForm.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (err) { /* abaikan */ }
        setTimeout(function () { try { el.fGalleryJudul.focus(); } catch (err) { /* abaikan */ } }, 80);
    }

    async function saveGallery(e) {
        if (e && e.preventDefault) e.preventDefault();
        if (state.galleryBusy) return;
        hideAlert(el.galleryAlert);

        var judul = el.fGalleryJudul.value.trim();
        var kategori = el.fGalleryKategori.value.trim();
        var deskripsi = el.fGalleryDeskripsi.value.trim();
        var gambar = state.galleryImagePath;

        if (!judul) {
            showAlert(el.galleryAlert, "Judul gambar wajib diisi.");
            try { el.fGalleryJudul.focus(); } catch (err) { /* abaikan */ }
            return;
        }
        if (!gambar) {
            showAlert(el.galleryAlert, "Unggah gambar terlebih dahulu sebelum menyimpan ke galeri.");
            return;
        }

        var payload = {
            judul: judul,
            kategori: kategori,
            deskripsi: deskripsi,
            gambar: gambar,
            sha: state.gallerySha
        };
        var isEdit = state.editingGalleryId != null;
        if (isEdit) payload.id = state.editingGalleryId;

        state.galleryBusy = true;
        el.gallerySaveBtn.disabled = true;
        el.gallerySaveBtn.classList.add("is-loading");
        try {
            var res = await api("/api/gallery", {
                method: isEdit ? "PUT" : "POST",
                headers: JSON_HEADERS,
                body: JSON.stringify(payload)
            });
            if (res.sha) state.gallerySha = res.sha;
            toast(res.message || "Galeri berhasil disimpan.", "success");
            resetGalleryForm();
            await loadGallery(true);
        } catch (err) {
            if (err.status === 401) { sessionExpired("Sesi Anda telah berakhir. Silakan masuk kembali."); return; }
            if (err.status === 409) {
                showAlert(el.galleryAlert, err.message || "Data galeri telah diubah admin lain. Data terbaru telah dimuat ulang, silakan coba lagi.");
                resetGalleryForm();
                await loadGallery(true);
                return;
            }
            showAlert(el.galleryAlert, err.message || "Gagal menyimpan galeri.");
        } finally {
            state.galleryBusy = false;
            el.gallerySaveBtn.disabled = false;
            el.gallerySaveBtn.classList.remove("is-loading");
        }
    }

    async function deleteGalleryItem(id) {
        var item = findGalleryItem(id);
        if (!item) return;
        if (!window.confirm('Hapus gambar galeri "' + item.judul + '" dari daftar galeri? Tindakan ini tidak dapat dibatalkan.')) {
            return;
        }
        hideAlert(el.galleryAlert);
        try {
            var res = await api("/api/gallery?id=" + encodeURIComponent(id) + "&sha=" + encodeURIComponent(state.gallerySha || ""), {
                method: "DELETE"
            });
            if (res.sha) state.gallerySha = res.sha;
            if (String(state.editingGalleryId) === String(id)) resetGalleryForm();
            await loadGallery(true);
            toast(res.message || "Item galeri berhasil dihapus.", "success");
        } catch (err) {
            if (err.status === 401) { sessionExpired("Sesi Anda telah berakhir. Silakan masuk kembali."); return; }
            if (err.status === 409) {
                showAlert(el.galleryAlert, err.message || "Data galeri telah diubah admin lain. Data terbaru telah dimuat ulang.");
                await loadGallery(true);
                return;
            }
            showAlert(el.galleryAlert, err.message || "Gagal menghapus item galeri.");
        }
    }

    /* ================= EVENT LISTENERS ================= */

    function bindEvents() {
        /* ----- Login / logout ----- */
        el.loginForm.addEventListener("submit", async function (e) {
            e.preventDefault();
            hideAlert(el.loginError);
            var username = el.loginUsername.value.trim();
            var password = el.loginPassword.value;
            if (!username || !password) {
                showAlert(el.loginError, "Username dan password wajib diisi.");
                return;
            }
            el.loginSubmit.disabled = true;
            el.loginSubmit.classList.add("is-loading");
            try {
                var res = await api("/api/auth/login", {
                    method: "POST",
                    body: JSON.stringify({ username: username, password: password })
                });
                el.loginPassword.value = "";
                state.session = { username: res.username || username };
                await enterApp();
            } catch (err) {
                if (err.code === "NOT_CONFIGURED") {
                    // Jangan tampilkan pesan yang sama dua kali: cukup perbarui kotak info konfigurasi.
                    hideAlert(el.loginError);
                    if (el.loginConfigNote.hidden && err.message) {
                        el.loginConfigNote.textContent = err.message + " Setelah mengisi Environment Variables di Vercel (Production), lakukan Redeploy.";
                        el.loginConfigNote.hidden = false;
                    }
                } else {
                    showAlert(el.loginError, err.message || "Gagal masuk.");
                }
            } finally {
                el.loginSubmit.disabled = false;
                el.loginSubmit.classList.remove("is-loading");
            }
        });

        el.cmsLogoutBtn.addEventListener("click", async function () {
            try {
                await api("/api/auth/logout", { method: "POST" });
            } catch (err) { /* tetap lanjut logout di sisi klien */ }
            state.session = null;
            state.articles = [];
            state.sha = null;
            state.editingId = null;
            resetGalleryState();
            resetGalleryForm();
            closePreview();
            showLogin(null);
            toast("Anda telah keluar.", "success");
        });

        /* ----- Navigasi menu CMS ----- */
        if (el.cmsNav) {
            el.cmsNav.addEventListener("click", function (e) {
                var btn = e.target.closest("[data-cms-view]");
                if (!btn) return;
                var view = btn.getAttribute("data-cms-view");
                if (view === "gallery") showGallery();
                else showDashboard();
            });
        }

        /* ----- Galeri ----- */
        el.galleryRefreshBtn.addEventListener("click", function () {
            hideAlert(el.galleryAlert);
            loadGallery(false);
        });
        el.gallerySearch.addEventListener("input", function () {
            state.galleryFilter.q = el.gallerySearch.value;
            renderGallery();
        });
        el.galleryForm.addEventListener("submit", saveGallery);
        el.galleryCancelBtn.addEventListener("click", function () {
            hideAlert(el.galleryAlert);
            resetGalleryForm();
        });
        el.galleryImageBtn.addEventListener("click", function () {
            el.galleryImageInput.click();
        });
        el.galleryImageInput.addEventListener("change", function () {
            var file = el.galleryImageInput.files && el.galleryImageInput.files[0];
            el.galleryImageInput.value = "";
            if (file) handleGalleryImage(file);
        });
        el.galleryList.addEventListener("click", function (e) {
            var btn = e.target.closest("[data-gallery-action]");
            if (!btn) return;
            var action = btn.getAttribute("data-gallery-action");
            var id = btn.getAttribute("data-id");
            if (action === "edit") openGalleryEdit(id);
            else if (action === "delete") deleteGalleryItem(id);
        });

        /* ----- Dashboard ----- */
        el.dashNewBtn.addEventListener("click", function () { openEditor(null); });
        el.dashRefreshBtn.addEventListener("click", async function () {
            hideAlert(el.dashAlert);
            await loadArticles();
        });

        el.dashSearch.addEventListener("input", function () {
            state.filter.q = el.dashSearch.value;
            renderDashboard();
        });
        el.dashCategory.addEventListener("change", function () {
            state.filter.kategori = el.dashCategory.value;
            renderDashboard();
        });
        el.dashStatus.addEventListener("change", function () {
            state.filter.status = el.dashStatus.value;
            renderDashboard();
        });

        el.dashTableBody.addEventListener("click", function (e) {
            var btn = e.target.closest("[data-action]");
            if (!btn) return;
            var action = btn.getAttribute("data-action");
            var id = btn.getAttribute("data-id");
            if (action === "edit") openEditor(id);
            else if (action === "preview") openTablePreview(id);
            else if (action === "toggle") togglePublish(id);
            else if (action === "delete") deleteArticle(id);
        });

        /* ----- Editor: navigasi & simpan ----- */
        el.editorBackBtn.addEventListener("click", function () {
            hideAlert(el.editorAlert);
            showDashboard();
        });

        el.editorForm.addEventListener("submit", function (e) { e.preventDefault(); });

        el.saveDraftBtn.addEventListener("click", function () {
            if (state.busy) return;
            var article = state.editingId != null ? findArticle(state.editingId) : null;
            var status = article && article.status === "published" ? "published" : "draft";
            saveArticle(status);
        });

        el.publishBtn.addEventListener("click", function () {
            if (state.busy) return;
            saveArticle("published");
        });

        el.unpublishBtn.addEventListener("click", function () {
            unpublishCurrent();
        });

        el.previewBtn.addEventListener("click", openEditorPreview);

        el.fSlug.addEventListener("input", updateSlugHint);

        /* ----- Editor: toolbar ----- */
        el.editorWrap.addEventListener("mousedown", function (e) {
            var btn = e.target.closest(".cms-tb-btn");
            if (btn) {
                e.preventDefault(); // jaga seleksi teks di editor tetap aktif
                saveSelection();
            }
        });
        el.editorWrap.addEventListener("mouseup", function (e) {
            if (el.kontenEditor.contains(e.target)) saveSelection();
        });
        el.editorWrap.addEventListener("keyup", function (e) {
            if (el.kontenEditor.contains(e.target)) saveSelection();
        });

        el.editorWrap.addEventListener("click", function (e) {
            var btn = e.target.closest(".cms-tb-btn[data-cmd]");
            if (!btn) return;
            var cmd = btn.getAttribute("data-cmd");
            if (cmd === "undo" || cmd === "redo") {
                execEditorCommand(cmd);
            } else {
                execEditorCommand(cmd);
            }
        });

        el.blockFormat.addEventListener("change", function () {
            execEditorCommand("formatBlock", el.blockFormat.value);
        });

        el.alignFormat.addEventListener("change", function () {
            execEditorCommand(el.alignFormat.value);
        });

        el.insertLinkBtn.addEventListener("mousedown", function () {
            saveSelection();
        });
        el.insertLinkBtn.addEventListener("click", function () {
            restoreSelection();
            var url = window.prompt("Masukkan URL tautan (kosongkan untuk menghapus tautan):", "https://");
            if (url === null) return;
            url = url.trim();
            if (!url || url === "https://") {
                execEditorCommand("unlink");
                return;
            }
            if (/^(javascript|data|vbscript):/i.test(url)) {
                showAlert(el.editorAlert, "URL tautan tidak diizinkan.");
                return;
            }
            if (!/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url)) {
                showAlert(el.editorAlert, "URL tautan harus diawali https://, http://, mailto:, tel:, /, atau #.");
                return;
            }
            hideAlert(el.editorAlert);
            execEditorCommand("createLink", url);
        });

        el.insertImageBtn.addEventListener("mousedown", function () {
            saveSelection();
        });
        el.insertImageBtn.addEventListener("click", function () {
            el.contentImageInput.click();
        });
        el.contentImageInput.addEventListener("change", function () {
            var file = el.contentImageInput.files && el.contentImageInput.files[0];
            el.contentImageInput.value = "";
            if (file) handleContentImage(file);
        });

        el.kontenEditor.addEventListener("click", function (e) {
            var target = e.target;
            if (target && target.tagName === "IMG") {
                selectedImg = target;
                var width = target.style.width || "";
                var options = Array.prototype.slice.call(el.imageSizeSelect.options).map(function (o) { return o.value; });
                el.imageSizeSelect.value = options.indexOf(width) !== -1 ? width : "";
            } else {
                selectedImg = null;
            }
        });

        el.imageSizeSelect.addEventListener("change", function () {
            applyImageSize(el.imageSizeSelect.value);
            if (selectedImg) saveSelection();
        });

        /* ----- Editor: gambar utama ----- */
        el.coverUploadBtn.addEventListener("click", function () {
            el.coverInput.click();
        });
        el.coverInput.addEventListener("change", function () {
            var file = el.coverInput.files && el.coverInput.files[0];
            el.coverInput.value = "";
            if (file) handleCoverUpload(file);
        });

        /* ----- Preview modal ----- */
        el.previewCloseBtn.addEventListener("click", closePreview);
        el.previewModal.addEventListener("click", function (e) {
            if (e.target && e.target.hasAttribute("data-close-preview")) closePreview();
        });
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape" && !el.previewModal.hidden) closePreview();
        });
    }

    /* ================= MULAI ================= */

    async function boot() {
        bindEvents();
        el.cmsNav.hidden = true;
        el.cmsUserChip.hidden = true;
        el.cmsLogoutBtn.hidden = true;
        try {
            var data = await api("/api/auth/session");
            if (data && data.authenticated) {
                state.session = { username: data.username || "Admin" };
                await enterApp();
                return;
            }
            showLogin(data);
        } catch (err) {
            showLogin(null, err.message || "Gagal memeriksa sesi login.");
        }
    }

    boot();
})();
