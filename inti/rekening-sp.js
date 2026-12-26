/* =====================================================================
   REKENING BARANG SP — jendela periksa rekening belanja tiap barang di Surat Pesanan.
   SP e-Katalog tidak memuat rekening. Aplikasi mengisi dari DPA sub-kegiatan kontraknya, Admin memeriksa sekali:
     ✅ cocok dengan DPA · ⚠ perlu diperiksa (hanya mirip / ada di dua rekening) · ❓ tidak ada di DPA → dipilih sendiri
   Disimpan di dokumen kontrak: rekSp = { "<urutan item>": { n: nama ternormal, k: kode rekening | "-" (bukan persediaan), r: kode rekening DPA-nya bila k "-" } }.
   SPJ LS memakai sumber yang sama (P.rekeningSpj), supaya rekening persediaan dan SPJ tidak berbeda.
   Sesudah ditetapkan, semua laporan memakai pilihan itu (P.rekPilihan, P.kelompokDi, P.targetBarang).
   App.rekeningSp({ sub }) → true bila ada yang disimpan. Selain Admin hanya melihat.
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
        const pil = P.rekPilihan(c, i, x.nama), s = P.saranRekening(D.petaKeg[c.kegiatan], x.nama);
        if (!s.kode) {   // tidak ketemu di DPA: perkiraan dari kelompoknya di Master Barang (tetap ❓, Admin yang memastikan)
          const n = P.normNama(x.nama), b = (D.barang || []).find((y) => y.kelompok && (P.normNama(y.nama) === n || (y.alias || []).some((z) => P.normNama(z) === n))), kd = b && (K.rekeningKelompok || {})[b.kelompok];
          if (kd) { s.kode = s.rek = kd; s.ket += " — perkiraan: " + b.kelompok; }
        }
        if (!pil && s.kode === "-" && D.barang) {   // menurut DPA bukan persediaan, tetapi masih tercatat di persediaan → Admin memastikan
          const b = P.barangSp(D, c, i);
          if (b && b.kelompok && (b.kontrak || {})[`${D.tahun}|${c.id}`]) { s.status = "periksa"; s.ket += " — masih tercatat di persediaan sebagai " + b.kelompok; }
        }
        const pilR = pil ? P.rekPilihanAsli(c, i, x.nama) : "", rek = pil ? pilR || (pil === "-" && !P.kelKode(s.rek) ? s.rek : "") : s.rek;
        hasil.push({ c, i, x, k: D.petaKeg[c.kegiatan], pil, pilR, rek: rek || "", saran: s, kode: pil || s.kode, status: pil ? "tetap" : s.status });
      });
    });
    return hasil.sort((a, b) => String(a.k.kode).localeCompare(String(b.k.kode), "id", { numeric: true }) || String(a.c.tglSp || "").localeCompare(String(b.c.tglSp || "")) || String(a.c.id).localeCompare(String(b.c.id)) || a.i - b.i);
  };

  App.rekeningSp = async (opsi) => {
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, K = App.K, ADMIN = App.adalahAdmin(), rekKel = K.rekeningKelompok || {};
    let D = await P.muat();
    const baris = App.barisRekeningSp(D);
    if (!baris.length) { App.toast("Belum ada SP yang berisi rincian barang.", 5000); return false; }
    baris.forEach((r) => (r.centang = r.status === "tetap" || r.status === "cocok"));   // ⚠ dan ❓ baru tercentang sesudah diperiksa
    const st = { sub: (opsi && opsi.sub) || "", cari: "", perlu: baris.some((r) => ["periksa", "tidak"].includes(r.status) && (!(opsi && opsi.sub) || r.k.id === opsi.sub)) };
    const subs = [...new Map(baris.map((r) => [r.k.id, r.k])).values()];
    // rekening persediaan yang ada di DPA sub-kegiatan (semua versi); DPA belum diunggah → semua rekening persediaan
    const cRek = {};
    const rekSub = (k) => cRek[k.id] || (cRek[k.id] = (() => {
      const RD = k.rincianDpa || {}, ada = new Set([RD.murni].concat(App.versiPerubahan(RD)).filter(Boolean).flatMap((d) => (d.rekening || []).map((r) => r.kode)));
      const semua = P.urutKelompok().filter((g) => rekKel[g]).map((g) => [rekKel[g], g]);
      return ada.size ? semua.filter(([kd]) => ada.has(kd)) : semua;
    })());
    // rekening DPA lain (makan minum, jasa, modal, …): bukan persediaan, tetapi dipakai SPJ
    const lainSub = (k) => P.rekeningSub(k).filter((x) => /^5\.(1\.02\.0[1-3]|2)/.test(x.kode) && !P.kelKode(x.kode)).sort((a, b) => a.kode.localeCompare(b.kode));
    const opsiRek = (r) => {
      const nilai = r.kode === "-" ? r.rek || "-" : r.kode, bukan = lainSub(r.k);
      if (r.kode === "-" && nilai !== "-" && !bukan.some((x) => x.kode === nilai)) bukan.push({ kode: nilai, nama: "rekening lain" });
      const ada = rekSub(r.k), lain = r.kode && r.kode !== "-" && !ada.some(([kd]) => kd === r.kode) ? [[r.kode, P.kelKode(r.kode) || "rekening lain"]] : [];
      return `<option value="">— pilih rekening —</option>` + ada.concat(lain).map(([kd, g]) => `<option value="${e(kd)}"${kd === r.kode ? " selected" : ""}>${e(kd)} ${e(g)}</option>`).join("") +
        (bukan.length ? `<optgroup label="Bukan persediaan (tetap dipakai SPJ)">${bukan.map((x) => `<option value="${e(x.kode)}"${x.kode === nilai ? " selected" : ""}>${e(x.kode)} ${e(x.nama)}</option>`).join("")}</optgroup>` : "") +
        `<option value="-"${nilai === "-" ? " selected" : ""}>✕ Bukan persediaan, rekening tidak ada di DPA</option>`;
    };

    const dlg = document.createElement("dialog");
    dlg.style.width = "min(1240px, calc(100vw - 24px))";
    dlg.innerHTML = `<div class="dialog-kepala">🏷 Rekening barang SP<div class="kecil">Rekening tiap barang di Surat Pesanan, mengikuti DPA sub-kegiatannya — dipakai persediaan dan SPJ LS</div></div>
      <div class="dialog-isi" style="max-height:72vh">
        <p class="kecil">✅ cocok dengan DPA · ⚠ perlu diperiksa · ❓ tidak ada di DPA, pilih sendiri · 🔒 sudah ditetapkan. ${ADMIN ? "Periksa barang ⚠ dan ❓, ubah rekeningnya bila salah, lalu centang kolom <b>Benar</b>. Hanya yang tercentang yang disimpan; sesudah itu aplikasi tidak menebak lagi." : "Yang bisa mengubah hanya Admin."}</p>
        <div class="baris-alat">
          <select data-sub style="max-width:520px"><option value="">Semua sub-kegiatan</option>${subs.map((k) => `<option value="${e(k.id)}"${k.id === st.sub ? " selected" : ""}>${e(k.kode)} ${e(k.nama)}</option>`).join("")}</select>
          <input type="search" data-cari placeholder="Cari nama barang…" style="min-width:180px">
          <label class="centang-ringan"><input type="checkbox" data-perlu${st.perlu ? " checked" : ""}> Hanya yang perlu diperiksa (⚠ ❓)</label>
          ${ADMIN ? '<button class="tombol kecil-btn" type="button" data-semua title="Mencentang semua barang yang sedang tampil dan sudah ada rekeningnya">☑ Yang tampil sudah benar semua</button>' : ""}
        </div>
        <div class="kecil" data-jml style="margin:4px 0"></div>
        <div class="tabel-bungkus"><table class="edit-item"><thead><tr><th style="width:34px"></th><th>Barang di SP</th><th class="angka" style="width:80px">Jumlah</th><th class="angka" style="width:100px">Harga (Rp)</th><th style="width:330px">Rekening</th><th>Keterangan</th>${ADMIN ? '<th style="width:54px">Benar</th>' : ""}</tr></thead><tbody></tbody></table></div>
      </div>
      <div class="dialog-kaki"><span class="kecil" data-info style="flex:1"></span><button class="tombol" type="button" data-tutup>Tutup</button>${ADMIN ? '<button class="tombol utama" type="button" data-simpan>💾 Simpan</button>' : ""}</div>`;
    document.body.appendChild(dlg);
    const tbody = dlg.querySelector("tbody"), ubah = new Set();
    let dasar = [];   // daftar tampil tidak berubah saat mencentang, supaya baris tidak hilang ketika sedang diperiksa
    const saring = () => {
      const q = st.cari.toLowerCase();
      dasar = baris.filter((r) => (!st.sub || r.k.id === st.sub) && (!q || String(r.x.nama).toLowerCase().includes(q)) && (!st.perlu || ["periksa", "tidak"].includes(r.status)));
    };
    const info = () => {
      const lingkup = baris.filter((r) => !st.sub || r.k.id === st.sub), h = (s) => lingkup.filter((r) => r.status === s).length;
      dlg.querySelector("[data-jml]").innerHTML = `${lingkup.length} barang: 🔒 ${h("tetap")} ditetapkan · ✅ ${h("cocok")} cocok · ⚠ ${h("periksa")} perlu diperiksa · ❓ ${h("tidak")} tidak ada di DPA${dasar.length > 400 ? ` · <b>tampil 400 dari ${dasar.length}</b>, pilih sub-kegiatan untuk melihat semuanya` : ""}`;
      const b = dlg.querySelector("[data-simpan]"), sisa = lingkup.filter((r) => !r.centang).length, n = lingkup.filter((r) => r.centang && r.kode && (r.status !== "tetap" || ubah.has(r))).length + lingkup.filter((r) => ubah.has(r) && r.pil && !r.centang).length;
      if (b) { b.textContent = `💾 Simpan ${n} barang`; b.disabled = !n; }
      dlg.querySelector("[data-info]").textContent = sisa ? sisa + " barang belum dicentang “Benar”" : "Semua barang sudah benar";
    };
    const gambar = () => {
      let kid = "", spId = "";
      tbody.innerHTML = dasar.slice(0, 400).map((r) => {
        const no = baris.indexOf(r), kol = ADMIN ? 7 : 6; let kep = "";
        if (r.k.id !== kid) { kid = r.k.id; kep += `<tr class="subtotal"><td colspan="${kol}"><b>${e(r.k.kode)} ${e(r.k.nama)}</b></td></tr>`; }
        if (r.c.id !== spId) { spId = r.c.id; kep += `<tr><td></td><td colspan="${kol - 1}" class="kecil">SP ${e(r.c.noSp || "-")} · ${e(r.c.tglSp || "")} · ${e(r.c.paket || "")}</td></tr>`; }
        return kep + `<tr data-no="${no}"><td class="tengah" title="${e(r.saran.ket)}">${TANDA[r.status]}</td><td>${e(r.x.nama)}</td><td class="angka">${App.rp(r.x.jumlah || 0)}</td><td class="angka">${App.rp(r.x.harga || 0)}</td>
          <td><select data-rek style="width:100%"${ADMIN ? "" : " disabled"}>${opsiRek(r)}</select></td><td class="kecil">${e(r.saran.ket)}</td>${ADMIN ? `<td class="tengah"><input type="checkbox" data-benar style="width:auto;min-width:0"${r.centang ? " checked" : ""}></td>` : ""}</tr>`;
      }).join("") || `<tr><td colspan="${ADMIN ? 7 : 6}" class="kosong">${st.perlu ? "Tidak ada lagi yang perlu diperiksa. Hilangkan centang “Hanya yang perlu diperiksa” untuk melihat semua barang." : "Tidak ada barang."}</td></tr>`;
      info();
    };
    const segar = () => { saring(); gambar(); };
    segar();
    dlg.querySelector("[data-sub]").onchange = (ev) => { st.sub = ev.target.value; segar(); };
    dlg.querySelector("[data-cari]").oninput = (ev) => { st.cari = ev.target.value.trim(); segar(); };
    dlg.querySelector("[data-perlu]").onchange = (ev) => { st.perlu = ev.target.checked; segar(); };
    tbody.onchange = (ev) => {
      const tr = ev.target.closest("[data-no]"); if (!tr) return;
      const r = baris[Number(tr.dataset.no)], c = tr.querySelector("[data-benar]");
      if (ev.target.matches("[data-rek]")) { const v = ev.target.value; r.kode = !v || P.kelKode(v) ? v : "-"; r.rek = v === "-" ? "" : v; r.centang = !!r.kode; c.checked = r.centang; }
      else if (ev.target.checked && !r.kode) { ev.target.checked = false; App.toast("Pilih dulu rekeningnya.", 3000); return; }
      else r.centang = ev.target.checked;
      ubah.add(r); info();
    };
    if (ADMIN) dlg.querySelector("[data-semua]").onclick = () => {
      const tampil = dasar.slice(0, 400), kosong = tampil.filter((r) => !r.kode).length;
      tampil.forEach((r) => { if (r.kode && !r.centang) { r.centang = true; ubah.add(r); } });
      gambar();
      if (kosong) App.toast(kosong + " barang belum ada rekeningnya — pilih dulu.", 5000);
    };

    return new Promise((selesai) => {
      let tersimpan = false;
      dlg.addEventListener("close", () => { dlg.remove(); selesai(tersimpan); });
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      if (ADMIN) dlg.querySelector("[data-simpan]").onclick = async (ev) => {
        const lingkup = baris.filter((r) => !st.sub || r.k.id === st.sub), per = {};
        lingkup.forEach((r) => {
          const simpan = r.centang && r.kode;
          if (!simpan && !(r.pil && ubah.has(r))) return;           // belum diperiksa → dibiarkan
          if (simpan && r.pil === r.kode && (r.kode !== "-" || r.pilR === r.rek)) return;                   // tidak berubah
          (per[r.c.id] = per[r.c.id] || []).push([r, simpan ? r.kode : ""]);
        });
        if (!Object.keys(per).length) return App.toast("Tidak ada perubahan.", 3000);
        ev.target.disabled = true;
        try {
          App.db.lupakan("kontrak");
          const kini = Object.fromEntries((await App.db.semua("kontrak")).map((c) => [c.id, c])), docs = [];
          let n = 0;
          Object.entries(per).forEach(([id, isi]) => {
            const c = kini[id]; if (!c) return;
            const R = Object.assign({}, c.rekSp || {});
            isi.forEach(([r, k]) => { const x = (c.rincian || [])[r.i]; if (!x || x.nama !== r.x.nama) return; n++; if (k) R[r.i] = k === "-" && r.rek ? { n: P.normNama(x.nama), k, r: r.rek } : { n: P.normNama(x.nama), k }; else delete R[r.i]; });
            docs.push(Object.assign({}, c, { rekSp: R }));
          });
          await App.db.simpanBanyak("kontrak", docs);
          ["kontrak", "barang"].forEach((x) => App.db.lupakan(x));
          tersimpan = true;
          D = await P.muat();
          // barang yang rekeningnya beda dengan yang tercatat, atau belum ada di Master Barang → lewat jendela Sinkron
          const pisah = App.barisRekeningSp(D).filter((r) => per[r.c.id] && r.pil && r.pil !== "-" && !P.barangSp(D, r.c, r.i)).length;
          dlg.close();
          App.toast(`✅ Rekening ${n} barang SP tersimpan.${pisah ? ` ${pisah} barang perlu ditambahkan ke Master Barang — periksa lalu simpan di jendela berikutnya.` : ""}`, 7000);
          if (pisah && App.imporBarangKontrak) await App.imporBarangKontrak({ tanpaSegar: true });
        } catch (x) { ev.target.disabled = false; App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin mengubah Kontrak." : "Gagal menyimpan: " + x.message, 7000); }
      };
      dlg.showModal();
    });
  };
})();
