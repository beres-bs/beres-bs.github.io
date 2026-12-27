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
  // peran yang pada satu waktu hanya dijabat satu orang → masa jabatannya tidak boleh bertabrakan
  const PERAN_TUNGGAL = ["Pengguna Anggaran", "Bendahara Pengeluaran", "Pengurus Barang", "PPK-SKPD (Penatausahaan Keuangan)", "Bupati", "Sekretaris Daerah", "Plt. Kepala Badan", "Sekretaris Badan"];
  const normJab = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
  const kegDari = (p) => (Array.isArray(p.kegiatan) ? p.kegiatan : p.kegiatan ? [p.kegiatan] : []).map(String);
  // rentang masa jabatan; yang "Tidak aktif" tanpa tanggal sampai dianggap sudah tidak menjabat (tidak diperiksa)
  const rentang = (p) => (App.TIDAK_AKTIF.includes(p.aktif) && !p.berlakuSampai ? null : [p.berlakuMulai || "0000-01-01", p.berlakuSampai || "9999-12-31"]);
  const masaBertabrakan = (a, b) => { const x = rentang(a), y = rentang(b); return !!x && !!y && x[0] <= y[1] && y[0] <= x[1]; };
  const tglId = (iso) => iso.split("-").reverse().join("-");
  const teksMasa = (p) => (p.berlakuMulai ? "mulai " + tglId(p.berlakuMulai) : "sejak awal") + " s.d. " + (p.berlakuSampai ? tglId(p.berlakuSampai) : "sekarang");
  const KOLOM_GANTI =[{ key: "nama", label: "Nama lengkap & gelar" }, { key: "jabatan", label: "Jabatan" }, { key: "nip", label: "NIP" }, { key: "pangkat", label: "Pangkat / golongan" }];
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
        // nama & NIP dari Daftar Pegawai; jabatan seperti tertulis di surat, jadi tetap bisa diubah
        pegawai: { id: "pegawaiId", nama: "nama", peta: { nama: (p) => p.nama, nip: (p) => p.nip, jabatan: (p) => p.jabatan, pangkat: (p) => App.pangkatTeks(p) }, kunci: ["nama", "nip"] },
        saring: { key: "peran", label: "peran", pilihan: urutPeran },
        urut: (a, b) => urutPeran.indexOf(a.peran) - urutPeran.indexOf(b.peran) || String(a.nama).localeCompare(b.nama, "id"),
        async sebelumSimpan(d) {
          if (d.aktif === "Tidak aktif" && !d.berlakuSampai) {
            d.berlakuSampai = App.geserHari(App.isoLokal(), -1);
            App.toast("“Menjabat sampai” diisi kemarin, supaya dokumen sebelum hari ini tetap memakai pejabat ini. Ubah bila tanggalnya lain.", 9000);
          }
          if (d.berlakuMulai && d.berlakuSampai && d.berlakuSampai < d.berlakuMulai) {
            alert("Tanggal “Menjabat sampai” lebih awal dari “Menjabat mulai”. Periksa lagi tanggalnya.");
            return false;
          }
          // ⚠ masa jabatan bertabrakan: peran yang hanya dijabat satu orang, jabatan yang sama persis, atau PPTK dengan sub-kegiatan yang sama
          const bentrok = (await App.db.semua("penandatangan")).filter((p) => p.id !== d.id && masaBertabrakan(d, p) &&
            ((p.peran === d.peran && PERAN_TUNGGAL.includes(d.peran)) || (normJab(p.jabatan) && normJab(p.jabatan) === normJab(d.jabatan) && d.peran !== "PPTK") ||
             (d.peran === "PPTK" && p.peran === "PPTK" && kegDari(d).some((x) => kegDari(p).includes(x)))));
          if (bentrok.length && !confirm("⚠ PERINGATAN — masa jabatan bertabrakan\n\n" +
              `${d.nama || "(tanpa nama)"} — ${d.peran} (${teksMasa(d)})\nbertabrakan dengan:\n` +
              bentrok.map((p) => `• ${p.nama} — ${p.peran}${d.peran === "PPTK" ? " (sub-kegiatan sama)" : ""} (${teksMasa(p)})`).join("\n") +
              "\n\nPada tanggal yang bertabrakan, dokumen bisa memakai pejabat yang salah. " +
              "Periksa “Menjabat mulai / sampai tanggal” (mis. pejabat lama s.d. 31-12-2026, pejabat baru mulai 01-01-2027).\n\n" +
              "OK = tetap simpan · Batal = kembali memperbaiki")) return false;
        },
      });
    },
  });
})();
