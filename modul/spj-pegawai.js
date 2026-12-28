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
    { key: "ruangKerja", label: "Ruangan kerja", tipe: "pilih", pilihan: async () => (App.pilihRuangKerja ? App.pilihRuangKerja() : []),
      petunjuk: "Laptop / kendaraan yang dipegang pegawai ini tampil di ruangan ini pada KIR. Boleh kosong: memakai ruangan bidangnya." },
    { key: "status", label: "Status", tipe: "pilih", pilihan: STATUS, bawaan: "PNS" },
    { key: "hp", label: "No. HP", tipe: "teks", sembunyiDiTabel: true },
    { key: "aktif", label: "Keterangan", tipe: "pilih", pilihan: ["Aktif", "Pindah / pensiun"], bawaan: "Aktif" },
    // masa tugas di OPD ini: dokumen bertanggal di luar masa ini tidak memakai pegawai ini
    { key: "berlakuMulai", label: "Bertugas mulai tanggal", tipe: "tanggal", sembunyiDiTabel: true, petunjuk: "Boleh kosong. Isi untuk pegawai pindahan / baru." },
    { key: "berlakuSampai", label: "Bertugas sampai tanggal", tipe: "tanggal", sembunyiDiTabel: true,
      petunjuk: "Isi bila pindah / pensiun. Ganti gelar / pangkat / jabatan orang yang sama: pakai tombol 🕘 Ganti data." },
    { key: "_masa", label: "Masa berlaku", tipe: "teks", hitung: (r) => App.teksMasaBerlaku(r) },
  ];
  const KOLOM_GANTI = [{ key: "nama", label: "Nama lengkap & gelar" }, { key: "nip", label: "NIP" }, { key: "golongan", label: "Golongan (mis. III/b, PPPK IX)" },
    { key: "pangkat", label: "Pangkat" }, { key: "jabatan", label: "Jabatan" }, { key: "bidang", label: "Bidang / unit kerja" }];
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const nipBersih = (s) => String(s || "").replace(/\D/g, "");
  const idDari = (p) => (nipBersih(p.nip).length >= 8 ? "pg_" + nipBersih(p.nip) : "pgn_" + norm(p.nama).slice(0, 60));

  // Akun dibatasi bidang (mis. PPTK): hanya pegawai yang bidangnya sama. Admin / akun tanpa bidang: semua.
  const pegawaiBoleh = (p) => {
    const s = App.bidangSaya();
    return !s || (!!p.bidang && s.includes(App.namaBidang(p.bidang)));
  };

  App.daftarModul({
    id: "spj-pegawai", judul: "Daftar Pegawai", ikon: "🧑‍💼", koleksi: ["pegawai"], kolom: KOLOM,
    async tampil(el) {
      const bisa = App.bolehTulis("spj-pegawai");
      let hasil = null;
      hasil = await App.crud(el, {
        aksiBaris: (r) => (bisa ? `<button type="button" class="tombol kecil-btn" data-ganti="${App.esc(r.id)}" title="Ganti nama / gelar / pangkat / jabatan mulai tanggal tertentu (data lama tetap dipakai untuk dokumen sebelumnya)">🕘 Ganti data</button> ` : ""),
        klikAksi: async (e) => {
          const t = e.target.closest("[data-ganti]");
          if (!t) return false;
          const r = (await App.db.semua("pegawai")).find((x) => x.id === t.dataset.ganti);
          if (r && (await App.gantiDataMulai("pegawai", r, KOLOM_GANTI).catch((x) => { App.toast("Gagal: " + x.message, 6000); return false; }))) hasil && hasil.gambar();
          return true;
        },
        judul: "Daftar Pegawai", judulSatuan: "Pegawai", koleksi: "pegawai", kolom: KOLOM,
        // akun yang dibatasi per bidang (mis. PPTK): hanya pegawai bidangnya
        saringBaris: pegawaiBoleh,
        keterangan: App.pitaBidang() + "Data pegawai untuk SPT / SPPD dan dokumen lain. Isi satu per satu, <b>unggah Excel</b> daftar pegawai (kolom Nama, NIP, Pangkat/Golongan, Jabatan, Bidang), atau ambil dari menu Penandatangan. Unggah ulang memperbarui data yang NIP-nya sama.<br>" +
          "<b>Ubah</b> = membetulkan salah ketik (berlaku untuk semua dokumen, juga dokumen lama). <b>🕘 Ganti data</b> = perubahan resmi mulai tanggal tertentu (gelar baru, naik pangkat, jabatan baru): dokumen sebelum tanggal itu tetap memakai data lama.",
        saring: { key: "bidang", label: "bidang", pilihan: App.K.bidang || [] },
        urut: (a, b) => (a.aktif === "Pindah / pensiun") - (b.aktif === "Pindah / pensiun") || urutGol(a.golongan) - urutGol(b.golongan) || String(a.nama).localeCompare(b.nama, "id"),
        // klik judul kolom / pilih "Urut: …" → golongan diurutkan dari yang tertinggi (IV/e … I/a, lalu PPPK)
        kunciUrut: { golongan: (r) => (r.golongan ? urutGol(r.golongan) : ""), pangkat: (r) => (r.golongan ? urutGol(r.golongan) : r.pangkat || "") },
        async sebelumSimpan(d) {
          if (d.aktif === "Pindah / pensiun" && !d.berlakuSampai) {
            d.berlakuSampai = App.geserHari(App.isoLokal(), -1);
            App.toast("“Bertugas sampai” diisi kemarin, supaya dokumen sebelum hari ini tetap memakai data pegawai ini. Ubah bila tanggalnya lain.", 9000);
          }
          if (d.golongan && PANGKAT[d.golongan] && !d.pangkat) d.pangkat = PANGKAT[d.golongan];
          if (d.nip) d.nip = nipBersih(d.nip) || d.nip;
          if (!(await App.cekSimpanPegawai(d))) return false;
        },
        alatTambahan: (bilah, ctx) => {
          bilah.insertAdjacentHTML("beforeend", '<button class="tombol" type="button" data-absen>🗒 Cetak Absen</button>');
          bilah.querySelector("[data-absen]").onclick = () => bukaAbsen(el).catch((e) => App.toast("Gagal membuka absen: " + e.message, 6000));
          if (!ctx.bisaTulis) return;
          bilah.insertAdjacentHTML("beforeend", '<button class="tombol" type="button" data-periksa-pg title="Cari NIP yang salah / kembar dan data di menu lain yang berbeda">🔎 Periksa data pegawai</button>');
          bilah.querySelector("[data-periksa-pg]").onclick = () => App.periksaPegawai().catch((e) => App.toast("Gagal: " + e.message, 6000));
          bilah.insertAdjacentHTML("beforeend", '<button class="tombol" type="button" data-ruang-kerja title="Pilih ruangan kerja beberapa pegawai sekaligus">🚪 Atur ruangan kerja</button>');
          bilah.querySelector("[data-ruang-kerja]").onclick = () => aturRuangKerja(ctx).catch((e) => App.toast("Gagal: " + e.message, 6000));
          bilah.insertAdjacentHTML("beforeend", `<button class="tombol" type="button" data-up>⤒ Upload Excel</button><input type="file" accept=".xlsx,.xls" hidden data-file>
            <button class="tombol" type="button" data-format>⤓ Format Excel</button>
            <button class="tombol" type="button" data-ttd>↻ Ambil dari Penandatangan</button>`);
          const f = bilah.querySelector("[data-file]");
          bilah.querySelector("[data-up]").onclick = () => f.click();
          f.onchange = async () => { const x = f.files[0]; f.value = ""; if (x) await unggah(x).catch((e) => App.toast("Gagal membaca Excel: " + e.message, 7000)); };
          bilah.querySelector("[data-format]").onclick = () => unduhFormat().catch((e) => App.toast("Gagal membuat format: " + e.message, 6000));
          bilah.querySelector("[data-ttd]").onclick = () => dariPenandatangan().catch((e) => App.toast("Gagal: " + e.message, 6000));
        },
      });
    },
  });

  /* Atur ruangan kerja banyak pegawai dalam satu layar (disaring per bidang). Hanya pegawai yang diubah yang disimpan. */
  async function aturRuangKerja(ctx) {
    const esc = App.esc;
    const [semua, ruangan, pil] = await Promise.all([App.db.semua("pegawai"), App.db.semua("ruangan"), App.pilihRuangKerja()]);
    if (!pil.length) return App.toast("Daftar Ruangan masih kosong. Isi dulu di menu Daftar Ruangan.", 6000);
    const peg = App.versiPada(semua, undefined, "Pindah / pensiun").filter((p) => p.nama && !App.TIDAK_AKTIF.includes(p.aktif) && pegawaiBoleh(p))
      .sort((a, b) => urutGol(a.golongan) - urutGol(b.golongan) || String(a.nama).localeCompare(b.nama, "id"));
    const B = (App.K.bidang || []).filter((b) => peg.some((p) => App.namaBidang(p.bidang) === b));
    const awal = B.find((b) => /sekretariat/i.test(b)) || B[0] || "";
    const oto = (p) => (App.ruangPemegang(ruangan, p.bidang, p.jabatan) || {}).nama || "belum ada ruangan bidang";
    const dlg = document.createElement("dialog");
    dlg.className = "dlg-ruang-kerja";
    dlg.innerHTML = `<form method="dialog"><div class="dialog-kepala">🚪 Atur ruangan kerja pegawai</div><div class="dialog-isi">
        <p class="kecil" style="margin:0 0 8px">Laptop dan kendaraan yang dipegang pegawai mengikuti ruangan ini di KIR. Yang dibiarkan <b>Otomatis</b> memakai ruangan bidangnya.</p>
        <select class="rk-bidang"><option value="">Semua bidang</option>${B.map((b) => `<option${b === awal ? " selected" : ""}>${esc(b)}</option>`).join("")}</select>
        <div class="tabel-bungkus" style="margin-top:8px"><table><thead><tr><th>Nama</th><th>Jabatan</th><th>Ruangan kerja</th></tr></thead><tbody>
        ${peg.map((p) => `<tr data-bid="${esc(App.namaBidang(p.bidang))}"><td>${esc(p.nama)}</td><td class="kecil">${esc(p.jabatan || "")}</td><td><select data-id="${esc(p.id)}" aria-label="Ruangan kerja ${esc(p.nama)}">
          <option value="">Otomatis (${esc(oto(p))})</option>${pil.map((x) => `<option value="${esc(x.nilai)}"${x.nilai === p.ruangKerja ? " selected" : ""}>${esc(x.label)}</option>`).join("")}</select></td></tr>`).join("")}
        </tbody></table></div></div>
      <div class="dialog-kaki"><button class="tombol" value="batal">Batal</button><button class="tombol utama" value="simpan">Simpan</button></div></form>`;
    dlg.style.cssText = "width:min(900px,96vw);max-width:96vw";
    document.body.appendChild(dlg);
    const saringBid = () => { const b = dlg.querySelector(".rk-bidang").value; dlg.querySelectorAll("tr[data-bid]").forEach((t) => (t.hidden = !!b && t.dataset.bid !== b)); };
    dlg.querySelector(".rk-bidang").onchange = saringBid;
    saringBid();
    dlg.addEventListener("close", async () => {
      if (dlg.returnValue !== "simpan") return dlg.remove();
      const p0 = App.pengguna || {}, o = (p0.nama || "") + (p0.nip ? " (" + p0.nip + ")" : ""), kini = new Date().toISOString();
      const ubah = [...dlg.querySelectorAll("select[data-id]")].map((s) => [peg.find((p) => p.id === s.dataset.id), s.value])
        .filter(([p, v]) => (pil.some((x) => x.nilai === p.ruangKerja) ? p.ruangKerja : "") !== v).map(([p, v]) => Object.assign({}, semua.find((x) => x.id === p.id), { ruangKerja: v, _oleh: o, _waktu: kini }));
      if (!ubah.length) { dlg.remove(); return App.toast("Tidak ada yang diubah."); }
      try {
        await App.db.simpanBanyak("pegawai", ubah, { aksi: "Ubah", ket: "Ruangan kerja" });
        dlg.remove();
        App.toast(`✅ Ruangan kerja ${ubah.length} pegawai disimpan.`, 4000);
        ctx.gambar();
      } catch (e) {
        App.toast(/permission|insufficient/i.test(e.message || "") ? "Akun Anda tidak punya izin mengubah data ini." : "Gagal menyimpan: " + e.message, 6000);
        dlg.showModal();
      }
    });
    dlg.showModal();
  }

  /* ---------------- CETAK ABSEN / DAFTAR HADIR ----------------
     Judul, sub judul & baris keterangan bebas diubah; cakupan: semua (satu daftar), semua dipisah per bidang
     (satu lembar per bidang), atau bidang tertentu; urutan; kolom; kop; tanda tangan. F4, cetak & Word. */
  const KUNCI_ABSEN = "beres_absen_opsi";
  const ABSEN_AWAL = {
    judul: "DAFTAR HADIR PEGAWAI",
    sub: "",
    info: "Hari / Tanggal : ......................................................\nKegiatan : ......................................................\nTempat : ......................................................",
    cakupan: "semua", bidang: [], status: ["PNS", "PPPK", "PPPK Paruh Waktu", "Non-ASN / Honorer", ""],
    urut: "golongan", kolNip: true, kolGol: true, kolJab: true, kolBid: false, kolKet: true,
    kosong: 2, kop: true, ttd: "kepala", lanskap: false, tinggi: 9,
  };
  async function bukaAbsen(el) {
    let o;
    try { o = Object.assign({}, ABSEN_AWAL, JSON.parse(localStorage.getItem(KUNCI_ABSEN) || "{}")); } catch (e) { o = Object.assign({}, ABSEN_AWAL); }
    const [pegSemua, pjb] = await Promise.all([App.db.semua("pegawai").catch(() => []), App.db.semua("penandatangan").catch(() => [])]);
    const peg = pegSemua.filter(pegawaiBoleh);
    const B = (App.K.bidang || []).slice();
    const TANPA = "(Tanpa bidang)";
    const esc = App.esc;
    const pejabat = App.versiPada(pjb).filter((p) => p.nama && p.aktif !== "Tidak aktif");
    const kepala = pejabat.find((p) => /Pengguna Anggaran/.test(p.peran || "")) || pejabat[0];
    const simpanOpsi = () => { try { localStorage.setItem(KUNCI_ABSEN, JSON.stringify(o)); } catch (e) {} };
    const bidangOf = (p) => (p.bidang && String(p.bidang).trim()) || TANPA;
    const URUT = {
      golongan: (a, b) => urutGol(a.golongan) - urutGol(b.golongan) || String(a.nama).localeCompare(String(b.nama), "id"),
      nama: (a, b) => String(a.nama).localeCompare(String(b.nama), "id"),
      jabatan: (a, b) => String(a.jabatan || "~").localeCompare(String(b.jabatan || "~"), "id") || String(a.nama).localeCompare(String(b.nama), "id"),
      nip: (a, b) => String(a.nip || "~").localeCompare(String(b.nip || "~")),
      bidang: (a, b) => (B.indexOf(bidangOf(a)) + 1 || 99) - (B.indexOf(bidangOf(b)) + 1 || 99) || urutGol(a.golongan) - urutGol(b.golongan) || String(a.nama).localeCompare(String(b.nama), "id"),
    };
    const semuaBidang = () => { const ada = new Set(peg.map(bidangOf)); return B.filter((b) => ada.has(b)).concat([...ada].filter((b) => !B.includes(b)).sort()); };

    function lembar() {
      const terpilih = App.versiPada(peg, undefined, "Pindah / pensiun").filter((p) => p.nama && !App.TIDAK_AKTIF.includes(p.aktif) && o.status.includes(p.status || ""));
      let kelompok;
      if (o.cakupan === "semua") kelompok = [{ judul: "", isi: terpilih }];
      else {
        const daftarB = o.cakupan === "pilih" ? semuaBidang().filter((b) => o.bidang.includes(b)) : semuaBidang();
        if (o.cakupan === "pilih-gabung") kelompok = [{ judul: "", isi: terpilih.filter((p) => daftarB.includes(bidangOf(p))) }];
        else kelompok = daftarB.map((b) => ({ judul: b, isi: terpilih.filter((p) => bidangOf(p) === b) })).filter((k) => k.isi.length);
      }
      kelompok.forEach((k) => k.isi.sort(URUT[o.urut] || URUT.golongan));
      const info = String(o.info || "").split(/\n/).map((x) => x.trim()).filter(Boolean);
      const kol = [["no", "No", "4%"], ["nama", "Nama", ""]].concat(o.kolNip ? [["nip", "NIP", "17%"]] : [], o.kolGol ? [["gol", "Pangkat / Gol.", "14%"]] : [], o.kolJab ? [["jab", "Jabatan", "20%"]] : [],
        o.kolBid && o.cakupan !== "bidang" ? [["bid", "Bidang", "12%"]] : [], [["ttd", "Tanda Tangan", "19%"]], o.kolKet ? [["ket", "Ket.", "7%"]] : []);
      const sel = (k, p, i) => {
        if (!p) return k === "no" ? `<td class="tengah">${i + 1}</td>` : k === "ttd" ? `<td class="ttd-absen" style="text-align:${i % 2 ? "center" : "left"}">${i + 1}. ..............</td>` : "<td></td>";
        switch (k) {
          case "no": return `<td class="tengah">${i + 1}</td>`;
          case "nama": return `<td>${esc(p.nama)}</td>`;
          case "nip": return `<td>${esc(p.nip || "-")}</td>`;
          case "gol": return `<td>${esc([p.pangkat, p.golongan].filter(Boolean).join(" / ") || "-")}</td>`;
          case "jab": return `<td>${esc(p.jabatan || "")}</td>`;
          case "bid": return `<td>${esc(bidangOf(p) === TANPA ? "" : bidangOf(p))}</td>`;
          case "ttd": return `<td class="ttd-absen" style="text-align:${i % 2 ? "center" : "left"}">${i + 1}. ..............</td>`;
          default: return "<td></td>";
        }
      };
      const ttdHtml = () => {
        const p = o.ttd === "kepala" ? kepala : o.ttd && o.ttd !== "tanpa" ? pejabat.find((x) => x.id === o.ttd) : null;
        if (!p) return "";
        return `<table class="ttd-surat tanpa-garis"><tr><td class="kosong-ttd"></td><td>${esc((App.K.kop || {}).kota || "")}, ................................<br>${App.jabatanHtml(p.jabatan || "", 40)}<div class="ruang-ttd"></div><b><u>${esc(p.nama)}</u></b><br>${p.pangkat ? esc(p.pangkat) + "<br>" : ""}NIP. ${esc(p.nip || "")}</td></tr></table>`;
      };
      if (!kelompok.length || kelompok.every((k) => !k.isi.length)) return '<div class="kartu"><p class="kosong">Tidak ada pegawai yang sesuai pilihan. Periksa cakupan/bidang/status, atau isi Daftar Pegawai dulu.</p></div>';
      return kelompok.map((k) => `<section class="lembar-cetak surat absen${o.lanskap ? " lanskap" : ""}" data-nama="Absen ${esc(k.judul || "Semua")}">
          ${o.kop ? App.kopSurat() : ""}
          <div class="judul-absen">${String(o.judul || "").split(/\n/).map(esc).join("<br>")}</div>
          ${o.sub ? `<div class="sub-absen">${String(o.sub).split(/\n/).map(esc).join("<br>")}</div>` : ""}
          ${k.judul ? `<div class="sub-absen"><b>${esc(k.judul === TANPA ? "Tanpa bidang" : /^(bidang|sekretariat)/i.test(k.judul) ? k.judul.toUpperCase() : "BIDANG " + k.judul.toUpperCase())}</b></div>` : ""}
          ${info.length ? `<table class="tanpa-garis info-absen">${info.map((x) => { const m = x.match(/^([^:]+):(.*)$/); return m ? `<tr><td>${esc(m[1].trim())}</td><td>:</td><td>${esc(m[2].trim())}</td></tr>` : `<tr><td colspan="3">${esc(x)}</td></tr>`; }).join("")}</table>` : ""}
          <table class="tabel-surat tabel-absen"><thead><tr>${kol.map(([, l, w]) => `<th${w ? ` style="width:${w}"` : ""}>${l}</th>`).join("")}</tr></thead>
            <tbody>${k.isi.map((p, i) => `<tr>${kol.map(([c]) => sel(c, p, i)).join("")}</tr>`).join("")}
            ${Array.from({ length: Math.max(0, Number(o.kosong) || 0) }, (_, j) => `<tr>${kol.map(([c]) => sel(c, null, k.isi.length + j)).join("")}</tr>`).join("")}</tbody></table>
          ${ttdHtml()}
        </section>`).join("");
    }

    const panel = document.createElement("div");
    panel.className = "panel-absen";
    el.classList.add("mode-absen");
    el.appendChild(panel);
    const opsiBidang = () => semuaBidang().map((b) => `<label class="centang-ringan"><input type="checkbox" class="a-bidang" value="${esc(b)}"${o.bidang.includes(b) ? " checked" : ""}> ${esc(b)}</label>`).join("");
    const cek = (id, label) => `<label class="centang-ringan"><input type="checkbox" data-o="${id}"${o[id] ? " checked" : ""}> ${label}</label>`;
    panel.innerHTML = `
      <style class="gaya-absen"></style>
      <style>
        .mode-absen > :not(.panel-absen) { display: none !important; }
        .panel-absen .grid-absen { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px 16px; }
        .panel-absen .grid-absen label.blok { display: flex; flex-direction: column; gap: 3px; font-size: 12px; }
        .panel-absen .grup-cek { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 13px; }
        .absen { font-family: Arial, sans-serif; font-size: 13px; max-width: 860px; margin: 14px auto; background: #fff; padding: 16px 20px; box-shadow: 0 1px 4px rgba(0,0,0,.12); color: #000; }
        .absen.lanskap { max-width: 1200px; }
        .judul-absen { text-align: center; font-weight: bold; font-size: 14px; margin: 4px 0 2px; }
        .sub-absen { text-align: center; margin: 0 0 4px; }
        .info-absen { margin: 8px 0 6px; width: auto !important; } .info-absen td { padding: 1px 6px 1px 0; border: 0 !important; }
        .info-absen td:first-child { width: 120px; }
        .tabel-absen { width: 100%; border-collapse: collapse; }
        .tabel-absen th, .tabel-absen td { border: 1px solid #000 !important; padding: 3px 5px; font-size: 12px; color: #000; vertical-align: top; }
        .tabel-absen th { background: #f1f3f5; text-align: center; vertical-align: middle; text-transform: none; letter-spacing: 0; white-space: normal; }
        .tabel-absen td.ttd-absen { vertical-align: bottom; white-space: nowrap; }
        .absen .ttd-surat { width: 100%; margin-top: 14px; break-inside: avoid; } .absen .ttd-surat td { text-align: center; width: 50%; border: 0 !important; }
        .absen .ruang-ttd { height: 60px; }
        @media print {
          .absen { box-shadow: none; margin: 0; padding: 0; max-width: none; font-size: 10.5pt; }
          .tabel-absen th, .tabel-absen td { font-size: 9.5pt; padding: 2px 4px; }
          .tabel-absen tr { break-inside: avoid; }
          .absen .ruang-ttd { height: 52px; }
        }
      </style>
      <h1>🗒 Cetak Absen / Daftar Hadir</h1>
      <div class="kartu tak-cetak">
        <div class="grid-absen">
          <label class="blok">Judul (Enter = baris baru)<textarea data-o="judul" rows="2">${esc(o.judul)}</textarea></label>
          <label class="blok">Sub judul (opsional, mis. nama kegiatan)<textarea data-o="sub" rows="2">${esc(o.sub)}</textarea></label>
          <label class="blok">Baris keterangan — format <i>Label : isi</i>, satu per baris<textarea data-o="info" rows="3">${esc(o.info)}</textarea></label>
        </div>
        <div class="grid-absen" style="margin-top:10px">
          <label class="blok">Cakupan<select data-o="cakupan">
            ${[["semua", "Semua pegawai — satu daftar"], ["bidang", "Semua pegawai — dipisah per bidang (satu lembar per bidang)"], ["pilih", "Bidang tertentu — satu lembar per bidang"], ["pilih-gabung", "Bidang tertentu — digabung satu daftar"]]
              .map(([v, l]) => `<option value="${v}"${o.cakupan === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
          <label class="blok">Urutan<select data-o="urut">
            ${[["golongan", "Golongan / pangkat (tertinggi dulu)"], ["nama", "Nama (A–Z)"], ["jabatan", "Jabatan (A–Z)"], ["nip", "NIP"], ["bidang", "Bidang, lalu golongan"]]
              .map(([v, l]) => `<option value="${v}"${o.urut === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
          <label class="blok">Tanda tangan di bawah<select data-o="ttd">
            <option value="tanpa"${o.ttd === "tanpa" ? " selected" : ""}>Tanpa tanda tangan</option>
            <option value="kepala"${o.ttd === "kepala" ? " selected" : ""}>Kepala (Pengguna Anggaran)${kepala ? " — " + esc(kepala.nama) : ""}</option>
            ${pejabat.map((p) => `<option value="${esc(p.id)}"${o.ttd === p.id ? " selected" : ""}>${esc(p.nama)} — ${esc(p.jabatan || p.peran || "")}</option>`).join("")}</select></label>
          <label class="blok">Baris kosong tambahan<input type="number" min="0" max="30" data-o="kosong" value="${esc(o.kosong)}"></label>
        </div>
        <div class="baris-bidang" style="margin-top:10px"${o.cakupan.startsWith("pilih") ? "" : " hidden"}><div class="kecil">Pilih bidang:</div><div class="grup-cek">${opsiBidang()}</div></div>
        <div style="margin-top:10px" class="kecil">Status pegawai:</div>
        <div class="grup-cek">${["PNS", "PPPK", "PPPK Paruh Waktu", "Non-ASN / Honorer"].map((s) => `<label class="centang-ringan"><input type="checkbox" class="a-status" value="${s}"${o.status.includes(s) ? " checked" : ""}> ${s}</label>`).join("")}</div>
        <div style="margin-top:10px" class="kecil">Kolom & tampilan:</div>
        <div class="grup-cek">${cek("kolNip", "NIP")}${cek("kolGol", "Pangkat / Gol.")}${cek("kolJab", "Jabatan")}${cek("kolBid", "Bidang")}${cek("kolKet", "Keterangan")}${cek("kop", "Kop surat")}${cek("lanskap", "Kertas mendatar (F4 landscape)")}</div>
        <div class="baris-alat" style="margin:12px 0 0">
          <button type="button" class="tombol" data-kembali>← Kembali ke Daftar Pegawai</button>
          <button type="button" class="tombol" data-awal>↺ Isian bawaan</button>
          <span class="dorong"></span>
          <span class="kecil hitung-absen"></span>
          <button type="button" class="tombol utama" data-cetak-absen>🖨 Cetak (F4)</button>
          <button type="button" class="tombol" data-word-absen>⤓ Word</button>
        </div>
      </div>
      <div class="pratinjau-absen"></div>`;

    const gambar = () => {
      panel.querySelector(".gaya-absen").textContent = o.lanskap ? "@page { size: 330mm 215mm; margin: 10mm 12mm; @bottom-right { content: none; } }" : "@page { size: 215mm 330mm; margin: 12mm 12mm 12mm 18mm; @bottom-right { content: none; } }";
      panel.querySelector(".pratinjau-absen").innerHTML = lembar();
      const n = panel.querySelectorAll(".pratinjau-absen .lembar-cetak").length;
      panel.querySelector(".hitung-absen").textContent = n ? n + " lembar" : "";
      panel.querySelector(".baris-bidang").hidden = !o.cakupan.startsWith("pilih");
    };
    const baca = () => {
      panel.querySelectorAll("[data-o]").forEach((x) => { o[x.dataset.o] = x.type === "checkbox" ? x.checked : x.type === "number" ? Number(x.value) || 0 : x.value; });
      o.bidang = [...panel.querySelectorAll(".a-bidang:checked")].map((x) => x.value);
      o.status = [...panel.querySelectorAll(".a-status:checked")].map((x) => x.value).concat(panel.querySelector('.a-status[value="Non-ASN / Honorer"]').checked ? [""] : []);
      simpanOpsi();
      gambar();
    };
    panel.addEventListener("change", baca);
    panel.addEventListener("input", (e) => { if (e.target.tagName === "TEXTAREA") baca(); });
    panel.querySelector("[data-kembali]").onclick = () => { panel.remove(); el.classList.remove("mode-absen"); };
    panel.querySelector("[data-awal]").onclick = () => { if (!confirm("Kembalikan semua isian absen ke bawaan?")) return; localStorage.removeItem(KUNCI_ABSEN); panel.remove(); el.classList.remove("mode-absen"); bukaAbsen(el); };
    panel.querySelector("[data-cetak-absen]").onclick = () => window.print();
    panel.querySelector("[data-word-absen]").onclick = () => App.keWord(String(o.judul || "Absen").split(/\n/)[0] + (o.cakupan === "semua" ? "" : " per bidang"), panel.querySelector(".pratinjau-absen"));
    gambar();
    App.pasTinggi(panel);
    window.scrollTo(0, 0);
  }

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

  /* Format Excel Daftar Pegawai: berisi pegawai yang sudah ada (untuk diperbaiki) + baris kosong untuk pegawai baru.
     Golongan, bidang, status, keterangan dipilih dari daftar (▼). Unggah ulang memperbarui pegawai yang NIP-nya sama. */
  async function unduhFormat() {
    const ada = (await App.db.semua("pegawai").catch(() => [])).filter((p) => p.nama)
      .sort((a, b) => (a.aktif === "Pindah / pensiun") - (b.aktif === "Pindah / pensiun") || urutGol(a.golongan) - urutGol(b.golongan) || String(a.nama).localeCompare(b.nama, "id"));
    await App.formatIsianExcel({
      namaFile: "Format Daftar Pegawai " + (App.K.namaAplikasi || "") + ".xlsx",
      lembar: "Pegawai",
      judul: ["FORMAT DAFTAR PEGAWAI — " + ((App.K.kop || {}).opd || App.K.instansi || ""), "Perbaiki baris yang ada, atau isi baris kosong di bawah untuk pegawai baru. Lalu unggah lewat ⤒ Upload Excel."],
      kolom: [
        { judul: "NO", lebar: 5, jenis: "lihat", sumber: "Urutan" },
        { judul: "NAMA", lebar: 36, jenis: "isi", sumber: "Wajib — lengkap dengan gelar" },
        { judul: "NIP", lebar: 22, jenis: "isi", teks: true, sumber: "18 angka (kosong: Non-ASN)" },
        { judul: "GOLONGAN", lebar: 12, jenis: "isi", pilihan: GOLONGAN, sumber: "Pilih ▼" },
        { judul: "PANGKAT", lebar: 24, jenis: "isi", sumber: "Boleh kosong — otomatis dari golongan" },
        { judul: "JABATAN", lebar: 42, jenis: "isi", sumber: "Seperti tertulis di SK" },
        { judul: "BIDANG", lebar: 34, jenis: "isi", pilihan: App.K.bidang || [], sumber: "Pilih ▼" },
        { judul: "STATUS", lebar: 18, jenis: "isi", pilihan: STATUS, sumber: "Pilih ▼" },
        { judul: "KETERANGAN", lebar: 17, jenis: "isi", pilihan: ["Aktif", "Pindah / pensiun"], sumber: "Pilih ▼" },
        { judul: "NO. HP", lebar: 16, jenis: "isi", teks: true },
      ],
      baris: ada.map((p, i) => [i + 1, p.nama || "", p.nip || "", p.golongan || "", p.pangkat || "", p.jabatan || "", p.bidang || "", p.status || "", p.aktif || "Aktif", p.hp || ""]),
      kosong: 25, bekuKolom: 2,
      petunjuk: [
        "PETUNJUK MENGISI FORMAT DAFTAR PEGAWAI",
        "",
        "1. Baris yang sudah terisi = pegawai yang ada di aplikasi sekarang. Perbaiki bila perlu (mis. jabatan, golongan baru).",
        "2. Pegawai baru: isi baris kosong di bawahnya. NAMA wajib, lengkap dengan gelar.",
        "3. NIP diketik 18 angka tanpa spasi (kolom sudah berformat teks, jadi tidak berubah menjadi 1,98E+17). Non-ASN: kosongkan.",
        "4. GOLONGAN, BIDANG, STATUS, KETERANGAN: klik sel lalu pilih dari panah ▼. PANGKAT boleh kosong — diisi otomatis dari golongan (PNS).",
        "5. Pegawai yang pindah / pensiun: ubah KETERANGAN menjadi “Pindah / pensiun” (jangan dihapus barisnya, agar riwayat SK/BAST tetap terbaca).",
        "6. Jangan mengubah judul kolom. Simpan, lalu di aplikasi: Daftar Pegawai → ⤒ Upload Excel → pilih file ini.",
        "   Pegawai dengan NIP yang sama diperbarui; yang belum ada ditambahkan. Nama, NIP, dan jabatan di Pemegang Barang (SK/BAST) ikut menyesuaikan.",
      ],
    });
    App.toast("Format Daftar Pegawai diunduh (" + ada.length + " pegawai + 25 baris kosong).", 6000);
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
      const cNama = col(/nama/), cNip = col(/nip/), cGol = col(/gol/), cPkt = col(/pangkat/), cJab = col(/jabatan/), cBid = col(/bidang|unit|bagian|sub ?bag/), cSt = col(/status/), cHp = col(/hp|telp|telepon|wa/), cAkt = col(/keterangan|aktif/);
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
          hp: cHp >= 0 ? String(r[cHp] || "").trim() : "",
          aktif: cAkt >= 0 ? (/pindah|pensiun|mutasi|keluar/i.test(String(r[cAkt] || "")) ? "Pindah / pensiun" : /aktif/i.test(String(r[cAkt] || "")) ? "Aktif" : "") : "" });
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
