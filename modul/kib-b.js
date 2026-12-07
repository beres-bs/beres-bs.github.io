/* Modul: KIB B — Peralatan dan Mesin */
(function () {
  const P = App.K.pilihan || {};
  const KOLOM = [
    { key: "nama", label: "Nama / jenis barang", tipe: "teks", wajib: true, petunjuk: "Contoh: Laptop, Printer, AC, Kendaraan roda 2" },
    { key: "kode", label: "Kode barang", tipe: "teks" },
    { key: "register", label: "Register", tipe: "teks" },
    { key: "merk", label: "Merk / type", tipe: "teks" },
    { key: "ukuran", label: "Ukuran / CC", tipe: "teks", sembunyiDiTabel: true },
    { key: "bahan", label: "Bahan", tipe: "teks", sembunyiDiTabel: true },
    { key: "tahun", label: "Tahun pembelian", tipe: "teks" },
    { key: "noPabrik", label: "Nomor pabrik / seri", tipe: "teks", sembunyiDiTabel: true },
    { key: "noRangka", label: "Nomor rangka", tipe: "teks", sembunyiDiTabel: true },
    { key: "noMesin", label: "Nomor mesin", tipe: "teks", sembunyiDiTabel: true },
    { key: "noPolisi", label: "Nomor polisi", tipe: "teks", sembunyiDiTabel: true },
    { key: "noBpkb", label: "Nomor BPKB", tipe: "teks", sembunyiDiTabel: true },
    { key: "ruangan", label: "Ruangan / lokasi", tipe: "pilih", pilihan: async () => (App.pilihRuangan ? App.pilihRuangan() : []), sembunyiDiForm: true },
    { key: "pemakai", label: "Pemakai (nama pegawai)", tipe: "teks", sembunyiDiTabel: true },
    { key: "asal", label: "Asal usul", tipe: "pilih", pilihan: P.asalUsul || [], sembunyiDiTabel: true },
    { key: "kualifikasi", label: "Kualifikasi", tipe: "pilih", pilihan: ["Intra Accountable", "Ekstra Accountable", "Aset Lainnya"], bawaan: "Intra Accountable", sembunyiDiTabel: true },
    { key: "kondisi", label: "Kondisi", tipe: "pilih", pilihan: P.kondisi || [], bawaan: "Baik" },
    { key: "harga", label: "Harga (Rp)", tipe: "rupiah" },
    { key: "ket", label: "Keterangan", tipe: "catatan" },
  ];
  const statusKir = (r) => (App.adalahKendaraan(r) ? "Tidak masuk KIR (kendaraan dinas)" : "Masuk KIR");
  App.daftarModul({
    id: "kib-b", judul: "KIB B · Peralatan & Mesin", ikon: "🖥️", koleksi: ["kib_b"], kolom: KOLOM,
    async tampil(el) {
      await App.kibCrud(el, {
        judul: "KIB B — Peralatan dan Mesin", judulSatuan: "Peralatan / Mesin", koleksi: "kib_b", total: ["harga"],
        // penanda hitungan: kendaraan dinas (kode 1.3.2.02 Alat Angkutan / bernomor polisi) tidak masuk KIR
        kolom: KOLOM.concat([{ key: "_kir", label: "Status KIR", tipe: "teks", sembunyiDiTabel: true, hitung: statusKir }]),
        saringLain: [{ key: "_kir", label: "status KIR", nilai: statusKir }],
        keterangan: "Kartu Inventaris Barang B: kendaraan, alat kantor, komputer, mebel, alat elektronik, dll. " +
          "Kendaraan dinas (kode 1.3.2.02 Alat Angkutan atau bernomor polisi) tidak masuk KIR — pilih saringan “status KIR” untuk melihatnya.",
        saring: { key: "kualifikasi", label: "kualifikasi", pilihan: ["Intra Accountable", "Ekstra Accountable", "Aset Lainnya"] },
        alatTambahan: (bilah) => {
          if (App.bolehLihat("impor")) bilah.innerHTML = '<a class="tombol" href="#/impor" style="text-decoration:none">⤒ Impor dari Excel BMD</a>';
        },
        urut: (a, b) => String(a.kode).localeCompare(String(b.kode)) || String(a.register).localeCompare(String(b.register)),
      });
    },
  });
})();
