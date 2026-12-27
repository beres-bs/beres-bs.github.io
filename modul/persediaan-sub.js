/* Modul (Persediaan): Persediaan per Sub-Kegiatan — SATU halaman agar tidak salah input / salah cetak:
     1. pilih sub-kegiatan & bulan
     2. tab 📥 Barang Masuk (pembelian) · 📤 Barang Keluar (pemakaian) · 🖨 Cetak Laporan
   Barang Masuk / Keluar memakai layar App.layarTransaksi (inti/transaksi.js) dalam mode tertanam;
   Cetak Laporan memakai menu Laporan Persediaan (per sub-kegiatan, bulanan) untuk sub-kegiatan & bulan yang sama. */
App.daftarModul({
  id: "persediaan-sub",
  judul: "Persediaan per Sub-Kegiatan",
  ikon: "🗂️",
  koleksi: ["masuk", "keluar", "nihil", "nihilrek"],
  perTahun: true,
  async tampil(el) {
    const T = App.K.tahun;
    const pilihSub = await App.pilihSubKegiatan();
    const st = { sub: "", bulan: App.bulanIni(), tab: "masuk" };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("transaksi_sub") || "{}"), JSON.parse(sessionStorage.getItem("persediaan_sub_tab") || "{}")); } catch (e) {}
    if (!pilihSub.some((x) => x.nilai === st.sub)) st.sub = (pilihSub[0] || {}).nilai || "";
    const bisaSaldo = Number(T) > (App.K.tahunAwal || Number(T)) && App.bolehTulis("persediaan-sub");   // tahun pertama aplikasi tidak punya tahun lalu
    const TAB = [["masuk", "📥 Barang Masuk (Pembelian)"], ["keluar", "📤 Barang Keluar (Pemakaian)"], ["laporan", "🖨 Cetak Laporan"], ["kontrol", "📊 Kontrol DPA"], ["kontrolk", "📑 Kontrol Kontrak/SP"]];
    // tab Kontrol DPA (DPA vs pembelian vs SPJ Fungsional) dan Kontrol Kontrak/SP (SP vs pembelian), s.d. bulan terpilih
    async function tabKontrol(wadah, jenis) {
      await App.muatSkrip("inti/persediaan.js");
      await App.muatSkrip("inti/kontrol.js");
      const P = App.Persediaan;
      const [D, realisasi, penyedia, pj, ttd] = await Promise.all([P.muat(), App.db.semua("realisasi").catch(() => []), App.db.semua("penyedia").catch(() => []), P.pejabat(), App.db.semua("penandatangan").catch(() => [])]);
      const pptk = App.pptkDari(st.sub, { penandatangan: App.versiPada(ttd), kegiatan: D.kegiatan, kontrak: D.kontrak }) || {};
      const NR = await App.db.semua("nihilrek").catch(() => []);
      const H = App.htmlKontrolPersediaan(D, { jenis, sub: st.sub || "_kosong", bulan: st.bulan, realisasi: realisasi.filter((r) => r.tahun == T), penyedia, pejabat: pj, pptk, nihilRek: P.rekeningNihil(NR, st.sub, T, Number(st.bulan), Number(st.bulan)) });
      wadah.innerHTML = `<style>@page { size: 330mm 215mm; margin: 8mm 8mm; }</style>
        <div class="kartu tak-cetak"><div class="baris-alat"><button class="tombol utama" type="button" data-cetak-k>🖨 Cetak (F4)</button><button class="tombol" type="button" data-pdf-k>⤓ PDF</button><button class="tombol" type="button" data-excel-k>⤓ Excel</button>
          <span class="kecil">${jenis === "dpa" ? "Kontrol DPA s.d. bulan terpilih: pagu per rekening, barang DPA, pembelian (BAST), SPJ Fungsional, dan sisa DPA." : "Kontrol Kontrak/SP s.d. bulan terpilih: barang persediaan di SP, pembelian (BAST), dan sisa kontrak."} ⚠ = perlu dicek.</span></div></div>
        <div class="wadah-cetak">${H.html}</div>`;
      document.getElementById("kop-cetak").innerHTML = "";
      wadah.querySelector("[data-cetak-k]").onclick = () => window.print();
      const k = D.petaKeg[st.sub] || {};
      const nama = `Kontrol ${jenis === "dpa" ? "DPA" : "Kontrak SP"} ${k.kode || ""} s.d. ${App.BULAN[st.bulan - 1]} ${T}`;
      wadah.querySelector("[data-pdf-k]").onclick = () => App.unduh("pdf", wadah.querySelector(".wadah-cetak"), nama);
      wadah.querySelector("[data-excel-k]").onclick = () => App.unduh("excel", wadah.querySelector(".wadah-cetak"), nama);
    }

    el.innerHTML = `
      <h1>Persediaan per Sub-Kegiatan</h1>
      <p class="ket">Langkah: <b>1.</b> pilih sub-kegiatan &amp; bulan → <b>2.</b> isi Barang Masuk (pembelian, sesuai BAST/BASTHP) dan Barang Keluar (pemakaian) → <b>3.</b> cetak laporannya. Semua untuk sub-kegiatan &amp; bulan yang sama, jadi tidak tertukar.</p>
      ${App.pitaBidang()}
      <div class="kartu tak-cetak">
        <div class="baris-alat pilih-utama">
          <label style="flex:1;min-width:320px"><b>1. Pilih sub-kegiatan</b> <span class="pilih-cari pilih-sub" style="display:block"><input class="c-sub" value="${App.esc((pilihSub.find((x) => x.nilai === st.sub) || {}).label || "")}" placeholder="🔍 Ketik kode / nama sub-kegiatan atau kode rekening belanja…" autocomplete="off"><div class="pilih-cari-daftar" hidden></div></span></label>
          <label><b>Bulan</b> <select class="c-bulan">${App.pilihanBulan().map((b) => `<option value="${b.nilai}"${b.nilai == st.bulan ? " selected" : ""}>${b.label}</option>`).join("")}</select></label>
        </div>
        <div class="baris-alat tab-persediaan" style="margin-top:6px"><b>2.</b> ${TAB.map(([k, t]) => `<button class="tombol" type="button" data-tab="${k}">${t}</button>`).join("")}</div>
        ${bisaSaldo ? `<div class="baris-alat" style="margin-top:6px"><button class="tombol" type="button" data-saldo-lalu>⤓ Ambil saldo akhir ${T - 1}</button><span class="kecil">Awal tahun: sisa barang 31 Desember ${T - 1} dijadikan saldo awal ${T}. Diperiksa dulu sebelum disimpan.</span></div>` : ""}
      </div>
      <div class="wadah-tab"></div>`;
    const wadah = el.querySelector(".wadah-tab");

    async function gambar() {
      try { sessionStorage.setItem("transaksi_sub", JSON.stringify({ sub: st.sub, bulan: st.bulan })); sessionStorage.setItem("persediaan_sub_tab", JSON.stringify({ tab: st.tab })); } catch (e) {}
      el.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("utama", b.dataset.tab === st.tab));
      if (!st.sub && !["laporan", "kontrol", "kontrolk"].includes(st.tab)) { wadah.innerHTML = '<div class="pita">Belum ada sub-kegiatan TA ' + T + '. Admin perlu mengunggah Rekap Belanja DPA di Pusat Upload. Format laporan kosong tetap bisa dicetak di tab 🖨 Cetak Laporan.</div>'; return; }
      wadah.innerHTML = '<p class="kecil">Memuat…</p>';
      try {
        if (st.tab === "kontrol" || st.tab === "kontrolk") await tabKontrol(wadah, st.tab === "kontrol" ? "dpa" : "kontrak");
        else if (st.tab === "laporan") {
          App._laporanTertanam = { sub: st.sub, bulan: st.bulan };
          // modul laporan tidak lagi ada di menu → dimuat saat tab ini dibuka
          if (!App.modul["laporan-persediaan"]) await App.muatSkrip("modul/laporan-persediaan.js");
          await App.modul["laporan-persediaan"].tampil(wadah);
        } else {
          await App.muatSkrip("inti/transaksi.js");
          await App.layarTransaksi(wadah, st.tab, { sub: st.sub, bulan: st.bulan, idModul: "persediaan-sub", tertanam: true });
        }
      } catch (e) { console.error(e); wadah.innerHTML = '<div class="pita">Gagal memuat: ' + App.esc(e.message) + "</div>"; }
    }
    App.pasangCari(el.querySelector(".pilih-sub"), pilihSub);
    el.querySelector(".c-sub").addEventListener("change", (e) => {
      const x = pilihSub.find((o) => o.label === e.target.value);
      if (x && x.nilai !== st.sub) { st.sub = x.nilai; gambar(); }
    });
    el.querySelector(".c-bulan").onchange = (e) => { st.bulan = Number(e.target.value); gambar(); };
    el.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab; gambar(); }));
    const tSaldo = el.querySelector("[data-saldo-lalu]");
    if (tSaldo) tSaldo.onclick = async () => {
      tSaldo.disabled = true;
      try { await App.muatSkrip("inti/saldo-awal.js"); if (await App.ambilSaldoAkhir()) { st.bulan = 1; el.querySelector(".c-bulan").value = "1"; st.tab = "masuk"; await gambar(); } }
      catch (e) { console.error(e); App.toast("Gagal mengambil saldo: " + e.message, 7000); }
      tSaldo.disabled = false;
    };
    await gambar();
  },
});
