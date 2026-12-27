/* Modul (Anggaran): Isi DPA (Barang & Harga) — hanya melihat & mencetak.
   Halaman awal = daftar sub-kegiatan (pagu & kelengkapan rincian); klik → rekening belanja + rincian barang/jasa
   (uraian, koefisien, satuan, harga, jumlah) menurut DPA murni / DPA Perubahan yang diunggah di Pusat Upload.
   Data: Sub-Kegiatan.rincianDpa (koleksi "kegiatan"). */
App.daftarModul({
  id: "rincian-dpa",
  judul: "Isi DPA (Barang & Harga)",
  ikon: "📑",
  koleksi: ["kegiatan"],
  perTahun: true,
  async tampil(el) {
    await App.muatSkrip("inti/banding-dpa.js");
    const T = App.K.tahun, e = App.esc, ADMIN = App.adalahAdmin(), KUNCI = "rincian_dpa";
    const rp = (v) => (Number(v) ? App.rp(Math.round(v)) : "-");
    const tgl = (s) => { const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Number(m[3]) + " " + App.BULAN[Number(m[2]) - 1] + " " + m[1] : ""; };
    const KEG = (await App.db.semua("kegiatan").catch(() => [])).filter((k) => (k.tahun == null || k.tahun == T) && App.kegBoleh(k))
      .sort((a, b) => String(a.kode || "~" + a.nama).localeCompare(String(b.kode || "~" + b.nama), "id", { numeric: true }));
    const st = { sub: "", versi: "", barang: true };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem(KUNCI) || "{}")); } catch (x) {}
    // versi terbaru dulu: DPA Perubahan (bisa lebih dari satu), lalu DPA murni
    const versiDari = (k) => App.versiDpa(k.rincianDpa).reverse();
    /* DPA Perubahan sudah di-upload → tampilan awal = DPA murni dan DPA Perubahan terakhir BERDAMPINGAN ("gab").
       Perubahan lebih dari sekali: tiap perubahan juga bisa dibandingkan dengan DPA sebelumnya. */
    const bandingDari = (k) => {
      const V = App.versiDpa(k.rincianDpa), z = V[V.length - 1]; if (V.length < 2) return [];
      const awal = V[0].id === "murni" ? [{ id: "gab", a: V[0], d: z.d, b: z, label: V[0].label + " dan " + z.label, banding: true, gab: true }] : [];
      return awal.concat(awal.length && V.length === 2 ? [] : V.slice(1).map((b, i) => ({ id: "b" + b.id, a: V[i], d: b.d, b, label: b.label, banding: true })).reverse());
    };
    const lembarBanding = (k, v) => ({ beda: [], html: `<div class="ctk-judul">${v.gab ? "RINCIAN BELANJA" : "PERBANDINGAN"} ${e(v.a.label.toUpperCase())} DAN ${e(v.b.label.toUpperCase())}<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody>${[["Program", k.program], ["Kegiatan", k.kegiatan], ["Sub Kegiatan", ((k.kode || "") + " " + k.nama).trim()], ["Sumber dana", k.sumberDana], ["Tanggal pengesahan", [v.a, v.b].filter((x) => x.d.tanggal).map((x) => x.label + " " + tgl(x.d.tanggal)).join("; ")], ["Jumlah pagu", App.ringkasBandingDpa(v.a.d, v.d).teks.replace("→", "menjadi")]].filter((x) => x[1]).map(([a, b]) => `<tr><td>${a}</td><td>: ${e(b)}</td></tr>`).join("")}</tbody></table>
        ${App.tabelBandingDpa(v.a.d, v.d, { barang: st.barang, hanyaBeda: st.beda, cetak: true, judulA: v.a.label, judulB: v.b.label })}` });
    const jmlItem = (x) => Math.round((Number(x.v) || 0) * (Number(x.h) || 0));
    // cocok = jumlah barang yang terbaca sama dengan pagu rekeningnya
    const cek = (r) => { const it = r.item || [], jml = it.reduce((s, x) => s + jmlItem(x), 0); return { jml, kosong: !it.length, cocok: it.length > 0 && Math.abs(jml - (Number(r.jumlah) || 0)) <= 1 }; };
    const total = (d) => (d.rekening || []).reduce((s, r) => s + (Number(r.jumlah) || 0), 0);
    const adaP = (k) => k.paguPerubahan != null && k.paguPerubahan !== "";

    function daftar() {
      const q = (el.querySelector(".cari-dpa") || {}).value || "", kata = q.toLowerCase().split(/\s+/).filter(Boolean);
      const rs = KEG.filter((k) => { const s = ((k.kode || "") + " " + k.nama + " " + App.teksCariSub(k)).toLowerCase(); return kata.every((w) => s.includes(w)); });
      return rs.map((k, i) => { const v = versiDari(k)[0], n = v ? (v.d.rekening || []).filter((r) => { const c = cek(r); return !c.kosong && !c.cocok; }).length : 0;
        return `<tr class="baris-klik" data-buka="${e(k.id)}" title="Klik untuk melihat rincian belanja"><td>${i + 1}</td><td>${e(k.kode || "")}</td><td>${e(k.nama || "")}</td><td class="angka">${rp(k.paguMurni)}</td><td class="angka">${adaP(k) ? rp(k.paguPerubahan) : "-"}</td>
          <td class="kecil">${v ? e(versiDari(k).reverse().map((x) => x.label).join(" + ")) + " · " + (v.d.rekening || []).length + " rekening" + (n ? ` · ⚠ ${n} perlu dicek` : "") : "⏳ rincian belum diunggah"}</td></tr>`; }).join("") || '<tr><td colspan="6" class="kosong">Tidak ada sub-kegiatan yang cocok.</td></tr>';
    }

    function lembar(k, v) {
      const d = v.d, rek = d.rekening || [], beda = rek.filter((r) => { const c = cek(r); return !c.kosong && !c.cocok; });
      const isi = rek.map((r) => { const c = cek(r);
        return `<tr class="ctk-tebal ctk-jumlah"><td>${e(r.kode)}</td><td colspan="4">${e(r.nama || "")}</td><td class="angka">${rp(r.jumlah)}</td></tr>` + (st.barang ? (r.item || []).map((x) => `<tr><td></td><td class="ctk-isi1">${e(x.n || "")}${x.j && x.j !== x.n ? `<br><i>${e(x.j)}</i>` : ""}</td><td class="angka">${x.v != null ? App.rp(x.v) : "-"}</td><td>${e(String(x.s || "").replace(/^\s*\/\s*|\s*\/\s*$/g, ""))}</td><td class="angka">${rp(x.h)}</td><td class="angka">${rp(jmlItem(x))}</td></tr>`).join("") +
          (c.kosong ? '<tr><td></td><td colspan="5" class="ctk-isi1"><i>Rincian barang tidak ada di file DPA yang diunggah.</i></td></tr>' : c.cocok ? "" : `<tr class="rinci-beda"><td></td><td colspan="4" class="ctk-isi1"><i>⚠ Jumlah barang yang terbaca berbeda dengan pagu rekening (selisih Rp ${App.rp(Math.round(c.jml - (Number(r.jumlah) || 0)))}). Pakai pagu; cocokkan rinciannya dengan DPA asli.</i></td><td class="angka"><i>${rp(c.jml)}</i></td></tr>`) : ""); }).join("");
      return { beda, html: `<div class="ctk-judul">RINCIAN BELANJA ${e(v.label.toUpperCase())}<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody>${[["Program", k.program], ["Kegiatan", k.kegiatan], ["Sub Kegiatan", ((k.kode || "") + " " + k.nama).trim()], ["Sumber dana", k.sumberDana], ["Tanggal pengesahan", tgl(d.tanggal)], ["Jumlah pagu", "Rp " + rp(total(d) || d.jumlah)]].filter((x) => x[1]).map(([a, b]) => `<tr><td>${a}</td><td>: ${e(b)}</td></tr>`).join("")}</tbody></table>
        <table class="ctk-tabel"><thead><tr><th style="width:15%">Kode Rekening</th><th>Uraian</th><th style="width:8%">Koefisien</th><th style="width:11%">Satuan</th><th style="width:12%">Harga (Rp)</th><th style="width:14%">Jumlah (Rp)</th></tr></thead>
        <tbody>${isi || '<tr><td colspan="6">Rekening tidak terbaca dari file.</td></tr>'}<tr class="ctk-tebal ctk-jumlah"><td colspan="5" class="tengah">JUMLAH</td><td class="angka">${rp(total(d) || d.jumlah)}</td></tr></tbody></table>` };
    }

    function gambar() {
      try { sessionStorage.setItem(KUNCI, JSON.stringify(st)); } catch (x) {}
      const k = KEG.find((x) => x.id === st.sub), kepala = `<style>@page { size: 330mm 215mm; margin: 8mm 10mm; } .rinci-beda td { color: #b42318 !important; }</style><h1>Isi DPA (Barang &amp; Harga)</h1>`;
      if (!k) {
        el.innerHTML = `${kepala}<p class="ket"><b>Untuk apa?</b> Melihat dan mencetak isi DPA: rekening belanja, barang/jasa, volume, harga, dan jumlahnya, juga perubahan dari DPA murni ke DPA Perubahan. Cocok untuk mengecek barang dan harga sebelum memesan. Klik salah satu sub-kegiatan; bila DPA Perubahan sudah di-upload, DPA murni dan perubahannya tampil berdampingan. Halaman ini hanya untuk melihat; isinya dari PDF DPA yang di-upload di Pusat Upload. Mau melihat sisa pagu dan kontraknya? Buka <a href="#/kegiatan">Daftar Sub-Kegiatan &amp; Sisa Pagu</a>.</p>${App.pitaBidang()}
          <div class="kartu"><div class="baris-alat"><input type="search" class="cari-dpa" style="flex:1;min-width:260px" placeholder="🔍 Cari kode / nama sub-kegiatan atau rekening belanja (mis. perjalanan dinas)…"></div>
          <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Kode</th><th>Sub-kegiatan</th><th class="angka">Pagu DPA Murni (Rp)</th><th class="angka">Pagu DPA Perubahan (Rp)</th><th>Rincian yang ada</th></tr></thead><tbody class="tb-dpa"></tbody></table></div></div>`;
        const tb = el.querySelector(".tb-dpa"); tb.innerHTML = daftar();
        el.querySelector(".cari-dpa").oninput = () => (tb.innerHTML = daftar());
        tb.onclick = (ev) => { const tr = ev.target.closest("[data-buka]"); if (tr) { st.sub = tr.dataset.buka; st.versi = ""; gambar(); window.scrollTo(0, 0); } };
        return;
      }
      const V = versiDari(k), VB = bandingDari(k), v = V.concat(VB).find((x) => x.id === st.versi) || VB[0] || V[0], L = v && (v.banding ? lembarBanding(k, v) : lembar(k, v));
      el.innerHTML = `${kepala}<div class="kartu tak-cetak"><div class="baris-alat"><button class="tombol" type="button" data-kembali>← Daftar sub-kegiatan</button><b style="flex:1;min-width:240px">${e(((k.kode || "") + " " + k.nama).trim())}</b></div>
        ${v ? `<div class="baris-alat" style="margin:0"><label>Tampilkan <select class="v-dpa">${VB.map((x) => `<option value="${x.id}"${x === v ? " selected" : ""}>${e(x.gab ? "📊 " + x.label + " (berdampingan)" : "📊 Perubahannya: " + x.a.label + " → " + x.b.label)}</option>`).join("")}${V.map((x) => `<option value="${x.id}"${x === v ? " selected" : ""}>${e("Hanya " + x.label + (x.d.tanggal ? " · " + tgl(x.d.tanggal) : ""))}</option>`).join("")}</select></label>
          ${v.banding ? `<label class="centang-ringan"><input type="checkbox" class="v-beda"${st.beda ? " checked" : ""}> hanya yang berubah</label>` : ""}
          <label class="centang-ringan"><input type="checkbox" class="v-barang"${st.barang ? " checked" : ""}> tampilkan rincian barang</label>
          <button class="tombol utama" type="button" data-cetak>🖨 Cetak (F4)</button><button class="tombol" type="button" data-pdf>⤓ PDF</button><button class="tombol" type="button" data-excel>⤓ Excel</button></div>` : ""}</div>
        ${v ? (L.beda.length ? `<div class="pita">⚠ Pada <b>${L.beda.length} rekening</b>, jumlah barang yang terbaca dari file tidak sama dengan pagu (ditandai merah). Pagu rekening tetap benar. ${ADMIN ? 'Unggah ulang DPA Rincian Belanja sub-kegiatan ini di <a href="#/impor">Pusat Upload</a>; bila masih merah, cocokkan dengan DPA asli.' : "Cocokkan dengan DPA asli."}</div>` : "") + `<div class="lembar-cetak">${L.html}</div>`
          : `<div class="pita">Rincian belanja DPA sub-kegiatan ini belum diunggah. ${ADMIN ? 'Unggah file <b>DPA Rincian Belanja</b> di <a href="#/impor">Pusat Upload</a>.' : "Minta Admin mengunggahnya."}</div>`}`;
      el.querySelector("[data-kembali]").onclick = () => { st.sub = ""; gambar(); };
      if (!v) return;
      const vb = el.querySelector(".v-beda"); if (vb) vb.onchange = () => { st.beda = vb.checked; gambar(); };
      const nama = (v.banding && !v.gab ? "Perbandingan " : "Rincian ") + v.label + " " + (k.kode || k.nama) + " TA " + T, L1 = () => el.querySelector(".lembar-cetak");
      el.querySelector(".v-dpa").onchange = (ev) => { st.versi = ev.target.value; gambar(); };
      el.querySelector(".v-barang").onchange = (ev) => { st.barang = ev.target.checked; gambar(); };
      el.querySelector("[data-cetak]").onclick = () => window.print();
      el.querySelector("[data-pdf]").onclick = () => App.unduh("pdf", L1(), nama);
      el.querySelector("[data-excel]").onclick = () => App.unduh("excel", L1(), nama);
    }
    gambar();
  },
});