/* Modul: Pemegang Barang — laptop/notebook & kendaraan dinas yang melekat pada pegawai.
   - Daftar diambil dari KIB B (Peralatan & Mesin). Kendaraan dinas (kode 1.3.2.02 / bernomor polisi)
     tidak masuk KIR, tetapi dicatat di sini bersama pemegangnya.
   - Tetapkan pemegang → tersimpan sebagai data serah terima (No./tgl BAST, kelengkapan, keterangan),
     isian "Pemakai" di KIB B ikut diperbarui. Pengembalian dicatat dengan BA Pengembalian.
   - Cetak (F4 tegak) & unduh Word: BASTB perorangan, BASTB kolektif + lampiran, BA Pengembalian,
     SK Kepala tentang Penetapan Pemegang Barang + lampiran.
   - Catatan/keterangan bisa ditulis di aplikasi; centang "Cetak keterangan" menentukan ikut dicetak atau tidak.
   Dasar: PP 27/2014 jo. PP 28/2020; Permendagri 19/2016 jo. Permendagri 7/2024; Permendagri 47/2021. */
App.daftarModul({
  id: "pemegang",
  judul: "Pemegang Barang",
  ikon: "🤝",
  koleksi: ["pemegang"],
  async tampil(el) {
    const K = App.K, kop = K.kop || {};
    const KOL = "pemegang";
    const KONDISI = (K.pilihan && K.pilihan.kondisi) || ["Baik", "Kurang Baik", "Rusak Berat"];
    const bisaTulis = App.bolehTulis("pemegang");
    const bisaKib = App.bolehTulis("kib-b");
    const awalan = "beres_pemegang_";
    const simpanLokal = (k, v) => { try { localStorage.setItem(awalan + k, JSON.stringify(v)); } catch (e) {} };
    const bacaLokal = (k, b) => { try { const v = localStorage.getItem(awalan + k); return v == null ? b : JSON.parse(v); } catch (e) { return b; } };

    const TAB = [
      ["laptop", "💻 Laptop"],
      ["kendaraan", "🚗 Kendaraan Dinas"],
      ["dokumen", "📄 BASTB"],
      ["sk", "📜 SK Pemegang"],
      ["riwayat", "🕘 Riwayat"],
    ];
    const st = {
      tab: bacaLokal("tab", "laptop"),
      cari: "",
      semuaAlat: false,
      jenisDok: "perorangan",
      pilihDok: new Set(),
      noKolektif: "",
      tglKolektif: "",
    };
    if (!TAB.some(([t]) => t === st.tab)) st.tab = "laptop";

    const DASAR = "Peraturan Pemerintah Nomor 27 Tahun 2014 tentang Pengelolaan Barang Milik Negara/Daerah sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 28 Tahun 2020; " +
      "Peraturan Menteri Dalam Negeri Nomor 19 Tahun 2016 tentang Pedoman Pengelolaan Barang Milik Daerah sebagaimana telah diubah dengan Peraturan Menteri Dalam Negeri Nomor 7 Tahun 2024; " +
      "Peraturan Menteri Dalam Negeri Nomor 47 Tahun 2021 tentang Tata Cara Pelaksanaan Pembukuan, Inventarisasi, dan Pelaporan Barang Milik Daerah.";
    const CATATAN_AWAL = {
      laptop: "Laptop/notebook milik daerah yang dipakai pegawai ditetapkan pemegangnya dengan Berita Acara Serah Terima Barang (BASTB) dan Keputusan Kepala. Pemegang wajib menjaga, memelihara, dan mengembalikan laptop melalui Pengurus Barang Pengguna bila mutasi, pensiun, atau tidak lagi memerlukannya.",
      kendaraan: "Kendaraan dinas tidak dicatat di KIR (bukan barang ruangan), tetapi melekat pada pemegangnya melalui BASTB dan Keputusan Kepala. BPKB disimpan oleh Pengurus Barang Pengguna; STNK dan kunci dipegang oleh pemegang kendaraan.",
      dokumen: "Dasar: " + DASAR,
      sk: "Keputusan ditinjau kembali setiap awal tahun anggaran atau bila terjadi pergantian pemegang. Dasar: " + DASAR,
    };

    let barang = [], pegawai = [], pejabat = [], rekam = [], catatan = {}, sk = {};
    async function muat() {
      App.db.lupakan(KOL);
      const [b, pg, pj, sm] = await Promise.all([
        App.db.semua("kib_b").catch(() => []),
        App.db.semua("pegawai").catch(() => []),
        App.db.semua("penandatangan").catch(() => []),
        App.db.semua(KOL).catch(() => []),
      ]);
      barang = b;
      pegawai = pg.filter((p) => p.nama && p.aktif !== "Pindah / pensiun").sort((x, y) => String(x.nama).localeCompare(String(y.nama), "id"));
      pejabat = pj;
      rekam = sm.filter((r) => r.tipe === "serah");
      catatan = sm.find((r) => r.id === "catatan") || {};
      sk = sm.find((r) => r.id === "sk_" + K.tahun) || {};
    }
    await muat();

    // ---------- bantuan ----------
    const esc = App.esc;
    const hariIni = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
    const tglPanjang = (iso) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "........................");
    const SATUAN = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
    function terbilang(n) {
      n = Math.floor(Number(n) || 0);
      if (n < 12) return SATUAN[n];
      if (n < 20) return terbilang(n - 10) + " belas";
      if (n < 100) return terbilang(Math.floor(n / 10)) + " puluh" + (n % 10 ? " " + terbilang(n % 10) : "");
      if (n < 200) return "seratus" + (n > 100 ? " " + terbilang(n - 100) : "");
      if (n < 1000) return terbilang(Math.floor(n / 100)) + " ratus" + (n % 100 ? " " + terbilang(n % 100) : "");
      if (n < 2000) return "seribu" + (n > 1000 ? " " + terbilang(n - 1000) : "");
      if (n < 1e6) return terbilang(Math.floor(n / 1000)) + " ribu" + (n % 1000 ? " " + terbilang(n % 1000) : "");
      return String(n);
    }
    const besarAwal = (s) => String(s).replace(/\b\w/g, (h) => h.toUpperCase());
    // huruf awal besar kecuali kata sambung (dan, di, ke, …) — untuk judul dan lampiran
    const judulKalimat = (s) => besarAwal(String(s).toLowerCase()).replace(/(\s)(Dan|Di|Ke|Dari|Yang|Atau|Untuk|Pada|Dalam|Tentang|Berupa|Dengan|Atas|Serta)\b/g, (m, sp, w) => sp + w.toLowerCase());
    // "Pada hari ini Senin tanggal Tujuh bulan Desember tahun Dua Ribu Dua Puluh Enam"
    function kalimatTanggal(iso) {
      if (!iso) return "Pada hari ini ............ tanggal ............ bulan ............ tahun ............";
      const d = new Date(iso + "T00:00:00");
      return "Pada hari ini " + d.toLocaleDateString("id-ID", { weekday: "long" }) + " tanggal " + besarAwal(terbilang(d.getDate())) +
        " bulan " + d.toLocaleDateString("id-ID", { month: "long" }) + " tahun " + besarAwal(terbilang(d.getFullYear())) + " (" + d.toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-") + ")";
    }
    const cariPejabat = (peran) => pejabat.find((x) => x.aktif !== "Tidak aktif" && peran.includes(x.peran)) || { jabatan: "", nama: "", nip: "", peran: "" };
    const kepala = () => cariPejabat(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"]);
    const pengurus = () => cariPejabat(["Pengurus Barang"]);
    const selaku = (kp) => (kp.peran === "Kuasa Pengguna Anggaran" ? "Kuasa Pengguna Barang" : "Pengguna Barang");
    const jabKepala = (kp) => kp.jabatan || "Kepala " + (kop.opd || K.instansi || "");
    const titik = "..................................";

    const petaBarang = () => Object.fromEntries(barang.map((b) => [b.id, b]));
    const aktifUntuk = (id) => rekam.find((r) => r.status === "Aktif" && r.barangId === id);
    const jenisDari = (b) => (App.adalahKendaraan(b) ? "Kendaraan" : "Laptop");
    // data barang terbaru (bila masih ada di KIB B), selain itu salinan saat serah terima
    const brg = (r) => Object.assign({}, r.barang || {}, petaBarang()[r.barangId] || {});
    const merkType = (b) => [b.merk, b.ukuran && !App.adalahKendaraan(b) ? b.ukuran : ""].filter(Boolean).join(" / ");
    const identitas = (b) => (App.adalahKendaraan(b) ? App.nopolBersih(b.noPolisi) : b.noPabrik || "");
    const pangkatGol = (r) => [r.pangkat, r.golongan].filter(Boolean).join(" / ");
    const cocok = (teks) => { const kata = st.cari.toLowerCase().split(/\s+/).filter(Boolean); return !kata.length || kata.every((w) => teks.toLowerCase().includes(w)); };

    const isiCatatan = (tab) => (catatan.isi && catatan.isi[tab] != null ? catatan.isi[tab] : CATATAN_AWAL[tab] || "");
    const cetakKet = (tab) => !!bacaLokal("cetakket_" + tab, true);
    const kelasKet = (tab) => "ket-opsional" + (cetakKet(tab) ? "" : " tak-cetak mati");
    const kotakKet = (tab) => {
      const t = isiCatatan(tab).trim();
      return t ? `<div class="ket-surat ${kelasKet(tab)}"><b>Keterangan:</b> ${esc(t).replace(/\n/g, "<br>")}<span class="label-mati"> (tidak ikut dicetak)</span></div>` : "";
    };

    // ---------- kop & tanda tangan surat ----------
    const kopSurat = () => `<div class="kop-surat">
        <div class="k1">${esc((kop.pemda || "PEMERINTAH KABUPATEN " + (kop.kabupaten || "")).toUpperCase())}</div>
        <div class="k2">${esc(String(kop.opd || K.instansi || "").toUpperCase())}</div>
        ${kop.alamat ? `<div class="k3">${esc(kop.alamat)}</div>` : ""}
      </div>`;
    const kolomTtd = (atas, jabatan, nama, nip) => `<td>${atas}<br>${jabatan}<div class="ruang-ttd"></div><b><u>${esc(nama || titik)}</u></b><br>${nip ? "NIP. " + esc(nip) : "NIP. " + titik}</td>`;
    const ttd2 = (kiri, kanan) => `<table class="ttd-surat tanpa-garis"><tr>${kiri}${kanan}</tr></table>`;
    const ttdTengah = (isi) => `<table class="ttd-surat tanpa-garis"><tr><td class="kosong-ttd"></td>${isi}<td class="kosong-ttd"></td></tr></table>`;

    // ---------- daftar barang (tab Laptop / Kendaraan) ----------
    function daftarTab(tab) {
      return barang.filter((b) => {
        const kend = App.adalahKendaraan(b);
        if (tab === "kendaraan") return kend;
        return !kend && (App.adalahLaptop(b) || st.semuaAlat || !!aktifUntuk(b.id));
      }).filter((b) => {
        const p = aktifUntuk(b.id);
        return cocok([b.nama, b.merk, b.kode, b.register, b.noPolisi, b.noPabrik, b.noRangka, b.noMesin, p && p.nama, p && p.nip].join(" "));
      }).sort((a, b) => String(a.kode || "").localeCompare(String(b.kode || ""), "id", { numeric: true }) || String(a.register || "").localeCompare(String(b.register || ""), "id", { numeric: true }));
    }

    function gambarDaftar(tab) {
      const kend = tab === "kendaraan";
      const isi = daftarTab(tab);
      const kk = kelasKet(tab);
      const nPegang = isi.filter((b) => aktifUntuk(b.id)).length;
      const kolPemegang = (b) => {
        const p = aktifUntuk(b.id);
        if (!p) return `<td>${b.pemakai ? `<span class="kecil">Pemakai di KIB: ${esc(b.pemakai)}</span>` : '<span class="kecil">— belum ditetapkan —</span>'}</td><td></td>`;
        return `<td><b>${esc(p.nama)}</b>${p.nip ? "<br>NIP " + esc(p.nip) : ""}${p.jabatan ? `<br><span class="kecil">${esc(p.jabatan)}</span>` : ""}</td>
          <td>${esc(p.noBast || "-")}<br><span class="kecil">${p.tglBast ? esc(tglPanjang(p.tglBast)) : ""}</span></td>`;
      };
      const tombol = (b) => {
        if (!bisaTulis) return "";
        const p = aktifUntuk(b.id);
        return p
          ? `<button class="tombol kecil-btn" data-bast="${esc(p.id)}">📄 BASTB</button> <button class="tombol kecil-btn" data-kembali="${esc(p.id)}">↩️ Kembalikan</button>`
          : `<button class="tombol kecil-btn utama" data-tetapkan="${esc(b.id)}">🤝 Tetapkan</button>`;
      };
      let kepalaTabel, baris;
      if (kend) {
        kepalaTabel = `<th>No</th><th>Jenis / Nama Barang</th><th>Merk / Type</th><th>No. Polisi</th><th>CC</th><th>Tahun</th><th>No. Rangka</th><th>No. Mesin</th><th>No. BPKB</th><th>Kondisi</th><th>Nilai Perolehan (Rp)</th><th>Pemegang</th><th>No. / Tgl BAST</th><th class="${kk}">Keterangan</th>`;
        baris = isi.map((b, i) => `<tr><td class="tengah">${i + 1}</td><td>${esc(b.nama)}<br><span class="kecil">${esc(b.kode || "")}${b.register ? " · Reg. " + esc(b.register) : ""}</span></td>
          <td>${esc(b.merk || "")}</td><td style="white-space:nowrap"><b>${esc(App.nopolBersih(b.noPolisi))}</b></td><td>${esc(b.ukuran || "")}</td><td class="tengah">${esc(b.tahun || "")}</td>
          <td>${esc(b.noRangka || "")}</td><td>${esc(b.noMesin || "")}</td><td>${esc(b.noBpkb || "")}</td><td>${esc(b.kondisi || "")}</td><td class="angka">${App.rp(b.harga)}</td>
          ${kolPemegang(b)}<td class="${kk}">${esc([b.ket, (aktifUntuk(b.id) || {}).ket].filter(Boolean).join("; "))}</td><td class="aksi">${tombol(b)}</td></tr>`).join("");
      } else {
        kepalaTabel = `<th>No</th><th>Nama Barang</th><th>Merk / Type</th><th>No. Seri Pabrik</th><th>Tahun</th><th>Kode Barang / Reg.</th><th>Kondisi</th><th>Nilai Perolehan (Rp)</th><th>Pemegang</th><th>No. / Tgl BAST</th><th class="${kk}">Keterangan</th>`;
        baris = isi.map((b, i) => `<tr><td class="tengah">${i + 1}</td><td>${esc(b.nama)}</td><td>${esc(merkType(b))}</td><td>${esc(b.noPabrik || "")}</td><td class="tengah">${esc(b.tahun || "")}</td>
          <td>${esc(b.kode || "")}${b.register ? "<br>Reg. " + esc(b.register) : ""}</td><td>${esc(b.kondisi || "")}</td><td class="angka">${App.rp(b.harga)}</td>
          ${kolPemegang(b)}<td class="${kk}">${esc([b.ket, (aktifUntuk(b.id) || {}).ket].filter(Boolean).join("; "))}</td><td class="aksi">${tombol(b)}</td></tr>`).join("");
      }
      const nKol = (kend ? 14 : 11) + 1;
      const judul = kend ? "DAFTAR KENDARAAN DINAS DAN PEMEGANGNYA" : st.semuaAlat ? "DAFTAR PERALATAN DAN PEMEGANGNYA" : "DAFTAR LAPTOP / NOTEBOOK DAN PEMEGANGNYA";
      const pj = kepala(), pb = pengurus();
      return `
        <div class="baris-alat tak-cetak">
          <input type="search" class="cari" placeholder="Cari nama, merk, nopol, pemegang…" value="${esc(st.cari)}">
          ${kend ? "" : `<label class="centang-ringan"><input type="checkbox" class="semua-alat"${st.semuaAlat ? " checked" : ""}> Tampilkan semua Peralatan &amp; Mesin (HP, tablet, kamera, dll.)</label>`}
          <span class="dorong"></span>
          <button class="tombol" data-cetak>🖨 Cetak</button>
          <button class="tombol" data-pdf>⤓ PDF</button>
          <button class="tombol" data-excel>⤓ Excel</button>
        </div>
        <div class="ringkas tak-cetak">
          <div class="kartu"><div class="kecil">${kend ? "Kendaraan dinas" : "Barang"} tercatat</div><div class="angka-besar">${App.rp(isi.length)}</div></div>
          <div class="kartu"><div class="kecil">Sudah ada pemegang</div><div class="angka-besar">${App.rp(nPegang)}</div></div>
          <div class="kartu"><div class="kecil">Belum ditetapkan</div><div class="angka-besar">${App.rp(isi.length - nPegang)}</div></div>
        </div>
        ${!barang.length ? `<div class="pita">Belum ada data KIB B. Impor KIB dari aplikasi BMD di menu <a href="#/impor">Impor</a> atau isi di menu <a href="#/kib-b">KIB B</a>.</div>` : ""}
        <section class="lembar-cetak" data-nama="${kend ? "Kendaraan Dinas" : "Laptop"}" data-label="${esc(judul + " · TA " + K.tahun)}">
          <div class="ctk-judul">${judul}<br><span class="ctk-dasar">${esc(kop.opd || K.instansi || "")} — Tahun Anggaran ${K.tahun}</span></div>
          <table class="ctk-info"><tbody><tr><td>Kabupaten</td><td>: ${esc(kop.kabupaten || "")}</td></tr><tr><td>Keadaan per</td><td>: ${esc(tglPanjang(hariIni()))}</td></tr></tbody></table>
          <table class="ctk-tabel"><thead><tr>${kepalaTabel}<th class="aksi"></th></tr></thead>
            <tbody>${baris || `<tr><td colspan="${nKol}" class="kosong">${kend ? "Tidak ada kendaraan (kode 1.3.2.02 atau bernomor polisi) di KIB B." : "Tidak ada laptop/notebook di KIB B. Centang “Tampilkan semua Peralatan & Mesin” untuk memilih barang lain."}</td></tr>`}</tbody></table>
          ${kotakKet(tab)}
          <table class="ttd-surat tanpa-garis daftar-ttd"><tr>${kolomTtd("Mengetahui,", esc(jabKepala(pj)) + "<br>selaku " + selaku(pj), pj.nama, pj.nip)}<td class="kosong-ttd"></td>${kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(hariIni())), "Pengurus Barang Pengguna", pb.nama, pb.nip)}</tr></table>
        </section>
        ${editorKet(tab)}`;
    }

    // ---------- editor catatan (tidak ikut dicetak) ----------
    function editorKet(tab) {
      return `<div class="kartu tak-cetak editor-ket">
          <div class="baris-alat" style="margin:0 0 6px">
            <b>📝 Catatan / keterangan</b>
            <label class="centang-ringan"><input type="checkbox" class="cetak-ket" data-tab="${tab}"${cetakKet(tab) ? " checked" : ""}> Cetak keterangan</label>
            <span class="kecil">(centang = kotak “Keterangan”${tab === "laptop" || tab === "kendaraan" ? " dan kolom Keterangan" : ""} ikut dicetak/diunduh)</span>
          </div>
          <textarea class="isi-ket" rows="3" style="width:100%"${bisaTulis ? "" : " readonly"}>${esc(isiCatatan(tab))}</textarea>
          ${bisaTulis ? `<div class="baris-alat" style="margin:6px 0 0"><button class="tombol" data-simpan-ket="${tab}">💾 Simpan catatan</button><button class="tombol" data-ket-awal="${tab}">↺ Isi bawaan</button></div>` : ""}
        </div>`;
    }

    // ---------- dokumen BASTB ----------
    function tabelBarangSurat(list, denganPenerima) {
      const kend = list.some((r) => r.jenis === "Kendaraan");
      const kk = kelasKet("dokumen");
      const kepalaT = `<tr><th>No</th>${denganPenerima ? "<th>Nama / NIP Penerima</th>" : ""}<th>Nama Barang</th><th>Merk / Type</th>${kend ? "<th>No. Polisi</th><th>No. Rangka / No. Mesin</th>" : "<th>No. Seri Pabrik</th>"}<th>Tahun</th><th>Kode Barang / Reg.</th><th>Kondisi</th><th>Kelengkapan</th><th class="${kk}">Keterangan</th>${denganPenerima ? "<th>Tanda Tangan</th>" : ""}</tr>`;
      const isi = list.map((r, i) => {
        const b = brg(r);
        const kb = App.adalahKendaraan(b);
        return `<tr><td class="tengah">${i + 1}</td>${denganPenerima ? `<td>${esc(r.nama)}${r.nip ? "<br>NIP " + esc(r.nip) : ""}</td>` : ""}<td>${esc(b.nama || "")}</td><td>${esc(merkType(b))}</td>
          ${kend ? `<td>${kb ? esc(App.nopolBersih(b.noPolisi)) : "-"}</td><td>${kb ? esc([b.noRangka, b.noMesin].filter(Boolean).join(" / ")) : esc(b.noPabrik || "-")}</td>` : `<td>${esc(b.noPabrik || "-")}</td>`}
          <td class="tengah">${esc(b.tahun || "")}</td><td>${esc(b.kode || "")}${b.register ? " / " + esc(b.register) : ""}</td><td>${esc(r.kondisi || b.kondisi || "")}</td><td>${esc(r.kelengkapan || "-")}</td><td class="${kk}">${esc(r.ket || "")}</td>
          ${denganPenerima ? `<td style="text-align:${i % 2 ? "right" : "left"};vertical-align:bottom;height:34px;white-space:nowrap;min-width:70px">${i + 1}. ...........</td>` : ""}</tr>`;
      }).join("");
      return `<table class="tabel-surat"><thead>${kepalaT}</thead><tbody>${isi}</tbody></table>`;
    }
    const pihakKedua = (r) => `<table class="data-pihak tanpa-garis">
        <tr><td>Nama</td><td>:</td><td><b>${esc(r.nama || titik)}</b></td></tr>
        <tr><td>NIP</td><td>:</td><td>${esc(r.nip || "-")}</td></tr>
        <tr><td>Pangkat / Gol.</td><td>:</td><td>${esc(pangkatGol(r) || "-")}</td></tr>
        <tr><td>Jabatan</td><td>:</td><td>${esc(r.jabatan || "-")}${r.bidang ? " — " + esc(r.bidang) : ""}</td></tr></table>`;
    const pihakPertama = (kp) => `<table class="data-pihak tanpa-garis">
        <tr><td>Nama</td><td>:</td><td><b>${esc(kp.nama || titik)}</b></td></tr>
        <tr><td>NIP</td><td>:</td><td>${esc(kp.nip || "-")}</td></tr>
        <tr><td>Jabatan</td><td>:</td><td>${esc(jabKepala(kp))} selaku ${selaku(kp)}</td></tr></table>`;
    function pasalSerah(list) {
      const kend = list.some((r) => r.jenis === "Kendaraan");
      const p = [
        "Barang tersebut digunakan untuk menunjang pelaksanaan tugas dan fungsi kedinasan PIHAK KEDUA dan tetap merupakan Barang Milik Daerah.",
        "PIHAK KEDUA wajib menggunakan, memelihara, dan mengamankan barang dengan sebaik-baiknya serta melaporkan setiap kerusakan atau kehilangan kepada PIHAK PERTAMA melalui Pengurus Barang Pengguna.",
        "PIHAK KEDUA dilarang memindahtangankan, meminjamkan, menyewakan, menjaminkan, atau mengubah bentuk/spesifikasi barang tanpa izin tertulis PIHAK PERTAMA.",
        "Kehilangan atau kerusakan akibat kelalaian PIHAK KEDUA menjadi tanggung jawab PIHAK KEDUA sesuai ketentuan tuntutan ganti kerugian daerah.",
      ];
      if (kend) p.push("Untuk kendaraan dinas: BPKB disimpan oleh Pengurus Barang Pengguna, sedangkan STNK dan kunci kendaraan diserahkan kepada PIHAK KEDUA; PIHAK KEDUA wajib menjaga masa berlaku STNK dan tidak menggunakan kendaraan di luar kepentingan dinas.");
      p.push("PIHAK KEDUA wajib mengembalikan barang dalam keadaan lengkap kepada PIHAK PERTAMA melalui Pengurus Barang Pengguna apabila mutasi, pensiun, tidak lagi memerlukan, atau diminta sewaktu-waktu oleh PIHAK PERTAMA, dengan Berita Acara Pengembalian.");
      return "<ol>" + p.map((x) => "<li>" + x + "</li>").join("") + "</ol>";
    }
    const subJudul = (list) => {
      const k = list.some((r) => r.jenis === "Kendaraan"), l = list.some((r) => r.jenis !== "Kendaraan");
      return k && l ? "KENDARAAN DINAS DAN PERALATAN" : k ? "KENDARAAN DINAS OPERASIONAL" : list.every((r) => App.adalahLaptop(brg(r))) ? "LAPTOP / NOTEBOOK" : "PERALATAN DAN MESIN";
    };

    function suratPerorangan(r) {
      const kp = kepala(), pb = pengurus();
      return `<section class="lembar-cetak surat" data-nama="BASTB ${esc(r.nama)}">
          ${kopSurat()}
          <div class="judul-surat">BERITA ACARA SERAH TERIMA BARANG</div>
          <div class="nomor">(Penetapan Pemegang ${esc(judulKalimat(subJudul([r])))} Milik Daerah)<br>Nomor: ${esc(r.noBast || titik)}</div>
          <p>${esc(kalimatTanggal(r.tglBast))}, yang bertanda tangan di bawah ini:</p>
          <div class="pihak"><span>1.</span><div>${pihakPertama(kp)}Selanjutnya disebut <b>PIHAK PERTAMA</b>.</div></div>
          <div class="pihak"><span>2.</span><div>${pihakKedua(r)}Selanjutnya disebut <b>PIHAK KEDUA</b> (pemegang/pemakai barang).</div></div>
          <p>PIHAK PERTAMA menyerahkan kepada PIHAK KEDUA, dan PIHAK KEDUA menyatakan telah menerima Barang Milik Daerah dalam keadaan sebagaimana tercantum di bawah ini:</p>
          ${tabelBarangSurat([r], false)}
          <p>Dengan ketentuan sebagai berikut:</p>
          ${pasalSerah([r])}
          <p>Demikian Berita Acara ini dibuat dalam rangkap 3 (tiga) untuk dipergunakan sebagaimana mestinya.</p>
          ${ttd2(kolomTtd("&nbsp;", "Yang Menerima,<br><b>PIHAK KEDUA</b>", r.nama, r.nip), kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(r.tglBast)), "Yang Menyerahkan,<br><b>PIHAK PERTAMA</b>", kp.nama, kp.nip))}
          ${ttdTengah(kolomTtd("Disiapkan oleh,", "Pengurus Barang Pengguna", pb.nama, pb.nip))}
          ${kotakKet("dokumen")}
        </section>`;
    }

    function suratKolektif(list) {
      const kp = kepala(), pb = pengurus();
      const no = st.noKolektif || titik, tgl = st.tglKolektif || hariIni();
      return `<section class="lembar-cetak surat" data-nama="BASTB kolektif">
          ${kopSurat()}
          <div class="judul-surat">BERITA ACARA SERAH TERIMA BARANG</div>
          <div class="nomor">(Penetapan Pemegang ${esc(judulKalimat(subJudul(list)))} Milik Daerah)<br>Nomor: ${esc(no)}</div>
          <p>${esc(kalimatTanggal(tgl))}, yang bertanda tangan di bawah ini:</p>
          <div class="pihak"><span>1.</span><div>${pihakPertama(kp)}Selanjutnya disebut <b>PIHAK PERTAMA</b>.</div></div>
          <div class="pihak"><span>2.</span><div>Para pegawai sebagaimana tercantum dalam <b>Lampiran</b> Berita Acara ini (${App.rp(new Set(list.map((r) => r.nip || r.nama)).size)} orang),
            selanjutnya disebut <b>PIHAK KEDUA</b> (pemegang/pemakai barang).</div></div>
          <p>PIHAK PERTAMA menyerahkan kepada PIHAK KEDUA, dan PIHAK KEDUA menyatakan telah menerima Barang Milik Daerah sebanyak <b>${App.rp(list.length)} (${terbilang(list.length)}) unit</b>
            dengan rincian sebagaimana tercantum dalam Lampiran yang merupakan bagian tidak terpisahkan dari Berita Acara ini, dengan ketentuan sebagai berikut:</p>
          ${pasalSerah(list)}
          <p>Demikian Berita Acara ini dibuat dalam rangkap 3 (tiga) untuk dipergunakan sebagaimana mestinya. Penerimaan oleh masing-masing PIHAK KEDUA dibuktikan dengan tanda tangan pada Lampiran.</p>
          ${ttd2(kolomTtd("Disiapkan oleh,", "Pengurus Barang Pengguna", pb.nama, pb.nip), kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(tgl)), "Yang Menyerahkan,<br><b>PIHAK PERTAMA</b>", kp.nama, kp.nip))}
          ${kotakKet("dokumen")}
        </section>
        <section class="lembar-cetak surat" data-nama="Lampiran BASTB">
          <table class="tanpa-garis lampiran-kepala"><tr><td>Lampiran</td><td>:</td><td>Berita Acara Serah Terima Barang</td></tr><tr><td>Nomor</td><td>:</td><td>${esc(no)}</td></tr><tr><td>Tanggal</td><td>:</td><td>${esc(tglPanjang(tgl))}</td></tr></table>
          <div class="judul-surat" style="text-decoration:none">DAFTAR PENERIMA / PEMEGANG BARANG MILIK DAERAH</div>
          ${tabelBarangSurat(list, true)}
          ${ttd2(kolomTtd("&nbsp;", "Pengurus Barang Pengguna", pb.nama, pb.nip), kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(tgl)), esc(jabKepala(kp)) + "<br>selaku " + selaku(kp), kp.nama, kp.nip))}
        </section>`;
    }

    function suratKembali(r) {
      const kp = kepala(), pb = pengurus();
      return `<section class="lembar-cetak surat" data-nama="BA Pengembalian ${esc(r.nama)}">
          ${kopSurat()}
          <div class="judul-surat">BERITA ACARA PENGEMBALIAN BARANG MILIK DAERAH</div>
          <div class="nomor">Nomor: ${esc(r.noBaKembali || titik)}</div>
          <p>${esc(kalimatTanggal(r.tglKembali))}, yang bertanda tangan di bawah ini:</p>
          <div class="pihak"><span>1.</span><div>${pihakKedua(r)}Pemegang barang berdasarkan Berita Acara Serah Terima Nomor ${esc(r.noBast || titik)} tanggal ${esc(tglPanjang(r.tglBast))}, selanjutnya disebut <b>PIHAK PERTAMA</b>.</div></div>
          <div class="pihak"><span>2.</span><div><table class="data-pihak tanpa-garis">
            <tr><td>Nama</td><td>:</td><td><b>${esc(pb.nama || titik)}</b></td></tr><tr><td>NIP</td><td>:</td><td>${esc(pb.nip || "-")}</td></tr>
            <tr><td>Jabatan</td><td>:</td><td>Pengurus Barang Pengguna, bertindak untuk dan atas nama ${esc(selaku(kp))}</td></tr></table>Selanjutnya disebut <b>PIHAK KEDUA</b>.</div></div>
          <p>PIHAK PERTAMA menyerahkan kembali kepada PIHAK KEDUA, dan PIHAK KEDUA menyatakan telah menerima kembali Barang Milik Daerah sebagai berikut:</p>
          ${tabelBarangSurat([Object.assign({}, r, { kondisi: r.kondisiKembali || r.kondisi, ket: r.ketKembali || r.ket })], false)}
          <p>Dengan ditandatanganinya Berita Acara ini, tanggung jawab PIHAK PERTAMA atas penggunaan dan pemeliharaan barang tersebut berakhir, dan barang kembali dalam penguasaan Pengguna Barang.
            ${r.alasanKembali ? "Alasan pengembalian: " + esc(r.alasanKembali) + "." : ""}</p>
          <p>Demikian Berita Acara ini dibuat dalam rangkap 3 (tiga) untuk dipergunakan sebagaimana mestinya.</p>
          ${ttd2(kolomTtd("&nbsp;", "Yang Menerima,<br><b>PIHAK KEDUA</b>", pb.nama, pb.nip), kolomTtd(esc(kop.kota || "") + ", " + esc(tglPanjang(r.tglKembali)), "Yang Menyerahkan,<br><b>PIHAK PERTAMA</b>", r.nama, r.nip))}
          ${ttdTengah(kolomTtd("Mengetahui,", esc(jabKepala(kp)) + "<br>selaku " + selaku(kp), kp.nama, kp.nip))}
          ${kotakKet("dokumen")}
        </section>`;
    }

    function gambarDokumen() {
      const kembali = st.jenisDok === "kembali";
      const calon = rekam.filter((r) => (kembali ? r.status === "Dikembalikan" : r.status === "Aktif"))
        .filter((r) => cocok([r.nama, r.nip, brg(r).nama, brg(r).merk, brg(r).noPolisi, r.noBast].join(" ")))
        .sort((a, b) => String(a.nama).localeCompare(String(b.nama), "id"));
      const dipilih = calon.filter((r) => st.pilihDok.has(r.id));
      let dok = "";
      if (dipilih.length) {
        if (st.jenisDok === "kolektif") dok = suratKolektif(dipilih);
        else if (kembali) dok = dipilih.map(suratKembali).join("");
        else dok = dipilih.map(suratPerorangan).join("");
      }
      const labelBarang = (r) => { const b = brg(r); return [b.nama, b.merk, identitas(b)].filter(Boolean).join(" · "); };
      return `
        <div class="kartu tak-cetak">
          <div class="baris-alat">
            <label class="kecil">Jenis dokumen
              <select class="jenis-dok">
                <option value="perorangan"${st.jenisDok === "perorangan" ? " selected" : ""}>BASTB perorangan (satu berita acara per barang)</option>
                <option value="kolektif"${st.jenisDok === "kolektif" ? " selected" : ""}>BASTB kolektif (satu berita acara + lampiran daftar penerima)</option>
                <option value="kembali"${kembali ? " selected" : ""}>BA Pengembalian barang</option>
              </select></label>
            ${st.jenisDok === "kolektif" ? `<label class="kecil">Nomor BA <input type="text" class="no-kolektif" value="${esc(st.noKolektif)}" placeholder="mis. 028/ /BAST-BMD/2026" style="min-width:220px"></label>
              <label class="kecil">Tanggal <input type="date" class="tgl-kolektif" value="${esc(st.tglKolektif || hariIni())}"></label>` : ""}
            <input type="search" class="cari" placeholder="Cari pegawai / barang…" value="${esc(st.cari)}">
          </div>
          <div class="tabel-bungkus" style="max-height:300px;overflow:auto"><table><thead><tr><th class="tengah"><input type="checkbox" class="pilih-semua-dok" title="Pilih semua"${calon.length && dipilih.length === calon.length ? " checked" : ""}></th>
            <th>Pemegang</th><th>Barang</th><th>${kembali ? "No. / Tgl BA Pengembalian" : "No. / Tgl BAST"}</th></tr></thead><tbody>
            ${calon.map((r) => `<tr><td class="tengah"><input type="checkbox" class="pilih-dok" value="${esc(r.id)}"${st.pilihDok.has(r.id) ? " checked" : ""}></td>
              <td>${esc(r.nama)}${r.nip ? `<br><span class="kecil">NIP ${esc(r.nip)}</span>` : ""}</td><td>${r.jenis === "Kendaraan" ? "🚗" : "💻"} ${esc(labelBarang(r))}</td>
              <td>${esc((kembali ? r.noBaKembali : r.noBast) || "-")}<br><span class="kecil">${esc(tglPanjang(kembali ? r.tglKembali : r.tglBast))}</span></td></tr>`).join("") ||
              `<tr><td colspan="4" class="kosong">${kembali ? "Belum ada barang yang dikembalikan." : "Belum ada pemegang. Tetapkan dulu di tab Laptop atau Kendaraan Dinas."}</td></tr>`}
          </tbody></table></div>
          <div class="baris-alat" style="margin:8px 0 0">
            <span class="kecil">${App.rp(dipilih.length)} dipilih</span><span class="dorong"></span>
            <button class="tombol" data-cetak${dipilih.length ? "" : " disabled"}>🖨 Cetak (F4)</button>
            <button class="tombol" data-word${dipilih.length ? "" : " disabled"}>⤓ Word</button>
          </div>
          <p class="kecil" style="margin:6px 0 0">Penandatangan diambil dari menu <a href="#/spj-penandatangan">Penandatangan</a> (peran <b>Pengguna Anggaran</b> dan <b>Pengurus Barang</b>); pangkat/jabatan pemegang dari <a href="#/spj-pegawai">Daftar Pegawai</a> saat ditetapkan.
            Untuk PDF: Cetak → pilih “Simpan sebagai PDF”.</p>
        </div>
        ${editorKet("dokumen")}
        ${dok || '<div class="kartu tak-cetak"><p class="kecil">Centang satu atau beberapa baris di atas untuk menampilkan dokumennya di sini.</p></div>'}`;
    }

    // ---------- SK Pemegang ----------
    const SK_AWAL = () => ({
      noSk: "",
      tglSk: hariIni(),
      pejabatSk: "KEPALA " + String(kop.opd || K.instansi || "").toUpperCase() + " KABUPATEN " + String(kop.kabupaten || "").toUpperCase(),
      tentang: "PENETAPAN PEMEGANG BARANG MILIK DAERAH BERUPA KENDARAAN DINAS DAN LAPTOP DI LINGKUNGAN " + String(kop.opd || K.instansi || "").toUpperCase() + " TAHUN ANGGARAN " + K.tahun,
      cakupan: "Semua",
      menimbang: "bahwa dalam rangka tertib administrasi, pengamanan, dan pemeliharaan Barang Milik Daerah, perlu menetapkan pegawai yang menjadi pemegang/pemakai Barang Milik Daerah berupa kendaraan dinas dan laptop;\n" +
        "bahwa berdasarkan pertimbangan sebagaimana dimaksud dalam huruf a, perlu menetapkan Keputusan tentang Penetapan Pemegang Barang Milik Daerah;",
      mengingat: "Peraturan Pemerintah Nomor 27 Tahun 2014 tentang Pengelolaan Barang Milik Negara/Daerah sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 28 Tahun 2020;\n" +
        "Peraturan Menteri Dalam Negeri Nomor 19 Tahun 2016 tentang Pedoman Pengelolaan Barang Milik Daerah sebagaimana telah diubah dengan Peraturan Menteri Dalam Negeri Nomor 7 Tahun 2024;\n" +
        "Peraturan Menteri Dalam Negeri Nomor 47 Tahun 2021 tentang Tata Cara Pelaksanaan Pembukuan, Inventarisasi, dan Pelaporan Barang Milik Daerah;",
      tembusan: "Bupati Bengkulu Selatan (sebagai laporan);\nSekretaris Daerah Kabupaten Bengkulu Selatan selaku Pengelola Barang;\nKepala Badan Pengelola Keuangan dan Aset Daerah Kabupaten Bengkulu Selatan;\nYang bersangkutan;\nArsip.",
    });
    const nilaiSk = () => Object.assign(SK_AWAL(), Object.fromEntries(Object.entries(sk).filter(([k, v]) => !k.startsWith("_") && v != null && v !== "")));
    const HURUF = "abcdefghijklmnopqrstuvwxyz";
    const DIKTUM = ["KESATU", "KEDUA", "KETIGA", "KEEMPAT", "KELIMA", "KEENAM", "KETUJUH"];
    const baris = (t) => String(t || "").split(/\n+/).map((x) => x.trim()).filter(Boolean);

    function dokumenSk() {
      const s = nilaiSk(), kp = kepala();
      const list = rekam.filter((r) => r.status === "Aktif" && (s.cakupan === "Semua" || (s.cakupan === "Kendaraan") === (r.jenis === "Kendaraan")))
        .sort((a, b) => (a.jenis === "Kendaraan" ? 0 : 1) - (b.jenis === "Kendaraan" ? 0 : 1) || String(a.nama).localeCompare(String(b.nama), "id"));
      const kend = list.filter((r) => r.jenis === "Kendaraan"), lain = list.filter((r) => r.jenis !== "Kendaraan");
      const kk = kelasKet("sk");
      const tabelLamp = (rows, kendaraan) => `<table class="tabel-surat"><thead><tr><th>No</th><th>Nama / NIP</th><th>Jabatan</th><th>Nama Barang</th><th>Merk / Type</th><th>${kendaraan ? "No. Polisi" : "No. Seri Pabrik"}</th><th>Tahun</th><th>Kode Barang / Reg.</th><th>No. / Tgl BAST</th><th class="${kk}">Keterangan</th></tr></thead><tbody>
        ${rows.map((r, i) => { const b = brg(r); return `<tr><td class="tengah">${i + 1}</td><td>${esc(r.nama)}${r.nip ? "<br>NIP " + esc(r.nip) : ""}</td><td>${esc(r.jabatan || "")}</td><td>${esc(b.nama || "")}</td><td>${esc(merkType(b))}</td>
          <td>${esc(identitas(b) || "-")}</td><td class="tengah">${esc(b.tahun || "")}</td><td>${esc(b.kode || "")}${b.register ? " / " + esc(b.register) : ""}</td><td>${esc(r.noBast || "-")}${r.tglBast ? "<br>" + esc(tglPanjang(r.tglBast)) : ""}</td><td class="${kk}">${esc(r.ket || "")}</td></tr>`; }).join("")}</tbody></table>`;
      const objek = s.cakupan === "Kendaraan" ? "kendaraan dinas" : s.cakupan === "Laptop" ? "laptop/peralatan" : "kendaraan dinas dan laptop/peralatan";
      const diktum = [
        `Menetapkan pegawai sebagaimana tercantum dalam Lampiran Keputusan ini sebagai pemegang/pemakai Barang Milik Daerah berupa ${objek} di lingkungan ${esc(kop.opd || K.instansi || "")}.`,
        "Pemegang barang sebagaimana dimaksud dalam Diktum KESATU bertanggung jawab atas penggunaan, pemeliharaan, dan pengamanan barang yang dikuasainya, serta melaporkan setiap kerusakan atau kehilangan kepada Pengguna Barang melalui Pengurus Barang Pengguna.",
        "Pemegang barang wajib mengembalikan barang dalam keadaan lengkap melalui Pengurus Barang Pengguna dengan Berita Acara Pengembalian apabila mutasi, pensiun, tidak lagi memerlukan, atau diminta sewaktu-waktu oleh Pengguna Barang.",
        "Biaya pemeliharaan yang timbul sebagai akibat ditetapkannya Keputusan ini dibebankan pada Dokumen Pelaksanaan Anggaran " + esc(kop.opd || K.instansi || "") + " sesuai ketentuan peraturan perundang-undangan.",
        "Keputusan ini mulai berlaku pada tanggal ditetapkan, dengan ketentuan apabila di kemudian hari terdapat kekeliruan akan diadakan perbaikan sebagaimana mestinya.",
      ];
      const lampKepala = `<table class="tanpa-garis lampiran-kepala"><tr><td>Lampiran</td><td>:</td><td>Keputusan ${esc(judulKalimat(s.pejabatSk))}</td></tr><tr><td>Nomor</td><td>:</td><td>${esc(s.noSk || titik)}</td></tr>
        <tr><td>Tanggal</td><td>:</td><td>${esc(tglPanjang(s.tglSk))}</td></tr><tr><td>Tentang</td><td>:</td><td>${esc(judulKalimat(s.tentang))}</td></tr></table>`;
      const ttdSk = `<table class="ttd-surat tanpa-garis"><tr><td class="kosong-ttd"></td><td style="text-align:left">Ditetapkan di ${esc(kop.kota || "")}<br>pada tanggal ${esc(tglPanjang(s.tglSk))}<br><b>${esc(s.pejabatSk.replace(/ KABUPATEN .*$/, ""))},</b><div class="ruang-ttd"></div><b><u>${esc(kp.nama || titik)}</u></b><br>${kp.nip ? "NIP. " + esc(kp.nip) : "NIP. " + titik}</td></tr></table>`;
      return `<section class="lembar-cetak surat" data-nama="SK Pemegang">
          ${kopSurat()}
          <div class="judul-surat" style="text-decoration:none">KEPUTUSAN ${esc(s.pejabatSk)}</div>
          <div class="nomor">NOMOR: ${esc(s.noSk || titik)}</div>
          <div class="nomor">TENTANG</div>
          <div class="nomor"><b>${esc(s.tentang)}</b></div>
          <div class="nomor"><b>${esc(s.pejabatSk.replace(/ KABUPATEN .*$/, ""))},</b></div>
          <table class="tanpa-garis konsiderans">
            <tr><td>Menimbang</td><td>:</td><td><ol class="huruf">${baris(s.menimbang).map((x, i) => `<li><span>${HURUF[i]}.</span> ${esc(x)}</li>`).join("")}</ol></td></tr>
            <tr><td>Mengingat</td><td>:</td><td><ol>${baris(s.mengingat).map((x) => `<li>${esc(x)}</li>`).join("")}</ol></td></tr>
          </table>
          <div class="nomor" style="margin:10px 0"><b>MEMUTUSKAN:</b></div>
          <table class="tanpa-garis konsiderans">
            <tr><td>Menetapkan</td><td>:</td><td><b>KEPUTUSAN ${esc(s.pejabatSk)} TENTANG ${esc(s.tentang)}.</b></td></tr>
            ${diktum.map((x, i) => `<tr><td>${DIKTUM[i]}</td><td>:</td><td>${x}</td></tr>`).join("")}
          </table>
          ${ttdSk}
          ${baris(s.tembusan).length ? `<div class="tembusan">Tembusan:<ol>${baris(s.tembusan).map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>` : ""}
          ${kotakKet("sk")}
        </section>
        <section class="lembar-cetak surat" data-nama="Lampiran SK">
          ${lampKepala}
          <div class="judul-surat" style="text-decoration:none">DAFTAR PEMEGANG BARANG MILIK DAERAH<br>${esc(String(kop.opd || K.instansi || "").toUpperCase())}<br>TAHUN ANGGARAN ${K.tahun}</div>
          ${!list.length ? '<p class="kecil">Belum ada pemegang aktif.</p>' : ""}
          ${kend.length ? `<p><b>${lain.length ? "A. " : ""}Kendaraan Dinas</b></p>${tabelLamp(kend, true)}` : ""}
          ${lain.length ? `<p><b>${kend.length ? "B. " : ""}Laptop / Peralatan</b></p>${tabelLamp(lain, false)}` : ""}
          ${ttdSk}
        </section>`;
    }

    function gambarSk() {
      const s = nilaiSk();
      const f = (id, label, tipe) => `<label class="isian-sk"><span>${label}</span>${tipe === "area"
        ? `<textarea data-sk="${id}" rows="3"${bisaTulis ? "" : " readonly"}>${esc(s[id])}</textarea>`
        : `<input type="${tipe || "text"}" data-sk="${id}" value="${esc(s[id])}"${bisaTulis ? "" : " readonly"}>`}</label>`;
      return `
        <div class="kartu tak-cetak">
          <h2>Isian SK Tahun ${K.tahun}</h2>
          <div class="grid-sk">
            ${f("noSk", "Nomor SK")}
            ${f("tglSk", "Tanggal ditetapkan", "date")}
            <label class="isian-sk"><span>Cakupan lampiran</span><select data-sk="cakupan"${bisaTulis ? "" : " disabled"}>
              ${[["Semua", "Kendaraan dinas + laptop/peralatan"], ["Kendaraan", "Kendaraan dinas saja"], ["Laptop", "Laptop/peralatan saja"]].map(([v, l]) => `<option value="${v}"${s.cakupan === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
            ${f("pejabatSk", "Pejabat yang menetapkan (huruf besar)")}
          </div>
          ${f("tentang", "Tentang (huruf besar)")}
          ${f("menimbang", "Menimbang (satu butir per baris → a, b, …)", "area")}
          ${f("mengingat", "Mengingat (satu peraturan per baris → 1, 2, …)", "area")}
          ${f("tembusan", "Tembusan (satu per baris)", "area")}
          <div class="baris-alat" style="margin:8px 0 0">
            ${bisaTulis ? '<button class="tombol utama" data-simpan-sk>💾 Simpan isian SK</button><button class="tombol" data-sk-awal>↺ Isi bawaan</button>' : ""}
            <span class="dorong"></span>
            <button class="tombol" data-cetak>🖨 Cetak SK + Lampiran (F4)</button>
            <button class="tombol" data-word>⤓ Word</button>
          </div>
          <p class="kecil" style="margin:6px 0 0">Lampiran berisi semua pemegang yang <b>masih aktif</b>. Diktum dan pasal bisa disesuaikan di file Word hasil unduhan bila perlu.</p>
        </div>
        ${editorKet("sk")}
        ${dokumenSk()}`;
    }

    // ---------- Riwayat ----------
    function gambarRiwayat() {
      const rows = rekam.filter((r) => cocok([r.nama, r.nip, brg(r).nama, brg(r).merk, brg(r).noPolisi, r.noBast, r.status].join(" ")))
        .sort((a, b) => String(b.tglBast || "").localeCompare(String(a.tglBast || "")));
      return `
        <div class="baris-alat tak-cetak">
          <input type="search" class="cari" placeholder="Cari pegawai / barang / nomor BAST…" value="${esc(st.cari)}">
          <span class="dorong"></span>
          <button class="tombol" data-excel-riwayat>⤓ Excel</button>
        </div>
        <div class="kartu"><div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Pemegang</th><th>Barang</th><th>No. / Tgl BAST</th><th>Kelengkapan</th><th>Status</th><th>Pengembalian</th><th>Keterangan</th><th class="aksi"></th></tr></thead><tbody>
          ${rows.map((r, i) => { const b = brg(r); return `<tr><td>${i + 1}</td><td>${esc(r.nama)}${r.nip ? `<br><span class="kecil">NIP ${esc(r.nip)}</span>` : ""}</td>
            <td>${r.jenis === "Kendaraan" ? "🚗" : "💻"} ${esc(b.nama || "")}<br><span class="kecil">${esc([b.merk, identitas(b), b.kode, b.register && "Reg. " + b.register].filter(Boolean).join(" · "))}</span></td>
            <td>${esc(r.noBast || "-")}<br><span class="kecil">${esc(tglPanjang(r.tglBast))}</span></td><td>${esc(r.kelengkapan || "")}</td>
            <td>${r.status === "Aktif" ? '<span class="lencana">Aktif</span>' : '<span class="lencana" style="background:#eee;color:#555">Dikembalikan</span>'}</td>
            <td>${r.status === "Dikembalikan" ? esc(tglPanjang(r.tglKembali)) + (r.noBaKembali ? `<br><span class="kecil">${esc(r.noBaKembali)}</span>` : "") + (r.alasanKembali ? `<br><span class="kecil">${esc(r.alasanKembali)}</span>` : "") : ""}</td>
            <td>${esc(r.ket || "")}</td>
            <td class="aksi" style="white-space:nowrap">${bisaTulis ? `<button class="tombol kecil-btn" data-ubah-rekam="${esc(r.id)}">Ubah</button> <button class="tombol kecil-btn" data-hapus-rekam="${esc(r.id)}">Hapus</button>` : ""}</td></tr>`; }).join("") ||
            '<tr><td colspan="9" class="kosong">Belum ada riwayat serah terima.</td></tr>'}
        </tbody></table></div></div>`;
    }

    // ---------- aksi: tetapkan, kembalikan, ubah, hapus ----------
    const oleh = () => { const p = App.pengguna || {}; return (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""); };
    const pesanGagal = (e) => App.toast(/permission|insufficient/i.test(e.message || "") ? "Akun Anda tidak punya izin untuk menyimpan data ini." : "Gagal menyimpan: " + e.message, 7000);
    async function sinkronPemakai(b, nama) {
      if (!bisaKib || !b || (b.pemakai || "") === nama) return;
      const kini = new Date().toISOString();
      const d = Object.assign({}, b, { pemakai: nama, _oleh: oleh(), _waktu: kini });
      try { await App.db.simpanBanyak("kib_b", [d], { aksi: "Ubah", ket: "Pemakai → " + (nama || "(kosong)") }); }
      catch (e) { console.warn("Pemakai di KIB B tidak diperbarui:", e.message); }
    }

    async function tetapkan(idBarang) {
      const b = petaBarang()[idBarang];
      if (!b) return;
      if (aktifUntuk(b.id)) return App.toast("Barang ini sudah punya pemegang. Kembalikan dulu bila akan diganti.", 5000);
      const kend = App.adalahKendaraan(b);
      const h = await App.formDialog("Tetapkan pemegang: " + (b.nama || "barang"), [
        { id: "info", label: "Barang", tipe: "info", nilai: esc([b.nama, b.merk, identitas(b), b.kode, b.register && "Reg. " + b.register].filter(Boolean).join(" · ")) },
        { id: "pegawai", label: "Pegawai (dari Daftar Pegawai)", tipe: "pilih", nilai: "", pilihan: [{ nilai: "", label: pegawai.length ? "— pilih pegawai, atau isi manual di bawah —" : "(Daftar Pegawai masih kosong — isi manual di bawah)" }]
            .concat(pegawai.map((p) => ({ nilai: p.id, label: p.nama + (p.nip ? " — " + p.nip : "") + (p.jabatan ? " — " + p.jabatan : "") }))) },
        { id: "namaManual", label: "Nama (bila tidak ada di daftar)", nilai: b.pemakai && !pegawai.some((p) => p.nama === b.pemakai) ? b.pemakai : "" },
        { id: "nipManual", label: "NIP (bila tidak ada di daftar)" },
        { id: "jabatanManual", label: "Jabatan (bila tidak ada di daftar)" },
        { id: "noBast", label: "Nomor BAST", petunjuk: "Boleh dikosongkan dulu, diisi kemudian lewat Riwayat → Ubah" },
        { id: "tglBast", label: "Tanggal BAST", tipe: "date", nilai: hariIni() },
        { id: "kondisi", label: "Kondisi saat diserahkan", tipe: "pilih", pilihan: KONDISI, nilai: b.kondisi || "Baik" },
        { id: "kelengkapan", label: "Kelengkapan", nilai: kend ? "STNK, kunci" : "Charger/adaptor, tas", petunjuk: kend ? "Contoh: STNK, 2 kunci, buku servis" : "Contoh: charger, tas, mouse" },
        { id: "ket", label: "Keterangan (opsional)" },
      ], "Tetapkan");
      if (!h) return;
      const pg = pegawai.find((p) => p.id === h.pegawai);
      const nama = pg ? pg.nama : h.namaManual;
      if (!nama) return App.toast("Pilih pegawai atau isi nama pemegang.", 5000);
      const salinan = {};
      ["nama", "kode", "register", "merk", "ukuran", "tahun", "noPabrik", "noRangka", "noMesin", "noPolisi", "noBpkb", "kondisi", "harga"].forEach((k) => { if (b[k] != null) salinan[k] = b[k]; });
      const kini = new Date().toISOString();
      const d = {
        id: "serah_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        tipe: "serah", status: "Aktif", jenis: kend ? "Kendaraan" : "Laptop",
        barangId: b.id, barang: salinan,
        pegawaiId: pg ? pg.id : "", nama, nip: pg ? pg.nip || "" : h.nipManual, jabatan: pg ? pg.jabatan || "" : h.jabatanManual,
        pangkat: pg ? pg.pangkat || "" : "", golongan: pg ? pg.golongan || "" : "", bidang: pg ? pg.bidang || "" : "",
        noBast: h.noBast, tglBast: h.tglBast, kondisi: h.kondisi, kelengkapan: h.kelengkapan, ket: h.ket,
        _oleh: oleh(), _waktu: kini, _dibuatOleh: oleh(), _dibuatWaktu: kini,
      };
      try {
        await App.db.simpanBanyak(KOL, [d], { aksi: "Tetapkan pemegang", ket: nama + " ← " + [b.nama, identitas(b)].filter(Boolean).join(" ") });
        await sinkronPemakai(b, nama);
        App.toast("✅ " + nama + " ditetapkan sebagai pemegang.", 4000);
        await muat();
        gambar();
      } catch (e) { pesanGagal(e); }
    }

    async function kembalikan(id) {
      const r = rekam.find((x) => x.id === id);
      if (!r) return;
      const b = brg(r);
      const h = await App.formDialog("Pengembalian: " + r.nama, [
        { id: "info", label: "Barang", tipe: "info", nilai: esc([b.nama, b.merk, identitas(b)].filter(Boolean).join(" · ")) },
        { id: "tglKembali", label: "Tanggal pengembalian", tipe: "date", nilai: hariIni() },
        { id: "noBaKembali", label: "Nomor BA Pengembalian (opsional)" },
        { id: "alasanKembali", label: "Alasan", tipe: "pilih", pilihan: ["Mutasi / pindah tugas", "Pensiun", "Tidak lagi memerlukan", "Ditarik untuk pemegang lain", "Rusak", "Lainnya"], nilai: "Mutasi / pindah tugas" },
        { id: "kondisiKembali", label: "Kondisi saat dikembalikan", tipe: "pilih", pilihan: KONDISI, nilai: b.kondisi || "Baik" },
        { id: "ketKembali", label: "Keterangan / kelengkapan yang dikembalikan" },
      ], "Simpan pengembalian");
      if (!h) return;
      const d = Object.assign({}, r, h, { status: "Dikembalikan", _oleh: oleh(), _waktu: new Date().toISOString() });
      try {
        await App.db.simpanBanyak(KOL, [d], { aksi: "Pengembalian", ket: r.nama + " → " + [b.nama, identitas(b)].filter(Boolean).join(" ") });
        const kib = petaBarang()[r.barangId];
        if (kib && kib.pemakai === r.nama) await sinkronPemakai(kib, "");
        App.toast("Pengembalian tersimpan. BA Pengembalian bisa dicetak di tab BASTB.", 5000);
        await muat();
        gambar();
      } catch (e) { pesanGagal(e); }
    }

    async function ubahRekam(id) {
      const r = rekam.find((x) => x.id === id);
      if (!r) return;
      const isian = [
        { id: "nama", label: "Nama pemegang", nilai: r.nama },
        { id: "nip", label: "NIP", nilai: r.nip },
        { id: "pangkat", label: "Pangkat", nilai: r.pangkat },
        { id: "golongan", label: "Golongan", nilai: r.golongan },
        { id: "jabatan", label: "Jabatan", nilai: r.jabatan },
        { id: "noBast", label: "Nomor BAST", nilai: r.noBast },
        { id: "tglBast", label: "Tanggal BAST", tipe: "date", nilai: r.tglBast },
        { id: "kondisi", label: "Kondisi saat diserahkan", tipe: "pilih", pilihan: KONDISI, nilai: r.kondisi || "Baik" },
        { id: "kelengkapan", label: "Kelengkapan", nilai: r.kelengkapan },
        { id: "ket", label: "Keterangan", nilai: r.ket },
      ];
      if (r.status === "Dikembalikan") isian.push(
        { id: "tglKembali", label: "Tanggal pengembalian", tipe: "date", nilai: r.tglKembali },
        { id: "noBaKembali", label: "Nomor BA Pengembalian", nilai: r.noBaKembali },
        { id: "alasanKembali", label: "Alasan pengembalian", nilai: r.alasanKembali },
      );
      const h = await App.formDialog("Ubah serah terima: " + r.nama, isian);
      if (!h || !h.nama) return;
      try {
        await App.db.simpan(KOL, Object.assign({}, r, h));
        if (r.status === "Aktif" && h.nama !== r.nama) await sinkronPemakai(petaBarang()[r.barangId], h.nama);
        App.toast("Tersimpan.");
        await muat();
        gambar();
      } catch (e) { pesanGagal(e); }
    }

    async function hapusRekam(id) {
      const r = rekam.find((x) => x.id === id);
      if (!r || !confirm("Hapus catatan serah terima " + r.nama + " (" + (brg(r).nama || "") + ")?\n\nHanya untuk data yang salah input. Untuk pegawai yang mutasi/pensiun gunakan “Kembalikan” agar riwayatnya tetap ada.")) return;
      try {
        await App.db.hapus(KOL, id);
        const kib = petaBarang()[r.barangId];
        if (r.status === "Aktif" && kib && kib.pemakai === r.nama) await sinkronPemakai(kib, "");
        await muat();
        gambar();
      } catch (e) { pesanGagal(e); }
    }

    async function simpanCatatan(tab, teks) {
      const d = Object.assign({ id: "catatan", tipe: "pengaturan", isi: {} }, catatan, { judul: "Catatan/keterangan Pemegang Barang (" + tab + ")" });
      d.isi = Object.assign({}, d.isi || {}, { [tab]: teks });
      try { await App.db.simpan(KOL, d); App.toast("Catatan tersimpan."); await muat(); gambar(); }
      catch (e) { pesanGagal(e); }
    }

    async function simpanSk(nilai) {
      const d = Object.assign({}, sk, nilai, { id: "sk_" + K.tahun, tipe: "pengaturan", tahun: K.tahun, judul: "Isian SK Pemegang Barang TA " + K.tahun + (nilai.noSk ? " · " + nilai.noSk : "") });
      try { await App.db.simpan(KOL, d); App.toast("Isian SK tersimpan."); await muat(); gambar(); }
      catch (e) { pesanGagal(e); }
    }
    const bacaFormSk = () => Object.fromEntries([...el.querySelectorAll("[data-sk]")].map((x) => [x.dataset.sk, x.value.trim()]));

    // ---------- unduh Word (.doc, F4 tegak) ----------
    function keWord(nama) {
      const ls = [...el.querySelectorAll(".wadah .lembar-cetak")];
      if (!ls.length) return App.toast("Belum ada dokumen untuk diunduh.");
      const isi = ls.map((s) => {
        const c = s.cloneNode(true);
        c.querySelectorAll(".tak-cetak, .aksi, button, input, select, .pita, .label-mati").forEach((x) => x.remove());
        return c.innerHTML;
      }).join('<br clear="all" style="page-break-before:always;mso-break-type:page-break">');
      const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(nama)}</title>
        <style>@page Section1 { size: 21.5cm 33cm; margin: 2cm 2cm 2cm 2.5cm; } div.Section1 { page: Section1; }
        body { font-family: Arial, sans-serif; font-size: 11pt; line-height: 1.4; }
        .kop-surat { text-align: center; border-bottom: 3px double #000; padding-bottom: 4pt; margin-bottom: 10pt; } .k1 { font-size: 13pt; font-weight: bold; } .k2 { font-size: 14pt; font-weight: bold; } .k3 { font-size: 9pt; }
        .judul-surat { text-align: center; font-weight: bold; text-decoration: underline; margin-top: 6pt; } .nomor { text-align: center; margin-bottom: 4pt; }
        table { border-collapse: collapse; } .tabel-surat { width: 100%; } .tabel-surat th, .tabel-surat td { border: 1px solid #000; padding: 2pt 4pt; font-size: 9.5pt; vertical-align: top; } .tabel-surat th { background: #eee; }
        .tanpa-garis td { border: none; padding: 1pt 4pt 1pt 0; vertical-align: top; } .ttd-surat { width: 100%; margin-top: 14pt; } .ttd-surat td { text-align: center; width: 50%; }
        .ruang-ttd { height: 60pt; } .ket-surat { border: 1px dashed #777; padding: 4pt 6pt; font-size: 9pt; margin-top: 10pt; } .tembusan { font-size: 10pt; margin-top: 12pt; }
        .pihak { margin-left: 0; } .pihak > span { display: none; } .ctk-judul { text-align: center; font-weight: bold; }
        .ctk-tabel { width: 100%; } .ctk-tabel th, .ctk-tabel td { border: 1px solid #000; padding: 2pt 4pt; font-size: 9pt; } .tengah { text-align: center; } .angka { text-align: right; }
        ol { margin-top: 2pt; margin-bottom: 4pt; } ol.huruf { list-style: none; padding-left: 0; }</style></head>
        <body><div class="Section1">${isi}</div></body></html>`;
      const blob = new Blob(["﻿", html], { type: "application/msword" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nama.replace(/[\\/:*?"<>|]/g, " ").trim() + ".doc";
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    const namaDokumen = () => st.tab === "sk" ? "SK Pemegang Barang TA " + K.tahun
      : st.jenisDok === "kolektif" ? "BASTB kolektif " + (st.tglKolektif || hariIni())
      : st.jenisDok === "kembali" ? "BA Pengembalian Barang " + hariIni() : "BASTB perorangan " + hariIni();

    // ---------- kerangka halaman ----------
    function gambar() {
      document.getElementById("kop-cetak").innerHTML = "";
      el.querySelectorAll("[data-tab]").forEach((t) => t.classList.toggle("utama", t.dataset.tab === st.tab));
      const tegak = st.tab === "dokumen" || st.tab === "sk";
      el.querySelector(".gaya-halaman").textContent = tegak ? "@page { size: 215mm 330mm; margin: 12mm 15mm 12mm 20mm; }" : "@page { size: 330mm 215mm; margin: 10mm; }";
      const w = el.querySelector(".wadah");
      w.innerHTML = st.tab === "dokumen" ? gambarDokumen() : st.tab === "sk" ? gambarSk() : st.tab === "riwayat" ? gambarRiwayat() : gambarDaftar(st.tab);
      if (!bisaTulis) w.insertAdjacentHTML("afterbegin", '<div class="pita">Anda hanya bisa melihat. Penetapan pemegang dilakukan oleh Admin atau Operator Aset.</div>');
    }

    el.innerHTML = `
      <style class="gaya-halaman"></style>
      <style>
        .tab-pemegang { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
        .surat { font-family: Arial, sans-serif; font-size: 13px; line-height: 1.5; max-width: 860px; margin-left: auto; margin-right: auto; }
        .surat p { margin: 6px 0; text-align: justify; }
        .kop-surat { text-align: center; border-bottom: 3px double #000; padding-bottom: 6px; margin-bottom: 12px; }
        .kop-surat .k1 { font-size: 15px; font-weight: bold; } .kop-surat .k2 { font-size: 16px; font-weight: bold; } .kop-surat .k3 { font-size: 11px; }
        .judul-surat { text-align: center; font-weight: bold; text-decoration: underline; margin-top: 6px; }
        .surat .nomor { text-align: center; margin-bottom: 4px; }
        .surat table.tanpa-garis, .lembar-cetak table.tanpa-garis { width: auto; background: transparent; }
        .tanpa-garis td { border: 0 !important; padding: 1px 6px 1px 0; vertical-align: top; font-size: inherit; background: transparent !important; }
        .pihak { display: flex; gap: 8px; margin: 4px 0 6px 4px; }
        .tabel-surat { width: 100%; border-collapse: collapse; margin: 6px 0 8px; }
        .tabel-surat th, .tabel-surat td { border: 1px solid #000; padding: 3px 5px; font-size: 11.5px; text-transform: none; letter-spacing: 0; color: #000; vertical-align: top; }
        .tabel-surat th { background: #f1f3f5; text-align: center; vertical-align: middle; white-space: normal; }
        .surat ol { margin: 4px 0 8px 20px; padding: 0; } .surat ol li { margin: 2px 0; text-align: justify; }
        .surat ol.huruf { list-style: none; margin-left: 0; } .surat ol.huruf li { display: flex; gap: 6px; }
        .konsiderans { margin-top: 6px; } .konsiderans td:first-child { white-space: nowrap; width: 90px; } .konsiderans td:nth-child(2) { width: 10px; }
        .ttd-surat { width: 100% !important; margin-top: 16px; break-inside: avoid; page-break-inside: avoid; }
        .ttd-surat td { text-align: center; width: 50%; }
        .ttd-surat td.kosong-ttd { width: 25%; }
        .daftar-ttd td.kosong-ttd { width: 20%; }
        .ruang-ttd { height: 64px; }
        .lampiran-kepala { margin-left: auto !important; font-size: 12px; margin-bottom: 10px; }
        .tembusan { font-size: 12px; margin-top: 14px; } .tembusan ol { margin-top: 2px; }
        .ket-surat { border: 1px dashed #888; border-radius: 4px; padding: 6px 8px; font-size: 11px; margin-top: 12px; line-height: 1.45; }
        .ket-opsional.mati { opacity: .5; } .label-mati { display: none; color: var(--bahaya); font-style: italic; } .mati .label-mati { display: inline; }
        .grid-sk { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px 14px; }
        .isian-sk { display: flex; flex-direction: column; gap: 3px; font-size: 12px; margin-bottom: 8px; }
        .isian-sk textarea, .isian-sk input, .isian-sk select { width: 100%; font: inherit; font-size: 13px; }
        @media print {
          .surat { max-width: none; font-size: 10.5pt; line-height: 1.27; }
          .surat p, .surat ol li { font-size: 10.5pt; margin: 3px 0; }
          .surat ol { margin: 2px 0 4px 18px; }
          .kop-surat { margin-bottom: 8px; }
          .surat table.tanpa-garis { font-size: inherit !important; }
          .tabel-surat { margin: 4px 0 6px; }
          .tabel-surat th, .tabel-surat td { border: 1px solid #000 !important; font-size: 9pt; padding: 2px 4px; }
          .tabel-surat td { overflow-wrap: break-word; }
          .tanpa-garis td { border: 0 !important; padding: 0 6px 0 0 !important; font-size: inherit !important; }
          .pihak { margin: 2px 0 4px 4px; }
          .ttd-surat { margin-top: 8px; }
          .ttd-surat td { border: 0 !important; font-size: 10.5pt; }
          .ruang-ttd { height: 48px; }
          .lembar-cetak:not(.surat) .ttd-surat td { font-size: 10pt; }
          .ket-surat { font-size: 8pt; padding: 4px 6px; margin-top: 8px; line-height: 1.3; break-inside: avoid; page-break-inside: avoid; }
        }
      </style>
      <h1>Pemegang Barang</h1>
      <p class="ket">Laptop/notebook dan kendaraan dinas yang melekat pada pegawai: tetapkan pemegang, cetak <b>BASTB</b> (perorangan atau kolektif),
        <b>BA Pengembalian</b>, dan <b>SK Pemegang</b> — semua F4. Kendaraan dinas tidak masuk KIR.</p>
      <div class="tab-pemegang tak-cetak">${TAB.map(([t, l]) => `<button type="button" class="tombol" data-tab="${t}">${l}</button>`).join("")}</div>
      <div class="wadah"></div>`;

    el.querySelector(".tab-pemegang").onclick = (e) => {
      const t = e.target.closest("[data-tab]");
      if (!t) return;
      st.tab = t.dataset.tab;
      st.cari = "";
      simpanLokal("tab", st.tab);
      gambar();
    };
    const w = el.querySelector(".wadah");
    w.addEventListener("click", (e) => {
      const t = e.target.closest("button, [data-simpan-ket]");
      if (!t || t.disabled) return;
      const ds = t.dataset;
      if (ds.tetapkan) tetapkan(ds.tetapkan);
      else if (ds.kembali) kembalikan(ds.kembali);
      else if (ds.bast) { st.tab = "dokumen"; st.jenisDok = "perorangan"; st.cari = ""; st.pilihDok = new Set([ds.bast]); simpanLokal("tab", st.tab); gambar(); window.scrollTo(0, 0); }
      else if (ds.ubahRekam) ubahRekam(ds.ubahRekam);
      else if (ds.hapusRekam) hapusRekam(ds.hapusRekam);
      else if (t.hasAttribute("data-cetak")) window.print();
      else if (t.hasAttribute("data-word")) keWord(namaDokumen());
      else if (t.hasAttribute("data-pdf")) App.unduh("pdf", w, (st.tab === "kendaraan" ? "Daftar Kendaraan Dinas" : "Daftar Laptop dan Pemegang") + " TA " + K.tahun);
      else if (t.hasAttribute("data-excel")) App.unduh("excel", w, (st.tab === "kendaraan" ? "Daftar Kendaraan Dinas" : "Daftar Laptop dan Pemegang") + " TA " + K.tahun);
      else if (ds.simpanKet) simpanCatatan(ds.simpanKet, w.querySelector(".isi-ket").value);
      else if (ds.ketAwal) { w.querySelector(".isi-ket").value = CATATAN_AWAL[ds.ketAwal] || ""; }
      else if (t.hasAttribute("data-simpan-sk")) simpanSk(bacaFormSk());
      else if (t.hasAttribute("data-sk-awal")) { if (confirm("Kembalikan isian SK ke teks bawaan? (Nomor & tanggal tetap)")) { const a = SK_AWAL(), f = bacaFormSk(); simpanSk(Object.assign(a, { noSk: f.noSk, tglSk: f.tglSk })); } }
      else if (t.hasAttribute("data-excel-riwayat")) {
        App.keExcel("Riwayat Pemegang Barang " + K.namaAplikasi + ".xlsx", [{
          nama: "Riwayat",
          baris: [["No", "Jenis", "Nama pemegang", "NIP", "Jabatan", "Nama barang", "Merk / Type", "No. Polisi / No. Seri", "Kode barang", "Register", "No. BAST", "Tgl BAST", "Kelengkapan", "Status", "Tgl kembali", "No. BA kembali", "Alasan", "Keterangan"]]
            .concat(rekam.map((r, i) => { const b = brg(r); return [i + 1, r.jenis, r.nama, r.nip || "", r.jabatan || "", b.nama || "", b.merk || "", identitas(b), b.kode || "", b.register || "", r.noBast || "", r.tglBast || "", r.kelengkapan || "", r.status, r.tglKembali || "", r.noBaKembali || "", r.alasanKembali || "", r.ket || ""]; })),
          lebar: [5, 11, 28, 20, 26, 26, 22, 18, 20, 8, 22, 12, 22, 13, 12, 22, 22, 30],
        }]).catch((x) => App.toast("Gagal ekspor: " + x.message, 6000));
      }
    });
    w.addEventListener("input", (e) => {
      const t = e.target;
      if (t.classList.contains("cari")) {
        st.cari = t.value;
        const pos = t.selectionStart;
        gambar();
        const baru = w.querySelector(".cari");
        if (baru) { baru.focus(); try { baru.setSelectionRange(pos, pos); } catch (x) {} }
      } else if (t.classList.contains("no-kolektif")) {
        st.noKolektif = t.value;
        gambarUlangDok();
      }
    });
    // perbarui dokumen tanpa mengganggu kursor di kotak isian
    function gambarUlangDok() {
      const aktif = document.activeElement, cls = aktif && aktif.className, pos = aktif && aktif.selectionStart;
      gambar();
      const baru = cls ? w.querySelector("." + String(cls).split(" ")[0]) : null;
      if (baru && baru.tagName === "INPUT") { baru.focus(); try { baru.setSelectionRange(pos, pos); } catch (x) {} }
    }
    w.addEventListener("change", (e) => {
      const t = e.target;
      if (t.classList.contains("semua-alat")) { st.semuaAlat = t.checked; gambar(); }
      else if (t.classList.contains("cetak-ket")) { simpanLokal("cetakket_" + t.dataset.tab, t.checked); gambar(); }
      else if (t.classList.contains("jenis-dok")) { st.jenisDok = t.value; st.pilihDok = new Set(); gambar(); }
      else if (t.classList.contains("tgl-kolektif")) { st.tglKolektif = t.value; gambar(); }
      else if (t.classList.contains("pilih-dok")) { if (t.checked) st.pilihDok.add(t.value); else st.pilihDok.delete(t.value); gambar(); }
      else if (t.classList.contains("pilih-semua-dok")) {
        w.querySelectorAll(".pilih-dok").forEach((x) => { if (t.checked) st.pilihDok.add(x.value); else st.pilihDok.delete(x.value); });
        gambar();
      }
      else if (t.matches("[data-sk]") && st.tab === "sk") {
        // pratinjau langsung (belum disimpan): pakai nilai form sementara
        const simpanan = sk;
        sk = Object.assign({}, sk, bacaFormSk());
        const pos = w.scrollTop;
        w.querySelectorAll(".lembar-cetak").forEach((x) => x.remove());
        w.insertAdjacentHTML("beforeend", dokumenSk());
        sk = simpanan;   // isian tetap di form; baru tersimpan setelah "Simpan isian SK"
        w.scrollTop = pos;
      }
    });
    gambar();
  },
});
