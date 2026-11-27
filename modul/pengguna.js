/* Modul: Pengguna — Admin menambah akun (login NIP) dan mengatur perannya.
   Satu pengguna boleh punya beberapa peran (dicentang); haknya digabung. */
App.daftarModul({
  id: "pengguna",
  judul: "Pengguna",
  ikon: "👥",
  async tampil(el) {
    const K = App.K;
    const peranList = App.daftarPeran();

    // tabel penjelasan hak tiap peran, dibaca dari config.js
    const teksHak = (v) => (v === "semua" ? "Semua menu" : v && v.length ? v.join(", ") : "—");
    const ketPeran = (p) => {
      const d = K.peran[p] || {};
      if (d.tulis === "semua") return "Semua menu, termasuk Pengguna dan Cadangan";
      const t = d.tulis && d.tulis.length ? "Ubah: " + d.tulis.join(", ") : "Hanya lihat & cetak";
      const l = d.lihat && d.lihat.length && JSON.stringify(d.lihat) !== JSON.stringify(d.tulis) ? " · Lihat: " + teksHak(d.lihat) : "";
      return t + l;
    };
    const pilihanPeran = peranList.map((p) => ({ nilai: p, ket: ketPeran(p) }));
    const tabelPeran = `<div class="tabel-bungkus"><table><thead><tr><th>Peran</th><th>Boleh melihat &amp; mencetak</th><th>Boleh menambah / mengubah</th></tr></thead><tbody>` +
      peranList.map((p) => `<tr><td><b>${App.esc(p)}</b></td><td>${App.esc(teksHak(K.peran[p].lihat))}</td><td>${App.esc(teksHak(K.peran[p].tulis))}</td></tr>`).join("") +
      `</tbody></table></div><p class="kecil">Satu pengguna boleh dicentang <b>beberapa peran</b>, misalnya Operator SPJ + Operator Barang. Haknya digabung
      (peran ganda baru bisa menyimpan data setelah aturan Firebase diperbarui dengan isi file <i>aturan-firestore.txt</i>).
      Peran dapat ditambah atau diubah di config.js bagian <b>peran</b>.</p>`;

    if (App.mode !== "firebase") {
      el.innerHTML = `<h1>Pengguna</h1>
        <div class="pita">Menu ini aktif setelah aplikasi <b>online</b> (Firebase). Dalam mode coba, Anda bisa melihat tampilan tiap peran
        lewat pilihan <b>“Coba lihat sebagai”</b> di menu nama (kanan atas).</div>
        <div class="kartu"><h2>Peran yang tersedia</h2>${tabelPeran}</div>`;
      return;
    }

    const akun = App.akun;
    const saya = App.pengguna;
    // Bentuk penyimpanan peran: satu peran -> teks (cocok dengan aturan server versi lama),
    // beberapa peran -> daftar. Admin sudah mencakup semua, jadi cukup "Admin".
    const bentukPeran = (list) => (list.includes("Admin") ? "Admin" : list.length === 1 ? list[0] : list);

    async function gambar() {
      let daftar = [];
      try { daftar = await akun.daftarAnggota(); }
      catch (e) { el.querySelector(".wadah").innerHTML = '<div class="pita">Tidak bisa membaca daftar pengguna: ' + App.esc(App.pesanGalat(e)) + "</div>"; return; }
      const urutPeran = (a) => Math.min(...App.daftarPeranDari(a.peran).map((p) => { const i = peranList.indexOf(p); return i < 0 ? 99 : i; }), 99);
      daftar.sort((a, b) => (b.aktif === true) - (a.aktif === true) || urutPeran(a) - urutPeran(b) || String(a.nama).localeCompare(b.nama, "id"));
      el._daftar = daftar;
      el.querySelector(".wadah").innerHTML = `<div class="tabel-bungkus"><table><thead><tr><th>No</th><th>NIP</th><th>Nama</th><th>Jabatan</th><th>Peran</th><th>Status</th><th class="aksi"></th></tr></thead><tbody>` +
        daftar.map((a, i) => `<tr class="${a.aktif === true ? "" : "redup"}"><td>${i + 1}</td><td>${App.esc(a.nip)}</td><td>${App.esc(a.nama)}${a.uid === saya.uid ? " <span class='kecil'>(Anda)</span>" : ""}</td>
          <td>${App.esc(a.jabatan || "")}</td><td>${App.daftarPeranDari(a.peran).map((p) => `<span class="lencana">${App.esc(p)}</span>`).join(" ")}</td><td>${a.aktif === true ? "Aktif" : "Nonaktif"}</td>
          <td class="aksi"><button class="tombol kecil-btn" data-ubah="${App.esc(a.uid)}">Ubah</button></td></tr>`).join("") +
        `</tbody></table></div>`;
    }

    async function tambah() {
      const h = await App.formDialog("Tambah pengguna", [
        { id: "nip", label: "NIP (dipakai untuk login)", petunjuk: "Angka saja, tanpa spasi. Non-PNS boleh memakai nomor lain yang unik." },
        { id: "nama", label: "Nama lengkap & gelar" },
        { id: "jabatan", label: "Jabatan" },
        { id: "peran", label: "Peran (boleh centang lebih dari satu)", tipe: "centang", pilihan: pilihanPeran, nilai: [] },
        { id: "sandi", label: "Kata sandi awal (minimal 6 karakter)", tipe: "password", petunjuk: "Beritahukan ke pengguna, lalu minta ia menggantinya setelah masuk." },
      ], "Buat akun");
      if (!h) return;
      if (!App.nipSah(h.nip)) return App.toast("NIP tidak valid (angka/huruf tanpa spasi, 3–30 karakter).", 5000);
      if (!h.nama) return App.toast("Nama wajib diisi.");
      if (!h.peran.length) return App.toast("Centang minimal satu peran.", 5000);
      if (h.sandi.length < 6) return App.toast("Kata sandi minimal 6 karakter.");
      if ((el._daftar || []).some((a) => String(a.nip) === h.nip && a.aktif === true)) return App.toast("NIP ini sudah terdaftar dan aktif. Gunakan tombol Ubah.", 5000);
      App.toast("Membuat akun…", 8000);
      try {
        const uid = await akun.buatAkun(h.nip, h.sandi);
        await akun.simpanAnggota(uid, { nip: h.nip, nama: h.nama, jabatan: h.jabatan, peran: bentukPeran(h.peran), aktif: true, dibuat: new Date().toISOString(), dibuatOleh: saya.nama });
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
        { id: "peran", label: "Peran (boleh centang lebih dari satu)", tipe: "centang", pilihan: pilihanPeran, nilai: App.daftarPeranDari(a.peran) },
        { id: "aktif", label: "Status", tipe: "pilih", pilihan: ["Aktif", "Nonaktif"], nilai: a.aktif === true ? "Aktif" : "Nonaktif" },
      ]);
      if (!h) return;
      if (!h.peran.length) return App.toast("Centang minimal satu peran.", 5000);
      if (uid === saya.uid && (h.aktif !== "Aktif" || !App.adalahAdmin(h.peran)))
        return App.toast("Anda tidak bisa menonaktifkan atau melepas peran Admin dari akun Anda sendiri.", 6000);
      try {
        await akun.simpanAnggota(uid, { nama: h.nama, jabatan: h.jabatan, peran: bentukPeran(h.peran), aktif: h.aktif === "Aktif", diubah: new Date().toISOString(), diubahOleh: saya.nama });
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
