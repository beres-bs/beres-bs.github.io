/* NOMOR SP2D: 17.01/04.0/<no 6 angka>/<LS|GU>/<kode SKPD>/<kode akhir>/<bulan>/<tahun>; diisi di satu tempat saja: tab BKU di Laporan SPJ Bulanan.
   o = { jenis, tgl, ada }; ada = daftar nomor yang sudah diketik, bentuk nomor berikutnya mengikuti yang terakhir (belum ada → POLA).
   App.sp2d.pola(o)          → bentuk yang nomornya masih ". . ." (bulan juga ". . ." selama tanggalnya kosong)
   App.sp2d.lengkap(v, o)    → "278" atau pola yang nomornya sudah diisi → nomor lengkap; nomornya masih titik-titik → "" (belum bernomor)
   App.sp2d.gantiBulan(no, tgl) → bagian bulan mengikuti tanggal SP2D
   App.sp2d.periksa(no, jenis, tgl) → daftar peringatan
   App.sp2d.dialogCair(o)    → tanya tanggal cair / dibayar (menentukan bulan laporan); dipakai SPJ LS, SPJ GU, Perjalanan Dinas, tab Transaksi */
App.sp2d = (() => {
  const POLA = ["17.01", "04.0", "", "", "5.01.5.05.0.00.02.0000", "PPR2", "", ""], TITIK = ". . .";
  const bersih = (s) => String(s == null ? "" : s).replace(/\s*\/\s*/g, "/").trim();
  const bagi = (s) => { const b = bersih(s).split("/"); return b.length === 8 ? b : null; };
  const urai = (s) => { const b = bagi(s); return b && /^\d+$/.test(b[2]) && /^\d{4}$/.test(b[7]) ? b : null; };
  const urut = (b) => b[7] + (/^\d+$/.test(b[6]) ? b[6].padStart(2, "0") : "00") + b[2].padStart(8, "0");
  function bentuk(o) {
    const semua = (o.ada || []).map(urai).filter(Boolean).sort((a, b) => urut(a).localeCompare(urut(b))), sama = semua.filter((b) => b[3].toUpperCase() === o.jenis);
    const b = (sama.pop() || semua.pop() || POLA).slice();
    b[2] = TITIK; b[3] = o.jenis; b[6] = o.tgl ? o.tgl.slice(5, 7) : TITIK; b[7] = String(App.K.tahun); return b;
  }
  const pola = (o) => bentuk(o).join("/");
  function lengkap(v, o) {
    v = bersih(v);
    if (/^\d{1,6}$/.test(v)) { const b = bentuk(o); b[2] = v.padStart(6, "0"); return b.join("/"); }
    const b = bagi(v); if (!b) return v;
    b[2] = b[2].replace(/^[.\s]+|[.\s]+$/g, ""); if (!/\d/.test(b[2])) return "";   // nomornya belum diisi
    if (/^\d{1,5}$/.test(b[2])) b[2] = b[2].padStart(6, "0");
    if (!/\d/.test(b[6])) b[6] = o.tgl ? o.tgl.slice(5, 7) : TITIK;
    return b.join("/");
  }
  const gantiBulan = (no, tgl) => { const b = bagi(no); if (!b || !tgl) return no || ""; b[6] = tgl.slice(5, 7); return b.join("/"); };
  function periksa(no, jenis, tgl) {
    const b = urai(no), a = []; if (!no) return a;
    if (!b) return ["bentuk nomor SP2D tidak seperti biasanya, periksa lagi"];
    if (["LS", "GU", "UP", "TU"].includes(b[3].toUpperCase()) && (b[3].toUpperCase() === "LS") !== (jenis === "LS")) a.push(`di nomor SP2D tertulis ${b[3]}, padahal belanjanya ${jenis}`);
    if (tgl && Number(b[6]) !== Number(tgl.slice(5, 7))) a.push(`bulan di nomor SP2D (${b[6]}) berbeda dengan tanggalnya`);
    return a;
  }
  const bulanTeks = (tgl) => App.BULAN[Number(tgl.slice(5, 7)) - 1] + " " + tgl.slice(0, 4);
  // o = { status, label, nama, nilai (teks), tgl } → tanggal, atau null bila dibatalkan
  async function dialogCair(o) {
    let tgl = o.tgl || "", pesan = "";
    for (;;) {
      const h = await App.formDialog(`${o.status}: pilih tanggalnya`, [
        { id: "info", label: "", tipe: "info", nilai: `<b>${App.esc(o.nama || "")}</b><br>Nilai Rp ${App.esc(o.nilai || "0")}.${!o.nilai || o.nilai === "0" ? " ⚠ Nilainya masih 0, isi dulu rinciannya." : ""}${pesan ? `<br><b>⚠ ${pesan}</b>` : ""}` },
        { id: "tgl", label: o.label, tipe: "date", nilai: tgl, petunjuk: "Belanja ini masuk BKU dan Laporan SPJ Bulanan pada bulan tanggal ini, walaupun diajukan di bulan sebelumnya. Nomor SP2D diisi di tab BKU." }], "Simpan");
      if (!h) return null;
      tgl = h.tgl; if (tgl.slice(0, 4) === String(App.K.tahun)) { App.toast("Masuk BKU dan Laporan SPJ Bulanan " + bulanTeks(tgl) + ". Nomor SP2D diisi di tab BKU.", 6000); return tgl; }
      pesan = tgl ? `Tanggalnya harus di tahun ${App.K.tahun}.` : "Tanggalnya belum dipilih.";
    }
  }
  return { pola, lengkap, gantiBulan, periksa, dialogCair, bulanTeks, TITIK };
})();