/* Modul: Laporan SPJ Bulanan (menu SPJ) — per sub-kegiatan, per bulan
   Format mengikuti berkas bendahara DATA\SPJ (2019): SPJ Fungsional, Laporan Pengeluaran Kas + Buku Kas Bantu, Rincian Perobjek.
   Sumber transaksi:
     - otomatis: pencairan menu SPJ LS yang berstatus "Sudah cair" dan sudah diisi Tanggal SP2D (LS Barang & Jasa)
     - otomatis: berkas SPJ GU & Perjalanan Dinas "Sudah dibayar"; nomor SP2D-nya dari Telaah GU yang memuat berkas itu (sp2d { no, tgl }) atau berkasnya sendiri (noSp2d, tglSp2d)
     - manual  : koleksi "spjkas" (UP/GU/TU, LS Gaji/Honor, LS lain di luar menu SPJ LS)
   Pagu per rekening = rincian DPA yang berlaku pada akhir bulan (murni / perubahan terakhir).
   Pembanding: SPJ Fungsional SIPD yang di-upload di Pusat Upload (koleksi "realisasi"). */
App.daftarModul({
  id: "spj-laporan",
  judul: "Laporan SPJ Bulanan",
  ikon: "📒",
  koleksi: ["spjkas"],
  async tampil(el) {
    await App.muatSkrip("inti/sp2d.js");
    const K = App.K, kop = K.kop || {}, e = App.esc, T = K.tahun, KOL = "spjkas";
    const KAB = kop.kabupaten || "", KOTA = kop.kota || "";
    // nama dinas yang berlaku pada akhir bulan laporan
    let OPD_SING, SING;
    const pakaiIdentitas = () => { App.identitas.pakai(bulan ? akhirBulan(bulan) : ""); SING = kop.singkat; OPD_SING = kop.singkatKop || String((kop.opdBaris || []).slice(-1)[0] || K.instansi || "").replace(/[()]/g, "").trim(); };
    const BULAN = App.BULAN;
    const bisaTulis = App.bolehTulis("spj-laporan");
    const rp = (v) => { v = Math.round(Number(v) || 0); return v ? App.rp(v) : "-"; };
    const tglPanjang = (iso) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "");
    const akhirBulan = (m) => `${T}-${String(m).padStart(2, "0")}-${String(new Date(T, m, 0).getDate()).padStart(2, "0")}`;
    const angka = (s) => { const n = Number(String(s == null ? "" : s).replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "")); return isFinite(n) ? n : 0; };
    const JENIS = { GU: "UP/GU/TU", LSG: "LS Gaji/Honor", LS: "LS Barang & Jasa" };
    const PAJAK = [["ppn", "PPN"], ["pph21", "PPh 21"], ["pph22", "PPh 22"], ["pph23", "PPh 23"], ["phr", "PHR"]];

    // ---------- data ----------
    let kegiatan = [], cair = [], kas = [], pejabat = [], kontrak = [], realisasi = [], guData = [], gagal = [];
    const aman = async (k) => { try { return await App.db.semua(k); } catch (x) { console.warn(k, x); gagal.push(k); return []; } };
    [kegiatan, cair, kas, pejabat, kontrak, realisasi, guData] = await Promise.all(["kegiatan", "spjls", KOL, "penandatangan", "kontrak", "realisasi", "spjgu"].map(aman));
    gagal = gagal.filter((k) => k !== "realisasi" && k !== "spjgu");   // pembanding SIPD: boleh tidak ada
    kegiatan = kegiatan.filter((k) => (k.tahun == null || k.tahun == T) && App.kegBoleh(k))
      .sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }));
    const bolehKeg = new Set(kegiatan.map((k) => k.id));
    const fmtLs = cair.find((x) => x.id === "_format_" + T) || {};   // format nomor surat dari menu SPJ LS
    cair = cair.filter((p) => p.tahun == T && bolehKeg.has(p.kegiatan));
    kas = kas.filter((x) => x.tahun == T && bolehKeg.has(x.kegiatan));
    guData = guData.filter((x) => x.tahun == T && bolehKeg.has(x.kegiatan));
    const cariKeg = (id) => kegiatan.find((k) => k.id === id) || {};

    let sub = "", bulan = 0, tab = "transaksi";
    try { sub = sessionStorage.getItem("spjlap_sub") || sessionStorage.getItem("spjls_sub") || ""; bulan = Number(sessionStorage.getItem("spjlap_bulan")) || 0; tab = sessionStorage.getItem("spjlap_tab") || "transaksi"; } catch (x) {}
    if (sub && !bolehKeg.has(sub)) sub = "";
    if (!bulan) { const kini = new Date(); bulan = kini.getFullYear() === Number(T) ? kini.getMonth() + 1 : Number(T) < kini.getFullYear() ? 12 : 1; }
    let tglTtd = "";
    let hanyaAda = false;
    try { hanyaAda = localStorage.getItem("beres_spjlap_hanyaada") === "1"; } catch (x) {}

    // ---------- transaksi ----------
    // bruto termasuk PPN disimpan menu SPJ LS (p.bruto); data lama: volume × harga
    const bruto = (p) => (p.bruto != null ? Number(p.bruto) || 0 : Math.round((p.items || []).reduce((s, x) => s + (Number(x.vol) || 0) * (Number(x.harga) || 0), 0)));
    const jenisPajak = (nama) => /ppn/i.test(nama) ? "ppn" : /21/.test(nama) ? "pph21" : /22/.test(nama) ? "pph22" : /23/.test(nama) ? "pph23" : /phr|pb ?1|restoran|hotel|daerah/i.test(nama) ? "phr" : "";
    function dariLs(p) {
      const b = bruto(p), c = kontrak.find((x) => x.id === p.kontrak) || {}, t = { ppn: 0, pph21: 0, pph22: 0, pph23: 0, phr: 0 };
      if (Array.isArray(p.pajakJml)) p.pajakJml.forEach((x) => { const j = jenisPajak(x.nama || ""); if (j) t[j] += Number(x.jml) || 0; });   // dihitung menu SPJ LS (PPN per barang)
      else (p.pajak || []).forEach((x) => { const j = jenisPajak(x.nama || ""); if (j) t[j] += Math.round((x.dasar === "dpp" ? b * 100 / 111 : b) * (Number(x.tarif) || 0) / 100); });
      return Object.assign({ id: "ls_" + p.id, asal: p.id, otomatis: true, kegiatan: p.kegiatan, tanggal: p.tglCair, tglSp2d: p.tglSp2d || "", noBukti: p.noSp2d || "", jenis: "LS", rekKode: p.rekKode || "", rekNama: p.rekNama || "",
        uraian: `${p.uraian || c.paket || "Pembayaran LS"} Termin ke-${p.termin}`, jumlah: b }, t);
    }
    // rekening gabungan (p.rincianRek dari menu SPJ LS): satu baris per rekening, pajak dibagi sebanding nilai
    function dariLsPecah(p) {
      const t = dariLs(p), rr = App.rekLs(p);
      if (rr.length < 2) return [Object.assign(t, { rekKode: rr[0].kode, rekNama: rr[0].nama, belumBagi: !!rr[0].belumBagi })];
      const tot = rr.reduce((s, r) => s + Number(r.jumlah), 0) || 1, kunci = ["jumlah", "ppn", "pph21", "pph22", "pph23", "phr"], sisa = {};
      kunci.forEach((k) => (sisa[k] = t[k] || 0));
      return rr.map((r, i) => {
        const x = Object.assign({}, t, { id: t.id + "_" + i, rekKode: r.kode, rekNama: r.nama, uraian: `${r.nama} Termin ke-${p.termin}`, uraianBerkas: t.uraian });
        kunci.forEach((k) => { const v = i === rr.length - 1 ? sisa[k] : Math.round((t[k] || 0) * Number(r.jumlah) / tot); x[k] = v; sisa[k] -= v; });
        return x;
      });
    }
    const lsCair = (kid = sub) => cair.filter((p) => p.kegiatan === kid && p.status === "Sudah cair");
    // SPJ GU (menu SPJ GU): berkas "Sudah dibayar" + tanggal dibayar → transaksi UP/GU/TU
    const JUDUL_GU = { toko: "", materai: "", honor: "Honorarium ", perjadin: "Perjalanan Dinas ", perjadin_dk: "Perjalanan Dinas Dalam Kota " };
    function dariGu(p) {
      const t = { ppn: 0, pph21: 0, pph22: 0, pph23: 0, phr: 0 };
      (p.pajakJml || []).forEach((x) => { const j = jenisPajak(x.nama || ""); if (j) t[j] += Number(x.jml) || 0; });
      const s = p.spt || {}, ur = /^perjadin/.test(p.jenis || "") ? "Perjalanan Dinas " + (p.jenis === "perjadin_dk" ? "Dalam Kota " : "") + (s.tujuan ? "ke " + s.tujuan : s.maksud || "") : p.jenis === "honor" ? "Honorarium " + (p.acara || "") : p.uraian || "Belanja";
      return Object.assign({ id: "gu_" + p.id, asal: p.id, otomatis: true, sumber: "gu", kegiatan: p.kegiatan, tanggal: p.tanggal, noBukti: p.noBukti || "", jenis: "GU",
        rekKode: p.rekKode || "", rekNama: p.rekNama || "",
        uraian: ur.trim(), jumlah: Number(p.bruto) || 0 }, t);
    }
    const guBayar = (kid = sub) => guData.filter((p) => p.kegiatan === kid && p.status === "Sudah dibayar");
    const transaksi = (kid = sub) => [].concat(...lsCair(kid).filter((p) => p.tglCair).map(dariLsPecah)).concat(guBayar(kid).filter((p) => p.tanggal).map(dariGu)).concat(kas.filter((x) => x.kegiatan === kid && x.tipe !== "pengantar"))
      .filter((x) => String(x.tanggal || "").slice(0, 4) === String(T))
      .sort((a, b) => String(a.tanggal || "").localeCompare(String(b.tanggal || "")) || String(a.noBukti || "").localeCompare(String(b.noBukti || ""), "id", { numeric: true }));
    const blnDari = (x) => Number(String(x.tanggal || "").slice(5, 7)) || 0;

    // nama rekening seperti di laporan kantor: "Belanja Alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor" -> "Belanja Alat Tulis Kantor"
    const pendek = (n) => String(n || "").replace(/Alat\/Bahan untuk Kegiatan Kantor\s*-\s*/i, "");
    // rekening: DPA yang berlaku pada akhir bulan + rekening lain yang muncul di transaksi
    function daftarRek(tr) {
      const RB = App.rincianBerlaku(cariKeg(sub).rincianDpa, akhirBulan(bulan));
      const peta = new Map();
      ((RB && RB.data.rekening) || []).filter((r) => r.kode).forEach((r) => peta.set(r.kode, { kode: r.kode, nama: r.nama || "", pagu: Number(r.jumlah) || 0, dpa: true }));
      tr.forEach((x) => { const k = x.rekKode || "(tanpa kode rekening)"; if (!peta.has(k)) peta.set(k, { kode: k, nama: x.rekNama || "", pagu: 0, dpa: false }); else if (!peta.get(k).nama && x.rekNama) peta.get(k).nama = x.rekNama; });
      peta.forEach((r) => (r.nama = pendek(r.nama)));
      return { versi: RB ? (RB.versi === "perubahan" ? "DPA Perubahan" : "DPA Murni") : "", rek: [...peta.values()].sort((a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true })) };
    }
    // peringatan di layar: transaksi yang rekeningnya tidak ada di DPA, atau SPJ LS beberapa rekening yang belum terbagi nilainya
    function periksaRek(tr, R) {
      const sd = tr.filter((x) => blnDari(x) <= bulan), luar = R.versi ? R.rek.filter((r) => !r.dpa && sd.some((x) => kodeRek(x) === r.kode)) : [], belum = sd.filter((x) => x.belumBagi);
      if (!luar.length && !belum.length) return "";
      return `<div class="pita tak-cetak" style="margin:6px 0">⚠ <b>Rekening perlu diperiksa.</b><ul style="margin:4px 0 0 18px;padding:0">${luar.map((r) => `<li>${e(r.kode)} ${e(r.nama)}: tidak ada di DPA sub-kegiatan ini, dipakai ${e(sd.filter((x) => kodeRek(x) === r.kode).map((x) => x.uraian || "(tanpa uraian)").slice(0, 3).join("; "))}</li>`).join("")}${belum.map((x) => `<li>${e(x.uraian)}: memakai beberapa rekening tetapi nilainya belum terbagi. Buka SPJ LS-nya, periksa kode dan nama rekening belanja.</li>`).join("")}</ul></div>`;
    }
    const jml = (tr, f) => tr.filter(f).reduce((s, x) => s + (Number(x.jumlah) || 0), 0);
    const jmlPj = (tr, f, pj) => tr.filter(f).reduce((s, x) => s + (Number(x[pj]) || 0), 0);
    const kodeRek = (x) => x.rekKode || "(tanpa kode rekening)";

    // ---------- pejabat ----------
    function ttdData() {
      const tgl = tglTtd || akhirBulan(bulan), daftar = App.versiPada(pejabat, tgl).filter((x) => x.aktif !== "Tidak aktif");
      const pa = daftar.find((x) => x.peran === "Pengguna Anggaran") || daftar.find((x) => x.peran === "Kuasa Pengguna Anggaran") || {};
      const bend = daftar.find((x) => x.peran === "Bendahara Pengeluaran") || {};
      const pptk = App.pptkDari(sub, { penandatangan: daftar, kegiatan: [cariKeg(sub)], kontrak }) || {};
      return { tgl, pa, bend, pptk };
    }
    const kolTtd = (atas, o) => `<td>${atas}<div class="ruang-ttd"></div><b><u>${e(o.nama || "..............................")}</u></b><br>NIP. ${e(o.nip || "..................")}</td>`;
    const ttd = (cols) => `<table class="ttd-surat tanpa-garis"><tr>${cols.map((c) => (c ? kolTtd(c[0], c[1]) : "<td></td>").replace("<td>", `<td style="width:${(100 / cols.length).toFixed(2)}%">`)).join("")}</tr></table>`;
    const tempatTgl = (d) => `${e(KOTA)}, ${e(tglPanjang(d.tgl))}`;
    // kepala laporan (format kantor 2026): judul, nama sub kegiatan, lalu SKPD … Tahun Anggaran
    const kepala = (judul, k, d) => `<div class="lap-judul">${judul}<br><span style="font-weight:normal">Sub Kegiatan ${e(k.nama || "")}</span></div>
      <table class="tanpa-garis lap-info">${[["SKPD", OPD_SING], ["Pengguna Anggaran", d.pa.nama || "-"], ["PPTK", d.pptk.nama || "-"], ["Bendahara Pengeluaran", d.bend.nama || "-"], ["Tahun Anggaran", T], ["Bulan", BULAN[bulan - 1]]]
        .map(([a, b]) => `<tr><td class="lbl">${e(a)}</td><td>:</td><td>${e(b)}</td></tr>`).join("")}</table>`;

    // =====================================================================
    //  LAPORAN
    // =====================================================================
    function lapFungsional(tr, R, d, k) {
      const J = ["LSG", "LS", "GU"];
      const lalu = (x) => blnDari(x) < bulan, ini = (x) => blnDari(x) === bulan, sd = (x) => blnDari(x) <= bulan;
      let isi = "", tot = { pagu: 0 }, kol = [];
      R.rek.forEach((r) => {
        const v = [];
        J.forEach((j) => { const f = (x) => x.jenis === j && kodeRek(x) === r.kode; v.push(jml(tr, (x) => f(x) && lalu(x)), jml(tr, (x) => f(x) && ini(x)), jml(tr, (x) => f(x) && sd(x))); });
        const totSd = v[2] + v[5] + v[8];
        if (hanyaAda && !totSd && !v.some(Boolean)) { tot.pagu += r.pagu; return; }
        tot.pagu += r.pagu; v.forEach((n, i) => (kol[i] = (kol[i] || 0) + n));
        isi += `<tr><td>${e(r.kode)}</td><td>${e(r.nama)}</td><td class="angka">${rp(r.pagu)}</td>${v.map((n) => `<td class="angka">${rp(n)}</td>`).join("")}<td class="angka">${rp(totSd)}</td><td class="angka">${rp(r.pagu - totSd)}</td></tr>`;
      });
    const totSd = (kol[2] || 0) + (kol[5] || 0) + (kol[8] || 0);
      isi += `<tr class="tebal"><td colspan="2" class="tengah">JUMLAH</td><td class="angka">${rp(tot.pagu)}</td>${Array.from({ length: 9 }, (_, i) => `<td class="angka">${rp(kol[i])}</td>`).join("")}<td class="angka">${rp(totSd)}</td><td class="angka">${rp(tot.pagu - totSd)}</td></tr>`;
      // penerimaan / pengeluaran: belanja + potongan pajak (dipungut lalu disetor pada bulan yang sama)
      const baris3 = (fn) => J.map((j) => [fn((x) => x.jenis === j && blnDari(x) < bulan), fn((x) => x.jenis === j && blnDari(x) === bulan), fn((x) => x.jenis === j && blnDari(x) <= bulan)]).flat();
      const brs = (label, v, tebal) => `<tr${tebal ? ' class="tebal"' : ""}><td></td><td>${label}</td><td></td>${v.map((n) => `<td class="angka">${rp(n)}</td>`).join("")}<td class="angka">${rp(v[2] + v[5] + v[8])}</td><td></td></tr>`;
      const belanja = baris3((f) => jml(tr, f));
      const pj = PAJAK.map(([kd]) => baris3((f) => jmlPj(tr, f, kd)));
      const total = belanja.map((n, i) => n + pj.reduce((s, a) => s + a[i], 0));
      const blok = (judul) => `<tr><td></td><td><b>${judul}</b></td><td colspan="12"></td></tr>` + brs("SPJ (UP/GU/TU/LS)", belanja) + `<tr><td></td><td>Potongan Pajak</td><td colspan="12"></td></tr>` +
        PAJAK.map(([, n], i) => brs(`&nbsp;&nbsp;${"abcde"[i]}. ${n}`, pj[i])).join("") + brs("&nbsp;&nbsp;f. Lain-lain", Array(9).fill(0)) + brs("JUMLAH " + judul.toUpperCase(), total, 1);
      return `<section class="lembar-cetak lap lanskap" data-nama="SPJ Fungsional">
        ${App.kopSurat()}${kepala("LAPORAN PERTANGGUNGJAWABAN BENDAHARA PENGELUARAN<br>( SPJ FUNGSIONAL )", k, d)}
        <table class="tabel-surat lap-tabel"><thead>
          <tr><th rowspan="2" style="width:10%">Kode Rekening</th><th rowspan="2" style="width:16%">Uraian</th><th rowspan="2" style="width:6.5%">Pagu Anggaran</th><th colspan="3">SPJ LS (Gaji / Honor)</th><th colspan="3">SPJ LS (Barang dan Jasa)</th><th colspan="3">SPJ (UP/GU/TU)</th><th rowspan="2" style="width:6.5%">Jumlah s.d. Bulan Ini</th><th rowspan="2" style="width:6.5%">Sisa Pagu Anggaran</th></tr>
          <tr>${Array.from({ length: 3 }, () => "<th>s.d. Bulan Lalu</th><th>Bulan Ini</th><th>s.d. Bulan Ini</th>").join("")}</tr>
          <tr class="no-kol"><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6=(4+5)</th><th>7</th><th>8</th><th>9=(7+8)</th><th>10</th><th>11</th><th>12=(10+11)</th><th>13=(6+9+12)</th><th>14=(3-13)</th></tr></thead>
          <tbody>${isi}${blok("Penerimaan")}${blok("Pengeluaran")}</tbody></table>
        ${ttd([["Mengetahui,<br>Pengguna Anggaran", d.pa], ["<br>PPTK", d.pptk], [tempatTgl(d) + "<br>Bendahara Pengeluaran", d.bend]])}</section>`;
    }

    function lapKas(tr, R, d, k) {
      const sd = (x) => blnDari(x) <= bulan;
      let no = 0, isi = "", tP = 0, tK = 0;
      R.rek.forEach((r) => {
        const v = jml(tr, (x) => kodeRek(x) === r.kode && sd(x));
        if (hanyaAda && !v) { tP += r.pagu; return; }
        tP += r.pagu; tK += v;
        isi += `<tr><td class="tengah">${++no}</td><td>${e(r.kode)}</td><td>${e(r.nama)}</td><td class="angka">${rp(r.pagu)}</td><td class="angka">${rp(v)}</td><td class="angka">${rp(v)}</td><td class="angka">${rp(r.pagu - v)}</td></tr>`;
      });
      const lap = `<section class="lembar-cetak lap lanskap" data-nama="Laporan Pengeluaran Kas">
        ${App.kopSurat()}${kepala("LAPORAN PENGELUARAN KAS", k, d)}
        <table class="tabel-surat lap-tabel"><thead><tr><th style="width:5%">No Urut</th><th style="width:15%">Kode Rekening</th><th>Uraian</th><th style="width:13%">Pagu Anggaran</th><th style="width:13%">Penerimaan</th><th style="width:13%">Pengeluaran</th><th style="width:13%">Saldo</th></tr></thead>
          <tbody>${isi || '<tr><td colspan="7" class="tengah">NIHIL</td></tr>'}<tr class="tebal"><td colspan="3" class="tengah">JUMLAH</td><td class="angka">${rp(tP)}</td><td class="angka">${rp(tK)}</td><td class="angka">${rp(tK)}</td><td class="angka">${rp(tP - tK)}</td></tr></tbody></table>
        ${ttd([["Mengetahui,<br>Pengguna Anggaran", d.pa], ["<br>PPTK", d.pptk], [tempatTgl(d) + "<br>Bendahara Pengeluaran", d.bend]])}</section>`;
      return lap;
    }

    // SP2D tiap transaksi: { sumber: tempat nomornya disimpan, no, tgl }
    const ajuGu = (id) => guData.find((q) => q.tipe === "pengajuan" && q.mode === "gu" && (q.isi || []).includes(id));
    function sp2dDari(x) {
      if (x.sumber === "gu") { const q = ajuGu(x.asal), p = guData.find((g) => g.id === x.asal) || {}, s = (q && q.sp2d) || {};
        return { sumber: q ? "aju:" + q.id : "gu:" + p.id, no: s.no || p.noSp2d || (/\//.test(x.noBukti || "") ? x.noBukti : ""), tgl: s.tgl || p.tglSp2d || "", aju: q }; }
      if (x.otomatis) return { sumber: "ls:" + x.asal, no: x.noBukti, tgl: x.tglSp2d || x.tanggal };
      return { sumber: "kas:" + x.id, no: x.noBukti || "", tgl: x.tglSp2d || x.tanggal };
    }
    /* Bulan laporan = tanggal cair / dibayar. Tanggal SP2D di BKU yang bulannya lain TIDAK memindahkan belanja (supaya tidak hilang dari tempatnya), hanya diperingatkan. */
    const bedaBulan = (tgl, bln) => (tgl && Number(tgl.slice(5, 7)) !== bln ? `tanggal SP2D bulan ${BULAN[Number(tgl.slice(5, 7)) - 1]}, padahal belanja ini di laporan bulan ${BULAN[bln - 1]}` : "");
    // transaksi bulan ini dikelompokkan per SP2D: nomor sama → satu; belum bernomor → per Telaah GU, per pencairan LS, atau (GU lain) per tanggal
    function grupSp2d(tr) {
      const grup = new Map();
      tr.filter((x) => blnDari(x) === bulan && (Number(x.jumlah) || PAJAK.some(([kd]) => Number(x[kd])))).forEach((x) => { const s = sp2dDari(x);
        const kd = s.no ? x.jenis + "|" + s.no : x.jenis !== "GU" || s.aju ? s.sumber : "GU|" + x.tanggal;
        if (!grup.has(kd)) grup.set(kd, { isi: [], sumber: new Set(), aju: new Set(), jenis: x.jenis, no: s.no || "", tgl: "" });
        const g = grup.get(kd); g.isi.push(x); g.sumber.add(s.sumber); if (s.aju) g.aju.add(s.aju); if (!g.tgl) g.tgl = s.tgl || ""; });
      return [...grup.values()];
    }
    // isian nomor & tanggal SP2D di atas Buku Kas Bantu; tersimpan di Telaah GU / berkas / pencairan LS / transaksinya
    const bolehSp2d = (sb) => App.bolehTulis({ aju: "spj-gu", gu: "spj-gu", ls: "spj-ls", kas: "spj-laporan" }[sb.split(":")[0]]);
    function isianSp2d(tr) {
      const baris = grupSp2d(tr).map((g) => { const nilai = g.isi.reduce((t, x) => t + (Number(x.jumlah) || 0), 0);
        const aju = [...g.aju], tot = aju.reduce((t, q) => t + (q.isi || []).reduce((s, id) => s + (Number((guData.find((p) => p.id === id) || {}).bruto) || 0), 0), 0);
        const ket = g.jenis === "GU" && [...g.sumber].some((s) => s.startsWith("gu:")) ? "belum dibuatkan Telaah GU" : "";
        return { beda: bedaBulan(g.tgl, bulan), sumber: [...g.sumber], jenis: g.jenis, no: g.no, tgl: g.tgl, nilai, uraian: g.isi.map((x) => bukaBelanja(x, x.uraian || x.rekNama || "")).filter(Boolean).join("; "), ket: aju.length ? "Telaah GU " + aju.map((q) => `<a href="#" class="taut" data-buka-aju="${e(q.id)}" title="Buka Telaah GU">${e(q.noGu || "(tanpa nomor)")}</a>`).join(", ") : e(ket), catat: [aju.length && g.sumber.size === aju.length && tot > nilai ? `nilai Telaah GU seluruhnya Rp ${App.rp(tot)}: sebagian berkasnya belum dibayar atau dibayar di bulan lain` : "", g.no && !g.tgl ? "tanggal SP2D belum diisi" : "", ...App.sp2d.periksa(g.no, g.jenis === "GU" ? "GU" : "LS", g.tgl)].filter(Boolean) }; });
      const belum = kontrolSub(sub).belum.filter((b) => b.nilai);
      return `<div class="kartu tak-cetak"><b>Nomor & tanggal SP2D</b> <span class="kecil tanda-simpan"></span>
        <p class="kecil" style="margin:4px 0 8px">Isi setelah SP2D terbit. Pilih tanggalnya, bulan di nomor SP2D ikut terisi. Bila bulannya berbeda dengan bulan laporan, muncul peringatan dan belanjanya tetap di sini. Lalu ganti titik-titik <b>. . .</b> dengan nomornya, misalnya 278. Bagian lain juga bisa diubah. Bila satu SP2D untuk beberapa baris, ketik nomor yang sama: barisnya bergabung menjadi satu “Terima SP2D” di BKU. <b>Klik nama belanjanya</b>, di tabel ini atau di lembar BKU, untuk membuka pengisian SPJ-nya.</p>
        ${belum.length ? `<div class="pita">⚠ ${belum.length} berkas belum masuk BKU karena belum ditandai cair / dibayar. <a href="#" class="taut" data-tab-ke="transaksi" style="text-decoration:underline">Buka tab Transaksi</a></div>` : ""}
        ${bisaTulis ? `<div class="baris-alat" style="margin:0 0 8px"><button type="button" class="tombol utama" data-kas-baru>＋ Tambah belanja / SP2D lain</button><span class="kecil">Untuk belanja yang tidak punya berkas di SPJ LS, SPJ GU, atau Perjalanan Dinas (misalnya gaji), supaya tidak tercatat dua kali.</span></div>` : ""}
        <div class="tabel-bungkus"><table class="tabel-trans tabel-sp2d"><thead><tr><th>No</th><th>Belanja</th><th>Jenis</th><th class="angka">Jumlah (Rp)</th><th>Nomor SP2D</th><th>Tanggal SP2D</th></tr></thead><tbody>${baris.map((g, i) => { const mati = g.sumber.every(bolehSp2d) ? "" : " disabled";
          return `<tr data-sp2d="${e(g.sumber.join(","))}" data-jenis="${e(g.jenis)}"><td class="tengah">${i + 1}</td><td>${g.uraian}${g.ket ? `<div class="kecil">${g.ket}</div>` : ""}${g.beda ? `<div class="merah" data-beda-bulan><b>⚠ Periksa: ${e(g.beda)}.</b> Bila salah ketik, perbaiki tanggalnya. Bila memang cair bulan itu, ubah tanggal cair / dibayar ${g.sumber.some((s) => s.startsWith("kas:")) ? "lewat tombol Ubah" : "di berkasnya"}.</div>` : ""}${g.catat.map((c) => `<div class="kecil">⚠ ${e(c)}</div>`).join("")}</td><td>${e(JENIS[g.jenis] || g.jenis)}</td><td class="angka">${rp(g.nilai)}${bisaTulis && g.sumber.length === 1 && g.sumber[0].startsWith("kas:") ? `<br><button type="button" class="tombol kecil-btn" data-kas-ubah="${e(g.sumber[0].slice(4))}">Ubah</button>` : ""}</td><td><input data-s="no" value="${e(g.no || polaSp2d(g.jenis, g.tgl))}" style="width:100%;min-width:370px"${mati}></td><td><input type="date" data-s="tgl" value="${e(g.tgl)}"${mati}></td></tr>`; }).join("") || `<tr><td colspan="6" class="kosong">Belum ada belanja yang sudah dibayar di bulan ${BULAN[bulan - 1]}.</td></tr>`}</tbody></table></div></div>`;
    }
    const polaSp2d = (jenis, tgl) => App.sp2d.pola({ jenis: jenis === "GU" ? "GU" : "LS", tgl, ada: semuaSp2d() });
    const semuaSp2d = () => [].concat(guData.flatMap((x) => [(x.sp2d || {}).no, x.noSp2d, x.noBukti]), cair.map((x) => x.noSp2d), kas.map((x) => x.noBukti));

    // =====================================================================
    //  KONTROL BELANJA: semua belanja (SPJ LS e-Katalog, SPJ GU, Perjalanan Dinas, isian manual) sudah / belum masuk Buku Kas Bantu, dan kontrak yang belum di-SPJ-kan
    // =====================================================================
    const nilaiSp = (c) => Number(c.nilai) || Number(((c.riwayatAdendum || []).filter((r) => Number(r.nilai)).pop() || {}).nilai) || Number(c.nilaiAwal) || 0;
    const jenisBelanja = (x) => (!x.otomatis ? "manual" : x.sumber !== "gu" ? "ls" : /^perjadin/.test((guData.find((g) => g.id === x.asal) || {}).jenis || "") ? "pd" : "gu");
    const NAMA_BELANJA = { ls: "e-Katalog (SPJ LS)", gu: "SPJ GU", pd: "Perjalanan Dinas", manual: "Isian Transaksi" };
    function kontrolSub(kid) {
      const batas = akhirBulan(bulan), semua = transaksi(kid), masuk = semua.filter((x) => blnDari(x) === bulan), ada = new Set(semua.map((x) => x.asal).filter(Boolean)), belum = [];
      cair.filter((p) => p.kegiatan === kid && !ada.has(p.id) && !(p.tanggal > batas)).forEach((p) => belum.push({ jn: "ls", id: p.id, tgl: p.tanggal, uraian: `${p.uraian || "Pembayaran LS"} Termin ke-${p.termin}`, nilai: bruto(p), sebab: p.status !== "Sudah cair" ? `Status masih ${p.status || "Draf"}. Ubah menjadi Sudah cair dan pilih tanggalnya (bisa dari tab Transaksi)` : !p.tglCair ? "Tanggal SP2D belum diisi" : `Tanggal SP2D bukan tahun ${T}` }));
      guData.filter((p) => p.kegiatan === kid && p.tipe !== "pengajuan" && !ada.has(p.id) && !(p.tanggal > batas)).forEach((p) => { const t = dariGu(p); belum.push({ jn: /^perjadin/.test(p.jenis || "") ? "pd" : "gu", id: p.id, tgl: p.tanggal, uraian: t.uraian, nilai: t.jumlah, sebab: p.status !== "Sudah dibayar" ? `Status masih ${p.status || "Draf"}. Ubah menjadi Sudah dibayar dan pilih tanggalnya (bisa dari tab Transaksi)` : !p.tanggal ? "Tanggal dibayar belum diisi" : `Tanggal dibayar bukan tahun ${T}` }); });
      belum.forEach((b) => { if (!b.nilai) b.sebab = "Nilainya masih 0 (berkas belum diisi). " + b.sebab; });
      const sp = kontrak.filter((c) => c.kegiatan === kid && (c.tahun == null || c.tahun == T) && !(c.tglSp > batas)).map((c) => { const p = cair.filter((y) => y.kontrak === c.id), jl = p.reduce((s, y) => s + bruto(y), 0), n = nilaiSp(c); return { c, n, jl, ada: p.length, sisa: n - jl }; }).filter((y) => !y.ada || y.sisa >= 1);
      // yang sudah masuk tetapi isiannya belum lengkap; barang satu berkas dengan beberapa rekening dihitung sekali
      const lihat = new Map(); masuk.forEach((x) => { const kd = x.otomatis ? x.sumber + x.asal : x.id; if (!lihat.has(kd)) lihat.set(kd, { x, nilai: 0, rek: [] }); const y = lihat.get(kd); y.nilai += Number(x.jumlah) || 0; if (!y.rek.includes(x.rekKode || "")) y.rek.push(x.rekKode || ""); });
      const baris = [...lihat.values()].map((y) => { const s = sp2dDari(y.x); return Object.assign(y, { s, jn: jenisBelanja(y.x), sebab: [y.rek.includes("") ? "kode rekening kosong" : "", !y.nilai ? "nilainya 0" : "", !s.no ? "nomor SP2D kosong" : "", !s.tgl ? "tanggal SP2D kosong" : "", bedaBulan(s.tgl, bulan), ...(s.no ? App.sp2d.periksa(s.no, y.x.jenis === "GU" ? "GU" : "LS", s.tgl) : [])].filter(Boolean) }); });
      return { semua, baris, belum: belum.sort((a, b) => String(a.tgl || "").localeCompare(String(b.tgl || ""))), sp };
    }
    const jmlNilai = (a) => a.reduce((t, x) => t + (x.nilai || 0), 0);
    const tautan = (jn, id, teks) => (jn === "manual" ? `<a href="#" class="taut" data-tab-ke="transaksi">${teks}</a>` : `<a href="#" class="taut" data-buka-${jn === "ls" ? "ls" : "gu"}="${e(id)}">${teks}</a>`);
    // belanja di tab BKU → berkasnya (SPJ LS / SPJ GU / Perjalanan Dinas); belanja tanpa berkas → dialog Ubah
    const bukaBelanja = (x, teks) => (!teks ? "" : x.otomatis || !bisaTulis ? tautan(jenisBelanja(x), x.asal, e(teks)) : `<a href="#" class="taut" data-kas-ubah="${e(x.id)}">${e(teks)}</a>`).replace("<a ", '<a title="Klik untuk membuka pengisian SPJ-nya" ');
    // semua sub-kegiatan pada bulan terpilih; klik namanya untuk melihat rinciannya
    function rekapSub() {
      const isi = kegiatan.map((k) => [k, kontrolSub(k.id)]).filter(([, r]) => r.semua.length || r.belum.length || r.sp.length);
      const tot = [0, 0, 0, 0, 0], baris = isi.map(([k, r], i) => { const v = [jmlNilai(r.baris), r.baris.filter((y) => y.sebab.length).length, r.belum.length, jmlNilai(r.belum), r.sp.length]; v.forEach((n, j) => (tot[j] += n));
        return `<tr><td class="tengah">${i + 1}</td><td><a href="#" class="taut" data-ke-sub="${e(k.id)}">${e(((k.kode || "") + " " + (k.nama || "")).trim())}</a></td><td class="angka">${rp(v[0])}</td><td class="tengah">${v[1] || "-"}</td><td class="tengah">${v[2] || "-"}</td><td class="angka">${rp(v[3])}</td><td class="tengah">${v[4] || "-"}</td><td class="tengah">${v[1] || v[2] || v[4] ? "Periksa" : "Lengkap"}</td></tr>`; }).join("");
      return `<section class="lembar-cetak lap lanskap" data-nama="Kontrol Belanja Semua Sub Kegiatan"><div class="lap-judul">KONTROL BELANJA SEMUA SUB KEGIATAN<br>BULAN ${BULAN[bulan - 1].toUpperCase()} ${T}</div>
        <table class="tabel-surat lap-tabel"><thead><tr><th style="width:4%">No</th><th>Sub Kegiatan</th><th style="width:12%">Masuk BKU bulan ini (Rp)</th><th style="width:10%">Sudah masuk, isian belum lengkap</th><th style="width:9%">Berkas belum masuk BKU</th><th style="width:12%">Nilainya (Rp)</th><th style="width:11%">Kontrak belum selesai di-SPJ-kan</th><th style="width:8%">Hasil</th></tr></thead>
        <tbody>${baris || '<tr><td colspan="8" class="tengah">Belum ada belanja.</td></tr>'}<tr class="tebal"><td colspan="2" class="tengah">JUMLAH</td><td class="angka">${rp(tot[0])}</td><td class="tengah">${tot[1] || "-"}</td><td class="tengah">${tot[2] || "-"}</td><td class="angka">${rp(tot[3])}</td><td class="tengah">${tot[4] || "-"}</td><td></td></tr></tbody></table></section>`;
    }
    function lapKontrol(tr, k) {
      const r = kontrolSub(sub), J = ["ls", "gu", "pd", "manual"], bln = BULAN[bulan - 1], kurang = r.baris.filter((y) => y.sebab.length);
      const th = (a) => `<thead><tr>${a.map(([l, w]) => `<th${w ? ` style="width:${w}%"` : ""}>${l}</th>`).join("")}</tr></thead>`, kosong = (n, t) => `<tr><td colspan="${n}" class="tengah">${t}</td></tr>`;
      const jb = Array(12).fill(0).map((_, i) => J.map((j) => jml(r.semua, (x) => blnDari(x) === i + 1 && jenisBelanja(x) === j))), tj = J.map((_, j) => jb.reduce((s, b) => s + b[j], 0)), jm = (a) => a.reduce((s, n) => s + n, 0);
      return `<div class="pita tak-cetak">${!r.belum.length && !kurang.length && !r.sp.length ? `✅ Semua belanja sampai ${bln} sudah masuk BKU dan isiannya lengkap.` : [r.belum.length ? `<b>${r.belum.length} berkas</b> belum masuk BKU` : "", kurang.length ? `<b>${kurang.length} belanja</b> sudah masuk tetapi isiannya belum lengkap` : "", r.sp.length ? `<b>${r.sp.length} kontrak</b> belum selesai di-SPJ-kan` : ""].filter(Boolean).map((t) => "⚠ " + t).join(" · ")}<div class="kecil">Klik uraiannya untuk membuka berkas. <a href="#" class="taut" data-ke-semua style="text-decoration:underline">Lihat semua sub-kegiatan</a></div></div>
        <section class="lembar-cetak lap lanskap" data-nama="Kontrol Belanja"><div class="lap-judul">KONTROL BELANJA DAN BUKU KAS BANTU<br><span style="font-weight:normal">Sub Kegiatan ${e(((k.kode || "") + " " + (k.nama || "")).trim())}</span><br>BULAN ${bln.toUpperCase()} ${T}</div>
        <p class="lap-anak">A. Belum masuk BKU (sampai akhir ${bln})</p>
        <table class="tabel-surat lap-tabel">${th([["No", 4], ["Jenis", 13], ["Uraian"], ["Tanggal berkas", 13], ["Jumlah (Rp)", 11], ["Penyebab", 32]])}<tbody>${r.belum.map((b, i) => `<tr><td class="tengah">${i + 1}</td><td>${NAMA_BELANJA[b.jn]}</td><td>${tautan(b.jn, b.id, e(b.uraian))}</td><td>${e(tglPanjang(b.tgl)) || "-"}</td><td class="angka">${rp(b.nilai)}</td><td>${e(b.sebab)}</td></tr>`).join("") || kosong(6, "Tidak ada. Semua berkas sudah masuk BKU.")}${r.belum.length ? `<tr class="tebal"><td colspan="4" class="tengah">JUMLAH</td><td class="angka">${rp(jmlNilai(r.belum))}</td><td></td></tr>` : ""}</tbody></table>
        <p class="lap-anak">B. Kontrak e-Katalog yang belum selesai di-SPJ-kan</p>
        <table class="tabel-surat lap-tabel">${th([["No", 4], ["Nomor Surat Pesanan", 24], ["Paket"], ["Nilai kontrak (Rp)", 12], ["Sudah dibuatkan SPJ LS (Rp)", 13], ["Sisa (Rp)", 12]])}<tbody>${r.sp.map((y, i) => `<tr><td class="tengah">${i + 1}</td><td>${e(y.c.noSp || "-")}</td><td><a href="#" class="taut" data-ke-ls>${e(y.c.paket || "(tanpa nama paket)")}</a></td><td class="angka">${rp(y.n)}</td><td class="angka">${rp(y.jl)}</td><td class="angka">${rp(y.sisa)}</td></tr>`).join("") || kosong(6, "Tidak ada.")}</tbody></table>
        <p class="lap-anak">C. Sudah masuk BKU bulan ${bln}</p>
        <table class="tabel-surat lap-tabel">${th([["No", 4], ["Jenis", 13], ["Uraian"], ["Tanggal", 12], ["Jumlah (Rp)", 11], ["Nomor dan tanggal SP2D", 26], ["Yang perlu dilengkapi", 17]])}<tbody>${r.baris.map((y, i) => `<tr><td class="tengah">${i + 1}</td><td>${NAMA_BELANJA[y.jn]}</td><td>${tautan(y.jn, y.x.asal, e(y.x.uraianBerkas || y.x.uraian || y.x.rekNama || "(tanpa uraian)"))}</td><td>${e(tglPanjang(y.x.tanggal))}</td><td class="angka">${rp(y.nilai)}</td><td>${e([y.s.no, tglPanjang(y.s.tgl)].filter(Boolean).join(", ")) || "-"}</td><td>${e(y.sebab.join("; ")) || "Lengkap"}</td></tr>`).join("") || kosong(7, `Belum ada belanja yang masuk BKU bulan ${bln}.`)}${r.baris.length ? `<tr class="tebal"><td colspan="4" class="tengah">JUMLAH</td><td class="angka">${rp(jmlNilai(r.baris))}</td><td></td><td></td></tr>` : ""}</tbody></table>
        <p class="lap-anak">D. Belanja yang masuk BKU tiap bulan (Rp)</p>
        <table class="tabel-surat lap-tabel">${th([["Bulan", 16], ...J.map((j) => [NAMA_BELANJA[j]]), ["Jumlah"]])}<tbody>${jb.map((b, i) => `<tr${i + 1 === bulan ? ' class="tebal"' : ""}><td>${BULAN[i]}</td>${b.map((n) => `<td class="angka">${rp(n)}</td>`).join("")}<td class="angka">${rp(jm(b))}</td></tr>`).join("")}<tr class="tebal"><td>JUMLAH</td>${tj.map((n) => `<td class="angka">${rp(n)}</td>`).join("")}<td class="angka">${rp(jm(tj))}</td></tr></tbody></table></section>`;
    }
    const tglAwal = () => { const kini = App.isoLokal(); return kini.slice(0, 7) === akhirBulan(bulan).slice(0, 7) ? kini : ""; };
    // tab Transaksi: berkas ditandai sudah cair (SPJ LS) / sudah dibayar (SPJ GU, Perjalanan Dinas) dengan tanggalnya
    async function cairkan(sb) {
      const ls = sb.startsWith("ls:"), id = sb.slice(3), daftar = ls ? cair : guData, kol = ls ? "spjls" : "spjgu", p = daftar.find((y) => y.id === id); if (!p) return;
      const tgl = await App.sp2d.dialogCair({ status: ls ? "Sudah cair" : "Sudah dibayar", label: ls ? "Tanggal cair (tanggal SP2D)" : "Tanggal dibayar / cair", nama: ls ? `${p.uraian || "Pembayaran LS"} Termin ke-${p.termin}` : dariGu(p).uraian, nilai: App.rp(ls ? bruto(p) : p.bruto || 0), tgl: (ls && p.tglCair) || tglAwal() }); if (!tgl) return;
      try {
        const x = await App.db.ambil(kol, id); if (!x) throw new Error("berkasnya sudah dihapus; muat ulang halaman");
        if (ls) { x.status = "Sudah cair"; x.tglCair = tgl; x.tglSp2d = ""; if (x.noSp2d) x.noSp2d = App.sp2d.gantiBulan(x.noSp2d, tgl); } else { x.status = "Sudah dibayar"; x.tanggal = tgl; }
        const r = await App.db.simpan(kol, x); daftar[daftar.findIndex((y) => y.id === id)] = r; gambar();
      } catch (er) { console.error(er); App.toast("Gagal menyimpan: " + (er.message || er), 7000); }
    }
    // belanja tanpa berkas di menu lain: dicatat di koleksi spjkas (sama dengan tab Transaksi)
    async function isiKas(lama) {
      const R = daftarRek(transaksi()).rek.filter((r) => r.dpa); let v = Object.assign({ jenis: "GU", tanggal: tglAwal(), jumlah: 0, noBukti: "", uraian: "", rekKode: "" }, lama), pesan = "";
      for (;;) {
        const h = await App.formDialog(lama ? "Ubah belanja" : "Tambah belanja / SP2D lain", [
          { id: "info", label: "", tipe: "info", nilai: (pesan ? `<b>⚠ ${pesan}</b><br>` : "") + "Belanja e-Katalog, SPJ GU, dan Perjalanan Dinas masuk sendiri dari menunya, jangan ditambahkan lagi di sini." },
          { id: "jenis", label: "Jenis", tipe: "pilih", nilai: v.jenis, pilihan: Object.entries(JENIS).map(([nilai, label]) => ({ nilai, label })) },
          { id: "rekKode", label: "Rekening belanja (dari DPA)", tipe: "pilih", cari: true, cariPetunjuk: "🔍 Ketik kode atau nama rekening…", nilai: v.rekKode, pilihan: [{ nilai: "", label: "pilih rekening" }].concat(R.map((r) => ({ nilai: r.kode, label: r.kode + " " + r.nama })), v.rekKode && !R.some((r) => r.kode === v.rekKode) ? [{ nilai: v.rekKode, label: v.rekKode + " " + (v.rekNama || "") }] : []) },
          { id: "uraian", label: "Uraian (kosong = nama rekening)", nilai: v.uraian },
          { id: "jumlah", label: "Nilai (Rp)", nilai: v.jumlah ? App.rp(v.jumlah) : "" },
          { id: "tanggal", label: "Tanggal", tipe: "date", nilai: v.tanggal, petunjuk: "Tanggal SP2D. Menentukan bulan laporannya. Nomor SP2D diisi di tabel setelah disimpan." }], "Simpan");
        if (!h) return;
        const r = R.find((y) => y.kode === h.rekKode); v = Object.assign(v, h, { jumlah: Math.round(angka(h.jumlah)), rekNama: r ? r.nama : h.rekKode ? v.rekNama || "" : "" }); delete v.info;
        pesan = !v.rekKode ? "Rekening belanja belum dipilih." : !(v.jumlah > 0) ? "Nilainya belum diisi." : v.tanggal.slice(0, 4) !== String(T) ? `Tanggalnya harus di tahun ${T}.` : "";
        if (!pesan) break;
      }
      if (!v.uraian) v.uraian = v.rekNama;
      if (!lama || v.tanggal !== lama.tanggal) { v.tglSp2d = ""; v.noBukti = App.sp2d.gantiBulan(v.noBukti, v.tanggal); }
      const s = await simpan(Object.assign({ tahun: T, kegiatan: sub, ppn: 0, pph21: 0, pph22: 0, pph23: 0, phr: 0 }, v)); if (!s) return;
      gambar(); App.toast("Tersimpan, masuk BKU " + App.sp2d.bulanTeks(v.tanggal) + ". Bila ada pajaknya, isi di tab Transaksi.", 6000);
    }
    async function simpanSp2d(sumber, no, tgl) {   // nomor & tanggal satu baris disimpan bersama
      tanda("Menyimpan…");
      try {
        for (const sb of sumber) { const [jn, id] = [sb.slice(0, sb.indexOf(":")), sb.slice(sb.indexOf(":") + 1)], kol = jn === "ls" ? "spjls" : jn === "kas" ? KOL : "spjgu", daftar = jn === "ls" ? cair : jn === "kas" ? kas : guData;
          const x = await App.db.ambil(kol, id); if (!x) throw new Error("berkasnya sudah dihapus; muat ulang halaman");   // baca yang terbaru dulu supaya perubahan orang lain tidak tertimpa
          if (jn === "aju") x.sp2d = { no, tgl };
          else if (jn === "gu") { x.noSp2d = no; x.tglSp2d = tgl; }
          else { const sama = tgl.slice(0, 7) === String(x[jn === "ls" ? "tglCair" : "tanggal"] || "").slice(0, 7); x.tglSp2d = sama ? "" : tgl;   // beda bulan: tanggal laporannya tidak disentuh
            if (jn === "ls") { x.noSp2d = no; if (sama) x.tglCair = tgl; } else { x.noBukti = no; if (sama) x.tanggal = tgl; } }
          const r = await App.db.simpan(kol, x), i = daftar.findIndex((y) => y.id === id); if (i >= 0) daftar[i] = r; }
        const a = document.activeElement, br = a && a.dataset && a.dataset.s && a.closest("tr[data-sp2d]"), kunci = br && `tr[data-sp2d="${br.dataset.sp2d}"] [data-s="${a.dataset.s}"]`;
        gambar(); tanda("✓ Tersimpan"); const n = kunci && el.querySelector(kunci); if (n) n.focus();   // kursor tetap di isian yang sedang dipakai
        if (bedaBulan(tgl, bulan)) App.toast("⚠ Periksa lagi: " + bedaBulan(tgl, bulan) + ". Belanjanya tidak dipindahkan.", 8000);
      } catch (er) { console.error(er); gambar(); tanda("⚠ Belum tersimpan"); App.toast("Gagal menyimpan SP2D: " + (er.message || er), 7000); }
    }

    // BUKU KAS BANTU (format kantor 2026): tiap SP2D → baris "Terima SP2D", belanjanya bernomor (perjalanan dinas: satu baris per orang), lalu terima & bayar pajak
    function barisBku(tr) {
      const rows = [], TITIK = "......................"; let no = 0, saldo = 0;
      const tulis = (r) => { saldo += (r.masuk || 0) - (r.keluar || 0); r.saldo = saldo; rows.push(r); };
      const orang = (x) => { const p = x.sumber === "gu" && guData.find((g) => g.id === x.asal); if (!p || !/^perjadin/.test(p.jenis || "")) return null;
        const s = p.spt || {}, ps = (p.peserta || []).filter((o) => o.nama).map((o) => ({ nama: o.nama, jml: (o.biaya || []).reduce((t, b) => t + Math.round((Number(b.vol) || 0) * (Number(b.tarif) || 0)), 0) })).filter((o) => o.jml);
        if (!ps.length || ps.reduce((t, o) => t + o.jml, 0) !== x.jumlah) return null;   // tidak pas dengan nilai berkas → satu baris saja
        const tj = String(s.tujuan || "").split("\n").map((y) => y.trim()).filter(Boolean).join(", ");
        return ps.map((o) => ({ jml: o.jml, teks: `Belanja Perjadin ${p.jenis === "perjadin_dk" ? "Dalam Kota " : ""}${tj} a.n ${o.nama}, SPT No : ${String(s.no || "").trim() || "......................"}` })); };
      grupSp2d(tr).forEach((s) => { const g = s.isi;
        tulis({ uraian: `Terima SP2D No : ${s.no || polaSp2d(s.jenis, s.tgl)}, tanggal ${tglPanjang(s.tgl) || TITIK}`, masuk: g.reduce((t, x) => t + (Number(x.jumlah) || 0), 0) });
        g.forEach((x) => (orang(x) || [{ jml: Number(x.jumlah) || 0, teks: x.otomatis ? pendek(x.rekNama) || x.uraian : x.uraian || x.rekNama || "" }]).forEach((o) => tulis({ no: ++no, kode: x.rekKode || "", jenis: x.jenis, uraian: o.teks, keluar: o.jml, x })));
        const pj = PAJAK.map(([kd, n]) => [kd === "phr" ? "PHR" : "Pajak " + n, g.reduce((t, x) => t + (Number(x[kd]) || 0), 0)]).filter((y) => y[1]);
        pj.forEach(([n, v]) => tulis({ uraian: "Terima " + n, masuk: v })); pj.forEach(([n, v]) => tulis({ uraian: "Bayar " + n, keluar: v }));
      });
      return rows;
    }
    function lapBku(tr, d, k) {
      const rows = barisBku(tr), jm = (f) => rows.reduce((t, r) => t + (r[f] || 0), 0), lalu = (x) => blnDari(x) < bulan;
      const jLalu = jml(tr, lalu) + PAJAK.reduce((t, [kd]) => t + jmlPj(tr, lalu, kd), 0), m = jm("masuk"), kl = jm("keluar");
      const kode = (kd) => { const a = String(kd || "").split("."); return !kd ? '<td></td>'.repeat(6) : a.length === 6 ? a.map((y) => `<td class="tengah">${e(y)}</td>`).join("") : `<td colspan="6">${e(kd)}</td>`; };
      const kaki = (l, a, b, c) => `<tr class="tebal"><td colspan="8">${l}</td><td class="angka">${a}</td><td class="angka">${b}</td><td class="angka">${c}</td></tr>`;
      return `<section class="lembar-cetak lap bku" data-nama="Buku Kas Bantu">
        ${App.kopSurat()}${kepala("BUKU KAS BANTU", k, d)}
        <table class="tabel-surat lap-tabel kolom-tetap"><colgroup>${[4.5, 3, 3, 4, 4, 5, 7.5, 0, 15, 16, 13].map((w) => `<col${w ? ` style="width:${w}%"` : ""}>`).join("")}</colgroup>
          <thead><tr><th>NO</th><th colspan="6">KODE REKENING</th><th>URAIAN</th><th>PENERIMAAN<br>Rp</th><th>PENGELUARAN<br>Rp</th><th>SALDO<br>Rp</th></tr>
          <tr class="no-kol"><th>1</th><th colspan="6">2</th><th>3</th><th>4</th><th>5</th><th>6</th></tr></thead>
          <tbody>${rows.map((r) => `<tr><td class="tengah">${r.no || ""}</td>${kode(r.kode)}<td>${r.x ? bukaBelanja(r.x, r.uraian) : e(r.uraian)}</td><td class="angka">${r.masuk ? rp(r.masuk) : ""}</td><td class="angka">${r.keluar ? rp(r.keluar) : ""}</td><td class="angka">${rp(r.saldo)}</td></tr>`).join("") || '<tr><td colspan="11" class="tengah">NIHIL</td></tr>'}
          ${kaki("JUMLAH BULAN INI", rp(m), rp(kl), "")}${kaki("JUMLAH BULAN LALU", rp(jLalu), rp(jLalu), "")}${kaki("JUMLAH S/D BULAN INI", rp(m + jLalu), rp(kl + jLalu), "")}${kaki("SISA KAS", "", "", rp(m - kl))}</tbody></table>
        ${ttd([["Mengetahui :<br>PENGGUNA ANGGARAN", d.pa], ["<br>PPTK", d.pptk], [tempatTgl(d) + "<br>BENDAHARA PENGELUARAN", d.bend]])}</section>`;
    }

    // BUKU PAJAK: pajak yang dipungut (penerimaan) lalu disetor (pengeluaran) pada bulan yang sama
    function lapPajak(tr, d, k) {
      // satu baris per jenis pajak: "Pajak PPN Belanja Alat Tulis Kantor, Kertas dan Cover, …"
      const ini = PAJAK.map(([kd, n]) => { const a = tr.filter((x) => blnDari(x) === bulan && Number(x[kd])); if (!a.length) return null;
        const nm = [...new Set(a.map((x) => pendek(x.rekNama || x.uraian).replace(/^belanja\s+/i, "").trim()).filter(Boolean))];
        return { [kd]: a.reduce((t, x) => t + Number(x[kd]), 0), teks: `${kd === "phr" ? "PHR" : "Pajak " + n} Belanja ${nm.join(", ")}` }; }).filter(Boolean);
      const dua = (fn) => { const v = PAJAK.map(([kd]) => fn(kd)); return v.concat(v).map((n) => `<td class="angka">${rp(n)}</td>`).join(""); };
      const jumlah = (label, f) => `<tr class="tebal"><td></td><td>${label}</td>${dua((kd) => jmlPj(tr, f, kd))}</tr>`;
      return `<section class="lembar-cetak lap lanskap" data-nama="Buku Pajak">
        ${App.kopSurat()}${kepala("BUKU PAJAK", k, d)}
        <table class="tabel-surat lap-tabel"><thead><tr><th rowspan="2" style="width:4%">No</th><th rowspan="2">Uraian</th><th colspan="5">Penerimaan</th><th colspan="5">Pengeluaran</th></tr>
          <tr>${[0, 1].map(() => PAJAK.map(([, n]) => `<th style="width:7%">${n}</th>`).join("")).join("")}</tr>
          <tr class="no-kol">${Array.from({ length: 12 }, (_, i) => `<th>${i + 1}</th>`).join("")}</tr></thead>
          <tbody>${ini.map((x, i) => `<tr><td class="tengah">${i + 1}</td><td>${e(x.teks)}</td>${dua((kd) => x[kd])}</tr>`).join("") || '<tr><td colspan="12" class="tengah">NIHIL</td></tr>'}
          ${jumlah("JUMLAH BULAN INI", (x) => blnDari(x) === bulan)}${jumlah("JUMLAH BULAN LALU", (x) => blnDari(x) < bulan)}${jumlah("JUMLAH S/D BULAN INI", (x) => blnDari(x) <= bulan)}</tbody></table>
        ${ttd([["Mengetahui,<br>Pengguna Anggaran", d.pa], ["<br>PPTK", d.pptk], [tempatTgl(d) + "<br>Bendahara Pengeluaran", d.bend]])}</section>`;
    }

    function lapObjek(tr, R, d, k) {
      const bku = barisBku(tr).filter((r) => r.no);   // "No. BKU" = nomor baris di Buku Kas Bantu bulan ini
      const hal = R.rek.map((r) => {
        const f = (x) => kodeRek(x) === r.kode, ini = tr.filter((x) => f(x) && blnDari(x) === bulan), lalu = tr.filter((x) => f(x) && blnDari(x) < bulan);
        if (hanyaAda && !ini.length && !lalu.length) return "";
        const ls = (a) => jml(a, (x) => x.jenis !== "GU"), gu = (a) => jml(a, (x) => x.jenis === "GU");
        const baris = (a, b, c) => `<tr><td>${a}</td><td class="angka">${rp(b)}</td><td class="angka">${rp(c)}</td><td class="angka">${rp(b + c)}</td></tr>`;
        return `<section class="lembar-cetak lap" data-nama="Rincian Perobjek ${e(r.kode)}">
          ${App.kopSurat()}<table class="tanpa-garis lap-info">${[["SKPD", OPD_SING + " Kabupaten " + KAB], ["Kegiatan", k.nama || ""], ["Kode Rekening", r.kode], ["Nama Rekening", r.nama], ["Kredit APBD", "Rp " + App.rp(r.pagu || 0)], ["Tahun Anggaran", T], ["Bulan", BULAN[bulan - 1]]]
            .map(([a, b]) => `<tr><td class="lbl">${e(a)}</td><td>:</td><td>${e(b)}</td></tr>`).join("")}</table>
          <table class="tabel-surat lap-tabel"><thead><tr><th rowspan="2" style="width:31%">No. BKU</th><th colspan="3">Pengeluaran</th></tr><tr><th style="width:23%">LS</th><th style="width:23%">UP/GU/TU</th><th style="width:23%">Jumlah</th></tr>
            <tr class="no-kol"><th>1</th><th>2</th><th>3</th><th>4</th></tr></thead>
            <tbody>${bku.filter((x) => (x.kode || "(tanpa kode rekening)") === r.kode).map((x) => `<tr><td class="tengah">${x.no}</td><td class="angka">${x.jenis !== "GU" ? rp(x.keluar) : "-"}</td><td class="angka">${x.jenis === "GU" ? rp(x.keluar) : "-"}</td><td class="angka">${rp(x.keluar)}</td></tr>`).join("") || '<tr><td colspan="4" class="tengah">NIHIL</td></tr>'}
            ${baris("Jumlah Bulan Ini", ls(ini), gu(ini))}${baris("Jumlah s/d Bulan Lalu", ls(lalu), gu(lalu))}${baris("Jumlah s/d Bulan Ini", ls(ini) + ls(lalu), gu(ini) + gu(lalu))}</tbody></table>
          ${ttd([["Mengetahui,<br>Pengguna Anggaran", d.pa], [tempatTgl(d) + "<br>Bendahara Pengeluaran", d.bend]])}</section>`;
      }).join("");
      return hal || '<p class="kosong">Belum ada rekening (DPA belum di-upload) atau transaksi untuk sub-kegiatan ini.</p>';
    }

    function lapSipd(tr, R, k) {
      const f = realisasi.filter((r) => r.jenis === "fungsional" && Number(r.tahun || T) == T && Number(r.bulan) === bulan)[0];
      const s = f && f.subs && f.subs[k.kode];
      if (!f) return `<div class="pita">SPJ Fungsional SIPD bulan ${BULAN[bulan - 1]} belum di-upload (menu Pusat Upload). Setelah di-upload, angka aplikasi dicocokkan di sini per rekening.</div>`;
      if (!s) return `<div class="pita">Di file SPJ Fungsional SIPD bulan ${BULAN[bulan - 1]} tidak ada sub-kegiatan ${e(k.kode || "")}.</div>`;
      const kode = new Set(R.rek.map((r) => r.kode).concat(Object.keys(s.rek || {})));
      let beda = 0;
      const isi = [...kode].sort((a, b) => a.localeCompare(b, "id", { numeric: true })).map((kd) => {
        const r = R.rek.find((x) => x.kode === kd) || {}, si = (s.rek || {})[kd] || {};
        const app = jml(tr, (x) => kodeRek(x) === kd && blnDari(x) <= bulan), sipd = Number(si.sd) || 0, d = app - sipd;
        if (Math.abs(d) >= 1) beda++;
        return `<tr><td>${e(kd)}</td><td>${e(r.nama || si.n || "")}</td><td class="angka">${rp(r.pagu || si.pagu)}</td><td class="angka">${rp(app)}</td><td class="angka">${rp(sipd)}</td><td class="angka${Math.abs(d) >= 1 ? " merah" : ""}">${Math.abs(d) >= 1 ? rp(d) : "✅"}</td></tr>`;
      }).join("");
      return `<section class="lembar-cetak lap" data-nama="Cocokkan SIPD">${App.kopSurat()}<div class="lap-judul">PENCOCOKAN REALISASI APLIKASI DENGAN SPJ FUNGSIONAL SIPD<br>s.d. BULAN ${BULAN[bulan - 1].toUpperCase()} ${T}</div>
        <p class="tak-cetak kecil">${beda ? `⚠ Ada ${beda} rekening yang berbeda. Biasanya karena transaksi belum dicatat di aplikasi (GU / LS Gaji-Honor diisi di tab Transaksi), atau Tanggal SP2D pencairan LS belum diisi.` : "Semua rekening sama dengan SIPD."}</p>
        <table class="tabel-surat lap-tabel"><thead><tr><th style="width:18%">Kode Rekening</th><th>Uraian</th><th style="width:13%">Pagu</th><th style="width:13%">Aplikasi s.d. bulan ini</th><th style="width:13%">SIPD s.d. bulan ini</th><th style="width:12%">Selisih</th></tr></thead><tbody>${isi}</tbody></table></section>`;
    }

    // =====================================================================
    //  SURAT PENGANTAR pengesahan SPJ — per sub-kegiatan per bulan (PPTK → PPK SKPD)
    //  nomor: format dari menu SPJ LS (⚙ Format nomor surat), nomor urut diketik di sini
    // =====================================================================
    const ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

    const idPengantar = () => `pengantar_${sub}_${T}_${bulan}`;
    const dataPengantar = () => kas.find((x) => x.id === idPengantar()) || {};
    function nomorPengantar(no, tgl) {
      const pola = App.identitas.sesuaikan(fmtLs.pola || "900/{no}/{jenis}/" + SING + "/{bidang}/{bulan}/{tahun}");
      const bid = (K.kodeBidang || {})[App.bidangSubKeg(cariKeg(sub))] || "B. ....";
      return pola.replace(/\{no\}/g, no || " ........ ").replace(/\{jenis\}/g, "").replace(/\{bidang\}/g, bid).replace(/\{bulan\}/g, ROM[Number(tgl.slice(5, 7)) - 1]).replace(/\{tahun\}/g, tgl.slice(0, 4)).replace(/\/{2,}/g, "/");
    }
    function lapPengantar(tr, d, k) {
      const ini = tr.filter((x) => blnDari(x) === bulan), bln = BULAN[bulan - 1] + " " + T, pg = dataPengantar();
      const baris = [];
      const sudah = new Set();   // rekening gabungan = beberapa baris transaksi, tetapi satu berkas SPJ
      ini.filter((x) => x.otomatis && x.sumber !== "gu" && !sudah.has(x.asal) && sudah.add(x.asal)).forEach((x) => { const p = cair.find((q) => q.id === x.asal) || {}, c = kontrak.find((y) => y.id === p.kontrak) || {};
        baris.push(`Surat Pertanggungjawaban (SPJ) LS ${e(x.uraianBerkas || x.uraian)}${c.noSp ? ", Surat Pesanan Nomor " + e(c.noSp) : ""}`); });
      const lsLain = ini.filter((x) => x.jenis === "LS" && !x.otomatis), lsg = ini.filter((x) => x.jenis === "LSG"), gu = ini.filter((x) => x.jenis === "GU");
      if (lsLain.length) baris.push(`SPJ LS Barang dan Jasa lainnya bulan ${bln} (${lsLain.length} bukti)`);
      if (lsg.length) baris.push(`SPJ LS Gaji / Honorarium bulan ${bln} (${lsg.length} bukti)`);
      if (gu.length) baris.push(`SPJ UP/GU/TU bulan ${bln} (${gu.length} bukti)`);
      baris.push(`SPJ Fungsional, Laporan Pengeluaran Kas, Buku Kas Bantu dan Rincian per Objek bulan ${bln}`);
      return `<section class="lembar-cetak surat-pg" data-nama="Surat Pengantar">${App.kopSurat()}
        <p class="kanan">${tempatTgl(d)}</p>
        <p>Kepada Yth.<br>PPK SKPD ${e(SING)}<br>di –<br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<u>Tempat</u></p>
        <div class="lap-judul"><u>SURAT PENGANTAR</u><br><span style="font-weight:normal">Nomor : ${e(nomorPengantar(pg.no, d.tgl))}</span></div>
        <table class="tabel-surat lap-tabel"><thead><tr><th style="width:6%">NO</th><th>JENIS YANG DIKIRIM</th><th style="width:16%">BANYAK</th><th style="width:26%">KET</th></tr></thead>
          <tbody>${baris.map((b, i) => `<tr><td class="tengah">${i + 1}.</td><td>${b}<br><span class="kecil-pg">Sub Kegiatan ${e(((k.kode || "") + " " + (k.nama || "")).trim())}</span></td><td class="tengah">1 (satu) berkas</td>${i === 0 ? `<td rowspan="${baris.length}">Disampaikan dengan hormat, untuk mendapat pengesahan, terima kasih.</td>` : ""}</tr>`).join("")}</tbody></table>
        ${ttd([null, ["PPTK,", d.pptk]])}</section>`;
    }

    // =====================================================================
    //  TAB TRANSAKSI
    // =====================================================================
    function tabTransaksi(tr, R) {
      const semuaBln = (() => { try { return sessionStorage.getItem("spjlap_semua") === "1"; } catch (x) { return false; } })();
      const tampil = tr.filter((x) => semuaBln || blnDari(x) === bulan);
      const mati = bisaTulis ? "" : " disabled";
      const opsiJenis = (v) => Object.entries(JENIS).map(([kd, l]) => `<option value="${kd}"${kd === v ? " selected" : ""}>${e(l)}</option>`).join("");
      const baris = tampil.map((x) => x.otomatis && x.sumber === "gu"
        ? `<tr class="baris-ls"><td>${e(tglPanjang(x.tanggal))}</td><td>${e(sp2dDari(x).no || x.noBukti || "-")}</td><td>${e(JENIS.GU)}<div class="kecil">dari SPJ GU</div></td><td>${e(x.rekKode)}</td><td>${e(x.uraian)}</td><td class="angka">${rp(x.jumlah)}</td>${PAJAK.map(([kd]) => `<td class="angka">${rp(x[kd])}</td>`).join("")}
            <td><button type="button" class="tombol kecil-btn" data-buka-gu="${e(x.asal)}" title="Buka berkasnya">Buka</button></td></tr>`
        : x.otomatis
        ? `<tr class="baris-ls"><td>${e(tglPanjang(x.tanggal))}</td><td>${e(x.noBukti || "-")}</td><td>${e(JENIS.LS)}<div class="kecil">dari SPJ LS</div></td><td>${e(x.rekKode)}</td><td>${e(x.uraian)}</td><td class="angka">${rp(x.jumlah)}</td>${PAJAK.map(([kd]) => `<td class="angka">${rp(x[kd])}</td>`).join("")}
            <td><button type="button" class="tombol kecil-btn" data-buka-ls="${e(x.asal)}" title="Buka di menu SPJ LS">Buka</button></td></tr>`
        : `<tr data-id="${e(x.id)}"><td><input type="date" data-f="tanggal" value="${e(x.tanggal || "")}"${mati}></td><td><input data-f="noBukti" value="${e(x.noBukti || "")}" style="width:110px"${mati}></td>
            <td><select data-f="jenis"${mati}>${opsiJenis(x.jenis)}</select></td><td><input data-f="rekKode" list="spjlap-rek" value="${e(x.rekKode || "")}" style="width:150px"${mati}></td>
            <td><input data-f="uraian" value="${e(x.uraian || "")}" style="width:100%;min-width:200px"${mati}></td><td><input data-f="jumlah" inputmode="numeric" class="angka" value="${x.jumlah ? App.rp(x.jumlah) : ""}" style="width:110px"${mati}></td>
            ${PAJAK.map(([kd]) => `<td><input data-f="${kd}" inputmode="numeric" class="angka" value="${x[kd] ? App.rp(x[kd]) : ""}" style="width:80px"${mati}></td>`).join("")}
            <td>${bisaTulis ? `<button type="button" class="tombol kecil-btn bahaya" data-hapus="${e(x.id)}" title="Hapus transaksi ini">✕</button>` : ""}</td></tr>`).join("");
      const { belum } = kontrolSub(sub), isiBelum = belum.filter((b) => b.nilai), nol = belum.length - isiBelum.length;
      return `<div class="kartu tak-cetak">
        <p class="kecil" style="margin:0 0 6px">Pencairan <b>LS Barang & Jasa</b> dari menu <a href="#/spj-ls">SPJ LS</a> masuk otomatis bila statusnya <b>Sudah cair</b>.
          Berkas <a href="#/spj-gu">SPJ GU</a> dan <a href="#/spj-perjadin">Perjalanan Dinas</a> masuk otomatis bila statusnya <b>Sudah dibayar</b>. Bulannya mengikuti tanggal cair / dibayar, bukan tanggal pengajuan. Transaksi lain (UP/GU/TU di luar menu SPJ GU, <b>LS Gaji/Honor</b>, atau LS yang tidak dibuat di menu SPJ LS) diisi di sini. Pajak diisi dalam rupiah.</p>
        ${belum.length ? `<div class="pita"><b>⚠ Belum masuk laporan: ${belum.length} berkas</b>${isiBelum.length ? ". Bila uangnya sudah keluar, klik tombolnya dan pilih tanggalnya." : ""}
          ${isiBelum.length ? `<div class="tabel-bungkus" style="margin-top:6px"><table class="tabel-belum"><thead><tr><th>Jenis</th><th>Belanja</th><th>Tanggal berkas</th><th class="angka">Jumlah (Rp)</th><th>Status</th><th></th></tr></thead><tbody>${isiBelum.map((b) => { const ls = b.jn === "ls", sb = (ls ? "ls:" : "gu:") + b.id, p = (ls ? cair : guData).find((y) => y.id === b.id) || {};
            return `<tr><td>${NAMA_BELANJA[b.jn]}</td><td>${tautan(b.jn, b.id, e(b.uraian))}</td><td>${e(tglPanjang(b.tgl)) || "-"}</td><td class="angka">${rp(b.nilai)}</td><td>${e(p.status || "Draf")}</td><td>${bolehSp2d(sb) ? `<button type="button" class="tombol utama kecil-btn" data-cairkan="${e(sb)}">✅ ${ls ? "Sudah cair" : "Sudah dibayar"}</button>` : ""}</td></tr>`; }).join("")}</tbody></table></div>` : ""}
          ${nol ? `<div class="kecil" style="margin-top:4px">${nol} berkas nilainya masih 0 (belum diisi), lihat tab ✅ Kontrol Belanja.</div>` : ""}</div>` : ""}
        <div class="baris-alat" style="margin:6px 0">${bisaTulis ? '<button type="button" class="tombol utama" data-tambah>＋ Tambah transaksi</button>' : ""}
          <label class="kecil"><input type="checkbox" data-semua-bln${semuaBln ? " checked" : ""}> Tampilkan semua bulan</label><span class="kecil tanda-simpan"></span></div>
        <div class="tabel-bungkus"><table class="tabel-trans"><thead><tr><th>Tanggal</th><th>No. Bukti / SP2D</th><th>Jenis</th><th>Kode Rekening</th><th>Uraian</th><th class="angka">Jumlah (Rp)</th>${PAJAK.map(([, n]) => `<th class="angka">${n}</th>`).join("")}<th></th></tr></thead>
          <tbody>${baris || `<tr><td colspan="${7 + PAJAK.length}" class="kosong">Belum ada transaksi ${semuaBln ? "tahun ini" : "bulan " + BULAN[bulan - 1]}.</td></tr>`}</tbody>
          <tfoot><tr class="total"><td colspan="5">Jumlah</td><td class="angka">${rp(jml(tampil, () => true))}</td>${PAJAK.map(([kd]) => `<td class="angka">${rp(jmlPj(tampil, () => true, kd))}</td>`).join("")}<td></td></tr></tfoot></table></div>
        <datalist id="spjlap-rek">${R.rek.filter((r) => r.dpa).map((r) => `<option value="${e(r.kode)}">${e(r.nama)}</option>`).join("")}</datalist></div>`;
    }

    // =====================================================================
    //  KERANGKA
    // =====================================================================
    const TAB = [["transaksi", "📝 Transaksi"], ["bku", "Buku Kas Bantu (BKU) & SP2D"], ["pengantar", "✉ Surat Pengantar"], ["fungsional", "SPJ Fungsional"], ["kas", "Lap. Pengeluaran Kas"], ["objek", "Rincian per Objek"], ["pajak", "Buku Pajak"], ["semua", "📁 Semua Berkas"], ["kontrol", "✅ Kontrol Belanja"], ["sipd", "🔍 Cocokkan SIPD"]];
    const LAP = { pengantar: (tr, R, d, k) => lapPengantar(tr, d, k), fungsional: lapFungsional, kas: lapKas, bku: (tr, R, d, k) => lapBku(tr, d, k), objek: lapObjek, pajak: (tr, R, d, k) => lapPajak(tr, d, k), kontrol: (tr, R, d, k) => lapKontrol(tr, k), sipd: (tr, R, d, k) => lapSipd(tr, R, k) };
    const DOK = [["pengantar", "Surat Pengantar"], ["fungsional", "SPJ Fungsional"], ["kas", "Laporan Pengeluaran Kas"], ["bku", "Buku Kas Bantu (BKU)"], ["objek", "Rincian per Objek"], ["pajak", "Buku Pajak"]];
    let dokMati = []; try { dokMati = JSON.parse(localStorage.getItem("beres_spjlap_dok") || "[]"); } catch (x) {}   // yang tidak ikut di tab Semua Berkas
    function gambar() {
      pakaiIdentitas();
      document.getElementById("kop-cetak").innerHTML = "";
      const w = el.querySelector(".wadah");
      const opsi = kegiatan.map((k) => `<option value="${e(k.id)}"${k.id === sub ? " selected" : ""}>${e(((k.kode ? k.kode + " " : "") + (k.nama || "")).trim())}</option>`).join("");
      let isi = "";
      if (sub) {
        const k = cariKeg(sub), tr = transaksi(), R = daftarRek(tr), d = ttdData();
        const kurang = [[d.pa, "Pengguna Anggaran"], [d.pptk, "PPTK sub-kegiatan ini"], [d.bend, "Bendahara Pengeluaran"]].filter(([o]) => !o.nama).map((x) => x[1]);
        const info = `<div class="kecil tak-cetak" style="margin:6px 0">${R.versi ? "Pagu per rekening dari <b>" + R.versi + "</b> yang berlaku " + e(tglPanjang(akhirBulan(bulan))) + "." : '⚠ Rincian DPA sub-kegiatan ini belum di-upload, jadi pagu rekening kosong (upload di Pusat Upload → DPA Rincian).'}
          ${kurang.length ? ` ⚠ Penandatangan belum ada: ${kurang.join(", ")} (menu <a href="#/spj-penandatangan">Penandatangan</a>).` : ""}</div>` + periksaRek(tr, R);
        isi = info + (tab === "transaksi" ? tabTransaksi(tr, R)
          : `${tab === "bku" ? isianSp2d(tr) : ""}<div class="pratinjau">${tab === "semua" ? DOK.filter(([kd]) => !dokMati.includes(kd)).map(([kd]) => LAP[kd](tr, R, d, k)).join("") || '<p class="kosong tak-cetak">Tidak ada berkas yang dipilih.</p>' : (LAP[tab] || LAP.sipd)(tr, R, d, k)}</div>`);
      }
      else isi = `<div class="kecil tak-cetak" style="margin:6px 0">Pilih sub-kegiatan untuk membuat laporannya, atau klik nama sub-kegiatan di tabel ini.</div><div class="pratinjau">${rekapSub()}</div>`;
      w.innerHTML = (gagal.length ? `<div class="pita">⚠ Sebagian data gagal dimuat (${e(gagal.join(", "))}). Periksa internet, lalu muat ulang halaman.</div>` : "") +
        `<div class="kartu tak-cetak"><div class="baris-alat" style="margin:0;flex-wrap:wrap">
          <label style="flex:1;min-width:260px">Sub-kegiatan <select class="pilih-sub" style="width:100%"><option value="">— pilih sub-kegiatan —</option>${opsi}</select></label>
          <label>Bulan <select class="pilih-bulan">${BULAN.map((b, i) => `<option value="${i + 1}"${i + 1 === bulan ? " selected" : ""}>${b}</option>`).join("")}</select></label>
          <label>Tanggal tanda tangan <input type="date" class="pilih-tgl" value="${e(tglTtd || akhirBulan(bulan))}"></label></div>
          ${sub ? `<div class="tab-spj">${TAB.map(([kd, l]) => `<button type="button" class="tombol${kd === tab ? " utama" : ""}" data-tab="${kd}">${l}</button>`).join("")}</div>
          ${tab !== "transaksi" ? `<div class="baris-alat" style="margin:6px 0 0"><button type="button" class="tombol" data-word>⤓ Word</button><button type="button" class="tombol utama" data-pdf title="Unduh PDF F4 dari laporan yang tampil">⤓ PDF (F4)</button><button type="button" class="tombol" data-cetak>🖨 Cetak (F4)</button>
            ${tab === "pengantar" ? `<label class="kecil">Nomor urut surat pengantar <input class="pg-no" value="${e(dataPengantar().no || "")}" style="width:90px"${bisaTulis ? "" : " disabled"}></label>` : ""}${!["sipd", "pengantar", "pajak", "bku", "kontrol"].includes(tab) ? `<label class="kecil"><input type="checkbox" data-hanya-ada${hanyaAda ? " checked" : ""}> Hanya rekening yang ada transaksinya</label>` : ""}</div>
          ${tab === "semua" ? `<div class="baris-alat" style="margin:6px 0 0"><span class="kecil"><b>Yang ikut:</b></span>${DOK.map(([kd, l]) => `<label class="kecil"><input type="checkbox" data-dok-lap="${kd}"${dokMati.includes(kd) ? "" : " checked"}> ${l}</label>`).join("")}</div>` : ""}` : ""}` : ""}</div>` + isi;
      App.cariSub(w.querySelector("select.pilih-sub"), kegiatan);
    }
    el.innerHTML = `<style>
        @page { size: 215mm 330mm; margin: 12mm 12mm 12mm 18mm; @bottom-right { content: none; } }
        @page lanskap { size: 330mm 215mm; margin: 10mm 10mm 10mm 12mm; } .lembar-cetak.lanskap { page: lanskap; }
        .spjlap .lap { font-family: Arial, sans-serif; font-size: 12px; color: #000; margin: 0 auto 18px; max-width: 900px; } .spjlap .lap.lanskap { max-width: 1250px; }
        .spjlap .lap-judul { text-align: center; font-weight: bold; margin: 4px 0 8px; line-height: 1.35; }
        .spjlap .lap-info { margin: 0 0 6px; border-collapse: collapse; } .spjlap .lap-info td { border: 0 !important; padding: 0 6px 0 0; font-size: 12px; vertical-align: top; } .spjlap .lap-info td.lbl { white-space: nowrap; width: 150px; }
        .spjlap .tabel-sp2d div.merah { color: var(--bahaya); font-size: 12px; margin-top: 3px; }
        .spjlap .lap-anak { font-weight: bold; margin: 10px 0 2px; } .spjlap a.taut { color: inherit; text-decoration: none; cursor: pointer; } .spjlap a.taut:hover { text-decoration: underline; } .spjlap .bku tr:has(a.taut):hover td { background: var(--utama-lembut); }
        .spjlap .tabel-sp2d a.taut { color: var(--utama, #1d4ed8); text-decoration: underline; }
        .spjlap .tabel-surat { width: 100%; border-collapse: collapse; margin: 4px 0 6px; }
        .spjlap .tabel-surat th, .spjlap .tabel-surat td { border: 1px solid #000; padding: 2px 4px; font-size: 11px; color: #000; vertical-align: top; text-transform: none; letter-spacing: 0; }
        .spjlap .tabel-surat th { background: #f1f3f5; text-align: center; vertical-align: middle; white-space: normal; } .spjlap .tabel-surat td { white-space: normal; } .spjlap .lap-tabel td:first-child { white-space: nowrap; } .spjlap .tabel-surat tr.no-kol th { font-weight: normal; font-size: 9.5px; padding: 1px; }
        .spjlap .tabel-surat td.angka { text-align: right; white-space: nowrap; } .spjlap .tabel-surat td.tengah { text-align: center; } .spjlap .tabel-surat td.kanan { text-align: right; } .spjlap tr.tebal td { font-weight: bold; }
        .spjlap .ttd-surat { width: 100%; margin-top: 12px; break-inside: avoid; border-collapse: collapse; } .spjlap .ttd-surat td { border: 0 !important; text-align: center; vertical-align: top; font-size: 12px; padding: 0 4px; }
        .spjlap .ruang-ttd { height: 52px; } .spjlap .surat-pg { font-family: Arial, sans-serif; font-size: 13px; color: #000; max-width: 860px; margin: 0 auto 18px; } .spjlap .surat-pg p { margin: 8px 0; } .spjlap .surat-pg p.kanan { text-align: right; } .spjlap .kecil-pg { font-size: 10.5px; } .spjlap .tab-spj { display: flex; gap: 6px; flex-wrap: wrap; margin: 10px 0 0; }
        .spjlap .tabel-trans input, .spjlap .tabel-trans select { font: inherit; font-size: 12px; } .spjlap .tabel-trans input.angka { text-align: right; } .spjlap tr.baris-ls td { background: #f6f9fc; }
        .spjlap .lanskap .kop-surat { min-height: 0; padding-bottom: 6px; margin-bottom: 8px; } .spjlap .lanskap .kop-logo { height: 74px; width: auto; } .spjlap .lanskap .kop-surat .k1 { font-size: 11pt; line-height: 1.2; } .spjlap .lanskap .kop-surat .k3 { font-size: 9pt; }
        @media print { .spjlap .lap, .spjlap .lap.lanskap { max-width: none; } .lembar-cetak.lanskap { width: 303mm; }
          .spjlap .tabel-surat th, .spjlap .tabel-surat td { font-size: 8.5pt; border: 1px solid #000 !important; } .spjlap .lap-info td, .spjlap .ttd-surat td, .spjlap .lap-judul { font-size: 10pt; } .spjlap .tabel-surat tr { break-inside: avoid; }
          .spjlap .tabel-surat td { padding: 1px 3px; } .spjlap .lap-judul { margin: 0 0 4px; } .spjlap .ruang-ttd { height: 44px; } .spjlap .ttd-surat { margin-top: 6px; } }
      </style>
      <div class="spjlap"><h1 class="tak-cetak">Laporan SPJ Bulanan</h1>
      <p class="ket tak-cetak">Laporan bendahara per sub-kegiatan per bulan: SPJ Fungsional, Laporan Pengeluaran Kas, Buku Kas Bantu, Rincian per Objek, Buku Pajak. Nomor SP2D diisi di tab BKU. Pencairan LS dari menu SPJ LS terisi otomatis; UP/GU/TU dan LS Gaji/Honor diisi di tab Transaksi.
        Angka resmi tetap dari SIPD — pakai tab <b>Cocokkan SIPD</b> untuk memeriksa.</p>
      <div class="wadah"></div></div>`;
    const akar = el.querySelector(".spjlap");
    const simpanSesi = () => { try { sessionStorage.setItem("spjlap_sub", sub); sessionStorage.setItem("spjlap_bulan", bulan); sessionStorage.setItem("spjlap_tab", tab); } catch (x) {} };
    const tanda = (t) => { const s = el.querySelector(".tanda-simpan"); if (s) s.textContent = t; };
    async function simpan(x) {
      try { tanda("Menyimpan…"); const r = await App.db.simpan(KOL, x), i = kas.findIndex((y) => y.id === r.id); if (i < 0) kas.push(r); else kas[i] = r; tanda("✓ Tersimpan"); return r; }
      catch (er) { console.error(er); App.toast("Gagal menyimpan: " + (er.message || er), 7000); tanda("⚠ Belum tersimpan"); return null; }
    }
    // berkas yang dibuka dari BKU diberi tombol melayang "Kembali ke BKU"; hilang bila pindah ke menu lain
    const BERKAS = ["#/spj-ls", "#/spj-gu", "#/spj-perjadin", "#/spj-telaah-gu"];
    function tombolKembali() {
      document.getElementById("kembali-bku")?.remove();
      const b = document.createElement("button"); b.id = "kembali-bku"; b.type = "button"; b.className = "tombol utama tak-cetak"; b.textContent = "← Kembali ke BKU";
      b.style.cssText = "position:fixed;right:22px;bottom:22px;z-index:50;box-shadow:0 4px 14px rgba(0,0,0,.25)";
      const lepas = () => { b.remove(); removeEventListener("hashchange", cek); }, cek = () => { if (!BERKAS.includes(location.hash)) lepas(); };
      b.onclick = () => { b.disabled = true; b.textContent = "Menyimpan…"; setTimeout(() => { try { sessionStorage.setItem("spjlap_tab", "bku"); } catch (x) {} location.hash = "#/spj-laporan"; }, 1500); };   // beri waktu simpan otomatis selesai
      document.body.appendChild(b); setTimeout(() => addEventListener("hashchange", cek), 300);
    }
    akar.onclick = async (ev) => {
      // nomor SP2D masih titik-titik: klik kotaknya langsung menandai titik-titik itu, tinggal ketik nomornya
      if (ev.target.dataset.s === "no") { const i = ev.target, p = i.value.indexOf(App.sp2d.TITIK); if (p >= 0 && i.value.slice(0, p).split("/").length === 3 && i.selectionStart === i.selectionEnd) i.setSelectionRange(p, p + App.sp2d.TITIK.length); return; }
      const t = ev.target.closest("button, a[data-buka-ls], a.taut"); if (!t || t.disabled) return;
      const d = t.dataset; if (t.classList.contains("taut")) ev.preventDefault();
      if (tab === "bku" && (d.bukaGu || d.bukaLs || d.bukaAju)) tombolKembali();
      if (d.keSub) { sub = d.keSub; tab = "kontrol"; simpanSesi(); gambar(); return window.scrollTo(0, 0); }
      if ("keSemua" in d) { sub = ""; simpanSesi(); gambar(); return window.scrollTo(0, 0); }
      if (d.tabKe) { tab = d.tabKe; simpanSesi(); return gambar(); }
      if ("keLs" in d) { try { sessionStorage.setItem("spjls_sub", sub); sessionStorage.setItem("spjls_buka", ""); } catch (x) {} location.hash = "#/spj-ls"; return; }
      if (d.bukaGu) { ev.preventDefault(); const pd = /^perjadin/.test((guData.find((g) => g.id === d.bukaGu) || {}).jenis || ""); try { sessionStorage.setItem("spjgu_sub", sub); sessionStorage.setItem(pd ? "spjpd_buka" : "spjgu_buka", d.bukaGu); } catch (x) {} location.hash = pd ? "#/spj-perjadin" : "#/spj-gu"; return; }
      if (d.bukaAju) { try { sessionStorage.setItem("spjgu_sub", sub); sessionStorage.setItem("spjgu_aju", d.bukaAju); } catch (x) {} location.hash = "#/spj-telaah-gu"; return; }
      if (d.bukaLs) { ev.preventDefault(); try { sessionStorage.setItem("spjls_sub", sub); sessionStorage.setItem("spjls_buka", d.bukaLs); } catch (x) {} location.hash = "#/spj-ls"; return; }
      if (d.tab) { tab = d.tab; simpanSesi(); return gambar(); }
      if ("cetak" in d) return window.print();
      const namaFile = () => `${((TAB.find((x) => x[0] === tab) || [])[1] || "Laporan SPJ").replace(/^[^A-Za-z]+/, "").replace(" & SP2D", "")} ${cariKeg(sub).kode || ""} ${BULAN[bulan - 1]} ${T}`;
      if ("word" in d) return App.keWord(namaFile(), el.querySelector(".pratinjau"), { ukuran: 10 });
      if ("pdf" in d) { t.disabled = true; try { await App.muatSkrip("inti/unduh.js"); await App.unduhPdfSurat(el.querySelector(".pratinjau"), namaFile()); } catch (x) { console.error(x); App.toast("Gagal mengunduh PDF: " + x.message, 7000); } finally { t.disabled = false; } return; }
      if (d.cairkan) { if (bolehSp2d(d.cairkan)) await cairkan(d.cairkan); return; }
      if (!bisaTulis) return;
      if ("kasBaru" in d) return isiKas(null);
      if (d.kasUbah) return isiKas(kas.find((y) => y.id === d.kasUbah));
      if ("tambah" in d) {
        const kini = App.isoLokal(), tgl = kini.slice(0, 7) === akhirBulan(bulan).slice(0, 7) ? kini : akhirBulan(bulan).slice(0, 8) + "01";
        const akhir = kas.filter((x) => x.kegiatan === sub).slice(-1)[0] || {};
        const r = await simpan({ tahun: T, kegiatan: sub, tanggal: tgl, noBukti: "", jenis: akhir.jenis || "GU", rekKode: "", uraian: "", jumlah: 0, ppn: 0, pph21: 0, pph22: 0, pph23: 0, phr: 0 });
        if (r) { gambar(); const n = el.querySelector(`tr[data-id="${r.id}"] input[data-f="uraian"]`); if (n) n.focus(); }
        return;
      }
      if (d.hapus) {
        const x = kas.find((y) => y.id === d.hapus); if (!x) return;
        if (!confirm(`Hapus transaksi ${x.uraian || "(tanpa uraian)"} Rp ${App.rp(x.jumlah || 0)}?`)) return;
        try { await App.db.hapus(KOL, x.id); kas = kas.filter((y) => y.id !== x.id); gambar(); } catch (er) { App.toast("Gagal menghapus: " + (er.message || er), 7000); }
      }
    };
    akar.onchange = async (ev) => {
      const t = ev.target;
      if (t.classList.contains("pilih-sub")) { sub = t.value; simpanSesi(); return gambar(); }
      if (t.classList.contains("pilih-bulan")) { bulan = Number(t.value); tglTtd = ""; simpanSesi(); return gambar(); }
      if (t.classList.contains("pilih-tgl")) { tglTtd = t.value; return gambar(); }
      if (t.classList.contains("pg-no")) { if (!bisaTulis) return; const x = Object.assign({ id: idPengantar(), tahun: T, kegiatan: sub, tipe: "pengantar", bulan }, dataPengantar(), { no: t.value.trim() }); await simpan(x); return gambar(); }
      if ("hanyaAda" in t.dataset) { hanyaAda = t.checked; try { localStorage.setItem("beres_spjlap_hanyaada", hanyaAda ? "1" : "0"); } catch (x) {} return gambar(); }
      if (t.dataset.dokLap) { dokMati = dokMati.filter((y) => y !== t.dataset.dokLap).concat(t.checked ? [] : [t.dataset.dokLap]); try { localStorage.setItem("beres_spjlap_dok", JSON.stringify(dokMati)); } catch (x) {} return gambar(); }
      if (t.dataset.s) { const brs = t.closest("tr[data-sp2d]"), sb = brs.dataset.sp2d.split(","), tgl = brs.querySelector('[data-s="tgl"]').value;
        if (!sb.every(bolehSp2d)) return;
        if (!tgl && sb.some((y) => /^(ls|kas):/.test(y))) { App.toast("Tanggal belanja ini tidak boleh kosong karena menentukan bulannya.", 5000); return gambar(); }
        if (tgl && tgl.slice(0, 4) !== String(T)) { App.toast(`Tanggal SP2D harus di tahun ${T}.`, 5000); return gambar(); }
        const no = App.sp2d.lengkap(brs.querySelector('[data-s="no"]').value, { jenis: brs.dataset.jenis === "GU" ? "GU" : "LS", tgl, ada: semuaSp2d() });
        return simpanSp2d(sb, t.dataset.s === "tgl" ? App.sp2d.gantiBulan(no, tgl) : no, tgl); }
      if ("semuaBln" in t.dataset) { try { sessionStorage.setItem("spjlap_semua", t.checked ? "1" : "0"); } catch (x) {} return gambar(); }
      const tr = t.closest("tr[data-id]"); if (!tr || !bisaTulis) return;
      const x = kas.find((y) => y.id === tr.dataset.id), f = t.dataset.f; if (!x || !f) return;
      if (f === "jumlah" || PAJAK.some(([kd]) => kd === f)) { x[f] = Math.round(angka(t.value)); t.value = x[f] ? App.rp(x[f]) : ""; }
      else if (f === "tanggal" && !t.value) { t.value = x.tanggal; return; }
      else x[f] = t.value.trim();
      if (f === "rekKode") { const RB = App.rincianBerlaku(cariKeg(sub).rincianDpa, akhirBulan(bulan)); const r = ((RB && RB.data.rekening) || []).find((y) => y.kode === x.rekKode); x.rekNama = r ? r.nama || "" : x.rekNama || ""; if (r && !x.uraian) { x.uraian = r.nama || ""; const u = tr.querySelector('[data-f="uraian"]'); if (u) u.value = x.uraian; } }
      const r = await simpan(x);
      if (r && (f === "jumlah" || f === "tanggal" || PAJAK.some(([kd]) => kd === f))) gambar();
    };
    gambar();
  },
});
