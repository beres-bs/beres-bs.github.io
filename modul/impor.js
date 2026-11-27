/* Modul: Impor Data — membaca file Excel hasil ekspor aplikasi BMD lalu memasukkannya ke database.
   Saat ini mengenali: KIB B (Peralatan dan Mesin), semua sheet (Intra / Ekstra Accountable / Aset Lainnya).
   Alur: pilih file → layar pemeriksaan (dicocokkan dengan baris "Jumlah" di file) → Impor.
   Impor ulang file yang sama TIDAK membuat data dobel: patokannya Kode Barang + Register. */
(function () {
  const XLSX_URL = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";

  // ---------- alat bantu pembersih isi sel ----------
  // "-", "--", "'" dianggap kosong; awalan "-" / "'" pemaksa teks dibuang ("-MHFA..." -> "MHFA...")
  function bersih(v) {
    let s = String(v == null ? "" : v).replace(/\s+/g, " ").trim();
    if (/^[-–'.\s]*$/.test(s)) return "";
    s = s.replace(/^['\-–]+(?=[0-9A-Za-z])/, "");
    return s.trim();
  }
  const kecil = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
  function kondisiDari(v) {
    const k = kecil(v);
    if (!k) return "";
    if (k.includes("rusak berat")) return "Rusak Berat";
    if (k.includes("kurang") || k.includes("rusak ringan")) return "Kurang Baik";
    if (k.includes("baik")) return "Baik";
    return bersih(v);
  }
  function kualifikasiDari(v) {
    const k = kecil(v).replace(/^:\s*/, "");
    if (k.includes("intra")) return "Intra Accountable";
    if (k.includes("ekstra") || k.includes("extra")) return "Ekstra Accountable";
    if (k.includes("lainnya")) return "Aset Lainnya";
    return "";
  }
  const idAman = (s) => String(s || "").replace(/[^0-9A-Za-z]/g, "");

  // Kolom KIB B dari BMD: dikenali dari judul kolom (baris judul + baris sub-judul)
  const KOLOM_KIB_B = [
    { key: "nama", cocok: ["jenis barang / nama barang", "nama barang"] },
    { key: "kode", cocok: ["kode barang"] },
    { key: "register", cocok: ["register"] },
    { key: "merk", cocok: ["merk / type", "merk/type", "merk"] },
    { key: "ukuran", cocok: ["ukuran / cc", "ukuran/cc", "ukuran"] },
    { key: "bahan", cocok: ["bahan"] },
    { key: "tahun", cocok: ["tahun pembelian", "tahun"] },
    { key: "noPabrik", cocok: ["pabrik"] },
    { key: "noRangka", cocok: ["rangka"] },
    { key: "noMesin", cocok: ["mesin"] },
    { key: "noPolisi", cocok: ["polisi"] },
    { key: "noBpkb", cocok: ["bpkb"] },
    { key: "asal", cocok: ["asal usul"] },
    { key: "ruang", cocok: ["ruang"] },
    { key: "kondisi", cocok: ["kondisi"] },
    { key: "harga", cocok: ["harga (rupiah)", "harga"] },
  ];

  // ---------- membaca satu sheet KIB B ----------
  function bacaSheetKibB(teks, mentah, namaSheet) {
    const hasil = { sheet: namaSheet, kualifikasi: "", barang: [], jumlahFile: null, peringatan: [] };
    // kualifikasi & tahun cut off dari bagian kop
    for (let i = 0; i < Math.min(teks.length, 15); i++) {
      const r = teks[i];
      for (let j = 0; j < r.length; j++) {
        if (kecil(r[j]) === "kualifikasi") {
          const v = r.slice(j + 1).find((x) => bersih(x));
          hasil.kualifikasi = kualifikasiDari(v);
        }
      }
    }
    // baris judul kolom: sel pertama "No" dan ada "Nama Barang"
    const iJudul = teks.findIndex((r) => kecil(r[0]) === "no" && r.some((x) => kecil(x).includes("nama barang")));
    if (iJudul < 0) { hasil.peringatan.push("Judul kolom tidak ditemukan."); return hasil; }
    const judul = teks[iJudul], sub = teks[iJudul + 1] || [];
    const lebar = Math.max(judul.length, sub.length);
    const peta = {};
    for (let j = 0; j < lebar; j++) {
      const calon = [kecil(sub[j]), kecil(judul[j])].filter(Boolean);
      for (const k of KOLOM_KIB_B) {
        if (peta[k.key] != null) continue;
        if (calon.some((c) => k.cocok.includes(c))) { peta[k.key] = j; break; }
      }
    }
    const wajib = ["kode", "register", "harga"];
    const kurang = wajib.filter((k) => peta[k] == null);
    if (kurang.length) { hasil.peringatan.push("Kolom tidak ditemukan: " + kurang.join(", ")); return hasil; }

    for (let i = iJudul + 2; i < teks.length; i++) {
      const r = teks[i];
      const awal = kecil(r[0]);
      if (awal.startsWith("jumlah")) {
        const h = mentah[i][peta.harga];
        hasil.jumlahFile = typeof h === "number" ? h : App.angka(h);
        break;
      }
      if (awal === "nihil") break;
      if (!/^\d+$/.test(String(r[0]).trim())) continue;        // bukan baris barang
      const isi = r.map((x) => String(x).trim()).filter(Boolean);
      if (isi.length > 5 && isi.every((x) => /^\d{1,2}$/.test(x))) continue;   // baris nomor kolom 1 | 2 | 3 | …
      const kodeMentah = bersih(r[peta.kode]);
      const m = kodeMentah.match(/^(\d+(?:\.\d+)+)\s*(.*)$/);
      if (!m) { if (kodeMentah) hasil.peringatan.push("Baris " + (i + 1) + ": kode barang tidak dikenali (" + kodeMentah + ")"); continue; }
      const ambil = (k) => (peta[k] != null ? bersih(r[peta[k]]) : "");
      const hargaMentah = mentah[i][peta.harga];
      const b = {
        _baris: i + 1,
        no: String(r[0]).trim(),
        nama: ambil("nama") || m[2] || m[1],
        kode: m[1],
        register: ambil("register"),
        merk: ambil("merk"),
        ukuran: ambil("ukuran"),
        bahan: ambil("bahan"),
        tahun: ambil("tahun").replace(/\.0$/, ""),
        noPabrik: ambil("noPabrik"),
        noRangka: ambil("noRangka"),
        noMesin: ambil("noMesin"),
        noPolisi: ambil("noPolisi"),
        noBpkb: ambil("noBpkb"),
        asal: ambil("asal"),
        ruang: ambil("ruang"),
        kondisi: kondisiDari(r[peta.kondisi]),
        harga: typeof hargaMentah === "number" ? hargaMentah : App.angka(hargaMentah),
        kualifikasi: hasil.kualifikasi,
      };
      if (!b.register) hasil.peringatan.push("Baris " + b._baris + ": register kosong (" + b.nama + ")");
      hasil.barang.push(b);
    }
    return hasil;
  }

  // ---------- membaca seluruh file ----------
  async function bacaFile(buffer, namaFile) {
    await App.muatSkrip(XLSX_URL);
    const wb = XLSX.read(buffer, { type: "array" });
    const lembar = [];
    let jenis = "";
    wb.SheetNames.forEach((nama) => {
      const ws = wb.Sheets[nama];
      const teks = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", blankrows: true });
      const mentah = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", blankrows: true });
      const kop = teks.slice(0, 5).map((r) => r.join(" ")).join(" ").toUpperCase();
      const mKib = kop.match(/KARTU INVENTARIS BARANG\s*\(KIB\)\s*([A-F])\b/);
      if (!mKib) return;
      jenis = jenis || "KIB " + mKib[1];
      if (mKib[1] !== "B") { lembar.push({ sheet: nama, kualifikasi: "", barang: [], jumlahFile: null, peringatan: ["KIB " + mKib[1] + " belum didukung. Kirim contoh filenya agar bisa ditambahkan."] }); return; }
      lembar.push(bacaSheetKibB(teks, mentah, nama));
    });
    return { namaFile: namaFile, jenis: jenis, lembar: lembar };
  }
  App.imporBMD = { bacaFile: bacaFile };   // juga dipakai untuk pengujian

  // ---------- halaman ----------
  App.daftarModul({
    id: "impor",
    judul: "Impor Data",
    ikon: "⤒",
    async tampil(el) {
      const bisaTulis = App.bolehTulis("kib-b");
      let hasilBaca = null, rencana = null;

      el.innerHTML = `
        <h1>Impor Data</h1>
        <p class="ket">Masukkan data dari file Excel hasil ekspor aplikasi <b>BMD</b>. Saat ini yang dikenali: <b>KIB B (Peralatan &amp; Mesin)</b>, semua sheet
        (Intra Accountable, Ekstra Accountable, Aset Lainnya). Format lain (KIB A/C/D/E/F, persediaan) akan ditambahkan.</p>
        ${bisaTulis ? "" : '<div class="pita">Peran Anda tidak boleh mengubah KIB B, jadi hanya bisa memeriksa isi file.</div>'}
        <div class="kartu">
          <h2>1. Pilih file Excel</h2>
          <div class="baris-alat"><input type="file" accept=".xlsx,.xls" class="file-impor"><span class="kecil status-baca"></span></div>
          <p class="kecil">Contoh: <i>KIB_11.18.00.15.01.01.01_02.00_00.2026.xlsx</i>. File dibaca di browser Anda; tidak ada yang tersimpan sebelum tombol Impor diklik.</p>
        </div>
        <div class="hasil-periksa"></div>`;

      const tulisStatus = (t) => (el.querySelector(".status-baca").textContent = t || "");

      el.querySelector(".file-impor").onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        tulisStatus("Membaca " + f.name + "…");
        try {
          hasilBaca = await bacaFile(await f.arrayBuffer(), f.name);
          tulisStatus("");
          await periksa();
        } catch (x) {
          console.error(x);
          tulisStatus("");
          el.querySelector(".hasil-periksa").innerHTML = '<div class="pita">File tidak bisa dibaca: ' + App.esc(x.message) + "</div>";
        }
      };

      async function periksa() {
        const wadah = el.querySelector(".hasil-periksa");
        if (!hasilBaca.lembar.length) {
          wadah.innerHTML = '<div class="pita">File ini tidak dikenali sebagai KIB dari BMD (judul “KARTU INVENTARIS BARANG (KIB) …” tidak ditemukan).</div>';
          return;
        }
        const adaLama = await App.db.semua("kib_b");
        const petaLama = Object.fromEntries(adaLama.map((r) => [r.id, r]));
        const ruangan = await App.db.semua("ruangan");
        const samaKode = (a, b) => { const x = String(a || "").trim(), y = String(b || "").trim(); return x === y || (/^\d+$/.test(x) && /^\d+$/.test(y) && Number(x) === Number(y)); };

        // rencana impor
        const semua = [];
        const dipakai = {};
        hasilBaca.lembar.forEach((l) => l.barang.forEach((b) => {
          let id = "bmd_" + idAman(b.kode) + "_" + (idAman(b.register) || "baris" + b._baris);
          if (dipakai[id]) { l.peringatan.push("Baris " + b._baris + ": kode + register sama dengan " + dipakai[id] + " (" + b.nama + " reg. " + b.register + ") — tetap diimpor sebagai baris terpisah, mohon dicek di BMD."); id += "_" + b._baris; }
          dipakai[id] = "sheet " + l.sheet + " baris " + b._baris;
          semua.push(Object.assign({ _id: id, _sheet: l.sheet, _status: petaLama[id] ? "Diperbarui" : "Baru" }, b));
        }));
        const kodeRuang = [...new Set(semua.map((b) => b.ruang).filter(Boolean))].sort();
        const ruangInfo = kodeRuang.map((k) => {
          const r = ruangan.find((x) => samaKode(x.kode, k));
          return { kode: k, ruangan: r, jumlah: semua.filter((b) => b.ruang === k).length };
        });
        rencana = { semua, ruangInfo, petaLama };

        const nBaru = semua.filter((b) => b._status === "Baru").length;
        const kartuLembar = hasilBaca.lembar.map((l) => {
          const tot = l.barang.reduce((s, b) => s + (b.harga || 0), 0);
          const cocok = l.jumlahFile == null ? (l.barang.length ? "—" : "") : Math.abs(tot - l.jumlahFile) < 1 ? "✅ cocok" : "⚠ beda " + App.rp(tot - l.jumlahFile);
          return `<tr><td>${App.esc(l.sheet)}</td><td>${App.esc(l.kualifikasi || "-")}</td><td class="angka">${App.rp(l.barang.length)}</td>
            <td class="angka">${App.rp(tot)}</td><td class="angka">${l.jumlahFile == null ? "-" : App.rp(l.jumlahFile)}</td><td>${cocok || "NIHIL"}</td></tr>`;
        }).join("");
        const peringatan = hasilBaca.lembar.flatMap((l) => l.peringatan.map((p) => l.sheet + ": " + p));
        const totalSemua = semua.reduce((s, b) => s + (b.harga || 0), 0);

        wadah.innerHTML = `
          <div class="kartu"><h2>2. Pemeriksaan — ${App.esc(hasilBaca.jenis)} · ${App.esc(hasilBaca.namaFile)}</h2>
            <div class="ringkas">
              <div class="kartu"><div class="kecil">Jumlah barang</div><div class="angka-besar">${App.rp(semua.length)}</div></div>
              <div class="kartu"><div class="kecil">Total harga</div><div class="angka-besar">Rp ${App.rp(totalSemua)}</div></div>
              <div class="kartu"><div class="kecil">Baru / diperbarui</div><div class="angka-besar">${App.rp(nBaru)} / ${App.rp(semua.length - nBaru)}</div></div>
            </div>
            <div class="tabel-bungkus"><table><thead><tr><th>Sheet</th><th>Kualifikasi</th><th class="angka">Barang</th><th class="angka">Total dihitung</th><th class="angka">Baris "Jumlah" di file</th><th>Pencocokan</th></tr></thead>
              <tbody>${kartuLembar}</tbody></table></div>
            ${peringatan.length ? `<div class="pita" style="margin-top:12px"><b>Perlu dicek (${peringatan.length}):</b><br>${peringatan.slice(0, 15).map(App.esc).join("<br>")}${peringatan.length > 15 ? "<br>…" : ""}</div>` : ""}
          </div>
          <div class="kartu"><h2>Kode ruang di file</h2>
            <p class="kecil">Kode ruang dari BMD dicocokkan dengan <a href="#/ruangan">Daftar Ruangan</a> (isian “Kode ruangan”). Yang belum ada akan <b>dibuat otomatis</b> dengan nama sementara — ganti namanya nanti, misalnya “013” menjadi “Gudang”.</p>
            <div class="tabel-bungkus"><table><thead><tr><th>Kode ruang</th><th class="angka">Barang</th><th>Ruangan di aplikasi</th></tr></thead><tbody>
              ${ruangInfo.map((r) => `<tr><td><b>${App.esc(r.kode)}</b></td><td class="angka">${r.jumlah}</td><td>${r.ruangan ? "✅ " + App.esc(r.ruangan.nama) : "➕ akan dibuat: “Ruang " + App.esc(r.kode) + "”"}</td></tr>`).join("")}
              ${semua.some((b) => !b.ruang) ? `<tr><td>(kosong)</td><td class="angka">${semua.filter((b) => !b.ruang).length}</td><td>Belum ditempatkan — atur nanti di KIR</td></tr>` : ""}
            </tbody></table></div>
          </div>
          <div class="kartu"><h2>3. Impor</h2>
            <label class="centang" style="max-width:640px"><input type="checkbox" class="pertahankan" checked><span><b>Pertahankan ruangan, kondisi, dan keterangan yang sudah diubah di aplikasi</b>
              <span class="kecil">Berlaku untuk barang yang sudah pernah diimpor lalu diubah lewat KIB/KIR. Barang lain mengikuti isi file.</span></span></label>
            <div class="baris-alat" style="margin-top:12px">
              ${bisaTulis ? `<button class="tombol utama" data-impor>⤒ Impor ${App.rp(semua.length)} barang ke KIB B</button>` : ""}
              <span class="kecil status-impor"></span></div>
          </div>
          <div class="kartu"><h2>Isi file (${App.rp(semua.length)} baris)</h2>
            <div class="tabel-bungkus" style="max-height:480px;overflow:auto"><table><thead><tr><th>No</th><th>Kualifikasi</th><th>Kode barang</th><th>Register</th><th>Nama barang</th><th>Merk / type</th><th>Tahun</th><th>Ruang</th><th>Kondisi</th><th class="angka">Harga</th><th>Status</th></tr></thead><tbody>
              ${semua.map((b, i) => `<tr><td>${i + 1}</td><td>${App.esc(b.kualifikasi)}</td><td>${App.esc(b.kode)}</td><td>${App.esc(b.register)}</td><td>${App.esc(b.nama)}</td><td>${App.esc(b.merk)}</td>
                <td>${App.esc(b.tahun)}</td><td>${App.esc(b.ruang)}</td><td>${App.esc(b.kondisi)}</td><td class="angka">${App.rp(b.harga)}</td><td>${b._status}</td></tr>`).join("")}
            </tbody></table></div>
          </div>`;
        const tb = wadah.querySelector("[data-impor]");
        if (tb) tb.onclick = () => impor(tb);
      }

      async function impor(tombol) {
        if (!rencana || !rencana.semua.length) return;
        if (!confirm("Impor " + rencana.semua.length + " barang ke KIB B?")) return;
        tombol.disabled = true;
        const status = (t) => (el.querySelector(".status-impor").textContent = t);
        try {
          // 1) ruangan yang belum ada
          status("Menyiapkan ruangan…");
          const baruRuang = rencana.ruangInfo.filter((r) => !r.ruangan).map((r) => ({
            id: "ruang_" + idAman(r.kode), kode: r.kode, nama: "Ruang " + r.kode, jenis: "Lainnya",
            ket: "Dibuat otomatis dari impor BMD — silakan ganti nama ruangannya",
          }));
          if (baruRuang.length) await App.db.simpanBanyak("ruangan", baruRuang);
          const ruangan = await App.db.semua("ruangan");
          const idRuang = (kode) => { if (!kode) return ""; const r = ruangan.find((x) => String(x.kode).trim() === kode) || ruangan.find((x) => /^\d+$/.test(x.kode) && /^\d+$/.test(kode) && Number(x.kode) === Number(kode)); return r ? r.id : ""; };

          // 2) barang
          status("Menyimpan barang…");
          const pertahankan = el.querySelector(".pertahankan").checked;
          const p = App.pengguna || {};
          const oleh = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : "");
          const kini = new Date().toISOString();
          let dipertahankan = 0;
          const data = rencana.semua.map((b) => {
            const lama = rencana.petaLama[b._id];
            const d = {
              id: b._id, nama: b.nama, kode: b.kode, register: b.register, merk: b.merk, ukuran: b.ukuran, bahan: b.bahan, tahun: b.tahun,
              noPabrik: b.noPabrik, noRangka: b.noRangka, noMesin: b.noMesin, noPolisi: b.noPolisi, noBpkb: b.noBpkb,
              asal: b.asal, kualifikasi: b.kualifikasi, kondisi: b.kondisi, harga: b.harga,
              ruangan: idRuang(b.ruang), ruangBmd: b.ruang,
              _sumber: "BMD: " + hasilBaca.namaFile + " · " + b._sheet + " baris " + b._baris,
              _impor: kini, _oleh: oleh, _waktu: kini,
              _dibuatOleh: lama && lama._dibuatOleh ? lama._dibuatOleh : oleh,
              _dibuatWaktu: lama && lama._dibuatWaktu ? lama._dibuatWaktu : kini,
            };
            if (lama) {
              ["pemakai", "ket"].forEach((k) => { if (lama[k]) d[k] = lama[k]; });
              const diubahSetelahImpor = lama._impor && lama._waktu && lama._waktu > lama._impor;
              if (pertahankan && diubahSetelahImpor) {
                ["ruangan", "kondisi", "ket"].forEach((k) => { if (lama[k] != null) d[k] = lama[k]; });
                dipertahankan++;
              }
            }
            return d;
          });
          await App.db.simpanBanyak("kib_b", data);
          App.db.lupakan("kib_b"); App.db.lupakan("ruangan");
          status("");
          el.querySelector(".hasil-periksa").insertAdjacentHTML("afterbegin",
            `<div class="pita" style="background:var(--utama-lembut);border-color:var(--utama)">✅ <b>${App.rp(data.length)} barang</b> masuk ke KIB B` +
            (baruRuang.length ? `, <b>${baruRuang.length} ruangan baru</b> dibuat (ganti namanya di <a href="#/ruangan">Daftar Ruangan</a>)` : "") +
            (dipertahankan ? `, ${dipertahankan} barang mempertahankan perubahan di aplikasi` : "") +
            `. Lihat di <a href="#/kib-b">KIB B</a> atau <a href="#/kir">KIR</a>.</div>`);
          App.toast("Impor selesai: " + data.length + " barang.", 5000);
          window.scrollTo(0, 0);
        } catch (x) {
          console.error(x);
          tombol.disabled = false;
          status("");
          App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin mengimpor ke KIB B." : "Impor gagal: " + x.message, 8000);
        }
      }
    },
  });
})();
