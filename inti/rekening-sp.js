/* =====================================================================
   COCOKKAN SP – DPA — barang di Surat Pesanan disandingkan dengan barang di DPA sub-kegiatannya.
   SP e-Katalog tidak memuat rekening. Aplikasi memasangkan tiap barang dengan DPA, Admin memeriksa sekali:
     ✅ cocok dengan DPA · ⚠ perlu diperiksa (hanya mirip / ada di dua rekening) · ❓ tidak ada di DPA → dipilih sendiri
   Muncul: menu "Cocokkan SP – DPA" (modul/cocok-sp.js), otomatis sesudah upload SP, dan tombol di Kontrak e-Katalog & SPJ LS.
   Disimpan di dokumen kontrak: rekSp = { "<urutan item>": { n: nama ternormal, k: kode rekening | "-" (bukan persediaan),
     r: kode rekening DPA-nya bila k "-", d: nama barang DPA pasangannya } }.
   Persediaan dan SPJ LS memakai sumber yang sama (P.rekeningSpj, P.kelompokDi, P.targetBarang).
   App.rekeningSp({ sub, kontrakIds, wadah, tanpaSinkron }) → true bila ada yang disimpan. Selain Admin hanya melihat.
     kontrakIds: hanya SP itu (baru di-upload) · wadah: digambar di halaman (bukan jendela) · tanpaSinkron: pemanggil yang membuka Master Barang
   App.cocokkanSp(docs) → langkah sesudah upload SP: cocokkan ke DPA, lalu barangnya ke Master Barang.
   ===================================================================== */
(function () {
  const e = (s) => App.esc(s == null ? "" : String(s));
  const TANDA = { tetap: "🔒", cocok: "✅", periksa: "⚠", tidak: "❓" };

  // satu baris per barang SP (ongkos kirim tidak ikut)
  App.barisRekeningSp = (D) => {
    const P = App.Persediaan, K = App.K, hasil = [];
    (D.kontrak || []).filter((c) => (c.tahun == null || c.tahun == D.tahun) && D.petaKeg[c.kegiatan] && App.kegBoleh(D.petaKeg[c.kegiatan])).forEach((c) => {
      (c.rincian || []).forEach((x, i) => {
        if (!x.nama || /ongkos kirim/i.test(x.nama)) return;
        const k = D.petaKeg[c.kegiatan], pil = P.rekPilihan(c, i, x.nama), s = P.saranRekening(k, x.nama);
        if (!s.kode) {   // tidak ketemu di DPA: perkiraan dari kelompoknya di Master Barang (tetap ❓, Admin yang memastikan)
          const n = P.normNama(x.nama), b = (D.barang || []).find((y) => y.kelompok && (P.normNama(y.nama) === n || (y.alias || []).some((z) => P.normNama(z) === n))), kd = b && (K.rekeningKelompok || {})[b.kelompok];
          if (kd) { s.kode = s.rek = kd; s.ket += " — perkiraan: " + b.kelompok; }
        }
        if (!pil && s.kode === "-" && D.barang) {   // menurut DPA bukan persediaan, tetapi masih tercatat di persediaan → Admin memastikan
          const b = P.barangSp(D, c, i);
          if (b && b.kelompok && (b.kontrak || {})[`${D.tahun}|${c.id}`]) { s.status = "periksa"; s.ket += " — masih tercatat di persediaan sebagai " + b.kelompok; }
        }
        const pilR = pil ? P.rekPilihanAsli(c, i, x.nama) : "", rek = (pil ? pilR || (pil === "-" && !P.kelKode(s.rek) ? s.rek : "") : s.rek) || "";
        const pilD = pil ? P.rekPilihanItem(c, i, x.nama) : "", nd = P.normNama(pilD || s.item);
        const dp = (nd && P.itemDpa(k).find((y) => y.kode === rek && P.normNama(y.item) === nd)) || null;
        const hilang = P.rekeningHilang(k, rek);   // DPA Perubahan menghapus rekeningnya → diperingatkan walau sudah ditetapkan
        if (hilang) { s.status = "periksa"; s.ket = "rekening " + rek + " tidak ada lagi di DPA Perubahan terakhir — pilih rekening yang benar"; }
        hasil.push({ c, i, x, k, pil, pilR, pilD, rek, dp, saran: s, kode: pil || s.kode, status: pil && !hilang ? "tetap" : s.status });
      });
    });
    return hasil.sort((a, b) => String(a.k.kode).localeCompare(String(b.k.kode), "id", { numeric: true }) || String(a.c.tglSp || "").localeCompare(String(b.c.tglSp || "")) || String(a.c.id).localeCompare(String(b.c.id)) || a.i - b.i);
  };

  /* NILAI SP DIBAGI PER REKENING (rekap Kontrak e-Katalog). Satu baris per barang, nilainya termasuk PPN:
       { c, i, x, kode, nilai, ragu, jenis: "barang" | "kosong" (SP tanpa rincian / tanpa sub-kegiatan) | "selisih" (nilai SP beda dengan rinciannya) }
     Jumlah semua baris selalu sama dengan nilai SP. Ongkos kirim ikut rekening barang pertama. kode "" = belum ada rekening. */
  App.nilaiRekeningSp = (D, c) => {
    const P = App.Persediaan, R = c.rincian || [], nilai = Math.round(Number(c.nilai) || 0);
    if (!R.length || !D.petaKeg[c.kegiatan]) return [{ c, i: -1, x: {}, kode: D.petaKeg[c.kegiatan] ? c.rekening || "" : "", nilai, ragu: 0, jenis: "kosong" }];
    const hasil = R.map((x, i) => {
      const dpp = Math.round((Number(x.jumlah) || 0) * (Number(x.harga) || 0)), v = dpp + Math.round(dpp * P.ppnSp(c, i));
      if (/ongkos kirim/i.test(x.nama || "")) return { c, i, x, kode: null, nilai: v, ragu: 0, jenis: "barang" };
      let h = P.rekeningSpj(D, c, i, x.nama);
      if (c.rekening && h.status !== "tetap") h = { kode: c.rekening, status: "tetap" };
      return { c, i, x, kode: h.kode || "", nilai: v, ragu: h.status === "periksa" || h.status === "tidak" ? 1 : 0, jenis: "barang" };
    });
    const utama = (hasil.find((r) => r.kode) || {}).kode || "";
    hasil.forEach((r) => { if (r.kode === null) r.kode = utama; });
    const beda = nilai - hasil.reduce((s, r) => s + r.nilai, 0);
    if (Math.abs(beda) <= 1000) hasil.reduce((a, b) => (b.nilai > a.nilai ? b : a)).nilai += beda;   // pembulatan
    else hasil.push({ c, i: -1, x: {}, kode: "", nilai: beda, ragu: 0, jenis: "selisih" });
    return hasil;
  };

  /* Ringkasan peringatan: { periksa, tidak, sub: jumlah sub-kegiatan } — Beranda & Pusat Upload */
  App.jumlahSpRagu = async () => {
    await App.muatSkrip("inti/persediaan.js");
    const b = App.barisRekeningSp(await App.Persediaan.muat()).filter((r) => r.status === "periksa" || r.status === "tidak");
    return { periksa: b.filter((r) => r.status === "periksa").length, tidak: b.filter((r) => r.status === "tidak").length, sub: new Set(b.map((r) => r.k.id)).size };
  };
  App.teksSpRagu = (n) => `⚠ <b>${n.periksa + n.tidak} barang SP belum pasti rekeningnya</b> di ${n.sub} sub-kegiatan (${n.periksa} perlu diperiksa, ${n.tidak} tidak ada di DPA). <a href="#/cocok-sp">🔗 Cocokkan SP – DPA</a>`;

  App.cocokkanSp = async (docs) => {
    const ids = (docs || []).map((d) => d.id);
    if (ids.length && App.adalahAdmin()) await App.rekeningSp({ kontrakIds: ids, tanpaSinkron: true });
    if (App.imporBarangKontrak) await App.imporBarangKontrak({ tanpaSegar: true });
  };

  App.rekeningSp = async (opsi) => {
    opsi = opsi || {};
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, K = App.K, ADMIN = App.adalahAdmin(), rekKel = K.rekeningKelompok || {}, W = opsi.wadah || null, BARU = opsi.kontrakIds ? new Set(opsi.kontrakIds) : null;
    let D = await P.muat();
    const semua = App.barisRekeningSp(D), baris = BARU ? semua.filter((r) => BARU.has(r.c.id)) : semua;
    if (BARU && baris.every((r) => r.status === "tetap")) return false;   // SP yang di-upload ulang & sudah ditetapkan semua
    if (!baris.length) { if (W) W.innerHTML = '<div class="kartu kosong">Belum ada SP yang berisi rincian barang di tahun anggaran ini.</div>'; else App.toast("Belum ada SP yang berisi rincian barang.", 5000); return false; }
    baris.forEach((r) => (r.centang = r.status === "tetap" || r.status === "cocok"));   // ⚠ dan ❓ baru tercentang sesudah diperiksa
    const perluAda = (sub) => baris.some((r) => ["periksa", "tidak"].includes(r.status) && (!sub || r.k.id === sub));
    const st = { sub: opsi.sub || "", cari: "", perlu: !BARU && perluAda(opsi.sub) };
    const subs = [...new Map(baris.map((r) => [r.k.id, r.k])).values()];
    if (st.sub && !subs.some((k) => k.id === st.sub)) st.sub = "";
    // rekening persediaan yang ada di DPA sub-kegiatan (semua versi); DPA belum diunggah → semua rekening persediaan
    const cRek = {};
    const rekSub = (k) => cRek[k.id] || (cRek[k.id] = (() => {
      const ada = new Set(P.rekeningSub(k).map((r) => r.kode)), semuaRek = P.urutKelompok().filter((g) => rekKel[g]).map((g) => [rekKel[g], g]);
      return ada.size ? semuaRek.filter(([kd]) => ada.has(kd)) : semuaRek;
    })());
    // rekening DPA lain (makan minum, jasa, modal, …): bukan persediaan, tetapi dipakai SPJ
    const lainSub = (k) => P.rekeningSub(k).filter((x) => /^5\.(1\.02\.0[1-3]|2)/.test(x.kode) && !P.kelKode(x.kode)).sort((a, b) => a.kode.localeCompare(b.kode));
    const opsiRek = (r) => {
      const nilai = r.kode === "-" ? r.rek || "-" : r.kode, bukan = lainSub(r.k);
      if (r.kode === "-" && nilai !== "-" && !bukan.some((x) => x.kode === nilai)) bukan.push({ kode: nilai, nama: "rekening lain" });
      const ada = rekSub(r.k), lain = r.kode && r.kode !== "-" && !ada.some(([kd]) => kd === r.kode) ? [[r.kode, (P.kelKode(r.kode) || "rekening lain") + " (tidak ada di DPA)"]] : [];
      return `<option value="">— pilih rekening —</option>` + ada.concat(lain).map(([kd, g]) => `<option value="${e(kd)}"${kd === r.kode ? " selected" : ""}>${e(g)} · ${e(kd)}</option>`).join("") +
        (bukan.length ? `<optgroup label="Bukan persediaan (tetap dipakai SPJ)">${bukan.map((x) => `<option value="${e(x.kode)}"${x.kode === nilai ? " selected" : ""}>${e(x.nama)} · ${e(x.kode)}</option>`).join("")}</optgroup>` : "") +
        `<option value="-"${nilai === "-" ? " selected" : ""}>✕ Bukan persediaan, rekening tidak ada di DPA</option>`;
    };
    // pilihan barang DPA: daftar lengkap baru diisi saat kotaknya dibuka (ratusan baris × puluhan barang)
    const opsiDpa = (r, penuh) => {
      const it = P.itemDpa(r.k), op = (y) => `<option value="${it.indexOf(y)}"${y === r.dp ? " selected" : ""}>${e(y.item)}</option>`;
      const kosong = `<option value="">${it.length ? "— tidak ada pasangannya di DPA —" : "(rincian DPA belum diunggah)"}</option>`;
      if (!penuh) return kosong + (r.dp ? op(r.dp) : "");
      const grup = new Map(); it.forEach((y) => grup.set(y.kode, (grup.get(y.kode) || []).concat(y)));
      return kosong + [...grup.values()].map((g) => `<optgroup label="${e(g[0].kode + " " + (P.kelKode(g[0].kode) || g[0].rek))}">${g.map(op).join("")}</optgroup>`).join("");
    };
    const satuan = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");
    const ketDpa = (r) => {
      const y = r.dp; if (!y) return "";
      const jml = semua.reduce((s, z) => s + (z.dp === y ? Number(z.x.jumlah) || 0 : 0), 0), a = [];
      if (y.h && Number(r.x.harga) > y.h) a.push("harga SP di atas DPA");
      if (y.v && satuan(y.s) === satuan(r.x.satuan) && jml > y.v) a.push(`jumlah semua SP ${App.rp(jml)} melebihi DPA`);
      return `${App.rp(y.v)} ${e(y.s)} × Rp ${App.rp(y.h)}` + (a.length ? ` <span style="color:var(--bahaya)">⚠ ${a.join("; ")}</span>` : "");
    };

    const dlg = document.createElement(W ? "div" : "dialog");
    if (!W) dlg.style.width = "min(1320px, calc(100vw - 24px))";
    dlg.innerHTML = `${W ? "" : `<div class="dialog-kepala">🔗 Cocokkan SP – DPA${BARU ? " · SP yang baru di-upload" : ""}<div class="kecil">Barang di Surat Pesanan disandingkan dengan DPA sub-kegiatannya — rekeningnya dipakai persediaan dan SPJ LS</div></div>`}
      <div class="${W ? "kartu" : "dialog-isi"}"${W ? "" : ' style="max-height:72vh"'}>
        <p class="kecil" style="margin-top:0">✅ cocok dengan DPA · ⚠ perlu diperiksa · ❓ tidak ada di DPA · 🔒 sudah ditetapkan. ${ADMIN ? "Bila pasangannya salah, pilih <b>barang DPA</b> yang benar (rekeningnya ikut berganti) atau ubah <b>rekeningnya</b> langsung, lalu centang <b>Benar</b>. Hanya yang tercentang yang disimpan; sesudah itu aplikasi tidak menebak lagi." : "Yang bisa mengubah hanya Admin."}</p>
        <div class="baris-alat">
          <select data-sub style="max-width:520px"><option value="">Semua sub-kegiatan</option>${subs.map((k) => `<option value="${e(k.id)}"${k.id === st.sub ? " selected" : ""}>${e(k.kode)} ${e(k.nama)}</option>`).join("")}</select>
          <input type="search" data-cari placeholder="Cari nama barang…" style="min-width:180px">
          <label class="centang-ringan"><input type="checkbox" data-perlu${st.perlu ? " checked" : ""}> Hanya yang perlu diperiksa (⚠ ❓)</label>
          ${ADMIN ? '<button class="tombol kecil-btn" type="button" data-semua title="Mencentang semua barang yang sedang tampil dan sudah ada rekeningnya">☑ Yang tampil sudah benar semua</button>' : ""}
        </div>
        <div class="kecil" data-jml style="margin:4px 0"></div>
        <div class="tabel-bungkus"><table class="edit-item"><thead><tr><th style="width:30px"></th><th style="width:25%">Barang di SP<div class="kecil">jumlah × harga belum PPN</div></th><th style="width:28%">Barang di DPA<div class="kecil">volume × harga DPA</div></th><th style="width:24%">Rekening</th><th>Keterangan</th>${ADMIN ? '<th style="width:54px">Benar</th>' : ""}</tr></thead><tbody></tbody></table></div>
      </div>
      <div class="${W ? "baris-alat" : "dialog-kaki"}"${W ? ' style="position:sticky;bottom:0;background:#fff;padding:10px 12px;border-top:1px solid #dde3e8"' : ""}><span class="kecil" data-info style="flex:1"></span>${W ? "" : `<button class="tombol" type="button" data-tutup>${BARU ? "Lewati dulu" : "Tutup"}</button>`}${ADMIN ? '<button class="tombol utama" type="button" data-simpan>💾 Simpan</button>' : ""}</div>`;
    if (W) { W.innerHTML = ""; W.appendChild(dlg); } else document.body.appendChild(dlg);
    const tbody = dlg.querySelector("tbody"), ubah = new Set(), KOL = ADMIN ? 6 : 5;
    let dasar = [];   // daftar tampil tidak berubah saat mencentang, supaya baris tidak hilang ketika sedang diperiksa
    const saring = () => {
      const q = st.cari.toLowerCase();
      dasar = baris.filter((r) => (!st.sub || r.k.id === st.sub) && (!q || String(r.x.nama).toLowerCase().includes(q)) && (!st.perlu || ["periksa", "tidak"].includes(r.status)));
    };
    const tetapSama = (r) => r.pil === r.kode && (r.kode !== "-" || r.pilR === r.rek) && r.pilD === (r.dp ? r.dp.item : "");
    const info = () => {
      const lingkup = baris.filter((r) => !st.sub || r.k.id === st.sub), h = (s) => lingkup.filter((r) => r.status === s).length;
      dlg.querySelector("[data-jml]").innerHTML = `${lingkup.length} barang: 🔒 ${h("tetap")} ditetapkan · ✅ ${h("cocok")} cocok · ⚠ ${h("periksa")} perlu diperiksa · ❓ ${h("tidak")} tidak ada di DPA${dasar.length > 400 ? ` · <b>tampil 400 dari ${dasar.length}</b>, pilih sub-kegiatan untuk melihat semuanya` : ""}`;
      const b = dlg.querySelector("[data-simpan]"), sisa = lingkup.filter((r) => !r.centang).length, n = lingkup.filter((r) => r.centang && r.kode && (r.status !== "tetap" || ubah.has(r))).length + lingkup.filter((r) => ubah.has(r) && r.pil && !r.centang).length;
      if (b) { b.textContent = `💾 Simpan ${n} barang`; b.disabled = !n; }
      dlg.querySelector("[data-info]").textContent = sisa ? sisa + " barang belum dicentang “Benar”" : "Semua barang sudah benar";
    };
    const mati = ADMIN ? "" : " disabled";
    const gambar = () => {
      let kid = "", spId = "";
      tbody.innerHTML = dasar.slice(0, 400).map((r) => {
        const no = baris.indexOf(r); let kep = "";
        if (r.k.id !== kid) { kid = r.k.id; kep += `<tr class="subtotal"><td colspan="${KOL}"><b>${e(r.k.kode)} ${e(r.k.nama)}</b></td></tr>`; }
        if (r.c.id !== spId) { spId = r.c.id; kep += `<tr><td></td><td colspan="${KOL - 1}" class="kecil">SP ${e(r.c.noSp || "-")} · ${e(r.c.tglSp || "")} · ${e(r.c.paket || "")}</td></tr>`; }
        return kep + `<tr data-no="${no}"><td class="tengah" title="${e(r.saran.ket)}">${TANDA[r.status]}</td><td><span data-nama>${e(r.x.nama)}</span><div class="kecil">${App.rp(r.x.jumlah || 0)} ${e(r.x.satuan || "")} × Rp ${App.rp(r.x.harga || 0)}</div></td>
          <td><select data-dpa style="width:100%"${mati}>${opsiDpa(r)}</select><div class="kecil" data-ket-dpa>${ketDpa(r)}</div></td>
          <td><select data-rek style="width:100%"${mati}>${opsiRek(r)}</select></td><td class="kecil">${r.dp && ["cocok", "tetap"].includes(r.status) ? "" : e(r.saran.ket)}</td>${ADMIN ? `<td class="tengah"><input type="checkbox" data-benar style="width:auto;min-width:0"${r.centang ? " checked" : ""}></td>` : ""}</tr>`;
      }).join("") || `<tr><td colspan="${KOL}" class="kosong">${st.perlu ? "Tidak ada lagi yang perlu diperiksa. Hilangkan centang “Hanya yang perlu diperiksa” untuk melihat semua barang." : "Tidak ada barang."}</td></tr>`;
      info();
    };
    const segar = () => { saring(); gambar(); if (W) try { sessionStorage.setItem("cocok_sp", st.sub); } catch (x) {} };
    segar();
    dlg.querySelector("[data-sub]").onchange = (ev) => { st.sub = ev.target.value; segar(); };
    dlg.querySelector("[data-cari]").oninput = (ev) => { st.cari = ev.target.value.trim(); segar(); };
    dlg.querySelector("[data-perlu]").onchange = (ev) => { st.perlu = ev.target.checked; segar(); };
    const isiPenuh = (ev) => { const s = ev.target.closest && ev.target.closest("select[data-dpa]"); if (!s || s.dataset.penuh || s.disabled) return; s.dataset.penuh = "1"; s.innerHTML = opsiDpa(baris[Number(s.closest("[data-no]").dataset.no)], true); };
    tbody.addEventListener("pointerdown", isiPenuh); tbody.addEventListener("focusin", isiPenuh);
    tbody.onchange = (ev) => {
      const tr = ev.target.closest("[data-no]"); if (!tr) return;
      const r = baris[Number(tr.dataset.no)], c = tr.querySelector("[data-benar]"), sRek = tr.querySelector("[data-rek]"), sDpa = tr.querySelector("[data-dpa]");
      const setRek = (v) => { r.kode = !v || P.kelKode(v) ? v : "-"; r.rek = v === "-" ? "" : v; };
      if (ev.target === sDpa) {   // pasangan DPA dipilih → rekening mengikuti barang DPA itu
        r.dp = sDpa.value === "" ? null : P.itemDpa(r.k)[Number(sDpa.value)];
        if (r.dp) { setRek(r.dp.kode); sRek.innerHTML = opsiRek(r); r.centang = true; } else r.centang = false;
      } else if (ev.target === sRek) {
        setRek(sRek.value); r.centang = !!r.kode;
        if (r.dp && r.dp.kode !== r.rek) { r.dp = null; sDpa.value = ""; }   // rekening beda dengan barang DPA-nya → pasangan dilepas
      } else if (ev.target.checked && !r.kode) { ev.target.checked = false; App.toast("Pilih dulu rekeningnya.", 3000); return; }
      else r.centang = ev.target.checked;
      c.checked = r.centang; tr.querySelector("[data-ket-dpa]").innerHTML = ketDpa(r);
      ubah.add(r); info();
    };
    if (ADMIN) dlg.querySelector("[data-semua]").onclick = () => {
      const tampil = dasar.slice(0, 400), kosong = tampil.filter((r) => !r.kode).length;
      tampil.forEach((r) => { if (r.kode && !r.centang) { r.centang = true; ubah.add(r); } });
      gambar();
      if (kosong) App.toast(kosong + " barang belum ada rekeningnya — pilih dulu.", 5000);
    };

    // simpan → true bila tersimpan
    const simpan = async (tombol, tutup) => {
      const lingkup = baris.filter((r) => !st.sub || r.k.id === st.sub), per = {};
      lingkup.forEach((r) => {
        const pakai = r.centang && r.kode;
        if (!pakai && !(r.pil && ubah.has(r))) return;   // belum diperiksa → dibiarkan
        if (pakai && tetapSama(r)) return;
        if (pakai && r.pil && !ubah.has(r)) return;
        (per[r.c.id] = per[r.c.id] || []).push([r, pakai ? r.kode : ""]);
      });
      if (!Object.keys(per).length) { App.toast("Tidak ada perubahan.", 3000); return false; }
      tombol.disabled = true;
      try {
        App.db.lupakan("kontrak");
        const kini = Object.fromEntries((await App.db.semua("kontrak")).map((c) => [c.id, c])), docs = [];
        let n = 0;
        Object.entries(per).forEach(([id, isi]) => {
          const c = kini[id]; if (!c) return;
          const R = Object.assign({}, c.rekSp || {});
          isi.forEach(([r, k]) => {
            const x = (c.rincian || [])[r.i]; if (!x || x.nama !== r.x.nama) return; n++;
            if (k) R[r.i] = Object.assign({ n: P.normNama(x.nama), k }, k === "-" && r.rek ? { r: r.rek } : {}, r.dp ? { d: r.dp.item } : {}); else delete R[r.i];
          });
          docs.push(Object.assign({}, c, { rekSp: R }));
        });
        await App.db.simpanBanyak("kontrak", docs);
        ["kontrak", "barang"].forEach((x) => App.db.lupakan(x));
        D = await P.muat();
        // barang yang rekeningnya beda dengan yang tercatat, atau belum ada di Master Barang → lewat jendela Sinkron
        const pisah = opsi.tanpaSinkron ? 0 : App.barisRekeningSp(D).filter((r) => per[r.c.id] && r.pil && r.pil !== "-" && !P.barangSp(D, r.c, r.i)).length;
        tutup();
        App.toast(`✅ ${n} barang SP sudah ditetapkan rekeningnya.${pisah ? ` ${pisah} barang perlu ditambahkan ke Master Barang — periksa lalu simpan di jendela berikutnya.` : ""}`, 7000);
        if (pisah && App.imporBarangKontrak) await App.imporBarangKontrak({ tanpaSegar: true });
        return true;
      } catch (x) { tombol.disabled = false; App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin mengubah Kontrak." : "Gagal menyimpan: " + x.message, 7000); return false; }
    };
    const tSimpan = dlg.querySelector("[data-simpan]");
    if (W) { if (tSimpan) tSimpan.onclick = async () => { if (await simpan(tSimpan, () => {})) App.segarkan(); }; return false; }
    return new Promise((selesai) => {
      let tersimpan = false, jalan = null;
      dlg.addEventListener("close", async () => { dlg.remove(); if (jalan) await jalan; selesai(tersimpan); });
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      if (tSimpan) tSimpan.onclick = () => { jalan = simpan(tSimpan, () => { tersimpan = true; dlg.close(); }); };
      dlg.showModal();
    });
  };
})();
