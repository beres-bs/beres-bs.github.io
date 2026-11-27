/* Modul: Pengguna — Admin menambah akun (login NIP) dan mengatur perannya */
App.daftarModul({
  id: "pengguna",
  judul: "Pengguna",
  ikon: "👥",
  async tampil(el) {
    const K = App.K;
    const peranList = App.daftarPeran();

    // tabel penjelasan hak tiap peran, dibaca dari config.js
    const teksHak = (v) => (v === "semua" ? "Semua menu" : v && v.length ? v.join(", ") : "—");
    const tabelPeran = `<div class="tabel-bungkus"><table><thead><tr><th>Peran</th><th>Boleh melihat &amp; mencetak</th><th>Boleh menambah / mengubah</th></tr></thead><tbody>` +
      peranList.map((p) => `<tr><td><b>${App.esc(p)}</b></td><td>${App.esc(teksHak(K.peran[p].lihat))}</td><td>${App.esc(teksHak(K.peran[p].tulis))}</td></tr>`).join("") +
      `</tbody></table></div><p class="kecil">Peran dapat ditambah atau diubah di config.js bagian <b>peran</b>.</p>`;

    if (App.mode !== "firebase") {
      el.innerHTML = `<h1>Pengguna</h1>
        <div class="pita">Menu ini aktif setelah aplikasi <b>online</b> (Firebase). Dalam mode coba, Anda bisa melihat tampilan tiap peran
        lewat pilihan <b>“Coba lihat sebagai”</b> di kiri bawah.</div>
        <div class="kartu"><h2>Peran yang tersedia</h2>${tabelPeran}</div>
        <div class="kartu"><h2>Cara kerja login</h2>
          <ol class="kecil" style="line-height:1.7;margin:0;padding-left:18px">
            <li>Saat pertama online, Anda membuat akun <b>Admin pertama</b> dengan NIP Anda.</li>
            <li>Admin menambah pengguna di menu ini: NIP, nama, peran, dan kata sandi awal.</li>
            <li>Pengguna masuk dengan <b>NIP + kata sandi</b>, lalu sebaiknya mengganti kata sandinya sendiri (kiri bawah → Ganti kata sandi).</li>
            <li>Pegawai pindah tugas cukup <b>dinonaktifkan</b>, sehingga riwayat data yang pernah diisinya tetap tercatat.</li>
          </ol></div>`;
      return;
    }

    const akun = App.akun;
    const saya = App.pengguna;

    async function gambar() {
      let daftar = [];
      try { daftar = await akun.daftarAnggota(); }
      catch (e) { el.querySelector(".wadah").innerHTML = '<div class="pita">Tidak bisa membaca daftar pengguna: ' + App.esc(App.pesanGalat(e)) + "</div>"; return; }
      daftar.sort((a, b) => (b.aktif === true) - (a.aktif === true) || peranList.indexOf(a.peran) - peranList.indexOf(b.peran) || String(a.nama).localeCompare(b.nama, "id"));
      el._daftar = daftar;
      el.querySelector(".wadah").innerHTML = `<div class="tabel-bungkus"><table><thead><tr><th>No</th><th>NIP</th><th>Nama</th><th>Jabatan</th><th>Peran</th><th>Status</th><th class="aksi"></th></tr></thead><tbody>` +
        daftar.map((a, i) => `<tr class="${a.aktif === true ? "" : "redup"}"><td>${i + 1}</td><td>${App.esc(a.nip)}</td><td>${App.esc(a.nama)}${a.uid === saya.uid ? " <span class='kecil'>(Anda)</span>" : ""}</td>
          <td>${App.esc(a.jabatan || "")}</td><td>${App.esc(a.peran)}</td><td>${a.aktif === true ? "Aktif" : "Nonaktif"}</td>
          <td class="aksi"><button class="tombol kecil-btn" data-ubah="${App.esc(a.uid)}">Ubah</button></td></tr>`).join("") +
        `</tbody></table></div>`;
    }

    async function tambah() {
      const h = await App.formDialog("Tambah pengguna", [
        { id: "nip", label: "NIP (dipakai untuk login)", petunjuk: "Angka saja, tanpa spasi. Non-PNS boleh memakai nomor lain yang unik." },
        { id: "nama", label: "Nama lengkap & gelar" },
        { id: "jabatan", label: "Jabatan" },
        { id: "peran", label: "Peran", tipe: "pilih", pilihan: peranList, nilai: peranList.includes("Operator SPJ") ? "Operator SPJ" : peranList[0] },
        { id: "sandi", label: "Kata sandi awal (minimal 6 karakter)", tipe: "password", petunjuk: "Beritahukan ke pengguna, lalu minta ia menggantinya setelah masuk." },
      ], "Buat akun");
      if (!h) return;
      if (!App.nipSah(h.nip)) return App.toast("NIP tidak valid (angka/huruf tanpa spasi, 3–30 karakter).", 5000);
      if (!h.nama) return App.toast("Nama wajib diisi.");
      if (h.sandi.length < 6) return App.toast("Kata sandi minimal 6 karakter.");
      if ((el._daftar || []).some((a) => String(a.nip) === h.nip && a.aktif === true)) return App.toast("NIP ini sudah terdaftar dan aktif. Gunakan tombol Ubah.", 5000);
      App.toast("Membuat akun…", 8000);
      try {
        const uid = await akun.buatAkun(h.nip, h.sandi);
        await akun.simpanAnggota(uid, { nip: h.nip, nama: h.nama, jabatan: h.jabatan, peran: h.peran, aktif: true, dibuat: new Date().toISOString(), dibuatOleh: saya.nama });
        App.toast("Akun " + h.nama + " dibuat. Login: NIP " + h.nip, 6000);
        gambar();
      } catch (e) {
        App.toast(e.code === "auth/email-already-in-use"
          ? "NIP ini sudah punya akun login. Bila akunnya pernah dihapus dari daftar, hapus juga di Firebase Console → Authentication, lalu buat ulang."
          : "Gagal membuat akun: " + App.pesanGalat(e), 9000);
      }
    }

    async function ubah(uid) {
      const a = (el._daftar || []).find((x) => x.uid === uid);
      if (!a) return;
      const h = await App.formDialog("Ubah pengguna", [
        { id: "info", label: "NIP", tipe: "info", nilai: App.esc(a.nip) + " (NIP tidak bisa diubah)" },
        { id: "nama", label: "Nama lengkap & gelar", nilai: a.nama },
        { id: "jabatan", label: "Jabatan", nilai: a.jabatan },
        { id: "peran", label: "Peran", tipe: "pilih", pilihan: peranList, nilai: a.peran },
        { id: "aktif", label: "Status", tipe: "pilih", pilihan: ["Aktif", "Nonaktif"], nilai: a.aktif === true ? "Aktif" : "Nonaktif" },
      ]);
      if (!h) return;
      if (uid === saya.uid && (h.aktif !== "Aktif" || K.peran[h.peran].tulis !== "semua"))
        return App.toast("Anda tidak bisa menonaktifkan atau menurunkan peran akun Anda sendiri.", 6000);
      try {
        await akun.simpanAnggota(uid, { nama: h.nama, jabatan: h.jabatan, peran: h.peran, aktif: h.aktif === "Aktif", diubah: new Date().toISOString(), diubahOleh: saya.nama });
        App.toast("Tersimpan.");
        gambar();
      } catch (e) { App.toast("Gagal menyimpan: " + App.pesanGalat(e), 6000); }
    }

    el.innerHTML = `<h1>Pengguna</h1>
      <p class="ket">Akun yang boleh masuk ke ${App.esc(K.namaAplikasi)}. Pengguna masuk dengan NIP dan kata sandi.</p>
      <div class="kartu"><div class="baris-alat"><button class="tombol utama" data-tambah>+ Tambah pengguna</button></div><div class="wadah"><p class="kecil">Memuat…</p></div></div>
      <div class="kartu"><h2>Peran yang tersedia</h2>${tabelPeran}</div>
      <div class="kartu"><h2>Pengguna lupa kata sandi?</h2>
        <ol class="kecil" style="line-height:1.7;margin:0;padding-left:18px">
          <li>Buka <b>console.firebase.google.com</b> → proyek ini → <b>Authentication → Users</b>.</li>
          <li>Cari <b>NIP@${App.esc(K.domainLogin || "")}</b>, klik ⋮ → <b>Delete account</b>.</li>
          <li>Di menu ini, <b>Ubah</b> pengguna lama menjadi Nonaktif, lalu <b>Tambah pengguna</b> lagi dengan NIP yang sama dan kata sandi baru.</li>
        </ol></div>`;
    el.querySelector("[data-tambah]").onclick = tambah;
    el.querySelector(".wadah").onclick = (e) => { const u = e.target.getAttribute("data-ubah"); if (u) ubah(u); };
    gambar();
  },
});
