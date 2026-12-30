(function () {
    "use strict";
    var list = window.DATA_PRESTASI;
    var gridEl = document.getElementById("prestasiGrid");
    var filterEl = document.getElementById("prestasiFilter");
    var searchEl = document.getElementById("prestasiSearch");
    if (!Array.isArray(list) || !gridEl) return;

    var activeCat = "Semua";
    var searchQuery = "";
    var cats = ["Semua", "Akademik", "Olahraga", "Keagamaan", "Seni dan Budaya", "Lainnya"];

    function renderFilters() {
        if (!filterEl) return;
        filterEl.textContent = "";
        cats.forEach(function (cat) {
            var btn = document.createElement("button");
            btn.type = "button";
            btn.className = "filter-chip" + (cat === activeCat ? " is-active" : "");
            btn.textContent = cat;
            btn.addEventListener("click", function () {
                activeCat = cat;
                renderFilters();
                renderCards();
            });
            filterEl.appendChild(btn);
        });
    }

    function renderCards() {
        gridEl.textContent = "";
        var q = searchQuery.trim().toLowerCase();
        var filtered = list.filter(function (item) {
            var matchCat = activeCat === "Semua" || item.kategori === activeCat;
            if (!matchCat) return false;
            if (!q) return true;
            var text = [item.judul, item.siswa, item.tingkat, item.peringkat, item.deskripsi].join(" ").toLowerCase();
            return text.indexOf(q) !== -1;
        });

        if (filtered.length === 0) {
            var empty = document.createElement("p");
            empty.textContent = "Belum ada data prestasi untuk kategori ini.";
            gridEl.appendChild(empty);
            return;
        }

        filtered.forEach(function (item, idx) {
            var article = document.createElement("article");
            article.className = "post-card reveal";
            setTimeout(function () {
                article.classList.add("is-visible");
            }, idx * 60);

            var link = document.createElement("a");
            link.className = "post-link";
            link.href = item.tautan || "#";

            var media = document.createElement("div");
            media.className = "post-media";
            var tag = document.createElement("span");
            tag.className = "post-tag";
            tag.textContent = item.kategori;
            var img = document.createElement("img");
            img.src = item.foto || "images/logo.png";
            img.alt = item.judul;
            img.loading = "lazy";
            img.onerror = function () { this.src = "images/logo.png"; };
            media.appendChild(tag);
            media.appendChild(img);

            var body = document.createElement("div");
            body.className = "post-body";
            var meta = document.createElement("div");
            meta.className = "post-meta";
            meta.textContent = item.peringkat + " · " + item.tingkat + " · " + item.tanggal;
            var h3 = document.createElement("h3");
            h3.textContent = item.judul;
            var pSiswa = document.createElement("p");
            pSiswa.className = "post-summary";
            pSiswa.textContent = item.siswa + " — " + item.deskripsi;

            body.appendChild(meta);
            body.appendChild(h3);
            body.appendChild(pSiswa);

            link.appendChild(media);
            link.appendChild(body);
            article.appendChild(link);
            gridEl.appendChild(article);
        });
    }

    if (searchEl) {
        searchEl.addEventListener("input", function () {
            searchQuery = searchEl.value;
            renderCards();
        });
    }

    renderFilters();
    renderCards();
})();
