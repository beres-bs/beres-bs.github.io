/* Modul: SPJ GU (menu SPJ) — belanja lewat Bendahara Pengeluaran (UP/GU), per sub-kegiatan.
   Satu berkas = satu bukti pembayaran. Jenis:
     toko     : belanja barang / jasa tunai (BBM, mamin rapat kecil, fotokopi, ATK, dll.)
     materai  : belanja meterai (Kantor Pos / e-Meterai) → Kwitansi, Nota, BA Penerimaan, Daftar Penggunaan Meterai (dibeli / dipakai / sisa)
                → Kwitansi, Nota / Rincian Pembelian, BA Penerimaan Barang
     honor    : honorarium (narasumber, moderator, panitia, dll.) → Daftar Penerimaan Honorarium, Kwitansi per orang
     perjadin : perjalanan dinas biasa (luar daerah); perjadin_dk : perjalanan dinas dalam kota (+ Daftar Penerimaan) → SPT, SPPD (lembar I & II), Rincian Biaya, Daftar Pengeluaran Riil, Kwitansi per peserta,
                Laporan Perjalanan Dinas
   Menu Perjalanan Dinas (modul/spj-perjadin.js) memakai layar yang sama: jenis perjadin & perjadin_dk hanya tampil di sana.
   Menu Telaah Panjar & NPD (modul/spj-panjar.js) dan Telaah GU (modul/spj-telaah-gu.js) juga dari sini: hanya layar pengajuan (AJU), berkasnya dari kedua menu di atas.
   Data: koleksi "spjgu". Berkas berstatus "Sudah dibayar" + tanggal dibayar masuk otomatis ke Laporan SPJ Bulanan (kolom UP/GU/TU).
   Format umum (Permendagri 77/2020 & kebiasaan SPJ daerah) — bisa disesuaikan dengan contoh bendahara. */
App.daftarModul({
  id: "spj-gu",
  judul: "SPJ GU",
  ikon: "🧾",
  koleksi: ["spjgu"],
  async tampil(el, menu) {
    const MENU_AJU = { panjar: "spj-panjar", gu: "spj-telaah-gu" }, AJU = Object.keys(MENU_AJU).find((m) => MENU_AJU[m] === menu) || "";
    const PJ = menu === "spj-perjadin", IDM = AJU ? menu : PJ ? "spj-perjadin" : "spj-gu", NAMA = AJU ? { panjar: "Telaah Panjar & NPD", gu: "Telaah GU" }[AJU] : PJ ? "Perjalanan Dinas" : "SPJ GU", KUNCI = AJU ? "spjaju_buka" : PJ ? "spjpd_buka" : "spjgu_buka";
    await App.muatDpa();   // nomor & tanggal DPA untuk NPD
    await App.muatSkrip("inti/sp2d.js"); await App.muatSkrip("inti/spj-dana.js");   // NPD, Telaah GU, Telaah Panjar, Nota Pesanan, BAST
    const K = App.K, kop = K.kop || {}, e = App.esc, KOL = "spjgu", T = K.tahun;
    const KAB = kop.kabupaten || "", KOTA = kop.kota || "";
    let OPD = kop.opd || "", SING = kop.singkat;   // nama dinas menurut tanggal berkas → pakaiIdentitas(p)
    const TITIK = "..................";
    const bisaTulis = App.bolehTulis(IDM);
    const hariIni = App.tglAcuan ? App.tglAcuan() : App.isoLokal();
    const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const tglPanjang = (iso) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "");
    const tglAtauTitik = (iso) => (iso ? tglPanjang(iso) : "...................... " + T);
    const eb = (s) => e(s).replace(/\n/g, "<br>");
    const SAT = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
    const tb = (n) => { n = Math.floor(Math.abs(n)); return n < 12 ? SAT[n] : n < 20 ? tb(n - 10) + " belas" : n < 100 ? tb(Math.floor(n / 10)) + " puluh " + tb(n % 10) : n < 200 ? "seratus " + tb(n - 100)
      : n < 1000 ? tb(Math.floor(n / 100)) + " ratus " + tb(n % 100) : n < 2000 ? "seribu " + tb(n - 1000) : n < 1e6 ? tb(Math.floor(n / 1000)) + " ribu " + tb(n % 1000)
      : n < 1e9 ? tb(Math.floor(n / 1e6)) + " juta " + tb(n % 1e6) : n < 1e12 ? tb(Math.floor(n / 1e9)) + " miliar " + tb(n % 1e9) : tb(Math.floor(n / 1e12)) + " triliun " + tb(n % 1e12); };
    const kap = (s) => String(s).replace(/\s+/g, " ").trim().replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
    const rupiahHuruf = (n) => (Number(n) ? kap(tb(n)) : "Nol") + " Rupiah";
    const rp = (v) => App.rp(Math.round(Number(v) || 0));
    const rpStrip = (v) => (Math.round(Number(v) || 0) ? rp(v) + ",-" : "-");
    const angkaDari = (s) => { const a = String(s == null ? "" : s).replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, ""); const n = Number(a); return isFinite(n) ? n : 0; };
    const angkaV = (v) => (Number(v) ? String(v).replace(".", ",") : "");
    const rpV = (v) => (Number(v) ? App.rp(Math.round(Number(v))) : "");
    const PANGKAT = { "IV/e": "Pembina Utama", "IV/d": "Pembina Utama Madya", "IV/c": "Pembina Utama Muda", "IV/b": "Pembina Tingkat I", "IV/a": "Pembina",
      "III/d": "Penata Tingkat I", "III/c": "Penata", "III/b": "Penata Muda Tingkat I", "III/a": "Penata Muda",
      "II/d": "Pengatur Tingkat I", "II/c": "Pengatur", "II/b": "Pengatur Muda Tingkat I", "II/a": "Pengatur Muda",
      "I/d": "Juru Tingkat I", "I/c": "Juru", "I/b": "Juru Muda Tingkat I", "I/a": "Juru Muda" };
    const pangkatGol = (o) => [o.pangkat || PANGKAT[o.gol] || "", o.gol || ""].filter(Boolean).join(" / ");

    // ---------- data ----------
    let kegiatan = [], pejabat = [], pegawai = [], gu = [], guSemua = [], lsSemua = [], gagalMuat = [], kasSemua = [], realisasi = [], kegSemua = [], ajuSemua = [];
    async function muat() {
      gagalMuat = [];
      const aman = async (k) => { try { return await App.db.semua(k); } catch (x) { console.warn(k, x); gagalMuat.push(k); return []; } };
      [kegiatan, pejabat, pegawai, gu, lsSemua, kasSemua, realisasi] = await Promise.all(["kegiatan", "penandatangan", "pegawai", KOL, "spjls", "spjkas", "realisasi"].map(aman));
      gagalMuat = gagalMuat.filter((k) => !["spjls", "spjkas", "realisasi"].includes(k));   // hanya pelengkap (NPD: pencairan sebelumnya)
      kasSemua = kasSemua.filter((x) => x.tahun == T); kegSemua = kegiatan;
      kegiatan = kegiatan.filter((k) => (k.tahun == null || k.tahun == T) && App.kegBoleh(k))
        .sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }));
      const bolehKeg = new Set(kegiatan.map((k) => k.id));
      ajuSemua = gu.filter((p) => p.tahun == T && p.kegiatan && p.tipe === "pengajuan");   // Pengajuan Dana (inti/spj-dana.js)
      guSemua = gu.filter((p) => p.tahun == T && p.kegiatan && p.tipe !== "pengajuan");          // semua bidang: untuk nomor kwitansi berikutnya
      lsSemua = lsSemua.filter((p) => p.tahun == T && p.kegiatan);
      gu = guSemua.filter((p) => bolehKeg.has(p.kegiatan) && (AJU || isPj(p) === PJ));
    }
    const isPj = (p) => p.jenis === "perjadin" || p.jenis === "perjadin_dk";
    await muat();
    const cariKeg = (id) => kegiatan.find((k) => k.id === id) || {};
    const cariGu = (id) => gu.find((p) => p.id === id) || null;
    const pejabatPada = (peran, tgl) => App.versiPada(pejabat, tgl || hariIni).filter((x) => x.aktif !== "Tidak aktif" && peran.includes(x.peran))[0] || null;
    const pegawaiAktif = (tgl) => App.versiPada(pegawai, tgl || hariIni).filter((x) => x.aktif !== "Pindah / pensiun" && App.kegBoleh ? true : true)
      .sort((a, b) => String(a.nama || "").localeCompare(String(b.nama || ""), "id"));

    // ---------- jenis & rekening ----------
    const JENIS = {
      toko: { label: "Belanja barang / jasa (toko)", ikon: "🛒", ket: "BBM, mamin rapat, fotokopi, ATK, jasa, dll." },
      materai: { label: "Belanja Meterai", ikon: "📮", ket: "Meterai tempel / e-Meterai: nota pesanan, BA serah terima, kwitansi" },
      honor: { label: "Honorarium", ikon: "🎤", ket: "Narasumber, moderator, panitia, tim, dll." },
      perjadin: { label: "Perjalanan Dinas Biasa", ikon: "🚗", ket: "Ke luar daerah: SPT, SPPD, rincian biaya, pengeluaran riil, laporan" },
      perjadin_dk: { label: "Perjalanan Dinas Dalam Kota", ikon: "🚙", ket: "Di dalam kabupaten: SPT, SPPD, daftar penerimaan, kwitansi, laporan" },
    };
    const DANA = [["panjar", "Telaah Panjar (bila minta uang muka)"], ["telaah", "Telaah GU (lembar mendatar, di akhir)"], ["npd", "Nota Pencairan Dana (NPD)"]];
    const PESAN = [["pesanan", "Nota Pesanan"], ["jawab", "Nota Jawaban Pesanan"], ["nota", "Nota / Rincian Pembelian"], ["bast1", "BA Serah Terima: toko → Pengurus Barang"], ["bast2", "BA Serah Terima: Pengurus Barang → PPTK"]];
    const MENDATAR = ["telaah", "daftar"];   // dicetak paling akhir: lembar tegak yang mengikuti halaman pertama mendatar terpotong di Chrome
    const DOK = {
      toko: DANA.concat([["kwitansi", "Kwitansi"]], PESAN, [["bapb", "BA Penerimaan Barang (bila tidak memakai BA Serah Terima)"]]),
      materai: DANA.concat([["kwitansi", "Kwitansi"]], PESAN, [["bapb", "BA Penerimaan Barang (bila tidak memakai BA Serah Terima)"]]),
      honor: DANA.concat([["kwitansi", "Kwitansi per orang"], ["daftar", "Daftar Penerimaan Honorarium (lembar mendatar, di akhir)"]]),
      perjadin_dk: [["spt", "Surat Perintah Tugas (SPT)"], ["sppd", "Surat Perintah Perjalanan Dinas (SPPD) lembar I"], ["sppd2", "SPPD lembar II (belakang)"]].concat([["daftar", "Daftar Penerimaan Biaya Perjalanan Dinas Dalam Kota"],
        ["kwitansi", "Kwitansi per peserta"], ["laporan", "Laporan Perjalanan Dinas"]]),
      perjadin: [["spt", "Surat Perintah Tugas (SPT)"], ["sppd", "Surat Perintah Perjalanan Dinas (SPPD) lembar I"], ["sppd2", "SPPD lembar II (belakang)"]].concat([["rincian", "Rincian Biaya Perjalanan Dinas (gabungan)"],
        ["riil", "Daftar Pengeluaran Riil"], ["inap30", "Surat Keterangan Hotel 30%"], ["kwitansi", "Kwitansi per peserta"], ["laporan", "Laporan Perjalanan Dinas"]]),
    };
    let dokPilih = {};
    try { dokPilih = JSON.parse(localStorage.getItem("beres_spjgu_dok") || "{}"); } catch (x) {}
    // bawaan tercentang, kecuali BA Penerimaan (sudah ada BA Serah Terima) dan Telaah Panjar selain perjalanan dinas (hanya bila minta uang muka)
    const dokAktif = (j, k) => { const v = dokPilih[j + ":" + k]; return v == null ? k !== "bapb" && (k !== "panjar" || /^perjadin/.test(j)) : v; };
    const rekDpa = (k, tgl) => { const RB = App.rincianBerlaku(k.rincianDpa, tgl || hariIni); return ((RB && RB.data.rekening) || []).filter((x) => x.kode); };
    const rekCocok = (jenis, daftar) => (jenis === "perjadin" ? daftar.find((r) => /perjalanan dinas biasa/i.test(r.nama || "")) || daftar.find((r) => /perjalanan dinas/i.test(r.nama || "") && !/dalam kota/i.test(r.nama || ""))
      : jenis === "perjadin_dk" ? daftar.find((r) => /perjalanan dinas dalam kota/i.test(r.nama || "")) || daftar.find((r) => /dalam kota/i.test(r.nama || "")) : jenis === "honor" ? daftar.find((r) => /honor/i.test(r.nama || ""))
      : jenis === "materai" ? daftar.find((r) => /m[ae]terai/i.test(r.nama || "")) || daftar.find((r) => /benda pos/i.test(r.nama || "")) : null) || null;
    // perjalanan dinas: rekening baku, tidak diketik — diambil dari DPA sub-kegiatan yang berlaku pada tanggal dibayar
    const REK_PD = { perjadin: ["5.1.02.04.001.00001", "Belanja Perjalanan Dinas Biasa"], perjadin_dk: ["5.1.02.04.001.00003", "Belanja Perjalanan Dinas Dalam Kota"] };
    const REK_MT = ["5.1.02.01.001.00027", "Belanja Alat/Bahan untuk Kegiatan Kantor-Benda Pos"];   // meterai
    function rekPd(jenis, k, tgl) {
      const daftar = rekDpa(k, tgl), [kode, nama] = REK_PD[jenis] || REK_MT, r = daftar.find((x) => x.kode === kode) || rekCocok(jenis, daftar);
      return { item: (r && r.item) || [], kode: r ? r.kode : kode, nama: (r && r.nama) || nama, pagu: r ? Number(r.jumlah) || 0 : 0, ada: !!r, adaDpa: daftar.length > 0 };
    }
    /* rincian belanja perjalanan dari DPA (tersimpan saat DPA diunggah) → pilihan uraian & tarif. cocok = jumlah rinciannya sama dengan pagu.
       Dalam kota: biaya transportasi per kecamatan; harga yang tidak terbaca diambil dari kecamatan yang sama di DPA sub-kegiatan lain. */
    const tempatPd = (x) => String(x.n || "").replace(/\s+(Biaya(\s+Transportasi)?|Belanja Uang.*|Uang (Representasi|Harian).*|BIAYA (PENGINAPAN|TIKET).*)$/i, "").trim();
    /* Perjalanan dinas biasa: tiap barang DPA digolongkan (uang harian, penginapan per eselon/golongan, taksi, tiket, representasi) + daerahnya.
       Potongan judul barang berikutnya kadang ikut di nama, jadi golongan dibaca dari satuan & jenisnya, bukan dari ekor nama. */
    const DAERAH = [["DKI Jakarta", /jakarta/i], ["DI Yogyakarta", /yogya|jogja/i], ["Jawa Barat", /jawa barat|bandung|bogor|bekasi|depok|cirebon|sukabumi|sumedang/i], ["Sumatera Selatan", /sumatera selatan|sumsel|palembang|lahat|pagar ?alam|lubuk ?linggau/i],
      ["Sumatera Utara", /sumatera utara|sumut|medan/i], ["Lampung", /lampung|krui|liwa/i], ["Kab. Kaur", /\bkaur\b|bintuhan/i], ["Kab. Seluma", /seluma|\btais\b/i],
      ["Bengkulu", /bengkulu|curup|rejang|kepahiang|lebong|muko|arga ?makmur/i]];
    const daerahDari = (t) => (DAERAH.find(([, re]) => re.test(String(t || ""))) || [""])[0];
    const KELAS = { I: "Bupati / Ketua DPRD / eselon I", II: "eselon II", III: "eselon III / golongan IV", IV: "eselon IV / golongan I, II, III" };
    function golongPd(x) {
      const n = String(x.n || ""), j = String(x.j || ""), s = String(x.s || ""), h = Number(x.h) || 0, asli = n.replace(/\s+(BIAYA|Biaya|Uang|UANG|Belanja)\b.*$/, "").trim() || n, dae = daerahDari(asli) || asli;
      const kelas = /taksi|harian|representasi|tiket/i.test(j) ? "" : /\bIV\s*\/\s*GOL/i.test(j) ? "IV" : /\bIII\s*\/\s*GOL/i.test(j) ? "III" : /ESELON\s+II\b/i.test(j) ? "II" : /ESELON\s+I\b/i.test(j) ? "I" : "";
      const hasil = (kat, uraian, satuan, lain) => Object.assign({ kat, uraian, satuan, h, vol: Number(x.v) || 0, daerah: dae, kelas }, lain);
      if (/representasi/i.test(j) || /^(luar|dalam) prop/i.test(asli)) { const luar = /^luar/i.test(asli); return hasil("rep", "Uang representasi eselon II — " + (luar ? "luar" : "dalam") + " provinsi", "OH", { daerah: luar ? "luar" : "dalam", kelas: "II" }); }
      if (/\S\s+-\s+\S/.test(asli)) { const bisnis = /bisnis/i.test(j), rute = asli.toLowerCase().replace(/(^|[\s-])([a-z])/g, (m, a, b) => a + b.toUpperCase()); return hasil("tiket", "Tiket pesawat " + (bisnis ? "bisnis" : "ekonomi") + " " + rute, "PP", { daerah: rute, kelas: bisnis ? "bisnis" : "" }); }
      if (kelas) return hasil("inap", "Penginapan " + KELAS[kelas] + " — " + dae, "OH");
      if (/transportasi darat/i.test(j)) return hasil("darat", "Transportasi darat — " + asli, "kali");
      if (/taksi/i.test(j) || /kali/i.test(s)) return hasil("taksi", "Biaya taksi — " + dae, "kali");
      if (/hari/i.test(s) || /harian|provinsi/i.test(j)) return hasil("harian", "Uang harian — " + dae, "OH");
      return hasil("lain", (j && j !== n ? j + " — " : "") + n, s.replace(/^\s*\/\s*|\s*\/\s*$/g, ""));
    }
    const samaPagu = (it, pagu) => it.length > 0 && Math.abs(it.reduce((s, x) => s + jmlBaris(x.v, x.h), 0) - pagu) <= 100;
    // versi DPA yang rincian perjalanannya terbaca utuh (= pagu): yang berlaku dulu, lalu versi lain sub-kegiatan yang sama
    function versiUtuhPd(k, tgl) {
      const RB = App.rincianBerlaku(k.rincianDpa, tgl || hariIni); if (!RB) return null;
      const semua = [RB.data].concat(App.versiPerubahan(k.rincianDpa).reverse(), (k.rincianDpa || {}).murni || []);
      for (const d of semua) { const q = (d.rekening || []).find((y) => y.kode === REK_PD.perjadin[0]); if (q && samaPagu(q.item || [], Number(q.jumlah) || 0)) return { item: q.item, pagu: Number(q.jumlah) || 0, lama: d !== RB.data, label: d === (k.rincianDpa || {}).murni ? "DPA Murni" : "DPA Perubahan" + (d.tanggal ? " " + d.tanggal : "") }; }
      return null;
    }
    const unikPd = (a) => a.filter((x, i) => x.h && a.findIndex((y) => y.uraian === x.uraian) === i);
    const tarifLain = {};   // tarif perjalanan dari semua sub-kegiatan (untuk daerah yang tidak ada di DPA sub-kegiatan ini)
    const tarifSemua = (tgl) => (tarifLain[tgl || ""] = tarifLain[tgl || ""] || unikPd(kegiatan.flatMap((y) => ((versiUtuhPd(y, tgl) || {}).item || []).map(golongPd)).filter((x) => x.kat !== "lain")));
    function rinciBiasa(k, tgl) {
      const r = rekPd("perjadin", k, tgl), U = r.ada ? versiUtuhPd(k, tgl) : null, baris = U ? U.item.map(golongPd) : [], sendiri = unikPd(baris);
      return { r, cocok: !!U, U, total: r.item.reduce((s, x) => s + jmlBaris(x.v, x.h), 0), baris, pilih: sendiri.concat(tarifSemua(tgl).filter((x) => !sendiri.some((y) => y.uraian === x.uraian)).map((x) => Object.assign({ lain: true }, x))) };
    }
    const kelasPeserta = (o) => { const j = String(o.jabatan || "").replace(/^(plt|plh|pj)\.?\s*/i, ""); return /^kepala (badan|bappeda|dinas)/i.test(j) ? "II" : /^(sekretaris|kepala bidang|kabid)/i.test(j) || /^IV\b/.test(o.gol || "") ? "III" : "IV"; };
    /* rincian awal seorang peserta sesuai DPA: tujuan → daerah, lama → volume, jabatan/golongan → kelas penginapan & representasi,
       alat angkut → tiket (Pesawat Udara) / taksi (angkutan umum). Kosong bila tujuan belum diisi / tarifnya tidak ada. */
    function biayaDpa(p, o) {
      const s = p.spt || {}, dae = daerahDari(s.tujuan), n = lamaHari(s) || 1; if (!dae) return [];
      const P = rinciBiasa(cariKeg(p.kegiatan), p.tanggal).pilih, dalam = /^(Bengkulu|Kab\.)/.test(dae), kls = kelasPeserta(o), hasil = [];
      const cari = (kat, f) => P.find((x) => x.kat === kat && f(x)), diDaerah = (kat, f) => cari(kat, (x) => x.daerah === dae && (!f || f(x))) || (dalam ? cari(kat, (x) => x.daerah === "Bengkulu" && (!f || f(x))) : null);
      const ambil = (x, kosong) => { if (x) hasil.push(biayaDari(x, n)); else if (kosong) hasil.push(biayaAwal(n)[kosong - 1]); };   // tarif tidak ada di DPA → baris kosong, diisi sendiri
      ambil(diDaerah("harian"), 1);
      if (n > 1) ambil(diDaerah("inap", (x) => x.kelas === kls), 2);
      if (kls === "II") ambil(cari("rep", (x) => x.daerah === (dalam ? "dalam" : "luar")));
      const angkut = String(s.angkut || "");
      if (/pesawat/i.test(angkut) && !dalam) { const sebelum = hasil.length, kota = { "DKI Jakarta": /jakarta - bengkulu/i, "Jawa Barat": /jakarta - bengkulu/i, "DI Yogyakarta": /yogya|jakarta - bengkulu/i, "Sumatera Utara": /medan|jakarta - bengkulu/i, "Sumatera Selatan": /palembang/i, Lampung: /lampung/i }[dae]; if (kota) P.filter((x) => x.kat === "tiket" && !x.kelas && kota.test(x.daerah)).forEach((x) => ambil(x));
        if (dae === "DKI Jakarta" && hasil.length === sebelum) hasil.push({ uraian: "Tiket pesawat ekonomi Bengkulu - Jakarta", vol: 1, satuan: "PP", tarif: 0, riil: false }); }   // harga tiket tidak ada di DPA → diisi sendiri
      if (/pesawat|umum|taksi|bus|travel|kereta|kapal/i.test(angkut)) ambil(diDaerah("taksi"));
      return hasil;
    }
    // alat angkut bawaan: angkutan umum; tujuan Jakarta ditambah pesawat (tiket PP ikut masuk rincian biaya). Pilihan yang sudah diubah sendiri tidak disentuh.
    const ANGKUT_BAWAAN = "Angkutan Umum", ANGKUT_JKT = "Angkutan Umum, Pesawat Udara";
    function angkutTujuan(s, tujuan) { const jkt = (t) => daerahDari(t) === "DKI Jakarta", dulu = jkt(s.tujuan), kini = jkt(tujuan); s.tujuan = tujuan; if (kini && s.angkut === ANGKUT_BAWAAN) s.angkut = ANGKUT_JKT; else if (dulu && !kini && s.angkut === ANGKUT_JKT) s.angkut = ANGKUT_BAWAAN; }
    const masihAwal = (o) => (o.biaya || []).every((b) => !Number(b.tarif) && /^(Uang harian|Biaya penginapan|Biaya transport)$/.test(b.uraian || ""));
    // ubah tujuan / tanggal / alat angkut → rincian yang belum diubah sendiri ikut menyesuaikan
    function ikutDpa(p, ubah) {
      if (p.jenis !== "perjadin") return ubah();
      const ps = (p.peserta || []).filter((o) => masihAwal(o) || JSON.stringify(o.biaya) === JSON.stringify(biayaDpa(p, o)));
      ubah();
      ps.forEach((o) => { const b = biayaDpa(p, o); o.biaya = b.length ? b : biayaAwal(lamaHari(p.spt || {})); });
    }
    function rinciPd(jenis, k, tgl) {
      if (jenis === "perjadin") return rinciBiasa(k, tgl);      const r = rekPd(jenis, k, tgl), dk = jenis === "perjadin_dk", total = r.item.reduce((s, x) => s + jmlBaris(x.v, x.h), 0), cocok = r.ada && Math.abs(total - r.pagu) <= 100;
      const hargaLain = (t) => { for (const y of kegiatan) { const z = rekPd(jenis, y, tgl).item.find((q) => Number(q.h) && tempatPd(q).toLowerCase() === t.toLowerCase()); if (z) return Number(z.h); } return 0; };
      const awalan = (j) => (/penginapan|tiket|taksi|harian|transport|representasi/i.test(j) ? "" : /ekonomi|bisnis/i.test(j) ? "Tiket pesawat " : /golongan|eselon|^[IV, ]+$/i.test(j) ? "Penginapan pejabat eselon " : /bengkulu|provinsi/i.test(j) ? (/^provinsi/i.test(j) ? "Uang harian luar " : "Uang harian luar provinsi ") : "");
      const rapi = (s) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t && t === t.toUpperCase() ? (t.charAt(0) + t.slice(1).toLowerCase()).replace(/\b(i|ii|iii|iv|dprd)\b/gi, (m) => m.toUpperCase()).replace(/\b(eselon|golongan|pejabat|anggota|bupati|ketua)\b/g, (m) => m.charAt(0).toUpperCase() + m.slice(1)) : t; };
      const baris = r.item.map((x) => { const t = tempatPd(x), kec = dk && /^Kecamatan/i.test(t), h = Number(x.h) || (kec ? hargaLain(t) : 0), j = String(x.j || "").trim();
        return { tempat: t, kec, uraian: kec ? "Biaya transportasi " + t : (awalan(j) + rapi(j)).replace(/kelas (ekonomi|bisnis)/i, (m) => m.toLowerCase()) + (t && t !== j ? " — " + (t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s.-])([a-z])/g, (m, a, b) => a + b.toUpperCase()) : t) : ""), vol: Number(x.v) || 0, satuan: String(x.s || "").replace(/\s*\/\s*/g, "/").replace(/^\/|\/$/g, ""), h }; });
      return { r, cocok, total, baris, pilih: baris.filter((x, i) => x.h && (cocok || x.kec) && baris.findIndex((y) => y.uraian === x.uraian && y.h === x.h) === i) };
    }
    // baris biaya dari pilihan DPA; volume & tarif tetap bisa diubah
    const biayaDari = (x, n) => ({ uraian: x.uraian, vol: x.kec ? 1 : /penginapan/i.test(x.uraian) ? Math.max(1, (n || 1) - 1) : /harian|representasi/i.test(x.uraian) ? n || 1 : 1, satuan: x.kec ? "orang" : /penginapan/i.test(x.uraian) ? "malam" : /harian|representasi/i.test(x.uraian) ? "OH" : /tiket/i.test(x.uraian) ? "PP" : "kali", tarif: x.h, riil: false });
    const biayaTujuan = (p) => { let sisa = " " + String((p.spt || {}).tujuan || "").toLowerCase().replace(/[^a-z ]+/g, " , ").replace(/\s+/g, " ") + " "; const hasil = [];
      rinciPd(p.jenis, cariKeg(p.kegiatan), p.tanggal).pilih.filter((x) => x.kec).sort((a, b) => b.tempat.length - a.tempat.length)
        .forEach((x) => { const nm = " " + x.tempat.toLowerCase().replace(/^kecamatan /, "") + " "; if (sisa.includes(nm)) { hasil.push(x); sisa = sisa.replace(nm, " , "); } });
      return hasil.map((x) => biayaDari(x, 1)); };
    // hasil & Laporan Perjalanan Dinas diisi setelah dibayar
    const hasilBuka = (p) => p.status === "Sudah dibayar" || !!String((p.spt || {}).hasil || "").trim();
    // alat angkutan: boleh lebih dari satu, disimpan sebagai teks "A, B"
    const ANGKUT = ["Kendaraan Dinas", "Kendaraan Dinas Roda 2", "Kendaraan Pribadi", "Angkutan Umum", "Travel", "Bus", "Mobil Sewa", "Taksi / Angkutan Online", "Kereta Api", "Pesawat Udara", "Kapal Laut / Feri"];
    const angkutBagi = (s) => { const a = String(s || "").split(",").map((x) => x.trim()).filter(Boolean); return { pilih: ANGKUT.filter((x) => a.includes(x)), lain: a.filter((x) => !ANGKUT.includes(x)).join(", ") }; };
    const angkutHtml = (s, mati) => { const a = angkutBagi(s); return `<div style="margin:4px 0 8px"><span style="font-size:12px">Alat angkutan (boleh pilih lebih dari satu)</span>
      <div class="pilih-dok" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">${ANGKUT.map((x) => `<label><input type="checkbox" class="angkut-cek" value="${e(x)}"${a.pilih.includes(x) ? " checked" : ""}${mati}> ${e(x)}</label>`).join("")}
      <label>Lainnya: <input class="angkut-lain" value="${e(a.lain)}" placeholder="tulis sendiri" style="width:150px"${mati}></label></div></div>`; };
    /* meterai: pagu DPA (Benda Pos), sudah dipakai berkas lain di sub-kegiatan ini, sisa dalam rupiah & lembar */
    function dpaMt(kid, tgl, kecuali, ini) {
      const r = rekPd("materai", cariKeg(kid), tgl), pakai = gu.filter((x) => x.kegiatan === kid && x.id !== kecuali && (x.jenis === "materai" || x.rekKode === r.kode)).reduce((s, x) => s + hitung(x).b, 0);
      const harga = Number((r.item.find((y) => /m[ae]terai/i.test(y.n || "") && Number(y.h)) || {}).h) || 10000, sisa = r.pagu - pakai - (ini || 0), lbr = (n) => `${n < 0 ? "-" : ""}${angkaV(Math.floor(Math.abs(n) / harga)) || "0"} lembar`;
      return Object.assign(r, { pakai, sisa, lbr });
    }
    const pakaiPd = (kid, kode, kecuali) => gu.filter((x) => x.kegiatan === kid && x.rekKode === kode && x.id !== kecuali).reduce((s, x) => s + hitung(x).b, 0);
    const tokoLike = (p) => p.jenis === "toko" || p.jenis === "materai";
    // meterai: jumlah lembar dibeli (semua baris), dipakai (daftar penggunaan), sisa
    // kartu stok meterai (satu OPD, semua sub-kegiatan): berkas meterai selain Draf, urut tanggal; sisa pembelian sebelumnya terbawa
    const mtUrut = (a, b) => String(a.tanggal || "").localeCompare(String(b.tanggal || "")) || String(a.id || "").localeCompare(String(b.id || ""));
    const mtBerkas = () => guSemua.filter((x) => x.jenis === "materai" && x.status !== "Draf").sort(mtUrut);
    const stokMt = (p) => { const st = stokMeterai(p), awal = mtBerkas().filter((x) => x.id !== p.id && mtUrut(x, p) < 0).reduce((s, x) => s + stokMeterai(x).sisa, 0);
      return { awal, beli: st.beli, ada: awal + st.beli, pakai: st.pakai, sisa: awal + st.sisa }; };
    const stokMeterai = (p) => { const beli = (p.items || []).reduce((s, x) => s + (Number(x.vol) || 0), 0), pakai = (p.pakai || []).reduce((s, x) => s + (Number(x.jml) || 0), 0); return { beli, pakai, sisa: beli - pakai }; };
    const jenisDariRek = (kode) => (/^5\.1\.02\.02/.test(kode) ? "Belanja Jasa" : /^5\.1\.02\.03/.test(kode) ? "Belanja Pemeliharaan" : /^5\.1\.02\.04/.test(kode) ? "Belanja Perjalanan Dinas" : /^5\.2/.test(kode) ? "Belanja Modal" : "Belanja Bahan Habis Pakai");
    const PRESET = [["PPN 11%", 11, "dpp"], ["PPh 22 1,5%", 1.5, "dpp"], ["PPh 23 2%", 2, "dpp"], ["PHR / PB1 10%", 10, "bruto"], ["PPh 21 5%", 5, "bruto"]];
    // PPh 21 honorarium PNS (final): gol IV 15%, III 5%, I-II 0%; selain PNS bawaan 5% (bisa diubah)
    const pphGol = (gol) => (/^IV\//.test(gol || "") ? 15 : /^III\//.test(gol || "") ? 5 : /^(I|II)\//.test(gol || "") ? 0 : 5);
    // tingkat biaya perjalanan dinas (bawaan, bisa diubah) menurut Perbup Bengkulu Selatan 5/2019 Pasal 9: dilihat dari jabatannya dulu, baru golongannya
    const TINGKAT = { A: "Bupati dan Wakil Bupati", B: "Pimpinan / Anggota DPRD dan Sekretaris Daerah", C: "Eselon II.b (Kepala Badan / Dinas)", D: "Eselon III (Sekretaris Badan, Kepala Bidang)", E: "Eselon IV (Kasubbag, Kasubbid, Kasi)", F: "Pelaksana golongan IV dan III", G: "Pelaksana golongan II dan I, PTT, dan Non PNS" };
    const tingkatBiaya = (o) => { const j = String(o.jabatan || "").replace(/^\s*(plt|plh|pj)\b\.?\s*/i, "").trim(), g = ((`${o.gol || ""} ${o.pangkat || ""}`).match(/\b(IV|III|II|I)[\/.][a-e]\b/i) || [""])[0].toUpperCase().replace(".", "/");
      return /^(wakil\s+)?bupati\b/i.test(j) ? "A" : /^sekretaris daerah|dprd/i.test(j) && !/sekretariat/i.test(j) ? "B" : /^(kepala (badan|dinas|bappeda)|asisten\b(?!.*(ahli|teknis))|staf ahli bupati)/i.test(j) ? "C"
        : /^(kepala bidang|kabid|kepala bagian|kabag|camat|sekretaris($| (badan|bappeda|dinas)))/i.test(j) ? "D" : /^(kasub|kepala sub|kasi\b|kepala seksi|lurah)/i.test(j) ? "E"
        : /^(IV|III)\//.test(g) ? "F" : /^(II|I)\//.test(g) || /\b(ptt|honorer|non ?pns)\b/i.test(j) ? "G" : ""; };

    // ---------- hitungan ----------
    const lamaHari = (s) => { if (!s.tglBerangkat || !s.tglKembali) return 0; const n = Math.round((new Date(s.tglKembali + "T00:00:00") - new Date(s.tglBerangkat + "T00:00:00")) / 864e5) + 1; return n > 0 ? n : 0; };
    const jmlBaris = (vol, tarif) => Math.round((Number(vol) || 0) * (Number(tarif) || 0));
    const totPeserta = (o) => (o.biaya || []).reduce((s, b) => s + jmlBaris(b.vol, b.tarif), 0);
    const hOrang = (o) => { const b = jmlBaris(o.vol, o.tarif), pph = Math.round(b * (Number(o.pph) || 0) / 100); return { b, pph, net: b - pph }; };
    function hitung(p) {
      if (p.jenis === "honor") { const h = (p.orang || []).map(hOrang), b = h.reduce((s, x) => s + x.b, 0), pph = h.reduce((s, x) => s + x.pph, 0); return { b, pj: pph ? [{ nama: "PPh 21", jml: pph }] : [], net: b - pph }; }
      if (isPj(p)) { const b = (p.peserta || []).reduce((s, o) => s + totPeserta(o), 0); return { b, pj: [], net: b }; }
      const b = (p.items || []).reduce((s, x) => s + jmlBaris(x.vol, x.harga), 0);
      const pj = (p.pajak || []).map((x) => ({ nama: x.nama, jml: Math.round((x.dasar === "dpp" ? b * 100 / 111 : b) * (Number(x.tarif) || 0) / 100) }));
      return { b, pj, net: b - pj.reduce((s, x) => s + x.jml, 0) };
    }
    function konteks(p) {
      const k = cariKeg(p.kegiatan), tgl = p.tanggal || hariIni;
      const pa = pejabatPada(["Pengguna Anggaran"], tgl) || pejabatPada(["Kuasa Pengguna Anggaran"], tgl) || {};
      const bend = pejabatPada(["Bendahara Pengeluaran"], tgl) || {};
      const pb = pejabatPada(["Pengurus Barang"], tgl) || {};
      const pptk = App.pptkDari(p.kegiatan, { penandatangan: App.versiPada(pejabat, tgl), kegiatan: [k] }) || {};
      return Object.assign({ k, pa, bend, pb, pptk }, hitung(p));
    }
    /* Nomor kwitansi berikutnya: nomor terbesar yang sudah diisi (SPJ GU + SPJ LS tahun ini), bagian angka urutnya +1 */
    function kwBerikut(p) {
      const ada = guSemua.concat(lsSemua).filter((x) => x.id !== p.id && String(x.noKwitansi || "").trim()).map((x) => String(x.noKwitansi).trim());
      if (!ada.length) return "";
      const bag = (s) => s.split("/"), urut = (s) => { const b = bag(s), c = b.map((y, i) => i).filter((i) => /^\d+$/.test(b[i].trim()) && !/^20\d\d$/.test(b[i].trim()));
        if (c.length > 1 && c[0] === 0 && ada.every((z) => bag(z)[0] === b[0])) c.shift(); return c.length ? c[c.length - 1] : -1; };
      let terbaik = null, nilai = -1;
      ada.forEach((s) => { const j = urut(s); if (j < 0) return; const v = parseInt(bag(s)[j], 10); if (v > nilai) { nilai = v; terbaik = s; } });
      if (!terbaik) return "";
      const b = bag(terbaik), j = urut(terbaik), lama = b[j].trim();
      b[j] = b[j].replace(lama, String(nilai + 1).padStart(lama.length, "0"));
      return b.join("/");
    }

    // ---------- simpan ----------
    const gagal = (x) => { console.error(x); App.toast("Gagal menyimpan: " + (x.message || x), 7000); };
    async function simpanP(p) {
      if (p.tipe === "pengajuan") { try { const r = await App.db.simpan(KOL, p), i = ajuSemua.findIndex((x) => x.id === r.id); if (i < 0) ajuSemua.push(r); else ajuSemua[i] = r; return r; } catch (x) { gagal(x); return null; } }
      const h = hitung(p); p.bruto = h.b; p.pajakJml = h.pj;   // dipakai menu Laporan SPJ Bulanan
      try { const r = await App.db.simpan(KOL, p), i = gu.findIndex((x) => x.id === r.id); if (i < 0) gu.push(r); else gu[i] = r; const j = guSemua.findIndex((x) => x.id === r.id); if (j < 0) guSemua.push(r); else guSemua[j] = r; return r; } catch (x) { gagal(x); return null; }
    }
    let jam = null, tunda = null;
    const tandaSimpan = (t) => { const s = el.querySelector(".tanda-simpan"); if (s) s.textContent = t; };
    function nantiSimpan(p) { tunda = p; tandaSimpan("Menyimpan…"); clearTimeout(jam); jam = setTimeout(simpanTunda, 1200); }
    async function simpanTunda() { clearTimeout(jam); const p = tunda; tunda = null; if (p) { const r = await simpanP(p); tandaSimpan(r ? "✓ Tersimpan" : "⚠ Belum tersimpan"); } }
    let sub = "", buka = "";
    try { sub = sessionStorage.getItem("spjgu_sub") || sessionStorage.getItem("spjls_sub") || ""; buka = sessionStorage.getItem(KUNCI) || ""; } catch (x) {}
    if (sub && !kegiatan.some((k) => k.id === sub)) sub = "";
    if (buka && !cariGu(buka)) buka = "";
    async function pindah(s, b) {
      await simpanTunda(); sub = s; buka = b; bukaAju = ""; ajuDraf = null; spdMode = "lengkap"; tabPd = "spt";
      try { sessionStorage.setItem("spjgu_sub", sub); sessionStorage.setItem(KUNCI, buka); } catch (x) {}
      gambar(); window.scrollTo(0, 0);
    }
    // dalam kota: biaya transportasi kecamatan tujuan menurut DPA; tujuan belum diisi → satu baris kosong
    const biayaAwalDk = () => [{ uraian: "Biaya transportasi", vol: 1, satuan: "orang", tarif: 0, riil: false }];
    const biayaAwalJ = (p, n, o) => { if (p.jenis !== "perjadin_dk") { const b = biayaDpa(p, o || {}); return b.length ? b : biayaAwal(n); } const t = biayaTujuan(p); return t.length ? t : biayaAwalDk(); };
    // pilihan "＋ Tambah biaya" per peserta: [uraian, satuan, volume(n hari)]; "" = baris kosong, diketik sendiri
    const BIAYA_LAIN = [["Uang representasi", "OH", (n) => n], ["Uang harian", "OH", (n) => n], ["Biaya penginapan", "malam", (n) => Math.max(1, n - 1)], ["Tiket pesawat", "PP"], ["Biaya taksi", "kali"], ["Transportasi darat", "PP"],
      ["Bahan bakar minyak (BBM)", "liter"], ["Biaya tol", "kali"], ["Biaya parkir", "kali"], ["Sewa kendaraan", "hari", (n) => n], ["Biaya bagasi", "kali"], ["Biaya kontribusi / pendaftaran", "orang"], ["", ""]];
    // uang representasi melekat pada jabatan → tidak ikut disalin ke peserta lain
    const salinBiaya = (by) => (by || []).filter((b) => !/representasi/i.test(b.uraian || "")).map((b) => Object.assign({}, b));
    const biayaAwal = (n) => [{ uraian: "Uang harian", vol: n || 1, satuan: "OH", tarif: 0, riil: false }, { uraian: "Biaya penginapan", vol: Math.max(0, (n || 1) - 1), satuan: "malam", tarif: 0, riil: false },
      { uraian: "Biaya transport", vol: 1, satuan: "PP", tarif: 0, riil: false }];
    async function baru(jenis) {
      if (!bisaTulis || !sub) return;
      if (PJ) { const c = rekPd(jenis, cariKeg(sub), hariIni); if (c.adaDpa && !c.ada) return App.toast("Rekening " + c.nama + " tidak ada di DPA sub-kegiatan ini.", 7000); }
      const k = cariKeg(sub), daftar = rekDpa(k), r = (PJ ? rekPd(jenis, k, hariIni) : rekCocok(jenis, daftar)) || {};
      const prev = gu.filter((x) => x.kegiatan === sub && x.jenis === jenis).sort((a, b) => String(a.tanggal || "").localeCompare(String(b.tanggal || ""))).slice(-1)[0];
      const p = { tahun: T, kegiatan: sub, jenis, status: "Draf", tanggal: hariIni, tglSurat: "", noBukti: "", rekKode: r.kode || (prev && prev.rekKode) || "", rekNama: r.nama || (prev && prev.rekNama) || "",
        uraian: r.nama || (prev && prev.uraian) || "" };
      if (jenis === "toko") Object.assign(p, { toko: {}, items: [{ nama: "", vol: 1, satuan: "", harga: 0 }], pajak: [] });
      if (jenis === "honor") Object.assign(p, { acara: "", tglAcara: hariIni, tempat: "", orang: [] });
      if (jenis === "perjadin" || jenis === "perjadin_dk") Object.assign(p, { spt: { no: "", tgl: "", format: (prev && prev.spt && prev.spt.format) || "", dasar: ((prev && prev.spt && prev.spt.dasar) || "Dokumen Pelaksana Anggaran Satuan Kerja Perangkat Daerah (DPA-SKPD) Badan Perencanaan Pembangunan Daerah Dan Penelitian Pengembangan Tahun Anggaran " + T + ";")
            .replace(/Badan Perencanaan Pembangunan Daerah Dan Penelitian Pengembangan/i, (m) => (App.identitas.pada().bawaan ? m : App.identitas.pada().opd)),
        maksud: "", tujuan: "", dari: KOTA, tglBerangkat: hariIni, tglKembali: hariIni, angkut: ANGKUT_BAWAAN, hasil: "" }, peserta: [] });
      if (jenis === "perjadin_dk") p.uraian = "Perjalanan Dinas Dalam Kota";
      if (jenis === "materai") Object.assign(p, { toko: Object.assign({}, (prev && prev.toko) || { nama: "Kantor Pos " + KOTA, jabatan: "Petugas Loket" }),
        items: [{ nama: "Meterai tempel Rp10.000", vol: 0, satuan: "lembar", harga: 10000 }], pajak: [], pakai: [], uraian: "Belanja Meterai" });
      if (tokoLike(p)) p.noKwitansi = kwBerikut(p);
      if (tokoLike(p)) p.pes = { urut: Dana.mtBerikut(p) };

      const s = await simpanP(p);
      if (s) pindah(sub, s.id);
    }

    // =====================================================================
    //  DAFTAR
    // =====================================================================
    const lencana = (s) => `<span class="lencana spj-${s === "Sudah dibayar" ? "cair" : s === "Diajukan" ? "aju" : "draf"}">${e(s || "Draf")}</span>`;
    const penerimaTeks = (p) => (tokoLike(p) ? (p.toko || {}).nama || "" : p.jenis === "honor" ? (p.orang || []).map((o) => o.nama).filter(Boolean).join(", ") : (p.peserta || []).map((o) => o.nama).filter(Boolean).join(", "));
    const judulBerkas = (p) => (isPj(p) ? (p.jenis === "perjadin_dk" ? "Perjalanan dinas dalam kota" : "Perjalanan dinas") + ((p.spt || {}).tujuan ? " ke " + p.spt.tujuan : "") : p.jenis === "honor" ? "Honorarium " + (p.acara || "") : p.uraian || "Belanja");
    let rekPilih = "", ajuDaftar = false; const lipat = {};   // menu pengajuan: rekening yang dipilih, daftar semua pengajuan sedang tampil, bagian yang sedang dibuka
    let lay = AJU || "berkas", bukaAju = "", ajuDraf = null, dokAju = {};   // lay: "berkas" (menu SPJ GU / Perjalanan Dinas), "panjar" / "gu" (menu Telaah Panjar & NPD / Telaah GU); ajuDraf = pengajuan baru yang belum ada centangannya (belum disimpan)
    const cariAju = (id) => (id === "_baru" ? ajuDraf : ajuSemua.find((q) => q.id === id && kegiatan.some((k) => k.id === q.kegiatan))) || null;
    let kartuMt = false, spdMode = "lengkap", tabPd = "spt", sudahIsi = "";
    // perjalanan dinas: isian & suratnya dibagi per tab; tombol Cetak / Word hanya untuk surat yang tampil di tab itu
    const TAB_PD = [["spt", "1. Surat Tugas (SPT)", ["spt"]], ["biaya", "2. Peserta & Rincian Biaya", ["rincian", "riil", "inap30", "daftar"]], ["spd", "3. SPPD", ["sppd", "sppd2"]], ["bayar", "4. Pembayaran & Kwitansi", ["kwitansi"]], ["hasil", "5. Hasil & Laporan", ["laporan"]], ["semua", "🖨 Semua Berkas", null]];
    const bag = (kd) => `<div data-bag="${kd}"${tabPd === kd ? "" : " hidden"}>`;
    function kartuMeterai() {
      const ev = [];
      mtBerkas().forEach((x) => { const k = cariKeg(x.kegiatan), it = (x.items || []).filter((y) => Number(y.vol));
        ev.push({ tgl: x.tanggal || "", u: 0, ur: `Pembelian ${it.map((y) => y.nama || "meterai").join(", ") || "meterai"}${(x.toko || {}).nama ? " — " + x.toko.nama : ""}`, sub: k.kode || "", masuk: stokMeterai(x).beli, keluar: 0 });
        (x.pakai || []).filter((y) => y.dok || Number(y.jml)).forEach((y) => ev.push({ tgl: y.tgl || x.tanggal || "", u: 1, ur: y.dok || "", sub: y.ket || "", masuk: 0, keluar: Number(y.jml) || 0 })); });
      ev.sort((a, b) => a.tgl.localeCompare(b.tgl) || a.u - b.u);
      let saldo = 0, tM = 0, tK = 0;
      const baris = ev.map((v, i) => { saldo += v.masuk - v.keluar; tM += v.masuk; tK += v.keluar;
        return `<tr><td class="tengah">${i + 1}</td><td>${e(tglPanjang(v.tgl))}</td><td>${e(v.ur)}</td><td class="kecil">${e(v.sub)}</td><td class="angka">${v.masuk ? e(angkaV(v.masuk)) : ""}</td><td class="angka">${v.keluar ? e(angkaV(v.keluar)) : ""}</td><td class="angka"><b>${e(angkaV(saldo) || "0")}</b></td></tr>`; }).join("");
      const bend = pejabatPada(["Bendahara Pengeluaran"]) || {}, pb = pejabatPada(["Pengurus Barang"]) || {};
      return `<section class="lembar-cetak" data-nama="Kartu Stok Meterai">
          <div class="ctk-judul">KARTU STOK METERAI<br>TAHUN ANGGARAN ${T}</div>
          <div class="tabel-bungkus"><table class="ctk-tabel"><thead><tr><th style="width:4%">No</th><th style="width:13%">Tanggal</th><th>Uraian (pembelian / dokumen yang dibubuhi meterai)</th><th style="width:14%">Sub-kegiatan / Ket.</th><th style="width:9%">Masuk (lembar)</th><th style="width:9%">Keluar (lembar)</th><th style="width:9%">Sisa (lembar)</th></tr></thead>
          <tbody>${baris || '<tr><td colspan="7" class="kosong">Belum ada berkas Belanja Meterai (selain Draf) tahun ini.</td></tr>'}
          <tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="3">JUMLAH / SISA AKHIR</td><td class="angka">${e(angkaV(tM) || "0")}</td><td class="angka">${e(angkaV(tK) || "0")}</td><td class="angka">${e(angkaV(tM - tK) || "0")}</td></tr></tbody></table></div>
          <table style="width:100%;margin-top:18px;text-align:center;border:0"><tr><td style="width:50%;border:0;text-align:center;vertical-align:top">Mengetahui,<br><br>Bendahara Pengeluaran<div style="height:60px"></div><b><u>${e(bend.nama || TITIK)}</u></b><br>NIP. ${e(bend.nip || TITIK)}</td>
            <td style="border:0;text-align:center;vertical-align:top">${ttdTahun({})}<br>Pengurus Barang<div style="height:60px"></div><b><u>${e(pb.nama || TITIK)}</u></b><br>NIP. ${e(pb.nip || TITIK)}</td></tr></table></section>`;
    }
    // ---------- menu Telaah Panjar & NPD, menu Telaah GU ----------
    const NAMA_AJU = { panjar: "Telaah Panjar & NPD", gu: "Telaah GU" };

    function daftarAju() {
      const GU = lay === "gu", list = ajuSemua.filter((q) => q.kegiatan === sub && q.mode === lay).sort((a, b) => (Dana.rekAju(a)[0] || "~").localeCompare(Dana.rekAju(b)[0] || "~") || Dana.ajuUrut(a).localeCompare(Dana.ajuUrut(b))), k = cariKeg(sub);
      // dikelompokkan per rekening belanja: baris judul rekening + jumlahnya
      const rek = (q) => Dana.rekAju(q)[0], jmlRek = (kd) => list.filter((q) => rek(q) === kd).reduce((s, q) => s + Dana.ajuNilai(q), 0);
      const baris = list.map((q, i) => { const g = (q.isi || []).map((id) => guSemua.find((x) => x.id === id)).filter(Boolean);
        return `${!i || rek(list[i - 1]) !== rek(q) ? `<tr class="ctk-tebal"><td colspan="5">${e(Dana.rekAju(q).join(" ").trim() || "Rekening belum dipilih")}</td><td class="angka">${rp(jmlRek(rek(q)))}</td><td class="aksi"></td></tr>` : ""}<tr class="baris-klik" data-aju-buka="${e(q.id)}" title="Klik untuk membuka pengajuan"><td class="tengah">${i + 1}</td><td>${e(tglPanjang((q.npd || {}).tgl)) || "-"}</td>${GU ? `<td>${e(q.noGu || "-")}</td><td>${(q.sp2d || {}).no ? `Sudah SP2D<div class="kecil">${e(q.sp2d.no)}${q.sp2d.tgl ? ", " + e(tglPanjang(q.sp2d.tgl)) : ""}</div>` : "Menunggu SP2D"}</td>` : `<td>${e(q.noPanjar || "-")}</td><td>${e((q.npd || {}).no || "-")}</td>`}
          <td>${g.map((x, n) => (g.length > 1 ? n + 1 + ". " : "") + e(judulBerkas(x))).join("<br>") || "-"}</td><td class="angka">${rp(Dana.ajuNilai(q))}</td><td class="aksi"><button type="button" class="tombol kecil-btn" data-aju-buka="${e(q.id)}">Buka</button>${bisaTulis ? ` <button type="button" class="tombol kecil-btn bahaya" data-aju-hapus="${e(q.id)}">Hapus</button>` : ""}</td></tr>`; }).join("");
      // satu daftar per sub-kegiatan, dipisah per rekening
      return `<div class="baris-alat tak-cetak" style="margin:0 0 10px"><button type="button" class="tombol" data-aju-kembali>← Kembali ke isian</button><span style="flex:1"></span><button type="button" class="tombol" data-cetak>🖨 Cetak daftar</button></div>
        <section class="lembar-cetak" data-nama="Daftar ${e(NAMA_AJU[lay])}"><div class="ctk-judul">DAFTAR ${GU ? "TELAAH GU" : "TELAAH PANJAR DAN NPD"}<br>TAHUN ANGGARAN ${T}</div>
          <table class="ctk-info"><tbody><tr><td>Sub Kegiatan</td><td>: ${e(((k.kode ? k.kode + " " : "") + (k.nama || "")).trim())}</td></tr></tbody></table>
          <div class="tabel-bungkus"><table class="ctk-tabel"><thead><tr><th style="width:4%">No</th><th style="width:13%">Tanggal</th>${GU ? '<th style="width:22%">Nomor Telaah GU</th><th style="width:19%">Status SP2D</th>' : '<th style="width:20%">Nomor Telaah Panjar</th><th style="width:20%">Nomor NPD</th>'}<th>Berkas</th><th style="width:13%">Jumlah (Rp)</th><th class="aksi"></th></tr></thead><tbody>${baris || `<tr><td colspan="6" class="kosong">Belum ada ${e(NAMA_AJU[lay])} di sub-kegiatan ini.</td><td class="aksi"></td></tr>`}</tbody></table></div></section>`;
    }
    const DOK_AJU = { panjar: [["panjar", "Telaah Panjar"], ["npd", "NPD"]], gu: [["telaah", "Telaah GU"]] };
    // rekening belanja yang punya berkas atau pengajuan di sub-kegiatan ini: n = jumlah berkas, belum = belum diajukan
    function daftarRekAju() {
      const m = new Map(), ambil = (kode, nama) => { if (!m.has(kode)) m.set(kode, { kode, nama, n: 0, belum: 0 }); return m.get(kode); };
      guSemua.filter((x) => x.kegiatan === sub && x.rekKode).forEach((x) => { const r = ambil(x.rekKode, x.rekNama || ""); r.n++; if (!Dana.ajuDari(x, lay)) r.belum++; });
      ajuSemua.filter((q) => q.kegiatan === sub && q.mode === lay).forEach((q) => ambil(...Dana.rekAju(q)));
      return [...m.values()].sort((a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true }));
    }
    const ajuRekIni = () => ajuSemua.filter((q) => q.kegiatan === sub && q.mode === lay && Dana.rekAju(q)[0] === rekPilih).sort((a, b) => Dana.ajuUrut(a).localeCompare(Dana.ajuUrut(b)));
    // pengajuan yang tampil di tab: yang sedang dibuka, kalau tidak ada yang terakhir di rekening terpilih, kalau belum ada → isian baru (tersimpan setelah ada yang dicentang)
    function siapkanAju() {
      if (buka || lay === "berkas" || !sub) return null;
      let q = bukaAju ? cariAju(bukaAju) : null; if (q && (q.mode !== lay || q.kegiatan !== sub)) q = null;
      if (q) { rekPilih = Dana.rekAju(q)[0]; return q; }
      const R = daftarRekAju(); if (!R.some((r) => r.kode === rekPilih)) rekPilih = (R.find((r) => r.belum) || R[0] || { kode: "" }).kode;
      q = ajuRekIni().pop() || null; ajuDraf = null;
      if (!q && bisaTulis && R.length) q = ajuDraf = drafAju();
      bukaAju = q ? q.id || "_baru" : ""; return q;
    }
    const drafAju = () => { const r = daftarRekAju().find((x) => x.kode === rekPilih); return Dana.ajuBaru(lay, sub, [], r && r.kode ? [r.kode, r.nama] : null); };
    // menu Telaah Panjar & NPD / Telaah GU: pilih rekening → centang berkas → suratnya langsung tampil di bawah
    function layarAju(q) {
      const R = daftarRekAju(), GU = lay === "gu", pilih = DOK_AJU[lay], tanpaRek = guSemua.filter((x) => x.kegiatan === sub && !x.rekKode), nama = GU ? "Telaah GU" : "NPD";
      const ingat = tanpaRek.length ? `<div class="pita" style="margin:8px 0 0">⚠ ${tanpaRek.length} berkas belum bisa diajukan karena rekening belanjanya belum dipilih: ${tanpaRek.map((x) => `<a href="#" data-buka-berkas="${e(x.id)}">${e(judulBerkas(x))}</a>`).join(", ")}.</div>` : "";
      if (!R.length) return `<p class="kosong">Belum ada berkas SPJ GU atau Perjalanan Dinas di sub-kegiatan ini. Buat dulu di menu <a href="#/spj-gu">SPJ GU</a> atau <a href="#/spj-perjadin">Perjalanan Dinas</a>.</p>${ingat}</div>`;
      const nomor = (y) => { const n = Dana.noAju(y); return n ? n.split("/")[1] ? "No. " + n.split("/")[1].trim() : n : "tanpa nomor"; };
      return `<p class="kecil" style="margin:0 0 8px">${GU ? "Untuk uang yang <b>sudah dibelanjakan</b> dan minta diganti. Cukup Telaah GU, tanpa NPD baru." : "Untuk uang yang diminta <b>sebelum kegiatan</b>. Telaah Panjar dan NPD jadi sekaligus."} Pilih rekeningnya, centang berkasnya, suratnya langsung tampil di bawah.</p>
          <label style="display:block">Rekening belanja <select class="pilih-rek-aju" style="width:100%">${R.map((r) => `<option value="${e(r.kode)}"${r.kode === rekPilih ? " selected" : ""}>${e((r.kode + " " + r.nama).trim() || "Rekening belum dipilih")} — ${r.belum ? r.belum + " dari " + r.n + " berkas belum diajukan" : r.n ? r.n + " berkas, semua sudah diajukan" : "tidak ada berkas"}</option>`).join("")}</select></label>${ingat}
          <div class="baris-alat" style="margin:10px 0 0"><span class="kecil"><b>${nama} rekening ini:</b></span>${ajuRekIni().map((y) => `<button type="button" class="tombol kecil-btn${y === q ? " utama" : ""}" data-aju-buka="${e(y.id)}" title="${e(Dana.noAju(y))}">${e(nomor(y))} · Rp ${rp(Dana.ajuNilai(y))}${(y.sp2d || {}).no ? " · SP2D ✓" : ""}</button>`).join("")}${bisaTulis ? (q && q === ajuDraf ? '<span class="tombol kecil-btn utama" style="cursor:default">＋ Baru</span>' : `<button type="button" class="tombol kecil-btn" data-aju-baru="${lay}:">＋ Buat baru</button>`) : ajuRekIni().length ? "" : '<span class="kecil">belum ada</span>'}
            <span class="kecil tanda-simpan">${q && q === ajuDraf ? "Belum disimpan, centang berkasnya dulu" : ""}</span><span style="flex:1"></span><button type="button" class="tombol kecil-btn" data-aju-daftar>📋 Daftar semua ${nama}</button></div>
          ${q ? `${Dana.formAju(q)}
          <div style="margin:12px 0 4px"><b>3. Unduh atau cetak</b></div>
          <div class="baris-alat" style="margin:0"><button type="button" class="tombol utama" data-word>⤓ Word</button><button type="button" class="tombol utama" data-pdf-surat title="Unduh PDF F4 dari lembar yang tampil">⤓ PDF (F4)</button><button type="button" class="tombol" data-cetak>🖨 Cetak (F4)</button>${pilih.length > 1 ? pilih.map(([kd, l]) => `<label class="kecil"><input type="checkbox" data-dok-aju="${kd}"${dokAju[kd] === false ? "" : " checked"}> ${l}</label>`).join("") : ""}
            <label class="kecil" title="Bawaan: tabel suratnya hanya memuat rekening ini"><input type="checkbox" data-aju-semua-rek${q.semuaRek ? " checked" : ""}${bisaTulis ? "" : " disabled"}> Tabel ${nama} memuat semua rekening DPA</label><span style="flex:1"></span>${bisaTulis && q !== ajuDraf ? `<button type="button" class="tombol kecil-btn bahaya" data-aju-hapus="${e(q.id)}">Hapus pengajuan ini</button>` : ""}</div>
          <div class="pita" style="margin:10px 0 0"><b>Periksa dulu:</b><ul class="periksa" style="margin:4px 0 0 18px;padding:0"></ul></div>` : ""}</div>${q ? '<div class="pratinjau"></div>' : ""}`;
    }
    function segarAju(q) {
      const x = konteks(q), w = el.querySelector(".pratinjau"), a = Dana.periksa(q); if (!w) return;
      el.querySelectorAll("[data-lipat]").forEach((h) => { h.open = !!lipat[h.dataset.lipat]; h.ontoggle = () => (lipat[h.dataset.lipat] = h.open); });
      el.querySelector(".periksa").innerHTML = (a.length ? a : ["Semua isian sudah lengkap."]).map((t) => `<li>${t}</li>`).join("");
      w.innerHTML = `<div class="surat-wadah">${((q.isi || []).length ? DOK_AJU[q.mode].filter(([kd]) => dokAju[kd] !== false).map(([kd]) => Dana.dokAju[kd](q, x)).join("") : "") || `<p class="kosong tak-cetak">${(q.isi || []).length ? "Tidak ada surat yang dipilih, atau berkasnya belum ada isinya." : "Suratnya muncul di sini setelah berkas dicentang."}</p>`}</div>`;
    }
    // dari dalam berkas → pindah ke menu Telaah Panjar & NPD / Telaah GU
    function keMenuAju(mode, id) { try { sessionStorage.setItem("spjgu_sub", sub); sessionStorage.setItem("spjgu_aju", id || ""); } catch (x) {} location.hash = "#/" + MENU_AJU[mode]; }
    async function bukaPengajuan(id, diam) { await simpanTunda(); const mode = (cariAju(id) || {}).mode; if (mode && mode !== AJU) return keMenuAju(mode, id); buka = ""; ajuDaftar = false; if (id !== "_baru") ajuDraf = null; bukaAju = id; lay = (cariAju(id) || {}).mode || (lay === "gu" ? "gu" : "panjar"); try { sessionStorage.setItem(KUNCI, ""); } catch (x) {} gambar(); if (!diam) window.scrollTo(0, 0); }
    async function pengajuanBaru(mode, idBerkas) {
      await simpanTunda(); if (!idBerkas) { ajuDraf = drafAju(); return bukaPengajuan("_baru", true); }
      const q = Dana.ajuBaru(mode, sub, [idBerkas]);
      if (!q.isi.length) return keMenuAju(mode, "");
      const r = await simpanP(q); if (r) { App.toast("Pengajuan " + Dana.MODE[mode][0] + " dibuat."); return bukaPengajuan(r.id); }
    }
    async function hapusAju(q) {
      const ok = await App.formDialog("Hapus pengajuan dana?", [{ id: "info", label: "", tipe: "info", nilai: `<b>${Dana.MODE[q.mode][0]} ${e(Dana.noAju(q) || "(tanpa nomor)")}</b>, ${(q.isi || []).length} berkas, Rp ${rp(Dana.ajuNilai(q))}.<br>Berkas perjalanan / belanjanya <b>tidak ikut terhapus</b>, hanya kembali menjadi belum diajukan.<br><br>Pengajuan yang dihapus <b>tidak bisa dikembalikan</b>.` }], "Ya, hapus");
      if (!ok) return; clearTimeout(jam); if (tunda && tunda.id !== q.id) await simpanTunda(); tunda = null;
      try { await App.db.hapus(KOL, q.id); ajuSemua = ajuSemua.filter((x) => x.id !== q.id); App.toast("Pengajuan dihapus."); return bukaPengajuan(""); } catch (x) { gagal(x); }
    }
    function gambarDaftar(q) {
      const jml = (kid) => gu.filter((x) => x.kegiatan === kid).length;
      const opsi = kegiatan.map((k) => `<option value="${e(k.id)}"${k.id === sub ? " selected" : ""}>${e(((k.kode ? k.kode + " " : "") + k.nama).trim())} (${jml(k.id)} berkas)</option>`).join("");
      let isi = "";
      if (sub && kartuMt) isi = kartuMeterai();
      else if (sub) {
        const list = gu.filter((x) => x.kegiatan === sub).sort((a, b) => String(a.tanggal || "").localeCompare(String(b.tanggal || "")));
        let tB = 0, tP = 0;
        const baris = list.map((p, i) => { const h = hitung(p); tB += h.b; tP += h.b - h.net;
          return `<tr class="baris-klik" data-buka="${e(p.id)}" title="Klik untuk membuka berkas"><td class="tengah">${i + 1}</td><td>${e(tglPanjang(p.tanggal))}</td><td>${JENIS[p.jenis] ? JENIS[p.jenis].ikon + " " + e(JENIS[p.jenis].label) : ""}</td>
            <td>${e(judulBerkas(p))}${PJ && lamaHari(p.spt || {}) ? `<div class="kecil">${e(waktuTeks(p.spt))}</div>` : ""}<div class="kecil">${e(p.rekKode || "")}</div></td><td class="kecil">${e(penerimaTeks(p))}</td><td class="angka">${rp(h.b)}</td><td class="angka">${rp(h.b - h.net)}</td><td class="angka">${rp(h.net)}</td>
            <td class="tengah">${lencana(p.status)}<div class="kecil tak-cetak">${e(Dana.tandaAju(p))}</div></td><td class="aksi"><button type="button" class="tombol kecil-btn" data-buka="${e(p.id)}">Buka</button>${bisaTulis ? ` <button type="button" class="tombol kecil-btn bahaya" data-hapus-gu="${e(p.id)}" title="Hapus berkas ini">Hapus</button>` : ""}</td></tr>`; }).join("");
        const k = cariKeg(sub);
        isi = `<section class="lembar-cetak" data-nama="Daftar ${NAMA}">
          <div class="ctk-judul">DAFTAR ${PJ ? "SPJ PERJALANAN DINAS" : "SPJ GU (UP/GU)"}<br>TAHUN ANGGARAN ${T}</div>
          <table class="ctk-info"><tbody><tr><td>Sub Kegiatan</td><td>: ${e(((k.kode ? k.kode + " " : "") + (k.nama || "")).trim())}</td></tr></tbody></table>
          <div class="tabel-bungkus"><table class="ctk-tabel"><thead><tr><th style="width:4%">No</th><th style="width:11%">Tanggal dibayar</th><th style="width:14%">Jenis</th><th>Uraian / Rekening</th><th style="width:18%">${PJ ? "Peserta" : "Penerima"}</th><th style="width:10%">Bruto (Rp)</th><th style="width:9%">Pajak (Rp)</th><th style="width:10%">Diterima (Rp)</th><th style="width:8%">Status</th><th class="aksi"></th></tr></thead>
          <tbody>${baris || '<tr><td colspan="9" class="kosong">' + "Belum ada berkas " + NAMA + " di sub-kegiatan ini. Pilih jenis " + (PJ ? "perjalanan" : "belanja") + ' di atas untuk membuat berkas baru.</td><td class="aksi"></td></tr>'}
          <tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="4">JUMLAH</td><td class="angka">${rp(tB)}</td><td class="angka">${rp(tP)}</td><td class="angka">${rp(tB - tP)}</td><td></td><td class="aksi"></td></tr></tbody></table></div></section>`;
      }
      return `<div class="kartu tak-cetak"><div class="baris-alat" style="margin:0">
          <label style="flex:1;min-width:280px">Sub-kegiatan <select class="pilih-sub" style="width:100%"><option value="">— pilih sub-kegiatan —</option>${opsi}</select></label>
          ${sub && lay === "berkas" ? `${PJ ? "" : `<button type="button" class="tombol" data-kartu-mt>${kartuMt ? "← Daftar berkas" : "📮 Kartu stok meterai"}</button>`}<button type="button" class="tombol" data-cetak>🖨 Cetak ${kartuMt ? "kartu stok" : "daftar"}</button>` : ""}</div>
          ${AJU ? (!sub ? '<p class="kecil" style="margin:8px 0 0">Pilih sub-kegiatan dulu. Berkasnya diambil dari menu SPJ GU dan Perjalanan Dinas.</p></div>' : ajuDaftar ? `</div>${daftarAju()}` : `<div style="height:10px"></div>${layarAju(q)}`) : `
          ${sub && bisaTulis ? `<div class="baris-alat" style="margin:10px 0 0"><span class="kecil"><b>Buat berkas baru:</b></span>${Object.entries(JENIS).filter(([kd]) => isPj({ jenis: kd }) === PJ).map(([kd, j]) => `<button type="button" class="tombol utama" data-baru="${kd}" title="${e(j.ket)}">＋ ${j.ikon} ${e(j.label)}</button>`).join("")}</div>` : ""}
          ${PJ && sub ? `<div class="tabel-bungkus" style="margin:10px 0 0"><table><thead><tr><th>Rekening menurut DPA</th><th class="angka">Pagu DPA (Rp)</th><th class="angka">Berkas di aplikasi (Rp)</th><th class="angka">Sisa (Rp)</th></tr></thead><tbody>${Object.keys(REK_PD).map((jn) => { const r = rekPd(jn, cariKeg(sub), hariIni), pk = pakaiPd(sub, r.kode);
            return `<tr><td>${e(r.kode)} ${e(r.nama)}</td>${r.ada ? `<td class="angka">${rp(r.pagu)}</td><td class="angka">${rp(pk)}</td><td class="angka"${r.pagu < pk ? ' style="color:var(--bahaya);font-weight:700"' : ""}>${rp(r.pagu - pk)}</td>` : `<td colspan="3" class="kecil">${r.adaDpa ? "tidak dianggarkan di sub-kegiatan ini" : "DPA sub-kegiatan ini belum diunggah"}</td>`}</tr>`; }).join("")}</tbody></table></div>` : ""}
          ${!PJ && sub ? (() => { const r = dpaMt(sub, hariIni); return `<div class="tabel-bungkus" style="margin:10px 0 0"><table data-dpa-mt><thead><tr><th>📮 Meterai menurut DPA</th><th class="angka">Pagu DPA (Rp)</th><th class="angka">Berkas di aplikasi (Rp)</th><th class="angka">Sisa DPA (Rp)</th></tr></thead><tbody><tr><td>${e(r.kode)} ${e(r.nama)}</td>${r.ada
            ? `<td class="angka">${rp(r.pagu)}<div class="kecil">${r.lbr(r.pagu)}</div></td><td class="angka">${rp(r.pakai)}<div class="kecil">${r.lbr(r.pakai)}</div></td><td class="angka"${r.sisa < 0 ? ' style="color:var(--bahaya);font-weight:700"' : ' style="font-weight:700"'}>${rp(r.sisa)}<div class="kecil">${r.lbr(r.sisa)}</div></td>`
            : `<td colspan="3" class="kecil">${r.adaDpa ? "meterai tidak dianggarkan di sub-kegiatan ini" : "DPA sub-kegiatan ini belum diunggah"}</td>`}</tr></tbody></table></div>`; })() : ""}
          <p class="kecil" style="margin:8px 0 0">Belanja yang dibayar <b>Bendahara Pengeluaran</b> (UP/GU). ${PJ ? "Satu berkas = satu SPT (bisa beberapa peserta)." : `Satu berkas = satu bukti pembayaran. Perjalanan dinas ada di menu <a href="#/spj-perjadin">Perjalanan Dinas</a>.`} Isi datanya, lalu cetak / unduh Word semua dokumennya.
          Berkas berstatus <b>Sudah dibayar</b> masuk otomatis ke <a href="#/spj-laporan">Laporan SPJ Bulanan</a> (kolom UP/GU/TU) pada bulan tanggal dibayarnya.
          Nama & NIP pegawai diambil dari menu <a href="#/spj-pegawai">Daftar Pegawai</a>; pejabat dari <a href="#/spj-penandatangan">Penandatangan</a>.</p></div>
        ${isi || (kegiatan.length ? "" : '<div class="pita">Belum ada sub-kegiatan TA ' + T + ". Isi dulu di menu Anggaran → Daftar Sub-Kegiatan &amp; Sisa Pagu.</div>")}`}`;
    }

    // =====================================================================
    //  DOKUMEN
    // =====================================================================
    const kopS = () => App.kopSurat();
    /* PENANDATANGAN SPT & SPPD, dipilih per berkas (p.tt). Sesuai contoh kantor: SPT & SPPD lembar depan = Kepala Badan / Pengguna Anggaran,
       SPPD lembar belakang angka I & VI = Kabid / Kasubbag selaku PPTK. Kop mengikuti penandatangannya (Bappeda / Setda / Bupati). */
    const TT_PILIH = { kepala: "Kepala Badan (Pengguna Anggaran)", plt: "Plt. Kepala Badan", sekban: "Sekretaris Badan", kabid: "Kabid / Kasubbag (selaku PPTK)", sekda: "Sekretaris Daerah", bupati: "Bupati", lain: "Pilihan lainnya (jabatan diketik sendiri)" };
    const TT_KOP = { bappeda: SING, setda: "Sekretariat Daerah", bupati: "Bupati (Garuda)" };
    const TT_BAG = { spt: ["kepala", "Penandatangan SPT"], spd: ["kepala", "Penandatangan SPPD lembar depan"], spd1: ["kabid", "Penandatangan SPPD lembar belakang angka I (berangkat)"] };
    const TT_PERAN = { plt: "Plt. Kepala Badan", sekban: "Sekretaris Badan", sekda: "Sekretaris Daerah", bupati: "Bupati" };
    const ttPakai = (j, f) => { const a = guSemua.flatMap((g) => Object.values(g.tt || {}).filter((z) => z && z.jns === j && z[f]).map((z) => [g._waktu || "", z])).sort((m, n) => m[0].localeCompare(n[0])); return a.length ? a[a.length - 1][1] : {}; };   // terakhir dipakai di berkas lain
    function ttOto(p, x, j) {
      if (j === "kepala") return x.pa; if (j === "kabid") return x.pptk; if (j === "lain") return ttPakai(j, "nama");
      const d = (p.spt || {}).tgl || p.tanggal || hariIni;
      return pejabatPada([TT_PERAN[j]], d) || (j === "sekban" ? App.versiPada(pegawai, d).find((g) => /^sekretaris\b/i.test(g.jabatan || "") && g.aktif !== "Pindah / pensiun") : null) || ttPakai(j, "nama");
    }
    function ttdOleh(p, x, bg) {
      const s = (p.tt || {})[bg] || {}, j = TT_PILIH[s.jns] ? s.jns : TT_BAG[bg][0], o = ttOto(p, x, j) || {}, nama = s.nama || o.nama || "", nip = s.nip || (s.nama && s.nama !== o.nama ? "" : o.nip) || "";
      const BUP = "BUPATI " + KAB.toUpperCase(), jab = e(String(x.pptk.jabatan || "Kepala Bidang").replace(/\s*(selaku|\/)\s*PPTK.*$/i, "")), plt = j === "plt" || /^\s*(plt|plh|pj)\b/i.test(j === "kepala" ? o.jabatan || "" : "");
      const lain = j === "lain", bawaan = (f) => s[f] != null ? s[f] : s.nama && s.nama !== o.nama ? "" : o[f] || "", jabatan = lain ? bawaan("jabatan") : "";
      const kopJ = lain ? (TT_KOP[s.kop] ? s.kop : TT_KOP[o.kop] ? o.kop : "bappeda") : j === "sekda" ? "setda" : j === "bupati" ? "bupati" : "bappeda";
      // "a.n." boleh dipakai atau tidak; status Plt. / Plh. bawaan dibaca dari jabatan di menu Penandatangan
      const adaSt = ["sekban", "kabid", "sekda"].includes(j), adaAn = adaSt && bg !== "spd1", an = (t) => (adaAn && s.an !== "tidak" ? `a.n. ${t}<br>` : "");
      const stOto = (String(o.jabatan || "").match(/^\s*(plt|plh|pj)\b/i) || [])[1], st = !adaSt ? "" : s.st != null ? s.st : stOto ? stOto[0].toUpperCase() + stOto.slice(1).toLowerCase() + "." : "", stT = st ? st + " " : "";
      const jabK = stT + jab.replace(/^\s*(plt|plh|pj)\b\.?\s*/i, "");
      const atas = lain ? e(jabatan.trim().replace(/,$/, "") || TITIK).replace(/\n/g, "<br>") + "," : j === "bupati" ? `<b>${e(BUP)},</b>` : j === "sekda" ? `${an(e(BUP))}<b>${stT}SEKRETARIS DAERAH,</b>`
        : bg === "spt" ? (j === "sekban" ? `${an("Kepala,")}${stT}Sekretaris,` : j === "kabid" ? `${an("Kepala,")}${jabK},` : plt ? "Plt. Kepala," : "Kepala,")
        : j === "sekban" ? `${an("Pengguna Anggaran,")}${stT}Sekretaris ${kop.sebutan || "Badan"},` : j === "kabid" && bg === "spd1" ? `<span class="spd-selaku">${jabK.replace(/&amp;/g, "dan")}<br>Selaku Pejabat Pelaksana Teknis Kegiatan</span>` : j === "kabid" ? `${an("Pengguna Anggaran,")}${jabK}<br>selaku Pejabat Pelaksana Teknis Kegiatan,` : plt ? `PLT. KEPALA ${String(kop.sebutan || "Badan").toUpperCase()}<br>SELAKU PENGGUNA ANGGARAN` : "PENGGUNA ANGGARAN";
      const pangkat = lain ? bawaan("pangkat") : j !== "sekda" ? "" : s.pangkat != null ? s.pangkat : s.nama && s.nama !== o.nama ? "" : o.pangkat || ttPakai(j, "pangkat").pangkat || "";   // surat Setda memuat pangkat di atas NIP
      // pangkat untuk isian "Yang bertanda tangan" di SPT (tidak ikut tercetak di bawah nama)
      const pg = nip ? App.versiPada(pegawai, (p.spt || {}).tgl || p.tanggal || hariIni).find((g) => String(g.nip || "").replace(/\s/g, "") === nip.replace(/\s/g, "")) : null;
      const lengkapGol = (g) => { const t = String((g || {}).pangkat || "").trim(), kd = g && !g.gol && Object.keys(PANGKAT).find((z) => PANGKAT[z].toLowerCase() === t.toLowerCase().replace(/tk\.?\s*i\b/, "tingkat i")); return g ? pangkatSpt(kd ? Object.assign({}, g, { gol: kd }) : g) : ""; };
      const pangkatOto = lengkapGol(pg) || (nip === (o.nip || "") && lengkapGol(o)) || "", pangkatDi = pangkat || s.pangkat || pangkatOto;
      return { j, nama, nip, pangkat, pangkatDi, pangkatOto, jabatan, kopJ, plt, adaSt, adaAn, st, an: s.an !== "tidak", oto: o, atas, luar: kopJ !== "bappeda", alamat: s.alamat || ttPakai(j, "alamat").alamat || (kop.setda || {}).alamat || "", nipHtml: nip ? "NIP. " + e(nip) : j === "bupati" ? "&nbsp;" : "NIP. " + TITIK };
    }
    const kopT = (t) => (t.kopJ === "setda" ? App.kopSurat("setda", t.alamat) : t.kopJ === "bupati" ? App.kopSurat("bupati") : kopS());
    const namaTt = (t, ruang) => `${t.atas}<div class="${ruang}"></div><b><u>${e(t.nama || TITIK)}</u></b><br>${t.pangkat && ruang === "ruang-ttd" ? e(t.pangkat) + "<br>" : ""}${t.nipHtml}`;
    // SPPD lembar II angka VI (tiba kembali): diisi seperti tempat tujuan (p.spt.vi), boleh kosong lalu dicetak susulan
    const orVI = (p) => Object.assign({ jabatan: "", nama: "", nip: "" }, (p.spt || {}).vi);
    const ttVI = (p) => { const y = orVI(p); return `${kotak("ttd", "", y.jabatan, "", 3, 105)}<div class="ruang-ttd-kecil"></div><div class="spd-nm"><b>${v("ttd", y.nama, "", 40)}</b></div><div class="spd-np">NIP. ${v("ttd", y.nip)}</div>`; };
    function ttForm(p, x, bg, mati) {
      const t = ttdOleh(p, x, bg);
      return `<div class="form-spj tt-form"><label>${TT_BAG[bg][1]} <select data-tt="${bg}:jns"${mati}>${Object.entries(TT_PILIH).map(([kd, l]) => `<option value="${kd}"${kd === t.j ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label>Nama (bisa diubah) <input data-tt="${bg}:nama" data-oto="${e(t.oto.nama || "")}" list="spjgu-pegawai" value="${e(t.nama)}" placeholder="ketik nama & gelar"${mati}></label><label>NIP${t.j === "bupati" ? " (kosongkan untuk Bupati)" : ""} <input data-tt="${bg}:nip" data-oto="${e(t.oto.nip || "")}" value="${e(t.nip)}"${mati}></label>
        ${t.adaSt ? `<label>Status jabatan <select data-tt="${bg}:st"${mati}>${[["", "Definitif (tanpa Plt.)"], ["Plt.", "Plt."], ["Plh.", "Plh."], ["Pj.", "Pj."]].map(([kd, l]) => `<option value="${kd}"${kd === t.st ? " selected" : ""}>${l}</option>`).join("")}</select></label>` : ""}
        ${t.adaAn ? `<label>Tulisan "a.n." di atas jabatan <select data-tt="${bg}:an"${mati}><option value="ya"${t.an ? " selected" : ""}>Pakai a.n. ${t.j === "sekda" ? "Bupati" : bg === "spt" ? "Kepala" : "Pengguna Anggaran"}</option><option value="tidak"${t.an ? "" : " selected"}>Tidak pakai a.n.</option></select></label>` : ""}
        ${t.j === "lain" ? `<label class="lebar">Jabatan di atas tanda tangan (Enter = baris baru) <textarea rows="2" data-tt="${bg}:jabatan" data-oto="${e(t.oto.jabatan || "")}" placeholder="a.n. Bupati Bengkulu Selatan&#10;Asisten Administrasi Umum"${mati}>${e(t.jabatan)}</textarea></label>
          ${bg !== "spd1" ? `<label>Kop surat <select data-tt="${bg}:kop"${mati}>${Object.entries(TT_KOP).map(([kd, l]) => `<option value="${kd}"${kd === t.kopJ ? " selected" : ""}>${l}</option>`).join("")}</select></label>` : ""}` : ""}
        ${bg === "spt" && (t.j === "sekda" || t.j === "lain") ? `<label>Pangkat / golongan (boleh kosong) <input data-tt="${bg}:pangkat" data-oto="${e(t.oto.pangkat || "")}" value="${e(t.pangkat)}" placeholder="Pembina Utama Madya / IV.d"${mati}></label>` : ""}
        ${bg === "spt" && formatSpt(p) === "tugas" && !["sekda", "lain", "bupati"].includes(t.j) ? `<label>Pangkat / gol. ruang (otomatis dari Data Pegawai) <input data-tt="spt:pangkat" data-oto="${e(t.pangkatOto)}" value="${e(t.pangkatDi)}" placeholder="Pembina Utama Muda / IV.c"${mati}></label>` : ""}
        ${t.kopJ === "setda" && bg !== "spd1" ? `<label class="lebar">Alamat di kop Sekretariat Daerah <input data-tt="${bg}:alamat" value="${e(t.alamat)}" placeholder="Jalan … Telp. … Manna"${mati}></label>` : ""}</div>`;
    }
    const subTeks = (x) => x.k.nama || "";
    const ttdTahun = (p) => `${e(KOTA)}, ${p.tglSurat ? e(tglPanjang(p.tglSurat)) : "...................... " + T}`;
    const judul = (t, no) => `<div class="judul-surat">${t}</div>${no != null ? `<div class="nomor-surat">Nomor : ${no}</div>` : ""}`;
    const ttd = (cols, kelas) => `<table class="ttd-surat tanpa-garis${kelas ? " " + kelas : ""}"><tr>${cols.map((c) => `<td style="width:${(100 / cols.length).toFixed(2)}%">${c ? c.atas || "" : ""}</td>`).join("")}</tr>
      <tr>${cols.map((c) => `<td>${c && c.nama !== undefined ? `<div class="ruang-ttd"></div><b><u>${e(c.nama || TITIK)}</u></b><br>${e(c.bawah || "")}` : ""}</td>`).join("")}</tr></table>`;
    const colPj = (o, atas) => ({ atas, nama: o.nama || "", bawah: "NIP. " + (o.nip || TITIK) });
    const colOrang = (o, atas) => ({ atas, nama: o.nama || "", bawah: o.nip ? "NIP. " + o.nip : "" });
    const barisRp = (arr) => `<table class="tanpa-garis rincian-rp">${arr.map(([a, b, tebal, garis]) => `<tr${tebal ? ' class="tebal"' : ""}><td style="width:170px">${a}</td><td style="width:40px">Rp.</td><td class="angka${garis ? " garis-atas" : ""}" style="width:130px">${b}</td></tr>`).join("")}</table>`;
    const KOSONG = "\u00a0".repeat(14);
    function kwitansi(p, x, o) {
      // o: { jml, pajak:[{nama,jml}], untuk (html), penerima: col, rinci (html tabel, boleh kosong) }
      const net = o.jml - o.pajak.reduce((s, t) => s + t.jml, 0);
      return `<section class="lembar-cetak surat">${kopS()}
        <table class="tanpa-garis kw-kepala"><tr><td class="lbl-kw">Nama Sub</td><td class="tt-p">:</td><td class="kw-kode">${e(x.k.kode || "")}</td><td>${e(subTeks(x))}</td>
          <td class="kw-ta" rowspan="3">Tahun Anggaran ${T}<br>Nomor : ${o.no ? e(o.no) : '<span class="kw-isi-no"></span>'}</td></tr>
          <tr><td class="lbl-kw">Kode</td><td class="tt-p">:</td><td class="kw-kode">${e(p.rekKode || TITIK)}</td><td>Rp. ${rpStrip(o.jml)}</td></tr>
          <tr><td class="lbl-kw">Nama</td><td class="tt-p">:</td><td colspan="2">${e(p.rekNama || TITIK)}</td></tr></table>
        <div class="kw-judul">KWITANSI</div>
        <table class="tanpa-garis kw-isi"><tr><td class="lbl-k">Sudah Terima dari</td><td class="tt-p">:</td><td>Bendahara Pengeluaran ${e(OPD)} Kabupaten ${e(KAB)}.</td></tr>
          <tr><td class="lbl-k">Banyaknya Uang</td><td class="tt-p">:</td><td><div class="kw-kotak"><b><i>${e(rupiahHuruf(o.jml))}</i></b></div></td></tr>
          <tr><td class="lbl-k">Untuk Pembayaran</td><td class="tt-p">:</td><td>${o.untuk}</td></tr></table>${o.rinci || ""}
        ${barisRp([["<b>JUMLAH</b>", "<b>" + rpStrip(o.jml) + "</b>", 1]].concat(o.pajak.filter((t) => t.jml).map((t) => [e(t.nama), rpStrip(t.jml)]), [["<b>Jumlah Diterima</b>", "<b>" + rpStrip(net) + "</b>", 1, 1]]))}
        <p class="tengah" style="margin-top:14px">${ttdTahun(p)}</p><p>Lunas Bayar :</p>
        ${ttd([colPj(x.pa, "Mengetahui / Menyetujui,<br>Pengguna Anggaran"), colPj(x.bend, "<br>Bendahara Pengeluaran"), colPj(x.pptk, "<br>PPTK"), o.penerima], "ttd-kecil")}</section>`;
    }
    const tabelRincian = (rows, kolom) => `<table class="tabel-surat"><thead><tr><th style="width:5%">No</th>${kolom.map(([j, w]) => `<th${w ? ` style="width:${w}"` : ""}>${j}</th>`).join("")}</tr></thead><tbody>
      ${rows.map((r, i) => `<tr><td class="tengah">${i + 1}.</td>${r.map((c) => `<td${c && c.angka ? ' class="angka"' : c && c.tengah ? ' class="tengah"' : ""}>${c && typeof c === "object" ? c.v : c}</td>`).join("")}</tr>`).join("")}`;

    const buatDana = () => App.spjDana({ e, eb, rp, tglPanjang, rupiahHuruf, kopS, judul, ttd, colPj, tabelRincian, jmlBaris, hitung, angkaV, angkaDari, TITIK, KOSONG, SING, KAB, KOTA, OPD, T, kap, tb, hariIni, cariKeg,
      ROM: ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"], mati: bisaTulis ? "" : " disabled", guSemua: () => guSemua, lsSemua: () => lsSemua, kas: () => kasSemua, realisasi: () => realisasi,
      semuaKeg: (id) => kegSemua.find((k) => k.id === id), judulBerkas: (p) => judulBerkas(p), rentangTgl: (s) => rentangTgl(s), ajuSemua: () => ajuSemua, konteks: (p) => konteks(p), noSpt: (p) => String((p.spt || {}).no || "").trim() || NO_SPT(p) });
    let Dana = buatDana();
    // nama, singkatan, dan kop dinas yang berlaku pada tanggal berkas (SPT / kwitansi); daftar berkas = tanggal acuan TA
    function pakaiIdentitas(p) {
      const s = (p && p.spt) || {}, tgl = p ? (isPj(p) ? s.tgl || s.tglBerangkat || p.tanggal : p.tglSurat || p.tanggal) || hariIni : "";
      App.identitas.pakai(tgl);
      if (OPD === kop.opd && SING === kop.singkat) return;
      OPD = kop.opd; SING = kop.singkat; TT_KOP.bappeda = SING;
      Dana = buatDana(); pasangDana();
    }

    // ---------- toko ----------
    const tokoDok = {
      kwitansi: (p, x) => { const t = p.toko || {};
        return kwitansi(p, x, { jml: x.b, pajak: x.pj, no: p.noKwitansi, untuk: `Biaya ${e(jenisDariRek(p.rekKode || ""))} Berupa : ${e(p.uraian || TITIK)}${t.nama ? ", Melalui " + e(t.nama) : ""}${t.pemilik ? " Sdr. " + e(t.pemilik) : ""}${Dana.rujukan(p)}`,
          penerima: { atas: "Yang Menerima,<br>" + e(t.nama || ""), nama: t.pemilik || "", bawah: t.jabatan || "Pemilik" } }); },
      nota: (p, x) => { const t = p.toko || {}, it = (p.items || []).filter((y) => y.nama || Number(y.harga));
        return `<section class="lembar-cetak surat">
          <div class="nota-kepala"><b style="font-size:15px">${e(t.nama || "NAMA TOKO")}</b><br>${e(t.alamat || "")}${t.npwp ? "<br>NPWP " + e(t.npwp) : ""}</div>
          ${judul("NOTA / RINCIAN PEMBELIAN", null)}
          <table class="tanpa-garis"><tr><td class="lbl-p">Tanggal</td><td class="tt-p">:</td><td>${e(tglAtauTitik(p.tanggal))}</td></tr><tr><td class="lbl-p">Kepada</td><td class="tt-p">:</td><td>Bendahara Pengeluaran ${e(SING)} Kabupaten ${e(KAB)}</td></tr></table>
          ${tabelRincian(it.map((y) => [eb(y.nama), { v: rp(y.vol), tengah: 1 }, { v: e(y.satuan || ""), tengah: 1 }, { v: rp(y.harga), angka: 1 }, { v: rp(jmlBaris(y.vol, y.harga)), angka: 1 }]),
            [["Nama Barang / Jasa"], ["Volume", "9%"], ["Satuan", "10%"], ["Harga Satuan (Rp)", "16%"], ["Jumlah (Rp)", "17%"]])}
            <tr><td colspan="5" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${rp(x.b)}</b></td></tr></tbody></table>
          <p>Terbilang : <i>${e(rupiahHuruf(x.b))}</i></p>
          ${ttd([null, { atas: "Hormat kami,<br>" + e(t.nama || ""), nama: t.pemilik || "", bawah: t.jabatan || "Pemilik" }])}</section>`; },
      bapb: (p, x) => { const t = p.toko || {}, it = (p.items || []).filter((y) => y.nama);
        return `<section class="lembar-cetak surat">${kopS()}
          ${judul("BERITA ACARA PENERIMAAN BARANG", `900/${KOSONG}/BAPB-GU/${e(SING)}/${KOSONG}/${T}`)}
          <p>Pada hari ini ${p.tanggal ? e(new Date(p.tanggal + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long" })) + " tanggal " + e(tglPanjang(p.tanggal)) : "........ tanggal " + TITIK}, kami yang bertanda tangan di bawah ini telah menerima barang dari ${e(t.nama || TITIK)}${t.alamat ? ", " + e(t.alamat) : ""}, untuk keperluan Sub Kegiatan ${e(subTeks(x))}, dengan rincian sebagai berikut:</p>
          ${tabelRincian(it.map((y) => [eb(y.nama), { v: rp(y.vol), tengah: 1 }, { v: e(y.satuan || ""), tengah: 1 }, { v: "Baik", tengah: 1 }]), [["Nama Barang"], ["Volume", "10%"], ["Satuan", "12%"], ["Keadaan", "14%"]])}</tbody></table>
          <p>Barang tersebut di atas telah diterima dalam keadaan baik, lengkap dan sesuai dengan pesanan. Demikian Berita Acara ini dibuat untuk dapat dipergunakan sebagaimana mestinya.</p>
          ${ttd([{ atas: "Yang Menyerahkan,<br>" + e(t.nama || ""), nama: t.pemilik || "", bawah: t.jabatan || "Pemilik" }, colPj(x.pb, "Yang Menerima,<br>Pengurus Barang")])}
          ${ttd([null, colPj(x.pptk, "Mengetahui,<br>PPTK"), null])}</section>`; },
    };

    // ---------- honor ----------
    const honorDok = {
      daftar: (p, x) => { const or = p.orang || [];
        return `<section class="lembar-cetak surat lanskap">${kopS()}
          ${judul("DAFTAR PENERIMAAN HONORARIUM", null)}
          <table class="tanpa-garis" style="margin:8px 0"><tr><td class="lbl-r">Kegiatan / Acara</td><td class="tt-p">:</td><td>${e(p.acara || TITIK)}</td></tr>
            <tr><td class="lbl-r">Hari / Tanggal</td><td class="tt-p">:</td><td>${p.tglAcara ? e(new Date(p.tglAcara + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long" })) + " / " + e(tglPanjang(p.tglAcara)) : TITIK}${p.tempat ? " · Tempat " + e(p.tempat) : ""}</td></tr>
            <tr><td class="lbl-r">Sub Kegiatan</td><td class="tt-p">:</td><td>${e(((x.k.kode || "") + " " + subTeks(x)).trim())}</td></tr>
            <tr><td class="lbl-r">Kode / Nama Rekening</td><td class="tt-p">:</td><td>${e(p.rekKode || TITIK)} ${e(p.rekNama || "")}</td></tr></table>
          <table class="tabel-surat"><thead><tr><th style="width:3%">No</th><th style="width:16%">Nama</th><th style="width:13%">NIP / Pangkat / Gol</th><th style="width:13%">Jabatan / Peran</th><th style="width:8%">Volume</th><th style="width:9%">Tarif (Rp)</th><th style="width:9%">Jumlah Bruto (Rp)</th><th style="width:8%">PPh 21 (Rp)</th><th style="width:9%">Jumlah Diterima (Rp)</th><th colspan="2">Tanda Tangan</th></tr></thead><tbody>
          ${or.map((o, i) => { const h = hOrang(o); return `<tr style="height:38px"><td class="tengah">${i + 1}.</td><td>${e(o.nama || "")}</td><td>${o.nip ? "NIP. " + e(o.nip) + "<br>" : ""}${e(pangkatGol(o))}</td><td>${e(o.jabatan || "")}${o.peran ? "<br><i>" + e(o.peran) + "</i>" : ""}</td>
            <td class="tengah">${e(angkaV(o.vol))} ${e(o.satuan || "")}</td><td class="angka">${rp(o.tarif)}</td><td class="angka">${rp(h.b)}</td><td class="angka">${h.pph ? rp(h.pph) + `<div class="kecil-ppn">${e(angkaV(o.pph))}%</div>` : "-"}</td><td class="angka">${rp(h.net)}</td>
            <td style="width:6%">${i % 2 === 0 ? i + 1 + "." : ""}</td><td style="width:6%">${i % 2 === 1 ? i + 1 + "." : ""}</td></tr>`; }).join("")}
          <tr><td colspan="6" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${rp(x.b)}</b></td><td class="angka"><b>${rp(x.b - x.net)}</b></td><td class="angka"><b>${rp(x.net)}</b></td><td colspan="2"></td></tr></tbody></table>
          <p>Terbilang : <i>${e(rupiahHuruf(x.b))}</i></p>
          <p class="kanan" style="margin-right:4%">${ttdTahun(p)}</p>
          ${ttd([colPj(x.pa, "Mengetahui / Menyetujui,<br>Pengguna Anggaran"), colPj(x.bend, "Lunas dibayar,<br>Bendahara Pengeluaran"), colPj(x.pptk, "<br>PPTK")])}</section>`; },
      kwitansi: (p, x) => (p.orang || []).filter((o) => o.nama).map((o) => { const h = hOrang(o);
        return kwitansi(p, x, { jml: h.b, pajak: h.pph ? [{ nama: "PPh 21 (" + angkaV(o.pph) + "%)", jml: h.pph }] : [],
          untuk: `Honorarium ${e(o.peran || "Narasumber")} pada ${e(p.acara || TITIK)}${p.tglAcara ? ", tanggal " + e(tglPanjang(p.tglAcara)) : ""} (${e(angkaV(o.vol))} ${e(o.satuan || "")} × Rp ${rp(o.tarif)})`,
          penerima: colOrang(o, "Yang Menerima,") }); }).join(""),
    };

    // ---------- perjalanan dinas ----------
    // Nomor SPT bawaan (contoh SPT Bappeda-Litbang): 000.1.2.3/ (kosong) /Bappeda-Litbang/{kode bidang}/{bulan Romawi}/{tahun}
    const ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
    const NO_SPT = (p) => { const s = p.spt || {}, d = s.tgl || s.tglBerangkat || "", bid = (K.kodeBidang || {})[App.bidangSubKeg(cariKeg(p.kegiatan))] || ". . .";
      return `000.1.2.3/${KOSONG}/${SING}/${bid}/${d ? ROM[Number(d.slice(5, 7)) - 1] : ". . ."}/${T}`; };
    const sptNo = (p) => { const s = p.spt || {}; return e(String(s.no || "").trim() || NO_SPT(p)); };
    // "30 November s/d 01 Desember 2026" / "05 s/d 07 Desember 2026" / "05 Desember 2026"
    const dd = (iso) => iso.slice(8, 10), bt = (iso) => BULAN[Number(iso.slice(5, 7)) - 1];
    const rentangTgl = (s) => { const a = s.tglBerangkat, b = s.tglKembali; if (!a) return TITIK; if (!b || b === a) return `${dd(a)} ${bt(a)} ${a.slice(0, 4)}`;
      return a.slice(0, 7) === b.slice(0, 7) ? `${dd(a)} s/d ${dd(b)} ${bt(b)} ${b.slice(0, 4)}` : a.slice(0, 4) === b.slice(0, 4) ? `${dd(a)} ${bt(a)} s/d ${dd(b)} ${bt(b)} ${b.slice(0, 4)}` : `${dd(a)} ${bt(a)} ${a.slice(0, 4)} s/d ${dd(b)} ${bt(b)} ${b.slice(0, 4)}`; };
    // "Penata Tk.I / III.d"
    const pangkatSpt = (o) => [String(o.pangkat || PANGKAT[o.gol] || "").replace(/Tingkat I\b/, "Tk.I"), String(o.gol || "").replace("/", ".")].filter(Boolean).join(" / ");
    const waktuTeks = (s) => { const n = lamaHari(s); return `${n ? n + " ( " + kap(tb(n)) + " ) Hari" : "........ Hari"} tanggal ${rentangTgl(s)}`; };
    const uraiBiaya = (b) => e(b.uraian || "") + (b.penuh ? ` (30% × Rp ${rp(b.penuh)})` : "");   // b.penuh = tarif hotel sebelum 30%
    const biayaTeks = (b) => `${uraiBiaya(b)}${Number(b.vol) !== 1 || b.satuan ? ` (${e(angkaV(b.vol))} ${e(b.satuan || "")} × Rp ${rp(b.tarif)})` : ""}`;
    /* SPPD: lengkap / blanko (sebagian dikosongkan) / susulan (dicetak di atas lembar blanko: hanya isian yang tadinya kosong).
       Isian yang bisa dikosongkan ditulis lewat v() dengan lebar 0, jadi tata letak ketiga cetakan persis sama. */
    // kelompok isian: no = nomor; tgl = tanggal SPPD, berangkat, kembali; tglS = tanggal tiba & berangkat di tempat tujuan (II–IV); ttd = pejabat tempat tujuan;
    // org = pegawai yang berangkat; isi = maksud, alat angkut, tujuan, lama, akun
    const SPD_MODE = { lengkap: ["Lengkap — semua terisi", []],
      susulL: ["   ↳ Susulan Lengkap — hanya tanda tangan tiba & berangkat", ["ttd"]],
      blanko1: ["Blanko 1 — nomor, tanggal, dan penandatangan tempat tujuan kosong", ["no", "tgl", "tglS", "ttd"]],
      susul1: ["   ↳ Susulan Blanko 1 — semua sekaligus (nomor, tanggal, tanda tangan tiba & berangkat)", ["no", "tgl", "tglS", "ttd"]],
      susul1a: ["   ↳ Susulan Blanko 1 — hanya nomor & tanggal", ["no", "tgl"]],
      susul1b: ["   ↳ Susulan Blanko 1 — hanya tanda tangan tiba & berangkat", ["tglS", "ttd"]],
      blanko2: ["Blanko 2 — kosong semua, termasuk pegawai yang berangkat", ["no", "tgl", "tglS", "ttd", "org", "isi"]],
      susul2: ["   ↳ Susulan Blanko 2 — semua sekaligus", ["no", "tgl", "tglS", "ttd", "org", "isi"]],
      susul2a: ["   ↳ Susulan Blanko 2 — pegawai, tujuan, nomor & tanggal (tanpa tanda tangan tiba & berangkat)", ["no", "tgl", "org", "isi"]],
      susul2b: ["   ↳ Susulan Blanko 2 — hanya tanda tangan tiba & berangkat", ["tglS", "ttd"]] };
    const susulTtd = () => ["susulL", "susul1b", "susul2b"].includes(spdMode);   // hanya lembar II yang dicetak
    const spdSusul = () => /^susul/.test(spdMode);
    const v = (g, teks, titik, batas) => { const kena = SPD_MODE[spdMode][1].includes(g), t = String(teks || "").trim();
      const isi = kena && !spdSusul() ? "" : t || (kena ? "" : titik || ""), kecil = batas && isi.length > batas ? ` style="font-size:${Math.max(55, Math.round((batas / isi.length) * 100))}%"` : "";
      return `<span class="spd-v${kena && spdSusul() ? " spd-isi" : ""}"${kecil}>${isi ? e(isi) : "&nbsp;"}</span>`; };
    // isian panjang (maksud, jabatan): tempatnya tetap sekian baris, hurufnya mengecil bila lebih → letak baris lain tidak pernah bergeser
    const kotak = (g, depan, teks, titik, baris, batas) => { const kena = SPD_MODE[spdMode][1].includes(g), t = String(teks || "").replace(/\s+/g, " ").trim(), isi = kena && !spdSusul() ? "" : t || (kena ? "" : titik);
      const k = isi.length > batas ? Math.max(55, Math.round((depan ? batas / isi.length : Math.sqrt(batas / isi.length)) * 100)) : 0;
      return `<div style="height:${baris}lh">${depan}<span class="${depan ? "" : "spd-blok"}${kena && spdSusul() ? " spd-isi" : ""}"${k ? ` style="font-size:${k}%"` : ""}>${isi ? e(isi) : "&nbsp;"}</span></div>`; };
    const tujuanSpd = (s) => String(s.tujuan || "").split("\n").map((y) => y.trim()).filter(Boolean).join(", ");
    const asalSpd = (s) => e(!s.dari || s.dari.trim() === KOTA ? `${KOTA} - ${KAB}` : s.dari);
    const noSpd = (p, o) => String((o || {}).noSppd || "").trim() || String((p.spt || {}).no || "").trim() || NO_SPT(p);   // nomor SPPD = nomor SPT (form kantor), kecuali diisi sendiri

    // blanko 2 boleh dicetak sebelum pesertanya diketahui
    const orangSpd = (p) => { const ps = (p.peserta || []).filter((o) => o.nama); return ps.length || spdMode !== "blanko2" ? ps : [{}]; };
    const kelasSpd = () => "lembar-cetak surat spd-lembar" + (spdSusul() ? " susulan" : "");
    // tempat tujuan & pejabatnya (SPPD lembar II angka II–V): bawaan dari tujuan & tanggal SPT, bisa diganti di isian
    function singgah(p) {
      const s = p.spt || {}, tj = String(s.tujuan || "").split(p.jenis === "perjadin_dk" ? "," : "\n").map((x) => x.trim()).filter(Boolean), sg = s.singgah || [], satu = tj.length < 2, sehari = s.tglBerangkat && s.tglBerangkat === (s.tglKembali || s.tglBerangkat);
      const L = [0, 1, 2, 3].map((i) => { const b = { tempat: tj[i] || "", tiba: tj[i] && (satu || sehari) ? s.tglBerangkat || "" : "", brkt: tj[i] && (satu || sehari) ? s.tglKembali || s.tglBerangkat || "" : "", jabatan: "", nama: "", nip: "" }, o = sg[i] || {};
        const h = { oto: b }; Object.keys(b).forEach((f) => (h[f] = o[f] || b[f])); return h; });
      L.forEach((x, i) => { x.ke = x.tempat ? (L[i + 1] && L[i + 1].tempat) || s.dari || KOTA : ""; });
      return L;
    }
    // jabatan penandatangan sebagai tulisan biasa (isian "Jabatan" di SPT)
    const jabTt = (x, t) => t.j === "bupati" ? "Bupati " + KAB : t.j === "sekda" ? (t.st ? t.st + " " : "") + "Sekretaris Daerah Kabupaten " + KAB
      : t.j === "lain" ? t.jabatan.trim().split("\n").pop().replace(/,$/, "") || TITIK
      : t.j === "sekban" ? `${t.st ? t.st + " " : ""}Sekretaris ${SING} Kabupaten ${KAB}`
      : t.j === "kabid" ? (t.st ? t.st + " " : "") + String(x.pptk.jabatan || "Kepala Bidang").replace(/\s*(selaku|\/)\s*PPTK.*$/i, "").replace(/^\s*(plt|plh|pj)\b\.?\s*/i, "")
      : `${t.plt ? "Plt. " : ""}Kepala ${SING} Kabupaten ${KAB}`;
    const formatSpt = (p) => ((p.spt || {}).format === "perintah" ? "perintah" : "tugas");
    // format "Yang bertanda tangan di bawah ini … Memberikan tugas kepada" (tabel peserta)
    function sptTugas(p, x) {
      const s = p.spt || {}, tt = ttdOleh(p, x, "spt"), ps = (p.peserta || []).filter((o) => o.nama), br = (a, b) => `<tr><td class="lbl-r">${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`;
      const dasar = String(s.dasar || "").split(/\n+/).map((y) => y.trim()).filter(Boolean);
      const poin = [["Tugas yang diberikan", s.maksud], ["Tempat tujuan", tujuanSpd(s)], ["Waktu pelaksanaan", s.tglBerangkat ? waktuTeks(s) : ""], ["Sumber dana", "Sub Kegiatan " + subTeks(x)]];
      return `<section class="lembar-cetak surat spt-lembar">${kopT(tt)}
        ${judul("SURAT PERINTAH TUGAS", sptNo(p, x))}
        <table class="tanpa-garis daftar-no spt" style="margin-top:12px"><tr><td class="lbl-spt">Dasar</td><td class="tt-p">:</td><td>${dasar.length ? `<table class="tanpa-garis daftar-no">${dasar.map((y, i) => `<tr><td class="no-p">${i + 1}.</td><td>${e(y)}</td></tr>`).join("")}</table>` : TITIK}</td></tr></table>
        <p style="margin:14px 0 2px">Yang bertanda tangan di bawah ini :</p>
        <table class="tanpa-garis daftar-no">${br("Nama", e(tt.nama || TITIK))}${br("NIP.", e(tt.nip || (tt.j === "bupati" ? "-" : TITIK)))}${br("Pangkat/Gol. Ruang", e(tt.pangkatDi || (tt.j === "bupati" ? "-" : TITIK)))}${br("Jabatan", e(jabTt(x, tt)))}</table>
        <p style="margin:14px 0 2px">Memberikan tugas kepada :</p>
        <table class="tabel-surat spt-orang garis-tegak"><thead><tr><th style="width:8%">NO.</th><th style="width:37%">NAMA/NIP.</th><th style="width:22%">PANGKAT/GOL.</th><th style="width:33%">JABATAN</th></tr></thead><tbody>
          ${(ps.length ? ps : [{}, {}]).map((o, i) => `<tr><td class="tengah">${i + 1}.</td><td>${o.nama ? e(o.nama) + "<br>NIP. " + e(o.nip || "-") : "&nbsp;<br>&nbsp;"}</td><td>${o.nama ? e(pangkatSpt(o) || "-") : ""}</td><td>${o.nama ? e(o.jabatan || "-") : ""}</td></tr>`).join("")}</tbody></table>
        <table class="tanpa-garis daftar-no" style="margin-top:12px">${poin.map(([a, b], i) => `<tr><td class="no-p">${i + 1}.</td><td class="lbl-r">${a}</td><td class="tt-p">:</td><td>${e(b || TITIK)}</td></tr>`).join("")}</table>
        <p style="margin-top:14px">Demikian surat tugas ini dibuat untuk dilaksanakan dengan penuh rasa tanggung jawab.</p>
        <table class="ttd-surat tanpa-garis"><tr><td style="width:48%"></td><td style="text-align:left"><table class="tanpa-garis spt-keluar"><tr><td style="width:40%">DIKELUARKAN DI</td><td class="tt-p">:</td><td>${e(KOTA.toUpperCase())}</td></tr><tr><td class="sel-gb">PADA TANGGAL</td><td class="tt-p sel-gb">:</td><td class="sel-gb">${s.tgl ? e(tglPanjang(s.tgl)) : "\u00a0".repeat(26) + T}</td></tr></table>
          <div style="text-align:center;margin-top:6px">${namaTt(tt, "ruang-ttd")}</div></td></tr></table></section>`;
    }
    const pjDok = {
      // format SPT mengikuti contoh Bappeda-Litbang (SPT DES): Dasar & Untuk bernomor, Kepada = Nama / Pangkat/gol. / Nip. / Jabatan
      spt: (p, x) => { if (formatSpt(p) === "tugas") return sptTugas(p, x); const s = p.spt || {}, ps = p.peserta || [], n = lamaHari(s), tt = ttdOleh(p, x, "spt");   // ruang tanda tangan sama dengan SPPD
        const dasar = String(s.dasar || "").split(/\n+/).map((y) => y.trim()).filter(Boolean);
        const untuk = [e(s.maksud || TITIK), `Tempat tujuan ${e(tujuanSpd(s) || TITIK)}.`, `Pelaksanaan Tugas dilaksanakan selama ${n ? n + " ( " + kap(tb(n)) + " ) Hari" : "........ Hari"} tanggal ${rentangTgl(s)}.`,
          `Sumber Dana Sub Kegiatan ${e(subTeks(x))}`];
        const nomor = (arr) => `<table class="tanpa-garis daftar-no">${arr.map((y, i) => `<tr><td class="no-p">${i + 1}.</td><td>${y}</td></tr>`).join("")}</table>`;
        return `<section class="lembar-cetak surat spt-lembar">${kopT(tt)}
          ${judul("SURAT PERINTAH TUGAS", sptNo(p, x))}
          <table class="tanpa-garis daftar-no spt" style="margin-top:12px"><tr><td class="lbl-spt">Dasar</td><td class="tt-p">:</td><td>${dasar.length ? nomor(dasar.map(e)) : TITIK}</td></tr></table>
          <p class="tengah" style="margin:14px 0 8px">MEMERINTAHKAN:</p>
          <table class="tanpa-garis daftar-no spt"><tr><td class="lbl-spt">Kepada</td><td colspan="2"><table class="tanpa-garis" style="width:100%">${ps.map((o, i) => [["Nama", e(o.nama || "")], ["Pangkat/gol.", e(pangkatSpt(o) || "-")], ["Nip.", e(o.nip || "-")], ["Jabatan", e(o.jabatan || "-")]]
              .map(([a, b], j) => `<tr><td class="no-p">${j === 0 ? i + 1 : ""}</td><td style="width:110px">: ${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`).join("")).join("") || "<tr><td>" + TITIK + "</td></tr>"}</table></td></tr></table>
          <table class="tanpa-garis daftar-no spt" style="margin-top:12px"><tr><td class="lbl-spt">Untuk</td><td class="tt-p">:</td><td>${nomor(untuk)}</td></tr></table>
          <p style="margin-top:12px">Surat Tugas ini untuk dilaksanakan dengan penuh tanggung jawab dan menyampaikan laporan Kepada Kepala ${e(SING)} ${e(KAB)}.</p>
          <table class="ttd-surat tanpa-garis"><tr><td style="width:58%"></td><td style="text-align:left">${s.tgl ? e(KOTA) + ", " + e(tglPanjang(s.tgl)) : e(KOTA) + ",&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; " + T}<br>${namaTt(tt, "ruang-ttd")}</td></tr></table></section>`; },
      sppd: (p, x) => { const s = p.spt || {}, n = lamaHari(s), tt = ttdOleh(p, x, "spd"); if (susulTtd()) return "";
        return orangSpd(p).map((o) => `<section class="${kelasSpd()}">${kopT(tt)}
          <table class="tanpa-garis" style="margin-left:auto"><tr><td>Lembar ke</td><td>:</td><td>1 ( Satu )</td></tr><tr><td>Kode No.</td><td>:</td><td>${KOSONG}</td></tr><tr><td>Nomor</td><td>:</td><td style="width:330px">${v("no", noSpd(p, o), "", 52)}</td></tr></table>
          ${judul("SURAT PERINTAH PERJALANAN DINAS (SPPD)", null)}
          <table class="tabel-surat spd"><colgroup><col style="width:5%"><col style="width:42%"><col style="width:22%"><col style="width:31%"></colgroup><tbody>
            <tr><td class="tengah" style="width:5%">1.</td><td style="width:42%">Pengguna Anggaran/Kuasa Pengguna Anggaran</td><td colspan="2">${tt.j === "bupati" ? "Bupati " + e(KAB) : tt.j === "sekda" ? (tt.st ? tt.st + " " : "") + "Sekretaris Daerah Kabupaten " + e(KAB) : tt.j === "lain" ? e(tt.jabatan.trim().split("\n").pop().replace(/,$/, "") || TITIK) : (tt.plt ? "Plt. " : "") + `Kepala ${e(SING)} Kabupaten ${e(KAB)}`}</td></tr>
            <tr><td class="tengah">2.</td><td>Nama/NIP Pegawai yang melaksanakan perjalanan dinas</td><td colspan="2"><b>${v("org", o.nama, "", 46)}</b><br>NIP. ${v("org", o.nip || "-")}</td></tr>
            <tr><td class="tengah">3.</td><td>a. Pangkat dan Golongan<div style="height:3lh">b. Jabatan/Instansi</div>c. Tingkat Biaya Perjalanan Dinas</td><td colspan="2">a. ${v("org", pangkatSpt(o) || "-", "", 50)}${kotak("org", "b. ", (o.jabatan || "-") + " / " + SING, "", 3, 130)}c. ${v("org", o.tingkat || "-")}</td></tr>
            <tr><td class="tengah">4.</td><td>Maksud Perjalanan Dinas</td><td colspan="2">${kotak("isi", "", s.maksud, TITIK, 4, 165)}</td></tr>
            <tr><td class="tengah">5.</td><td>Alat angkut yang dipergunakan</td><td colspan="2">${v("isi", s.angkut, TITIK, 54)}</td></tr>
            <tr><td class="tengah">6.</td><td>a. Tempat berangkat<br>b. Tempat tujuan</td><td colspan="2">a. ${asalSpd(s)}<br>b. ${v("isi", tujuanSpd(s), TITIK, 50)}</td></tr>
            <tr><td class="tengah">7.</td><td>a. Lamanya Perjalanan Dinas<br>b. Tanggal berangkat<br>c. Tanggal harus kembali/tiba di<br>&nbsp;&nbsp;&nbsp;&nbsp;tempat baru *)</td><td colspan="2">a. ${v("isi", n ? n + " ( " + kap(tb(n)).trim() + " ) Hari" : "", TITIK)}<br>b. ${v("tgl", tglPanjang(s.tglBerangkat), tglAtauTitik(""))}<br>c. ${v("tgl", tglPanjang(s.tglKembali), tglAtauTitik(""))}</td></tr>
            <tr><td class="tengah">8.</td><td>Pengikut: Nama</td><td class="tengah" style="width:22%">Tanggal Lahir</td><td class="tengah">Keterangan</td></tr>
            <tr><td></td><td>1.<br>2.<br>3.<br>4.<br>5.</td><td></td><td></td></tr>
            <tr><td class="tengah">9.</td><td>Pembebanan Anggaran<div style="height:2lh">a. SKPD</div>b. Kode Rekening</td><td colspan="2"><br><div style="height:2lh">a. ${e(kop.opd || SING)} Kabupaten ${e(KAB)}</div>b. ${v("isi", p.rekKode, TITIK)}</td></tr>
            <tr><td class="tengah">10.</td><td>Keterangan lain-lain</td><td colspan="2"></td></tr></tbody></table>
          <p style="margin:2px 0 0">*coret yang tidak perlu</p>
          <table class="ttd-surat tanpa-garis"><tr><td style="width:50%"></td><td style="text-align:left">Dikeluarkan di ${e(KOTA)}<br>Tanggal ${v("tgl", tglPanjang(s.tgl), tglAtauTitik(""))}
            <div style="text-align:center">${namaTt(tt, "ruang-ttd")}</div></td></tr></table></section>`).join(""); },
      sppd2: (p, x) => { const s = p.spt || {}, tt1 = ttdOleh(p, x, "spd1");
        // satu tempat tujuan = tiga baris bergaris: tiba / berangkat, tanggal, pejabat
        const blok = (r, b1, b2, b3) => `<tr><td class="tengah" rowspan="3" style="width:5%">${r}</td><td style="width:47%">${b1[0]}</td><td>${b1[1]}</td></tr><tr><td>${b2[0]}</td><td>${b2[1]}</td></tr><tr><td>${b3[0]}</td><td>${b3[1]}</td></tr>`;
        const L = singgah(p);   // yang belum diketahui dikosongkan (tanpa titik-titik) supaya cetak susulan tidak menimpa titik
        const tpt = (x, t) => v(x.oto.tempat ? "isi" : "ttd", t, "", 34), tglS = (x, f) => v(x.oto[f] ? "tglS" : "ttd", tglPanjang(x[f]));   // tempat yang sudah diketahui dari SPT tetap tercetak di blanko
        const pejabat = (x) => `<span class="spd-l">Kepala </span>: ${v("ttd", x.jabatan, "", 32)}<div class="ruang-ttd-kecil"></div><div class="spd-nm" style="text-align:center"><b>${v("ttd", x.nama, "", 40)}</b></div><div class="spd-np" style="text-align:center">NIP. ${v("ttd", x.nip)}</div>`;
        const lb = (t) => `<span class="spd-l">${t} </span>: `;
        const tujuan = (x, r) => blok(r, [`${lb("Tiba di")}${tpt(x, x.tempat)}`, `${lb("Berangkat dari")}${tpt(x, x.tempat)}<br>${lb("Ke")}${tpt(x, x.ke)}`], [`${lb("Pada Tanggal")}${tglS(x, "tiba")}`, `${lb("Pada Tanggal")}${tglS(x, "brkt")}`], [pejabat(x), pejabat(x)]);
        // form SPD: angka II–V = empat tempat tujuan (selalu tercetak), VI = tiba kembali
        return orangSpd(p).map((o) => `<section class="${kelasSpd()}">
          <table class="tabel-surat spd rapat"><colgroup><col style="width:5%"><col style="width:47%"><col style="width:48%"></colgroup><tbody>
            <tr><td></td><td></td><td>I. Berangkat dari<br>${lb("(Tempat kedudukan)")}${asalSpd(s)}<br>${lb("Ke")}${v("isi", tujuanSpd(s), TITIK, 34)}<br>${lb("Pada Tanggal")}${v("tgl", tglPanjang(s.tglBerangkat), tglAtauTitik(""))}<div style="text-align:center">${namaTt(tt1, "ruang-ttd-kecil")}</div></td></tr>
            ${L.map((y, i) => tujuan(y, ["II", "III", "IV", "V"][i])).join("")}
            <tr><td class="tengah" rowspan="3">VI</td><td>${lb("Tiba di")}${asalSpd(s)}</td><td rowspan="3" style="text-align:justify">Telah diperiksa, dengan keterangan bahwa perjalanan tersebut di atas dilakukan atas perintahnya dan semata-mata untuk kepentingan jabatan dalam waktu yang sesingkat-singkatnya</td></tr>
            <tr><td>${lb("Pada Tanggal")}${v("tgl", tglPanjang(s.tglKembali), tglAtauTitik(""))}</td></tr><tr><td><div style="text-align:center">${ttVI(p)}</div></td></tr>
            <tr><td class="tengah">VII</td><td colspan="2">Catatan Lain-lain</td></tr>
            <tr><td class="tengah">VIII</td><td colspan="2" style="text-align:justify">PERHATIAN:<br>Pengguna Anggaran/Kuasa Pengguna Anggaran yang menerbitkan SPPD, pejabat/pegawai/pihak lain yang melakukan perjalanan dinas, para pejabat yang mengesahkan tanggal berangkat/tiba, serta bendahara pengeluaran bertanggung jawab berdasarkan peraturan-peraturan Keuangan Daerah apabila negara menderita rugi akibat kesalahan, kelalaian, dan kealpaannya.</td></tr>
          </tbody></table></section>`).join(""); },
      // satu lembar gabungan semua peserta (kwitansi tetap masing-masing)
      rincian: (p, x) => { const s = p.spt || {}, ps = (p.peserta || []).filter((o) => o.nama), tot = ps.reduce((t, o) => t + totPeserta(o), 0), n = lamaHari(s);
        if (!ps.length) return "";
        const daftarNo = [...new Set(ps.map((o) => noSpd(p, o)))], uang = `<b>Rp. ${rpStrip(tot)}</b>`;
        const brs = (tgl, b, j, k) => `<tr><td class="tengah">${tgl}</td><td>${b}</td><td class="angka">${j}</td><td>${k || ""}</td></tr>`;
        return `<section class="lembar-cetak surat">${kopS()}
          ${judul("RINCIAN BIAYA PERJALANAN DINAS", null)}
          <table class="tanpa-garis" style="margin:8px 0"><tr><td class="lbl-r">LAMPIRAN SPPD NOMOR</td><td class="tt-p">:</td><td>${daftarNo.map(e).join("; ")}</td></tr><tr><td class="lbl-r">TANGGAL</td><td class="tt-p">:</td><td>${s.tgl ? e(tglPanjang(s.tgl)) : KOSONG + KOSONG + T}</td></tr></table>
          <table class="tabel-surat rincian-pd garis-tegak"><thead><tr><th style="width:18%">TANGGAL</th><th>PERINCIAN BIAYA</th><th style="width:16%">JUMLAH</th><th style="width:14%">KET</th></tr></thead><tbody>
          ${brs(rentangTgl(s), `SPT ke ${e(tujuanSpd(s) || TITIK)} ( ${ps.length} ORANG x ${n || "...."} HARI )`, "")}
          ${ps.map((o, i) => brs("", `<b>${i + 1}. ${e(o.nama)}</b>`, "") +
            (o.biaya || []).filter((b) => b.uraian || Number(b.tarif)).map((b) => brs("", `&nbsp;&nbsp;&nbsp;&nbsp;${biayaTeks(b)}`, rp(jmlBaris(b.vol, b.tarif)), b.riil ? "Riil" : "")).join("") +
            (ps.length === 1 ? "" : brs("", `&nbsp;&nbsp;&nbsp;&nbsp;<i>Jumlah ${e(o.nama)}</i>`, `<b>${rp(totPeserta(o))}</b>`))).join("")}
          <tr class="rb-total"><td colspan="2" class="tengah"><b>T o t a l</b></td><td class="angka"><b>${rp(tot)}</b></td><td></td></tr></tbody></table>
          <p class="tengah"><i>${e(rupiahHuruf(tot))}</i></p>
          <table class="tanpa-garis rb-bayar" style="width:100%;break-inside:avoid"><tr><td style="width:42%;text-align:center"><br>Telah Dibayar Sejumlah<br>${uang}<br><br>Bendahara Pengeluaran<div class="ruang-ttd"></div><b><u>${e(x.bend.nama || TITIK)}</u></b><br>NIP. ${e(x.bend.nip || TITIK)}</td>
            <td style="text-align:center">${ttdTahun(p)}<br>Telah Menerima Uang Sebesar<br>${uang}<br><br>Yang Terima
              <table class="tanpa-garis kolom-tetap" style="width:100%;margin-top:4px">${ps.map((o, i) => `<tr style="height:38px"><td class="no-p" style="text-align:left">${i + 1}.</td><td style="text-align:left">${e(o.nama)}${o.nip ? "<br>NIP. " + e(o.nip) : ""}</td><td style="width:36%;text-align:left">: ....................</td></tr>`).join("")}</table></td></tr></table>
          <div style="break-inside:avoid"><p class="tengah rb-rampung" style="margin:10px 0 4px"><b>PERHITUNGAN SPPD RAMPUNG</b></p><table class="tanpa-garis" style="margin:0"><tr><td class="lbl-r">Ditetapkan sejumlah</td><td class="tt-p">:</td><td class="angka">Rp. ${rpStrip(tot)}</td></tr><tr><td class="lbl-r">Yang telah dibayar semula</td><td class="tt-p">:</td><td class="angka">Rp. ${rpStrip(tot)}</td></tr>
            <tr><td class="lbl-r">Sisa Kurang / Lebih</td><td class="tt-p">:</td><td class="angka">Rp. 0</td></tr></table>
          ${ttd([null, colPj(x.pa, "Pejabat Yang Berwenang<br>Pengguna Anggaran")])}</div></section>`; },
      // tidak menginap di hotel → dibayar 30%: satu surat per peserta yang dicentang 30% (format kantor: SURAT KETERANGAN)
      inap30: (p, x) => { const s = p.spt || {}, br = (a, b) => `<tr><td class="lbl-p">${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`;
        return (p.peserta || []).filter((o) => o.nama).map((o) => { const r = (o.biaya || []).filter((b) => b.penuh && Number(b.vol)); if (!r.length) return "";
          const tot = r.reduce((t, b) => t + jmlBaris(b.vol, b.tarif), 0);
          return `<section class="lembar-cetak surat inap-lembar">
          <div class="judul-surat" style="text-decoration:none;margin:20px 0 22px">SURAT KETERANGAN</div>
          <p>Yang bertanda tangan di bawah ini :</p>
          <table class="tanpa-garis data-pihak">${br("Nama", `<b>${e(o.nama)}</b>`)}${br("NIP", e(o.nip || "-"))}${br("Jabatan", e(o.jabatan || "-"))}</table>
          <p>Berdasarkan Surat Perintah Perjalanan Dinas ( SPPD ) tanggal ${s.tgl ? e(tglPanjang(s.tgl)) : KOSONG + KOSONG + T} Nomor : ${e(noSpd(p, o))} dengan ini kami menyatakan dengan sesungguhnya bahwa :</p>
          <ol><li>Biaya Penginapan pegawai di bawah ini yang tidak dapat diperoleh bukti-bukti pengeluarannya meliputi :
            <table class="tabel-surat" style="margin:8px 0"><thead><tr><th style="width:9%">NO</th><th>U R A I A N</th><th style="width:30%">J U M L A H</th></tr></thead><tbody>
            ${r.map((b, i) => `<tr><td class="tengah">${i + 1}</td><td>Hotel<br>Rp. ${rp(b.penuh)} &nbsp;x&nbsp; ${e(angkaV(b.vol))} &nbsp;x&nbsp; 30%</td><td class="angka">Rp. ${rp(jmlBaris(b.vol, b.tarif))}</td></tr>`).join("")}
            <tr><td colspan="2" class="tengah"><b>J U M L A H</b></td><td class="angka"><b>Rp. ${rp(tot)}</b></td></tr></tbody></table></li>
            <li>Jumlah uang tersebut pada angka 1 di atas benar-benar dikeluarkan untuk pelaksanaan perjalanan dinas dimaksud dan penggantian atas sewa hotel yang tidak diambil karena yang bersangkutan tidur di tempat keluarga, dan apabila di kemudian hari terdapat kelebihan atas pembayaran, kami bersedia untuk menyetorkan kelebihan tersebut ke Kas Daerah.</li></ol>
          <p style="margin-top:14px">Demikian pernyataan ini dibuat dengan sebenarnya, untuk dipergunakan sebagaimana mestinya.</p>
          ${ttd([colPj(x.pa, "Mengetahui,<br>Pengguna Anggaran"), colOrang(o, "<br>Yang melakukan Perjalanan Dinas")])}</section>`; }).join(""); },
      riil: (p, x) => { const s = p.spt || {};
        return (p.peserta || []).filter((o) => o.nama && (o.biaya || []).some((b) => b.riil)).map((o) => { const r = (o.biaya || []).filter((b) => b.riil), tot = r.reduce((t, b) => t + jmlBaris(b.vol, b.tarif), 0);
          return `<section class="lembar-cetak surat">
          ${judul("DAFTAR PENGELUARAN RIIL", null)}
          <p>Yang bertanda tangan di bawah ini :</p>
          <table class="tanpa-garis data-pihak"><tr><td class="lbl-p">Nama</td><td class="tt-p">:</td><td>${e(o.nama)}</td></tr><tr><td class="lbl-p">NIP</td><td class="tt-p">:</td><td>${e(o.nip || "-")}</td></tr><tr><td class="lbl-p">Jabatan</td><td class="tt-p">:</td><td>${e(o.jabatan || "-")}</td></tr></table>
          <p>Berdasarkan Surat Perintah Perjalanan Dinas (SPPD) Nomor ${e(noSpd(p, o))} tanggal ${e(tglAtauTitik(s.tgl))}, dengan ini kami menyatakan dengan sesungguhnya bahwa :</p>
          <ol><li>Biaya transport pegawai dan/atau biaya penginapan di bawah ini yang tidak dapat diperoleh bukti-bukti pengeluarannya, meliputi :
            ${tabelRincian(r.map((b) => [biayaTeks(b), { v: rp(jmlBaris(b.vol, b.tarif)), angka: 1 }]), [["Uraian"], ["Jumlah (Rp)", "24%"]])}<tr><td></td><td class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${rp(tot)}</b></td></tr></tbody></table></li>
            <li>Jumlah uang tersebut pada angka 1 di atas benar-benar dikeluarkan untuk pelaksanaan perjalanan dinas dimaksud dan apabila di kemudian hari terdapat kelebihan atas pembayaran, kami bersedia untuk menyetorkan kelebihan tersebut ke Kas Daerah.</li></ol>
          <p>Demikian pernyataan ini kami buat dengan sebenarnya, untuk dipergunakan sebagaimana mestinya.</p>
          ${ttd([colPj(x.pa, "<br>Mengetahui / Menyetujui,<br>Pengguna Anggaran"), colOrang(o, ttdTahun(p) + "<br><br>Pelaksana SPPD,")])}</section>`; }).join(""); },
      // kwitansi perjalanan dinas (format kantor): satu lembar per peserta; pejabat cukup "PPTK" tanpa nama jabatan
      kwitansi: (p, x) => { const s = p.spt || {}, tj = tujuanSpd(s), mk = String(s.maksud || TITIK).trim().replace(/\.$/, "").replace(/^dalam rangka\s*/i, "");
        const grs = "border-top:1px solid #000 !important;border-bottom:1px solid #000 !important;padding:4px 6px 4px 0", nr = 'style="' + grs + '"';
        return (p.peserta || []).filter((o) => o.nama).map((o) => { const jml = totPeserta(o), r = (o.biaya || []).filter((b) => jmlBaris(b.vol, b.tarif));
          return `<section class="lembar-cetak surat kwpd">${kopS()}
          <table class="tanpa-garis kolom-tetap" style="width:100%"><tr><td style="width:34%">No. Kwitansi : ${KOSONG}</td><td style="width:40%;text-align:center">Kode Rekening : ${e(p.rekKode || TITIK)}</td><td style="text-align:right">Tahun Anggaran : ${T}</td></tr></table>
          <div class="judul-surat kwpd-judul">K W I T A N S I</div>
          <table class="tanpa-garis" style="width:100%"><tr><td class="lbl-k">Sudah Terima dari</td><td class="tt-p">:</td><td>Bendahara Pengeluaran ${e(OPD)} Kabupaten ${e(KAB)}</td></tr>
            <tr><td class="lbl-k sel-gab" ${nr}>Sebesar</td><td class="tt-p sel-gab" ${nr}>:</td><td class="sel-gab" ${nr}><b>Rp. ${rpStrip(jml)}</b></td></tr>
            <tr><td class="lbl-k" style="padding-top:14px">Terbilang</td><td class="tt-p" style="padding-top:14px">:</td><td style="padding-top:8px"><div class="kw-kotak"><i>${e(rupiahHuruf(jml))}</i></div></td></tr>
            <tr><td class="lbl-k">Untuk Pembayaran</td><td class="tt-p">:</td><td style="text-align:justify">Biaya Perjalanan Dinas ${p.jenis === "perjadin_dk" ? "Dalam Kota " : ""}Dalam Rangka ${e(mk)}${tj && !mk.toLowerCase().includes(tj.toLowerCase()) ? " ke " + e(tj) : ""}, atas dasar SPT No : ${sptNo(p)}, tanggal ${s.tgl ? e(tglPanjang(s.tgl)) : KOSONG + KOSONG + T}, dengan rincian :
              <table class="tanpa-garis kolom-tetap" style="width:100%;margin-top:8px">${r.map((b, i) => `<tr><td class="no-p">${i + 1}.</td><td style="text-align:left">${biayaTeks(b)}</td><td style="width:40px">Rp.</td><td class="angka" style="width:100px;text-align:right">${rp(jmlBaris(b.vol, b.tarif))}</td></tr>`).join("")}</table></td></tr></table>
          ${ttd([null, colOrang(o, ttdTahun(p) + "<br>Yang Terima,")])}
          <p style="margin-top:16px">LUNAS BAYAR :</p>
          ${ttd([colPj(x.pa, "Mengetahui :<br>Pengguna Anggaran"), colPj(x.pptk, "<br>PPTK"), colPj(x.bend, "<br>Bendahara Pengeluaran")], "kwpd-ttd")}</section>`; }).join(""); },
      laporan: (p, x) => { const s = p.spt || {}, ps = (p.peserta || []).filter((o) => o.nama), L = lapPd(p, x), titik3 = Array(3).fill(".".repeat(120)).join("<br>");
        const isi = (t) => { const a = String(t || "").split(/\n+/).filter((y) => y.trim()); return a.length ? a.map((y) => `<p style="margin:0 0 5px">${e(y)}</p>`).join("") : titik3; };
        const bab = (r, j, t) => `<p class="lap-bab" style="margin:12px 0 4px"><b>${r}&nbsp;&nbsp;${j}</b></p>${t == null ? "" : `<div style="margin-left:26px">${isi(t)}</div>`}`;
        const sub = (h, j, t) => `<div style="margin-left:26px"><p style="margin:6px 0 2px">${h}.&nbsp;&nbsp;${j}</p><div style="margin-left:22px">${isi(t)}</div></div>`;
        return `<section class="lembar-cetak surat lap-pd">
          <div class="judul-surat" style="text-decoration:none;margin:10px 0 18px">LAPORAN PERJALANAN DINAS</div>
          ${bab("I.", "Pendahuluan")}${sub("A", "Latar Belakang", L.lapLatar)}${sub("B", "Landasan Hukum", L.lapHukum)}${sub("C", "Maksud Tujuan / Tempat Kegiatan", L.lapMaksud)}${sub("D", "Pejabat yang ditemui", L.lapPejabat)}
          ${bab("II.", "Kegiatan Yang Dilaksanakan", L.lapKegiatan)}${bab("III.", "Hasil yang dicapai", s.hasil)}${bab("IV.", "Kesimpulan Dan Saran", L.lapSimpul)}${bab("V.", "Penutup", L.lapTutup)}
          <div style="break-inside:avoid"><p class="kanan" style="margin:14px 4% 10px 0">${s.tglKembali ? e(KOTA) + ", " + e(tglPanjang(s.tglKembali)) : ttdTahun(p)}</p>
          <p style="margin-bottom:4px">Yang Melaksanakan Perjalanan Dinas :</p>
          <table class="tanpa-garis" style="width:100%"><tr><td class="no-p"></td><td style="width:50%">NAMA</td><td>TANDA TANGAN</td></tr>
          ${(ps.length ? ps : [{}, {}, {}]).map((o, i) => `<tr style="height:38px"><td class="no-p">${i + 1}.</td><td>${o.nama ? e(o.nama) + (o.nip ? "<br>NIP. " + e(o.nip) : "") : TITIK}</td><td>: ....................................</td></tr>`).join("")}</table></div></section>`; },
    };
    // isian Laporan Perjalanan Dinas: yang belum diketik diisi otomatis dari SPT, peserta, dan pejabat di SPPD lembar II
    function lapOto(p, x) {
      const s = p.spt || {}, tj = tujuanSpd(s), mk = String(s.maksud || "").trim().replace(/\.$/, "");
      const pj = singgah(p).filter((y) => y.nama).map((y) => y.nama + (y.jabatan ? " (Kepala " + y.jabatan.replace(/^kepala\s*/i, "") + ")" : ""));
      return { lapLatar: mk ? `Perjalanan dinas ini dilaksanakan ${/^dalam rangka/i.test(mk) ? "" : "untuk "}${/^[A-Z][a-z]/.test(mk) ? mk[0].toLowerCase() + mk.slice(1) : mk}, sebagai bagian dari pelaksanaan Sub Kegiatan ${subTeks(x)}.` : "",
        lapHukum: [].concat(String(s.dasar || "").split(/\n+/).map((y) => y.trim()).filter(Boolean), `Surat Perintah Tugas Nomor ${String(s.no || "").trim() || NO_SPT(p)}${s.tgl ? " tanggal " + tglPanjang(s.tgl) : ""}`).join("\n"),
        lapMaksud: [mk, tj ? `Tempat kegiatan: ${tj}, selama ${lamaHari(s)} hari tanggal ${rentangTgl(s)}` : ""].filter(Boolean).join("\n"),
        lapPejabat: pj.join("\n"), lapKegiatan: "", lapSimpul: "", lapTutup: "Demikian laporan perjalanan dinas ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya." };
    }
    function lapPd(p, x) { const b = lapOto(p, x), s = p.spt || {}; Object.keys(b).forEach((f) => { if (String(s[f] || "").trim()) b[f] = s[f]; }); return b; }
    // ---------- meterai ----------
    const materaiDok = Object.assign({}, tokoDok, {
      kwitansi: (p, x) => { const t = p.toko || {}, it = (p.items || []).filter((y) => Number(y.vol));
        const rinci = it.map((y) => `${e(y.nama || "Meterai")} sebanyak ${e(angkaV(y.vol))} ${e(y.satuan || "lembar")}`).join(", ");
        return kwitansi(p, x, { jml: x.b, pajak: x.pj, no: p.noKwitansi, untuk: `Biaya ${e(jenisDariRek(p.rekKode || ""))} Berupa : ${e(p.uraian || "Belanja Meterai")}${rinci ? " (" + rinci + ")" : ""}${t.nama ? ", Melalui " + e(t.nama) : ""}${t.pemilik ? " Sdr. " + e(t.pemilik) : ""}${Dana.rujukan(p)}`,
          penerima: { atas: "Yang Menerima,<br>" + e(t.nama || ""), nama: t.pemilik || "", bawah: t.jabatan || "" } }); },
    });
    // ---------- perjalanan dinas dalam kota ----------
    const pjDkDok = Object.assign({}, pjDok, {
      daftar: (p, x) => { const s = p.spt || {}, ps = (p.peserta || []).filter((o) => o.nama);
        return `<section class="lembar-cetak surat">${kopS()}
          ${judul("DAFTAR PENERIMAAN BIAYA PERJALANAN DINAS DALAM KOTA", null)}
          <table class="tanpa-garis" style="margin:8px 0"><tr><td class="lbl-r">Dasar</td><td class="tt-p">:</td><td>Surat Perintah Tugas Nomor ${sptNo(p)}</td></tr>
            <tr><td class="lbl-r">Maksud</td><td class="tt-p">:</td><td>${e(s.maksud || TITIK)}</td></tr>
            <tr><td class="lbl-r">Tempat / Waktu</td><td class="tt-p">:</td><td>${e(s.tujuan || TITIK)} / ${waktuTeks(s)}</td></tr>
            <tr><td class="lbl-r">Sub Kegiatan</td><td class="tt-p">:</td><td>${e(((x.k.kode || "") + " " + subTeks(x)).trim())}</td></tr>
            <tr><td class="lbl-r">Kode / Nama Rekening</td><td class="tt-p">:</td><td>${e(p.rekKode || TITIK)} ${e(p.rekNama || "")}</td></tr></table>
          <table class="tabel-surat"><thead><tr><th style="width:4%">No</th><th style="width:24%">Nama / NIP</th><th style="width:13%">Pangkat / Gol</th><th>Rincian Biaya</th><th style="width:14%">Jumlah (Rp)</th><th colspan="2" style="width:20%">Tanda Tangan</th></tr></thead><tbody>
          ${ps.map((o, i) => `<tr style="height:38px"><td class="tengah">${i + 1}.</td><td>${e(o.nama)}${o.nip ? "<br>NIP. " + e(o.nip) : ""}</td><td>${e(pangkatSpt(o) || "-")}</td>
            <td>${(o.biaya || []).filter((b) => b.uraian || Number(b.tarif)).map(biayaTeks).join("<br>")}</td><td class="angka">${rp(totPeserta(o))}</td>
            <td style="width:10%">${i % 2 === 0 ? i + 1 + "." : ""}</td><td style="width:10%">${i % 2 === 1 ? i + 1 + "." : ""}</td></tr>`).join("")}
          <tr><td colspan="4" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${rp(x.b)}</b></td><td colspan="2"></td></tr></tbody></table>
          <p>Terbilang : <i>${e(rupiahHuruf(x.b))}</i></p>
          <p class="kanan" style="margin-right:4%">${ttdTahun(p)}</p>
          ${ttd([colPj(x.pa, "Mengetahui / Menyetujui,<br>Pengguna Anggaran"), colPj(x.bend, "Lunas dibayar,<br>Bendahara Pengeluaran"), colPj(x.pptk, "<br>PPTK")])}</section>`; },
    });
    function pasangDana() { [tokoDok, materaiDok, honorDok, pjDok, pjDkDok].forEach((D) => Object.assign(D, Dana.dok)); }
    pasangDana();
    const DOKUMEN = { toko: tokoDok, materai: materaiDok, honor: honorDok, perjadin: pjDok, perjadin_dk: pjDkDok };

    // =====================================================================
    //  DETAIL
    // =====================================================================
    function periksa(p, x) {
      const a = [];
      const kurangPj = [[x.pa, "Pengguna Anggaran"], [x.pptk, "PPTK sub-kegiatan ini"], [x.bend, "Bendahara Pengeluaran"]].concat(tokoLike(p) && ["bapb", "bast1", "bast2"].some((kd) => dokAktif(p.jenis, kd)) ? [[x.pb, "Pengurus Barang"]] : []).filter(([o]) => !o.nama).map((y) => y[1]);
      if (kurangPj.length) a.push(`Penandatangan belum ada: ${kurangPj.join(", ")} (menu <a href="#/spj-penandatangan">Penandatangan</a>).`);
      if (!p.rekKode) a.push("Kode rekening belanja belum diisi.");
      if (!x.b) a.push("Jumlah uang masih 0.");
      if (PJ) { const r = rekPd(p.jenis, x.k, p.tanggal); if (r.adaDpa && !r.ada) a.push(`Rekening <b>${e(r.nama)}</b> tidak ada di DPA sub-kegiatan ini.`);
        else if (p.rekKode && p.rekKode !== r.kode) a.push("Rekening berkas ini berbeda dengan DPA — klik <b>Samakan dengan DPA</b>.");
        if (r.ada && pakaiPd(p.kegiatan, r.kode, p.id) + x.b > r.pagu) a.push(`Melebihi pagu DPA rekening ini sebesar <b>Rp ${rp(pakaiPd(p.kegiatan, r.kode, p.id) + x.b - r.pagu)}</b>.`); }
      if (tokoLike(p) && !(p.toko || {}).nama) a.push("Nama toko / penyedia belum diisi.");
      if (p.jenis === "materai") { const st = stokMt(p); if (!st.beli) a.push("Jumlah lembar meterai yang dibeli masih 0.");
        const r = dpaMt(p.kegiatan, p.tanggal, p.id, x.b); if (r.adaDpa && !r.ada) a.push("Meterai <b>tidak dianggarkan</b> di DPA sub-kegiatan ini."); else if (r.ada && p.rekKode && p.rekKode !== r.kode) a.push("Rekening berkas ini berbeda dengan DPA — klik <b>Samakan dengan DPA</b>.");
        if (r.ada && r.sisa < 0) a.push(`Melebihi pagu DPA meterai sebesar <b>Rp ${rp(-r.sisa)}</b>.`);
        if (st.sisa < 0) a.push(`Meterai dipakai (${angkaV(st.pakai)}) lebih banyak dari yang tersedia (${angkaV(st.ada)}).`); }
      if (p.jenis === "honor") { if (!(p.orang || []).length) a.push("Belum ada penerima honor."); (p.orang || []).forEach((o, i) => { if (!o.nama) a.push(`Nama penerima ke-${i + 1} belum diisi.`); }); }
      if (isPj(p)) { const s = p.spt || {}; if (!(p.peserta || []).length) a.push("Belum ada peserta perjalanan dinas.");
        if (!s.maksud) a.push("Maksud perjalanan dinas belum diisi."); if (!s.tujuan) a.push("Tempat tujuan belum diisi."); if (!lamaHari(s)) a.push("Tanggal berangkat / kembali belum benar.");
        (p.peserta || []).forEach((o) => { if (!totPeserta(o)) a.push(`Rincian biaya <b>${e(o.nama || "peserta")}</b> masih 0.`); }); }
      if (isPj(p)) { const tt = ttdOleh(p, x, "spt"), sama = (o) => (o.nip && x.pa.nip ? o.nip === x.pa.nip : o.nama && o.nama === x.pa.nama);
        if (tt.j === "kepala" && (p.peserta || []).some(sama)) a.push("<b>Kepala Badan ikut berangkat</b>, jadi SPT-nya biasanya ditandatangani <b>Sekretaris Daerah</b> atau <b>Bupati</b>. Pilih di tab <b>1. Surat Tugas</b> → Penandatangan SPT.");
        [["spt", "SPT"], ["spd", "SPPD"], ["spd1", "SPPD angka I"]].forEach(([bg, l]) => { const t = ttdOleh(p, x, bg); if (!t.nama && !["kepala", "kabid"].includes(t.j)) a.push(`Nama penandatangan ${l} (${TT_PILIH[t.j]}) belum diisi.`); if (t.j === "lain" && !t.jabatan.trim()) a.push(`Jabatan penandatangan ${l} belum diisi.`); if (t.kopJ === "setda" && !t.alamat) a.push(`Alamat di kop Sekretariat Daerah (${l}) belum diisi.`); }); }

      if (p.status === "Sudah dibayar" && !p.tanggal) a.push("Status <b>Sudah dibayar</b> tetapi tanggal dibayar kosong — belum masuk Laporan SPJ Bulanan.");
      return a.length ? a : ["Semua isian sudah lengkap."];
    }
    function rekPdHtml(p, k) {
      const r = rekPd(p.jenis, k, p.tanggal), beda = p.rekKode !== r.kode;
      return `<label class="lebar">Rekening belanja <input value="${e(((p.rekKode || "") + " " + (p.rekNama || "")).trim())}" readonly tabindex="-1" style="background:#f1f3f5"></label>
        ${beda && bisaTulis ? `<div class="lebar" style="grid-column:1/-1"><button type="button" class="tombol kecil-btn" data-samakan-rek>Samakan dengan DPA: ${e(r.kode)} ${e(r.nama)}</button></div>` : ""}
        <div class="kecil" style="grid-column:1/-1">${r.ada ? `Pagu DPA <b>Rp ${rp(r.pagu)}</b> · berkas lain Rp ${rp(pakaiPd(p.kegiatan, r.kode, p.id))} · berkas ini Rp <span data-h="rk:ini"></span> · sisa <b>Rp <span data-h="rk:sisa"></span></b>`
          : r.adaDpa ? "⚠ Rekening ini tidak dianggarkan di DPA sub-kegiatan ini." : "DPA sub-kegiatan ini belum diunggah, jadi pagu belum bisa ditampilkan."}</div>`;
    }
    function gambarDetail(p) {
      const x = konteks(p), mati = bisaTulis ? "" : " disabled", k = x.k, J = JENIS[p.jenis] || JENIS.toko;
      const rekList = rekDpa(k);
      const inp = (key, label, o) => { o = o || {}; const v = p[key]; return `<label${o.lebar ? ' class="lebar"' : ""}>${label} <input data-isi="${key}"${o.tipe ? ` type="${o.tipe}"` : ""} value="${e(v == null ? "" : v)}"${o.ph ? ` placeholder="${e(o.ph)}"` : ""}${o.list ? ` list="${o.list}"` : ""}${mati}></label>`; };
      const inpS = (key, label, o) => { o = o || {}; const v = (p.spt || {})[key] || o.oto; return `<label${o.lebar ? ' class="lebar"' : ""}>${label} ${o.area ? `<textarea data-spt="${key}"${o.oto != null ? ` data-oto="${e(o.oto)}"` : ""} rows="${o.area}"${o.ph ? ` placeholder="${e(o.ph)}"` : ""}${mati}>${e(v || "")}</textarea>` : `<input data-spt="${key}"${o.oto != null ? ` data-oto="${e(o.oto)}"` : ""}${o.tipe ? ` type="${o.tipe}"` : ""} value="${e(v == null ? "" : v)}"${o.ph ? ` placeholder="${e(o.ph)}"` : ""}${o.list ? ` list="${o.list}"` : ""}${mati}>`}</label>`; };
      const opsiPg = `<option value="">＋ pilih pegawai…</option>` + pegawaiAktif(p.tanggal).map((g) => `<option value="${e(g.id)}">${e(g.nama)}${g.golongan ? " (" + e(g.golongan) + ")" : ""}</option>`).join("");
      // pilih pegawai dengan pencarian: ketik nama / NIP / jabatan, lalu klik namanya (select tersembunyi = pilihan yang diproses)
      const pilihPg = (ke) => `<span class="pilih-pg"><input type="search" class="cari-pg" placeholder="🔍 Ketik nama / NIP pegawai, lalu klik namanya…" autocomplete="off"><select class="tambah-pg" data-ke="${ke}" hidden>${opsiPg}</select><span class="hasil-pg" hidden></span></span>`;
      const cekDok = (kd) => `<label><input type="checkbox" class="pilih-dok-cek" data-dok="${kd}"${dokAktif(p.jenis, kd) ? " checked" : ""}> Cetak ${e((DOK[p.jenis].find((y) => y[0] === kd) || [])[1])}</label>`;
      const danaHtml = (no) => Dana.form(p, no, `<div class="pilih-dok">${DANA.map(([kd]) => cekDok(kd)).join("")}</div>`);
      let bagian3 = "";
      if (tokoLike(p)) {
        const t = p.toko || {}, tokoLain = [...new Map(guSemua.filter((y) => tokoLike(y) && y.toko && y.toko.nama).map((y) => [y.toko.nama, y.toko])).values()];
        const baris = (p.items || []).map((it, i) => `<tr><td class="tengah">${i + 1}</td><td><input data-it="${i}:nama" value="${e(it.nama || "")}" style="width:100%;min-width:220px"${mati}></td><td><input data-it="${i}:vol" inputmode="decimal" value="${e(angkaV(it.vol))}" style="width:70px;text-align:right"${mati}></td>
          <td><input data-it="${i}:satuan" value="${e(it.satuan || "")}" style="width:80px"${mati}></td><td><input data-it="${i}:harga" inputmode="numeric" value="${e(rpV(it.harga))}" style="width:120px;text-align:right"${mati}></td><td class="angka" data-h="it:${i}"></td>
          <td>${bisaTulis ? `<button type="button" class="tombol kecil-btn bahaya" data-hapus-it="${i}" title="Hapus baris">✕</button>` : ""}</td></tr>`).join("");
        const barisPj = (p.pajak || []).map((t2, i) => `<tr><td><input data-pj="${i}" data-f="nama" value="${e(t2.nama)}" style="width:100%"${mati}></td><td><input data-pj="${i}" data-f="tarif" inputmode="decimal" value="${String(t2.tarif).replace(".", ",")}" style="width:70px;text-align:right"${mati}> %</td>
          <td><select data-pj="${i}" data-f="dasar"${mati}><option value="bruto"${t2.dasar !== "dpp" ? " selected" : ""}>dari nilai bruto</option><option value="dpp"${t2.dasar === "dpp" ? " selected" : ""}>dari DPP (nilai × 100/111)</option></select></td>
          <td class="angka" data-h="pj:${i}"></td><td>${bisaTulis ? `<button type="button" class="tombol kecil-btn bahaya" data-hapus-pj="${i}" title="Hapus pajak ini">✕</button>` : ""}</td></tr>`).join("");
        bagian3 = `<details open><summary><b>3. ${p.jenis === "materai" ? "Tempat beli & jumlah meterai" : "Toko / penyedia & rincian belanja"}</b></summary><div class="form-spj">
            <label>Nama toko / penyedia <input data-toko="nama" list="spjgu-toko" value="${e(t.nama || "")}"${mati}></label><label>Nama pemilik / penerima <input data-toko="pemilik" value="${e(t.pemilik || "")}"${mati}></label>
            <label>Jabatan penerima <input data-toko="jabatan" value="${e(t.jabatan || "")}" placeholder="Pemilik"${mati}></label><label>Alamat <input data-toko="alamat" value="${e(t.alamat || "")}"${mati}></label><label>NPWP (bila ada) <input data-toko="npwp" value="${e(t.npwp || "")}"${mati}></label>
            <datalist id="spjgu-toko">${tokoLain.map((y) => `<option value="${e(y.nama)}">${e(y.alamat || "")}</option>`).join("")}</datalist></div>
          <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Nama barang / jasa</th><th>Volume</th><th>Satuan</th><th class="angka">Harga satuan (Rp)</th><th class="angka">Jumlah (Rp)</th><th></th></tr></thead><tbody>${baris}</tbody>
            <tfoot><tr class="total"><td></td><td colspan="4">Jumlah (bruto)</td><td class="angka" data-h="tot:b"></td><td></td></tr></tfoot></table></div>
          ${bisaTulis ? '<div class="baris-alat" style="margin:6px 0"><button type="button" class="tombol kecil-btn" data-tambah-it>＋ Tambah barang / jasa</button></div>' : ""}
          <p class="kecil" style="margin:8px 0 4px"><b>Pajak</b> (isi bila dipungut bendahara; harga dianggap sudah termasuk PPN):</p>
          <div class="tabel-bungkus"><table><thead><tr><th>Pajak</th><th>Tarif</th><th>Dasar</th><th class="angka">Jumlah (Rp)</th><th></th></tr></thead><tbody>${barisPj || '<tr><td colspan="5" class="kosong">Tanpa potongan pajak.</td></tr>'}</tbody>
            <tfoot><tr class="total"><td colspan="3">Jumlah diterima toko</td><td class="angka" data-h="tot:net"></td><td></td></tr></tfoot></table></div>
          ${bisaTulis ? `<div class="baris-alat" style="margin:6px 0"><span class="kecil">Tambah pajak:</span>${PRESET.map((t2, i) => `<button type="button" class="tombol kecil-btn" data-tambah-pj="${i}">＋ ${e(t2[0])}</button>`).join("")}<button type="button" class="tombol kecil-btn" data-tambah-pj="-1">＋ Lainnya</button></div>` : ""}</details>`;
        if (p.jenis === "materai") {
          const bPk = (p.pakai || []).map((y, i) => `<tr><td class="tengah">${i + 1}</td><td><input type="date" data-pk="${i}:tgl" value="${e(y.tgl || "")}"${mati}></td><td><input data-pk="${i}:dok" value="${e(y.dok || "")}" style="width:100%;min-width:240px" placeholder="mis. Kwitansi SPJ LS Termin 2 / Kontrak …"${mati}></td>
            <td><input data-pk="${i}:jml" inputmode="decimal" value="${e(angkaV(y.jml))}" style="width:60px;text-align:right"${mati}></td><td><input data-pk="${i}:ket" value="${e(y.ket || "")}" style="width:100%;min-width:120px"${mati}></td>
            <td>${bisaTulis ? `<button type="button" class="tombol kecil-btn bahaya" data-hapus-pk="${i}" title="Hapus baris">✕</button>` : ""}</td></tr>`).join("");
          bagian3 += `<p class="kecil" style="margin:4px 0" data-mt-dpa></p><p class="kecil" style="margin:4px 0">Pembelian meterai di Kantor Pos umumnya <b>tidak dipotong pajak</b> (PPN / PPh 22). Bila e-Meterai dibeli lewat distributor dengan biaya layanan, tambahkan barisnya di tabel atas.</p>
          <details><summary><b>4. Catatan pemakaian meterai</b> — boleh dilewati, tidak ikut dicetak; hanya untuk Kartu stok meterai</summary>
            <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Tanggal</th><th>Dokumen / keperluan yang dibubuhi meterai</th><th>Jumlah</th><th>Keterangan</th><th></th></tr></thead>
              <tbody>${bPk || '<tr><td colspan="6" class="kosong">Belum ada catatan penggunaan.</td></tr>'}</tbody></table></div>
            ${bisaTulis ? '<div class="baris-alat" style="margin:6px 0"><button type="button" class="tombol kecil-btn" data-tambah-pk>＋ Catat penggunaan meterai</button></div>' : ""}
            <p class="kecil">Sisa pembelian sebelumnya <b data-h="pk:awal"></b> + dibeli <b data-h="pk:beli"></b> = tersedia <b data-h="pk:ada"></b> lembar · dipakai <b data-h="pk:pakai"></b> lembar · <b>sisa <span data-h="pk:sisa"></span> lembar</b></p></details>`;
        }
      }
      if (p.jenis === "honor") {
        const baris = (p.orang || []).map((o, i) => `<tr><td class="tengah">${i + 1}</td><td><input data-or="${i}:nama" value="${e(o.nama || "")}" style="width:100%;min-width:170px"${o.pegawai ? ' readonly title="Dari Daftar Pegawai"' : ""}${mati}></td><td><input data-or="${i}:nip" value="${e(o.nip || "")}" style="width:150px"${o.pegawai ? ' readonly title="Dari Daftar Pegawai"' : ""}${mati}></td>
          <td><input data-or="${i}:gol" value="${e(o.gol || "")}" style="width:70px" placeholder="III/b"${mati}></td><td><input data-or="${i}:jabatan" value="${e(o.jabatan || "")}" style="width:100%;min-width:140px"${mati}></td>
          <td><input data-or="${i}:peran" list="spjgu-peran" value="${e(o.peran || "")}" style="width:110px"${mati}></td><td><input data-or="${i}:vol" inputmode="decimal" value="${e(angkaV(o.vol))}" style="width:55px;text-align:right"${mati}></td>
          <td><input data-or="${i}:satuan" list="spjgu-sat" value="${e(o.satuan || "")}" style="width:60px"${mati}></td><td><input data-or="${i}:tarif" inputmode="numeric" value="${e(rpV(o.tarif))}" style="width:100px;text-align:right"${mati}></td>
          <td class="angka" data-h="or:${i}:b"></td><td><input data-or="${i}:pph" inputmode="decimal" value="${e(String(o.pph == null ? "" : o.pph).replace(".", ","))}" style="width:45px;text-align:right"${mati}> %</td><td class="angka" data-h="or:${i}:pph"></td><td class="angka" data-h="or:${i}:net"></td>
          <td>${bisaTulis ? `<button type="button" class="tombol kecil-btn bahaya" data-hapus-or="${i}" title="Hapus orang ini">✕</button>` : ""}</td></tr>`).join("");
        bagian3 = `<details open><summary><b>3. Acara & penerima honorarium</b></summary><div class="form-spj">
            ${inp("acara", "Nama kegiatan / acara", { ph: "Rapat Koordinasi Penyusunan RKPD " + (T + 1), lebar: 1 })}${inp("tglAcara", "Tanggal acara", { tipe: "date" })}${inp("tempat", "Tempat")}</div>
          ${bisaTulis ? `<div class="baris-alat" style="margin:6px 0">${pilihPg("orang")}<button type="button" class="tombol kecil-btn" data-tambah-or>＋ Ketik manual (narasumber luar)</button></div>` : ""}
          <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Nama</th><th>NIP</th><th>Gol</th><th>Jabatan / instansi</th><th>Peran</th><th>Volume</th><th>Satuan</th><th class="angka">Tarif (Rp)</th><th class="angka">Bruto (Rp)</th><th>PPh 21</th><th class="angka">PPh (Rp)</th><th class="angka">Diterima (Rp)</th><th></th></tr></thead>
            <tbody>${baris || '<tr><td colspan="14" class="kosong">Belum ada penerima. Pilih pegawai atau ketik manual.</td></tr>'}</tbody>
            <tfoot><tr class="total"><td></td><td colspan="8">Jumlah</td><td class="angka" data-h="tot:b"></td><td></td><td class="angka" data-h="tot:pj"></td><td class="angka" data-h="tot:net"></td><td></td></tr></tfoot></table></div>
          <p class="kecil">PPh 21 bawaan: PNS golongan IV 15%, III 5%, I–II 0%; selain PNS 5% — bisa diubah per orang. Tarif mengikuti Standar Biaya (SSH) daerah.</p>
          <datalist id="spjgu-peran"><option value="Narasumber"><option value="Moderator"><option value="Pembawa Acara"><option value="Panitia"><option value="Notulen"><option value="Tim Pelaksana"></datalist>
          <datalist id="spjgu-sat"><option value="OJ"><option value="OK"><option value="OH"><option value="OB"><option value="Kali"></datalist></details>`;
      }
      if (isPj(p)) {
        const s = p.spt || {}, n = lamaHari(s), RP = rinciPd(p.jenis, k, p.tanggal);
        const blokPs = (p.peserta || []).map((o, i) => `<div class="kartu-ps"><div class="baris-alat" style="margin:0 0 4px"><b>${i + 1}. ${e(o.nama || "")}</b><span class="kecil">${e(o.nip ? "NIP. " + o.nip : "")}</span><span style="flex:1"></span>
            ${bisaTulis ? `<button type="button" class="tombol kecil-btn bahaya" data-hapus-ps="${i}">✕ Hapus peserta</button>` : ""}</div>
          <div class="form-spj" style="margin:0"><label>Golongan <input data-ps="${i}:gol" value="${e(o.gol || "")}"${mati}></label><label>Jabatan <input data-ps="${i}:jabatan" value="${e(o.jabatan || "")}"${mati}></label></div>
          <div class="tabel-bungkus"><table><thead><tr><th>Rincian biaya</th><th>Volume</th><th>Satuan</th><th class="angka">Tarif (Rp)</th><th class="angka">Jumlah (Rp)</th><th title="Masuk Daftar Pengeluaran Riil (tanpa bukti)">Riil</th><th></th></tr></thead><tbody>
            ${(o.biaya || []).map((b, j) => `<tr><td><input data-by="${i}:${j}:uraian" value="${e(b.uraian || "")}" style="width:100%;min-width:180px"${mati}>${/penginapan/i.test(b.uraian || "") ? `<label class="kecil" style="display:inline-flex;gap:4px;align-items:center" title="Tidak menginap di hotel: dibayar 30% dari tarif hotel"><input type="checkbox" class="inap-30" data-ke="${i}:${j}"${b.penuh ? " checked" : ""}${mati}> 30% (tidak menginap di hotel)${b.penuh ? ` — dari Rp ${rp(b.penuh)}` : ""}</label>` : ""}</td><td><input data-by="${i}:${j}:vol" inputmode="decimal" value="${e(angkaV(b.vol))}" style="width:55px;text-align:right"${mati}></td>
              <td><input data-by="${i}:${j}:satuan" value="${e(b.satuan || "")}" style="width:70px"${mati}></td><td><input data-by="${i}:${j}:tarif" inputmode="numeric" value="${e(rpV(b.tarif))}" style="width:110px;text-align:right"${mati}></td>
              <td class="angka" data-h="by:${i}:${j}"></td><td class="tengah"><input type="checkbox" data-by="${i}:${j}:riil"${b.riil ? " checked" : ""}${mati}></td>
              <td>${bisaTulis ? `<button type="button" class="tombol kecil-btn bahaya" data-hapus-by="${i}:${j}" title="Hapus baris">✕</button>` : ""}</td></tr>`).join("")}</tbody>
            <tfoot><tr class="total"><td colspan="4">Jumlah ${e(o.nama || "")}</td><td class="angka" data-h="ps:${i}"></td><td colspan="2"></td></tr></tfoot></table></div>
          ${bisaTulis ? `<div class="baris-alat" style="margin:4px 0 0"><select class="tambah-by" data-ke="${i}" title="Biaya tambahan khusus peserta ini"><option value="">＋ Tambah biaya…</option>${BIAYA_LAIN.map((x, z) => `<option value="${z}">${e(x[0] || "Biaya lain (ketik sendiri)")}</option>`).join("")}</select>${RP.pilih.length ? `<select class="ambil-dpa" data-ke="${i}" style="max-width:420px"><option value="">＋ ambil dari DPA…</option>${RP.pilih.map((x, z) => `<option value="${z}">${e(x.uraian)} — Rp ${rp(x.h)}${x.lain ? " (DPA sub-kegiatan lain)" : ""}</option>`).join("")}</select>` : ""}${i === 0 && (p.peserta || []).length > 1 ? '<button type="button" class="tombol kecil-btn" data-salin-by>⧉ Salin rincian biaya peserta 1 ke semua peserta</button>' : ""}</div>` : ""}</div>`).join("");
        bagian3 = `${bag("spt")}<details open><summary><b>Surat Perintah Tugas</b></summary><div class="form-spj">
            ${inpS("no", "Nomor SPT (otomatis, bisa diubah)", { oto: NO_SPT(p) })}${inpS("tgl", "Tanggal SPT (kosong = tanggal & bulan ditulis tangan)", { tipe: "date" })}
            <label class="lebar">Format SPT <select data-spt="format"${mati}><option value=""${formatSpt(p) === "tugas" ? " selected" : ""}>Format 1 — Dasar … Yang bertanda tangan di bawah ini … Memberikan tugas kepada (tabel)</option><option value="perintah"${formatSpt(p) === "perintah" ? " selected" : ""}>Format 2 — Dasar … MEMERINTAHKAN … Kepada … Untuk</option></select></label>
            ${inpS("dasar", "Dasar (satu dasar per baris → 1, 2, …)", { area: 4, lebar: 1 })}${inpS("maksud", "Tugas / maksud perjalanan dinas (ditulis lengkap, termasuk tujuan)", { area: 2, lebar: 1, ph: "Dalam Rangka Konsultasi dan Koordinasi tentang … ke BPKP Perwakilan Bengkulu" })}
            ${p.jenis === "perjadin_dk" ? inpS("tujuan", "Tempat tujuan (pilih kecamatan; bila lebih dari satu, pisahkan dengan koma)", { ph: "Kecamatan Kedurang", list: "spjgu-kec" }) + `<datalist id="spjgu-kec">${RP.pilih.filter((x) => x.kec).map((x) => `<option value="${e(x.tempat)}">Rp ${rp(x.h)}</option>`).join("")}</datalist>` : inpS("tujuan", "Tempat tujuan", { ph: "Bengkulu" })}${inpS("dari", "Tempat berangkat", { ph: KOTA })}
            ${inpS("tglBerangkat", "Tanggal berangkat", { tipe: "date" })}${inpS("tglKembali", "Tanggal kembali", { tipe: "date" })}<div class="kecil" style="align-self:end">Lama perjalanan: <b>${n ? n + " hari" : "-"}</b></div>
            </div>${ttForm(p, x, "spt", mati)}<p class="kecil">Kop surat mengikuti penandatangannya: Kepala / Plt. / Sekretaris Badan → kop Bappeda-Litbang, Sekretaris Daerah → kop Sekretariat Daerah, Bupati → kop Bupati (Garuda), Pilihan lainnya → jabatan dan kopnya ditentukan sendiri. Nama bawaan diambil dari menu <a href="#/spj-penandatangan">Penandatangan</a>.</p></details>
          ${(p.peserta || []).length ? "" : `<p class="kecil">Belum ada peserta. Tambahkan di tab <b>2. Peserta &amp; Rincian Biaya</b>.</p>`}</div>${bag("biaya")}
          <details open><summary><b>Alat angkutan</b></summary>${angkutHtml(s.angkut, mati)}<p class="kecil">Dicetak di SPPD angka 5. Pilihan ini juga menentukan tarif otomatis (tiket / taksi) di rincian biaya di bawah.</p></details>
          <details open><summary><b>Peserta & rincian biaya</b> — tarif dari DPA, bisa diubah</summary>
            ${p.jenis === "perjadin" && !RP.cocok && RP.pilih.length ? `<p class="kecil">Rincian perjalanan di DPA sub-kegiatan ini belum terbaca lengkap, jadi tarifnya memakai DPA sub-kegiatan lain. Unggah ulang DPA sub-kegiatan ini di <a href="#/impor">Pusat Upload</a>.</p>` : RP.r.ada && RP.baris.length ? RP.pilih.length ? `<details><summary class="kecil">📋 Lihat rincian ${RP.U ? e(RP.U.label) + " (Rp " + rp(RP.U.pagu) + ")" : "pagu DPA (Rp " + rp(RP.r.pagu) + ")"}</summary><div class="tabel-bungkus"><table class="rinci-dpa"><thead><tr><th>Uraian</th><th class="angka">Volume</th><th>Satuan</th><th class="angka">Harga (Rp)</th><th class="angka">Jumlah (Rp)</th></tr></thead><tbody>${RP.baris.filter((x) => RP.cocok || x.kec).map((x) => `<tr><td>${e(x.uraian)}</td><td class="angka">${e(angkaV(x.vol) || "-")}</td><td>${e(x.satuan)}</td><td class="angka">${rp(x.h)}</td><td class="angka">${x.vol ? rp(jmlBaris(x.vol, x.h)) : "-"}</td></tr>`).join("")}</tbody></table></div>${RP.U && RP.U.lama ? `<p class="kecil">Ini rincian <b>${e(RP.U.label)}</b>, karena rincian perjalanan di DPA terbaru belum terbaca lengkap. Pagu yang berlaku tetap Rp ${rp(RP.r.pagu)}.</p>` : ""}${RP.cocok ? "" : `<p class="kecil">Sebagian rincian tidak terbaca saat DPA diunggah. Unggah ulang DPA sub-kegiatan ini agar lengkap.</p>`}</details>`
              : `<p class="kecil dpa-belum">⚠ Rincian perjalanan di DPA ini belum terbaca lengkap (Rp ${rp(RP.total)} dari pagu Rp ${rp(RP.r.pagu)}), jadi tarifnya belum bisa dipilih. Unggah ulang DPA sub-kegiatan ini di <a href="#/impor">Pusat Upload</a>. Sementara itu tarif diisi sendiri.</p>` : ""}
            ${bisaTulis ? `<div class="baris-alat" style="margin:6px 0">${pilihPg("peserta")}<span class="kecil">Pilih pegawai untuk ditambahkan sebagai peserta (rincian biaya otomatis: ${p.jenis === "perjadin_dk" ? "transportasi kecamatan tujuan menurut DPA" : "sesuai DPA menurut tujuan, lama, golongan, dan alat angkutan di atas"}).</span>${p.jenis === "perjadin" && (p.peserta || []).length ? `<button type="button" class="tombol kecil-btn" data-isi-dpa>↻ Isi rincian semua peserta sesuai DPA</button>` : ""}</div>${p.jenis === "perjadin" && !daerahDari(s.tujuan) ? `<p class="kecil dpa-tujuan">⚠ Isi <b>Tempat tujuan</b> dengan nama kota / provinsinya (mis. Bengkulu, Jakarta, Palembang) agar tarif DPA terisi otomatis.</p>` : ""}` : ""}
            ${blokPs || '<p class="kosong">Belum ada peserta.</p>'}
            <p class="kecil">Centang <b>Riil</b> pada biaya yang tidak ada bukti/kwitansinya (mis. transport lokal) — baris itu masuk <b>Daftar Pengeluaran Riil</b>. Centang <b>30%</b> pada penginapan → <b>Surat Keterangan</b> hotel 30% muncul otomatis.</p></details>
          </div>${bag("spd")}<div style="margin:6px 0"><label style="font-size:13px"><b>Isi SPPD yang dicetak:</b> <select class="spd-mode" style="max-width:100%">${Object.entries(SPD_MODE).map(([kd, m]) => `<option value="${kd}"${kd === spdMode ? " selected" : ""}>${e(m[0])}</option>`).join("")}</select></label>
              ${spdMode === "lengkap" ? `<p class="kecil" style="margin:4px 0 0">Penandatangan tiba & berangkat belum diketahui? Cetak dulu, nanti isi namanya di bawah, lalu pilih <b>↳ Susulan Lengkap</b> dan cetak di lembar yang sama.</p>` : `<div class="pita" style="margin:6px 0 0">${spdSusul() ? "<b>Cetak susulan:</b> " + (susulTtd() ? (singgah(p).concat(orVI(p)).some((y) => y.nama || y.jabatan) ? "" : "⚠ <b>Isi dulu nama penandatangan</b> di tabel <b>Tempat tujuan & penandatangannya</b> di bawah. ") + "yang dicetak hanya <b>lembar II (belakang)</b>. " : "") + "Masukkan lagi lembar yang sudah dicetak ke printer (sisi dan arah sama), lalu klik Cetak. Hanya tulisan hitam yang tercetak; yang abu-abu tidak. Skala cetak harus <b>100%</b> dan margin <b>Default</b>, sama seperti waktu mencetak blankonya. Coba dulu di kertas biasa." : (spdMode === "blanko2" ? "Yang tercetak hanya kop, nama kolom, dan <b>Pengguna Anggaran</b>. Boleh dicetak sebelum pesertanya diketahui; jumlah lembarnya diatur di jendela cetak. " : "") + "Setelah datanya diketahui, isi di bawah ini, lalu pilih <b>↳ Susulan " + (spdMode === "blanko1" ? "Blanko 1" : "Blanko 2") + "</b> untuk mencetak di lembar yang sama, atau pilih <b>Lengkap</b> untuk mencetak lembar baru."}</div>`}</div>
          <details open><summary><b>Penandatangan SPPD</b></summary>${ttForm(p, x, "spd", mati)}${ttForm(p, x, "spd1", mati)}</details>
          <details open><summary><b>Nomor SPPD & tingkat biaya</b> per peserta</summary>${(p.peserta || []).length ? `<div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Nama peserta</th><th>Nomor SPPD (kosong = sama dengan nomor SPT)</th><th>Tingkat perjalanan dinas</th></tr></thead><tbody>${p.peserta.map((o, i) => `<tr><td>${i + 1}</td><td>${e(o.nama || "")}</td><td><input data-ps="${i}:noSppd" value="${e(o.noSppd || "")}" style="width:100%;min-width:260px"${mati}></td><td><input data-ps="${i}:tingkat" value="${e(o.tingkat || "")}" placeholder="A – G" list="spjgu-tingkat" title="${e(TINGKAT[o.tingkat] || "")}" style="width:90px"${mati}>${o.tingkat && tingkatBiaya(o) && o.tingkat !== tingkatBiaya(o) ? `<div class="kecil" data-tingkat-beda>⚠ menurut Perbup: ${tingkatBiaya(o)}</div>` : ""}</td></tr>`).join("")}</tbody></table></div>
            <datalist id="spjgu-tingkat">${Object.entries(TINGKAT).map(([k2, t2]) => `<option value="${k2}">${e(t2)}</option>`).join("")}</datalist>
            ${bisaTulis ? `<button type="button" class="tombol kecil-btn" data-isi-tingkat>↻ Isi tingkat semua peserta sesuai Perbup</button>` : ""}
            <details><summary class="kecil">ℹ Arti tingkat A – G (Perbup Bengkulu Selatan No. 5 Tahun 2019 Pasal 9)</summary><table class="kecil" style="width:auto">${Object.entries(TINGKAT).map(([k2, t2]) => `<tr><td><b>${k2}</b></td><td>${e(t2)}</td></tr>`).join("")}</table></details>` : `<p class="kecil">Belum ada peserta. Tambahkan di tab <b>2. Peserta &amp; Rincian Biaya</b>.</p>`}</details>
          <details open><summary><b>Tempat tujuan & penandatangannya</b> (SPPD lembar II) — boleh kosong dulu, diisi setelah diketahui</summary>
            <div class="tabel-bungkus"><table class="isi-singgah"><thead><tr><th></th><th>Tempat tujuan</th><th>Tanggal tiba</th><th>Tanggal berangkat</th><th>Kepala / jabatan</th><th>Nama penandatangan</th><th>NIP</th></tr></thead><tbody>${singgah(p).map((y, i) => `<tr><td>${["II", "III", "IV", "V"][i]}</td>${[["tempat", 170], ["tiba", 130], ["brkt", 130], ["jabatan", 190], ["nama", 190], ["nip", 160]].map(([f, w]) => `<td><input data-sg="${i}:${f}"${f === "tiba" || f === "brkt" ? ' type="date"' : ""} value="${e(y[f])}" style="width:${w}px"${mati}></td>`).join("")}</tr>`).join("")}
              <tr class="baris-vi"><td>VI</td><td>Tiba kembali di ${e(s.dari || KOTA)}</td><td>${s.tglKembali ? e(tglPanjang(s.tglKembali)) : "-"}</td><td>${bisaTulis ? `<button type="button" class="tombol kecil-btn" data-vi-pptk title="Isi jabatan, nama, dan NIP PPTK">↻ Isi PPTK</button>` : ""}</td>${[["jabatan", 190], ["nama", 190], ["nip", 160]].map(([f, w]) => `<td><input data-vi="${f}"${f === "nama" ? ' list="spjgu-pegawai"' : ""} value="${e(orVI(p)[f])}" style="width:${w}px"${mati}></td>`).join("")}</tr></tbody></table></div>
            <p class="kecil"><b>VI</b> = tiba kembali: jabatan ditulis lengkap. Pilih nama pegawai → jabatan dan NIP terisi sendiri, atau klik <b>Isi PPTK</b>. Bila kosong, tempat tanda tangannya dicetak kosong.</p>
            <p class="kecil">Tempat dan tanggal terisi otomatis dari SPT, bisa diganti. Baris yang tidak dipakai biarkan kosong. Berlaku untuk semua peserta di berkas ini.</p></details>
          </div>${bag("hasil")}<details open><summary><b>Hasil perjalanan dinas</b> (untuk Laporan Perjalanan Dinas)</summary>${hasilBuka(p) ? `<p class="kecil">Bagian yang sudah terisi diambil otomatis dari SPT dan SPPD, boleh diubah. Bila dikosongkan, isinya kembali otomatis. Satu paragraf per baris.</p><div class="form-spj">${((b) => [["lapLatar", "I.A. Latar Belakang", 3], ["lapHukum", "I.B. Landasan Hukum", 3], ["lapMaksud", "I.C. Maksud Tujuan / Tempat Kegiatan", 3], ["lapPejabat", "I.D. Pejabat yang ditemui (satu orang per baris)", 2], ["lapKegiatan", "II. Kegiatan Yang Dilaksanakan", 4], ["hasil", "III. Hasil yang dicapai", 5], ["lapSimpul", "IV. Kesimpulan Dan Saran", 3], ["lapTutup", "V. Penutup", 2]].map(([f, l, r]) => inpS(f, l, { area: r, lebar: 1, oto: b[f] || null })).join(""))(lapOto(p, x))}</div>` : `<p class="kecil">Diisi setelah dibayar. Ubah <b>Status</b> di tab <b>4. Pembayaran &amp; Kwitansi</b> menjadi <b>Sudah dibayar</b>, lalu isian hasil dan Laporan Perjalanan Dinas muncul.</p>`}</details></div>`;
      }
      if (!PJ) { const n = p.jenis === "materai" ? 5 : 4; bagian3 += tokoLike(p) ? Dana.formPesanan(p, n) + danaHtml(n + 1) : danaHtml(n); }
      const dokList = DOK[p.jenis] || [];
      return `
        <datalist id="spjgu-pegawai">${pegawaiAktif(p.tanggal).map((g) => `<option value="${e(g.nama)}">${e(g.jabatan || "")}</option>`).join("")}</datalist>
        <div class="kartu tak-cetak">
          <div class="baris-alat" style="margin:0 0 8px">
            <button type="button" class="tombol" data-kembali>← Daftar ${NAMA}</button>
            <b>${J.ikon} ${e(J.label)} · ${e(judulBerkas(p))}</b> ${lencana(p.status)} <span class="kecil tanda-simpan"></span>
            <span style="flex:1"></span>
            <button type="button" class="tombol utama" data-word>⤓ Word</button><button type="button" class="tombol utama" data-pdf-surat title="Unduh PDF F4 dari lembar yang tampil">⤓ PDF (F4)</button><button type="button" class="tombol" data-cetak>🖨 Cetak (F4)</button>
            ${bisaTulis ? '<button type="button" class="tombol bahaya" data-hapus-gu>Hapus</button>' : ""}
          </div>
          <div class="kecil" style="margin-bottom:8px">Sub-kegiatan ${e(((k.kode || "") + " " + (k.nama || "")).trim())} · Jumlah <b>Rp <span data-h="tot:b"></span></b> · diterima <b>Rp <span data-h="tot:net"></span></b></div>
          ${PJ ? `<div class="baris-alat tab-pd" style="margin:0 0 8px;border-bottom:2px solid var(--garis);padding-bottom:8px">${TAB_PD.map(([kd, l]) => `<button type="button" class="tombol${kd === tabPd ? " utama" : ""}" data-tab-pd="${kd}">${l}</button>`).join("")}</div>` : ""}
          ${PJ ? bag("bayar") : ""}<details open><summary><b>${PJ ? "" : "1. "}Pembayaran</b></summary><div class="form-spj">
            <label>Status <select data-isi="status"${mati}>${["Draf", "Diajukan", "Sudah dibayar"].map((s) => `<option${s === (p.status || "Draf") ? " selected" : ""}>${s}</option>`).join("")}</select></label>
            ${inp("tanggal", "Tanggal dibayar (masuk Laporan SPJ Bulanan pada bulan ini)", { tipe: "date" })}${inp("noBukti", "Nomor bukti / BKU", { ph: "boleh kosong" })}
            ${inp("tglSurat", "Tanggal kwitansi & surat (kosong = tanggal & bulan ditulis tangan)", { tipe: "date" })}
            ${tokoLike(p) ? inp("noKwitansi", "Nomor Kwitansi (otomatis +1, bisa diubah; kosong = tulis tangan)", { ph: kwBerikut(p) ? "berikutnya: " + kwBerikut(p) : "isi nomor pertama" }) : ""}
          </div></details>
          <details open><summary><b>${PJ ? "Rekening (otomatis dari DPA)" : "2. Rekening & uraian"}</b></summary><div class="form-spj">
            ${PJ ? rekPdHtml(p, k) : inp("rekKode", "Kode rekening belanja", { list: "spjgu-rek" }) + inp("rekNama", "Nama rekening belanja")}${p.jenis === "materai" ? '<div class="kecil" data-mt-dpa style="grid-column:1/-1"></div>' : ""}
            ${tokoLike(p) ? inp("uraian", "Uraian belanja (ditulis di kwitansi)", { ph: "Belanja Materai", lebar: 1 }) : ""}
            <datalist id="spjgu-rek">${rekList.map((r) => `<option value="${e(r.kode)}">${e(r.nama)}</option>`).join("")}</datalist>
          </div></details>
          ${PJ ? "</div>" : ""}${bagian3}
          ${PJ ? bag("semua") : ""}<details open><summary><b>${isPj(p) ? "" : p.jenis === "materai" ? "7. " : p.jenis === "toko" ? "6. " : "5. "}Berkas yang dicetak</b></summary>
            <div class="pilih-dok">${dokList.map(([kd, l], i) => `<label><input type="checkbox" class="pilih-dok-cek" data-dok="${kd}"${dokAktif(p.jenis, kd) ? " checked" : ""}> ${i + 1}. ${e(l)}${kd === "laporan" && !hasilBuka(p) ? " (muncul setelah Sudah dibayar)" : ""}</label>`).join("")}</div></details>${PJ ? "</div>" : ""}
          <div class="pita" style="margin:10px 0 0"><b>Periksa dulu:</b><ul class="periksa" style="margin:4px 0 0 18px;padding:0"></ul></div>
        </div>
        <div class="pratinjau"></div>`;
    }
    function segarkan() {
      const p = cariGu(buka), w = el.querySelector(".pratinjau"); if (!p || !w) return;
      pakaiIdentitas(p);
      const x = konteks(p), set = (key, v) => el.querySelectorAll(`[data-h="${key}"]`).forEach((c) => (c.textContent = v));
      if (PJ) { const r = rekPd(p.jenis, x.k, p.tanggal); set("rk:ini", rp(x.b)); set("rk:sisa", rp(r.pagu - pakaiPd(p.kegiatan, r.kode, p.id) - x.b)); }
      set("tot:b", rp(x.b)); set("tot:net", rp(x.net)); set("tot:pj", rp(x.b - x.net));
      (p.items || []).forEach((it, i) => set("it:" + i, rp(jmlBaris(it.vol, it.harga))));
      x.pj.forEach((t, i) => set("pj:" + i, rp(t.jml)));
      if (p.jenis === "materai") { const st = stokMt(p); set("pk:awal", angkaV(st.awal) || "0"); set("pk:ada", angkaV(st.ada) || "0"); set("pk:beli", angkaV(st.beli) || "0"); set("pk:pakai", angkaV(st.pakai) || "0"); set("pk:sisa", angkaV(st.sisa) || "0");
        const r = dpaMt(p.kegiatan, p.tanggal, p.id, x.b), teks = r.ada ? `Pagu DPA meterai <b>Rp ${rp(r.pagu)}</b> (${r.lbr(r.pagu)}) · berkas lain Rp ${rp(r.pakai)} · berkas ini Rp ${rp(x.b)} · <b${r.sisa < 0 ? ' style="color:var(--bahaya)"' : ""}>sisa DPA Rp ${rp(r.sisa)} (${r.lbr(r.sisa)})</b>`
          : r.adaDpa ? "⚠ Meterai tidak dianggarkan di DPA sub-kegiatan ini." : "DPA sub-kegiatan ini belum diunggah, jadi sisa DPA belum bisa ditampilkan.";
        el.querySelectorAll("[data-mt-dpa]").forEach((z, i) => (z.innerHTML = teks + (i === 0 && r.ada && bisaTulis && p.rekKode !== r.kode ? ` <button type="button" class="tombol kecil-btn" data-samakan-rek>Samakan dengan DPA: ${e(r.kode)}</button>` : ""))); }
      (p.orang || []).forEach((o, i) => { const h = hOrang(o); set(`or:${i}:b`, rp(h.b)); set(`or:${i}:pph`, rp(h.pph)); set(`or:${i}:net`, rp(h.net)); });
      (p.peserta || []).forEach((o, i) => { set("ps:" + i, rp(totPeserta(o))); (o.biaya || []).forEach((b, j) => set(`by:${i}:${j}`, rp(jmlBaris(b.vol, b.tarif)))); });
      const ul = el.querySelector(".periksa"); if (ul) ul.innerHTML = periksa(p, x).map((t) => `<li>${t}</li>`).join("");
      const D = DOKUMEN[p.jenis] || {}, dokTab = PJ ? TAB_PD.find(([kd]) => kd === tabPd)[2] : null;
      w.innerHTML = `<div class="surat-wadah">${(DOK[p.jenis] || []).filter(([kd]) => (dokTab ? dokTab.includes(kd) : dokAktif(p.jenis, kd)) && D[kd] && Dana.utama(p, kd) && !(kd === "laporan" && !hasilBuka(p))).sort((a, b) => MENDATAR.includes(a[0]) - MENDATAR.includes(b[0])).map(([kd]) => D[kd](p, x)).join("") || (PJ && tabPd === "hasil" ? "" : '<p class="kosong tak-cetak">' + (PJ && tabPd !== "semua" ? "Suratnya muncul di sini setelah peserta ditambahkan." : "Tidak ada berkas yang dipilih.") + "</p>")}</div>`;
    }
    function gambar() {
      document.getElementById("kop-cetak").innerHTML = "";
      const p = buka && cariGu(buka), q = p ? null : siapkanAju();
      pakaiIdentitas(p || q);
      // berkas meterai / toko lama yang nota pesanannya belum bernomor: no urut diberikan saat dibuka
      if (p && bisaTulis && tokoLike(p) && p.status !== "Sudah dibayar" && !(p.pes || {}).urut && !(p.pes || {}).no) { p.pes = Object.assign({}, p.pes, { urut: Dana.mtBerikut(p) }); nantiSimpan(p); }
      if (p && bisaTulis && p.jenis === "perjadin" && p.status !== "Sudah dibayar" && sudahIsi !== p.id) { sudahIsi = p.id; let n = 0;
        (p.peserta || []).filter((o) => (o.biaya || []).length && masihAwal(o)).forEach((o) => { const b = biayaDpa(p, o); if (b.some((y) => Number(y.tarif))) { o.biaya = b; n++; } });
        if (n) { nantiSimpan(p); App.toast("Rincian biaya " + n + " peserta diisi sesuai tarif DPA. Periksa lagi, nilainya bisa diubah.", 6000); } }
      const w = el.querySelector(".wadah");
      w.innerHTML = (gagalMuat.length ? `<div class="pita">⚠ Sebagian data gagal dimuat (${e(gagalMuat.join(", "))}). Periksa internet, lalu muat ulang halaman.</div>` : "") + (p ? gambarDetail(p) : gambarDaftar(q));
      if (!p) App.cariSub(w.querySelector("select.pilih-sub"), kegiatan);
      if (p) segarkan(); else if (q) segarAju(q);
    }

    el.innerHTML = `<style>
        @page { size: 215mm 330mm; margin: 12mm 15mm 12mm 20mm; @bottom-right { content: none; } }
        @page lanskap { size: 330mm 215mm; margin: 12mm 12mm 12mm 15mm; } .lembar-cetak.lanskap { page: lanskap; }
        .spj-akar .surat { font-family: Arial, sans-serif; font-size: 13px; line-height: 1.45; max-width: 860px; margin-left: auto; margin-right: auto; color: #000; }
        .spj-akar .surat.lanskap { max-width: 1250px; }
        .spj-akar .surat p { margin: 7px 0; text-align: justify; } .spj-akar .surat p.kanan { text-align: right; } .spj-akar .surat p.tengah { text-align: center; }
        .spj-akar .judul-surat { text-align: center; font-weight: bold; margin: 6px 0 0; text-decoration: underline; } .spj-akar .nomor-surat { text-align: center; margin: 0 0 12px; }
        .spj-akar .surat table.tanpa-garis { width: auto; background: transparent; border-collapse: collapse; }
        .spj-akar .surat .tanpa-garis td { border: 0 !important; padding: 1px 6px 1px 0; vertical-align: top; font-size: inherit; background: transparent !important; }
        .spj-akar .no-p { width: 26px; white-space: nowrap; } .spj-akar .lbl-p { width: 120px; white-space: nowrap; } .spj-akar .tt-p { width: 10px; } .spj-akar .lbl-k { width: 140px; white-space: nowrap; } .spj-akar .lbl-r { width: 200px; }
        .spj-akar .data-pihak { margin: 2px 0 8px; } .spj-akar .lbl-spt { width: 90px; white-space: nowrap; } .spj-akar .surat table.daftar-no { width: 100%; }
        .spj-akar .tabel-surat { width: 100%; border-collapse: collapse; margin: 6px 0 8px; }
        .spj-akar .tabel-surat th, .spj-akar .tabel-surat td { border: 1px solid #000; padding: 3px 4px; font-size: 11.5px; text-transform: none; letter-spacing: 0; color: #000; vertical-align: top; }
        .spj-akar .tabel-surat th { background: #f1f3f5; text-align: center; vertical-align: middle; white-space: normal; } .spj-akar .tabel-surat td.angka { text-align: right; white-space: nowrap; } .spj-akar .tabel-surat td.tengah { text-align: center; }
        .spj-akar .tabel-surat.spd td { font-size: 12px; padding: 4px 6px; }
        .spj-akar .tabel-surat.spt-orang th, .spj-akar .tabel-surat.spt-orang td { font-size: inherit; padding: 3px 6px; } .spj-akar .tabel-surat.spt-orang th { background: transparent; font-weight: normal; }
        .spj-akar .tabel-surat.spt-orang tbody td { border-top: 0; border-bottom: 0; padding-bottom: 8px; } .spj-akar .tabel-surat.spt-orang tbody tr:last-child td { border-bottom: 1px solid #000; }
        .spj-akar .surat table.spt-keluar { width: 100%; } .spj-akar .surat table.spt-keluar td { text-align: left; white-space: nowrap; } .spj-akar .surat .spt-keluar td.sel-gb { border-bottom: 1px solid #000 !important; }
        .spj-akar .surat ol { margin: 4px 0 8px 22px; padding: 0; } .spj-akar .surat ol li { margin: 3px 0; text-align: justify; }
        .spj-akar .rincian-rp td.angka { min-width: 120px; text-align: right; } .spj-akar .rincian-rp tr.tebal td { font-weight: bold; } .spj-akar .garis-atas { border-top: 1px solid #000 !important; }
        .spj-akar .surat table.ttd-surat { width: 100%; margin-top: 14px; break-inside: avoid; } .spj-akar .surat .ttd-surat td { text-align: center; vertical-align: bottom; padding: 0 4px; }
        .spj-akar .ruang-ttd { height: 64px; } .spj-akar .ruang-ttd-kecil { height: 40px; } .spj-akar .kecil-ppn { font-size: 9px; color: #444; } .spj-akar .surat .ttd-kecil td { font-size: 10.5px; padding: 0 1px; white-space: nowrap; }
        .spj-akar .kw-kepala { width: 100% !important; font-size: 12px; } .spj-akar .kw-kepala td { vertical-align: top; padding: 0 3px; } .spj-akar .lbl-kw { width: 62px; white-space: nowrap; } .spj-akar .kw-kode { width: 150px; white-space: nowrap; }
        .spj-akar .kw-ta { width: 30%; padding-left: 28px !important; white-space: nowrap; } .spj-akar .kw-isi-no { display: inline-block; width: 120px; }
        .spj-akar .kw-judul { text-align: center; font-weight: bold; font-size: 20px; letter-spacing: 2px; margin: 14px 0 12px; } .spj-akar .kw-isi { width: 100% !important; }
        .spj-akar .pilih-pg { position: relative; display: inline-block; width: 360px; max-width: 100%; } .spj-akar .pilih-pg .cari-pg { width: 100%; } .spj-akar .hasil-pg:not([hidden]) { display: block; position: absolute; left: 0; right: 0; top: 100%; z-index: 30; max-height: 280px; overflow: auto; background: #fff; border: 1px solid #b8c4d0; border-radius: 6px; box-shadow: 0 6px 18px rgba(0,0,0,.18); }
        .spj-akar .hasil-pg button { display: block; width: 100%; text-align: left; background: none; border: 0; border-bottom: 1px solid #eef1f4; padding: 7px 10px; color: #1f2d3a; cursor: pointer; font: inherit; } .spj-akar .hasil-pg button .kecil { display: block; } .spj-akar .hasil-pg button:hover:not([disabled]), .spj-akar .hasil-pg button:focus { background: #eaf2fb; } .spj-akar .hasil-pg button[disabled] { opacity: .55; cursor: default; }
        .spj-akar .kwpd-judul { font-size: 20px; margin: 18px 0; } .spj-akar .surat .kwpd-ttd td { white-space: nowrap; } .spj-akar .tabel-surat.rincian-pd tbody td { border-top: 0 !important; border-bottom: 0 !important; } .spj-akar .tabel-surat.rincian-pd tr.rb-total td { border-top: 1px solid #000 !important; border-bottom: 1px solid #000 !important; }
        .spj-akar .kw-kotak { border: 1px solid #000; padding: 8px 12px; text-align: center; margin: 2px 0 8px; }
        .spj-akar .npd-kotak { border: 1px solid #000; padding: 4px 8px; margin: 10px 0 0; } .spj-akar .tt-form { border-left: 3px solid var(--garis); padding-left: 10px; }
        .spj-akar .tabel-dana input { font: inherit; }
        .spj-akar .nota-kepala { border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 10px; }
        .spj-akar .form-spj { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 8px 14px; margin: 8px 0; } .spj-akar .form-spj label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; }
        .spj-akar .form-spj label.lebar { grid-column: 1 / -1; } .spj-akar .form-spj input, .spj-akar .form-spj select, .spj-akar .form-spj textarea { width: 100%; font: inherit; font-size: 13px; }
        .spj-akar details { margin: 8px 0; } .spj-akar details > summary { cursor: pointer; padding: 4px 0; }
        .spj-akar .pilih-dok { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 4px 14px; font-size: 13px; margin: 6px 0; }
        .spj-akar .kartu-ps { border: 1px solid #d0d7de; border-radius: 6px; padding: 8px 10px; margin: 8px 0; background: #fafbfc; }
        .lencana.spj-draf { background: #eceff1; color: #455a64; } .lencana.spj-aju { background: #fff3cd; color: #7a5d00; } .lencana.spj-cair { background: #e3f4e5; color: #1e6b2a; }
        .spj-akar .spd-v { display: inline-block; width: 0; white-space: nowrap; overflow: visible; }
        .spj-akar .spd-l { display: inline-block; width: 128px; } .spj-akar .spd-blok { display: block; } .spj-akar .tabel-surat.spd { table-layout: fixed; }
        .spj-akar .spd-lembar .ruang-ttd, .spj-akar .spd-lembar .ruang-ttd-kecil, .spj-akar .spt-lembar .ruang-ttd { height: 70px; }   /* 1,85 cm, sama di SPT dan semua SPPD */
        /* rata tengah: nama selebar kolom; NIP memakai tempat tetap 18 angka, jadi "NIP." di blanko tidak bergeser saat susulan */
        .spj-akar .spd-nm .spd-v { display: block; width: 100%; } .spj-akar .spd-np .spd-v { width: 18ch; text-align: left; }
        /* lembar II angka I–IV: baris rapat; "selaku PPTK" lebih rapat lagi karena hurufnya kecil */
        .spj-akar .tabel-surat.spd.rapat td { line-height: 1.12; padding: 2px 6px; } .spj-akar .spd-lembar .rapat .ruang-ttd-kecil { height: 52px; }   /* angka I–VIII muat satu halaman F4 */ .spj-akar .spd-selaku { display: block; line-height: 1.08; margin-top: 3px; } .spj-akar .spd-lembar .ttd-surat td { line-height: 1.2; }
        @media screen { .spj-akar .susulan, .spj-akar .susulan * { color: #c3c9cf !important; border-color: #e3e6e9 !important; } .spj-akar .susulan img { opacity: .25; } .spj-akar .susulan .spd-isi { color: #000 !important; } }
        /* tulisan yang lewat tepi tidak boleh mengecilkan halaman (Chrome menyusutkan semua lembar): posisi blanko & susulan harus sama */
        /* SPPD tanpa nomor halaman & catatan kaki */
        @page spd { @bottom-right { content: none; } @bottom-center { content: none; } @bottom-left { content: none; } }
        @media print { .spj-akar .spd-lembar { page: spd; overflow: clip; overflow-clip-margin: 3px; border-radius: 0; } }
        @media print { .spj-akar .susulan, .spj-akar .susulan * { visibility: hidden !important; } .spj-akar .susulan .spd-isi { visibility: visible !important; } }
        @media print {
          .spj-akar .surat, .spj-akar .surat.lanskap { max-width: none; font-size: 11pt; line-height: 1.3; } .lembar-cetak.lanskap { width: 303mm; margin-left: 0; margin-right: 0; }
          .spj-akar .surat p, .spj-akar .surat ol li { font-size: 11pt; } .spj-akar .surat table.tanpa-garis, .spj-akar .surat .tanpa-garis td { font-size: 11pt !important; }
          .spj-akar .tabel-surat th, .spj-akar .tabel-surat td { border: 1px solid #000 !important; font-size: 9pt; } .spj-akar .tabel-surat tr { break-inside: avoid; } .spj-akar .tabel-surat.spd td { font-size: 10pt; }
          .spj-akar .surat.telaah-lembar, .spj-akar .telaah-lembar p, .spj-akar .telaah-lembar .tanpa-garis td { font-size: 10pt !important; line-height: 1.2; } .spj-akar .telaah-lembar .tabel-surat th, .spj-akar .telaah-lembar .tabel-surat td { font-size: 8.5pt; padding: 1px 3px; line-height: 1.2; } .spj-akar .telaah-lembar .kop-surat { margin-bottom: 6px; }
          .spj-akar .tabel-surat.spt-orang th, .spj-akar .tabel-surat.spt-orang td { font-size: 11pt; background: transparent !important; } .spj-akar .tabel-surat.spt-orang tbody td { border-top: 0 !important; border-bottom: 0 !important; } .spj-akar .tabel-surat.spt-orang tbody tr:last-child td { border-bottom: 1px solid #000 !important; }
          .spj-akar .kw-kepala td { font-size: 10pt !important; } .spj-akar .surat .ttd-kecil td { font-size: 9.5pt !important; } .spj-akar .kw-judul { font-size: 18pt; }
        }
      </style>
      <div class="spj-akar"><h1 class="tak-cetak">${NAMA}</h1>
      <p class="ket tak-cetak">${AJU ? "Pengajuan dana ke Bendahara, satu pengajuan untuk satu rekening belanja. Berkasnya dari menu SPJ GU dan Perjalanan Dinas." : PJ ? "SPJ perjalanan dinas biasa dan dalam kota per sub-kegiatan: SPT, SPPD, rincian biaya, kwitansi, dan laporan — semua surat terisi otomatis." : "Berkas belanja lewat Bendahara Pengeluaran (UP/GU) per sub-kegiatan: belanja toko, meterai, dan honorarium — semua surat terisi otomatis."}</p>
      <div class="wadah"></div></div>`;
    const akar = el.querySelector(".spj-akar");
    // hapus berkas (dari daftar / dari dalam berkas): masih kosong → langsung; sudah ada isinya → ditanya dulu
    async function hapusBerkas(p) {
      const h = hitung(p), s = p.spt || {}, isi = [], nm = (a) => (a || []).filter((x) => String(x.nama || "").trim()).length;
      if (h.b) isi.push("nilai Rp " + rp(h.b));
      const ur = s.maksud || (p.uraian !== p.rekNama && p.uraian) || "";   // uraian = nama rekening & nomor NPD diisi otomatis → bukan isian
      if (ur) isi.push("uraian “" + String(ur).slice(0, 90) + "”");
      if (s.tujuan) isi.push("tujuan " + s.tujuan);
      if (nm(p.items)) isi.push(nm(p.items) + " barang");
      if (nm(p.orang)) isi.push(nm(p.orang) + " penerima");
      if (nm(p.peserta)) isi.push(nm(p.peserta) + " peserta");
      if ((p.toko || {}).nama) isi.push("toko " + p.toko.nama);
      if (s.no || p.noBukti || p.noKwitansi) isi.push("nomor surat");
      if (Dana.tandaAju(p)) isi.push("sudah diajukan (" + Dana.tandaAju(p) + ")");
      if (((p.npd || {}).gabung || []).length) isi.push("NPD gabungan " + p.npd.gabung.length + " berkas lain");
      const lanjut = (p.status || "Draf") !== "Draf";
      if (isi.length || lanjut) {
        const ok = await App.formDialog("Hapus berkas " + NAMA + "?", [{ id: "info", label: "", tipe: "info", nilai: `<b>${e(judulBerkas(p))}</b> (${e(p.status || "Draf")})<br>Berkas ini sudah ada isinya: ${e(isi.join(", ") || "-")}.${lanjut ? "<br>⚠ Statusnya bukan Draf. Bila dihapus, nilainya juga hilang dari realisasi dan Laporan SPJ Bulanan." : ""}<br><br>Berkas yang dihapus <b>tidak bisa dikembalikan</b>.` }], "Ya, hapus");
        if (!ok) return;
      }
      clearTimeout(jam); tunda = null;
      try { await App.db.hapus(KOL, p.id); gu = gu.filter((x) => x.id !== p.id); guSemua = guSemua.filter((x) => x.id !== p.id); App.toast("Berkas dihapus."); return pindah(sub, ""); } catch (x) { gagal(x); }
    }

    akar.onclick = async (ev) => {
      const t = ev.target.closest("button, a[data-buka-berkas], tr[data-buka], tr[data-aju-buka]"); if (!t || t.disabled) return;
      const d = t.dataset, p = cariGu(buka), q = !p && bukaAju ? cariAju(bukaAju) : null;

      if ("ajuDaftar" in d) { await simpanTunda(); ajuDaftar = true; return gambar(); }
      if ("ajuHapus" in d) { const y = cariAju(d.ajuHapus); if (y && bisaTulis) await hapusAju(y); return; }
      if ("ajuBuka" in d) return bukaPengajuan(d.ajuBuka, !ajuDaftar && !p);
      if ("ajuKembali" in d) { ajuDaftar = false; return gambar(); }
      if ("ajuBaru" in d) { if (bisaTulis) { const [m, id] = d.ajuBaru.split(":"); await pengajuanBaru(m, id); } return; }
      if (d.bukaBerkas) { ev.preventDefault(); const y = guSemua.find((z) => z.id === d.bukaBerkas); if (!y) return; if (!AJU && isPj(y) === PJ) return pindah(sub, y.id);
        await simpanTunda(); try { sessionStorage.setItem("spjgu_sub", y.kegiatan); sessionStorage.setItem(isPj(y) ? "spjpd_buka" : "spjgu_buka", y.id); } catch (x) {} location.hash = isPj(y) ? "#/spj-perjadin" : "#/spj-gu"; return; }
      if (q && q !== ajuDraf && bisaTulis && ("word" in d || "pdfSurat" in d || "cetak" in d) && Dana.kunci(q)) { await simpanTunda(); await simpanP(q); }   // panjar dicetak → nilainya dikunci
      if (q) { const nm = `Pengajuan ${Dana.MODE[q.mode][0]} ${Dana.noAju(q)}`;
        if ("word" in d) return App.keWord(nm, el.querySelector(".pratinjau"), { ukuran: 11 });
        if ("pdfSurat" in d) return App.muatSkrip("inti/unduh.js").then(() => App.unduhPdfSurat(el.querySelector(".pratinjau"), nm)).catch((x) => { console.error(x); App.toast("Gagal mengunduh PDF: " + x.message, 7000); });
        if (bisaTulis && Dana.klik(d, q)) { if (q !== ajuDraf) nantiSimpan(q); return gambar(); } }
      if ("buka" in d) return pindah(sub, d.buka);
      if ("hapusGu" in d) { const b = d.hapusGu ? cariGu(d.hapusGu) : p; if (b && bisaTulis) await hapusBerkas(b); return; }
      if ("kembali" in d) return pindah(sub, "");
      if ("tabPd" in d) { tabPd = d.tabPd; spdMode = "lengkap"; return gambar(); }
      if ("cetak" in d) return window.print();
      if ("baru" in d) return baru(d.baru);
      if ("kartuMt" in d) { kartuMt = !kartuMt; return gambar(); }
      if ("word" in d && p && isPj(p) && spdSusul()) return App.toast("Cetak susulan hanya lewat tombol Cetak, supaya posisinya pas dengan blanko.", 6000);
      if ("pdfSurat" in d && p) return App.muatSkrip("inti/unduh.js").then(() => App.unduhPdfSurat(el.querySelector(".pratinjau"), (PJ ? ({ spt: "SPT ", spd: SPD_MODE[spdMode][0].replace(/^[^A-Za-z]+/, "").split(" — ")[0].replace(/^/, "SPPD ") + " " }[tabPd] || "SPJ ") : "SPJ GU ") + judulBerkas(p))).catch((x) => { console.error(x); App.toast("Gagal mengunduh PDF: " + x.message, 7000); });
      if ("word" in d && p) return App.keWord((PJ ? "SPJ " : "SPJ GU ") + judulBerkas(p), el.querySelector(".pratinjau"), { ukuran: 11 });
      if (!p || !bisaTulis) return;
      const ulang = () => { nantiSimpan(p); gambar(); };
      if (Dana.klik(d, p)) return ulang();
      if ("samakanRek" in d) { const r = rekPd(p.jenis, cariKeg(p.kegiatan), p.tanggal); p.rekKode = r.kode; p.rekNama = r.nama; return ulang(); }
      if ("tambahIt" in d) { (p.items = p.items || []).push({ nama: "", vol: 1, satuan: "", harga: 0 }); return ulang(); }
      if ("hapusIt" in d) { p.items.splice(Number(d.hapusIt), 1); return ulang(); }
      if ("tambahPj" in d) { const t0 = PRESET[Number(d.tambahPj)]; (p.pajak = p.pajak || []).push(t0 ? { nama: t0[0], tarif: t0[1], dasar: t0[2] } : { nama: "Pajak", tarif: 0, dasar: "bruto" }); return ulang(); }
      if ("hapusPj" in d) { p.pajak.splice(Number(d.hapusPj), 1); return ulang(); }
      if ("tambahPk" in d) { (p.pakai = p.pakai || []).push({ tgl: hariIni, dok: "", jml: 1, ket: "" }); return ulang(); }
      if ("hapusPk" in d) { p.pakai.splice(Number(d.hapusPk), 1); return ulang(); }
      if ("tambahOr" in d) { (p.orang = p.orang || []).push({ nama: "", nip: "", gol: "", jabatan: "", peran: "Narasumber", vol: 1, satuan: "OJ", tarif: 0, pph: 5 }); return ulang(); }
      if ("hapusOr" in d) { p.orang.splice(Number(d.hapusOr), 1); return ulang(); }
      if ("hapusPs" in d) { const o = p.peserta[Number(d.hapusPs)]; if (!confirm("Hapus peserta " + (o.nama || "") + " beserta rincian biayanya?")) return; p.peserta.splice(Number(d.hapusPs), 1); return ulang(); }
      if ("hapusBy" in d) { const [i, j] = d.hapusBy.split(":").map(Number); p.peserta[i].biaya.splice(j, 1); return ulang(); }
      if ("viPptk" in d) { const o = konteks(p).pptk || {}; (p.spt = p.spt || {}).vi = { jabatan: `${String(o.jabatan || "Kepala Bidang").replace(/\s*(selaku|\/)\s*PPTK.*$/i, "")} Selaku Pejabat Pelaksana Teknis Kegiatan`, nama: o.nama || "", nip: o.nip || "" }; return ulang(); }
      if ("isiTingkat" in d) { (p.peserta || []).forEach((o) => { o.tingkat = tingkatBiaya(o) || o.tingkat || ""; }); return ulang(); }
      if ("isiDpa" in d) { const b = (p.peserta || []).map((o) => biayaDpa(p, o)); if (!b.some((y) => y.length)) return App.toast("Isi dulu Tempat tujuan dengan nama kota / provinsinya, mis. Bengkulu atau Jakarta.", 6000); if (!confirm("Rincian biaya semua peserta diganti sesuai DPA?\nBiaya yang diketik / diubah sendiri akan hilang.")) return; p.peserta.forEach((o, i) => { if (b[i].length) o.biaya = b[i]; }); return ulang(); }
      if ("salinBy" in d) { const sumber = p.peserta[0].biaya || []; if (!confirm("Rincian biaya semua peserta diganti sama dengan peserta pertama?\nUang representasi peserta pertama tidak ikut disalin; uang representasi peserta lain tetap.")) return; p.peserta.slice(1).forEach((o) => (o.biaya = salinBiaya(sumber).concat((o.biaya || []).filter((b) => /representasi/i.test(b.uraian || ""))))); return ulang(); }

    };
    // ---------- pencarian pegawai ----------
    const hasilPg = (w) => {
      const p = cariGu(buka), kotak = w.querySelector(".hasil-pg"), ke = w.querySelector(".tambah-pg").dataset.ke; if (!p) return;
      const sudah = new Set((p[ke] || []).map((o) => o.pegawai).filter(Boolean)), kata = w.querySelector(".cari-pg").value.toLowerCase().split(/\s+/).filter(Boolean);
      const ada = pegawaiAktif(p.tanggal).filter((g) => { const t = [g.nama, g.nip, String(g.nip || "").replace(/\s/g, ""), g.jabatan, g.bidang].join(" ").toLowerCase(); return kata.every((k) => t.includes(k)); });
      kotak.innerHTML = ada.map((g) => `<button type="button" data-pg="${e(g.id)}"${sudah.has(g.id) ? " disabled" : ""}><b>${e(g.nama)}</b>${sudah.has(g.id) ? " ✓ sudah dipilih" : ""}<span class="kecil">${e([g.nip, g.jabatan].filter(Boolean).join(" · "))}</span></button>`).join("") || '<span class="kecil" style="padding:8px;display:block">Pegawai tidak ditemukan. Periksa ejaannya atau tambahkan di menu Daftar Pegawai.</span>';
      kotak.hidden = false;
    };
    const ambilPg = (w, id) => { const s = w.querySelector(".tambah-pg"), ke = s.dataset.ke; s.value = id; s.dispatchEvent(new Event("change", { bubbles: true })); const n = akar.querySelector(`.tambah-pg[data-ke="${ke}"]`); if (n) n.parentElement.querySelector(".cari-pg").focus({ preventScroll: true }); };
    akar.addEventListener("focusin", (ev) => { const w = ev.target.closest(".pilih-pg"); if (w && ev.target.classList.contains("cari-pg")) hasilPg(w); });
    akar.addEventListener("focusout", (ev) => { const w = ev.target.closest(".pilih-pg"); if (w && !w.contains(ev.relatedTarget)) w.querySelector(".hasil-pg").hidden = true; });
    akar.addEventListener("input", (ev) => { if (ev.target.classList.contains("cari-pg")) hasilPg(ev.target.closest(".pilih-pg")); });
    akar.addEventListener("keydown", (ev) => { if (!ev.target.classList.contains("cari-pg")) return; const w = ev.target.closest(".pilih-pg");
      if (ev.key === "Escape") w.querySelector(".hasil-pg").hidden = true;
      if (ev.key === "Enter") { ev.preventDefault(); const b = ev.target.value.trim() && w.querySelector("[data-pg]:not([disabled])"); if (b) ambilPg(w, b.dataset.pg); } });
    akar.addEventListener("click", (ev) => { const b = ev.target.closest(".hasil-pg [data-pg]"); if (b) ambilPg(b.closest(".pilih-pg"), b.dataset.pg); });
    akar.onchange = async (ev) => {
      if (ev.target.classList.contains("cari-pg")) return;
      const t = ev.target, d = t.dataset, p = cariGu(buka), q = !p && bukaAju ? cariAju(bukaAju) : null;
      if (t.classList.contains("pilih-sub")) return pindah(t.value, "");
      if (t.classList.contains("pilih-rek-aju")) { await simpanTunda(); rekPilih = t.value; bukaAju = ""; ajuDraf = null; return gambar(); }
      if (d.dokAju && q) { dokAju[d.dokAju] = t.checked; return segarAju(q); }
      if (q) { if (!bisaTulis) return; const u = Dana.ubah(t, q); if (!u) return;
        if (q === ajuDraf) { if (!q.isi.length) return u === "gambar" ? gambar() : segarAju(q); return simpanP(q).then((r) => { if (r) { ajuDraf = null; bukaAju = r.id; } gambar(); tandaSimpan(r ? "✓ Tersimpan" : "⚠ Belum tersimpan"); }); }
        nantiSimpan(q); if (u === "gambar") { gambar(); tandaSimpan("Menyimpan…"); } else segarAju(q); return; }
      if (d.ajuMasuk && p && bisaTulis) { const y = cariAju(t.value); if (!y || !Dana.rekCocok(y, p)) return; Dana.tambah(y, p); return simpanP(y).then((r) => { if (r) App.toast("Berkas digabungkan ke pengajuan " + Dana.noAju(y) + "."); gambar(); }); }
      if (t.classList.contains("spd-mode") && p) { spdMode = t.value; return gambar(); }
      if (t.classList.contains("pilih-dok-cek") && p) { dokPilih[p.jenis + ":" + d.dok] = t.checked; localStorage.setItem("beres_spjgu_dok", JSON.stringify(dokPilih)); akar.querySelectorAll(`.pilih-dok-cek[data-dok="${d.dok}"]`).forEach((z) => (z.checked = t.checked)); return segarkan(); }
      if (!p || !bisaTulis) return;
      { const u = Dana.ubah(t, p); if (u) { nantiSimpan(p); return u === "gambar" ? gambar() : segarkan(); } }
      const v = t.type === "checkbox" ? t.checked : String(t.value).trim();
      if (t.classList.contains("tambah-pg")) {
        const g = pegawai.find((y) => y.id === t.value); if (!g) return;
        const o = { pegawai: g.id, nama: g.nama || "", nip: g.nip || "", gol: g.golongan || "", pangkat: g.pangkat || "", jabatan: g.jabatan || "" };
        if (d.ke === "orang") (p.orang = p.orang || []).push(Object.assign(o, { peran: "Narasumber", vol: 1, satuan: "OJ", tarif: 0, pph: pphGol(o.gol) }));
        else { const n = lamaHari(p.spt || {}), contoh = (p.peserta || [])[0]; (p.peserta = p.peserta || []).push(Object.assign(o, { tingkat: tingkatBiaya(o), noSppd: "", biaya: contoh && !(p.jenis === "perjadin" && biayaDpa(p, o).length) ? salinBiaya(contoh.biaya) : biayaAwalJ(p, n, o) })); }
        nantiSimpan(p); return gambar();
      }
      if (d.tt) {   // penandatangan SPT / SPPD: ganti pejabat → nama & NIP kembali ke bawaannya; nama pegawai → NIP ikut terisi
        const [bg, f] = d.tt.split(":"), s = ((p.tt = p.tt || {})[bg] = p.tt[bg] || {});
        if (f === "jns") p.tt[bg] = { jns: v };
        else { s.jns = s.jns || TT_BAG[bg][0]; if (d.oto != null && v === d.oto) delete s[f]; else s[f] = v;
          if (f === "nama") { const g = v !== d.oto && pegawai.find((y) => y.nama === v); if (g && g.nip) s.nip = g.nip; else delete s.nip; if (!["sekda", "lain"].includes(s.jns)) delete s.pangkat;
            if (s.jns === "lain" && g) { if (!s.jabatan) s.jabatan = g.jabatan || ""; s.pangkat = pangkatSpt(g); } } }
        nantiSimpan(p); return gambar();
      }
      if (d.isi) {
        let val = v;
        if (d.isi === "tanggal" && !val) { t.value = p.tanggal || hariIni; return; }
        if (d.isi === "status" && val === "Sudah dibayar" && p.status !== val) {   // langsung tanya tanggalnya: menentukan bulan laporan
          t.value = p.status || "Draf";
          return App.sp2d.dialogCair({ status: "Sudah dibayar", label: "Tanggal dibayar / cair", nama: judulBerkas(p), nilai: rp(hitung(p).b), tgl: hariIni }).then((tgl) => { if (!tgl) return; p.status = val; p.tanggal = tgl; nantiSimpan(p); gambar(); });
        }
        if (d.isi === "rekKode") { const r = rekDpa(cariKeg(p.kegiatan)).find((y) => y.kode === val); if (r) { p.rekNama = r.nama; if (tokoLike(p) && !p.uraian) p.uraian = r.nama; } }
        p[d.isi] = val; nantiSimpan(p);
        return ["status", "rekKode"].concat(PJ ? "tanggal" : []).includes(d.isi) ? gambar() : segarkan();
      }
      if (t.classList.contains("angkut-cek") || t.classList.contains("angkut-lain")) {
        ikutDpa(p, () => { (p.spt = p.spt || {}).angkut = [...akar.querySelectorAll(".angkut-cek:checked")].map((c) => c.value).concat(akar.querySelector(".angkut-lain").value.split(",").map((x) => x.trim()).filter(Boolean)).join(", "); });
        nantiSimpan(p); return p.jenis === "perjadin" ? gambar() : segarkan();
      }
      if (t.classList.contains("inap-30")) {
        const [i, j] = d.ke.split(":").map(Number), b = p.peserta[i].biaya[j];
        if (t.checked) { if (!Number(b.tarif)) { t.checked = false; return App.toast("Isi dulu tarif hotel penuhnya, baru centang 30%.", 5000); } b.penuh = Number(b.tarif); b.tarif = Math.round(b.penuh * 0.3); }
        else { b.tarif = b.penuh; delete b.penuh; }
        nantiSimpan(p); return gambar();
      }
      if (t.classList.contains("tambah-by")) {
        const x = t.value === "" ? null : BIAYA_LAIN[Number(t.value)], i = Number(d.ke), o = p.peserta[i]; if (!x || !o) return;
        (o.biaya = o.biaya || []).push({ uraian: x[0], vol: x[2] ? x[2](lamaHari(p.spt || {}) || 1) : 1, satuan: x[1], tarif: 0, riil: false });
        nantiSimpan(p); gambar();
        const z = akar.querySelector(`[data-by="${i}:${o.biaya.length - 1}:${x[0] ? "tarif" : "uraian"}"]`); if (z) z.focus();
        return;
      }
      if (t.classList.contains("ambil-dpa")) {
        const x = t.value === "" ? null : rinciPd(p.jenis, cariKeg(p.kegiatan), p.tanggal).pilih[Number(t.value)], o = p.peserta[Number(d.ke)]; if (!x || !o) return;
        const b = biayaDari(x, lamaHari(p.spt || {})), jn = (s) => (/penginapan/i.test(s) ? "inap" : /harian/i.test(s) ? "harian" : /tiket|transport|taksi/i.test(s) ? "transport" : s);
        const kosong = (o.biaya || []).findIndex((y) => !Number(y.tarif) && jn(y.uraian || "") === jn(b.uraian));   // baris bawaan yang tarifnya masih kosong diganti
        if (kosong >= 0) o.biaya[kosong] = b; else (o.biaya = o.biaya || []).push(b);
        nantiSimpan(p); return gambar();
      }
      if (d.spt === "tujuan" && p.jenis === "perjadin_dk") {   // kecamatan tujuan → biaya transportasi DPA, hanya untuk rincian yang masih kosong / belum diubah sendiri
        const oto = JSON.stringify(biayaTujuan(p)); (p.spt = p.spt || {}).tujuan = v; const by = biayaTujuan(p);
        if (by.length) (p.peserta || []).filter((o) => !(o.biaya || []).some((b) => Number(b.tarif)) || JSON.stringify(o.biaya) === oto).forEach((o) => (o.biaya = by.map((b) => Object.assign({}, b))));
        nantiSimpan(p); return gambar();
      }
      if (d.spt) { p.spt = p.spt || {}; let vs = v; if (d.oto != null) { if (vs === d.oto) vs = ""; if (!vs) t.value = d.oto; } const ikut = ["tujuan", "tglBerangkat", "tglKembali"].includes(d.spt); if (ikut) ikutDpa(p, () => { if (d.spt === "tujuan" && p.jenis === "perjadin") angkutTujuan(p.spt, vs); else p.spt[d.spt] = vs; }); else p.spt[d.spt] = vs; nantiSimpan(p); return ikut || d.spt === "tgl" || d.spt === "format" ? gambar() : segarkan(); }
      if (d.toko) { p.toko = p.toko || {}; p.toko[d.toko] = v;
        if (d.toko === "nama") { const lama = guSemua.find((y) => y.id !== p.id && y.toko && y.toko.nama === v); if (lama) { ["pemilik", "jabatan", "alamat", "npwp"].forEach((f) => { if (!p.toko[f] && lama.toko[f]) p.toko[f] = lama.toko[f]; }); nantiSimpan(p); return gambar(); } }
        nantiSimpan(p); return segarkan(); }
      const angkaF = ["vol", "harga", "tarif", "pph"];
      const isiAngka = (f) => { const n = angkaDari(t.value); if (f === "harga" || f === "tarif") t.value = rpV(n); else t.value = angkaV(n); return n; };
      if (d.it) { const [i, f] = d.it.split(":"); p.items[Number(i)][f] = angkaF.includes(f) ? isiAngka(f) : v; nantiSimpan(p); return segarkan(); }
      if (d.pk) { const [i, f] = d.pk.split(":"); p.pakai[Number(i)][f] = f === "jml" ? (t.value = angkaV(angkaDari(t.value)), angkaDari(t.value)) : v; nantiSimpan(p); return segarkan(); }
      if (d.pj != null) { const r = p.pajak[Number(d.pj)]; r[d.f] = d.f === "tarif" ? angkaDari(t.value) : v; nantiSimpan(p); return segarkan(); }
      if (d.or) { const [i, f] = d.or.split(":"), o = p.orang[Number(i)]; o[f] = angkaF.includes(f) ? isiAngka(f) : v; if (f === "gol" && (o.pph == null || o.pph === "")) o.pph = pphGol(v); nantiSimpan(p); return segarkan(); }
      if (d.sg) { const [i, f] = d.sg.split(":"), s = (p.spt = p.spt || {}), oto = singgah(p)[Number(i)].oto[f], sg = [0, 1, 2, 3].map((z) => Object.assign({}, (s.singgah || [])[z])); sg[Number(i)][f] = v === oto ? "" : v; s.singgah = sg; if (!v) t.value = oto; nantiSimpan(p); return segarkan(); }
      if (d.vi) { const s = (p.spt = p.spt || {}), y = orVI(p), g = d.vi === "nama" && pegawai.find((z) => z.nama === v); y[d.vi] = v; if (g) { y.nip = g.nip || ""; y.jabatan = g.jabatan || ""; } else if (d.vi === "nama" && !v) { y.nip = ""; y.jabatan = ""; } s.vi = y; nantiSimpan(p); return d.vi === "nama" ? gambar() : segarkan(); }
      if (d.ps) { const [i, f] = d.ps.split(":"); p.peserta[Number(i)][f] = v; nantiSimpan(p); return segarkan(); }
      if (d.by) { const [i, j, f] = d.by.split(":"), b = p.peserta[Number(i)].biaya[Number(j)]; b[f] = f === "riil" ? v : angkaF.includes(f) ? isiAngka(f) : v; nantiSimpan(p); if (f === "tarif" && b.penuh) { delete b.penuh; return gambar(); } return segarkan(); }
    };
    // dibuka dari berkas / tab BKU: langsung ke pengajuannya
    if (AJU) { let id = ""; try { id = sessionStorage.getItem("spjgu_aju") || ""; sessionStorage.removeItem("spjgu_aju"); } catch (x) {} const q = id && cariAju(id); if (q && q.mode === AJU) { sub = q.kegiatan; bukaAju = q.id; } }
    gambar();
  },
});
