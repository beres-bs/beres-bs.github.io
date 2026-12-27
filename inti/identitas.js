/* =====================================================================
   IDENTITAS DINAS — nama dinas, singkatan (untuk nomor surat), dan kop surat, dengan TANGGAL BERLAKU.
   Data: koleksi "pengaturan", id "identitas_<tanggal berlaku>" { jenis: "identitas", berlaku, opd, singkat, pemda, opdBaris[], alamat, logo, gambar, dasar }.
   Yang belum pernah diganti = isi config.js (kop), disebut "bawaan".
   - App.identitas.pada(tgl)  : identitas yang berlaku pada tanggal itu
   - App.identitas.pakai(tgl) : memasang identitas itu ke App.K.kop (dibaca semua cetakan); kosong = tanggal acuan TA
   - App.identitas.sementara(tgl, segar) : dipasang hanya selama satu surat disusun, lalu kembali ke tanggal acuan
   - App.identitas.panel(wadah) : kartu di Pusat Upload (Admin): unggah kop (Word / gambar / PDF), ubah nama, tanggal berlaku
   ===================================================================== */
(function () {
  const K = App.K, kop = (K.kop = K.kop || {}), KOL = "pengaturan";
  const e = (s) => App.esc(s);
  const JSZIP = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js", PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
  const BATAS = 700000;   // satu data Firestore maksimal ±1 MB

  // "(BAPPEDA - LITBANG)" → "Bappeda-Litbang"
  const singkatDari = (s) => String(s || "").replace(/[()]/g, "").replace(/\s*-\s*/g, "-").replace(/\s+/g, " ").trim().toLowerCase().replace(/(^|[-\s])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const KECIL = /^(dan|di|pada|serta|untuk|bidang)$/i;
  const namaDari = (baris) => baris.filter((b) => !/^\(.*\)$/.test(b.trim())).join(" ").replace(/\s+/g, " ").trim().toLowerCase().split(" ").map((w, i) => (i && KECIL.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
  const BAWAAN = { id: "", bawaan: true, berlaku: "", opd: kop.opd || "", pemda: kop.pemda || "", opdBaris: (kop.opdBaris || []).slice(), alamat: kop.alamat || "", logo: kop.logo || "inti/logo-bs.png", gambar: "",
    singkat: singkatDari((kop.opdBaris || []).slice(-1)[0]) || "Bappeda-Litbang", instansi: K.instansi || "", alamatKantor: kop.alamatKantor };
  let daftar = [];

  const tglPanjang = (iso) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "");
  const lengkap = (r) => (r.bawaan ? r : Object.assign({}, r, { logo: r.logo || BAWAAN.logo, pemda: r.pemda || BAWAAN.pemda, alamat: r.alamat || BAWAAN.alamat, instansi: r.singkat + " Kab. " + (kop.kabupaten || ""),
    // alamat di badan surat = alamat kop tanpa telepon: "Jln. … Telp. …" → "Jalan … Manna Kabupaten …"
    alamatKantor: (String(r.alamat || BAWAAN.alamat).split(/\s*\b(?:Telp|Telepon|Fax|Faks|Kode\s*Pos|Laman|Website|E-?mail|Pos-?el)/i)[0].replace(/[\s,.]+$/, "").replace(/^(jln|jl)\b\.?\s*/i, "Jalan ") + " " + (kop.kota || "") + " Kabupaten " + (kop.kabupaten || "")).trim() }));

  const I = (App.identitas = {
    BAWAAN,
    daftar: () => [BAWAAN].concat(daftar),
    async muat() {
      try { daftar = (await App.db.semua(KOL)).filter((r) => r.jenis === "identitas" && r.berlaku && r.opd).sort((a, b) => (a.berlaku < b.berlaku ? -1 : 1)); }
      catch (x) { console.warn("Identitas dinas:", x); }
      I.pakai();
    },
    pada(tgl) {
      tgl = tgl || App.tglAcuan();
      let h = BAWAAN;
      daftar.forEach((r) => { if (r.berlaku <= tgl) h = r; });
      return lengkap(h);
    },
    pakai(tgl) {
      const r = I.pada(tgl);
      Object.assign(kop, { opd: r.opd, pemda: r.pemda, opdBaris: (r.opdBaris || []).slice(), alamat: r.alamat, logo: r.logo, gambar: r.gambar || "", singkat: r.singkat, singkatKop: r.bawaan ? "" : r.singkat.toUpperCase(),
        sebutan: /^dinas\b/i.test(r.opd) ? "Dinas" : /^badan\b/i.test(r.opd) ? "Badan" : r.opd.split(" ")[0], alamatKantor: r.alamatKantor });
      K.instansi = r.instansi;
      K.namaSingkatOpd = r.singkat.toUpperCase();
      return r;
    },
    sementara(tgl, segar) {
      I.pakai(tgl);
      if (segar) segar();
      Promise.resolve().then(() => { I.pakai(); if (segar) segar(); });
    },
    // singkatan dinas yang lama di format nomor surat → singkatan yang sedang dipakai
    sesuaikan(teks) {
      const kini = kop.singkat || BAWAAN.singkat;
      I.daftar().map((r) => r.singkat).filter((s) => s && s !== kini).forEach((s) => { teks = String(teks).split("/" + s + "/").join("/" + kini + "/"); });
      return teks;
    },
  });

  // ---------------- membaca file kop ----------------
  const ALAMAT = /\b(jln|jl|jalan|telp|telepon|fax|faks|faksimile|laman|website|e-?mail|pos-?el|kode\s*pos)\b/i, AKHIR = /^(nomor|surat|berita acara|kepada|perihal|lampiran|nota|keputusan|laporan|daftar|manna,)\b/i;
  function dariBaris(baris) {
    baris = baris.map((b) => String(b).replace(/\s+/g, " ").trim()).filter(Boolean);
    const H = { pemda: "", opdBaris: [], alamat: "" }, i0 = Math.max(0, baris.findIndex((b) => /^PEMERINTAH/i.test(b)));
    for (const b of baris.slice(i0, i0 + 9)) {
      if (!H.pemda && /^PEMERINTAH/i.test(b)) H.pemda = b.toUpperCase();
      else if (AKHIR.test(b)) break;
      else if (ALAMAT.test(b)) H.alamat = (H.alamat + " " + b).trim();
      else if (H.alamat) { if (b.length <= 24) H.alamat += "  " + b; break; }
      else if (H.opdBaris.length < 4) H.opdBaris.push(b.toUpperCase());
    }
    if (H.opdBaris.length) { H.opd = namaDari(H.opdBaris); const s = H.opdBaris.find((b) => /^\(.+\)$/.test(b)); H.singkat = s ? singkatDari(s) : ""; }
    return H;
  }
  const kanvasDari = (gbr, l, t) => { const c = document.createElement("canvas"); c.width = l; c.height = t; const x = c.getContext("2d"); x.drawImage(gbr, 0, 0, l, t); return c; };
  const muatGambar = (url) => new Promise((ok, gagal) => { const g = new Image(); g.onload = () => ok(g); g.onerror = () => gagal(new Error("Gambar tidak bisa dibaca.")); g.src = url; });
  const bacaUrl = (blob) => new Promise((ok, gagal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => gagal(new Error("File tidak bisa dibaca.")); r.readAsDataURL(blob); });
  async function logoKecil(blob) {
    const g = await muatGambar(await bacaUrl(blob)), s = Math.min(1, 400 / g.naturalHeight);
    const u = kanvasDari(g, Math.max(1, Math.round(g.naturalWidth * s)), Math.max(1, Math.round(g.naturalHeight * s))).toDataURL("image/png");
    if (u.length > 350000) throw new Error("Logo terlalu besar. Pakai gambar logo yang lebih sederhana (PNG).");
    return u;
  }
  async function bacaDocx(f) {
    await App.muatSkrip(JSZIP);
    const zip = await JSZip.loadAsync(f), W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const nama = Object.keys(zip.files), berkas = nama.filter((n) => /^word\/header\d*\.xml$/.test(n)).sort().concat("word/document.xml");
    let H = null, asal = "";
    for (const n of berkas) {
      if (!zip.file(n)) continue;
      const d = new DOMParser().parseFromString(await zip.file(n).async("string"), "application/xml");
      const baris = [];
      [...d.getElementsByTagNameNS(W, "p")].forEach((p) => {
        let t = "";
        const jalan = (x) => [...x.childNodes].forEach((y) => { if (y.nodeType !== 1 || y.localName === "Fallback" || (y.localName === "p" && y !== p)) return;
          if (y.localName === "t") t += y.textContent; else if (y.localName === "tab") t += " "; else if (y.localName === "br") t += "\n"; else jalan(y); });
        jalan(p);
        baris.push(...t.split("\n"));
      });
      const h = dariBaris(baris);
      if (h.pemda || h.opdBaris.length) { H = h; asal = n; if (h.pemda) break; }
    }
    if (!H) throw new Error("Tulisan kop (“PEMERINTAH KABUPATEN …”) tidak ditemukan di file Word ini.");
    // logo: gambar pertama yang dipakai bagian kop itu
    const rel = zip.file(asal.replace("word/", "word/_rels/") + ".rels"), jalur = rel ? [...(await rel.async("string")).matchAll(/Target="(media\/[^"]+)"/g)].map((m) => "word/" + m[1]) : [];
    const g = jalur.concat(nama.filter((n) => /^word\/media\//.test(n))).find((n) => /\.(png|jpe?g)$/i.test(n) && zip.file(n));
    if (g) { try { H.logo = await logoKecil(new Blob([await zip.file(g).async("uint8array")], { type: /png$/i.test(g) ? "image/png" : "image/jpeg" })); } catch (x) { H.catatan = x.message; } }
    return H;
  }
  async function bacaPdf(f) {
    await App.muatSkrip(PDFJS + "pdf.min.js");
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
    const hal = await (await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise).getPage(1), v1 = hal.getViewport({ scale: 1 }), v = hal.getViewport({ scale: 1600 / v1.width });
    const c = document.createElement("canvas"); c.width = Math.round(v.width); c.height = Math.round(v.height);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    await hal.render({ canvasContext: x, viewport: v }).promise;
    const br = [];
    (await hal.getTextContent()).items.filter((i) => i.str.trim()).forEach((i) => { const y = i.transform[5]; let r = br.find((q) => Math.abs(q.y - y) <= 2); if (!r) br.push((r = { y, it: [] })); r.it.push(i); });
    br.sort((a, b) => b.y - a.y).forEach((r) => (r.t = r.it.sort((a, b) => a.transform[4] - b.transform[4]).map((i) => i.str).join(" ").replace(/\s+/g, " ").trim()));
    const H = dariBaris(br.map((r) => r.t)), al = br.slice(0, 12).filter((r) => ALAMAT.test(r.t)).pop();
    return Object.assign(H, { kanvas: c, bawah: al ? Math.min(60, Math.round(((v1.height - al.y + 14) / v1.height) * 100)) : 22 });
  }
  async function bacaGambar(f) {
    const g = await muatGambar(await bacaUrl(f)), s = Math.min(1, 1600 / g.naturalWidth), c = kanvasDari(g, Math.round(g.naturalWidth * s), Math.round(g.naturalHeight * s));
    return { kanvas: c, bawah: c.width / c.height < 1.5 ? 22 : 100 };   // foto / scan satu halaman surat → kop di bagian atasnya
  }
  // potong bagian kop, lalu buang tepi putihnya
  function potong(k, atas, bawah) {
    const y0 = Math.floor((k.height * atas) / 100), t = Math.max(20, Math.ceil((k.height * (bawah - atas)) / 100));
    const c = document.createElement("canvas"); c.width = k.width; c.height = t;
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, t); x.drawImage(k, 0, -y0);
    const d = x.getImageData(0, 0, c.width, t).data;
    let a = c.width, b = -1, m = t, n = -1;
    for (let j = 0; j < t; j += 2) for (let i = 0; i < c.width; i += 2) { const q = (j * c.width + i) * 4; if (d[q] < 200 || d[q + 1] < 200 || d[q + 2] < 200) { if (i < a) a = i; if (i > b) b = i; if (j < m) m = j; if (j > n) n = j; } }
    if (b < 0) throw new Error("Bagian yang dipilih kosong (putih semua).");
    const h = document.createElement("canvas"); h.width = b - a + 3; h.height = n - m + 5;
    const z = h.getContext("2d"); z.fillStyle = "#fff"; z.fillRect(0, 0, h.width, h.height); z.drawImage(c, -a, -m);
    let u = h.toDataURL("image/png");
    for (const mutu of [0.9, 0.75, 0.6]) if (u.length > BATAS * 0.7) u = h.toDataURL("image/jpeg", mutu);
    if (u.length > BATAS) throw new Error("Gambar kop terlalu besar.");
    return u;
  }

  // ---------------- kartu di Pusat Upload (Admin) ----------------
  I.panel = (wadah) => {
    let f = null, sumber = null;   // f = isian yang sedang diedit; sumber = { kanvas, atas, bawah }
    const kosong = () => { const k = I.pada(); return { idLama: "", berlaku: "", opd: k.opd, singkat: k.singkat, pemda: k.pemda, opdBaris: k.opdBaris.slice(), alamat: k.alamat, logo: k.logo === BAWAAN.logo ? "" : k.logo, gambar: "", dasar: "" }; };
    const mini = (r) => `<div class="kop-mini">${App.kopHtml(r)}</div>`;
    function gambar() {
      const aktif = I.pada(), semua = I.daftar();
      wadah.innerHTML = `<style>.kop-mini { width: 17.5cm; background: #fff; padding: 8px 8px 12px; zoom: .5; } .form-ident .kop-mini { zoom: .8; } .form-ident textarea { width: 100%; } .form-ident .pot { display: flex; gap: 16px; flex-wrap: wrap; } .form-ident .pot input { width: 220px; }</style>
      <div class="kartu" data-kartu-ident><h2>🏛 Kop &amp; nama dinas</h2>
        <p class="kecil">Dipakai di semua surat dan laporan. Bila nama dinas berubah, <b>jangan mengubah yang lama</b>: tambahkan yang baru dengan tanggal berlakunya. Surat bertanggal sebelum itu tetap memakai nama dan kop lama.</p>
        <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Berlaku</th><th>Nama dinas</th><th>Singkatan di nomor surat</th><th>Kop</th><th></th></tr></thead><tbody>
          ${semua.map((r, i) => { const L = lengkap(r), sd = semua[i + 1]; return `<tr${r.id === aktif.id ? ' style="background:var(--utama-lembut, #ecfdf5)"' : ""}><td>${i + 1}</td><td>${r.bawaan ? "sejak awal" : "mulai " + e(tglPanjang(r.berlaku))}${sd ? `<div class="kecil">sampai sebelum ${e(tglPanjang(sd.berlaku))}</div>` : ""}${r.id === aktif.id ? '<div class="kecil"><b>✅ dipakai sekarang</b></div>' : ""}</td>
            <td>${e(r.opd)}${r.dasar ? `<div class="kecil">Dasar: ${e(r.dasar)}</div>` : ""}</td><td>${e(r.singkat)}</td><td>${mini(L)}</td>
            <td style="white-space:nowrap">${r.bawaan ? '<span class="kecil">bawaan aplikasi</span>' : `<button type="button" class="tombol kecil-btn" data-ident-ubah="${e(r.id)}">✏️ Ubah</button> <button type="button" class="tombol kecil-btn bahaya" data-ident-hapus="${e(r.id)}">Hapus</button>`}</td></tr>`; }).join("")}</tbody></table></div>
        ${f ? "" : `<div class="baris-alat" style="margin:10px 0 0"><button type="button" class="tombol utama" data-ident-file>⤒ Upload file kop dinas</button><input type="file" hidden class="ident-file" accept=".docx,.pdf,.png,.jpg,.jpeg">
          <button type="button" class="tombol" data-ident-baru>✏️ Ganti nama dinas (ketik saja)</button><button type="button" class="tombol" data-ident-contoh>⤓ Unduh contoh format kop (Word)</button></div>
          <p class="kecil" style="margin-bottom:0">File yang bisa dibaca: <b>Word (.docx)</b> paling baik karena tulisan dan logonya terbaca; <b>PDF</b> dan <b>gambar</b> (PNG/JPG) juga bisa. Nama file bebas. Hasil bacaan diperiksa dulu sebelum disimpan.</p>`}
        ${f ? form() : ""}</div>`;
    }
    const inp = (k, label, x) => { x = x || {}; return `<label${x.lebar ? ' style="grid-column:1/-1"' : ""}>${label} ${x.area ? `<textarea rows="${x.area}" data-ident="${k}">${e(k === "opdBaris" ? f.opdBaris.join("\n") : f[k])}</textarea>` : `<input type="${x.tipe || "text"}" data-ident="${k}" value="${e(f[k] || "")}" placeholder="${e(x.ph || "")}" style="width:100%">`}</label>`; };
    function form() {
      return `<div class="form-ident" style="margin-top:12px;border-top:2px solid var(--garis,#ddd);padding-top:10px"><h3>${f.idLama ? "Ubah" : "Kop / nama dinas baru"}</h3>${f.catatan ? `<div class="pita">${e(f.catatan)}</div>` : ""}
        <div class="form-spj" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px">
          ${inp("berlaku", "<b>Mulai berlaku tanggal</b> (wajib)", { tipe: "date" })}${inp("dasar", "Dasar (boleh kosong)", { ph: "mis. Perda / Perbup No. … Tahun …" })}
          ${inp("opd", "Nama lengkap dinas, ditulis di isi surat (wajib)", { lebar: 1 })}${inp("singkat", "Singkatan, dipakai di nomor surat (wajib)", { ph: "mis. Bappeda-Litbang" })}
          ${inp("pemda", "Baris paling atas kop")}${inp("opdBaris", "Nama dinas di kop (satu baris = satu baris di kop)", { area: 3, lebar: 1 })}${inp("alamat", "Alamat, telepon, dll. di kop", { lebar: 1 })}</div>
        <div class="baris-alat" style="margin:8px 0"><button type="button" class="tombol kecil-btn" data-ident-logo>🖼 Ganti logo</button><input type="file" hidden class="ident-logo" accept=".png,.jpg,.jpeg">${f.logo ? '<button type="button" class="tombol kecil-btn" data-ident-logo-awal>Pakai logo bawaan</button>' : ""}
          ${sumber || f.gambar ? `<label><input type="checkbox" data-ident-gambar${f.gambar ? " checked" : ""}> Cetak gambar kop dari file apa adanya (tidak disusun dari tulisan di atas)</label>` : ""}</div>
        ${sumber && f.gambar ? `<div class="pot"><label>Batas atas <input type="range" min="0" max="50" value="${sumber.atas}" data-ident-pot="atas"></label><label>Batas bawah <input type="range" min="5" max="100" value="${sumber.bawah}" data-ident-pot="bawah"></label><span class="kecil">Geser sampai hanya kop yang tampil di contoh.</span></div>` : ""}
        <p class="kecil" style="margin:6px 0">Contoh hasil cetak:</p><div class="ident-contoh">${mini(lengkap(f))}</div>
        <div class="baris-alat" style="margin:10px 0 0"><button type="button" class="tombol utama" data-ident-simpan>💾 Simpan</button><button type="button" class="tombol" data-ident-batal>Batal</button></div></div>`;
    }
    const contoh = () => { const c = wadah.querySelector(".ident-contoh"); if (c) c.innerHTML = mini(lengkap(f)); };
    const potongUlang = () => { if (sumber.bawah <= sumber.atas + 2) sumber.bawah = sumber.atas + 3; f.gambar = potong(sumber.kanvas, sumber.atas, sumber.bawah); };
    async function bacaFile(b) {
      const H = /\.docx$/i.test(b.name) ? await bacaDocx(b) : /\.pdf$/i.test(b.name) ? await bacaPdf(b) : /\.(png|jpe?g)$/i.test(b.name) ? await bacaGambar(b) : null;
      if (!H) throw new Error(/\.doc$/i.test(b.name) ? "Format .doc lama belum bisa dibaca. Buka di Word, lalu Simpan Sebagai .docx." : "Pakai file Word (.docx), PDF, PNG, atau JPG.");
      f = kosong(); sumber = null;
      ["pemda", "alamat", "opd", "singkat", "logo"].forEach((k) => { if (H[k]) f[k] = H[k]; });
      if (H.opdBaris && H.opdBaris.length) { f.opdBaris = H.opdBaris; f.kopTetap = true; if (!H.singkat) f.singkat = ""; }
      f.catatan = (H.opdBaris && H.opdBaris.length ? "Tulisan kop terbaca dari file. Periksa isinya, lalu isi tanggal berlaku." : "File ini berupa gambar, jadi tulisannya tidak terbaca. Ketik nama dinas dan singkatannya, lalu isi tanggal berlaku.")
        + (H.opdBaris && H.opdBaris.length && !H.singkat ? " Singkatan tidak ada di kop, ketik sendiri." : "") + (H.catatan ? " " + H.catatan : "");
      if (H.kanvas) { sumber = { kanvas: H.kanvas, atas: 0, bawah: H.bawah }; if (!(H.opdBaris && H.opdBaris.length)) potongUlang(); }
    }
    async function simpan() {
      f.opdBaris = f.opdBaris.map((x) => x.trim()).filter(Boolean);
      const kurang = [!/^\d{4}-\d{2}-\d{2}$/.test(f.berlaku) && "tanggal berlaku", !f.opd.trim() && "nama lengkap dinas", !f.singkat.trim() && "singkatan", !f.gambar && !f.opdBaris.length && "nama dinas di kop"].filter(Boolean);
      if (kurang.length) return App.toast("Belum diisi: " + kurang.join(", ") + ".", 6000);
      if (/\//.test(f.singkat)) return App.toast("Singkatan tidak boleh memakai garis miring (/), karena dipakai di nomor surat.", 6000);
      const id = "identitas_" + f.berlaku, ada = daftar.find((r) => r.id === id);
      if (ada && id !== f.idLama) return App.toast("Sudah ada kop yang berlaku mulai " + tglPanjang(f.berlaku) + " (" + ada.opd + "). Klik Ubah pada baris itu.", 8000);
      const d = { id, jenis: "identitas", berlaku: f.berlaku, opd: f.opd.trim(), singkat: f.singkat.trim(), pemda: f.pemda.trim(), opdBaris: f.opdBaris, alamat: f.alamat.trim(), logo: f.logo || "", gambar: f.gambar || "", dasar: f.dasar.trim() };
      if (JSON.stringify(d).length > 950000) return App.toast("Logo dan gambar kop terlalu besar. Pakai salah satu saja.", 8000);
      await App.db.simpan(KOL, d);
      if (f.idLama && f.idLama !== id) await App.db.hapus(KOL, f.idLama);
      App.db.lupakan(KOL);
      f = null; sumber = null;
      await I.muat();
      gambar();
      App.toast("✅ Tersimpan. " + d.opd + " berlaku mulai " + tglPanjang(d.berlaku) + ". Bila jabatan kepala ikut berubah, ganti juga di menu Penandatangan.", 9000);
    }
    const coba = (fn) => async (...a) => { try { await fn(...a); } catch (x) { console.error(x); App.toast("❌ " + (/permission|insufficient/i.test(x.message || "") ? "Hanya Admin yang boleh mengubah kop dinas." : x.message), 9000); } };
    wadah.onclick = coba(async (ev) => {
      const t = ev.target.closest("button"); if (!t) return; const d = t.dataset;
      if ("identFile" in d) return wadah.querySelector(".ident-file").click();
      if ("identLogo" in d) return wadah.querySelector(".ident-logo").click();
      if ("identBaru" in d) { f = kosong(); sumber = null; return gambar(); }
      if ("identBatal" in d) { f = null; sumber = null; return gambar(); }
      if ("identLogoAwal" in d) { f.logo = ""; return gambar(); }
      if ("identUbah" in d) { const r = daftar.find((x) => x.id === d.identUbah); f = Object.assign(kosong(), { gambar: "" }, JSON.parse(JSON.stringify(r)), { idLama: r.id, kopTetap: true }); sumber = null; return gambar(); }
      if ("identHapus" in d) { const r = daftar.find((x) => x.id === d.identHapus);
        const ok = await App.formDialog("Hapus kop & nama dinas?", [{ id: "info", label: "", tipe: "info", nilai: `<b>${e(r.opd)}</b>, berlaku mulai ${e(tglPanjang(r.berlaku))}, akan dihapus permanen. Surat sesudah tanggal itu kembali memakai nama dan kop sebelumnya.` }], "Ya, hapus");
        if (!ok) return; await App.db.hapus(KOL, r.id); App.db.lupakan(KOL); await I.muat(); gambar(); return App.toast("Kop dihapus."); }
      if ("identContoh" in d) { const s = document.createElement("div"); s.style.cssText = "position:absolute;left:-9999px;top:0;width:17.5cm"; s.innerHTML = `<section class="lembar-cetak surat">${App.kopHtml(I.pada())}</section>`; document.body.appendChild(s);
        try { await App.keWord("Format Kop Dinas", s); } finally { s.remove(); } return; }
      if ("identSimpan" in d) { t.disabled = true; try { await simpan(); } finally { if (t.isConnected) t.disabled = false; } }
    });
    wadah.oninput = coba(async (ev) => {
      const t = ev.target, d = t.dataset; if (!f) return;
      if (d.ident) { f[d.ident] = d.ident === "opdBaris" ? t.value.split("\n") : t.value;
        if (d.ident === "opdBaris") f.kopTetap = true;
        else if (!f.kopTetap && (d.ident === "opd" || d.ident === "singkat")) {   // nama diketik baru → tulisan kop ikut, sampai diubah sendiri
          f.opdBaris = [f.opd.trim().toUpperCase(), f.singkat.trim() && f.singkat.trim().toLowerCase() !== f.opd.trim().toLowerCase() ? "(" + f.singkat.trim().toUpperCase() + ")" : ""].filter(Boolean);
          wadah.querySelector('[data-ident="opdBaris"]').value = f.opdBaris.join("\n");
        }
        if (d.ident !== "berlaku" && d.ident !== "dasar") contoh(); }
      if (d.identPot) { sumber[d.identPot] = Number(t.value); potongUlang(); contoh(); }
    });
    wadah.onchange = coba(async (ev) => {
      const t = ev.target, b = t.files && t.files[0];
      if (t.classList.contains("ident-file") && b) { App.toast("Membaca " + b.name + "…", 2500); await bacaFile(b); return gambar(); }
      if (t.classList.contains("ident-logo") && b) { f.logo = await logoKecil(b); return gambar(); }
      if ("identGambar" in t.dataset) { if (t.checked) potongUlang(); else { if (!sumber && f.gambar) sumber = { kanvas: await (async () => { const g = await muatGambar(f.gambar); return kanvasDari(g, g.naturalWidth, g.naturalHeight); })(), atas: 0, bawah: 100 }; f.gambar = ""; } return gambar(); }
    });
    gambar();
  };
})();