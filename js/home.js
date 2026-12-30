/* ==========================================================================
   MTs Hidayatul Muta'allimin — Homepage interactions
   Vanilla JS (no dependencies): mobile nav, hero slider, article filter,
   scroll reveal, sticky header state.
   ========================================================================== */
(function () {
    "use strict";

    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------- Sticky header state ---------- */
    var header = document.getElementById("siteHeader");

    function updateHeader() {
        if (!header) return;
        header.classList.toggle("scrolled", window.scrollY > 12);
    }

    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });

    /* ---------- Mobile navigation ---------- */
    var navToggle = document.getElementById("navToggle");
    var navPanel = document.getElementById("primaryMenu");

    function closeNav() {
        if (!navToggle || !navPanel) return;
        navToggle.setAttribute("aria-expanded", "false");
        navPanel.classList.remove("is-open");
        document.body.classList.remove("nav-open");
    }

    function openNav() {
        if (!navToggle || !navPanel) return;
        navToggle.setAttribute("aria-expanded", "true");
        navPanel.classList.add("is-open");
        document.body.classList.add("nav-open");
    }

    if (navToggle && navPanel) {
        navToggle.addEventListener("click", function () {
            var isOpen = navToggle.getAttribute("aria-expanded") === "true";
            if (isOpen) {
                closeNav();
            } else {
                openNav();
            }
        });

        navPanel.addEventListener("click", function (event) {
            var target = event.target;
            if (target && target.closest && target.closest("a")) {
                closeNav();
            }
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                closeNav();
            }
        });

        document.addEventListener("click", function (event) {
            if (!navPanel.classList.contains("is-open")) return;
            var target = event.target;
            if (navPanel.contains(target) || navToggle.contains(target)) return;
            closeNav();
        });

        window.addEventListener("resize", function () {
            if (window.innerWidth > 1120) {
                closeNav();
            }
        });
    }

    /* ---------- Hero slider ---------- */
    var heroStage = document.getElementById("heroSlider");
    var slides = Array.prototype.slice.call(document.querySelectorAll(".hero-slide"));
    var dots = Array.prototype.slice.call(document.querySelectorAll(".hero-dot"));
    var currentSlide = 0;
    var slideTimer = null;
    var SLIDE_INTERVAL = 5500;

    function showSlide(index) {
        if (!slides.length) return;
        currentSlide = (index + slides.length) % slides.length;

        slides.forEach(function (slide, i) {
            var active = i === currentSlide;
            slide.classList.toggle("is-active", active);
            slide.setAttribute("aria-hidden", active ? "false" : "true");
        });

        dots.forEach(function (dot, i) {
            var active = i === currentSlide;
            dot.classList.toggle("is-active", active);
            dot.setAttribute("aria-current", active ? "true" : "false");
        });
    }

    function startSlider() {
        if (reduceMotion || slides.length < 2) return;
        stopSlider();
        slideTimer = window.setInterval(function () {
            showSlide(currentSlide + 1);
        }, SLIDE_INTERVAL);
    }

    function stopSlider() {
        if (slideTimer) {
            window.clearInterval(slideTimer);
            slideTimer = null;
        }
    }

    if (slides.length) {
        dots.forEach(function (dot, i) {
            dot.addEventListener("click", function () {
                showSlide(i);
                startSlider();
            });
        });

        if (heroStage) {
            heroStage.addEventListener("mouseenter", stopSlider);
            heroStage.addEventListener("mouseleave", startSlider);
            heroStage.addEventListener("focusin", stopSlider);
            heroStage.addEventListener("focusout", startSlider);
        }

        document.addEventListener("visibilitychange", function () {
            if (document.hidden) {
                stopSlider();
            } else {
                startSlider();
            }
        });

        showSlide(0);
        startSlider();
    }

    /* ---------- Article search / filter ---------- */
    var searchInput = document.getElementById("articleSearch");
    var articlesLayout = document.getElementById("articlesLayout");
    var articleCards = Array.prototype.slice.call(document.querySelectorAll("[data-article]"));
    var emptyState = document.getElementById("articleEmpty");
    var searchStatus = document.getElementById("searchStatus");

    function filterArticles() {
        if (!searchInput || !articlesLayout) return;

        var query = searchInput.value.trim().toLowerCase();
        var visible = 0;

        articleCards.forEach(function (card) {
            var haystack = (card.getAttribute("data-article") || "").toLowerCase();
            var match = !query || haystack.indexOf(query) !== -1;
            card.hidden = !match;
            if (match) visible += 1;
        });

        articlesLayout.classList.toggle("is-filtering", query.length > 0);

        if (emptyState) {
            emptyState.hidden = visible !== 0;
        }

        if (searchStatus) {
            if (!query) {
                searchStatus.textContent = "";
            } else if (visible === 0) {
                searchStatus.textContent = 'Tidak ada artikel yang cocok dengan "' + searchInput.value.trim() + '".';
            } else {
                searchStatus.textContent = "Menampilkan " + visible + " artikel untuk \"" + searchInput.value.trim() + "\".";
            }
        }
    }

    if (searchInput) {
        searchInput.addEventListener("input", filterArticles);
        searchInput.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                searchInput.value = "";
                filterArticles();
            }
        });
    }

    /* ---------- Scroll reveal ---------- */
    var revealItems = Array.prototype.slice.call(document.querySelectorAll(".reveal"));

    if (revealItems.length) {
        if (reduceMotion || !("IntersectionObserver" in window)) {
            revealItems.forEach(function (item) {
                item.classList.add("is-visible");
            });
        } else {
            var observer = new IntersectionObserver(
                function (entries, obs) {
                    entries.forEach(function (entry) {
                        if (entry.isIntersecting) {
                            entry.target.classList.add("is-visible");
                            obs.unobserve(entry.target);
                        }
                    });
                },
                { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
            );

            revealItems.forEach(function (item) {
                observer.observe(item);
            });
        }
    }

    /* ---------- Footer year ---------- */
    var yearEl = document.getElementById("currentYear");
    if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
    }
})();
