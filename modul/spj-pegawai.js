/* Modul SPJ: Daftar Pegawai — nama, NIP, pangkat/golongan, jabatan, bidang.
   Dasar untuk SPT / SPPD (perjalanan dinas) dan dokumen lain nanti.
   Isi manual, unggah Excel (kolom Nama, NIP, Pangkat/Golongan, Jabatan, Bidang, Status, No. HP),
   atau ambil dari menu Penandatangan. Unggah ulang = memperbarui (patokan NIP, atau nama bila tanpa NIP). */
(function () {
  const PANGKAT = { "IV/e": "Pembina Utama", "IV/d": "Pembina Utama Madya", "IV/c": "Pembina Utama Muda", "IV/b": "Pembina Tingkat I", "IV/a": "Pembina",
    "III/d": "Penata Tingkat I", "III/c": "Penata", "III/b": "Penata Muda Tingkat I", "III/a": "Penata Muda",
    "II/d": "Pengatur Tingkat I", "II/c": "Pengatur", "II/b": "Pengatur Muda Tingkat I", "II/a": "Pengatur Muda",
    "I/d": "Juru Tingkat I", "I/c": "Juru", "I/b": "Juru Muda Tingkat I", "I/a": "Juru Muda" };
  const GOL_PNS = Object.keys(PANGKAT);
  const ROMAWI = ["XVII", "XVI", "XV", "XIV", "XIII", "XII", "XI", "X", "IX", "VIII", "VII", "VI", "V", "IV", "III", "II", "I"];
  const GOL_PPPK = ROMAWI.map((r) => "PPPK " + r);
  const GOLONGAN = GOL_PNS.concat(GOL_PPPK);
  const STATUS = ["PNS", "PPPK", "PPPK Paruh Waktu", "Non-ASN / Honorer"];
  const urutGol = (g) => { const i = GOLONGAN.indexOf(g); return i < 0 ? 999 : i; };
  // "Penata Muda / III.a", "III a", "3a" → "III/a"; "IX" (PPPK) → "PPPK IX"
  function golonganDari(teks) {
    const t = String(teks || "").trim();
    let m = t.match(/\b(IV|III|II|I)\s*[\/.\-]?\s*([a-e])\b/i);
    if (m) return m[1].toUpperCase() + "/" + m[2].toLowerCase();
    m = t.match(/\b([1-4])\s*[\/.\-]?\s*([a-e])\b/i);
    if (m) return ["I", "II", "III", "IV"][Number(m[1]) - 1] + "/" + m[2].toLowerCase();
    m = t.match(/\b(XVII|XVI|XV|XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V)\b/);
    if (m) return "PPPK " + m[1];
    return "";
  }
  const bidangDari = (teks) => {
    const t = String(teks || "").toLowerCase(), B = App.K.bidang || [];
    if (!t) return "";
    const n = App.namaBidang(teks);
    if (B.includes(n)) return n;
    const kata = [[/sekretariat|sekretaris|umum|keuangan|kepegawaian/, 0], [/p2epd|pengendalian|evaluasi/, 1], [/psi|perekonomian|infrastruktur|sda/, 2], [/ppm|pemerintahan|pembangunan manusia/, 3], [/litbang|penelitian/, 4]];
    const k = kata.find(([re]) => re.test(t));
    return k && B[k[1]] ? B[k[1]] : String(teks).trim();
  };
  const KOLOM = [
    { key: "nama", label: "Nama lengkap & gelar", tipe: "teks", wajib: true },
    { key: "nip", label: "NIP", tipe: "teks", petunjuk: "18 digit (kosongkan untuk Non-ASN)" },
    { key: "golongan", label: "Golongan", tipe: "pilih", pilihan: GOLONGAN },
    { key: "pangkat", label: "Pangkat", tipe: "teks", petunjuk: "Kosongkan — diisi otomatis dari golongan (PNS)" },
    { key: "jabatan", label: "Jabatan", tipe: "teks", petunjuk: "Seperti tertulis di SK, mis. Kepala Sub Bagian Umum dan Kepegawaian" },
    { key: "bidang", label: "Bidang / unit kerja", tipe: "pilih", pilihan: () => App.K.bidang || [] },
    { key: "status", label: "Status", tipe: "pilih", pilihan: STATUS, bawaan: "PNS" },
    { key: "hp", label: "No. HP", tipe: "teks", sembunyiDiTabel: true },
    { key: "aktif", label: "Keterangan", tipe: "pilih", pilihan: ["Aktif", "Pindah / pensiun"], bawaan: "Aktif" },
  ];
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const nipBersih = (s) => String(s || "").replace(/\D/g, "");
  const idDari = (p) => (nipBersih(p.nip).length >= 8 ? "pg_" + nipBersih(p.nip) : "pgn_" + norm(p.nama).slice(0, 60));

  App.daftarModul({
    id: "spj-pegawai", judul: "Daftar Pegawai", ikon: "🧑‍💼", koleksi: ["pegawai"], kolom: KOLOM,
    async tampil(el) {
      await App.crud(el, {
        judul: "Daftar Pegawai", judulSatuan: "Pegawai", koleksi: "pegawai", kolom: KOLOM,
        keterangan: "Data pegawai untuk SPT / SPPD dan dokumen lain. Isi satu per satu, <b>unggah Excel</b> daftar pegawai (kolom Nama, NIP, Pangkat/Golongan, Jabatan, Bidang), atau ambil dari menu Penandatangan. Unggah ulang memperbarui data yang NIP-nya sama.",
        saring: { key: "bidang", label: "bidang", pilihan: App.K.bidang || [] },
        urut: (a, b) => (a.aktif === "Pindah / pensiun") - (b.aktif === "Pindah / pensiun") || urutGol(a.golongan) - urutGol(b.golongan) || String(a.nama).localeCompare(b.nama, "id"),
        async sebelumSimpan(d) {
          if (d.golongan && PANGKAT[d.golongan] && !d.pangkat) d.pangkat = PANGKAT[d.golongan];
          if (d.nip) d.nip = nipBersih(d.nip) || d.nip;
        },
        alatTambahan: (bilah, ctx) => {
          if (!ctx.bisaTulis) return;
          bilah.innerHTML = `<button class="tombol" type="button" data-up>⤒ Upload Excel</button><input type="file" accept=".xlsx,.xls" hidden data-file>
            <button class="tombol" type="button" data-format>⤓ Format Excel</button>
            <button class="tombol" type="button" data-ttd>↻ Ambil dari Penandatangan</button>`;
          const f = bilah.querySelector("[data-file]");
          bilah.querySelector("[data-up]").onclick = () => f.click();
          f.onchange = async () => { const x = f.files[0]; f.value = ""; if (x) await unggah(x).catch((e) => App.toast("Gagal membaca Excel: " + e.message, 7000)); };
          bilah.querySelector("[data-format]").onclick = () => App.keExcel("Format Daftar Pegawai.xlsx", [{ nama: "Pegawai", baris: [["No", "Nama", "NIP", "Pangkat / Golongan", "Jabatan", "Bidang", "Status", "No. HP"], [1, "Contoh Nama, S.E.", "198001012005011001", "Penata / III/c", "Analis Perencanaan", "Sekretariat", "PNS", ""]], lebar: [5, 35, 22, 22, 40, 40, 12, 16] }]);
          bilah.querySelector("[data-ttd]").onclick = () => dariPenandatangan().catch((e) => App.toast("Gagal: " + e.message, 6000));
        },
      });
    },
  });

  // simpan daftar calon: cocokkan dengan data lama (NIP, lalu nama) → baru / diperbarui
  async function simpanCalon(calon, sumber) {
    const lama = await App.db.semua("pegawai").catch(() => []);
    const p = App.pengguna || {}, o = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""), kini = new Date().toISOString();
    let baru = 0, ubah = 0;
    const data = calon.map((c) => {
      const ada = lama.find((x) => (nipBersih(c.nip).length >= 8 && nipBersih(x.nip) === nipBersih(c.nip)) || (!nipBersih(c.nip) && norm(x.nama) === norm(c.nama)));
      if (ada) ubah++; else baru++;
      const d = Object.assign({}, ada || { id: idDari(c), aktif: "Aktif", _dibuatOleh: o, _dibuatWaktu: kini }, Object.fromEntries(Object.entries(c).filter(([, v]) => v !== "" && v != null)), { _sumber: sumber, _oleh: o, _waktu: kini });
      if (d.golongan && PANGKAT[d.golongan] && !d.pangkat) d.pangkat = PANGKAT[d.golongan];
      if (!d.status) d.status = /^PPPK/.test(d.golongan || "") ? "PPPK" : nipBersih(d.nip).length === 18 ? "PNS" : "Non-ASN / Honorer";
      return d;
    });
    if (!data.length) return App.toast("Tidak ada pegawai yang terbaca.", 5000);
    if (!confirm(`${data.length} pegawai dari ${sumber}: ${baru} baru, ${ubah} diperbarui.\n\n${data.slice(0, 10).map((d) => "• " + d.nama + (d.nip ? " (" + d.nip + ")" : "") + (d.golongan ? " " + d.golongan : "")).join("\n")}${data.length > 10 ? "\n…" : ""}\n\nSimpan ke Daftar Pegawai?`)) return;
    await App.db.simpanBanyak("pegawai", data);
    App.db.lupakan("pegawai");
    App.toast(`✅ ${data.length} pegawai tersimpan (${baru} baru, ${ubah} diperbarui).`, 6000);
    App.segarkan();
  }

  async function unggah(file) {
    await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const calon = [];
    wb.SheetNames.forEach((sn) => {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: "" });
      const h = rows.findIndex((r) => r.some((c) => /^\s*nama/i.test(String(c))) && r.some((c) => /nip|jabatan/i.test(String(c))));
      if (h < 0) return;
      const H = rows[h].map((c) => String(c).toLowerCase());
      const col = (re, kecuali) => H.findIndex((c) => re.test(c) && !(kecuali && kecuali.test(c)));
      const cNama = col(/nama/), cNip = col(/nip/), cGol = col(/gol/), cPkt = col(/pangkat/), cJab = col(/jabatan/), cBid = col(/bidang|unit|bagian|sub ?bag/), cSt = col(/status/), cHp = col(/hp|telp|telepon|wa/);
      rows.slice(h + 1).forEach((r) => {
        const nama = String(r[cNama] || "").replace(/\s+/g, " ").trim();
        if (!nama || /^\d+$/.test(nama) || /^(jumlah|total|nama)/i.test(nama)) return;
        const teksGol = [cGol >= 0 ? r[cGol] : "", cPkt >= 0 ? r[cPkt] : ""].join(" ");
        const golongan = golonganDari(teksGol);
        let pangkat = cPkt >= 0 ? String(r[cPkt] || "").replace(/[,/(]?\s*\b(IV|III|II|I)\s*[\/.\-]?\s*[a-e]\b\)?/i, "").replace(/[\/,\-\s]+$/, "").trim() : "";
        if (/^\d|^(IV|III|II|I)\b/i.test(pangkat) || /^[IVX]+$/.test(pangkat)) pangkat = "";   // isinya hanya golongan (mis. PPPK "IX")
        const st = cSt >= 0 ? String(r[cSt] || "").trim() : "";
        calon.push({ nama, nip: cNip >= 0 ? nipBersih(r[cNip]) || String(r[cNip] || "").trim() : "", golongan, pangkat: pangkat || PANGKAT[golongan] || "",
          jabatan: cJab >= 0 ? String(r[cJab] || "").replace(/\s+/g, " ").trim() : "", bidang: cBid >= 0 ? bidangDari(r[cBid]) : "",
          status: /pppk/i.test(st) ? (/paruh/i.test(st) ? "PPPK Paruh Waktu" : "PPPK") : /pns|cpns/i.test(st) ? "PNS" : /honor|non|ptt|kontrak/i.test(st) ? "Non-ASN / Honorer" : "",
          hp: cHp >= 0 ? String(r[cHp] || "").trim() : "" });
      });
    });
    if (!calon.length) return App.toast("Baris judul dengan kolom “Nama” dan “NIP”/“Jabatan” tidak ditemukan. Pakai ⤓ Format Excel.", 7000);
    await simpanCalon(calon, "Excel " + file.name);
  }

  async function dariPenandatangan() {
    const ttd = (await App.db.semua("penandatangan").catch(() => [])).filter((p) => p.nama);
    if (!ttd.length) return App.toast("Menu Penandatangan masih kosong.", 5000);
    await simpanCalon(ttd.map((p) => ({ nama: p.nama, nip: nipBersih(p.nip), golongan: golonganDari(p.pangkat), pangkat: String(p.pangkat || "").replace(/[,/(]?\s*\b(IV|III|II|I)\s*[\/.\-]?\s*[a-e]\b\)?/i, "").replace(/[\/,\-\s]+$/, "").trim(), jabatan: p.jabatan || "", bidang: p.bidang || "" })), "Penandatangan");
  }
})();
