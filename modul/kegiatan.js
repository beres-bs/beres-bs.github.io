/* Modul: Sub-Kegiatan — daftar sub-kegiatan DPA (dipakai Persediaan dan SPJ) */
(function () {
  const KOLOM = [
    { key: "kode", label: "Kode sub-kegiatan", tipe: "teks", petunjuk: "Contoh: 5.01.01.2.06.0001" },
    { key: "nama", label: "Nama sub-kegiatan", tipe: "teks", wajib: true },
    { key: "singkatan", label: "Nama singkat", tipe: "teks", petunjuk: "Contoh: Logistik, Litbang, Dok PD" },
  ];
  App.daftarModul({
    id: "kegiatan",
    judul: "Sub-Kegiatan",
    ikon: "📋",
    koleksi: ["kegiatan"],
    perTahun: true,
    kolom: KOLOM,
    async tampil(el) {
      await App.crud(el, {
        judul: "Sub-Kegiatan",
        judulSatuan: "Sub-Kegiatan",
        keterangan: "Sub-kegiatan DPA. Dipakai di Barang Masuk dan di data Kontrak SPJ, serta untuk mencocokkan dengan LRA / SIPD Fungsional.",
        koleksi: "kegiatan",
        tetap: { tahun: App.K.tahun },
        kolom: KOLOM,
        urut: (a, b) => String(a.kode || a.nama).localeCompare(String(b.kode || b.nama), "id"),
        async sebelumHapus(id) {
          if ((await App.db.semua("masuk")).some((r) => r.kegiatan === id) || (await App.db.semua("kontrak")).some((r) => r.kegiatan === id)) {
            App.toast("Sub-kegiatan ini sudah dipakai di Barang Masuk atau Kontrak, jadi tidak bisa dihapus.", 5000);
            return false;
          }
          return true;
        },
      });
    },
  });
})();
