/* Modul: Telaah GU (menu SPJ): pengajuan dana per rekening belanja.
   Layar dan datanya memakai modul/spj-gu.js + inti/spj-dana.js (koleksi "spjgu", tipe "pengajuan"). */
App.daftarModul({
  id: "spj-telaah-gu",
  judul: "Telaah GU",
  ikon: "🔁",
  koleksi: ["spjgu"],
  tampil: (el) => App.modul["spj-gu"].tampil(el, "spj-telaah-gu"),
});
