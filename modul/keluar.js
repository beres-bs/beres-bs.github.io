/* Modul: Barang Keluar — pemakaian persediaan per bulan */
(function () {
  const pilihBarang = async () =>
    (await App.db.semua("barang"))
      .sort((a, b) => String(a.nama).localeCompare(b.nama, "id"))
      .map((b) => ({ nilai: b.id, label: b.nama + " — " + b.kelompok }));

  const KOLOM = [
    { key: "bulan", label: "Bulan", tipe: "pilih", pilihan: App.pilihanBulan(), wajib: true, bawaan: App.bulanIni },
    { key: "kegiatan", label: "Sub-kegiatan", tipe: "pilih", pilihan: async () => App.pilihSubKegiatan(), cari: true,
      petunjuk: "Stok sub-kegiatan mana yang dipakai. Boleh dikosongkan: diambil dari stok yang masuk paling awal (FIFO)." },
    { key: "barang", label: "Barang", tipe: "pilih", pilihan: pilihBarang, wajib: true },
    { key: "jumlah", label: "Jumlah", tipe: "angka", wajib: true },
    { key: "harga", label: "Harga satuan (Rp)", tipe: "rupiah", wajib: true },
    { key: "nilai", label: "Jumlah (Rp)", tipe: "rupiah", hitung: (r) => (r.jumlah || 0) * (r.harga || 0) },
    { key: "keterangan", label: "Keterangan", tipe: "teks", petunjuk: "Contoh: dipakai Bidang PSI / stok opname" },
  ];

  App.daftarModul({
    id: "keluar",
    judul: "Barang Keluar",
    ikon: "⬆️",
    koleksi: ["keluar"],
    perTahun: true,
    kolom: KOLOM,
    async tampil(el) {
      const petaKeg = Object.fromEntries((await App.db.semua("kegiatan").catch(() => [])).map((k) => [k.id, k]));
      await App.crud(el, {
        saringBaris: (r) => !r.kegiatan || App.kegBoleh(petaKeg[r.kegiatan]),
        judul: "Barang Keluar",
        judulSatuan: "Barang Keluar",
        keterangan: "Pemakaian persediaan. Isi harga satuan sama dengan harga waktu barang itu masuk, supaya saldo per harga di Rekap tetap benar.",
        koleksi: "keluar",
        tetap: { tahun: App.K.tahun },
        kolom: KOLOM,
        saring: { key: "bulan", label: "bulan", pilihan: App.pilihanBulan(), bawaan: App.bulanIni() },
        total: ["nilai"],
        urut: (a, b) => a.bulan - b.bulan,
      });
    },
  });
})();
