/* =====================================================================
   CONTOH MODUL BARU — salin file ini untuk membuat menu baru.

   1. Salin file ini, beri nama baru, misalnya  modul/kendaraan.js
   2. Ganti  id: "_contoh"  menjadi  id: "kendaraan"  (harus sama dengan nama file)
   3. Ganti  koleksi  menjadi nama baru (tempat datanya disimpan), misalnya "kendaraan"
   4. Ubah judul, ikon, dan daftar KOLOM sesuai kebutuhan
      Jenis kolom: teks, angka, rupiah, pilih, tanggal, catatan
   5. Buka config.js, tulis  "kendaraan",  di bagian menu yang diinginkan
      (misalnya di bawah SPJ, atau di bawah Barang > KIB)
   6. Muat ulang (refresh) halaman — menu baru muncul

   Untuk menyembunyikan menu: cukup beri // di depan namanya di config.js.
   Datanya tidak ikut terhapus, jadi aman diaktifkan lagi kapan saja.
   ===================================================================== */
(function () {
  const KOLOM = [
    { key: "judul", label: "Judul", tipe: "teks", wajib: true },
    { key: "tanggal", label: "Tanggal", tipe: "tanggal" },
    { key: "jenis", label: "Jenis", tipe: "pilih", pilihan: ["Penting", "Biasa"] },
    { key: "nilai", label: "Nilai (Rp)", tipe: "rupiah" },
    { key: "isi", label: "Isi catatan", tipe: "catatan", sembunyiDiTabel: true },
  ];
  App.daftarModul({
    id: "_contoh",
    judul: "Catatan (contoh)",
    ikon: "📝",
    koleksi: ["contoh"],
    kolom: KOLOM,
    async tampil(el) {
      await App.crud(el, {
        judul: "Catatan (contoh)",
        judulSatuan: "Catatan",
        keterangan: "Contoh modul sederhana: cukup sebutkan kolomnya, tabel dan form jadi sendiri.",
        koleksi: "contoh",
        kolom: KOLOM,
        total: ["nilai"],
        urut: (a, b) => String(b.tanggal || "").localeCompare(String(a.tanggal || "")),
      });
    },
  });
})();
