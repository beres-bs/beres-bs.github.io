/* Modul: Cetak Rincian & Rekap Persediaan per bulan
   Format mengikuti file "REKAP PERSEDIAAN Jan s.d Des 2026 Bappeda litbang.xlsx"
   (Daftar Barang Persediaan / Stock Opname — Permendagri 108 Tahun 2016).
   Bisa satu bulan atau seluruh bulan (Januari–Desember) sekaligus; cetak F4 mendatar / ekspor Excel. */
App.daftarModul({
  id: "cetak-persediaan",
  judul: "Cetak Rincian & Rekap",
  ikon: "🖨️",
  async tampil(el) {
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, K = App.K, kop = K.kop || {};
    const D = await P.muat();
    const pj = await P.pejabat();
    const adaKeluar = D.keluar.length > 0;
    const st = { bulan: App.bulanIni(), semua: false, rekap: true, rincian: true, habisPakai: !adaKeluar, semuaBarang: false, bidang: null };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("cetak_persediaan") || "{}")); } catch (e) {}
    st.bidang = P.bidangSah(st.bidang == null ? "" : st.bidang);   // seluruh OPD hanya untuk Admin
    const n = P.n;
    // lot bulan m dalam cakupan bidang, digabung per barang + harga, dengan daftar sumber sub-kegiatan
    const lotBulan = (m) => P.gabungLot(P.hitungPeriode(D, m, m, { habisPakai: st.habisPakai }).filter((l) => P.dalamBidang(D, l.sub, st.bidang)));
    const sumber = (subs) => App.esc([...new Set(subs)].map((s) => P.labelSub(D, s)).join("; "));

    const kepala = (judul, m) => `
      <div class="ctk-judul">${App.esc(judul)}<br>TRIWULAN ${P.triwulan(m)}<br>Per ${P.akhirBulan(D.tahun, m)} ${App.BULAN[m - 1]} ${D.tahun}</div>
      <table class="ctk-info"><tbody>
        <tr><td>Nama Perangkat Daerah</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td></tr>
        <tr><td>Pengguna Barang</td><td>: ${App.esc(pj.pengguna.nama || "")}</td></tr>
        <tr><td>Kuasa Pengguna Barang *)</td><td>: ${App.esc(kop.kuasaPenggunaBarang || "-")}</td></tr>
        ${st.bidang !== "" ? `<tr><td>Bidang</td><td>: ${App.esc(P.labelBidang(st.bidang))}</td></tr>` : ""}
      </tbody></table>`;
    const kaki = (m) => `
      <div class="ctk-catatan">*) Bagi OPD yang memiliki UPTD<br>**) Diisi disesuaikan jenis komponen barang dengan pembelian oleh Perangkat Daerah</div>
      <div class="ttd ctk-ttd">
        <div class="ttd-kol"><div>MENGETAHUI :</div><div>Pengguna Barang / Kuasa Pengguna Barang</div><div class="ttd-ruang"></div>
          <div class="ttd-nama">${App.esc(pj.pengguna.nama || "(..................................)")}</div><div>${App.esc(P.nipCetak(pj.pengguna.nip))}</div></div>
        <div class="ttd-kol"></div>
        <div class="ttd-kol"><div>${App.esc(kop.kota || "")}, ${P.akhirBulan(D.tahun, m)} ${App.BULAN[m - 1]} ${D.tahun}</div><div>Pengurus Barang Pengguna / Pembantu Pengurus Barang</div><div class="ttd-ruang"></div>
          <div class="ttd-nama">${App.esc(pj.pengurus.nama || "(..................................)")}</div><div>${App.esc(P.nipCetak(pj.pengurus.nip))}</div></div>
      </div>`;
    // baris hierarki ASET LANCAR / A Barang Pakai Habis / 1 Alat/Bahan untuk kegiatan Kantor
    const hier = (t, kol) => [["", "ASET LANCAR"], ["A", "Barang Pakai Habis"], ["1", "Alat/Bahan untuk kegiatan Kantor"]]
      .map(([no, ur]) => `<tr class="ctk-tebal"><td class="tengah">${no}</td><td>${ur}</td>${kol(t)}<td class="kol-sumber tak-cetak"></td></tr>`).join("");

    // ---------- REKAP ----------
    function rekap(m) {
      const grup = P.perKelompok(lotBulan(m));
      const t = P.total(grup);
      const kol = (x) => `<td class="angka">${n(x.awalJ)}</td><td class="angka">${n(x.awalN)}</td><td class="angka">${n(x.beliJ)}</td><td class="angka">${n(x.beliN)}</td>
        <td class="angka">${n(x.pakaiJ)}</td><td class="angka">${n(x.pakaiN)}</td><td class="angka">${n(x.sisaJ)}</td><td class="angka">${n(x.sisaN)}</td>`;
      return `<section class="lembar-cetak" data-nama="Rekap ${App.BULAN[m - 1].slice(0, 3)}">
        ${kepala("REKAP DAFTAR BARANG PERSEDIAAN / STOCK OPNAME (" + (K.namaSingkatOpd || "BAPPEDA-LITBANG") + ")", m)}
        <table class="ctk-tabel"><thead>
          <tr><th rowspan="2">No</th><th rowspan="2">Uraian Nama Barang **)</th><th colspan="2">Saldo Bulan Lalu</th><th colspan="2">Pembelian</th><th colspan="2">Pemakaian</th><th colspan="2">Sisa Persediaan</th><th rowspan="2" class="kol-sumber tak-cetak">Sumber Sub Kegiatan</th></tr>
          <tr><th>Jumlah</th><th>Nilai</th><th>Jumlah</th><th>Nilai</th><th>Jumlah</th><th>Nilai</th><th>Jumlah</th><th>Nilai</th></tr>
          <tr class="ctk-nomor"><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th><th>8</th><th>9 (3+5-7)</th><th>10 (4+6-8)</th><th class="kol-sumber tak-cetak"></th></tr>
        </thead><tbody>
          ${hier(t, kol)}
          ${grup.map((x) => `<tr><td></td><td class="ctk-isi1">- ${App.esc(x.kelompok)}</td>${kol(x)}<td class="kecil kol-sumber tak-cetak">${sumber(x.lots.flatMap((l) => l.subs))}</td></tr>`).join("")}
          <tr class="ctk-tebal ctk-jumlah"><td></td><td class="tengah">Jumlah</td>${kol(t)}<td class="kol-sumber tak-cetak"></td></tr>
        </tbody></table>${kaki(m)}</section>`;
    }

    // ---------- RINCIAN ----------
    function rincian(m) {
      const grup = P.perKelompok(lotBulan(m));
      const t = P.total(grup);
      const kolG = (x) => `<td class="angka">${n(x.awalJ)}</td><td></td><td class="angka">${n(x.awalN)}</td><td class="angka">${n(x.beliJ)}</td><td></td><td class="angka">${n(x.beliN)}</td>
        <td class="angka">${n(x.pakaiJ)}</td><td></td><td class="angka">${n(x.pakaiN)}</td><td class="angka">${n(x.sisaJ)}</td><td class="angka">${n(x.sisaN)}</td>`;
      const kolL = (l) => `<td class="angka">${n(l.awal)}</td><td class="angka">${n(l.harga)}</td><td class="angka">${n(l.awal * l.harga)}</td>
        <td class="angka">${n(l.beli)}</td><td class="angka">${n(l.harga)}</td><td class="angka">${n(l.beli * l.harga)}</td>
        <td class="angka">${n(l.pakai)}</td><td class="angka">${n(l.harga)}</td><td class="angka">${n(l.pakai * l.harga)}</td>
        <td class="angka">${n(l.sisa)}</td><td class="angka">${n(l.sisa * l.harga)}</td>`;
      const adaGerak = (l) => l.awal || l.beli || l.pakai || l.sisa;
      let baris = "";
      grup.forEach((x) => {
        baris += `<tr class="ctk-tebal"><td></td><td class="ctk-isi1">- ${App.esc(x.kelompok)}</td>${kolG(x)}<td class="kol-sumber tak-cetak"></td></tr>`;
        x.lots.filter((l) => st.semuaBarang || adaGerak(l)).forEach((l) => {
          baris += `<tr><td></td><td class="ctk-isi2">- ${App.esc(l.barang.nama)}${l.barang.satuan ? " (" + App.esc(l.barang.satuan) + ")" : ""}</td>${kolL(l)}<td class="kecil kol-sumber tak-cetak">${sumber(l.subs)}</td></tr>`;
        });
      });
      return `<section class="lembar-cetak" data-nama="Rincian ${App.BULAN[m - 1].slice(0, 3)}">
        ${kepala("DAFTAR BARANG PERSEDIAAN / STOCK OPNAME", m)}
        <table class="ctk-tabel"><thead>
          <tr><th rowspan="2">No</th><th rowspan="2">Uraian Nama Barang **)</th><th colspan="3">Saldo Bulan Lalu</th><th colspan="3">Pembelian</th><th colspan="3">Pemakaian</th><th colspan="2">Sisa Persediaan</th><th rowspan="2" class="kol-sumber tak-cetak">Sumber Sub Kegiatan</th></tr>
          <tr><th>Jumlah</th><th>Harga Satuan</th><th>Nilai</th><th>Jumlah</th><th>Harga Satuan</th><th>Nilai</th><th>Jumlah</th><th>Harga Satuan</th><th>Nilai</th><th>Jumlah</th><th>Nilai</th></tr>
          <tr class="ctk-nomor"><th>1</th><th>2</th><th>3</th><th></th><th>4</th><th>5</th><th></th><th>6</th><th>7</th><th></th><th>8</th><th>9 (3+5-7)</th><th>10 (4+6-8)</th><th class="kol-sumber tak-cetak"></th></tr>
        </thead><tbody>
          ${hier(t, kolG)}
          ${baris}
          <tr class="ctk-tebal ctk-jumlah"><td></td><td class="tengah">Jumlah</td>${kolG(t)}<td class="kol-sumber tak-cetak"></td></tr>
        </tbody></table>${kaki(m)}</section>`;
    }

    function gambar() {
      try { sessionStorage.setItem("cetak_persediaan", JSON.stringify(st)); } catch (e) {}
      const bulan = st.semua ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [Number(st.bulan)];
      let html = "";
      bulan.forEach((m) => { if (st.rekap) html += rekap(m); if (st.rincian) html += rincian(m); });
      el.querySelector(".wadah-cetak").innerHTML = html || '<div class="pita">Centang Rekap dan/atau Rincian.</div>';
      document.getElementById("kop-cetak").innerHTML = "";
    }

    async function keExcel() {
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
      const wb = XLSX.utils.book_new();
      el.querySelectorAll(".lembar-cetak").forEach((s) => {
        const judul = [...s.querySelector(".ctk-judul").innerText.split("\n")].map((x) => [x]);
        const info = [...s.querySelectorAll(".ctk-info tr")].map((tr) => [...tr.children].map((td) => td.innerText));
        const ws = XLSX.utils.aoa_to_sheet(judul.concat([[]], info, [[]]));
        const tb = s.querySelector(".ctk-tabel").cloneNode(true);
        tb.querySelectorAll(".kol-sumber").forEach((x) => x.remove());   // kolom sumber sub-kegiatan hanya di layar
        XLSX.utils.sheet_add_dom(ws, tb, { origin: -1, raw: true });
        const ttd = [...s.querySelectorAll(".ttd-kol")].map((k) => k.innerText.split("\n").filter(Boolean));
        XLSX.utils.sheet_add_aoa(ws, [[], ["*) Bagi OPD yang memiliki UPTD"], ["**) Diisi disesuaikan jenis komponen barang dengan pembelian oleh Perangkat Daerah"], [],
          ...[0, 1, 2, 3, 4].map((i) => ["", (ttd[0] || [])[i] || "", "", "", "", "", "", "", (ttd[2] || [])[i] || ""])], { origin: -1 });
        ws["!cols"] = [{ wch: 5 }, { wch: 46 }].concat(Array(11).fill({ wch: 14 }));
        XLSX.utils.book_append_sheet(wb, ws, s.dataset.nama.slice(0, 31));
      });
      XLSX.writeFile(wb, "Persediaan " + (st.semua ? "Jan-Des" : App.BULAN[st.bulan - 1]) + " " + D.tahun + (st.bidang !== "" ? " - " + P.labelBidang(st.bidang).replace(/[\\/:*?"<>|]/g, " ").slice(0, 60) : "") + ".xlsx");
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 5mm 10mm 6mm; }
        @media print { .cetak-rr .ctk-judul { font-size: 12.5px; line-height: 1.3; margin: 0 0 4px; } .cetak-rr .ctk-info { margin-bottom: 4px; } .cetak-rr .ctk-info td { font-size: 11px; padding: 0 10px 0 0; } .cetak-rr .ctk-catatan { margin: 4px 0 6px; font-size: 10px; } .cetak-rr .ctk-ttd .ttd-ruang { height: 50px; } }</style>
      <h1>Cetak Rincian &amp; Rekap Persediaan</h1>
      <p class="ket">Daftar Barang Persediaan / Stock Opname format sama dengan file REKAP PERSEDIAAN. Kolom “Sumber Sub Kegiatan” hanya tampil di layar (tidak ikut dicetak / Excel). ${App.adalahAdmin() ? "Admin dapat mencetak seluruh OPD atau per bidang." : "Dicetak untuk bidang Anda (rekap & rincian seluruh OPD khusus Admin)."} Dicetak F4 mendatar.</p>
      <div class="kartu tak-cetak">
        <div class="baris-alat">
          <label>Cakupan <select class="c-bidang" style="max-width:360px">${P.pilihanBidang().map((o) => `<option value="${App.esc(o.nilai)}"${o.nilai === st.bidang ? " selected" : ""}>${App.esc(o.label)}</option>`).join("")}</select></label>
          <label>Bulan <select class="c-bulan">${App.pilihanBulan().map((b) => `<option value="${b.nilai}"${b.nilai == st.bulan ? " selected" : ""}>${b.label}</option>`).join("")}</select></label>
          <label class="centang-ringan"><input type="checkbox" class="c-semua"${st.semua ? " checked" : ""}> Seluruh bulan (Januari–Desember)</label>
          <label class="centang-ringan"><input type="checkbox" class="c-rekap"${st.rekap ? " checked" : ""}> Rekap</label>
          <label class="centang-ringan"><input type="checkbox" class="c-rincian"${st.rincian ? " checked" : ""}> Rincian</label>
        </div>
        <div class="baris-alat">
          <label class="centang-ringan"><input type="checkbox" class="c-habis"${st.habisPakai ? " checked" : ""}> Pemakaian = saldo + pembelian (barang habis pakai, sisa 0)</label>
          <label class="centang-ringan"><input type="checkbox" class="c-semuabarang"${st.semuaBarang ? " checked" : ""}> Rincian: tampilkan juga barang tanpa transaksi</label>
        </div>
        <div class="baris-alat">
          <button class="tombol utama" data-cetak>🖨 Cetak</button>
          <button class="tombol" data-excel>⤓ Ekspor Excel</button>
          <span class="kecil">${adaKeluar ? "Barang Keluar sudah diisi — matikan pilihan “habis pakai” bila pemakaian ingin diambil dari Barang Keluar." : "Barang Keluar belum diisi: pemakaian dianggap sama dengan pembelian."}</span>
        </div>
      </div>
      <div class="wadah-cetak cetak-rr"></div>`;
    const ikat = (sel, kunci, ambil) => (el.querySelector(sel).onchange = (e) => { st[kunci] = ambil(e.target); gambar(); });
    ikat(".c-bidang", "bidang", (x) => x.value);
    ikat(".c-bulan", "bulan", (x) => Number(x.value));
    ikat(".c-semua", "semua", (x) => x.checked);
    ikat(".c-rekap", "rekap", (x) => x.checked);
    ikat(".c-rincian", "rincian", (x) => x.checked);
    ikat(".c-habis", "habisPakai", (x) => x.checked);
    ikat(".c-semuabarang", "semuaBarang", (x) => x.checked);
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-excel]").onclick = () => keExcel().catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
    gambar();
  },
});
