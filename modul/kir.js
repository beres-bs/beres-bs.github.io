/* Modul: Kartu Inventaris Ruangan (KIR)
   Mengumpulkan barang KIB B (Peralatan & Mesin) dan KIB E (Aset Tetap Lainnya)
   per ruangan — termasuk Gudang — lengkap dengan kondisi (satu kolom teks, seperti KIB) dan keterangan.
   Kendaraan dinas (Alat Angkutan / bernomor polisi) bawaannya TIDAK masuk KIR (lihat Pemegang Barang → Kendaraan Dinas);
   centang "Sertakan kendaraan" untuk memasukkannya (mis. menyamakan dengan KIR lama yang memuat kendaraan).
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
    // [judul, lebar %, kunci urut, hanya layar] — klik judul kolom untuk mengurutkan.
    // "Keterangan (dari KIB)" hanya tampil di layar (tidak ikut cetak / PDF / Excel); "Ket" = keterangan khusus KIR (ketKir), ikut dicetak.
    // kolom "Pemegang" (nama pemegang aktif dari Pemegang Barang): selalu tampil di layar; ikut cetak / PDF / Excel hanya bila dicentang
    let cetakPemegang = false;
    try { cetakPemegang = localStorage.getItem("beres_kir_pemegang") === "1"; } catch (e) {}
    const KOL_PEMEGANG = ["Pemegang", 10, "pemegang", !cetakPemegang];
    const KOLOM = [["No Urut", 3], ["Nama Barang / Jenis Barang", 15, "nama"], ["Merk / Model", 10, "merk"], ["No. Seri Pabrik", 8, "seri"], ["No. Polisi", 7, "noPolisi"], ["Ukuran", 4, "ukuran"], ["Bahan", 5, "bahan"],
      ["Tahun Pembuatan / Pembelian", 7, "tahun"], ["No. Kode Barang", 9, "kode"], ["Register", 5, "register"], ["Jumlah Barang", 4, "jumlah"], ["Harga Beli / Perolehan (Rp)", 8, "harga"], ["Kondisi", 6, "kondisi"], KOL_PEMEGANG, ["Keterangan (dari KIB)", 0, "ket", true], ["Ket", 9, "ketKir"]];
    // tampilan "Semua barang" (semua ruangan sekaligus)
    const KOLOM_SEMUA = [["No", 3], ["Ruangan", 11, "ruangan"], ["Nama Barang / Jenis Barang", 16, "nama"], ["Merk / Model", 10, "merk"], ["No. Seri Pabrik", 7, "seri"], ["No. Polisi", 7, "noPolisi"],
      ["Tahun", 4, "tahun"], ["No. Kode Barang", 9, "kode"], ["Register", 5, "register"], ["Jumlah", 4, "jumlah"], ["Harga Perolehan (Rp)", 8, "harga"], ["Kondisi", 6, "kondisi"], KOL_PEMEGANG, ["Keterangan (dari KIB)", 0, "ket", true], ["Ket", 10, "ketKir"]];
    const BELUM = "_belum", SEMUA = "_semua", BANDING = "_banding", RUSAK = "_rusak", USULAN = "_usulan";
    const URUT_KONDISI = ["Baik", "Kurang Baik", "Rusak Berat"];

    let ruangan = [], barang = [], pejabat = [], nKendaraan = 0, kendaraan = [], nBaris = {};
    // pilihan "Sertakan kendaraan" (bawaan: tidak — kendaraan dinas dikelola di Pemegang Barang → Kendaraan Dinas).
    // Bila dicentang, kendaraan KIB B ikut tampil di KIR sesuai ruangan yang dipilih (bisa dipindah / diubah seperti barang lain).
    let sertakanKendaraan = false;
    try { sertakanKendaraan = localStorage.getItem("beres_kir_kendaraan") === "1"; } catch (e) {}
    let pemegangBrg = {};   // id barang → nama pemegang aktif
    let ikut = {};   // id barang → { ruang, nama, bidang }: ruangan menurut bidang pemegang aktif
    const ikutBidang = (b) => (!b.ruanganManual && ikut[b.id]) || null;
    const ruangEfektif = (b) => { const i = ikutBidang(b); return i ? i.ruang : b.ruangan || ""; };
    // field bantu tampilan (_s, _kend) tidak ikut disimpan
    const tanpaBantu = (d) => { delete d._s; delete d._kend; return d; };
    async function muat() {
      // "Dari KIB (belum ditata)" (tempat sementara hasil impor KIB) bukan ruangan sebenarnya: barangnya masuk kelompok
      // "⚠ Belum masuk ruangan" — barang ada di KIB tetapi belum ada di KIR ruangan mana pun.
      ruangan = (await App.db.semua("ruangan")).filter((r) => r.id !== "ruang_dari_kib").sort(App.urutRuangan || (() => 0));
      barang = [];
      nKendaraan = 0; kendaraan = []; nBaris = {};
      for (const s of SUMBER) {
        let rows = [];
        try { rows = await App.db.semua(s.koleksi); } catch (e) { console.warn(e); }
        nBaris[s.koleksi] = rows.length;
        rows.forEach((r) => {
          if (s.koleksi === "kib_b" && App.adalahKendaraan(r)) {   // kendaraan dinas bawaannya bukan isi ruangan
            nKendaraan++; kendaraan.push(r);
            if (sertakanKendaraan) barang.push(Object.assign({}, r, { _s: s, _kend: true }));   // dicentang "Sertakan kendaraan"
            return;
          }
          barang.push(Object.assign({}, r, { _s: s }));
        });
      }
      // laptop / kendaraan yang punya pemegang aktif → tampil di ruangan bidang pemegangnya (kolom Bidang di Daftar Ruangan),
      // kecuali ruangannya sudah diatur manual di KIR (ruanganManual). Hanya tampilan; data KIB tidak diubah.
      ikut = {}; pemegangBrg = {};
      try {
        const [pg, sm] = await Promise.all([App.db.semua("pegawai").catch(() => []), App.db.semua("pemegang").catch(() => [])]);
        const kini = App.isoLokal ? App.isoLokal() : new Date().toISOString().slice(0, 10);
        const pegawaiAktif = pg.filter((p) => p.nama && (!App.berlakuPada || App.berlakuPada(p, kini)));
        const kunci = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");
        sm.filter((r) => r.tipe === "serah" && r.status === "Aktif" && r.barangId).forEach((r) => {
          const p = pegawaiAktif.find((x) => r.pegawaiId && x.id === r.pegawaiId) || pegawaiAktif.find((x) => kunci(x.nama) && kunci(x.nama) === kunci(r.nama));
          pemegangBrg[r.barangId] = (p && p.nama) || r.nama || "";
          const bidang = (p && p.bidang) || r.bidang || "";
          if (!bidang && !(p && p.ruangKerja)) return;
          const nb = App.namaBidang(bidang);
          const rg = App.ruangPemegang(ruangan, bidang, (p && p.jabatan) || r.jabatan, p && p.ruangKerja);
          if (rg) ikut[r.barangId] = { ruang: rg.id, nama: r.nama || "", bidang: nb };
        });
      } catch (e) { console.warn(e); }
      // akun dibatasi bidang (mis. PPTK): hanya ruangan bidangnya (kolom Bidang di Daftar Ruangan) & barang di ruangan itu
      const bdSaya = App.bidangSaya();
      if (bdSaya) {
        ruangan = ruangan.filter((r) => r.bidang && bdSaya.includes(App.namaBidang(r.bidang)));
        const boleh = new Set(ruangan.map((r) => r.id));
        barang = barang.filter((b) => boleh.has(ruangEfektif(b)));
        kendaraan = []; nKendaraan = 0;
        nBaris = {};
        barang.forEach((b) => (nBaris[b._s.koleksi] = (nBaris[b._s.koleksi] || 0) + 1));
      }
      try { pejabat = await App.db.semua("penandatangan"); } catch (e) { pejabat = []; }
      petaFoto = App.foto ? await App.foto.peta() : {};
    }
    let petaFoto = {};   // id barang → jumlah foto (inti/foto.js)
    await muat();

    const petaRuang = () => Object.fromEntries(ruangan.map((r) => [r.id, r]));
    // barang tanpa ruangan masuk ke ruangan pemisah buatan pengguna (bila ada), supaya hanya ada satu tempat "belum masuk ruangan"
    const pemisah = () => (App.ruangPemisah ? App.ruangPemisah(ruangan) : null);
    const adalahBelum = (id) => id === BELUM || (pemisah() || {}).id === id;
    const ruangDari = (b) => { const id = ruangEfektif(b); return id && petaRuang()[id] ? id : (pemisah() || { id: BELUM }).id; };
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
    if (pilih === BELUM && pemisah()) pilih = pemisah().id;
    if (pilih && pilih !== BELUM && pilih !== SEMUA && pilih !== RUSAK && !ruangan.some((r) => r.id === pilih)) pilih = "";   // BANDING juga kembali ke ringkasan (file KIR lama tidak disimpan)
    // urutan tabel (klik judul kolom): bawaan No. Kode Barang + Register naik
    let urut = { k: "kode", arah: 1 };
    try { urut = Object.assign(urut, JSON.parse(sessionStorage.getItem("kir_urut") || "{}")); } catch (e) {}
    // saringan tampilan "Semua barang"
    const saring = { cari: "", kondisi: "", ruang: "", sumber: "" };
    // tanggal hari ini menurut jam laptop/HP (bukan UTC, supaya pagi hari tidak mundur sehari)
    const kini = new Date();
    // TA lalu (mis. cetak ulang KIR 2026 di tahun 2027) → bawaan 31 Desember TA itu, supaya penandatangannya pejabat saat itu
    let tanggal = App.tglAcuan ? App.tglAcuan() : kini.getFullYear() + "-" + String(kini.getMonth() + 1).padStart(2, "0") + "-" + String(kini.getDate()).padStart(2, "0");

    function barisKIR(b) {
      const e = b._s.koleksi === "kib_e";
      return {
        nama: b.nama || "",
        merk: e ? (b.judul || "") : (b.merk || ""),
        seri: e ? (b.spesifikasi || "") : (b.noPabrik || ""),
        noPolisi: e ? "" : (b.noPolisi || ""),
        ukuran: b.ukuran || "",
        bahan: b.bahan || "",
        tahun: b.tahun || "",
        kode: b.kode || "",
        register: b.register || "",
        jumlah: jumlahDari(b),
        harga: Number(b.harga) || 0,
        kondisi: b.kondisi || "",
        ket: [b.ket, b.pemakai ? "Pemakai: " + b.pemakai : "", ikutBidang(b) ? "👤 Ruangan mengikuti bidang pemegang (" + ikutBidang(b).bidang + ")" : ""].filter(Boolean).join("; "),
        ketKir: b.ketKir || "",
        pemegang: pemegangBrg[b.id] || "",
      };
    }

    // ---------- Urutan ----------
    const namaRuangDari = (b) => { const id = ruangDari(b); return id === BELUM ? "" : labelRuang(petaRuang()[id]); };
    const nilaiUrut = (b, k) => {
      const x = barisKIR(b);
      if (k === "ruangan") return namaRuangDari(b);
      if (k === "kode") return (x.kode || "") + " " + (x.register || "");
      if (k === "tahun") return Number(x.tahun) || "";
      if (k === "kondisi") { const i = URUT_KONDISI.indexOf(x.kondisi); return i < 0 ? (x.kondisi || "") : i; }
      return x[k] == null ? "" : x[k];
    };
    const bandingKode = (a, b) => String(a.kode || "").localeCompare(String(b.kode || ""), "id", { numeric: true }) || String(a.register || "").localeCompare(String(b.register || ""), "id", { numeric: true });
    function urutkan(arr) {
      const k = urut.k, arah = urut.arah === -1 ? -1 : 1;
      return arr.map((b) => [b, nilaiUrut(b, k)]).sort(([a, va], [b, vb]) => {
        let c;
        if (typeof va === "number" && typeof vb === "number") c = (va - vb) * arah;
        else if (va === "" || vb === "") c = (va === "") - (vb === "");          // isian kosong selalu di bawah
        else c = String(va).localeCompare(String(vb), "id", { numeric: true, sensitivity: "base" }) * arah;
        return c || bandingKode(a, b);
      }).map(([b]) => b);
    }
    // judul kolom yang bisa diklik untuk mengurutkan (tanda ▲▼ hanya di layar, tidak ikut cetak / unduh)
    const thUrut = (k) => `<th${k[3] ? ` class="tak-cetak${k[2] ? " bisa-urut" : ""}"` : ` style="width:${k[1]}%"`}${k[2] ? `${k[3] ? "" : ` class="bisa-urut"`} data-urut="${k[2]}" title="Klik untuk mengurutkan"${urut.k === k[2] ? ` data-arah="${urut.arah === -1 ? -1 : 1}"` : ""}` : ""}>${k[0]}</th>`;
    function aturUrut(k) {
      urut = urut.k === k ? { k, arah: urut.arah === -1 ? 1 : -1 } : { k, arah: 1 };
      try { sessionStorage.setItem("kir_urut", JSON.stringify(urut)); } catch (e) {}
      gambarJaga();
    }
    // gambar ulang tanpa kehilangan centang & ruangan tujuan
    function gambarJaga() {
      const w = el.querySelector(".wadah");
      const cek = new Set([...w.querySelectorAll(".pilih-barang:checked")].map((x) => x.value));
      const tuj = (w.querySelector(".tujuan-pindah") || {}).value;
      gambar();
      w.querySelectorAll(".pilih-barang").forEach((x) => (x.checked = cek.has(x.value)));
      const t = w.querySelector(".tujuan-pindah"); if (t && tuj) t.value = tuj;
      hitungPilih();
    }

    // ---------- Asal jumlah KIR: KIB B − kendaraan dinas + KIB E (− laptop/PC bila disembunyikan) ----------
    function asalJumlah(totKir) {
      const nB = nBaris.kib_b || 0, nE = nBaris.kib_e || 0;
      const brgE = barang.filter((b) => b._s.koleksi === "kib_e"), jmlE = brgE.reduce((s, b) => s + jumlahDari(b), 0);
      const sembunyi = sertakanLaptop ? 0 : barang.filter(adalahLaptopPC).length;
      const perJenis = {}; kendaraan.forEach((b) => { const k = b.nama || "Kendaraan"; perJenis[k] = (perJenis[k] || 0) + 1; });
      const rincianK = Object.entries(perJenis).sort((a, b) => b[1] - a[1]).map(([k, n]) => App.esc(k) + " " + App.rp(n)).join(", ");
      const lihatK = App.bolehLihat("pemegang") ? '<a href="#/pemegang">Pemegang Barang → Kendaraan Dinas</a>' : "menu Pemegang Barang → Kendaraan Dinas";
      const baris = (a, b, c, kelas) => `<tr${kelas ? ` class="${kelas}"` : ""}><td>${a}</td><td class="angka">${b}</td><td class="kecil">${c}</td></tr>`;
      return `<details class="kartu tak-cetak asal-jumlah"><summary><b>🧮 Asal jumlah barang di KIR: ${App.rp(totKir)}</b>
          <span class="kecil">— KIB B ${App.rp(nB)}${sertakanKendaraan ? " (termasuk kendaraan " + App.rp(nKendaraan) + ")" : " − kendaraan " + App.rp(nKendaraan)}${nE ? " + KIB E " + App.rp(jmlE) : ""}${sembunyi ? " − laptop/PC " + App.rp(sembunyi) : ""} (klik untuk rincian)</span></summary>
        <table style="width:auto;margin-top:8px"><tbody>
          ${baris("Barang di KIB B (Peralatan &amp; Mesin)", App.rp(nB), "semua baris KIB B")}
          ${sertakanKendaraan ? baris("Kendaraan dinas ikut KIR", App.rp(nKendaraan), (rincianK || "tidak ada") + ". Centang 🚗 Sertakan kendaraan aktif — kendaraan tampil di ruangan tempat ia dicatat (atau di ⚠ Belum masuk ruangan).")
            : baris("− Kendaraan dinas", App.rp(nKendaraan), (rincianK || "tidak ada") + ". Kode 1.3.2.02 Alat Angkutan atau bernomor polisi — bukan barang ruangan, dikelola di " + lihatK + ". Centang 🚗 Sertakan kendaraan untuk memasukkannya ke KIR.")}
          ${baris("+ Barang di KIB E (Aset Tetap Lainnya)", App.rp(jmlE), nE ? App.rp(nE) + " baris" + (jmlE !== nE ? " (KIB E dihitung menurut kolom jumlah)" : "") + " — buku, barang bercorak seni, dll." : "belum ada data KIB E")}
          ${sembunyi ? baris("− Laptop &amp; PC disembunyikan", App.rp(sembunyi), "centang 💻 Sertakan laptop &amp; PC tidak aktif") : ""}
          ${baris("= Jumlah barang di KIR", App.rp(totKir), "semua ruangan + belum masuk ruangan", "total")}
        </tbody></table>
        <p class="kecil" style="margin:6px 0 0">KIB A (tanah), C (gedung), D (jalan/jaringan), dan F (konstruksi) memang tidak masuk KIR karena bukan barang di dalam ruangan.
          Di menu KIB B, saringan <b>status KIR</b> menampilkan barang yang tidak masuk KIR. Di <b>📋 Semua barang</b>, saringan <b>Sumber</b> memisahkan KIB B dan KIB E.</p>
      </details>`;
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
      if (kelompok[BELUM]) baris.push(Object.assign({ id: BELUM, label: "⚠ Belum masuk ruangan", jenis: "—", pj: "" }, hitung(kelompok[BELUM])));
      const iP = baris.findIndex((r) => r.id !== BELUM && adalahBelum(r.id));   // ruangan pemisah: selalu paling bawah
      if (iP >= 0) { const [x] = baris.splice(iP, 1); x.label = "⚠ " + x.label; baris.push(x); }
      const isiBelum = kelompok[(pemisah() || { id: BELUM }).id], namaBelum = pemisah() ? labelRuang(pemisah()) : "Belum masuk ruangan";
      const tot = hitung(daftar);

      let html = `<div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Ruangan</th><th>Jenis</th><th>Penanggung jawab</th>
        <th class="angka">Jumlah barang</th><th class="angka">B</th><th class="angka">KB</th><th class="angka">RB</th><th class="angka">Nilai (Rp)</th><th class="aksi"></th></tr></thead><tbody>`;
      if (!baris.length) html += `<tr><td colspan="10" class="kosong">Belum ada ruangan. Isi dulu di menu <a href="#/ruangan">Daftar Ruangan</a> (termasuk Gudang).</td></tr>`;
      baris.forEach((r, i) => {
        html += `<tr class="${adalahBelum(r.id) ? "minus" : ""}"><td>${i + 1}</td><td><b>${App.esc(r.label)}</b></td><td>${App.esc(r.jenis)}</td><td>${App.esc(r.pj)}</td>
          <td class="angka">${App.rp(r.n)}</td><td class="angka">${App.rp(r.B)}</td><td class="angka">${App.rp(r.KB)}</td><td class="angka">${App.rp(r.RB)}</td>
          <td class="angka">${App.rp(r.nilai)}</td><td class="aksi"><button class="tombol kecil-btn" data-buka="${App.esc(r.id)}">Lihat KIR</button></td></tr>`;
      });
      if (baris.length) html += `<tr class="total"><td></td><td colspan="3">JUMLAH</td><td class="angka">${App.rp(tot.n)}</td><td class="angka">${App.rp(tot.B)}</td><td class="angka">${App.rp(tot.KB)}</td><td class="angka">${App.rp(tot.RB)}</td><td class="angka">${App.rp(tot.nilai)}</td><td class="aksi"></td></tr>`;
      html += "</tbody></table></div>";
      if (isiBelum) html = `<div class="pita">Ada ${App.rp(hitung(isiBelum).n)} barang yang ada di KIB tetapi <b>belum masuk ruangan</b> (tidak ada di KIR ruangan mana pun), dipisahkan di baris merah <b>⚠ ${App.esc(namaBelum)}</b>. Barang yang tidak ada di KIB tidak dimasukkan ke KIR. Bila tempatnya sudah jelas: buka baris merah, centang barangnya, pilih ruangan tujuan, lalu klik <b>Pindahkan</b>.</div>` + html;
      const nIkut = daftar.filter((b) => ikutBidang(b)).length;
      if (nIkut) html = `<div class="pita tak-cetak">👤 ${App.rp(nIkut)} laptop / kendaraan berpemegang otomatis ditempatkan di <b>ruangan kerja pemegangnya</b> (isian <b>Ruangan kerja</b> di <a href="#/spj-pegawai">Daftar Pegawai</a>; bila kosong: ruangan bidangnya). Bila ruangannya lain, ubah lewat <b>Ubah</b> atau <b>Pindahkan</b> — setelah itu barang tetap di ruangan pilihan Anda.</div>` + html;
      html = asalJumlah(tot.n) + pitaLaptop(barang) + html;
      el.querySelector(".wadah").innerHTML = `<div class="kartu"><div class="baris-alat" style="justify-content:space-between;margin:0 0 8px"><h2 style="margin:0">Ringkasan per ruangan</h2>
        <button class="tombol" data-buka="${SEMUA}" title="Semua barang dalam satu tabel: cari, saring, urutkan, centang & pindahkan">📋 Lihat semua barang</button>
        ${App.bolehLihat("penghapusan") ? `<a class="tombol" href="#/penghapusan" style="text-decoration:none" title="Menu Penghapusan Barang: calon, usulan & surat, proses, sudah dihapus">🗑 Barang Rusak Berat (${App.rp(daftarRusak().length)}) → Penghapusan</a>` : `<button class="tombol" data-buka="${RUSAK}" title="Daftar barang kondisi Rusak Berat semua ruangan, siap cetak">🗑 Barang Rusak Berat (${App.rp(daftarRusak().length)})</button>`}</div>${html}</div>`;
    }

    // ---------- KIR satu ruangan ----------
    function cariPejabat(peranList, tgl) {
      // pejabat & isiannya (nama, gelar, jabatan) yang berlaku pada Tanggal TTD
      const p = App.versiPada(pejabat, tgl || tanggal).find((x) => x.aktif !== "Tidak aktif" && peranList.includes(x.peran));
      return p || { jabatan: "", nama: "", nip: "" };
    }
    const tglPanjang = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

    function gambarKIR() {
      const r = pilih === BELUM ? { nama: "Belum masuk ruangan", kode: "-", pj: "", pjNip: "" } : petaRuang()[pilih];
      const diRuang = barang.filter((b) => ruangDari(b) === pilih);
      const isi = urutkan(tampak().filter((b) => ruangDari(b) === pilih));
      const bisaUbah = SUMBER.some((s) => App.bolehTulis(s.modul));
      const adaAksi = bisaUbah || !!App.foto;   // kolom tombol (📷 foto / Ubah) — tidak ikut cetak & unduh
      const tombolFoto = (b, kunci) => { if (!App.foto) return ""; const n = petaFoto[b.id] || 0; return `<button type="button" class="tombol kecil-btn tombol-foto${n ? " ada" : ""}" data-foto="${kunci}" title="${n ? n + " foto — klik untuk melihat" : "Belum ada foto"}">📷${n ? " " + n : ""}</button> `; };
      const kepala = cariPejabat(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"]);
      const pengurus = cariPejabat(["Pengurus Barang"]);

      let tb = "";
      if (!isi.length) tb = `<tr><td colspan="18" class="kosong">Belum ada barang di ruangan ini. Barang ditempatkan dari ringkasan “⚠ Belum masuk ruangan”: centang barangnya, pilih ruangan tujuan, lalu klik Pindahkan.</td></tr>`;
      let totJ = 0, totH = 0;
      isi.forEach((b, i) => {
        const x = barisKIR(b);
        totJ += x.jumlah; totH += x.harga;
        const boleh = App.bolehTulis(b._s.modul);
        const kunci = App.esc(b._s.koleksi + "|" + b.id);
        tb += `<tr>${bisaUbah ? `<td class="aksi tengah">${boleh ? `<input type="checkbox" class="pilih-barang" value="${kunci}" aria-label="Pilih ${App.esc(x.nama)}">` : ""}</td>` : ""}<td>${i + 1}</td><td>${App.esc(x.nama)}</td><td>${App.esc(x.merk)}</td><td>${App.esc(x.seri)}</td><td class="nowrap">${App.esc(x.noPolisi)}</td><td>${App.esc(x.ukuran)}</td><td>${App.esc(x.bahan)}</td>
          <td class="tengah">${App.esc(x.tahun)}</td><td class="nowrap">${App.esc(x.kode)}</td><td class="tengah">${App.esc(x.register)}</td><td class="angka">${App.rp(x.jumlah)}</td><td class="angka">${App.rp(x.harga)}</td>
          <td class="tengah">${App.esc(x.kondisi)}</td><td${cetakPemegang ? "" : ' class="tak-cetak"'}>${App.esc(x.pemegang)}</td><td class="tak-cetak kecil ket-kib">${App.esc(x.ket)}</td><td>${App.esc(x.ketKir)}</td>${adaAksi ? `<td class="aksi">${tombolFoto(b, kunci)}${boleh ? `<button class="tombol kecil-btn" data-ubah="${kunci}">Ubah</button>` : ""}</td>` : ""}</tr>`;
      });
      if (isi.length) tb += `<tr class="total">${bisaUbah ? '<td class="aksi"></td>' : ""}<td></td><td colspan="9">JUMLAH</td><td class="angka">${App.rp(totJ)}</td><td class="angka">${App.rp(totH)}</td><td></td><td${cetakPemegang ? "" : ' class="tak-cetak"'}></td><td class="tak-cetak"></td><td></td>${adaAksi ? '<td class="aksi"></td>' : ""}</tr>`;
      const barPindah = bisaUbah && isi.length ? barPindahHtml(pilih) : "";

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
          <div class="tabel-bungkus"><table class="kir-tabel" data-lebar="${KOLOM.filter((k) => !k[3]).map((k) => k[1]).join(",")}"><thead>
            <tr>${bisaUbah ? '<th class="aksi tengah"><input type="checkbox" class="pilih-semua" title="Pilih semua" aria-label="Pilih semua"></th>' : ""}${KOLOM.map(thUrut).join("")}${adaAksi ? '<th class="aksi"></th>' : ""}</tr>
            <tr class="kir-nomor">${bisaUbah ? '<th class="aksi"></th>' : ""}${(() => { let no = 0; return KOLOM.map((k) => (k[3] ? '<th class="tak-cetak"></th>' : `<th>${++no}</th>`)).join(""); })()}${adaAksi ? '<th class="aksi"></th>' : ""}</tr>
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

    // pindah sekaligus: centang barang → pilih ruangan tujuan → Pindahkan (tidak ikut cetak / unduh)
    function barPindahHtml(kecuali) {
      const opsiTujuan = ruangan.filter((x) => x.id !== kecuali).map((x) => `<option value="${App.esc(x.id)}">${App.esc(labelRuang(x))}${x.jenis === "Gudang" ? " (Gudang)" : ""}</option>`).join("");
      return `<div class="kartu tak-cetak pindah-bar">
          <div class="baris-alat" style="margin:0">
            <b>🚚 Pindahkan barang yang dicentang</b> <span class="kecil">(<span class="n-pilih">0</span> dipilih)</span> ke
            <select class="tujuan-pindah">${opsiTujuan ? '<option value="">— pilih ruangan tujuan —</option>' + opsiTujuan : '<option value="">(belum ada ruangan lain)</option>'}</select>
            <button class="tombol utama" type="button" data-pindah disabled>Pindahkan</button>
            <button class="tombol" type="button" data-isi-ket disabled title="Isi kolom Ket (ikut dicetak) untuk semua barang yang dicentang">✏️ Isi Ket yang dicentang</button>
          </div>
          <p class="kecil" style="margin:6px 0 0">Centang di kolom paling kiri (atau kotak di judul kolom untuk memilih semua yang tampil). Klik judul kolom untuk mengurutkan. Riwayat pindah ruangan tersimpan di data barang dan di Catatan Aktivitas.</p>
        </div>`;
    }

    // ---------- Semua barang (semua ruangan): urut, saring, centang ----------
    function gambarSemua() {
      const isi = urutkan(tampak());
      const bisaUbah = SUMBER.some((s) => App.bolehTulis(s.modul));
      const adaAksi = bisaUbah || !!App.foto;
      const tombolFoto = (b, kunci) => { if (!App.foto) return ""; const n = petaFoto[b.id] || 0; return `<button type="button" class="tombol kecil-btn tombol-foto${n ? " ada" : ""}" data-foto="${kunci}" title="${n ? n + " foto — klik untuk melihat" : "Belum ada foto"}">📷${n ? " " + n : ""}</button> `; };
      let tb = isi.length ? "" : `<tr><td colspan="17" class="kosong">Belum ada barang KIB B / KIB E.</td></tr>`;
      isi.forEach((b, i) => {
        const x = barisKIR(b), rid = ruangDari(b), nr = namaRuangDari(b);
        const boleh = App.bolehTulis(b._s.modul);
        const kunci = App.esc(b._s.koleksi + "|" + b.id);
        const cari = [x.nama, x.merk, x.seri, x.noPolisi, x.kode, x.register, x.tahun, nr || "belum masuk ruangan", x.ket, x.ketKir, x.pemegang, x.kondisi, b._s.jenis].join(" ").toLowerCase();
        tb += `<tr data-cari="${App.esc(cari)}" data-kondisi="${App.esc(x.kondisi)}" data-ruang="${App.esc(rid)}" data-sumber="${b._s.koleksi}" data-j="${x.jumlah}" data-h="${x.harga}"${adalahBelum(rid) ? ' class="minus"' : ""}>
          ${bisaUbah ? `<td class="aksi tengah">${boleh ? `<input type="checkbox" class="pilih-barang" value="${kunci}" aria-label="Pilih ${App.esc(x.nama)}">` : ""}</td>` : ""}<td class="no">${i + 1}</td>
          <td>${nr ? App.esc(nr) : "Belum masuk ruangan"}</td><td>${App.esc(x.nama)}</td><td>${App.esc(x.merk)}</td><td>${App.esc(x.seri)}</td><td class="nowrap">${App.esc(x.noPolisi)}</td><td class="tengah">${App.esc(x.tahun)}</td>
          <td class="nowrap">${App.esc(x.kode)}</td><td class="tengah">${App.esc(x.register)}</td><td class="angka">${App.rp(x.jumlah)}</td><td class="angka">${App.rp(x.harga)}</td>
          <td class="tengah">${App.esc(x.kondisi)}</td><td${cetakPemegang ? "" : ' class="tak-cetak"'}>${App.esc(x.pemegang)}</td><td class="tak-cetak kecil ket-kib">${App.esc(x.ket)}</td><td>${App.esc(x.ketKir)}</td>${adaAksi ? `<td class="aksi">${tombolFoto(b, kunci)}${boleh ? `<button class="tombol kecil-btn" data-ubah="${kunci}">Ubah</button>` : ""}</td>` : ""}</tr>`;
      });
      if (isi.length) tb += `<tr class="total">${bisaUbah ? '<td class="aksi"></td>' : ""}<td></td><td colspan="8">JUMLAH</td><td class="angka tot-j"></td><td class="angka tot-h"></td><td></td><td${cetakPemegang ? "" : ' class="tak-cetak"'}></td><td class="tak-cetak"></td><td></td>${adaAksi ? '<td class="aksi"></td>' : ""}</tr>`;
      const opsiRuang = ruangan.map((r) => `<option value="${App.esc(r.id)}"${saring.ruang === r.id ? " selected" : ""}>${App.esc(labelRuang(r))}</option>`).join("") + (pemisah() ? "" : `<option value="${BELUM}"${saring.ruang === BELUM ? " selected" : ""}>⚠ Belum masuk ruangan</option>`);
      const opsiKondisi = URUT_KONDISI.map((k) => `<option${saring.kondisi === k ? " selected" : ""}>${k}</option>`).join("");
      el.querySelector(".wadah").innerHTML = pitaLaptop(barang) + `
        <div class="kartu tak-cetak">
          <div class="baris-alat" style="margin:0">
            <input type="search" class="cari-semua" placeholder="🔍 Cari nama, merk, kode, register, ruangan, pemegang, keterangan…" value="${App.esc(saring.cari)}" style="min-width:300px;flex:1">
            <label class="kecil">Kondisi <select class="saring-kondisi"><option value="">Semua</option>${opsiKondisi}</select></label>
            <label class="kecil">Sumber <select class="saring-sumber"><option value="">KIB B + E</option><option value="kib_b"${saring.sumber === "kib_b" ? " selected" : ""}>KIB B</option><option value="kib_e"${saring.sumber === "kib_e" ? " selected" : ""}>KIB E</option></select></label>
            <label class="kecil">Ruangan <select class="saring-ruang"><option value="">Semua ruangan</option>${opsiRuang}</select></label>
            <span class="kecil n-tampil"></span>
          </div>
        </div>` + (bisaUbah && isi.length ? barPindahHtml("") : "") + `
        <div class="kartu dokumen-kir">
          <div class="kir-judul">DAFTAR BARANG INVENTARIS SEMUA RUANGAN</div>
          <table class="kir-kop"><tbody>
            <tr><td>PROVINSI</td><td>: ${App.esc(kop.provinsi || "")}</td><td></td><td></td></tr>
            <tr><td>KABUPATEN</td><td>: ${App.esc(kop.kabupaten || "")}</td><td></td><td></td></tr>
            <tr><td>OPD</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td><td></td><td></td></tr>
            <tr><td>KEADAAN PER</td><td>: ${App.esc(tglPanjang(tanggal))}</td><td></td><td></td></tr>
          </tbody></table>
          <div class="tabel-bungkus"><table class="kir-tabel tabel-semua" data-lebar="${KOLOM_SEMUA.filter((k) => !k[3]).map((k) => k[1]).join(",")}"><thead>
            <tr>${bisaUbah ? '<th class="aksi tengah"><input type="checkbox" class="pilih-semua" title="Pilih semua yang tampil" aria-label="Pilih semua"></th>' : ""}${KOLOM_SEMUA.map(thUrut).join("")}${adaAksi ? '<th class="aksi"></th>' : ""}</tr>
          </thead><tbody>${tb}</tbody></table></div>
        </div>`;
      terapkanSaring();
    }
    // saringan dijalankan tanpa menggambar ulang (kotak cari tidak kehilangan fokus); baris tersembunyi tidak ikut cetak / unduh
    function terapkanSaring() {
      const w = el.querySelector(".wadah"), t = w.querySelector(".tabel-semua");
      if (!t) return;
      const kata = saring.cari.toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0, j = 0, h = 0, semua = 0;
      [...t.tBodies[0].rows].forEach((r) => {
        if (!r.dataset.cari) return;
        semua++;
        const ok = kata.every((k) => r.dataset.cari.includes(k)) && (!saring.kondisi || r.dataset.kondisi === saring.kondisi) && (!saring.ruang || r.dataset.ruang === saring.ruang) && (!saring.sumber || r.dataset.sumber === saring.sumber);
        r.style.display = ok ? "" : "none";
        if (!ok) { const c = r.querySelector(".pilih-barang"); if (c) c.checked = false; return; }
        n++; j += Number(r.dataset.j) || 0; h += Number(r.dataset.h) || 0;
        r.querySelector("td.no").textContent = n;
      });
      const tj = t.querySelector(".tot-j"), th = t.querySelector(".tot-h");
      if (tj) { tj.textContent = App.rp(j); th.textContent = App.rp(h); }
      const s = w.querySelector(".n-tampil"); if (s) s.textContent = (n === semua ? `${App.rp(n)} baris` : `${App.rp(n)} dari ${App.rp(semua)} baris`) + ` · ${App.rp(j)} barang`;
      // keterangan saringan ikut di kop cetakan
      const kb = w.querySelector(".kir-kop tbody"); let rs = kb.querySelector(".kop-saring");
      const ket = [saring.ruang ? "Ruangan " + (saring.ruang === BELUM ? "Belum masuk ruangan" : labelRuang(petaRuang()[saring.ruang] || { nama: "" })) : "", saring.kondisi ? "Kondisi " + saring.kondisi : "", saring.sumber ? (saring.sumber === "kib_b" ? "KIB B" : "KIB E") : "", saring.cari ? "Kata cari “" + saring.cari + "”" : ""].filter(Boolean).join("; ");
      if (ket) { if (!rs) { rs = document.createElement("tr"); rs.className = "kop-saring"; kb.appendChild(rs); } rs.innerHTML = `<td>SARINGAN</td><td>: ${App.esc(ket)}</td><td></td><td></td>`; }
      else if (rs) rs.remove();
      hitungPilih();
    }

    // ---------- Ubah ruangan / kondisi / keterangan ----------
    async function ubah(kunci) {
      const [kol, id] = kunci.split("|");
      const b = cariBarang(kol, id);
      if (!b) return;
      // barang berpemegang: pilihan "ikuti bidang pemegang" (bawaan bila ruangannya belum diatur manual)
      const ik = ikut[b.id], IKUT = ik ? "👤 Ikuti bidang pemegang — " + (petaRuang()[ik.ruang] ? labelRuang(petaRuang()[ik.ruang]) : ik.bidang) : "";
      const opsiRuang = (IKUT ? [IKUT] : []).concat(ruangan.map(labelRuang));
      const sekarang = petaRuang()[b.ruangan] || pemisah();
      const h = await App.formDialog("Ubah: " + (b.nama || "barang"), [
        { id: "info", label: "Barang", tipe: "info", nilai: App.esc([b.nama, b.merk, b.kode, b.register && "Reg. " + b.register].filter(Boolean).join(" · ")) + (ik ? "<br>Pemegang: " + App.esc(ik.nama + " (" + ik.bidang + ")") : "") },
        { id: "ruangan", label: "Ruangan / lokasi (pilih Gudang bila disimpan)", tipe: "pilih", pilihan: opsiRuang.length ? opsiRuang : ["(belum ada ruangan)"], nilai: ikutBidang(b) ? IKUT : sekarang ? labelRuang(sekarang) : opsiRuang[0] },
        { id: "kondisi", label: "Kondisi", tipe: "pilih", pilihan: P.kondisi || ["Baik", "Kurang Baik", "Rusak Berat"], nilai: b.kondisi || "Baik" },
        { id: "ketKir", label: "Ket di KIR (ikut dicetak)", nilai: b.ketKir || "", petunjuk: "Contoh: dipinjam Bidang PSI, menunggu perbaikan, mutasi dari R.02" },
        { id: "ket", label: "Keterangan dari KIB (hanya tampil di layar, tidak dicetak di KIR)", nilai: b.ket || "" },
      ]);
      if (!h) return;
      const tujuan = ruangan.find((r) => labelRuang(r) === h.ruangan);
      const data = Object.assign({}, b, { kondisi: h.kondisi, ket: h.ket, ketKir: h.ketKir });
      if (IKUT && h.ruangan === IKUT) delete data.ruanganManual;   // kembali mengikuti bidang pemegang
      else if (tujuan) { data.ruangan = tujuan.id; if (ik) data.ruanganManual = true; }
      const keEfektif = IKUT && h.ruangan === IKUT ? ik.ruang : data.ruangan || "";
      if (keEfektif !== ruangEfektif(b)) data.riwayatRuang = catatPindah(b, keEfektif);
      tanpaBantu(data);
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
      const nama = (id) => { const r = petaRuang()[id]; return r ? labelRuang(r) : "Belum masuk ruangan"; };
      const p = App.pengguna || {};
      return (Array.isArray(b.riwayatRuang) ? b.riwayatRuang : []).concat([{ dari: nama(ruangEfektif(b)), ke: nama(keId), tgl: new Date().toISOString(), oleh: p.nama || "" }]).slice(-20);
    }

    // ---------- Pindah sekaligus (centang) ----------
    function hitungPilih() {
      const w = el.querySelector(".wadah");
      const n = w.querySelectorAll(".pilih-barang:checked").length;
      const s = w.querySelector(".n-pilih"); if (s) s.textContent = n;
      const t = w.querySelector("[data-pindah]"); if (t) t.disabled = !n || !w.querySelector(".tujuan-pindah").value;
      const tk = w.querySelector("[data-pindah-kir]"), nk = w.querySelectorAll(".pilih-barang[data-tuju]:checked").length;
      if (tk) { tk.disabled = !nk; tk.textContent = "🚚 Pindahkan ke ruangan menurut KIR" + (nk ? " (" + App.rp(nk) + ")" : ""); }
      const ik = w.querySelector("[data-isi-ket]"); if (ik) ik.disabled = !n;
      const semua = w.querySelector(".pilih-semua"), kotak = [...w.querySelectorAll(".pilih-barang")].filter((x) => x.closest("tr").style.display !== "none");
      if (semua) { semua.checked = n > 0 && n === kotak.length; semua.indeterminate = n > 0 && n < kotak.length; }
    }
    // isi kolom Ket (keterangan khusus KIR, ikut dicetak) untuk beberapa barang sekaligus
    async function isiKet() {
      const w = el.querySelector(".wadah");
      const kunci = [...w.querySelectorAll(".pilih-barang:checked")].map((x) => x.value);
      if (!kunci.length) return;
      const h = await App.formDialog(`Isi Ket untuk ${kunci.length} barang`, [
        { id: "ketKir", label: "Ket di KIR (ikut dicetak) — kosongkan untuk menghapus", nilai: "", petunjuk: "Contoh: dipakai Sekretariat, menunggu perbaikan, dipinjam Bidang PSI" },
      ]);
      if (!h) return;
      const p = App.pengguna || {};
      const oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""), kini = new Date().toISOString();
      const perKol = {};
      kunci.forEach((k) => {
        const [kol, id] = k.split("|");
        const b = barang.find((x) => x._s.koleksi === kol && x.id === id);
        if (!b || (b.ketKir || "") === h.ketKir) return;
        const d = tanpaBantu(Object.assign({}, b, { ketKir: h.ketKir, _oleh: oleh, _waktu: kini }));
        (perKol[kol] = perKol[kol] || []).push(d);
      });
      try {
        for (const [kol, list] of Object.entries(perKol)) await App.db.simpanBanyak(kol, list, { aksi: "Isi Ket KIR", ket: h.ketKir ? "“" + h.ketKir.slice(0, 80) + "”" : "dikosongkan" });
        App.toast(`✅ Ket ${Object.values(perKol).reduce((s, l) => s + l.length, 0)} barang disimpan.`, 4000);
        await muat();
        gambar();
      } catch (e) {
        App.toast(/permission|insufficient/i.test(e.message || "") ? "Akun Anda tidak punya izin mengubah barang ini." : "Gagal menyimpan: " + e.message, 6000);
      }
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
        if (!b || ruangDari(b) === keId) return;
        const d = Object.assign({}, b, { ruangan: keId, riwayatRuang: catatPindah(b, keId), _oleh: oleh, _waktu: kini });
        if (ikut[b.id]) d.ruanganManual = true;   // dipindah manual: tidak lagi mengikuti bidang pemegang
        if (!d._dibuatOleh) { d._dibuatOleh = oleh; d._dibuatWaktu = kini; }
        tanpaBantu(d);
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

    // pindah menurut file KIR: tiap barang yang dicentang ke ruangannya sendiri (hasil pencocokan); ruangan baru dibuat dulu bila dipilih ➕
    async function pindahMenurutKir() {
      const w = el.querySelector(".wadah");
      const kotak = [...w.querySelectorAll(".pilih-barang[data-tuju]:checked")];
      if (!kotak.length) return;
      const baru = [...new Set(kotak.filter((x) => x.dataset.tuju === RUANG_BARU).map((x) => x.dataset.tujuNama))];
      const perTuju = {};
      kotak.forEach((x) => { const k = x.dataset.tuju === RUANG_BARU ? "baru:" + x.dataset.tujuNama : x.dataset.tuju; perTuju[k] = (perTuju[k] || 0) + 1; });
      const rincian = Object.entries(perTuju).map(([k, n]) => "• " + (k.startsWith("baru:") ? k.slice(5) + " (ruangan baru)" : labelRuang(petaRuang()[k] || { nama: k })) + ": " + n + " barang").join("\n");
      if (!confirm(`Pindahkan ${kotak.length} barang ke ruangan menurut KIR?\n\n${rincian}`)) return;
      const p = App.pengguna || {};
      const oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : "");
      const kini = new Date().toISOString();
      try {
        // 1) ruangan baru (nama sama dengan di file KIR; kode bisa diisi nanti di Daftar Ruangan)
        const idBaru = {};
        for (const nm of baru) {
          const ada = ruangan.find((r) => padat(r.nama) === padat(nm));
          const r = ada || (await App.db.simpan("ruangan", { kode: "", nama: nm, jenis: "Lainnya", bidang: "", pj: "", pjNip: "", _dibuatOleh: oleh, _dibuatWaktu: kini }));
          idBaru[nm] = r.id;
          if (!ada) ruangan.push(r);
          Object.keys(petaRuangLama).forEach((k) => { if (k === nm && petaRuangLama[k] === RUANG_BARU) petaRuangLama[k] = r.id; });
        }
        // 2) barang
        const perKol = {};
        kotak.forEach((x) => {
          const keId = x.dataset.tuju === RUANG_BARU ? idBaru[x.dataset.tujuNama] : x.dataset.tuju;
          const [kol, id] = x.value.split("|");
          const b = barang.find((y) => y._s.koleksi === kol && y.id === id);
          if (!b || !keId || ruangDari(b) === keId) return;
          const d = Object.assign({}, b, { ruangan: keId, riwayatRuang: catatPindah(b, keId), _oleh: oleh, _waktu: kini });
          if (ikut[b.id]) d.ruanganManual = true;
          if (!d._dibuatOleh) { d._dibuatOleh = oleh; d._dibuatWaktu = kini; }
          tanpaBantu(d);
          (perKol[kol] = perKol[kol] || []).push(d);
        });
        for (const [kol, list] of Object.entries(perKol)) await App.db.simpanBanyak(kol, list, { aksi: "Pindah ruangan", ket: "menurut file KIR (" + (banding ? banding.file : "") + ")" });
        const n = Object.values(perKol).reduce((s, l) => s + l.length, 0);
        App.toast(`✅ ${n} barang dipindahkan ke ruangan menurut KIR${baru.length ? "; ruangan baru: " + baru.join(", ") : ""}.`, 6000);
        await muat();
        gambar();
      } catch (e) {
        App.toast(/permission|insufficient/i.test(e.message || "") ? "Akun Anda tidak punya izin memindahkan barang / membuat ruangan." : "Gagal memindahkan: " + e.message, 7000);
      }
    }

    // ---------- Bandingkan KIR lama (Excel salinan scan) dengan data aplikasi ----------
    // File hanya dibaca di laptop/HP ini (tidak diunggah / tidak disimpan). KIR lama biasanya tanpa register,
    // jadi dicocokkan per unit: kode barang (6 segmen lama 1.3.2.10.001.002.002 = 1.3.2.10.01.02.002) + tahun + merk/harga/pemegang.
    let banding = null;            // { file, baris: [...] }
    const RUANG_BARU = "_ruang_baru";   // pilihan peta ruangan: buat ruangan baru bernama sama dengan di file KIR
    const petaRuangLama = {};      // nama ruangan di KIR lama → id ruangan aplikasi
    let saringBanding = "";
    const HASIL = { cocok: "✅ Cocok", ruang: "🔁 Ruangan beda", kondisi: "⚠ Kondisi beda", tidak: "❓ Tidak ada di KIB", tambah: "➕ Ada di aplikasi, tidak di KIR lama", kendaraan: "🚗 Kendaraan dinas (tidak masuk KIR)", mirip: "≈ Kecocokan lemah — cek manual" };
    const KONDISI_DARI = { b: "Baik", baik: "Baik", kb: "Kurang Baik", "kurang baik": "Kurang Baik", rb: "Rusak Berat", "rusak berat": "Rusak Berat" };
    const normKode = (k) => {
      const s = String(k || "").replace(/\s/g, "").split(".").filter(Boolean);
      if (s.length === 7) { s[4] = s[4].slice(-2).padStart(2, "0"); s[5] = s[5].slice(-2).padStart(2, "0"); s[6] = s[6].padStart(3, "0"); }
      return s.join(".");
    };
    const padat = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const kata = (s, min) => String(s || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= (min || 2));
    const BUKAN_NAMA = new Set("oleh pegang dipegang staf kabid kasubbid leptop laptop motor personal komputer pengadaan peralatan mesin tahun asus acer bappeda litbang pengurus barang core ram kom sos met msi sip spd mpd kepala bidang sekretaris lemari kursi meja printer".split(" "));
    const namaOrang = (s) => kata(s, 3).filter((w) => !/\d/.test(w) && !BUKAN_NAMA.has(w));
    // angka "13,680,000" / "13.680.000" / "14,200.00" → 13680000 / 14200
    const angkaDari = (x) => {
      if (typeof x === "number") return x;
      let s = String(x || "").replace(/[^\d.,]/g, ""); if (!s) return 0;
      const m = s.match(/[.,](\d{1,2})$/); let des = "";
      if (m) { des = m[1]; s = s.slice(0, -m[0].length); }
      return Number(s.replace(/[.,]/g, "") + (des ? "." + des : "")) || 0;
    };

    async function bacaKirLama(f) {
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      const baris = [];
      let ruangFile = "";   // lembar lanjutan (Table 2, …) tanpa kop memakai ruangan lembar sebelumnya
      wb.SheetNames.forEach((sn) => {
        const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: "", raw: true });
        const reJudulNama = /nama\s*barang|jenis\s*barang/i;
        let hi = aoa.findIndex((r) => r.some((v) => reJudulNama.test(String(v))) && r.some((v) => /kode/i.test(String(v))));
        // cetakan KIR aplikasi BMD kadang tanpa baris judul kolom (judulnya ikut gambar) → pakai susunan kolom baku BMD:
        // No | Nama | Merk | No. Seri | Ukuran | Bahan | Tahun | Kode Barang | Jumlah | Harga (ribuan) | B | KB | RB | Keterangan
        const polaBmd = (r) => /^\d+$/.test(String(r[0]).trim()) && /^\d{4}$/.test(String(r[6]).trim()) && /^1\.3\.\d/.test(String(r[7]).trim());
        let tanpaJudul = false;
        if (hi < 0) {
          const d = aoa.findIndex(polaBmd);
          if (d < 0) return;
          hi = d - 1; tanpaJudul = true;
        }
        // nama ruangan di kop KIR (mis. cetakan aplikasi BMD: "Ruangan | : Ruang P2EPD")
        let ruangKop = "";
        for (let i = 0; i < hi + (tanpaJudul ? 1 : 0) && !ruangKop; i++) {
          const r = aoa[i], j = r.findIndex((v) => /^ruangan\s*:?$/i.test(String(v).trim()));
          if (j < 0) continue;
          const isi = r.slice(j + 1).map((v) => String(v).trim()).find((v) => v && v !== ":");
          if (isi) ruangKop = isi.replace(/^:\s*/, "").trim();
        }
        if (ruangKop) ruangFile = ruangKop; else ruangKop = ruangFile;
        let H = tanpaJudul ? ["no", "nama barang", "merk", "no. seri", "ukuran", "bahan", "tahun", "kode barang", "jumlah", "harga", "b", "kb", "rb", "keterangan"]
          : aoa[hi].map((v) => String(v).toLowerCase().replace(/\s+/g, " ").trim()), mulai = hi + 1;
        // judul dua tingkat (mis. "Keadaan Barang" → B / KB / RB, atau "Baik (B)" / "KurangBaik(KB)" / "RusakBerat(RB)" di baris bawahnya)
        const bawah = tanpaJudul ? [] : (aoa[hi + 1] || []).map((v) => {
          const s = String(v).toLowerCase().replace(/\s+/g, "").trim();
          return /^(rb|rusakberat)/.test(s) || /\(rb\)$/.test(s) ? "rb" : /^(kb|kurangbaik)/.test(s) || /\(kb\)$/.test(s) ? "kb" : /^(b|baik)(\(b\))?$/.test(s) ? "b" : "";
        });
        if (bawah.some(Boolean)) { H = H.map((h, i) => bawah[i] || h); mulai = hi + 2; }
        const cari = (re, kecuali) => H.findIndex((h) => re.test(h) && !(kecuali && kecuali.test(h)));
        const kol = {
          ruang: cari(/^ruang/), no: cari(/^no\.?( urut)?$/), nama: cari(/nama ?barang|jenis ?barang/), merk: cari(/merk|type|model/), seri: cari(/seri/),
          tahun: cari(/tahun/), kodeKib: cari(/kode.*(format kib|aplikasi)/), kode: cari(/kode ?barang|no\.? ?kode/, /format kib|aplikasi|ruang|lokasi/), register: cari(/register/, /jumlah/),
          jumlah: cari(/^jumlah/, /harga/), harga: cari(/harga/), b: cari(/^(baik|b)$/), kb: cari(/^(kurang baik|kb)$/), rb: cari(/^(rusak berat|rb)$/), kondisi: cari(/^kondisi/),
          ket: cari(/^keterangan|^ket\b/, /pemegang/), pemegang: cari(/pemegang/), catatan: cari(/catatan/), asal: cari(/^asal/),
        };
        if (kol.nama < 0) return;
        // satu baris Excel berisi beberapa barang (hasil ubah PDF → Excel: "52↵53", "Printer↵Printer", …) → pecah per barang
        const pecah = (r) => {
          const n = kol.no >= 0 ? String(r[kol.no]).split(/\r?\n/).filter((s) => s.trim()).length : 1;
          if (n <= 1) return [r];
          return Array.from({ length: n }, (_, i) => r.map((v) => { const p = String(v).split(/\r?\n/); return p.length === n ? p[i] : i === 0 ? v : ""; }));
        };
        const data = aoa.slice(mulai).flatMap(pecah);
        for (const r of data) {
          const v = (k) => (kol[k] >= 0 ? r[kol[k]] : "");
          const nama = String(v("nama")).trim();
          if (r.slice(0, 3).some((x) => /^jumlah/i.test(String(x).trim()))) break;   // baris "Jumlah Harga" → sesudahnya tanda tangan
          // baris sambungan (nama / merk / keterangan terpotong ke baris bawah, tanpa nomor, tahun, dan kode) → gabung ke barang di atasnya
          const akhir = baris[baris.length - 1];
          if (akhir && akhir._sheet === sn && kol.no >= 0 && String(v("no")).trim() === "" && !String(v("tahun")).trim() && !String(v("kode")).trim() && !(/^\d+$/.test(nama) || reJudulNama.test(nama))) {
            const tambah = (k, s) => { s = String(s).trim(); if (s) akhir[k] = (akhir[k] ? akhir[k] + " " : "") + s; };
            tambah("nama", nama); tambah("merk", v("merk")); tambah("ket", v("ket"));
            continue;
          }
          if (!nama || /^\d+$/.test(nama) || reJudulNama.test(nama)) continue;   // baris kosong / baris nomor kolom (1, 2, 3 …) / judul halaman berikutnya
          const jumlah = Math.max(1, Math.round(angkaDari(v("jumlah"))) || 1);
          let kondisi = [];
          if (kol.b >= 0 || kol.kb >= 0 || kol.rb >= 0) [["b", "Baik"], ["kb", "Kurang Baik"], ["rb", "Rusak Berat"]].forEach(([k, t]) => { for (let n = Math.round(angkaDari(v(k))); n > 0; n--) kondisi.push(t); });
          else if (v("kondisi") !== "") { const t = KONDISI_DARI[String(v("kondisi")).toLowerCase().trim()] || String(v("kondisi")).trim(); kondisi = Array(jumlah).fill(t); }
          const harga = angkaDari(v("harga"));
          baris.push({
            _sheet: sn, ruangLama: String(v("ruang") || ruangKop || sn).trim(), no: String(v("no") || baris.length + 1), nama, merk: String(v("merk")).trim(), seri: String(v("seri")).trim(),
            tahun: (String(v("tahun")).match(/\d{4}/) || [""])[0], kode: String(v("kode") || v("kodeKib")).trim(), kodeN: normKode(v("kodeKib") || v("kode")),
            register: String(v("register")).trim(), jumlah, harga, satuan: harga / jumlah, kondisi,
            ket: String(v("ket")).trim(), pemegang: String(v("pemegang")).trim(), catatan: String(v("catatan")).trim(), asal: String(v("asal")).trim(),
          });
        }
      });
      return baris;
    }

    // tebak ruangan aplikasi dari nama ruangan di KIR lama (mis. "P2EPD" → "R.05 · Bidang P2EPD")
    function tebakRuang(nama) {
      const n = padat(nama); if (!n) return "";
      const inti = (s) => padat(s).replace(/^(ruang(an)?|r)(?=[a-z0-9]{3})/, "");   // "Ruang Aula" ≈ "Aula Bappeda-Litbang", "R Kepala" ≈ "Ruang Kepala Badan"
      const ni = inti(nama), daftar = ruangan.filter((x) => !/belum ditata/i.test(x.nama || "") && !adalahBelum(x.id));
      const r = daftar.find((x) => padat(x.nama) === n || padat(x.kode) === n) || daftar.find((x) => inti(x.nama) === ni)
        || daftar.find((x) => { const a = inti(x.nama); return a.length >= 3 && ni.length >= 3 && (a.includes(ni) || ni.includes(a)); });
      return r ? r.id : "";
    }

    function hitungBanding() {
      const kand = barang.concat((sertakanKendaraan ? [] : kendaraan).map((r) => Object.assign({}, r, { _s: SUMBER[0], _kendaraan: true }))).map((b) => {
        const x = barisKIR(b);
        return { b, x, kodeN: normKode(x.kode), nama: padat(x.nama), merk: padat(x.merk + " " + x.seri), merkKata: kata(x.merk + " " + x.seri, 3), seri: padat(x.seri), orang: padat([b.pemakai, b.ket, b.ketKir].join(" ")) };
      });
      const lama = banding.baris.map((r) => Object.assign(r, { _nama: padat(r.nama), _merk: padat(r.merk + " " + r.seri), _merkKata: kata(r.merk + " " + r.seri, 3), _seri: padat(r.seri), _orang: namaOrang(r.pemegang || r.ket), _tuju: petaRuangLama[r.ruangLama] || "" }));
      const skor = (r, c) => {
        const kodeSama = !!r.kodeN && c.kodeN === r.kodeN;
        const seriSama = r._seri.length >= 5 && c.seri === r._seri;
        const regSama = !!r.register && !!c.x.register && Number(r.register) === Number(c.x.register);
        const tahunSama = !!r.tahun && String(c.x.tahun) === r.tahun;
        const namaMirip = !!r._nama && !!c.nama && (c.nama.includes(r._nama) || r._nama.includes(c.nama));
        if (!kodeSama && !seriSama && !(namaMirip && tahunSama)) return null;
        // merk: bagian merk yang sama (dibandingkan tanpa spasi/tanda baca, karena tulisan di KIR lama sering digabung)
        const m1 = r._merkKata.filter((w) => c.merk.includes(w)).length / (r._merkKata.length || 1), m2 = c.merkKata.filter((w) => r._merk.includes(w)).length / (c.merkKata.length || 1);
        const merk = r._merkKata.length && c.merkKata.length ? Math.max(m1, m2) : 0;
        // KIR cetakan aplikasi BMD menulis harga dalam RIBUAN rupiah (mis. 16980 = Rp16.980.000) → cocokkan juga ×1.000
        const hargaSama = r.satuan > 0 && c.x.harga > 0 && [r.satuan, r.satuan * 1000].some((s) => Math.abs(s - c.x.harga) <= s * 0.01);
        const orangKena = r._orang.filter((w) => c.orang.includes(w)).length;
        const orangSama = orangKena >= 2 || (orangKena === 1 && r._orang.length === 1);
        // kode sama saja belum cukup (mis. Printer Epson 2017 ≠ Printer Canon 2023): perlu tahun / merk / harga / pemegang / register / no. seri
        if (!seriSama && !(kodeSama && regSama) && !tahunSama && merk < 0.5 && !hargaSama && !orangSama) return null;
        let n = (kodeSama ? 50 : 0) + (regSama && kodeSama ? 60 : 0) + (seriSama ? 60 : 0) + (tahunSama ? 20 : r.tahun && c.x.tahun ? -15 : 0)
          + Math.round(merk * 20) + (hargaSama ? 15 : 0) + (orangSama ? 25 : 0) + (namaMirip ? 5 : 0) + (r._tuju && ruangDari(c.b) === r._tuju ? 5 : 0);
        const kuat = (kodeSama && regSama) || seriSama || (kodeSama && tahunSama && (merk >= 0.5 || hargaSama || orangSama));
        const alasan = [regSama && kodeSama ? "kode+register" : kodeSama ? "kode" : "", seriSama ? "no. seri" : "", tahunSama ? "tahun" : "", merk >= 0.5 ? "merk" : "", hargaSama ? "harga" : "", orangSama ? "pemegang" : "", !kodeSama && namaMirip ? "nama" : ""].filter(Boolean);
        return { n: Math.max(1, n), kuat, alasan };
      };
      // pecah per unit (jumlah 4 → 4 unit), lalu pasangkan dari skor tertinggi
      const unit = [];
      lama.forEach((r) => { for (let k = 0; k < r.jumlah; k++) unit.push({ r, ke: k + 1, kondisi: r.kondisi[k] || "" }); });
      const pas = [];
      unit.forEach((u, ui) => kand.forEach((c, ci) => { const s = skor(u.r, c); if (s) pas.push([s.n, ui, ci, s]); }));
      pas.sort((a, b) => b[0] - a[0]);
      const ambilU = new Set(), ambilC = new Set();
      pas.forEach(([, ui, ci, s]) => { if (ambilU.has(ui) || ambilC.has(ci)) return; ambilU.add(ui); ambilC.add(ci); unit[ui].c = kand[ci]; unit[ui].s = s; });
      // status tiap unit
      unit.forEach((u) => {
        const st = [];
        if (!u.c) st.push("tidak");
        else if (u.c.b._kendaraan) st.push("kendaraan");
        else {
          if (u.r._tuju && ruangDari(u.c.b) !== u.r._tuju) st.push("ruang");
          if (u.kondisi && u.c.x.kondisi && u.kondisi !== u.c.x.kondisi) st.push("kondisi");
          if (!st.length) st.push("cocok");
        }
        if (u.c && !u.s.kuat) st.push("mirip");
        u.st = st;
      });
      // barang di ruangan tujuan yang tidak ada di KIR lama
      const tuju = new Set(lama.map((r) => r._tuju).filter(Boolean));
      const tambah = kand.filter((c, ci) => !ambilC.has(ci) && !c.b._kendaraan && tuju.has(ruangDari(c.b))).map((c) => ({ c, st: ["tambah"] }));
      return unit.concat(tambah);
    }

    function gambarBanding() {
      const w = el.querySelector(".wadah");
      if (!banding) { w.innerHTML = '<div class="kartu">Belum ada file KIR lama. Klik <b>⤒ Bandingkan KIR lama (Excel)</b> di atas.</div>'; return; }
      const namaLama = [...new Set(banding.baris.map((r) => r.ruangLama))];
      const semua = hitungBanding();
      const hit = {}; semua.forEach((u) => u.st.forEach((s) => (hit[s] = (hit[s] || 0) + 1)));
      const isi = saringBanding ? semua.filter((u) => u.st.includes(saringBanding)) : semua;
      const bisaUbah = SUMBER.some((s) => App.bolehTulis(s.modul));
      const pakaiCentang = bisaUbah;
      const rp = (n) => (n ? App.rp(Math.round(n)) : "");
      let tb = isi.length ? "" : `<tr><td colspan="15" class="kosong">Tidak ada baris untuk saringan ini.</td></tr>`;
      isi.forEach((u, i) => {
        const r = u.r, c = u.c, b = c ? c.b : null;
        const boleh = b && !b._kendaraan && App.bolehTulis(b._s.modul);
        const kunci = b ? App.esc(b._s.koleksi + "|" + b.id) : "";
        const nr = b ? (b._kendaraan ? "Kendaraan dinas" : namaRuangDari(b) || "Belum masuk ruangan") : "";
        const merah = u.st.some((s) => s === "tidak" || s === "ruang" || s === "kondisi");
        const tuju = r && r._tuju && u.st.includes("ruang") ? ` data-ruang-beda="1" data-tuju="${App.esc(r._tuju)}" data-tuju-nama="${App.esc(r.ruangLama)}"` : "";
        tb += `<tr${merah ? ' class="minus"' : ""}>${pakaiCentang ? `<td class="aksi tengah">${boleh ? `<input type="checkbox" class="pilih-barang" value="${kunci}"${tuju} aria-label="Pilih">` : ""}</td>` : ""}
          <td>${i + 1}</td>
          <td class="tengah">${r ? App.esc(r.no) + (r.jumlah > 1 ? ` <span class="kecil">(${u.ke}/${r.jumlah})</span>` : "") + (namaLama.length > 1 ? `<br><span class="kecil">${App.esc(r.ruangLama)}</span>` : "") : ""}</td>
          <td>${r ? `${App.esc(r.nama)}${r.merk ? "<br><span class=\"kecil\">" + App.esc(r.merk) + "</span>" : ""}` : ""}</td>
          <td class="tengah">${r ? App.esc(r.tahun) : ""}</td>
          <td class="nowrap">${r ? App.esc(r.kode) : ""}</td>
          <td class="angka">${r ? rp(r.satuan) : ""}</td>
          <td class="tengah">${r ? App.esc(u.kondisi) : ""}</td>
          <td class="kecil">${r ? App.esc([r.ket, r.catatan && "Catatan: " + r.catatan].filter(Boolean).join(" · ")) : ""}</td>
          <td>${b ? `${App.esc(c.x.nama)}${c.x.merk ? "<br><span class=\"kecil\">" + App.esc(c.x.merk) + "</span>" : ""}` : "—"}</td>
          <td class="tengah">${b ? App.esc(c.x.register) : ""}</td>
          <td>${App.esc(nr)}</td>
          <td class="tengah">${b ? App.esc(c.x.kondisi) : ""}</td>
          <td class="kecil">${b ? App.esc(b.pemakai || "") : ""}</td>
          <td>${u.st.map((s) => HASIL[s]).join("<br>")}${u.s ? `<br><span class="kecil">cocok: ${App.esc(u.s.alasan.join(", "))}</span>` : ""}</td>
          ${pakaiCentang ? `<td class="aksi">${boleh ? `<button class="tombol kecil-btn" data-ubah="${kunci}">Ubah</button>` : ""}</td>` : ""}</tr>`;
      });
      const bisaBuatRuang = App.bolehTulis("ruangan");
      const opsiRuang = (pil, n) => `<option value="">— belum dipilih —</option>` + ruangan.map((x) => `<option value="${App.esc(x.id)}"${x.id === pil ? " selected" : ""}>${App.esc(labelRuang(x))}</option>`).join("")
        + (bisaBuatRuang ? `<option value="${RUANG_BARU}"${pil === RUANG_BARU ? " selected" : ""}>➕ Buat ruangan baru “${App.esc(n)}”</option>` : "");
      const petaHtml = namaLama.map((n) => `<label class="kecil">“${App.esc(n)}” di KIR = <select class="peta-ruang-lama" data-nama="${App.esc(n)}">${opsiRuang(petaRuangLama[n], n)}</select></label>`).join(" ");
      const chip = (k) => `<button type="button" class="tombol kecil-btn${saringBanding === k ? " utama" : ""}" data-saring-banding="${k}">${k ? HASIL[k] : "Semua"} (${App.rp(k ? hit[k] || 0 : semua.length)})</button>`;
      const tujuanBelum = namaLama.some((n) => !petaRuangLama[n]);
      const kolLebar = [3, 4, 14, 4, 9, 7, 6, 12, 13, 4, 10, 6, 8, 10];
      w.innerHTML = `
        <div class="kartu tak-cetak">
          <div class="baris-alat" style="margin:0 0 6px"><b>📄 ${App.esc(banding.file)}</b> <span class="kecil">— ${App.rp(banding.baris.length)} baris, ${App.rp(banding.baris.reduce((s, r) => s + r.jumlah, 0))} unit. File hanya dibaca di perangkat ini, tidak diunggah.</span>
            <button type="button" class="tombol kecil-btn" data-tutup-banding>✕ Tutup perbandingan</button></div>
          <div class="baris-alat" style="margin:0 0 6px">${petaHtml}</div>
          ${tujuanBelum ? '<div class="pita">👉 Pilih dulu <b>ruangan di aplikasi</b> yang sama dengan ruangan di KIR lama, supaya bisa diketahui barang mana yang <b>ruangannya beda</b> dan barang mana yang <b>ada di aplikasi tapi tidak di KIR lama</b>.</div>' : ""}
          <div class="baris-alat" style="margin:0">${["", "cocok", "ruang", "kondisi", "tidak", "tambah", "kendaraan", "mirip"].filter((k) => !k || hit[k]).map(chip).join(" ")}</div>
          <p class="kecil" style="margin:6px 0 0">KIR lama tidak punya nomor register, jadi dicocokkan dari <b>kode barang + tahun</b>, lalu merk, harga satuan, dan nama pemegang di keterangan.
            Baris <b>≈ kecocokan lemah</b> sebaiknya dicek manual. Barang <b>🔁 ruangan beda</b>: klik <b>Centang semua yang ruangannya beda</b>, lalu <b>🚚 Pindahkan ke ruangan menurut KIR</b> (tiap barang ke ruangannya masing-masing). Boleh pilih beberapa file KIR sekaligus. Kondisi bisa diperbaiki lewat tombol <b>Ubah</b>.</p>
        </div>
        ${bisaUbah && hit.ruang ? barPindahHtml("").replace("</b> <span", `</b> <button type="button" class="tombol kecil-btn" data-centang-beda>☑ Centang semua yang ruangannya beda (${App.rp(hit.ruang)})</button> <span`)
          .replace('<button class="tombol utama" type="button" data-pindah disabled>Pindahkan</button>', '<button class="tombol" type="button" data-pindah disabled>Pindahkan</button> <b>atau</b> <button class="tombol utama" type="button" data-pindah-kir disabled title="Tiap barang yang dicentang dipindahkan ke ruangannya masing-masing menurut file KIR">🚚 Pindahkan ke ruangan menurut KIR</button>') : ""}
        <div class="kartu dokumen-kir">
          <div class="kir-judul">HASIL PERBANDINGAN KIR LAMA DENGAN DATA APLIKASI</div>
          <table class="kir-kop"><tbody>
            <tr><td>OPD</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td><td></td><td></td></tr>
            <tr><td>FILE KIR LAMA</td><td>: ${App.esc(banding.file)}</td><td></td><td></td></tr>
            <tr><td>RUANGAN</td><td>: ${App.esc(namaLama.map((n) => n + " → " + (petaRuangLama[n] === RUANG_BARU ? "(ruangan baru)" : petaRuangLama[n] && petaRuang()[petaRuangLama[n]] ? labelRuang(petaRuang()[petaRuangLama[n]]) : "(belum dipilih)")).join("; "))}</td><td></td><td></td></tr>
            <tr><td>TANGGAL PERIKSA</td><td>: ${App.esc(tglPanjang(tanggal))}</td><td></td><td></td></tr>
            ${saringBanding ? `<tr><td>SARINGAN</td><td>: ${App.esc(HASIL[saringBanding].replace(/^\S+\s/, ""))}</td><td></td><td></td></tr>` : ""}
            <tr><td>RINGKASAN</td><td>: ${App.esc(["cocok", "ruang", "kondisi", "tidak", "tambah", "kendaraan", "mirip"].filter((k) => hit[k]).map((k) => HASIL[k].replace(/^\S+\s/, "") + " " + hit[k]).join("; "))}</td><td></td><td></td></tr>
          </tbody></table>
          <div class="tabel-bungkus"><table class="kir-tabel" data-lebar="${kolLebar.join(",")}"><thead>
            <tr>${pakaiCentang ? '<th class="aksi tengah" rowspan="2"><input type="checkbox" class="pilih-semua" title="Pilih semua" aria-label="Pilih semua"></th>' : ""}<th rowspan="2">No</th><th colspan="7">KIR LAMA</th><th colspan="5">DATA APLIKASI (KIB) SEKARANG</th><th rowspan="2">Hasil</th>${pakaiCentang ? '<th class="aksi" rowspan="2"></th>' : ""}</tr>
            <tr><th>No</th><th>Nama / Merk</th><th>Tahun</th><th>Kode Barang</th><th>Harga Satuan (Rp)</th><th>Kondisi</th><th>Keterangan</th><th>Nama / Merk</th><th>Reg.</th><th>Ruangan</th><th>Kondisi</th><th>Pemakai</th></tr>
          </thead><tbody>${tb}</tbody></table></div>
        </div>`;
    }

    // ---------- Barang Rusak Berat → daftar usulan penghapusan (KIB B termasuk laptop & kendaraan, KIB E; semua ruangan) ----------
    // Barang yang tidak dicentang tetap terlihat di layar tetapi tidak ikut cetak / PDF / Excel (pilihan diingat di perangkat ini).
    const semuaBarang = () => barang.concat((sertakanKendaraan ? [] : kendaraan).map((r) => Object.assign({}, r, { _s: SUMBER[0], _kend: true })));
    const cariBarang = (kol, id) => semuaBarang().find((x) => x._s.koleksi === kol && x.id === id);
    const daftarRusak = () => semuaBarang().filter((b) => b.kondisi === "Rusak Berat").sort(bandingKode);
    let takUsul = new Set();
    try { takUsul = new Set(JSON.parse(localStorage.getItem("beres_hapus_kecuali") || "[]")); } catch (e) {}
    const saringRusak = { cari: "", ruang: "", jenis: "" };
    let lampiranFoto = false;
    const kunciB = (b) => b._s.koleksi + "|" + b.id;
    const KOLOM_RUSAK = [["No", 3], ["Kode Barang", 10], ["Register", 5], ["Nama Barang", 16], ["Merk / Type", 12], ["No. Polisi / No. Seri", 10], ["Tahun Perolehan", 5], ["Jumlah", 4], ["Harga Perolehan (Rp)", 9], ["Kondisi", 6], ["Ruangan / Lokasi", 10], ["Keterangan", 10]];

    function dataRusak(b) {
      const x = barisKIR(b);
      return { x, lokasi: namaRuangDari(b) || (b._kend ? "Kendaraan dinas" : "Belum masuk ruangan"),
        ket: [b.pemakai ? "Pemegang: " + b.pemakai : "", x.ketKir].filter(Boolean).join("; "), seri: [b.noPolisi, x.seri].filter(Boolean).join(" / ") };
    }
    function gambarRusak() {
      const isi = daftarRusak(), bisaUbah = SUMBER.some((s) => App.bolehTulis(s.modul));
      const kepala = cariPejabat(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"]), pengurus = cariPejabat(["Pengurus Barang"]);
      const tb = isi.map((b) => {
        const { x, lokasi, ket, seri } = dataRusak(b), k = App.esc(kunciB(b)), nf = petaFoto[b.id] || 0, boleh = App.bolehTulis(b._s.modul);
        return `<tr data-kunci="${k}" data-ruang="${App.esc(ruangDari(b))}" data-jenis="${b._kend ? "kend" : b._s.koleksi}" data-j="${x.jumlah}" data-h="${x.harga}" data-cari="${App.esc([x.kode, x.register, x.nama, x.merk, seri, x.tahun, lokasi, ket].join(" ").toLowerCase())}">
          <td class="aksi tengah"><input type="checkbox" class="ikut-usul" aria-label="Usulkan ${App.esc(x.nama)}"${takUsul.has(kunciB(b)) ? "" : " checked"}></td>
          <td class="tengah no"></td><td class="kecil">${App.esc(x.kode)}</td><td class="tengah">${App.esc(x.register)}</td><td>${App.esc(x.nama)}</td><td>${App.esc(x.merk)}</td><td>${App.esc(seri)}</td><td class="tengah">${App.esc(x.tahun)}</td>
          <td class="angka">${App.rp(x.jumlah)}</td><td class="angka">${App.rp(x.harga)}</td><td class="tengah">${App.esc(x.kondisi)}</td><td>${App.esc(lokasi)}</td><td>${App.esc(ket)}</td>
          <td class="aksi">${App.foto ? `<button type="button" class="tombol kecil-btn tombol-foto${nf ? " ada" : ""}" data-foto="${k}" title="${nf ? nf + " foto" : "Belum ada foto"}">📷${nf ? " " + nf : ""}</button> ` : ""}${boleh ? `<button class="tombol kecil-btn" data-ubah="${k}">Ubah</button>` : ""}</td></tr>`;
      }).join("") || '<tr><td colspan="14" class="kosong">Tidak ada barang berkondisi Rusak Berat.</td></tr>';
      const ruangAda = new Set(isi.map(ruangDari));
      const opsiRuang = ruangan.filter((r) => ruangAda.has(r.id)).map((r) => [r.id, labelRuang(r)]).concat(ruangAda.has(BELUM) ? [[BELUM, "Belum masuk ruangan"]] : []);
      if (saringRusak.ruang && !ruangAda.has(saringRusak.ruang)) saringRusak.ruang = "";
      const opsi = (arr, v) => arr.map(([a, l]) => `<option value="${App.esc(a)}"${a === v ? " selected" : ""}>${App.esc(l)}</option>`).join("");
      const ttd = (atas, jabatan, o) => `<div class="ttd-kol"><div>${atas}</div><div>${App.esc(jabatan)}</div><div class="ttd-ruang"></div><div class="ttd-nama">${App.esc(o.nama || "(..................................)")}</div><div>${o.nip ? "NIP. " + App.esc(o.nip) : "NIP. .................................."}</div></div>`;
      const opd = kop.opd || K.instansi || "";
      el.querySelector(".wadah").innerHTML = `
        <div class="kartu tak-cetak">
          <div class="baris-alat" style="margin:0">
            <input type="search" class="cari-rusak" placeholder="🔍 Cari nama, merk, kode, pemegang…" value="${App.esc(saringRusak.cari)}" style="min-width:240px;flex:1">
            <label class="kecil">Jenis <select class="jenis-rusak">${opsi([["", "Semua"], ["kib_b", "KIB B (selain kendaraan)"], ["kend", "Kendaraan dinas"], ["kib_e", "KIB E"]], saringRusak.jenis)}</select></label>
            <label class="kecil">Ruangan <select class="ruang-rusak">${opsi([["", "Semua ruangan"]].concat(opsiRuang), saringRusak.ruang)}</select></label>
            <button type="button" class="tombol kecil-btn" data-usul-semua="1">☑ Usulkan semua</button>
            <button type="button" class="tombol kecil-btn" data-usul-semua="0">☐ Kosongkan</button>
            <button type="button" class="tombol utama" data-buat-surat title="Surat usulan penjualan / pemusnahan / penghapusan berkop resmi + lampiran daftar barang yang dicentang">✉ Buat Surat Usulan (Word)</button>
            ${App.foto ? `<label class="kecil"><input type="checkbox" class="pakai-lampiran"${lampiranFoto ? " checked" : ""}> 📷 Sertakan lampiran foto saat dicetak</label>` : ""}
          </div>
          <p class="kecil" style="margin:6px 0 0"><span class="hitung-rusak"></span> Hapus centang pada barang yang <b>tidak</b> ikut diusulkan. Daftar ini diambil dari kondisi <b>Rusak Berat</b> di KIB B dan KIB E, dan tidak menghapus data KIB apa pun.</p>
        </div>
        <section class="lembar-cetak" data-nama="Rusak Berat" data-label="Daftar Usulan Penghapusan Barang Rusak Berat">
          <div class="ctk-judul">DAFTAR BARANG MILIK DAERAH KONDISI RUSAK BERAT<br>YANG DIUSULKAN UNTUK PENGHAPUSAN</div>
          <table class="ctk-info"><tbody>
            <tr><td>Provinsi</td><td>: ${App.esc(kop.provinsi || "")}</td></tr>
            <tr><td>Kabupaten</td><td>: ${App.esc(kop.kabupaten || "")}</td></tr>
            <tr><td>Nama Perangkat Daerah</td><td>: ${App.esc(opd)}</td></tr>
            <tr><td>Keadaan per</td><td>: ${App.esc(tglPanjang(tanggal))}</td></tr>
            <tr class="info-ruang"><td>Ruangan</td><td class="isi-ruang"></td></tr>
          </tbody></table>
          <div class="tabel-bungkus"><table class="ctk-tabel tabel-rusak" data-lebar="${KOLOM_RUSAK.map((k) => k[1]).join(",")}"><thead>
            <tr><th class="aksi">Usulkan</th>${KOLOM_RUSAK.map((k) => `<th style="width:${k[1]}%">${k[0]}</th>`).join("")}<th class="aksi"></th></tr>
            <tr class="ctk-nomor"><th class="aksi"></th>${KOLOM_RUSAK.map((k, i) => `<th>${i + 1}</th>`).join("")}<th class="aksi"></th></tr>
          </thead><tbody>${tb}
            <tr class="ctk-tebal ctk-jumlah"><td class="aksi"></td><td></td><td colspan="6" class="tengah">JUMLAH</td><td class="angka tot-j"></td><td class="angka tot-h"></td><td></td><td></td><td></td><td class="aksi"></td></tr>
          </tbody></table></div>
          <div class="ttd ctk-ttd">${ttd("Mengetahui,", kepala.jabatan || "Kepala OPD", kepala)}<div class="ttd-kol"></div>${ttd(App.esc(kop.kota || "") + ", " + App.esc(tglPanjang(tanggal)), pengurus.jabatan || "Pengurus Barang Pengguna", pengurus)}</div>
        </section>`;
      terapkanRusak();
      if (lampiranFoto) muatLampiran();
    }
    // saringan & centang tanpa menggambar ulang; nomor, jumlah, dan lampiran foto ikut menyesuaikan
    function terapkanRusak() {
      const w = el.querySelector(".wadah"), t = w.querySelector(".tabel-rusak");
      if (!t) return;
      const kataCari = saringRusak.cari.toLowerCase().split(/\s+/).filter(Boolean), ikut = new Set();
      let n = 0, j = 0, h = 0, semua = 0;
      t.querySelectorAll("tr[data-kunci]").forEach((r) => {
        const d = r.dataset, ada = kataCari.every((k) => d.cari.includes(k)) && (!saringRusak.ruang || d.ruang === saringRusak.ruang) && (!saringRusak.jenis || d.jenis === saringRusak.jenis);
        const usul = r.querySelector(".ikut-usul").checked;
        r.style.display = ada ? "" : "none";
        r.style.opacity = usul ? "" : ".45";
        r.classList.toggle("tak-cetak", !usul);
        if (ada) semua++;
        if (ada && usul) { n++; j += Number(d.j) || 0; h += Number(d.h) || 0; ikut.add(d.kunci); }
        r.querySelector("td.no").textContent = ada && usul ? n : "–";
      });
      t.querySelector(".tot-j").textContent = App.rp(j); t.querySelector(".tot-h").textContent = App.rp(h);
      w.querySelector(".hitung-rusak").innerHTML = `<b>${App.rp(n)} dari ${App.rp(semua)} barang diusulkan</b>, nilai perolehan Rp ${App.rp(h)}.`;
      const ir = w.querySelector(".info-ruang"); ir.style.display = saringRusak.ruang ? "" : "none";
      ir.querySelector(".isi-ruang").textContent = ": " + (saringRusak.ruang === BELUM ? "Belum masuk ruangan" : saringRusak.ruang ? labelRuang(petaRuang()[saringRusak.ruang]) : "");
      w.querySelectorAll(".lampiran-foto figure").forEach((f) => { f.style.display = ikut.has(f.dataset.kunci) ? "" : "none"; });
      const lf = w.querySelector(".lampiran-foto"); if (lf) lf.classList.toggle("tak-cetak", ![...lf.querySelectorAll("figure")].some((f) => f.style.display !== "none"));
    }
    // lampiran foto (hanya lewat 🖨 Cetak): foto ukuran kecil 400 px, cukup untuk lampiran dan ringan dimuat
    let giliranFoto = 0;
    async function muatLampiran() {
      const w = el.querySelector(".wadah"), giliran = ++giliranFoto;
      const lama = w.querySelector(".lampiran-foto"); if (lama) lama.remove();
      const peta = Object.fromEntries(daftarRusak().map((b) => [b.id, b]));
      const info = (await App.foto.semuaInfo()).filter((f) => peta[f.barangId]);
      if (!info.length) { App.toast("Belum ada foto untuk barang Rusak Berat. Tambahkan lewat tombol 📷 di tiap baris.", 5000); return; }
      App.toast("Memuat foto…", 3000);
      const gbr = await Promise.all(info.map(async (f) => ({ f, src: await App.foto.gambar(f.id, true).catch(() => "") })));
      if (giliran !== giliranFoto || !lampiranFoto || pilih !== RUSAK) return;
      const urutan = Object.keys(peta);
      gbr.sort((a, b) => urutan.indexOf(a.f.barangId) - urutan.indexOf(b.f.barangId));
      const d = document.createElement("div");
      d.className = "kartu lampiran-foto";
      d.innerHTML = '<div class="ctk-judul">LAMPIRAN FOTO BARANG RUSAK BERAT YANG DIUSULKAN UNTUK PENGHAPUSAN</div><div class="kisi-foto">' + gbr.filter((g) => g.src).map(({ f, src }) => {
        const b = peta[f.barangId];
        return `<figure data-kunci="${App.esc(kunciB(b))}"><img src="${src}" alt="Foto ${App.esc(b.nama || "")}"><figcaption><b>${App.esc(b.nama || "")}</b><br>${App.esc([b.kode, b.register && "Reg. " + b.register].filter(Boolean).join(" · "))}<br>${App.esc([b.merk, b.tahun].filter(Boolean).join(" · "))}</figcaption></figure>`;
      }).join("") + "</div>";
      w.appendChild(d);
      terapkanRusak();
    }
    function simpanUsul() {
      el.querySelectorAll(".tabel-rusak tr[data-kunci]").forEach((r) => (r.querySelector(".ikut-usul").checked ? takUsul.delete(r.dataset.kunci) : takUsul.add(r.dataset.kunci)));
      try { localStorage.setItem("beres_hapus_kecuali", JSON.stringify([...takUsul])); } catch (e) {}
      terapkanRusak();
    }

    // ---------- Surat usulan (berkop, Word & cetak): penjualan/lelang, pemusnahan, penghapusan ----------
    // Dasar: Permendagri 19/2016 jo. 7/2024 — Ps 356 (usul jual oleh Pengguna Barang), Ps 424 (usul musnah + surat pernyataan + foto),
    // Ps 357 (2) & 427 (3): usul PENGHAPUSAN diajukan setelah barang dijual / dimusnahkan.
    const ATURAN = "Peraturan Menteri Dalam Negeri Nomor 19 Tahun 2016 tentang Pedoman Pengelolaan Barang Milik Daerah sebagaimana telah diubah dengan Peraturan Menteri Dalam Negeri Nomor 7 Tahun 2024";
    const KAB = kop.kabupaten || "", TITIK = "........................";
    const JENIS_SURAT = {
      jual: { label: "1a. Usulan penjualan / lelang (barang masih ada nilainya)", hal: "Usulan Penjualan Barang Milik Daerah", judul: "DIUSULKAN UNTUK DIJUAL",
        alasan: ["Aspek teknis: barang dalam kondisi rusak berat dan tidak digunakan lagi untuk penyelenggaraan tugas dan fungsi;", "Aspek ekonomis: biaya perbaikan dan pemeliharaan tidak sebanding dengan manfaatnya, sehingga lebih menguntungkan bagi daerah apabila dijual;", "Aspek yuridis: barang tercatat dalam Daftar Barang Pengguna dan tidak dalam sengketa."] },
      musnah: { label: "1b. Permohonan pemusnahan (barang tidak bisa dipakai / dijual lagi)", hal: "Permohonan Pemusnahan Barang Milik Daerah", judul: "DIUSULKAN UNTUK DIMUSNAHKAN",
        alasan: ["Barang dalam kondisi rusak berat dan tidak dapat digunakan lagi;", "Barang tidak dapat dimanfaatkan oleh pihak lain;", "Barang tidak dapat dipindahtangankan karena sudah tidak mempunyai nilai ekonomis."] },
      hapusJual: { label: "2a. Usulan penghapusan SETELAH dijual / dilelang", hal: "Usulan Penghapusan Barang Milik Daerah", judul: "DIUSULKAN UNTUK DIHAPUSKAN",
        dasar: "Risalah Lelang Nomor " + TITIK + " tanggal " + TITIK + " dan Berita Acara Serah Terima Nomor " + TITIK + " tanggal " + TITIK },
      hapusMusnah: { label: "2b. Usulan penghapusan SETELAH dimusnahkan", hal: "Usulan Penghapusan Barang Milik Daerah", judul: "DIUSULKAN UNTUK DIHAPUSKAN",
        dasar: "Berita Acara Pemusnahan Nomor " + TITIK + " tanggal " + TITIK },
    };
    const TEMBUSAN_AWAL = "Inspektur Kabupaten " + KAB + "\nKepala Badan Keuangan Daerah Kabupaten " + KAB;
    let usul = [], surat = { jenis: "jual", no: "", tgl: tanggal, alasan: {}, dasar: {}, tembusan: TEMBUSAN_AWAL, pernyataan: true, foto: false };
    try { surat = Object.assign(surat, JSON.parse(localStorage.getItem("beres_surat_usulan") || "{}"), { tgl: tanggal }); } catch (e) {}
    if (!JENIS_SURAT[surat.jenis]) surat.jenis = "jual";
    const simpanSurat = () => { try { localStorage.setItem("beres_surat_usulan", JSON.stringify(Object.assign({}, surat, { tgl: undefined }))); } catch (e) {} };
    const terbilang = (n) => {
      const A = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
      const t = (x) => x < 12 ? A[x] : x < 20 ? t(x - 10) + " belas" : x < 100 ? t(Math.floor(x / 10)) + " puluh " + t(x % 10) : x < 200 ? "seratus " + t(x - 100)
        : x < 1000 ? t(Math.floor(x / 100)) + " ratus " + t(x % 100) : x < 2000 ? "seribu " + t(x - 1000) : x < 1e6 ? t(Math.floor(x / 1000)) + " ribu " + t(x % 1000) : String(x);
      return t(n).replace(/\s+/g, " ").trim() || "nol";
    };
    const barisTeks = (s) => String(s || "").split(/\n/).map((x) => x.trim()).filter(Boolean);
    const barangUsul = () => { const k = new Set(usul); return daftarRusak().filter((b) => k.has(kunciB(b))); };

    function isiSurat() {
      App.identitas.sementara(surat.tgl);   // nama & kop dinas menurut tanggal surat
      const J = JENIS_SURAT[surat.jenis], e = App.esc, isi = barangUsul(), awal = surat.jenis === "jual" || surat.jenis === "musnah";
      const kp = cariPejabat(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"], surat.tgl), pb = cariPejabat(["Pengurus Barang"], surat.tgl);
      const opd = kop.opd || K.instansi || "", tgl = e(tglPanjang(surat.tgl)), no = e(surat.no || TITIK);
      const selaku = kp.peran === "Kuasa Pengguna Anggaran" ? "Kuasa Pengguna Barang" : "Pengguna Barang";
      const dbp = "Daftar Barang " + selaku.replace(/ Barang$/, "");
      const jab = kp.jabatan || "Kepala " + opd + " Kabupaten " + KAB;
      const bar = isi.map((b) => Object.assign({ b }, dataRusak(b)));
      const jml = bar.reduce((s, r) => s + r.x.jumlah, 0), nilai = bar.reduce((s, r) => s + r.x.harga, 0);
      const banyak = `${App.rp(jml)} (${terbilang(jml)}) barang dengan jumlah nilai perolehan Rp${App.rp(nilai)},00`;
      const adaKend = isi.some((b) => b._kend), pakaiPernyataan = awal && surat.pernyataan;
      const ttd = (atas, jabatanHtml, o) => [`<td>${atas ? atas + "<br>" : ""}${jabatanHtml}</td>`, `<td><div class="ruang-ttd"></div><b><u>${e(o.nama || TITIK)}</u></b><br>${o.pangkat ? e(o.pangkat) + "<br>" : ""}NIP. ${e(o.nip || TITIK)}</td>`];
      const ttdKepala = (atas) => ttd(atas, App.jabatanHtml(jab + " selaku " + selaku, 44), kp);
      const kosong = ['<td class="kosong-ttd"></td>', '<td class="kosong-ttd"></td>'];
      const tabelTtd = (a, b) => `<table class="ttd-surat tanpa-garis"><tr>${a[0]}${b[0]}</tr><tr>${a[1]}${b[1]}</tr></table>`;   // dua baris → nama kiri & kanan sejajar
      const baris = (a, b) => `<tr><td>${a}</td><td>:</td><td>${b}</td></tr>`;
      const lampiran = ["Daftar barang yang diusulkan"];
      if (pakaiPernyataan) lampiran.push("Surat pernyataan " + selaku);
      if (awal) lampiran.push("Foto barang");
      if (adaKend) lampiran.push("Fotokopi bukti kepemilikan kendaraan (BPKB / STNK)");
      if (!awal) lampiran.push(surat.jenis === "hapusJual" ? "Fotokopi Risalah Lelang dan Berita Acara Serah Terima" : "Fotokopi surat persetujuan Bupati dan Berita Acara Pemusnahan");
      const asal = `pada ${e(opd)} Kabupaten ${e(KAB)}`;
      const badan = awal
        ? `<p>Dalam rangka tertib pengelolaan Barang Milik Daerah dan berdasarkan ${surat.jenis === "jual" ? "Pasal 356" : "Pasal 424"} ${ATURAN}, bersama ini kami mengajukan ${surat.jenis === "jual" ? "usulan penjualan" : "permohonan pemusnahan"} Barang Milik Daerah ${asal} sebanyak <b>${banyak}</b>, dengan rincian sebagaimana terlampir.</p>
          <p>Adapun pertimbangan dan alasan usulan ini adalah sebagai berikut:</p>
          <ol>${barisTeks(surat.alasan[surat.jenis] || J.alasan.join("\n")).map((x) => `<li>${e(x)}</li>`).join("")}</ol>
          <p>Sehubungan dengan hal tersebut, kami mohon kiranya Bapak/Ibu berkenan memberikan persetujuan ${surat.jenis === "jual" ? "penjualan secara lelang" : "pemusnahan"} atas barang dimaksud sesuai dengan ketentuan peraturan perundang-undangan. Setelah ${surat.jenis === "jual" ? "penjualan dan serah terima barang" : "pemusnahan"} dilaksanakan, kami akan mengajukan usulan penghapusannya dari ${dbp}.</p>`
        : `<p>Menindaklanjuti ${e(surat.dasar[surat.jenis] || J.dasar)}, dan berdasarkan ${surat.jenis === "hapusJual" ? "Pasal 357 ayat (2)" : "Pasal 427 ayat (3)"} ${ATURAN}, bersama ini kami mengajukan usulan penghapusan Barang Milik Daerah ${asal} sebanyak <b>${banyak}</b>, dengan rincian sebagaimana terlampir.</p>
          <p>Barang tersebut telah ${surat.jenis === "hapusJual" ? "dijual dan diserahterimakan kepada pembeli" : "dimusnahkan"}, sehingga sudah tidak berada dalam penguasaan ${selaku}. Sehubungan dengan hal tersebut, kami mohon kiranya dapat diterbitkan Keputusan Penghapusan atas barang dimaksud dari ${dbp} dan Daftar Barang Milik Daerah.</p>`;
      const tujuan = awal ? `Bupati ${e(KAB)}<br>melalui Sekretaris Daerah selaku Pengelola Barang` : `Sekretaris Daerah Kabupaten ${e(KAB)}<br>selaku Pengelola Barang`;
      const tb = bar.map((r, i) => `<tr><td class="tengah">${i + 1}</td><td>${e(r.x.kode)}</td><td class="tengah">${e(r.x.register)}</td><td>${e(r.x.nama)}</td><td>${e(r.x.merk)}</td><td>${e(r.seri)}</td><td class="tengah">${e(r.x.tahun)}</td><td class="angka">${App.rp(r.x.jumlah)}</td><td class="angka">${App.rp(r.x.harga)}</td><td></td><td class="tengah">${e(r.x.kondisi)}</td><td>${e(r.lokasi)}</td><td>${e(r.x.ketKir || "")}</td></tr>`).join("");
      return `<section class="lembar-cetak surat">
          ${App.kopSurat()}
          <p class="kanan">${e(kop.kota || "")}, ${tgl}</p>
          <table class="data-pihak tanpa-garis">${baris("Nomor", no)}${baris("Sifat", "Penting")}${baris("Lampiran", "1 (satu) berkas")}${baris("Hal", "<b>" + J.hal + "</b>")}</table>
          <p class="tujuan">Kepada Yth.<br>${tujuan}<br>di ${e(kop.kota || "Tempat")}</p>
          ${badan}
          <p>Sebagai bahan pertimbangan, bersama surat ini kami lampirkan:</p>
          <ol>${lampiran.map((x, i) => `<li>${e(x)}${i === lampiran.length - 1 ? "." : ";"}</li>`).join("")}</ol>
          <p>Demikian disampaikan, atas perhatian dan persetujuannya diucapkan terima kasih.</p>
          ${tabelTtd(kosong, ttdKepala(""))}
          ${barisTeks(surat.tembusan).length ? `<div class="tembusan"><p>Tembusan disampaikan kepada Yth.:</p><ol>${barisTeks(surat.tembusan).map((x) => `<li>${e(x)}</li>`).join("")}</ol></div>` : ""}
        </section>
        ${pakaiPernyataan ? `<section class="lembar-cetak surat">
          ${App.kopSurat()}
          <div class="judul-surat">SURAT PERNYATAAN</div>
          <p>Yang bertanda tangan di bawah ini:</p>
          <table class="data-pihak tanpa-garis">${baris("Nama", "<b>" + e(kp.nama || TITIK) + "</b>")}${baris("NIP", e(kp.nip || TITIK))}${kp.pangkat ? baris("Pangkat / Gol.", e(kp.pangkat)) : ""}${baris("Jabatan", e(jab) + " selaku " + selaku)}</table>
          <p>Dengan ini menyatakan dengan sebenarnya bahwa Barang Milik Daerah ${asal} sebanyak <b>${banyak}</b>, sebagaimana tercantum dalam lampiran surat Nomor ${no} tanggal ${tgl}:</p>
          <ol><li>benar tercatat dalam ${dbp} ${asal};</li>
            <li>${surat.jenis === "jual" ? "dalam kondisi rusak berat dan tidak digunakan lagi untuk penyelenggaraan tugas dan fungsi;" : "tidak dapat digunakan, tidak dapat dimanfaatkan, dan tidak dapat dipindahtangankan;"}</li>
            <li>tidak dalam sengketa dan tidak sedang dijadikan jaminan;</li>
            <li>data barang yang disampaikan adalah benar sesuai dengan keadaan fisik barang.</li></ol>
          <p>Demikian pernyataan ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.</p>
          ${tabelTtd(kosong, ttdKepala(e(kop.kota || "") + ", " + tgl))}
        </section>` : ""}
        <section class="lembar-cetak surat lanskap">
          <div class="lampiran-kepala"><div>LAMPIRAN SURAT</div><div>NOMOR : ${no}</div><div>TANGGAL : ${tgl.toUpperCase()}</div></div>
          <div class="judul-surat" style="text-decoration:none">DAFTAR BARANG MILIK DAERAH YANG ${J.judul}<br>PADA ${e(opd.toUpperCase())} KABUPATEN ${e(KAB.toUpperCase())}</div>
          <table class="tabel-surat"><thead><tr>${[["No", 3], ["Kode Barang", 11], ["Register", 6], ["Nama Barang", 15], ["Merk / Type", 10], ["No. Polisi / No. Seri", 9], ["Tahun Perolehan", 6], ["Jumlah", 5], ["Nilai Perolehan (Rp)", 9], ["Nilai Buku (Rp)", 7], ["Kondisi", 6], ["Lokasi", 8], ["Ket.", 5]].map(([a, l]) => `<th style="width:${l}%">${a}</th>`).join("")}</tr></thead>
            <tbody>${tb || '<tr><td colspan="13">Belum ada barang yang dicentang.</td></tr>'}<tr><td></td><td colspan="6" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${App.rp(jml)}</b></td><td class="angka"><b>${App.rp(nilai)}</b></td><td></td><td></td><td></td><td></td></tr></tbody></table>
          ${tabelTtd(ttd("&nbsp;", "Pengurus Barang Pengguna", pb), ttdKepala(e(kop.kota || "") + ", " + tgl))}
        </section>
        <section class="lembar-cetak surat lembar-foto" hidden></section>`;
    }
    // peringatan di layar saja: hal yang biasanya ditanyakan tim penilai
    function periksaUsul() {
      const isi = barangUsul(), kend = isi.filter((b) => b._kend), th = Number(surat.tgl.slice(0, 4)), p = [];
      const nama = (a) => a.slice(0, 5).map((b) => App.esc([b.nama, b.noPolisi].filter(Boolean).join(" "))).join(", ") + (a.length > 5 ? ", …" : "");
      const muda = kend.filter((b) => !(th - Number(b.tahun) >= 7));
      if (surat.jenis === "jual" && muda.length) p.push(`<b>${muda.length} kendaraan</b> belum 7 tahun atau tahunnya kosong (${nama(muda)}). Boleh dijual hanya bila rusak berat dengan sisa kondisi fisik paling tinggi 30%, dibuktikan surat keterangan instansi terkait.`);
      if (kend.length) p.push(`Ada <b>${kend.length} kendaraan</b>: siapkan fotokopi BPKB / STNK.`);
      const tf = App.foto ? isi.filter((b) => !petaFoto[b.id]) : [];
      if (tf.length) p.push(`<b>${tf.length} barang belum ada foto</b> di aplikasi (${nama(tf)}).`);
      const th0 = isi.filter((b) => !dataRusak(b).x.harga);
      if (th0.length) p.push(`<b>${th0.length} barang</b> nilai perolehannya kosong (${nama(th0)}).`);
      p.push("Kolom <b>Nilai Buku</b> sengaja kosong karena tidak ada di KIB aplikasi ini. Isi di Word dari daftar penyusutan (aplikasi BMD / bidang aset).");
      return p.map((x) => "<li>" + x + "</li>").join("");
    }
    let giliranSurat = 0;
    async function segarkanSurat() {
      const w = el.querySelector(".pratinjau-usul");
      if (!w) return;
      w.innerHTML = isiSurat();
      el.querySelector(".periksa-usul").innerHTML = periksaUsul();
      const giliran = ++giliranSurat;
      if (!surat.foto || !App.foto) return;
      const peta = Object.fromEntries(barangUsul().map((b) => [b.id, b])), urutan = Object.keys(peta);
      const info = (await App.foto.semuaInfo()).filter((f) => peta[f.barangId]);
      const gbr = (await Promise.all(info.map(async (f) => ({ b: peta[f.barangId], src: await App.foto.gambar(f.id, true).catch(() => "") })))).filter((g) => g.src);
      const s = w.querySelector(".lembar-foto");
      if (giliran !== giliranSurat || !s) return;
      if (!gbr.length) { App.toast("Belum ada foto untuk barang yang diusulkan.", 4000); return; }
      gbr.sort((a, b) => urutan.indexOf(a.b.id) - urutan.indexOf(b.b.id));
      const sel = (g) => g ? `<td><img src="${g.src}" alt=""><br><b>${App.esc(g.b.nama || "")}</b><br>${App.esc([g.b.kode, g.b.register && "Reg. " + g.b.register].filter(Boolean).join(" · "))}<br>${App.esc([g.b.merk, g.b.noPolisi, g.b.tahun].filter(Boolean).join(" · "))}</td>` : "<td></td>";
      let tr = ""; for (let i = 0; i < gbr.length; i += 2) tr += "<tr>" + sel(gbr[i]) + sel(gbr[i + 1]) + "</tr>";
      s.innerHTML = `<div class="judul-surat" style="text-decoration:none">FOTO BARANG MILIK DAERAH YANG ${JENIS_SURAT[surat.jenis].judul}</div><table class="tabel-foto tanpa-garis">${tr}</table>`;
      s.hidden = false;
    }
    function gambarUsulan() {
      const J = JENIS_SURAT[surat.jenis], awal = !!J.alasan, e = App.esc;
      el.querySelector(".wadah").innerHTML = `
        <style>
          @page { size: 215mm 330mm; margin: 12mm 15mm 12mm 20mm; }
          @page lanskap { size: 330mm 215mm; margin: 12mm 12mm 12mm 15mm; } .lembar-cetak.lanskap { page: lanskap; }
          .surat { font-family: Arial, sans-serif; font-size: 13px; line-height: 1.5; max-width: 860px; margin-left: auto; margin-right: auto; color: #000; }
          .surat.lanskap { max-width: 1250px; } .surat[hidden] { display: none; }
          .surat p { margin: 8px 0; text-align: justify; } .surat p.kanan { text-align: right; } .surat p.tujuan { text-align: left; margin: 12px 0; }
          .judul-surat { text-align: center; font-weight: bold; margin: 6px 0 10px; text-decoration: underline; }
          .surat table.tanpa-garis { width: auto; background: transparent; }
          .surat .tanpa-garis td { border: 0 !important; padding: 1px 6px 1px 0; vertical-align: top; font-size: inherit; background: transparent !important; }
          .data-pihak td:first-child { width: 110px; white-space: nowrap; } .data-pihak td:nth-child(2) { width: 10px; }
          .tabel-surat { width: 100%; border-collapse: collapse; margin: 6px 0 8px; }
          .tabel-surat th, .tabel-surat td { border: 1px solid #000; padding: 3px 4px; font-size: 11px; text-transform: none; letter-spacing: 0; color: #000; vertical-align: top; }
          .tabel-surat th { background: #f1f3f5; text-align: center; vertical-align: middle; white-space: normal; }
          .surat ol { margin: 4px 0 8px 20px; padding: 0; } .surat ol li { margin: 2px 0; text-align: justify; }
          .surat table.ttd-surat { width: 100%; margin-top: 16px; break-inside: avoid; } .surat .ttd-surat td { text-align: center; } .surat:not(.lanskap) .ttd-surat td { width: 56%; } .surat:not(.lanskap) .ttd-surat td.kosong-ttd { width: 44%; } .surat.lanskap .ttd-surat td { width: 50%; }
          .ruang-ttd { height: 64px; } .lampiran-kepala { width: 50%; font-size: 12px; margin: 0 0 12px; line-height: 1.4; }
          .tembusan { font-size: 12px; margin-top: 14px; } .tembusan p { margin: 0; }
          .surat table.tabel-foto { width: 100%; } .surat .tabel-foto td { width: 50%; text-align: center; padding: 0 4px 12px 0; } .tabel-foto img { width: 280px; height: auto; }
          .form-usul { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 8px 14px; } .form-usul label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; }
          .form-usul label.lebar { grid-column: 1 / -1; } .form-usul input, .form-usul select, .form-usul textarea { width: 100%; font: inherit; font-size: 13px; }
          @media print {
            .surat, .surat.lanskap { max-width: none; font-size: 11pt; line-height: 1.35; } .lembar-cetak.lanskap { width: 303mm; margin-left: 0; margin-right: 0; }
            .surat p, .surat ol li { font-size: 11pt; } .surat table.tanpa-garis, .surat .tanpa-garis td { font-size: 11pt !important; } .tembusan p, .tembusan ol li { font-size: 9.5pt; }
            .tabel-surat th, .tabel-surat td { border: 1px solid #000 !important; font-size: 8pt; } .tabel-surat tr, .tabel-foto tr { break-inside: avoid; }
          }
        </style>
        <div class="kartu tak-cetak">
          <div class="baris-alat" style="margin:0 0 8px">
            <button type="button" class="tombol" data-buka="${RUSAK}">← Kembali ke daftar</button>
            <b>✉ Surat usulan · ${App.rp(usul.length)} baris barang</b>
            <button type="button" class="tombol utama" data-word-usul>⤓ Word</button>
            <button type="button" class="tombol" data-cetak-usul>🖨 Cetak (F4)</button>
          </div>
          <div class="form-usul">
            <label class="lebar">Jenis surat <select data-surat="jenis">${Object.entries(JENIS_SURAT).map(([k, v]) => `<option value="${k}"${k === surat.jenis ? " selected" : ""}>${e(v.label)}</option>`).join("")}</select></label>
            <label>Nomor surat <input data-surat="no" value="${e(surat.no)}" placeholder="boleh dikosongkan dulu"></label>
            <label>Tanggal surat <input type="date" data-surat="tgl" value="${e(surat.tgl)}"></label>
            ${awal ? `<label class="lebar">Pertimbangan / alasan (satu baris = satu nomor) <textarea rows="4" data-surat="alasan">${e(surat.alasan[surat.jenis] || J.alasan.join("\n"))}</textarea></label>`
              : `<label class="lebar">Dokumen dasar (nomor &amp; tanggal) <textarea rows="2" data-surat="dasar">${e(surat.dasar[surat.jenis] || J.dasar)}</textarea></label>`}
            <label class="lebar">Tembusan (satu baris = satu nomor; sesuaikan nama instansinya) <textarea rows="2" data-surat="tembusan">${e(surat.tembusan)}</textarea></label>
          </div>
          <div class="baris-alat" style="margin:8px 0 0">
            ${awal ? `<label class="kecil"><input type="checkbox" data-surat="pernyataan"${surat.pernyataan ? " checked" : ""}> Sertakan Surat Pernyataan</label>` : ""}
            ${App.foto ? `<label class="kecil"><input type="checkbox" data-surat="foto"${surat.foto ? " checked" : ""}> 📷 Sertakan lembar foto barang</label>` : ""}
          </div>
          <div class="pita" style="margin:8px 0 0"><b>Periksa dulu:</b><ul class="periksa-usul" style="margin:4px 0 0 18px;padding:0"></ul></div>
        </div>
        <div class="pratinjau-usul"></div>`;
      segarkanSurat();
    }
    function ubahSurat(t) {
      const k = t.dataset.surat;
      if (k === "alasan" || k === "dasar") surat[k] = Object.assign({}, surat[k], { [surat.jenis]: t.value.trim() });
      else if (k === "tgl") { if (!t.value) { t.value = surat.tgl; return; } surat.tgl = t.value; }
      else surat[k] = t.type === "checkbox" ? t.checked : t.value.trim();
      simpanSurat();
      if (k === "jenis") gambarUsulan(); else segarkanSurat();
    }

    // ---------- Kerangka halaman ----------
    function gambar() {
      const sel = el.querySelector(".pilih-ruang");
      sel.innerHTML = `<option value="">— Ringkasan semua ruangan —</option><option value="${SEMUA}"${pilih === SEMUA ? " selected" : ""}>📋 Semua barang (bisa diurutkan &amp; dicentang)</option><option value="${RUSAK}"${pilih === RUSAK || pilih === USULAN ? " selected" : ""}>🗑 Barang Rusak Berat — usulan penghapusan</option>` +
        ruangan.map((r) => `<option value="${App.esc(r.id)}"${r.id === pilih ? " selected" : ""}>${App.esc(labelRuang(r))}${r.jenis === "Gudang" ? " (Gudang)" : ""}</option>`).join("") +
        (pemisah() ? "" : `<option value="${BELUM}"${pilih === BELUM ? " selected" : ""}>⚠ Belum masuk ruangan</option>`) +
        (banding ? `<option value="${BANDING}"${pilih === BANDING ? " selected" : ""}>⤒ Hasil bandingkan KIR lama</option>` : "");
      if (pilih === BANDING && !banding) pilih = "";
      el.querySelectorAll(".hanya-kir").forEach((x) => (x.hidden = !pilih || pilih === USULAN));
      el.querySelectorAll(".hanya-satu-kir").forEach((x) => (x.hidden = !pilih || pilih === BANDING || pilih === USULAN));
      // kop umum aplikasi tidak dipakai; KIR punya kop sendiri
      document.getElementById("kop-cetak").innerHTML = "";
      if (pilih === BANDING) gambarBanding(); else if (pilih === RUSAK) gambarRusak(); else if (pilih === USULAN) gambarUsulan(); else if (pilih === SEMUA) gambarSemua(); else if (pilih) gambarKIR(); else gambarRingkasan();
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 10mm; }</style>
      <h1>Kartu Inventaris Ruangan (KIR)</h1>
      <p class="ket">Barang KIB B dan KIB E per ruangan, termasuk <b>Gudang</b>. Pilih ruangan untuk melihat dan mencetak KIR-nya (ukuran F4 mendatar).</p>
      <div class="baris-alat">
        <select class="pilih-ruang"></select>
        <label class="hanya-satu-kir kecil">Tanggal TTD <input type="date" class="tgl-ttd" value="${tanggal}"></label>
        <label class="kecil" title="Bila tidak dicentang, laptop/notebook dan PC tidak ikut tampil, dicetak, maupun diunduh"><input type="checkbox" class="sertakan-laptop"${sertakanLaptop ? " checked" : ""}> 💻 Sertakan laptop &amp; PC</label>
        <label class="kecil" title="Bila dicentang, kendaraan dinas (mobil / motor) ikut tampil, dicetak, dan diunduh di KIR sesuai ruangannya"><input type="checkbox" class="sertakan-kendaraan"${sertakanKendaraan ? " checked" : ""}> 🚗 Sertakan kendaraan</label>
        <label class="kecil" title="Kolom Pemegang selalu tampil di layar. Bila dicentang, kolom itu ikut dicetak dan diunduh (PDF / Excel)"><input type="checkbox" class="cetak-pemegang"${cetakPemegang ? " checked" : ""}> 👤 Cetak pemegang</label>
        <button class="tombol hanya-kir" data-cetak>🖨 Cetak KIR</button>
        <button class="tombol hanya-kir" data-pdf>⤓ PDF</button>
        <button class="tombol hanya-kir" data-excel>⤓ Excel</button>
        <a class="tombol" href="#/ruangan" style="text-decoration:none">🚪 Daftar Ruangan</a>
        <button class="tombol" data-banding-lama title="Pilih file Excel salinan KIR lama (hasil ketik dari scan/foto), lalu dicocokkan dengan data KIB di aplikasi">⤒ Bandingkan KIR lama (Excel)</button>
        <input type="file" class="file-kir-lama" accept=".xlsx,.xls" multiple hidden>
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
    el.querySelector(".sertakan-kendaraan").onchange = async (e) => {
      sertakanKendaraan = e.target.checked;
      try { localStorage.setItem("beres_kir_kendaraan", sertakanKendaraan ? "1" : "0"); } catch (x) {}
      await muat();
      gambar();
    };
    el.querySelector(".cetak-pemegang").onchange = (e) => {
      cetakPemegang = e.target.checked;
      KOL_PEMEGANG[3] = !cetakPemegang;
      try { localStorage.setItem("beres_kir_pemegang", cetakPemegang ? "1" : "0"); } catch (x) {}
      if (pilih === SEMUA || (pilih && ![BANDING, RUSAK, USULAN].includes(pilih))) gambarJaga();
    };
    el.querySelector(".tgl-ttd").onchange =(e) => { tanggal = e.target.value || tanggal; gambar(); };
    el.querySelector("[data-cetak]").onclick = () => window.print();
    // unduh langsung seperti cetakan
    el.querySelector("[data-banding-lama]").onclick = () => el.querySelector(".file-kir-lama").click();
    el.querySelector(".file-kir-lama").onchange = async (e) => {
      const files = [...e.target.files]; e.target.value = "";
      if (!files.length) return;
      try {
        App.toast("Membaca " + (files.length > 1 ? files.length + " file" : files[0].name) + " …", 4000);
        const baris = [], kosong = [];
        for (const f of files) {
          const b = await bacaKirLama(f);
          if (!b.length) kosong.push(f.name);
          b.forEach((r) => (r._file = f.name));
          baris.push(...b);
        }
        if (!baris.length) return App.toast("Tidak ditemukan tabel KIR di file ini. Pastikan ada baris judul kolom berisi “Nama Barang” dan “Kode Barang”.", 8000);
        if (kosong.length) App.toast("Tidak ada tabel KIR di: " + kosong.join(", "), 8000);
        banding = { file: files.length > 1 ? files.length + " file KIR" : files[0].name, baris };
        baris.forEach((r) => { if (!(r.ruangLama in petaRuangLama)) petaRuangLama[r.ruangLama] = tebakRuang(r.ruangLama); });
        saringBanding = ""; pilih = BANDING;
        gambar(); window.scrollTo(0, 0);
        const t = el.querySelector(".tujuan-pindah"), satu = [...new Set(baris.map((r) => petaRuangLama[r.ruangLama]))];
        if (t && satu.length === 1 && satu[0]) t.value = satu[0];
      } catch (x) {
        console.warn(x);
        App.toast("Gagal membaca file: " + (x.message || x), 8000);
      }
    };
    const namaKir = () => pilih === RUSAK ? "Usulan Penghapusan Barang Rusak Berat" : pilih === BANDING ? "Perbandingan KIR lama - " + String((banding || {}).file || "").replace(/\.\w+$/, "") : pilih === SEMUA ? "Daftar Barang Semua Ruangan" : "KIR " + ((pilih === BELUM ? { nama: "Belum masuk ruangan" } : petaRuang()[pilih]) || {}).nama;
    el.querySelector("[data-pdf]").onclick = () => App.unduh("pdf", el.querySelector(".wadah"), namaKir());
    el.querySelector("[data-excel]").onclick = () => App.unduh("excel", el.querySelector(".wadah"), namaKir());
    el.querySelector(".wadah").onclick = (e) => {
      const buka = e.target.getAttribute("data-buka");
      const ub = e.target.getAttribute("data-ubah");
      if (buka) { pilih = buka; try { sessionStorage.setItem("kir_ruangan", pilih); } catch (x) {} gambar(); window.scrollTo(0, 0); }
      if (ub) ubah(ub);
      if (e.target.hasAttribute("data-buat-surat")) {
        usul = [...el.querySelectorAll(".tabel-rusak tr[data-kunci]")].filter((r) => r.style.display !== "none" && r.querySelector(".ikut-usul").checked).map((r) => r.dataset.kunci);
        if (!usul.length) return App.toast("Centang dulu barang yang akan diusulkan.", 4000);
        pilih = USULAN; gambar(); window.scrollTo(0, 0);
      }
      if (e.target.hasAttribute("data-cetak-usul")) window.print();
      if (e.target.hasAttribute("data-word-usul")) App.keWord(JENIS_SURAT[surat.jenis].hal + " " + surat.tgl, el.querySelector(".pratinjau-usul"), { ukuran: 11 });
      if (e.target.hasAttribute("data-pindah")) pindahkan();
      if (e.target.hasAttribute("data-pindah-kir")) pindahMenurutKir();
      if (e.target.hasAttribute("data-isi-ket")) isiKet();
      const sb = e.target.closest("[data-saring-banding]");
      if (sb) { saringBanding = sb.dataset.saringBanding; gambarJaga(); }
      if (e.target.hasAttribute("data-tutup-banding")) { banding = null; saringBanding = ""; pilih = ""; gambar(); }
      if (e.target.hasAttribute("data-centang-beda")) {
        el.querySelectorAll(".wadah .pilih-barang").forEach((x) => (x.checked = x.dataset.ruangBeda === "1"));
        const t = el.querySelector(".wadah .tujuan-pindah"), satu = [...new Set(banding.baris.map((r) => petaRuangLama[r.ruangLama]))];
        if (t && !t.value && satu.length === 1 && satu[0]) t.value = satu[0];
        hitungPilih();
      }
      const us = e.target.closest("[data-usul-semua]");
      if (us) { el.querySelectorAll(".tabel-rusak tr[data-kunci]").forEach((r) => { if (r.style.display !== "none") r.querySelector(".ikut-usul").checked = us.dataset.usulSemua === "1"; }); simpanUsul(); }
      const th = e.target.closest("th[data-urut]");
      if (th) aturUrut(th.dataset.urut);
      const ft = e.target.closest("[data-foto]");
      if (ft) {
        const [kol, id] = ft.dataset.foto.split("|");
        const b = cariBarang(kol, id);
        if (b) {
          const asli = tanpaBantu(Object.assign({}, b));
          App.foto.buka(kol, asli, { boleh: App.bolehTulis(b._s.modul), setelah: async () => { petaFoto = await App.foto.peta(); gambar(); } });
        }
      }
    };
    el.querySelector(".wadah").onchange = (e) => {
      if (e.target.dataset.surat) ubahSurat(e.target);
      if (e.target.classList.contains("pilih-semua")) el.querySelectorAll(".wadah .pilih-barang").forEach((x) => (x.checked = e.target.checked && x.closest("tr").style.display !== "none"));
      if (e.target.matches(".pilih-semua, .pilih-barang, .tujuan-pindah")) hitungPilih();
      if (e.target.classList.contains("saring-kondisi")) { saring.kondisi = e.target.value; terapkanSaring(); }
      if (e.target.classList.contains("saring-ruang")) { saring.ruang = e.target.value; terapkanSaring(); }
      if (e.target.classList.contains("saring-sumber")) { saring.sumber = e.target.value; terapkanSaring(); }
      if (e.target.classList.contains("ikut-usul")) simpanUsul();
      if (e.target.classList.contains("jenis-rusak")) { saringRusak.jenis = e.target.value; terapkanRusak(); }
      if (e.target.classList.contains("ruang-rusak")) { saringRusak.ruang = e.target.value; terapkanRusak(); }
      if (e.target.classList.contains("pakai-lampiran")) { lampiranFoto = e.target.checked; if (lampiranFoto) muatLampiran(); else { const l = el.querySelector(".lampiran-foto"); if (l) l.remove(); } }
      if (e.target.classList.contains("peta-ruang-lama")) { petaRuangLama[e.target.dataset.nama] = e.target.value; gambarJaga(); }
    };
    el.querySelector(".wadah").oninput = (e) => {
      if (e.target.classList.contains("cari-rusak")) { saringRusak.cari = e.target.value.trim(); terapkanRusak(); }
      if (e.target.classList.contains("cari-semua")) { saring.cari = e.target.value.trim(); terapkanSaring(); }
    };
    gambar();
  },
});
