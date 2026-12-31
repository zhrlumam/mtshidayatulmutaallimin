/**
 * Halaman Informasi — daftar Berita & Artikel Terbaru dari CMS (hanya published).
 * Artikel terbaru tampil paling atas, dengan tombol "Muat Lebih Banyak".
 */
(function () {
    "use strict";

    var CMS = window.ArtikelCMS;
    if (!CMS) return;

    var grid = document.getElementById("informasiBeritaGrid");
    if (!grid) return;

    var moreWrap = document.getElementById("informasiBeritaMoreWrap");
    var moreBtn = document.getElementById("informasiBeritaMore");
    var statusEl = document.getElementById("informasiBeritaStatus");
    var emptyEl = document.getElementById("informasiBeritaEmpty");

    var PAGE_SIZE = 6;
    var allArticles = [];
    var visibleCount = PAGE_SIZE;

    function render() {
        if (!allArticles.length) {
            grid.innerHTML = "";
            grid.hidden = true;
            if (emptyEl) emptyEl.hidden = false;
            if (moreWrap) moreWrap.hidden = true;
            if (statusEl) statusEl.textContent = "";
            return;
        }

        if (emptyEl) emptyEl.hidden = true;
        grid.hidden = false;

        var toShow = allArticles.slice(0, visibleCount);
        grid.innerHTML = toShow.map(function (item) {
            return CMS.buildCardHtml(item, false);
        }).join("");

        if (moreWrap) {
            moreWrap.hidden = allArticles.length <= visibleCount;
        }
        if (statusEl) {
            statusEl.textContent = "Menampilkan " + toShow.length + " dari " + allArticles.length + " berita.";
        }
    }

    if (moreBtn) {
        moreBtn.addEventListener("click", function () {
            visibleCount += PAGE_SIZE;
            render();
        });
    }

    CMS.fetchPublished().then(function (list) {
        allArticles = list;
        render();
    }).catch(function () {
        allArticles = [];
        render();
    });
})();
