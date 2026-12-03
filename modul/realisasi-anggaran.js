/* Modul (Anggaran): Realisasi LRA & SPJ Fungsional per bulan
   - Ringkasan 12 bulan: file apa yang sudah diunggah (Fungsional, LRA bulan, LRA s.d.)
   - Admin: unggah file (bulan pilihan, atau "Semua bulan" = bulan dibaca dari isi file), hapus dengan centang
   - Tampilan:
     · Per sub-kegiatan (SPJ Fungsional) — kolom lengkap persis laporan SIPD (LS Gaji, LS Barang & Jasa, UP/GU/TU),
       baris program / kegiatan / sub-kegiatan; klik sub-kegiatan untuk rincian akun & rekening belanja
     · Per akun OPD (LRA)
     · Kontrol LRA = Fungsional per akun/rekening (bulan ini dan s.d. bulan ini)
     · "Semua bulan": realisasi Jan–Des berdampingan + kontrol tiap bulan
   Data: koleksi "realisasi" (id <jenis>_<TA>_<bulan>), dibaca oleh App.bacaRealisasi (Pusat Upload). */
App.daftarModul({
  id: "realisasi-anggaran",
  judul: "Realisasi LRA & Fungsional",
  ikon: "📈",
  koleksi: ["realisasi"],
  perTahun: true,
  async tampil(el) {
    const T = App.K.tahun, BLN = App.BULAN, ADMIN = App.adalahAdmin();
    const JENIS = ["fungsional", "lra", "lrasd"], NAMA = App.NAMA_REALISASI || { fungsional: "SPJ Fungsional", lra: "LRA bulan", lrasd: "LRA s.d. bulan" };
    let R = [], KEG = [];
    async function muat() {
      App.db.lupakan("realisasi");
      R = (await App.db.semua("realisasi").catch(() => [])).filter((r) => r.tahun == T);
      KEG = (await App.db.semua("kegiatan").catch(() => [])).filter((k) => k.tahun == null || k.tahun == T);
    }
    await muat();
    const cari = (j, m) => R.find((r) => r.jenis === j && Number(r.bulan) === Number(m));
    const terakhir = (j) => Math.max(0, ...R.filter((r) => !j || r.jenis === j).map((r) => Number(r.bulan) || 0));
    const st = { bulan: terakhir() || App.bulanIni(), tampil: "sub", kolom: "lengkap", buka: {} };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("realisasi_anggaran") || "{}"), { buka: {} }); } catch (e) {}
    const n = (v) => (Number(v) ? App.rp(Math.round(v)) : "-");
    const pct = (a, b) => (b ? (Math.round((a / b) * 1000) / 10).toLocaleString("id-ID") + "%" : "-");
    const TERBATAS = !!App.bidangSaya();
    const kegDariKode = (kode) => KEG.find((k) => k.kode === kode) || null;
    const bolehSub = (kode) => { const k = kegDariKode(kode); return k ? App.kegBoleh(k) : App.bidangBoleh(App.namaBidang(App.bidangDariKode(kode))); };
    // nama sub-kegiatan / rekening bila file lama tanpa uraian
    const namaSub = (kode) => { const k = kegDariKode(kode); if (k && k.nama) return k.nama; for (const r of R) { const x = (r.subs || {})[kode]; if (x && x.n) return x.n; } return ""; };
    const namaRek = (() => {
      const m = {};
      R.forEach((r) => { (r.akun || []).forEach((a) => { if (a.n && !m[a.k]) m[a.k] = a.n; }); (r.baris || []).forEach((b) => { if (b.n && !m[b.k]) m[b.k] = b.n; }); });
      KEG.forEach((k) => ["perubahan", "murni"].forEach((v) => (((k.rincianDpa || {})[v] || {}).rekening || []).forEach((x) => { if (x.nama && !m[x.kode]) m[x.kode] = x.nama; })));
      return (kode) => m[kode] || "";
    })();
    // jenis baris laporan Fungsional
    const RE_SUB = /^\d\.\d{2}\.\d{2}\.\d\.\d{2}\.\d{4}$/, RE_KEG = /^\d\.\d{2}\.\d{2}\.\d\.\d{2}$/, RE_PROG = /^\d\.\d{2}\.\d{2}$/, RE_BID = /^\d\.\d{2}$/;
    const RE_AKUN = /^5(\.\d(\.\d{2}(\.\d{2}(\.\d{3}(\.\d{5})?)?)?)?)?$/;
    const jenisBaris = (k) => (RE_SUB.test(k) ? "sub" : RE_KEG.test(k) ? "keg" : RE_PROG.test(k) ? "prog" : RE_BID.test(k) ? "bid" : RE_AKUN.test(k) ? "akun" : "lain");
    const realBulan = (v) => (v[2] || 0) + (v[5] || 0) + (v[8] || 0);
    const tingkatAkun = (k) => k.split(".").length;

    function ringkasan() {
      const sel = (j, m) => {
        const d = cari(j, m);
        if (!d) return `<td class="tengah kecil" style="color:var(--redup)">-</td>`;
        const t = `${d.namaFile || ""}${d.bulanFile ? " · isi file: " + BLN[d.bulanFile - 1] : ""} · ${d._oleh || ""} ${App.waktu(d._waktu)}`;
        return `<td class="tengah" title="${App.esc(t)}">${ADMIN ? `<input type="checkbox" data-hapus-id="${App.esc(d.id)}" title="centang untuk dihapus"> ` : ""}✅</td>`;
      };
      return `<div class="tabel-bungkus"><table class="tabel-ringkas"><thead><tr><th>File</th>${BLN.map((b, i) => `<th class="tengah${i + 1 === Number(st.bulan) ? " bulan-aktif" : ""}"><a href="#" data-bln="${i + 1}">${b.slice(0, 3)}</a></th>`).join("")}<th class="tengah${!Number(st.bulan) ? " bulan-aktif" : ""}"><a href="#" data-bln="0">Semua</a></th></tr></thead>
        <tbody>${JENIS.map((j) => `<tr><td>${NAMA[j]}</td>${BLN.map((b, i) => sel(j, i + 1)).join("")}<td class="tengah kecil">${R.filter((r) => r.jenis === j).length} bln</td></tr>`).join("")}</tbody></table></div>`;
    }

    // ---------- kontrol LRA vs Fungsional ----------
    // Fungsional per akun = jumlah rekening (6 segmen) semua sub-kegiatan, dinaikkan ke akun induknya
    function aggFungsional(f) {
      const agg = {};
      Object.values((f && f.subs) || {}).forEach((s) => Object.entries(s.rek || {}).forEach(([k, y]) => {
        const p = k.split(".");
        for (let i = 1; i <= p.length; i++) { const kk = p.slice(0, i).join("."); const a = (agg[kk] = agg[kk] || { b: 0, s: 0, pagu: 0 }); a.b += y.bulan || 0; a.s += y.sd || 0; a.pagu += y.pagu || 0; }
      }));
      return agg;
    }
    function kontrolData(m) {
      const f = cari("fungsional", m), l = cari("lra", m), s = cari("lrasd", m);
      if (!f || !f.subs || (!(l && l.akun) && !(s && s.akun))) return null;
      const agg = aggFungsional(f), peta = {};
      [["lb", l], ["ls", s]].forEach(([fld, d]) => ((d && d.akun) || []).forEach((a) => { const x = (peta[a.k] = peta[a.k] || { k: a.k, n: a.n }); x[fld] = a.real; }));
      Object.keys(agg).forEach((k) => { if (!peta[k]) peta[k] = { k, n: namaRek(k) }; });
      const baris = Object.values(peta).sort((a, b) => a.k.localeCompare(b.k, "id", { numeric: true })).map((x) => {
        const g = agg[x.k] || { b: 0, s: 0 };
        const sb = l ? (x.lb || 0) - g.b : null, ss = s ? (x.ls || 0) - g.s : null;
        return Object.assign(x, { fb: g.b, fs: g.s, sb, ss, ok: (sb == null || Math.abs(sb) <= 1000) && (ss == null || Math.abs(ss) <= 1000) });
      });
      return { f, l, s, baris, beda: baris.filter((b) => !b.ok) };
    }
    function cekSilang(m) {
      const f = cari("fungsional", m), l = cari("lra", m), s = cari("lrasd", m);
      const tot = (d) => ((d && d.akun) || []).find((a) => a.k === "5");
      const baris = [];
      const banding = (label, a, b) => {
        if (a == null || b == null) return;
        const sel = Math.round(a - b);
        baris.push(`${Math.abs(sel) <= 1000 ? "✅" : "⚠"} ${label}: Rp ${n(a)} vs Rp ${n(b)}${Math.abs(sel) > 1000 ? " — selisih Rp " + App.rp(sel) : ""}`);
      };
      const fT = f && (f.total || (f.subs ? Object.values(f.subs).reduce((t, x) => ({ bulan: t.bulan + (x.bulan || 0), sd: t.sd + (x.sd || 0) }), { bulan: 0, sd: 0 }) : null));
      if (fT && tot(l)) banding("LRA bulan " + BLN[m - 1] + " = Fungsional bulan ini", tot(l).real, fT.bulan);
      if (fT && tot(s)) banding("LRA s.d. " + BLN[m - 1] + " = Fungsional s.d. bulan ini", tot(s).real, fT.sd);
      const K = kontrolData(m);
      if (K) baris.push(K.beda.length ? `⚠ ${K.beda.length} akun/rekening LRA ≠ Fungsional — lihat <a href="#" data-ke-kontrol>Kontrol LRA = Fungsional</a>` : `✅ Semua ${K.baris.length} akun/rekening: LRA = Fungsional`);
      if (!f) baris.push("SPJ Fungsional " + BLN[m - 1] + " belum diunggah.");
      if (!l && !s) baris.push("LRA " + BLN[m - 1] + " belum diunggah.");
      return baris.length ? `<div class="kecil tak-cetak" style="margin:6px 0">${baris.join("<br>")}</div>` : "";
    }
    function tabelKontrol(m) {
      const K = kontrolData(m);
      if (!K) return `<div class="pita">Kontrol butuh SPJ Fungsional dan LRA (bulan atau s.d.) ${BLN[m - 1]} ${T} — versi upload terbaru.</div>`;
      const sel = (v) => (v == null ? "" : Math.abs(v) <= 1000 ? '<span style="color:var(--utama)">0</span>' : `<b style="color:var(--bahaya)">${App.rp(Math.round(v))}</b>`);
      return `<div class="tabel-bungkus"><table class="tabel-real"><thead><tr><th rowspan="2">Kode akun</th><th rowspan="2">Nama akun / rekening</th><th colspan="3" class="tengah">Bulan ${BLN[m - 1]}</th><th colspan="3" class="tengah">s.d. ${BLN[m - 1]}</th><th rowspan="2"></th></tr>
        <tr><th class="angka">LRA</th><th class="angka">Fungsional</th><th class="angka">Selisih</th><th class="angka">LRA</th><th class="angka">Fungsional</th><th class="angka">Selisih</th></tr></thead><tbody>
        ${K.baris.map((a) => { const lv = tingkatAkun(a.k); return `<tr${lv < 6 ? ' style="font-weight:bold"' : ""}><td style="padding-left:${6 + (lv - 1) * 8}px">${App.esc(a.k)}</td><td>${App.esc(a.n || namaRek(a.k))}</td>
          <td class="angka">${K.l ? n(a.lb) : ""}</td><td class="angka">${n(a.fb)}</td><td class="angka">${sel(a.sb)}</td><td class="angka">${K.s ? n(a.ls) : ""}</td><td class="angka">${n(a.fs)}</td><td class="angka">${sel(a.ss)}</td><td class="tengah">${a.ok ? "✅" : "⚠"}</td></tr>`; }).join("")}
        </tbody></table></div>
        <div class="kecil">Fungsional per akun = jumlah rekening belanja semua sub-kegiatan. ${K.beda.length ? `<b style="color:var(--bahaya)">${K.beda.length} baris berbeda.</b>` : "Semua cocok."} ${K.l ? "" : "LRA bulan " + BLN[m - 1] + " belum diunggah. "}${K.s ? "" : "LRA s.d. " + BLN[m - 1] + " belum diunggah."}</div>`;
    }

    // ---------- per sub-kegiatan (Fungsional), satu bulan ----------
    const KEPALA_LENGKAP = (m) => `<tr><th rowspan="2">Kode rekening</th><th rowspan="2">Uraian</th><th rowspan="2" class="angka">Jumlah anggaran</th><th colspan="3" class="tengah">SPJ - LS Gaji</th><th colspan="3" class="tengah">SPJ - LS Barang &amp; Jasa</th><th colspan="3" class="tengah">SPJ - UP/GU/TU</th><th rowspan="2" class="angka">Jumlah SPJ s.d. bulan ini</th><th rowspan="2" class="angka">Sisa pagu anggaran</th><th rowspan="2" class="angka">%</th></tr>
      <tr>${[0, 1, 2].map(() => `<th class="angka">s.d. bulan lalu</th><th class="angka">bulan ini</th><th class="angka">s.d. bulan ini</th>`).join("")}</tr>`;
    const KEPALA_RINGKAS = (m) => `<tr><th>Kode rekening</th><th>Uraian</th><th class="angka">Anggaran</th><th class="angka">Realisasi ${BLN[m - 1]}</th><th class="angka">Realisasi s.d. ${BLN[m - 1]}</th><th class="angka">Sisa anggaran</th><th class="angka">%</th></tr>`;
    const kolV = (v, lengkap) => (lengkap ? v.map((x) => `<td class="angka">${n(x)}</td>`).join("") + `<td class="angka">${pct(v[10], v[0])}</td>`
      : `<td class="angka">${n(v[0])}</td><td class="angka">${n(realBulan(v))}</td><td class="angka">${n(v[10])}</td><td class="angka">${n(v[11] != null ? v[11] : v[0] - v[10])}</td><td class="angka">${pct(v[10], v[0])}</td>`);
    const jumlahV = (rs) => rs.reduce((t, r) => t.map((x, i) => x + (r.v[i] || 0)), new Array(12).fill(0));

    function tabelSub(m) {
      const f = cari("fungsional", m);
      if (!f) return `<div class="pita">SPJ Fungsional ${BLN[m - 1]} ${T} belum diunggah.</div>`;
      if (!f.subs) return `<div class="pita">File Fungsional ${BLN[m - 1]} diunggah dengan versi aplikasi lama (hanya rekening persediaan). ${ADMIN ? "Unggah ulang file yang sama untuk melihat semua belanja." : "Minta Admin mengunggah ulang."}</div>`;
      if (!f.baris) return tabelSubLama(f, m);
      const lengkap = st.kolom === "lengkap", nKol = lengkap ? 15 : 7;
      // susun: baris OPD (sebelum program pertama), lalu program → kegiatan → sub-kegiatan → akun/rekening
      const opd = [], grup = [];
      let sub = null, mulai = false;
      f.baris.forEach((b) => {
        const j = jenisBaris(b.k);
        if (j === "prog" || j === "bid" || j === "keg" || j === "sub") mulai = true;
        if (!mulai) { if (j === "akun") opd.push(b); return; }
        if (j === "sub") { sub = { b, isi: [] }; grup.push({ j, b, sub }); return; }
        if (j === "akun") { if (sub) sub.isi.push(b); return; }
        sub = null;
        grup.push({ j, b });
      });
      const subTampil = grup.filter((g) => g.j === "sub" && bolehSub(g.b.k));
      let html = "";
      const nama = (b, j) => b.n || (j === "sub" ? namaSub(b.k) : j === "akun" ? namaRek(b.k) : "");
      if (!TERBATAS) opd.forEach((b) => (html += `<tr class="kecil" style="font-weight:bold"><td style="padding-left:${6 + (tingkatAkun(b.k) - 1) * 8}px">${App.esc(b.k)}</td><td>${App.esc(nama(b, "akun"))}</td>${kolV(b.v, lengkap)}</tr>`));
      grup.forEach((g) => {
        if (g.j !== "sub") {
          if (TERBATAS) return;
          html += `<tr class="${g.j === "keg" ? "subtotal" : "total"}"><td>${App.esc(g.b.k)}</td><td>${App.esc(nama(g.b, g.j))}</td>${kolV(g.b.v, lengkap)}</tr>`;
          return;
        }
        if (!bolehSub(g.b.k)) return;
        const buka = !!st.buka[g.b.k];
        html += `<tr class="baris-klik${buka ? " terbuka" : ""}" data-kode="${App.esc(g.b.k)}" title="Klik untuk rincian akun &amp; rekening belanja"><td>${buka ? "▾" : "▸"} <b>${App.esc(g.b.k)}</b></td><td><b>${App.esc(nama(g.b, "sub"))}</b></td>${kolV(g.b.v, lengkap)}</tr>`;
        if (buka) g.sub.isi.forEach((b) => { const lv = tingkatAkun(b.k); html += `<tr class="kecil"${lv < 6 ? ' style="font-style:italic"' : ""}><td style="padding-left:${14 + (lv - 1) * 8}px">${App.esc(b.k)}</td><td>${App.esc(nama(b, "akun"))}</td>${kolV(b.v, lengkap)}</tr>`; });
      });
      const total = TERBATAS ? jumlahV(subTampil.map((g) => g.b)) : (opd.find((b) => b.k === "5") || { v: jumlahV(subTampil.map((g) => g.b)) }).v;
      return `<div class="baris-alat tak-cetak"><button class="tombol" type="button" data-buka-semua>▾ Buka semua rincian</button><button class="tombol" type="button" data-tutup-semua>▸ Tutup semua</button>
          <label class="kecil">Kolom <select class="c-kolom"><option value="lengkap">Lengkap (seperti SPJ Fungsional SIPD)</option><option value="ringkas">Ringkas</option></select></label></div>
        <div class="tabel-bungkus"><table class="tabel-real${lengkap ? " tabel-lengkap" : ""}"><thead>${lengkap ? KEPALA_LENGKAP(m) : KEPALA_RINGKAS(m)}</thead>
        <tbody>${html || `<tr><td colspan="${nKol}" class="kosong">Tidak ada sub-kegiatan.</td></tr>`}</tbody>
        <tfoot><tr class="total"><td colspan="2">JUMLAH${TERBATAS ? " (bidang Anda)" : " BELANJA DAERAH"}</td>${kolV(total, lengkap)}</tr></tfoot></table></div>
        <div class="kecil tak-cetak">Sumber: ${App.esc(f.namaFile || "")}${f.bulanFile ? " (isi file: " + BLN[f.bulanFile - 1] + ")" : ""} · ${subTampil.length} sub-kegiatan. Realisasi bulan ini = SPJ LS Gaji + LS Barang &amp; Jasa + UP/GU/TU.</div>`;
    }
    // file Fungsional versi sebelumnya (tanpa baris lengkap): ringkas per sub-kegiatan
    function tabelSubLama(f, m) {
      const daftar = Object.entries(f.subs).filter(([kode]) => bolehSub(kode)).sort((a, b) => a[0].localeCompare(b[0], "id", { numeric: true }));
      const v = (x) => [x.pagu || 0, 0, 0, 0, 0, 0, 0, 0, x.bulan || 0, 0, x.sd || 0, (x.pagu || 0) - (x.sd || 0)];
      let html = "";
      daftar.forEach(([kode, x]) => {
        const buka = !!st.buka[kode];
        html += `<tr class="baris-klik${buka ? " terbuka" : ""}" data-kode="${App.esc(kode)}"><td>${buka ? "▾" : "▸"} <b>${App.esc(kode)}</b></td><td>${App.esc(x.n || namaSub(kode))}</td>${kolV(v(x), false)}</tr>`;
        if (buka) Object.entries(x.rek || {}).sort((a, b) => a[0].localeCompare(b[0], "id", { numeric: true })).forEach(([kr, y]) => (html += `<tr class="kecil"><td style="padding-left:26px">${App.esc(kr)}</td><td>${App.esc(y.n || namaRek(kr))}</td>${kolV(v(y), false)}</tr>`));
      });
      const tot = daftar.reduce((t, [, x]) => ({ pagu: t.pagu + (x.pagu || 0), bulan: t.bulan + (x.bulan || 0), sd: t.sd + (x.sd || 0) }), { pagu: 0, bulan: 0, sd: 0 });
      return `<div class="pita">File Fungsional ${BLN[m - 1]} diunggah sebelum pembaruan — tampil ringkas. ${ADMIN ? "Unggah ulang file yang sama untuk kolom lengkap (LS Gaji, LS Barang &amp; Jasa, UP/GU/TU) seperti di SIPD." : ""}</div>
        <div class="tabel-bungkus"><table class="tabel-real"><thead>${KEPALA_RINGKAS(m)}</thead><tbody>${html}</tbody><tfoot><tr class="total"><td colspan="2">JUMLAH</td>${kolV(v(tot), false)}</tr></tfoot></table></div>`;
    }

    // ---------- per akun OPD (LRA), satu bulan ----------
    function tabelLra(m) {
      const l = cari("lra", m), s = cari("lrasd", m);
      if (!l && !s) return `<div class="pita">LRA ${BLN[m - 1]} ${T} belum diunggah.</div>`;
      if (!(l || s).akun) return `<div class="pita">LRA ${BLN[m - 1]} diunggah dengan versi aplikasi lama (hanya rekening persediaan). ${ADMIN ? "Unggah ulang file yang sama." : "Minta Admin mengunggah ulang."}</div>`;
      const peta = {};
      [["b", l], ["s", s]].forEach(([f2, d]) => ((d && d.akun) || []).forEach((a) => { const x = (peta[a.k] = peta[a.k] || { k: a.k, n: a.n, pagu: a.pagu }); x[f2] = a.real; if (!x.n) x.n = a.n; }));
      const baris = Object.values(peta).sort((a, b) => a.k.localeCompare(b.k, "id", { numeric: true }));
      return `<div class="tabel-bungkus"><table class="tabel-real"><thead><tr><th>Kode akun</th><th>Nama akun</th><th class="angka">Alokasi</th><th class="angka">Realisasi ${BLN[m - 1]}</th><th class="angka">Realisasi s.d. ${BLN[m - 1]}</th><th class="angka">Sisa</th><th class="angka">%</th></tr></thead><tbody>
        ${baris.map((a) => { const lv = tingkatAkun(a.k); return `<tr${lv < 6 ? ' style="font-weight:bold"' : ""}><td style="padding-left:${6 + (lv - 1) * 8}px">${App.esc(a.k)}</td><td>${App.esc(a.n || namaRek(a.k))}</td><td class="angka">${n(a.pagu)}</td><td class="angka">${l ? n(a.b) : ""}</td><td class="angka">${s ? n(a.s) : ""}</td><td class="angka">${s ? n((a.pagu || 0) - (a.s || 0)) : ""}</td><td class="angka">${s ? pct(a.s, a.pagu) : l ? pct(a.b, a.pagu) : ""}</td></tr>`; }).join("")}
        </tbody></table></div>
        <div class="kecil tak-cetak">${l ? "LRA bulan: " + App.esc(l.namaFile || "") : "LRA bulan " + BLN[m - 1] + " belum diunggah"} · ${s ? "LRA s.d.: " + App.esc(s.namaFile || "") : "LRA s.d. " + BLN[m - 1] + " belum diunggah"}</div>`;
    }

    // ---------- SEMUA BULAN ----------
    const kepalaBulan = () => BLN.map((b) => `<th class="angka">${b.slice(0, 3)}</th>`).join("");
    function semuaSub() {
      const F = BLN.map((b, i) => cari("fungsional", i + 1));
      if (!F.some(Boolean)) return `<div class="pita">Belum ada SPJ Fungsional ${T} yang diunggah.</div>`;
      const mAkhir = terakhir("fungsional"), fAkhir = F[mAkhir - 1];
      const kodeSub = [...new Set(F.filter(Boolean).flatMap((f) => Object.keys(f.subs || {})))].filter(bolehSub).sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
      const tot = { pagu: 0, b: new Array(12).fill(0), sd: 0 };
      let html = "";
      kodeSub.forEach((kode) => {
        const xa = ((fAkhir && fAkhir.subs) || {})[kode] || {};
        const per = F.map((f) => (f && f.subs && f.subs[kode] ? f.subs[kode].bulan || 0 : null));
        tot.pagu += xa.pagu || 0; tot.sd += xa.sd || 0; per.forEach((v, i) => (tot.b[i] += v || 0));
        const buka = !!st.buka[kode];
        html += `<tr class="baris-klik${buka ? " terbuka" : ""}" data-kode="${App.esc(kode)}" title="Klik untuk rincian rekening"><td>${buka ? "▾" : "▸"} <b>${App.esc(kode)}</b></td><td>${App.esc(xa.n || namaSub(kode))}</td><td class="angka">${n(xa.pagu)}</td>${per.map((v) => `<td class="angka">${v == null ? "" : n(v)}</td>`).join("")}<td class="angka"><b>${n(xa.sd)}</b></td><td class="angka">${n((xa.pagu || 0) - (xa.sd || 0))}</td><td class="angka">${pct(xa.sd, xa.pagu)}</td></tr>`;
        if (buka) {
          const kr = [...new Set(F.filter(Boolean).flatMap((f) => Object.keys(((f.subs || {})[kode] || {}).rek || {})))].sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
          kr.forEach((r) => {
            const ya = (xa.rek || {})[r] || {};
            html += `<tr class="kecil"><td style="padding-left:26px">${App.esc(r)}</td><td>${App.esc(ya.n || namaRek(r))}</td><td class="angka">${n(ya.pagu)}</td>${F.map((f) => { const y = f && f.subs && f.subs[kode] && (f.subs[kode].rek || {})[r]; return `<td class="angka">${y ? n(y.bulan) : ""}</td>`; }).join("")}<td class="angka">${n(ya.sd)}</td><td class="angka">${n((ya.pagu || 0) - (ya.sd || 0))}</td><td class="angka">${pct(ya.sd, ya.pagu)}</td></tr>`;
          });
        }
      });
      return `<div class="tabel-bungkus"><table class="tabel-real tabel-lengkap"><thead><tr><th>Kode</th><th>Sub-kegiatan / Rekening</th><th class="angka">Anggaran</th>${kepalaBulan()}<th class="angka">s.d. ${BLN[mAkhir - 1]}</th><th class="angka">Sisa</th><th class="angka">%</th></tr></thead>
        <tbody>${html || '<tr><td colspan="18" class="kosong">Tidak ada sub-kegiatan.</td></tr>'}</tbody>
        <tfoot><tr class="total"><td colspan="2">JUMLAH${TERBATAS ? " (bidang Anda)" : ""}</td><td class="angka">${n(tot.pagu)}</td>${tot.b.map((v, i) => `<td class="angka">${F[i] ? n(v) : ""}</td>`).join("")}<td class="angka">${n(tot.sd)}</td><td class="angka">${n(tot.pagu - tot.sd)}</td><td class="angka">${pct(tot.sd, tot.pagu)}</td></tr></tfoot></table></div>
        <div class="kecil tak-cetak">Kolom bulan = realisasi bulan itu (SPJ Fungsional). Anggaran &amp; s.d. dari Fungsional terakhir (${BLN[mAkhir - 1]}). Bulan kosong = belum diunggah.</div>`;
    }
    function semuaLra() {
      const L = BLN.map((b, i) => cari("lra", i + 1)), mS = terakhir("lrasd"), S = mS ? cari("lrasd", mS) : null;
      if (!L.some(Boolean) && !S) return `<div class="pita">Belum ada LRA ${T} yang diunggah.</div>`;
      const peta = {};
      L.forEach((d, i) => ((d && d.akun) || []).forEach((a) => { const x = (peta[a.k] = peta[a.k] || { k: a.k, n: a.n, pagu: a.pagu, b: [] }); x.b[i] = a.real; if (!x.n) x.n = a.n; x.pagu = a.pagu; }));
      ((S && S.akun) || []).forEach((a) => { const x = (peta[a.k] = peta[a.k] || { k: a.k, n: a.n, pagu: a.pagu, b: [] }); x.s = a.real; x.pagu = a.pagu; });
      const baris = Object.values(peta).sort((a, b) => a.k.localeCompare(b.k, "id", { numeric: true }));
      return `<div class="tabel-bungkus"><table class="tabel-real tabel-lengkap"><thead><tr><th>Kode akun</th><th>Nama akun</th><th class="angka">Alokasi</th>${kepalaBulan()}<th class="angka">${S ? "s.d. " + BLN[mS - 1] : "s.d."}</th><th class="angka">%</th></tr></thead><tbody>
        ${baris.map((a) => { const lv = tingkatAkun(a.k); return `<tr${lv < 6 ? ' style="font-weight:bold"' : ""}><td style="padding-left:${6 + (lv - 1) * 8}px">${App.esc(a.k)}</td><td>${App.esc(a.n || namaRek(a.k))}</td><td class="angka">${n(a.pagu)}</td>${BLN.map((b, i) => `<td class="angka">${L[i] ? n(a.b[i]) : ""}</td>`).join("")}<td class="angka">${S ? n(a.s) : ""}</td><td class="angka">${S ? pct(a.s, a.pagu) : ""}</td></tr>`; }).join("")}
        </tbody></table></div><div class="kecil tak-cetak">Kolom bulan = LRA bulan itu. Kolom s.d. = LRA s.d. terakhir yang diunggah. Bulan kosong = belum diunggah.</div>`;
    }
    function semuaKontrol() {
      const baris = BLN.map((b, i) => {
        const m = i + 1, f = cari("fungsional", m), l = cari("lra", m), s = cari("lrasd", m);
        if (!f && !l && !s) return `<tr><td>${b}</td><td colspan="8" class="kecil" style="color:var(--redup)">belum ada upload</td></tr>`;
        const fT = f && (f.total || (f.subs ? Object.values(f.subs).reduce((t, x) => ({ bulan: t.bulan + (x.bulan || 0), sd: t.sd + (x.sd || 0) }), { bulan: 0, sd: 0 }) : null));
        const tot = (d) => (((d && d.akun) || []).find((a) => a.k === "5") || {}).real;
        const lb = tot(l), ls = tot(s), K = kontrolData(m);
        const sel = (a, b) => (a == null || b == null ? "" : Math.abs(a - b) <= 1000 ? "0" : `<b style="color:var(--bahaya)">${App.rp(Math.round(a - b))}</b>`);
        const ok = K ? !K.beda.length : null;
        return `<tr class="baris-klik" data-bulan-ke="${m}" title="Buka kontrol bulan ${b}"><td>${b}</td><td class="angka">${l ? n(lb) : ""}</td><td class="angka">${fT ? n(fT.bulan) : ""}</td><td class="angka">${sel(lb, fT && fT.bulan)}</td><td class="angka">${s ? n(ls) : ""}</td><td class="angka">${fT ? n(fT.sd) : ""}</td><td class="angka">${sel(ls, fT && fT.sd)}</td>
          <td>${ok == null ? '<span class="kecil">belum lengkap</span>' : ok ? "✅ semua akun cocok" : `⚠ ${K.beda.length} akun beda`}</td></tr>`;
      }).join("");
      return `<div class="tabel-bungkus"><table class="tabel-real"><thead><tr><th rowspan="2">Bulan</th><th colspan="3" class="tengah">Realisasi bulan ini</th><th colspan="3" class="tengah">Realisasi s.d. bulan ini</th><th rowspan="2">Kontrol per akun</th></tr>
        <tr><th class="angka">LRA</th><th class="angka">Fungsional</th><th class="angka">Selisih</th><th class="angka">LRA</th><th class="angka">Fungsional</th><th class="angka">Selisih</th></tr></thead><tbody>${baris}</tbody></table></div>
        <div class="kecil tak-cetak">Klik baris bulan untuk kontrol per akun / rekening bulan itu.</div>`;
    }

    const JUDUL = { sub: "REALISASI ANGGARAN PER SUB-KEGIATAN (SPJ FUNGSIONAL)", lra: "LAPORAN REALISASI ANGGARAN (LRA)", kontrol: "KONTROL LRA = SPJ FUNGSIONAL" };
    function gambar() {
      try { sessionStorage.setItem("realisasi_anggaran", JSON.stringify({ bulan: st.bulan, tampil: st.tampil, kolom: st.kolom })); } catch (e) {}
      const m = Number(st.bulan);
      el.querySelector(".wadah-ringkas").innerHTML = ringkasan();
      el.querySelector(".c-bulan").value = String(m);
      el.querySelectorAll("[data-tampil]").forEach((b) => b.classList.toggle("utama", b.dataset.tampil === st.tampil));
      const up = el.querySelector("[data-upload]"); if (up) up.textContent = m ? `⤒ Upload LRA / Fungsional untuk ${BLN[m - 1]}` : "⤒ Upload LRA / Fungsional (bulan sesuai isi file)";
      const isi = m ? (st.tampil === "sub" ? tabelSub(m) : st.tampil === "lra" ? tabelLra(m) : tabelKontrol(m)) : (st.tampil === "sub" ? semuaSub() : st.tampil === "lra" ? semuaLra() : semuaKontrol());
      el.querySelector(".wadah-real").innerHTML = `<div class="ctk-judul">${JUDUL[st.tampil]}<br>${m ? "Bulan " + BLN[m - 1] : "Januari s.d. Desember"} ${T}</div>${m ? cekSilang(m) : ""}${isi}`;
      el.querySelectorAll("[data-bln]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); st.bulan = Number(a.dataset.bln); gambar(); }));
      el.querySelectorAll(".tabel-real tr[data-kode]").forEach((tr) => (tr.onclick = () => { st.buka[tr.dataset.kode] = !st.buka[tr.dataset.kode]; gambar(); }));
      el.querySelectorAll("[data-bulan-ke]").forEach((tr) => (tr.onclick = () => { st.bulan = Number(tr.dataset.bulanKe); st.tampil = "kontrol"; gambar(); }));
      const kk = el.querySelector("[data-ke-kontrol]"); if (kk) kk.onclick = (e) => { e.preventDefault(); st.tampil = "kontrol"; gambar(); };
      const ck = el.querySelector(".c-kolom"); if (ck) { ck.value = st.kolom; ck.onchange = () => { st.kolom = ck.value; gambar(); }; }
      const bs = el.querySelector("[data-buka-semua]"); if (bs) bs.onclick = () => { el.querySelectorAll(".tabel-real tr[data-kode]").forEach((tr) => (st.buka[tr.dataset.kode] = true)); gambar(); };
      const ts = el.querySelector("[data-tutup-semua]"); if (ts) ts.onclick = () => { st.buka = {}; gambar(); };
    }

    async function unggah(files) {
      if (!App.bacaRealisasi) return App.toast("Modul Pusat Upload belum termuat.", 5000);
      const m = Number(st.bulan), hasil = [];
      for (const f of files) {
        try {
          const H = await App.bacaRealisasi(f);
          if (H.tahun != T && !confirm(`${f.name}: tahun file ${H.tahun}, tahun aktif ${T}. Tetap simpan ke ${T}?`)) { hasil.push("⏭ " + f.name + " dilewati"); continue; }
          H.tahun = T;
          const tujuan = m || Number(H.bulan);   // "Semua bulan" → bulan dari isi file
          if (m && Number(H.bulan) !== m && !confirm(`${f.name}: isi file ${NAMA[H.jenis]} bulan ${BLN[H.bulan - 1]}, sedangkan bulan yang dipilih ${BLN[m - 1]}.\n\nSimpan sebagai ${BLN[m - 1]}?\n(Batal = lewati file ini)`)) { hasil.push("⏭ " + f.name + " dilewati"); continue; }
          const lama = cari(H.jenis, tujuan);
          if (lama && !confirm(`${f.name}\n\n♻ ${NAMA[H.jenis]} ${BLN[tujuan - 1]} ${T} SUDAH ADA:\n   file ${lama.namaFile || "-"}\n   diunggah ${lama._oleh || ""} ${App.waktu(lama._waktu) || ""}\n\nTimpa dengan file baru ini?\n(Batal = lewati file ini)`)) { hasil.push("⏭ " + f.name + " dilewati (data lama dipertahankan)"); continue; }
          const d = await App.simpanRealisasi(H, f.name, tujuan);
          hasil.push(`✅ ${f.name}: ${NAMA[d.jenis]} ${BLN[tujuan - 1]}${lama ? " (mengganti file sebelumnya)" : ""}`);
        } catch (e) { hasil.push("❌ " + f.name + ": " + e.message); }
      }
      await muat();
      gambar();
      el.querySelector(".log-real").innerHTML = hasil.map((x) => `<div class="kecil">${App.esc(x)}</div>`).join("");
    }

    async function hapus() {
      const ids = [...el.querySelectorAll("[data-hapus-id]:checked")].map((x) => x.dataset.hapusId);
      if (!ids.length) return App.toast("Centang dulu file yang mau dihapus pada tabel ringkasan (kotak di samping ✅).", 6000);
      const teks = ids.map((id) => { const d = R.find((r) => r.id === id); return `• ${NAMA[d.jenis]} ${BLN[d.bulan - 1]} ${T} (${d.namaFile || ""})`; }).join("\n");
      if (!confirm(`Hapus data upload berikut?\n\n${teks}\n\nCek Kesesuaian SPJ untuk bulan tersebut juga ikut kosong.`)) return;
      try { await App.db.hapusBanyak("realisasi", ids); await muat(); gambar(); App.toast(`✅ ${ids.length} data dihapus.`, 5000); }
      catch (e) { App.toast("Gagal menghapus: " + e.message, 7000); }
    }

    async function keExcel() {
      const m = Number(st.bulan), lembar = [];
      if (m) {
        const f = cari("fungsional", m), l = cari("lra", m), s = cari("lrasd", m);
        if (f && f.baris) {
          const baris = [["Kode rekening", "Uraian", "Jumlah anggaran", "LS Gaji s.d. bulan lalu", "LS Gaji bulan ini", "LS Gaji s.d. bulan ini", "LS B&J s.d. bulan lalu", "LS B&J bulan ini", "LS B&J s.d. bulan ini",
            "UP/GU/TU s.d. bulan lalu", "UP/GU/TU bulan ini", "UP/GU/TU s.d. bulan ini", "Jumlah SPJ s.d. bulan ini", "Sisa pagu anggaran"]];
          let bolehIni = !TERBATAS;
          f.baris.forEach((b) => {
            const j = jenisBaris(b.k);
            if (j === "sub") bolehIni = bolehSub(b.k);
            else if (j !== "akun") bolehIni = !TERBATAS;
            if (!bolehIni) return;
            baris.push([b.k, b.n || (j === "sub" ? namaSub(b.k) : namaRek(b.k))].concat(b.v));
          });
          lembar.push({ nama: "Fungsional " + BLN[m - 1], baris, lebar: [24, 50].concat(new Array(12).fill(15)) });
        } else if (f && f.subs) {
          const baris = [["Kode", "Sub-kegiatan / Rekening", "Anggaran", "Realisasi " + BLN[m - 1], "Realisasi s.d. " + BLN[m - 1], "Sisa"]];
          Object.entries(f.subs).filter(([k]) => bolehSub(k)).sort((a, b) => a[0].localeCompare(b[0], "id", { numeric: true })).forEach(([kode, x]) => {
            baris.push([kode, x.n || namaSub(kode), x.pagu, x.bulan, x.sd, (x.pagu || 0) - (x.sd || 0)]);
            Object.entries(x.rek || {}).forEach(([kr, y]) => baris.push(["   " + kr, y.n || namaRek(kr), y.pagu, y.bulan, y.sd, (y.pagu || 0) - (y.sd || 0)]));
          });
          lembar.push({ nama: "Fungsional " + BLN[m - 1], baris, lebar: [24, 60, 16, 16, 16, 16] });
        }
        [["LRA " + BLN[m - 1], l], ["LRA sd " + BLN[m - 1], s]].forEach(([nm, d]) => {
          if (d && d.akun) lembar.push({ nama: nm, baris: [["Kode akun", "Nama akun", "Alokasi", "Realisasi"]].concat(d.akun.map((a) => [a.k, a.n || namaRek(a.k), a.pagu, a.real])), lebar: [24, 60, 16, 16] });
        });
        const K = !TERBATAS && kontrolData(m);
        if (K) lembar.push({ nama: "Kontrol " + BLN[m - 1], baris: [["Kode akun", "Nama", "LRA bulan", "Fungsional bulan", "Selisih", "LRA s.d.", "Fungsional s.d.", "Selisih", "Status"]]
          .concat(K.baris.map((a) => [a.k, a.n || namaRek(a.k), K.l ? a.lb || 0 : "", a.fb, a.sb == null ? "" : a.sb, K.s ? a.ls || 0 : "", a.fs, a.ss == null ? "" : a.ss, a.ok ? "cocok" : "BEDA"])), lebar: [24, 50, 16, 16, 14, 16, 16, 14, 8] });
      } else {
        const F = BLN.map((b, i) => cari("fungsional", i + 1)), mA = terakhir("fungsional");
        if (mA) {
          const fA = F[mA - 1];
          const baris = [["Kode", "Sub-kegiatan / Rekening", "Anggaran"].concat(BLN, ["s.d. " + BLN[mA - 1], "Sisa"])];
          [...new Set(F.filter(Boolean).flatMap((f) => Object.keys(f.subs || {})))].filter(bolehSub).sort((a, b) => a.localeCompare(b, "id", { numeric: true })).forEach((kode) => {
            const xa = ((fA && fA.subs) || {})[kode] || {};
            baris.push([kode, xa.n || namaSub(kode), xa.pagu || 0].concat(F.map((f) => (f && f.subs && f.subs[kode] ? f.subs[kode].bulan || 0 : "")), [xa.sd || 0, (xa.pagu || 0) - (xa.sd || 0)]));
            [...new Set(F.filter(Boolean).flatMap((f) => Object.keys(((f.subs || {})[kode] || {}).rek || {})))].sort().forEach((r) => {
              const ya = (xa.rek || {})[r] || {};
              baris.push(["   " + r, ya.n || namaRek(r), ya.pagu || 0].concat(F.map((f) => { const y = f && f.subs && f.subs[kode] && (f.subs[kode].rek || {})[r]; return y ? y.bulan || 0 : ""; }), [ya.sd || 0, (ya.pagu || 0) - (ya.sd || 0)]));
            });
          });
          lembar.push({ nama: "Fungsional per bulan", baris, lebar: [24, 50, 16].concat(new Array(14).fill(14)) });
        }
        const L = BLN.map((b, i) => cari("lra", i + 1));
        if (L.some(Boolean)) {
          const peta = {};
          L.forEach((d, i) => ((d && d.akun) || []).forEach((a) => { const x = (peta[a.k] = peta[a.k] || { k: a.k, n: a.n, pagu: a.pagu, b: [] }); x.b[i] = a.real; }));
          lembar.push({ nama: "LRA per bulan", baris: [["Kode akun", "Nama akun", "Alokasi"].concat(BLN)].concat(Object.values(peta).sort((a, b) => a.k.localeCompare(b.k, "id", { numeric: true })).map((a) => [a.k, a.n || namaRek(a.k), a.pagu].concat(BLN.map((b, i) => (L[i] ? a.b[i] || 0 : ""))))), lebar: [24, 50, 16].concat(new Array(12).fill(14)) });
        }
      }
      if (!lembar.length) return App.toast("Belum ada data untuk diekspor.", 4000);
      await App.keExcel(`Realisasi ${m ? BLN[m - 1] : "Jan-Des"} ${T}.xlsx`, lembar);
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 6mm 8mm; } .tabel-ringkas th, .tabel-ringkas td { padding: 4px 6px; } .tabel-ringkas th.bulan-aktif { background: var(--utama-lembut); } .tabel-ringkas th a { text-decoration: none; }
        .tabel-lengkap { font-size: 11px; } .tabel-lengkap th, .tabel-lengkap td { padding: 3px 4px; } @media print { .tabel-lengkap { font-size: 7.5px; } .tabel-lengkap th, .tabel-lengkap td { padding: 1px 2px; } }</style>
      <h1>Realisasi LRA &amp; SPJ Fungsional</h1>
      <p class="ket">Hasil upload LRA dan SPJ Fungsional (SIPD) per bulan. Kontrol realisasi per sub-kegiatan dan rekening belanja memakai <b>SPJ Fungsional</b>; total dan tiap akun dikontrol dengan <b>LRA</b>. ${ADMIN ? "Pilih bulan lalu unggah file bulan itu — atau pilih <b>Semua bulan</b> untuk mengunggah banyak bulan sekaligus (bulan dibaca dari isi file). Unggah ulang bulan yang sama = mengganti. Untuk menghapus, centang kotak di samping ✅ lalu klik Hapus." : "Data diunggah oleh Admin."}</p>
      ${App.pitaBidang()}
      <div class="kartu tak-cetak">
        <div class="wadah-ringkas"></div>
        <div class="baris-alat" style="margin-top:8px">
          <label>Bulan <select class="c-bulan"><option value="0">Semua bulan (Jan–Des)</option>${App.pilihanBulan().map((b) => `<option value="${b.nilai}">${b.label}</option>`).join("")}</select></label>
          <button class="tombol" type="button" data-tampil="sub">Per sub-kegiatan (Fungsional)</button>
          <button class="tombol" type="button" data-tampil="lra">Per akun OPD (LRA)</button>
          ${TERBATAS ? "" : '<button class="tombol" type="button" data-tampil="kontrol">Kontrol LRA = Fungsional</button>'}
          <button class="tombol" type="button" data-cetak>🖨 Cetak</button>
          <button class="tombol" type="button" data-excel>⤓ Excel</button>
        </div>
        ${ADMIN ? `<div class="baris-alat">
          <button class="tombol utama" type="button" data-upload>⤒ Upload</button><input type="file" accept=".xlsx,.xls,.pdf" multiple hidden class="file-real">
          <button class="tombol bahaya" type="button" data-hapus>🗑 Hapus yang dicentang</button>
          <span class="kecil">File SPJ Fungsional / LRA / LRA s.d. dari SIPD (Excel atau PDF) — boleh beberapa sekaligus. Bisa juga lewat <a href="#/impor">Pusat Upload</a>.</span>
        </div><div class="log-real"></div>` : ""}
      </div>
      <div class="wadah-real lembar-cetak"></div>`;
    if (TERBATAS && st.tampil === "kontrol") st.tampil = "sub";
    el.querySelector(".c-bulan").onchange = (e) => { st.bulan = Number(e.target.value); gambar(); };
    el.querySelectorAll("[data-tampil]").forEach((b) => (b.onclick = () => { st.tampil = b.dataset.tampil; gambar(); }));
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-excel]").onclick = () => keExcel().catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
    if (ADMIN) {
      const fi = el.querySelector(".file-real");
      el.querySelector("[data-upload]").onclick = () => fi.click();
      fi.onchange = async () => { const fs = [...fi.files]; fi.value = ""; if (fs.length) await unggah(fs); };
      el.querySelector("[data-hapus]").onclick = () => hapus();
    }
    gambar();
  },
});
