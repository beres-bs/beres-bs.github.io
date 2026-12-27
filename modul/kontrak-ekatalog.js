/* Modul: Kontrak e-Katalog (menu Anggaran)
   Surat Pesanan e-Katalog (Inaproc) per sub-kegiatan, dibandingkan dengan pagu DPA / DPA Perubahan:
   pagu, jumlah SP, nilai kontrak, sisa pagu, persentase. Klik sub-kegiatan → daftar SP; klik SP → rincian item.
   Pilihan "Rekap": per sub-kegiatan · per sub-kegiatan + rekening belanja · per rekening belanja (klik rekening → daftar barangnya).
   Data diambil dari menu Kontrak (metode e-Katalog / No. SP "EP-…"); impor PDF SP langsung dari sini. */
App.daftarModul({
  id: "kontrak-ekatalog",
  judul: "Kontrak e-Katalog",
  ikon: "🛒",
  async tampil(el) {
    const K = App.K, kop = K.kop || {};
    await App.muatSkrip("inti/rincian.js");   // rincian SP & tabel sebelum / sesudah adendum
    const T = K.tahun;
    const [kegiatan, kontrakSemua, penyedia] = await Promise.all([
      App.db.semua("kegiatan").catch(() => []), App.db.semua("kontrak").catch(() => []), App.db.semua("penyedia").catch(() => []),
    ]);
    const keg = kegiatan.filter((k) => (k.tahun == null || k.tahun == T) && App.kegBoleh(k));   // hanya bidang akun ini
    const petaKeg = Object.fromEntries(keg.map((k) => [k.id, k]));
    const petaPny = Object.fromEntries(penyedia.map((p) => [p.id, p]));
    const terbatas = App.terbatas();
    const ekat = kontrakSemua.filter((k) => (k.tahun == null || k.tahun == T) && (k.metode === "e-Katalog" || /^EP-/i.test(k.noSp || "")) &&
      (k.kegiatan ? !!petaKeg[k.kegiatan] || !kegiatan.some((x) => x.id === k.kegiatan) && !terbatas : !terbatas));
    const st = { pilih: "", semuaSub: null, rekap: "", rek: null };   // rekap: "" sub-kegiatan · "subrek" sub-kegiatan + rekening · "rek" rekening belanja
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("kontrak_ekatalog") || "{}")); } catch (e) {}
    const n = (v) => (Number(v) ? App.rp(v) : "-");
    const labelKeg = (k) => (k ? (k.kode ? k.kode + " " : "") + k.nama : "(Tanpa sub-kegiatan)");
    const pagu = (k) => (k ? (Number(k.paguPerubahan) || Number(k.paguMurni) || 0) : 0);
    const bisaUbah = App.adalahAdmin();                   // menu Anggaran: hanya Admin yang menambah / mengubah / menghapus
    // Upload SP PER SUB-KEGIATAN (Admin): tombol "⤒ Upload SP" di baris sub-kegiatan → semua file masuk ke sub-kegiatan itu.
    // Satu file = satu SP; No. SP berbeda di sub-kegiatan yang sama = kontrak tambahan / baru (tidak menimpa).
    const bisaImpor = App.adalahAdmin();
    if (st.semuaSub == null) st.semuaSub = bisaUbah;   // Admin: tampilkan semua sub-kegiatan supaya bisa upload SP ke yang belum punya
    const A = bisaImpor ? '<td class="tak-cetak aksi"></td>' : "";   // sel kosong kolom tombol
    const tUpload = (kid) => bisaImpor ? `<td class="tak-cetak aksi"><button class="tombol kecil-btn" data-upload-keg="${App.esc(kid)}" title="Upload PDF Surat Pesanan untuk sub-kegiatan ini">⤒ Upload SP</button></td>` : "";

    // kelompokkan SP per sub-kegiatan
    const perKeg = {};
    ekat.forEach((c) => {
      const kid = c.kegiatan && petaKeg[c.kegiatan] ? c.kegiatan : "_tanpa";
      (perKeg[kid] = perKeg[kid] || []).push(c);
    });

    // kolom No. Kontrak / SP di semua rekap: klik nomornya → rincian SP
    const selNo = (sp) => `<td class="kecil">${[...new Map(sp.map((c) => [c.id, c])).values()].sort((a, b) => String(a.tglSp || "").localeCompare(String(b.tglSp || "")))
      .map((c) => `<div data-sp="${App.esc(c.id)}" style="cursor:pointer;white-space:nowrap" title="${App.esc((c.paket || "") + " — Rp " + App.rp(c.nilai || 0) + (c.noAdendum ? " — Adendum " + c.noAdendum : ""))}">${App.esc(c.noSp || "(tanpa nomor)")}${c.noAdendum ? `<div class="kecil">↳ diadendum (${App.esc(adPendek(c))})</div>` : ""}</div>`).join("")}</td>`;
    const adPendek = (c) => String(c.noAdendum || "").split("-").pop();
    const LEBAR = ' data-lebar="3,33,19,5,6,10,10,9,5"';

    function ringkasan() {
      const daftar = (st.semuaSub ? keg.map((k) => k.id) : Object.keys(perKeg).filter((x) => x !== "_tanpa"))
        .map((kid) => ({ kid, k: petaKeg[kid], sp: perKeg[kid] || [] }))
        .sort((a, b) => String((a.k || {}).kode || "").localeCompare(String((b.k || {}).kode || ""), "id", { numeric: true }));
      const perBidang = {};
      daftar.forEach((d) => { const bd = App.bidangSubKeg(d.k); (perBidang[bd] = perBidang[bd] || []).push(d); });
      const urutB = (K.bidang || []).filter((b) => perBidang[b]).concat(Object.keys(perBidang).filter((b) => !(K.bidang || []).includes(b)));
      const ROM = ["I", "II", "III", "IV", "V", "VI", "VII"];
      const nilai = (arr) => arr.reduce((s, c) => s + (Number(c.nilai) || 0), 0);
      let tb = "", tPm = 0, tPp = 0, tN = 0, tSp = 0;
      urutB.forEach((bd, i) => {
        tb += `<tr class="ctk-tebal"><td class="tengah">${ROM[i] || i + 1}</td><td colspan="8">${App.esc(bd)}</td>${A}</tr>`;
        perBidang[bd].forEach((d, j) => {
          const v = nilai(d.sp), pg = pagu(d.k), sisa = pg - v;
          tPm += Number((d.k || {}).paguMurni) || 0; tPp += pg; tN += v; tSp += d.sp.length;
          tb += `<tr class="baris-klik" data-keg="${App.esc(d.kid)}" title="Klik untuk daftar SP"><td class="tengah">${j + 1}</td><td>${App.esc(labelKeg(d.k))}</td>${selNo(d.sp)}
            <td class="angka">${n((d.k || {}).paguMurni)}</td><td class="angka">${n((d.k || {}).paguPerubahan)}</td><td class="angka">${d.sp.length || "-"}</td>
            <td class="angka"><b>${n(v)}</b></td><td class="angka${sisa < 0 ? " merah" : ""}">${pg ? App.rp(sisa) : "-"}</td><td class="angka">${pg ? (v / pg * 100).toFixed(1).replace(".", ",") + "%" : "-"}</td>${tUpload(d.kid)}</tr>`;
        });
      });
      const tanpa = perKeg._tanpa || [];
      if (tanpa.length) {
        const v = nilai(tanpa); tN += v; tSp += tanpa.length;
        tb += `<tr class="baris-klik minus" data-keg="_tanpa"><td></td><td>⚠ <b>${tanpa.length} SP belum punya sub-kegiatan</b> — klik di sini untuk memilihkan sub-kegiatannya (nama file SP tanpa kode sub-kegiatan)</td>${selNo(tanpa)}<td></td><td></td><td class="angka">${tanpa.length}</td><td class="angka"><b>${n(v)}</b></td><td></td><td></td>${A}</tr>`;
      }
      if (!tb) tb = `<tr><td colspan="${bisaImpor ? 10 : 9}" class="kosong">Belum ada Surat Pesanan e-Katalog di TA ${T}. ${bisaImpor ? "Klik “⤒ Upload SP” di baris sub-kegiatannya." : ""}</td></tr>`;
      tb += `<tr class="ctk-tebal ctk-jumlah"><td></td><td>JUMLAH</td><td></td><td class="angka">${n(tPm)}</td><td class="angka">${n(tPp)}</td><td class="angka">${tSp || "-"}</td><td class="angka">${n(tN)}</td><td></td><td></td>${A}</tr>`;
      return `<section class="lembar-cetak" data-nama="Kontrak e-Katalog">
        <div class="ctk-judul">REKAP KONTRAK / SURAT PESANAN E-KATALOG PER SUB KEGIATAN<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody><tr><td>Nama Perangkat Daerah</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td></tr></tbody></table>
        <table class="ctk-tabel" data-lebar="3,33,19,10,10,5,10,9,5"><thead><tr><th>No</th><th>Bidang / Sub Kegiatan</th><th>No. Kontrak / SP</th><th>Pagu DPA (Rp)</th><th>Pagu DPA Perubahan (Rp)</th><th>Jumlah SP</th>
          <th>Nilai Kontrak e-Katalog (Rp)</th><th>Sisa Pagu (Rp)</th><th>% thd Pagu</th>${bisaImpor ? '<th class="tak-cetak aksi"></th>' : ""}</tr></thead><tbody>${tb}</tbody></table>
        <p class="kecil">Sisa pagu dihitung dari pagu DPA Perubahan (bila ada), selain itu pagu DPA. Nilai kontrak = nilai SP terakhir (setelah adendum).</p></section>`;
    }

    /* ---------- Rekap per rekening belanja (rekening tiap barang SP: 🔗 Cocokkan SP – DPA) ---------- */
    let D = null, cBaris = null;   // D diisi sesudah inti/persediaan.js & rekening-sp.js dimuat
    const TANPA_REK = "~1", SELISIH = "~2", tanpaKode = (kd) => kd[0] === "~";
    const barisRek = () => cBaris || (cBaris = ekat.flatMap((c) => App.nilaiRekeningSp(D, c)).map((r) => Object.assign(r, { kid: petaKeg[r.c.kegiatan] ? r.c.kegiatan : "_tanpa", kd: r.jenis === "selisih" ? SELISIH : r.kode || TANPA_REK })));
    const dpaAkhir = (kid) => { const RD = (petaKeg[kid] || {}).rincianDpa || {}, v = App.versiPerubahan(RD).pop() || RD.murni; return ((v && v.rekening) || []).filter((r) => r.kode); };
    const paguRek = (kid, kd) => { const a = dpaAkhir(kid).filter((r) => r.kode === kd); return a.length ? a.reduce((s, r) => s + (Number(r.jumlah) || 0), 0) : null; };
    const namaRek = (kd) => {
      if (tanpaKode(kd)) return kd === SELISIH ? "(selisih nilai SP dengan rincian barangnya)" : "(belum ada rekening)";
      for (const k of keg) { const r = App.Persediaan.rekeningSub(k).find((y) => y.kode === kd); if (r && r.nama) return r.nama; }
      return App.Persediaan.kelKode(kd) || "";
    };
    const jml = (a) => a.reduce((s, r) => s + r.nilai, 0), nSp = (a) => new Set(a.map((r) => r.c.id)).size, nBrg = (a) => a.filter((r) => r.jenis === "barang").length;
    const kelompokkan = (a, f) => { const m = new Map(); a.forEach((r) => { const k = r[f]; m.has(k) ? m.get(k).push(r) : m.set(k, [r]); }); return m; };
    const urutKode = (a, b) => (String(a)[0] === "~") - (String(b)[0] === "~") || String(a).localeCompare(String(b), "id", { numeric: true });
    const urutKeg = (a, b) => (a === "_tanpa") - (b === "_tanpa") || urutKode((petaKeg[a] || {}).kode || "", (petaKeg[b] || {}).kode || "");
    // sel: jumlah SP, jenis barang, pagu, nilai, sisa, % (pg null = rekening tidak ada di DPA / DPA belum diunggah)
    const selRek = (a, pg, ket, tanpaSisa) => { const v = jml(a), ragu = a.reduce((s, r) => s + r.ragu, 0);
      return `<td class="angka">${nSp(a) || "-"}</td><td class="angka">${nBrg(a) || "-"}${ragu ? `<div class="kecil tak-cetak">⚠ ${ragu} perlu diperiksa</div>` : ""}</td><td class="angka">${pg == null ? `<span class="kecil">${ket || "-"}</span>` : n(pg)}</td>
        <td class="angka"><b>${n(v)}</b></td><td class="angka${pg != null && !tanpaSisa && pg - v < 0 ? " merah" : ""}">${pg == null || tanpaSisa ? "-" : App.rp(pg - v)}</td><td class="angka">${pg && !tanpaSisa ? (v / pg * 100).toFixed(1).replace(".", ",") + "%" : "-"}</td>`; };
    const ketPagu = (kid, kd) => (kid === "_tanpa" || tanpaKode(kd) ? "-" : dpaAkhir(kid).length ? "tidak ada di DPA" : "rincian DPA belum diunggah");
    const KOP_REK = (judul, kolom) => `<div class="ctk-judul">${judul}<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody><tr><td>Nama Perangkat Daerah</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td></tr></tbody></table>
        <table class="ctk-tabel"${LEBAR}><thead><tr><th>No</th><th>${kolom}</th><th>No. Kontrak / SP</th><th>Jumlah SP</th><th>Jenis Barang</th><th>Pagu DPA (Rp)</th><th>Nilai Kontrak e-Katalog (Rp)</th><th>Sisa Pagu (Rp)</th><th>% thd Pagu</th></tr></thead>`;
    const KAKI_REK = () => { const a = barisRek(), ragu = a.reduce((s, r) => s + r.ragu, 0), kosong = a.filter((r) => r.kd === TANPA_REK && r.nilai);
      return `<p class="kecil">Nilai termasuk PPN, dari SP terakhir (setelah adendum). Pagu = DPA terakhir (Perubahan bila ada). Sisa pagu hanya dikurangi kontrak e-Katalog; belanja lain (GU, perjalanan dinas, kontrak non e-Katalog) belum dihitung.</p>
        ${ragu || kosong.length ? `<p class="kecil tak-cetak">⚠ ${ragu ? `<b>${ragu} barang</b> rekeningnya masih perkiraan. ` : ""}${kosong.length ? `<b>${nSp(kosong)} SP</b> (Rp ${App.rp(jml(kosong))}) ada di baris “belum ada rekening”. ` : ""}Periksa lewat tombol 🔗 Cocokkan SP – DPA supaya rekap ini tepat.</p>` : ""}</section>`; };

    function rekapSubRek() {
      const per = kelompokkan(barisRek(), "kid"), ids = [...new Set((st.semuaSub ? keg.map((k) => k.id) : []).concat([...per.keys()]))].sort(urutKeg);
      let tb = "", tPg = 0;
      ids.forEach((kid, i) => {
        const a = per.get(kid) || [], pg = kid === "_tanpa" ? null : pagu(petaKeg[kid]); tPg += pg || 0;
        tb += `<tr class="ctk-tebal baris-klik" data-keg="${App.esc(kid)}" title="Klik untuk daftar SP"><td class="tengah">${i + 1}</td><td>${App.esc(kid === "_tanpa" ? "(SP belum punya sub-kegiatan)" : labelKeg(petaKeg[kid]))}</td>${selNo(a.map((r) => r.c))}${selRek(a, pg)}</tr>`;
        if (kid !== "_tanpa") [...kelompokkan(a, "kd")].sort((x, y) => urutKode(x[0], y[0])).forEach(([kd, b]) => {
          tb += `<tr class="baris-klik" data-rek="${App.esc(kd)}" data-rek-keg="${App.esc(kid)}" title="Klik untuk daftar barangnya"><td></td><td style="padding-left:18px">${tanpaKode(kd) ? "" : App.esc(kd) + " "}${App.esc(namaRek(kd))}</td>${selNo(b.map((r) => r.c))}${selRek(b, paguRek(kid, kd), ketPagu(kid, kd))}</tr>`;
        });
      });
      return `<section class="lembar-cetak" data-nama="Kontrak e-Katalog per Sub Kegiatan dan Rekening">${KOP_REK("REKAP KONTRAK E-KATALOG PER SUB KEGIATAN DAN REKENING BELANJA", "Sub Kegiatan / Rekening Belanja")}
        <tbody>${tb || '<tr><td colspan="9" class="kosong">Belum ada Surat Pesanan e-Katalog.</td></tr>'}<tr class="ctk-tebal ctk-jumlah"><td></td><td>JUMLAH</td><td></td>${selRek(barisRek(), tPg)}</tr></tbody></table>${KAKI_REK()}`;
    }

    function rekapRek() {
      const per = kelompokkan(barisRek(), "kd");
      let tb = "", tPg = 0;
      [...per].sort((x, y) => urutKode(x[0], y[0])).forEach(([kd, a], i) => {
        const perK = kelompokkan(a, "kid");
        const ids = [...new Set((st.semuaSub && !tanpaKode(kd) ? keg.map((k) => k.id).filter((id) => paguRek(id, kd)) : []).concat([...perK.keys()]))].sort(urutKeg);
        const pg = ids.map((id) => paguRek(id, kd)).filter((v) => v != null), tot = pg.length ? pg.reduce((s, v) => s + v, 0) : null; tPg += tot || 0;
        tb += `<tr class="ctk-tebal baris-klik" data-rek="${App.esc(kd)}" title="Klik untuk daftar barangnya"><td class="tengah">${i + 1}</td><td>${tanpaKode(kd) ? "" : App.esc(kd) + " "}${App.esc(namaRek(kd))}</td><td></td>${selRek(a, tot)}</tr>`;
        ids.forEach((kid) => { tb += `<tr class="baris-klik" data-rek="${App.esc(kd)}" data-rek-keg="${App.esc(kid)}" title="Klik untuk daftar barangnya"><td></td><td style="padding-left:18px">${App.esc(kid === "_tanpa" ? "(SP belum punya sub-kegiatan)" : labelKeg(petaKeg[kid]))}</td>${selNo((perK.get(kid) || []).map((r) => r.c))}${selRek(perK.get(kid) || [], paguRek(kid, kd), ketPagu(kid, kd))}</tr>`; });
      });
      return `<section class="lembar-cetak" data-nama="Kontrak e-Katalog per Rekening Belanja">${KOP_REK("REKAP KONTRAK E-KATALOG PER REKENING BELANJA", "Rekening Belanja / Sub Kegiatan")}
        <tbody>${tb || '<tr><td colspan="9" class="kosong">Belum ada Surat Pesanan e-Katalog.</td></tr>'}<tr class="ctk-tebal ctk-jumlah"><td></td><td>JUMLAH</td><td></td>${selRek(barisRek(), tPg, "", barisRek().some((r) => r.nilai && paguRek(r.kid, r.kd) == null))}</tr></tbody></table>${KAKI_REK()}`;
    }

    // barang di satu rekening (semua sub-kegiatan, atau satu saja)
    function barangRek({ kd, kid }) {
      const a = barisRek().filter((r) => r.kd === kd && (!kid || r.kid === kid)).sort((x, y) => urutKeg(x.kid, y.kid) || String(x.c.tglSp || "").localeCompare(String(y.c.tglSp || "")) || String(x.c.id).localeCompare(String(y.c.id)) || (x.i < 0) - (y.i < 0) || x.i - y.i);
      const ket = { kosong: "(SP tanpa rincian barang / tanpa sub-kegiatan)", selisih: "(selisih nilai SP dengan rincian barangnya)" };
      let akhir = "", no = 0;
      const tb = a.map((r) => { let kep = "";
        if (!kid && r.kid !== akhir) { akhir = r.kid; kep = `<tr class="ctk-tebal"><td></td><td colspan="7">${App.esc(labelKeg(petaKeg[r.kid]))}</td></tr>`; }
        return kep + `<tr class="baris-klik" data-sp="${App.esc(r.c.id)}" title="Klik untuk rincian SP"><td class="tengah">${++no}</td><td>${App.esc(r.x.nama || ket[r.jenis] || "")}${r.ragu ? ' <span class="tak-cetak" title="Rekeningnya masih perkiraan">⚠</span>' : ""}</td><td class="kecil">${App.esc(r.c.noSp || "-")}</td><td>${App.esc(r.c.tglSp || "")}</td>
          <td class="angka">${r.i < 0 ? "" : App.rp(r.x.jumlah || 0)}</td><td>${App.esc(r.x.satuan || "")}</td><td class="angka">${r.i < 0 ? "" : n(r.x.harga)}</td><td class="angka">${n(r.nilai)}</td></tr>`; }).join("");
      return `<section class="lembar-cetak" data-nama="Barang per Rekening Belanja"><div class="ctk-judul">DAFTAR BARANG KONTRAK E-KATALOG PER REKENING BELANJA<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody><tr><td>Rekening Belanja</td><td>: <b>${tanpaKode(kd) ? "" : App.esc(kd) + " "}${App.esc(namaRek(kd))}</b></td></tr>${kid ? `<tr><td>Sub Kegiatan</td><td>: ${App.esc(labelKeg(petaKeg[kid]))}</td></tr>` : ""}</tbody></table>
        <table class="ctk-tabel"><thead><tr><th>No</th><th>Barang / Jasa</th><th>No. Surat Pesanan</th><th>Tanggal</th><th>Jumlah</th><th>Satuan</th><th>Harga belum PPN (Rp)</th><th>Nilai + PPN (Rp)</th></tr></thead>
        <tbody>${tb || '<tr><td colspan="8" class="kosong">Belum ada barang SP di rekening ini.</td></tr>'}<tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="6">JUMLAH</td><td class="angka">${n(jml(a))}</td></tr></tbody></table></section>`;
    }
    // semua kontrak yang diadendum: barang & nilai sebelum → sesudah
    const spAd = ekat.filter((c) => c.noAdendum).sort((a, b) => urutKeg(petaKeg[a.kegiatan] ? a.kegiatan : "_tanpa", petaKeg[b.kegiatan] ? b.kegiatan : "_tanpa") || String(a.tglSp || "").localeCompare(String(b.tglSp || "")));
    const rekapAdendum = () => `<section class="lembar-cetak" data-nama="Kontrak e-Katalog Sebelum dan Sesudah Adendum"><div class="ctk-judul">KONTRAK E-KATALOG SEBELUM DAN SESUDAH ADENDUM<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody><tr><td>Nama Perangkat Daerah</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td></tr></tbody></table>
        ${App.tabelAdendum(spAd, { cetak: true, judul: (c) => `${App.esc(c.paket || "(tanpa nama paket)")}<br>${App.esc(c.noSp || "-")}${c.tglSp ? " tanggal " + App.esc(App.tglTeks(c.tglSp)) : ""}${(petaPny[c.penyedia] || {}).nama ? " · " + App.esc(petaPny[c.penyedia].nama) : ""}<br>${App.esc(labelKeg(petaKeg[c.kegiatan]))}` })}
        <p class="kecil">Jumlah per barang belum termasuk PPN. Harga memakai harga yang berlaku sekarang. Pagu dan rekap lain memakai nilai sesudah adendum.</p></section>`;
    // jumlah barang + PPN dibandingkan dengan nilai kontrak (yang perlu diperiksa di atas)
    function rekapCocok() {
      const a = ekat.map((c) => ({ c, k: App.Persediaan.cekSp(c) })).sort((x, y) => !x.k.masalah.length - !y.k.masalah.length || urutKeg(petaKeg[x.c.kegiatan] ? x.c.kegiatan : "_tanpa", petaKeg[y.c.kegiatan] ? y.c.kegiatan : "_tanpa") || String(x.c.tglSp || "").localeCompare(String(y.c.tglSp || "")));
      const salah = a.filter((r) => r.k.masalah.length).length, t = (f) => a.reduce((s, r) => s + r.k[f], 0);
      const tb = a.map(({ c, k }, i) => `<tr class="baris-klik" data-sp="${App.esc(c.id)}" title="Klik untuk rincian SP"><td class="tengah">${i + 1}</td>
          <td class="kecil">${App.esc(c.noSp || "(tanpa nomor)")}${c.noAdendum ? `<br>↳ diadendum (${App.esc(adPendek(c))})` : ""}</td><td>${App.esc(c.paket || "")}<div class="kecil">${App.esc(labelKeg(petaKeg[c.kegiatan]))}</div></td>
          <td class="angka">${n(k.dpp)}</td><td class="angka">${n(k.ppn)}</td><td class="angka">${n(k.hitung)}</td><td class="angka"><b>${n(k.nilai)}</b></td><td class="angka${k.cocok ? "" : " merah"}">${k.cocok ? "-" : App.rp(k.selisih)}</td>
          <td class="kecil">${k.jenis}${k.masalah.length ? `<div class="merah">⚠ ${App.esc(k.masalah.join("; "))}. <span class="tak-cetak">Upload ulang PDF ${c.noAdendum ? (c.penyedia ? "ADENDUM-nya" : "SP AWAL dan ADENDUM-nya") : "SP-nya"}.</span></div>` : " · cocok"}</td></tr>`).join("");
      return `<section class="lembar-cetak" data-nama="Kontrak e-Katalog Cocok Nilai dan PPN">
        <div class="pita tak-cetak">${salah ? `⚠ <b>${salah} dari ${a.length} kontrak perlu diupload ulang</b> (ada di baris paling atas). Buka daftar SP sub-kegiatannya, klik ⤒ Upload SP, pilih file PDF yang sama. Data lama diganti, tidak dobel.` : `✅ Semua ${a.length} kontrak cocok: jumlah barang + PPN sama dengan nilai kontraknya.`}</div>
        <div class="ctk-judul">PENCOCOKAN NILAI KONTRAK E-KATALOG DENGAN RINCIAN BARANG DAN PPN<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody><tr><td>Nama Perangkat Daerah</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td></tr></tbody></table>
        <table class="ctk-tabel" data-lebar="3,17,25,10,8,10,10,7,10"><thead><tr><th>No</th><th>No. Kontrak / SP</th><th>Paket / Sub Kegiatan</th><th>Jumlah Barang (Rp)</th><th>PPN (Rp)</th><th>Barang + PPN (Rp)</th><th>Nilai Kontrak (Rp)</th><th>Selisih (Rp)</th><th>Keterangan</th></tr></thead>
        <tbody>${tb || '<tr><td colspan="9" class="kosong">Belum ada Surat Pesanan e-Katalog.</td></tr>'}<tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="2">JUMLAH</td><td class="angka">${n(t("dpp"))}</td><td class="angka">${n(t("ppn"))}</td><td class="angka">${n(t("hitung"))}</td><td class="angka">${n(t("nilai"))}</td><td class="angka">${n(t("nilai") - t("hitung"))}</td><td></td></tr></tbody></table>
        <p class="kecil">Harga di Surat Pesanan belum termasuk PPN. Golongan PPN 12% dihitung 11% dari harga barang (12% × 11/12), sama seperti di PDF. Nilai kontrak yang diadendum = nilai sesudah adendum.</p></section>`;
    }
    const halaman = () => (st.pilih ? daftarSp(st.pilih) : !st.rekap ? ringkasan() : st.rekap === "ad" ? rekapAdendum() : st.rekap === "cocok" && D ? rekapCocok() : !D ? '<div class="kartu kosong">Menghitung rekening…</div>' : st.rek ? barangRek(st.rek) : st.rekap === "rek" ? rekapRek() : rekapSubRek());

    const selisihAd = (v) => { v = Math.round(v); return !v ? "tetap" : v < 0 ? "(" + App.rp(-v) + ")" : App.rp(v); };
    function daftarSp(kid) {
      const k = petaKeg[kid];
      const sp = (perKeg[kid] || []).slice().sort((a, b) => String(a.tglSp || "").localeCompare(String(b.tglSp || "")));
      const total = sp.reduce((s, c) => s + (Number(c.nilai) || 0), 0), pg = pagu(k);
      const TANPA = kid === "_tanpa" && bisaUbah;
      const opsiKeg = TANPA ? '<option value="">— pilih sub-kegiatan —</option>' + keg.slice().sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }))
        .map((x) => `<option value="${App.esc(x.id)}">${App.esc(labelKeg(x))}</option>`).join("") : "";
      // No. SP berbeda di sub-kegiatan yang sama = kontrak tambahan / baru
      const ket = (c, i) => (kid === "_tanpa" ? `<select data-set-keg="${App.esc(c.id)}" style="max-width:320px"${TANPA ? "" : " disabled"}>${opsiKeg}</select><div class="kecil">📄 ${App.esc(String(c._sumber || "").replace(/^(Adendum )?SP /, ""))}</div>`
        : (i === 0 ? "SP awal" : `SP tambahan ke-${i + 1}`) + (c.noAdendum ? " · diadendum" : ""));
      const tb = sp.map((c, i) => `<tr class="baris-klik" data-sp="${App.esc(c.id)}" title="Klik untuk rincian item"><td class="tengah">${i + 1}</td>
          <td class="kecil">${App.esc(c.noSp || "-")}${c.noAdendum ? "<br>Adendum: " + App.esc(c.noAdendum) + (c.tglAdendum ? " · " + App.esc(c.tglAdendum) : "") : ""}<div class="kecil">${ket(c, i)}</div></td><td>${App.esc(c.tglSp || "")}</td>
          <td>${App.esc(c.paket || "")}</td><td>${App.esc((petaPny[c.penyedia] || {}).nama || "")}</td><td class="angka">${(c.rincian || []).length || "-"}</td>
          <td class="angka">${c.noAdendum ? n(c.nilaiAwal) : ""}</td><td class="angka"><b>${n(c.nilai)}</b></td><td class="angka">${c.noAdendum && c.nilaiAwal ? selisihAd(c.nilai - c.nilaiAwal) : ""}</td><td>${App.esc(c.status || "")}</td>
          ${bisaUbah ? `<td class="tak-cetak aksi" style="white-space:nowrap"><button class="tombol kecil-btn" data-ubah-sp="${App.esc(c.id)}">Ubah</button> <button class="tombol kecil-btn bahaya" data-hapus-sp="${App.esc(c.id)}">Hapus</button></td>` : ""}</tr>`).join("") ||
        `<tr><td colspan="${bisaUbah ? 11 : 10}" class="kosong">Belum ada SP e-Katalog untuk sub-kegiatan ini.${bisaUbah ? " Klik “＋ Tambah SP” atau impor PDF-nya." : ""}</td></tr>`;
      return `<section class="lembar-cetak" data-nama="SP per Sub-Kegiatan">
        <div class="ctk-judul">DAFTAR SURAT PESANAN E-KATALOG<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody>
          <tr><td>Sub Kegiatan</td><td>: <b>${App.esc(labelKeg(k))}</b></td></tr>
          ${k ? `<tr><td>Pagu DPA / Perubahan</td><td>: Rp ${App.rp(k.paguMurni || 0)} / Rp ${App.rp(k.paguPerubahan || 0)}</td></tr>` : ""}
          ${pg ? `<tr><td>Nilai kontrak / Sisa pagu</td><td>: Rp ${App.rp(total)} / <b>Rp ${App.rp(pg - total)}</b> (${(total / pg * 100).toFixed(1).replace(".", ",")}%)</td></tr>` : ""}
        </tbody></table>
        ${TANPA ? `<div class="pita tak-cetak">Pilih sub-kegiatan tiap SP di bawah (kolom No. Surat Pesanan), lalu klik <button class="tombol utama kecil-btn" type="button" data-simpan-keg>💾 Simpan sub-kegiatan</button>. Lain kali beri nama file SP dengan kode sub-kegiatannya, atau unggah lewat tombol “⤒ Upload SP” di baris sub-kegiatan.</div>` : ""}
        <table class="ctk-tabel"><thead><tr><th>No</th><th>No. Surat Pesanan</th><th>Tanggal</th><th>Paket</th><th>Penyedia</th><th>Item</th><th>Sebelum Adendum (Rp)</th><th>Nilai Sekarang (Rp)</th><th>Bertambah / (Berkurang)</th><th>Status</th>${bisaUbah ? '<th class="tak-cetak aksi"></th>' : ""}</tr></thead>
          <tbody>${tb}<tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="6">JUMLAH</td><td class="angka">${n(total)}</td><td></td><td></td>${bisaUbah ? '<td class="tak-cetak aksi"></td>' : ""}</tr></tbody></table>
        ${kid !== "_tanpa" && sp.length > 1 ? `<p class="kecil">${sp.length} Surat Pesanan dengan nomor berbeda = kontrak awal + tambahan / baru; semuanya dijumlahkan terhadap pagu.</p>` : ""}</section>`;
    }

    // klik SP → jendela rincian barang/jasa (Admin: langsung tambah / ubah / hapus item, atau isi dari PDF SP)
    async function rincianSp(id) {
      const c = ekat.find((x) => x.id === id);
      if (!c) return;
      await App.muatSkrip("inti/rincian.js");
      const d = await App.rincianKontrak(c, {
        bisaUbah, namaPenyedia: (petaPny[c.penyedia] || {}).nama || "",
        tautan: { label: "Buka di menu Kontrak", href: "#/spj-kontrak" },
        tombol: bisaUbah ? [
          { label: "🗑 Hapus SP", kelas: "bahaya", aksi: async (tutup) => { if (await hapusSp(c)) tutup(); } },
          { label: "✎ Ubah data SP", aksi: (tutup) => { tutup(); formSp(c); } },
        ] : [],
      });
      if (d) App.segarkan();
    }
    /* ---------- Tambah / Ubah / Hapus SP (Admin) ---------- */
    async function hapusSp(c) {
      if (!confirm("Hapus Surat Pesanan ini?\n\n" + (c.noSp || "(tanpa nomor)") + " — " + (c.paket || "") + "\nNilai Rp " + App.rp(c.nilai || 0) +
        "\n\nData kontrak ini juga hilang dari menu Kontrak & Pencairan.")) return false;
      try { await App.db.hapus("kontrak", c.id); App.toast("SP dihapus."); App.segarkan(); return true; }
      catch (x) { App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin menghapus." : "Gagal menghapus: " + x.message, 6000); return false; }
    }

    async function formSp(c) {
      const baru = !c;
      c = c || { kegiatan: st.pilih && st.pilih !== "_tanpa" ? st.pilih : "", status: "Draf", rincian: [] };
      const pilKeg = await App.pilihSubKegiatan();
      const daftarPny = penyedia.slice().sort((a, b) => String(a.nama).localeCompare(String(b.nama), "id"));
      const STATUS = ["Draf", "Berkas lengkap", "Diajukan", "Sudah cair"];
      const labelK = (pilKeg.find((x) => x.nilai === c.kegiatan) || {}).label || "";
      const dlg = document.createElement("dialog");
      dlg.style.width = "min(960px, calc(100vw - 24px))";
      const barisItem = (x) => `<tr><td><input data-f="nama" value="${App.esc(x.nama || "")}" placeholder="Nama barang / jasa"></td>
        <td><input data-f="jumlah" inputmode="decimal" value="${x.jumlah != null && x.jumlah !== "" ? App.rp(x.jumlah) : ""}" style="text-align:right"></td>
        <td><input data-f="satuan" value="${App.esc(x.satuan || "")}"></td>
        <td><input data-f="harga" inputmode="decimal" value="${x.harga != null && x.harga !== "" ? App.rp(x.harga) : ""}" style="text-align:right"></td>
        <td class="angka sub">-</td><td><button class="tombol kecil-btn bahaya" type="button" data-hapus-item title="Hapus item">✕</button></td></tr>`;
      dlg.innerHTML = `<div class="dialog-kepala">${baru ? "＋ Tambah" : "✎ Ubah"} Surat Pesanan e-Katalog · TA ${App.esc(c.tahun || T)}</div>
        <div class="dialog-isi" style="max-height:72vh">
          <div class="isian"><label class="wajib" for="sp_paket">Nama paket</label><input id="sp_paket" value="${App.esc(c.paket || "")}" placeholder="Contoh: Belanja ATK Sekretariat"></div>
          <div class="isian"><label for="sp_keg">Sub-kegiatan</label><div class="pilih-cari"><input id="sp_keg" value="${App.esc(labelK)}" placeholder="🔍 Ketik kode atau nama untuk mencari…" autocomplete="off" spellcheck="false"><div class="pilih-cari-daftar" hidden></div></div></div>
          <div class="isian"><label for="sp_pny">Penyedia</label><input id="sp_pny" list="sp_pny_daftar" value="${App.esc((petaPny[c.penyedia] || {}).nama || "")}" placeholder="Pilih atau ketik nama penyedia baru">
            <datalist id="sp_pny_daftar">${daftarPny.map((p) => `<option value="${App.esc(p.nama)}">`).join("")}</datalist><div class="kecil">Nama yang belum ada otomatis ditambahkan ke menu Penyedia.</div></div>
          <div class="isian"><label for="sp_no">Nomor Surat Pesanan</label><input id="sp_no" value="${App.esc(c.noSp || "")}" placeholder="Contoh: EP-01KH…"></div>
          <div class="isian"><label for="sp_tgl">Tanggal SP</label><input id="sp_tgl" type="date" value="${App.esc(c.tglSp || "")}"></div>
          <div class="isian"><label for="sp_status">Status</label><select id="sp_status">${STATUS.map((s) => `<option${s === (c.status || "Draf") ? " selected" : ""}>${s}</option>`).join("")}</select></div>
          <div class="isian"><label>Rincian barang / jasa</label>
            <div class="tabel-bungkus"><table class="edit-item"><thead><tr><th>Barang / jasa</th><th style="width:90px">Jumlah</th><th style="width:90px">Satuan</th><th style="width:130px">Harga (Rp)</th><th class="angka" style="width:130px">Jumlah (Rp)</th><th></th></tr></thead>
              <tbody>${(c.rincian || []).map(barisItem).join("")}</tbody>
              <tfoot><tr class="total"><td colspan="4">Jumlah harga barang / jasa</td><td class="angka tot">0</td><td></td></tr></tfoot></table></div>
            <button class="tombol" type="button" data-tambah-item>＋ Tambah item</button></div>
          <div class="isian"><label class="wajib" for="sp_nilai">Nilai SP (Rp)</label><input id="sp_nilai" inputmode="decimal" value="${c.nilai ? App.rp(c.nilai) : ""}">
            <div class="kecil">Termasuk PPN / ongkos kirim bila ada. Dikosongkan = jumlah rincian. <a href="#" data-samakan>Samakan dengan jumlah rincian</a></div></div>
          <div class="isian"><label for="sp_ket">Keterangan</label><textarea id="sp_ket" rows="2">${App.esc(c.ket || "")}</textarea></div>
        </div>
        <div class="dialog-kaki"><button class="tombol" type="button" data-batal>Batal</button><button class="tombol utama" type="button" data-simpan>Simpan</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("close", () => dlg.remove());
      App.pasangCari(dlg.querySelector(".pilih-cari"), pilKeg);
      const tbody = dlg.querySelector(".edit-item tbody");
      const bacaItem = () => [...tbody.rows].map((tr) => {
        const g = (f) => tr.querySelector(`[data-f="${f}"]`).value.trim();
        return { nama: g("nama"), jumlah: App.angka(g("jumlah")) || 0, satuan: g("satuan"), harga: App.angka(g("harga")) || 0 };
      });
      const hitung = () => {
        let tot = 0;
        [...tbody.rows].forEach((tr, i) => { const x = bacaItem()[i]; const s = x.jumlah * x.harga; tot += s; tr.querySelector(".sub").textContent = s ? App.rp(s) : "-"; });
        dlg.querySelector(".tot").textContent = App.rp(tot);
        return tot;
      };
      tbody.oninput = hitung;
      tbody.onclick = (e) => { if (e.target.closest("[data-hapus-item]")) { e.target.closest("tr").remove(); hitung(); } };
      dlg.querySelector("[data-tambah-item]").onclick = () => { tbody.insertAdjacentHTML("beforeend", barisItem({})); tbody.lastElementChild.querySelector("input").focus(); };
      dlg.querySelector("[data-samakan]").onclick = (e) => { e.preventDefault(); dlg.querySelector("#sp_nilai").value = App.rp(hitung()); };
      dlg.querySelector("[data-batal]").onclick = () => dlg.close();
      hitung();
      dlg.querySelector("[data-simpan]").onclick = async (e) => {
        const v = (id) => dlg.querySelector("#" + id).value.trim();
        const paket = v("sp_paket");
        if (!paket) return App.toast("“Nama paket” wajib diisi.");
        const lk = v("sp_keg"), kg = pilKeg.find((x) => x.label === lk);
        if (lk && !kg) return App.toast("“Sub-kegiatan”: pilih dari daftar yang ada.");
        const items = bacaItem().filter((x) => x.nama || x.jumlah || x.harga);
        if (items.some((x) => !x.nama)) return App.toast("Ada item rincian tanpa nama barang / jasa.");
        const nilai = v("sp_nilai") ? App.angka(v("sp_nilai")) : items.reduce((s, x) => s + x.jumlah * x.harga, 0);
        if (!nilai) return App.toast("“Nilai SP” wajib diisi (atau isi rincian barangnya).");
        const noSp = v("sp_no");
        if (noSp && kontrakSemua.some((k) => k.id !== c.id && String(k.noSp || "").trim().toLowerCase() === noSp.toLowerCase()) &&
          !confirm("Nomor SP " + noSp + " sudah dipakai kontrak lain. Tetap simpan?")) return;
        e.target.disabled = true;
        try {
          let idPny = c.penyedia || "";
          const nmPny = v("sp_pny");
          if (!nmPny) idPny = "";
          else {
            const ada = penyedia.find((p) => String(p.nama).trim().toLowerCase() === nmPny.toLowerCase());
            if (ada) idPny = ada.id;
            else { idPny = "pny_m" + Date.now().toString(36); await App.db.simpan("penyedia", { id: idPny, nama: nmPny, _sumber: "Tambah SP e-Katalog" }); }
          }
          const d = Object.assign({}, baru ? {} : c, {
            id: c.id || "spm_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            tahun: c.tahun || T, metode: "e-Katalog",
            paket, kegiatan: kg ? kg.nilai : "", penyedia: idPny, noSp, tglSp: v("sp_tgl"),
            status: v("sp_status"), nilai, rincian: items, ket: v("sp_ket"),
          });
          if (baru) d.termin = "Tahap I";
          await App.db.simpan("kontrak", d);
          dlg.close();
          App.toast(baru ? "✅ SP ditambahkan." : "✅ SP diperbarui.");
          if (kg && st.pilih) st.pilih = kg.nilai;
          try { sessionStorage.setItem("kontrak_ekatalog", JSON.stringify(st)); } catch (x) {}
          await App.segarkan();
          if (baru && kg && items.length) App.muatSkrip("inti/rekening-sp.js").then(() => App.cocokkanSp([d])).catch((x) => console.error(x));   // sama seperti sesudah upload
        } catch (x) {
          e.target.disabled = false;
          App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin mengubah Kontrak." : "Gagal menyimpan: " + x.message, 6000);
        }
      };
      dlg.showModal();
      dlg.querySelector("#sp_paket").focus();
    }

    function gambar() {
      try { sessionStorage.setItem("kontrak_ekatalog", JSON.stringify(st)); } catch (e) {}
      el.querySelector(".wadah-cetak").innerHTML = halaman();
      const dalam = !!st.pilih || !!(st.rekap && st.rek);
      el.querySelector("[data-bar-kembali]").hidden = !dalam;
      el.querySelector(".p-rekap").hidden = dalam;
      const ti = el.querySelector("[data-impor]");
      if (ti) ti.textContent = st.pilih && st.pilih !== "_tanpa" ? "⤒ Upload SP untuk sub-kegiatan ini (PDF)" : "⤒ Upload SP (sub-kegiatan dari kode di nama file)";
      document.getElementById("kop-cetak").innerHTML = "";
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 8mm 10mm; }</style>
      <h1>Kontrak e-Katalog</h1>
      <p class="ket">Surat Pesanan e-Katalog per sub-kegiatan, dibandingkan dengan pagu DPA / DPA Perubahan. Klik sub-kegiatan untuk daftar SP, klik SP untuk rincian barang/jasanya. Pilih <b>Rekap</b> untuk melihat per rekening belanja.${bisaImpor ? " <b>Upload per sub-kegiatan:</b> klik “⤒ Upload SP” di baris sub-kegiatannya, lalu pilih file PDF SP-nya (boleh beberapa sekaligus, satu file = satu belanja/kontrak)." : ""}</p>
      <div class="tak-cetak">${App.pitaBidang()}</div>
      <div class="kartu tak-cetak"><div class="baris-alat">
        ${bisaImpor ? '<button class="tombol utama" type="button" data-impor>⤒ Upload SP</button><input type="file" accept=".pdf" multiple hidden data-file>' : ""}
        ${bisaUbah ? '<button class="tombol" data-tambah-sp>＋ Tambah SP</button>' : ""}
        <label class="centang-ringan p-rekap">Rekap: <select class="s-rekap">${[["", "Per sub-kegiatan"], ["subrek", "Per sub-kegiatan + rekening belanja"], ["rek", "Per rekening belanja"], ["ad", `Sebelum & sesudah adendum (${spAd.length} kontrak)`], ["cocok", "Cocokkan nilai kontrak & PPN"]].map(([v, t]) => `<option value="${v}"${v === st.rekap ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <label class="centang-ringan"><input type="checkbox" class="s-semua"${st.semuaSub ? " checked" : ""}> Tampilkan semua sub-kegiatan</label>
        <button class="tombol" type="button" data-rek-sp title="Rekening belanja tiap barang di SP, mengikuti DPA sub-kegiatannya">🔗 Cocokkan SP – DPA</button>
        <button class="tombol" data-cetak>🖨 Cetak</button>
        <button class="tombol" type="button" data-pdf>⤓ PDF</button><button class="tombol" data-excel>⤓ Excel</button>
        <span class="kecil">${ekat.length} SP e-Katalog · TA ${T}</span>
      </div></div>
      <div class="tak-cetak" data-bar-kembali hidden style="position:sticky;top:70px;z-index:4;margin:0 0 10px;width:max-content"><button class="tombol utama" type="button" data-kembali style="box-shadow:0 2px 8px rgba(0,0,0,.25)">← Kembali ke rekap</button></div>
      <div class="wadah-cetak"></div>`;
    // upload SP: dari halaman satu sub-kegiatan / tombol di barisnya → semua file masuk ke sub-kegiatan itu
    let tujuanUpload = "";
    let gulir = 0;   // letak layar di rekap sebelum masuk ke daftar
    const f = el.querySelector("[data-file]");
    const upload = (kid) => { tujuanUpload = kid && kid !== "_tanpa" ? kid : ""; f.click(); };
    if (bisaImpor) {
      el.querySelector("[data-impor]").onclick = () => upload(st.pilih);
      // sesudah impor: barang SP dicocokkan ke DPA (rekeningnya ditetapkan), lalu disinkronkan ke Master Barang (seperti Pusat Upload)
      const sesudah = async (docs) => { App.db.lupakan(); await App.segarkan(); try { await App.muatSkrip("inti/rekening-sp.js"); await App.cocokkanSp(docs); App.segarkan(); } catch (e) { console.error(e); } };
      f.onchange = async () => { const fs = [...f.files]; f.value = ""; if (fs.length) await App.imporSp(fs, Object.assign(tujuanUpload ? { kegiatan: tujuanUpload } : {}, { sesudah })); };
    }
    // 🏷 rekening tiap barang SP: periksa & tetapkan (Admin), selain Admin hanya melihat
    const tRek = el.querySelector("[data-rek-sp]");
    tRek.onclick = async () => {
      await App.muatSkrip("inti/rekening-sp.js");
      if (await App.rekeningSp({ sub: st.pilih && st.pilih !== "_tanpa" ? st.pilih : "" })) App.segarkan();
    };
    App.muatSkrip("inti/persediaan.js").then(() => App.muatSkrip("inti/rekening-sp.js")).then(() => App.db.semua("barang").catch(() => [])).then((barang) => {
      D = { tahun: T, kontrak: kontrakSemua, petaKeg, barang };
      if (st.rekap && !st.pilih && el.querySelector(".s-rekap")) gambar();
      const salah = ekat.filter((c) => App.Persediaan.cekSp(c).masalah.length).length, oC = el.querySelector('.s-rekap option[value="cocok"]');
      if (salah && oC) oC.textContent += ` (${salah} perlu diperiksa)`;
      const n = App.barisRekeningSp(D).filter((r) => r.status === "periksa" || r.status === "tidak").length;
      if (n) tRek.textContent = `🔗 Cocokkan SP – DPA (${n} perlu diperiksa)`;
    }).catch((x) => console.error(x));
    if (bisaUbah) el.querySelector("[data-tambah-sp]").onclick = () => formSp(null);
    el.querySelector(".s-semua").onchange = (e) => { st.semuaSub = e.target.checked; gambar(); };
    el.querySelector(".s-rekap").onchange = (e) => { st.rekap = e.target.value; st.rek = null; gambar(); };
    el.querySelector("[data-kembali]").onclick = () => { if (st.pilih) st.pilih = ""; else st.rek = null; gambar(); window.scrollTo(0, gulir); };
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-pdf]").onclick = () => App.unduh("pdf", el.querySelector(".wadah-cetak"));
    el.querySelector("[data-excel]").onclick = () => App.unduh("excel", el.querySelector(".wadah-cetak"));   // seperti cetakan
    el.querySelector(".wadah-cetak").onclick = async (e) => {
      if (e.target.closest("select")) return;   // pilihan sub-kegiatan SP tanpa sub-kegiatan
      if (e.target.closest("[data-simpan-keg]")) {
        const pilih = [...el.querySelectorAll("[data-set-keg]")].filter((s) => s.value);
        if (!pilih.length) return App.toast("Pilih dulu sub-kegiatan untuk minimal satu SP.", 5000);
        try {
          await App.db.simpanBanyak("kontrak", pilih.map((s) => Object.assign({}, ekat.find((x) => x.id === s.dataset.setKeg), { kegiatan: s.value })));
          App.db.lupakan("kontrak");
          App.toast(`✅ ${pilih.length} SP dipindahkan ke sub-kegiatannya.`, 5000);
          if (pilih.length === (perKeg._tanpa || []).length) st.pilih = "";
          try { sessionStorage.setItem("kontrak_ekatalog", JSON.stringify(st)); } catch (x) {}
          await App.segarkan();
          App.muatSkrip("inti/rekening-sp.js").then(() => App.cocokkanSp(pilih.map((s) => ({ id: s.dataset.setKeg })))).catch((x) => console.error(x));   // barang SP ikut ke sub-kegiatan barunya di Master Barang
        } catch (x) { App.toast("Gagal menyimpan: " + x.message, 6000); }
        return;
      }
      const up = e.target.closest("[data-upload-keg]");
      if (up) return upload(up.dataset.uploadKeg);
      const ub = e.target.closest("[data-ubah-sp]"), hp = e.target.closest("[data-hapus-sp]");
      if (ub) return formSp(ekat.find((x) => x.id === ub.dataset.ubahSp));
      if (hp) { const c = ekat.find((x) => x.id === hp.dataset.hapusSp); return c && hapusSp(c); }
      const sp = e.target.closest("[data-sp]");
      if (sp) return rincianSp(sp.dataset.sp);
      const rk = e.target.closest("[data-rek]");
      if (rk) { gulir = window.scrollY; st.rek = { kd: rk.dataset.rek, kid: rk.dataset.rekKeg || "" }; gambar(); window.scrollTo(0, 0); return; }
      const tr = e.target.closest("[data-keg]");
      if (tr && !st.pilih) { gulir = window.scrollY; st.pilih = tr.dataset.keg; gambar(); window.scrollTo(0, 0); }
    };
    if (st.pilih && st.pilih !== "_tanpa" && !petaKeg[st.pilih]) st.pilih = "";
    gambar();
  },
});
