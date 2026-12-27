/* Modul: Persediaan per Sub-Kegiatan
   Barang persediaan yang dibeli tiap sub-kegiatan (dari Barang Masuk), dikelompokkan per Bidang
   dan per jenis belanja (kelompok/kode rekening) — seperti tabel bantu "Bidang × ATK/Cover/Cetak/…"
   di sheet Rekap, untuk dicocokkan dengan LRA / SIPD Fungsional. Klik sub-kegiatan untuk rinciannya. */
App.daftarModul({
  id: "persediaan-subkeg",
  judul: "Persediaan per Sub-Kegiatan",
  ikon: "🧾",
  async tampil(el) {
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, K = App.K, kop = K.kop || {};
    const D = await P.muat();
    const pj = await P.pejabat();
    const rek = K.rekeningKelompok || {};
    const urutBidang = K.bidang || [];
    const st = { bulan: App.bulanIni(), kumulatif: false, pilih: "", semuaSub: false };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("persediaan_subkeg") || "{}")); } catch (e) {}
    const n = P.n;
    const periodeTeks = () => (st.kumulatif ? "Januari s.d. " : "") + App.BULAN[st.bulan - 1] + " " + D.tahun;
    const labelKeg = (k) => (k ? (k.kode ? k.kode + " " : "") + k.nama : "(Tanpa sub-kegiatan)");

    const ttd = () => `<div class="ttd ctk-ttd">
        <div class="ttd-kol"><div>MENGETAHUI :</div><div>Pengguna Barang / Kuasa Pengguna Barang</div><div class="ttd-ruang"></div>
          <div class="ttd-nama">${App.esc(pj.pengguna.nama || "(..................................)")}</div><div>${App.esc(P.nipCetak(pj.pengguna.nip))}</div></div>
        <div class="ttd-kol"></div>
        <div class="ttd-kol"><div>${App.esc(kop.kota || "")}, ${P.akhirBulan(D.tahun, st.bulan)} ${App.BULAN[st.bulan - 1]} ${D.tahun}</div><div>Pengurus Barang Pengguna</div><div class="ttd-ruang"></div>
          <div class="ttd-nama">${App.esc(pj.pengurus.nama || "(..................................)")}</div><div>${App.esc(P.nipCetak(pj.pengurus.nip))}</div></div></div>`;
    const kepala = (judul) => `<div class="ctk-judul">${App.esc(judul)}<br>${App.esc(periodeTeks())}</div>
      <table class="ctk-info"><tbody><tr><td>Nama Perangkat Daerah</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td></tr></tbody></table>`;

    // ---------- matriks Bidang / Sub-Kegiatan × kelompok ----------
    // hanya sub-kegiatan bidang akun ini (pembagian kerja per bidang)
    const saringBidang = (Hs) => {
      const H = {};
      Object.keys(Hs).forEach((k) => { if (k === "_tanpa" ? !App.bidangSaya() : App.kegBoleh(Hs[k].kegiatan)) H[k] = Hs[k]; });
      return H;
    };
    function matriks() {
      const H = saringBidang(P.perSubKegiatan(D, st.kumulatif ? 1 : st.bulan, st.bulan));
      const kelompokAda = P.urutKelompok().filter((k) => Object.values(H).some((h) => h.perKelompok[k]))
        .concat([...new Set(Object.values(H).flatMap((h) => Object.keys(h.perKelompok)))].filter((k) => !P.urutKelompok().includes(k)));
      const kolom = kelompokAda.length ? kelompokAda : P.urutKelompok().slice(0, 5);
      // sub-kegiatan yang ditampilkan: yang punya pembelian (atau semua bila dipilih), dikelompokkan per bidang
      const daftar = (st.semuaSub ? D.kegiatan.filter(App.kegBoleh).map((k) => H[k.id] || { kegiatanId: k.id, kegiatan: k, perKelompok: {}, total: 0, rincian: [] }) : Object.values(H).filter((h) => h.kegiatanId !== "_tanpa"))
        .sort((a, b) => String((a.kegiatan || {}).kode || "").localeCompare(String((b.kegiatan || {}).kode || ""), "id", { numeric: true }));
      const perBidang = {};
      daftar.forEach((h) => { const bd = App.bidangSubKeg(h.kegiatan); (perBidang[bd] = perBidang[bd] || []).push(h); });
      const bidangUrut = urutBidang.filter((b) => perBidang[b]).concat(Object.keys(perBidang).filter((b) => !urutBidang.includes(b)));
      const tanpa = H._tanpa;
      const totKol = (arr, k) => arr.reduce((s, h) => s + (h.perKelompok[k] || 0), 0);
      const semuaH = Object.values(H);
      const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII"];

      let tb = "";
      bidangUrut.forEach((bd, bi) => {
        tb += `<tr class="ctk-tebal"><td class="tengah">${ROMAWI[bi] || bi + 1}</td><td colspan="${kolom.length + 2}">${App.esc(bd)}</td></tr>`;
        perBidang[bd].forEach((h, i) => {
          tb += `<tr class="baris-klik" data-keg="${App.esc(h.kegiatanId)}" title="Klik untuk rincian barang"><td class="tengah">${i + 1}</td><td>${App.esc(labelKeg(h.kegiatan))}</td>
            ${kolom.map((k) => `<td class="angka">${n(h.perKelompok[k])}</td>`).join("")}<td class="angka"><b>${n(h.total)}</b></td></tr>`;
        });
      });
      if (tanpa) tb += `<tr class="baris-klik minus" data-keg="_tanpa"><td></td><td>⚠ Barang Masuk tanpa sub-kegiatan</td>${kolom.map((k) => `<td class="angka">${n(tanpa.perKelompok[k])}</td>`).join("")}<td class="angka"><b>${n(tanpa.total)}</b></td></tr>`;
      if (!tb) tb = `<tr><td colspan="${kolom.length + 3}" class="kosong">Belum ada Barang Masuk pada periode ini.</td></tr>`;
      tb += `<tr class="ctk-tebal ctk-jumlah"><td></td><td>JUMLAH</td>${kolom.map((k) => `<td class="angka">${n(totKol(semuaH, k))}</td>`).join("")}<td class="angka">${n(semuaH.reduce((s, h) => s + h.total, 0))}</td></tr>`;

      return `<section class="lembar-cetak" data-nama="Per Sub-Kegiatan">
        ${kepala("REKAP BARANG PERSEDIAAN PER SUB KEGIATAN")}
        <table class="ctk-tabel"><thead>
          <tr><th rowspan="2">No</th><th rowspan="2">Bidang / Sub Kegiatan</th><th colspan="${kolom.length}">Jenis Belanja Persediaan (Nilai Rp)</th><th rowspan="2">Jumlah</th></tr>
          <tr>${kolom.map((k) => `<th>${App.esc(k)}${rek[k] ? `<br><span class="kecil">${App.esc(rek[k])}</span>` : ""}</th>`).join("")}</tr>
        </thead><tbody>${tb}</tbody></table>
        ${ttd()}</section>`;
    }

    // ---------- rincian barang satu sub-kegiatan ----------
    function rincianSub(kid) {
      const H = P.perSubKegiatan(D, st.kumulatif ? 1 : st.bulan, st.bulan);
      const h = H[kid] || { kegiatan: D.petaKeg[kid] || null, rincian: [], total: 0 };
      const grup = {};
      h.rincian.forEach((r) => (grup[r.barang.kelompok || "-"] = grup[r.barang.kelompok || "-"] || []).push(r));
      const urut = P.urutKelompok().filter((k) => grup[k]).concat(Object.keys(grup).filter((k) => !P.urutKelompok().includes(k)));
      let tb = "", no = 0;
      urut.forEach((k) => {
        const sub = grup[k].reduce((s, r) => s + r.nilai, 0);
        tb += `<tr class="ctk-tebal"><td></td><td>${App.esc(rek[k] || "")}</td><td colspan="${st.kumulatif ? 4 : 3}">${App.esc(k)}</td><td class="angka">${n(sub)}</td></tr>`;
        grup[k].sort((a, b) => a.bulan - b.bulan || String(a.barang.nama).localeCompare(b.barang.nama, "id")).forEach((r) => {
          tb += `<tr><td class="tengah">${++no}</td><td></td><td class="ctk-isi1">${App.esc(r.barang.nama)}</td>${st.kumulatif ? `<td>${App.esc(App.BULAN[r.bulan - 1])}</td>` : ""}
            <td class="angka">${n(r.jumlah)} ${App.esc(r.barang.satuan || "")}</td><td class="angka">${n(r.harga)}</td><td class="angka">${n(r.nilai)}</td></tr>`;
        });
      });
      if (!tb) tb = `<tr><td colspan="7" class="kosong">Tidak ada pembelian persediaan untuk sub-kegiatan ini pada periode ini.</td></tr>`;
      const k = h.kegiatan;
      return `<section class="lembar-cetak" data-nama="Rincian Sub-Kegiatan">
        ${kepala("RINCIAN BARANG PERSEDIAAN PER SUB KEGIATAN")}
        <table class="ctk-info"><tbody>
          <tr><td>Sub Kegiatan</td><td>: <b>${App.esc(labelKeg(k))}</b></td></tr>
          ${k && k.kegiatan ? `<tr><td>Kegiatan</td><td>: ${App.esc(k.kegiatan)}</td></tr>` : ""}
          ${k ? `<tr><td>Bidang</td><td>: ${App.esc(App.bidangSubKeg(k))}</td></tr>` : ""}
        </tbody></table>
        <table class="ctk-tabel"><thead><tr><th>No</th><th>Kode Rekening</th><th>Nama Barang</th>${st.kumulatif ? "<th>Bulan</th>" : ""}<th>Jumlah</th><th>Harga Satuan</th><th>Nilai (Rp)</th></tr></thead>
          <tbody>${tb}<tr class="ctk-tebal ctk-jumlah"><td></td><td></td><td colspan="${st.kumulatif ? 4 : 3}">JUMLAH</td><td class="angka">${n(h.total)}</td></tr></tbody></table>
        ${ttd()}</section>`;
    }

    function gambar() {
      try { sessionStorage.setItem("persediaan_subkeg", JSON.stringify(st)); } catch (e) {}
      const w = el.querySelector(".wadah-cetak");
      App.identitas.pakai(`${D.tahun}-${String(st.bulan).padStart(2, "0")}-${P.akhirBulan(D.tahun, st.bulan)}`);   // nama dinas pada akhir bulan laporan
      w.innerHTML = st.pilih ? rincianSub(st.pilih) : matriks();
      el.querySelector("[data-kembali]").hidden = !st.pilih;
      document.getElementById("kop-cetak").innerHTML = "";
    }

    async function keExcel() {
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
      const s = el.querySelector(".lembar-cetak");
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(s.querySelector(".ctk-judul").innerText.split("\n").map((x) => [x]).concat([[]],
        [...s.querySelectorAll(".ctk-info tr")].map((tr) => [...tr.children].map((td) => td.innerText)), [[]]));
      XLSX.utils.sheet_add_dom(ws, s.querySelector(".ctk-tabel"), { origin: -1, raw: true });
      ws["!cols"] = [{ wch: 5 }, { wch: 50 }].concat(Array(12).fill({ wch: 15 }));
      XLSX.utils.book_append_sheet(wb, ws, s.dataset.nama.slice(0, 31));
      XLSX.writeFile(wb, (st.pilih ? "Rincian persediaan sub-kegiatan " : "Persediaan per sub-kegiatan ") + periodeTeks() + ".xlsx");
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 8mm 10mm; }</style>
      <h1>Persediaan per Sub-Kegiatan</h1>
      <p class="ket">Barang persediaan yang dibeli tiap sub-kegiatan (dari Barang Masuk), per bidang dan per jenis belanja — untuk dicocokkan dengan LRA / SIPD Fungsional. Klik baris sub-kegiatan untuk rincian barangnya.</p>
      <div class="tak-cetak">${App.pitaBidang()}</div>
      <div class="kartu tak-cetak"><div class="baris-alat">
        <label>Bulan <select class="s-bulan">${App.pilihanBulan().map((b) => `<option value="${b.nilai}"${b.nilai == st.bulan ? " selected" : ""}>${b.label}</option>`).join("")}</select></label>
        <label class="centang-ringan"><input type="checkbox" class="s-kum"${st.kumulatif ? " checked" : ""}> Januari s.d. bulan ini</label>
        <label class="centang-ringan"><input type="checkbox" class="s-semua"${st.semuaSub ? " checked" : ""}> Tampilkan semua sub-kegiatan</label>
        <button class="tombol" data-kembali hidden>← Kembali ke rekap</button>
        <button class="tombol utama" data-cetak>🖨 Cetak</button>
        <button class="tombol" data-excel>⤓ Ekspor Excel</button>
      </div></div>
      <div class="wadah-cetak"></div>`;
    el.querySelector(".s-bulan").onchange = (e) => { st.bulan = Number(e.target.value); gambar(); };
    el.querySelector(".s-kum").onchange = (e) => { st.kumulatif = e.target.checked; gambar(); };
    el.querySelector(".s-semua").onchange = (e) => { st.semuaSub = e.target.checked; gambar(); };
    el.querySelector("[data-kembali]").onclick = () => { st.pilih = ""; gambar(); };
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-excel]").onclick = () => keExcel().catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
    el.querySelector(".wadah-cetak").onclick = (e) => {
      const tr = e.target.closest("[data-keg]");
      if (tr && !st.pilih) { st.pilih = tr.dataset.keg; gambar(); window.scrollTo(0, 0); }
    };
    gambar();
  },
});
