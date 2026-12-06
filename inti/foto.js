/* ==================================================================
   FOTO BARANG (KIB & KIR)
   - Maksimal 3 foto per barang. Foto dari HP/kamera otomatis dikecilkan DI BROWSER sebelum dikirim:
     sisi terpanjang 1600 px, JPEG mutu 0,8 (±250 KB) + versi kecil 400 px (±20 KB) untuk galeri.
   - Disimpan di database yang sama (Firestore), tiga koleksi:
       foto_info  : data ringan (barang, ukuran, pengunggah) → untuk hitungan & meteran ruang
       foto_kecil : gambar kecil untuk galeri
       foto       : gambar ukuran standar (dibuka saat diklik / diunduh)
     Gambar diambil per id (tidak pernah memuat semua foto sekaligus), jadi aplikasi tetap ringan.
   - Tambah & hapus foto: peran yang boleh mengubah KIB/KIR (Admin, Operator Aset/Barang). Lainnya hanya melihat.
   - Foto TIDAK ikut file cadangan .json (terlalu besar). Salinan foto bisa diunduh dari galeri.
   - Hapus: per foto, semua foto satu barang, foto barang yang sudah tidak ada di KIB, foto barang Rusak Berat,
     dan SEMUA foto (Admin, menu Data & Cadangan, dengan mengetik HAPUS).
   ================================================================== */
(function () {
  const KOL = { info: "foto_info", besar: "foto", kecil: "foto_kecil" };
  const MAKS = 3;
  const SISI = 1600, MUTU = 0.8, SISI_KECIL = 400, MUTU_KECIL = 0.7;
  const BATAS = 900000;                       // panjang teks gambar maks. (satu dokumen Firestore maks. 1 MB)
  const KUOTA = 1024 * 1024 * 1024;           // ruang gratis Firestore: 1 GB (dipakai bersama data lain)
  const FAKTOR = 1.37;                        // gambar disimpan sebagai teks (base64) ±33% lebih besar + catatan kecil

  App.foto = { koleksi: [KOL.info, KOL.besar, KOL.kecil], MAKS };

  const mb = (b) => (!b ? "0 KB" : b >= 1024 * 1024 ? (b / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
  App.foto.teksUkuran = mb;
  const izin = (e) => /permission|insufficient/i.test((e && e.message) || "");

  // ---------- pengecilan otomatis ----------
  async function bacaGambar(file) {
    // createImageBitmap + imageOrientation: foto HP yang miring/terbalik ikut diputar sesuai data EXIF
    try { if (window.createImageBitmap) return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { /* lanjut cara kedua */ }
    return new Promise((ok, gagal) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => gagal(new Error("“" + file.name + "” bukan gambar yang bisa dibaca. Gunakan foto JPG/PNG."));
      img.src = url;
    });
  }
  function keJpeg(g, sisi, mutu) {
    const w = g.naturalWidth || g.width, h = g.naturalHeight || g.height;
    const s = Math.min(1, sisi / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);   // latar putih untuk PNG transparan
    x.imageSmoothingQuality = "high";
    x.drawImage(g, 0, 0, c.width, c.height);
    return { data: c.toDataURL("image/jpeg", mutu), lebar: c.width, tinggi: c.height };
  }
  const byteDari = (d) => Math.round((d.length - d.indexOf(",") - 1) * 3 / 4);
  App.foto.kecilkan = async (file) => {
    const g = await bacaGambar(file);
    let besar = keJpeg(g, SISI, MUTU);
    for (const [s, m] of [[SISI, 0.7], [SISI, 0.6], [1280, 0.7], [1024, 0.7]]) { if (besar.data.length <= BATAS) break; besar = keJpeg(g, s, m); }
    if (besar.data.length > BATAS) throw new Error("Foto “" + file.name + "” terlalu besar walaupun sudah dikecilkan.");
    const kecil = keJpeg(g, SISI_KECIL, MUTU_KECIL);
    if (g.close) g.close();
    return { besar, kecil, asli: file.size || 0, ukuran: byteDari(besar.data), ukuranKecil: byteDari(kecil.data) };
  };

  // ---------- data ----------
  App.foto.semuaInfo = async () => { try { return await App.db.semua(KOL.info); } catch (e) { console.warn("foto_info:", e); return []; } };
  const urutkan = (a, b) => (Number(a.urut) || 0) - (Number(b.urut) || 0) || String(a._dibuatWaktu || "").localeCompare(String(b._dibuatWaktu || ""));
  App.foto.peta = async () => { const p = {}; (await App.foto.semuaInfo()).forEach((r) => (p[r.barangId] = (p[r.barangId] || 0) + 1)); return p; };
  App.foto.dariBarang = async (barangId) => (await App.foto.semuaInfo()).filter((r) => r.barangId === barangId).sort(urutkan);
  App.foto.gambar = async (id, kecil) => { const d = await App.db.ambil(kecil ? KOL.kecil : KOL.besar, id); return d ? d.data : ""; };
  App.foto.simpan = async (koleksiBarang, barang, h, urut) => {
    const id = "f_" + App.uid();
    await App.db.simpanSenyap(KOL.besar, { id, data: h.besar.data });
    await App.db.simpanSenyap(KOL.kecil, { id, data: h.kecil.data });
    return App.db.simpan(KOL.info, {
      id, barangId: barang.id, koleksi: koleksiBarang, urut,
      nama: "Foto " + (barang.nama || "barang"), kode: barang.kode || "", register: barang.register || "",
      ukuran: h.ukuran, ukuranKecil: h.ukuranKecil, lebar: h.besar.lebar, tinggi: h.besar.tinggi, asli: h.asli,
    });
  };
  // hapus foto (gambar + data ringan); ids = daftar id foto
  // (catatan aktivitas otomatis lewat hapusBanyak foto_info: "Hapus banyak · Foto <nama barang> reg. …")
  App.foto.hapus = async (ids) => {
    if (!ids || !ids.length) return;
    await App.db.hapusSenyap(KOL.besar, ids);
    await App.db.hapusSenyap(KOL.kecil, ids);
    await App.db.hapusBanyak(KOL.info, ids);
  };
  App.foto.hapusBarang = async (barangId) => App.foto.hapus((await App.foto.dariBarang(barangId)).map((r) => r.id));
  // barang berganti penanda (impor KIB: ganti kode/register, gabung input manual) → fotonya ikut pindah
  App.foto.pindahBarang = async (peta) => {
    const ubah = (await App.foto.semuaInfo()).filter((r) => peta[r.barangId]).map((r) => Object.assign({}, r, { barangId: peta[r.barangId] }));
    if (ubah.length) await App.db.simpanBanyak(KOL.info, ubah, { aksi: "Impor KIB", ket: "foto ikut barang yang berganti penanda" });
    return ubah.length;
  };
  App.foto.perkiraanRuang = (info) => info.reduce((s, r) => s + ((Number(r.ukuran) || 0) + (Number(r.ukuranKecil) || 0)) * FAKTOR + 1024, 0);

  // ---------- galeri foto satu barang ----------
  /* App.foto.buka(koleksiBarang, barang, { boleh, setelah })
     boleh   : boleh menambah/menghapus (bawaan: menurut hak tulis menu saat ini)
     setelah : dipanggil saat galeri ditutup bila ada perubahan (mis. memperbarui hitungan 📷 di tabel) */
  App.foto.buka = async (koleksiBarang, barang, opsi) => {
    opsi = opsi || {};
    const boleh = opsi.boleh != null ? opsi.boleh : App.bolehTulis(App.modulSekarang);
    let berubah = false;
    const dlg = document.createElement("dialog");
    dlg.className = "dialog-foto";
    const ident = [barang.kode, barang.register && "Reg. " + barang.register, barang.merk, barang.tahun].filter(Boolean).join(" · ");
    dlg.innerHTML = `<form method="dialog"><div class="dialog-kepala">📷 Foto: ${App.esc(barang.nama || "barang")}</div>
      <div class="dialog-isi">
        <div class="kecil">${App.esc(ident)}</div>
        ${App.mode !== "firebase" && boleh ? '<div class="pita">Mode coba (data di browser ini): ruang penyimpanan browser hanya ±5 MB, cukup untuk beberapa foto saja. Foto sungguhan disimpan saat aplikasi dibuka online.</div>' : ""}
        <div class="galeri-foto"><div class="kecil">Memuat foto…</div></div>
        <div class="alat-foto"></div>
        <div class="status-foto kecil"></div>
      </div>
      <div class="dialog-kaki"><button class="tombol" value="tutup">Tutup</button></div></form>`;
    document.body.appendChild(dlg);
    const galeri = dlg.querySelector(".galeri-foto"), alat = dlg.querySelector(".alat-foto"), status = dlg.querySelector(".status-foto");
    let daftar = [];

    async function gambar() {
      daftar = await App.foto.dariBarang(barang.id);
      if (!daftar.length) galeri.innerHTML = '<div class="kosong-foto">Belum ada foto.' + (boleh ? " Tambahkan dengan tombol di bawah (maksimal " + MAKS + " foto)." : "") + "</div>";
      else {
        galeri.innerHTML = daftar.map((f, i) => `<figure data-id="${App.esc(f.id)}">
            <button type="button" class="bingkai" data-lihat="${App.esc(f.id)}" title="Lihat ukuran besar"><span class="kecil">memuat…</span></button>
            <figcaption><span class="kecil">Foto ${i + 1} · ${mb(f.ukuran || 0)}${f.lebar ? " · " + f.lebar + "×" + f.tinggi : ""}</span>
              <span class="aksi-foto"><button type="button" class="tombol kecil-btn" data-unduh="${App.esc(f.id)}" title="Unduh foto">⤓</button>${boleh ? `<button type="button" class="tombol kecil-btn bahaya" data-hapus="${App.esc(f.id)}" title="Hapus foto ini">🗑</button>` : ""}</span></figcaption>
          </figure>`).join("");
        // gambar kecil dimuat satu per satu
        for (const f of daftar) {
          const b = galeri.querySelector(`[data-lihat="${CSS.escape(f.id)}"]`);
          try { const src = await App.foto.gambar(f.id, true); if (b) b.innerHTML = src ? `<img src="${src}" alt="Foto ${App.esc(barang.nama || "")}">` : '<span class="kecil">(gambar tidak ditemukan)</span>'; }
          catch (e) { if (b) b.innerHTML = '<span class="kecil">gagal memuat</span>'; }
        }
      }
      const sisa = MAKS - daftar.length;
      alat.innerHTML = boleh
        ? (sisa > 0
          ? `<div class="baris-alat" style="margin:10px 0 0">
              <label class="tombol utama">📁 Pilih foto<input type="file" accept="image/*" multiple hidden data-pilih></label>
              <label class="tombol">📷 Kamera<input type="file" accept="image/*" capture="environment" hidden data-pilih></label>
              <span class="kecil">Sisa ${sisa} foto. Foto otomatis dikecilkan (±250 KB), tetap jelas untuk dicetak.</span></div>`
          : `<p class="kecil" style="margin:10px 0 0">Sudah ${MAKS} foto (maksimal). Hapus salah satu untuk mengganti.</p>`) +
          (daftar.length > 1 ? `<button type="button" class="tombol bahaya kecil-btn" data-hapus-semua style="margin-top:8px">🗑 Hapus semua foto barang ini</button>` : "")
        : "";
      alat.querySelectorAll("[data-pilih]").forEach((inp) => (inp.onchange = () => unggah([...inp.files]).finally(() => (inp.value = ""))));
    }

    async function unggah(files) {
      files = files.filter(Boolean);
      if (!files.length) return;
      const sisa = MAKS - daftar.length;
      if (files.length > sisa) App.toast(`Hanya ${sisa} foto lagi yang bisa ditambahkan (maksimal ${MAKS}). ${files.length - sisa} foto dilewati.`, 6000);
      files = files.slice(0, sisa);
      const hasil = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        status.textContent = `Mengecilkan & mengirim foto ${i + 1} dari ${files.length} (${mb(f.size || 0)})…`;
        try {
          const h = await App.foto.kecilkan(f);
          await App.foto.simpan(koleksiBarang, barang, h, daftar.length + i + 1);
          hasil.push(`✅ ${f.name || "foto"}: ${mb(h.asli)} → ${mb(h.ukuran)}`);
          berubah = true;
        } catch (e) {
          hasil.push("⚠ " + (f.name || "foto") + ": " + (izin(e) ? "akun Anda tidak punya izin menambah foto." : e.message));
        }
      }
      status.innerHTML = hasil.map(App.esc).join("<br>");
      await gambar();
    }

    galeri.onclick = async (e) => {
      const t = e.target.closest("button");
      if (!t) return;
      if (t.dataset.lihat) {
        const src = await App.foto.gambar(t.dataset.lihat).catch(() => "");
        if (!src) return App.toast("Foto tidak ditemukan.");
        const d2 = document.createElement("dialog");
        d2.className = "dialog-foto-besar";
        d2.innerHTML = `<form method="dialog"><div class="dialog-isi" style="text-align:center"><img src="${src}" alt="Foto" style="max-width:100%;max-height:78vh"></div>
          <div class="dialog-kaki"><button class="tombol" value="tutup">Tutup</button></div></form>`;
        document.body.appendChild(d2);
        d2.addEventListener("close", () => d2.remove());
        d2.showModal();
      }
      if (t.dataset.unduh) {
        const src = await App.foto.gambar(t.dataset.unduh).catch(() => "");
        if (!src) return App.toast("Foto tidak ditemukan.");
        const n = daftar.findIndex((x) => x.id === t.dataset.unduh) + 1;
        const a = document.createElement("a");
        a.href = src;
        a.download = ("Foto " + [barang.nama, barang.register && "reg " + barang.register, n].filter(Boolean).join(" ")).replace(/[\\/:*?"<>|]/g, " ") + ".jpg";
        document.body.appendChild(a); a.click(); a.remove();
      }
      if (t.dataset.hapus) {
        if (!confirm("Hapus foto ini? Foto yang dihapus tidak bisa dikembalikan.")) return;
        try { await App.foto.hapus([t.dataset.hapus], barang.nama || ""); berubah = true; status.textContent = "Foto dihapus."; await gambar(); }
        catch (x) { App.toast(izin(x) ? "Akun Anda tidak punya izin menghapus foto." : "Gagal menghapus: " + x.message, 6000); }
      }
    };
    alat.onclick = async (e) => {
      if (!e.target.closest("[data-hapus-semua]")) return;
      if (!confirm(`Hapus SEMUA (${daftar.length}) foto barang ini? Foto yang dihapus tidak bisa dikembalikan.`)) return;
      try { await App.foto.hapus(daftar.map((x) => x.id), barang.nama || ""); berubah = true; status.textContent = "Semua foto barang ini dihapus."; await gambar(); }
      catch (x) { App.toast(izin(x) ? "Akun Anda tidak punya izin menghapus foto." : "Gagal menghapus: " + x.message, 6000); }
    };
    dlg.addEventListener("close", () => { dlg.remove(); if (berubah && opsi.setelah) opsi.setelah(); });
    dlg.showModal();
    await gambar();
  };

  // ---------- meteran ruang & hapus massal (menu Data & Cadangan) ----------
  App.foto.panel = async (wadah) => {
    const KIB = ["kib_a", "kib_b", "kib_c", "kib_d", "kib_e", "kib_f"];
    async function gambar() {
      const info = await App.foto.semuaInfo();
      const barang = {};
      for (const k of KIB) { try { (await App.db.semua(k)).forEach((r) => (barang[r.id] = r)); } catch (e) { /* menu tidak aktif */ } }
      const terpakai = App.foto.perkiraanRuang(info);
      const persen = Math.min(100, (terpakai / KUOTA) * 100);
      const yatim = info.filter((r) => !barang[r.barangId]);
      const rusak = info.filter((r) => barang[r.barangId] && /rusak berat/i.test(barang[r.barangId].kondisi || ""));
      const nBarang = new Set(info.map((r) => r.barangId)).size;
      const bolehHapus = App.adalahAdmin();
      wadah.innerHTML = `<h2>📷 Foto barang</h2>
        <p><b>${App.rp(info.length)}</b> foto dari <b>${App.rp(nBarang)}</b> barang · perkiraan ruang terpakai <b>${mb(terpakai)}</b> dari 1 GB (${persen.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%)</p>
        <div class="meter-ruang"><div style="width:${persen.toFixed(2)}%" class="${persen > 80 ? "penuh" : ""}"></div></div>
        <p class="kecil">Ruang 1 GB dipakai bersama data lain (KIB, DPA, persediaan, dll. — biasanya di bawah 50 MB). Angka ini perkiraan dari ukuran foto.
          Foto <b>tidak ikut</b> file cadangan .json; untuk menyimpan salinan foto, unduh dari galeri foto barang.</p>
        ${bolehHapus ? `<div class="baris-alat" style="margin-top:10px">
          <button type="button" class="tombol" data-hapus-yatim ${yatim.length ? "" : "disabled"}>🗑 Foto barang yang sudah tidak ada di KIB (${App.rp(yatim.length)})</button>
          <button type="button" class="tombol" data-hapus-rusak ${rusak.length ? "" : "disabled"}>🗑 Foto barang Rusak Berat (${App.rp(rusak.length)})</button>
          <button type="button" class="tombol bahaya" data-hapus-semua ${info.length ? "" : "disabled"}>🗑 Hapus SEMUA foto (${App.rp(info.length)})</button>
        </div>` : ""}`;
      if (!bolehHapus) return;
      const jalankan = async (list, judul, kata) => {
        if (!list.length) return;
        if (kata) {
          const jawab = prompt(`${judul}\n\n${list.length} foto akan dihapus permanen dan tidak bisa dikembalikan.\nKetik ${kata} untuk melanjutkan:`);
          if ((jawab || "").trim().toUpperCase() !== kata) return App.toast("Dibatalkan.");
        } else if (!confirm(`${judul}\n\n${list.length} foto akan dihapus permanen. Lanjutkan?`)) return;
        try { await App.foto.hapus(list.map((r) => r.id), judul); App.toast(`✅ ${list.length} foto dihapus.`, 5000); await gambar(); }
        catch (e) { App.toast(izin(e) ? "Akun Anda tidak punya izin menghapus foto." : "Gagal menghapus: " + e.message, 6000); }
      };
      wadah.querySelector("[data-hapus-yatim]").onclick = () => jalankan(yatim, "Hapus foto barang yang sudah tidak ada di KIB");
      wadah.querySelector("[data-hapus-rusak]").onclick = () => jalankan(rusak, "Hapus foto barang Rusak Berat");
      wadah.querySelector("[data-hapus-semua]").onclick = () => jalankan(info, "Hapus SEMUA foto barang", "HAPUS");
    }
    await gambar();
  };
})();
