/* Modul: Sub-Kegiatan — daftar sub-kegiatan DPA (dipakai Persediaan dan SPJ).
   Bisa diisi otomatis dari Rekap Belanja DPA / DPA Perubahan (menu Impor Data). */
(function () {
  // kontrak per sub-kegiatan (diisi saat halaman dibuka) — untuk kolom hitungan & daftar kontrak
  let kontrakPer = {};
  let ttdList = [];   // penandatangan (untuk kolom PPTK otomatis)
  const nilaiKontrak = (r) => (kontrakPer[r.id] || []).reduce((s, c) => s + (Number(c.nilai) || 0), 0);
  // pagu berlaku = DPA Perubahan bila sudah ada (termasuk 0 = dihapus di perubahan), selain itu DPA Murni
  const adaP = (r) => r.paguPerubahan != null && r.paguPerubahan !== "";
  const paguAktif = (r) => (adaP(r) ? Number(r.paguPerubahan) || 0 : Number(r.paguMurni) || 0);
  const KOLOM = [
    { key: "kode", label: "Kode sub-kegiatan", tipe: "teks", petunjuk: "Contoh: 5.01.01.2.06.0001 (sama dengan DPA)" },
    { key: "nama", label: "Nama sub-kegiatan (lengkap sesuai DPA)", tipe: "teks", wajib: true },
    { key: "singkatan", label: "Nama singkat (opsional)", tipe: "teks", sembunyiDiTabel: true, petunjuk: "Tidak dipakai di laporan — laporan selalu memakai kode + nama lengkap sesuai DPA." },
    { key: "bidang", label: "Bidang", tipe: "pilih", pilihan: () => App.K.bidang || [], petunjuk: "Untuk pengelompokan laporan persediaan per sub-kegiatan" },
    { key: "pptkOtomatis", label: "PPTK", tipe: "teks", hitung: (r) => (App.pptkDari(r.id, { penandatangan: ttdList, kegiatan: [r], kontrak: Object.values(kontrakPer).flat() }) || {}).nama || "" },
    { key: "pptk", label: "PPTK (isian khusus)", tipe: "pilih", sembunyiDiTabel: true, petunjuk: "Biasanya kosongkan saja: PPTK diambil dari menu Penandatangan (centang sub-kegiatan pada data PPTK, atau bidang PPTK). Isi di sini hanya bila ingin menetapkan khusus.",
      pilihan: async () => (await App.db.semua("penandatangan").catch(() => [])).filter((p) => p.peran === "PPTK" && App.berlakuPada(p)).map((p) => ({ nilai: p.id, label: p.nama })) },
    { key: "kegiatan", label: "Kegiatan", tipe: "teks", sembunyiDiTabel: true },
    { key: "program", label: "Program", tipe: "teks", sembunyiDiTabel: true },
    { key: "sumberDana", label: "Sumber dana", tipe: "teks", sembunyiDiTabel: true },
    { key: "paguMurni", label: "Pagu DPA Murni (Rp)", tipe: "rupiah" },
    { key: "paguPerubahan", label: "Pagu DPA Perubahan (Rp)", tipe: "rupiah", petunjuk: "Kosongkan bila belum ada DPA Perubahan." },
    { key: "paguBerlaku", label: "Pagu berlaku (Rp)", tipe: "rupiah", hitung: paguAktif },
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
    // DPA bisa berubah lebih dari sekali: semua versi perubahan (terbaru dulu), lalu DPA murni
    const vP = App.versiPerubahan(RD);
    const VERSI_R = vP.map((d, i) => ({ id: "p" + i, d, label: "DPA Perubahan" + (vP.length > 1 ? " ke-" + (i + 1) : "") })).reverse()
      .concat(RD.murni ? [{ id: "murni", d: RD.murni, label: "DPA murni" }] : []);
    await App.muatSkrip("inti/banding-dpa.js");
    const VA = App.versiDpa(RD), BANDING = VA.slice(1).map((b, i) => ({ id: "b" + b.id, a: VA[i], b })).reverse();   // sebelum → setelah
    const versi = BANDING.concat(VERSI_R).map((x) => x.id);
    const htmlRinci = (v) => {
      const B = BANDING.find((y) => y.id === v);
      if (B) return `<p class="kecil">${App.esc(App.ringkasBandingDpa(B.a.d, B.b.d).teks)}</p><div class="tabel-bungkus">${App.tabelBandingDpa(B.a.d, B.b.d)}</div>`;
      const x = VERSI_R.find((y) => y.id === v), d = x && x.d;
      if (!d) return "";
      const rek = d.rekening || [];
      const tot = rek.reduce((s, r) => s + (Number(r.jumlah) || 0), 0);
      return `<p class="kecil">${App.esc(x.label)}${d.tanggal ? " · disahkan " + App.esc(d.tanggal) : ""}${d.namaFile ? " · " + App.esc(d.namaFile) : ""} · ${rek.length} rekening · jumlah Rp ${App.rp(tot || d.jumlah || 0)}. Klik rekening untuk rinciannya.</p>` +
        rek.map((r) => `<details class="rinci-rek"><summary><b>${App.esc(r.kode)}</b> ${App.esc(r.nama)} <span style="float:right"><b>Rp ${rp(r.jumlah)}</b>${r.kelompok ? ` <span class="lencana">persediaan · ${App.esc(r.kelompok)}</span>` : ""}</span></summary>
          <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Uraian / Spesifikasi</th><th class="angka">Koefisien</th><th>Satuan</th><th class="angka">Harga (Rp)</th><th class="angka">Jumlah (Rp)</th></tr></thead><tbody>
          ${(r.item || []).map((x, i) => `<tr><td>${i + 1}</td><td>${App.esc(x.n)}${x.j && x.j !== x.n ? `<div class="kecil">${App.esc(x.j)}</div>` : ""}</td><td class="angka">${x.v != null ? App.rp(x.v) : "-"}</td><td>${App.esc(x.s || "")}</td><td class="angka">${rp(x.h)}</td><td class="angka">${x.v && x.h ? App.rp(x.v * x.h) : "-"}</td></tr>`).join("") || '<tr><td colspan="6" class="kosong">Rincian tidak terbaca.</td></tr>'}
          </tbody></table></div></details>`).join("");
    };
    const dlg = document.createElement("dialog");
    dlg.style.width = "min(1250px, calc(100vw - 24px))";
    dlg.innerHTML = `<div class="dialog-kepala">📑 ${App.esc((k.kode ? k.kode + " " : "") + k.nama)}</div>
      <div class="dialog-isi">
        <div class="ringkas">
          <div class="kartu"><div class="kecil">Pagu ${adaP(k) ? "DPA Perubahan" : "DPA Murni"}</div><div class="angka-besar">Rp ${rp(pg)}</div></div>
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
        ${versi.length ? (versi.length > 1 ? `<div class="baris-alat"><label>Tampilkan <select class="v-rinci">${BANDING.map((x) => `<option value="${x.id}">${App.esc("📊 Perubahannya: " + x.a.label + " → " + x.b.label)}</option>`).join("")}${VERSI_R.map((x) => `<option value="${x.id}">${App.esc(x.label + (x.d.tanggal ? " · " + x.d.tanggal : ""))}</option>`).join("")}</select></label></div>` : "") + `<div class="wadah-rinci">${htmlRinci(versi[0])}</div>`
          : `<p class="kecil">Belum ada rincian belanja DPA untuk sub-kegiatan ini. Unggah PDF / Excel <b>DPA Rincian Belanja</b> sub-kegiatan ini di menu <a href="#/impor">Pusat Upload</a>.</p>`}
      </div>
      <div class="dialog-kaki"><a class="tombol" href="#/rincian-dpa" data-ke-rincian style="text-decoration:none">📑 Buka Isi DPA (Barang &amp; Harga)</a><a class="tombol" href="#/spj-kontrak" style="text-decoration:none">Buka menu Kontrak &amp; Pencairan</a><button class="tombol utama" type="button" data-tutup>Tutup</button></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("close", () => dlg.remove());
    dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
    dlg.querySelectorAll("a").forEach((a) => (a.onclick = () => dlg.close()));
    dlg.querySelector("[data-ke-rincian]").addEventListener("click", () => { try { sessionStorage.setItem("rincian_dpa", JSON.stringify({ sub: k.id })); } catch (e) {} });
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
    judul: "Daftar Sub-Kegiatan & Sisa Pagu",
    ikon: "📋",
    koleksi: ["kegiatan"],
    perTahun: true,
    kolom: KOLOM,
    async tampil(el) {
      kontrakPer = {};
      ttdList = App.versiPada(await App.db.semua("penandatangan").catch(() => []));   // PPTK yang menjabat pada TA ini
      (await App.db.semua("kontrak").catch(() => [])).filter((c) => c.tahun == null || c.tahun == App.K.tahun)
        .forEach((c) => { if (c.kegiatan) (kontrakPer[c.kegiatan] = kontrakPer[c.kegiatan] || []).push(c); });
      await App.crud(el, {
        saringBaris: (r) => App.kegBoleh(r),
        // cari dengan kode / nama sub-kegiatan, kegiatan, program, atau kode / nama rekening belanja (rincian DPA)
        teksCari: (r) => App.teksCariSub(r),
        placeholderCari: "🔍 Cari kode / nama sub-kegiatan atau kode / nama rekening belanja…",
        klikBaris: (r) => bukaKontrak(r),
        judulKlik: "Klik untuk melihat kontrak sub-kegiatan ini",
        judul: "Daftar Sub-Kegiatan & Sisa Pagu",
        judulSatuan: "Sub-Kegiatan",
        keterangan: "<b>Untuk apa?</b> Melihat pagu tiap sub-kegiatan, berapa yang sudah dikontrak, dan sisanya. Bidang dan PPTK juga diatur di sini, lalu dipakai Persediaan, Kontrak, dan SPJ. " +
          "Klik sub-kegiatan untuk melihat kontraknya. Pagu terisi dari PDF DPA yang di-upload di <a href=\"#/impor\">Pusat Upload</a>. " +
          "Mau melihat barang, volume, dan harga di DPA, atau mencetaknya? Buka <a href=\"#/rincian-dpa\">Isi DPA (Barang &amp; Harga)</a>.",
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
      await kartuDpa(el);
    },
  });

  /* Kartu di atas tabel: (1) pencocokan dengan dokumen Rekap Belanja DPA / DPA Perubahan yang terakhir diunggah,
     (2) tampilan seperti dokumen DPA: Program → Kegiatan → Sub-Kegiatan (kode + nama lengkap) dengan pagu. */
  async function kartuDpa(el) {
    const T = App.K.tahun, ADMIN = App.adalahAdmin();
    const semua = (await App.db.semua("kegiatan").catch(() => [])).filter((k) => k.tahun == T);
    const peng = await App.db.semua("pengaturan").catch(() => []);
    const dok = { murni: peng.find((p) => p.id === "dpa_" + T + "_murni"), perubahan: peng.find((p) => p.id === "dpa_" + T + "_perubahan") };
    const rp = (v) => App.rp(Math.round(v || 0));
    const urutKode = (a, b) => String(a.kode || "~" + a.nama).localeCompare(String(b.kode || "~" + b.nama), "id", { numeric: true });
    // --- pencocokan ---
    const baris = [];
    let lebih = [];
    const acuan = dok.perubahan || dok.murni;
    if (!acuan) baris.push(`⚠ Belum ada <b>Rekap Belanja DPA</b> TA ${T} yang diunggah. ${ADMIN ? 'Unggah PDF "Rekap Belanja" DPA (dan DPA Perubahan) di <a href="#/impor">Pusat Upload</a> agar kode, nama, dan pagu sama persis dengan dokumen.' : ""}`);
    [["murni", "DPA Murni", "paguMurni", "totalMurni"], ["perubahan", "DPA Perubahan", "paguPerubahan", "totalPerubahan"]].forEach(([v, nm, f, ft]) => {
      const d = dok[v];
      if (!d) return;
      const kodeDok = new Set(d.kode || []);
      const ada = semua.filter((k) => kodeDok.has(k.kode));
      const kurang = (d.kode || []).filter((kd) => !semua.some((k) => k.kode === kd));
      const sApp = ada.reduce((t, k) => t + (Number(k[f]) || 0), 0);
      const ok = !kurang.length && Math.abs(sApp - (d[ft] || 0)) < 1;
      baris.push(`${ok ? "✅" : "⚠"} <b>${nm}</b> (${App.esc(d.namaFile || "")}${d.nomor ? " · " + App.esc(d.nomor) : ""}): dokumen ${d.jumlahSub} sub-kegiatan, Rp ${rp(d[ft])} — di aplikasi ${ada.length} sub-kegiatan, Rp ${rp(sApp)}` +
        (kurang.length ? ` · <b>${kurang.length} belum ada di aplikasi</b> (${kurang.slice(0, 4).map(App.esc).join(", ")}${kurang.length > 4 ? "…" : ""}) — unggah ulang dokumennya` : "") +
        (!kurang.length && !ok ? " · pagu berbeda: unggah ulang dokumennya di Pusat Upload" : ""));
    });
    if (acuan) {
      const kodeDok = new Set(acuan.kode || []);
      lebih = semua.filter((k) => !kodeDok.has(k.kode)).sort(urutKode);
      if (lebih.length) baris.push(`⚠ <b>${lebih.length} sub-kegiatan di aplikasi tidak ada di ${dok.perubahan ? "DPA Perubahan" : "DPA"}</b>: ${lebih.slice(0, 5).map((k) => App.esc(((k.kode || "") + " " + k.nama).trim())).join("; ")}${lebih.length > 5 ? "; …" : ""}` +
        (ADMIN ? ` <button class="tombol bahaya kecil-btn" type="button" data-hapus-lebih>🗑 Hapus yang tidak ada di DPA</button>` : ""));
    }
    await App.muatSkrip("inti/banding-dpa.js");
    // --- tampilan seperti dokumen DPA ---
    const lihat = semua.filter((k) => App.kegBoleh(k)).sort(urutKode);
    const segmen = (kode, n) => String(kode || "").split(".").slice(0, n).join(".");
    const namaDari = (teks) => String(teks || "").replace(/^[\d.]+\s*/, "").trim();
    const namaProg = {}, namaKeg = {};
    semua.forEach((k) => {
      const kp = String(k.program || "").match(/^([\d.]+)\s/), kk = String(k.kegiatan || "").match(/^([\d.]+)\s/);
      if (kp && !namaProg[kp[1]]) namaProg[kp[1]] = namaDari(k.program);
      if (kk && !namaKeg[kk[1]]) namaKeg[kk[1]] = namaDari(k.kegiatan);
    });
    const P = !!dok.perubahan || lihat.some(adaP);
    const tot = (rs) => ({ m: rs.reduce((t, k) => t + (Number(k.paguMurni) || 0), 0), p: rs.reduce((t, k) => t + (adaP(k) ? Number(k.paguPerubahan) || 0 : Number(k.paguMurni) || 0), 0) });
    const sel = (x) => `<td class="angka">${rp(x.m)}</td>${P ? `<td class="angka">${rp(x.p)}</td><td class="angka">${x.p - x.m ? (x.p - x.m < 0 ? "(" + rp(-(x.p - x.m)) + ")" : rp(x.p - x.m)) : "-"}</td>` : ""}`;
    let html = "", progLalu = null, kegLalu = null;
    const excel = [["Kode", "Uraian", "Pagu DPA Murni"].concat(P ? ["Pagu DPA Perubahan", "Bertambah/(Berkurang)"] : [])];
    const tambahX = (kode, ur, x) => excel.push([kode, ur, x.m].concat(P ? [x.p, x.p - x.m] : []));
    lihat.forEach((k) => {
      const kp = k.kode ? segmen(k.kode, 3) : "", kk = k.kode ? segmen(k.kode, 5) : "";
      if (kp && kp !== progLalu) { const x = tot(lihat.filter((s) => segmen(s.kode, 3) === kp)); html += `<tr class="total"><td>${App.esc(kp)}</td><td>${App.esc(namaProg[kp] || "")}</td>${sel(x)}</tr>`; tambahX(kp, namaProg[kp] || "", x); progLalu = kp; }
      if (kk && kk !== kegLalu) { const x = tot(lihat.filter((s) => segmen(s.kode, 5) === kk)); html += `<tr class="subtotal"><td>${App.esc(kk)}</td><td>${App.esc(namaKeg[kk] || "")}</td>${sel(x)}</tr>`; tambahX(kk, namaKeg[kk] || "", x); kegLalu = kk; }
      const x = tot([k]);
      html += `<tr class="baris-klik" data-sub="${App.esc(k.id)}" title="Klik untuk rincian barang & perubahannya"><td style="padding-left:18px"><b>${App.esc(k.kode || "(tanpa kode)")}</b></td><td><b>${App.esc(k.nama || "")}</b></td>${sel(x)}</tr>`;
      tambahX(k.kode || "", k.nama || "", x);
      // semua rekening DPA sub-kegiatan ini: murni → perubahan terakhir
      const V = App.versiDpa(k.rincianDpa), vm = (V.find((y) => y.id === "murni") || {}).d, vp = V.length && V[V.length - 1].id !== "murni" ? V[V.length - 1].d : null;
      if (!V.length) html += `<tr class="rek-dpa"><td></td><td colspan="${P ? 4 : 2}" class="kecil" style="color:var(--bahaya)">rincian rekening belum di-upload</td></tr>`;
      else App.bandingDpa(vm, vp || vm).forEach((r) => {
        const y = { m: r.a, p: r.b };
        html += `<tr class="rek-dpa"><td class="kecil" style="padding-left:34px">${App.esc(r.kode)}</td><td class="kecil" style="padding-left:18px">${App.esc(r.nama)}${!r.a && r.b ? " <b>(baru)</b>" : r.a && !r.b ? " <b>(dihapus)</b>" : ""}</td>${sel(y)}</tr>`;
        tambahX(r.kode, "   " + r.nama, y);
      });
    });
    const xt = tot(lihat);
    tambahX("", "JUMLAH", xt);

    // --- kelengkapan rincian DPA per sub-kegiatan: rincian (per rekening & per item) sudah diunggah dan jumlah rekening = pagu Rekap ---
    const adaVersiP = !!dok.perubahan || lihat.some(adaP);
    const VERSI = [["murni", "DPA Murni", "paguMurni"]].concat(adaVersiP ? [["perubahan", "DPA Perubahan", "paguPerubahan"]] : []);
    const cekRinci = (k, v, f) => {
      const d = dok[v];
      const acu = d && d.pagu && d.pagu[k.kode] != null ? Number(d.pagu[k.kode]) : v === "murni" ? Number(k.paguMurni) || 0 : adaP(k) ? Number(k.paguPerubahan) || 0 : null;
      const r = (k.rincianDpa || {})[v];
      const rek = (r && r.rekening) || [];
      const jml = rek.reduce((t, x) => t + (Number(x.jumlah) || 0), 0), item = rek.reduce((t, x) => t + (x.item || []).length, 0);
      let s, ket = "";
      if (acu == null) s = "na";
      else if (!r) s = acu ? "belum" : "nol";
      else if (!rek.length) { s = "beda"; ket = "rekening tidak terbaca"; }
      else if (Math.abs(jml - acu) >= 1) { s = "beda"; ket = "selisih Rp " + App.rp(Math.round(jml - acu)) + (r.jumlah != null && Math.abs(jml - r.jumlah) >= 1 ? " (sebagian rincian tidak terbaca)" : r.jumlah != null && Math.abs(r.jumlah - acu) >= 1 ? " (pagu file rincian ≠ Rekap)" : ""); }
      else if (App.cekRincianDpa && App.cekRincianDpa(r).length) { s = "beda"; ket = "barang di " + App.cekRincianDpa(r).length + " rekening belum terbaca lengkap, upload ulang"; }
      else s = "ok";
      return { s, acu, jml, nRek: rek.length, item, file: r ? r.namaFile || "" : "", ket };
    };
    const IKON = { ok: "✅", beda: "⚠", belum: "⏳", nol: "–", na: "" };
    const hasilK = lihat.map((k) => ({ k, v: Object.fromEntries(VERSI.map(([v, , f]) => [v, cekRinci(k, v, f)])) }));
    const hitungS = (v, s) => hasilK.filter((h) => h.v[v].s === s).length;
    const ringkasK = VERSI.map(([v, nm]) => `<b>${nm}</b>: ✅ ${hitungS(v, "ok")} lengkap · ⚠ ${hitungS(v, "beda")} beda · ⏳ ${hitungS(v, "belum")} belum diunggah${hitungS(v, "nol") ? " · – " + hitungS(v, "nol") + " pagu 0" : ""} (dari ${hasilK.length})`).join("<br>");
    const masalahK = hasilK.filter((h) => VERSI.some(([v]) => ["beda", "belum"].includes(h.v[v].s)));
    const selK = (c) => `<td class="angka">${c.acu == null ? "" : rp(c.acu)}</td><td class="angka">${c.nRek ? rp(c.jml) : "-"}</td><td class="kecil">${c.nRek ? c.nRek + " rek · " + c.item + " item" : ""}</td><td class="kecil" title="${App.esc(c.file)}">${IKON[c.s]} ${App.esc(c.ket || (c.s === "belum" ? "belum diunggah" : c.s === "nol" ? "pagu 0" : ""))}</td>`;
    const barisK = (hs) => hs.map((h) => `<tr><td>${App.esc(h.k.kode || "")}</td><td>${App.esc(h.k.nama || "")}</td>${VERSI.map(([v]) => selK(h.v[v])).join("")}</tr>`).join("");
    const excelK = [["Kode", "Sub-kegiatan"].concat(...VERSI.map(([, nm]) => ["Pagu " + nm + " (Rekap)", "Jumlah rincian " + nm, "Rekening", "Item", "Status " + nm, "File"]))]
      .concat(hasilK.map((h) => [h.k.kode || "", h.k.nama || ""].concat(...VERSI.map(([v]) => { const c = h.v[v]; return [c.acu == null ? "" : c.acu, c.nRek ? c.jml : "", c.nRek, c.item, { ok: "lengkap", beda: "BEDA " + c.ket, belum: "BELUM DIUNGGAH", nol: "pagu 0", na: "" }[c.s], c.file]; }))));
    const htmlKelengkapan = `<details style="margin-top:6px"${masalahK.length ? " open" : ""}><summary><b>📋 Kelengkapan rincian DPA</b> (per rekening &amp; per barang) — ${masalahK.length ? `<span style="color:var(--bahaya)">${masalahK.length} sub-kegiatan perlu dilengkapi</span>` : "✅ semua lengkap"}</summary>
        <div class="kecil" style="margin:6px 0;line-height:1.7">${ringkasK}<br>✅ = jumlah semua rekening di file DPA Rincian sama dengan pagu di Rekap Belanja, dan jumlah barangnya sama dengan pagu tiap rekening. ${ADMIN ? 'Lengkapi lewat <a href="#/impor">Pusat Upload</a> → <b>📁 Pilih folder</b> berisi file DPA Rincian Belanja per sub-kegiatan (PDF atau Excel dari SIPD; bukan PDF hasil scan).' : "Minta Admin mengunggah file DPA Rincian Belanja yang kurang."}</div>
        <div class="baris-alat"><label class="centang-ringan"><input type="checkbox" class="k-masalah" checked> hanya yang ⚠ / ⏳</label><button class="tombol" type="button" data-excel-kel>⤓ Excel</button></div>
        <div class="tabel-bungkus"><table><thead><tr><th rowspan="2">Kode</th><th rowspan="2">Sub-kegiatan</th>${VERSI.map(([, nm]) => `<th colspan="4" class="tengah">${nm}</th>`).join("")}</tr>
          <tr>${VERSI.map(() => '<th class="angka">Pagu (Rekap)</th><th class="angka">Jumlah rincian</th><th>Isi</th><th>Status</th>').join("")}</tr></thead>
          <tbody class="tb-kel">${barisK(masalahK) || `<tr><td colspan="${2 + VERSI.length * 4}" class="kosong">✅ Semua sub-kegiatan sudah lengkap.</td></tr>`}</tbody></table></div></details>`;

    const kartu = document.createElement("div");
    kartu.className = "kartu tak-cetak";
    kartu.innerHTML = `<div class="kecil" style="line-height:1.7">${baris.join("<br>")}</div>${lihat.length ? htmlKelengkapan : ""}
      <details class="dpa-lengkap" style="margin-top:6px" open><summary><b>📑 Semua DPA</b>: Program → Kegiatan → Sub-Kegiatan → Rekening${P ? ", murni dan perubahannya" : ""}</summary>
        <div class="baris-alat" style="margin-top:6px"><label class="centang-ringan"><input type="checkbox" class="k-rek" checked> tampilkan rekening belanja</label><button class="tombol" type="button" data-excel-dpa>⤓ Excel</button><span class="kecil">Klik sub-kegiatan untuk melihat barang dan perubahannya.</span></div>
        <div class="tabel-bungkus" style="max-height:60vh;overflow:auto"><table><thead><tr><th>Kode</th><th>Program / Kegiatan / Sub-Kegiatan</th><th class="angka">Pagu DPA Murni (Rp)</th>${P ? '<th class="angka">Pagu DPA Perubahan (Rp)</th><th class="angka">Bertambah / (Berkurang)</th>' : ""}</tr></thead>
        <tbody>${html || `<tr><td colspan="5" class="kosong">Belum ada sub-kegiatan.</td></tr>`}</tbody>
        <tfoot><tr class="total"><td colspan="2">JUMLAH${App.terbatas() ? " (bidang / sub-kegiatan Anda)" : ""}</td>${sel(xt)}</tr></tfoot></table></div></details>`;
    const wadah = el.querySelector(".kartu");
    wadah.parentNode.insertBefore(kartu, wadah);
    const kM = kartu.querySelector(".k-masalah");
    if (kM) kM.onchange = () => { kartu.querySelector(".tb-kel").innerHTML = barisK(kM.checked ? masalahK : hasilK) || `<tr><td colspan="${2 + VERSI.length * 4}" class="kosong">✅ Semua sub-kegiatan sudah lengkap.</td></tr>`; };
    const kR = kartu.querySelector(".k-rek"), tbD = kartu.querySelector(".dpa-lengkap tbody");
    kR.onchange = () => tbD.querySelectorAll(".rek-dpa").forEach((tr) => (tr.hidden = !kR.checked));
    tbD.onclick = (ev) => { const tr = ev.target.closest("[data-sub]"), k = tr && lihat.find((y) => y.id === tr.dataset.sub); if (k) bukaKontrak(k); };
    const kX = kartu.querySelector("[data-excel-kel]");
    if (kX) kX.onclick = () => App.keExcel("Kelengkapan Rincian DPA TA " + T + ".xlsx", [{ nama: "Kelengkapan", baris: excelK, lebar: [22, 60].concat(...VERSI.map(() => [16, 16, 9, 9, 30, 40])) }]).catch((e) => App.toast("Gagal: " + e.message, 5000));
    kartu.querySelector("[data-excel-dpa]").onclick =() => App.keExcel("Sub-Kegiatan DPA TA " + T + ".xlsx", [{ nama: "DPA " + T, baris: excel, lebar: [22, 70, 18, 18, 18] }]).catch((e) => App.toast("Gagal: " + e.message, 5000));
    const th = kartu.querySelector("[data-hapus-lebih]");
    if (th) th.onclick = async () => {
      const pakai = new Set([].concat(await App.db.semua("masuk").catch(() => []), await App.db.semua("keluar").catch(() => []), await App.db.semua("kontrak").catch(() => [])).map((r) => r.kegiatan).filter(Boolean));
      const bisa = lebih.filter((k) => !pakai.has(k.id)), tahan = lebih.filter((k) => pakai.has(k.id));
      if (!bisa.length) return App.toast("Semua sub-kegiatan itu sudah dipakai di Barang Masuk/Keluar/Kontrak — pindahkan dulu datanya ke sub-kegiatan yang benar.", 7000);
      if (!confirm(`Hapus ${bisa.length} sub-kegiatan yang tidak ada di DPA?\n\n${bisa.slice(0, 12).map((k) => "• " + ((k.kode || "") + " " + k.nama).trim()).join("\n")}${bisa.length > 12 ? "\n…" : ""}${tahan.length ? `\n\n${tahan.length} lainnya tetap disimpan karena sudah dipakai.` : ""}`)) return;
      try { await App.db.hapusBanyak("kegiatan", bisa.map((k) => k.id)); App.db.lupakan("kegiatan"); App.toast(`✅ ${bisa.length} sub-kegiatan dihapus.`, 5000); App.segarkan(); }
      catch (e) { App.toast("Gagal: " + e.message, 6000); }
    };
  }
})();
