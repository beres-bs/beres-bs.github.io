/* Modul (Admin): Hapus Data Upload — hapus DPA / DPA Perubahan per sub-kegiatan dan Kontrak / SP dengan centang.
   - DPA      : rincian belanja DPA (murni / perubahan), pagu, dan volume/harga DPA di Master Barang
   - Sub-keg. : seluruh sub-kegiatan (hanya bila tidak ada kontrak / barang masuk / keluar)
   - Kontrak  : data kontrak/SP, volume/harga kontrak di Master Barang, (pilihan) Barang Masuk yang diambil dari kontrak itu
   - Pilihan  : hapus juga barang Master Barang yang tidak lagi dipakai (tanpa DPA, kontrak, maupun transaksi) */
App.daftarModul({
  id: "hapus-upload",
  judul: "Hapus Data Upload",
  ikon: "🗑️",
  async tampil(el) {
    const T = App.K.tahun;
    if (!App.adalahAdmin()) { el.innerHTML = '<div class="pita">Menu ini khusus Admin.</div>'; return; }
    let KEG, KON, BRG, MSK, KLR;
    async function muat() {
      [KEG, KON, BRG, MSK, KLR] = await Promise.all(["kegiatan", "kontrak", "barang", "masuk", "keluar"].map((k) => App.db.semua(k).catch(() => [])));
      KEG = KEG.filter((k) => k.tahun == null || k.tahun == T).sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }));
      KON = KON.filter((c) => c.tahun == null || c.tahun == T);
    }
    await muat();
    const petaKeg = () => Object.fromEntries(KEG.map((k) => [k.id, k]));
    const st = { tab: "dpa", cari: "" };
    const cocok = (teks) => { const w = st.cari.toLowerCase().split(/\s+/).filter(Boolean); const l = String(teks).toLowerCase(); return w.every((x) => l.includes(x)); };
    const adaDpa = (k, ver) => !!((k.rincianDpa || {})[ver] || (ver === "murni" ? k.paguMurni != null : k.paguPerubahan != null) ||
      BRG.some((b) => Object.entries(b.dpa || {}).some(([kk, e]) => { const [t, s, p] = kk.split("|"); return t === String(T) && s === k.kode && ((p === "P" || (e && e.j === "DPPA")) === (ver === "perubahan")); })));
    const jmlBarangDpa = (k, ver) => BRG.filter((b) => Object.entries(b.dpa || {}).some(([kk, e]) => { const [t, s, p] = kk.split("|"); return t === String(T) && s === k.kode && ((p === "P" || (e && e.j === "DPPA")) === (ver === "perubahan")); })).length;

    function gambar() {
      const w = el.querySelector(".wadah-hapus");
      const pk = petaKeg();
      if (st.tab === "dpa") {
        const baris = KEG.filter((k) => cocok((k.kode || "") + " " + k.nama + " " + App.bidangSubKeg(k)));
        w.innerHTML = `<div class="tabel-bungkus"><table><thead><tr><th>Sub-kegiatan</th><th class="tengah">DPA Murni</th><th class="tengah">DPA Perubahan</th><th class="tengah">Seluruh sub-kegiatan</th></tr></thead><tbody>
          ${baris.map((k) => {
            const m = adaDpa(k, "murni"), p = adaDpa(k, "perubahan");
            const pakai = KON.filter((c) => c.kegiatan === k.id).length + MSK.filter((r) => r.kegiatan === k.id).length + KLR.filter((r) => r.kegiatan === k.id).length;
            const sel = (ada, ver) => ada ? `<label class="centang-ringan"><input type="checkbox" data-dpa="${ver}" data-id="${App.esc(k.id)}"> ${k.rincianDpa && k.rincianDpa[ver] ? App.esc(k.rincianDpa[ver].namaFile || "rincian") : ""}${ver === "perubahan" && ((k.rincianDpa || {}).riwayatP || []).length ? ` <span class="kecil">(+${k.rincianDpa.riwayatP.length} versi perubahan sebelumnya — ikut terhapus)</span>` : ""}<br><span class="kecil">${(ver === "murni" ? k.paguMurni : k.paguPerubahan) != null ? "Rp " + App.rp(ver === "murni" ? k.paguMurni : k.paguPerubahan) : ""} · ${jmlBarangDpa(k, ver)} barang</span></label>` : '<span class="kecil">-</span>';
            return `<tr><td><b>${App.esc(k.kode || "")}</b> ${App.esc(k.nama || "")}<div class="kecil">${App.esc(App.bidangSubKeg(k))}</div></td>
              <td>${sel(m, "murni")}</td><td>${sel(p, "perubahan")}</td>
              <td class="tengah">${pakai ? `<span class="kecil" title="Masih ada kontrak / barang masuk / keluar">masih dipakai (${pakai})</span>` : `<input type="checkbox" data-sub="${App.esc(k.id)}" title="Hapus sub-kegiatan ini seluruhnya">`}</td></tr>`;
          }).join("") || '<tr><td colspan="4" class="kosong">Tidak ada sub-kegiatan.</td></tr>'}</tbody></table></div>`;
      } else {
        const baris = KON.filter((c) => cocok([c.noSp, c.paket, c.penyedia, (pk[c.kegiatan] || {}).kode, (pk[c.kegiatan] || {}).nama].join(" ")));
        w.innerHTML = `<div class="tabel-bungkus"><table><thead><tr><th><input type="checkbox" data-semua-k title="Centang semua yang tampil"></th><th>No. SP / Kontrak</th><th>Paket</th><th>Sub-kegiatan</th><th class="angka">Nilai (Rp)</th><th class="angka">Item</th><th class="angka">Barang Masuk dari kontrak</th></tr></thead><tbody>
          ${baris.map((c) => { const k = pk[c.kegiatan]; const kb = MSK.filter((r) => String(r.id).startsWith("kb_" + c.id + "_")).length;
            return `<tr><td class="tengah"><input type="checkbox" data-kon="${App.esc(c.id)}"></td><td>${App.esc(c.noSp || "-")}<div class="kecil">${App.esc(c.tglSp || "")}</div></td><td class="kecil">${App.esc(c.paket || "")}</td>
              <td class="kecil">${k ? "<b>" + App.esc(k.kode || "") + "</b> " + App.esc(k.nama || "") : '<span style="color:var(--bahaya)">belum ada sub-kegiatan</span>'}</td>
              <td class="angka">${App.rp(c.nilai || 0)}</td><td class="angka">${(c.rincian || []).length}</td><td class="angka">${kb || "-"}</td></tr>`; }).join("") || '<tr><td colspan="7" class="kosong">Tidak ada kontrak.</td></tr>'}</tbody></table></div>`;
        const sk = w.querySelector("[data-semua-k]");
        if (sk) sk.onchange = () => w.querySelectorAll("[data-kon]").forEach((x) => (x.checked = sk.checked));
      }
      el.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("utama", b.dataset.tab === st.tab));
      el.querySelector(".opsi-kb").hidden = st.tab !== "kontrak";
    }

    // barang yang tidak lagi dipakai: tanpa DPA, kontrak, maupun transaksi (semua tahun yang termuat)
    const yatim = (barang, masuk, keluar) => {
      const dipakai = new Set(masuk.concat(keluar).map((r) => r.barang));
      return barang.filter((b) => !Object.keys(b.dpa || {}).length && !Object.keys(b.kontrak || {}).length && !dipakai.has(b.id));
    };

    async function hapus(tombol) {
      const yat = el.querySelector(".c-yatim").checked, kbJuga = el.querySelector(".c-kb").checked;
      const kini = new Date().toISOString();
      let barang = BRG.map((b) => Object.assign({}, b, { dpa: Object.assign({}, b.dpa || {}), kontrak: Object.assign({}, b.kontrak || {}) }));
      const ubahBarang = new Set(), ringkas = [];
      let simpanKeg = [], hapusKeg = [], hapusKon = [], hapusMasuk = [];
      if (st.tab === "dpa") {
        const pilihDpa = [...el.querySelectorAll("[data-dpa]:checked")].map((x) => ({ id: x.dataset.id, ver: x.dataset.dpa }));
        const pilihSub = [...el.querySelectorAll("[data-sub]:checked")].map((x) => x.dataset.sub);
        if (!pilihDpa.length && !pilihSub.length) return App.toast("Belum ada yang dicentang.");
        const pk = petaKeg();
        const buangDpa = (kode, ver) => barang.forEach((b) => Object.entries(b.dpa).forEach(([kk, e]) => {
          const [t, s, p] = kk.split("|");
          if (t === String(T) && s === kode && ((p === "P" || (e && e.j === "DPPA")) === (ver === "perubahan"))) { delete b.dpa[kk]; ubahBarang.add(b.id); }
        }));
        const perKeg = {};
        pilihDpa.forEach((x) => (perKeg[x.id] = perKeg[x.id] || []).push(x.ver));
        Object.entries(perKeg).forEach(([id, vers]) => {
          if (pilihSub.includes(id)) return;
          const k = Object.assign({}, pk[id]);
          k.rincianDpa = Object.assign({}, k.rincianDpa || {});
          vers.forEach((v) => { delete k.rincianDpa[v]; if (v === "perubahan") delete k.rincianDpa.riwayatP; delete k[v === "murni" ? "paguMurni" : "paguPerubahan"]; buangDpa(k.kode, v); });   // perubahan: semua versinya
          simpanKeg.push(Object.assign(k, { _waktu: kini }));
          ringkas.push(`${k.kode} ${k.nama}: ${vers.map((v) => (v === "murni" ? "DPA Murni" : "DPA Perubahan")).join(" + ")}`);
        });
        pilihSub.forEach((id) => { const k = pk[id]; buangDpa(k.kode, "murni"); buangDpa(k.kode, "perubahan"); hapusKeg.push(id); ringkas.push(`${k.kode} ${k.nama}: SELURUH sub-kegiatan`); });
      } else {
        hapusKon = [...el.querySelectorAll("[data-kon]:checked")].map((x) => x.dataset.kon);
        if (!hapusKon.length) return App.toast("Belum ada kontrak yang dicentang.");
        const s = new Set(hapusKon);
        barang.forEach((b) => Object.keys(b.kontrak).forEach((kk) => { const [t, id] = kk.split("|"); if (t === String(T) && s.has(id)) { delete b.kontrak[kk]; ubahBarang.add(b.id); } }));
        if (kbJuga) hapusMasuk = MSK.filter((r) => hapusKon.some((id) => String(r.id).startsWith("kb_" + id + "_"))).map((r) => r.id);
        KON.filter((c) => s.has(c.id)).forEach((c) => ringkas.push(`${c.noSp || c.paket || c.id} (Rp ${App.rp(c.nilai || 0)})`));
      }
      const hm = new Set(hapusMasuk);
      const sisaMasuk = MSK.filter((r) => !hm.has(r.id));
      const hapusBarang = yat ? yatim(barang.filter((b) => ubahBarang.has(b.id)), sisaMasuk, KLR).map((b) => b.id) : [];
      const hb = new Set(hapusBarang);
      const simpanBarang = barang.filter((b) => ubahBarang.has(b.id) && !hb.has(b.id)).map((b) => Object.assign(b, { _waktu: kini }));
      const pesan = `Hapus data berikut (TA ${T})?\n\n${ringkas.slice(0, 20).join("\n")}${ringkas.length > 20 ? "\n… (" + ringkas.length + " total)" : ""}\n\n` +
        `• Master Barang: ${simpanBarang.length} barang diperbarui (volume/harga ${st.tab === "dpa" ? "DPA" : "kontrak"} dibuang)${hapusBarang.length ? `, ${hapusBarang.length} barang tak terpakai DIHAPUS` : ""}\n` +
        (hapusMasuk.length ? `• Barang Masuk dari kontrak: ${hapusMasuk.length} baris DIHAPUS\n` : "") +
        "\nTidak bisa dibatalkan (kecuali dari cadangan di menu Data & Cadangan).";
      if (!confirm(pesan)) return;
      tombol.disabled = true;
      try {
        if (simpanKeg.length) await App.db.simpanBanyak("kegiatan", simpanKeg);
        if (hapusKeg.length) await App.db.hapusBanyak("kegiatan", hapusKeg);
        if (hapusKon.length) await App.db.hapusBanyak("kontrak", hapusKon);
        if (hapusMasuk.length) await App.db.hapusBanyak("masuk", hapusMasuk);
        if (simpanBarang.length) await App.db.simpanBanyak("barang", simpanBarang);
        if (hapusBarang.length) await App.db.hapusBanyak("barang", hapusBarang);
        ["kegiatan", "kontrak", "masuk", "barang"].forEach((k) => App.db.lupakan(k));
        await muat();
        App.toast(`✅ Terhapus: ${ringkas.length} data${hapusBarang.length ? ", " + hapusBarang.length + " barang" : ""}${hapusMasuk.length ? ", " + hapusMasuk.length + " barang masuk" : ""}.`, 7000);
        gambar();
      } catch (x) {
        App.toast("Gagal menghapus: " + x.message, 8000);
      }
      tombol.disabled = false;
    }

    el.innerHTML = `
      <h1>🗑 Hapus Data Upload</h1>
      <p class="ket">Khusus Admin. Centang DPA / DPA Perubahan per sub-kegiatan atau Kontrak / SP yang salah unggah, lalu klik Hapus. Setelah dihapus, file yang benar bisa diunggah ulang di <a href="#/impor">Pusat Upload</a>. Sebaiknya unduh cadangan dulu di menu Data &amp; Cadangan. LRA / SPJ Fungsional dihapus per bulan di <a href="#/realisasi-anggaran">Anggaran → Realisasi LRA &amp; Fungsional</a>.</p>
      <div class="kartu">
        <div class="baris-alat">
          <button class="tombol" type="button" data-tab="dpa">DPA per sub-kegiatan</button>
          <button class="tombol" type="button" data-tab="kontrak">Kontrak / SP</button>
          <input class="c-cari" placeholder="🔍 Cari kode / nama / no. SP…" style="flex:1;min-width:220px">
        </div>
        <div class="baris-alat">
          <label class="centang-ringan"><input type="checkbox" class="c-yatim" checked> Hapus juga barang di Master Barang yang tidak lagi punya DPA, kontrak, maupun transaksi</label>
          <label class="centang-ringan opsi-kb"><input type="checkbox" class="c-kb" checked> Hapus juga Barang Masuk yang diambil dari kontrak tersebut</label>
        </div>
        <div class="wadah-hapus"></div>
        <div class="baris-alat" style="margin-top:10px"><button class="tombol bahaya" type="button" data-hapus>🗑 Hapus yang dicentang</button></div>
      </div>`;
    el.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab; gambar(); }));
    el.querySelector(".c-cari").oninput = (e) => { st.cari = e.target.value; gambar(); };
    el.querySelector("[data-hapus]").onclick = (e) => hapus(e.target);
    gambar();
  },
});
