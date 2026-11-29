/* Modul: Cek Kesesuaian SPJ (Persediaan)
   Admin mengunggah SPJ Fungsional (LPJ SKPD) dan/atau LRA dari SIPD (Excel) — kapan saja, sebelum atau sesudah
   operator menginput. Aplikasi membandingkan realisasi rekening persediaan (5.1.02.01.001.000xx) dengan nilai
   Barang Masuk (pembelian) per sub-kegiatan & kelompok, untuk bulan itu dan s.d. bulan itu:
     ✅ sesuai (selisih ≤ Rp 1.000, pembulatan PPN) · ⚠ Barang Masuk kurang · ⬆ Barang Masuk lebih
   Unggah ulang file bulan yang sama = mengganti (id: fungsional_<TA>_<bulan>, lra_<TA>_<bulan>, lrasd_<TA>_<bulan>).
   Operator melihat sub-kegiatan bidangnya; unggah khusus Admin. */
App.daftarModul({
  id: "cek-realisasi",
  judul: "Cek Kesesuaian SPJ",
  ikon: "✅",
  koleksi: ["realisasi"],
  perTahun: true,
  async tampil(el) {
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, K = App.K, T = K.tahun, BLN = App.BULAN;
    const admin = App.adalahAdmin();
    let D = await P.muat();
    let R = await App.db.semua("realisasi").catch(() => []);
    const TOL = 1000;
    const rekKel = {};
    Object.entries(K.rekeningKelompok || {}).forEach(([kel, kode]) => { if (kode) rekKel[kode] = kel; });
    const urutKel = K.kelompok || [];
    const n = (v) => (Math.abs(Number(v) || 0) >= 0.5 ? App.rp(Math.round(v)) : "-");
    const uang = (v) => (typeof v === "number" ? v : App.angka(String(v || "").replace(/^Rp\s*/i, "").trim()));
    const fungTerakhir = R.filter((x) => x.jenis === "fungsional").map((x) => Number(x.bulan)).sort((a, b) => b - a)[0];
    const st = { bulan: fungTerakhir || App.bulanIni() };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("cek_realisasi") || "{}")); } catch (e) {}

    /* ---------- baca file Excel SIPD ---------- */
    async function bacaFile(f) {
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" });
      const teks = rows.slice(0, 12).map((r) => r.join(" ")).join(" ");
      if (/SPJ FUNGSIONAL|PERTANGGUNGJAWABAN/i.test(teks)) {
        const mB = teks.match(/Bulan\s*:\s*([A-Za-z]+)/i), mT = teks.match(/Tahun Anggaran\s*:\s*(\d{4})/i);
        const bulan = mB ? BLN.findIndex((b) => b.toLowerCase() === mB[1].toLowerCase()) + 1 : 0;
        const hdr = rows.findIndex((r) => String(r[0]).trim() === "Kode Rekening");
        if (hdr < 0 || !/Jumlah SPJ/i.test(String(rows[hdr][12]))) throw new Error("Susunan kolom SPJ Fungsional tidak dikenali.");
        const data = {};
        let sub = null;
        rows.slice(hdr + 1).forEach((r) => {
          const kode = String(r[0] || "").trim();
          if (/^\d\.\d{2}\.\d{2}\.\d\.\d{2}\.\d{4}$/.test(kode)) { sub = kode; return; }   // baris sub-kegiatan
          if (/^\d\.\d{2}\.\d{2}(\.\d\.\d{2})?$/.test(kode)) { sub = null; return; }       // program / kegiatan
          const kel = rekKel[kode];
          if (!sub || !kel) return;
          // bulan ini = LS Gaji + LS Barang & Jasa + UP/GU/TU (kolom 5, 8, 11); s.d. = kolom 13
          ((data[sub] = data[sub] || {})[kode] = { kel, pagu: uang(r[2]), bulan: uang(r[4]) + uang(r[7]) + uang(r[10]), sd: uang(r[12]) });
        });
        if (!bulan) throw new Error("Bulan laporan tidak terbaca.");
        return { jenis: "fungsional", tahun: Number(mT && mT[1]) || T, bulan, data };
      }
      if (/REALISASI ANGGARAN/i.test(teks)) {
        const mP = teks.match(/Periode:\s*(\d{4})-(\d{2})-\d{2}\s*s\.?\s*d\.?\s*(\d{4})-(\d{2})-\d{2}/i);
        if (!mP) throw new Error("Periode LRA tidak terbaca.");
        const dari = Number(mP[2]), sampai = Number(mP[4]);
        const data = {};
        rows.forEach((r) => { const kode = String(r[0] || "").trim(); if (rekKel[kode]) data[kode] = { kel: rekKel[kode], pagu: uang(r[2]), realisasi: uang(r[3]) }; });
        return { jenis: dari === sampai ? "lra" : "lrasd", tahun: Number(mP[1]) || T, bulan: sampai, dari, data };
      }
      throw new Error("Bukan file SPJ Fungsional / LRA SIPD (Excel).");
    }
    async function unggah(files) {
      const pesan = [];
      for (const f of files) {
        try {
          const H = await bacaFile(f);
          const p = App.pengguna || {}, o = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""), kini = new Date().toISOString();
          const d = Object.assign(H, { id: `${H.jenis}_${H.tahun}_${H.bulan}`, namaFile: f.name, _oleh: o, _waktu: kini });
          await App.db.simpan("realisasi", d);
          const nama = { fungsional: "SPJ Fungsional", lra: "LRA", lrasd: "LRA s.d." }[H.jenis];
          pesan.push("✅ " + f.name + ": " + nama + " " + BLN[H.bulan - 1] + " " + H.tahun + (H.tahun != T ? " (TA lain — buka TA " + H.tahun + ")" : "") +
            (H.jenis === "fungsional" ? " · " + Object.keys(H.data).length + " sub-kegiatan dengan belanja persediaan" : ""));
          if (H.tahun == T) st.bulan = H.bulan;
        } catch (x) { pesan.push("❌ " + f.name + ": " + x.message); }
      }
      App.db.lupakan("realisasi");
      R = await App.db.semua("realisasi").catch(() => []);
      App.toast(pesan.join("  "), 9000);
      gambar();
    }

    /* ---------- hitung kesesuaian bulan m ---------- */
    function hitung(m) {
      const fung = R.find((x) => x.jenis === "fungsional" && Number(x.bulan) === m);
      const kodeKe = {}; D.kegiatan.forEach((k) => { if (k.kode) kodeKe[k.kode] = k; });
      const masuk = {};   // masuk[kode sub][kelompok] = { b, sd }
      D.masuk.forEach((r) => {
        if (r.jenis === "Saldo awal" || !r.kegiatan || !D.petaKeg[r.kegiatan]) return;
        const b = Number(r.bulan) || 1;
        if (b > m) return;
        const kode = D.petaKeg[r.kegiatan].kode || r.kegiatan, kel = P.barangDari(D, r.barang).kelompok || "-";
        const x = ((masuk[kode] = masuk[kode] || {})[kel] = masuk[kode][kel] || { b: 0, sd: 0 });
        const v = (Number(r.jumlah) || 0) * (Number(r.harga) || 0);
        x.sd += v; if (b === m) x.b += v;
      });
      const subs = new Set(Object.keys(masuk).concat(fung ? Object.keys(fung.data).filter((s) => Object.values(fung.data[s]).some((e) => e.sd || e.bulan)) : []));
      const hasil = [];
      subs.forEach((kode) => {
        const k = kodeKe[kode] || { kode, nama: "(sub-kegiatan belum ada di aplikasi)" };
        if (!App.kegBoleh(k)) return;   // operator: hanya bidangnya (sub-kegiatan yang belum terdaftar dinilai dari kodenya)
        const kel = {};
        Object.values((fung && fung.data[kode]) || {}).forEach((e) => { const x = (kel[e.kel] = kel[e.kel] || { spjB: 0, spjSd: 0, mB: 0, mSd: 0 }); x.spjB += e.bulan; x.spjSd += e.sd; });
        Object.entries(masuk[kode] || {}).forEach(([kl, v]) => { const x = (kel[kl] = kel[kl] || { spjB: 0, spjSd: 0, mB: 0, mSd: 0 }); x.mB += v.b; x.mSd += v.sd; });
        const baris = Object.entries(kel).map(([kl, x]) => Object.assign({ kel: kl, selB: x.mB - x.spjB, selSd: x.mSd - x.spjSd }, x))
          .sort((a, b) => (urutKel.indexOf(a.kel) + 1 || 99) - (urutKel.indexOf(b.kel) + 1 || 99));
        const tot = baris.reduce((t, x) => { ["spjB", "spjSd", "mB", "mSd"].forEach((f) => (t[f] += x[f])); return t; }, { spjB: 0, spjSd: 0, mB: 0, mSd: 0 });
        const status = (sel) => (!fung ? "—" : Math.abs(sel) <= TOL ? "ok" : sel < 0 ? "kurang" : "lebih");
        baris.forEach((x) => (x.s = status(x.selSd)));
        const s = !fung ? "—" : baris.some((x) => x.s === "kurang") ? "kurang" : baris.some((x) => x.s === "lebih") ? "lebih" : "ok";
        hasil.push({ k, kode, bidang: App.bidangSubKeg(k), baris, tot, s });
      });
      return { fung, hasil };
    }

    const IKON = { ok: "✅ Sesuai", kurang: "⚠ Barang Masuk kurang", lebih: "⬆ Barang Masuk lebih", "—": "—" };
    function gambar() {
      try { sessionStorage.setItem("cek_realisasi", JSON.stringify(st)); } catch (e) {}
      const m = Number(st.bulan);
      const { fung, hasil } = hitung(m);
      const lra = R.find((x) => x.jenis === "lra" && Number(x.bulan) === m), lrasd = R.find((x) => x.jenis === "lrasd" && Number(x.bulan) === m);
      const urutB = (K.bidang || []).concat([...new Set(hasil.map((h) => h.bidang))].filter((b) => !(K.bidang || []).includes(b)));
      // status unggahan
      const info = (x, nama) => (x ? `✅ ${nama}: <b>${App.esc(x.namaFile || "")}</b> <span class="kecil">(${App.esc(App.waktu(x._waktu))}${x._oleh ? " · " + App.esc(x._oleh) : ""})</span>` : `⏳ ${nama}: <i>belum diunggah</i>`);
      // A. per bidang
      let tA = "";
      urutB.forEach((b) => {
        const hs = hasil.filter((h) => h.bidang === b);
        if (!hs.length) return;
        const c = (s) => hs.filter((h) => h.s === s).length;
        tA += `<tr${c("kurang") ? ' class="baris-merah"' : ""}><td>${App.esc(b)}</td><td class="angka">${hs.length}</td><td class="angka">${c("ok") || "-"}</td><td class="angka">${c("kurang") || "-"}</td><td class="angka">${c("lebih") || "-"}</td>
          <td class="angka">${n(hs.reduce((t, h) => t + h.tot.spjSd, 0))}</td><td class="angka">${n(hs.reduce((t, h) => t + h.tot.mSd, 0))}</td>
          <td><b>${!fung ? "—" : c("kurang") ? "⚠ Belum sesuai" : c("lebih") ? "⬆ Periksa" : "✅ Sesuai"}</b></td></tr>`;
      });
      // B. per sub-kegiatan & kelompok
      let tB = "";
      urutB.forEach((b) => {
        const hs = hasil.filter((h) => h.bidang === b).sort((x, y) => String(x.kode).localeCompare(String(y.kode), "id", { numeric: true }));
        if (!hs.length) return;
        tB += `<tr class="ctk-tebal"><td colspan="9">${App.esc(b)}</td></tr>`;
        hs.forEach((h) => {
          tB += `<tr class="ctk-tebal"><td>${App.esc(h.kode)} ${App.esc(h.k.nama || "")}</td><td class="angka">${n(h.tot.spjB)}</td><td class="angka">${n(h.tot.mB)}</td><td class="angka">${n(h.tot.spjSd)}</td><td class="angka">${n(h.tot.mSd)}</td>
            <td class="angka">${n(h.tot.mSd - h.tot.spjSd)}</td><td colspan="2"></td><td>${IKON[h.s]}</td></tr>`;
          h.baris.forEach((x) => {
            tB += `<tr><td class="ctk-isi1 kecil">${App.esc((K.rekeningKelompok || {})[x.kel] || "")} ${App.esc(x.kel)}</td><td class="angka">${n(x.spjB)}</td><td class="angka">${n(x.mB)}</td><td class="angka">${n(x.spjSd)}</td><td class="angka">${n(x.mSd)}</td>
              <td class="angka"${x.s === "kurang" ? ' style="color:var(--bahaya)"' : ""}>${n(x.selSd)}</td><td class="angka kecil">${n(x.selB)}</td><td></td><td class="kecil">${IKON[x.s]}</td></tr>`;
          });
        });
      });
      // C. tingkat OPD: LRA vs SPJ Fungsional vs Barang Masuk (per kelompok)
      let tC = "";
      if (admin && (lra || lrasd || fung)) {
        const kels = urutKel.filter((k) => Object.values(rekKel).includes(k));
        const sumFung = (kel, f) => (fung ? Object.values(fung.data).reduce((t, s) => t + Object.values(s).filter((e) => e.kel === kel).reduce((a, e) => a + e[f], 0), 0) : 0);
        const sumMasuk = (kel, f) => hasil.reduce((t, h) => t + h.baris.filter((x) => x.kel === kel).reduce((a, x) => a + x[f], 0), 0);
        const lraK = (x, kel) => (x ? Object.values(x.data).filter((e) => e.kel === kel).reduce((a, e) => a + e.realisasi, 0) : null);
        kels.forEach((kel) => {
          const a = lraK(lra, kel), b2 = lraK(lrasd, kel);
          tC += `<tr><td>${App.esc((K.rekeningKelompok || {})[kel] || "")}</td><td>${App.esc(kel)}</td><td class="angka">${a == null ? "-" : n(a)}</td><td class="angka">${n(sumFung(kel, "bulan"))}</td><td class="angka">${n(sumMasuk(kel, "mB"))}</td>
            <td class="angka">${b2 == null ? "-" : n(b2)}</td><td class="angka">${n(sumFung(kel, "sd"))}</td><td class="angka">${n(sumMasuk(kel, "mSd"))}</td></tr>`;
        });
      }
      el.querySelector(".wadah-cetak").innerHTML = `
        <div class="kartu tak-cetak"><div class="kecil">${info(fung, "SPJ Fungsional " + BLN[m - 1])}<br>${info(lra, "LRA " + BLN[m - 1])}<br>${info(lrasd, "LRA s.d. " + BLN[m - 1])}</div></div>
        <section class="lembar-cetak" data-nama="Kesesuaian">
          <div class="ctk-judul">CEK KESESUAIAN BARANG MASUK PERSEDIAAN DENGAN SPJ FUNGSIONAL<br>BULAN ${App.esc(BLN[m - 1].toUpperCase())} ${T}</div>
          ${!fung ? `<div class="pita">SPJ Fungsional ${App.esc(BLN[m - 1])} belum diunggah${admin ? " — klik “⤒ Unggah SPJ Fungsional / LRA”" : " (menunggu Admin)"}. Kolom SPJ masih kosong.</div>` : ""}
          <p class="kecil"><b>A. Ringkasan per bidang</b> (status menurut nilai s.d. ${App.esc(BLN[m - 1])})</p>
          <table class="ctk-tabel"><thead><tr><th>Bidang</th><th>Sub-kegiatan</th><th>✅ Sesuai</th><th>⚠ Kurang</th><th>⬆ Lebih</th><th>SPJ s.d. (Rp)</th><th>Barang Masuk s.d. (Rp)</th><th>Status</th></tr></thead>
            <tbody>${tA || '<tr><td colspan="8" class="kosong">Belum ada realisasi / barang masuk persediaan.</td></tr>'}</tbody></table>
          <p class="kecil" style="margin-top:12px"><b>B. Per sub-kegiatan &amp; kelompok persediaan</b></p>
          <table class="ctk-tabel"><thead>
            <tr><th rowspan="2">Sub-kegiatan / rekening</th><th colspan="2">Bulan ${App.esc(BLN[m - 1])}</th><th colspan="2">S.d. ${App.esc(BLN[m - 1])}</th><th rowspan="2">Selisih s.d.<br><span style="font-weight:normal;font-size:9px">(Masuk − SPJ)</span></th><th rowspan="2">Selisih bulan ini</th><th rowspan="2"></th><th rowspan="2">Status</th></tr>
            <tr><th>SPJ (Rp)</th><th>Barang Masuk (Rp)</th><th>SPJ (Rp)</th><th>Barang Masuk (Rp)</th></tr></thead>
            <tbody>${tB || '<tr><td colspan="9" class="kosong">-</td></tr>'}</tbody></table>
          ${tC ? `<p class="kecil" style="margin-top:12px"><b>C. Tingkat OPD per rekening</b> (LRA, SPJ Fungsional, Barang Masuk)</p>
          <table class="ctk-tabel"><thead><tr><th rowspan="2">Kode Rekening</th><th rowspan="2">Kelompok</th><th colspan="3">Bulan ${App.esc(BLN[m - 1])}</th><th colspan="3">S.d. ${App.esc(BLN[m - 1])}</th></tr>
            <tr><th>LRA</th><th>SPJ Fungsional</th><th>Barang Masuk</th><th>LRA s.d.</th><th>SPJ Fungsional</th><th>Barang Masuk</th></tr></thead><tbody>${tC}</tbody></table>` : ""}
          <div class="ctk-catatan">SPJ = realisasi rekening persediaan (LS Barang &amp; Jasa + UP/GU/TU) dari SPJ Fungsional. Barang Masuk = pembelian di aplikasi (jumlah × harga termasuk PPN, tanpa saldo awal). ✅ selisih ≤ Rp ${App.rp(TOL)} (pembulatan PPN) · ⚠ Barang Masuk lebih kecil dari SPJ: ada pembelian yang belum diinput · ⬆ Barang Masuk lebih besar: cek salah sub-kegiatan / harga, atau SPJ menyusul.</div>
        </section>`;
      document.getElementById("kop-cetak").innerHTML = "";
    }

    async function keExcel() {
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
      const s = el.querySelector(".lembar-cetak");
      const ws = XLSX.utils.aoa_to_sheet(s.querySelector(".ctk-judul").innerText.split("\n").map((x) => [x]));
      [...s.children].forEach((c) => {
        if (c.tagName === "P") XLSX.utils.sheet_add_aoa(ws, [[], [c.innerText]], { origin: -1 });
        else if (c.classList.contains("ctk-tabel")) XLSX.utils.sheet_add_dom(ws, c, { origin: -1, raw: true });
      });
      ws["!cols"] = [{ wch: 55 }].concat(Array(8).fill({ wch: 16 }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Kesesuaian");
      XLSX.writeFile(wb, "Cek Kesesuaian SPJ " + BLN[st.bulan - 1] + " " + T + ".xlsx");
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 8mm 10mm; } .baris-merah td { background: #fdecea; }</style>
      <h1>Cek Kesesuaian SPJ</h1>
      <p class="ket">Membandingkan realisasi belanja persediaan di SPJ Fungsional / LRA (SIPD) dengan Barang Masuk yang diinput, per sub-kegiatan dan kelompok. ${admin ? "Unggah file Excel dari SIPD kapan saja — sebelum atau sesudah operator menginput; unggah ulang bulan yang sama akan mengganti." : "File SPJ diunggah oleh Admin; Anda melihat sub-kegiatan bidang Anda."}</p>
      ${App.pitaBidang()}
      <div class="kartu tak-cetak"><div class="baris-alat">
        <label>Bulan <select class="c-bulan">${App.pilihanBulan().map((b) => `<option value="${b.nilai}"${b.nilai == st.bulan ? " selected" : ""}>${b.label}${R.some((x) => x.jenis === "fungsional" && Number(x.bulan) === b.nilai) ? " ✓" : ""}</option>`).join("")}</select></label>
        ${admin ? '<button class="tombol utama" data-unggah>⤒ Unggah SPJ Fungsional / LRA (Excel)</button><input type="file" accept=".xlsx,.xls" multiple hidden>' : ""}
        <button class="tombol" data-cetak>🖨 Cetak</button>
        <button class="tombol" data-excel>⤓ Excel</button>
      </div></div>
      <div class="wadah-cetak"></div>`;
    el.querySelector(".c-bulan").onchange = (e) => { st.bulan = Number(e.target.value); gambar(); };
    if (admin) {
      const f = el.querySelector('input[type="file"]');
      el.querySelector("[data-unggah]").onclick = () => f.click();
      f.onchange = async () => { const fs = [...f.files]; f.value = ""; if (fs.length) await unggah(fs); };
    }
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-excel]").onclick = () => keExcel().catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
    gambar();
  },
});
