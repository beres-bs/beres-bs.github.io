/* Modul: Impor Data — membaca file Excel hasil ekspor aplikasi BMD lalu
   memasukkannya LANGSUNG ke menu yang sesuai:
     KIB A → KIB A · Tanah            KIB D → KIB D · Jalan, Irigasi & Jaringan
     KIB B → KIB B · Peralatan & Mesin KIB E → KIB E · Aset Tetap Lainnya
     KIB C → KIB C · Gedung & Bangunan KIB F → KIB F · Konstruksi Dlm Pengerjaan
   Ikut terisi juga: Daftar Ruangan (dari kode ruang, untuk KIR) dan
   Penandatangan (Kepala OPD & Pengurus Barang dari blok tanda tangan di file).
   Setiap sheet dikenali dari judulnya "KARTU INVENTARIS BARANG (KIB) x".
   Alur: pilih file → layar pemeriksaan (dicocokkan dengan baris "Jumlah") → Impor.
   Impor ulang file yang sama TIDAK membuat data dobel (patokan: Kode Barang + Register). */
(function () {
  const XLSX_URL = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";

  // ---------- alat bantu ----------
  // "-", "--", "'" dianggap kosong; awalan "-" / "'" pemaksa teks dibuang ("-MHFA..." -> "MHFA...")
  function bersih(v) {
    let s = String(v == null ? "" : v).replace(/\s+/g, " ").trim();
    if (/^[-–'.\s]*$/.test(s)) return "";
    s = s.replace(/^['\-–]+(?=[0-9A-Za-z])/, "");
    return s.trim();
  }
  const kecil = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
  const idAman = (s) => String(s || "").replace(/[^0-9A-Za-z]/g, "");
  function kondisiDari(v) {
    const k = kecil(v);
    if (!k) return "";
    if (k === "b") return "Baik";
    if (k === "kb" || k === "rr") return "Kurang Baik";
    if (k === "rb") return "Rusak Berat";
    if (k.includes("rusak berat")) return "Rusak Berat";
    if (k.includes("kurang") || k.includes("rusak ringan")) return "Kurang Baik";
    if (k.includes("baik")) return "Baik";
    return bersih(v);
  }
  function kualifikasiDari(v) {
    const k = kecil(v).replace(/^:\s*/, "");
    if (k.includes("intra")) return "Intra Accountable";
    if (k.includes("ekstra") || k.includes("extra")) return "Ekstra Accountable";
    if (k.includes("lainnya")) return "Aset Lainnya";
    return "";
  }
  const yaTidak = (v, ya, tidak) => { const k = kecil(v); if (!k) return ""; return k.includes("tidak") || k === "t" || k === "-" ? tidak : ya; };
  function angkaDari(mentah, teks) {
    if (typeof mentah === "number") return mentah;
    return App.angka(bersih(teks));
  }
  // tanggal -> yyyy-mm-dd (untuk isian tanggal); menerima serial Excel, dd/mm/yyyy, dd-mm-yyyy, yyyy-mm-dd
  function tanggalDari(mentah, teks) {
    if (typeof mentah === "number" && mentah > 20000 && mentah < 80000) {
      const d = new Date(Math.round((mentah - 25569) * 86400000));
      return d.toISOString().slice(0, 10);
    }
    const s = bersih(teks);
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0");
    m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (m) return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
    return s; // bentuk lain dibiarkan apa adanya
  }

  // ---------- pencocok judul kolom ----------
  // g = judul kelompok (baris judul, diteruskan ke kolom gabungan), s = sub-judul
  const sama = (x) => (g, s) => s === x || (!s && g === x);
  const ada = (x) => (g, s) => (s || g).includes(x);
  const grup = (gx, sx) => (g, s) => g.includes(gx) && s.includes(sx);
  const salah = (...f) => (g, s) => f.some((fn) => fn(g, s));

  const UMUM = {
    nama: ada("nama barang"),
    kode: sama("kode barang"),
    register: sama("register"),
    asal: salah(ada("asal usul"), ada("asal-usul"), ada("asal usul pembiayaan")),
    harga: salah(ada("harga"), ada("nilai kontrak")),
    ket: ada("keterangan"),
    ruang: sama("ruang"),
    kondisi: salah(ada("kondisi"), ada("keadaan")),
  };

  // Definisi tiap jenis KIB: koleksi tujuan, modul (menu), kolom & cara membaca
  const JENIS = {
    A: { koleksi: "kib_a", modul: "kib-a", kolom: [
      ["nama", UMUM.nama], ["kode", UMUM.kode], ["register", UMUM.register],
      ["luas", ada("luas"), "angka"], ["tahun", ada("tahun")], ["letak", ada("letak")],
      ["hak", salah(grup("status", "hak"), sama("hak"))],
      ["tglSertifikat", salah(grup("sertifikat", "tanggal"), ada("tanggal sertifikat"), ada("tgl sertifikat"), grup("status tanah", "tanggal")), "tanggal"],
      ["noSertifikat", salah(grup("sertifikat", "nomor"), ada("nomor sertifikat"), ada("no sertifikat"), grup("status tanah", "nomor"))],
      ["penggunaan", ada("penggunaan")], ["asal", UMUM.asal], ["harga", UMUM.harga, "angka"], ["ket", UMUM.ket],
    ] },
    B: { koleksi: "kib_b", modul: "kib-b", ruang: true, kolom: [
      ["nama", UMUM.nama], ["kode", UMUM.kode], ["register", UMUM.register],
      ["merk", ada("merk")], ["ukuran", ada("ukuran")], ["bahan", sama("bahan")], ["tahun", ada("tahun")],
      ["noPabrik", sama("pabrik")], ["noRangka", sama("rangka")], ["noMesin", sama("mesin")],
      ["noPolisi", sama("polisi")], ["noBpkb", sama("bpkb")],
      ["asal", UMUM.asal], ["ruang", UMUM.ruang], ["kondisi", UMUM.kondisi, "kondisi"], ["harga", UMUM.harga, "angka"], ["ket", UMUM.ket],
    ] },
    C: { koleksi: "kib_c", modul: "kib-c", kolom: [
      ["nama", UMUM.nama], ["kode", UMUM.kode], ["register", UMUM.register],
      ["kondisi", UMUM.kondisi, "kondisi"], ["bertingkat", ada("bertingkat"), "tingkat"], ["beton", ada("beton"), "beton"],
      ["luasLantai", ada("luas lantai"), "angka"], ["letak", ada("letak")],
      ["tglDokumen", grup("dokumen", "tanggal"), "tanggal"], ["noDokumen", grup("dokumen", "nomor")],
      ["luasTanah", (g, s) => (s || g).includes("luas") && !(s || g).includes("lantai"), "angka"],
      ["statusTanah", ada("status tanah")], ["kodeTanah", ada("kode tanah")],
      ["tahun", ada("tahun")], ["asal", UMUM.asal], ["harga", UMUM.harga, "angka"], ["ket", UMUM.ket],
    ] },
    D: { koleksi: "kib_d", modul: "kib-d", kolom: [
      ["nama", UMUM.nama], ["kode", UMUM.kode], ["register", UMUM.register],
      ["konstruksi", ada("konstruksi")], ["panjang", ada("panjang"), "angka"], ["lebar", ada("lebar"), "angka"], ["luas", ada("luas"), "angka"],
      ["letak", ada("letak")], ["tglDokumen", grup("dokumen", "tanggal"), "tanggal"], ["noDokumen", grup("dokumen", "nomor")],
      ["statusTanah", ada("status tanah")], ["kodeTanah", ada("kode tanah")],
      ["tahun", ada("tahun")], ["asal", UMUM.asal], ["kondisi", UMUM.kondisi, "kondisi"], ["harga", UMUM.harga, "angka"], ["ket", UMUM.ket],
    ] },
    E: { koleksi: "kib_e", modul: "kib-e", ruang: true, kolom: [
      ["nama", UMUM.nama], ["kode", UMUM.kode], ["register", UMUM.register],
      ["judul", salah(ada("judul"), grup("buku", "pencipta"))], ["spesifikasi", ada("spesifikasi")],
      ["asalDaerah", ada("asal daerah")], ["pencipta", (g, s) => s === "pencipta" && !g.includes("buku")], ["bahan", sama("bahan")],
      ["jenisHewan", salah(grup("hewan", "jenis"), grup("ternak", "jenis"))], ["ukuran", ada("ukuran")],
      ["jumlah", ada("jumlah"), "angka"], ["tahun", ada("tahun")], ["asal", UMUM.asal],
      ["ruang", UMUM.ruang], ["kondisi", UMUM.kondisi, "kondisi"], ["harga", UMUM.harga, "angka"], ["ket", UMUM.ket],
    ] },
    F: { koleksi: "kib_f", modul: "kib-f", kolom: [
      ["nama", UMUM.nama], ["kode", UMUM.kode], ["register", UMUM.register],
      ["bangunan", (g, s) => (s || g).startsWith("bangunan"), "bangunan"],
      ["bertingkat", ada("bertingkat"), "tingkat"], ["beton", ada("beton"), "beton"], ["luas", ada("luas"), "angka"],
      ["letak", ada("letak")], ["tglDokumen", grup("dokumen", "tanggal"), "tanggal"], ["noDokumen", grup("dokumen", "nomor")],
      ["tglMulai", ada("mulai"), "tanggal"], ["statusTanah", ada("status tanah")], ["kodeTanah", ada("kode tanah")],
      ["asal", UMUM.asal], ["harga", UMUM.harga, "angka"], ["ket", UMUM.ket],
    ] },
  };
  const ubahNilai = {
    angka: (m, t) => angkaDari(m, t),
    tanggal: (m, t) => tanggalDari(m, t),
    kondisi: (m, t) => kondisiDari(t),
    tingkat: (m, t) => yaTidak(t, "Bertingkat", "Tidak bertingkat"),
    beton: (m, t) => yaTidak(t, "Beton", "Tidak beton"),
    bangunan: (m, t) => { const k = kecil(t); return k === "p" ? "Permanen" : k === "sp" ? "Semi Permanen" : k === "d" ? "Darurat" : bersih(t); },
  };

  // ---------- blok tanda tangan di bawah tabel ----------
  function bacaTandaTangan(teks, mulai) {
    const hasil = [];
    for (let i = mulai; i < teks.length; i++) {
      teks[i].forEach((sel, j) => {
        const m = String(sel || "").replace(/\s+/g, "").match(/^NIP\.?:?(\d{18})$/i);
        if (!m) return;
        // nama = sel terisi terdekat di atas NIP; jabatan = sel terisi terdekat di atas nama (bukan "Mengetahui")
        let iNama = i - 1;
        while (iNama > mulai && !bersih(teks[iNama][j])) iNama--;
        let iJab = iNama - 1, jabatan = "";
        while (iJab > mulai - 1 && iJab > iNama - 6) {
          const t = bersih(teks[iJab][j]);
          if (t && !/^mengetahui/i.test(t) && !/\d{4}$/.test(t)) { jabatan = t; break; }
          iJab--;
        }
        const nama = bersih(teks[iNama][j]);
        if (!nama) return;
        const kj = kecil(jabatan);
        const peran = kj.includes("pengurus barang") ? "Pengurus Barang" : kj.includes("kepala") ? "Pengguna Anggaran" : "Lainnya";
        hasil.push({ nip: m[1], nama: nama, jabatan: jabatan.replace(/^mengetahui:?\s*/i, ""), peran: peran });
      });
    }
    return hasil;
  }

  // ---------- membaca satu sheet ----------
  function bacaSheet(teks, mentah, namaSheet, huruf) {
    const def = JENIS[huruf];
    const hasil = { sheet: namaSheet, huruf: huruf, def: def, kualifikasi: "", barang: [], jumlahFile: null, peringatan: [], ttd: [] };
    for (let i = 0; i < Math.min(teks.length, 15); i++) {
      const r = teks[i];
      for (let j = 0; j < r.length; j++) {
        if (kecil(r[j]) === "kualifikasi") hasil.kualifikasi = kualifikasiDari(r.slice(j + 1).find((x) => bersih(x)));
      }
    }
    const iJudul = teks.findIndex((r) => kecil(r[0]) === "no" && r.some((x) => kecil(x).includes("nama barang") || kecil(x).includes("jenis barang")));
    if (iJudul < 0) { hasil.peringatan.push("Judul kolom tidak ditemukan."); return hasil; }
    const judul = teks[iJudul], sub = teks[iJudul + 1] || [];
    // judul kelompok yang digabung (merge) diteruskan ke kolom-kolom di bawahnya
    const lebar = Math.max(judul.length, sub.length);
    const G = [], S = [];
    let gLalu = "";
    for (let j = 0; j < lebar; j++) {
      const g = kecil(judul[j]), s = kecil(sub[j]);
      if (g) gLalu = g;
      G[j] = g || (s ? gLalu : "");
      S[j] = s;
    }
    const peta = {}, dipakai = new Set();
    def.kolom.forEach(([key, cocok]) => {
      for (let j = 0; j < lebar; j++) {
        if (dipakai.has(j) || !(G[j] || S[j])) continue;
        if (cocok(G[j], S[j])) { peta[key] = j; dipakai.add(j); break; }
      }
    });
    const wajib = ["nama", "harga"].concat(huruf === "F" ? [] : ["kode"]);
    const kurang = wajib.filter((k) => peta[k] == null);
    if (kurang.length) { hasil.peringatan.push("Kolom tidak ditemukan: " + kurang.join(", ")); return hasil; }

    let iAkhir = teks.length;
    for (let i = iJudul + 2; i < teks.length; i++) {
      const r = teks[i];
      const awal = kecil(r[0]);
      if (awal.startsWith("jumlah")) { hasil.jumlahFile = angkaDari(mentah[i][peta.harga], r[peta.harga]); iAkhir = i; break; }
      if (awal === "nihil") { iAkhir = i; break; }
      if (!/^\d+$/.test(String(r[0]).trim())) continue;
      const isi = r.map((x) => String(x).trim()).filter(Boolean);
      if (isi.length > 5 && isi.every((x) => /^\d{1,2}$/.test(x))) continue;     // baris nomor kolom 1 | 2 | 3 | …
      const b = { _baris: i + 1, kualifikasi: hasil.kualifikasi };
      def.kolom.forEach(([key, , cara]) => {
        if (peta[key] == null) return;
        const t = r[peta[key]], m = mentah[i][peta[key]];
        b[key] = cara ? ubahNilai[cara](m, t) : bersih(t);
      });
      if (peta.kode != null) {
        const km = String(b.kode || "").match(/^(\d+(?:\.\d+)+)\s*(.*)$/);
        if (km) { b.kode = km[1]; if (!b.nama) b.nama = km[2] || km[1]; }
        else if (b.kode) { hasil.peringatan.push("Baris " + b._baris + ": kode barang tidak dikenali (" + b.kode + ")"); continue; }
      }
      if (b.tahun) b.tahun = String(b.tahun).replace(/\.0$/, "");
      if (!b.nama) continue;
      if (huruf !== "F" && !b.register) hasil.peringatan.push("Baris " + b._baris + ": register kosong (" + b.nama + ")");
      hasil.barang.push(b);
    }
    hasil.ttd = bacaTandaTangan(teks, iAkhir);
    return hasil;
  }

  // ---------- membaca seluruh file ----------
  async function bacaFile(buffer, namaFile) {
    await App.muatSkrip(XLSX_URL);
    const wb = XLSX.read(buffer, { type: "array" });
    const lembar = [];
    wb.SheetNames.forEach((nama) => {
      const ws = wb.Sheets[nama];
      const teks = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", blankrows: true });
      const mentah = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", blankrows: true });
      const kop = teks.slice(0, 5).map((r) => r.join(" ")).join(" ").toUpperCase();
      const mKib = kop.match(/KARTU INVENTARIS BARANG\s*\(KIB\)\s*([A-F])\b/);
      if (!mKib) return;
      lembar.push(bacaSheet(teks, mentah, nama, mKib[1]));
    });
    return { namaFile: namaFile, lembar: lembar };
  }
  /* =====================================================================
     PEMBACA PDF (PDF hasil cetak SIMASET/BMD yang berisi teks, bukan scan)
     PDF tidak punya "kolom", jadi kolom disusun dari letak tulisan:
     - baris nomor kolom (1 | 2 | 3 | …) memberi posisi tengah tiap kolom,
     - judul kolom di atasnya menentukan isinya (Kode Barang, Register, …),
     - satu barang dimulai dari angka di kolom No; potongan baris di bawahnya
       (teks yang terbungkus) digabung ke barang yang sama.
     ===================================================================== */
  const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
  // kata kunci judul kolom PDF untuk setiap isian
  const KATA = {
    nama: ["nama barang", "jenis barang"], kode: ["kode barang"], register: ["register"], merk: ["merk"], ukuran: ["ukuran"],
    bahan: ["bahan"], tahun: ["tahun"], noPabrik: ["pabrik"], noRangka: ["rangka"], noMesin: ["mesin"], noPolisi: ["polisi"], noBpkb: ["bpkb"],
    asal: ["asal usul", "asal-usul", "perolehan", "pembiayaan"], ruang: ["ruang"], kondisi: ["kondisi", "keadaan"],
    harga: ["harga", "nilai kontrak"], ket: ["keterangan"], luas: ["luas"], letak: ["letak", "lokasi"], hak: ["hak"],
    tglSertifikat: ["tanggal sertifikat", "sertifikat tanggal", "sertifikat tgl"], noSertifikat: ["nomor sertifikat", "sertifikat nomor", "sertifikat no"],
    penggunaan: ["penggunaan"], bertingkat: ["bertingkat"], beton: ["beton"], luasLantai: ["luas lantai"],
    tglDokumen: ["dokumen tanggal", "tanggal dokumen", "dokumen tgl"], noDokumen: ["dokumen nomor", "nomor dokumen", "dokumen no"],
    luasTanah: ["luas tanah", "luas (m"], statusTanah: ["status tanah"], kodeTanah: ["kode tanah"], konstruksi: ["konstruksi"],
    panjang: ["panjang"], lebar: ["lebar"], judul: ["judul"], spesifikasi: ["spesifikasi"], asalDaerah: ["asal daerah"],
    pencipta: ["pencipta"], jenisHewan: ["hewan", "ternak"], jumlah: ["jumlah"], bangunan: ["bangunan (p", "bangunan"], tglMulai: ["mulai"],
  };
  // kolom berisi kode/nomor: potongan baris disambung TANPA spasi ("MHFM1CA4JB"+"K047106")
  const SAMBUNG_RAPAT = new Set(["kode", "register", "noPabrik", "noRangka", "noMesin", "noPolisi", "noBpkb", "bahan", "tahun", "harga", "ruang", "noSertifikat", "noDokumen", "kodeTanah"]);

  async function bacaPdf(buffer, namaFile) {
    await App.muatSkrip(PDFJS + "pdf.min.js");
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
    const lembar = [];
    let bagian = null;          // bagian berjalan (satu kualifikasi)
    let hurufBerjalan = "", kualBerjalan = "";
    const tutup = () => { if (bagian) { lembar.push(bagian); bagian = null; } };

    for (let n = 1; n <= pdf.numPages; n++) {
      const tc = await (await pdf.getPage(n)).getTextContent();
      const items = tc.items.filter((it) => it.str && it.str.trim())
        .map((it) => ({ t: it.str.trim(), x: it.transform[4], y: it.transform[5], w: it.width }));
      if (!items.length) continue;
      const tks = (y, tol) => items.filter((i) => Math.abs(i.y - y) <= (tol || 1.5));
      const semuaTeks = items.map((i) => i.t).join(" ").toUpperCase();

      const mKib = semuaTeks.match(/KARTU INVENTARIS BARANG\s*\(KIB\)\s*([A-F])\b/);
      if (mKib) { if (hurufBerjalan && hurufBerjalan !== mKib[1]) tutup(); hurufBerjalan = mKib[1]; }
      if (!hurufBerjalan) continue;
      const iKual = items.find((i) => kecil(i.t) === "kualifikasi");
      if (iKual) {
        const nilai = tks(iKual.y, 2).filter((i) => i.x > iKual.x).map((i) => i.t).join(" ");
        const k = kualifikasiDari(nilai);
        if (k && k !== kualBerjalan) { tutup(); kualBerjalan = k; }
      }
      const def = JENIS[hurufBerjalan];
      if (!bagian) bagian = { _awal: n, sheet: "", huruf: hurufBerjalan, def: def, kualifikasi: kualBerjalan, barang: [], jumlahFile: null, peringatan: [], ttd: [] };
      bagian.sheet = "PDF hal. " + bagian._awal + (n > bagian._awal ? "–" + n : "");

      // baris nomor kolom: 1 | 2 | 3 | … berurutan
      const perY = {};
      items.forEach((i) => { const y = Math.round(i.y); (perY[y] = perY[y] || []).push(i); });
      let nomorKolom = null;
      Object.keys(perY).forEach((y) => {
        const r = perY[y].slice().sort((a, b) => a.x - b.x);
        if (r.length >= 8 && r.every((i, k) => i.t === String(k + 1))) nomorKolom = { y: Number(y), c: r.map((i) => i.x + i.w / 2) };
      });
      if (!nomorKolom) { if (/\bNIHIL\b/.test(semuaTeks)) { bagian.peringatan.push("Halaman " + n + ": NIHIL"); } continue; }
      const C = nomorKolom.c;
      const kolomDari = (x) => { for (let k = 0; k < C.length; k++) if (x <= C[k] + 4) return k; return C.length - 1; };

      // label tiap kolom dari judul di atas baris nomor
      const label = C.map(() => []);
      items.filter((i) => i.y > nomorKolom.y + 2 && i.y < nomorKolom.y + 50)
        .sort((a, b) => b.y - a.y || a.x - b.x)
        .forEach((i) => label[kolomDari(i.x)].push(kecil(i.t)));
      const lab = label.map((l) => l.join(" "));
      const peta = {}, dipakai = new Set();
      def.kolom.forEach(([key]) => {
        const kata = KATA[key] || [key.toLowerCase()];
        for (let k = 0; k < lab.length; k++) {
          if (dipakai.has(k) || k === 0) continue;
          if (kata.some((w) => lab[k].includes(w))) { peta[key] = k; dipakai.add(k); break; }
        }
      });
      if (peta.nama == null || peta.harga == null) { bagian.peringatan.push("Halaman " + n + ": judul kolom tidak dikenali."); continue; }

      // batas bawah: baris "Jumlah" (penutup bagian)
      const iJumlah = items.find((i) => /^jumlah\b/i.test(i.t) && i.y < nomorKolom.y);
      const yBawah = iJumlah ? iJumlah.y + 2 : -Infinity;
      // jangkar barang: angka di kolom No
      // (harus ada isian lain di baris yang sama, supaya nomor halaman tidak dikira barang)
      const jangkar = items.filter((i) => i.y < nomorKolom.y - 2 && i.y > yBawah && kolomDari(i.x) === 0 && /^\d+$/.test(i.t) && tks(i.y).length >= 3)
        .sort((a, b) => b.y - a.y);
      jangkar.forEach((j, idx) => {
        // satu barang paling tinggi ±90 titik (5–8 baris terbungkus), supaya teks kaki halaman tidak ikut
        const yAtas = j.y + 3, yBatas = Math.max(idx + 1 < jangkar.length ? jangkar[idx + 1].y + 3 : yBawah, j.y - 90);
        const isi = items.filter((i) => i.y <= yAtas && i.y > yBatas && i !== j).sort((a, b) => b.y - a.y || a.x - b.x);
        const sel = C.map(() => []);
        isi.forEach((i) => sel[kolomDari(i.x)].push(i.t));
        const b = { _baris: "hal. " + n + " no. " + j.t, kualifikasi: bagian.kualifikasi };
        def.kolom.forEach(([key, , cara]) => {
          if (peta[key] == null) return;
          const pot = sel[peta[key]];
          const teks = SAMBUNG_RAPAT.has(key) ? pot.join("") : pot.join(" ");
          b[key] = cara ? ubahNilai[cara](undefined, teks) : bersih(teks);
        });
        if (b.kode) {
          const km = String(b.kode).replace(/\s+/g, " ").match(/^(\d+(?:\.\d+)+)\s*(.*)$/);
          if (km) { b.kode = km[1]; if (!b.nama) b.nama = km[2] || km[1]; }
        }
        if (b.nama) bagian.barang.push(b);
      });

      if (iJumlah) {
        const kHarga = peta.harga;
        const nilai = tks(iJumlah.y, 2).filter((i) => kolomDari(i.x) === kHarga).map((i) => i.t).join("");
        bagian.jumlahFile = App.angka(nilai);
        // blok tanda tangan di bawah "Jumlah"
        items.filter((i) => /^NIP\.?\s*:?\s*\d{18}$/i.test(i.t.replace(/\s+/g, ""))).forEach((nipI) => {
          const nip = nipI.t.replace(/\D/g, "");
          const diAtas = items.filter((i) => i.y > nipI.y + 3 && i.y < nipI.y + 120 && Math.abs(i.x - nipI.x) < 220).sort((a, b) => a.y - b.y);
          const namaI = diAtas.find((i) => Math.abs(i.x - nipI.x) < 80);
          if (!namaI) return;
          const jab = diAtas.find((i) => i.y > namaI.y + 8 && !/^mengetahui/i.test(i.t) && !/\d{4}$/.test(i.t));
          const jabatan = jab ? jab.t : "";
          const kj = kecil(jabatan);
          if (!bagian.ttd.some((x) => x.nip === nip))
            bagian.ttd.push({ nip: nip, nama: bersih(namaI.t), jabatan: jabatan, peran: kj.includes("pengurus barang") ? "Pengurus Barang" : kj.includes("kepala") ? "Pengguna Anggaran" : "Lainnya" });
        });
        tutup();
      }
    }
    tutup();
    return { namaFile: namaFile, lembar: lembar.filter((l) => l.barang.length || l.jumlahFile != null || l.peringatan.length) };
  }

  App.imporBMD = { bacaFile: bacaFile, bacaPdf: bacaPdf };   // juga dipakai untuk pengujian

  // ---------- halaman ----------
  App.daftarModul({
    id: "impor",
    judul: "Impor Data",
    ikon: "⤒",
    async tampil(el) {
      let hasilBaca = null, rencana = null;
      const judulMenu = (modulId) => (App.modul[modulId] ? App.modul[modulId].judul : modulId);

      el.innerHTML = `
        <h1>Impor Data</h1>
        <p class="ket">Masukkan file Excel hasil ekspor aplikasi <b>BMD</b>. Isinya langsung masuk ke menu yang sesuai:
        <b>KIB A–F</b> ke menu KIB masing-masing, kode ruang ke <b>Daftar Ruangan</b> (untuk KIR), dan tanda tangan Kepala &amp; Pengurus Barang ke <b>Penandatangan</b>.</p>
        <div class="kartu">
          <h2>1. Pilih file Excel atau PDF</h2>
          <div class="baris-alat"><input type="file" accept=".xlsx,.xls,.pdf" class="file-impor"><span class="kecil status-baca"></span></div>
          <p class="kecil">Contoh: <i>KIB_11.18.00.15.01.01.01_02.00_00.2026.xlsx</i> atau <i>.pdf</i>. File dibaca di browser Anda; tidak ada yang tersimpan sebelum tombol Impor diklik.<br>
          <b>PDF</b>: harus PDF hasil cetak aplikasi (berisi teks), bukan hasil scan. PDF dari SIMASET juga memuat kolom <b>Keterangan</b> (mis. pemegang barang) yang tidak ada di Excel-nya.</p>
        </div>
        <div class="hasil-periksa"></div>`;

      const tulisStatus = (t) => (el.querySelector(".status-baca").textContent = t || "");
      el.querySelector(".file-impor").onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        tulisStatus("Membaca " + f.name + "…");
        try {
          const buf = await f.arrayBuffer();
          hasilBaca = /\.pdf$/i.test(f.name) ? await bacaPdf(buf, f.name) : await bacaFile(buf, f.name);
          tulisStatus("");
          await periksa();
        } catch (x) {
          console.error(x);
          tulisStatus("");
          el.querySelector(".hasil-periksa").innerHTML = '<div class="pita">File tidak bisa dibaca: ' + App.esc(x.message) + "</div>";
        }
      };

      async function periksa() {
        const wadah = el.querySelector(".hasil-periksa");
        if (!hasilBaca.lembar.length) {
          wadah.innerHTML = '<div class="pita">File ini tidak dikenali sebagai KIB dari BMD (judul “KARTU INVENTARIS BARANG (KIB) …” tidak ditemukan).</div>';
          return;
        }
        const samaKode = (a, b) => { const x = String(a || "").trim(), y = String(b || "").trim(); return x === y || (/^\d+$/.test(x) && /^\d+$/.test(y) && Number(x) === Number(y)); };
        const ruangan = await App.db.semua("ruangan").catch(() => []);
        const pejabat = await App.db.semua("penandatangan").catch(() => []);

        // rencana per menu tujuan
        const perKoleksi = {};       // koleksi -> { def, barang: [] , lama: {} }
        const semua = [];
        const dipakai = {};
        for (const l of hasilBaca.lembar) {
          const k = l.def.koleksi;
          if (!perKoleksi[k]) {
            const lama = await App.db.semua(k).catch(() => []);
            perKoleksi[k] = { def: l.def, huruf: l.huruf, barang: [], lama: Object.fromEntries(lama.map((r) => [r.id, r])) };
          }
          l.barang.forEach((b) => {
            let id = "bmd_" + l.huruf + "_" + (b.kode ? idAman(b.kode) + "_" + (idAman(b.register) || "b" + b._baris) : idAman(l.sheet) + "_b" + b._baris);
            if (l.huruf === "B") id = "bmd_" + idAman(b.kode) + "_" + (idAman(b.register) || "baris" + b._baris);   // sama dengan impor sebelumnya
            if (dipakai[id]) { l.peringatan.push("Baris " + b._baris + ": kode + register sama dengan " + dipakai[id] + " (" + b.nama + (b.register ? " reg. " + b.register : "") + ") — tetap diimpor sebagai baris terpisah, mohon dicek di BMD."); id += "_" + b._baris; }
            dipakai[id] = "sheet " + l.sheet + " baris " + b._baris;
            const x = Object.assign({ _id: id, _sheet: l.sheet, _huruf: l.huruf, _koleksi: k, _status: perKoleksi[k].lama[id] ? "Diperbarui" : "Baru" }, b);
            perKoleksi[k].barang.push(x);
            semua.push(x);
          });
        }
        const kodeRuang = [...new Set(semua.filter((b) => JENIS[b._huruf].ruang).map((b) => b.ruang).filter(Boolean))].sort();
        const ruangInfo = kodeRuang.map((k) => ({ kode: k, ruangan: ruangan.find((x) => samaKode(x.kode, k)), jumlah: semua.filter((b) => b.ruang === k).length }));
        const ttd = [];
        hasilBaca.lembar.forEach((l) => l.ttd.forEach((t) => { if (!ttd.some((x) => x.nip === t.nip)) ttd.push(t); }));
        ttd.forEach((t) => { t.sudahAda = pejabat.find((p) => String(p.nip).replace(/\D/g, "") === t.nip); });
        rencana = { semua, perKoleksi, ruangInfo, ttd };

        const bisa = (modul) => App.bolehTulis(modul);
        const tabelLembar = hasilBaca.lembar.map((l) => {
          const tot = l.barang.reduce((s, b) => s + (b.harga || 0), 0);
          const cocok = l.jumlahFile == null ? (l.barang.length ? "—" : "NIHIL") : Math.abs(tot - l.jumlahFile) < 1 ? "✅ cocok" : "⚠ beda " + App.rp(tot - l.jumlahFile);
          return `<tr><td>${App.esc(l.sheet)}</td><td><b>KIB ${l.huruf}</b> → ${App.esc(judulMenu(l.def.modul))}</td><td>${App.esc(l.kualifikasi || "-")}</td>
            <td class="angka">${App.rp(l.barang.length)}</td><td class="angka">${App.rp(tot)}</td><td class="angka">${l.jumlahFile == null ? "-" : App.rp(l.jumlahFile)}</td><td>${cocok}</td></tr>`;
        }).join("");
        const peringatan = hasilBaca.lembar.flatMap((l) => l.peringatan.map((p) => l.sheet + ": " + p));
        const totalSemua = semua.reduce((s, b) => s + (b.harga || 0), 0);
        const tujuan = Object.values(perKoleksi).filter((p) => p.barang.length);
        const tanpaIzin = tujuan.filter((p) => !bisa(p.def.modul)).map((p) => judulMenu(p.def.modul));

        wadah.innerHTML = `
          <div class="kartu"><h2>2. Pemeriksaan — ${App.esc(hasilBaca.namaFile)}</h2>
            <div class="ringkas">
              <div class="kartu"><div class="kecil">Jumlah barang</div><div class="angka-besar">${App.rp(semua.length)}</div></div>
              <div class="kartu"><div class="kecil">Total harga</div><div class="angka-besar">Rp ${App.rp(totalSemua)}</div></div>
              <div class="kartu"><div class="kecil">Baru / diperbarui</div><div class="angka-besar">${App.rp(semua.filter((b) => b._status === "Baru").length)} / ${App.rp(semua.filter((b) => b._status !== "Baru").length)}</div></div>
            </div>
            <div class="tabel-bungkus"><table><thead><tr><th>Sheet</th><th>Jenis → masuk ke menu</th><th>Kualifikasi</th><th class="angka">Barang</th><th class="angka">Total dihitung</th><th class="angka">Baris "Jumlah" di file</th><th>Pencocokan</th></tr></thead>
              <tbody>${tabelLembar}</tbody></table></div>
            ${peringatan.length ? `<div class="pita" style="margin-top:12px"><b>Perlu dicek (${peringatan.length}):</b><br>${peringatan.slice(0, 15).map(App.esc).join("<br>")}${peringatan.length > 15 ? "<br>…" : ""}</div>` : ""}
            ${tanpaIzin.length ? `<div class="pita" style="margin-top:12px">Peran Anda tidak boleh mengubah: ${tanpaIzin.map(App.esc).join(", ")}. Bagian itu tidak akan diimpor.</div>` : ""}
          </div>
          <div class="kartu"><h2>Ikut terisi</h2>
            <div class="tabel-bungkus"><table><thead><tr><th>Menu</th><th>Isi dari file</th><th>Keterangan</th></tr></thead><tbody>
              ${ruangInfo.map((r) => `<tr><td>Daftar Ruangan (KIR)</td><td>Kode ruang <b>${App.esc(r.kode)}</b> · ${r.jumlah} barang</td><td>${r.ruangan ? "✅ sudah ada: " + App.esc(r.ruangan.nama) : "➕ akan dibuat “Ruang " + App.esc(r.kode) + "” — ganti namanya nanti"}</td></tr>`).join("")}
              ${semua.some((b) => JENIS[b._huruf].ruang && !b.ruang) ? `<tr><td>KIR</td><td>${semua.filter((b) => JENIS[b._huruf].ruang && !b.ruang).length} barang tanpa kode ruang</td><td>Tampil di “Belum ditempatkan”</td></tr>` : ""}
              ${ttd.map((t) => `<tr><td>Penandatangan</td><td><b>${App.esc(t.nama)}</b> · NIP ${App.esc(t.nip)}<br><span class="kecil">${App.esc(t.jabatan)}</span></td><td>${t.sudahAda ? "✅ sudah ada" : "➕ akan ditambahkan sebagai <b>" + App.esc(t.peran) + "</b>"}</td></tr>`).join("")}
            </tbody></table></div>
          </div>
          <div class="kartu"><h2>3. Impor</h2>
            <label class="centang" style="max-width:640px"><input type="checkbox" class="pertahankan" checked><span><b>Pertahankan ruangan, kondisi, dan keterangan yang sudah diubah di aplikasi</b>
              <span class="kecil">Berlaku untuk barang yang sudah pernah diimpor lalu diubah lewat KIB/KIR. Barang lain mengikuti isi file.</span></span></label>
            <div class="baris-alat" style="margin-top:12px">
              ${tujuan.some((p) => bisa(p.def.modul)) ? `<button class="tombol utama" data-impor>⤒ Impor ${App.rp(semua.length)} barang</button>` : ""}
              <span class="kecil status-impor"></span></div>
          </div>
          <div class="kartu"><h2>Isi file (${App.rp(semua.length)} baris)</h2>
            <div class="tabel-bungkus" style="max-height:480px;overflow:auto"><table><thead><tr><th>No</th><th>KIB</th><th>Kualifikasi</th><th>Kode barang</th><th>Register</th><th>Nama barang</th><th>Tahun</th><th>Ruang</th><th>Kondisi</th><th class="angka">Harga</th><th>Status</th></tr></thead><tbody>
              ${semua.map((b, i) => `<tr><td>${i + 1}</td><td>${b._huruf}</td><td>${App.esc(b.kualifikasi)}</td><td>${App.esc(b.kode)}</td><td>${App.esc(b.register)}</td><td>${App.esc(b.nama)}</td>
                <td>${App.esc(b.tahun)}</td><td>${App.esc(b.ruang)}</td><td>${App.esc(b.kondisi)}</td><td class="angka">${App.rp(b.harga)}</td><td>${b._status}</td></tr>`).join("")}
            </tbody></table></div>
          </div>`;
        const tb = wadah.querySelector("[data-impor]");
        if (tb) tb.onclick = () => impor(tb);
      }

      async function impor(tombol) {
        if (!rencana || !rencana.semua.length) return;
        const tujuan = Object.entries(rencana.perKoleksi).filter(([, p]) => p.barang.length && App.bolehTulis(p.def.modul));
        if (!confirm("Impor " + tujuan.reduce((s, [, p]) => s + p.barang.length, 0) + " barang ke " + tujuan.map(([, p]) => judulMenu(p.def.modul)).join(", ") + "?")) return;
        tombol.disabled = true;
        const status = (t) => (el.querySelector(".status-impor").textContent = t);
        const hasilMenu = [];
        try {
          // 1) ruangan yang belum ada (untuk KIR)
          let baruRuang = [];
          if (App.bolehTulis("ruangan")) {
            status("Menyiapkan ruangan…");
            baruRuang = rencana.ruangInfo.filter((r) => !r.ruangan).map((r) => ({
              id: "ruang_" + idAman(r.kode), kode: r.kode, nama: "Ruang " + r.kode, jenis: "Lainnya",
              ket: "Dibuat otomatis dari impor BMD — silakan ganti nama ruangannya",
            }));
            if (baruRuang.length) await App.db.simpanBanyak("ruangan", baruRuang);
          }
          const ruangan = await App.db.semua("ruangan").catch(() => []);
          const idRuang = (kode) => { if (!kode) return ""; const r = ruangan.find((x) => String(x.kode).trim() === kode) || ruangan.find((x) => /^\d+$/.test(x.kode) && /^\d+$/.test(kode) && Number(x.kode) === Number(kode)); return r ? r.id : ""; };

          // 2) barang ke masing-masing menu KIB
          const pertahankan = el.querySelector(".pertahankan").checked;
          const p = App.pengguna || {};
          const oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : "");
          const kini = new Date().toISOString();
          let dipertahankan = 0;
          for (const [koleksi, rc] of tujuan) {
            status("Menyimpan " + judulMenu(rc.def.modul) + "…");
            const data = rc.barang.map((b) => {
              const lama = rc.lama[b._id];
              const d = { id: b._id };
              rc.def.kolom.forEach(([key]) => { if (key !== "ruang" && b[key] !== undefined) d[key] = b[key]; });
              if (rc.huruf === "B") d.kualifikasi = b.kualifikasi;
              if (rc.def.ruang) { d.ruangan = idRuang(b.ruang); d.ruangBmd = b.ruang || ""; }
              Object.assign(d, {
                _sumber: "BMD: " + hasilBaca.namaFile + " · " + b._sheet + " baris " + b._baris,
                _impor: kini, _oleh: oleh, _waktu: kini,
                _dibuatOleh: lama && lama._dibuatOleh ? lama._dibuatOleh : oleh,
                _dibuatWaktu: lama && lama._dibuatWaktu ? lama._dibuatWaktu : kini,
              });
              if (lama) {
                ["pemakai", "ket"].forEach((k) => { if (lama[k] && !d[k]) d[k] = lama[k]; });
                const diubahSetelahImpor = lama._impor && lama._waktu && lama._waktu > lama._impor;
                if (pertahankan && diubahSetelahImpor) {
                  ["ruangan", "kondisi", "ket"].forEach((k) => { if (lama[k] != null) d[k] = lama[k]; });
                  dipertahankan++;
                }
              }
              return d;
            });
            await App.db.simpanBanyak(koleksi, data);
            App.db.lupakan(koleksi);
            hasilMenu.push({ modul: rc.def.modul, jumlah: data.length });
          }

          // 3) penandatangan dari blok tanda tangan
          let baruTtd = [];
          if (App.bolehTulis("spj-penandatangan")) {
            baruTtd = rencana.ttd.filter((t) => !t.sudahAda && t.peran !== "Lainnya").map((t) => ({
              id: "ttd_" + t.nip, peran: t.peran, jabatan: t.jabatan, nama: t.nama, nip: t.nip, aktif: "Aktif",
              _sumber: "Blok tanda tangan " + hasilBaca.namaFile, _oleh: oleh, _waktu: kini, _dibuatOleh: oleh, _dibuatWaktu: kini,
            }));
            if (baruTtd.length) { await App.db.simpanBanyak("penandatangan", baruTtd); App.db.lupakan("penandatangan"); }
          }
          App.db.lupakan("ruangan");
          status("");

          const tautan = (id, teks) => `<a href="#/${id}">${App.esc(teks)}</a>`;
          const baris = hasilMenu.map((h) => `<li><b>${App.rp(h.jumlah)} barang</b> → ${tautan(h.modul, judulMenu(h.modul))}</li>`)
            .concat(baruRuang.length ? [`<li><b>${baruRuang.length} ruangan baru</b> → ${tautan("ruangan", "Daftar Ruangan")} (ganti namanya, mis. 013 → Gudang) · lihat ${tautan("kir", "KIR")}</li>`] : [])
            .concat(baruTtd.length ? [`<li><b>${baruTtd.length} penandatangan</b> → ${tautan("spj-penandatangan", "Penandatangan")} (${baruTtd.map((t) => App.esc(t.nama)).join(", ")})</li>`] : [])
            .concat(dipertahankan ? [`<li>${dipertahankan} barang mempertahankan perubahan yang dibuat di aplikasi</li>`] : []);
          el.querySelector(".hasil-periksa").insertAdjacentHTML("afterbegin",
            `<div class="pita" style="background:var(--utama-lembut);border-color:var(--utama)">✅ <b>Impor selesai.</b> Data sudah masuk ke menu:<ul style="margin:6px 0 0 18px;padding:0">${baris.join("")}</ul></div>`);
          App.toast("Impor selesai.", 4000);
          window.scrollTo(0, 0);
        } catch (x) {
          console.error(x);
          tombol.disabled = false;
          status("");
          App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin mengimpor ke salah satu menu." : "Impor gagal: " + x.message, 8000);
        }
      }
    },
  });
})();
