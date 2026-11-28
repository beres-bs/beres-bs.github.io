/* Modul: Barang Masuk — pembelian persediaan per bulan per sub-kegiatan */
(function () {
  const pilihBarang = async () =>
    (await App.db.semua("barang"))
      .sort((a, b) => String(a.nama).localeCompare(b.nama, "id"))
      .map((b) => ({ nilai: b.id, label: b.nama + " — " + b.kelompok }));
  const pilihKegiatan = async () => App.pilihSubKegiatan();

  const KOLOM = [
    { key: "bulan", label: "Bulan", tipe: "pilih", pilihan: App.pilihanBulan(), wajib: true, bawaan: App.bulanIni },
    { key: "jenis", label: "Jenis", tipe: "pilih", pilihan: ["Pembelian", "Saldo awal", "Hibah / lainnya"], wajib: true, bawaan: "Pembelian" },
    { key: "kegiatan", label: "Sub-kegiatan", tipe: "pilih", pilihan: pilihKegiatan, cari: true, petunjuk: "Ketik kode rekening atau nama, mis. “2.06.0004” atau “logistik”" },
    { key: "barang", label: "Barang", tipe: "pilih", pilihan: pilihBarang, wajib: true },
    { key: "jumlah", label: "Jumlah", tipe: "angka", wajib: true },
    { key: "harga", label: "Harga satuan (Rp)", tipe: "rupiah", wajib: true },
    { key: "nilai", label: "Jumlah (Rp)", tipe: "rupiah", hitung: (r) => (r.jumlah || 0) * (r.harga || 0) },
    { key: "sumber", label: "Sumber / keterangan", tipe: "teks", petunjuk: "Contoh: persediaan Oktober.pdf hal. 9" },
  ];

  App.daftarModul({
    id: "masuk",
    judul: "Barang Masuk",
    ikon: "⬇️",
    koleksi: ["masuk"],
    perTahun: true,
    kolom: KOLOM,
    async tampil(el) {
      const petaKeg = Object.fromEntries((await App.db.semua("kegiatan")).map((k) => [k.id, k]));
      await App.crud(el, {
        saringBaris: (r) => !r.kegiatan || App.kegBoleh(petaKeg[r.kegiatan]),
        judul: "Barang Masuk",
        judulSatuan: "Barang Masuk",
        keterangan: "Pembelian persediaan (sumber: dokumen persediaan / SPJ per sub-kegiatan). Pilih bulan di atas tabel untuk melihat satu bulan saja.",
        koleksi: "masuk",
        tetap: { tahun: App.K.tahun },
        kolom: KOLOM,
        saring: { key: "bulan", label: "bulan", pilihan: App.pilihanBulan(), bawaan: App.bulanIni() },
        total: ["nilai"],
        urut: (a, b) => (a.bulan - b.bulan) || String(a.kegiatan).localeCompare(String(b.kegiatan)),
      });
      if (!(await App.db.semua("barang")).length)
        el.insertAdjacentHTML("afterbegin", '<div class="pita">Master barang masih kosong. Isi dulu di menu <a href="#/barang">Master Barang</a>.</div>');
    },
  });
})();
