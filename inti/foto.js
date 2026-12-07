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
   - Foto TIDAK ikut file cadangan .json (terlalu besar). Cadangannya: menu Data & Cadangan → ⤓ Unduh semua foto (.zip)
     (folder per KIB & per barang + Daftar Foto.csv + foto_info.json); Admin bisa ⤒ Pulihkan foto dari .zip
     (foto yang masih ada dilewati, maksimal 3 per barang tetap berlaku).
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
          Foto <b>tidak ikut</b> file cadangan .json — cadangkan lewat <b>⤓ Unduh semua foto (.zip)</b> di bawah.</p>
        <div class="kartu" style="margin:10px 0;background:#f8fafc">
          <b>💾 Cadangan foto</b>
          <p class="kecil" style="margin:4px 0 8px">Semua foto dalam satu file .zip, dikelompokkan per KIB dan per barang (nama folder: kode barang, register, nama barang),
            plus <b>Daftar Foto.csv</b> (bisa dibuka di Excel) dan <b>foto_info.json</b> (untuk dipulihkan kembali ke aplikasi).
            Perkiraan ukuran file: <b>${mb(info.reduce((s, r) => s + (Number(r.ukuran) || 0), 0))}</b>. Proses bisa beberapa menit — biarkan halaman tetap terbuka.</p>
          <div class="baris-alat" style="margin:0">
            <select class="zip-kib"><option value="">Semua KIB (${App.rp(info.length)} foto)</option>
              ${KIB.map((k) => { const n = info.filter((r) => r.koleksi === k).length; return n ? `<option value="${k}">${k.replace("kib_", "KIB ").toUpperCase()} (${App.rp(n)} foto)</option>` : ""; }).join("")}</select>
            <button type="button" class="tombol utama" data-zip ${info.length ? "" : "disabled"}>⤓ Unduh semua foto (.zip)</button>
            ${bolehHapus ? '<label class="tombol" title="Khusus Admin: kembalikan foto dari file .zip hasil unduhan di atas (foto yang masih ada dilewati)">⤒ Pulihkan foto dari .zip<input type="file" accept=".zip,application/zip" hidden data-zip-pulih></label>' : ""}
            <button type="button" class="tombol" data-zip-batal hidden>✕ Batal</button>
          </div>
          <div class="kecil status-zip" style="margin-top:6px"></div>
        </div>
        ${bolehHapus ? `<div class="baris-alat" style="margin-top:10px">
          <button type="button" class="tombol" data-hapus-yatim ${yatim.length ? "" : "disabled"}>🗑 Foto barang yang sudah tidak ada di KIB (${App.rp(yatim.length)})</button>
          <button type="button" class="tombol" data-hapus-rusak ${rusak.length ? "" : "disabled"}>🗑 Foto barang Rusak Berat (${App.rp(rusak.length)})</button>
          <button type="button" class="tombol bahaya" data-hapus-semua ${info.length ? "" : "disabled"}>🗑 Hapus SEMUA foto (${App.rp(info.length)})</button>
        </div>` : ""}`;
      pasangZip(info, barang);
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

    // ---------- cadangan foto: unduh semua (.zip) & pulihkan dari .zip ----------
    const JSZIP = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
    const bersih = (s) => String(s || "").replace(/[\\/:*?"<>|\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    const tglLokal = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
    const sel = (v) => { const s = String(v == null ? "" : v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    function pasangZip(info, barang) {
      const status = wadah.querySelector(".status-zip"), batal = wadah.querySelector("[data-zip-batal]");
      let berhenti = false;
      batal.onclick = () => { berhenti = true; status.textContent = "Menghentikan…"; };
      const sibuk = (ya) => { batal.hidden = !ya; wadah.querySelectorAll("[data-zip], [data-zip-pulih], [data-hapus-yatim], [data-hapus-rusak], [data-hapus-semua]").forEach((b) => (b.disabled = ya)); };

      wadah.querySelector("[data-zip]").onclick = async () => {
        const kib = wadah.querySelector(".zip-kib").value;
        const list = info.filter((r) => !kib || r.koleksi === kib).sort((a, b) => String(a.koleksi).localeCompare(String(b.koleksi)) || String(a.kode || "").localeCompare(String(b.kode || ""), "id", { numeric: true }) || String(a.register || "").localeCompare(String(b.register || ""), "id", { numeric: true }) || urutkan(a, b));
        if (!list.length) return;
        berhenti = false; sibuk(true);
        try {
          await App.muatSkrip(JSZIP);
          const ruang = {}; try { (await App.db.semua("ruangan")).forEach((r) => (ruang[r.id] = (r.kode ? r.kode + " " : "") + r.nama)); } catch (e) { /* tanpa ruangan */ }
          const zip = new JSZip();
          const csv = [["No", "KIB", "Kode barang", "Register", "Nama barang", "Merk / type", "Tahun", "Ruangan", "Kondisi", "Foto ke", "File di zip", "Ukuran (KB)", "Diunggah oleh", "Tanggal unggah"].join(";")];
          const infoZip = [];
          const keFoto = {}; let gagal = 0;
          for (let i = 0; i < list.length; i++) {
            if (berhenti) throw new Error("Dibatalkan.");
            const f = list[i], b = barang[f.barangId] || {};
            status.textContent = `Mengambil foto ${i + 1} dari ${list.length}…`;
            let src = "";
            try { src = await App.foto.gambar(f.id); } catch (e) { src = ""; }
            if (!src) { gagal++; continue; }
            const kunci = f.barangId; keFoto[kunci] = (keFoto[kunci] || 0) + 1;
            const folderKib = String(f.koleksi || "lain").replace("kib_", "KIB ").toUpperCase();
            const folderB = bersih([b.kode || f.kode, (b.register || f.register) && "reg " + (b.register || f.register), b.nama || String(f.nama || "").replace(/^Foto /, "")].filter(Boolean).join(" - ")) || f.barangId;
            const path = folderKib + "/" + folderB + "/Foto " + keFoto[kunci] + ".jpg";
            zip.file(path, src.slice(src.indexOf(",") + 1), { base64: true, binary: true });
            infoZip.push(Object.assign({}, f, { _file: path }));
            csv.push([infoZip.length, folderKib, b.kode || f.kode || "", b.register || f.register || "", b.nama || "", b.merk || "", b.tahun || "", ruang[b.ruangan] || "", b.kondisi || "", keFoto[kunci], path,
              Math.round((Number(f.ukuran) || 0) / 1024), f._dibuatOleh || "", String(f._dibuatWaktu || "").slice(0, 10)].map(sel).join(";"));
          }
          zip.file("Daftar Foto.csv", "﻿" + csv.join("\r\n"));
          zip.file("foto_info.json", JSON.stringify({ aplikasi: App.K.namaAplikasi, dibuat: new Date().toISOString(), foto: infoZip }, null, 1));
          zip.file("BACA SAYA.txt", "Cadangan foto barang " + App.K.namaAplikasi + " — " + new Date().toLocaleString("id-ID") + "\r\n\r\n" +
            "- Folder per KIB, lalu per barang (kode barang - register - nama barang). Isi folder: Foto 1.jpg, Foto 2.jpg, ...\r\n" +
            "- Daftar Foto.csv: daftar semua foto (buka dengan Excel).\r\n" +
            "- foto_info.json: JANGAN dihapus — dipakai untuk memulihkan foto ke aplikasi (menu Data & Cadangan → ⤒ Pulihkan foto dari .zip).\r\n");
          status.textContent = "Menyusun file .zip…";
          const blob = await zip.generateAsync({ type: "blob", compression: "STORE" }, (m) => { status.textContent = "Menyusun file .zip… " + Math.round(m.percent) + "%"; });
          App.unduh(`Foto Barang ${App.K.namaAplikasi}${kib ? " " + kib.replace("kib_", "KIB ").toUpperCase() : ""} ${tglLokal()}.zip`, blob);
          status.innerHTML = `✅ ${App.rp(infoZip.length)} foto diunduh (${mb(blob.size)})${gagal ? ` · ⚠ ${gagal} foto tidak ditemukan di server` : ""}. File masuk ke folder Unduhan (Ctrl+J).`;
        } catch (e) { status.textContent = "⚠ " + (e.message || e); }
        sibuk(false);
      };

      const inpPulih = wadah.querySelector("[data-zip-pulih]");
      if (inpPulih) inpPulih.onchange = async () => {
        const file = inpPulih.files[0]; inpPulih.value = "";
        if (!file) return;
        berhenti = false; sibuk(true);
        try {
          await App.muatSkrip(JSZIP);
          status.textContent = "Membaca " + file.name + "…";
          const zip = await JSZip.loadAsync(file);
          const fj = zip.file("foto_info.json");
          if (!fj) throw new Error("File ini bukan cadangan foto dari aplikasi (foto_info.json tidak ada).");
          const daftar = (JSON.parse(await fj.async("string")).foto || []).filter((f) => f && f.id && f._file);
          const ada = new Set(info.map((r) => r.id));
          const perBarang = {}; info.forEach((r) => (perBarang[r.barangId] = (perBarang[r.barangId] || 0) + 1));
          const calon = daftar.filter((f) => !ada.has(f.id));
          const penuh = calon.filter((f) => (perBarang[f.barangId] || 0) >= MAKS);
          const yatim = calon.filter((f) => !barang[f.barangId]);
          if (!calon.length) { status.textContent = "✅ Semua foto di file ini sudah ada di aplikasi — tidak ada yang perlu dipulihkan."; sibuk(false); return; }
          if (!confirm(`Pulihkan foto dari ${file.name}?\n\n• ${daftar.length} foto di file, ${daftar.length - calon.length} sudah ada (dilewati).\n• ${calon.length} foto akan dikembalikan` +
            (penuh.length ? `\n• ${penuh.length} foto dilewati karena barangnya sudah punya ${MAKS} foto` : "") +
            (yatim.length ? `\n• ${yatim.length} foto barangnya tidak ada lagi di KIB (tetap dikembalikan; bisa dihapus lewat "Foto barang yang sudah tidak ada di KIB")` : "") + "\n\nLanjutkan?")) { sibuk(false); return; }
          let n = 0, lewat = 0;
          for (let i = 0; i < calon.length; i++) {
            if (berhenti) throw new Error("Dihentikan — " + n + " foto sudah dipulihkan.");
            const f = calon[i];
            if ((perBarang[f.barangId] || 0) >= MAKS) { lewat++; continue; }
            status.textContent = `Memulihkan foto ${i + 1} dari ${calon.length}…`;
            const zf = zip.file(f._file);
            if (!zf) { lewat++; continue; }
            const b64 = await zf.async("base64");
            const besar = "data:image/jpeg;base64," + b64;
            if (besar.length > BATAS) { lewat++; continue; }
            const kecil = (await App.foto.kecilkan(new Blob([await zf.async("uint8array")], { type: "image/jpeg" }))).kecil.data;
            await App.db.simpanSenyap(KOL.besar, { id: f.id, data: besar });
            await App.db.simpanSenyap(KOL.kecil, { id: f.id, data: kecil });
            const d = Object.assign({}, f); delete d._file;
            await App.db.simpanSenyap(KOL.info, d);
            perBarang[f.barangId] = (perBarang[f.barangId] || 0) + 1;
            n++;
          }
          App.db.lupakan(KOL.info);
          if (n) App.catatAktivitas("Pulihkan foto", KOL.info, { jumlah: n, ket: n + " foto dari " + file.name });
          App.toast(`✅ ${n} foto dipulihkan${lewat ? ", " + lewat + " dilewati" : ""}.`, 7000);
          await gambar();
          wadah.querySelector(".status-zip").textContent = `✅ ${n} foto dipulihkan dari ${file.name}${lewat ? " · " + lewat + " dilewati" : ""}.`;
          return;
        } catch (e) { status.textContent = "⚠ " + (izin(e) ? "Akun Anda tidak punya izin menyimpan foto." : e.message || e); }
        sibuk(false);
      };
    }
    await gambar();
  };
})();
