/* Modul: Telaah Panjar & NPD (menu SPJ): pengajuan dana per rekening belanja.
   Layar dan datanya memakai modul/spj-gu.js + inti/spj-dana.js (koleksi "spjgu", tipe "pengajuan"). */
App.daftarModul({
  id: "spj-panjar",
  judul: "Telaah Panjar & NPD",
  ikon: "💰",
  koleksi: ["spjgu"],
  tampil: (el) => App.modul["spj-gu"].tampil(el, "spj-panjar"),
});
