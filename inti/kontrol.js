/* =====================================================================
   KONTROL PERSEDIAAN TERHADAP DPA & KONTRAK / SP — per sub-kegiatan, s.d. bulan tertentu
   App.htmlKontrolPersediaan(D, { sub, bulan, realisasi, penyedia, pejabat, pptk })
     → { html, excel: [[...]] }
   A. Per rekening belanja persediaan: Pagu DPA rekening · nilai DPA barang · nilai Kontrak/SP ·
      Pembelian (BAST) s.d. bulan · Realisasi SPJ Fungsional s.d. bulan · sisa pagu · status
   B. Per barang: DPA (vol, harga, nilai) · Kontrak/SP (vol, harga+PPN, nilai, No. SP) ·
      Dibeli s.d. bulan (vol, nilai, BAST) · sisa kontrak · sisa DPA · peringatan
   C. Daftar Surat Pesanan / kontrak sub-kegiatan
   Dipakai menu Persediaan per Sub-Kegiatan (tab Kontrol) dan Cetak Laporan Persediaan.
   ===================================================================== */
(function () {
  App.htmlKontrolPersediaan = (D, o) => {
    const P = App.Persediaan, K = App.K, T = D.tahun, BLN = App.BULAN, sub = o.sub, m = Number(o.bulan);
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
      const per = [];
      if (tk && tk.v && !(td && td.v) && !P.bendaPos(b)) per.push("di kontrak, tidak ada di DPA");
      if (tk && td && tk.v > td.v + 1e-9) per.push("volume kontrak > DPA");
      if (tk && td && tk.h && td.h && tk.h > td.h * 1.005 + 1) per.push("harga kontrak > DPA");
      if (tk && tk.v ? volB > tk.v + 1e-9 : td && td.v && volB > td.v + 1e-9) per.push("dibeli melebihi " + (tk && tk.v ? "kontrak" : "DPA"));
      if (beli.length && !(td && td.v) && !(tk && tk.v)) per.push("dibeli di luar DPA & kontrak");
      if (beli.some((r) => !r.noBast)) per.push("ada pembelian tanpa No. BAST");
      baris.push({ b, td, tk, volB, nilB, sp, bast, per });
    });
    const grup = {};
    baris.forEach((x) => (grup[x.b.kelompok || "-"] = grup[x.b.kelompok || "-"] || []).push(x));
    const urut = P.urutKelompok().filter((g) => grup[g]).concat(Object.keys(grup).filter((g) => !P.urutKelompok().includes(g)));
    const nil = (t) => (t && t.v ? t.v * t.h : 0);

    // ---- A. per rekening ----
    const excel = [[`KONTROL PERSEDIAAN TERHADAP DPA & KONTRAK/SP — ${k.kode || ""} ${k.nama || ""} — s.d. ${BLN[m - 1]} ${T}`], [],
      ["A. Per rekening belanja"], ["Kode rekening", "Uraian", "Pagu DPA rekening", "Nilai barang DPA", "Nilai kontrak / SP", "Pembelian (BAST) s.d.", "SPJ Fungsional s.d.", "Sisa pagu (pagu − SPJ)", "Status"]];
    let tA = "", tot = { pagu: 0, dpa: 0, k: 0, b: 0, f: 0 };
    // belum ada barang DPA / kontrak / pembelian: format tetap tampil, semua rekening persediaan dengan nilai "-"
    (urut.length ? urut : P.urutKelompok()).forEach((g) => {
      const kode = rekKel[g] || "";
      const rs = grup[g] || [];
      const rd = rekDpa.find((r) => r.kode === kode);
      const pagu = rd ? Number(rd.jumlah) || 0 : null;
      const vD = rs.reduce((t, x) => t + nil(x.td), 0), vK = rs.reduce((t, x) => t + nil(x.tk), 0), vB = rs.reduce((t, x) => t + x.nilB, 0);
      const fR = fSub && fSub.rek && fSub.rek[kode] ? Number(fSub.rek[kode].sd) || 0 : null;
      const st = [];
      if (pagu != null && vK > pagu + 1) st.push("kontrak > pagu");
      if (fR != null && Math.abs(fR - vB) > 1000) st.push("BAST ≠ SPJ (" + App.rp(Math.round(vB - fR)) + ")");
      if (pagu != null && fR != null && fR > pagu + 1) st.push("SPJ > pagu");
      if (o.nihilRek && o.nihilRek.has(g)) { st.length = 0; st.push("∅ NIHIL (ditetapkan Admin)"); }
      tot.pagu += pagu || 0; tot.dpa += vD; tot.k += vK; tot.b += vB; tot.f += fR || 0;
      tA += `<tr><td>${App.esc(kode)}</td><td>${App.esc(g)}</td><td class="angka">${pagu == null ? "-" : n(pagu)}</td><td class="angka">${n(vD)}</td><td class="angka">${n(vK)}</td><td class="angka">${n(vB)}</td>
        <td class="angka">${fR == null ? "-" : n(fR)}</td><td class="angka">${pagu == null || fR == null ? "-" : n(pagu - fR)}</td><td class="kecil">${st.length ? (/NIHIL/.test(st[0]) ? App.esc(st[0]) : '<span style="color:var(--bahaya)">⚠ ' + App.esc(st.join("; ")) + "</span>") : rs.length ? "✅" : "-"}</td></tr>`;
      excel.push([kode, g, pagu == null ? "" : pagu, vD, vK, vB, fR == null ? "" : fR, pagu == null || fR == null ? "" : pagu - fR, st.length ? st.join("; ") : rs.length ? "sesuai" : ""]);
    });
    excel.push(["", "JUMLAH", tot.pagu, tot.dpa, tot.k, tot.b, fSub ? tot.f : "", fSub ? tot.pagu - tot.f : "", ""]);

    // ---- B. per barang ----
    excel.push([], ["B. Per barang"], ["No", "Nama barang", "Satuan", "DPA vol", "DPA harga", "DPA nilai", "Kontrak vol", "Kontrak harga (+PPN)", "Kontrak nilai", "No. SP", "Dibeli s.d. vol", "Dibeli nilai", "No. & tgl BAST", "Sisa kontrak vol", "Sisa DPA nilai", "Peringatan"]);
    let tB = "", no = 0;
    urut.forEach((g) => {
      tB += `<tr class="ctk-tebal"><td></td><td colspan="15">${App.esc(rekKel[g] ? rekKel[g] + "  " : "")}${App.esc(g)}</td></tr>`;
      grup[g].sort((a, b) => String(a.b.nama).localeCompare(b.b.nama, "id")).forEach((x) => {
        no++;
        const sisaK = x.tk && x.tk.v ? x.tk.v - x.volB : null, sisaD = x.td && x.td.v ? nil(x.td) - x.nilB : null;
        tB += `<tr><td class="tengah">${no}</td><td>${App.esc(x.b.nama)}</td><td>${App.esc(x.b.satuan || "")}</td>
          <td class="angka">${x.td ? nv(x.td.v) : "-"}</td><td class="angka">${x.td ? n(x.td.h) : "-"}</td><td class="angka">${n(nil(x.td))}</td>
          <td class="angka">${x.tk ? nv(x.tk.v) : "-"}</td><td class="angka">${x.tk ? n(x.tk.h) : "-"}</td><td class="angka">${n(nil(x.tk))}</td><td class="kecil">${App.esc(x.sp.join("; "))}</td>
          <td class="angka">${nv(x.volB)}</td><td class="angka">${n(x.nilB)}</td><td class="kecil">${App.esc(x.bast.join("; "))}</td>
          <td class="angka${sisaK != null && sisaK < 0 ? " merah" : ""}">${sisaK == null ? "-" : Math.abs(sisaK) < 1e-9 ? "0" : nv(sisaK)}</td><td class="angka${sisaD != null && sisaD < 0 ? " merah" : ""}">${sisaD == null ? "-" : Math.abs(sisaD) < 0.5 ? "0" : n(sisaD)}</td>
          <td class="kecil" style="color:var(--bahaya)">${x.per.length ? "⚠ " + App.esc(x.per.join("; ")) : ""}</td></tr>`;
        excel.push([no, x.b.nama, x.b.satuan || "", x.td ? x.td.v : "", x.td ? x.td.h : "", nil(x.td), x.tk ? x.tk.v : "", x.tk ? x.tk.h : "", nil(x.tk), x.sp.join("; "), x.volB, x.nilB, x.bast.join("; "), sisaK == null ? "" : sisaK, sisaD == null ? "" : sisaD, x.per.join("; ")]);
      });
    });

    // ---- C. daftar SP ----
    const sps = (D.kontrak || []).filter((c) => c.kegiatan === sub && (c.tahun == null || c.tahun == T)).sort((a, b) => String(a.tglSp || "").localeCompare(String(b.tglSp || "")));
    excel.push([], ["C. Surat Pesanan / kontrak"], ["No", "No. SP", "Tanggal", "Paket", "Penyedia", "Nilai awal", "Nilai (setelah adendum)", "Keterangan"]);
    const tC = sps.map((c, i) => {
      const ket = (i === 0 ? "SP awal" : "SP tambahan ke-" + (i + 1)) + (c.noAdendum ? " · adendum " + c.noAdendum : "") + (c.tglSp && c.tglSp > batas ? " · bertanggal sesudah periode ini" : "");
      excel.push([i + 1, c.noSp || "", c.tglSp || "", c.paket || "", (pny[c.penyedia] || {}).nama || "", c.noAdendum ? c.nilaiAwal || "" : "", Number(c.nilai) || 0, ket]);
      return `<tr><td class="tengah">${i + 1}</td><td class="kecil">${App.esc(c.noSp || "-")}</td><td>${App.esc(c.tglSp || "")}</td><td>${App.esc(c.paket || "")}</td><td>${App.esc((pny[c.penyedia] || {}).nama || "")}</td>
        <td class="angka">${c.noAdendum ? n(c.nilaiAwal) : ""}</td><td class="angka">${n(c.nilai)}</td><td class="kecil">${App.esc(ket)}</td></tr>`;
    }).join("");

    const peringatanUmum = [];
    if (!versi) peringatanUmum.push("Rincian DPA sub-kegiatan ini belum diunggah — kolom Pagu DPA rekening kosong (unggah DPA Rincian Belanja di Pusat Upload).");
    if (!fung) peringatanUmum.push("SPJ Fungsional s.d. " + BLN[m - 1] + " belum diunggah — kolom SPJ kosong.");
    const kol = (a, b) => `<tr><td>${App.esc(a)}</td><td>: ${App.esc(b || "-")}</td></tr>`;
    const pj = o.pejabat || {}, pptk = o.pptk || {};
    const ttd = (atas, jab, x) => `<div class="ttd-kol"><div>${atas}</div><div>${App.esc(jab)}</div><div class="ttd-ruang"></div><div class="ttd-nama">${App.esc(x.nama || "(..................................)")}</div><div>${App.esc(x.nip ? "NIP. " + x.nip : "NIP. ..................................")}</div></div>`;
    const html = `<section class="lembar-cetak" data-nama="Kontrol ${App.esc(String(k.kode || "").slice(-14))}" data-label="${App.esc("Kontrol DPA & Kontrak/SP · " + ((k.kode ? k.kode + " " : "") + (k.nama || "")) + " · s.d. " + BLN[m - 1] + " " + T)}">
      <div class="ctk-judul">KONTROL PERSEDIAAN TERHADAP DPA DAN KONTRAK / SURAT PESANAN<br>S.D. BULAN ${App.esc(BLN[m - 1].toUpperCase())} ${T}</div>
      <table class="ctk-info"><tbody>${kol("Sub Kegiatan", (k.kode ? k.kode + " " : "") + (k.nama || ""))}${kol("Dasar DPA", versi ? (versi === "perubahan" ? "DPA Perubahan" + (RB.dari > 1 ? " ke-" + RB.ke : "") : "DPA Murni") + (RB.data.tanggal ? " (disahkan " + RB.data.tanggal + ")" : "") : "belum ada rincian DPA")}${kol("SPJ Fungsional", fung ? "s.d. " + BLN[fung.bulan - 1] + " " + T : "belum diunggah")}</tbody></table>
      ${peringatanUmum.length ? `<div class="pita tak-cetak">${peringatanUmum.map(App.esc).join("<br>")}</div>` : ""}
      <p class="kecil"><b>A. Per rekening belanja persediaan</b></p>
      <table class="ctk-tabel"><thead><tr><th>Kode rekening</th><th>Uraian</th><th>Pagu DPA rekening</th><th>Nilai barang DPA</th><th>Nilai kontrak / SP</th><th>Pembelian (BAST) s.d. ${App.esc(BLN[m - 1])}</th><th>SPJ Fungsional s.d. ${App.esc(BLN[m - 1])}</th><th>Sisa pagu (pagu − SPJ)</th><th>Status</th></tr></thead>
        <tbody>${tA || '<tr><td colspan="9" class="kosong">Belum ada barang persediaan DPA / kontrak / pembelian untuk sub-kegiatan ini.</td></tr>'}
        <tr class="ctk-tebal ctk-jumlah"><td></td><td>JUMLAH</td><td class="angka">${n(tot.pagu)}</td><td class="angka">${n(tot.dpa)}</td><td class="angka">${n(tot.k)}</td><td class="angka">${n(tot.b)}</td><td class="angka">${fSub ? n(tot.f) : "-"}</td><td class="angka">${fSub ? n(tot.pagu - tot.f) : "-"}</td><td></td></tr></tbody></table>
      <p class="kecil" style="margin-top:10px"><b>B. Per barang</b></p>
      <table class="ctk-tabel"><thead>
        <tr><th rowspan="2">No</th><th rowspan="2">Nama barang</th><th rowspan="2">Satuan</th><th colspan="3">DPA</th><th colspan="4">Kontrak / SP</th><th colspan="3">Dibeli (BAST) s.d. ${App.esc(BLN[m - 1])}</th><th colspan="2">Sisa</th><th rowspan="2">Peringatan</th></tr>
        <tr><th>Vol</th><th>Harga</th><th>Nilai</th><th>Vol</th><th>Harga (+PPN)</th><th>Nilai</th><th>No. SP</th><th>Vol</th><th>Nilai</th><th>No. &amp; tgl BAST</th><th>Vol kontrak</th><th>Nilai DPA</th></tr></thead>
        <tbody>${tB || "<tr>" + '<td class="tengah">-</td>'.repeat(16) + "</tr>"}</tbody></table>
      <p class="kecil" style="margin-top:10px"><b>C. Surat Pesanan / kontrak sub-kegiatan</b></p>
      <table class="ctk-tabel"><thead><tr><th>No</th><th>No. SP</th><th>Tanggal</th><th>Paket</th><th>Penyedia</th><th>Nilai awal</th><th>Nilai</th><th>Keterangan</th></tr></thead>
        <tbody>${tC || '<tr><td colspan="8" class="kosong">Belum ada kontrak / SP.</td></tr>'}</tbody></table>
      <div class="ctk-catatan">Kontrak / SP dan DPA Perubahan dihitung yang sudah berlaku per akhir ${App.esc(BLN[m - 1])} ${T}. Harga kontrak termasuk PPN. Pembelian = Barang Masuk (pembelian) Januari s.d. ${App.esc(BLN[m - 1])}. SPJ = kolom Jumlah SPJ s.d. bulan ini pada SPJ Fungsional (per rekening).</div>
      <div class="ttd ctk-ttd">${ttd("Mengetahui,", "Pengguna Barang / Kuasa Pengguna Barang", pj.pengguna || {})}${ttd("&nbsp;", "Pengurus Barang Pengguna", pj.pengurus || {})}${ttd(App.esc(K.kop && K.kop.kota || "") + ", " + P.akhirBulan(T, m) + " " + App.esc(BLN[m - 1]) + " " + T, "PPTK", pptk)}</div>
    </section>`;
    return { html, excel };
  };
})();
