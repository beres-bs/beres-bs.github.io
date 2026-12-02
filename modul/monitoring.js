/* Modul: Monitoring Bidang (Admin — menu Lainnya)
   Bidang & sub-kegiatan mana yang belum mengerjakan input persediaan, s.d. bulan tertentu:
     🔴 kontrak sudah ada tetapi Barang Masuk belum diinput
     🟠 rincian kontrak kosong / barang masuk belum sesuai volume kontrak / pemakaian (Barang Keluar) belum diinput
     🟡 ada barang persediaan di DPA tetapi belum ada kontrak / pembelian
     🟢 sudah diinput
     ⚪ sub-kegiatan tanpa barang persediaan (disembunyikan, bisa ditampilkan)
   Sumber: Sub-Kegiatan, Kontrak, Barang Masuk / Keluar, Master Barang (DPA & kontrak). */
App.daftarModul({
  id: "monitoring",
  judul: "Monitoring Bidang",
  ikon: "📋",
  async tampil(el) {
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, K = App.K;
    const D = await P.muat();
    const NIHIL = (await App.db.semua("nihil").catch(() => [])).filter((x) => x.tahun == null || x.tahun == D.tahun);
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
        const lapor = transBln ? "ada" : NIHIL.some((x) => x.kegiatan === k.id && Number(x.bulan) === m) ? "nihil" : "belum";
        let s, ket = "";
        if (!kontrak.length && !nDpa && !nMasuk) s = "abu";
        else if (kontrak.length && !nMasuk) s = "merah";
        else if (tanpaRincian) { s = "oranye"; ket = tanpaRincian + " kontrak belum ada rincian barangnya"; }
        else if (tgtKontrak && beliN < tgtKontrak * 0.999) { s = "oranye"; ket = "Barang Masuk baru " + Math.round((beliN / tgtKontrak) * 100) + "% dari nilai kontrak"; }
        else if (adaKeluar && nMasuk && !pakaiN) { s = "oranye"; ket = "Pemakaian (Barang Keluar) belum diinput"; }
        else if (!kontrak.length && !nMasuk) s = "kuning";
        else s = "hijau";
        return { k, bidang: App.bidangSubKeg(k), kontrak, nilaiKontrak: kontrak.reduce((t, c) => t + (Number(c.nilai) || 0), 0), tanpaRincian,
          nMasuk, beliN, nKeluar, pakaiN, target, tgtKontrak, tgtDpa, persen, akhir, s, lapor, ket: ket || STATUS[s].teks };
      });
    }

    function gambar() {
      try { sessionStorage.setItem("monitoring_bidang", JSON.stringify(st)); } catch (e) {}
      const m = Number(st.bulan);
      const data = hitung();
      const tampil = data.filter((d) => (st.semua || d.s !== "abu") && (!st.masalah || ["merah", "oranye"].includes(d.s)));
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
        rS += `<tr class="ctk-tebal"><td colspan="10">${App.esc(b)}</td></tr>`;
        ds.forEach((d) => {
          rS += `<tr><td class="kecil">${App.esc(d.k.kode || "")}<br>${App.esc(d.k.nama || "")}</td>
            <td class="angka">${d.kontrak.length || "-"}${d.kontrak.length ? `<div class="kecil">Rp ${App.rp(d.nilaiKontrak)}</div>` : ""}</td>
            <td class="angka">${d.kontrak.length ? (d.tanpaRincian ? `<span style="color:var(--bahaya)">${d.tanpaRincian} kosong</span>` : "lengkap") : "-"}</td>
            <td class="angka">${d.nMasuk || "-"}${d.nMasuk ? `<div class="kecil">Rp ${App.rp(d.beliN)}</div>` : ""}</td>
            <td class="angka">${d.nKeluar || (d.pakaiN ? "FIFO" : "-")}${d.pakaiN ? `<div class="kecil">Rp ${App.rp(d.pakaiN)}</div>` : ""}</td>
            <td class="angka">${d.persen == null ? "-" : Math.round(d.persen) + "%"}<div class="kecil">${d.tgtKontrak ? "dari kontrak" : d.tgtDpa ? "dari DPA" : ""}</div></td>
            <td class="kecil">${d.akhir ? App.esc(App.waktu(d.akhir._waktu)) + "<br>" + App.esc(d.akhir._oleh || "") : "<i>belum pernah</i>"}</td>
            <td class="kecil">${d.lapor === "ada" ? "✅ ada transaksi" : d.lapor === "nihil" ? "∅ nihil" : "⏳ belum"}</td>
            <td>${STATUS[d.s].ikon}</td><td class="kecil">${App.esc(d.ket)}</td></tr>`;
        });
      });
      const tanpaSub = D.kontrak.filter((c) => !c.kegiatan || !D.petaKeg[c.kegiatan]).length;
      const masukTanpaSub = D.masuk.filter((r) => r.jenis !== "Saldo awal" && (!r.kegiatan || !D.petaKeg[r.kegiatan])).length;
      el.querySelector(".wadah-cetak").innerHTML = `
        ${tanpaSub || masukTanpaSub ? `<div class="pita tak-cetak">⚠ ${tanpaSub ? `<b>${tanpaSub}</b> kontrak belum dipilih sub-kegiatannya (<a href="#/kontrak-ekatalog">Kontrak e-Katalog</a>). ` : ""}${masukTanpaSub ? `<b>${masukTanpaSub}</b> Barang Masuk (pembelian) tanpa sub-kegiatan (<a href="#/persediaan-sub">Persediaan per Sub-Kegiatan</a>).` : ""}</div>` : ""}
        <section class="lembar-cetak" data-nama="Monitoring">
          <div class="ctk-judul">MONITORING INPUT PERSEDIAAN PER BIDANG<br>S.D. ${App.esc(BLN[m - 1].toUpperCase())} ${T}</div>
          <p class="kecil"><b>A. Ringkasan per bidang</b> (sub-kegiatan yang punya barang persediaan di DPA, kontrak, atau pembelian)</p>
          <table class="ctk-tabel"><thead><tr><th>Bidang</th><th>Sub-kegiatan</th><th>⏳ Belum lapor ${App.esc(BLN[m - 1])}</th><th>🔴 Belum</th><th>🟠 Kurang</th><th>🟡 Belum beli</th><th>🟢 Sudah</th><th>Barang Masuk s.d. ${App.esc(BLN[m - 1])} (Rp)</th><th>Terakhir diinput</th><th>Status bidang</th></tr></thead>
            <tbody>${rB || '<tr><td colspan="10" class="kosong">Belum ada sub-kegiatan dengan barang persediaan. Isi Master Barang dari DPA terlebih dahulu.</td></tr>'}</tbody></table>
          <p class="kecil" style="margin-top:12px"><b>B. Rincian per sub-kegiatan</b>${st.masalah ? " — hanya yang 🔴 / 🟠" : ""}</p>
          <table class="ctk-tabel"><thead><tr><th>Sub-kegiatan</th><th>Kontrak</th><th>Rincian kontrak</th><th>Barang Masuk</th><th>Pemakaian</th><th>Realisasi</th><th>Terakhir diinput</th><th>Lapor ${App.esc(BLN[m - 1])}</th><th></th><th>Keterangan</th></tr></thead>
            <tbody>${rS || '<tr><td colspan="10" class="kosong">Tidak ada data sesuai saringan.</td></tr>'}</tbody></table>
          <div class="ctk-catatan">🔴 kontrak (bertanggal s.d. akhir bulan) sudah ada tetapi Barang Masuk belum diinput · 🟠 rincian kontrak kosong / Barang Masuk belum sesuai nilai kontrak${adaKeluar ? " / pemakaian belum diinput" : ""} · 🟡 ada barang persediaan di DPA tetapi belum ada kontrak/pembelian · 🟢 sudah diinput. Lapor bulan: ✅ ada barang masuk/keluar · ∅ dinyatakan nihil (tombol ∅ Nihil di Persediaan per Sub-Kegiatan) · ⏳ belum ada transaksi maupun pernyataan nihil. Realisasi = nilai Barang Masuk Jan s.d. bulan ini dibanding nilai kontrak (atau DPA bila belum ada kontrak).</div>
        </section>`;
      document.getElementById("kop-cetak").innerHTML = "";
    }

    async function keExcel() {
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
      const s = el.querySelector(".lembar-cetak");
      const ws = XLSX.utils.aoa_to_sheet(s.querySelector(".ctk-judul").innerText.split("\n").map((x) => [x]).concat([[]]));
      [...s.children].forEach((c) => {
        if (c.tagName === "P") XLSX.utils.sheet_add_aoa(ws, [[], [c.innerText]], { origin: -1 });
        else if (c.classList.contains("ctk-tabel")) XLSX.utils.sheet_add_dom(ws, c, { origin: -1, raw: true });
      });
      ws["!cols"] = [{ wch: 48 }].concat(Array(8).fill({ wch: 16 }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Monitoring");
      XLSX.writeFile(wb, "Monitoring Bidang s.d. " + BLN[st.bulan - 1] + " " + T + ".xlsx");
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 8mm 10mm; } .baris-merah td { background: #fdecea; }</style>
      <h1>Monitoring Bidang</h1>
      <p class="ket">Bidang dan sub-kegiatan mana yang belum mengerjakan input persediaan (kontrak → Barang Masuk → pemakaian), s.d. bulan yang dipilih. Khusus Admin.</p>
      <div class="kartu tak-cetak"><div class="baris-alat">
        <label>S.d. bulan <select class="c-bulan">${App.pilihanBulan().map((b) => `<option value="${b.nilai}"${b.nilai == st.bulan ? " selected" : ""}>${b.label}</option>`).join("")}</select></label>
        <label class="centang-ringan"><input type="checkbox" class="c-masalah"${st.masalah ? " checked" : ""}> Hanya yang 🔴 / 🟠</label>
        <label class="centang-ringan"><input type="checkbox" class="c-semua"${st.semua ? " checked" : ""}> Tampilkan juga sub-kegiatan tanpa persediaan ⚪</label>
        <button class="tombol" data-cetak>🖨 Cetak</button>
        <button class="tombol" data-excel>⤓ Excel</button>
      </div></div>
      <div class="wadah-cetak"></div>`;
    el.querySelector(".c-bulan").onchange = (e) => { st.bulan = Number(e.target.value); gambar(); };
    el.querySelector(".c-masalah").onchange = (e) => { st.masalah = e.target.checked; gambar(); };
    el.querySelector(".c-semua").onchange = (e) => { st.semua = e.target.checked; gambar(); };
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-excel]").onclick = () => keExcel().catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
    gambar();
  },
});
