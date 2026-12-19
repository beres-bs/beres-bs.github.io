/* =====================================================================
   UNDUH LANGSUNG — PDF & EXCEL SEPERTI HASIL CETAK
   App.unduhPdf(wadah, namaFile)        → file .pdf  (F4 mendatar, kepala tabel berulang, tanda tangan
                                           tidak terpisah dari baris terakhir, "Halaman X dari Y" per lembar)
   App.unduhExcelCetak(wadah, namaFile) → file .xlsx (satu sheet per lembar: judul, info, tabel bergaris,
                                           angka sebagai angka, tanda tangan; Page Setup F4/Folio mendatar,
                                           kepala tabel berulang, kaki "Halaman &P dari &N")
   Sumber = setiap .lembar-cetak yang tampil di wadah: .ctk-judul, table.ctk-info, tabel data
   (ctk-tabel / tabel-real), p/h2 (subjudul), .ctk-catatan, .ttd / .ctk-ttd. Elemen .tak-cetak / .pita dilewati.
   ===================================================================== */
(function () {
  const CDN = "https://cdnjs.cloudflare.com/ajax/libs/";
  const muatPdf = async () => { await App.muatSkrip(CDN + "jspdf/2.5.1/jspdf.umd.min.js"); await App.muatSkrip(CDN + "jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js"); };
  const muatXl = () => App.muatSkrip(CDN + "exceljs/4.4.0/exceljs.min.js");
  const bersih = (s) => String(s || "").replace(/ /g, " ").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  // huruf yang tidak ada di font PDF standar → padanan
  const pdfTeks = (s) => bersih(s).replace(/✅|✔/g, "OK").replace(/⚠️?/g, "!").replace(/[−–]/g, "-").replace(/≠/g, "<>").replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/[▸▾]/g, "")
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, "...").replace(/[^\x00-\xFF]/g, "");

  // ---------- urai lembar menjadi blok ----------
  function urai(lembar) {
    const blok = [];
    const tampak = (e) => !e.classList.contains("tak-cetak") && !e.classList.contains("pita") && getComputedStyle(e).display !== "none";
    (function jalan(node) {
      [...node.children].forEach((e) => {
        if (/^(STYLE|SCRIPT|BUTTON|INPUT|SELECT)$/.test(e.tagName) || !tampak(e)) return;
        if (e.classList.contains("ctk-judul") || e.classList.contains("kir-judul")) return blok.push({ j: "judul", baris: e.innerText.split("\n").map(bersih).filter(Boolean) });
        if (e.tagName === "TABLE" && (e.classList.contains("ctk-info") || e.classList.contains("kir-kop")))
          return blok.push({ j: "info", baris: [...e.rows].map((r) => { const c = [...r.cells].map((x) => bersih(x.innerText).replace(/^:\s*/, "")); return c[2] ? [c[0], c[1], { label: c[2], isi: c[3] || "" }] : [c[0], c[1]]; }) });
        if (e.tagName === "TABLE") return blok.push(tabel(e));
        if (e.classList.contains("ttd") || e.classList.contains("ctk-ttd"))
          return blok.push({ j: "ttd", kol: [...e.querySelectorAll(".ttd-kol")].map((k) => [...k.children].map((d) => ({ t: bersih(d.innerText), nama: d.classList.contains("ttd-nama"), ruang: d.classList.contains("ttd-ruang") }))) });
        if (e.classList.contains("ctk-catatan")) return blok.push({ j: "catatan", t: bersih(e.innerText) });
        // catatan dokumen (mis. KIR "Tidak dibenarkan memindahkan …"): tetap di atas tanda tangan, huruf hitam miring
        if (e.classList.contains("kir-catatan")) return blok.push({ j: "catatan", t: bersih(e.innerText), tegas: true });
        if (/^(P|H1|H2|H3)$/.test(e.tagName)) return bersih(e.innerText) && blok.push({ j: "teks", t: bersih(e.innerText), tebal: /^(H\d)$/.test(e.tagName) || !!e.querySelector("b") });
        if (e.children.length) return jalan(e);
        if (bersih(e.innerText)) blok.push({ j: "teks", t: bersih(e.innerText) });
      });
    })(lembar);
    return blok;
  }
  // tabel → baris sel { t, cs, rs, kanan, tengah, tebal, kepala }; kolom aksi/tak-cetak dibuang
  function tabel(t) {
    const ambil = (sek, kepala) => [...sek].flatMap((s) => [...s.rows]).filter((r) => getComputedStyle(r).display !== "none" && !r.classList.contains("tak-cetak")).map((r) => {
      const tebal = kepala || /ctk-tebal|total|subtotal|ctk-jumlah/.test(r.className) || r.style.fontWeight === "bold";
      return [...r.cells].filter((c) => !c.classList.contains("aksi") && !c.classList.contains("tak-cetak")).map((c) => ({
        t: bersih(c.innerText), cs: c.colSpan || 1, rs: c.rowSpan || 1, kanan: c.classList.contains("angka"), tengah: c.classList.contains("tengah") || kepala,
        tebal: tebal || c.tagName === "TH" || !!c.querySelector("b"), merah: c.classList.contains("merah"), kepala }));
    }).filter((r) => r.length);
    // data-lebar="3,17,..." = lebar tiap kolom (% lebar kertas), tanpa kolom aksi → PDF & Excel memakai lebar yang sama
    const lebar = (t.dataset.lebar || "").split(",").map(Number).filter((x) => x > 0);
    return { j: "tabel", lebar: lebar.length ? lebar : null, kepala: ambil(t.tHead ? [t.tHead] : [], true), isi: ambil(t.tBodies, false).concat(ambil(t.tFoot ? [t.tFoot] : [], false)) };
  }
  const daftarLembar = (wadah) => {
    const w = wadah || document.getElementById("isi");
    const ls = w.classList && (w.classList.contains("lembar-cetak") || w.classList.contains("dokumen-kir")) ? [w] : [...w.querySelectorAll(".lembar-cetak, .dokumen-kir")];
    return ls.filter((l) => getComputedStyle(l).display !== "none");
  };
  const unduhBlob = (blob, nama) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); };
  // baris yang ikut pindah bersama tanda tangan: baris akhir sampai ≥2 baris isi (bukan baris tebal)
  const jmlEkor = (isi) => { let n = 0, k = 0; for (let i = isi.length - 1; i >= 0 && n < 2 && k < 8; i--) { k++; if (!isi[i].some((c) => c.tebal)) n++; } return k; };

  /* =================================== PDF =================================== */
  App.unduhPdf = async (wadah, namaFile) => {
    const ls = daftarLembar(wadah);
    if (!ls.length) return App.toast("Tidak ada lembar untuk diunduh.", 4000);
    App.toast("Menyusun PDF…", 20000);
    await muatPdf();
    const { jsPDF } = window.jspdf;
    const W = 330, H = 215, ML = 10, MR = 10, MT = 10, MB = 13, LEBAR = W - ML - MR;
    const baru = () => new jsPDF({ orientation: "landscape", unit: "mm", format: [H, W] });
    const doc = baru();
    const rentang = [];
    const sel = (c) => ({ content: pdfTeks(c.t), colSpan: c.cs, rowSpan: c.rs, styles: { halign: c.kanan ? "right" : c.tengah ? "center" : "left", fontStyle: c.tebal ? "bold" : "normal", textColor: c.merah ? [180, 0, 0] : 0 } });
    let lebarAktif = null;   // lebar kolom (%) tabel yang sedang ditulis, bila ditetapkan
    const opsiTabel = (head, body, y) => ({ head, body, startY: y, theme: "grid", margin: { left: ML, right: MR, top: MT, bottom: MB }, showHead: "everyPage", rowPageBreak: "avoid",
      columnStyles: lebarAktif ? Object.fromEntries(lebarAktif.map((p, i) => [i, { cellWidth: LEBAR * p / lebarAktif.reduce((a, b) => a + b, 0) }])) : {},
      styles: { font: "helvetica", fontSize: 7, cellPadding: 0.9, lineColor: 0, lineWidth: 0.15, textColor: 0, valign: "middle", overflow: "linebreak" },
      headStyles: { fillColor: [232, 232, 232], textColor: 0, fontStyle: "bold", halign: "center" } });
    // tanda tangan: teks panjang (mis. jabatan Kepala OPD) dilipat dalam lebar kolomnya, tidak keluar kertas
    const lebarTtd = (b) => LEBAR / Math.max(3, b.kol.length) - 6;
    const barisTtd = (b, d) => { doc.setFontSize(8.5); doc.setFont("helvetica", d.nama ? "bold" : "normal"); return pdfTeks(d.t) ? doc.splitTextToSize(pdfTeks(d.t), lebarTtd(b)) : [""]; };
    // tinggi tiap baris ke-j (jabatan, ruang, nama, NIP) = yang tertinggi di antara kolom → nama & NIP tetap sejajar
    const tinggiBarisTtd = (b) => { const t = []; b.kol.forEach((k) => k.forEach((d, j) => (t[j] = Math.max(t[j] || 0, d.ruang ? 15 : barisTtd(b, d).length * 4.2)))); return t; };
    const tinggiKolTtd = (b) => tinggiBarisTtd(b).reduce((s, x) => s + x, 0);
    const tinggiCat = (c) => { doc.setFontSize(c.tegas ? 8 : 6.5); return doc.splitTextToSize(pdfTeks(c.t), LEBAR).length * (c.tegas ? 3.6 : 3) + 2; };
    const tinggiTtd = (b, cats) => (cats || []).reduce((s, c) => s + tinggiCat(c), 0) + (b ? 6 + tinggiKolTtd(b) + 6 : 0);
    // catatan kaki: kecil, miring, warna samar · catatan dokumen (tegas): miring, hitam
    const tulisCatatan = (c, y) => { doc.setFont("helvetica", "italic"); doc.setFontSize(c.tegas ? 8 : 6.5); doc.setTextColor(c.tegas ? 0 : 136); const l = doc.splitTextToSize(pdfTeks(c.t), LEBAR); doc.text(l, ML, y + 3); doc.setTextColor(0); return y + l.length * (c.tegas ? 3.6 : 3) + 2; };
    const tulisTtd = (b, y) => {
      y += 6;
      const lebarK = LEBAR / Math.max(3, b.kol.length), tb = tinggiBarisTtd(b);
      b.kol.forEach((k, i) => {
        const x = ML + lebarK * i + lebarK / 2;
        let yy = y;
        k.forEach((d, j) => {
          if (!d.ruang) barisTtd(b, d).forEach((t, n) => {
            if (t) { doc.text(t, x, yy + n * 4.2, { align: "center" }); if (d.nama && !/^\(\.+\)$/.test(t)) { const w = doc.getTextWidth(t); doc.setLineWidth(0.2); doc.line(x - w / 2, yy + n * 4.2 + 0.6, x + w / 2, yy + n * 4.2 + 0.6); } }
          });
          yy += tb[j];
        });
      });
      return y + tinggiKolTtd(b) + 6;
    };
    ls.forEach((l, li) => {
      if (li) doc.addPage();
      const awal = doc.getNumberOfPages();
      const blok = urai(l);
      let y = MT;
      const muat = (h) => { if (y + h > H - MB) { doc.addPage(); y = MT; } };
      blok.forEach((b, bi) => {
        if (b.j === "judul") { doc.setFont("helvetica", "bold"); doc.setFontSize(11); b.baris.forEach((t) => { muat(5); doc.text(pdfTeks(t), W / 2, y + 4, { align: "center" }); y += 5; }); y += 3; }
        else if (b.j === "info") { doc.setFontSize(8.5); b.baris.forEach((r) => { muat(4.5); doc.setFont("helvetica", "normal"); doc.text(pdfTeks(r[0] || ""), ML, y + 3); doc.text(": " + pdfTeks(r[1] || ""), ML + 48, y + 3);
          // pasangan kanan (mis. Kualifikasi / Tahun Cut Off pada KIB BMD) di kolom tersendiri
          if (r[2]) { const xk = ML + LEBAR * 0.6; doc.text(pdfTeks(r[2].label), xk, y + 3); doc.text(": " + pdfTeks(r[2].isi), xk + 26, y + 3); }
          y += 4.3; }); y += 2; }
        else if (b.j === "teks") { muat(5); doc.setFont("helvetica", b.tebal ? "bold" : "normal"); doc.setFontSize(8.5); const t = doc.splitTextToSize(pdfTeks(b.t), LEBAR); doc.text(t, ML, y + 3.5); b._pos = { hal: doc.getNumberOfPages(), y0: y, y1: y + t.length * 4 + 1.5, t }; y += t.length * 4 + 1.5; }
        else if (b.j === "catatan") { if (!b._sudah) { muat(6); y = tulisCatatan(b, y); } }
        else if (b.j === "ttd") { if (!b._sudah) { muat(tinggiTtd(b)); y = tulisTtd(b, y); } }
        else if (b.j === "tabel") {
          const head = b.kepala.map((r) => r.map(sel)), body = b.isi.map((r) => r.map(sel));
          lebarAktif = b.lebar;
          // tabel terakhir sebelum tanda tangan: baris akhir + catatan + tanda tangan tidak boleh terpisah
          const sisa = blok.slice(bi + 1);
          const iTtd = sisa.findIndex((x) => x.j === "ttd"), adaTabelLagi = iTtd >= 0 && sisa.slice(0, iTtd).some((x) => x.j === "tabel");
          if (iTtd >= 0 && !adaTabelLagi) {
            const ttd = sisa[iTtd], cats = sisa.slice(0, iTtd).filter((x) => x.j === "catatan");
            const perlu = tinggiTtd(ttd, cats);
            const coba = baru(); coba.autoTable(opsiTabel(head, body, y));
            const akhir = coba.lastAutoTable.finalY;
            if (akhir + perlu > H - MB && body.length > 2) {
              // baris-baris terakhir pindah ke halaman berikutnya bersama tanda tangan
              const k = Math.min(jmlEkor(b.isi), body.length - 1);
              doc.autoTable(opsiTabel(head, body.slice(0, body.length - k), y));
              doc.addPage();
              doc.autoTable(opsiTabel(head, body.slice(body.length - k), MT));
            } else if (akhir + perlu > H - MB && y > MT + 1) {
              // tabel pendek: seluruh tabel (beserta judul bagiannya) pindah ke halaman berikutnya
              const jb = blok[bi - 1] && blok[bi - 1].j === "teks" && blok[bi - 1]._pos && blok[bi - 1]._pos.hal === doc.getNumberOfPages() ? blok[bi - 1] : null;
              if (jb) { doc.setFillColor(255, 255, 255); doc.rect(ML - 1, jb._pos.y0, LEBAR + 2, jb._pos.y1 - jb._pos.y0 + 0.5, "F"); }
              doc.addPage(); y = MT;
              if (jb) { doc.setFont("helvetica", jb.tebal ? "bold" : "normal"); doc.setFontSize(8.5); doc.text(jb._pos.t, ML, y + 3.5); y += jb._pos.t.length * 4 + 1.5; }
              doc.autoTable(opsiTabel(head, body, y));
            } else doc.autoTable(opsiTabel(head, body, y));
            y = doc.lastAutoTable.finalY + 2;
            cats.forEach((c) => (y = tulisCatatan(c, y)));
            if (y + tinggiTtd(ttd) > H - MB) { doc.addPage(); y = MT; }
            y = tulisTtd(ttd, y);
            sisa.slice(0, iTtd + 1).forEach((x) => { if (x.j === "catatan" || x.j === "ttd") x._sudah = true; });
          } else { doc.autoTable(opsiTabel(head, body, y)); y = doc.lastAutoTable.finalY + 4; }
        }
      });
      rentang.push({ awal, akhir: doc.getNumberOfPages(), label: l.dataset.label || bersih((l.querySelector(".ctk-judul, .kir-judul") || {}).innerText || "").split("\n")[0] });
    });
    // kaki halaman: nama lembar (kiri) + "Halaman X dari Y" per lembar (kanan)
    rentang.forEach((r) => {
      for (let p = r.awal; p <= r.akhir; p++) {
        doc.setPage(p); doc.setFont("helvetica", "italic"); doc.setFontSize(6.5); doc.setTextColor(136);   // kecil, miring, samar
        doc.text(pdfTeks(r.label).slice(0, 150), ML, H - 6);
        doc.text(`Halaman ${p - r.awal + 1} dari ${r.akhir - r.awal + 1}`, W - MR, H - 6, { align: "right" });
        doc.setTextColor(0);
      }
    });
    doc.save((namaFile || "Cetak").replace(/[\\/:*?"<>|]/g, " ") + ".pdf");
    App.toast("✅ PDF diunduh.", 3000);
  };

  /* =================================== EXCEL =================================== */
  const angkaDari = (t) => {
    const s = String(t || "").trim();
    if (!s || s === "-") return null;
    const persen = /%$/.test(s), neg = /^\(.*\)$/.test(s) || /^-\s*\d/.test(s);
    const x = s.replace(/[()%\s]/g, "").replace(/^-/, "").replace(/^Rp\.?/i, "");
    if (!/^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$/.test(x)) return null;
    const v = Number(x.replace(/\./g, "").replace(",", ".")) * (neg ? -1 : 1);
    return persen ? { v: v / 100, f: "0.0%" } : { v, f: /,\d/.test(x) ? "#,##0.00" : "#,##0" };
  };
  App.unduhExcelCetak = async (wadah, namaFile) => {
    const ls = daftarLembar(wadah);
    if (!ls.length) return App.toast("Tidak ada lembar untuk diunduh.", 4000);
    App.toast("Menyusun Excel…", 20000);
    await muatXl();
    const wb = new ExcelJS.Workbook();
    const dipakai = {};
    const garis = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
    ls.forEach((l, li) => {
      let nm = (l.dataset.nama || "Lembar " + (li + 1)).replace(/[\\/?*[\]:]/g, " ").slice(0, 28).trim() || "Lembar";
      dipakai[nm] = (dipakai[nm] || 0) + 1; if (dipakai[nm] > 1) nm = nm.slice(0, 25) + " " + dipakai[nm];
      const blok = urai(l);
      // lebar kolom = kolom terbanyak dari tabel data
      const lebarGrid = (rows) => Math.max(0, ...rows.map((r) => r.reduce((t, c) => t + c.cs, 0)));
      const C = Math.max(6, ...blok.filter((b) => b.j === "tabel").map((b) => lebarGrid(b.kepala.concat(b.isi))));
      const label = l.dataset.label || bersih((l.querySelector(".ctk-judul, .kir-judul") || {}).innerText || "").split("\n")[0];
      const ws = wb.addWorksheet(nm, { pageSetup: { paperSize: 14, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
        margins: { left: 0.4, right: 0.4, top: 0.45, bottom: 0.55, header: 0.2, footer: 0.25 } } });
      ws.headerFooter.oddFooter = `&L&"Arial,Italic"&7&K888888${label.replace(/&/g, "&&")}&R&"Arial,Italic"&7&K888888Halaman &P dari &N`;
      // lebar kolom dihitung lebih dulu (dipakai untuk label info & tinggi baris judul tabel)
      const lebarKol = new Array(C).fill(6);
      blok.filter((b) => b.j === "tabel").forEach((b) => {
        const terisi = {};
        b.kepala.concat(b.isi).forEach((baris, i) => {
          let c = 1;
          baris.forEach((s) => {
            while (terisi[i + "," + c]) c++;
            for (let dr = 0; dr < s.rs; dr++) for (let dc = 0; dc < s.cs; dc++) terisi[(i + dr) + "," + (c + dc)] = 1;
            if (s.cs === 1 && c <= C) lebarKol[c - 1] = Math.max(lebarKol[c - 1], Math.min(s.kepala ? 16 : 48, String(s.t).length + (s.kepala ? 1 : 2)));
            c += s.cs;
          });
        });
        // lebar kolom ditetapkan (data-lebar): dibagi dari ±170 satuan = lebar F4 mendatar
        if (b.lebar) { const tot = b.lebar.reduce((a, x) => a + x, 0); b.lebar.forEach((p, i) => { if (i < C) lebarKol[i] = Math.max(4, Math.round(170 * p / tot * 10) / 10); }); }
      });
      const lebarRentang = (c1, c2) => lebarKol.slice(c1 - 1, c2).reduce((t, w) => t + w, 0);
      let r = 1, judulTabel = null;
      const gabung = (r1, c1, r2, c2) => { if (r2 > r1 || c2 > c1) ws.mergeCells(r1, c1, r2, c2); };
      const tulisTabel = (b) => {
        const semua = b.kepala.concat(b.isi), terisi = {};
        const r0 = r;
        semua.forEach((baris, i) => {
          let c = 1;
          baris.forEach((s) => {
            while (terisi[(r0 + i) + "," + c]) c++;
            const sel = ws.getCell(r0 + i, c), a = !s.kepala && s.kanan ? angkaDari(s.t) : null;
            sel.value = a ? a.v : s.t;
            if (a) sel.numFmt = a.f;
            sel.font = { name: "Arial", size: 9, bold: s.tebal, color: s.merah ? { argb: "FFB00000" } : undefined };
            sel.alignment = { horizontal: s.kanan ? "right" : s.tengah ? "center" : "left", vertical: "middle", wrapText: true };
            if (s.kepala) sel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8E8E8" } };
            for (let dr = 0; dr < s.rs; dr++) for (let dc = 0; dc < s.cs; dc++) { terisi[(r0 + i + dr) + "," + (c + dc)] = 1; ws.getCell(r0 + i + dr, c + dc).border = garis; }
            gabung(r0 + i, c, r0 + i + s.rs - 1, c + s.cs - 1);
            // judul tabel yang lebih panjang dari lebar selnya → baris dibuat lebih tinggi (teks terlipat, tidak terpotong)
            if (s.kepala && s.rs === 1) { const lb = lebarRentang(c, c + s.cs - 1), garisT = Math.ceil((String(s.t).length + 1) / Math.max(4, lb * 0.95)); if (garisT > 1) ws.getRow(r0 + i).height = Math.max(ws.getRow(r0 + i).height || 15, 13 * garisT + 2); }
            c += s.cs;
          });
        });
        if (!judulTabel && b.kepala.length) judulTabel = [r0, r0 + b.kepala.length - 1];
        r = r0 + semua.length + 1;
      };
      blok.forEach((b) => {
        if (b.j === "judul") { b.baris.forEach((t) => { gabung(r, 1, r, C); const s = ws.getCell(r, 1); s.value = t; s.font = { name: "Arial", size: 12, bold: true }; s.alignment = { horizontal: "center" }; r++; }); r++; }
        else if (b.j === "info") {
          // label digabung beberapa kolom sampai cukup lebar, isian sesudahnya sampai kolom terakhir
          const panjang = Math.max(...b.baris.map((x) => String(x[0] || "").length)) + 2;
          let L = 1; while (L < C - 1 && lebarRentang(1, L) < panjang) L++;
          // pasangan kanan (Kualifikasi / Tahun Cut Off) di kolom tersendiri seperti file BMD: label 2 kolom, isian sampai akhir
          const K2 = Math.max(L + 2, C - 4), adaKanan = b.baris.some((x) => x[2]) && C - K2 >= 3;
          b.baris.forEach((x) => {
            gabung(r, 1, r, L);
            ws.getCell(r, 1).value = x[0];
            const dipakai = [1, L + 1];
            if (adaKanan) {
              gabung(r, L + 1, r, K2 - 1);
              ws.getCell(r, L + 1).value = ": " + (x[1] || "");
              if (x[2]) { gabung(r, K2, r, K2 + 1); gabung(r, K2 + 2, r, C); ws.getCell(r, K2).value = x[2].label; ws.getCell(r, K2 + 2).value = ": " + x[2].isi; dipakai.push(K2, K2 + 2); }
            } else {
              gabung(r, L + 1, r, C);
              ws.getCell(r, L + 1).value = ": " + (x[1] || "") + (x[2] ? "      " + x[2].label + " : " + x[2].isi : "");
            }
            dipakai.forEach((c) => (ws.getCell(r, c).font = { name: "Arial", size: 10 }));
            r++;
          });
          r++;
        }
        else if (b.j === "teks") { gabung(r, 1, r, C); const s = ws.getCell(r, 1); s.value = b.t; s.font = { name: "Arial", size: 10, bold: !!b.tebal }; s.alignment = { wrapText: true }; r++; }
        else if (b.j === "catatan") { gabung(r, 1, r, C); const s = ws.getCell(r, 1); s.value = b.t; s.font = b.tegas ? { name: "Arial", size: 9, italic: true } : { name: "Arial", size: 7, italic: true, color: { argb: "FF808080" } }; s.alignment = { wrapText: true, vertical: "top" }; ws.getRow(r).height = Math.max(15, Math.ceil(b.t.length / Math.max(20, lebarRentang(1, C) * (b.tegas ? 1 : 1.3))) * (b.tegas ? 13 : 12)); r += 2; }
        else if (b.j === "tabel") tulisTabel(b);
        else if (b.j === "ttd") {
          const n = Math.max(3, b.kol.length), lebarB = Math.max(1, Math.floor(C / n));
          const tinggi = Math.max(...b.kol.map((k) => k.length));
          b.kol.forEach((k, i) => {
            const c1 = 1 + i * lebarB + (i === n - 1 ? C - n * lebarB : 0), c2 = Math.min(C, c1 + lebarB - 1);
            k.forEach((d, j) => {
              gabung(r + j, c1, r + j, c2);
              const s = ws.getCell(r + j, c1);
              s.value = d.ruang ? "" : d.t;
              s.font = { name: "Arial", size: 10, bold: d.nama, underline: d.nama && !/^\(\.+\)$/.test(d.t) };
              s.alignment = { horizontal: "center", vertical: "top", wrapText: true };
              if (d.ruang) ws.getRow(r + j).height = 48;
              else { const g = Math.ceil(String(d.t).length * 1.1 / Math.max(8, lebarRentang(c1, c2))); if (g > 1) ws.getRow(r + j).height = Math.max(ws.getRow(r + j).height || 15, 14 * g); }
            });
          });
          r += tinggi + 1;
        }
      });
      lebarKol.forEach((w, i) => (ws.getColumn(i + 1).width = w));
      if (judulTabel) ws.pageSetup.printTitlesRow = judulTabel[0] + ":" + judulTabel[1];
    });
    const buf = await wb.xlsx.writeBuffer();
    unduhBlob(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), (namaFile || "Cetak").replace(/[\\/:*?"<>|]/g, " ") + ".xlsx");
    App.toast("✅ Excel diunduh.", 3000);
  };
})();
