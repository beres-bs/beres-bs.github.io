/* Modul: Data & Cadangan — unduh cadangan, pulihkan, ekspor semua ke Excel.
   Otomatis mencakup semua modul yang aktif di config.js.
   Khusus Admin:
   - ⏪ Kembalikan data ke tanggal tertentu: dari "titik pulih" otomatis harian (disimpan di browser perangkat Admin, 14 hari)
     atau dari file cadangan .json. Data dibuat PERSIS seperti saat itu (yang ditambahkan sesudahnya dihapus), per menu.
   - 🗑 Hapus data per menu (tahun anggaran ini / semua tahun).
   Sebelum memulihkan / menghapus, aplikasi otomatis membuat titik pulih "sebelum …" sehingga masih bisa dibatalkan. */
(function () {
  const NAMA_DB = "beres_titik_pulih";
  const SIMPAN_HARIAN = 14, SIMPAN_LAIN = 10;
  const idb = () => new Promise((ok, gagal) => {
    const r = indexedDB.open(NAMA_DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("info", { keyPath: "id" }); r.result.createObjectStore("isi", { keyPath: "id" }); };
    r.onsuccess = () => ok(r.result); r.onerror = () => gagal(r.error);
  });
  const jalan = (db, toko, mode, fn) => new Promise((ok, gagal) => {
    const tx = db.transaction(toko, mode); const hasil = fn(tx); tx.oncomplete = () => ok(hasil && hasil.result); tx.onerror = () => gagal(tx.error);
  });
  const tglLokal = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  // koleksi data semua menu (tanpa akun pengguna, catatan aktivitas, dan foto — sama seperti cadangan)
  const daftarKoleksi = () => [...new Set(App.modulAktif().map((id) => App.modul[id]).flatMap((m) => (m && m.koleksi) || []))].filter((k) => k !== "aktivitas");
  async function ambilSemua() { const isi = {}; for (const k of daftarKoleksi()) isi[k] = await App.db.semuaLengkap(k); return isi; }

  App.titikPulih = {
    async daftar() { const db = await idb(); const r = await jalan(db, "info", "readonly", (tx) => tx.objectStore("info").getAll()); return (r || []).sort((a, b) => String(b.waktu).localeCompare(String(a.waktu))); },
    async isi(id) { const db = await idb(); const r = await jalan(db, "isi", "readonly", (tx) => tx.objectStore("isi").get(id)); return r ? r.data : null; },
    async hapus(id) { const db = await idb(); await jalan(db, ["info", "isi"], "readwrite", (tx) => { tx.objectStore("info").delete(id); tx.objectStore("isi").delete(id); }); },
    // jenis: "harian" | "manual" | "sebelum pemulihan" | "sebelum hapus"
    async buat(jenis, ket, dataSiap) {
      const data = dataSiap || await ambilSemua();
      const kini = new Date(), p = App.pengguna || {};
      const id = jenis === "harian" ? "harian_" + tglLokal(kini) : jenis.replace(/\s+/g, "-") + "_" + kini.toISOString();
      const info = { id, jenis, ket: ket || "", waktu: kini.toISOString(), oleh: p.nama || "", tahun: App.K.tahun, jumlah: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])) };
      const db = await idb();
      await jalan(db, ["info", "isi"], "readwrite", (tx) => { tx.objectStore("info").put(info); tx.objectStore("isi").put({ id, data }); });
      // simpan secukupnya: 14 harian terakhir + 10 lainnya
      const semua = await this.daftar();
      const buang = semua.filter((x) => x.jenis === "harian").slice(SIMPAN_HARIAN).concat(semua.filter((x) => x.jenis !== "harian").slice(SIMPAN_LAIN));
      for (const x of buang) await this.hapus(x.id);
      return info;
    },
  };
  // titik pulih otomatis: sekali sehari, saat Admin memakai aplikasi di perangkat ini
  async function cekHarian() {
    try {
      if (!App.pengguna || !App.adalahAdmin || !App.adalahAdmin() || !window.indexedDB) return;
      if (localStorage.getItem("beres_titik_otomatis") === "0") return;
      const hari = tglLokal(new Date());
      if (localStorage.getItem("beres_titik_terakhir") === hari) return;
      localStorage.setItem("beres_titik_terakhir", hari);
      await App.titikPulih.buat("harian", "otomatis");
    } catch (e) { console.warn("Titik pulih harian gagal:", e); localStorage.removeItem("beres_titik_terakhir"); }
  }
  setTimeout(cekHarian, 20000);
  setInterval(cekHarian, 15 * 60 * 1000);
  App._ambilSemuaData = ambilSemua;
  App._daftarKoleksiData = daftarKoleksi;
  App._tglLokal = tglLokal;
})();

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
        Yang ikut: semua data menu (semua tahun), kecuali foto barang, akun pengguna, dan Catatan Aktivitas.
        Foto barang dicadangkan terpisah lewat <b>⤓ Unduh semua foto (.zip)</b> di kotak 📷 Foto barang di bawah.</p>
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
      ${App.adalahAdmin() ? '<div class="kartu kartu-admin" data-panel-pulih></div><div class="kartu kartu-admin" data-panel-hapus></div>' : ""}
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

    // ---------------- ADMIN: kembalikan data ke tanggal tertentu ----------------
    const esc = App.esc;
    const waktuPanjang = (iso) => new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const stabil = (v) => (Array.isArray(v) ? "[" + v.map(stabil).join(",") + "]" : v && typeof v === "object" ? "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stabil(v[k])).join(",") + "}" : JSON.stringify(v === undefined ? null : v));
    // satu menu bisa punya beberapa jenis data (mis. Persediaan: barang masuk, keluar, nihil) → diberi nama jenisnya
    const JENIS_DATA = { kib_awal: "KIB Awal (salinan file KIB)", masuk: "barang masuk", keluar: "barang keluar", nihil: "pernyataan nihil", nihilrek: "nihil per rekening" };
    const menuDari = (k) => (modul.filter((m) => (m.koleksi || []).includes(k)).map((m) => (m.ikon || "") + " " + m.judul).join(", ") || k) + (JENIS_DATA[k] ? " — " + JENIS_DATA[k] : "");
    // jendela peringatan: ringkasan + ketik kata kunci
    function peringatan(judul, isiHtml, kata) {
      return new Promise((selesai) => {
        const dlg = document.createElement("dialog");
        dlg.className = "dialog-lebar";
        dlg.innerHTML = `<form method="dialog"><div class="dialog-kepala">⚠ ${esc(judul)}</div><div class="dialog-isi">
          <div class="pita" style="background:#fdecea;border-color:#f5c2c0"><b>Perhatian — perubahan ini berlaku untuk SEMUA pengguna.</b> Sebelum dijalankan, aplikasi otomatis membuat
            <b>titik pulih “sebelum …”</b> di perangkat ini, jadi masih bisa dikembalikan lewat kotak ⏪ di halaman ini. Untuk lebih aman, unduh juga cadangan (.json) dulu.</div>
          ${isiHtml}
          <label class="isian" style="display:block;margin-top:10px">Ketik <b>${kata}</b> untuk melanjutkan <input class="kata-kunci" autocomplete="off" style="width:100%"></label>
          </div><div class="dialog-kaki"><button class="tombol" value="batal" formnovalidate>Batal</button><button class="tombol bahaya" value="ok">Lanjutkan</button></div></form>`;
        document.body.appendChild(dlg);
        dlg.addEventListener("close", () => { const ok = dlg.returnValue === "ok" && dlg.querySelector(".kata-kunci").value.trim().toUpperCase() === kata; const salah = dlg.returnValue === "ok" && !ok; dlg.remove(); if (salah) App.toast("Dibatalkan: kata " + kata + " tidak sesuai.", 5000); selesai(ok); });
        dlg.showModal();
      });
    }

    async function panelPulih() {
      const p = el.querySelector("[data-panel-pulih]");
      let daftar = [];
      try { daftar = await App.titikPulih.daftar(); } catch (e) { console.warn(e); }
      const otomatis = localStorage.getItem("beres_titik_otomatis") !== "0";
      const label = (x) => `${waktuPanjang(x.waktu)} — ${x.jenis === "harian" ? "otomatis harian" : x.jenis}${x.ket && x.jenis !== "harian" ? " (" + x.ket + ")" : ""} · ${App.rp(Object.values(x.jumlah || {}).reduce((s, n) => s + n, 0))} data`;
      p.innerHTML = `<h2>⏪ Kembalikan data ke tanggal tertentu <span class="lencana">Admin</span></h2>
        <p class="kecil">Mengembalikan isi menu <b>persis seperti saat itu</b>: data yang diubah sesudahnya dikembalikan, data yang terhapus muncul lagi,
          dan data yang <b>ditambahkan sesudahnya dihapus</b>. Bisa dipilih per menu. Foto barang, akun pengguna, dan Catatan Aktivitas tidak ikut.</p>
        <p class="kecil">Sumber: <b>titik pulih</b> yang dibuat otomatis sekali sehari saat Admin membuka aplikasi <b>di perangkat ini</b> (disimpan di browser ini, ${14} hari terakhir),
          atau <b>file cadangan .json</b> yang pernah diunduh (pilihan paling aman untuk tanggal yang lebih lama).</p>
        <div class="baris-alat">
          <select class="sumber-pulih" style="min-width:320px">
            ${daftar.map((x) => `<option value="${esc(x.id)}">${esc(label(x))}</option>`).join("")}
            <option value="_file">📂 Dari file cadangan (.json)…</option>
          </select>
          <input type="file" accept=".json,application/json" class="file-pulih" hidden>
          <button class="tombol" data-bandingkan>🔍 Bandingkan dengan data sekarang</button>
          <span class="dorong"></span>
          <button class="tombol" data-titik-baru title="Simpan keadaan data sekarang sebagai titik pulih di perangkat ini">📸 Buat titik pulih sekarang</button>
          ${daftar.length ? '<button class="tombol" data-titik-hapus title="Hapus titik pulih yang dipilih dari perangkat ini">🗑 Hapus titik pulih ini</button>' : ""}
        </div>
        <label class="centang-ringan"><input type="checkbox" class="titik-otomatis"${otomatis ? " checked" : ""}> Buat titik pulih otomatis setiap hari di perangkat ini (dianjurkan di laptop Admin)</label>
        ${!daftar.length ? '<p class="kecil" style="color:var(--bahaya)">Belum ada titik pulih di perangkat ini. Titik pulih pertama dibuat otomatis ±20 detik setelah Admin masuk, atau klik 📸 Buat titik pulih sekarang.</p>' : ""}
        <div class="hasil-banding"></div>`;
      const sel = p.querySelector(".sumber-pulih"), fileIn = p.querySelector(".file-pulih");
      p.querySelector(".titik-otomatis").onchange = (e) => { localStorage.setItem("beres_titik_otomatis", e.target.checked ? "1" : "0"); App.toast(e.target.checked ? "Titik pulih otomatis harian aktif." : "Titik pulih otomatis dimatikan di perangkat ini."); };
      p.querySelector("[data-titik-baru]").onclick = async (e) => {
        e.target.disabled = true; App.toast("Menyimpan titik pulih…", 15000);
        try { await App.titikPulih.buat("manual", "dibuat manual"); App.toast("📸 Titik pulih tersimpan di perangkat ini.", 5000); panelPulih(); }
        catch (x) { App.toast("Gagal: " + x.message, 6000); e.target.disabled = false; }
      };
      const th = p.querySelector("[data-titik-hapus]");
      if (th) th.onclick = async () => { if (sel.value === "_file" || !confirm("Hapus titik pulih ini dari perangkat ini?")) return; await App.titikPulih.hapus(sel.value); panelPulih(); };
      p.querySelector("[data-bandingkan]").onclick = async () => {
        let sumber, judulSumber;
        if (sel.value === "_file") {
          const f = await new Promise((ok) => { fileIn.value = ""; fileIn.onchange = () => ok(fileIn.files[0]); fileIn.click(); });
          if (!f) return;
          try { const j = JSON.parse(await f.text()); sumber = j.data; judulSumber = "file " + f.name + (j.dibuat ? " (dibuat " + waktuPanjang(j.dibuat) + ")" : ""); }
          catch (x) { return App.toast("File bukan cadangan yang benar.", 5000); }
          if (!sumber || typeof sumber !== "object") return App.toast("File cadangan ini kosong.", 5000);
        } else {
          sumber = await App.titikPulih.isi(sel.value);
          judulSumber = "titik pulih " + sel.options[sel.selectedIndex].textContent;
          if (!sumber) return App.toast("Titik pulih tidak ditemukan.", 5000);
        }
        App.toast("Membandingkan…", 10000);
        const sekarang = await App._ambilSemuaData();
        tampilBanding(p.querySelector(".hasil-banding"), sumber, sekarang, judulSumber);
        App.toast("Selesai dibandingkan.", 2000);
      };
    }

    function tampilBanding(w, sumber, sekarang, judulSumber) {
      const kol = [...new Set(Object.keys(sekarang).concat(Object.keys(sumber).filter((k) => Array.isArray(sumber[k]) && k !== "aktivitas" && App._daftarKoleksiData().includes(k))))];
      const hasil = kol.map((k) => {
        const lama = Array.isArray(sumber[k]) ? sumber[k] : null, kini = sekarang[k] || [];
        if (!lama) return { k, tanpa: true, nKini: kini.length };
        const petaKini = new Map(kini.map((x) => [x.id, x])), idLama = new Set(lama.map((x) => x.id));
        const tulis = lama.filter((x) => { const y = petaKini.get(x.id); return !y || stabil(x) !== stabil(y); });
        const nBaru = tulis.filter((x) => !petaKini.has(x.id)).length;
        const hapus = kini.filter((x) => !idLama.has(x.id)).map((x) => x.id);
        return { k, lama, tulis, hapus, nBaru, nUbah: tulis.length - nBaru, nKini: kini.length };
      });
      const beda = hasil.filter((h) => !h.tanpa && (h.tulis.length || h.hapus.length));
      w.innerHTML = `<h3 style="margin-top:14px">Perbandingan: data sekarang ↔ ${esc(judulSumber)}</h3>
        ${beda.length ? "" : '<div class="pita">✅ Tidak ada perbedaan — data sekarang sama dengan sumber ini.</div>'}
        <div class="tabel-bungkus"><table><thead><tr><th><input type="checkbox" class="banding-semua" checked title="Pilih semua"></th><th>Menu</th><th class="angka">Data sekarang</th><th class="angka">Data saat itu</th>
          <th class="angka">Muncul lagi (terhapus sesudahnya)</th><th class="angka">Dikembalikan isinya (diubah sesudahnya)</th><th class="angka">Dihapus (ditambah sesudahnya)</th></tr></thead><tbody>
          ${hasil.map((h) => h.tanpa ? `<tr class="kecil"><td></td><td>${esc(menuDari(h.k))}</td><td class="angka">${App.rp(h.nKini)}</td><td colspan="4" class="kecil">tidak ada di sumber ini — tidak diubah</td></tr>`
            : `<tr><td class="tengah">${h.tulis.length || h.hapus.length ? `<input type="checkbox" class="banding-pilih" value="${esc(h.k)}" checked>` : ""}</td><td>${esc(menuDari(h.k))}</td><td class="angka">${App.rp(h.nKini)}</td><td class="angka">${App.rp(h.lama.length)}</td>
              <td class="angka">${h.nBaru ? App.rp(h.nBaru) : "-"}</td><td class="angka">${h.nUbah ? App.rp(h.nUbah) : "-"}</td><td class="angka">${h.hapus.length ? `<b style="color:var(--bahaya)">${App.rp(h.hapus.length)}</b>` : "-"}</td></tr>`).join("")}
        </tbody></table></div>
        ${beda.length ? '<div class="baris-alat" style="margin-top:8px"><button class="tombol bahaya" data-jalankan-pulih>⏪ Kembalikan menu yang dicentang</button></div>' : ""}`;
      const semua = w.querySelector(".banding-semua");
      if (semua) semua.onchange = () => w.querySelectorAll(".banding-pilih").forEach((x) => (x.checked = semua.checked));
      const jl = w.querySelector("[data-jalankan-pulih]");
      if (!jl) return;
      jl.onclick = async () => {
        const pilih = new Set([...w.querySelectorAll(".banding-pilih:checked")].map((x) => x.value));
        const kerja = hasil.filter((h) => pilih.has(h.k));
        if (!kerja.length) return App.toast("Centang dulu menu yang akan dikembalikan.", 4000);
        const ok = await peringatan("Kembalikan data ke " + judulSumber, `<p>Menu yang akan dikembalikan:</p><ul>${kerja.map((h) => `<li><b>${esc(menuDari(h.k))}</b>: ${h.nBaru} muncul lagi, ${h.nUbah} dikembalikan isinya, <b>${h.hapus.length} dihapus</b></li>`).join("")}</ul>
          <p class="kecil">Menu yang tidak dicentang tidak diubah. Data yang ditambahkan sesudah tanggal itu pada menu terpilih akan <b>hilang</b>.</p>`, "KEMBALIKAN");
        if (!ok) return;
        jl.disabled = true;
        try {
          App.toast("Membuat titik pulih “sebelum pemulihan”…", 20000);
          await App.titikPulih.buat("sebelum pemulihan", "sebelum dikembalikan (" + kerja.length + " menu)", sekarang);
          for (const h of kerja) {
            if (h.tulis.length) await App.db.simpanBanyak(h.k, h.tulis, { aksi: "Kembalikan ke tanggal", ket: judulSumber.slice(0, 120) });
            if (h.hapus.length) await App.db.hapusBanyak(h.k, h.hapus);
          }
          App.db.lupakan();
          App.toast(`⏪ Selesai: ${kerja.length} menu dikembalikan. Titik pulih “sebelum pemulihan” tersimpan bila ingin membatalkan.`, 9000);
          App.segarkan();
        } catch (x) { App.toast("Gagal memulihkan: " + x.message, 8000); jl.disabled = false; }
      };
    }

    // ---------------- ADMIN: hapus data per menu ----------------
    async function panelHapus() {
      const p = el.querySelector("[data-panel-hapus]");
      const T = String(K.tahun);
      const kol = App._daftarKoleksiData().filter((k) => k !== "kib_awal");   // KIB Awal terkunci
      const perTahun = (k) => modul.some((m) => m.perTahun && (m.koleksi || []).includes(k));
      const baris = kol.map((k) => { const d = isi[k] || []; return { k, semua: d.length, ta: d.filter((x) => String(x.tahun) === T).length, perTahun: perTahun(k) }; });
      let lingkup = "ta";
      const gambarH = () => {
        p.innerHTML = `<h2>🗑 Hapus data per menu <span class="lencana">Admin</span></h2>
          <p class="kecil">Untuk mengosongkan menu yang salah isi lalu diisi / diunggah ulang. Penghapusan per DPA / kontrak ada di menu <a href="#/hapus-upload">Hapus Data Upload</a>.
            Akun pengguna, Catatan Aktivitas, dan foto barang tidak termasuk.</p>
          <p class="kecil">Kolom <b>Data TA ${esc(T)}</b> hanya berisi angka untuk menu yang datanya dipisah per tahun anggaran (Kontrak, DPA, LRA, Persediaan).
            Menu lain (KIB, Pegawai, Penyedia, Ruangan, Master Barang, dll.) dipakai bersama untuk semua tahun, jadi ditulis <i>tidak per tahun</i>.
            Bila angka TA ${esc(T)} sama dengan Semua tahun, berarti semua datanya memang tahun ${esc(T)}.</p>
          <div class="baris-alat">
            <label class="centang-ringan"><input type="radio" name="lingkup-hapus" value="ta"${lingkup === "ta" ? " checked" : ""}> Tahun anggaran ${esc(T)} saja (menu yang datanya per tahun)</label>
            <label class="centang-ringan"><input type="radio" name="lingkup-hapus" value="semua"${lingkup === "semua" ? " checked" : ""}> Semua tahun</label>
          </div>
          <div class="tabel-bungkus"><table><thead><tr><th></th><th>Menu</th><th class="angka">Data TA ${esc(T)}</th><th class="angka">Semua tahun</th><th class="angka">Akan dihapus</th></tr></thead><tbody>
            ${baris.map((b) => { const n = lingkup === "semua" ? b.semua : b.perTahun ? b.ta : 0;
              return `<tr><td class="tengah">${n ? `<input type="checkbox" class="hapus-pilih" value="${esc(b.k)}">` : ""}</td><td>${esc(menuDari(b.k))}${!b.perTahun && lingkup === "ta" ? '<br><span class="kecil">data tidak per tahun — pilih “Semua tahun” untuk menghapusnya</span>' : ""}</td>
                <td class="angka">${b.perTahun ? App.rp(b.ta) : '<span class="kecil" style="color:#888">tidak per tahun</span>'}</td><td class="angka">${App.rp(b.semua)}</td><td class="angka">${n ? App.rp(n) : "-"}</td></tr>`; }).join("")}
          </tbody></table></div>
          <div class="baris-alat" style="margin-top:8px"><button class="tombol bahaya" data-hapus-menu>🗑 Hapus data menu yang dicentang</button></div>`;
        p.querySelectorAll('[name="lingkup-hapus"]').forEach((r) => (r.onchange = () => { lingkup = r.value; gambarH(); }));
        p.querySelector("[data-hapus-menu]").onclick = async (e) => {
          const pilih = [...p.querySelectorAll(".hapus-pilih:checked")].map((x) => x.value);
          if (!pilih.length) return App.toast("Centang dulu menu yang akan dihapus datanya.", 4000);
          const kerja = pilih.map((k) => ({ k, ids: (isi[k] || []).filter((x) => lingkup === "semua" || String(x.tahun) === T).map((x) => x.id) })).filter((x) => x.ids.length);
          const ok = await peringatan("Hapus data " + (lingkup === "semua" ? "SEMUA TAHUN" : "TA " + T),
            `<p>Data yang akan <b>dihapus</b>:</p><ul>${kerja.map((x) => `<li><b>${esc(menuDari(x.k))}</b>: ${App.rp(x.ids.length)} data</li>`).join("")}</ul>
             <p class="kecil">Data yang terhubung di menu lain (mis. pemegang barang yang menunjuk ke KIB B) tidak ikut terhapus, tetapi bisa kehilangan pasangannya.</p>`, "HAPUS");
          if (!ok) return;
          e.target.disabled = true;
          try {
            App.toast("Membuat titik pulih “sebelum hapus”…", 20000);
            await App.titikPulih.buat("sebelum hapus", kerja.map((x) => x.k).join(", "), await App._ambilSemuaData());
            for (const x of kerja) await App.db.hapusBanyak(x.k, x.ids);
            App.db.lupakan();
            App.toast(`🗑 Terhapus: ${kerja.reduce((s, x) => s + x.ids.length, 0)} data dari ${kerja.length} menu. Bila keliru, kembalikan lewat ⏪ (titik pulih “sebelum hapus”).`, 9000);
            App.segarkan();
          } catch (x) { App.toast("Gagal menghapus: " + x.message, 8000); e.target.disabled = false; }
        };
      };
      gambarH();
    }
    if (App.adalahAdmin()) { panelPulih().catch((e) => console.warn("Panel pulih:", e)); panelHapus(); }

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
        for (const k of ada) await App.db.simpanBanyak(k, data[k], { aksi: "Pulihkan cadangan" });
        App.toast("Data dipulihkan.");
        App.segarkan();
      } catch (e) { App.toast("Gagal memulihkan: " + e.message, 6000); }
    };
  },
});
