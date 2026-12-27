# BERES — Barang & SPJ Rapi, Enak, Siap

Aplikasi web SPJ dan Barang (Persediaan + KIB), Bappeda-Litbang Kab. Bengkulu Selatan.

## Cara membuka

Buka folder ini, lalu klik dua kali **index.html**. Aplikasi akan terbuka di Chrome/Edge.
Kalau file itu malah terbuka di Notepad: klik kanan index.html, pilih Open with, lalu pilih Chrome.

Dalam mode coba, data tersimpan di browser laptop ini saja.
Buat cadangan secara rutin lewat menu **Data & Cadangan → Unduh cadangan**.

## Susunan menu

```
🏠 Beranda
🧾 SPJ
    Kontrak & Pencairan · Penyedia · Penandatangan
📦 Barang
    PERSEDIAAN : Master Barang · Sub-Kegiatan · Barang Masuk · Barang Keluar · Rekap Bulanan
    KIB        : A Tanah · B Peralatan & Mesin · C Gedung & Bangunan
                 D Jalan, Irigasi & Jaringan · E Aset Tetap Lainnya · F Konstruksi Dlm Pengerjaan
    KIR        : Kartu Inventaris Ruangan · Daftar Ruangan (termasuk Gudang)
⚙️ Lainnya
    Impor Data · Pengguna (khusus Admin) · Data & Cadangan
```

## Persediaan: cetak & laporan

- **Cetak Rincian & Rekap** (Persediaan): Daftar Barang Persediaan / Stock Opname (Permendagri 108/2016), dengan format sama seperti file REKAP PERSEDIAAN. Bisa satu bulan atau **seluruh bulan Januari–Desember** sekaligus, dicetak F4 mendatar atau diekspor ke Excel.
  Pilihan *"Pemakaian = saldo + pembelian"* (barang habis pakai, sisa 0) aktif otomatis selama Barang Keluar belum diisi.
- **Persediaan per Sub-Kegiatan**: matriks Bidang/Sub-Kegiatan × jenis belanja (kode rekening), untuk dicocokkan dengan LRA. Klik sub-kegiatan untuk melihat rincian barangnya.
- **Anggaran → Daftar Sub-Kegiatan & Sisa Pagu**: pagu tiap sub-kegiatan, nilai yang sudah dikontrak, sisa pagu, bidang, dan PPTK.
- **Anggaran → Isi DPA (Barang & Harga)**: melihat dan mencetak isi DPA per rekening: barang/jasa, volume, harga, dan perubahannya.

## Impor DPA / DPA Perubahan

Menu **Lainnya → Impor Data**, lalu pilih PDF **Rekap Belanja** dari SIPD. Contohnya:
- `DPA 2026 Bappeda Litbang\rekap belanja Kegiatan.pdf` (DPA murni)
- `#PERUBAHAN 2026\DPA P 2026\New folder\rekap Belanja.pdf` (DPA Perubahan)

Isinya masuk ke menu **Sub-Kegiatan**: kode, nama, kegiatan, program, sumber dana, pagu DPA, dan pagu DPA Perubahan.
Sub-kegiatan yang sudah ada dicocokkan berdasarkan kode (atau nama), jadi tidak dobel, dan nama singkat yang sudah diisi tetap dipertahankan.
PDF DPA yang dicap atau ditandatangani lalu di-scan tidak bisa dibaca. Gunakan PDF cetakan langsung dari SIPD.

## Impor data dari BMD

Menu **Lainnya → Impor Data**, lalu pilih file Excel KIB hasil ekspor BMD. Yang sudah dikenali: KIB B, semua sheet.
Akan muncul layar pemeriksaan: total per sheet dicocokkan dengan baris "Jumlah" di file, kode ruang ditampilkan, dan baris janggal ditandai. Setelah dicek, klik **Impor**.
Impor ulang file yang sama tidak membuat data dobel, karena patokannya Kode Barang + Register.

> Folder **DATA** hanya untuk menyimpan file sumber di laptop. Folder ini **tidak ikut diunggah ke GitHub**, karena sudah dikecualikan lewat `.gitignore`.

## Login & peran

- **Saat online:** pengguna masuk dengan **NIP + kata sandi**. Admin menambah pengguna dan mengatur perannya di menu **Pengguna**.
- **Peran** (diatur di `config.js` bagian `peran`): Admin, Operator SPJ, Operator Barang, Operator SPJ & Barang, Pimpinan (hanya lihat dan cetak).
- **Mode coba** (membuka index.html dari laptop): tidak ada login. Pilih **"Coba lihat sebagai"** di kiri bawah untuk melihat tampilan setiap peran.
- **Jejak perubahan:** setiap baris data mencatat siapa yang membuat dan siapa yang terakhir mengubah. Arahkan mouse ke baris, atau buka Ubah.
- Cara membuat aplikasi online ada di **PANDUAN ONLINE.md**.

## Isi folder

```
APK Persediaan dan SPJ\
├─ index.html          halaman utama (jangan diubah)
├─ config.js           PENGATURAN: nama aplikasi, susunan menu, kelompok barang, pilihan isian
├─ inti\               mesin aplikasi (menu, penyimpanan, tabel & form)
└─ modul\              SATU FILE = SATU MENU
    ├─ spj-*.js        menu SPJ
    ├─ barang.js, kegiatan.js, masuk.js, keluar.js, rekap.js   menu Persediaan
    ├─ kib-a.js … kib-f.js                                     menu KIB
    ├─ beranda.js, data.js
    └─ _contoh.js      contoh untuk membuat menu baru
```

## Menambah atau mengurangi menu

Semua diatur di `config.js`, pada bagian `menu`:

```js
{ judul: "Barang", ikon: "📦", sub: [
    { judul: "KIB", modul: [
        "kib-a",
        // "kib-d",      <- beri // di depan = menu disembunyikan (data tetap aman)
        "kib-b",
    ]},
]},
```

**Menambah menu baru:**
1. Salin `modul\_contoh.js`, lalu beri nama baru, misalnya `modul\kendaraan.js`.
2. Di dalam file itu, ganti `id` dan `koleksi` dengan nama baru tersebut, lalu ubah judul dan kolomnya.
   Jenis kolom yang tersedia: `teks`, `angka`, `rupiah`, `pilih`, `tanggal`, `catatan`.
3. Tulis `"kendaraan",` di bagian menu yang diinginkan di `config.js`.
4. Refresh halaman.

**Menambah menu besar baru**, misalnya "Kepegawaian": tambahkan baris berikut di config.js:
`{ judul: "Kepegawaian", ikon: "👥", modul: [ "nama-file" ] },`

Pilihan isian yang sering dipakai (kondisi barang, asal usul, peran penandatangan, bank) juga bisa ditambah di `config.js`, pada bagian `pilihan`.

## Rencana tahap berikutnya

| Tahap | Isi | Status |
|---|---|---|
| 1 | Kerangka modul, menu SPJ & Barang (Persediaan + KIB A–F) | ✅ selesai |
| 2 | Online: GitHub Pages + Firebase (login Google, data aman) | berikutnya |
| 3 | Pindahkan data dari REKAP PERSEDIAAN 2026.xlsx dan data KIB yang ada | |
| 4 | Impor PDF / Excel dengan layar pemeriksaan | |
| 5 | Cetak dokumen SPJ: Kwitansi, SP, BAPB, BASTHP, BAP, SPTJ, SPTJM (F4) | |
| 6 | Cetak KIB per jenis dan rekap aset | |
