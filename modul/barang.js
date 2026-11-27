/* Modul: Master Barang Persediaan — daftar nama barang per kelompok */
(function () {
  const urutKel = App.K.kelompok || [];
  const KOLOM = [
    { key: "nama", label: "Nama barang", tipe: "teks", wajib: true },
    { key: "kelompok", label: "Kelompok", tipe: "pilih", pilihan: urutKel, wajib: true },
    { key: "satuan", label: "Satuan", tipe: "teks", bawaan: "Buah", petunjuk: "Contoh: Buah, Rim, Kotak, Lembar, Pak" },
    { key: "kode", label: "Kode barang (opsional)", tipe: "teks" },
  ];
  App.daftarModul({
    id: "barang",
    judul: "Master Barang",
    ikon: "🏷️",
    koleksi: ["barang"],
    kolom: KOLOM,
    async tampil(el) {
      await App.crud(el, {
        judul: "Master Barang Persediaan",
        judulSatuan: "Barang",
        keterangan: "Daftar nama barang persediaan. Harga tidak diisi di sini, tetapi di Barang Masuk, karena barang yang sama bisa dibeli dengan harga berbeda.",
        koleksi: "barang",
        kolom: KOLOM,
        saring: { key: "kelompok", label: "kelompok", pilihan: urutKel },
        urut: (a, b) => urutKel.indexOf(a.kelompok) - urutKel.indexOf(b.kelompok) || String(a.nama).localeCompare(b.nama, "id"),
        async sebelumHapus(id) {
          const pakai = (await App.db.semua("masuk")).some((r) => r.barang === id) || (await App.db.semua("keluar")).some((r) => r.barang === id);
          if (pakai) { App.toast("Barang ini sudah dipakai di Barang Masuk/Keluar, jadi tidak bisa dihapus.", 5000); return false; }
          return true;
        },
      });
    },
  });
})();
