/* Modul: Cocokkan SP – DPA (menu Anggaran)
   Barang di Surat Pesanan disandingkan dengan barang di DPA sub-kegiatannya; pasangan & rekeningnya bisa diubah (Admin).
   Hasilnya dipakai persediaan dan SPJ LS. Isi halaman: inti/rekening-sp.js (sama dengan jendela sesudah upload SP). */
App.daftarModul({
  id: "cocok-sp",
  judul: "Cocokkan SP – DPA",
  ikon: "🔗",
  async tampil(el) {
    el.innerHTML = `<h1>Cocokkan SP – DPA</h1>
      <p class="ket">Barang di Surat Pesanan disandingkan dengan barang di DPA sub-kegiatannya, supaya rekeningnya sama di persediaan dan SPJ. Halaman ini juga terbuka sebagai jendela setiap selesai upload SP.</p>
      ${App.pitaBidang()}<div class="wadah-cocok"><p class="kosong">Memuat…</p></div>`;
    let sub = ""; try { sub = sessionStorage.getItem("cocok_sp") || ""; } catch (x) {}
    await App.muatSkrip("inti/rekening-sp.js");
    await App.rekeningSp({ wadah: el.querySelector(".wadah-cocok"), sub });
  },
});
