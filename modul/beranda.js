/* Modul: Beranda — ringkasan singkat SPJ & Barang */
App.daftarModul({
  id: "beranda",
  judul: "Beranda",
  ikon: "🏠",
  async tampil(el) {
    const K = App.K;
    const aktif = App.modulAktif();
    const ada = (id) => aktif.includes(id);
    const tahunIni = (arr) => arr.filter((r) => r.tahun == null || r.tahun == K.tahun);

    const kartu = [];
    if (ada("spj-kontrak")) {
      const PNY = App.penyediaSaya();
      const kontrak = tahunIni(await App.db.semua("kontrak")).filter((r) => PNY == null || r.penyedia === PNY);
      kartu.push(["🧾 Kontrak " + K.tahun, App.rp(kontrak.length), "Nilai Rp " + App.rp(kontrak.reduce((s, r) => s + (r.nilai || 0), 0)), "spj-kontrak"]);
    }
    const idMasuk = ["persediaan-sub", "masuk"].find(ada);
    if (idMasuk) {
      const masuk = tahunIni(await App.db.semua("masuk"));
      const bln = masuk.reduce((m, r) => Math.max(m, r.bulan || 0), 0);
      kartu.push(["⬇️ Persediaan masuk " + K.tahun, "Rp " + App.rp(masuk.reduce((s, r) => s + (r.jumlah || 0) * (r.harga || 0), 0)), "Terakhir terisi: " + (bln ? App.BULAN[bln - 1] : "—"), idMasuk]);
    }
    if (ada("barang")) {
      kartu.push(["🏷️ Jenis barang persediaan", App.rp((await App.db.semua("barang")).length), "di Master Barang", "barang"]);
    }
    const kib = aktif.filter((id) => id.indexOf("kib-") === 0);
    if (kib.length) {
      let n = 0, nilai = 0;
      for (const id of kib) {
        const rows = await App.db.semua(App.modul[id].koleksi[0]);
        n += rows.length;
        nilai += rows.reduce((s, r) => s + (r.harga || 0), 0);
      }
      kartu.push(["🏛️ Aset di KIB", App.rp(n), "Nilai Rp " + App.rp(nilai), kib[0]]);
    }

    // daftar menu mengikuti susunan di config.js
    const blok = (K.menu || []).filter((g) => g && typeof g === "object").map((g) => {
      const tombol = (ids) => ids.filter(ada).map((id) => `<a class="tombol" style="display:inline-block;margin:0 6px 6px 0;text-decoration:none" href="#/${id}">${App.modul[id].ikon || ""} ${App.esc(App.modul[id].judul)}</a>`).join("");
      let isi = tombol(g.modul || []);
      (g.sub || []).forEach((s) => { const t = tombol(s.modul || []); if (t) isi += `<div class="kecil" style="margin:8px 0 6px">${App.esc(s.judul)}</div>` + t; });
      return isi ? `<div class="kartu"><h2>${g.ikon || ""} ${App.esc(g.judul)}</h2>${isi}</div>` : "";
    }).join("");

    el.innerHTML = `
      <h1>Selamat datang${App.mode === "firebase" ? ", " + App.esc(App.pengguna.nama) : ""}</h1>
      <p class="kecil">Masuk sebagai <b>${App.esc(App.teksPeran(App.pengguna.peran))}</b>${App.mode === "firebase" ? "" : " (mode coba)"}</p>
      <p class="ket">${App.esc(K.kepanjangan)} · ${App.esc(K.instansi)} · Tahun ${K.tahun}</p>
      ${App.mode !== "firebase" ? `<div class="pita"><b>Mode coba:</b> data tersimpan di browser laptop ini saja.
        Rajin-rajin buat cadangan di menu <a href="#/data">Data &amp; Cadangan</a>.</div>` : ""}
      <div class="ringkas">${kartu.map((k) => `<a class="kartu" href="#/${k[3]}" style="text-decoration:none;color:inherit">
        <div class="kecil">${k[0]}</div><div class="angka-besar">${k[1]}</div><div class="kecil">${k[2]}</div></a>`).join("")}</div>
      ${blok}`;
  },
});
