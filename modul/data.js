/* Modul: Data & Cadangan — unduh cadangan, pulihkan, ekspor semua ke Excel.
   Otomatis mencakup semua modul yang aktif di config.js. */
App.daftarModul({
  id: "data",
  judul: "Data & Cadangan",
  ikon: "💾",
  async tampil(el) {
    const K = App.K;
    const modul = App.modulAktif().map((id) => App.modul[id]);
    const KOLEKSI = [...new Set(modul.flatMap((m) => m.koleksi || []))];

    el.innerHTML = `
      <h1>Data &amp; Cadangan</h1>
      <p class="ket">Data tersimpan di: <b>${App.esc(App.db.info())}</b></p>
      <div class="kartu">
        <h2>Cadangan (backup)</h2>
        <p class="kecil">Unduh semua data menjadi satu file .json. Setelah tombol diklik, muncul jendela <b>Simpan sebagai</b>: pilih foldernya
        (mis. D:\\ atau folder Google Drive), lalu klik <b>Save / Simpan</b>. Bila jendela itu tidak muncul, file masuk ke folder <b>Unduhan (Downloads)</b> — tekan <b>Ctrl+J</b> untuk melihatnya.
        Yang ikut: semua data menu (semua tahun), kecuali foto barang, akun pengguna, dan Catatan Aktivitas.</p>
        <div class="baris-alat"><button class="tombol utama" data-unduh>⤓ Unduh cadangan</button>
        <button class="tombol" data-excel>⤓ Ekspor semua ke Excel (TA ${K.tahun})</button></div>
      </div>
      <div class="kartu">
        <h2>Pulihkan dari cadangan</h2>
        <p class="kecil">Baris dengan id yang sama ditimpa, baris lain tetap ada.</p>
        <div class="baris-alat"><input type="file" accept=".json,application/json" data-file><button class="tombol" data-pulih>Pulihkan</button></div>
      </div>
      <div class="kartu">
        <h2>Jumlah data</h2><div data-jumlah class="kecil">Menghitung…</div>
      </div>
      ${App.foto ? '<div class="kartu" data-panel-foto><p class="kecil">Menghitung foto…</p></div>' : ""}`;
    // foto barang: meteran ruang server + hapus massal (inti/foto.js)
    if (App.foto) App.foto.panel(el.querySelector("[data-panel-foto]")).catch((e) => console.warn("Panel foto:", e));

    // cadangan memuat SEMUA tahun, bukan hanya tahun berjalan
    async function semuaData() {
      const isi = {};
      for (const k of KOLEKSI) isi[k] = await App.db.semuaLengkap(k);
      return isi;
    }
    const isi = await semuaData();
    el.querySelector("[data-jumlah]").innerHTML = modul.filter((m) => m.koleksi && m.koleksi.length)
      .map((m) => `${m.ikon || ""} ${App.esc(m.judul)}: <b>${App.rp(m.koleksi.reduce((s, k) => s + isi[k].length, 0))}</b> baris`).join("<br>");

    // Chrome/Edge di laptop: muncul jendela "Simpan sebagai" → pilih sendiri foldernya (mis. D:\ atau folder Google Drive).
    // Browser lain / HP: file masuk ke folder Unduhan (Downloads) seperti biasa.
    el.querySelector("[data-unduh]").onclick = async () => {
      const kini = new Date();
      const tgl = kini.getFullYear() + "-" + String(kini.getMonth() + 1).padStart(2, "0") + "-" + String(kini.getDate()).padStart(2, "0");
      const namaF = `Cadangan ${K.namaAplikasi} ${tgl}.json`;
      // jendela simpan dibuka DULU (harus langsung setelah klik), baru data diambil dari server
      let tujuan = null;
      if (window.showSaveFilePicker) {
        try {
          tujuan = await window.showSaveFilePicker({ suggestedName: namaF, id: "cadangan-beres", startIn: "documents",
            types: [{ description: "File cadangan BERES (.json)", accept: { "application/json": [".json"] } }] });
        } catch (e) {
          if (e.name === "AbortError") return App.toast("Dibatalkan — cadangan tidak disimpan.");
          tujuan = null;   // jendela simpan tidak tersedia → unduh biasa
        }
      }
      App.toast("Mengambil semua data… mohon tunggu.", 20000);
      const data = await semuaData();
      const teks = JSON.stringify({ aplikasi: K.namaAplikasi, dibuat: kini.toISOString(), data }, null, 1);
      let pesan;
      try {
        if (!tujuan) throw new Error("unduh biasa");
        const w = await tujuan.createWritable(); await w.write(teks); await w.close();
        pesan = `✅ Cadangan disimpan sebagai “${tujuan.name}” di folder yang Anda pilih.`;
      } catch (e) {
        App.unduh(namaF, teks, "application/json");
        pesan = `✅ Cadangan “${namaF}” masuk ke folder Unduhan (Downloads). Tekan Ctrl+J untuk melihat letaknya.`;
      }
      // dicatat untuk pengingat cadangan di Beranda (Admin)
      try { await App.db.simpan("pengaturan", { id: "cadangan", terakhir: kini.toISOString(), oleh: (App.pengguna || {}).nama || "" }); } catch (e) { console.warn(e); }
      App.toast(pesan + " File ini berisi SEMUA data — jangan dibagikan lewat grup.", 10000);
    };

    // satu sheet per menu, memakai judul kolom dari modulnya
    async function lembarModul(m) {
      const k = m.koleksi[0];
      const rows = await App.db.semua(k);
      const kol = m.kolom.filter((c) => !c.sembunyiDiForm || c.hitung);
      const peta = {};
      for (const c of kol) {
        if (c.tipe !== "pilih") continue;
        const p = typeof c.pilihan === "function" ? await c.pilihan() : c.pilihan || [];
        peta[c.key] = {};
        p.forEach((x) => (typeof x === "object" ? (peta[c.key][x.nilai] = x.label) : (peta[c.key][x] = x)));
      }
      return {
        nama: m.judul,
        baris: [kol.map((c) => c.label)].concat(rows.map((r) => kol.map((c) => {
          const v = c.hitung ? c.hitung(r) : r[c.key];
          if (c.tipe === "pilih") return peta[c.key][v] != null ? peta[c.key][v] : v == null ? "" : v;
          return v == null ? "" : v;
        }))),
        lebar: kol.map((c) => (c.tipe === "teks" || c.tipe === "pilih" || c.tipe === "catatan" ? 28 : 14)),
      };
    }

    el.querySelector("[data-excel]").onclick = async () => {
      try {
        const lembar = [];
        for (const m of modul) if (m.kolom && m.koleksi && m.koleksi.length) lembar.push(await lembarModul(m));
        if (!lembar.length) return App.toast("Belum ada menu dengan data.");
        await App.keExcel(`Data ${K.namaAplikasi} TA ${K.tahun} (${new Date().toISOString().slice(0, 10)}).xlsx`, lembar);
      } catch (e) { App.toast("Gagal ekspor: " + e.message, 6000); }
    };

    el.querySelector("[data-pulih]").onclick = async () => {
      const f = el.querySelector("[data-file]").files[0];
      if (!f) return App.toast("Pilih file cadangan (.json) dulu.");
      let json;
      try { json = JSON.parse(await f.text()); } catch (e) { return App.toast("File bukan cadangan yang benar."); }
      const data = json.data || {};
      const ada = Object.keys(data).filter((k) => Array.isArray(data[k]) && data[k].length);
      if (!ada.length) return App.toast("File cadangan ini kosong.");
      if (!confirm("Pulihkan data ini?\n" + ada.map((k) => `${k}: ${data[k].length} baris`).join("\n"))) return;
      try {
        for (const k of ada) await App.db.simpanBanyak(k, data[k]);
        App.toast("Data dipulihkan.");
        App.segarkan();
      } catch (e) { App.toast("Gagal memulihkan: " + e.message, 6000); }
    };
  },
});
