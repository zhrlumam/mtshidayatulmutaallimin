/**
 * Renderer & Interaksi Pusat Berita — MTs Hidayatul Muta'allimin
 * Membaca data dari window.DATA_ARTIKEL (js/data-artikel.js).
 */
(function () {
    "use strict";

    var layoutEl = document.getElementById("articlesLayout");
    var searchInput = document.getElementById("articleSearch");
    var filterBar = document.getElementById("categoryFilter");
    var statusEl = document.getElementById("searchStatus");
    var emptyEl = document.getElementById("articleEmpty");
    var loadMoreWrap = document.getElementById("loadMoreWrap");
    var loadMoreBtn = document.getElementById("loadMoreBtn");

    if (!layoutEl || !Array.isArray(window.DATA_ARTIKEL)) return;

    var PAGE_SIZE = 6;
    var activeCategory = "Semua";
    var searchQuery = "";
    var visibleCount = PAGE_SIZE;

    // Ambil artikel berstatus published & urutkan terbaru di atas
    var allArticles = window.DATA_ARTIKEL
        .filter(function (item) {
            return (item.status || "published").toLowerCase() === "published";
        })
        .slice()
        .sort(function (a, b) {
            return new Date(b.tanggal) - new Date(a.tanggal);
        });

    function escapeHtml(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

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

    function buildCardHtml(item, isFeatured) {
        var cardClass = isFeatured ? "post-card post-card--featured" : "post-card";
        return (
            '<article class="' + cardClass + '">' +
            '  <a class="post-link" href="' + escapeHtml(item.slug) + '">' +
            '    <div class="post-media">' +
            '      <span class="post-tag">' + escapeHtml(item.kategori) + '</span>' +
            '      <img src="' + escapeHtml(item.foto) + '" alt="' + escapeHtml(item.alt || item.judul) + '" loading="lazy">' +
            '    </div>' +
            '    <div class="post-body">' +
            '      <div class="post-meta">' +
            '        <i class="fas fa-user" aria-hidden="true"></i>' +
            '        <span>' + escapeHtml(item.penulis) + '</span>' +
            '        <span aria-hidden="true">&middot;</span>' +
            '        <i class="fas fa-calendar-alt" aria-hidden="true"></i>' +
            '        <time datetime="' + escapeHtml(item.tanggal) + '">' + escapeHtml(item.tanggalTampil || item.tanggal) + '</time>' +
            '      </div>' +
            '      <h3>' + escapeHtml(item.judul) + '</h3>' +
            '      <p class="post-summary">' + escapeHtml(item.ringkasan) + '</p>' +
            '      <span class="read-more">Baca selengkapnya <i class="fas fa-arrow-right" aria-hidden="true"></i></span>' +
            '    </div>' +
            '  </a>' +
            '</article>'
        );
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
            html += buildCardHtml(toShow[0], true);
            if (toShow.length > 1) {
                html += '<div class="articles-grid">';
                for (var i = 1; i < toShow.length; i++) {
                    html += buildCardHtml(toShow[i], false);
                }
                html += "</div>";
            }
        } else {
            html += '<div class="articles-grid">';
            for (var j = 0; j < toShow.length; j++) {
                html += buildCardHtml(toShow[j], false);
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

    renderFilterChips();
    render();
})();
