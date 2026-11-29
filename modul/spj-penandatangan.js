/* Modul SPJ: Penandatangan — jabatan, nama, NIP untuk dokumen SPJ.
   PPTK: isi Bidang dan centang sub-kegiatan yang dipegang → dipakai otomatis di Kontrak, Laporan Persediaan, dst.
   Sub-kegiatan disimpan per KODE sehingga tetap berlaku di tahun anggaran berikutnya. */
(function () {
  const P = App.K.pilihan || {};
  // pilihan sub-kegiatan TA berjalan, nilai = kode (stabil lintas tahun)
  const pilihKegiatanKode = async () =>
    (await App.db.semua("kegiatan").catch(() => []))
      .filter((k) => k.tahun == null || k.tahun == App.K.tahun)
      .sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }))
      .map((k) => ({ nilai: k.kode || k.id, label: ((k.kode ? k.kode + " " : "") + k.nama).trim(), pendek: (k.kode ? k.kode.split(".").slice(-3).join(".") + " " : "") + (k.singkatan || "") }));
  const KOLOM = [
    { key: "peran", label: "Peran", tipe: "pilih", pilihan: P.peran || [], wajib: true },
    { key: "jabatan", label: "Jabatan (seperti tertulis di surat)", tipe: "teks", wajib: true, petunjuk: "Contoh: Kepala Bappeda-Litbang Kabupaten Bengkulu Selatan" },
    { key: "nama", label: "Nama lengkap & gelar", tipe: "teks", wajib: true },
    { key: "nip", label: "NIP", tipe: "teks" },
    { key: "pangkat", label: "Pangkat / golongan", tipe: "teks", sembunyiDiTabel: true },
    { key: "bidang", label: "Bidang", tipe: "pilih", pilihan: () => App.K.bidang || [], petunjuk: "Untuk PPTK: bidang tempat bertugas (dipakai bila sub-kegiatan belum dicentang di bawah)" },
    { key: "kegiatan", label: "Sub-kegiatan yang dipegang (PPTK)", tipe: "multi", pilihan: pilihKegiatanKode, sembunyiDiTabel: true,
      petunjuk: "Khusus PPTK: centang sub-kegiatannya. Nama PPTK ini otomatis dipakai di Kontrak dan Laporan Persediaan sub-kegiatan tersebut." },
    { key: "jmlKeg", label: "Sub-kegiatan", tipe: "angka", hitung: (r) => (Array.isArray(r.kegiatan) ? r.kegiatan.length : r.kegiatan ? 1 : 0) || "" },
    { key: "aktif", label: "Status", tipe: "pilih", pilihan: ["Aktif", "Tidak aktif"], bawaan: "Aktif" },
  ];
  App.daftarModul({
    id: "spj-penandatangan", judul: "Penandatangan", ikon: "✍️", koleksi: ["penandatangan"], kolom: KOLOM,
    async tampil(el) {
      const urutPeran = P.peran || [];
      await App.crud(el, {
        judul: "Penandatangan", judulSatuan: "Penandatangan", koleksi: "penandatangan", kolom: KOLOM,
        keterangan: "Pejabat yang menandatangani dokumen SPJ. Kalau ada pergantian pejabat, cukup ubah di sini. Untuk <b>PPTK</b>: isi Bidang dan centang sub-kegiatan yang dipegang — namanya otomatis dipakai di semua dokumen sub-kegiatan itu.",
        saring: { key: "peran", label: "peran", pilihan: urutPeran },
        urut: (a, b) => urutPeran.indexOf(a.peran) - urutPeran.indexOf(b.peran) || String(a.nama).localeCompare(b.nama, "id"),
        async sebelumSimpan(d) {
          if (d.peran !== "PPTK" || !Array.isArray(d.kegiatan) || !d.kegiatan.length) return;
          // satu sub-kegiatan sebaiknya hanya dipegang satu PPTK aktif
          const lain = (await App.db.semua("penandatangan")).filter((p) => p.id !== d.id && p.peran === "PPTK" && p.aktif !== "Tidak aktif" && Array.isArray(p.kegiatan));
          const bentrok = lain.filter((p) => p.kegiatan.some((x) => d.kegiatan.includes(x)));
          if (bentrok.length) App.toast("Catatan: sebagian sub-kegiatan juga dicentang pada PPTK " + bentrok.map((p) => p.nama).join(", ") + " — yang dipakai PPTK pertama di daftar.", 8000);
        },
      });
    },
  });
})();
