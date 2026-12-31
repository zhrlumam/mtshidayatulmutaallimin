/**
 * Halaman Artikel — daftar berita (CMS) + detail dinamis via ?slug=
 * Data berasal dari /api/articles (data/artikel.json di GitHub).
 */
(function () {
    "use strict";

    var CMS = window.ArtikelCMS;
    if (!CMS) return;

    var escapeHtml = CMS.escapeHtml;

    /* ---------- Mode DETAIL: artikel.html?slug=... ---------- */
    var params = new URLSearchParams(window.location.search);
    var detailSlug = (params.get("slug") || "").trim();

    if (detailSlug) {
        // Kompatibilitas URL lama /artikel?slug=... -> /artikel/:slug (SSR).
        window.location.replace("/artikel/" + encodeURIComponent(detailSlug));
        return;
    }

    /* ---------- Mode DAFTAR ---------- */
    var layoutEl = document.getElementById("articlesLayout");
    var searchInput = document.getElementById("articleSearch");
    var filterBar = document.getElementById("categoryFilter");
    var statusEl = document.getElementById("searchStatus");
    var emptyEl = document.getElementById("articleEmpty");
    var loadMoreWrap = document.getElementById("loadMoreWrap");
    var loadMoreBtn = document.getElementById("loadMoreBtn");

    if (!layoutEl) return;

    var PAGE_SIZE = 6;
    var activeCategory = "Semua";
    var searchQuery = "";
    var visibleCount = PAGE_SIZE;
    var allArticles = [];

    function renderFilterChips() {
        if (!filterBar) return;
        var categories = ["Semua"];
        allArticles.forEach(function (item) {
            if (item.kategori && categories.indexOf(item.kategori) === -1) {
                categories.push(item.kategori);
            }
        });

        filterBar.innerHTML = categories.map(function (cat) {
            var isActive = cat === activeCategory;
            return (
                '<button type="button" class="filter-chip' + (isActive ? " is-active" : "") + '"' +
                ' data-category="' + escapeHtml(cat) + '"' +
                ' aria-pressed="' + (isActive ? "true" : "false") + '">' +
                escapeHtml(cat) +
                "</button>"
            );
        }).join("");
    }

    function getFilteredArticles() {
        var q = searchQuery.trim().toLowerCase();
        return allArticles.filter(function (item) {
            var matchCat = activeCategory === "Semua" || item.kategori === activeCategory;
            if (!matchCat) return false;
            if (!q) return true;
            var haystack = [
                item.judul,
                item.kategori,
                item.penulis,
                item.ringkasan,
                item.tanggalTampil
            ].join(" ").toLowerCase();
            return haystack.indexOf(q) !== -1;
        });
    }

    function render() {
        var filtered = getFilteredArticles();
        var toShow = filtered.slice(0, visibleCount);

        if (filtered.length === 0) {
            layoutEl.innerHTML = "";
            if (emptyEl) emptyEl.hidden = false;
            if (loadMoreWrap) loadMoreWrap.hidden = true;
            if (statusEl) statusEl.textContent = "Tidak ada berita yang cocok.";
            return;
        }

        if (emptyEl) emptyEl.hidden = true;

        var useFeatured = activeCategory === "Semua" && !searchQuery.trim() && toShow.length > 0;
        var html = "";

        if (useFeatured) {
            html += CMS.buildCardHtml(toShow[0], true);
            if (toShow.length > 1) {
                html += '<div class="articles-grid">';
                for (var i = 1; i < toShow.length; i++) {
                    html += CMS.buildCardHtml(toShow[i], false);
                }
                html += "</div>";
            }
        } else {
            html += '<div class="articles-grid">';
            for (var j = 0; j < toShow.length; j++) {
                html += CMS.buildCardHtml(toShow[j], false);
            }
            html += "</div>";
        }

        layoutEl.innerHTML = html;

        if (loadMoreWrap) {
            loadMoreWrap.hidden = filtered.length <= visibleCount;
        }

        if (statusEl) {
            if (searchQuery.trim() || activeCategory !== "Semua") {
                statusEl.textContent = "Menampilkan " + toShow.length + " dari " + filtered.length + " berita.";
            } else {
                statusEl.textContent = "";
            }
        }
    }

    if (filterBar) {
        filterBar.addEventListener("click", function (e) {
            var btn = e.target.closest(".filter-chip");
            if (!btn) return;
            activeCategory = btn.getAttribute("data-category") || "Semua";
            visibleCount = PAGE_SIZE;
            renderFilterChips();
            render();
        });
    }

    if (searchInput) {
        searchInput.addEventListener("input", function () {
            searchQuery = searchInput.value;
            visibleCount = PAGE_SIZE;
            render();
        });
    }

    if (loadMoreBtn) {
        loadMoreBtn.addEventListener("click", function () {
            visibleCount += PAGE_SIZE;
            render();
        });
    }

    layoutEl.innerHTML = '<p class="search-status">Memuat artikel...</p>';
    if (emptyEl) emptyEl.hidden = true;
    if (loadMoreWrap) loadMoreWrap.hidden = true;

    CMS.fetchPublished().then(function (list) {
        allArticles = list;
        renderFilterChips();
        render();
    }).catch(function () {
        allArticles = [];
        renderFilterChips();
        render();
    });

    /* ================= FUNGSI DETAIL ================= */

    function setMeta(attr, key, content) {
        var selector = 'meta[' + attr + '="' + key + '"]';
        var el = document.head.querySelector(selector);
        if (!el) {
            el = document.createElement("meta");
            el.setAttribute(attr, key);
            document.head.appendChild(el);
        }
        el.setAttribute("content", content || "");
    }

    function setJsonLd(id, data) {
        var el = document.getElementById(id);
        if (!el) {
            el = document.createElement("script");
            el.type = "application/ld+json";
            el.id = id;
            document.head.appendChild(el);
        }
        el.textContent = JSON.stringify(data);
    }

    function wireShare() {
        var shareBar = document.querySelector("[data-share-bar]");
        if (!shareBar) return;
        var shareUrl = encodeURIComponent(window.location.href);
        var shareTitle = encodeURIComponent(shareBar.getAttribute("data-share-title") || document.title);
        var wa = document.getElementById("share-wa");
        var fb = document.getElementById("share-fb");
        var ig = document.getElementById("share-ig");
        var yt = document.getElementById("share-yt");
        var li = document.getElementById("share-linkin");
        if (wa) wa.href = "https://api.whatsapp.com/send?text=" + shareTitle + "%20-%20" + shareUrl;
        if (fb) fb.href = "https://www.facebook.com/sharer/sharer.php?u=" + shareUrl;
        if (ig) ig.href = "https://www.instagram.com/?url=" + shareUrl;
        if (yt) yt.href = "https://www.youtube.com/share?url=" + shareUrl;
        if (li) li.href = "https://www.linkedin.com/sharing/share-offsite/?url=" + shareUrl;
    }

    function renderDetailNotFound(message) {
        var main = document.querySelector("main");
        if (!main) return;
        document.title = "Artikel tidak ditemukan — MTs Hidayatul Muta'allimin";
        main.innerHTML =
            '<section class="section"><div class="container">' +
            '<div class="article-card" style="max-width: 720px; margin: 0 auto; text-align: center; padding: 48px 28px;">' +
            '<span class="hero-eyebrow">Artikel</span>' +
            '<h1 class="section-title" style="margin-top: 14px;">Artikel tidak ditemukan</h1>' +
            '<p style="margin: 12px 0 24px; color: var(--muted, #6b5a64);">' + escapeHtml(message || "Artikel yang Anda cari tidak tersedia atau belum diterbitkan.") + '</p>' +
            '<a class="btn btn-primary" href="/artikel">Kembali ke Daftar Berita</a>' +
            '</div></div></section>';
    }

    function renderDetail(slug) {
        var main = document.querySelector("main");
        if (!main) return;
        main.innerHTML = '<section class="section"><div class="container"><p class="search-status">Memuat artikel...</p></div></section>';

        Promise.all([CMS.fetchDetail(slug), CMS.fetchPublished()]).then(function (results) {
            var article = results[0];
            var all = results[1] || [];

            if (!article) {
                renderDetailNotFound();
                return;
            }

            var related = all.filter(function (item) {
                return item.slug !== article.slug;
            }).slice(0, 3);

            var seoJudul = article.judul + " — Artikel MTs Hidayatul Muta'allimin";
            var articleUrl = window.location.origin + "/artikel?slug=" + encodeURIComponent(article.slug);
            var imgUrl = "";
            if (article.gambar) {
                imgUrl = /^https?:\/\//i.test(article.gambar) ? article.gambar : window.location.origin + "/" + article.gambar.replace(/^\/+/, "");
            }

            document.title = seoJudul;
            setMeta("name", "description", article.ringkasan);
            setMeta("name", "twitter:title", seoJudul);
            setMeta("name", "twitter:description", article.ringkasan);
            setMeta("property", "og:title", seoJudul);
            setMeta("property", "og:description", article.ringkasan);
            setMeta("property", "og:type", "article");
            setMeta("property", "og:url", articleUrl);
            var canonical = document.head.querySelector('link[rel="canonical"]');
            if (canonical) {
                canonical.setAttribute("href", articleUrl);
            }
            if (imgUrl) {
                setMeta("property", "og:image", imgUrl);
                setMeta("name", "twitter:image", imgUrl);
            }
            setMeta("property", "article:published_time", article.tanggal);
            setMeta("property", "article:modified_time", article.updatedAt || article.tanggal);
            setMeta("property", "article:author", article.penulis || "Admin Madrasah");
            setMeta("property", "article:section", article.kategori || "Artikel");

            // Structured Data: Article + BreadcrumbList (diambil dari data artikel).
            setJsonLd("ld-article", {
                "@context": "https://schema.org",
                "@type": "Article",
                "headline": article.judul,
                "description": article.ringkasan,
                "datePublished": article.tanggal,
                "dateModified": article.updatedAt || article.tanggal,
                "author": { "@type": "Person", "name": article.penulis || "Admin Madrasah" },
                "publisher": {
                    "@type": "EducationalOrganization",
                    "name": "MTs Hidayatul Muta'allimin",
                    "logo": { "@type": "ImageObject", "url": window.location.origin + "/images/logo.png" }
                },
                "mainEntityOfPage": articleUrl,
                "image": imgUrl ? [imgUrl] : [window.location.origin + "/images/logo.png"],
                "articleSection": article.kategori || "Artikel",
                "inLanguage": "id"
            });
            setJsonLd("ld-breadcrumb", {
                "@context": "https://schema.org",
                "@type": "BreadcrumbList",
                "itemListElement": [
                    { "@type": "ListItem", "position": 1, "name": "Beranda", "item": window.location.origin + "/" },
                    { "@type": "ListItem", "position": 2, "name": "Artikel", "item": window.location.origin + "/artikel" },
                    { "@type": "ListItem", "position": 3, "name": article.judul, "item": articleUrl }
                ]
            });

            var relatedHtml = "";
            if (related.length) {
                relatedHtml =
                    '<div class="sidebar-card">' +
                    '<h3>Artikel Lainnya</h3>' +
                    '<div class="related-list">' +
                    related.map(function (item) {
                        return (
                            '<a class="related-item" href="' + escapeHtml(CMS.detailUrl(item.slug)) + '">' +
                            '<img src="' + escapeHtml(item.gambar) + '" alt="' + escapeHtml(item.judul) + '" loading="lazy">' +
                            '<span>' + escapeHtml(item.judul) + '</span>' +
                            '</a>'
                        );
                    }).join("") +
                    '</div></div>';
            }

            main.innerHTML =
                '<section class="page-hero" aria-label="Detail artikel">' +
                '  <div class="container">' +
                '    <nav class="breadcrumb" aria-label="Breadcrumb">' +
                '      <a href="/">Home</a><span aria-hidden="true">/</span>' +
                '      <a href="/artikel">Artikel</a><span aria-hidden="true">/</span>' +
                '      <span aria-current="page">' + escapeHtml(article.judul) + '</span>' +
                '    </nav>' +
                '    <div class="page-hero-panel">' +
                '      <div class="page-hero-copy">' +
                '        <span class="hero-eyebrow">' + escapeHtml(article.kategori) + '</span>' +
                '        <h1 class="page-hero-title">' + escapeHtml(article.judul) + '</h1>' +
                '        <p class="page-hero-lead">Ditulis oleh ' + escapeHtml(article.penulis) + ' · ' + escapeHtml(article.tanggalTampil) + '</p>' +
                '      </div>' +
                '      <div class="page-hero-art" aria-hidden="true">' +
                '        <span class="clay-tile clay-tile--pink"><i class="fas fa-newspaper"></i></span>' +
                '        <span class="clay-tile clay-tile--lavender"><i class="fas fa-calendar-alt"></i></span>' +
                '        <span class="clay-tile clay-tile--peach"><i class="fas fa-tag"></i></span>' +
                '      </div>' +
                '    </div>' +
                '  </div>' +
                '</section>' +
                '<section class="section">' +
                '  <div class="container"><div class="article-layout">' +
                '    <article class="article-card">' +
                (article.gambar
                    ? '      <figure class="article-hero-media"><img src="' + escapeHtml(article.gambar) + '" alt="' + escapeHtml(article.judul) + '"></figure>'
                    : '') +
                '      <div class="article-meta-bar">' +
                '        <span class="article-meta-item"><i class="fas fa-user" aria-hidden="true"></i> <span>' + escapeHtml(article.penulis) + '</span></span>' +
                '        <span class="article-meta-item"><i class="fas fa-tag" aria-hidden="true"></i> <span>' + escapeHtml(article.kategori) + '</span></span>' +
                '        <span class="article-meta-item"><i class="fas fa-calendar" aria-hidden="true"></i> <time datetime="' + escapeHtml(article.tanggal) + '">' + escapeHtml(article.tanggalTampil) + '</time></span>' +
                '      </div>' +
                '      <div class="article-prose">' + article.konten + '</div>' +
                '      <div class="article-nav">' +
                '        <a class="btn btn-outline-dark" href="/artikel"><i class="fas fa-arrow-left" aria-hidden="true"></i> Kembali ke Daftar Berita</a>' +
                '      </div>' +
                '    </article>' +
                '    <aside class="article-sidebar" aria-label="Informasi artikel">' +
                '      <div class="sidebar-card">' +
                '        <h3>Bagikan Artikel</h3>' +
                '        <div class="share-list" data-share-bar data-share-title="' + escapeHtml(article.judul) + '">' +
                '          <a id="share-wa" class="share-btn" href="#" target="_blank" rel="noopener" aria-label="Bagikan ke WhatsApp"><i class="fab fa-whatsapp" aria-hidden="true"></i></a>' +
                '          <a id="share-fb" class="share-btn" href="#" target="_blank" rel="noopener" aria-label="Bagikan ke Facebook"><i class="fab fa-facebook-f" aria-hidden="true"></i></a>' +
                '          <a id="share-ig" class="share-btn" href="#" target="_blank" rel="noopener" aria-label="Bagikan ke Instagram"><i class="fab fa-instagram" aria-hidden="true"></i></a>' +
                '          <a id="share-yt" class="share-btn" href="#" target="_blank" rel="noopener" aria-label="Bagikan ke YouTube"><i class="fab fa-youtube" aria-hidden="true"></i></a>' +
                '          <a id="share-linkin" class="share-btn" href="#" target="_blank" rel="noopener" aria-label="Bagikan ke LinkedIn"><i class="fab fa-linkedin-in" aria-hidden="true"></i></a>' +
                '        </div>' +
                '      </div>' +
                relatedHtml +
                '    </aside>' +
                '  </div></div>' +
                '</section>';

            wireShare();
        }).catch(function () {
            renderDetailNotFound("Gagal memuat artikel. Periksa koneksi internet Anda lalu coba lagi.");
        });
    }
})();
