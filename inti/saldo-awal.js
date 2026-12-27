/* AMBIL SALDO AKHIR TAHUN LALU → SALDO AWAL (1 Januari) TAHUN INI
   App.ambilSaldoAkhir() → Promise: jumlah barang yang disimpan (0 = ditutup tanpa simpan)
   - Sisa 31 Desember tahun lalu dihitung dari Barang Masuk − Barang Keluar tahun itu, per sub-kegiatan, barang & harga.
   - Sub-kegiatan dicocokkan lewat KODE; bila kodenya tidak ada di tahun ini, dipilih sendiri di layar.
   - Disimpan ke Barang Masuk berjenis "Saldo awal" dengan id sama seperti isian per sub-kegiatan (sa_<sub>_<barang>_<harga>),
     jadi mengambil ulang = memperbarui, tidak dobel. Data tahun lalu hanya dibaca. */
(function () {
  const r2 = (h) => Math.round((Number(h) || 0) * 100) / 100;
  const idSaldo = (s, bid, h) => `sa_${s}_${bid}_${String(r2(h)).replace(".", "_")}`;

  App.ambilSaldoAkhir = async () => {
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, T = Number(App.K.tahun), L = T - 1, e = App.esc;
    App.toast("Menghitung sisa 31 Desember " + L + "…", 3000);
    const lengkap = (k) => App.db.semuaLengkap(k);
    const [barang, masuk, keluar, kegiatan, kontrak] = await Promise.all([App.db.semua("barang"), lengkap("masuk"), lengkap("keluar"), lengkap("kegiatan"), lengkap("kontrak").catch(() => [])]);
    const thn = (a, t) => a.filter((r) => Number(r.tahun) === t);
    const kegLalu = thn(kegiatan, L), kegKini = thn(kegiatan, T).filter((k) => App.kegBoleh(k)).sort((a, b) => String(a.kode || "").localeCompare(String(b.kode || ""), "id", { numeric: true }));
    if (!thn(masuk, L).length) { App.toast("Belum ada Barang Masuk di TA " + L + ", jadi tidak ada sisa yang bisa diambil.", 7000); return 0; }
    if (!kegKini.length) { App.toast("Sub-kegiatan TA " + T + " belum ada. Upload dulu DPA " + T + " (Pusat Upload) atau salin sub-kegiatan dari TA " + L + ".", 9000); return 0; }
    const D = { tahun: L, barang, kontrak: thn(kontrak, L), masuk: thn(masuk, L), keluar: thn(keluar, L), kegiatan: kegLalu };
    D.petaBarang = Object.fromEntries(barang.map((b) => [b.id, b]));
    D.petaKeg = Object.fromEntries(kegLalu.map((k) => [k.id, k]));
    const lot = P.hitungPeriode(D, 1, 12, { habisPakai: false }).filter((l) => Math.abs(l.sisa) > 1e-9 && (l.sub === "_tanpa" ? App.adalahAdmin() : App.kegBoleh(D.petaKeg[l.sub])));
    const saKini = thn(masuk, T).filter((r) => r.jenis === "Saldo awal");
    // barang yang tahun lalu masuk tetapi tidak pernah dicatat keluar → kemungkinan Barang Keluar belum diisi
    const tanpaKeluar = lot.filter((l) => l.sisa > 0 && !l.pakai).length;
    const label = (k) => ((k.kode || "") + " " + (k.nama || "")).trim();
    const grup = [...new Set(lot.map((l) => l.sub))].map((sub) => { const k = D.petaKeg[sub], dulu = saKini.find((r) => r.asalSub === sub && kegKini.some((x) => x.id === r.kegiatan)), sama = dulu ? { id: dulu.kegiatan } : k && kegKini.find((x) => x.kode && x.kode === k.kode);   // dulu = pilihan saat mengambil sebelumnya
      return { sub, k, tujuan: sama ? sama.id : "", isi: lot.filter((l) => l.sub === sub).sort((a, b) => String(a.barang.nama).localeCompare(String(b.barang.nama), "id") || a.harga - b.harga) }; })
      .sort((a, b) => String((a.k || {}).kode || "~").localeCompare(String((b.k || {}).kode || "~"), "id", { numeric: true }));
    if (!grup.length) { App.toast("Semua barang TA " + L + " sudah habis dipakai: sisa 31 Desember " + L + " = 0. Tidak ada saldo awal yang perlu dibuat.", 8000); return 0; }

    const baris = grup.flatMap((g, gi) => g.isi.map((l) => ({ g, gi, l })));
    const kunci = (r) => idSaldo(r.g.tujuan, r.l.barangId, r.l.harga);
    // keadaan di tahun ini untuk sub-kegiatan tujuan yang dipilih
    const cek = (r) => {
      if (r.l.sisa < 0) return { ok: false, tik: false, ket: "Sisa minus: Barang Keluar " + L + " lebih besar dari yang masuk. Betulkan dulu di TA " + L + "." };
      if (!r.g.tujuan) return { ok: false, tik: false, ket: "Pilih dulu sub-kegiatan TA " + T + "-nya." };
      const pindah = saKini.find((x) => x.asalSub === r.g.sub && x.kegiatan !== r.g.tujuan && x.barang === r.l.barangId && r2(x.harga) === r2(r.l.harga));
      if (pindah) return { ok: false, tik: false, ket: "Sudah diambil ke sub-kegiatan lain (" + label(kegiatan.find((x) => x.id === pindah.kegiatan) || {}) + ")." };
      const id = idSaldo(r.g.tujuan, r.l.barangId, r.l.harga), sama = saKini.filter((x) => x.kegiatan === r.g.tujuan && x.barang === r.l.barangId && r2(x.harga) === r2(r.l.harga));
      const lain = sama.find((x) => x.id !== id), ada = sama.find((x) => x.id === id);
      if (lain) return { ok: false, tik: false, ket: "Sudah ada saldo awal yang diketik sendiri (" + App.rp(lain.jumlah) + "). Dilewati supaya tidak dobel." };
      const semuaSisa = baris.filter((x) => x.l.sisa > 0 && kunci(x) === id).reduce((s, x) => s + x.l.sisa, 0);   // beberapa sub-kegiatan lama bisa menuju satu saldo
      if (ada) return Math.abs(Number(ada.jumlah) - semuaSisa) < 1e-9 ? { ok: true, tik: false, ada, ket: "✅ Sudah diambil." } : { ok: true, tik: false, ada, ket: "Sudah ada: " + App.rp(ada.jumlah) + ". Centang untuk mengganti." };
      return { ok: true, tik: true, ket: "" };
    };

    return new Promise((selesai) => {
      let hasil = 0;
      const dlg = document.createElement("dialog");
      dlg.style.width = "min(1100px, calc(100vw - 24px))";
      dlg.innerHTML = `<div class="dialog-kepala">⤓ Ambil saldo akhir ${L} → saldo awal ${T}<div class="kecil">Sisa barang 31 Desember ${L} menjadi saldo awal 1 Januari ${T}</div></div>
        <div class="dialog-isi" style="max-height:70vh">
          <p class="kecil">Sisa = Barang Masuk − Barang Keluar TA ${L}. Cocokkan dengan hasil hitung fisik (stock opname); bila berbeda, ubah angka di kolom <b>Saldo awal ${T}</b>. Hanya yang dicentang yang disimpan. Data TA ${L} tidak berubah, dan mengambil ulang tidak membuat dobel.</p>
          ${tanpaKeluar ? `<div class="pita">⚠ <b>${tanpaKeluar} barang belum punya catatan Barang Keluar sama sekali</b> di TA ${L}. Bila sebenarnya sudah dipakai, isi dulu Barang Keluar-nya di TA ${L}, lalu ambil saldo lagi.</div>` : ""}
          <div class="baris-alat" style="margin:8px 0"><button class="tombol kecil-btn" type="button" data-semua="1">☑ Centang semua</button><button class="tombol kecil-btn" type="button" data-semua="0">☐ Hapus centang</button><span class="kecil" data-hitung></span></div>
          <div class="tabel-bungkus"><table class="edit-item"><thead><tr><th style="width:36px"></th><th>Barang</th><th style="width:80px">Satuan</th><th class="angka" style="width:110px">Harga (Rp)</th><th class="angka" style="width:90px">Sisa ${L}</th><th class="angka" style="width:110px">Saldo awal ${T}</th><th class="angka" style="width:120px">Nilai (Rp)</th><th>Keterangan</th></tr></thead><tbody>
          ${grup.map((g, gi) => `<tr class="subtotal"><td colspan="8"><b>${e(g.k ? label(g.k) : "(tanpa sub-kegiatan)")}</b><div style="font-weight:normal;margin-top:4px">→ TA ${T}: <select data-tujuan="${gi}" style="max-width:100%"><option value="">— pilih sub-kegiatan TA ${T} —</option>${kegKini.map((k) => `<option value="${e(k.id)}"${k.id === g.tujuan ? " selected" : ""}>${e(label(k))}</option>`).join("")}</select></div></td></tr>` +
            baris.map((r, i) => (r.gi !== gi ? "" : `<tr data-i="${i}"><td class="tengah"><input type="checkbox" data-pakai aria-label="Ambil barang ini"></td><td>${e(r.l.barang.nama)}</td><td>${e(r.l.barang.satuan || "")}</td><td class="angka">${App.rp(r2(r.l.harga))}</td><td class="angka${r.l.sisa < 0 ? " merah" : ""}">${App.rp(r.l.sisa)}</td>
              <td><input data-jml inputmode="decimal" style="text-align:right" value="${r.l.sisa > 0 ? App.rp(r.l.sisa) : ""}"></td><td class="angka" data-nilai></td><td class="kecil" data-ket></td></tr>`)).join("")).join("")}
          </tbody><tfoot><tr class="total"><td></td><td colspan="5">Jumlah yang dicentang</td><td class="angka" data-total></td><td></td></tr></tfoot></table></div>
        </div>
        <div class="dialog-kaki"><span style="flex:1"></span><button class="tombol" type="button" data-tutup>← Kembali (tanpa simpan)</button><button class="tombol utama" type="button" data-ok></button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("close", () => { dlg.remove(); selesai(hasil); });
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      const tr = (i) => dlg.querySelector(`tr[data-i="${i}"]`), tOk = dlg.querySelector("[data-ok]");
      const jml = (i) => App.angka(tr(i).querySelector("[data-jml]").value) || 0;
      const terpilih = () => baris.map((r, i) => i).filter((i) => tr(i).querySelector("[data-pakai]").checked);
      function segar(gi) {   // keterangan & centang awal (gi: hanya kelompok itu)
        baris.forEach((r, i) => { if (gi != null && r.gi !== gi) return; const c = cek(r), t = tr(i); t.querySelector("[data-pakai]").disabled = !c.ok; t.querySelector("[data-pakai]").checked = c.tik; t.querySelector("[data-jml]").disabled = !c.ok; t.querySelector("[data-ket]").textContent = c.ket; });
        hitung();
      }
      function hitung() {
        let tot = 0; const p = terpilih();
        baris.forEach((r, i) => { const n = Math.round(jml(i) * r.l.harga); tr(i).querySelector("[data-nilai]").textContent = n ? App.rp(n) : "-"; if (p.includes(i)) tot += n; });
        dlg.querySelector("[data-total]").textContent = App.rp(tot);
        dlg.querySelector("[data-hitung]").textContent = p.length + " dari " + baris.length + " barang dicentang";
        tOk.textContent = "💾 Simpan " + p.length + " saldo awal"; tOk.disabled = !p.length;
      }
      dlg.querySelectorAll("[data-tujuan]").forEach((s) => (s.onchange = () => { const gi = Number(s.dataset.tujuan); grup[gi].tujuan = s.value; segar(gi); }));
      dlg.querySelectorAll("[data-semua]").forEach((b) => (b.onclick = () => { dlg.querySelectorAll("[data-pakai]").forEach((x) => { if (!x.disabled) x.checked = b.dataset.semua === "1"; }); hitung(); }));
      dlg.querySelector("tbody").addEventListener("input", (ev) => { if (ev.target.matches("[data-pakai], [data-jml]")) hitung(); });
      tOk.onclick = async () => {
        const p = terpilih(), nol = p.find((i) => jml(i) <= 0);
        if (nol != null) { tr(nol).querySelector("[data-jml]").focus(); return App.toast("“" + baris[nol].l.barang.nama + "”: isi jumlahnya, atau hapus centangnya.", 6000); }
        const kurang = baris.findIndex((r, i) => r.l.sisa > 0 && !p.includes(i) && p.some((j) => kunci(baris[j]) === kunci(r)));
        if (kurang >= 0) { tr(kurang).querySelector("[data-pakai]").focus(); return App.toast("“" + baris[kurang].l.barang.nama + "” ada di beberapa sub-kegiatan lama yang menuju sub-kegiatan yang sama. Centang semuanya supaya jumlahnya lengkap.", 8000); }
        const kini = new Date().toISOString(), o = ((App.pengguna || {}).nama || "") + ((App.pengguna || {}).nip ? " (" + App.pengguna.nip + ")" : ""), per = {};
        p.forEach((i) => { const r = baris[i], s = r.g.tujuan, id = idSaldo(s, r.l.barangId, r.l.harga), ada = saKini.find((x) => x.id === id);
          if (per[id]) { per[id].jumlah += jml(i); return; }   // dua sub-kegiatan lama ke satu sub-kegiatan baru → dijumlahkan
          per[id] = Object.assign({}, ada || {}, { id, tahun: T, bulan: 1, jenis: "Saldo awal", kegiatan: s, barang: r.l.barangId, jumlah: jml(i), harga: r2(r.l.harga), sumber: "Sisa 31 Desember " + L, asalSub: r.g.sub,
            _oleh: o, _waktu: kini, _dibuatOleh: (ada && ada._dibuatOleh) || o, _dibuatWaktu: (ada && ada._dibuatWaktu) || kini }); });
        const list = Object.values(per);
        tOk.disabled = true;
        try {
          await App.db.simpanBanyak("masuk", list, { aksi: "Ambil saldo akhir " + L });
          App.db.lupakan("masuk");
          hasil = list.length;
          App.toast("✅ " + list.length + " saldo awal " + T + " tersimpan (bulan Januari).", 7000);
          dlg.close();
        } catch (x) {
          tOk.disabled = false;
          App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin mengisi Barang Masuk." : "Gagal menyimpan: " + x.message, 7000);
        }
      };
      segar();
      dlg.showModal();
    });
  };
})();
