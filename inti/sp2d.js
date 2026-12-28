/* NOMOR SP2D: 17.01/04.0/<no 6 angka>/<LS|GU>/<kode SKPD>/<kode akhir>/<bulan>/<tahun>
   App.sp2d.lengkap("278", { jenis, tgl, bulan, ada }) → nomor lengkap; bentuknya mengikuti SP2D terakhir yang sudah diketik (ada = daftar nomor),
   belum ada → POLA di bawah. Yang diketik lengkap dibiarkan apa adanya (hanya spasi di sekitar garis miring dibuang).
   App.sp2d.periksa(no, jenis, tgl) → daftar peringatan. Dipakai menu SPJ LS, Telaah GU, dan tab BKU di Laporan SPJ Bulanan. */
App.sp2d = (() => {
  const POLA = ["17.01", "04.0", "", "", "5.01.5.05.0.00.02.0000", "PPR2", "", ""];
  const bersih = (s) => String(s == null ? "" : s).replace(/\s*\/\s*/g, "/").trim();
  const urai = (s) => { const b = bersih(s).split("/"); return b.length === 8 && /^\d+$/.test(b[2]) && /^\d{1,2}$/.test(b[6]) && /^\d{4}$/.test(b[7]) ? b : null; };
  const urut = (b) => b[7] + b[6].padStart(2, "0") + b[2].padStart(8, "0");
  function lengkap(v, o) {
    v = bersih(v); if (!/^\d{1,6}$/.test(v)) return v;
    const semua = (o.ada || []).map(urai).filter(Boolean).sort((a, b) => urut(a).localeCompare(urut(b))), sama = semua.filter((b) => b[3].toUpperCase() === o.jenis);
    const b = (sama.pop() || semua.pop() || POLA).slice(), bln = o.tgl ? o.tgl.slice(5, 7) : String(o.bulan || new Date().getMonth() + 1).padStart(2, "0");
    b[2] = v.padStart(6, "0"); b[3] = o.jenis; b[6] = bln; b[7] = String(App.K.tahun); return b.join("/");
  }
  function periksa(no, jenis, tgl) {
    const b = urai(no), a = []; if (!no) return a;
    if (!b) return ["bentuk nomor SP2D tidak seperti biasanya, periksa lagi"];
    if (["LS", "GU", "UP", "TU"].includes(b[3].toUpperCase()) && (b[3].toUpperCase() === "LS") !== (jenis === "LS")) a.push(`di nomor SP2D tertulis ${b[3]}, padahal belanjanya ${jenis}`);
    if (tgl && Number(b[6]) !== Number(tgl.slice(5, 7))) a.push(`bulan di nomor SP2D (${b[6]}) berbeda dengan tanggalnya`);
    return a;
  }
  /* Pencairan ditandai "Sudah cair": tanya tanggal SP2D (wajib, menentukan bulan laporan) dan nomornya (boleh menyusul).
     o = { nama, nilai (teks), tgl, no, jenis, ada } → { tgl, no } atau null bila dibatalkan. */
  async function dialogCair(o) {
    let tgl = o.tgl || "", no = o.no || "", pesan = "";
    for (;;) {
      const h = await App.formDialog("Sudah cair: isi tanggal SP2D", [
        { id: "info", label: "", tipe: "info", nilai: `<b>${App.esc(o.nama || "")}</b><br>Nilai Rp ${App.esc(o.nilai || "0")}.${o.nilai === "0" ? " ⚠ Nilainya masih 0, isi dulu volume barangnya." : ""}${pesan ? `<br><b>⚠ ${pesan}</b>` : ""}` },
        { id: "tgl", label: "Tanggal SP2D", tipe: "date", nilai: tgl, petunjuk: "Belanja ini masuk BKU dan Laporan SPJ Bulanan pada bulan tanggal ini." },
        { id: "no", label: "Nomor SP2D (boleh menyusul)", nilai: no, petunjuk: "Ketik angkanya saja, misalnya 278, atau nomor lengkapnya." }], "Simpan");
      if (!h) return null;
      tgl = h.tgl; no = h.no;
      if (tgl.slice(0, 4) === String(App.K.tahun)) return { tgl, no: lengkap(no, { jenis: o.jenis || "LS", tgl, ada: o.ada }) };
      pesan = tgl ? `Tanggalnya harus di tahun ${App.K.tahun}.` : "Tanggal SP2D belum dipilih.";
    }
  }
  const bulanTeks = (tgl) => App.BULAN[Number(tgl.slice(5, 7)) - 1] + " " + tgl.slice(0, 4);
  return { lengkap, periksa, dialogCair, bulanTeks, PETUNJUK: "ketik angkanya saja, misalnya 278" };
})();