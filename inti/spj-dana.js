/* BERKAS DANA & PESANAN untuk menu SPJ GU dan Perjalanan Dinas (format mengikuti DATA\form SPJ):
     npd     : Nota Pencairan Dana        telaah : Telaah GU (mendatar)        panjar : Telaah Panjar (uang muka)
     pesanan : Nota Pesanan               jawab  : Nota Jawaban Pesanan        bast1 / bast2 : BA Serah Terima toko → Pengurus Barang → PPTK
   App.spjDana(c): c = alat bantu dari modul spj-gu.js.
   PENGAJUAN DANA (koleksi "spjgu", tipe "pengajuan"): satu permintaan uang untuk satu atau beberapa berkas di sub-kegiatan yang sama.
     { mode: "panjar" → Telaah Panjar + NPD | "gu" → Telaah GU, rek: [kode, nama] rekening belanjanya, isi: [id berkas], tanggal, npd { no, tgl, dpaNo, lalu{kode} }, noPanjar, noGu, nilai,
       semuaRek: true → tabel di surat memuat semua rekening DPA (bawaan: hanya rekening ini),
       beku: { id berkas: salinan rincian saat diajukan } → khusus panjar: nilainya tetap walaupun SPJ-nya diubah; Telaah GU selalu memakai isi SPJ terbaru }
   Bentuk lama (sebelum ada Pengajuan Dana) tersimpan di berkas: p.npd { no, tgl, dpaNo, gabung[], lalu{kode} }; tetap terbaca. Nota pesanan: p.pes { no, tgl, tglJawab, noBast1, noBast2, tglBast }.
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
  const noNpd = (p) => String((p.npd || {}).no || "").trim() || `900/${KOSONG}/${kodeBid(p)}/${SING}/${bln((p.npd || {}).tgl)}/${T}`;
  // ---------- pengajuan dana ----------
  const isAju = (p) => p.tipe === "pengajuan";
  const ajuUrut = (q) => [q.tanggal || "", q._dibuatWaktu || "9", q.id || "~"].join("|");
  const ajuDari = (p, mode, kecuali) => c.ajuSemua().find((q) => q.id !== kecuali && q.mode === mode && (q.isi || []).includes(p.id)) || null;
  const lamaAda = (p) => { const n = p.npd || {}; return !!(n.no || n.tgl || (n.gabung || []).length || Object.keys(n.lalu || {}).length); };
  /* nomor otomatis: nomor urut terbesar di bidang yang sama + 1, bentuknya mengikuti nomor itu; belum ada → mulai 01.
     Tiap jenis surat punya urutan sendiri: npd, panjar (kode TP), gu (kode TGU).
     900/<no urut>/[TP|TGU/][PD|MT/]<bidang>/<singkatan dinas>/<bulan Romawi>/<tahun>; PD = perjalanan dinas, MT = meterai; bulan mengikuti tanggal suratnya, no urut tetap berlanjut sepanjang tahun.
     Nomor bentuk lama (050/…, tanpa bulan) yang sudah ada tidak diubah; nomor berikutnya memakai bentuk baru. */
  const NOMOR = { npd: ["", (q) => (q.npd || {}).no], panjar: ["TP/", (q) => q.noPanjar], gu: ["TGU/", (q) => q.noGu] };
  const urutNo = (s) => { const v = parseInt(String(s || "").split("/")[1], 10); return isFinite(v) ? v : -1; };
  const gantiBulan = (no, tgl) => { const b = String(no || "").split("/"), i = b.length - 2, s = i > 2 ? b[i].trim() : "-"; if (s && !ROM.includes(s)) return no; b[i] = tgl ? (s ? b[i].replace(s, bln(tgl)) : bln(tgl)) : KOSONG; return b.join("/"); };
  const tanpaBulan = (no) => { const b = String(no || "").split("/").map((s) => s.trim()), i = b.length - 2; if (i > 2 && (!b[i] || ROM.includes(b[i]))) b.splice(i, 1); return b.join("/"); };
  // kode di nomor surat menurut rekening pengajuannya: perjalanan dinas = PD, meterai = MT, lainnya tanpa kode
  const kodeJenis = (q) => { const [kd, nm] = rekAju(q); return /^5\.1\.02\.04/.test(kd) || /perjalanan dinas/i.test(nm) ? "PD" : kd === "5.1.02.01.001.00027" || /m[ae]terai|benda pos/i.test(nm) ? "MT" : ""; };
  /* nilai panjar dikunci saat berkasnya dicentang: salinan rincian disimpan di pengajuan. Berkas yang masih 0 belum dikunci (menyusul saat dicetak / diunduh). */
  const BEKU = ["jenis", "rekKode", "rekNama", "uraian", "acara", "peserta", "items", "orang", "pajak"];
  function bekukan(q, x) {
    if (q.mode !== "panjar" || !x || !hitung(x).b) return false;
    const s = {}, t = x.spt || {}; BEKU.forEach((f) => { if (x[f] != null) s[f] = x[f]; }); s.spt = { tujuan: t.tujuan, tglBerangkat: t.tglBerangkat, tglKembali: t.tglKembali };
    q.beku = Object.assign({}, q.beku, { [x.id]: JSON.parse(JSON.stringify(s)) }); return true;
  }
  const versiPanjar = (q, x) => { const s = (q.beku || {})[x.id]; return s ? Object.assign({}, x, s, { spt: Object.assign({}, x.spt, s.spt) }) : x; };
  const berkasAsli = (q) => (q.isi || []).map((id) => c.guSemua().find((x) => x.id === id && x.kegiatan === q.kegiatan)).filter(Boolean);
  // kunci berkas panjar yang belum terkunci; hasil true = ada yang berubah (perlu disimpan)
  const kunci = (q) => q.mode === "panjar" && berkasAsli(q).filter((x) => !(q.beku || {})[x.id]).map((x) => bekukan(q, x)).some(Boolean);
  const tambah = (q, x) => { q.isi = (q.isi || []).concat(x.id); bekukan(q, x); q.nilai = ajuNilai(q); };
  function noBerikut(jn, q) {
    const [kode, ambil] = NOMOR[jn], sebidang = (x) => x.id !== q.id && c.semuaKeg(x.kegiatan) && App.bidangSubKeg(c.semuaKeg(x.kegiatan)) === bidang(q);
    const ada = c.ajuSemua().filter(sebidang).map(ambil).concat(jn === "npd" ? c.guSemua().filter((x) => sebidang(x) && !ajuDari(x, "panjar")).map(ambil) : []);
    const atas = ada.reduce((a, s) => (urutNo(s) > urutNo(a) ? s : a), "");
    const tgl = (q.npd || {}).tgl, sisip = [kode.replace("/", ""), kodeJenis(q)].filter(Boolean), baru = (urut) => ["900", urut, ...sisip, kodeBid(q), SING, bln(tgl), T].join("/");
    if (urutNo(atas) < 0) return baru("01");
    const b = String(atas).split("/"), lama = b[1].trim(), urut = String(urutNo(atas) + 1).padStart(lama.length, "0"), i = b.findIndex((s, n) => n > 1 && s.trim() === kodeBid(q));
    if (b[0].trim() === "050" || i < 0) return baru(urut);
    b[1] = b[1].replace(lama, urut); b.splice(2, i - 2, ...sisip);
    return App.identitas.sesuaikan(gantiBulan(b.join("/"), tgl));
  }
  // pengajuan baru; berkas yang sudah punya nomor / gabungan NPD bentuk lama → datanya ikut dibawa
  function ajuBaru(mode, kegiatan, ids, rek) {
    const q = { tipe: "pengajuan", tahun: T, kegiatan, mode, isi: [], tanggal: hariIni, npd: { tgl: hariIni } }, bebas = (id) => { const x = c.guSemua().find((y) => y.id === id && y.kegiatan === kegiatan); return x && !ajuDari(x, mode); };
    const p = ids.length === 1 && c.guSemua().find((x) => x.id === ids[0]), n = (p && p.npd) || {};
    q.isi = [...new Set(ids.concat(n.gabung || []))].filter(bebas); if (rek) q.rek = rek; { const r = rekAju(q); if (r[0]) q.rek = r; } kunci(q);
    if (n.tgl) { q.tanggal = n.tgl; q.npd.tgl = n.tgl; } if (n.dpaNo) q.npd.dpaNo = n.dpaNo; if (n.lalu && Object.keys(n.lalu).length) q.npd.lalu = Object.assign({}, n.lalu);
    if (mode === "panjar") { q.npd.no = n.no && !c.ajuSemua().some((y) => (y.npd || {}).no === n.no) ? n.no : noBerikut("npd", q); q.noPanjar = noBerikut("panjar", q); } else q.noGu = noBerikut("gu", q);
    q.nilai = ajuNilai(q); return q;
  }
  const ajuNilai = (q) => grupOf(q).reduce((s, g) => s + hitung(g).b, 0);
  const noAju = (q) => (q.mode === "gu" ? q.noGu : (q.npd || {}).no) || "";
  const tandaAju = (p) => ["panjar", "gu"].map((m) => [m, ajuDari(p, m)]).filter(([, q]) => q).map(([m, q]) => (m === "gu" ? "GU " : "NPD ") + (urutNo(noAju(q)) >= 0 ? String(noAju(q)).split("/")[1].trim() : "(tanpa nomor)") + (m === "gu" && (q.sp2d || {}).no ? " · SP2D ✓" : "")).join(" · ");
  const bln = (tgl) => (tgl ? ROM[Number(tgl.slice(5, 7)) - 1] : KOSONG);
  /* Belanja Meterai: 000.3/<no urut>/<singkatan dinas>/<bidang>/<bulan angka>/<tahun>. Nota pesanan & kedua BA serah terima satu pembelian memakai no urut yang sama
     (p.pes.urut, per bidang, otomatis +1); bulan mengikuti tanggal suratnya, atau tanggal berkas bila tanggal surat masih kosong.
     Belanja toko lainnya: 900/<no urut>/<singkatan dinas>/<bidang>/<bulan Romawi>/<tahun>, cara kerjanya sama, urutannya sendiri. */
  const MT = "000.3", adaPes = (x) => x.jenis === "materai" || x.jenis === "toko", noUrutPes = (no) => String(no || "").match(/^\s*(?:000\.3|900)\s*\/\s*(\d+)\s*\//);
  const urutMt = (x) => { const s = x.pes || {}, m = noUrutPes(s.no); return parseInt(s.urut || (m && m[1]) || "0", 10) || 0; };
  const mtBerikut = (p) => String(1 + c.guSemua().filter((x) => x.jenis === p.jenis && x.id !== p.id && c.semuaKeg(x.kegiatan) && App.bidangSubKeg(c.semuaKeg(x.kegiatan)) === bidang(p)).reduce((a, x) => Math.max(a, urutMt(x)), 0)).padStart(2, "0");
  const mtOto = (p, tgl) => { const d = tgl || (p.pes || {}).tgl || p.tanggal || ""; if (p.jenis !== "materai") return `900/${(p.pes || {}).urut}/${SING}/${kodeBid(p)}/${bln(d)}/${T}`; return `${MT}/${(p.pes || {}).urut || KOSONG}/${SING}/${kodeBid(p).replace(/\./g, "").trim() || ". . ."}/${d ? d.slice(5, 7) : ". . ."}/${T}`; };
  const noPes = (p, f, tgl) => String((p.pes || {})[f] || "").trim() || (p.jenis === "materai" || (p.jenis === "toko" && (p.pes || {}).urut) ? mtOto(p, tgl) : "") || `900/${KOSONG}/${SING}/${kodeBid(p)}/${bln(tgl)}/${T}`;
  // nomor DPA sama untuk semua sub-kegiatan: bawaan = yang terakhir diisi (di sini atau di menu SPJ LS)
  const dpaTerakhir = () => { const a = c.guSemua().filter((x) => (x.npd || {}).dpaNo).map((x) => [x._waktu || "", x.npd.dpaNo]).concat(c.lsSemua().filter((x) => x.dpaNo).map((x) => [x._waktu || "", x.dpaNo])).sort((x, y) => x[0].localeCompare(y[0])); return a.length ? a[a.length - 1][1] : ""; };
  const dpaOto = (p) => App.dpaPada(p.kegiatan, (p.npd || {}).tgl || (p.spt || {}).tgl || p.tanggal || App.isoLokal()).no || dpaTerakhir();   // dari file DPA yang berlaku pada tanggal berkas
  const noDpa = (p) => (p.npd || {}).dpaNo || dpaOto(p);

  // ---------- hitungan per rekening ----------
  const grupOf = (p) => isAju(p) ? berkasAsli(p).map((x) => versiPanjar(p, x))
    : [p].concat(((p.npd || {}).gabung || []).map((id) => c.guSemua().find((x) => x.id === id && x.kegiatan === p.kegiatan && x.id !== p.id)).filter(Boolean));
  const indukGabung = (p) => c.guSemua().find((x) => x.id !== p.id && x.kegiatan === p.kegiatan && ((x.npd || {}).gabung || []).includes(p.id)) || null;
  const waktu = (x) => String(x.tanggal || "") + "|" + String(x._dibuatWaktu || "9") + "|" + String(x.id || "");
  function sipd(p) {   // SPJ Fungsional SIPD terakhir sebelum bulan berkas ini
    const k = c.cariKeg(p.kegiatan), m = Number(String(p.tanggal || hariIni).slice(5, 7));
    const f = c.realisasi().filter((r) => r.jenis === "fungsional" && Number(r.tahun || T) == T && Number(r.bulan) < m && r.subs && r.subs[k.kode]).sort((a, b) => b.bulan - a.bulan)[0];
    return f ? { bulan: Number(f.bulan), rek: f.subs[k.kode].rek || {} } : null;
  }
  /* pencairan sebelumnya untuk sebuah pengajuan: berkas di pengajuan yang lebih dulu (panjar & GU untuk berkas yang sama hanya dihitung sekali),
     ditambah berkas yang belum pernah diajukan tetapi sudah Diajukan / Sudah dibayar sampai tanggal pengajuan ini */
  const sebelumAju = (x, q) => { const a = c.ajuSemua().filter((y) => (y.isi || []).includes(x.id)), tgl = q.tanggal || hariIni; return a.some((y) => y.id !== q.id && ajuUrut(y) < ajuUrut(q)) || (a.length ? x.status === "Sudah dibayar" && x.tanggal < tgl : ["Diajukan", "Sudah dibayar"].includes(x.status) && x.tanggal <= tgl); };
  // nilai berkas lain sebagai "pencairan sebelumnya": yang baru dipanjar memakai nilai panjarnya, yang sudah di-GU / dibayar memakai nilai SPJ-nya
  const nilaiLalu = (x, p) => { if (!isAju(p)) return hitung(x).b; const a = c.ajuSemua().filter((y) => y.id !== p.id && (y.isi || []).includes(x.id) && ajuUrut(y) < ajuUrut(p)), pj = a.find((y) => y.mode === "panjar");
    return hitung(pj && !a.some((y) => y.mode === "gu") && !(x.status === "Sudah dibayar" && x.tanggal <= (p.tanggal || hariIni)) ? versiPanjar(pj, x) : x).b; };
  function dana(p) {
    const k = c.cariKeg(p.kegiatan), tgl = p.tanggal || hariIni, RB = App.rincianBerlaku(k.rincianDpa, tgl), peta = new Map(), grup = grupOf(p), ids = new Set(grup.map((x) => x.id));
    const ambil = (kode, nama) => { kode = kode || "(tanpa kode rekening)"; if (!peta.has(kode)) peta.set(kode, { kode, nama: nama || "", pagu: 0, oto: 0, ini: 0, ppn: 0, pph21: 0, pph22: 0, pph23: 0, phr: 0 }); return peta.get(kode); };
    ((RB && RB.data.rekening) || []).filter((r) => r.kode).forEach((r) => (ambil(r.kode, r.nama).pagu += Number(r.jumlah) || 0));
    grup.forEach((g) => { const h = hitung(g), r = ambil(g.rekKode, g.rekNama); r.ini += h.b; h.pj.forEach((t) => { const j = jenisPajak(t.nama || ""); if (j) r[j] += t.jml; }); });
    c.guSemua().filter((x) => x.kegiatan === p.kegiatan && !ids.has(x.id) && (isAju(p) ? sebelumAju(x, p) : ["Diajukan", "Sudah dibayar"].includes(x.status) && waktu(x) < waktu(p))).forEach((x) => (ambil(x.rekKode, x.rekNama).oto += nilaiLalu(x, p)));
    c.lsSemua().filter((x) => x.kegiatan === p.kegiatan && x.status === "Sudah cair" && x.tglCair && x.tglCair <= tgl).forEach((x) => {
      const b = x.bruto != null ? Number(x.bruto) || 0 : (x.items || []).reduce((s, y) => s + jmlBaris(y.vol, y.harga), 0), rr = App.rekLs(x);
      if (rr.length < 2) { ambil(rr[0].kode, rr[0].nama).oto += b; return; }
      const tot = rr.reduce((s, r) => s + Number(r.jumlah), 0) || 1; let sisa = b;
      rr.forEach((r, i) => { const v = i === rr.length - 1 ? sisa : Math.round(b * Number(r.jumlah) / tot); sisa -= v; ambil(r.kode, r.nama).oto += v; });
    });
    c.kas().filter((x) => x.kegiatan === p.kegiatan && x.tipe !== "pengantar" && x.tanggal && x.tanggal <= tgl).forEach((x) => (ambil(x.rekKode, x.rekNama).oto += Number(x.jumlah) || 0));
    const ganti = (p.npd || {}).lalu || {}, rek = [...peta.values()].filter((r) => !isAju(p) || p.semuaRek || r.ini || r.kode === rekAju(p)[0]).sort((a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true }));
    const tot = { pagu: 0, lalu: 0, ini: 0, sisa: 0, pajak: 0, ppn: 0, pph21: 0, pph22: 0, pph23: 0, phr: 0 };
    rek.forEach((r) => { r.lalu = ganti[r.kode] != null ? Number(ganti[r.kode]) || 0 : r.oto; r.sisa = r.pagu - r.lalu - r.ini; r.pajak = PAJAK.reduce((s, [j]) => s + r[j], 0); Object.keys(tot).forEach((f) => (tot[f] += r[f])); });
    return { k, rek, tot, grup, net: tot.ini - tot.pajak, adaDpa: !!RB };
  }

  // ---------- berkas ----------
  const tglDana = (p) => ((p.npd || {}).tgl ? tglPanjang(p.npd.tgl) : TAHUN);
  const kepalaOpd = `Kepala ${SING}`;
  const info = (a, b) => `<tr><td class="lbl-r">${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`;
  const orang = (o, atas) => colPj(o, atas);
  // data SPT perjalanan dinas yang diajukan, dicetak di Telaah Panjar & Telaah GU (belanja lain: tidak ada)
  const tabelSpt = (p) => { const g = grupOf(p).filter((x) => /^perjadin/.test(x.jenis || "")); if (!g.length) return "";
    return `<p style="margin-bottom:2px">Data Surat Perintah Tugas (SPT) :</p><table class="tabel-surat tabel-spt"><thead><tr><th style="width:5%">No</th><th>No. SPT</th><th style="width:17%">Tanggal SPT</th><th style="width:22%">Tanggal Berangkat (PP)</th><th style="width:18%">Ke Tujuan</th><th style="width:13%">Jumlah (Rp)</th></tr></thead><tbody>${g.map((x, i) => { const s = x.spt || {};
      return `<tr><td class="tengah">${i + 1}</td><td>${e(c.noSpt(x))}</td><td>${s.tgl ? e(tglPanjang(s.tgl)) : ""}</td><td>${s.tglBerangkat ? c.rentangTgl(s) : ""}</td><td>${e(String(s.tujuan || "").split("\n").map((y) => y.trim()).filter(Boolean).join(", "))}</td><td class="angka">${angka(hitung(x).b)}</td></tr>`; }).join("")}</tbody></table>`; };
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
        ${judul("TELAAH GU", p.noGu ? e(p.noGu) : null)}
        <table class="tanpa-garis" style="margin:6px 0">${info("Kepada Yth.", `${e(kepalaOpd)} Kabupaten ${e(KAB)}`)}${info("Dari", `PPTK ${e(d.k.nama || "")}`)}${info("Tanggal", e(tglDana(p)))}${info("Perihal", "Permohonan Pengajuan GU")}</table>
        <p>Dalam rangka pelaksanaan Sub Kegiatan ${e(((d.k.kode || "") + " " + (d.k.nama || "")).trim())} di ${e(bidang(p) || TITIK)}, dengan ini kami sampaikan permohonan pengajuan GU sebagai berikut :</p>
        <table class="tabel-surat"><thead><tr><th rowspan="2" style="width:3.5%">No Urut</th><th rowspan="2" style="width:11%">Kode Rekening</th><th rowspan="2">Uraian</th><th rowspan="2" style="width:7.5%">Pagu Anggaran</th><th rowspan="2" style="width:8%">GU/UP/TU/LS Sampai Yang Lalu</th><th rowspan="2" style="width:7.5%">Saldo Sampai Saat Ini</th><th rowspan="2" style="width:8%">Pengajuan GU/UP/TU/LS</th><th colspan="5">Pajak</th><th rowspan="2" style="width:7.5%">Jumlah Bersih</th></tr>
          <tr>${PAJAK.map(([, n]) => `<th style="width:5%">${n}</th>`).join("")}</tr></thead><tbody>
          ${d.rek.map((r, i) => `<tr><td class="tengah">${i + 1}</td><td>${e(r.kode)}</td><td>${e(r.nama)}</td>${[r.pagu, r.lalu, r.sisa, r.ini].concat(PAJAK.map(([j]) => r[j]), r.ini - r.pajak).map((n) => `<td class="angka">${angka(n)}</td>`).join("")}</tr>`).join("")}
          <tr><td colspan="3" class="tengah"><b>Jumlah</b></td>${[d.tot.pagu, d.tot.lalu, d.tot.sisa, d.tot.ini].concat(PAJAK.map(([j]) => d.tot[j]), d.net).map((n) => `<td class="angka"><b>${angka(n)}</b></td>`).join("")}</tr></tbody></table>
        <p>Terbilang : <b><i>${e(rupiahHuruf(d.tot.ini))}</i></b></p>${tabelSpt(p)}
        <p>Demikian disampaikan, atas perhatian dan persetujuannya diucapkan terima kasih.</p>
        ${ttd([orang(x.pa, `Mengetahui,<br>${e(kepalaOpd)},`), null, orang(x.pptk, "<br>PPTK,")])}</section>`; },
    /* satu berkas → rincian langsung; beberapa berkas → bagian A, B, … dengan jumlah masing-masing. Ada perjalanan dinas → tabel 7 kolom */
    panjar: (p, x) => { const k = c.cariKeg(p.kegiatan), pjd = (g) => /^perjadin/.test(g.jenis || "");
      const isiBarang = (g) => (g.jenis === "honor" ? (g.orang || []).filter((o) => o.nama).map((o) => ({ n: `${o.nama}${o.peran ? " (" + o.peran + ")" : ""}`, v: o.vol, s: o.satuan, h: o.tarif })) : (g.items || []).filter((y) => y.nama).map((y) => ({ n: y.nama, v: y.vol, s: y.satuan, h: y.harga })));
      const orangPd = (g) => (g.peserta || []).filter((o) => o.nama), G = grupOf(p).filter((g) => (pjd(g) ? orangPd(g) : isiBarang(g)).length);
      if (!G.length) return "";
      const PJ = G.some(pjd), banyak = G.length > 1, W = PJ ? 7 : 6, s = G[0].spt || {}; let tot = 0;
      const isi = G.map((g, gi) => { let sub = 0;
        const baris = !pjd(g) ? isiBarang(g).map((b, i) => { const j = jmlBaris(b.v, b.h); sub += j;
            return PJ ? `<tr><td class="tengah">${i + 1}.</td><td>${e(b.n)}</td><td class="tengah">${e(c.angkaV(b.v))} ${e(b.s || "")}</td><td></td><td class="angka">${angka(b.h)}</td><td></td><td class="angka">${angka(j)}</td></tr>`
              : `<tr><td class="tengah">${i + 1}.</td><td>${e(b.n)}</td><td class="tengah">${e(c.angkaV(b.v))}</td><td class="tengah">${e(b.s || "")}</td><td class="angka">${angka(b.h)}</td><td class="angka">${angka(j)}</td></tr>`; }).join("")
          : (banyak ? "" : `<tr><td></td><td colspan="6"><b>Tanggal ${c.rentangTgl(g.spt || {})}</b></td></tr>`) + orangPd(g).map((o, i) => `<tr><td class="tengah">${i + 1}.</td><td colspan="6"><b>${e(o.nama)}</b></td></tr>` + (o.biaya || []).filter((b) => b.uraian || Number(b.tarif)).map((b) => { const j = jmlBaris(b.vol, b.tarif); sub += j;
            return `<tr><td></td><td>- ${e(b.uraian || "")}</td><td class="tengah">${e(c.angkaV(b.vol))} ${e(b.satuan || "")}</td><td class="tengah">1</td><td class="angka">${angka(b.penuh || b.tarif)}</td><td class="tengah">${b.penuh ? "30%" : ""}</td><td class="angka">${angka(j)}</td></tr>`; }).join("")).join("");
        tot += sub; if (!banyak) return baris; const H = String.fromCharCode(65 + (gi % 26));
        return `<tr><td class="tengah"><b>${H}.</b></td><td colspan="${W - 1}"><b>${e(c.judulBerkas(g))}${pjd(g) ? ", tanggal " + c.rentangTgl(g.spt || {}) : ""}</b></td></tr>${baris}<tr><td colspan="${W - 1}" style="text-align:right"><b>Jumlah ${H}</b></td><td class="angka"><b>${angka(sub)}</b></td></tr>`; }).join("");
      const untuk = banyak ? `${G.length} (${c.tb(G.length).trim()}) ${G.every(pjd) ? "perjalanan dinas" : "keperluan"}` : PJ ? `perjalanan dinas ke ${e(s.tujuan || TITIK)} tanggal ${c.rentangTgl(s)}` : e(G[0].uraian || G[0].acara || G[0].rekNama || TITIK);
      const kepala = PJ ? `<tr><th rowspan="2" style="width:5%">No</th><th rowspan="2">Uraian</th><th colspan="4">Rincian Perhitungan</th><th rowspan="2" style="width:17%">Jumlah (Rp)</th></tr><tr><th style="width:12%">Lama / Volume</th><th style="width:8%">Jml Org</th><th style="width:15%">Satuan Harga (Rp)</th><th style="width:7%">30%</th></tr>`
        : `<tr><th style="width:5%">No</th><th>Uraian</th><th style="width:10%">Volume</th><th style="width:12%">Satuan</th><th style="width:17%">Satuan Harga (Rp)</th><th style="width:17%">Jumlah (Rp)</th></tr>`;
      return `<section class="lembar-cetak surat">${kopS()}
        <table class="tanpa-garis" style="margin:8px 0">${info("Kepada Yth.", `${e(kepalaOpd)} Kabupaten ${e(KAB)}`)}${info("Dari", `PPTK Sub Kegiatan ${e(k.nama || "")}`)}${info("Tanggal", e(tglDana(p)))}${info("Perihal", "Permohonan Uang Panjar")}</table>
        ${judul("TELAAH PANJAR", p.noPanjar ? e(p.noPanjar) : null)}
        <p>Dengan ini kami mengajukan Uang Panjar yang dibebankan pada Sub Kegiatan ${e(((k.kode || "") + " " + (k.nama || "")).trim())} di ${e(bidang(p) || TITIK)}, untuk ${untuk}, dengan rincian sebagai berikut :</p>
        <table class="tabel-surat"><thead>${kepala}</thead><tbody>${isi}
          <tr><td colspan="${PJ ? 6 : 5}" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${angka(tot)}</b></td></tr></tbody></table>
        <p>Terbilang : <i>${e(rupiahHuruf(tot))}</i></p>${tabelSpt(p)}<p>Demikian disampaikan, atas persetujuannya kami ucapkan terima kasih.</p>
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
  const MODE = { panjar: ["Panjar", "uang diminta sebelum kegiatan → Telaah Panjar + NPD"], gu: ["GU", "uang sudah dipakai, minta diganti → Telaah GU"] };
  // satu pengajuan = satu rekening belanja: rekening berkas pertama yang dicentang, atau rekening yang dipilih bila belum ada centangan (pengajuan lama yang terlanjur campur tetap terbaca, hanya diingatkan)
  const rekAju = (q) => { const g = grupOf(q).find((x) => x.rekKode); return g ? [g.rekKode, g.rekNama || ""] : q.rek || ["", ""]; };
  const rekCocok = (q, x) => !!x.rekKode && (!rekAju(q)[0] || rekAju(q)[0] === x.rekKode);
  // di dalam berkas: sudah / belum diajukan
  function form(p, no, centang) {
    const induk = indukGabung(p), lama = lamaAda(p) && !ajuDari(p, "panjar") && !ajuDari(p, "gu");
    const baris = ["panjar", "gu"].map((m) => { const q = ajuDari(p, m), lain = c.ajuSemua().filter((y) => y.mode === m && y.kegiatan === p.kegiatan && rekCocok(y, p)).sort((a, b) => ajuUrut(a).localeCompare(ajuUrut(b)));
      return `<tr><td><b>${MODE[m][0]}</b><div class="kecil">${MODE[m][1]}</div></td><td>${q ? `✅ ${m === "gu" ? "Telaah GU" : "NPD"} ${e(noAju(q) || "(nomor ditulis tangan)")}<div class="kecil">${q.npd && q.npd.tgl ? e(tglPanjang(q.npd.tgl)) + " · " : ""}${(q.isi || []).length > 1 ? `gabungan ${q.isi.length} berkas` : "berkas ini saja"} · Rp ${rp(ajuNilai(q))}</div>` : "Belum diajukan"}</td>
        <td>${q ? `<button type="button" class="tombol kecil-btn" data-aju-buka="${e(q.id)}">Buka pengajuan</button>` : c.mati ? "" : `<button type="button" class="tombol kecil-btn utama" data-aju-baru="${m}:${e(p.id)}">Ajukan berkas ini saja</button>${lain.length ? ` <select data-aju-masuk="${m}" title="Gabungkan ke pengajuan yang sudah ada"><option value="">＋ gabungkan ke…</option>${lain.map((y) => `<option value="${e(y.id)}">${e(noAju(y) || "tanpa nomor")} (${(y.isi || []).length} berkas)</option>`).join("")}</select>` : ""}`}</td></tr>`; }).join("");
    return `<details open data-dana><summary><b>${no ? no + ". " : ""}NPD, Telaah GU & Telaah Panjar</b> — permintaan dana ke Bendahara</summary>
      <div class="tabel-bungkus"><table><thead><tr><th>Jenis</th><th>Pengajuan</th><th></th></tr></thead><tbody>${baris}</tbody></table></div>
      ${induk ? `<div class="pita">Berkas ini digabung ke NPD berkas “${e(c.judulBerkas(induk))}”${(induk.npd || {}).no ? " (" + e(induk.npd.no) + ")" : ""} memakai cara lama. Buka berkas itu, lalu klik <b>Ajukan</b>: gabungannya ikut pindah ke menu Telaah Panjar & NPD.</div>`
        : lama ? `<div class="pita">Surat di bawah masih memakai isian lama. Untuk mengubah nomor atau tanggalnya, klik <b>Ajukan berkas ini saja</b> — nomor, tanggal, dan gabungannya ikut terbawa.</div>` : ""}
      <p class="kecil">Mau menggabungkan beberapa berkas sekaligus? Buka menu <a href="#/spj-panjar">Telaah Panjar &amp; NPD</a> atau <a href="#/spj-telaah-gu">Telaah GU</a>, lalu centang berkasnya. Yang bisa digabung hanya berkas dengan rekening belanja yang sama.</p>${centang}</details>`;
  }
  // layar satu pengajuan: berkas yang diajukan (tinggal centang), nomor & tanggal, hitungan per rekening
  function formAju(q) {
    const n = q.npd || {}, GU = q.mode === "gu", ph = (jn) => ({ ph: "berikutnya: " + noBerikut(jn, q) }), isi = (f, label, jn) => `<label>${label} <input data-aju="${f}" value="${e(q[f] || "")}" placeholder="${e(ph(jn).ph)}"${c.mati}></label>`;
    const semua = c.guSemua().filter((x) => x.kegiatan === q.kegiatan), ikut = (x) => (q.isi || []).includes(x.id), rekKd = rekAju(q)[0];
    const daftar = semua.filter((x) => ikut(x) || !rekKd || rekCocok(q, x)).sort((a, b) => (a.rekKode || "~").localeCompare(b.rekKode || "~") || waktu(a).localeCompare(waktu(b)));
    // rekening perjalanan dinas: kolom tanggal diganti data SPT-nya
    const pjd = (x) => /^perjadin/.test(x.jenis || ""), PD = daftar.some(pjd), sel = (x) => { const s = x.spt || {}; if (!PD) return `<td>${e(tglPanjang(x.tanggal))}</td>`; if (!pjd(x)) return "<td>-</td><td>-</td><td>-</td><td>-</td>";
      const kosong = (y) => y || '<span class="kecil">belum diisi</span>'; return `<td>${kosong(e(String(s.no || "").trim()))}</td><td>${kosong(s.tgl ? e(tglPanjang(s.tgl)) : "")}</td><td>${kosong(s.tglBerangkat ? c.rentangTgl(s) : "")}</td><td>${kosong(e(String(s.tujuan || "").split("\n").map((y) => y.trim()).filter(Boolean).join(", ")))}</td>`; };
    return `<div style="margin:12px 0 4px"><b>1. Centang berkas yang diajukan</b></div><div class="tabel-bungkus"><table class="tabel-aju"><thead><tr><th></th>${PD ? "<th>No. SPT</th><th>Tanggal SPT</th><th>Tanggal berangkat (PP)</th><th>Ke tujuan</th>" : "<th>Tanggal</th>"}<th>Berkas</th><th>Status</th><th class="angka">Jumlah (Rp)</th><th>Keterangan</th></tr></thead><tbody>
        ${daftar.map((asli) => { const pakai = (q.isi || []).includes(asli.id), x = pakai ? versiPanjar(q, asli) : asli, kini = hitung(asli).b, di = ajuDari(x, q.mode, q.id), lain = ajuDari(x, GU ? "panjar" : "gu");
          return `<tr${di ? ' style="opacity:.6"' : ""}><td><input type="checkbox" data-aju-isi="${e(x.id)}"${pakai ? " checked" : ""}${!pakai && (di || !x.rekKode) ? " disabled" : c.mati}></td>${sel(x)}<td><a href="#" data-buka-berkas="${e(x.id)}" title="Buka berkasnya">${e(c.judulBerkas(x))}</a>${rekKd && x.rekKode === rekKd ? "" : `<div class="kecil">${e(((x.rekKode || "") + " " + (x.rekNama || "")).trim())}</div>`}</td><td>${e(x.status || "Draf")}</td><td class="angka">${angka(hitung(x).b)}</td>
            <td class="kecil">${di ? `sudah di ${GU ? "Telaah GU" : "NPD"} ${e(noAju(di))}` : lain ? `${GU ? "panjar: NPD" : "GU:"} ${e(noAju(lain))}` : ""}${kini !== hitung(x).b ? `${lain ? "<br>" : ""}SPJ sekarang Rp ${rp(kini)}, nilai panjar tetap` : ""}${!di && !x.rekKode ? `${lain ? "<br>" : ""}rekening belanja belum dipilih` : ""}</td></tr>`; }).join("") || `<tr><td colspan="${PD ? 9 : 6}" class="kosong">Belum ada berkas dengan rekening ini.</td></tr>`}</tbody>
        <tfoot><tr class="total"><td></td><td colspan="${PD ? 6 : 3}">Jumlah diajukan (${grupOf(q).length} berkas)</td><td class="angka">${angka(ajuNilai(q))}</td><td></td></tr></tfoot></table></div>
      <div style="margin:12px 0 4px"><b>2. Periksa nomor dan tanggal</b></div><div class="form-spj">${GU ? isi("noGu", "Nomor Telaah GU (otomatis, bisa diubah)", "gu") : isi("noPanjar", "Nomor Telaah Panjar (otomatis, bisa diubah)", "panjar") + kotak("npd", "no", "Nomor NPD (otomatis, bisa diubah)", n.no, ph("npd"))}
        ${kotak("npd", "tgl", `Tanggal ${GU ? "Telaah GU" : "Telaah Panjar & NPD"} (kosong = ditulis tangan)`, n.tgl, { tgl: 1 })}${GU ? "" : kotak("npd", "dpaNo", "Nomor DPA / DPPA (otomatis dari file DPA, bisa diubah)", noDpa(q), { ph: "DPA/A.1/…/001/" + T })}</div>
      ${GU ? `<p class="kecil">${(q.sp2d || {}).no ? `SP2D: <b>${e(q.sp2d.no)}</b>${q.sp2d.tgl ? ", tanggal " + e(tglPanjang(q.sp2d.tgl)) : ""}.` : "Menunggu SP2D."} Nomor dan tanggal SP2D diisi di <a href="#/spj-laporan">Laporan SPJ Bulanan</a>, tab BKU.</p>` : ""}
      ${GU ? '<p class="kecil">Nilainya selalu mengikuti isi SPJ yang terbaru.</p>' : ubahPanjar(q)}
      <details data-lipat="hitung"><summary><b>Hitungan per rekening</b> (pagu, pencairan sebelumnya, sisa) — klik untuk melihat atau mengubah</summary>${tabelDana(q)}</details>`;
  }
  // nilai panjar yang sudah dikunci bisa diubah di sini tanpa mengubah SPJ-nya
  function ubahPanjar(q) {
    const baris = (id, nama, jalur, b, fV, fH) => `<tr><td>${e(nama)}</td><td><input data-beku="${e([id, ...jalur, "vol"].join("|"))}" inputmode="decimal" value="${e(c.angkaV(b.vol))}" style="width:70px;text-align:right"${c.mati}></td><td>${e(b.satuan || "")}</td><td class="angka"><input data-beku="${e([id, ...jalur, fH].join("|"))}" inputmode="numeric" value="${Number(b[fH]) ? rp(b[fH]) : ""}" style="width:120px;text-align:right"${c.mati}></td><td class="angka">${angka(jmlBaris(b.vol, b[fH]))}</td></tr>`;
    const isi = grupOf(q).filter((g) => (q.beku || {})[g.id]).map((g) => `<tr><td colspan="5"><b>${e(c.judulBerkas(g))}</b></td></tr>` + (/^perjadin/.test(g.jenis || "") ? (g.peserta || []).map((o, i) => (o.biaya || []).map((b, j) => baris(g.id, `${o.nama || "-"}: ${b.uraian || ""}`, ["peserta", i, "biaya", j], b, "vol", "tarif")).join("")).join("")
      : g.jenis === "honor" ? (g.orang || []).map((o, i) => baris(g.id, o.nama || "-", ["orang", i], o, "vol", "tarif")).join("") : (g.items || []).map((b, i) => baris(g.id, b.nama || "-", ["items", i], b, "vol", "harga")).join(""))).join("");
    return `<p class="kecil">🔒 Nilai panjar tetap seperti saat diajukan, walaupun SPJ-nya kemudian diubah. Telaah GU memakai isi SPJ yang terbaru.</p>${isi ? `<details data-lipat="panjar"><summary><b>Ubah nilai panjar</b> — klik bila panjarnya sendiri perlu dibetulkan (SPJ tidak ikut berubah)</summary><div class="tabel-bungkus"><table class="tabel-beku"><thead><tr><th>Uraian</th><th>Volume</th><th>Satuan</th><th class="angka">Harga / tarif (Rp)</th><th class="angka">Jumlah (Rp)</th></tr></thead><tbody>${isi}</tbody></table></div></details>` : ""}`;
  }
  function tabelDana(p) {
    const d = dana(p), sp = sipd(p), ganti = (p.npd || {}).lalu || {};
    return `
      <div class="tabel-bungkus"><table class="tabel-dana"><thead><tr><th>Kode rekening</th><th>Uraian</th><th class="angka">Pagu (Rp)</th><th class="angka">Pencairan sebelumnya (Rp)</th><th class="angka">Diminta sekarang (Rp)</th><th class="angka">Sisa (Rp)</th></tr></thead><tbody>
        ${d.rek.map((r) => `<tr><td>${e(r.kode)}</td><td>${e(r.nama)}</td><td class="angka">${angka(r.pagu)}</td><td class="angka"><input data-npd-lalu="${e(r.kode)}" inputmode="numeric" value="${r.lalu ? rp(r.lalu) : ""}" placeholder="0" style="width:120px;text-align:right"${c.mati}>${ganti[r.kode] != null ? `<div class="kecil">hitungan aplikasi: ${angka(r.oto)}</div>` : ""}</td><td class="angka">${angka(r.ini)}</td><td class="angka"${r.sisa < 0 ? ' style="color:var(--bahaya);font-weight:700"' : ""}>${angka(r.sisa)}</td></tr>`).join("") || '<tr><td colspan="6" class="kosong">DPA sub-kegiatan ini belum diunggah.</td></tr>'}</tbody>
        <tfoot><tr class="total"><td colspan="2">Jumlah</td><td class="angka">${angka(d.tot.pagu)}</td><td class="angka">${angka(d.tot.lalu)}</td><td class="angka">${angka(d.tot.ini)}</td><td class="angka">${angka(d.tot.sisa)}</td></tr></tfoot></table></div>
      <p class="kecil"><b>Pencairan sebelumnya</b> dihitung otomatis dari berkas di aplikasi (SPJ GU & perjalanan dinas yang Diajukan / Sudah dibayar, SPJ LS yang Sudah cair) sampai tanggal pengajuan ini. Berkas yang diajukan panjar lalu GU hanya dihitung sekali. Bila ada belanja yang tidak dicatat di aplikasi, ketik angkanya.</p>
      ${c.mati ? "" : `<div class="baris-alat" style="margin:4px 0">${sp ? `<button type="button" class="tombol kecil-btn" data-npd-sipd>⤓ Pakai angka SPJ Fungsional SIPD s.d. ${e(App.BULAN[sp.bulan - 1])}</button>` : ""}${Object.keys(ganti).length ? '<button type="button" class="tombol kecil-btn" data-npd-oto>↻ Kembali ke hitungan aplikasi</button>' : ""}</div>`}`;
  }
  function formPesanan(p, no) {
    const s = p.pes || {};
    const mt = p.jenis === "materai";
    return `<details open><summary><b>${no}. Nota Pesanan & BA Serah Terima${mt ? " Meterai" : ""}</b> — nomor otomatis, bisa diubah</summary><div class="form-spj">
      ${kotak("pes", "no", "Nomor Nota Pesanan (otomatis)", noPes(p, "no", s.tgl))}${kotak("pes", "tgl", "Tanggal Nota Pesanan", s.tgl, { tgl: 1 })}${kotak("pes", "tglJawab", "Tanggal Nota Jawaban toko", s.tglJawab, { tgl: 1 })}
      ${kotak("pes", "tglBast", "Tanggal serah terima " + (mt ? "meterai" : "barang"), s.tglBast, { tgl: 1 })}${kotak("pes", "noBast1", "Nomor BA: toko → Pengurus Barang (otomatis)", noPes(p, "noBast1", s.tglBast))}${kotak("pes", "noBast2", "Nomor BA: Pengurus Barang → PPTK (otomatis)", noPes(p, "noBast2", s.tglBast))}</div>
      <p class="kecil">No urut berjalan sendiri per bidang. Bulan mengikuti tanggal suratnya; bila tanggalnya kosong, mengikuti tanggal berkas. Bila nomor nota pesanan diganti, misalnya menjadi 05, nomor kedua BA ikut 05 dan pembelian berikutnya 06. Kosongkan nomor untuk kembali otomatis.</p></details>`;
  }
  // perubahan isian; hasil: "gambar" (gambar ulang), "segar" (pratinjau saja), "" (bukan isian bagian ini)
  function ubah(t, p) {
    const d = t.dataset, v = String(t.value || "").trim();
    if (d.pes && adaPes(p)) {
      const s = (p.pes = p.pes || {}); s[d.pes] = v;
      if (/^no/.test(d.pes)) { const m = noUrutPes(v); if (d.pes === "no" && m) s.urut = m[1].padStart(2, "0"); else if (d.pes === "no" && !v && !s.urut) s.urut = mtBerikut(p);
        if (v === mtOto(p, d.pes === "no" ? s.tgl : s.tglBast)) s[d.pes] = ""; }   // sama dengan bentuk otomatis → tetap otomatis (bulan ikut tanggal)
      return "gambar";
    }
    if (d.pes) { (p.pes = p.pes || {})[d.pes] = v; return "segar"; }
    if (d.npd === "dpaNo") { (p.npd = p.npd || {}).dpaNo = v === dpaOto(p) ? "" : v; if (!v) t.value = dpaOto(p); return "segar"; }   // sama / dikosongkan = tetap otomatis
    if (d.npd === "tgl" && isAju(p)) { const n = (p.npd = p.npd || {}); n.tgl = v; if (v) p.tanggal = v; if (n.no) n.no = gantiBulan(n.no, v); ["noPanjar", "noGu"].forEach((f) => { if (p[f]) p[f] = gantiBulan(p[f], v); }); return "gambar"; }   // bulan di nomor ikut tanggal
    if (d.npd) { (p.npd = p.npd || {})[d.npd] = v; return "segar"; }
    if (d.aju) { p[d.aju] = v; return "segar"; }

    if ("ajuSemuaRek" in d) { p.semuaRek = t.checked; return "gambar"; }
    if (d.beku) { const j = d.beku.split("|"), f = j.pop(), id = j.shift(), b = j.reduce((o, k) => (o || {})[k], (p.beku || {})[id]); if (!b) return ""; b[f] = c.angkaDari(v); if (f === "tarif") delete b.penuh; p.nilai = ajuNilai(p); return "gambar"; }
    if (d.ajuIsi) { const a = new Set(p.isi || []), r = rekAju(p); if (r[0]) p.rek = r; if (t.checked) { a.add(d.ajuIsi); bekukan(p, c.guSemua().find((x) => x.id === d.ajuIsi)); } else { a.delete(d.ajuIsi); if (p.beku) { p.beku = Object.assign({}, p.beku); delete p.beku[d.ajuIsi]; } } p.isi = c.guSemua().filter((x) => a.has(x.id)).sort((x, y) => waktu(x).localeCompare(waktu(y))).map((x) => x.id); p.nilai = ajuNilai(p); return "gambar"; }
    if (d.npdLalu) { const n = (p.npd = p.npd || {}), r = dana(p).rek.find((x) => x.kode === d.npdLalu), a = Math.round(c.angkaDari(v)); n.lalu = Object.assign({}, n.lalu); if (r && a === Math.round(r.oto)) delete n.lalu[d.npdLalu]; else n.lalu[d.npdLalu] = a; return "gambar"; }
    return "";
  }
  function klik(d, p) {
    if ("ajuNilai" in d) { berkasAsli(p).forEach((x) => bekukan(p, x)); p.nilai = ajuNilai(p); return true; }
    if ("npdOto" in d) { delete (p.npd || {}).lalu; return true; }
    if ("npdSipd" in d) { const s = sipd(p); if (!s) return false; const l = {}; dana(p).rek.forEach((r) => (l[r.kode] = Number((s.rek[r.kode] || {}).sd) || 0)); (p.npd = p.npd || {}).lalu = l; return true; }
    return false;
  }
  function periksa(p) {   // satu pengajuan
    const a = [], d = dana(p), GU = p.mode === "gu", kembar = (jn, f, nama) => { const v = NOMOR[jn][1](p); if (v && c.ajuSemua().some((q) => q.id !== p.id && NOMOR[jn][1](q) && tanpaBulan(NOMOR[jn][1](q)) === tanpaBulan(v))) a.push(`Nomor ${nama} <b>${e(v)}</b> sudah dipakai pengajuan lain.`); };
    if (!grupOf(p).length) a.push("Belum ada berkas yang dicentang.");
    const rek = new Map(); grupOf(p).forEach((g) => { if (g.rekKode && !rek.has(g.rekKode)) rek.set(g.rekKode, g.rekNama || ""); });
    if (rek.size > 1) a.push(`⚠ Berkas yang digabung memakai <b>${rek.size} rekening belanja berbeda</b>: ${[...rek].map(([kd, nm]) => `${e(kd)} ${e(nm)}`.trim()).join("; ")}. Satu pengajuan untuk satu rekening: hilangkan centang berkas yang rekeningnya lain, lalu buatkan pengajuan tersendiri.`);
    grupOf(p).filter((g) => !g.rekKode).forEach((g) => a.push(`Rekening belanja <b>${e(c.judulBerkas(g))}</b> belum dipilih.`));
    if (GU) kembar("gu", "noGu", "Telaah GU"); else { kembar("npd", "no", "NPD"); kembar("panjar", "noPanjar", "Telaah Panjar"); }
    grupOf(p).filter((g) => !hitung(g).b).forEach((g) => a.push(`Rincian biaya <b>${e(c.judulBerkas(g))}</b> masih 0.`));
    const asli = berkasAsli(p).reduce((s, x) => s + hitung(x).b, 0);
    if (!GU) { if (Math.round(asli) !== Math.round(d.tot.ini)) a.push(`SPJ-nya sekarang Rp ${rp(asli)}, panjar tetap Rp ${rp(d.tot.ini)}. Tidak perlu diubah: Telaah GU memakai nilai SPJ.${c.mati ? "" : ' Bila panjarnya memang harus ikut: <button type="button" class="tombol kecil-btn" data-aju-nilai>Samakan panjar dengan SPJ</button>'}`); }
    else if (p.nilai != null && Math.round(p.nilai) !== Math.round(d.tot.ini)) a.push(`Nilai berkas berubah sejak diajukan: dulu Rp ${rp(p.nilai)}, sekarang Rp ${rp(d.tot.ini)}. Suratnya sudah memakai nilai yang baru. Bila sudah terlanjur ditandatangani, cetak ulang.${c.mati ? "" : ' <button type="button" class="tombol kecil-btn" data-aju-nilai>Mengerti</button>'}`);
    if (!GU && !noDpa(p)) a.push('Nomor DPA belum ada (dipakai di NPD). Upload Rekap Belanja DPA di <a href="#/impor">Pusat Upload</a>, atau ketik sendiri.');
    d.rek.filter((r) => r.sisa < 0 && r.ini).forEach((r) => a.push(`Pencairan rekening <b>${e(r.nama || r.kode)}</b> melebihi pagu sebesar <b>Rp ${rp(-r.sisa)}</b>.`));
    return a;
  }
  // kalimat rujukan di kwitansi, bila nomor nota pesanannya sudah diisi
  const rujukan = (p) => { const s = p.pes || {}; return s.no || (s.urut && (p.jenis === "materai" || s.tgl)) ? `, sesuai dengan Nota Pesanan Nomor : ${e(noPes(p, "no", s.tgl))}${s.tgl ? " tanggal " + e(tglPanjang(s.tgl)) : ""}` : ""; };
  // surat dana di dalam berkas = surat pengajuannya; belum diajukan → hanya isian lama yang ditampilkan
  const lewat = (kd, mode) => (p, x) => { const q = ajuDari(p, mode); return q ? dok[kd](q, c.konteks(q)) : lamaAda(p) && !ajuDari(p, "panjar") && !ajuDari(p, "gu") ? dok[kd](p, x) : ""; };
  const dokBerkas = Object.assign({}, dok, { panjar: lewat("panjar", "panjar"), npd: lewat("npd", "panjar"), telaah: lewat("telaah", "gu") });
  // surat gabungan cukup ikut dicetak di berkas pertamanya
  const utama = (p, kd) => { const q = ["panjar", "npd", "telaah"].includes(kd) && ajuDari(p, kd === "telaah" ? "gu" : "panjar"); return !q || q.isi[0] === p.id; };
  return { dok: dokBerkas, dokAju: dok, form, formAju, formPesanan, mtBerikut, ubah, klik, periksa, rujukan, dana, ajuBaru, ajuDari, ajuUrut, ajuNilai, noAju, rekAju, rekCocok, tandaAju, utama, MODE, kunci, tambah };
};
