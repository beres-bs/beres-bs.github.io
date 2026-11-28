/* Modul: Kontrak e-Katalog (menu Anggaran)
   Surat Pesanan e-Katalog (Inaproc) per sub-kegiatan, dibandingkan dengan pagu DPA / DPA Perubahan:
   pagu, jumlah SP, nilai kontrak, sisa pagu, persentase. Klik sub-kegiatan → daftar SP; klik SP → rincian item.
   Data diambil dari menu Kontrak (metode e-Katalog / No. SP "EP-…"); impor PDF SP langsung dari sini. */
App.daftarModul({
  id: "kontrak-ekatalog",
  judul: "Kontrak e-Katalog",
  ikon: "🛒",
  async tampil(el) {
    const K = App.K, kop = K.kop || {};
    const T = K.tahun;
    const [kegiatan, kontrakSemua, penyedia] = await Promise.all([
      App.db.semua("kegiatan").catch(() => []), App.db.semua("kontrak").catch(() => []), App.db.semua("penyedia").catch(() => []),
    ]);
    const keg = kegiatan.filter((k) => (k.tahun == null || k.tahun == T) && App.kegBoleh(k));   // hanya bidang akun ini
    const petaKeg = Object.fromEntries(keg.map((k) => [k.id, k]));
    const petaPny = Object.fromEntries(penyedia.map((p) => [p.id, p]));
    const terbatas = !!App.bidangSaya();
    const ekat = kontrakSemua.filter((k) => (k.tahun == null || k.tahun == T) && (k.metode === "e-Katalog" || /^EP-/i.test(k.noSp || "")) &&
      (k.kegiatan ? !!petaKeg[k.kegiatan] || !kegiatan.some((x) => x.id === k.kegiatan) && !terbatas : !terbatas));
    const st = { pilih: "", semuaSub: false };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("kontrak_ekatalog") || "{}")); } catch (e) {}
    const n = (v) => (Number(v) ? App.rp(v) : "-");
    const labelKeg = (k) => (k ? (k.kode ? k.kode + " " : "") + k.nama : "(Tanpa sub-kegiatan)");
    const pagu = (k) => (k ? (Number(k.paguPerubahan) || Number(k.paguMurni) || 0) : 0);
    const bisaImpor = App.adalahAdmin() && App.imporSp;   // menu Anggaran: hanya Admin yang mengubah

    // kelompokkan SP per sub-kegiatan
    const perKeg = {};
    ekat.forEach((c) => {
      const kid = c.kegiatan && petaKeg[c.kegiatan] ? c.kegiatan : "_tanpa";
      (perKeg[kid] = perKeg[kid] || []).push(c);
    });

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
        tb += `<tr class="ctk-tebal"><td class="tengah">${ROM[i] || i + 1}</td><td colspan="7">${App.esc(bd)}</td></tr>`;
        perBidang[bd].forEach((d, j) => {
          const v = nilai(d.sp), pg = pagu(d.k), sisa = pg - v;
          tPm += Number((d.k || {}).paguMurni) || 0; tPp += pg; tN += v; tSp += d.sp.length;
          tb += `<tr class="baris-klik" data-keg="${App.esc(d.kid)}" title="Klik untuk daftar SP"><td class="tengah">${j + 1}</td><td>${App.esc(labelKeg(d.k))}</td>
            <td class="angka">${n((d.k || {}).paguMurni)}</td><td class="angka">${n((d.k || {}).paguPerubahan)}</td><td class="angka">${d.sp.length || "-"}</td>
            <td class="angka"><b>${n(v)}</b></td><td class="angka${sisa < 0 ? " merah" : ""}">${pg ? App.rp(sisa) : "-"}</td><td class="angka">${pg ? (v / pg * 100).toFixed(1).replace(".", ",") + "%" : "-"}</td></tr>`;
        });
      });
      const tanpa = perKeg._tanpa || [];
      if (tanpa.length) {
        const v = nilai(tanpa); tN += v; tSp += tanpa.length;
        tb += `<tr class="baris-klik minus" data-keg="_tanpa"><td></td><td>⚠ SP tanpa sub-kegiatan (pilih sub-kegiatannya di menu Kontrak)</td><td></td><td></td><td class="angka">${tanpa.length}</td><td class="angka"><b>${n(v)}</b></td><td></td><td></td></tr>`;
      }
      if (!tb) tb = `<tr><td colspan="8" class="kosong">Belum ada Surat Pesanan e-Katalog di TA ${T}. ${bisaImpor ? "Klik “Impor SP e-Katalog (PDF)”." : ""}</td></tr>`;
      tb += `<tr class="ctk-tebal ctk-jumlah"><td></td><td>JUMLAH</td><td class="angka">${n(tPm)}</td><td class="angka">${n(tPp)}</td><td class="angka">${tSp || "-"}</td><td class="angka">${n(tN)}</td><td></td><td></td></tr>`;
      return `<section class="lembar-cetak" data-nama="Kontrak e-Katalog">
        <div class="ctk-judul">REKAP KONTRAK / SURAT PESANAN E-KATALOG PER SUB KEGIATAN<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody><tr><td>Nama Perangkat Daerah</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td></tr></tbody></table>
        <table class="ctk-tabel"><thead><tr><th>No</th><th>Bidang / Sub Kegiatan</th><th>Pagu DPA (Rp)</th><th>Pagu DPA Perubahan (Rp)</th><th>Jumlah SP</th>
          <th>Nilai Kontrak e-Katalog (Rp)</th><th>Sisa Pagu (Rp)</th><th>% thd Pagu</th></tr></thead><tbody>${tb}</tbody></table>
        <p class="kecil">Sisa pagu dihitung dari pagu DPA Perubahan (bila ada), selain itu pagu DPA. Nilai kontrak = nilai SP terakhir (setelah adendum).</p></section>`;
    }

    function daftarSp(kid) {
      const k = petaKeg[kid];
      const sp = (perKeg[kid] || []).slice().sort((a, b) => String(a.tglSp || "").localeCompare(String(b.tglSp || "")));
      const total = sp.reduce((s, c) => s + (Number(c.nilai) || 0), 0), pg = pagu(k);
      const tb = sp.map((c, i) => `<tr class="baris-klik" data-sp="${App.esc(c.id)}" title="Klik untuk rincian item"><td class="tengah">${i + 1}</td>
          <td class="kecil">${App.esc(c.noSp || "-")}${c.noAdendum ? "<br>Adendum: " + App.esc(c.noAdendum) : ""}</td><td>${App.esc(c.tglSp || "")}</td>
          <td>${App.esc(c.paket || "")}</td><td>${App.esc((petaPny[c.penyedia] || {}).nama || "")}</td><td class="angka">${(c.rincian || []).length || "-"}</td>
          <td class="angka">${c.noAdendum ? n(c.nilaiAwal) : ""}</td><td class="angka"><b>${n(c.nilai)}</b></td><td>${App.esc(c.status || "")}</td></tr>`).join("") ||
        `<tr><td colspan="9" class="kosong">Belum ada SP e-Katalog untuk sub-kegiatan ini.</td></tr>`;
      return `<section class="lembar-cetak" data-nama="SP per Sub-Kegiatan">
        <div class="ctk-judul">DAFTAR SURAT PESANAN E-KATALOG<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody>
          <tr><td>Sub Kegiatan</td><td>: <b>${App.esc(labelKeg(k))}</b></td></tr>
          ${k ? `<tr><td>Pagu DPA / Perubahan</td><td>: Rp ${App.rp(k.paguMurni || 0)} / Rp ${App.rp(k.paguPerubahan || 0)}</td></tr>` : ""}
          ${pg ? `<tr><td>Nilai kontrak / Sisa pagu</td><td>: Rp ${App.rp(total)} / <b>Rp ${App.rp(pg - total)}</b> (${(total / pg * 100).toFixed(1).replace(".", ",")}%)</td></tr>` : ""}
        </tbody></table>
        <table class="ctk-tabel"><thead><tr><th>No</th><th>No. Surat Pesanan</th><th>Tanggal</th><th>Paket</th><th>Penyedia</th><th>Item</th><th>Nilai Awal (sebelum adendum)</th><th>Nilai (Rp)</th><th>Status</th></tr></thead>
          <tbody>${tb}<tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="6">JUMLAH</td><td class="angka">${n(total)}</td><td></td></tr></tbody></table></section>`;
    }

    function rincianSp(id) {
      const c = ekat.find((x) => x.id === id);
      if (!c) return;
      const dlg = document.createElement("dialog");
      dlg.style.width = "min(900px, calc(100vw - 24px))";
      const items = c.rincian || [];
      dlg.innerHTML = `<div class="dialog-kepala">${App.esc(c.paket || "Surat Pesanan")}<div class="kecil">${App.esc(c.noSp || "")} · ${App.esc(c.tglSp || "")} · ${App.esc((petaPny[c.penyedia] || {}).nama || "")}</div></div>
        <div class="dialog-isi"><div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Barang / Jasa</th><th class="angka">Jumlah</th><th>Satuan</th><th class="angka">Harga (Rp)</th><th class="angka">Jumlah (Rp)</th><th>PPN</th></tr></thead><tbody>
          ${items.map((x, i) => `<tr><td>${i + 1}</td><td>${App.esc(x.nama)}</td><td class="angka">${x.jumlahLama != null && x.jumlahLama !== x.jumlah ? `<s class="kecil">${App.rp(x.jumlahLama)}</s> ` : ""}${App.rp(x.jumlah)}</td>
            <td>${App.esc(x.satuan || "")}</td><td class="angka">${App.rp(x.harga)}</td><td class="angka">${App.rp(x.jumlah * x.harga)}</td><td class="kecil">${App.esc(x.ppn || "")}</td></tr>`).join("") || '<tr><td colspan="7" class="kosong">Rincian item tidak tersedia (kontrak diinput manual).</td></tr>'}
          <tr class="total"><td></td><td colspan="4">Jumlah harga barang/jasa</td><td class="angka">${App.rp(items.reduce((s, x) => s + x.jumlah * x.harga, 0))}</td><td></td></tr>
          <tr class="total"><td></td><td colspan="4">Nilai SP (termasuk PPN/ongkir bila ada)</td><td class="angka">${App.rp(c.nilai || 0)}</td><td></td></tr>
        </tbody></table></div></div>
        <div class="dialog-kaki"><a class="tombol" href="#/spj-kontrak" style="text-decoration:none">Buka di menu Kontrak</a><button class="tombol utama" type="button" data-tutup>Tutup</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("close", () => dlg.remove());
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      dlg.querySelector("a").onclick = () => dlg.close();
      dlg.showModal();
    }

    function gambar() {
      try { sessionStorage.setItem("kontrak_ekatalog", JSON.stringify(st)); } catch (e) {}
      el.querySelector(".wadah-cetak").innerHTML = st.pilih ? daftarSp(st.pilih) : ringkasan();
      el.querySelector("[data-kembali]").hidden = !st.pilih;
      document.getElementById("kop-cetak").innerHTML = "";
    }

    async function keExcel() {
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
      const s = el.querySelector(".lembar-cetak");
      const ws = XLSX.utils.aoa_to_sheet(s.querySelector(".ctk-judul").innerText.split("\n").map((x) => [x]).concat([[]],
        [...s.querySelectorAll(".ctk-info tr")].map((tr) => [...tr.children].map((td) => td.innerText)), [[]]));
      XLSX.utils.sheet_add_dom(ws, s.querySelector(".ctk-tabel"), { origin: -1, raw: true });
      ws["!cols"] = [{ wch: 5 }, { wch: 55 }].concat(Array(8).fill({ wch: 18 }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, s.dataset.nama.slice(0, 31));
      XLSX.writeFile(wb, "Kontrak e-Katalog TA " + T + ".xlsx");
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 8mm 10mm; }</style>
      <h1>Kontrak e-Katalog</h1>
      <p class="ket">Surat Pesanan e-Katalog per sub-kegiatan, dibandingkan dengan pagu DPA / DPA Perubahan. Klik sub-kegiatan untuk daftar SP, klik SP untuk rincian barang/jasanya.</p>
      <div class="tak-cetak">${App.pitaBidang()}</div>
      <div class="kartu tak-cetak"><div class="baris-alat">
        ${bisaImpor ? '<button class="tombol utama" data-impor>⤒ Impor SP e-Katalog (PDF)</button><input type="file" accept=".pdf" multiple hidden data-file>' : ""}
        <label class="centang-ringan"><input type="checkbox" class="s-semua"${st.semuaSub ? " checked" : ""}> Tampilkan semua sub-kegiatan</label>
        <button class="tombol" data-kembali hidden>← Kembali ke rekap</button>
        <button class="tombol" data-cetak>🖨 Cetak</button>
        <button class="tombol" data-excel>⤓ Ekspor Excel</button>
        <span class="kecil">${ekat.length} SP e-Katalog · TA ${T}</span>
      </div></div>
      <div class="wadah-cetak"></div>`;
    if (bisaImpor) {
      const f = el.querySelector("[data-file]");
      el.querySelector("[data-impor]").onclick = () => f.click();
      f.onchange = async () => { const fs = [...f.files]; f.value = ""; if (fs.length) await App.imporSp(fs); };
    }
    el.querySelector(".s-semua").onchange = (e) => { st.semuaSub = e.target.checked; gambar(); };
    el.querySelector("[data-kembali]").onclick = () => { st.pilih = ""; gambar(); };
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-excel]").onclick = () => keExcel().catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
    el.querySelector(".wadah-cetak").onclick = (e) => {
      const sp = e.target.closest("[data-sp]");
      if (sp) return rincianSp(sp.dataset.sp);
      const tr = e.target.closest("[data-keg]");
      if (tr && !st.pilih) { st.pilih = tr.dataset.keg; gambar(); window.scrollTo(0, 0); }
    };
    if (st.pilih && st.pilih !== "_tanpa" && !petaKeg[st.pilih]) st.pilih = "";
    gambar();
  },
});
