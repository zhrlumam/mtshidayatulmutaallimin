(function () {
    "use strict";
    var d = window.DATA_PPDB;
    if (!d) return;

    function setText(id, val) {
        var el = document.getElementById(id);
        if (el) el.textContent = val || "";
    }

    setText("ppdbTahun", d.tahunAjaran);
    setText("ppdbSambutan", d.sambutan);

    var waBtn = document.getElementById("ppdbWaBtn");
    if (waBtn && d.whatsapp) waBtn.href = d.whatsapp;

    var jadwalEl = document.getElementById("ppdbJadwal");
    if (jadwalEl && Array.isArray(d.jadwal)) {
        d.jadwal.forEach(function (item, idx) {
            var card = document.createElement("div");
            card.className = "sidebar-card reveal";
            setTimeout(function () {
                card.classList.add("is-visible");
            }, idx * 60);
            var h3 = document.createElement("h3");
            h3.textContent = item.tahap;
            var tgl = document.createElement("p");
            tgl.style.fontWeight = "700";
            tgl.textContent = item.tanggal;
            var ket = document.createElement("p");
            ket.textContent = item.keterangan;
            card.appendChild(h3);
            card.appendChild(tgl);
            card.appendChild(ket);
            jadwalEl.appendChild(card);
        });
    }

    var syaratEl = document.getElementById("ppdbSyarat");
    if (syaratEl && Array.isArray(d.persyaratan)) {
        d.persyaratan.forEach(function (teks) {
            var li = document.createElement("li");
            li.textContent = teks;
            syaratEl.appendChild(li);
        });
    }

    var biayaEl = document.getElementById("ppdbBiaya");
    if (biayaEl && Array.isArray(d.biaya)) {
        d.biaya.forEach(function (b) {
            var li = document.createElement("li");
            li.textContent = b.item + ": " + b.nominal;
            biayaEl.appendChild(li);
        });
    }

    var faqEl = document.getElementById("ppdbFaq");
    if (faqEl && Array.isArray(d.faq)) {
        d.faq.forEach(function (f, idx) {
            var box = document.createElement("div");
            box.className = "sidebar-card";
            box.style.padding = "0";
            box.style.overflow = "hidden";

            var btn = document.createElement("button");
            btn.type = "button";
            btn.setAttribute("aria-expanded", idx === 0 ? "true" : "false");
            btn.style.cssText = "width:100%;text-align:left;background:transparent;border:0;padding:18px 22px;font:inherit;font-weight:700;color:#46022f;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:12px;";
            var qSpan = document.createElement("span");
            qSpan.textContent = f.tanya;
            var icon = document.createElement("i");
            icon.className = idx === 0 ? "fas fa-chevron-up" : "fas fa-chevron-down";
            icon.setAttribute("aria-hidden", "true");
            btn.appendChild(qSpan);
            btn.appendChild(icon);

            var ans = document.createElement("div");
            ans.style.cssText = "padding:0 22px 18px;line-height:1.6;";
            ans.hidden = idx !== 0;
            var p = document.createElement("p");
            p.style.margin = "0";
            p.textContent = f.jawab;
            ans.appendChild(p);

            btn.addEventListener("click", function () {
                var expanded = btn.getAttribute("aria-expanded") === "true";
                btn.setAttribute("aria-expanded", expanded ? "false" : "true");
                ans.hidden = expanded;
                icon.className = expanded ? "fas fa-chevron-down" : "fas fa-chevron-up";
            });

            box.appendChild(btn);
            box.appendChild(ans);
            faqEl.appendChild(box);
        });
    }
})();
