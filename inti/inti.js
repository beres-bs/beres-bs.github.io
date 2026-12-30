/* =====================================================================
   INTI APLIKASI — kerangka, login, hak akses, menu, penyimpanan data.
   File ini jarang perlu diubah. Fitur baru dibuat sebagai MODUL
   di folder "modul" (lihat modul/_contoh.js).
   ===================================================================== */
(function () {
  "use strict";
  const K = window.KONFIG || {};
  const App = (window.App = { modul: {}, K: K });

  /* ------------------------------------------------------------------
     ALAT BANTU
     ------------------------------------------------------------------ */
  App.esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  App.rp = (n) => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("id-ID");
  App.angka = (v) => {
    // menerima "38.850", "38850", "38.850,5", 38850
    if (typeof v === "number") return v;
    let s = String(v || "").trim().replace(/\s/g, "");
    if (!s) return 0;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const n = Number(s);
    return isNaN(n) ? 0 : n;
  };
  App.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  App.BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  App.pilihanBulan = () => App.BULAN.map((b, i) => ({ nilai: i + 1, label: b }));
  App.bulanIni = () => new Date().getMonth() + 1;
  App.waktu = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return isNaN(d) ? iso : d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  let toastTimer;
  App.toast = (pesan, lama) => {
    const el = document.getElementById("toast");
    el.textContent = pesan;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), lama || 3000);
  };

  const skripMuat = {};   // satu janji per file: pemanggil kedua ikut menunggu sampai file benar-benar selesai dimuat
  App.muatSkrip = (src) => skripMuat[src] || (skripMuat[src] =
    new Promise((ok, gagal) => {
      const s = document.createElement("script");
      // file aplikasi sendiri diberi ?v=VERSI (index.html) supaya sesudah pembaruan tidak tercampur file lama dari cache
      s.src = !/^https?:/i.test(src) && window.BERES_VERSI ? src + (src.includes("?") ? "&" : "?") + "v=" + encodeURIComponent(window.BERES_VERSI) : src;
      s.dataset.src = src;
      s.onload = () => ok();
      s.onerror = () => { s.remove(); delete skripMuat[src]; gagal(new Error("Gagal memuat " + src)); };
      document.head.appendChild(s);
    }));

  // unduh file (Blob / teks) — App.unduh(namaFile, isi, tipe); App.unduh("pdf"|"excel", wadah, nama) = unduh seperti cetakan (lihat di bawah)
  App.unduhFile = (namaFile, isi, tipe) => {
    const blob = isi instanceof Blob ? isi : new Blob([isi], { type: tipe || "application/octet-stream" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = namaFile;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };

  // Ekspor ke Excel. lembar = [{ nama: "Rekap", baris: [[...],[...]] }, ...]
  App.keExcel = async (namaFile, lembar) => {
    await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
    const wb = XLSX.utils.book_new();
    lembar.forEach((l) => {
      const ws = XLSX.utils.aoa_to_sheet(l.baris);
      if (l.lebar) ws["!cols"] = l.lebar.map((w) => ({ wch: w }));
      XLSX.utils.book_append_sheet(wb, ws, l.nama.replace(/[:\\\/?*\[\]]/g, " ").slice(0, 31));
    });
    XLSX.writeFile(wb, namaFile);
  };

  /* Format Excel ISIAN yang rapi (ExcelJS) — dipakai semua "⤓ Format Excel" yang diisi lalu diunggah kembali.
     - Baris judul, kotak isian di atas tabel (mis. NOMOR / TANGGAL SK), keterangan warna.
     - Baris "sumber" di atas judul kolom: dari mana isi kolom itu dan boleh diubah atau tidak.
     - Warna kolom: kunci (abu, jangan diubah) · lihat (biru, dari KIB/sumber lain) · isi (kuning) ·
       pegawai (hijau, pilih dari daftar) · otomatis (hijau muda, rumus mengikuti pegawai yang dipilih).
     - Pilihan (dropdown) dari lembar tersembunyi "Pilihan"; daftar pegawai di lembar "Daftar Pegawai".
     o = { namaFile, lembar, judul: [teks], atas: [[label, nilai]], kolom: [{ judul, lebar, jenis, sumber, pilihan, teks, angka, dari }],
           baris: [[nilai]], kosong: n, pegawai: [{ nama, nip, pangkat, jabatan, bidang }], petunjuk: [teks] }
     kolom.dari (jenis "otomatis"): "nip" | "pangkat" | "jabatan" | "bidang" — diambil dari pegawai di kolom jenis "pegawai". */
  App.formatIsianExcel = async (o) => {
    await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js");
    const wb = new ExcelJS.Workbook();
    const WARNA = { kunci: "FFE7E6E6", lihat: "FFDDEBF7", isi: "FFFFF2CC", pegawai: "FFC6E0B4", otomatis: "FFE2EFDA" };
    const KET = { kunci: "Jangan diubah — kunci pencocokan", lihat: "Hanya dilihat", isi: "Isi / perbaiki di sini", pegawai: "Pilih dari Daftar Pegawai (klik ▼)", otomatis: "Otomatis dari Daftar Pegawai" };
    const ARTI = { kunci: "abu-abu = jangan diubah (dipakai mencocokkan data)", lihat: "biru = hanya dilihat (diambil dari KIB B / data aplikasi)", isi: "kuning = isi atau perbaiki di sini",
      pegawai: "hijau = pilih nama dari Daftar Pegawai (klik panah ▼ di sel; boleh juga diketik)", otomatis: "hijau muda = terisi otomatis mengikuti nama yang dipilih (boleh ditimpa bila pegawai tidak ada di daftar)" };
    const isiWarna = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
    const garis = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
    const huruf = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
    const kutip = (s) => '"' + String(s == null ? "" : s).replace(/"/g, '""') + '"';
    const K0 = o.kolom, n = K0.length;
    const ws = wb.addWorksheet(String(o.lembar || "Isian").slice(0, 31), { pageSetup: { paperSize: 14, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    ws.columns = K0.map((k) => ({ width: k.lebar || 14 }));
    let r = 1;
    const barisPenuh = (teks, font, tinggi) => {
      ws.mergeCells(r, 1, r, n);
      const c = ws.getCell(r, 1); c.value = teks; c.font = Object.assign({ name: "Arial", size: 10 }, font || {}); c.alignment = { vertical: "middle", wrapText: true };
      if (tinggi) ws.getRow(r).height = tinggi;
      r++;
    };
    (o.judul || []).forEach((t, i) => barisPenuh(t, i === 0 ? { bold: true, size: 12 } : { bold: true }));
    // kotak isian di atas tabel: label (kolom A–B) + nilai (kolom C–F, kuning, teks)
    (o.atas || []).forEach(([label, nilai]) => {
      const akhirNilai = Math.min(n, 6);
      ws.mergeCells(r, 1, r, 2); ws.mergeCells(r, 3, r, akhirNilai);
      const a = ws.getCell(r, 1), b = ws.getCell(r, 3);
      a.value = label; a.font = { name: "Arial", size: 10, bold: true };
      b.value = nilai == null ? "" : String(nilai); b.numFmt = "@"; b.font = { name: "Arial", size: 10 }; b.fill = isiWarna(WARNA.isi); b.border = garis;
      r++;
    });
    // keterangan warna (hanya jenis yang dipakai)
    const dipakai = [...new Set(K0.map((k) => k.jenis || "isi"))];
    r++;
    dipakai.forEach((j) => {
      const c = ws.getCell(r, 1); c.fill = isiWarna(WARNA[j]); c.border = garis;
      ws.mergeCells(r, 2, r, n);
      const t = ws.getCell(r, 2); t.value = "Warna " + ARTI[j]; t.font = { name: "Arial", size: 9, italic: true };
      r++;
    });
    r++;
    // baris sumber + judul kolom
    const rSumber = r, rJudul = r + 1;
    K0.forEach((k, i) => {
      const s = ws.getCell(rSumber, i + 1);
      s.value = k.sumber || KET[k.jenis || "isi"]; s.font = { name: "Arial", size: 8, italic: true, color: { argb: "FF404040" } };
      s.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; s.fill = isiWarna(WARNA[k.jenis || "isi"]); s.border = garis;
      const h = ws.getCell(rJudul, i + 1);
      h.value = k.judul; h.font = { name: "Arial", size: 10, bold: true }; h.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      h.fill = isiWarna("FFD9D9D9"); h.border = garis;
    });
    ws.getRow(rSumber).height = 34; ws.getRow(rJudul).height = 34;
    // lembar Daftar Pegawai (untuk pilihan nama) & lembar Pilihan (tersembunyi)
    const peg = (o.pegawai || []).filter((p) => p && p.nama);
    const iPeg = K0.findIndex((k) => k.jenis === "pegawai");
    let wsP = null;
    if (peg.length && iPeg >= 0) {
      wsP = wb.addWorksheet("Daftar Pegawai");
      wsP.columns = [{ width: 40 }, { width: 22 }, { width: 28 }, { width: 45 }, { width: 30 }];
      const hp = wsP.getRow(1);
      ["NAMA", "NIP", "PANGKAT / GOL.", "JABATAN", "BIDANG"].forEach((t, i) => { const c = hp.getCell(i + 1); c.value = t; c.font = { name: "Arial", size: 10, bold: true }; c.fill = isiWarna(WARNA.pegawai); c.border = garis; });
      peg.forEach((p, i) => {
        const row = wsP.getRow(i + 2);
        [p.nama, p.nip, [p.pangkat, p.golongan].filter(Boolean).join(" / "), p.jabatan, p.bidang].forEach((v, j) => { const c = row.getCell(j + 1); c.value = v == null ? "" : String(v); c.numFmt = "@"; c.font = { name: "Arial", size: 10 }; c.border = garis; });
      });
      wsP.views = [{ state: "frozen", ySplit: 1 }];
    }
    const KOL_PEG = { nama: "A", nip: "B", pangkat: "C", jabatan: "D", bidang: "E" };
    const cariPeg = (nama) => peg.find((p) => String(p.nama).trim() === String(nama || "").trim());
    let wsL = null, nL = 0;
    const rentangPilihan = (list) => {
      if (!wsL) { wsL = wb.addWorksheet("Pilihan", { state: "hidden" }); }
      nL++;
      list.forEach((v, i) => { wsL.getCell(i + 1, nL).value = String(v); });
      return "Pilihan!$" + huruf(nL) + "$1:$" + huruf(nL) + "$" + Math.max(1, list.length);
    };
    const validasi = K0.map((k) => {
      if (k.jenis === "pegawai" && wsP) return { type: "list", allowBlank: true, formulae: ["'Daftar Pegawai'!$A$2:$A$" + (peg.length + 1)], showErrorMessage: true, errorStyle: "warning",
        errorTitle: "Nama tidak ada di Daftar Pegawai", error: "Nama ini tidak ada di Daftar Pegawai aplikasi. Klik Yes untuk tetap memakainya (isi NIP & jabatan sendiri), atau No untuk memilih dari daftar." };
      if (Array.isArray(k.pilihan) && k.pilihan.length) return { type: "list", allowBlank: true, formulae: [rentangPilihan(k.pilihan)], showErrorMessage: true, errorStyle: "warning",
        errorTitle: "Di luar pilihan", error: "Isian ini tidak ada di daftar pilihan. Klik Yes untuk tetap memakainya." };
      return null;
    });
    // baris data + baris kosong tambahan
    const semua = (o.baris || []).concat(Array.from({ length: Math.max(0, o.kosong || 0) }, () => null));
    semua.forEach((nilai, x) => {
      const rr = rJudul + 1 + x;
      const row = ws.getRow(rr);
      K0.forEach((k, i) => {
        const c = row.getCell(i + 1);
        let v = nilai ? nilai[i] : i === 0 ? x + 1 : "";
        if (k.jenis === "otomatis" && k.dari && wsP) {
          const namaSel = nilai ? nilai[iPeg] : "";
          const p = cariPeg(namaSel);
          const lama = v == null ? "" : v;
          c.value = { formula: "IF($" + huruf(iPeg + 1) + rr + '="","",IFERROR(INDEX(\'Daftar Pegawai\'!$' + KOL_PEG[k.dari] + ":$" + KOL_PEG[k.dari] + ",MATCH($" + huruf(iPeg + 1) + rr + ",'Daftar Pegawai'!$A:$A,0))," + kutip(lama) + "))",
            result: p ? String(k.dari === "pangkat" ? [p.pangkat, p.golongan].filter(Boolean).join(" / ") : p[k.dari] || "") : String(lama) };
        } else c.value = v == null || v === "" ? null : v;
        c.font = { name: "Arial", size: 10 }; c.border = garis; c.fill = isiWarna(WARNA[k.jenis || "isi"]);
        c.alignment = { vertical: "top", wrapText: true };
        if (k.teks) c.numFmt = "@";
        if (k.angka) c.numFmt = "#,##0";
        if (validasi[i]) c.dataValidation = validasi[i];
      });
    });
    ws.views = [{ state: "frozen", ySplit: rJudul, xSplit: o.bekuKolom || 0 }];
    ws.autoFilter = { from: { row: rJudul, column: 1 }, to: { row: rJudul, column: n } };
    ws.pageSetup.printTitlesRow = rSumber + ":" + rJudul;
    if (o.petunjuk && o.petunjuk.length) {
      const wsT = wb.addWorksheet("Petunjuk");
      wsT.columns = [{ width: 135 }];
      o.petunjuk.forEach((t, i) => { const c = wsT.getCell(i + 1, 1); c.value = t; c.font = { name: "Arial", size: i ? 10 : 12, bold: !i }; c.alignment = { wrapText: true, vertical: "top" }; });
    }
    wb.calcProperties.fullCalcOnLoad = true;
    const buf = await wb.xlsx.writeBuffer();
    App.unduh(o.namaFile, new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  };

  // Tombol mata di setiap kolom kata sandi: klik untuk menampilkan / menyembunyikan
  App.pasangMata = (wadah) => {
    (wadah || document).querySelectorAll('input[type="password"]').forEach((inp) => {
      if (inp.dataset.mata) return;
      inp.dataset.mata = "1";
      const bungkus = document.createElement("span");
      bungkus.className = "sandi-bungkus";
      inp.parentNode.insertBefore(bungkus, inp);
      bungkus.appendChild(inp);
      const t = document.createElement("button");
      t.type = "button";
      t.className = "sandi-mata";
      t.title = "Tampilkan kata sandi";
      t.setAttribute("aria-label", "Tampilkan kata sandi");
      t.textContent = "👁";
      t.onclick = () => {
        const tampil = inp.type === "password";
        inp.type = tampil ? "text" : "password";
        t.textContent = tampil ? "🙈" : "👁";
        t.title = tampil ? "Sembunyikan kata sandi" : "Tampilkan kata sandi";
        t.setAttribute("aria-label", t.title);
        inp.focus();
      };
      bungkus.appendChild(t);
    });
  };

  // Kendaraan dinas di KIB B: kode Alat Angkutan (1.3.2.02…) atau nomor polisi terisi.
  // Kendaraan tidak masuk KIR (bukan barang ruangan); dikelola di menu Pemegang Barang → Kendaraan Dinas.
  App.nopolBersih = (s) => String(s || "").replace(/^[\s\-–]+/, "").trim();
  App.adalahKendaraan = (b) => !!b && (/^1\.3\.2\.02\b/.test(String(b.kode || "").trim()) || /[A-Za-z]{1,2}\s*\d{1,4}/.test(App.nopolBersih(b.noPolisi)));
  // Laptop / notebook: kode BMD 1.3.2.10.01.02.002 (Lap Top) / .003 (Note Book), atau namanya
  App.adalahLaptop = (b) => !!b && !App.adalahKendaraan(b) &&
    (/^1\.3\.2\.10\.01\.02\.00[23]\b/.test(String(b.kode || "").trim()) || /lap\s*top|note\s*book|net\s*book|ultrabook|macbook|chromebook/i.test(String(b.nama || "") + " " + String(b.merk || "")));
  // Komputer meja (PC): kode BMD 1.3.2.10.01.02.001 (P.C Unit / Komputer PC), atau nama "Personal Computer" (di KIB ada yang berkode lain)
  App.adalahPC = (b) => !!b && !App.adalahKendaraan(b) && !App.adalahLaptop(b) &&
    (/^1\.3\.2\.10\.01\.02\.001\b/.test(String(b.kode || "").trim()) || /personal\s*computer|p\.?\s*c\.?\s*unit|komputer\s*p\.?\s*c\b/i.test(String(b.nama || "")));
  // barang yang dikelola di tab "Laptop & PC" menu Pemegang Barang
  App.adalahKomputerPegang = (b) => App.adalahLaptop(b) || App.adalahPC(b);

  /* ---------- MASA BERLAKU & RIWAYAT DATA (Penandatangan, Pegawai; nanti juga SPJ) ----------
     r.berlakuMulai / r.berlakuSampai (YYYY-MM-DD, boleh kosong) = masa jabatan / masa tugas orang itu.
     r.riwayatData = [{ sampai, data: { nama, jabatan, nip, pangkat, … }, oleh, waktu }] = isian LAMA yang berlaku
       sampai tanggal "sampai" (ganti gelar, pangkat, jabatan). Dokumen bertanggal ≤ "sampai" memakai isian lama itu.
     Cetakan memanggil App.versiPada(daftar, tanggalDokumen): isian & status aktif disesuaikan dengan tanggal itu,
     sehingga cetak ulang dokumen 2026 di tahun 2027 tetap memakai nama / gelar / jabatan / pejabat 2026. */
  App.TIDAK_AKTIF = ["Tidak aktif", "Pindah / pensiun"];
  App.isoLokal = (d) => { d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  App.geserHari = (iso, n) => { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return App.isoLokal(d); };
  // tanggal acuan bila dokumen tidak punya tanggal: TA lalu → 31 Desember TA itu; TA berjalan → hari ini; TA depan → 1 Januari
  App.tglAcuan = (tahun) => { const T = Number(tahun || App.K.tahun), kini = App.isoLokal(), th = Number(kini.slice(0, 4)); return !T || T === th ? kini : T < th ? T + "-12-31" : T + "-01-01"; };
  App.berlakuPada = (r, tgl) => {
    if (!r) return false;
    tgl = tgl || App.tglAcuan();
    if (r.berlakuMulai && tgl < r.berlakuMulai) return false;
    if (r.berlakuSampai) return tgl <= r.berlakuSampai;
    return !App.TIDAK_AKTIF.includes(r.aktif);
  };
  App.dataPada = (r, tgl) => {
    if (!r || !Array.isArray(r.riwayatData) || !r.riwayatData.length) return r;
    tgl = tgl || App.tglAcuan();
    const e = r.riwayatData.filter((x) => x && x.sampai && tgl <= x.sampai).sort((a, b) => (a.sampai < b.sampai ? -1 : 1))[0];
    return e ? Object.assign({}, r, e.data) : r;
  };
  // daftar (penandatangan / pegawai) seperti keadaannya pada tanggal tgl; tidak = isian "aktif" untuk yang tidak berlaku
  App.versiPada = (list, tgl, tidak) => (list || []).map((r) => {
    const d = App.dataPada(r, tgl), ok = App.berlakuPada(r, tgl);
    const aktif = ok ? (App.TIDAK_AKTIF.includes(r.aktif) || !r.aktif ? "Aktif" : r.aktif) : App.TIDAK_AKTIF.includes(r.aktif) ? r.aktif : tidak || "Tidak aktif";
    return d === r && aktif === r.aktif ? r : Object.assign({}, d, { aktif });
  });
  const tglPendek = (iso) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "");
  // teks kolom "Masa berlaku" di tabel
  App.teksMasaBerlaku = (r) => {
    const a = r.berlakuMulai ? "mulai " + tglPendek(r.berlakuMulai) : "", b = r.berlakuSampai ? "s.d. " + tglPendek(r.berlakuSampai) : "";
    const n = Array.isArray(r.riwayatData) ? r.riwayatData.length : 0;
    return [[a, b].filter(Boolean).join(" "), n ? "🕘 " + n + " data lama" : ""].filter(Boolean).join(" · ");
  };
  // "Ganti data mulai tanggal": isian sekarang disimpan sebagai riwayat (berlaku s.d. sehari sebelum tanggal), lalu diganti
  App.gantiDataMulai = async (koleksi, r, kolom) => {
    const rw = (Array.isArray(r.riwayatData) ? r.riwayatData : []).slice().sort((a, b) => (a.sampai < b.sampai ? -1 : 1));
    const isian = [
      { id: "info", label: "Cara kerja", tipe: "info", nilai: "Isian <b>sekarang</b> disimpan sebagai data lama yang berlaku sampai sehari sebelum tanggal di bawah. " +
        "Dokumen bertanggal sebelum itu (mis. cetak ulang SPJ / laporan tahun lalu) tetap memakai data lama; dokumen sesudahnya memakai data baru." },
      { id: "mulai", label: "Data baru berlaku mulai tanggal", tipe: "date", nilai: App.isoLokal() },
    ].concat(kolom.map((k) => ({ id: "k_" + k.key, label: k.label + " (baru)", nilai: r[k.key] == null ? "" : String(r[k.key]), petunjuk: "Sekarang: " + (r[k.key] || "-") })));
    if (rw.length) isian.push({ id: "hapusRw", label: "Data lama yang tersimpan (centang untuk MENGHAPUS bila salah isi)", tipe: "centang", nilai: [],
      pilihan: rw.map((e) => ({ nilai: e.sampai, ket: "berlaku s.d. " + tglPendek(e.sampai) + " — " + kolom.map((k) => e.data[k.key]).filter(Boolean).join(" · ") })) });
    const h = await App.formDialog("🕘 Ganti data mulai tanggal — " + (r.nama || ""), isian, "Simpan");
    if (!h) return false;
    let riwayat = rw.filter((e) => !(h.hapusRw || []).includes(e.sampai));
    const baru = {}; kolom.forEach((k) => (baru[k.key] = h["k_" + k.key]));
    const berubah = kolom.some((k) => String(r[k.key] == null ? "" : r[k.key]) !== baru[k.key]);
    if (berubah) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(h.mulai || "")) { alert("Isi tanggal mulai berlaku."); return false; }
      const sampai = App.geserHari(h.mulai, -1);
      // ⚠ tanggal bertabrakan dengan data lama / di luar masa jabatan
      if (riwayat.some((e) => e.sampai >= sampai)) { alert("⚠ Tanggal bertabrakan dengan data lama.\n\nData lama terakhir berlaku s.d. " + tglPendek(riwayat[riwayat.length - 1].sampai) + ", jadi data baru harus mulai sesudah tanggal itu.\nPeriksa lagi tanggalnya (atau centang data lama yang salah untuk dihapus)."); return false; }
      if (r.berlakuMulai && h.mulai <= r.berlakuMulai) { alert("⚠ Tanggal mulai (" + tglPendek(h.mulai) + ") tidak sesudah awal masa jabatan / tugas (" + tglPendek(r.berlakuMulai) + ").\n\nBila memang salah isi sejak awal, pakai tombol Ubah (koreksi)."); return false; }
      if (r.berlakuSampai && h.mulai > r.berlakuSampai && !confirm("⚠ Tanggal mulai (" + tglPendek(h.mulai) + ") sesudah akhir masa jabatan / tugas (" + tglPendek(r.berlakuSampai) + ").\nData baru tidak akan terpakai di dokumen mana pun.\n\nOK = tetap simpan · Batal = periksa lagi")) return false;
      const lama = {}; kolom.forEach((k) => (lama[k.key] = r[k.key] == null ? "" : r[k.key]));
      const p = App.pengguna || {};
      riwayat = riwayat.concat([{ sampai, data: lama, oleh: p.nama || "", waktu: new Date().toISOString() }]);
    } else if (riwayat.length === rw.length) { App.toast("Tidak ada yang berubah.", 4000); return false; }
    const d = Object.assign({}, r, berubah ? baru : {}, { riwayatData: riwayat });
    await App.db.simpan(koleksi, d);
    App.toast(berubah ? "✅ Data baru berlaku mulai " + tglPendek(h.mulai) + ". Data lama tetap dipakai untuk dokumen sebelum tanggal itu." : "✅ Riwayat diperbarui.", 6000);
    return true;
  };

  // Syarat kata sandi (berlaku saat membuat akun, mengganti, dan reset oleh Admin). "" = sudah memenuhi.
  const SANDI_LEMAH = ["12345678", "123456789", "1234567890", "87654321", "password", "password1", "qwerty123", "qwertyui", "11111111", "00000000", "bappeda1", "bappeda123", "beres123"];
  App.cekSandi = (sandi, nip) => {
    const s = String(sandi || "");
    if (s.length < 8) return "Kata sandi minimal 8 karakter.";
    if (nip && s.replace(/\s/g, "") === String(nip).trim()) return "Kata sandi tidak boleh sama dengan NIP.";
    if (/^(.)\1+$/.test(s) || SANDI_LEMAH.includes(s.toLowerCase())) return "Kata sandi terlalu mudah ditebak. Gabungkan huruf dan angka.";
    return "";
  };

  // Bidang dari kode sub-kegiatan Bappeda-Litbang (bisa diubah per sub-kegiatan di menu Anggaran)
  const BIDANG = {
    sek: "Sekretariat",
    p2epd: "Bidang Perencanaan, Pengendalian dan Evaluasi Pembangunan Daerah",
    psi: "Bidang Perekonomian, SDA dan Infrastruktur",
    ppm: "Bidang Pemerintahan dan Pembangunan Manusia",
    litbang: "Bidang Penelitian dan Pengembangan",
  };
  // singkatan lama yang mungkin sudah tersimpan → nama lengkap
  const ALIAS_BIDANG = { P2EPD: BIDANG.p2epd, PSI: BIDANG.psi, PPM: BIDANG.ppm, LITBANG: BIDANG.litbang, Litbang: BIDANG.litbang, SEKRETARIAT: BIDANG.sek };
  App.namaBidang = (b) => ALIAS_BIDANG[b] || b;
  App.bidangDariKode = (kode) => {
    const k = String(kode || "");
    if (/^5\.05\./.test(k)) return BIDANG.litbang;
    if (/^5\.01\.01\./.test(k)) return BIDANG.sek;
    if (/^5\.01\.02\./.test(k)) return BIDANG.p2epd;
    if (/^5\.01\.03\.2\.01\./.test(k)) return BIDANG.ppm;
    if (/^5\.01\.03\.2\.0[23]\./.test(k)) return BIDANG.psi;
    return "Lainnya";
  };
  /* Target kontrak / DPA yang BERLAKU pada tanggal tertentu (batas = "YYYY-MM-DD", null = paling akhir).
     barang.dpa["TA|kodeSub"] = DPA murni; DPA Perubahan = ["TA|kodeSub|P|tglPengesahan"] (lama: ["TA|kodeSub|P"]) {v,h,d: tanggal pengesahan}.
     DPA bisa berubah LEBIH DARI SEKALI: tiap perubahan disimpan per tanggal pengesahan; yang berlaku = perubahan TERAKHIR
     yang sudah disahkan pada tanggal batas (belum ada → DPA murni). v = 0 → barang dihapus pada perubahan itu.
     barang.kontrak["TA|idKontrak"] = {v,h,va: volume sebelum adendum, vr: [[tglAdendum|"", volume], …]}; tanggal dari data Kontrak (tglSp, tglAdendum). */
  App.dpaBerlaku = (peta, tahun, batas) => {
    const per = {};
    Object.entries(peta || {}).forEach(([k, e]) => {
      const [t, sub, p, tgl] = k.split("|");
      if (t !== String(tahun) || !e) return;
      const x = (per[sub] = per[sub] || { p: [] });
      if (!(p === "P" || e.j === "DPPA")) { x.m = e; return; }
      const d = e.d || tgl || "";
      if (batas && d && d > batas) return;   // DPA Perubahan ini belum disahkan pada periode ini
      x.p.push(Object.assign({}, e, { d }));
    });
    return Object.entries(per).map(([sub, x]) => {
      const e = x.p.sort((a, b) => String(a.d).localeCompare(String(b.d))).pop() || x.m;
      return e ? Object.assign({ sub }, e) : null;
    }).filter(Boolean);
  };
  /* Rincian DPA per rekening (Sub-Kegiatan.rincianDpa) yang berlaku pada tanggal batas:
     { murni, perubahan (terakhir), riwayatP: [perubahan sebelumnya] } → { versi: "murni"|"perubahan", data, ke, dari } */
  App.versiPerubahan = (RD) => [(RD || {}).perubahan].concat((RD || {}).riwayatP || []).filter(Boolean)
    .sort((a, b) => String(a.tanggal || "").localeCompare(String(b.tanggal || "")));
  App.rincianBerlaku = (RD, batas) => {
    RD = RD || {};
    const semua = App.versiPerubahan(RD);
    const p = semua.filter((v) => !batas || !v.tanggal || v.tanggal <= batas).pop();
    if (p) return { versi: "perubahan", data: p, ke: semua.indexOf(p) + 1, dari: semua.length };
    return RD.murni ? { versi: "murni", data: RD.murni } : null;
  };
  /* Nomor & tanggal dokumen DPA yang berlaku pada tanggal berkas: App.muatDpa() dulu (sekali per halaman), lalu App.dpaPada(idSubKeg, tgl) → { no, tgl, versi }.
     Nomor satu dokumen sama untuk semua sub-kegiatan: dari file Rincian DPA, atau dari Rekap Belanja (pengaturan dpa_<tahun>_murni / _perubahan).
     Tanggal pengesahan kosong di satu sub-kegiatan → memakai tanggal yang paling banyak di sub-kegiatan lain. */
  let DPA = null;
  App.muatDpa = async () => {
    const T = App.K.tahun, [keg, peng] = await Promise.all(["kegiatan", "pengaturan"].map((k) => App.db.semua(k).catch(() => [])));
    const kk = keg.filter((k) => k.rincianDpa && (k.tahun == null || k.tahun == T)), rekap = (v) => peng.find((p) => p.id === "dpa_" + T + "_" + v) || {};
    DPA = { peta: Object.fromEntries(kk.map((k) => [k.id, k.rincianDpa])), murni: kk.map((k) => k.rincianDpa.murni).filter(Boolean), perubahan: kk.flatMap((k) => App.versiPerubahan(k.rincianDpa)), rekapM: rekap("murni"), rekapP: rekap("perubahan") };
  };
  App.dpaPada = (idKeg, tgl) => {
    if (!DPA) return { no: "", tgl: "", versi: "" };
    const banyak = (a) => { const h = {}; a.filter(Boolean).forEach((x) => (h[x] = (h[x] || 0) + 1)); return Object.keys(h).sort((x, y) => h[y] - h[x])[0] || ""; };
    const RD = DPA.peta[idKeg] || {}, tglP = [...new Set(DPA.perubahan.map((v) => v.tanggal).filter(Boolean))].sort();
    if (DPA.rekapP.tanggal && !tglP.includes(DPA.rekapP.tanggal)) { tglP.push(DPA.rekapP.tanggal); tglP.sort(); }
    // perubahan terakhir yang sudah disahkan pada tanggal berkas: milik sub-kegiatan itu, atau dokumen OPD bila sub-kegiatannya tidak bertanggal
    const punya = App.versiPerubahan(RD).map((v) => v.tanggal).filter(Boolean), kini = (punya.length ? punya : tglP).filter((x) => !tgl || x <= tgl).pop();
    if (kini) return { versi: "perubahan", tgl: kini, no: banyak(DPA.perubahan.filter((v) => v.tanggal === kini).map((v) => v.nomor)) || (kini === tglP[tglP.length - 1] ? DPA.rekapP.nomor || "" : "") };
    return { versi: "murni", tgl: (RD.murni || {}).tanggal || DPA.rekapM.tanggal || banyak(DPA.murni.map((v) => v.tanggal)), no: banyak(DPA.murni.map((v) => v.nomor)) || DPA.rekapM.nomor || "" };
  };
  App.kontrakBerlaku = (peta, tahun, petaKontrak, batas) => {
    const hasil = [];
    Object.entries(peta || {}).forEach(([k, e]) => {
      const [t, id] = k.split("|");
      if (t !== String(tahun) || !e) return;
      // "man:<idSubKegiatan>" = volume kontrak yang diisi manual di menu Input per Sub-Kegiatan
      const c = /^man:/.test(id) ? { kegiatan: id.slice(4) } : (petaKontrak || {})[id];
      if (batas && c && c.tglSp && c.tglSp > batas) return;   // kontrak belum ada pada periode ini
      let v = e.v;
      if (batas && Array.isArray(e.vr) && e.vr.length) {
        // riwayat adendum (AD01, AD02, …): volume menurut adendum terakhir yang sudah dibuat pada tanggal batas
        const r = e.vr.filter((x) => !x[0] || x[0] <= batas).pop();
        if (r) v = r[1];
      } else if (batas && c && c.tglAdendum && c.tglAdendum > batas && e.va != null) v = e.va;   // sebelum adendum
      hasil.push(Object.assign({}, e, { id, kegiatan: c ? c.kegiatan : "", v }));
    });
    return hasil;
  };

  /* PPTK sebuah sub-kegiatan (dipakai di semua dokumen):
     1) Penandatangan ber-peran PPTK yang mencentang sub-kegiatan itu (disimpan per KODE, berlaku lintas tahun)
     2) isian PPTK di Sub-Kegiatan
     3) PPTK di Penandatangan yang bidangnya sama dengan bidang sub-kegiatan (bila hanya satu)
     4) PPTK yang paling sering dipakai di Kontrak sub-kegiatan itu */
  App.pptkDari = (subId, data) => {
    const ttd = (data && data.penandatangan) || [], kegiatan = (data && data.kegiatan) || [], kontrak = (data && data.kontrak) || [];
    const k = kegiatan.find((x) => x.id === subId);
    if (!k) return null;
    const aktif = ttd.filter((p) => p.peran === "PPTK" && p.aktif !== "Tidak aktif");
    const kunci = String(k.kode || k.id);
    let p = aktif.find((x) => (Array.isArray(x.kegiatan) ? x.kegiatan : x.kegiatan ? [x.kegiatan] : []).map(String).includes(kunci)) || null;
    if (!p && k.pptk) p = ttd.find((x) => x.id === k.pptk) || null;
    if (!p) { const bd = App.bidangSubKeg(k); const sama = aktif.filter((x) => x.bidang && App.namaBidang(x.bidang) === bd); if (sama.length === 1) p = sama[0]; }
    if (!p) {
      const hit = {};
      kontrak.filter((c) => c.kegiatan === subId && c.pptk).forEach((c) => (hit[c.pptk] = (hit[c.pptk] || 0) + 1));
      const top = Object.keys(hit).sort((a, b) => hit[b] - hit[a])[0];
      p = (top && ttd.find((x) => x.id === top)) || null;
    }
    return p;
  };
  App.pptkSub = async (subId, tgl) => App.pptkDari(subId, {
    penandatangan: App.versiPada(await App.db.semua("penandatangan").catch(() => []), tgl),
    kegiatan: await App.db.semua("kegiatan").catch(() => []),
    kontrak: await App.db.semua("kontrak").catch(() => []),
  });

  App.bidangSubKeg = (k) => App.namaBidang((k && (k.bidang || App.bidangDariKode(k.kode))) || "Lainnya");
  // Pembagian kerja per bidang: akun yang diberi bidang hanya melihat/menginput sub-kegiatan bidangnya.
  // null = semua bidang (Admin, atau akun tanpa pilihan bidang).
  App.bidangSaya = () => {
    if (App.adalahAdmin()) return null;
    const b = App.daftarPeranDari((App.pengguna || {}).bidang).filter(Boolean).map(App.namaBidang);
    return b.length ? b : null;
  };
  // Akun per SUB-KEGIATAN (mis. staf di bawah PPTK): anggota.subKegiatan = [kode sub-kegiatan]. Bila diisi, akun hanya
  // melihat/menginput sub-kegiatan itu (lebih sempit dari bidang). null = tidak dibatasi per sub-kegiatan.
  App.subSaya = () => {
    if (App.adalahAdmin()) return null;
    const s = App.daftarPeranDari((App.pengguna || {}).subKegiatan).filter(Boolean);
    return s.length ? s : null;
  };
  // Akun peran "Penyedia": hanya melihat data penyedianya sendiri (anggota.penyedia = id di menu Penyedia).
  // null = bukan akun penyedia (lihat semua); "-" = akun penyedia yang belum dihubungkan (tidak melihat apa pun).
  App.penyediaSaya = () => {
    if (App.adalahAdmin() || !App.peranSaya().includes("Penyedia")) return null;
    return (App.pengguna || {}).penyedia || "-";
  };
  /* ------------------------------------------------------------------
     PERSIAPAN CETAK (otomatis sebelum setiap cetak, dikembalikan sesudahnya)
     1) Tanda tangan tidak boleh tercetak sendirian di halaman baru: baris JUMLAH (2 baris terakhir tabel),
        catatan, dan blok tanda tangan disatukan dalam satu bagian tabel yang tidak boleh terpotong —
        bila tidak muat, semuanya pindah bersama ke halaman berikutnya (kepala tabel ikut terulang).
     2) Kaki halaman: "Halaman X dari Y" (gaya.css @page) + nama dokumen/sub-kegiatan di kiri bila
        yang dicetak satu lembar (data-label).
     ------------------------------------------------------------------ */
  let pulihCetak = [];
  App.siapkanCetak = () => {
    if (pulihCetak.length) return;
    const terlihat = [...document.querySelectorAll(".lembar-cetak")].filter((s) => s.offsetParent !== null || getComputedStyle(s).display !== "none").filter((s) => !s.classList.contains("sembunyi-cetak"));
    // kaki kiri: label lembar bila hanya satu lembar dicetak
    const label = terlihat.length === 1 ? terlihat[0].dataset.label || "" : "";
    const g = document.createElement("style");
    g.id = "gaya-kaki-cetak";
    g.textContent = label ? `@page { @bottom-left { content: "${label.replace(/["\\]/g, "")}"; font-size: 6.5pt; font-style: italic; font-family: Arial, sans-serif; color: #888; } }` : "";
    document.head.appendChild(g);
    pulihCetak.push(() => g.remove());
    terlihat.forEach((sec) => {
      const ttd = sec.querySelector(":scope .ttd, :scope .ctk-ttd");
      if (!ttd) return;
      const tabel = [...sec.querySelectorAll("table.ctk-tabel")].filter((t) => t.compareDocumentPosition(ttd) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
      if (!tabel || !tabel.tBodies.length) return;
      // simpul antara tabel dan tanda tangan (catatan) yang sejajar dengan tanda tangan
      const simpul = [];
      if (tabel.parentNode === ttd.parentNode) { for (let n = tabel.nextSibling; n && n !== ttd; n = n.nextSibling) simpul.push(n); }
      simpul.push(ttd);
      const tb = tabel.tBodies[tabel.tBodies.length - 1];
      // ikut dipindah bersama tanda tangan: baris jumlah di akhir + minimal 2 baris isi (bukan baris tebal/subtotal)
      const semuaBaris = [...tb.rows], baris = [];
      let isi = 0;
      for (let i = semuaBaris.length - 1; i >= 0 && isi < 2 && baris.length < 8; i--) {
        baris.unshift(semuaBaris[i]);
        if (!semuaBaris[i].classList.contains("ctk-tebal")) isi++;
      }
      const nKol = Math.max(...[...tabel.rows].map((r) => [...r.cells].reduce((t, c) => t + (c.colSpan || 1), 0)));
      const tanda = document.createComment("ttd");
      ttd.parentNode.insertBefore(tanda, ttd);
      const blok = document.createElement("tbody");
      blok.className = "blok-akhir";
      baris.forEach((r) => blok.appendChild(r));
      const tr = blok.insertRow(), td = tr.insertCell();
      td.colSpan = nKol;
      td.className = "sel-ttd";
      simpul.forEach((n) => td.appendChild(n));
      tabel.appendChild(blok);
      pulihCetak.push(() => {
        baris.forEach((r) => tb.appendChild(r));
        simpul.forEach((n) => tanda.parentNode.insertBefore(n, tanda));
        tanda.remove();
        blok.remove();
      });
    });
  };
  // unduh langsung seperti cetakan: jenis "pdf" | "excel" (inti/unduh.js dimuat saat dibutuhkan)
  App.unduh = async (jenis, wadah, nama) => {
    // bukan "pdf"/"excel" → unduh file biasa (Format Excel isian, cadangan JSON, ZIP foto, dll.)
    if (jenis !== "pdf" && jenis !== "excel") return App.unduhFile(jenis, wadah, nama);
    try {
      // nama file bawaan: judul lembar pertama (+ tahun anggaran)
      if (!nama) {
        const l = (wadah || document).querySelector(".lembar-cetak, .dokumen-kir") || wadah;
        const j = l && l.querySelector ? l.querySelector(".ctk-judul, .kir-judul") : null;
        nama = ((l && l.dataset && l.dataset.label) || (j ? j.innerText.replace(/\s*\n\s*/g, " ") : (App.modul[App.modulSekarang] || {}).judul || "Cetak")).slice(0, 120) + " TA " + K.tahun;
      }
      await App.muatSkrip("inti/unduh.js");
      await (jenis === "pdf" ? App.unduhPdf(wadah, nama) : App.unduhExcelCetak(wadah, nama));
    } catch (e) { console.error(e); App.toast("Gagal mengunduh " + (jenis === "pdf" ? "PDF" : "Excel") + ": " + e.message, 7000); }
  };
  App.pulihkanCetak = () => { pulihCetak.reverse().forEach((f) => { try { f(); } catch (e) { console.warn(e); } }); pulihCetak = []; };
  window.addEventListener("beforeprint", () => App.siapkanCetak());
  window.addEventListener("afterprint", () => App.pulihkanCetak());
  // Cetak tiap lembar (mis. tiap sub-kegiatan) sebagai cetakan terpisah → nomor halaman mulai 1 untuk tiap lembar
  App.cetakPerLembar = (wadah) => {
    const ls = [...(wadah || document).querySelectorAll(".lembar-cetak")];
    if (ls.length <= 1) return window.print();
    if (!confirm(`Cetak ${ls.length} lembar satu per satu?\n\nJendela cetak akan muncul ${ls.length} kali (satu per sub-kegiatan / lembar), sehingga nomor halaman tiap lembar dimulai dari 1 ("Halaman 1 dari …"). Untuk menyimpan PDF, pilih "Save as PDF" tiap kali.`)) return;
    ls.forEach((s, i) => {
      ls.forEach((x, j) => x.classList.toggle("sembunyi-cetak", j !== i));
      window.print();
    });
    ls.forEach((x) => x.classList.remove("sembunyi-cetak"));
  };
  App.bidangBoleh = (bd) => { const s = App.bidangSaya(); return !s || s.includes(bd); };
  App.kegBoleh = (k) => {
    const sub = App.subSaya();
    if (sub) return !!k && sub.includes(k.kode);        // akun per sub-kegiatan: hanya sub-kegiatannya
    return !k || App.bidangBoleh(App.bidangSubKeg(k));
  };
  // akun yang datanya dibatasi (per bidang atau per sub-kegiatan)
  App.terbatas = () => !!(App.bidangSaya() || App.subSaya());
  App.pitaBidang = () => {
    const sub = App.subSaya(), s = App.bidangSaya();
    if (sub) return '<div class="pita pita-bidang">Menampilkan sub-kegiatan Anda: <b>' + App.esc(sub.join(", ")) + "</b></div>";
    return s ? '<div class="pita pita-bidang">Menampilkan data bidang: <b>' + App.esc(s.join(", ")) + "</b></div>" : "";
  };
  App.pitaPenyedia = () => { const s = App.penyediaSaya(); return s == null ? "" : s === "-" ? '<div class="pita">Akun penyedia ini belum dihubungkan ke data penyedia. Minta Admin memilih penyedianya di menu Pengguna → Ubah.</div>' : '<div class="pita pita-bidang">Menampilkan data perusahaan Anda saja.</div>'; };

  // Pilihan sub-kegiatan tahun berjalan: selalu "kode + nama lengkap" seperti di DPA (form dan tabel)
  App.pilihSubKegiatan = async () =>
    (await App.db.semua("kegiatan"))
      .filter((k) => (k.tahun == null || k.tahun == K.tahun) && App.kegBoleh(k))
      .sort((a, b) => String(a.kode || "~" + a.nama).localeCompare(String(b.kode || "~" + b.nama), "id", { numeric: true }))
      .map((k) => ({ nilai: k.id, label: ((k.kode ? k.kode + " " : "") + k.nama).trim(), cari: App.teksCariSub(k) }));
  // kata kunci pencarian sub-kegiatan: kegiatan, program, dan kode + nama semua rekening belanja di rincian DPA
  App.teksCariSub = (k) => {
    const rek = [];
    ["murni", "perubahan"].forEach((v) => (((k.rincianDpa || {})[v] || {}).rekening || []).forEach((r) => rek.push(r.kode + " " + (r.nama || ""))));
    return [k.kegiatan, k.program, k.singkatan, [...new Set(rek)].join(" ")].filter(Boolean).join(" ");
  };

  // Kotak pilihan yang bisa DICARI. wadah = <div class="pilih-cari"><input><div class="pilih-cari-daftar"></div></div>
  // pilihan = [{ nilai, label }]. Setiap kata yang diketik harus ada di label (urutan bebas):
  // "logistik 2.06" → "5.01.01.2.06.0004 Penyediaan Bahan Logistik Kantor". Panah ↑↓ + Enter untuk memilih.
  App.pasangCari = (wadah, pilihan) => {
    const inp = wadah.querySelector("input");
    const kotak = wadah.querySelector(".pilih-cari-daftar");
    let cocok = [], aktif = -1;
    const tebal = (label) => {
      const m = String(label).match(/^([\d.]+)\s+(.*)$/);
      return m ? "<b>" + App.esc(m[1]) + "</b> " + App.esc(m[2]) : App.esc(label);
    };
    function tampil(q) {
      const kata = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
      // x.cari = kata kunci tambahan yang tidak tampil (mis. kode & nama rekening belanja sub-kegiatan)
      cocok = pilihan.filter((x) => { const l = (String(x.label) + " " + (x.cari || "")).toLowerCase(); return kata.every((w) => l.includes(w)); });
      if (kata.length) { const diNama = (x) => (kata.every((w) => String(x.label).toLowerCase().includes(w)) ? 0 : 1); cocok = cocok.slice().sort((a, b) => diNama(a) - diNama(b)); }   // cocok di namanya sendiri: paling atas
      aktif = cocok.length ? 0 : -1;
      const maks = 80;
      kotak.innerHTML = (cocok.length
        ? cocok.slice(0, maks).map((x, i) => '<div class="pilih-item' + (i === aktif ? " aktif" : "") + '" data-i="' + i + '">' + tebal(x.label) + "</div>").join("")
        : '<div class="pilih-info">Tidak ada yang cocok dengan “' + App.esc(q) + "”.</div>") +
        '<div class="pilih-info">' + (cocok.length ? cocok.length + " dari " + pilihan.length + " pilihan" + (cocok.length > maks ? " — ketik lebih spesifik" : "") : "") + "</div>";
      kotak.hidden = false;
    }
    const tandai = () => kotak.querySelectorAll(".pilih-item").forEach((d, i) => { d.classList.toggle("aktif", i === aktif); if (i === aktif) d.scrollIntoView({ block: "nearest" }); });
    const pilih = (i) => { if (!cocok[i]) return; inp.value = cocok[i].label; kotak.hidden = true; inp.dispatchEvent(new Event("change")); };
    const sudahTerpilih = () => pilihan.some((x) => x.label === inp.value);
    inp.addEventListener("focus", () => tampil(sudahTerpilih() ? "" : inp.value));
    inp.addEventListener("click", () => { if (kotak.hidden) tampil(sudahTerpilih() ? "" : inp.value); });
    inp.addEventListener("input", () => tampil(inp.value));
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); if (kotak.hidden) tampil(inp.value); else if (aktif < Math.min(cocok.length, 80) - 1) { aktif++; tandai(); } }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (aktif > 0) { aktif--; tandai(); } }
      else if (e.key === "Enter") { e.preventDefault(); if (!kotak.hidden && aktif >= 0) pilih(aktif); }   // jangan sampai Enter menutup form
      else if (e.key === "Escape" && !kotak.hidden) { e.preventDefault(); e.stopPropagation(); kotak.hidden = true; }
    });
    kotak.addEventListener("mousedown", (e) => {   // mousedown: terjadi sebelum kotak ketik kehilangan fokus
      const d = e.target.closest(".pilih-item");
      if (d) { e.preventDefault(); pilih(Number(d.dataset.i)); }
    });
    inp.addEventListener("blur", () => setTimeout(() => (kotak.hidden = true), 150));
  };

  // <select> sub-kegiatan → kotak yang bisa dicari (kode, nama, kegiatan, program, atau rekening belanja di DPA).
  // Select aslinya tetap ada (disembunyikan) dan tetap mengirim "change", jadi kode menu tidak perlu berubah.
  App.cariSub = (sel, kegiatan) => {
    if (!sel) return;
    const peta = new Map((kegiatan || []).map((k) => [k.id, k])), kini = sel.value;
    const pil = [...sel.options].filter((x) => x.value || kini).map((x) => ({ nilai: x.value, label: x.value ? x.text.trim() : "— kosongkan pilihan —", cari: x.value ? App.teksCariSub(peta.get(x.value) || {}) : "" }));
    const label = (pil.find((x) => x.nilai === kini && kini) || {}).label || "", w = document.createElement("span");
    w.className = "pilih-cari"; w.style.display = "block";
    w.innerHTML = '<input class="c-sub" placeholder="🔍 Ketik kode, nama sub-kegiatan, atau rekening belanja…" autocomplete="off" spellcheck="false"><div class="pilih-cari-daftar" hidden></div>';
    const inp = w.querySelector("input"); inp.value = label; inp.title = label;
    sel.style.display = "none"; sel.before(w);
    App.pasangCari(w, pil);
    inp.addEventListener("input", (ev) => ev.stopPropagation());
    inp.addEventListener("change", (ev) => {
      ev.stopPropagation();
      const x = pil.find((y) => y.label === inp.value);
      if (!x) { inp.value = label; return; }   // diketik tetapi tidak dipilih: kembali ke pilihan semula
      if (x.nilai !== sel.value) { sel.value = x.nilai; sel.dispatchEvent(new Event("change", { bubbles: true })); }
    });
  };

  /* Nilai SPJ LS per rekening belanja. Satu SP bisa memakai beberapa rekening (rekKode "A, B"); barang termin ini mungkin
     hanya dari salah satunya. Hasil selalu berisi kode tunggal, tidak pernah kode gabungan. belumBagi: nilainya belum terbagi per rekening */
  App.rekLs = (p) => {
    const kd = String(p.rekKode || "").split(/\s*,\s*/).filter(Boolean), rr = (p.rincianRek || []).filter((r) => r.kode && Number(r.jumlah));
    if (rr.length > 1 || (rr.length && kd.length > 1)) return rr;
    return [{ kode: kd[0] || "", nama: kd.length > 1 ? String(p.rekNama || "").split(/\s*,\s*(?=Belanja)/i)[0] : p.rekNama || "", jumlah: 0, belumBagi: kd.length > 1 }];
  };

  // Dialog form sederhana. isian = [{ id, label, tipe, nilai, pilihan, petunjuk }]
  // hasilkan Promise berisi objek nilai, atau null bila dibatalkan.
  // opsi.saatBuka(dlg): dipanggil setelah form tampil (untuk isian yang saling terkait)
  App.formDialog = (judul, isian, tombol, opsi) =>
    new Promise((selesai) => {
      const dlg = document.createElement("dialog");
      dlg.innerHTML = '<form method="dialog"><div class="dialog-kepala">' + App.esc(judul) + '</div><div class="dialog-isi">' +
        isian.map((f) => {
          let inp;
          // pilihan: ["A","B"] atau [{ nilai, label }]
          if (f.tipe === "pilih") inp = (f.cari ? '<input type="search" class="cari-pilih" data-untuk="fd_' + f.id + '" placeholder="' + App.esc(f.cariPetunjuk || "🔍 Ketik nama / NIP untuk mencari…") + '" autocomplete="off" style="width:100%;margin-bottom:4px">' : "") +
            '<select id="fd_' + f.id + '"' + (f.daftar ? ' size="' + Math.min(8, Math.max(2, f.pilihan.length)) + '" style="width:100%"' : "") + '>' + f.pilihan.map((p) => { const v = typeof p === "object" ? p.nilai : p, l = typeof p === "object" ? p.label : p; return '<option value="' + App.esc(v) + '"' + (v === f.nilai ? " selected" : "") + ">" + App.esc(l) + "</option>"; }).join("") + "</select>";
          else if (f.tipe === "info") inp = '<div class="kecil">' + f.nilai + "</div>";
          else if (f.tipe === "centang") {
            // pilihan: ["A","B"] atau [{ nilai, ket }]; nilai awal: daftar yang tercentang
            const awal = App.daftarPeranDari(f.nilai);
            // pilihan banyak (mis. sub-kegiatan) → ada kotak cari + jumlah yang dicentang
            const banyak = f.pilihan.length > 8;
            inp = (banyak ? '<input type="search" class="cari-centang" data-untuk="fd_' + f.id + '" placeholder="🔍 Ketik kode atau nama untuk mencari…" autocomplete="off" style="width:100%;margin-bottom:4px">' +
                '<div class="kecil jumlah-centang" data-untuk="fd_' + f.id + '"></div>' : "") +
              '<div class="centang-grup" id="fd_' + f.id + '">' + f.pilihan.map((p) => {
              const v = typeof p === "object" ? p.nilai : p;
              const ket = typeof p === "object" && p.ket ? '<span class="kecil">' + App.esc(p.ket) + "</span>" : "";
              return '<label class="centang"><input type="checkbox" value="' + App.esc(v) + '"' + (awal.includes(v) ? " checked" : "") + "><span><b>" + App.esc(v) + "</b>" + ket + "</span></label>";
            }).join("") + "</div>";
          }
          else if (f.tipe === "area") inp = '<textarea id="fd_' + f.id + '" rows="3">' + App.esc(f.nilai || "") + "</textarea>";
          // teks biasa: kotak yang melebar ke bawah mengikuti panjang isian (Enter tidak membuat baris baru)
          else if (!f.tipe || f.tipe === "text") inp = '<textarea id="fd_' + f.id + '" rows="1" class="satu-baris">' + App.esc(f.nilai || "") + "</textarea>";
          else inp = '<input id="fd_' + f.id + '" type="' + (f.tipe || "text") + '" value="' + App.esc(f.nilai || "") + '"' + (f.tipe === "password" ? ' autocomplete="new-password"' : "") + ">";
          return '<div class="isian"><label for="fd_' + f.id + '">' + App.esc(f.label) + "</label>" + inp + (f.petunjuk ? '<div class="kecil">' + App.esc(f.petunjuk) + "</div>" : "") + "</div>";
        }).join("") +
        '</div><div class="dialog-kaki"><button class="tombol" value="batal" formnovalidate>Batal</button><button class="tombol utama" value="ok">' + App.esc(tombol || "Simpan") + "</button></div></form>";
      document.body.appendChild(dlg);
      // pilihan yang bisa dicari: ketik → pilihan yang cocok saja yang tampil, yang pertama langsung terpilih
      dlg.querySelectorAll(".cari-pilih").forEach((c) => {
        const sel = dlg.querySelector("#" + c.dataset.untuk);
        c.addEventListener("input", () => {
          const kata = c.value.toLowerCase().split(/\s+/).filter(Boolean);
          let pertama = null;
          [...sel.options].forEach((op) => {
            const cocok = !op.value || kata.every((w) => op.textContent.toLowerCase().includes(w));
            op.hidden = !cocok;
            if (cocok && op.value && !pertama) pertama = op;
          });
          if (kata.length && pertama && sel.value !== pertama.value) { sel.value = pertama.value; sel.dispatchEvent(new Event("change")); }
        });
        c.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
      });
      // daftar centang yang bisa dicari: yang tidak cocok disembunyikan (centangnya tetap tersimpan)
      dlg.querySelectorAll(".cari-centang").forEach((c) => {
        const grup = dlg.querySelector("#" + c.dataset.untuk), jml = dlg.querySelector('.jumlah-centang[data-untuk="' + c.dataset.untuk + '"]');
        const hitung = () => {
          const t = [...grup.querySelectorAll("input:checked")].map((x) => x.value);
          jml.innerHTML = t.length ? "✔ <b>" + t.length + "</b> dicentang: " + t.map(App.esc).join(", ") : "Belum ada yang dicentang.";
        };
        c.addEventListener("input", () => {
          const kata = c.value.toLowerCase().split(/\s+/).filter(Boolean);
          grup.querySelectorAll("label.centang").forEach((l) => { l.hidden = !kata.every((w) => l.textContent.toLowerCase().includes(w)); });
        });
        c.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
        grup.addEventListener("change", hitung);
        hitung();
      });
      dlg.addEventListener("close", () => {
        const hasil = {};
        isian.forEach((f) => {
          const e = dlg.querySelector("#fd_" + f.id);
          if (!e) return;
          hasil[f.id] = f.tipe === "centang" ? [...e.querySelectorAll("input:checked")].map((x) => x.value) : e.value.trim();
        });
        dlg.remove();
        selesai(dlg.returnValue === "ok" ? hasil : null);
      });
      App.pasangMata(dlg);
      dlg.showModal();
      App.pasTinggi(dlg);
      if (opsi && opsi.saatBuka) try { opsi.saatBuka(dlg); } catch (e) { console.error(e); }
    });

  // Isian teks melebar otomatis: kotak teks ikut memanjang sesuai isinya saat dibuka, diklik, dan diketik.
  // textarea.satu-baris = isian satu baris (Enter tidak membuat baris baru; tempelan berbaris jadi satu baris).
  App.pasTinggi = (akar) => (akar || document).querySelectorAll("textarea").forEach(tinggiPas);
  function tinggiPas(t) {
    if (!t || t.tagName !== "TEXTAREA" || !t.isConnected) return;
    const maks = Math.max(120, window.innerHeight * 0.6);
    t.style.height = "auto";
    const h = t.scrollHeight + (t.offsetHeight - t.clientHeight);
    if (h > 0) t.style.height = Math.min(h, maks) + "px";
    t.style.overflowY = h > maks ? "auto" : "hidden";
  }
  document.addEventListener("focusin", (e) => tinggiPas(e.target));
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.classList && t.classList.contains("satu-baris") && /\n/.test(t.value)) { const p = t.selectionStart; t.value = t.value.replace(/\s*\n\s*/g, " "); try { t.setSelectionRange(p, p); } catch (x) {} }
    tinggiPas(t);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !e.target.classList || !e.target.classList.contains("satu-baris")) return;
    e.preventDefault();
    // seperti kotak isian biasa: Enter = tombol utama form (Simpan / OK)
    const f = e.target.closest("form"), ok = f && f.querySelector(".dialog-kaki .tombol.utama");
    if (ok) ok.click();
  });
  window.addEventListener("resize", () => App.pasTinggi());

  /* ------------------------------------------------------------------
     PENYIMPANAN DATA
     Semua modul memakai App.db — tidak peduli datanya di browser
     (lokal) atau di Firebase (online).
       await App.db.semua("barang")          -> daftar baris (koleksi per-tahun: tahun berjalan saja)
       await App.db.simpan("barang", {...})  -> tambah / ubah (pakai id)
       await App.db.hapus("barang", id)
       await App.db.simpanBanyak("barang", [ {...}, {...} ])
     ------------------------------------------------------------------ */
  const awalan = (K.namaAplikasi || "app").toLowerCase().replace(/\W/g, "") + "_";
  const coba = {
    ambil(k, bawaan) { try { const v = localStorage.getItem(awalan + k); return v == null ? bawaan : JSON.parse(v); } catch (e) { return bawaan; } },
    taruh(k, v) { try { localStorage.setItem(awalan + k, JSON.stringify(v)); } catch (e) {} },
  };

  const Lokal = {
    nama: "Browser laptop ini (mode coba)",
    async mulai() { return true; },
    uidSaya() { return ""; },
    _baca(k) { try { return JSON.parse(localStorage.getItem(awalan + k) || "[]"); } catch (e) { return []; } },
    _tulis(k, arr) {
      try { localStorage.setItem(awalan + k, JSON.stringify(arr)); }
      catch (e) { throw new Error("Browser menolak menyimpan data (mode privat / penyimpanan penuh)."); }
    },
    async semua(k, tahun) {
      const arr = this._baca(k);
      return tahun ? arr.filter((r) => r.tahun == tahun) : arr;
    },
    async simpan(k, d) {
      const arr = this._baca(k);
      const baru = Object.assign({}, d);
      if (!baru.id) baru.id = App.uid();
      const i = arr.findIndex((x) => x.id === baru.id);
      if (i < 0) arr.push(baru); else arr[i] = baru;
      if (k === "aktivitas" && arr.length > 1000) arr.splice(0, arr.length - 1000);   // mode coba: 1.000 catatan terakhir saja
      this._tulis(k, arr);
      return baru;
    },
    async simpanBanyak(k, list) {
      const arr = this._baca(k);
      const hasil = list.map((d) => {
        const baru = Object.assign({}, d);
        if (!baru.id) baru.id = App.uid();
        const i = arr.findIndex((x) => x.id === baru.id);
        if (i < 0) arr.push(baru); else arr[i] = baru;
        return baru;
      });
      this._tulis(k, arr);
      return hasil;
    },
    async hapus(k, id) { this._tulis(k, this._baca(k).filter((x) => x.id !== id)); },
    async hapusBanyak(k, ids) { const s = new Set(ids); this._tulis(k, this._baca(k).filter((x) => !s.has(x.id))); },
    async ambil(k, id) { return this._baca(k).find((x) => x.id === id) || null; },
  };

  /* Firestore menolak "daftar di dalam daftar" dan nilai undefined (di mode coba keduanya diterima, jadi galatnya baru muncul saat online).
     Sebelum disimpan: daftar bersarang dibungkus { _larik: […] } dan undefined dibuang; saat dibaca bungkusnya dibuka lagi. */
  const objekBiasa = (v) => { if (!v || typeof v !== "object") return false; const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null; };
  const bungkus = (v) => {
    if (Array.isArray(v)) return Array.from(v, (x) => (Array.isArray(x) ? { _larik: bungkus(x) } : x === undefined ? null : bungkus(x)));
    if (!objekBiasa(v)) return v;
    const r = {};
    Object.keys(v).forEach((k) => { if (v[k] !== undefined) r[k] = bungkus(v[k]); });
    return r;
  };
  const bukaBungkus = (v) => {
    if (Array.isArray(v)) return v.map(bukaBungkus);
    if (!objekBiasa(v)) return v;
    if (Array.isArray(v._larik)) return v._larik.map(bukaBungkus);
    const r = {};
    Object.keys(v).forEach((k) => (r[k] = bukaBungkus(v[k])));
    return r;
  };
  App._bungkusData = { bungkus, buka: bukaBungkus };   // untuk pengujian

  const FB_VER = "10.12.2";
  const Firebase = {
    nama: "Online (Firebase)",
    async siapkan() {
      if (this.fs) return;
      const dasar = "https://www.gstatic.com/firebasejs/" + FB_VER + "/";
      await App.muatSkrip(dasar + "firebase-app-compat.js");
      await App.muatSkrip(dasar + "firebase-auth-compat.js");
      await App.muatSkrip(dasar + "firebase-firestore-compat.js");
      if (!firebase.apps.length) firebase.initializeApp(K.firebase);
      this.auth = firebase.auth();
      // login hanya untuk tab/jendela ini: berakhir otomatis saat browser ditutup (komputer kantor dipakai bersama).
      // Login lama yang tersimpan permanen ikut dipindah ke mode ini.
      try { await this.auth.setPersistence(firebase.auth.Auth.Persistence.SESSION); } catch (e) { console.warn("Persistence auth:", e.code || e.message); }
      this.fs = firebase.firestore();
      // simpan salinan di perangkat: tetap bisa dibuka sebentar saat internet putus.
      // TIDAK dibagi antar-tab (synchronizeTabs): login berlaku per tab, sedangkan pada mode berbagi permintaan semua tab dikirim lewat satu tab —
      // bila tab itu belum masuk, tab yang sudah masuk ikut ditolak ("tidak punya izin"). Tab kedua cukup memakai memori.
      try { await this.fs.enablePersistence(); } catch (e) { console.warn("Persistence:", e.code || e.message); }
    },
    async mulai() {
      await this.siapkan();
      const user = await new Promise((ok) => { const henti = this.auth.onAuthStateChanged((u) => { henti(); ok(u); }); });
      if (!user) return false;
      this.user = user;
      // Sesaat setelah login, token kadang belum sampai ke server → "Missing or insufficient permissions".
      // Coba ulang otomatis (perbarui token dulu) sebelum menampilkan galat.
      let snap;
      for (let coba = 1; ; coba++) {
        try { snap = await this.fs.collection("anggota").doc(user.uid).get(); break; }
        catch (e) {
          const izin = e && (e.code === "permission-denied" || /permission|insufficient/i.test(e.message || ""));
          const putus = e && (e.code === "unavailable" || /offline|network/i.test(e.message || ""));
          if (!(izin || putus) || coba >= 3) throw e;
          try { await user.getIdToken(true); } catch (x) {}
          await new Promise((ok) => setTimeout(ok, 1200 * coba));
        }
      }
      if (!snap.exists || snap.data().aktif !== true) {
        await this.auth.signOut();
        throw new Error("Akun ini belum terdaftar atau sedang dinonaktifkan. Hubungi Admin.");
      }
      this.anggota = Object.assign({}, snap.data(), { uid: user.uid });
      return true;
    },
    // NIP diubah menjadi alamat login, misalnya 198501012010011001@beres-bappeda.id
    // Bila kata sandi pernah di-reset Admin, akun login dibuat ulang dengan alamat berversi (NIP.v2@…);
    // peta NIP → alamat login disimpan di loginNip/{nip} (bisa dibaca per NIP saja, tidak bisa didaftar).
    emailDari(nip, versi) { const d = String(nip).trim().toLowerCase(); return (versi > 1 ? d + ".v" + versi : d) + "@" + (K.domainLogin || "beres.app"); },
    async emailLogin(nip) {
      try { const d = await this.fs.collection("loginNip").doc(String(nip).trim()).get(); if (d.exists && d.data().email) return d.data().email; } catch (e) {}
      return this.emailDari(nip);
    },
    async login(nip, sandi) {
      await this.auth.signInWithEmailAndPassword(await this.emailLogin(nip), sandi);
      // kata sandi lama yang belum memenuhi syarat baru → diminta mengganti setelah masuk
      try {
        if (App.cekSandi(sandi, nip)) sessionStorage.setItem(awalan + "sandi_lemah", "1"); else sessionStorage.removeItem(awalan + "sandi_lemah");
        // kata sandi awal = NIP (diberikan Admin): WAJIB diganti saat masuk pertama
        if (String(sandi).replace(/\s/g, "") === String(nip).trim()) sessionStorage.setItem(awalan + "sandi_nip", "1"); else sessionStorage.removeItem(awalan + "sandi_nip");
      } catch (e) {}
      try { sessionStorage.setItem(awalan + "baru_masuk", "1"); } catch (e) {}
      location.reload();
    },
    async keluar() {
      await this.auth.signOut();
      // hapus salinan data di perangkat ini (komputer bersama)
      try { await this.fs.terminate(); await this.fs.clearPersistence(); } catch (e) { console.warn("Bersihkan cache:", e.code || e.message); }
      location.reload();
    },
    async gantiSandi(lama, baru) {
      const cred = firebase.auth.EmailAuthProvider.credential(this.user.email, lama);
      await this.user.reauthenticateWithCredential(cred);
      await this.user.updatePassword(baru);
    },
    uidSaya() { return (this.user || {}).uid || ""; },
    async adaAdmin() { return (await this.fs.collection("sistem").doc("status").get()).exists; },
    async buatAdminPertama(nip, nama, sandi) {
      const cr = await this.auth.createUserWithEmailAndPassword(this.emailDari(nip), sandi);
      const kini = new Date().toISOString();
      const b = this.fs.batch();
      b.set(this.fs.collection("anggota").doc(cr.user.uid), { nip: nip, nama: nama, jabatan: "", peran: "Admin", aktif: true, dibuat: kini });
      b.set(this.fs.collection("sistem").doc("status"), { dibuat: kini });
      await b.commit();
      location.reload();
    },
    async daftarAnggota() {
      const s = await this.fs.collection("anggota").get();
      return s.docs.map((d) => Object.assign({}, d.data(), { uid: d.id }));
    },
    async simpanAnggota(uid, data) { await this.fs.collection("anggota").doc(uid).set(data, { merge: true }); },
    async hapusAnggota(uid) { await this.fs.collection("anggota").doc(uid).delete(); },
    async hapusPetaLogin(nip) { try { await this.fs.collection("loginNip").doc(String(nip).trim()).delete(); } catch (e) {} },
    // Membuat akun login baru tanpa mengeluarkan Admin yang sedang masuk.
    // Bila alamat NIP@… sudah dipakai (akun lama / reset kata sandi), dipakai NIP.v2@…, NIP.v3@…, dst.
    async buatAkun(nip, sandi) {
      const app2 = firebase.apps.find((a) => a.name === "pembuat") || firebase.initializeApp(K.firebase, "pembuat");
      const auth2 = app2.auth();
      try { await auth2.setPersistence(firebase.auth.Auth.Persistence.NONE); } catch (e) {}
      try {
        for (let v = 1; v <= 30; v++) {
          const email = this.emailDari(nip, v);
          try {
            const cr = await auth2.createUserWithEmailAndPassword(email, sandi);
            const peta = this.fs.collection("loginNip").doc(String(nip).trim());
            if (v > 1) {
              try { await peta.set({ email: email, diubah: new Date().toISOString() }); }
              catch (e) { const x = new Error("Akun dibuat, tetapi aturan Firebase belum diperbarui sehingga NIP ini belum bisa dipakai masuk. Tempel ulang isi aturan-firestore.txt di Firebase → Firestore → Rules, lalu ulangi."); x.code = "aturan-lama"; throw x; }
            } else { try { await peta.delete(); } catch (e) {} }
            return cr.user.uid;
          } catch (e) { if (e.code !== "auth/email-already-in-use") throw e; }
        }
        throw new Error("Terlalu banyak akun lama untuk NIP ini. Hapus akun lama di Firebase Console → Authentication.");
      } finally { try { await auth2.signOut(); } catch (e) {} }
    },
    async sinkronPeran(peta) { await this.fs.collection("sistem").doc("peran").set(peta); },
    // Data aplikasi bersama: data/{koleksi}/baris/{id}
    _kol(k) { return this.fs.collection("data").doc(k).collection("baris"); },
    async semua(k, tahun) {
      const q = tahun ? this._kol(k).where("tahun", "==", tahun) : this._kol(k);
      const snap = await q.get();
      return snap.docs.map((d) => Object.assign({}, bukaBungkus(d.data()), { id: d.id }));
    },
    async simpan(k, d) {
      const data = Object.assign({}, d);
      const id = data.id || this._kol(k).doc().id;
      delete data.id;
      await this._kol(k).doc(id).set(bungkus(data));
      return Object.assign({}, data, { id: id });
    },
    async simpanBanyak(k, list) {
      const hasil = [];
      for (let i = 0; i < list.length; i += 400) {
        const batch = this.fs.batch();
        list.slice(i, i + 400).forEach((d) => {
          const data = Object.assign({}, d);
          const id = data.id || this._kol(k).doc().id;
          delete data.id;
          batch.set(this._kol(k).doc(id), bungkus(data));
          hasil.push(Object.assign({}, data, { id: id }));
        });
        await batch.commit();
      }
      return hasil;
    },
    async hapus(k, id) { await this._kol(k).doc(id).delete(); },
    async hapusBanyak(k, ids) {
      for (let i = 0; i < ids.length; i += 400) {
        const batch = this.fs.batch();
        ids.slice(i, i + 400).forEach((id) => batch.delete(this._kol(k).doc(id)));
        await batch.commit();
      }
    },
    async ambil(k, id) { const d = await this._kol(k).doc(id).get(); return d.exists ? Object.assign({}, bukaBungkus(d.data()), { id: d.id }) : null; },
  };

  // "otomatis": dibuka dari file di laptop -> lokal; dibuka dari internet -> firebase
  const fbSiap = !!(K.firebase && K.firebase.apiKey && K.firebase.projectId);
  let mode = K.penyimpanan || "lokal";
  if (mode === "otomatis") mode = location.protocol === "file:" || !fbSiap ? "lokal" : "firebase";
  if (mode === "firebase" && !fbSiap) mode = "lokal";
  App.mode = mode;
  /* Tanda izin (token) login kadang sesaat tidak dikenali server → "Missing or insufficient permissions" padahal akunnya masih masuk.
     Perbarui izin sekali (dipakai bersama semua permintaan yang gagal bersamaan), lalu ulangi permintaan itu satu kali.
     Bila tetap ditolak, berarti perannya memang tidak punya izin → galat diteruskan seperti biasa. */
  App.pengulangIzin = (segarkan, jeda) => {
    let segar = null;
    return async (kerja) => {
      try { return await kerja(); }
      catch (e) {
        if (!(e && (e.code === "permission-denied" || /insufficient permissions/i.test(e.message || "")))) throw e;
        if (!segar) { segar = segarkan(); segar.catch(() => {}); setTimeout(() => { segar = null; }, jeda == null ? 20000 : jeda); }
        if (!(await segar.catch(() => false))) throw e;
        return kerja();
      }
    };
  };
  {
    const ulangi = App.pengulangIzin(async () => {
      const u = Firebase.auth && Firebase.auth.currentUser;
      if (!u) return false;
      await u.getIdToken(true);
      await new Promise((ok) => setTimeout(ok, 800));
      return true;
    });
    const banyak = Firebase.simpanBanyak;
    // id dibuat lebih dulu supaya pengulangan tidak menggandakan data
    Firebase.simpanBanyak = function (k, list) { const l = list.map((d) => (d.id ? d : Object.assign({}, d, { id: this._kol(k).doc().id }))); return ulangi(() => banyak.call(this, k, l)); };
    ["semua", "simpan", "hapus", "hapusBanyak", "ambil"].forEach((n) => { const asli = Firebase[n]; Firebase[n] = function (...a) { return ulangi(() => asli.apply(this, a)); }; });
  }
  const gudang = mode === "firebase" ? Firebase : Lokal;
  App.akun = gudang;

  const cache = {};
  let tahunan = new Set(); // koleksi yang dimuat per tahun anggaran (dari modul dengan perTahun: true)
  const salin = (x) => JSON.parse(JSON.stringify(x));
  function jejak(d) {
    const p = App.pengguna || {};
    const oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : "");
    const kini = new Date().toISOString();
    const r = { _oleh: oleh, _waktu: kini };
    if (!d._dibuatOleh) { r._dibuatOleh = oleh; r._dibuatWaktu = kini; }
    return r;
  }
  /* CATATAN AKTIVITAS (jejak audit): setiap tambah / ubah / hapus / impor dicatat ke koleksi "aktivitas"
     — siapa, kapan, menu apa, data apa. Hanya Admin yang bisa membaca (menu Lainnya → Catatan Aktivitas);
     aturan server melarang siapa pun mengubah atau menghapus catatan. Gagal mencatat tidak mengganggu pekerjaan. */
  const KOLEKSI_LOG = "aktivitas";
  const namaData = (d) => { if (!d) return ""; const n = d.nama || d.uraian || d.judul || d.namaPaket || d.nomor || d.noSp || d.kode || ""; return String(n).slice(0, 120) + (d.register ? " reg. " + d.register : ""); };
  App.catatAktivitas = (aksi, k, info) => {
    if (k === KOLEKSI_LOG || !App.pengguna) return;
    info = info || {};
    const p = App.pengguna;
    const ket = Array.isArray(info.data) ? info.data.slice(0, 5).map(namaData).filter(Boolean).join("; ") + (info.data.length > 5 ? "; …" : "") : namaData(info.data) || info.ket || "";
    const d = {
      waktu: new Date().toISOString(), uid: gudang.uidSaya(), nama: p.nama || "", nip: p.nip || "",
      aksi, koleksi: k, menu: App.modulSekarang || "", jumlah: info.jumlah || 1,
      ket: String(info.ketTambahan ? info.ketTambahan + (ket ? " · " + ket : "") : ket).slice(0, 400),
      dataId: String(info.id || (info.data && !Array.isArray(info.data) && info.data.id) || "").slice(0, 120),
    };
    Promise.resolve().then(() => gudang.simpan(KOLEKSI_LOG, d)).catch((e) => console.warn("Catatan aktivitas tidak tersimpan:", e.code || e.message));
  };
  App.db = {
    info: () => gudang.nama,
    async semua(k) {
      if (!cache[k]) cache[k] = await gudang.semua(k, tahunan.has(k) ? K.tahun : null);
      return salin(cache[k]);
    },
    // semua tahun, tanpa cache (untuk cadangan)
    async semuaLengkap(k) { return gudang.semua(k, null); },
    async simpan(k, d) {
      const baru = !d._dibuatOleh;
      const r = await gudang.simpan(k, Object.assign({}, d, jejak(d)));
      if (cache[k]) {
        const i = cache[k].findIndex((x) => x.id === r.id);
        if (i < 0) cache[k].push(r); else cache[k][i] = r;
      }
      App.catatAktivitas(baru ? "Tambah" : "Ubah", k, { data: r });
      return salin(r);
    },
    // opsi (boleh kosong): { aksi: "Pindah ruangan", ket: "ke Gudang" } → teks di Catatan Aktivitas
    async simpanBanyak(k, list, opsi) {
      const hasil = await gudang.simpanBanyak(k, list);
      delete cache[k];
      if (list && list.length) App.catatAktivitas((opsi && opsi.aksi) || "Simpan banyak", k, { data: list, jumlah: list.length, ketTambahan: opsi && opsi.ket });
      return hasil;
    },
    async hapus(k, id) {
      const lama = cache[k] ? cache[k].find((x) => x.id === id) : null;
      await gudang.hapus(k, id);
      if (cache[k]) cache[k] = cache[k].filter((x) => x.id !== id);
      App.catatAktivitas("Hapus", k, { data: lama, id });
    },
    async hapusBanyak(k, ids) {
      if (!ids || !ids.length) return;
      const s = new Set(ids);
      const lama = cache[k] ? cache[k].filter((x) => s.has(x.id)) : [];
      await gudang.hapusBanyak(k, ids);
      if (cache[k]) cache[k] = cache[k].filter((x) => !s.has(x.id));
      App.catatAktivitas("Hapus banyak", k, { data: lama.length ? lama : null, jumlah: ids.length, ket: lama.length ? "" : ids.slice(0, 5).join("; ") });
    },
    // khusus menu Catatan Aktivitas (Admin): dibaca langsung, tanpa cache
    async aktivitas() { return gudang.semua(KOLEKSI_LOG, null); },
    // berkas besar (foto): satu dokumen dibaca per id, disimpan/dihapus tanpa cache & tanpa catatan aktivitas
    // (catatannya cukup lewat data ringan foto_info)
    async ambil(k, id) { return gudang.ambil(k, id); },
    async simpanSenyap(k, d) { return gudang.simpan(k, d); },
    async hapusSenyap(k, ids) { if (ids && ids.length) await gudang.hapusBanyak(k, ids); },
    lupakan(k) { if (k) delete cache[k]; else Object.keys(cache).forEach((x) => delete cache[x]); },
  };

  /* ------------------------------------------------------------------
     MODUL, MENU & HAK AKSES
     Setiap file modul memanggil App.daftarModul({...}):
       id       : nama unik (sama dengan nama file)
       judul    : tulisan di menu
       ikon     : satu emoji / huruf
       koleksi  : ["nama_koleksi"]  tempat data modul ini
       kolom    : daftar kolom (opsional, dipakai ekspor Excel semua data)
       perTahun : true bila datanya per tahun anggaran (hanya tahun berjalan yang dimuat)
       tampil   : async function(el) { ...isi halaman ke el... }
     Susunan menu & peran pengguna diatur di config.js.
     ------------------------------------------------------------------ */
  // Foto barang (inti/foto.js) disimpan di koleksi tersendiri; yang boleh mengubah KIB / KIR boleh menambah & menghapus foto.
  // Koleksi ini sengaja TIDAK dimasukkan ke "koleksi" modul agar tidak ikut file cadangan .json (terlalu besar).
  App.KOLEKSI_FOTO = ["foto_info", "foto", "foto_kecil"];
  App.daftarModul = (m) => {
    if (/^kib-|^kir$/.test(m.id)) m.koleksiBerkas = App.KOLEKSI_FOTO.slice();
    App.modul[m.id] = m;
  };
  let dimuat = [];   // modul yang berhasil dimuat
  let terlihat = []; // modul yang boleh dilihat pengguna ini

  function idDariMenu(menu) {
    const hasil = [];
    (menu || []).forEach((g) => {
      if (typeof g === "string") hasil.push(g);
      else if (g) {
        (g.modul || []).forEach((x) => hasil.push(x));
        (g.sub || []).forEach((s) => (s.modul || []).forEach((x) => hasil.push(x)));
      }
    });
    return hasil.filter(Boolean);
  }
  // modul di dalam menu besar ("Barang") atau sub-kategori ("Persediaan", "KIB", "KIR")
  // juga boleh langsung nama modul (mis. "spj-kontrak") untuk peran yang hanya boleh membuka menu tertentu (Penyedia)
  const idDiGrup = (judul) => {
    const hasil = [];
    (K.menu || []).forEach((g) => {
      if (!g || typeof g !== "object") return;
      if (g.judul === judul) hasil.push(...idDariMenu([g]));
      (g.sub || []).forEach((s) => { if (s.judul === judul) hasil.push(...(s.modul || [])); });
    });
    if (!hasil.length && idDariMenu(K.menu || []).includes(judul)) hasil.push(judul);
    return hasil;
  };
  function hakPeran(peran, jenis) {
    const p = (K.peran || {})[peran];
    if (!p) return new Set();
    const v = p[jenis];
    if (v === "semua") return "semua";
    const hasil = new Set((v || []).flatMap(idDiGrup));
    // menu yang hanya boleh diubah Admin (config.hanyaAdmin), mis. Master Barang: peran lain cukup melihat
    if (jenis === "tulis") (K.hanyaAdmin || []).forEach((id) => hasil.delete(id));
    return hasil;
  }
  // Satu pengguna boleh punya beberapa peran: haknya digabung.
  // (data lama menyimpan peran sebagai teks, data baru sebagai daftar)
  App.daftarPeranDari = (p) => (Array.isArray(p) ? p : p ? [p] : []);
  App.teksPeran = (p) => App.daftarPeranDari(p).join(", ");
  // tampilan singkat di bawah nama profil: tanpa kata "Operator", mis. "(Persediaan)", "(SPJ, Persediaan)", "(Admin)"
  App.labelPeran = (p) => { const l = App.daftarPeranDari(p).map((x) => String(x).replace(/^Operator\s+/i, "")); return l.length ? "(" + l.join(", ") + ")" : ""; };
  App.peranSaya = () => App.daftarPeranDari((App.pengguna || {}).peran).filter((x) => (K.peran || {})[x]);
  function hakGabung(jenis, peranList) {
    const hasil = new Set();
    for (const p of peranList || App.peranSaya()) {
      const h = hakPeran(p, jenis);
      if (h === "semua") return "semua";
      h.forEach((x) => hasil.add(x));
    }
    return hasil;
  }
  App.bolehLihat = (id) => {
    if (id === "beranda") return true;
    const l = hakGabung("lihat"), t = hakGabung("tulis");
    if ((K.hanyaAdminLihat || []).includes(id)) return t === "semua";
    return l === "semua" || t === "semua" || l.has(id) || t.has(id);
  };
  App.bolehTulis = (id) => {
    const t = hakGabung("tulis");
    return t === "semua" || t.has(id);
  };
  App.adalahAdmin = (peranList) => hakGabung("tulis", peranList) === "semua";
  App.modulAktif = () => terlihat.slice();
  // urutan peran (centang & daftar pengguna): menurut config.urutanPeran; peran yang tidak tercantum di belakang
  App.daftarPeran = () => {
    const asal = Object.keys(K.peran || {}), u = K.urutanPeran || [];
    const no = (p) => { const i = u.indexOf(p); return i < 0 ? 999 + asal.indexOf(p) : i; };
    return asal.slice().sort((a, b) => no(a) - no(b));
  };

  // peta peran -> koleksi yang boleh ditulis (dipakai aturan keamanan Firestore)
  function petaPeran() {
    const peta = {};
    App.daftarPeran().forEach((nama) => {
      const t = hakPeran(nama, "tulis");
      const ids = t === "semua" ? dimuat : [...t];
      peta[nama] = [...new Set(ids.flatMap((id) => [...((App.modul[id] || {}).koleksi || []), ...((App.modul[id] || {}).koleksiBerkas || [])]))];
    });
    return peta;
  }

  let grupTutup = coba.ambil("menu_tutup", {});

  function buatMenu() {
    const item = (id, kelas) => {
      const m = App.modul[id];
      if (!m || !terlihat.includes(id)) return "";
      return '<a class="menu-item ' + (kelas || "") + '" href="#/' + id + '" data-id="' + id + '"><span class="menu-ikon">' + (m.ikon || "•") + "</span>" + App.esc(m.judul) + "</a>";
    };
    let html = "";
    (K.menu || []).forEach((g, gi) => {
      if (typeof g === "string") { html += item(g); return; }
      if (!g) return;
      const kunci = g.judul || "g" + gi;
      let isi = (g.modul || []).map((id) => item(id, "lv1")).join("");
      (g.sub || []).forEach((s) => {
        const isiSub = (s.modul || []).map((id) => item(id, "lv2")).join("");
        if (!isiSub) return;
        const kSub = kunci + "/" + s.judul;
        // sub-kategori tertutup dulu (hanya judulnya), kecuali pernah dibuka pengguna
        const subTutup = grupTutup[kSub] !== false;
        isi += '<div class="menu-subgrup' + (subTutup ? " tutup" : "") + '" data-grup="' + App.esc(kSub) + '">' +
          '<button type="button" class="menu-sub-judul"><span class="menu-ikon">' + (s.ikon || "•") + "</span>" + App.esc(s.judul) + '<span class="panah">▾</span></button>' +
          '<div class="menu-subgrup-isi">' + isiSub + "</div></div>";
      });
      if (!isi) return;
      html += '<div class="menu-grup' + (grupTutup[kunci] ? " tutup" : "") + '" data-grup="' + App.esc(kunci) + '">' +
        '<button type="button" class="menu-grup-judul"><span class="menu-ikon">' + (g.ikon || "") + "</span>" + App.esc(g.judul) + '<span class="panah">▾</span></button>' +
        '<div class="menu-grup-isi">' + isi + "</div></div>";
    });
    const menu = document.getElementById("menu");
    menu.innerHTML = html;
    menu.onclick = (e) => {
      // klik menu = mulai dari tampilan awal menu itu (berkas / tab / ruangan yang terakhir dibuka tidak dibuka lagi);
      // pilihan sub-kegiatan & bulan tetap diingat. Lompat dari halaman lain (mis. tombol "Buka" di Laporan) tidak terpengaruh.
      const a = e.target.closest(".menu-item");
      if (a) {
        (SESI_AWAL[a.dataset.id] || []).forEach((k) => { try { sessionStorage.removeItem(k); } catch (x) {} });
        if (App.modulSekarang === a.dataset.id) { e.preventDefault(); if (location.hash !== "#/" + a.dataset.id) location.hash = "#/" + a.dataset.id; else bukaHalaman(); window.scrollTo(0, 0); }
        return;
      }
      const tb = e.target.closest(".menu-grup-judul, .menu-sub-judul");
      if (!tb) return;
      const g = tb.parentElement;
      g.classList.toggle("tutup");
      grupTutup[g.dataset.grup] = g.classList.contains("tutup");
      coba.taruh("menu_tutup", grupTutup);
    };
  }

  // kunci sesi "tampilan" per menu yang dihapus saat menu diklik (lihat menu.onclick)
  const SESI_AWAL = {
    "spj-gu": ["spjgu_buka"], "spj-perjadin": ["spjpd_buka"], "spj-ls": ["spjls_buka", "spjls_rekap"], "spj-laporan": ["spjlap_tab"],
    "persediaan-sub": ["persediaan_sub_tab"], "penghapusan": ["hapus_tab"], "kir": ["kir_ruangan"], "kontrak-ekatalog": ["kontrak_ekatalog"], "cocok-sp": ["cocok_sp"], "rincian-dpa": ["rincian_dpa"],
  };
  async function bukaHalaman() {
    const id = (location.hash.replace(/^#\/?/, "").split("?")[0]) || terlihat[0];
    const m = App.modul[id] && terlihat.includes(id) ? App.modul[id] : App.modul[terlihat[0]];
    App.modulSekarang = m.id;
    if (App.identitas) App.identitas.pakai();
    document.querySelectorAll(".menu-item").forEach((a) => {
      const on = a.dataset.id === m.id;
      a.classList.toggle("aktif", on);
      if (on) ["menu-subgrup", "menu-grup"].forEach((k) => { const g = a.closest("." + k); if (g) g.classList.remove("tutup"); });
    });
    document.getElementById("samping").classList.remove("buka");
    document.getElementById("kop-cetak").innerHTML =
      "<b>" + App.esc(K.instansi || "") + "</b> · Tahun Anggaran " + App.esc(K.tahun) +
      '<span class="kop-tgl">Dicetak ' + App.esc(new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })) +
      (App.pengguna && App.pengguna.nama ? " oleh " + App.esc(App.pengguna.nama) : "") + "</span>";
    // wadah baru tiap membuka menu: halaman sebelumnya yang terlambat selesai memuat tidak menimpa halaman ini
    const lama = document.getElementById("isi"), isi = lama.cloneNode(false);
    isi.innerHTML = '<p class="kecil">Memuat…</p>';
    lama.replaceWith(isi);
    document.title = m.judul + " · " + (K.namaAplikasi || "");
    try { await m.tampil(isi); }
    catch (e) {
      console.error(e);
      const izin = /permission|insufficient/i.test(e.message || "");
      isi.innerHTML = '<div class="pita">' + (izin ? "Akun Anda tidak punya izin untuk tindakan ini." : "Terjadi kesalahan: " + App.esc(e.message)) + "</div>";
    }
  }
  App.segarkan = bukaHalaman;

  /* ------------------------------------------------------------------
     TABEL + FORM SERBAGUNA (CRUD)
     Membuat halaman daftar + tombol Tambah/Ubah/Hapus/Cetak cukup dengan
     menyebutkan kolomnya. Tombol ubah otomatis disembunyikan bila peran
     pengguna hanya boleh melihat.

     App.crud(el, {
       judul, keterangan, koleksi,
       kolom: [
         { key, label, tipe: "teks"|"angka"|"rupiah"|"pilih"|"tanggal"|"catatan",
           pilihan: [..] atau async () => [{nilai,label}],
           wajib, bawaan, petunjuk, sembunyiDiTabel, sembunyiDiForm,
           hitung: (baris) => nilai   // kolom hitungan (tidak disimpan)
         }, ...
       ],
       saring: { key, label, pilihan, bawaan },   // penyaring di atas tabel (opsional)
       tetap: { tahun: 2026 },                     // isian tetap yang ikut disimpan & dipakai menyaring
       total: ["nilai"],                           // kolom yang dijumlahkan di bawah
       urut: (a, b) => ...,
       sebelumHapus: async (id) => true/false,
       alatTambahan: (bilah, ctx) => {}            // tombol tambahan (opsional)
     })
     ------------------------------------------------------------------ */
  /* Tambahan opsi App.crud:
       kepala: "<html>"                 → disisipkan di bawah judul (mis. tab)
       ubahData: (data) => data         → olah data sebelum tampil (mis. KIB Awal dari _asli)
       hanyaBaca: true                  → tanpa Tambah/Ubah/Hapus
       saringLain: [{ key, label, pilihan? }] → penyaring tambahan; tanpa pilihan = diambil dari isi data
       kelasBaris: (r) => "kelas", kelasSel: (k, r) => "kelas"
       ringkasan: (data, st) => "<html>" → di atas tabel (mis. rekap kondisi)
       kunciUrut: { key: (r) => nilai } → kunci urut khusus (mis. golongan)
     Setiap tabel bisa diurutkan: klik judul kolom, atau pilih di "Urutkan". */
  App.crud = async function (el, o) {
    const bisaTulis = App.bolehTulis(App.modulSekarang) && !o.hanyaBaca;
    const kunciUrutLokal = "urut_" + (App.modulSekarang || "") + "_" + (o.judul || "");
    const urutTersimpan = coba.ambil(kunciUrutLokal, null) || {};
    const st = { cari: "", saring: o.saring ? (o.saring.bawaan != null ? o.saring.bawaan : "") : "", lain: {}, urutKey: urutTersimpan.key || "", urutArah: urutTersimpan.arah || 1 };
    const peta = {}; // key -> { nilai: label }
    const daftarPilihan = {};
    const labelForm = {};

    async function siapkanPilihan() {
      for (const k of o.kolom) {
        if (k.tipe !== "pilih" && k.tipe !== "multi") continue;
        let p = typeof k.pilihan === "function" ? await k.pilihan() : k.pilihan || [];
        p = p.map((x) => (typeof x === "object" ? x : { nilai: x, label: String(x) }));
        daftarPilihan[k.key] = p;
        peta[k.key] = {};       // tampilan di TABEL (boleh versi pendek: x.pendek)
        labelForm[k.key] = {};  // tampilan di FORM (lengkap, mis. "kode rekening + nama")
        p.forEach((x) => { peta[k.key][x.nilai] = x.pendek || x.label; labelForm[k.key][x.nilai] = x.label; });
      }
      if (o.saring) {
        const p = typeof o.saring.pilihan === "function" ? await o.saring.pilihan() : o.saring.pilihan;
        o._saringPilihan = p.map((x) => (typeof x === "object" ? x : { nilai: x, label: String(x) }));
      }
    }

    const nilaiSel = (k, r) => (k.hitung ? k.hitung(r) : r[k.key]);
    function tampilSel(k, r) {
      const v = nilaiSel(k, r);
      if (k.tipe === "pilih") return App.esc(peta[k.key][v] != null ? peta[k.key][v] : v);
      if (k.tipe === "multi") return App.esc((Array.isArray(v) ? v : v ? [v] : []).map((x) => (peta[k.key][x] != null ? peta[k.key][x] : x)).join("; "));
      if (k.tipe === "angka" || k.tipe === "rupiah") return v === "" || v == null ? "" : App.rp(v);
      return App.esc(v);
    }
    const kolomTabel = o.kolom.filter((k) => !k.sembunyiDiTabel);
    const angkaKol = (k) => k.tipe === "angka" || k.tipe === "rupiah";
    // kolom tombol di ujung kanan (tidak ikut cetak / Excel): Ubah/Hapus bagi yang boleh mengubah,
    // + tombol khusus modul (o.aksiBaris, mis. 📷 foto) yang juga tampil bagi yang hanya melihat
    const adaAksi = bisaTulis || !!o.aksiBaris;

    async function gambar() {
      if (o.sebelumGambar) await o.sebelumGambar();
      let data = await App.db.semua(o.koleksi);
      if (o.ubahData) data = o.ubahData(data);
      if (o.tetap) data = data.filter((r) => Object.keys(o.tetap).every((x) => r[x] == null || r[x] == o.tetap[x]));
      if (o.saringBaris) data = data.filter(o.saringBaris);          // mis. pembagian kerja per bidang
      if (o.saring && st.saring !== "") data = data.filter((r) => String(r[o.saring.key]) === String(st.saring));
      isiSaringLain(data);
      // ringkasan (kartu kondisi) dihitung dari data yang sudah tersaring kategori/nama/tahun, tetapi belum tersaring kartu itu sendiri
      const sebelumLain = saringLainKecuali(data, (s) => s.kartu);
      data = saringLainKecuali(data, () => false);
      if (st.cari) {
        // setiap kata yang diketik harus ada (urutan bebas) di isi baris + kata kunci tambahan modul (o.teksCari)
        const kata = st.cari.toLowerCase().split(/\s+/).filter(Boolean);
        data = data.filter((r) => { const t = (kolomTabel.map((k) => String(tampilSel(k, r))).join(" ") + " " + (o.teksCari ? o.teksCari(r) : "")).toLowerCase(); return kata.every((w) => t.includes(w)); });
      }
      if (o.urut) data.sort(o.urut);
      const kUrut = st.urutKey && o.kolom.find((k) => k.key === st.urutKey);
      if (kUrut) {
        const kunci = (o.kunciUrut || {})[kUrut.key] || ((r) => { const v = nilaiSel(kUrut, r); return kUrut.tipe === "pilih" ? (peta[kUrut.key][v] != null ? peta[kUrut.key][v] : v) : v; });
        const kosong = (v) => v === "" || v == null;
        data = data.map((r, i) => ({ r, i, v: kunci(r) })).sort((a, b) => {
          if (kosong(a.v) !== kosong(b.v)) return kosong(a.v) ? 1 : -1;   // yang kosong selalu di bawah
          let c;
          if (typeof a.v === "number" && typeof b.v === "number") c = a.v - b.v;
          else if (angkaKol(kUrut)) c = (Number(a.v) || 0) - (Number(b.v) || 0);
          else c = String(a.v).localeCompare(String(b.v), "id", { numeric: true, sensitivity: "base" });
          return c * st.urutArah || a.i - b.i;
        }).map((x) => x.r);
      }
      const ring = el.querySelector(".ringkasan-crud");
      if (ring) ring.innerHTML = o.ringkasan ? o.ringkasan(data, st, sebelumLain) : "";
      const pu = el.querySelector(".pilih-urut");
      if (pu) pu.value = st.urutKey;
      const ar = el.querySelector(".arah-urut");
      if (ar) { ar.textContent = st.urutArah > 0 ? "↑ A–Z" : "↓ Z–A"; ar.hidden = !st.urutKey; }

      let html = '<div class="tabel-bungkus"><table><thead><tr><th>No</th>';
      kolomTabel.forEach((k) => (html += '<th class="bisa-urut ' + (angkaKol(k) ? "angka" : "") + '" data-urut="' + App.esc(k.key) + '" title="Klik untuk mengurutkan">' + App.esc(k.label) + (st.urutKey === k.key ? (st.urutArah > 0 ? " ▲" : " ▼") : "") + "</th>"));
      html += (adaAksi ? '<th class="aksi"></th>' : "") + "</tr></thead><tbody>";
      if (!data.length) html += '<tr><td colspan="' + (kolomTabel.length + 2) + '" class="kosong">Belum ada data.' + (bisaTulis ? " Klik “+ Tambah”." : "") + "</td></tr>";
      data.forEach((r, i) => {
        const kb = [o.klikBaris ? "baris-klik" : "", o.kelasBaris ? o.kelasBaris(r) || "" : ""].filter(Boolean).join(" ");
        html += '<tr data-id="' + App.esc(r.id) + '"' + (kb ? ' class="' + kb + '"' : "") + ' title="' + App.esc(o.klikBaris && o.judulKlik ? o.judulKlik : r._oleh ? "Terakhir diubah: " + r._oleh + ", " + App.waktu(r._waktu) : "") + '"><td>' + (i + 1) + "</td>";
        kolomTabel.forEach((k) => (html += '<td class="' + (angkaKol(k) ? "angka " : "") + (o.kelasSel ? o.kelasSel(k, r) || "" : "") + '">' + tampilSel(k, r) + "</td>"));
        if (adaAksi) html += '<td class="aksi">' + (o.aksiBaris ? o.aksiBaris(r) : "") + (bisaTulis ? '<button class="tombol kecil-btn" data-ubah="' + r.id + '">Ubah</button> ' + (o.terkunci && o.terkunci(r) ? '<span class="kecil" title="' + App.esc(o.ketKunci || "Terkunci") + '">🔒</span>' : '<button class="tombol kecil-btn bahaya" data-hapus="' + r.id + '">Hapus</button>') : "") + "</td>";
        html += "</tr>";
      });
      if (o.total && data.length) {
        html += '<tr class="total"><td></td>';
        kolomTabel.forEach((k, i) => {
          if (o.total.includes(k.key)) html += '<td class="angka">' + App.rp(data.reduce((s, r) => s + (Number(nilaiSel(k, r)) || 0), 0)) + "</td>";
          else html += "<td>" + (i === 0 ? "JUMLAH" : "") + "</td>";
        });
        html += (adaAksi ? '<td class="aksi"></td>' : "") + "</tr>";
      }
      html += "</tbody></table></div>";
      el.querySelector(".wadah-tabel").innerHTML = html;
      el.querySelector(".hitung-baris").textContent = data.length + " baris";
      dataTampil = data;
    }

    // nilai penyaring tambahan sebuah baris: kolom data (r[key]) atau hitungan (s.nilai, mis. kategori dari kode barang)
    const nilaiLain = (s, r) => { const v = s.nilai ? s.nilai(r) : r[s.key]; return String(v == null ? "" : v).trim(); };
    // terapkan semua penyaring tambahan, kecuali yang memenuhi lewati(s)
    const saringLainKecuali = (data, lewati) => (o.saringLain || []).reduce((d, s) => {
      const v = st.lain[s.key];
      return v == null || v === "" || lewati(s) ? d : d.filter((r) => nilaiLain(s, r) === String(v));
    }, data);
    // pilihan penyaring tambahan: tetap (s.pilihan) atau diambil dari isi data (mis. tahun);
    // pilihan saling menyesuaikan, mis. setelah memilih kategori "Komputer", daftar nama barang hanya berisi barang komputer
    function isiSaringLain(data) {
      (o.saringLain || []).forEach((s) => {
        const sel = el.querySelector('.saring-lain[data-key="' + s.key + '"]');
        if (!sel) return;
        let p = s.pilihan;
        if (!p) p = [...new Set(saringLainKecuali(data, (x) => x === s).map((r) => nilaiLain(s, r)).filter(Boolean))].sort((a, b) => (s.turun ? b.localeCompare(a, "id", { numeric: true }) : a.localeCompare(b, "id", { numeric: true })));
        const v = st.lain[s.key] || "";
        sel.innerHTML = '<option value="">Semua ' + App.esc(s.label) + "</option>" +
          p.map((x) => '<option value="' + App.esc(x) + '"' + (String(x) === v ? " selected" : "") + ">" + App.esc(x) + "</option>").join("") +
          (v && !p.map(String).includes(v) ? '<option value="' + App.esc(v) + '" selected>' + App.esc(v) + "</option>" : "");
      });
    }
    const aturUrut = (key, arah) => {
      st.urutKey = key || "";
      st.urutArah = arah || 1;
      coba.taruh(kunciUrutLokal, { key: st.urutKey, arah: st.urutArah });
      gambar();
    };

    // Ekspor Excel: baris yang sedang tampil, SEMUA kolom (termasuk yang disembunyikan di tabel); pilihan ditulis lengkap
    let dataTampil = [];
    async function keExcelCrud() {
      const kol = o.kolom;
      const isi = (k, r) => {
        const v = nilaiSel(k, r);
        if (v === "" || v == null) return "";
        if (k.tipe === "pilih") return (labelForm[k.key] || {})[v] != null ? labelForm[k.key][v] : v;
        if (k.tipe === "multi") return (Array.isArray(v) ? v : [v]).map((x) => ((labelForm[k.key] || {})[x] != null ? labelForm[k.key][x] : x)).join("; ");
        if (angkaKol(k)) return Number(v) || 0;
        return typeof v === "object" ? JSON.stringify(v) : v;
      };
      const baris = [["No"].concat(kol.map((k) => k.label))].concat(dataTampil.map((r, i) => [i + 1].concat(kol.map((k) => isi(k, r)))));
      if (o.total && dataTampil.length)
        baris.push(["JUMLAH"].concat(kol.map((k) => (o.total.includes(k.key) ? dataTampil.reduce((s, r) => s + (Number(nilaiSel(k, r)) || 0), 0) : ""))));
      const mod = App.modul[App.modulSekarang] || {};
      const nama = (o.judul || "Data") + (mod.perTahun ? " TA " + K.tahun : "") + (st.saring !== "" && o.saring ? " - " + ((o._saringPilihan.find((x) => String(x.nilai) === String(st.saring)) || {}).label || st.saring) : "");
      await App.keExcel(nama.replace(/[\\/:*?"<>|]/g, " ") + ".xlsx", [{ nama: o.judulSatuan || o.judul || "Data", baris,
        lebar: [5].concat(kol.map((k) => (angkaKol(k) ? 15 : k.tipe === "catatan" ? 40 : k.tipe === "tanggal" ? 12 : Math.min(45, Math.max(12, k.label.length + 2))))) }]);
    }

    function isianHtml(k, nilai) {
      const id = "f_" + k.key;
      const kelas = k.wajib ? "wajib" : "";
      const v = nilai != null ? nilai : k.bawaan != null ? (typeof k.bawaan === "function" ? k.bawaan() : k.bawaan) : "";
      let input;
      if (k.tipe === "pilih") {
        const p = daftarPilihan[k.key];
        if (p.length > 8 || k.cari) {
          // banyak pilihan -> kotak CARI: ketik sebagian kode/nama, daftar langsung tersaring
          input = '<div class="pilih-cari" data-key="' + App.esc(k.key) + '">' +
            '<input id="' + id + '" value="' + App.esc(v !== "" && v != null ? labelForm[k.key][v] || "" : "") + '" placeholder="🔍 Ketik kode atau nama untuk mencari…" autocomplete="off" spellcheck="false">' +
            '<div class="pilih-cari-daftar" hidden></div></div>';
        } else {
          input = '<select id="' + id + '"><option value="">— pilih —</option>' +
            p.map((x) => '<option value="' + App.esc(x.nilai) + '"' + (String(x.nilai) === String(v) ? " selected" : "") + ">" + App.esc(x.label) + "</option>").join("") + "</select>";
        }
      } else if (k.tipe === "multi") {
        // pilih banyak: centang beberapa pilihan, dengan kotak saring
        const pilih = new Set((Array.isArray(v) ? v : v ? [v] : []).map(String));
        // isian tersimpan yang tidak ada di daftar pilihan (mis. sub-kegiatan TA lain / kode berubah setelah DPA diunggah ulang)
        // tetap ditampilkan & tercentang, supaya tidak terhapus diam-diam saat disimpan; hilangkan centangnya bila memang tidak dipakai lagi
        const adaDiDaftar = new Set(daftarPilihan[k.key].map((x) => String(x.nilai)));
        const yatim = [...pilih].filter((x) => !adaDiDaftar.has(x));
        input = '<div class="pilih-multi" id="' + id + '"><input type="search" class="multi-cari" placeholder="🔍 Saring pilihan…">' +
          '<div class="multi-daftar">' +
          yatim.map((x) => '<label class="centang-ringan multi-item" title="Tersimpan sebelumnya, tetapi tidak ada di daftar pilihan saat ini" style="color:#b26a00"><input type="checkbox" value="' + App.esc(x) + '" checked> ⚠ ' + App.esc(x) + ' <span class="kecil">(tersimpan sebelumnya — tidak ada di daftar TA ini)</span></label>').join("") +
          daftarPilihan[k.key].map((x) => '<label class="centang-ringan multi-item"><input type="checkbox" value="' + App.esc(x.nilai) + '"' + (pilih.has(String(x.nilai)) ? " checked" : "") + '> ' + App.esc(x.label) + "</label>").join("") +
          "</div></div>";
      } else if (k.tipe === "catatan") {
        input = '<textarea id="' + id + '" rows="2">' + App.esc(v) + "</textarea>";
      } else if (k.tipe === "tanggal") {
        input = '<input id="' + id + '" type="date" value="' + App.esc(v) + '">';
      } else if (angkaKol(k)) {
        input = '<input id="' + id + '" inputmode="decimal" value="' + App.esc(v === "" ? "" : App.rp(v)) + '">';
      } else {
        input = '<textarea id="' + id + '" rows="1" class="satu-baris">' + App.esc(v) + "</textarea>";
      }
      return '<div class="isian"><label for="' + id + '" class="' + kelas + '">' + App.esc(k.label) + "</label>" + input + (k.petunjuk ? '<div class="kecil">' + App.esc(k.petunjuk) + "</div>" : "") + "</div>";
    }

    function bukaForm(baris) {
      const dlg = document.createElement("dialog");
      const kolomForm = o.kolom.filter((k) => !k.hitung && !k.sembunyiDiForm);
      const kolomKunci = baris && o.terkunci && o.terkunci(baris) ? o.kolomKunci || [] : [];   // isian dari file upload: hanya dibaca
      const infoJejak = baris && baris._oleh
        ? '<div class="kecil">Dibuat: ' + App.esc(baris._dibuatOleh || "-") + ", " + App.esc(App.waktu(baris._dibuatWaktu)) +
          "<br>Terakhir diubah: " + App.esc(baris._oleh) + ", " + App.esc(App.waktu(baris._waktu)) + "</div>"
        : "";
      dlg.innerHTML = '<form method="dialog"><div class="dialog-kepala">' + (baris ? "Ubah" : "Tambah") + " " + App.esc(o.judulSatuan || o.judul) + '</div><div class="dialog-isi">' + (kolomKunci.length ? '<div class="pita">🔒 ' + App.esc(o.ketKunci || "") + "</div>" : "") +
        kolomForm.map((k) => isianHtml(k, baris ? baris[k.key] : o.saring && k.key === o.saring.key && st.saring !== "" ? st.saring : null)).join("") + infoJejak +
        '</div><div class="dialog-kaki"><button class="tombol" value="batal" formnovalidate>Batal</button><button class="tombol utama" value="simpan">Simpan</button></div></form>';
      document.body.appendChild(dlg);
      setTimeout(() => App.pasTinggi(dlg), 0);
      dlg.querySelectorAll(".pilih-cari").forEach((w) => App.pasangCari(w, daftarPilihan[w.dataset.key]));
      kolomKunci.forEach((k) => { const z = dlg.querySelector("#f_" + k); if (z) z.disabled = true; });
      dlg.querySelectorAll(".pilih-multi").forEach((w) => {
        const cari = w.querySelector(".multi-cari");
        cari.oninput = () => { const q = cari.value.toLowerCase().split(/\s+/).filter(Boolean); w.querySelectorAll(".multi-item").forEach((l) => (l.hidden = !q.every((x) => l.textContent.toLowerCase().includes(x)))); };
        cari.onkeydown = (e) => { if (e.key === "Enter") e.preventDefault(); };
      });
      // o.pegawai: nama & NIP dipilih dari Daftar Pegawai (inti/pegawai.js)
      let ambilPg = null;
      if (o.pegawai && App.pasangPilihPegawai) App.pegawaiBertugas().then((pg) => { const b = baris || {}, f = (k) => "f_" + k; if (!pg.length) return;
        ambilPg = App.pasangPilihPegawai(dlg, { pegawai: pg, judul: o.pegawai.judul, id: b[o.pegawai.id], nama: b[o.pegawai.nama], manual: b.pegawaiManual,
          peta: Object.fromEntries(Object.entries(o.pegawai.peta).map(([k, g]) => [f(k), g])), kunci: o.pegawai.kunci.map(f) }); });
      dlg.addEventListener("close", async () => {
        if (dlg.returnValue !== "simpan") return dlg.remove();
        const d = Object.assign({}, baris || {}, o.tetap || {});
        if (ambilPg) { const x = ambilPg(); d[o.pegawai.id] = x.id; d.pegawaiManual = x.manual; }
        for (const k of kolomForm) {
          if (kolomKunci.includes(k.key)) continue;
          const inp = dlg.querySelector("#f_" + k.key);
          if (k.tipe === "multi") {
            const nilai = [...inp.querySelectorAll(".multi-daftar input:checked")].map((x) => (daftarPilihan[k.key].find((p) => String(p.nilai) === x.value) || { nilai: x.value }).nilai);
            if (k.wajib && !nilai.length) { App.toast("“" + k.label + "” wajib dipilih."); dlg.showModal(); return; }
            d[k.key] = nilai;
            continue;
          }
          let v = inp.value.trim();
          if (k.tipe === "pilih") {
            const p = daftarPilihan[k.key];
            if (inp.tagName === "INPUT") {
              const cocok = p.find((x) => x.label === v);
              v = cocok ? cocok.nilai : v ? null : "";
            } else {
              const cocok = p.find((x) => String(x.nilai) === v);
              v = cocok ? cocok.nilai : "";
            }
            if (v === null) { App.toast("“" + k.label + "”: pilih dari daftar yang ada."); dlg.showModal(); return; }
          } else if (angkaKol(k)) v = v === "" ? "" : App.angka(v);
          if (k.wajib && (v === "" || v == null)) { App.toast("“" + k.label + "” wajib diisi."); dlg.showModal(); return; }
          d[k.key] = v;
        }
        try {
          // sebelumSimpan mengembalikan false → batal simpan, form dibuka lagi untuk diperbaiki
          if (o.sebelumSimpan && (await o.sebelumSimpan(d, baris || null)) === false) { dlg.showModal(); return; }
          await App.db.simpan(o.koleksi, d);
          dlg.remove();
          App.toast("Tersimpan.");
          await gambar();
        } catch (e) {
          const izin = /permission|insufficient/i.test(e.message || "");
          App.toast(izin ? "Akun Anda tidak punya izin mengubah data ini." : "Gagal menyimpan: " + e.message, 6000);
          if (!izin) dlg.showModal(); else dlg.remove();
        }
      });
      dlg.showModal();
    }

    await siapkanPilihan();
    el.innerHTML =
      "<h1>" + App.esc(o.judul) + "</h1>" + (o.keterangan ? '<p class="ket">' + o.keterangan + "</p>" : "") +
      (o.kepala || "") +
      (bisaTulis || o.hanyaBaca ? "" : '<div class="pita">Peran Anda hanya boleh <b>melihat dan mencetak</b> menu ini.</div>') +
      (o.saringBaris ? App.pitaBidang() : "") +
      '<div class="kartu"><div class="baris-alat">' +
      (bisaTulis ? '<button class="tombol utama" data-tambah>+ Tambah</button>' : "") +
      (o.saring ? '<select class="saring"><option value="">Semua ' + App.esc(o.saring.label) + "</option>" +
        o._saringPilihan.map((x) => '<option value="' + App.esc(x.nilai) + '"' + (String(x.nilai) === String(st.saring) ? " selected" : "") + ">" + App.esc(x.label) + "</option>").join("") + "</select>" : "") +
      (o.saringLain || []).map((s) => '<select class="saring-lain" data-key="' + App.esc(s.key) + '" title="Saring menurut ' + App.esc(s.label) + '"></select>').join("") +
      '<input class="cari" type="search" placeholder="' + App.esc(o.placeholderCari || "Cari…") + '"' + (o.placeholderCari ? ' style="min-width:320px"' : "") + ">" +
      '<select class="pilih-urut" title="Urutkan tabel menurut kolom"><option value="">↕ Urutan bawaan</option>' +
        o.kolom.filter((k) => !k.sembunyiDiTabel || (o.kunciUrut || {})[k.key]).map((k) => '<option value="' + App.esc(k.key) + '">Urut: ' + App.esc(k.label) + "</option>").join("") + "</select>" +
      '<button type="button" class="tombol arah-urut" title="Balik urutan" hidden></button>' +
      '<button class="tombol" data-cetak>🖨 Cetak</button>' +
      '<button class="tombol" data-excel-crud title="Ekspor data yang sedang tampil (sesuai pencarian & saringan) ke Excel">⤓ Excel</button>' +
      '<span class="alat-tambahan"></span>' +
      '<span class="kecil dorong hitung-baris"></span></div><div class="ringkasan-crud tak-cetak"></div><div class="wadah-tabel"></div></div>';

    if (bisaTulis) el.querySelector("[data-tambah]").onclick = () => bukaForm(null);
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-excel-crud]").onclick = () => keExcelCrud().catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
    el.querySelector(".cari").oninput = (e) => { st.cari = e.target.value; gambar(); };
    if (o.saring) el.querySelector(".saring").onchange = (e) => { st.saring = e.target.value; gambar(); };
    el.querySelectorAll(".saring-lain").forEach((s) => (s.onchange = () => { st.lain[s.dataset.key] = s.value; gambar(); }));
    el.querySelector(".pilih-urut").onchange = (e) => aturUrut(e.target.value, 1);
    el.querySelector(".arah-urut").onclick = () => aturUrut(st.urutKey, -st.urutArah);
    // klik pada ringkasan (mis. kartu kondisi) → isi penyaring tambahan
    el.querySelector(".ringkasan-crud").onclick = (e) => {
      const t = e.target.closest("[data-saring-key]");
      if (!t) return;
      st.lain[t.dataset.saringKey] = st.lain[t.dataset.saringKey] === t.dataset.saringNilai ? "" : t.dataset.saringNilai;
      gambar();
    };
    el.querySelector(".wadah-tabel").addEventListener("click", (e) => {
      const th = e.target.closest("th[data-urut]");
      if (!th) return;
      e.stopImmediatePropagation();
      aturUrut(th.dataset.urut, st.urutKey === th.dataset.urut ? -st.urutArah : 1);
    }, true);
    el.querySelector(".wadah-tabel").onclick = async (e) => {
      if (o.klikAksi && (await o.klikAksi(e))) return;   // tombol khusus modul (o.aksiBaris)
      const ub = e.target.getAttribute("data-ubah");
      const hp = e.target.getAttribute("data-hapus");
      // klik baris (bukan tombol Ubah/Hapus) → aksi khusus modul, mis. membuka daftar kontrak
      if (o.klikBaris && !ub && !hp && !e.target.closest("button")) {
        const tr = e.target.closest("tr[data-id]");
        if (tr) { const data = await App.db.semua(o.koleksi); const r = data.find((x) => x.id === tr.dataset.id); if (r) o.klikBaris(r); }
        return;
      }
      if (!bisaTulis) return;
      if (ub) { const data = await App.db.semua(o.koleksi); bukaForm(data.find((x) => x.id === ub)); }
      if (hp && o.terkunci) { const r = (await App.db.semua(o.koleksi)).find((x) => x.id === hp); if (r && o.terkunci(r)) return App.toast("🔒 " + (o.ketKunci || "Data ini terkunci."), 7000); }
      if (hp && confirm("Hapus baris ini?")) {
        if (o.sebelumHapus && !(await o.sebelumHapus(hp))) return;
        try { await App.db.hapus(o.koleksi, hp); App.toast("Dihapus."); gambar(); }
        catch (x) { App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin menghapus." : "Gagal menghapus: " + x.message, 6000); }
      }
    };
    if (o.alatTambahan) o.alatTambahan(el.querySelector(".alat-tambahan"), { gambar: gambar, st: st, bisaTulis: bisaTulis });
    await gambar();
    return { gambar: gambar, st: st, data: () => dataTampil };
  };

  /* ------------------------------------------------------------------
     KIB A–F: dua tab
       📥 KIB Awal (sesuai file upload)  — salinan isi file BMD (_asli), hanya lihat/cetak/Excel
       ✏️ KIB Perubahan / Perbaikan      — data kerja; baris/sel yang berbeda dari file ditandai kuning
     + saring kondisi & tahun, rekap kondisi (klik kartu untuk menyaring, mis. barang rusak).
     Ruangan barang dipilih/dipindah di menu KIR saja.
     ------------------------------------------------------------------ */
  /* Kategori (kelompok) barang dari kode barang BMD, mis. "1.3.2.10.01.02.001" → "1.3.2.10 Komputer"
     (kodefikasi barang milik daerah, Permendagri 108/2016). Kode yang tidak dikenal tetap tampil sebagai kodenya. */
  const KATEGORI_BARANG = {
    "1.3.1.01": "Tanah",
    "1.3.2.01": "Alat Besar", "1.3.2.02": "Alat Angkutan", "1.3.2.03": "Alat Bengkel dan Alat Ukur", "1.3.2.04": "Alat Pertanian",
    "1.3.2.05": "Alat Kantor dan Rumah Tangga", "1.3.2.06": "Alat Studio, Komunikasi dan Pemancar", "1.3.2.07": "Alat Kedokteran dan Kesehatan",
    "1.3.2.08": "Alat Laboratorium", "1.3.2.09": "Alat Persenjataan", "1.3.2.10": "Komputer", "1.3.2.11": "Alat Eksplorasi",
    "1.3.2.12": "Alat Pengeboran", "1.3.2.13": "Alat Produksi, Pengolahan dan Pemurnian", "1.3.2.14": "Alat Bantu Eksplorasi",
    "1.3.2.15": "Alat Keselamatan Kerja", "1.3.2.16": "Alat Peraga", "1.3.2.17": "Peralatan Proses/Produksi", "1.3.2.18": "Rambu-Rambu",
    "1.3.2.19": "Peralatan Olahraga",
    "1.3.3.01": "Bangunan Gedung", "1.3.3.02": "Monumen",
    "1.3.4.01": "Jalan dan Jembatan", "1.3.4.02": "Bangunan Air", "1.3.4.03": "Instalasi", "1.3.4.04": "Jaringan",
  };
  App.kategoriBarang = (kode) => {
    const m = String(kode || "").trim().match(/^(\d+\.\d+\.\d+\.\d+)/);
    if (!m) return "";
    const k = m[1].split(".").map((x, i) => (i === 3 ? x.padStart(2, "0") : x)).join(".");
    return k + " " + (KATEGORI_BARANG[k] || "(kelompok " + k.split(".")[3] + ")");
  };

  /* KIB AWAL: salinan isi file KIB (BMD) terakhir yang diunggah, disimpan TERPISAH dari data kerja (koleksi "kib_awal", satu dokumen per KIB),
     jadi tidak ikut berubah oleh KIR, Pemegang Barang, KIB Perubahan, atau penghapusan. Hanya berubah lewat unggah file KIB,
     atau diubah Admin sesudah klik "Buka kunci". Dipakai sebagai dasar kontrol jumlah KIB di aplikasi.
     { id: "B", file, waktu, isi: "[{id, _sumber, kode, register, …}]" }   (isi = teks JSON) */
  const KUNCI_KIB = ["nama", "kode", "register", "tahun", "harga", "kualifikasi", "asal"];
  const hurufKib = (koleksi) => ((String(koleksi).match(/kib_([a-f])$/i) || [])[1] || "").toUpperCase();
  const teksKib = (v) => (v == null ? "" : String(v).trim());
  App.kibAwal = {
    async ambil(koleksi) {
      const H = hurufKib(koleksi), d = (await App.db.semua("kib_awal").catch(() => [])).find((x) => x.id === H);
      if (d) { try { return { H, tetap: true, file: d.file || "", waktu: d.waktu || "", baris: JSON.parse(d.isi) }; } catch (e) { console.warn("KIB Awal rusak:", e); } }
      // belum pernah disimpan terpisah: dari salinan file yang menempel di barangnya
      return { H, tetap: false, file: "", waktu: "", baris: (await App.db.semua(koleksi)).filter((r) => r._asli).map((r) => Object.assign({ kualifikasi: r.kualifikasi || "" }, r._asli, { id: r.id, _sumber: r._sumber || "" })) };
    },
    async simpan(H, baris, info, aksi, ket) {
      await App.db.simpanSenyap("kib_awal", { id: H, file: info.file || "", waktu: info.waktu || new Date().toISOString(), n: baris.length, nilai: baris.reduce((s, r) => s + (Number(r.harga) || 0), 0), isi: JSON.stringify(baris) });
      App.db.lupakan("kib_awal");
      App.catatAktivitas(aksi, "kib_awal", { id: H, jumlah: aksi === "Ubah" ? 1 : baris.length, ket: "KIB Awal " + H + " · " + ket });
    },
    // sesudah unggah file KIB; kualifikasi yang tidak ada di file itu tetap memakai isi sebelumnya
    async dariImpor(H, data, file) {
      const lama = await App.kibAwal.ambil("kib_" + H.toLowerCase()), peta = Object.fromEntries(lama.baris.map((r) => [r.id, r])), kual = new Set(data.map((d) => d.kualifikasi).filter(Boolean));
      const baris = data.map((d) => { const r = Object.assign({ kualifikasi: d.kualifikasi || "" }, d._asli, { id: d.id, _sumber: d._sumber || "" }), l = peta[d.id] || {}; ["ket", "pemakai"].forEach((k) => { if (!r[k] && l[k]) r[k] = l[k]; }); return r; });
      const ids = new Set(data.map((d) => d.id)), sisa = kual.size && lama.tetap ? lama.baris.filter((r) => r.kualifikasi && !kual.has(r.kualifikasi) && !ids.has(r.id)) : [];
      await App.kibAwal.simpan(H, baris.concat(sisa), { file }, "Impor KIB", file);
    },
    banding(awal, data) {
      const peta = Object.fromEntries(data.map((r) => [r.id, r])), diFile = new Set(awal.map((r) => r.id)), jml = (a) => a.reduce((s, r) => s + (Number(r.harga) || 0), 0);
      const h = { nAwal: awal.length, nilaiAwal: jml(awal), n: data.length, nilai: jml(data), hilang: awal.filter((r) => !peta[r.id]), tambah: data.filter((r) => !diFile.has(r.id)), beda: [] };
      awal.forEach((r) => { const k = peta[r.id] && KUNCI_KIB.filter((z) => teksKib(peta[r.id][z]) !== teksKib(r[z])); if (k && k.length) h.beda.push({ awal: r, kini: peta[r.id], kolom: k }); });
      h.sama = !h.hilang.length && !h.beda.length && !h.tambah.length;
      return h;
    },
    // panel perbandingan KIB Awal ↔ data aplikasi
    async html(koleksi, tombol) {
      const A = await App.kibAwal.ambil(koleksi); if (!A.tetap) return "";
      const h = App.kibAwal.banding(A.baris, await App.db.semua(koleksi)), e = App.esc, rp = App.rp, L = { nama: "nama", kode: "kode", register: "register", tahun: "tahun", harga: "harga", kualifikasi: "kualifikasi", asal: "asal usul" };
      const daftar = (a, f) => a.slice(0, 10).map((x) => "<li>" + f(x) + "</li>").join("") + (a.length > 10 ? "<li>… dan " + (a.length - 10) + " lagi</li>" : ""), isiK = (k, v) => (k === "harga" ? "Rp " + rp(v) : e(teksKib(v) || "(kosong)"));
      const isi = "<b>Kontrol KIB " + A.H + "</b> — KIB Awal: <b>" + rp(h.nAwal) + " barang, Rp " + rp(h.nilaiAwal) + "</b> · KIB di aplikasi: <b>" + rp(h.n) + " barang, Rp " + rp(h.nilai) + '</b> <span class="kecil">(' + e(A.file) + (A.waktu ? ", " + e(App.waktu(A.waktu)) : "") + ")</span>";
      if (h.sama) return '<div class="pita kontrol-kib tak-cetak" style="background:var(--utama-lembut);border-color:var(--utama)">✅ ' + isi + " — sama.</div>";
      return '<div class="pita kontrol-kib tak-cetak">⚠ ' + isi + '<ul style="margin:6px 0 0 18px;padding:0">' +
        daftar(h.hilang, (x) => "Ada di KIB Awal, <b>tidak ada di aplikasi</b>: " + e(x.nama) + " reg. " + e(x.register) + " (Rp " + rp(x.harga) + ")") +
        daftar(h.beda, (x) => "<b>Isian berbeda</b>: " + e(x.awal.nama) + " reg. " + e(x.awal.register) + " — " + x.kolom.map((k) => L[k] + ": KIB Awal " + isiK(k, x.awal[k]) + ", aplikasi " + isiK(k, x.kini[k])).join("; ")) +
        daftar(h.tambah, (x) => "Ada di aplikasi, <b>tidak ada di KIB Awal</b>: " + e(x.nama || "") + " reg. " + e(x.register || "-") + " (Rp " + rp(x.harga) + ")") + "</ul>" +
        (tombol && h.hilang.length + h.beda.length ? '<div class="baris-alat" style="margin-top:8px"><button type="button" class="tombol utama" data-samakan-kib>↻ Samakan dengan KIB Awal</button><span class="kecil">Barang yang hilang dimunculkan lagi dan isian di atas dikembalikan seperti KIB Awal. Ruangan, kondisi, dan keterangan tidak berubah.</span></div>' : "") + "</div>";
    },
    async samakan(koleksi) {
      const A = await App.kibAwal.ambil(koleksi), h = App.kibAwal.banding(A.baris, await App.db.semua(koleksi)), kini = new Date().toISOString(), oleh = (App.pengguna || {}).nama || "";
      const rg = await App.db.semua("ruangan").catch(() => []), tampung = App.ruangPemisah(rg) || rg.find((r) => r.id === "ruang_dari_kib");
      const data = h.beda.map((x) => Object.assign({}, x.kini, Object.fromEntries(x.kolom.map((k) => [k, x.awal[k] == null ? "" : x.awal[k]])), { _oleh: oleh, _waktu: kini }))
        .concat(h.hilang.map((r) => { const asli = Object.assign({}, r); delete asli.id; delete asli._sumber;
          return Object.assign({}, asli, { id: r.id, _sumber: r._sumber, _asli: asli, _impor: kini, _oleh: oleh, _waktu: kini, _dibuatOleh: oleh, _dibuatWaktu: kini }, /[BE]/.test(A.H) && tampung && !App.adalahKendaraan(r) ? { ruangan: tampung.id } : {}); }));
      if (data.length) await App.db.simpanBanyak(koleksi, data, { aksi: "Samakan dengan KIB Awal", ket: h.hilang.length + " dimunculkan lagi, " + h.beda.length + " isian dikembalikan" });
      App.db.lupakan(koleksi);
      return h;
    },
  };
  App.kibCrud = async function (el, o) {
    // kunci: terbuka hanya untuk Admin, selama halaman ini dibuka (bukaAwal = tab KIB Awal, bukaUbah = tab KIB Perubahan)
    let bukaAwal = false, bukaUbah = false, petaAwal = {};
    const dariFile = (r) => !!(petaAwal[r.id] || r._impor || r._asli), asliDari = (r) => petaAwal[r.id] || r._asli;
    const muatAwal = async () => { petaAwal = Object.fromEntries((await App.kibAwal.ambil(o.koleksi)).baris.map((r) => [r.id, r])); };
    const tombolKunci = (buka) => (App.adalahAdmin() ? `<button type="button" class="tombol${buka ? " bahaya" : ""}" data-kunci-kib>${buka ? "🔒 Kunci lagi" : "🔓 Buka kunci (Admin)"}</button>` : "");
    const kunci = "kibtab_" + (App.modulSekarang || o.judul);
    let tab = coba.ambil(kunci, "ubah");
    const ada = (key) => o.kolom.some((k) => k.key === key);
    // kolom hitungan "Kategori barang" (dari kode): tidak tampil di tabel agar tetap ringkas,
    // tetapi bisa disaring, dipakai mengurutkan, dicari, dan ikut ke Excel
    if (ada("kode") && !ada("_kategori")) {
      const i = o.kolom.findIndex((k) => k.key === "kode");
      const cariLama = o.teksCari;
      o = Object.assign({}, o, {
        kolom: o.kolom.slice(0, i + 1).concat([{ key: "_kategori", label: "Kategori barang", tipe: "teks", sembunyiDiTabel: true, hitung: (r) => App.kategoriBarang(r.kode) }], o.kolom.slice(i + 1)),
        kunciUrut: Object.assign({}, o.kunciUrut, { _kategori: (r) => App.kategoriBarang(r.kode) }),
        teksCari: (r) => App.kategoriBarang(r.kode) + " " + (cariLama ? cariLama(r) : ""),
      });
    }
    const norm = (v) => (v == null ? "" : String(v).trim());
    const kolomBanding = o.kolom.filter((k) => !k.hitung && k.key !== "ruangan").map((k) => k.key);
    const beda = (r) => { const a = asliDari(r); return a ? kolomBanding.filter((k) => norm(r[k]) !== norm(a[k])) : []; };
    const URUT_KONDISI = ["Baik", "Kurang Baik", "Rusak Ringan", "Rusak Berat"];

    function ringkasan(data, st, semua) {
      if (!ada("kondisi")) return "";
      const per = {};
      semua.forEach((r) => { const k = norm(r.kondisi) || "(kosong)"; per[k] = per[k] || { n: 0, nilai: 0 }; per[k].n++; per[k].nilai += Number(r.harga) || 0; });
      const kunciK = Object.keys(per).sort((a, b) => ((URUT_KONDISI.indexOf(a) + 1) || 99) - ((URUT_KONDISI.indexOf(b) + 1) || 99) || a.localeCompare(b));
      const aktif = st.lain.kondisi || "";
      const ket = [st.lain._kategori, st.lain.nama, st.lain.tahun ? "tahun " + st.lain.tahun : ""].filter(Boolean).join(", ");
      return '<span class="kecil" style="align-self:center">Rekap kondisi' + (ket ? " (" + App.esc(ket) + ")" : "") + ":</span>" +
        kunciK.map((k) => '<button type="button" class="kartu-saring' + (aktif === k ? " aktif" : "") + (/rusak/i.test(k) ? " rusak" : "") + '" data-saring-key="kondisi" data-saring-nilai="' + App.esc(k === "(kosong)" ? "" : k) + '" title="Klik untuk menampilkan barang ' + App.esc(k) + ' saja">' +
          App.esc(k) + "<b>" + App.rp(per[k].n) + '</b><span class="kecil">Rp ' + App.rp(per[k].nilai) + "</span></button>").join("");
    }

    async function tampil() {
      const awal = tab === "awal";
      await muatAwal();
      const kepala = '<div class="tab-bar tak-cetak">' +
        '<button type="button" class="tombol' + (awal ? " utama" : "") + '" data-kibtab="awal">📥 KIB Awal (sesuai file upload)</button>' +
        '<button type="button" class="tombol' + (!awal ? " utama" : "") + '" data-kibtab="ubah">✏️ KIB Perubahan / Perbaikan</button></div>' +
        (awal
          ? '<p class="kecil tak-cetak">Isi persis seperti file KIB dari aplikasi BMD saat terakhir diunggah (menu Impor). 🔒 <b>Terkunci</b> dan tidak terpengaruh data lain (KIR, Pemegang Barang, KIB Perubahan). Hanya Admin yang bisa mengubahnya, sesudah klik <b>Buka kunci</b>.</p>'
          : '<p class="kecil tak-cetak">Baris <span style="background:#fff8e1;padding:0 4px">kuning</span> = berbeda dari file upload (isian yang diubah ditebalkan). Ruangan barang dipilih &amp; dipindah di menu <a href="#/kir">KIR</a>.</p>');
      const saringLain = [];
      if (ada("_kategori")) saringLain.push({ key: "_kategori", label: "kategori barang", nilai: (r) => App.kategoriBarang(r.kode) });
      if (ada("nama")) saringLain.push({ key: "nama", label: "nama barang" });
      if (ada("kondisi")) saringLain.push({ key: "kondisi", label: "kondisi", kartu: true });
      if (ada("tahun")) saringLain.push({ key: "tahun", label: "tahun", turun: true });
      const dasar = Object.assign({}, o, { kepala, saringLain: (o.saringLain || []).concat(saringLain), ringkasan });
      // 📷 foto barang (inti/foto.js): tombol per baris dengan jumlah foto; tidak ikut cetak / Excel
      let petaFoto = {}, hasilCrud = null;
      const gambarKontrol = async () => { const w = el.querySelector(".wadah-kontrol"); if (w) w.innerHTML = await App.kibAwal.html(o.koleksi, bukaUbah); };
      dasar.sebelumGambar = gambarKontrol;
      Object.assign(dasar, { terkunci: (r) => (petaAwal[r.id] ? true : dariFile(r) && !bukaUbah), kolomKunci: bukaUbah ? [] : KUNCI_KIB,
        ketKunci: bukaUbah ? "Barang yang ada di KIB Awal tidak bisa dihapus." : "Barang dari file KIB (BMD) tidak bisa dihapus, dan nama, kode, register, tahun, asal usul, kualifikasi, serta harganya terkunci. Admin bisa membukanya lewat tombol “Buka kunci”." });
      if (!awal) dasar.kepala = kepala + `<div class="baris-alat tak-cetak">${tombolKunci(bukaUbah)}${bukaUbah ? '<span class="kecil" style="color:var(--bahaya)">🔓 Kunci terbuka: semua isian barang bisa diubah. Terkunci lagi saat halaman ini ditutup.</span>' : ""}</div><div class="wadah-kontrol"></div>`;
      // tombol kunci & samakan (dipakai kedua tab)
      const pasangKunci = () => { const b = el.querySelector("[data-kunci-kib]"); if (b) b.onclick = () => { if (awal) bukaAwal = !bukaAwal; else bukaUbah = !bukaUbah; tampil(); }; };
      const pasangSamakan = () => { const w = el.querySelector(".wadah-kontrol"); if (w) w.onclick = async (ev) => { const t = ev.target.closest("[data-samakan-kib]"); if (!t || !bukaUbah || !App.adalahAdmin()) return;
        t.disabled = true; try { const h = await App.kibAwal.samakan(o.koleksi); App.toast(`✅ Disamakan dengan KIB Awal: ${h.hilang.length} barang dimunculkan lagi, ${h.beda.length} barang dikembalikan isiannya.`, 7000); tampil(); } catch (x) { App.toast("Gagal: " + x.message, 7000); t.disabled = false; } }; };
      if (App.foto) Object.assign(dasar, {
        sebelumGambar: async () => { petaFoto = await App.foto.peta(); await muatAwal(); await gambarKontrol(); },
        aksiBaris: (r) => { const n = petaFoto[r.id] || 0; return '<button type="button" class="tombol kecil-btn tombol-foto' + (n ? " ada" : "") + '" data-foto="' + App.esc(r.id) + '" title="' + (n ? n + " foto — klik untuk melihat" : "Belum ada foto") + '">📷' + (n ? " " + n : "") + "</button> "; },
        klikAksi: async (e) => {
          const b = e.target.closest("[data-foto]");
          if (!b) return false;
          const r = (await App.db.semua(o.koleksi)).find((x) => x.id === b.dataset.foto);
          if (r) App.foto.buka(o.koleksi, r, { boleh: App.bolehTulis(App.modulSekarang), setelah: () => hasilCrud && hasilCrud.gambar() });
          return true;
        },
      });
      if (awal) {
        // KIB Awal: dokumen persis format file KIB aplikasi BMD (kop, kepala kolom bertingkat, per kualifikasi, Jumlah, tanda tangan)
        el.innerHTML = kepala + '<div class="wadah-awal"></div>';
        await App.kibAwalBmd(el.querySelector(".wadah-awal"), Object.assign({}, o, { bukaKunci: bukaAwal && App.adalahAdmin(), setelahUbah: tampil }));
        el.querySelector(".wadah-awal").insertAdjacentHTML("beforebegin", `<div class="baris-alat tak-cetak">${tombolKunci(bukaAwal)}${bukaAwal ? '<span class="kecil" style="color:var(--bahaya)">🔓 Kunci KIB Awal terbuka: klik baris barang untuk mengubah isinya. Terkunci lagi saat halaman ini ditutup.</span>' : ""}</div>` + (await App.kibAwal.html(o.koleksi, false)));
        pasangKunci();
        el.querySelectorAll("[data-kibtab]").forEach((b) => (b.onclick = () => { tab = b.dataset.kibtab; coba.taruh(kunci, tab); tampil(); }));
        return;
      } else {
        Object.assign(dasar, {
          kelasBaris: (r) => (beda(r).length ? "berubah" : ""),
          kelasSel: (k, r) => { const a = asliDari(r); return a && !k.hitung && k.key !== "ruangan" && norm(r[k.key]) !== norm(a[k.key]) ? "sel-berubah" : ""; },
        });
      }
      hasilCrud = await App.crud(el, dasar);
      pasangKunci(); pasangSamakan();
      el.querySelectorAll("[data-kibtab]").forEach((b) => (b.onclick = () => { tab = b.dataset.kibtab; coba.taruh(kunci, tab); tampil(); }));
    }
    await tampil();
  };

  /* ------------------------------------------------------------------
     KIB AWAL — format persis file KIB dari aplikasi BMD
     Satu lembar per kualifikasi (KIB B: Intra / Ekstra Accountable / Aset Lainnya; kosong = NIHIL),
     kop "KARTU INVENTARIS BARANG (KIB) x", blok Kode Lokasi … Tahun Cut Off (config.js kop.bmd),
     kepala kolom 2 tingkat + nomor kolom, baris Jumlah, tanda tangan Mengetahui Kepala & Pengurus Barang.
     Isi = koleksi "kib_awal" (App.kibAwal), urutan baris = urutan di file. Cetak / PDF / Excel memakai lembar yang sama.
     ------------------------------------------------------------------ */
  // kolom: [kelompok, judul, isian, kelas]; kelompok bertingkat ditulis "Atas>Bawah" (KIB A: Status Tanah > Sertipikat)
  // kapital: tanda tangan huruf besar & NIP tanpa "NIP." (seperti file BMD KIB A/C/D/E); infoA: kepala versi KIB A
  const KIB_BMD = {
    A: { sub: "TANAH", kapital: true, infoA: true, kolom: [
      ["", "Jenis Barang / Nama Barang", "nama"], ["Nomor", "Kode Barang", "kodeNama"], ["Nomor", "Register", "register", "tengah"],
      ["", "Luas (M2)", "luas", "angka"], ["", "Tahun Pengadaan", "tahun", "tengah"], ["", "Letak / Alamat", "letak"],
      ["Status Tanah", "Hak", "hak"], ["Status Tanah>Sertipikat", "Tanggal", "tglSertifikat", "tengah"], ["Status Tanah>Sertipikat", "Nomor", "noSertifikat"],
      ["", "Penggunaan", "penggunaan"], ["", "Asal Usul", "asal"], ["", "Harga (Rupiah)", "harga", "angka"], ["", "Keterangan", "ket"]] },
    B: { sub: "PERALATAN DAN MESIN", kolom: [
      ["", "Jenis Barang / Nama Barang", "nama"], ["Nomor", "Kode Barang", "kodeNama"], ["Nomor", "Register", "register", "tengah"],
      ["", "Merk / Type", "merk"], ["", "Ukuran / CC", "ukuran"], ["", "Bahan", "bahan"], ["", "Tahun Pembelian", "tahun", "tengah"],
      ["Nomor", "Pabrik", "noPabrik"], ["Nomor", "Rangka", "noRangka"], ["Nomor", "Mesin", "noMesin"], ["Nomor", "Polisi", "noPolisi"], ["Nomor", "BPKB", "noBpkb"],
      // seperti PDF KIB B dari BMD (Excel BMD tidak memuat Keterangan; isinya masuk dari PDF KIB B yang diunggah)
      ["", "Asal Usul Cara Perolehan", "asal"], ["", "Ruang", "ruangBmd", "tengah"], ["", "Kondisi", "kondisi"], ["", "Harga (Rupiah)", "harga", "angka"], ["", "Keterangan", "ket"]] },
    C: { sub: "GEDUNG DAN BANGUNAN", kapital: true, kolom: [
      ["", "Jenis Barang / Nama Barang", "nama"], ["", "Penggunaan", "penggunaan"], ["Nomor", "Kode Barang", "kodeNama"], ["Nomor", "Register", "register", "tengah"],
      ["", "Kondisi Bangunan", "kondisi"], ["Konstruksi Bangunan", "Tingkat Tidak", "bertingkat", "tengah"], ["Konstruksi Bangunan", "Beton Tidak", "beton", "tengah"],
      ["", "Luas Lantai (m2)", "luasLantai", "angka"], ["", "Letak/Lokasi Alamat", "letak"], ["Dokumen Bangunan", "Tanggal", "tglDokumen", "tengah"], ["Dokumen Bangunan", "Nomor", "noDokumen"],
      ["", "Luas (m2)", "luasTanah", "angka"], ["", "Status Tanah", "statusTanah"], ["", "Nomor Kode Tanah", "kodeTanah"], ["", "Asal Usul", "asal"],
      ["", "Tahun", "tahun", "tengah"], ["", "Harga (Rupiah)", "harga", "angka"], ["", "Ketearangan", "ket"]] },
    D: { sub: "JALAN, JARINGAN DAN IRIGASI", kapital: true, kolom: [
      ["", "Jenis Barang / Nama Barang", "nama"], ["", "Penggunaan", "penggunaan"], ["Nomor", "Kode Barang", "kodeNama"], ["Nomor", "Register", "register", "tengah"],
      ["", "Konstruksi", "konstruksi"], ["", "Panjang (Km)", "panjang", "angka"], ["", "Lebar (M)", "lebar", "angka"], ["", "Luas (M2)", "luas", "angka"],
      ["", "Letak/Lokasi Alamat", "letak"], ["Dokumen Bangunan", "Tanggal", "tglDokumen", "tengah"], ["Dokumen Bangunan", "Nomor", "noDokumen"],
      ["", "Status Tanah", "statusTanah"], ["", "Nomor Kode Tanah", "kodeTanah"], ["", "Asal Usul", "asal"], ["", "Tahun", "tahun", "tengah"],
      ["", "Harga (Rupiah)", "harga", "angka"], ["", "Kondisi", "kondisi"], ["", "Ketearangan", "ket"]] },
    E: { sub: "ASET TETAP LAINNYA", kapital: true, kolom: [
      ["", "Jenis Barang / Nama Barang", "nama"], ["Nomor", "Kode Barang", "kodeNama"], ["Nomor", "Register", "register", "tengah"],
      ["Buku Perpustakaan", "Judul / Pencipta", "judul"], ["Buku Perpustakaan", "Spesifikasi", "spesifikasi"],
      ["Barang Bercorak Kesenian / Kebudayaan", "Asal Daerah", "asalDaerah"], ["Barang Bercorak Kesenian / Kebudayaan", "Pencipta", "pencipta"], ["Barang Bercorak Kesenian / Kebudayaan", "Bahan", "bahan"],
      ["Hewan / Ternak dan Tumbuhan", "Jenis", "jenisHewan"], ["Hewan / Ternak dan Tumbuhan", "Ukuran", "ukuran"],
      ["", "Jumlah", "jumlah", "angka"], ["", "Tahun Cetak/Pembelian", "tahun", "tengah"], ["", "Asal Usul Cara Perolehan", "asal"], ["", "Ruang", "ruangBmd", "tengah"],
      ["", "Kondisi", "kondisi"], ["", "Harga (Rupiah)", "harga", "angka"], ["", "Ketearangan", "ket"]] },
    F: { sub: "KONSTRUKSI DALAM PENGERJAAN", kapital: true, kolom: [
      ["", "Jenis Barang / Nama Barang", "nama"], ["", "Bangunan (P, SP, D)", "bangunan"],
      ["Konstruksi Bangunan", "Bertingkat / Tidak", "bertingkat"], ["Konstruksi Bangunan", "Beton / Tidak", "beton"], ["", "Luas (M2)", "luas", "angka"],
      ["", "Letak / Lokasi Alamat", "letak"], ["Dokumen", "Tanggal", "tglDokumen", "tengah"], ["Dokumen", "Nomor", "noDokumen"],
      ["", "Tgl, Bln, Thn Mulai", "tglMulai", "tengah"], ["", "Status Tanah", "statusTanah"], ["", "Nomor Kode Tanah", "kodeTanah"],
      ["", "Asal Usul Pembiayaan", "asal"], ["", "Nilai Kontrak (Rupiah)", "harga", "angka"], ["", "Keterangan", "ket"]] },
  };
  const KUAL_BMD = [["Intra Accountable", "INTRA ACCOUNTABLE"], ["Ekstra Accountable", "EKSTRA ACCOUNTABLE"], ["Aset Lainnya", "ASET LAINNYA"]];

  App.kibAwalBmd = async function (wadah, o) {
    const huruf = (String(o.koleksi || "").match(/kib_([a-f])$/i) || [])[1];
    const def = KIB_BMD[(huruf || "").toUpperCase()];
    if (!def) { wadah.innerHTML = '<p class="kecil">Format BMD untuk menu ini belum tersedia.</p>'; return; }
    const H = huruf.toUpperCase();
    const [semua, pejabat, A] = await Promise.all([App.db.semua(o.koleksi), App.db.semua("penandatangan").catch(() => []), App.kibAwal.ambil(o.koleksi)]);
    const kunciTgl = "kib_awal_tgl";
    let tgl = coba.ambil(kunciTgl, "") || new Date().toISOString().slice(0, 10);
    const kop = K.kop || {}, bmd = kop.bmd || {};
    const e = App.esc;
    const tglPanjang = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    // urutan baris = urutan di file ("… sheet X baris N"); data lama tanpa keterangan baris: kode + register
    const posisi = (r) => { const m = String(r._sumber || "").match(/·\s*(.*?)\s+baris\s+(?:hal\.\s*)?(\d+)/); return m ? [m[1], Number(m[2])] : ["~", 0]; };
    // kualifikasi: tersimpan sejak impor; data impor lama → dari nama sheet BMD ("KIB3 2" = Ekstra, "KIB3 3" = Aset Lainnya)
    const kualDari = (r, pos) => r.kualifikasi || (/\s2$/.test(pos[0]) ? "Ekstra Accountable" : /\s3$/.test(pos[0]) ? "Aset Lainnya" : "Intra Accountable");
    const baris = A.baris.map((r) => { const p = posisi(r); return Object.assign({ _pos: p }, r, { kualifikasi: kualDari(r, p) }); })
      .sort((a, b) => a._pos[0].localeCompare(b._pos[0]) || a._pos[1] - b._pos[1] || String(a.kode).localeCompare(String(b.kode)) || String(a.register).localeCompare(String(b.register)));
    const nilai = (r, key, kelas) => {
      if (key === "kodeNama") return e([r.kode, r.nama].filter(Boolean).join(" "));
      const v = r[key];
      if (v == null || v === "") return "";
      if (kelas === "angka") return Number(v) ? App.rp(v) : e(v);
      if (/^tgl/.test(key) && /^\d{4}-\d{2}-\d{2}$/.test(v)) return e(v.split("-").reverse().join("/"));
      if ((key === "bertingkat" || key === "beton") && /^tidak/i.test(v)) return "Tidak";
      return e(v);
    };
    const pj = (peranList) => App.versiPada(pejabat, tgl).find((x) => x.aktif !== "Tidak aktif" && peranList.includes(x.peran)) || {};
    const kepalaOpd = pj(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"]), pengurus = pj(["Pengurus Barang"]);
    const kol = def.kolom;
    // kepala kolom bertingkat: kelompok "Atas>Bawah"; kolom berurutan dengan kelompok sama → colspan, sisanya rowspan ke bawah
    const jalur = kol.map((k) => (k[0] ? k[0].split(">") : []));
    const dalam = Math.max(...jalur.map((p) => p.length)) + 1;
    const thBaris = Array.from({ length: dalam }, () => "");
    thBaris[0] = `<th rowspan="${dalam}">No</th>`;
    for (let L = 0; L < dalam; L++) {
      for (let i = 0; i < kol.length; i++) {
        const p = jalur[i];
        if (L > p.length) continue;
        if (L === p.length) { thBaris[L] += `<th${dalam - L > 1 ? ` rowspan="${dalam - L}"` : ""}>${e(kol[i][1])}</th>`; continue; }
        const awalan = p.slice(0, L + 1).join(">");
        let n = 1; while (i + n < kol.length && jalur[i + n].slice(0, L + 1).join(">") === awalan) n++;
        thBaris[L] += `<th${n > 1 ? ` colspan="${n}"` : ""}>${e(p[L])}</th>`;
        i += n - 1;
      }
    }
    const thHtml = thBaris.filter(Boolean).map((x) => `<tr>${x}</tr>`).join("");
    const nomorKol = '<tr class="ctk-nomor">' + Array.from({ length: kol.length + 1 }, (_, i) => `<th>${i + 1}</th>`).join("") + "</tr>";
    // KIB A/C/D/E di BMD: jabatan huruf besar, NIP tanpa awalan; KIB B: huruf biasa dengan "NIP."
    const kap = (t) => (def.kapital ? String(t).toUpperCase() : t);
    const nipTeks = (x) => (def.kapital ? x.nip || "..................................." : x.nip ? "NIP. " + x.nip : "NIP. ..................................");
    const ttdKol = (atas, jab, x) => `<div class="ttd-kol"><div>${atas}</div><div>${e(kap(jab))}</div><div class="ttd-ruang"></div><div class="ttd-nama">${e(x.nama || "..................................")}</div><div>${e(nipTeks(x))}</div></div>`;
    const ttd = `<div class="ttd ctk-ttd">${ttdKol("Mengetahui:", kepalaOpd.jabatan || "Kepala SKPD", kepalaOpd)}<div class="ttd-kol"><div></div><div></div><div class="ttd-ruang"></div><div></div><div></div></div>${ttdKol(e((kop.kabupaten || kop.kota || "") + ", " + tglPanjang(tgl)), "Pengurus Barang Pengguna", pengurus)}</div>`;
    const info = (kual) => {
      const r = (a, b, c, d) => `<tr><td>${e(a)}</td><td>: ${e(b || "")}</td>${c ? `<td>${e(c)}</td><td>: ${e(d || "")}</td>` : ""}</tr>`;
      if (def.infoA) return `<table class="ctk-info kib-info"><tbody>
        ${r("Kode Lokasi", bmd.kodeLokasi || kop.kodeOpd || "")}
        ${r("Provinsi", bmd.pemprov || kop.provinsi || "")}
        ${r("Kabupaten", kop.kabupaten || kop.kota || "")}
        ${r("Bidang", bmd.bidang || bmd.bidangLokasi || "")}
        ${r("Unit/SKPD", bmd.unit || kop.opd || "", kual ? "Kualifikasi" : "", kual)}
        ${r("UPB", bmd.upb || kop.opd || "", "Tahun", String(K.tahun))}</tbody></table>`;
      return `<table class="ctk-info kib-info"><tbody>
        ${r("Kode Lokasi", bmd.kodeLokasi || kop.kodeOpd || "")}
        ${r("Pemerintah Prov", bmd.pemprov || kop.provinsi || "")}
        ${r("Bidang Lokasi", bmd.bidangLokasi || "")}
        ${r("Unit/SKPD", bmd.unit || kop.opd || "", kual ? "Kualifikasi" : "", kual)}
        ${r("UPB", bmd.upb || kop.opd || "", "Tahun Cut Off", String(K.tahun))}</tbody></table>`;
    };
    const lembar = (kual, list, nm) => {
      const total = list.reduce((s, r) => s + (Number(r.harga) || 0), 0);
      // kolom Harga tidak selalu kolom terakhir (KIB B: Nama UPB sesudahnya) → sel Jumlah ditempatkan di bawah kolom Harga
      const iHarga = kol.findIndex((k) => k[2] === "harga");
      const jumlahRow = list.length ? `<tr class="ctk-tebal ctk-jumlah"><td colspan="${iHarga + 1}">Jumlah .............................</td><td class="angka">${App.rp(total)}</td>${kol.length - 1 - iHarga > 0 ? `<td colspan="${kol.length - 1 - iHarga}"></td>` : ""}</tr>` : "";
      const tubuh = list.length ? list.map((r, i) => `<tr${o.bukaKunci ? ` data-awal="${e(r.id)}" style="cursor:pointer" title="Klik untuk mengubah KIB Awal"` : ""}><td class="tengah">${i + 1}</td>${kol.map((k) => `<td class="${k[3] || ""}">${nilai(r, k[2], k[3])}</td>`).join("")}</tr>`).join("") + jumlahRow
        : `<tr><td colspan="${kol.length + 1}" class="tengah"><b>NIHIL</b></td></tr>`;
      return `<section class="lembar-cetak kib-bmd" data-nama="${e(nm)}" data-label="${e("KIB " + H + " " + def.sub + (kual ? " · " + kual : "") + " · TA " + K.tahun)}">
        <div class="ctk-judul">KARTU INVENTARIS BARANG (KIB) ${H}<br>${e(def.sub)}</div>
        ${info(kual)}
        <table class="ctk-tabel kib-bmd-tabel"><thead>${thHtml}${nomorKol}</thead><tbody>${tubuh}</tbody></table>
        ${ttd}
      </section>`;
    };
    // semua KIB di BMD: 3 lembar (Intra / Ekstra / Aset Lainnya), lembar kosong bertulis NIHIL
    const lembarHtml = KUAL_BMD.map(([k, K2], i) => lembar(K2, baris.filter((r) => r.kualifikasi === k), "KIB" + ("ABCDEF".indexOf(H) + 1) + " " + (i + 1))).join("");
    const nama = "KIB " + H + " Awal (format BMD) TA " + K.tahun;
    wadah.innerHTML = `<div class="kartu tak-cetak"><div class="baris-alat">
        <label class="kecil">Tanggal tanda tangan <input type="date" class="tgl-kib-awal" value="${e(tgl)}"></label>
        <span class="dorong"></span>
        <span class="kecil">${App.rp(baris.length)} barang · Rp ${App.rp(baris.reduce((s, r) => s + (Number(r.harga) || 0), 0))}</span>
        <button type="button" class="tombol" data-kib-cetak>🖨 Cetak (F4)</button>
        <button type="button" class="tombol" data-kib-pdf>⤓ PDF</button>
        <button type="button" class="tombol" data-kib-excel>⤓ Excel</button></div>
        <p class="kecil" style="margin:6px 0 0">Isi persis seperti file KIB dari aplikasi BMD saat terakhir diunggah (menu Impor), dalam format yang sama: per kualifikasi, kepala kolom bertingkat, Jumlah, dan tanda tangan.
          Nama penandatangan dari menu <a href="#/spj-penandatangan">Penandatangan</a>. Kode Lokasi dsb. diatur di config.js (kop.bmd).</p></div>
      ${!baris.length && semua.length ? '<div class="pita">Tab ini terisi setelah file KIB dari aplikasi BMD <b>diunggah ulang sekali</b> di menu <a href="#/impor">Impor</a> (data lama belum menyimpan salinan file aslinya).</div>' : ""}
      <style>.kib-bmd-tabel td { vertical-align: top; } .kib-bmd .ctk-info td:nth-child(3) { padding-left: 120px; } .kib-bmd .ttd { margin-top: 18px; }
        .kib-bmd .ttd .ttd-kol { display: grid; grid-row: span 5; grid-template-rows: subgrid; row-gap: 0; align-items: start; }</style>
      ${lembarHtml}`;
    wadah.querySelector(".tgl-kib-awal").onchange = (ev) => { coba.taruh(kunciTgl, ev.target.value); App.kibAwalBmd(wadah, o); };
    // Admin, kunci terbuka: klik baris → ubah isi KIB Awal (data kerja, KIR, dan Pemegang Barang tidak ikut berubah)
    if (o.bukaKunci) wadah.onclick = async (ev) => {
      const tr = ev.target.closest("tr[data-awal]"); if (!tr || !App.adalahAdmin()) return;
      const r = A.baris.find((x) => x.id === tr.dataset.awal), kolU = [["kode", "Kode barang"]].concat(kol.filter((k) => k[2] !== "kodeNama").map((k) => [k[2], (k[0] ? k[0].replace(">", " ") + " · " : "") + k[1], k[3]]));
      const awalTeks = Object.fromEntries(kolU.map(([k, , kl]) => [k, kl === "angka" && r[k] !== "" && r[k] != null && !isNaN(Number(r[k])) ? App.rp(r[k]) : teksKib(r[k])])), kualLama = kualDari(r, posisi(r));
      const h = await App.formDialog("Ubah KIB Awal " + H + " — " + (r.nama || "") + " reg. " + (r.register || "-"), [{ id: "info", label: "", tipe: "info", nilai: "Samakan isinya dengan file KIB dari aplikasi BMD. Perubahan ini tercatat di Catatan Aktivitas." }]
        .concat(kolU.map(([k, l]) => ({ id: k, label: l, nilai: awalTeks[k] })), [{ id: "kualifikasi", label: "Kualifikasi", tipe: "pilih", pilihan: KUAL_BMD.map((k) => k[0]), nilai: kualLama }]), "Simpan KIB Awal");
      if (!h) return;
      const ubah = [];
      kolU.forEach(([k, l, kl]) => { const v = String(h[k] == null ? "" : h[k]).trim(); if (v === awalTeks[k]) return; ubah.push(l + ": " + (awalTeks[k] || "(kosong)") + " → " + (v || "(kosong)")); r[k] = kl === "angka" && v !== "" ? App.angka(v) : v; });
      if (h.kualifikasi !== kualLama) { ubah.push("Kualifikasi: " + kualLama + " → " + h.kualifikasi); r.kualifikasi = h.kualifikasi; }
      if (!ubah.length) return App.toast("Tidak ada yang diubah.");
      try { await App.kibAwal.simpan(H, A.baris, A, "Ubah", (r.nama || "") + " reg. " + (r.register || "-") + " · " + ubah.join("; ")); App.toast("KIB Awal tersimpan."); if (o.setelahUbah) o.setelahUbah(); }
      catch (x) { App.toast("Gagal menyimpan: " + x.message, 7000); }
    };
    wadah.querySelector("[data-kib-cetak]").onclick = () => window.print();
    wadah.querySelector("[data-kib-pdf]").onclick = () => App.unduh("pdf", wadah, nama);
    wadah.querySelector("[data-kib-excel]").onclick = () => App.unduh("excel", wadah, nama);
  };

  /* ------------------------------------------------------------------
     TAHUN ANGGARAN
     Dipilih saat masuk (atau ditanyakan sekali setiap kali aplikasi dibuka),
     dan bisa diganti di bilah atas. K.tahun = tahun yang sedang dibuka.
     ------------------------------------------------------------------ */
  const kunciSesiTahun = awalan + "tahun_sesi";
  // tahun bawaan: dari config (tahunAwal) sampai tahun depan
  const rentangTahun = () => {
    const kini = new Date().getFullYear();
    const bawaan = K.tahunBawaan || K.tahun;
    const awal = Math.min(K.tahunAwal || bawaan - 1, bawaan);
    const akhir = Math.max(kini + 1, bawaan);
    const hasil = [];
    for (let t = akhir; t >= awal; t--) hasil.push(t);
    return hasil;
  };
  // tahun tambahan dari Admin: disimpan di data "pengaturan/tahun" (berlaku untuk semua pengguna);
  // salinannya di browser supaya sudah tampil di layar masuk sebelum login
  const tahunTambahan = () => (coba.ambil("tahun_tambahan", []) || []).map(Number).filter((t) => t >= 2000 && t <= 2100);
  App.daftarTahun = () => [...new Set(rentangTahun().concat(tahunTambahan()))].sort((a, b) => b - a);
  async function muatTahunTambahan() {
    try {
      const r = (await App.db.semua("pengaturan")).find((x) => x.id === "tahun");
      coba.taruh("tahun_tambahan", (r && r.daftar) || []);
    } catch (e) { console.warn("Tahun tambahan:", e); }
  }
  async function kelolaTahun() {
    const tambahan = tahunTambahan();
    const h = await App.formDialog("Kelola tahun anggaran", [
      { id: "info", label: "", tipe: "info", nilai: "Tahun bawaan: " + rentangTahun().slice().reverse().join(", ") + ". Tahun yang ditambah Admin muncul di pilihan tahun semua pengguna (layar masuk dan bilah atas). Menghapus centang hanya menyembunyikan tahun dari pilihan; datanya tetap tersimpan." },
      ...(tambahan.length ? [{ id: "tetap", label: "Tahun tambahan (hapus centang untuk menyembunyikan)", tipe: "centang", pilihan: tambahan.map(String), nilai: tambahan.map(String) }] : []),
      { id: "baru", label: "Tambah tahun anggaran", tipe: "number", nilai: "", petunjuk: "Contoh: " + (Math.max(...App.daftarTahun()) + 1) + " (kosongkan bila tidak menambah)" },
    ], "Simpan");
    if (!h) return;
    let daftar = h.tetap ? h.tetap.map(Number) : tambahan;
    if (h.baru) {
      const baru = Number(h.baru);
      if (!(baru >= 2000 && baru <= 2100) || !Number.isInteger(baru)) return App.toast("Tahun tidak valid (2000–2100).");
      if (rentangTahun().includes(baru)) App.toast("Tahun " + baru + " sudah ada di pilihan bawaan.");
      else daftar.push(baru);
    }
    daftar = [...new Set(daftar)].sort((a, b) => a - b);
    try {
      await App.db.simpan("pengaturan", { id: "tahun", daftar });
      coba.taruh("tahun_tambahan", daftar);
      pasangPilihTahun();
      App.toast("✅ Pilihan tahun: " + App.daftarTahun().slice().reverse().join(", "), 6000);
    } catch (x) {
      App.toast(/permission|insufficient/i.test(x.message || "") ? "Hanya Admin yang boleh menambah tahun." : "Gagal menyimpan: " + x.message, 6000);
    }
  }
  function tahunTersimpan() {
    const t = Number(coba.ambil("tahun", 0));
    return App.daftarTahun().includes(t) ? t : K.tahunBawaan || K.tahun;
  }
  function simpanTahun(t) {
    coba.taruh("tahun", Number(t));
    try { sessionStorage.setItem(kunciSesiTahun, String(t)); } catch (e) {}
  }
  const tahunSudahDipilih = () => { try { return !!sessionStorage.getItem(kunciSesiTahun); } catch (e) { return true; } };
  const opsiTahun = (pilih) => App.daftarTahun().map((t) => "<option value=\"" + t + "\"" + (t === pilih ? " selected" : "") + ">" + t + "</option>").join("");

  // pengingat sebelum aplikasi dibuka: tidak bisa dilewati, tahun terakhir sudah terpilih
  async function tanyaTahun() {
    const el = (id) => document.getElementById(id), layar = el("layar-login"), kotak = el("tahun-awal"), sel = el("tahun-awal-pilih"), buka = el("tahun-awal-buka");
    el("form-login").hidden = true;
    el("login-pesan").textContent = "";
    el("tahun-awal-halo").textContent = App.pengguna && App.pengguna.nama ? "Halo, " + App.pengguna.nama : "";
    sel.innerHTML = opsiTahun(K.tahun);
    const tulis = () => { buka.textContent = "Buka Tahun " + sel.value; };
    sel.onchange = tulis;
    tulis();
    kotak.hidden = false;
    layar.hidden = false;
    sel.focus();
    await new Promise((ok) => { kotak.onsubmit = (e) => { e.preventDefault(); ok(); }; });
    const t = Number(sel.value);
    simpanTahun(t);
    K.tahun = t;
    layar.hidden = true;
    kotak.hidden = true;
  }
  function pasangPilihTahun() {
    const sel = document.getElementById("pilih-tahun");
    sel.innerHTML = opsiTahun(K.tahun) + (App.adalahAdmin() ? '<option value="_kelola">⚙ Tambah / kelola tahun…</option>' : "");
    sel.onchange = () => {
      if (sel.value === "_kelola") { sel.value = String(K.tahun); kelolaTahun(); return; }
      simpanTahun(sel.value);
      App.toast("Membuka tahun anggaran " + sel.value + "…");
      setTimeout(() => location.reload(), 300);
    };
  }

  /* ------------------------------------------------------------------
     LOGIN (mode online)
     ------------------------------------------------------------------ */
  const PESAN_AUTH = {
    "auth/invalid-credential": "NIP atau kata sandi salah.",
    "auth/wrong-password": "NIP atau kata sandi salah.",
    "auth/user-not-found": "NIP atau kata sandi salah.",
    "auth/invalid-login-credentials": "NIP atau kata sandi salah.",
    "auth/invalid-email": "Format NIP tidak dikenali.",
    "auth/too-many-requests": "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.",
    "auth/network-request-failed": "Tidak ada koneksi internet.",
    "auth/email-already-in-use": "NIP ini sudah punya akun.",
    "auth/weak-password": "Kata sandi minimal 8 karakter.",
    "auth/requires-recent-login": "Demi keamanan, keluar lalu masuk lagi sebelum mengganti kata sandi.",
    "auth/operation-not-allowed": "Login NIP belum diaktifkan di Firebase (Authentication → Email/Password).",
  };
  App.pesanGalat = (e) => PESAN_AUTH[e && e.code] || (e && e.message) || String(e);
  App.nipSah = (nip) => /^[0-9A-Za-z._-]{3,30}$/.test(String(nip || "").trim());

  async function tampilLogin(pesan) {
    const layar = document.getElementById("layar-login");
    layar.hidden = false;
    App.pasangMata(layar);
    const fLogin = document.getElementById("form-login");
    const fAdmin = document.getElementById("form-admin");
    const tulisPesan = (t) => (document.getElementById("login-pesan").textContent = t || "");
    try {
      if (!pesan && sessionStorage.getItem(awalan + "keluar_otomatis")) pesan = "Anda keluar otomatis karena " + (K.keluarOtomatisMenit || 30) + " menit tidak ada aktivitas. Silakan masuk lagi.";
      sessionStorage.removeItem(awalan + "keluar_otomatis");
    } catch (e) {}
    tulisPesan(pesan);

    fLogin.onsubmit = async (e) => {
      e.preventDefault();
      const nip = document.getElementById("login-nip").value.trim();
      const sandi = document.getElementById("login-sandi").value;
      if (!App.nipSah(nip)) return tulisPesan("Isi NIP dengan benar (angka, tanpa spasi).");
      try { sessionStorage.removeItem(kunciSesiTahun); } catch (x) {}   // setiap kali login: tahun ditanyakan dulu
      tulisPesan("Memeriksa…");
      try { await gudang.login(nip, sandi); } catch (x) { tulisPesan(App.pesanGalat(x)); }
    };

    // Belum ada Admin sama sekali -> tawarkan pembuatan Admin pertama
    let adaAdmin = true;
    try { adaAdmin = await gudang.adaAdmin(); } catch (x) { console.warn(x); }
    if (!adaAdmin) {
      fAdmin.hidden = false;
      fLogin.hidden = true;
      tulisPesan("");
      fAdmin.onsubmit = async (e) => {
        e.preventDefault();
        const nip = document.getElementById("adm-nip").value.trim();
        const nama = document.getElementById("adm-nama").value.trim();
        const s1 = document.getElementById("adm-sandi").value, s2 = document.getElementById("adm-sandi2").value;
        if (!App.nipSah(nip)) return tulisPesan("Isi NIP dengan benar (angka, tanpa spasi).");
        if (!nama) return tulisPesan("Nama wajib diisi.");
        const salah = App.cekSandi(s1, nip);
        if (salah) return tulisPesan(salah);
        if (s1 !== s2) return tulisPesan("Ulangi kata sandi tidak sama.");
        tulisPesan("Membuat akun Admin…");
        try { await gudang.buatAdminPertama(nip, nama, s1); } catch (x) { tulisPesan(App.pesanGalat(x)); }
      };
    }
  }

  async function gantiSandi(alasan) {
    const h = await App.formDialog("Ganti kata sandi", [
      ...(alasan ? [{ id: "info", label: "", tipe: "info", nilai: alasan }] : []),
      { id: "lama", label: "Kata sandi sekarang", tipe: "password" },
      { id: "baru", label: "Kata sandi baru (minimal 8 karakter, tidak sama dengan NIP)", tipe: "password", petunjuk: "Gabungkan huruf dan angka, mis. Manna2026kopi" },
      { id: "ulang", label: "Ulangi kata sandi baru", tipe: "password" },
    ], "Ganti");
    if (!h) return false;
    const salah = App.cekSandi(h.baru, (App.pengguna || {}).nip);
    if (salah) { App.toast(salah, 5000); return false; }
    if (h.baru !== h.ulang) { App.toast("Ulangi kata sandi tidak sama."); return false; }
    if (h.baru === h.lama) { App.toast("Kata sandi baru harus berbeda dari yang lama."); return false; }
    try {
      await gudang.gantiSandi(h.lama, h.baru);
      try { sessionStorage.removeItem(awalan + "sandi_lemah"); sessionStorage.removeItem(awalan + "sandi_nip"); } catch (x) {}
      App.catatAktivitas("Ganti kata sandi", "akun", { ket: "kata sandi sendiri" });
      App.toast("Kata sandi sudah diganti.");
      return true;
    } catch (e) { App.toast(App.pesanGalat(e), 6000); return false; }
  }

  // Keluar otomatis setelah K.keluarOtomatisMenit menit tanpa aktivitas (mouse, keyboard, sentuh, gulir).
  // Peringatan muncul 1 menit sebelumnya. Hanya mode online (mode coba tidak memakai login).
  App.pasangKeluarOtomatis = (menit, aksi) => {
    menit = Number(menit) || 0;
    if (menit <= 0) return null;
    const batas = menit * 60000, awas = Math.min(60000, batas / 2);
    let terakhir = Date.now(), diperingatkan = false;
    const aktif = () => {
      terakhir = Date.now();
      if (diperingatkan) { diperingatkan = false; const t = document.getElementById("toast"); if (t) t.hidden = true; }
    };
    ["mousemove", "mousedown", "keydown", "wheel", "scroll", "touchstart"].forEach((ev) => window.addEventListener(ev, aktif, { passive: true, capture: true }));
    const periksa = () => {
      const diam = Date.now() - terakhir;
      if (diam >= batas) { clearInterval(tm); aksi(); }
      else if (diam >= batas - awas && !diperingatkan) {
        diperingatkan = true;
        App.toast("⏳ Tidak ada aktivitas. Anda akan keluar otomatis dalam " + Math.round(awas / 1000) + " detik — gerakkan mouse atau tekan tombol untuk tetap masuk.", awas);
      }
    };
    const tm = setInterval(periksa, Math.min(15000, Math.max(1000, awas / 4)));
    return { periksa, aktif, berhenti: () => clearInterval(tm), _geser: (ms) => (terakhir -= ms) };
  };

  // inisial nama untuk lingkaran foto, misalnya "Muhammad Redo, S.Kom" -> "MR"
  function inisial(nama) {
    const kata = String(nama || "").split(/[\s,]+/).filter((w) => /^[A-Za-z]/.test(w) && !/\.$/.test(w) && !/\./.test(w));
    return ((kata[0] || "?")[0] + (kata[1] ? kata[1][0] : "")).toUpperCase();
  }

  // Nama pengguna di bilah atas (kanan), klik -> menu Ganti kata sandi / Keluar
  function infoPengguna() {
    const p = App.pengguna;
    const online = App.mode === "firebase";
    document.getElementById("info-simpan").textContent = "Data: " + (online ? "Online" : "mode coba (laptop ini)");

    const el = document.getElementById("akun");
    const bd = App.bidangSaya();
    let menu = '<div class="akun-info"><b>' + App.esc(p.nama) + "</b>" + App.esc(App.labelPeran(p.peran)) + (p.nip ? " · NIP " + App.esc(p.nip) : "") +
      '<br><span class="kecil">' + (App.subSaya() ? "Sub-kegiatan: " + App.esc(App.subSaya().join(", ")) : "Bidang: " + App.esc(bd ? bd.join(", ") : "semua bidang")) + "</span></div>";
    if (online) {
      menu += '<a href="#" data-aksi="sandi">🔑 Ganti kata sandi</a><a href="#" data-aksi="keluar" class="keluar">⎋ Keluar</a>';
    } else {
      const bdCoba = App.daftarPeranDari(p.bidang)[0] || "";
      menu += '<label>Coba lihat sebagai:<select data-aksi="peran">' +
        App.daftarPeran().map((x) => "<option" + (x === p.peran ? " selected" : "") + ">" + App.esc(x) + "</option>").join("") + "</select></label>" +
        '<label>Coba sebagai bidang:<select data-aksi="bidang"><option value="">Semua bidang</option>' +
        (K.bidang || []).filter((x) => x !== "Lainnya").map((x) => '<option value="' + App.esc(x) + '"' + (x === bdCoba ? " selected" : "") + ">" + App.esc(x) + "</option>").join("") + "</select></label>";
      // coba akun per sub-kegiatan (staf di bawah PPTK)
      let kgCoba = [];
      try { kgCoba = JSON.parse(localStorage.getItem(awalan + "kegiatan") || "[]").filter((k) => k.kode && (k.tahun == null || k.tahun == K.tahun)).sort((a, b) => String(a.kode).localeCompare(String(b.kode), "id", { numeric: true })); } catch (x) {}
      const subCoba = App.daftarPeranDari(p.subKegiatan)[0] || "";
      menu += '<label>Coba sebagai akun sub-kegiatan:<select data-aksi="subkeg"><option value="">— tidak —</option>' +
        kgCoba.map((k) => '<option value="' + App.esc(k.kode) + '"' + (k.kode === subCoba ? " selected" : "") + ">" + App.esc(k.kode + " " + k.nama).slice(0, 70) + "</option>").join("") + "</select></label>";
      if (p.peran === "Penyedia") {
        let pny = [];
        try { pny = JSON.parse(localStorage.getItem(awalan + "penyedia") || "[]"); } catch (x) {}
        menu += '<label>Coba sebagai penyedia:<select data-aksi="penyedia"><option value="">— pilih —</option>' +
          pny.map((x) => '<option value="' + App.esc(x.id) + '"' + (x.id === p.penyedia ? " selected" : "") + ">" + App.esc(x.nama) + "</option>").join("") + "</select></label>";
      }
    }
    el.innerHTML =
      '<button type="button" class="akun-tombol" aria-haspopup="true" aria-expanded="false">' +
      '<span class="akun-inisial">' + App.esc(inisial(p.nama)) + "</span>" +
      '<span class="akun-teks"><span class="akun-nama">' + App.esc(p.nama) + '</span><span class="akun-peran">' + App.esc(App.labelPeran(p.peran)) + "</span></span>" +
      '<span class="akun-panah">▾</span></button>' +
      '<div class="akun-menu" hidden>' + menu + "</div>";

    const tombol = el.querySelector(".akun-tombol");
    const kotak = el.querySelector(".akun-menu");
    const tutup = () => { kotak.hidden = true; el.classList.remove("buka"); tombol.setAttribute("aria-expanded", "false"); };
    tombol.onclick = (e) => {
      e.stopPropagation();
      const buka = kotak.hidden;
      kotak.hidden = !buka;
      el.classList.toggle("buka", buka);
      tombol.setAttribute("aria-expanded", String(buka));
    };
    kotak.onclick = (e) => {
      e.stopPropagation();
      const a = e.target.getAttribute("data-aksi");
      if (a === "sandi") { e.preventDefault(); tutup(); gantiSandi(); }
      if (a === "keluar") { e.preventDefault(); App.catatAktivitas("Keluar", "akun", {}); setTimeout(() => gudang.keluar(), 400); }
    };
    document.addEventListener("click", tutup);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") tutup(); });
    const sel = el.querySelector('select[data-aksi="peran"]');
    if (sel) sel.onchange = () => { try { sessionStorage.setItem(awalan + "coba_peran", sel.value); } catch (x) {} location.reload(); };
    const selB = el.querySelector('select[data-aksi="bidang"]');
    if (selB) selB.onchange = () => { try { sessionStorage.setItem(awalan + "coba_bidang", selB.value); } catch (x) {} location.reload(); };
    const selS = el.querySelector('select[data-aksi="subkeg"]');
    if (selS) selS.onchange = () => { try { sessionStorage.setItem(awalan + "coba_subkeg", selS.value); } catch (x) {} location.reload(); };
    const selP = el.querySelector('select[data-aksi="penyedia"]');
    if (selP) selP.onchange = () => { try { sessionStorage.setItem(awalan + "coba_penyedia", selP.value); } catch (x) {} location.reload(); };
  }

  /* ------------------------------------------------------------------
     MULAI
     ------------------------------------------------------------------ */
  async function mulai() {
    const nama = K.namaAplikasi || "Aplikasi";
    // tahun anggaran yang dibuka: pilihan terakhir pengguna (bawaan: config.js)
    K.tahunBawaan = K.tahun;
    K.tahun = tahunTersimpan();
    ["merek-nama", "atas-nama", "login-nama"].forEach((id) => (document.getElementById(id).textContent = nama));
    document.getElementById("merek-sub").textContent = K.kepanjangan || "";
    document.getElementById("login-sub").textContent = K.kepanjangan || "";
    document.getElementById("login-slogan").textContent = K.slogan || "";
    document.title = nama;
    // ☰ : layar lebar → sembunyikan / tampilkan menu samping (diingat browser); layar sempit (HP) → buka/tutup menu melayang
    const sempit = () => window.matchMedia("(max-width: 800px)").matches;
    try { if (localStorage.getItem("beres_menu_sembunyi") === "1") document.body.classList.add("menu-sembunyi"); } catch (x) {}
    const tm = document.getElementById("tombol-menu");
    const judulTm = () => (tm.title = sempit() ? "Buka / tutup menu" : document.body.classList.contains("menu-sembunyi") ? "Tampilkan menu samping" : "Sembunyikan menu samping (layar kerja lebih lebar)");
    judulTm();
    tm.onclick = () => {
      if (sempit()) { document.getElementById("samping").classList.toggle("buka"); return; }
      const sem = document.body.classList.toggle("menu-sembunyi");
      try { localStorage.setItem("beres_menu_sembunyi", sem ? "1" : "0"); } catch (x) {}
      judulTm();
    };

    let sudahMasuk = false;
    try { sudahMasuk = await gudang.mulai(); }
    catch (e) { return tampilLogin(App.pesanGalat(e)); }
    if (!sudahMasuk) return tampilLogin("");

    // siapa yang sedang memakai
    if (App.mode === "firebase") {
      App.pengguna = gudang.anggota;
    } else {
      let peran = "Admin";
      try { peran = sessionStorage.getItem(awalan + "coba_peran") || "Admin"; } catch (x) {}
      if (!(K.peran || {})[peran]) peran = App.daftarPeran()[0] || "Admin";
      let bidangCoba = "";
      try { bidangCoba = sessionStorage.getItem(awalan + "coba_bidang") || ""; } catch (x) {}
      let pnyCoba = "";
      try { pnyCoba = sessionStorage.getItem(awalan + "coba_penyedia") || ""; } catch (x) {}
      let subCoba = "";
      try { subCoba = sessionStorage.getItem(awalan + "coba_subkeg") || ""; } catch (x) {}
      App.pengguna = { nama: "Mode coba", nip: "", peran: peran, bidang: bidangCoba ? [bidangCoba] : [], penyedia: pnyCoba, subKegiatan: subCoba ? [subCoba] : [] };
    }
    if (!App.peranSaya().length) {
      document.getElementById("layar-login").hidden = false;
      document.getElementById("form-login").hidden = true;
      document.getElementById("login-pesan").textContent = "Peran “" + App.teksPeran(App.pengguna.peran) + "” tidak dikenal di config.js. Hubungi Admin.";
      return;
    }

    // tahun tambahan dari Admin, lalu tanyakan tahun anggaran (kecuali sudah dipilih di layar login)
    await muatTahunTambahan();
    K.tahun = tahunTersimpan();
    if (!tahunSudahDipilih()) await tanyaTahun();
    pasangPilihTahun();

    // muat file modul sesuai susunan menu di config.js
    const daftar = idDariMenu(K.menu || K.modul);
    const hilang = [];
    await App.muatSkrip("inti/surat.js").catch((e) => console.warn("surat.js:", e));   // kop resmi + unduh Word
    await App.muatSkrip("inti/identitas.js").then(() => App.identitas.muat()).catch((e) => console.warn("identitas.js:", e));   // nama & kop dinas menurut tanggal berlaku
    await App.muatSkrip("inti/pegawai.js").catch((e) => console.warn("pegawai.js:", e));   // nama & NIP otomatis dari Daftar Pegawai
    await App.muatSkrip("inti/foto.js").catch((e) => console.warn("foto.js:", e));     // foto barang KIB / KIR
    await Promise.all(daftar.map((id) => App.muatSkrip("modul/" + id + ".js").catch((e) => { console.warn(e); hilang.push(id); })));
    if (hilang.length) App.toast("Modul tidak ditemukan: " + hilang.join(", ") + " — periksa config.js", 7000);
    dimuat = daftar.filter((id) => App.modul[id]);
    tahunan = new Set(dimuat.filter((id) => App.modul[id].perTahun).flatMap((id) => App.modul[id].koleksi || []));
    terlihat = dimuat.filter(App.bolehLihat);
    if (!terlihat.length) { document.getElementById("isi").innerHTML = '<p style="padding:20px">Tidak ada menu untuk peran ini. Periksa config.js.</p>'; }

    // Admin online: perbarui daftar hak tulis per peran untuk aturan keamanan server
    if (App.mode === "firebase" && App.adalahAdmin()) {
      gudang.sinkronPeran(petaPeran()).catch((e) => console.warn("Sinkron peran:", e));
    }

    infoPengguna();
    document.getElementById("aplikasi").hidden = false;
    buatMenu();
    window.addEventListener("hashchange", bukaHalaman);
    if (terlihat.length) bukaHalaman();

    if (App.mode === "firebase") {
      // keamanan: keluar otomatis bila lama tidak ada aktivitas
      App.pasangKeluarOtomatis(K.keluarOtomatisMenit, () => {
        try { sessionStorage.setItem(awalan + "keluar_otomatis", "1"); } catch (x) {}
        App.catatAktivitas("Keluar otomatis", "akun", { ket: (K.keluarOtomatisMenit || 30) + " menit tanpa aktivitas" });
        setTimeout(() => gudang.keluar(), 300);
      });
      let baruMasuk = false, lemah = false, sandiNip = false;
      try { baruMasuk = !!sessionStorage.getItem(awalan + "baru_masuk"); sessionStorage.removeItem(awalan + "baru_masuk"); lemah = !!sessionStorage.getItem(awalan + "sandi_lemah"); sandiNip = !!sessionStorage.getItem(awalan + "sandi_nip"); } catch (x) {}
      if (baruMasuk) App.catatAktivitas("Masuk", "akun", { ket: "TA " + K.tahun });
      // kata sandi awal = NIP: wajib diganti; bila dibatalkan → keluar (NIP mudah diketahui orang lain)
      if (sandiNip) setTimeout(async () => {
        const pesan = "🔐 <b>Selamat datang!</b> Anda masuk dengan <b>kata sandi awal (NIP)</b>. Karena NIP mudah diketahui orang lain, Anda <b>wajib membuat kata sandi sendiri</b> sekarang.<br>Isi <b>Kata sandi sekarang</b> dengan NIP Anda. Bila dibatalkan, Anda akan dikeluarkan.";
        for (;;) {
          const ok = await gantiSandi(pesan);
          if (ok) return;
          await new Promise((r) => setTimeout(r, 300));
          if (!confirm("Kata sandi belum diganti.\n\nOK = coba lagi\nBatal = keluar dari aplikasi")) { gudang.keluar(); return; }
        }
      }, 800);
      // kata sandi lama yang belum memenuhi syarat baru: diminta mengganti (boleh ditunda, diingatkan lagi saat masuk berikutnya)
      else if (lemah) setTimeout(() => gantiSandi("🔐 <b>Kata sandi Anda belum memenuhi syarat keamanan baru</b> (minimal 8 karakter dan tidak sama dengan NIP). Silakan ganti sekarang. Bila dibatalkan, Anda akan diingatkan lagi saat masuk berikutnya."), 800);
    }
  }
  document.addEventListener("DOMContentLoaded", mulai);
})();
