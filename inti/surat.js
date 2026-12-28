/* =====================================================================
   SURAT — bagian bersama untuk dokumen resmi (SK, BAST, absen, dll.)
   - App.kopSurat()        : kop resmi (logo + nama pemda/OPD + alamat + garis ganda), isi dari config.js → kop
     App.kopSurat("setda", alamat) : kop Sekretariat Daerah · App.kopSurat("bupati") : Garuda di tengah + "BUPATI …"
   - App.pecahJabatan(s)   : jabatan panjang dipecah per baris ("Kepala Badan …" / "dan Penelitian …" / "Kabupaten …")
   - App.keWord(nama, lembar) : unduh file Word ASLI (.docx) dari lembar cetak di layar:
       kertas F4, rata kiri-kanan, isi tabel rata atas, lembar ber-kelas "lanskap" → halaman mendatar,
       tanda tangan di tengah kolom, logo kop ikut tertanam.
   ===================================================================== */
(function () {
  const K = window.KONFIG || {};
  const esc = (s) => App.esc(s);

  // ---------------- kop ----------------
  App.logoKop = (jenis) => (jenis === "bupati" ? ((K.kop || {}).bupati || {}).logo || "inti/garuda.png" : (K.kop && K.kop.logo) || "inti/logo-bs.png");
  App.barisKop = (jenis, alamat) => {
    const k = K.kop || {};
    if (jenis === "bupati") return { pemda: "BUPATI " + String(k.kabupaten || "").toUpperCase(), opd: [], alamat: "" };
    if (jenis === "setda") return { pemda: String(k.pemda || "PEMERINTAH KABUPATEN " + (k.kabupaten || "")).toUpperCase(), opd: ((k.setda || {}).opdBaris || ["SEKRETARIAT DAERAH"]).slice(), alamat: alamat || (k.setda || {}).alamat || "" };
    return {
      pemda: String(k.pemda || "PEMERINTAH KABUPATEN " + (k.kabupaten || "")).toUpperCase(),
      opd: k.opdBaris && k.opdBaris.length ? k.opdBaris.slice() : [String(k.opd || K.instansi || "").toUpperCase()],
      alamat: k.alamat || "",
    };
  };
  const barisAlamat = (a) => String(a || "").split(/\s+(?=Laman\s*:)/);   // alamat panjang (Setda) → 2 baris
  // kop dari satu identitas dinas (inti/identitas.js): disusun dari tulisan, atau gambar kop apa adanya
  App.kopHtml = (k) => {
    if (k.gambar) return `<div class="kop-surat kop-gambar"><img class="kop-utuh" src="${esc(k.gambar)}" alt=""></div>`;
    return `<div class="kop-surat"><img class="kop-logo" src="${esc(k.logo || "inti/logo-bs.png")}" alt="">
      <div class="kop-teks">${[k.pemda].concat(k.opdBaris || []).filter(Boolean).map((x) => `<div class="k1">${esc(x)}</div>`).join("")}
      ${k.alamat ? `<div class="k3">${barisAlamat(k.alamat).map(esc).join("<br>")}</div>` : ""}</div></div>`;
  };
  App.kopSurat = (jenis, alamat) => {
    if (!jenis && (K.kop || {}).gambar) return App.kopHtml(K.kop);
    const b = App.barisKop(jenis, alamat);
    return `<div class="kop-surat${jenis === "bupati" ? " kop-bupati" : ""}"${jenis ? ` data-kop="${esc(jenis)}" data-alamat="${esc(b.alamat)}"` : ""}><img class="kop-logo" src="${esc(App.logoKop(jenis))}" alt="">
      <div class="kop-teks"><div class="k1">${esc(b.pemda)}</div>${b.opd.map((x) => `<div class="k1">${esc(x)}</div>`).join("")}
      ${b.alamat ? `<div class="k3">${barisAlamat(b.alamat).map(esc).join("<br>")}</div>` : ""}</div></div>`;
  };

  // ---------------- jabatan panjang → beberapa baris ----------------
  // Enter (baris baru) dari pengguna selalu dihormati. Bila tidak ada, dipecah sebelum "selaku"/"Kabupaten",
  // lalu per ±maks huruf dengan memilih titik pecah sebelum "dan".
  App.pecahJabatan = (s, maks) => {
    maks = maks || 44;
    s = String(s == null ? "" : s).trim();
    if (!s) return [];
    if (/\n/.test(s)) return s.split(/\n/).map((x) => x.trim()).filter(Boolean);
    if (s.length <= maks) return [s];
    const PAKSA = /^(selaku|kabupaten|kab\.|provinsi)$/i;
    const LUNAK = /^(dan|pada|di)$/i;
    const kata = s.split(/\s+/);
    const hasil = [];
    let baris = [];
    const panjang = (arr) => arr.join(" ").length;
    kata.forEach((w) => {
      if (baris.length && PAKSA.test(w)) { hasil.push(baris); baris = []; }
      if (baris.length && panjang(baris.concat(w)) > maks) {
        // cari titik pecah lunak terakhir di baris ini
        let j = -1;
        for (let i = baris.length - 1; i > 0; i--) if (LUNAK.test(baris[i])) { j = i; break; }
        if (LUNAK.test(w) || j < 0 || j < baris.length / 2) { hasil.push(baris); baris = []; }
        else { hasil.push(baris.slice(0, j)); baris = baris.slice(j); }
      }
      baris.push(w);
    });
    if (baris.length) hasil.push(baris);
    return hasil.map((b) => b.join(" "));
  };
  App.jabatanHtml = (s, maks) => App.pecahJabatan(s, maks).map(esc).join("<br>");

  // ---------------- gaya bersama (kop & tanda tangan) ----------------
  const gaya = document.createElement("style");
  gaya.textContent = `
    .kop-surat { position: relative; min-height: 2.9cm; border-bottom: 3px solid #000; margin-bottom: 14px; padding-bottom: 3px; font-family: Arial, sans-serif; color: #000; }
    .kop-surat::after { content: ""; position: absolute; left: 0; right: 0; bottom: -6px; border-bottom: 1px solid #000; }
    .kop-surat .kop-logo { position: absolute; left: .5cm; top: .05cm; width: 2.45cm; height: auto; }
    .kop-surat .kop-teks { margin-left: 3.5cm; text-align: center; }
    .kop-surat .k1 { font-size: 15pt; font-weight: bold; line-height: 1.18; letter-spacing: 0; }
    .kop-surat .k3 { font-size: 11pt; line-height: 1.4; }
    .kop-surat[data-kop="setda"] .k3 { font-size: 10pt !important; }
    .kop-surat.kop-gambar { min-height: 0; border: 0; } .kop-surat.kop-gambar::after { display: none; } .kop-surat .kop-utuh { display: block; width: 100%; max-width: 18.6cm; height: auto; margin: 0 auto; }
    .kop-surat.kop-bupati { min-height: 0; border: 0; text-align: center; margin-bottom: 10px; } .kop-surat.kop-bupati::after { display: none; }
    .kop-surat.kop-bupati .kop-logo { position: static; width: 2.3cm; display: block; margin: 0 auto 4px; } .kop-surat.kop-bupati .kop-teks { margin: 0; }
    @media print { .kop-surat .k1 { font-size: 15pt; } .kop-surat .k3 { font-size: 11pt; } }
  `;
  document.head.appendChild(gaya);

  // ---------------- simpan berkas ----------------
  App.simpanBerkas = (blob, nama) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = String(nama).replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim();
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };

  // =====================================================================
  //  UNDUH WORD (.docx asli) dari lembar cetak di layar
  // =====================================================================
  const URL_DOCX = "https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js";
  const F4 = { w: 12189, h: 18709 };   // 21,5 × 33 cm dalam twip
  const LEWAT = /^(BUTTON|INPUT|SELECT|TEXTAREA|STYLE|SCRIPT|DIALOG)$/;

  App.buatDocx = async (lembar, opsi) => {
    opsi = opsi || {};
    await App.muatSkrip(URL_DOCX);
    const D = window.docx;
    if (!D) throw new Error("Pustaka Word gagal dimuat (periksa koneksi internet).");

    // gambar (logo) dimuat dulu
    const dataGambar = new Map();
    const sumber = new Set();
    lembar.forEach((l) => l.querySelectorAll("img").forEach((i) => sumber.add(i.getAttribute("src"))));
    sumber.add(App.logoKop());
    await Promise.all([...sumber].map(async (s) => {
      try { const r = await fetch(s); if (r.ok) dataGambar.set(s, await r.arrayBuffer()); } catch (e) { console.warn("gambar", s, e); }
    }));

    if (lembar.some((l) => !l.isConnected)) throw new Error("halaman diganti sebelum file selesai. Buka lagi halamannya, lalu ulangi.");
    const SEJAJAR = { center: D.AlignmentType.CENTER, right: D.AlignmentType.RIGHT, end: D.AlignmentType.RIGHT, justify: D.AlignmentType.JUSTIFIED };
    const TANPA = { style: D.BorderStyle.NONE, size: 0, color: "FFFFFF" };
    const GARIS = { style: D.BorderStyle.SINGLE, size: 4, color: "000000" };

    const lewati = (n) => {
      if (n.nodeType !== 1) return false;
      if (LEWAT.test(n.tagName)) return true;
      const c = n.classList;
      if (c.contains("tak-cetak") || c.contains("aksi") || c.contains("label-mati") || c.contains("tak-word")) return true;
      return getComputedStyle(n).display === "none";
    };
    const garisBawah = (n, akar) => {
      for (let x = n; x && x !== akar.parentNode; x = x.parentElement) if (getComputedStyle(x).textDecorationLine.includes("underline")) return true;
      return false;
    };
    const sebaris = (n, cs) => /^inline/.test(cs.display) && !/^(TABLE|OL|UL|P|DIV)$/.test(n.tagName) || n.tagName === "BR" || n.tagName === "IMG";

    function bangun(l) {
      const lanskap = l.classList.contains("lanskap");
      const tegak = !lanskap;
      const halW = tegak ? F4.w : F4.h;
      const marg = tegak ? { top: 851, right: 851, bottom: 851, left: 1134 } : { top: 851, right: 851, bottom: 851, left: 851 };
      const lebar = halW - marg.left - marg.right;
      const pxDasar = parseFloat(getComputedStyle(l).fontSize) || 13;
      const ptDasar = Number(l.dataset.ptTetap) || opsi.ukuran || (l.dataset.pt ? Number(l.dataset.pt) : 10.5);
      const f = ptDasar / pxDasar;
      const setPt = (px) => Math.max(14, Math.round(px * f * 2));   // setengah-poin
      const tw = (px) => Math.max(0, Math.round(px * f * 20));
      const csL = getComputedStyle(l);
      const pxLebar = l.clientWidth - parseFloat(csL.paddingLeft) - parseFloat(csL.paddingRight);

      // ---- teks sebaris → TextRun ----
      function kumpulRun(node, out) {
        node.childNodes.forEach((n) => {
          if (n.nodeType === 3) {
            // spasi biasa dirapatkan; spasi tak-terputus (&nbsp;) dipertahankan agar Word tidak memotong di situ
            let t = n.textContent.replace(/[ \t\n\r\f]+/g, " ");
            if (!t) return;
            const p = n.parentElement, cs = getComputedStyle(p);
            // white-space: nowrap di layar → spasi tak-terputus di Word (mis. "NIP 1980…")
            if (cs.whiteSpace === "nowrap") t = t.replace(/(\S) (?=\S)/g, "$1 ");
            out.push({ teks: t, bold: Number(cs.fontWeight) >= 600, italics: cs.fontStyle === "italic", underline: garisBawah(p, l), size: setPt(parseFloat(cs.fontSize)) });
          } else if (n.nodeType === 1 && !lewati(n)) {
            if (n.tagName === "BR") out.push({ br: true });
            else if (n.tagName === "IMG") out.push({ img: n });
            else kumpulRun(n, out);
          }
        });
        return out;
      }
      function keRun(runs) {
        // rapikan spasi: awal/akhir paragraf & sekitar ganti baris
        const r = runs.map((x) => Object.assign({}, x));
        for (let i = 0; i < r.length; i++) {
          if (r[i].teks == null) continue;
          const sblm = r[i - 1];
          if (!sblm || sblm.br || sblm.tab || (sblm.teks != null && /\s$/.test(sblm.teks))) r[i].teks = r[i].teks.replace(/^\s+/, "");
          const ssdh = r[i + 1];
          if (!ssdh || ssdh.br) r[i].teks = r[i].teks.replace(/\s+$/, "");
        }
        const hasil = [];
        r.forEach((x) => {
          if (x.br) hasil.push(new D.TextRun({ text: "", break: 1 }));
          else if (x.tab) hasil.push(new D.TextRun({ children: [new D.Tab()] }));
          else if (x.img) {
            const data = dataGambar.get(x.img.getAttribute("src"));
            if (data) hasil.push(new D.ImageRun({ data, transformation: { width: x.img.width || 80, height: x.img.height || 80 } }));
          } else if (x.teks) hasil.push(new D.TextRun({ text: x.teks, bold: x.bold, italics: x.italics, underline: x.underline ? {} : undefined, size: x.size, font: "Arial" }));
        });
        return hasil;
      }
      // lebar teks terpanjang (per baris) dalam sebuah sel, dalam twip, memakai huruf Arial seukuran di Word
      const kanvas = document.createElement("canvas").getContext("2d");
      function ukurTeks(sel) {
        const cs = getComputedStyle(sel);
        const pt = setPt(parseFloat(cs.fontSize)) / 2;
        const tebal = Number(cs.fontWeight) >= 600 || !!sel.querySelector("b,strong");
        kanvas.font = (tebal ? "bold " : "") + pt + "px Arial";
        const baris = (sel.innerText || sel.textContent || "").split(/\n/);
        return Math.ceil(Math.max(0, ...baris.map((t) => kanvas.measureText(t.trim()).width)) * 20);
      }
      // lebar kata terpanjang (yang tidak boleh dipotong) dalam sel, dalam twip; &nbsp; dan nowrap dihitung sebagai satu kata
      function ukurKata(sel) {
        let maks = 0;
        const jalan = (n) => n.childNodes.forEach((x) => {
          if (x.nodeType === 3) {
            const p = x.parentElement, cs = getComputedStyle(p);
            const pt = setPt(parseFloat(cs.fontSize)) / 2;
            kanvas.font = (Number(cs.fontWeight) >= 600 ? "bold " : "") + pt + "px Arial";
            const kata = cs.whiteSpace === "nowrap" ? [x.textContent.trim()] : x.textContent.split(/[ \t\n\r\f]+/);
            kata.forEach((k) => { if (k) maks = Math.max(maks, kanvas.measureText(k).width); });
          } else if (x.nodeType === 1 && !lewati(x)) jalan(x);
        });
        jalan(sel);
        return Math.ceil(maks * 20);
      }
      const isiRun = (runs) => runs.some((x) => x.br || x.img || (x.teks && x.teks.trim()));

      function paragraf(runs, el, ctx, tambahan) {
        const cs = getComputedStyle(el);
        const o = {
          alignment: SEJAJAR[cs.textAlign] || D.AlignmentType.LEFT,
          spacing: ctx.sel ? { before: 0, after: 0, line: 240 } : { before: Math.min(200, tw(parseFloat(cs.marginTop))), after: Math.min(200, tw(parseFloat(cs.marginBottom))) + 20, line: 264 },
          // ctx.skala: huruf diperkecil (tabel sangat lebar yang tidak muat di kertas)
          children: keRun(ctx.skala ? runs.map((x) => (x.size ? Object.assign({}, x, { size: Math.max(12, Math.floor(x.size * ctx.skala)) }) : x)) : runs),
        };
        if (ctx.tahan) o.keepNext = true;
        if ((!ctx.sel || el.classList.contains("kw-kotak")) && cs.borderTopStyle !== "none" && parseFloat(cs.borderTopWidth) > 0) {
          const g = { style: cs.borderTopStyle === "dashed" ? D.BorderStyle.DASHED : D.BorderStyle.SINGLE, size: 4, color: "777777", space: 3 };
          o.border = { top: g, bottom: g, left: g, right: g };
        }
        return new D.Paragraph(Object.assign(o, tambahan || {}));
      }

      // ---- isi blok (div, sel tabel, lembar) ----
      function blok(el, ctx) {
        const hasil = [];
        let buf = [];
        const tuang = () => { if (isiRun(buf)) hasil.push(paragraf(buf, el, ctx)); buf = []; };
        el.childNodes.forEach((n) => {
          if (n.nodeType === 3) { kumpulRun({ childNodes: [n] }, buf); return; }
          if (n.nodeType !== 1 || lewati(n)) return;
          const cs = getComputedStyle(n);
          if (sebaris(n, cs)) {
            if (n.tagName === "BR") buf.push({ br: true });
            else if (n.tagName === "IMG") buf.push({ img: n });
            else kumpulRun(n, buf);
          } else {
            tuang();
            // judul pendek tepat di atas tabel ("B. Laptop") jangan tertinggal sendirian di bawah halaman
            const nx = n.nextElementSibling;
            const judulTabel = n.tagName === "P" && nx && nx.tagName === "TABLE" && (n.textContent || "").length < 120;
            hasil.push(...elemen(n, judulTabel ? Object.assign({}, ctx, { tahan: true }) : ctx));
          }
        });
        tuang();
        // dua tabel yang menempel akan digabung Word menjadi satu tabel → sisipkan paragraf pemisah kecil
        for (let i = hasil.length - 1; i > 0; i--) if (hasil[i] instanceof D.Table && hasil[i - 1] instanceof D.Table) hasil.splice(i, 0, parKecil(80));
        return hasil;
      }
      const parKecil = (tinggi) => new D.Paragraph({ spacing: { before: 0, after: 0, line: tinggi, lineRule: D.LineRuleType.EXACT }, run: { size: 2 }, children: [] });

      function elemen(n, ctx) {
        const c = n.classList;
        if (c.contains("kop-surat")) return kop(n);
        // cap "KONSEP" → satu baris kecil rata kanan (jangan jadi kotak sempit yang memakan 2–3 baris)
        if (c.contains("tanda-konsep")) return [new D.Paragraph({ alignment: D.AlignmentType.RIGHT, spacing: { before: 0, after: 0, line: 240 },
          children: [new D.TextRun({ text: n.textContent.trim(), bold: true, size: 16, color: "C0392B", font: "Arial" })] })];
        if (c.contains("ruang-ttd") || c.contains("ruang-ttd-kecil")) {
          const k = Math.max(3, Math.round(n.offsetHeight / 20));
          return Array.from({ length: k }, () => new D.Paragraph({ spacing: { before: 0, after: 0, line: 240 }, keepNext: !!ctx.tahan, children: [] }));
        }
        if (n.tagName === "TABLE") return [tabel(n, ctx)];
        if (n.tagName === "OL" || n.tagName === "UL") return daftar(n, ctx);
        const cs = getComputedStyle(n);
        if (cs.display === "flex" && cs.flexDirection.startsWith("row") && n.children.length > 1) return [flexKeTabel(n, ctx)];
        // blok sempit (mis. kepala lampiran setengah halaman) → tabel satu sel tanpa garis, lebar sebanding
        if (!ctx.sel && cs.display === "block" && ctx.pxLebar && n.offsetWidth > 0 && n.offsetWidth < ctx.pxLebar * 0.8) {
          const lebarSel = Math.round(ctx.lebar * n.offsetWidth / ctx.pxLebar);
          const kanan = parseFloat(cs.marginLeft) > ctx.pxLebar * 0.2;
          return [new D.Table({
            width: { size: lebarSel, type: D.WidthType.DXA }, columnWidths: [lebarSel], layout: D.TableLayoutType.FIXED,
            alignment: kanan ? D.AlignmentType.RIGHT : undefined,
            borders: { top: TANPA, bottom: TANPA, left: TANPA, right: TANPA, insideHorizontal: TANPA, insideVertical: TANPA },
            rows: [new D.TableRow({ children: [new D.TableCell({ width: { size: lebarSel, type: D.WidthType.DXA }, borders: { top: TANPA, bottom: TANPA, left: TANPA, right: TANPA },
              margins: { top: 0, bottom: 0, left: 0, right: 0 }, children: pastikan(blok(n, { lebar: lebarSel, pxLebar: n.clientWidth, sel: true })) })] })],
          }), new D.Paragraph({ spacing: { before: 0, after: 80 }, children: [] })];
        }
        return blok(n, ctx);
      }

      function daftar(n, ctx) {
        const huruf = n.classList.contains("huruf");
        const kiri = Math.max(360, tw(parseFloat(getComputedStyle(n).marginLeft) + parseFloat(getComputedStyle(n).paddingLeft)) || 360);
        const out = [];
        let no = Number(n.getAttribute("start") || 1);
        [...n.children].filter((li) => li.tagName === "LI" && !lewati(li)).forEach((li) => {
          let runs = [];
          // butir yang memuat tabel (mis. perhitungan penginapan 30%, pengeluaran riil): teks — tabel — teks, bukan digabung satu paragraf
          if (!huruf && [...li.children].some((x) => x.tagName === "TABLE")) {
            const ind = Math.min(kiri, 500), hang = { indent: { left: ind, hanging: ind }, tabStops: [{ type: D.TabStopType.LEFT, position: ind }] };
            let pertama = true;
            runs.push({ teks: n.tagName === "OL" ? no++ + "." : "•", size: setPt(parseFloat(getComputedStyle(li).fontSize)) }, { tab: true });
            const tuang = () => { if (isiRun(runs)) out.push(paragraf(runs, li, ctx, pertama ? hang : { indent: { left: ind } })); pertama = false; runs = []; };
            li.childNodes.forEach((x) => {
              if (x.nodeType === 1 && x.tagName === "TABLE") { tuang(); out.push(tabel(x, Object.assign({}, ctx, { lebar: ctx.lebar - ind, pxLebar: li.clientWidth, inden: ind })), parKecil(80)); }
              else kumpulRun({ childNodes: [x] }, runs); });
            tuang();
            return;
          }
          if (huruf && li.firstElementChild && li.firstElementChild.tagName === "SPAN") {
            kumpulRun(li.firstElementChild, runs);
            runs.push({ tab: true });
            const sisa = [...li.childNodes].filter((x) => x !== li.firstElementChild);
            kumpulRun({ childNodes: sisa }, runs);
          } else {
            const cs = getComputedStyle(li);
            runs.push({ teks: n.tagName === "OL" ? no++ + "." : "•", size: setPt(parseFloat(cs.fontSize)) }, { tab: true });
            kumpulRun(li, runs);
          }
          const ind = huruf ? 400 : Math.min(kiri, 500);
          out.push(paragraf(runs, li, ctx, { indent: { left: ind, hanging: ind }, tabStops: [{ type: D.TabStopType.LEFT, position: ind }] }));
        });
        return out;
      }

      function flexKeTabel(n, ctx) {
        const anak = [...n.children].filter((x) => !lewati(x));
        const pxTot = n.clientWidth || 1;
        const tot = Math.round(ctx.lebar * Math.min(1, pxTot / (ctx.pxLebar || pxTot)));
        let lebarKol = anak.map((a, i) => Math.max(i === 0 ? 400 : 200, Math.round(tot * a.offsetWidth / pxTot)));
        const sel = lebarKol.reduce((s, x) => s + x, 0);
        lebarKol[lebarKol.length - 1] += tot - sel;
        const cells = anak.map((a, i) => new D.TableCell({
          width: { size: lebarKol[i], type: D.WidthType.DXA },
          verticalAlign: D.VerticalAlign.TOP,
          borders: { top: TANPA, bottom: TANPA, left: TANPA, right: TANPA },
          margins: { top: 0, bottom: 0, left: 0, right: 60 },
          children: pastikan(blokSel(a, { lebar: lebarKol[i], pxLebar: a.clientWidth, sel: false })),
        }));
        return new D.Table({ width: { size: tot, type: D.WidthType.DXA }, columnWidths: lebarKol, layout: D.TableLayoutType.FIXED,
          borders: { top: TANPA, bottom: TANPA, left: TANPA, right: TANPA, insideHorizontal: TANPA, insideVertical: TANPA },
          rows: [new D.TableRow({ children: cells })] });
      }
      const blokSel = (el, ctx) => (el.tagName === "SPAN" || /^inline/.test(getComputedStyle(el).display)
        ? (isiRun(kumpulRun(el, [])) ? [paragraf(kumpulRun(el, []), el.parentElement, ctx)] : [])
        : blok(el, ctx));
      const pastikan = (arr) => (arr.length ? arr : [new D.Paragraph({ children: [] })]);

      function tabel(t, ctx) {
        const csT = getComputedStyle(t);
        const baris = [...t.rows].filter((r) => !lewati(r) && !(r.parentElement && lewati(r.parentElement)));
        const pxT = t.offsetWidth || 1;
        const tot = Math.round(ctx.lebar * Math.min(1, pxT / (ctx.pxLebar || pxT)));
        // kolom sebenarnya tiap sel: memperhitungkan rowspan (kepala tabel bertingkat, mis. "Pajak" di Telaah GU)
        const POS = new Map(), terisi = [];
        baris.forEach((r, y) => { let k = 0; [...r.cells].filter((c) => !lewati(c)).forEach((c) => {
          while ((terisi[y] || [])[k]) k++;
          POS.set(c, k);
          for (let i = 0; i < (c.rowSpan || 1); i++) for (let j = 0; j < (c.colSpan || 1); j++) (terisi[y + i] = terisi[y + i] || [])[k + j] = true;
          k += c.colSpan || 1; }); });
        // jumlah kolom & lebar dari baris yang tidak punya colspan
        const nKol = Math.max(1, ...baris.map((r) => [...r.cells].filter((c) => !lewati(c)).reduce((s, c) => s + (c.colSpan || 1), 0)));
        let acuan = baris.find((r) => { const cs = [...r.cells].filter((c) => !lewati(c)); return cs.length === nKol && cs.every((c) => (c.colSpan || 1) === 1); });
        let lebarKol = acuan ? [...acuan.cells].filter((c) => !lewati(c)).map((c) => c.offsetWidth) : Array(nKol).fill(1);
        const jml = lebarKol.reduce((s, x) => s + x, 0) || 1;
        const tegak = t.classList.contains("garis-tegak");   // hanya garis tegak & garis luar (tanpa garis mendatar antar baris)
        const bergaris = (c) => { if (tegak) return true; const cs = getComputedStyle(c); return cs.borderTopStyle !== "none" && parseFloat(cs.borderTopWidth) > 0 && !t.classList.contains("tanpa-garis"); };
        const adaGaris = baris.some((r) => [...r.cells].some(bergaris));
        // tabel label tanpa garis (Nama : …, Ditetapkan di : …): kolom label selebar teksnya, kolom terakhir sisanya
        const kolomTitikDua = nKol >= 3 && baris.every((r) => { const c = [...r.cells].filter((x) => !lewati(x)); return c.length < 2 || c[1].colSpan > 1 || /^\s*:?\s*$/.test(c[1].textContent); });
        // tabel tanda tangan (kolom sama lebar) bukan tabel label — lebar kolom mengikuti layar
        let skalaHuruf = ctx.skala || 0;
        const kolomTetap = t.classList.contains("kolom-tetap");   // lebar kolom persis seperti di layar
        const modeLabel = !kolomTetap && !adaGaris && nKol >= 3 && !t.classList.contains("ttd-surat") && (lebarKol[0] < jml * 0.35 || kolomTitikDua);
        if (modeLabel) {
          // lebar kolom = maks(lebar di layar, lebar teks terpanjang yang diukur dengan huruf Arial ukuran Word)
          // agar label tidak terpotong ("Ditetapka-n di") dan titik dua tetap lurus
          const k = f * 20;
          const butuh = (i) => Math.max(0, ...baris.map((r) => {
            const c = [...r.cells].filter((x) => !lewati(x));
            return c[i] && (c[i].colSpan || 1) === 1 ? ukurTeks(c[i]) : 0;
          })) + 150;
          const awal = lebarKol.slice(0, -1).map((x, i) => Math.max(150, Math.round(x * k), butuh(i)));
          // teks panjang (mis. nama sub-kegiatan di kepala kwitansi) turun baris: kolom terlebar disusutkan sampai lebar di layar agar tidak keluar kertas
          const bagi = (i) => Math.round(tot * lebarKol[i] / jml), akhir = lebarKol.length - 1;
          const akhirMin = nKol >= 5 ? Math.max(900, butuh(akhir), bagi(akhir)) : 900;
          const lebih = awal.reduce((s, x) => s + x, 0) + akhirMin - ctx.lebar, iL = awal.indexOf(Math.max(...awal));
          if (lebih > 0) awal[iL] = Math.max(Math.min(awal[iL], Math.round(bagi(iL) * 0.6)), awal[iL] - lebih);
          // tabel selebar halaman/sel: kolom terakhir mengisi sisa; tabel kecil: selebar isinya, dibatasi ruang yang tersedia
          const penuh = pxT >= (ctx.pxLebar || pxT) * 0.9;
          const sisaPenuh = (penuh ? tot : ctx.lebar) - awal.reduce((s, x) => s + x, 0);
          const sisaPas = Math.max(Math.round(lebarKol[lebarKol.length - 1] * k), butuh(lebarKol.length - 1));
          lebarKol = awal.concat([Math.max(900, penuh ? sisaPenuh : Math.min(sisaPenuh, sisaPas))]);
        } else {
          lebarKol = lebarKol.map((x) => Math.max(120, Math.round(tot * x / jml)));
          if (adaGaris && (nKol >= 12 || kolomTetap)) {
            // tabel lebar: tiap kolom minimal selebar kata terpanjangnya (agar "000000|5" / "BARAN|G" tidak terpotong),
            // kelebihan diambil dari kolom yang masih longgar
            const butuh = lebarKol.map((_, i) => Math.max(200, ...baris.map((r) => {
              const sel = [...r.cells].find((x) => POS.get(x) === i);
              return sel && (sel.colSpan || 1) === 1 ? ukurKata(sel) + 150 : 0;
            })));
            // kolom uraian (terlebar) boleh memenggal nomor SP2D yang panjang, supaya kolom angka & kode tetap utuh
            if (kolomTetap) { const iU = lebarKol.indexOf(Math.max(...lebarKol)); butuh[iU] = Math.min(butuh[iU], Math.round(lebarKol[iU] * 0.75)); }
            // kata-kata terpanjang pun tidak muat → perkecil huruf tabel ini (maks. 25%)
            const totButuh = butuh.reduce((s, x) => s + x, 0), pad = 150 * nKol;
            if (totButuh > tot) {
              skalaHuruf = Math.max(0.75, (tot - pad) / (totButuh - pad));
              for (let i = 0; i < butuh.length; i++) butuh[i] = Math.ceil((butuh[i] - 150) * skalaHuruf + 150);
            }
            let w = lebarKol.map((x, i) => Math.max(x, butuh[i]));
            const lebih = w.reduce((s, x) => s + x, 0) - tot;
            const longgar = w.map((x, i) => Math.max(0, x - butuh[i]));
            const totLonggar = longgar.reduce((s, x) => s + x, 0);
            if (lebih > 0 && totLonggar > 0) w = w.map((x, i) => Math.round(x - Math.min(1, lebih / totLonggar) * longgar[i]));
            const jmlW = w.reduce((s, x) => s + x, 0);
            if (jmlW > tot) w = w.map((x) => Math.floor(x * tot / jmlW)); // jaga-jaga: jangan pernah melebihi kertas
            const sisa = tot - w.reduce((s, x) => s + x, 0);
            if (sisa > 0) w = w.map((x) => x + Math.floor(sisa * x / tot));
            lebarKol = w;
          }
          lebarKol[lebarKol.length - 1] += tot - lebarKol.reduce((s, x) => s + x, 0);
        }
        const totTabel = lebarKol.reduce((s, x) => s + x, 0);
        const rows = baris.map((r) => {
          const cells = [...r.cells].filter((c) => !lewati(c)).map((c) => {
            const span = c.colSpan || 1, kol = POS.get(c);
            const w = lebarKol.slice(kol, kol + span).reduce((s, x) => s + x, 0);
            const garis = bergaris(c);
            const th = c.tagName === "TH";
            const csC = getComputedStyle(c);
            const vMid = th || csC.verticalAlign === "middle";
            return new D.TableCell({
              width: { size: w, type: D.WidthType.DXA },
              columnSpan: span > 1 ? span : undefined,
              rowSpan: c.rowSpan > 1 ? c.rowSpan : undefined,
              verticalAlign: csC.verticalAlign === "bottom" ? D.VerticalAlign.BOTTOM : vMid ? D.VerticalAlign.CENTER : D.VerticalAlign.TOP,
              borders: tegak ? { top: parseFloat(csC.borderTopWidth) > 0 ? GARIS : TANPA, bottom: parseFloat(csC.borderBottomWidth) > 0 ? GARIS : TANPA, left: GARIS, right: GARIS }
                : c.classList.contains("sel-gab") ? { top: GARIS, bottom: GARIS, left: TANPA, right: TANPA } : c.classList.contains("sel-gb") ? { top: TANPA, bottom: GARIS, left: TANPA, right: TANPA } : garis ? { top: GARIS, bottom: GARIS, left: GARIS, right: GARIS } : { top: TANPA, bottom: TANPA, left: TANPA, right: TANPA },
              shading: th && garis && !tegak ? { fill: "EDEDED", type: D.ShadingType.CLEAR, color: "auto" } : undefined,
              margins: garis ? { top: 25, bottom: 25, left: 70, right: 70 } : { top: 0, bottom: 0, left: 0, right: 90 },
              // tabel tanda tangan: semua barisnya "keep with next" agar jabatan & nama tidak terpisah halaman
              children: pastikan(blok(c, { lebar: w - (garis ? 140 : 90), pxLebar: c.clientWidth, sel: true, tahan: ctx.tahan || t.classList.contains("ttd-surat"), skala: skalaHuruf || undefined })),
            });
          });
          return new D.TableRow({ children: cells, tableHeader: r.parentElement && r.parentElement.tagName === "THEAD", cantSplit: true });
        });
        const kanan = csT.marginLeft !== "0px" && parseFloat(csT.marginLeft) > 2 && parseFloat(csT.marginRight) < 2;
        const tengah = parseFloat(csT.marginLeft) > 2 && Math.abs(parseFloat(csT.marginLeft) - parseFloat(csT.marginRight)) < 3;
        return new D.Table({
          width: { size: totTabel, type: D.WidthType.DXA }, columnWidths: lebarKol, indent: ctx.inden ? { size: ctx.inden, type: D.WidthType.DXA } : undefined,
          // tabel bergaris: Word boleh menyesuaikan lebar kolom agar kata tidak terpotong ("Tah-un"); tabel tata letak: tetap
          // tabel sangat lebar (≥ 12 kolom, mis. lampiran kendaraan): lebar tetap agar tidak keluar kertas
          layout: adaGaris && nKol < 12 && !kolomTetap ? D.TableLayoutType.AUTOFIT : D.TableLayoutType.FIXED,
          alignment: kanan ? D.AlignmentType.RIGHT : tengah ? D.AlignmentType.CENTER : undefined,
          borders: { top: TANPA, bottom: TANPA, left: TANPA, right: TANPA, insideHorizontal: TANPA, insideVertical: TANPA },
          rows,
        });
      }

      // dibaca dari kop yang tampil di lembar itu (nama dinas bisa berbeda menurut tanggal surat)
      function kop(n) {
        const jenis = n.dataset.kop || "", img = n.querySelector("img"), k1 = [...n.querySelectorAll(".k1")].map((x) => x.textContent), k3 = n.querySelector(".k3");
        const b = { pemda: k1[0] || "", opd: k1.slice(1), alamat: n.dataset.alamat || (k3 ? k3.innerText.replace(/\n/g, " ") : "") };
        const logo = img && dataGambar.get(img.getAttribute("src"));
        if (n.classList.contains("kop-gambar")) { const l = Math.min(703, Math.round(lebar / 15));
          return logo ? [new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 0, after: 160 }, children: [new D.ImageRun({ data: logo, transformation: { width: l, height: Math.round((l * img.naturalHeight) / (img.naturalWidth || 1)) } })] })] : []; }
        const lebarLogo = img && img.naturalWidth && !/logo-bs\.png/.test(img.getAttribute("src")) ? Math.min(125, Math.round((108 * img.naturalWidth) / img.naturalHeight)) : 93;
        if (jenis === "bupati") {
          const tengah = (anak, setelah) => new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 0, after: setelah, line: 240 }, children: anak });
          return (logo ? [tengah([new D.ImageRun({ data: logo, transformation: { width: 87, height: 95 } })], 40)] : []).concat([tengah([new D.TextRun({ text: b.pemda, bold: true, size: 30, font: "Arial" })], 160)]);
        }
        const p = (teks, tebal, ukuran, tambahan) => new D.Paragraph(Object.assign({
          alignment: D.AlignmentType.CENTER, indent: { firstLine: 1985 }, spacing: { before: 0, after: 0, line: 240 },
          children: [new D.TextRun({ text: teks, bold: tebal, size: ukuran, font: "Arial" })],
        }, tambahan || {}));
        const out = [b.pemda].concat(b.opd).map((t) => p(t, true, 30));
        if (logo) out[0] = new D.Paragraph({
          alignment: D.AlignmentType.CENTER, indent: { firstLine: 1985 }, spacing: { before: 0, after: 0, line: 240 },
          children: [
            new D.ImageRun({ data: logo, transformation: { width: lebarLogo, height: 108 },
              floating: { horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.COLUMN, offset: 196215 }, verticalPosition: { relative: D.VerticalPositionRelativeFrom.PARAGRAPH, offset: 30000 }, allowOverlap: true } }),
            new D.TextRun({ text: b.pemda, bold: true, size: 30, font: "Arial" }),
          ],
        });
        // kop pendek (Sekretariat Daerah): garis tetap di bawah logo
        const isiAlamat = barisAlamat(b.alamat || " ");
        while (out.length + isiAlamat.length < 5) isiAlamat.push(" ");
        const akhirKop = isiAlamat.pop();
        isiAlamat.forEach((t) => out.push(p(t, false, jenis === "setda" ? 20 : 22)));
        out.push(p(akhirKop, false, 22, { border: { bottom: { style: D.BorderStyle.THICK_THIN_SMALL_GAP, size: 24, space: 1, color: "auto" } } }));
        out.push(new D.Paragraph({ spacing: { before: 0, after: 60 }, children: [] }));
        return out;
      }

      const anak = blok(l, { lebar, pxLebar, sel: false });
      // Word selalu butuh paragraf setelah tabel terakhir; buat sekecil mungkin agar tidak memunculkan halaman kosong
      if (anak.length && anak[anak.length - 1] instanceof D.Table) anak.push(parKecil(20));
      return {
        properties: { page: { size: { width: F4.w, height: F4.h, orientation: lanskap ? D.PageOrientation.LANDSCAPE : D.PageOrientation.PORTRAIT }, margin: marg } },
        children: anak.length ? anak : [new D.Paragraph({ children: [] })],
      };
    }

    const doc = new D.Document({
      creator: K.namaAplikasi || "BERES",
      styles: { default: { document: { run: { font: "Arial", size: 22 } } } },
      sections: lembar.map(bangun),
    });
    return D.Packer.toBlob(doc);
  };

  // lembar: daftar elemen .lembar-cetak (atau wadah yang berisi lembar-lembar tersebut)
  App.keWord = async (nama, lembar, opsi) => {
    let ls = lembar;
    if (ls && !Array.isArray(ls)) ls = ls.classList && ls.classList.contains("lembar-cetak") ? [ls] : [...ls.querySelectorAll(".lembar-cetak")];
    ls = (ls || []).filter((x) => x.offsetParent !== null || x.getClientRects().length);
    if (!ls.length) return App.toast("Belum ada dokumen untuk diunduh.");
    App.toast("Menyiapkan file Word…", 2500);
    try {
      const blob = await App.buatDocx(ls, opsi);
      App.simpanBerkas(blob, (nama || "Dokumen") + ".docx");
    } catch (e) {
      console.error(e);
      App.toast("Gagal membuat file Word: " + e.message, 7000);
    }
  };
})();
