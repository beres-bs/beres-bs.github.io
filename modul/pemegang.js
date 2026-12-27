/* Modul: Pemegang Barang — laptop/notebook & kendaraan dinas yang melekat pada pegawai.
   - Daftar diambil dari KIB B (Peralatan & Mesin). Kendaraan dinas (kode 1.3.2.02 / bernomor polisi)
     tidak masuk KIR, tetapi dicatat di sini bersama pemegangnya.
   - Tetapkan pemegang → tersimpan sebagai data serah terima (No./tgl BAST, kelengkapan, keterangan),
     isian "Pemakai" di KIB B ikut diperbarui. Pengembalian dicatat dengan BAST Pengembalian.
   - Cetak (F4) & unduh Word (.docx): BASTB perorangan, BASTB kolektif + lampiran, BAST Pengembalian,
     SK Kepala tentang Penetapan Pemegang + lampiran (lampiran F4 mendatar).
   - SK bisa lebih dari satu kali setahun; setiap SK & BAST kolektif tersimpan di Riwayat (bisa dicetak ulang).
   - Impor lampiran SK lama dari Excel (format daftar pemegang laptop / kendaraan).
   Dasar: PP 27/2014 jo. PP 28/2020; Permendagri 19/2016 jo. Permendagri 7/2024; Permendagri 47/2021. */
App.daftarModul({
  id: "pemegang",
  judul: "Pemegang Barang",
  ikon: "🤝",
  koleksi: ["pemegang"],
  async tampil(el) {
    const K = App.K, kop = K.kop || {};
    const KOL = "pemegang";
    const KONDISI = (K.pilihan && K.pilihan.kondisi) || ["Baik", "Kurang Baik", "Rusak Berat"];
    const bisaTulis = App.bolehTulis("pemegang");
    const bisaKib = App.bolehTulis("kib-b");
    const awalan = "beres_pemegang_";
    const simpanLokal = (k, v) => { try { localStorage.setItem(awalan + k, JSON.stringify(v)); } catch (e) {} };
    const bacaLokal = (k, b) => { try { const v = localStorage.getItem(awalan + k); return v == null ? b : JSON.parse(v); } catch (e) { return b; } };
    let OPD, OPD_UP;   // nama dinas menurut tanggal surat (lihat kepala())
    const namaOpd = () => { OPD = String(kop.opd || K.instansi || ""); OPD_UP = OPD.toUpperCase(); };
    namaOpd();
    const KAB_UP = "KABUPATEN " + String(kop.kabupaten || "").toUpperCase();

    const TAB = [
      ["laptop", "💻 Laptop & PC"],
      ["kendaraan", "🚗 Kendaraan Dinas"],
      ["dokumen", "📄 BAST"],
      ["sk", "📜 SK Pemegang"],
      ["riwayat", "🕘 Riwayat SK & BAST"],
    ];
    const st = {
      tab: bacaLokal("tab", "laptop"),
      cari: "",
      semuaAlat: false,
      statusPegang: bacaLokal("status", "semua"),      // semua | sudah | belum
      bidang: bacaLokal("bidang", ""),                  // saring bidang pemegang ("" = semua)
      kategori: bacaLokal("kategori", ""),              // saring kategori barang (dari kode barang; "" = semua)
      namaBrg: bacaLokal("namabrg", ""),                // saring jenis / nama barang ("" = semua)
      kondisiBrg: bacaLokal("kondisibrg", ""),          // saring kondisi barang menurut KIB B ("" = semua)
      perBidang: !!bacaLokal("perbidang", false),       // tabel & cetak dikelompokkan per bidang
      urut: bacaLokal("urut", "bidang"),                 // urutan tabel, BAST & lampiran SK (lihat URUT)
      jenisDok: "perorangan",                           // perorangan | kolektif | kembali
      jenisBarang: bacaLokal("jenisbarang", "Semua"),   // Semua | Laptop | Kendaraan
      pilihDok: new Set(),
      noKolektif: "",
      tglKolektif: "",
      arsipId: "",
      skId: bacaLokal("sk", ""),
      skForm: null,                                     // isian SK yang sedang diketik (belum disimpan)
      rJenis: "Semua",
      rStatus: "Semua",
    };
    if (!TAB.some(([t]) => t === st.tab)) st.tab = "laptop";

    const DASAR = "Peraturan Pemerintah Nomor 27 Tahun 2014 tentang Pengelolaan Barang Milik Negara/Daerah sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 28 Tahun 2020; " +
      "Peraturan Menteri Dalam Negeri Nomor 19 Tahun 2016 tentang Pedoman Pengelolaan Barang Milik Daerah sebagaimana telah diubah dengan Peraturan Menteri Dalam Negeri Nomor 7 Tahun 2024; " +
      "Peraturan Menteri Dalam Negeri Nomor 47 Tahun 2021 tentang Tata Cara Pelaksanaan Pembukuan, Inventarisasi, dan Pelaporan Barang Milik Daerah.";
    const CATATAN_AWAL = {
      laptop: "Laptop/notebook milik daerah yang dipakai pegawai ditetapkan pemegangnya dengan Berita Acara Serah Terima Barang (BASTB) dan Keputusan Kepala. Pemegang wajib menjaga, memelihara, dan mengembalikan laptop melalui Pengurus Barang Pengguna bila mutasi, pensiun, atau tidak lagi memerlukannya.",
      kendaraan: "Kendaraan dinas tidak dicatat di KIR (bukan barang ruangan), tetapi melekat pada pemegangnya melalui BASTB dan Keputusan Kepala. BPKB disimpan oleh Pengurus Barang Pengguna; STNK dan kunci dipegang oleh pemegang kendaraan.",
      dokumen: "Dasar: " + DASAR,
      sk: "Keputusan ditinjau kembali setiap awal tahun anggaran atau bila terjadi pergantian pemegang. Dasar: " + DASAR,
    };

    let barang = [], pegawai = [], pejabat = [], rekam = [], catatan = {}, daftarSk = [], arsipKolektif = [];
    // Nama, NIP, jabatan, pangkat/golongan, bidang pemegang mengikuti Daftar Pegawai di aplikasi
    // (dicari lewat pegawaiId, lalu NIP, lalu nama tanpa gelar). Yang tidak ditemukan tetap memakai isian SK / BAST.
    const kunciNama = (s) => String(s || "").toLowerCase().split(",")[0].replace(/\b(drs?|ir|hj?|dr)\.\s*/g, "").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
    const kunciNip = (s) => String(s || "").replace(/\D/g, "");
    const IKUT_PEGAWAI = ["nama", "nip", "jabatan", "pangkat", "golongan", "bidang"];
    function samakanPegawai(semuaPg) {
      const perId = new Map(semuaPg.map((p) => [p.id, p]));
      const unik = (list) => (list.length === 1 ? list[0] : null);
      const cari = (r) => {
        if (r.pegawaiId && perId.has(r.pegawaiId)) return perId.get(r.pegawaiId);
        const n = kunciNip(r.nip);
        if (n.length >= 8) { const p = unik(semuaPg.filter((q) => kunciNip(q.nip) === n)); if (p) return p; }
        const k = kunciNama(r.nama);
        if (!k) return null;
        const p = unik(semuaPg.filter((q) => kunciNama(q.nama) === k));
        if (p) return p;
        const z = k.split(" ");
        return z.length > 1 ? unik(semuaPg.filter((q) => { const a = kunciNama(q.nama).split(" "); return a.length > 1 && a[0] === z[0] && a[1] === z[1]; })) : null;
      };
      const ikut = (r) => {
        if (!r || !r.nama) return r;
        const p = cari(r);
        r._pgCocok = !!p;
        if (!p) return r;
        r.pegawaiId = p.id;
        IKUT_PEGAWAI.forEach((k) => { if (p[k] != null && p[k] !== "") r[k] = p[k]; });
        return r;
      };
      rekam.forEach(ikut);
      daftarSk.concat(arsipKolektif).forEach((s) => (Array.isArray(s.daftar) ? s.daftar : []).forEach(ikut));
    }
    async function muat() {
      App.db.lupakan(KOL);
      const [b, pg, pj, sm] = await Promise.all([
        App.db.semua("kib_b").catch(() => []),
        App.db.semua("pegawai").catch(() => []),
        App.db.semua("penandatangan").catch(() => []),
        App.db.semua(KOL).catch(() => []),
      ]);
      barang = b;
      pegawai = pg.filter((p) => p.nama && App.berlakuPada(p, App.isoLokal())).sort((x, y) => String(x.nama).localeCompare(String(y.nama), "id"));
      pejabat = pj;
      rekam = sm.filter((r) => r.tipe === "serah");
      catatan = sm.find((r) => r.id === "catatan") || {};
      daftarSk = sm.filter((r) => r.tipe === "sk" || /^sk_\d{4}$/.test(r.id)).sort((a, b) => String(b.tglSk || "").localeCompare(String(a.tglSk || "")) || String(b.noSk || "").localeCompare(String(a.noSk || ""), "id", { numeric: true }));
      arsipKolektif = sm.filter((r) => r.tipe === "bast-kolektif").sort((a, b) => String(b.tglBa || "").localeCompare(String(a.tglBa || "")));
      samakanPegawai(pg.filter((p) => p.nama));
      if (st.skId && st.skId !== "baru" && !daftarSk.some((s) => s.id === st.skId)) st.skId = "";
      if (!st.skId) st.skId = daftarSk.length ? daftarSk[0].id : "baru";
    }
    await muat();

    // ---------- bantuan ----------
    const esc = App.esc;
    const hariIni = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
    const tglPanjang = (iso) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "........................");
    const SATUAN = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
    function terbilang(n) {
      n = Math.floor(Number(n) || 0);
      if (n < 12) return SATUAN[n];
      if (n < 20) return terbilang(n - 10) + " belas";
      if (n < 100) return terbilang(Math.floor(n / 10)) + " puluh" + (n % 10 ? " " + terbilang(n % 10) : "");
      if (n < 200) return "seratus" + (n > 100 ? " " + terbilang(n - 100) : "");
      if (n < 1000) return terbilang(Math.floor(n / 100)) + " ratus" + (n % 100 ? " " + terbilang(n % 100) : "");
      if (n < 2000) return "seribu" + (n > 1000 ? " " + terbilang(n - 1000) : "");
      if (n < 1e6) return terbilang(Math.floor(n / 1000)) + " ribu" + (n % 1000 ? " " + terbilang(n % 1000) : "");
      return String(n);
    }
    const besarAwal = (s) => String(s).replace(/\b\w/g, (h) => h.toUpperCase());
    function kalimatTanggal(iso) {
      if (!iso) return "Pada hari ini ............ tanggal ............ bulan ............ tahun ............";
      const d = new Date(iso + "T00:00:00");
      return "Pada hari ini " + d.toLocaleDateString("id-ID", { weekday: "long" }) + " tanggal " + besarAwal(terbilang(d.getDate())) +
        " bulan " + d.toLocaleDateString("id-ID", { month: "long" }) + " tahun " + besarAwal(terbilang(d.getFullYear())) + " (" + d.toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-") + ")";
    }
    // pejabat yang berlaku pada tanggal dokumen (tanggal BAST / SK); kosong = tanggal acuan TA
    const cariPejabat = (peran, tgl) => App.versiPada(pejabat, tgl || undefined).find((x) => x.aktif !== "Tidak aktif" && peran.includes(x.peran)) || { jabatan: "", nama: "", nip: "", peran: "" };
    const kepala = (tgl) => { if (tgl) App.identitas.sementara(tgl, namaOpd); return cariPejabat(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"], tgl); };
    const pengurus = (tgl) => cariPejabat(["Pengurus Barang"], tgl);
    const selaku = (kp) => (kp.peran === "Kuasa Pengguna Anggaran" ? "Kuasa Pengguna Barang" : "Pengguna Barang");
    const jabKepala = (kp) => kp.jabatan || "Kepala " + OPD + " Kabupaten " + (kop.kabupaten || "");
    const titik = "..................................";
    const satuBaris = (s) => String(s || "").replace(/\s*\n\s*/g, " ").trim();
    const barisHtml = (s) => String(s || "").split(/\n/).map((x) => esc(x.trim())).filter(Boolean).join("<br>");

    const petaBarang = () => Object.fromEntries(barang.map((b) => [b.id, b]));
    const aktifUntuk = (id) => rekam.find((r) => r.status === "Aktif" && (r.barangId === id || "rekam:" + r.id === id));
    // data barang: salinan arsip (SK/BAST tersimpan) apa adanya; selain itu data KIB B terbaru (bila ada), lalu salinan saat serah terima
    const isiSaja = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v != null && v !== ""));
    // Nama barang & merk/type mengikuti KIB B. KIB B dari aplikasi BMD tidak memuat nomor seri laptop, jadi untuk pemegang
    // hasil impor lampiran SK / format isian, NOMOR SERI dari file itulah yang dipakai; isian lain hanya mengisi yang kosong di KIB.
    const dariSk = (r) => /^Lampiran SK/.test((r && r._sumber) || "");
    const UTAMA_SK = ["noPabrik"], ISI_KOSONG = ["merk", "noRangka", "noMesin", "noPolisi", "noBpkb", "ukuran"];
    // c._dari = { kolom: "SK" | "Aplikasi" } — isian yang TIDAK berasal dari KIB B (ditandai di layar, tidak ikut cetak)
    const lengkapiDari = (b, r) => {
      if (!r || !r.barang) return b;
      if (Array.isArray(r.riwayatBarang) && r.riwayatBarang.length) r = Object.assign({}, r, { barang: barangBersih(r) });
      const c = Object.assign({}, b), dari = {};
      const asal = dariSk(r) ? "SK" : "Aplikasi";
      const pakai = (k) => { if (String(c[k] == null ? "" : c[k]) !== String(r.barang[k])) dari[k] = asal; c[k] = r.barang[k]; };
      if (dariSk(r)) UTAMA_SK.forEach((k) => { if (r.barang[k]) pakai(k); });
      UTAMA_SK.concat(ISI_KOSONG).forEach((k) => { if ((c[k] == null || c[k] === "") && r.barang[k]) pakai(k); });
      if (Object.keys(dari).length) c._dari = Object.assign({}, b._dari || {}, dari);
      return c;
    };
    // nilai sel + tanda sumber bila bukan dari KIB B
    const selDari = (b, k, teks) => { const t = esc(teks == null ? b[k] || "" : teks); const d = b._dari && b._dari[k]; return d && t ? `<span class="${d === "SK" ? "tanda-sk" : "tanda-apl"}" title="Diambil dari ${d === "SK" ? "file SK yang diunggah" : "isian di aplikasi"} — KIB B kosong">${t}</span>` : t; };
    // judul kolom + sumbernya (tampil di layar saja, lewat CSS ::after)
    const thS = (label, sumber, kelas) => `<th${kelas ? ` class="${kelas}"` : ""}${sumber ? ` data-sumber="${sumber}"` : ""}>${label}</th>`;
    const pitaSumber = () => `<div class="pita tak-cetak pita-sumber">🔎 <b>Asal isi kolom</b> (tulisan kecil di bawah judul kolom, tidak ikut dicetak):
      <span class="lbl-sumber kib">KIB B</span> dari KIB (impor BMD; perbaiki lewat ✏️ Ubah data) ·
      <span class="lbl-sumber sk">SK</span> dari file SK yang diunggah ·
      <span class="lbl-sumber pg">Daftar Pegawai</span> mengikuti menu Daftar Pegawai ·
      <span class="lbl-sumber apl">Aplikasi</span> diisi di aplikasi (Tetapkan / Ubah / BAST).
      Sel bertanda <span class="tanda-sk"></span> = isinya dari SK karena di KIB B kosong.</div>`;
    // salinan tersimpan (SK / BAST kolektif lama): isinya tetap, kecuali jenis/nama barang & merk yang selalu mengikuti KIB B
    const IKUT_KIB = ["nama", "merk"];
    // data barang tersimpan pada pemegang, tanpa isian yang berasal dari barang KIB lama (setelah 🔁 Ganti barang)
    const barangBersih = (r) => {
      const c = Object.assign({}, r.barang || {});
      (Array.isArray(r.riwayatBarang) ? r.riwayatBarang : []).forEach((x) => {
        const L = petaBarang()[x.dari];
        if (L && x.dari !== r.barangId) Object.keys(c).forEach((k) => { if (L[k] != null && L[k] !== "" && String(L[k]) === String(c[k])) delete c[k]; });
      });
      return c;
    };
    const brg = (r) => (r._snap ? Object.assign({}, r.barang || {}, isiSaja(Object.fromEntries(IKUT_KIB.map((k) => [k, (petaBarang()[r.barangId] || {})[k]])))) :lengkapiDari(Object.assign(barangBersih(r), isiSaja(petaBarang()[r.barangId])), Object.assign({}, r, { barang: barangBersih(r) })));
    const merkType = (b) => [b.merk, b.ukuran && !App.adalahKendaraan(b) ? b.ukuran : ""].filter(Boolean).join(" / ");
    const identitas = (b) => (App.adalahKendaraan(b) ? App.nopolBersih(b.noPolisi) : b.noPabrik || "");
    // Merk / type: KIB B (bawaan) dan tulisan di SK (r.merkSk) disimpan terpisah; yang dicetak dipilih (kib / sk / keduanya).
    // Merk yang TIDAK dicetak tampil di layar lewat ::after (tidak ikut cetak, PDF, Excel, Word).
    const MERK_CETAK = [["kib", "Merk KIB B"], ["sk", "Merk di SK"], ["keduanya", "KIB B + SK"]];
    const merkCetak = () => bacaLokal("merkCetak", "kib");
    const normMerk = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const merkSel = (b, r, kend) => {
      const kib = kend ? b.merk || "" : merkType(b), sk = (r && r.merkSk) || "";
      if (!sk || normMerk(sk) === normMerk(kib)) return esc(kib || sk);
      const tSk = `<span class="tanda-sk">${esc(sk)}</span>`;
      if (!kib) return tSk;
      const m = merkCetak();
      if (m === "keduanya") return `${esc(kib)}<br>${tSk}`;
      if (m === "sk") return `<span class="mk-lain" data-lain="KIB: ${esc(kib)}">${tSk}</span>`;
      return `<span class="mk-lain" data-lain="SK: ${esc(sk)}">${esc(kib)}</span>`;
    };
    const pilihMerk = () => `<label class="centang-ringan" title="Merk / type yang ikut dicetak, PDF, Excel, dan Word">🏷️ Merk / Type dicetak:
      <select class="merk-cetak">${MERK_CETAK.map(([v, l]) => `<option value="${v}"${merkCetak() === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>`;
    const pangkatGol = (r) => [r.pangkat, r.golongan].filter(Boolean).join(" / ");
    const cocok = (teks) => { const kata = st.cari.toLowerCase().split(/\s+/).filter(Boolean); return !kata.length || kata.every((w) => teks.toLowerCase().includes(w)); };
    const kendaraanR = (r) => r.jenis === "Kendaraan";
    const cocokJenis = (r, j) => !j || j === "Semua" || (j === "Kendaraan") === kendaraanR(r);
    // ---------- satu pegawai memegang lebih dari satu laptop/PC atau kendaraan → peringatan ----------
    // kelompok: "K" kendaraan, "L" laptop & PC, "A" peralatan lain (tidak diperingatkan)
    const kelompokPegang = (r) => (kendaraanR(r) ? "K" : App.adalahKomputerPegang(Object.assign({}, r.barang || {}, petaBarang()[r.barangId] || {})) ? "L" : "A");
    const orangSama = (a, b) => (a.pegawaiId && b.pegawaiId ? a.pegawaiId === b.pegawaiId : !!kunciNama(a.nama) && kunciNama(a.nama) === kunciNama(b.nama));
    // pemegang aktif lain milik orang yang sama untuk kelompok barang yang sama (kecuali catatan `kecuali`)
    const pegangLain = (orang, kelompok, kecuali) => kelompok === "A" ? [] :
      rekam.filter((r) => r.status === "Aktif" && r.id !== kecuali && kelompokPegang(r) === kelompok && orangSama(r, orang));
    const teksBarangR = (r) => { const b = brg(r); return [b.nama, b.merk, b.register && "Reg. " + b.register, b.tahun].filter(Boolean).join(" · "); };
    // tanya dulu sebelum menyimpan; true = lanjut
    const yakinRangkap = (orang, kelompok, kecuali) => {
      const lain = pegangLain(orang, kelompok, kecuali);
      if (!lain.length) return true;
      return confirm("⚠ PERHATIAN: " + (orang.nama || "Pegawai ini") + " masih tercatat memegang " + lain.length + " " + (kelompok === "K" ? "kendaraan" : "laptop/PC") + " lain:\n\n" +
        lain.map((r) => "• " + teksBarangR(r)).join("\n") +
        "\n\nBila barang itu DIGANTI dengan yang baru, batalkan dulu, lalu pada baris barang lama klik ↩️ Kembalikan (nomor BAST Pengembalian boleh dikosongkan) — atau pakai 🔁 Ganti barang pada baris lama.\n\nTetap simpan sehingga pegawai ini memegang " + (lain.length + 1) + " barang?");
    };
    // ---------- bidang pemegang (mengikuti Daftar Pegawai) ----------
    const TANPA_BID = "(Bidang pemegang belum diisi)", BELUM_PG = "(Belum ada pemegang)";
    const bidangPg = (b) => { const p = aktifUntuk(b.id); return !p ? BELUM_PG : p.bidang ? App.namaBidang(p.bidang) : TANPA_BID; };
    const urutBid = (x) => { const i = (K.bidang || []).map(App.namaBidang).indexOf(x); return i >= 0 ? i : x === TANPA_BID ? 900 : x === BELUM_PG ? 950 : 800; };
    const bandingBid = (a, b) => urutBid(a) - urutBid(b) || String(a).localeCompare(String(b), "id");
    // ---------- status dokumen: 📝 Draf → ✅ Terbit (berlaku) → ⏹ Diganti ----------
    // SK & BAST lama (sebelum ada status): dianggap terbit bila sudah bernomor / hasil impor SK.
    const skTerbit = (s) => (s.status ? s.status === "Terbit" : !!(s.noSk || /^Impor /.test(s._sumber || "")));
    const bastTerbit = (r) => (r.bastStatus ? r.bastStatus === "Terbit" : !!r.noBast);
    const bagianCak = (c) => (c === "Kendaraan" ? ["Kendaraan"] : c === "Laptop" ? ["Laptop"] : ["Kendaraan", "Laptop"]);
    const waktuSk = (s) => String(s.tglSk || "") + "|" + String(s.terbitWaktu || s._waktu || "");
    function statusSk(s) {
      if (!skTerbit(s)) return { kode: "draf", label: "📝 Draf (belum terbit)" };
      const bag = bagianCak(s.cakupan), pengganti = [];
      const diganti = bag.filter((b) => {
        const t = daftarSk.filter((x) => x.id !== s.id && skTerbit(x) && bagianCak(x.cakupan).includes(b) && waktuSk(x) > waktuSk(s)).sort((a, c) => waktuSk(a).localeCompare(waktuSk(c)))[0];
        if (t && !pengganti.includes(t)) pengganti.push(t);
        return !!t;
      });
      const nm = pengganti.map((t) => "SK No. " + (t.noSk || "-") + " (" + tglPanjang(t.tglSk) + ")").join(", ");
      if (!diganti.length) return { kode: "berlaku", label: "✅ Berlaku" };
      return diganti.length === bag.length ? { kode: "diganti", label: "⏹ Tidak berlaku — diganti " + nm } : { kode: "sebagian", label: "◐ " + diganti.join(" & ") + " diganti " + nm };
    }
    // BAST kolektif: berlaku untuk barang yang masih dipegang orang yang sama dan belum ber-BAST lebih baru
    function statusArsip(a) {
      if (a.status === "Draf") return { kode: "draf", label: "📝 Draf" };
      const d = a.daftar || [];
      const n = d.filter((x) => { const r = rekam.find((y) => y.id === x.id); return r && r.status === "Aktif" && (r.bastId ? r.bastId === a.id : !r.noBast || r.noBast === a.noBa); }).length;
      if (n && n === d.length) return { kode: "berlaku", label: "✅ Berlaku" };
      return n ? { kode: "sebagian", label: "◐ Berlaku untuk " + n + " dari " + d.length + " barang (sisanya diganti BAST baru / dikembalikan)" } : { kode: "diganti", label: "⏹ Tidak berlaku — semua barangnya sudah ber-BAST baru / dikembalikan" };
    }
    const lencanaStatus = (s) => `<span class="lencana st-${s.kode}">${esc(s.label)}</span>`;
    const tandaKonsep = '<div class="tanda-konsep">KONSEP — belum diterbitkan</div>';
    const salinanArsip = (list) => list.map((r) => { const c = Object.assign({}, r, { barang: brg(r), _snap: true }); delete c._oleh; delete c._waktu; delete c._dibuatOleh; delete c._dibuatWaktu; return c; });

    const isiCatatan = (tab) => (catatan.isi && catatan.isi[tab] != null ? catatan.isi[tab] : CATATAN_AWAL[tab] || "");
    const cetakKet = (tab) => !!bacaLokal("cetakket_" + tab, true);
    // kolom Kelengkapan di BAST: boleh tidak dicetak (layar tetap tampil pudar)
    const cetakLengkap = () => !!bacaLokal("cetaklengkap", true);
    const kelasLengkap = () => (cetakLengkap() ? "" : "tak-cetak mati");
    const kelasKet = (tab) => "ket-opsional" + (cetakKet(tab) ? "" : " tak-cetak mati");
    const kotakKet = (tab) => {
      const t = isiCatatan(tab).trim();
      return t ? `<div class="ket-surat ${kelasKet(tab)}"><b>Keterangan:</b> ${esc(t).replace(/\n/g, "<br>")}<span class="label-mati"> (tidak ikut dicetak)</span></div>` : "";
    };

    // ---------- tanda tangan surat (jabatan panjang dipecah per baris, rata tengah) ----------
    const nipBaris = (nip) => "NIP. " + (nip ? esc(nip) : titik);
    const kolomTtd = (atas, jabatanHtml, nama, nip, pangkat) => `<td>${atas}<br>${jabatanHtml}<!--NAMA--><div class="ruang-ttd"></div><b><u>${esc(nama || titik)}</u></b><br>${pangkat ? esc(pangkat) + "<br>" : ""}${nipBaris(nip)}</td>`;
    // tanda tangan berdampingan: bagian atas (tempat/tanggal + jabatan) satu baris, nama & NIP di baris berikutnya
    // → nama kiri dan kanan selalu SEJAJAR walaupun jumlah baris jabatannya berbeda
    const ttdSejajar = (tds, kelas) => {
      const bagi = tds.map((s) => { const m = String(s).match(/^<td([^>]*)>([\s\S]*)<\/td>$/); const [a, b] = (m ? m[2] : s).split("<!--NAMA-->"); return { attr: m ? m[1] : "", a: a || "", b: b || "" }; });
      return `<table class="ttd-surat tanpa-garis ttd-sejajar${kelas ? " " + kelas : ""}"><tr>${bagi.map((x) => `<td${x.attr}>${x.a}</td>`).join("")}</tr><tr class="ttd-bawah">${bagi.map((x) => `<td${x.attr}>${x.b}</td>`).join("")}</tr></table>`;
    };
    const ttd2 = (kiri, kanan) => ttdSejajar([kiri, kanan]);
    const ttdTengah = (isi) => `<table class="ttd-surat tanpa-garis"><tr><td class="kosong-ttd sempit"></td>${isi}<td class="kosong-ttd sempit"></td></tr></table>`;
    const ttdKanan = (isi) => `<table class="ttd-surat tanpa-garis"><tr><td class="kosong-ttd lebar"></td>${isi}</tr></table>`;
    const jabKepalaHtml = (kp) => App.jabatanHtml(jabKepala(kp) + " selaku " + selaku(kp), 46);

    // ---------- daftar barang (tab Laptop / Kendaraan) ----------
    // ---------- urutan pilihan (berlaku di tab Laptop/Kendaraan, BAST, dan lampiran SK) ----------
    const URUT = [["bidang", "Bidang → nama"], ["nama", "Nama pemegang"], ["register", "Kode barang + register"], ["tahun", "Tahun perolehan (terbaru dulu)"], ["harga", "Harga (tertinggi dulu)"], ["jabatan", "Jabatan"], ["kondisi", "Kondisi (Baik → Rusak Berat)"]];
    // urutan kondisi: Baik, Kurang Baik / Rusak Ringan, Rusak Berat, lainnya, kosong
    const urutKondisi = (k) => { const s = String(k || "").toLowerCase(); return !s ? 9 : /rusak\s*berat|^rb$/.test(s) ? 3 : /kurang|rusak|^kb$|^rr$/.test(s) ? 2 : /baik|^b$/.test(s) ? 1 : 5; };
    const bandingTeks = (x, y) => String(x || "~").localeCompare(String(y || "~"), "id", { numeric: true, sensitivity: "base" });
    // pA/pB = catatan pemegang (boleh kosong), bA/bB = data barang
    const bandingUrut = (pA, bA, pB, bB) => {
      const reg = () => bandingTeks(bA.kode, bB.kode) || bandingTeks(bA.register, bB.register);
      const nama = () => bandingTeks(pA && pA.nama, pB && pB.nama);
      const bid = () => (pA ? urutBidR(pA) : 999) - (pB ? urutBidR(pB) : 999);
      switch (st.urut) {
        case "nama": return nama() || reg();
        case "register": return reg();
        case "tahun": return bandingTeks(bB.tahun, bA.tahun) || reg();
        case "harga": return (Number(bB.harga) || 0) - (Number(bA.harga) || 0) || reg();
        case "jabatan": return bandingTeks(pA && pA.jabatan, pB && pB.jabatan) || nama();
        case "kondisi": return urutKondisi(bA.kondisi) - urutKondisi(bB.kondisi) || bandingTeks(bA.kondisi, bB.kondisi) || reg();
        default: return bid() || nama() || reg();
      }
    };
    const pilihUrut = () => `<label class="kecil" title="Urutan tabel, cetak, BAST, dan lampiran SK">Urutkan <select class="urut-pegang">${URUT.map(([v, l]) => `<option value="${v}"${st.urut === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>`;

    // kategori barang (dari kode, mis. "Komputer Unit") dan jenis / nama barang — untuk saringan
    const KAT_KOSONG = "(Kategori tidak diketahui)";
    const katBrg = (b) => App.kategoriBarang(b.kode) || KAT_KOSONG;
    const namaBrg = (b) => String(b.nama || "").replace(/\s+/g, " ").trim() || "(Tanpa nama)";
    const kondisiBrg = (b) => String(b.kondisi || "").replace(/\s+/g, " ").trim() || "(Kondisi kosong)";

    function daftarTab(tab) {
      const kend = tab === "kendaraan";
      const dariKib = barang.filter((b) => {
        const k = App.adalahKendaraan(b);
        if (kend) return k;
        return !k && (App.adalahKomputerPegang(b) || st.semuaAlat || !!aktifUntuk(b.id));
      }).map((b) => lengkapiDari(b, aktifUntuk(b.id)));   // nomor seri / merk dari lampiran SK bila KIB kosong
      // pemegang aktif yang barangnya tidak (lagi) ada di KIB B — mis. hasil impor SK sebelum KIB diunggah
      const ids = new Set(barang.map((b) => b.id));
      const yatim = rekam.filter((r) => r.status === "Aktif" && kendaraanR(r) === kend && !ids.has(r.barangId))
        .map((r) => Object.assign({}, r.barang || {}, { id: "rekam:" + r.id, _yatim: true }));
      const bdSaya = App.bidangSaya();   // akun dibatasi bidang: hanya barang yang dipegang pegawai bidangnya
      return dariKib.concat(yatim).filter((b) => {
        const p = aktifUntuk(b.id);
        if (bdSaya && !bdSaya.includes(bidangPg(b))) return false;
        if (st.bidang && bidangPg(b) !== st.bidang) return false;
        if (st.kategori && katBrg(b) !== st.kategori) return false;
        if (st.namaBrg && namaBrg(b) !== st.namaBrg) return false;
        if (st.kondisiBrg && kondisiBrg(b) !== st.kondisiBrg) return false;
        if (st.statusPegang === "sudah" && !p) return false;
        if (st.statusPegang === "belum" && p) return false;
        return cocok([b.nama, b.merk, b.kode, b.register, b.noPolisi, b.noPabrik, b.noRangka, b.noMesin, b.tahun, p && p.nama, p && p.nip, p && p.jabatan, p && p.bidang].join(" "));
      }).sort((a, b) => (st.perBidang ? bandingBid(bidangPg(a), bidangPg(b)) : 0) || bandingUrut(aktifUntuk(a.id), a, aktifUntuk(b.id), b));
    }

    function gambarDaftar(tab) {
      const kend = tab === "kendaraan";
      const isi = daftarTab(tab);
      // daftar tanpa saringan tertentu (untuk hitungan & pilihan saringan); kecuali = saringan yang tetap dipakai
      const tanpaSaring = (tetap) => {
        const s0 = { statusPegang: st.statusPegang, cari: st.cari, bidang: st.bidang, kategori: st.kategori, namaBrg: st.namaBrg, kondisiBrg: st.kondisiBrg };
        Object.assign(st, { statusPegang: "semua", cari: "", bidang: "", kategori: "", namaBrg: "", kondisiBrg: "" }, tetap || {});
        const x = daftarTab(tab);
        Object.assign(st, s0);
        return x;
      };
      const semuaJenis = tanpaSaring();
      // pilihan Kategori & Nama barang saling mempersempit (mengikuti saringan lain yang sedang aktif)
      const hitung = (list, fn) => { const h = {}; list.forEach((b) => { const k = fn(b); h[k] = (h[k] || 0) + 1; }); return h; };
      const dasarPil = { statusPegang: st.statusPegang, cari: st.cari, bidang: st.bidang };
      const hitKat = hitung(tanpaSaring(Object.assign({}, dasarPil, { namaBrg: st.namaBrg, kondisiBrg: st.kondisiBrg })), katBrg);
      const hitNama = hitung(tanpaSaring(Object.assign({}, dasarPil, { kategori: st.kategori, kondisiBrg: st.kondisiBrg })), namaBrg);
      const hitKond = hitung(tanpaSaring(Object.assign({}, dasarPil, { kategori: st.kategori, namaBrg: st.namaBrg })), kondisiBrg);
      if (st.kondisiBrg && !hitKond[st.kondisiBrg]) hitKond[st.kondisiBrg] = 0;
      if (st.kategori && !hitKat[st.kategori]) hitKat[st.kategori] = 0;
      if (st.namaBrg && !hitNama[st.namaBrg]) hitNama[st.namaBrg] = 0;
      const pilSaring = (kelas, judul, semuaTeks, nilai, h) => `<select class="${kelas}" title="${judul}">
            <option value="">${semuaTeks}</option>
            ${Object.keys(h).sort((a, b) => a.localeCompare(b, "id")).map((k) => `<option value="${esc(k)}"${nilai === k ? " selected" : ""}>${esc(k)} (${App.rp(h[k])})</option>`).join("")}
          </select>`;
      // rekap jumlah per bidang pemegang (klik = saring bidang itu)
      const hitBid = {};
      semuaJenis.forEach((b) => { const k = bidangPg(b); hitBid[k] = (hitBid[k] || 0) + 1; });
      const daftarBid = Object.keys(hitBid).sort(bandingBid);
      if (st.bidang && !hitBid[st.bidang]) st.bidang = "";
      const nSudah = semuaJenis.filter((b) => aktifUntuk(b.id)).length;
      const kk = kelasKet(tab);
      const kolPemegang = (b) => {
        const p = aktifUntuk(b.id);
        if (!p) return `<td>${b.pemakai ? `<span class="kecil">Pemakai di KIB: ${esc(b.pemakai)}</span>` : '<span class="kecil">— belum ditetapkan —</span>'}</td><td></td><td></td>`;
        const nLain = pegangLain(p, kelompokPegang(p), p.id).length;
        return `<td><b>${esc(p.nama)}</b>${p._pgCocok ? "" : '<span class="tanda-pg"></span>'}${nLain ? `<br><span class="kecil tak-cetak" style="color:var(--bahaya)" title="Pegawai ini memegang lebih dari satu ${kend ? "kendaraan" : "laptop/PC"}">⚠ memegang ${nLain + 1} ${kend ? "kendaraan" : "laptop/PC"}</span>` : ""}${p.nip ? "<br>NIP " + esc(p.nip) : ""}${p.jabatan ? `<br><span class="kecil">${esc(p.jabatan)}</span>` : ""}</td>
          <td>${p.bidang ? esc(App.namaBidang(p.bidang)) : '<span class="kecil tak-cetak" style="color:var(--bahaya)">belum diisi</span>'}</td>
          <td>${esc(p.noBast || "-")}${p.noBast && !bastTerbit(p) ? '<span class="lencana-draf tak-cetak">draf</span>' : ""}<br><span class="kecil">${p.tglBast ? esc(tglPanjang(p.tglBast)) : ""}</span>${p.noSkSumber ? `<br><span class="kecil">SK ${esc(p.noSkSumber)}</span>` : ""}</td>`;
      };
      const tombol = (b) => {
        const ubah = bisaTulis || bisaKib ? `<button class="tombol kecil-btn" data-ubah-data="${esc(b.id)}" title="Perbaiki data barang (disimpan ke KIB B) dan pemegang: nama, NIP, jabatan, merk SK, BAST, keterangan">✏️ Ubah data</button> ` : "";
        if (!bisaTulis) return ubah;
        const p = aktifUntuk(b.id);
        return ubah + (p
          ? `<button class="tombol kecil-btn" data-ubah-rekam="${esc(p.id)}" title="${b._yatim ? "Hubungkan pemegang ini ke barang di KIB B (bisa dicari menurut register / merk)" : "Salah pasang? Pindahkan pemegang ini ke barang KIB B lain (bisa dicari menurut register / merk)"}">${b._yatim ? "🔗 Hubungkan ke KIB" : "🔁 Ganti barang"}</button> <button class="tombol kecil-btn" data-bast="${esc(p.id)}">📄 BAST</button> <button class="tombol kecil-btn" data-kembali="${esc(p.id)}">↩️ Kembalikan</button>`
          : b._yatim ? "" : `<button class="tombol kecil-btn utama" data-tetapkan="${esc(b.id)}">🤝 Tetapkan</button>`);
      };
      const tandaYatim = (b) => (b._yatim ? '<br><span class="kecil" style="color:var(--bahaya)">tidak ditemukan di KIB B</span>' : "");
      let kepalaTabel, barisFn;
      if (kend) {
        kepalaTabel = `<th>No</th>${thS("Jenis / Nama Barang", "KIB B")}${thS("Kode Barang", "KIB B")}${thS("Noreg", "KIB B")}${thS("Tahun", "KIB B")}${thS("Merk / Type", "KIB B / SK")}${thS("No. Polisi", "KIB B / SK")}${thS("CC", "KIB B / SK")}${thS("No. Rangka", "KIB B / SK")}${thS("No. Mesin", "KIB B / SK")}${thS("No. BPKB", "KIB B / SK")}${thS("Kondisi", "KIB B")}${thS("Nilai Perolehan (Rp)", "KIB B")}${thS("Pemegang", "Daftar Pegawai")}${thS("Bidang", "Daftar Pegawai")}${thS("No. / Tgl BAST", "Aplikasi · SK")}${thS("Keterangan", "KIB B + Aplikasi", kk)}`;
        barisFn = (b, i) => `<tr><td class="tengah">${i + 1}</td><td>${esc(b.nama || "")}${tandaYatim(b)}</td>
          <td style="white-space:nowrap">${b._yatim ? "" : esc(b.kode || "")}</td><td class="tengah">${b._yatim ? "" : esc(b.register || "")}</td>
          <td class="tengah">${esc(b.tahun || "")}</td><td>${merkSel(b, aktifUntuk(b.id), true)}</td><td style="white-space:nowrap"><b>${selDari(b, "noPolisi", App.nopolBersih(b.noPolisi))}</b></td><td>${selDari(b, "ukuran")}</td>
          <td>${selDari(b, "noRangka")}</td><td>${selDari(b, "noMesin")}</td><td>${selDari(b, "noBpkb")}</td><td>${esc(b.kondisi || "")}</td><td class="angka">${App.rp(b.harga)}</td>
          ${kolPemegang(b)}<td class="${kk}">${esc([b.ket, (aktifUntuk(b.id) || {}).ket].filter(Boolean).join("; "))}</td><td class="aksi">${tombol(b)}</td></tr>`;
      } else {
        kepalaTabel = `<th>No</th>${thS("Jenis / Nama Barang", "KIB B")}${thS("Kode Barang", "KIB B")}${thS("Noreg", "KIB B")}${thS("Tahun", "KIB B")}${thS("Merk / Type", "KIB B / SK")}${thS("No. Seri Pabrik", "KIB B / SK")}${thS("Kondisi", "KIB B")}${thS("Nilai Perolehan (Rp)", "KIB B")}${thS("Pemegang", "Daftar Pegawai")}${thS("Bidang", "Daftar Pegawai")}${thS("No. / Tgl BAST", "Aplikasi · SK")}${thS("Keterangan", "KIB B + Aplikasi", kk)}`;
        barisFn = (b, i) => `<tr><td class="tengah">${i + 1}</td><td>${esc(b.nama || "")}${tandaYatim(b)}</td>
          <td style="white-space:nowrap">${b._yatim ? "" : esc(b.kode || "")}</td><td class="tengah">${b._yatim ? "" : esc(b.register || "")}</td>
          <td class="tengah">${esc(b.tahun || "")}</td><td>${merkSel(b, aktifUntuk(b.id))}</td><td>${selDari(b, "noPabrik")}</td><td>${esc(b.kondisi || "")}</td><td class="angka">${App.rp(b.harga)}</td>
          ${kolPemegang(b)}<td class="${kk}">${esc([b.ket, (aktifUntuk(b.id) || {}).ket].filter(Boolean).join("; "))}</td><td class="aksi">${tombol(b)}</td></tr>`;
      }
      const nKol = (kend ? 17 : 13) + 1;
      // dikelompokkan per bidang: baris judul bidang + nomor mulai dari 1 lagi tiap bidang
      let baris = "";
      if (st.perBidang) {
        let bdLalu = null, no = 0;
        isi.forEach((b) => {
          const bd = bidangPg(b);
          if (bd !== bdLalu) {
            const n = isi.filter((x) => bidangPg(x) === bd).length;
            baris += `<tr class="grup-bidang"><td colspan="${nKol - 1}"><b>${esc(bd.replace(/^\(|\)$/g, "").toUpperCase())}</b> — ${App.rp(n)} unit</td><td class="aksi"></td></tr>`;
            bdLalu = bd; no = 0;
          }
          baris += barisFn(b, no++);
        });
      } else baris = isi.map(barisFn).join("");
      const objek = kend ? "KENDARAAN DINAS" : st.semuaAlat ? "PERALATAN" : "LAPTOP / NOTEBOOK DAN PERSONAL COMPUTER (PC)";
      const bdJudul = st.bidang ? st.bidang : App.bidangSaya() ? App.bidangSaya().join(", ") : "";
      const judul = (st.statusPegang === "belum" ? `DAFTAR ${objek} YANG BELUM ADA PEMEGANG` : st.statusPegang === "sudah" ? `DAFTAR ${objek} DAN PEMEGANGNYA (SUDAH DITETAPKAN)` : `DAFTAR ${objek} DAN PEMEGANGNYA`) +
        (bdJudul ? " — " + bdJudul.replace(/^\(|\)$/g, "").toUpperCase() : st.perBidang ? " PER BIDANG" : "") +
        // saringan kategori / nama barang ikut tertulis di judul cetakan
        [st.kategori, st.namaBrg, st.kondisiBrg && "KONDISI " + st.kondisiBrg].filter(Boolean).map((x) => " — " + x.replace(/^\(|\)$/g, "").toUpperCase()).join("");
      const pj = kepala(), pb = pengurus();
      const kartu = (nilai, label, n) => `<button type="button" class="kartu kartu-saring${st.statusPegang === nilai ? " aktif" : ""}" data-status-pegang="${nilai}"><div class="kecil">${label}</div><div class="angka-besar">${App.rp(n)}</div></button>`;
      return `
        <div class="baris-alat tak-cetak">
          <input type="search" class="cari" placeholder="Cari nama, merk, nopol, pemegang, tahun…" value="${esc(st.cari)}">
          <select class="status-pegang" title="Saring menurut status pemegang">
            ${[["semua", "Semua barang"], ["sudah", "Sudah ada pemegang"], ["belum", "Belum ada pemegang"]].map(([v, l]) => `<option value="${v}"${st.statusPegang === v ? " selected" : ""}>${l}</option>`).join("")}
          </select>
          <select class="bidang-pegang" title="Saring menurut bidang pemegang (dari Daftar Pegawai)">
            <option value="">Semua bidang</option>
            ${daftarBid.map((b) => `<option value="${esc(b)}"${st.bidang === b ? " selected" : ""}>${esc(b)} (${App.rp(hitBid[b])})</option>`).join("")}
          </select>
          ${pilSaring("kategori-pegang", "Saring menurut kategori barang (dari kode barang)", "Semua kategori barang", st.kategori, hitKat)}
          ${pilSaring("nama-pegang", "Saring menurut jenis / nama barang", "Semua nama barang", st.namaBrg, hitNama)}
          ${pilSaring("kondisi-pegang", "Saring menurut kondisi barang (KIB B)", "Semua kondisi", st.kondisiBrg, hitKond)}
          ${st.kategori || st.namaBrg || st.kondisiBrg ? '<button type="button" class="tombol kecil-btn" data-hapus-saring-brg title="Hapus saringan kategori, nama & kondisi barang">✕ Hapus saringan barang</button>' : ""}
          ${pilihUrut()}
          <label class="centang-ringan" title="Tabel, cetak, PDF, dan Excel dikelompokkan per bidang"><input type="checkbox" class="per-bidang"${st.perBidang ? " checked" : ""}> Kelompokkan per bidang</label>
          ${kend ? "" : `<label class="centang-ringan"><input type="checkbox" class="semua-alat"${st.semuaAlat ? " checked" : ""}> Tampilkan semua Peralatan &amp; Mesin</label>`}
          ${pilihMerk()}
          <span class="dorong"></span>
          ${bisaTulis ? `<button class="tombol" data-format-sk title="Unduh daftar ${kend ? "kendaraan" : "laptop"} + pemegang sekarang sebagai Excel untuk diperiksa / diperbaiki, lalu diunggah ulang">⤓ Format Excel isian</button>` : ""}
          ${bisaTulis ? '<button class="tombol" data-impor-sk title="Baca lampiran SK (Excel) atau Format Excel isian → pemegang langsung tercatat">⤒ Impor lampiran SK (Excel)</button><input type="file" accept=".xlsx,.xls" hidden class="file-sk" multiple>' : ""}
          <button class="tombol" data-cetak>🖨 Cetak</button>
          <button class="tombol" data-pdf>⤓ PDF</button>
          <button class="tombol" data-excel>⤓ Excel</button>
        </div>
        <div class="ringkas tak-cetak ringkas-pegang">
          ${kartu("semua", (kend ? "Kendaraan dinas" : "Barang") + " tercatat", semuaJenis.length)}
          ${kartu("sudah", "Sudah ada pemegang", nSudah)}
          ${kartu("belum", "Belum ada pemegang (klik untuk rekap)", semuaJenis.length - nSudah)}
        </div>
        ${daftarBid.length ? `<div class="kartu tak-cetak rekap-bidang"><b>📊 Rekap per bidang pemegang</b> <span class="kecil">(klik untuk menyaring; bidang mengikuti Daftar Pegawai)</span>
          <div class="baris-alat" style="margin:6px 0 0;flex-wrap:wrap;gap:6px">
            <button type="button" class="tombol kecil-btn${st.bidang ? "" : " utama"}" data-bidang-pegang="">Semua · ${App.rp(semuaJenis.length)}</button>
            ${daftarBid.map((b) => `<button type="button" class="tombol kecil-btn${st.bidang === b ? " utama" : ""}" data-bidang-pegang="${esc(b)}">${esc(b)} · <b>${App.rp(hitBid[b])}</b></button>`).join("")}
          </div></div>` : ""}
        ${(() => { const n = semuaJenis.map((b) => aktifUntuk(b.id)).filter((p) => p && !p._pgCocok).length;
          return n ? `<div class="pita tak-cetak">👤 Nama, NIP, dan jabatan pemegang mengikuti <a href="#/spj-pegawai">Daftar Pegawai</a>. <b>${n}</b> pemegang (bertanda ⚠) belum ada di Daftar Pegawai, jadi masih memakai tulisan di SK. Tambahkan pegawainya, atau perbaiki namanya agar sama.</div>` : ""; })()}
        ${(() => {
          // pegawai yang memegang lebih dari satu laptop/PC (atau kendaraan) — sering terjadi bila barang lama lupa dikembalikan saat diganti
          const kel = kend ? "K" : "L", per = {};
          rekam.filter((r) => r.status === "Aktif" && kelompokPegang(r) === kel).forEach((r) => {
            const k = r.pegawaiId || "n:" + kunciNama(r.nama);
            if (k !== "n:") (per[k] = per[k] || []).push(r);
          });
          const ganda = Object.values(per).filter((x) => x.length > 1);
          return ganda.length ? `<div class="pita tak-cetak">⚠ <b>${ganda.length} pegawai memegang lebih dari satu ${kend ? "kendaraan" : "laptop/PC"}</b> — periksa apakah barang lamanya sudah diganti.
            Bila ya, klik <b>↩️ Kembalikan</b> pada baris barang lama (nomor BAST Pengembalian boleh dikosongkan; tidak perlu dicetak).<br>
            <span class="kecil">${ganda.map((x) => `<b>${esc(x[0].nama)}</b>: ${x.map((r) => esc(teksBarangR(r))).join(" | ")}`).join("<br>")}</span></div>` : ""; })()}
        ${pitaSumber()}
        ${!barang.length ? `<div class="pita">Belum ada data KIB B. Impor KIB dari aplikasi BMD di menu <a href="#/impor">Impor</a> atau isi di menu <a href="#/kib-b">KIB B</a>.</div>` : ""}
        <section class="lembar-cetak" data-nama="${kend ? "Kendaraan Dinas" : "Laptop"}" data-label="${esc(judul + " · TA " + K.tahun)}">
          <div class="ctk-judul">${judul}<br><span class="ctk-dasar">${esc(OPD)} — Tahun Anggaran ${K.tahun}</span></div>
          <table class="ctk-info"><tbody><tr><td>Kabupaten</td><td>: ${esc(kop.kabupaten || "")}</td></tr><tr><td>Keadaan per</td><td>: ${esc(tglPanjang(hariIni()))}</td></tr></tbody></table>
          <table class="ctk-tabel"><thead><tr>${kepalaTabel}<th class="aksi"></th></tr></thead>
            <tbody>${baris || `<tr><td colspan="${nKol}" class="kosong">${st.statusPegang === "belum" ? "Semua barang sudah ada pemegangnya." : kend ? "Tidak ada kendaraan (kode 1.3.2.02 atau bernomor polisi) di KIB B." : "Tidak ada laptop/notebook/PC di KIB B. Centang “Tampilkan semua Peralatan & Mesin” untuk memilih barang lain."}</td></tr>`}</tbody></table>
          ${kotakKet(tab)}
          ${ttdSejajar([kolomTtd("Mengetahui,", jabKepalaHtml(pj), pj.nama, pj.nip), '<td class="kosong-ttd"></td>', kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(hariIni())), "Pengurus Barang Pengguna", pb.nama, pb.nip)], "daftar-ttd")}
        </section>
        ${editorKet(tab)}`;
    }

    // ---------- editor catatan (tidak ikut dicetak) ----------
    function editorKet(tab) {
      return `<div class="kartu tak-cetak editor-ket">
          <div class="baris-alat" style="margin:0 0 6px">
            <b>📝 Catatan / keterangan</b>
            <label class="centang-ringan"><input type="checkbox" class="cetak-ket" data-tab="${tab}"${cetakKet(tab) ? " checked" : ""}> Cetak keterangan</label>
            <span class="kecil">(centang = kotak “Keterangan”${tab === "laptop" || tab === "kendaraan" ? " dan kolom Keterangan" : ""} ikut dicetak/diunduh)</span>
            ${tab === "dokumen" ? `<label class="centang-ringan" title="Kolom Kelengkapan (charger, tas, STNK, kunci …) ikut dicetak di BAST"><input type="checkbox" class="cetak-lengkap"${cetakLengkap() ? " checked" : ""}> Cetak kolom Kelengkapan</label>` : ""}
            ${tab === "dokumen" || tab === "sk" ? pilihMerk() : ""}
          </div>
          <textarea class="isi-ket" rows="3" style="width:100%"${bisaTulis ? "" : " readonly"}>${esc(isiCatatan(tab))}</textarea>
          ${bisaTulis ? `<div class="baris-alat" style="margin:6px 0 0"><button class="tombol" data-simpan-ket="${tab}">💾 Simpan catatan</button><button class="tombol" data-ket-awal="${tab}">↺ Isi bawaan</button></div>` : ""}
        </div>`;
    }

    // ---------- dokumen BAST ----------
    // BAST satu barang (perorangan / pengembalian): rincian 4 kolom (label : isi) — muat di F4 tegak, juga di Word
    function rincianBarangSurat(r) {
      const b = brg(r);
      const kb = App.adalahKendaraan(b) || kendaraanR(r);
      const kk = kelasKet("dokumen"), kl = kelasLengkap();
      const L = (label, isi, kelas) => `<td class="rb-label ${kelas || ""}">${label}</td><td class="rb-isi ${kelas || ""}">${isi || "-"}</td>`;
      const baris = [
        [L("Nama Barang", esc(b.nama || "")), L("Kode Barang", esc(b.kode || ""))],
        [L("Merk / Type", merkSel(b, r, kb)), L("Noreg / Tahun", esc([b.register, b.tahun].filter(Boolean).join(" / ")))],
        kb ? [L("Nomor Polisi", selDari(b, "noPolisi", App.nopolBersih(b.noPolisi))), L("No. Rangka / Mesin", [selDari(b, "noRangka"), selDari(b, "noMesin")].filter(Boolean).join(" / "))]
          : [L("No. Seri Pabrik", selDari(b, "noPabrik")), L("Harga Perolehan", b.harga ? "Rp " + App.rp(b.harga) : "-")],
        kb ? [L("Harga Perolehan", b.harga ? "Rp " + App.rp(b.harga) : "-"), L("Kondisi", esc(r.kondisi || b.kondisi || ""))]
          : [L("Kondisi", esc(r.kondisi || b.kondisi || "")), L("Kelengkapan", esc(r.kelengkapan || "-"), kl)],
      ];
      if (kb) baris.push([L("Kelengkapan", esc(r.kelengkapan || "-"), kl), `<td class="rb-label"></td><td class="rb-isi"></td>`]);
      return `<table class="tabel-surat rincian-barang"><colgroup><col style="width:18%"><col style="width:32%"><col style="width:18%"><col style="width:32%"></colgroup><tbody>
        ${baris.map((x) => `<tr>${x.join("")}</tr>`).join("")}
        ${r.ket ? `<tr class="${kk}"><td class="rb-label">Keterangan</td><td class="rb-isi" colspan="3">${esc(r.ket)}</td></tr>` : ""}</tbody></table>`;
    }
    function tabelBarangSurat(list, denganPenerima) {
      if (!denganPenerima && list.length === 1) return rincianBarangSurat(list[0]);
      const kend = list.some(kendaraanR);
      const kk = kelasKet("dokumen"), kl = kelasLengkap();
      const kepalaT = `<tr><th>No</th>${denganPenerima ? thS("Penerima (Nama / NIP / Jabatan · Bidang)", "Daftar Pegawai") : ""}${thS("Jenis / Nama Barang", "KIB B")}${thS("Kode Barang", "KIB B")}${thS("Noreg", "KIB B")}${thS("Tahun", "KIB B")}${thS("Merk / Type", "KIB B / SK")}${kend ? thS("No. Polisi", "KIB B / SK") + thS("No. Rangka / No. Mesin", "KIB B / SK") : thS("No. Seri Pabrik", "KIB B / SK")}${thS("Harga (Ribuan Rp)", "KIB B")}${thS("Kondisi", "Aplikasi")}${thS("Kelengkapan", "Aplikasi", kl)}${thS("Keterangan", "Aplikasi", kk)}${denganPenerima ? '<th class="th-ttd-lampiran">Tanda Tangan</th>' : ""}</tr>`;
      const isi = list.map((r, i) => {
        const b = brg(r);
        const kb = App.adalahKendaraan(b) || kendaraanR(r);
        return `<tr><td class="tengah">${i + 1}</td>${denganPenerima ? `<td>${selPemegang(r)}</td>` : ""}<td>${esc(b.nama || "")}</td>
          <td style="white-space:nowrap">${esc(b.kode || "")}</td><td class="tengah">${esc(b.register || "")}</td><td class="tengah">${esc(b.tahun || "")}</td><td style="min-width:90px">${merkSel(b, r, kb)}</td>
          ${kend ?`<td>${kb ? selDari(b, "noPolisi", App.nopolBersih(b.noPolisi)) : "-"}</td><td>${kb ? [selDari(b, "noRangka"), selDari(b, "noMesin")].filter(Boolean).join(" / ") : selDari(b, "noPabrik") || "-"}</td>` : `<td class="seri">${selDari(b, "noPabrik") || "-"}</td>`}
          <td class="angka">${ribu(b.harga)}</td><td>${esc(r.kondisi || b.kondisi || "")}</td><td class="${kl}">${esc(r.kelengkapan || "-")}</td><td class="${kk}">${esc(r.ket || "")}</td>
          ${denganPenerima ? `<td class="ttd-lampiran"><div class="ttd-zz ${i % 2 ? "kanan" : "kiri"}">${i + 1}. ....................</div></td>` : ""}</tr>`;
      }).join("");
      return `<table class="tabel-surat"><thead>${kepalaT}</thead><tbody>${isi}</tbody></table>`;
    }
    const barisPihak = (label, isi) => `<tr><td>${label}</td><td>:</td><td>${isi}</td></tr>`;
    const pihakKedua = (r) => `<table class="data-pihak tanpa-garis">
        ${barisPihak("Nama", `<b>${esc(r.nama || titik)}</b>`)}${barisPihak("NIP", esc(r.nip || "-"))}
        ${barisPihak("Pangkat / Gol.", esc(pangkatGol(r) || "-"))}${barisPihak("Jabatan", esc(r.jabatan || "-") + (r.bidang ? " — " + esc(r.bidang) : ""))}</table>`;
    const pihakPertama = (kp) => `<table class="data-pihak tanpa-garis">
        ${barisPihak("Nama", `<b>${esc(kp.nama || titik)}</b>`)}${barisPihak("NIP", esc(kp.nip || "-"))}
        ${kp.pangkat ? barisPihak("Pangkat / Gol.", esc(kp.pangkat)) : ""}${barisPihak("Jabatan", esc(jabKepala(kp)) + " selaku " + selaku(kp))}</table>`;
    function pasalSerah(list) {
      const kend = list.some(kendaraanR);
      const p = [
        "Barang tersebut digunakan untuk menunjang pelaksanaan tugas dan fungsi kedinasan PIHAK KEDUA dan tetap merupakan Barang Milik Daerah.",
        "PIHAK KEDUA wajib menggunakan, memelihara, dan mengamankan barang dengan sebaik-baiknya serta melaporkan setiap kerusakan atau kehilangan kepada PIHAK PERTAMA melalui Pengurus Barang Pengguna.",
        "PIHAK KEDUA dilarang memindahtangankan, meminjamkan, menyewakan, menjaminkan, atau mengubah bentuk/spesifikasi barang tanpa izin tertulis PIHAK PERTAMA.",
        "Kehilangan atau kerusakan akibat kelalaian PIHAK KEDUA menjadi tanggung jawab PIHAK KEDUA sesuai ketentuan tuntutan ganti kerugian daerah.",
      ];
      if (kend) p.push("Untuk kendaraan dinas: BPKB disimpan oleh Pengurus Barang Pengguna, sedangkan STNK dan kunci kendaraan diserahkan kepada PIHAK KEDUA; PIHAK KEDUA wajib menjaga masa berlaku STNK/pajak dan tidak menggunakan kendaraan di luar kepentingan dinas.");
      p.push("PIHAK KEDUA wajib mengembalikan barang dalam keadaan lengkap kepada PIHAK PERTAMA melalui Pengurus Barang Pengguna apabila mutasi, pensiun, tidak lagi memerlukan, atau diminta sewaktu-waktu oleh PIHAK PERTAMA, dengan Berita Acara Serah Terima Pengembalian.");
      return "<ol>" + p.map((x) => "<li>" + x + "</li>").join("") + "</ol>";
    }
    const subJudul = (list) => {
      const k = list.some(kendaraanR), l = list.some((r) => !kendaraanR(r));
      if (k && l) return "Kendaraan Dinas dan Laptop";
      if (k) return "Kendaraan Dinas";
      const bs = list.map(brg);
      if (!bs.every((b) => App.adalahKomputerPegang(b) || !b.kode)) return "Peralatan dan Mesin";
      const pc = bs.filter((b) => App.adalahPC(b)).length;
      return !pc ? "Laptop / Notebook" : pc === bs.length ? "Personal Computer (PC)" : "Laptop / Personal Computer";
    };
    const lampiranKepala = (baris) => `<div class="lampiran-kepala">${baris.map((b) => `<div>${b}</div>`).join("")}</div>`;

    function suratPerorangan(r) {
      const kp = kepala(r.tglBast), pb = pengurus(r.tglBast);
      return `<section class="lembar-cetak surat" data-nama="BAST ${esc(r.nama)}">
          ${App.kopSurat()}
          ${bastTerbit(r) ? "" : tandaKonsep}
          <div class="judul-surat">BERITA ACARA SERAH TERIMA BARANG</div>
          <div class="nomor">(Penetapan Pemegang ${esc(subJudul([r]))} Milik Daerah)<br>Nomor: ${esc(r.noBast || titik)}</div>
          <p>${esc(kalimatTanggal(r.tglBast))}, yang bertanda tangan di bawah ini:</p>
          <div class="pihak"><span>1.</span><div>${pihakPertama(kp)}Selanjutnya disebut <b>PIHAK PERTAMA</b>.</div></div>
          <div class="pihak"><span>2.</span><div>${pihakKedua(r)}Selanjutnya disebut <b>PIHAK KEDUA</b> (pemegang/pemakai barang).</div></div>
          <p>PIHAK PERTAMA menyerahkan kepada PIHAK KEDUA, dan PIHAK KEDUA menyatakan telah menerima Barang Milik Daerah dalam keadaan sebagaimana tercantum di bawah ini:</p>
          ${tabelBarangSurat([r], false)}
          <p>Dengan ketentuan sebagai berikut:</p>
          ${pasalSerah([r])}
          <p>Demikian Berita Acara ini dibuat dalam rangkap 3 (tiga) untuk dipergunakan sebagaimana mestinya.</p>
          ${ttdSejajar([kolomTtd("&nbsp;", "Yang Menerima,<br><b>PIHAK KEDUA</b>", r.nama, r.nip), kolomTtd("&nbsp;", "Disiapkan oleh,<br>Pengurus Barang Pengguna", pb.nama, pb.nip),
            kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(r.tglBast)), "Yang Menyerahkan,<br><b>PIHAK PERTAMA</b>", kp.nama, kp.nip)], "ttd3")}
          ${kotakKet("dokumen")}
        </section>`;
    }

    function suratKolektif(list, no, tgl, konsep) {
      tgl = tgl || hariIni();
      list = list.slice().sort(urutLampiran);   // lampiran urut per bidang, lalu nama
      const kp = kepala(tgl), pb = pengurus(tgl);
      no = no || titik;
      return `<section class="lembar-cetak surat" data-nama="BAST kolektif">
          ${App.kopSurat()}
          ${konsep ? tandaKonsep : ""}
          <div class="judul-surat">BERITA ACARA SERAH TERIMA BARANG</div>
          <div class="nomor">(Penetapan Pemegang ${esc(subJudul(list))} Milik Daerah)<br>Nomor: ${esc(no)}</div>
          <p>${esc(kalimatTanggal(tgl))}, yang bertanda tangan di bawah ini:</p>
          <div class="pihak"><span>1.</span><div>${pihakPertama(kp)}Selanjutnya disebut <b>PIHAK PERTAMA</b>.</div></div>
          <div class="pihak"><span>2.</span><div>Para pegawai sebagaimana tercantum dalam <b>Lampiran</b> Berita Acara ini (${App.rp(new Set(list.map((r) => r.nip || r.nama)).size)} orang),
            selanjutnya disebut <b>PIHAK KEDUA</b> (pemegang/pemakai barang).</div></div>
          <p>PIHAK PERTAMA menyerahkan kepada PIHAK KEDUA, dan PIHAK KEDUA menyatakan telah menerima Barang Milik Daerah sebanyak <b>${App.rp(list.length)} (${terbilang(list.length)}) unit</b>
            dengan rincian sebagaimana tercantum dalam Lampiran yang merupakan bagian tidak terpisahkan dari Berita Acara ini, dengan ketentuan sebagai berikut:</p>
          ${pasalSerah(list)}
          <p>Demikian Berita Acara ini dibuat dalam rangkap 3 (tiga) untuk dipergunakan sebagaimana mestinya. Penerimaan oleh masing-masing PIHAK KEDUA dibuktikan dengan tanda tangan pada Lampiran.</p>
          ${ttd2(kolomTtd("Disiapkan oleh,", "Pengurus Barang Pengguna", pb.nama, pb.nip), kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(tgl)), "Yang Menyerahkan,<br><b>PIHAK PERTAMA</b>", kp.nama, kp.nip))}
          ${kotakKet("dokumen")}
        </section>
        <section class="lembar-cetak surat lanskap" data-nama="Lampiran BAST">
          ${konsep ? tandaKonsep : ""}
          ${lampiranKepala(["LAMPIRAN", "BERITA ACARA SERAH TERIMA BARANG", "NOMOR : " + esc(no), "TANGGAL : " + esc(tglPanjang(tgl).toUpperCase())])}
          <div class="judul-surat" style="text-decoration:none">DAFTAR PENERIMA / PEMEGANG ${esc(subJudul(list).toUpperCase())} MILIK DAERAH<br>PADA ${esc(OPD_UP)} ${esc(KAB_UP)}</div>
          ${tabelBarangSurat(list, true)}
          ${ttd2(kolomTtd("&nbsp;", "Pengurus Barang Pengguna", pb.nama, pb.nip), kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(tgl)), jabKepalaHtml(kp), kp.nama, kp.nip, kp.pangkat))}
        </section>`;
    }

    function suratKembali(r) {
      const kp = kepala(r.tglKembali), pb = pengurus(r.tglKembali);
      return `<section class="lembar-cetak surat" data-nama="BAST Pengembalian ${esc(r.nama)}">
          ${App.kopSurat()}
          <div class="judul-surat">BERITA ACARA SERAH TERIMA PENGEMBALIAN<br>BARANG MILIK DAERAH</div>
          <div class="nomor">Nomor: ${esc(r.noBaKembali || titik)}</div>
          <p>${esc(kalimatTanggal(r.tglKembali))}, yang bertanda tangan di bawah ini:</p>
          <div class="pihak"><span>1.</span><div>${pihakKedua(r)}Pemegang barang berdasarkan ${r.noBast ? "Berita Acara Serah Terima Nomor " + esc(r.noBast) + " tanggal " + esc(tglPanjang(r.tglBast)) : r.noSkSumber ? "Keputusan Nomor " + esc(r.noSkSumber) : "Berita Acara Serah Terima Barang"}, selanjutnya disebut <b>PIHAK PERTAMA</b>.</div></div>
          <div class="pihak"><span>2.</span><div><table class="data-pihak tanpa-garis">
            ${barisPihak("Nama", `<b>${esc(pb.nama || titik)}</b>`)}${barisPihak("NIP", esc(pb.nip || "-"))}
            ${barisPihak("Jabatan", "Pengurus Barang Pengguna, bertindak untuk dan atas nama " + esc(selaku(kp)))}</table>Selanjutnya disebut <b>PIHAK KEDUA</b>.</div></div>
          <p>PIHAK PERTAMA menyerahkan kembali kepada PIHAK KEDUA, dan PIHAK KEDUA menyatakan telah menerima kembali Barang Milik Daerah sebagai berikut:</p>
          ${tabelBarangSurat([Object.assign({}, r, { kondisi: r.kondisiKembali || r.kondisi, ket: r.ketKembali || r.ket })], false)}
          <p>Dengan ditandatanganinya Berita Acara ini, tanggung jawab PIHAK PERTAMA atas penggunaan dan pemeliharaan barang tersebut berakhir, dan barang kembali dalam penguasaan Pengguna Barang.
            ${r.alasanKembali ? "Alasan pengembalian: " + esc(r.alasanKembali) + "." : ""}</p>
          <p>Demikian Berita Acara ini dibuat dalam rangkap 3 (tiga) untuk dipergunakan sebagaimana mestinya.</p>
          ${ttd2(kolomTtd("&nbsp;", "Yang Menerima,<br><b>PIHAK KEDUA</b>", pb.nama, pb.nip), kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(r.tglKembali)), "Yang Menyerahkan,<br><b>PIHAK PERTAMA</b>", r.nama, r.nip))}
          ${ttdTengah(kolomTtd("Mengetahui,", jabKepalaHtml(kp), kp.nama, kp.nip, kp.pangkat))}
          ${kotakKet("dokumen")}
        </section>`;
    }

    function gambarDokumen() {
      const arsip = st.arsipId && arsipKolektif.find((a) => a.id === st.arsipId);
      if (arsip) {
        return `<div class="kartu tak-cetak"><div class="baris-alat">
            <b>📂 BAST kolektif</b> <span>Nomor ${esc(arsip.noBa || "-")} · ${esc(tglPanjang(arsip.tglBa))} · ${App.rp((arsip.daftar || []).length)} barang</span> ${lencanaStatus(statusArsip(arsip))}
            <span class="dorong"></span>
            <button class="tombol" data-tutup-arsip>✕ Tutup</button>
            <button class="tombol" data-cetak>🖨 Cetak ulang (F4)</button>
            <button class="tombol" data-word>⤓ Word</button></div>
            <p class="kecil" style="margin:6px 0 0">Dicetak persis seperti saat diterbitkan (data barang & penerima saat itu)${arsip.terbitWaktu ? " — terbit " + esc(App.waktu(arsip.terbitWaktu) || "") + (arsip.terbitOleh ? " oleh " + esc(arsip.terbitOleh) : "") : ""}.</p></div>
          ${suratKolektif(arsip.daftar || [], arsip.noBa, arsip.tglBa, arsip.status === "Draf")}`;
      }
      const kembali = st.jenisDok === "kembali";
      const calon = rekam.filter((r) => (kembali ? r.status === "Dikembalikan" : st.jenisDok === "kolektif" ? r.status === "Aktif" : true))
        .filter((r) => cocokJenis(r, st.jenisBarang))
        .filter((r) => cocok([r.nama, r.nip, brg(r).nama, brg(r).merk, brg(r).noPolisi, brg(r).noPabrik, r.noBast].join(" ")))
        .sort((a, b) => (a.status === "Aktif" ? 0 : 1) - (b.status === "Aktif" ? 0 : 1) || bandingUrut(a, brg(a), b, brg(b)));
      const dipilih = calon.filter((r) => st.pilihDok.has(r.id));
      let dok = "";
      if (dipilih.length) {
        if (st.jenisDok === "kolektif") dok = suratKolektif(dipilih, st.noKolektif, st.tglKolektif || hariIni(), true);
        else if (kembali) dok = dipilih.slice().sort(urutLampiran).map(suratKembali).join("");
        else dok = dipilih.slice().sort(urutLampiran).map(suratPerorangan).join("");
      }
      const labelBarang = (r) => { const b = brg(r); return [b.nama, b.merk, identitas(b)].filter(Boolean).join(" · "); };
      // BAST perorangan yang belum terbit: nomor & tanggal bisa diisi langsung (boleh kosong dulu) — tersimpan sebagai draf
      const isiDraf = (r) => st.jenisDok === "perorangan" && bisaTulis && r.status === "Aktif" && !bastTerbit(r);
      return `
        <div class="kartu tak-cetak">
          <div class="baris-alat">
            <label class="kecil">Jenis dokumen
              <select class="jenis-dok">
                <option value="perorangan"${st.jenisDok === "perorangan" ? " selected" : ""}>BAST perorangan (satu berita acara per barang)</option>
                <option value="kolektif"${st.jenisDok === "kolektif" ? " selected" : ""}>BAST kolektif (satu berita acara + lampiran daftar penerima)</option>
                <option value="kembali"${kembali ? " selected" : ""}>BAST Pengembalian barang</option>
              </select></label>
            <label class="kecil">Barang
              <select class="jenis-barang">${["Semua", "Laptop", "Kendaraan"].map((j) => `<option value="${j}"${st.jenisBarang === j ? " selected" : ""}>${j === "Semua" ? "Laptop & kendaraan" : j === "Laptop" ? "Laptop saja" : "Kendaraan saja"}</option>`).join("")}</select></label>
            ${st.jenisDok === "kolektif" ? `<label class="kecil">Nomor BA <input type="text" class="no-kolektif" value="${esc(st.noKolektif)}" placeholder="mis. 028/ /BAST-BMD/2026" style="min-width:220px"></label>
              <label class="kecil">Tanggal <input type="date" class="tgl-kolektif" value="${esc(st.tglKolektif || hariIni())}"></label>` : ""}
            <input type="search" class="cari" placeholder="Cari pegawai / barang…" value="${esc(st.cari)}">
            ${pilihUrut()}${tombolSingkatan()}
          </div>
          <div class="tabel-bungkus" style="max-height:300px;overflow:auto"><table><thead><tr><th class="tengah"><input type="checkbox" class="pilih-semua-dok" title="Pilih semua"${calon.length && dipilih.length === calon.length ? " checked" : ""}></th>
            <th>Pemegang</th><th>Barang</th><th>${kembali ? "No. / Tgl BAST Pengembalian" : "No. / Tgl BAST"}</th>${kembali ? "" : "<th>Status BAST</th>"}<th>Pemegang</th></tr></thead><tbody>
            ${calon.map((r) => `<tr><td class="tengah"><input type="checkbox" class="pilih-dok" value="${esc(r.id)}"${st.pilihDok.has(r.id) ? " checked" : ""}></td>
              <td>${esc(r.nama)}${r.nip ? `<br><span class="kecil">NIP ${esc(r.nip)}</span>` : ""}</td><td>${kendaraanR(r) ? "🚗" : "💻"} ${esc(labelBarang(r))}</td>
              <td>${isiDraf(r) ? `<input type="text" class="bast-no" data-id="${esc(r.id)}" value="${esc(r.noBast || "")}" placeholder="Nomor (boleh kosong)" style="min-width:190px"><br><input type="date" class="bast-tgl" data-id="${esc(r.id)}" value="${esc(r.tglBast || "")}">`
                : `${esc((kembali ? r.noBaKembali : r.noBast) || "-")}<br><span class="kecil">${esc(tglPanjang(kembali ? r.tglKembali : r.tglBast))}</span>`}${!kembali && Array.isArray(r.riwayatBast) && r.riwayatBast.length ? `<br><span class="kecil coret-lama">sebelumnya: ${r.riwayatBast.map((x) => esc(x.no || "-")).join(", ")}</span>` : ""}</td>
              ${kembali ? "" : `<td>${bastTerbit(r) ? `<span class="lencana st-berlaku">✅ Terbit${r.bastJenis === "kolektif" ? " (kolektif)" : ""}</span>` : '<span class="lencana st-draf">📝 Belum terbit</span>'}</td>`}
              <td>${r.status === "Aktif" ? '<span class="lencana">Aktif</span>' : '<span class="lencana" style="background:#eee;color:#555">Dikembalikan</span>'}</td></tr>`).join("") ||
              `<tr><td colspan="6" class="kosong">${kembali ? "Belum ada barang yang dikembalikan. Pengembalian dicatat lewat tombol ↩️ Kembalikan di tab Laptop / Kendaraan Dinas." : "Belum ada pemegang. Tetapkan dulu di tab Laptop atau Kendaraan Dinas."}</td></tr>`}
          </tbody></table></div>
          <div class="baris-alat" style="margin:8px 0 0">
            <span class="kecil">${App.rp(dipilih.length)} dipilih</span><span class="dorong"></span>
            <button class="tombol" data-cetak${dipilih.length ? "" : " disabled"} title="${kembali ? "Cetak BAST Pengembalian" : "Cetak untuk diperiksa / diparaf — bertanda KONSEP bila belum diterbitkan"}">🖨 ${kembali ? "Cetak (F4)" : "Cetak konsep"}</button>
            <button class="tombol" data-word${dipilih.length ? "" : " disabled"}>⤓ Word</button>
            ${!kembali && bisaTulis ? `<button class="tombol utama" data-terbit-bast${dipilih.length && dipilih.every((r) => r.status === "Aktif") ? "" : " disabled"} title="Beri nomor & tanggal, kunci sebagai BAST yang berlaku, lalu cetak. BAST lama barang yang sama tetap tercatat di riwayat.">📢 Terbitkan &amp; cetak</button>` : ""}
          </div>
          ${!kembali ? `<p class="kecil" style="margin:6px 0 0">${st.jenisDok === "perorangan" && bisaTulis ? "Nomor &amp; tanggal BAST yang belum terbit bisa diisi langsung di tabel — <b>boleh dikosongkan dulu</b> (dicetak titik-titik), tersimpan otomatis sebagai draf. " : ""}Alur: pilih barang → <b>🖨 Cetak konsep</b> untuk diperiksa → <b>📢 Terbitkan &amp; cetak</b>. Setelah terbit, BAST itulah yang berlaku;
            BAST sebelumnya untuk barang yang sama otomatis menjadi riwayat (terlihat di tab 🕘 Riwayat).</p>` : ""}
          <p class="kecil" style="margin:6px 0 0">Penandatangan diambil dari menu <a href="#/spj-penandatangan">Penandatangan</a> (peran <b>Pengguna Anggaran</b> dan <b>Pengurus Barang</b>); pangkat/jabatan pemegang dari <a href="#/spj-pegawai">Daftar Pegawai</a> saat ditetapkan.
            Lampiran BAST kolektif dicetak F4 mendatar. Untuk PDF: Cetak → pilih “Simpan sebagai PDF”.</p>
        </div>
        ${editorKet("dokumen")}
        ${dok || '<div class="kartu tak-cetak"><p class="kecil">Centang satu atau beberapa baris di atas untuk menampilkan dokumennya di sini.</p></div>'}`;
    }

    // ---------- SK Pemegang (boleh lebih dari satu per tahun) ----------
    const OBJEK = { Semua: "KENDARAAN DINAS DAN LAPTOP", Kendaraan: "KENDARAAN DINAS JABATAN DAN OPERASIONAL", Laptop: "LAPTOP" };
    const RE_OBJEK = /KENDARAAN DINAS JABATAN DAN OPERASIONAL|KENDARAAN DINAS DAN LAPTOP(?:\s*\/\s*PERALATAN)?|KENDARAAN DINAS|LAPTOP(?:\s*\/\s*PERALATAN)?/gi;
    const gantiObjek = (teks, cakupan) => String(teks || "").replace(RE_OBJEK, (m) => (m === m.toUpperCase() ? OBJEK[cakupan] : OBJEK[cakupan].toLowerCase()));
    const SK_AWAL = (cakupan) => {
      cakupan = cakupan || "Semua";
      return {
        noSk: "",
        tglSk: hariIni(),
        pejabatSk: App.pecahJabatan("KEPALA " + OPD_UP + " " + KAB_UP, 46).join("\n"),
        tentang: "PENETAPAN PEMEGANG / PENGGUNA " + OBJEK[cakupan] + "\nPADA " + OPD_UP + "\n" + KAB_UP,
        cakupan,
        menimbang: gantiObjek("bahwa dalam rangka tertib administrasi, pengamanan, dan pemeliharaan Barang Milik Daerah, perlu menetapkan pegawai yang menjadi pemegang/pengguna Barang Milik Daerah berupa kendaraan dinas dan laptop;\n", cakupan) +
          "bahwa berdasarkan pertimbangan sebagaimana dimaksud dalam huruf a, perlu menetapkan Keputusan tentang Penetapan Pemegang / Pengguna Barang Milik Daerah;",
        mengingat: "Peraturan Pemerintah Nomor 27 Tahun 2014 tentang Pengelolaan Barang Milik Negara/Daerah sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 28 Tahun 2020;\n" +
          "Peraturan Menteri Dalam Negeri Nomor 19 Tahun 2016 tentang Pedoman Pengelolaan Barang Milik Daerah sebagaimana telah diubah dengan Peraturan Menteri Dalam Negeri Nomor 7 Tahun 2024;\n" +
          "Peraturan Menteri Dalam Negeri Nomor 47 Tahun 2021 tentang Tata Cara Pelaksanaan Pembukuan, Inventarisasi, dan Pelaporan Barang Milik Daerah;",
        tembusan: "Bupati Bengkulu Selatan (sebagai laporan);\nSekretaris Daerah Kabupaten Bengkulu Selatan selaku Pengelola Barang;\n" + INSTANSI_ASET + ";\nYang bersangkutan;\nArsip.",
      };
    };
    // Bidang Aset ada di Badan Keuangan Daerah (bukan BPKAD). Draf SK lama yang masih memuat nama lama ikut dibetulkan;
    // SK yang sudah TERBIT tidak diubah (dokumen resmi).
    const INSTANSI_ASET = "Kepala Badan Keuangan Daerah Kabupaten Bengkulu Selatan";
    const betulkanInstansi = (t) => String(t || "").replace(/Kepala Badan Pengelola Keuangan dan Aset Daerah Kabupaten Bengkulu Selatan/gi, INSTANSI_ASET);
    const skTerpilih = () => (st.skId && st.skId !== "baru" ? daftarSk.find((s) => s.id === st.skId) : null);
    const nilaiSk = () => {
      const s = skTerpilih();
      const dasar = SK_AWAL((st.skForm && st.skForm.cakupan) || (s && s.cakupan) || "Semua");
      const tersimpan = s ? Object.fromEntries(Object.entries(s).filter(([k, v]) => !k.startsWith("_") && v != null && v !== "")) : {};
      const hasil = Object.assign(dasar, tersimpan, st.skForm || {});
      if (!s || !skTerbit(s)) hasil.tembusan = betulkanInstansi(hasil.tembusan);
      return hasil;
    };
    const HURUF = "abcdefghijklmnopqrstuvwxyz";
    const DIKTUM = ["KESATU", "KEDUA", "KETIGA", "KEEMPAT", "KELIMA", "KEENAM", "KETUJUH"];
    const baris = (t) => String(t || "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
    const nomorTeks = (no) => (no ? (/^nomor/i.test(no) ? no.toUpperCase() : "NOMOR " + no) : "NOMOR " + titik);
    // singkatan bidang untuk kolom pemegang di SK & BAST
    const SINGKAT_BID = { "Sekretariat": "Sekretariat", "Bidang Perencanaan, Pengendalian dan Evaluasi Pembangunan Daerah": "P2EPD",
      "Bidang Perekonomian, SDA dan Infrastruktur": "PSI", "Bidang Pemerintahan dan Pembangunan Manusia": "PPM", "Bidang Penelitian dan Pengembangan": "Litbang" };
    // singkatan yang diubah Admin (tombol 🏷 Singkatan bidang) disimpan di catatan.singkatBid dan berlaku untuk semua pengguna
    const singkatBid = (bd) => { const n = bd ? App.namaBidang(bd) : ""; const u = (catatan.singkatBid || {})[n]; return (u != null && u !== "" ? u : SINGKAT_BID[n]) || n || ""; };
    async function aturSingkatan() {
      const daftar = (K.bidang || []).map(App.namaBidang).filter((b) => b && b !== "Lainnya");
      const h = await App.formDialog("🏷 Singkatan bidang (dicetak di SK & BAST)", [{ id: "info", tipe: "info", nilai: "Dipakai di kolom Pemegang pada lampiran SK dan BAST, mis. “Perencana Ahli Muda · <b>PSI</b>”. Kosongkan untuk kembali ke singkatan bawaan." }]
        .concat(daftar.map((b, i) => ({ id: "b" + i, label: b + (SINGKAT_BID[b] ? " (bawaan: " + SINGKAT_BID[b] + ")" : ""), nilai: (catatan.singkatBid || {})[b] || "" }))));
      if (!h) return;
      const peta = {};
      daftar.forEach((b, i) => { const v = String(h["b" + i] || "").trim(); if (v) peta[b] = v; });
      const d = Object.assign({ id: "catatan", tipe: "pengaturan", isi: {} }, catatan, { singkatBid: peta, _oleh: oleh(), _waktu: new Date().toISOString() });
      try { await App.db.simpan(KOL, d); App.toast("Singkatan bidang tersimpan."); await muat(); gambar(); }
      catch (e) { pesanGagal(e); }
    }
    const tombolSingkatan = () => (bisaTulis ? `<button type="button" class="tombol" data-singkatan title="Ubah singkatan bidang yang dicetak di SK & BAST">🏷 Singkatan bidang</button>` : "");
    // urutan dokumen: kendaraan dulu, lalu per bidang (urutan bidang di Pengaturan), lalu nama
    const urutBidR = (r) => { const i = (K.bidang || []).map(App.namaBidang).indexOf(r.bidang ? App.namaBidang(r.bidang) : ""); return i >= 0 ? i : 99; };
    const urutLampiran = (a, b) => (kendaraanR(a) ? 0 : 1) - (kendaraanR(b) ? 0 : 1) || bandingUrut(a, brg(a), b, brg(b));
    // satu sel: Nama (tebal) / NIP / Jabatan · Bidang (singkatan)
    const selPemegang = (r) => `<b>${esc(r.nama || "")}</b>${r.nip ? '<br><span style="white-space:nowrap">NIP&nbsp;' + esc(r.nip) + "</span>" : ""}${r.jabatan || r.bidang ? "<br>" + esc([r.jabatan, singkatBid(r.bidang)].filter(Boolean).join(" · ")) : ""}`;
    const ribu = (v) => (Number(v) ? (Number(v) / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 }) : "-");
    const daftarAktifSk = (cakupan) => rekam.filter((r) => r.status === "Aktif" && cocokJenis(r, cakupan)).sort(urutLampiran);
    // lampiran: SK yang sudah TERBIT memakai salinan yang dibekukan saat terbit (bisa dicetak ulang persis);
    // SK DRAF selalu mengikuti pemegang aktif saat ini.
    const daftarLampiran = (s, sk) => (sk && skTerbit(sk) && Array.isArray(sk.daftar) ? sk.daftar.filter((r) => cocokJenis(r, s.cakupan)).sort(urutLampiran) : daftarAktifSk(s.cakupan));

    const tglPendek = (iso) => { if (!iso) return ""; const [y, m, d] = String(iso).split("-"); return d && m && y ? d + "-" + m + "-" + y : iso; };
    function tabelLampLaptop(rows) {
      const kk = kelasKet("sk");
      const total = rows.reduce((s, r) => s + (Number(brg(r).harga) || 0), 0);
      return `<table class="tabel-surat lamp-sk"><thead><tr><th>NO.</th>${thS("JENIS / NAMA BARANG", "KIB B")}${thS("KODE BARANG", "KIB B")}${thS("NOREG", "KIB B")}${thS("TAHUN PEROLEHAN", "KIB B")}${thS("MERK / TYPE", "KIB B / SK")}${thS("NO. SERI", "KIB B / SK")}${thS("HARGA (Ribuan Rp)", "KIB B")}${thS("PEMEGANG (NAMA / NIP / JABATAN · BIDANG)", "Daftar Pegawai")}${thS("KETERANGAN", "Aplikasi", kk)}</tr>
        <tr class="no-kolom">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<th>${n}</th>`).join("")}<th class="${kk}">10</th></tr></thead><tbody>
        ${rows.map((r, i) => { const b = brg(r); return `<tr><td class="tengah">${i + 1}</td><td>${esc(b.nama || "")}</td><td style="white-space:nowrap">${esc(b.kode || "")}</td><td class="tengah">${esc(b.register || "")}</td><td class="tengah">${esc(b.tahun || "")}</td>
          <td>${merkSel(b, r)}</td><td>${selDari(b, "noPabrik") || "-"}</td><td class="angka">${ribu(b.harga)}</td><td>${selPemegang(r)}</td><td class="${kk}">${esc(r.ket || "")}</td></tr>`; }).join("")}
        <tr class="total"><td colspan="7" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${ribu(total)}</b></td><td></td><td class="${kk}"></td></tr></tbody></table>`;
    }
    function tabelLampKendaraan(rows) {
      const kk = kelasKet("sk");
      const total = rows.reduce((s, r) => s + (Number(brg(r).harga) || 0), 0);
      const H = ["NO.", "JENIS / NAMA BARANG", "KODE BARANG", "NOREG", "TAHUN PEROLEHAN", "MERK / TYPE", "ASAL USUL", "NO. RANGKA", "NO. MESIN", "NO. POL", "NO. BPKB", "KEBERADAAN BPKB", "JATUH TEMPO PAJAK", "HARGA (Ribuan Rp)", "KONDISI", "PENGGUNA (NAMA / NIP / JABATAN · BIDANG)"];
      const S = ["", "KIB B", "KIB B", "KIB B", "KIB B", "KIB B / SK", "Aplikasi / SK", "KIB B / SK", "KIB B / SK", "KIB B / SK", "KIB B / SK", "Aplikasi / SK", "Aplikasi / SK", "KIB B", "Aplikasi", "Daftar Pegawai"];
      return `<table class="tabel-surat lamp-sk lamp-kendaraan"><thead><tr>${H.map((h, i) => thS(h, S[i])).join("")}${thS("KET.", "Aplikasi", kk)}</tr>
        <tr class="no-kolom">${H.map((h, i) => `<th>${i + 1}</th>`).join("")}<th class="${kk}">${H.length + 1}</th></tr></thead><tbody>
        ${rows.map((r, i) => { const b = brg(r); return `<tr><td class="tengah">${i + 1}</td><td>${esc(b.nama || "")}</td><td style="white-space:nowrap">${esc(b.kode || "")}</td><td class="tengah">${esc(b.register || "")}</td><td class="tengah">${esc(b.tahun || "")}</td><td>${merkSel(b, r, true)}</td>
          <td>${esc(r.asal || b.asal || "")}</td><td>${selDari(b, "noRangka")}</td><td>${selDari(b, "noMesin")}</td><td style="white-space:nowrap">${selDari(b, "noPolisi", App.nopolBersih(b.noPolisi))}</td><td>${selDari(b, "noBpkb")}</td>
          <td>${esc(r.keberadaanBpkb || "")}</td><td class="tengah">${esc(tglPendek(r.jatuhTempoPajak))}</td><td class="angka">${ribu(b.harga)}</td><td>${esc(String(r.kondisi || b.kondisi || "").toUpperCase())}</td>
          <td>${selPemegang(r)}</td><td class="${kk}">${esc(r.ket || "")}</td></tr>`; }).join("")}
        <tr class="total"><td colspan="13" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${ribu(total)}</b></td><td></td><td></td><td class="${kk}"></td></tr></tbody></table>`;
    }

    function dokumenSk() {
      const s = nilaiSk(), kp = kepala(s.tglSk), sk = skTerpilih();
      const list = daftarLampiran(s, sk);
      const kend = list.filter(kendaraanR), lain = list.filter((r) => !kendaraanR(r));
      const pejabatBaris = App.pecahJabatan(s.pejabatSk, 46);
      const pejabatTtd = App.pecahJabatan(satuBaris(s.pejabatSk).replace(/\s+KABUPATEN\s.*$/i, ""), 46);
      const objek = s.cakupan === "Kendaraan" ? "kendaraan dinas jabatan dan operasional" : s.cakupan === "Laptop" ? "laptop" : "kendaraan dinas dan laptop";
      const diktum = [
        `Menetapkan pegawai sebagaimana tercantum dalam Lampiran Keputusan ini sebagai pemegang/pengguna Barang Milik Daerah berupa ${objek} pada ${esc(OPD)} Kabupaten ${esc(kop.kabupaten || "")}.`,
        "Pemegang barang sebagaimana dimaksud dalam Diktum KESATU bertanggung jawab atas penggunaan, pemeliharaan, dan pengamanan barang yang dikuasainya, serta melaporkan setiap kerusakan atau kehilangan kepada Pengguna Barang melalui Pengurus Barang Pengguna.",
        "Pemegang barang wajib mengembalikan barang dalam keadaan lengkap melalui Pengurus Barang Pengguna dengan Berita Acara Serah Terima Pengembalian apabila mutasi, pensiun, tidak lagi memerlukan, atau diminta sewaktu-waktu oleh Pengguna Barang.",
        "Biaya pemeliharaan yang timbul sebagai akibat ditetapkannya Keputusan ini dibebankan pada Dokumen Pelaksanaan Anggaran " + esc(OPD) + " sesuai ketentuan peraturan perundang-undangan.",
        "Keputusan ini mulai berlaku pada tanggal ditetapkan, dengan ketentuan apabila di kemudian hari terdapat kekeliruan akan diadakan perbaikan sebagaimana mestinya.",
      ];
      const ttdSk = (denganTempat) => ttdKanan(`<td style="text-align:left">${denganTempat ? `<table class="tanpa-garis ditetapkan"><tr><td>Ditetapkan di</td><td>:</td><td>${esc(kop.kota || "")}</td></tr><tr><td>pada tanggal</td><td>:</td><td>${esc(tglPanjang(s.tglSk))}</td></tr></table>` : ""}
          <div style="text-align:center"><b>${pejabatTtd.map(esc).join("<br>")},</b><div class="ruang-ttd"></div><b><u>${esc(kp.nama || titik)}</u></b>${kp.pangkat ? "<br>" + esc(kp.pangkat) : ""}<br>${nipBaris(kp.nip)}</div></td>`);
      const judulLamp = "DAFTAR PEMEGANG / PENGGUNA " + OBJEK[s.cakupan] + "<br>PADA " + esc(OPD_UP) + " " + esc(KAB_UP);
      const konsep = !(sk && skTerbit(sk)) ? tandaKonsep : "";
      return `<section class="lembar-cetak surat" data-nama="SK Pemegang">
          ${App.kopSurat()}
          ${konsep}
          <div class="judul-sk">KEPUTUSAN ${pejabatBaris.map(esc).join("<br>")}</div>
          <div class="nomor">${esc(nomorTeks(s.noSk))}</div>
          <div class="nomor">TENTANG</div>
          <div class="nomor"><b>${barisHtml(s.tentang)}</b></div>
          <div class="nomor" style="margin-top:8px"><b>${pejabatBaris.map(esc).join("<br>")},</b></div>
          <table class="tanpa-garis konsiderans">
            <tr><td>Menimbang</td><td>:</td><td><ol class="huruf">${baris(s.menimbang).map((x, i) => `<li><span>${HURUF[i]}.</span> ${esc(x)}</li>`).join("")}</ol></td></tr>
            <tr><td>Mengingat</td><td>:</td><td><ol>${baris(s.mengingat).map((x) => `<li>${esc(x)}</li>`).join("")}</ol></td></tr>
          </table>
          <div class="nomor" style="margin:10px 0"><b>MEMUTUSKAN:</b></div>
          <table class="tanpa-garis konsiderans">
            <tr><td>Menetapkan</td><td>:</td><td><b>KEPUTUSAN ${esc(satuBaris(s.pejabatSk))} TENTANG ${esc(satuBaris(s.tentang))}.</b></td></tr>
            ${diktum.map((x, i) => `<tr><td>${DIKTUM[i]}</td><td>:</td><td>${x}</td></tr>`).join("")}
          </table>
          ${ttdSk(true)}
          ${baris(s.tembusan).length ? `<div class="tembusan">Tembusan:<ol>${baris(s.tembusan).map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>` : ""}
          ${kotakKet("sk")}
        </section>
        <section class="lembar-cetak surat lanskap" data-nama="Lampiran SK">
          ${konsep}
          ${lampiranKepala(["LAMPIRAN", "KEPUTUSAN " + esc(satuBaris(s.pejabatSk)), esc(nomorTeks(s.noSk)) + (s.tglSk ? " TANGGAL " + esc(tglPanjang(s.tglSk).toUpperCase()) : ""), "TENTANG " + esc(satuBaris(s.tentang))])}
          <div class="judul-surat" style="text-decoration:none">${judulLamp}</div>
          ${!list.length ? '<p class="kecil">Belum ada pemegang aktif untuk cakupan ini.</p>' : ""}
          ${kend.length ? `${lain.length ? "<p><b>A. Kendaraan Dinas</b></p>" : ""}${tabelLampKendaraan(kend)}` : ""}
          ${lain.length ? `${kend.length ? "<p><b>B. Laptop</b></p>" : ""}${tabelLampLaptop(lain)}` : ""}
          ${ttdSk(false)}
        </section>`;
    }

    function gambarSk() {
      const s = nilaiSk(), sk = skTerpilih();
      const terkunci = !!(sk && skTerbit(sk));
      const ro = !bisaTulis || terkunci;
      const f = (id, label, tipe, petunjuk) => `<label class="isian-sk"><span>${label}</span>${tipe === "area"
        ? `<textarea data-sk="${id}" rows="2"${ro ? " readonly" : ""}>${esc(s[id])}</textarea>`
        : `<input type="${tipe || "text"}" data-sk="${id}" value="${esc(s[id])}"${ro ? " readonly" : ""}>`}${petunjuk && !ro ? `<span class="kecil">${petunjuk}</span>` : ""}</label>`;
      const ubahBelumSimpan = !!st.skForm;
      const stSk = sk ? statusSk(sk) : { kode: "draf", label: "📝 Draf baru (belum disimpan)" };
      return `
        <div class="kartu tak-cetak">
          <div class="baris-alat">
            <label class="kecil">SK yang dibuka
              <select class="pilih-sk">
                ${daftarSk.map((x) => { const t = statusSk(x); return `<option value="${esc(x.id)}"${x.id === st.skId ? " selected" : ""}>${t.kode === "berlaku" ? "✅" : t.kode === "draf" ? "📝" : t.kode === "sebagian" ? "◐" : "⏹"} ${esc(x.noSk ? "No. " + x.noSk : "(tanpa nomor)")} · ${esc(tglPanjang(x.tglSk))} · ${esc(x.cakupan === "Kendaraan" ? "Kendaraan" : x.cakupan === "Laptop" ? "Laptop" : "Kendaraan + Laptop")}</option>`; }).join("")}
                <option value="baru"${st.skId === "baru" ? " selected" : ""}>➕ SK baru…</option>
              </select></label>
            ${bisaTulis ? `<button class="tombol" data-sk-baru>➕ Buat SK baru</button>` : ""}
            ${bisaTulis && sk ? `<button class="tombol" data-sk-salin title="SK baru (draf) dengan teks seperti SK ini; nomor & tanggal dikosongkan">📄 SK baru dari SK ini</button>` : ""}
            ${pilihUrut()}${tombolSingkatan()}
            <span class="dorong"></span>
            <span class="kecil">${App.rp(daftarSk.length)} SK tersimpan</span>
          </div>
          <h2 style="margin-top:10px">${sk ? "SK " + esc(sk.noSk ? "No. " + sk.noSk : "(tanpa nomor)") : "SK baru"} ${lencanaStatus(stSk)}${ubahBelumSimpan ? ' <span class="lencana" style="background:#fff3cd;color:#8a6d00">ada perubahan belum disimpan</span>' : ""}</h2>
          ${terkunci
            ? `<div class="pita">🔒 SK ini sudah <b>diterbitkan</b>${sk.terbitWaktu ? " (" + esc(App.waktu(sk.terbitWaktu) || "") + (sk.terbitOleh ? " oleh " + esc(sk.terbitOleh) : "") + ")" : ""}: teks dan lampirannya dikunci (${App.rp((sk.daftar || []).length)} barang), jadi bisa dicetak ulang persis.
                ${stSk.kode === "berlaku" ? "Inilah SK yang <b>berlaku</b> sekarang." : "SK ini sudah menjadi <b>riwayat</b>."} Untuk perubahan pemegang, buat SK baru lalu terbitkan — SK ini otomatis tidak berlaku lagi.</div>`
            : `<div class="pita">📝 <b>Draf</b>: lampiran selalu mengikuti pemegang yang aktif saat ini, dan cetakannya bertanda “KONSEP”. Setelah benar, isi nomor &amp; tanggal lalu klik <b>📢 Terbitkan &amp; cetak</b>.
                SK sebelumnya dengan cakupan yang sama otomatis menjadi riwayat (tidak berlaku).</div>`}
          <div class="grid-sk">
            ${f("noSk", "Nomor SK", "text", "mis. 24 TAHUN 2026")}
            ${f("tglSk", "Tanggal ditetapkan", "date")}
            <label class="isian-sk"><span>Cakupan (isi lampiran)</span><select data-sk="cakupan"${ro ? " disabled" : ""}>
              ${[["Semua", "Kendaraan dinas + laptop"], ["Kendaraan", "Kendaraan dinas saja"], ["Laptop", "Laptop saja"]].map(([v, l]) => `<option value="${v}"${s.cakupan === v ? " selected" : ""}>${l}</option>`).join("")}</select>
              <span class="kecil">Mengganti cakupan ikut mengubah “Tentang” &amp; “Menimbang”.</span></label>
          </div>
          <div class="grid-sk">
            ${f("pejabatSk", "Pejabat yang menetapkan (Enter = pindah baris)", "area")}
            ${f("tentang", "Tentang (Enter = pindah baris)", "area")}
          </div>
          ${f("menimbang", "Menimbang (satu butir per baris → a, b, …)", "area")}
          ${f("mengingat", "Mengingat (satu peraturan per baris → 1, 2, …)", "area")}
          ${f("tembusan", "Tembusan (satu per baris)", "area")}
          <div class="baris-alat" style="margin:8px 0 0">
            ${bisaTulis && !terkunci ? `<button class="tombol" data-simpan-sk>💾 Simpan draf</button>
              <button class="tombol" data-sk-awal>↺ Teks bawaan</button>
              ${sk ? `<button class="tombol bahaya" data-hapus-sk>🗑 Hapus draf</button>` : ""}` : ""}
            ${bisaTulis && terkunci ? `<button class="tombol" data-sk-draf title="Bila ada yang salah setelah diterbitkan: SK kembali menjadi draf (bisa diubah), lalu terbitkan lagi">↩ Kembalikan ke draf</button>
              <button class="tombol bahaya" data-hapus-sk>🗑 Hapus SK</button>` : ""}
            <span class="dorong"></span>
            <button class="tombol" data-cetak>🖨 ${terkunci ? "Cetak ulang SK + Lampiran (F4)" : "Cetak konsep"}</button>
            <button class="tombol" data-word>⤓ Word</button>
            ${bisaTulis && !terkunci ? `<button class="tombol utama" data-terbit-sk title="Kunci teks & lampiran, jadikan SK yang berlaku, lalu cetak">📢 Terbitkan &amp; cetak</button>` : ""}
          </div>
          <p class="kecil" style="margin:6px 0 0">SK bisa dibuat lebih dari satu kali dalam setahun. Semua tersimpan di tab Riwayat dengan statusnya: 📝 Draf · ✅ Berlaku · ⏹ Diganti. Halaman lampiran dicetak F4 mendatar.</p>
        </div>
        ${editorKet("sk")}
        ${dokumenSk()}`;
    }

    // ---------- Riwayat (serah terima + dokumen tersimpan) ----------
    function gambarRiwayat() {
      const rows = rekam.filter((r) => cocokJenis(r, st.rJenis) && (st.rStatus === "Semua" || r.status === st.rStatus))
        .filter((r) => cocok([r.nama, r.nip, brg(r).nama, brg(r).merk, brg(r).noPolisi, brg(r).noPabrik, r.noBast, r.noBaKembali, r.status, r.noSkSumber].join(" ")))
        .sort((a, b) => String(b.tglBast || "").localeCompare(String(a.tglBast || "")) || String(a.nama).localeCompare(String(b.nama), "id"));
      const sks = daftarSk.filter((s) => st.rJenis === "Semua" || s.cakupan === "Semua" || s.cakupan === st.rJenis || !s.cakupan)
        .filter((s) => cocok([s.noSk, s.tentang, s.cakupan, s.tglSk].join(" ")));
      const kol = arsipKolektif.filter((a) => (a.daftar || []).some((r) => cocokJenis(r, st.rJenis)) || !(a.daftar || []).length)
        .filter((a) => cocok([a.noBa, a.tglBa, (a.daftar || []).map((r) => r.nama).join(" ")].join(" ")));
      const dok = sks.map((s) => ({ jenis: "📜 SK Pemegang", no: s.noSk, tgl: s.tglSk, status: statusSk(s), isi: (s.cakupan === "Kendaraan" ? "Kendaraan dinas" : s.cakupan === "Laptop" ? "Laptop" : "Kendaraan + laptop") + (skTerbit(s) && Array.isArray(s.daftar) ? " · " + App.rp(s.daftar.length) + " barang" : " · (lampiran mengikuti pemegang aktif)"), buka: `data-buka-sk="${esc(s.id)}"`, hapus: `data-hapus-sk-id="${esc(s.id)}"`, sumber: s._sumber }))
        .concat(kol.map((a) => ({ jenis: "📄 BAST kolektif", no: a.noBa, tgl: a.tglBa, status: statusArsip(a), isi: App.rp((a.daftar || []).length) + " barang · " + subJudul(a.daftar || []), buka: `data-buka-arsip="${esc(a.id)}"`, hapus: `data-hapus-arsip="${esc(a.id)}"` })))
        .sort((a, b) => String(b.tgl || "").localeCompare(String(a.tgl || "")));
      return `
        <div class="baris-alat tak-cetak">
          <input type="search" class="cari" placeholder="Cari pegawai / barang / nomor SK atau BAST…" value="${esc(st.cari)}">
          <select class="r-jenis">${["Semua", "Laptop", "Kendaraan"].map((j) => `<option value="${j}"${st.rJenis === j ? " selected" : ""}>${j === "Semua" ? "Laptop & kendaraan" : j === "Laptop" ? "Laptop saja" : "Kendaraan saja"}</option>`).join("")}</select>
          <select class="r-status">${[["Semua", "Semua status"], ["Aktif", "Masih dipegang"], ["Dikembalikan", "Sudah dikembalikan"]].map(([v, l]) => `<option value="${v}"${st.rStatus === v ? " selected" : ""}>${l}</option>`).join("")}</select>
          <span class="dorong"></span>
          <button class="tombol" data-excel-riwayat>⤓ Excel</button>
          ${bisaTulis && App.adalahAdmin() ? '<button class="tombol bahaya" data-reset-riwayat title="Khusus Admin: hapus SK & BAST tersimpan dan mulai penomoran dari awal">🧹 Mulai riwayat dari awal…</button>' : ""}
        </div>
        <div class="kartu"><h2>📚 Dokumen SK &amp; BAST kolektif</h2>
          <p class="kecil" style="margin-top:0">✅ Berlaku = dokumen yang dipakai sekarang · ⏹ Diganti = sudah digantikan dokumen yang terbit kemudian (tetap disimpan sebagai riwayat) · 📝 Draf = belum diterbitkan.</p>
          <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Dokumen</th><th>Nomor</th><th>Tanggal</th><th>Isi</th><th>Status</th><th class="aksi"></th></tr></thead><tbody>
          ${dok.map((d, i) => `<tr class="${d.status.kode === "diganti" ? "baris-lama" : ""}"><td>${i + 1}</td><td>${d.jenis}${d.sumber ? `<br><span class="kecil">${esc(d.sumber)}</span>` : ""}</td><td>${esc(d.no || "-")}</td><td>${esc(tglPanjang(d.tgl))}</td><td>${esc(d.isi)}</td><td>${lencanaStatus(d.status)}</td>
            <td class="aksi" style="white-space:nowrap"><button class="tombol kecil-btn" ${d.buka}>🖨 Buka / cetak ulang</button>${bisaTulis ? ` <button class="tombol kecil-btn bahaya" ${d.hapus}>Hapus</button>` : ""}</td></tr>`).join("") ||
            '<tr><td colspan="7" class="kosong">Belum ada SK atau BAST kolektif. Buat di tab SK Pemegang atau BAST, lalu klik 📢 Terbitkan &amp; cetak.</td></tr>'}
          </tbody></table></div></div>
        <div class="kartu"><h2>🤝 Riwayat serah terima per barang</h2><div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Pemegang</th><th>Barang</th><th>No. / Tgl BAST</th><th>Kelengkapan</th><th>Status</th><th>Pengembalian</th><th>Keterangan</th><th class="aksi"></th></tr></thead><tbody>
          ${rows.map((r, i) => { const b = brg(r); return `<tr><td>${i + 1}</td><td>${esc(r.nama)}${r.nip ? `<br><span class="kecil">NIP ${esc(r.nip)}</span>` : ""}</td>
            <td>${kendaraanR(r) ? "🚗" : "💻"} ${esc(b.nama || "")}<br><span class="kecil">${esc([b.merk, identitas(b), b.kode, b.register && "Reg. " + b.register].filter(Boolean).join(" · "))}</span></td>
            <td>${esc(r.noBast || "-")} ${bastTerbit(r) ? '<span class="lencana st-berlaku">terbit</span>' : '<span class="lencana st-draf">draf</span>'}<br><span class="kecil">${esc(tglPanjang(r.tglBast))}${r.noSkSumber ? "<br>SK " + esc(r.noSkSumber) : ""}</span>
              ${Array.isArray(r.riwayatBast) && r.riwayatBast.length ? `<div class="kecil coret-lama">BAST sebelumnya: ${r.riwayatBast.map((x) => esc((x.no || "-") + (x.tgl ? " (" + tglPendek(x.tgl) + ")" : ""))).join("; ")}</div>` : ""}
              ${Array.isArray(r.riwayatSk) && r.riwayatSk.length ? `<div class="kecil coret-lama">SK sebelumnya: ${r.riwayatSk.map((x) => esc(x.no || "-")).join("; ")}</div>` : ""}</td><td>${esc(r.kelengkapan || "")}</td>
            <td>${r.status === "Aktif" ? '<span class="lencana">Aktif</span>' : '<span class="lencana" style="background:#eee;color:#555">Dikembalikan</span>'}</td>
            <td>${r.status === "Dikembalikan" ? esc(tglPanjang(r.tglKembali)) + (r.noBaKembali ? `<br><span class="kecil">${esc(r.noBaKembali)}</span>` : "") + (r.alasanKembali ? `<br><span class="kecil">${esc(r.alasanKembali)}</span>` : "") : ""}</td>
            <td>${esc(r.ket || "")}</td>
            <td class="aksi" style="white-space:nowrap"><button class="tombol kecil-btn" data-bast="${esc(r.id)}">📄 BAST</button>
              ${r.status === "Dikembalikan" ? `<button class="tombol kecil-btn" data-bast-kembali="${esc(r.id)}">📄 BAST Pengembalian</button>` : bisaTulis ? `<button class="tombol kecil-btn" data-kembali="${esc(r.id)}">↩️ Kembalikan</button>` : ""}
              ${bisaTulis ? `<button class="tombol kecil-btn" data-ubah-rekam="${esc(r.id)}">Ubah</button> <button class="tombol kecil-btn bahaya" data-hapus-rekam="${esc(r.id)}">Hapus</button>` : ""}</td></tr>`; }).join("") ||
            '<tr><td colspan="9" class="kosong">Belum ada riwayat serah terima.</td></tr>'}
        </tbody></table></div></div>`;
    }

    // ---------- aksi: tetapkan, kembalikan, ubah, hapus ----------
    const oleh = () => { const p = App.pengguna || {}; return (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""); };
    const pesanGagal = (e) => App.toast(/permission|insufficient/i.test(e.message || "") ? "Akun Anda tidak punya izin untuk menyimpan data ini." : "Gagal menyimpan: " + e.message, 7000);
    const idBaru = (awal) => awal + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    async function sinkronPemakai(b, nama) {
      if (!bisaKib || !b || b._yatim || (b.pemakai || "") === nama) return;
      const kini = new Date().toISOString();
      const d = Object.assign({}, b, { pemakai: nama, _oleh: oleh(), _waktu: kini });
      try { await App.db.simpanBanyak("kib_b", [d], { aksi: "Ubah", ket: "Pemakai → " + (nama || "(kosong)") }); }
      catch (e) { console.warn("Pemakai di KIB B tidak diperbarui:", e.message); }
    }
    const SALIN_BARANG = ["nama", "kode", "register", "merk", "ukuran", "tahun", "noPabrik", "noRangka", "noMesin", "noPolisi", "noBpkb", "kondisi", "harga", "asal"];
    const salinBarang = (b) => { const s = {}; SALIN_BARANG.forEach((k) => { if (b[k] != null && b[k] !== "") s[k] = b[k]; }); return s; };

    async function tetapkan(idBarang) {
      const b = petaBarang()[idBarang];
      if (!b) return;
      if (aktifUntuk(b.id)) return App.toast("Barang ini sudah punya pemegang. Kembalikan dulu bila akan diganti.", 5000);
      const kend = App.adalahKendaraan(b);
      const isian = [
        { id: "info", label: "Barang", tipe: "info", nilai: esc([b.nama, b.merk, identitas(b), b.kode, b.register && "Reg. " + b.register].filter(Boolean).join(" · ")) },
        { id: "pegawai", label: "Pegawai — cari & pilih dari Daftar Pegawai", tipe: "pilih", cari: true, nilai: "", pilihan: [{ nilai: "", label: pegawai.length ? "— pilih pegawai, atau isi manual di bawah —" : "(Daftar Pegawai masih kosong — isi manual di bawah)" }]
            .concat(pegawai.map((p) => ({ nilai: p.id, label: p.nama + (p.nip ? " — " + p.nip : "") + (p.jabatan ? " — " + p.jabatan : "") }))) },
        { id: "namaManual", label: "Nama (terisi otomatis dari Daftar Pegawai; isi sendiri bila tidak ada di daftar)", nilai: b.pemakai && !pegawai.some((p) => p.nama === b.pemakai) ? b.pemakai : "" },
        { id: "nipManual", label: "NIP (otomatis)" },
        { id: "jabatanManual", label: "Jabatan (otomatis; boleh diubah)" },
        { id: "noBast", label: "Nomor BAST", petunjuk: "Boleh dikosongkan dulu, diisi kemudian lewat Riwayat → Ubah" },
        { id: "tglBast", label: "Tanggal BAST", tipe: "date", nilai: hariIni() },
        { id: "kondisi", label: "Kondisi saat diserahkan", tipe: "pilih", pilihan: KONDISI, nilai: b.kondisi || "Baik" },
        { id: "kelengkapan", label: "Kelengkapan", nilai: kend ? "STNK, kunci" : "Charger/adaptor, tas", petunjuk: kend ? "Contoh: STNK, 2 kunci, buku servis" : "Contoh: charger, tas, mouse" },
      ];
      if (kend) isian.push(
        { id: "asal", label: "Asal usul", nilai: b.asal || "Pembelian" },
        { id: "keberadaanBpkb", label: "Keberadaan BPKB", nilai: "Pengurus Barang Pengguna" },
        { id: "jatuhTempoPajak", label: "Jatuh tempo pajak", tipe: "date" });
      isian.push({ id: "ket", label: "Keterangan (opsional)" });
      const janji = App.formDialog("Tetapkan pemegang: " + (b.nama || "barang"), isian, "Tetapkan");
      isiOtomatisPegawai(document.body.lastElementChild, "pegawai", { nama: "namaManual", nip: "nipManual", jabatan: "jabatanManual" });
      const h = await janji;
      if (!h) return;
      const pg = pegawai.find((p) => p.id === h.pegawai && (!h.namaManual || kunciNama(h.namaManual) === kunciNama(p.nama)));
      const nama = h.namaManual || (pg ? pg.nama : "");
      if (!nama) return App.toast("Pilih pegawai atau isi nama pemegang.", 5000);
      if (!yakinRangkap({ pegawaiId: pg ? pg.id : "", nama }, kend ? "K" : App.adalahKomputerPegang(b) ? "L" : "A")) return;
      const kini = new Date().toISOString();
      const d = {
        id: idBaru("serah"),
        tipe: "serah", status: "Aktif", jenis: kend ? "Kendaraan" : "Laptop",
        barangId: b.id, barang: salinBarang(b),
        pegawaiId: pg ? pg.id : "", nama, nip: h.nipManual || (pg ? pg.nip || "" : ""), jabatan: h.jabatanManual || (pg ? pg.jabatan || "" : ""),
        pangkat: pg ? pg.pangkat || "" : "", golongan: pg ? pg.golongan || "" : "", bidang: pg ? pg.bidang || "" : "",
        noBast: h.noBast, tglBast: h.tglBast, kondisi: h.kondisi, kelengkapan: h.kelengkapan, ket: h.ket,
        asal: h.asal || "", keberadaanBpkb: h.keberadaanBpkb || "", jatuhTempoPajak: h.jatuhTempoPajak || "",
        _oleh: oleh(), _waktu: kini, _dibuatOleh: oleh(), _dibuatWaktu: kini,
      };
      try {
        await App.db.simpanBanyak(KOL, [d], { aksi: "Tetapkan pemegang", ket: nama + " ← " + [b.nama, identitas(b)].filter(Boolean).join(" ") });
        await sinkronPemakai(b, nama);
        App.toast("✅ " + nama + " ditetapkan sebagai pemegang.", 4000);
        await muat();
        gambar();
      } catch (e) { pesanGagal(e); }
    }

    // di jendela isian: memilih pegawai → nama / NIP / jabatan ikut terisi dari Daftar Pegawai
    function isiOtomatisPegawai(dlg, idPilih, peta) {
      const s = dlg && dlg.querySelector("#fd_" + idPilih);
      if (!s) return;
      s.addEventListener("change", () => {
        const p = pegawai.find((x) => x.id === s.value);
        if (!p) return;
        Object.entries(peta).forEach(([k, idIsian]) => { const e = dlg.querySelector("#fd_" + idIsian); if (e) { e.value = p[k] || ""; App.pasTinggi(dlg); } });
      });
    }

    // ✏️ Ubah data satu baris di tab Laptop & PC / Kendaraan: data barang disimpan ke KIB B, data pemegang ke catatan pemegang,
    // dan NIP / jabatan pegawai terdaftar ke Daftar Pegawai — jadi perbaikan tidak tertimpa lagi oleh sumbernya.
    async function ubahData(idBaris) {
      const kib = petaBarang()[idBaris] || null;
      const r = aktifUntuk(idBaris) || null;
      if (!kib && !r) return;
      const b = kib ? lengkapiDari(Object.assign({}, kib), r) : brg(r);
      const kend = kib ? App.adalahKendaraan(kib) : kendaraanR(r);
      const bisaPg = App.bolehTulis("spj-pegawai");
      const FB = kend
        ? [["nama", "Jenis / nama barang"], ["merk", "Merk / type (KIB B)"], ["tahun", "Tahun perolehan"], ["noPolisi", "Nomor polisi"], ["ukuran", "CC"], ["noRangka", "Nomor rangka"], ["noMesin", "Nomor mesin"], ["noBpkb", "Nomor BPKB"]]
        : [["nama", "Jenis / nama barang"], ["merk", "Merk / type (KIB B)"], ["tahun", "Tahun perolehan"], ["noPabrik", "Nomor seri pabrik"]];
      const isian = [{ id: "info", label: "Barang", tipe: "info", nilai: kib
        ? "Kode barang <b>" + esc(kib.kode || "-") + "</b> · Noreg <b>" + esc(kib.register || "-") + "</b> (tidak diubah: kunci pencocokan dengan BMD).<br>Data barang di bawah disimpan ke <b>KIB B</b>" + (bisaKib ? "" : " — <span style='color:var(--bahaya)'>akun Anda tidak punya hak ubah KIB B</span>") + "."
        : "Barang ini tidak ada di KIB B; perubahan hanya disimpan di catatan pemegang." }];
      FB.forEach(([k, l]) => isian.push({ id: "b_" + k, label: l, nilai: b[k] || "" }));
      // kondisi KIB yang tidak ada di daftar pilihan tetap ditawarkan apa adanya (tidak berubah diam-diam saat disimpan)
      const pilKondisi = !b.kondisi ? [{ nilai: "", label: "— (kosong di KIB) —" }].concat(KONDISI) : KONDISI.includes(b.kondisi) ? KONDISI : [b.kondisi].concat(KONDISI);
      isian.push({ id: "b_kondisi", label: "Kondisi", tipe: "pilih", pilihan: pilKondisi, nilai: b.kondisi || "" });
      if (r) {
        const pgNow = pegawai.find((p) => p.id === r.pegawaiId);
        isian.push(
          { id: "merkSk", label: "Merk / type menurut SK (ditandai “SK”)", nilai: r.merkSk || "" },
          { id: "pegawaiId", label: "Pemegang — cari & pilih dari Daftar Pegawai", tipe: "pilih", cari: true, nilai: pgNow ? pgNow.id : "",
            pilihan: [{ nilai: "", label: "— tidak terdaftar: pakai nama / NIP / jabatan di bawah —" }].concat(pegawai.map((p) => ({ nilai: p.id, label: p.nama + (p.nip ? " — " + p.nip : "") }))) },
          { id: "nama", label: "Nama pemegang", nilai: r.nama || "" },
          { id: "nip", label: "NIP" + (bisaPg ? " (pegawai terdaftar: ikut diperbarui di Daftar Pegawai)" : ""), nilai: r.nip || "" },
          { id: "jabatan", label: "Jabatan" + (bisaPg ? " (pegawai terdaftar: ikut diperbarui di Daftar Pegawai)" : ""), nilai: r.jabatan || "" },
          { id: "noBast", label: "Nomor BAST", nilai: r.noBast || "" },
          { id: "tglBast", label: "Tanggal BAST", tipe: "date", nilai: r.tglBast || "" },
          { id: "kelengkapan", label: "Kelengkapan", nilai: r.kelengkapan || "" },
          { id: "ket", label: "Keterangan", nilai: r.ket || "" });
      }
      const janji = App.formDialog("Ubah data: " + [b.nama, kib && kib.register && "Noreg " + kib.register].filter(Boolean).join(" · "), isian);
      // memilih pegawai → nama / NIP / jabatan langsung terisi dari Daftar Pegawai
      isiOtomatisPegawai(document.body.lastElementChild, "pegawaiId", { nama: "nama", nip: "nip", jabatan: "jabatan" });
      const h = await janji;
      if (!h) return;
      const kini = new Date().toISOString(), o = oleh();
      const ubahB = {};
      FB.map(([k]) => k).concat(["kondisi"]).forEach((k) => { const v = String(h["b_" + k] == null ? "" : h["b_" + k]).trim(); if (v !== String(b[k] == null ? "" : b[k])) ubahB[k] = v; });
      try {
        // 1) KIB B
        if (kib && Object.keys(ubahB).length) {
          if (!bisaKib) return App.toast("Akun Anda tidak punya hak mengubah KIB B. Data barang tidak disimpan.", 6000);
          await App.db.simpanBanyak("kib_b", [Object.assign({}, kib, ubahB, { _oleh: o, _waktu: kini })], { aksi: "Ubah", ket: "Dari Pemegang Barang: " + Object.keys(ubahB).join(", ") });
        }
        // 2) pemegang
        if (r) {
          const pg = pegawai.find((p) => p.id === h.pegawaiId) || null;
          const d = Object.assign({}, r, {
            merkSk: (h.merkSk || "").trim(), noBast: h.noBast, tglBast: h.tglBast, kelengkapan: h.kelengkapan, ket: h.ket,
            barang: Object.assign({}, r.barang || {}, ubahB),
            pegawaiId: pg ? pg.id : "", nama: (pg ? pg.nama : h.nama || "").trim(), nip: (h.nip || "").trim(), jabatan: (h.jabatan || "").trim(),
            _oleh: o, _waktu: kini,
          });
          if (pg) Object.assign(d, { pangkat: pg.pangkat || d.pangkat || "", golongan: pg.golongan || d.golongan || "", bidang: pg.bidang || d.bidang || "" });
          delete d._pgCocok;
          if (!d.nama) return App.toast("Nama pemegang tidak boleh kosong.", 5000);
          // pemegang diganti ke orang lain → periksa apakah orang itu sudah memegang barang sejenis
          if (!orangSama(d, r) && !yakinRangkap(d, kelompokPegang(r), r.id)) return;
          await App.db.simpan(KOL, d);
          // 3) Daftar Pegawai: NIP / jabatan yang dibenarkan ikut disimpan di sana
          if (pg && bisaPg && (d.nip !== String(pg.nip || "") || d.jabatan !== String(pg.jabatan || ""))) {
            await App.db.simpanBanyak("pegawai", [Object.assign({}, pg, { nip: d.nip, jabatan: d.jabatan, _oleh: o, _waktu: kini })], { aksi: "Ubah", ket: "Dari Pemegang Barang: NIP / jabatan " + pg.nama });
            App.db.lupakan("pegawai");
          }
          if (kib && d.nama !== r.nama) await sinkronPemakai(Object.assign({}, kib, ubahB), d.nama);
        }
        App.db.lupakan("kib_b");
        App.toast("✅ Tersimpan" + (Object.keys(ubahB).length && kib ? " (KIB B ikut diperbarui)" : "") + ".", 4000);
        await muat();
        gambar();
      } catch (e) { pesanGagal(e); }
    }

    function bukaDokumen(jenis, id) {
      st.tab = "dokumen"; st.jenisDok = jenis; st.cari = ""; st.arsipId = ""; st.jenisBarang = "Semua";
      st.pilihDok = new Set([id]);
      simpanLokal("tab", st.tab);
      gambar();
      window.scrollTo(0, 0);
    }

    async function kembalikan(id) {
      const r = rekam.find((x) => x.id === id);
      if (!r) return;
      const b = brg(r);
      const h = await App.formDialog("Pengembalian: " + r.nama, [
        { id: "info", label: "Barang", tipe: "info", nilai: esc([b.nama, b.merk, identitas(b)].filter(Boolean).join(" · ")) },
        { id: "tglKembali", label: "Tanggal pengembalian", tipe: "date", nilai: hariIni() },
        { id: "noBaKembali", label: "Nomor BAST Pengembalian (opsional)" },
        { id: "alasanKembali", label: "Alasan", tipe: "pilih", pilihan: ["Mutasi / pindah tugas", "Pensiun", "Tidak lagi memerlukan", "Ditarik untuk pemegang lain", "Rusak", "Lainnya"], nilai: "Mutasi / pindah tugas" },
        { id: "kondisiKembali", label: "Kondisi saat dikembalikan", tipe: "pilih", pilihan: KONDISI, nilai: b.kondisi || "Baik" },
        { id: "ketKembali", label: "Keterangan / kelengkapan yang dikembalikan" },
      ], "Simpan pengembalian");
      if (!h) return;
      const d = Object.assign({}, r, h, { status: "Dikembalikan", _oleh: oleh(), _waktu: new Date().toISOString() });
      try {
        await App.db.simpanBanyak(KOL, [d], { aksi: "Pengembalian", ket: r.nama + " → " + [b.nama, identitas(b)].filter(Boolean).join(" ") });
        const kib = petaBarang()[r.barangId];
        if (kib && kib.pemakai === r.nama) await sinkronPemakai(kib, "");
        await muat();
        if (confirm("Pengembalian tersimpan.\n\nCetak / unduh BAST Pengembalian sekarang?")) bukaDokumen("kembali", id);
        else gambar();
      } catch (e) { pesanGagal(e); }
    }

    async function ubahRekam(id) {
      const r = rekam.find((x) => x.id === id);
      if (!r) return;
      const kend = kendaraanR(r);
      const isian = [
        { id: "nama", label: "Nama pemegang" + (r._pgCocok ? " (terdaftar di Daftar Pegawai — perubahan NIP, pangkat, golongan & jabatan ikut disimpan di sana)" : " (belum ada di Daftar Pegawai)"), nilai: r.nama },
        { id: "nip", label: "NIP", nilai: r.nip },
        { id: "pangkat", label: "Pangkat", nilai: r.pangkat },
        { id: "golongan", label: "Golongan", nilai: r.golongan },
        { id: "jabatan", label: "Jabatan", nilai: r.jabatan },
        { id: "noBast", label: "Nomor BAST", nilai: r.noBast },
        { id: "tglBast", label: "Tanggal BAST", tipe: "date", nilai: r.tglBast },
        { id: "kondisi", label: "Kondisi saat diserahkan", tipe: "pilih", pilihan: KONDISI, nilai: r.kondisi || "Baik" },
        { id: "kelengkapan", label: "Kelengkapan", nilai: r.kelengkapan },
        { id: "merkSk", label: "Merk / type menurut SK (merk KIB B: " + ((petaBarang()[r.barangId] || {}).merk || "-") + ")", nilai: r.merkSk },
      ];
      if (kend) isian.push(
        { id: "asal", label: "Asal usul", nilai: r.asal },
        { id: "keberadaanBpkb", label: "Keberadaan BPKB", nilai: r.keberadaanBpkb },
        { id: "jatuhTempoPajak", label: "Jatuh tempo pajak", tipe: "date", nilai: r.jatuhTempoPajak });
      isian.push({ id: "ket", label: "Keterangan", nilai: r.ket });
      // pemegang hasil impor SK yang barangnya belum ketemu di KIB B → bisa dihubungkan
      const ids = new Set(barang.map((b) => b.id));
      const CARI_KIB = "🔍 Ketik register / merk / tahun, mis. 0000097 atau asus 2025";
      const labelKib = (b) => [b.nama, b.merk || String(b.ket || "").replace(/^Belanja( Modal)?\s*/i, "").slice(0, 45), identitas(b), b.tahun, b.register && "Reg. " + b.register, b.harga && "Rp " + App.rp(b.harga)].filter(Boolean).join(" · ");
      const calonKib = barang.filter((b) => App.adalahKendaraan(b) === kend && !aktifUntuk(b.id))
        .sort((a, b) => String(b.tahun || "").localeCompare(String(a.tahun || "")) || String(a.kode || "").localeCompare(String(b.kode || "")) || String(a.register || "").localeCompare(String(b.register || ""), "id", { numeric: true }));
      if (!ids.has(r.barangId)) {
        isian.unshift({ id: "barangId", label: "Hubungkan ke barang di KIB B", tipe: "pilih", nilai: "", cari: true, daftar: true, cariPetunjuk: CARI_KIB,
          pilihan: [{ nilai: "", label: "— belum dihubungkan (" + [brg(r).merk, identitas(brg(r))].filter(Boolean).join(" · ") + ") —" }]
            .concat(calonKib.map((b) => ({ nilai: b.id, label: labelKib(b) }))) });
      } else if (r.status === "Aktif") {
        // salah pasang (mis. hasil impor SK "≈ sejenis") → pindahkan ke barang KIB B lain yang belum ada pemegangnya
        const kini = petaBarang()[r.barangId];
        isian.unshift({ id: "barangId", label: "Barang di KIB B (ganti bila salah pasang — hanya barang yang belum ada pemegangnya)", tipe: "pilih", nilai: r.barangId, cari: true, daftar: true, cariPetunjuk: CARI_KIB,
          pilihan: [{ nilai: r.barangId, label: "✔ sekarang: " + labelKib(kini) }].concat(calonKib.map((b) => ({ nilai: b.id, label: labelKib(b) }))) });
      }
      if (r.status === "Dikembalikan") isian.push(
        { id: "tglKembali", label: "Tanggal pengembalian", tipe: "date", nilai: r.tglKembali },
        { id: "noBaKembali", label: "Nomor BAST Pengembalian", nilai: r.noBaKembali },
        { id: "alasanKembali", label: "Alasan pengembalian", nilai: r.alasanKembali },
      );
      const h = await App.formDialog("Ubah serah terima: " + r.nama, isian);
      if (!h || !h.nama) return;
      const d = Object.assign({}, r, h);
      delete d._pgCocok;
      // pemegang diganti orang lain (nama/NIP berubah) → cari ulang di Daftar Pegawai
      if (kunciNama(h.nama) !== kunciNama(r.nama) || kunciNip(h.nip) !== kunciNip(r.nip)) d.pegawaiId = "";
      if (h.barangId === "" || h.barangId == null) d.barangId = r.barangId;
      if (r.status === "Aktif" && kunciNama(h.nama) !== kunciNama(r.nama) && !yakinRangkap(d, kelompokPegang(r), r.id)) return;
      const gantiBarang = !!h.barangId && h.barangId !== r.barangId;
      const kibLama = gantiBarang ? petaBarang()[r.barangId] : null;
      if (gantiBarang) {
        if (aktifUntuk(h.barangId)) return App.toast("Barang itu sudah punya pemegang lain. Pindahkan pemegang itu dulu.", 6000);
        // data KIB B baru (register, harga, tahun …) menggantikan data barang lama; nomor seri dari SK tetap dibawa bila KIB kosong
        const b = petaBarang()[h.barangId];
        // buang isian yang berasal dari barang KIB lama (mis. merk "Acer" Reg. 91) — selain itu (nomor seri dari SK) tetap dibawa
        const dasar = Object.assign({}, r.barang || {});
        if (kibLama) SALIN_BARANG.forEach((k) => { if (kibLama[k] != null && kibLama[k] !== "" && String(dasar[k]) === String(kibLama[k])) delete dasar[k]; });
        d.barang = Object.assign(dasar, salinBarang(b));
        d.riwayatBarang = (Array.isArray(r.riwayatBarang) ? r.riwayatBarang : []).concat([{ dari: r.barangId, register: (kibLama || {}).register || "", waktu: new Date().toISOString(), oleh: oleh() }]).slice(-10);
      }
      try {
        await App.db.simpan(KOL, d);
        // pegawai terdaftar (orang sama): NIP / jabatan / pangkat / golongan yang dibenarkan ikut disimpan di Daftar Pegawai
        const pg = d.pegawaiId && pegawai.find((p) => p.id === d.pegawaiId);
        if (pg && App.bolehTulis("spj-pegawai")) {
          const ubahPg = {};
          ["nip", "jabatan", "pangkat", "golongan"].forEach((k) => { if (h[k] != null && String(h[k]).trim() !== String(pg[k] || "")) ubahPg[k] = String(h[k]).trim(); });
          if (Object.keys(ubahPg).length) {
            await App.db.simpanBanyak("pegawai", [Object.assign({}, pg, ubahPg, { _oleh: oleh(), _waktu: new Date().toISOString() })], { aksi: "Ubah", ket: "Dari Pemegang Barang: " + Object.keys(ubahPg).join(", ") + " " + pg.nama });
            App.db.lupakan("pegawai");
          }
        }
        if (kibLama && (kibLama.pemakai || "") === r.nama) await sinkronPemakai(kibLama, "");
        if (r.status === "Aktif" && (h.nama !== r.nama || gantiBarang)) await sinkronPemakai(petaBarang()[d.barangId], d.nama);
        App.toast("Tersimpan.");
        await muat();
        gambar();
      } catch (e) { pesanGagal(e); }
    }

    async function hapusRekam(id) {
      const r = rekam.find((x) => x.id === id);
      if (!r || !confirm("Hapus catatan serah terima " + r.nama + " (" + (brg(r).nama || "") + ")?\n\nHanya untuk data yang salah input. Untuk pegawai yang mutasi/pensiun gunakan “Kembalikan” agar riwayatnya tetap ada.")) return;
      try {
        await App.db.hapus(KOL, id);
        const kib = petaBarang()[r.barangId];
        if (r.status === "Aktif" && kib && kib.pemakai === r.nama) await sinkronPemakai(kib, "");
        await muat();
        gambar();
      } catch (e) { pesanGagal(e); }
    }

    async function simpanCatatan(tab, teks) {
      const d = Object.assign({ id: "catatan", tipe: "pengaturan", isi: {} }, catatan, { judul: "Catatan/keterangan Pemegang Barang (" + tab + ")" });
      d.isi = Object.assign({}, d.isi || {}, { [tab]: teks });
      try { await App.db.simpan(KOL, d); App.toast("Catatan tersimpan."); await muat(); gambar(); }
      catch (e) { pesanGagal(e); }
    }

    // SK: simpan (baru / ubah). Lampiran ikut tersimpan sebagai salinan (bisa dicetak ulang persis).
    // simpan sebagai DRAF (lampiran belum dibekukan)
    async function simpanSk(nilai) {
      const lama = skTerpilih();
      if (lama && skTerbit(lama)) return App.toast("SK ini sudah terbit dan terkunci. Klik ↩ Kembalikan ke draf bila perlu diubah.", 6000);
      const id = lama ? lama.id : idBaru("sk");
      const d = Object.assign({}, lama || {}, nilai, {
        id, tipe: "sk", status: "Draf", tahun: String(nilai.tglSk || "").slice(0, 4) || String(K.tahun),
        judul: "SK Pemegang Barang" + (nilai.noSk ? " No. " + nilai.noSk : "") + " (" + (nilai.cakupan || "Semua") + ")",
      });
      delete d.daftar;
      try {
        await App.db.simpanBanyak(KOL, [d], { aksi: lama ? "Ubah draf SK pemegang" : "Simpan draf SK pemegang", ket: d.judul });
        st.skId = id; st.skForm = null; simpanLokal("sk", id);
        App.toast("📝 Draf SK tersimpan. Bila sudah benar, klik 📢 Terbitkan & cetak.", 5000);
        await muat(); gambar();
      } catch (e) { pesanGagal(e); }
    }
    // TERBITKAN SK: teks & lampiran dikunci, SK lama dengan cakupan sama otomatis menjadi riwayat, pemegang dicatat "berdasarkan SK …"
    async function terbitkanSk(nilai) {
      const lama = skTerpilih();
      if (!String(nilai.noSk || "").trim() || !nilai.tglSk) return App.toast("Isi Nomor SK dan Tanggal ditetapkan dulu sebelum diterbitkan.", 6000);
      const cak = nilai.cakupan || "Semua";
      const list = daftarAktifSk(cak);
      if (!list.length) return App.toast("Belum ada pemegang aktif untuk cakupan ini — lampiran SK akan kosong.", 6000);
      const calonGanti = daftarSk.filter((x) => (!lama || x.id !== lama.id) && skTerbit(x) && statusSk(x).kode !== "diganti"
        && bagianCak(x.cakupan).some((b) => bagianCak(cak).includes(b)) && String(x.tglSk || "") <= nilai.tglSk);
      const dobel = daftarSk.find((x) => (!lama || x.id !== lama.id) && skTerbit(x) && String(x.noSk || "").trim() === String(nilai.noSk).trim());
      if (!confirm(`📢 Terbitkan SK Nomor ${nilai.noSk} tanggal ${tglPanjang(nilai.tglSk)}?\n\n` +
        `• Lampiran dibekukan: ${list.length} barang (pemegang aktif sekarang).\n` +
        `• Teks SK dikunci (bisa dikembalikan ke draf bila ternyata salah).\n` +
        (calonGanti.length ? `• SK yang menjadi TIDAK BERLAKU (riwayat): ${calonGanti.map((x) => "No. " + (x.noSk || "-") + " (" + tglPanjang(x.tglSk) + ")").join(", ")}.\n` : "") +
        (dobel ? `⚠ Nomor ini sama dengan SK lain yang sudah terbit (tanggal ${tglPanjang(dobel.tglSk)}). Periksa lagi!\n` : "") +
        `\nSetelah tersimpan, jendela cetak langsung dibuka.`)) return;
      const id = lama ? lama.id : idBaru("sk"), kini = new Date().toISOString(), o = oleh();
      const d = Object.assign({}, lama || {}, nilai, {
        id, tipe: "sk", status: "Terbit", terbitWaktu: kini, terbitOleh: o, tahun: String(nilai.tglSk).slice(0, 4),
        judul: "SK Pemegang Barang No. " + nilai.noSk + " (" + cak + ")", daftar: salinanArsip(list), _oleh: o, _waktu: kini,
      });
      // pemegang dalam lampiran: dicatat berdasarkan SK ini (SK sebelumnya masuk riwayatSk)
      const ubahPg = list.filter((r) => r.skSumber !== id || r.noSkSumber !== nilai.noSk).map((r) => {
        const u = Object.assign({}, r, { noSkSumber: nilai.noSk, skSumber: id, tglSkSumber: nilai.tglSk, _oleh: o, _waktu: kini });
        if (r.noSkSumber && r.skSumber !== id) u.riwayatSk = (Array.isArray(r.riwayatSk) ? r.riwayatSk : []).concat([{ no: r.noSkSumber, tgl: r.tglSkSumber || "", id: r.skSumber || "" }]).slice(-20);
        delete u._pgCocok;
        return u;
      });
      try {
        await App.db.simpanBanyak(KOL, [d], { aksi: "Terbitkan SK pemegang", ket: d.judul + " · " + list.length + " barang" });
        if (ubahPg.length) await App.db.simpanBanyak(KOL, ubahPg, { aksi: "Ubah pemegang", ket: "Berdasarkan SK " + nilai.noSk });
        st.skId = id; st.skForm = null; simpanLokal("sk", id);
        App.toast("✅ SK No. " + nilai.noSk + " terbit dan berlaku.", 5000);
        await muat(); gambar();
        setTimeout(() => window.print(), 400);
      } catch (e) { pesanGagal(e); }
    }
    async function kembaliDrafSk() {
      const s = skTerpilih();
      if (!s || !confirm("Kembalikan SK " + (s.noSk ? "No. " + s.noSk : "") + " menjadi DRAF?\n\nTeks bisa diubah lagi dan lampiran kembali mengikuti pemegang aktif saat ini. Selama menjadi draf, SK sebelumnya kembali berlaku. Setelah diperbaiki, terbitkan lagi.")) return;
      const d = Object.assign({}, s, { status: "Draf", _oleh: oleh(), _waktu: new Date().toISOString() });
      delete d.terbitWaktu; delete d.terbitOleh;
      try { await App.db.simpanBanyak(KOL, [d], { aksi: "SK dikembalikan ke draf", ket: s.judul || s.noSk || "" }); await muat(); gambar(); }
      catch (e) { pesanGagal(e); }
    }
    // BAST lama (bila sudah terbit dengan nomor lain) dipindah ke riwayatBast
    const geserBast = (r, kini) => (bastTerbit(r) && r.noBast ? (Array.isArray(r.riwayatBast) ? r.riwayatBast : []).concat([{ no: r.noBast, tgl: r.tglBast || "", jenis: r.bastJenis || "perorangan", bastId: r.bastId || "", sampai: kini }]).slice(-20) : r.riwayatBast || []);
    // DRAF BAST perorangan: nomor & tanggal diisi langsung di tabel tab BAST (boleh kosong), belum terbit
    async function simpanDrafBast(id) {
      const r = rekam.find((x) => x.id === id);
      if (!r || bastTerbit(r)) return;
      const q = (c) => w.querySelector(`.${c}[data-id="${CSS.escape(id)}"]`);
      const no = (q("bast-no") || {}).value, tgl = (q("bast-tgl") || {}).value;
      const u = Object.assign({}, r, { noBast: String(no || "").trim(), tglBast: tgl || "", bastStatus: "Draf", bastJenis: "perorangan", bastId: "", _oleh: oleh(), _waktu: new Date().toISOString() });
      delete u._pgCocok;
      try {
        await App.db.simpanBanyak(KOL, [u], { aksi: "Draf BAST", ket: (u.noBast || "(tanpa nomor)") + " " + r.nama });
        Object.assign(r, u);
        App.toast("Draf BAST " + r.nama + " tersimpan.", 2500);
        gambarUlangDok();
      } catch (e) { pesanGagal(e); }
    }
    // TERBITKAN BAST perorangan: nomor & tanggal per barang, lalu cetak
    async function terbitkanBastPerorangan(list) {
      const dlg = document.createElement("dialog");
      dlg.className = "dialog-lebar";
      dlg.innerHTML = `<form method="dialog"><div class="dialog-kepala">📢 Terbitkan BAST perorangan (${list.length})</div><div class="dialog-isi">
        <p class="kecil">Isi nomor &amp; tanggal setiap BAST. Setelah terbit, BAST inilah yang berlaku untuk barang tersebut; BAST sebelumnya (bila ada) tersimpan sebagai riwayat.</p>
        <div class="tabel-bungkus" style="max-height:55vh;overflow:auto"><table><thead><tr><th>No</th><th>Pemegang</th><th>Barang</th><th>Nomor BAST</th><th>Tanggal</th></tr></thead><tbody>
        ${list.map((r, i) => { const b = brg(r); return `<tr><td>${i + 1}</td><td>${esc(r.nama)}</td><td>${esc([b.nama, b.merk, identitas(b)].filter(Boolean).join(" · "))}${bastTerbit(r) ? `<br><span class="kecil">BAST berlaku sekarang: ${esc(r.noBast)}</span>` : ""}</td>
          <td><input class="tb-no" data-id="${esc(r.id)}" value="${esc(r.noBast || "")}" style="min-width:200px"></td><td><input type="date" class="tb-tgl" data-id="${esc(r.id)}" value="${esc(r.tglBast || hariIni())}"></td></tr>`; }).join("")}
        </tbody></table></div></div>
        <div class="dialog-kaki"><button class="tombol" value="batal" formnovalidate>Batal</button><button class="tombol utama" value="ok">📢 Terbitkan &amp; cetak</button></div></form>`;
      document.body.appendChild(dlg);
      dlg.showModal();
      const ok = await new Promise((res) => dlg.addEventListener("close", () => res(dlg.returnValue === "ok")));
      const isi = Object.fromEntries(list.map((r) => [r.id, { no: dlg.querySelector(`.tb-no[data-id="${CSS.escape(r.id)}"]`).value.trim(), tgl: dlg.querySelector(`.tb-tgl[data-id="${CSS.escape(r.id)}"]`).value }]));
      dlg.remove();
      if (!ok) return;
      const kosong = list.filter((r) => !isi[r.id].no || !isi[r.id].tgl);
      if (kosong.length) return App.toast("Nomor & tanggal BAST wajib diisi (" + kosong.map((r) => r.nama).join(", ") + ").", 7000);
      const kini = new Date().toISOString(), o = oleh();
      const data = list.map((r) => {
        const x = isi[r.id], sama = bastTerbit(r) && r.noBast === x.no && (r.tglBast || "") === x.tgl;
        const u = Object.assign({}, r, { noBast: x.no, tglBast: x.tgl, bastStatus: "Terbit", bastJenis: "perorangan", bastId: "", bastTerbitWaktu: kini, _oleh: o, _waktu: kini });
        if (!sama) u.riwayatBast = geserBast(r, kini);
        delete u._pgCocok;
        return u;
      });
      try {
        await App.db.simpanBanyak(KOL, data, { aksi: "Terbitkan BAST", ket: data.map((d) => d.noBast + " " + d.nama).join("; ") });
        App.toast("✅ " + data.length + " BAST terbit.", 4000);
        await muat(); gambar();
        setTimeout(() => window.print(), 400);
      } catch (e) { pesanGagal(e); }
    }
    // TERBITKAN BAST kolektif: satu nomor untuk semua barang terpilih, arsip dibekukan, lalu cetak
    async function terbitkanKolektif(list) {
      if (!st.noKolektif.trim()) return App.toast("Isi Nomor BA di atas dulu sebelum diterbitkan.", 6000);
      const tgl = st.tglKolektif || hariIni();
      const sudah = list.filter((r) => bastTerbit(r));
      if (!confirm(`📢 Terbitkan BAST kolektif Nomor ${st.noKolektif} tanggal ${tglPanjang(tgl)} untuk ${list.length} barang?\n\n` +
        (sudah.length ? `• ${sudah.length} barang sudah punya BAST terbit — BAST lamanya menjadi riwayat.\n` : "") +
        `• Daftar penerima & barang dibekukan (bisa dicetak ulang persis dari tab Riwayat).\n\nSetelah tersimpan, jendela cetak langsung dibuka.`)) return;
      const kini = new Date().toISOString(), o = oleh();
      const d = { id: idBaru("bastk"), tipe: "bast-kolektif", status: "Terbit", terbitWaktu: kini, terbitOleh: o, noBa: st.noKolektif.trim(), tglBa: tgl, daftar: salinanArsip(list),
        judul: "BAST kolektif No. " + st.noKolektif.trim() + " (" + list.length + " barang)", _oleh: o, _waktu: kini };
      const data = list.map((r) => {
        const u = Object.assign({}, r, { noBast: d.noBa, tglBast: tgl, bastStatus: "Terbit", bastJenis: "kolektif", bastId: d.id, bastTerbitWaktu: kini, riwayatBast: geserBast(r, kini), _oleh: o, _waktu: kini });
        delete u._pgCocok;
        return u;
      });
      try {
        await App.db.simpanBanyak(KOL, [d], { aksi: "Terbitkan BAST kolektif", ket: d.judul });
        await App.db.simpanBanyak(KOL, data, { aksi: "Ubah pemegang", ket: "BAST kolektif " + d.noBa });
        App.toast("✅ BAST kolektif No. " + d.noBa + " terbit.", 5000);
        await muat();
        st.arsipId = d.id; gambar(); window.scrollTo(0, 0);
        setTimeout(() => window.print(), 400);
      } catch (e) { pesanGagal(e); }
    }
    // 🧹 Mulai riwayat dari awal (Admin): hapus SK & BAST tersimpan, kosongkan nomor BAST/SK di pemegang aktif
    async function mulaiDariAwal() {
      const aktif = rekam.filter((r) => r.status === "Aktif"), kembali = rekam.filter((r) => r.status === "Dikembalikan");
      const dlg = document.createElement("dialog");
      dlg.innerHTML = `<form method="dialog"><div class="dialog-kepala">🧹 Mulai riwayat SK &amp; BAST dari awal</div><div class="dialog-isi">
        <div class="pita" style="background:#fdecea;border-color:#f5c2c0">⚠ <b>Tidak bisa dibatalkan.</b> Sebaiknya unduh cadangan dulu di menu <a href="#/data">Data</a>.
          Pemegang yang masih aktif dan data barang (KIB) <b>tidak</b> dihapus.</div>
        <label class="centang-ringan"><input type="checkbox" class="r-sk" checked> Hapus semua SK tersimpan (${daftarSk.length})</label>
        <label class="centang-ringan"><input type="checkbox" class="r-bast" checked> Hapus semua BAST kolektif tersimpan (${arsipKolektif.length})</label>
        <label class="centang-ringan"><input type="checkbox" class="r-nomor" checked> Kosongkan nomor &amp; tanggal BAST, nomor SK, dan riwayatnya pada ${aktif.length} pemegang aktif (menjadi “belum terbit”)</label>
        <label class="centang-ringan"><input type="checkbox" class="r-kembali"> Hapus juga ${kembali.length} catatan barang yang sudah dikembalikan</label>
        <label class="isian" style="display:block;margin-top:10px">Ketik <b>MULAI</b> untuk melanjutkan <input class="r-konfirmasi" autocomplete="off" style="width:100%"></label>
        </div><div class="dialog-kaki"><button class="tombol" value="batal" formnovalidate>Batal</button><button class="tombol bahaya" value="ok">🧹 Mulai dari awal</button></div></form>`;
      document.body.appendChild(dlg);
      dlg.showModal();
      const ok = await new Promise((res) => dlg.addEventListener("close", () => res(dlg.returnValue === "ok")));
      const p = { sk: dlg.querySelector(".r-sk").checked, bast: dlg.querySelector(".r-bast").checked, nomor: dlg.querySelector(".r-nomor").checked, kembali: dlg.querySelector(".r-kembali").checked,
        kata: dlg.querySelector(".r-konfirmasi").value.trim().toUpperCase() };
      dlg.remove();
      if (!ok) return;
      if (p.kata !== "MULAI") return App.toast("Dibatalkan: ketik MULAI untuk melanjutkan.", 5000);
      const hapus = [].concat(p.sk ? daftarSk.map((s) => s.id) : [], p.bast ? arsipKolektif.map((a) => a.id) : [], p.kembali ? kembali.map((r) => r.id) : []);
      const kini = new Date().toISOString(), o = oleh();
      const bersih = p.nomor ? aktif.map((r) => {
        const u = Object.assign({}, r, { noBast: "", tglBast: "", bastStatus: "", bastJenis: "", bastId: "", riwayatBast: [], noSkSumber: "", skSumber: "", tglSkSumber: "", riwayatSk: [], _oleh: o, _waktu: kini });
        delete u._pgCocok; delete u.bastTerbitWaktu;
        return u;
      }) : [];
      try {
        if (hapus.length) await App.db.hapusBanyak(KOL, hapus);
        if (bersih.length) await App.db.simpanBanyak(KOL, bersih, { aksi: "Mulai riwayat dari awal", ket: bersih.length + " pemegang: nomor BAST/SK dikosongkan" });
        st.skId = ""; st.arsipId = ""; simpanLokal("sk", "");
        App.toast(`🧹 Selesai: ${hapus.length} dokumen/catatan dihapus, ${bersih.length} pemegang siap diterbitkan ulang.`, 7000);
        await muat(); gambar();
      } catch (e) { pesanGagal(e); }
    }
    async function hapusSk(id) {
      const s = daftarSk.find((x) => x.id === id);
      if (!s || !confirm("Hapus SK " + (s.noSk ? "No. " + s.noSk : "(tanpa nomor)") + " tanggal " + tglPanjang(s.tglSk) + "?\n\n" +
        (skTerbit(s) ? "⚠ SK ini sudah TERBIT. SK yang sudah diganti cukup dibiarkan sebagai riwayat (statusnya otomatis ⏹ Diganti). Hapus hanya bila salah input.\n\n" : "") + "Data pemegang tidak ikut terhapus.")) return;
      try { await App.db.hapus(KOL, id); if (st.skId === id) { st.skId = ""; st.skForm = null; } await muat(); gambar(); }
      catch (e) { pesanGagal(e); }
    }
    async function simpanKolektif(list) {
      if (!st.noKolektif && !confirm("Nomor BA masih kosong. Tetap simpan ke riwayat?")) return;
      const d = { id: idBaru("bastk"), tipe: "bast-kolektif", noBa: st.noKolektif, tglBa: st.tglKolektif || hariIni(), daftar: salinanArsip(list),
        judul: "BAST kolektif" + (st.noKolektif ? " No. " + st.noKolektif : "") + " (" + list.length + " barang)" };
      try { await App.db.simpanBanyak(KOL, [d], { aksi: "Simpan BAST kolektif", ket: d.judul }); App.toast("BAST kolektif tersimpan di tab Riwayat SK & BAST.", 5000); await muat(); gambar(); }
      catch (e) { pesanGagal(e); }
    }
    async function hapusArsip(id) {
      const a = arsipKolektif.find((x) => x.id === id);
      if (!a || !confirm("Hapus arsip BAST kolektif " + (a.noBa || "(tanpa nomor)") + "?")) return;
      try { await App.db.hapus(KOL, id); if (st.arsipId === id) st.arsipId = ""; await muat(); gambar(); }
      catch (e) { pesanGagal(e); }
    }
    const bacaFormSk = () => Object.fromEntries([...el.querySelectorAll("[data-sk]")].map((x) => [x.dataset.sk, x.value.replace(/[ \t]+\n/g, "\n").trim()]));

    // =====================================================================
    //  IMPOR LAMPIRAN SK (Excel) — format "Lam SK laptop" / "Lam SK R2"
    // =====================================================================
    const normSeri = (s) => String(s || "").toUpperCase().replace(/^.*?(S\/N|SN#|SSN|SN)\s*[:#]?\s*/, "").replace(/[^A-Z0-9]/g, "").replace(/O/g, "0");
    const normNopol = (s) => String(App.nopolBersih ? App.nopolBersih(s) : s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const normNama = (s) => String(s || "").toLowerCase().split(",")[0].replace(/\b(drs?|ir|hj?|dr)\.\s*/g, "").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
    const angkaDari = (s) => Number(String(s == null ? "" : s).replace(/[^\d]/g, "")) || 0;
    const tglDari = (s) => { const m = String(s || "").match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); return m ? m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0") : ""; };
    const BULAN = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"];

    async function bacaLampiranSk(file) {
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const hasil = [];
      wb.SheetNames.forEach((sn) => {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: "" }).map((r) => r.map((c) => String(c == null ? "" : c).replace(/\s+/g, " ").trim()));
        const h = rows.findIndex((r) => r.some((c) => /^no\.?$/i.test(c)) && r.some((c) => /pemegang|pengguna/i.test(c)) && r.some((c) => /merk/i.test(c)));
        if (h < 0) return;
        const H = rows[h].map((c) => c.toLowerCase());
        const col = (re) => H.findIndex((c) => re.test(c));
        const kend = col(/no\.?\s*pol|rangka/) >= 0;
        const c = {
          no: col(/^no\.?$/), jenis: col(/jenis|nama barang/), reg: col(/register|^noreg|^no\.?\s*reg/), merk: col(/merk/), seri: col(/seri/), tahun: col(/tahun/), asal: col(/asal/),
          rangka: col(/rangka/), mesin: col(/mesin/), nopol: col(/no\.?\s*pol/), bpkb: col(/^no\.?\s*bpkb/), keberadaan: col(/keberadaan/), pajak: col(/pajak/),
          harga: col(/harga/), kondisi: col(/kondisi/), nama: col(/pemegang|pengguna/), jabatan: col(/jabatan/), ket: col(/keterangan/),
          kode: col(/^kode/), nip: col(/^nip/), merkSk: col(/merk.*\(\s*sk\s*\)/), bidang: col(/^bidang|unit kerja/),
        };
        // format isian: "MERK / TYPE (KIB B)" hanya untuk dilihat; merk tulisan SK ada di kolom "MERK / TYPE (SK)"
        c.merk = H.findIndex((x) => /merk/.test(x) && !/\(\s*sk\s*\)/.test(x));
        const merkKib = /\(\s*kib/.test(H[c.merk] || "");
        const adaJabatan = c.jabatan >= 0;   // lampiran lama tanpa kolom jabatan: jabatan ditulis di kolom keterangan
        // judul di atas tabel: nomor, tentang, pejabat
        const atas = rows.slice(0, h).map((r) => r.filter(Boolean).join(" ")).filter(Boolean);
        const mNo = atas.join(" | ").match(/NOMOR\s*:?\s*([^|]+?)(?=\s*\||$)/i);
        const tentang = (atas.find((t) => /^(tentang\s+)?penetapan/i.test(t)) || "").replace(/^tentang\s+/i, "");
        const pejabatSk = (atas.find((t) => /^keputusan\s/i.test(t)) || "").replace(/^keputusan\s+/i, "");
        const mBln = (sn + " " + file.name).toLowerCase().match(new RegExp("(" + BULAN.join("|") + ")\\D*(\\d{2,4})?"));
        let tebakTgl = "";
        if (mBln) { let y = mBln[2] || String(K.tahun); if (y.length === 2) y = "20" + y; tebakTgl = y + "-" + String(BULAN.indexOf(mBln[1]) + 1).padStart(2, "0") + "-01"; }
        // format isian dari aplikasi: baris "TANGGAL SK : 01-06-2026"
        const mTgl = atas.join(" | ").match(/TANGGAL(?:\s+SK)?\s*:?\s*(\d{1,2}[-/.]\d{1,2}[-/.]\d{4})/i);
        if (mTgl) tebakTgl = tglDari(mTgl[1]);
        const format = atas.some((t) => /FORMAT ISIAN PEMEGANG/i.test(t));
        const data = [];
        for (let i = h + 1; i < rows.length; i++) {
          const r = rows[i];
          const v = (k) => (c[k] >= 0 ? r[c[k]] || "" : "");
          if (/^jumlah/i.test(r[0] || "") || r.slice(0, 3).some((x) => /^jumlah$/i.test(x))) break;
          if (!/^\d+$/.test(v("no")) || !v("nama") || /^\d+$/.test(v("nama"))) continue;
          data.push({
            baris: i + 1, kend, jenisNama: v("jenis"), register: v("reg"), merk: v("merk"), seri: v("seri"), tahun: v("tahun"), asal: v("asal"),
            noRangka: v("rangka"), noMesin: v("mesin"), noPolisi: v("nopol"), noBpkb: v("bpkb"), keberadaanBpkb: v("keberadaan"), jatuhTempoPajak: tglDari(v("pajak")),
            harga: angkaDari(v("harga")), kondisi: besarAwal(v("kondisi").toLowerCase()), nama: v("nama"),
            jabatan: v("jabatan") || (kend || adaJabatan ? "" : v("ket")), ket: kend || adaJabatan ? v("ket") : "",
            kode: v("kode"), nip: v("nip").replace(/[^\d]/g, ""), bidang: v("bidang"),
            // merk menurut SK: kolom (SK) di format isian; di lampiran SK lama = kolom MERK / TYPE itu sendiri
            merkSk: c.merkSk >= 0 ? v("merkSk") : format || merkKib ? "" : v("merk"),
          });
        }
        if (data.length) hasil.push({ file: file.name, sheet: sn, kend, format, noSk: mNo ? mNo[1].trim() : "", tentang, pejabatSk, tglSk: tebakTgl, data });
      });
      return hasil;
    }

    // Pencocokan baris lampiran ↔ barang KIB B, dua putaran:
    //  1) pasti   : no. seri / no. rangka / no. mesin / no. polisi / register + tahun
    //  2) sejenis : tahun + harga + merk, tahun + harga, atau tahun + merk (tunggal) — ditandai "≈" agar diperiksa
    function cocokkanBarang(paket) {
      const terpakai = new Set();
      const regN = (s) => String(s || "").replace(/\D/g, "").replace(/^0+/, "");
      const kataMerk = (s) => String(s || "").toLowerCase().replace(/accer/g, "acer").replace(/thosiba/g, "toshiba").split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(core|inch|top|lap|note|book|dan|and)$/.test(w));
      // merk KIB dari BMD sering kosong → keterangan KIB (mis. "Belanja Modal Laptop Asus Zenbook …") ikut dibaca
      const miripMerk = (x, k) => { const a = kataMerk(x.merk), b = kataMerk((k.merk || "") + " " + (k.nama || "") + " " + (k.ket || "")); return a.some((w) => b.includes(w)); };
      const merkBeda = (x, k) => kataMerk(x.merk).length > 0 && kataMerk((k.merk || "") + " " + (k.ket || "")).length > 0 && !miripMerk(x, k);
      const urutReg = (a, b) => String(a.register || "").localeCompare(String(b.register || ""), "id", { numeric: true });
      const pool = (x, semuaAlat) => barang.filter((b) => App.adalahKendaraan(b) === x.kend && !terpakai.has(b.id) && (x.kend || semuaAlat || App.adalahKomputerPegang(b))).sort((a, b) => /rusak berat/i.test(a.kondisi || "") - /rusak berat/i.test(b.kondisi || "") || urutReg(a, b));
      const semua = paket.flatMap((p) => p.data);
      const pasang = (x, b, cara) => { x.barangId = b.id; x.cara = cara; terpakai.add(b.id); };
      semua.forEach((x) => { x.barangId = ""; x.cara = ""; });
      // putaran 1
      const kodeN = (s) => String(s || "").replace(/[^\d.]/g, "").replace(/^\.+|\.+$/g, "");
      // putaran 0 (format isian): kode barang + register = pasti; bila dobel (intra/ekstra) dibedakan tahun
      semua.forEach((x) => {
        if (!kodeN(x.kode) || !regN(x.register)) return;
        const c = pool(x, true).filter((k) => kodeN(k.kode) === kodeN(x.kode) && regN(k.register) === regN(x.register));
        const t = c.length > 1 ? c.filter((k) => String(k.tahun) === String(x.tahun)) : c;
        if (t.length === 1) pasang(x, t[0], "Kode barang + register");
      });
      semua.filter((x) => !x.barangId).forEach((x) => {
        const P = pool(x, true);
        let b = null, cara = "";
        if (x.kend) {
          const nr = normSeri(x.noRangka), nm = normSeri(x.noMesin), np = normNopol(x.noPolisi);
          if (nr.length > 6) { b = P.find((k) => normSeri(k.noRangka) === nr); cara = "No. rangka"; }
          if (!b && nm.length > 5) { b = P.find((k) => normSeri(k.noMesin) === nm); cara = "No. mesin"; }
          if (!b && np) { b = P.find((k) => normNopol(k.noPolisi) === np); cara = "No. polisi"; }
        } else {
          const s = normSeri(x.seri);
          if (s.length >= 6) { b = P.find((k) => { const t = normSeri(k.noPabrik); return t.length >= 6 && (t === s || t.includes(s) || s.includes(t)); }); cara = "No. seri"; }
        }
        if (!b && regN(x.register)) {
          const c = pool(x).filter((k) => String(k.tahun) === String(x.tahun) && regN(k.register) === regN(x.register));
          if (c.length === 1 || (c.length > 1 && c.filter((k) => miripMerk(x, k)).length === 1)) { b = c.length === 1 ? c[0] : c.find((k) => miripMerk(x, k)); cara = "Register + tahun"; }
        }
        if (b) pasang(x, b, cara);
      });
      // putaran 2 (barang sejenis tanpa nomor seri di KIB): merk diutamakan — harga di SK bisa salah tulis,
      // dan barang beda merk (mis. Asus vs Acer) tidak dipasangkan hanya karena harganya sama
      const putaran = (syarat, semuaAlat, cara) => semua.filter((x) => !x.barangId).forEach((x) => {
        const b = pool(x, semuaAlat).find((k) => String(k.tahun) === String(x.tahun) && syarat(x, k));
        if (b) pasang(x, b, cara);
      });
      putaran((x, k) => Number(k.harga) === x.harga && miripMerk(x, k), false, "≈ sejenis: tahun + harga + merk");
      putaran((x, k) => miripMerk(x, k), false, "≈ sejenis: tahun + merk (harga beda — periksa harga di SK)");
      putaran((x, k) => Number(k.harga) === x.harga && !merkBeda(x, k), false, "≈ sejenis: tahun + harga");
      putaran((x, k) => Number(k.harga) === x.harga && miripMerk(x, k), true, "≈ sejenis: tahun + harga + merk");
      semua.forEach((x) => {
        const b = x.barangId && petaBarang()[x.barangId];
        const pg = (x.nip && x.nip.length >= 8 && pegawai.find((q) => String(q.nip || "").replace(/\D/g, "") === x.nip)) ||
          pegawai.find((q) => normNama(q.nama) === normNama(x.nama)) || pegawai.find((q) => { const a = normNama(q.nama).split(" "), z = normNama(x.nama).split(" "); return a.length > 1 && z.length > 1 && a[0] === z[0] && a[1] === z[1]; });
        x.pegawai = pg || null;
        // orang yang sama: pegawai (Daftar Pegawai) sama, atau nama tanpa gelar sama
        const orangSama = (r) => (pg && r.pegawaiId === pg.id) || normNama(r.nama) === normNama(x.nama);
        // baris yang barangnya tidak ada di KIB B: sudah tercatat bila ada pemegang aktif (tanpa barang KIB) dengan orang & jenis sama
        const yatimSama = !b ? rekam.find((r) => r.status === "Aktif" && !petaBarang()[r.barangId] && kendaraanR(r) === !!x.kend && orangSama(r)) : null;
        x.adaYatim = yatimSama || null;
        const ada = b ? aktifUntuk(b.id) : yatimSama;
        x.sudah = ada && orangSama(ada) ? "sama" : ada ? "beda" : "";
        x.pemegangLama = ada ? ada.nama : "";
      });
    }

    /* FORMAT EXCEL ISIAN — daftar laptop / kendaraan + pemegang sekarang, untuk diperiksa & diperbaiki di Excel lalu diunggah
       ulang lewat "⤒ Impor lampiran SK (Excel)". Barang dicocokkan PASTI lewat KODE BARANG + REGISTER (jangan diubah). */
    async function unduhFormat(tab) {
      const kend = tab === "kendaraan";
      const s0 = st.statusPegang, c0 = st.cari, a0 = st.semuaAlat, b0 = st.bidang, p0 = st.perBidang, k0 = st.kategori, n0 = st.namaBrg, d0 = st.kondisiBrg;
      st.statusPegang = "semua"; st.cari = ""; st.semuaAlat = false; st.bidang = ""; st.perBidang = false; st.kategori = ""; st.namaBrg = ""; st.kondisiBrg = "";
      const isi = daftarTab(tab);
      st.statusPegang = s0; st.cari = c0; st.semuaAlat = a0; st.bidang = b0; st.perBidang = p0; st.kategori = k0; st.namaBrg = n0; st.kondisiBrg = d0;
      const cak = kend ? "Kendaraan" : "Laptop";
      const skAkhir = daftarSk.find((x) => x.cakupan === cak) || daftarSk.find((x) => x.cakupan === "Semua") || {};
      const tglId = (iso) => (iso ? iso.slice(8, 10) + "-" + iso.slice(5, 7) + "-" + iso.slice(0, 4) : "");
      // kolom: judul (JANGAN diubah — dipakai saat impor), jenis warna, sumber
      const KB = (judul, lebar, o) => Object.assign({ judul, lebar, jenis: "lihat", sumber: "KIB B — hanya dilihat" }, o || {});
      const kolom = [
        { judul: "NO", lebar: 5, jenis: "lihat", sumber: "Urutan" },
        KB("KODE BARANG", 20, { jenis: "kunci", sumber: "KIB B — jangan diubah", teks: true }),
        KB("NOREG", 10, { jenis: "kunci", sumber: "KIB B — jangan diubah", teks: true }),
        KB("TAHUN", 8, { jenis: "kunci", sumber: "KIB B — jangan diubah", teks: true }),
        KB("JENIS / NAMA BARANG", 24),
        KB("MERK / TYPE (KIB B)", 30),
        { judul: "MERK / TYPE (SK)", lebar: 30, jenis: "isi", sumber: "Tulisan di SK — boleh diisi" },
      ].concat(kend ? [
        KB("NO. POLISI", 13, { sumber: "KIB B (kosong: SK)" }), KB("NO. RANGKA", 22, { sumber: "KIB B (kosong: SK)" }), KB("NO. MESIN", 18, { sumber: "KIB B (kosong: SK)" }), KB("NO. BPKB", 14, { sumber: "KIB B (kosong: SK)" }),
        { judul: "ASAL USUL", lebar: 14, jenis: "isi", pilihan: ["Pembelian", "Hibah", "Mutasi", "Lainnya"] },
        { judul: "KEBERADAAN BPKB", lebar: 22, jenis: "isi" },
        { judul: "JATUH TEMPO PAJAK", lebar: 13, jenis: "isi", teks: true, sumber: "Isi: hari-bulan-tahun" },
      ] : [
        { judul: "NO. SERI PABRIK", lebar: 28, jenis: "isi", sumber: "Isi — KIB B tidak memuat no. seri" },
      ], [
        KB("HARGA PEROLEHAN (Rp)", 16, { angka: true }),
        KB("KONDISI", 12),
        { judul: "NAMA PEMEGANG", lebar: 32, jenis: "pegawai" },
        { judul: "NIP", lebar: 21, jenis: "otomatis", dari: "nip", teks: true },
        { judul: "JABATAN", lebar: 32, jenis: "otomatis", dari: "jabatan" },
        { judul: "BIDANG", lebar: 30, jenis: "otomatis", dari: "bidang" },
        { judul: "KETERANGAN", lebar: 26, jenis: "isi" },
      ]);
      const baris = isi.map((b, i) => {
        const p = aktifUntuk(b.id) || {};
        const awal = [i + 1, b._yatim ? "" : b.kode || "", b._yatim ? "" : b.register || "", String(b.tahun || ""), b.nama || "", b._yatim ? "" : b.merk || "", p.merkSk || (b._yatim ? b.merk || "" : "")];
        const nomor = kend ? [App.nopolBersih(b.noPolisi || ""), b.noRangka || "", b.noMesin || "", b.noBpkb || "", p.asal || b.asal || "", p.keberadaanBpkb || "", tglId(p.jatuhTempoPajak)] : [b.noPabrik || ""];
        return awal.concat(nomor, [Number(b.harga) || 0, b.kondisi || "", p.nama || "", p.nip || "", p.jabatan || "", p.bidang ? App.namaBidang(p.bidang) : "", p.ket || ""]);
      });
      const nTanpa = isi.filter((b) => b._yatim).length;
      const petunjuk = [
        "PETUNJUK MENGISI FORMAT PEMEGANG " + cak.toUpperCase(),
        "",
        "WARNA KOLOM (lihat juga tulisan kecil di atas setiap judul kolom = asal isinya):",
        "   • Abu-abu  — KODE BARANG, NOREG, TAHUN: dari KIB B, JANGAN diubah (dipakai mencocokkan barang secara pasti).",
        "   • Biru     — dari KIB B, hanya untuk dilihat. Bila salah, perbaiki di aplikasi lewat ✏️ Ubah data (tersimpan ke KIB B) atau di aplikasi BMD.",
        "   • Kuning   — isi / perbaiki: " + (kend ? "MERK / TYPE (SK), ASAL USUL, KEBERADAAN BPKB, JATUH TEMPO PAJAK, KETERANGAN." : "MERK / TYPE (SK), NO. SERI PABRIK, KETERANGAN."),
        "   • Hijau    — NAMA PEMEGANG: klik sel, lalu klik panah ▼ dan pilih nama dari Daftar Pegawai (di Excel 365 boleh mengetik sebagian nama untuk mencari).",
        "   • Hijau muda — NIP, JABATAN, dan BIDANG terisi OTOMATIS mengikuti nama yang dipilih (rumus dari lembar “Daftar Pegawai”).",
        "",
        "LANGKAH:",
        "1. Isi NOMOR dan TANGGAL SK di kotak kuning bagian atas (tanggal: hari-bulan-tahun, mis. 01-06-2026).",
        "2. Untuk setiap barang, pilih NAMA PEMEGANG dari daftar. NIP, JABATAN, dan BIDANG ikut berubah sendiri.",
        "   Pegawai yang tidak ada di daftar: ketik namanya (Excel bertanya → klik Yes), lalu ketik sendiri NIP, JABATAN, dan BIDANG-nya.",
        "   Lebih baik tambahkan dulu pegawainya di aplikasi (menu Daftar Pegawai), lalu unduh ulang format ini.",
        "3. Barang yang tidak dipegang siapa pun: kosongkan NAMA PEMEGANG (baris itu dilewati).",
        "4. Pindah pemegang: cukup pilih nama pemegang baru pada baris barangnya.",
        "5. Baris dengan KODE BARANG & NOREG kosong = barang dari SK lama yang TIDAK ditemukan di KIB B" + (nTanpa ? " (ada " + nTanpa + " baris)" : "") + ".",
        "   Cari barangnya di KIB B (menu KIB B, saring kategori Komputer), lalu isi KODE BARANG, NOREG, dan TAHUN-nya. Bila memang belum tercatat di BMD, laporkan ke Bidang Aset Badan Keuangan Daerah.",
        "6. Jangan menambah/menghapus kolom dan jangan mengubah judul kolom. Baris boleh ditambah di bawah (NO diisi angka).",
        "7. Simpan file, lalu di aplikasi: Pemegang Barang → tab " + cak + " → ⤒ Impor lampiran SK (Excel) → pilih file ini.",
        "   Centang “🔄 Ganti hasil impor sebelumnya” agar daftar lama hasil impor SK diganti seluruhnya oleh file ini.",
        "8. Setelah impor, buat SK di tab 📜 SK Pemegang, periksa (Cetak konsep), lalu 📢 Terbitkan & cetak.",
      ];
      await App.formatIsianExcel({
        namaFile: "Format Pemegang " + cak + " " + K.namaAplikasi + ".xlsx",
        lembar: cak,
        judul: ["FORMAT ISIAN PEMEGANG " + (kend ? "KENDARAAN DINAS" : "LAPTOP / NOTEBOOK DAN PERSONAL COMPUTER (PC)") + " — " + OPD],
        atas: [["NOMOR :", skAkhir.noSk || ""], ["TANGGAL SK :", tglId(skAkhir.tglSk)]],
        kolom, baris, kosong: 10, bekuKolom: 5,
        pegawai, petunjuk,
      });
      App.toast("Format Excel diunduh (" + isi.length + " baris). Pilih pemegang dari daftar, simpan, lalu unggah lewat ⤒ Impor lampiran SK (Excel).", 9000);
    }

    async function imporSk(files) {
      let paket = [];
      try { for (const f of files) paket = paket.concat(await bacaLampiranSk(f)); }
      catch (e) { return App.toast("Gagal membaca Excel: " + e.message, 7000); }
      if (!paket.length) return App.toast("Tidak ditemukan tabel lampiran SK (kolom NO., MERK/TYPE, PEMEGANG/PENGGUNA).", 7000);
      cocokkanBarang(paket);
      const semua = paket.flatMap((p) => p.data);
      const nKetemu = semua.filter((x) => x.barangId).length;
      // pemegang hasil impor lampiran SK sebelumnya (belum ber-BAST) untuk jenis yang sama → bisa diganti seluruhnya oleh file ini
      const jenisFile = new Set(paket.map((p) => (p.kend ? "Kendaraan" : "Laptop")));
      const lamaImpor = rekam.filter((r) => r.status === "Aktif" && dariSk(r) && !r.noBast && jenisFile.has(r.jenis));
      const pakaiFormat = paket.some((p) => p.format);
      const dlg = document.createElement("dialog");
      dlg.className = "dialog-lebar";
      dlg.innerHTML = `<form method="dialog"><div class="dialog-kepala">Impor lampiran SK pemegang barang</div><div class="dialog-isi">
        <p class="kecil">${App.rp(semua.length)} baris terbaca dari ${paket.length} lembar. <b>${App.rp(nKetemu)}</b> cocok dengan barang di KIB B (${App.rp(semua.filter((x) => /^≈/.test(x.cara)).length)} di antaranya “≈ sejenis”: barang tanpa nomor seri di KIB, dipasangkan menurut tahun/harga/merk — periksa bila perlu)${barang.length ? "" : " (KIB B masih kosong — impor KIB dulu agar barang terhubung)"}.
          Pemegang dicatat sebagai serah terima <b>Aktif</b> (nomor BAST bisa diisi kemudian), dan setiap lembar disimpan sebagai <b>SK</b> di Riwayat.</p>
        ${paket.map((p, pi) => `<div class="kartu" style="margin:0">
          <b>${p.kend ? "🚗 Kendaraan" : "💻 Laptop"} — ${esc(p.file)} · ${esc(p.sheet)}</b> (${p.data.length} baris)
          <div class="grid-sk" style="margin-top:6px">
            <label class="isian-sk"><span>Nomor SK</span><input class="sk-no" data-i="${pi}" value="${esc(p.noSk)}"></label>
            <label class="isian-sk"><span>Tanggal SK</span><input type="date" class="sk-tgl" data-i="${pi}" value="${esc(p.tglSk)}"></label>
          </div>
          <div class="tabel-bungkus" style="max-height:220px;overflow:auto"><table><thead><tr><th>No</th><th>Barang (file)</th><th>Di KIB B</th><th>Pemegang</th><th>Status</th></tr></thead><tbody>
          ${p.data.map((x, i) => { const b = x.barangId && petaBarang()[x.barangId]; return `<tr><td>${i + 1}</td><td>${esc([x.jenisNama, x.merk, x.kend ? x.noPolisi : x.seri, x.tahun].filter(Boolean).join(" · "))}</td>
            <td>${b ? "✅ " + esc([b.nama, b.register && "Reg. " + b.register].filter(Boolean).join(" · ")) + `<br><span class="kecil">${esc(x.cara)}</span>` : '<span style="color:var(--bahaya)">✗ tidak ditemukan</span>'}</td>
            <td>${esc(x.nama)}${x.pegawai ? '<br><span class="kecil">✓ Daftar Pegawai' + (x.pegawai.nip ? " · " + esc(x.pegawai.nip) : "") + "</span>" : ""}<br><span class="kecil">${esc(x.jabatan)}</span></td>
            <td>${x.sudah === "sama" ? "sudah tercatat" : x.sudah === "beda" ? "⚠ pemegang sekarang: " + esc(x.pemegangLama) : "baru"}</td></tr>`; }).join("")}
          </tbody></table></div></div>`).join("")}
        ${lamaImpor.length ? `<label class="centang-ringan" style="background:#fff8e1;padding:6px 8px;border-radius:6px"><input type="checkbox" class="imp-ulang"${pakaiFormat ? " checked" : ""}> 🔄 <b>Ganti hasil impor sebelumnya</b>:
          ${App.rp(lamaImpor.length)} pemegang ${[...jenisFile].join(" &amp; ")} yang dulu dicatat dari impor lampiran SK (belum punya nomor BAST) <b>dihapus dulu</b>, beserta SK hasil impor lamanya, lalu diganti isi file ini.
          Pemegang yang ditetapkan manual atau sudah punya nomor BAST tidak disentuh. <span class="kecil">(Pakai ini bila file adalah daftar lengkap yang sudah diperbaiki; status “sudah tercatat” di atas akan menjadi “baru”.)</span></label>` : ""}
        <label class="centang-ringan"><input type="checkbox" class="imp-ganti"> Barang yang sekarang dipegang orang lain: <b>ganti</b> (pemegang lama otomatis “Dikembalikan”). Bila tidak dicentang, baris tersebut dilewati.</label>
        <label class="centang-ringan"><input type="checkbox" class="imp-yatim" checked> Baris yang barangnya tidak ditemukan di KIB B tetap dicatat (bisa dihubungkan nanti lewat Riwayat → Ubah)</label>
        <label class="centang-ringan"><input type="checkbox" class="imp-sk" checked> Simpan setiap lembar sebagai SK di Riwayat SK &amp; BAST</label>
        </div><div class="dialog-kaki"><button class="tombol" value="batal" formnovalidate>Batal</button><button class="tombol utama" value="ok">Impor</button></div></form>`;
      document.body.appendChild(dlg);
      dlg.showModal();
      const ok = await new Promise((res) => dlg.addEventListener("close", () => res(dlg.returnValue === "ok")));
      const ganti = dlg.querySelector(".imp-ganti").checked, yatim = dlg.querySelector(".imp-yatim").checked, denganSk = dlg.querySelector(".imp-sk").checked;
      const ulang = !!(dlg.querySelector(".imp-ulang") && dlg.querySelector(".imp-ulang").checked);
      paket.forEach((p, i) => { p.noSk = dlg.querySelector(`.sk-no[data-i="${i}"]`).value.trim(); p.tglSk = dlg.querySelector(`.sk-tgl[data-i="${i}"]`).value; });
      dlg.remove();
      if (!ok) return;

      // 🔄 ganti hasil impor lama: hapus pemegang + SK hasil impor lama, lalu cocokkan ulang
      let dihapusLama = 0;
      const lepasLama = [];   // barang yang dulu dipegang menurut impor lama (pemakai di KIB dikosongkan bila tidak dipegang lagi)
      if (ulang && lamaImpor.length) {
        const idHapus = new Set(lamaImpor.map((r) => r.id));
        const sisa = rekam.filter((r) => !idHapus.has(r.id));
        const skHapus = [...new Set(lamaImpor.map((r) => r.skSumber).filter(Boolean))]
          .filter((id) => { const s = daftarSk.find((x) => x.id === id); return s && /^Impor /.test(s._sumber || "") && !sisa.some((r) => r.skSumber === id); });
        try { await App.db.hapusBanyak(KOL, [...idHapus].concat(skHapus)); }
        catch (e) { return pesanGagal(e); }
        lamaImpor.forEach((r) => lepasLama.push(r));
        rekam = sisa;
        daftarSk = daftarSk.filter((s) => !skHapus.includes(s.id));
        dihapusLama = idHapus.size;
        cocokkanBarang(paket);   // status "sudah tercatat" dihitung ulang tanpa data lama
      }

      const kini = new Date().toISOString(), o = oleh();
      const baru = [], dikembalikan = [], skBaru = [], kibUbah = [], perbarui = [];
      // merk tulisan SK dari data impor lama tetap dibawa bila file ini tidak memuatnya (mis. format isian versi lama)
      const merkSkLama = new Map(lepasLama.filter((r) => r.merkSk && r.barangId).map((r) => [r.barangId, r.merkSk]));
      let lewat = 0;
      paket.forEach((p) => {
        // SK dengan nomor, tanggal & cakupan yang sama sudah ada (mis. file diunggah ulang) → diperbarui, tidak dibuat dobel
        const cakP = p.kend ? "Kendaraan" : "Laptop";
        const skSama = denganSk && p.noSk ? daftarSk.find((s) => s.tipe === "sk" && String(s.noSk || "").trim() === p.noSk && (s.tglSk || "") === (p.tglSk || "") && s.cakupan === cakP) : null;
        const skId = denganSk ? (skSama ? skSama.id : idBaru("sk")) : "";
        const masuk = [];
        p.data.forEach((x) => {
          const b = x.barangId ? petaBarang()[x.barangId] : null;
          if (!b && !yatim) { lewat++; return; }
          const ada = b ? aktifUntuk(b.id) : x.adaYatim;
          const dariFile = { nama: x.jenisNama || (x.kend ? "Kendaraan" : "Laptop"), merk: x.merk || x.merkSk,register: x.register, tahun: x.tahun, harga: x.harga, asal: x.asal, kode: x.kode };
          if (x.kend) Object.assign(dariFile, { noPolisi: x.noPolisi, noRangka: x.noRangka, noMesin: x.noMesin, noBpkb: x.noBpkb, kondisi: x.kondisi });
          else dariFile.noPabrik = x.seri;
          if (x.sudah === "sama") {
            // sudah tercatat atas nama yang sama: perbarui nomor seri / merk / jabatan / NIP dari file
            const pgS = x.pegawai;
            const u = Object.assign({}, ada, {
              barang: Object.assign({}, ada.barang || {}, salinBarang(dariFile), salinBarang(b || {}), salinBarang({ noPabrik: dariFile.noPabrik })),
              jabatan: (pgS && pgS.jabatan) || x.jabatan || ada.jabatan || "", nip: (pgS && pgS.nip) || ada.nip || x.nip || "", ket: x.ket || ada.ket || "",
              bidang: (pgS && pgS.bidang) || x.bidang || ada.bidang || "",
              merkSk: x.merkSk || ada.merkSk || "",
              asal: x.asal || ada.asal || "", keberadaanBpkb: x.keberadaanBpkb || ada.keberadaanBpkb || "", jatuhTempoPajak: x.jatuhTempoPajak || ada.jatuhTempoPajak || "",
            });
            delete u._pgCocok;
            const kunciB = (r) => JSON.stringify([r.barang, r.jabatan, r.nip, r.ket, r.bidang || "", r.merkSk || "", r.asal || "", r.keberadaanBpkb || "", r.jatuhTempoPajak || ""]);
            if (kunciB(u) !== kunciB(ada)) { if (dariSk(ada) || !ada._sumber) u._sumber = ada._sumber || "Lampiran SK " + p.file; u._oleh = o; u._waktu = kini; perbarui.push(u); }
            masuk.push(u);
            return;
          }
          if (ada && !ganti) { lewat++; return; }
          if (ada) dikembalikan.push(Object.assign({}, ada, { status: "Dikembalikan", tglKembali: p.tglSk || hariIni(), alasanKembali: "Ditarik untuk pemegang lain (SK " + (p.noSk || "") + ")", _oleh: o, _waktu: kini }));
          const pg = x.pegawai;
          const d = {
            id: idBaru("serah"), tipe: "serah", status: "Aktif", jenis: x.kend ? "Kendaraan" : "Laptop",
            // data KIB B diutamakan (nama barang, merk/type), kecuali nomor seri yang ditulis di file (KIB dari BMD tidak memuat nomor seri)
            barangId: b ? b.id : "", barang: Object.assign(salinBarang(dariFile), b ? salinBarang(b) : {}, salinBarang({ noPabrik: dariFile.noPabrik })),
            merkSk: x.merkSk || (b && merkSkLama.get(b.id)) || "",
            pegawaiId: pg ? pg.id : "", nama: pg ? pg.nama : x.nama, nip: (pg && pg.nip) || x.nip || "", jabatan: (pg && pg.jabatan) || x.jabatan || "",
            pangkat: pg ? pg.pangkat || "" : "", golongan: pg ? pg.golongan || "" : "", bidang: (pg && pg.bidang) || x.bidang || "",
            noBast: "", tglBast: p.tglSk || "", kondisi: x.kondisi || (b && b.kondisi) || "Baik", kelengkapan: "", ket: x.ket || "",
            asal: x.asal || "", keberadaanBpkb: x.keberadaanBpkb || "", jatuhTempoPajak: x.jatuhTempoPajak || "",
            noSkSumber: p.noSk, skSumber: skId, _sumber: "Lampiran SK " + p.file + " · " + p.sheet + " baris " + x.baris,
            _oleh: o, _waktu: kini, _dibuatOleh: o, _dibuatWaktu: kini,
          };
          baru.push(d);
          masuk.push(d);
          if (b && bisaKib && (b.pemakai || "") !== d.nama) kibUbah.push(Object.assign({}, b, { pemakai: d.nama, _oleh: o, _waktu: kini }));
        });
        if (denganSk && masuk.length) {
          const cak = cakP;
          const dasar = SK_AWAL(cak);
          if (skSama) {   // SK yang sudah ada: isi lampirannya saja yang diganti (teks SK yang sudah diedit tetap)
            skBaru.push(Object.assign({}, skSama, { daftar: salinanArsip(masuk), _oleh: o, _waktu: kini }));
            return;
          }
          skBaru.push(Object.assign(dasar, {
            id: skId, tipe: "sk", status: p.noSk ? "Terbit" : "Draf", terbitWaktu: p.noSk ? kini : "", terbitOleh: p.noSk ? o + " (impor)" : "", noSk: p.noSk, tglSk: p.tglSk, cakupan: cak, tahun: String(p.tglSk || "").slice(0, 4) || String(K.tahun),
            tentang: p.tentang ? App.pecahJabatan(p.tentang.toUpperCase(), 60).join("\n") : dasar.tentang,
            pejabatSk: p.pejabatSk ? App.pecahJabatan(p.pejabatSk.toUpperCase(), 46).join("\n") : dasar.pejabatSk,
            daftar: salinanArsip(masuk), judul: "SK Pemegang " + cak + (p.noSk ? " No. " + p.noSk : ""), _sumber: "Impor " + p.file,
          }));
        }
      });
      // barang yang dulu dipegang menurut impor lama tetapi tidak ada pemegangnya lagi → kolom "pemakai" di KIB B dikosongkan
      if (bisaKib && lepasLama.length) {
        const dipegang = new Set(rekam.filter((r) => r.status === "Aktif").map((r) => r.barangId).concat(baru.map((d) => d.barangId)));
        const sudahUbah = new Set(kibUbah.map((b) => b.id));
        lepasLama.forEach((r) => {
          const b = petaBarang()[r.barangId];
          if (b && !dipegang.has(b.id) && !sudahUbah.has(b.id) && b.pemakai && normNama(b.pemakai) === normNama(r.nama)) { kibUbah.push(Object.assign({}, b, { pemakai: "", _oleh: o, _waktu: kini })); sudahUbah.add(b.id); }
        });
      }
      try {
        if (dikembalikan.length) await App.db.simpanBanyak(KOL, dikembalikan, { aksi: "Pengembalian", ket: "Impor lampiran SK (diganti pemegang baru)" });
        if (perbarui.length) await App.db.simpanBanyak(KOL, perbarui, { aksi: "Ubah pemegang", ket: "Impor lampiran SK: nomor seri / merk / jabatan diperbarui" });
        if (baru.length) await App.db.simpanBanyak(KOL, baru, { aksi: "Tetapkan pemegang", ket: "Impor lampiran SK: " + baru.length + " pemegang" });
        if (skBaru.length) await App.db.simpanBanyak(KOL, skBaru, { aksi: "Simpan SK pemegang", ket: skBaru.map((s) => s.judul).join("; ") });
        if (kibUbah.length) { try { await App.db.simpanBanyak("kib_b", kibUbah, { aksi: "Ubah", ket: "Pemakai dari lampiran SK" }); } catch (e) { console.warn(e); } }
        App.db.lupakan("kib_b");
        App.toast(`✅ ${dihapusLama ? dihapusLama + " data impor lama diganti; " : ""}${baru.length} pemegang dicatat${perbarui.length ? ", " + perbarui.length + " diperbarui" : ""}${skBaru.length ? ", " + skBaru.length + " SK tersimpan" : ""}${lewat ? ", " + lewat + " baris dilewati" : ""}.`, 8000);
        if (skBaru.length) { st.skId = skBaru[0].id; simpanLokal("sk", st.skId); }
        await muat();
        gambar();
      } catch (e) { pesanGagal(e); }
    }

    // ---------- unduh Word (.docx asli, F4; lampiran mendatar) ----------
    const namaDokumen = () => {
      if (st.tab === "sk") { const s = nilaiSk(); return "SK Pemegang " + (s.cakupan === "Semua" ? "Barang" : s.cakupan) + (s.noSk ? " No " + s.noSk : "") + " " + (s.tglSk || ""); }
      if (st.arsipId) { const a = arsipKolektif.find((x) => x.id === st.arsipId) || {}; return "BAST kolektif " + (a.noBa || "") + " " + (a.tglBa || ""); }
      return st.jenisDok === "kolektif" ? "BAST kolektif " + (st.tglKolektif || hariIni()) : st.jenisDok === "kembali" ? "BAST Pengembalian " + hariIni() : "BAST perorangan " + hariIni();
    };

    // ---------- kerangka halaman ----------
    function gambar() {
      document.getElementById("kop-cetak").innerHTML = "";
      el.querySelectorAll("[data-tab]").forEach((t) => t.classList.toggle("utama", t.dataset.tab === st.tab));
      const tegak = st.tab === "dokumen" || st.tab === "sk";
      el.querySelector(".gaya-halaman").textContent = (tegak ? "@page { size: 215mm 330mm; margin: 12mm 15mm 12mm 20mm; }" : "@page { size: 330mm 215mm; margin: 10mm; }") +
        " @page lanskap { size: 330mm 215mm; margin: 12mm 12mm 12mm 15mm; } .lembar-cetak.lanskap { page: lanskap; }" +
        // Chrome menata semua halaman selebar halaman pertama (tegak) → lampiran lanskap diberi lebar tetap = 330 − 15 − 12 mm
        " @media print { .lembar-cetak.lanskap, .surat.lanskap { width: 303mm; max-width: none; margin-left: 0; margin-right: 0; } }";
      const w = el.querySelector(".wadah");
      w.innerHTML = st.tab === "dokumen" ? gambarDokumen() : st.tab === "sk" ? gambarSk() : st.tab === "riwayat" ? gambarRiwayat() : gambarDaftar(st.tab);
      if (!bisaTulis) w.insertAdjacentHTML("afterbegin", '<div class="pita">Anda hanya bisa melihat. Penetapan pemegang dilakukan oleh Admin atau Operator Aset.</div>');
      App.pasTinggi(w);
    }

    el.innerHTML = `
      <style class="gaya-halaman"></style>
      <style>
        .tab-pemegang { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
        .surat { font-family: Arial, sans-serif; font-size: 13px; line-height: 1.5; max-width: 860px; margin-left: auto; margin-right: auto; color: #000; }
        .surat.lanskap { max-width: 1250px; }
        .surat p { margin: 6px 0; text-align: justify; }
        .judul-surat, .judul-sk { text-align: center; font-weight: bold; margin-top: 6px; }
        .judul-surat { text-decoration: underline; }
        .surat .nomor { text-align: center; margin-bottom: 4px; }
        .surat table.tanpa-garis, .lembar-cetak table.tanpa-garis { width: auto; background: transparent; }
        .tanpa-garis td { border: 0 !important; padding: 1px 6px 1px 0; vertical-align: top; font-size: inherit; background: transparent !important; }
        .data-pihak td:first-child { width: 110px; white-space: nowrap; } .data-pihak td:nth-child(2) { width: 10px; }
        .pihak { display: flex; gap: 8px; margin: 4px 0 6px 4px; } .pihak > span { width: 16px; flex: none; } .pihak > div { flex: 1; }
        .tabel-surat { width: 100%; border-collapse: collapse; margin: 6px 0 8px; }
        .tabel-surat th, .tabel-surat td { border: 1px solid #000; padding: 3px 5px; font-size: 11.5px; text-transform: none; letter-spacing: 0; color: #000; vertical-align: top; }
        .tabel-surat th { background: #f1f3f5; text-align: center; vertical-align: middle; white-space: normal; }
        .tabel-surat tr.no-kolom th { font-weight: normal; font-size: 10px; padding: 1px 3px; background: #fafafa; }
        .tabel-surat tr.total td { background: #f7f7f7; }
        .tabel-surat th.th-ttd-lampiran { width: 11%; }
        .tabel-surat td.ttd-lampiran { vertical-align: bottom; height: 40px; white-space: nowrap; overflow: hidden; padding: 2px 6px 4px; }
        .ttd-zz { width: 62%; text-align: left; overflow: hidden; }
        .ttd-surat.ttd3 td { width: 33.3%; }
        .tabel-surat.rincian-barang { table-layout: fixed; }
        .tabel-surat.rincian-barang td { padding: 3px 6px; }
        .tabel-surat.rincian-barang td.rb-label { background: #f6f7f8; font-weight: bold; }
        .tabel-surat td.nowrap { white-space: nowrap; }
        .tabel-surat td.seri { white-space: nowrap; }
        .ttd-zz.kanan { margin-left: auto; }
        .ttd-sejajar td { vertical-align: top; }
        .ttd-sejajar tr.ttd-bawah td { padding-top: 0; }
        .lamp-kendaraan th, .lamp-kendaraan td { font-size: 10.5px; padding: 2px 3px; }
        .surat ol { margin: 4px 0 8px 20px; padding: 0; } .surat ol li { margin: 2px 0; text-align: justify; }
        .surat ol.huruf { list-style: none; margin-left: 0; } .surat ol.huruf li { display: flex; gap: 6px; } .surat ol.huruf li > span { flex: none; width: 14px; }
        .konsiderans { margin-top: 6px; width: 100% !important; } .konsiderans td:first-child { white-space: nowrap; width: 95px; } .konsiderans td:nth-child(2) { width: 10px; }
        .konsiderans td:last-child { text-align: justify; }
        .ttd-surat { width: 100% !important; margin-top: 16px; break-inside: avoid; page-break-inside: avoid; }
        .ttd-surat td { text-align: center; width: 50%; }
        .ttd-surat td.kosong-ttd { width: 25%; }
        .ttd-surat td.kosong-ttd.lebar { width: 50%; }
        .ttd-surat td.kosong-ttd.sempit { width: 18%; }
        .daftar-ttd td.kosong-ttd { width: 20%; }
        .ditetapkan { width: auto !important; margin-bottom: 4px; } .ditetapkan td { text-align: left !important; width: auto !important; }
        .ruang-ttd { height: 64px; }
        .lampiran-kepala { width: 50%; text-align: left; font-size: 12px; margin: 0 0 12px; line-height: 1.4; }
        .tembusan { font-size: 12px; margin-top: 14px; } .tembusan ol { margin-top: 2px; }
        .ket-surat { border: 1px dashed #888; border-radius: 4px; padding: 6px 8px; font-size: 11px; margin-top: 12px; line-height: 1.45; }
        .tanda-sk::before { content: "SK"; font-size: 9px; font-weight: bold; background: #ffe0a3; color: #7a4b00; border-radius: 3px; padding: 0 3px; margin-right: 4px; vertical-align: 1px; }
        .mk-lain::after { content: attr(data-lain); display: block; font-size: 10.5px; color: #999; text-decoration: line-through; }
        .tanda-pg::after { content: "⚠ tidak ada di Daftar Pegawai"; display: block; font-size: 10.5px; color: var(--bahaya); font-weight: normal; }
        .tanda-apl::before { content: "APL"; font-size: 9px; font-weight: bold; background: #e1e4ff; color: #2d3a8c; border-radius: 3px; padding: 0 3px; margin-right: 4px; vertical-align: 1px; }
        th[data-sumber]::after { content: attr(data-sumber); display: block; font-size: 9px; font-weight: normal; text-transform: none; letter-spacing: 0; color: #2f5d8a; margin-top: 2px; white-space: nowrap; }
        th[data-sumber*="SK"]::after { color: #8a5a00; } th[data-sumber="Daftar Pegawai"]::after { color: #2e7d32; } th[data-sumber^="Aplikasi"]::after { color: #4a3aa0; }
        .lbl-sumber { font-size: 10px; border-radius: 3px; padding: 0 4px; font-weight: bold; }
        .lbl-sumber.kib { background: #ddebf7; color: #2f5d8a; } .lbl-sumber.sk { background: #ffe0a3; color: #7a4b00; } .lbl-sumber.pg { background: #e2efda; color: #2e7d32; } .lbl-sumber.apl { background: #e1e4ff; color: #2d3a8c; }
        .lencana.st-berlaku { background: #e3f4e5; color: #1e6b2a; } .lencana.st-draf { background: #fff3cd; color: #8a6d00; }
        .lencana.st-diganti { background: #eee; color: #666; } .lencana.st-sebagian { background: #e8f0fb; color: #2f5d8a; }
        .lencana-draf { font-size: 10px; background: #fff3cd; color: #8a6d00; border-radius: 3px; padding: 0 4px; margin-left: 4px; }
        .coret-lama { color: #888; } tr.baris-lama td { color: #777; }
        .tanda-konsep { float: right; border: 2px solid #c0392b; color: #c0392b; font-weight: bold; font-size: 11px; padding: 2px 8px; letter-spacing: 1px; transform: rotate(-3deg); }
        @media print { .tanda-sk::before, .tanda-apl::before, .mk-lain::after, .tanda-pg::after, th[data-sumber]::after { display: none !important; content: none; } }
        .ket-opsional.mati { opacity: .5; } .label-mati { display: none; color: var(--bahaya); font-style: italic; } .mati .label-mati { display: inline; }
        .grid-sk { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 8px 14px; }
        .isian-sk { display: flex; flex-direction: column; gap: 3px; font-size: 12px; margin-bottom: 8px; }
        .isian-sk textarea, .isian-sk input, .isian-sk select { width: 100%; font: inherit; font-size: 13px; }
        .ringkas-pegang .kartu-saring { text-align: left; }
        dialog.dialog-lebar { width: min(1000px, calc(100vw - 24px)); }
        @media print {
          .surat, .surat.lanskap { max-width: none; font-size: 10.5pt; line-height: 1.27; }
          .surat p, .surat ol li { font-size: 10.5pt; margin: 3px 0; }
          .surat ol { margin: 2px 0 4px 18px; }
          .kop-surat { margin-bottom: 10px; }
          .surat table.tanpa-garis { font-size: inherit !important; }
          .tabel-surat { margin: 4px 0 6px; }
          .tabel-surat th, .tabel-surat td { border: 1px solid #000 !important; font-size: 9pt; padding: 2px 4px; }
          .lamp-kendaraan th, .lamp-kendaraan td { font-size: 7.5pt; padding: 1px 2px; }
          .tabel-surat tr.no-kolom th { font-size: 7pt; }
          .tabel-surat td { overflow-wrap: break-word; }
          .tabel-surat td.seri { font-size: 8.5pt; }
          .tabel-surat tr { break-inside: avoid; }
          .tanpa-garis td { border: 0 !important; padding: 0 6px 0 0 !important; font-size: inherit !important; }
          .pihak { margin: 2px 0 4px 4px; }
          .ttd-surat { margin-top: 8px; }
          .ttd-surat td { border: 0 !important; font-size: 10.5pt; }
          .ruang-ttd { height: 52px; }
          .lampiran-kepala { font-size: 9.5pt; }
          .lembar-cetak:not(.surat) .ttd-surat td { font-size: 10pt; }
          .ket-surat { font-size: 8pt; padding: 4px 6px; margin-top: 8px; line-height: 1.3; break-inside: avoid; page-break-inside: avoid; }
        }
      </style>
      <h1>Pemegang Barang</h1>
      <p class="ket">Laptop/notebook dan kendaraan dinas yang melekat pada pegawai: tetapkan pemegang, cetak <b>BAST</b> (perorangan atau kolektif),
        <b>BAST Pengembalian</b>, dan <b>SK Pemegang</b> (boleh lebih dari satu kali setahun) — semua F4, bisa diunduh Word. Kendaraan dinas tidak masuk KIR.</p>
      <div class="tab-pemegang tak-cetak">${TAB.map(([t, l]) => `<button type="button" class="tombol" data-tab="${t}">${l}</button>`).join("")}</div>
      <div class="wadah"></div>`;

    el.querySelector(".tab-pemegang").onclick = (e) => {
      const t = e.target.closest("[data-tab]");
      if (!t) return;
      st.tab = t.dataset.tab;
      st.cari = "";
      st.arsipId = "";
      simpanLokal("tab", st.tab);
      gambar();
    };
    const w = el.querySelector(".wadah");
    w.addEventListener("click", (e) => {
      const t = e.target.closest("button, [data-simpan-ket]");
      if (!t || t.disabled) return;
      const ds = t.dataset;
      if (ds.tetapkan) tetapkan(ds.tetapkan);
      else if (ds.kembali) kembalikan(ds.kembali);
      else if (ds.bast) bukaDokumen("perorangan", ds.bast);
      else if (ds.bastKembali) bukaDokumen("kembali", ds.bastKembali);
      else if (ds.ubahRekam) ubahRekam(ds.ubahRekam);
      else if (ds.singkatan != null) aturSingkatan();
      else if (ds.ubahData) ubahData(ds.ubahData);
      else if (ds.hapusRekam) hapusRekam(ds.hapusRekam);
      else if (ds.statusPegang) { st.statusPegang = ds.statusPegang; simpanLokal("status", st.statusPegang); gambar(); }
      else if (ds.bidangPegang != null) { st.bidang = ds.bidangPegang; simpanLokal("bidang", st.bidang); gambar(); }
      else if (t.closest("[data-hapus-saring-brg]")) { st.kategori = ""; st.namaBrg = ""; st.kondisiBrg = ""; ["kategori", "namabrg", "kondisibrg"].forEach((k) => simpanLokal(k, "")); gambar(); }
      else if (t.hasAttribute("data-impor-sk")) w.querySelector(".file-sk").click();
      else if (t.hasAttribute("data-format-sk")) unduhFormat(st.tab === "kendaraan" ? "kendaraan" : "laptop").catch((x) => App.toast("Gagal membuat Excel: " + x.message, 6000));
      else if (t.hasAttribute("data-cetak")) window.print();
      else if (t.hasAttribute("data-word")) App.keWord(namaDokumen(), [...w.querySelectorAll(".lembar-cetak")]);
      else if (t.hasAttribute("data-pdf")) App.unduh("pdf", w, (st.tab === "kendaraan" ? "Daftar Kendaraan Dinas" : "Daftar Laptop dan Pemegang") + " TA " + K.tahun);
      else if (t.hasAttribute("data-excel")) App.unduh("excel", w, (st.tab === "kendaraan" ? "Daftar Kendaraan Dinas" : "Daftar Laptop dan Pemegang") + " TA " + K.tahun);
      else if (ds.simpanKet) simpanCatatan(ds.simpanKet, w.querySelector(".isi-ket").value);
      else if (ds.ketAwal) { w.querySelector(".isi-ket").value = CATATAN_AWAL[ds.ketAwal] || ""; App.pasTinggi(w); }
      else if (t.hasAttribute("data-simpan-sk")) simpanSk(bacaFormSk());
      else if (t.hasAttribute("data-terbit-sk")) terbitkanSk(bacaFormSk());
      else if (t.hasAttribute("data-sk-draf")) kembaliDrafSk();
      else if (t.hasAttribute("data-sk-salin")) {
        const f = nilaiSk();
        st.skId = "baru";
        st.skForm = { pejabatSk: f.pejabatSk, tentang: f.tentang, cakupan: f.cakupan, menimbang: f.menimbang, mengingat: f.mengingat, tembusan: f.tembusan, noSk: "", tglSk: hariIni() };
        gambar(); window.scrollTo(0, 0);
      }
      else if (t.hasAttribute("data-terbit-bast")) {
        const list = rekam.filter((r) => st.pilihDok.has(r.id) && r.status === "Aktif" && cocokJenis(r, st.jenisBarang));
        if (list.length) (st.jenisDok === "kolektif" ? terbitkanKolektif(list) : terbitkanBastPerorangan(list));
      }
      else if (t.hasAttribute("data-reset-riwayat")) mulaiDariAwal();
      else if (t.hasAttribute("data-hapus-sk")) hapusSk(st.skId);
      else if (ds.hapusSkId) hapusSk(ds.hapusSkId);
      else if (t.hasAttribute("data-sk-baru")) { st.skId = "baru"; st.skForm = null; gambar(); }
      else if (ds.bukaSk) { st.tab = "sk"; st.skId = ds.bukaSk; st.skForm = null; simpanLokal("tab", "sk"); simpanLokal("sk", st.skId); gambar(); window.scrollTo(0, 0); }
      else if (ds.bukaArsip) { st.tab = "dokumen"; st.arsipId = ds.bukaArsip; simpanLokal("tab", "dokumen"); gambar(); window.scrollTo(0, 0); }
      else if (ds.hapusArsip) hapusArsip(ds.hapusArsip);
      else if (t.hasAttribute("data-tutup-arsip")) { st.arsipId = ""; gambar(); }
      else if (t.hasAttribute("data-simpan-kolektif")) {
        const list = rekam.filter((r) => st.pilihDok.has(r.id) && r.status === "Aktif" && cocokJenis(r, st.jenisBarang));
        if (list.length) simpanKolektif(list);
      }
      else if (t.hasAttribute("data-sk-awal")) {
        if (!confirm("Kembalikan teks SK (pejabat, tentang, menimbang, mengingat, tembusan) ke bawaan? Nomor, tanggal & cakupan tetap.")) return;
        const f = bacaFormSk();
        st.skForm = Object.assign(SK_AWAL(f.cakupan), { noSk: f.noSk, tglSk: f.tglSk, cakupan: f.cakupan });
        gambar();
      }
      else if (t.hasAttribute("data-excel-riwayat")) {
        App.keExcel("Riwayat Pemegang Barang " + K.namaAplikasi + ".xlsx", [{
          nama: "Riwayat",
          baris: [["No", "Jenis", "Nama pemegang", "NIP", "Jabatan", "Nama barang", "Merk / Type", "No. Polisi / No. Seri", "Kode barang", "Register", "No. BAST", "Tgl BAST", "SK", "Kelengkapan", "Status", "Tgl kembali", "No. BAST kembali", "Alasan", "Keterangan"]]
            .concat(rekam.filter((r) => cocokJenis(r, st.rJenis) && (st.rStatus === "Semua" || r.status === st.rStatus)).map((r, i) => { const b = brg(r); return [i + 1, r.jenis, r.nama, r.nip || "", r.jabatan || "", b.nama || "", b.merk || "", identitas(b), b.kode || "", b.register || "", r.noBast || "", r.tglBast || "", r.noSkSumber || "", r.kelengkapan || "", r.status, r.tglKembali || "", r.noBaKembali || "", r.alasanKembali || "", r.ket || ""]; })),
          lebar: [5, 11, 28, 20, 26, 26, 22, 18, 20, 8, 22, 12, 16, 22, 13, 12, 22, 22, 30],
        }]).catch((x) => App.toast("Gagal ekspor: " + x.message, 6000));
      }
    });
    w.addEventListener("input", (e) => {
      const t = e.target;
      if (t.classList.contains("cari")) {
        st.cari = t.value;
        const pos = t.selectionStart;
        gambar();
        const baru = w.querySelector(".cari");
        if (baru) { baru.focus(); try { baru.setSelectionRange(pos, pos); } catch (x) {} }
      } else if (t.classList.contains("no-kolektif")) {
        st.noKolektif = t.value;
        gambarUlangDok();
      } else if (t.matches("[data-sk]") && t.tagName === "TEXTAREA") {
        pratinjauSk();
      }
    });
    // perbarui dokumen tanpa mengganggu kursor di kotak isian
    function gambarUlangDok() {
      const aktif = document.activeElement, cls = aktif && aktif.className, pos = aktif && aktif.selectionStart, idA = aktif && aktif.dataset && aktif.dataset.id;
      gambar();
      const baru = cls ? w.querySelector("." + String(cls).split(" ")[0] + (idA ? `[data-id="${CSS.escape(idA)}"]` : "")) : null;
      if (baru && baru.tagName === "INPUT") { baru.focus(); try { baru.setSelectionRange(pos, pos); } catch (x) {} }
    }
    // pratinjau SK langsung dari isian (belum disimpan)
    function pratinjauSk() {
      st.skForm = bacaFormSk();
      w.querySelectorAll(".lembar-cetak").forEach((x) => x.remove());
      w.insertAdjacentHTML("beforeend", dokumenSk());
    }
    w.addEventListener("change", (e) => {
      const t = e.target;
      if (t.classList.contains("semua-alat")) { st.semuaAlat = t.checked; gambar(); }
      else if (t.classList.contains("status-pegang")) { st.statusPegang = t.value; simpanLokal("status", t.value); gambar(); }
      else if (t.classList.contains("bidang-pegang")) { st.bidang = t.value; simpanLokal("bidang", t.value); gambar(); }
      else if (t.classList.contains("kategori-pegang")) { st.kategori = t.value; simpanLokal("kategori", t.value); gambar(); }
      else if (t.classList.contains("nama-pegang")) { st.namaBrg = t.value; simpanLokal("namabrg", t.value); gambar(); }
      else if (t.classList.contains("kondisi-pegang")) { st.kondisiBrg = t.value; simpanLokal("kondisibrg", t.value); gambar(); }
      else if (t.classList.contains("per-bidang")) { st.perBidang = t.checked; simpanLokal("perbidang", t.checked); gambar(); }
      else if (t.classList.contains("urut-pegang")) { st.urut = t.value; simpanLokal("urut", t.value); if (st.skForm) pratinjauSk(); gambar(); }
      else if (t.classList.contains("file-sk")) { const f = [...t.files]; t.value = ""; if (f.length) imporSk(f); }
      else if (t.classList.contains("cetak-ket")) { simpanLokal("cetakket_" + t.dataset.tab, t.checked); gambar(); }
      else if (t.classList.contains("cetak-lengkap")) { simpanLokal("cetaklengkap", t.checked); gambar(); }
      else if (t.classList.contains("merk-cetak")) { simpanLokal("merkCetak", t.value); gambar(); }
      else if (t.classList.contains("jenis-dok")) { st.jenisDok = t.value; st.pilihDok = new Set(); gambar(); }
      else if (t.classList.contains("jenis-barang")) { st.jenisBarang = t.value; simpanLokal("jenisbarang", t.value); st.pilihDok = new Set(); gambar(); }
      else if (t.classList.contains("r-jenis")) { st.rJenis = t.value; gambar(); }
      else if (t.classList.contains("r-status")) { st.rStatus = t.value; gambar(); }
      else if (t.classList.contains("tgl-kolektif")) { st.tglKolektif = t.value; gambar(); }
      else if (t.classList.contains("bast-no") || t.classList.contains("bast-tgl")) simpanDrafBast(t.dataset.id);
      else if (t.classList.contains("pilih-dok")) { if (t.checked) st.pilihDok.add(t.value); else st.pilihDok.delete(t.value); gambar(); }
      else if (t.classList.contains("pilih-semua-dok")) {
        w.querySelectorAll(".pilih-dok").forEach((x) => { if (t.checked) st.pilihDok.add(x.value); else st.pilihDok.delete(x.value); });
        gambar();
      }
      else if (t.classList.contains("pilih-sk")) {
        if (st.skForm && !confirm("Isian SK yang belum disimpan akan hilang. Lanjutkan?")) { t.value = st.skId; return; }
        st.skId = t.value; st.skForm = null; simpanLokal("sk", st.skId); gambar();
      }
      else if (t.matches("[data-sk]") && st.tab === "sk") {
        if (t.dataset.sk === "cakupan") {
          // cakupan berganti → "Tentang" & "Menimbang" ikut menyesuaikan (kendaraan saja / laptop saja / keduanya)
          ["tentang", "menimbang"].forEach((k) => { const x = w.querySelector(`[data-sk="${k}"]`); if (x) x.value = gantiObjek(x.value, t.value); });
          App.pasTinggi(w);
        }
        pratinjauSk();
        const h = w.querySelector("h2");
        if (h && !h.querySelector(".lencana")) h.insertAdjacentHTML("beforeend", ' <span class="lencana" style="background:#fff3cd;color:#8a6d00">ada perubahan belum disimpan</span>');
      }
    });
    gambar();
  },
});
