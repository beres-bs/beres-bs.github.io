/* Modul: Kartu Inventaris Ruangan (KIR)
   Mengumpulkan barang KIB B (Peralatan & Mesin) dan KIB E (Aset Tetap Lainnya)
   per ruangan — termasuk Gudang — lengkap dengan kondisi B/KB/RB dan keterangan.
   Lokasi, kondisi, dan keterangan bisa diubah langsung dari sini. */
App.daftarModul({
  id: "kir",
  judul: "Kartu Inventaris Ruangan",
  ikon: "🗂️",
  async tampil(el) {
    const K = App.K;
    const kop = K.kop || {};
    const P = K.pilihan || {};
    const SUMBER = [
      { koleksi: "kib_b", modul: "kib-b", jenis: "KIB B" },
      { koleksi: "kib_e", modul: "kib-e", jenis: "KIB E" },
    ];
    const KODE_KONDISI = { "Baik": "B", "Kurang Baik": "KB", "Rusak Berat": "RB" };
    const BELUM = "_belum";

    let ruangan = [], barang = [], pejabat = [];
    async function muat() {
      ruangan = (await App.db.semua("ruangan")).sort(App.urutRuangan || (() => 0));
      barang = [];
      for (const s of SUMBER) {
        let rows = [];
        try { rows = await App.db.semua(s.koleksi); } catch (e) { console.warn(e); }
        rows.forEach((r) => barang.push(Object.assign({}, r, { _s: s })));
      }
      try { pejabat = await App.db.semua("penandatangan"); } catch (e) { pejabat = []; }
    }
    await muat();

    const petaRuang = () => Object.fromEntries(ruangan.map((r) => [r.id, r]));
    const ruangDari = (b) => (b.ruangan && petaRuang()[b.ruangan] ? b.ruangan : BELUM);
    const jumlahDari = (b) => (b._s.koleksi === "kib_e" ? Number(b.jumlah) || 1 : 1);
    const labelRuang = (r) => (r.kode ? r.kode + " · " : "") + r.nama;

    let pilih = "";
    try { pilih = sessionStorage.getItem("kir_ruangan") || ""; } catch (e) {}
    if (pilih && pilih !== BELUM && !ruangan.some((r) => r.id === pilih)) pilih = "";
    // tanggal hari ini menurut jam laptop/HP (bukan UTC, supaya pagi hari tidak mundur sehari)
    const kini = new Date();
    let tanggal = kini.getFullYear() + "-" + String(kini.getMonth() + 1).padStart(2, "0") + "-" + String(kini.getDate()).padStart(2, "0");

    function barisKIR(b) {
      const e = b._s.koleksi === "kib_e";
      return {
        nama: b.nama || "",
        merk: e ? (b.judul || "") : (b.merk || ""),
        seri: e ? (b.spesifikasi || "") : (b.noPabrik || ""),
        ukuran: b.ukuran || "",
        bahan: b.bahan || "",
        tahun: b.tahun || "",
        kode: b.kode || "",
        register: b.register || "",
        jumlah: jumlahDari(b),
        harga: Number(b.harga) || 0,
        k: KODE_KONDISI[b.kondisi] || "",
        ket: [b.ket, b.pemakai ? "Pemakai: " + b.pemakai : ""].filter(Boolean).join("; "),
      };
    }

    // ---------- Ringkasan semua ruangan ----------
    function gambarRingkasan() {
      const kelompok = {};
      barang.forEach((b) => { const id = ruangDari(b); (kelompok[id] = kelompok[id] || []).push(b); });
      const hitung = (arr) => {
        const h = { n: 0, B: 0, KB: 0, RB: 0, nilai: 0 };
        (arr || []).forEach((b) => { const j = jumlahDari(b); h.n += j; const k = KODE_KONDISI[b.kondisi]; if (k) h[k] += j; h.nilai += Number(b.harga) || 0; });
        return h;
      };
      const baris = ruangan.map((r) => Object.assign({ id: r.id, label: labelRuang(r), jenis: r.jenis || "", pj: r.pj || "" }, hitung(kelompok[r.id])));
      if (kelompok[BELUM]) baris.push(Object.assign({ id: BELUM, label: "⚠ Belum ditempatkan", jenis: "—", pj: "" }, hitung(kelompok[BELUM])));
      const tot = hitung(barang);

      let html = `<div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Ruangan</th><th>Jenis</th><th>Penanggung jawab</th>
        <th class="angka">Jumlah barang</th><th class="angka">B</th><th class="angka">KB</th><th class="angka">RB</th><th class="angka">Nilai (Rp)</th><th class="aksi"></th></tr></thead><tbody>`;
      if (!baris.length) html += `<tr><td colspan="10" class="kosong">Belum ada ruangan. Isi dulu di menu <a href="#/ruangan">Daftar Ruangan</a> (termasuk Gudang).</td></tr>`;
      baris.forEach((r, i) => {
        html += `<tr class="${r.id === BELUM ? "minus" : ""}"><td>${i + 1}</td><td><b>${App.esc(r.label)}</b></td><td>${App.esc(r.jenis)}</td><td>${App.esc(r.pj)}</td>
          <td class="angka">${App.rp(r.n)}</td><td class="angka">${App.rp(r.B)}</td><td class="angka">${App.rp(r.KB)}</td><td class="angka">${App.rp(r.RB)}</td>
          <td class="angka">${App.rp(r.nilai)}</td><td class="aksi"><button class="tombol kecil-btn" data-buka="${App.esc(r.id)}">Lihat KIR</button></td></tr>`;
      });
      if (baris.length) html += `<tr class="total"><td></td><td colspan="3">JUMLAH</td><td class="angka">${App.rp(tot.n)}</td><td class="angka">${App.rp(tot.B)}</td><td class="angka">${App.rp(tot.KB)}</td><td class="angka">${App.rp(tot.RB)}</td><td class="angka">${App.rp(tot.nilai)}</td><td class="aksi"></td></tr>`;
      html += "</tbody></table></div>";
      if (kelompok[BELUM]) html = `<div class="pita">Ada ${App.rp(hitung(kelompok[BELUM]).n)} barang di KIB B/E yang <b>belum ditempatkan</b> di ruangan mana pun. Buka baris merah, lalu klik <b>Ubah</b> untuk memilih ruangannya.</div>` + html;
      el.querySelector(".wadah").innerHTML = `<div class="kartu"><h2>Ringkasan per ruangan</h2>${html}</div>`;
    }

    // ---------- KIR satu ruangan ----------
    function cariPejabat(peranList) {
      const p = pejabat.find((x) => x.aktif !== "Tidak aktif" && peranList.includes(x.peran));
      return p || { jabatan: "", nama: "", nip: "" };
    }
    const tglPanjang = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

    function gambarKIR() {
      const r = pilih === BELUM ? { nama: "Belum ditempatkan", kode: "-", pj: "", pjNip: "" } : petaRuang()[pilih];
      const isi = barang.filter((b) => ruangDari(b) === pilih)
        .sort((a, b) => String(a.kode || "").localeCompare(String(b.kode || ""), "id", { numeric: true }) || String(a.register || "").localeCompare(String(b.register || ""), "id", { numeric: true }));
      const bisaUbah = SUMBER.some((s) => App.bolehTulis(s.modul));
      const kepala = cariPejabat(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"]);
      const pengurus = cariPejabat(["Pengurus Barang"]);

      let tb = "";
      if (!isi.length) tb = `<tr><td colspan="16" class="kosong">Belum ada barang di ruangan ini. Barang ditempatkan lewat KIB B / KIB E (isian Ruangan), atau dari ringkasan “Belum ditempatkan”.</td></tr>`;
      let totJ = 0, totH = 0;
      isi.forEach((b, i) => {
        const x = barisKIR(b);
        totJ += x.jumlah; totH += x.harga;
        const boleh = App.bolehTulis(b._s.modul);
        tb += `<tr><td>${i + 1}</td><td>${App.esc(x.nama)}</td><td>${App.esc(x.merk)}</td><td>${App.esc(x.seri)}</td><td>${App.esc(x.ukuran)}</td><td>${App.esc(x.bahan)}</td>
          <td>${App.esc(x.tahun)}</td><td>${App.esc(x.kode)}</td><td>${App.esc(x.register)}</td><td class="angka">${App.rp(x.jumlah)}</td><td class="angka">${App.rp(x.harga)}</td>
          <td class="tengah">${x.k === "B" ? "✓" : ""}</td><td class="tengah">${x.k === "KB" ? "✓" : ""}</td><td class="tengah">${x.k === "RB" ? "✓" : ""}</td>
          <td>${App.esc(x.ket)}</td>${bisaUbah ? `<td class="aksi">${boleh ? `<button class="tombol kecil-btn" data-ubah="${App.esc(b._s.koleksi + "|" + b.id)}">Ubah</button>` : ""}</td>` : ""}</tr>`;
      });
      if (isi.length) tb += `<tr class="total"><td></td><td colspan="8">JUMLAH</td><td class="angka">${App.rp(totJ)}</td><td class="angka">${App.rp(totH)}</td><td colspan="4"></td>${bisaUbah ? '<td class="aksi"></td>' : ""}</tr>`;

      const ttd = (atas, jabatan, nama, nip) => `<div class="ttd-kol"><div>${atas}</div><div>${App.esc(jabatan)}</div><div class="ttd-ruang"></div>
        <div class="ttd-nama">${App.esc(nama || "(..................................)")}</div><div>${nip ? "NIP. " + App.esc(nip) : "NIP. .................................."}</div></div>`;

      el.querySelector(".wadah").innerHTML = `
        <div class="kartu dokumen-kir">
          <div class="kir-judul">KARTU INVENTARIS RUANGAN (KIR)</div>
          <table class="kir-kop"><tbody>
            <tr><td>PROVINSI</td><td>: ${App.esc(kop.provinsi || "")}</td><td></td><td></td></tr>
            <tr><td>KABUPATEN</td><td>: ${App.esc(kop.kabupaten || "")}</td><td></td><td></td></tr>
            <tr><td>OPD</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td><td></td><td></td></tr>
            <tr><td>RUANGAN</td><td>: <b>${App.esc(r.nama)}</b></td><td class="kanan">NO. KODE RUANGAN</td><td>: ${App.esc(r.kode || "-")}</td></tr>
          </tbody></table>
          <div class="tabel-bungkus"><table class="kir-tabel"><thead>
            <tr><th rowspan="2">No Urut</th><th rowspan="2">Nama Barang / Jenis Barang</th><th rowspan="2">Merk / Model</th><th rowspan="2">No. Seri Pabrik</th>
              <th rowspan="2">Ukuran</th><th rowspan="2">Bahan</th><th rowspan="2">Tahun Pembuatan / Pembelian</th><th rowspan="2">No. Kode Barang</th><th rowspan="2">Register</th>
              <th rowspan="2" class="angka">Jumlah Barang</th><th rowspan="2" class="angka">Harga Beli / Perolehan (Rp)</th><th colspan="3" class="tengah">Keadaan Barang</th>
              <th rowspan="2">Keterangan</th>${bisaUbah ? '<th rowspan="2" class="aksi"></th>' : ""}</tr>
            <tr><th class="tengah">Baik (B)</th><th class="tengah">Kurang Baik (KB)</th><th class="tengah">Rusak Berat (RB)</th></tr>
          </thead><tbody>${tb}</tbody></table></div>
          <p class="kir-catatan">Tidak dibenarkan memindahkan barang yang ada pada daftar ini tanpa sepengetahuan Pengurus Barang dan Penanggung Jawab Ruangan.</p>
          <div class="ttd">
            ${ttd("Mengetahui,", kepala.jabatan || "Kepala OPD", kepala.nama, kepala.nip)}
            ${ttd("&nbsp;", pengurus.jabatan || "Pengurus Barang", pengurus.nama, pengurus.nip)}
            ${ttd(App.esc(kop.kota || "") + ", " + App.esc(tglPanjang(tanggal)), "Penanggung Jawab Ruangan", r.pj, r.pjNip)}
          </div>
        </div>`;
      if (!kepala.nama || !pengurus.nama)
        el.querySelector(".wadah").insertAdjacentHTML("afterbegin", '<div class="pita">Nama penandatangan diambil dari menu <a href="#/spj-penandatangan">Penandatangan</a> (peran <b>Pengguna Anggaran</b> dan <b>Pengurus Barang</b>). Penanggung jawab ruangan diambil dari <a href="#/ruangan">Daftar Ruangan</a>.</div>');
    }

    // ---------- Ubah ruangan / kondisi / keterangan ----------
    async function ubah(kunci) {
      const [kol, id] = kunci.split("|");
      const b = barang.find((x) => x._s.koleksi === kol && x.id === id);
      if (!b) return;
      const opsiRuang = ruangan.map(labelRuang);
      const sekarang = petaRuang()[b.ruangan];
      const h = await App.formDialog("Ubah: " + (b.nama || "barang"), [
        { id: "info", label: "Barang", tipe: "info", nilai: App.esc([b.nama, b.merk, b.kode, b.register && "Reg. " + b.register].filter(Boolean).join(" · ")) },
        { id: "ruangan", label: "Ruangan / lokasi (pilih Gudang bila disimpan)", tipe: "pilih", pilihan: opsiRuang.length ? opsiRuang : ["(belum ada ruangan)"], nilai: sekarang ? labelRuang(sekarang) : opsiRuang[0] },
        { id: "kondisi", label: "Kondisi", tipe: "pilih", pilihan: P.kondisi || ["Baik", "Kurang Baik", "Rusak Berat"], nilai: b.kondisi || "Baik" },
        { id: "ket", label: "Keterangan", nilai: b.ket || "", petunjuk: "Contoh: dipinjam Bidang PSI, menunggu perbaikan, mutasi dari R.02" },
      ]);
      if (!h) return;
      const tujuan = ruangan.find((r) => labelRuang(r) === h.ruangan);
      const data = Object.assign({}, b, { ruangan: tujuan ? tujuan.id : b.ruangan || "", kondisi: h.kondisi, ket: h.ket });
      delete data._s;
      try {
        await App.db.simpan(kol, data);
        App.toast("Tersimpan.");
        await muat();
        gambar();
      } catch (e) {
        App.toast(/permission|insufficient/i.test(e.message || "") ? "Akun Anda tidak punya izin mengubah barang ini." : "Gagal menyimpan: " + e.message, 6000);
      }
    }

    // ---------- Ekspor Excel ----------
    async function ekspor() {
      const r = pilih === BELUM ? { nama: "Belum ditempatkan", kode: "-" } : petaRuang()[pilih];
      const isi = barang.filter((b) => ruangDari(b) === pilih).map(barisKIR);
      const baris = [["KARTU INVENTARIS RUANGAN (KIR)"], ["PROVINSI", kop.provinsi || ""], ["KABUPATEN", kop.kabupaten || ""], ["OPD", kop.opd || K.instansi || ""],
        ["RUANGAN", r.nama, "", "", "", "", "", "NO. KODE RUANGAN", r.kode || ""], [],
        ["No", "Nama Barang", "Merk/Model", "No. Seri Pabrik", "Ukuran", "Bahan", "Tahun", "Kode Barang", "Register", "Jumlah", "Harga (Rp)", "B", "KB", "RB", "Keterangan"]];
      isi.forEach((x, i) => baris.push([i + 1, x.nama, x.merk, x.seri, x.ukuran, x.bahan, x.tahun, x.kode, x.register, x.jumlah, x.harga, x.k === "B" ? 1 : "", x.k === "KB" ? 1 : "", x.k === "RB" ? 1 : "", x.ket]));
      await App.keExcel("KIR " + r.nama + ".xlsx", [{ nama: "KIR", baris: baris, lebar: [5, 30, 18, 16, 10, 10, 8, 18, 8, 8, 14, 5, 5, 5, 30] }]);
    }

    // ---------- Kerangka halaman ----------
    function gambar() {
      const sel = el.querySelector(".pilih-ruang");
      sel.innerHTML = `<option value="">— Ringkasan semua ruangan —</option>` +
        ruangan.map((r) => `<option value="${App.esc(r.id)}"${r.id === pilih ? " selected" : ""}>${App.esc(labelRuang(r))}${r.jenis === "Gudang" ? " (Gudang)" : ""}</option>`).join("") +
        `<option value="${BELUM}"${pilih === BELUM ? " selected" : ""}>⚠ Belum ditempatkan</option>`;
      el.querySelectorAll(".hanya-kir").forEach((x) => (x.hidden = !pilih));
      // kop umum aplikasi tidak dipakai; KIR punya kop sendiri
      document.getElementById("kop-cetak").innerHTML = "";
      if (pilih) gambarKIR(); else gambarRingkasan();
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 10mm; }</style>
      <h1>Kartu Inventaris Ruangan (KIR)</h1>
      <p class="ket">Barang KIB B dan KIB E per ruangan, termasuk <b>Gudang</b>. Pilih ruangan untuk melihat dan mencetak KIR-nya (ukuran F4 mendatar).</p>
      <div class="baris-alat">
        <select class="pilih-ruang"></select>
        <label class="hanya-kir kecil">Tanggal TTD <input type="date" class="tgl-ttd" value="${tanggal}"></label>
        <button class="tombol hanya-kir" data-cetak>🖨 Cetak KIR</button>
        <button class="tombol hanya-kir" data-excel>⤓ Ekspor Excel</button>
        <a class="tombol" href="#/ruangan" style="text-decoration:none">🚪 Daftar Ruangan</a>
      </div>
      <div class="wadah"></div>`;
    el.querySelector(".pilih-ruang").onchange = (e) => {
      pilih = e.target.value;
      try { sessionStorage.setItem("kir_ruangan", pilih); } catch (x) {}
      gambar();
    };
    el.querySelector(".tgl-ttd").onchange = (e) => { tanggal = e.target.value || tanggal; gambar(); };
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-excel]").onclick = () => ekspor().catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
    el.querySelector(".wadah").onclick = (e) => {
      const buka = e.target.getAttribute("data-buka");
      const ub = e.target.getAttribute("data-ubah");
      if (buka) { pilih = buka; try { sessionStorage.setItem("kir_ruangan", pilih); } catch (x) {} gambar(); window.scrollTo(0, 0); }
      if (ub) ubah(ub);
    };
    gambar();
  },
});
