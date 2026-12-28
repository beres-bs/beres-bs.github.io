/* =====================================================================
   PENGATURAN APLIKASI
   Ini satu-satunya file yang biasanya perlu Anda ubah.
   ===================================================================== */
window.KONFIG = {
  // Nama aplikasi (tampil di menu & judul tab browser)
  namaAplikasi: "BERES",
  kepanjangan: "Barang, E-Inventaris, Realisasi & E-SPJ",
  slogan: "Sekali input, semua beres.",
  instansi: "Bappeda-Litbang Kab. Bengkulu Selatan",
  // Keamanan: keluar otomatis bila tidak ada aktivitas sekian menit (0 = tidak pernah).
  // Login juga otomatis berakhir saat browser/tab ditutup.
  keluarOtomatisMenit: 30,
  // Tahun anggaran bawaan. Pengguna memilih tahun saat masuk & bisa menggantinya di bilah atas.
  tahun: 2026,
  tahunAwal: 2026,   // pilihan tahun: dari tahunAwal sampai tahun depan (sekarang 2026 & 2027)

  // Kop untuk dokumen cetak (KIR, KIB, dst.)
  kop: {
    provinsi: "Bengkulu",
    kabupaten: "Bengkulu Selatan",
    opd: "Badan Perencanaan Pembangunan Daerah, Penelitian dan Pengembangan",
    kodeOpd: "",
    kota: "Manna",   // tempat penandatanganan
    kuasaPenggunaBarang: "-",   // diisi bila ada KPB (UPTD)
    // KOP SURAT RESMI (SK, BAST, absen, dll.) — sesuai contoh kop dinas: logo kiri, baris tebal di tengah, alamat, garis ganda
    pemda: "PEMERINTAH KABUPATEN BENGKULU SELATAN",
    opdBaris: ["BADAN PERENCANAAN PEMBANGUNAN DAERAH", "DAN PENELITIAN PENGEMBANGAN", "(BAPPEDA - LITBANG)"],
    alamat: "Jln. Affan Bachsin Telp. Fax. (0739) 21475  M A N N A",
    logo: "inti/logo-bs.png",
    // KOP LAIN untuk SPT / SPD yang ditandatangani Sekretaris Daerah atau Bupati (dipilih di menu Perjalanan Dinas)
    setda: { opdBaris: ["SEKRETARIAT DAERAH"],   // alamat bisa diubah per berkas; "Laman" selalu mulai baris baru
      alamat: "Jalan Raya Padang Panjang No.01, Telepon (0739) 21001, Faksimile (0739) 21396 Laman : setda.bengkuluselatan.go.id, Pos-el : setda@bengkuluselatankab.go.id" },
    bupati: { logo: "inti/garuda.png" },                       // Garuda di tengah + "BUPATI <KABUPATEN>"
    // KEPALA KIB (tab "KIB Awal"), ditulis persis seperti di file KIB dari aplikasi BMD
    bmd: {
      kodeLokasi: "11.18.00.15.01.01.01",
      pemprov: "06 Bengkulu",
      bidangLokasi: "Bidang Perencanaan Bidang Perencanaan",
      bidang: "15 Bidang Perencanaan",          // khusus KIB A (kepala versi lama aplikasi BMD)
      unit: "01 Badan Perencanaan Pembangunan Daerah dan Penelitian Pengembangan",
      upb: "01 Badan Perencanaan Pembangunan Daerah dan Penelitian Pengembangan",
    },
  },

  /* SUSUNAN MENU
     - Setiap nama dalam tanda kutip = satu file di folder "modul".
     - Untuk MENYEMBUNYIKAN menu: beri // di depan barisnya (data tetap aman).
     - Untuk MENAMBAH menu: buat file baru di folder "modul"
       (salin modul/_contoh.js), lalu tulis namanya di tempat yang diinginkan. */
  menu: [
    "beranda",

    { judul: "Kepegawaian", ikon: "🧑‍💼", modul: [
        "spj-penandatangan",   // Penandatangan (PA, PPK, PPTK, Bendahara, Pengurus Barang …) — dipakai SPJ, Persediaan, KIR, SK
        "spj-pegawai",         // Daftar Pegawai (nama, NIP, pangkat/golongan, jabatan, bidang) — untuk SPT / SPPD, Pemegang Barang, absen
    ]},

    { judul: "SPJ", ikon: "🧾", modul: [
        "spj-kontrak",
        "spj-penyedia",
        "spj-gu",              // SPJ GU (UP/GU): belanja toko, meterai, honorarium — masuk Laporan SPJ Bulanan
        "spj-perjadin",        // Perjalanan Dinas biasa & dalam kota: SPT, SPD, rincian, riil, kwitansi, laporan — data sama dengan SPJ GU
        "spj-panjar",          // Telaah Panjar & NPD per rekening (berkas dari SPJ GU & Perjalanan Dinas)
        "spj-telaah-gu",       // Telaah GU per rekening
        "spj-ls",              // SPJ LS per sub-kegiatan: pilih kontrak → pencairan per termin → 12 berkas (Kwitansi, SP, BA, SPTJ/SPTJM, Ringkasan Kontrak, Pengantar)
        "spj-laporan",         // Laporan SPJ Bulanan: SPJ Fungsional, Lap. Pengeluaran Kas & Buku Kas Bantu, Rincian per Objek, cocokkan SIPD
    ]},

    { judul: "Anggaran", ikon: "💰", modul: [
        "kegiatan",            // Daftar Sub-Kegiatan & Sisa Pagu
        "rincian-dpa",         // Isi DPA (Barang & Harga) per rekening & barang (lihat / cetak F4)
        "kontrak-ekatalog",    // Surat Pesanan e-Katalog per sub-kegiatan vs pagu
        "cocok-sp",            // Cocokkan SP – DPA: barang SP disandingkan dengan DPA, rekeningnya ditetapkan (Admin)
        "realisasi-anggaran",  // hasil upload LRA & SPJ Fungsional per bulan (upload & hapus: Admin)
    ]},

    { judul: "Barang", ikon: "📦", sub: [
        { judul: "Persediaan", ikon: "🗃️", modul: [
            "barang",              // Master Barang (Admin)
            "persediaan-sub",      // pilih sub-kegiatan & bulan → tab Barang Masuk (pembelian, BAST per rekening) · Barang Keluar (pemakaian) · Cetak Laporan · Kontrol DPA · Kontrol Kontrak/SP
            "laporan-persediaan",  // KHUSUS ADMIN: Cetak Laporan Persediaan lengkap — bulan / triwulan / semester / akhir tahun / s.d.,
                                   // per sub-kegiatan (satu / semua), rincian & rekap OPD, stock opname, kontrol semua sub-kegiatan
            "cek-realisasi",       // Cek Kesesuaian SPJ: Barang Masuk vs SPJ Fungsional / LRA (operator: bidangnya; upload SPJ hanya Admin)
            "cetak-persediaan",    // Rincian & Rekap seluruh OPD per bulan (Admin)
        ]},
        { judul: "KIR", ikon: "🚪", modul: [
            "kir",
            "ruangan",
        ]},
        { judul: "Pemegang Barang", ikon: "🤝", modul: [
            "pemegang",            // Laptop & Kendaraan Dinas: pemegang, BASTB, SK Pemegang, Berita Acara Kembali
        ]},
        { judul: "KIB", ikon: "🏛️", modul: [
            "kib-a",
            "kib-b",
            "kib-c",
            "kib-d",
            "kib-e",
            "kib-f",
            "penghapusan",         // Penghapusan Barang: calon (Rusak Berat) → usulan + surat Word → proses → SK (tidak menghapus data KIB)
        ]},
    ]},

    { judul: "Lainnya", ikon: "⚙️", modul: [
        "impor",               // ⤒ Pusat Upload: satu tempat untuk semua file (DPA, SP, SPJ Fungsional/LRA, KIB)
        "monitoring",          // Admin: Monitoring Input per bidang, per sub-kegiatan & per akun
        "hapus-upload",        // Admin: hapus data DPA / SP / kontrak hasil upload dengan centang
        "pengguna",
        "aktivitas",           // Admin: Catatan Aktivitas — siapa menambah/mengubah/menghapus apa & kapan
        "data",
        // "_contoh",
    ]},
  ],

  /* PERAN PENGGUNA
     - lihat : menu besar yang boleh dibuka & dicetak
     - tulis : menu besar yang boleh ditambah / diubah / dihapus
     - "semua" = semua menu (termasuk Pengguna dan Data & Cadangan)
     Isi dengan judul menu besar ("SPJ", "Barang", "Lainnya"),
     judul sub-kategori ("Persediaan", "KIB", "KIR"), atau nama menu satuan ("spj-kontrak").
     Peran baru boleh ditambah. Setelah mengubah bagian ini, Admin cukup
     masuk (login) sekali agar aturan keamanan server ikut diperbarui.    */
  peran: {
    "Admin":                     { lihat: "semua",                       tulis: "semua" },
    // Anggaran (Daftar Sub-Kegiatan & Sisa Pagu, Kontrak e-Katalog): hanya Admin yang boleh mengubah, peran lain hanya melihat
    "Operator SPJ":              { lihat: ["SPJ", "Kepegawaian", "Anggaran"], tulis: ["SPJ"] },   // Daftar Pegawai: lihat saja
    "Operator Barang":           { lihat: ["Barang", "Anggaran"],        tulis: ["Barang"] },
    "Operator Persediaan":       { lihat: ["Persediaan", "Anggaran"],    tulis: ["Persediaan"] },
    "Operator Aset (KIB & KIR)": { lihat: ["KIB", "KIR", "Pemegang Barang"], tulis: ["KIB", "KIR", "Pemegang Barang"] },
    "Operator SPJ & Barang":     { lihat: ["SPJ", "Anggaran", "Barang"], tulis: ["SPJ", "Barang"] },
    // PPTK: hanya MELIHAT (KIR = Kartu Inventaris Ruangan + Daftar Ruangan, ruangan bidangnya saja; Pemegang Barang = laptop/kendaraan yang dipegang pegawai bidangnya) & mencetak (tidak bisa mengubah). Data dibatasi bidangnya: centang Bidang di menu Pengguna.
    // Stafnya bisa dibuatkan akun per sub-kegiatan (menu Pengguna → "Sub-kegiatan yang dikerjakan" & "PPTK atasan")
    // Bila PPTK / stafnya perlu menginput SPJ, Admin cukup mencentang peran "Operator SPJ" juga di menu Pengguna (data tetap per bidang/sub-kegiatan)
    "PPTK":                      { lihat: ["SPJ", "Anggaran", "Persediaan", "KIR", "Pemegang Barang", "Kepegawaian"], tulis: [] },
    // Pimpinan: melihat & mencetak semua menu kerja (tidak termasuk menu Admin di "Lainnya"), tidak bisa mengubah
    "Pimpinan":                  { lihat: ["Kepegawaian", "SPJ", "Anggaran", "Barang"], tulis: [] },
    // Data Kepegawaian (Daftar Pegawai): hanya Admin & akun yang dicentang peran ini oleh Admin di menu Pengguna
    "Operator Kepegawaian":      { lihat: ["Kepegawaian"],                tulis: ["Kepegawaian"] },
    // Penyedia (pihak luar): hanya melihat kontrak & data perusahaannya SENDIRI (dipilih Admin di menu Pengguna)
    "Penyedia":                  { lihat: ["spj-kontrak", "spj-penyedia"], tulis: [] },
  },
  // Urutan peran di centang peran & daftar Pengguna (peran baru yang tidak ditulis di sini tampil paling bawah)
  urutanPeran: ["Admin", "Pimpinan", "PPTK", "Operator SPJ", "Operator Persediaan", "Operator Barang",
    "Operator SPJ & Barang", "Operator Aset (KIB & KIR)", "Operator Kepegawaian", "Penyedia"],
  // Menu yang HANYA boleh diubah Admin (peran lain tetap bisa melihat & memilihnya di Barang Masuk/Keluar)
  hanyaAdmin: ["barang", "cek-realisasi"],   // Master Barang Persediaan; unggah SPJ Fungsional / LRA
  // Menu yang HANYA terlihat oleh Admin
  hanyaAdminLihat: ["laporan-persediaan", "cetak-persediaan", "monitoring", "hapus-upload", "aktivitas"],

  // Login memakai NIP. Di belakang layar NIP diubah menjadi NIP@domainLogin
  // (tidak perlu domain asli, cukup jangan diubah setelah ada pengguna).
  domainLogin: "beres-bappeda.id",

  // Kelompok barang persediaan (urutan = urutan di Rekap & Rincian, sama dengan file REKAP PERSEDIAAN)
  kelompok: [
    "Alat Tulis Kantor",
    "Kertas dan Cover",
    "Bahan Cetak",
    "Benda Pos",
    "Bahan Komputer",
    "Suku Cadang Alat Angkutan",
    "Perabot Kantor",
    "Alat/Bahan untuk Kegiatan Kantor Lainnya",
    "Alat Listrik",
  ],
  // Kode rekening belanja tiap kelompok (untuk laporan per sub-kegiatan), penulisan sama dengan DPA SIPD 2026.
  // Semua kode sudah dicocokkan dengan DPA Rincian Belanja dan LRA SIPD 2026 (Suku Cadang 00013, Alat Listrik 00031).
  rekeningKelompok: {
    "Alat Tulis Kantor": "5.1.02.01.001.00024",
    "Kertas dan Cover": "5.1.02.01.001.00025",
    "Bahan Cetak": "5.1.02.01.001.00026",
    "Benda Pos": "5.1.02.01.001.00027",
    "Bahan Komputer": "5.1.02.01.001.00029",
    "Perabot Kantor": "5.1.02.01.001.00030",
    "Alat Listrik": "5.1.02.01.001.00031",
    "Alat/Bahan untuk Kegiatan Kantor Lainnya": "5.1.02.01.001.00036",
    "Suku Cadang Alat Angkutan": "5.1.02.01.001.00013",
  },
  // Bidang (pengelompokan sub-kegiatan di laporan & pembagian kerja akun per bidang)
  bidang: [
    "Sekretariat",
    "Bidang Perencanaan, Pengendalian dan Evaluasi Pembangunan Daerah",
    "Bidang Perekonomian, SDA dan Infrastruktur",
    "Bidang Pemerintahan dan Pembangunan Manusia",
    "Bidang Penelitian dan Pengembangan",
    "Lainnya",
  ],
  // Kode bidang di nomor surat SPJ (mis. 900/31/BAPB/Bappeda-Litbang/B.2/XII/2026)
  kodeBidang: {
    "Sekretariat": "B.1",
    "Bidang Perencanaan, Pengendalian dan Evaluasi Pembangunan Daerah": "B.2",
    "Bidang Perekonomian, SDA dan Infrastruktur": "B.3",
    "Bidang Pemerintahan dan Pembangunan Manusia": "B.4",
    "Bidang Penelitian dan Pengembangan": "B.5",
  },

  // Pilihan isian yang dipakai di banyak menu (boleh ditambah)
  pilihan: {
    kondisi: ["Baik", "Kurang Baik", "Rusak Berat"],
    asalUsul: ["Pembelian", "Hibah", "Hasil Pembangunan", "Lainnya"],
    peran: ["Pengguna Anggaran", "Kuasa Pengguna Anggaran", "PPK", "PPTK", "Bendahara Pengeluaran", "PPK-SKPD (Penatausahaan Keuangan)", "Pejabat Pengadaan", "PPHP / Pemeriksa", "Pengurus Barang",
      "Bupati", "Sekretaris Daerah", "Plt. Kepala Badan", "Sekretaris Badan", "Lainnya"],   // 4 peran ini: pilihan penandatangan SPT / SPD
    bank: ["Bank Bengkulu", "BRI", "BNI", "Mandiri", "BSI", "Lainnya"],
  },

  /* TEMPAT MENYIMPAN DATA
     "otomatis" = dibuka dari file di laptop -> mode coba (lokal);
                  dibuka dari alamat internet -> Firebase (online)
     "lokal"    = selalu di browser ini saja
     "firebase" = selalu online (bagian firebase di bawah harus diisi) */
  penyimpanan: "otomatis",

  // Diisi nanti dari Firebase Console > Project settings > Your apps
  // (apiKey ini bukan kata sandi; keamanan data diatur oleh aturan Firestore)
  firebase: {
    apiKey: "AIzaSyAMhgNSWFWAcVqVwnQywm1-Z9VD6E4LpfI",
    authDomain: "beres-bappeda.firebaseapp.com",
    projectId: "beres-bappeda",
    storageBucket: "beres-bappeda.firebasestorage.app",
    messagingSenderId: "680028860662",
    appId: "1:680028860662:web:401636f25c1d09bb753cd7",
  },
};
