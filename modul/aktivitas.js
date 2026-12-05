/* Modul: Catatan Aktivitas (khusus Admin) — jejak audit: siapa menambah / mengubah / menghapus / mengimpor
   data apa, di menu mana, dan kapan; juga masuk, keluar, keluar otomatis, dan ganti kata sandi.
   Catatan ditulis otomatis oleh inti aplikasi (App.db). Aturan server: catatan tidak bisa diubah atau dihapus. */
App.daftarModul({
  id: "aktivitas",
  judul: "Catatan Aktivitas",
  ikon: "🕵️",
  koleksi: [],   // sengaja kosong: tidak ikut cadangan / pulihkan
  async tampil(el) {
    const K = App.K;
    const tgl = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const kini = new Date();
    const st = { dari: tgl(new Date(kini.getTime() - 6 * 86400000)), sampai: tgl(kini), siapa: "", aksi: "", cari: "" };

    // nama menu dari id modul / koleksi
    const judulKoleksi = {};
    Object.values(App.modul).forEach((m) => (m.koleksi || []).forEach((k) => { if (!judulKoleksi[k]) judulKoleksi[k] = m.judul; }));
    Object.assign(judulKoleksi, { akun: "Akun / login", pengaturan: "Pengaturan", aktivitas: "Catatan Aktivitas" });
    const namaMenu = (r) => (App.modul[r.menu] || {}).judul || judulKoleksi[r.koleksi] || r.koleksi || "";
    const IKON = { Tambah: "➕", Ubah: "✏️", Hapus: "🗑", "Hapus banyak": "🗑", "Simpan banyak": "⤒", "Impor KIB": "⤒", "Pindah ruangan": "🚚", "Tetapkan pemegang": "🤝", "Pengembalian": "↩️", Masuk: "🔓", Keluar: "🔒", "Keluar otomatis": "⏳", "Ganti kata sandi": "🔑" };

    el.innerHTML = `
      <h1>Catatan Aktivitas</h1>
      <p class="ket">Jejak setiap perubahan data: <b>siapa</b>, <b>kapan</b>, <b>di menu apa</b>, dan <b>data apa</b> — juga masuk/keluar dan ganti kata sandi.
        Catatan dibuat otomatis dan <b>tidak bisa diubah atau dihapus</b> oleh siapa pun (termasuk Admin), sehingga bisa dipakai saat pemeriksaan.</p>
      <div class="kartu"><div class="baris-alat">
        <label class="kecil">Dari <input type="date" data-k="dari" value="${st.dari}"></label>
        <label class="kecil">s.d. <input type="date" data-k="sampai" value="${st.sampai}"></label>
        <select data-k="siapa"><option value="">Semua pengguna</option></select>
        <select data-k="aksi"><option value="">Semua aksi</option>${Object.keys(IKON).map((a) => `<option>${App.esc(a)}</option>`).join("")}</select>
        <input type="search" data-k="cari" placeholder="Cari data / menu…">
        <button class="tombol" data-cetak>🖨 Cetak</button>
        <button class="tombol" data-excel>⤓ Excel</button>
        <span class="kecil dorong hitung"></span>
      </div><div class="wadah"><p class="kecil">Memuat…</p></div></div>`;

    let semua = [];
    try { semua = await App.db.aktivitas(); }
    catch (e) {
      el.querySelector(".wadah").innerHTML = `<div class="pita">Catatan aktivitas belum bisa dibaca (${App.esc(e.message)}). Pastikan aturan Firestore terbaru (isi file <b>aturan-firestore.txt</b>) sudah ditempel di Firebase Console → Firestore → Rules.</div>`;
      return;
    }
    semua.sort((a, b) => String(b.waktu).localeCompare(String(a.waktu)));
    const orang = [...new Set(semua.map((r) => r.nama + (r.nip ? " (" + r.nip + ")" : "")))].sort();
    el.querySelector('[data-k="siapa"]').insertAdjacentHTML("beforeend", orang.map((o) => `<option>${App.esc(o)}</option>`).join(""));

    let tampil = [];
    function saring() {
      const kata = st.cari.toLowerCase().split(/\s+/).filter(Boolean);
      return semua.filter((r) => {
        const t = String(r.waktu || "");
        const lokal = t ? tgl(new Date(t)) : "";
        if (st.dari && lokal < st.dari) return false;
        if (st.sampai && lokal > st.sampai) return false;
        if (st.siapa && r.nama + (r.nip ? " (" + r.nip + ")" : "") !== st.siapa) return false;
        if (st.aksi && r.aksi !== st.aksi) return false;
        if (kata.length) { const s = (namaMenu(r) + " " + r.ket + " " + r.nama + " " + r.aksi).toLowerCase(); if (!kata.every((w) => s.includes(w))) return false; }
        return true;
      });
    }
    function gambar() {
      tampil = saring();
      const MAKS = 1500;
      const baris = tampil.slice(0, MAKS).map((r, i) => `<tr><td>${i + 1}</td><td style="white-space:nowrap">${App.esc(App.waktu(r.waktu))}</td>
        <td>${App.esc(r.nama)}${r.nip ? `<br><span class="kecil">NIP ${App.esc(r.nip)}</span>` : ""}</td>
        <td style="white-space:nowrap">${IKON[r.aksi] || "•"} ${App.esc(r.aksi)}</td><td>${App.esc(namaMenu(r))}</td>
        <td>${App.esc(r.ket || "")}${r.jumlah > 1 ? ` <span class="lencana">${App.rp(r.jumlah)} baris</span>` : ""}</td></tr>`).join("");
      el.querySelector(".wadah").innerHTML = `<div class="tabel-bungkus"><table><thead><tr><th>No</th><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Menu</th><th>Data</th></tr></thead>
        <tbody>${baris || '<tr><td colspan="6" class="kosong">Tidak ada catatan pada rentang ini.</td></tr>'}</tbody></table></div>
        ${tampil.length > MAKS ? `<p class="kecil">Menampilkan ${MAKS} dari ${App.rp(tampil.length)} catatan — persempit tanggal atau gunakan Excel untuk semuanya.</p>` : ""}`;
      el.querySelector(".hitung").textContent = App.rp(tampil.length) + " catatan";
    }
    el.querySelectorAll("[data-k]").forEach((x) => (x.oninput = x.onchange = () => { st[x.dataset.k] = x.value; gambar(); }));
    el.querySelector("[data-cetak]").onclick = () => window.print();
    el.querySelector("[data-excel]").onclick = () => App.keExcel(`Catatan Aktivitas ${K.namaAplikasi} ${st.dari} sd ${st.sampai}.xlsx`, [{
      nama: "Catatan Aktivitas",
      baris: [["No", "Waktu", "Nama", "NIP", "Aksi", "Menu", "Data", "Jumlah baris"]].concat(tampil.map((r, i) => [i + 1, App.waktu(r.waktu), r.nama, r.nip, r.aksi, namaMenu(r), r.ket || "", r.jumlah || 1])),
      lebar: [5, 20, 28, 20, 16, 26, 70, 10],
    }]).catch((e) => App.toast("Gagal ekspor: " + e.message, 6000));
    gambar();
  },
});
