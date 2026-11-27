/* Modul: KIB E — Aset Tetap Lainnya */
(function () {
  const P = App.K.pilihan || {};
  const KOLOM = [
    { key: "nama", label: "Nama / jenis barang", tipe: "teks", wajib: true, petunjuk: "Contoh: Buku perpustakaan, barang kesenian, hewan/tanaman" },
    { key: "kode", label: "Kode barang", tipe: "teks" },
    { key: "register", label: "Register", tipe: "teks" },
    { key: "judul", label: "Buku: judul / pencipta", tipe: "teks", sembunyiDiTabel: true },
    { key: "spesifikasi", label: "Buku: spesifikasi", tipe: "teks", sembunyiDiTabel: true },
    { key: "asalDaerah", label: "Kesenian: asal daerah", tipe: "teks", sembunyiDiTabel: true },
    { key: "pencipta", label: "Kesenian: pencipta", tipe: "teks", sembunyiDiTabel: true },
    { key: "bahan", label: "Kesenian: bahan", tipe: "teks", sembunyiDiTabel: true },
    { key: "jenisHewan", label: "Hewan/tumbuhan: jenis", tipe: "teks", sembunyiDiTabel: true },
    { key: "ukuran", label: "Hewan/tumbuhan: ukuran", tipe: "teks", sembunyiDiTabel: true },
    { key: "jumlah", label: "Jumlah", tipe: "angka" },
    { key: "tahun", label: "Tahun cetak / pembelian", tipe: "teks" },
    { key: "ruangan", label: "Ruangan / lokasi", tipe: "pilih", pilihan: async () => (App.pilihRuangan ? App.pilihRuangan() : []), petunjuk: "Daftar ruangan (termasuk Gudang) diisi di menu KIR → Daftar Ruangan" },
    { key: "asal", label: "Asal usul", tipe: "pilih", pilihan: P.asalUsul || [], sembunyiDiTabel: true },
    { key: "kondisi", label: "Kondisi", tipe: "pilih", pilihan: P.kondisi || [], bawaan: "Baik" },
    { key: "harga", label: "Harga (Rp)", tipe: "rupiah" },
    { key: "ket", label: "Keterangan", tipe: "catatan", sembunyiDiTabel: true },
  ];
  App.daftarModul({
    id: "kib-e", judul: "KIB E · Aset Tetap Lainnya", ikon: "📚", koleksi: ["kib_e"], kolom: KOLOM,
    async tampil(el) {
      await App.crud(el, {
        judul: "KIB E — Aset Tetap Lainnya", judulSatuan: "Aset Tetap Lainnya", koleksi: "kib_e", kolom: KOLOM, total: ["harga"],
        keterangan: "Kartu Inventaris Barang E: buku/perpustakaan, barang bercorak kesenian, hewan dan tumbuhan.",
        urut: (a, b) => String(a.kode).localeCompare(String(b.kode)) || String(a.register).localeCompare(String(b.register)),
      });
    },
  });
})();
