/* =====================================================================
   PERHITUNGAN PERSEDIAAN (dipakai menu Cetak Rincian & Rekap dan
   Persediaan per Sub-Kegiatan). Dasar: Permendagri 108 Tahun 2016.
     Saldo bulan lalu + Pembelian − Pemakaian = Sisa persediaan
   Dihitung per "lot" = barang + harga satuan (barang sama, harga beda = baris terpisah).
   Opsi habisPakai: seluruh persediaan dianggap habis dipakai di bulan yang
   sama (Pemakaian = Saldo + Pembelian, Sisa = 0) — sesuai praktik stock opname
   barang habis pakai; bila dimatikan, Pemakaian diambil dari menu Barang Keluar.
   ===================================================================== */
(function () {
  const P = (App.Persediaan = {});
  P.BULAN = App.BULAN;
  P.urutKelompok = () => App.K.kelompok || [];
  P.triwulan = (m) => ["I", "II", "III", "IV"][Math.ceil(m / 3) - 1];
  P.akhirBulan = (tahun, m) => new Date(tahun, m, 0).getDate();

  // Muat data tahun berjalan
  P.muat = async () => {
    const T = App.K.tahun;
    const [barang, masuk, keluar, kegiatan, kontrak] = await Promise.all([
      App.db.semua("barang"), App.db.semua("masuk"), App.db.semua("keluar"), App.db.semua("kegiatan").catch(() => []), App.db.semua("kontrak").catch(() => []),
    ]);
    const D = {
      tahun: T,
      barang: barang,
      kontrak: kontrak,
      masuk: masuk.filter((r) => r.tahun == null || r.tahun == T),
      keluar: keluar.filter((r) => r.tahun == null || r.tahun == T),
      kegiatan: kegiatan.filter((k) => k.tahun == null || k.tahun == T),
    };
    D.petaBarang = Object.fromEntries(barang.map((b) => [b.id, b]));
    D.petaKeg = Object.fromEntries(D.kegiatan.map((k) => [k.id, k]));
    return D;
  };
  P.barangDari = (D, id) => D.petaBarang[id] || { nama: "(barang terhapus)", kelompok: "-", satuan: "" };
  /* Kelompok (rekening belanja) barang DI SUB-KEGIATAN tertentu, mengikuti DPA sub-kegiatan itu:
     barang yang memang ada di DPA sub itu → kelompoknya sudah dari rekening DPA; barang dari SP / input manual → dicari
     rekeningnya di DPA sub itu menurut nama; tidak ketemu → kelompok di Master Barang. */
  P.kelompokDi = (D, b, sub) => {
    if (!b) return "";
    const k = D.petaKeg[sub];
    if (!k) return b.kelompok || "";
    const c = D._kelDi || (D._kelDi = {}), kunci = b.id + "|" + sub;
    if (c[kunci] == null) {
      if (Object.entries(b.dpa || {}).some(([x, e]) => x.split("|")[1] === k.kode && Number((e || {}).v) > 0)) c[kunci] = b.kelompok || "";
      else {
        // rekening yang ditetapkan Admin di SP sub-kegiatan ini (🏷 Rekening barang SP) mengalahkan pencocokan nama
        const pil = P.pilihanDi(D, b, sub).map(P.kelKode).filter(Boolean);
        if (pil.length) c[kunci] = pil.includes(b.kelompok) ? b.kelompok : pil[0];
        else {
          const r = [b.nama].concat(b.alias || []).map((n) => P.rekeningDpa(k, n)).filter((x) => x && x.kelompok).sort((x, y) => y.skor - x.skor)[0];
          c[kunci] = (r && r.kelompok) || b.kelompok || "";
        }
      }
    }
    return c[kunci];
  };
  /* PILIHAN REKENING per barang SP (kontrak.rekSp, lihat inti/rekening-sp.js): kode rekening, "-" = bukan persediaan, "" = belum ditetapkan */
  P.normNama = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  P.kelKode = (kode) => (Object.entries(App.K.rekeningKelompok || {}).find(([, kd]) => kd === kode) || [""])[0];
  const pilihanSp = (c, i, nama) => {
    const R = (c || {}).rekSp; if (!R) return null;
    const n = P.normNama(nama), x = R[i];
    if (x && x.n === n) return x;
    return Object.values(R).find((z) => z.n === n) || null;   // urutan item berubah (SP diunggah ulang / item ditambah)
  };
  P.rekPilihan = (c, i, nama) => (pilihanSp(c, i, nama) || {}).k || "";
  // kode rekening DPA sesungguhnya dari pilihan Admin, termasuk yang bukan persediaan (k "-" → r); "" = tidak ada
  P.rekPilihanAsli = (c, i, nama) => { const x = pilihanSp(c, i, nama); return !x ? "" : x.k !== "-" ? x.k : x.r || ""; };
  /* SATU SUMBER REKENING untuk persediaan DAN SPJ: kode rekening DPA item ke-i sebuah SP (juga makan minum, jasa, modal).
     Urutan: pilihan Admin (🔒) → DPA sub-kegiatan → kelompok barangnya di persediaan.
     Hasil: { kode, status: tetap | cocok | periksa | tidak, ket } */
  P.rekeningSpj = (D, c, i, nama) => {
    const keg = D.petaKeg[c.kegiatan], pil = P.rekPilihan(c, i, nama), s = P.saranRekening(keg, nama);
    if (pil) {
      const r = P.rekPilihanAsli(c, i, nama) || (P.kelKode(s.rek) ? "" : s.rek);
      return { kode: r, status: r ? "tetap" : "tidak", ket: r ? "ditetapkan Admin" : "bukan persediaan, rekening DPA-nya belum dipilih" };
    }
    if (s.rek) return { kode: s.rek, status: s.status, ket: s.ket };
    const b = s.kode === "-" ? null : P.barangSp(D, c, i), kd = b && (App.K.rekeningKelompok || {})[P.kelompokDi(D, b, c.kegiatan)];
    return { kode: kd || "", status: "tidak", ket: s.ket };
  };
  /* TARIF PPN sebuah SP → { tarif, semua }. Harga di rincian SP belum termasuk PPN; "PPN 12%" = 11% efektif.
     Tarif dicek terhadap nilai kontrak. Dipakai SPJ LS dan rekap Kontrak e-Katalog. */
  P.tarifPpnSp = (c) => {
    const it = (c && c.rincian) || [], kena = it.filter((x) => /\d/.test(x.ppn || "")), bebas = it.filter((x) => !/\d/.test(x.ppn || ""));
    const jml = (a) => a.reduce((s, x) => s + (Number(x.jumlah) || 0) * (Number(x.harga) || 0), 0);
    const tertulis = kena.length ? Number((kena[0].ppn.match(/\d+/) || [12])[0]) / 100 : 0.12;
    const calon = [...new Set([tertulis === 0.12 ? 0.11 : tertulis, tertulis])], nilai = Number(c && c.nilai) || 0;
    if (!kena.length) { const s = jml(it); if (!s || !nilai) return { tarif: 0, semua: true }; const r = nilai / s - 1; const t = [0, ...calon].sort((a, b) => Math.abs(a - r) - Math.abs(b - r))[0]; return { tarif: Math.abs(t - r) < 0.004 ? t : 0, semua: true }; }
    if (!nilai) return { tarif: calon[0] };
    if (Math.abs(jml(it) - nilai) <= 1) return { tarif: 0, semua: true };   // tanda PPN masih dari SP awal, tetapi PPN-nya sudah dihapus lewat adendum
    return { tarif: calon.sort((a, b) => Math.abs(jml(bebas) + jml(kena) * (1 + a) - nilai) - Math.abs(jml(bebas) + jml(kena) * (1 + b) - nilai))[0] };
  };
  P.ppnSp = (c, i) => { const t = P.tarifPpnSp(c), r = ((c && c.rincian) || [])[i] || {}; return t.semua ? t.tarif : /\d/.test(r.ppn || "") ? t.tarif : 0; };
  /* COCOKKAN NILAI KONTRAK: jumlah barang + PPN harus = nilai SP / kontrak.
     → { dpp, ppn, hitung, nilai, selisih, cocok, jenis: "Tanpa PPN" | "Semua kena PPN" | "Sebagian kena PPN", masalah: [teks], tanda: "✅" | "⚠" } */
  P.cekSp = (c) => {
    const it = (c && c.rincian) || [], nilai = Number(c && c.nilai) || 0;
    let dpp = 0, ppn = 0, kena = 0;
    it.forEach((x, i) => { const d = Math.round((Number(x.jumlah) || 0) * (Number(x.harga) || 0)), t = P.ppnSp(c, i); dpp += d; ppn += Math.round(d * t); if (t) kena++; });
    const hitung = dpp + ppn, selisih = nilai - hitung, cocok = !!it.length && !!nilai && Math.abs(selisih) <= Math.max(10, it.length), masalah = [];
    if (!it.length) masalah.push("rincian barang belum ada");
    else if (!nilai) masalah.push("nilai kontrak masih kosong");
    else if (!cocok && c.noAdendum && it.every((x) => !x.ppn)) masalah.push("tanda PPN di adendum belum terbaca");
    else if (!cocok) masalah.push(selisih > 0 ? "ada barang yang belum masuk (atau ada ongkos kirim)" : "rincian barang lebih besar dari nilai kontrak");
    if (it.some((x) => /^\(.*gr\)$/i.test(x.satuan || ""))) masalah.push("adendum dibaca aplikasi versi lama: satuan barang dan tanggal adendum belum benar");
    if (c && c.noAdendum && !c.penyedia) masalah.push("SP awal belum diupload: penyedia, PPK dan PPTK masih kosong");
    if (c && c.noAdendum && Number(c.nilaiAwal) === nilai && it.some((x) => x.jumlahLama != null && Number(x.jumlahLama) !== Number(x.jumlah))) masalah.push("nilai sebelum adendum belum benar");
    return { dpp, ppn, hitung, nilai, selisih, cocok, jenis: !kena ? "Tanpa PPN" : kena === it.length ? "Semua kena PPN" : "Sebagian kena PPN", masalah, tanda: masalah.length ? "⚠" : "✅" };
  };
  const namaBarang = (b) => [b.nama].concat(b.alias || []).map(P.normNama);
  // semua pilihan untuk barang ini di SP sebuah sub-kegiatan (kontrakId: hanya SP itu)
  P.pilihanDi = (D, b, sub, kontrakId) => {
    const X = D._pilSp || (D._pilSp = (() => { const m = {}; (D.kontrak || []).forEach((c) => c.rekSp && (c.rincian || []).forEach((x, i) => { const k = P.rekPilihan(c, i, x.nama); if (k) { const q = c.kegiatan + "|" + P.normNama(x.nama); (m[q] = m[q] || []).push({ id: c.id, k }); } })); return m; })());
    return [...new Set(namaBarang(b).flatMap((n) => X[sub + "|" + n] || []).filter((x) => !kontrakId || x.id === kontrakId).map((x) => x.k))];
  };
  // barang Master Barang untuk item ke-i sebuah SP yang rekeningnya sesuai pilihan Admin (null = belum ada)
  P.barangSp = (D, c, i) => {
    const x = (c.rincian || [])[i] || {}, n = P.normNama(x.nama), pil = P.rekPilihan(c, i, x.nama), kel = P.kelKode(pil);
    const calon = D.barang.filter((b) => namaBarang(b).includes(n)).sort((a, b) => !!(b.kontrak || {})[`${D.tahun}|${c.id}`] - !!(a.kontrak || {})[`${D.tahun}|${c.id}`]);
    if (!kel) return calon[0] || null;
    // satu nama dipakai di dua rekening dalam sub-kegiatan yang sama → masing-masing barang tersendiri
    const dua = calon[0] && P.pilihanDi(D, calon[0], c.kegiatan).filter(P.kelKode).length > 1;
    return calon.find((b) => (dua ? b.kelompok : P.kelompokDi(D, b, c.kegiatan)) === kel) || null;
  };
  // data barang dengan kelompok menurut sub-kegiatan (Master Barang tidak berubah)
  P.barangDi = (D, id, sub) => {
    const b = P.barangDari(D, id), kel = b.id ? P.kelompokDi(D, b, sub) : b.kelompok;
    if (kel === (b.kelompok || "") || kel === b.kelompok) return b;
    const c = D._barangDi || (D._barangDi = {}), kunci = id + "|" + kel;
    return c[kunci] || (c[kunci] = Object.assign({}, b, { kelompok: kel }));
  };
  const saldoAwalTahun = (r) => r.jenis === "Saldo awal";

  // Posisi tiap lot untuk bulan m
  P.hitungBulan = (D, m, opsi) => {
    const habis = !!(opsi && opsi.habisPakai);
    const lot = {};
    const ambil = (barangId, harga) => {
      const k = barangId + "|" + (Number(harga) || 0);
      return lot[k] || (lot[k] = { barangId: barangId, barang: P.barangDari(D, barangId), harga: Number(harga) || 0, awal: 0, beli: 0, pakai: 0 });
    };
    D.masuk.forEach((r) => {
      const l = ambil(r.barang, r.harga), j = Number(r.jumlah) || 0, b = Number(r.bulan) || 1;
      if (saldoAwalTahun(r)) {
        if (habis ? b === m : b <= m) l.awal += j;        // saldo awal tahun dicatat sebagai saldo
      } else if (b === m) l.beli += j;
      else if (b < m && !habis) l.awal += j;
    });
    if (!habis) {
      D.keluar.forEach((r) => {
        const l = ambil(r.barang, r.harga), j = Number(r.jumlah) || 0, b = Number(r.bulan) || 1;
        if (b < m) l.awal -= j; else if (b === m) l.pakai += j;
      });
    }
    return Object.values(lot).map((l) => {
      if (habis) l.pakai = l.awal + l.beli;
      l.sisa = l.awal + l.beli - l.pakai;
      return l;
    });
  };

  // Jumlahkan lot per kelompok (urutan sesuai config), termasuk kelompok kosong
  P.perKelompok = (lots) => {
    const urut = P.urutKelompok();
    const g = {};
    const kosong = () => ({ awalJ: 0, awalN: 0, beliJ: 0, beliN: 0, pakaiJ: 0, pakaiN: 0, sisaJ: 0, sisaN: 0, lots: [] });
    urut.forEach((k) => (g[k] = kosong()));
    lots.forEach((l) => {
      const k = l.barang.kelompok || "-";
      const x = g[k] || (g[k] = kosong());
      x.awalJ += l.awal; x.awalN += l.awal * l.harga;
      x.beliJ += l.beli; x.beliN += l.beli * l.harga;
      x.pakaiJ += l.pakai; x.pakaiN += l.pakai * l.harga;
      x.sisaJ += l.sisa; x.sisaN += l.sisa * l.harga;
      x.lots.push(l);
    });
    Object.values(g).forEach((x) => x.lots.sort((a, b) => String(a.barang.nama).localeCompare(b.barang.nama, "id") || a.harga - b.harga));
    const nama = urut.concat(Object.keys(g).filter((k) => !urut.includes(k)));
    return nama.map((k) => Object.assign({ kelompok: k }, g[k]));
  };
  P.total = (grup) => grup.reduce((t, x) => {
    ["awalJ", "awalN", "beliJ", "beliN", "pakaiJ", "pakaiN", "sisaJ", "sisaN"].forEach((f) => (t[f] += x[f]));
    return t;
  }, { awalJ: 0, awalN: 0, beliJ: 0, beliN: 0, pakaiJ: 0, pakaiN: 0, sisaJ: 0, sisaN: 0 });

  // Pembelian (Barang Masuk, bukan saldo awal) per sub-kegiatan × kelompok untuk rentang bulan [dari..sampai]
  P.perSubKegiatan = (D, dari, sampai) => {
    const baris = D.masuk.filter((r) => !saldoAwalTahun(r) && Number(r.bulan) >= dari && Number(r.bulan) <= sampai);
    const hasil = {};
    baris.forEach((r) => {
      const kid = r.kegiatan && D.petaKeg[r.kegiatan] ? r.kegiatan : "_tanpa";
      const b = P.barangDi(D, r.barang, r.kegiatan);
      const h = hasil[kid] || (hasil[kid] = { kegiatanId: kid, kegiatan: D.petaKeg[kid] || null, perKelompok: {}, total: 0, rincian: [] });
      const nilai = (Number(r.jumlah) || 0) * (Number(r.harga) || 0);
      h.perKelompok[b.kelompok || "-"] = (h.perKelompok[b.kelompok || "-"] || 0) + nilai;
      h.total += nilai;
      h.rincian.push({ bulan: Number(r.bulan), barang: b, jumlah: Number(r.jumlah) || 0, harga: Number(r.harga) || 0, nilai: nilai, sumber: r.sumber || "" });
    });
    return hasil;
  };

  /* Mutasi per lot (barang + harga + sub-kegiatan) untuk periode bulan [dari..sampai]
     (bulanan, triwulan, semester, tahunan, s.d.). Saldo awal periode = semua mutasi sebelum bulan "dari".
     Barang Keluar tanpa sub-kegiatan diambil dari stok sub-kegiatan yang masuk paling awal (FIFO).
     beliKum = pembelian Januari s.d. akhir periode (untuk pengendalian kontrak/DPA). */
  P.hitungPeriode = (D, dari, sampai, opsi) => {
    const habis = !!(opsi && opsi.habisPakai);
    const lot = {};
    const ambil = (barangId, harga, sub) => {
      const k = barangId + "|" + (Number(harga) || 0) + "|" + sub;
      return lot[k] || (lot[k] = { kunci: k, barangId, barang: P.barangDi(D, barangId, sub), harga: Number(harga) || 0, sub,
        saldo: 0, awal: 0, beli: 0, pakai: 0, beliKum: 0, pertama: 99, ket: [], bast: [] });
    };
    const subAda = (r) => !!(r.kegiatan && D.petaKeg[r.kegiatan]);
    for (let m = 1; m <= sampai; m++) {
      const dlm = m >= dari;
      if (m === dari) Object.values(lot).forEach((l) => (l.awal = l.saldo));
      D.masuk.forEach((r) => {
        if ((Number(r.bulan) || 1) !== m) return;
        const l = ambil(r.barang, r.harga, subAda(r) ? r.kegiatan : "_tanpa"), j = Number(r.jumlah) || 0;
        l.pertama = Math.min(l.pertama, m);
        l.saldo += j;
        if (saldoAwalTahun(r)) { if (dlm) l.awal += j; }
        else {
          l.beliKum += j;
          if (dlm) {
            l.beli += j;
            if (r.sumber && !l.ket.includes(r.sumber)) l.ket.push(r.sumber);
            const bs = P.teksBast(r);
            if (bs && !l.bast.includes(bs)) l.bast.push(bs);
          }
        }
      });
      if (habis) {
        Object.values(lot).forEach((l) => { if (dlm) l.pakai += l.saldo; l.saldo = 0; });
        continue;
      }
      D.keluar.forEach((r) => {
        if ((Number(r.bulan) || 1) !== m) return;
        let j = Number(r.jumlah) || 0;
        if (subAda(r)) { const l = ambil(r.barang, r.harga, r.kegiatan); l.saldo -= j; if (dlm) l.pakai += j; return; }
        const awalan = r.barang + "|" + (Number(r.harga) || 0) + "|";
        const calon = Object.values(lot).filter((l) => l.kunci.startsWith(awalan) && l.saldo > 0)
          .sort((a, b) => a.pertama - b.pertama || (a.sub === "_tanpa" ? -1 : b.sub === "_tanpa" ? 1 : String(a.sub).localeCompare(String(b.sub))));
        for (const l of calon) {
          if (j <= 0) break;
          const x = Math.min(j, l.saldo);
          l.saldo -= x; if (dlm) l.pakai += x; j -= x;
        }
        if (j > 0) { const l = calon[0] || ambil(r.barang, r.harga, "_tanpa"); l.saldo -= j; if (dlm) l.pakai += j; }   // melebihi stok: tetap dicatat (sisa minus)
      });
    }
    return Object.values(lot).map((l) => Object.assign(l, { sisa: l.awal + l.beli - l.pakai }));
  };

  /* NIHIL PER REKENING (diisi Admin, koleksi "nihilrek"): doc { kegiatan, tahun, bulan (0 = seluruh tahun), rekening: [kelompok] }
     P.rekeningNihil(NR, sub, tahun, dari, sampai) → kelompok yang nihil di SEMUA bulan dari..sampai */
  P.rekeningNihil = (NR, sub, tahun, dari, sampai) => {
    const docs = (NR || []).filter((x) => x.kegiatan === sub && (x.tahun == null || x.tahun == tahun));
    const bulanIni = (m) => new Set(docs.filter((x) => Number(x.bulan) === 0 || Number(x.bulan) === m).flatMap((x) => x.rekening || []));
    let hasil = null;
    for (let m = dari; m <= (sampai || dari); m++) { const s = bulanIni(m); hasil = hasil ? new Set([...hasil].filter((k) => s.has(k))) : s; }
    return hasil || new Set();
  };
  // "No. BAST 12/BAST/2026 · 05-03-2026" dari Barang Masuk (diisi per rekening belanja saat input pembelian)
  P.teksBast = (r) => {
    if (!r || !r.noBast) return "";
    const t = String(r.tglBast || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return r.noBast + (t ? " · " + t[3] + "-" + t[2] + "-" + t[1] : "");
  };
  const BENDA_POS = "Benda Pos";   // rekening belanja tanpa kontrak (dibeli langsung sesuai DPA)
  // makanan & minuman bukan barang persediaan (belanja makan minum) — alat makannya (gelas, piring, …) tetap Perabot Kantor
  const MAKAN = /makan|minum|snack|kudapan|konsumsi|\bnasi\b|\bkue\b|\broti\b|\bkopi\b(?! *kertas)|\bmie?\b|\bgula\b|\bsusu\b|\bteh\b|keripik|bay tat|air (mineral|galon)|isi ulang air/i;
  // jasa / publikasi dan belanja modal, dikenali dari namanya
  P.JASA = /\bjasa\b|sewa|honor|pemeliharaan|perawatan|perbaikan|maintenance|hosting|server|servi[cs]e?\b|servis|perjalanan|transport|penginapan|langganan|petugas|internet|petugas|front office|pramusaji|sopir|penjaga|advertorial|\badv\b|publikasi|berita|pariwara|ucapan|pengumuman|karangan bunga|plugin/i;
  P.MODAL = /^(?!.*(tinta|toner|cartridge|catridge|kertas|kabel)).*(printer|scanner|\bpc\b|laptop|komputer|computer|print scan|\bkursi\b|\bsofa\b|\bmeja\b|\blemari\b|\bac \d|drone|camera|kamera|proyektor)/i;
  P.makanMinum = (nama) => MAKAN.test(nama || "") && !/^\s*(gelas|piring|sendok|garpu|mangko?k|teko|termos|dispenser|tempat|kotak|kertas|tisu|tissue)\b/i.test(nama);
  /* Rekening belanja sebuah barang SP menurut DPA sub-kegiatannya (rincian SP tidak memuat rekening).
     Nama di SP jarang persis sama dengan DPA → dicocokkan menurut kata yang sama (huruf dobel / salah ketik "kertass" diabaikan); angka di nama ikut menentukan.
     Hasil: { kode, nama, kelompok ("" = bukan persediaan), bukan, skor } atau null bila tidak ada yang cukup mirip. */
  const kataRek = (s) => new Set(String(s || "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/([a-z])\1+/g, "$1").replace(/foto\s*(copy|kopi)s?/g, "foto kopi").replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length > 1));
  const simpanRek = new WeakMap();
  P.rekeningDpa = (keg, nama) => {
    const RD = (keg || {}).rincianDpa;
    if (!RD) return null;
    let it = simpanRek.get(RD);
    if (!it) {
      // DPA terakhir didahulukan; barang bernama sama di DPA sebelumnya diabaikan. lama = sudah tidak ada (atau dinolkan) di DPA terakhir
      const versi = [RD.murni].concat(App.versiPerubahan(RD)).filter(Boolean).reverse(), sudah = new Set();
      it = versi.flatMap((d, i) => {
        const b = (d.rekening || []).flatMap((r) => (r.item || []).map((x) => ({ kode: r.kode, nama: r.nama || "", item: x.n || "", kata: kataRek(x.n), lama: i > 0 || !Number(x.h) && !Number(r.jumlah) }))).filter((x) => !sudah.has(P.normNama(x.item)));
        b.forEach((x) => sudah.add(P.normNama(x.item)));
        return b;
      });
      simpanRek.set(RD, it);
    }
    const w = kataRek(nama), angka = (k) => [...k].filter((x) => /\d/.test(x)).sort().join(" "), aw = angka(w);
    let best = null, s0 = 0;
    const skor = new Map();
    it.forEach((x) => {
      let sama = 0; w.forEach((z) => { if (x.kata.has(z)) sama++; });
      let s = (2 * sama) / (w.size + x.kata.size || 1) + (angka(x.kata) === aw ? 0.02 : 0);
      if (sama === w.size && w.size >= 2) s = Math.max(s, 0.6 + 0.4 * s);   // seluruh kata SP ada di nama DPA (nama SP lebih singkat)
      if (s >= 0.45) skor.set(x.kode, Math.max(skor.get(x.kode) || 0, s));
      if (s > s0 + 1e-9) { s0 = s; best = x; }
    });
    if (!best || s0 < 0.6) return null;
    const kel = (Object.entries(App.K.rekeningKelompok || {}).find(([, kd]) => kd === best.kode) || [""])[0];
    // pasti bukan persediaan: di luar belanja barang pakai habis (5.1.02.01), atau natura & makan minum
    const bukan = !kel && (!/^5\.1\.02\.01\./.test(best.kode) || /natura|makan|minum/i.test(best.nama));
    const lain = [...skor.entries()].filter(([kd]) => kd !== best.kode);
    const ganda = lain.filter(([, s]) => s >= s0 - 0.03).map(([kd]) => kd);        // nama yang sama ada di rekening lain
    const yakin = !ganda.length && (s0 >= 0.9 || !lain.length);                      // semua barang DPA yang mirip satu rekening
    return { kode: best.kode, nama: best.nama, item: best.item, kelompok: kel, bukan, skor: s0, ganda, yakin, lama: best.lama };
  };
  // semua rekening di DPA sub-kegiatan (murni + perubahan, tanpa kembar): [{ kode, nama }]
  P.rekeningSub = (keg) => {
    const RD = (keg || {}).rincianDpa; if (!RD) return [];
    return [...new Map([RD.murni].concat(App.versiPerubahan(RD)).filter(Boolean).flatMap((d) => (d.rekening || []).filter((r) => r.kode).map((r) => [r.kode, { kode: r.kode, nama: r.nama || "" }]))).values()];
  };
  /* Rekening yang ada di DPA sebelumnya tetapi hilang / dinolkan di DPA Perubahan terakhir → SPJ tidak bisa dibebankan ke sana lagi */
  P.rekeningHilang = (keg, kode) => {
    const RD = (keg || {}).rincianDpa; if (!RD || !kode || kode === "-") return false;
    const v = [RD.murni].concat(App.versiPerubahan(RD)).filter(Boolean), akhir = v.pop();
    const punya = (d) => (d.rekening || []).some((r) => r.kode === kode && Number(r.jumlah) > 0);
    return v.some(punya) && !punya(akhir);
  };
  // semua barang / jasa di DPA sub-kegiatan (harga & volume dari versi terakhir): [{ kode, rek, item, v, h, s }] — untuk disandingkan dengan barang SP
  const simpanItem = new WeakMap();
  P.itemDpa = (keg) => {
    const RD = (keg || {}).rincianDpa; if (!RD) return [];
    if (!simpanItem.has(RD)) simpanItem.set(RD, [...new Map([RD.murni].concat(App.versiPerubahan(RD)).filter(Boolean).flatMap((d) => (d.rekening || []).filter((r) => /^5\.(1\.02\.0[1-3]|2)/.test(r.kode || ""))
      .flatMap((r) => (r.item || []).filter((x) => x.n).map((x) => [r.kode + "|" + P.normNama(x.n), { kode: r.kode, rek: r.nama || "", item: x.n, v: Number(x.v) || 0, h: Number(x.h) || 0, s: x.s || "" }])))).values()]
      .sort((a, b) => a.kode.localeCompare(b.kode) || a.item.localeCompare(b.item, "id")));
    return simpanItem.get(RD);
  };
  // barang DPA yang dipasangkan Admin dengan barang SP ini ("" = belum dipasangkan)
  P.rekPilihanItem = (c, i, nama) => (pilihanSp(c, i, nama) || {}).d || "";
  // saran untuk jendela 🔗 Cocokkan SP – DPA: { kode ("-" = bukan persediaan), rek (kode rekening DPA sesungguhnya), status: cocok | periksa | tidak, ket }
  P.saranRekening = (keg, nama) => {
    const r = P.rekeningDpa(keg, nama);
    const bukan = P.makanMinum(nama) ? "makanan / minuman" : P.JASA.test(nama) || /\bservice\b|\bpaket serv/i.test(nama) ? "jasa" : P.MODAL.test(nama) || /\b(kursi|bangku) /i.test(nama) ? "belanja modal" : "";
    if (!r) {   // makanan tidak ketemu namanya, tetapi DPA hanya punya satu rekening makan minum → itu rekeningnya
      const mk = P.makanMinum(nama) ? P.rekeningSub(keg).filter((x) => /makan|minum/i.test(x.nama)) : [];
      if (mk.length === 1) return { kode: "-", rek: mk[0].kode, status: "periksa", ket: "sepertinya makanan / minuman — " + mk[0].nama };
    }
    if (!r) return bukan ? { kode: "-", rek: "", status: "periksa", ket: "sepertinya " + bukan + ", tidak ketemu di DPA" } : { kode: "", rek: "", status: "tidak", ket: (keg || {}).rincianDpa ? "tidak ketemu di DPA sub-kegiatan ini" : "rincian DPA sub-kegiatan ini belum diunggah" };
    const kode = r.kelompok ? r.kode : "-", asal = "di DPA: " + r.item + (r.kelompok ? "" : " (" + r.nama + ")");
    if (r.lama) return { kode, rek: r.kode, item: r.item, status: "periksa", ket: "tidak ada lagi di DPA Perubahan terakhir (ada di DPA sebelumnya: " + r.item + ") — periksa rekeningnya" };
    if (r.ganda.length) return { kode, rek: r.kode, item: r.item, status: "periksa", ket: "ada di " + (r.ganda.length + 1) + " rekening DPA: " + [r.kode].concat(r.ganda).map((k) => P.kelKode(k) || k).join(", ") + " — pilih yang benar" };
    if (r.kelompok && P.makanMinum(nama)) return { kode, rek: r.kode, item: r.item, status: "periksa", ket: asal };
    return { kode, rek: r.kode, item: r.item, status: r.yakin && (r.kelompok || r.bukan) ? "cocok" : "periksa", ket: (r.yakin ? "" : "hanya mirip — ") + asal };
  };
  P.bendaPos = (b) => (b && b.kelompok) === BENDA_POS;
  // sub-kegiatan sudah punya kontrak (barang kontrak yang berlaku s.d. batas)?
  P.punyaKontrak = (D, subId, batas) => {
    const c = D._punyaK || (D._punyaK = {}), k = subId + "|" + (batas || "");
    if (c[k] == null) c[k] = D.barang.some((b) => { const t = P.targetBarang(D, b, subId, "kontrak", batas); return t && t.v; });
    return c[k];
  };
  /* Barang yang TAMPIL untuk sub-kegiatan (pilihan Barang Masuk & laporan tanpa pengendalian):
     - sudah ada kontrak → barang kontrak (barang DPA disembunyikan), KECUALI rekening Benda Pos (tanpa kontrak → tetap dari DPA)
     - belum ada kontrak → barang DPA
     Mengembalikan target {v, h, dari:"kontrak"|"dpa"} atau null. */
  P.targetTampil = (D, b, subId, batas) => {
    if (P.punyaKontrak(D, subId, batas)) {
      const tk = P.targetBarang(D, b, subId, "kontrak", batas);
      if (tk && tk.v) return Object.assign(tk, { dari: "kontrak" });
      if (!P.bendaPos(b)) return null;
    }
    const td = P.targetBarang(D, b, subId, "dpa", batas);
    return td && td.v ? Object.assign(td, { dari: "dpa" }) : null;
  };

  // Target volume & harga barang dari DPA atau Kontrak (Master Barang) untuk satu sub-kegiatan (subId) atau semua (null)
  // batas = tanggal akhir periode ("YYYY-MM-DD"): hanya kontrak / DPA Perubahan yang sudah berlaku pada tanggal itu
  P.targetBarang = (D, b, subId, sumber, batas) => {
    let e = [];
    if (sumber === "dpa") {
      const kode = subId ? (D.petaKeg[subId] || {}).kode : null;
      e = App.dpaBerlaku(b.dpa, D.tahun, batas).filter((x) => !subId || x.sub === kode);
    } else if (sumber === "kontrak") {
      const petaK = D._petaKontrak || (D._petaKontrak = Object.fromEntries((D.kontrak || []).map((k) => [k.id, k])));
      e = App.kontrakBerlaku(b.kontrak, D.tahun, petaK, batas).filter((x) => !subId || x.kegiatan === subId)
        .filter((x) => { const p = P.pilihanDi(D, b, x.kegiatan, x.id); return !(p.length && p.every((k) => k === "-")); });   // ditetapkan Admin: bukan persediaan
    }
    if (!e.length) return null;
    const v = e.reduce((s, x) => s + (Number(x.v) || 0), 0);
    return { v, h: v ? e.reduce((s, x) => s + (Number(x.h) || 0) * (Number(x.v) || 0), 0) / v : Number(e[0].h) || 0 };
  };

  /* CAKUPAN BIDANG untuk cetak rincian & rekap
     - Admin            : "Seluruh OPD" (nilai "") atau satu bidang
     - akun ber-bidang  : hanya bidangnya ("_saya" = semua bidang miliknya bila lebih dari satu)
     - non-Admin tanpa bidang : per bidang (tanpa gabungan seluruh OPD) */
  P.pilihanBidang = () => {
    const semua = (App.K.bidang || []).map(App.namaBidang);
    if (App.adalahAdmin()) return [{ nilai: "", label: "Seluruh OPD (semua bidang)" }].concat(semua.map((b) => ({ nilai: b, label: b })));
    const saya = App.bidangSaya();
    const daftar = saya || semua;
    return (saya && saya.length > 1 ? [{ nilai: "_saya", label: "Semua bidang saya (" + saya.join(", ") + ")" }] : []).concat(daftar.map((b) => ({ nilai: b, label: b })));
  };
  P.bidangSah = (v) => { const p = P.pilihanBidang(); return p.some((o) => o.nilai === v) ? v : (p[0] || { nilai: "" }).nilai; };
  P.labelBidang = (v) => (v === "" ? "Seluruh OPD" : v === "_saya" ? (App.bidangSaya() || []).join(", ") : v);
  // apakah lot sub-kegiatan ini termasuk cakupan? Saldo awal tanpa sub-kegiatan hanya ikut di "Seluruh OPD"
  P.dalamBidang = (D, sub, cakupan) => {
    if (cakupan === "") return true;
    if (sub === "_tanpa") return false;
    const bd = App.bidangSubKeg(D.petaKeg[sub]);
    return cakupan === "_saya" ? (App.bidangSaya() || []).includes(bd) : bd === cakupan;
  };
  // label sub-kegiatan: kode + nama lengkap seperti di DPA
  P.labelSub = (D, sub) => {
    if (sub === "_tanpa") return "Saldo awal / tanpa sub-kegiatan";
    const k = D.petaKeg[sub] || {};
    return ((k.kode ? k.kode + " " : "") + (k.nama || "")).trim();
  };
  // gabungkan lot per sub-kegiatan menjadi lot barang + harga, dengan daftar sumber sub-kegiatan (subs)
  P.gabungLot = (lots) => {
    const peta = {};
    lots.forEach((l) => {
      const k = l.barangId + "|" + l.harga + "|" + (l.barang.kelompok || "");   // rekening bisa beda antar sub-kegiatan
      const x = peta[k] || (peta[k] = { barangId: l.barangId, barang: l.barang, harga: l.harga, awal: 0, beli: 0, pakai: 0, sisa: 0, beliKum: 0, ket: [], subs: [] });
      ["awal", "beli", "pakai", "sisa", "beliKum"].forEach((f) => (x[f] += l[f] || 0));
      (l.ket || []).forEach((t) => { if (!x.ket.includes(t)) x.ket.push(t); });
      if ((l.awal || l.beli || l.pakai || l.sisa) && !x.subs.includes(l.sub)) x.subs.push(l.sub);
    });
    return Object.values(peta);
  };

  // Format angka untuk cetak: 0 → "-"
  P.n = (v) => (Number(v) ? App.rp(v) : "-");

  // Penandatangan laporan persediaan
  // tgl = tanggal dokumen (mis. akhir periode laporan); kosong = tanggal acuan TA (TA lalu → 31 Desember)
  P.pejabatDari = (list, tgl) => {
    const semua = App.versiPada(list, tgl);
    const cari = (peran) => semua.find((p) => p.aktif !== "Tidak aktif" && peran.includes(p.peran)) || { nama: "", nip: "", jabatan: "" };
    return { pengguna: cari(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"]), pengurus: cari(["Pengurus Barang"]) };
  };
  P.pejabat = async (tgl) => P.pejabatDari(await App.db.semua("penandatangan").catch(() => []), tgl);
  P.nipCetak = (nip) => (nip ? "NIP. " + nip : "NIP. ..................................");
})();
