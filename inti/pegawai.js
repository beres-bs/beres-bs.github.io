/* Data pegawai otomatis: Daftar Pegawai = satu-satunya sumber nama, NIP, pangkat.
   - App.pasangPilihPegawai : di formulir lain, pilih nama → isian terisi & terkunci; "Isi manual" untuk orang di luar daftar
   - App.sebarPegawai       : data pegawai diubah → Penandatangan, Daftar Ruangan, dan berkas SPJ GU / Perjalanan Dinas ikut berubah
                              (hanya isian yang tadinya sama dengan data lama; yang diketik manual tidak disentuh)
   - App.cekNip / App.periksaPegawai : NIP salah bentuk, NIP dipakai dua orang, dan data yang berbeda dengan Daftar Pegawai */
(function () {
  const teks = (v) => String(v == null ? "" : v).trim();
  const nipB = (v) => teks(v).replace(/\D/g, "");
  // nama tanpa gelar: "Ir. Budi Contoh, S.T., M.M" = "Budi Contoh, ST., MM"
  App.kunciOrang = (s) => teks(s).toLowerCase().split(",")[0].replace(/\b(drs?|dra|ir|hj?|prof|dr)\.\s*/g, "").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  App.pangkatTeks = (p) => [p.pangkat, /^PPPK/.test(p.golongan || "") ? p.golongan : p.golongan && "(" + p.golongan + ")"].filter(Boolean).join(" ");
  // tautan lewat id, lalu NAMA. NIP sengaja tidak dipakai mencari: NIP yang tertukar akan menunjuk orang yang salah.
  App.cariPegawai = (daftar, id, nama) => {
    const a = id && daftar.find((p) => p.id === id); if (a) return a;
    const k = App.kunciOrang(nama), c = k ? daftar.filter((p) => App.kunciOrang(p.nama) === k) : [];
    return c.length === 1 ? c[0] : null;
  };
  // "" = benar; NIP 18 angka: tgl lahir (8) + TMT tahun & bulan (6) + jenis kelamin (1) + urut (3)
  App.cekNip = (nip) => {
    const n = nipB(nip); if (!n) return "";
    if (n.length !== 18) return "NIP harus 18 angka (sekarang " + n.length + ")";
    const b = Number(n.slice(4, 6)), h = Number(n.slice(6, 8)), t = Number(n.slice(0, 4)), th = Number(n.slice(8, 12)), bl = Number(n.slice(12, 14));
    if (t < 1940 || t > 2015 || b < 1 || b > 12 || h < 1 || h > new Date(t, b, 0).getDate()) return "8 angka pertama bukan tanggal lahir yang benar";
    if (th < t + 15 || th > 2060 || bl < 1 || (bl > 12 && bl !== 21)) return "angka ke-9 sampai 14 bukan tahun dan bulan pengangkatan yang benar";
    return /[12]/.test(n[14]) ? "" : "angka ke-15 harus 1 atau 2";
  };

  /* Formulir: kotak "Pilih dari Daftar Pegawai" di atas isian. peta = { idIsian: (pegawai) => nilai }.
     kunci = idIsian yang tidak boleh diketik selama pegawai dipilih; isian lain hanya diisi bila masih kosong / masih isian otomatis sebelumnya. */
  App.pasangPilihPegawai = (dlg, o) => {
    const isi = (id) => dlg.querySelector("#" + id), pertama = isi(Object.keys(o.peta)[0]); if (!pertama) return null;
    const pil = o.pegawai.slice().sort((a, b) => teks(a.nama).localeCompare(teks(b.nama), "id")).map((p) => ({ nilai: p.id, label: p.nama + (nipB(p.nip) ? " — " + nipB(p.nip) : p.jabatan ? " — " + p.jabatan : "") }));
    const w = document.createElement("div"); w.className = "isian pilih-pegawai";
    w.innerHTML = `<label>👤 ${App.esc(o.judul || "Pilih dari Daftar Pegawai")}</label><div class="pilih-cari"><input type="search" class="pp-cari" placeholder="🔍 Ketik nama atau NIP…" autocomplete="off"><div class="pilih-cari-daftar" hidden></div></div>
      <label class="centang-ringan" style="margin-top:4px;font-weight:normal"><input type="checkbox" class="pp-manual"> Isi manual (orangnya tidak ada di Daftar Pegawai)</label><div class="kecil pp-ket"></div>`;
    pertama.closest(".isian").insertAdjacentElement("beforebegin", w);
    const cari = w.querySelector(".pp-cari"), man = w.querySelector(".pp-manual"), ket = w.querySelector(".pp-ket"), oto = {};
    let p = o.manual ? null : App.cariPegawai(o.pegawai, o.id, o.nama);
    man.checked = !!o.manual || (!p && !!teks(o.nama));
    const pasang = (baru) => {
      Object.entries(o.peta).forEach(([id, f]) => { const x = isi(id), kunci = o.kunci.includes(id); if (!x) return; const v = p ? teks(f(p)) : "";
        if (p && (kunci || (baru && (!x.value.trim() || x.value === oto[id])))) { x.value = v; oto[id] = v; }
        x.readOnly = kunci && !man.checked; x.style.background = x.readOnly ? "#f1f3f5" : ""; });
      cari.disabled = man.checked; cari.value = p && !man.checked ? (pil.find((x) => x.nilai === p.id) || {}).label || p.nama : "";
      ket.textContent = man.checked ? "Diketik sendiri; tidak ikut berubah bila Daftar Pegawai diperbaiki." : p ? "Nama dan NIP mengikuti Daftar Pegawai. Bila salah, perbaiki di menu Daftar Pegawai." : "Pilih nama pegawai, nanti NIP terisi sendiri.";
      if (App.pasTinggi) App.pasTinggi(dlg);
    };
    App.pasangCari(w.querySelector(".pilih-cari"), pil);
    cari.addEventListener("change", () => { const x = pil.find((y) => y.label === cari.value); if (x) { p = o.pegawai.find((y) => y.id === x.nilai); pasang(true); } });
    man.addEventListener("change", () => { if (man.checked) p = null; pasang(false); });
    pasang(false);
    return () => ({ id: p && !man.checked ? p.id : "", manual: man.checked });
  };
  App.pegawaiBertugas = async () => App.versiPada(await App.db.semua("pegawai").catch(() => []), App.isoLokal(), "Pindah / pensiun").filter((p) => p.nama && !App.TIDAK_AKTIF.includes(p.aktif));

  // isian yang mengikuti pegawai, per tempat. [isian, dari pegawai]
  const PEJABAT = [["nama", (p) => p.nama], ["nip", (p) => p.nip]], RUANG = [["pj", (p) => p.nama], ["pjNip", (p) => p.nip]];
  const SPJ = [["nama", (p) => p.nama], ["nip", (p) => p.nip], ["gol", (p) => p.golongan], ["pangkat", (p) => p.pangkat], ["jabatan", (p) => p.jabatan]];
  const sama = (f, a, b) => (/nip/i.test(f) ? nipB(a) === nipB(b) : teks(a) === teks(b));
  const orangSpj = (r) => [].concat(r.peserta || [], r.orang || []).filter((o) => o && o.pegawai);

  /* pasangan [pegawai lama, pegawai baru] → catatan yang memakai data lama ikut diperbarui */
  App.sebarPegawai = async (pasangan) => {
    const ps = pasangan.filter(([a, b]) => a && b && SPJ.concat([["g", (p) => p.golongan]]).some(([, f]) => teks(f(a)) !== teks(f(b)))); if (!ps.length) return "";
    const [ttd, rg, gu] = await Promise.all(["penandatangan", "ruangan", "spjgu"].map((k) => App.db.semua(k).catch(() => [])));
    const u = { penandatangan: [], ruangan: [], spjgu: [] }, kini = App.isoLokal();
    const ubah = (r, KOL, a, b) => { let n = 0; KOL.forEach(([f, d]) => { if (!sama(f, d(a), d(b)) || teks(d(a)) !== teks(d(b))) if (sama(f, r[f], d(a)) && teks(r[f]) !== teks(d(b))) { r[f] = d(b) || ""; n++; } }); return n; };
    const milik = (r, a, nama, id) => !r.pegawaiManual && (id ? id === a.id : !!App.kunciOrang(nama) && App.kunciOrang(nama) === App.kunciOrang(a.nama));
    ps.forEach(([a, b]) => {
      const rwA = (a.riwayatData || []).length, rwB = b.riwayatData || [], ganti = rwB.length > rwA ? rwB[rwB.length - 1].sampai : "";   // 🕘 Ganti data mulai tanggal → data lama tetap untuk dokumen lama
      ttd.filter((r) => milik(r, a, r.nama, r.pegawaiId)).forEach((r) => { const lama = { nama: r.nama, nip: r.nip || "", jabatan: r.jabatan || "", pangkat: r.pangkat || "" };
        if (ganti && (r.riwayatData || []).some((x) => x.sampai >= ganti)) return;
        if (ubah(r, PEJABAT, a, b)) { if (ganti) r.riwayatData = (r.riwayatData || []).concat([{ sampai: ganti, data: lama, waktu: new Date().toISOString() }]); if (!u.penandatangan.includes(r)) u.penandatangan.push(r); } });
      const bk = App.dataPada(b, kini);
      rg.filter((r) => milik(r, a, r.pj, r.pjPegawaiId)).forEach((r) => { if (ubah(r, RUANG, App.dataPada(a, kini), bk) && !u.ruangan.includes(r)) u.ruangan.push(r); });
      if (!ganti) gu.forEach((r) => { let n = 0; orangSpj(r).filter((o) => o.pegawai === a.id).forEach((o) => (n += ubah(o, r.status === "Sudah dibayar" ? SPJ.slice(1, 2) : SPJ, a, b)));   // sudah dibayar: hanya NIP yang dibetulkan
        if (n && !u.spjgu.includes(r)) u.spjgu.push(r); });
    });
    const NAMA = { penandatangan: "Penandatangan", ruangan: "Daftar Ruangan", spjgu: "berkas SPJ / Perjalanan Dinas" }, ok = [], gagal = [];
    for (const k of Object.keys(u)) if (u[k].length) try { await App.db.simpanBanyak(k, u[k], { aksi: "Ubah", ket: "mengikuti Daftar Pegawai" }); ok.push(u[k].length + " " + NAMA[k]); } catch (x) { gagal.push(NAMA[k]); }
    return (ok.length ? "Ikut diperbarui: " + ok.join(", ") + "." : "") + (gagal.length ? " Belum bisa diperbarui: " + gagal.join(", ") + "." : "");
  };
  // setiap penyimpanan Daftar Pegawai (Ubah, Ganti data, unggah Excel) diteruskan ke tempat lain
  const simpan = App.db.simpan, banyak = App.db.simpanBanyak;
  const lamaPg = async () => { const m = new Map((await App.db.semua("pegawai").catch(() => [])).map((p) => [p.id, p])); return m; };
  const terus = async (lama, baru) => { try { const t = await App.sebarPegawai(baru.map((b) => [lama.get(b.id), b])); if (t) setTimeout(() => App.toast("✅ " + t, 7000), 900); } catch (x) { console.warn("Sebar pegawai:", x); } };
  App.db.simpan = async function (k, d) { if (k !== "pegawai") return simpan.apply(App.db, arguments); const l = await lamaPg(), r = await simpan.apply(App.db, arguments); await terus(l, [r]); return r; };
  App.db.simpanBanyak = async function (k, d, opsi) { if (k !== "pegawai" || /pulih/i.test((opsi && opsi.aksi) || "")) return banyak.apply(App.db, arguments); const l = await lamaPg(), r = await banyak.apply(App.db, arguments); await terus(l, r); return r; };

  // sebelum pegawai disimpan: false = perbaiki dulu
  App.cekSimpanPegawai = async (d) => {
    const n = nipB(d.nip); if (!n) return true;
    const kembar = (await App.db.semua("pegawai")).find((p) => p.id !== d.id && nipB(p.nip) === n);
    if (kembar) { alert("⚠ NIP " + n + " sudah dipakai " + kembar.nama + ".\n\nSatu NIP hanya untuk satu orang. Periksa lagi NIP-nya."); return false; }
    const s = App.cekNip(n);
    return !s || confirm("⚠ Periksa NIP " + (d.nama || "") + ":\n" + s + ".\n\nOK = tetap simpan · Batal = perbaiki");
  };

  /* 🔎 Periksa data pegawai: semua yang berbeda dengan Daftar Pegawai; yang dicentang disamakan */
  App.periksaPegawai = async () => {
    const kini = App.isoLokal(), semua = await App.db.semua("pegawai"), pg = semua.map((p) => App.dataPada(p, kini)), salah = [], beda = [];
    pg.forEach((p) => { const n = nipB(p.nip); if (!n) return; const s = App.cekNip(n), k = pg.filter((q) => nipB(q.nip) === n); if (s) salah.push(`<b>${App.esc(p.nama)}</b> (${n}): ${App.esc(s)}`); if (k.length > 1 && k[0].id === p.id) salah.push(`NIP ${n} dipakai ${k.map((q) => "<b>" + App.esc(q.nama) + "</b>").join(" dan ")}`); });
    const [ttd, rg, gu] = await Promise.all(["penandatangan", "ruangan", "spjgu"].map((k) => App.db.semua(k).catch(() => [])));
    const cek = (kol, r, o, KOL, p, tempat) => { if (!p) return; const d = KOL.filter(([f, g]) => teks(g(p)) && !sama(f, o[f], g(p))); if (d.length) beda.push({ kol, r, o, d, p, tempat }); };
    ttd.filter((r) => !r.pegawaiManual && App.berlakuPada(r, kini)).forEach((r) => cek("penandatangan", r, r, PEJABAT, App.cariPegawai(pg, r.pegawaiId, r.nama), "Penandatangan · " + r.peran));
    rg.filter((r) => !r.pegawaiManual).forEach((r) => cek("ruangan", r, r, RUANG, App.cariPegawai(pg, r.pjPegawaiId, r.pj), "Ruangan · " + r.nama));
    gu.forEach((r) => orangSpj(r).forEach((o) => cek("spjgu", r, o, r.status === "Sudah dibayar" ? SPJ.slice(1, 2) : SPJ.slice(0, 2), App.cariPegawai(pg, o.pegawai, o.nama), (/^perjadin/.test(r.jenis) ? "Perjalanan Dinas" : "SPJ GU") + " · " + ((r.spt || {}).tujuan || r.tanggal || ""))));
    const dlg = document.createElement("dialog"); dlg.style.width = "min(980px,96vw)";
    dlg.innerHTML = `<div class="dialog-kepala">🔎 Periksa data pegawai</div><div class="dialog-isi">
      <h2>1. NIP di Daftar Pegawai</h2>${salah.length ? `<div class="pita">${salah.map((x) => "⚠ " + x).join("<br>")}</div><p class="kecil">Perbaiki lewat tombol Ubah di Daftar Pegawai.</p>` : '<p class="kecil">✅ Bentuk NIP benar dan tidak ada yang kembar.</p>'}
      <h2>2. Data di menu lain</h2>${beda.length ? `<p class="kecil">Yang dicentang akan disamakan dengan Daftar Pegawai. Bila Daftar Pegawai yang salah, perbaiki dulu di sana.</p><div class="tabel-bungkus"><table><thead><tr><th></th><th>Tempat</th><th>Sekarang</th><th>Daftar Pegawai</th></tr></thead><tbody>${beda.map((x, i) => `<tr><td><input type="checkbox" class="pp-sama" data-i="${i}" checked></td><td>${App.esc(x.tempat)}</td><td>${x.d.map(([f]) => App.esc(teks(x.o[f]) || "(kosong)")).join("<br>")}</td><td><b>${x.d.map(([, g]) => App.esc(teks(g(x.p)))).join("<br>")}</b></td></tr>`).join("")}</tbody></table></div>` : '<p class="kecil">✅ Penandatangan, Daftar Ruangan, dan berkas SPJ sama dengan Daftar Pegawai.</p>'}</div>
      <div class="dialog-kaki">${beda.length ? '<button type="button" class="tombol utama" data-samakan>Samakan yang dicentang</button>' : ""}<button type="button" class="tombol" data-tutup>Tutup</button></div>`;
    document.body.appendChild(dlg); dlg.addEventListener("close", () => dlg.remove()); dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
    const t = dlg.querySelector("[data-samakan]");
    if (t) t.onclick = async () => { t.disabled = true; const u = {}; let n = 0;
      dlg.querySelectorAll(".pp-sama:checked").forEach((c) => { const x = beda[Number(c.dataset.i)]; x.d.forEach(([f, g]) => (x.o[f] = g(x.p))); n++; (u[x.kol] = u[x.kol] || new Set()).add(x.r); });
      try { for (const k of Object.keys(u)) await App.db.simpanBanyak(k, [...u[k]], { aksi: "Ubah", ket: "disamakan dengan Daftar Pegawai" }); dlg.close(); App.toast(`✅ ${n} data disamakan dengan Daftar Pegawai.`, 5000); }
      catch (x) { t.disabled = false; App.toast("Gagal: " + x.message, 6000); } };
    dlg.showModal();
  };
})();