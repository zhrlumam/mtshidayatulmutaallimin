(function () {
    "use strict";

    // Animasi muncul bertahap pada kartu kontak
    var cards = document.querySelectorAll(".contact-card");
    cards.forEach(function (card, idx) {
        card.classList.add("reveal");
        setTimeout(function () {
            card.classList.add("is-visible");
        }, idx * 70);
    });

    // Validasi & feedback formulir kontak
    var form = document.getElementById("contactForm");
    if (form) {
        form.addEventListener("submit", function (e) {
            var inputs = form.querySelectorAll("input[required], textarea[required]");
            var valid = true;
            inputs.forEach(function (inp) {
                if (!inp.value.trim()) {
                    valid = false;
                    inp.style.borderColor = "#b91c1c";
                } else {
                    inp.style.borderColor = "";
                }
            });
            if (!valid) {
                e.preventDefault();
            }
        });
    }
})();
