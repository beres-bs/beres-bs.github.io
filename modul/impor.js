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
    ket: salah(ada("keterangan"), ada("ketearangan")),   // BMD KIB C/D/E menulis "Ketearangan"
    ruang: sama("ruang"),
    kondisi: salah(ada("kondisi"), ada("keadaan")),
  };

  // Definisi tiap jenis KIB: koleksi tujuan, modul (menu), kolom & cara membaca
  const JENIS = {
    A: { koleksi: "kib_a", modul: "kib-a", kolom: [
      ["nama", UMUM.nama], ["kode", UMUM.kode], ["register", UMUM.register],
      ["luas", ada("luas"), "angka"], ["tahun", ada("tahun")], ["letak", ada("letak")],
      ["hak", salah(grup("status", "hak"), sama("hak"))],
      ["tglSertifikat", salah(grup("sertifikat", "tanggal"), grup("sertipikat", "tanggal"), ada("tanggal sertifikat"), ada("tgl sertifikat"), grup("status tanah", "tanggal")), "tanggal"],
      ["noSertifikat", salah(grup("sertifikat", "nomor"), grup("sertipikat", "nomor"), ada("nomor sertifikat"), ada("no sertifikat"), grup("status tanah", "nomor"))],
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
      ["penggunaan", ada("penggunaan")],
      ["kondisi", UMUM.kondisi, "kondisi"], ["bertingkat", salah(ada("bertingkat"), grup("konstruksi", "tingkat")), "tingkat"], ["beton", ada("beton"), "beton"],
      ["luasLantai", ada("luas lantai"), "angka"], ["letak", ada("letak")],
      ["tglDokumen", grup("dokumen", "tanggal"), "tanggal"], ["noDokumen", grup("dokumen", "nomor")],
      ["luasTanah", (g, s) => (s || g).includes("luas") && !(s || g).includes("lantai"), "angka"],
      ["statusTanah", ada("status tanah")], ["kodeTanah", ada("kode tanah")],
      ["tahun", ada("tahun")], ["asal", UMUM.asal], ["harga", UMUM.harga, "angka"], ["ket", UMUM.ket],
    ] },
    D: { koleksi: "kib_d", modul: "kib-d", kolom: [
      ["nama", UMUM.nama], ["kode", UMUM.kode], ["register", UMUM.register],
      ["penggunaan", ada("penggunaan")],
      ["konstruksi", (g, s) => (s || g).includes("konstruksi") && !(s || g).includes("bangunan")], ["panjang", ada("panjang"), "angka"], ["lebar", ada("lebar"), "angka"], ["luas", ada("luas"), "angka"],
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
    harga: ["harga", "nilai kontrak"], ket: ["keterangan", "ketearangan"], luas: ["luas"], letak: ["letak", "lokasi"], hak: ["hak"],
    tglSertifikat: ["tanggal sertifikat", "sertifikat tanggal", "sertifikat tgl", "sertipikat tanggal", "tanggal sertipikat", "tanggal"], noSertifikat: ["nomor sertifikat", "sertifikat nomor", "sertifikat no", "sertipikat nomor", "nomor sertipikat", "nomor"],
    penggunaan: ["penggunaan"], bertingkat: ["bertingkat", "tingkat"], beton: ["beton"], luasLantai: ["luas lantai"],
    tglDokumen: ["dokumen tanggal", "tanggal dokumen", "dokumen tgl", "tanggal"], noDokumen: ["dokumen nomor", "nomor dokumen", "dokumen no", "nomor"],
    luasTanah: ["luas tanah", "luas (m"], statusTanah: ["status tanah"], kodeTanah: ["kode tanah"], konstruksi: ["konstruksi", "kontruksi"],   // PDF KIB D BMD menulis "Kontruksi"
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
      // angka rata kanan (mis. Luas 3.659) mulai di kanan titik tengah kolomnya → jangan terbawa ke kolom berikutnya (Tahun)
      const kolomAngka = new Set(def.kolom.filter(([key, , cara]) => cara === "angka" && key !== "harga" && peta[key] != null).map(([key]) => peta[key]));
      const kolomIsi = (i) => { const k = kolomDari(i.x), tengah = i.x + i.w / 2; return k > 0 && kolomAngka.has(k - 1) && /^[\d.,]+$/.test(i.t) && Math.abs(tengah - C[k - 1]) < Math.abs(tengah - C[k]) ? k - 1 : k; };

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
        isi.forEach((i) => sel[kolomIsi(i)].push(i.t));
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

  /* =====================================================================
     PEMBACA REKAP BELANJA DPA / DPA PERUBAHAN (PDF cetakan SIPD)
     "Rekapitulasi Dokumen Pelaksanaan Belanja Berdasarkan Program, Kegiatan, dan Sub Kegiatan"
     Baris berkode: 5 | 01 | 01 | 2.01 | 0001  → urusan, bidang, program, kegiatan, sub-kegiatan.
     Nama & sumber dana bisa terbungkus di atas/bawah baris kode, jadi satu baris
     diambil dari titik tengah ke baris kode sebelum/sesudahnya.
     DPA murni: satu kolom "Jumlah". DPA Perubahan: "Jumlah" Sebelum & Setelah.
     ===================================================================== */
  async function bukaPdf(buffer) {
    await App.muatSkrip(PDFJS + "pdf.min.js");
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
    return pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
  }
  async function itemHalaman(pdf, n) {
    const tc = await (await pdf.getPage(n)).getTextContent();
    return tc.items.filter((it) => it.str && it.str.trim()).map((it) => ({ t: it.str.trim(), x: it.transform[4], y: it.transform[5], w: it.width }));
  }
  async function jenisPdf(buffer) {
    const pdf = await bukaPdf(buffer);
    const teks = (await itemHalaman(pdf, 1)).map((i) => i.t).join(" ");
    // RKA = rencana (sebelum APBD ditetapkan), bukan dasar pelaksanaan → tidak dibaca sebagai DPA
    if (/RENCANA\s+KERJA\s+DAN\s+ANGGARAN/i.test(teks) && !/DOKUMEN\s+PELAKSANAAN\s+ANGGARAN/i.test(teks)) return "rka";
    if (/Rekapitulasi Dokumen Pelaksanaan Belanja/i.test(teks)) return "dpa";
    if (/RINCIAN BELANJA SKPD/i.test(teks)) return "dparinci";
    if (/No\. Surat Pesanan/i.test(teks)) return "sp";
    if (/KARTU INVENTARIS BARANG/i.test(teks)) return "kib";
    return "lain";
  }
  const rupiah = (t) => App.angka(String(t).replace(/^Rp/i, ""));
  const PESAN_RKA = "Ini RKA (Rencana Kerja dan Anggaran) — dokumen usulan sebelum APBD ditetapkan, bukan dasar pelaksanaan. Unggah DPA / DPA Perubahan.";
  const adalahRka = (teks) => /RENCANA\s+KERJA\s+DAN\s+ANGGARAN/i.test(teks) && !/DOKUMEN\s+PELAKSANAAN\s+ANGGARAN/i.test(teks);

  /* =====================================================================
     DPA / DPPA RINCIAN BELANJA per sub-kegiatan (SIPD, formulir "DPA RINCIAN BELANJA SKPD")
     → daftar barang: nama (dari "Spesifikasi:"), satuan, harga, rekening & kelompok persediaan.
     Kolom dicari dari judul tabel (Koefisien / Satuan / Harga), jadi DPA murni (satu set kolom)
     dan DPA Perubahan (Sebelum & Setelah, uraian terbungkus beberapa baris) sama-sama terbaca.
     Kelompok diambil dari NAMA rekening ("…-Alat Tulis Kantor", "…-Kertas dan Cover", dst.);
     rekening lain (makan minum, natura, jasa) bukan persediaan → dilewati.
     ===================================================================== */
  const KATA_KELOMPOK = [
    [/alat tulis kantor/i, "Alat Tulis Kantor"],
    [/kertas dan cover/i, "Kertas dan Cover"],
    [/bahan cetak/i, "Bahan Cetak"],
    [/benda pos/i, "Benda Pos"],
    [/bahan komputer/i, "Bahan Komputer"],
    [/perabot kantor/i, "Perabot Kantor"],
    [/alat listrik/i, "Alat Listrik"],
    [/suku cadang/i, "Suku Cadang Alat Angkutan"],
    [/kegiatan kantor\s*-?\s*lainnya|kantor lainnya/i, "Alat/Bahan untuk Kegiatan Kantor Lainnya"],
  ];
  // Kelompok persediaan ditentukan dari KODE rekening (config.rekeningKelompok, mis. 5.1.02.01.001.00036 = Alat/Bahan
  // untuk Kegiatan Kantor Lainnya). Nama hanya dipakai bila kode tidak ada. Dengan begitu rekening lain yang namanya mirip
  // (Belanja Sewa / Pemeliharaan / Modal "Alat Kantor Lainnya") TIDAK ikut dianggap persediaan.
  const kelompokRekening = (nama, kode) => {
    const kel = App.K.kelompok || [];
    if (kode) {
      const k = Object.entries(App.K.rekeningKelompok || {}).find(([, kd]) => kd && kd === String(kode).trim());
      return k && kel.includes(k[0]) ? k[0] : "";
    }
    const k = KATA_KELOMPOK.find(([re]) => re.test(nama || ""));
    return k && kel.includes(k[1]) ? k[1] : "";
  };
  /* tanggal pengesahan di blok tanda tangan DPA: "Manna, tanggal 30 September 2026" → "2026-09-30".
     Teksnya bisa terpecah ("Manna" | ",tanggal" | "30 September 2026") atau tanggalnya turun satu baris. */
  function tanggalTtdDpa(its) {
    const BL = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
    for (const iTgl of its.filter((i) => /tanggal/i.test(i.t) && i.t.length < 60)) {
      const teks = its.filter((i) => i.y <= iTgl.y + 3 && i.y >= iTgl.y - 16 && i.x >= iTgl.x - 40)
        .sort((a, b) => b.y - a.y || a.x - b.x).map((i) => i.t).join(" ");
      const m = teks.match(/tanggal\W*(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i) || teks.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
      const bl = m ? BL.indexOf(m[2].slice(0, 3).toLowerCase().replace("ags", "agu").replace("aug", "agu").replace("agt", "agu")) : -1;
      if (bl >= 0) return `${m[3]}-${String(bl + 1).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
    }
    return "";
  }
  /* Kelengkapan DPA: jumlah (volume × harga) semua barang harus sama dengan pagu tiap rekening. Menerima bentuk hasil baca maupun bentuk tersimpan (v, h). */
  App.cekRincianDpa = (H) => {
    const o = [];
    (H.rekening || []).forEach((r) => {
      const t = (r.item || []).reduce((x, i) => x + (Number(i.harga != null ? i.harga : i.h) || 0) * (Number(i.volume != null ? i.volume : i.v) || 0), 0);
      if (r.jumlah != null && Math.abs(t - r.jumlah) > 100) o.push(`Rekening ${r.kode} ${r.nama}: rincian terbaca Rp ${App.rp(Math.round(t))}, pagunya Rp ${App.rp(r.jumlah)} — sebagian baris tidak terbaca.`);
    });
    return o;
  };
  // "Nomor DPA : DPA/A.1/<kode SKPD>/001/2026" (perubahan: DPPA/A.3/…)
  const nomorDpa = (teks) => (String(teks).match(/\bDPP?A\s*\/\s*[A-Z][\w.]*\s*\/\s*[\d.]+\s*\/\s*\d+\s*\/\s*\d{4}/) || [""])[0].replace(/\s+/g, "");
  async function bacaDpaRincian(buffer, namaFile) {
    const pdf = await bukaPdf(buffer);
    const H = { namaFile, perubahan: false, subKode: "", subNama: "", item: [], rekening: [], lain: 0, peringatan: [] };
    const baris = [];
    let colKoef = null, colKoefAkhir = null, colSat = [], colHarga = null, selesai = false;
    for (let n = 1; n <= pdf.numPages && !selesai; n++) {
      const its = await itemHalaman(pdf, n);
      const rows = [];
      its.slice().sort((a, b) => b.y - a.y || a.x - b.x).forEach((it) => {
        let r = rows.find((q) => Math.abs(q.y - it.y) <= 1.5);
        if (!r) rows.push((r = { y: it.y, it: [] }));
        r.it.push(it);
      });
      rows.sort((a, b) => b.y - a.y).forEach((r) => r.it.sort((a, b) => a.x - b.x));
      if (n === 1) {
        H.perubahan = /PERUBAHAN DOKUMEN PELAKSANAAN|DPPA\//i.test(its.map((i) => i.t).join(" "));
        H.nomor = nomorDpa(its.map((i) => i.t).join(" "));
        const rSub = rows.find((r) => r.it[0] && /^Sub Kegiatan$/i.test(r.it[0].t));
        const kode = rSub && rSub.it.find((i) => /^\d+(\.\d+){4,}$/.test(i.t));
        if (kode) { H.subKode = kode.t; H.subNama = rSub.it.filter((i) => i.x > kode.x && i.t !== "-").map((i) => i.t).join(" ").replace(/^-\s*/, "").trim(); }
        else if (rSub) {
          // sebagian file menulis kode & nama menyatu: ": 5.01.01.2.02.0001 - Penyediaan Gaji dan Tunjangan ASN"
          const m = rSub.it.slice(1).map((i) => i.t).join(" ").match(/(\d+(?:\.\d+){4,})\s*-\s*(.+)$/);
          if (m) { H.subKode = m[1]; H.subNama = m[2].trim(); }
        }
        // "Alokasi Tahun : RpX" = pagu sub-kegiatan (DPA Perubahan: pagu setelah perubahan)
        // (format SIPD Penatausahaan menulis ": Rp71.800.000,00" menyatu dengan titik dua)
        const rAlo = rows.find((r) => r.it[0] && /^Alokasi Tahun\s*:?$/i.test(r.it[0].t));
        const mAlo = rAlo && rAlo.it.slice(1).map((i) => i.t).join(" ").match(/Rp\s*([\d.,]+)/i);
        if (mAlo) H.alokasi = App.angka(mAlo[1]);
      }
      if (!H.tanggal) H.tanggal = tanggalTtdDpa(its);
      // judul kolom (berulang di tiap halaman)
      const iSat = its.filter((i) => i.t === "Satuan"), iHarga = its.filter((i) => i.t === "Harga"), iKoef = its.filter((i) => /^Koefisien/i.test(i.t));
      const iVol = its.filter((i) => /Volume$/i.test(i.t));
      if (iSat.length) colSat = iSat.map((i) => i.x).sort((a, b) => b - a);    // kolom "Setelah" dulu
      if (iHarga.length) colHarga = Math.max(...iHarga.map((i) => i.x));
      if (iKoef.length) { colKoef = Math.min(...iKoef.map((i) => i.x)); colKoefAkhir = Math.max(...iKoef.map((i) => i.x)); }
      const yBody = iVol.length ? Math.min(...iVol.map((i) => i.y)) - 3 : Infinity;
      for (const r of rows) {
        if (r.y > yBody) continue;
        if (r.it.some((i) => /^Jumlah Anggaran Sub Kegiatan/i.test(i.t))) { selesai = true; break; }
        baris.push({ y: r.y, hal: n, it: r.it });
      }
    }
    // tanda tangan pengesahan sering ada di HALAMAN TERAKHIR tersendiri (sesudah "Jumlah Anggaran Sub Kegiatan")
    for (let n = pdf.numPages; n >= 1 && !H.tanggal; n--) H.tanggal = tanggalTtdDpa(await itemHalaman(pdf, n));
    if (!H.tanggal) H.peringatan.push("Tanggal pengesahan (“Manna, tanggal …”) tidak terbaca.");
    if (!colKoef || !colSat.length) throw new Error("Tabel Rincian Perhitungan tidak dikenali di " + namaFile + ".");
    // kolom uraian = mulai dari teks "BELANJA DAERAH" sampai sebelum kolom Koefisien
    const rDaerah = baris.find((b) => b.it.some((i) => /^BELANJA DAERAH$/i.test(i.t)));
    const textX = rDaerah ? rDaerah.it.find((i) => /^BELANJA DAERAH$/i.test(i.t)).x : 60;
    const adaRp = (i) => /^Rp/i.test(i.t);
    const B = baris.map((b) => {
      const kodeIt = b.it.find((i) => i.x < textX - 3 && /^\d+(\.\d+)*$/.test(i.t));
      // uraian selalu rata kiri di textX; potongan koefisien ("3765 Lembar", "/ Hari") rata tengah sehingga bisa mulai sebelum colKoef → jangan ikut terbaca
      const ur = b.it.filter((i) => i.x >= textX - 3 && (i.x <= textX + 5 || i.x < colKoef - 35)).map((i) => i.t).join(" ").replace(/\s+/g, " ").trim();
      const h = b.it.filter((i) => adaRp(i) && Math.abs(i.x - colHarga) <= 30 && b.it.some((j) => adaRp(j) && j.x > i.x + 40)).sort((p, q) => Math.abs(p.x - colHarga) - Math.abs(q.x - colHarga))[0];
      const jm = h && b.it.filter((i) => adaRp(i) && i.x > h.x + 10).sort((p, q) => p.x - q.x)[0];
      return Object.assign(b, { kode: kodeIt ? kodeIt.t : "", ur, h: h || null, harga: h ? rupiah(h.t) : null, jm: jm ? rupiah(jm.t) : null });
    });
    /* Satu BARIS TABEL = beberapa baris teks yang berdempetan. Jarak antarbaris tabel (≥ jarak baris "5" → "5.1") selalu lebih besar daripada
       jarak baris teks di dalam satu sel, jadi pemisahnya diukur dari dokumen itu sendiri. */
    let jarak = Infinity;
    B.forEach((b, i) => { const a = B[i - 1]; if (a && a.hal === b.hal && a.kode && b.kode && a.kode.split(".").length <= 4 && b.kode.split(".").length <= 4 && a.y > b.y) jarak = Math.min(jarak, a.y - b.y); });
    if (!isFinite(jarak)) jarak = colSat.length > 1 ? 13.6 : 19.3;
    jarak *= 0.92;
    const blok = [];
    B.forEach((b, i) => {
      const a = B[i - 1];
      if (a && a.hal === b.hal && a.y - b.y <= jarak) blok[blok.length - 1].b.push(b);
      else blok.push({ hal: b.hal, b: [b], awalHal: !a || a.hal !== b.hal });
    });
    const isi = (k) => {
      k.kode = (k.b.find((b) => b.kode) || {}).kode || "";
      k.ur = k.b.map((b) => b.ur).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
      k.judul = /^\[/.test(k.ur);
      k.hr = k.b.find((b) => b.h) || null;
      return k;
    };
    // baris tabel yang terpotong pergantian halaman disambung kembali
    const T = [];
    blok.forEach((k) => {
      isi(k);
      const a = T[T.length - 1];
      const barang = (x) => !x.kode && !x.judul;
      let sambung = false;
      if (a && k.awalHal && !k.judul) {
        if (k.kode) sambung = barang(a) && !a.hr && !/Spesifikasi\s*:/i.test(a.ur);          // nama rekening di halaman sebelumnya, kodenya di halaman ini
        else if (!k.hr) sambung = true;                                                    // sisa nama / "Sumber Dana" / jumlah
        else sambung = barang(a) && !a.hr;                                                 // awal nama di halaman sebelumnya, harganya di halaman ini
      }
      if (sambung) { a.b = a.b.concat(k.b); isi(a); } else T.push(k);
    });
    const satuanBlok = (k) => {
      for (const cx of colSat) {
        const s = k.b.map((b) => b.it.filter((i) => i.x > textX + 5 && Math.abs(i.x - cx) <= 18 && !adaRp(i) && !/^[\d%.,]+$/.test(i.t) && !/^\d/.test(i.t)).map((i) => i.t).join(" ")).filter(Boolean).join(" ");
        if (s) return s.replace(/\s+/g, " ").replace(/\s*\/\s*/g, "/").trim();
      }
      return "";
    };
    const volumeBlok = (k) => {
      if (!k.hr) return null;
      const h = k.hr.harga, j = k.hr.jm;
      const angka = k.b.map((b) => b.it.find((i) => i.x > textX + 5 && i.x >= colKoefAkhir - 35 && i.x <= colKoefAkhir + 28 && i.x < k.hr.h.x - 10 && /^\d[\d.,]*(\s|$)/.test(i.t))).find(Boolean);
      const v = angka ? App.angka(angka.t.split(/\s+/)[0]) : null;
      if (v != null && j != null && Math.abs(v * h - j) < 1) return v;
      if (h && j != null) return Math.round((j / h) * 10000) / 10000;     // koefisien bertingkat: "2 Orang x 8 Kali"
      return v;
    };
    let rek = null, judulKel = "", judulSub = "";
    const bersihJudul = (s) => s.replace(/^\[\s*[#-]\s*\]\s*/, "").replace(/\s*Sumber Dana\s*:.*$/i, "").trim();
    T.forEach((k) => {
      if (k.kode) {
        rek = null; judulKel = judulSub = "";
        if (k.kode.split(".").length < 6) return;
        const nama = k.ur.replace(/\s*-\s*/g, "-").replace(/\s+/g, " ").trim();
        const rp = [].concat(...k.b.map((b) => b.it.filter(adaRp))).sort((p, q) => p.x - q.x);   // murni: [jumlah]; perubahan: [sebelum, setelah, bertambah/berkurang]
        rek = { kode: k.kode, nama, kelompok: kelompokRekening(nama, k.kode), jumlah: rp.length ? rupiah(((H.perubahan && rp[1]) || rp[0]).t) : null, item: [] };
        H.rekening.push(rek);
        return;
      }
      if (k.judul) { if (/^\[\s*#/.test(k.ur)) { judulKel = bersihJudul(k.ur); judulSub = ""; } else judulSub = bersihJudul(k.ur); return; }
      if (!k.hr && !/Spesifikasi\s*:/i.test(k.ur)) return;                                  // bukan baris barang
      if (!rek) { H.lain++; return; }
      const m = k.ur.match(/^(.*?)\s*Spesifikasi\s*:\s*(.*)$/i);
      const jenis = (m ? m[1] : k.ur).trim();
      let nama = (m ? m[2] : "").replace(/Unit Utama\s*$/i, "").replace(/\s+/g, " ").trim(), tebakan = false;
      const satuan = satuanBlok(k), harga = k.hr ? k.hr.harga : null, volume = volumeBlok(k);
      if (!nama && m) nama = jenis;
      if (!nama) {
        // DPA tanpa "Spesifikasi": namanya hanya mengulang nama rekening → pakai judul kelompoknya; fotokopi / penjilidan dikenali dari satuannya
        const judul = [judulSub, judulKel].find((s) => /[a-z]{3}/i.test(s)) || "";
        tebakan = true;
        if (/^5\.1\.02\.01\.001\.000(24|26)$/.test(rek.kode) && /^lembar$/i.test(satuan) && harga <= 2000) nama = "Foto Kopi";
        else if (/^5\.1\.02\.01\.001\.000(24|26)$/.test(rek.kode) && /^buku$/i.test(satuan) && harga >= 50000) nama = "Penjilidan / Cetak Buku";
        else nama = /^5\.1\.01\./.test(rek.kode) || !judul ? jenis : judul;
      }
      const it = { nama, jenis, satuan, harga, volume, rekening: rek.kode, namaRekening: rek.nama, kelompok: rek.kelompok };
      if (tebakan) it.tanpaSpek = true;
      rek.item.push(it);                                // SEMUA belanja per rekening (untuk rincian DPA & SPJ)
      if (!rek.kelompok || (tebakan && !/^(Foto Kopi|Penjilidan)/.test(nama))) { H.lain++; return; }   // bukan persediaan → tidak ke Master Barang
      H.item.push(it);
    });
    if (!H.item.length && !H.lain) H.peringatan.push("Tidak ada baris barang di " + namaFile + ".");
    // sebagian DPA mencetak "Alokasi Tahun : Rp0" → pakai jumlah rekeningnya
    if (!H.alokasi && H.rekening.length) H.alokasi = H.rekening.reduce((x, r) => x + (Number(r.jumlah) || 0), 0);
    App.cekRincianDpa(H).forEach((s) => H.peringatan.push(s));
    return H;
  }
  /* DPA / DPPA Rincian Belanja versi EXCEL (unduhan SIPD per sub-kegiatan): satu baris per barang —
     kolom Uraian "… Spesifikasi: <nama>", Koefisien/Volume, Satuan, Harga (Perubahan: kolom "Setelah" = yang terakhir). */
  async function bacaDpaRincianExcel(buffer, namaFile) {
    await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
    const wb = XLSX.read(buffer, { type: "array" });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" });
    const teksAwal = rows.slice(0, 12).map((r) => r.join(" ")).join(" ");
    if (adalahRka(teksAwal)) throw new Error(PESAN_RKA);
    if (!/RINCIAN BELANJA/i.test(teksAwal)) throw new Error("Bukan Excel DPA Rincian Belanja SKPD.");
    const H = { namaFile, perubahan: /PERUBAHAN|DPPA/i.test(teksAwal), subKode: "", subNama: "", item: [], rekening: [], lain: 0, peringatan: [], tanggal: "", nomor: nomorDpa(teksAwal) };
    const uangX = (v) => (typeof v === "number" ? v : App.angka(String(v || "").replace(/^Rp\s*/i, "").trim()));
    const BL = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
    // kolom dari baris judul (Koefisien / Satuan / Harga); DPA Perubahan punya dua set → pakai yang terakhir ("Setelah")
    let cKoef = -1, cSat = -1, cHarga = -1, cUraian = 3;
    for (const r of rows) {
      const idx = (re) => r.map((c, i) => (re.test(String(c).trim()) ? i : -1)).filter((i) => i >= 0);
      const s = idx(/^Satuan$/i), h = idx(/^Harga$/i), k = idx(/^Koefisien/i), u = idx(/^Uraian$/i);
      if (s.length && h.length) { cSat = s[s.length - 1]; cHarga = h[h.length - 1]; if (k.length) cKoef = k[k.length - 1]; if (u.length) cUraian = u[0]; break; }
    }
    if (cSat < 0) throw new Error("Kolom Satuan / Harga tidak ditemukan di " + namaFile + ".");
    let rek = null;
    rows.forEach((r) => {
      const a = String(r[0] || "").trim(), d = String(r[cUraian] || "").replace(/\s+/g, " ").trim();
      const semua = r.join(" ");
      const mSub = semua.match(/Sub Kegiatan\s*:\s*([\d.]+)\s*-\s*(.+)$/i);
      if (mSub && !H.subKode) { H.subKode = mSub[1]; H.subNama = mSub[2].trim(); return; }
      const mAlo = semua.match(/Alokasi Tahun\s*:\s*Rp\s*([\d.,]+)/i);   // bukan "Alokasi Tahun -1 / + 1"
      if (mAlo && H.alokasi == null) H.alokasi = App.angka(mAlo[1]);
      const mTgl = semua.match(/tanggal\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i);
      if (mTgl && !H.tanggal) { const b = BL.indexOf(mTgl[2].slice(0, 3).toLowerCase()); if (b >= 0) H.tanggal = `${mTgl[3]}-${String(b + 1).padStart(2, "0")}-${mTgl[1].padStart(2, "0")}`; }
      if (/^\d+(\.\d+){5}$/.test(a)) {
        const nilai = r.filter((c) => /^Rp/i.test(String(c).trim())).map(uangX);   // murni: [jumlah]; perubahan: [sebelum, setelah, …]
        rek = { kode: a, nama: d, kelompok: kelompokRekening(d, a), jumlah: nilai.length ? (H.perubahan && nilai.length > 1 ? nilai[1] : nilai[nilai.length - 1]) : null, item: [] };
        H.rekening.push(rek); return;
      }
      const mSpek = d.match(/^(.*?)\s*Spesifikasi\s*:\s*(.+)$/i);
      if (!mSpek || !rek) return;
      const nama = mSpek[2].replace(/Unit Utama\s*$/i, "").replace(/\s+/g, " ").trim() || mSpek[1];
      const vTeks = String(cKoef >= 0 ? r[cKoef] : "");
      const vol = typeof r[cKoef] === "number" ? r[cKoef] : App.angka((vTeks.match(/^[\d.,]+/) || [""])[0]);
      const it = { nama, jenis: mSpek[1].trim(), satuan: String(r[cSat] || "").replace(/\s+/g, " ").trim(), harga: uangX(r[cHarga]) || null, volume: vol || null,
        rekening: rek.kode, namaRekening: rek.nama, kelompok: rek.kelompok };
      rek.item.push(it);                                // SEMUA belanja per rekening (untuk rincian DPA & SPJ)
      if (!rek.kelompok) { H.lain++; return; }          // bukan persediaan → tidak ke Master Barang
      H.item.push(it);
    });
    if (!H.item.length && !H.lain) H.peringatan.push("Tidak ada baris “Spesifikasi” barang di " + namaFile + ".");
    App.cekRincianDpa(H).forEach((s) => H.peringatan.push(s));
    return H;
  }

  App.bacaDpaRincian = async (file) => {
    if (/\.xlsx?$/i.test(file.name)) return bacaDpaRincianExcel(await file.arrayBuffer(), file.name);
    const buf = await file.arrayBuffer();
    const j = await jenisPdf(buf);
    if (j === "rka") throw new Error(PESAN_RKA);
    if (j !== "dparinci") throw new Error(j === "dpa" ? "Ini Rekap Belanja DPA — untuk nama barang pakai PDF DPA RINCIAN BELANJA per sub-kegiatan." : "Bukan PDF DPA Rincian Belanja SKPD (atau hasil scan).");
    return bacaDpaRincian(buf, file.name);
  };

  async function bacaDpa(buffer, namaFile) {
    const pdf = await bukaPdf(buffer);
    const H = { namaFile: namaFile, jenis: "DPA", nomor: "", tahun: null, skpd: "", totalSkpd: null, sub: [], peringatan: [] };
    let program = "", kegiatan = "";
    for (let n = 1; n <= pdf.numPages; n++) {
      const items = await itemHalaman(pdf, n);
      const semua = items.map((i) => i.t).join(" ");
      if (n === 1) {
        if (/PERUBAHAN DOKUMEN PELAKSANAAN ANGGARAN/i.test(semua)) H.jenis = "DPA Perubahan";
        const nomor = items.find((i) => /^D?P{1,2}A\/[A-Z]/.test(i.t));
        H.nomor = nomorDpa(semua) || (nomor ? nomor.t : "");
        const mT = semua.match(/TAHUN ANGGARAN\s+(\d{4})/i);
        if (mT) H.tahun = Number(mT[1]);
        const iSkpd = items.find((i) => i.t === "SKPD" && i.x < 40);
        if (iSkpd) H.skpd = items.filter((i) => Math.abs(i.y - iSkpd.y) < 2 && i.x > iSkpd.x + 20 && i.t !== ":").sort((a, b) => a.x - b.x).map((i) => i.t).join(" ").replace(/^:\s*/, "");
      }
      if (!H.tanggal) H.tanggal = tanggalTtdDpa(items);
      const hOps = items.find((i) => /^Belanja Operasi$/i.test(i.t));
      if (!hOps) continue;
      const jumlahX = items.filter((i) => i.t === "Jumlah" && Math.abs(i.y - hOps.y) <= 3).map((i) => i.x + i.w / 2).sort((a, b) => a - b);
      const hSumber = items.find((i) => i.t === "Sumber");
      const kepalaBawah = Math.min(...items.filter((i) => /^(Terduga|Transfer)$/.test(i.t) && i.y <= hOps.y + 2).map((i) => i.y)) - 3;
      const isi = items.filter((i) => i.y < kepalaBawah);
      const xSumber = hSumber ? hSumber.x - 6 : Infinity;
      const lokasi = isi.filter((i) => /^(Kab\.|Semua)/.test(i.t));
      const xLokasi = lokasi.length ? Math.min(...lokasi.map((i) => i.x)) - 2 : Infinity;

      // nilai Rp pada sebuah baris → per kolom "Jumlah" (Sebelum/Setelah, atau satu kolom)
      const nilaiBaris = (y) => {
        const v = jumlahX.map(() => null);
        isi.filter((i) => Math.abs(i.y - y) <= 1.5 && /^Rp[\d.,]+$/.test(i.t)).forEach((i) => {
          const cx = i.x + i.w / 2;
          let k = -1, d = 40;
          jumlahX.forEach((jx, idx) => { if (Math.abs(jx - cx) < d) { d = Math.abs(jx - cx); k = idx; } });
          if (k >= 0) v[k] = rupiah(i.t);
        });
        return v;
      };
      // total SKPD (baris kode SKPD panjang)
      const iSkpdRow = isi.find((i) => /^\d\.\d{2}\.\d\.\d{2}\./.test(i.t) && i.x < 20);
      if (iSkpdRow && !H.totalSkpd) H.totalSkpd = nilaiBaris(iSkpdRow.y);

      // jangkar: baris yang diawali kode urusan satu digit di paling kiri
      // (baris kode asli selalu punya nilai Rp; nomor urut tabel TAPD/tanda tangan tidak)
      const jangkar = isi.filter((i) => /^\d$/.test(i.t) && i.x < 35 && isi.some((k) => Math.abs(k.y - i.y) <= 1.5 && /^Rp/.test(k.t))).map((a) => {
        const bagian = isi.filter((i) => Math.abs(i.y - a.y) <= 1.5 && i.x < xSumber - 20 && /^\d+(\.\d+)?$/.test(i.t)).sort((p, q) => p.x - q.x);
        return { y: a.y, bagian: bagian };
      }).sort((a, b) => b.y - a.y);
      if (!jangkar.length) continue;
      const subX = jangkar.filter((j) => j.bagian.length >= 5).map((j) => j.bagian[4].x + j.bagian[4].w);
      const xNama = subX.length ? Math.max(...subX) + 4 : Math.max(...jangkar.map((j) => j.bagian[j.bagian.length - 1].x)) + 30;

      // Isi satu sel bisa terbungkus beberapa garis dan ditulis RATA TENGAH (vertikal) terhadap baris kodenya.
      // Untuk tiap kolom (nama, sumber dana): ukur jarak garis normal di halaman ini, gabungkan garis yang
      // jaraknya normal menjadi satu sel, lalu berikan sel itu ke baris kode yang ada di dalam/terdekat dengannya.
      const rapikan = (s) => s.replace(/\s+/g, " ").replace(/-\s+(?=[a-z])/g, "-").trim();
      function selKolom(xMin, xMaks) {
        const tulisan = isi.filter((i) => i.x >= xMin && i.x < xMaks && !/^Rp/.test(i.t));
        const ys = [...new Set(tulisan.map((i) => Math.round(i.y * 2) / 2))].sort((a, b) => b - a);
        const celah = ys.slice(1).map((y, k) => Math.round((ys[k] - y) * 2) / 2).filter((g) => g >= 4);
        const hitung = {};
        celah.forEach((g) => (hitung[g] = (hitung[g] || 0) + 1));
        const umum = Object.keys(hitung).map(Number).sort((a, b) => a - b).find((g) => hitung[g] >= 2) || Math.min(...celah, 12);
        const batas = umum * 1.18;
        const sel = [];
        ys.forEach((y) => { const s = sel[sel.length - 1]; if (s && s.bawah - y <= batas) s.bawah = y; else sel.push({ atas: y, bawah: y }); });
        const milik = new Map();     // jangkar -> [sel]
        const sisaAtas = [];         // sel di atas baris kode pertama: lanjutan baris terakhir halaman sebelumnya
        sel.forEach((s) => {
          const tengah = (s.atas + s.bawah) / 2;
          const calon = jangkar.filter((j) => j.y <= s.atas + 2 && j.y >= s.bawah - 2);
          s.teks = rapikan(tulisan.filter((i) => i.y <= s.atas + 0.6 && i.y >= s.bawah - 0.6).sort((a, b) => b.y - a.y || a.x - b.x).map((i) => i.t).join(" "));
          if (!calon.length && s.bawah > jangkar[0].y + 2) { sisaAtas.push(s.teks); return; }
          const pilih = (calon.length ? calon : jangkar).reduce((p, q) => (Math.abs(q.y - tengah) < Math.abs(p.y - tengah) ? q : p));
          if (!calon.length && Math.abs(pilih.y - tengah) > 20) return;   // tulisan di luar tabel (mis. judul tabel berikutnya)
          if (!milik.has(pilih)) milik.set(pilih, []);
          milik.get(pilih).push(s);
        });
        const dari = (j) => (milik.get(j) || []).sort((a, b) => b.atas - a.atas).map((s) => s.teks).join(" ").trim();
        dari.sisaAtas = sisaAtas.join(" ").trim();
        return dari;
      }
      const namaDari = selKolom(xNama, xSumber);
      const sumberDari = selKolom(xSumber, xLokasi);
      // sambungan dari halaman sebelumnya (baris tabel yang terpotong pergantian halaman)
      if (n > 1 && H._terakhir && (namaDari.sisaAtas || sumberDari.sisaAtas)) {
        const t = H._terakhir;
        if (namaDari.sisaAtas) t.nama = rapikan(t.nama + " " + namaDari.sisaAtas);
        if (sumberDari.sisaAtas && t.sumberDana != null) t.sumberDana = rapikan(t.sumberDana + " " + sumberDari.sisaAtas);
        if (t.tingkat === 3) program = t.kode + " " + t.nama;
        if (t.tingkat === 4) kegiatan = t.kode + " " + t.nama;
      }

      jangkar.forEach((j) => {
        const nama = namaDari(j);
        const sumber = sumberDari(j);
        const kode = j.bagian.map((b) => b.t).join(".");
        const tingkat = j.bagian.length;
        const v = nilaiBaris(j.y);
        if (tingkat === 3) program = kode + " " + nama;
        if (tingkat === 4) kegiatan = kode + " " + nama;
        if (tingkat < 5) H._terakhir = { kode: kode, nama: nama, tingkat: tingkat };
        if (tingkat === 3) { H.totalProgram = H.totalProgram || jumlahX.map(() => 0); v.forEach((x, k) => (H.totalProgram[k] += x || 0)); }
        if (tingkat === 5) {
          const s = { kode: kode, nama: nama, program: program, kegiatan: kegiatan, sumberDana: sumber, _hal: n };
          if (jumlahX.length >= 2) { s.paguMurni = v[0]; s.paguPerubahan = v[1]; }
          else s.paguMurni = v[0];
          H.sub.push(s);
          H._terakhir = s;
        }
      });
    }
    delete H._terakhir;
    H.sub.forEach((s) => { if (!s.nama) H.peringatan.push("Nama sub-kegiatan " + s.kode + " (halaman " + s._hal + ") tidak terbaca."); });
    return H;
  }

  /* =====================================================================
     PEMBACA SURAT PESANAN (SP) e-KATALOG INAPROC — PDF berisi teks
     SP biasa: No. SP, tanggal, penyedia, PPK, daftar barang/jasa (harga, jumlah, satuan, PPN), total.
     Adendum : No. SP + No. Adendum (…-AD01), jumlah lama → baru, total lama → baru.
     Kode sub-kegiatan tidak ada di SP, jadi diambil dari NAMA FILE (mis. "SP ATK 5.05.02.2.01.0012 …").
     ===================================================================== */
  const BULAN3 = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
  function tanggalIndo(s) {
    const m = String(s || "").match(/(\d{1,2})\s+([A-Za-z]{3,})\.?\s+(\d{4})/);
    if (!m) return "";
    const b = BULAN3[m[2].slice(0, 3).toLowerCase()];
    return b ? m[3] + "-" + String(b).padStart(2, "0") + "-" + m[1].padStart(2, "0") : "";
  }
  const uangSp = (t) => App.angka(String(t).replace(/Rp/i, "").replace(/\s+/g, ""));
  const KODE_SUB = /\d\.\d{2}\.\d{2}\.\d\.\d{2}\.\d{4}/;

  function paketDariNamaFile(nama) {
    let p = String(nama).replace(/\.pdf$/i, "").replace(/^\s*SP[\s_\-]*/i, "").replace(/ADENDUM\s*/i, "");
    p = p.replace(/\[?\s*\d\.\d{2}\.\d{2}\.\d\.\d{2}\.\d{4}\s*\]?/, " ").replace(/[_\-–]+/g, " ").replace(/\s+/g, " ").trim();
    return p.replace(/^MM\b/i, "Makan Minum");
  }

  async function bacaSp(buffer, namaFile) {
    const pdf = await bukaPdf(buffer);
    const H = { namaFile: namaFile, adendum: false, noSp: "", noAdendum: "", tanggal: "", penyedia: {}, ppk: {}, termin: "", selesai: "",
      item: [], total: null, totalLama: null, kodeSub: (String(namaFile).match(KODE_SUB) || [""])[0], paket: paketDariNamaFile(namaFile), peringatan: [] };
    const semuaItem = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const its0 = await itemHalaman(pdf, n);
      // sebagian SP (mis. adendum makan minum) menulis "Rp" dan angkanya sebagai dua teks terpisah → gabungkan
      const pakai = new Set();
      its0.forEach((i) => {
        if (i.t !== "Rp") return;
        const a = its0.filter((j) => !pakai.has(j) && Math.abs(j.y - i.y) <= 1.5 && j.x > i.x && j.x - i.x <= 30 && /^[\d.,]+$/.test(j.t)).sort((p, q) => p.x - q.x)[0];
        if (a) { i.t = "Rp" + a.t; i.w = a.x + (a.w || 0) - i.x; pakai.add(a); }
      });
      const its = its0.filter((j) => !pakai.has(j));
      its.forEach((i) => (i.hal = n));
      semuaItem.push(its);
    }
    const p1 = semuaItem[0] || [];
    const sebaris = (arr, y, tol) => arr.filter((i) => Math.abs(i.y - y) <= (tol || 2));
    // nilai di kanan label "Label : nilai" (kolom kiri x<300, kolom kanan x>=300)
    function nilaiLabel(arr, re, kanan) {
      const lab = arr.find((i) => re.test(i.t) && (kanan ? i.x >= 290 : i.x < 290));
      if (!lab) return "";
      const batasKanan = kanan ? 9999 : 296;
      return sebaris(arr, lab.y).filter((i) => i.x > lab.x + 60 && i.x < batasKanan && i.t !== ":").sort((a, b) => a.x - b.x).map((i) => i.t).join(" ").replace(/^:\s*/, "").trim();
    }
    const semuaTeks = p1.map((i) => i.t).join(" ");
    H.adendum = /Adendum Surat Pesanan/i.test(semuaTeks);
    H.noSp = nilaiLabel(p1, /^No\. Surat Pesanan$/i, false);
    H.noAdendum = nilaiLabel(p1, /^No\. Adendum Surat Pesanan$/i, false);
    H.tanggal = tanggalIndo(nilaiLabel(p1, /^Tanggal (Surat Pesanan|Pembelian)$/i, false));

    // penyedia (kolom kanan)
    const hPenyedia = p1.find((i) => i.t === "Penyedia" && i.x >= 290);
    if (hPenyedia) {
      H.penyedia.nama = p1.filter((i) => i.x >= 290 && i.y < hPenyedia.y - 3 && i.y > hPenyedia.y - 24 && !/Penanggung Jawab|^:$/.test(i.t) && !/^(UMKK|UMK|UKM|Non[- ]?UMKK|PDN)$/i.test(i.t))
        .sort((a, b) => b.y - a.y || a.x - b.x).map((i) => i.t).join(" ").trim();
    }
    H.penyedia.pj = nilaiLabel(p1, /^Nama Penanggung Jawab$/i, true);
    H.penyedia.jabatan = nilaiLabel(p1, /^Jabatan Penanggung Jawab$/i, true);
    H.penyedia.npwp = nilaiLabel(p1, /^NPWP Penyedia$/i, true);
    const lAlamat = p1.find((i) => /^Alamat Penyedia$/i.test(i.t));
    if (lAlamat) {
      H.penyedia.alamat = p1.filter((i) => i.x >= lAlamat.x + 100 && i.y <= lAlamat.y + 2 && i.y > lAlamat.y - 22 && i.t !== ":")
        .sort((a, b) => b.y - a.y || a.x - b.x).map((i) => i.t).join(" ").replace(/\s+/g, " ").trim();
    }
    H.ppk.nama = nilaiLabel(p1, /^Nama Penanggung Jawab$/i, false);
    H.ppk.jabatan = nilaiLabel(p1, /^Jabatan Penanggung Jawab$/i, false);
    H.termin = nilaiLabel(p1, /^Pembayaran$/i, false);

    semuaItem.forEach((its) => {
      if (!H.selesai) {
        const s = nilaiLabel(its, /^(Tanggal Penyelesaian|Permintaan Tiba)$/i, false);
        if (s) H.selesai = s.replace(/\s+/g, " ");
      }
      if (!H.adendum) {
        // SP biasa: baris harga "RpX" (kanan) + jumlah (paling kanan) → nama di baris-baris bawahnya sampai baris "jumlah satuan (berat)"
        its.filter((i) => /^Rp[\d.,]+$/.test(i.t) && i.x > 430).forEach((h) => {
          const qty = sebaris(its, h.y, 3).find((i) => i.x > 500 && /^[\d.,]+$/.test(i.t));
          if (!qty) return;
          const bawah = its.filter((i) => i.y < h.y - 2 && i.y > h.y - 70 && i.x < 430).sort((a, b) => b.y - a.y || a.x - b.x);
          const nama = [];
          let satuan = "", ppn = "";
          for (const i of bawah) {
            const baris = sebaris(bawah, i.y, 1.5).sort((a, b) => a.x - b.x);
            if (baris[0] !== i) continue;
            // baris "4,00 pcs (4 gr)": angkanya sama dengan jumlah di kanan. Nama barang yang diawali angka ("3 M Post it …") bukan baris jumlah.
            if (nama.length && /^[\d.]+,\d+$/.test(baris[0].t) && App.angka(baris[0].t) === App.angka(qty.t) && baris.length >= 2 && baris[0].x < 45) { satuan = baris[1].t; continue; }
            if (/PPN/i.test(i.t)) { ppn = /bebas|tidak/i.test(i.t) ? "Tanpa PPN" : (i.t.match(/\d+\s*%/) || ["PPN"])[0]; break; }
            if (/^https?:|katalog\.inap/i.test(i.t)) break;
            if (!satuan) nama.push(baris.map((x) => x.t).join(" "));
          }
          if (!nama.length) return;
          H.item.push({ nama: nama.join(" ").replace(/\s+/g, " ").trim(), jumlah: App.angka(qty.t), satuan: satuan, harga: uangSp(h.t), ppn: ppn });
        });
        const lTotal = its.find((i) => /^Estimasi Total Pembayaran$/i.test(i.t));
        if (lTotal && H.total == null) {
          const v = sebaris(its, lTotal.y, 3).find((i) => /^Rp/.test(i.t));
          if (v) H.total = uangSp(v.t);
        }
      } else {
        // Adendum: nama (kiri) + "Rp harga" (tengah) + jumlah lama/baru (kanan) pada satu baris
        const hargaAd = its.filter((i) => /^Rp\s*[\d.,]+$/.test(i.t) && i.x > 250 && i.x < 400);
        hargaAd.forEach((h) => {
          const baris = sebaris(its, h.y, 2);
          const nama = baris.filter((i) => i.x < h.x - 5).sort((a, b) => a.x - b.x).map((i) => i.t).join(" ").trim();
          const angka = baris.filter((i) => i.x > 500 && /^[\d.,]+$/.test(i.t)).sort((a, b) => a.x - b.x);
          if (!nama || !angka.length || /ongkos kirim/i.test(nama)) return;
          const baru = App.angka(angka[angka.length - 1].t), lama = angka.length > 1 ? App.angka(angka[0].t) : baru;
          // satuan dari garis di bawahnya: "395,00 kotak 250,00 kotak"
          const gSat = its.filter((i) => i.y < h.y - 3 && i.y > h.y - 18 && i.x < 200 && !/^[\d.,]+$/.test(i.t) && !/^Rp/.test(i.t) && !/^\(/.test(i.t)).sort((a, b) => b.y - a.y || b.x - a.x)[0];
          // PPN yang berlaku sesudah adendum: "Golongan PPN 12%" / "Gol. Bebas Tidak Kena Pajak" di bawah barang ini (sebelum barang berikutnya)
          const batas = Math.max(h.y - 60, ...hargaAd.filter((j) => j.y < h.y - 3).map((j) => j.y));
          const gPpn = its.filter((i) => i.y < h.y - 3 && i.y > batas && i.x < 200 && /^(Gol\b|Golongan|Bebas)/i.test(i.t)).sort((a, b) => b.y - a.y)[0];
          const ppnAd = !gPpn ? "" : /bebas|tidak/i.test(gPpn.t) ? "Tanpa PPN" : (gPpn.t.match(/\d+\s*%/) || ["PPN"])[0];
          H.item.push({ nama: nama, jumlah: baru, jumlahLama: lama, satuan: gSat && gSat.t.length < 20 ? gSat.t : "", harga: uangSp(h.t), ppn: ppnAd });
        });
        const lTotal = its.find((i) => /^Total Harga$/i.test(i.t));
        if (lTotal && H.total == null) {
          const v = its.filter((i) => /^Rp/.test(i.t) && i.x > 450 && i.y <= lTotal.y + 10 && i.y >= lTotal.y - 16).sort((a, b) => b.y - a.y);
          if (v.length) { if (v.length > 1) H.totalLama = uangSp(v[0].t); H.total = uangSp(v[v.length - 1].t); }   // satu nilai saja = nilai tidak berubah
        }
      }
    });
    if (H.adendum) {
      // nomor urut adendum: "…-AD01" = 1, "…-AD02" = 2 (adendum lama tidak boleh menimpa yang lebih baru)
      H.adNo = Number((String(H.noAdendum).match(/AD\s*0*(\d+)\s*$/i) || [])[1]) || 1;
      // TANGGAL ADENDUM = "Dibuat Pada: 28 Okt 2026, 21:49:51 WIB" di bagian bawah (halaman terakhir).
      // "Tanggal Pembelian" di atas adalah tanggal SP AWAL, bukan tanggal adendum.
      for (let n = semuaItem.length - 1; n >= 0 && !H.tglAdendum; n--) {
        const its = semuaItem[n];
        const lab = its.find((i) => /^Dibuat Pada\s*:?/i.test(i.t));
        if (!lab) continue;
        H.tglAdendum = tanggalIndo(lab.t) || tanggalIndo(sebaris(its, lab.y, 2).filter((i) => i.x > lab.x).sort((a, b) => a.x - b.x).map((i) => i.t).join(" "));
      }
      // "Perubahan Tanggal Penyelesaian Pekerjaan": Tanggal Sebelum (kiri) → Tanggal Terbaru (kanan)
      const nilaiDiBawah = (its, re) => {
        const lab = its.find((i) => re.test(i.t));
        const v = lab && its.filter((i) => Math.abs(i.x - lab.x) <= 12 && i.y < lab.y - 3 && i.y > lab.y - 30 && /\d{4}/.test(i.t)).sort((a, b) => b.y - a.y)[0];
        return v ? v.t.replace(/^[A-Za-z]+,\s*/, "").replace(/\s+/g, " ").trim() : "";
      };
      semuaItem.forEach((its) => {
        if (!H.selesaiBaru) H.selesaiBaru = nilaiDiBawah(its, /^Tanggal Terbaru$/i);
        if (!H.selesaiLama) H.selesaiLama = nilaiDiBawah(its, /^Tanggal Sebelum$/i);
      });
      if (H.selesaiBaru) H.selesai = H.selesaiBaru;
      // adendum tanpa perubahan barang/nilai (mis. hanya jadwal): nilai & rincian kontrak TIDAK diubah
      H.hanyaWaktu = !H.item.length && H.total == null;
      if (!H.tglAdendum) H.peringatan.push("Tanggal adendum (“Dibuat Pada”) tidak terbaca — isi Tanggal adendum di menu Kontrak.");
    }
    // "31 Oktober 2026 - 31 Oktober 2026" → "31 Oktober 2026"
    H.selesai = H.selesai.replace(/\b(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu),\s*/gi, ""); const bagianSelesai = H.selesai.split(/\s+-\s+/);
    if (bagianSelesai.length === 2 && bagianSelesai[0].trim() === bagianSelesai[1].trim()) H.selesai = bagianSelesai[0].trim();
    if (!H.noSp) H.peringatan.push("No. Surat Pesanan tidak terbaca.");
    if (H.total == null && !H.hanyaWaktu) H.peringatan.push("Total pembayaran tidak terbaca.");
    if (!H.kodeSub) H.peringatan.push("Kode sub-kegiatan tidak ada di nama file — pilih sub-kegiatannya nanti di menu Kontrak.");
    if (!H.adendum && H.item.length && H.total != null) {
      const jml = H.item.reduce((s, x) => s + x.jumlah * x.harga, 0);
      H.subtotal = jml;
    }
    return H;
  }

  // Cocokkan isi DPA dengan Sub-Kegiatan yang sudah ada (kode, atau nama bila belum berkode)
  async function rencanakanDpa(H) {
    const tahun = H.tahun || App.K.tahun;
    const lama = (await App.db.semua("kegiatan").catch(() => [])).filter((k) => k.tahun == null || k.tahun == tahun);
    const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const baris = H.sub.map((s) => {
      const cocokKode = lama.find((k) => k.kode && String(k.kode).trim() === s.kode);
      const cocokNama = !cocokKode && lama.find((k) => !k.kode && norm(k.nama) === norm(s.nama));
      return Object.assign({}, s, { _lama: cocokKode || cocokNama || null, _status: cocokKode ? "Diperbarui" : cocokNama ? "Diperbarui (cocok nama)" : "Baru" });
    });
    // Impor ulang = GANTI, DPA adalah acuan: SEMUA sub-kegiatan tahun ini yang tidak ada di dokumen dihapus
    // (juga yang dibuat manual / dari katalog / dari DPA Rincian), kecuali yang sudah dipakai di
    // Barang Masuk / Keluar / Kontrak (dipertahankan supaya data itu tidak rusak; diberi peringatan).
    const tetap = new Set(baris.map((b) => (b._lama ? b._lama.id : "dpa_" + idAman(b.kode) + "_" + tahun)));
    const dipakai = new Set([].concat(await App.db.semua("masuk").catch(() => []), await App.db.semua("keluar").catch(() => []), await App.db.semua("kontrak").catch(() => [])).map((r) => r.kegiatan).filter(Boolean));
    const calon = lama.filter((k) => k.tahun == tahun && !tetap.has(k.id));
    return { baris: baris, tahun: tahun, hapus: calon.filter((k) => !dipakai.has(k.id)), tertahan: calon.filter((k) => dipakai.has(k.id)) };
  }
  // Simpan ke Sub-Kegiatan: pagu murni (DPA / kolom "Sebelum"), pagu perubahan (kolom "Setelah"); nama singkat dipertahankan
  async function terapkanDpa(H, rencana) {
    const P = H.jenis === "DPA Perubahan";
    const p = App.pengguna || {};
    const oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : "");
    const kini = new Date().toISOString();
    const data = rencana.baris.map((b) => {
      const lama = b._lama || {};
      const d = Object.assign({}, lama, {
        id: lama.id || "dpa_" + idAman(b.kode) + "_" + rencana.tahun,
        tahun: rencana.tahun, kode: b.kode, nama: b.nama, kegiatan: b.kegiatan, program: b.program,
        bidang: lama.bidang || App.bidangDariKode(b.kode),
        paguMurni: b.paguMurni,
        _sumber: H.jenis + ": " + H.namaFile + (H.nomor ? " (" + H.nomor + ")" : ""),
        _impor: kini, _oleh: oleh, _waktu: kini,
        _dibuatOleh: lama._dibuatOleh || oleh, _dibuatWaktu: lama._dibuatWaktu || kini,
      });
      if (b.sumberDana) d.sumberDana = b.sumberDana;
      if (P) d.paguPerubahan = b.paguPerubahan;
      return d;
    });
    await App.db.simpanBanyak("kegiatan", data);
    if (rencana.hapus && rencana.hapus.length) await App.db.hapusBanyak("kegiatan", rencana.hapus.map((k) => k.id));
    App.db.lupakan("kegiatan");
    // ringkasan dokumen (untuk pencocokan di menu Sub-Kegiatan: jumlah sub-kegiatan & total pagu harus sama dengan dokumen)
    const jumlah = (f) => H.sub.reduce((t, s) => t + (s[f] || 0), 0);
    await App.db.simpan("pengaturan", { id: "dpa_" + rencana.tahun + "_" + (P ? "perubahan" : "murni"), jenis: H.jenis, tahun: rencana.tahun, namaFile: H.namaFile, nomor: H.nomor || "", tanggal: H.tanggal || "",
      jumlahSub: H.sub.length, kode: H.sub.map((s) => s.kode),
      pagu: Object.fromEntries(H.sub.map((s) => [s.kode, (P ? s.paguPerubahan : s.paguMurni) || 0])),   // pagu per sub-kegiatan menurut Rekap (acuan kelengkapan rincian)
      totalMurni: jumlah("paguMurni"), totalPerubahan: P ? jumlah("paguPerubahan") : null,
      totalDokumen: (H.totalProgram || []).slice(), _oleh: oleh, _waktu: kini }).catch(() => {});
    App.db.lupakan("pengaturan");
    return data;
  }

  App.imporBMD = { bacaFile: bacaFile, bacaPdf: bacaPdf, bacaDpa: bacaDpa, jenisPdf: jenisPdf, rencanakanDpa: rencanakanDpa, terapkanDpa: terapkanDpa, bacaSp: bacaSp };

  /* ---------- Impor Surat Pesanan → menu Kontrak (bisa banyak file sekaligus) ----------
     Satu SP = satu Kontrak, kuncinya No. Surat Pesanan (impor ulang = diganti, tidak dobel).
     SP Adendum memperbarui kontrak yang sama (nilai baru; nilai awal dicatat).
     Penyedia dibuat/dicocokkan (NPWP atau nama) di menu Penyedia. */
  // baca satu PDF SP → { noSp, tanggal, item[], total, … } (dipakai jendela Rincian Kontrak: "Isi dari PDF SP")
  App.bacaSpPdf = async (file) => {
    const buf = await file.arrayBuffer();
    if ((await jenisPdf(buf)) !== "sp") throw new Error("Bukan PDF Surat Pesanan e-Katalog (atau hasil scan).");
    return bacaSp(buf, file.name);
  };

  // opsi.kegiatan = id sub-kegiatan tujuan (upload dari halaman satu sub-kegiatan: semua SP masuk ke sana)
  // opsi.ingat    = { namaFile: { keg, paket } } pilihan yang sudah diubah, dipertahankan saat menambah file
  App.imporSp = async (files, opsi) => {
    opsi = opsi || {};
    const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const digit = (s) => String(s || "").replace(/\D/g, "");
    App.toast("Membaca " + files.length + " file…", 30000);
    const hasil = [];
    for (const f of files) {
      try {
        const buf = await f.arrayBuffer();
        if ((await jenisPdf(buf)) !== "sp") { hasil.push({ namaFile: f.name, gagal: "Bukan PDF Surat Pesanan e-Katalog (atau hasil scan)." }); continue; }
        hasil.push(await bacaSp(buf, f.name));
      } catch (e) { hasil.push({ namaFile: f.name, gagal: e.message }); }
    }
    App.toast("Memeriksa…", 2000);
    // jumlah barang + PPN harus sama dengan total di PDF; bila tidak, ada yang tidak terbaca → beri peringatan sebelum disimpan
    await App.muatSkrip("inti/persediaan.js");
    hasil.forEach((H) => { if (H.gagal || H.hanyaWaktu) return; const k = App.Persediaan.cekSp({ rincian: H.item, nilai: H.total }); if (!k.cocok) H.peringatan.push("Barang yang terbaca + PPN = Rp " + App.rp(k.hitung) + ", selisih Rp " + App.rp(Math.abs(k.selisih)) + " dari total di PDF. Cek rinciannya."); });
    const kontrakLama = await App.db.semuaLengkap("kontrak").catch(() => []);
    const kegiatan = await App.db.semuaLengkap("kegiatan").catch(() => []);
    const penyedia = await App.db.semua("penyedia").catch(() => []);
    const pejabat = await App.db.semua("penandatangan").catch(() => []);
    // SP dasar diproses sebelum adendum; adendum berurutan AD01, AD02, … (lalu tanggal "Dibuat Pada")
    const ok = hasil.filter((h) => !h.gagal).sort((a, b) => a.adendum - b.adendum || (a.adNo || 0) - (b.adNo || 0) || String(a.tglAdendum || "").localeCompare(String(b.tglAdendum || "")));
    const adNoDari = (no) => (no ? Number((String(no).match(/AD\s*0*(\d+)\s*$/i) || [])[1]) || 1 : 0);
    const baris = ok.map((H) => {
      const id = H.noSp ? "sp_" + idAman(H.noSp) : "spf_" + idAman(H.namaFile);   // No. SP berbeda = kontrak berbeda (tambahan / baru)
      const tahun = Number(String(H.tanggal).slice(0, 4)) || App.K.tahun;
      const lama = kontrakLama.find((k) => k.id === id || (k.noSp && k.noSp === H.noSp));
      // sub-kegiatan: tujuan upload > KODE DI NAMA FILE > yang sudah tersimpan sebelumnya (tidak ditebak otomatis)
      const kegTujuan = opsi.kegiatan ? kegiatan.find((k) => k.id === opsi.kegiatan) : null;
      const kegKode = H.kodeSub ? kegiatan.find((k) => k.kode === H.kodeSub && k.tahun == tahun) : null;
      const kegLama = lama && lama.kegiatan ? kegiatan.find((k) => k.id === lama.kegiatan) : null;
      const keg = kegTujuan || kegKode || kegLama || null;
      if (keg) H.peringatan = H.peringatan.filter((t) => !/^Kode sub-kegiatan tidak ada/.test(t)); const bedaKode = !!(kegTujuan && H.kodeSub && kegTujuan.kode !== H.kodeSub);
      const pny = H.penyedia.nama ? penyedia.find((p) => (H.penyedia.npwp && digit(p.npwp) && digit(p.npwp) === digit(H.penyedia.npwp)) || norm(p.nama) === norm(H.penyedia.nama)) : null;
      const ppk = H.ppk.nama ? pejabat.find((p) => norm(p.nama).startsWith(norm(H.ppk.nama))) : null;
      const adaDiBatch = H.adendum && ok.some((x) => !x.adendum && x.noSp === H.noSp);
      const lebihLama = H.adendum && lama && adNoDari(lama.noAdendum) > H.adNo;   // sudah tersimpan adendum yang lebih baru
      return { H, id, tahun, lama, keg, bedaKode, pny, ppk, lebihLama,
        status: lebihLama ? `⚠ Adendum ini (AD${String(H.adNo).padStart(2, "0")}) lebih lama dari yang tersimpan (${lama.noAdendum.split("-").pop()}) — tidak menimpa`
          : H.adendum ? (lama || adaDiBatch ? "Adendum → perbarui" + (H.hanyaWaktu ? " (hanya jadwal: nilai & barang tetap)" : "") : "Adendum (SP dasar belum ada)") : lama ? "Diperbarui" : "Baru" };
    });

    // SP yang sama terpilih dua kali (file berbeda nama) → tetap disimpan satu saja; beri tanda
    baris.forEach((b, i) => {
      if (baris.slice(0, i).some((x) => x.H.noSp === b.H.noSp && !!x.H.adendum === !!b.H.adendum && (x.H.noAdendum || "") === (b.H.noAdendum || "")))
        b.status = "⚠ Dobel — SP ini sama dengan file lain di daftar (tersimpan satu saja)";
    });
    const dlg = document.createElement("dialog");
    dlg.style.width = "min(1100px, calc(100vw - 24px))";
    const T = App.K.tahun;
    const tujuan = opsi.kegiatan ? kegiatan.find((k) => k.id === opsi.kegiatan) : null;
    const ingat = opsi.ingat || {};
    // pilihan sub-kegiatan per baris (sesuai TA SP-nya, hanya bidang akun ini)
    const urutKeg = kegiatan.filter((k) => App.kegBoleh(k)).sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }));
    const pilihKeg = (b, i) => {
      const sel = (ingat[b.H.namaFile] || {}).keg != null ? ingat[b.H.namaFile].keg : b.keg ? b.keg.id : "";
      const daftar = urutKeg.filter((k) => k.tahun == null || k.tahun == b.tahun);
      return `<select data-keg="${i}" style="width:100%;min-width:220px;max-width:340px"><option value="">— pilih sub-kegiatan —</option>` +
        daftar.map((k) => `<option value="${App.esc(k.id)}"${k.id === sel ? " selected" : ""}>${App.esc(((k.kode ? k.kode + " " : "") + k.nama).trim())}</option>`).join("") + "</select>" +
        (b.bedaKode ? `<div style="color:var(--bahaya)">Kode di nama file: ${App.esc(b.H.kodeSub)} (berbeda)</div>` :
          !b.keg && b.H.kodeSub ? `<div style="color:var(--bahaya)">${App.esc(b.H.kodeSub)} belum ada di Sub-Kegiatan TA ${b.tahun}</div>` :
          !b.keg ? '<div style="color:var(--bahaya)">⚠ Tidak ada kode sub-kegiatan di nama file. Sebaiknya ganti nama file dengan kodenya (mis. <i>SP ATK 5.01.01.2.06.0004 Logistik.pdf</i>) lalu unggah ulang, atau pilih di atas.</div>' : "");
    };
    dlg.innerHTML = `<div class="dialog-kepala">⤒ Impor Surat Pesanan e-Katalog → Kontrak${tujuan ? `<div class="kecil">Untuk sub-kegiatan: <b>${App.esc(((tujuan.kode || "") + " " + tujuan.nama).trim())}</b></div>` : ""}</div>
      <div class="dialog-isi" style="max-height:70vh">
        ${hasil.filter((h) => h.gagal).map((h) => `<div class="pita">❌ ${App.esc(h.namaFile)}: ${App.esc(h.gagal)}</div>`).join("")}
        ${baris.length ? `<p class="kecil">Periksa lalu klik <b>Impor</b>. Nama paket dan sub-kegiatan boleh diubah per baris. Impor ulang SP yang sama <b>mengganti</b> data lama (tidak dobel).
          ${tujuan ? "Semua SP dimasukkan ke sub-kegiatan di atas." : "Sub-kegiatan diambil dari <b>kode sub-kegiatan di nama file</b> (mis. SP ATK 5.01.01.2.06.0004 Logistik.pdf) — tidak ditebak otomatis."} Satu file = satu Surat Pesanan; boleh pilih banyak file sekaligus, atau tambah dengan <b>＋ Tambah file PDF</b>.</p>
        <div class="tabel-bungkus"><table><thead><tr><th>No. SP / Tanggal</th><th>Nama paket</th><th>Sub-kegiatan</th><th>Penyedia</th><th class="angka">Item</th><th class="angka">Nilai (Rp)</th><th>Status</th><th></th></tr></thead><tbody>
        ${baris.map((b, i) => `<tr data-baris="${i}">
          <td class="kecil"><b>${App.esc(b.H.noSp)}</b><br>SP ${App.esc(b.H.tanggal)}${b.tahun != T ? ` <span style="color:var(--bahaya)">(TA ${b.tahun})</span>` : ""}${b.H.adendum ? "<br>Adendum: " + App.esc(b.H.noAdendum) + "<br>dibuat <b>" + App.esc(b.H.tglAdendum || "?") + "</b>" + (b.H.selesaiBaru ? "<br>selesai " + App.esc((b.H.selesaiLama ? b.H.selesaiLama + " → " : "") + b.H.selesaiBaru) : "") : ""}</td>
          <td><input data-paket="${i}" value="${App.esc((ingat[b.H.namaFile] || {}).paket || (b.lama && b.lama.paket) || b.H.paket || (b.H.item[0] || {}).nama || "")}" style="width:100%;min-width:200px"><div class="kecil">📄 ${App.esc(b.H.namaFile)}</div></td>
          <td class="kecil">${pilihKeg(b, i)}</td>
          <td class="kecil">${b.H.penyedia.nama ? App.esc(b.H.penyedia.nama) + "<br>" + (b.pny ? "✅ sudah ada" : "➕ ditambahkan ke Penyedia") : b.lama ? "(tetap)" : "-"}</td>
          <td class="angka">${b.H.item.length}</td>
          <td class="angka">${b.H.hanyaWaktu ? `<span class="kecil">tetap${b.lama && b.lama.nilai ? "<br>" + App.rp(b.lama.nilai) : ""}</span>` : (b.H.adendum && b.H.totalLama != null ? `<s class="kecil">${App.rp(b.H.totalLama)}</s><br>` : "") + `<b>${App.rp(b.H.total)}</b>`}</td>
          <td class="kecil">${App.esc(b.status)}${b.H.peringatan.length ? '<br><span style="color:var(--bahaya)">' + b.H.peringatan.map(App.esc).join("<br>") + "</span>" : ""}</td>
          <td><button class="tombol kecil-btn" type="button" data-buang="${i}" title="Jangan ikut diimpor">✕ Hapus</button></td></tr>`).join("")}
        </tbody></table></div>` : ""}
      </div>
      <div class="dialog-kaki"><button class="tombol" type="button" data-tambah-file>＋ Tambah file PDF</button><input type="file" accept=".pdf" multiple hidden data-file-tambah>
        <span style="flex:1"></span><button class="tombol" type="button" data-batal>Tutup</button>${baris.length ? `<button class="tombol utama" type="button" data-ok>⤒ Impor ${baris.length} SP</button>` : ""}</div>`;
    document.body.appendChild(dlg);
    let lanjut = false;   // tersimpan / diganti jendela baru → pemanggil diberi tahu lewat opsi.sesudah, bukan opsi.tutup
    dlg.addEventListener("close", () => { dlg.remove(); if (!lanjut && opsi.tutup) opsi.tutup(); });
    dlg.querySelector("[data-batal]").onclick = () => dlg.close();
    // ✕ Hapus = baris tidak ikut diimpor (klik lagi untuk membatalkan); ＋ Tambah file = baca ulang bersama file baru
    const dibuang = new Set();
    const tOk = dlg.querySelector("[data-ok]");
    const segarTombol = () => { if (!tOk) return; const n = baris.length - dibuang.size; tOk.textContent = "⤒ Impor " + n + " SP"; tOk.disabled = !n; };
    dlg.querySelectorAll("[data-buang]").forEach((t) => (t.onclick = () => {
      const i = Number(t.dataset.buang), tr = t.closest("tr");
      if (dibuang.has(i)) dibuang.delete(i); else dibuang.add(i);
      const buang = dibuang.has(i);
      tr.classList.toggle("dibuang", buang);
      t.textContent = buang ? "↺ Batal" : "✕ Hapus";
      tr.querySelectorAll("input, select").forEach((x) => (x.disabled = buang));
      segarTombol();
    }));
    const fTambah = dlg.querySelector("[data-file-tambah]");
    dlg.querySelector("[data-tambah-file]").onclick = () => fTambah.click();
    fTambah.onchange = () => {
      const baru = [...fTambah.files];
      if (!baru.length) return;
      const namaBuang = new Set([...dibuang].map((i) => baris[i].H.namaFile));
      const tetap = files.filter((f) => !namaBuang.has(f.name) && !baru.some((x) => x.name === f.name));
      // pertahankan sub-kegiatan & nama paket yang sudah diubah
      const ingatBaru = Object.assign({}, ingat);
      baris.forEach((b, i) => { ingatBaru[b.H.namaFile] = { keg: dlg.querySelector('[data-keg="' + i + '"]').value, paket: dlg.querySelector('[data-paket="' + i + '"]').value }; });
      lanjut = true;
      dlg.close();
      App.imporSp(tetap.concat(baru), Object.assign({}, opsi, { ingat: ingatBaru }));
    };
    if (tOk) tOk.onclick = async () => {
      tOk.disabled = true;
      const pakai = baris.filter((b, i) => !dibuang.has(i));   // baris yang di-✕ tidak diimpor
      try {
        const p = App.pengguna || {};
        const oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : "");
        const kini = new Date().toISOString();
        // 1) penyedia baru
        const penyediaBaru = {};
        pakai.forEach((b) => {
          if (b.pny || !b.H.penyedia.nama) return;
          const kunci = digit(b.H.penyedia.npwp) || norm(b.H.penyedia.nama);
          if (!penyediaBaru[kunci]) penyediaBaru[kunci] = { id: "pny_" + kunci, nama: b.H.penyedia.nama, direktur: b.H.penyedia.pj, jabatan: b.H.penyedia.jabatan,
            npwp: b.H.penyedia.npwp, alamat: b.H.penyedia.alamat, _sumber: "SP e-Katalog " + b.H.noSp, _oleh: oleh, _waktu: kini, _dibuatOleh: oleh, _dibuatWaktu: kini };
          b.pny = penyediaBaru[kunci];
        });
        if (Object.keys(penyediaBaru).length && App.bolehTulis("spj-penyedia")) { await App.db.simpanBanyak("penyedia", Object.values(penyediaBaru)); App.db.lupakan("penyedia"); }
        // 2) kontrak (adendum diproses setelah SP dasarnya)
        const jadi = {};
        // rincian adendum + riwayat volume per barang: [{t: "" (SP awal) | tanggal adendum, v}] → laporan tiap bulan memakai volume yang berlaku
        const satuanBenar = (s) => (/^\(/.test(s || "") ? "" : s || "");   // versi lama kadang menyimpan berat "(500,00 gr)" sebagai satuan
        const rincianRiwayat = (lamaR, baru, tgl, tglLama) => baru.map((x) => {
          const o = (lamaR || []).find((y) => norm(y.nama) === norm(x.nama));
          // PPN / satuan yang tidak terbaca di PDF adendum → ambil dari SP awal
          if (o) x = Object.assign({}, x, { ppn: x.ppn || o.ppn || "", satuan: satuanBenar(x.satuan) || satuanBenar(o.satuan) });
          if (!tgl) return Object.assign({}, x);
          let riw = ((o && o.riwayat) || []).filter((r) => r.t !== tgl && (!tglLama || r.t !== tglLama));   // tglLama: tanggal adendum ini yang dulu salah terbaca
          if (!riw.length) riw = [{ t: "", v: x.jumlahLama != null ? x.jumlahLama : x.jumlah }];
          riw.push({ t: tgl, v: x.jumlah });
          riw.sort((p, q) => String(p.t).localeCompare(String(q.t)));
          return Object.assign({}, x, { riwayat: riw });
        });
        pakai.forEach((b) => {
          const H = b.H, i = baris.indexOf(b);
          const lama = jadi[b.id] || b.lama || null;
          if (H.adendum && lama && adNoDari(lama.noAdendum) > H.adNo) return;   // adendum lama tidak menimpa adendum yang lebih baru
          const d = Object.assign({}, lama || {}, {
            id: b.id, tahun: b.tahun,
            paket: (H.adendum && lama && lama.paket) || dlg.querySelector('[data-paket="' + i + '"]').value.trim() || H.paket,   // adendum tidak mengganti nama paket
            kegiatan: dlg.querySelector('[data-keg="' + i + '"]').value || "",
            noSp: H.noSp, metode: "e-Katalog",
            _sumber: (H.adendum ? "Adendum SP " : "SP ") + H.namaFile, _impor: kini, _oleh: oleh, _waktu: kini,
            _dibuatOleh: (lama && lama._dibuatOleh) || oleh, _dibuatWaktu: (lama && lama._dibuatWaktu) || kini,
          });
          if (!H.adendum) {
            Object.assign(d, {
              penyedia: b.pny ? b.pny.id : (lama && lama.penyedia) || "",
              ppk: b.ppk ? b.ppk.id : (lama && lama.ppk) || "",
              pptk: (lama && lama.pptk) || ((App.pptkDari(dlg.querySelector('[data-keg="' + i + '"]').value, { penandatangan: pejabat, kegiatan, kontrak: kontrakLama }) || {}).id || ""),
              tglSp: H.tanggal, waktu: lama && lama.waktu && (lama.riwayatAdendum || []).some((r) => r.selesai) ? lama.waktu : H.selesai ? "s.d. " + H.selesai : (lama && lama.waktu) || "",
              termin: H.termin || (lama && lama.termin) || "Tahap I",
              status: (lama && lama.status) || "Draf",
            });
            if (lama && lama.noAdendum) {          // adendum sudah ada (di-upload lebih dulu): nilai & rincian adendum dipertahankan, yang kosong diisi dari SP awal
              d.nilaiAwal = H.total;
              const jmlR = (r) => (r || []).reduce((s, x) => s + (Number(x.jumlah) || 0) * (Number(x.harga) || 0), 0);
              const adaR = (lama.rincian || []).length;
              if (!adaR) d.rincian = H.item;   // adendum hanya jadwal → barang dari SP awal
              else d.rincian = lama.rincian.map((x) => { const o = H.item.find((y) => norm(y.nama) === norm(x.nama)); return o ? Object.assign({}, x, { ppn: x.ppn || o.ppn || "", satuan: satuanBenar(x.satuan) || satuanBenar(o.satuan) }) : x; });
              if (!Number(lama.nilai) && H.total != null) {
                // adendum hanya jadwal: nilai = SP awal; adendum ubah jumlah: nilai = rincian adendum × (total SP awal / harga barang SP awal) (PPN ikut)
                const dasar = jmlR(H.item), r = dasar ? H.total / dasar : 1;
                d.nilai = adaR ? Math.round(jmlR(lama.rincian) * r) : H.total;
              }
              if (!Number(lama.nilaiBayar) && /^1\s*termin/i.test(H.termin)) d.nilaiBayar = d.nilai || H.total;
            } else { d.nilai = H.total; d.rincian = H.item; if (/^1\s*termin/i.test(H.termin)) d.nilaiBayar = H.total; }
          } else {
            d.noAdendum = H.noAdendum;
            // tanggal adendum = "Dibuat Pada" (bukan Tanggal Pembelian = tanggal SP awal); laporan sebelum tanggal ini memakai volume sebelum adendum
            if (H.tglAdendum) d.tglAdendum = H.tglAdendum;
            else if (!(lama && lama.tglAdendum && lama.noAdendum === H.noAdendum)) delete d.tglAdendum;
            if (H.selesai) d.waktu = "s.d. " + H.selesai;   // Tanggal Penyelesaian terbaru
            if (!H.hanyaWaktu && H.item.length) {
              // nilai SEBELUM adendum pertama = SP awal: dari PDF adendum, selain itu dari SP awal yang tersimpan
              d.nilaiAwal = (H.adNo === 1 && H.totalLama) || (lama && (lama.nilaiAwal || (!lama.noAdendum && Number(lama.nilai)))) || H.totalLama || H.total;
              if (H.total != null) d.nilai = H.total;
              else if (lama && Number(lama.nilai) && (lama.rincian || []).length) {   // "Total Harga" tidak terbaca: hitung dari jumlah baru × harga (rasio PPN dari kontrak lama)
                const jmlR = (r) => r.reduce((s, x) => s + (Number(x.jumlah) || 0) * (Number(x.harga) || 0), 0), dasar = jmlR(lama.rincian);
                if (dasar) d.nilai = Math.round(jmlR(H.item) * Number(lama.nilai) / dasar);
              }
              const adLama = ((lama && lama.riwayatAdendum) || []).find((r) => r.no === H.noAdendum) || (lama && lama.noAdendum === H.noAdendum ? { tgl: lama.tglAdendum } : {});
              const dipakaiLain = ((lama && lama.riwayatAdendum) || []).some((r) => r.no !== H.noAdendum && r.tgl === adLama.tgl);
              d.rincian = rincianRiwayat(lama && lama.rincian, H.item, d.tglAdendum || "", dipakaiLain ? "" : adLama.tgl);
              if (lama && lama.nilaiBayar === lama.nilai && H.total != null) d.nilaiBayar = H.total;
            }   // adendum hanya jadwal: nilai & rincian kontrak TIDAK diubah
            d.riwayatAdendum = ((lama && lama.riwayatAdendum) || []).filter((r) => r.no !== H.noAdendum)
              .concat([{ no: H.noAdendum, tgl: d.tglAdendum || "", nilai: H.hanyaWaktu ? null : H.total, selesai: H.selesai || "", hanyaWaktu: !!H.hanyaWaktu }])
              .sort((p, q) => adNoDari(p.no) - adNoDari(q.no));
            if (!lama || !lama.tglSp) d.tglSp = H.tanggal;
            if (!lama) d.status = "Draf";
          }
          jadi[b.id] = d;
        });
        await App.db.simpanBanyak("kontrak", Object.values(jadi));
        App.db.lupakan("kontrak");
        lanjut = !!opsi.sesudah;
        dlg.close();
        const lain = Object.values(jadi).filter((d) => d.tahun != T).length;
        App.toast("✅ " + Object.keys(jadi).length + " kontrak diimpor" + (Object.keys(penyediaBaru).length ? ", " + Object.keys(penyediaBaru).length + " penyedia baru" : "") +
          (lain ? ". " + lain + " SP bertanggal tahun lain — buka TA-nya untuk melihat." : "."), 7000);
        if (!opsi.sesudah) App.segarkan();
        // lanjutan dari pemanggil, mis. Master Barang: ambil barang dari kontrak yang baru diimpor
        if (opsi.sesudah) setTimeout(() => opsi.sesudah(Object.values(jadi)), 400);
      } catch (e) {
        console.error(e);
        tOk.disabled = false;
        App.toast(/permission|insufficient/i.test(e.message || "") ? "Akun Anda tidak punya izin mengubah Kontrak/Penyedia." : "Impor gagal: " + e.message, 8000);
      }
    };
    dlg.showModal();
  };   // juga dipakai untuk pengujian

  /* =====================================================================
     SPJ FUNGSIONAL & LRA (SIPD) — Excel atau PDF → koleksi "realisasi" (dipakai menu Cek Kesesuaian SPJ)
     Baris diseragamkan seperti Excel: [kode, uraian, nilai kolom 3 …]; Fungsional: idx 2 anggaran, 4/7/10 bulan ini
     (LS Gaji, LS Barang & Jasa, UP/GU/TU), 12 jumlah s.d.; LRA: idx 2 alokasi, 3 realisasi.
     ===================================================================== */
  const rekKelompok = () => { const m = {}; Object.entries(App.K.rekeningKelompok || {}).forEach(([kel, kode]) => { if (kode) m[kode] = kel; }); return m; };
  const uangR = (v) => (typeof v === "number" ? v : App.angka(String(v || "").replace(/^Rp\s*/i, "").trim()));
  const RE_RP = /^Rp\s*-?[\d.,]/;   // nilai rupiah ("RPJMD …" bukan nilai)
  async function barisRealisasi(file) {
    const buf = await file.arrayBuffer();
    if (/\.xlsx?$/i.test(file.name)) {
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
      const wb = XLSX.read(buf, { type: "array" });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" });
      return { teks: rows.slice(0, 12).map((r) => r.join(" ")).join(" "), rows };
    }
    const pdf = await bukaPdf(buf);
    const rows = [];
    let teks = "";
    for (let n = 1; n <= pdf.numPages; n++) {
      const its = await itemHalaman(pdf, n);
      if (n === 1) teks = its.slice().sort((a, b) => b.y - a.y || a.x - b.x).map((i) => i.t).join(" ");
      const grup = [];
      its.forEach((i) => { let g = grup.find((x) => Math.abs(x.y - i.y) <= 2); if (!g) grup.push((g = { y: i.y, it: [] })); g.it.push(i); });
      const baris = [];
      grup.sort((a, b) => b.y - a.y).forEach((g) => {
        g.it.sort((a, b) => a.x - b.x);
        const kode = g.it.find((i) => i.x < 30 && /^\d+(\.\d+)*$/.test(i.t));
        if (kode) baris.push({ y: g.y, kode: kode.t, rp: g.it.filter((i) => RE_RP.test(i.t)).map((i) => i.t), nama: [] });
      });
      // uraian: tulisan di antara kolom kode dan kolom Rp pertama; bisa terbungkus di atas/bawah baris kode
      // (rata tengah vertikal, sampai 4 garis) → diberikan ke baris kode terdekat (≤ 16 pt)
      const xRp = Math.min(...its.filter((i) => RE_RP.test(i.t)).map((i) => i.x)) - 3;
      // judul tabel (berulang tiap halaman) tidak ikut: semua tulisan mulai baris judul ke atas dibuang
      const yJudul = Math.min(...its.filter((i) => /^(Kode Akun|Kode Rekening|Uraian|Nama Akun)$/i.test(i.t)).map((i) => i.y));
      const yNomor = its.filter((i) => i.t === "1" && i.x < 40 && i.y < yJudul && i.y > yJudul - 30).map((i) => i.y)[0];
      const yAtas = (yNomor != null ? yNomor : yJudul) - 2;
      const tulisan = its.filter((i) => i.x >= 40 && i.x < xRp && i.y < yAtas && !RE_RP.test(i.t) && !/^[\d.,]+%$/.test(i.t) && !/^\d+$/.test(i.t));
      // tulisan di atas sel baris kode pertama yang TIDAK bersambung dengan sel itu (jarak garis > 11 pt)
      // = sambungan uraian baris terakhir halaman sebelumnya (sel terpotong pergantian halaman)
      const pertama = baris[0];
      let batasAtas = Infinity;
      if (pertama) {
        const ys = [...new Set(tulisan.map((i) => Math.round(i.y)))].sort((a, b) => a - b);   // naik (bawah → atas)
        let k = ys.findIndex((y) => Math.abs(y - pertama.y) <= 6);
        if (k >= 0) { while (k + 1 < ys.length && ys[k + 1] - ys[k] <= 11) k++; batasAtas = ys[k] + 1; }
      }
      if (baris.length) tulisan.forEach((i) => {
        if (i.y > batasAtas) {
          if (i.y < pertama.y + 30 && rows.length) { const r = rows[rows.length - 1]; r[1] = (/-$/.test(r[1]) ? r[1] + i.t : r[1] + " " + i.t).trim(); }
          return;
        }
        const b = baris.reduce((p, q) => (Math.abs(q.y - i.y) < Math.abs(p.y - i.y) ? q : p));
        if (Math.abs(b.y - i.y) <= 16) b.nama.push(i);
      });
      baris.forEach((b) => {
        // gabung per garis; garis yang berakhir "-" disambung tanpa spasi (kata terpotong: "Perundang-" + "undangan")
        const garis = [];
        b.nama.sort((p, q) => q.y - p.y || p.x - q.x).forEach((i) => { const g = garis[garis.length - 1]; if (g && Math.abs(g.y - i.y) <= 1.5) g.t += " " + i.t; else garis.push({ y: i.y, t: i.t }); });
        const nama = garis.reduce((s, g) => (!s ? g.t : /-$/.test(s) ? s + g.t : s + " " + g.t), "").replace(/\s+/g, " ").trim();
        rows.push([b.kode, nama].concat(b.rp));
      });
    }
    return { teks, rows };
  }
  App.bacaRealisasi = async (file) => {
    const { teks, rows } = await barisRealisasi(file);
    const rekKel = rekKelompok(), T = App.K.tahun, BLN = App.BULAN;
    if (/SPJ\s*FUNGSIONAL|PERTANGGUNGJAWABAN/i.test(teks)) {
      const mB = teks.match(/Bulan\s*:\s*([A-Za-z]+)/i), mT = teks.match(/Tahun Anggaran\s*:\s*(\d{4})/i);
      const bulan = mB ? BLN.findIndex((b) => b.toLowerCase() === mB[1].toLowerCase()) + 1 : 0;
      if (!bulan) throw new Error("Bulan SPJ Fungsional tidak terbaca.");
      const data = {}, subs = {};   // data = rekening persediaan saja (Cek Kesesuaian SPJ); subs = SEMUA belanja per sub-kegiatan (menu Anggaran)
      // baris = SEMUA baris berkode persis seperti laporan (OPD, program, kegiatan, sub-kegiatan, akun), 12 nilai:
      // [anggaran, LS Gaji s.d. lalu/ini/s.d., LS B&J s.d. lalu/ini/s.d., UP/GU/TU s.d. lalu/ini/s.d., jumlah s.d., sisa]
      const baris = [];
      let sub = null, total = null;
      const nilai = (r) => ({ pagu: uangR(r[2]), bulan: uangR(r[4]) + uangR(r[7]) + uangR(r[10]), sd: uangR(r[12]) });
      rows.forEach((r) => {
        const kode = String(r[0] || "").trim(), nama = String(r[1] || "").trim();
        // (bukan baris nomor kolom "1 | 2 | 3 …")
        if (/^\d+(\.\d+)*$/.test(kode) && r.length >= 4 && !/^\d+$/.test(nama)) { const v = []; for (let i = 2; i < 14; i++) v.push(uangR(r[i]) || 0); baris.push({ k: kode, n: nama, v }); }
        if (kode === "5" && !total) { total = nilai(r); return; }                          // total OPD (baris pertama "5 BELANJA DAERAH")
        if (/^\d\.\d{2}\.\d{2}\.\d\.\d{2}\.\d{4}$/.test(kode)) { sub = kode; subs[sub] = Object.assign({ n: nama, rek: {} }, nilai(r)); return; }   // sub-kegiatan
        if (/^\d\.\d{2}\.\d{2}(\.\d\.\d{2})?$/.test(kode)) { sub = null; return; }       // program / kegiatan
        if (!sub) return;
        if (/^\d\.\d\.\d{2}\.\d{2}\.\d{3}\.\d{5}$/.test(kode)) subs[sub].rek[kode] = Object.assign({ n: nama }, nilai(r));   // rekening rinci
        const kel = rekKel[kode];
        if (!kel) return;
        ((data[sub] = data[sub] || {})[kode] = Object.assign({ kel }, nilai(r)));
      });
      return { jenis: "fungsional", tahun: Number(mT && mT[1]) || T, bulan, data, subs, total, baris };
    }
    if (/REALISASI ANGGARAN/i.test(teks)) {
      const mP = teks.match(/Periode:\s*(\d{4})-(\d{2})-\d{2}\s*s\.?\s*d\.?\s*(\d{4})-(\d{2})-\d{2}/i);
      if (!mP) throw new Error("Periode LRA tidak terbaca.");
      const dari = Number(mP[2]), sampai = Number(mP[4]);
      const data = {}, akun = [];   // akun = SEMUA baris akun LRA (menu Anggaran)
      rows.forEach((r) => {
        const kode = String(r[0] || "").trim();
        if (!/^5(\.\d+)*$/.test(kode)) return;
        akun.push({ k: kode, n: String(r[1] || "").trim(), pagu: uangR(r[2]), real: uangR(r[3]) });
        if (rekKel[kode]) data[kode] = { kel: rekKel[kode], pagu: uangR(r[2]), realisasi: uangR(r[3]) };
      });
      return { jenis: dari === sampai ? "lra" : "lrasd", tahun: Number(mP[1]) || T, bulan: sampai, dari, data, akun };
    }
    throw new Error("Bukan SPJ Fungsional / LRA.");
  };
  App.NAMA_REALISASI = { fungsional: "SPJ Fungsional", lra: "LRA bulan", lrasd: "LRA s.d. bulan" };
  // simpan (unggah ulang bulan yang sama = mengganti). bulanPilih = bulan yang dipilih Admin (bila beda dengan isi file)
  App.simpanRealisasi = async (H, namaFile, bulanPilih) => {
    const p = App.pengguna || {}, o = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : "");
    const d = Object.assign({}, H);
    if (bulanPilih && Number(bulanPilih) !== Number(H.bulan)) { d.bulanFile = H.bulan; d.bulan = Number(bulanPilih); }
    await App.db.simpan("realisasi", Object.assign(d, { id: `${d.jenis}_${d.tahun}_${d.bulan}`, namaFile, _oleh: o, _waktu: new Date().toISOString() }));
    App.db.lupakan("realisasi");
    return d;
  };

  /* Pagu Sub-Kegiatan dari PDF Rekap Belanja DPA / DPA Perubahan (satu file, dengan konfirmasi) */
  // siap = { H, R, tanpaTanya } bila sudah dibaca & disetujui di jendela "Periksa sebelum disimpan" (Pusat Upload)
  App.imporPaguRekap = async (file, buf, siap) => {
    const T = App.K.tahun;
    const H = (siap && siap.H) || await bacaDpa(buf, file.name);
    const R = (siap && siap.R) || await rencanakanDpa(H);
    if (siap && siap.tanpaTanya) { const data = await terapkanDpa(H, R); App.db.lupakan("kegiatan"); return "✅ " + file.name + ": pagu " + H.jenis + " → " + data.length + " sub-kegiatan."; }
    const P = H.jenis === "DPA Perubahan";
    const sM = H.sub.reduce((t, s) => t + (s.paguMurni || 0), 0), sP = H.sub.reduce((t, s) => t + (s.paguPerubahan || 0), 0);
    const tp = H.totalProgram || [];
    const cek = (a, b) => (b == null ? "" : Math.abs(a - b) < 1 ? " ✓ cocok dengan total program" : " ⚠ BEDA dengan total program (" + App.rp(b) + ")");
    const baru = R.baris.filter((b) => b._status === "Baru").length;
    const pesan = file.name + "\n" + H.jenis + (H.nomor ? " (" + H.nomor + ")" : "") + " — Tahun " + R.tahun +
      (R.tahun != T ? "\n⚠ Tahun dokumen berbeda dengan tahun yang sedang dibuka (" + T + "); data masuk ke TA " + R.tahun + "." : "") +
      "\n\n" + H.sub.length + " sub-kegiatan (" + (R.baris.length - baru) + " diperbarui, " + baru + " baru)" +
      "\n" + (P ? "Pagu sebelum perubahan: Rp " : "Pagu DPA: Rp ") + App.rp(sM) + cek(sM, tp[0]) +
      (P ? "\nPagu setelah perubahan: Rp " + App.rp(sP) + cek(sP, tp[1]) : "") +
      (H.peringatan.length ? "\n\nPerlu dicek: " + H.peringatan.join("; ") : "") +
      (R.hapus.length ? "\n\n🗑 " + R.hapus.length + " sub-kegiatan di aplikasi TIDAK ada di dokumen ini → dihapus:\n" + R.hapus.slice(0, 8).map((k) => "   • " + ((k.kode || "") + " " + (k.nama || "")).trim()).join("\n") + (R.hapus.length > 8 ? "\n   …" : "") : "") +
      (R.tertahan.length ? "\n⚠ " + R.tertahan.length + " sub-kegiatan tidak ada di dokumen ini tetapi tetap disimpan karena sudah dipakai di Barang Masuk/Keluar/Kontrak:\n" + R.tertahan.slice(0, 8).map((k) => "   • " + ((k.kode || "") + " " + (k.nama || "")).trim()).join("\n") : "") +
      "\n\nTerapkan pagu ini ke Sub-Kegiatan?";
    if (!confirm(pesan)) return "Dibatalkan: " + file.name;
    const data = await terapkanDpa(H, R);
    App.db.lupakan("kegiatan");
    return "✅ " + file.name + ": pagu " + H.jenis + " → " + data.length + " sub-kegiatan.";
  };

  /* Pagu Sub-Kegiatan dari DPA Rincian per sub-kegiatan ("Alokasi Tahun"): murni → Pagu DPA, Perubahan → Pagu Perubahan */
  App.rencanakanDpa = rencanakanDpa;
  App.bacaDpaRekap = bacaDpa;
  App.imporPaguRincian = async (daftarH, opsi) => {
    opsi = opsi || {};
    const T = App.K.tahun;
    const per = {};
    const ringkasRinci = (H) => ({ tanggal: H.tanggal || "", nomor: H.nomor || "", namaFile: H.namaFile || "", jumlah: H.alokasi,
      rekening: (H.rekening || []).map((r) => ({ kode: r.kode, nama: r.nama, kelompok: r.kelompok || "", jumlah: r.jumlah,
        item: (r.item || []).map((x) => ({ n: x.nama, j: x.jenis || "", v: x.volume, s: x.satuan || "", h: x.harga })) })) });
    // pagu tidak terbaca tetapi rekening ada → pakai jumlah rekening; tanpa kode sub-kegiatan → dilaporkan, tidak diam-diam dilewati
    const lewat = [];
    daftarH.forEach((H) => {
      if (H.subKode && H.alokasi == null && (H.rekening || []).length) H.alokasi = H.rekening.reduce((t, r) => t + (Number(r.jumlah) || 0), 0);
      if (!H.subKode || H.alokasi == null) lewat.push(H.namaFile + (!H.subKode ? " (kode sub-kegiatan tidak terbaca)" : " (pagu tidak terbaca)"));
    });
    if (lewat.length) App.toast("⚠ Dilewati: " + lewat.join("; "), 10000);
    daftarH.filter((H) => H.subKode && H.alokasi != null).forEach((H) => {
      const x = (per[H.subKode] = per[H.subKode] || { kode: H.subKode, nama: H.subNama, rinci: {} });
      if (H.perubahan) { x.paguPerubahan = H.alokasi; (x.rinciP = x.rinciP || []).push(ringkasRinci(H)); }   // bisa > 1 versi perubahan
      else { x.paguMurni = H.alokasi; x.rinci.murni = ringkasRinci(H); }
    });
    const daftar = Object.values(per).sort((a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true }));
    if (!daftar.length) return "";
    const ada = await App.db.semua("kegiatan");
    daftar.forEach((s) => (s.lama = ada.find((k) => k.kode === s.kode) || null));
    const teks = daftar.slice(0, 15).map((s) => `${s.lama ? "↻" : "＋"} ${s.kode} ${s.nama}: ${s.paguMurni != null ? "DPA Rp " + App.rp(s.paguMurni) : ""}${s.paguPerubahan != null ? " Perubahan Rp " + App.rp(s.paguPerubahan) : ""}`).join("\n");
    if (!opsi.tanpaTanya && !confirm(`Pagu dari DPA Rincian Belanja — ${daftar.length} sub-kegiatan (${daftar.filter((s) => s.lama).length} diperbarui, ${daftar.filter((s) => !s.lama).length} baru):\n\n${teks}${daftar.length > 15 ? "\n…" : ""}\n\nTerapkan ke Sub-Kegiatan?`)) return "Dibatalkan: pagu dari DPA Rincian.";
    const p = App.pengguna || {}, o = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""), kini = new Date().toISOString();
    const data = daftar.map((s) => {
      const d = Object.assign({}, s.lama || { id: "dpa_" + s.kode.replace(/\D/g, "") + "_" + T, tahun: T, kode: s.kode, nama: s.nama, _dibuatOleh: o, _dibuatWaktu: kini, _sumber: "DPA Rincian Belanja" });
      delete d.lama;
      // rincian belanja per rekening. Murni: unggah ulang mengganti. Perubahan: DPA bisa berubah lebih dari sekali →
      // tiap versi disimpan per tanggal pengesahan (tanggal sama = diganti); yang terbaru di .perubahan, sebelumnya di .riwayatP
      const RD = Object.assign({}, d.rincianDpa || {});
      if (s.rinci.murni) RD.murni = s.rinci.murni;
      (s.rinciP || []).forEach((baru) => {
        const semua = App.versiPerubahan(RD).filter((v) => v.tanggal && v.tanggal !== baru.tanggal).concat([baru])
          .sort((a, b) => String(a.tanggal || "").localeCompare(String(b.tanggal || "")));
        RD.perubahan = semua.pop();
        if (semua.length) RD.riwayatP = semua; else delete RD.riwayatP;
      });
      d.rincianDpa = RD;
      delete d.rinciP;
      if (s.paguMurni != null) d.paguMurni = s.paguMurni;
      if (s.paguPerubahan != null) d.paguPerubahan = RD.perubahan && RD.perubahan.jumlah != null ? RD.perubahan.jumlah : s.paguPerubahan;   // pagu perubahan TERAKHIR
      return Object.assign(d, { _oleh: o, _waktu: kini });
    });
    await App.db.simpanBanyak("kegiatan", data);
    App.db.lupakan("kegiatan");
    return "✅ Pagu " + data.length + " sub-kegiatan dari DPA Rincian.";
  };

  // ---------- halaman ----------
  App.daftarModul({
    id: "impor",
    judul: "Pusat Upload",
    ikon: "⤒",
    koleksi: ["kib_awal"],   // KIB Awal: salinan file KIB terakhir (App.kibAwal)
    async tampil(el) {
      let hasilBaca = null, rencana = null, hasilDpa = null;
      const judulMenu = (modulId) => (App.modul[modulId] ? App.modul[modulId].judul : modulId);

      el.innerHTML = `
        <h1>Pusat Upload</h1>
        <p class="ket">Semua file diunggah di sini — aplikasi mengenali jenisnya sendiri lalu mengisi menu yang sesuai. Menu lain (SPJ, Anggaran, Persediaan) tinggal memakai datanya. Unggah ulang file yang sama = <b>memperbarui</b>, tidak dobel.</p>
        <details class="kartu panduan-upload" open>
          <summary style="cursor:pointer;font-weight:700">📘 Panduan upload: file apa, dari mana, dan apakah namanya perlu diganti</summary>
          <ol style="margin:10px 0 10px 20px;padding:0;line-height:1.7">
            <li>Unduh filenya dari aplikasi asalnya (lihat tabel). Harus file asli hasil unduhan, <b>bukan foto atau hasil scan</b>.</li>
            <li>Klik <b>Pilih file</b> (boleh banyak sekaligus) atau <b>Pilih folder</b>. Jenis file dikenali dari isinya.</li>
            <li>Periksa daftar yang muncul, hilangkan centang file yang salah, lalu klik <b>Simpan</b>.</li>
          </ol>
          <div class="tabel-bungkus"><table><thead><tr><th style="width:30px">No</th><th>File yang di-upload</th><th>Unduh dari</th><th>Ganti nama file?</th><th>Dipakai untuk</th></tr></thead><tbody>
            <tr><td>1</td><td><b>Rekap Belanja DPA</b> (PDF)<div class="kecil">satu file untuk seluruh OPD</div></td><td>SIPD</td><td>Tidak perlu</td><td>Daftar sub-kegiatan dan pagunya</td></tr>
            <tr><td>2</td><td><b>DPA Rincian Belanja</b> (PDF / Excel)<div class="kecil">satu file per sub-kegiatan, <b>upload semuanya</b> termasuk gaji, jasa, dan perjalanan dinas</div></td><td>SIPD</td><td>Tidak perlu</td><td>Rekening dan pagu SPJ LS, SPJ GU, perjalanan dinas; barang persediaan</td></tr>
            <tr><td>3</td><td><b>Rekap dan Rincian DPA Perubahan</b><div class="kecil">sesudah disahkan; DPA murni jangan dihapus</div></td><td>SIPD</td><td>Tidak perlu<div class="kecil">bila tanggal pengesahan tidak terbaca, isi di jendela periksa</div></td><td>Pagu dan rekening mulai bulan pengesahannya</td></tr>
            <tr><td>4</td><td><b>Surat Pesanan / Adendum SP</b> (PDF)<div class="kecil">satu file untuk satu SP</div></td><td>e-Katalog (Inaproc)</td><td style="background:var(--bahaya-lembut)"><b>PERLU</b>, tambahkan kode sub-kegiatan<div class="kecil">contoh: <b>SP ATK 5.01.01.2.06.0004 Logistik.pdf</b><br>SP tidak memuat kode sub-kegiatan. Bila lupa, sub-kegiatannya bisa dipilih sesudah upload.</div></td><td>Kontrak, persediaan, SPJ LS</td></tr>
            <tr><td>5</td><td><b>SPJ Fungsional</b> dan <b>LRA</b> (Excel / PDF)<div class="kecil">satu file per bulan</div></td><td>SIPD</td><td>Tidak perlu<div class="kecil">bulan dibaca dari isi file</div></td><td>Realisasi dan pencocokan SPJ</td></tr>
            <tr><td>6</td><td><b>KIB A–F</b> (Excel / PDF)<div class="kecil">satu per satu</div></td><td>Aplikasi BMD</td><td>Tidak perlu</td><td>KIB, KIR, pemegang barang</td></tr>
            ${App.adalahAdmin() ? `<tr><td>7</td><td><b>Kop dinas</b> (Word / PDF / gambar)<div class="kecil">hanya bila kop atau nama dinas berubah</div></td><td>Contoh kop surat kantor</td><td>Tidak perlu</td><td>Kop semua surat; <b>upload lewat kartu “Kop &amp; nama dinas”</b> di bawah, bukan tombol Pilih file</td></tr>` : ""}
          </tbody></table></div>
          <p class="kecil" style="margin-bottom:0"><b>Urutan yang disarankan:</b> 1 → 2 → 3 → 4, supaya barang di SP langsung dicocokkan dengan DPA. Upload ulang file yang sama tidak membuat data dobel, tetapi memperbarui. RKA ditolak; yang dipakai DPA yang sudah disahkan.</p>
        </details>
        <div class="kartu">
          <div class="baris-alat">
            <button class="tombol utama" type="button" data-pilih-file>⤒ Pilih file (boleh banyak)</button><input type="file" accept=".xlsx,.xls,.pdf" multiple hidden class="file-impor">
            <button class="tombol" type="button" data-pilih-folder>📁 Pilih folder</button><input type="file" webkitdirectory multiple hidden class="folder-impor">
            <label class="kecil">Bulan LRA / Fungsional <select class="bulan-real"><option value="">otomatis (dari isi file)</option>${App.pilihanBulan().map((b) => `<option value="${b.nilai}">${b.label}</option>`).join("")}</select></label>
            <span class="kecil status-baca"></span>
          </div>
          <p class="kecil">File dibaca di browser Anda; data baru tersimpan setelah Anda menyetujui di jendela periksa. PDF harus hasil cetak aplikasi (berisi teks), bukan hasil scan. Untuk folder, file yang bukan salah satu jenis di atas dilewati.</p>
        </div>
        <div class="kartu-identitas"></div>
        <div class="cocok-kontrak"></div>
        <div class="lengkap-dpa"></div>
        <div class="log-upload"></div>
        <div class="hasil-periksa"></div>`;
      if (App.adalahAdmin()) App.identitas.panel(el.querySelector(".kartu-identitas"));

      const tulisStatus = (t) => (el.querySelector(".status-baca").textContent = t || "");
      const logEl = el.querySelector(".log-upload");
      const catat = (baris) => { logEl.innerHTML = `<div class="kartu"><h2>Hasil upload</h2>${baris.map((b) => `<div class="kecil" style="margin:3px 0">${b}</div>`).join("")}</div>`; };

      // kenali jenis file
      async function jenisFile(f) {
        if (/\.pdf$/i.test(f.name)) {
          const buf = await f.arrayBuffer();
          const j = await jenisPdf(buf);
          if (j === "rka") return { j: "lain", buf, galat: PESAN_RKA };
          if (j !== "lain") return { j, buf };
          const teks = (await itemHalaman(await bukaPdf(buf), 1)).map((i) => i.t).join(" ");
          if (/SPJ\s*FUNGSIONAL|PERTANGGUNGJAWABAN|REALISASI ANGGARAN/i.test(teks)) return { j: "realisasi", buf };
          return { j: "lain", buf };
        }
        await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
        const buf = await f.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array", sheetRows: 15 });
        const teks = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" }).map((r) => r.join(" ")).join(" ");
        if (adalahRka(teks)) return { j: "lain", buf, galat: PESAN_RKA };
        if (/RINCIAN BELANJA/i.test(teks)) return { j: "dparinci", buf };
        if (/SPJ\s*FUNGSIONAL|PERTANGGUNGJAWABAN|REALISASI ANGGARAN/i.test(teks)) return { j: "realisasi", buf };
        if (/KARTU INVENTARIS|KIB|INVENTARIS BARANG/i.test(teks) || /KIB/i.test(f.name)) return { j: "kib", buf };
        return { j: "lain", buf };
      }

      async function proses(files) {
        files = files.filter((f) => /\.(pdf|xlsx?)$/i.test(f.name) && !/^~\$/.test(f.name));
        if (!files.length) return App.toast("Tidak ada file PDF / Excel.", 5000);
        el.querySelector(".hasil-periksa").innerHTML = "";
        const kel = { dpa: [], dparinci: [], sp: [], realisasi: [], kib: [], lain: [] };
        let ke = 0;
        for (const f of files) {
          tulisStatus(`Mengenali ${++ke}/${files.length}: ${f.name}…`);
          try { const r = await jenisFile(f); (kel[r.j] || kel.lain).push(Object.assign({ f }, r)); } catch (x) { kel.lain.push({ f, galat: x.message }); }
        }
        // ---- PERIKSA SEBELUM DISIMPAN: baca isi, cocokkan dengan data yang sudah ada (baru / menimpa / ditolak) ----
        const periksaOk = await periksaDulu(kel);
        if (!periksaOk) { tulisStatus(""); catat(["Dibatalkan — tidak ada data yang disimpan."]); return; }
        const hasil = [`📂 ${files.length} file: ${kel.dpa.length} Rekap DPA · ${kel.dparinci.length} DPA Rincian · ${kel.sp.length} SP · ${kel.realisasi.length} SPJ Fungsional/LRA · ${kel.kib.length} KIB${kel.lain.length ? " · " + kel.lain.length + " ditolak / tidak dipilih" : ""}`];
        catat(hasil);
        try {
          // 1) SPJ Fungsional & LRA → Cek Kesesuaian SPJ
          for (const x of kel.realisasi) {
            tulisStatus("Menyimpan " + x.f.name + "…");
            try {
              const H0 = x.H || await App.bacaRealisasi(x.f);
              const H = await App.simpanRealisasi(H0, x.f.name, el.querySelector(".bulan-real").value);
              const nama = App.NAMA_REALISASI[H.jenis];
              hasil.push(`✅ ${App.esc(x.f.name)}: ${nama} ${App.BULAN[H.bulan - 1]} ${H.tahun}${H.bulanFile ? ` (isi file: ${App.BULAN[H.bulanFile - 1]} — disimpan sesuai bulan pilihan)` : ""}${H.jenis === "fungsional" ? " · " + Object.keys(H.subs || {}).length + " sub-kegiatan" : ""}${H.tahun != App.K.tahun ? ` ⚠ tahun file ${H.tahun} ≠ tahun aktif ${App.K.tahun}` : ""} → <a href="#/realisasi-anggaran">Anggaran → Realisasi LRA &amp; Fungsional</a> · <a href="#/cek-realisasi">Cek Kesesuaian SPJ</a>`);
            } catch (e) { hasil.push("❌ " + App.esc(x.f.name) + ": " + App.esc(e.message)); }
            catat(hasil);
          }
          // 2) Rekap Belanja DPA → pagu Sub-Kegiatan
          for (const x of kel.dpa) { tulisStatus("Menyimpan " + x.f.name + "…"); hasil.push(App.esc(await App.imporPaguRekap(x.f, x.buf, { H: x.H, R: x.R, tanpaTanya: true }))); catat(hasil); }
          // 3) DPA Rincian → pagu sub-kegiatan + Master Barang
          if (kel.dparinci.length) {
            const Hs = kel.dparinci.map((x) => x.H).filter(Boolean);
            const pesan = await App.imporPaguRincian(Hs, { tanpaTanya: true });
            if (pesan) hasil.push(App.esc(pesan));
            catat(hasil);
            if (App.imporBarangDpa) { tulisStatus("Master Barang dari DPA…"); /* H: sudah dibaca (+ tanggal yang diisi manual) */ await App.imporBarangDpa(kel.dparinci.map((x) => ({ f: x.f, H: x.H })), { tanpaSegar: true }); hasil.push("✅ Master Barang diperbarui dari " + kel.dparinci.length + " DPA Rincian."); }
            catat(hasil);
          }
          // 4) SP → Kontrak, lalu barangnya ke Master Barang
          if (kel.sp.length) {
            tulisStatus("");
            await new Promise((selesai) => App.imporSp(kel.sp.map((x) => x.f), {
              sesudah: async (docs) => { try { await App.muatSkrip("inti/rekening-sp.js"); await App.cocokkanSp(docs); } catch (x) { console.error(x); } hasil.push("✅ " + kel.sp.length + " SP → Kontrak & Master Barang."); catat(hasil); selesai(); },
              tutup: () => selesai(),
            }));
          }
          // 5) KIB → KIB / KIR (file pertama; panel periksa di bawah)
          if (kel.kib.length) {
            const x = kel.kib[0];
            hasilBaca = /\.pdf$/i.test(x.f.name) ? await bacaPdf(x.buf, x.f.name) : await bacaFile(x.buf, x.f.name);
            await periksa();
            hasil.push("📋 KIB " + App.esc(x.f.name) + ": periksa lalu klik Impor di bawah." + (kel.kib.length > 1 ? " (" + (kel.kib.length - 1) + " file KIB lain: unggah satu per satu)" : ""));
          }
          kel.lain.forEach((x) => hasil.push("⏭ " + App.esc(x.f.name) + (x.galat ? ": " + App.esc(x.galat) : ": bukan file yang dikenali")));
        } catch (x) {
          console.error(x);
          hasil.push("❌ " + App.esc(x.message));
        }
        tulisStatus("");
        catat(hasil);
        App.db.lupakan();
        tampilCocok();
        tampilLengkap();
        if (App.adalahAdmin() && kel.dparinci.length + kel.sp.length) {   // DPA / SP baru → beri tahu bila ada barang SP yang belum pasti
          try { await App.muatSkrip("inti/rekening-sp.js"); const n = await App.jumlahSpRagu(); hasil.push(n.periksa + n.tidak ? App.teksSpRagu(n) : "✅ Semua barang SP sudah pasti rekeningnya di DPA."); catat(hasil); } catch (x) { console.error(x); }
        }
      }
      /* Jendela "Periksa sebelum disimpan": tiap file dibaca dulu, lalu ditampilkan
         🆕 baru · ♻ MENIMPA data lama (file lama, oleh, kapan) · ⛔ ditolak (alasan) · ⚠ peringatan (tahun / bulan beda, dobel).
         Pengguna mencentang file yang jadi disimpan. Hasil baca disimpan di x.H agar tidak dibaca ulang. */
      async function periksaDulu(kel) {
        const T = App.K.tahun, BLN = App.BULAN, bulanPilih = Number(el.querySelector(".bulan-real").value) || 0;
        const [realLama, peng, kegLama] = await Promise.all([App.db.semua("realisasi").catch(() => []), App.db.semua("pengaturan").catch(() => []), App.db.semua("kegiatan").catch(() => [])]);
        const infoLama = (nama, oleh, waktu) => `${App.esc(nama || "-")}${oleh || waktu ? " · " + App.esc(oleh || "") + " " + App.esc(App.waktu(waktu) || "") : ""}`;
        const baris = [];   // { x, kel, jenis, tujuan, status: baru|timpa|tolak|cek, ket, peringatan[] }
        const tambah = (o) => baris.push(Object.assign({ peringatan: [] }, o));
        let ke = 0;
        const total = kel.realisasi.length + kel.dpa.length + kel.dparinci.length;
        // SPJ Fungsional / LRA
        const kunciReal = {};
        for (const x of kel.realisasi) {
          tulisStatus(`Membaca isi ${++ke}/${total}: ${x.f.name}…`);
          try {
            x.H = await App.bacaRealisasi(x.f);
            const bln = bulanPilih || Number(x.H.bulan), id = `${x.H.jenis}_${x.H.tahun}_${bln}`;
            const lama = realLama.find((r) => r.id === id);
            const b = { peringatan: [], x, kel: "realisasi", jenis: App.NAMA_REALISASI[x.H.jenis] + " " + BLN[bln - 1] + " " + x.H.tahun, tujuan: "Realisasi LRA & Fungsional",
              status: lama ? "timpa" : "baru", ket: lama ? "Menggantikan " + App.NAMA_REALISASI[x.H.jenis] + " " + BLN[bln - 1] + " yang sudah ada: " + infoLama(lama.namaFile, lama._oleh, lama._waktu) : "" };
            if (x.H.tahun != T) b.peringatan.push(`tahun file ${x.H.tahun} ≠ tahun anggaran yang dibuka (${T})`);
            if (bulanPilih && bulanPilih !== Number(x.H.bulan)) b.peringatan.push(`isi file bulan ${BLN[x.H.bulan - 1]}, disimpan sebagai ${BLN[bulanPilih - 1]} (pilihan Bulan LRA / Fungsional)`);
            if (kunciReal[id]) { kunciReal[id].peringatan.push("dobel dengan " + x.f.name + " — yang dipakai file yang terakhir"); b.peringatan.push("dobel dengan " + kunciReal[id].x.f.name); }
            kunciReal[id] = b;
            tambah(b);
          } catch (e) { tambah({ x, kel: "lain", jenis: "SPJ Fungsional / LRA?", status: "tolak", ket: e.message }); }
        }
        // Rekap Belanja DPA / DPA Perubahan
        for (const x of kel.dpa) {
          tulisStatus(`Membaca isi ${++ke}/${total}: ${x.f.name}…`);
          try {
            x.H = await App.bacaDpaRekap(x.buf, x.f.name);
            x.R = await App.rencanakanDpa(x.H);
            const P = x.H.jenis === "DPA Perubahan", v = P ? "perubahan" : "murni";
            const lama = peng.find((p) => p.id === "dpa_" + x.R.tahun + "_" + v);
            const tot = x.H.sub.reduce((t, s) => t + ((P ? s.paguPerubahan : s.paguMurni) || 0), 0), tp = (x.H.totalProgram || [])[P ? 1 : 0];
            const b = { peringatan: [], x, kel: "dpa", jenis: "Rekap Belanja " + x.H.jenis + " " + x.R.tahun, tujuan: "Daftar Sub-Kegiatan & Sisa Pagu",
              status: lama ? "timpa" : "baru", ket: `${x.H.sub.length} sub-kegiatan, Rp ${App.rp(tot)}${tp != null ? (Math.abs(tot - tp) < 1 ? " ✓ cocok total dokumen" : " ⚠ beda total dokumen") : ""}` + (lama ? "<br>Menggantikan rekap " + (P ? "Perubahan" : "Murni") + " lama: " + infoLama(lama.namaFile, lama._oleh, lama._waktu) : "") };
            if (x.R.tahun != T) b.peringatan.push(`tahun dokumen ${x.R.tahun} ≠ tahun anggaran yang dibuka (${T})`);
            if (x.R.hapus.length) b.peringatan.push(`${x.R.hapus.length} sub-kegiatan di aplikasi tidak ada di dokumen → dihapus: ${x.R.hapus.slice(0, 4).map((k) => App.esc(((k.kode || "") + " " + k.nama).trim())).join("; ")}${x.R.hapus.length > 4 ? "; …" : ""}`);
            if (x.R.tertahan.length) b.peringatan.push(`${x.R.tertahan.length} sub-kegiatan tidak ada di dokumen tetapi tetap disimpan (sudah dipakai transaksi)`);
            tambah(b);
          } catch (e) { tambah({ x, kel: "lain", jenis: "Rekap Belanja DPA?", status: "tolak", ket: e.message }); }
        }
        // DPA / DPA Perubahan Rincian Belanja per sub-kegiatan
        const kunciRinci = {};
        if (kel.dparinci.length) await App.muatSkrip("inti/banding-dpa.js");
        for (const x of kel.dparinci) {
          tulisStatus(`Membaca isi ${++ke}/${total}: ${x.f.name}…`);
          try {
            x.H = await App.bacaDpaRincian(x.f);
            const v = x.H.perubahan ? "perubahan" : "murni", nmV = x.H.perubahan ? "DPA Perubahan" : "DPA Murni";
            const jumlah = (x.H.rekening || []).reduce((t, r) => t + (Number(r.jumlah) || 0), 0);
            if (!x.H.subKode) { tambah({ x, kel: "lain", jenis: "Rincian " + nmV, status: "tolak", ket: "kode sub-kegiatan tidak terbaca di file ini" }); x.H = null; continue; }
            const k = kegLama.find((s) => s.kode === x.H.subKode);
            // DPA Perubahan bisa lebih dari sekali: versi dengan tanggal pengesahan SAMA (atau tanpa tanggal) = diganti, tanggal lain = versi baru (yang lama jadi riwayat)
            const versiP = x.H.perubahan && k ? App.versiPerubahan(k.rincianDpa) : [];
            const lama = !k ? null : !x.H.perubahan ? (k.rincianDpa || {}).murni
              : versiP.find((d) => !d.tanggal || !x.H.tanggal || d.tanggal === x.H.tanggal) || null;
            const riwayatLain = versiP.filter((d) => d !== lama);
            const b = { peringatan: [], x, kel: "dparinci", jenis: "Rincian " + nmV + " · " + App.esc(x.H.subKode) + (x.H.tanggal ? "<br>disahkan " + App.esc(x.H.tanggal) : ""), tujuan: "Sub-Kegiatan (rincian per rekening) · Master Barang",
              status: lama ? "timpa" : "baru", ket: `${App.esc(x.H.subNama || "")} — ${(x.H.rekening || []).length} rekening, Rp ${App.rp(x.H.alokasi != null ? x.H.alokasi : jumlah)}` + (lama ? "<br>Menggantikan rincian lama: " + infoLama(lama.namaFile, k._oleh, k._waktu) : "") +
                (riwayatLain.length ? `<br>📚 Versi DPA Perubahan lain tetap disimpan sebagai riwayat (disahkan ${riwayatLain.map((d) => App.esc(d.tanggal || "?")).join(", ")}) — tiap bulan memakai versi yang sudah disahkan pada bulan itu.` : "") };
            if (x.H.perubahan && !x.H.tanggal) { b.isiTanggal = true; b.peringatan.push("tanggal pengesahan DPA Perubahan tidak terbaca — isi tanggalnya (wajib: menentukan mulai bulan apa DPA Perubahan ini berlaku)"); }
            const diRekapIni = kel.dpa.some((d) => d.H && d.H.sub.some((s) => s.kode === x.H.subKode));
            if (!k && !diRekapIni) b.peringatan.push("sub-kegiatan ini belum ada di aplikasi — akan dibuat baru (unggah Rekap Belanja DPA dulu agar sesuai dokumen)");
            (App.cekRincianDpa(x.H) || []).forEach((s) => b.peringatan.push(App.esc(s)));
            if (x.H.alokasi != null && Math.abs(jumlah - x.H.alokasi) >= 1) b.peringatan.push(`jumlah rekening Rp ${App.rp(jumlah)} ≠ pagu file Rp ${App.rp(x.H.alokasi)} (sebagian rincian tidak terbaca?)`);
            const kk = x.H.subKode + "|" + v + "|" + (x.H.perubahan ? x.H.tanggal || "" : "");
            if (kunciRinci[kk]) { kunciRinci[kk].peringatan.push("dobel dengan " + x.f.name + " — yang dipakai file yang terakhir"); b.peringatan.push("dobel dengan " + kunciRinci[kk].x.f.name); }
            kunciRinci[kk] = b;
            b.rinci = { k, lama };
            tambah(b);
          } catch (e) { tambah({ x, kel: "lain", jenis: "DPA Rincian?", status: "tolak", ket: e.message }); }
        }
        /* Perubahan DPA: DPA Perubahan dibandingkan dengan DPA sebelumnya (tersimpan, atau DPA murni yang ikut di-upload sekarang);
           DPA yang di-upload ulang dibandingkan juga dengan yang tersimpan. */
        baris.filter((b) => b.rinci).forEach((b) => {
          const H = b.x.H, RD = (b.rinci.k || {}).rincianDpa || {}, det = (judul, a, c, buka) => { const r = App.ringkasBandingDpa(a, c); return `<details class="banding-dpa"${buka && !r.sama ? " open" : ""} style="margin-top:4px"><summary style="cursor:pointer"><b>📊 ${judul}</b>: ${App.esc(r.teks)}</summary>${r.sama ? "" : `<div class="tabel-bungkus" style="max-height:320px;overflow:auto">${App.tabelBandingDpa(a, c, { hanyaBeda: true })}</div>`}</details>`; };
          b.banding = "";
          if (H.perubahan) {
            const murniBaru = baris.find((y) => y.rinci && y.x.H.subKode === H.subKode && !y.x.H.perubahan), murni = murniBaru ? murniBaru.x.H : RD.murni;
            const seblm = App.versiPerubahan(RD).filter((d) => d !== b.rinci.lama && d.tanggal && H.tanggal && d.tanggal < H.tanggal).pop() || murni;
            b.banding += seblm ? det("Perubahan dari " + (seblm === murni ? "DPA Murni" : "DPA Perubahan sebelumnya"), seblm, H, true) : `<div>📊 DPA Murni sub-kegiatan ini belum ada, jadi perubahannya belum bisa ditampilkan.</div>`;
          }
          if (b.rinci.lama) b.banding += det("Dibanding file yang tersimpan sekarang", b.rinci.lama, H, false);
        });
        kel.sp.forEach((x) => tambah({ x, kel: "sp", jenis: "Surat Pesanan e-Katalog", tujuan: "Kontrak · Kontrak e-Katalog · Master Barang", status: "cek", ket: "baru / diperbarui / adendum ditampilkan di jendela SP berikutnya" }));
        kel.kib.forEach((x, i) => tambah({ x, kel: "kib", jenis: "KIB", tujuan: "KIB · KIR", status: i ? "tolak" : "cek", ket: i ? "unggah file KIB satu per satu" : "diperiksa di panel di bawah sebelum diimpor" }));
        kel.lain.forEach((x) => tambah({ x, kel: "lain", jenis: "—", status: "tolak", ket: x.galat || "bukan file yang dikenali (atau PDF hasil scan)" }));
        tulisStatus("");
        const LBL = { baru: "🆕 Baru", timpa: "♻ Menimpa data lama", tolak: "⛔ Ditolak", cek: "🔎 Diperiksa berikutnya" };
        const n = (s) => baris.filter((b) => b.status === s).length;
        return new Promise((selesai) => {
          const dlg = document.createElement("dialog");
          dlg.style.width = "min(1150px, calc(100vw - 24px))";
          dlg.innerHTML = `<div class="dialog-kepala">🔎 Periksa sebelum disimpan — ${baris.length} file</div>
            <div class="dialog-isi" style="max-height:72vh">
              <p>🆕 <b>${n("baru")}</b> baru · ♻ <b>${n("timpa")}</b> menimpa data lama · ⛔ <b>${n("tolak")}</b> ditolak${n("cek") ? " · 🔎 " + n("cek") + " diperiksa di langkah berikutnya" : ""}.
                ${n("timpa") ? '<br><span style="color:var(--bahaya)"><b>Perhatian:</b> file bertanda ♻ akan <b>menggantikan</b> data yang sudah ada. Hilangkan centangnya bila tidak ingin menimpa.</span>' : ""}</p>
              <div class="tabel-bungkus"><table><thead><tr><th style="width:30px"><input type="checkbox" data-semua checked></th><th>File</th><th>Dikenali sebagai</th><th>Masuk ke</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>
              ${baris.map((b, i) => `<tr${b.status === "timpa" ? ' style="background:var(--bahaya-lembut)"' : b.status === "tolak" ? ' class="redup"' : ""}>
                <td class="tengah"><input type="checkbox" data-i="${i}"${b.status === "tolak" ? " disabled" : " checked"}></td>
                <td class="kecil">${App.esc(b.x.f.name)}</td><td class="kecil">${b.jenis}</td><td class="kecil">${App.esc(b.tujuan || "—")}</td>
                <td class="kecil" style="white-space:nowrap"><b>${LBL[b.status]}</b></td>
                <td class="kecil">${b.ket ? (b.status === "tolak" ? App.esc(b.ket) : b.ket) : ""}${b.peringatan.length ? `<div style="color:var(--bahaya)">⚠ ${b.peringatan.join("<br>⚠ ")}</div>` : ""}${b.isiTanggal ? `<div style="margin-top:4px">Tanggal pengesahan: <input type="date" data-tgl="${i}" min="${T}-01-01" max="${T}-12-31"></div>` : ""}</td></tr>${b.banding ? `<tr><td></td><td colspan="5" class="kecil">${b.banding}</td></tr>` : ""}`).join("")}
              </tbody></table></div>
            </div>
            <div class="dialog-kaki"><span style="flex:1"></span><button class="tombol" type="button" data-batal>Batal</button><button class="tombol utama" type="button" data-ok>💾 Simpan yang dicentang</button></div>`;
          document.body.appendChild(dlg);
          let ok = false;
          dlg.addEventListener("close", () => { dlg.remove(); selesai(ok); });
          dlg.querySelector("[data-batal]").onclick = () => dlg.close();
          dlg.querySelector("[data-semua]").onchange = (e) => dlg.querySelectorAll("[data-i]:not(:disabled)").forEach((c) => (c.checked = e.target.checked));
          const tOk = dlg.querySelector("[data-ok]");
          const segar = () => { const m = dlg.querySelectorAll("[data-i]:checked").length; tOk.disabled = !m; tOk.textContent = m ? `💾 Simpan ${m} file yang dicentang` : "Tidak ada yang dicentang"; };
          dlg.querySelectorAll("[data-i]").forEach((c) => (c.onchange = segar));
          segar();
          tOk.onclick = () => {
            const pakai = new Set([...dlg.querySelectorAll("[data-i]:checked")].map((c) => baris[Number(c.dataset.i)]));
            // DPA Perubahan tanpa tanggal pengesahan: wajib diisi (menentukan mulai berlakunya)
            for (const b of pakai) {
              if (!b.isiTanggal) continue;
              const inp = dlg.querySelector(`[data-tgl="${baris.indexOf(b)}"]`);
              if (!inp || !inp.value) { if (inp) inp.focus(); return App.toast("Isi dulu tanggal pengesahan DPA Perubahan: " + b.x.f.name + " (atau hilangkan centangnya).", 7000); }
              b.x.H.tanggal = inp.value;
            }
            const timpa = [...pakai].filter((b) => b.status === "timpa").length;
            if (timpa && !confirm(`${timpa} file akan MENIMPA data yang sudah ada. Lanjutkan?`)) return;
            // susun ulang kelompok: hanya yang dicentang; dobel → file terakhir
            ["dpa", "dparinci", "sp", "realisasi", "kib"].forEach((k) => (kel[k] = []));
            const dipakai = {};
            baris.forEach((b) => {
              if (!pakai.has(b) || b.kel === "lain") return;
              const kunci = b.kel === "realisasi" ? "r|" + b.x.H.jenis + "|" + (bulanPilih || b.x.H.bulan) : b.kel === "dparinci" ? "d|" + b.x.H.subKode + "|" + (b.x.H.perubahan ? "1|" + (b.x.H.tanggal || "") : 0) : b.kel + "|" + b.x.f.name;
              if (dipakai[kunci]) kel[b.kel].splice(kel[b.kel].indexOf(dipakai[kunci]), 1);
              dipakai[kunci] = b.x;
              kel[b.kel].push(b.x);
            });
            kel.lain = baris.filter((b) => b.kel === "lain" || !pakai.has(b)).map((b) => Object.assign(b.x, { galat: b.status === "tolak" ? b.ket : "tidak dicentang — tidak disimpan" }));
            ok = true;
            dlg.close();
          };
          dlg.showModal();
        });
      }
      /* Kontrak yang belum punya sub-kegiatan (mis. nama file SP tanpa kode) → cocokkan dengan DPA lewat barangnya */
      async function tampilCocok() {
        const box = el.querySelector(".cocok-kontrak");
        if (!box) return;
        const [kontrak, kegiatan] = await Promise.all([App.db.semua("kontrak").catch(() => []), App.db.semua("kegiatan").catch(() => [])]);
        const adaKeg = new Set(kegiatan.map((k) => k.id));
        const tanpa = kontrak.filter((c) => (!c.kegiatan || !adaKeg.has(c.kegiatan)) && (c.rincian || []).length);
        box.innerHTML = tanpa.length ? `<div class="pita">⚠ <b>${tanpa.length} kontrak belum punya sub-kegiatan</b> sehingga belum tersambung ke DPA — nama file SP-nya tidak memuat kode sub-kegiatan.
          Cara paling tepat: ganti nama file dengan kodenya lalu unggah ulang. Atau <button class="tombol kecil-btn" type="button" data-cocok>Pilih sub-kegiatannya</button></div>` : "";
        const tb = box.querySelector("[data-cocok]");
        if (tb) tb.onclick = () => cocokkan(tanpa, kegiatan);
      }
      async function cocokkan(tanpa, kegiatan) {
        const urut = kegiatan.filter((k) => App.kegBoleh(k)).sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }));
        const baris = tanpa.map((c) => ({ c }));
        const dlg = document.createElement("dialog");
        dlg.style.width = "min(1000px, calc(100vw - 24px))";
        dlg.innerHTML = `<div class="dialog-kepala">Pilih sub-kegiatan kontrak</div>
          <div class="dialog-isi" style="max-height:70vh"><p class="kecil">Pilih sub-kegiatan tiap kontrak sesuai dokumennya, lalu Simpan — Master Barang ikut disinkronkan. Ke depan beri nama file SP dengan kode sub-kegiatan agar langsung tepat.</p>
          <div class="tabel-bungkus"><table class="edit-item"><thead><tr><th>No. SP / Paket</th><th class="angka">Nilai (Rp)</th><th class="angka">Item</th><th style="width:360px">Sub-kegiatan</th></tr></thead><tbody>
          ${baris.map((b, i) => `<tr><td class="kecil"><b>${App.esc(b.c.noSp || "-")}</b><br>${App.esc(b.c.paket || "")}</td><td class="angka">${App.rp(b.c.nilai || 0)}</td><td class="angka">${(b.c.rincian || []).length}</td>
            <td><select data-i="${i}" style="width:100%"><option value="">— pilih sub-kegiatan —</option>${urut.map((k) => `<option value="${App.esc(k.id)}">${App.esc(((k.kode ? k.kode + " " : "") + k.nama).trim())}</option>`).join("")}</select>
</td></tr>`).join("")}
          </tbody></table></div></div>
          <div class="dialog-kaki"><span style="flex:1"></span><button class="tombol" type="button" data-tutup>Tutup</button><button class="tombol utama" type="button" data-ok>💾 Simpan</button></div>`;
        document.body.appendChild(dlg);
        dlg.addEventListener("close", () => dlg.remove());
        dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
        dlg.querySelector("[data-ok]").onclick = async (e) => {
          const p = App.pengguna || {}, o = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""), kini = new Date().toISOString();
          const ubah = [...dlg.querySelectorAll("select[data-i]")].filter((s) => s.value).map((s) => Object.assign({}, baris[Number(s.dataset.i)].c, { kegiatan: s.value, _oleh: o, _waktu: kini }));
          if (!ubah.length) return App.toast("Belum ada sub-kegiatan yang dipilih.");
          e.target.disabled = true;
          try {
            await App.db.simpanBanyak("kontrak", ubah);
            App.db.lupakan("kontrak");
            dlg.close();
            App.toast("✅ " + ubah.length + " kontrak tersambung ke sub-kegiatan. Menyinkronkan Master Barang…", 5000);
            if (App.imporBarangKontrak) await App.imporBarangKontrak({ tanpaSegar: true });
            tampilCocok();
          } catch (x) { e.target.disabled = false; App.toast("Gagal menyimpan: " + x.message, 7000); }
        };
        dlg.showModal();
      }
      /* Kelengkapan DPA tiap sub-kegiatan: sudah di-upload? semua barangnya terbaca (jumlah = pagu rekening)? */
      async function tampilLengkap() {
        const box = el.querySelector(".lengkap-dpa");
        if (!box) return;
        const T = App.K.tahun, keg = (await App.db.semuaLengkap("kegiatan").catch(() => [])).filter((k) => k.kode && (k.tahun == null || k.tahun == T) && App.kegBoleh(k))
          .sort((a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true }));
        if (!keg.length) { box.innerHTML = ""; return; }
        const nilai = (d, pagu, wajib) => {
          if (!d) return wajib ? { t: "❌ belum di-upload", s: 1 } : { t: "—", s: 0 };
          const kurang = App.cekRincianDpa(d).length, jml = (d.rekening || []).reduce((t, r) => t + (Number(r.jumlah) || 0), 0), beda = pagu != null && Math.abs(jml - pagu) >= 1;
          if (kurang || beda) return { t: `⚠ ${kurang ? kurang + " rekening belum terbaca lengkap" : "jumlah beda dengan pagu"} — upload ulang`, s: 1 };
          return { t: `✅ ${(d.rekening || []).length} rekening`, s: 0 };
        };
        const baris = keg.map((k) => {
          const RD = k.rincianDpa || {}, adaP = Number(k.paguPerubahan) > 0;
          const m = nilai(RD.murni, RD.murni ? k.paguMurni : null, Number(k.paguMurni) > 0), p = nilai(RD.perubahan, RD.perubahan ? k.paguPerubahan : null, adaP);
          if (RD.perubahan && !RD.perubahan.tanggal) { p.t += "<br>⚠ tanggal pengesahan kosong — upload ulang"; p.s = 1; }
          else if (RD.perubahan) p.t += `<div class="kecil">disahkan ${App.esc(RD.perubahan.tanggal.split("-").reverse().join("-"))}</div>`;
          return { k, m, p, s: m.s || p.s };
        });
        const n = baris.filter((b) => b.s).length;
        box.innerHTML = `<details class="kartu"${n ? " open" : ""}><summary style="cursor:pointer;font-weight:700">${n ? "⚠" : "✅"} Kelengkapan DPA ${App.esc(T)}: ${baris.length - n} dari ${baris.length} sub-kegiatan lengkap</summary>
          <p class="kecil">Lengkap = semua rekening masuk dan jumlah barangnya sama dengan pagu. ${n ? "Yang bertanda ❌ atau ⚠ cukup di-upload (ulang) file DPA Rincian Belanja-nya; data lama tidak perlu dihapus." : ""}</p>
          <div class="tabel-bungkus" style="max-height:420px;overflow:auto"><table><thead><tr><th>Sub-kegiatan</th><th>DPA</th><th>DPA Perubahan</th></tr></thead><tbody>
          ${baris.sort((a, b) => b.s - a.s).map((b) => `<tr><td>${App.esc(b.k.kode + " " + b.k.nama)}</td><td>${b.m.t}</td><td>${b.p.t}</td></tr>`).join("")}</tbody></table></div></details>`;
      }
      tampilCocok();
      tampilLengkap();

      const fFile = el.querySelector(".file-impor"), fFolder = el.querySelector(".folder-impor");
      el.querySelector("[data-pilih-file]").onclick = () => fFile.click();
      el.querySelector("[data-pilih-folder]").onclick = () => fFolder.click();
      fFile.onchange = async () => { const fs = [...fFile.files]; fFile.value = ""; if (fs.length) await proses(fs); };
      fFolder.onchange = async () => { const fs = [...fFolder.files]; fFolder.value = ""; if (fs.length) await proses(fs); };
      // ---------- DPA / DPA Perubahan → Sub-Kegiatan ----------
      let rencanaDpa = null;
      async function periksaDpa() {
        const wadah = el.querySelector(".hasil-periksa");
        const H = hasilDpa;
        const P = H.jenis === "DPA Perubahan";
        rencanaDpa = await rencanakanDpa(H);
        const tahun = rencanaDpa.tahun, baris = rencanaDpa.baris;
        const sM = H.sub.reduce((t, s) => t + (s.paguMurni || 0), 0);
        const sP = H.sub.reduce((t, s) => t + (s.paguPerubahan || 0), 0);
        const tp = H.totalProgram || [];
        const cek = (a, b) => (b == null ? "—" : Math.abs(a - b) < 1 ? "✅ cocok" : "⚠ beda " + App.rp(a - b));
        const bisa = App.bolehTulis("kegiatan");
        const pendek = (s) => String(s || "").replace(/^[\d.]+\s*/, "");

        wadah.innerHTML = `
          <div class="kartu"><h2>2. Pemeriksaan — ${App.esc(H.jenis)} · ${App.esc(H.namaFile)}</h2>
            <div class="tabel-bungkus"><table><tbody>
              <tr><td>Dokumen</td><td><b>${App.esc(H.jenis)}</b> · ${App.esc(H.nomor || "-")}</td></tr>
              <tr><td>Tahun anggaran</td><td>${App.esc(tahun)}${tahun != App.K.tahun ? ` <span class="pita" style="display:inline-block;margin:0;padding:2px 8px">berbeda dengan tahun aplikasi (${App.K.tahun}); data masuk ke tahun ${App.esc(tahun)}</span>` : ""}</td></tr>
              <tr><td>SKPD</td><td>${App.esc(H.skpd || "-")}</td></tr>
            </tbody></table></div>
            <div class="ringkas" style="margin-top:12px">
              <div class="kartu"><div class="kecil">Sub-kegiatan</div><div class="angka-besar">${App.rp(H.sub.length)}</div></div>
              <div class="kartu"><div class="kecil">${P ? "Pagu sebelum perubahan" : "Pagu DPA"}</div><div class="angka-besar">Rp ${App.rp(sM)}</div><div class="kecil">Total program: ${cek(sM, tp[0])}</div></div>
              ${P ? `<div class="kartu"><div class="kecil">Pagu setelah perubahan</div><div class="angka-besar">Rp ${App.rp(sP)}</div><div class="kecil">Total program: ${cek(sP, tp[1])}</div></div>` : ""}
              <div class="kartu"><div class="kecil">Baru / diperbarui</div><div class="angka-besar">${App.rp(baris.filter((b) => b._status === "Baru").length)} / ${App.rp(baris.filter((b) => b._status !== "Baru").length)}</div></div>
            </div>
            ${H.peringatan.length ? `<div class="pita" style="margin-top:12px"><b>Perlu dicek:</b><br>${H.peringatan.map(App.esc).join("<br>")}</div>` : ""}
            ${rencanaDpa.hapus.length ? `<div class="pita" style="margin-top:12px">🗑 <b>${rencanaDpa.hapus.length} sub-kegiatan dari impor sebelumnya akan dihapus</b> karena tidak ada di dokumen ini: ${rencanaDpa.hapus.map((k) => App.esc((k.kode || "") + " " + k.nama)).join("; ")}</div>` : ""}
            ${rencanaDpa.tertahan.length ? `<div class="pita" style="margin-top:12px">⚠ ${rencanaDpa.tertahan.length} sub-kegiatan lama tidak ada di dokumen ini tetapi <b>tetap disimpan</b> karena sudah dipakai di Barang Masuk/Kontrak: ${rencanaDpa.tertahan.map((k) => App.esc((k.kode || "") + " " + k.nama)).join("; ")}</div>` : ""}
          </div>
          <div class="kartu"><h2>3. Impor ke Sub-Kegiatan</h2>
            <p class="kecil">Sub-kegiatan yang sudah ada dicocokkan dengan <b>kode</b> (atau nama, bila belum berkode) lalu diperbarui — <b>tidak dobel</b>.
            Nama singkat yang sudah Anda isi tetap dipertahankan. ${P ? "Pagu murni diambil dari kolom <i>Sebelum</i>, pagu perubahan dari kolom <i>Setelah</i>." : "Pagu perubahan yang sudah ada (jika pernah impor DPA Perubahan) tidak diubah."}</p>
            <div class="baris-alat">${bisa ? `<button class="tombol utama" data-impor-dpa>⤒ Impor ${App.rp(baris.length)} sub-kegiatan</button>` : '<span class="pita">Peran Anda tidak boleh mengubah Sub-Kegiatan.</span>'}<span class="kecil status-impor"></span></div>
          </div>
          <div class="kartu"><h2>Isi dokumen (${App.rp(baris.length)} sub-kegiatan)</h2>
            <div class="tabel-bungkus" style="max-height:520px;overflow:auto"><table><thead><tr><th>No</th><th>Kode</th><th>Sub-kegiatan</th><th>Kegiatan</th><th>Sumber dana</th>
              <th class="angka">${P ? "Pagu sebelum" : "Pagu DPA"}</th>${P ? '<th class="angka">Pagu setelah</th><th class="angka">Selisih</th>' : ""}<th>Status</th></tr></thead><tbody>
              ${baris.map((b, i) => `<tr><td>${i + 1}</td><td>${App.esc(b.kode)}</td><td>${App.esc(b.nama)}</td><td class="kecil">${App.esc(pendek(b.kegiatan))}</td><td class="kecil">${App.esc(b.sumberDana || "")}</td>
                <td class="angka">${App.rp(b.paguMurni)}</td>${P ? `<td class="angka">${App.rp(b.paguPerubahan)}</td><td class="angka">${b.paguPerubahan - b.paguMurni ? App.rp(b.paguPerubahan - b.paguMurni) : ""}</td>` : ""}
                <td>${b._status}</td></tr>`).join("")}
            </tbody></table></div>
          </div>`;
        const t = wadah.querySelector("[data-impor-dpa]");
        if (t) t.onclick = () => imporDpa(t);
      }

      async function imporDpa(tombol) {
        if (!rencanaDpa || !rencanaDpa.baris.length) return;
        const H = hasilDpa;
        if (!confirm("Impor " + rencanaDpa.baris.length + " sub-kegiatan dari " + H.jenis + " ke menu Sub-Kegiatan?")) return;
        tombol.disabled = true;
        try {
          const data = await terapkanDpa(H, rencanaDpa);
          el.querySelector(".hasil-periksa").insertAdjacentHTML("afterbegin",
            `<div class="pita" style="background:var(--utama-lembut);border-color:var(--utama)">✅ <b>Impor selesai.</b> ${App.rp(data.length)} sub-kegiatan dari ${App.esc(H.jenis)} masuk ke
             <a href="#/kegiatan">Sub-Kegiatan</a> (tahun ${App.esc(rencanaDpa.tahun)}). Tip: isi <b>Nama singkat</b> (mis. “Logistik”) supaya pilihan di Barang Masuk &amp; Kontrak lebih ringkas.</div>`);
          App.toast("Impor DPA selesai.", 4000);
          window.scrollTo(0, 0);
        } catch (x) {
          console.error(x);
          tombol.disabled = false;
          App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin mengubah Sub-Kegiatan." : "Impor gagal: " + x.message, 8000);
        }
      }

      // Isian yang DITANYAKAN sebelum impor (pengguna memilih: pakai isi aplikasi atau isi file BMD):
      //  "kosong"    : file BMD kosong, di aplikasi terisi (mis. nomor seri)                        → bawaan: aplikasi
      //  "perbaikan" : diperbaiki di aplikasi (≠ KIB Awal upload sebelumnya), di BMD tidak berubah  → bawaan: aplikasi
      //  "keduanya"  : diperbaiki di aplikasi DAN di BMD juga berubah, isinya berbeda               → bawaan: BMD
      // Kode, register, harga, kualifikasi, ruang tetap mengikuti BMD. Keterangan & pemakai kosong di file tidak ditanyakan (tetap).
      const KUNCI_BMD = new Set(["id", "ruang", "ruangan", "ruangBmd", "kualifikasi", "kode", "register", "harga", "ket", "pemakai"]);
      const sNilai = (v) => String(v == null ? "" : v).replace(/\s+/g, "").toLowerCase();
      const jenisBeda = (key, fileV, lama) => {
        if (!lama || KUNCI_BMD.has(key) || fileV === undefined) return null;
        const app = lama[key];
        if (app == null || app === "" || sNilai(app) === sNilai(fileV)) return null;
        if (fileV == null || fileV === "") return "kosong";
        if (!lama._asli) return null;
        const asli = lama._asli[key];
        if (sNilai(app) === sNilai(asli)) return null;          // tidak diubah di aplikasi → perubahan BMD biasa
        return sNilai(fileV) === sNilai(asli) ? "perbaikan" : "keduanya";
      };
      const BAWAAN_PILIH = { kosong: "app", perbaikan: "app", keduanya: "bmd" };
      // Ruangan KIR: kode ruang dari BMD sering kurang tepat → barang baru ditampung dulu di ruangan khusus ini, lalu ditata di menu KIR
      const ID_DARI_KIB = "ruang_dari_kib";
      const RUANG_DARI_KIB = { id: ID_DARI_KIB, kode: "KIB", nama: "Dari KIB (belum ditata)", jenis: "Lainnya",
        ket: "Tempat sementara barang dari impor KIB BMD. Pindahkan ke ruangan sebenarnya lewat menu KIR (centang barang → pilih ruangan → Pindahkan)." };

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
        const dipakai = {};    // id → barang file yang sudah memakainya
        const perDasar = {};   // kode + register → barang file pertama dengan kode + register itu (untuk peringatan)
        for (const l of hasilBaca.lembar) {
          const k = l.def.koleksi;
          if (!perKoleksi[k]) {
            const lama = await App.db.semua(k).catch(() => []);
            perKoleksi[k] = { def: l.def, huruf: l.huruf, barang: [], lama: Object.fromEntries(lama.map((r) => [r.id, r])) };
          }
          const lamaK = perKoleksi[k].lama;
          l.barang.forEach((b) => {
            let dasar = "bmd_" + l.huruf + "_" + (b.kode ? idAman(b.kode) + "_" + (idAman(b.register) || "b" + b._baris) : idAman(l.sheet) + "_b" + b._baris);
            if (l.huruf === "B") dasar = "bmd_" + idAman(b.kode) + "_" + (idAman(b.register) || "baris" + b._baris);   // sama dengan impor sebelumnya
            const pemegangDasar = perDasar[dasar];
            // Penanda (id) barang harus tetap sama setiap impor ulang, walaupun posisi barisnya di file bergeser.
            // Kode + register bisa sama untuk dua barang berbeda (di BMD register Aset Lainnya / Ekstra dimulai lagi dari 0000001),
            // jadi barang yang sudah ada di aplikasi dicari menurut kualifikasi (+ tahun), bukan nomor baris.
            const kandidat = Object.keys(lamaK).filter((id) => (id === dasar || id.startsWith(dasar + "_")) && !dipakai[id]);
            const samaIsi = (a, c) => String(a == null ? "" : a).trim().toLowerCase() === String(c == null ? "" : c).trim().toLowerCase();
            let id = kandidat.find((x) => samaIsi(lamaK[x].kualifikasi, b.kualifikasi) && samaIsi(lamaK[x].tahun, b.tahun)) ||
              kandidat.find((x) => samaIsi(lamaK[x].kualifikasi, b.kualifikasi));
            if (!id && !dipakai[dasar]) id = dasar;
            // data lama tanpa/beda kualifikasi (impor versi awal): barang kedua tetap memakai penanda lamanya, utamakan tahun yang sama
            if (!id) { const sisa = kandidat.filter((x) => x !== dasar); id = sisa.find((x) => samaIsi(lamaK[x].tahun, b.tahun)) || sisa[0]; }
            if (!id) {
              // barang kedua dengan kode + register sama → penanda tetap menurut kualifikasi/tahun (bukan nomor baris)
              const kodeKual = ({ "Intra Accountable": "intra", "Ekstra Accountable": "ekstra", "Aset Lainnya": "lain" })[b.kualifikasi] || "";
              id = dasar + "_" + ([kodeKual, idAman(b.tahun)].filter(Boolean).join("_") || "b" + b._baris);
              if (dipakai[id]) id += "_" + b._baris;
            }
            if (pemegangDasar) {
              const lain = pemegangDasar;
              const ket = "Baris " + b._baris + " (" + b.nama + (b.register ? " reg. " + b.register : "") + (b.tahun ? ", " + b.tahun : "") + ") punya kode + register sama dengan " + lain.tempat + (lain.tahun ? " (" + lain.tahun + ")" : "");
              if (b.kualifikasi && lain.kualifikasi && b.kualifikasi !== lain.kualifikasi)
                (l.catatan = l.catatan || []).push(ket + ", tetapi beda kualifikasi (" + lain.kualifikasi + " vs " + b.kualifikasi + ") — barang berbeda, diimpor terpisah. Aman, tidak perlu diperbaiki.");
              else l.peringatan.push(ket + " — tetap diimpor sebagai baris terpisah, mohon dicek di BMD apakah registernya benar.");
            }
            dipakai[id] = { tempat: "sheet " + l.sheet + " baris " + b._baris, kualifikasi: b.kualifikasi, tahun: b.tahun };
            if (!perDasar[dasar]) perDasar[dasar] = dipakai[id];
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
        // Impor ulang = GANTI: data hasil impor sebelumnya yang tidak ada lagi di file ini dihapus (data input manual tidak disentuh).
        // KIB B per kualifikasi: hanya kualifikasi yang ada di file ini yang diganti.
        Object.values(perKoleksi).forEach((pk) => {
          const baruIds = new Set(pk.barang.map((b) => b._id));
          const kualFile = new Set(hasilBaca.lembar.filter((l) => l.def.koleksi === pk.def.koleksi).map((l) => l.kualifikasi).filter(Boolean));
          pk.hapus = Object.values(pk.lama).filter((r) => (r._impor || String(r.id).startsWith("bmd_")) && !baruIds.has(r.id) &&
            (!kualFile.size || !r.kualifikasi || kualFile.has(r.kualifikasi)));
        });
        // Barang yang di BMD berganti kode/register (mis. reklasifikasi) tampil sebagai 1 Baru + 1 Dihapus.
        // Pasangkan bila jelas barang yang sama: tahun + harga sama, dan nama / merk / nomor pabrik-rangka-mesin-polisi sama.
        // Data buatan aplikasi (ruangan, riwayat, pemegang) lalu dipindah ke penanda baru, bukan dihapus.
        const nrmP = (v) => String(v == null ? "" : v).trim().toLowerCase().replace(/\s+/g, "");
        const regSama = (a, c) => nrmP(a) === nrmP(c) || (/^\d+$/.test(nrmP(a)) && /^\d+$/.test(nrmP(c)) && Number(a) === Number(c));
        const miripBarang = (r, b) => {
          if (nrmP(r.tahun) !== nrmP(b.tahun) || Math.abs((Number(r.harga) || 0) - (Number(b.harga) || 0)) >= 1) return false;
          return ["nama", "merk", "noPabrik", "noRangka", "noMesin", "noPolisi", "noBpkb"].some((k) => nrmP(r[k]) && nrmP(r[k]) === nrmP(b[k]));
        };
        Object.values(perKoleksi).forEach((pk) => {
          const baruList = pk.barang.filter((b) => !pk.lama[b._id]);
          const terpakai = new Set();
          pk.pindah = [];
          pk.hapus = pk.hapus.filter((r) => {
            let c = baruList.filter((b) => !terpakai.has(b._id) && miripBarang(r, b));
            if (c.length > 1) { const c2 = c.filter((b) => regSama(b.register, r.register)); if (c2.length) c = c2; }
            if (c.length > 1) { const c2 = c.filter((b) => nrmP(b.kode) === nrmP(r.kode)); if (c2.length) c = c2; }
            if (c.length > 1) { const c2 = c.filter((b) => nrmP(b.nama) === nrmP(r.nama) && nrmP(b.merk) === nrmP(r.merk)); if (c2.length) c = c2; }
            if (c.length !== 1) return true;   // tidak pasti → tetap di daftar Dihapus
            terpakai.add(c[0]._id);
            c[0]._pindahDari = r;
            pk.pindah.push({ lama: r, file: c[0] });
            return false;
          });
        });
        const pindahList = Object.values(perKoleksi).flatMap((pk) => pk.pindah);
        const totalHapus = Object.values(perKoleksi).reduce((s, pk) => s + pk.hapus.length, 0);
        // Barang yang dulu diinput manual (+ Tambah) padahal ada di file BMD → akan dobel. Dicocokkan menurut
        // kode + register; bila register kosong: kode (atau nama) + tahun + harga. Satu barang file hanya untuk satu barang manual.
        const nrm = (v) => String(v == null ? "" : v).trim().toLowerCase();
        const sReg = (a, c) => nrm(a) === nrm(c) || (/^\d+$/.test(nrm(a)) && /^\d+$/.test(nrm(c)) && Number(a) === Number(c));
        const cocokManual = (r, b) => {
          const tahunHarga = nrm(r.tahun) === nrm(b.tahun) && Math.abs((Number(r.harga) || 0) - (Number(b.harga) || 0)) < 1;
          if (nrm(r.kode) && nrm(b.kode)) return nrm(r.kode) === nrm(b.kode) && (nrm(r.register) && nrm(b.register) ? sReg(r.register, b.register) : tahunHarga);
          return !nrm(r.kode) && nrm(r.nama) !== "" && nrm(r.nama) === nrm(b.nama) && tahunHarga;
        };
        Object.values(perKoleksi).forEach((pk) => {
          const terpakai = new Set();
          pk.dobelManual = Object.values(pk.lama).filter((r) => !r._impor && !String(r.id).startsWith("bmd_")).map((r) => {
            const c = pk.barang.filter((b) => !terpakai.has(b._id) && cocokManual(r, b));
            const b = c.find((x) => nrm(x.tahun) === nrm(r.tahun)) || c[0];
            if (!b) return null;
            terpakai.add(b._id);
            return { manual: r, file: b };
          }).filter(Boolean);
        });
        const dobelManual = Object.values(perKoleksi).flatMap((pk) => pk.dobelManual);
        // barang input manual yang TIDAK ada di file → mungkin belum didaftarkan di aplikasi aset (BMD)
        const manualSaja = Object.values(perKoleksi).flatMap((pk) => Object.values(pk.lama).filter((r) => !r._impor && !String(r.id).startsWith("bmd_") && !pk.dobelManual.some((p) => p.manual.id === r.id)));
        // barang yang akan dihapus tetapi masih tercatat di Pemegang Barang (status Aktif)
        const rekamPmg = await App.db.semua("pemegang").catch(() => []);
        const pegangAktif = (id) => rekamPmg.find((r) => r.barangId === id && r.status === "Aktif");
        const hapusDipegang = Object.values(perKoleksi).flatMap((pk) => pk.hapus.filter((r) => pegangAktif(r.id)).map((r) => ({ r, p: pegangAktif(r.id) })));
        rencana = { semua, perKoleksi, ruangInfo, ttd, totalHapus, dobelManual, pindahList };

        // ---- Perbandingan isi file dengan data yang sekarang ada di aplikasi: Baru / Berubah / Sama / Dihapus ----
        const labelKol = (modul, key) => ({ ruang: "Kode ruang (BMD)", kualifikasi: "Kualifikasi" })[key] ||
          (((App.modul[modul] || {}).kolom || []).find((k) => k.key === key) || {}).label || key;
        const teksNilai = (key, v) => (v == null || v === "" ? "–" : key === "harga" || key === "luas" || key === "luasLantai" || key === "luasTanah" ? App.rp(v) : String(v));
        const samaNilai = (a, b) => {
          const x = a == null ? "" : String(a).trim(), y = b == null ? "" : String(b).trim();
          if (x === y) return true;
          if (x.replace(/\s+/g, "") === y.replace(/\s+/g, "")) return true;   // beda spasi saja (mis. hasil baca PDF) = sama
          const nx = Number(x), ny = Number(y);
          return x !== "" && y !== "" && !isNaN(nx) && !isNaN(ny) && Math.abs(nx - ny) < 0.005;
        };
        semua.forEach((x) => {
          const pk = perKoleksi[x._koleksi], lama = pk.lama[x._id] || x._pindahDari;
          x._pilih = [];
          if (!lama) { x._banding = "Baru"; x._ubah = []; return; }
          const ubah = [];
          pk.def.kolom.forEach(([key]) => {
            if (key === "ruang") { if (lama.ruangBmd !== undefined && !samaNilai(x.ruang, lama.ruangBmd)) ubah.push({ key, lama: lama.ruangBmd, baru: x.ruang }); return; }
            if (x[key] === undefined) return;
            if ((key === "ket" || key === "pemakai") && (x[key] == null || x[key] === "")) return;   // isian kosong di file tidak menghapus isian aplikasi
            const j = jenisBeda(key, x[key], lama);
            if (j) { x._pilih.push({ key, jenis: j, app: lama[key], file: x[key], label: labelKol(pk.def.modul, key) }); ubah.push({ key, lama: lama[key], baru: x[key], tanya: true }); return; }
            if (!samaNilai(x[key], lama[key])) ubah.push({ key, lama: lama[key], baru: x[key] });
          });
          if (x._huruf === "B" && lama.kualifikasi && !samaNilai(x.kualifikasi, lama.kualifikasi)) ubah.push({ key: "kualifikasi", lama: lama.kualifikasi, baru: x.kualifikasi });
          x._ubah = ubah.map((u) => Object.assign(u, { label: labelKol(pk.def.modul, u.key) }));
          x._banding = ubah.length ? "Berubah" : "Sama";
        });
        // ---- Ruangan KIR: barang baru / belum ditempatkan / ruangannya masih hasil kode BMD (belum pernah dipindah di KIR) ----
        const ruangDariBmd = (l) => { if (!l.ruangBmd) return ""; const r = ruangan.find((x) => samaKode(x.kode, l.ruangBmd || "")); return r ? r.id : ""; };
        const belumDitata = (l) => !!l && !!l.ruangan && l.ruangan !== ID_DARI_KIB && l.ruangan === ruangDariBmd(l) && !(Array.isArray(l.riwayatRuang) && l.riwayatRuang.length);
        const lamaDari = (x) => perKoleksi[x._koleksi].lama[x._id] || x._pindahDari;
        const kirBarang = semua.filter((x) => JENIS[x._huruf].ruang && !(x._huruf === "B" && App.adalahKendaraan(x)));   // kendaraan dinas tidak masuk KIR
        const nKirBaru = kirBarang.filter((x) => !lamaDari(x)).length;
        const nKirKosong = kirBarang.filter((x) => { const l = lamaDari(x); return l && !l.ruangan; }).length;
        const nKirBelumTata = kirBarang.filter((x) => belumDitata(lamaDari(x))).length;
        const nKirBedaBmd = kirBarang.filter((x) => { const l = lamaDari(x); return l && l.ruangan && !samaKode(x.ruang || "", l.ruangBmd || ""); }).length;
        Object.assign(rencana, { belumDitata, nKirBaru, nKirKosong });
        const modeRuangAwal = "kib";
        const kartuRuang = !kirBarang.length ? "" : `
            <div style="border:1px solid var(--garis);border-radius:8px;padding:10px 12px;margin:0 0 12px;max-width:760px">
              <b>🏠 Ruangan di KIR</b> <span class="kecil">— kode ruang dari BMD sering kurang tepat; pilih cara menempatkan barang:</span>
              <label class="centang" style="margin-top:6px"><input type="radio" name="mode-ruang" value="kib"${modeRuangAwal === "kib" ? " checked" : ""}><span><b>Masukkan dulu ke ruangan khusus “${RUANG_DARI_KIB.nama}”</b> (disarankan)
                <span class="kecil">${App.rp(nKirBaru + nKirKosong)} barang baru / belum ditempatkan masuk ke ruangan ini. Ruangan barang yang sudah ada di aplikasi <b>tidak diubah</b>.
                Setelah impor, buka menu KIR → “${RUANG_DARI_KIB.nama}”, centang barangnya, pilih ruangan sebenarnya, lalu Pindahkan.</span></span></label>
              ${nKirBelumTata ? `<label class="centang" style="margin-left:26px"><input type="checkbox" class="pindah-belum-tata"><span>Pindahkan juga <b>${App.rp(nKirBelumTata)} barang lama</b> yang ruangannya masih mengikuti kode BMD (belum pernah dipindah di KIR) ke “${RUANG_DARI_KIB.nama}”
                <span class="kecil">Centang bila ingin menata ulang KIR dari awal.</span></span></label>` : ""}
              <label class="centang" style="margin-top:6px"><input type="radio" name="mode-ruang" value="bmd"${modeRuangAwal === "bmd" ? " checked" : ""}><span><b>Ikuti kode ruang BMD</b>
                <span class="kecil">Ruangan dibuat otomatis (“Ruang 013”, …) dan ruangan barang diperbarui sesuai BMD${nKirBedaBmd ? ` (${App.rp(nKirBedaBmd)} barang kode ruangnya berbeda dari BMD sebelumnya)` : ""}.
                Barang yang sudah dipindah di aplikasi tetap di ruangannya bila “Pertahankan …” di bawah dicentang.</span></span></label>
            </div>`;
        const dihapusList =Object.values(perKoleksi).flatMap((pk) => pk.hapus.map((r) => Object.assign({}, r, { _huruf: pk.huruf, _banding: "Dihapus", _ubah: [], ruang: r.ruangBmd || "" })));
        const daftarBanding = semua.concat(dihapusList);
        const nB = (s) => daftarBanding.filter((x) => x._banding === s).length;
        const teksUbah = (x) => x._ubah.map((u) => u.label + ": " + teksNilai(u.key, u.lama) + " → " + teksNilai(u.key, u.baru) + (u.tanya ? " (dipilih sebelum impor)" : "")).join("; ");
        // isian yang ditanyakan: aplikasi vs file BMD
        const daftarTanya = semua.flatMap((x) => (x._pilih || []).map((p) => Object.assign({ x }, p)));
        const KET_JENIS = { kosong: "kosong di file BMD", perbaikan: "diperbaiki di aplikasi, BMD tidak berubah", keduanya: "diperbaiki di aplikasi dan BMD juga berubah" };
        const kartuTanya = !daftarTanya.length ? "" : `
          <div class="kartu kartu-tanya"><h2>❓ Isian yang berbeda antara aplikasi dan file BMD (${App.rp(daftarTanya.length)})</h2>
            <p class="kecil">Isian di bawah ini pernah diisi / diperbaiki di aplikasi (mis. lewat KIB B atau Pemegang Barang → ✏️ Ubah data) dan berbeda dengan file BMD.
              Pilih yang dipakai untuk setiap isian. Kode barang, register, harga, dan kualifikasi selalu mengikuti BMD.</p>
            <div class="baris-alat">
              <button type="button" class="tombol" data-tanya-semua="app">Semua pakai isi aplikasi</button>
              <button type="button" class="tombol" data-tanya-semua="bmd">Semua pakai isi BMD</button>
              <button type="button" class="tombol" data-tanya-semua="awal">Kembalikan pilihan bawaan</button>
              <span class="kecil">Bawaan: isi aplikasi, kecuali bila BMD juga mengubah isian itu (bawaan isi BMD).</span>
            </div>
            <div class="tabel-bungkus" style="max-height:360px;overflow:auto"><table><thead><tr><th>No</th><th>Kode barang · Reg.</th><th>Nama barang</th><th>Isian</th><th>Isi di aplikasi</th><th>Isi file BMD</th><th>Dipakai</th></tr></thead><tbody>
              ${daftarTanya.map((t, i) => `<tr><td>${i + 1}</td><td style="white-space:nowrap">${App.esc(t.x.kode || "")}<br><span class="kecil">Reg. ${App.esc(t.x.register || "")}</span></td><td>${App.esc(t.x.nama || "")}</td>
                <td><b>${App.esc(t.label)}</b><br><span class="kecil">${KET_JENIS[t.jenis]}</span></td>
                <td style="color:var(--utama)">${App.esc(teksNilai(t.key, t.app))}</td><td style="color:var(--bahaya)">${App.esc(teksNilai(t.key, t.file))}</td>
                <td><select class="pilih-isian" data-id="${App.esc(t.x._id)}" data-key="${App.esc(t.key)}" data-awal="${BAWAAN_PILIH[t.jenis]}">
                  <option value="app"${BAWAAN_PILIH[t.jenis] === "app" ? " selected" : ""}>Isi aplikasi</option><option value="bmd"${BAWAAN_PILIH[t.jenis] === "bmd" ? " selected" : ""}>Isi BMD</option></select></td></tr>`).join("")}
            </tbody></table></div>
          </div>`;

        const bisa = (modul) => App.bolehTulis(modul);
        const tabelLembar = hasilBaca.lembar.map((l) => {
          const tot = l.barang.reduce((s, b) => s + (b.harga || 0), 0);
          const cocok = l.jumlahFile == null ? (l.barang.length ? "—" : "NIHIL") : Math.abs(tot - l.jumlahFile) < 1 ? "✅ cocok" : "⚠ beda " + App.rp(tot - l.jumlahFile);
          return `<tr><td>${App.esc(l.sheet)}</td><td><b>KIB ${l.huruf}</b> → ${App.esc(judulMenu(l.def.modul))}</td><td>${App.esc(l.kualifikasi || "-")}</td>
            <td class="angka">${App.rp(l.barang.length)}</td><td class="angka">${App.rp(tot)}</td><td class="angka">${l.jumlahFile == null ? "-" : App.rp(l.jumlahFile)}</td><td>${cocok}</td></tr>`;
        }).join("");
        const peringatan = hasilBaca.lembar.flatMap((l) => l.peringatan.map((p) => l.sheet + ": " + p));
        const catatanAman = hasilBaca.lembar.flatMap((l) => (l.catatan || []).map((p) => l.sheet + ": " + p));
        const totalSemua = semua.reduce((s, b) => s + (b.harga || 0), 0);
        const tujuan = Object.values(perKoleksi).filter((p) => p.barang.length);
        const tanpaIzin = tujuan.filter((p) => !bisa(p.def.modul)).map((p) => judulMenu(p.def.modul));
        const tanpaKetB = /\.xlsx?$/i.test(hasilBaca.namaFile || "") && hasilBaca.lembar.some((l) => l.huruf === "B" && l.barang.length) &&
          !hasilBaca.lembar.some((l) => l.huruf === "B" && l.barang.some((b) => b.ket));

        wadah.innerHTML = `
          <div class="kartu"><h2>2. Pemeriksaan — ${App.esc(hasilBaca.namaFile)}</h2>
            <div class="pita" style="background:var(--utama-lembut);border-color:var(--utama);margin-bottom:12px">👉 <b>Langkah singkat:</b>
              cek angka <b>Jumlah barang</b> dan <b>Total harga</b> di bawah sudah sama dengan file BMD (kolom Pencocokan “✅ cocok”),
              lalu gulir ke bagian <b>3. Impor</b> dan klik tombol <b>⤒ Impor</b>. Pilihan-pilihan lain <b>biarkan seperti bawaan</b>; penjelasan panjang di bawah hanya untuk dicek bila perlu.
              ${tanpaKetB ? `<br>ℹ️ File <b>Excel</b> KIB B dari BMD memang <b>tidak memuat kolom Keterangan</b>. Sesudah impor Excel ini, unggah juga <b>PDF KIB B</b> (tanggal yang sama) supaya Keterangan ikut masuk.` : ""}</div>
            <div class="ringkas">
              <div class="kartu"><div class="kecil">Jumlah barang</div><div class="angka-besar">${App.rp(semua.length)}</div></div>
              <div class="kartu"><div class="kecil">Total harga</div><div class="angka-besar">Rp ${App.rp(totalSemua)}</div></div>
              <div class="kartu"><div class="kecil">🆕 Baru · ✏️ Berubah · ＝ Sama · 🗑 Dihapus</div><div class="angka-besar">${App.rp(nB("Baru"))} · ${App.rp(nB("Berubah"))} · ${App.rp(nB("Sama"))} · ${App.rp(nB("Dihapus"))}</div></div>
            </div>
            <div class="tabel-bungkus"><table><thead><tr><th>Sheet</th><th>Jenis → masuk ke menu</th><th>Kualifikasi</th><th class="angka">Barang</th><th class="angka">Total dihitung</th><th class="angka">Baris "Jumlah" di file</th><th>Pencocokan</th></tr></thead>
              <tbody>${tabelLembar}</tbody></table></div>
            ${peringatan.length ? `<div class="pita" style="margin-top:12px"><b>Perlu dicek (${peringatan.length}):</b><br>${peringatan.slice(0, 15).map(App.esc).join("<br>")}${peringatan.length > 15 ? "<br>…" : ""}</div>` : ""}
            ${catatanAman.length ? `<div class="pita" style="margin-top:12px;background:var(--utama-lembut);border-color:var(--utama)">ℹ️ <b>Catatan (${catatanAman.length}) — aman:</b><br>${catatanAman.slice(0, 15).map(App.esc).join("<br>")}${catatanAman.length > 15 ? "<br>…" : ""}</div>` : ""}
            ${tanpaIzin.length ? `<div class="pita" style="margin-top:12px">Peran Anda tidak boleh mengubah: ${tanpaIzin.map(App.esc).join(", ")}. Bagian itu tidak akan diimpor.</div>` : ""}
            ${pindahList.length ? `<div class="pita" style="margin-top:12px;background:var(--utama-lembut);border-color:var(--utama)">🔁 <b>${App.rp(pindahList.length)} barang berganti kode/register di BMD</b> — dikenali sebagai barang yang sama (tahun, harga, dan nama/merk/nomor sama).
              Ruangan, riwayat, keterangan, dan data Pemegang Barang-nya dipindah ke kode baru, tidak dihapus:
              <br><span class="kecil">${pindahList.slice(0, 20).map((p) => App.esc((p.file.nama || "") + " (" + (p.file.tahun || "") + "): " + [p.lama.kode, p.lama.register].filter(Boolean).join(" reg. ") + " → " + [p.file.kode, p.file.register].filter(Boolean).join(" reg. "))).join("<br>")}${pindahList.length > 20 ? "<br>…" : ""}</span></div>` : ""}
            ${rencana.totalHapus ? `<div class="pita" style="margin-top:12px">🗑 <b>${App.rp(rencana.totalHapus)} data hasil impor sebelumnya tidak ada lagi di file ini</b> (mis. sudah dihapuskan/dimutasi di BMD).
              Daftar lengkapnya ada di tabel <b>Perbandingan</b> di bawah (pilih “🗑 Dihapus”). Pilihan hapus/simpan ada di bagian <b>3. Impor</b>.
              ${hapusDipegang.length ? `<br><b>⚠ ${hapusDipegang.length} di antaranya masih tercatat dipegang pegawai:</b><br><span class="kecil">${hapusDipegang.slice(0, 15).map((x) => App.esc([x.r.nama, x.r.kode, x.r.register && "reg. " + x.r.register, x.r.tahun].filter(Boolean).join(" · ") + " — " + (x.p.nama || ""))).join("<br>")}</span>
                <br><span class="kecil">Bila barang itu memang sudah tidak ada, catat pengembaliannya di menu Pemegang Barang (↩️ Kembalikan).</span>` : ""}</div>` : ""}
            ${dobelManual.length ? `<div class="pita" style="margin-top:12px">⚠ <b>${App.rp(dobelManual.length)} barang yang dulu diinput manual sama dengan barang di file ini</b> (akan dobel bila dibiarkan):
              <div class="tabel-bungkus" style="max-height:260px;overflow:auto;margin-top:6px"><table><thead><tr><th>Input manual di aplikasi</th><th>Barang di file BMD</th></tr></thead><tbody>
              ${dobelManual.map((p) => `<tr><td>${App.esc([p.manual.nama, p.manual.kode, p.manual.register && "reg. " + p.manual.register, p.manual.tahun, p.manual.harga != null && p.manual.harga !== "" ? "Rp " + App.rp(p.manual.harga) : ""].filter(Boolean).join(" · "))}</td>
                <td>${App.esc([p.file.nama, p.file.kode, p.file.register && "reg. " + p.file.register, p.file.tahun, "Rp " + App.rp(p.file.harga || 0), p.file._sheet].filter(Boolean).join(" · "))}</td></tr>`).join("")}
              </tbody></table></div></div>` : ""}
            ${manualSaja.length ? `<div class="pita" style="margin-top:12px">ℹ️ <b>${App.rp(manualSaja.length)} barang input manual tidak ada di file ini</b> — tetap disimpan (tidak dihapus). Bila memang milik kantor, daftarkan juga di aplikasi aset:
              <br><span class="kecil">${manualSaja.slice(0, 20).map((r) => App.esc([r.nama, r.kode, r.tahun, r.harga ? "Rp " + App.rp(r.harga) : ""].filter(Boolean).join(" · "))).join("<br>")}${manualSaja.length > 20 ? "<br>…" : ""}</span></div>` : ""}
          </div>
          <div class="kartu"><h2>Ikut terisi</h2>
            <div class="tabel-bungkus"><table><thead><tr><th>Menu</th><th>Isi dari file</th><th>Keterangan</th></tr></thead><tbody>
              ${ruangInfo.map((r) => `<tr><td>Daftar Ruangan (KIR)</td><td>Kode ruang <b>${App.esc(r.kode)}</b> · ${r.jumlah} barang</td><td>${r.ruangan ? "✅ sudah ada: " + App.esc(r.ruangan.nama) : "➕ akan dibuat “Ruang " + App.esc(r.kode) + "” — hanya bila memilih “Ikuti kode ruang BMD”"}</td></tr>`).join("")}
              ${semua.some((b) => JENIS[b._huruf].ruang && !b.ruang) ? `<tr><td>KIR</td><td>${semua.filter((b) => JENIS[b._huruf].ruang && !b.ruang).length} barang tanpa kode ruang</td><td>Tampil di “Belum ditempatkan”</td></tr>` : ""}
              ${ttd.map((t) => `<tr><td>Penandatangan</td><td><b>${App.esc(t.nama)}</b> · NIP ${App.esc(t.nip)}<br><span class="kecil">${App.esc(t.jabatan)}</span></td><td>${t.sudahAda ? "✅ sudah ada" : "➕ akan ditambahkan sebagai <b>" + App.esc(t.peran) + "</b>"}</td></tr>`).join("")}
            </tbody></table></div>
          </div>
          ${kartuTanya}
          <div class="kartu"><h2>3. Impor</h2>
            ${daftarTanya.length ? `<p class="kecil">❓ ${App.rp(daftarTanya.length)} isian yang berbeda antara aplikasi dan BMD mengikuti pilihan Anda di atas.</p>` : ""}
            ${kartuRuang}
            <label class="centang" style="max-width:640px"><input type="checkbox" class="pertahankan" checked><span><b>Pertahankan ruangan, kondisi, dan keterangan yang sudah diubah di aplikasi</b>
              <span class="kecil">Berlaku untuk barang yang sudah pernah diimpor lalu diubah lewat KIB/KIR. Isian yang ditanyakan di bagian ❓ tetap mengikuti pilihan Anda di sana.</span></span></label>
            ${rencana.totalHapus ? `<label class="centang" style="max-width:640px;margin-top:8px"><input type="checkbox" class="hapus-hilang" checked><span><b>Hapus ${App.rp(rencana.totalHapus)} barang yang tidak ada lagi di file</b>
              <span class="kecil">Hilangkan centang bila file ini belum lengkap atau Anda ragu — barang itu tetap disimpan dan bisa dicek dulu.</span></span></label>` : ""}
            ${dobelManual.length ? `<label class="centang" style="max-width:640px;margin-top:8px"><input type="checkbox" class="hapus-dobel" checked><span><b>Gabungkan ${App.rp(dobelManual.length)} barang input manual yang dobel</b>
              <span class="kecil">Baris manual dihapus dan diganti barang dari file. Ruangan, pemakai, keterangan, dan data Pemegang Barang-nya dipindah ke barang dari file, jadi tidak ada yang hilang.</span></span></label>` : ""}
            <div class="baris-alat" style="margin-top:12px">
              ${tujuan.some((p) => bisa(p.def.modul)) ? `<button class="tombol utama" data-impor>⤒ Impor ${App.rp(semua.length)} barang</button>` : ""}
              <span class="kecil status-impor"></span></div>
          </div>
          <div class="kartu banding-kib"><h2>Perbandingan isi file dengan data sekarang (${App.rp(daftarBanding.length)} baris)</h2>
            <p class="kecil">Setiap baris file dicocokkan dengan data di aplikasi berdasarkan kode barang + register. <b>Berubah</b> menampilkan isian yang berbeda (lama → baru).
              Bila pilihan “Pertahankan …” di atas dicentang, ruangan/kondisi/keterangan yang sudah diubah di aplikasi tetap dipakai walaupun tercantum berubah di sini.</p>
            <div class="baris-alat">
              ${[["", "Semua", daftarBanding.length], ["Baru", "🆕 Baru", nB("Baru")], ["Berubah", "✏️ Berubah", nB("Berubah")], ["Sama", "＝ Sama", nB("Sama")], ["Dihapus", "🗑 Dihapus", nB("Dihapus")]]
                .map(([v, l, n]) => `<button type="button" class="tombol${v === "" ? " utama" : ""}" data-banding="${v}">${l} (${App.rp(n)})</button>`).join("")}
              <input type="search" class="cari-banding" placeholder="Cari nama / kode / register…">
              <button type="button" class="tombol" data-excel-banding>⤓ Excel perbandingan</button>
            </div>
            <div class="tabel-bungkus" style="max-height:520px;overflow:auto"><table><thead><tr><th>No</th><th>Status</th><th>KIB</th><th>Kualifikasi</th><th>Kode barang</th><th>Register</th><th>Nama barang</th><th>Tahun</th><th>Ruang</th><th>Kondisi</th><th class="angka">Harga</th><th>Perubahan (lama → baru)</th></tr></thead>
              <tbody class="isi-banding"></tbody></table></div>
          </div>`;
        const tb = wadah.querySelector("[data-impor]");
        if (tb) tb.onclick = () => impor(tb);
        wadah.querySelectorAll("[data-tanya-semua]").forEach((t) => (t.onclick = () => {
          wadah.querySelectorAll(".pilih-isian").forEach((s) => (s.value = t.dataset.tanyaSemua === "awal" ? s.dataset.awal : t.dataset.tanyaSemua));
        }));

        const IKON_B = { Baru: "🆕", Berubah: "✏️", Sama: "＝", Dihapus: "🗑" };
        const stB = { status: "", cari: "" };
        const tersaring = () => {
          const kata = stB.cari.toLowerCase().split(/\s+/).filter(Boolean);
          return daftarBanding.filter((x) => (!stB.status || x._banding === stB.status) &&
            (!kata.length || kata.every((w) => [x.nama, x.kode, x.register, x.ruang, x.merk].join(" ").toLowerCase().includes(w))));
        };
        const gambarBanding = () => {
          const rows = tersaring();
          wadah.querySelector(".isi-banding").innerHTML = rows.length ? rows.map((b, i) => `<tr class="${b._banding === "Dihapus" ? "dibuang" : ""}"><td>${i + 1}</td><td style="white-space:nowrap">${IKON_B[b._banding]} ${b._banding}</td>
            <td>${b._huruf}</td><td>${App.esc(b.kualifikasi || "")}</td><td>${App.esc(b.kode)}</td><td>${App.esc(b.register)}</td><td>${App.esc(b.nama)}</td>
            <td>${App.esc(b.tahun)}</td><td>${App.esc(b.ruang || "")}</td><td>${App.esc(b.kondisi)}</td><td class="angka">${App.rp(b.harga)}</td>
            <td class="kecil">${b._ubah.map((u) => `<div>${u.tanya ? "❓ " : ""}<b>${App.esc(u.label)}</b>: <span style="color:var(--bahaya)">${App.esc(teksNilai(u.key, u.lama))}</span> → <span style="color:var(--utama)">${App.esc(teksNilai(u.key, u.baru))}</span>${u.tanya ? ' <span class="kecil">(pilih di bagian ❓)</span>' : ""}</div>`).join("")}</td></tr>`).join("")
            : '<tr><td colspan="12" class="kosong">Tidak ada baris.</td></tr>';
        };
        wadah.querySelectorAll("[data-banding]").forEach((t) => (t.onclick = () => {
          stB.status = t.dataset.banding;
          wadah.querySelectorAll("[data-banding]").forEach((x) => x.classList.toggle("utama", x === t));
          gambarBanding();
        }));
        wadah.querySelector(".cari-banding").oninput = (e) => { stB.cari = e.target.value; gambarBanding(); };
        wadah.querySelector("[data-excel-banding]").onclick = () => App.keExcel("Perbandingan KIB - " + hasilBaca.namaFile.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]/g, " ") + ".xlsx", [{
          nama: "Perbandingan",
          baris: [["No", "Status", "KIB", "Kualifikasi", "Kode barang", "Register", "Nama barang", "Tahun", "Ruang (BMD)", "Kondisi", "Harga", "Perubahan (lama → baru)"]]
            .concat(tersaring().map((b, i) => [i + 1, b._banding, "KIB " + b._huruf, b.kualifikasi || "", b.kode || "", b.register || "", b.nama || "", b.tahun || "", b.ruang || "", b.kondisi || "", Number(b.harga) || 0, teksUbah(b)])),
          lebar: [5, 10, 8, 18, 22, 10, 36, 8, 12, 12, 16, 70],
        }]).catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
        gambarBanding();
      }

      async function impor(tombol) {
        if (!rencana || !rencana.semua.length) return;
        const tujuan = Object.entries(rencana.perKoleksi).filter(([, p]) => p.barang.length && App.bolehTulis(p.def.modul));
        const nDobel = (el.querySelector(".hapus-dobel") || {}).checked ? rencana.dobelManual.length : 0;
        if (!confirm("Impor " + tujuan.reduce((s, [, p]) => s + p.barang.length, 0) + " barang ke " + tujuan.map(([, p]) => judulMenu(p.def.modul)).join(", ") + "?" +
          (nDobel ? "\n\n" + nDobel + " barang input manual yang dobel akan digabung ke barang dari file." : ""))) return;
        tombol.disabled = true;
        const status = (t) => (el.querySelector(".status-impor").textContent = t);
        const hasilMenu = [];
        try {
          // 1) ruangan untuk KIR: ruangan khusus "Dari KIB" (disarankan) atau ruangan menurut kode BMD
          const modeRuang = (el.querySelector('input[name="mode-ruang"]:checked') || {}).value || "kib";
          const pindahBelumTata = modeRuang === "kib" && !!(el.querySelector(".pindah-belum-tata") || {}).checked;
          let baruRuang = [];
          if (App.bolehTulis("ruangan")) {
            status("Menyiapkan ruangan…");
            const adaRuang = await App.db.semua("ruangan").catch(() => []);
            if (modeRuang === "bmd") baruRuang = rencana.ruangInfo.filter((r) => !r.ruangan).map((r) => ({
              id: "ruang_" + idAman(r.kode), kode: r.kode, nama: "Ruang " + r.kode, jenis: "Lainnya",
              ket: "Dibuat otomatis dari impor BMD — silakan ganti nama ruangannya",
            }));
            else if ((rencana.nKirBaru || rencana.nKirKosong || pindahBelumTata) && !App.ruangPemisah(adaRuang) && !adaRuang.some((r) => r.id === ID_DARI_KIB)) baruRuang = [Object.assign({}, RUANG_DARI_KIB)];
            if (baruRuang.length) await App.db.simpanBanyak("ruangan", baruRuang, { aksi: "Impor KIB", ket: "ruangan baru dari " + hasilBaca.namaFile });
          }
          const ruangan = await App.db.semua("ruangan").catch(() => []);
          // ruangan pemisah buatan pengguna didahulukan; bila tidak ada baru memakai "Dari KIB (belum ditata)"
          const tampung = App.ruangPemisah(ruangan) || ruangan.find((r) => r.id === ID_DARI_KIB);
          const keDariKib = tampung ? tampung.id : "";
          let nMasukKib = 0;
          const idRuang = (kode) => { if (!kode) return ""; const r = ruangan.find((x) => String(x.kode).trim() === kode) || ruangan.find((x) => /^\d+$/.test(x.kode) && /^\d+$/.test(kode) && Number(x.kode) === Number(kode)); return r ? r.id : ""; };

          // 2) barang ke masing-masing menu KIB
          const pertahankan = el.querySelector(".pertahankan").checked;
          const p = App.pengguna || {};
          const oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : "");
          const kini = new Date().toISOString();
          let dipertahankan = 0, nPakaiApp = 0, nPakaiBmd = 0;
          const pilihanIsian = new Map([...el.querySelectorAll(".pilih-isian")].map((s) => [s.dataset.id + "|" + s.dataset.key, s.value]));
          // gabungkan barang input manual yang dobel (bila dicentang): data Pemegang Barang ikut dipindah ke barang dari file
          const hapusDobel = !!(el.querySelector(".hapus-dobel") || {}).checked && rencana.dobelManual.length > 0;
          const hapusHilang = !el.querySelector(".hapus-hilang") || el.querySelector(".hapus-hilang").checked;
          const rekamPemegang = hapusDobel || rencana.pindahList.length ? await App.db.semua("pemegang").catch(() => []) : [];
          const bisaPemegang = App.bolehTulis("pemegang");
          let digabung = 0, pemegangPindah = 0, gantiKode = 0, fotoPindah = 0;
          for (const [koleksi, rc] of tujuan) {
            status("Menyimpan " + judulMenu(rc.def.modul) + "…");
            // barang manual yang dirujuk Pemegang Barang hanya digabung bila rujukannya bisa dipindah
            const gabung = {};
            if (hapusDobel) (rc.dobelManual || []).forEach((pr) => {
              if (!bisaPemegang && rekamPemegang.some((r) => r.barangId === pr.manual.id)) return;
              gabung[pr.file._id] = pr.manual;
            });
            const data = rc.barang.map((b) => {
              const lama = rc.lama[b._id] || b._pindahDari;   // _pindahDari: barang yang berganti kode/register di BMD
              const d = { id: b._id };
              rc.def.kolom.forEach(([key]) => { if (key !== "ruang" && b[key] !== undefined) d[key] = b[key]; });
              // semua KIB dari BMD dibagi per kualifikasi (Intra / Ekstra / Aset Lainnya) → disimpan untuk tab KIB Awal
              if (rc.huruf === "B" || b.kualifikasi) d.kualifikasi = b.kualifikasi;
              if (rc.def.ruang) { d.ruangan = idRuang(b.ruang); d.ruangBmd = b.ruang || ""; }
              const kendaraanB = rc.huruf === "B" && App.adalahKendaraan(d);   // kendaraan dinas tidak masuk KIR
              if (rc.def.ruang && modeRuang === "bmd" && lama && lama.ruangan) {
                // ikut BMD, tetapi barang yang sudah dipindah di KIR (ada riwayat pindah) atau tanpa kode ruang BMD tetap di ruangannya
                if ((pertahankan && Array.isArray(lama.riwayatRuang) && lama.riwayatRuang.length) || !b.ruang) d.ruangan = lama.ruangan;
              }
              if (rc.def.ruang && modeRuang === "kib" && kendaraanB) d.ruangan = lama ? lama.ruangan || "" : "";
              else if (rc.def.ruang && modeRuang === "kib") {
                // barang baru / belum ditempatkan → "Dari KIB"; barang lama tetap di ruangannya (kecuali dipilih ditata ulang)
                if (!lama || !lama.ruangan) { d.ruangan = keDariKib; if (keDariKib) nMasukKib++; }
                else if (pindahBelumTata && keDariKib && rencana.belumDitata(lama)) {
                  d.ruangan = keDariKib; nMasukKib++;
                  const nmR = (id) => (ruangan.find((r) => r.id === id) || {}).nama || "Belum ditempatkan";
                  d.riwayatRuang = (Array.isArray(lama.riwayatRuang) ? lama.riwayatRuang : []).concat([{ dari: nmR(lama.ruangan), ke: tampung.nama, tgl: kini, oleh: oleh }]).slice(-20);
                } else d.ruangan = lama.ruangan;
              }
              // beda spasi saja (PDF sering menghapus spasi, mis. "L-10519935F"): pakai versi yang spasinya lebih lengkap
              if (lama) Object.keys(d).forEach((k) => {
                const a = d[k], c = lama[k];
                if (typeof a === "string" && typeof c === "string" && a !== c && a.replace(/\s+/g, "") === c.replace(/\s+/g, "") && (c.match(/\s/g) || []).length > (a.match(/\s/g) || []).length) d[k] = c;
              });
              // salinan isi file apa adanya → tab "KIB Awal (sesuai file upload)" di menu KIB
              const asli = {};
              Object.keys(d).forEach((k) => { if (k !== "id" && k !== "ruangan" && d[k] !== undefined && d[k] !== "") asli[k] = d[k]; });
              // Keterangan hanya ada di PDF KIB (Excel BMD tidak memuatnya): jangan hilang dari KIB Awal saat Excel diunggah sesudahnya
              if (lama && lama._asli) ["ket", "pemakai"].forEach((k) => { if (!asli[k] && lama._asli[k]) asli[k] = lama._asli[k]; });
              d._asli = asli;
              Object.assign(d, {
                _sumber: "BMD: " + hasilBaca.namaFile + " · " + b._sheet + " baris " + b._baris,
                _impor: kini, _oleh: oleh, _waktu: kini,
                _dibuatOleh: lama && lama._dibuatOleh ? lama._dibuatOleh : oleh,
                _dibuatWaktu: lama && lama._dibuatWaktu ? lama._dibuatWaktu : kini,
              });
              // barang input manual yang dobel → isian buatan pengguna dipindah ke barang dari file
              const man = gabung[b._id];
              if (man) {
                if (man.ruangan && !d.ruangan) d.ruangan = man.ruangan;
                ["pemakai", "ket"].forEach((k) => { if (man[k] && !d[k]) d[k] = man[k]; });
                if (!lama) { d._dibuatOleh = man._dibuatOleh || d._dibuatOleh; d._dibuatWaktu = man._dibuatWaktu || d._dibuatWaktu; }
              }
              if (lama) {
                // isian buatan aplikasi yang tidak ada di file (mis. riwayat pindah ruangan dari KIR) jangan hilang saat impor ulang
                Object.keys(lama).forEach((k) => { if (!(k in d) && !k.startsWith("_")) d[k] = lama[k]; });
                ["pemakai", "ket"].forEach((k) => { if (lama[k] && !d[k]) d[k] = lama[k]; });
                const diubahSetelahImpor = lama._impor && lama._waktu && lama._waktu > lama._impor;
                if (pertahankan && diubahSetelahImpor) {
                  ["ruangan", "kondisi", "ket"].forEach((k) => {
                    if (k === "ruangan" && modeRuang === "kib") return;
                    if (lama[k] == null || lama[k] === "") return;   // isian kosong di aplikasi tidak menutupi isi file BMD
                    // keterangan: pakai isi aplikasi hanya bila memang diketik/diubah di aplikasi (beda dengan isi BMD terakhir)
                    if (k === "ket" && lama._asli && String(lama._asli.ket || "") === String(lama.ket)) return;
                    d[k] = lama[k];
                  });
                  dipertahankan++;
                }
                // ❓ isian yang berbeda antara aplikasi dan BMD: ikuti pilihan pengguna di bagian ❓
                rc.def.kolom.forEach(([k]) => {
                  if (k === "ruang") return;
                  const j = jenisBeda(k, b[k], lama);
                  if (!j) return;
                  const v = pilihanIsian.get(b._id + "|" + k) || BAWAAN_PILIH[j];
                  d[k] = v === "app" ? lama[k] : b[k];
                  if (v === "app") nPakaiApp++; else nPakaiBmd++;
                });
              }
              return d;
            });
            await App.db.simpanBanyak(koleksi, data, { aksi: "Impor KIB", ket: hasilBaca.namaFile });
            if (hapusHilang && rc.hapus && rc.hapus.length) await App.db.hapusBanyak(koleksi, rc.hapus.map((r) => r.id));
            // barang yang berganti kode/register: pemegang dipindah ke penanda baru, penanda lama dihapus
            if (rc.pindah && rc.pindah.length) {
              const keBaruP = Object.fromEntries(rc.pindah.map((p) => [p.lama.id, p.file._id]));
              const pindahP = rekamPemegang.filter((r) => keBaruP[r.barangId]).map((r) => Object.assign({}, r, { barangId: keBaruP[r.barangId] }));
              if (pindahP.length && bisaPemegang) { await App.db.simpanBanyak("pemegang", pindahP, { aksi: "Impor KIB", ket: "pemegang ikut barang yang berganti kode/register di BMD" }); App.db.lupakan("pemegang"); pemegangPindah += pindahP.length; }
              const idLama = rc.pindah.filter((p) => bisaPemegang || !rekamPemegang.some((r) => r.barangId === p.lama.id)).map((p) => p.lama.id);
              if (idLama.length) await App.db.hapusBanyak(koleksi, idLama);
              if (App.foto) { try { fotoPindah += await App.foto.pindahBarang(keBaruP); } catch (e) { console.warn("Foto ikut pindah:", e); } }
              gantiKode += rc.pindah.length;
            }
            const pasangan = Object.entries(gabung);   // [id barang file, barang manual]
            if (pasangan.length) {
              const keBaru = Object.fromEntries(pasangan.map(([idBaru, man]) => [man.id, idBaru]));
              const pindah = rekamPemegang.filter((r) => keBaru[r.barangId]).map((r) => Object.assign({}, r, { barangId: keBaru[r.barangId] }));
              if (pindah.length) { await App.db.simpanBanyak("pemegang", pindah, { aksi: "Impor KIB", ket: "pemegang dipindah dari barang input manual yang dobel" }); App.db.lupakan("pemegang"); }
              await App.db.hapusBanyak(koleksi, pasangan.map(([, man]) => man.id));
              if (App.foto) { try { fotoPindah += await App.foto.pindahBarang(keBaru); } catch (e) { console.warn("Foto ikut gabung:", e); } }
              digabung += pasangan.length; pemegangPindah += pindah.length;
            }
            App.db.lupakan(koleksi);
            // salinan isi file → KIB Awal (terpisah dari data kerja)
            try { await App.kibAwal.dariImpor(rc.huruf, data, hasilBaca.namaFile); }
            catch (e) { console.warn("KIB Awal:", e); App.toast("⚠ Barang sudah masuk, tetapi KIB Awal belum tersimpan (" + (e.message || e) + "). Minta Admin mengunggah ulang file ini.", 9000); }
            hasilMenu.push({ modul: rc.def.modul, jumlah: data.length, dihapus: hapusHilang ? (rc.hapus || []).length : 0, disimpan: hapusHilang ? 0 : (rc.hapus || []).length });
          }

          // 3) penandatangan dari blok tanda tangan
          let baruTtd = [];
          if (App.bolehTulis("spj-penandatangan")) {
            baruTtd = rencana.ttd.filter((t) => !t.sudahAda && t.peran !== "Lainnya").map((t) => ({
              id: "ttd_" + t.nip, peran: t.peran, jabatan: t.jabatan, nama: t.nama, nip: t.nip, aktif: "Aktif",
              _sumber: "Blok tanda tangan " + hasilBaca.namaFile, _oleh: oleh, _waktu: kini, _dibuatOleh: oleh, _dibuatWaktu: kini,
            }));
            if (baruTtd.length) { await App.db.simpanBanyak("penandatangan", baruTtd, { aksi: "Impor KIB", ket: "penandatangan dari " + hasilBaca.namaFile }); App.db.lupakan("penandatangan"); }
          }
          App.db.lupakan("ruangan");
          status("");

          const tautan = (id, teks) => `<a href="#/${id}">${App.esc(teks)}</a>`;
          const baris = hasilMenu.map((h) => `<li><b>${App.rp(h.jumlah)} barang</b> → ${tautan(h.modul, judulMenu(h.modul))}${h.dihapus ? ` (${App.rp(h.dihapus)} data impor lama yang tidak ada di file dihapus)` : ""}${h.disimpan ? ` (${App.rp(h.disimpan)} barang yang tidak ada di file tetap disimpan)` : ""}</li>`)
            .concat(gantiKode ? [`<li>${gantiKode} barang berganti kode/register — ruangan, riwayat, dan pemegangnya ikut dipindah</li>`] : [])
            .concat(nMasukKib ? [`<li>🏠 <b>${nMasukKib} barang</b> masuk ruangan “${RUANG_DARI_KIB.nama}” → buka ${tautan("kir", "KIR")}, centang barangnya, pilih ruangan sebenarnya, lalu Pindahkan</li>`] : [])
            .concat(modeRuang === "bmd" && baruRuang.length ? [`<li><b>${baruRuang.length} ruangan baru</b> → ${tautan("ruangan", "Daftar Ruangan")} (ganti namanya, mis. 013 → Gudang) · lihat ${tautan("kir", "KIR")}</li>`] : [])
            .concat(baruTtd.length ? [`<li><b>${baruTtd.length} penandatangan</b> → ${tautan("spj-penandatangan", "Penandatangan")} (${baruTtd.map((t) => App.esc(t.nama)).join(", ")})</li>`] : [])
            .concat(dipertahankan ? [`<li>${dipertahankan} barang mempertahankan perubahan yang dibuat di aplikasi</li>`] : [])
            .concat(nPakaiApp + nPakaiBmd ? [`<li>❓ Isian yang berbeda aplikasi–BMD: ${nPakaiApp} memakai isi aplikasi, ${nPakaiBmd} memakai isi BMD</li>`] : [])
            .concat(digabung ? [`<li>${digabung} barang input manual yang dobel digabung ke barang dari file${pemegangPindah ? ` (${pemegangPindah} data Pemegang Barang ikut dipindah)` : ""}</li>`] : [])
            .concat(fotoPindah ? [`<li>📷 ${fotoPindah} foto ikut dipindah ke barang yang berganti penanda</li>`] : []);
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
