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
    const OPD = String(kop.opd || K.instansi || "");
    const OPD_UP = OPD.toUpperCase();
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
      pegawai = pg.filter((p) => p.nama && p.aktif !== "Pindah / pensiun").sort((x, y) => String(x.nama).localeCompare(String(y.nama), "id"));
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
    const cariPejabat = (peran) => pejabat.find((x) => x.aktif !== "Tidak aktif" && peran.includes(x.peran)) || { jabatan: "", nama: "", nip: "", peran: "" };
    const kepala = () => cariPejabat(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"]);
    const pengurus = () => cariPejabat(["Pengurus Barang"]);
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
    const lengkapiDari = (b, r) => {
      if (!r || !r.barang) return b;
      const c = Object.assign({}, b);
      if (dariSk(r)) UTAMA_SK.forEach((k) => { if (r.barang[k]) c[k] = r.barang[k]; });
      UTAMA_SK.concat(ISI_KOSONG).forEach((k) => { if ((c[k] == null || c[k] === "") && r.barang[k]) c[k] = r.barang[k]; });
      return c;
    };
    // salinan tersimpan (SK / BAST kolektif lama): isinya tetap, kecuali jenis/nama barang & merk yang selalu mengikuti KIB B
    const IKUT_KIB = ["nama", "merk"];
    const brg = (r) => (r._snap ? Object.assign({}, r.barang || {}, isiSaja(Object.fromEntries(IKUT_KIB.map((k) => [k, (petaBarang()[r.barangId] || {})[k]])))) :lengkapiDari(Object.assign({}, r.barang || {}, isiSaja(petaBarang()[r.barangId])), r));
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
    const salinanArsip = (list) => list.map((r) => { const c = Object.assign({}, r, { barang: brg(r), _snap: true }); delete c._oleh; delete c._waktu; delete c._dibuatOleh; delete c._dibuatWaktu; return c; });

    const isiCatatan = (tab) => (catatan.isi && catatan.isi[tab] != null ? catatan.isi[tab] : CATATAN_AWAL[tab] || "");
    const cetakKet = (tab) => !!bacaLokal("cetakket_" + tab, true);
    const kelasKet = (tab) => "ket-opsional" + (cetakKet(tab) ? "" : " tak-cetak mati");
    const kotakKet = (tab) => {
      const t = isiCatatan(tab).trim();
      return t ? `<div class="ket-surat ${kelasKet(tab)}"><b>Keterangan:</b> ${esc(t).replace(/\n/g, "<br>")}<span class="label-mati"> (tidak ikut dicetak)</span></div>` : "";
    };

    // ---------- tanda tangan surat (jabatan panjang dipecah per baris, rata tengah) ----------
    const nipBaris = (nip) => "NIP. " + (nip ? esc(nip) : titik);
    const kolomTtd = (atas, jabatanHtml, nama, nip, pangkat) => `<td>${atas}<br>${jabatanHtml}<div class="ruang-ttd"></div><b><u>${esc(nama || titik)}</u></b><br>${pangkat ? esc(pangkat) + "<br>" : ""}${nipBaris(nip)}</td>`;
    const ttd2 = (kiri, kanan) => `<table class="ttd-surat tanpa-garis"><tr>${kiri}${kanan}</tr></table>`;
    const ttdTengah = (isi) => `<table class="ttd-surat tanpa-garis"><tr><td class="kosong-ttd sempit"></td>${isi}<td class="kosong-ttd sempit"></td></tr></table>`;
    const ttdKanan = (isi) => `<table class="ttd-surat tanpa-garis"><tr><td class="kosong-ttd lebar"></td>${isi}</tr></table>`;
    const jabKepalaHtml = (kp) => App.jabatanHtml(jabKepala(kp) + " selaku " + selaku(kp), 46);

    // ---------- daftar barang (tab Laptop / Kendaraan) ----------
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
      return dariKib.concat(yatim).filter((b) => {
        const p = aktifUntuk(b.id);
        if (st.statusPegang === "sudah" && !p) return false;
        if (st.statusPegang === "belum" && p) return false;
        return cocok([b.nama, b.merk, b.kode, b.register, b.noPolisi, b.noPabrik, b.noRangka, b.noMesin, b.tahun, p && p.nama, p && p.nip, p && p.jabatan].join(" "));
      }).sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }) || String(a.register || "").localeCompare(String(b.register || ""), "id", { numeric: true }));
    }

    function gambarDaftar(tab) {
      const kend = tab === "kendaraan";
      const isi = daftarTab(tab);
      const semuaJenis = (() => { const s = st.statusPegang; st.statusPegang = "semua"; const c = st.cari; st.cari = ""; const x = daftarTab(tab); st.statusPegang = s; st.cari = c; return x; })();
      const nSudah = semuaJenis.filter((b) => aktifUntuk(b.id)).length;
      const kk = kelasKet(tab);
      const kolPemegang = (b) => {
        const p = aktifUntuk(b.id);
        if (!p) return `<td>${b.pemakai ? `<span class="kecil">Pemakai di KIB: ${esc(b.pemakai)}</span>` : '<span class="kecil">— belum ditetapkan —</span>'}</td><td></td>`;
        return `<td><b>${esc(p.nama)}</b>${p._pgCocok ? "" : '<span class="tanda-pg"></span>'}${p.nip ? "<br>NIP " + esc(p.nip) : ""}${p.jabatan ? `<br><span class="kecil">${esc(p.jabatan)}</span>` : ""}</td>
          <td>${esc(p.noBast || "-")}<br><span class="kecil">${p.tglBast ? esc(tglPanjang(p.tglBast)) : ""}</span>${p.noSkSumber ? `<br><span class="kecil">SK ${esc(p.noSkSumber)}</span>` : ""}</td>`;
      };
      const tombol = (b) => {
        const ubah = bisaTulis || bisaKib ? `<button class="tombol kecil-btn" data-ubah-data="${esc(b.id)}" title="Perbaiki data barang (disimpan ke KIB B) dan pemegang: nama, NIP, jabatan, merk SK, BAST, keterangan">✏️ Ubah data</button> ` : "";
        if (!bisaTulis) return ubah;
        const p = aktifUntuk(b.id);
        return ubah + (p
          ? `<button class="tombol kecil-btn" data-bast="${esc(p.id)}">📄 BAST</button> <button class="tombol kecil-btn" data-kembali="${esc(p.id)}">↩️ Kembalikan</button>`
          : b._yatim ? "" : `<button class="tombol kecil-btn utama" data-tetapkan="${esc(b.id)}">🤝 Tetapkan</button>`);
      };
      const tandaYatim = (b) => (b._yatim ? '<br><span class="kecil" style="color:var(--bahaya)">tidak ditemukan di KIB B</span>' : "");
      let kepalaTabel, baris;
      if (kend) {
        kepalaTabel = `<th>No</th><th>Jenis / Nama Barang</th><th>Kode Barang</th><th>Noreg</th><th>Tahun</th><th>Merk / Type</th><th>No. Polisi</th><th>CC</th><th>No. Rangka</th><th>No. Mesin</th><th>No. BPKB</th><th>Kondisi</th><th>Nilai Perolehan (Rp)</th><th>Pemegang</th><th>No. / Tgl BAST</th><th class="${kk}">Keterangan</th>`;
        baris = isi.map((b, i) => `<tr><td class="tengah">${i + 1}</td><td>${esc(b.nama || "")}${tandaYatim(b)}</td>
          <td style="white-space:nowrap">${b._yatim ? "" : esc(b.kode || "")}</td><td class="tengah">${b._yatim ? "" : esc(b.register || "")}</td>
          <td class="tengah">${esc(b.tahun || "")}</td><td>${merkSel(b, aktifUntuk(b.id), true)}</td><td style="white-space:nowrap"><b>${esc(App.nopolBersih(b.noPolisi))}</b></td><td>${esc(b.ukuran || "")}</td>
          <td>${esc(b.noRangka || "")}</td><td>${esc(b.noMesin || "")}</td><td>${esc(b.noBpkb || "")}</td><td>${esc(b.kondisi || "")}</td><td class="angka">${App.rp(b.harga)}</td>
          ${kolPemegang(b)}<td class="${kk}">${esc([b.ket, (aktifUntuk(b.id) || {}).ket].filter(Boolean).join("; "))}</td><td class="aksi">${tombol(b)}</td></tr>`).join("");
      } else {
        kepalaTabel = `<th>No</th><th>Jenis / Nama Barang</th><th>Kode Barang</th><th>Noreg</th><th>Tahun</th><th>Merk / Type</th><th>No. Seri Pabrik</th><th>Kondisi</th><th>Nilai Perolehan (Rp)</th><th>Pemegang</th><th>No. / Tgl BAST</th><th class="${kk}">Keterangan</th>`;
        baris = isi.map((b, i) => `<tr><td class="tengah">${i + 1}</td><td>${esc(b.nama || "")}${tandaYatim(b)}</td>
          <td style="white-space:nowrap">${b._yatim ? "" : esc(b.kode || "")}</td><td class="tengah">${b._yatim ? "" : esc(b.register || "")}</td>
          <td class="tengah">${esc(b.tahun || "")}</td><td>${merkSel(b, aktifUntuk(b.id))}</td><td>${esc(b.noPabrik || "")}</td><td>${esc(b.kondisi || "")}</td><td class="angka">${App.rp(b.harga)}</td>
          ${kolPemegang(b)}<td class="${kk}">${esc([b.ket, (aktifUntuk(b.id) || {}).ket].filter(Boolean).join("; "))}</td><td class="aksi">${tombol(b)}</td></tr>`).join("");
      }
      const nKol = (kend ? 16 : 12) + 1;
      const objek = kend ? "KENDARAAN DINAS" : st.semuaAlat ? "PERALATAN" : "LAPTOP / NOTEBOOK DAN PERSONAL COMPUTER (PC)";
      const judul = st.statusPegang === "belum" ? `DAFTAR ${objek} YANG BELUM ADA PEMEGANG` : st.statusPegang === "sudah" ? `DAFTAR ${objek} DAN PEMEGANGNYA (SUDAH DITETAPKAN)` : `DAFTAR ${objek} DAN PEMEGANGNYA`;
      const pj = kepala(), pb = pengurus();
      const kartu = (nilai, label, n) => `<button type="button" class="kartu kartu-saring${st.statusPegang === nilai ? " aktif" : ""}" data-status-pegang="${nilai}"><div class="kecil">${label}</div><div class="angka-besar">${App.rp(n)}</div></button>`;
      return `
        <div class="baris-alat tak-cetak">
          <input type="search" class="cari" placeholder="Cari nama, merk, nopol, pemegang, tahun…" value="${esc(st.cari)}">
          <select class="status-pegang" title="Saring menurut status pemegang">
            ${[["semua", "Semua barang"], ["sudah", "Sudah ada pemegang"], ["belum", "Belum ada pemegang"]].map(([v, l]) => `<option value="${v}"${st.statusPegang === v ? " selected" : ""}>${l}</option>`).join("")}
          </select>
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
        ${(() => { const n = semuaJenis.map((b) => aktifUntuk(b.id)).filter((p) => p && !p._pgCocok).length;
          return n ? `<div class="pita tak-cetak">👤 Nama, NIP, dan jabatan pemegang mengikuti <a href="#/spj-pegawai">Daftar Pegawai</a>. <b>${n}</b> pemegang (bertanda ⚠) belum ada di Daftar Pegawai, jadi masih memakai tulisan di SK. Tambahkan pegawainya, atau perbaiki namanya agar sama.</div>` : ""; })()}
        ${!barang.length ? `<div class="pita">Belum ada data KIB B. Impor KIB dari aplikasi BMD di menu <a href="#/impor">Impor</a> atau isi di menu <a href="#/kib-b">KIB B</a>.</div>` : ""}
        <section class="lembar-cetak" data-nama="${kend ? "Kendaraan Dinas" : "Laptop"}" data-label="${esc(judul + " · TA " + K.tahun)}">
          <div class="ctk-judul">${judul}<br><span class="ctk-dasar">${esc(OPD)} — Tahun Anggaran ${K.tahun}</span></div>
          <table class="ctk-info"><tbody><tr><td>Kabupaten</td><td>: ${esc(kop.kabupaten || "")}</td></tr><tr><td>Keadaan per</td><td>: ${esc(tglPanjang(hariIni()))}</td></tr></tbody></table>
          <table class="ctk-tabel"><thead><tr>${kepalaTabel}<th class="aksi"></th></tr></thead>
            <tbody>${baris || `<tr><td colspan="${nKol}" class="kosong">${st.statusPegang === "belum" ? "Semua barang sudah ada pemegangnya." : kend ? "Tidak ada kendaraan (kode 1.3.2.02 atau bernomor polisi) di KIB B." : "Tidak ada laptop/notebook/PC di KIB B. Centang “Tampilkan semua Peralatan & Mesin” untuk memilih barang lain."}</td></tr>`}</tbody></table>
          ${kotakKet(tab)}
          <table class="ttd-surat tanpa-garis daftar-ttd"><tr>${kolomTtd("Mengetahui,", jabKepalaHtml(pj), pj.nama, pj.nip)}<td class="kosong-ttd"></td>${kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(hariIni())), "Pengurus Barang Pengguna", pb.nama, pb.nip)}</tr></table>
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
            ${tab === "dokumen" || tab === "sk" ? pilihMerk() : ""}
          </div>
          <textarea class="isi-ket" rows="3" style="width:100%"${bisaTulis ? "" : " readonly"}>${esc(isiCatatan(tab))}</textarea>
          ${bisaTulis ? `<div class="baris-alat" style="margin:6px 0 0"><button class="tombol" data-simpan-ket="${tab}">💾 Simpan catatan</button><button class="tombol" data-ket-awal="${tab}">↺ Isi bawaan</button></div>` : ""}
        </div>`;
    }

    // ---------- dokumen BAST ----------
    function tabelBarangSurat(list, denganPenerima) {
      const kend = list.some(kendaraanR);
      const kk = kelasKet("dokumen");
      const kepalaT = `<tr><th>No</th>${denganPenerima ? "<th>Nama / NIP Penerima</th><th>Jabatan</th>" : ""}<th>Jenis / Nama Barang</th><th>Kode Barang</th><th>Noreg</th><th>Tahun</th><th>Merk / Type</th>${kend ? "<th>No. Polisi</th><th>No. Rangka / No. Mesin</th>" : "<th>No. Seri Pabrik</th>"}<th>Kondisi</th><th>Kelengkapan</th><th class="${kk}">Keterangan</th>${denganPenerima ? "<th>Tanda Tangan</th>" : ""}</tr>`;
      const isi = list.map((r, i) => {
        const b = brg(r);
        const kb = App.adalahKendaraan(b) || kendaraanR(r);
        return `<tr><td class="tengah">${i + 1}</td>${denganPenerima ? `<td>${esc(r.nama)}${r.nip ? "<br>NIP " + esc(r.nip) : ""}</td><td>${esc(r.jabatan || "")}</td>` : ""}<td>${esc(b.nama || "")}</td>
          <td style="white-space:nowrap">${esc(b.kode || "")}</td><td class="tengah">${esc(b.register || "")}</td><td class="tengah">${esc(b.tahun || "")}</td><td>${merkSel(b, r, kb)}</td>
          ${kend ?`<td>${kb ? esc(App.nopolBersih(b.noPolisi)) : "-"}</td><td>${kb ? esc([b.noRangka, b.noMesin].filter(Boolean).join(" / ")) : esc(b.noPabrik || "-")}</td>` : `<td>${esc(b.noPabrik || "-")}</td>`}
          <td>${esc(r.kondisi || b.kondisi || "")}</td><td>${esc(r.kelengkapan || "-")}</td><td class="${kk}">${esc(r.ket || "")}</td>
          ${denganPenerima ? `<td class="ttd-lampiran" style="text-align:${i % 2 ? "center" : "left"}">${i + 1}. ...............</td>` : ""}</tr>`;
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
      const kp = kepala(), pb = pengurus();
      return `<section class="lembar-cetak surat" data-nama="BAST ${esc(r.nama)}">
          ${App.kopSurat()}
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
          ${ttd2(kolomTtd("&nbsp;", "Yang Menerima,<br><b>PIHAK KEDUA</b>", r.nama, r.nip), kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(r.tglBast)), "Yang Menyerahkan,<br><b>PIHAK PERTAMA</b>", kp.nama, kp.nip))}
          ${ttdTengah(kolomTtd("Disiapkan oleh,", "Pengurus Barang Pengguna", pb.nama, pb.nip))}
          ${kotakKet("dokumen")}
        </section>`;
    }

    function suratKolektif(list, no, tgl) {
      const kp = kepala(), pb = pengurus();
      no = no || titik; tgl = tgl || hariIni();
      return `<section class="lembar-cetak surat" data-nama="BAST kolektif">
          ${App.kopSurat()}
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
          ${lampiranKepala(["LAMPIRAN", "BERITA ACARA SERAH TERIMA BARANG", "NOMOR : " + esc(no), "TANGGAL : " + esc(tglPanjang(tgl).toUpperCase())])}
          <div class="judul-surat" style="text-decoration:none">DAFTAR PENERIMA / PEMEGANG ${esc(subJudul(list).toUpperCase())} MILIK DAERAH<br>PADA ${esc(OPD_UP)} ${esc(KAB_UP)}</div>
          ${tabelBarangSurat(list, true)}
          ${ttd2(kolomTtd("&nbsp;", "Pengurus Barang Pengguna", pb.nama, pb.nip), kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(tgl)), jabKepalaHtml(kp), kp.nama, kp.nip, kp.pangkat))}
        </section>`;
    }

    function suratKembali(r) {
      const kp = kepala(), pb = pengurus();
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
            <b>📂 Arsip BAST kolektif</b> <span>Nomor ${esc(arsip.noBa || "-")} · ${esc(tglPanjang(arsip.tglBa))} · ${App.rp((arsip.daftar || []).length)} barang</span>
            <span class="dorong"></span>
            <button class="tombol" data-tutup-arsip>✕ Tutup arsip</button>
            <button class="tombol" data-cetak>🖨 Cetak (F4)</button>
            <button class="tombol" data-word>⤓ Word</button></div>
            <p class="kecil" style="margin:6px 0 0">Dicetak persis seperti saat disimpan (data barang & penerima saat itu).</p></div>
          ${suratKolektif(arsip.daftar || [], arsip.noBa, arsip.tglBa)}`;
      }
      const kembali = st.jenisDok === "kembali";
      const calon = rekam.filter((r) => (kembali ? r.status === "Dikembalikan" : st.jenisDok === "kolektif" ? r.status === "Aktif" : true))
        .filter((r) => cocokJenis(r, st.jenisBarang))
        .filter((r) => cocok([r.nama, r.nip, brg(r).nama, brg(r).merk, brg(r).noPolisi, brg(r).noPabrik, r.noBast].join(" ")))
        .sort((a, b) => (a.status === "Aktif" ? 0 : 1) - (b.status === "Aktif" ? 0 : 1) || String(a.nama).localeCompare(String(b.nama), "id"));
      const dipilih = calon.filter((r) => st.pilihDok.has(r.id));
      let dok = "";
      if (dipilih.length) {
        if (st.jenisDok === "kolektif") dok = suratKolektif(dipilih, st.noKolektif, st.tglKolektif || hariIni());
        else if (kembali) dok = dipilih.map(suratKembali).join("");
        else dok = dipilih.map(suratPerorangan).join("");
      }
      const labelBarang = (r) => { const b = brg(r); return [b.nama, b.merk, identitas(b)].filter(Boolean).join(" · "); };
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
          </div>
          <div class="tabel-bungkus" style="max-height:300px;overflow:auto"><table><thead><tr><th class="tengah"><input type="checkbox" class="pilih-semua-dok" title="Pilih semua"${calon.length && dipilih.length === calon.length ? " checked" : ""}></th>
            <th>Pemegang</th><th>Barang</th><th>${kembali ? "No. / Tgl BAST Pengembalian" : "No. / Tgl BAST"}</th><th>Status</th></tr></thead><tbody>
            ${calon.map((r) => `<tr><td class="tengah"><input type="checkbox" class="pilih-dok" value="${esc(r.id)}"${st.pilihDok.has(r.id) ? " checked" : ""}></td>
              <td>${esc(r.nama)}${r.nip ? `<br><span class="kecil">NIP ${esc(r.nip)}</span>` : ""}</td><td>${kendaraanR(r) ? "🚗" : "💻"} ${esc(labelBarang(r))}</td>
              <td>${esc((kembali ? r.noBaKembali : r.noBast) || "-")}<br><span class="kecil">${esc(tglPanjang(kembali ? r.tglKembali : r.tglBast))}</span></td>
              <td>${r.status === "Aktif" ? '<span class="lencana">Aktif</span>' : '<span class="lencana" style="background:#eee;color:#555">Dikembalikan</span>'}</td></tr>`).join("") ||
              `<tr><td colspan="5" class="kosong">${kembali ? "Belum ada barang yang dikembalikan. Pengembalian dicatat lewat tombol ↩️ Kembalikan di tab Laptop / Kendaraan Dinas." : "Belum ada pemegang. Tetapkan dulu di tab Laptop atau Kendaraan Dinas."}</td></tr>`}
          </tbody></table></div>
          <div class="baris-alat" style="margin:8px 0 0">
            <span class="kecil">${App.rp(dipilih.length)} dipilih</span><span class="dorong"></span>
            ${st.jenisDok === "kolektif" && bisaTulis ? `<button class="tombol" data-simpan-kolektif${dipilih.length ? "" : " disabled"} title="Simpan BAST kolektif ini (nomor, tanggal, daftar barang) agar bisa dicetak ulang dari Riwayat">💾 Simpan ke Riwayat</button>` : ""}
            <button class="tombol" data-cetak${dipilih.length ? "" : " disabled"}>🖨 Cetak (F4)</button>
            <button class="tombol" data-word${dipilih.length ? "" : " disabled"}>⤓ Word</button>
          </div>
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
        tembusan: "Bupati Bengkulu Selatan (sebagai laporan);\nSekretaris Daerah Kabupaten Bengkulu Selatan selaku Pengelola Barang;\nKepala Badan Pengelola Keuangan dan Aset Daerah Kabupaten Bengkulu Selatan;\nYang bersangkutan;\nArsip.",
      };
    };
    const skTerpilih = () => (st.skId && st.skId !== "baru" ? daftarSk.find((s) => s.id === st.skId) : null);
    const nilaiSk = () => {
      const s = skTerpilih();
      const dasar = SK_AWAL((st.skForm && st.skForm.cakupan) || (s && s.cakupan) || "Semua");
      const tersimpan = s ? Object.fromEntries(Object.entries(s).filter(([k, v]) => !k.startsWith("_") && v != null && v !== "")) : {};
      return Object.assign(dasar, tersimpan, st.skForm || {});
    };
    const HURUF = "abcdefghijklmnopqrstuvwxyz";
    const DIKTUM = ["KESATU", "KEDUA", "KETIGA", "KEEMPAT", "KELIMA", "KEENAM", "KETUJUH"];
    const baris = (t) => String(t || "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
    const nomorTeks = (no) => (no ? (/^nomor/i.test(no) ? no.toUpperCase() : "NOMOR " + no) : "NOMOR " + titik);
    const urutLampiran = (a, b) => (kendaraanR(a) ? 0 : 1) - (kendaraanR(b) ? 0 : 1) || String(a.nama).localeCompare(String(b.nama), "id");
    const daftarAktifSk = (cakupan) => rekam.filter((r) => r.status === "Aktif" && cocokJenis(r, cakupan)).sort(urutLampiran);
    // lampiran: salinan tersimpan di SK (bila ada) — supaya SK lama tetap bisa dicetak ulang persis
    const daftarLampiran = (s, sk) => (sk && Array.isArray(sk.daftar) && !st.skSegar ? sk.daftar.filter((r) => cocokJenis(r, s.cakupan)).sort(urutLampiran) : daftarAktifSk(s.cakupan));

    const tglPendek = (iso) => { if (!iso) return ""; const [y, m, d] = String(iso).split("-"); return d && m && y ? d + "-" + m + "-" + y : iso; };
    function tabelLampLaptop(rows) {
      const kk = kelasKet("sk");
      const total = rows.reduce((s, r) => s + (Number(brg(r).harga) || 0), 0);
      return `<table class="tabel-surat lamp-sk"><thead><tr><th>NO.</th><th>JENIS / NAMA BARANG</th><th>KODE BARANG</th><th>NOREG</th><th>TAHUN PEROLEHAN</th><th>MERK / TYPE</th><th>NO. SERI</th><th>HARGA (Rp)</th><th>PEMEGANG</th><th>JABATAN</th><th class="${kk}">KETERANGAN</th></tr>
        <tr class="no-kolom">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<th>${n}</th>`).join("")}<th class="${kk}">11</th></tr></thead><tbody>
        ${rows.map((r, i) => { const b = brg(r); return `<tr><td class="tengah">${i + 1}</td><td>${esc(b.nama || "")}</td><td style="white-space:nowrap">${esc(b.kode || "")}</td><td class="tengah">${esc(b.register || "")}</td><td class="tengah">${esc(b.tahun || "")}</td>
          <td>${merkSel(b, r)}</td><td>${esc(b.noPabrik || "-")}</td><td class="angka">${App.rp(b.harga)}</td><td>${esc(r.nama)}${r.nip ? '<br><span class="kecil">NIP ' + esc(r.nip) + "</span>" : ""}</td><td>${esc(r.jabatan || "")}</td><td class="${kk}">${esc(r.ket || "")}</td></tr>`; }).join("")}
        <tr class="total"><td colspan="7" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${App.rp(total)}</b></td><td></td><td></td><td class="${kk}"></td></tr></tbody></table>`;
    }
    function tabelLampKendaraan(rows) {
      const kk = kelasKet("sk");
      const total = rows.reduce((s, r) => s + (Number(brg(r).harga) || 0), 0);
      const H = ["NO.", "JENIS / NAMA BARANG", "KODE BARANG", "NOREG", "TAHUN PEROLEHAN", "MERK / TYPE", "ASAL USUL", "NO. RANGKA", "NO. MESIN", "NO. POL", "NO. BPKB", "KEBERADAAN BPKB", "JATUH TEMPO PAJAK", "HARGA (Rp)", "KONDISI", "PENGGUNA", "JABATAN"];
      return `<table class="tabel-surat lamp-sk lamp-kendaraan"><thead><tr>${H.map((h) => `<th>${h}</th>`).join("")}<th class="${kk}">KET.</th></tr>
        <tr class="no-kolom">${H.map((h, i) => `<th>${i + 1}</th>`).join("")}<th class="${kk}">${H.length + 1}</th></tr></thead><tbody>
        ${rows.map((r, i) => { const b = brg(r); return `<tr><td class="tengah">${i + 1}</td><td>${esc(b.nama || "")}</td><td style="white-space:nowrap">${esc(b.kode || "")}</td><td class="tengah">${esc(b.register || "")}</td><td class="tengah">${esc(b.tahun || "")}</td><td>${merkSel(b, r, true)}</td>
          <td>${esc(r.asal || b.asal || "")}</td><td>${esc(b.noRangka || "")}</td><td>${esc(b.noMesin || "")}</td><td style="white-space:nowrap">${esc(App.nopolBersih(b.noPolisi))}</td><td>${esc(b.noBpkb || "")}</td>
          <td>${esc(r.keberadaanBpkb || "")}</td><td class="tengah">${esc(tglPendek(r.jatuhTempoPajak))}</td><td class="angka">${App.rp(b.harga)}</td><td>${esc(String(r.kondisi || b.kondisi || "").toUpperCase())}</td>
          <td>${esc(r.nama)}${r.nip ? '<br><span class="kecil">NIP ' + esc(r.nip) + "</span>" : ""}</td><td>${esc(r.jabatan || "")}</td><td class="${kk}">${esc(r.ket || "")}</td></tr>`; }).join("")}
        <tr class="total"><td colspan="13" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${App.rp(total)}</b></td><td></td><td></td><td></td><td class="${kk}"></td></tr></tbody></table>`;
    }

    function dokumenSk() {
      const s = nilaiSk(), kp = kepala(), sk = skTerpilih();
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
      return `<section class="lembar-cetak surat" data-nama="SK Pemegang">
          ${App.kopSurat()}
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
      const f = (id, label, tipe, petunjuk) => `<label class="isian-sk"><span>${label}</span>${tipe === "area"
        ? `<textarea data-sk="${id}" rows="2"${bisaTulis ? "" : " readonly"}>${esc(s[id])}</textarea>`
        : `<input type="${tipe || "text"}" data-sk="${id}" value="${esc(s[id])}"${bisaTulis ? "" : " readonly"}>`}${petunjuk ? `<span class="kecil">${petunjuk}</span>` : ""}</label>`;
      const ubahBelumSimpan = !!st.skForm;
      return `
        <div class="kartu tak-cetak">
          <div class="baris-alat">
            <label class="kecil">SK yang dibuka
              <select class="pilih-sk">
                ${daftarSk.map((x) => `<option value="${esc(x.id)}"${x.id === st.skId ? " selected" : ""}>${esc(x.noSk ? "No. " + x.noSk : "(tanpa nomor)")} · ${esc(tglPanjang(x.tglSk))} · ${esc(x.cakupan === "Kendaraan" ? "Kendaraan" : x.cakupan === "Laptop" ? "Laptop" : "Kendaraan + Laptop")}</option>`).join("")}
                <option value="baru"${st.skId === "baru" ? " selected" : ""}>➕ SK baru…</option>
              </select></label>
            ${bisaTulis ? `<button class="tombol" data-sk-baru>➕ Buat SK baru</button>` : ""}
            <span class="dorong"></span>
            <span class="kecil">${App.rp(daftarSk.length)} SK tersimpan</span>
          </div>
          <h2 style="margin-top:10px">${sk ? "SK " + esc(sk.noSk ? "No. " + sk.noSk : "(tanpa nomor)") : "SK baru (belum disimpan)"}${ubahBelumSimpan ? ' <span class="lencana" style="background:#fff3cd;color:#8a6d00">ada perubahan belum disimpan</span>' : ""}</h2>
          <div class="grid-sk">
            ${f("noSk", "Nomor SK", "text", "mis. 24 TAHUN 2026")}
            ${f("tglSk", "Tanggal ditetapkan", "date")}
            <label class="isian-sk"><span>Cakupan (isi lampiran)</span><select data-sk="cakupan"${bisaTulis ? "" : " disabled"}>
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
            ${bisaTulis ? `<button class="tombol utama" data-simpan-sk>💾 ${sk ? "Simpan perubahan SK" : "Simpan SK baru"}</button>
              ${sk ? `<button class="tombol" data-segarkan-lamp title="Ganti isi lampiran SK ini dengan pemegang aktif saat ini">↻ Perbarui lampiran dari pemegang aktif</button><button class="tombol bahaya" data-hapus-sk>🗑 Hapus SK</button>` : ""}
              <button class="tombol" data-sk-awal>↺ Teks bawaan</button>` : ""}
            <span class="dorong"></span>
            <button class="tombol" data-cetak>🖨 Cetak SK + Lampiran (F4)</button>
            <button class="tombol" data-word>⤓ Word</button>
          </div>
          <p class="kecil" style="margin:6px 0 0">${sk && Array.isArray(sk.daftar) ? `Lampiran memakai <b>daftar yang tersimpan bersama SK ini</b> (${App.rp(sk.daftar.length)} barang, ${esc(App.waktu(sk._waktu) || "")}) — jadi SK lama tetap bisa dicetak ulang persis. Klik “Perbarui lampiran” bila ingin diganti dengan pemegang aktif sekarang.` : "Lampiran berisi pemegang yang <b>masih aktif</b> sesuai cakupan; saat SK disimpan, daftarnya ikut tersimpan."}
            SK bisa dibuat lebih dari satu kali dalam setahun; semua tersimpan di tab Riwayat. Halaman lampiran dicetak F4 mendatar.</p>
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
      const dok = sks.map((s) => ({ jenis: "📜 SK Pemegang", no: s.noSk, tgl: s.tglSk, isi: (s.cakupan === "Kendaraan" ? "Kendaraan dinas" : s.cakupan === "Laptop" ? "Laptop" : "Kendaraan + laptop") + (Array.isArray(s.daftar) ? " · " + App.rp(s.daftar.length) + " barang" : " · (lampiran dari pemegang aktif)"), buka: `data-buka-sk="${esc(s.id)}"`, hapus: `data-hapus-sk-id="${esc(s.id)}"`, sumber: s._sumber }))
        .concat(kol.map((a) => ({ jenis: "📄 BAST kolektif", no: a.noBa, tgl: a.tglBa, isi: App.rp((a.daftar || []).length) + " barang · " + subJudul(a.daftar || []), buka: `data-buka-arsip="${esc(a.id)}"`, hapus: `data-hapus-arsip="${esc(a.id)}"` })))
        .sort((a, b) => String(b.tgl || "").localeCompare(String(a.tgl || "")));
      return `
        <div class="baris-alat tak-cetak">
          <input type="search" class="cari" placeholder="Cari pegawai / barang / nomor SK atau BAST…" value="${esc(st.cari)}">
          <select class="r-jenis">${["Semua", "Laptop", "Kendaraan"].map((j) => `<option value="${j}"${st.rJenis === j ? " selected" : ""}>${j === "Semua" ? "Laptop & kendaraan" : j === "Laptop" ? "Laptop saja" : "Kendaraan saja"}</option>`).join("")}</select>
          <select class="r-status">${[["Semua", "Semua status"], ["Aktif", "Masih dipegang"], ["Dikembalikan", "Sudah dikembalikan"]].map(([v, l]) => `<option value="${v}"${st.rStatus === v ? " selected" : ""}>${l}</option>`).join("")}</select>
          <span class="dorong"></span>
          <button class="tombol" data-excel-riwayat>⤓ Excel</button>
        </div>
        <div class="kartu"><h2>📚 Dokumen tersimpan (SK &amp; BAST kolektif)</h2>
          <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Dokumen</th><th>Nomor</th><th>Tanggal</th><th>Isi</th><th class="aksi"></th></tr></thead><tbody>
          ${dok.map((d, i) => `<tr><td>${i + 1}</td><td>${d.jenis}${d.sumber ? `<br><span class="kecil">${esc(d.sumber)}</span>` : ""}</td><td>${esc(d.no || "-")}</td><td>${esc(tglPanjang(d.tgl))}</td><td>${esc(d.isi)}</td>
            <td class="aksi" style="white-space:nowrap"><button class="tombol kecil-btn" ${d.buka}>🖨 Buka / cetak ulang</button>${bisaTulis ? ` <button class="tombol kecil-btn bahaya" ${d.hapus}>Hapus</button>` : ""}</td></tr>`).join("") ||
            '<tr><td colspan="6" class="kosong">Belum ada SK atau BAST kolektif yang disimpan. Simpan dari tab SK Pemegang atau BAST (kolektif).</td></tr>'}
          </tbody></table></div></div>
        <div class="kartu"><h2>🤝 Riwayat serah terima per barang</h2><div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Pemegang</th><th>Barang</th><th>No. / Tgl BAST</th><th>Kelengkapan</th><th>Status</th><th>Pengembalian</th><th>Keterangan</th><th class="aksi"></th></tr></thead><tbody>
          ${rows.map((r, i) => { const b = brg(r); return `<tr><td>${i + 1}</td><td>${esc(r.nama)}${r.nip ? `<br><span class="kecil">NIP ${esc(r.nip)}</span>` : ""}</td>
            <td>${kendaraanR(r) ? "🚗" : "💻"} ${esc(b.nama || "")}<br><span class="kecil">${esc([b.merk, identitas(b), b.kode, b.register && "Reg. " + b.register].filter(Boolean).join(" · "))}</span></td>
            <td>${esc(r.noBast || "-")}<br><span class="kecil">${esc(tglPanjang(r.tglBast))}${r.noSkSumber ? "<br>SK " + esc(r.noSkSumber) : ""}</span></td><td>${esc(r.kelengkapan || "")}</td>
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
        { id: "pegawai", label: "Pegawai (dari Daftar Pegawai)", tipe: "pilih", nilai: "", pilihan: [{ nilai: "", label: pegawai.length ? "— pilih pegawai, atau isi manual di bawah —" : "(Daftar Pegawai masih kosong — isi manual di bawah)" }]
            .concat(pegawai.map((p) => ({ nilai: p.id, label: p.nama + (p.nip ? " — " + p.nip : "") + (p.jabatan ? " — " + p.jabatan : "") }))) },
        { id: "namaManual", label: "Nama (bila tidak ada di daftar)", nilai: b.pemakai && !pegawai.some((p) => p.nama === b.pemakai) ? b.pemakai : "" },
        { id: "nipManual", label: "NIP (bila tidak ada di daftar)" },
        { id: "jabatanManual", label: "Jabatan (bila tidak ada di daftar / berbeda)" },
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
      const h = await App.formDialog("Tetapkan pemegang: " + (b.nama || "barang"), isian, "Tetapkan");
      if (!h) return;
      const pg = pegawai.find((p) => p.id === h.pegawai);
      const nama = pg ? pg.nama : h.namaManual;
      if (!nama) return App.toast("Pilih pegawai atau isi nama pemegang.", 5000);
      const kini = new Date().toISOString();
      const d = {
        id: idBaru("serah"),
        tipe: "serah", status: "Aktif", jenis: kend ? "Kendaraan" : "Laptop",
        barangId: b.id, barang: salinBarang(b),
        pegawaiId: pg ? pg.id : "", nama, nip: pg ? pg.nip || "" : h.nipManual, jabatan: h.jabatanManual || (pg ? pg.jabatan || "" : ""),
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
          { id: "pegawaiId", label: "Pemegang (dari Daftar Pegawai)", tipe: "pilih", nilai: pgNow ? pgNow.id : "",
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
      const dlg = document.body.lastElementChild;
      const sPg = dlg && dlg.querySelector("#fd_pegawaiId");
      if (sPg) sPg.addEventListener("change", () => {
        const p = pegawai.find((x) => x.id === sPg.value);
        if (!p) return;
        [["nama", p.nama], ["nip", p.nip], ["jabatan", p.jabatan]].forEach(([k, v]) => { const e = dlg.querySelector("#fd_" + k); if (e) e.value = v || ""; });
      });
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
      if (!ids.has(r.barangId)) {
        const calon = barang.filter((b) => App.adalahKendaraan(b) === kend && !aktifUntuk(b.id));
        isian.unshift({ id: "barangId", label: "Hubungkan ke barang di KIB B", tipe: "pilih", nilai: "",
          pilihan: [{ nilai: "", label: "— belum dihubungkan (" + [brg(r).merk, identitas(brg(r))].filter(Boolean).join(" · ") + ") —" }]
            .concat(calon.map((b) => ({ nilai: b.id, label: [b.nama, b.merk, identitas(b), b.tahun, b.register && "Reg. " + b.register].filter(Boolean).join(" · ") }))) });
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
      if (h.barangId === "") d.barangId = r.barangId;
      if (h.barangId) { const b = petaBarang()[h.barangId]; d.barang = Object.assign({}, r.barang || {}, salinBarang(b)); }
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
        if (r.status === "Aktif" && (h.nama !== r.nama || h.barangId)) await sinkronPemakai(petaBarang()[d.barangId], d.nama);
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
    async function simpanSk(nilai, opsi) {
      opsi = opsi || {};
      const lama = skTerpilih();
      const id = lama ? lama.id : idBaru("sk");
      const segar = opsi.segarkan || !lama || !Array.isArray(lama.daftar);
      const d = Object.assign({}, lama || {}, nilai, {
        id, tipe: "sk", tahun: String(nilai.tglSk || "").slice(0, 4) || String(K.tahun),
        judul: "SK Pemegang Barang" + (nilai.noSk ? " No. " + nilai.noSk : "") + " (" + (nilai.cakupan || "Semua") + ")",
      });
      if (segar) d.daftar = salinanArsip(daftarAktifSk(nilai.cakupan || "Semua"));
      try {
        await App.db.simpanBanyak(KOL, [d], { aksi: lama ? "Ubah SK pemegang" : "Simpan SK pemegang", ket: d.judul });
        st.skId = id; st.skForm = null; st.skSegar = false; simpanLokal("sk", id);
        App.toast(lama ? "SK tersimpan." : "SK baru tersimpan — ada di tab Riwayat SK & BAST.", 5000);
        await muat(); gambar();
      } catch (e) { pesanGagal(e); }
    }
    async function hapusSk(id) {
      const s = daftarSk.find((x) => x.id === id);
      if (!s || !confirm("Hapus SK " + (s.noSk ? "No. " + s.noSk : "(tanpa nomor)") + " tanggal " + tglPanjang(s.tglSk) + "?\n\nData pemegang tidak ikut terhapus.")) return;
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
          kode: col(/^kode/), nip: col(/^nip/), merkSk: col(/merk.*\(\s*sk\s*\)/),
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
            kode: v("kode"), nip: v("nip").replace(/[^\d]/g, ""),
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
      const miripMerk = (x, k) => { const a = kataMerk(x.merk), b = kataMerk((k.merk || "") + " " + (k.nama || "")); return a.some((w) => b.includes(w)); };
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
      // putaran 2 (barang sejenis tanpa nomor seri di KIB)
      [[(x, k) => Number(k.harga) === x.harga && miripMerk(x, k), false, " + merk"], [(x, k) => Number(k.harga) === x.harga, false, ""], [(x, k) => Number(k.harga) === x.harga && miripMerk(x, k), true, " + merk"]].forEach(([syarat, semuaAlat, label]) => {
        semua.filter((x) => !x.barangId).forEach((x) => {
          const b = pool(x, semuaAlat).find((k) => String(k.tahun) === String(x.tahun) && syarat(x, k));
          if (b) pasang(x, b, "≈ sejenis: tahun + harga" + label);
        });
      });
      semua.filter((x) => !x.barangId).forEach((x) => {
        const c = pool(x).filter((k) => String(k.tahun) === String(x.tahun) && miripMerk(x, k));
        if (c.length === 1) pasang(x, c[0], "≈ sejenis: tahun + merk (harga beda)");
      });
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
      const s0 = st.statusPegang, c0 = st.cari, a0 = st.semuaAlat;
      st.statusPegang = "semua"; st.cari = ""; st.semuaAlat = false;
      const isi = daftarTab(tab);
      st.statusPegang = s0; st.cari = c0; st.semuaAlat = a0;
      const cak = kend ? "Kendaraan" : "Laptop";
      const skAkhir = daftarSk.find((x) => x.cakupan === cak) || daftarSk.find((x) => x.cakupan === "Semua") || {};
      const tglId = (iso) => (iso ? iso.slice(8, 10) + "-" + iso.slice(5, 7) + "-" + iso.slice(0, 4) : "");
      const kepala = kend
        ? ["NO", "KODE BARANG", "NOREG", "TAHUN", "JENIS / NAMA BARANG", "MERK / TYPE (KIB B)", "MERK / TYPE (SK)", "NO. POLISI", "NO. RANGKA", "NO. MESIN", "NO. BPKB", "HARGA PEROLEHAN (Rp)", "KONDISI", "NAMA PEMEGANG", "NIP", "JABATAN", "KETERANGAN"]
        : ["NO", "KODE BARANG", "NOREG", "TAHUN", "JENIS / NAMA BARANG", "MERK / TYPE (KIB B)", "MERK / TYPE (SK)", "NO. SERI PABRIK", "HARGA PEROLEHAN (Rp)", "KONDISI", "NAMA PEMEGANG", "NIP", "JABATAN", "KETERANGAN"];
      const baris = isi.map((b, i) => {
        const p = aktifUntuk(b.id) || {};
        const awal = [i + 1, b._yatim ? "" : b.kode || "", b._yatim ? "" : b.register || "", String(b.tahun || ""), b.nama || "", b._yatim ? "" : b.merk || "", p.merkSk || (b._yatim ? b.merk || "" : "")];
        const nomor = kend ? [App.nopolBersih(b.noPolisi || ""), b.noRangka || "", b.noMesin || "", b.noBpkb || ""] : [b.noPabrik || ""];
        return awal.concat(nomor, [Number(b.harga) || 0, b.kondisi || "", p.nama || "", p.nip || "", p.jabatan || "", p.ket || ""]);
      });
      const nTanpa = isi.filter((b) => b._yatim).length;
      const lembar = [
        ["FORMAT ISIAN PEMEGANG " + (kend ? "KENDARAAN DINAS" : "LAPTOP / NOTEBOOK DAN PERSONAL COMPUTER (PC)") + " — " + OPD],
        ["NOMOR : " + (skAkhir.noSk || "")],
        ["TANGGAL SK : " + tglId(skAkhir.tglSk)],
        [],
        kepala,
      ].concat(baris);
      const petunjuk = [
        ["PETUNJUK MENGISI FORMAT PEMEGANG " + cak.toUpperCase()],
        [],
        ["1. Isi / perbaiki kolom: " + (kend ? "NO. POLISI, NO. RANGKA, NO. MESIN, NO. BPKB" : "NO. SERI PABRIK") + ", NAMA PEMEGANG, NIP, JABATAN, KETERANGAN."],
        ["   JENIS / NAMA BARANG dan MERK / TYPE (KIB B) mengikuti KIB B (hanya untuk dilihat). Bila salah, perbaiki di menu KIB B / aplikasi BMD."],
        ["   MERK / TYPE (SK) = merk/type seperti tertulis di SK (boleh diisi / diperbaiki). Di aplikasi ditandai “SK”; yang dicetak dipilih lewat “🏷️ Merk / Type dicetak”."],
        ["2. JANGAN mengubah kolom KODE BARANG, NOREG, dan TAHUN — dipakai untuk mencocokkan barang dengan KIB B secara pasti."],
        ["   NIP diketik lengkap 18 angka. Bila Excel mengubahnya menjadi 1,98E+17, ketik ulang dengan tanda petik di depan, mis. '198501012010011001."],
        ["   NAMA, NIP, dan JABATAN pemegang yang terdaftar di Daftar Pegawai aplikasi otomatis mengikuti Daftar Pegawai (cukup NIP atau nama yang benar)."],
        ["3. Barang yang tidak dipegang siapa pun: kosongkan NAMA PEMEGANG (baris itu dilewati)."],
        ["4. Pindah pemegang: cukup ganti NAMA PEMEGANG, NIP, dan JABATAN pada baris barangnya."],
        ["5. Baris dengan KODE BARANG & NOREG kosong = barang dari SK lama yang TIDAK ditemukan di KIB B" + (nTanpa ? " (ada " + nTanpa + " baris)" : "") + "."],
        ["   Cari barangnya di KIB B (menu KIB B, saring kategori Komputer), lalu isi KODE BARANG, NOREG, dan TAHUN-nya. Bila memang belum tercatat di BMD, laporkan ke pengurus barang/BPKAD."],
        ["6. Isi NOMOR dan TANGGAL SK di baris atas lembar " + cak + " (tanggal: hari-bulan-tahun, mis. 01-06-2026)."],
        ["7. Jangan menambah/menghapus kolom dan jangan mengubah judul kolom. Baris boleh ditambah di bawah (isi NO dengan angka)."],
        ["8. Simpan file, lalu di aplikasi: Pemegang Barang → tab " + cak + " → ⤒ Impor lampiran SK (Excel) → pilih file ini."],
        ["   Centang “🔄 Ganti hasil impor sebelumnya” agar daftar lama hasil impor SK diganti seluruhnya oleh file ini."],
      ];
      await App.keExcel("Format Pemegang " + cak + " " + K.namaAplikasi + ".xlsx", [
        { nama: cak, baris: lembar, lebar: kend ? [5, 20, 10, 7, 24, 30, 30, 13, 22, 18, 14, 16, 12, 30, 21, 30, 25] : [5, 20, 10, 7, 18, 32, 32, 28, 16, 12, 30, 21, 30, 25] },
        { nama: "Petunjuk", baris: petunjuk, lebar: [130] },
      ]);
      App.toast("Format Excel diunduh (" + isi.length + " baris). Perbaiki di Excel, simpan, lalu unggah lewat ⤒ Impor lampiran SK (Excel).", 9000);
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
              merkSk: x.merkSk || ada.merkSk || "",
            });
            const kunciB = (r) => JSON.stringify([r.barang, r.jabatan, r.nip, r.ket, r.merkSk || ""]);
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
            pangkat: pg ? pg.pangkat || "" : "", golongan: pg ? pg.golongan || "" : "", bidang: pg ? pg.bidang || "" : "",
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
            id: skId, tipe: "sk", noSk: p.noSk, tglSk: p.tglSk, cakupan: cak, tahun: String(p.tglSk || "").slice(0, 4) || String(K.tahun),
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
        " @page lanskap { size: 330mm 215mm; margin: 12mm 12mm 12mm 15mm; } .lembar-cetak.lanskap { page: lanskap; }";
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
        .tabel-surat td.ttd-lampiran { vertical-align: bottom; height: 34px; white-space: nowrap; min-width: 80px; }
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
        @media print { .tanda-sk::before, .mk-lain::after, .tanda-pg::after { display: none !important; content: none; } }
        .ket-opsional.mati { opacity: .5; } .label-mati { display: none; color: var(--bahaya); font-style: italic; } .mati .label-mati { display: inline; }
        .grid-sk { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 8px 14px; }
        .isian-sk { display: flex; flex-direction: column; gap: 3px; font-size: 12px; margin-bottom: 8px; }
        .isian-sk textarea, .isian-sk input, .isian-sk select { width: 100%; font: inherit; font-size: 13px; }
        .ringkas-pegang .kartu-saring { text-align: left; }
        dialog.dialog-lebar { width: min(1000px, calc(100vw - 24px)); }
        @media print {
          .surat { max-width: none; font-size: 10.5pt; line-height: 1.27; }
          .surat p, .surat ol li { font-size: 10.5pt; margin: 3px 0; }
          .surat ol { margin: 2px 0 4px 18px; }
          .kop-surat { margin-bottom: 10px; }
          .surat table.tanpa-garis { font-size: inherit !important; }
          .tabel-surat { margin: 4px 0 6px; }
          .tabel-surat th, .tabel-surat td { border: 1px solid #000 !important; font-size: 9pt; padding: 2px 4px; }
          .lamp-kendaraan th, .lamp-kendaraan td { font-size: 7.5pt; padding: 1px 2px; }
          .tabel-surat tr.no-kolom th { font-size: 7pt; }
          .tabel-surat td { overflow-wrap: break-word; }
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
      else if (ds.ubahData) ubahData(ds.ubahData);
      else if (ds.hapusRekam) hapusRekam(ds.hapusRekam);
      else if (ds.statusPegang) { st.statusPegang = ds.statusPegang; simpanLokal("status", st.statusPegang); gambar(); }
      else if (t.hasAttribute("data-impor-sk")) w.querySelector(".file-sk").click();
      else if (t.hasAttribute("data-format-sk")) unduhFormat(st.tab === "kendaraan" ? "kendaraan" : "laptop").catch((x) => App.toast("Gagal membuat Excel: " + x.message, 6000));
      else if (t.hasAttribute("data-cetak")) window.print();
      else if (t.hasAttribute("data-word")) App.keWord(namaDokumen(), [...w.querySelectorAll(".lembar-cetak")]);
      else if (t.hasAttribute("data-pdf")) App.unduh("pdf", w, (st.tab === "kendaraan" ? "Daftar Kendaraan Dinas" : "Daftar Laptop dan Pemegang") + " TA " + K.tahun);
      else if (t.hasAttribute("data-excel")) App.unduh("excel", w, (st.tab === "kendaraan" ? "Daftar Kendaraan Dinas" : "Daftar Laptop dan Pemegang") + " TA " + K.tahun);
      else if (ds.simpanKet) simpanCatatan(ds.simpanKet, w.querySelector(".isi-ket").value);
      else if (ds.ketAwal) { w.querySelector(".isi-ket").value = CATATAN_AWAL[ds.ketAwal] || ""; App.pasTinggi(w); }
      else if (t.hasAttribute("data-simpan-sk")) simpanSk(bacaFormSk());
      else if (t.hasAttribute("data-segarkan-lamp")) { if (confirm("Ganti isi lampiran SK ini dengan daftar pemegang yang aktif sekarang?")) simpanSk(bacaFormSk(), { segarkan: true }); }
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
      const aktif = document.activeElement, cls = aktif && aktif.className, pos = aktif && aktif.selectionStart;
      gambar();
      const baru = cls ? w.querySelector("." + String(cls).split(" ")[0]) : null;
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
      else if (t.classList.contains("file-sk")) { const f = [...t.files]; t.value = ""; if (f.length) imporSk(f); }
      else if (t.classList.contains("cetak-ket")) { simpanLokal("cetakket_" + t.dataset.tab, t.checked); gambar(); }
      else if (t.classList.contains("merk-cetak")) { simpanLokal("merkCetak", t.value); gambar(); }
      else if (t.classList.contains("jenis-dok")) { st.jenisDok = t.value; st.pilihDok = new Set(); gambar(); }
      else if (t.classList.contains("jenis-barang")) { st.jenisBarang = t.value; simpanLokal("jenisbarang", t.value); st.pilihDok = new Set(); gambar(); }
      else if (t.classList.contains("r-jenis")) { st.rJenis = t.value; gambar(); }
      else if (t.classList.contains("r-status")) { st.rStatus = t.value; gambar(); }
      else if (t.classList.contains("tgl-kolektif")) { st.tglKolektif = t.value; gambar(); }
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
