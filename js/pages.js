/* ==========================================================================
   MTs Hidayatul Muta'allimin — Halaman Galeri, Artikel, Ekstrakurikuler, Kontak
   Vanilla JS (no dependencies): galeri filter, lightbox, form kontak → WhatsApp.
   ========================================================================== */
(function () {
    "use strict";

    /* ---------- Galeri: filter kategori ---------- */
    var galleryFilters = document.querySelector(".gallery-filters");
    var galleryGrid = document.querySelector(".gallery-grid");
    var galleryStatus = document.getElementById("galleryStatus");

    function getGalleryItems() {
        return Array.prototype.slice.call(document.querySelectorAll(".gallery-item"));
    }

    function applyGalleryFilter() {
        var active = document.querySelector(".gallery-chip[aria-pressed='true']");
        var filter = active ? active.getAttribute("data-filter") : "all";

        var visible = 0;
        getGalleryItems().forEach(function (item) {
            var match = filter === "all" || item.getAttribute("data-cat") === filter;
            item.hidden = !match;
            if (match) visible++;
        });

        if (galleryStatus) {
            galleryStatus.textContent = "Menampilkan " + visible + " foto.";
        }
    }

    if (galleryFilters) {
        galleryFilters.addEventListener("click", function (event) {
            var chip = event.target.closest ? event.target.closest(".gallery-chip") : null;
            if (!chip) return;
            Array.prototype.forEach.call(galleryFilters.querySelectorAll(".gallery-chip"), function (c) {
                c.setAttribute("aria-pressed", "false");
            });
            chip.setAttribute("aria-pressed", "true");
            applyGalleryFilter();
        });
        applyGalleryFilter();
    }

    /* ---------- Lightbox galeri ---------- */
    var lightbox = document.getElementById("lightbox");
    var lbCat = document.getElementById("lbCat");
    var lbTitle = document.getElementById("lbTitle");
    var lbCount = document.getElementById("lbCount");
    var lbButtons = [];
    var lbList = [];

    function refreshLightboxList() {
        lbButtons = Array.prototype.slice.call(document.querySelectorAll(".gallery-btn"));
        lbList = lbButtons.map(function (btn) {
            var img = btn.querySelector("img");
            return {
                src: btn.getAttribute("data-src"),
                alt: img ? img.getAttribute("alt") : "",
                cat: btn.getAttribute("data-cat"),
                title: btn.getAttribute("data-title")
            };
        });
    }
    var lbCloseBtn = lightbox ? lightbox.querySelector(".lb-close") : null;
    var lbPrevBtn = lightbox ? lightbox.querySelector(".lb-prev") : null;
    var lbNextBtn = lightbox ? lightbox.querySelector(".lb-next") : null;
    var lbBackdrop = lightbox ? lightbox.querySelector(".lightbox-backdrop") : null;
    var lbFigure = lightbox ? lightbox.querySelector(".lb-figure") : null;
    var lastFocused = null;
    var lbOpenIndex = null;

    function closeLightbox() {
        if (!lightbox) return;
        lightbox.hidden = true;
        document.body.classList.remove("lb-open");
        if (lastFocused && document.contains(lastFocused)) {
            lastFocused.focus();
        }
    }

    function showLightbox(index) {
        if (!lightbox || !lbList.length) return;
        lbOpenIndex = (index + lbList.length) % lbList.length;
        var item = lbList[lbOpenIndex];
        if (lbFigure) {
            var img = lbFigure.querySelector("img");
            if (!img) {
                img = document.createElement("img");
                img.id = "lbImage";
                img.alt = "";
                lbFigure.insertBefore(img, lbFigure.querySelector("figcaption"));
            }
            img.src = item.src;
            img.alt = item.alt;
        }
        if (lbCat) lbCat.textContent = item.cat;
        if (lbTitle) lbTitle.textContent = item.title;
        if (lbCount) lbCount.textContent = (lbOpenIndex + 1) + " / " + lbList.length;
        lightbox.hidden = false;
    }

    function openLightbox(index) {
        if (!lightbox || !lbList.length) return;
        lastFocused = document.activeElement;
        showLightbox(index);
        document.body.classList.add("lb-open");
        if (lbCloseBtn) lbCloseBtn.focus();
    }

    function stepLightbox(delta) {
        if (!lbList.length || lbOpenIndex === null) return;
        showLightbox(lbOpenIndex + delta);
    }

    function bindLightbox() {
        if (!lightbox) return;

        refreshLightboxList();

        // Delegasi agar foto galeri dinamis (CMS) yang ditambahkan belakangan ikut bisa dibuka.
        document.addEventListener("click", function (event) {
            var btn = event.target.closest ? event.target.closest(".gallery-btn") : null;
            if (!btn) return;
            refreshLightboxList();
            var index = lbButtons.indexOf(btn);
            if (index !== -1) openLightbox(index);
        });

        if (lbCloseBtn) lbCloseBtn.addEventListener("click", closeLightbox);
        if (lbPrevBtn) lbPrevBtn.addEventListener("click", function () { stepLightbox(-1); });
        if (lbNextBtn) lbNextBtn.addEventListener("click", function () { stepLightbox(1); });
        if (lbBackdrop) lbBackdrop.addEventListener("click", closeLightbox);

        document.addEventListener("keydown", function (event) {
            if (!lightbox || lightbox.hidden) return;
            if (event.key === "Escape") {
                event.preventDefault();
                closeLightbox();
            } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                stepLightbox(-1);
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                stepLightbox(1);
            }
        });

        if (lbFigure) {
            var touchStartX = 0;
            var touchStartY = 0;
            lbFigure.addEventListener("touchstart", function (event) {
                touchStartX = event.changedTouches[0].clientX;
                touchStartY = event.changedTouches[0].clientY;
            });
            lbFigure.addEventListener("touchend", function (event) {
                var dx = event.changedTouches[0].clientX - touchStartX;
                var dy = event.changedTouches[0].clientY - touchStartY;
                if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                    stepLightbox(dx < 0 ? 1 : -1);
                }
            });
        }
    }

    bindLightbox();

    /* ---------- Galeri dinamis dari CMS (/api/gallery) ---------- */
    function gallerySlug(value) {
        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/['\u2018\u2019]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .replace(/-{2,}/g, "-")
            .slice(0, 60);
    }

    function ensureGalleryChip(label, key) {
        if (!galleryFilters) return;
        if (galleryFilters.querySelector('.gallery-chip[data-filter="' + key + '"]')) return;
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "gallery-chip";
        chip.setAttribute("data-filter", key);
        chip.setAttribute("aria-pressed", "false");
        chip.textContent = label;
        galleryFilters.appendChild(chip);
    }

    function addDynamicGalleryItems(items) {
        if (!galleryGrid || !Array.isArray(items) || !items.length) return;

        items.forEach(function (item) {
            if (!item || !item.gambar) return;
            var title = String(item.judul || "Galeri Madrasah");
            var desc = String(item.deskripsi || "");
            var categoryLabel = String(item.kategori || "").trim() || "Lainnya";
            var key = gallerySlug(categoryLabel) || "lainnya";

            ensureGalleryChip(categoryLabel, key);

            var figure = document.createElement("figure");
            figure.className = "gallery-item";
            figure.setAttribute("data-cat", key);

            var button = document.createElement("button");
            button.type = "button";
            button.className = "gallery-btn";
            button.setAttribute("data-src", item.gambar);
            button.setAttribute("data-cat", key);
            button.setAttribute("data-title", title);
            button.setAttribute("aria-label", "Perbesar foto " + title);

            var img = document.createElement("img");
            img.loading = "lazy";
            img.decoding = "async";
            img.src = item.gambar;
            img.alt = desc
                ? title + " — " + desc.slice(0, 140) + " | MTs Hidayatul Muta'allimin"
                : "Foto kegiatan " + title + " MTs Hidayatul Muta'allimin";

            var overlay = document.createElement("span");
            overlay.className = "gallery-overlay";
            overlay.innerHTML = '<i class="fas fa-arrows-alt" aria-hidden="true"></i><span class="gallery-overlay-text">Perbesar</span>';

            button.appendChild(img);
            button.appendChild(overlay);
            figure.appendChild(button);
            galleryGrid.appendChild(figure);
        });

        refreshLightboxList();
        applyGalleryFilter();
    }

    // Halaman /galeri versi EJS sudah merender item galeri dinamis di server
    // (data-ssr-gallery). Fetch hanya dipakai pada halaman statis lama.
    if (galleryGrid && !galleryGrid.hasAttribute("data-ssr-gallery")) {
        fetch("/api/gallery", {
            headers: { "Accept": "application/json" },
            cache: "no-store"
        }).then(function (response) {
            if (!response.ok) throw new Error("HTTP " + response.status);
            return response.json();
        }).then(function (data) {
            addDynamicGalleryItems(data && Array.isArray(data.items) ? data.items : []);
        }).catch(function () {
            // Gagal memuat galeri CMS: galeri statis tetap tampil seperti biasa.
        });
    }

    /* ---------- Form kontak → WhatsApp ---------- */
    var contactForm = document.getElementById("contactForm");
    var formStatus = document.getElementById("formStatus");
    var WA_NUMBER = "6285172222263";

    function setFormStatus(text) {
        if (!formStatus) return;
        formStatus.textContent = text;
        formStatus.hidden = !text;
    }

    if (contactForm) {
        contactForm.addEventListener("submit", function (event) {
            event.preventDefault();
            var name = contactForm.elements["nama"].value.trim();
            var email = contactForm.elements["email"].value.trim();
            var phone = contactForm.elements["telepon"].value.trim();
            var message = contactForm.elements["pesan"].value.trim();

            if (!name) {
                setFormStatus("Silakan isi nama.");
                return;
            }
            if (!message) {
                setFormStatus("Silakan isi pesan.");
                return;
            }
            if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                setFormStatus("Format email tidak valid.");
                return;
            }

            var text = "Halo MTs Hidayatul Muta'allimin Bugoharjo,\n\n";
            text += "Nama: " + name + "\n";
            if (email) text += "Email: " + email + "\n";
            if (phone) text += "No. Telepon: " + phone + "\n";
            text += "\nPesan:\n" + message + "\n\nSaya mengirim pesan melalui form kontak website.";
            var url = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(text);
            window.open(url, "_blank", "noopener");
            setFormStatus("Pesan siap dikirim via WhatsApp. Tab baru dibuka untuk mengirim.");
            contactForm.reset();
        });
    }

    /* ---------- Accordion (halaman detail ekstrakurikuler) ---------- */
    var accTriggers = Array.prototype.slice.call(document.querySelectorAll(".clay-accordion-trigger"));
    accTriggers.forEach(function (trigger) {
        trigger.addEventListener("click", function () {
            var expanded = trigger.getAttribute("aria-expanded") === "true";
            var panelId = trigger.getAttribute("aria-controls");
            var panel = panelId ? document.getElementById(panelId) : null;
            trigger.setAttribute("aria-expanded", expanded ? "false" : "true");
            if (panel) panel.hidden = expanded;
        });
    });

    /* ---------- Share links (halaman detail artikel) ---------- */
    var shareBar = document.querySelector("[data-share-bar]");
    if (shareBar) {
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
})();
