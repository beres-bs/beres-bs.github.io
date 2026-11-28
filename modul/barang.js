/* Modul: Master Barang Persediaan — daftar nama barang per kelompok.
   Hanya Admin yang menambah / mengubah (config.hanyaAdmin); peran lain melihat & memilihnya di Barang Masuk/Keluar.
   Admin bisa mengambil barang dari:
     - PDF DPA / DPA Perubahan RINCIAN BELANJA per sub-kegiatan → nama ("Spesifikasi"), satuan, kelompok (dari rekening),
       HARGA SATUAN DPA dan VOLUME (koefisien) per sub-kegiatan
     - rincian Kontrak / SP yang ada di menu Kontrak (TA berjalan) → HARGA PRODUK + PPN dan JUMLAH barang per kontrak
   Disimpan per tahun anggaran di barang.dpa["<TA>|<kode sub>"] dan barang.kontrak["<TA>|<id kontrak>"];
   tabel menampilkan harga (rata-rata tertimbang) & total volume/jumlah TA yang sedang dibuka. */
(function () {
  const urutKel = App.K.kelompok || [];
  const T = () => String(App.K.tahun);
  const entriTA = (peta, jenis) => jenis === "dpa" ? App.dpaBerlaku(peta, T(), null) : App.kontrakBerlaku(peta, T(), null, null);
  const jumlahV = (peta, jenis) => entriTA(peta, jenis).reduce((s, e) => s + (Number(e.v) || 0), 0);
  const hargaRata = (peta, jenis) => {
    const e = entriTA(peta, jenis).filter((x) => Number(x.h));
    if (!e.length) return "";
    const v = e.reduce((s, x) => s + (Number(x.v) || 0), 0);
    return Math.round((v ? e.reduce((s, x) => s + x.h * (Number(x.v) || 0), 0) / v : e[0].h) * 100) / 100;
  };
  const KOLOM = [
    { key: "nama", label: "Nama barang", tipe: "teks", wajib: true },
    { key: "kelompok", label: "Kelompok", tipe: "pilih", pilihan: urutKel, wajib: true },
    { key: "satuan", label: "Satuan", tipe: "teks", bawaan: "Buah", petunjuk: "Contoh: Buah, Rim, Kotak, Lembar, Pak" },
    { key: "kode", label: "Kode barang (opsional)", tipe: "teks", sembunyiDiTabel: true },
    { key: "hargaDpa", label: "Harga satuan DPA (Rp)", tipe: "rupiah", hitung: (r) => hargaRata(r.dpa, "dpa") },
    { key: "volDpa", label: "Volume DPA", tipe: "angka", hitung: (r) => jumlahV(r.dpa, "dpa") || "" },
    { key: "hargaKontrak", label: "Harga kontrak + PPN (Rp)", tipe: "rupiah", hitung: (r) => hargaRata(r.kontrak, "kontrak") },
    { key: "jmlKontrak", label: "Jumlah kontrak", tipe: "angka", hitung: (r) => jumlahV(r.kontrak, "kontrak") || "" },
  ];
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

  // tebakan kelompok untuk barang dari Kontrak (rincian SP tidak memuat rekening)
  const TEBAK = [
    ["Bahan Komputer", /tinta|toner|cartridge|catridge|flash ?disk|hard ?dis[kc]|mouse|keyboard|\bcd\b|dvd|ribbon|usb/i],
    ["Kertas dan Cover", /kertas|hvs|amplop|\bncr\b|sticky|post.?it|karton|cover|manila|kalkir/i],
    ["Benda Pos", /mat[e]?rai|perangko/i],
    ["Bahan Cetak", /cetak|spanduk|banner|baliho|stiker|sticker|sertifikat|piagam|blanko|kop surat|foto ?kopi|fotocopy|penjilidan|jilid/i],
    ["Alat Listrik", /lampu|kabel|stop ?kontak|terminal listrik|baterai|batu baterai|saklar|fitting|steker/i],
    ["Suku Cadang Alat Angkutan", /\bban\b|oli\b|\baki\b|kampas|busi|filter oli/i],
    ["Perabot Kantor", /tissue|tisu|sapu|pel\b|serok|sabun|hand ?soap|pembersih|pengharum|pewangi|kantong plastik|kotak sampah|tempat sampah|pencuci|gelas|piring|sendok/i],
    ["Alat Tulis Kantor", /pulpen|ballpoint|bolpoin|pensil|pencil|\bpena\b|spidol|marker|\bmap\b|binder|clip|klip|stapler|staples|lakban|isolasi|\blem\b|penggaris|cutter|rautan|box ?file|ordner|odner|tipe.?x|correction|penghapus|stabilo|highlighter|memoboard|gunting/i],
  ];
  const BUKAN = /jasa|sewa|makan|minum|snack|kudapan|konsumsi|nasi|honor|pemeliharaan|maintenance|hosting|server|domain|servis|service|perjalanan|transport|penginapan|hotel|langganan|internet|petugas|pramusaji|sopir|advertorial|publikasi|berita|plugin/i;
  const tebakKelompok = (nama) => { const t = TEBAK.find(([k, re]) => re.test(nama) && urutKel.includes(k)); return t ? t[0] : ""; };

  /* PPN pada SP e-Katalog: tertulis "12%", tetapi sejak 2025 dihitung 12% × DPP 11/12 = 11% efektif
     (total SP = harga × 1,11). Tarif dicek terhadap nilai kontrak: dipilih yang paling mendekati. */
  function tarifPpn(k) {
    const it = k.rincian || [];
    const kena = it.filter((x) => /\d/.test(x.ppn || "")), bebas = it.filter((x) => !/\d/.test(x.ppn || ""));
    const sub = (a) => a.reduce((s, x) => s + (x.jumlah || 0) * (x.harga || 0), 0);
    const tertulis = kena.length ? App.angka((kena[0].ppn.match(/\d+/) || [12])[0]) / 100 : 0.12;
    const calon = [...new Set([tertulis === 0.12 ? 0.11 : tertulis, tertulis])];
    const nilai = Number(k.nilai) || 0;
    if (!kena.length) {
      // tidak ada keterangan PPN per item (mis. adendum): tebak dari nilai kontrak
      const s = sub(it);
      if (!s || !nilai) return { tarif: 0, pasti: false };
      const r = nilai / s - 1;
      const t = [0, ...calon].sort((a, b) => Math.abs(a - r) - Math.abs(b - r))[0];
      return { tarif: Math.abs(t - r) < 0.004 ? t : 0, pasti: Math.abs(t - r) < 0.004, semua: true };
    }
    if (!nilai) return { tarif: calon[0], pasti: false };
    const harap = (t) => sub(bebas) + sub(kena) * (1 + t);
    const t = calon.sort((a, b) => Math.abs(harap(a) - nilai) - Math.abs(harap(b) - nilai))[0];
    return { tarif: t, pasti: Math.abs(harap(t) - nilai) <= Math.max(5, nilai * 0.002) };
  }

  // tambah entri ke peta (kunci sama dari file sama → dijumlah; DPA Perubahan mengalahkan DPA murni)
  function gabungEntri(peta, kunci, e) {
    const x = peta[kunci];
    if (!x) { peta[kunci] = Object.assign({}, e); return; }
    if (x.f === e.f) {
      const v = (Number(x.v) || 0) + (Number(e.v) || 0);
      const punyaVa = x.va != null || e.va != null;
      const va = (x.va != null ? x.va : Number(x.v) || 0) + (e.va != null ? e.va : Number(e.v) || 0);
      x.h = v ? ((x.h || 0) * (x.v || 0) + (e.h || 0) * (e.v || 0)) / v : e.h; x.v = v;
      if (punyaVa) x.va = va;
      return;
    }
    if (x.j === "DPPA" && e.j === "DPA") return;
    peta[kunci] = Object.assign({}, e);
  }

  /* Jendela periksa: calon barang (baru & yang sudah ada) → centang → simpan */
  async function periksa(judul, calon, info, opsi) {
    opsi = opsi || {};
    const ada = await App.db.semua("barang");
    const sudah = new Map(ada.map((b) => [norm(b.nama), b]));
    const peta = new Map();
    calon.forEach((c) => {
      const k = norm(c.nama);
      if (!k) return;
      let x = peta.get(k);
      if (!x) peta.set(k, (x = Object.assign({}, c, { sumber: [], dpa: {}, kontrak: {} })));
      if (c.sumber && !x.sumber.includes(c.sumber)) x.sumber.push(c.sumber);
      if (!x.kelompok && c.kelompok) x.kelompok = c.kelompok;
      if (!x.satuan && c.satuan) x.satuan = c.satuan;
      if (c.pakai !== false) x.pakai = true;
      if (c.dpa) gabungEntri(x.dpa, c.dpa.kunci, c.dpa.e);
      if (c.kontrak) gabungEntri(x.kontrak, c.kontrak.kunci, c.kontrak.e);
    });
    const semua = [...peta.values()].map((c) => Object.assign(c, { lama: sudah.get(norm(c.nama)) || null }))
      .sort((a, b) => !!a.lama - !!b.lama || (urutKel.indexOf(a.kelompok) + 1 || 99) - (urutKel.indexOf(b.kelompok) + 1 || 99) || a.nama.localeCompare(b.nama, "id"));
    const nBaru = semua.filter((c) => !c.lama).length, nLama = semua.length - nBaru;
    const ringkasEntri = (e) => { if (!e.length) return null; const v = e.reduce((s, x) => s + (Number(x.v) || 0), 0); return { v, h: v ? e.reduce((s, x) => s + (x.h || 0) * (Number(x.v) || 0), 0) / v : e[0].h }; };

    const dlg = document.createElement("dialog");
    dlg.style.width = "min(1180px, calc(100vw - 24px))";
    const opsiKel = (v) => '<option value="">— pilih kelompok —</option>' + urutKel.map((k) => `<option${k === v ? " selected" : ""}>${App.esc(k)}</option>`).join("");
    const kolH = opsi.jenis === "kontrak" ? ["Harga + PPN (Rp)", "Jumlah"] : ["Harga satuan DPA (Rp)", "Volume"];
    dlg.innerHTML = `<div class="dialog-kepala">${App.esc(judul)}</div>
      <div class="dialog-isi" style="max-height:70vh">
        ${(info || []).map((t) => `<div class="pita">${t}</div>`).join("")}
        <p class="kecil"><b>${nBaru}</b> barang baru${nLama ? `, <b>${nLama}</b> sudah ada di Master Barang (harga &amp; ${opsi.jenis === "kontrak" ? "jumlah" : "volume"}-nya diperbarui)` : ""}. Nama, kelompok dan satuan barang baru boleh diubah. Yang tidak dicentang tidak disimpan.</p>
        ${semua.length ? `<div class="baris-alat"><button class="tombol kecil-btn" type="button" data-centang="1">☑ Centang semua</button><button class="tombol kecil-btn" type="button" data-centang="0">☐ Hapus centang</button><span class="kecil jml-centang"></span></div>
        <div class="tabel-bungkus"><table class="edit-item"><thead><tr><th style="width:32px"></th><th>Nama barang</th><th style="width:220px">Kelompok</th><th style="width:90px">Satuan</th><th class="angka" style="width:120px">${kolH[0]}</th><th class="angka" style="width:80px">${kolH[1]}</th><th>Sumber</th></tr></thead><tbody>
          ${semua.map((c, i) => { const r = ringkasEntri(opsi.jenis === "kontrak" ? Object.values(c.kontrak) : App.dpaBerlaku(c.dpa, T(), null)) || {}; const kunci = c.lama ? " disabled" : "";
            return `<tr data-i="${i}"><td class="tengah"><input type="checkbox" data-pakai${c.pakai && (c.kelompok || c.lama) ? " checked" : ""}></td>
            <td><input data-f="nama" value="${App.esc(c.lama ? c.lama.nama : c.nama)}"${kunci}>${c.lama ? '<div class="kecil">✅ sudah ada — diperbarui</div>' : ""}</td>
            <td><select data-f="kelompok"${kunci}>${opsiKel(c.lama ? c.lama.kelompok : c.kelompok)}</select></td>
            <td><input data-f="satuan" value="${App.esc(c.lama ? c.lama.satuan || "" : c.satuan || "")}" placeholder="Buah"${kunci}></td>
            <td class="angka">${r.h ? App.rp(Math.round(r.h * 100) / 100) : "-"}</td><td class="angka">${r.v ? App.rp(r.v) : "-"}</td>
            <td class="kecil">${App.esc(c.sumber.slice(0, 3).join("; ") + (c.sumber.length > 3 ? " … (+" + (c.sumber.length - 3) + ")" : ""))}${c.catatan ? `<br><span style="color:var(--bahaya)">${App.esc(c.catatan)}</span>` : ""}</td></tr>`; }).join("")}
        </tbody></table></div>` : '<p class="kosong">Tidak ada barang.</p>'}
      </div>
      <div class="dialog-kaki"><span style="flex:1"></span><button class="tombol" type="button" data-tutup>Tutup</button>${semua.length ? '<button class="tombol utama" type="button" data-simpan>💾 Simpan</button>' : ""}</div>`;
    document.body.appendChild(dlg);
    let tersimpan = 0;
    return new Promise((selesai) => {
      dlg.addEventListener("close", () => { dlg.remove(); selesai(tersimpan); });
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      const hitung = () => {
        const n = dlg.querySelectorAll("[data-pakai]:checked").length;
        const j = dlg.querySelector(".jml-centang"); if (j) j.textContent = n + " dicentang";
        const t = dlg.querySelector("[data-simpan]"); if (t) { t.textContent = "💾 Simpan " + n + " barang ke Master Barang"; t.disabled = !n && !opsi.bersihkan; }
      };
      dlg.querySelectorAll("[data-centang]").forEach((b) => (b.onclick = () => { dlg.querySelectorAll("[data-pakai]").forEach((c) => (c.checked = b.dataset.centang === "1")); hitung(); }));
      dlg.addEventListener("change", (e) => {
        if (e.target.matches('select[data-f="kelompok"]') && e.target.value) e.target.closest("tr").querySelector("[data-pakai]").checked = true;
        hitung();
      });
      hitung();
      const tSimpan = dlg.querySelector("[data-simpan]");
      if (tSimpan) tSimpan.onclick = async () => {
        const p = App.pengguna || {}, oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""), kini = new Date().toISOString();
        const daftar = new Map(), dipakai = new Set(sudah.keys());
        const pasangEntri = (doc, c) => {
          doc.dpa = Object.assign({}, doc.dpa || {});
          Object.keys(doc.dpa).forEach((k) => { if (k.split("|").length === 2 && (doc.dpa[k] || {}).j === "DPPA") { if (!doc.dpa[k + "|P"]) doc.dpa[k + "|P"] = doc.dpa[k]; delete doc.dpa[k]; } });
          Object.entries(c.dpa).forEach(([k, e]) => gabungEntri(doc.dpa, k, Object.assign({}, e, { f: "_" + e.f })));   // file baru menimpa simpanan lama
          if (opsi.jenis === "kontrak") {
            // kontrak TA ini dibangun ulang dari data Kontrak saat ini
            doc.kontrak = Object.fromEntries(Object.entries(doc.kontrak || {}).filter(([k]) => k.split("|")[0] !== T()));
            Object.assign(doc.kontrak, c.kontrak);
          }
        };
        for (const tr of dlg.querySelectorAll("tbody tr")) {
          if (!tr.querySelector("[data-pakai]").checked) continue;
          const c = semua[Number(tr.dataset.i)];
          if (c.lama) { const doc = Object.assign({}, c.lama, { _oleh: oleh, _waktu: kini }); pasangEntri(doc, c); daftar.set(doc.id, doc); continue; }
          const g = (f) => tr.querySelector(`[data-f="${f}"]`).value.trim();
          const nama = g("nama"), kelompok = g("kelompok");
          if (!nama) return App.toast("Ada barang dicentang tanpa nama.");
          if (!kelompok) { tr.querySelector('[data-f="kelompok"]').focus(); return App.toast("“" + nama + "”: pilih kelompoknya dulu."); }
          const k = norm(nama);
          if (dipakai.has(k)) continue;
          dipakai.add(k);
          const doc = { id: "brg_" + k.slice(0, 60), nama, kelompok, satuan: g("satuan") || "Buah", _sumber: c.sumber.slice(0, 5).join("; "),
            _oleh: oleh, _waktu: kini, _dibuatOleh: oleh, _dibuatWaktu: kini };
          pasangEntri(doc, c);
          daftar.set(doc.id, doc);
        }
        // kontrak yang sudah dihapus / barangnya tidak ada lagi: bersihkan jumlah kontrak TA ini
        if (opsi.jenis === "kontrak") ada.forEach((b) => {
          if (daftar.has(b.id) || semua.some((c) => c.lama && c.lama.id === b.id)) return;
          if (Object.keys(b.kontrak || {}).some((k) => k.split("|")[0] === T()))
            daftar.set(b.id, Object.assign({}, b, { kontrak: Object.fromEntries(Object.entries(b.kontrak).filter(([k]) => k.split("|")[0] !== T())), _oleh: oleh, _waktu: kini }));
        });
        if (!daftar.size) return App.toast("Tidak ada yang disimpan.");
        tSimpan.disabled = true;
        try {
          const list = [...daftar.values()];
          list.forEach((d) => { Object.values(d.dpa || {}).forEach((e) => delete e.f); Object.values(d.kontrak || {}).forEach((e) => delete e.f); });
          await App.db.simpanBanyak("barang", list);
          App.db.lupakan("barang");
          tersimpan = list.length;
          const nB = list.filter((d) => !sudah.has(norm(d.nama))).length;
          App.toast("✅ " + nB + " barang baru ditambahkan" + (list.length - nB ? ", " + (list.length - nB) + " barang diperbarui" : "") + ".", 6000);
          dlg.close();
        } catch (x) {
          tSimpan.disabled = false;
          App.toast(/permission|insufficient/i.test(x.message || "") ? "Hanya Admin yang boleh mengubah Master Barang." : "Gagal menyimpan: " + x.message, 7000);
        }
      };
      dlg.showModal();
    });
  }

  // dari PDF DPA / DPPA Rincian Belanja (boleh banyak file sekaligus)
  App.imporBarangDpa = async (files) => {
    if (!App.bacaDpaRincian) return App.toast("Modul Impor Data belum aktif (config.js).", 6000);
    App.toast("Membaca " + files.length + " file DPA…", 30000);
    const calon = [], info = [];
    for (const f of files) {
      try {
        const H = await App.bacaDpaRincian(f);
        const j = H.perubahan ? "DPPA" : "DPA";
        const kunci = T() + "|" + (H.subKode || f.name) + (H.perubahan ? "|P" : "");
        H.item.forEach((x) => calon.push({ nama: x.nama, kelompok: x.kelompok, satuan: x.satuan, sumber: j + " " + (H.subKode || f.name), pakai: true,
          dpa: { kunci, e: { v: x.volume || 0, h: x.harga || 0, s: x.satuan || "", j, d: H.tanggal || "", f: f.name } } }));
        const nilai = H.item.reduce((s, x) => s + (x.volume || 0) * (x.harga || 0), 0);
        info.push(`📄 ${App.esc(f.name)}: ${j}${H.tanggal ? " (disahkan " + App.esc(H.tanggal) + ")" : ""} ${App.esc(H.subKode + " " + H.subNama)} — <b>${H.item.length}</b> barang persediaan, Rp ${App.rp(nilai)}${H.lain ? ` · ${H.lain} belanja lain (makan minum, natura, jasa) dilewati` : ""}${H.peringatan.length ? " · " + H.peringatan.map(App.esc).join("; ") : ""}`);
      } catch (e) { info.push("❌ " + App.esc(f.name) + ": " + App.esc(e.message)); }
    }
    if (files.length > 1) info.push("Harga = harga satuan DPA; volume = koefisien. DPA murni dan DPA Perubahan disimpan terpisah: laporan sebelum tanggal pengesahan DPA Perubahan memakai DPA murni, sesudahnya DPA Perubahan. Volume dari beberapa sub-kegiatan dijumlah.");
    const n = await periksa("⤒ Ambil barang dari DPA (TA " + T() + ")", calon, info, { jenis: "dpa" });
    if (n) App.segarkan();
  };

  // dari rincian Kontrak / SP (TA berjalan): harga produk + PPN dan jumlah barang
  App.imporBarangKontrak = async () => {
    const kontrak = await App.db.semua("kontrak").catch(() => []);
    const calon = [], ragu = [];
    kontrak.forEach((k) => {
      const it = k.rincian || [];
      if (!it.length) return;
      const ppn = tarifPpn(k);
      if (!ppn.pasti) ragu.push(k.noSp || k.paket);
      it.forEach((x) => {
        if (!x.nama || /ongkos kirim/i.test(x.nama)) return;
        const kenaPpn = ppn.semua ? ppn.tarif > 0 : /\d/.test(x.ppn || "");
        const hPpn = Math.round((x.harga || 0) * (1 + (kenaPpn ? ppn.tarif : 0)) * 100) / 100;
        const bukan = BUKAN.test(x.nama) && !tebakKelompok(x.nama);
        const kel = bukan ? "" : tebakKelompok(x.nama);
        calon.push({ nama: x.nama, kelompok: kel, satuan: x.satuan || "", sumber: k.noSp || k.paket || "Kontrak", pakai: !bukan,
          catatan: bukan ? "kemungkinan bukan barang persediaan" : !kel ? "pilih kelompoknya" : "",
          kontrak: { kunci: T() + "|" + k.id, e: Object.assign({ v: x.jumlah || 0, h: hPpn, hp: x.harga || 0, ppn: kenaPpn ? ppn.tarif : 0, sp: k.noSp || "", f: k.id },
            x.jumlahLama != null && x.jumlahLama !== x.jumlah ? { va: x.jumlahLama } : {}) } });
      });
    });
    const jmlK = kontrak.filter((k) => (k.rincian || []).length).length;
    const info = [`${jmlK} kontrak ber-rincian di TA ${T()}, ${calon.length} baris barang. Harga = harga produk + PPN (SP “PPN 12%” dihitung 11% efektif — DPP 11/12 — sesuai nilai total SP). Kelompok ditebak dari nama barang, periksa sebelum menyimpan.`];
    if (ragu.length) info.push("⚠ PPN tidak bisa dipastikan dari nilai total untuk: " + ragu.slice(0, 6).map(App.esc).join(", ") + (ragu.length > 6 ? " …" : "") + " (mungkin ada ongkos kirim) — periksa harganya.");
    const n = await periksa("⤒ Ambil barang dari Kontrak (TA " + T() + ")", calon, info, { jenis: "kontrak", bersihkan: true });
    if (n) App.segarkan();
  };

  App.daftarModul({
    id: "barang",
    judul: "Master Barang",
    ikon: "🏷️",
    koleksi: ["barang"],
    kolom: KOLOM,
    async tampil(el) {
      await App.crud(el, {
        judul: "Master Barang Persediaan",
        judulSatuan: "Barang",
        keterangan: "Daftar nama barang persediaan. Kolom harga & volume menunjukkan anggaran (DPA) dan kontrak TA " + T() +
          "; harga perolehan sebenarnya tetap diisi di Barang Masuk." +
          (App.bolehTulis("barang") ? " Barang, harga dan volume bisa diambil langsung dari PDF DPA Rincian Belanja atau dari rincian Kontrak." : " Hanya Admin yang menambah / mengubah Master Barang."),
        koleksi: "barang",
        kolom: KOLOM,
        saring: { key: "kelompok", label: "kelompok", pilihan: urutKel },
        urut: (a, b) => urutKel.indexOf(a.kelompok) - urutKel.indexOf(b.kelompok) || String(a.nama).localeCompare(b.nama, "id"),
        alatTambahan: (bilah, ctx) => {
          if (!ctx.bisaTulis) return;
          bilah.innerHTML = '<button class="tombol utama" type="button" data-dpa>⤒ Ambil dari DPA (PDF)</button><input type="file" accept=".pdf" multiple hidden>' +
            '<button class="tombol" type="button" data-kontrak>⤒ Ambil dari Kontrak</button>';
          const f = bilah.querySelector("input");
          bilah.querySelector("[data-dpa]").onclick = () => f.click();
          f.onchange = async () => { const fs = [...f.files]; f.value = ""; if (fs.length) await App.imporBarangDpa(fs); };
          bilah.querySelector("[data-kontrak]").onclick = () => App.imporBarangKontrak();
        },
        async sebelumHapus(id) {
          const pakai = (await App.db.semua("masuk")).some((r) => r.barang === id) || (await App.db.semua("keluar")).some((r) => r.barang === id);
          if (pakai) { App.toast("Barang ini sudah dipakai di Barang Masuk/Keluar, jadi tidak bisa dihapus.", 5000); return false; }
          return true;
        },
      });
    },
  });
})();
