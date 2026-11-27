/* Modul: Rekap Bulanan — saldo awal + masuk − keluar = saldo akhir, per barang per harga */
App.daftarModul({
  id: "rekap",
  judul: "Rekap Bulanan",
  ikon: "📊",
  async tampil(el) {
    const K = App.K;
    let bulan = App.bulanIni();
    try { bulan = Number(sessionStorage.getItem("rekap_bulan")) || bulan; } catch (e) {}

    const barang = await App.db.semua("barang");
    const kegiatan = await App.db.semua("kegiatan");
    const masukSemua = (await App.db.semua("masuk")).filter((r) => r.tahun == K.tahun);
    const keluarSemua = (await App.db.semua("keluar")).filter((r) => r.tahun == K.tahun);
    const petaBarang = Object.fromEntries(barang.map((b) => [b.id, b]));
    const petaKeg = Object.fromEntries(kegiatan.map((k) => [k.id, k]));
    const urutKel = K.kelompok || [];

    function hitung(bln) {
      const lot = {}; // kunci barang|harga
      const ambil = (r) => {
        const k = r.barang + "|" + r.harga;
        if (!lot[k]) lot[k] = { barang: petaBarang[r.barang] || { nama: "(barang terhapus)", kelompok: "-", satuan: "" }, harga: r.harga, awal: 0, masuk: 0, keluar: 0 };
        return lot[k];
      };
      masukSemua.forEach((r) => { const l = ambil(r); if (r.bulan < bln) l.awal += r.jumlah; else if (r.bulan == bln) l.masuk += r.jumlah; });
      keluarSemua.forEach((r) => { const l = ambil(r); if (r.bulan < bln) l.awal -= r.jumlah; else if (r.bulan == bln) l.keluar += r.jumlah; });
      const baris = Object.values(lot)
        .filter((l) => l.awal || l.masuk || l.keluar)
        .map((l) => Object.assign(l, { akhir: l.awal + l.masuk - l.keluar }));
      baris.sort((a, b) => {
        const ka = urutKel.indexOf(a.barang.kelompok), kb = urutKel.indexOf(b.barang.kelompok);
        return (ka < 0 ? 99 : ka) - (kb < 0 ? 99 : kb) || String(a.barang.nama).localeCompare(b.barang.nama, "id") || a.harga - b.harga;
      });
      return baris;
    }

    function perKegiatan(bln) {
      const t = {}; // kegiatan -> kelompok -> nilai
      masukSemua.filter((r) => r.bulan == bln).forEach((r) => {
        const keg = r.kegiatan || "-";
        const kel = (petaBarang[r.barang] || {}).kelompok || "-";
        t[keg] = t[keg] || {};
        t[keg][kel] = (t[keg][kel] || 0) + r.jumlah * r.harga;
      });
      return t;
    }

    function gambar() {
      const baris = hitung(bulan);
      const grupList = [];
      baris.forEach((b) => {
        let g = grupList.find((x) => x.nama === b.barang.kelompok);
        if (!g) grupList.push((g = { nama: b.barang.kelompok, isi: [] }));
        g.isi.push(b);
      });
      const nilai = (l, f) => l[f] * l.harga;
      const jml = (arr, f) => arr.reduce((s, l) => s + nilai(l, f), 0);

      let html = `<div class="tabel-bungkus"><table><thead><tr>
        <th>No</th><th>Nama barang</th><th>Satuan</th><th class="angka">Harga</th>
        <th class="angka">Saldo awal</th><th class="angka">Masuk</th><th class="angka">Keluar</th><th class="angka">Saldo akhir</th>
        <th class="angka">Nilai masuk (Rp)</th><th class="angka">Nilai saldo akhir (Rp)</th></tr></thead><tbody>`;
      if (!baris.length) html += '<tr><td colspan="10" class="kosong">Belum ada data sampai bulan ini.</td></tr>';
      let no = 0;
      grupList.forEach((g) => {
        html += `<tr class="judul-grup"><td colspan="10">${App.esc(g.nama)}</td></tr>`;
        g.isi.forEach((l) => {
          html += `<tr class="${l.akhir < 0 ? "minus" : ""}"><td>${++no}</td><td>${App.esc(l.barang.nama)}</td><td>${App.esc(l.barang.satuan)}</td>
            <td class="angka">${App.rp(l.harga)}</td><td class="angka">${App.rp(l.awal)}</td><td class="angka">${App.rp(l.masuk)}</td>
            <td class="angka">${App.rp(l.keluar)}</td><td class="angka">${App.rp(l.akhir)}</td>
            <td class="angka">${App.rp(nilai(l, "masuk"))}</td><td class="angka">${App.rp(nilai(l, "akhir"))}</td></tr>`;
        });
        html += `<tr class="subtotal"><td></td><td colspan="7">Jumlah ${App.esc(g.nama)}</td><td class="angka">${App.rp(jml(g.isi, "masuk"))}</td><td class="angka">${App.rp(jml(g.isi, "akhir"))}</td></tr>`;
      });
      if (baris.length) html += `<tr class="total"><td></td><td colspan="7">JUMLAH SELURUHNYA</td><td class="angka">${App.rp(jml(baris, "masuk"))}</td><td class="angka">${App.rp(jml(baris, "akhir"))}</td></tr>`;
      html += "</tbody></table></div>";
      if (baris.some((l) => l.akhir < 0)) html = '<div class="pita">Baris merah: saldo akhir minus. Periksa jumlah atau harga di Barang Keluar.</div>' + html;
      el.querySelector(".wadah-rekap").innerHTML = html;

      // Tabel pencocokan per sub-kegiatan
      const pk = perKegiatan(bulan);
      const kelDipakai = urutKel.filter((k) => Object.values(pk).some((x) => x[k])).concat(
        [...new Set(Object.values(pk).flatMap((x) => Object.keys(x)))].filter((k) => !urutKel.includes(k)));
      let h2 = '<div class="tabel-bungkus"><table><thead><tr><th>Sub-kegiatan</th>' + kelDipakai.map((k) => `<th class="angka">${App.esc(k)}</th>`).join("") + '<th class="angka">Jumlah</th></tr></thead><tbody>';
      const kegKeys = Object.keys(pk);
      if (!kegKeys.length) h2 += `<tr><td colspan="${kelDipakai.length + 2}" class="kosong">Tidak ada barang masuk bulan ini.</td></tr>`;
      kegKeys.forEach((kid) => {
        const k = petaKeg[kid];
        const tot = Object.values(pk[kid]).reduce((a, b) => a + b, 0);
        h2 += `<tr><td>${App.esc(k ? k.singkatan || k.nama : "(tanpa sub-kegiatan)")}</td>` + kelDipakai.map((kel) => `<td class="angka">${pk[kid][kel] ? App.rp(pk[kid][kel]) : ""}</td>`).join("") + `<td class="angka"><b>${App.rp(tot)}</b></td></tr>`;
      });
      h2 += "</tbody></table></div>";
      el.querySelector(".wadah-keg").innerHTML = h2;
      el.querySelector(".judul-bulan").textContent = App.BULAN[bulan - 1] + " " + K.tahun;
      el._data = { baris, pk, kelDipakai };
    }

    async function ekspor() {
      const { baris, pk, kelDipakai } = el._data;
      const nb = App.BULAN[bulan - 1] + " " + K.tahun;
      const r1 = [["REKAP PERSEDIAAN " + nb.toUpperCase()], [K.instansi], [],
        ["No", "Kelompok", "Nama barang", "Satuan", "Harga", "Saldo awal", "Masuk", "Keluar", "Saldo akhir", "Nilai masuk", "Nilai saldo akhir"]];
      baris.forEach((l, i) => r1.push([i + 1, l.barang.kelompok, l.barang.nama, l.barang.satuan, l.harga, l.awal, l.masuk, l.keluar, l.akhir, l.masuk * l.harga, l.akhir * l.harga]));
      const r2 = [["Barang masuk per sub-kegiatan " + nb], [], ["Sub-kegiatan"].concat(kelDipakai, ["Jumlah"])];
      Object.keys(pk).forEach((kid) => {
        const k = petaKeg[kid];
        r2.push([k ? k.singkatan || k.nama : "(tanpa sub-kegiatan)"].concat(kelDipakai.map((kel) => pk[kid][kel] || 0), [Object.values(pk[kid]).reduce((a, b) => a + b, 0)]));
      });
      await App.keExcel("Rekap Persediaan " + nb + ".xlsx", [
        { nama: "Rekap " + App.BULAN[bulan - 1].slice(0, 3), baris: r1, lebar: [5, 22, 40, 10, 12, 11, 9, 9, 11, 15, 17] },
        { nama: "Per sub-kegiatan", baris: r2, lebar: [36].concat(kelDipakai.map(() => 16), [16]) },
      ]);
    }

    el.innerHTML = `
      <h1>Rekap Bulanan <span class="judul-bulan kecil"></span></h1>
      <p class="ket">Dihitung otomatis dari Barang Masuk dan Barang Keluar. Saldo awal = semua masuk − keluar sebelum bulan yang dipilih.</p>
      <div class="baris-alat">
        <select class="pilih-bulan">${App.pilihanBulan().map((b) => `<option value="${b.nilai}"${b.nilai == bulan ? " selected" : ""}>${b.label}</option>`).join("")}</select>
        <button class="tombol" data-ekspor>⤓ Ekspor Excel</button>
        <button class="tombol" onclick="window.print()">🖨 Cetak</button>
      </div>
      <div class="kartu"><h2>Rekap per barang</h2><div class="wadah-rekap"></div></div>
      <div class="kartu"><h2>Barang masuk per sub-kegiatan (untuk dicocokkan dengan LRA / Fungsional)</h2><div class="wadah-keg"></div></div>`;
    el.querySelector(".pilih-bulan").onchange = (e) => {
      bulan = Number(e.target.value);
      try { sessionStorage.setItem("rekap_bulan", bulan); } catch (x) {}
      gambar();
    };
    el.querySelector("[data-ekspor]").onclick = () => ekspor().catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
    gambar();
  },
});
