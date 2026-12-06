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
        <p class="kecil">Unduh semua data menjadi satu file .json. Simpan di D:\\ atau Google Drive. File ini juga dipakai untuk memindahkan data dari mode coba ke Firebase.
        Yang ikut: data dari menu yang sedang aktif di config.js.</p>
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

    el.querySelector("[data-unduh]").onclick = async () => {
      const data = await semuaData();
      const tgl = new Date().toISOString().slice(0, 10);
      App.unduh(`Cadangan ${K.namaAplikasi} ${tgl}.json`, JSON.stringify({ aplikasi: K.namaAplikasi, dibuat: new Date().toISOString(), data }, null, 1), "application/json");
      // dicatat untuk pengingat cadangan di Beranda (Admin)
      try { await App.db.simpan("pengaturan", { id: "cadangan", terakhir: new Date().toISOString(), oleh: (App.pengguna || {}).nama || "" }); } catch (e) { console.warn(e); }
      App.toast("Cadangan diunduh. Simpan file ini di tempat aman (berisi SEMUA data) — jangan dibagikan lewat grup.", 7000);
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
