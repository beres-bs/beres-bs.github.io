/* Modul: SPJ LS (menu SPJ)
   Pilih sub-kegiatan → daftar kontrak / SP (dari menu Kontrak & Kontrak e-Katalog) → tiap PENCAIRAN (termin) satu berkas:
     1 Surat Pengantar SPJ (PPTK → PPK SKPD)   2 Kwitansi            3 Surat Pesanan (termin)
     4 BA Pemeriksaan Barang                   5 BA Serah Terima     6 BA Pembayaran
     7 SPTJ Pengguna Anggaran                  8 SPTJM (SPP-LS)      9 SP Tanggung Jawab Fisik & Keuangan
    10 Ringkasan Kontrak                      11 SPTJM Kelengkapan SPM-LS   12 Surat Pengantar Data Kontrak
   Data: koleksi "spjls", satu dokumen = satu pencairan. Penyedia, pejabat, rincian & harga diambil dari menu lain,
   jadi cukup diisi: volume termin ini, tanggal, nomor-nomor surat, dan pajak.
   Format mengikuti berkas SPJ LS Bappeda-Litbang (Koordinasi Penyusunan Makan Minum 2026) dan Surat Pesanan perbaikan 20-12-2026. */
App.daftarModul({
  id: "spj-ls",
  judul: "SPJ LS (e-Katalog)",
  ikon: "💸",
  koleksi: ["spjls"],
  async tampil(el) {
    const K = App.K, kop = K.kop || {}, e = App.esc, KOL = "spjls", T = K.tahun;
    const KAB = kop.kabupaten || "", KOTA = kop.kota || "";
    // nama, singkatan, dan alamat dinas yang berlaku pada tanggal berkas; daftar / rekap = tanggal acuan TA
    let OPD, SING, ALAMAT;
    const pakaiIdentitas = (p) => { App.identitas.pakai(p ? p.tanggal || "" : ""); OPD = kop.opd; SING = kop.singkat; ALAMAT = kop.alamatKantor || "Jalan Affan Bachsin Manna Kabupaten " + KAB; };
    pakaiIdentitas(null);
    const TITIK = "..................";
    const bisaTulis = App.bolehTulis("spj-ls");
    const bisaFmt = bisaTulis && !App.terbatas();   // format nomor berlaku semua bidang: Admin / operator yang tidak dibatasi bidang
    const hariIni = App.tglAcuan ? App.tglAcuan() : App.isoLokal();
    const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
    const tglPanjang = (iso) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "");
    const tglPendek = (iso) => (iso ? iso.slice(8, 10) + "-" + iso.slice(5, 7) + "-" + iso.slice(0, 4) : "");
    const tglAtauTitik = (iso) => (iso ? tglPanjang(iso) : "........ " + TITIK);
    const eb = (s) => e(s).replace(/\n/g, "<br>");
    // ---------- terbilang ----------
    const SAT = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
    const tb = (n) => { n = Math.floor(Math.abs(n)); return n < 12 ? SAT[n] : n < 20 ? tb(n - 10) + " belas" : n < 100 ? tb(Math.floor(n / 10)) + " puluh " + tb(n % 10) : n < 200 ? "seratus " + tb(n - 100)
      : n < 1000 ? tb(Math.floor(n / 100)) + " ratus " + tb(n % 100) : n < 2000 ? "seribu " + tb(n - 1000) : n < 1e6 ? tb(Math.floor(n / 1000)) + " ribu " + tb(n % 1000)
      : n < 1e9 ? tb(Math.floor(n / 1e6)) + " juta " + tb(n % 1e6) : n < 1e12 ? tb(Math.floor(n / 1e9)) + " miliar " + tb(n % 1e9) : tb(Math.floor(n / 1e12)) + " triliun " + tb(n % 1e12); };
    const kap = (s) => String(s).replace(/\s+/g, " ").trim().replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
    const rupiahHuruf = (n) => (Number(n) ? kap(tb(n)) : "Nol") + " Rupiah";
    const hariTgl = (iso) => {
      if (!iso) return "........ Tanggal ........ Bulan ........ Tahun ........";
      const d = new Date(iso + "T00:00:00");
      return d.toLocaleDateString("id-ID", { weekday: "long" }) + " Tanggal " + kap(tb(d.getDate())) + " Bulan " + BULAN[d.getMonth()] + " Tahun " + kap(tb(d.getFullYear()));
    };
    const rp = (v) => App.rp(Math.round(Number(v) || 0));
    const rpStrip = (v) => (Math.round(Number(v) || 0) ? rp(v) + ",-" : "-");
    const persen = (v) => (Math.round(v * 100) / 100).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + "%";
    const angkaDari = (s) => { const a = String(s || "").replace(/\./g, "").replace(",", "."); const n = Number(a); return isFinite(n) ? n : 0; };

    // ---------- data ----------
    await App.muatSkrip("inti/persediaan.js"); await App.muatSkrip("inti/sp2d.js");
    await App.muatDpa();   // nomor & tanggal DPA
    const P = App.Persediaan;
    let DP = null, cRekBarang = new Map();   // data untuk P.rekeningSpj (sumber rekening yang sama dengan persediaan)
    let kegiatan = [], kontrak = [], penyedia = [], pejabat = [], cair = [], cairSemua = [], gagalMuat = [], fmt = null;
    const ID_FORMAT = "_format_" + T;
    async function muat() {
      gagalMuat = [];
      const aman = async (k) => { try { return await App.db.semua(k); } catch (x) { console.warn(k, x); gagalMuat.push(k); return []; } };
      [kegiatan, kontrak, penyedia, pejabat, cair] = await Promise.all(["kegiatan", "kontrak", "penyedia", "penandatangan", KOL].map(aman));
      fmt = cair.find((x) => x.id === ID_FORMAT) || null;   // format nomor surat (satu untuk semua sub-kegiatan, per TA)
      kegiatan = kegiatan.filter((k) => (k.tahun == null || k.tahun == T) && App.kegBoleh(k))
        .sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }));
      const bolehKeg = new Set(kegiatan.map((k) => k.id));
      kontrak = kontrak.filter((c) => (c.tahun == null || c.tahun == T) && c.kegiatan && bolehKeg.has(c.kegiatan));
      cairSemua = cair.filter((p) => p.tahun == T && p.kegiatan);   // semua bidang: untuk nomor berkas / kwitansi berikutnya (tidak tampil)
      cair = cair.filter((p) => p.tahun == T && bolehKeg.has(p.kegiatan));
      DP = { tahun: T, barang: await App.db.semua("barang").catch(() => []), kontrak, petaKeg: Object.fromEntries(kegiatan.map((k) => [k.id, k])) }; cRekBarang = new Map();
    }
    await muat();
    const cariKeg = (id) => kegiatan.find((k) => k.id === id) || {};
    const cariKontrak = (id) => kontrak.find((c) => c.id === id) || null;
    const cariPny = (id) => penyedia.find((p) => p.id === id) || {};
    const cariCair = (id) => cair.find((p) => p.id === id) || null;
    const cairKontrak = (kid) => cair.filter((p) => p.kontrak === kid).sort((a, b) => (Number(a.termin) || 0) - (Number(b.termin) || 0) || String(a.tanggal || "").localeCompare(String(b.tanggal || "")));
    const pejabatPada = (peran, tgl, saring) => App.versiPada(pejabat, tgl || hariIni).filter((x) => x.aktif !== "Tidak aktif" && peran.includes(x.peran)).find(saring || (() => true)) || null;
    const pejabatId = (id, tgl) => (id ? App.versiPada(pejabat, tgl || hariIni).find((x) => x.id === id) : null) || null;

    // ---------- hitungan ----------
    /* PPN per barang. Harga di rincian SP e-Katalog BELUM termasuk PPN; "PPN 12%" dihitung 11% efektif (12% × DPP 11/12).
       Tarif dicek terhadap nilai kontrak (sama seperti Master Barang). Disimpan di items[].ppnTarif (0 / 0,11 …). */
    const tarifPpnKontrak = P.tarifPpnSp;   // inti/persediaan.js, dipakai juga rekap Kontrak e-Katalog
    /* Nilai kontrak: c.nilai; bila kosong (mis. yang di-upload hanya adendum, atau adendum jadwal saja) →
       nilai adendum terakhir → nilai awal → jumlah rincian barang + PPN. { nilai, dari } (dari "" = tersimpan) */
    function nilaiKontrak(c) {
      if (!c) return { nilai: 0, dari: "" };
      if (Number(c.nilai)) return { nilai: Number(c.nilai), dari: "" };
      const ad = (c.riwayatAdendum || []).filter((r) => Number(r.nilai)).pop();
      if (ad) return { nilai: Number(ad.nilai), dari: "nilai adendum " + (ad.no || "").split("-").pop() };
      if (Number(c.nilaiAwal)) return { nilai: Number(c.nilaiAwal), dari: "nilai SP awal" };
      const s = ((c.rincian || [])).reduce((t, x, i) => t + nilaiBaris(x.harga, x.jumlah, ppnDariKontrak(c, i)).jml, 0);
      return { nilai: s, dari: s ? "dihitung dari rincian barang + PPN" : "" };
    }
    const ppnDariKontrak = P.ppnSp;
    const ppnTarif = (p, i) => { const it = (p.items || [])[i] || {}; return it.ppnTarif != null ? Number(it.ppnTarif) || 0 : ppnDariKontrak(cariKontrak(p.kontrak), i); };
    // nilai satu baris barang: DPP (vol × harga), PPN, jumlah
    const nilaiBaris = (harga, vol, tarif) => { const dpp = Math.round((Number(vol) || 0) * (Number(harga) || 0)), ppn = Math.round(dpp * (Number(tarif) || 0)); return { dpp, ppn, jml: dpp + ppn }; };
    const itemAktif = (p) => (p.items || []).map((x, i) => Object.assign({}, x, { _i: i, ppnTarif: ppnTarif(p, i) })).filter((x) => Number(x.vol) > 0);
    const bruto = (p) => (p.items || []).reduce((s, x, i) => s + nilaiBaris(x.harga, x.vol, ppnTarif(p, i)).jml, 0);

    /* PENGIRIMAN: satu SPJ (pencairan) boleh beberapa kali pemeriksaan & serah terima (hari dan jumlah berbeda).
       p.kirim = [{ tanggal, vol: [per barang], noBapb, noBasthp }]; items[i].vol = jumlah semua pengiriman.
       Data lama tanpa p.kirim = satu pengiriman pada p.tanggal. */
    const kirimDari = (p) => (Array.isArray(p.kirim) && p.kirim.length ? p.kirim
      : [{ tanggal: p.tanggal || "", vol: (p.items || []).map((x) => Number(x.vol) || 0), noBapb: p.noBapb || "", noBasthp: p.noBasthp || "" }]);
    const kirimAktif = (p) => { const a = kirimDari(p).map((k, i) => Object.assign({ ke: i + 1 }, k)); const b = a.filter((k) => (k.vol || []).some((v) => Number(v) > 0)); return b.length ? b : a.slice(0, 1); };
    const banyakKirim = (p) => kirimDari(p).length > 1;
    const itemKirim = (p, k) => (p.items || []).map((x, i) => Object.assign({}, x, { _i: i, vol: Number((k.vol || [])[i]) || 0, ppnTarif: ppnTarif(p, i) })).filter((x) => x.vol > 0);
    const sinkronVol = (p) => { if (Array.isArray(p.kirim) && p.kirim.length) (p.items || []).forEach((it, i) => (it.vol = p.kirim.reduce((s, k) => s + (Number((k.vol || [])[i]) || 0), 0))); };
    const pastikanKirim = (p) => { if (!Array.isArray(p.kirim) || !p.kirim.length) { p.kirim = kirimDari(p).map((k) => Object.assign({}, k, { vol: (k.vol || []).slice() })); delete p.noBapb; delete p.noBasthp; } return p.kirim; };
    /* pajak. Bila rincian punya data PPN per barang: PPN = PPN barang-barang yang kena PPN, dasar "DPP" = nilai tanpa PPN
       (perbandingan dari barang termin ini; bila volume kosong, dari kontrak). Tanpa data PPN: DPP = nilai × 100/111. */
    function rasioPpn(p) {
      let items = (p.items || []).map((x, i) => ({ h: x.harga, v: Number(x.vol) || 0, t: ppnTarif(p, i) }));
      if (!items.some((x) => x.v)) items = ((cariKontrak(p.kontrak) || {}).rincian || []).map((r, i) => ({ h: r.harga, v: Number(r.jumlah) || 0, t: ppnTarif(p, i) }));
      const n = items.map((x) => nilaiBaris(x.h, x.v, x.t)), b = n.reduce((s, x) => s + x.jml, 0), ppn = n.reduce((s, x) => s + x.ppn, 0);
      return { ada: ppn > 0 && b > 0, dpp: b ? (b - ppn) / b : 1, ppn: b ? ppn / b : 0 };
    }
    const pajakDari = (p, nilai) => { const r = rasioPpn(p);
      return (p.pajak || []).map((x) => ({ nama: x.nama, jml: r.ada && /ppn/i.test(x.nama || "") ? Math.round(nilai * r.ppn)
        : Math.round((x.dasar === "dpp" ? (r.ada ? nilai * r.dpp : nilai * 100 / 111) : nilai) * (Number(x.tarif) || 0) / 100) })); };
    const totPajak = (p, nilai) => pajakDari(p, nilai).reduce((s, x) => s + x.jml, 0);
    const laluTercatat = (p) => cairKontrak(p.kontrak).filter((x) => x.id !== p.id && (Number(x.termin) || 0) < (Number(p.termin) || 0)).reduce((s, x) => s + bruto(x), 0);
    const lalu = (p) => (p.laluManual === 0 || p.laluManual ? Number(p.laluManual) : laluTercatat(p));
    const volLain = (p, i) => cairKontrak(p.kontrak).filter((x) => x.id !== p.id).reduce((s, x) => {
      const a = x.items || [], nama = ((p.items || [])[i] || {}).nama, sama = (y) => y && nmBrg(y.nama) === nmBrg(nama), it = sama(a[i]) ? a[i] : a.find(sama) || (a.length === (p.items || []).length ? a[i] : null);   // urutan barang bisa berbeda bila kontraknya diupload ulang
      return s + (Number((it || {}).vol) || 0); }, 0);
    const nmBrg = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
    // rincian kontrak berubah (barang yang dulu tidak terbaca kini masuk): susun ulang barang pencairan mengikuti kontrak, volume yang sudah diisi tetap
    function susunItem(p, c) {
      const R = (c && c.rincian) || [], lama = p.items || [], pakai = new Set();
      if (!lama.length || R.length <= lama.length) return false;
      const asal = R.map((r) => { const j = lama.findIndex((y, k) => !pakai.has(k) && nmBrg(y.nama) === nmBrg(r.nama)); if (j >= 0) pakai.add(j); return j; });
      if (pakai.size !== lama.length) return false;   // ada nama yang tidak ketemu → jangan ditebak
      p.items = R.map((x, i) => (asal[i] >= 0 ? lama[asal[i]] : { nama: x.nama || "", satuan: x.satuan || "", harga: Number(x.harga) || 0, ppnTarif: ppnDariKontrak(c, i), vol: 0, volKontrak: Number(x.jumlah) || 0 }));
      (p.kirim || []).forEach((k) => { const v = k.vol || []; k.vol = asal.map((j) => (j >= 0 ? Number(v[j]) || 0 : 0)); });
      return true;
    }

    // rekening belanja dari DPA sub-kegiatan (versi perubahan terakhir, selain itu murni)
    const rekDpa = (k, tgl) => { const RB = App.rincianBerlaku(k.rincianDpa, tgl || hariIni); return ((RB && RB.data.rekening) || []).filter((x) => x.kode); };
    const SINONIM = [[/\batk\b/g, "alat tulis kantor"], [/\bmamin\b/g, "makanan minuman"], [/\bhvs\b|\bkertas\b/g, "kertas cover"], [/\bsnack\b|\bkue\b|\bnasi\b|\bkotak\b/g, "makanan"], [/\bfotokopi\b|\bfotocopy\b|\bpenggandaan\b/g, "penggandaan"], [/\bspanduk\b|\bbanner\b|\bbaliho\b/g, "cetak spanduk"], [/\btoner\b|\btinta\b|\bcartridge\b|\bflashdisk\b/g, "bahan komputer"]];
    const kata = (s) => SINONIM.reduce((t, [re, g]) => t.replace(re, (m) => m + " " + g), String(s || "").toLowerCase()).split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !["belanja", "dengan", "untuk"].includes(w));
    function tebakRek(c) {
      const daftar = rekDpa(cariKeg(c.kegiatan));
      if (c.rekening) { const r = daftar.find((x) => x.kode === c.rekening); return { kode: c.rekening, nama: r ? r.nama : "" }; }
      const cari = new Set(kata([c.paket].concat((c.rincian || []).map((x) => x.nama)).join(" ")));
      let best = null, skor = 0;
      daftar.forEach((r) => { const s = kata(r.nama).filter((w) => cari.has(w)).length; if (s > skor) { skor = s; best = r; } });
      return best ? { kode: best.kode, nama: best.nama } : daftar.length === 1 ? { kode: daftar[0].kode, nama: daftar[0].nama } : { kode: "", nama: "" };
    }
    // "A", "A dan B", "A, B dan C"
    const gabungDan = (a) => (a.length < 2 ? a[0] || "" : a.slice(0, -1).join(", ") + " dan " + a[a.length - 1]);
    /* REKENING SATU BARANG SP → { kode, nama, status, ket }. Sumbernya sama dengan persediaan (P.rekeningSpj: 🔗 Cocokkan SP – DPA,
       selain itu DPA sub-kegiatan). Tidak ketemu di mana pun → perkiraan dari kata di nama rekening (status "tidak"). Ongkos kirim ikut rekening barangnya. */
    const samaNama = (a, b) => P.normNama(a) === P.normNama(b);
    function rekBarang(c, i, nama) {
      if (!c || /ongkos kirim/i.test(nama || "")) return { kode: "", nama: "", status: "ikut", ket: "" };
      const R = c.rincian || [], j = R[i] && samaNama(R[i].nama, nama) ? i : R.findIndex((x) => samaNama(x.nama, nama)), kunci = c.id + "|" + j + "|" + nama;
      if (cRekBarang.has(kunci)) return cRekBarang.get(kunci);
      const k = cariKeg(c.kegiatan), daftar = rekDpa(k), namaRek = (kd) => (kd ? (daftar.find((x) => x.kode === kd) || P.rekeningSub(k).find((x) => x.kode === kd) || {}).nama || P.kelKode(kd) : "");
      let h = P.rekeningSpj(DP, c, j, nama);
      if (c.rekening && h.status !== "tetap") h = { kode: c.rekening, status: "tetap", ket: "diisi di Kontrak & Pencairan" };
      if (!h.kode) {
        const cari = new Set(kata(nama)); let best = null, skor = 0;
        daftar.forEach((r) => { const s = kata(r.nama).filter((w) => cari.has(w)).length; if (s > skor) { skor = s; best = r; } });
        h = { kode: (best || tebakRek(c)).kode || "", status: "tidak", ket: h.ket };
      }
      const hasil = Object.assign({}, h, { nama: namaRek(h.kode) });
      cRekBarang.set(kunci, hasil); return hasil;
    }
    /* Rekening kontrak = gabungan rekening tiap barangnya (mis. cetak + ATK + kertas). Hasil: { kode, nama, uraian, daftar } */
    function rekGabung(c) {
      const umum = tebakRek(c), pakai = [];
      (c.rincian || []).forEach((it, i) => { const r = rekBarang(c, i, it.nama); if (r.kode && !pakai.some((y) => y.kode === r.kode)) pakai.push({ kode: r.kode, nama: r.nama }); });
      if (!pakai.length && umum.kode) pakai.push(umum);
      return { kode: pakai.map((r) => r.kode).join(", "), nama: pakai.map((r) => r.nama).join(", "), uraian: uraianGabung(pakai.map((r) => r.nama)), daftar: pakai };
    }
    const TANDA_REK = { tetap: "🔒", cocok: "✅", periksa: "⚠", tidak: "❓", ikut: "" };
    /* Bandingkan rekening yang tersimpan di SPJ dengan rekening barangnya:
       { kurang: barang yang rekeningnya tidak tertulis di SPJ, lebih: kode di SPJ yang tidak dipakai barang mana pun } */
    function bedaRek(p) {
      const c = cariKontrak(p.kontrak), kd = String(p.rekKode || "").split(/\s*,\s*/).filter(Boolean); if (!c || !kd.length) return { kurang: [], lebih: [] };
      const ada = (p.items || []).some((x) => Number(x.vol) > 0), semua = (p.items || []).map((x, i) => Object.assign({ x }, rekBarang(c, i, x.nama)));
      return { kurang: semua.filter((r) => r.kode && r.status !== "tidak" && (!ada || Number(r.x.vol) > 0) && !kd.includes(r.kode)),
        lebih: semua.some((r) => r.kode) ? kd.filter((k) => !semua.some((r) => r.kode === k)) : [] };
    }
    // tabel di bagian 2: nilai termin ini & nilai SP per rekening, dibanding pagu DPA
    function tabelRek(p) {
      const c = cariKontrak(p.kontrak); if (!c || !(p.items || []).length) return "";
      const peta = new Map(), daftar = rekDpa(cariKeg(p.kegiatan)), isi = p.items.map((x, i) => ({ x, i, r: rekBarang(c, i, x.nama) }));
      const utama = (isi.find((y) => y.r.kode) || { r: {} }).r;
      isi.forEach(({ x, i, r }) => {
        const q = r.status === "ikut" ? utama : r, kd = q.kode || "", t = ppnTarif(p, i);
        if (!peta.has(kd)) peta.set(kd, { kode: kd, nama: q.nama || "", n: 0, ragu: 0, ini: 0, sp: 0 });
        const g = peta.get(kd); g.n++; if (r.status === "periksa" || r.status === "tidak") g.ragu++;
        g.ini += nilaiBaris(x.harga, x.vol, t).jml; g.sp += nilaiBaris(x.harga, x.volKontrak, t).jml;
      });
      const b = bedaRek(p), beda = b.kurang.length || b.lebih.length;
      const rows = [...peta.values()].map((g) => { const d = daftar.find((y) => y.kode === g.kode), pagu = d ? Number(d.jumlah) || 0 : 0;
        return `<tr><td>${e(g.kode || "(belum ketemu)")}<div class="kecil">${e(g.nama)}</div></td><td class="tengah">${P.kelKode(g.kode) ? "Ya" : "Tidak"}</td><td class="tengah">${g.n}${g.ragu ? `<div class="kecil">${g.ragu} perlu diperiksa</div>` : ""}</td><td class="angka">${rp(g.ini)}</td><td class="angka">${rp(g.sp)}</td>
          <td class="angka${d && g.sp > pagu ? " merah" : ""}">${d ? rp(pagu) + (g.sp > pagu ? '<div class="kecil">SP melebihi pagu</div>' : "") : '<span class="kecil">tidak ada di DPA</span>'}</td></tr>`; }).join("");
      const kodeKurang = [...new Map(b.kurang.map((r) => [r.kode, r])).values()];
      return `<div style="margin:6px 0 2px"><b>Rekening barang di SP ini</b> <span class="kecil">— sama dengan yang dipakai persediaan</span></div>
        <div class="tabel-bungkus"><table><thead><tr><th>Rekening DPA</th><th>Persediaan?</th><th>Jenis barang</th><th class="angka">Termin ini + PPN (Rp)</th><th class="angka">Nilai SP + PPN (Rp)</th><th class="angka">Pagu DPA (Rp)</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${beda ? `<div class="pita" style="margin:8px 0">⚠ <b>Rekening di SPJ ini berbeda dengan rekening barangnya.</b><ul style="margin:4px 0 0 18px;padding:0">
          ${kodeKurang.map((r) => `<li>Belum tertulis di SPJ: ${e(r.kode)} ${e(r.nama)} (misalnya ${e(String(r.x.nama).split("\n")[0])})</li>`).join("")}${b.lebih.length ? `<li>Tertulis di SPJ tetapi tidak ada barangnya: ${e(b.lebih.join(", "))}</li>` : ""}</ul>
          ${p.status === "Sudah cair" ? "SPJ ini <b>sudah cair</b>: cocokkan dulu dengan SPM / SP2D sebelum diubah." : ""}</div>` : ""}
        <div class="baris-alat" style="margin:6px 0">${beda && bisaTulis ? '<button type="button" class="tombol kecil-btn utama" data-samakan-rek>Samakan rekening SPJ dengan barangnya</button>' : ""}<button type="button" class="tombol kecil-btn" data-rek-sp title="Rekening tiap barang di SP — dipakai persediaan dan SPJ">🔗 Cocokkan SP – DPA</button></div>`;
    }
    /* uraian dari beberapa nama rekening: awalan yang sama ditulis sekali, mis.
       "Belanja Alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover, Bahan Cetak dan Alat Tulis Kantor" */
    function uraianGabung(nama) {
      if (nama.length < 2) return nama[0] || "";
      const awal = nama[0].includes("-") ? nama[0].slice(0, nama[0].lastIndexOf("-") + 1) : "";
      if (awal && nama.every((n) => n.startsWith(awal))) return awal + gabungDan(nama.map((n) => n.slice(awal.length)));
      return gabungDan(nama);
    }
    // jenis belanja dari kode rekening (5.1.02.01 barang pakai habis, 5.1.02.02 jasa, 5.1.02.03 pemeliharaan, 5.2 modal)
    const jenisDariRek = (kode) => (/^5\.1\.02\.02/.test(kode) ? "Belanja Jasa" : /^5\.1\.02\.03/.test(kode) ? "Belanja Pemeliharaan" : /^5\.2/.test(kode) ? "Belanja Modal" : "Belanja Bahan Habis Pakai");
    const PRESET = [["PHR / PB1 10%", 10, "bruto"], ["PPh 21 2,5%", 2.5, "bruto"], ["PPN 11%", 11, "dpp"], ["PPh 22 1,5%", 1.5, "dpp"], ["PPh 23 2%", 2, "dpp"]];
    const pajakAwal = (teks) => (/makan|minum|konsumsi|catering|katering/i.test(teks) ? [PRESET[0], PRESET[1]] : []).map(([nama, tarif, dasar]) => ({ nama, tarif, dasar }));

    // ---------- tampilan: status ----------
    let sub = "", buka = "", rekap = false;
    try { sub = sessionStorage.getItem("spjls_sub") || ""; buka = sessionStorage.getItem("spjls_buka") || ""; rekap = sessionStorage.getItem("spjls_rekap") === "1"; } catch (x) {}
    if (sub && !kegiatan.some((k) => k.id === sub)) sub = "";
    if (buka && !cariCair(buka)) buka = "";
    // Surat Pengantar pengesahan SPJ dibuat per sub-kegiatan per bulan → menu Laporan SPJ Bulanan
    const DOK = [
      ["kwitansi", "Kwitansi"], ["sp", "Surat Pesanan"], ["bapb", "BA Pemeriksaan Barang"],
      ["basthp", "BA Serah Terima Hasil Pekerjaan"], ["bap", "BA Pembayaran"], ["sptj", "SPTJ Pengguna Anggaran"], ["sptjm", "SPTJM (SPP-LS)"],
      ["fisik", "Pernyataan Tanggung Jawab Fisik & Keuangan"], ["ringkas", "Ringkasan Kontrak"], ["lengkap", "SPTJM Kelengkapan SPM-LS"], ["data", "Surat Pengantar Data Kontrak"],
    ];
    let dokPilih = {};
    try { dokPilih = JSON.parse(localStorage.getItem("beres_spjls_dok") || "{}"); } catch (x) {}
    const dokAktif = (k) => dokPilih[k] !== false;
    const TTD_BA = { ppkPptk: "PA selaku PPK, dibantu PPTK + Penyedia (draf perbaikan)", ppk: "PA selaku PPK + Penyedia (tanpa PPTK)", lama: "Pengurus Barang + Mengetahui PPTK (format lama)" };

    // ---------- simpan ----------
    const gagal = (x) => { console.error(x); App.toast("Gagal menyimpan: " + (x.message || x), 7000); };
    async function simpanP(p) {
      sinkronVol(p); p.bruto = bruto(p); p.pajakJml = pajakDari(p, p.bruto);   // dipakai menu Laporan SPJ Bulanan
      // rekening gabungan: nilai (termasuk PPN) per rekening → Laporan SPJ dipecah per objek belanja
      if (daftarRekP(p)) { const rows = itemAktif(p).map((x) => Object.assign({ n: nilaiBaris(x.harga, x.vol, x.ppnTarif) }, x)); const kd = daftarRekP(p);
        p.rincianRek = kelompokRek(p, rows).map(([judulRek, isi]) => { const r = kd.find((y) => judulRek.startsWith(y.kode + " ")) || {}; return { kode: r.kode || "", nama: r.nama || "", jumlah: isi.reduce((s, x) => s + x.n.jml, 0) }; }); }
      else delete p.rincianRek;
      try { const r = await App.db.simpan(KOL, p), i = cair.findIndex((x) => x.id === r.id); if (i < 0) cair.push(r); else cair[i] = r; const j = cairSemua.findIndex((x) => x.id === r.id); if (j < 0) cairSemua.push(r); else cairSemua[j] = r; return r; } catch (x) { gagal(x); return null; }
    }
    let jam = null, tunda = null;
    const tandaSimpan = (t) => { const s = el.querySelector(".tanda-simpan"); if (s) s.textContent = t; };
    function nantiSimpan(p) { tunda = p; tandaSimpan("Menyimpan…"); clearTimeout(jam); jam = setTimeout(simpanTunda, 1200); }
    async function simpanTunda() { clearTimeout(jam); const p = tunda; tunda = null; if (p) { const r = await simpanP(p); tandaSimpan(r ? "✓ Tersimpan" : "⚠ Belum tersimpan"); } }
    async function pindah(s, b) {
      await simpanTunda(); sub = s; buka = b;
      try { sessionStorage.setItem("spjls_sub", sub); sessionStorage.setItem("spjls_buka", buka); } catch (x) {}
      gambar(); window.scrollTo(0, 0);
    }

    async function baru(c) {
      const lain = cairKontrak(c.id), prev = lain[lain.length - 1] || null;
      const akhir = cair.slice().sort((a, b) => String(a._waktu || a.tanggal || "").localeCompare(String(b._waktu || b.tanggal || ""))).pop() || {};
      const k = cariKeg(c.kegiatan), rek = prev ? { kode: prev.rekKode, nama: prev.rekNama, uraian: prev.uraian } : rekGabung(c);
      let bapbTtd = "ppkPptk"; try { bapbTtd = localStorage.getItem("beres_spjls_bapb2") || "ppkPptk"; } catch (x) {}   // bawaan: draf BA (PPK dibantu PPTK)
      const p = {
        tahun: T, kegiatan: c.kegiatan, kontrak: c.id, status: "Draf",
        termin: lain.reduce((m, x) => Math.max(m, Number(x.termin) || 0), 0) + 1, tanggal: hariIni, tglSurat: "",
        items: (c.rincian || []).map((x, i) => ({ nama: x.nama || "", satuan: x.satuan || "", harga: Number(x.harga) || 0, ppnTarif: ppnDariKontrak(c, i), vol: 0, volKontrak: Number(x.jumlah) || 0 })),
        kirim: [{ tanggal: hariIni, vol: (c.rincian || []).map(() => 0), noBapb: "", noBasthp: "" }],
        pajak: prev ? (prev.pajak || []).map((x) => Object.assign({}, x)) : pajakAwal([rek.nama, c.paket].concat((c.rincian || []).map((x) => x.nama)).join(" "))
          .concat((c.rincian || []).some((x, i) => ppnDariKontrak(c, i) > 0) ? [{ nama: "PPN 11%", tarif: 11, dasar: "dpp" }] : []),
        dpaNo: "", dpaTgl: "",   // kosong = otomatis dari file DPA menurut tanggal berkas (dpaNoOf / dpaTglOf)
        rekKode: rek.kode || "", rekNama: rek.nama || "", uraian: rek.uraian || rek.nama || c.paket || "",
        jenisBelanja: (prev && prev.jenisBelanja) || jenisDariRek(rek.kode || ""),
        program: (prev && prev.program) || k.program || "", kegiatanNama: (prev && prev.kegiatanNama) || k.kegiatan || "",
        bapbTtd,
      };
      p.noBerkas = berkasBerikut(p);
      p.noKwitansi = kwBerikut(p);
      if (!(c.rincian || []).length) App.toast("Kontrak ini belum punya rincian barang. Isi dulu rinciannya di menu Kontrak & Pencairan (klik barisnya).", 7000);
      const r = await simpanP(p);
      if (r) pindah(sub, r.id);
    }

    // =====================================================================
    //  DAFTAR: pilih sub-kegiatan → kontrak & pencairannya
    // =====================================================================
    const lencana = (s) => `<span class="lencana spj-${s === "Sudah cair" ? "cair" : s === "Diajukan" ? "aju" : "draf"}">${e(s || "Draf")}</span>`;
    function gambarDaftar() {
      const jmlK = (kid) => kontrak.filter((c) => c.kegiatan === kid).length;
      const opsi = kegiatan.map((k) => `<option value="${e(k.id)}"${k.id === sub ? " selected" : ""}>${e(((k.kode ? k.kode + " " : "") + k.nama).trim())} (${jmlK(k.id)} kontrak)</option>`).join("");
      let isi = "";
      if (sub) {
        const ks = kontrak.filter((c) => c.kegiatan === sub).sort((a, b) => String(a.tglSp || "").localeCompare(String(b.tglSp || "")));
        let tb = "", tN = 0, tC = 0;
        ks.forEach((c, i) => {
          // termin lama yang dibuat di luar aplikasi: pakai "Nilai dibayar s.d. termin lalu" yang diisi manual
          const list = cairKontrak(c.id), sudah = list.reduce((s, x) => (x.laluManual === 0 || x.laluManual ? Number(x.laluManual) : s) + bruto(x), 0), nk = nilaiKontrak(c), nil = nk.nilai, pny = cariPny(c.penyedia);
          tN += nil; tC += sudah;
          tb += `<tr class="ctk-tebal"><td class="tengah">${i + 1}</td><td><b>${e(c.paket || "(tanpa nama paket)")}</b><div class="kecil">${e(c.noSp || "(tanpa No. SP)")}${c.tglSp ? " · " + e(tglPanjang(c.tglSp)) : ""}${c.noAdendum ? " · Adendum " + e(c.noAdendum) : ""}</div></td>
            <td>${e(pny.nama || "-")}</td><td class="angka">${nil ? rp(nil) : '<span class="merah" title="Nilai kontrak belum ada">belum ada</span>'}${nk.dari ? `<div class="kecil tak-cetak" style="font-weight:normal" title="Nilai kontrak di menu Kontrak kosong">⚠ ${e(nk.dari)}</div>` : ""}</td><td class="angka">${rp(sudah)}</td><td class="angka${nil - sudah < 0 ? " merah" : ""}">${rp(nil - sudah)}</td><td class="tengah">${nil ? persen(sudah / nil * 100) : "-"}</td>
            <td class="aksi">${bisaTulis ? `<button type="button" class="tombol kecil-btn utama" data-baru="${e(c.id)}">＋ Pencairan baru</button>` : ""}</td></tr>`;
          list.forEach((p) => {
            tb += `<tr class="baris-klik" data-buka="${e(p.id)}" title="Klik untuk membuka berkas SPJ LS"><td></td><td>↳ Termin ke-${e(p.termin)} · ${e(tglPanjang(p.tanggal))}</td><td class="kecil">${e(itemAktif(p).map((x) => rp(x.vol) + " " + (x.satuan || "")).join(", ") || "volume belum diisi")}</td>
              <td></td><td class="angka">${rp(bruto(p))}</td><td class="angka kecil">diterima ${rp(bruto(p) - totPajak(p, bruto(p)))}</td><td class="tengah">${lencana(p.status)}</td><td class="aksi"><button type="button" class="tombol kecil-btn" data-buka="${e(p.id)}">Buka</button>${bisaTulis ? ` <button type="button" class="tombol kecil-btn bahaya" data-hapus-cair="${e(p.id)}" title="Hapus pencairan ini">Hapus</button>` : ""}</td></tr>`;
          });
        });
        if (!ks.length) tb = `<tr><td colspan="7" class="kosong">Sub-kegiatan ini belum punya kontrak / SP. Isi dulu di menu <a href="#/spj-kontrak">Kontrak & Pencairan</a>${App.adalahAdmin() ? ' atau upload SP di <a href="#/kontrak-ekatalog">Kontrak e-Katalog</a>' : ""}.</td><td class="aksi"></td></tr>`;
        const k = cariKeg(sub);
        isi = `<section class="lembar-cetak" data-nama="Daftar Pencairan LS">
          <div class="ctk-judul">DAFTAR KONTRAK DAN PENCAIRAN SPJ LS<br>TAHUN ANGGARAN ${T}</div>
          <table class="ctk-info"><tbody><tr><td>Sub Kegiatan</td><td>: ${e(((k.kode ? k.kode + " " : "") + (k.nama || "")).trim())}</td></tr></tbody></table>
          <div class="tabel-bungkus"><table class="ctk-tabel"><thead><tr><th style="width:4%">No</th><th>Paket / No. SP · Termin</th><th style="width:18%">Penyedia / Volume</th><th style="width:12%">Nilai Kontrak (Rp)</th><th style="width:12%">Sudah Dicairkan (Rp)</th><th style="width:12%">Sisa (Rp)</th><th style="width:8%">%</th><th class="aksi"></th></tr></thead>
          <tbody>${tb}<tr class="ctk-tebal ctk-jumlah"><td></td><td>JUMLAH</td><td></td><td class="angka">${rp(tN)}</td><td class="angka">${rp(tC)}</td><td class="angka">${rp(tN - tC)}</td><td class="tengah">${tN ? persen(tC / tN * 100) : "-"}</td><td class="aksi"></td></tr></tbody></table></div></section>`;
      }
      return `<div class="kartu tak-cetak">${tabAtas()}<div class="baris-alat" style="margin:0">
          <label style="flex:1;min-width:280px">Sub-kegiatan <select class="pilih-sub" style="width:100%"><option value="">— pilih sub-kegiatan —</option>${opsi}</select></label>
          ${sub ? '<button type="button" class="tombol" data-cetak>🖨 Cetak daftar</button>' : ""}</div>
          <details class="kecil" style="margin:8px 0 0"><summary><b>⚙ Format nomor surat</b> — diketik sekali, berlaku semua sub-kegiatan TA ${T}: <code>${e(polaNomor())}</code></summary>
            <div class="form-spj">
              <label class="lebar">Format nomor ({no} = nomor berkas, {jenis} = kode dokumen, {bidang} = B.1–B.5, {bulan} = bulan Romawi, {tahun})
                <input class="fmt-pola" value="${e(polaNomor())}"${bisaFmt ? "" : " disabled"}></label>
              ${Object.keys(JENIS_AWAL).map((d) => `<label>Kode ${e(JENIS_LABEL[d])} <input class="fmt-jenis" data-dok="${d}" value="${e(kodeJenis(d))}" placeholder="(tanpa kode)"${bisaFmt ? "" : " disabled"}></label>`).join("")}
            </div>
            ${bisaFmt ? '<button type="button" class="tombol kecil-btn utama" data-simpan-fmt>Simpan format</button> <button type="button" class="tombol kecil-btn" data-fmt-awal>↺ Format bawaan</button>' : bisaTulis ? '<span class="kecil">Format nomor hanya bisa diubah Admin (berlaku untuk semua bidang).</span>' : ""}
            <p style="margin:6px 0 0">Contoh hasil: <b class="fmt-contoh">${e(contohNomor())}</b><br>
            <b>Nomor berkas</b> = satu nomor urut untuk satu pencairan (semua suratnya memakai nomor itu dengan kode berbeda). Urutnya <b>per bidang</b> dalam satu tahun anggaran
            — karena kode bidang (B.2 dll.) ada di nomor, nomor per sub-kegiatan bisa kembar di bidang yang sama. Bila beberapa pengiriman: BA ke-1 = 31.1, ke-2 = 31.2.
            Nomor berkas diisi sekali di pencairan pertama; pencairan berikutnya otomatis +1 (bisa diubah bila nomor agenda bidang berbeda).</p></details>
          <p class="kecil" style="margin:8px 0 0">Satu kontrak / SP bisa dicairkan beberapa kali (termin). Klik <b>＋ Pencairan baru</b>, isi volume termin ini, nomor surat, dan pajak — lalu cetak / unduh Word semua berkasnya sekaligus.
          Rincian barang & harga diambil dari menu <a href="#/spj-kontrak">Kontrak & Pencairan</a>; data perusahaan dari <a href="#/spj-penyedia">Penyedia</a>; nama & NIP dari <a href="#/spj-penandatangan">Penandatangan</a>.</p></div>
        ${isi || (kegiatan.length ? "" : '<div class="pita">Belum ada sub-kegiatan TA ' + T + ". Isi dulu di menu Anggaran → Daftar Sub-Kegiatan &amp; Sisa Pagu.</div>")}`;
    }

    // =====================================================================
    //  DETAIL: satu pencairan
    // =====================================================================
    function konteks(p) {
      const c = cariKontrak(p.kontrak) || {}, k = cariKeg(p.kegiatan), pny = cariPny(c.penyedia);
      const tgl = p.tanggal || hariIni;
      const pa = pejabatPada(["Pengguna Anggaran"], tgl) || pejabatPada(["Kuasa Pengguna Anggaran"], tgl) || {};
      const pptk = pejabatId(c.pptk, tgl) || App.pptkDari(p.kegiatan, { penandatangan: App.versiPada(pejabat, tgl), kegiatan: [k], kontrak }) || {};
      const ppkKom = pejabatId(c.ppk, tgl) || pa;
      const bend = pejabatPada(["Bendahara Pengeluaran"], tgl) || {};
      const pb = pejabatPada(["Pengurus Barang"], tgl) || {};
      // PPK-SKPD = Pejabat Penatausahaan Keuangan (peran tersendiri di Penandatangan; data lama: peran PPK/Lainnya dengan jabatan "…Penatausahaan…")
      const ppkSkpd = pejabatPada(["PPK-SKPD (Penatausahaan Keuangan)"], tgl) || pejabatPada(["PPK", "Lainnya"], tgl, (x) => /penatausahaan/i.test(x.jabatan || "")) || {};
      const b = bruto(p), l = lalu(p), nil = nilaiKontrak(c).nilai;
      return { c, k, pny, pa, pptk, ppkKom, bend, pb, ppkSkpd, b, l, nil, pj: pajakDari(p, b), net: b - totPajak(p, b) };
    }
    // kode bidang di nomor surat (config kodeBidang: Sekretariat B.1, P2EPD B.2, PSI B.3, PPM B.4, Litbang B.5); bisa diganti per pencairan
    const kodeBidOto = (p) => (K.kodeBidang || {})[App.bidangSubKeg(cariKeg(p.kegiatan))] || "";
    const kodeBid = (p) => p.kodeBidang || kodeBidOto(p) || "B. ....";
    /* NOMOR SURAT: format diketik sekali (⚙ Format nomor surat), lalu tiap dokumen terisi otomatis:
       {no} = nomor berkas pencairan (urut per BIDANG dalam satu TA; beberapa pengiriman → 31.1, 31.2),
       {jenis} = kode dokumen, {bidang} = B.1–B.5, {bulan} = bulan Romawi tanggal dokumen, {tahun}. */
    const POLA_AWAL = "900/{no}/{jenis}/" + SING + "/{bidang}/{bulan}/{tahun}";
    const JENIS_AWAL = { sp: "", bapb: "BAPB", basthp: "BASTHP", bap: "BAP", sptj: "SPTJ", sptjm: "SPP-LS", data: "DK" };
    const JENIS_LABEL = { sp: "Surat Pesanan", bapb: "BA Pemeriksaan", basthp: "BA Serah Terima", bap: "BA Pembayaran", sptj: "SPTJ PA", sptjm: "SPTJM", data: "Pengantar Data Kontrak" };
    const dpaOto = (p) => App.dpaPada(p.kegiatan, p.tanggal || hariIni), dpaNoOf = (p) => p.dpaNo || dpaOto(p).no, dpaTglOf = (p) => p.dpaTgl || (p.dpaNo && p.dpaNo !== dpaOto(p).no ? "" : dpaOto(p).tgl);
    const polaNomor = () => App.identitas.sesuaikan((fmt && fmt.pola) || POLA_AWAL);
    const kodeJenis = (d) => { const j = (fmt && fmt.jenis) || {}; return j[d] != null ? j[d] : JENIS_AWAL[d] || ""; };
    // SPTJ PA & Surat Pengantar Data Kontrak dinomori di Sekretariat → kode B.1
    const KODE_SEKRE = (K.kodeBidang || {})["Sekretariat"] || "B.1";
    // tgl "kosong" = surat pernyataan / pengantar tanpa tanggal: bulan di nomor dikosongkan (". . ."), tahun = TA
    const polaNo = (p, dok, isi, tgl) => { const kosong = tgl === "kosong", d = kosong ? String(T) + "-01-01" : tgl || p.tanggal || hariIni;
      return polaNomor().replace(/\{no\}/g, isi).replace(/\{jenis\}/g, kodeJenis(dok)).replace(/\{bidang\}/g, dok === "data" ? KODE_SEKRE : dok === "basthp" ? kodeBid(p).replace(".", "") : kodeBid(p))   /* BASTHP: B2 tanpa titik, sama dengan Barang Masuk */.replace(/\{bulan\}/g, kosong ? ". . ." : ROM[new Date(d + "T00:00:00").getMonth()]).replace(/\{tahun\}/g, String(d).slice(0, 4)).replace(/\/{2,}/g, "/"); };
    const noOto = (p, dok, tgl, ke) => polaNo(p, dok, p.noBerkas ? String(p.noBerkas) + (ke ? "." + ke : "") : " ........ ", tgl);
    const noAtau = (v, p, dok, tgl, ke) => e(v || noOto(p, dok, tgl, ke));
    // nomor berkas berikutnya: terbesar di bidang yang sama (TA ini) + 1
    const berkasBerikut = (p) => { const b = kodeBid(p), m = Math.max(0, ...cairSemua.filter((x) => x.id !== p.id && x.kegiatan && kodeBid(x) === b).map((x) => parseInt(x.noBerkas, 10) || 0)); return m ? m + 1 : ""; };
    // tanggal dokumen
    const tglSp = (p) => p.tglSpTermin || p.tanggal;
    // SPTJ PA, SPTJM, Fisik & Keuangan, SPTJM Kelengkapan, Surat Pengantar: tanggal & bulan ditulis tangan, kecuali "Tanggal surat" diisi
    const tglPernyataan = (p) => p.tglSurat || "kosong";
    /* Nomor kwitansi berikutnya: dari nomor kwitansi terbesar yang sudah diisi (tahun ini), bagian angka urutnya +1.
       Contoh "012" → "013", "15/KW/2026" → "16/KW/2026". Belum ada satu pun → kosong (diisi sendiri / tulis tangan). */
    function kwBerikut(p) {
      const ada = cairSemua.filter((x) => x.id !== p.id && String(x.tahun || T) === String(T) && String(x.noKwitansi || "").trim()).map((x) => String(x.noKwitansi).trim());
      if (!ada.length) return "";
      const bag = (s) => s.split("/"), urut = (s) => { const b = bag(s), c = b.map((y, i) => i).filter((i) => /^\d+$/.test(b[i].trim()) && !/^20\d\d$/.test(b[i].trim()));
        if (c.length > 1 && c[0] === 0 && ada.every((z) => bag(z)[0] === b[0])) c.shift();   // "900/…" = kode klasifikasi, bukan nomor urut
        return c.length ? c[c.length - 1] : -1; };
      let terbaik = null, nilai = -1;
      ada.forEach((s) => { const j = urut(s); if (j < 0) return; const v = parseInt(bag(s)[j], 10); if (v > nilai) { nilai = v; terbaik = s; } });
      if (!terbaik) return "";
      const b = bag(terbaik), j = urut(terbaik), lama = b[j].trim();
      b[j] = b[j].replace(lama, String(nilai + 1).padStart(lama.length, "0"));
      return b.join("/");
    }
    const contohNomor = () => { const p0 = { kegiatan: sub, tanggal: hariIni, noBerkas: 31 }; return polaNo(p0, "bapb", "31", hariIni); };
    const rekTeks = (p) => [p.rekKode, p.rekNama].filter(Boolean).join(" ");
    const subTeks = (x) => x.k.nama || "";
    const spTeks = (x) => `${e(x.c.noSp || TITIK)} Tanggal ${e(tglAtauTitik(x.c.tglSp))}`;
    const adTeks = (x) => (x.c.noAdendum ? ` beserta Adendum Nomor ${e(x.c.noAdendum)}${x.c.tglAdendum ? " tanggal " + e(tglPanjang(x.c.tglAdendum)) : ""}` : "");
    const jabPa = (x) => x.pa.jabatan || "Kepala " + OPD + " Kabupaten " + KAB;
    const ttdTahun = (p) => `${e(KOTA)}, ${p.tglSurat ? e(tglPanjang(p.tglSurat)) : "...................... " + T}`;
    const ttdLokasi = (p) => `${e(KOTA)}, ${p.tglSurat ? e(tglPanjang(p.tglSurat)) : "........ " + BULAN[new Date((p.tanggal || hariIni) + "T00:00:00").getMonth()] + " " + String(p.tanggal || hariIni).slice(0, 4)}`;
    // tanda tangan: kolom { atas (html), nama, bawah } → nama semua kolom sejajar
    const ttd = (cols, kelas) => `<table class="ttd-surat tanpa-garis${kelas ? " " + kelas : ""}"><tr>${cols.map((c) => `<td style="width:${(100 / cols.length).toFixed(2)}%">${c ? c.atas || "" : ""}</td>`).join("")}</tr>
      <tr>${cols.map((c) => `<td>${c && c.nama !== undefined ? `<div class="ruang-ttd"></div><b><u>${e(c.nama || TITIK)}</u></b><br>${e(c.bawah || "")}` : ""}</td>`).join("")}</tr></table>`;
    const colPj = (o, atas) => ({ atas, nama: o.nama || "", bawah: "NIP. " + (o.nip || TITIK) });
    const colPny = (x, atas) => ({ atas, nama: x.pny.direktur || "", bawah: x.pny.jabatan || "Pimpinan" });
    const pihak = (no, rows, sebut) => `<table class="data-pihak tanpa-garis">${rows.map(([a, b], i) => `<tr><td class="no-p">${i === 0 && no ? no + "." : ""}</td><td class="lbl-p">${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`).join("")}
      ${sebut ? `<tr><td></td><td colspan="3">Selanjutnya disebut <b>${sebut}</b></td></tr>` : ""}</table>`;
    const rowsPny = (x) => [["Nama", e(x.pny.direktur || TITIK)], ["Jabatan", e((x.pny.jabatan || "Pimpinan") + " " + (x.pny.nama || ""))], ["Alamat", e(x.pny.alamat || TITIK)]];
    const kopS = () => App.kopSurat();
    // SPTJ Pengguna Anggaran: nomor dikosongkan (diisi tangan), kecuali diketik di bagian 1
    // SPTJ Pengguna Anggaran dinomori di Sekretariat → selalu kode B.1 (bukan bidang sub-kegiatan)
    // Surat Pengantar Data Kontrak: nomor & bulan dikosongkan (penomoran Sekretariat), kecuali diketik di bagian 1
    const NO_DK = (p) => polaNo(p, "data", ". . . ", "kosong");
    const NO_SPTJ = () => `900/. . . /${SING}/${KODE_SEKRE} / . . . /${T}`;
    // SPTJM (SPP-LS): nomor & bulan dikosongkan (diisi tangan), kecuali diketik di bagian 1
    const KOSONG_NO = "\u00a0".repeat(12), NO_SPTJM = () => `900/${KOSONG_NO}/SPP-LS/${SING.toUpperCase()}/${KOSONG_NO}/${T}`;
    const judul = (t, no) => `<div class="judul-surat">${t}</div>${no != null ? `<div class="nomor-surat">Nomor : ${no}</div>` : ""}`;
    // tabel barang: kolom PPN per barang muncul bila ada barang kena PPN (Ringkasan Kontrak: selalu)
    const pctPpn = (t) => (Math.round(t * 10000) / 100).toLocaleString("id-ID") + "%";
    /* rekening gabungan: "k1, k2" + "Belanja A, Belanja B" → barang dikelompokkan per rekening (dicocokkan dari nama barang);
       nomor urut barang tetap berlanjut. rekening = teks rekTeks(p) atau objek p (punya rekKode/rekNama). */
    const daftarRekP = (p) => { const kd = String(p.rekKode || "").split(/\s*,\s*/).filter(Boolean), nm = String(p.rekNama || "").split(/\s*,\s*(?=Belanja)/i).filter(Boolean);
      return kd.length > 1 && kd.length === nm.length ? kd.map((k, i) => ({ kode: k, nama: nm[i] })) : null; };
    function kelompokRek(rekening, rows) {
      const banyak = rekening && typeof rekening === "object" ? daftarRekP(rekening) : null, c0 = banyak && cariKontrak(rekening.kontrak);
      rows.forEach((x, i) => (x._no = i + 1));
      if (!banyak) { const t = rekening && typeof rekening === "object" ? rekTeks(rekening) : rekening; return [[t || "", rows]]; }
      const grup = banyak.map((r) => [r.kode + " " + r.nama, [], new Set(kata(r.nama))]);
      rows.forEach((x) => {
        const kd = c0 ? rekBarang(c0, x._i, x.nama).kode : "", gk = kd ? banyak.findIndex((r) => r.kode === kd) : -1;   // rekening barangnya; tidak tertulis di SPJ → dari kata di nama
        if (gk >= 0) { grup[gk][1].push(x); return; }
        const w = kata(x.nama); let bi = 0, bs = 0; grup.forEach((g, gi) => { const s = w.filter((y) => g[2].has(y)).length; if (s > bs) { bs = s; bi = gi; } }); grup[bi][1].push(x); });
      let n = 0; const hasil = grup.filter((g) => g[1].length).map((g) => [g[0], g[1]]); hasil.forEach((g) => g[1].forEach((x) => (x._no = ++n)));
      return hasil;
    }
    const tabelBarang = (rekening, items, paksaPpn) => {
      const rows = items.map((x) => Object.assign({ n: nilaiBaris(x.harga, x.vol, x.ppnTarif) }, x)), adaPpn = paksaPpn || rows.some((x) => x.n.ppn);
      const tot = (k) => rows.reduce((s, x) => s + x.n[k], 0), kol = adaPpn ? 8 : 6;
      return `<table class="tabel-surat"><thead><tr><th style="width:5%">No</th><th>Jenis Barang dan Spesifikasi</th><th style="width:8%">Volume</th><th style="width:9%">Satuan</th><th style="width:${adaPpn ? 12 : 15}%">Harga Satuan (Rp)</th><th style="width:${adaPpn ? 13 : 16}%">Jumlah (Rp)</th>${adaPpn ? '<th style="width:11%">PPN (Rp)</th><th style="width:13%">Jumlah + PPN (Rp)</th>' : ""}</tr></thead><tbody>
        ${kelompokRek(rekening, rows).map(([judulRek, isi]) => `${judulRek ? `<tr><td></td><td colspan="${kol - 1}"><b>${e(judulRek)}</b></td></tr>` : ""}
        ${isi.map((x) => `<tr><td class="tengah">${x._no}.</td><td>${eb(x.nama)}</td><td class="tengah">${rp(x.vol)}</td><td class="tengah">${e(x.satuan || "")}</td><td class="angka">${rp(x.harga)}</td><td class="angka">${rp(x.n.dpp)}</td>${adaPpn ? `<td class="angka">${x.n.ppn ? rp(x.n.ppn) + `<div class="kecil-ppn">${pctPpn(x.ppnTarif)}</div>` : "-"}</td><td class="angka">${rp(x.n.jml)}</td>` : ""}</tr>`).join("")}`).join("")}
        <tr><td colspan="5" class="tengah"><b>TOTAL</b></td><td class="angka"><b>${rp(tot("dpp"))}</b></td>${adaPpn ? `<td class="angka"><b>${rp(tot("ppn"))}</b></td><td class="angka"><b>${rp(tot("jml"))}</b></td>` : ""}</tr></tbody></table>`;
    };
    const tabelTermin = (p) => tabelBarang(p, itemAktif(p));
    const tabelKirim = (p, k) => tabelBarang(p, itemKirim(p, k));
    const kirimTeks = (p, k) => `termin ke-${e(p.termin)}${banyakKirim(p) ? ", pengiriman ke-" + k.ke : ""}`;
    const daftarTglKirim = (p) => kirimAktif(p).map((k) => tglAtauTitik(k.tanggal)).join("; ");
    const ol = (arr) => `<ol>${arr.map((x) => `<li>${x}</li>`).join("")}</ol>`;
    // daftar bernomor yang diselingi tabel: nomor di kolom sendiri (Word tidak bisa tabel di dalam daftar bernomor)
    const daftarNo = (rows) => `<table class="tanpa-garis daftar-no">${rows.map(([no, html]) => `<tr><td class="no-p">${no}</td><td>${html}</td></tr>`).join("")}</table>`;
    const barisRp = (arr) => `<table class="tanpa-garis rincian-rp">${arr.map(([a, b, tebal, garis]) => `<tr${tebal ? ' class="tebal"' : ""}><td style="width:170px">${a}</td><td style="width:40px">Rp.</td><td class="angka${garis ? " garis-atas" : ""}" style="width:130px">${b}</td></tr>`).join("")}</table>`;

    // daftar BA per pengiriman: "Nomor … Tanggal …" (lebih dari satu → bernomor)
    const daftarBa = (p, dok, tabel) => { const ks = kirimAktif(p), ke = banyakKirim(p);
      const s = ks.map((k) => tabel ? `Tanggal ${e(tglAtauTitik(k.tanggal || p.tanggal))}<br>No: ${noAtau(dok === "bapb" ? k.noBapb : k.noBasthp, p, dok, k.tanggal || p.tanggal, ke ? k.ke : 0)}`
        : `Nomor : ${noAtau(dok === "bapb" ? k.noBapb : k.noBasthp, p, dok, k.tanggal || p.tanggal, ke ? k.ke : 0)} Tanggal ${e(tglAtauTitik(k.tanggal || p.tanggal))}`);
      return s.length > 1 ? s.map((x, i) => `${i + 1}) ${x}`).join(tabel ? "<br>" : "; ") : s[0]; };

    /* Kepala kwitansi (format baru bendahara): Nama Sub : kode  nama sub-kegiatan | per rekening "Kode : … Rp …" + "Nama : …";
       kanan: Tahun Anggaran + Nomor (ruang kosong untuk nomor tulis tangan) */
    function rekKwitansi(p, x) {
      const rows = itemAktif(p).map((y) => Object.assign({ n: nilaiBaris(y.harga, y.vol, y.ppnTarif) }, y)), kd = daftarRekP(p);
      if (!kd) return [{ kode: p.rekKode || TITIK, nama: p.rekNama || TITIK, jml: x.b }];
      const grup = kelompokRek(p, rows);
      return kd.map((r) => { const g = grup.find(([j]) => j.startsWith(r.kode + " ")); return { kode: r.kode, nama: r.nama, jml: g ? g[1].reduce((s, y) => s + y.n.jml, 0) : 0 }; });
    }
    const kepalaKw = (p, x) => { const rk = rekKwitansi(p, x), n = 1 + rk.length * 2;
      return `<table class="tanpa-garis kw-kepala"><tr><td class="lbl-kw">Nama Sub</td><td class="tt-p">:</td><td class="kw-kode">${e(x.k.kode || "")}</td><td>${e(subTeks(x))}</td>
          <td class="kw-ta" rowspan="${n}">Tahun Anggaran ${T}<br>Nomor : ${p.noKwitansi ? e(p.noKwitansi) : '<span class="kw-isi-no"></span>'}</td></tr>
        ${rk.map((r) => `<tr><td class="lbl-kw">Kode</td><td class="tt-p">:</td><td class="kw-kode">${e(r.kode)}</td><td>Rp. ${r.jml ? rpStrip(r.jml) : "-"}</td></tr>
          <tr><td class="lbl-kw">Nama</td><td class="tt-p">:</td><td colspan="2">${e(r.nama)}</td></tr>`).join("")}</table>`; };
    // rincian pajak kwitansi: bila ada PPN → baris DPP & DPP Nilai Lain (11/12 × DPP, dasar PPN 12%) sebagai keterangan
    const rpKwitansi = (p, x) => { const dpp = itemAktif(p).filter((y) => Number(y.ppnTarif) > 0).reduce((s, y) => s + nilaiBaris(y.harga, y.vol, y.ppnTarif).dpp, 0), adaPpn = x.pj.some((t) => /ppn/i.test(t.nama) && t.jml);
      return [["<b>JUMLAH</b>", "<b>" + rpStrip(x.b) + "</b>", 1]].concat(adaPpn && dpp ? [["DPP", rpStrip(dpp)], ["DPP Nilai Lain", rpStrip(Math.round(dpp * 11 / 12))]] : [],
        x.pj.map((t) => [e(t.nama), rpStrip(t.jml)]), [["<b>Jumlah Diterima</b>", "<b>" + rpStrip(x.net) + "</b>", 1, 1]]); };

    const DOKUMEN = {      kwitansi: (p, x) => `<section class="lembar-cetak surat">${kopS()}
        ${kepalaKw(p, x)}
        <div class="kw-judul">KWITANSI</div>
        <table class="tanpa-garis kw-isi"><tr><td class="lbl-k">Sudah Terima dari</td><td class="tt-p">:</td><td>Bendahara Pengeluaran ${e(OPD)} Kabupaten ${e(KAB)}.</td></tr>
          <tr><td class="lbl-k">Banyaknya Uang</td><td class="tt-p">:</td><td><div class="kw-kotak"><b><i>${e(rupiahHuruf(x.b))}</i></b></div></td></tr>
          <tr><td class="lbl-k">Untuk Pembayaran</td><td class="tt-p">:</td><td>Biaya ${e(p.jenisBelanja || "")} Berupa : ${e(p.uraian || "")}, dengan Surat Pesanan Nomor ${spTeks(x)}, Melalui ${e(x.pny.nama || TITIK)} Sdr. ${e(x.pny.direktur || TITIK)}</td></tr></table>
        ${barisRp(rpKwitansi(p, x))}
        <p class="tengah" style="margin-top:14px">${ttdTahun(p)}</p><p>Lunas Bayar :</p>
        ${ttd([colPj(x.pa, "Mengetahui / Menyetujui,<br>Pengguna Anggaran"), colPj(x.bend, "<br>Bendahara Pengeluaran"), colPj(x.pptk, "<br>PPTK"), colPny(x, "Yang Menerima,<br>" + e(x.pny.nama || ""))], "ttd-kecil")}</section>`,

      sp: (p, x) => `<section class="lembar-cetak surat">${kopS()}
        ${judul("SURAT PESANAN", noAtau(p.noSpTermin, p, "sp", tglSp(p)))}
        <p>Yang bertanda tangan di bawah ini:</p>
        ${pihak(1, [["Nama", e(x.pptk.nama || TITIK)], ["Jabatan", e(x.pptk.jabatan || "") + " selaku Pejabat Pelaksana Teknis Kegiatan (PPTK)"], ["Alamat", e(ALAMAT)]], "PPTK")}
        ${pihak(2, rowsPny(x), "PENYEDIA")}
        <p>Berdasarkan Surat Pesanan${/^EP-/i.test(x.c.noSp || "") ? " Katalog Elektronik" : ""} Nomor ${e(x.c.noSp || TITIK)} tanggal ${e(tglAtauTitik(x.c.tglSp))}${adTeks(x)} yang ditandatangani oleh ${x.ppkKom.peran === "PPK" ? "Pejabat Pembuat Komitmen" : "Pengguna Anggaran selaku Pejabat Pembuat Komitmen"}, PPTK selaku pelaksana kegiatan meminta PENYEDIA mengirimkan barang untuk termin ke-${e(p.termin)} dengan ketentuan sebagai berikut:</p>
        ${daftarNo([["1.", "Rincian barang"]])}${tabelTermin(p)}<p class="masuk">Harga sudah termasuk pajak dan biaya lain.</p>
        <table class="tanpa-garis daftar-no">${[["2.", "Tanggal penyerahan barang", e(daftarTglKirim(p))], ["3.", "Kode Rekening Sub Kegiatan", e(x.k.kode || TITIK)], ["4.", "Sub Kegiatan", e(subTeks(x))],
          ["5.", "Kode Rekening Belanja", e(p.rekKode || TITIK)], ["6.", "Uraian Belanja", e(p.uraian || "")]].map(([a, b, c]) => `<tr><td class="no-p">${a}</td><td class="lbl-sp">${b}</td><td class="tt-p">:</td><td>${c}</td></tr>`).join("")}
          <tr><td class="no-p">7.</td><td colspan="3">Barang yang tidak sesuai dengan pesanan tidak diterima dan tidak dibayar.</td></tr>
          <tr><td class="no-p">8.</td><td colspan="3">Pembayaran dilakukan setelah barang diperiksa dan diserahterimakan dalam jumlah yang sesuai dan keadaan baik.</td></tr></table>
        <p>Demikian Surat Pesanan ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.</p>
        <p class="kanan kecil-ttd">${e(KOTA)}, ${p.tglSpTermin ? e(tglPanjang(p.tglSpTermin)) : "........ " + BULAN[new Date(tglSp(p) + "T00:00:00").getMonth()] + " " + String(tglSp(p)).slice(0, 4)}</p>
        ${ttd([colPny(x, "PENYEDIA<br>" + e(x.pny.nama || "")), colPj(x.ppkKom, "Menyetujui,<br>" + (x.ppkKom.peran === "PPK" ? "Pejabat Pembuat Komitmen" : "Pengguna Anggaran selaku PPK")), colPj(x.pptk, "<br>PPTK")])}</section>`,

      bapb: (p, x, k) => {
        k = k || kirimAktif(p)[0]; const tgl = k.tanggal || p.tanggal, ke = banyakKirim(p) ? k.ke : 0;
        const v = p.bapbTtd || "ppkPptk", lama = v === "lama";
        const paRows = [["Nama", e(x.ppkKom.nama || TITIK)], ["Jabatan", x.ppkKom.peran === "PPK" ? "Pejabat Pembuat Komitmen" : "Pengguna Anggaran selaku Pejabat Pembuat Komitmen"], ["Alamat", e(ALAMAT)]];
        const pbRows = [["Nama", e(x.pb.nama || TITIK)], ["Jabatan", e(x.pb.jabatan || "Pengurus Barang Pengguna " + SING + " " + KAB)], ["Alamat", e(ALAMAT)]];
        const dasar = `Surat Pesanan Nomor ${spTeks(x)}${adTeks(x)} tentang ${e(p.jenisBelanja || "")} “${e(p.uraian || "")}” pada Sub Kegiatan ${e(subTeks(x))}`;
        return `<section class="lembar-cetak surat">${kopS()}
        ${judul("BERITA ACARA PEMERIKSAAN BARANG", noAtau(k.noBapb, p, "bapb", tgl, ke))}
        <p>Pada hari ini ${e(hariTgl(tgl))}, kami yang bertanda tangan di bawah ini:</p>
        ${lama ? pihak(1, rowsPny(x), "PIHAK PERTAMA") + pihak(2, pbRows, "PIHAK KEDUA") : pihak(0, paRows, "PIHAK KESATU") + "<div style=\"height:6px\"></div>" + pihak(0, rowsPny(x), "PIHAK KEDUA")}
        ${lama ? `<p>Sehubungan dengan ${dasar}, Pihak Pertama dan Pihak Kedua sepakat melakukan pemeriksaan barang ${kirimTeks(p, k)} yang telah dikirim oleh Pihak Pertama dengan rincian sebagai berikut:</p>
          ${daftarNo([["1.", "PIHAK PERTAMA menyerahkan berupa barang kepada PIHAK KEDUA dengan uraian sebagai berikut:"]])}${tabelKirim(p, k)}${daftarNo([["2.", "Setelah PIHAK KEDUA melakukan pemeriksaan barang dengan saksama, kemudian menyimpulkan bahwa barang diserahterimakan oleh penyedia dalam kondisi baik, lengkap dan sesuai dengan ketentuan yang termuat dalam surat pesanan tersebut dan peraturan yang berlaku."]])}`
          : `<p>Berdasarkan Surat Pesanan Nomor: ${spTeks(x)}${adTeks(x)} tentang ${e(p.uraian || p.jenisBelanja || "")} pada Sub Kegiatan ${e(subTeks(x))}, PIHAK KESATU telah melakukan pemeriksaan atas barang yang dikirim oleh PIHAK KEDUA${banyakKirim(p) ? " (pengiriman ke-" + k.ke + ")" : ""}.</p>
          <p>PIHAK KEDUA menyerahkan barang kepada PIHAK KESATU untuk diperiksa, dengan uraian sebagai berikut:</p>${tabelKirim(p, k)}
          <p>Setelah PIHAK KESATU${v === "ppkPptk" ? ", dibantu oleh Pejabat Pelaksana Teknis Kegiatan (PPTK)," : ""} memeriksa barang tersebut, jumlah dan spesifikasinya sesuai dengan Surat Pesanan, dalam kondisi baik dan lengkap, sehingga dapat dilanjutkan dengan serah terima hasil pekerjaan.</p>`}
        <p>Demikian berita acara ini kami buat dengan sebenarnya dan untuk dapat dipergunakan sebagaimana mestinya.</p>
        <p class="kanan kecil-ttd">${e(KOTA)}, tanggal seperti tersebut di atas</p>
        ${lama ? ttd([colPj(x.pptk, "Mengetahui,<br>PPTK"), colPj(x.pb, "PIHAK KEDUA<br>Pengurus Barang Pengguna"), colPny(x, "PIHAK PERTAMA<br>" + e(x.pny.nama || ""))])
          : ttd(v === "ppkPptk" ? [colPj(x.ppkKom, "PIHAK KESATU<br>" + (x.ppkKom.peran === "PPK" ? "Pejabat Pembuat Komitmen" : "Pengguna Anggaran selaku PPK")), colPj(x.pptk, "Membantu pemeriksaan,<br>PPTK"), colPny(x, "PIHAK KEDUA<br>" + e(x.pny.nama || ""))]
            : [colPj(x.ppkKom, "PIHAK KESATU<br>" + (x.ppkKom.peran === "PPK" ? "Pejabat Pembuat Komitmen" : "Pengguna Anggaran selaku PPK")), colPny(x, "PIHAK KEDUA<br>" + e(x.pny.nama || ""))])}</section>`;
      },

      basthp: (p, x, k) => { k = k || kirimAktif(p)[0]; const tgl = k.tanggal || p.tanggal, ke = banyakKirim(p) ? k.ke : 0;
        return `<section class="lembar-cetak surat">${kopS()}
        ${judul("BERITA ACARA SERAH TERIMA HASIL PEKERJAAN", noAtau(k.noBasthp, p, "basthp", tgl, ke))}
        <p>Pada hari ini ${e(hariTgl(tgl))}, kami yang bertanda tangan di bawah ini:</p>
        ${pihak(1, [["Nama", e(x.pa.nama || TITIK)], ["Jabatan", e(jabPa(x)) + " selaku Pengguna Anggaran"], ["Alamat", e(ALAMAT)]], "PIHAK KESATU")}
        ${pihak(2, rowsPny(x), "PIHAK KEDUA")}
        <p>Berdasarkan Surat Pesanan ${e(p.jenisBelanja || "")} “${e(p.uraian || "")}” Sub Kegiatan ${e(subTeks(x))} Nomor ${spTeks(x)}${adTeks(x)}, kedua belah pihak sepakat mengadakan serah terima hasil pekerjaan ${kirimTeks(p, k)} dengan penjelasan sebagai berikut:</p>
        ${daftarNo([["1.", "PIHAK KEDUA menyerahkan kepada PIHAK KESATU berupa barang dengan uraian sebagai berikut:"]])}${tabelKirim(p, k)}${daftarNo([["2.", "PIHAK KESATU telah menerima penyerahan barang tersebut di atas dalam keadaan baik, baru, berfungsi dan sesuai spesifikasi."]])}
        <p>Demikian Berita Acara Serah Terima ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.</p>
        ${ttd([colPny(x, "PIHAK KEDUA<br>" + e(x.pny.nama || "")), colPj(x.pa, "PIHAK KESATU<br>" + App.jabatanHtml(jabPa(x), 40))])}</section>`; },

      bap: (p, x) => {
        const sd = x.l + x.b, pjK = totPajak(p, x.nil), pjL = totPajak(p, x.l), pjB = totPajak(p, x.b), pjS = totPajak(p, sd), namaPj = (p.pajak || []).map((t) => t.nama).join(" dan ") || "Pajak";
        const rek = [["Nilai Kontrak", x.nil, pjK], ["Pembayaran s.d. BAP yang lalu", x.l, pjL], ["Pembayaran BAP ini", x.b, pjB], ["Total Pembayaran s.d. BAP ini", sd, pjS], ["Sisa Kontrak", x.nil - sd, pjK - pjS]];
        return `<section class="lembar-cetak surat">${kopS()}
        ${judul("BERITA ACARA PEMBAYARAN", noAtau(p.noBap, p, "bap"))}
        ${daftarNo([["I.", `Pada hari ini ${e(hariTgl(p.tanggal))}, kami yang bertanda tangan di bawah ini:`]])}
        <div class="masuk">${pihak(1, [["Nama", e(x.pa.nama || TITIK)], ["Jabatan", e(jabPa(x))], ["Alamat", e(ALAMAT)]], "PIHAK KESATU")}${pihak(2, rowsPny(x), "PIHAK KEDUA")}</div>
        ${daftarNo([["II.", "Berdasarkan:"]])}
        <table class="tanpa-garis data-abjad masuk">${[["DPA", e(SING + " Kabupaten " + KAB) + (dpaNoOf(p) ? " Nomor " + e(dpaNoOf(p)) + " Tanggal " + e(tglAtauTitik(dpaTglOf(p))) : "")], ["Pekerjaan", e(p.uraian || "") + " Sub Kegiatan " + e(subTeks(x))], ["Nomor SP", e(x.c.noSp || TITIK) + (x.c.noAdendum ? " / Adendum " + e(x.c.noAdendum) : "")], ["Tanggal SP", e(tglAtauTitik(x.c.tglSp))], ["Nilai Pekerjaan", "Rp. " + rpStrip(x.nil)], ["Pelaksana", e(x.pny.nama || TITIK)], ["NPWP", e(x.pny.npwp || TITIK)]].map(([a, b], i) => `<tr><td class="no-p">${"abcdefg"[i]}.</td><td class="lbl-p">${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`).join("")}</table>
        ${daftarNo([["III.", `Berita Acara Serah Terima Hasil Pekerjaan ${daftarBa(p, "basthp")}`],
          ["IV.", `Berdasarkan Surat Pesanan tersebut di atas, maka kepada PIHAK KEDUA dapat dibayarkan sebesar ${x.nil ? persen(x.b / x.nil * 100) : "...%"} dari nilai sebesar Rp. ${rpStrip(x.nil)} = Rp. ${rpStrip(x.b)} (<i>${e(rupiahHuruf(x.b))}</i>), dengan rincian sebagai berikut:`]])}
        <table class="tanpa-garis rincian-rp masuk">${[["a.", "Nilai Pekerjaan BAP sampai dengan sekarang", rpStrip(sd)], ["b.", "Nilai Pekerjaan BAP s.d. yang lalu", rpStrip(x.l)], ["c.", "Nilai Pekerjaan BAP ini", rpStrip(x.b)], ["d.", "Pengembalian Uang Muka", "-"], ["e.", "Jumlah Fisik BAP ini", rpStrip(x.b)]].concat(x.pj.map((t, i) => ["fghijk"[i] + ".", e(t.nama), rpStrip(t.jml)]))
          .map(([a, b, c]) => `<tr><td class="no-p">${a}</td><td>${b}</td><td>Rp.</td><td class="angka">${c}</td></tr>`).join("")}<tr class="tebal"><td></td><td>Jumlah Pembayaran BAP ini</td><td>Rp.</td><td class="angka garis-atas">${rpStrip(x.net)}</td></tr></table>
        ${daftarNo([["V.", "REKAPITULASI PEMBAYARAN KONTRAK"]])}
        <table class="tabel-surat"><thead><tr><th style="width:6%">No</th><th>Uraian</th><th style="width:20%">Jumlah Fisik Pekerjaan (Rp)</th><th style="width:18%">${e(namaPj)} (Rp)</th><th style="width:20%">Jumlah (Rp)</th></tr></thead>
          <tbody>${rek.map(([a, f, t], i) => `<tr><td class="tengah">${i + 1}</td><td>${a}</td><td class="angka">${rpStrip(f).replace(",-", "")}</td><td class="angka">${rpStrip(t).replace(",-", "")}</td><td class="angka">${rpStrip(f - t).replace(",-", "")}</td></tr>`).join("")}</tbody></table>
        ${daftarNo([["VI.", `Pembayaran tersebut di atas dilakukan melalui dana APBD Tahun Anggaran ${T} pada DPA ${e(OPD)} Kabupaten ${e(KAB)} kepada yang berhak yaitu <b>${e(x.pny.nama || TITIK)} ${e(x.pny.bank || "")} Nomor Rekening ${e(x.pny.rekening || TITIK)} a.n. ${e(x.pny.atasNama || x.pny.direktur || TITIK)}</b>.`]])}
        <p class="kanan kecil-ttd">${e(KOTA)}, tanggal seperti tersebut di atas</p>
        ${ttd([colPny(x, "PIHAK KEDUA<br>" + e(x.pny.nama || "")), colPj(x.pa, "PIHAK KESATU<br>" + App.jabatanHtml(jabPa(x), 40))])}</section>`;
      },

      sptj: (p, x) => `<section class="lembar-cetak surat">${kopS()}
        ${judul("SURAT PERNYATAAN TANGGUNG JAWAB PENGGUNA ANGGARAN", String(p.noSptj || "").trim() || NO_SPTJ())}
        <p>Yang bertanda tangan di bawah ini:</p>
        ${pihak(0, [["Nama", e(x.pa.nama || TITIK)], ["NIP", e(x.pa.nip || TITIK)], ["Jabatan", "Pengguna Anggaran " + e(OPD) + " Kabupaten " + e(KAB)]])}
        <p>Dengan ini menyatakan bahwa saya bertanggung jawab sepenuhnya terhadap Pelaksanaan dan Keuangan atas pekerjaan ${e(p.jenisBelanja || "")} berupa “${e(p.uraian || "")}” Termin ke-${e(p.termin)} Sub Kegiatan <i>${e(subTeks(x))}</i> di lingkungan ${e(OPD)} Kabupaten ${e(KAB)} DPA Tahun ${T}.</p>
        <p>Demikian Pernyataan ini dibuat untuk melengkapi persyaratan pengajuan permohonan dana pekerjaan tersebut di atas.</p>
        ${ttd([null, colPj(x.pa, ttdTahun(p) + "<br>PENGGUNA ANGGARAN")])}</section>`,

      sptjm: (p, x) => {
        const bln = p.tglSurat ? BULAN[new Date(p.tglSurat + "T00:00:00").getMonth()] + " " + String(p.tglSurat).slice(0, 4) : "............ " + T, apa = `${e(p.jenisBelanja || "")} berupa “${e(p.uraian || "")}” Sub Kegiatan ${e(subTeks(x))}`;
        return `<section class="lembar-cetak surat">${kopS()}
        ${judul("SURAT PERNYATAAN TANGGUNG JAWAB MUTLAK", e(String(p.noSptjm || "").trim() || NO_SPTJM()))}
        <p>Yang bertanda tangan di bawah ini:</p>
        ${pihak(0, [["Nama", e(x.pa.nama || TITIK)], ["NIP", e(x.pa.nip || TITIK)], ["Jabatan", "Pengguna Anggaran " + e(OPD) + " Kabupaten " + e(KAB)]])}
        <p>Menyatakan dengan sesungguhnya bahwa:</p>
        ${ol([`Perhitungan yang terdapat pada daftar Pembayaran ${apa} Termin ke-${e(p.termin)} Bulan ${bln} sebesar Rp. ${rpStrip(x.b)} (<i>${e(rupiahHuruf(x.b))}</i>) pada ${e(OPD)} Kabupaten ${e(KAB)} adalah benar.`,
          `Apabila dikemudian hari terdapat kelebihan atas Pembayaran ${apa} di ${e(OPD)} Kabupaten ${e(KAB)}, kami bersedia menyetor kelebihan tersebut ke Kas Daerah.`,
          `Seluruh dokumen yang disampaikan sebagai lampiran pengajuan pencairan dana adalah benar menjadi tanggung jawab kami, dan sudah tersimpan dalam pengarsipan OPD (${e(OPD)} Kabupaten ${e(KAB)}) baik secara hukum maupun administrasi.`])}
        <p>Demikian pernyataan ini kami buat dengan sebenarnya.</p>
        ${ttd([null, colPj(x.pa, ttdTahun(p) + "<br>PENGGUNA ANGGARAN")])}</section>`;
      },

      fisik: (p, x) => {
        const sd = x.l + x.b;
        return `<section class="lembar-cetak surat">${kopS()}
        ${judul("SURAT PERNYATAAN TANGGUNG JAWAB<br>FISIK DAN KEUANGAN", null).replace('class="judul-surat"', 'class="judul-surat" style="text-decoration:none"')}
        <p>Yang bertanda tangan di bawah ini:</p>
        ${pihak(1, [["Nama", "<b>" + e(x.pa.nama || TITIK) + "</b>"], ["Jabatan", "Pengguna Anggaran"], ["Alamat", e(SING) + " " + e(ALAMAT)]], "PIHAK KESATU")}
        ${pihak(2, [["Nama", "<b>" + e(x.pny.direktur || TITIK) + "</b>"], ["Jabatan", e((x.pny.jabatan || "Pimpinan") + " " + (x.pny.nama || ""))], ["Alamat", e(x.pny.alamat || TITIK)]], "PIHAK KEDUA")}
        <p>Berdasarkan:</p>
        ${ol([`DPA-SKPD Nomor : ${e(dpaNoOf(p) || TITIK)} Tanggal ${e(tglAtauTitik(dpaTglOf(p)))}.`, `${e(x.k.kode || "")} Sub Kegiatan ${e(subTeks(x))} Pekerjaan ${e(p.uraian || "")}.`,
          `Surat Pesanan Nomor : ${spTeks(x)}. Nilai Pesanan Rp. ${rpStrip(x.c.noAdendum && x.c.nilaiAwal ? x.c.nilaiAwal : x.nil)} (${e(rupiahHuruf(x.c.noAdendum && x.c.nilaiAwal ? x.c.nilaiAwal : x.nil))}).`,
          x.c.noAdendum ? `Adendum Nomor : ${e(x.c.noAdendum)} Tanggal ${e(tglAtauTitik(x.c.tglAdendum))} Nilai Adendum Rp. ${rpStrip(x.nil)} (${e(rupiahHuruf(x.nil))}).` : "Adendum Nomor Kontrak : ........ Tanggal ........ Nilai Adendum Rp. ........",
          `Berita Acara Pembayaran Nomor : ${noAtau(p.noBap, p, "bap")} Tanggal ${e(tglAtauTitik(p.tanggal))}.`,
          `Laporan kemajuan pelaksanaan pekerjaan barang : ${x.nil ? persen(sd / x.nil * 100) : "....%"} tanggal ${e(tglAtauTitik(p.tanggal))}.`])}
        <p>Menyatakan bahwa:</p>
        ${ol([`PIHAK KESATU dan PIHAK KEDUA bertanggung jawab sepenuhnya atas fisik dan keuangan yang ditagihkan sesuai dengan termin sebagaimana diatur dalam surat pesanan Nomor : ${spTeks(x)}.`,
          "Apabila dikemudian hari terjadi kerugian daerah berdasarkan temuan pihak APIP (Inspektorat) / BPK maka bersedia mengembalikan kerugian daerah atas temuan tersebut.",
          "Pernyataan ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya."])}
        ${ttd([colPny(x, "<br>PIHAK KEDUA<br>" + e(x.pny.nama || "")), colPj(x.pa, ttdTahun(p) + "<br>PIHAK KESATU<br>" + App.jabatanHtml(jabPa(x), 40))])}</section>`;
      },

      ringkas: (p, x) => {
        const items = (x.c.rincian || []).map((r, i) => ({ _i: i, nama: r.nama, vol: r.jumlah, satuan: r.satuan, harga: r.harga, ppnTarif: ppnDariKontrak(x.c, i) })).filter((r) => Number(r.vol));   // seluruh kontrak, bukan hanya termin ini; barang yang dikeluarkan lewat adendum (volume 0) tidak ditulis
        const waktu = String(x.c.waktu || "").replace(/^s\.?\s*d\.?\s*/i, "").replace(/\b(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu),\s*/gi, "").trim();
        return `<section class="lembar-cetak surat">${kopS()}
        ${judul("RINGKASAN KONTRAK", null)}
        <p>Untuk kegiatan yang dananya berasal dari APBD:</p>
        <table class="tanpa-garis data-abjad">${[["Nomor dan tanggal DPA", e(dpaNoOf(p) || TITIK) + " Tanggal " + e(tglAtauTitik(dpaTglOf(p)))], ["Kode dan Nama Sub Kegiatan", e(x.k.kode || "") + " " + e(subTeks(x))], ["Kode dan Nama Rekening Belanja", e(rekTeks(p) || TITIK)],
          ["Nomor dan Tanggal SP / Kontrak", spTeks(x) + (x.c.noAdendum ? "<br>Adendum " + e(x.c.noAdendum) + (x.c.tglAdendum ? " Tanggal " + e(tglPanjang(x.c.tglAdendum)) : "") : "")], ["Nama Perusahaan", e(x.pny.nama || TITIK)], ["NPWP Perusahaan", e(x.pny.npwp || TITIK)],
          ["Alamat Perusahaan", e(x.pny.alamat || TITIK)], ["Nilai SP / Kontrak", "Rp. " + rpStrip(x.nil)], ["Uraian dan volume pekerjaan", ""]].map(([a, b], i) => `<tr><td class="no-p">${i + 1}.</td><td class="lbl-r">${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`).join("")}</table>
        ${tabelBarang(p, items, true)}
        <table class="tanpa-garis data-abjad">${[["Cara pembayaran", `SP2D LS melalui Badan Keuangan Daerah Kabupaten ${e(KAB)} kepada ${e(x.pny.bank || TITIK)} Nomor Rekening ${e(x.pny.rekening || TITIK)} a.n. <b>${e(x.pny.atasNama || x.pny.direktur || TITIK)}</b>`],
          ["Jangka Waktu Pelaksanaan", e(tglAtauTitik(x.c.tglSp)) + (waktu ? " s.d. " + e(waktu) : "")], ["Tanggal Penyelesaian Pekerjaan", e(waktu || TITIK)], ["Jangka waktu pemeliharaan", "-"],
          ["Ketentuan Sanksi", `1/1000 (satu perseribu) dari Rp. ${rpStrip(x.nil)} dan setinggi-tingginya 5% (lima persen) untuk setiap hari keterlambatan.`]].map(([a, b], i) => `<tr><td class="no-p">${i + 10}.</td><td class="lbl-r">${a}</td><td class="tt-p">:</td><td>${b}</td></tr>`).join("")}</table>
        ${ttd([null, colPj(x.pa, ttdLokasi(p) + "<br>" + App.jabatanHtml(jabPa(x), 40))])}</section>`;
      },

      lengkap: (p, x) => {
        const baris = [["Surat Perjanjian / Surat Perintah Kerja / Surat Pesanan", `Tanggal ${e(tglAtauTitik(x.c.tglSp))}<br>No: ${e(x.c.noSp || TITIK)}`],
          ["Berita Acara Pemeriksaan Barang", daftarBa(p, "bapb", 1)], ["Berita Acara Serah Terima Hasil Pekerjaan", daftarBa(p, "basthp", 1)],
          ["Berita Acara Pembayaran", `Tanggal ${e(tglAtauTitik(p.tanggal))}<br>No: ${noAtau(p.noBap, p, "bap")}`], ["Kwitansi Bermaterai", ""]];
        return `<section class="lembar-cetak surat">${kopS()}
        ${judul("SURAT PERNYATAAN TANGGUNG JAWAB MUTLAK<br>ATAS KELENGKAPAN SPM-LS", null).replace('class="judul-surat"', 'class="judul-surat" style="text-decoration:none"')}
        <p>Kami yang bertanda tangan di bawah ini:</p>
        ${pihak(1, [["Nama", "<b>" + e(x.pa.nama || TITIK) + "</b>"], ["NIP", e(x.pa.nip || TITIK)], ["Jabatan", e(jabPa(x))]])}
        ${pihak(2, [["Nama", "<b>" + e(x.ppkSkpd.nama || TITIK) + "</b>"], ["NIP", e(x.ppkSkpd.nip || TITIK)], ["Jabatan", e(x.ppkSkpd.jabatan || "PPK " + SING + " Kabupaten " + KAB)]])}
        <p>Dengan ini menyatakan bahwa dokumentasi administrasi yang terdiri dari:</p>
        <table class="tabel-surat"><thead><tr><th style="width:6%">No.</th><th style="width:30%">Jenis administrasi</th><th>Tanggal dan Nomor</th><th style="width:12%">Uraian Ada / Tidak Ada</th><th style="width:14%">Keterangan Lengkap / Tidak Lengkap</th></tr></thead>
          <tbody>${baris.map(([a, b], i) => `<tr><td class="tengah">${i + 1}.</td><td>${a}</td><td>${b}</td><td class="tengah">Ada</td><td class="tengah">Lengkap</td></tr>`).join("")}</tbody></table>
        <p>yang menjadi persyaratan penerbitan SPM-LS ${e(p.uraian || "")} Termin ke-${e(p.termin)} Sub Kegiatan ${e(subTeks(x))} untuk penarikan senilai Rp. ${rpStrip(x.b)} ini sudah lengkap dan sah sesuai dengan peraturan perundang-undangan yang berlaku dan sudah tersimpan dalam pengarsipan OPD ${e(SING)} serta kami bertanggung jawab sepenuhnya atas pernyataan ini. Demikian pernyataan ini kami buat dengan sebenarnya.</p>
        ${ttd([colPj(x.pa, "<br>" + App.jabatanHtml(jabPa(x), 40)), colPj(x.ppkSkpd, ttdTahun(p) + "<br>Pejabat Penatausahaan Keuangan")])}</section>`;
      },

      data: (p, x) => `<section class="lembar-cetak surat lanskap">${kopS()}
        ${judul("SURAT PENGANTAR", e(String(p.noDataKontrak || "").trim() || NO_DK(p)))}
        <p class="tengah"><b>DATA KONTRAK</b></p>
        <table class="tabel-surat"><thead><tr><th rowspan="2" style="width:3%">NO</th><th rowspan="2" style="width:12%">PROGRAM (1)</th><th rowspan="2" style="width:11%">KEGIATAN (2)</th><th rowspan="2" style="width:13%">SUB KEGIATAN (3)</th><th rowspan="2" style="width:10%">URAIAN (4)</th><th colspan="3">KONTRAK / SPK</th><th rowspan="2" style="width:10%">PENCAIRAN SAAT INI (8)</th></tr>
          <tr><th style="width:15%">NO KONTRAK / SP / TANGGAL KONTRAK (5)</th><th style="width:16%">DATA PERUSAHAAN (6)</th><th style="width:10%">NILAI KONTRAK (7)</th></tr></thead>
          <tbody><tr><td class="tengah">1</td><td>${e(p.program || "")}</td><td>${e(p.kegiatanNama || "")}</td><td>${e(subTeks(x))}</td><td>${e(p.uraian || "")} Termin ke-${e(p.termin)}</td><td>${e(x.c.noSp || TITIK)}<br>Tanggal ${e(tglAtauTitik(x.c.tglSp))}${x.c.noAdendum ? "<br>Adendum " + e(x.c.noAdendum) : ""}</td>
            <td>${[x.pny.nama, x.pny.alamat, x.pny.direktur, x.pny.npwp, x.pny.bank, x.pny.atasNama, x.pny.rekening].filter(Boolean).map((v) => "- " + e(v)).join("<br>")}</td><td class="angka">Rp. ${rp(x.nil)}</td><td class="angka">Rp. ${rp(x.b)}</td></tr></tbody></table>
        ${ttd([null, null, colPj(x.pa, ttdTahun(p) + "<br>" + App.jabatanHtml(jabPa(x), 48))])}</section>`,
    };

    function periksa(p, x) {
      const a = [];
      if (!x.c.id) return ["Kontrak / SP untuk pencairan ini sudah tidak ada (terhapus). Berkas tidak bisa dibuat."];
      if (!(p.items || []).length) a.push('Kontrak belum punya rincian barang. Isi di menu <a href="#/spj-kontrak">Kontrak & Pencairan</a> (klik baris kontraknya), lalu buat pencairan baru.');
      else if (!itemAktif(p).length) a.push("<b>Volume belum diisi.</b> Isi volume tiap pengiriman di bagian 3.");
      (p.items || []).forEach((it, i) => { const sisa = (Number(it.volKontrak) || 0) - volLain(p, i); if (Number(it.vol) > sisa) a.push(`Volume <b>${e(it.nama.split("\n")[0])}</b> (${rp(it.vol)}) melebihi sisa kontrak (${rp(sisa)}).`); });
      const kc = P.cekSp(Object.assign({}, x.c, { nilai: x.nil }));
      if ((p.items || []).length && kc.masalah.length) a.push(`<b>Rincian barang kontrak belum cocok dengan nilai kontraknya</b>${kc.cocok ? "" : ` (barang + PPN Rp ${rp(kc.hitung)}, nilai kontrak Rp ${rp(kc.nilai)}, selisih Rp ${rp(Math.abs(kc.selisih))})`}: ${e(kc.masalah.join("; "))}. Ringkasan Kontrak ikut tidak cocok. Upload ulang PDF ${x.c.noAdendum ? "adendum" : "SP"}-nya di menu <a href="#/kontrak-ekatalog">Kontrak e-Katalog</a>.`);
      if (x.nil && x.l + x.b > x.nil) a.push(`Jumlah pencairan s.d. termin ini (Rp ${rp(x.l + x.b)}) <b>melebihi nilai kontrak</b> (Rp ${rp(x.nil)}).`);
      if (Number(p.termin) > 1 && !cairKontrak(p.kontrak).some((y) => y.id !== p.id && Number(y.termin) < Number(p.termin)) && !(p.laluManual === 0 || p.laluManual))
        a.push(`Termin sebelumnya belum tercatat di aplikasi. Isi <b>Nilai dibayar s.d. termin lalu</b> supaya BA Pembayaran benar.`);
      const kurangPny = [["direktur", "nama pimpinan"], ["alamat", "alamat"], ["npwp", "NPWP"], ["bank", "bank"], ["rekening", "nomor rekening"]].filter(([k]) => !x.pny[k]).map((y) => y[1]);
      if (!x.pny.nama) a.push('Penyedia kontrak ini belum dipilih (menu <a href="#/spj-kontrak">Kontrak & Pencairan</a>).');
      else if (kurangPny.length) a.push(`Data penyedia <b>${e(x.pny.nama)}</b> belum lengkap: ${kurangPny.join(", ")} (menu <a href="#/spj-penyedia">Penyedia</a>).`);
      const kurangPj = [[x.pa, "Pengguna Anggaran"], [x.pptk, "PPTK sub-kegiatan ini"], [x.bend, "Bendahara Pengeluaran"]].concat(dokAktif("lengkap") ? [[x.ppkSkpd, "PPK-SKPD (Penatausahaan Keuangan)"]] : [], dokAktif("bapb") && (p.bapbTtd || "ppkPptk") === "lama" ? [[x.pb, "Pengurus Barang"]] : []).filter(([o]) => !o.nama).map((y) => y[1]);
      if (kurangPj.length) a.push(`Penandatangan belum ada: ${kurangPj.join(", ")} (menu <a href="#/spj-penandatangan">Penandatangan</a>).`);
      if (!p.rekKode) a.push("Kode rekening belanja belum diisi.");
      const bd = bedaRek(p), ragu = (p.items || []).filter((y, i) => Number(y.vol) > 0 && ["periksa", "tidak"].includes(rekBarang(x.c, i, y.nama).status)).length;
      if (bd.kurang.length || bd.lebih.length) a.push("<b>Rekening di SPJ ini berbeda dengan rekening barangnya.</b> Lihat bagian 2, tombol <b>Samakan rekening SPJ dengan barangnya</b>.");
      if (ragu) a.push(`${ragu} barang belum pasti rekeningnya (⚠ / ❓). Admin memeriksanya lewat tombol <b>🔗 Cocokkan SP – DPA</b> di bagian 2.`);
      if (p.status === "Sudah cair" && !p.tglCair) a.push('Status <b>Sudah cair</b> tetapi <b>Tanggal SP2D</b> belum diisi — pencairan ini belum masuk <a href="#/spj-laporan">Laporan SPJ Bulanan</a>.');
      if (!dpaNoOf(p)) a.push('Nomor DPA belum ada (dipakai di BA Pembayaran, Pernyataan Fisik & Keuangan, dan Ringkasan Kontrak). Upload Rekap Belanja DPA di <a href="#/impor">Pusat Upload</a>, atau ketik di bagian 2.');
      if (!(p.pajak || []).length) a.push("Pajak belum diisi. Bila memang tanpa potongan pajak, abaikan.");
      if (!p.noBerkas) a.push("<b>Nomor berkas</b> belum diisi (bagian 1), jadi nomor surat dicetak titik-titik. Cukup isi sekali di pencairan pertama bidang ini — pencairan berikutnya otomatis +1.");
      const tanpaTgl = kirimDari(p).map((k, i) => (!k.tanggal ? i + 1 : 0)).filter(Boolean);
      if (tanpaTgl.length) a.push(`Tanggal pengiriman ke-${tanpaTgl.join(", ")} belum diisi.`);
      return a.length ? a : ["Semua isian sudah lengkap."];
    }

    function gambarDetail(p) {
      // lengkapi otomatis: rekening dari DPA (SIPD) dan tarif PPN per barang dari kontrak
      if (bisaTulis) {
        let ubah = false;
        const c0 = cariKontrak(p.kontrak);
        // rincian barang kontrak baru masuk belakangan (mis. SP awal di-upload setelah adendum) → isi barang pencairan ini;
        // volume kontrak mengikuti kontrak terakhir (adendum)
        const R0 = (c0 && c0.rincian) || [], nm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
        if (R0.length && !(p.items || []).length) {
          p.items = R0.map((x, i) => ({ nama: x.nama || "", satuan: x.satuan || "", harga: Number(x.harga) || 0, ppnTarif: ppnDariKontrak(c0, i), vol: 0, volKontrak: Number(x.jumlah) || 0 }));
          (p.kirim || []).forEach((k) => (k.vol = p.items.map((_, i) => Number((k.vol || [])[i]) || 0)));
          if (p.uraian === c0.paket) p.rekKode = "";   // uraian & rekening dicocokkan ulang dari barang
          ubah = true;
        } else if (R0.length) (p.items || []).forEach((it, i) => { const r = R0.find((y) => nm(y.nama) === nm(it.nama)) || R0[i]; if (r && Number(r.jumlah) !== Number(it.volKontrak)) { it.volKontrak = Number(r.jumlah) || 0; ubah = true; } });
        if (susunItem(p, c0)) ubah = true;
        // draf mengikuti kontrak terakhir: tarif PPN dan satuan yang dulu salah terbaca dibetulkan
        if (c0 && (p.status || "Draf") === "Draf") (p.items || []).forEach((it) => { const j = R0.findIndex((y) => nm(y.nama) === nm(it.nama)); if (j < 0) return;
          const t = ppnDariKontrak(c0, j), s = R0[j].satuan || ""; if (it.ppnTarif != null && Number(it.ppnTarif) !== t) { it.ppnTarif = t; ubah = true; } if (/^\(/.test(it.satuan || "") && s && s !== it.satuan) { it.satuan = s; ubah = true; } });
        if (c0 && !p.rekKode) { const r = rekGabung(c0); if (r.kode) { p.rekKode = r.kode; p.rekNama = r.nama || ""; if (!p.uraian || p.uraian === c0.paket) p.uraian = r.uraian; ubah = true; } }
        // uraian lama = nama paket (mis. "A MM Koordinasi Penyusunan") → ganti dengan nama rekening belanja
        if (c0 && p.rekNama && (!p.uraian || p.uraian === c0.paket)) { const r = rekGabung(c0); p.uraian = p.rekKode === r.kode ? r.uraian : uraianGabung(p.rekNama.split(/\s*,\s*(?=Belanja)/)); ubah = true; }
        if (p.rekKode && !p.rekNama) { const r = rekDpa(cariKeg(p.kegiatan)).find((y) => y.kode === p.rekKode); if (r && r.nama) { p.rekNama = r.nama; ubah = true; } }
        if (c0) (p.items || []).forEach((it, i) => { if (it.ppnTarif == null) { it.ppnTarif = ppnDariKontrak(c0, i); ubah = true; } });
        // nomor berkas kosong (draf) → langsung diisi nomor berikutnya di bidangnya (dikosongkan pun terisi lagi); bisa diketik lain
        if (!String(p.noBerkas || "").trim() && (p.status || "Draf") === "Draf") { const nb = berkasBerikut(p); if (nb) { p.noBerkas = nb; ubah = true; } }
        if (ubah) nantiSimpan(p);
      }
      const x = konteks(p), mati = bisaTulis ? "" : " disabled", k = x.k;
      const rekList = rekDpa(k);
      const inp = (key, label, o) => { o = o || {}; return `<label${o.lebar ? ' class="lebar"' : ""}>${label} <input data-isi="${key}"${o.tipe ? ` type="${o.tipe}"` : ""} value="${e(p[key] == null || p[key] === "" ? o.oto || "" : p[key])}"${o.oto != null ? ` data-oto="${e(o.oto)}"` : ""}${o.ph ? ` placeholder="${e(o.ph)}"` : ""}${o.list ? ` list="${o.list}"` : ""}${mati}></label>`; };
      const noPhJ = (j, ke) => noOto(p, j, j === "sp" ? tglSp(p) : ["sptj", "sptjm", "data"].includes(j) ? tglPernyataan(p) : p.tanggal, ke);
      const KS = kirimDari(p), nK = KS.length;
      const angkaV = (v) => (Number(v) ? String(v).replace(".", ",") : "");
      const barisItem = (p.items || []).map((it, i) => { const sisa = (Number(it.volKontrak) || 0) - volLain(p, i), t = ppnTarif(p, i), rk = rekBarang(x.c.id ? x.c : null, i, it.nama);
        return `<tr><td class="tengah">${i + 1}</td><td>${eb(it.nama)}${rk.kode ? `<div class="kecil" title="${e(rk.ket)}">${TANDA_REK[rk.status]} ${e(rk.kode)} ${e(P.kelKode(rk.kode) || rk.nama)}</div>` : ""}</td><td class="tengah">${e(it.satuan)}</td><td class="angka">${rp(it.harga)}</td><td class="tengah">${t ? pctPpn(t) : "-"}</td><td class="angka">${rp(it.volKontrak)}</td><td class="angka${sisa < 0 ? " merah" : ""}">${rp(sisa)}</td>
          ${KS.map((k, ki) => `<td><input data-kv="${ki}:${i}" inputmode="decimal" style="width:70px;text-align:right" value="${angkaV((k.vol || [])[i])}" aria-label="Volume pengiriman ${ki + 1}"${mati}></td>`).join("")}
          ${nK > 1 ? `<td class="angka vol-tot" data-i="${i}">${rp(it.vol)}</td>` : ""}<td class="angka sisa-akhir" data-i="${i}"></td><td class="angka jml-item" data-i="${i}"></td><td class="angka sisa-rp" data-i="${i}"></td></tr>`; }).join("")
        || `<tr><td colspan="${11 + nK}" class="kosong">Kontrak ini belum punya rincian barang.</td></tr>`;
      const barisKirim = KS.map((k, ki) => `<tr><td class="tengah" style="white-space:nowrap">${ki + 1}${bisaTulis && nK > 1 ? ` <button type="button" class="tombol kecil-btn bahaya" data-hapus-kirim="${ki}" title="Hapus pengiriman ke-${ki + 1}">✕ Hapus</button>` : ""}</td><td><input type="date" data-kt="${ki}" value="${e(k.tanggal || "")}"${mati}></td>
        <td><input data-kn="${ki}:noBapb" value="${e(k.noBapb || noOto(p, "bapb", k.tanggal || p.tanggal, nK > 1 ? ki + 1 : 0))}" data-oto="${e(noOto(p, "bapb", k.tanggal || p.tanggal, nK > 1 ? ki + 1 : 0))}" style="width:100%;min-width:260px"${mati}></td>
        <td><input data-kn="${ki}:noBasthp" value="${e(k.noBasthp || noOto(p, "basthp", k.tanggal || p.tanggal, nK > 1 ? ki + 1 : 0))}" data-oto="${e(noOto(p, "basthp", k.tanggal || p.tanggal, nK > 1 ? ki + 1 : 0))}" style="width:100%;min-width:260px"${mati}></td>
        <td class="angka kirim-jml" data-k="${ki}"></td></tr>`).join("");
      const barisPajak = (p.pajak || []).map((t, i) => `<tr><td><input data-pj="${i}" data-f="nama" value="${e(t.nama)}" style="width:100%"${mati}></td><td><input data-pj="${i}" data-f="tarif" inputmode="decimal" value="${String(t.tarif).replace(".", ",")}" style="width:70px;text-align:right"${mati}> %</td>
        <td><select data-pj="${i}" data-f="dasar"${mati}><option value="bruto"${t.dasar !== "dpp" ? " selected" : ""}>dari nilai bruto</option><option value="dpp"${t.dasar === "dpp" ? " selected" : ""}>dari DPP (nilai × 100/111)</option></select></td>
        <td class="angka pj-jml" data-i="${i}"></td><td>${bisaTulis ? `<button type="button" class="tombol kecil-btn bahaya" data-hapus-pj="${i}" title="Hapus pajak ini">✕</button>` : ""}</td></tr>`).join("");
      return `
        <div class="kartu tak-cetak">
          <div class="baris-alat" style="margin:0 0 8px">
            <button type="button" class="tombol" data-kembali>← Daftar kontrak</button>
            <b>${e(x.c.paket || "Kontrak")} · Termin ke-${e(p.termin)}</b> ${lencana(p.status)} <span class="kecil tanda-simpan"></span>
            <span style="flex:1"></span>
            <button type="button" class="tombol utama" data-word>⤓ Word</button><button type="button" class="tombol" data-cetak>🖨 Cetak (F4)</button>
            ${bisaTulis ? '<button type="button" class="tombol bahaya" data-hapus-cair>Hapus</button>' : ""}
          </div>
          <div class="kecil" style="margin-bottom:8px">${e(x.c.noSp || "(tanpa No. SP)")}${x.c.tglSp ? " · " + e(tglPanjang(x.c.tglSp)) : ""} · ${e(x.pny.nama || "penyedia belum dipilih")} · Nilai kontrak <b>Rp ${rp(x.nil)}</b> · Sub-kegiatan ${e(((k.kode || "") + " " + (k.nama || "")).trim())}</div>
          <details open><summary><b>1. Tanggal, termin & nomor surat</b></summary><div class="form-spj">
            ${inp("termin", "Termin ke-", { tipe: "number" })}${inp("tanggal", "Tanggal BA Pembayaran (tanggal pemeriksaan / serah terima di bagian 3)", { tipe: "date" })}
            ${inp("noBerkas", "Nomor berkas (nomor urut per bidang — otomatis, bisa diubah)", { ph: berkasBerikut(p) ? "otomatis: " + berkasBerikut(p) : "isi nomor pertama, mis. 30" })}
            ${inp("tglSurat", "Tanggal surat pernyataan, surat pengantar & kwitansi (kosong = tanggal & bulan ditulis tangan)", { tipe: "date" })}
            <label>Status <select data-isi="status"${mati}>${["Draf", "Diajukan", "Sudah cair"].map((s) => `<option${s === (p.status || "Draf") ? " selected" : ""}>${s}</option>`).join("")}</select></label>
            ${p.status === "Sudah cair" ? inp("tglCair", "Tanggal cair / SP2D (masuk Laporan SPJ Bulanan pada bulan ini)", { tipe: "date" }) + `<div class="kecil" style="align-self:end">Nomor SP2D: <b>${e(p.noSp2d || "belum diisi")}</b><br>Diisi di <a href="#/spj-laporan">Laporan SPJ Bulanan</a>, tab BKU.</div>` : ""}
            ${inp("kodeBidang", "Kode bidang di nomor surat", { ph: (kodeBidOto(p) || "B.1 … B.5") + " (otomatis dari bidang sub-kegiatan)" })}
            ${inp("tglSpTermin", "Tanggal Surat Pesanan (termin)", { tipe: "date" })}${inp("noKwitansi", "Nomor Kwitansi (otomatis +1 dari nomor terakhir, bisa diubah; kosong = tulis tangan)", { ph: kwBerikut(p) ? "berikutnya: " + kwBerikut(p) : "isi nomor pertama, berikutnya otomatis +1" })}
          </div>
          <details open><summary class="kecil">Nomor surat terisi otomatis dari format + nomor berkas (bisa diubah; dikosongkan = kembali otomatis).</summary><div class="form-spj">
            ${inp("noSpTermin", "Nomor Surat Pesanan (otomatis, bisa diubah)", { oto: noPhJ("sp") })}${inp("noBap", "Nomor BA Pembayaran (otomatis, bisa diubah)", { oto: noPhJ("bap") })}
            ${inp("noSptj", "Nomor SPTJ Pengguna Anggaran (titik-titik diisi tangan, bisa diubah)", { oto: NO_SPTJ() })}${inp("noSptjm", "Nomor SPTJM (dikosongkan untuk diisi tangan, bisa diubah)", { oto: NO_SPTJM() })}
            ${inp("noDataKontrak", "Nomor Surat Pengantar Data Kontrak (Sekretariat — titik-titik diisi tangan, bisa diubah)", { oto: NO_DK(p) })}
            <div class="kecil" style="align-self:end">Nomor BA Pemeriksaan & BA Serah Terima ada di bagian 3 (per pengiriman).</div>
          </div></details></details>
          <details open><summary><b>2. Anggaran & uraian</b></summary><div class="form-spj">
            ${inp("dpaNo", "Nomor DPA (otomatis dari file DPA, bisa diubah)", { oto: dpaOto(p).no, ph: "DPA/A.1/…/" + T })}${inp("dpaTgl", "Tanggal DPA (otomatis, bisa diubah)", { tipe: "date", oto: dpaOto(p).tgl })}
            ${inp("rekKode", "Kode rekening belanja", { list: "spjls-rek" })}${inp("rekNama", "Nama rekening belanja")}
            ${inp("uraian", "Uraian belanja (ditulis di surat)", { ph: "Belanja Makanan dan Minuman Rapat" })}${inp("jenisBelanja", "Jenis belanja", { ph: "Belanja Bahan Habis Pakai" })}
            ${inp("program", "Program (Surat Pengantar Data Kontrak)")}${inp("kegiatanNama", "Kegiatan (Surat Pengantar Data Kontrak)")}
            <datalist id="spjls-rek">${rekList.map((r) => `<option value="${e(r.kode)}">${e(r.nama)}</option>`).join("")}</datalist>
          </div><div class="rek-barang"></div></details>
          <details open><summary><b>3. Barang, pengiriman & pemeriksaan</b> — harga & PPN dari kontrak (harga e-Katalog belum termasuk PPN)</summary>
            <p class="kecil" style="margin:4px 0">Satu SPJ boleh beberapa kali pengiriman (hari & jumlah berbeda). Tiap pengiriman dibuatkan <b>BA Pemeriksaan</b> dan <b>BA Serah Terima</b> sendiri; Kwitansi & BA Pembayaran memakai jumlah semuanya.</p>
            ${bisaTulis ? `<div class="baris-alat" style="margin:6px 0">${(p.items || []).length ? '<button type="button" class="tombol kecil-btn" data-isi-sisa>Isi volume = sisa kontrak</button>' : ""}<button type="button" class="tombol kecil-btn" data-tambah-kirim>＋ Tambah pengiriman</button></div>` : ""}
            <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Barang / Spesifikasi</th><th>Satuan</th><th class="angka">Harga (Rp)</th><th>PPN</th><th class="angka">Volume kontrak</th><th class="angka">Sisa sebelum termin ini</th>
              ${KS.map((k, ki) => `<th>${nK > 1 ? "Pengiriman " + (ki + 1) : "Volume termin ini"}<div class="kecil">${e(k.tanggal ? tglPanjang(k.tanggal) : "")}</div></th>`).join("")}${nK > 1 ? '<th class="angka">Jumlah volume</th>' : ""}<th class="angka">Sisa setelah termin ini</th><th class="angka">Jumlah + PPN (Rp)</th><th class="angka">Nilai sisa + PPN (Rp)</th></tr></thead>
              <tbody>${barisItem}</tbody><tfoot><tr class="total"><td></td><td colspan="${7 + nK + (nK > 1 ? 1 : 0)}">Jumlah termin ini (bruto, termasuk PPN) · nilai sisa kontrak</td><td class="angka tot-bruto"></td><td class="angka tot-sisa"></td></tr></tfoot></table></div>
            <div class="tabel-bungkus" style="margin-top:8px"><table><thead><tr><th>Pengiriman</th><th>Tanggal pemeriksaan & serah terima</th><th>Nomor BA Pemeriksaan (otomatis, bisa diubah)</th><th>Nomor BA Serah Terima (otomatis, bisa diubah)</th><th class="angka">Nilai (Rp)</th></tr></thead><tbody>${barisKirim}</tbody></table></div></details>
          <details open><summary><b>4. Pajak & pembayaran</b></summary>
            <div class="tabel-bungkus"><table><thead><tr><th>Pajak</th><th>Tarif</th><th>Dasar</th><th class="angka">Jumlah (Rp)</th><th></th></tr></thead><tbody>${barisPajak || '<tr><td colspan="5" class="kosong">Belum ada pajak.</td></tr>'}</tbody>
              <tfoot><tr class="total"><td colspan="3">Jumlah diterima penyedia</td><td class="angka tot-net"></td><td></td></tr></tfoot></table></div>
            ${bisaTulis ? `<div class="baris-alat" style="margin:6px 0"><span class="kecil">Tambah pajak:</span>${PRESET.map((t, i) => `<button type="button" class="tombol kecil-btn" data-tambah-pj="${i}">＋ ${e(t[0])}</button>`).join("")}<button type="button" class="tombol kecil-btn" data-tambah-pj="-1">＋ Lainnya</button></div>` : ""}
            <div class="form-spj">
              <label>Nilai dibayar s.d. termin lalu (Rp) <input data-isi="laluManual" inputmode="numeric" value="${p.laluManual === 0 || p.laluManual ? rp(p.laluManual) : ""}" placeholder="otomatis: ${rp(laluTercatat(p))}"${mati}></label>
              <div class="kecil" style="align-self:end">Kosongkan bila semua termin sebelumnya sudah dicatat di sini — dihitung otomatis (sekarang Rp ${rp(laluTercatat(p))}). Isi bila termin lama dibuat di luar aplikasi.</div>
            </div></details>
          <details open><summary><b>5. Berkas yang dicetak</b></summary>
            <div class="pilih-dok">${DOK.map(([kd, l], i) => `<label><input type="checkbox" class="pilih-dok-cek" data-dok="${kd}"${dokAktif(kd) ? " checked" : ""}> ${i + 1}. ${e(l)}</label>`).join("")}</div>
            <div class="baris-alat" style="margin:6px 0 0"><button type="button" class="tombol kecil-btn" data-semua-dok="1">☑ Semua</button><button type="button" class="tombol kecil-btn" data-semua-dok="0">☐ Kosongkan</button>
              <label class="kecil">Penandatangan BA Pemeriksaan Barang <select data-isi="bapbTtd"${mati}>${Object.entries(TTD_BA).map(([kd, l]) => `<option value="${kd}"${kd === (p.bapbTtd || "ppkPptk") ? " selected" : ""}>${e(l)}</option>`).join("")}</select></label></div></details>
          <div class="pita" style="margin:10px 0 0"><b>Periksa dulu:</b><ul class="periksa" style="margin:4px 0 0 18px;padding:0"></ul></div>
        </div>
        <div class="pratinjau"></div>`;
    }

    function segarkan() {
      const p = cariCair(buka), w = el.querySelector(".pratinjau"); if (!p || !w) return;
      pakaiIdentitas(p);
      const x = konteks(p);
      sinkronVol(p);
      el.querySelectorAll(".jml-item").forEach((c) => { const i = Number(c.dataset.i), it = p.items[i]; c.textContent = rp(nilaiBaris(it.harga, it.vol, ppnTarif(p, i)).jml); });
      el.querySelectorAll(".vol-tot").forEach((c) => { const it = p.items[Number(c.dataset.i)]; c.textContent = rp(it.vol); });
      el.querySelectorAll(".sisa-akhir").forEach((c) => { const i = Number(c.dataset.i), it = p.items[i], s = (Number(it.volKontrak) || 0) - volLain(p, i) - (Number(it.vol) || 0);
        c.textContent = rp(s); c.classList.toggle("merah", s < 0); c.title = s < 0 ? "Melebihi sisa kontrak" : s === 0 ? "Kontrak barang ini habis" : ""; });
      // nilai sisa kontrak (volume sisa × harga, PPN ikut tarif barang)
      let totSisa = 0;
      el.querySelectorAll(".sisa-rp").forEach((c) => { const i = Number(c.dataset.i), it = p.items[i], s = (Number(it.volKontrak) || 0) - volLain(p, i) - (Number(it.vol) || 0), v = s > 0 ? nilaiBaris(it.harga, s, ppnTarif(p, i)).jml : 0;
        totSisa += v; c.textContent = rp(v); });
      const ts = el.querySelector(".tot-sisa"); if (ts) ts.textContent = rp(totSisa);
      const KS = kirimDari(p);
      el.querySelectorAll(".kirim-jml").forEach((c) => { const k = KS[Number(c.dataset.k)] || {}; c.textContent = rp((p.items || []).reduce((s, it, i) => s + nilaiBaris(it.harga, (k.vol || [])[i], ppnTarif(p, i)).jml, 0)); });
      el.querySelectorAll(".pj-jml").forEach((c) => { const t = x.pj[Number(c.dataset.i)]; c.textContent = t ? rp(t.jml) : ""; });
      const tb = el.querySelector(".tot-bruto"); if (tb) tb.textContent = rp(x.b);
      const tn = el.querySelector(".tot-net"); if (tn) tn.textContent = rp(x.net);
      const rb = el.querySelector(".rek-barang"); if (rb) rb.innerHTML = tabelRek(p);
      el.querySelector(".periksa").innerHTML = periksa(p, x).map((s) => "<li>" + s + "</li>").join("");
      // BA Pemeriksaan & BA Serah Terima: satu lembar per pengiriman
      w.innerHTML = x.c.id ? DOK.filter(([kd]) => dokAktif(kd)).map(([kd]) => (kd === "bapb" || kd === "basthp" ? kirimAktif(p).map((k) => DOKUMEN[kd](p, x, k)).join("") : DOKUMEN[kd](p, x))).join("") || '<p class="kosong tak-cetak">Tidak ada berkas yang dicentang.</p>' : "";
    }

    // =====================================================================
    //  kerangka & pengendali
    // =====================================================================
    /* REKAP NOMOR SURAT: semua pencairan TA ini, per bidang, urut nomor berkas; semua nomor surat tiap berkas.
       Cek: nomor berkas kosong, kembar (bidang sama), dan nomor yang terlewat. */
    const tabAtas = () => `<div class="baris-alat tab-spjls" style="margin:0 0 10px">${[["0", "📄 Daftar kontrak & pencairan"], ["1", "📋 Rekap nomor surat"]].map(([v, l]) => `<button type="button" class="tombol${(rekap ? "1" : "0") === v ? " utama" : ""}" data-rekap="${v}">${l}</button>`).join("")}</div>`;
    function gambarRekap() {
      const semua = cair.filter((x) => x.kontrak && x.kegiatan);
      const grup = {};
      semua.forEach((p) => { const b = kodeBid(p); (grup[b] = grup[b] || []).push(p); });
      const kunciB = Object.keys(grup).sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
      const nB = (p) => parseInt(p.noBerkas, 10) || 0, putus = (s) => String(s).replace(/\//g, "/<wbr>");   // nomor panjang pindah baris di "/"
      const peringatan = [];
      let no = 0, tb = "";
      kunciB.forEach((b) => {
        const daftar = grup[b].sort((x, y) => (nB(x) || 1e9) - (nB(y) || 1e9) || String(x.tanggal || "").localeCompare(String(y.tanggal || "")));
        const nama = Object.keys(K.kodeBidang || {}).find((n) => K.kodeBidang[n] === b) || "";
        const angka = daftar.map(nB).filter(Boolean), hit = {};
        angka.forEach((n) => (hit[n] = (hit[n] || 0) + 1));
        const kembar = Object.keys(hit).filter((n) => hit[n] > 1);
        const lewat = []; if (angka.length) for (let n = Math.min(...angka); n <= Math.max(...angka); n++) if (!hit[n]) lewat.push(n);
        if (kembar.length) peringatan.push(`<b>${e(b)}</b>: nomor berkas <b>kembar</b> ${kembar.join(", ")}`);
        if (lewat.length) peringatan.push(`<b>${e(b)}</b>: nomor terlewat ${lewat.slice(0, 20).join(", ")}${lewat.length > 20 ? " …" : ""} (mungkin dipakai surat lain di luar aplikasi)`);
        const kosong = daftar.filter((p) => !nB(p)).length; if (kosong) peringatan.push(`<b>${e(b)}</b>: ${kosong} pencairan belum punya nomor berkas`);
        tb += `<tr class="ctk-tebal grup-bidang"><td colspan="11">${e(b)}${nama ? " — " + e(nama) : ""} (${daftar.length} berkas)</td></tr>`;
        daftar.forEach((p) => {
          const c = cariKontrak(p.kontrak) || {}, kg = cariKeg(p.kegiatan), ks = kirimAktif(p), ke = banyakKirim(p);
          const baNo = (dok, f) => ks.map((k) => `${putus(noAtau(k[f], p, dok, k.tanggal || p.tanggal, ke ? k.ke : 0))}<div class="kecil">${e(tglPendek(k.tanggal || p.tanggal))}</div>`).join("");
          const tanda = hit[nB(p)] > 1 || !nB(p) ? ' style="background:#fdecea"' : "";
          tb += `<tr class="baris-klik" data-buka="${e(p.id)}" data-sub="${e(p.kegiatan)}" title="Klik untuk membuka berkas"${tanda}><td class="tengah">${++no}</td><td class="tengah"><b>${e(p.noBerkas || "-")}</b></td><td>${e(tglPendek(p.tanggal))}</td>
            <td>${e(c.paket || "")} · Termin ke-${e(p.termin)}<div class="kecil">${e(kg.kode || "")} ${e(kg.nama || "")}</div></td>
            <td>${putus(noAtau(p.noSpTermin, p, "sp", tglSp(p)))}</td><td>${baNo("bapb", "noBapb")}</td><td>${baNo("basthp", "noBasthp")}</td>
            <td>${putus(noAtau(p.noBap, p, "bap", p.tanggal))}</td><td>${String(p.noSptjm || "").trim() ? putus(e(p.noSptjm)) : '<span class="kecil">(diisi tangan)</span>'}</td><td>${String(p.noDataKontrak || "").trim() ? putus(e(p.noDataKontrak)) : '<span class="kecil">(diisi tangan)</span>'}</td><td class="tengah">${e(p.status || "Draf")}</td></tr>`;
        });
      });
      if (!semua.length) tb = '<tr><td colspan="11" class="kosong">Belum ada pencairan SPJ LS di tahun anggaran ini.</td></tr>';
      return `<div class="kartu tak-cetak">${tabAtas()}<div class="baris-alat" style="margin:0">
          <b>Rekap nomor surat SPJ LS · TA ${T}</b><span style="flex:1"></span>
          <button type="button" class="tombol" data-cetak>🖨 Cetak (F4 lanskap)</button></div>
          <p class="kecil" style="margin:6px 0 0">Semua sub-kegiatan, dikelompokkan <b>per bidang</b> dan diurutkan menurut <b>nomor berkas</b>. Klik baris untuk membuka berkasnya.
          Nomor SPTJ Pengguna Anggaran tidak masuk rekap; nomor SPTJM dan Surat Pengantar Data Kontrak hanya tampil bila diketik, karena diisi tangan.</p>
          ${peringatan.length ? `<div class="pita" style="margin:8px 0 0"><b>Perlu dicek:</b><ul style="margin:4px 0 0 18px;padding:0">${peringatan.map((s) => "<li>" + s + "</li>").join("")}</ul></div>` : semua.length ? '<div class="pita" style="margin:8px 0 0">✅ Tidak ada nomor berkas yang kembar atau terlewat.</div>' : ""}</div>
        <section class="lembar-cetak lanskap" data-nama="Rekap Nomor Surat SPJ LS">
          <div class="ctk-judul">REKAP NOMOR SURAT SPJ LS<br>TAHUN ANGGARAN ${T}</div>
          <div class="tabel-bungkus"><table class="ctk-tabel rekap-no"><thead><tr><th style="width:3%">No</th><th style="width:5%">No. Berkas</th><th style="width:7%">Tgl BA Bayar</th><th style="width:17%">Paket · Termin / Sub Kegiatan</th>
            <th>Surat Pesanan</th><th>BA Pemeriksaan</th><th>BA Serah Terima</th><th>BA Pembayaran</th><th>SPTJM (SPP-LS)</th><th>Pengantar Data Kontrak</th><th style="width:5%">Status</th></tr></thead>
          <tbody>${tb}</tbody></table></div></section>`;
    }

    function gambar() {
      document.getElementById("kop-cetak").innerHTML = "";
      const p = buka && cariCair(buka);
      pakaiIdentitas(p);
      const w = el.querySelector(".wadah");
      w.innerHTML = (gagalMuat.length ? `<div class="pita">⚠ Sebagian data gagal dimuat (${e(gagalMuat.join(", "))}). Periksa internet, lalu muat ulang halaman.</div>` : "") + (p ? gambarDetail(p) : rekap ? gambarRekap() : gambarDaftar());
      if (!p) App.cariSub(w.querySelector("select.pilih-sub"), kegiatan);
      if (p) segarkan();
    }
    el.innerHTML = `<style>
        @page { size: 215mm 330mm; margin: 12mm 15mm 12mm 20mm; @bottom-right { content: none; } }
        @page lanskap { size: 330mm 215mm; margin: 12mm 12mm 12mm 15mm; } .lembar-cetak.lanskap { page: lanskap; }
        .spj-akar .surat { font-family: Arial, sans-serif; font-size: 13px; line-height: 1.45; max-width: 860px; margin-left: auto; margin-right: auto; color: #000; }
        .spj-akar .surat.lanskap { max-width: 1250px; }
        .spj-akar .surat p { margin: 7px 0; text-align: justify; } .spj-akar .surat p.kanan { text-align: right; } .spj-akar .surat p.tengah { text-align: center; } .spj-akar .surat p.tujuan { text-align: left; margin: 10px 0; }
        .spj-akar .rekap-no td, .spj-akar .rekap-no th { font-size: 11px; vertical-align: top; } .spj-akar .rekap-no td { overflow-wrap: normal; } .spj-akar .rekap-no tr.grup-bidang td { background: #eef3f8; }
        .spj-akar .judul-surat { text-align: center; font-weight: bold; margin: 6px 0 0; text-decoration: underline; } .spj-akar .nomor-surat { text-align: center; margin: 0 0 12px; }
        .spj-akar .surat table.tanpa-garis { width: auto; background: transparent; border-collapse: collapse; }
        .spj-akar .surat .tanpa-garis td { border: 0 !important; padding: 1px 6px 1px 0; vertical-align: top; font-size: inherit; background: transparent !important; }
        .spj-akar .no-p { width: 22px; white-space: nowrap; } .spj-akar .lbl-p { width: 120px; white-space: nowrap; } .spj-akar .tt-p { width: 10px; } .spj-akar .lbl-k { width: 140px; white-space: nowrap; } .spj-akar .lbl-r { width: 230px; }
        .spj-akar .data-pihak { margin: 2px 0 8px; }
        .spj-akar .tabel-surat { width: 100%; border-collapse: collapse; margin: 6px 0 8px; }
        .spj-akar .tabel-surat th, .spj-akar .tabel-surat td { border: 1px solid #000; padding: 3px 4px; font-size: 11.5px; text-transform: none; letter-spacing: 0; color: #000; vertical-align: top; }
        .spj-akar .tabel-surat th { background: #f1f3f5; text-align: center; vertical-align: middle; white-space: normal; }
        .spj-akar .surat ol { margin: 4px 0 8px 22px; padding: 0; } .spj-akar .surat ol li { margin: 3px 0; text-align: justify; } .spj-akar .surat ol.romawi { list-style: upper-roman; margin-left: 26px; }
        .spj-akar .lbl-sp { width: 210px; white-space: nowrap; } .spj-akar .surat table.daftar-no { width: 100%; } .spj-akar .daftar-no td { text-align: justify; } .spj-akar .daftar-no td.no-p { width: 36px; white-space: nowrap; } .spj-akar .surat .ttd-kecil td { font-size: 10.5px; padding: 0 1px; white-space: nowrap; }
        .spj-akar .surat .masuk { margin-left: 28px; } .spj-akar .surat table.masuk { margin-left: 28px; } .spj-akar .surat p.masuk { margin-top: 2px; }
        .spj-akar .rincian-rp td.angka { min-width: 120px; } .spj-akar .rincian-rp tr.tebal td { font-weight: bold; } .spj-akar .garis-atas { border-top: 1px solid #000 !important; }
        .spj-akar .surat table.ttd-surat { width: 100%; margin-top: 14px; break-inside: avoid; } .spj-akar .surat .ttd-surat td { text-align: center; vertical-align: bottom; padding: 0 4px; }
        .spj-akar .ruang-ttd { height: 64px; } .spj-akar .kecil-ppn { font-size: 9px; color: #444; } .spj-akar .kecil-ttd { margin: 10px 0 0 !important; }
        .spj-akar .kw-kepala { width: 100% !important; font-size: 12px; } .spj-akar .kw-kepala td { vertical-align: top; padding: 0 3px; } .spj-akar .lbl-kw { width: 62px; white-space: nowrap; } .spj-akar .kw-kode { width: 150px; white-space: nowrap; }
        .spj-akar .kw-ta { width: 30%; padding-left: 28px !important; white-space: nowrap; } .spj-akar .kw-isi-no { display: inline-block; width: 120px; } .spj-akar .surat p.kw-kanan { text-align: right; margin: 0 0 4px; font-size: 12px; }
        .spj-akar .kw-judul { text-align: center; font-weight: bold; font-size: 20px; letter-spacing: 2px; margin: 14px 0 12px; } .spj-akar .kw-isi { width: 100% !important; }
        .spj-akar .kw-kotak { border: 1px solid #000; padding: 8px 12px; text-align: center; margin: 2px 0 8px; }
        .spj-akar .form-spj { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 8px 14px; margin: 8px 0; } .spj-akar .form-spj label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; }
        .spj-akar .form-spj label.lebar { grid-column: 1 / -1; } .spj-akar .form-spj input, .spj-akar .form-spj select { width: 100%; font: inherit; font-size: 13px; }
        .spj-akar details { margin: 8px 0; } .spj-akar details > summary { cursor: pointer; padding: 4px 0; }
        .spj-akar .pilih-dok { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 4px 14px; font-size: 13px; margin: 6px 0; }
        .lencana.spj-draf { background: #eceff1; color: #455a64; } .lencana.spj-aju { background: #fff3cd; color: #7a5d00; } .lencana.spj-cair { background: #e3f4e5; color: #1e6b2a; }
        @media print {
          .spj-akar .surat, .spj-akar .surat.lanskap { max-width: none; font-size: 11pt; line-height: 1.3; } .lembar-cetak.lanskap { width: 303mm; margin-left: 0; margin-right: 0; }
          .spj-akar .surat p, .spj-akar .surat ol li { font-size: 11pt; } .spj-akar .surat table.tanpa-garis, .spj-akar .surat .tanpa-garis td { font-size: 11pt !important; }
          .spj-akar .tabel-surat th, .spj-akar .tabel-surat td { border: 1px solid #000 !important; font-size: 9pt; } .spj-akar .tabel-surat tr { break-inside: avoid; }
          .spj-akar .kw-kepala td, .spj-akar .kw-kanan { font-size: 10pt !important; } .spj-akar .ttd-kecil td { font-size: 9.5pt !important; } .spj-akar .kw-judul { font-size: 18pt; }
        }
      </style>
      <div class="spj-akar"><h1 class="tak-cetak">SPJ LS (e-Katalog)</h1>
      <p class="ket tak-cetak">Berkas pencairan LS (pihak ketiga) per termin: pilih sub-kegiatan, pilih kontraknya, isi volume termin ini — semua surat terisi otomatis.</p>
      <div class="wadah"></div></div>`;
    const akar = el.querySelector(".spj-akar");
    // hapus pencairan (dari daftar / dari dalam berkas): masih kosong → langsung; sudah ada isinya → ditanya dulu
    async function hapusPencairan(p) {
      const b = bruto(p), lanjut = (p.status || "Draf") !== "Draf";
      if (b || lanjut || p.tglSurat || p.tglCair || (p.kirim || []).some((k) => k.noBapb || k.noBasthp || (k.vol || []).some(Number))) {
        const ok = await App.formDialog("Hapus pencairan SPJ LS?", [{ id: "info", label: "", tipe: "info", nilai: `<b>Termin ke-${e(p.termin)}</b>, ${e(tglPanjang(p.tanggal))}, nilai Rp ${rp(b)} (${e(p.status || "Draf")}).${lanjut ? "<br>⚠ Statusnya bukan Draf. Bila dihapus, nilainya juga hilang dari realisasi dan Laporan SPJ Bulanan." : ""}<br>Data kontraknya tidak ikut terhapus.<br><br>Berkas yang dihapus <b>tidak bisa dikembalikan</b>.` }], "Ya, hapus");
        if (!ok) return;
      }
      clearTimeout(jam); tunda = null;
      try { await App.db.hapus(KOL, p.id); cair = cair.filter((x) => x.id !== p.id); cairSemua = cairSemua.filter((x) => x.id !== p.id); App.toast("Pencairan dihapus."); return pindah(sub, ""); } catch (x) { gagal(x); }
    }

    akar.onclick = async (ev) => {
      const t = ev.target.closest("button, tr[data-buka]"); if (!t || t.disabled) return;
      const d = t.dataset, p = cariCair(buka);
      if ("hapusCair" in d) { const c = d.hapusCair ? cariCair(d.hapusCair) : p; if (c && bisaTulis) await hapusPencairan(c); return; }
      if ("rekap" in d) { rekap = d.rekap === "1"; try { sessionStorage.setItem("spjls_rekap", rekap ? "1" : ""); } catch (x) {} return pindah(sub, ""); }
      if ("buka" in d && !ev.target.closest("a")) { if (d.sub) { rekap = false; try { sessionStorage.setItem("spjls_rekap", ""); } catch (x) {} } return pindah(d.sub || sub, d.buka); }
      if ("kembali" in d) return pindah(sub, "");
      if ("cetak" in d) return window.print();
      if ("baru" in d) { const c = cariKontrak(d.baru); if (c) return baru(c); return; }
      if ("simpanFmt" in d || "fmtAwal" in d) {
        if (!bisaFmt) return;
        const awal = "fmtAwal" in d, pola = awal ? POLA_AWAL : (el.querySelector(".fmt-pola").value || "").trim() || POLA_AWAL;
        if (!/\{no\}/.test(pola)) return App.toast("Format harus memuat {no} (nomor berkas).", 6000);
        const jenis = {}; if (!awal) el.querySelectorAll(".fmt-jenis").forEach((i) => (jenis[i.dataset.dok] = i.value.trim()));
        try { fmt = await App.db.simpan(KOL, { id: ID_FORMAT, tahun: T, tipe: "format", pola, jenis: awal ? Object.assign({}, JENIS_AWAL) : jenis }); App.toast("Format nomor surat disimpan."); } catch (x) { gagal(x); }
        return gambar();
      }
      if ("word" in d && p) { const c = cariKontrak(p.kontrak) || {}; return App.keWord("SPJ LS " + (c.paket || "") + " Termin " + p.termin, el.querySelector(".pratinjau"), { ukuran: 11 }); }
      if ("semuaDok" in d) { DOK.forEach(([kd]) => (dokPilih[kd] = d.semuaDok === "1")); localStorage.setItem("beres_spjls_dok", JSON.stringify(dokPilih)); el.querySelectorAll(".pilih-dok-cek").forEach((c) => (c.checked = d.semuaDok === "1")); return segarkan(); }
      if ("rekSp" in d && p) {
        await simpanTunda(); await App.muatSkrip("inti/rekening-sp.js");
        if (await App.rekeningSp({ sub: p.kegiatan })) { await muat(); gambar(); }
        return;
      }
      if (!p || !bisaTulis) return;
      if ("samakanRek" in d) {
        const r = rekGabung(cariKontrak(p.kontrak)); if (!r.kode) return;
        const namaLama = String(p.rekNama || "").split(/\s*,\s*(?=Belanja)/).filter(Boolean);
        if (!p.uraian || p.uraian === uraianGabung(namaLama) || p.uraian === p.rekNama) p.uraian = r.uraian;   // uraian yang diketik sendiri tidak ditimpa
        if (!p.jenisBelanja || p.jenisBelanja === jenisDariRek(p.rekKode || "")) p.jenisBelanja = jenisDariRek(r.kode);
        p.rekKode = r.kode; p.rekNama = r.nama; nantiSimpan(p); gambar();
        return App.toast("Rekening SPJ sudah disamakan dengan rekening barangnya. Periksa juga uraian belanjanya.", 6000);
      }
      if ("isiSisa" in d) {   // sisa kontrak diisikan ke pengiriman terakhir
        const ks = pastikanKirim(p), akhir = ks[ks.length - 1];
        p.items.forEach((it, i) => { const lainIni = ks.slice(0, -1).reduce((s, k) => s + (Number((k.vol || [])[i]) || 0), 0); (akhir.vol = akhir.vol || [])[i] = Math.max(0, (Number(it.volKontrak) || 0) - volLain(p, i) - lainIni); });
        sinkronVol(p); nantiSimpan(p); return gambar();
      }
      if ("tambahKirim" in d) { const ks = pastikanKirim(p); ks.push({ tanggal: ks[ks.length - 1].tanggal || p.tanggal || hariIni, vol: p.items.map(() => 0), noBapb: "", noBasthp: "" }); nantiSimpan(p); return gambar(); }
      if ("hapusKirim" in d) {
        const ks = pastikanKirim(p), i = Number(d.hapusKirim);
        if (ks.length < 2 || !confirm("Hapus pengiriman ke-" + (i + 1) + " beserta volumenya?")) return;
        ks.splice(i, 1); sinkronVol(p); nantiSimpan(p); return gambar();
      }
      if ("tambahPj" in d) { const t0 = PRESET[Number(d.tambahPj)]; p.pajak = (p.pajak || []).concat([t0 ? { nama: t0[0], tarif: t0[1], dasar: t0[2] } : { nama: "Pajak", tarif: 0, dasar: "bruto" }]); nantiSimpan(p); return gambar(); }
      if ("hapusPj" in d) { p.pajak.splice(Number(d.hapusPj), 1); nantiSimpan(p); return gambar(); }

    };
    akar.onchange = (ev) => {
      const t = ev.target, d = t.dataset, p = cariCair(buka);
      if (t.classList.contains("pilih-sub")) return pindah(t.value, "");
      if (t.classList.contains("pilih-dok-cek")) { dokPilih[d.dok] = t.checked; localStorage.setItem("beres_spjls_dok", JSON.stringify(dokPilih)); return segarkan(); }
      if (!p || !bisaTulis) return;
      if (d.isi) {
        let v = t.value.trim();
        if (d.oto != null) { if (v === d.oto) v = ""; if (!v) t.value = d.oto; }   // nomor otomatis: sama / dikosongkan = tetap otomatis (tidak disimpan mati)
        if (d.isi === "termin") { v = Math.max(1, Math.round(Number(v) || 1)); t.value = v; }
        if (d.isi === "tanggal" && !v) { t.value = p.tanggal || hariIni; return; }
        if (d.isi === "laluManual") { const a = v.replace(/,\d*$/, "").replace(/\D/g, ""); v = a === "" ? "" : Number(a); t.value = a === "" ? "" : rp(v); }
        if (d.isi === "rekKode") { const r = rekDpa(cariKeg(p.kegiatan)).find((y) => y.kode === v); if (r && !p.rekNama) { p.rekNama = r.nama; const n = el.querySelector('[data-isi="rekNama"]'); if (n) n.value = r.nama; } }
        if (d.isi === "bapbTtd") try { localStorage.setItem("beres_spjls_bapb2", v); } catch (x) {}
        if (d.isi === "status" && v === "Sudah cair" && p.status !== v) {   // langsung tanya tanggal SP2D: menentukan bulan laporannya
          t.value = p.status || "Draf";
          return App.sp2d.dialogCair({ status: v, label: "Tanggal cair (tanggal SP2D)", nama: `${p.uraian || "Pembayaran LS"} Termin ke-${p.termin}`, nilai: rp(bruto(p)), tgl: p.tglCair || hariIni }).then((tgl) => {
            if (!tgl) return; p.status = v; p.tglCair = tgl; p.tglSp2d = ""; if (p.noSp2d) p.noSp2d = App.sp2d.gantiBulan(p.noSp2d, tgl); nantiSimpan(p); gambar(); });
        }
        if (d.isi === "tglCair") { p.tglSp2d = ""; if (p.noSp2d) p.noSp2d = App.sp2d.gantiBulan(p.noSp2d, v); }   // tglSp2d hanya terisi bila tanggal di BKU beda bulan
        p[d.isi] = v;
        nantiSimpan(p);
        return ["status", "termin", "kodeBidang", "noBerkas", "tanggal", "tglSpTermin", "tglSurat"].includes(d.isi) ? gambar() : segarkan();
      }
      if (d.kv != null) { const [ki, i] = d.kv.split(":").map(Number), n = angkaDari(t.value), ks = pastikanKirim(p); (ks[ki].vol = ks[ki].vol || [])[i] = n > 0 ? n : 0; t.value = n > 0 ? String(n).replace(".", ",") : ""; sinkronVol(p); nantiSimpan(p); return segarkan(); }
      if (d.kt != null) { const ks = pastikanKirim(p); if (!t.value) { t.value = ks[Number(d.kt)].tanggal || ""; return; } ks[Number(d.kt)].tanggal = t.value; nantiSimpan(p); return gambar(); }
      // nomor BA per pengiriman: tampil nomor otomatis; disimpan hanya bila diketik lain (dikosongkan / sama = kembali otomatis)
      if (d.kn != null) { const [ki, f] = d.kn.split(":"), ks = pastikanKirim(p), v = t.value.trim(); ks[Number(ki)][f] = v === (d.oto || "") ? "" : v; if (!v) t.value = d.oto || ""; nantiSimpan(p); return segarkan(); }
      if (d.pj != null) { const r = p.pajak[Number(d.pj)]; r[d.f] = d.f === "tarif" ? angkaDari(t.value) : t.value.trim(); nantiSimpan(p); return segarkan(); }
    };
    gambar();
  },
});
