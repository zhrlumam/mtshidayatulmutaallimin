/* ==========================================================================
   Admin CMS Madrasah (Express + EJS) — antarmuka multipage.
   Semua data tetap melalui API lama: /api/auth/*, /api/articles,
   /api/gallery, /api/upload, /api/settings. Tidak ada data di localStorage.
   ========================================================================== */
(function () {
    "use strict";

    var page = document.body.getAttribute("data-admin-page") || "";
    var JSON_HEADERS = { "Content-Type": "application/json", "Accept": "application/json" };
    var MAX_IMAGE_BYTES = 3 * 1024 * 1024;
    var ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

    function $(id) { return document.getElementById(id); }

    function esc(value) {
        return String(value === undefined || value === null ? "" : value)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    // Path gambar CMS lama bisa relatif ("images/...", "assets/images/...").
    // Di halaman admin bertingkat (/admin/artikel/...) path relatif akan salah,
    // jadi selalu jadikan root-absolute ("/images/...").
    function imgUrl(path) {
        var v = String(path === undefined || path === null ? "" : path).trim();
        if (!v) return "";
        if (/^(?:https?:|data:)/i.test(v) || v.charAt(0) === "/") return v;
        return "/" + v.replace(/^\.?\//, "");
    }

    var BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    function formatTanggal(iso) {
        var value = String(iso || "");
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
        if (!m) return value;
        var month = parseInt(m[2], 10);
        return parseInt(m[3], 10) + " " + (BULAN[month - 1] || m[2]) + " " + m[1];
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
        if (text) { try { data = JSON.parse(text); } catch (err) { data = null; } }
        if (!response.ok) {
            var error = new Error((data && data.error) || ("Permintaan gagal (HTTP " + response.status + ")."));
            error.status = response.status;
            error.code = data && data.code;
            throw error;
        }
        return data || {};
    }

    function handleUnauthorized(err) {
        if (err && err.status === 401) {
            var next = encodeURIComponent(window.location.pathname + window.location.search);
            window.location.href = "/admin/login?next=" + next;
            return true;
        }
        return false;
    }

    function showAlert(node, message, type) {
        if (!node) return;
        if (!message) { node.hidden = true; node.textContent = ""; return; }
        node.className = "cms-alert cms-alert--" + (type || "error");
        node.textContent = message;
        node.hidden = false;
    }
    function hideAlert(node) { if (!node) return; node.hidden = true; node.textContent = ""; }

    var toastTimer = null;
    function toast(message, type) {
        var node = $("cmsToast");
        if (!node) return;
        node.textContent = message || "";
        node.className = "cms-toast" + (type ? " cms-toast--" + type : "");
        node.hidden = false;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { node.hidden = true; }, 3800);
    }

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
            reader.onerror = function () { reject(new Error("Gagal membaca file gambar. Coba pilih ulang file.")); };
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
                } catch (err) { reject(err); }
            };
            reader.readAsDataURL(file);
        });
    }

    function wireLogout() {
        var btn = $("cmsLogoutBtn");
        if (!btn) return;
        btn.addEventListener("click", async function () {
            try { await api("/api/auth/logout", { method: "POST" }); } catch (err) { /* tetap arahkan ke login */ }
            window.location.href = "/admin/login";
        });
    }

    /* ================= ARTIKEL: BARIS TABEL ================= */
    function buildRow(item, allowPreview) {
        var status = item.status === "published" ? "published" : "draft";
        var badge = status === "published" ? "Terbit" : "Draft";
        var thumb = item.gambar
            ? '<img class="cms-thumb" src="' + esc(imgUrl(item.gambar)) + '" alt="" loading="lazy">'
            : '<span class="cms-thumb cms-thumb--empty" aria-hidden="true"><i class="fas fa-image"></i></span>';
        var liveLink = status === "published"
            ? '<a class="cms-action" href="/artikel/' + encodeURIComponent(item.slug) + '" target="_blank" rel="noopener" title="Lihat artikel di website"><i class="fas fa-external-link-alt" aria-hidden="true"></i> Lihat</a>'
            : "";
        var toggleLabel = status === "published" ? "Jadikan Draft" : "Terbitkan";
        var toggleIcon = status === "published" ? "fa-eye-slash" : "fa-paper-plane";
        return (
            "<tr>" +
            "  <td>" +
            '    <div class="cms-row-title">' + thumb +
            "      <div><strong>" + esc(item.judul) + "</strong><small>/artikel/" + esc(item.slug) + "</small></div>" +
            "    </div>" +
            "  </td>" +
            "  <td>" + esc(item.kategori || "-") + "</td>" +
            "  <td>" + esc(formatTanggal(item.tanggal)) + "</td>" +
            '  <td><span class="cms-badge cms-badge--' + status + '">' + badge + "</span></td>" +
            '  <td class="cms-actions-cell">' +
            '    <a class="cms-action" href="/admin/artikel/edit/' + encodeURIComponent(item.id) + '"><i class="fas fa-pen" aria-hidden="true"></i> Edit</a>' +
            (allowPreview ? '    <button type="button" class="cms-action" data-action="preview" data-id="' + esc(item.id) + '" title="Preview artikel"><i class="fas fa-eye" aria-hidden="true"></i> Preview</button>' : "") +
            liveLink +
            '    <button type="button" class="cms-action' + (status === "published" ? "" : " cms-action--primary") + '" data-action="toggle" data-id="' + esc(item.id) + '"><i class="fas ' + toggleIcon + '" aria-hidden="true"></i> ' + toggleLabel + "</button>" +
            '    <button type="button" class="cms-action cms-action--danger" data-action="delete" data-id="' + esc(item.id) + '"><i class="fas fa-trash" aria-hidden="true"></i> Hapus</button>' +
            "  </td>" +
            "</tr>"
        );
    }

    function sortArticles(list) {
        return list.slice().sort(function (a, b) {
            var da = new Date(a.tanggal || 0).getTime() || 0;
            var db = new Date(b.tanggal || 0).getTime() || 0;
            if (db !== da) return db - da;
            var ua = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
            var ub = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
            if (ub !== ua) return ub - ua;
            return Number(b.id) - Number(a.id);
        });
    }

    /* ================= LOGIN ================= */
    function initLogin() {
        var form = $("loginForm");
        var username = $("loginUsername");
        var password = $("loginPassword");
        var errorBox = $("loginError");
        var noteBox = $("loginConfigNote");
        var submitBtn = $("loginSubmit");
        if (!form) return;

        var next = "/admin";
        try {
            var params = new URLSearchParams(window.location.search);
            var n = params.get("next") || "";
            if (/^\/admin(?:\/|$)/.test(n) && n.indexOf("//") === -1) next = n;
        } catch (err) { /* abaikan */ }

        api("/api/auth/session").then(function (data) {
            var missing = [];
            if (Array.isArray(data.missingAdmin)) missing = missing.concat(data.missingAdmin);
            if (Array.isArray(data.missingGithub)) missing = missing.concat(data.missingGithub);
            if (missing.length) {
                noteBox.textContent = "Konfigurasi server belum lengkap. Variabel berikut belum terbaca: " + missing.join(", ") + ". Isi Environment Variables di Vercel lalu Redeploy.";
                noteBox.hidden = false;
            }
        }).catch(function () { /* abaikan */ });

        form.addEventListener("submit", async function (event) {
            event.preventDefault();
            hideAlert(errorBox);
            if (!username.value.trim() || !password.value) {
                showAlert(errorBox, "Username dan password wajib diisi.");
                return;
            }
            submitBtn.disabled = true;
            submitBtn.classList.add("is-loading");
            try {
                await api("/api/auth/login", {
                    method: "POST",
                    headers: JSON_HEADERS,
                    body: JSON.stringify({ username: username.value.trim(), password: password.value })
                });
                window.location.href = next;
            } catch (err) {
                showAlert(errorBox, err.message || "Gagal masuk.");
                submitBtn.disabled = false;
                submitBtn.classList.remove("is-loading");
            }
        });
    }

    /* ================= DASHBOARD ================= */
    function initDashboard() {
        var alertBox = $("dashAlert");
        var tbody = $("dashTableBody");
        var empty = $("dashEmpty");
        var loading = $("dashLoading");
        var tableWrap = $("dashTableWrap");
        var state = { articles: [], sha: null, gallery: [] };

        function renderStats() {
            var published = 0, draft = 0;
            state.articles.forEach(function (a) { if (a.status === "published") published++; else draft++; });
            $("statTotalArtikel").textContent = String(state.articles.length);
            $("statPublished").textContent = String(published);
            $("statDraft").textContent = String(draft);
            $("statGallery").textContent = String(state.gallery.length);
        }

        function renderRecent() {
            var recent = state.articles.slice(0, 5);
            tbody.innerHTML = recent.map(function (a) { return buildRow(a, false); }).join("");
            if (tableWrap) tableWrap.hidden = recent.length === 0;
            if (empty) empty.hidden = recent.length !== 0;
            renderStats();
        }

        async function loadAll() {
            hideAlert(alertBox);
            if (loading) loading.hidden = false;
            try {
                var results = await Promise.all([
                    api("/api/articles"),
                    api("/api/gallery").catch(function () { return { items: [] }; })
                ]);
                state.articles = sortArticles(Array.isArray(results[0].articles) ? results[0].articles : []);
                state.sha = results[0].sha || null;
                state.gallery = Array.isArray(results[1].items) ? results[1].items : [];
                renderRecent();
            } catch (err) {
                if (handleUnauthorized(err)) return;
                showAlert(alertBox, err.message || "Gagal memuat data dashboard.");
                renderRecent();
            } finally {
                if (loading) loading.hidden = true;
            }
        }

        async function rowAction(action, id) {
            var article = state.articles.filter(function (a) { return String(a.id) === String(id); })[0];
            if (!article) return;
            hideAlert(alertBox);
            try {
                if (action === "toggle") {
                    var next = article.status === "published" ? "unpublish" : "publish";
                    if (next === "unpublish" && !window.confirm('Batalkan publikasi artikel "' + article.judul + '"? Artikel akan menjadi draft dan tidak tampil di website.')) return;
                    var res = await api("/api/articles", { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ id: article.id, action: next, sha: state.sha }) });
                    state.sha = res.sha || state.sha;
                    state.articles = state.articles.map(function (a) { return String(a.id) === String(article.id) ? res.article : a; });
                    state.articles = sortArticles(state.articles);
                    renderRecent();
                    toast(res.message || "Berhasil diperbarui.", "success");
                } else if (action === "delete") {
                    if (!window.confirm('Hapus artikel "' + article.judul + '" secara permanen? Tindakan ini tidak dapat dibatalkan.')) return;
                    var del = await api("/api/articles?id=" + encodeURIComponent(article.id) + "&sha=" + encodeURIComponent(state.sha || ""), { method: "DELETE" });
                    state.sha = del.sha || state.sha;
                    state.articles = state.articles.filter(function (a) { return String(a.id) !== String(article.id); });
                    renderRecent();
                    toast(del.message || "Artikel berhasil dihapus.", "success");
                }
            } catch (err) {
                if (handleUnauthorized(err)) return;
                showAlert(alertBox, err.message || "Terjadi kesalahan.");
                if (err.status === 409) loadAll();
            }
        }

        tbody.addEventListener("click", function (e) {
            var btn = e.target.closest ? e.target.closest("[data-action]") : null;
            if (!btn) return;
            rowAction(btn.getAttribute("data-action"), btn.getAttribute("data-id"));
        });
        var refresh = $("dashRefreshBtn");
        if (refresh) refresh.addEventListener("click", function () { loadAll(); toast("Memuat ulang data...", ""); });
        loadAll();
    }

    /* ================= DAFTAR ARTIKEL ================= */
    function initArticles() {
        var alertBox = $("dashAlert");
        var tbody = $("dashTableBody");
        var empty = $("dashEmpty");
        var loading = $("dashLoading");
        var search = $("dashSearch");
        var categorySel = $("dashCategory");
        var statusSel = $("dashStatus");
        var countEl = $("dashCount");
        var tableWrap = tbody ? tbody.closest(".cms-table-wrap") : null;
        var refresh = $("articlesRefreshBtn");
        var previewModal = $("previewModal");
        var previewTitle = $("previewTitle");
        var previewBody = $("previewBody");
        var previewCloseBtn = $("previewCloseBtn");
        var state = { articles: [], sha: null, q: "", kategori: "", status: "" };

        function findArticle(id) {
            return state.articles.filter(function (a) { return String(a.id) === String(id); })[0] || null;
        }

        function renderCategoryOptions() {
            var current = state.kategori;
            var cats = [];
            state.articles.forEach(function (a) { if (a.kategori && cats.indexOf(a.kategori) === -1) cats.push(a.kategori); });
            categorySel.innerHTML = '<option value="">Semua Kategori</option>' + cats.map(function (c) {
                return '<option value="' + esc(c) + '">' + esc(c) + "</option>";
            }).join("");
            categorySel.value = cats.indexOf(current) !== -1 ? current : "";
            state.kategori = categorySel.value;
        }

        function getFiltered() {
            var q = state.q.trim().toLowerCase();
            return state.articles.filter(function (item) {
                if (state.kategori && item.kategori !== state.kategori) return false;
                if (state.status && String(item.status || "draft") !== state.status) return false;
                if (!q) return true;
                return [item.judul, item.slug, item.kategori, item.penulis, item.ringkasan].join(" ").toLowerCase().indexOf(q) !== -1;
            });
        }

        function render() {
            var filtered = getFiltered();
            tbody.innerHTML = filtered.map(function (a) { return buildRow(a, true); }).join("");
            if (tableWrap) tableWrap.hidden = filtered.length === 0;
            if (empty) empty.hidden = filtered.length !== 0;
            var total = state.articles.length;
            if (total === 0) countEl.textContent = "";
            else if (filtered.length === total) countEl.textContent = total + " artikel";
            else countEl.textContent = "Menampilkan " + filtered.length + " dari " + total + " artikel";
        }

        async function load() {
            hideAlert(alertBox);
            if (loading) loading.hidden = false;
            try {
                var data = await api("/api/articles");
                state.articles = sortArticles(Array.isArray(data.articles) ? data.articles : []);
                state.sha = data.sha || null;
                renderCategoryOptions();
                render();
            } catch (err) {
                if (handleUnauthorized(err)) return;
                showAlert(alertBox, err.message || "Gagal memuat artikel.");
                state.articles = [];
                renderCategoryOptions();
                render();
            } finally {
                if (loading) loading.hidden = true;
            }
        }

        function openPreview(article) {
            if (!previewModal || !article) return;
            var statusLabel = article.status === "published" ? "Terbit" : "Draft";
            var cover = article.gambar ? '<figure class="article-hero-media"><img src="' + esc(imgUrl(article.gambar)) + '" alt="' + esc(article.judul) + '"></figure>' : "";
            previewTitle.textContent = "Preview Artikel (" + statusLabel + ")";
            previewBody.innerHTML =
                '<article class="cms-preview-article">' +
                '  <div class="cms-preview-hero">' +
                '    <span class="hero-eyebrow">' + esc(article.kategori || "Tanpa kategori") + "</span>" +
                "    <h1>" + esc(article.judul || "(Judul belum diisi)") + "</h1>" +
                "    <p>Ditulis oleh " + esc(article.penulis || "-") + " &middot; " + esc(formatTanggal(article.tanggal) || "-") + " &middot; " + statusLabel + "</p>" +
                "  </div>" + cover +
                '  <div class="article-prose">' + (article.konten || "<p><em>Belum ada isi artikel.</em></p>") + "</div>" +
                "</article>";
            previewModal.hidden = false;
            document.body.style.overflow = "hidden";
        }
        function closePreview() { if (!previewModal) return; previewModal.hidden = true; document.body.style.overflow = ""; }

        async function rowAction(action, id) {
            var article = findArticle(id);
            if (!article) return;
            if (action === "preview") { openPreview(article); return; }
            hideAlert(alertBox);
            try {
                if (action === "toggle") {
                    var next = article.status === "published" ? "unpublish" : "publish";
                    if (next === "unpublish" && !window.confirm('Batalkan publikasi artikel "' + article.judul + '"? Artikel akan menjadi draft dan tidak tampil di website.')) return;
                    var res = await api("/api/articles", { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ id: article.id, action: next, sha: state.sha }) });
                    state.sha = res.sha || state.sha;
                    state.articles = sortArticles(state.articles.map(function (a) { return String(a.id) === String(article.id) ? res.article : a; }));
                    render();
                    toast(res.message || "Berhasil diperbarui.", "success");
                } else if (action === "delete") {
                    if (!window.confirm('Hapus artikel "' + article.judul + '" secara permanen? Tindakan ini tidak dapat dibatalkan.')) return;
                    var del = await api("/api/articles?id=" + encodeURIComponent(article.id) + "&sha=" + encodeURIComponent(state.sha || ""), { method: "DELETE" });
                    state.sha = del.sha || state.sha;
                    state.articles = state.articles.filter(function (a) { return String(a.id) !== String(article.id); });
                    render();
                    toast(del.message || "Artikel berhasil dihapus.", "success");
                }
            } catch (err) {
                if (handleUnauthorized(err)) return;
                showAlert(alertBox, err.message || "Terjadi kesalahan.");
                if (err.status === 409) load();
            }
        }

        tbody.addEventListener("click", function (e) {
            var btn = e.target.closest ? e.target.closest("[data-action]") : null;
            if (!btn) return;
            rowAction(btn.getAttribute("data-action"), btn.getAttribute("data-id"));
        });
        search.addEventListener("input", function () { state.q = search.value; render(); });
        categorySel.addEventListener("change", function () { state.kategori = categorySel.value; render(); });
        statusSel.addEventListener("change", function () { state.status = statusSel.value; render(); });
        if (refresh) refresh.addEventListener("click", load);
        if (previewCloseBtn) previewCloseBtn.addEventListener("click", closePreview);
        if (previewModal) previewModal.addEventListener("click", function (e) { if (e.target && e.target.hasAttribute("data-close-preview")) closePreview(); });
        document.addEventListener("keydown", function (e) { if (e.key === "Escape" && previewModal && !previewModal.hidden) closePreview(); });
        load();
    }

    /* ================= EDITOR ARTIKEL ================= */
    function initEditor() {
        var form = $("editorForm");
        if (!form) return;
        var editId = form.getAttribute("data-edit-id") || "";
        var alertBox = $("editorAlert");
        var heading = $("editorHeading");
        var badge = $("editorStatusBadge");
        var fJudul = $("fJudul"), fSlug = $("fSlug"), fTanggal = $("fTanggal"), fKategori = $("fKategori");
        var fPenulis = $("fPenulis"), fRingkasan = $("fRingkasan"), fGambar = $("fGambar");
        var kontenEditor = $("kontenEditor"), editorWrap = $("editorWrap");
        var blockFormat = $("blockFormat"), alignFormat = $("alignFormat"), imageSizeSelect = $("imageSizeSelect");
        var insertLinkBtn = $("insertLinkBtn"), insertImageBtn = $("insertImageBtn"), contentImageInput = $("contentImageInput");
        var coverPreview = $("coverPreview"), coverEmpty = $("coverEmpty"), coverImg = $("coverImg");
        var coverInput = $("coverInput"), coverUploadBtn = $("coverUploadBtn"), coverStatus = $("coverStatus");
        var saveDraftBtn = $("saveDraftBtn"), publishBtn = $("publishBtn"), unpublishBtn = $("unpublishBtn");
        var previewBtn = $("previewBtn"), viewLiveBtn = $("viewLiveBtn"), publishHint = $("publishHint"), slugHint = $("slugHint");
        var previewModal = $("previewModal"), previewTitle = $("previewTitle"), previewBody = $("previewBody"), previewCloseBtn = $("previewCloseBtn");
        var state = { articles: [], sha: null, editingId: editId ? String(editId) : null, busy: false };
        var selectedImg = null;
        var savedRange = null;

        function findArticle(id) {
            return state.articles.filter(function (a) { return String(a.id) === String(id); })[0] || null;
        }
        function detailUrl(slug) { return "/artikel/" + encodeURIComponent(slug || ""); }

        function updateSlugHint() {
            if (!slugHint) return;
            if (state.editingId != null) {
                slugHint.textContent = "Ubah slug hanya bila perlu. URL artikel: /artikel/" + (fSlug.value.trim() || "…");
            } else {
                slugHint.textContent = "Kosongkan agar slug dibuat otomatis dari judul. Gunakan huruf kecil, angka, dan tanda hubung.";
            }
        }

        function renderCover(path) {
            var value = path || "";
            fGambar.value = value;
            if (value) { coverImg.src = imgUrl(value); coverImg.hidden = false; coverEmpty.hidden = true; }
            else { coverImg.removeAttribute("src"); coverImg.hidden = true; coverEmpty.hidden = false; }
        }
        function resetCoverStatus() {
            coverStatus.textContent = "Format JPG/JPEG, PNG, atau WebP. Maksimal 3 MB. Gambar diunggah ke repository GitHub pada folder assets/images/artikel/.";
        }

        function updateChrome() {
            var article = state.editingId != null ? findArticle(state.editingId) : null;
            var status = article ? (article.status === "published" ? "published" : "draft") : "draft";
            var isPublished = status === "published";
            heading.textContent = state.editingId == null ? "Tambah Artikel Baru" : "Edit Artikel";
            if (state.editingId == null) { badge.textContent = "Belum disimpan"; badge.className = "cms-badge cms-badge--draft"; }
            else if (isPublished) { badge.textContent = "Terbit"; badge.className = "cms-badge cms-badge--published"; }
            else { badge.textContent = "Draft"; badge.className = "cms-badge cms-badge--draft"; }
            saveDraftBtn.innerHTML = isPublished ? '<i class="fas fa-save" aria-hidden="true"></i> Simpan Perubahan' : '<i class="fas fa-save" aria-hidden="true"></i> Simpan Draft';
            publishBtn.hidden = isPublished;
            unpublishBtn.hidden = !isPublished;
            viewLiveBtn.hidden = !isPublished || !article || !article.slug;
            viewLiveBtn.href = article && article.slug ? detailUrl(article.slug) : "#";
            publishHint.innerHTML = isPublished
                ? "Artikel sudah terbit. <em>Simpan Perubahan</em> akan memperbarui artikel yang tayang di website."
                : "Draft belum tampil di website. Klik <em>Terbitkan Artikel</em> setelah semua data lengkap.";
            updateSlugHint();
        }

        function populate(article) {
            fJudul.value = article.judul || "";
            fSlug.value = article.slug || "";
            fTanggal.value = article.tanggal || "";
            fKategori.value = article.kategori || "";
            fPenulis.value = article.penulis || "";
            fRingkasan.value = article.ringkasan || "";
            kontenEditor.innerHTML = article.konten || "";
            renderCover(article.gambar || "");
        }

        async function loadAndPopulate() {
            if (state.editingId != null) { badge.textContent = "Memuat..."; }
            try {
                var data = await api("/api/articles");
                state.articles = sortArticles(Array.isArray(data.articles) ? data.articles : []);
                state.sha = data.sha || null;
            } catch (err) {
                if (handleUnauthorized(err)) return;
                showAlert(alertBox, err.message || "Gagal memuat data artikel.");
                updateChrome();
                return;
            }
            if (state.editingId != null) {
                var article = findArticle(state.editingId);
                if (!article) {
                    showAlert(alertBox, "Artikel tidak ditemukan. Artikel mungkin sudah dihapus atau ID tidak valid.");
                    badge.textContent = "Tidak ditemukan";
                    [saveDraftBtn, publishBtn, unpublishBtn, previewBtn, coverUploadBtn].forEach(function (b) { if (b) b.disabled = true; });
                    return;
                }
                populate(article);
            } else {
                fTanggal.value = todayStr();
                fPenulis.value = "Admin Madrasah";
                fKategori.value = "Kegiatan";
                renderCover("");
                resetCoverStatus();
            }
            updateChrome();
        }

        function collectForm() {
            var konten = kontenEditor.innerHTML.trim();
            if (/^(<br\s*\/?>|<p>\s*(<br\s*\/?>)?\s*<\/p>|<div>\s*(<br\s*\/?>)?\s*<\/div>)$/i.test(konten)) konten = "";
            return {
                judul: fJudul.value.trim(), slug: fSlug.value.trim(), tanggal: fTanggal.value,
                kategori: fKategori.value.trim(), penulis: fPenulis.value.trim(),
                ringkasan: fRingkasan.value.trim(), gambar: fGambar.value.trim(), konten: konten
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
                showAlert(alertBox, "Lengkapi data berikut" + (status === "published" ? " sebelum menerbitkan" : "") + ": " + missing.join(", ") + ".");
                return null;
            }
            return data;
        }

        function setBusy(busy) {
            state.busy = busy;
            [saveDraftBtn, publishBtn, unpublishBtn].forEach(function (btn) {
                if (!btn) return;
                btn.disabled = busy;
                btn.classList.toggle("is-loading", busy);
            });
        }

        async function handleEditorError(err) {
            if (handleUnauthorized(err)) return;
            if (err.status === 409) {
                try {
                    var fresh = await api("/api/articles");
                    state.articles = sortArticles(Array.isArray(fresh.articles) ? fresh.articles : state.articles);
                    state.sha = fresh.sha || null;
                } catch (e) { /* abaikan */ }
                showAlert(alertBox, err.message || "Data telah diubah oleh admin lain. Muat ulang data lalu coba lagi.");
                return;
            }
            showAlert(alertBox, err.message || "Terjadi kesalahan saat menyimpan artikel.");
        }

        async function saveArticle(status) {
            if (state.busy) return;
            hideAlert(alertBox);
            var data = validateForm(status);
            if (!data) return;
            var payload = {
                judul: data.judul, tanggal: data.tanggal, kategori: data.kategori, penulis: data.penulis,
                ringkasan: data.ringkasan, gambar: data.gambar, konten: data.konten, status: status
            };
            if (data.slug) payload.slug = data.slug;
            if (state.sha) payload.sha = state.sha;
            setBusy(true);
            try {
                var res;
                if (state.editingId != null) {
                    payload.id = state.editingId;
                    res = await api("/api/articles", { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(payload) });
                    state.articles = state.articles.map(function (a) { return String(a.id) === String(res.article.id) ? res.article : a; });
                } else {
                    res = await api("/api/articles", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(payload) });
                    state.articles.push(res.article);
                    state.editingId = String(res.article.id);
                    form.setAttribute("data-edit-id", state.editingId);
                    try { window.history.replaceState({}, "", "/admin/artikel/edit/" + encodeURIComponent(state.editingId)); } catch (e) { /* abaikan */ }
                }
                state.sha = res.sha || state.sha;
                state.articles = sortArticles(state.articles);
                fSlug.value = res.article.slug || fSlug.value;
                hideAlert(alertBox);
                updateChrome();
                toast(res.message || "Artikel berhasil disimpan.", "success");
            } catch (err) {
                await handleEditorError(err);
            } finally {
                setBusy(false);
            }
        }

        async function unpublishCurrent() {
            if (state.busy || state.editingId == null) return;
            var article = findArticle(state.editingId);
            if (!article || article.status !== "published") return;
            if (!window.confirm("Batalkan publikasi artikel ini? Artikel akan menjadi draft dan tidak tampil di website. Perubahan yang belum disimpan akan hilang.")) return;
            hideAlert(alertBox);
            setBusy(true);
            try {
                var res = await api("/api/articles", { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ id: article.id, action: "unpublish", sha: state.sha }) });
                state.sha = res.sha || state.sha;
                state.articles = sortArticles(state.articles.map(function (a) { return String(a.id) === String(article.id) ? res.article : a; }));
                updateChrome();
                toast(res.message || "Publikasi artikel dibatalkan.", "success");
            } catch (err) {
                await handleEditorError(err);
            } finally {
                setBusy(false);
            }
        }

        /* ----- Preview ----- */
        function showPreview(data, status) {
            var statusLabel = status === "published" ? "Terbit" : "Draft";
            var cover = data.gambar ? '<figure class="article-hero-media"><img src="' + esc(imgUrl(data.gambar)) + '" alt="' + esc(data.judul) + '"></figure>' : "";
            previewTitle.textContent = "Preview Artikel (" + statusLabel + ")";
            previewBody.innerHTML =
                '<article class="cms-preview-article">' +
                '  <div class="cms-preview-hero">' +
                '    <span class="hero-eyebrow">' + esc(data.kategori || "Tanpa kategori") + "</span>" +
                "    <h1>" + esc(data.judul || "(Judul belum diisi)") + "</h1>" +
                "    <p>Ditulis oleh " + esc(data.penulis || "-") + " &middot; " + esc(formatTanggal(data.tanggal) || "-") + " &middot; " + statusLabel + "</p>" +
                "  </div>" + cover +
                '  <div class="article-prose">' + (data.konten || "<p><em>Belum ada isi artikel.</em></p>") + "</div>" +
                "</article>";
            previewModal.hidden = false;
            document.body.style.overflow = "hidden";
        }
        function closePreview() { previewModal.hidden = true; document.body.style.overflow = ""; }

        /* ----- Toolbar editor ----- */
        function saveSelection() {
            try {
                var sel = window.getSelection();
                if (!sel || !sel.rangeCount) return;
                var range = sel.getRangeAt(0);
                if (kontenEditor.contains(range.commonAncestorContainer)) savedRange = range.cloneRange();
            } catch (err) { /* abaikan */ }
        }
        function restoreSelection() {
            kontenEditor.focus();
            if (savedRange) {
                try { var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(savedRange); } catch (err) { /* abaikan */ }
            }
        }
        function execEditorCommand(cmd, value) {
            restoreSelection();
            try { document.execCommand(cmd, false, value === undefined ? null : value); } catch (err) { /* abaikan */ }
            kontenEditor.focus();
            saveSelection();
        }
        function applyImageSize(size) {
            if (!selectedImg || !kontenEditor.contains(selectedImg)) return;
            if (size) selectedImg.style.width = size; else selectedImg.style.removeProperty("width");
        }
        async function handleContentImage(file) {
            var error = validateImageFile(file);
            if (error) { toast(error, "error"); return; }
            toast("Mengunggah gambar...", "");
            try {
                var res = await uploadImage(file, "artikel");
                var size = imageSizeSelect.value;
                var alt = file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim() || "Gambar artikel";
                // Simpan src root-absolute agar gambar tetap tampil di /artikel/:slug.
                var html = '<p><img src="' + esc(imgUrl(res.path)) + '" alt="' + esc(alt) + '"' + (size ? ' style="width: ' + size + '"' : "") + "></p><p><br></p>";
                restoreSelection();
                kontenEditor.focus();
                try {
                    if (!document.execCommand("insertHTML", false, html)) kontenEditor.insertAdjacentHTML("beforeend", html);
                } catch (err2) { kontenEditor.insertAdjacentHTML("beforeend", html); }
                savedRange = null; selectedImg = null;
                toast("Gambar berhasil disisipkan ke artikel.", "success");
            } catch (err) {
                if (handleUnauthorized(err)) return;
                toast(err.message || "Gagal mengunggah gambar.", "error");
            }
        }

        async function handleCoverUpload(file) {
            hideAlert(alertBox);
            var error = validateImageFile(file);
            if (error) { showAlert(alertBox, error); resetCoverStatus(); return; }
            coverUploadBtn.disabled = true;
            coverUploadBtn.classList.add("is-loading");
            coverStatus.textContent = "Mengunggah gambar ke GitHub... mohon tunggu.";
            try {
                var res = await uploadImage(file, "artikel");
                renderCover(res.path);
                coverStatus.textContent = "Gambar berhasil diunggah: " + res.path;
                toast("Gambar utama berhasil diunggah.", "success");
            } catch (err) {
                if (handleUnauthorized(err)) return;
                resetCoverStatus();
                showAlert(alertBox, err.message || "Gagal mengunggah gambar.");
            } finally {
                coverUploadBtn.disabled = false;
                coverUploadBtn.classList.remove("is-loading");
            }
        }

        /* ----- Event ----- */
        form.addEventListener("submit", function (e) { e.preventDefault(); });
        saveDraftBtn.addEventListener("click", function () {
            if (state.busy) return;
            var article = state.editingId != null ? findArticle(state.editingId) : null;
            saveArticle(article && article.status === "published" ? "published" : "draft");
        });
        publishBtn.addEventListener("click", function () { if (!state.busy) saveArticle("published"); });
        unpublishBtn.addEventListener("click", unpublishCurrent);
        previewBtn.addEventListener("click", function () {
            var article = state.editingId != null ? findArticle(state.editingId) : null;
            showPreview(collectForm(), article ? article.status : "draft");
        });
        fSlug.addEventListener("input", updateSlugHint);

        editorWrap.addEventListener("mousedown", function (e) {
            var btn = e.target.closest ? e.target.closest(".cms-tb-btn") : null;
            if (btn) { e.preventDefault(); saveSelection(); }
        });
        editorWrap.addEventListener("mouseup", function (e) { if (kontenEditor.contains(e.target)) saveSelection(); });
        editorWrap.addEventListener("keyup", function (e) { if (kontenEditor.contains(e.target)) saveSelection(); });
        editorWrap.addEventListener("click", function (e) {
            var btn = e.target.closest ? e.target.closest(".cms-tb-btn[data-cmd]") : null;
            if (!btn) return;
            execEditorCommand(btn.getAttribute("data-cmd"));
        });
        blockFormat.addEventListener("change", function () { execEditorCommand("formatBlock", blockFormat.value); });
        alignFormat.addEventListener("change", function () { execEditorCommand(alignFormat.value); });
        insertLinkBtn.addEventListener("mousedown", saveSelection);
        insertLinkBtn.addEventListener("click", function () {
            restoreSelection();
            var url = window.prompt("Masukkan URL tautan (kosongkan untuk menghapus tautan):", "https://");
            if (url === null) return;
            url = url.trim();
            if (!url || url === "https://") { execEditorCommand("unlink"); return; }
            if (/^(javascript|data|vbscript):/i.test(url)) { showAlert(alertBox, "URL tautan tidak diizinkan."); return; }
            if (!/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(url)) { showAlert(alertBox, "URL tautan harus diawali https://, http://, mailto:, tel:, /, atau #."); return; }
            hideAlert(alertBox);
            execEditorCommand("createLink", url);
        });
        insertImageBtn.addEventListener("mousedown", saveSelection);
        insertImageBtn.addEventListener("click", function () { contentImageInput.click(); });
        contentImageInput.addEventListener("change", function () {
            var file = contentImageInput.files && contentImageInput.files[0];
            contentImageInput.value = "";
            if (file) handleContentImage(file);
        });
        kontenEditor.addEventListener("click", function (e) {
            var target = e.target;
            if (target && target.tagName === "IMG") {
                selectedImg = target;
                var width = target.style.width || "";
                var options = Array.prototype.slice.call(imageSizeSelect.options).map(function (o) { return o.value; });
                imageSizeSelect.value = options.indexOf(width) !== -1 ? width : "";
            } else { selectedImg = null; }
        });
        imageSizeSelect.addEventListener("change", function () { applyImageSize(imageSizeSelect.value); if (selectedImg) saveSelection(); });

        coverUploadBtn.addEventListener("click", function () { coverInput.click(); });
        coverInput.addEventListener("change", function () {
            var file = coverInput.files && coverInput.files[0];
            coverInput.value = "";
            if (file) handleCoverUpload(file);
        });

        previewCloseBtn.addEventListener("click", closePreview);
        previewModal.addEventListener("click", function (e) { if (e.target && e.target.hasAttribute("data-close-preview")) closePreview(); });
        document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !previewModal.hidden) closePreview(); });

        updateChrome();
        loadAndPopulate();
    }

    /* ================= GALERI ================= */
    function initGallery() {
        var alertBox = $("galleryAlert");
        var form = $("galleryForm");
        if (!form) return;
        var formTitle = $("galleryFormTitle"), saveLabel = $("gallerySaveLabel"), saveBtn = $("gallerySaveBtn"), cancelBtn = $("galleryCancelBtn");
        var fJudul = $("fGalleryJudul"), fKategori = $("fGalleryKategori"), fDeskripsi = $("fGalleryDeskripsi");
        var imageBtn = $("galleryImageBtn"), imageInput = $("galleryImageInput"), imageStatus = $("galleryImageStatus");
        var previewImg = $("galleryPreviewImg"), previewEmpty = $("galleryPreviewEmpty");
        var search = $("gallerySearch"), countEl = $("galleryCount"), list = $("galleryList"), empty = $("galleryEmpty"), loading = $("galleryLoading");
        var refresh = $("galleryRefreshBtn");
        var state = { items: [], sha: null, editingId: null, imagePath: "", busy: false, q: "" };

        function findItem(id) { return state.items.filter(function (it) { return String(it.id) === String(id); })[0] || null; }

        function showPreview(path) {
            if (path) { previewImg.src = imgUrl(path); previewImg.hidden = false; previewEmpty.hidden = true; }
            else { previewImg.removeAttribute("src"); previewImg.hidden = true; previewEmpty.hidden = false; }
        }

        function buildCard(item) {
            var img = item.gambar
                ? '<img class="cms-gallery-admin-thumb" src="' + esc(imgUrl(item.gambar)) + '" alt="' + esc(item.judul || "Gambar galeri") + '" loading="lazy" width="400" height="300">'
                : '<div class="cms-gallery-admin-thumb cms-thumb--empty"><i class="fas fa-image" aria-hidden="true"></i></div>';
            var desc = item.deskripsi ? '<p class="cms-gallery-admin-desc">' + esc(item.deskripsi) + "</p>" : "";
            return (
                '<article class="cms-gallery-admin-card">' + img +
                '<div class="cms-gallery-admin-body">' +
                "<strong>" + esc(item.judul || "(Tanpa judul)") + "</strong>" +
                '<div class="cms-gallery-admin-meta">' +
                '<span class="cms-badge cms-badge--draft">' + esc(item.kategori || "Umum") + "</span>" +
                "<span>" + esc(formatTanggal(item.createdAt)) + "</span>" +
                "</div>" + desc +
                '<div class="cms-gallery-admin-actions">' +
                '<button type="button" class="cms-action" data-gallery-action="edit" data-id="' + esc(item.id) + '"><i class="fas fa-pen" aria-hidden="true"></i> Edit</button>' +
                '<button type="button" class="cms-action cms-action--danger" data-gallery-action="delete" data-id="' + esc(item.id) + '"><i class="fas fa-trash" aria-hidden="true"></i> Hapus</button>' +
                "</div></div></article>"
            );
        }

        function render() {
            var q = String(state.q || "").trim().toLowerCase();
            var filtered = state.items.filter(function (item) {
                if (!q) return true;
                return [item.judul, item.kategori, item.deskripsi].join(" ").toLowerCase().indexOf(q) !== -1;
            });
            list.innerHTML = filtered.map(buildCard).join("");
            empty.hidden = filtered.length !== 0;
            if (state.items.length === 0) countEl.textContent = "";
            else if (filtered.length === state.items.length) countEl.textContent = state.items.length + " gambar";
            else countEl.textContent = "Menampilkan " + filtered.length + " dari " + state.items.length + " gambar";
        }

        function resetForm() {
            state.editingId = null;
            state.imagePath = "";
            form.reset();
            showPreview("");
            formTitle.textContent = "Tambah Gambar Galeri";
            saveLabel.textContent = "Tambah ke Galeri";
            cancelBtn.hidden = true;
            imageStatus.textContent = "Format JPG/JPEG, PNG, atau WebP. Maksimal 3 MB.";
            imageBtn.disabled = false;
            imageBtn.classList.remove("is-loading");
        }

        async function load(silent) {
            if (!silent) hideAlert(alertBox);
            if (loading) loading.hidden = false;
            try {
                var data = await api("/api/gallery");
                state.items = Array.isArray(data.items) ? data.items : [];
                state.sha = data.sha || null;
                render();
            } catch (err) {
                if (handleUnauthorized(err)) return;
                showAlert(alertBox, err.message || "Gagal memuat galeri.");
                state.items = [];
                render();
            } finally {
                if (loading) loading.hidden = true;
            }
        }

        async function handleImage(file) {
            hideAlert(alertBox);
            var error = validateImageFile(file);
            if (error) { showAlert(alertBox, error); return; }
            imageBtn.disabled = true;
            imageBtn.classList.add("is-loading");
            imageStatus.textContent = "Mengunggah gambar ke GitHub... mohon tunggu.";
            try {
                var res = await uploadImage(file, "galeri");
                state.imagePath = res.path;
                showPreview(res.path);
                imageStatus.textContent = "Gambar berhasil diunggah: " + res.path;
                toast("Gambar galeri berhasil diunggah.", "success");
            } catch (err) {
                if (handleUnauthorized(err)) return;
                imageStatus.textContent = state.imagePath ? "Gambar saat ini: " + state.imagePath : "Format JPG/JPEG, PNG, atau WebP. Maksimal 3 MB.";
                showAlert(alertBox, err.message || "Gagal mengunggah gambar galeri.");
            } finally {
                imageBtn.disabled = false;
                imageBtn.classList.remove("is-loading");
            }
        }

        function openEdit(id) {
            var item = findItem(id);
            if (!item) return;
            hideAlert(alertBox);
            state.editingId = item.id;
            state.imagePath = item.gambar || "";
            fJudul.value = item.judul || "";
            fKategori.value = item.kategori || "";
            fDeskripsi.value = item.deskripsi || "";
            showPreview(state.imagePath);
            imageStatus.textContent = state.imagePath ? "Gambar saat ini: " + state.imagePath + ". Pilih gambar baru untuk menggantinya." : "Belum ada gambar. Unggah gambar terlebih dahulu.";
            formTitle.textContent = "Edit Gambar Galeri";
            saveLabel.textContent = "Simpan Perubahan";
            cancelBtn.hidden = false;
            try { form.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (err) { /* abaikan */ }
            setTimeout(function () { try { fJudul.focus(); } catch (err) { /* abaikan */ } }, 80);
        }

        async function save(e) {
            if (e && e.preventDefault) e.preventDefault();
            if (state.busy) return;
            hideAlert(alertBox);
            var judul = fJudul.value.trim();
            var kategori = fKategori.value.trim();
            var deskripsi = fDeskripsi.value.trim();
            if (!judul) { showAlert(alertBox, "Judul gambar wajib diisi."); try { fJudul.focus(); } catch (err) { /* abaikan */ } return; }
            if (!state.imagePath) { showAlert(alertBox, "Unggah gambar terlebih dahulu sebelum menyimpan ke galeri."); return; }
            var payload = { judul: judul, kategori: kategori, deskripsi: deskripsi, gambar: state.imagePath, sha: state.sha };
            var isEdit = state.editingId != null;
            if (isEdit) payload.id = state.editingId;
            state.busy = true;
            saveBtn.disabled = true;
            saveBtn.classList.add("is-loading");
            try {
                var res = await api("/api/gallery", { method: isEdit ? "PUT" : "POST", headers: JSON_HEADERS, body: JSON.stringify(payload) });
                if (res.sha) state.sha = res.sha;
                toast(res.message || "Galeri berhasil disimpan.", "success");
                resetForm();
                await load(true);
            } catch (err) {
                if (handleUnauthorized(err)) return;
                if (err.status === 409) {
                    showAlert(alertBox, err.message || "Data galeri telah diubah admin lain. Data terbaru telah dimuat ulang, silakan coba lagi.");
                    resetForm();
                    await load(true);
                    return;
                }
                showAlert(alertBox, err.message || "Gagal menyimpan galeri.");
            } finally {
                state.busy = false;
                saveBtn.disabled = false;
                saveBtn.classList.remove("is-loading");
            }
        }

        async function remove(id) {
            var item = findItem(id);
            if (!item) return;
            if (!window.confirm('Hapus gambar galeri "' + item.judul + '" dari daftar galeri? Tindakan ini tidak dapat dibatalkan.')) return;
            hideAlert(alertBox);
            try {
                var res = await api("/api/gallery?id=" + encodeURIComponent(id) + "&sha=" + encodeURIComponent(state.sha || ""), { method: "DELETE" });
                if (res.sha) state.sha = res.sha;
                if (String(state.editingId) === String(id)) resetForm();
                await load(true);
                toast(res.message || "Item galeri berhasil dihapus.", "success");
            } catch (err) {
                if (handleUnauthorized(err)) return;
                if (err.status === 409) {
                    showAlert(alertBox, err.message || "Data galeri telah diubah admin lain. Data terbaru telah dimuat ulang.");
                    await load(true);
                    return;
                }
                showAlert(alertBox, err.message || "Gagal menghapus item galeri.");
            }
        }

        form.addEventListener("submit", save);
        cancelBtn.addEventListener("click", function () { hideAlert(alertBox); resetForm(); });
        imageBtn.addEventListener("click", function () { imageInput.click(); });
        imageInput.addEventListener("change", function () {
            var file = imageInput.files && imageInput.files[0];
            imageInput.value = "";
            if (file) handleImage(file);
        });
        list.addEventListener("click", function (e) {
            var btn = e.target.closest ? e.target.closest("[data-gallery-action]") : null;
            if (!btn) return;
            var action = btn.getAttribute("data-gallery-action");
            var id = btn.getAttribute("data-id");
            if (action === "edit") openEdit(id);
            else if (action === "delete") remove(id);
        });
        search.addEventListener("input", function () { state.q = search.value; render(); });
        if (refresh) refresh.addEventListener("click", function () { load(false); toast("Memuat ulang galeri...", ""); });

        resetForm();
        load(false);
    }

    /* ================= PENGATURAN ================= */
    function initSettings() {
        var form = $("settingsForm");
        if (!form) return;
        var alertBox = $("settingsAlert");
        var saveBtn = $("settingsSaveBtn");
        var shaHint = $("settingsShaHint");
        var refresh = $("settingsRefreshBtn");
        var state = { sha: null, busy: false };
        var fields = {
            siteName: $("sSiteName"), siteNameFull: $("sSiteNameFull"), tagline: $("sTagline"), footerName: $("sFooterName"),
            description: $("sDescription"), keywords: $("sKeywords"),
            address: $("sAddress"), streetAddress: $("sStreetAddress"), locality: $("sLocality"), region: $("sRegion"), postalCode: $("sPostalCode"),
            phone: $("sPhone"), phoneIntl: $("sPhoneIntl"), whatsapp: $("sWhatsapp"), email: $("sEmail"),
            facebook: $("sFacebook"), instagram: $("sInstagram"), youtube: $("sYoutube"),
            seoTitle: $("sSeoTitle"), seoDescription: $("sSeoDescription"), seoOgImage: $("sSeoOgImage"),
            googleSiteVerification: $("sGoogleVerification"), gaMeasurementId: $("sGaId")
        };

        function fill(s) {
            fields.siteName.value = s.siteName || "";
            fields.siteNameFull.value = s.siteNameFull || "";
            fields.tagline.value = s.tagline || "";
            fields.footerName.value = s.footerName || "";
            fields.description.value = s.description || "";
            fields.keywords.value = s.keywords || "";
            fields.address.value = s.address || "";
            fields.streetAddress.value = s.streetAddress || "";
            fields.locality.value = s.locality || "";
            fields.region.value = s.region || "";
            fields.postalCode.value = s.postalCode || "";
            fields.phone.value = s.phone || "";
            fields.phoneIntl.value = s.phoneIntl || "";
            fields.whatsapp.value = s.whatsapp || "";
            fields.email.value = s.email || "";
            fields.facebook.value = (s.social && s.social.facebook) || "";
            fields.instagram.value = (s.social && s.social.instagram) || "";
            fields.youtube.value = (s.social && s.social.youtube) || "";
            fields.seoTitle.value = (s.seo && s.seo.title) || "";
            fields.seoDescription.value = (s.seo && s.seo.description) || "";
            fields.seoOgImage.value = (s.seo && s.seo.ogImage) || "";
            fields.googleSiteVerification.value = s.googleSiteVerification || "";
            fields.gaMeasurementId.value = s.gaMeasurementId || "";
        }

        function collect() {
            return {
                siteName: fields.siteName.value.trim(), siteNameFull: fields.siteNameFull.value.trim(),
                tagline: fields.tagline.value.trim(), footerName: fields.footerName.value.trim(),
                description: fields.description.value.trim(), keywords: fields.keywords.value.trim(),
                address: fields.address.value.trim(), streetAddress: fields.streetAddress.value.trim(),
                locality: fields.locality.value.trim(), region: fields.region.value.trim(), postalCode: fields.postalCode.value.trim(),
                phone: fields.phone.value.trim(), phoneIntl: fields.phoneIntl.value.trim(), whatsapp: fields.whatsapp.value.trim(), email: fields.email.value.trim(),
                social: { facebook: fields.facebook.value.trim(), instagram: fields.instagram.value.trim(), youtube: fields.youtube.value.trim() },
                seo: { title: fields.seoTitle.value.trim(), description: fields.seoDescription.value.trim(), ogImage: fields.seoOgImage.value.trim() },
                googleSiteVerification: fields.googleSiteVerification.value.trim(),
                gaMeasurementId: fields.gaMeasurementId.value.trim().toUpperCase()
            };
        }

        function updateShaHint() {
            shaHint.textContent = state.sha ? "Versi data: " + String(state.sha).slice(0, 10) + "…" : "";
        }

        async function load() {
            hideAlert(alertBox);
            try {
                var data = await api("/api/settings");
                state.sha = data.sha || null;
                fill(data.settings || {});
                updateShaHint();
            } catch (err) {
                if (handleUnauthorized(err)) return;
                showAlert(alertBox, err.message || "Gagal memuat pengaturan.");
            }
        }

        form.addEventListener("submit", async function (event) {
            event.preventDefault();
            if (state.busy) return;
            hideAlert(alertBox);
            var data = collect();
            if (!data.siteName || !data.siteNameFull) { showAlert(alertBox, "Nama singkat dan nama lengkap madrasah wajib diisi."); return; }
            if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) { showAlert(alertBox, "Format email tidak valid."); return; }
            if (data.gaMeasurementId && !/^G-[A-Z0-9]{4,}$/.test(data.gaMeasurementId)) { showAlert(alertBox, "Format Google Analytics 4 harus G-XXXXXXXXXX."); return; }
            state.busy = true;
            saveBtn.disabled = true;
            saveBtn.classList.add("is-loading");
            try {
                var res = await api("/api/settings", { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ settings: data, sha: state.sha }) });
                state.sha = res.sha || state.sha;
                fill(res.settings || data);
                updateShaHint();
                toast(res.message || "Pengaturan berhasil disimpan.", "success");
            } catch (err) {
                if (handleUnauthorized(err)) return;
                if (err.status === 409) {
                    showAlert(alertBox, err.message || "Pengaturan telah diubah admin lain. Data terbaru dimuat ulang, silakan simpan kembali.");
                    await load();
                } else {
                    showAlert(alertBox, err.message || "Gagal menyimpan pengaturan.");
                }
            } finally {
                state.busy = false;
                saveBtn.disabled = false;
                saveBtn.classList.remove("is-loading");
            }
        });

        if (refresh) refresh.addEventListener("click", load);
        load();
    }

    /* ================= BOOT ================= */
    if (page === "login") {
        initLogin();
    } else {
        wireLogout();
        if (page === "dashboard") initDashboard();
        else if (page === "articles") initArticles();
        else if (page === "editor") initEditor();
        else if (page === "gallery") initGallery();
        else if (page === "settings") initSettings();
    }
})();
