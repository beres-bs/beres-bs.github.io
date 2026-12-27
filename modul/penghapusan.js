/* Modul: Penghapusan Barang
   Tab 1 Calon         : semua barang Rusak Berat di KIB B, C, D, E (dengan tempat, pemegang, keterangan) → dicentang → jadi usulan
   Tab 2 Usulan        : usulan per surat; surat berkop (Word & cetak F4) + surat pernyataan + lampiran + foto
   Tab 3 Proses        : Draf → Diusulkan → Disetujui Bupati → Dilelang / Dimusnahkan → SK terbit (nomor & tanggal tiap tahap)
   Tab 4 Sudah dihapus : arsip barang yang SK penghapusannya sudah terbit
   Data: koleksi "penghapusan", satu dokumen = satu usulan; daftar barangnya SALINAN data saat diusulkan
   (tetap ada walaupun barangnya sudah keluar dari KIB). Menu ini tidak pernah menghapus data KIB.
   Dasar: Permendagri 19/2016 jo. 7/2024 — Ps 356 (usul jual), Ps 424 (usul musnah), Ps 357 (2) & 427 (3):
   usul PENGHAPUSAN diajukan setelah barang dijual / dimusnahkan. */
App.daftarModul({
  id: "penghapusan",
  judul: "Penghapusan Barang",
  ikon: "🗑️",
  koleksi: ["penghapusan"],
  async tampil(el) {
    const K = App.K, kop = K.kop || {}, e = App.esc, KOL = "penghapusan";
    let OPD = kop.opd || K.instansi || "";   // nama dinas menurut tanggal surat
    const KAB = kop.kabupaten || "", TITIK = "........................";
    const bisaTulis = App.bolehTulis("penghapusan");
    const SUMBER = [["kib_b", "kib-b", "KIB B"], ["kib_c", "kib-c", "KIB C"], ["kib_d", "kib-d", "KIB D"], ["kib_e", "kib-e", "KIB E"]];
    const ATURAN = "Peraturan Menteri Dalam Negeri Nomor 19 Tahun 2016 tentang Pedoman Pengelolaan Barang Milik Daerah sebagaimana telah diubah dengan Peraturan Menteri Dalam Negeri Nomor 7 Tahun 2024";
    const TAHAP = (u) => ["Draf", "Diusulkan", "Disetujui Bupati", u && u.jenis === "musnah" ? "Dimusnahkan" : "Dijual / dilelang", "SK terbit"];
    const JENIS = {
      jual: { label: "Dijual / dilelang", pilih: "Dijual / dilelang (barang masih ada nilainya)", hal: "Usulan Penjualan Barang Milik Daerah", judul: "DIUSULKAN UNTUK DIJUAL",
        alasan: "Aspek teknis: barang dalam kondisi rusak berat dan tidak digunakan lagi untuk penyelenggaraan tugas dan fungsi;\nAspek ekonomis: biaya perbaikan dan pemeliharaan tidak sebanding dengan manfaatnya, sehingga lebih menguntungkan bagi daerah apabila dijual;\nAspek yuridis: barang tercatat dalam Daftar Barang Pengguna dan tidak dalam sengketa." },
      musnah: { label: "Dimusnahkan", pilih: "Dimusnahkan (tidak bisa dipakai / dijual lagi)", hal: "Permohonan Pemusnahan Barang Milik Daerah", judul: "DIUSULKAN UNTUK DIMUSNAHKAN",
        alasan: "Barang dalam kondisi rusak berat dan tidak dapat digunakan lagi;\nBarang tidak dapat dimanfaatkan oleh pihak lain;\nBarang tidak dapat dipindahtangankan karena sudah tidak mempunyai nilai ekonomis." },
    };
    const TEMBUSAN = "Inspektur Kabupaten " + KAB + "\nKepala Badan Keuangan Daerah Kabupaten " + KAB;
    const hariIni = App.tglAcuan ? App.tglAcuan() : App.isoLokal();
    const tglPanjang = (iso) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "");
    const barisTeks = (s) => String(s || "").split(/\n/).map((x) => x.trim()).filter(Boolean);
    const terbilang = (n) => {
      const A = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
      const t = (x) => x < 12 ? A[x] : x < 20 ? t(x - 10) + " belas" : x < 100 ? t(Math.floor(x / 10)) + " puluh " + t(x % 10) : x < 200 ? "seratus " + t(x - 100)
        : x < 1000 ? t(Math.floor(x / 100)) + " ratus " + t(x % 100) : x < 2000 ? "seribu " + t(x - 1000) : x < 1e6 ? t(Math.floor(x / 1000)) + " ribu " + t(x % 1000) : String(x);
      return t(n).replace(/\s+/g, " ").trim() || "nol";
    };

    // ---------- data ----------
    let usulan = [], barang = [], pejabat = [], petaFoto = {}, gagalMuat = [];
    async function muat() {
      const aman = async (k) => { try { return await App.db.semua(k); } catch (x) { console.warn(k, x); gagalMuat.push(k); return []; } };
      gagalMuat = [];
      const [us, pj, rg, pg, sm, ...kib] = await Promise.all([KOL, "penandatangan", "ruangan", "pegawai", "pemegang"].concat(SUMBER.map((s) => s[0])).map(aman));
      usulan = us.sort((a, b) => String(b.tglSurat || "").localeCompare(String(a.tglSurat || "")) || String(b._dibuatWaktu || "").localeCompare(String(a._dibuatWaktu || "")));
      pejabat = pj;
      petaFoto = App.foto ? await App.foto.peta() : {};
      const ruang = Object.fromEntries(rg.map((r) => [r.id, r])), labelR = (r) => (r.kode ? r.kode + " · " : "") + r.nama;
      // pemegang aktif (nama terbaru dari Daftar Pegawai) & ruangan bidangnya — aturan sama dengan KIR
      const pgId = Object.fromEntries(pg.map((p) => [p.id, p])), pegang = {};
      sm.filter((r) => r.tipe === "serah" && r.status === "Aktif" && r.barangId).forEach((r) => {
        const p = r.pegawaiId && pgId[r.pegawaiId], bidang = (p && p.bidang) || r.bidang || "";
        const rb = App.ruangPemegang(rg, bidang, (p && p.jabatan) || r.jabatan, p && p.ruangKerja);
        pegang[r.barangId] = { nama: (p && p.nama) || r.nama || "", ruang: rb ? rb.id : "" };
      });
      barang = [];
      kib.forEach((rows, i) => rows.forEach((b) => {
        const [kol, modul, sumber] = SUMBER[i], kend = kol === "kib_b" && App.adalahKendaraan(b), p = pegang[b.id];
        const idR = p && p.ruang && !b.ruanganManual ? p.ruang : b.ruangan;
        const ee = kol === "kib_e";
        barang.push({
          kunci: kol + "|" + b.id, kol, id: b.id, modul, sumber, kend, asli: b,
          kode: b.kode || "", register: b.register || "", nama: b.nama || "", merk: (ee ? b.judul : b.merk || b.konstruksi) || "",
          seri: [b.noPolisi, ee ? b.spesifikasi : b.noPabrik].filter(Boolean).join(" / "), tahun: b.tahun || "",
          jumlah: ee ? Number(b.jumlah) || 1 : 1, harga: Number(b.harga) || 0, kondisi: b.kondisi || "",
          tempat: ruang[idR] ? labelR(ruang[idR]) : b.letak || (kend ? "Kendaraan dinas" : kol === "kib_b" || ee ? "Belum ditempatkan" : ""),
          pemegang: (p && p.nama) || b.pemakai || "", ketKib: String(b.ket || "").trim(), ketTambah: String(b.ketKir || "").trim(),
        });
      }));
      barang.sort((a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true }) || String(a.register).localeCompare(String(b.register), "id", { numeric: true }));
    }
    await muat();
    const salinan = (b) => { const o = {}; ["kunci", "kol", "id", "sumber", "kend", "kode", "register", "nama", "merk", "seri", "tahun", "jumlah", "harga", "kondisi", "tempat", "pemegang", "ketKib", "ketTambah"].forEach((k) => (o[k] = b[k])); return o; };
    // usulan lama (sebelum dipisah) hanya punya "ket" gabungan → dianggap keterangan KIB
    const kKib = (d) => d.ketKib != null ? d.ketKib : d.ket || "";
    const kTambah = (d) => d.ketTambah || "";
    const terpakai = (kecuali) => { const p = {}; usulan.forEach((u) => { if (!u.batal && u.id !== kecuali) (u.daftar || []).forEach((d) => (p[d.kunci] = u)); }); return p; };
    const rusak = () => barang.filter((b) => b.kondisi === "Rusak Berat");
    const namaUsulan = (u) => u.noSurat ? "No. " + u.noSurat : u.judul || "Usulan tanpa nomor";
    const jml = (u) => (u.daftar || []).reduce((s, d) => s + (Number(d.jumlah) || 1), 0), nilai = (u) => (u.daftar || []).reduce((s, d) => s + (Number(d.harga) || 0), 0);
    const pejabatPada = (peran, tgl) => App.versiPada(pejabat, tgl || hariIni).find((x) => x.aktif !== "Tidak aktif" && peran.includes(x.peran)) || {};
    const cariUsulan = (id) => usulan.find((u) => u.id === id);

    let tab = "calon", buka = "", suratKe = 1, sertakanFoto = false;
    try { tab = sessionStorage.getItem("hapus_tab") || "calon"; } catch (x) {}
    const pilihan = new Set(), saring = { cari: "", sumber: "", tempat: "" };

    // ---------- Tab 1: Calon ----------
    // [judul, lebar %, 1 = tampil di layar saja, tidak dicetak]. Tempat & Pemegang tidak pernah dicetak; Keterangan sesuai pilihan.
    const awalKet = localStorage.getItem("beres_hps_cetak_ket") !== "0";
    const cetak = { kib: (localStorage.getItem("beres_hps_cetak_ketkib") || (awalKet ? "1" : "0")) === "1", tambah: (localStorage.getItem("beres_hps_cetak_kettambah") || (awalKet ? "1" : "0")) === "1" };
    const tdKib = () => cetak.kib ? "" : ' class="tak-cetak"', tdTambah = () => cetak.tambah ? "" : ' class="tak-cetak"';
    const selKet = (d) => `<td${tdKib()}>${e(kKib(d))}</td><td${tdTambah()}>${e(kTambah(d))}</td>`;
    const pilihKet = () => `<span class="kecil" title="Kolom Tempat dan Pemegang tidak pernah ikut dicetak">Ikut dicetak: <label><input type="checkbox" class="cetak-ket" data-ket="kib"${cetak.kib ? " checked" : ""}> Keterangan (KIB)</label> <label><input type="checkbox" class="cetak-ket" data-ket="tambah"${cetak.tambah ? " checked" : ""}> Keterangan Tambahan</label></span>`;
    const KOLOM = () => [["No", 3], ["Kode Barang", 10], ["Register", 5], ["Nama Barang", 14], ["Merk / Type", 9], ["No. Polisi / No. Seri", 9], ["Tahun", 4], ["Jumlah", 4], ["Harga Perolehan (Rp)", 9], ["Kondisi", 7], ["Tempat", 12, 1], ["Pemegang", 9, 1], ["Keterangan (KIB)", 13, cetak.kib ? 0 : 1], ["Keterangan Tambahan", 13, cetak.tambah ? 0 : 1]];
    const selBarang = (d) => `<td class="kecil">${e(d.kode)}</td><td class="tengah">${e(d.register)}</td><td>${e(d.nama)}</td><td>${e(d.merk)}</td><td>${e(d.seri)}</td><td class="tengah">${e(d.tahun)}</td><td class="angka">${App.rp(d.jumlah)}</td><td class="angka">${App.rp(d.harga)}</td>`;
    const kepalaDok = (judul) => `<div class="ctk-judul">${judul}</div><table class="ctk-info"><tbody>
        <tr><td>Kabupaten</td><td>: ${e(KAB)}</td></tr><tr><td>Nama Perangkat Daerah</td><td>: ${e(OPD)}</td></tr><tr><td>Keadaan per</td><td>: ${e(tglPanjang(hariIni))}</td></tr></tbody></table>`;
    const ttdDok = () => {
      const k = pejabatPada(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"]), p = pejabatPada(["Pengurus Barang"]);
      const t = (atas, jab, o) => `<div class="ttd-kol"><div>${atas}</div><div>${e(jab)}</div><div class="ttd-ruang"></div><div class="ttd-nama">${e(o.nama || "(..................................)")}</div><div>NIP. ${e(o.nip || "..................................")}</div></div>`;
      return `<div class="ttd ctk-ttd">${t("Mengetahui,", k.jabatan || "Kepala OPD", k)}<div class="ttd-kol"></div>${t(e(kop.kota || "") + ", " + e(tglPanjang(hariIni)), p.jabatan || "Pengurus Barang Pengguna", p)}</div>`;
    };
    const TC = ' class="tak-cetak"';   // sel layar saja (kolom Pemegang): tidak ikut cetak / PDF / Excel / Word
    const lebarCetak = (kolom) => kolom.filter((k) => !k[2]).map((k) => k[1]).join(",");
    const kepalaTabel = (kolom, aksiKiri, aksiKanan) => { let n = 0; return `<thead><tr>${aksiKiri ? `<th class="aksi">${aksiKiri}</th>` : ""}${kolom.map((k) => `<th${k[2] ? TC : ""} style="width:${k[1]}%">${k[0]}</th>`).join("")}${aksiKanan ? '<th class="aksi"></th>' : ""}</tr>
        <tr class="ctk-nomor">${aksiKiri ? '<th class="aksi"></th>' : ""}${kolom.map((k) => k[2] ? `<th${TC}></th>` : `<th>${++n}</th>`).join("")}${aksiKanan ? '<th class="aksi"></th>' : ""}</tr></thead>`; };

    function gambarCalon() {
      const dipakai = terpakai(), semua = rusak(), calon = semua.filter((b) => !dipakai[b.kunci]), diusul = semua.length - calon.length;
      [...pilihan].forEach((k) => { if (!calon.some((b) => b.kunci === k)) pilihan.delete(k); });
      const tempat = [...new Set(calon.map((b) => b.tempat).filter(Boolean))].sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
      if (saring.tempat && !tempat.includes(saring.tempat)) saring.tempat = "";
      const opsi = (arr, v) => arr.map(([a, l]) => `<option value="${e(a)}"${a === v ? " selected" : ""}>${e(l)}</option>`).join("");
      const tb = calon.map((b) => {
        const nf = petaFoto[b.id] || 0;
        return `<tr data-kunci="${e(b.kunci)}" data-jenis="${b.kend ? "kend" : b.kol}" data-tempat="${e(b.tempat)}" data-j="${b.jumlah}" data-h="${b.harga}" data-cari="${e([b.kode, b.register, b.nama, b.merk, b.seri, b.tahun, b.tempat, b.pemegang, b.ketKib, b.ketTambah].join(" ").toLowerCase())}">
          <td class="aksi tengah"><input type="checkbox" class="pilih-calon" aria-label="Pilih ${e(b.nama)}"${pilihan.has(b.kunci) ? " checked" : ""}></td>
          <td class="tengah no"></td>${selBarang(b)}<td class="tengah">${e(b.kondisi)}</td><td${TC}>${e(b.tempat)}</td><td${TC}>${e(b.pemegang)}</td>${selKet(b)}
          <td class="aksi">${App.foto ? `<button type="button" class="tombol kecil-btn tombol-foto${nf ? " ada" : ""}" data-foto="${e(b.kunci)}" title="${nf ? nf + " foto" : "Belum ada foto"}">📷${nf ? " " + nf : ""}</button> ` : ""}${App.bolehTulis(b.modul) ? `<button type="button" class="tombol kecil-btn" data-ubah-barang="${e(b.kunci)}">Ubah</button>` : ""}</td></tr>`;
      }).join("") || `<tr><td class="aksi"></td><td colspan="14" class="kosong">${diusul ? "Semua barang Rusak Berat sudah masuk usulan (lihat tab Usulan)." : "Tidak ada barang berkondisi Rusak Berat di KIB B, C, D, dan E."}</td><td class="aksi"></td></tr>`;
      return `
        <div class="kartu tak-cetak">
          <div class="baris-alat" style="margin:0">
            <input type="search" class="saring-cari" placeholder="🔍 Cari nama, kode, pemegang, keterangan…" value="${e(saring.cari)}" style="min-width:230px;flex:1">
            <label class="kecil">Jenis <select class="saring-sumber">${opsi([["", "Semua KIB"], ["kib_b", "KIB B (selain kendaraan)"], ["kend", "Kendaraan dinas"], ["kib_c", "KIB C (gedung)"], ["kib_d", "KIB D (jalan/jaringan)"], ["kib_e", "KIB E"]], saring.sumber)}</select></label>
            <label class="kecil">Tempat <select class="saring-tempat">${opsi([["", "Semua tempat"]].concat(tempat.map((t) => [t, t])), saring.tempat)}</select></label>
            <button type="button" class="tombol kecil-btn" data-centang="1">☑ Centang semua</button>
            <button type="button" class="tombol kecil-btn" data-centang="0">☐ Kosongkan</button>
          </div>
          <div class="baris-alat" style="margin:8px 0 0">
            ${bisaTulis ? '<button type="button" class="tombol utama" data-buat-usulan disabled>＋ Buat usulan</button>' : ""}
            <button type="button" class="tombol" data-cetak>🖨 Cetak daftar</button><button type="button" class="tombol" data-pdf>⤓ PDF</button><button type="button" class="tombol" data-excel>⤓ Excel</button>
            ${pilihKet()}<span class="kecil hitung-calon"></span>
          </div>
          <p class="kecil" style="margin:6px 0 0">Daftar ini otomatis dari kondisi <b>Rusak Berat</b> di KIB.${diusul ? ` <b>${App.rp(diusul)} barang</b> lain sudah masuk usulan, jadi tidak tampil lagi di sini.` : ""}</p>
        </div>
        <section class="lembar-cetak" data-nama="Rusak Berat" data-label="Daftar Barang Rusak Berat">
          ${kepalaDok("DAFTAR BARANG MILIK DAERAH KONDISI RUSAK BERAT<br>CALON USULAN PENGHAPUSAN")}
          <div class="tabel-bungkus"><table class="ctk-tabel tabel-calon" data-lebar="${lebarCetak(KOLOM())}">${kepalaTabel(KOLOM(), "Pilih", true)}<tbody>${tb}
            <tr class="ctk-tebal ctk-jumlah"><td class="aksi"></td><td></td><td colspan="6" class="tengah">JUMLAH</td><td class="angka tot-j"></td><td class="angka tot-h"></td><td></td><td${TC}></td><td${TC}></td><td${tdKib()}></td><td${tdTambah()}></td><td class="aksi"></td></tr></tbody></table></div>
          ${ttdDok()}
        </section>`;
    }
    // saringan & centang tanpa menggambar ulang. Ada yang dicentang → hanya itu yang dicetak; tidak ada → semua yang tampil.
    function terapkanCalon() {
      const t = el.querySelector(".tabel-calon"); if (!t) return;
      const kata = saring.cari.toLowerCase().split(/\s+/).filter(Boolean), baris = [...t.querySelectorAll("tr[data-kunci]")];
      baris.forEach((r) => { const d = r.dataset; r.style.display = kata.every((k) => d.cari.includes(k)) && (!saring.sumber || d.jenis === saring.sumber) && (!saring.tempat || d.tempat === saring.tempat) ? "" : "none"; });
      const tampil = baris.filter((r) => r.style.display !== "none"), adaPilih = tampil.some((r) => pilihan.has(r.dataset.kunci));
      let n = 0, j = 0, h = 0;
      tampil.forEach((r) => {
        const ikut = !adaPilih || pilihan.has(r.dataset.kunci);
        r.classList.toggle("tak-cetak", !ikut);
        if (ikut) { n++; j += Number(r.dataset.j); h += Number(r.dataset.h); }
        r.querySelector("td.no").textContent = ikut ? n : "–";
      });
      t.querySelector(".tot-j").textContent = App.rp(j); t.querySelector(".tot-h").textContent = App.rp(h);
      const luar = pilihan.size - tampil.filter((r) => pilihan.has(r.dataset.kunci)).length;
      el.querySelector(".hitung-calon").innerHTML = pilihan.size ? `<b>${App.rp(pilihan.size)} barang dicentang</b>${luar ? ` (${App.rp(luar)} tersembunyi oleh saringan)` : ""}` : `${App.rp(tampil.length)} barang, nilai perolehan Rp ${App.rp(h)}`;
      const b = el.querySelector("[data-buat-usulan]");
      if (b) { b.disabled = !pilihan.size; b.textContent = pilihan.size ? `＋ Buat usulan dari ${App.rp(pilihan.size)} barang` : "＋ Buat usulan (centang dulu barangnya)"; }
    }
    async function buatUsulan() {
      const kunci = [...pilihan], draf = usulan.filter((u) => !u.batal && !u.tahap);
      const isian = [];
      if (draf.length) isian.push({ id: "ke", label: "Masukkan ke", tipe: "pilih", nilai: "", pilihan: [{ nilai: "", label: "＋ Usulan baru" }].concat(draf.map((u) => ({ nilai: u.id, label: "Draf: " + namaUsulan(u) + " (" + JENIS[u.jenis].label + ", " + jml(u) + " barang)" }))) });
      isian.push({ id: "jenis", label: "Barang ini akan", tipe: "pilih", nilai: "jual", pilihan: Object.entries(JENIS).map(([k, v]) => ({ nilai: k, label: v.pilih })), petunjuk: draf.length ? "Hanya untuk usulan baru." : "" },
        { id: "judul", label: "Nama usulan (untuk memudahkan mencari)", nilai: "Usulan " + tglPanjang(hariIni), petunjuk: "Nomor surat bisa diisi nanti." });
      const h = await App.formDialog("Buat usulan dari " + kunci.length + " barang", isian, "Buat usulan");
      if (!h) return;
      App.db.lupakan(KOL); await muat();   // data terbaru: barang yang baru saja diusulkan orang lain tidak boleh dobel
      const dipakai = terpakai(), baru = barang.filter((b) => kunci.includes(b.kunci) && !dipakai[b.kunci]).map(salinan);
      if (!baru.length) { App.toast("Barang itu sudah masuk usulan lain.", 5000); return gambar(); }
      const lama = h.ke && cariUsulan(h.ke);
      const u = lama && !lama.tahap ? Object.assign({}, lama, { daftar: lama.daftar.concat(baru) })
        : { judul: h.judul, jenis: JENIS[h.jenis] ? h.jenis : "jual", tahap: 0, tglSurat: hariIni, noSurat: "", tembusan: TEMBUSAN, pernyataan: true, daftar: baru };
      const r = await simpanU(u); if (!r) return;
      pilihan.clear(); buka = r.id; suratKe = 1; keTab("usulan");
      App.toast(baru.length + " barang masuk usulan." + (baru.length < kunci.length ? " " + (kunci.length - baru.length) + " barang dilewati karena sudah diusulkan." : ""), 5000);
    }
    async function ubahBarang(kunci) {
      const b = barang.find((x) => x.kunci === kunci); if (!b) return;
      const kondisi = (K.pilihan || {}).kondisi || ["Baik", "Kurang Baik", "Rusak Berat"];
      const h = await App.formDialog("Ubah: " + b.nama, [
        { id: "info", label: "Barang", tipe: "info", nilai: e([b.kode, b.register && "Reg. " + b.register, b.merk, b.tempat, b.pemegang && "Pemegang: " + b.pemegang].filter(Boolean).join(" · ")) },
        { id: "kondisi", label: "Kondisi", tipe: "pilih", pilihan: kondisi, nilai: b.kondisi, petunjuk: "Bila diganti selain Rusak Berat, barang keluar dari daftar calon." },
        { id: "ketKir", label: "Keterangan tambahan", tipe: "area", nilai: b.asli.ketKir || "", petunjuk: (b.asli.ket ? "Keterangan dari KIB: " + b.asli.ket + ". " : "") + "Tempat diubah di menu KIR; pemegang diubah di menu Pemegang Barang." },
      ]);
      if (!h) return;
      try { await App.db.simpan(b.kol, Object.assign({}, b.asli, { kondisi: h.kondisi, ketKir: h.ketKir })); await muat(); gambar(); App.toast("Tersimpan."); }
      catch (x) { gagal(x); }
    }

    // ---------- simpan ----------
    const gagal = (x) => { console.error(x); App.toast("Gagal menyimpan: " + (x.message || x), 7000); };
    async function simpanU(u) {
      try {
        const r = await App.db.simpan(KOL, u), i = usulan.findIndex((x) => x.id === r.id);
        if (i < 0) usulan.unshift(r); else usulan[i] = r;
        return r;
      } catch (x) { gagal(x); return null; }
    }
    // isian di tab Usulan tersimpan sendiri 1,2 detik setelah berhenti mengubah; langsung saat pindah tab / tahap
    let jam = null, tunda = null;
    const tandaSimpan = (t) => { const s = el.querySelector(".tanda-simpan"); if (s) s.textContent = t; };
    function nantiSimpan(u) { tunda = u; tandaSimpan("Menyimpan…"); clearTimeout(jam); jam = setTimeout(simpanTunda, 1200); }
    async function simpanTunda() { clearTimeout(jam); const u = tunda; tunda = null; if (u) { const r = await simpanU(u); tandaSimpan(r ? "✓ Tersimpan" : "⚠ Belum tersimpan"); } }
    async function keTab(t) { await simpanTunda(); tab = t; try { sessionStorage.setItem("hapus_tab", t); } catch (x) {} gambar(); window.scrollTo(0, 0); }

    // ---------- Tab 2: Usulan ----------
    const lencana = (u) => u.batal ? '<span class="lencana hps-batal">✕ Dibatalkan</span>' : `<span class="lencana hps-${u.tahap || 0}">${e(TAHAP(u)[u.tahap || 0])}</span>`;
    function gambarUsulan() {
      const u = buka && cariUsulan(buka);
      if (u) return gambarDetail(u);
      const list = usulan.filter((x) => !x.batal && (x.tahap || 0) < 4);
      return `<div class="kartu"><div class="tabel-bungkus"><table><thead><tr><th>Usulan</th><th>Tanggal</th><th>Jenis</th><th>Barang</th><th>Jumlah</th><th>Nilai perolehan (Rp)</th><th>Tahap</th><th></th></tr></thead><tbody>
        ${list.map((x) => `<tr><td><b>${e(namaUsulan(x))}</b>${x.noSurat && x.judul ? `<div class="kecil">${e(x.judul)}</div>` : ""}</td><td>${e(tglPanjang(x.tglSurat))}</td><td>${e(JENIS[x.jenis].label)}</td>
          <td class="kecil">${e(x.daftar.slice(0, 3).map((d) => d.nama + (d.pemegang ? " (" + d.pemegang + ")" : "")).join(", "))}${x.daftar.length > 3 ? ", …" : ""}</td><td class="angka">${App.rp(jml(x))}</td><td class="angka">${App.rp(nilai(x))}</td><td>${lencana(x)}</td>
          <td><button type="button" class="tombol kecil-btn utama" data-buka="${e(x.id)}">Buka surat</button></td></tr>`).join("") || '<tr><td colspan="8" class="kosong">Belum ada usulan. Buka tab <b>1. Calon</b>, centang barangnya, lalu klik <b>＋ Buat usulan</b>.</td></tr>'}</tbody></table></div></div>`;
    }
    function gambarDetail(u) {
      const th = u.tahap || 0, kunci = !bisaTulis || u.batal || th >= 4, mati = kunci ? " disabled" : "";
      if (th < 3) suratKe = 1;
      const s2 = suratKe === 2;
      return `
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
          .surat table.ttd-surat { width: 100%; margin-top: 16px; break-inside: avoid; } .surat .ttd-surat td { text-align: center; }
          .surat:not(.lanskap) .ttd-surat td { width: 56%; } .surat:not(.lanskap) .ttd-surat td.kosong-ttd { width: 44%; } .surat.lanskap .ttd-surat td { width: 50%; }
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
            <button type="button" class="tombol" data-buka="">← Semua usulan</button> <b>${e(namaUsulan(u))}</b> ${lencana(u)} <span class="kecil tanda-simpan"></span>
            <span class="dorong" style="flex:1"></span>
            <button type="button" class="tombol utama" data-word>⤓ Word</button><button type="button" class="tombol" data-cetak>🖨 Cetak (F4)</button>
            <button type="button" class="tombol" data-tab="proses">Lanjut ke Proses →</button>
            ${bisaTulis && !th ? '<button type="button" class="tombol bahaya" data-hapus-usulan>Hapus draf</button>' : ""}
          </div>
          <div class="baris-alat" style="margin:0 0 8px"><span class="kecil">Surat:</span>
            <button type="button" class="tombol kecil-btn${s2 ? "" : " utama"}" data-surat-ke="1">1. ${e(JENIS[u.jenis].hal)}</button>
            <button type="button" class="tombol kecil-btn${s2 ? " utama" : ""}" data-surat-ke="2"${th < 3 ? ' disabled title="Aktif setelah barang dicatat sudah dijual / dimusnahkan di tab Proses"' : ""}>2. Usulan Penghapusan (setelah ${u.jenis === "musnah" ? "dimusnahkan" : "dijual"})</button></div>
          <div class="form-usul">
            <label>Nama usulan <input data-isi="judul" value="${e(u.judul || "")}"${mati}></label>
            ${s2 ? `<label>Nomor surat usulan penghapusan <input data-isi="noHapus" value="${e(u.noHapus || "")}"${mati}></label><label>Tanggal surat <input type="date" data-isi="tglHapus" value="${e(u.tglHapus || hariIni)}"${mati}></label>`
              : `<label>Nomor surat <input data-isi="noSurat" value="${e(u.noSurat || "")}" placeholder="boleh dikosongkan dulu"${mati}></label><label>Tanggal surat <input type="date" data-isi="tglSurat" value="${e(u.tglSurat || "")}"${mati}></label>
            <label>Jenis <select data-isi="jenis"${mati || (th >= 2 ? " disabled" : "")}>${Object.entries(JENIS).map(([k, v]) => `<option value="${k}"${k === u.jenis ? " selected" : ""}>${e(v.pilih)}</option>`).join("")}</select></label>
            <label class="lebar">Pertimbangan / alasan (satu baris = satu nomor) <textarea rows="4" data-isi="alasan"${mati}>${e(u.alasan || JENIS[u.jenis].alasan)}</textarea></label>`}
            <label class="lebar">Tembusan (satu baris = satu nomor) <textarea rows="2" data-isi="tembusan"${mati}>${e(u.tembusan == null ? TEMBUSAN : u.tembusan)}</textarea></label>
          </div>
          <div class="baris-alat" style="margin:8px 0 0">
            ${s2 ? "" : `<label class="kecil"><input type="checkbox" data-isi="pernyataan"${u.pernyataan ? " checked" : ""}${mati}> Sertakan Surat Pernyataan</label>`}
            ${App.foto ? `<label class="kecil"><input type="checkbox" class="sertakan-foto"${sertakanFoto ? " checked" : ""}> 📷 Sertakan lembar foto barang</label>` : ""}
            ${pilihKet()}
          </div>
          <div class="pita" style="margin:8px 0 0"><b>Periksa dulu:</b><ul class="periksa" style="margin:4px 0 0 18px;padding:0"></ul></div>
          <details style="margin-top:10px" open><summary><b>Daftar barang (${App.rp(u.daftar.length)} baris)</b> — nilai buku, pemegang, tempat, dan keterangan bisa diperbaiki di sini</summary>
            ${!kunci && th < 2 ? '<button type="button" class="tombol kecil-btn" data-segarkan style="margin:6px 0" title="Ambil lagi tempat, pemegang, keterangan, dan harga terbaru dari KIB / KIR / Pemegang Barang. Nilai buku tidak berubah.">↻ Ambil data terbaru dari KIB</button>' : ""}
            <div class="tabel-bungkus"><table class="tabel-isi"><thead><tr><th>No</th><th>Barang</th><th>Nilai perolehan (Rp)</th><th>Nilai buku (Rp)</th><th>Tempat</th><th>Pemegang</th><th>Keterangan (KIB)</th><th>Keterangan Tambahan</th><th></th></tr></thead><tbody>
            ${u.daftar.map((d, i) => `<tr><td class="tengah">${i + 1}</td><td><b>${e(d.nama)}</b><div class="kecil">${e([d.sumber, d.kode, d.register && "Reg. " + d.register, d.merk, d.seri, d.tahun].filter(Boolean).join(" · "))}</div></td><td class="angka">${App.rp(d.harga)}</td>
              <td><input data-baris="${i}" data-kolom="nilaiBuku" inputmode="numeric" style="width:110px;text-align:right" value="${d.nilaiBuku === 0 || d.nilaiBuku ? App.rp(d.nilaiBuku) : ""}" aria-label="Nilai buku"${mati}></td>
              ${[["tempat", d.tempat, "Tempat"], ["pemegang", d.pemegang, "Pemegang"], ["ketKib", kKib(d), "Keterangan (KIB)"], ["ketTambah", kTambah(d), "Keterangan tambahan"]].map(([k, v, l]) => `<td><input data-baris="${i}" data-kolom="${k}" style="width:100%;min-width:120px" value="${e(v || "")}" aria-label="${l}"${mati}></td>`).join("")}
              <td>${kunci ? "" : `<button type="button" class="tombol kecil-btn" data-keluarkan="${i}" title="Keluarkan dari usulan ini; barang kembali ke tab Calon">✕ Keluarkan</button>`}</td></tr>`).join("")}</tbody></table></div></details>
        </div>
        <div class="pratinjau"></div>`;
    }

    function isiSurat(u) {
      const s2 = suratKe === 2, J = JENIS[u.jenis], jual = u.jenis === "jual", tglS = (s2 ? u.tglHapus : u.tglSurat) || hariIni;
      App.identitas.sementara(tglS, () => (OPD = kop.opd));
      const kp = pejabatPada(["Pengguna Anggaran", "Kuasa Pengguna Anggaran"], tglS), pb = pejabatPada(["Pengurus Barang"], tglS);
      const tgl = e(tglPanjang(tglS)), no = e((s2 ? u.noHapus : u.noSurat) || TITIK), kota = e(kop.kota || "");
      const selaku = kp.peran === "Kuasa Pengguna Anggaran" ? "Kuasa Pengguna Barang" : "Pengguna Barang", dbp = "Daftar Barang " + selaku.replace(/ Barang$/, "");
      const jab = kp.jabatan || "Kepala " + OPD + " Kabupaten " + KAB, n = jml(u), h = nilai(u);
      const banyak = `${App.rp(n)} (${terbilang(n)}) barang dengan jumlah nilai perolehan Rp${App.rp(h)},00`;
      const pakaiP = !s2 && u.pernyataan, judul = s2 ? "DIUSULKAN UNTUK DIHAPUSKAN" : J.judul, asal = `pada ${e(OPD)} Kabupaten ${e(KAB)}`;
      const ttd = (atas, jabatanHtml, o) => [`<td>${atas ? atas + "<br>" : ""}${jabatanHtml}</td>`, `<td><div class="ruang-ttd"></div><b><u>${e(o.nama || TITIK)}</u></b><br>${o.pangkat ? e(o.pangkat) + "<br>" : ""}NIP. ${e(o.nip || TITIK)}</td>`];
      const ttdK = (atas) => ttd(atas, App.jabatanHtml(jab + " selaku " + selaku, 44), kp), kosong = ['<td class="kosong-ttd"></td>', '<td class="kosong-ttd"></td>'];
      const tabelTtd = (a, b) => `<table class="ttd-surat tanpa-garis"><tr>${a[0]}${b[0]}</tr><tr>${a[1]}${b[1]}</tr></table>`;   // dua baris → nama kiri & kanan sejajar
      const baris = (a, b) => `<tr><td>${a}</td><td>:</td><td>${b}</td></tr>`;
      const lamp = ["Daftar barang yang diusulkan"];
      if (pakaiP) lamp.push("Surat pernyataan " + selaku);
      if (!s2) lamp.push("Foto barang");
      if (u.daftar.some((d) => d.kend)) lamp.push("Fotokopi bukti kepemilikan kendaraan (BPKB / STNK)");
      if (s2) lamp.push(jual ? "Fotokopi " + (u.cara === "Dijual tanpa lelang" ? "perjanjian jual beli" : "Risalah Lelang") + " dan Berita Acara Serah Terima" : "Fotokopi surat persetujuan Bupati dan Berita Acara Pemusnahan");
      const nt = (nama, nom, t) => `${nama} Nomor ${e(nom || TITIK)} tanggal ${t ? e(tglPanjang(t)) : TITIK}`;
      const dasar = jual ? nt(u.cara === "Dijual tanpa lelang" ? "Perjanjian Jual Beli" : "Risalah Lelang", u.noLaksana, u.tglLaksana) + " dan " + nt("Berita Acara Serah Terima", u.noBast, u.tglBast) : nt("Surat Persetujuan Bupati " + e(KAB), u.noSetuju, u.tglSetuju) + " dan " + nt("Berita Acara Pemusnahan", u.noLaksana, u.tglLaksana);
      const badan = !s2
        ? `<p>Dalam rangka tertib pengelolaan Barang Milik Daerah dan berdasarkan ${jual ? "Pasal 356" : "Pasal 424"} ${ATURAN}, bersama ini kami mengajukan ${jual ? "usulan penjualan" : "permohonan pemusnahan"} Barang Milik Daerah ${asal} sebanyak <b>${banyak}</b>, dengan rincian sebagaimana terlampir.</p>
          <p>Adapun pertimbangan dan alasan usulan ini adalah sebagai berikut:</p>
          <ol>${barisTeks(u.alasan || J.alasan).map((x) => `<li>${e(x)}</li>`).join("")}</ol>
          <p>Sehubungan dengan hal tersebut, kami mohon kiranya Bapak/Ibu berkenan memberikan persetujuan ${jual ? "penjualan secara lelang" : "pemusnahan"} atas barang dimaksud sesuai dengan ketentuan peraturan perundang-undangan. Setelah ${jual ? "penjualan dan serah terima barang" : "pemusnahan"} dilaksanakan, kami akan mengajukan usulan penghapusannya dari ${dbp}.</p>`
        : `<p>Menindaklanjuti ${dasar}, dan berdasarkan ${jual ? "Pasal 357 ayat (2)" : "Pasal 427 ayat (3)"} ${ATURAN}, bersama ini kami mengajukan usulan penghapusan Barang Milik Daerah ${asal} sebanyak <b>${banyak}</b>, dengan rincian sebagaimana terlampir.</p>
          <p>Barang tersebut telah ${jual ? "dijual dan diserahterimakan kepada pembeli" : "dimusnahkan"}, sehingga sudah tidak berada dalam penguasaan ${selaku}. Sehubungan dengan hal tersebut, kami mohon kiranya dapat diterbitkan Keputusan Penghapusan atas barang dimaksud dari ${dbp} dan Daftar Barang Milik Daerah.</p>`;
      const tujuan = s2 ? `Sekretaris Daerah Kabupaten ${e(KAB)}<br>selaku Pengelola Barang` : `Bupati ${e(KAB)}<br>melalui Sekretaris Daerah selaku Pengelola Barang`;
      const adaBuku = u.daftar.some((d) => d.nilaiBuku === 0 || d.nilaiBuku), totBuku = u.daftar.reduce((s, d) => s + (Number(d.nilaiBuku) || 0), 0);
      const tb = u.daftar.map((d, i) => `<tr><td class="tengah">${i + 1}</td>${selBarang(d).replace('class="kecil"', "")}<td class="angka">${d.nilaiBuku === 0 || d.nilaiBuku ? App.rp(d.nilaiBuku) : ""}</td><td class="tengah">${e(d.kondisi)}</td>${cetak.kib ? `<td>${e(kKib(d))}</td>` : ""}${cetak.tambah ? `<td>${e(kTambah(d))}</td>` : ""}</tr>`).join("");   // tempat & pemegang sengaja tidak dicetak; keterangan sesuai pilihan
      const kol = [["No", 3], ["Kode Barang", 11], ["Register", 6], ["Nama Barang", 15], ["Merk / Type", 11], ["No. Polisi / No. Seri", 10], ["Tahun", 5], ["Jumlah", 5], ["Nilai Perolehan (Rp)", 10], ["Nilai Buku (Rp)", 9], ["Kondisi", 7]].concat(cetak.kib ? [["Keterangan (KIB)", 12]] : [], cetak.tambah ? [["Keterangan Tambahan", 12]] : []);
      return `<section class="lembar-cetak surat">
          ${App.kopSurat()}
          <p class="kanan">${kota}, ${tgl}</p>
          <table class="data-pihak tanpa-garis">${baris("Nomor", no)}${baris("Sifat", "Penting")}${baris("Lampiran", "1 (satu) berkas")}${baris("Hal", "<b>" + (s2 ? "Usulan Penghapusan Barang Milik Daerah" : J.hal) + "</b>")}</table>
          <p class="tujuan">Kepada Yth.<br>${tujuan}<br>di ${kota || "Tempat"}</p>
          ${badan}
          <p>Sebagai bahan pertimbangan, bersama surat ini kami lampirkan:</p>
          <ol>${lamp.map((x, i) => `<li>${e(x)}${i === lamp.length - 1 ? "." : ";"}</li>`).join("")}</ol>
          <p>Demikian disampaikan, atas perhatian dan persetujuannya diucapkan terima kasih.</p>
          ${tabelTtd(kosong, ttdK(""))}
          ${barisTeks(u.tembusan == null ? TEMBUSAN : u.tembusan).length ? `<div class="tembusan"><p>Tembusan disampaikan kepada Yth.:</p><ol>${barisTeks(u.tembusan == null ? TEMBUSAN : u.tembusan).map((x) => `<li>${e(x)}</li>`).join("")}</ol></div>` : ""}
        </section>
        ${pakaiP ? `<section class="lembar-cetak surat">
          ${App.kopSurat()}
          <div class="judul-surat">SURAT PERNYATAAN</div>
          <p>Yang bertanda tangan di bawah ini:</p>
          <table class="data-pihak tanpa-garis">${baris("Nama", "<b>" + e(kp.nama || TITIK) + "</b>")}${baris("NIP", e(kp.nip || TITIK))}${kp.pangkat ? baris("Pangkat / Gol.", e(kp.pangkat)) : ""}${baris("Jabatan", e(jab) + " selaku " + selaku)}</table>
          <p>Dengan ini menyatakan dengan sebenarnya bahwa Barang Milik Daerah ${asal} sebanyak <b>${banyak}</b>, sebagaimana tercantum dalam lampiran surat Nomor ${no} tanggal ${tgl}:</p>
          <ol><li>benar tercatat dalam ${dbp} ${asal};</li>
            <li>${jual ? "dalam kondisi rusak berat dan tidak digunakan lagi untuk penyelenggaraan tugas dan fungsi;" : "tidak dapat digunakan, tidak dapat dimanfaatkan, dan tidak dapat dipindahtangankan;"}</li>
            <li>tidak dalam sengketa dan tidak sedang dijadikan jaminan;</li>
            <li>data barang yang disampaikan adalah benar sesuai dengan keadaan fisik barang.</li></ol>
          <p>Demikian pernyataan ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.</p>
          ${tabelTtd(kosong, ttdK(kota + ", " + tgl))}
        </section>` : ""}
        <section class="lembar-cetak surat lanskap">
          <div class="lampiran-kepala"><div>LAMPIRAN SURAT</div><div>NOMOR : ${no}</div><div>TANGGAL : ${tgl.toUpperCase()}</div></div>
          <div class="judul-surat" style="text-decoration:none">DAFTAR BARANG MILIK DAERAH YANG ${judul}<br>PADA ${e(OPD.toUpperCase())} KABUPATEN ${e(KAB.toUpperCase())}</div>
          <table class="tabel-surat"><thead><tr>${kol.map(([a, l]) => `<th style="width:${l}%">${a}</th>`).join("")}</tr></thead>
            <tbody>${tb}<tr><td></td><td colspan="6" class="tengah"><b>JUMLAH</b></td><td class="angka"><b>${App.rp(n)}</b></td><td class="angka"><b>${App.rp(h)}</b></td><td class="angka"><b>${adaBuku ? App.rp(totBuku) : ""}</b></td><td></td>${cetak.kib ? "<td></td>" : ""}${cetak.tambah ? "<td></td>" : ""}</tr></tbody></table>
          ${tabelTtd(ttd("&nbsp;", "Pengurus Barang Pengguna", pb), ttdK(kota + ", " + tgl))}
        </section>
        <div class="tempat-foto"></div>`;
    }
    function periksa(u) {
      const p = [], d = u.daftar, th = Number(String(u.tglSurat || hariIni).slice(0, 4));
      const nama = (a) => a.slice(0, 5).map((b) => e([b.nama, b.seri].filter(Boolean).join(" "))).join(", ") + (a.length > 5 ? ", …" : "");
      const kend = d.filter((b) => b.kend), muda = kend.filter((b) => !(th - Number(b.tahun) >= 7));
      if (u.jenis === "jual" && muda.length) p.push(`<b>${muda.length} kendaraan</b> belum 7 tahun atau tahunnya kosong (${nama(muda)}). Boleh dijual hanya bila rusak berat dengan sisa kondisi fisik paling tinggi 30%, dibuktikan surat keterangan instansi terkait.`);
      if (kend.length) p.push(`Ada <b>${kend.length} kendaraan</b>: siapkan fotokopi BPKB / STNK.`);
      if (d.some((b) => b.kol === "kib_c" || b.kol === "kib_d")) p.push("Ada <b>gedung / jalan / jaringan</b>: syarat persetujuannya bisa berbeda (gedung tertentu perlu persetujuan DPRD). Tanyakan dulu ke bidang aset.");
      const pg = d.filter((b) => b.pemegang); if (pg.length) p.push(`<b>${pg.length} barang masih ada pemegangnya</b> (${e(pg.slice(0, 5).map((b) => b.nama + " – " + b.pemegang).join(", "))}${pg.length > 5 ? ", …" : ""}). Tarik dulu barangnya, lalu klik <b>Kembalikan</b> di menu Pemegang Barang.`);
      const tf = App.foto ? d.filter((b) => !petaFoto[b.id]) : []; if (tf.length) p.push(`<b>${tf.length} barang belum ada foto</b> (${nama(tf)}).`);
      const t0 = d.filter((b) => !b.harga); if (t0.length) p.push(`<b>${t0.length} barang</b> nilai perolehannya kosong (${nama(t0)}).`);
      const nb = d.filter((b) => !(b.nilaiBuku === 0 || b.nilaiBuku)); if (nb.length) p.push(`<b>Nilai buku ${nb.length} barang</b> belum diisi. Ambil dari daftar penyusutan (aplikasi BMD / bidang aset). Isi 0 bila sudah habis disusutkan.`);
      return (p.length ? p : ["Semua isian sudah lengkap."]).map((x) => "<li>" + x + "</li>").join("");
    }
    let giliran = 0;
    async function segarkanSurat() {
      const u = cariUsulan(buka), w = el.querySelector(".pratinjau"); if (!u || !w) return;
      w.innerHTML = isiSurat(u); el.querySelector(".periksa").innerHTML = periksa(u);
      const g = ++giliran;
      if (!sertakanFoto || !App.foto) return;
      const peta = Object.fromEntries(u.daftar.map((d, i) => [d.id, { d, i }])), info = (await App.foto.semuaInfo()).filter((f) => peta[f.barangId]);
      const gbr = (await Promise.all(info.map(async (f) => ({ o: peta[f.barangId], src: await App.foto.gambar(f.id, true).catch(() => "") })))).filter((x) => x.src);
      const s = w.querySelector(".tempat-foto"); if (g !== giliran || !s) return;
      if (!gbr.length) return App.toast("Belum ada foto untuk barang di usulan ini.", 4000);
      gbr.sort((a, b) => a.o.i - b.o.i);
      const sel = (x) => x ? `<td><img src="${x.src}" alt=""><br><b>${x.o.i + 1}. ${e(x.o.d.nama)}</b><br>${e([x.o.d.kode, x.o.d.register && "Reg. " + x.o.d.register].filter(Boolean).join(" · "))}<br>${e([x.o.d.merk, x.o.d.seri, x.o.d.tahun].filter(Boolean).join(" · "))}</td>` : "<td></td>";
      let tr = ""; for (let i = 0; i < gbr.length; i += 2) tr += "<tr>" + sel(gbr[i]) + sel(gbr[i + 1]) + "</tr>";
      s.innerHTML = `<section class="lembar-cetak surat"><div class="judul-surat" style="text-decoration:none">FOTO BARANG MILIK DAERAH YANG ${suratKe === 2 ? "DIUSULKAN UNTUK DIHAPUSKAN" : JENIS[u.jenis].judul}</div><table class="tabel-foto tanpa-garis">${tr}</table></section>`;
    }

    // ---------- Tab 3: Proses ----------
    const FORM = {
      1: () => [["noSurat", "Nomor surat usulan", "", true], ["tglSurat", "Tanggal surat usulan", "date", true]],
      2: () => [["noSetuju", "Nomor surat persetujuan Bupati", "", true], ["tglSetuju", "Tanggal persetujuan", "date", true]],
      3: (u) => u.jenis === "musnah" ? [["noLaksana", "Nomor Berita Acara Pemusnahan", "", true], ["tglLaksana", "Tanggal pemusnahan", "date", true]]
        : [["cara", "Cara penjualan", ["Lelang", "Dijual tanpa lelang"]], ["noLaksana", "Nomor Risalah Lelang / perjanjian jual beli", "", true], ["tglLaksana", "Tanggalnya", "date", true], ["noBast", "Nomor Berita Acara Serah Terima"], ["tglBast", "Tanggal Berita Acara Serah Terima", "date"], ["hasil", "Hasil penjualan (Rp), disetor ke Kas Daerah"]],
      4: () => [["noSk", "Nomor SK Penghapusan", "", true], ["tglSk", "Tanggal SK", "date", true]],
    };
    const TOMBOL = (u) => ["", "📨 Tandai sudah dikirim", "✅ Catat persetujuan Bupati", u.jenis === "musnah" ? "🔥 Catat pemusnahan" : "🔨 Catat hasil lelang / penjualan", "📜 Catat SK penghapusan"];
    const rincianTahap = (u) => {
      const r = (a, n, t) => (n || t ? `<li>${a}: <b>${e(n || "-")}</b>${t ? ", " + e(tglPanjang(t)) : ""}</li>` : "");
      return "<ul style='margin:6px 0 0 18px;padding:0'>" + r("Surat usulan", u.noSurat, u.tahap ? u.tglSurat : "") + r("Persetujuan Bupati", u.noSetuju, u.tglSetuju) + r(u.jenis === "musnah" ? "BA Pemusnahan" : u.cara === "Dijual tanpa lelang" ? "Perjanjian jual beli" : "Risalah Lelang", u.noLaksana, u.tglLaksana) +
        r("Berita Acara Serah Terima", u.noBast, u.tglBast) + (u.hasil ? `<li>Hasil penjualan: <b>Rp ${App.rp(u.hasil)}</b></li>` : "") + r("Surat usulan penghapusan", u.noHapus, u.noHapus ? u.tglHapus : "") + r("SK Penghapusan", u.noSk, u.tglSk) + (u.batal ? `<li>Dibatalkan: ${e(u.alasanBatal || "-")}</li>` : "") + "</ul>";
    };
    const langkah = (u) => u.batal ? "Barangnya sudah kembali ke tab Calon." : [
      "Cetak suratnya di tab Usulan. Setelah dikirim ke Bupati lewat Sekda, klik tombol di bawah.",
      "Tunggu tim meneliti berkas dan fisik barang. Setelah surat persetujuan Bupati keluar, catat di sini.",
      u.jenis === "musnah" ? "Musnahkan barangnya dan buat Berita Acara" + (u.tglSetuju ? ", paling lambat <b>" + e(tglPanjang(tambahBulan(u.tglSetuju))) + "</b> (1 bulan sejak persetujuan)" : "") + "." : "Ikuti lelangnya, lalu buat Berita Acara Serah Terima dengan pembeli.",
      "Cetak <b>surat 2 (Usulan Penghapusan)</b> di tab Usulan dan kirim ke Sekda. Setelah SK terbit, catat di sini.",
      "Selesai. Unggah KIB terbaru dari aplikasi BMD supaya barangnya keluar dari KIB."][u.tahap || 0];
    const tambahBulan = (iso) => { const [y, m, d] = iso.split("-").map(Number), akhir = new Date(y, m + 1, 0).getDate(); return App.isoLokal(new Date(y, m, Math.min(d, akhir))); };
    function gambarProses() {
      const aktif = usulan.filter((u) => !u.batal && (u.tahap || 0) < 4), lain = usulan.filter((u) => u.batal || u.tahap >= 4);
      const kartu = (u) => {
        const th = u.tahap || 0, T = TAHAP(u);
        return `<div class="kartu" data-usulan="${e(u.id)}"><div class="baris-alat" style="margin:0"><b>${e(namaUsulan(u))}</b>${u.noSurat && u.judul ? `<span class="kecil">${e(u.judul)}</span>` : ""}<span class="kecil">${e(JENIS[u.jenis].label)} · ${App.rp(jml(u))} barang · Rp ${App.rp(nilai(u))}</span>${u.batal ? lencana(u) : ""}</div>
          ${u.batal ? "" : `<div class="hps-langkah">${T.map((t, i) => `<span class="${i < th ? "lewat" : i === th ? "kini" : ""}">${i < th || th === 4 ? "✓" : i + 1} ${e(t)}</span>`).join("<i>→</i>")}</div>`}
          ${rincianTahap(u)}<p class="kecil" style="margin:8px 0">👉 ${langkah(u)}</p>
          <details><summary class="kecil">Lihat barang, tempat, dan pemegangnya</summary><div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Nama</th><th>Kode / Register</th><th>Tempat</th><th>Pemegang</th><th>Keterangan (KIB)</th><th>Keterangan Tambahan</th></tr></thead><tbody>${u.daftar.map((d, i) => `<tr><td>${i + 1}</td><td>${e(d.nama)}<div class="kecil">${e([d.merk, d.seri, d.tahun].filter(Boolean).join(" · "))}</div></td><td>${e(d.kode)} / ${e(d.register)}</td><td>${e(d.tempat)}</td><td>${e(d.pemegang)}</td><td>${e(kKib(d))}</td><td>${e(kTambah(d))}</td></tr>`).join("")}</tbody></table></div></details>
          <div class="baris-alat" style="margin:8px 0 0">
            ${bisaTulis && !u.batal && th < 4 ? `<button type="button" class="tombol utama" data-maju>${TOMBOL(u)[th + 1]}</button>` : ""}
            ${th < 4 && !u.batal ? `<button type="button" class="tombol" data-buka="${e(u.id)}">📄 Buka surat</button>` : ""}
            ${bisaTulis && !u.batal && th ? '<button type="button" class="tombol" data-perbaiki>✏️ Perbaiki nomor / tanggal</button><button type="button" class="tombol" data-mundur>↩ Mundur satu tahap</button>' : ""}
            ${bisaTulis && !u.batal && th && th < 3 ? '<button type="button" class="tombol" data-batal>✕ Ditolak / dibatalkan</button>' : ""}
          </div></div>`;
      };
      return (aktif.map(kartu).join("") || '<div class="kartu kosong">Belum ada usulan yang sedang berjalan.</div>') + (lain.length ? `<details style="margin-top:12px"><summary><b>Selesai &amp; dibatalkan (${lain.length})</b></summary>${lain.map(kartu).join("")}</details>` : "");
    }
    async function isiTahap(u, daftar, judul, tombol) {
      let nilaiF = Object.assign({}, u);
      for (;;) {
        const h = await App.formDialog(judul, daftar.map(([id, label, tipe]) => Array.isArray(tipe) ? { id, label, tipe: "pilih", pilihan: tipe, nilai: nilaiF[id] || tipe[0] } : { id, label, tipe: tipe || "text", nilai: id === "hasil" && nilaiF.hasil ? App.rp(nilaiF.hasil) : nilaiF[id] || (tipe === "date" && daftar.length < 7 ? App.isoLokal() : "") }), tombol);
        if (!h) return null;
        if ("hasil" in h) h.hasil = Number(String(h.hasil).replace(/,\d*$/, "").replace(/\D/g, "")) || 0;
        const kurang = daftar.filter(([id, , , wajib]) => wajib && !h[id]).map((x) => x[1]);
        if (!kurang.length) return h;
        nilaiF = Object.assign(nilaiF, h); App.toast("Belum diisi: " + kurang.join(", "), 5000);
      }
    }
    async function aksiProses(t, u) {
      const th = u.tahap || 0;
      if (t.hasAttribute("data-maju")) {
        if (!u.daftar.length) return App.toast("Usulan ini belum ada barangnya.");
        const h = await isiTahap(u, FORM[th + 1](u), TOMBOL(u)[th + 1].replace(/^\S+\s/, ""), "Simpan"); if (!h) return;
        if (await simpanU(Object.assign({}, u, h, { tahap: th + 1 }))) App.toast("Tahap: " + TAHAP(u)[th + 1]);
      } else if (t.hasAttribute("data-perbaiki")) {
        const f = []; for (let i = 1; i <= th; i++) f.push(...FORM[i](u));
        const h = await isiTahap(u, f, "Perbaiki nomor / tanggal", "Simpan"); if (!h) return;
        await simpanU(Object.assign({}, u, h));
      } else if (t.hasAttribute("data-mundur")) {
        if (!confirm("Kembalikan usulan ini ke tahap “" + TAHAP(u)[th - 1] + "”?\n\nNomor dan tanggal yang sudah dicatat tetap tersimpan.")) return;
        await simpanU(Object.assign({}, u, { tahap: th - 1 }));
      } else if (t.hasAttribute("data-batal")) {
        const h = await App.formDialog("Usulan ditolak / dibatalkan", [{ id: "alasanBatal", label: "Alasan", tipe: "area" }, { id: "i", label: "Catatan", tipe: "info", nilai: "Semua barangnya kembali ke tab Calon dan bisa diusulkan lagi." }], "Batalkan usulan"); if (!h) return;
        await simpanU(Object.assign({}, u, { batal: true, alasanBatal: h.alasanBatal }));
      }
      gambar();
    }

    // ---------- Tab 4: Sudah dihapus ----------
    const KOLOM_ARSIP = () => [["No", 3], ["Kode Barang", 10], ["Register", 5], ["Nama Barang", 13], ["Merk / Type", 9], ["No. Polisi / No. Seri", 9], ["Tahun", 4], ["Jumlah", 4], ["Harga Perolehan (Rp)", 9], ["Tempat Terakhir", 10, 1], ["Pemegang Terakhir", 8, 1], ["Cara", 7], ["Nomor & Tanggal SK", 11], ["Keterangan (KIB)", 10, cetak.kib ? 0 : 1], ["Keterangan Tambahan", 10, cetak.tambah ? 0 : 1]];
    function gambarArsip() {
      const list = usulan.filter((u) => !u.batal && u.tahap >= 4).sort((a, b) => String(b.tglSk || "").localeCompare(String(a.tglSk || ""))).flatMap((u) => u.daftar.map((d) => ({ u, d })));
      const ada = new Set(barang.map((b) => b.kunci)), masih = list.filter((x) => ada.has(x.d.kunci)).length;
      const tb = list.map(({ u, d }, i) => `<tr><td class="tengah">${i + 1}</td>${selBarang(d)}<td${TC}>${e(d.tempat)}</td><td${TC}>${e(d.pemegang)}</td><td>${e(u.jenis === "musnah" ? "Dimusnahkan" : u.cara === "Dijual tanpa lelang" ? "Dijual" : "Dilelang")}</td><td>${e(u.noSk || "")}<br>${e(tglPanjang(u.tglSk))}</td>${selKet(d)}
        <td class="aksi">${ada.has(d.kunci) ? '<span class="lencana hps-1">Masih ada di KIB</span>' : '<span class="lencana hps-4">Sudah keluar dari KIB</span>'}</td></tr>`).join("") || `<tr><td colspan="14" class="kosong">Belum ada barang yang SK penghapusannya terbit.</td><td class="aksi"></td></tr>`;
      return `<div class="kartu tak-cetak"><div class="baris-alat" style="margin:0"><button type="button" class="tombol" data-cetak>🖨 Cetak</button><button type="button" class="tombol" data-pdf>⤓ PDF</button><button type="button" class="tombol" data-excel>⤓ Excel</button>${pilihKet()}</div>
          ${masih ? `<div class="pita" style="margin:8px 0 0"><b>${App.rp(masih)} barang masih ada di KIB.</b> Setelah bidang aset mengeluarkannya dari aplikasi BMD, unggah KIB terbaru di menu Impor.</div>` : ""}</div>
        <section class="lembar-cetak" data-nama="Sudah dihapus" data-label="Daftar Barang yang Sudah Dihapus">${kepalaDok("DAFTAR BARANG MILIK DAERAH YANG SUDAH DIHAPUSKAN")}
          <div class="tabel-bungkus"><table class="ctk-tabel" data-lebar="${lebarCetak(KOLOM_ARSIP())}">${kepalaTabel(KOLOM_ARSIP(), "", true)}<tbody>${tb}
            <tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="6" class="tengah">JUMLAH</td><td class="angka">${App.rp(list.reduce((s, x) => s + (Number(x.d.jumlah) || 1), 0))}</td><td class="angka">${App.rp(list.reduce((s, x) => s + (Number(x.d.harga) || 0), 0))}</td><td${TC}></td><td${TC}></td><td></td><td></td><td${tdKib()}></td><td${tdTambah()}></td><td class="aksi"></td></tr></tbody></table></div>${ttdDok()}</section>`;
    }

    // ---------- kerangka ----------
    function gambar() {
      document.getElementById("kop-cetak").innerHTML = "";
      const dipakai = terpakai(), akt = usulan.filter((u) => !u.batal && (u.tahap || 0) < 4);
      const N = { calon: rusak().filter((b) => !dipakai[b.kunci]).length, usulan: akt.length, proses: akt.filter((u) => u.tahap).length, arsip: usulan.filter((u) => !u.batal && u.tahap >= 4).reduce((s, u) => s + u.daftar.length, 0) };
      if (!(tab in N)) tab = "calon";
      el.querySelector(".tab-hapus").innerHTML = [["calon", "1. Calon"], ["usulan", "2. Usulan"], ["proses", "3. Proses"], ["arsip", "4. Sudah dihapus"]].map(([k, l]) => `<button type="button" class="tombol${k === tab ? " utama" : ""}" data-tab="${k}">${l} (${App.rp(N[k])})</button>`).join("");
      const w = el.querySelector(".wadah");
      w.innerHTML = (gagalMuat.length ? `<div class="pita">⚠ Sebagian data gagal dimuat (${e(gagalMuat.join(", "))}). Periksa internet, lalu muat ulang halaman.</div>` : "") + (tab === "calon" ? gambarCalon() : tab === "usulan" ? gambarUsulan() : tab === "proses" ? gambarProses() : gambarArsip());
      if (tab === "calon") terapkanCalon();
      if (tab === "usulan" && buka) segarkanSurat();
      App.pasTinggi(w);
    }
    el.innerHTML = `<style>@page { size: 330mm 215mm; margin: 10mm; }
        .tab-hapus { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
        .hps-langkah { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 8px 0 0; font-size: 12px; } .hps-langkah span { padding: 3px 10px; border-radius: 12px; background: #eceff1; color: #607d8b; } .hps-langkah i { color: #90a4ae; font-style: normal; }
        .hps-langkah span.lewat { background: #e3f4e5; color: #1e6b2a; } .hps-langkah span.kini { background: #fff3cd; color: #7a5d00; font-weight: bold; }
        .lencana.hps-0 { background: #eceff1; color: #455a64; } .lencana.hps-1 { background: #fff3cd; color: #7a5d00; } .lencana.hps-2, .lencana.hps-3 { background: #e8f0fb; color: #2f5d8a; } .lencana.hps-4 { background: #e3f4e5; color: #1e6b2a; } .lencana.hps-batal { background: #fdecea; color: #a33; }
      </style>
      <div class="hps-akar"><h1 class="tak-cetak">Penghapusan Barang</h1>
      <p class="ket tak-cetak">Dari barang rusak berat sampai SK penghapusan terbit. Menu ini <b>tidak menghapus data KIB</b>; barang keluar dari KIB saat KIB terbaru dari aplikasi BMD diunggah.</p>
      <div class="tab-hapus tak-cetak"></div><div class="wadah"></div></div>`;
    const akar = el.querySelector(".hps-akar");   // #isi dipakai bersama semua menu → pengendali dipasang di wadah menu ini saja
    const namaFile = () => tab === "arsip" ? "Daftar Barang Sudah Dihapus" : "Daftar Barang Rusak Berat";
    akar.onclick = async (ev) => {
      const t = ev.target.closest("button"); if (!t || t.disabled) return;
      const w = el.querySelector(".wadah"), u = cariUsulan(buka), d = t.dataset;
      if ("tab" in d) { if (d.tab === "usulan") buka = ""; return keTab(d.tab); }
      if ("buka" in d) { buka = d.buka; suratKe = buka && (cariUsulan(buka).tahap || 0) === 3 ? 2 : 1; return keTab("usulan"); }
      if ("cetak" in d) return window.print();
      if ("pdf" in d) return App.unduh("pdf", w, namaFile());
      if ("excel" in d) return App.unduh("excel", w, namaFile());
      if ("word" in d && u) return App.keWord((suratKe === 2 ? "Usulan Penghapusan Barang Milik Daerah" : JENIS[u.jenis].hal) + " " + ((suratKe === 2 ? u.tglHapus : u.tglSurat) || hariIni), el.querySelector(".pratinjau"), { ukuran: 11 });
      if ("centang" in d) { el.querySelectorAll(".tabel-calon tr[data-kunci]").forEach((r) => { if (r.style.display === "none") return; r.querySelector(".pilih-calon").checked = d.centang === "1"; if (d.centang === "1") pilihan.add(r.dataset.kunci); else pilihan.delete(r.dataset.kunci); }); return terapkanCalon(); }
      if ("buatUsulan" in d) return buatUsulan();
      if ("ubahBarang" in d) return ubahBarang(d.ubahBarang);
      if ("foto" in d) { const b = barang.find((x) => x.kunci === d.foto); if (b) App.foto.buka(b.kol, Object.assign({}, b.asli), { boleh: App.bolehTulis(b.modul), setelah: async () => { petaFoto = await App.foto.peta(); gambar(); } }); return; }
      if ("suratKe" in d) { await simpanTunda(); suratKe = Number(d.suratKe); return gambar(); }
      const kartu = t.closest("[data-usulan]"); if (kartu) return aksiProses(t, cariUsulan(kartu.dataset.usulan));
      if (!u || !bisaTulis) return;
      if ("keluarkan" in d) {
        const b = u.daftar[Number(d.keluarkan)];
        if (u.daftar.length === 1) return App.toast(u.tahap ? "Ini barang terakhir. Batalkan usulannya di tab Proses." : "Ini barang terakhir. Klik Hapus draf bila usulannya tidak jadi.", 5000);
        if (u.tahap && !confirm("Surat usulan ini sudah dikirim. Keluarkan “" + b.nama + "” dari usulan?")) return;
        await simpanTunda(); await simpanU(Object.assign({}, cariUsulan(buka), { daftar: cariUsulan(buka).daftar.filter((x) => x.kunci !== b.kunci) }));
        App.toast(b.nama + " kembali ke tab Calon."); return gambar();
      }
      if ("segarkan" in d) {
        await simpanTunda(); await muat(); const kini = cariUsulan(buka); if (!kini) return gambar();
        const p = Object.fromEntries(barang.map((b) => [b.kunci, b]));
        await simpanU(Object.assign({}, kini, { daftar: kini.daftar.map((x) => (p[x.kunci] ? Object.assign({}, x, salinan(p[x.kunci])) : x)) }));
        App.toast("Data barang sudah disamakan dengan KIB terbaru."); return gambar();
      }
      if ("hapusUsulan" in d) {
        if (!confirm("Hapus draf usulan ini?\n\nBarangnya kembali ke tab Calon. Data KIB tidak berubah.")) return;
        clearTimeout(jam); tunda = null;
        try { await App.db.hapus(KOL, u.id); usulan = usulan.filter((x) => x.id !== u.id); buka = ""; gambar(); } catch (x) { gagal(x); }
      }
    };
    akar.onchange = (ev) => {
      const t = ev.target, c = t.classList, u = cariUsulan(buka), d = t.dataset;
      if (c.contains("pilih-calon")) { const k = t.closest("tr").dataset.kunci; if (t.checked) pilihan.add(k); else pilihan.delete(k); return terapkanCalon(); }
      if (c.contains("saring-sumber")) { saring.sumber = t.value; return terapkanCalon(); }
      if (c.contains("saring-tempat")) { saring.tempat = t.value; return terapkanCalon(); }
      if (c.contains("sertakan-foto")) { sertakanFoto = t.checked; return segarkanSurat(); }
      if (c.contains("cetak-ket")) { cetak[d.ket] = t.checked; localStorage.setItem("beres_hps_cetak_ket" + d.ket, t.checked ? "1" : "0"); return gambar(); }
      if (!u || !bisaTulis) return;
      if (d.isi) {
        if (/^tgl/.test(d.isi) && !t.value) { t.value = u[d.isi] || hariIni; return; }
        u[d.isi] = t.type === "checkbox" ? t.checked : t.value.trim();
        if (d.isi === "jenis") { u.alasan = ""; nantiSimpan(u); return gambar(); }
        if (d.isi === "alasan" && u.alasan === JENIS[u.jenis].alasan) u.alasan = "";
      } else if (d.baris) {
        const b = u.daftar[Number(d.baris)];
        if (d.kolom === "nilaiBuku") { const a = t.value.replace(/,\d*$/, "").replace(/\D/g, ""); b.nilaiBuku = a === "" ? "" : Number(a); t.value = a === "" ? "" : App.rp(b.nilaiBuku); } else b[d.kolom] = t.value.trim();
      } else return;
      nantiSimpan(u); segarkanSurat();
    };
    akar.oninput = (ev) => { if (ev.target.classList.contains("saring-cari")) { saring.cari = ev.target.value.trim(); terapkanCalon(); } };
    gambar();
  },
});
