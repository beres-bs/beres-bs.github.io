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
    // masa jabatan: dokumen bertanggal di luar masa ini tidak memakai pejabat ini (cetak ulang tahun lalu tetap benar)
    { key: "berlakuMulai", label: "Menjabat mulai tanggal", tipe: "tanggal", sembunyiDiTabel: true, petunjuk: "Boleh kosong. Isi untuk pejabat pengganti, mis. 1 Januari 2027." },
    { key: "berlakuSampai", label: "Menjabat sampai tanggal", tipe: "tanggal", sembunyiDiTabel: true,
      petunjuk: "Isi bila diganti pejabat lain. Dokumen sampai tanggal ini tetap memakai pejabat ini. Ganti gelar / jabatan orang yang sama: pakai tombol 🕘 Ganti data." },
    { key: "_masa", label: "Masa berlaku", tipe: "teks", hitung: (r) => App.teksMasaBerlaku(r) },
  ];
  const KOLOM_GANTI = [{ key: "nama", label: "Nama lengkap & gelar" }, { key: "jabatan", label: "Jabatan" }, { key: "nip", label: "NIP" }, { key: "pangkat", label: "Pangkat / golongan" }];
  App.daftarModul({
    id: "spj-penandatangan", judul: "Penandatangan", ikon: "✍️", koleksi: ["penandatangan"], kolom: KOLOM,
    async tampil(el) {
      const urutPeran = P.peran || [];
      const bisa = App.bolehTulis("spj-penandatangan");
      let hasil = null;
      hasil = await App.crud(el, {
        judul: "Penandatangan", judulSatuan: "Penandatangan", koleksi: "penandatangan", kolom: KOLOM,
        keterangan: "Pejabat yang menandatangani dokumen SPJ. Untuk <b>PPTK</b>: isi Bidang dan centang sub-kegiatan yang dipegang — namanya otomatis dipakai di semua dokumen sub-kegiatan itu.<br>" +
          "<b>Pejabat diganti orang lain</b>: jangan timpa datanya — isi <i>Menjabat sampai tanggal</i> pada pejabat lama, lalu <b>tambah</b> pejabat baru dengan <i>Menjabat mulai tanggal</i>. " +
          "<b>Ganti gelar / jabatan / pangkat orang yang sama</b>: klik <b>🕘 Ganti data</b> dan isi tanggal mulai berlakunya. Dengan begitu cetak ulang dokumen lama (mis. SPJ / laporan 2026) tetap memakai data saat itu. " +
          "(<b>Ubah</b> hanya untuk membetulkan salah ketik — berlaku juga untuk dokumen lama.)",
        aksiBaris: (r) => (bisa ? `<button type="button" class="tombol kecil-btn" data-ganti="${App.esc(r.id)}" title="Ganti nama / gelar / jabatan / pangkat mulai tanggal tertentu (data lama tetap dipakai untuk dokumen sebelumnya)">🕘 Ganti data</button> ` : ""),
        klikAksi: async (e) => {
          const t = e.target.closest("[data-ganti]");
          if (!t) return false;
          const r = (await App.db.semua("penandatangan")).find((x) => x.id === t.dataset.ganti);
          if (r && (await App.gantiDataMulai("penandatangan", r, KOLOM_GANTI).catch((x) => { App.toast("Gagal: " + x.message, 6000); return false; }))) hasil && hasil.gambar();
          return true;
        },
        saring: { key: "peran", label: "peran", pilihan: urutPeran },
        urut: (a, b) => urutPeran.indexOf(a.peran) - urutPeran.indexOf(b.peran) || String(a.nama).localeCompare(b.nama, "id"),
        async sebelumSimpan(d) {
          if (d.aktif === "Tidak aktif" && !d.berlakuSampai) {
            d.berlakuSampai = App.geserHari(App.isoLokal(), -1);
            App.toast("“Menjabat sampai” diisi kemarin, supaya dokumen sebelum hari ini tetap memakai pejabat ini. Ubah bila tanggalnya lain.", 9000);
          }
          if (d.berlakuMulai && d.berlakuSampai && d.berlakuSampai < d.berlakuMulai) { App.toast("Tanggal “sampai” lebih awal dari “mulai” — periksa lagi.", 7000); }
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
