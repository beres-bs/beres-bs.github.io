/* Modul: Beranda — ringkasan singkat SPJ & Barang */
App.daftarModul({
  id: "beranda",
  judul: "Beranda",
  ikon: "🏠",
  async tampil(el) {
    const K = App.K;
    const aktif = App.modulAktif();
    const ada = (id) => aktif.includes(id);
    const tahunIni = (arr) => arr.filter((r) => r.tahun == null || r.tahun == K.tahun);

    const kartu = [];
    // akun dibatasi bidang / sub-kegiatan (mis. PPTK): angka di kartu hanya untuk bidangnya — sama dengan isi menunya
    const terbatas = App.terbatas();
    const petaKeg = Object.fromEntries((await App.db.semua("kegiatan").catch(() => [])).map((k) => [k.id, k]));
    const rincian = {};   // id kartu → fungsi pembuka rincian (asal angka di kartu)
    const lingkup = terbatas ? " · " + (App.subSaya() ? "sub-kegiatan Anda" : "bidang " + App.bidangSaya().join(", ")) : "";
    if (ada("spj-kontrak")) {
      const PNY = App.penyediaSaya();
      const kontrak = tahunIni(await App.db.semua("kontrak")).filter((r) => (PNY == null || r.penyedia === PNY) && (!terbatas || !r.kegiatan || App.kegBoleh(petaKeg[r.kegiatan])));
      kartu.push(["🧾 Kontrak " + K.tahun, App.rp(kontrak.length), "Nilai Rp " + App.rp(kontrak.reduce((s, r) => s + (r.nilai || 0), 0)) + lingkup, "spj-kontrak", "kontrak"]);
      rincian.kontrak = () => {
        const g = {};
        kontrak.forEach((r) => {
          const k = petaKeg[r.kegiatan];
          const kunci = k ? k.id : "_tanpa";
          const x = g[kunci] || (g[kunci] = { k, n: 0, nilai: 0 });
          x.n++; x.nilai += Number(r.nilai) || 0;
        });
        const baris = Object.values(g).sort((a, b) => String(a.k ? a.k.kode : "~").localeCompare(String(b.k ? b.k.kode : "~"), "id", { numeric: true }));
        bukaRincian("Asal angka: Kontrak " + K.tahun + lingkup,
          `<p class="kecil">Jumlah kontrak di menu <b>Kontrak &amp; Pencairan</b> tahun ${K.tahun}, dikelompokkan per sub-kegiatan.</p>
          <div class="tabel-bungkus"><table><thead><tr><th>Sub-kegiatan</th><th>Bidang</th><th class="angka">Kontrak</th><th class="angka">Nilai (Rp)</th></tr></thead><tbody>
          ${baris.map((x) => `<tr><td>${x.k ? App.esc(x.k.kode + " " + x.k.nama) : "<i>(belum dipilih sub-kegiatannya)</i>"}</td><td class="kecil">${x.k ? App.esc(App.bidangSubKeg(x.k)) : "-"}</td><td class="angka">${App.rp(x.n)}</td><td class="angka">${App.rp(x.nilai)}</td></tr>`).join("")}
          </tbody><tfoot><tr><th colspan="2">Jumlah</th><th class="angka">${App.rp(kontrak.length)}</th><th class="angka">${App.rp(kontrak.reduce((s, r) => s + (r.nilai || 0), 0))}</th></tr></tfoot></table></div>`,
          "spj-kontrak", "Buka Kontrak & Pencairan");
      };
    }
    const idMasuk = ["persediaan-sub", "masuk"].find(ada);
    if (idMasuk) {
      const masuk = tahunIni(await App.db.semua("masuk")).filter((r) => !terbatas || (!!r.kegiatan && !!petaKeg[r.kegiatan] && App.kegBoleh(petaKeg[r.kegiatan])));
      const bln = masuk.reduce((m, r) => Math.max(m, r.bulan || 0), 0);
      const nilaiM = (r) => (Number(r.jumlah) || 0) * (Number(r.harga) || 0);
      const totalM = masuk.reduce((s, r) => s + nilaiM(r), 0);
      const saldoM = masuk.filter((r) => r.jenis === "Saldo awal").reduce((s, r) => s + nilaiM(r), 0);
      kartu.push(["⬇️ Persediaan masuk " + K.tahun, "Rp " + App.rp(totalM), (bln ? "Terakhir terisi: " + App.BULAN[bln - 1] : "Belum ada barang masuk") + (saldoM ? " · termasuk saldo awal Rp " + App.rp(saldoM) : "") + lingkup, idMasuk, "masuk"]);
      // rincian: per sub-kegiatan × bulan; klik baris → langsung ke Persediaan per Sub-Kegiatan (sub & bulan itu, tab Barang Masuk)
      rincian.masuk = () => {
        const g = {};
        masuk.forEach((r) => {
          const k = petaKeg[r.kegiatan] || null, b = Number(r.bulan) || 0, j = r.jenis || "Pembelian";
          const kunci = (k ? k.id : "_tanpa") + "|" + b + "|" + j;
          const x = g[kunci] || (g[kunci] = { k, b, j, n: 0, nilai: 0 });
          x.n++; x.nilai += nilaiM(r);
        });
        const baris = Object.values(g).sort((a, c) => String(a.k ? a.k.kode : "~").localeCompare(String(c.k ? c.k.kode : "~"), "id", { numeric: true }) || a.b - c.b);
        const perBln = Array.from({ length: 12 }, (_, i) => masuk.filter((r) => Number(r.bulan) === i + 1).reduce((s, r) => s + nilaiM(r), 0));
        bukaRincian("Asal angka: Persediaan masuk " + K.tahun + lingkup,
          `<p class="kecil">Jumlah dari semua isian <b>Barang Masuk</b> (jumlah × harga) tahun ${K.tahun}, termasuk <b>Saldo awal</b> (sisa stok akhir tahun lalu).
            Barang dari kontrak/SP tahun ini seharusnya berjenis <b>Pembelian</b> — bila tercatat Saldo awal, Monitoring menganggapnya belum diinput.
            <b>Klik satu baris</b> untuk langsung membuka sub-kegiatan dan bulan itu di menu <b>Persediaan per Sub-Kegiatan</b> → tab Barang Masuk.</p>
          <div class="tabel-bungkus"><table><thead><tr><th>Sub-kegiatan</th><th>Bidang</th><th>Bulan</th><th>Jenis</th><th class="angka">Baris</th><th class="angka">Nilai (Rp)</th></tr></thead><tbody>
          ${baris.map((x) => `<tr class="${x.k && idMasuk === "persediaan-sub" ? "baris-klik" : ""}" ${x.k && idMasuk === "persediaan-sub" ? `data-ke-sub="${App.esc(x.k.id)}" data-ke-bulan="${x.b}" style="cursor:pointer" title="Buka di Persediaan per Sub-Kegiatan"` : ""}>
            <td>${x.k ? App.esc(x.k.kode + " " + x.k.nama) : "<i>(tanpa sub-kegiatan)</i>"}</td><td class="kecil">${x.k ? App.esc(App.bidangSubKeg(x.k)) : "-"}</td>
            <td>${x.b ? App.BULAN[x.b - 1] : "-"}</td><td class="kecil">${x.j === "Saldo awal" ? "<b>Saldo awal</b>" : App.esc(x.j)}</td><td class="angka">${App.rp(x.n)}</td><td class="angka">${App.rp(x.nilai)}</td></tr>`).join("")}
          </tbody><tfoot><tr><th colspan="5">Jumlah</th><th class="angka">${App.rp(totalM)}</th></tr></tfoot></table></div>
          <h3 style="margin:14px 0 6px">Per bulan</h3>
          <div class="tabel-bungkus"><table><thead><tr>${App.BULAN.map((b) => `<th>${App.esc(b.slice(0, 3))}</th>`).join("")}</tr></thead>
            <tbody><tr>${perBln.map((v) => `<td class="angka kecil">${v ? App.rp(v) : "-"}</td>`).join("")}</tr></tbody></table></div>`,
          idMasuk, "Buka Persediaan per Sub-Kegiatan");
      };
    }
    if (ada("barang")) {
      kartu.push(["🏷️ Jenis barang persediaan", App.rp((await App.db.semua("barang")).length), "di Master Barang", "barang"]);
    }
    const kib = aktif.filter((id) => id.indexOf("kib-") === 0);
    if (kib.length) {
      let n = 0, nilai = 0;
      for (const id of kib) {
        const rows = await App.db.semua(App.modul[id].koleksi[0]);
        n += rows.length;
        nilai += rows.reduce((s, r) => s + (r.harga || 0), 0);
      }
      kartu.push(["🏛️ Aset di KIB", App.rp(n), "Nilai Rp " + App.rp(nilai), kib[0]]);
    }

    // pengingat cadangan untuk Admin (Firebase gratis tidak punya cadangan otomatis)
    let pitaCadangan = "";
    if (App.adalahAdmin() && ada("data")) {
      let c = null;
      try { c = (await App.db.semua("pengaturan")).find((x) => x.id === "cadangan"); } catch (e) {}
      const hari = c && c.terakhir ? Math.floor((Date.now() - new Date(c.terakhir)) / 86400000) : null;
      if (hari == null || hari >= 7)
        pitaCadangan = `<div class="pita">💾 ${hari == null ? "Belum pernah membuat cadangan" : "Cadangan terakhir <b>" + hari + " hari lalu</b> (" + App.esc(App.waktu(c.terakhir)) + (c.oleh ? " oleh " + App.esc(c.oleh) : "") + ")"}.
          Buat cadangan minimal seminggu sekali di menu <a href="#/data">Data &amp; Cadangan</a>, lalu simpan filenya di tempat aman.</div>`;
    }

    // daftar menu mengikuti susunan di config.js
    const blok = (K.menu || []).filter((g) => g && typeof g === "object").map((g) => {
      const tombol = (ids) => ids.filter(ada).map((id) => `<a class="tombol" style="display:inline-block;margin:0 6px 6px 0;text-decoration:none" href="#/${id}">${App.modul[id].ikon || ""} ${App.esc(App.modul[id].judul)}</a>`).join("");
      let isi = tombol(g.modul || []);
      (g.sub || []).forEach((s) => { const t = tombol(s.modul || []); if (t) isi += `<div class="kecil" style="margin:8px 0 6px">${App.esc(s.judul)}</div>` + t; });
      return isi ? `<div class="kartu"><h2>${g.ikon || ""} ${App.esc(g.judul)}</h2>${isi}</div>` : "";
    }).join("");

    el.innerHTML = `
      <div class="beranda-hero">
        <div>
          <h1>Selamat datang${App.mode === "firebase" ? ", " + App.esc(App.pengguna.nama) : ""} 👋</h1>
          <p class="ket">${App.esc(K.kepanjangan)} · ${App.esc(K.instansi)}</p>
          <span class="lencana-peran">${App.esc(App.labelPeran(App.pengguna.peran).replace(/^\(|\)$/g, ""))}${App.mode === "firebase" ? "" : " · mode coba"}</span>
          <span class="lencana-peran">📅 Tahun Anggaran ${K.tahun}</span>
        </div>
        <svg viewBox="0 0 160 110" aria-hidden="true">
          <ellipse cx="80" cy="102" rx="70" ry="6" fill="#000" opacity=".15"/>
          <rect x="88" y="8" width="58" height="76" rx="6" fill="#fff" transform="rotate(6 117 46)"/>
          <g transform="rotate(6 117 46)"><rect x="96" y="18" width="30" height="5" rx="2.5" fill="#0f766e"/><rect x="96" y="30" width="42" height="4" rx="2" fill="#b7d9d4"/><rect x="96" y="40" width="36" height="4" rx="2" fill="#b7d9d4"/>
            <circle cx="128" cy="68" r="9" fill="#22c55e"/><path d="M124 68 l3 3 l6 -6" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>
          <rect x="14" y="52" width="58" height="46" rx="4" fill="#f59e0b"/><rect x="38" y="52" width="10" height="46" fill="#fff" opacity=".35"/>
          <rect x="30" y="22" width="46" height="32" rx="4" fill="#fcd34d"/><rect x="48" y="22" width="9" height="32" fill="#fff" opacity=".35"/>
          <path d="M18 18 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3z" fill="#fde68a"/>
        </svg>
      </div>
      ${App.mode !== "firebase" ? `<div class="pita"><b>Mode coba:</b> data tersimpan di browser laptop ini saja.
        Rajin-rajin buat cadangan di menu <a href="#/data">Data &amp; Cadangan</a>.</div>` : pitaCadangan}
      <div class="pita-sp"></div>
      <div class="ringkas">${kartu.map((k) => `<a class="kartu" href="#/${k[3]}"${k[4] ? ` data-rincian="${k[4]}" title="Klik untuk melihat asal angka ini"` : ""} style="text-decoration:none;color:inherit">
        <div class="kecil">${k[0]}</div><div class="angka-besar">${k[1]}</div><div class="kecil">${k[2]}</div>${k[4] ? '<div class="kecil" style="margin-top:4px;color:var(--utama)">🔍 Klik untuk rincian</div>' : ""}</a>`).join("")}</div>
      ${blok}`;
    el.querySelectorAll("[data-rincian]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); rincian[a.dataset.rincian](); }));

    // peringatan Admin: barang SP yang rekeningnya belum pasti (dihitung sesudah halaman tampil supaya Beranda tetap cepat)
    if (App.adalahAdmin() && ada("cocok-sp")) (async () => {
      try {
        await App.muatSkrip("inti/rekening-sp.js");
        const n = await App.jumlahSpRagu(), w = el.querySelector(".pita-sp");
        if (w && n.periksa + n.tidak) w.innerHTML = `<div class="pita">${App.teksSpRagu(n)}</div>`;
      } catch (x) { console.error(x); }
    })();

    // jendela rincian: tabel asal angka + tombol ke menunya
    function bukaRincian(judul, isi, idMenu, labelMenu) {
      const dlg = document.createElement("dialog");
      dlg.style.maxWidth = "1000px"; dlg.style.width = "95vw";
      dlg.innerHTML = `<div class="dialog-kepala">🔍 ${App.esc(judul)}</div><div class="dialog-isi">${isi}</div>
        <div class="dialog-kaki"><button class="tombol" type="button" data-ke-menu>${App.esc(labelMenu)}</button><button class="tombol utama" type="button" data-tutup>Tutup</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("close", () => dlg.remove());
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      dlg.querySelector("[data-ke-menu]").onclick = () => { dlg.close(); location.hash = "#/" + idMenu; };
      dlg.addEventListener("click", (e) => {
        const tr = e.target.closest("[data-ke-sub]");
        if (!tr) return;
        try {
          sessionStorage.setItem("transaksi_sub", JSON.stringify({ sub: tr.dataset.keSub, bulan: Number(tr.dataset.keBulan) || App.bulanIni() }));
          sessionStorage.setItem("persediaan_sub_tab", JSON.stringify({ tab: "masuk" }));
        } catch (x) {}
        dlg.close();
        location.hash = "#/persediaan-sub";
      });
      dlg.showModal();
    }
  },
});
