/* ==========================================================================
   MTs Hidayatul Muta'allimin — Modul publik CMS Berita
   Mengambil artikel terbit dari /api/articles (sumber: data/artikel.json)
   dengan fallback ke data lama window.DATA_ARTIKEL (js/data-artikel.js).
   ========================================================================== */
(function () {
    "use strict";

    var BULAN = [
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];

    function escapeHtml(value) {
        return String(value === undefined || value === null ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function formatTanggal(iso) {
        var value = String(iso || "");
        var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
        if (!match) return value;
        var year = parseInt(match[1], 10);
        var month = parseInt(match[2], 10);
        var day = parseInt(match[3], 10);
        if (!BULAN[month - 1]) return value;
        return day + " " + BULAN[month - 1] + " " + year;
    }

    function normalize(item) {
        var src = item || {};
        var slug = String(src.slug || "").trim().replace(/^[/\\]+/, "").replace(/\.html?$/i, "");
        return {
            id: src.id,
            slug: slug,
            judul: String(src.judul || ""),
            tanggal: String(src.tanggal || ""),
            tanggalTampil: src.tanggalTampil || formatTanggal(src.tanggal),
            kategori: String(src.kategori || ""),
            penulis: String(src.penulis || ""),
            gambar: String(src.gambar || src.foto || ""),
            ringkasan: String(src.ringkasan || ""),
            konten: String(src.konten || ""),
            status: String(src.status || "published").toLowerCase()
        };
    }

    function sortByDate(articles) {
        return articles.slice().sort(function (a, b) {
            var dateA = new Date(a.tanggal || 0).getTime() || 0;
            var dateB = new Date(b.tanggal || 0).getTime() || 0;
            if (dateB !== dateA) return dateB - dateA;
            var upA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
            var upB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
            if (upB !== upA) return upB - upA;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
        });
    }

    function detailUrl(slug) {
        // URL detail baru (SSR): /artikel/:slug
        return "/artikel/" + encodeURIComponent(slug);
    }

    function legacyPublished() {
        if (!Array.isArray(window.DATA_ARTIKEL)) return [];
        return sortByDate(window.DATA_ARTIKEL
            .filter(function (item) {
                return String(item && item.status ? item.status : "published").toLowerCase() === "published";
            })
            .map(normalize));
    }

    function fetchPublished() {
        return fetch("/api/articles", {
            headers: { "Accept": "application/json" },
            cache: "no-store"
        }).then(function (response) {
            if (!response.ok) throw new Error("HTTP " + response.status);
            return response.json();
        }).then(function (data) {
            var list = Array.isArray(data.articles) ? data.articles : [];
            return sortByDate(list.map(normalize).filter(function (item) {
                return item.status === "published";
            }));
        }).catch(function () {
            return legacyPublished();
        });
    }

    /**
     * Fallback detail saat API belum/tidak tersedia (mis. Environment Variables
     * GitHub belum diatur): pakai metadata artikel lama lalu ambil isi dari
     * halaman statis lama (/artikelN.html) agar URL /artikel?slug=... tetap hidup.
     */
    function legacyDetail(slug) {
        var key = String(slug || "").trim().toLowerCase();
        var legacy = legacyPublished().filter(function (item) {
            return item.slug.toLowerCase() === key;
        })[0];
        if (!legacy) return Promise.resolve(null);

        return fetch("/" + legacy.slug + ".html", { cache: "no-store" }).then(function (response) {
            if (!response.ok) throw new Error("HTTP " + response.status);
            return response.text();
        }).then(function (html) {
            var doc = new DOMParser().parseFromString(html, "text/html");
            var prose = doc.querySelector(".article-prose");
            if (prose) legacy.konten = prose.innerHTML;
            return legacy;
        }).catch(function () {
            return null;
        });
    }

    function fetchDetail(slug) {
        return fetch("/api/articles?slug=" + encodeURIComponent(slug), {
            headers: { "Accept": "application/json" },
            cache: "no-store"
        }).then(function (response) {
            if (response.status === 404) return null;
            if (!response.ok) throw new Error("HTTP " + response.status);
            return response.json();
        }).then(function (data) {
            if (!data || !data.article) return null;
            return normalize(data.article);
        }).catch(function () {
            return legacyDetail(slug);
        });
    }

    function buildCardHtml(item, isFeatured) {
        var cardClass = isFeatured ? "post-card post-card--featured" : "post-card";
        return (
            '<article class="' + cardClass + '">' +
            '  <a class="post-link" href="' + escapeHtml(detailUrl(item.slug)) + '">' +
            '    <div class="post-media">' +
            '      <span class="post-tag">' + escapeHtml(item.kategori) + '</span>' +
            '      <img src="' + escapeHtml(item.gambar) + '" alt="' + escapeHtml(item.judul) + '" loading="lazy">' +
            '    </div>' +
            '    <div class="post-body">' +
            '      <div class="post-meta">' +
            '        <i class="fas fa-user" aria-hidden="true"></i>' +
            '        <span>' + escapeHtml(item.penulis) + '</span>' +
            '        <span aria-hidden="true">&middot;</span>' +
            '        <i class="fas fa-calendar-alt" aria-hidden="true"></i>' +
            '        <time datetime="' + escapeHtml(item.tanggal) + '">' + escapeHtml(item.tanggalTampil) + '</time>' +
            '      </div>' +
            '      <h3>' + escapeHtml(item.judul) + '</h3>' +
            '      <p class="post-summary">' + escapeHtml(item.ringkasan) + '</p>' +
            '      <span class="read-more">Baca selengkapnya <i class="fas fa-arrow-right" aria-hidden="true"></i></span>' +
            '    </div>' +
            '  </a>' +
            '</article>'
        );
    }

    window.ArtikelCMS = {
        escapeHtml: escapeHtml,
        formatTanggal: formatTanggal,
        normalize: normalize,
        sortByDate: sortByDate,
        detailUrl: detailUrl,
        fetchPublished: fetchPublished,
        fetchDetail: fetchDetail,
        buildCardHtml: buildCardHtml
    };
})();
