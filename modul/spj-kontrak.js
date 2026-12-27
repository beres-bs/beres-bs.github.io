/* Modul SPJ: Kontrak & Pencairan — data paket per termin.
   Data ini nanti dipakai untuk mencetak Kwitansi, SP, BAPB, BASTHP, BAP, SPTJ, SPTJM, dst. */
(function () {
  const pilihKegiatan = async () => App.pilihSubKegiatan();
  const pilihPenyedia = async () =>
    (await App.db.semua("penyedia")).sort((a, b) => String(a.nama).localeCompare(b.nama, "id")).map((p) => ({ nilai: p.id, label: p.nama }));
  const pilihPejabat = (peran) => async () =>
    (await App.db.semua("penandatangan"))
      .filter((p) => App.berlakuPada(p) && (!peran || peran.includes(p.peran)))   // pejabat yang menjabat pada TA ini
      .map((p) => ({ nilai: p.id, label: p.nama + " — " + p.peran }));

  const KOLOM = [
    { key: "paket", label: "Nama paket / pekerjaan", tipe: "teks", wajib: true, petunjuk: "Contoh: Belanja Makan Minum Rapat" },
    { key: "kegiatan", label: "Sub-kegiatan", tipe: "pilih", pilihan: pilihKegiatan, cari: true, petunjuk: "Ketik kode rekening atau nama, mis. “2.06.0009” atau “rapat koordinasi”" },
    { key: "rekening", label: "Kode rekening belanja", tipe: "teks", sembunyiDiTabel: true, petunjuk: "Contoh: 5.1.02.01.01.0052" },
    { key: "penyedia", label: "Penyedia", tipe: "pilih", pilihan: pilihPenyedia, wajib: true },
    { key: "noSp", label: "Nomor SP / kontrak", tipe: "teks" },
    { key: "tglSp", label: "Tanggal SP / kontrak", tipe: "tanggal" },
    { key: "nilai", label: "Nilai kontrak (Rp)", tipe: "rupiah", wajib: true },
    { key: "sebelumAd", label: "Sebelum adendum (Rp)", tipe: "rupiah", hitung: (r) => (r.noAdendum ? Number(r.nilaiAwal) || 0 : 0) },
    { key: "waktu", label: "Jangka waktu", tipe: "teks", sembunyiDiTabel: true, petunjuk: "Contoh: 30 (tiga puluh) hari kalender" },
    { key: "termin", label: "Termin / tahap", tipe: "teks", bawaan: "Tahap I" },
    { key: "nilaiBayar", label: "Nilai dibayar termin ini (Rp)", tipe: "rupiah" },
    { key: "noBast", label: "Nomor BAST", tipe: "teks", sembunyiDiTabel: true },
    { key: "tglBast", label: "Tanggal BAST", tipe: "tanggal", sembunyiDiTabel: true },
    { key: "noBap", label: "Nomor BAP", tipe: "teks", sembunyiDiTabel: true },
    { key: "tglBap", label: "Tanggal BAP", tipe: "tanggal", sembunyiDiTabel: true },
    { key: "ppk", label: "PA / KPA / PPK", tipe: "pilih", pilihan: pilihPejabat(["Pengguna Anggaran", "Kuasa Pengguna Anggaran", "PPK"]), sembunyiDiTabel: true },
    { key: "pptk", label: "PPTK", tipe: "pilih", pilihan: pilihPejabat(["PPTK"]), sembunyiDiTabel: true, petunjuk: "Boleh dikosongkan: diisi otomatis dari menu Penandatangan (sub-kegiatan / bidang PPTK)" },
    { key: "bendahara", label: "Bendahara pengeluaran", tipe: "pilih", pilihan: pilihPejabat(["Bendahara Pengeluaran"]), sembunyiDiTabel: true },
    { key: "metode", label: "Metode pengadaan", tipe: "pilih", pilihan: ["e-Katalog", "Pengadaan Langsung", "Penunjukan Langsung", "Swakelola", "Lainnya"], sembunyiDiTabel: true },
    { key: "noAdendum", label: "Nomor adendum", tipe: "teks", sembunyiDiTabel: true },
    { key: "tglAdendum", label: "Tanggal adendum", tipe: "tanggal", sembunyiDiTabel: true, petunjuk: "Laporan persediaan sebelum tanggal ini memakai volume kontrak sebelum adendum" },
    { key: "nilaiAwal", label: "Nilai sebelum adendum (Rp)", tipe: "rupiah", sembunyiDiTabel: true },
    { key: "jmlItem", label: "Item", tipe: "angka", hitung: (r) => (r.rincian || []).length },
    { key: "status", label: "Status", tipe: "pilih", pilihan: ["Draf", "Berkas lengkap", "Diajukan", "Sudah cair"], bawaan: "Draf" },
    { key: "ket", label: "Keterangan", tipe: "catatan", sembunyiDiTabel: true },
  ];

  App.daftarModul({
    id: "spj-kontrak", judul: "Kontrak & Pencairan", ikon: "📑", koleksi: ["kontrak"], kolom: KOLOM, perTahun: true,
    async tampil(el) {
      const petaKeg = Object.fromEntries((await App.db.semua("kegiatan")).map((k) => [k.id, k]));
      const PNY = App.penyediaSaya();
      // klik baris kontrak → rincian barang/jasa (tambah / ubah / hapus item, atau isi dari PDF SP)
      const bukaRincian = async (r) => {
        await App.muatSkrip("inti/rincian.js");
        const pny = (await App.db.semua("penyedia")).find((p) => p.id === r.penyedia);
        const d = await App.rincianKontrak(r, { bisaUbah: App.bolehTulis("spj-kontrak"), namaPenyedia: pny ? pny.nama : "" });
        if (d) App.segarkan();
      };
      await App.crud(el, {
        klikBaris: bukaRincian,
        // PPTK kosong → otomatis dari Penandatangan (sub-kegiatan / bidang PPTK)
        async sebelumSimpan(d) { if (!d.pptk && d.kegiatan) { const p = await App.pptkSub(d.kegiatan); if (p) d.pptk = p.id; } },
        judulKlik: "Klik untuk rincian barang / jasa kontrak ini",
        // akun bidang: kontrak bidangnya; akun Penyedia: hanya kontrak perusahaannya sendiri
        saringBaris: (r) => (!r.kegiatan || App.kegBoleh(petaKeg[r.kegiatan])) && (PNY == null || r.penyedia === PNY),
        judul: "Kontrak & Pencairan", judulSatuan: "Kontrak", koleksi: "kontrak", kolom: KOLOM,
        tetap: { tahun: App.K.tahun },
        keterangan: "Satu baris = satu paket per termin. Klik baris untuk rincian barang/jasanya (bisa ditambah, diubah, atau diisi dari PDF SP). Isi Penyedia dan Penandatangan dulu supaya tinggal dipilih. Cetak dokumen SPJ (Kwitansi, BAST, dst.) menyusul di tahap berikutnya.",
        saring: { key: "status", label: "status", pilihan: ["Draf", "Berkas lengkap", "Diajukan", "Sudah cair"] },
        total: ["nilai", "nilaiBayar"],
        alatTambahan: (bilah) => {
          // SP e-Katalog diunggah di Pusat Upload (Admin); di sini cukup dipakai & dilengkapi
          if (App.adalahAdmin()) bilah.innerHTML = '<a class="tombol" href="#/impor" style="text-decoration:none">⤒ Upload SP di Pusat Upload</a>';
        },
        urut: (a, b) => String(b.tglSp || "").localeCompare(String(a.tglSp || "")),
      });
      if (PNY != null) { el.insertAdjacentHTML("afterbegin", App.pitaPenyedia()); return; }
      const kosong = [];
      if (!(await App.db.semua("penyedia")).length) kosong.push('<a href="#/spj-penyedia">Penyedia</a>');
      if (!(await App.db.semua("penandatangan")).length) kosong.push('<a href="#/spj-penandatangan">Penandatangan</a>');
      if (kosong.length) el.insertAdjacentHTML("afterbegin", '<div class="pita">Isi dulu menu ' + kosong.join(" dan ") + " supaya bisa dipilih di sini.</div>");
    },
  });
})();
