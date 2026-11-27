/* Modul SPJ: Penandatangan — jabatan, nama, NIP untuk dokumen SPJ */
(function () {
  const P = App.K.pilihan || {};
  const KOLOM = [
    { key: "peran", label: "Peran", tipe: "pilih", pilihan: P.peran || [], wajib: true },
    { key: "jabatan", label: "Jabatan (seperti tertulis di surat)", tipe: "teks", wajib: true, petunjuk: "Contoh: Kepala Bappeda-Litbang Kabupaten Bengkulu Selatan" },
    { key: "nama", label: "Nama lengkap & gelar", tipe: "teks", wajib: true },
    { key: "nip", label: "NIP", tipe: "teks" },
    { key: "pangkat", label: "Pangkat / golongan", tipe: "teks", sembunyiDiTabel: true },
    { key: "aktif", label: "Status", tipe: "pilih", pilihan: ["Aktif", "Tidak aktif"], bawaan: "Aktif" },
  ];
  App.daftarModul({
    id: "spj-penandatangan", judul: "Penandatangan", ikon: "✍️", koleksi: ["penandatangan"], kolom: KOLOM,
    async tampil(el) {
      const urutPeran = P.peran || [];
      await App.crud(el, {
        judul: "Penandatangan", judulSatuan: "Penandatangan", koleksi: "penandatangan", kolom: KOLOM,
        keterangan: "Pejabat yang menandatangani dokumen SPJ. Kalau ada pergantian pejabat, cukup ubah di sini.",
        saring: { key: "peran", label: "peran", pilihan: urutPeran },
        urut: (a, b) => urutPeran.indexOf(a.peran) - urutPeran.indexOf(b.peran) || String(a.nama).localeCompare(b.nama, "id"),
      });
    },
  });
})();
