/* Modul (Anggaran): Realisasi LRA & SPJ Fungsional per bulan
   - Ringkasan 12 bulan: file apa yang sudah diunggah (Fungsional, LRA bulan, LRA s.d.)
   - Admin: unggah file untuk bulan yang dipilih (bulan pilihan menang bila isi file berbeda), hapus dengan centang
   - Tampilan: per sub-kegiatan (SPJ Fungsional, klik untuk rincian rekening) atau per akun OPD (LRA)
   - Cek silang: total LRA = total Fungsional bulan ini / s.d.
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
    const terakhir = () => Math.max(0, ...R.map((r) => Number(r.bulan) || 0));
    const st = { bulan: terakhir() || App.bulanIni(), tampil: "sub", buka: {} };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("realisasi_anggaran") || "{}"), { buka: {} }); } catch (e) {}
    const n = (v) => (Number(v) ? App.rp(Math.round(v)) : "-");
    const pct = (a, b) => (b ? (Math.round((a / b) * 1000) / 10).toLocaleString("id-ID") + "%" : "-");
    const kegDariKode = (kode) => KEG.find((k) => k.kode === kode) || null;
    // nama sub-kegiatan: dari file (Excel), Anggaran → Sub-Kegiatan, atau file Fungsional bulan lain
    const namaSub = (kode) => { const k = kegDariKode(kode); if (k && k.nama) return k.nama; for (const r of R) { const x = (r.subs || {})[kode]; if (x && x.n) return x.n; } return ""; };
    // nama rekening bila file PDF (tanpa uraian): dari LRA mana saja / rincian DPA
    const namaRek = (() => {
      const m = {};
      R.forEach((r) => (r.akun || []).forEach((a) => { if (a.n && !m[a.k]) m[a.k] = a.n; }));
      KEG.forEach((k) => ["perubahan", "murni"].forEach((v) => (((k.rincianDpa || {})[v] || {}).rekening || []).forEach((x) => { if (x.nama && !m[x.kode]) m[x.kode] = x.nama; })));
      return (kode) => m[kode] || "";
    })();

    function ringkasan() {
      const sel = (j, m) => {
        const d = cari(j, m);
        if (!d) return `<td class="tengah kecil" style="color:var(--redup)">-</td>`;
        const t = `${d.namaFile || ""}${d.bulanFile ? " · isi file: " + BLN[d.bulanFile - 1] : ""} · ${d._oleh || ""} ${App.waktu(d._waktu)}`;
        return `<td class="tengah" title="${App.esc(t)}">${ADMIN ? `<input type="checkbox" data-hapus-id="${App.esc(d.id)}" title="centang untuk dihapus"> ` : ""}✅</td>`;
      };
      return `<div class="tabel-bungkus"><table class="tabel-ringkas"><thead><tr><th>File</th>${BLN.map((b, i) => `<th class="tengah${i + 1 === Number(st.bulan) ? " bulan-aktif" : ""}"><a href="#" data-bln="${i + 1}">${b.slice(0, 3)}</a></th>`).join("")}</tr></thead>
        <tbody>${JENIS.map((j) => `<tr><td>${NAMA[j]}</td>${BLN.map((b, i) => sel(j, i + 1)).join("")}</tr>`).join("")}</tbody></table></div>`;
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
      if (fT && tot(l)) banding("LRA bulan " + BLN[m - 1] + " vs Fungsional bulan ini", tot(l).real, fT.bulan);
      if (fT && tot(s)) banding("LRA s.d. " + BLN[m - 1] + " vs Fungsional s.d. bulan ini", tot(s).real, fT.sd);
      return baris.length ? `<div class="kecil" style="margin:6px 0">${baris.join("<br>")}</div>` : "";
    }

    // ---------- per sub-kegiatan (Fungsional) ----------
    function tabelSub(m) {
      const f = cari("fungsional", m);
      if (!f) return `<div class="pita">SPJ Fungsional ${BLN[m - 1]} ${T} belum diunggah.</div>`;
      if (!f.subs) return `<div class="pita">File Fungsional ${BLN[m - 1]} diunggah dengan versi aplikasi lama (hanya rekening persediaan). ${ADMIN ? "Unggah ulang file yang sama untuk melihat semua belanja." : "Minta Admin mengunggah ulang."}</div>`;
      const daftar = Object.entries(f.subs).map(([kode, x]) => ({ kode, x: Object.assign({}, x, { n: x.n || namaSub(kode) }), k: kegDariKode(kode) }))
        .filter((r) => (r.k ? App.kegBoleh(r.k) : App.bidangBoleh(App.namaBidang(App.bidangDariKode(r.kode)))))
        .sort((a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true }));
      const perBidang = {};
      daftar.forEach((r) => (perBidang[r.k ? App.bidangSubKeg(r.k) : App.namaBidang(App.bidangDariKode(r.kode))] = perBidang[r.k ? App.bidangSubKeg(r.k) : App.namaBidang(App.bidangDariKode(r.kode))] || []).push(r));
      const sum = (rs, f2) => rs.reduce((t, r) => t + (r.x[f2] || 0), 0);
      const kol = (x) => `<td class="angka">${n(x.pagu)}</td><td class="angka">${n(x.bulan)}</td><td class="angka">${n(x.sd)}</td><td class="angka">${n((x.pagu || 0) - (x.sd || 0))}</td><td class="angka">${pct(x.sd, x.pagu)}</td>`;
      let html = "";
      Object.entries(perBidang).forEach(([bd, rs]) => {
        html += `<tr class="subtotal"><td colspan="2">${App.esc(bd)}</td>${kol({ pagu: sum(rs, "pagu"), bulan: sum(rs, "bulan"), sd: sum(rs, "sd") })}</tr>`;
        rs.forEach((r) => {
          const buka = !!st.buka[r.kode];
          html += `<tr class="baris-klik${buka ? " terbuka" : ""}" data-kode="${App.esc(r.kode)}" title="Klik untuk rincian per rekening"><td>${buka ? "▾" : "▸"} <b>${App.esc(r.kode)}</b></td><td>${App.esc(r.x.n || (r.k && r.k.nama) || "")}</td>${kol(r.x)}</tr>`;
          if (buka) Object.entries(r.x.rek || {}).sort((a, b) => a[0].localeCompare(b[0], "id", { numeric: true })).forEach(([kr, y]) => {
            html += `<tr class="kecil"><td style="padding-left:26px">${App.esc(kr)}</td><td>${App.esc(y.n || namaRek(kr))}</td>${kol(y)}</tr>`;
          });
        });
      });
      const semua = { pagu: sum(daftar, "pagu"), bulan: sum(daftar, "bulan"), sd: sum(daftar, "sd") };
      return `<div class="tabel-bungkus"><table class="tabel-real"><thead><tr><th>Kode</th><th>Sub-kegiatan / Rekening</th><th class="angka">Anggaran</th><th class="angka">Realisasi ${BLN[m - 1]}</th><th class="angka">Realisasi s.d. ${BLN[m - 1]}</th><th class="angka">Sisa anggaran</th><th class="angka">%</th></tr></thead>
        <tbody>${html || '<tr><td colspan="7" class="kosong">Tidak ada sub-kegiatan.</td></tr>'}</tbody>
        <tfoot><tr class="total"><td colspan="2">JUMLAH${App.bidangSaya() ? " (bidang Anda)" : ""}</td>${kol(semua)}</tr></tfoot></table></div>
        <div class="kecil tak-cetak">Sumber: ${App.esc(f.namaFile || "")}${f.bulanFile ? " (isi file: " + BLN[f.bulanFile - 1] + ")" : ""}. Realisasi = SPJ LS Gaji + LS Barang &amp; Jasa + UP/GU/TU.</div>`;
    }

    // ---------- per akun OPD (LRA) ----------
    function tabelLra(m) {
      const l = cari("lra", m), s = cari("lrasd", m);
      if (!l && !s) return `<div class="pita">LRA ${BLN[m - 1]} ${T} belum diunggah.</div>`;
      if (!(l || s).akun) return `<div class="pita">LRA ${BLN[m - 1]} diunggah dengan versi aplikasi lama (hanya rekening persediaan). ${ADMIN ? "Unggah ulang file yang sama." : "Minta Admin mengunggah ulang."}</div>`;
      const peta = {};
      [["b", l], ["s", s]].forEach(([f2, d]) => ((d && d.akun) || []).forEach((a) => { const x = (peta[a.k] = peta[a.k] || { k: a.k, n: a.n, pagu: a.pagu }); x[f2] = a.real; if (!x.n) x.n = a.n; }));
      const baris = Object.values(peta).sort((a, b) => a.k.localeCompare(b.k, "id", { numeric: true }));
      return `<div class="tabel-bungkus"><table class="tabel-real"><thead><tr><th>Kode akun</th><th>Nama akun</th><th class="angka">Alokasi</th><th class="angka">Realisasi ${BLN[m - 1]}</th><th class="angka">Realisasi s.d. ${BLN[m - 1]}</th><th class="angka">Sisa</th><th class="angka">%</th></tr></thead><tbody>
        ${baris.map((a) => { const lv = a.k.split(".").length; return `<tr${lv < 6 ? ' style="font-weight:bold"' : ""}><td style="padding-left:${6 + (lv - 1) * 8}px">${App.esc(a.k)}</td><td>${App.esc(a.n || namaRek(a.k))}</td><td class="angka">${n(a.pagu)}</td><td class="angka">${l ? n(a.b) : ""}</td><td class="angka">${s ? n(a.s) : ""}</td><td class="angka">${s ? n((a.pagu || 0) - (a.s || 0)) : ""}</td><td class="angka">${s ? pct(a.s, a.pagu) : l ? pct(a.b, a.pagu) : ""}</td></tr>`; }).join("")}
        </tbody></table></div>
        <div class="kecil tak-cetak">${l ? "LRA bulan: " + App.esc(l.namaFile || "") : "LRA bulan " + BLN[m - 1] + " belum diunggah"} · ${s ? "LRA s.d.: " + App.esc(s.namaFile || "") : "LRA s.d. " + BLN[m - 1] + " belum diunggah"}</div>`;
    }

    function gambar() {
      try { sessionStorage.setItem("realisasi_anggaran", JSON.stringify({ bulan: st.bulan, tampil: st.tampil })); } catch (e) {}
      const m = Number(st.bulan);
      el.querySelector(".wadah-ringkas").innerHTML = ringkasan();
      el.querySelector(".c-bulan").value = String(m);
      el.querySelectorAll("[data-tampil]").forEach((b) => b.classList.toggle("utama", b.dataset.tampil === st.tampil));
      const up = el.querySelector("[data-upload]"); if (up) up.textContent = `⤒ Upload LRA / Fungsional untuk ${BLN[m - 1]}`;
      el.querySelector(".wadah-real").innerHTML = `<div class="ctk-judul">${st.tampil === "sub" ? "REALISASI ANGGARAN PER SUB-KEGIATAN (SPJ FUNGSIONAL)" : "LAPORAN REALISASI ANGGARAN (LRA)"}<br>Bulan ${BLN[m - 1]} ${T}</div>${cekSilang(m)}${st.tampil === "sub" ? tabelSub(m) : tabelLra(m)}`;
      el.querySelectorAll("[data-bln]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); st.bulan = Number(a.dataset.bln); gambar(); }));
      el.querySelectorAll(".tabel-real tr[data-kode]").forEach((tr) => (tr.onclick = () => { st.buka[tr.dataset.kode] = !st.buka[tr.dataset.kode]; gambar(); }));
    }

    async function unggah(files) {
      if (!App.bacaRealisasi) return App.toast("Modul Pusat Upload belum termuat.", 5000);
      const m = Number(st.bulan), hasil = [];
      for (const f of files) {
        try {
          const H = await App.bacaRealisasi(f);
          if (H.tahun != T && !confirm(`${f.name}: tahun file ${H.tahun}, tahun aktif ${T}. Tetap simpan ke ${T}?`)) { hasil.push("⏭ " + f.name + " dilewati"); continue; }
          H.tahun = T;
          if (Number(H.bulan) !== m && !confirm(`${f.name}: isi file ${NAMA[H.jenis]} bulan ${BLN[H.bulan - 1]}, sedangkan bulan yang dipilih ${BLN[m - 1]}.\n\nSimpan sebagai ${BLN[m - 1]}?\n(Batal = lewati file ini)`)) { hasil.push("⏭ " + f.name + " dilewati"); continue; }
          const lama = cari(H.jenis, m);
          const d = await App.simpanRealisasi(H, f.name, m);
          hasil.push(`✅ ${f.name}: ${NAMA[d.jenis]} ${BLN[m - 1]}${lama ? " (mengganti file sebelumnya)" : ""}`);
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
      const f = cari("fungsional", m), l = cari("lra", m), s = cari("lrasd", m);
      if (f && f.subs) {
        const baris = [["Kode", "Sub-kegiatan / Rekening", "Anggaran", "Realisasi " + BLN[m - 1], "Realisasi s.d. " + BLN[m - 1], "Sisa", "%"]];
        Object.entries(f.subs).sort((a, b) => a[0].localeCompare(b[0], "id", { numeric: true })).forEach(([kode, x]) => {
          const k = kegDariKode(kode); if (k ? !App.kegBoleh(k) : !App.bidangBoleh(App.namaBidang(App.bidangDariKode(kode)))) return;
          baris.push([kode, x.n || namaSub(kode), x.pagu, x.bulan, x.sd, (x.pagu || 0) - (x.sd || 0), x.pagu ? x.sd / x.pagu : ""]);
          Object.entries(x.rek || {}).forEach(([kr, y]) => baris.push(["   " + kr, y.n || namaRek(kr), y.pagu, y.bulan, y.sd, (y.pagu || 0) - (y.sd || 0), y.pagu ? y.sd / y.pagu : ""]));
        });
        lembar.push({ nama: "Fungsional " + BLN[m - 1], baris, lebar: [24, 60, 16, 16, 16, 16, 8] });
      }
      [["LRA " + BLN[m - 1], l], ["LRA sd " + BLN[m - 1], s]].forEach(([nm, d]) => {
        if (d && d.akun) lembar.push({ nama: nm, baris: [["Kode akun", "Nama akun", "Alokasi", "Realisasi"]].concat(d.akun.map((a) => [a.k, a.n || namaRek(a.k), a.pagu, a.real])), lebar: [24, 60, 16, 16] });
      });
      if (!lembar.length) return App.toast("Belum ada data bulan ini.", 4000);
      await App.keExcel(`Realisasi ${BLN[m - 1]} ${T}.xlsx`, lembar);
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 6mm 10mm; } .tabel-ringkas th, .tabel-ringkas td { padding: 4px 6px; } .tabel-ringkas th.bulan-aktif { background: var(--utama-lembut); } .tabel-ringkas th a { text-decoration: none; }</style>
      <h1>Realisasi LRA &amp; SPJ Fungsional</h1>
      <p class="ket">Hasil upload LRA dan SPJ Fungsional (SIPD) per bulan: realisasi semua belanja per sub-kegiatan dan per akun. ${ADMIN ? "Pilih bulan, lalu unggah file bulan itu. Unggah ulang bulan yang sama = mengganti. Untuk menghapus, centang kotak di samping ✅ lalu klik Hapus." : "Data diunggah oleh Admin."}</p>
      ${App.pitaBidang()}
      <div class="kartu tak-cetak">
        <div class="wadah-ringkas"></div>
        <div class="baris-alat" style="margin-top:8px">
          <label>Bulan <select class="c-bulan">${App.pilihanBulan().map((b) => `<option value="${b.nilai}">${b.label}</option>`).join("")}</select></label>
          <button class="tombol" type="button" data-tampil="sub">Per sub-kegiatan (Fungsional)</button>
          <button class="tombol" type="button" data-tampil="lra">Per akun OPD (LRA)</button>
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
