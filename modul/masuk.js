/* Modul: Barang Masuk — PEMBELIAN persediaan per sub-kegiatan per bulan (sesuai BAST)
   Layar utama: inti/transaksi.js (pilih sub-kegiatan & bulan, dari kontrak, upload Excel BAST, nihil).
   Koleksi "nihil" ikut di sini supaya operator Persediaan boleh menyatakan bulan nihil. */
(function () {
  const KOLOM = [
    { key: "bulan", label: "Bulan", tipe: "pilih", pilihan: App.pilihanBulan(), wajib: true, bawaan: App.bulanIni },
    { key: "jenis", label: "Jenis", tipe: "pilih", pilihan: ["Pembelian", "Saldo awal", "Hibah / lainnya"], wajib: true, bawaan: "Pembelian" },
    { key: "kegiatan", label: "Sub-kegiatan", tipe: "pilih", pilihan: async () => App.pilihSubKegiatan(), cari: true },
    { key: "barang", label: "Barang", tipe: "pilih", pilihan: async () => (await App.db.semua("barang")).map((b) => ({ nilai: b.id, label: b.nama + " — " + b.kelompok })), wajib: true },
    { key: "jumlah", label: "Jumlah", tipe: "angka", wajib: true },
    { key: "harga", label: "Harga satuan (Rp)", tipe: "rupiah", wajib: true },
    { key: "nilai", label: "Jumlah (Rp)", tipe: "rupiah", hitung: (r) => (r.jumlah || 0) * (r.harga || 0) },
    { key: "sumber", label: "No. BAST / keterangan", tipe: "teks" },
  ];

  App.daftarModul({
    id: "masuk",
    judul: "Barang Masuk (Pembelian)",
    ikon: "⬇️",
    koleksi: ["masuk", "nihil"],
    perTahun: true,
    kolom: KOLOM,
    async tampil(el) {
      await App.muatSkrip("inti/transaksi.js");
      await App.layarTransaksi(el, "masuk");
    },
  });
})();
