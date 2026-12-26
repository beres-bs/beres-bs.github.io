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
    { key: "alias", label: "Nama lain (di SP / DPA)", tipe: "teks", hitung: (r) => (r.alias || []).join("; "), sembunyiDiTabel: true },
    { key: "hargaDpa", label: "Harga satuan DPA (Rp)", tipe: "rupiah", hitung: (r) => hargaRata(r.dpa, "dpa") },
    { key: "volDpa", label: "Volume DPA", tipe: "angka", hitung: (r) => jumlahV(r.dpa, "dpa") || "" },
    { key: "hargaKontrak", label: "Harga kontrak + PPN (Rp)", tipe: "rupiah", hitung: (r) => hargaRata(r.kontrak, "kontrak") },
    { key: "jmlKontrak", label: "Jumlah kontrak", tipe: "angka", hitung: (r) => jumlahV(r.kontrak, "kontrak") || "" },
  ];
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

  // tebakan kelompok untuk barang dari Kontrak (rincian SP tidak memuat rekening)
  const TEBAK = [
    ["Bahan Cetak", /foto\s*(kopi|copy)|jilid/i],   // sebelum "kertas" & "cover": Foto Kopi Kertas, Penjilidan + Cover
    ["Bahan Komputer", /tinta|toner|cartridge|catridge|flash ?disk|hard ?dis[kc]|mouse|keyboard|\bcd\b|dvd|ribbon|usb/i],
    ["Kertas dan Cover", /kertas|hvs|amplop|\bncr\b|sticky|post.?it|karton|cover|manila|kalkir/i],
    ["Benda Pos", /mat[e]?rai|perangko/i],
    ["Bahan Cetak", /cetak|spanduk|banner|baliho|stiker|sticker|sertifikat|piagam|blanko|kop surat|foto ?kopi|fotocopy|penjilidan|jilid/i],
    ["Alat Listrik", /lampu|kabel|stop ?kontak|terminal listrik|baterai|batu baterai|saklar|fitting|steker/i],
    ["Suku Cadang Alat Angkutan", /\bban\b|oli\b|\baki\b|kampas|busi|filter oli/i],
    ["Perabot Kantor", /tissue|tisu|sapu|pel\b|serok|sabun|hand ?soap|pembersih|pengharum|pewangi|kantong plastik|kotak sampah|tempat sampah|pencuci|\bgelas\b|piring|sendok/i],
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
      // riwayat volume adendum [[tgl, v], …]: dijumlah per tanggal
      if (x.vr || e.vr) {
        const r = (y) => y.vr || [["", Number(y.v) || 0]];
        const pada = (arr, t) => { const a = arr.filter((q) => !q[0] || q[0] <= t).pop(); return a ? Number(a[1]) || 0 : 0; };
        const tgl = [...new Set(r(x).concat(r(e)).map((q) => q[0]))].sort();
        x.vr = tgl.map((t) => [t, pada(r(x), t) + pada(r(e), t)]);
      }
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
    // nama barang + nama lain (alias) → barang; nama lain tercatat saat barang SP/DPA disamakan dengan barang yang sudah ada
    // Satu nama bisa ada di beberapa kelompok (mis. Amplop di ATK pada satu sub-kegiatan, di Kertas & Cover pada sub lain):
    // kelompok MENGIKUTI REKENING DPA, jadi tiap kelompok = barang tersendiri ("varian").
    const varian = new Map();
    const tambahVar = (k, b) => { const a = varian.get(k) || []; if (!a.includes(b)) a.push(b); varian.set(k, a); };
    ada.forEach((b) => { tambahVar(norm(b.nama), b); (b.alias || []).forEach((a) => tambahVar(norm(a), b)); });
    const sudah = new Map([...varian.entries()].map(([k, a]) => [k, a[0]]));
    const pilihVarian = (c) => {
      const vs = varian.get(norm(c.nama)) || [];
      if (!vs.length) return null;
      if (opsi.jenis === "dpa") return vs.find((b) => b.kelompok === c.kelompok) || null;   // rekening DPA menentukan kelompok
      if (c.tetap) {   // rekening ditetapkan Admin
        const pas = vs.find((b) => b.kelompok === c.kelompok);
        if (pas || c.dua) return pas || null;
        return vs.find((b) => !Object.entries(b.dpa || {}).some(([k, e]) => k.split("|")[1] === c.subKode && Number((e || {}).v) > 0)) || null;
      }
      if (c.subKode) { const v = vs.find((b) => Object.keys(b.dpa || {}).some((k) => k.split("|")[1] === c.subKode)); if (v) return v; }   // ikut DPA sub-kegiatan kontraknya
      return vs.find((b) => b.kelompok === c.kelompok) || vs[0];
    };
    // kemiripan nama (kata yang sama) untuk saran "Samakan dengan barang yang ada"
    const kata = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length >= 2 && !/^(dan|untuk|isi|ukuran|warna|with|the)$/.test(w));
    const skor = (a, b) => { const A = new Set(kata(a)), B = new Set(kata(b)); if (!A.size || !B.size) return 0; let s = 0; A.forEach((w) => { if (B.has(w)) s++; }); return s / Math.max(A.size, B.size); };
    // angka di nama harus sama untuk dipilih otomatis (No. 90 ≠ No. 104, 70 Gsm ≠ 80 Gsm)
    const angkaNama = (s) => kata(s).filter((w) => /\d/.test(w)).sort().join(" ");
    const peta = new Map();
    calon.forEach((c) => {
      if (!norm(c.nama)) return;
      const v = pilihVarian(c);
      const k = norm(c.nama) + "|" + (v ? v.id : c.kelompok || "");
      let x = peta.get(k);
      if (!x) peta.set(k, (x = Object.assign({}, c, { sumber: [], dpa: {}, kontrak: {}, lama: v })));
      if (c.sumber && !x.sumber.includes(c.sumber)) x.sumber.push(c.sumber);
      if (!x.kelompok && c.kelompok) x.kelompok = c.kelompok;
      if (!x.satuan && c.satuan) x.satuan = c.satuan;
      if (c.pakai !== false) x.pakai = true;
      if (c.dpa) gabungEntri(x.dpa, c.dpa.kunci, c.dpa.e);
      if (c.kontrak) gabungEntri(x.kontrak, c.kontrak.kunci, c.kontrak.e);
    });
    const semua = [...peta.values()].map((c) => {
      if (!c.lama && opsi.jenis === "dpa") {
        const lain = (varian.get(norm(c.nama)) || []).filter((b) => b.kelompok !== c.kelompok);
        if (lain.length) c.catatan = "nama sama ada di kelompok " + lain.map((b) => b.kelompok).join(", ") + " — dibuat terpisah sesuai rekening DPA";
      }
      return c;
    })
      .sort((a, b) => !!a.lama - !!b.lama || (urutKel.indexOf(a.kelompok) + 1 || 99) - (urutKel.indexOf(b.kelompok) + 1 || 99) || a.nama.localeCompare(b.nama, "id"));
    const nBaru = semua.filter((c) => !c.lama).length, nLama = semua.length - nBaru;
    semua.forEach((c) => {
      if (c.lama) return;
      c.mirip = ada.filter((b) => (opsi.jenis !== "dpa" && !c.tetap) || b.kelompok === c.kelompok)   // DPA: hanya kelompok (rekening) yang sama
        .map((b) => ({ b, s: skor(c.nama, b.nama) + (b.kelompok && b.kelompok === c.kelompok ? 0.05 : 0), angkaSama: angkaNama(c.nama) === angkaNama(b.nama) }))
        .filter((x) => x.s >= 0.4).sort((x, y) => y.s - x.s || y.angkaSama - x.angkaSama).slice(0, 4);
    });
    // UPLOAD ULANG = MENGGANTI: barang lama yang punya data dari DPA/kontrak yang diunggah ulang tetapi tidak ada lagi di file baru
    const [masukSemua, keluarSemua] = await Promise.all([App.db.semuaLengkap("masuk").catch(() => []), App.db.semuaLengkap("keluar").catch(() => [])]);
    const terpakai = new Set(masukSemua.concat(keluarSemua).map((r) => r.barang));
    const idCalon = new Set(semua.filter((c) => c.lama).map((c) => c.lama.id));   // barang lama yang masih ada di file ini
    const kunciUlang = opsi.kunciDpa || [];
    // entri yang DIGANTI oleh file yang diunggah: kunci sama; DPA Perubahan versi lama berformat "TA|sub|P" (tanpa tanggal di kunci)
    // hanya diganti bila tanggal pengesahannya sama / tidak diketahui — perubahan bertanggal lain tetap disimpan sebagai riwayat
    const kunciUsang = (k, e) => kunciUlang.some((K) => {
      if (k === K) return true;
      const [t, s, p, d] = K.split("|"), q = k.split("|");
      if (p !== "P" || q[0] !== t || q[1] !== s || q[3]) return false;
      if (!(q[2] === "P" || (e || {}).j === "DPPA")) return false;
      const dE = (e || {}).d || "";
      return !dE || !d || dE === d;
    });
    const buangEntri = (b) => {
      const d = Object.assign({}, b);
      if (opsi.jenis === "dpa") d.dpa = Object.fromEntries(Object.entries(b.dpa || {}).filter(([k, e]) => !kunciUsang(k, e)));
      if (opsi.jenis === "kontrak") d.kontrak = Object.fromEntries(Object.entries(b.kontrak || {}).filter(([k]) => k.split("|")[0] !== T() || /^man:/.test(k.split("|")[1] || "")));
      return d;
    };
    const usang = ada.filter((b) => !idCalon.has(b.id) && (opsi.jenis === "dpa"
      ? Object.entries(b.dpa || {}).some(([k, e]) => kunciUsang(k, e))
      : opsi.jenis === "kontrak" && Object.keys(b.kontrak || {}).some((k) => k.split("|")[0] === T() && !/^man:/.test(k.split("|")[1] || ""))));
    const kosongSemua = (d) => !Object.keys(d.dpa || {}).length && !Object.keys(d.kontrak || {}).length;
    const bisaDihapus = usang.filter((b) => b._sumber && !terpakai.has(b.id) && kosongSemua(buangEntri(b)));
    const ringkasEntri = (e) => { if (!e.length) return null; const v = e.reduce((s, x) => s + (Number(x.v) || 0), 0); return { v, h: v ? e.reduce((s, x) => s + (x.h || 0) * (Number(x.v) || 0), 0) / v : e[0].h }; };

    const dlg = document.createElement("dialog");
    dlg.style.width = "min(1180px, calc(100vw - 24px))";
    const opsiKel = (v) => '<option value="">— pilih kelompok —</option>' + urutKel.map((k) => `<option${k === v ? " selected" : ""}>${App.esc(k)}</option>`).join("");
    const kolH = opsi.jenis === "kontrak" ? ["Harga + PPN (Rp)", "Jumlah"] : ["Harga satuan DPA (Rp)", "Volume"];
    dlg.innerHTML = `<div class="dialog-kepala">${App.esc(judul)}</div>
      <div class="dialog-isi" style="max-height:70vh">
        ${(info || []).map((t) => `<div class="pita">${t}</div>`).join("")}
        <p class="kecil"><b>${nBaru}</b> barang baru${nLama ? `, <b>${nLama}</b> sudah ada di Master Barang (harga &amp; ${opsi.jenis === "kontrak" ? "jumlah" : "volume"}-nya diperbarui)` : ""}. Nama, kelompok dan satuan barang baru boleh diubah. Yang tidak dicentang tidak disimpan.</p>
        ${usang.length ? `<div class="pita">⚠ <b>${usang.length}</b> barang tidak ada lagi di ${opsi.jenis === "dpa" ? "DPA" : "Kontrak"} yang diunggah ulang — data ${opsi.jenis === "dpa" ? "DPA" : "kontrak"}-nya dihapus: <span class="kecil">${usang.slice(0, 12).map((b) => App.esc(b.nama)).join(" · ")}${usang.length > 12 ? " …" : ""}</span>
          ${bisaDihapus.length ? `<br><label class="centang-ringan"><input type="checkbox" data-hapus-usang checked> Hapus juga <b>${bisaDihapus.length}</b> barang itu dari Master Barang (tidak ada di DPA/kontrak lain dan belum dipakai di Barang Masuk/Keluar)</label>` : ""}</div>` : ""}
        ${semua.length ? `<div class="baris-alat"><button class="tombol kecil-btn" type="button" data-centang="1">☑ Centang semua</button><button class="tombol kecil-btn" type="button" data-centang="0">☐ Hapus centang</button><span class="kecil jml-centang"></span></div>
        <div class="tabel-bungkus"><table class="edit-item"><thead><tr><th style="width:32px"></th><th>Nama barang</th><th style="width:220px">Kelompok</th><th style="width:90px">Satuan</th><th class="angka" style="width:120px">${kolH[0]}</th><th class="angka" style="width:80px">${kolH[1]}</th><th style="width:230px">Samakan dengan barang yang ada</th><th>Sumber</th></tr></thead><tbody>
          ${semua.map((c, i) => { const r = ringkasEntri(opsi.jenis === "kontrak" ? Object.values(c.kontrak) : App.dpaBerlaku(c.dpa, T(), null)) || {}; const kunci = c.lama ? " disabled" : "";
            return `<tr data-i="${i}"><td class="tengah"><input type="checkbox" data-pakai${c.pakai && (c.kelompok || c.lama) ? " checked" : ""}></td>
            <td><input data-f="nama" value="${App.esc(c.lama ? c.lama.nama : c.nama)}"${kunci}>${c.lama ? '<div class="kecil">✅ sudah ada — diperbarui</div>' : ""}</td>
            <td><select data-f="kelompok"${kunci}>${opsiKel(c.lama ? c.lama.kelompok : c.kelompok)}</select></td>
            <td><input data-f="satuan" value="${App.esc(c.lama ? c.lama.satuan || "" : c.satuan || "")}" placeholder="Buah"${kunci}></td>
            <td class="angka">${r.h ? App.rp(Math.round(r.h * 100) / 100) : "-"}</td><td class="angka">${r.v ? App.rp(r.v) : "-"}</td>
            <td>${c.lama ? '<span class="kecil">—</span>' : `<select data-gabung style="width:100%"><option value="">➕ Jadikan barang baru</option>${(c.mirip || []).map((x, j) => `<option value="${App.esc(x.b.id)}"${j === 0 && x.s >= 0.75 && x.angkaSama ? " selected" : ""}>↪ ${App.esc(x.b.nama)} (${Math.round(Math.min(1, x.s) * 100)}% mirip)</option>`).join("")}<option value="_pilih">🔍 Pilih barang lain…</option></select>`}</td>
            <td class="kecil">${App.esc(c.sumber.slice(0, 3).join("; ") + (c.sumber.length > 3 ? " … (+" + (c.sumber.length - 3) + ")" : ""))}${c.catatan ? `<br><span style="color:var(--bahaya)">${App.esc(c.catatan)}</span>` : ""}</td></tr>`; }).join("")}
        </tbody></table></div>` : '<p class="kosong">Tidak ada barang.</p>'}
      </div>
      <div class="dialog-kaki"><span style="flex:1"></span><button class="tombol" type="button" data-tutup>Tutup</button>${semua.length || usang.length ? '<button class="tombol utama" type="button" data-simpan>💾 Simpan</button>' : ""}</div>`;
    document.body.appendChild(dlg);
    let tersimpan = 0;
    return new Promise((selesai) => {
      dlg.addEventListener("close", () => { dlg.remove(); selesai(tersimpan); });
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      const hitung = () => {
        const n = dlg.querySelectorAll("[data-pakai]:checked").length;
        const j = dlg.querySelector(".jml-centang"); if (j) j.textContent = n + " dicentang";
        const t = dlg.querySelector("[data-simpan]"); if (t) { t.textContent = "💾 Simpan " + n + " barang ke Master Barang"; t.disabled = !n && !opsi.bersihkan && !usang.length; }
      };
      dlg.querySelectorAll("[data-centang]").forEach((b) => (b.onclick = () => { dlg.querySelectorAll("[data-pakai]").forEach((c) => (c.checked = b.dataset.centang === "1")); hitung(); }));
      const tandaiGabung = (sel) => {
        const tr = sel.closest("tr"), gab = !!sel.value && sel.value !== "_pilih";
        ["nama", "kelompok", "satuan"].forEach((f) => { const x = tr.querySelector(`[data-f="${f}"]`); if (x) x.disabled = gab; });
        if (gab) tr.querySelector("[data-pakai]").checked = true;
      };
      dlg.addEventListener("change", (e) => {
        if (e.target.matches('select[data-f="kelompok"]') && e.target.value) e.target.closest("tr").querySelector("[data-pakai]").checked = true;
        if (e.target.matches("[data-gabung]")) {
          if (e.target.value === "_pilih") {
            // isi daftar lengkap barang (urut nama) ke pilihan
            const sel = e.target;
            ada.slice().sort((a, b) => String(a.nama).localeCompare(b.nama, "id")).forEach((b) => { if (![...sel.options].some((o) => o.value === b.id)) sel.add(new Option("↪ " + b.nama + " — " + (b.kelompok || ""), b.id)); });
            sel.value = ""; App.toast("Daftar semua barang sudah dimuat di pilihan — pilih barangnya.", 4000);
          }
          tandaiGabung(e.target);
        }
        hitung();
      });
      dlg.querySelectorAll("[data-gabung]").forEach(tandaiGabung);
      hitung();
      const tSimpan = dlg.querySelector("[data-simpan]");
      if (tSimpan) tSimpan.onclick = async () => {
        const p = App.pengguna || {}, oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""), kini = new Date().toISOString();
        const daftar = new Map(), dipakai = new Set(sudah.keys()), dibangun = new Set();
        const gabungKe = (b0, c) => {
          const doc = daftar.get(b0.id) || Object.assign({}, b0, { _oleh: oleh, _waktu: kini });
          const nc = norm(c.nama);
          if (nc !== norm(doc.nama) && !(doc.alias || []).some((a) => norm(a) === nc)) doc.alias = (doc.alias || []).concat([c.nama]);
          pasangEntri(doc, c);
          daftar.set(doc.id, doc);
        };
        const pasangEntri = (doc, c) => {
          doc.dpa = Object.assign({}, doc.dpa || {});
          Object.keys(doc.dpa).forEach((k) => { if (k.split("|").length === 2 && (doc.dpa[k] || {}).j === "DPPA") { if (!doc.dpa[k + "|P"]) doc.dpa[k + "|P"] = doc.dpa[k]; delete doc.dpa[k]; } });
          Object.entries(c.dpa).forEach(([k, e]) => gabungEntri(doc.dpa, k, Object.assign({}, e, { f: "_" + e.f })));   // file baru menimpa simpanan lama
          if (opsi.jenis === "kontrak") {
            // kontrak TA ini dibangun ulang dari data Kontrak saat ini (sekali per barang — beberapa nama SP bisa digabung ke satu barang)
            if (!dibangun.has(doc.id)) {
              doc.kontrak = Object.fromEntries(Object.entries(doc.kontrak || {}).filter(([k]) => k.split("|")[0] !== T() || /^man:/.test(k.split("|")[1] || "")));   // isian manual dipertahankan
              dibangun.add(doc.id);
            }
            Object.entries(c.kontrak).forEach(([k, e]) => gabungEntri(doc.kontrak, k, e));
          }
        };
        for (const tr of dlg.querySelectorAll("tbody tr")) {
          if (!tr.querySelector("[data-pakai]").checked) continue;
          const c = semua[Number(tr.dataset.i)];
          if (c.lama) { gabungKe(c.lama, c); continue; }
          const selG = tr.querySelector("[data-gabung]");
          const tujuan = selG && selG.value && selG.value !== "_pilih" ? ada.find((b) => b.id === selG.value) : null;
          if (tujuan) { gabungKe(tujuan, c); continue; }
          const g = (f) => tr.querySelector(`[data-f="${f}"]`).value.trim();
          const nama = g("nama"), kelompok = g("kelompok");
          if (!nama) return App.toast("Ada barang dicentang tanpa nama.");
          const k = norm(nama);
          if (!kelompok) { tr.querySelector('[data-f="kelompok"]').focus(); return App.toast("“" + nama + "”: pilih kelompoknya dulu."); }
          // nama & kelompok sama dengan barang yang sudah ada / baris lain → digabung, tidak dobel (kelompok beda = barang terpisah)
          const samaPersis = (varian.get(k) || []).find((b) => b.kelompok === kelompok) || [...daftar.values()].find((d) => norm(d.nama) === k && d.kelompok === kelompok);
          if (samaPersis) { gabungKe(samaPersis, c); continue; }
          dipakai.add(k);
          let idBaru = "brg_" + k.slice(0, 60);
          if (ada.some((b) => b.id === idBaru) || daftar.has(idBaru)) idBaru += "_" + norm(kelompok).slice(0, 14);
          const doc = { id: idBaru, nama, kelompok, satuan: g("satuan") || "Buah", _sumber: c.sumber.slice(0, 5).join("; "),
            _oleh: oleh, _waktu: kini, _dibuatOleh: oleh, _dibuatWaktu: kini };
          pasangEntri(doc, c);
          daftar.set(doc.id, doc);
        }
        // barang yang tidak ada lagi di file / kontrak: buang datanya; hapus barangnya bila dicentang & aman
        const cHapus = dlg.querySelector("[data-hapus-usang]");
        const hapusIds = [];
        usang.forEach((b) => {
          if (daftar.has(b.id)) return;   // sudah menerima data baru lewat "samakan dengan"
          if (cHapus && cHapus.checked && bisaDihapus.includes(b)) { hapusIds.push(b.id); return; }
          daftar.set(b.id, Object.assign(buangEntri(b), { _oleh: oleh, _waktu: kini }));
        });
        // DPA Perubahan: barang sub-kegiatan itu yang TIDAK ada lagi di perubahan ini → volume 0 mulai tanggal pengesahannya
        // (tanpa ini barang yang dihapus di perubahan tetap memakai volume DPA murni / perubahan sebelumnya)
        if (opsi.jenis === "dpa") kunciUlang.filter((K) => K.split("|")[2] === "P").forEach((K) => {
          const [t, s, , d] = K.split("|");
          ada.forEach((b0) => {
            if (hapusIds.includes(b0.id)) return;
            const doc = daftar.get(b0.id) || b0;
            const dpa = doc.dpa || {};
            if (dpa[K] || !Object.keys(dpa).some((k) => { const q = k.split("|"); return q[0] === t && q[1] === s; })) return;
            daftar.set(b0.id, Object.assign({}, doc, { dpa: Object.assign({}, dpa, { [K]: { v: 0, h: 0, s: "", j: "DPPA", d: d || "" } }), _oleh: oleh, _waktu: kini }));
          });
        });
        if (!daftar.size && !hapusIds.length) return App.toast("Tidak ada yang disimpan.");
        tSimpan.disabled = true;
        try {
          const list = [...daftar.values()];
          list.forEach((d) => { Object.values(d.dpa || {}).forEach((e) => delete e.f); Object.values(d.kontrak || {}).forEach((e) => delete e.f); });
          if (list.length) await App.db.simpanBanyak("barang", list);
          if (hapusIds.length) await App.db.hapusBanyak("barang", hapusIds);
          App.db.lupakan("barang");
          tersimpan = list.length + hapusIds.length;
          const nB = list.filter((d) => !sudah.has(norm(d.nama))).length;
          App.toast("✅ " + nB + " barang baru ditambahkan" + (list.length - nB ? ", " + (list.length - nB) + " barang diperbarui" : "") + (hapusIds.length ? ", " + hapusIds.length + " barang dihapus" : "") + ".", 6000);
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
  App.imporBarangDpa = async (files, opsiPanggil) => {
    if (!App.bacaDpaRincian) return App.toast("Modul Impor Data belum aktif (config.js).", 6000);
    // files: File, atau { f: File, H: hasil baca } dari Pusat Upload (tanggal pengesahan bisa sudah diisi manual)
    files = files.filter((x) => { const f = x.f || x; return /\.(pdf|xlsx?)$/i.test(f.name) && !/^~\$/.test(f.name); });
    if (!files.length) return App.toast("Tidak ada file PDF / Excel.", 5000);
    const calon = [], info = [], kunciDpa = [], dilewati = [];
    let ke = 0;
    for (const x0 of files) {
      const f = x0.f || x0;
      App.toast(`Membaca file DPA ${++ke}/${files.length}: ${f.name}…`, 60000);
      try {
        const H = x0.H || await App.bacaDpaRincian(f);
        const j = H.perubahan ? "DPPA" : "DPA";
        // DPA Perubahan disimpan per tanggal pengesahan (DPA bisa berubah lebih dari sekali)
        const kunci = T() + "|" + (H.subKode || f.name) + (H.perubahan ? "|P" + (H.tanggal ? "|" + H.tanggal : "") : "");
        if (H.subKode && !kunciDpa.includes(kunci)) kunciDpa.push(kunci);
        H.item.forEach((x) => calon.push({ nama: x.nama, kelompok: x.kelompok, satuan: x.satuan, sumber: j + " " + (H.subKode || f.name), pakai: true,
          dpa: { kunci, e: { v: x.volume || 0, h: x.harga || 0, s: x.satuan || "", j, d: H.tanggal || "", f: f.name } } }));
        const nilai = H.item.reduce((s, x) => s + (x.volume || 0) * (x.harga || 0), 0);
        info.push(`📄 ${App.esc(f.name)}: ${j}${H.tanggal ? " (disahkan " + App.esc(H.tanggal) + ")" : ""} ${App.esc(H.subKode + " " + H.subNama)} — <b>${H.item.length}</b> barang persediaan, Rp ${App.rp(nilai)}${H.lain ? ` · ${H.lain} belanja lain (makan minum, natura, jasa) dilewati` : ""}${H.peringatan.length ? " · " + H.peringatan.map(App.esc).join("; ") : ""}`);
      } catch (e) {
        // pilih folder: file lain (Halaman Depan, Rekap, dst.) cukup dilewati
        if (/^Bukan|Ini Rekap Belanja/.test(e.message) && files.length > 1) dilewati.push(f.name);
        else info.push("❌ " + App.esc(f.name) + ": " + App.esc(e.message));
      }
    }
    App.toast("Selesai membaca " + files.length + " file.", 2500);
    if (dilewati.length) info.push(`⏭ ${dilewati.length} file bukan DPA Rincian Belanja dilewati: <span class="kecil">${dilewati.slice(0, 8).map(App.esc).join(", ")}${dilewati.length > 8 ? " …" : ""}</span>`);
    if (files.length > 1) info.push("Harga = harga satuan DPA; volume = koefisien. DPA murni dan tiap DPA Perubahan disimpan terpisah menurut tanggal pengesahannya: tiap bulan memakai versi terakhir yang sudah disahkan pada bulan itu (sebelum perubahan pertama: DPA murni). Volume dari beberapa sub-kegiatan dijumlah.");
    const n = await periksa("⤒ Ambil barang dari DPA (TA " + T() + ")", calon, info, { jenis: "dpa", kunciDpa });
    if (n && !(opsiPanggil && opsiPanggil.tanpaSegar)) App.segarkan();
  };

  // dari rincian Kontrak / SP (TA berjalan): harga produk + PPN dan jumlah barang
  App.imporBarangKontrak = async (opsiPanggil) => {
    await App.muatSkrip("inti/persediaan.js");
    const kontrak = await App.db.semua("kontrak").catch(() => []);
    const KEG = Object.fromEntries((await App.db.semua("kegiatan").catch(() => [])).map((k) => [k.id, k])), kodeSub = (id) => (KEG[id] || {}).kode || "";
    const calon = [], ragu = [], pilNama = {};
    // satu nama ditetapkan Admin di dua rekening dalam sub-kegiatan yang sama → dua barang terpisah
    kontrak.forEach((k) => (k.rincian || []).forEach((x, i) => { const p = App.Persediaan.kelKode(App.Persediaan.rekPilihan(k, i, x.nama)); if (p) { const q = k.kegiatan + "|" + norm(x.nama); (pilNama[q] = pilNama[q] || new Set()).add(p); } }));
    kontrak.forEach((k) => {
      const it = k.rincian || [];
      if (!it.length) return;
      const ppn = tarifPpn(k);
      if (!ppn.pasti) ragu.push(k.noSp || k.paket);
      it.forEach((x, i) => {
        if (!x.nama || /ongkos kirim/i.test(x.nama)) return;
        const kenaPpn = ppn.semua ? ppn.tarif > 0 : /\d/.test(x.ppn || "");
        const hPpn = Math.round((x.harga || 0) * (1 + (kenaPpn ? ppn.tarif : 0)) * 100) / 100;
        // kelompok = rekening barang itu di DPA sub-kegiatan kontraknya; tidak ketemu di DPA → ditebak dari namanya
        const rd = App.Persediaan.rekeningDpa(KEG[k.kegiatan], x.nama), tebak = tebakKelompok(x.nama);
        const pil = App.Persediaan.rekPilihan(k, i, x.nama), tetap = App.Persediaan.kelKode(pil);   // 🏷 ditetapkan Admin
        const bukan = pil ? !tetap : rd && rd.kelompok ? App.Persediaan.makanMinum(x.nama) && rd.skor < 0.9 : (rd && rd.bukan) || App.Persediaan.makanMinum(x.nama) || (BUKAN.test(x.nama) && !tebak);
        const kel = bukan ? "" : tetap || (rd && rd.kelompok) || tebak;
        calon.push({ nama: x.nama, kelompok: kel, satuan: x.satuan || "", sumber: k.noSp || k.paket || "Kontrak", pakai: !bukan, subKode: kodeSub(k.kegiatan), tetap: !!tetap, dua: (pilNama[k.kegiatan + "|" + norm(x.nama)] || new Set()).size > 1,
          catatan: pil === "-" ? "bukan persediaan — ditetapkan Admin" : bukan ? (rd && rd.bukan ? "bukan persediaan — di DPA: " + rd.nama : "kemungkinan bukan barang persediaan") : !kel ? "pilih kelompoknya" : "",
          kontrak: { kunci: T() + "|" + k.id, e: Object.assign({ v: x.jumlah || 0, h: hPpn, hp: x.harga || 0, ppn: kenaPpn ? ppn.tarif : 0, sp: k.noSp || "", f: k.id },
            // riwayat adendum (AD01, AD02 …): volume per tanggal adendum; cadangan: volume sebelum adendum
            Array.isArray(x.riwayat) && x.riwayat.length > 1 ? { vr: x.riwayat.map((r) => [r.t || "", Number(r.v) || 0]), va: Number(x.riwayat[0].v) || 0 }
              : x.jumlahLama != null && x.jumlahLama !== x.jumlah ? { va: x.jumlahLama } : {}) } });
      });
    });
    const jmlK = kontrak.filter((k) => (k.rincian || []).length).length;
    const info = [`${jmlK} kontrak ber-rincian di TA ${T()}, ${calon.length} baris barang. Harga = harga produk + PPN (SP “PPN 12%” dihitung 11% efektif — DPP 11/12 — sesuai nilai total SP). Kelompok mengikuti rekening barang itu di DPA sub-kegiatannya; yang tidak ketemu di DPA ditebak dari namanya — periksa sebelum menyimpan.`];
    if (ragu.length) info.push("⚠ PPN tidak bisa dipastikan dari nilai total untuk: " + ragu.slice(0, 6).map(App.esc).join(", ") + (ragu.length > 6 ? " …" : "") + " (mungkin ada ongkos kirim) — periksa harganya.");
    const n = await periksa("⤒ Ambil barang dari Kontrak (TA " + T() + ")", calon, info, { jenis: "kontrak", bersihkan: true });
    if (n && !(opsiPanggil && opsiPanggil.tanpaSegar)) App.segarkan();
  };

  /* Hapus banyak barang sekaligus (Admin). Barang yang sudah dipakai di Barang Masuk/Keluar tidak bisa dihapus. */
  async function hapusBanyak() {
    const [barang, masuk, keluar] = await Promise.all([App.db.semua("barang"), App.db.semuaLengkap("masuk").catch(() => []), App.db.semuaLengkap("keluar").catch(() => [])]);
    const terpakai = new Set(masuk.concat(keluar).map((r) => r.barang));
    const sumberDari = (b) => [Object.keys(b.dpa || {}).length ? "DPA" : "", Object.keys(b.kontrak || {}).length ? "Kontrak" : ""].filter(Boolean).join(" + ") || "Manual";
    const daftar = barang.slice().sort((a, b) => (urutKel.indexOf(a.kelompok) + 1 || 99) - (urutKel.indexOf(b.kelompok) + 1 || 99) || String(a.nama).localeCompare(b.nama, "id"));
    const dlg = document.createElement("dialog");
    dlg.style.width = "min(1000px, calc(100vw - 24px))";
    dlg.innerHTML = `<div class="dialog-kepala">🗑 Hapus banyak barang</div>
      <div class="dialog-isi" style="max-height:70vh">
        <p class="kecil">Centang barang yang akan dihapus dari Master Barang. Barang yang sudah dipakai di Barang Masuk / Barang Keluar (tahun mana pun) dikunci 🔒 dan tidak bisa dihapus.
          Untuk <b>upload ulang</b> DPA cukup unggah lagi PDF-nya: barang yang tidak ada lagi di file baru otomatis ditawarkan untuk dihapus.</p>
        <div class="baris-alat">
          <input type="search" class="h-cari" placeholder="Cari nama…" style="min-width:200px">
          <select class="h-sumber"><option value="">Semua sumber</option><option value="DPA">Dari DPA</option><option value="Kontrak">Dari Kontrak</option><option value="Manual">Input manual</option><option value="_bebas">Belum dipakai</option></select>
          <select class="h-kel"><option value="">Semua kelompok</option>${urutKel.map((k) => `<option>${App.esc(k)}</option>`).join("")}</select>
          <button class="tombol kecil-btn" type="button" data-centang="1">☑ Centang yang tampil</button><button class="tombol kecil-btn" type="button" data-centang="0">☐ Hapus centang</button>
          <span class="kecil h-jml"></span>
        </div>
        <div class="tabel-bungkus"><table><thead><tr><th style="width:32px"></th><th>Nama barang</th><th>Kelompok</th><th>Satuan</th><th>Sumber</th><th>Status</th></tr></thead><tbody>
          ${daftar.map((b) => `<tr data-id="${App.esc(b.id)}" data-sumber="${sumberDari(b)}" data-kel="${App.esc(b.kelompok || "")}" data-nama="${App.esc(String(b.nama || "").toLowerCase())}" data-pakai="${terpakai.has(b.id) ? 1 : 0}">
            <td class="tengah">${terpakai.has(b.id) ? "🔒" : '<input type="checkbox" class="h-pilih">'}</td><td>${App.esc(b.nama)}</td><td class="kecil">${App.esc(b.kelompok || "")}</td><td>${App.esc(b.satuan || "")}</td>
            <td class="kecil">${sumberDari(b)}</td><td class="kecil">${terpakai.has(b.id) ? "dipakai di Barang Masuk/Keluar" : ""}</td></tr>`).join("") || '<tr><td colspan="6" class="kosong">Master Barang kosong.</td></tr>'}
        </tbody></table></div>
      </div>
      <div class="dialog-kaki"><span style="flex:1"></span><button class="tombol" type="button" data-tutup>Tutup</button><button class="tombol utama" type="button" data-hapus disabled>🗑 Hapus</button></div>`;
    document.body.appendChild(dlg);
    let jml = 0;
    return new Promise((selesai) => {
      dlg.addEventListener("close", () => { dlg.remove(); selesai(jml); });
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      const rows = [...dlg.querySelectorAll("tbody tr[data-id]")];
      const tH = dlg.querySelector("[data-hapus]");
      const hitung = () => { const n = dlg.querySelectorAll(".h-pilih:checked").length; tH.disabled = !n; tH.textContent = "🗑 Hapus " + n + " barang"; dlg.querySelector(".h-jml").textContent = rows.filter((r) => !r.hidden).length + " tampil · " + n + " dicentang"; };
      const saring = () => {
        const q = dlg.querySelector(".h-cari").value.trim().toLowerCase(), s = dlg.querySelector(".h-sumber").value, kel = dlg.querySelector(".h-kel").value;
        rows.forEach((r) => {
          r.hidden = !!((q && !r.dataset.nama.includes(q)) || (kel && r.dataset.kel !== kel) ||
            (s === "_bebas" ? r.dataset.pakai === "1" : s && !r.dataset.sumber.split(" + ").includes(s)));
        });
        hitung();
      };
      dlg.querySelector(".h-cari").oninput = saring;
      dlg.querySelector(".h-sumber").onchange = saring;
      dlg.querySelector(".h-kel").onchange = saring;
      dlg.querySelectorAll("[data-centang]").forEach((b) => (b.onclick = () => { rows.filter((r) => !r.hidden).forEach((r) => { const c = r.querySelector(".h-pilih"); if (c) c.checked = b.dataset.centang === "1"; }); hitung(); }));
      dlg.querySelector("tbody").onchange = hitung;
      tH.onclick = async () => {
        const ids = [...dlg.querySelectorAll(".h-pilih:checked")].map((c) => c.closest("tr").dataset.id);
        if (!ids.length || !confirm("Hapus " + ids.length + " barang dari Master Barang?\nTindakan ini tidak bisa dibatalkan.")) return;
        tH.disabled = true;
        try {
          await App.db.hapusBanyak("barang", ids);
          jml = ids.length;
          App.toast("🗑 " + ids.length + " barang dihapus dari Master Barang.", 6000);
          dlg.close();
        } catch (x) {
          tH.disabled = false;
          App.toast(/permission|insufficient/i.test(x.message || "") ? "Hanya Admin yang boleh menghapus Master Barang." : "Gagal menghapus: " + x.message, 7000);
        }
      };
      saring();
      dlg.showModal();
    });
  }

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
          (App.bolehTulis("barang") ? " Barang, harga dan volume terisi otomatis dari DPA Rincian dan SP yang diunggah di menu Pusat Upload (Lainnya)." : " Hanya Admin yang menambah / mengubah Master Barang."),
        koleksi: "barang",
        kolom: KOLOM,
        saring: { key: "kelompok", label: "kelompok", pilihan: urutKel },
        urut: (a, b) => urutKel.indexOf(a.kelompok) - urutKel.indexOf(b.kelompok) || String(a.nama).localeCompare(b.nama, "id"),
        alatTambahan: (bilah, ctx) => {
          if (!ctx.bisaTulis) return;
          bilah.innerHTML = '<a class="tombol" href="#/impor" style="text-decoration:none">⤒ Upload di Pusat Upload</a>' +
            '<button class="tombol" type="button" data-kontrak title="Perbarui harga & jumlah dari kontrak yang sudah ada di menu Kontrak">↻ Sinkron dari data Kontrak</button>' +
            '<button class="tombol bahaya" type="button" data-hapus-banyak>🗑 Hapus banyak…</button>';
          bilah.querySelector("[data-hapus-banyak]").onclick = async () => { if (await hapusBanyak()) App.segarkan(); };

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
