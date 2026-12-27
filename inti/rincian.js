/* Jendela RINCIAN KONTRAK (barang / jasa dalam satu kontrak / SP)
   App.rincianKontrak(kontrak, opsi) → Promise: data kontrak yang tersimpan, atau null bila ditutup tanpa simpan.
   opsi.bisaUbah     : true = tabel bisa diketik langsung (tambah / ubah / hapus item, isi dari PDF SP)
   opsi.namaPenyedia : teks penyedia untuk judul
   opsi.tombol       : [{ label, kelas, aksi(tutup) }] tombol tambahan di kiri bawah (mis. Hapus SP)
   opsi.tautan       : { label, href } tautan ke menu lain
   Dipakai di menu Kontrak e-Katalog dan Kontrak & Pencairan. */
(function () {
  App.rincianKontrak = (c, opsi) => new Promise((selesai) => {
    opsi = opsi || {};
    const bisa = !!opsi.bisaUbah;
    const bisaPdf = bisa && !!App.bacaSpPdf;
    let asal = (c.rincian || []).map((x) => Object.assign({}, x));   // simpan kolom lain (PPN, jumlah lama) saat diubah
    let dariPdf = null;
    let tersimpan = null;

    const dlg = document.createElement("dialog");
    dlg.style.width = "min(960px, calc(100vw - 24px))";
    const angkaTeks = (v) => (v != null && v !== "" ? App.rp(v) : "");

    const barisBaca = (x, i) => `<tr><td class="tengah">${i + 1}</td><td>${App.esc(x.nama || "")}</td>
      <td class="angka">${x.jumlahLama != null && x.jumlahLama !== x.jumlah ? `<s class="kecil">${App.rp(x.jumlahLama)}</s> ` : ""}${App.rp(x.jumlah || 0)}</td>
      <td>${App.esc(x.satuan || "")}</td><td class="angka">${App.rp(x.harga || 0)}</td><td class="angka">${App.rp((x.jumlah || 0) * (x.harga || 0))}</td><td class="kecil">${App.esc(x.ppn || "")}</td></tr>`;
    const barisUbah = (x, i) => `<tr data-asal="${i == null ? "" : i}"><td class="tengah no"></td>
      <td><input data-f="nama" value="${App.esc(x.nama || "")}" placeholder="Nama barang / jasa"></td>
      <td><input data-f="jumlah" inputmode="decimal" value="${angkaTeks(x.jumlah)}" style="text-align:right"></td>
      <td><input data-f="satuan" value="${App.esc(x.satuan || "")}" placeholder="pcs"></td>
      <td><input data-f="harga" inputmode="decimal" value="${angkaTeks(x.harga)}" style="text-align:right"></td>
      <td class="angka sub">-</td><td><button class="tombol kecil-btn bahaya" type="button" data-hapus-item title="Hapus item ini">✕</button></td></tr>`;

    dlg.innerHTML = `<div class="dialog-kepala">📦 Rincian — ${App.esc(c.paket || "Kontrak")}
        <div class="kecil">${App.esc(c.noSp || "(tanpa No. SP)")}${c.tglSp ? " · " + App.esc(c.tglSp) : ""}${opsi.namaPenyedia ? " · " + App.esc(opsi.namaPenyedia) : ""}</div></div>
      <div class="dialog-isi" style="max-height:70vh">
        ${bisa ? `<p class="kecil">Ketik langsung di tabel. <b>＋ Tambah item</b> untuk baris baru, <b>✕</b> untuk menghapus${bisaPdf ? ", atau <b>⤒ Isi dari PDF SP</b> untuk mengambil rinciannya dari file Surat Pesanan" : ""}. Klik <b>Simpan rincian</b> setelah selesai.</p><div class="pesan-pdf"></div>` : ""}
        <div class="tabel-bungkus"><table class="${bisa ? "edit-item" : ""}"><thead><tr><th style="width:40px">No</th><th>Barang / Jasa</th><th class="angka" style="width:95px">Jumlah</th><th style="width:95px">Satuan</th><th class="angka" style="width:130px">Harga (Rp)</th><th class="angka" style="width:130px">Jumlah (Rp)</th><th>${bisa ? "" : "PPN"}</th></tr></thead>
          <tbody>${bisa ? asal.map(barisUbah).join("") : asal.map(barisBaca).join("") || '<tr><td colspan="7" class="kosong">Belum ada rincian barang/jasa.</td></tr>'}</tbody>
          <tfoot><tr class="total"><td></td><td colspan="4">Jumlah harga barang / jasa</td><td class="angka tot">0</td><td></td></tr>
            <tr class="total"><td></td><td colspan="4">Nilai kontrak / SP (termasuk PPN / ongkos kirim bila ada)</td>
              <td class="angka">${bisa ? `<input class="nilai" inputmode="decimal" value="${angkaTeks(c.nilai)}" style="text-align:right;width:100%">` : App.rp(c.nilai || 0)}</td><td></td></tr>
            ${bisa ? '<tr><td></td><td colspan="6" class="kecil"><a href="#" data-samakan>Samakan nilai kontrak dengan jumlah rincian</a> <span class="selisih"></span></td></tr>' : ""}</tfoot></table></div>
      </div>
      <div class="dialog-kaki">
        ${(opsi.tombol || []).map((t, i) => `<button class="tombol ${t.kelas || ""}" type="button" data-tbl="${i}">${App.esc(t.label)}</button>`).join("")}
        ${bisa ? '<button class="tombol" type="button" data-tambah-item>＋ Tambah item</button>' : ""}
        ${bisaPdf ? '<button class="tombol" type="button" data-pdf>⤒ Isi dari PDF SP</button><input type="file" accept=".pdf" hidden data-file-pdf>' : ""}
        ${opsi.tautan ? `<a class="tombol" href="${App.esc(opsi.tautan.href)}" style="text-decoration:none" data-tautan>${App.esc(opsi.tautan.label)}</a>` : ""}
        <span style="flex:1"></span>
        <button class="tombol" type="button" data-tutup>← Kembali${bisa ? " (tanpa simpan)" : ""}</button>
        ${bisa ? '<button class="tombol utama" type="button" data-simpan>💾 Simpan rincian</button>' : ""}
      </div>`;
    document.body.appendChild(dlg);
    const tutup = () => dlg.close();
    dlg.addEventListener("close", () => { dlg.remove(); selesai(tersimpan); });
    dlg.querySelector("[data-tutup]").onclick = tutup;
    const ta = dlg.querySelector("[data-tautan]");
    if (ta) ta.onclick = tutup;
    (opsi.tombol || []).forEach((t, i) => (dlg.querySelector(`[data-tbl="${i}"]`).onclick = () => t.aksi(tutup)));

    const tbody = dlg.querySelector("tbody");
    const bacaItem = () => [...tbody.rows].filter((tr) => tr.querySelector("[data-f]")).map((tr) => {
      const g = (f) => tr.querySelector(`[data-f="${f}"]`).value.trim();
      const a = tr.dataset.asal !== "" ? asal[Number(tr.dataset.asal)] || {} : {};
      return Object.assign({}, a, { nama: g("nama"), jumlah: App.angka(g("jumlah")) || 0, satuan: g("satuan"), harga: App.angka(g("harga")) || 0 });
    });
    function hitung() {
      let tot = 0;
      if (bisa) {
        const it = bacaItem();
        [...tbody.rows].forEach((tr, i) => {
          if (!it[i]) return;
          const s = it[i].jumlah * it[i].harga; tot += s;
          tr.querySelector(".no").textContent = i + 1;
          tr.querySelector(".sub").textContent = s ? App.rp(s) : "-";
        });
        const nv = App.angka(dlg.querySelector(".nilai").value) || 0;
        dlg.querySelector(".selisih").textContent = nv && tot && nv !== tot ? `· selisih nilai kontrak − rincian: Rp ${App.rp(nv - tot)} (PPN / ongkos kirim?)` : "";
      } else tot = asal.reduce((s, x) => s + (x.jumlah || 0) * (x.harga || 0), 0);
      dlg.querySelector(".tot").textContent = App.rp(tot);
      return tot;
    }

    if (bisa) {
      tbody.oninput = hitung;
      dlg.querySelector(".nilai").oninput = hitung;
      tbody.onclick = (e) => { if (e.target.closest("[data-hapus-item]")) { e.target.closest("tr").remove(); hitung(); } };
      dlg.querySelector("[data-tambah-item]").onclick = () => {
        tbody.insertAdjacentHTML("beforeend", barisUbah({}, null));
        hitung();
        tbody.lastElementChild.querySelector("input").focus();
      };
      dlg.querySelector("[data-samakan]").onclick = (e) => { e.preventDefault(); dlg.querySelector(".nilai").value = App.rp(hitung()); hitung(); };
      if (!asal.length) dlg.querySelector("[data-tambah-item]").click();
    }

    if (bisaPdf) {
      const f = dlg.querySelector("[data-file-pdf]");
      const pesan = dlg.querySelector(".pesan-pdf");
      dlg.querySelector("[data-pdf]").onclick = () => f.click();
      f.onchange = async () => {
        const file = f.files[0]; f.value = "";
        if (!file) return;
        pesan.innerHTML = '<div class="pita">Membaca ' + App.esc(file.name) + "…</div>";
        try {
          const H = await App.bacaSpPdf(file);
          if (!H.item.length) throw new Error("Rincian barang tidak ditemukan di PDF ini.");
          if (H.noSp && c.noSp && H.noSp !== c.noSp &&
            !confirm("Nomor SP di PDF (" + H.noSp + ") berbeda dengan kontrak ini (" + c.noSp + ").\nTetap pakai rincian dari PDF ini?")) { pesan.innerHTML = ""; return; }
          if (bacaItem().some((x) => x.nama) && !confirm("Rincian yang ada di tabel diganti dengan " + H.item.length + " item dari PDF?")) { pesan.innerHTML = ""; return; }
          asal = H.item.map((x) => Object.assign({}, x));
          tbody.innerHTML = asal.map(barisUbah).join("");
          dlg.querySelector(".nilai").value = App.rp(H.total || 0);
          dariPdf = H;
          pesan.innerHTML = `<div class="pita">✅ ${H.item.length} item dari <b>${App.esc(file.name)}</b>${H.adendum ? " (Adendum " + App.esc(H.noAdendum || "") + ")" : ""} · nilai SP Rp ${App.rp(H.total || 0)}. Periksa lalu klik <b>Simpan rincian</b>.</div>`;
          hitung();
        } catch (x) {
          pesan.innerHTML = '<div class="pita">❌ ' + App.esc(x.message) + "</div>";
        }
      };
    }

    if (bisa) {
      dlg.querySelector("[data-simpan]").onclick = async (e) => {
        const items = bacaItem().filter((x) => x.nama || x.jumlah || x.harga);
        if (items.some((x) => !x.nama)) return App.toast("Ada item tanpa nama barang / jasa.");
        const tot = items.reduce((s, x) => s + x.jumlah * x.harga, 0);
        const nilai = App.angka(dlg.querySelector(".nilai").value) || tot;
        const d = Object.assign({}, c, { rincian: items, nilai });
        if (dariPdf) {
          if (!d.noSp && dariPdf.noSp) d.noSp = dariPdf.noSp;
          if (!d.tglSp && dariPdf.tanggal) d.tglSp = dariPdf.tanggal;
          if (dariPdf.adendum) { d.noAdendum = dariPdf.noAdendum || d.noAdendum; if (d.nilaiAwal == null && dariPdf.totalLama != null) d.nilaiAwal = dariPdf.totalLama; }
          d._sumberRincian = dariPdf.namaFile;
        }
        e.target.disabled = true;
        try {
          await App.db.simpan("kontrak", d);
          tersimpan = d;
          App.toast("✅ Rincian tersimpan (" + items.length + " item, nilai Rp " + App.rp(nilai) + ").");
          tutup();
        } catch (x) {
          e.target.disabled = false;
          App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin mengubah Kontrak." : "Gagal menyimpan: " + x.message, 6000);
        }
      };
    }
    hitung();
    dlg.showModal();
  });
})();
