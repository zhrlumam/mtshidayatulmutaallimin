(function () {
    "use strict";
    var data = window.DATA_INFORMASI;
    if (!data) return;

    function renderList(containerId, items, type) {
        var el = document.getElementById(containerId);
        if (!el || !Array.isArray(items)) return;
        el.textContent = "";

        items.forEach(function (item, idx) {
            var card = document.createElement("div");
            card.className = "sidebar-card reveal";
            setTimeout(function () {
                card.classList.add("is-visible");
            }, idx * 60);

            var h3 = document.createElement("h3");
            h3.textContent = item.judul;

            var meta = document.createElement("p");
            meta.style.fontSize = "0.85rem";
            meta.style.opacity = "0.8";
            if (type === "agenda") {
                meta.textContent = item.tanggal + " · " + item.waktu + " · " + item.lokasi + " (" + item.status + ")";
            } else if (type === "pengumuman") {
                meta.textContent = item.tanggal;
            } else {
                meta.textContent = item.kategori;
            }

            var desc = document.createElement("p");
            desc.textContent = item.deskripsi;

            card.appendChild(h3);
            card.appendChild(meta);
            card.appendChild(desc);

            if (type === "unduhan" && item.file) {
                var dl = document.createElement("a");
                dl.className = "btn btn-outline-dark btn-sm";
                dl.href = item.file;
                dl.setAttribute("download", "");
                dl.textContent = "Unduh Dokumen";
                card.appendChild(dl);
            } else if (item.tautan) {
                var link = document.createElement("a");
                link.className = "read-more";
                link.href = item.tautan;
                link.textContent = "Selengkapnya";
                card.appendChild(link);
            }

            el.appendChild(card);
        });
    }

    var searchEl = document.getElementById("informasiSearch");
    var filterEl = document.getElementById("informasiFilter");
    var activeTab = "all";
    var searchQuery = "";

    function applyFilter() {
        var q = searchQuery.trim().toLowerCase();
        var sections = {
            pengumuman: document.getElementById("pengumuman"),
            agenda: document.getElementById("agenda"),
            unduhan: document.getElementById("unduhan")
        };

        Object.keys(sections).forEach(function (key) {
            var sec = sections[key];
            if (!sec) return;
            sec.hidden = activeTab !== "all" && activeTab !== key;
        });

        renderList("pengumumanList", (data.pengumuman || []).filter(function (i) {
            return !q || [i.judul, i.deskripsi, i.tanggal].join(" ").toLowerCase().indexOf(q) !== -1;
        }), "pengumuman");
        renderList("agendaList", (data.agenda || []).filter(function (i) {
            return !q || [i.judul, i.deskripsi, i.lokasi, i.tanggal].join(" ").toLowerCase().indexOf(q) !== -1;
        }), "agenda");
        renderList("unduhanList", (data.unduhan || []).filter(function (i) {
            return !q || [i.judul, i.deskripsi].join(" ").toLowerCase().indexOf(q) !== -1;
        }), "unduhan");
    }

    if (filterEl) {
        filterEl.addEventListener("click", function (e) {
            var btn = e.target.closest(".filter-chip");
            if (!btn) return;
            activeTab = btn.getAttribute("data-tab") || "all";
            filterEl.querySelectorAll(".filter-chip").forEach(function (c) {
                c.classList.toggle("is-active", c === btn);
            });
            applyFilter();
        });
    }

    if (searchEl) {
        searchEl.addEventListener("input", function () {
            searchQuery = searchEl.value;
            applyFilter();
        });
    }

    applyFilter();
})();
