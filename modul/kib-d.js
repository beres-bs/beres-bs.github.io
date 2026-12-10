/* Modul: KIB D — Jalan, Irigasi dan Jaringan */
(function () {
  const P = App.K.pilihan || {};
  const KOLOM = [
    { key: "nama", label: "Nama / jenis barang", tipe: "teks", wajib: true, petunjuk: "Contoh: Jaringan internet, instalasi listrik, jalan lingkungan" },
    { key: "kode", label: "Kode barang", tipe: "teks" },
    { key: "register", label: "Register", tipe: "teks" },
    { key: "penggunaan", label: "Penggunaan", tipe: "teks", sembunyiDiTabel: true },
    { key: "konstruksi", label: "Konstruksi", tipe: "teks", sembunyiDiTabel: true },
    { key: "panjang", label: "Panjang (m)", tipe: "angka", sembunyiDiTabel: true },
    { key: "lebar", label: "Lebar (m)", tipe: "angka", sembunyiDiTabel: true },
    { key: "luas", label: "Luas (m²)", tipe: "angka" },
    { key: "letak", label: "Letak / lokasi", tipe: "catatan" },
    { key: "tglDokumen", label: "Tanggal dokumen", tipe: "tanggal", sembunyiDiTabel: true },
    { key: "noDokumen", label: "Nomor dokumen", tipe: "teks", sembunyiDiTabel: true },
    { key: "statusTanah", label: "Status tanah", tipe: "teks", sembunyiDiTabel: true },
    { key: "kodeTanah", label: "Nomor kode tanah", tipe: "teks", sembunyiDiTabel: true },
    { key: "tahun", label: "Tahun", tipe: "teks" },
    { key: "asal", label: "Asal usul", tipe: "pilih", pilihan: P.asalUsul || [], sembunyiDiTabel: true },
    { key: "kondisi", label: "Kondisi", tipe: "pilih", pilihan: P.kondisi || [], bawaan: "Baik" },
    { key: "harga", label: "Harga (Rp)", tipe: "rupiah" },
    { key: "ket", label: "Keterangan", tipe: "catatan" },
  ];
  App.daftarModul({
    id: "kib-d", judul: "KIB D · Jalan, Irigasi & Jaringan", ikon: "🛣️", koleksi: ["kib_d"], kolom: KOLOM,
    async tampil(el) {
      await App.kibCrud(el, {
        judul: "KIB D — Jalan, Irigasi dan Jaringan", judulSatuan: "Jalan / Irigasi / Jaringan", koleksi: "kib_d", kolom: KOLOM, total: ["harga"],
        keterangan: "Kartu Inventaris Barang D: jalan, jembatan, irigasi, instalasi dan jaringan.",
        urut: (a, b) => String(a.kode).localeCompare(String(b.kode)) || String(a.register).localeCompare(String(b.register)),
      });
    },
  });
})();
