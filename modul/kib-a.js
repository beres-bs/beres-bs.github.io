/* Modul: KIB A — Tanah */
(function () {
  const P = App.K.pilihan || {};
  const KOLOM = [
    { key: "nama", label: "Nama / jenis barang", tipe: "teks", wajib: true },
    { key: "kode", label: "Kode barang", tipe: "teks" },
    { key: "register", label: "Register", tipe: "teks" },
    { key: "luas", label: "Luas (m²)", tipe: "angka" },
    { key: "tahun", label: "Tahun pengadaan", tipe: "teks" },
    { key: "letak", label: "Letak / alamat", tipe: "catatan" },
    { key: "hak", label: "Status hak", tipe: "pilih", pilihan: ["Hak Pakai", "Hak Pengelolaan", "Hak Milik", "Belum bersertifikat"] },
    { key: "tglSertifikat", label: "Tanggal sertifikat", tipe: "tanggal", sembunyiDiTabel: true },
    { key: "noSertifikat", label: "Nomor sertifikat", tipe: "teks", sembunyiDiTabel: true },
    { key: "penggunaan", label: "Penggunaan", tipe: "teks", sembunyiDiTabel: true },
    { key: "asal", label: "Asal usul", tipe: "pilih", pilihan: P.asalUsul || [], sembunyiDiTabel: true },
    { key: "harga", label: "Harga (Rp)", tipe: "rupiah" },
    { key: "ket", label: "Keterangan", tipe: "catatan", sembunyiDiTabel: true },
  ];
  App.daftarModul({
    id: "kib-a", judul: "KIB A · Tanah", ikon: "🌍", koleksi: ["kib_a"], kolom: KOLOM,
    async tampil(el) {
      await App.kibCrud(el, {
        judul: "KIB A — Tanah", judulSatuan: "Tanah", koleksi: "kib_a", kolom: KOLOM, total: ["harga"],
        keterangan: "Kartu Inventaris Barang A: tanah milik / dikuasai OPD.",
        urut: (a, b) => String(a.kode).localeCompare(String(b.kode)) || String(a.register).localeCompare(String(b.register)),
      });
    },
  });
})();
