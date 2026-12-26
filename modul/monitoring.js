/* Modul: Monitoring Input (Admin — menu Lainnya)
   Bidang & sub-kegiatan mana yang belum mengerjakan input persediaan, s.d. bulan tertentu:
     🔴 kontrak sudah ada tetapi Barang Masuk belum diinput
     🟠 rincian kontrak kosong / barang masuk belum sesuai volume kontrak / pemakaian (Barang Keluar) belum diinput
     🟡 ada barang persediaan di DPA tetapi belum ada kontrak / pembelian
     🟢 sudah diinput
     ⚪ sub-kegiatan tanpa barang persediaan (disembunyikan, bisa ditampilkan)
   Sumber: Sub-Kegiatan, Kontrak, Barang Masuk / Keluar, Master Barang (DPA & kontrak). */
App.daftarModul({
  id: "monitoring",
  judul: "Monitoring Input",
  ikon: "📋",
  async tampil(el) {
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, K = App.K;
    const D = await P.muat();
    const NIHIL = (await App.db.semua("nihil").catch(() => [])).filter((x) => x.tahun == null || x.tahun == D.tahun);
    const NR = await App.db.semua("nihilrek").catch(() => []);   // rekening dinihilkan Admin per sub-kegiatan
    // akun pengguna (online): untuk monitoring per akun — operator / PPTK / staf per sub-kegiatan
    let AKUN = null;
    if (App.mode === "firebase" && App.akun) { try { AKUN = (await App.akun.daftarAnggota()).filter((a) => a.aktif === true); } catch (e) { AKUN = null; } }
    const BUKAN_PENGINPUT = (pr) => App.adalahAdmin(pr) || pr.includes("Penyedia") || (pr.length && pr.every((x) => x === "Pimpinan" || x === "Operator Aset (KIB & KIR)" || x === "Operator SPJ"));
    const akunInput = (AKUN || []).filter((a) => !BUKAN_PENGINPUT(App.daftarPeranDari(a.peran)));
    // sub-kegiatan yang menjadi cakupan akun: per sub-kegiatan (kode) → per bidang → semua
    const subAkun = (a) => {
      const sub = App.daftarPeranDari(a.subKegiatan).filter(Boolean);
      if (sub.length) return D.kegiatan.filter((k) => sub.includes(k.kode));
      const bd = App.daftarPeranDari(a.bidang).filter(Boolean).map(App.namaBidang);
      return bd.length ? D.kegiatan.filter((k) => bd.includes(App.bidangSubKeg(k))) : D.kegiatan.slice();
    };
    const petaAkunSub = {};   // id sub → [akun]
    akunInput.forEach((a) => subAkun(a).forEach((k) => (petaAkunSub[k.id] = petaAkunSub[k.id] || []).push(a)));
    const olehAkun = (a) => (r) => a.nip && String(r._oleh || "").includes("(" + a.nip + ")");
    const T = D.tahun, BLN = App.BULAN, n = P.n;
    const kini = new Date();
    const st = { bulan: T == kini.getFullYear() ? kini.getMonth() + 1 : T < kini.getFullYear() ? 12 : 1, semua: false, masalah: false };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("monitoring_bidang") || "{}")); } catch (e) {}
    const adaKeluar = D.keluar.length > 0;   // praktik "habis pakai" (tanpa Barang Keluar) → pemakaian tidak dinilai
    const STATUS = {
      merah: { ikon: "🔴", urut: 0, teks: "Kontrak ada, Barang Masuk belum diinput" },
      oranye: { ikon: "🟠", urut: 1, teks: "" },
      kuning: { ikon: "🟡", urut: 2, teks: "Ada di DPA, belum ada kontrak / pembelian" },
      hijau: { ikon: "🟢", urut: 3, teks: "Sudah diinput" },
      abu: { ikon: "⚪", urut: 4, teks: "Tanpa barang persediaan" },
    };
    const waktuTerakhir = (rows) => rows.filter((r) => r._waktu).sort((a, b) => String(b._waktu).localeCompare(String(a._waktu)))[0];

    function hitung() {
      const m = Number(st.bulan);
      const batas = `${T}-${String(m).padStart(2, "0")}-${String(P.akhirBulan(T, m)).padStart(2, "0")}`;
      const lots = P.hitungPeriode(D, 1, m, { habisPakai: false });
      return D.kegiatan.slice().sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true })).map((k) => {
        const kontrak = D.kontrak.filter((c) => c.kegiatan === k.id && (!c.tglSp || c.tglSp <= batas));
        const tanpaRincian = kontrak.filter((c) => !(c.rincian || []).length).length;
        const ls = lots.filter((l) => l.sub === k.id);
        const beliN = ls.reduce((s, l) => s + l.beliKum * l.harga, 0), pakaiN = ls.reduce((s, l) => s + l.pakai * l.harga, 0);
        const nMasuk = D.masuk.filter((r) => r.kegiatan === k.id && r.jenis !== "Saldo awal" && (Number(r.bulan) || 1) <= m).length;
        const nKeluar = D.keluar.filter((r) => r.kegiatan === k.id && (Number(r.bulan) || 1) <= m).length;
        // saldo awal (stok akhir tahun lalu) — bila barang dari SP tahun ini dicatat sebagai saldo awal, tidak dihitung sebagai pembelian
        const saldo = D.masuk.filter((r) => r.kegiatan === k.id && r.jenis === "Saldo awal");
        const nSaldo = saldo.length, saldoN = saldo.reduce((s, r) => s + (Number(r.jumlah) || 0) * (Number(r.harga) || 0), 0);
        const saldoDariSp = saldo.filter((r) => String(r.id || "").startsWith("kb_") || /^SP /.test(r.sumber || "")).length;
        let tgtKontrak = 0, tgtDpa = 0, nDpa = 0, dibeliTgt = 0;
        D.barang.forEach((b) => {
          const tk = P.targetBarang(D, b, k.id, "kontrak", batas), td = P.targetBarang(D, b, k.id, "dpa", batas);
          if (tk && tk.v) tgtKontrak += tk.v * tk.h;
          if (td && td.v) { tgtDpa += td.v * td.h; nDpa++; }
          if ((tk && tk.v) || (td && td.v)) dibeliTgt += ls.filter((l) => l.barangId === b.id).reduce((s, l) => s + l.beliKum * l.harga, 0);
        });
        const target = tgtKontrak || tgtDpa;
        const persen = target ? Math.min(999, (beliN / target) * 100) : null;
        const akhir = waktuTerakhir(kontrak.concat(D.masuk.filter((r) => r.kegiatan === k.id), D.keluar.filter((r) => r.kegiatan === k.id), NIHIL.filter((x) => x.kegiatan === k.id)));
        // laporan bulan m: ada transaksi / dinyatakan nihil / belum
        const transBln = D.masuk.some((r) => r.kegiatan === k.id && r.jenis !== "Saldo awal" && Number(r.bulan) === m) || D.keluar.some((r) => r.kegiatan === k.id && Number(r.bulan) === m);
        // nihil: seluruh sub-kegiatan dinyatakan nihil bulan ini, ATAU semua rekening persediaannya dinihilkan Admin
        const kelTarget = new Set(D.barang.filter((b) => P.targetTampil(D, b, k.id, batas)).map((b) => P.kelompokDi(D, b, k.id)));
        const nihilRek = P.rekeningNihil(NR, k.id, T, m, m);
        const semuaRekNihil = kelTarget.size > 0 && [...kelTarget].every((g) => nihilRek.has(g));
        const lapor = transBln ? "ada" : NIHIL.some((x) => x.kegiatan === k.id && Number(x.bulan) === m) || semuaRekNihil ? "nihil" : "belum";
        let s, ket = "";
        if (!kontrak.length && !nDpa && !nMasuk) s = "abu";
        else if (kontrak.length && !nMasuk) { s = "merah"; if (saldoDariSp) ket = `Barang dari kontrak tercatat sebagai “Saldo awal” (${saldoDariSp} baris) — ubah Jenis menjadi “Pembelian” di Persediaan per Sub-Kegiatan › Januari › Barang Masuk`; }
        else if (tanpaRincian) { s = "oranye"; ket = tanpaRincian + " kontrak belum ada rincian barangnya"; }
        else if (tgtKontrak && beliN < tgtKontrak * 0.999) { s = "oranye"; ket = "Barang Masuk baru " + Math.round((beliN / tgtKontrak) * 100) + "% dari nilai kontrak"; }
        else if (adaKeluar && nMasuk && !pakaiN) { s = "oranye"; ket = "Pemakaian (Barang Keluar) belum diinput"; }
        else if (!kontrak.length && !nMasuk) s = "kuning";
        else s = "hijau";
        return { k, bidang: App.bidangSubKeg(k), kontrak, nilaiKontrak: kontrak.reduce((t, c) => t + (Number(c.nilai) || 0), 0), tanpaRincian,
          nMasuk, beliN, nKeluar, nSaldo, saldoN, saldoDariSp, pakaiN, target, tgtKontrak, tgtDpa, persen, akhir, s, lapor, ket: ket || STATUS[s].teks };
      });
    }

    function gambar() {
      try { sessionStorage.setItem("monitoring_bidang", JSON.stringify(st)); } catch (e) {}
      const m = Number(st.bulan);
      const data = hitung();
      const akunPilih = st.akun && akunInput.find((a) => a.uid === st.akun);
      const subPilih = akunPilih ? new Set(subAkun(akunPilih).map((k) => k.id)) : null;
      const tampil = data.filter((d) => (st.semua || d.s !== "abu") && (!st.masalah || ["merah", "oranye"].includes(d.s)) && (!subPilih || subPilih.has(d.k.id)));
      // C. per akun: cakupan, status sub-kegiatannya, input bulan ini & terakhir oleh akun itu
      let rA = "";
      if (AKUN) {
        const petaData = {}; data.forEach((d) => (petaData[d.k.id] = d));
        const namaUid = {}; (AKUN || []).forEach((a) => (namaUid[a.uid] = a.nama));
        const semuaInput = D.masuk.filter((r) => r.jenis !== "Saldo awal").concat(D.keluar, D.kontrak, NIHIL);
        const kunciB = (a) => { const bd = App.daftarPeranDari(a.bidang).filter(Boolean); const i = bd.length ? (K.bidang || []).indexOf(App.namaBidang(bd[0])) : -1; return i < 0 ? 99 : i; };
        akunInput.slice().sort((x, y) => kunciB(x) - kunciB(y) || String(x.nama).localeCompare(String(y.nama), "id")).forEach((a) => {
          const ds = subAkun(a).map((k) => petaData[k.id]).filter((d) => d && d.s !== "abu");
          const c = (x) => ds.filter((d) => d.s === x).length;
          const belumLapor = ds.filter((d) => d.lapor === "belum").length;
          const milik = semuaInput.filter(olehAkun(a));
          const blnIni = D.masuk.filter((r) => r.jenis !== "Saldo awal").concat(D.keluar).filter(olehAkun(a)).filter((r) => Number(r.bulan) === m).length;
          const akhir = waktuTerakhir(milik);
          const sub = App.daftarPeranDari(a.subKegiatan).filter(Boolean), bd = App.daftarPeranDari(a.bidang).filter(Boolean);
          const cak = sub.length ? sub.length + " sub-kegiatan" : bd.length ? bd.map(App.namaBidang).join(", ") : "Semua bidang";
          const merah = c("merah") > 0 || belumLapor > 0;
          rA += `<tr class="${merah ? "baris-merah" : ""}"><td>${App.esc(a.nama || "")}<div class="kecil">NIP ${App.esc(a.nip || "")}</div></td>
            <td class="kecil">${App.esc(App.labelPeran(a.peran).replace(/^\(|\)$/g, ""))}${a.atasan && namaUid[a.atasan] ? `<div>PPTK: ${App.esc(namaUid[a.atasan])}</div>` : ""}</td>
            <td class="kecil">${App.esc(cak)}</td><td class="angka">${ds.length || "-"}</td>
            <td class="angka">${belumLapor ? `<b>${belumLapor}</b>` : "-"}</td><td class="angka">${c("merah") || "-"}</td><td class="angka">${c("oranye") || "-"}</td><td class="angka">${c("hijau") || "-"}</td>
            <td class="angka">${blnIni || "-"}</td>
            <td class="kecil">${akhir ? App.esc(App.waktu(akhir._waktu)) : "<i>belum pernah menginput</i>"}</td></tr>`;
        });
      }
      const urutB = (K.bidang || []).concat([...new Set(data.map((d) => d.bidang))].filter((b) => !(K.bidang || []).includes(b)));
      // ringkasan per bidang
      let rB = "";
      urutB.forEach((b) => {
        const ds = data.filter((d) => d.bidang === b && d.s !== "abu");
        if (!ds.length) return;
        const c = (x) => ds.filter((d) => d.s === x).length;
        const akhir = waktuTerakhir(ds.map((d) => d.akhir).filter(Boolean));
        const belum = c("merah") > 0, kurang = c("oranye") > 0;
        const belumLapor = ds.filter((d) => d.lapor === "belum").length;
        rB += `<tr class="${belum ? "baris-merah" : ""}"><td>${App.esc(b)}</td><td class="angka">${ds.length}</td><td class="angka">${belumLapor ? `<b>${belumLapor}</b>` : "-"}</td><td class="angka">${c("merah") || "-"}</td><td class="angka">${c("oranye") || "-"}</td>
          <td class="angka">${c("kuning") || "-"}</td><td class="angka">${c("hijau") || "-"}</td><td class="angka">${n(ds.reduce((s, d) => s + d.beliN, 0))}</td>
          <td class="kecil">${akhir ? App.esc(App.waktu(akhir._waktu) + " · " + (akhir._oleh || "")) : "<i>belum pernah</i>"}</td>
          <td><b>${belum ? "🔴 Belum mengerjakan" : kurang ? "🟠 Belum lengkap" : c("hijau") ? "🟢 Sudah" : "🟡 Belum ada pembelian"}</b></td></tr>`;
      });
      // rincian per sub-kegiatan
      let rS = "";
      urutB.forEach((b) => {
        const ds = tampil.filter((d) => d.bidang === b).sort((x, y) => STATUS[x.s].urut - STATUS[y.s].urut || String(x.k.kode).localeCompare(String(y.k.kode), "id", { numeric: true }));
        if (!ds.length) return;
        rS += `<tr class="ctk-tebal"><td colspan="11">${App.esc(b)}</td></tr>`;
        ds.forEach((d) => {
          rS += `<tr><td class="kecil">${App.esc(d.k.kode || "")}<br>${App.esc(d.k.nama || "")}</td>
            <td class="angka">${d.kontrak.length || "-"}${d.kontrak.length ? `<div class="kecil">Rp ${App.rp(d.nilaiKontrak)}</div>` : ""}</td>
            <td class="angka">${d.kontrak.length ? (d.tanpaRincian ? `<span style="color:var(--bahaya)">${d.tanpaRincian} kosong</span>` : "lengkap") : "-"}</td>
            <td class="angka">${d.nMasuk || "-"}${d.nMasuk ? `<div class="kecil">Rp ${App.rp(d.beliN)}</div>` : ""}${d.nSaldo ? `<div class="kecil"${d.saldoDariSp ? ' style="color:var(--bahaya)"' : ""}>+ saldo awal ${d.nSaldo} baris<br>Rp ${App.rp(d.saldoN)}</div>` : ""}</td>
            <td class="angka">${d.nKeluar || (d.pakaiN ? "FIFO" : "-")}${d.pakaiN ? `<div class="kecil">Rp ${App.rp(d.pakaiN)}</div>` : ""}</td>
            <td class="angka">${d.persen == null ? "-" : Math.round(d.persen) + "%"}<div class="kecil">${d.tgtKontrak ? "dari kontrak" : d.tgtDpa ? "dari DPA" : ""}</div></td>
            <td class="kecil">${AKUN ? App.esc((petaAkunSub[d.k.id] || []).sort((x, y) => App.daftarPeranDari(y.subKegiatan).length - App.daftarPeranDari(x.subKegiatan).length).map((a) => a.nama).join(", ") || "— belum ada akun —") : "-"}</td>
            <td class="kecil">${d.akhir ? App.esc(App.waktu(d.akhir._waktu)) + "<br>" + App.esc(d.akhir._oleh || "") : "<i>belum pernah</i>"}</td>
            <td class="kecil">${d.lapor === "ada" ? "✅ ada transaksi" : d.lapor === "nihil" ? "∅ nihil" : "⏳ belum"}</td>
            <td>${STATUS[d.s].ikon}</td><td class="kecil">${App.esc(d.ket)}</td></tr>`;
        });
      });
      const tanpaSub = D.kontrak.filter((c) => !c.kegiatan || !D.petaKeg[c.kegiatan]).length;
      const masukTanpaSub = D.masuk.filter((r) => r.jenis !== "Saldo awal" && (!r.kegiatan || !D.petaKeg[r.kegiatan])).length;
      const salahSaldo = data.filter((d) => d.saldoDariSp);
      el.querySelector(".wadah-cetak").innerHTML = `
        ${tanpaSub || masukTanpaSub ? `<div class="pita tak-cetak">⚠ ${tanpaSub ? `<b>${tanpaSub}</b> kontrak belum dipilih sub-kegiatannya (<a href="#/kontrak-ekatalog">Kontrak e-Katalog</a>). ` : ""}${masukTanpaSub ? `<b>${masukTanpaSub}</b> Barang Masuk (pembelian) tanpa sub-kegiatan (<a href="#/persediaan-sub">Persediaan per Sub-Kegiatan</a>).` : ""}</div>` : ""}
        ${salahSaldo.length ? `<div class="pita tak-cetak">⚠ Barang dari kontrak/SP tahun ${T} tercatat sebagai <b>Saldo awal</b> (bukan Pembelian) di: ${salahSaldo.map((d) => `<b>${App.esc(d.k.kode || "")}</b> (${d.saldoDariSp} baris)`).join(", ")}.
          Saldo awal = sisa stok akhir tahun lalu, sehingga tidak dihitung sebagai Barang Masuk. Buka <a href="#/persediaan-sub">Persediaan per Sub-Kegiatan</a> › bulan Januari › Barang Masuk, ubah kolom Jenis menjadi “Pembelian”, pilih bulan BAST yang benar bila perlu, lalu Simpan.</div>` : ""}
        <section class="lembar-cetak" data-nama="Monitoring">
          <div class="ctk-judul">MONITORING INPUT PERSEDIAAN PER BIDANG, SUB-KEGIATAN & AKUN<br>S.D. ${App.esc(BLN[m - 1].toUpperCase())} ${T}</div>
          <p class="kecil"><b>A. Ringkasan per bidang</b> (sub-kegiatan yang punya barang persediaan di DPA, kontrak, atau pembelian)</p>
          <table class="ctk-tabel"><thead><tr><th>Bidang</th><th>Sub-kegiatan</th><th>⏳ Belum lapor ${App.esc(BLN[m - 1])}</th><th>🔴 Belum</th><th>🟠 Kurang</th><th>🟡 Belum beli</th><th>🟢 Sudah</th><th>Barang Masuk s.d. ${App.esc(BLN[m - 1])} (Rp)</th><th>Terakhir diinput</th><th>Status bidang</th></tr></thead>
            <tbody>${rB || '<tr><td colspan="10" class="kosong">Belum ada sub-kegiatan dengan barang persediaan. Isi Master Barang dari DPA terlebih dahulu.</td></tr>'}</tbody></table>
          <p class="kecil" style="margin-top:12px"><b>B. Rincian per sub-kegiatan</b>${st.masalah ? " — hanya yang 🔴 / 🟠" : ""}${akunPilih ? " — cakupan akun " + App.esc(akunPilih.nama) : ""}</p>
          <table class="ctk-tabel"><thead><tr><th>Sub-kegiatan</th><th>Kontrak</th><th>Rincian kontrak</th><th>Barang Masuk</th><th>Pemakaian</th><th>Realisasi</th><th>Akun penginput</th><th>Terakhir diinput</th><th>Lapor ${App.esc(BLN[m - 1])}</th><th></th><th>Keterangan</th></tr></thead>
            <tbody>${rS || '<tr><td colspan="11" class="kosong">Tidak ada data sesuai saringan.</td></tr>'}</tbody></table>
          <p class="kecil" style="margin-top:12px"><b>C. Rincian per akun</b> (operator / PPTK / staf per sub-kegiatan)</p>
          ${AKUN ? `<table class="ctk-tabel"><thead><tr><th>Akun</th><th>Peran</th><th>Cakupan</th><th>Sub-kegiatan persediaan</th><th>⏳ Belum lapor ${App.esc(BLN[m - 1])}</th><th>🔴 Belum</th><th>🟠 Kurang</th><th>🟢 Sudah</th><th>Input oleh akun ini bulan ${App.esc(BLN[m - 1])}</th><th>Terakhir menginput</th></tr></thead>
            <tbody>${rA || '<tr><td colspan="10" class="kosong">Belum ada akun operator / PPTK yang aktif.</td></tr>'}</tbody></table>`
            : `<div class="pita tak-cetak">Rincian per akun tampil setelah aplikasi <b>online</b> (daftar akun ada di server).</div>`}
          <div class="ctk-catatan">🔴 kontrak (bertanggal s.d. akhir bulan) sudah ada tetapi Barang Masuk belum diinput · 🟠 rincian kontrak kosong / Barang Masuk belum sesuai nilai kontrak${adaKeluar ? " / pemakaian belum diinput" : ""} · 🟡 ada barang persediaan di DPA tetapi belum ada kontrak/pembelian · 🟢 sudah diinput. Lapor bulan: ✅ ada barang masuk/keluar · ∅ dinyatakan nihil (tombol ∅ Nihil, atau semua rekening persediaannya dinihilkan Admin) · ⏳ belum ada transaksi maupun pernyataan nihil. Realisasi = nilai Barang Masuk Jan s.d. bulan ini dibanding nilai kontrak (atau DPA bila belum ada kontrak).</div>
        </section>`;
      document.getElementById("kop-cetak").innerHTML = "";
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 8mm 10mm; } .baris-merah td { background: #fdecea; }</style>
      <h1>Monitoring Input</h1>
      <p class="ket">Bidang dan sub-kegiatan mana yang belum mengerjakan input persediaan (kontrak → Barang Masuk → pemakaian), s.d. bulan yang dipilih — per bidang (A), per sub-kegiatan (B) dan per akun (C). Khusus Admin.</p>
      <div class="kartu tak-cetak"><div class="baris-alat">
        <label>S.d. bulan <select class="c-bulan">${App.pilihanBulan().map((b) => `<option value="${b.nilai}"${b.nilai == st.bulan ? " selected" : ""}>${b.label}</option>`).join("")}</select></label>
        ${AKUN ? `<label>Akun <select class="c-akun"><option value="">— semua akun —</option>${akunInput.slice().sort((x, y) => String(x.nama).localeCompare(String(y.nama), "id")).map((a) => `<option value="${App.esc(a.uid)}"${a.uid === st.akun ? " selected" : ""}>${App.esc(a.nama)} ${App.esc(App.labelPeran(a.peran))}</option>`).join("")}</select></label>` : ""}
        <label class="centang-ringan"><input type="checkbox" class="c-masalah"${st.masalah ? " checked" : ""}> Hanya yang 🔴 / 🟠</label>
        <label class="centang-ringan"><input type="checkbox" class="c-semua"${st.semua ? " checked" : ""}> Tampilkan juga sub-kegiatan tanpa persediaan ⚪</label>
        <button class="tombol" data-cetak>🖨 Cetak</button>
        <button class="tombol" type="button" data-pdf>⤓ PDF</button><button class="tombol" data-excel>⤓ Excel</button>
      </div></div>
      <div class="wadah-cetak"></div>`;
    el.querySelector(".c-bulan").onchange = (e) => { st.bulan = Number(e.target.value); gambar(); };
    if (el.querySelector(".c-akun")) el.querySelector(".c-akun").onchange = (e) => { st.akun = e.target.value; gambar(); };
    el.querySelector(".c-masalah").onchange = (e) => { st.masalah = e.target.checked; gambar(); };
    el.querySelector(".c-semua").onchange = (e) => { st.semua = e.target.checked; gambar(); };
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-pdf]").onclick = () => App.unduh("pdf", el.querySelector(".wadah-cetak"));
    el.querySelector("[data-excel]").onclick = () => App.unduh("excel", el.querySelector(".wadah-cetak"));   // seperti cetakan
    gambar();
  },
});
