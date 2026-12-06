/* Modul: KIB F — Konstruksi Dalam Pengerjaan */
(function () {
  const P = App.K.pilihan || {};
  const KOLOM = [
    { key: "nama", label: "Nama / jenis barang", tipe: "teks", wajib: true },
    { key: "bangunan", label: "Bangunan (P / SP / D)", tipe: "pilih", pilihan: ["Permanen", "Semi Permanen", "Darurat"], sembunyiDiTabel: true },
    { key: "bertingkat", label: "Bertingkat", tipe: "pilih", pilihan: ["Tidak bertingkat", "Bertingkat"], sembunyiDiTabel: true },
    { key: "beton", label: "Beton", tipe: "pilih", pilihan: ["Beton", "Tidak beton"], sembunyiDiTabel: true },
    { key: "luas", label: "Luas (m²)", tipe: "angka" },
    { key: "letak", label: "Letak / lokasi", tipe: "catatan" },
    { key: "tglDokumen", label: "Tanggal dokumen", tipe: "tanggal", sembunyiDiTabel: true },
    { key: "noDokumen", label: "Nomor dokumen", tipe: "teks", sembunyiDiTabel: true },
    { key: "tglMulai", label: "Tanggal mulai", tipe: "tanggal" },
    { key: "statusTanah", label: "Status tanah", tipe: "teks", sembunyiDiTabel: true },
    { key: "kodeTanah", label: "Nomor kode tanah", tipe: "teks", sembunyiDiTabel: true },
    { key: "asal", label: "Asal usul pembiayaan", tipe: "pilih", pilihan: P.asalUsul || [], sembunyiDiTabel: true },
    { key: "harga", label: "Nilai kontrak (Rp)", tipe: "rupiah" },
    { key: "ket", label: "Keterangan", tipe: "catatan", sembunyiDiTabel: true },
  ];
  App.daftarModul({
    id: "kib-f", judul: "KIB F · Konstruksi Dlm Pengerjaan", ikon: "🏗️", koleksi: ["kib_f"], kolom: KOLOM,
    async tampil(el) {
      await App.kibCrud(el, {
        judul: "KIB F — Konstruksi Dalam Pengerjaan", judulSatuan: "Konstruksi Dalam Pengerjaan", koleksi: "kib_f", kolom: KOLOM, total: ["harga"],
        keterangan: "Kartu Inventaris Barang F: pekerjaan konstruksi yang belum selesai pada akhir periode.",
        urut: (a, b) => String(a.nama).localeCompare(String(b.nama), "id"),
      });
    },
  });
})();
