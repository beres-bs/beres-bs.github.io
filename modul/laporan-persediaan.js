/* Modul: Laporan Persediaan (format baru)
   Periode : bulanan, triwulan, semester, akhir tahun, atau "s.d." (Januari s.d. bulan tertentu)
   Cakupan : per sub-kegiatan (satu / semua), rincian semua (OPD), rekap (per rekening & per sub-kegiatan),
             lembar stock opname (saldo buku + kolom hasil hitung fisik & selisih untuk diisi).
   Kolom   : No | Kode | Nama | Satuan | Harga (+PPN) | Saldo Awal | Masuk | Keluar | Saldo Akhir | Ket
             + Pengendalian Kontrak/DPA: volume kontrak/DPA, dibeli s.d. periode, sisa, nilai sisa.
   Subtotal per rekening hanya untuk NILAI (volume beda satuan tidak dijumlah). */
App.daftarModul({
  id: "laporan-persediaan",
  judul: "Cetak Laporan Persediaan",
  ikon: "📊",
  async tampil(el) {
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, K = App.K, kop = K.kop || {};
    const D = await P.muat();
    // penandatangan disesuaikan dengan tanggal akhir periode laporan (lihat gambar()): nama/gelar/pejabat saat itu
    const ttdAsli = await App.db.semua("penandatangan").catch(() => []);
    let pj = P.pejabatDari(ttdAsli), ttdSemua = App.versiPada(ttdAsli);
    const NIHIL = await App.db.semua("nihil").catch(() => []);   // bulan yang dinyatakan nihil per sub-kegiatan (menu Input per Sub-Kegiatan)
    const NR = await App.db.semua("nihilrek").catch(() => []);   // rekening belanja yang dinihilkan Admin per sub-kegiatan
    let NIHIL_REK = new Set();                                   // kelompok nihil untuk lembar sub-kegiatan yang sedang disusun
    // untuk cetak "Kontrol DPA" dan "Kontrol Kontrak/SP"
    await App.muatSkrip("inti/kontrol.js");
    const REAL = (await App.db.semua("realisasi").catch(() => [])).filter((r) => r.tahun == D.tahun);
    const PNY = await App.db.semua("penyedia").catch(() => []);
    const petaTtd = Object.fromEntries(ttdSemua.map((p) => [p.id, p]));
    const T = D.tahun, BLN = App.BULAN, n = P.n, rek = K.rekeningKelompok || {};
    const st = { jenis: "tw", bulan: App.bulanIni(), tw: Math.ceil(App.bulanIni() / 3), smt: App.bulanIni() > 6 ? 2 : 1,
      cakupan: "sub", sub: "_semua", kendali: "", habisPakai: false, sembunyiHabis: true, bidang: null };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("laporan_persediaan") || "{}")); } catch (e) {}
    st.bidang = P.bidangSah(st.bidang == null ? "" : st.bidang);   // rincian & rekap seluruh OPD hanya untuk Admin
    // Operator: cukup cetak per sub-kegiatan per bulan (sub-kegiatan & bulan mengikuti layar Barang Masuk / Keluar)
    const ADMIN = App.adalahAdmin();
    // Pemakaian SELALU dari Barang Keluar untuk operator (pilihan "habis pakai" hanya untuk Admin, mis. rekap OPD
    // yang tidak mencatat Barang Keluar)
    if (!ADMIN) st.habisPakai = false;
    if (!ADMIN) {
      st.jenis = "bulan"; st.cakupan = "sub";
      try { const tx = JSON.parse(sessionStorage.getItem("transaksi_sub") || "{}"); if (tx.sub && !sessionStorage.getItem("laporan_persediaan")) { st.sub = tx.sub; st.bulan = Number(tx.bulan) || st.bulan; } } catch (e) {}
    }
    // Tertanam di menu Persediaan per Sub-Kegiatan (tab Cetak Laporan): sub-kegiatan & bulan dari halaman induk
    const TERTANAM = App._laporanTertanam || null;
    App._laporanTertanam = null;
    if (TERTANAM) Object.assign(st, { jenis: "bulan", cakupan: "sub", sub: TERTANAM.sub, bulan: Number(TERTANAM.bulan) });

    const subList = D.kegiatan.filter((k) => App.kegBoleh(k))
      .sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }));
    const subCakupan = () => subList.filter((k) => P.dalamBidang(D, k.id, st.bidang));
    const infoBidang = () => (st.bidang !== "" ? [["Bidang", P.labelBidang(st.bidang)]] : []);
    // target kontrak/DPA untuk rincian/rekap: jumlah target sub-kegiatan dalam cakupan bidang
    const targetCakupan = (b, kendali) => {
      let v = 0, nilai = 0;
      subCakupan().forEach((k) => { const t = P.targetBarang(D, b, k.id, kendali, BATAS); if (t && t.v) { v += t.v; nilai += t.v * t.h; } });
      return v ? { v, h: nilai / v } : null;
    };
    const labelSub = (id) => id === "_tanpa" ? "Tanpa sub-kegiatan (saldo awal / belum dipilih)" : ((D.petaKeg[id] || {}).kode ? D.petaKeg[id].kode + " " : "") + ((D.petaKeg[id] || {}).nama || "");

    let BATAS = null;   // tanggal akhir periode: target kontrak/DPA yang berlaku pada tanggal ini
    function periode() {
      let dari, sampai, judul;
      if (st.jenis === "bulan") { dari = sampai = Number(st.bulan); judul = "BULAN " + BLN[dari - 1].toUpperCase() + " " + T; }
      else if (st.jenis === "tw") { const t = Number(st.tw); dari = 3 * t - 2; sampai = 3 * t; judul = "TRIWULAN " + ["I", "II", "III", "IV"][t - 1] + " TAHUN " + T; }
      else if (st.jenis === "smt") { const s = Number(st.smt); dari = s === 1 ? 1 : 7; sampai = s === 1 ? 6 : 12; judul = "SEMESTER " + (s === 1 ? "I" : "II") + " TAHUN " + T; }
      else if (st.jenis === "tahun") { dari = 1; sampai = 12; judul = "AKHIR TAHUN ANGGARAN " + T; }
      else { dari = 1; sampai = Number(st.bulan); judul = "S.D. BULAN " + BLN[sampai - 1].toUpperCase() + " " + T; }
      const akhir = P.akhirBulan(T, sampai);
      const rentang = dari === sampai ? `1 s.d. ${akhir} ${BLN[dari - 1]} ${T}` : `1 ${BLN[dari - 1]} s.d. ${akhir} ${BLN[sampai - 1]} ${T}`;
      return { dari, sampai, judul, rentang, tglAkhir: `${akhir} ${BLN[sampai - 1]} ${T}`, iso: `${T}-${String(sampai).padStart(2, "0")}-${String(akhir).padStart(2, "0")}` };
    }

    // PPTK sub-kegiatan: isian di Sub-Kegiatan, bila kosong PPTK yang paling sering di Kontrak sub-kegiatan itu
    // PPTK: dari Penandatangan (sub-kegiatan dicentang / bidang), isian Sub-Kegiatan, atau Kontrak — lihat App.pptkDari
    function pptkSub(id) {
      return App.pptkDari(id, { penandatangan: ttdSemua, kegiatan: D.kegiatan, kontrak: D.kontrak }) || { nama: "", nip: "" };
    }

    /* baris tabel untuk sekumpulan lot (satu sub-kegiatan, atau semua bila subId = null) */
    function susun(lots, subId, kendali) {
      const peta = {};
      lots.forEach((l) => {
        const k = l.barangId + "|" + l.harga + "|" + (l.barang.kelompok || "");
        const x = peta[k] || (peta[k] = { barangId: l.barangId, barang: l.barang, harga: l.harga, awal: 0, beli: 0, pakai: 0, sisa: 0, beliKum: 0, ket: [], subs: [] });
        ["awal", "beli", "pakai", "sisa", "beliKum"].forEach((f) => (x[f] += l[f]));
        l.ket.forEach((t) => { if (!x.ket.includes(t)) x.ket.push(t); });
        (l.bast || []).forEach((t) => { if (!(x.bast = x.bast || []).includes(t)) x.bast.push(t); });
        if ((l.awal || l.beli || l.pakai || l.sisa) && !x.subs.includes(l.sub)) x.subs.push(l.sub);
      });
      let rows = Object.values(peta);
      // per sub-kegiatan: barang sub-kegiatan itu SELALU tampil (nilai 0 bila belum ada Barang Masuk) supaya laporan tetap bisa dicetak.
      // Tanpa pengendalian: barang kontrak bila sudah berkontrak (barang DPA disembunyikan, kecuali Benda Pos), selain itu barang DPA.
      // Pengendalian DPA / Kontrak: semua barang DPA / kontrak.
      if (subId) {
        D.barang.forEach((b) => {
          const t = kendali ? P.targetBarang(D, b, subId, kendali, BATAS) : P.targetTampil(D, b, subId, BATAS);
          if (!t || !t.v) return;
          if (NIHIL_REK.has(P.kelompokDi(D, b, subId))) return;   // rekening dinihilkan Admin: barangnya tidak ditagihkan
          const ada = rows.filter((r) => r.barangId === b.id);
          if (ada.length) { ada[0].target = true; return; }   // saldo 0 tetap tampil karena ada di DPA / kontrak
          rows.push({ barangId: b.id, barang: P.barangDi(D, b.id, subId), harga: Math.round(t.h * 100) / 100, awal: 0, beli: 0, pakai: 0, sisa: 0, beliKum: 0, ket: [], subs: [], target: true });
        });
      }
      if (kendali) {
        const target = {};
        D.barang.forEach((b) => { const t = subId ? P.targetBarang(D, b, subId, kendali, BATAS) : targetCakupan(b, kendali); if (t && t.v) target[b.id] = t; });
        Object.keys(target).forEach((bid) => {
          const milik = rows.filter((r) => r.barangId === bid).sort((a, b) => a.harga - b.harga);
          const t = target[bid];
          if (!milik.length) { const r = { barangId: bid, barang: P.barangDi(D, bid, subId), harga: Math.round(t.h * 100) / 100, awal: 0, beli: 0, pakai: 0, sisa: 0, beliKum: 0, ket: [], subs: [] }; rows.push(r); milik.push(r); }
          const dibeli = milik.reduce((s, r) => s + r.beliKum, 0);
          milik[0].kendali = { v: t.v, dibeli, sisa: t.v - dibeli, h: t.h };
        });
      }
      // "Sembunyikan barang yang sudah habis": barang tanpa saldo & tanpa mutasi pada periode ini (habis di periode sebelumnya)
      // tidak ditampilkan; barang DPA / kontrak sub-kegiatan (belum dibeli) tetap tampil
      if (st.sembunyiHabis !== false) rows = rows.filter((r) => r.awal || r.beli || r.pakai || r.sisa || r.kendali || r.target);
      const urut = P.urutKelompok();
      const grup = {};
      rows.forEach((r) => (grup[r.barang.kelompok || "-"] = grup[r.barang.kelompok || "-"] || []).push(r));
      return urut.concat(Object.keys(grup).filter((k) => !urut.includes(k))).filter((k) => grup[k])
        .map((k) => ({ kelompok: k, rows: grup[k].sort((a, b) => String(a.barang.nama).localeCompare(b.barang.nama, "id") || a.harga - b.harga) }));
    }
    const jml = (rows, f) => rows.reduce((s, r) => s + r[f] * r.harga, 0);
    const jmlSisaK = (rows) => rows.reduce((s, r) => s + (r.kendali ? r.kendali.sisa * (r.kendali.h || r.harga) : 0), 0);

    // FORMAT KOSONG: belum ada DPA / kontrak / input apa pun → tabel tetap dicetak, satu baris per rekening persediaan bernilai "-"
    // kolKosong = jumlah kolom isian sesudah kolom uraian (colspan 3)
    const barisKosong = (kolKosong, kecuali) => P.urutKelompok().filter((k) => !(kecuali && kecuali.has(k)))
      .map((k, i) => `<tr><td class="tengah">${i + 1}</td><td colspan="3">${App.esc(rek[k] ? rek[k] + "  " : "")}${App.esc(k)}</td>${kolKosong}</tr>`).join("");
    const strip = (j) => '<td class="angka">-</td>'.repeat(j);
    const PITA_KOSONG = '<div class="pita tak-cetak">ℹ Belum ada data (DPA, kontrak, Barang Masuk / Keluar) untuk periode ini — yang tampil adalah <b>format kosong</b> dan tetap bisa dicetak / diunduh.</div>';

    const kepala = (judulUtama, p, info) => `
      <div class="ctk-judul">${App.esc(judulUtama)}<br>${App.esc(p.judul)}<br><span class="ctk-dasar">(Periode ${App.esc(p.rentang)})</span></div>
      <table class="ctk-info"><tbody>${info.map(([a, b]) => `<tr><td>${App.esc(a)}</td><td>: ${App.esc(b || "-")}</td></tr>`).join("")}</tbody></table>`;
    const kolTtd = (atas, jabatan, o) => `<div class="ttd-kol"><div>${atas}</div><div>${App.esc(jabatan)}</div><div class="ttd-ruang"></div>
      <div class="ttd-nama">${App.esc(o.nama || "(..................................)")}</div><div>${App.esc(P.nipCetak(o.nip))}</div></div>`;
    // tanda tangan: per sub-kegiatan = Pengguna Barang | Pengurus Barang | PPTK; lainnya = Pengguna Barang | (kosong) | Pengurus Barang
    const kaki = (p, pptk) => {
      const tgl = App.esc(kop.kota || "") + ", " + App.esc(p.tglAkhir);
      return `<div class="ttd ctk-ttd">${kolTtd("Mengetahui,", "Pengguna Barang / Kuasa Pengguna Barang", pj.pengguna)}` +
        (pptk ? kolTtd("&nbsp;", "Pengurus Barang Pengguna", pj.pengurus) + kolTtd(tgl, "PPTK", pptk)
              : '<div class="ttd-kol"></div>' + kolTtd(tgl, "Pengurus Barang Pengguna", pj.pengurus)) + "</div>";
    };

    /* ---------- LEMBAR 1: laporan persediaan (per sub-kegiatan / rincian semua) ---------- */
    function lembar(p, lots, subId, judulUtama, info, pptk) {
      const kendali = st.kendali || "";
      NIHIL_REK = subId ? P.rekeningNihil(NR, subId, T, p.dari, p.sampai) : new Set();
      const nihilRek = [...NIHIL_REK];
      const grup = susun(lots, subId, kendali);
      const nk = kendali ? 5 : 0;
      const nKol = 14 + nk;
      let tb = "", no = 0;
      const semua = [];
      grup.forEach((g) => {
        tb += `<tr class="ctk-tebal"><td></td><td colspan="${nKol - 1}">${App.esc(rek[g.kelompok] ? rek[g.kelompok] + "  " : "")}${App.esc(g.kelompok)}</td></tr>`;
        g.rows.forEach((r) => {
          semua.push(r);
          const kd = r.kendali;
          tb += `<tr><td class="tengah">${++no}</td><td class="kecil">${App.esc(r.barang.kode || "")}</td><td>${App.esc(r.barang.nama)}</td><td>${App.esc(r.barang.satuan || "")}</td>
            <td class="angka">${n(r.harga)}</td>
            <td class="angka">${n(r.awal)}</td><td class="angka">${n(r.awal * r.harga)}</td>
            <td class="angka">${n(r.beli)}</td><td class="angka">${n(r.beli * r.harga)}</td>
            <td class="angka">${n(r.pakai)}</td><td class="angka">${n(r.pakai * r.harga)}</td>
            <td class="angka">${n(r.sisa)}</td><td class="angka">${n(r.sisa * r.harga)}</td>
            <td class="kecil">${subId ? "" : r.subs.length ? '<span class="tak-cetak">' + App.esc(r.subs.map((s) => P.labelSub(D, s)).join("; ")) + "</span>" : ""}</td>
            ${kendali ? (kd ? `<td class="angka">${n(kd.v)}</td><td class="angka">${n(kd.dibeli)}</td><td class="angka${kd.sisa < 0 ? " merah" : ""}">${n(kd.sisa)}</td><td class="angka">${n(kd.sisa * (kd.h || r.harga))}</td>` : "<td></td><td></td><td></td><td></td>") +
              `<td class="kecil">${App.esc((r.bast || []).join("; "))}</td>` : ""}</tr>`;
        });
        tb += `<tr class="ctk-tebal"><td></td><td colspan="4">Jumlah ${App.esc(g.kelompok)}</td><td></td><td class="angka">${n(jml(g.rows, "awal"))}</td><td></td><td class="angka">${n(jml(g.rows, "beli"))}</td>
          <td></td><td class="angka">${n(jml(g.rows, "pakai"))}</td><td></td><td class="angka">${n(jml(g.rows, "sisa"))}</td><td></td>${kendali ? `<td></td><td></td><td></td><td class="angka">${n(jmlSisaK(g.rows))}</td><td></td>` : ""}</tr>`;
      });
      const nihilBln = subId ? [...new Set(NIHIL.filter((x) => x.kegiatan === subId && (x.tahun == null || x.tahun == T) && Number(x.bulan) >= p.dari && Number(x.bulan) <= p.sampai).map((x) => Number(x.bulan)))].sort((a, b) => a - b) : [];
      const formatKosong = !grup.length && !nihilBln.length;
      if (formatKosong) tb = barisKosong(strip(9) + "<td></td>" + (kendali ? strip(4) + "<td></td>" : ""), NIHIL_REK);
      else if (!grup.length) tb = `<tr><td colspan="${nKol}" class="kosong"><b>NIHIL</b> — tidak ada saldo, barang masuk maupun barang keluar pada periode ini.</td></tr>`;
      tb += `<tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="4" class="tengah">JUMLAH</td><td></td><td class="angka">${n(jml(semua, "awal"))}</td><td></td><td class="angka">${n(jml(semua, "beli"))}</td>
        <td></td><td class="angka">${n(jml(semua, "pakai"))}</td><td></td><td class="angka">${n(jml(semua, "sisa"))}</td><td></td>${kendali ? `<td></td><td></td><td></td><td class="angka">${n(jmlSisaK(semua))}</td><td></td>` : ""}</tr>`;
      const kN = kendali === "dpa" ? "DPA" : "Kontrak";
      return `<section class="lembar-cetak" data-nama="${App.esc((subId ? (D.petaKeg[subId] || {}).kode || "Sub" : "Rincian").slice(-14))}" data-label="${App.esc(["Laporan Persediaan", subId ? labelSub(subId) : "Rincian", p.judul].filter(Boolean).join(" · "))}">
        ${kepala(judulUtama, p, info)}
        <table class="ctk-tabel"><thead>
          <tr><th rowspan="2">No</th><th rowspan="2">Kode Barang</th><th rowspan="2">Nama Barang</th><th rowspan="2">Satuan</th><th rowspan="2">Harga Satuan (Rp)<br><span style="font-weight:normal;font-size:9px">termasuk PPN</span></th>
            <th colspan="2">Saldo Awal</th><th colspan="2">Masuk (Pembelian)</th><th colspan="2">Keluar (Pemakaian)</th><th colspan="2">Saldo Akhir</th><th rowspan="2">Ket</th>
            ${kendali ? `<th colspan="5">Pengendalian ${kN}</th>` : ""}</tr>
          <tr><th>Vol</th><th>Nilai</th><th>Vol</th><th>Nilai</th><th>Vol</th><th>Nilai</th><th>Vol</th><th>Nilai</th>
            ${kendali ? `<th>Volume ${kN}</th><th>Dibeli s.d. periode</th><th>Sisa Vol</th><th>Nilai Sisa</th><th>No. &amp; Tgl BAST / BASTHP</th>` : ""}</tr>
          <tr class="ctk-nomor"><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7=5×6</th><th>8</th><th>9=5×8</th><th>10</th><th>11=5×10</th><th>12=6+8−10</th><th>13=5×12</th><th>14</th>
            ${kendali ? "<th>15</th><th>16</th><th>17=15−16</th><th>18=5×17</th><th>19</th>" : ""}</tr>
        </thead><tbody>${tb}</tbody></table>
        ${formatKosong ? PITA_KOSONG : ""}
        ${subId && semua.length && !semua.some((r) => r.awal || r.beli || r.pakai || r.sisa) && !nihilBln.length ? `<div class="pita tak-cetak">⚠ Barang Masuk / Keluar sub-kegiatan ini belum diinput untuk periode ini — barang dari DPA / kontrak ditampilkan dengan nilai 0. Input di menu <a href="#/persediaan-sub">Persediaan per Sub-Kegiatan</a> (tab Barang Masuk / Barang Keluar), atau nyatakan Nihil.</div>` : ""}
        ${subId && !st.habisPakai && semua.some((r) => r.beli) && !D.keluar.some((k) => k.kegiatan === subId && Number(k.bulan) >= p.dari && Number(k.bulan) <= p.sampai)
          ? `<div class="pita tak-cetak">ℹ Barang Keluar (pemakaian) periode ini belum diisi, jadi saldo akhir masih sama dengan stok. Bila barang sudah dipakai, isi di <a href="#/persediaan-sub">Persediaan per Sub-Kegiatan</a> → tab 📤 Barang Keluar (tombol “⤓ Input dari Kontrak / DPA” mengisi sesuai stok).</div>` : ""}
        ${nihilBln.length ? `<div class="ctk-catatan"><b>Keterangan NIHIL:</b> tidak ada barang masuk dan barang keluar pada bulan ${nihilBln.map((x) => BLN[x - 1]).join(", ")} ${T}.</div>` : ""}
        ${nihilRek.length ? `<div class="ctk-catatan"><b>Keterangan NIHIL per rekening:</b> tidak ada pembelian maupun pemakaian pada rekening ${nihilRek.map((k) => App.esc((rek[k] ? rek[k] + " " : "") + k)).join("; ")} periode ini.</div>` : ""}
        <div class="ctk-catatan">Harga satuan = harga perolehan termasuk PPN. Masuk dicatat menurut tanggal barang diterima (BAST). ${kendali ? `Kolom 15–19 adalah pengendalian ${kN} (bukan bagian laporan persediaan): volume ${kN} yang berlaku per ${p.tglAkhir}${kendali === "kontrak" ? " (kontrak/adendum bertanggal sesudahnya belum dihitung)" : " (DPA Perubahan dipakai setelah tanggal pengesahannya)"}; "dibeli s.d. periode" = pembelian Januari s.d. akhir periode; kolom 19 = No. &amp; tanggal BAST pembelian periode ini.` : ""}</div>
        ${kaki(p, pptk)}</section>`;
    }

    /* ---------- REKAP: per rekening & per sub-kegiatan (nilai) ---------- */
    function rekap(p, lots) {
      const kendali = st.kendali || "";
      const kN = kendali === "dpa" ? "DPA" : "Kontrak";
      const nilai = (ls) => ({ awal: ls.reduce((s, l) => s + l.awal * l.harga, 0), beli: ls.reduce((s, l) => s + l.beli * l.harga, 0), pakai: ls.reduce((s, l) => s + l.pakai * l.harga, 0), sisa: ls.reduce((s, l) => s + l.sisa * l.harga, 0) });
      const nilaiTarget = (subId, kel) => !kendali ? 0 : subId ? D.barang.reduce((s, b) => { const t = P.targetBarang(D, b, subId, kendali, BATAS); return s + (t && (!kel || P.kelompokDi(D, b, subId) === kel) ? t.v * t.h : 0); }, 0)
        : subCakupan().reduce((s, k) => s + nilaiTarget(k.id, kel), 0);
      // sisa kontrak/DPA dihitung per sub-kegiatan (sama dengan lembar per sub), lalu dijumlah per kelompok / per sub
      const sisaK = {};   // sisaK[sub][kelompok] = nilai sisa
      if (kendali) subCakupan().forEach((k) => {
        susun(lots.filter((l) => l.sub === k.id), k.id, kendali).forEach((g) => {
          const v = jmlSisaK(g.rows);
          if (v) ((sisaK[k.id] = sisaK[k.id] || {})[g.kelompok] = v);
        });
      });
      const sisaDari = (subId, kel) => Object.entries(sisaK).filter(([s]) => !subId || s === subId)
        .reduce((t, [, per]) => t + Object.entries(per).filter(([k]) => !kel || k === kel).reduce((a, [, v]) => a + v, 0), 0);
      const kol = (x, tgt, sisa) => `<td class="angka">${n(x.awal)}</td><td class="angka">${n(x.beli)}</td><td class="angka">${n(x.pakai)}</td><td class="angka">${n(x.sisa)}</td>${kendali ? `<td class="angka">${n(tgt)}</td><td class="angka">${n(sisa)}</td>` : ""}`;
      const kelompok = P.urutKelompok().concat([...new Set(lots.map((l) => l.barang.kelompok || "-"))].filter((k) => !P.urutKelompok().includes(k)));
      let tA = "", no = 0;
      const all = nilai(lots);
      kelompok.forEach((k) => {
        const ls = lots.filter((l) => (l.barang.kelompok || "-") === k);
        const tgt = nilaiTarget(null, k);
        if (!ls.length && !tgt) return;
        const subsK = [...new Set(ls.filter((l) => l.awal || l.beli || l.pakai || l.sisa).map((l) => l.sub))];
        tA += `<tr><td class="tengah">${++no}</td><td>${App.esc(rek[k] || "")}</td><td>${App.esc(k)}</td>${kol(nilai(ls), tgt, sisaDari(null, k))}<td class="kecil">${App.esc(subsK.map((s) => P.labelSub(D, s)).join("; "))}</td></tr>`;
      });
      const rekapKosong = !tA;
      if (rekapKosong) kelompok.forEach((k) => (tA += `<tr><td class="tengah">${++no}</td><td>${App.esc(rek[k] || "")}</td><td>${App.esc(k)}</td>${kol(nilai([]), 0, 0)}<td></td></tr>`));
      tA += `<tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="2" class="tengah">JUMLAH</td>${kol(all, nilaiTarget(null, null), sisaDari(null, null))}<td></td></tr>`;
      // per sub-kegiatan, dikelompokkan per bidang
      const perSub = {};
      lots.forEach((l) => (perSub[l.sub] = perSub[l.sub] || []).push(l));
      let ids = subCakupan().map((k) => k.id).filter((id) => perSub[id] || nilaiTarget(id, null)).concat(perSub._tanpa ? ["_tanpa"] : []);
      if (!ids.length) ids = subCakupan().map((k) => k.id);   // format kosong: semua sub-kegiatan dengan nilai "-"
      const perBidang = {};
      ids.forEach((id) => { const b = id === "_tanpa" ? "Lainnya" : App.bidangSubKeg(D.petaKeg[id]); (perBidang[b] = perBidang[b] || []).push(id); });
      const ROM = ["I", "II", "III", "IV", "V", "VI", "VII"];
      let tB = "";
      (K.bidang || []).concat(Object.keys(perBidang).filter((b) => !(K.bidang || []).includes(b))).filter((b) => perBidang[b]).forEach((b, i) => {
        tB += `<tr class="ctk-tebal"><td class="tengah">${ROM[i] || i + 1}</td><td colspan="${kendali ? 7 : 5}">${App.esc(b)}</td></tr>`;
        perBidang[b].forEach((id, j) => { const ls = perSub[id] || []; tB += `<tr><td class="tengah">${j + 1}</td><td>${App.esc(labelSub(id))}</td>${kol(nilai(ls), id === "_tanpa" ? 0 : nilaiTarget(id, null), id === "_tanpa" ? 0 : sisaDari(id, null))}</tr>`; });
      });
      tB += `<tr class="ctk-tebal ctk-jumlah"><td></td><td class="tengah">JUMLAH</td>${kol(all, nilaiTarget(null, null), sisaDari(null, null))}</tr>`;
      const kepKol = `<th>Saldo Awal (Rp)</th><th>Masuk (Rp)</th><th>Keluar (Rp)</th><th>Saldo Akhir (Rp)</th>${kendali ? `<th>Nilai ${kN} (Rp)</th><th>Sisa ${kN} belum dibeli (Rp)</th>` : ""}`;
      return `<section class="lembar-cetak" data-nama="Rekap">
        ${kepala("REKAPITULASI LAPORAN PERSEDIAAN BARANG PAKAI HABIS", p, infoOpd())}
        ${rekapKosong ? PITA_KOSONG : ""}
        <p class="kecil"><b>A. Per Rekening / Kelompok Barang</b></p>
        <table class="ctk-tabel"><thead><tr><th>No</th><th>Kode Rekening</th><th>Kelompok Barang</th>${kepKol}<th>Sumber Sub Kegiatan</th></tr></thead><tbody>${tA}</tbody></table>
        <p class="kecil" style="margin-top:12px"><b>B. Per Bidang / Sub-Kegiatan</b></p>
        <table class="ctk-tabel"><thead><tr><th>No</th><th>Bidang / Sub Kegiatan</th>${kepKol}</tr></thead><tbody>${tB}</tbody></table>
        <div class="ctk-catatan">*) Bagi OPD yang memiliki UPTD. Nilai = volume × harga satuan perolehan (termasuk PPN); volume antar-barang tidak dijumlahkan karena satuannya berbeda.</div>
        ${kaki(p, null)}</section>`;
    }

    /* ---------- LEMBAR 2: hasil stock opname (saldo buku; fisik & selisih diisi tangan) ---------- */
    function opname(p, lots, subId, info) {
      const grup = susun(lots, subId, "");
      let tb = "", no = 0, tot = 0;
      grup.forEach((g) => {
        tb += `<tr class="ctk-tebal"><td></td><td colspan="12">${App.esc(rek[g.kelompok] ? rek[g.kelompok] + "  " : "")}${App.esc(g.kelompok)}</td></tr>`;
        g.rows.filter((r) => r.sisa || st.sembunyiHabis === false).forEach((r) => {
          tot += r.sisa * r.harga;
          tb += `<tr><td class="tengah">${++no}</td><td class="kecil">${App.esc(r.barang.kode || "")}</td><td>${App.esc(r.barang.nama)}</td><td>${App.esc(r.barang.satuan || "")}</td><td class="angka">${n(r.harga)}</td>
            <td class="angka">${n(r.sisa)}</td><td class="angka">${n(r.sisa * r.harga)}</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`;
        });
      });
      if (!grup.length) tb = barisKosong(strip(3) + "<td></td>".repeat(6));
      else if (!no) tb += `<tr><td colspan="13" class="kosong">Saldo persediaan menurut buku per ${App.esc(p.tglAkhir)} nihil.</td></tr>`;
      tb += `<tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="5" class="tengah">JUMLAH</td><td class="angka">${n(tot)}</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`;
      return `<section class="lembar-cetak" data-nama="Stock Opname">
        <div class="ctk-judul">LAPORAN HASIL STOCK OPNAME BARANG PERSEDIAAN<br>PER ${App.esc(p.tglAkhir.toUpperCase())}</div>
        <table class="ctk-info"><tbody>${info.map(([a, b]) => `<tr><td>${App.esc(a)}</td><td>: ${App.esc(b || "-")}</td></tr>`).join("")}</tbody></table>
        <table class="ctk-tabel"><thead>
          <tr><th rowspan="2">No</th><th rowspan="2">Kode Barang</th><th rowspan="2">Nama Barang</th><th rowspan="2">Satuan</th><th rowspan="2">Harga Satuan (Rp)</th>
            <th colspan="2">Saldo Menurut Buku</th><th colspan="2">Hasil Hitung Fisik</th><th colspan="2">Selisih (Fisik − Buku)</th><th rowspan="2" colspan="2">Keterangan<br><span style="font-weight:normal;font-size:9px">(rusak / hilang / kedaluwarsa)</span></th></tr>
          <tr><th>Vol</th><th>Nilai</th><th>Vol</th><th>Nilai</th><th>Vol</th><th>Nilai</th></tr>
          <tr class="ctk-nomor"><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7=5×6</th><th>8</th><th>9=5×8</th><th>10=8−6</th><th>11=9−7</th><th colspan="2">12</th></tr>
        </thead><tbody>${tb}</tbody></table>
        <div class="ctk-catatan">Kolom 8–12 diisi tim saat penghitungan fisik dan dituangkan dalam Berita Acara Stock Opname. Hasil hitung fisik menjadi saldo awal periode berikutnya.</div>
        <div class="ttd ctk-ttd">
          ${kolTtd("Mengetahui,", "Pengguna Barang / Kuasa Pengguna Barang", pj.pengguna)}
          ${kolTtd("&nbsp;", "Saksi / Anggota Tim", { nama: "", nip: "" })}
          ${kolTtd(App.esc(kop.kota || "") + ", " + App.esc(p.tglAkhir), "Pengurus Barang Pengguna", pj.pengurus)}
        </div></section>`;
    }

    function infoSub(id) {
      const k = D.petaKeg[id] || {};
      return [["Nama Perangkat Daerah", kop.opd || K.instansi], ["Bidang", id === "_kosong" ? (st.bidang ? P.labelBidang(st.bidang) : "-") : id === "_tanpa" ? "-" : App.bidangSubKeg(k)], ["Pengguna Barang", pj.pengguna.nama],
        ["Kuasa Pengguna Barang *)", kop.kuasaPenggunaBarang || "-"], ["Sub Kegiatan", labelSub(id)], ["PPTK / Penanggung Jawab", id === "_tanpa" ? "-" : pptkSub(id).nama]];
    }
    const infoOpd = () => [["Nama Perangkat Daerah", kop.opd || K.instansi], ["Pengguna Barang", pj.pengguna.nama], ["Kuasa Pengguna Barang *)", kop.kuasaPenggunaBarang || "-"]].concat(infoBidang());

    function gambar() {
      try { sessionStorage.setItem("laporan_persediaan", JSON.stringify(st)); } catch (e) {}
      const p = periode();
      BATAS = p.iso;
      App.identitas.pakai(p.iso);   // nama dinas pada akhir periode laporan
      pj = P.pejabatDari(ttdAsli, p.iso); ttdSemua = App.versiPada(ttdAsli, p.iso);
      const lots = P.hitungPeriode(D, p.dari, p.sampai, { habisPakai: st.habisPakai })
        .filter((l) => P.dalamBidang(D, l.sub, st.bidang));
      let html = "";
      const subIds = () => {
        if (st.sub !== "_semua") return [st.sub];
        const ada = new Set(lots.filter((l) => l.awal || l.beli || l.pakai || l.sisa).map((l) => l.sub));
        // sub-kegiatan dengan mutasi persediaan, ATAU yang sudah punya barang DPA / kontrak (walau Barang Masuk belum diinput)
        const ids = subCakupan().map((k) => k.id).filter((id) => ada.has(id) || D.barang.some((b) => P.targetBarang(D, b, id, "kontrak", BATAS) || P.targetBarang(D, b, id, "dpa", BATAS)));
        if (ada.has("_tanpa")) ids.push("_tanpa");
        // belum ada data sama sekali → format kosong untuk semua sub-kegiatan; belum ada sub-kegiatan (DPA belum diunggah) → satu lembar kosong
        return ids.length ? ids : subCakupan().length ? subCakupan().map((k) => k.id) : ["_kosong"];
      };
      if (st.cakupan === "sub") {
        const ids = subIds();
        html = ids.map((id) => lembar(p, lots.filter((l) => l.sub === id), id, "LAPORAN PERSEDIAAN BARANG PAKAI HABIS PER SUB KEGIATAN", infoSub(id), id === "_tanpa" ? null : pptkSub(id))).join("");
      } else if (st.cakupan === "kontrol" || st.cakupan === "kontrolk") {
        const ids = subIds().filter((id) => id !== "_tanpa");
        html = ids.map((id) => App.htmlKontrolPersediaan(D, { jenis: st.cakupan === "kontrol" ? "dpa" : "kontrak", sub: id, bulan: p.sampai, realisasi: REAL, penyedia: PNY, pejabat: pj, pptk: pptkSub(id), nihilRek: P.rekeningNihil(NR, id, T, p.sampai, p.sampai) }).html).join("")
          || '<div class="pita">Belum ada sub-kegiatan dengan barang DPA / kontrak.</div>';
      } else if (st.cakupan === "rincian") {
        html = lembar(p, lots, null, "LAPORAN PERSEDIAAN BARANG PAKAI HABIS (RINCIAN)", infoOpd(), null);
      } else if (st.cakupan === "rekap") {
        html = rekap(p, lots);
      } else {
        html = st.sub === "_semua" ? opname(p, lots, null, infoOpd()) : opname(p, lots.filter((l) => l.sub === st.sub), st.sub, infoSub(st.sub));
      }
      el.querySelector(".wadah-cetak").innerHTML = html;
      document.getElementById("kop-cetak").innerHTML = "";
      el.querySelector(".p-bulan").hidden = !(st.jenis === "bulan" || st.jenis === "sd");
      el.querySelector(".p-tw").hidden = st.jenis !== "tw";
      el.querySelector(".p-smt").hidden = st.jenis !== "smt";
      el.querySelector(".p-sub").hidden = !(st.cakupan === "sub" || st.cakupan === "opname" || /^kontrol/.test(st.cakupan));
      el.querySelector(".p-kendali").hidden = st.cakupan === "opname" || /^kontrol/.test(st.cakupan);
      el.querySelectorAll("[data-kendali]").forEach((b) => b.classList.toggle("utama", b.dataset.kendali === (st.kendali || "")));
    }

    const opsi = (arr, v) => arr.map(([a, b]) => `<option value="${a}"${String(a) === String(v) ? " selected" : ""}>${b}</option>`).join("");
    const sembunyi = TERTANAM ? " hidden" : "";
    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 8mm 8mm; }</style>
      ${TERTANAM ? "" : `<h1>Cetak Laporan Persediaan</h1>
      <p class="ket">${ADMIN ? "Laporan persediaan per sub-kegiatan, rincian dan rekap OPD, untuk bulan, triwulan, semester, akhir tahun, atau s.d. bulan tertentu; plus lembar stock opname." : "Laporan persediaan per sub-kegiatan per bulan. Walau bulan itu kosong, barang DPA / kontrak sub-kegiatan tetap ditampilkan."} Dicetak F4 mendatar.</p>`}
      <div class="kartu tak-cetak">
        <div class="baris-alat"${sembunyi}>
          <label>Periode <select class="c-jenis">${opsi(ADMIN ? [["bulan", "Bulanan"], ["tw", "Triwulan"], ["smt", "Semester"], ["tahun", "Akhir tahun (Jan–Des)"], ["sd", "s.d. bulan (Jan s.d. …)"]] : [["bulan", "Bulanan"]], st.jenis)}</select></label>
          <label class="p-bulan">Bulan <select class="c-bulan">${opsi(App.pilihanBulan().map((b) => [b.nilai, b.label]), st.bulan)}</select></label>
          <label class="p-tw">Triwulan <select class="c-tw">${opsi([[1, "I (Jan–Mar)"], [2, "II (Apr–Jun)"], [3, "III (Jul–Sep)"], [4, "IV (Okt–Des)"]], st.tw)}</select></label>
          <label class="p-smt">Semester <select class="c-smt">${opsi([[1, "I (Jan–Jun)"], [2, "II (Jul–Des)"]], st.smt)}</select></label>
        </div>
        <div class="baris-alat"${sembunyi}>
          <label>Cetak <select class="c-cakupan">${opsi(ADMIN ? [["sub", "Per sub-kegiatan"], ["kontrol", "Kontrol DPA per sub-kegiatan"], ["kontrolk", "Kontrol Kontrak/SP per sub-kegiatan"], ["rincian", "Rincian semua barang (OPD)"], ["rekap", "Rekap (per rekening & per sub-kegiatan)"], ["opname", "Lembar stock opname"]] : [["sub", "Per sub-kegiatan"], ["kontrol", "Kontrol DPA per sub-kegiatan"], ["kontrolk", "Kontrol Kontrak/SP per sub-kegiatan"]], st.cakupan)}</select></label>
          <label class="p-sub">Sub-kegiatan <select class="c-sub" style="max-width:420px">${opsi([["_semua", "— Semua sub-kegiatan (satu halaman per sub) —"]].concat(subList.map((k) => [k.id, labelSub(k.id)]), [["_tanpa", labelSub("_tanpa")]]), st.sub)}</select></label>
          <label${ADMIN ? "" : ' hidden'}>Cakupan <select class="c-bidang" style="max-width:340px">${P.pilihanBidang().map((o) => `<option value="${App.esc(o.nilai)}"${o.nilai === st.bidang ? " selected" : ""}>${App.esc(o.label)}</option>`).join("")}</select></label>
        </div>
        <div class="baris-alat p-kendali">
          <span class="kecil">Tampilan:</span>
          <button class="tombol" type="button" data-kendali="">Laporan persediaan</button>
          <button class="tombol" type="button" data-kendali="dpa">Pengendalian DPA</button>
          <button class="tombol" type="button" data-kendali="kontrak">Pengendalian Kontrak</button>
          <span class="kecil">Pengendalian = semua barang DPA / kontrak + sisa volume + No. &amp; tanggal BAST.</span>
        </div>
        <div class="baris-alat">
          <label class="centang-ringan" title="Barang yang saldonya sudah 0 sebelum periode ini dan tidak ada pembelian / pemakaian pada periode ini"><input type="checkbox" class="c-sembunyi"${st.sembunyiHabis !== false ? " checked" : ""}> Sembunyikan barang yang sudah habis</label>
          ${ADMIN ? `<label class="centang-ringan" title="Khusus Admin: untuk rekap bila Barang Keluar tidak dicatat"><input type="checkbox" class="c-habis"${st.habisPakai ? " checked" : ""}> Abaikan Barang Keluar — anggap semua barang habis dipakai di bulan dibeli (khusus Admin)</label>` : ""}
        </div>
        <div class="baris-alat">
          <button class="tombol utama" data-cetak>🖨 Cetak</button>
          <button class="tombol" data-pdf>⤓ PDF</button>
          <button class="tombol" data-excel>⤓ Excel</button>
          <span class="kecil">Pemakaian = Barang Keluar yang diinput; saldo akhir = saldo awal + pembelian − pemakaian (terbawa ke bulan berikutnya).</span>
        </div>
      </div>
      <div class="wadah-cetak"></div>`;
    const ikat = (sel, kunci, ambil) => (el.querySelector(sel).onchange = (e) => { st[kunci] = ambil(e.target); gambar(); });
    ikat(".c-jenis", "jenis", (x) => x.value);
    ikat(".c-bulan", "bulan", (x) => Number(x.value));
    ikat(".c-tw", "tw", (x) => Number(x.value));
    ikat(".c-smt", "smt", (x) => Number(x.value));
    ikat(".c-cakupan", "cakupan", (x) => x.value);
    ikat(".c-bidang", "bidang", (x) => x.value);
    ikat(".c-sub", "sub", (x) => x.value);
    el.querySelectorAll("[data-kendali]").forEach((b) => (b.onclick = () => { st.kendali = b.dataset.kendali; gambar(); }));
    if (ADMIN) ikat(".c-habis", "habisPakai", (x) => x.checked);
    ikat(".c-sembunyi", "sembunyiHabis", (x) => x.checked);
    // beberapa lembar (mis. semua sub-kegiatan) → dicetak satu per satu agar nomor halaman tiap sub-kegiatan mulai dari 1
    el.querySelector("[data-cetak]").onclick = () => App.cetakPerLembar(el.querySelector(".wadah-cetak"));
    // unduh langsung, tampilan sama dengan cetakan (tiap sub-kegiatan: halaman PDF sendiri / sheet Excel sendiri)
    const namaUnduh = () => { const p = periode(); return (st.cakupan === "kontrol" ? "Kontrol DPA " : st.cakupan === "kontrolk" ? "Kontrol Kontrak SP " : "Laporan Persediaan ") + (st.sub !== "_semua" && D.petaKeg[st.sub] ? D.petaKeg[st.sub].kode + " " : "") + p.judul.replace(/[^\w .-]/g, ""); };
    el.querySelector("[data-pdf]").onclick = () => App.unduh("pdf", el.querySelector(".wadah-cetak"), namaUnduh());
    el.querySelector("[data-excel]").onclick = () => App.unduh("excel", el.querySelector(".wadah-cetak"), namaUnduh());    if (st.sub !== "_semua" && st.sub !== "_tanpa" && !D.petaKeg[st.sub]) st.sub = "_semua";
    gambar();
  },
});
