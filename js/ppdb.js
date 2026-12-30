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
        d.jadwal.forEach(function (item) {
            var card = document.createElement("div");
            card.className = "sidebar-card";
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
        d.faq.forEach(function (f) {
            var box = document.createElement("div");
            box.className = "sidebar-card";
            var q = document.createElement("h3");
            q.textContent = f.tanya;
            var a = document.createElement("p");
            a.textContent = f.jawab;
            box.appendChild(q);
            box.appendChild(a);
            faqEl.appendChild(box);
        });
    }
})();
