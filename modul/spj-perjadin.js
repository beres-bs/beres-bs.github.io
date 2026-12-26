/* Modul: Perjalanan Dinas (menu SPJ) — perjalanan dinas biasa & dalam kota: SPT, SPD, rincian biaya, pengeluaran riil, kwitansi, laporan.
   Layar, cetakan, dan datanya memakai modul/spj-gu.js (koleksi "spjgu", jenis perjadin / perjadin_dk); di sini hanya jenis perjalanan dinas. */
App.daftarModul({
  id: "spj-perjadin",
  judul: "Perjalanan Dinas",
  ikon: "🚗",
  koleksi: ["spjgu"],
  tampil: (el) => App.modul["spj-gu"].tampil(el, "spj-perjadin"),
});
