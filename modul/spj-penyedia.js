/* Modul SPJ: Penyedia — data perusahaan/toko penyedia barang & jasa */
(function () {
  const P = App.K.pilihan || {};
  const KOLOM = [
    { key: "nama", label: "Nama penyedia", tipe: "teks", wajib: true, petunjuk: "Contoh: CV. Maju Jaya" },
    { key: "direktur", label: "Nama direktur / pemilik", tipe: "teks" },
    { key: "jabatan", label: "Jabatan", tipe: "teks", bawaan: "Direktur" },
    { key: "npwp", label: "NPWP", tipe: "teks" },
    { key: "bank", label: "Bank", tipe: "pilih", pilihan: P.bank || [] },
    { key: "rekening", label: "Nomor rekening", tipe: "teks" },
    { key: "atasNama", label: "Rekening atas nama", tipe: "teks", sembunyiDiTabel: true },
    { key: "telepon", label: "Telepon", tipe: "teks", sembunyiDiTabel: true },
    { key: "alamat", label: "Alamat", tipe: "catatan", sembunyiDiTabel: true },
  ];
  App.daftarModul({
    id: "spj-penyedia", judul: "Penyedia", ikon: "🏪", koleksi: ["penyedia"], kolom: KOLOM,
    async tampil(el) {
      const PNY = App.penyediaSaya();   // akun Penyedia: hanya data perusahaannya sendiri
      await App.crud(el, {
        saringBaris: PNY == null ? undefined : (r) => r.id === PNY,
        judul: "Penyedia", judulSatuan: "Penyedia", koleksi: "penyedia", kolom: KOLOM,
        keterangan: "Data penyedia. Cukup diisi sekali, lalu tinggal dipilih saat mengisi Kontrak.",
        urut: (a, b) => String(a.nama).localeCompare(b.nama, "id"),
        async sebelumHapus(id) {
          if ((await App.db.semua("kontrak")).some((r) => r.penyedia === id)) { App.toast("Penyedia ini sudah dipakai di Kontrak, jadi tidak bisa dihapus.", 5000); return false; }
          return true;
        },
      });
      if (PNY != null) el.insertAdjacentHTML("afterbegin", App.pitaPenyedia());
    },
  });
})();
