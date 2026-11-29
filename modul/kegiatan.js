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
    const dlg = document.createElement("dialog");
    dlg.style.width = "min(1000px, calc(100vw - 24px))";
    dlg.innerHTML = `<div class="dialog-kepala">📑 Kontrak — ${App.esc((k.kode ? k.kode + " " : "") + k.nama)}</div>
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
      </div>
      <div class="dialog-kaki"><a class="tombol" href="#/spj-kontrak" style="text-decoration:none">Buka menu Kontrak &amp; Pencairan</a><button class="tombol utama" type="button" data-tutup>Tutup</button></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("close", () => dlg.remove());
    dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
    dlg.querySelector("a").onclick = () => dlg.close();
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
          if (ctx.bisaTulis && App.imporBMD) html += '<button class="tombol utama" type="button" data-pagu-pdf title="PDF Rekap Belanja DPA / DPA Perubahan, atau PDF / Excel Rincian Belanja per sub-kegiatan — boleh banyak file; unggah ulang = memperbarui">⤒ Ambil pagu dari DPA (PDF / Excel)</button><input type="file" accept=".pdf,.xlsx,.xls" multiple data-pagu-file hidden> ';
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

          // Ambil pagu dari DPA / DPA Perubahan (SIPD): PDF Rekap Belanja, atau PDF / Excel Rincian Belanja per sub-kegiatan — boleh banyak file
          const tPdf = bilah.querySelector("[data-pagu-pdf]"), fPdf = bilah.querySelector("[data-pagu-file]");
          if (tPdf) {
            tPdf.onclick = () => fPdf.click();
            const prosesRekap = async (f, buf) => {
              const I = App.imporBMD;
              const H = await I.bacaDpa(buf, f.name);
              const R = await I.rencanakanDpa(H);
              const P = H.jenis === "DPA Perubahan";
              const sM = H.sub.reduce((t, s) => t + (s.paguMurni || 0), 0), sP = H.sub.reduce((t, s) => t + (s.paguPerubahan || 0), 0);
              const tp = H.totalProgram || [];
              const cek = (a, b) => (b == null ? "" : Math.abs(a - b) < 1 ? " ✓ cocok dengan total program" : " ⚠ BEDA dengan total program (" + App.rp(b) + ")");
              const baru = R.baris.filter((b) => b._status === "Baru").length;
              const pesan = f.name + "\n" + H.jenis + (H.nomor ? " (" + H.nomor + ")" : "") + " — Tahun " + R.tahun +
                (R.tahun != T ? "\n⚠ Tahun dokumen berbeda dengan tahun yang sedang dibuka (" + T + "); data masuk ke TA " + R.tahun + "." : "") +
                "\n\n" + H.sub.length + " sub-kegiatan (" + (R.baris.length - baru) + " diperbarui, " + baru + " baru)" +
                "\n" + (P ? "Pagu sebelum perubahan: Rp " : "Pagu DPA: Rp ") + App.rp(sM) + cek(sM, tp[0]) +
                (P ? "\nPagu setelah perubahan: Rp " + App.rp(sP) + cek(sP, tp[1]) : "") +
                (H.peringatan.length ? "\n\nPerlu dicek: " + H.peringatan.join("; ") : "") +
                (R.hapus.length ? "\n\n🗑 " + R.hapus.length + " sub-kegiatan impor lama yang tidak ada di dokumen ini akan dihapus." : "") +
                (R.tertahan.length ? "\n⚠ " + R.tertahan.length + " sub-kegiatan lama tidak ada di dokumen ini tetapi tetap disimpan (sudah dipakai di Barang Masuk/Kontrak)." : "") +
                "\n\nTerapkan pagu ini ke Sub-Kegiatan?";
              if (!confirm(pesan)) return "Dibatalkan: " + f.name;
              const data = await I.terapkanDpa(H, R);
              return "✅ Pagu " + H.jenis + " diterapkan ke " + data.length + " sub-kegiatan.";
            };
            fPdf.onchange = async () => {
              const files = [...fPdf.files].filter((f) => /\.(pdf|xlsx?)$/i.test(f.name) && !/^~\$/.test(f.name));
              fPdf.value = "";
              if (!files.length) return;
              tPdf.disabled = true;
              const hasil = [], rinci = [], gagal = [];
              try {
                let ke = 0;
                for (const f of files) {
                  App.toast(`Membaca ${++ke}/${files.length}: ${f.name}…`, 60000);
                  try {
                    if (/\.pdf$/i.test(f.name)) {
                      const buf = await f.arrayBuffer();
                      if ((await App.imporBMD.jenisPdf(buf)) === "dpa") { hasil.push(await prosesRekap(f, buf)); continue; }
                    }
                    if (App.bacaDpaRincian) {
                      const H = await App.bacaDpaRincian(f);
                      if (H.subKode && H.alokasi != null) { rinci.push(H); continue; }
                    }
                    gagal.push(f.name);
                  } catch (x) { gagal.push(f.name + (/^Bukan/.test(x.message) ? "" : " (" + x.message + ")")); }
                }
                // DPA Rincian per sub-kegiatan: pagu dari "Alokasi Tahun" (murni → Pagu DPA, Perubahan → Pagu Perubahan)
                if (rinci.length) {
                  const per = {};
                  rinci.forEach((H) => { const x = (per[H.subKode] = per[H.subKode] || { kode: H.subKode, nama: H.subNama }); if (H.perubahan) x.paguPerubahan = H.alokasi; else x.paguMurni = H.alokasi; });
                  const daftar = Object.values(per).sort((a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true }));
                  const ada = await App.db.semua("kegiatan");
                  const baris = daftar.map((s) => Object.assign(s, { lama: ada.find((k) => k.kode === s.kode) || null }));
                  const teks = baris.slice(0, 15).map((s) => `${s.lama ? "↻" : "＋"} ${s.kode} ${s.nama}: ${s.paguMurni != null ? "DPA Rp " + App.rp(s.paguMurni) : ""}${s.paguPerubahan != null ? " Perubahan Rp " + App.rp(s.paguPerubahan) : ""}`).join("\n");
                  if (confirm(`Pagu dari ${rinci.length} file DPA Rincian Belanja — ${baris.length} sub-kegiatan (${baris.filter((s) => s.lama).length} diperbarui, ${baris.filter((s) => !s.lama).length} baru):\n\n${teks}${baris.length > 15 ? "\n…" : ""}\n\nTerapkan ke Sub-Kegiatan?`)) {
                    const p = App.pengguna || {}, o = (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""), kini = new Date().toISOString();
                    const data = baris.map((s) => {
                      const d = Object.assign({}, s.lama || { id: "dpa_" + s.kode.replace(/\D/g, "") + "_" + T, tahun: T, kode: s.kode, nama: s.nama, _dibuatOleh: o, _dibuatWaktu: kini, _sumber: "DPA Rincian Belanja" });
                      if (s.paguMurni != null) d.paguMurni = s.paguMurni;
                      if (s.paguPerubahan != null) d.paguPerubahan = s.paguPerubahan;
                      return Object.assign(d, { _oleh: o, _waktu: kini });
                    });
                    await App.db.simpanBanyak("kegiatan", data);
                    hasil.push("✅ Pagu " + data.length + " sub-kegiatan diperbarui dari DPA Rincian.");
                  } else hasil.push("Dibatalkan: pagu dari DPA Rincian.");
                }
                if (gagal.length) hasil.push("⏭ Bukan DPA (dilewati): " + gagal.slice(0, 6).join(", ") + (gagal.length > 6 ? " …" : ""));
                await selesai(hasil.join("  ") || "Tidak ada file DPA yang terbaca.");
              } catch (e) {
                console.error(e);
                App.toast("Gagal membaca/menyimpan: " + (/permission|insufficient/i.test(e.message || "") ? "akun Anda tidak punya izin." : e.message), 8000);
              } finally { tPdf.disabled = false; }
            };
          }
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
