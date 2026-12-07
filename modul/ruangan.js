/* Modul: Daftar Ruangan — ruangan kantor termasuk Gudang (dipakai KIB B/E dan KIR) */
(function () {
  const JENIS = ["Ruang kerja", "Ruang pimpinan", "Ruang rapat", "Gudang", "Ruang arsip", "Lainnya"];
  const KOLOM = [
    { key: "kode", label: "Kode ruangan", tipe: "teks", petunjuk: "Contoh: R.01, GD.01" },
    { key: "nama", label: "Nama ruangan", tipe: "teks", wajib: true, petunjuk: "Contoh: Ruang Kepala Badan, Ruang Bidang PSI, Gudang" },
    { key: "jenis", label: "Jenis", tipe: "pilih", pilihan: JENIS, bawaan: "Ruang kerja" },
    { key: "bidang", label: "Bidang pemakai ruangan", tipe: "pilih", pilihan: () => [""].concat(App.K.bidang || []), petunjuk: "Akun yang dibatasi per bidang (mis. PPTK) hanya melihat KIR ruangan bidangnya. Kosongkan untuk ruangan umum." },
    { key: "lokasi", label: "Gedung / lantai", tipe: "teks" },
    { key: "pj", label: "Penanggung jawab ruangan", tipe: "teks" },
    { key: "pjNip", label: "NIP penanggung jawab", tipe: "teks", sembunyiDiTabel: true },
    { key: "ket", label: "Keterangan", tipe: "catatan" },
  ];
  const urut = (a, b) =>
    (a.jenis === "Gudang") - (b.jenis === "Gudang") ||
    String(a.kode || "").localeCompare(String(b.kode || ""), "id", { numeric: true }) ||
    String(a.nama).localeCompare(b.nama, "id");

  // dipakai modul lain: daftar pilihan ruangan
  App.pilihRuangan = async () =>
    (await App.db.semua("ruangan")).sort(urut).map((r) => ({ nilai: r.id, label: (r.kode ? r.kode + " · " : "") + r.nama }));
  App.urutRuangan = urut;

  App.daftarModul({
    id: "ruangan", judul: "Daftar Ruangan", ikon: "🚪", koleksi: ["ruangan"], kolom: KOLOM,
    async tampil(el) {
      await App.crud(el, {
        judul: "Daftar Ruangan", judulSatuan: "Ruangan", koleksi: "ruangan", kolom: KOLOM, urut: urut,
        saringBaris: (r) => { const s = App.bidangSaya(); return !s || (!!r.bidang && s.includes(App.namaBidang(r.bidang))); },
        keterangan: "Semua ruangan kantor, <b>termasuk Gudang</b> tempat menyimpan barang yang belum/tidak dipakai. Dipakai untuk mengisi lokasi barang di KIB B &amp; E, lalu dicetak sebagai Kartu Inventaris Ruangan (KIR).",
        async sebelumHapus(id) {
          const dipakai = (await App.db.semua("kib_b")).some((r) => r.ruangan === id) || (await App.db.semua("kib_e")).some((r) => r.ruangan === id);
          if (dipakai) { App.toast("Masih ada barang di ruangan ini. Pindahkan dulu barangnya (menu KIR → Ubah).", 6000); return false; }
          return true;
        },
        alatTambahan: async (bilah, ctx) => {
          if (!ctx.bisaTulis) return;
          const adaGudang = (await App.db.semua("ruangan")).some((r) => r.jenis === "Gudang");
          if (adaGudang) return;
          bilah.innerHTML = '<button class="tombol" type="button">＋ Tambah Gudang</button>';
          bilah.firstChild.onclick = async () => {
            await App.db.simpan("ruangan", { kode: "GD.01", nama: "Gudang", jenis: "Gudang", ket: "Tempat penyimpanan barang yang belum/tidak dipakai" });
            bilah.innerHTML = "";
            App.toast("Gudang ditambahkan.");
            ctx.gambar();
          };
        },
      });
    },
  });
})();
