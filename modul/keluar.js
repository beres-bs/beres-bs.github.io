/* Modul: Barang Keluar — PEMAKAIAN persediaan per sub-kegiatan per bulan
   Layar utama: inti/transaksi.js (Sama dengan Barang Masuk, Habiskan stok, upload Excel, nihil). */
(function () {
  const KOLOM = [
    { key: "bulan", label: "Bulan", tipe: "pilih", pilihan: App.pilihanBulan(), wajib: true, bawaan: App.bulanIni },
    { key: "kegiatan", label: "Sub-kegiatan", tipe: "pilih", pilihan: async () => App.pilihSubKegiatan(), cari: true },
    { key: "barang", label: "Barang", tipe: "pilih", pilihan: async () => (await App.db.semua("barang")).map((b) => ({ nilai: b.id, label: b.nama + " — " + b.kelompok })), wajib: true },
    { key: "jumlah", label: "Jumlah", tipe: "angka", wajib: true },
    { key: "harga", label: "Harga satuan (Rp)", tipe: "rupiah", wajib: true },
    { key: "nilai", label: "Jumlah (Rp)", tipe: "rupiah", hitung: (r) => (r.jumlah || 0) * (r.harga || 0) },
    { key: "keterangan", label: "Keterangan", tipe: "teks" },
  ];

  App.daftarModul({
    id: "keluar",
    judul: "Barang Keluar (Pemakaian)",
    ikon: "⬆️",
    koleksi: ["keluar"],
    perTahun: true,
    kolom: KOLOM,
    async tampil(el) {
      await App.muatSkrip("inti/transaksi.js");
      await App.layarTransaksi(el, "keluar");
    },
  });
})();
