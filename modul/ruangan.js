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
  // pilihan "Ruangan kerja" pegawai: tanpa ruangan pemisah & tempat sementara impor
  App.pilihRuangKerja = async () => {
    const semua = await App.db.semua("ruangan").catch(() => []), ps = App.ruangPemisah(semua);
    return semua.filter((r) => r.id !== "ruang_dari_kib" && r !== ps).sort(urut).map((r) => ({ nilai: r.id, label: (r.kode ? r.kode + " · " : "") + r.nama, pendek: r.nama }));
  };
  App.urutRuangan = urut;
  // ruangan untuk barang berpemegang (dipakai KIR & Penghapusan): barang Kepala Badan → ruang pimpinan;
  // pegawai lain → ruangan kerja bidangnya (ruang pimpinan tidak dipakai walaupun bidangnya sama, mis. Sekretariat)
  // "Ruangan kerja" di Daftar Pegawai (bila diisi) selalu didahulukan.
  App.ruangPemegang = (daftar, bidang, jabatan, ruangKerja) => {
    const rk = ruangKerja && (daftar || []).find((r) => r.id === ruangKerja);
    if (rk) return rk;
    if (!bidang) return null;
    const nb = App.namaBidang(bidang), pimpinan = (r) => r.jenis === "Ruang pimpinan";
    const cocok = (daftar || []).filter((r) => r.bidang && App.namaBidang(r.bidang) === nb).sort(urut);
    if (/^\s*((plt|plh|pj)\.?\s*)?kepala\s+(badan|bappeda|dinas)/i.test(jabatan || "")) { const k = cocok.find(pimpinan); if (k) return k; }
    const biasa = cocok.filter((r) => !pimpinan(r) && r.jenis !== "Gudang");
    return biasa.find((r) => String(r.nama || "").toLowerCase().includes(nb.toLowerCase())) || biasa.find((r) => r.jenis === "Ruang kerja") || biasa[0] || cocok[0] || null;
  };
  // ruangan pemisah buatan pengguna untuk barang KIB yang belum masuk ruangan, mis. "Barang belum di masukan ke kir (belum di data)".
  // Dikenali dari namanya; "Dari KIB (belum ditata)" hanya tempat sementara impor, bukan ruangan pemisah.
  App.ruangPemisah = (daftar) => (daftar || []).find((r) => r.id !== "ruang_dari_kib" && /belum\s*(di\s*)?(masuk|data|tata|tempat)/i.test(r.nama || "")) || null;

  App.daftarModul({
    id: "ruangan", judul: "Daftar Ruangan", ikon: "🚪", koleksi: ["ruangan"], kolom: KOLOM,
    async tampil(el) {
      await App.crud(el, {
        judul: "Daftar Ruangan", judulSatuan: "Ruangan", koleksi: "ruangan", kolom: KOLOM, urut: urut,
        pegawai: { id: "pjPegawaiId", nama: "pj", judul: "Penanggung jawab: pilih dari Daftar Pegawai", peta: { pj: (p) => p.nama, pjNip: (p) => p.nip }, kunci: ["pj", "pjNip"] },
        saringBaris: (r) => { const s = App.bidangSaya(); return !s || (!!r.bidang && s.includes(App.namaBidang(r.bidang))); },
        keterangan: "Semua ruangan kantor, <b>termasuk Gudang</b> tempat menyimpan barang yang belum/tidak dipakai. Dipakai untuk mengisi lokasi barang di KIB B &amp; E, lalu dicetak sebagai Kartu Inventaris Ruangan (KIR).",
        async sebelumHapus(id) {
          // sebutkan barangnya: laptop / kendaraan berpemegang tampil di ruangan bidang pemegang (KIR), jadi ruangan ini bisa terlihat kosong
          const isi = (await App.db.semua("kib_b")).concat(await App.db.semua("kib_e")).filter((r) => r.ruangan === id);
          if (isi.length) {
            const nama = isi.slice(0, 5).map((r) => [r.nama, r.merk, r.noPolisi, r.register && "Reg. " + r.register].filter(Boolean).join(" ")).join("; ") + (isi.length > 5 ? "; …" : "");
            App.toast(`Ruangan ini masih tercatat sebagai tempat ${isi.length} barang: ${nama}. Di KIR ruangan ini bisa terlihat kosong karena laptop / PC sedang disembunyikan (centang 💻 Sertakan laptop & PC di menu KIR) atau barangnya tampil di ruangan bidang pemegangnya. Pindahkan dulu barangnya (menu KIR → 📋 Semua barang → centang → Pindahkan).`, 15000);
            return false;
          }
          return true;
        },
        alatTambahan: async (bilah, ctx) => {
          if (!ctx.bisaTulis) return;
          const adaGudang = (await App.db.semua("ruangan")).some((r) => r.jenis === "Gudang" || /gudang/i.test(r.nama || ""));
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
