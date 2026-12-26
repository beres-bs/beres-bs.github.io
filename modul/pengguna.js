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
    const teksHak = (v) => (v === "semua" ? "Semua menu" : v && v.length ? v.map((x) => (App.modul[x] ? App.modul[x].judul : x)).join(", ") : "—");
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
    // Pembagian kerja per bidang: kosong = semua bidang
    const pilihanBidang = (K.bidang || []).filter((b) => b !== "Lainnya");
    const teksBidang = (b) => { const l = App.daftarPeranDari(b).map(App.namaBidang); return l.length ? l : null; };
    // akun peran Penyedia dihubungkan ke satu data di menu Penyedia → hanya melihat kontrak perusahaannya
    const daftarPny = (await App.db.semua("penyedia").catch(() => [])).sort((a, b) => String(a.nama).localeCompare(b.nama, "id"));
    const namaPny = (id) => (daftarPny.find((p) => p.id === id) || {}).nama || "";
    const isianPny = (nilai) => ({ id: "penyedia", label: "Perusahaan (khusus peran Penyedia)", tipe: "pilih", nilai: nilai || "",
      pilihan: [{ nilai: "", label: "— bukan akun penyedia —" }].concat(daftarPny.map((p) => ({ nilai: p.id, label: p.nama + (p.npwp ? " · NPWP " + p.npwp : "") }))) });
    // akun per SUB-KEGIATAN (mis. staf di bawah PPTK): centang sub-kegiatan yang dikerjakan (disimpan per kode, berlaku lintas tahun)
    const daftarSub = (await App.db.semua("kegiatan").catch(() => [])).filter((k) => k.kode && (k.tahun == null || k.tahun == K.tahun))
      .sort((a, b) => String(a.kode).localeCompare(String(b.kode), "id", { numeric: true }));
    const pilihanSub = daftarSub.map((k) => ({ nilai: k.kode, ket: k.nama }));
    const isianSub = (nilai) => ({ id: "subKegiatan", label: "Sub-kegiatan yang dikerjakan — kosongkan bila akun mengerjakan seluruh bidangnya (akun bidang / PPTK)", tipe: "centang", pilihan: pilihanSub, nilai: nilai || [] });
    // PPTK atasan (untuk monitoring per akun). Pilihan: akun login berperan PPTK, ATAU akun yang NIP-nya
    // terdaftar sebagai PPTK di menu Penandatangan. Saat sub-kegiatan dicentang, PPTK-nya dicari otomatis dari Penandatangan.
    const semuaTtd = await App.db.semua("penandatangan").catch(() => []);
    const ttdPptk = App.versiPada(semuaTtd).filter((p) => p.peran === "PPTK" && p.aktif !== "Tidak aktif");
    const nipBersih = (n) => String(n || "").replace(/\D/g, "");
    const nipPptk = new Set(ttdPptk.map((p) => nipBersih(p.nip)).filter(Boolean));
    const akunPptk = (uidSendiri) => (el._daftar || []).filter((a) => a.uid !== uidSendiri && a.aktif === true &&
      (App.daftarPeranDari(a.peran).includes("PPTK") || nipPptk.has(nipBersih(a.nip))));
    const isianAtasan = (nilai, uidSendiri) => ({ id: "atasan", label: "PPTK atasan (opsional — untuk monitoring akun staf per sub-kegiatan)", tipe: "pilih", nilai: nilai || "",
      pilihan: [{ nilai: "", label: "— tidak ada —" }].concat(akunPptk(uidSendiri).map((a) => ({ nilai: a.uid, label: a.nama + " (NIP " + a.nip + ")" }))) });
    // PPTK (dari Penandatangan) untuk sub-kegiatan yang dicentang
    const pptkUntukKode = (kode) => {
      const k = daftarSub.find((x) => String(x.kode) === String(kode));
      return ttdPptk.find((p) => App.daftarPeranDari(p.kegiatan).map(String).includes(String(kode))) ||
        (k ? App.pptkDari(k.id, { penandatangan: ttdPptk, kegiatan: daftarSub, kontrak: [] }) : null);
    };
    // dipasang pada form Tambah/Ubah: centang sub-kegiatan → PPTK atasan terisi otomatis bila PPTK itu punya akun
    const pasangPptkOtomatis = (uidSendiri) => (dlg) => {
      const grup = dlg.querySelector("#fd_subKegiatan"), sel = dlg.querySelector("#fd_atasan");
      if (!grup || !sel) return;
      const info = document.createElement("div");
      info.className = "kecil pita";
      info.style.marginTop = "4px";
      sel.insertAdjacentElement("afterend", info);
      let otomatis = !sel.value;
      sel.addEventListener("change", () => (otomatis = false));
      const perbarui = () => {
        const kode = [...grup.querySelectorAll("input:checked")].map((x) => x.value);
        if (!kode.length) { info.hidden = true; return; }
        const temu = {};
        kode.forEach((kd) => { const p = pptkUntukKode(kd); const kunci = p ? p.id : "_"; (temu[kunci] = temu[kunci] || { p, kode: [] }).kode.push(kd); });
        const baris = Object.values(temu).map(({ p, kode: ks }) => {
          if (!p) return "⚠ " + ks.map(App.esc).join(", ") + ": PPTK belum diatur di menu <b>Penandatangan</b>.";
          const ak = akunPptk(uidSendiri).find((a) => nipBersih(a.nip) && nipBersih(a.nip) === nipBersih(p.nip));
          return "👤 <b>" + App.esc(p.nama) + "</b> — PPTK " + ks.map(App.esc).join(", ") + (ak ? "" : ' <span class="kecil">(belum punya akun login — tidak masalah, dokumen tetap memakai PPTK dari Penandatangan)</span>');
        });
        info.hidden = false;
        info.innerHTML = "<b>PPTK dari menu Penandatangan (otomatis):</b><br>" + baris.join("<br>");
        const daftarP = Object.values(temu).filter((t) => t.p);
        if (otomatis && daftarP.length === 1) {
          const ak = akunPptk(uidSendiri).find((a) => nipBersih(a.nip) && nipBersih(a.nip) === nipBersih(daftarP[0].p.nip));
          sel.value = ak ? ak.uid : "";
        }
      };
      grup.addEventListener("change", perbarui);
      perbarui();
    };
    const namaAkun = (uid) => ((el._daftar || []).find((a) => a.uid === uid) || {}).nama || "";
    const cakupan = (a) => {
      const pr = App.daftarPeranDari(a.peran);
      if (pr.includes("Penyedia")) return "🏪 " + App.esc(namaPny(a.penyedia) || "(perusahaan belum dipilih)");
      if (App.adalahAdmin(pr)) return "Semua";
      const sub = App.daftarPeranDari(a.subKegiatan).filter(Boolean);
      const atas = a.atasan ? '<div class="kecil">di bawah PPTK: ' + App.esc(namaAkun(a.atasan) || "-") + "</div>" : "";
      if (sub.length) return "<b>" + sub.length + " sub-kegiatan</b><br>" + sub.map((x) => App.esc(x)).join("<br>") + atas;
      return (teksBidang(a.bidang) ? teksBidang(a.bidang).map(App.esc).join("<br>") : "Semua bidang") + atas;
    };
    const cekPny = (h) => {
      if (h.peran.includes("Penyedia") && !h.peran.includes("Admin") && !h.penyedia) { App.toast("Peran Penyedia: pilih perusahaannya (data di menu Penyedia).", 6000); return false; }
      if (h.peran.includes("Penyedia") && h.peran.length > 1) { App.toast("Peran Penyedia sebaiknya tidak digabung dengan peran lain (akun penyedia hanya melihat datanya sendiri).", 6000); return false; }
      return true;
    };

    // URUTAN DAFTAR: bisa beberapa tingkat (Urut 1, lalu 2, lalu 3), tersimpan di browser.
    const urutPeran = (a) => Math.min(...App.daftarPeranDari(a.peran).map((p) => { const i = peranList.indexOf(p); return i < 0 ? 99 : i; }), 99);
    const teksBid = (a) => { const s = App.daftarPeranDari(a.subKegiatan).filter(Boolean); return s.length ? "~" + s[0] : (teksBidang(a.bidang) || ["~~semua"]).join(", "); };
    const KUNCI_URUT = {
      status: { label: "Status (aktif dulu)", f: (a, b) => (b.aktif === true) - (a.aktif === true) },
      peran: { label: "Peran (urutan peran)", f: (a, b) => urutPeran(a) - urutPeran(b) },
      nama: { label: "Nama (A–Z)", f: (a, b) => String(a.nama || "").localeCompare(String(b.nama || ""), "id") },
      nip: { label: "NIP", f: (a, b) => String(a.nip || "").localeCompare(String(b.nip || ""), "id", { numeric: true }) },
      jabatan: { label: "Jabatan (A–Z)", f: (a, b) => String(a.jabatan || "").localeCompare(String(b.jabatan || ""), "id") },
      cakupan: { label: "Bidang / sub-kegiatan", f: (a, b) => teksBid(a).localeCompare(teksBid(b), "id", { numeric: true }) },
    };
    const URUT_AWAL = ["status", "peran", "nama"];
    let urutan;
    try { urutan = JSON.parse(localStorage.getItem("beres_urut_pengguna") || "null"); } catch (e) { urutan = null; }
    if (!Array.isArray(urutan) || urutan.length !== 3) urutan = URUT_AWAL.slice();
    const pilihUrut = (i) => `<label class="kecil">${i === 0 ? "Urutkan menurut" : "lalu"} <select data-urut="${i}">` +
      (i ? '<option value="">—</option>' : "") +
      Object.entries(KUNCI_URUT).map(([k, v]) => `<option value="${k}"${urutan[i] === k ? " selected" : ""}>${v.label}</option>`).join("") + "</select></label>";

    async function gambar() {
      let daftar = [];
      try { daftar = await akun.daftarAnggota(); }
      catch (e) { el.querySelector(".wadah").innerHTML = '<div class="pita">Tidak bisa membaca daftar pengguna: ' + App.esc(App.pesanGalat(e)) + "</div>"; return; }
      el._daftar = daftar;
      tampilkan();
    }
    function tampilkan() {
      const daftar = (el._daftar || []).slice();
      daftar.sort((a, b) => { for (const k of urutan) { const r = k && KUNCI_URUT[k] ? KUNCI_URUT[k].f(a, b) : 0; if (r) return r; } return 0; });
      const urutkanPeran = (p) => App.daftarPeranDari(p).slice().sort((x, y) => (peranList.indexOf(x) + 1 || 99) - (peranList.indexOf(y) + 1 || 99));
      el.querySelector(".wadah").innerHTML = `<div class="baris-alat" style="gap:8px;flex-wrap:wrap;margin-bottom:6px">${[0, 1, 2].map(pilihUrut).join(" ")}
          <button class="tombol kecil-btn" type="button" data-urut-awal title="Kembali ke urutan bawaan: Status → Peran → Nama">↺ Bawaan</button></div>
        <div class="tabel-bungkus"><table><thead><tr><th>No</th><th>NIP</th><th>Nama</th><th>Jabatan</th><th>Peran</th><th>Cakupan (bidang / sub-kegiatan)</th><th>Status</th><th class="aksi"></th></tr></thead><tbody>` +
        daftar.map((a, i) => `<tr class="${a.aktif === true ? "" : "redup"}"><td>${i + 1}</td><td>${App.esc(a.nip)}</td><td>${App.esc(a.nama)}${a.uid === saya.uid ? " <span class='kecil'>(Anda)</span>" : ""}</td>
          <td>${App.esc(a.jabatan || "")}</td><td>${urutkanPeran(a.peran).map((p) => `<span class="lencana">${App.esc(p)}</span>`).join(" ")}</td>
          <td class="kecil">${cakupan(a)}</td><td>${a.aktif === true ? "Aktif" : "Nonaktif"}</td>
          <td class="aksi"><button class="tombol kecil-btn" data-ubah="${App.esc(a.uid)}">Ubah</button>
            ${a.uid === saya.uid ? "" : `<button class="tombol kecil-btn" data-sandi="${App.esc(a.uid)}">🔑 Kata sandi</button> <button class="tombol kecil-btn bahaya" data-hapus="${App.esc(a.uid)}">🗑 Hapus</button>`}</td></tr>`).join("") +
        `</tbody></table></div>`;
    }

    async function tambah() {
      const pgAktif = await App.pegawaiBertugas();
      const h = await App.formDialog("Tambah pengguna", [
        { id: "nip", label: "NIP (dipakai untuk login)", petunjuk: "Angka saja, tanpa spasi. Non-PNS boleh memakai nomor lain yang unik — untuk Penyedia misalnya NPWP (angkanya saja)." },
        { id: "nama", label: "Nama lengkap & gelar" },
        { id: "jabatan", label: "Jabatan" },
        { id: "peran", label: "Peran (boleh centang lebih dari satu)", tipe: "centang", pilihan: pilihanPeran, nilai: [] },
        { id: "bidang", label: "Bidang — kosongkan bila boleh mengerjakan semua bidang", tipe: "centang", pilihan: pilihanBidang, nilai: [] },
        isianSub([]),
        isianAtasan("", null),
        isianPny(""),
        { id: "sandi", label: "Kata sandi awal — KOSONGKAN agar sama dengan NIP", tipe: "password", nilai: "", petunjuk: "Bila dikosongkan, kata sandi awal = NIP. Pengguna WAJIB menggantinya saat pertama masuk. Boleh juga diisi kata sandi lain (minimal 8 karakter)." },
      ], "Buat akun", { saatBuka: (dlg) => { pasangPptkOtomatis(null)(dlg); if (pgAktif.length) App.pasangPilihPegawai(dlg, { pegawai: pgAktif, peta: { fd_nip: (p) => String(p.nip || "").replace(/\D/g, ""), fd_nama: (p) => p.nama, fd_jabatan: (p) => p.jabatan }, kunci: ["fd_nip", "fd_nama"] }); } });
      if (!h) return;
      h.nip = String(h.nip || "").trim();
      if (!h.sandi) h.sandi = h.nip;
      if (!App.nipSah(h.nip)) return App.toast("NIP tidak valid (angka/huruf tanpa spasi, 3–30 karakter).", 5000);
      if (!h.nama) return App.toast("Nama wajib diisi.");
      if (!h.peran.length) return App.toast("Centang minimal satu peran.", 5000);
      if (!cekPny(h)) return;
      const salahSandi = sandiAwalBoleh(h.sandi, h.nip);
      if (salahSandi) return App.toast(salahSandi, 6000);
      if ((el._daftar || []).some((a) => String(a.nip) === h.nip && a.aktif === true)) return App.toast("NIP ini sudah terdaftar dan aktif. Gunakan tombol Ubah.", 5000);
      App.toast("Membuat akun…", 8000);
      try {
        const uid = await akun.buatAkun(h.nip, h.sandi);
        await akun.simpanAnggota(uid, { nip: h.nip, nama: h.nama, jabatan: h.jabatan, peran: bentukPeran(h.peran), bidang: h.bidang, subKegiatan: h.subKegiatan || [], atasan: h.atasan || "", penyedia: h.peran.includes("Penyedia") ? h.penyedia : "", aktif: true, dibuat: new Date().toISOString(), dibuatOleh: saya.nama });
        await gambar();
        tampilkanSandi("Akun dibuat", h.nama, h.nip, h.sandi);
      } catch (e) {
        App.toast(e.code === "auth/email-already-in-use"
          ? "NIP ini sudah punya akun login. Bila akunnya pernah dihapus dari daftar, hapus juga di Firebase Console → Authentication, lalu buat ulang."
          : "Gagal membuat akun: " + App.pesanGalat(e), 9000);
      }
    }

    // Kata sandi tersimpan terenkripsi di Google — tidak bisa dilihat lagi oleh siapa pun.
    // Karena itu kata sandi ditampilkan SEKALI setelah dibuat/diganti, untuk dicatat & diberikan ke pegawai.
    function tampilkanSandi(judul, nama, nip, sandi) {
      const dlg = document.createElement("dialog");
      dlg.innerHTML = `<div class="dialog-kepala">✅ ${App.esc(judul)}</div>
        <div class="dialog-isi">
          <p>Berikan data masuk ini kepada <b>${App.esc(nama)}</b>:</p>
          <div class="kotak-sandi"><div>NIP</div><b>${App.esc(nip)}</b><div>Kata sandi</div><b class="sandi-tampil">${App.esc(sandi)}</b></div>
          <div class="pita">⚠ <b>Catat atau salin sekarang.</b> Demi keamanan, kata sandi disimpan terenkripsi oleh Google sehingga <b>tidak bisa dilihat lagi</b> oleh siapa pun, termasuk Admin.
            Bila lupa, cukup ganti lagi dengan tombol 🔑. Minta pegawai mengganti kata sandinya sendiri setelah masuk (menu nama di kanan atas → Ganti kata sandi).</div>
        </div>
        <div class="dialog-kaki"><button class="tombol" type="button" data-salin>📋 Salin NIP &amp; kata sandi</button><button class="tombol utama" type="button" data-tutup>Selesai</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("close", () => dlg.remove());
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      dlg.querySelector("[data-salin]").onclick = async () => {
        const teks = "Aplikasi " + K.namaAplikasi + "\nAlamat: " + location.origin + location.pathname + "\nNIP: " + nip + "\nKata sandi: " + sandi;
        try { await navigator.clipboard.writeText(teks); App.toast("Tersalin. Tempel di WhatsApp/catatan."); } catch (e) { App.toast("Tidak bisa menyalin otomatis — catat manual."); }
      };
      dlg.showModal();
    }
    // Kata sandi awal dari Admin: boleh = NIP (wajib diganti pegawai saat masuk pertama), selain itu ikut syarat biasa.
    const sandiAwalBoleh = (sandi, nip) => {
      const n = String(nip || "").trim();
      if (String(sandi) === n) return n.length >= 6 ? "" : "NIP terlalu pendek untuk dipakai sebagai kata sandi (minimal 6 karakter). Isi kata sandi lain.";
      return App.cekSandi(sandi, nip);
    };

    // Admin mengganti kata sandi pegawai: login pegawai dibuat ulang dengan kata sandi baru,
    // NIP, nama, jabatan, peran & status tetap (Firebase gratis tidak mengizinkan ubah sandi orang lain secara langsung).
    async function gantiSandiPegawai(uid) {
      const a = (el._daftar || []).find((x) => x.uid === uid);
      if (!a) return;
      if (uid === saya.uid) return App.toast("Untuk akun Anda sendiri, gunakan menu nama di kanan atas → Ganti kata sandi.", 6000);
      const h = await App.formDialog("Ganti kata sandi — " + a.nama, [
        { id: "info", label: "", tipe: "info", nilai: "NIP <b>" + App.esc(a.nip) + "</b>. Kata sandi lama tidak berlaku lagi setelah diganti.<br><b>Kosongkan</b> agar kata sandi kembali = NIP (pegawai wajib menggantinya saat masuk)." },
        { id: "baru", label: "Kata sandi baru — KOSONGKAN agar sama dengan NIP", tipe: "password", nilai: "" },
        { id: "ulang", label: "Ulangi kata sandi baru (kosongkan juga bila memakai NIP)", tipe: "password", nilai: "" },
      ], "Ganti kata sandi");
      if (!h) return;
      if (!h.baru && !h.ulang) h.baru = h.ulang = String(a.nip).trim();
      const salahSandi = sandiAwalBoleh(h.baru, a.nip);
      if (salahSandi) return App.toast(salahSandi, 6000);
      if (h.baru !== h.ulang) return App.toast("Ulangi kata sandi tidak sama.");
      App.toast("Mengganti kata sandi…", 10000);
      try {
        const uidBaru = await akun.buatAkun(a.nip, h.baru);
        const data = Object.assign({}, a);
        delete data.uid;
        await akun.simpanAnggota(uidBaru, Object.assign(data, { aktif: a.aktif === true, sandiDiganti: new Date().toISOString(), sandiDigantiOleh: saya.nama }));
        await akun.hapusAnggota(uid);
        await gambar();
        tampilkanSandi("Kata sandi diganti", a.nama, a.nip, h.baru);
      } catch (e) {
        App.toast("Gagal mengganti kata sandi: " + App.pesanGalat(e), 10000);
      }
    }

    async function hapusAkun(uid) {
      const a = (el._daftar || []).find((x) => x.uid === uid);
      if (!a) return;
      if (uid === saya.uid) return App.toast("Anda tidak bisa menghapus akun Anda sendiri.", 5000);
      const adminLain = (el._daftar || []).filter((x) => x.uid !== uid && x.aktif === true && App.adalahAdmin(App.daftarPeranDari(x.peran)));
      if (App.adalahAdmin(App.daftarPeranDari(a.peran)) && !adminLain.length) return App.toast("Tidak bisa menghapus Admin terakhir.", 5000);
      if (!confirm("Hapus akun " + a.nama + " (NIP " + a.nip + ")?\n\nAkun ini tidak bisa masuk lagi. Data yang pernah ia isi tetap tersimpan.\n(Bila hanya sementara, lebih baik Ubah → Status: Nonaktif.)")) return;
      try {
        await akun.hapusAnggota(uid);
        await akun.hapusPetaLogin(a.nip);
        App.toast("Akun " + a.nama + " dihapus.");
        gambar();
      } catch (e) { App.toast("Gagal menghapus: " + App.pesanGalat(e), 6000); }
    }

    async function ubah(uid) {
      const a = (el._daftar || []).find((x) => x.uid === uid);
      if (!a) return;
      const h = await App.formDialog("Ubah pengguna", [
        { id: "info", label: "NIP", tipe: "info", nilai: App.esc(a.nip) + " (NIP tidak bisa diubah)" },
        { id: "nama", label: "Nama lengkap & gelar", nilai: a.nama },
        { id: "jabatan", label: "Jabatan", nilai: a.jabatan },
        { id: "peran", label: "Peran (boleh centang lebih dari satu)", tipe: "centang", pilihan: pilihanPeran, nilai: App.daftarPeranDari(a.peran) },
        { id: "bidang", label: "Bidang — kosongkan bila boleh mengerjakan semua bidang", tipe: "centang", pilihan: pilihanBidang, nilai: teksBidang(a.bidang) || [] },
        isianSub(App.daftarPeranDari(a.subKegiatan)),
        isianAtasan(a.atasan, a.uid),
        isianPny(a.penyedia),
        { id: "aktif", label: "Status", tipe: "pilih", pilihan: ["Aktif", "Nonaktif"], nilai: a.aktif === true ? "Aktif" : "Nonaktif" },
      ], "Simpan", { saatBuka: pasangPptkOtomatis(a.uid) });
      if (!h) return;
      if (!h.peran.length) return App.toast("Centang minimal satu peran.", 5000);
      if (!cekPny(h)) return;
      if (uid === saya.uid && (h.aktif !== "Aktif" || !App.adalahAdmin(h.peran)))
        return App.toast("Anda tidak bisa menonaktifkan atau melepas peran Admin dari akun Anda sendiri.", 6000);
      try {
        await akun.simpanAnggota(uid, { nama: h.nama, jabatan: h.jabatan, peran: bentukPeran(h.peran), bidang: h.bidang, subKegiatan: h.subKegiatan || [], atasan: h.atasan || "", penyedia: h.peran.includes("Penyedia") ? h.penyedia : "", aktif: h.aktif === "Aktif", diubah: new Date().toISOString(), diubahOleh: saya.nama });
        App.toast("Tersimpan.");
        gambar();
      } catch (e) { App.toast("Gagal menyimpan: " + App.pesanGalat(e), 6000); }
    }

    el.innerHTML = `<h1>Pengguna</h1>
      <p class="ket">Akun yang boleh masuk ke ${App.esc(K.namaAplikasi)}. Pengguna masuk dengan NIP dan kata sandi.</p>
      <div class="kartu"><div class="baris-alat"><button class="tombol utama" data-tambah>+ Tambah pengguna</button></div><div class="wadah"><p class="kecil">Memuat…</p></div></div>
      <div class="kartu"><h2>Peran yang tersedia</h2>${tabelPeran}</div>
      <div class="kartu"><h2>Kata sandi pegawai</h2>
        <ul class="kecil" style="line-height:1.7;margin:0;padding-left:18px">
          <li><b>Kata sandi awal = NIP:</b> saat menambah pengguna, kosongkan kotak kata sandi. Pegawai masuk dengan NIP sebagai kata sandi, lalu <b>wajib</b> membuat kata sandi sendiri (bila menolak, ia dikeluarkan).</li>
          <li><b>Pegawai lupa kata sandi:</b> klik <b>🔑 Kata sandi</b> pada barisnya dan biarkan kosong → kata sandi kembali = NIP (atau isi kata sandi lain). NIP, peran, dan datanya tetap.</li>
          <li><b>Melihat kata sandi:</b> kata sandi disimpan terenkripsi oleh Google, jadi tidak bisa dilihat lagi oleh siapa pun. Kata sandi hanya ditampilkan <b>sekali</b> saat dibuat/diganti — catat atau salin saat itu.</li>
          <li><b>Pegawai pindah / berhenti:</b> klik <b>🗑 Hapus</b> (tidak bisa masuk lagi), atau <b>Ubah → Status: Nonaktif</b> bila hanya sementara. Data yang pernah diisinya tetap tersimpan.</li>
          <li>Kata sandi Anda sendiri: menu nama di kanan atas → <b>Ganti kata sandi</b>.</li>
        </ul></div>`;
    el.querySelector("[data-tambah]").onclick = tambah;
    el.querySelector(".wadah").onclick = (e) => {
      const a = (n) => e.target.getAttribute(n);
      if (a("data-ubah")) ubah(a("data-ubah"));
      if (a("data-sandi")) gantiSandiPegawai(a("data-sandi"));
      if (a("data-hapus")) hapusAkun(a("data-hapus"));
      if (e.target.closest("[data-urut-awal]")) { urutan = URUT_AWAL.slice(); simpanUrut(); tampilkan(); }
    };
    const simpanUrut = () => { try { localStorage.setItem("beres_urut_pengguna", JSON.stringify(urutan)); } catch (x) {} };
    el.querySelector(".wadah").onchange = (e) => {
      const s = e.target.closest("[data-urut]");
      if (!s) return;
      urutan[Number(s.dataset.urut)] = s.value;
      simpanUrut();
      tampilkan();
    };
    gambar();
  },
});
