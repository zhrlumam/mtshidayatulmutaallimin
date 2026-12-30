/* ==========================================================================
   MTs Hidayatul Muta'allimin — Halaman Galeri, Artikel, Ekstrakurikuler, Kontak
   Vanilla JS (no dependencies): galeri filter, lightbox, form kontak → WhatsApp.
   ========================================================================== */
(function () {
    "use strict";

    /* ---------- Galeri: filter kategori ---------- */
    var chips = Array.prototype.slice.call(document.querySelectorAll(".gallery-chip"));
    var galleryItems = Array.prototype.slice.call(document.querySelectorAll(".gallery-item"));
    var galleryStatus = document.getElementById("galleryStatus");

    function applyGalleryFilter() {
        var active = document.querySelector(".gallery-chip[aria-pressed='true']");
        var filter = active ? active.getAttribute("data-filter") : "all";

        var visible = 0;
        galleryItems.forEach(function (item) {
            var match = filter === "all" || item.getAttribute("data-cat") === filter;
            item.hidden = !match;
            if (match) visible++;
        });

        if (galleryStatus) {
            galleryStatus.textContent = "Menampilkan " + visible + " foto.";
        }
    }

    if (chips.length) {
        chips.forEach(function (chip) {
            chip.addEventListener("click", function () {
                chips.forEach(function (c) {
                    c.setAttribute("aria-pressed", "false");
                });
                chip.setAttribute("aria-pressed", "true");
                applyGalleryFilter();
            });
        });
        applyGalleryFilter();
    }

    /* ---------- Lightbox galeri ---------- */
    var lightbox = document.getElementById("lightbox");
    var lbCat = document.getElementById("lbCat");
    var lbTitle = document.getElementById("lbTitle");
    var lbCount = document.getElementById("lbCount");
    var lbButtons = Array.prototype.slice.call(document.querySelectorAll(".gallery-btn"));
    var lbList = lbButtons.map(function (btn) {
        var img = btn.querySelector("img");
        return {
            src: btn.getAttribute("data-src"),
            alt: img ? img.getAttribute("alt") : "",
            cat: btn.getAttribute("data-cat"),
            title: btn.getAttribute("data-title")
        };
    });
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

        lbButtons.forEach(function (btn, i) {
            btn.addEventListener("click", function () {
                openLightbox(i);
            });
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
