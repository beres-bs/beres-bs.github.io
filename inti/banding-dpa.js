/* =====================================================================
   PERBANDINGAN DPA — sebelum → setelah perubahan, per rekening dan per barang (susunan kolom seperti DPA Perubahan SIPD).
   Dipakai di: Isi DPA (Barang & Harga), Daftar Sub-Kegiatan & Sisa Pagu, dan jendela periksa di Pusat Upload.
   Data = satu versi rincian DPA { tanggal, rekening: [{ kode, nama, jumlah, item: [{ n, j, v, s, h }] }] };
   hasil baca file (nama, jenis, volume, satuan, harga) juga diterima.
   App.versiDpa(RD)              → semua versi, terlama dulu: [{ id, d, label }]
   App.bandingDpa(lama, baru)    → [{ kode, nama, a, b, item: [{ n, j, s, a, b }], beda }]   (a / b = { v, h, jml } atau null)
   App.tabelBandingDpa(lama, baru, { barang, hanyaBeda, cetak, judulA, judulB }) → html tabel (judulA / judulB: judul kolom)
   App.ringkasBandingDpa(lama, baru) → "Rp … → Rp … · 2 rekening bertambah, 1 berkurang, 1 baru"
   ===================================================================== */
(function () {
  const rp = (v) => (Number(v) ? App.rp(Math.round(v)) : "-");
  const selisih = (x) => { x = Math.round(x); return x ? (x < 0 ? "(" + App.rp(-x) + ")" : App.rp(x)) : "-"; };
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const item = (x) => {
    const v = x.volume !== undefined ? x.volume : x.v, h = x.harga !== undefined ? x.harga : x.h;
    return { n: x.nama || x.n || "", j: x.jenis || x.j || "", s: x.satuan || x.s || "", v: Number(v) || 0, h: Number(h) || 0, jml: Math.round((Number(v) || 0) * (Number(h) || 0)) };
  };
  App.versiDpa = (RD) => {
    const v = App.versiPerubahan(RD);
    return ((RD || {}).murni ? [{ id: "murni", d: RD.murni, label: "DPA Murni" }] : []).concat(v.map((d, i) => ({ id: "p" + i, d, label: "DPA Perubahan" + (v.length > 1 ? " ke-" + (i + 1) : "") })));
  };
  App.bandingDpa = (lama, baru) => {
    const A = (lama || {}).rekening || [], B = (baru || {}).rekening || [];
    return [...new Set(A.concat(B).map((r) => r.kode))].sort((x, y) => String(x).localeCompare(String(y), "id", { numeric: true })).map((kode) => {
      const ra = A.find((r) => r.kode === kode), rb = B.find((r) => r.kode === kode);
      const sisa = ((ra || {}).item || []).map(item), hasil = [];
      const ib = ((rb || {}).item || []).map(item), pas = new Map();
      // barang yang sama dipasangkan: nama + harga sama dulu, baru nama saja (harganya berubah)
      [(x, y) => norm(x.n) === norm(y.n) && norm(x.j) === norm(y.j) && x.h === y.h && x.v === y.v, (x, y) => norm(x.n) === norm(y.n) && norm(x.j) === norm(y.j) && x.h === y.h, (x, y) => norm(x.n) === norm(y.n)].forEach((sama) =>
        ib.forEach((y) => { if (pas.has(y)) return; const i = sisa.findIndex((x) => sama(x, y)); if (i >= 0) pas.set(y, sisa.splice(i, 1)[0]); }));
      ib.forEach((y) => hasil.push({ n: y.n, j: y.j, s: y.s, a: pas.get(y) || null, b: y }));
      sisa.forEach((x) => hasil.push({ n: x.n, j: x.j, s: x.s, a: x, b: null }));
      hasil.forEach((x) => (x.beda = !x.a || !x.b || x.a.v !== x.b.v || x.a.h !== x.b.h));
      const a = Number((ra || {}).jumlah) || 0, b = Number((rb || {}).jumlah) || 0;
      return { kode, nama: (rb || ra).nama || "", a, b, ada: !!ra, adaB: !!rb, item: hasil.filter((x) => (x.a && x.a.jml) || (x.b && x.b.jml)), beda: Math.abs(a - b) >= 1 || hasil.some((x) => x.beda && ((x.a && x.a.jml) || (x.b && x.b.jml))) };
    });
  };
  App.ringkasBandingDpa = (lama, baru) => {
    const R = App.bandingDpa(lama, baru), jml = (f) => R.reduce((t, r) => t + r[f], 0), n = (f) => R.filter(f).length;
    const naik = n((r) => r.a && r.b > r.a), turun = n((r) => r.b && r.b < r.a), baruR = n((r) => !r.a && r.b), hilang = n((r) => r.a && !r.b), tetap = n((r) => r.a === r.b && r.beda);
    const isi = [[naik, "bertambah"], [turun, "berkurang"], [baruR, "baru"], [hilang, "dihapus / nol"], [tetap, "pagu tetap tetapi rinciannya berubah"]].filter((x) => x[0]).map(([k, t]) => k + " rekening " + t);
    const a = jml("a"), b = jml("b");
    return { sama: !R.some((r) => r.beda), teks: `Rp ${App.rp(a)} → Rp ${App.rp(b)}` + (Math.round(b - a) ? ` (${b > a ? "bertambah" : "berkurang"} Rp ${App.rp(Math.abs(Math.round(b - a)))})` : " (jumlah tetap)") + (isi.length ? " · " + isi.join(", ") : " · tidak ada perubahan") };
  };
  App.tabelBandingDpa = (lama, baru, o) => {
    o = Object.assign({ barang: true, hanyaBeda: false, cetak: false }, o);
    const e = App.esc, semua = App.bandingDpa(lama, baru), R = semua.filter((r) => !o.hanyaBeda || r.beda), C = o.cetak;
    const sel = (x) => (x ? `<td class="angka">${App.rp(x.v)} ${e(String(x.s || "").replace(/^\s*\/\s*|\s*\/\s*$/g, ""))}</td><td class="angka">${rp(x.h)}</td><td class="angka">${rp(x.jml)}</td>` : '<td class="angka">-</td><td class="angka">-</td><td class="angka">-</td>');
    const warna = (d) => (!C && Math.round(d) ? ` style="color:${d > 0 ? "var(--utama)" : "var(--bahaya)"}"` : "");
    const isi = R.map((r) => `<tr class="${C ? "ctk-tebal ctk-jumlah" : "subtotal"}"><td>${e(r.kode)}</td><td>${e(r.nama)}</td><td colspan="2"></td><td class="angka">${rp(r.a)}</td><td colspan="2"></td><td class="angka">${rp(r.b)}</td><td class="angka"${warna(r.b - r.a)}><b>${selisih(r.b - r.a)}</b></td></tr>` +
      (o.barang ? r.item.filter((x) => !o.hanyaBeda || x.beda).map((x) => { const d = (x.b ? x.b.jml : 0) - (x.a ? x.a.jml : 0), tanda = !x.a ? "baru" : !x.b || !x.b.jml ? "dihapus" : x.beda && !d ? "berubah" : "";
        return `<tr${!C && x.beda ? ' style="background:var(--utama-lembut)"' : ""}><td></td><td${C ? ' class="ctk-isi1"' : ""}>${e(x.n)}${x.j && norm(x.j) !== norm(x.n) ? `<br><i class="kecil">${e(x.j)}</i>` : ""}${tanda ? ` <b class="kecil">(${tanda})</b>` : ""}</td>${sel(x.a)}${sel(x.b)}<td class="angka"${warna(d)}>${selisih(d)}</td></tr>`; }).join("") : "")).join("");
    const a = semua.reduce((t, r) => t + r.a, 0), b = semua.reduce((t, r) => t + r.b, 0);
    // salah satu versi belum terbaca lengkap (di-upload dengan versi lama aplikasi) → barangnya bisa tampak "baru" / "dihapus" padahal tidak berubah
    const kurang = o.barang && App.cekRincianDpa && (App.cekRincianDpa(lama || {}).length || App.cekRincianDpa(baru || {}).length);
    return (kurang ? `<div class="pita tak-cetak">⚠ Barang di salah satu DPA ini belum terbaca lengkap, jadi sebagian bisa tampak “baru” atau “dihapus” padahal tidak berubah. Upload ulang DPA murni dan DPA Perubahan sub-kegiatan ini di Pusat Upload. Jumlah per rekening tetap benar.</div>` : "") + `<table${C ? ' class="ctk-tabel"' : ""}><thead><tr><th rowspan="2"${C ? ' style="width:12%"' : ""}>Kode Rekening</th><th rowspan="2">Uraian</th><th colspan="3" class="tengah">${e(o.judulA || "Sebelum perubahan")}</th><th colspan="3" class="tengah">${e(o.judulB || "Setelah perubahan")}</th><th rowspan="2"${C ? ' style="width:10%"' : ""}>Bertambah / (Berkurang)</th></tr>
      <tr>${'<th>Koefisien</th><th>Harga (Rp)</th><th>Jumlah (Rp)</th>'.repeat(2)}</tr></thead>
      <tbody>${isi || '<tr><td colspan="9" class="kosong">Tidak ada perubahan.</td></tr>'}<tr class="${C ? "ctk-tebal ctk-jumlah" : "total"}"><td colspan="4" class="tengah">JUMLAH</td><td class="angka">${rp(a)}</td><td colspan="2"></td><td class="angka">${rp(b)}</td><td class="angka">${selisih(b - a)}</td></tr></tbody></table>`;
  };
})();
