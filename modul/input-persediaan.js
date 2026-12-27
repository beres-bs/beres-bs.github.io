/* Modul: Input per Sub-Kegiatan
   Satu layar untuk satu sub-kegiatan (Admin: semua sub-kegiatan; operator: sub-kegiatan bidangnya):
     - Volume & harga DPA dan Kontrak per barang (dari unggahan; Admin boleh mengisi / mengubah manual)
     - Saldo awal (1 Januari, hasil stock opname tahun lalu)
     - Barang masuk & keluar pada bulan yang dipilih
     - "Barang kontrak → Barang Masuk": rincian kontrak sub-kegiatan ini langsung jadi pembelian (harga + PPN)
   Isian di sini disimpan sebagai data Barang Masuk / Barang Keluar biasa (id khusus agar bisa diubah lagi
   dari layar ini); data yang diinput dari menu lain tetap dihitung dan tidak ditimpa. */
App.daftarModul({
  id: "input-persediaan",
  judul: "Input per Sub-Kegiatan",
  ikon: "✍️",
  koleksi: ["nihil"],   // pernyataan "bulan ini tidak ada barang masuk & keluar" per sub-kegiatan
  perTahun: true,
  async tampil(el) {
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, K = App.K, T = K.tahun, BLN = App.BULAN;
    const bisaMasuk = App.bolehTulis("masuk"), bisaKeluar = App.bolehTulis("keluar"), bisaTarget = App.bolehTulis("barang");
    let D = await P.muat();
    let NIHIL = await App.db.semua("nihil").catch(() => []);
    const pilihSub = await App.pilihSubKegiatan();
    const st = { sub: "", bulan: App.bulanIni() };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("input_persediaan") || "{}")); } catch (e) {}
    if (!pilihSub.some((x) => x.nilai === st.sub)) st.sub = (pilihSub[0] || {}).nilai || "";
    const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const r2 = (h) => Math.round((Number(h) || 0) * 100) / 100;
    const hk = (h) => String(r2(h)).replace(".", "_");
    const urutKel = K.kelompok || [];
    const tambahan = new Set();   // barang yang ditambahkan ke daftar sub-kegiatan ini (belum punya data)
    const nTampil = (v) => (Number(v) ? App.rp(v) : "-");
    const angkaInput = (v) => (v === "" || v == null ? "" : App.rp(v));
    const oleh = () => { const p = App.pengguna || {}; return (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""); };

    /* ---------- susun baris: barang × harga untuk sub-kegiatan & bulan terpilih ---------- */
    function susun() {
      const s = st.sub, m = Number(st.bulan), k = D.petaKeg[s] || {};
      const petaK = Object.fromEntries(D.kontrak.map((c) => [c.id, c]));
      const rows = {};
      const ambil = (bid, h) => {
        const key = bid + "|" + r2(h);
        return rows[key] || (rows[key] = { key, bid, b: P.barangDari(D, bid), h: r2(h), awalBulan: 0, beli: 0, pakai: 0, beliKum: 0, sa: 0, saOwn: null, mOwn: null, kOwn: null });
      };
      // target DPA / kontrak per barang
      const target = {};
      D.barang.forEach((b) => {
        const dp = App.dpaBerlaku(b.dpa, T, null).filter((e) => e.sub === k.kode && Number(e.v));   // v 0 = dihapus di DPA Perubahan
        const kt = App.kontrakBerlaku(b.kontrak, T, petaK, null).filter((e) => e.kegiatan === s);
        if (!dp.length && !kt.length && !tambahan.has(b.id)) return;
        // DPA Perubahan TERAKHIR (bisa beberapa versi per tanggal pengesahan: "TA|sub|P|tgl")
        const tglP = (x) => String((b.dpa[x] || {}).d || x.split("|")[3] || "");
        const kunciP = Object.keys(b.dpa || {}).filter((x) => x === `${T}|${k.kode}|P` || x.startsWith(`${T}|${k.kode}|P|`)).sort((p, q) => tglP(p).localeCompare(tglP(q))).pop() || `${T}|${k.kode}|P`;
        const kunciM = `${T}|${k.kode}`;
        const vK = kt.reduce((t, e) => t + (Number(e.v) || 0), 0);
        target[b.id] = {
          dpa: dp[0] || null, dpaKunci: (b.dpa || {})[kunciP] ? kunciP : kunciM,
          vK, hK: vK ? kt.reduce((t, e) => t + (Number(e.h) || 0) * (Number(e.v) || 0), 0) / vK : (kt[0] || {}).h || 0,
          asli: kt.some((e) => !/^man:/.test(e.id)), man: (b.kontrak || {})[`${T}|man:${s}`] || null,
        };
      });
      P.hitungPeriode(D, m, m, { habisPakai: false }).filter((l) => l.sub === s).forEach((l) => {
        const r = ambil(l.barangId, l.harga);
        r.awalBulan += l.awal; r.beli += l.beli; r.pakai += l.pakai; r.beliKum += l.beliKum;
      });
      D.masuk.filter((x) => x.kegiatan === s).forEach((x) => {
        if (x.jenis === "Saldo awal") { const r = ambil(x.barang, x.harga); r.sa += Number(x.jumlah) || 0; if (x.id === `sa_${s}_${x.barang}_${hk(x.harga)}`) r.saOwn = x; }
        else if (Number(x.bulan) === m && x.id === `mi_${s}_${x.barang}_${hk(x.harga)}_${m}`) ambil(x.barang, x.harga).mOwn = x;
      });
      D.keluar.filter((x) => x.kegiatan === s && Number(x.bulan) === m).forEach((x) => {
        if (x.id === `ki_${s}_${x.barang}_${hk(x.harga)}_${m}`) ambil(x.barang, x.harga).kOwn = x;
      });
      // barang ber-target tanpa data: satu baris pada harga kontrak / DPA
      Object.entries(target).forEach(([bid, t]) => {
        if (!Object.values(rows).some((r) => r.bid === bid)) ambil(bid, t.hK || (t.dpa ? t.dpa.h : 0) || 0).baru = true;
      });
      const daftar = Object.values(rows).sort((a, b) => (urutKel.indexOf(a.b.kelompok) + 1 || 99) - (urutKel.indexOf(b.b.kelompok) + 1 || 99) ||
        String(a.b.nama).localeCompare(b.b.nama, "id") || a.h - b.h);
      const sudah = new Set();
      daftar.forEach((r) => { if (!sudah.has(r.bid)) { sudah.add(r.bid); r.pertama = true; r.t = target[r.bid] || null; } });
      return daftar;
    }

    let ROWS = [];
    function gambar() {
      try { sessionStorage.setItem("input_persediaan", JSON.stringify(st)); } catch (e) {}
      const wadah = el.querySelector(".wadah-input");
      if (!st.sub) { wadah.innerHTML = '<div class="pita">Belum ada sub-kegiatan. Isi dulu di menu Anggaran → Daftar Sub-Kegiatan &amp; Sisa Pagu.</div>'; return; }
      const m = Number(st.bulan), k = D.petaKeg[st.sub] || {};
      ROWS = susun();
      const nih = NIHIL.find((x) => x.kegiatan === st.sub && Number(x.bulan) === m && (x.tahun == null || x.tahun == T));
      const kontrakSub = D.kontrak.filter((c) => c.kegiatan === st.sub);
      const dis = (boleh) => (boleh ? "" : " disabled");
      let kel = "", tb = "";
      ROWS.forEach((r, i) => {
        if (r.b.kelompok !== kel) { kel = r.b.kelompok; tb += `<tr class="ctk-tebal"><td colspan="13">${App.esc((K.rekeningKelompok || {})[kel] || "")} ${App.esc(kel || "-")}</td></tr>`; }
        const t = r.t;
        const dpaV = t && t.dpa ? t.dpa.v : "", dpaH = t && t.dpa ? t.dpa.h : "";
        const kV = t ? (t.asli ? t.vK : t.man ? t.man.v : "") : "", kH = t ? (t.asli ? t.hK : t.man ? t.man.h : "") : "";
        const bolehT = r.pertama && bisaTarget, bolehK = bolehT && !(t && t.asli);
        const kosongData = !r.awalBulan && !r.beli && !r.pakai && !r.sa;
        tb += `<tr data-i="${i}">
          <td>${App.esc(r.b.nama)}<div class="kecil">${App.esc(r.b.satuan || "")}${r.pertama ? "" : " · harga lain"}</div></td>
          <td>${r.pertama ? `<input data-f="dpaV" inputmode="decimal" value="${angkaInput(dpaV)}"${dis(bolehT)}>` : ""}</td>
          <td>${r.pertama ? `<input data-f="dpaH" inputmode="decimal" value="${angkaInput(dpaH)}"${dis(bolehT)}>` : ""}</td>
          <td>${r.pertama ? `<input data-f="kV" inputmode="decimal" value="${angkaInput(kV)}"${dis(bolehK)} title="${t && t.asli ? "Dari data Kontrak (ubah lewat rincian kontrak)" : "Isian manual"}">` : ""}</td>
          <td>${r.pertama ? `<input data-f="kH" inputmode="decimal" value="${angkaInput(kH ? r2(kH) : "")}"${dis(bolehK)}>` : ""}</td>
          <td><input data-f="h" inputmode="decimal" value="${angkaInput(r.h)}"${dis(kosongData && (bisaMasuk || bisaKeluar))} title="Harga satuan lot (termasuk PPN)"></td>
          <td><input data-f="sa" inputmode="decimal" value="${angkaInput(r.sa || "")}"${dis(bisaMasuk)}></td>
          <td class="angka awal">${nTampil(r.awalBulan)}</td>
          <td><input data-f="masuk" inputmode="decimal" value="${angkaInput(r.beli || "")}"${dis(bisaMasuk)}></td>
          <td><input data-f="keluar" inputmode="decimal" value="${angkaInput(r.pakai || "")}"${dis(bisaKeluar)}></td>
          <td class="angka akhir">-</td>
          <td class="angka sisa">-</td>
          <td class="angka nilai">-</td></tr>`;
      });
      wadah.innerHTML = `
        <div class="kartu">
          <div class="kecil"><b>${App.esc(k.kode || "")} ${App.esc(k.nama || "")}</b> · ${App.esc(App.bidangSubKeg(k))} · ${kontrakSub.length} kontrak · bulan <b>${BLN[m - 1]} ${T}</b></div>
          ${nih ? `<div class="pita">∅ <b>${BLN[m - 1]} ${T} dinyatakan NIHIL</b> — tidak ada barang masuk dan keluar untuk sub-kegiatan ini (oleh ${App.esc(nih._oleh || "-")}, ${App.esc(App.waktu(nih._waktu))}). Laporan tetap dapat dicetak dengan keterangan nihil.
            ${bisaMasuk || bisaKeluar ? '<button class="tombol kecil-btn" type="button" data-batal-nihil>Batalkan nihil</button>' : ""}</div>` : ""}
          <div class="baris-alat" style="margin-top:8px">
            ${bisaMasuk ? '<button class="tombol" type="button" data-dari-kontrak>⤓ Barang kontrak → Barang Masuk</button>' : ""}
            ${(bisaMasuk || bisaKeluar) && !nih ? `<button class="tombol" type="button" data-nihil title="Tidak ada barang masuk dan keluar pada bulan ini">∅ Nihil bulan ${App.esc(BLN[m - 1])}</button>` : ""}
            ${bisaKeluar ? '<button class="tombol" type="button" data-keluar-masuk title="Isi kolom Keluar sama dengan kolom Masuk">⇄ Keluar = Masuk</button><button class="tombol" type="button" data-keluar-habis title="Isi kolom Keluar = saldo awal bulan + masuk (semua stok terpakai)">⇄ Keluar = Saldo + Masuk</button>' : ""}
            <span class="pilih-cari" style="min-width:320px"><input class="cari-barang" placeholder="＋ Tambah barang ke daftar ini (ketik nama)…" autocomplete="off"><div class="pilih-cari-daftar" hidden></div></span>
          </div>
          <div class="tabel-bungkus"><table class="edit-item tabel-input"><thead>
            <tr><th rowspan="2">Barang</th><th colspan="2">DPA</th><th colspan="2">Kontrak</th><th rowspan="2">Harga lot (Rp)<div class="kecil">+PPN</div></th><th rowspan="2">Saldo awal<div class="kecil">1 Jan</div></th>
              <th rowspan="2">Saldo awal ${App.esc(BLN[m - 1].slice(0, 3))}</th><th rowspan="2">Masuk ${App.esc(BLN[m - 1].slice(0, 3))}</th><th rowspan="2">Keluar ${App.esc(BLN[m - 1].slice(0, 3))}</th>
              <th rowspan="2">Saldo akhir ${App.esc(BLN[m - 1].slice(0, 3))}</th><th rowspan="2">Sisa kontrak/DPA<div class="kecil">belum dibeli</div></th><th rowspan="2">Nilai saldo (Rp)</th></tr>
            <tr><th>Vol</th><th>Harga</th><th>Vol</th><th>Harga +PPN</th></tr>
          </thead><tbody>${tb || '<tr><td colspan="13" class="kosong">Belum ada barang untuk sub-kegiatan ini. Isi Master Barang dari DPA / Kontrak, atau tambahkan barang lewat kotak “＋ Tambah barang”.</td></tr>'}</tbody>
          <tfoot><tr class="total"><td colspan="12">Jumlah nilai saldo akhir ${App.esc(BLN[m - 1])}</td><td class="angka tot">-</td></tr></tfoot></table></div>
          <div class="baris-alat" style="margin-top:8px">
            ${bisaMasuk || bisaKeluar || bisaTarget ? '<button class="tombol utama" type="button" data-simpan>💾 Simpan</button>' : ""}
            <span class="kecil">Saldo awal = sisa barang 31 Desember tahun lalu (hasil opname). Masuk dicatat pada bulan barang diterima. Isian di sini menambah / mengubah data Barang Masuk &amp; Keluar; data dari menu lain tetap dihitung.${bisaTarget ? " Volume & harga DPA/Kontrak (Admin) mengubah Master Barang; volume kontrak dari data Kontrak hanya bisa diubah lewat rincian kontraknya." : ""}</span>
          </div>
        </div>`;
      // tambah barang ke daftar
      const opsiB = D.barang.slice().sort((a, b) => String(a.nama).localeCompare(b.nama, "id")).map((b) => ({ nilai: b.id, label: b.nama + " — " + (b.kelompok || "") }));
      const kotak = wadah.querySelector(".pilih-cari");
      App.pasangCari(kotak, opsiB);
      kotak.querySelector("input").addEventListener("change", (e) => {
        const x = opsiB.find((o) => o.label === e.target.value);
        if (x) { tambahan.add(x.nilai); gambar(); }
      });
      const isiKeluar = (habis) => {
        el.querySelectorAll(".tabel-input tbody tr[data-i]").forEach((tr) => {
          const r = ROWS[Number(tr.dataset.i)], kel = tr.querySelector('[data-f="keluar"]');
          if (!kel || kel.disabled) return;
          const v = nilaiInput(tr, "masuk") + (habis ? r.awalBulan + (nilaiInput(tr, "sa") - r.sa) : 0);
          kel.value = v ? App.rp(v) : "";
        });
        hitungUlang();
        App.toast("Kolom Keluar sudah diisi — periksa lalu klik 💾 Simpan.", 5000);
      };
      const tKM = wadah.querySelector("[data-keluar-masuk]"); if (tKM) tKM.onclick = () => isiKeluar(false);
      const tKH = wadah.querySelector("[data-keluar-habis]"); if (tKH) tKH.onclick = () => isiKeluar(true);
      const tN = wadah.querySelector("[data-nihil]"); if (tN) tN.onclick = () => nyatakanNihil();
      const tBN = wadah.querySelector("[data-batal-nihil]"); if (tBN) tBN.onclick = async () => {
        try { await App.db.hapus("nihil", nih.id); NIHIL = NIHIL.filter((x) => x.id !== nih.id); App.toast("Pernyataan nihil dibatalkan."); gambar(); }
        catch (x) { App.toast("Gagal: " + x.message, 6000); }
      };
      const tDK = wadah.querySelector("[data-dari-kontrak]");
      if (tDK) tDK.onclick = () => dariKontrak();
      const tS = wadah.querySelector("[data-simpan]");
      if (tS) tS.onclick = () => simpan(tS);
      wadah.querySelector("tbody").oninput = hitungUlang;
      hitungUlang();
    }

    // saldo akhir, sisa kontrak/DPA & nilai dihitung langsung dari isian
    function nilaiInput(tr, f) { const x = tr.querySelector(`[data-f="${f}"]`); return x ? App.angka(x.value) || 0 : 0; }
    function hitungUlang() {
      const trs = [...el.querySelectorAll(".tabel-input tbody tr[data-i]")];
      const dibeli = {};
      trs.forEach((tr) => { const r = ROWS[Number(tr.dataset.i)]; dibeli[r.bid] = (dibeli[r.bid] || 0) + (r.beliKum - r.beli + nilaiInput(tr, "masuk")); });
      let tot = 0;
      trs.forEach((tr) => {
        const r = ROWS[Number(tr.dataset.i)];
        const akhir = r.awalBulan + (nilaiInput(tr, "sa") - r.sa) + nilaiInput(tr, "masuk") - nilaiInput(tr, "keluar");
        const h = nilaiInput(tr, "h") || r.h;
        tr.querySelector(".akhir").textContent = App.rp(akhir);
        tr.querySelector(".akhir").style.color = akhir < 0 ? "var(--bahaya)" : "";
        tr.querySelector(".nilai").textContent = nTampil(akhir * h);
        tot += akhir * h;
        if (r.pertama) {
          const tgt = nilaiInput(tr, "kV") || nilaiInput(tr, "dpaV");
          const sisa = tgt ? tgt - dibeli[r.bid] : null;
          tr.querySelector(".sisa").textContent = sisa == null ? "-" : App.rp(sisa);
          tr.querySelector(".sisa").style.color = sisa != null && sisa < 0 ? "var(--bahaya)" : "";
        } else tr.querySelector(".sisa").textContent = "";
      });
      el.querySelector(".tabel-input .tot").textContent = App.rp(tot);
    }

    /* ---------- simpan ---------- */
    async function simpan(tombol) {
      const s = st.sub, m = Number(st.bulan), k = D.petaKeg[s] || {}, kini = new Date().toISOString(), o = oleh();
      const simpanM = [], hapusM = [], simpanK = [], hapusK = [], ubahB = {};
      const audit = (lama) => ({ _oleh: o, _waktu: kini, _dibuatOleh: (lama && lama._dibuatOleh) || o, _dibuatWaktu: (lama && lama._dibuatWaktu) || kini });
      for (const tr of el.querySelectorAll(".tabel-input tbody tr[data-i]")) {
        const r = ROWS[Number(tr.dataset.i)];
        const h = r2(nilaiInput(tr, "h") || r.h);
        if (!h && (nilaiInput(tr, "sa") || nilaiInput(tr, "masuk") || nilaiInput(tr, "keluar"))) return App.toast("“" + r.b.nama + "”: isi harga lot dulu.", 6000);
        // isian = total; bagian milik layar ini = total − yang tercatat dari menu lain
        const atur = (f, lain, own, idBaru, buat, kumpulS, kumpulH, label) => {
          const total = nilaiInput(tr, f);
          const bagian = total - lain;
          if (bagian < -1e-9) throw new Error(`“${r.b.nama}”: ${label} tidak boleh kurang dari ${App.rp(lain)} yang sudah tercatat dari menu lain.`);
          if (bagian > 0) kumpulS.push(Object.assign(own ? Object.assign({}, own) : {}, buat(bagian), { id: own ? own.id : idBaru }, audit(own)));
          else if (own) kumpulH.push(own.id);
        };
        try {
          if (bisaMasuk) {
            atur("sa", r.sa - (r.saOwn ? Number(r.saOwn.jumlah) || 0 : 0), r.saOwn, `sa_${s}_${r.bid}_${hk(h)}`,
              (j) => ({ tahun: T, bulan: 1, jenis: "Saldo awal", kegiatan: s, barang: r.bid, jumlah: j, harga: h, sumber: "Input per sub-kegiatan (saldo awal)" }), simpanM, hapusM, "Saldo awal");
            atur("masuk", r.beli - (r.mOwn ? Number(r.mOwn.jumlah) || 0 : 0), r.mOwn, `mi_${s}_${r.bid}_${hk(h)}_${m}`,
              (j) => ({ tahun: T, bulan: m, jenis: "Pembelian", kegiatan: s, barang: r.bid, jumlah: j, harga: h, sumber: (r.mOwn && r.mOwn.sumber) || "Input per sub-kegiatan" }), simpanM, hapusM, "Barang masuk");
          }
          if (bisaKeluar) {
            atur("keluar", r.pakai - (r.kOwn ? Number(r.kOwn.jumlah) || 0 : 0), r.kOwn, `ki_${s}_${r.bid}_${hk(h)}_${m}`,
              (j) => ({ tahun: T, bulan: m, kegiatan: s, barang: r.bid, jumlah: j, harga: h, keterangan: (r.kOwn && r.kOwn.keterangan) || "Input per sub-kegiatan" }), simpanK, hapusK, "Barang keluar");
          }
        } catch (x) { return App.toast(x.message, 8000); }
        // target DPA & kontrak (Admin)
        if (r.pertama && bisaTarget) {
          const b = ubahB[r.bid] || JSON.parse(JSON.stringify(D.petaBarang[r.bid] || {}));
          if (!b.id) continue;
          const t = r.t || {};
          const dV = nilaiInput(tr, "dpaV"), dH = nilaiInput(tr, "dpaH");
          const dLama = t.dpa ? { v: t.dpa.v, h: t.dpa.h } : null;
          if ((dLama ? dLama.v : 0) !== dV || (dLama ? dLama.h : 0) !== dH) {
            b.dpa = b.dpa || {};
            const kunci = t.dpaKunci || `${T}|${k.kode}`;
            if (dV) b.dpa[kunci] = Object.assign({}, b.dpa[kunci] || { j: /\|P(\|[^|]*)?$/.test(kunci) ? "DPPA" : "DPA" }, { v: dV, h: dH, s: b.satuan || "", manual: true });
            else delete b.dpa[kunci];
            ubahB[r.bid] = b;
          }
          if (!t.asli) {
            const kV = nilaiInput(tr, "kV"), kH = nilaiInput(tr, "kH");
            const kLama = t.man || null;
            if ((kLama ? kLama.v : 0) !== kV || (kLama ? r2(kLama.h) : 0) !== r2(kH)) {
              b.kontrak = b.kontrak || {};
              const kunci = `${T}|man:${s}`;
              if (kV) b.kontrak[kunci] = { v: kV, h: kH, manual: true }; else delete b.kontrak[kunci];
              ubahB[r.bid] = b;
            }
          }
        }
      }
      const listB = Object.values(ubahB).map((b) => Object.assign(b, { _oleh: o, _waktu: kini }));
      if (!simpanM.length && !hapusM.length && !simpanK.length && !hapusK.length && !listB.length) return App.toast("Tidak ada perubahan.");
      tombol.disabled = true;
      try {
        if (simpanM.length) await App.db.simpanBanyak("masuk", simpanM);
        if (hapusM.length) await App.db.hapusBanyak("masuk", hapusM);
        if (simpanK.length) await App.db.simpanBanyak("keluar", simpanK);
        if (hapusK.length) await App.db.hapusBanyak("keluar", hapusK);
        if (listB.length) await App.db.simpanBanyak("barang", listB);
        const nihBulan = NIHIL.find((x) => x.kegiatan === s && Number(x.bulan) === m);
        if (nihBulan && (simpanM.some((x) => x.jenis !== "Saldo awal" && Number(x.bulan) === m) || simpanK.length)) {
          await App.db.hapus("nihil", nihBulan.id).catch(() => {});
          NIHIL = NIHIL.filter((x) => x.id !== nihBulan.id);
        }
        ["masuk", "keluar", "barang"].forEach((x) => App.db.lupakan(x));
        D = await P.muat();
        App.toast("✅ Tersimpan: " + [simpanM.length + hapusM.length ? simpanM.length + hapusM.length + " data Barang Masuk" : "", simpanK.length + hapusK.length ? simpanK.length + hapusK.length + " data Barang Keluar" : "", listB.length ? listB.length + " target DPA/Kontrak" : ""].filter(Boolean).join(", ") + ".", 6000);
        gambar();
      } catch (x) {
        tombol.disabled = false;
        App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin menyimpan data ini." : "Gagal menyimpan: " + x.message, 7000);
      }
    }

    /* ---------- pernyataan NIHIL: bulan ini tidak ada barang masuk & keluar ---------- */
    async function nyatakanNihil() {
      const s = st.sub, m = Number(st.bulan);
      const adaM = D.masuk.filter((r) => r.kegiatan === s && r.jenis !== "Saldo awal" && Number(r.bulan) === m).length;
      const adaK = D.keluar.filter((r) => r.kegiatan === s && Number(r.bulan) === m).length;
      if (adaM || adaK) return App.toast(`Bulan ${BLN[m - 1]} masih ada ${adaM ? adaM + " barang masuk" : ""}${adaM && adaK ? " dan " : ""}${adaK ? adaK + " barang keluar" : ""} untuk sub-kegiatan ini — kosongkan dulu bila memang nihil.`, 8000);
      if (!confirm(`Nyatakan ${BLN[m - 1]} ${T} NIHIL untuk sub-kegiatan ini?\n(tidak ada barang masuk dan tidak ada barang keluar)`)) return;
      const kini = new Date().toISOString(), o = oleh();
      const d = { id: `nihil_${s}_${T}_${m}`, tahun: T, bulan: m, kegiatan: s, _oleh: o, _waktu: kini, _dibuatOleh: o, _dibuatWaktu: kini };
      try { await App.db.simpan("nihil", d); NIHIL = NIHIL.filter((x) => x.id !== d.id).concat([d]); App.toast("✅ " + BLN[m - 1] + " dinyatakan nihil.", 5000); gambar(); }
      catch (x) { App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin." : "Gagal menyimpan: " + x.message, 7000); }
    }

    /* ---------- rincian kontrak sub-kegiatan → Barang Masuk ---------- */
    async function dariKontrak() {
      const s = st.sub;
      const ks = D.kontrak.filter((c) => c.kegiatan === s && (c.rincian || []).length);
      if (!ks.length) return App.toast("Belum ada kontrak dengan rincian barang untuk sub-kegiatan ini.", 6000);
      // nama barang + nama lain (alias) → daftar barang; bila nama sama ada di beberapa kelompok, pilih yang ada di DPA sub-kegiatan ini
      const varian = new Map();
      const tambahVar = (k, b) => { const a = varian.get(k) || []; if (!a.includes(b)) a.push(b); varian.set(k, a); };
      D.barang.forEach((b) => { tambahVar(norm(b.nama), b); (b.alias || []).forEach((a) => tambahVar(norm(a), b)); });
      const kodeSub = (D.petaKeg[s] || {}).kode || "";
      const petaNama = { get: (k) => { const vs = varian.get(k) || []; return vs.find((b) => Object.keys(b.dpa || {}).some((x) => x.split("|")[1] === kodeSub)) || vs[0] || null; } };
      const bulanDari = (c) => Number(String(c.tglBast || c.tglSp || "").slice(5, 7)) || Number(st.bulan);
      const baris = [];
      ks.forEach((c) => (c.rincian || []).forEach((x, i) => {
        if (!x.nama || /ongkos kirim/i.test(x.nama)) return;
        const b = petaNama.get(norm(x.nama)) || null;
        const ent = b && (b.kontrak || {})[`${T}|${c.id}`];
        const h = r2(ent && ent.h ? ent.h : (x.harga || 0) * (/\d/.test(x.ppn || "") ? 1.11 : 1));
        const id = `kb_${c.id}_${i}`;
        baris.push({ c, x, b, h, id, ada: D.masuk.find((r) => r.id === id) || null, bulan: bulanDari(c) });
      }));
      const opsiBulan = (v) => App.pilihanBulan().map((o) => `<option value="${o.nilai}"${o.nilai == v ? " selected" : ""}>${o.label}</option>`).join("");
      const dlg = document.createElement("dialog");
      dlg.style.width = "min(1100px, calc(100vw - 24px))";
      dlg.innerHTML = `<div class="dialog-kepala">⤓ Barang kontrak → Barang Masuk<div class="kecil">${App.esc(((D.petaKeg[s] || {}).kode || "") + " " + ((D.petaKeg[s] || {}).nama || ""))}</div></div>
        <div class="dialog-isi" style="max-height:70vh">
          <p class="kecil">Harga = harga produk + PPN (SP “PPN 12%” dihitung 11% efektif). Bulan = bulan barang diterima (tanggal BAST, bila kosong tanggal SP) — boleh diubah. Barang yang belum ada di Master Barang tidak bisa dimasukkan: tambahkan dulu lewat Master Barang → Ambil dari Kontrak.</p>
          <div class="tabel-bungkus"><table class="edit-item"><thead><tr><th></th><th>Kontrak</th><th>Barang di SP</th><th>Barang (Master)</th><th class="angka">Jumlah</th><th class="angka">Harga + PPN</th><th>Bulan diterima</th><th>Status</th></tr></thead><tbody>
          ${baris.map((r, i) => `<tr data-i="${i}"><td class="tengah"><input type="checkbox" data-pakai${r.b ? (r.ada ? "" : " checked") : " disabled"}></td>
            <td class="kecil">${App.esc(r.c.noSp || r.c.paket || "")}<br>${App.esc(r.c.tglBast || r.c.tglSp || "")}</td><td class="kecil">${App.esc(r.x.nama)}</td>
            <td class="kecil">${r.b ? App.esc(r.b.nama) + "<br><i>" + App.esc(r.b.kelompok || "") + "</i>" : '<span style="color:var(--bahaya)">belum ada di Master Barang</span>'}</td>
            <td class="angka">${App.rp(r.x.jumlah || 0)}</td><td class="angka">${App.rp(r.h)}</td>
            <td><select data-bulan${r.b ? "" : " disabled"}>${opsiBulan(r.ada ? r.ada.bulan : r.bulan)}</select></td>
            <td class="kecil">${r.ada ? "✅ sudah dimasukkan (" + App.esc(BLN[(r.ada.bulan || 1) - 1]) + ") — centang untuk memperbarui" : r.b ? "baru" : ""}</td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="dialog-kaki"><span style="flex:1"></span><button class="tombol" type="button" data-tutup>Tutup</button><button class="tombol utama" type="button" data-ok>⤓ Masukkan ke Barang Masuk</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("close", () => dlg.remove());
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      dlg.querySelector("[data-ok]").onclick = async (e) => {
        const kini = new Date().toISOString(), o = oleh();
        const list = [...dlg.querySelectorAll("tbody tr")].filter((tr) => tr.querySelector("[data-pakai]").checked).map((tr) => {
          const r = baris[Number(tr.dataset.i)];
          return Object.assign({}, r.ada || {}, { id: r.id, tahun: T, bulan: Number(tr.querySelector("[data-bulan]").value), jenis: "Pembelian", kegiatan: s, barang: r.b.id,
            jumlah: Number(r.x.jumlah) || 0, harga: r.h, sumber: "Kontrak " + (r.c.noSp || r.c.paket || ""), _oleh: o, _waktu: kini,
            _dibuatOleh: (r.ada && r.ada._dibuatOleh) || o, _dibuatWaktu: (r.ada && r.ada._dibuatWaktu) || kini });
        });
        if (!list.length) return App.toast("Tidak ada yang dicentang.");
        e.target.disabled = true;
        try {
          await App.db.simpanBanyak("masuk", list);
          App.db.lupakan("masuk");
          D = await P.muat();
          App.toast("✅ " + list.length + " barang kontrak dimasukkan ke Barang Masuk.", 6000);
          dlg.close();
          gambar();
        } catch (x) {
          e.target.disabled = false;
          App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin mengisi Barang Masuk." : "Gagal menyimpan: " + x.message, 7000);
        }
      };
      dlg.showModal();
    }

    el.innerHTML = `
      <h1>Input per Sub-Kegiatan</h1>
      <p class="ket">Pilih sub-kegiatan dan bulan, lalu isi volume DPA / Kontrak, saldo awal, barang masuk dan barang keluar dalam satu tabel. ${App.adalahAdmin() ? "Admin dapat mengisi semua sub-kegiatan." : "Hanya sub-kegiatan bidang Anda yang tampil."}</p>
      ${App.pitaBidang()}
      <div class="kartu"><div class="baris-alat">
        <label style="flex:1;min-width:320px">Sub-kegiatan <span class="pilih-cari pilih-sub" style="display:block"><input class="c-sub" value="${App.esc((pilihSub.find((x) => x.nilai === st.sub) || {}).label || "")}" placeholder="🔍 Ketik kode atau nama…" autocomplete="off"><div class="pilih-cari-daftar" hidden></div></span></label>
        <label>Bulan <select class="c-bulan">${App.pilihanBulan().map((b) => `<option value="${b.nilai}"${b.nilai == st.bulan ? " selected" : ""}>${b.label}</option>`).join("")}</select></label>
      </div></div>
      <div class="wadah-input"></div>`;
    App.pasangCari(el.querySelector(".pilih-sub"), pilihSub);
    el.querySelector(".c-sub").addEventListener("change", (e) => {
      const x = pilihSub.find((o) => o.label === e.target.value);
      if (x && x.nilai !== st.sub) { st.sub = x.nilai; tambahan.clear(); gambar(); }
    });
    el.querySelector(".c-bulan").onchange = (e) => { st.bulan = Number(e.target.value); gambar(); };
    gambar();
  },
});
