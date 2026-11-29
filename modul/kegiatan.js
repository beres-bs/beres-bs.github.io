/* Modul: Sub-Kegiatan — daftar sub-kegiatan DPA (dipakai Persediaan dan SPJ).
   Bisa diisi otomatis dari Rekap Belanja DPA / DPA Perubahan (menu Impor Data). */
(function () {
  // kontrak per sub-kegiatan (diisi saat halaman dibuka) — untuk kolom hitungan & daftar kontrak
  let kontrakPer = {};
  let ttdList = [];   // penandatangan (untuk kolom PPTK otomatis)
  const nilaiKontrak = (r) => (kontrakPer[r.id] || []).reduce((s, c) => s + (Number(c.nilai) || 0), 0);
  const paguAktif = (r) => Number(r.paguPerubahan) || Number(r.paguMurni) || 0;
  const KOLOM = [
    { key: "kode", label: "Kode sub-kegiatan", tipe: "teks", petunjuk: "Contoh: 5.01.01.2.06.0001" },
    { key: "nama", label: "Nama sub-kegiatan", tipe: "teks", wajib: true },
    { key: "singkatan", label: "Nama singkat", tipe: "teks", petunjuk: "Contoh: Logistik, Litbang, Dok PD (dipakai di pilihan & rekap)" },
    { key: "bidang", label: "Bidang", tipe: "pilih", pilihan: () => App.K.bidang || [], petunjuk: "Untuk pengelompokan laporan persediaan per sub-kegiatan" },
    { key: "pptkOtomatis", label: "PPTK", tipe: "teks", hitung: (r) => (App.pptkDari(r.id, { penandatangan: ttdList, kegiatan: [r], kontrak: Object.values(kontrakPer).flat() }) || {}).nama || "" },
    { key: "pptk", label: "PPTK (isian khusus)", tipe: "pilih", sembunyiDiTabel: true, petunjuk: "Biasanya kosongkan saja: PPTK diambil dari menu Penandatangan (centang sub-kegiatan pada data PPTK, atau bidang PPTK). Isi di sini hanya bila ingin menetapkan khusus.",
      pilihan: async () => (await App.db.semua("penandatangan").catch(() => [])).filter((p) => p.peran === "PPTK" && p.aktif !== "Tidak aktif").map((p) => ({ nilai: p.id, label: p.nama })) },
    { key: "kegiatan", label: "Kegiatan", tipe: "teks", sembunyiDiTabel: true },
    { key: "program", label: "Program", tipe: "teks", sembunyiDiTabel: true },
    { key: "sumberDana", label: "Sumber dana", tipe: "teks", sembunyiDiTabel: true },
    { key: "paguMurni", label: "Pagu DPA (Rp)", tipe: "rupiah" },
    { key: "paguPerubahan", label: "Pagu DPA Perubahan (Rp)", tipe: "rupiah" },
    { key: "jmlKontrak", label: "Kontrak", tipe: "angka", hitung: (r) => (kontrakPer[r.id] || []).length },
    { key: "nilaiKontrak", label: "Nilai kontrak (Rp)", tipe: "rupiah", hitung: nilaiKontrak },
    { key: "sisaPagu", label: "Sisa pagu (Rp)", tipe: "rupiah", hitung: (r) => paguAktif(r) - nilaiKontrak(r) },
  ];

  // Jendela daftar SEMUA kontrak sebuah sub-kegiatan; klik kontrak untuk rinciannya
  async function bukaKontrak(k) {
    const daftar = (kontrakPer[k.id] || []).slice().sort((a, b) => String(a.tglSp || "").localeCompare(String(b.tglSp || "")));
    const petaPny = Object.fromEntries((await App.db.semua("penyedia").catch(() => [])).map((p) => [p.id, p]));
    const petaTtd = Object.fromEntries((await App.db.semua("penandatangan").catch(() => [])).map((p) => [p.id, p]));
    const total = nilaiKontrak(k), pg = paguAktif(k);
    const rp = (v) => (Number(v) ? App.rp(v) : "-");
    const detail = (c) => {
      const items = c.rincian || [];
      const isian = [["No. SP / kontrak", c.noSp], ["Tanggal", c.tglSp], ["Metode", c.metode], ["Penyedia", (petaPny[c.penyedia] || {}).nama],
        ["Nilai", c.nilai ? "Rp " + App.rp(c.nilai) : ""], ["Adendum", c.noAdendum ? c.noAdendum + " (nilai awal Rp " + App.rp(c.nilaiAwal || 0) + ")" : ""],
        ["Termin", c.termin], ["Dibayar termin ini", c.nilaiBayar ? "Rp " + App.rp(c.nilaiBayar) : ""], ["Jangka waktu", c.waktu],
        ["PPK", (petaTtd[c.ppk] || {}).nama], ["PPTK", (petaTtd[c.pptk] || {}).nama], ["Status", c.status], ["Keterangan", c.ket]].filter((x) => x[1]);
      return `<div class="rincian-kontrak"><table class="ctk-info"><tbody>${isian.map(([a, b]) => `<tr><td>${App.esc(a)}</td><td>: ${App.esc(b)}</td></tr>`).join("")}</tbody></table>
        ${items.length ? `<div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Barang / Jasa</th><th class="angka">Jumlah</th><th>Satuan</th><th class="angka">Harga</th><th class="angka">Jumlah (Rp)</th></tr></thead><tbody>
          ${items.map((x, i) => `<tr><td>${i + 1}</td><td>${App.esc(x.nama)}</td><td class="angka">${App.rp(x.jumlah)}</td><td>${App.esc(x.satuan || "")}</td><td class="angka">${App.rp(x.harga)}</td><td class="angka">${App.rp(x.jumlah * x.harga)}</td></tr>`).join("")}
          </tbody></table></div>` : '<p class="kecil">Rincian barang/jasa tidak tersedia (kontrak diinput manual).</p>'}</div>`;
    };
    // Rincian Belanja DPA per rekening (dari DPA / DPA Perubahan Rincian yang diunggah di Pusat Upload)
    const RD = k.rincianDpa || {};
    const versi = ["perubahan", "murni"].filter((v) => RD[v]);
    const htmlRinci = (v) => {
      const d = RD[v];
      if (!d) return "";
      const rek = d.rekening || [];
      const tot = rek.reduce((s, r) => s + (Number(r.jumlah) || 0), 0);
      return `<p class="kecil">${v === "perubahan" ? "DPA Perubahan" : "DPA"}${d.tanggal ? " · disahkan " + App.esc(d.tanggal) : ""}${d.namaFile ? " · " + App.esc(d.namaFile) : ""} · ${rek.length} rekening · jumlah Rp ${App.rp(tot || d.jumlah || 0)}. Klik rekening untuk rinciannya.</p>` +
        rek.map((r) => `<details class="rinci-rek"><summary><b>${App.esc(r.kode)}</b> ${App.esc(r.nama)} <span style="float:right"><b>Rp ${rp(r.jumlah)}</b>${r.kelompok ? ` <span class="lencana">persediaan · ${App.esc(r.kelompok)}</span>` : ""}</span></summary>
          <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Uraian / Spesifikasi</th><th class="angka">Koefisien</th><th>Satuan</th><th class="angka">Harga (Rp)</th><th class="angka">Jumlah (Rp)</th></tr></thead><tbody>
          ${(r.item || []).map((x, i) => `<tr><td>${i + 1}</td><td>${App.esc(x.n)}${x.j && x.j !== x.n ? `<div class="kecil">${App.esc(x.j)}</div>` : ""}</td><td class="angka">${x.v != null ? App.rp(x.v) : "-"}</td><td>${App.esc(x.s || "")}</td><td class="angka">${rp(x.h)}</td><td class="angka">${x.v && x.h ? App.rp(x.v * x.h) : "-"}</td></tr>`).join("") || '<tr><td colspan="6" class="kosong">Rincian tidak terbaca.</td></tr>'}
          </tbody></table></div></details>`).join("");
    };
    const dlg = document.createElement("dialog");
    dlg.style.width = "min(1000px, calc(100vw - 24px))";
    dlg.innerHTML = `<div class="dialog-kepala">📑 ${App.esc((k.kode ? k.kode + " " : "") + k.nama)}</div>
      <div class="dialog-isi">
        <div class="ringkas">
          <div class="kartu"><div class="kecil">Pagu ${k.paguPerubahan ? "DPA Perubahan" : "DPA"}</div><div class="angka-besar">Rp ${rp(pg)}</div></div>
          <div class="kartu"><div class="kecil">${daftar.length} kontrak</div><div class="angka-besar">Rp ${rp(total)}</div></div>
          <div class="kartu"><div class="kecil">Sisa pagu</div><div class="angka-besar"${pg - total < 0 ? ' style="color:var(--bahaya)"' : ""}>Rp ${pg ? App.rp(pg - total) : "-"}</div></div>
        </div>
        <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>No. SP / Kontrak</th><th>Tanggal</th><th>Paket</th><th>Penyedia</th><th>Metode</th><th class="angka">Nilai (Rp)</th><th>Status</th></tr></thead><tbody>
          ${daftar.map((c, i) => `<tr class="baris-klik" data-k="${i}" title="Klik untuk rincian"><td>${i + 1}</td><td class="kecil">${App.esc(c.noSp || "-")}${c.noAdendum ? "<br>Adendum" : ""}</td><td>${App.esc(c.tglSp || "")}</td>
            <td>${App.esc(c.paket || "")}</td><td>${App.esc((petaPny[c.penyedia] || {}).nama || "")}</td><td>${App.esc(c.metode || "")}</td><td class="angka"><b>${rp(c.nilai)}</b></td><td>${App.esc(c.status || "")}</td></tr>
            <tr class="baris-rincian" data-r="${i}" hidden><td></td><td colspan="7">${detail(c)}</td></tr>`).join("") ||
            '<tr><td colspan="8" class="kosong">Belum ada kontrak untuk sub-kegiatan ini.</td></tr>'}
        </tbody></table></div>
        <h2 style="margin-top:16px">Rincian Belanja DPA per rekening</h2>
        ${versi.length ? (versi.length > 1 ? `<div class="baris-alat"><label>Tampilkan <select class="v-rinci">${versi.map((v) => `<option value="${v}">${v === "perubahan" ? "DPA Perubahan" : "DPA murni"}</option>`).join("")}</select></label></div>` : "") + `<div class="wadah-rinci">${htmlRinci(versi[0])}</div>`
          : `<p class="kecil">Belum ada rincian belanja DPA untuk sub-kegiatan ini. Unggah PDF / Excel <b>DPA Rincian Belanja</b> sub-kegiatan ini di menu <a href="#/impor">Pusat Upload</a>.</p>`}
      </div>
      <div class="dialog-kaki"><a class="tombol" href="#/spj-kontrak" style="text-decoration:none">Buka menu Kontrak &amp; Pencairan</a><button class="tombol utama" type="button" data-tutup>Tutup</button></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("close", () => dlg.remove());
    dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
    dlg.querySelectorAll("a").forEach((a) => (a.onclick = () => dlg.close()));
    const vr = dlg.querySelector(".v-rinci");
    if (vr) vr.onchange = () => (dlg.querySelector(".wadah-rinci").innerHTML = htmlRinci(vr.value));
    dlg.querySelector("tbody").onclick = (e) => {
      const tr = e.target.closest("[data-k]");
      if (!tr) return;
      const r = dlg.querySelector('[data-r="' + tr.dataset.k + '"]');
      r.hidden = !r.hidden;
      tr.classList.toggle("terbuka", !r.hidden);
    };
    dlg.showModal();
  }
  App.daftarModul({
    id: "kegiatan",
    judul: "Sub-Kegiatan & Pagu DPA",
    ikon: "📋",
    koleksi: ["kegiatan"],
    perTahun: true,
    kolom: KOLOM,
    async tampil(el) {
      kontrakPer = {};
      ttdList = await App.db.semua("penandatangan").catch(() => []);
      (await App.db.semua("kontrak").catch(() => [])).filter((c) => c.tahun == null || c.tahun == App.K.tahun)
        .forEach((c) => { if (c.kegiatan) (kontrakPer[c.kegiatan] = kontrakPer[c.kegiatan] || []).push(c); });
      await App.crud(el, {
        saringBaris: (r) => App.kegBoleh(r),
        klikBaris: (r) => bukaKontrak(r),
        judulKlik: "Klik untuk melihat kontrak sub-kegiatan ini",
        judul: "Sub-Kegiatan & Pagu DPA",
        judulSatuan: "Sub-Kegiatan",
        keterangan: "Sub-kegiatan DPA. Dipakai di Barang Masuk dan di data Kontrak SPJ, serta untuk mencocokkan dengan LRA / SIPD Fungsional. " +
          "Bisa diisi otomatis dari <b>Rekap Belanja DPA / DPA Perubahan</b> (PDF dari SIPD).",
        koleksi: "kegiatan",
        tetap: { tahun: App.K.tahun },
        kolom: KOLOM,
        total: ["paguMurni", "paguPerubahan", "jmlKontrak", "nilaiKontrak", "sisaPagu"],
        urut: (a, b) => String(a.kode || a.nama).localeCompare(String(b.kode || b.nama), "id", { numeric: true }),
        alatTambahan: async (bilah, ctx) => {
          const T = App.K.tahun;
          const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
          let html = "";
          if (ctx.bisaTulis) html += '<a class="tombol utama" href="#/impor" style="text-decoration:none" title="Pagu diisi dari DPA / DPA Perubahan yang diunggah di Pusat Upload">⤒ Upload DPA di Pusat Upload</a> ';
          let kurang = [], lalu = [];
          if (ctx.bisaTulis) {
            // 1) katalog sub-kegiatan DPA yang ditanam di aplikasi (kode & nama, tanpa pagu)
            await App.muatSkrip("modul/katalog-subkegiatan.js").catch(() => {});
            const kat = (App.KATALOG_SUBKEGIATAN || {})[T] || [];
            const ada = await App.db.semua("kegiatan");
            const kodeAda = new Set(ada.map((k) => k.kode).filter(Boolean));
            kurang = kat.filter((s) => !kodeAda.has(s.kode));
            if (kurang.length) html += `<button class="tombol utama" type="button" data-isi-katalog>＋ Isi ${kurang.length} sub-kegiatan DPA ${T}</button> `;
            // 2) tahun ini masih kosong → tawarkan salin dari tahun sebelumnya
            if (!ada.length) {
              lalu = (await App.db.semuaLengkap("kegiatan")).filter((k) => k.tahun == T - 1);
              if (lalu.length) html += `<button class="tombol" type="button" data-salin-lalu>⎘ Salin ${lalu.length} sub-kegiatan dari TA ${T - 1}</button>`;
            }
            var adaSekarang = ada;
          }
          bilah.innerHTML = html;
          const selesai = async (pesan) => { App.db.lupakan("kegiatan"); App.toast(pesan, 5000); App.segarkan(); };

          const tIsi = bilah.querySelector("[data-isi-katalog]");
          if (tIsi) tIsi.onclick = async () => {
            if (!confirm("Isi " + kurang.length + " sub-kegiatan DPA " + T + " (kode rekening & nama)?\nPagu bisa diisi kemudian lewat Impor DPA.")) return;
            tIsi.disabled = true;
            const data = kurang.map((s) => {
              // sub-kegiatan buatan tangan yang namanya sama (belum berkode) dilengkapi, bukan dibuat baru
              const lama = adaSekarang.find((k) => !k.kode && norm(k.nama) === norm(s.nama));
              return Object.assign({}, lama || {}, {
                id: lama ? lama.id : "dpa_" + String(s.kode).replace(/\D/g, "") + "_" + T,
                tahun: T, kode: s.kode, nama: s.nama, kegiatan: s.kegiatan, program: s.program, sumberDana: s.sumberDana || "",
                bidang: (lama && lama.bidang) || App.bidangDariKode(s.kode),
                _sumber: "Katalog DPA " + T,
              });
            });
            try { await App.db.simpanBanyak("kegiatan", data); await selesai("✅ " + data.length + " sub-kegiatan DPA " + T + " ditambahkan."); }
            catch (e) { tIsi.disabled = false; App.toast("Gagal: " + e.message, 6000); }
          };
          const tSalin = bilah.querySelector("[data-salin-lalu]");
          if (tSalin) tSalin.onclick = async () => {
            if (!confirm("Salin " + lalu.length + " sub-kegiatan dari TA " + (T - 1) + " ke TA " + T + "?\n(kode, nama, nama singkat, kegiatan, program — tanpa pagu)")) return;
            tSalin.disabled = true;
            const data = lalu.map((k) => ({
              id: (k.kode ? "dpa_" + String(k.kode).replace(/\D/g, "") : "salin_" + k.id) + "_" + T,
              tahun: T, kode: k.kode || "", nama: k.nama, singkatan: k.singkatan || "", kegiatan: k.kegiatan || "", program: k.program || "", sumberDana: k.sumberDana || "",
              bidang: k.bidang || App.bidangDariKode(k.kode),
              _sumber: "Disalin dari TA " + (T - 1),
            }));
            try { await App.db.simpanBanyak("kegiatan", data); await selesai("✅ " + data.length + " sub-kegiatan disalin ke TA " + T + "."); }
            catch (e) { tSalin.disabled = false; App.toast("Gagal: " + e.message, 6000); }
          };
        },
        async sebelumHapus(id) {
          if ((await App.db.semua("masuk")).some((r) => r.kegiatan === id) || (await App.db.semua("kontrak")).some((r) => r.kegiatan === id)) {
            App.toast("Sub-kegiatan ini sudah dipakai di Barang Masuk atau Kontrak, jadi tidak bisa dihapus.", 5000);
            return false;
          }
          return true;
        },
      });
    },
  });
})();
