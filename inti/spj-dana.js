/* BERKAS DANA & PESANAN untuk menu SPJ GU dan Perjalanan Dinas (format mengikuti DATA\form SPJ):
     npd     : Nota Pencairan Dana        telaah : Telaah GU (mendatar)        panjar : Telaah Panjar (uang muka)
     pesanan : Nota Pesanan               jawab  : Nota Jawaban Pesanan        bast1 / bast2 : BA Serah Terima toko → Pengurus Barang → PPTK
   App.spjDana(c): c = alat bantu dari modul spj-gu.js. Isian tersimpan di berkas: p.npd { no, tgl, dpaNo, gabung[], lalu{kode} }, p.pes { no, tgl, tglJawab, noBast1, noBast2, tglBast }.
   "Pencairan sebelumnya" dihitung otomatis: SPJ GU & perjalanan dinas (Diajukan / Sudah dibayar) + SPJ LS (Sudah cair) + transaksi Laporan SPJ Bulanan,
   sampai tanggal berkas; bisa diganti per rekening atau diambil dari SPJ Fungsional SIPD. */
App.spjDana = (c) => {
  const { e, rp, tglPanjang, rupiahHuruf, kopS, judul, ttd, colPj, tabelRincian, jmlBaris, hitung, TITIK, KOSONG, SING, KAB, KOTA, OPD, T, ROM, kap, tb, hariIni } = c;
  const angka = (n) => (Math.round(Number(n) || 0) ? rp(n) : "-");
  const TAHUN = "...................... " + T;
  const PAJAK = [["ppn", "PPN"], ["pph21", "PPh 21"], ["pph22", "PPh 22"], ["pph23", "PPh 23"], ["phr", "PHR"]];
  const jenisPajak = (n) => (/ppn/i.test(n) ? "ppn" : /21/.test(n) ? "pph21" : /22/.test(n) ? "pph22" : /23/.test(n) ? "pph23" : /phr|pb ?1|restoran|hotel|daerah/i.test(n) ? "phr" : "");
  const bidang = (p) => App.bidangSubKeg(c.cariKeg(p.kegiatan));
  const kodeBid = (p) => (App.K.kodeBidang || {})[bidang(p)] || ". . .";

  // ---------- nomor ----------
  const noNpd = (p) => String((p.npd || {}).no || "").trim() || `050/${KOSONG}/${kodeBid(p)}/${SING}/${T}`;
  // nomor NPD berikutnya di bidang yang sama: nomor urut terbesar + 1, bentuknya mengikuti nomor itu
  function npdBerikut(p) {
    let atas = null, n = -1;
    c.guSemua().filter((x) => x.id !== p.id && c.semuaKeg(x.kegiatan) && App.bidangSubKeg(c.semuaKeg(x.kegiatan)) === bidang(p)).forEach((x) => { const s = String((x.npd || {}).no || ""), b = s.split("/"), v = parseInt(b[1], 10); if (v > n) { n = v; atas = b; } });
    if (!atas) return "";
    const lama = atas[1].trim(), baru = atas.slice(); baru[1] = atas[1].replace(lama, String(n + 1).padStart(lama.length, "0"));
    return baru.join("/");
  }
  const bln = (tgl) => (tgl ? ROM[Number(tgl.slice(5, 7)) - 1] : KOSONG);
  const noPes = (p, f, tgl) => String((p.pes || {})[f] || "").trim() || `900/${KOSONG}/${SING}/${kodeBid(p)}/${bln(tgl)}/${T}`;
  // nomor DPA sama untuk semua sub-kegiatan: bawaan = yang terakhir diisi (di sini atau di menu SPJ LS)
  const dpaTerakhir = () => { const a = c.guSemua().filter((x) => (x.npd || {}).dpaNo).map((x) => [x._waktu || "", x.npd.dpaNo]).concat(c.lsSemua().filter((x) => x.dpaNo).map((x) => [x._waktu || "", x.dpaNo])).sort((x, y) => x[0].localeCompare(y[0])); return a.length ? a[a.length - 1][1] : ""; };
  const dpaOto = (p) => App.dpaPada(p.kegiatan, (p.npd || {}).tgl || (p.spt || {}).tgl || p.tanggal || App.isoLokal()).no || dpaTerakhir();   // dari file DPA yang berlaku pada tanggal berkas
  const noDpa = (p) => (p.npd || {}).dpaNo || dpaOto(p);

  // ---------- hitungan per rekening ----------
  const grupOf = (p) => [p].concat(((p.npd || {}).gabung || []).map((id) => c.guSemua().find((x) => x.id === id && x.kegiatan === p.kegiatan && x.id !== p.id)).filter(Boolean));
  const indukGabung = (p) => c.guSemua().find((x) => x.id !== p.id && x.kegiatan === p.kegiatan && ((x.npd || {}).gabung || []).includes(p.id)) || null;
  const waktu = (x) => String(x.tanggal || "") + "|" + String(x._dibuatWaktu || "9") + "|" + String(x.id || "");
  function sipd(p) {   // SPJ Fungsional SIPD terakhir sebelum bulan berkas ini
    const k = c.cariKeg(p.kegiatan), m = Number(String(p.tanggal || hariIni).slice(5, 7));
    const f = c.realisasi().filter((r) => r.jenis === "fungsional" && Number(r.tahun || T) == T && Number(r.bulan) < m && r.subs && r.subs[k.kode]).sort((a, b) => b.bulan - a.bulan)[0];
    return f ? { bulan: Number(f.bulan), rek: f.subs[k.kode].rek || {} } : null;
  }
  function dana(p) {
    const k = c.cariKeg(p.kegiatan), tgl = p.tanggal || hariIni, RB = App.rincianBerlaku(k.rincianDpa, tgl), peta = new Map(), grup = grupOf(p), ids = new Set(grup.map((x) => x.id));
    const ambil = (kode, nama) => { kode = kode || "(tanpa kode rekening)"; if (!peta.has(kode)) peta.set(kode, { kode, nama: nama || "", pagu: 0, oto: 0, ini: 0, ppn: 0, pph21: 0, pph22: 0, pph23: 0, phr: 0 }); return peta.get(kode); };
    ((RB && RB.data.rekening) || []).filter((r) => r.kode).forEach((r) => (ambil(r.kode, r.nama).pagu += Number(r.jumlah) || 0));
    grup.forEach((g) => { const h = hitung(g), r = ambil(g.rekKode, g.rekNama); r.ini += h.b; h.pj.forEach((t) => { const j = jenisPajak(t.nama || ""); if (j) r[j] += t.jml; }); });
    c.guSemua().filter((x) => x.kegiatan === p.kegiatan && !ids.has(x.id) && ["Diajukan", "Sudah dibayar"].includes(x.status) && waktu(x) < waktu(p)).forEach((x) => (ambil(x.rekKode, x.rekNama).oto += hitung(x).b));
    c.lsSemua().filter((x) => x.kegiatan === p.kegiatan && x.status === "Sudah cair" && x.tglCair && x.tglCair <= tgl).forEach((x) => {
      const b = x.bruto != null ? Number(x.bruto) || 0 : (x.items || []).reduce((s, y) => s + jmlBaris(y.vol, y.harga), 0), rr = (x.rincianRek || []).filter((r) => r.kode && Number(r.jumlah));
      if (rr.length < 2) { ambil(x.rekKode, x.rekNama).oto += b; return; }
      const tot = rr.reduce((s, r) => s + Number(r.jumlah), 0) || 1; let sisa = b;
      rr.forEach((r, i) => { const v = i === rr.length - 1 ? sisa : Math.round(b * Number(r.jumlah) / tot); sisa -= v; ambil(r.kode, r.nama).oto += v; });
    });
    c.kas().filter((x) => x.kegiatan === p.kegiatan && x.tipe !== "pengantar" && x.tanggal && x.tanggal <= tgl).forEach((x) => (ambil(x.rekKode, x.rekNama).oto += Number(x.jumlah) || 0));
    const ganti = (p.npd || {}).lalu || {}, rek = [...peta.values()].sort((a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true }));
    const tot = { pagu: 0, lalu: 0, ini: 0, sisa: 0, pajak: 0, ppn: 0, pph21: 0, pph22: 0, pph23: 0, phr: 0 };
    rek.forEach((r) => { r.lalu = ganti[r.kode] != null ? Number(ganti[r.kode]) || 0 : r.oto; r.sisa = r.pagu - r.lalu - r.ini; r.pajak = PAJAK.reduce((s, [j]) => s + r[j], 0); Object.keys(tot).forEach((f) => (tot[f] += r[f])); });
    return { k, rek, tot, grup, net: tot.ini - tot.pajak, adaDpa: !!RB };
  }

  // ---------- berkas ----------
  const tglDana = (p) => ((p.npd || {}).tgl ? tglPanjang(p.npd.tgl) : TAHUN);
  const kepalaOpd = `Kepala ${SING}`;
  const info = (a, b) => `<tr><td class="lbl-r">${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`;
  const orang = (o, atas) => colPj(o, atas);
  const dok = {
    npd: (p, x) => { const d = dana(p);
      return `<section class="lembar-cetak surat npd-lembar">
        <div class="tengah" style="text-align:center;font-weight:bold;line-height:1.45">PEMERINTAH KABUPATEN ${e(KAB.toUpperCase())}<br>${App.barisKop().opd.filter((b) => !/^\s*\(.*\)\s*$/.test(b)).map((b) => e(b) + "<br>").join("")}NOTA PENCAIRAN DANA (NPD)<br><span style="font-weight:normal">Nomor : ${e(noNpd(p))}</span></div>
        <div class="npd-kotak"><p style="margin:2px 0;text-align:left"><b>BENDAHARA PENGELUARAN</b><br>SKPD : ${e(OPD)}<br>Supaya mencairkan dana kepada :</p>
          <table class="tanpa-garis daftar-no">${[["Pejabat Pelaksana Teknis Kegiatan", e(x.pptk.nama || TITIK)], ["Program", e(d.k.program || TITIK)], ["Kegiatan", e(d.k.kegiatan || TITIK)], ["Sub Kegiatan", e(((d.k.kode || "") + " " + (d.k.nama || "")).trim())],
            ["Nomor DPA / DPPA-SKPD", e(noDpa(p) || TITIK)], ["Tahun Anggaran", T], ["Jumlah Dana Yang Diminta", `<b>Rp ${angka(d.tot.ini)}</b><br><i>${e(rupiahHuruf(d.tot.ini))}</i>`]]
            .map(([a, b], i) => `<tr><td class="no-p">${i + 1}.</td><td style="width:245px">${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`).join("")}</table></div>
        <p class="tengah" style="margin:6px 0 2px"><b>Pembebanan Pada Kode Rekening</b></p>
        <table class="tabel-surat"><thead><tr><th style="width:5%">No Urut</th><th style="width:17%">Kode Rekening</th><th>Uraian</th><th style="width:13%">Anggaran (Rp)</th><th style="width:13%">Akumulasi Pencairan Sebelumnya</th><th style="width:12%">Pencairan Saat Ini</th><th style="width:12%">Sisa</th></tr></thead><tbody>
          ${d.rek.map((r, i) => `<tr><td class="tengah">${i + 1}</td><td>${e(r.kode)}</td><td>${e(r.nama)}</td><td class="angka">${angka(r.pagu)}</td><td class="angka">${angka(r.lalu)}</td><td class="angka">${angka(r.ini)}</td><td class="angka">${angka(r.sisa)}</td></tr>`).join("")}
          <tr><td colspan="3" class="tengah"><b>Jumlah</b></td>${["pagu", "lalu", "ini", "sisa"].map((f) => `<td class="angka"><b>${angka(d.tot[f])}</b></td>`).join("")}</tr></tbody></table>
        <table class="tanpa-garis npd-jumlah" style="margin-top:4px"><tr><td colspan="4"><b>Potongan-potongan</b></td></tr>
          ${[["PPN", d.tot.ppn], ["PPh 21/22/23 / PHR", d.tot.pajak - d.tot.ppn], ["Jumlah yang diminta", d.tot.ini], ["Potongan", d.tot.pajak], ["<b>Jumlah yang dibayar</b>", d.net]].map(([a, v]) => `<tr><td style="width:190px">${a}</td><td class="tt-p">:</td><td style="width:30px">Rp</td><td class="angka" style="width:120px;text-align:right">${angka(v)}</td></tr>`).join("")}</table>
        <p>Terbilang : <i>${e(rupiahHuruf(d.net))}</i></p>
        ${ttd([orang(x.pa, "<br>Kepala SKPD,"), orang(x.pptk, `${e(KOTA)}, ${e(tglDana(p))}<br>PPTK,`)])}</section>`; },
    telaah: (p, x) => { const d = dana(p);
      return `<section class="lembar-cetak surat lanskap telaah-lembar" data-pt-tetap="9.5">${kopS()}
        ${judul("TELAAH GU", null)}
        <table class="tanpa-garis" style="margin:6px 0">${info("Kepada Yth.", `${e(kepalaOpd)} Kabupaten ${e(KAB)}`)}${info("Dari", `PPTK ${e(d.k.nama || "")}`)}${info("Tanggal", e(tglDana(p)))}${info("Perihal", "Permohonan Pengajuan GU")}</table>
        <p>Dalam rangka pelaksanaan Sub Kegiatan ${e(((d.k.kode || "") + " " + (d.k.nama || "")).trim())} di ${e(bidang(p) || TITIK)}, dengan ini kami sampaikan permohonan pengajuan GU sebagai berikut :</p>
        <table class="tabel-surat"><thead><tr><th rowspan="2" style="width:3.5%">No Urut</th><th rowspan="2" style="width:11%">Kode Rekening</th><th rowspan="2">Uraian</th><th rowspan="2" style="width:7.5%">Pagu Anggaran</th><th rowspan="2" style="width:8%">GU/UP/TU/LS Sampai Yang Lalu</th><th rowspan="2" style="width:7.5%">Saldo Sampai Saat Ini</th><th rowspan="2" style="width:8%">Pengajuan GU/UP/TU/LS</th><th colspan="5">Pajak</th><th rowspan="2" style="width:7.5%">Jumlah Bersih</th></tr>
          <tr>${PAJAK.map(([, n]) => `<th style="width:5%">${n}</th>`).join("")}</tr></thead><tbody>
          ${d.rek.map((r, i) => `<tr><td class="tengah">${i + 1}</td><td>${e(r.kode)}</td><td>${e(r.nama)}</td>${[r.pagu, r.lalu, r.sisa, r.ini].concat(PAJAK.map(([j]) => r[j]), r.ini - r.pajak).map((n) => `<td class="angka">${angka(n)}</td>`).join("")}</tr>`).join("")}
          <tr><td colspan="3" class="tengah"><b>Jumlah</b></td>${[d.tot.pagu, d.tot.lalu, d.tot.sisa, d.tot.ini].concat(PAJAK.map(([j]) => d.tot[j]), d.net).map((n) => `<td class="angka"><b>${angka(n)}</b></td>`).join("")}</tr></tbody></table>
        <p>Terbilang : <b><i>${e(rupiahHuruf(d.tot.ini))}</i></b></p>
        <p>Demikian disampaikan, atas perhatian dan persetujuannya diucapkan terima kasih.</p>
        ${ttd([orang(x.pa, `Mengetahui,<br>${e(kepalaOpd)},`), null, orang(x.pptk, "<br>PPTK,")])}</section>`; },
    panjar: (p, x) => { const s = p.spt || {}, k = c.cariKeg(p.kegiatan), PJ = /^perjadin/.test(p.jenis), ps = (p.peserta || []).filter((o) => o.nama);
      let tot = 0;
      const barang = PJ ? [] : p.jenis === "honor" ? (p.orang || []).filter((o) => o.nama).map((o) => ({ n: `${o.nama}${o.peran ? " (" + o.peran + ")" : ""}`, v: o.vol, s: o.satuan, h: o.tarif })) : (p.items || []).filter((y) => y.nama).map((y) => ({ n: y.nama, v: y.vol, s: y.satuan, h: y.harga }));
      if (!(PJ ? ps : barang).length) return "";
      const isi = !PJ ? barang.map((b, i) => { const j = jmlBaris(b.v, b.h); tot += j; return `<tr><td class="tengah">${i + 1}.</td><td>${e(b.n)}</td><td class="tengah">${e(c.angkaV(b.v))}</td><td class="tengah">${e(b.s || "")}</td><td class="angka">${angka(b.h)}</td><td class="angka">${angka(j)}</td></tr>`; }).join("")
        : `<tr><td></td><td colspan="6"><b>Tanggal ${c.rentangTgl(s)}</b></td></tr>` + ps.map((o, i) => `<tr><td class="tengah">${i + 1}.</td><td colspan="6"><b>${e(o.nama)}</b></td></tr>` + (o.biaya || []).filter((b) => b.uraian || Number(b.tarif)).map((b) => { const j = jmlBaris(b.vol, b.tarif); tot += j;
        return `<tr><td></td><td>- ${e(b.uraian || "")}</td><td class="tengah">${e(c.angkaV(b.vol))} ${e(b.satuan || "")}</td><td class="tengah">1</td><td class="angka">${angka(b.penuh || b.tarif)}</td><td class="tengah">${b.penuh ? "30%" : ""}</td><td class="angka">${angka(j)}</td></tr>`; }).join("")).join("");
      const kepala = PJ ? `<tr><th rowspan="2" style="width:5%">No</th><th rowspan="2">Uraian</th><th colspan="4">Rincian Perhitungan</th><th rowspan="2" style="width:17%">Jumlah (Rp)</th></tr><tr><th style="width:12%">Lama / Volume</th><th style="width:8%">Jml Org</th><th style="width:15%">Satuan Harga (Rp)</th><th style="width:7%">30%</th></tr>`
        : `<tr><th style="width:5%">No</th><th>Uraian</th><th style="width:10%">Volume</th><th style="width:12%">Satuan</th><th style="width:17%">Satuan Harga (Rp)</th><th style="width:17%">Jumlah (Rp)</th></tr>`;
      return `<section class="lembar-cetak surat">${kopS()}
        <table class="tanpa-garis" style="margin:8px 0">${info("Kepada Yth.", `${e(kepalaOpd)} Kabupaten ${e(KAB)}`)}${info("Dari", `PPTK Sub Kegiatan ${e(k.nama || "")}`)}${info("Tanggal", e(tglDana(p)))}${info("Perihal", "Permohonan Uang Panjar")}</table>
        ${judul("TELAAH PANJAR", null)}
        <p>Dengan ini kami mengajukan Uang Panjar yang dibebankan pada Sub Kegiatan ${e(((k.kode || "") + " " + (k.nama || "")).trim())} di ${e(bidang(p) || TITIK)}, untuk ${PJ ? `perjalanan dinas ke ${e(s.tujuan || TITIK)} tanggal ${c.rentangTgl(s)}` : e(p.uraian || p.acara || p.rekNama || TITIK)}, dengan rincian sebagai berikut :</p>
        <table class="tabel-surat"><thead>${kepala}</thead><tbody>${isi}
          <tr><td colspan="${PJ ? 6 : 5}" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${angka(tot)}</b></td></tr></tbody></table>
        <p>Terbilang : <i>${e(rupiahHuruf(tot))}</i></p><p>Demikian disampaikan, atas persetujuannya kami ucapkan terima kasih.</p>
        ${ttd([orang(x.pa, `Mengetahui,<br>${e(kepalaOpd)},`), orang(x.pptk, `${e(KOTA)}, ${e(tglDana(p))}<br>PPTK,`)])}</section>`; },

    pesanan: (p, x) => { const t = p.toko || {}, s = p.pes || {}, k = c.cariKeg(p.kegiatan), it = (p.items || []).filter((y) => y.nama);
      return `<section class="lembar-cetak surat">${kopS()}
        <table class="tanpa-garis" style="width:100%"><tr><td style="width:58%"></td><td>${e(KOTA)}, ${e(s.tgl ? tglPanjang(s.tgl) : TAHUN)}</td></tr>
          <tr><td><table class="tanpa-garis">${[["Nomor", e(noPes(p, "no", s.tgl))], ["Sifat", "Biasa"], ["Perihal", "<b>Nota Pesanan</b>"]].map(([a, b]) => `<tr><td style="width:60px">${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`).join("")}</table></td>
            <td><br>Kepada Yth.<br>Pimpinan ${e(t.nama || TITIK)}${t.alamat ? "<br>" + e(t.alamat) : ""}<br>di –<br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${e(KOTA)}</td></tr></table>
        <p style="margin-top:16px">Dengan hormat,</p>
        <p>Bersama ini kami sampaikan pesanan untuk keperluan pelaksanaan Sub Kegiatan ${e(k.nama || "")}, ${e(bidang(p) || "")} Tahun Anggaran ${T}. Kami memerlukan barang-barang sebagai berikut :</p>
        ${tabelRincian(it.map((y) => [c.eb(y.nama), { v: `${e(c.angkaV(y.vol))} ${e(y.satuan || "")}`, tengah: 1 }, ""]), [["Nama Barang"], ["Banyaknya Barang", "22%"], ["Keterangan", "22%"]])}</tbody></table>
        <p>Bila barang-barang yang kami maksudkan ada pada Saudara, harap menyampaikan penawaran kepada kami. Atas kerja samanya diucapkan terima kasih.</p>
        ${ttd([null, orang(x.pptk, `PPTK<br>${e(k.nama || "")},`)])}</section>`; },
    jawab: (p, x) => { const t = p.toko || {}, s = p.pes || {}, k = c.cariKeg(p.kegiatan), it = (p.items || []).filter((y) => y.nama);
      return `<section class="lembar-cetak surat">
        <div class="nota-kepala"><b style="font-size:15px">${e(t.nama || "NAMA TOKO")}</b><br>${e(t.alamat || "")}${t.npwp ? "<br>NPWP " + e(t.npwp) : ""}</div>
        <table class="tanpa-garis" style="width:100%"><tr><td style="width:58%"><br>Perihal : <b>Nota Jawaban Pesanan</b></td><td>${e(KOTA)}, ${e(s.tglJawab ? tglPanjang(s.tglJawab) : TAHUN)}<br><br>Kepada Yth.<br>PPTK ${e(k.nama || "")}<br>di –<br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${e(KOTA)}</td></tr></table>
        <p style="margin-top:16px">Sehubungan dengan Nota Pesanan Saudara tanggal ${e(s.tgl ? tglPanjang(s.tgl) : TAHUN)} Nomor : ${e(noPes(p, "no", s.tgl))}, kami beritahukan bahwa kami bersedia memenuhi pesanan yang dimaksud dengan rincian harga sebagai berikut :</p>
        ${tabelRincian(it.map((y) => [c.eb(y.nama), { v: `${e(c.angkaV(y.vol))} ${e(y.satuan || "")}`, tengah: 1 }, { v: angka(y.harga), angka: 1 }, { v: angka(jmlBaris(y.vol, y.harga)), angka: 1 }]), [["Nama Barang"], ["Jumlah Barang", "16%"], ["Harga Satuan (Rp)", "18%"], ["Jumlah Harga (Rp)", "19%"]])}
          <tr><td colspan="4" class="tengah"><b>Jumlah</b></td><td class="angka"><b>${angka(x.b)}</b></td></tr></tbody></table>
        <p>Demikian, atas kerja samanya diucapkan terima kasih.</p>
        ${ttd([null, { atas: "Hormat kami,<br>" + e(t.nama || ""), nama: t.pemilik || "", bawah: t.jabatan || "Pemilik" }])}</section>`; },
    bast1: (p, x) => { const t = p.toko || {}; return bast(p, "noBast1", { nama: t.pemilik, jabatan: `${t.jabatan || "Pemilik"} ${t.nama || ""}`.trim(), alamat: t.alamat, tanpaNip: 1 }, { nama: x.pb.nama, nip: x.pb.nip, jabatan: `Pengurus Barang ${SING} Kabupaten ${KAB}`, alamat: ALAMAT }, x.pptk); },
    bast2: (p, x) => bast(p, "noBast2", { nama: x.pb.nama, nip: x.pb.nip, jabatan: `Pengurus Barang ${SING} Kabupaten ${KAB}`, alamat: ALAMAT }, { nama: x.pptk.nama, nip: x.pptk.nip, jabatan: `PPTK ${c.cariKeg(p.kegiatan).nama || ""}`, alamat: ALAMAT }, null),
  };
  const ALAMAT = (String((App.K.kop || {}).alamat || "").split(/\s*(Telp|Fax)/i)[0].trim() + " " + KOTA).trim();
  function bast(p, f, a, b, tahu) {
    const s = p.pes || {}, d = s.tglBast ? new Date(s.tglBast + "T00:00:00") : null, k = c.cariKeg(p.kegiatan), it = (p.items || []).filter((y) => y.nama);
    const hari = d ? `${d.toLocaleDateString("id-ID", { weekday: "long" })} tanggal ${kap(tb(d.getDate()))} bulan ${d.toLocaleDateString("id-ID", { month: "long" })} tahun ${kap(tb(d.getFullYear()))}` : `................ tanggal ................ bulan ................ tahun ${kap(tb(Number(T)))}`;
    const pihak = (o, n) => `<table class="tanpa-garis data-pihak">${[["Nama", o.nama], ["Jabatan", o.jabatan], ["Alamat", o.alamat]].map(([l, v]) => `<tr><td class="lbl-p">${l}</td><td class="tt-p">:</td><td>${e(v || TITIK)}</td></tr>`).join("")}</table><p>yang selanjutnya dalam berita acara ini disebut <b>“PIHAK ${n}”</b>.</p>`;
    const kol = (o, atas) => ({ atas, nama: o.nama || "", bawah: o.tanpaNip ? (p.toko || {}).jabatan || "Pemilik" : "NIP. " + (o.nip || TITIK) });
    return `<section class="lembar-cetak surat">${kopS()}
      ${judul("BERITA ACARA SERAH TERIMA BARANG", e(noPes(p, f, s.tglBast)))}
      <p>Pada hari ini ${hari}, masing-masing yang bertanda tangan di bawah ini :</p>${pihak(a, "PERTAMA")}${pihak(b, "KEDUA")}
      <p>Menyatakan bahwa :</p>
      <ol><li>PIHAK PERTAMA telah menyerahkan barang kepada PIHAK KEDUA sesuai dengan Nota Pesanan, dalam keadaan baik dan cukup.</li>
        <li>PIHAK KEDUA telah menerima barang tersebut dari PIHAK PERTAMA dalam keadaan baik dan cukup, sesuai dengan Nota Pesanan tanggal ${e(s.tgl ? tglPanjang(s.tgl) : TAHUN)} Nomor : ${e(noPes(p, "no", s.tgl))}, untuk Sub Kegiatan ${e(k.nama || "")}, berupa :</li></ol>
      ${tabelRincian(it.map((y) => [c.eb(y.nama), { v: e(c.angkaV(y.vol)), tengah: 1 }, { v: e(y.satuan || ""), tengah: 1 }, { v: "Baik", tengah: 1 }]), [["Nama Barang"], ["Volume", "12%"], ["Satuan", "14%"], ["Keadaan", "16%"]])}</tbody></table>
      <p>Demikian Berita Acara Serah Terima Barang ini dibuat untuk dipergunakan sebagaimana mestinya.</p>
      <p class="kanan" style="margin-right:6%">${e(KOTA)}, tanggal tersebut di atas</p>
      ${ttd([kol(a, "PIHAK PERTAMA,"), kol(b, "PIHAK KEDUA,")])}${tahu ? ttd([null, orang(tahu, "Mengetahui,<br>PPTK"), null]) : ""}</section>`;
  }

  // ---------- isian ----------
  const kotak = (grup, f, label, nilai, o) => `<label${o && o.lebar ? ' class="lebar"' : ""}>${label} <input data-${grup}="${f}"${o && o.tgl ? ' type="date"' : ""} value="${e(nilai || "")}"${o && o.ph ? ` placeholder="${e(o.ph)}"` : ""}${c.mati}></label>`;
  function form(p, no, centang) {
    const d = dana(p), n = p.npd || {}, induk = indukGabung(p), lain = c.guSemua().filter((x) => x.kegiatan === p.kegiatan && x.id !== p.id).sort((a, b) => waktu(a).localeCompare(waktu(b))), sp = sipd(p), brk = npdBerikut(p), ganti = n.lalu || {};
    return `<details open data-dana><summary><b>${no ? no + ". " : ""}NPD, Telaah GU & Telaah Panjar</b> — permintaan dana ke Bendahara</summary>
      ${centang}
      ${induk ? `<div class="pita">Berkas ini sudah <b>digabung</b> ke NPD berkas “${e(c.judulBerkas(induk))}”${(induk.npd || {}).no ? " (" + e(induk.npd.no) + ")" : ""}. Cetak NPD & Telaahnya dari berkas itu saja.</div>` : ""}
      <p class="kecil"><b>Telaah Panjar</b> = permohonan uang muka sebelum kegiatan; <b>Telaah GU</b> = permohonan ganti uang. Centang yang dipakai saja.</p>
      <div class="form-spj">${kotak("npd", "no", "Nomor NPD (kosong = nomor ditulis tangan)", n.no, { ph: brk ? "berikutnya: " + brk : "050 / 01 / B.2 / " + SING + " / " + T })}${kotak("npd", "tgl", "Tanggal NPD & Telaah (kosong = ditulis tangan)", n.tgl, { tgl: 1 })}${kotak("npd", "dpaNo", "Nomor DPA / DPPA (otomatis dari file DPA, bisa diubah)", noDpa(p), { ph: "DPA/A.1/…/001/" + T })}</div>
      ${lain.length ? `<details${(n.gabung || []).length ? " open" : ""}><summary class="kecil">＋ Gabungkan berkas lain ke NPD & Telaah ini (${(n.gabung || []).length} digabung)</summary><div class="pilih-dok">${lain.map((x) => { const di = c.guSemua().find((y) => y.id !== p.id && y.id !== x.id && ((y.npd || {}).gabung || []).includes(x.id)), pakai = (n.gabung || []).includes(x.id);
        return `<label><input type="checkbox" data-npd-gabung="${e(x.id)}"${pakai ? " checked" : ""}${di && !pakai ? " disabled" : c.mati}> ${e(tglPanjang(x.tanggal))} · ${e(c.judulBerkas(x))} · Rp ${rp(hitung(x).b)}${di ? " <i>(sudah di NPD lain)</i>" : ""}</label>`; }).join("")}</div></details>` : ""}
      <div class="tabel-bungkus"><table class="tabel-dana"><thead><tr><th>Kode rekening</th><th>Uraian</th><th class="angka">Pagu (Rp)</th><th class="angka">Pencairan sebelumnya (Rp)</th><th class="angka">Diminta sekarang (Rp)</th><th class="angka">Sisa (Rp)</th></tr></thead><tbody>
        ${d.rek.map((r) => `<tr><td>${e(r.kode)}</td><td>${e(r.nama)}</td><td class="angka">${angka(r.pagu)}</td><td class="angka"><input data-npd-lalu="${e(r.kode)}" inputmode="numeric" value="${r.lalu ? rp(r.lalu) : ""}" placeholder="0" style="width:120px;text-align:right"${c.mati}>${ganti[r.kode] != null ? `<div class="kecil">hitungan aplikasi: ${angka(r.oto)}</div>` : ""}</td><td class="angka">${angka(r.ini)}</td><td class="angka"${r.sisa < 0 ? ' style="color:var(--bahaya);font-weight:700"' : ""}>${angka(r.sisa)}</td></tr>`).join("") || '<tr><td colspan="6" class="kosong">DPA sub-kegiatan ini belum diunggah.</td></tr>'}</tbody>
        <tfoot><tr class="total"><td colspan="2">Jumlah</td><td class="angka">${angka(d.tot.pagu)}</td><td class="angka">${angka(d.tot.lalu)}</td><td class="angka">${angka(d.tot.ini)}</td><td class="angka">${angka(d.tot.sisa)}</td></tr></tfoot></table></div>
      <p class="kecil"><b>Pencairan sebelumnya</b> dihitung otomatis dari berkas di aplikasi (SPJ GU & perjalanan dinas yang Diajukan / Sudah dibayar, SPJ LS yang Sudah cair) sampai tanggal berkas ini. Bila ada belanja yang tidak dicatat di aplikasi, ketik angkanya.</p>
      ${c.mati ? "" : `<div class="baris-alat" style="margin:4px 0">${sp ? `<button type="button" class="tombol kecil-btn" data-npd-sipd>⤓ Pakai angka SPJ Fungsional SIPD s.d. ${e(App.BULAN[sp.bulan - 1])}</button>` : ""}${Object.keys(ganti).length ? '<button type="button" class="tombol kecil-btn" data-npd-oto>↻ Kembali ke hitungan aplikasi</button>' : ""}</div>`}</details>`;
  }
  function formPesanan(p, no) {
    const s = p.pes || {};
    return `<details><summary><b>${no}. Nota Pesanan & BA Serah Terima</b> — nomor & tanggal (boleh kosong, ditulis tangan)</summary><div class="form-spj">
      ${kotak("pes", "no", "Nomor Nota Pesanan", s.no, { ph: `900/…/${SING}/${kodeBid(p)}/…/${T}` })}${kotak("pes", "tgl", "Tanggal Nota Pesanan", s.tgl, { tgl: 1 })}${kotak("pes", "tglJawab", "Tanggal Nota Jawaban toko", s.tglJawab, { tgl: 1 })}
      ${kotak("pes", "tglBast", "Tanggal serah terima barang", s.tglBast, { tgl: 1 })}${kotak("pes", "noBast1", "Nomor BA: toko → Pengurus Barang", s.noBast1)}${kotak("pes", "noBast2", "Nomor BA: Pengurus Barang → PPTK", s.noBast2)}</div></details>`;
  }
  // perubahan isian; hasil: "gambar" (gambar ulang), "segar" (pratinjau saja), "" (bukan isian bagian ini)
  function ubah(t, p) {
    const d = t.dataset, v = String(t.value || "").trim();
    if (d.pes) { (p.pes = p.pes || {})[d.pes] = v; return "segar"; }
    if (d.npd === "dpaNo") { (p.npd = p.npd || {}).dpaNo = v === dpaOto(p) ? "" : v; if (!v) t.value = dpaOto(p); return "segar"; }   // sama / dikosongkan = tetap otomatis
    if (d.npd) { (p.npd = p.npd || {})[d.npd] = v; return "segar"; }
    if (d.npdGabung) { const n = (p.npd = p.npd || {}), a = new Set(n.gabung || []); if (t.checked) a.add(d.npdGabung); else a.delete(d.npdGabung); n.gabung = [...a]; return "gambar"; }
    if (d.npdLalu) { const n = (p.npd = p.npd || {}), r = dana(p).rek.find((x) => x.kode === d.npdLalu), a = Math.round(c.angkaDari(v)); n.lalu = Object.assign({}, n.lalu); if (r && a === Math.round(r.oto)) delete n.lalu[d.npdLalu]; else n.lalu[d.npdLalu] = a; return "gambar"; }
    return "";
  }
  function klik(d, p) {
    if ("npdOto" in d) { delete (p.npd || {}).lalu; return true; }
    if ("npdSipd" in d) { const s = sipd(p); if (!s) return false; const l = {}; dana(p).rek.forEach((r) => (l[r.kode] = Number((s.rek[r.kode] || {}).sd) || 0)); (p.npd = p.npd || {}).lalu = l; return true; }
    return false;
  }
  function periksa(p) {
    const a = [], d = dana(p); if (indukGabung(p)) return a;
    if (!noDpa(p)) a.push('Nomor DPA belum ada (dipakai di NPD). Upload Rekap Belanja DPA di <a href="#/impor">Pusat Upload</a>, atau ketik sendiri.');
    d.rek.filter((r) => r.sisa < 0 && r.ini).forEach((r) => a.push(`NPD: pencairan rekening <b>${e(r.nama || r.kode)}</b> melebihi pagu sebesar <b>Rp ${rp(-r.sisa)}</b>.`));
    return a;
  }
  // kalimat rujukan di kwitansi, bila nomor nota pesanannya sudah diisi
  const rujukan = (p) => { const s = p.pes || {}; return s.no ? `, sesuai dengan Nota Pesanan Nomor : ${e(s.no)}${s.tgl ? " tanggal " + e(tglPanjang(s.tgl)) : ""}` : ""; };
  return { dok, form, formPesanan, ubah, klik, periksa, npdBerikut, rujukan, dana };
};
