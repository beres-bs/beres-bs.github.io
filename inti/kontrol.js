/* =====================================================================
   KONTROL PERSEDIAAN per sub-kegiatan, s.d. bulan tertentu — DUA lembar terpisah:
   App.htmlKontrolPersediaan(D, { jenis: "dpa" | "kontrak", sub, bulan, realisasi, penyedia, pejabat, pptk, nihilRek }) → { html }
   jenis "dpa"     : A. per rekening — pagu DPA · nilai barang DPA · pembelian (BAST) · SPJ Fungsional · sisa pagu
                     B. per barang   — DPA (vol, harga, nilai) · dibeli (BAST) · sisa DPA
   jenis "kontrak" : A. per rekening — pagu DPA · nilai kontrak/SP · pembelian (BAST) · sisa kontrak
                     B. per barang   — kontrak (vol, harga+PPN, nilai, No. SP) · dibeli (BAST) · sisa kontrak
                     C. daftar SP yang berisi barang persediaan
   Dipakai menu Persediaan per Sub-Kegiatan (tab Kontrol DPA, Kontrol Kontrak/SP) dan Cetak Laporan Persediaan.
   ===================================================================== */
(function () {
  App.htmlKontrolPersediaan = (D, o) => {
    const P = App.Persediaan, K = App.K, T = D.tahun, DPA = o.jenis !== "kontrak", BLN = App.BULAN, sub = o.sub, m = Number(o.bulan);
    const k = D.petaKeg[sub] || {};
    const batas = `${T}-${String(m).padStart(2, "0")}-${String(P.akhirBulan(T, m)).padStart(2, "0")}`;
    const rekKel = K.rekeningKelompok || {};
    const n = (v) => (Number(v) ? App.rp(Math.round(v)) : "-");
    const nv = (v) => (v ? App.rp(Math.round(v * 100) / 100) : "-");
    const petaK = Object.fromEntries((D.kontrak || []).map((c) => [c.id, c]));
    const pny = Object.fromEntries((o.penyedia || []).map((p) => [p.id, p]));

    // DPA versi berlaku pada akhir bulan (Perubahan setelah tanggal pengesahannya)
    // (DPA bisa berubah lebih dari sekali: perubahan terakhir yang sudah disahkan s.d. akhir bulan ini)
    const RB = App.rincianBerlaku(k.rincianDpa, batas);
    const versi = RB ? RB.versi : null;
    const rekDpa = (RB && RB.data.rekening) || [];
    // Realisasi SPJ Fungsional: file terakhir s.d. bulan ini
    const fung = (o.realisasi || []).filter((r) => r.jenis === "fungsional" && Number(r.bulan) <= m && r.subs).sort((a, b) => b.bulan - a.bulan)[0];
    const fSub = fung && fung.subs[k.kode];

    // ---- per barang ----
    const baris = [];
    D.barang.forEach((b) => {
      const td = P.targetBarang(D, b, sub, "dpa", batas), tk = P.targetBarang(D, b, sub, "kontrak", batas);
      const beli = D.masuk.filter((r) => r.kegiatan === sub && r.barang === b.id && r.jenis !== "Saldo awal" && Number(r.bulan) <= m);
      if (!(td && td.v) && !(tk && tk.v) && !beli.length) return;
      const volB = beli.reduce((t, r) => t + (Number(r.jumlah) || 0), 0), nilB = beli.reduce((t, r) => t + (Number(r.jumlah) || 0) * (Number(r.harga) || 0), 0);
      const sp = [...new Set(App.kontrakBerlaku(b.kontrak, T, petaK, batas).filter((x) => x.kegiatan === sub).map((x) => (petaK[x.id] || {}).noSp || "manual"))];
      const bast = [...new Set(beli.map(P.teksBast).filter(Boolean))];
      // lembar DPA: barang DPA + yang dibeli; lembar kontrak: barang SP + yang dibeli (Benda Pos memang tanpa kontrak)
      if (DPA ? !(td && td.v) && !beli.length : !(tk && tk.v) && (!beli.length || P.bendaPos(b))) return;
      const per = [];
      if (DPA) {
        if (beli.length && !(td && td.v)) per.push("dibeli di luar DPA");
        else if (td && volB > td.v + 1e-9) per.push("dibeli melebihi DPA");
      } else {
      if (tk && tk.v && !(td && td.v) && !P.bendaPos(b)) per.push("di kontrak, tidak ada di DPA");
      if (tk && td && tk.v > td.v + 1e-9) per.push("volume kontrak > DPA");
      if (tk && td && tk.h && td.h && tk.h > td.h * 1.005 + 1) per.push("harga kontrak > DPA");
      if (tk && tk.v && volB > tk.v + 1e-9) per.push("dibeli melebihi kontrak");
      if (beli.length && !(tk && tk.v)) per.push("dibeli di luar kontrak / SP");
      }
      if (beli.some((r) => !r.noBast)) per.push("ada pembelian tanpa No. BAST");
      baris.push({ b: P.barangDi(D, b.id, sub), td, tk, volB, nilB, sp, bast, per });
    });
    const grup = {};
    baris.forEach((x) => (grup[x.b.kelompok || "-"] = grup[x.b.kelompok || "-"] || []).push(x));
    const urut = P.urutKelompok().filter((g) => grup[g]).concat(Object.keys(grup).filter((g) => !P.urutKelompok().includes(g)));
    const nil = (t) => (t && t.v ? t.v * t.h : 0);

    // ---- A. per rekening ----
    let tA = "", tot = { pagu: 0, dpa: 0, k: 0, b: 0, bk: 0, f: 0 };
    // belum ada barang DPA / kontrak / pembelian: format tetap tampil, semua rekening persediaan dengan nilai "-"
    (urut.length ? urut : P.urutKelompok()).forEach((g) => {
      const kode = rekKel[g] || "";
      const rs = grup[g] || [];
      const rd = rekDpa.find((r) => r.kode === kode);
      const pagu = rd ? Number(rd.jumlah) || 0 : null;
      const vD = rs.reduce((t, x) => t + nil(x.td), 0), vK = rs.reduce((t, x) => t + nil(x.tk), 0), vB = rs.reduce((t, x) => t + x.nilB, 0);
      const fR = fSub && fSub.rek && fSub.rek[kode] ? Number(fSub.rek[kode].sd) || 0 : null;
      const st = [];
      if (!DPA && pagu != null && vK > pagu + 1) st.push("kontrak > pagu");
      if (!DPA && vK && vB > vK + 1) st.push("pembelian > kontrak");
      if (DPA && fR != null && Math.abs(fR - vB) > 1000) st.push("BAST ≠ SPJ (" + App.rp(Math.round(vB - fR)) + ")");
      if (DPA && pagu != null && fR != null && fR > pagu + 1) st.push("SPJ > pagu");
      if (o.nihilRek && o.nihilRek.has(g)) { st.length = 0; st.push("∅ NIHIL (ditetapkan Admin)"); }
      tot.pagu += pagu || 0; tot.dpa += vD; tot.k += vK; tot.b += vB; if (vK) tot.bk += vB; tot.f += fR || 0;
      tA += `<tr><td>${App.esc(kode)}</td><td>${App.esc(g)}</td><td class="angka">${pagu == null ? "-" : n(pagu)}</td>${DPA ? `<td class="angka">${n(vD)}</td><td class="angka">${n(vB)}</td><td class="angka">${fR == null ? "-" : n(fR)}</td><td class="angka">${pagu == null || fR == null ? "-" : n(pagu - fR)}</td>`
          : `<td class="angka">${n(vK)}</td><td class="angka">${n(vB)}</td><td class="angka">${vK ? n(vK - vB) : "-"}</td>`}<td class="kecil">${st.length ? (/NIHIL/.test(st[0]) ? App.esc(st[0]) : '<span style="color:var(--bahaya)">⚠ ' + App.esc(st.join("; ")) + "</span>") : rs.length ? "✅" : "-"}</td></tr>`;
    });
    // ---- B. per barang ----
    let tB = "", no = 0;
    urut.forEach((g) => {
      tB += `<tr class="ctk-tebal"><td></td><td colspan="${DPA ? 11 : 12}">${App.esc(rekKel[g] ? rekKel[g] + "  " : "")}${App.esc(g)}</td></tr>`;
      grup[g].sort((a, b) => String(a.b.nama).localeCompare(b.b.nama, "id")).forEach((x) => {
        no++;
        const t = DPA ? x.td : x.tk, vol = t && t.v ? t.v - x.volB : null, sisa = t && t.v ? nil(t) - x.nilB : null;
        const sel = (v, teks) => `<td class="angka${v != null && v < 0 ? " merah" : ""}">${teks}</td>`;
        tB += `<tr><td class="tengah">${no}</td><td>${App.esc(x.b.nama)}</td><td>${App.esc(x.b.satuan || "")}</td>
          <td class="angka">${t ? nv(t.v) : "-"}</td><td class="angka">${t ? n(t.h) : "-"}</td><td class="angka">${n(nil(t))}</td>${DPA ? "" : `<td class="kecil">${App.esc(x.sp.join("; "))}</td>`}
          <td class="angka">${nv(x.volB)}</td><td class="angka">${n(x.nilB)}</td><td class="kecil">${App.esc(x.bast.join("; "))}</td>
          ${sel(vol, vol == null ? "-" : Math.abs(vol) < 1e-9 ? "0" : nv(vol))}${sel(sisa, sisa == null ? "-" : Math.abs(sisa) < 0.5 ? "0" : n(sisa))}
          <td class="kecil" style="color:var(--bahaya)">${x.per.length ? "⚠ " + App.esc(x.per.join("; ")) : ""}</td></tr>`;
      });
    });

    // ---- C. daftar SP ----
    // hanya SP yang berisi barang persediaan (SP makan minum, jasa, dan modal tidak ditampilkan)
    const spSub = (D.kontrak || []).filter((c) => c.kegiatan === sub && (c.tahun == null || c.tahun == T));
    const sps = spSub.filter((c) => D.barang.some((b) => { if (!(b.kontrak || {})[`${T}|${c.id}`]) return false; const p = P.pilihanDi(D, b, sub, c.id); return !(p.length && p.every((x) => x === "-")); })).sort((a, b) => String(a.tglSp || "").localeCompare(String(b.tglSp || "")));
    const tC = sps.map((c, i) => {
      const ket = (i === 0 ? "SP awal" : "SP tambahan ke-" + (i + 1)) + (c.noAdendum ? " · adendum " + c.noAdendum : "") + (c.tglSp && c.tglSp > batas ? " · bertanggal sesudah periode ini" : "");
      return `<tr><td class="tengah">${i + 1}</td><td class="kecil">${App.esc(c.noSp || "-")}</td><td>${App.esc(c.tglSp || "")}</td><td>${App.esc(c.paket || "")}</td><td>${App.esc((pny[c.penyedia] || {}).nama || "")}</td>
        <td class="angka">${c.noAdendum ? n(c.nilaiAwal) : ""}</td><td class="angka">${n(c.nilai)}</td><td class="kecil">${App.esc(ket)}</td></tr>`;
    }).join("");

    const peringatanUmum = [];
    if (!versi) peringatanUmum.push("Rincian DPA sub-kegiatan ini belum diunggah — kolom Pagu DPA rekening kosong (unggah DPA Rincian Belanja di Pusat Upload).");
    if (DPA && !fung) peringatanUmum.push("SPJ Fungsional s.d. " + BLN[m - 1] + " belum diunggah — kolom SPJ kosong.");
    const kol = (a, b) => `<tr><td>${App.esc(a)}</td><td>: ${App.esc(b || "-")}</td></tr>`;
    const pj = o.pejabat || {}, pptk = o.pptk || {};
    const ttd = (atas, jab, x) => `<div class="ttd-kol"><div>${atas}</div><div>${App.esc(jab)}</div><div class="ttd-ruang"></div><div class="ttd-nama">${App.esc(x.nama || "(..................................)")}</div><div>${App.esc(x.nip ? "NIP. " + x.nip : "NIP. ..................................")}</div></div>`;
    const NAMA = DPA ? "Kontrol DPA" : "Kontrol Kontrak/SP", sd = App.esc(BLN[m - 1]);
    const html = `<section class="lembar-cetak" data-nama="${DPA ? "DPA" : "SP"} ${App.esc(String(k.kode || "").slice(-14))}" data-label="${App.esc(NAMA + " · " + ((k.kode ? k.kode + " " : "") + (k.nama || "")) + " · s.d. " + BLN[m - 1] + " " + T)}">
      <div class="ctk-judul">KONTROL PERSEDIAAN TERHADAP ${DPA ? "DPA" : "KONTRAK / SURAT PESANAN"}<br>S.D. BULAN ${App.esc(BLN[m - 1].toUpperCase())} ${T}</div>
      <table class="ctk-info"><tbody>${kol("Sub Kegiatan", (k.kode ? k.kode + " " : "") + (k.nama || ""))}${kol("Dasar DPA", versi ? (versi === "perubahan" ? "DPA Perubahan" + (RB.dari > 1 ? " ke-" + RB.ke : "") : "DPA Murni") + (RB.data.tanggal ? " (disahkan " + RB.data.tanggal + ")" : "") : "belum ada rincian DPA")}${DPA ? kol("SPJ Fungsional", fung ? "s.d. " + BLN[fung.bulan - 1] + " " + T : "belum diunggah") : ""}</tbody></table>
      ${peringatanUmum.length ? `<div class="pita tak-cetak">${peringatanUmum.map(App.esc).join("<br>")}</div>` : ""}
      <p class="kecil"><b>A. Per rekening belanja persediaan</b></p>
      <table class="ctk-tabel"><thead><tr><th>Kode rekening</th><th>Uraian</th><th>Pagu DPA rekening</th>${DPA ? `<th>Nilai barang DPA</th><th>Pembelian (BAST) s.d. ${sd}</th><th>SPJ Fungsional s.d. ${sd}</th><th>Sisa pagu (pagu − SPJ)</th>` : `<th>Nilai kontrak / SP</th><th>Pembelian (BAST) s.d. ${sd}</th><th>Sisa kontrak (kontrak − pembelian)</th>`}<th>Status</th></tr></thead>
        <tbody>${tA}
        <tr class="ctk-tebal ctk-jumlah"><td></td><td>JUMLAH</td><td class="angka">${n(tot.pagu)}</td>${DPA ? `<td class="angka">${n(tot.dpa)}</td><td class="angka">${n(tot.b)}</td><td class="angka">${fSub ? n(tot.f) : "-"}</td><td class="angka">${fSub ? n(tot.pagu - tot.f) : "-"}</td>` : `<td class="angka">${n(tot.k)}</td><td class="angka">${n(tot.b)}</td><td class="angka">${n(tot.k - tot.bk)}</td>`}<td></td></tr></tbody></table>
      <p class="kecil" style="margin-top:10px"><b>B. Per barang</b></p>
      <table class="ctk-tabel"><thead>
        <tr><th rowspan="2">No</th><th rowspan="2">Nama barang</th><th rowspan="2">Satuan</th><th colspan="${DPA ? 3 : 4}">${DPA ? "DPA" : "Kontrak / SP"}</th><th colspan="3">Dibeli (BAST) s.d. ${sd}</th><th colspan="2">Sisa ${DPA ? "DPA" : "kontrak"}</th><th rowspan="2">Peringatan</th></tr>
        <tr><th>Vol</th><th>Harga${DPA ? "" : " (+PPN)"}</th><th>Nilai</th>${DPA ? "" : "<th>No. SP</th>"}<th>Vol</th><th>Nilai</th><th>No. &amp; tgl BAST</th><th>Vol</th><th>Nilai</th></tr></thead>
        <tbody>${tB || "<tr>" + '<td class="tengah">-</td>'.repeat(DPA ? 12 : 13) + "</tr>"}</tbody></table>
      ${DPA ? "" : `<p class="kecil" style="margin-top:10px"><b>C. Surat Pesanan / kontrak barang persediaan</b></p>
      <table class="ctk-tabel"><thead><tr><th>No</th><th>No. SP</th><th>Tanggal</th><th>Paket</th><th>Penyedia</th><th>Nilai awal</th><th>Nilai</th><th>Keterangan</th></tr></thead>
        <tbody>${tC || '<tr><td colspan="8" class="kosong">Belum ada kontrak / SP barang persediaan.</td></tr>'}</tbody></table>
      ${spSub.length > sps.length ? `<p class="kecil tak-cetak">${spSub.length - sps.length} SP lain di sub-kegiatan ini tidak ditampilkan karena tidak berisi barang persediaan (makan minum, jasa, dan lainnya).</p>` : ""}`}
      <div class="ctk-catatan">${DPA ? `DPA Perubahan dihitung bila sudah disahkan per akhir ${sd} ${T}. Pembelian = Barang Masuk (pembelian) Januari s.d. ${sd}. SPJ = kolom Jumlah SPJ s.d. bulan ini pada SPJ Fungsional (per rekening).` : `Kontrak / SP dan adendum dihitung yang sudah terbit per akhir ${sd} ${T}. Harga kontrak termasuk PPN. Pembelian = Barang Masuk (pembelian) Januari s.d. ${sd}. Benda Pos (meterai) tanpa kontrak, lihat Kontrol DPA.`}</div>
      <div class="ttd ctk-ttd">${ttd("Mengetahui,", "Pengguna Barang / Kuasa Pengguna Barang", pj.pengguna || {})}${ttd("&nbsp;", "Pengurus Barang Pengguna", pj.pengurus || {})}${ttd(App.esc(K.kop && K.kop.kota || "") + ", " + P.akhirBulan(T, m) + " " + App.esc(BLN[m - 1]) + " " + T, "PPTK", pptk)}</div>
    </section>`;
    return { html };
  };
})();
