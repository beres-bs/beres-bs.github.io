/* Modul: Kontrak e-Katalog (menu Anggaran)
   Surat Pesanan e-Katalog (Inaproc) per sub-kegiatan, dibandingkan dengan pagu DPA / DPA Perubahan:
   pagu, jumlah SP, nilai kontrak, sisa pagu, persentase. Klik sub-kegiatan → daftar SP; klik SP → rincian item.
   Data diambil dari menu Kontrak (metode e-Katalog / No. SP "EP-…"); impor PDF SP langsung dari sini. */
App.daftarModul({
  id: "kontrak-ekatalog",
  judul: "Kontrak e-Katalog",
  ikon: "🛒",
  async tampil(el) {
    const K = App.K, kop = K.kop || {};
    const T = K.tahun;
    const [kegiatan, kontrakSemua, penyedia] = await Promise.all([
      App.db.semua("kegiatan").catch(() => []), App.db.semua("kontrak").catch(() => []), App.db.semua("penyedia").catch(() => []),
    ]);
    const keg = kegiatan.filter((k) => (k.tahun == null || k.tahun == T) && App.kegBoleh(k));   // hanya bidang akun ini
    const petaKeg = Object.fromEntries(keg.map((k) => [k.id, k]));
    const petaPny = Object.fromEntries(penyedia.map((p) => [p.id, p]));
    const terbatas = App.terbatas();
    const ekat = kontrakSemua.filter((k) => (k.tahun == null || k.tahun == T) && (k.metode === "e-Katalog" || /^EP-/i.test(k.noSp || "")) &&
      (k.kegiatan ? !!petaKeg[k.kegiatan] || !kegiatan.some((x) => x.id === k.kegiatan) && !terbatas : !terbatas));
    const st = { pilih: "", semuaSub: null };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem("kontrak_ekatalog") || "{}")); } catch (e) {}
    const n = (v) => (Number(v) ? App.rp(v) : "-");
    const labelKeg = (k) => (k ? (k.kode ? k.kode + " " : "") + k.nama : "(Tanpa sub-kegiatan)");
    const pagu = (k) => (k ? (Number(k.paguPerubahan) || Number(k.paguMurni) || 0) : 0);
    const bisaUbah = App.adalahAdmin();                   // menu Anggaran: hanya Admin yang menambah / mengubah / menghapus
    // Upload SP PER SUB-KEGIATAN (Admin): tombol "⤒ Upload SP" di baris sub-kegiatan → semua file masuk ke sub-kegiatan itu.
    // Satu file = satu SP; No. SP berbeda di sub-kegiatan yang sama = kontrak tambahan / baru (tidak menimpa).
    const bisaImpor = App.adalahAdmin();
    if (st.semuaSub == null) st.semuaSub = bisaUbah;   // Admin: tampilkan semua sub-kegiatan supaya bisa upload SP ke yang belum punya
    const A = bisaImpor ? '<td class="tak-cetak aksi"></td>' : "";   // sel kosong kolom tombol
    const tUpload = (kid) => bisaImpor ? `<td class="tak-cetak aksi"><button class="tombol kecil-btn" data-upload-keg="${App.esc(kid)}" title="Upload PDF Surat Pesanan untuk sub-kegiatan ini">⤒ Upload SP</button></td>` : "";

    // kelompokkan SP per sub-kegiatan
    const perKeg = {};
    ekat.forEach((c) => {
      const kid = c.kegiatan && petaKeg[c.kegiatan] ? c.kegiatan : "_tanpa";
      (perKeg[kid] = perKeg[kid] || []).push(c);
    });

    function ringkasan() {
      const daftar = (st.semuaSub ? keg.map((k) => k.id) : Object.keys(perKeg).filter((x) => x !== "_tanpa"))
        .map((kid) => ({ kid, k: petaKeg[kid], sp: perKeg[kid] || [] }))
        .sort((a, b) => String((a.k || {}).kode || "").localeCompare(String((b.k || {}).kode || ""), "id", { numeric: true }));
      const perBidang = {};
      daftar.forEach((d) => { const bd = App.bidangSubKeg(d.k); (perBidang[bd] = perBidang[bd] || []).push(d); });
      const urutB = (K.bidang || []).filter((b) => perBidang[b]).concat(Object.keys(perBidang).filter((b) => !(K.bidang || []).includes(b)));
      const ROM = ["I", "II", "III", "IV", "V", "VI", "VII"];
      const nilai = (arr) => arr.reduce((s, c) => s + (Number(c.nilai) || 0), 0);
      let tb = "", tPm = 0, tPp = 0, tN = 0, tSp = 0;
      urutB.forEach((bd, i) => {
        tb += `<tr class="ctk-tebal"><td class="tengah">${ROM[i] || i + 1}</td><td colspan="7">${App.esc(bd)}</td>${A}</tr>`;
        perBidang[bd].forEach((d, j) => {
          const v = nilai(d.sp), pg = pagu(d.k), sisa = pg - v;
          tPm += Number((d.k || {}).paguMurni) || 0; tPp += pg; tN += v; tSp += d.sp.length;
          tb += `<tr class="baris-klik" data-keg="${App.esc(d.kid)}" title="Klik untuk daftar SP"><td class="tengah">${j + 1}</td><td>${App.esc(labelKeg(d.k))}</td>
            <td class="angka">${n((d.k || {}).paguMurni)}</td><td class="angka">${n((d.k || {}).paguPerubahan)}</td><td class="angka">${d.sp.length || "-"}</td>
            <td class="angka"><b>${n(v)}</b></td><td class="angka${sisa < 0 ? " merah" : ""}">${pg ? App.rp(sisa) : "-"}</td><td class="angka">${pg ? (v / pg * 100).toFixed(1).replace(".", ",") + "%" : "-"}</td>${tUpload(d.kid)}</tr>`;
        });
      });
      const tanpa = perKeg._tanpa || [];
      if (tanpa.length) {
        const v = nilai(tanpa); tN += v; tSp += tanpa.length;
        tb += `<tr class="baris-klik minus" data-keg="_tanpa"><td></td><td>⚠ <b>${tanpa.length} SP belum punya sub-kegiatan</b> — klik di sini untuk memilihkan sub-kegiatannya (nama file SP tanpa kode sub-kegiatan)</td><td></td><td></td><td class="angka">${tanpa.length}</td><td class="angka"><b>${n(v)}</b></td><td></td><td></td>${A}</tr>`;
      }
      if (!tb) tb = `<tr><td colspan="${bisaImpor ? 9 : 8}" class="kosong">Belum ada Surat Pesanan e-Katalog di TA ${T}. ${bisaImpor ? "Klik “⤒ Upload SP” di baris sub-kegiatannya." : ""}</td></tr>`;
      tb += `<tr class="ctk-tebal ctk-jumlah"><td></td><td>JUMLAH</td><td class="angka">${n(tPm)}</td><td class="angka">${n(tPp)}</td><td class="angka">${tSp || "-"}</td><td class="angka">${n(tN)}</td><td></td><td></td>${A}</tr>`;
      return `<section class="lembar-cetak" data-nama="Kontrak e-Katalog">
        <div class="ctk-judul">REKAP KONTRAK / SURAT PESANAN E-KATALOG PER SUB KEGIATAN<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody><tr><td>Nama Perangkat Daerah</td><td>: ${App.esc(kop.opd || K.instansi || "")}</td></tr></tbody></table>
        <table class="ctk-tabel"><thead><tr><th>No</th><th>Bidang / Sub Kegiatan</th><th>Pagu DPA (Rp)</th><th>Pagu DPA Perubahan (Rp)</th><th>Jumlah SP</th>
          <th>Nilai Kontrak e-Katalog (Rp)</th><th>Sisa Pagu (Rp)</th><th>% thd Pagu</th>${bisaImpor ? '<th class="tak-cetak aksi"></th>' : ""}</tr></thead><tbody>${tb}</tbody></table>
        <p class="kecil">Sisa pagu dihitung dari pagu DPA Perubahan (bila ada), selain itu pagu DPA. Nilai kontrak = nilai SP terakhir (setelah adendum).</p></section>`;
    }

    function daftarSp(kid) {
      const k = petaKeg[kid];
      const sp = (perKeg[kid] || []).slice().sort((a, b) => String(a.tglSp || "").localeCompare(String(b.tglSp || "")));
      const total = sp.reduce((s, c) => s + (Number(c.nilai) || 0), 0), pg = pagu(k);
      const TANPA = kid === "_tanpa" && bisaUbah;
      const opsiKeg = TANPA ? '<option value="">— pilih sub-kegiatan —</option>' + keg.slice().sort((a, b) => String(a.kode || "~").localeCompare(String(b.kode || "~"), "id", { numeric: true }))
        .map((x) => `<option value="${App.esc(x.id)}">${App.esc(labelKeg(x))}</option>`).join("") : "";
      // No. SP berbeda di sub-kegiatan yang sama = kontrak tambahan / baru
      const ket = (c, i) => (kid === "_tanpa" ? `<select data-set-keg="${App.esc(c.id)}" style="max-width:320px"${TANPA ? "" : " disabled"}>${opsiKeg}</select><div class="kecil">📄 ${App.esc(String(c._sumber || "").replace(/^(Adendum )?SP /, ""))}</div>`
        : (i === 0 ? "SP awal" : `SP tambahan ke-${i + 1}`) + (c.noAdendum ? " · diadendum" : ""));
      const tb = sp.map((c, i) => `<tr class="baris-klik" data-sp="${App.esc(c.id)}" title="Klik untuk rincian item"><td class="tengah">${i + 1}</td>
          <td class="kecil">${App.esc(c.noSp || "-")}${c.noAdendum ? "<br>Adendum: " + App.esc(c.noAdendum) : ""}<div class="kecil">${ket(c, i)}</div></td><td>${App.esc(c.tglSp || "")}</td>
          <td>${App.esc(c.paket || "")}</td><td>${App.esc((petaPny[c.penyedia] || {}).nama || "")}</td><td class="angka">${(c.rincian || []).length || "-"}</td>
          <td class="angka">${c.noAdendum ? n(c.nilaiAwal) : ""}</td><td class="angka"><b>${n(c.nilai)}</b></td><td>${App.esc(c.status || "")}</td>
          ${bisaUbah ? `<td class="tak-cetak aksi" style="white-space:nowrap"><button class="tombol kecil-btn" data-ubah-sp="${App.esc(c.id)}">Ubah</button> <button class="tombol kecil-btn bahaya" data-hapus-sp="${App.esc(c.id)}">Hapus</button></td>` : ""}</tr>`).join("") ||
        `<tr><td colspan="${bisaUbah ? 10 : 9}" class="kosong">Belum ada SP e-Katalog untuk sub-kegiatan ini.${bisaUbah ? " Klik “＋ Tambah SP” atau impor PDF-nya." : ""}</td></tr>`;
      return `<section class="lembar-cetak" data-nama="SP per Sub-Kegiatan">
        <div class="ctk-judul">DAFTAR SURAT PESANAN E-KATALOG<br>TAHUN ANGGARAN ${T}</div>
        <table class="ctk-info"><tbody>
          <tr><td>Sub Kegiatan</td><td>: <b>${App.esc(labelKeg(k))}</b></td></tr>
          ${k ? `<tr><td>Pagu DPA / Perubahan</td><td>: Rp ${App.rp(k.paguMurni || 0)} / Rp ${App.rp(k.paguPerubahan || 0)}</td></tr>` : ""}
          ${pg ? `<tr><td>Nilai kontrak / Sisa pagu</td><td>: Rp ${App.rp(total)} / <b>Rp ${App.rp(pg - total)}</b> (${(total / pg * 100).toFixed(1).replace(".", ",")}%)</td></tr>` : ""}
        </tbody></table>
        ${TANPA ? `<div class="pita tak-cetak">Pilih sub-kegiatan tiap SP di bawah (kolom No. Surat Pesanan), lalu klik <button class="tombol utama kecil-btn" type="button" data-simpan-keg>💾 Simpan sub-kegiatan</button>. Lain kali beri nama file SP dengan kode sub-kegiatannya, atau unggah lewat tombol “⤒ Upload SP” di baris sub-kegiatan.</div>` : ""}
        <table class="ctk-tabel"><thead><tr><th>No</th><th>No. Surat Pesanan</th><th>Tanggal</th><th>Paket</th><th>Penyedia</th><th>Item</th><th>Nilai Awal (sebelum adendum)</th><th>Nilai (Rp)</th><th>Status</th>${bisaUbah ? '<th class="tak-cetak aksi"></th>' : ""}</tr></thead>
          <tbody>${tb}<tr class="ctk-tebal ctk-jumlah"><td></td><td colspan="6">JUMLAH</td><td class="angka">${n(total)}</td><td></td>${bisaUbah ? '<td class="tak-cetak aksi"></td>' : ""}</tr></tbody></table>
        ${kid !== "_tanpa" && sp.length > 1 ? `<p class="kecil">${sp.length} Surat Pesanan dengan nomor berbeda = kontrak awal + tambahan / baru; semuanya dijumlahkan terhadap pagu.</p>` : ""}</section>`;
    }

    // klik SP → jendela rincian barang/jasa (Admin: langsung tambah / ubah / hapus item, atau isi dari PDF SP)
    async function rincianSp(id) {
      const c = ekat.find((x) => x.id === id);
      if (!c) return;
      await App.muatSkrip("inti/rincian.js");
      const d = await App.rincianKontrak(c, {
        bisaUbah, namaPenyedia: (petaPny[c.penyedia] || {}).nama || "",
        tautan: { label: "Buka di menu Kontrak", href: "#/spj-kontrak" },
        tombol: bisaUbah ? [
          { label: "🗑 Hapus SP", kelas: "bahaya", aksi: async (tutup) => { if (await hapusSp(c)) tutup(); } },
          { label: "✎ Ubah data SP", aksi: (tutup) => { tutup(); formSp(c); } },
        ] : [],
      });
      if (d) App.segarkan();
    }
    /* ---------- Tambah / Ubah / Hapus SP (Admin) ---------- */
    async function hapusSp(c) {
      if (!confirm("Hapus Surat Pesanan ini?\n\n" + (c.noSp || "(tanpa nomor)") + " — " + (c.paket || "") + "\nNilai Rp " + App.rp(c.nilai || 0) +
        "\n\nData kontrak ini juga hilang dari menu Kontrak & Pencairan.")) return false;
      try { await App.db.hapus("kontrak", c.id); App.toast("SP dihapus."); App.segarkan(); return true; }
      catch (x) { App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin menghapus." : "Gagal menghapus: " + x.message, 6000); return false; }
    }

    async function formSp(c) {
      const baru = !c;
      c = c || { kegiatan: st.pilih && st.pilih !== "_tanpa" ? st.pilih : "", status: "Draf", rincian: [] };
      const pilKeg = await App.pilihSubKegiatan();
      const daftarPny = penyedia.slice().sort((a, b) => String(a.nama).localeCompare(String(b.nama), "id"));
      const STATUS = ["Draf", "Berkas lengkap", "Diajukan", "Sudah cair"];
      const labelK = (pilKeg.find((x) => x.nilai === c.kegiatan) || {}).label || "";
      const dlg = document.createElement("dialog");
      dlg.style.width = "min(960px, calc(100vw - 24px))";
      const barisItem = (x) => `<tr><td><input data-f="nama" value="${App.esc(x.nama || "")}" placeholder="Nama barang / jasa"></td>
        <td><input data-f="jumlah" inputmode="decimal" value="${x.jumlah != null && x.jumlah !== "" ? App.rp(x.jumlah) : ""}" style="text-align:right"></td>
        <td><input data-f="satuan" value="${App.esc(x.satuan || "")}"></td>
        <td><input data-f="harga" inputmode="decimal" value="${x.harga != null && x.harga !== "" ? App.rp(x.harga) : ""}" style="text-align:right"></td>
        <td class="angka sub">-</td><td><button class="tombol kecil-btn bahaya" type="button" data-hapus-item title="Hapus item">✕</button></td></tr>`;
      dlg.innerHTML = `<div class="dialog-kepala">${baru ? "＋ Tambah" : "✎ Ubah"} Surat Pesanan e-Katalog · TA ${App.esc(c.tahun || T)}</div>
        <div class="dialog-isi" style="max-height:72vh">
          <div class="isian"><label class="wajib" for="sp_paket">Nama paket</label><input id="sp_paket" value="${App.esc(c.paket || "")}" placeholder="Contoh: Belanja ATK Sekretariat"></div>
          <div class="isian"><label for="sp_keg">Sub-kegiatan</label><div class="pilih-cari"><input id="sp_keg" value="${App.esc(labelK)}" placeholder="🔍 Ketik kode atau nama untuk mencari…" autocomplete="off" spellcheck="false"><div class="pilih-cari-daftar" hidden></div></div></div>
          <div class="isian"><label for="sp_pny">Penyedia</label><input id="sp_pny" list="sp_pny_daftar" value="${App.esc((petaPny[c.penyedia] || {}).nama || "")}" placeholder="Pilih atau ketik nama penyedia baru">
            <datalist id="sp_pny_daftar">${daftarPny.map((p) => `<option value="${App.esc(p.nama)}">`).join("")}</datalist><div class="kecil">Nama yang belum ada otomatis ditambahkan ke menu Penyedia.</div></div>
          <div class="isian"><label for="sp_no">Nomor Surat Pesanan</label><input id="sp_no" value="${App.esc(c.noSp || "")}" placeholder="Contoh: EP-01KH…"></div>
          <div class="isian"><label for="sp_tgl">Tanggal SP</label><input id="sp_tgl" type="date" value="${App.esc(c.tglSp || "")}"></div>
          <div class="isian"><label for="sp_status">Status</label><select id="sp_status">${STATUS.map((s) => `<option${s === (c.status || "Draf") ? " selected" : ""}>${s}</option>`).join("")}</select></div>
          <div class="isian"><label>Rincian barang / jasa</label>
            <div class="tabel-bungkus"><table class="edit-item"><thead><tr><th>Barang / jasa</th><th style="width:90px">Jumlah</th><th style="width:90px">Satuan</th><th style="width:130px">Harga (Rp)</th><th class="angka" style="width:130px">Jumlah (Rp)</th><th></th></tr></thead>
              <tbody>${(c.rincian || []).map(barisItem).join("")}</tbody>
              <tfoot><tr class="total"><td colspan="4">Jumlah harga barang / jasa</td><td class="angka tot">0</td><td></td></tr></tfoot></table></div>
            <button class="tombol" type="button" data-tambah-item>＋ Tambah item</button></div>
          <div class="isian"><label class="wajib" for="sp_nilai">Nilai SP (Rp)</label><input id="sp_nilai" inputmode="decimal" value="${c.nilai ? App.rp(c.nilai) : ""}">
            <div class="kecil">Termasuk PPN / ongkos kirim bila ada. Dikosongkan = jumlah rincian. <a href="#" data-samakan>Samakan dengan jumlah rincian</a></div></div>
          <div class="isian"><label for="sp_ket">Keterangan</label><textarea id="sp_ket" rows="2">${App.esc(c.ket || "")}</textarea></div>
        </div>
        <div class="dialog-kaki"><button class="tombol" type="button" data-batal>Batal</button><button class="tombol utama" type="button" data-simpan>Simpan</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("close", () => dlg.remove());
      App.pasangCari(dlg.querySelector(".pilih-cari"), pilKeg);
      const tbody = dlg.querySelector(".edit-item tbody");
      const bacaItem = () => [...tbody.rows].map((tr) => {
        const g = (f) => tr.querySelector(`[data-f="${f}"]`).value.trim();
        return { nama: g("nama"), jumlah: App.angka(g("jumlah")) || 0, satuan: g("satuan"), harga: App.angka(g("harga")) || 0 };
      });
      const hitung = () => {
        let tot = 0;
        [...tbody.rows].forEach((tr, i) => { const x = bacaItem()[i]; const s = x.jumlah * x.harga; tot += s; tr.querySelector(".sub").textContent = s ? App.rp(s) : "-"; });
        dlg.querySelector(".tot").textContent = App.rp(tot);
        return tot;
      };
      tbody.oninput = hitung;
      tbody.onclick = (e) => { if (e.target.closest("[data-hapus-item]")) { e.target.closest("tr").remove(); hitung(); } };
      dlg.querySelector("[data-tambah-item]").onclick = () => { tbody.insertAdjacentHTML("beforeend", barisItem({})); tbody.lastElementChild.querySelector("input").focus(); };
      dlg.querySelector("[data-samakan]").onclick = (e) => { e.preventDefault(); dlg.querySelector("#sp_nilai").value = App.rp(hitung()); };
      dlg.querySelector("[data-batal]").onclick = () => dlg.close();
      hitung();
      dlg.querySelector("[data-simpan]").onclick = async (e) => {
        const v = (id) => dlg.querySelector("#" + id).value.trim();
        const paket = v("sp_paket");
        if (!paket) return App.toast("“Nama paket” wajib diisi.");
        const lk = v("sp_keg"), kg = pilKeg.find((x) => x.label === lk);
        if (lk && !kg) return App.toast("“Sub-kegiatan”: pilih dari daftar yang ada.");
        const items = bacaItem().filter((x) => x.nama || x.jumlah || x.harga);
        if (items.some((x) => !x.nama)) return App.toast("Ada item rincian tanpa nama barang / jasa.");
        const nilai = v("sp_nilai") ? App.angka(v("sp_nilai")) : items.reduce((s, x) => s + x.jumlah * x.harga, 0);
        if (!nilai) return App.toast("“Nilai SP” wajib diisi (atau isi rincian barangnya).");
        const noSp = v("sp_no");
        if (noSp && kontrakSemua.some((k) => k.id !== c.id && String(k.noSp || "").trim().toLowerCase() === noSp.toLowerCase()) &&
          !confirm("Nomor SP " + noSp + " sudah dipakai kontrak lain. Tetap simpan?")) return;
        e.target.disabled = true;
        try {
          let idPny = c.penyedia || "";
          const nmPny = v("sp_pny");
          if (!nmPny) idPny = "";
          else {
            const ada = penyedia.find((p) => String(p.nama).trim().toLowerCase() === nmPny.toLowerCase());
            if (ada) idPny = ada.id;
            else { idPny = "pny_m" + Date.now().toString(36); await App.db.simpan("penyedia", { id: idPny, nama: nmPny, _sumber: "Tambah SP e-Katalog" }); }
          }
          const d = Object.assign({}, baru ? {} : c, {
            id: c.id || "spm_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            tahun: c.tahun || T, metode: "e-Katalog",
            paket, kegiatan: kg ? kg.nilai : "", penyedia: idPny, noSp, tglSp: v("sp_tgl"),
            status: v("sp_status"), nilai, rincian: items, ket: v("sp_ket"),
          });
          if (baru) d.termin = "Tahap I";
          await App.db.simpan("kontrak", d);
          dlg.close();
          App.toast(baru ? "✅ SP ditambahkan." : "✅ SP diperbarui.");
          if (kg && st.pilih) st.pilih = kg.nilai;
          try { sessionStorage.setItem("kontrak_ekatalog", JSON.stringify(st)); } catch (x) {}
          await App.segarkan();
          if (baru && kg && items.length) App.muatSkrip("inti/rekening-sp.js").then(() => App.cocokkanSp([d])).catch((x) => console.error(x));   // sama seperti sesudah upload
        } catch (x) {
          e.target.disabled = false;
          App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin mengubah Kontrak." : "Gagal menyimpan: " + x.message, 6000);
        }
      };
      dlg.showModal();
      dlg.querySelector("#sp_paket").focus();
    }

    function gambar() {
      try { sessionStorage.setItem("kontrak_ekatalog", JSON.stringify(st)); } catch (e) {}
      el.querySelector(".wadah-cetak").innerHTML = st.pilih ? daftarSp(st.pilih) : ringkasan();
      el.querySelector("[data-kembali]").hidden = !st.pilih;
      const ti = el.querySelector("[data-impor]");
      if (ti) ti.textContent = st.pilih && st.pilih !== "_tanpa" ? "⤒ Upload SP untuk sub-kegiatan ini (PDF)" : "⤒ Upload SP (sub-kegiatan dari kode di nama file)";
      document.getElementById("kop-cetak").innerHTML = "";
    }

    el.innerHTML = `
      <style>@page { size: 330mm 215mm; margin: 8mm 10mm; }</style>
      <h1>Kontrak e-Katalog</h1>
      <p class="ket">Surat Pesanan e-Katalog per sub-kegiatan, dibandingkan dengan pagu DPA / DPA Perubahan. Klik sub-kegiatan untuk daftar SP, klik SP untuk rincian barang/jasanya.${bisaImpor ? " <b>Upload per sub-kegiatan:</b> klik “⤒ Upload SP” di baris sub-kegiatannya, lalu pilih file PDF SP-nya (boleh beberapa sekaligus, satu file = satu belanja/kontrak)." : ""}</p>
      <div class="tak-cetak">${App.pitaBidang()}</div>
      <div class="kartu tak-cetak"><div class="baris-alat">
        ${bisaImpor ? '<button class="tombol utama" type="button" data-impor>⤒ Upload SP</button><input type="file" accept=".pdf" multiple hidden data-file>' : ""}
        ${bisaUbah ? '<button class="tombol" data-tambah-sp>＋ Tambah SP</button>' : ""}
        <label class="centang-ringan"><input type="checkbox" class="s-semua"${st.semuaSub ? " checked" : ""}> Tampilkan semua sub-kegiatan</label>
        <button class="tombol" type="button" data-rek-sp title="Rekening belanja tiap barang di SP, mengikuti DPA sub-kegiatannya">🔗 Cocokkan SP – DPA</button>
        <button class="tombol" data-kembali hidden>← Kembali ke rekap</button>
        <button class="tombol" data-cetak>🖨 Cetak</button>
        <button class="tombol" type="button" data-pdf>⤓ PDF</button><button class="tombol" data-excel>⤓ Excel</button>
        <span class="kecil">${ekat.length} SP e-Katalog · TA ${T}</span>
      </div></div>
      <div class="wadah-cetak"></div>`;
    // upload SP: dari halaman satu sub-kegiatan / tombol di barisnya → semua file masuk ke sub-kegiatan itu
    let tujuanUpload = "";
    const f = el.querySelector("[data-file]");
    const upload = (kid) => { tujuanUpload = kid && kid !== "_tanpa" ? kid : ""; f.click(); };
    if (bisaImpor) {
      el.querySelector("[data-impor]").onclick = () => upload(st.pilih);
      // sesudah impor: barang SP dicocokkan ke DPA (rekeningnya ditetapkan), lalu disinkronkan ke Master Barang (seperti Pusat Upload)
      const sesudah = async (docs) => { App.db.lupakan(); await App.segarkan(); try { await App.muatSkrip("inti/rekening-sp.js"); await App.cocokkanSp(docs); App.segarkan(); } catch (e) { console.error(e); } };
      f.onchange = async () => { const fs = [...f.files]; f.value = ""; if (fs.length) await App.imporSp(fs, Object.assign(tujuanUpload ? { kegiatan: tujuanUpload } : {}, { sesudah })); };
    }
    // 🏷 rekening tiap barang SP: periksa & tetapkan (Admin), selain Admin hanya melihat
    const tRek = el.querySelector("[data-rek-sp]");
    tRek.onclick = async () => {
      await App.muatSkrip("inti/rekening-sp.js");
      if (await App.rekeningSp({ sub: st.pilih && st.pilih !== "_tanpa" ? st.pilih : "" })) App.segarkan();
    };
    App.muatSkrip("inti/persediaan.js").then(() => App.muatSkrip("inti/rekening-sp.js")).then(() => App.db.semua("barang").catch(() => [])).then((barang) => {
      const n = App.barisRekeningSp({ tahun: T, kontrak: kontrakSemua, petaKeg, barang }).filter((r) => r.status === "periksa" || r.status === "tidak").length;
      if (n) tRek.textContent = `🔗 Cocokkan SP – DPA (${n} perlu diperiksa)`;
    }).catch((x) => console.error(x));
    if (bisaUbah) el.querySelector("[data-tambah-sp]").onclick = () => formSp(null);
    el.querySelector(".s-semua").onchange = (e) => { st.semuaSub = e.target.checked; gambar(); };
    el.querySelector("[data-kembali]").onclick = () => { st.pilih = ""; gambar(); };
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-pdf]").onclick = () => App.unduh("pdf", el.querySelector(".wadah-cetak"));
    el.querySelector("[data-excel]").onclick = () => App.unduh("excel", el.querySelector(".wadah-cetak"));   // seperti cetakan
    el.querySelector(".wadah-cetak").onclick = async (e) => {
      if (e.target.closest("select")) return;   // pilihan sub-kegiatan SP tanpa sub-kegiatan
      if (e.target.closest("[data-simpan-keg]")) {
        const pilih = [...el.querySelectorAll("[data-set-keg]")].filter((s) => s.value);
        if (!pilih.length) return App.toast("Pilih dulu sub-kegiatan untuk minimal satu SP.", 5000);
        try {
          await App.db.simpanBanyak("kontrak", pilih.map((s) => Object.assign({}, ekat.find((x) => x.id === s.dataset.setKeg), { kegiatan: s.value })));
          App.db.lupakan("kontrak");
          App.toast(`✅ ${pilih.length} SP dipindahkan ke sub-kegiatannya.`, 5000);
          if (pilih.length === (perKeg._tanpa || []).length) st.pilih = "";
          try { sessionStorage.setItem("kontrak_ekatalog", JSON.stringify(st)); } catch (x) {}
          await App.segarkan();
          App.muatSkrip("inti/rekening-sp.js").then(() => App.cocokkanSp(pilih.map((s) => ({ id: s.dataset.setKeg })))).catch((x) => console.error(x));   // barang SP ikut ke sub-kegiatan barunya di Master Barang
        } catch (x) { App.toast("Gagal menyimpan: " + x.message, 6000); }
        return;
      }
      const up = e.target.closest("[data-upload-keg]");
      if (up) return upload(up.dataset.uploadKeg);
      const ub = e.target.closest("[data-ubah-sp]"), hp = e.target.closest("[data-hapus-sp]");
      if (ub) return formSp(ekat.find((x) => x.id === ub.dataset.ubahSp));
      if (hp) { const c = ekat.find((x) => x.id === hp.dataset.hapusSp); return c && hapusSp(c); }
      const sp = e.target.closest("[data-sp]");
      if (sp) return rincianSp(sp.dataset.sp);
      const tr = e.target.closest("[data-keg]");
      if (tr && !st.pilih) { st.pilih = tr.dataset.keg; gambar(); window.scrollTo(0, 0); }
    };
    if (st.pilih && st.pilih !== "_tanpa" && !petaKeg[st.pilih]) st.pilih = "";
    gambar();
  },
});
