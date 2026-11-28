/* =====================================================================
   PENGATURAN APLIKASI
   Ini satu-satunya file yang biasanya perlu Anda ubah.
   ===================================================================== */
window.KONFIG = {
  // Nama aplikasi (tampil di menu & judul tab browser)
  namaAplikasi: "BERES",
  kepanjangan: "Barang & SPJ Rapi, Enak, Siap",
  instansi: "Bappeda-Litbang Kab. Bengkulu Selatan",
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
  },

  /* SUSUNAN MENU
     - Setiap nama dalam tanda kutip = satu file di folder "modul".
     - Untuk MENYEMBUNYIKAN menu: beri // di depan barisnya (data tetap aman).
     - Untuk MENAMBAH menu: buat file baru di folder "modul"
       (salin modul/_contoh.js), lalu tulis namanya di tempat yang diinginkan. */
  menu: [
    "beranda",

    { judul: "SPJ", ikon: "🧾", modul: [
        "spj-kontrak",
        "spj-penyedia",
        "spj-penandatangan",
    ]},

    { judul: "Barang", ikon: "📦", sub: [
        { judul: "Persediaan", ikon: "🗃️", modul: [
            "barang",
            "kegiatan",
            "masuk",
            "keluar",
            "rekap",
        ]},
        { judul: "KIR", ikon: "🚪", modul: [
            "kir",
            "ruangan",
        ]},
        { judul: "KIB", ikon: "🏛️", modul: [
            "kib-a",
            "kib-b",
            "kib-c",
            "kib-d",
            "kib-e",
            "kib-f",
        ]},
    ]},

    { judul: "Lainnya", ikon: "⚙️", modul: [
        "impor",
        "pengguna",
        "data",
        // "_contoh",
    ]},
  ],

  /* PERAN PENGGUNA
     - lihat : menu besar yang boleh dibuka & dicetak
     - tulis : menu besar yang boleh ditambah / diubah / dihapus
     - "semua" = semua menu (termasuk Pengguna dan Data & Cadangan)
     Isi dengan judul menu besar ("SPJ", "Barang", "Lainnya")
     atau judul sub-kategori ("Persediaan", "KIB", "KIR").
     Peran baru boleh ditambah. Setelah mengubah bagian ini, Admin cukup
     masuk (login) sekali agar aturan keamanan server ikut diperbarui.    */
  peran: {
    "Admin":                     { lihat: "semua",           tulis: "semua" },
    "Operator SPJ":              { lihat: ["SPJ"],           tulis: ["SPJ"] },
    "Operator Barang":           { lihat: ["Barang"],        tulis: ["Barang"] },
    "Operator Persediaan":       { lihat: ["Persediaan"],    tulis: ["Persediaan"] },
    "Operator Aset (KIB & KIR)": { lihat: ["KIB", "KIR"],    tulis: ["KIB", "KIR"] },
    "Operator SPJ & Barang":     { lihat: ["SPJ", "Barang"], tulis: ["SPJ", "Barang"] },
    "Pimpinan":                  { lihat: ["SPJ", "Barang"], tulis: [] },
  },

  // Login memakai NIP. Di belakang layar NIP diubah menjadi NIP@domainLogin
  // (tidak perlu domain asli, cukup jangan diubah setelah ada pengguna).
  domainLogin: "beres-bappeda.id",

  // Kelompok barang persediaan (urutan = urutan di rekap)
  kelompok: [
    "Alat Tulis Kantor",
    "Kertas dan Cover",
    "Bahan Cetak",
    "Benda Pos",
    "Bahan Komputer",
    "Alat Listrik",
    "Bahan Logistik Lainnya",
  ],

  // Pilihan isian yang dipakai di banyak menu (boleh ditambah)
  pilihan: {
    kondisi: ["Baik", "Kurang Baik", "Rusak Berat"],
    asalUsul: ["Pembelian", "Hibah", "Hasil Pembangunan", "Lainnya"],
    peran: ["Pengguna Anggaran", "Kuasa Pengguna Anggaran", "PPK", "PPTK", "Bendahara Pengeluaran", "Pejabat Pengadaan", "PPHP / Pemeriksa", "Pengurus Barang", "Lainnya"],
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
