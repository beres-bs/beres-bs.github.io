/* Modul: Kartu Inventaris Ruangan (KIR)
   Mengumpulkan barang KIB B (Peralatan & Mesin) dan KIB E (Aset Tetap Lainnya)
   per ruangan — termasuk Gudang — lengkap dengan kondisi (satu kolom teks, seperti KIB) dan keterangan.
   Kendaraan dinas (Alat Angkutan / bernomor polisi) TIDAK masuk KIR: lihat Pemegang Barang → Kendaraan Dinas.
   Laptop & PC ikut KIR (bawaan); centang "Sertakan laptop & PC" bisa dimatikan untuk cetak KIR tanpa laptop/PC.
   Lokasi, kondisi, dan keterangan bisa diubah langsung dari sini; beberapa barang sekaligus
   bisa dicentang lalu dipindahkan ke ruangan lain. */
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
    // kolom dokumen KIR: [judul, lebar % dari lebar kertas F4 mendatar] — dipakai layar, cetak, PDF & Excel
    // Kondisi satu kolom berisi teks (Baik / Kurang Baik / Rusak Berat), sama seperti KIB.
    const KOLOM = [["No Urut", 3], ["Nama Barang / Jenis Barang", 17], ["Merk / Model", 11], ["No. Seri Pabrik", 10], ["Ukuran", 5], ["Bahan", 6],
      ["Tahun Pembuatan / Pembelian", 5], ["No. Kode Barang", 10], ["Register", 5], ["Jumlah Barang", 4], ["Harga Beli / Perolehan (Rp)", 8], ["Kondisi", 6], ["Keterangan", 10]];
    const BELUM = "_belum";

    let ruangan = [], barang = [], pejabat = [], nKendaraan = 0;
    async function muat() {
      ruangan = (await App.db.semua("ruangan")).sort(App.urutRuangan || (() => 0));
      barang = [];
      nKendaraan = 0;
      for (const s of SUMBER) {
        let rows = [];
        try { rows = await App.db.semua(s.koleksi); } catch (e) { console.warn(e); }
        rows.forEach((r) => {
          if (s.koleksi === "kib_b" && App.adalahKendaraan(r)) { nKendaraan++; return; }   // kendaraan dinas bukan isi ruangan
          barang.push(Object.assign({}, r, { _s: s }));
        });
      }
      try { pejabat = await App.db.semua("penandatangan"); } catch (e) { pejabat = []; }
      petaFoto = App.foto ? await App.foto.peta() : {};
    }
    let petaFoto = {};   // id barang → jumlah foto (inti/foto.js)
    await muat();

    const petaRuang = () => Object.fromEntries(ruangan.map((r) => [r.id, r]));
    const ruangDari = (b) => (b.ruangan && petaRuang()[b.ruangan] ? b.ruangan : BELUM);
    const jumlahDari = (b) => (b._s.koleksi === "kib_e" ? Number(b.jumlah) || 1 : 1);
    const labelRuang = (r) => (r.kode ? r.kode + " · " : "") + r.nama;

    // pilihan "Sertakan laptop & PC" (bawaan: ya — menurut Permendagri 47/2021 KIR memuat semua barang di ruangan).
    // Bila tidak dicentang, laptop/notebook & PC (KIB B) disembunyikan dari KIR, ringkasan, cetak, PDF, dan Excel.
    let sertakanLaptop = true;
    try { sertakanLaptop = localStorage.getItem("beres_kir_laptop") !== "0"; } catch (e) {}
    const adalahLaptopPC = (b) => b._s.koleksi === "kib_b" && !!App.adalahKomputerPegang && App.adalahKomputerPegang(b);
    const tampak = () => (sertakanLaptop ? barang : barang.filter((b) => !adalahLaptopPC(b)));
    const pitaLaptop = (arr) => {
      if (sertakanLaptop) return "";
      const n = arr.filter(adalahLaptopPC).length;
      return n ? `<div class="pita tak-cetak">💻 ${App.rp(n)} laptop / PC <b>tidak disertakan</b> di sini. Centang <b>Sertakan laptop &amp; PC</b> di atas untuk menampilkannya lagi.</div>` : "";
    };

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
        kondisi: b.kondisi || "",
        ket: [b.ket, b.pemakai ? "Pemakai: " + b.pemakai : ""].filter(Boolean).join("; "),
      };
    }

    // ---------- Ringkasan semua ruangan ----------
    function gambarRingkasan() {
      const kelompok = {};
      const daftar = tampak();
      daftar.forEach((b) => { const id = ruangDari(b); (kelompok[id] = kelompok[id] || []).push(b); });
      const hitung = (arr) => {
        const h = { n: 0, B: 0, KB: 0, RB: 0, nilai: 0 };
        (arr || []).forEach((b) => { const j = jumlahDari(b); h.n += j; const k = KODE_KONDISI[b.kondisi]; if (k) h[k] += j; h.nilai += Number(b.harga) || 0; });
        return h;
      };
      const baris = ruangan.map((r) => Object.assign({ id: r.id, label: labelRuang(r), jenis: r.jenis || "", pj: r.pj || "" }, hitung(kelompok[r.id])));
      if (kelompok[BELUM]) baris.push(Object.assign({ id: BELUM, label: "⚠ Belum ditempatkan", jenis: "—", pj: "" }, hitung(kelompok[BELUM])));
      const tot = hitung(daftar);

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
      if (kelompok[BELUM]) html = `<div class="pita">Ada ${App.rp(hitung(kelompok[BELUM]).n)} barang di KIB B/E yang <b>belum ditempatkan</b> di ruangan mana pun. Buka baris merah, centang barangnya, lalu pilih ruangan tujuan dan klik <b>Pindahkan</b>.</div>` + html;
      if (nKendaraan) html = `<div class="pita">🚗 ${App.rp(nKendaraan)} kendaraan dinas di KIB B tidak dimasukkan ke KIR (kendaraan bukan barang ruangan). Lihat ${App.bolehLihat("pemegang") ? '<a href="#/pemegang">Pemegang Barang → Kendaraan Dinas</a>' : "menu Pemegang Barang → Kendaraan Dinas"}.</div>` + html;
      html = pitaLaptop(barang) + html;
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
      const diRuang = barang.filter((b) => ruangDari(b) === pilih);
      const isi = tampak().filter((b) => ruangDari(b) === pilih)
        .sort((a, b) => String(a.kode || "").localeCompare(String(b.kode || ""), "id", { numeric: true }) || String(a.register || "").localeCompare(String(b.register || ""), "id", { numeric: true }));
      const bisaUbah = SUMBER.some((s) => App.bolehTulis(s.modul));
      const adaAksi = bisaUbah || !!App.foto;   // kolom tombol (📷 foto / Ubah) — tidak ikut cetak & unduh
      const tombolFoto = (b, kunci) => { if (!App.foto) return ""; const n = petaFoto[b.id] || 0; return `<button type="button" class="tombol kecil-btn tombol-foto${n ? " ada" : ""}" data-foto="${kunci}" title="${n ? n + " foto — klik untuk melihat" : "Belum ada foto"}">📷${n ? " " + n : ""}</button> `; };
      const kepala = cariPejabat(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"]);
      const pengurus = cariPejabat(["Pengurus Barang"]);

      let tb = "";
      if (!isi.length) tb = `<tr><td colspan="15" class="kosong">Belum ada barang di ruangan ini. Barang ditempatkan dari ringkasan “⚠ Belum ditempatkan”: centang barangnya, pilih ruangan tujuan, lalu klik Pindahkan.</td></tr>`;
      let totJ = 0, totH = 0;
      isi.forEach((b, i) => {
        const x = barisKIR(b);
        totJ += x.jumlah; totH += x.harga;
        const boleh = App.bolehTulis(b._s.modul);
        const kunci = App.esc(b._s.koleksi + "|" + b.id);
        tb += `<tr>${bisaUbah ? `<td class="aksi tengah">${boleh ? `<input type="checkbox" class="pilih-barang" value="${kunci}" aria-label="Pilih ${App.esc(x.nama)}">` : ""}</td>` : ""}<td>${i + 1}</td><td>${App.esc(x.nama)}</td><td>${App.esc(x.merk)}</td><td>${App.esc(x.seri)}</td><td>${App.esc(x.ukuran)}</td><td>${App.esc(x.bahan)}</td>
          <td class="tengah">${App.esc(x.tahun)}</td><td class="nowrap">${App.esc(x.kode)}</td><td class="tengah">${App.esc(x.register)}</td><td class="angka">${App.rp(x.jumlah)}</td><td class="angka">${App.rp(x.harga)}</td>
          <td class="tengah">${App.esc(x.kondisi)}</td><td>${App.esc(x.ket)}</td>${adaAksi ? `<td class="aksi">${tombolFoto(b, kunci)}${boleh ? `<button class="tombol kecil-btn" data-ubah="${kunci}">Ubah</button>` : ""}</td>` : ""}</tr>`;
      });
      if (isi.length) tb += `<tr class="total">${bisaUbah ? '<td class="aksi"></td>' : ""}<td></td><td colspan="8">JUMLAH</td><td class="angka">${App.rp(totJ)}</td><td class="angka">${App.rp(totH)}</td><td colspan="2"></td>${adaAksi ? '<td class="aksi"></td>' : ""}</tr>`;
      // pindah sekaligus: centang barang → pilih ruangan tujuan → Pindahkan (tidak ikut cetak / unduh)
      const opsiTujuan = ruangan.filter((x) => x.id !== pilih).map((x) => `<option value="${App.esc(x.id)}">${App.esc(labelRuang(x))}${x.jenis === "Gudang" ? " (Gudang)" : ""}</option>`).join("");
      const barPindah = bisaUbah && isi.length ? `<div class="kartu tak-cetak pindah-bar">
          <div class="baris-alat" style="margin:0">
            <b>🚚 Pindahkan barang yang dicentang</b> <span class="kecil">(<span class="n-pilih">0</span> dipilih)</span> ke
            <select class="tujuan-pindah">${opsiTujuan ? '<option value="">— pilih ruangan tujuan —</option>' + opsiTujuan : '<option value="">(belum ada ruangan lain)</option>'}</select>
            <button class="tombol utama" type="button" data-pindah disabled>Pindahkan</button>
          </div>
          <p class="kecil" style="margin:6px 0 0">Centang di kolom paling kiri (atau kotak di judul kolom untuk memilih semua). Riwayat pindah ruangan tersimpan di data barang dan di Catatan Aktivitas.</p>
        </div>` : "";

      const ttd = (atas, jabatan, nama, nip) => `<div class="ttd-kol"><div>${atas}</div><div>${App.esc(jabatan)}</div><div class="ttd-ruang"></div>
        <div class="ttd-nama">${App.esc(nama || "(..................................)")}</div><div>${nip ? "NIP. " + App.esc(nip) : "NIP. .................................."}</div></div>`;

      el.querySelector(".wadah").innerHTML = pitaLaptop(diRuang) + barPindah + `
        <div class="kartu dokumen-kir">
          <div class="kir-judul">KARTU INVENTARIS RUANGAN (KIR)</div>
          <table class="kir-kop"><tbody>
            <tr><td>PROVINSI</td><td>: ${App.esc(kop.provinsi || "")}</td><td></td><td></td></tr>
            <tr><td>KABUPATEN</td><td>: ${App.esc(kop.kabupaten || "")}</td><td></td><td></td></tr>
            <tr><td>OPD</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td><td></td><td></td></tr>
            <tr><td>RUANGAN</td><td>: <b>${App.esc(r.nama)}</b></td><td class="kanan">NO. KODE RUANGAN</td><td>: ${App.esc(r.kode || "-")}</td></tr>
          </tbody></table>
          <div class="tabel-bungkus"><table class="kir-tabel" data-lebar="${KOLOM.map((k) => k[1]).join(",")}"><thead>
            <tr>${bisaUbah ? '<th class="aksi tengah"><input type="checkbox" class="pilih-semua" title="Pilih semua" aria-label="Pilih semua"></th>' : ""}${KOLOM.map((k) => `<th style="width:${k[1]}%">${k[0]}</th>`).join("")}${adaAksi ? '<th class="aksi"></th>' : ""}</tr>
            <tr class="kir-nomor">${bisaUbah ? '<th class="aksi"></th>' : ""}${KOLOM.map((k, i) => `<th>${i + 1}</th>`).join("")}${adaAksi ? '<th class="aksi"></th>' : ""}</tr>
          </thead><tbody>${tb}</tbody></table></div>
          <p class="kir-catatan">Tidak dibenarkan memindahkan barang yang ada pada daftar ini tanpa sepengetahuan Pengurus Barang dan Penanggung Jawab Ruangan.</p>
          <div class="ttd">
            ${ttd("Mengetahui,", kepala.jabatan || "Kepala OPD", kepala.nama, kepala.nip)}
            ${ttd("&nbsp;", pengurus.jabatan || "Pengurus Barang Pengguna", pengurus.nama, pengurus.nip)}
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
      if (data.ruangan !== (b.ruangan || "")) data.riwayatRuang = catatPindah(b, data.ruangan);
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

    // riwayat pindah ruangan (disimpan di data barang): [{ dari, ke, tgl, oleh }] — 20 terakhir
    function catatPindah(b, keId) {
      const nama = (id) => { const r = petaRuang()[id]; return r ? labelRuang(r) : "Belum ditempatkan"; };
      const p = App.pengguna || {};
      return (Array.isArray(b.riwayatRuang) ? b.riwayatRuang : []).concat([{ dari: nama(b.ruangan), ke: nama(keId), tgl: new Date().toISOString(), oleh: p.nama || "" }]).slice(-20);
    }

    // ---------- Pindah sekaligus (centang) ----------
    function hitungPilih() {
      const w = el.querySelector(".wadah");
      const n = w.querySelectorAll(".pilih-barang:checked").length;
      const s = w.querySelector(".n-pilih"); if (s) s.textContent = n;
      const t = w.querySelector("[data-pindah]"); if (t) t.disabled = !n || !w.querySelector(".tujuan-pindah").value;
      const semua = w.querySelector(".pilih-semua"), kotak = w.querySelectorAll(".pilih-barang");
      if (semua) { semua.checked = n > 0 && n === kotak.length; semua.indeterminate = n > 0 && n < kotak.length; }
    }
    async function pindahkan() {
      const w = el.querySelector(".wadah");
      const keId = w.querySelector(".tujuan-pindah").value;
      const tujuan = petaRuang()[keId];
      const kunci = [...w.querySelectorAll(".pilih-barang:checked")].map((x) => x.value);
      if (!tujuan || !kunci.length) return;
      if (!confirm(`Pindahkan ${kunci.length} barang ke ${labelRuang(tujuan)}?`)) return;
      const p = App.pengguna || {};
      const oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : "");
      const kini = new Date().toISOString();
      const perKol = {};
      kunci.forEach((k) => {
        const [kol, id] = k.split("|");
        const b = barang.find((x) => x._s.koleksi === kol && x.id === id);
        if (!b || b.ruangan === keId) return;
        const d = Object.assign({}, b, { ruangan: keId, riwayatRuang: catatPindah(b, keId), _oleh: oleh, _waktu: kini });
        if (!d._dibuatOleh) { d._dibuatOleh = oleh; d._dibuatWaktu = kini; }
        delete d._s;
        (perKol[kol] = perKol[kol] || []).push(d);
      });
      try {
        for (const [kol, list] of Object.entries(perKol)) {
          await App.db.simpanBanyak(kol, list, { aksi: "Pindah ruangan", ket: "ke " + labelRuang(tujuan) });
        }
        const n = Object.values(perKol).reduce((s, l) => s + l.length, 0);
        App.toast(`✅ ${n} barang dipindahkan ke ${labelRuang(tujuan)}.`, 4000);
        await muat();
        gambar();
      } catch (e) {
        App.toast(/permission|insufficient/i.test(e.message || "") ? "Akun Anda tidak punya izin memindahkan barang ini." : "Gagal memindahkan: " + e.message, 6000);
      }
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
        <label class="kecil" title="Bila tidak dicentang, laptop/notebook dan PC tidak ikut tampil, dicetak, maupun diunduh"><input type="checkbox" class="sertakan-laptop"${sertakanLaptop ? " checked" : ""}> 💻 Sertakan laptop &amp; PC</label>
        <button class="tombol hanya-kir" data-cetak>🖨 Cetak KIR</button>
        <button class="tombol hanya-kir" data-pdf>⤓ PDF</button>
        <button class="tombol hanya-kir" data-excel>⤓ Excel</button>
        <a class="tombol" href="#/ruangan" style="text-decoration:none">🚪 Daftar Ruangan</a>
      </div>
      <div class="wadah"></div>`;
    el.querySelector(".pilih-ruang").onchange = (e) => {
      pilih = e.target.value;
      try { sessionStorage.setItem("kir_ruangan", pilih); } catch (x) {}
      gambar();
    };
    el.querySelector(".sertakan-laptop").onchange = (e) => {
      sertakanLaptop = e.target.checked;
      try { localStorage.setItem("beres_kir_laptop", sertakanLaptop ? "1" : "0"); } catch (x) {}
      gambar();
    };
    el.querySelector(".tgl-ttd").onchange =(e) => { tanggal = e.target.value || tanggal; gambar(); };
    el.querySelector("[data-cetak]").onclick = () => window.print();
    // unduh langsung seperti cetakan
    const namaKir = () => "KIR " + ((pilih === BELUM ? { nama: "Belum ditempatkan" } : petaRuang()[pilih]) || {}).nama;
    el.querySelector("[data-pdf]").onclick = () => App.unduh("pdf", el.querySelector(".wadah"), namaKir());
    el.querySelector("[data-excel]").onclick = () => App.unduh("excel", el.querySelector(".wadah"), namaKir());
    el.querySelector(".wadah").onclick = (e) => {
      const buka = e.target.getAttribute("data-buka");
      const ub = e.target.getAttribute("data-ubah");
      if (buka) { pilih = buka; try { sessionStorage.setItem("kir_ruangan", pilih); } catch (x) {} gambar(); window.scrollTo(0, 0); }
      if (ub) ubah(ub);
      if (e.target.hasAttribute("data-pindah")) pindahkan();
      const ft = e.target.closest("[data-foto]");
      if (ft) {
        const [kol, id] = ft.dataset.foto.split("|");
        const b = barang.find((x) => x._s.koleksi === kol && x.id === id);
        if (b) {
          const asli = Object.assign({}, b); delete asli._s;
          App.foto.buka(kol, asli, { boleh: App.bolehTulis(b._s.modul), setelah: async () => { petaFoto = await App.foto.peta(); gambar(); } });
        }
      }
    };
    el.querySelector(".wadah").onchange = (e) => {
      if (e.target.classList.contains("pilih-semua")) el.querySelectorAll(".wadah .pilih-barang").forEach((x) => (x.checked = e.target.checked));
      if (e.target.matches(".pilih-semua, .pilih-barang, .tujuan-pindah")) hitungPilih();
    };
    gambar();
  },
});
