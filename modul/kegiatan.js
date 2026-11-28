/* Modul: Sub-Kegiatan — daftar sub-kegiatan DPA (dipakai Persediaan dan SPJ).
   Bisa diisi otomatis dari Rekap Belanja DPA / DPA Perubahan (menu Impor Data). */
(function () {
  const KOLOM = [
    { key: "kode", label: "Kode sub-kegiatan", tipe: "teks", petunjuk: "Contoh: 5.01.01.2.06.0001" },
    { key: "nama", label: "Nama sub-kegiatan", tipe: "teks", wajib: true },
    { key: "singkatan", label: "Nama singkat", tipe: "teks", petunjuk: "Contoh: Logistik, Litbang, Dok PD (dipakai di pilihan & rekap)" },
    { key: "kegiatan", label: "Kegiatan", tipe: "teks", sembunyiDiTabel: true },
    { key: "program", label: "Program", tipe: "teks", sembunyiDiTabel: true },
    { key: "sumberDana", label: "Sumber dana", tipe: "teks", sembunyiDiTabel: true },
    { key: "paguMurni", label: "Pagu DPA (Rp)", tipe: "rupiah" },
    { key: "paguPerubahan", label: "Pagu DPA Perubahan (Rp)", tipe: "rupiah" },
  ];
  App.daftarModul({
    id: "kegiatan",
    judul: "Sub-Kegiatan",
    ikon: "📋",
    koleksi: ["kegiatan"],
    perTahun: true,
    kolom: KOLOM,
    async tampil(el) {
      await App.crud(el, {
        judul: "Sub-Kegiatan",
        judulSatuan: "Sub-Kegiatan",
        keterangan: "Sub-kegiatan DPA. Dipakai di Barang Masuk dan di data Kontrak SPJ, serta untuk mencocokkan dengan LRA / SIPD Fungsional. " +
          "Bisa diisi otomatis dari <b>Rekap Belanja DPA / DPA Perubahan</b> (PDF dari SIPD).",
        koleksi: "kegiatan",
        tetap: { tahun: App.K.tahun },
        kolom: KOLOM,
        total: ["paguMurni", "paguPerubahan"],
        urut: (a, b) => String(a.kode || a.nama).localeCompare(String(b.kode || b.nama), "id", { numeric: true }),
        alatTambahan: async (bilah, ctx) => {
          const T = App.K.tahun;
          const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
          let html = App.bolehLihat("impor") ? '<a class="tombol" href="#/impor" style="text-decoration:none">⤒ Impor dari DPA / DPA Perubahan</a> ' : "";
          let kurang = [], lalu = [];
          if (ctx.bisaTulis) {
            // 1) katalog sub-kegiatan DPA yang ditanam di aplikasi (kode & nama, tanpa pagu)
            await App.muatSkrip("modul/katalog-subkegiatan.js").catch(() => {});
            const kat = (App.KATALOG_SUBKEGIATAN || {})[T] || [];
            const ada = await App.db.semua("kegiatan");
            const kodeAda = new Set(ada.map((k) => k.kode).filter(Boolean));
            kurang = kat.filter((s) => !kodeAda.has(s.kode));
            if (kurang.length) html += `<button class="tombol utama" type="button" data-isi-katalog>＋ Isi ${kurang.length} sub-kegiatan DPA ${T}</button> `;
            // 2) tahun ini masih kosong → tawarkan salin dari tahun sebelumnya
            if (!ada.length) {
              lalu = (await App.db.semuaLengkap("kegiatan")).filter((k) => k.tahun == T - 1);
              if (lalu.length) html += `<button class="tombol" type="button" data-salin-lalu>⎘ Salin ${lalu.length} sub-kegiatan dari TA ${T - 1}</button>`;
            }
            var adaSekarang = ada;
          }
          bilah.innerHTML = html;
          const selesai = async (pesan) => { App.db.lupakan("kegiatan"); App.toast(pesan, 5000); App.segarkan(); };
          const tIsi = bilah.querySelector("[data-isi-katalog]");
          if (tIsi) tIsi.onclick = async () => {
            if (!confirm("Isi " + kurang.length + " sub-kegiatan DPA " + T + " (kode rekening & nama)?\nPagu bisa diisi kemudian lewat Impor DPA.")) return;
            tIsi.disabled = true;
            const data = kurang.map((s) => {
              // sub-kegiatan buatan tangan yang namanya sama (belum berkode) dilengkapi, bukan dibuat baru
              const lama = adaSekarang.find((k) => !k.kode && norm(k.nama) === norm(s.nama));
              return Object.assign({}, lama || {}, {
                id: lama ? lama.id : "dpa_" + String(s.kode).replace(/\D/g, "") + "_" + T,
                tahun: T, kode: s.kode, nama: s.nama, kegiatan: s.kegiatan, program: s.program, sumberDana: s.sumberDana || "",
                _sumber: "Katalog DPA " + T,
              });
            });
            try { await App.db.simpanBanyak("kegiatan", data); await selesai("✅ " + data.length + " sub-kegiatan DPA " + T + " ditambahkan."); }
            catch (e) { tIsi.disabled = false; App.toast("Gagal: " + e.message, 6000); }
          };
          const tSalin = bilah.querySelector("[data-salin-lalu]");
          if (tSalin) tSalin.onclick = async () => {
            if (!confirm("Salin " + lalu.length + " sub-kegiatan dari TA " + (T - 1) + " ke TA " + T + "?\n(kode, nama, nama singkat, kegiatan, program — tanpa pagu)")) return;
            tSalin.disabled = true;
            const data = lalu.map((k) => ({
              id: (k.kode ? "dpa_" + String(k.kode).replace(/\D/g, "") : "salin_" + k.id) + "_" + T,
              tahun: T, kode: k.kode || "", nama: k.nama, singkatan: k.singkatan || "", kegiatan: k.kegiatan || "", program: k.program || "", sumberDana: k.sumberDana || "",
              _sumber: "Disalin dari TA " + (T - 1),
            }));
            try { await App.db.simpanBanyak("kegiatan", data); await selesai("✅ " + data.length + " sub-kegiatan disalin ke TA " + T + "."); }
            catch (e) { tSalin.disabled = false; App.toast("Gagal: " + e.message, 6000); }
          };
        },
        async sebelumHapus(id) {
          if ((await App.db.semua("masuk")).some((r) => r.kegiatan === id) || (await App.db.semua("kontrak")).some((r) => r.kegiatan === id)) {
            App.toast("Sub-kegiatan ini sudah dipakai di Barang Masuk atau Kontrak, jadi tidak bisa dihapus.", 5000);
            return false;
          }
          return true;
        },
      });
    },
  });
})();
