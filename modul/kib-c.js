/* Modul: KIB C — Gedung dan Bangunan */
(function () {
  const P = App.K.pilihan || {};
  const KOLOM = [
    { key: "nama", label: "Nama / jenis bangunan", tipe: "teks", wajib: true },
    { key: "kode", label: "Kode barang", tipe: "teks" },
    { key: "register", label: "Register", tipe: "teks" },
    { key: "penggunaan", label: "Penggunaan", tipe: "teks", sembunyiDiTabel: true },
    { key: "kondisi", label: "Kondisi", tipe: "pilih", pilihan: P.kondisi || [], bawaan: "Baik" },
    { key: "bertingkat", label: "Bertingkat", tipe: "pilih", pilihan: ["Tidak bertingkat", "Bertingkat"], sembunyiDiTabel: true },
    { key: "beton", label: "Beton", tipe: "pilih", pilihan: ["Beton", "Tidak beton"], sembunyiDiTabel: true },
    { key: "luasLantai", label: "Luas lantai (m²)", tipe: "angka" },
    { key: "letak", label: "Letak / alamat", tipe: "catatan" },
    { key: "tglDokumen", label: "Tanggal dokumen", tipe: "tanggal", sembunyiDiTabel: true },
    { key: "noDokumen", label: "Nomor dokumen", tipe: "teks", sembunyiDiTabel: true },
    { key: "luasTanah", label: "Luas tanah (m²)", tipe: "angka", sembunyiDiTabel: true },
    { key: "statusTanah", label: "Status tanah", tipe: "teks", sembunyiDiTabel: true },
    { key: "kodeTanah", label: "Nomor kode tanah", tipe: "teks", sembunyiDiTabel: true },
    { key: "tahun", label: "Tahun", tipe: "teks" },
    { key: "asal", label: "Asal usul", tipe: "pilih", pilihan: P.asalUsul || [], sembunyiDiTabel: true },
    { key: "harga", label: "Harga (Rp)", tipe: "rupiah" },
    { key: "ket", label: "Keterangan", tipe: "catatan" },
  ];
  App.daftarModul({
    id: "kib-c", judul: "KIB C · Gedung & Bangunan", ikon: "🏢", koleksi: ["kib_c"], kolom: KOLOM,
    async tampil(el) {
      await App.kibCrud(el, {
        judul: "KIB C — Gedung dan Bangunan", judulSatuan: "Gedung / Bangunan", koleksi: "kib_c", kolom: KOLOM, total: ["harga"],
        keterangan: "Kartu Inventaris Barang C: gedung kantor, rumah dinas, bangunan lainnya.",
        urut: (a, b) => String(a.kode).localeCompare(String(b.kode)) || String(a.register).localeCompare(String(b.register)),
      });
    },
  });
})();
