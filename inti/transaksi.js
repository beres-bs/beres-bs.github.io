/* =====================================================================
   LAYAR BARANG MASUK (pembelian) / BARANG KELUAR (pemakaian) per SUB-KEGIATAN per BULAN
   App.layarTransaksi(el, "masuk" | "keluar")
   - pilih sub-kegiatan (operator: bidangnya) & bulan → daftar barang bulan itu, bisa diubah langsung
   - tambah barang dari Master Barang (barang DPA / kontrak sub-kegiatan ini ditandai ✓)
   - Masuk : ambil dari kontrak sub-kegiatan · unggah Excel BAST · saldo awal (Januari)
   - Masuk : dua tombol "⤓ Input dari Kontrak (SP)" dan "⤓ Input dari DPA" — hanya barang rekening persediaan
   - Keluar: "= Sama dengan Barang Masuk" · "⤓ Input sesuai stok" · unggah Excel
   - ⚠ peringatan bila barang di luar DPA / kontrak sub-kegiatan, atau keluar melebihi stok
   - ∅ Nihil: bulan ini tidak ada barang masuk & keluar
   Disimpan ke koleksi "masuk" / "keluar" seperti biasa (unggah ulang / simpan ulang = memperbarui).
   ===================================================================== */
(function () {
  /* opsi (dipakai menu Persediaan per Sub-Kegiatan): { sub, bulan, idModul, tertanam: true }
     tertanam = sub-kegiatan & bulan dipilih di halaman induk (tanpa judul & pemilih sendiri) */
  App.layarTransaksi = async (el, jenis, opsi) => {
    opsi = opsi || {};
    await App.muatSkrip("inti/persediaan.js");
    const P = App.Persediaan, K = App.K, T = K.tahun, BLN = App.BULAN;
    const MASUK = jenis === "masuk", KOL = MASUK ? "masuk" : "keluar";
    const bisa = App.bolehTulis(opsi.idModul || KOL);
    let D = await P.muat();
    let NIHIL = await App.db.semua("nihil").catch(() => []);
    let NR = await App.db.semua("nihilrek").catch(() => []);   // nihil per rekening belanja (Admin)
    const ADMIN = App.adalahAdmin();
    const pilihSub = await App.pilihSubKegiatan();
    const kunciSesi = "transaksi_" + jenis;
    const st = { sub: "", bulan: App.bulanIni() };
    try { Object.assign(st, JSON.parse(sessionStorage.getItem(kunciSesi) || sessionStorage.getItem("transaksi_sub") || "{}")); } catch (e) {}
    if (opsi.sub) st.sub = opsi.sub;
    if (opsi.bulan) st.bulan = Number(opsi.bulan);
    if (!pilihSub.some((x) => x.nilai === st.sub)) st.sub = (pilihSub[0] || {}).nilai || "";
    let BAST = {};   // No. & tanggal BAST per rekening belanja (kelompok) — Barang Masuk (pembelian)
    /* No. BASTHP otomatis: 900/ ...... /BASTHP/Bappeda-Litbang/B2/VII/2026 — bidang dari sub-kegiatan, bulan & tahun dari
       tanggal BAST (belum ada = bulan terpilih). Petugas cukup mengetik nomor urutnya; semua bagian tetap bisa diubah. */
    const ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
    const TITIK = " ...... ", POLA_BAST = /^(900\/.*\/BASTHP\/Bappeda-Litbang\/[^/]*)\/[IVX]+\/\d{4}$/i;
    const ekorBast = (tgl) => { const c = /^(\d{4})-(\d{2})/.exec(tgl || ""); return ROM[(c ? Number(c[2]) : Number(st.bulan)) - 1] + "/" + (c ? c[1] : T); };
    const nomorBast = (urut, tgl) => `900/${urut || TITIK}/BASTHP/Bappeda-Litbang/${((K.kodeBidang || {})[App.bidangSubKeg(D.petaKeg[st.sub] || {})] || "B ....").replace(".", "")}/${ekorBast(tgl)}`;
    const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const kata = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length >= 2);
    const angkaNm = (s) => kata(s).filter((w) => /\d/.test(w)).sort().join(" ");
    const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
    const oleh = () => { const p = App.pengguna || {}; return (p.nama || "") + (p.nip ? " (" + p.nip + ")" : ""); };
    let BARIS = [], ASLI = [];

    // barang DPA / kontrak sub-kegiatan terpilih → harga acuan.
    // tampil = barang yang boleh dipilih: bila sudah ada kontrak, barang DPA disembunyikan (kecuali Benda Pos);
    // bila belum ada kontrak, barang DPA.
    // akhir bulan terpilih: kontrak (SP) yang tanggalnya SESUDAH bulan ini belum dihitung, adendum menurut tanggalnya,
    // DPA = versi (murni / perubahan ke-n) yang sudah disahkan pada bulan ini
    const batasBulan = () => { const m = Number(st.bulan); return `${T}-${String(m).padStart(2, "0")}-${String(P.akhirBulan(T, m)).padStart(2, "0")}`; };
    function acuan() {
      const k = D.petaKeg[st.sub] || {}, batas = batasBulan();
      const peta = {};
      D.barang.forEach((b) => {
        const tk = P.targetBarang(D, b, st.sub, "kontrak", batas), td = P.targetBarang(D, b, st.sub, "dpa", batas);
        if ((tk && tk.v) || (td && td.v)) peta[b.id] = { kontrak: tk && tk.v ? tk : null, dpa: td && td.v ? td : null, tampil: !!P.targetTampil(D, b, st.sub, batas) };
      });
      // SP sub-kegiatan ini yang baru terbit sesudah bulan terpilih (info: "SP pertama tanggal …")
      const spNanti = (D.kontrak || []).filter((c) => c.kegiatan === st.sub && c.tglSp && c.tglSp > batas).map((c) => c.tglSp).sort()[0] || "";
      return { k, peta, batas, spNanti, adaKontrak: P.punyaKontrak(D, st.sub, batas) };
    }
    // barang DPA yang BELUM dikontrakkan padahal sub-kegiatan sudah punya SP (mis. tambahan dari DPA Perubahan):
    // tidak ada di kontrak sama sekali, atau volume DPA > volume kontrak. Benda Pos tidak termasuk (memang tanpa kontrak).
    const belumDikontrak = (A, nihil) => !A.adaKontrak ? [] : D.barang.filter((b) => {
      const p = A.peta[b.id];
      return p && p.dpa && !P.bendaPos(b) && !(nihil && nihil.has(kelB(b))) && (!p.kontrak || p.dpa.v > p.kontrak.v + 1e-9);
    });
    const labelB = (b, A) => (A.peta[b.id] && A.peta[b.id].tampil ? "✓ " : "") + b.nama + " — " + ((A.peta[b.id] ? kelB(b) : b.kelompok) || "") + (b.satuan ? " (" + b.satuan + ")" : "");
    // pilihan barang: barang DPA yang disembunyikan (sudah ada kontrak) tidak ditawarkan, kecuali sudah ada di daftar
    const opsiBarang = (A) => D.barang.filter((b) => !(A.peta[b.id] && !A.peta[b.id].tampil) || BARIS.some((r) => r.barang === b.id))
      .sort((a, b) => { const ta = !!(A.peta[a.id] && A.peta[a.id].tampil), tb = !!(A.peta[b.id] && A.peta[b.id].tampil); return ta === tb ? String(a.nama).localeCompare(b.nama, "id") : ta ? -1 : 1; })
      .map((b) => ({ nilai: b.id, label: labelB(b, A) }));
    const rekKel = K.rekeningKelompok || {};
    // rekening barang mengikuti DPA sub-kegiatan terpilih
    const kelB = (b) => P.kelompokDi(D, b, st.sub);
    const kelDari = (r) => (r.barang && kelB(D.petaBarang[r.barang])) || "";
    // stok per barang|harga sub-kegiatan pada awal bulan + masuk bulan ini (untuk keluar)
    function stok() {
      const m = Number(st.bulan), s = {};
      P.hitungPeriode(D, m, m, { habisPakai: false }).filter((l) => l.sub === st.sub).forEach((l) => {
        const k = l.barangId + "|" + r2(l.harga);
        s[k] = (s[k] || 0) + l.awal + l.beli;
      });
      return s;
    }

    function muatBaris() {
      const m = Number(st.bulan);
      const sumber = MASUK ? D.masuk : D.keluar;
      ASLI = sumber.filter((r) => r.kegiatan === st.sub && Number(r.bulan) === m);
      BARIS = ASLI.map((r) => ({ id: r.id, asli: r, barang: r.barang, jumlah: r.jumlah, harga: r.harga, ket: MASUK ? r.sumber || "" : r.keterangan || "", jenisM: r.jenis || "Pembelian" }));
      BAST = {};
      if (MASUK) ASLI.forEach((r) => { const kel = kelDari(r); if (r.noBast && !BAST[kel]) BAST[kel] = { no: r.noBast, tgl: r.tglBast || "" }; });
    }

    function gambar() {
      try { sessionStorage.setItem(kunciSesi, JSON.stringify(st)); sessionStorage.setItem("transaksi_sub", JSON.stringify({ sub: st.sub, bulan: st.bulan })); } catch (e) {}
      const wadah = el.querySelector(".wadah-trx");
      if (!st.sub) { wadah.innerHTML = '<div class="pita">Belum ada sub-kegiatan. Admin perlu mengunggah DPA di Pusat Upload.</div>'; return; }
      const m = Number(st.bulan), A = acuan(), STK = MASUK ? null : stok();
      const nih = NIHIL.find((x) => x.kegiatan === st.sub && Number(x.bulan) === m && (x.tahun == null || x.tahun == T));
      const opsiB = opsiBarang(A);
      const jmlTarget = Object.values(A.peta).filter((x) => x.tampil).length;
      const calonDpa = D.barang.filter((b) => A.peta[b.id] && A.peta[b.id].dpa && A.peta[b.id].tampil && !A.peta[b.id].kontrak);
      // total keluar per barang|harga untuk cek stok
      const totKeluar = {};
      if (!MASUK) BARIS.forEach((r) => { const k = r.barang + "|" + r2(r.harga); totKeluar[k] = (totKeluar[k] || 0) + (Number(r.jumlah) || 0); });
      let tot = 0, nomor = 0;
      const barisHtml = (r, i) => {
        const b = D.petaBarang[r.barang];
        const nilai = (Number(r.jumlah) || 0) * (Number(r.harga) || 0);
        tot += nilai;
        const per = [];
        if (r.barang && !A.peta[r.barang]) per.push("di luar DPA / kontrak sub-kegiatan ini");
        else if (r.barang && !A.peta[r.barang].tampil) per.push("ada di DPA tetapi belum dikontrakkan (tidak ada di SP sub-kegiatan ini)");
        if (!r.barang) per.push(r.namaFile ? "“" + r.namaFile + "” belum ada di Master Barang — pilih barangnya" : "pilih barang");
        if (!MASUK && r.barang) { const k = r.barang + "|" + r2(r.harga); if ((totKeluar[k] || 0) > (STK[k] || 0) + 1e-9) per.push("melebihi stok (" + App.rp(STK[k] || 0) + ")"); }
        if (MASUK && r.barang && r.harga && A.peta[r.barang]) {
          const ac = A.peta[r.barang].kontrak || A.peta[r.barang].dpa;
          if (ac && ac.h && Math.abs(r.harga - ac.h) > Math.max(1, ac.h * 0.005)) per.push("harga beda dengan " + (A.peta[r.barang].kontrak ? "kontrak" : "DPA") + " (" + App.rp(r2(ac.h)) + ")");
        }
        return `<tr data-i="${i}">
          <td class="tengah">${++nomor}</td>
          <td><span class="pilih-cari" style="display:block"><input class="c-barang" value="${App.esc(b ? labelB(b, A) : "")}" placeholder="🔍 Ketik nama barang…" autocomplete="off"${bisa ? "" : " disabled"}><div class="pilih-cari-daftar" hidden></div></span></td>
          ${MASUK ? `<td><select data-f="jenisM"${bisa ? "" : " disabled"}>${["Pembelian", "Saldo awal", "Hibah / lainnya"].map((j) => `<option${j === r.jenisM ? " selected" : ""}>${j}</option>`).join("")}</select></td>` : ""}
          <td class="kecil">${App.esc((b && b.satuan) || "")}</td>
          <td><input data-f="jumlah" inputmode="decimal" value="${r.jumlah ? App.rp(r.jumlah) : ""}" style="text-align:right"${bisa ? "" : " disabled"}></td>
          <td><input data-f="harga" inputmode="decimal" value="${r.harga ? App.rp(r2(r.harga)) : ""}" style="text-align:right"${bisa ? "" : " disabled"}></td>
          <td class="angka" data-nilai>${nilai ? App.rp(Math.round(nilai)) : "-"}</td>
          <td><input data-f="ket" value="${App.esc(r.ket || "")}" placeholder="${MASUK ? "SP / nota (opsional)" : "Keterangan"}"${bisa ? "" : " disabled"}></td>
          <td class="kecil" style="color:var(--bahaya)">${per.length ? "⚠ " + per.map(App.esc).join("; ") : ""}</td>
          <td>${bisa ? '<button class="tombol kecil-btn bahaya" type="button" data-hapus title="Hapus baris">✕</button>' : ""}</td></tr>`;
      };
      const kol = MASUK ? 10 : 9, det = MASUK && bisa ? deteksi() : null;
      let tb = "";
      {
        // dikelompokkan per rekening belanja; Masuk: tiap rekening punya No. & tanggal BAST/BASTHP (boleh sama untuk beberapa rekening)
        const urut = P.urutKelompok(), grup = {};
        BARIS.forEach((r, i) => { const k = kelDari(r) || "_belum"; (grup[k] = grup[k] || []).push(i); });
        const kunci = urut.filter((k) => grup[k]).concat(Object.keys(grup).filter((k) => !urut.includes(k) && k !== "_belum")).concat(grup._belum ? ["_belum"] : []);
        kunci.forEach((k, gi) => {
          const bs = BAST[k] || {}, otoB = bisa ? nomorBast("", bs.tgl) : "", adaBeli = MASUK && grup[k].some((i) => (BARIS[i].jenisM || "Pembelian") === "Pembelian");
          tb += k === "_belum" ? `<tr class="subtotal"><td colspan="${kol}">Barang belum dipilih</td></tr>`
            : `<tr class="subtotal"><td colspan="${kol}"><b>${App.esc(rekKel[k] || "")} ${App.esc(k)}</b>
              ${adaBeli ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin-top:4px;font-weight:normal"><span>No. BAST/BASTHP</span><input data-bast-no="${App.esc(k)}" value="${App.esc(bs.no || otoB)}" data-oto="${App.esc(otoB)}" placeholder="nomor BAST" title="Ketik nomor urutnya saja — bidang, bulan dan tahun terisi otomatis. Semua bagian bisa diubah." style="width:440px;max-width:100%"${bisa ? "" : " disabled"}>
              <span data-buka-tgl style="margin-left:8px;cursor:pointer" title="Klik untuk membuka kalender">Tanggal</span><input type="date" style="width:145px" data-bast-tgl="${App.esc(k)}" value="${App.esc(bs.tgl || "")}"${bisa ? "" : " disabled"}>
              ${bisa && kunci.length > 1 && gi === 0 ? '<a href="#" class="kecil" data-bast-semua>↓ pakai BAST ini untuk semua rekening</a>' : ""}</div>` : ""}</td></tr>`;
          tb += grup[k].map((i) => barisHtml(BARIS[i], i)).join("");
          tb += `<tr class="subtotal" data-jml-rek="${grup[k].join(",")}"><td colspan="${MASUK ? 6 : 5}" style="text-align:right">Jumlah ${k === "_belum" ? "barang belum dipilih" : App.esc(((rekKel[k] || "") + " " + k).trim())}</td><td class="angka" data-jml></td><td colspan="3"></td></tr>`;
        });
      }
      wadah.innerHTML = `
        <div class="kartu">
          <div class="kecil"><b>${App.esc(A.k.kode || "")} ${App.esc(A.k.nama || "")}</b> · ${App.esc(App.bidangSubKeg(A.k))} · ${MASUK ? "Barang Masuk (pembelian)" : "Barang Keluar (pemakaian)"} bulan <b>${BLN[m - 1]} ${T}</b> ·
            ${A.adaKontrak ? `sudah ada kontrak: ${jmlTarget} barang kontrak${calonDpa.length ? " + " + calonDpa.length + " Benda Pos (DPA)" : ""}${(() => { const n = belumDikontrak(A).length; return n ? ` · <b>${n} barang DPA belum dikontrakkan</b> (ada di ⤓ Input dari DPA)` : ""; })()}`
              : `belum ada kontrak s.d. akhir ${BLN[m - 1]}: ${jmlTarget} barang DPA${A.spNanti ? ` · SP sub-kegiatan ini baru terbit ${App.esc(A.spNanti)} (mulai bulan itu memakai kontrak)` : ""}`}</div>
          ${(() => { const nr = [...P.rekeningNihil(NR, st.sub, T, m)]; return nr.length ? `<div class="pita">∅ <b>Rekening NIHIL ${BLN[m - 1]}</b> (ditetapkan Admin): ${nr.map((k) => App.esc((rekKel[k] ? rekKel[k] + " " : "") + k)).join("; ")} — tidak ada pembelian / pemakaian pada rekening ini.</div>` : ""; })()}
          ${nih ? `<div class="pita">∅ <b>${BLN[m - 1]} dinyatakan NIHIL</b> — tidak ada barang masuk &amp; keluar (oleh ${App.esc(nih._oleh || "-")}). ${bisa ? '<button class="tombol kecil-btn" type="button" data-batal-nihil>Batalkan nihil</button>' : ""}</div>` : ""}
          ${!jmlTarget ? '<div class="pita">Sub-kegiatan ini belum punya barang DPA / kontrak di aplikasi — minta Admin mengunggah DPA Rincian / SP. Barang tetap bisa dipilih dari Master Barang (diberi ⚠).</div>' : ""}
          ${bisa ? `<div class="baris-alat" style="margin-top:8px">
            <button class="tombol" type="button" data-tambah>＋ Tambah manual</button>
            ${MASUK ? `<button class="tombol${det.sp ? " utama" : ""}" type="button" data-dari-sp title="Barang persediaan dari kontrak / SP sub-kegiatan ini (makan minum, jasa, dan belanja modal tidak ikut)">⤓ Input dari Kontrak (SP) — ${det.sp ? det.sp + " barang" : det.adaSp ? "tidak ada persediaan" : "belum ada SP"}</button>
            <button class="tombol${!det.sp && det.dpa ? " utama" : ""}" type="button" data-dari-dpa title="Barang persediaan dari DPA sub-kegiatan ini, menurut rekening belanja persediaan">⤓ Input dari DPA — ${det.dpa ? det.dpa + " barang" + (det.sp ? " di luar SP" : "") : det.adaDpa ? "semua sudah di SP" : "tidak ada persediaan"}</button>`
              : '<button class="tombol" type="button" data-otomatis title="Barang yang ada stoknya (saldo awal bulan + barang masuk) — jumlah keluar = stok, bisa diubah">⤓ Input sesuai stok</button>'}
            ${MASUK ? '<button class="tombol" type="button" data-dari-spj title="Barang dari SPJ GU (belanja toko / meterai, menurut tanggal dibayar) dan SPJ LS (pengiriman / BA Serah Terima) bulan ini — dipilih dulu sebelum dimasukkan">⤓ Input dari SPJ</button>' : ""}
            ${MASUK ? "" : `<button class="tombol utama" type="button" data-sama-masuk title="Barang keluar = barang masuk bulan ini (barang, jumlah, dan harga sama)">= Sama dengan Barang Masuk ${App.esc(BLN[m - 1])}</button>`}
            <button class="tombol" type="button" data-excel-up>⤒ Upload Excel${MASUK ? " BAST" : ""}</button><input type="file" accept=".xlsx,.xls" hidden data-file-x>
            <button class="tombol" type="button" data-format title="Format Excel berisi daftar barang sub-kegiatan ini — isi lalu unggah kembali">⤓ Format Excel</button>
            ${!nih ? `<button class="tombol" type="button" data-nihil>∅ Nihil bulan ${App.esc(BLN[m - 1])}</button>` : ""}
            ${ADMIN ? '<button class="tombol" type="button" data-nihil-rek title="Admin: tandai rekening belanja yang nihil (tanpa pembelian / pemakaian) untuk sub-kegiatan ini">∅ Nihil per rekening (Admin)</button>' : ""}
          </div>` : '<div class="pita">Peran Anda hanya melihat.</div>'}
          <div class="tabel-bungkus"><table class="edit-item tabel-trx"><thead><tr><th style="width:34px">No</th><th>Barang</th>${MASUK ? '<th style="width:130px">Jenis</th>' : ""}<th style="width:70px">Satuan</th><th class="angka" style="width:90px">Jumlah</th><th class="angka" style="width:120px">Harga satuan (Rp)<div class="kecil">+PPN</div></th><th class="angka" style="width:120px">Nilai (Rp)</th><th style="width:170px">${MASUK ? "SP / nota" : "Keterangan"}</th><th>Peringatan</th><th style="width:34px"></th></tr></thead>
            <tbody>${tb || `<tr><td colspan="${kol}" class="kosong">Belum ada ${MASUK ? "barang masuk" : "barang keluar"} bulan ini.</td></tr>`}</tbody>
            <tfoot><tr class="total"><td colspan="${MASUK ? 6 : 5}">Jumlah</td><td class="angka" data-jml-semua>${App.rp(Math.round(tot))}</td><td colspan="3"></td></tr></tfoot></table></div>
          ${bisa ? '<div class="baris-alat" style="margin-top:8px"><button class="tombol utama" type="button" data-simpan>💾 Simpan</button><span class="kecil">Barang bertanda ✓ ada di ' + (A.adaKontrak ? "kontrak" : "DPA") + " sub-kegiatan ini. Harga = harga perolehan termasuk PPN. " + (MASUK ? "Bulan = bulan barang diterima (BAST). No. &amp; tanggal BAST/BASTHP diisi per rekening belanja (satu BAST boleh untuk beberapa rekening) — tampil di laporan saat Pengendalian DPA / Kontrak dipilih." : "Harga keluar = harga saat barang itu masuk.") + "</span></div>" : ""}
        </div>`;
      // pemilih barang per baris
      wadah.querySelectorAll(".tabel-trx tbody tr[data-i]").forEach((tr) => {
        const kotak = tr.querySelector(".pilih-cari");
        if (!kotak) return;
        App.pasangCari(kotak, opsiB);
        kotak.querySelector("input").addEventListener("change", (e) => {
          const x = opsiB.find((o) => o.label === e.target.value);
          if (!x) return;
          bacaIsian();
          const r = BARIS[Number(tr.dataset.i)];
          r.barang = x.nilai; delete r.namaFile;
          if (!r.harga) r.harga = hargaAcuan(x.nilai);
          gambar();
        });
      });
      const on = (sel, fn) => { const x = wadah.querySelector(sel); if (x) x.onclick = fn; };
      on("[data-tambah]", () => { bacaIsian(); BARIS.push({ barang: "", jumlah: "", harga: "", ket: "", jenisM: "Pembelian" }); gambar(); const ins = wadah.querySelectorAll(".c-barang"); if (ins.length) ins[ins.length - 1].focus(); });
      on("[data-otomatis]", () => { bacaIsian(); keluarOtomatis(acuan(), P.rekeningNihil(NR, st.sub, T, Number(st.bulan))); });
      on("[data-dari-sp]", () => { bacaIsian(); inputDariSp(); });
      on("[data-dari-dpa]", () => { bacaIsian(); inputDariDpa(); });
      on("[data-dari-spj]", () => { bacaIsian(); inputDariSpj(); });
      on("[data-sama-masuk]", () => { bacaIsian(); keluarSamaMasuk(); });
      on("[data-nihil-rek]", () => { bacaIsian(); nihilRekening(); });
      wadah.querySelectorAll("[data-buka-tgl]").forEach((x) => (x.onclick = () => {
        const t = x.nextElementSibling;
        if (t.disabled) return;
        t.focus();
        try { t.showPicker(); } catch (_) { /* peramban lama: cukup fokus */ }
      }));
      wadah.querySelectorAll("[data-bast-no]").forEach((x) => {
        const t = wadah.querySelector(`[data-bast-tgl="${CSS.escape(x.dataset.bastNo)}"]`);
        // klik kolom yang belum diisi → titik-titiknya terpilih, tinggal ketik nomor urut
        x.onclick = () => { const i = x.value.indexOf(TITIK); if (i >= 0 && x.selectionStart === x.selectionEnd) x.setSelectionRange(i, i + TITIK.length); };
        x.onchange = () => { const v = x.value.trim(); if (!v) x.value = x.dataset.oto; else if (/^\d+([.\-]\d+|[a-z])?$/i.test(v)) x.value = nomorBast(v, t.value); };
        t.onchange = () => {
          x.dataset.oto = nomorBast("", t.value);
          const c = POLA_BAST.exec(x.value.trim());
          if (c && t.value) x.value = c[1] + "/" + ekorBast(t.value);
        };
      });
      on("[data-bast-semua]", (e) => {
        e.preventDefault(); bacaIsian();
        const k0 = (wadah.querySelector("[data-bast-no]") || {}).dataset, sum = k0 && BAST[k0.bastNo];
        if (!sum || !sum.no) return App.toast("Isi dulu No. BAST rekening pertama.", 4000);
        wadah.querySelectorAll("[data-bast-no]").forEach((x) => (BAST[x.dataset.bastNo] = { no: sum.no, tgl: sum.tgl }));
        gambar();
      });
      on("[data-simpan]", (e) => simpan(e.target));
      on("[data-nihil]", () => nyatakanNihil());
      on("[data-batal-nihil]", async () => { try { await App.db.hapus("nihil", nih.id); NIHIL = NIHIL.filter((x) => x.id !== nih.id); gambar(); } catch (x) { App.toast("Gagal: " + x.message, 6000); } });
      on("[data-format]", (e) => { e.preventDefault(); unduhFormat().catch((x) => App.toast("Gagal membuat format Excel: " + x.message, 6000)); });
      const fx = wadah.querySelector("[data-file-x]");
      on("[data-excel-up]", () => fx.click());
      if (fx) fx.onchange = async () => { const f = fx.files[0]; fx.value = ""; if (f) { bacaIsian(); await unggahExcel(f); } };
      const tbody = wadah.querySelector(".tabel-trx tbody");
      tbody.onclick = (e) => { if (e.target.closest("[data-hapus]")) { bacaIsian(); BARIS.splice(Number(e.target.closest("tr").dataset.i), 1); gambar(); } };
      // Nilai, Jumlah per rekening & Jumlah keseluruhan dihitung langsung saat angka diketik
      const hitungJumlah = () => {
        const nl = {}; let semua = 0;
        tbody.querySelectorAll("tr[data-i]").forEach((tr) => { const a = (f) => App.angka(tr.querySelector(`[data-f="${f}"]`).value) || 0, n = a("jumlah") * a("harga"); nl[tr.dataset.i] = n; semua += n; tr.querySelector("[data-nilai]").textContent = n ? App.rp(Math.round(n)) : "-"; });
        tbody.querySelectorAll("[data-jml-rek]").forEach((tr) => (tr.querySelector("[data-jml]").textContent = App.rp(Math.round(tr.dataset.jmlRek.split(",").reduce((s, i) => s + (nl[i] || 0), 0)))));
        wadah.querySelector("[data-jml-semua]").textContent = App.rp(Math.round(semua));
      };
      hitungJumlah();
      tbody.oninput = (e) => { if (e.target.matches('[data-f="jumlah"], [data-f="harga"]')) hitungJumlah(); };
      tbody.onchange = (e) => { if (e.target.matches("[data-f]")) { bacaIsian(); gambar(); } };
    }

    // isian di layar → BARIS
    function bacaIsian() {
      el.querySelectorAll(".tabel-trx tbody tr[data-i]").forEach((tr) => {
        const r = BARIS[Number(tr.dataset.i)];
        if (!r) return;
        const g = (f) => { const x = tr.querySelector(`[data-f="${f}"]`); return x ? x.value.trim() : ""; };
        r.jumlah = App.angka(g("jumlah")) || ""; r.harga = App.angka(g("harga")) || ""; r.ket = g("ket");
        if (MASUK) r.jenisM = g("jenisM") || "Pembelian";
      });
      el.querySelectorAll("[data-bast-no]").forEach((x) => {
        const k = x.dataset.bastNo, t = el.querySelector(`[data-bast-tgl="${CSS.escape(k)}"]`);
        BAST[k] = { no: x.value === x.dataset.oto ? "" : x.value.trim(), tgl: t ? t.value : "" };   // masih titik-titik = belum diisi
      });
    }
    function hargaAcuan(bid) {
      if (!MASUK) { const s = stok(); const k = Object.keys(s).find((x) => x.startsWith(bid + "|") && s[x] > 0); return k ? Number(k.split("|")[1]) : ""; }
      const A = acuan().peta[bid];
      return A ? r2((A.kontrak || A.dpa).h) : "";
    }

    // varian barang: nama / alias → barang; utamakan yang ada di DPA / kontrak sub-kegiatan ini
    function cariBarang(nama) {
      const A = acuan(), n = norm(nama);
      const cocok = D.barang.filter((b) => norm(b.nama) === n || (b.alias || []).some((a) => norm(a) === n));
      if (cocok.length) return { b: cocok.find((b) => A.peta[b.id]) || cocok[0], pasti: true };
      const W = new Set(kata(nama)), an = angkaNm(nama);
      let best = null, s0 = 0;
      D.barang.forEach((b) => {
        if (angkaNm(b.nama) !== an || !W.size) return;
        const B = new Set(kata(b.nama)); let s = 0; W.forEach((w) => { if (B.has(w)) s++; });
        const sk = s / Math.max(W.size, B.size) + (A.peta[b.id] ? 0.05 : 0);
        if (sk > s0) { s0 = sk; best = b; }
      });
      return s0 >= 0.75 ? { b: best, pasti: false } : null;
    }

    /* ---------- dialog centang: operator memilih barang mana yang dimasukkan ke daftar ----------
       calon = [{ teks, barang, jumlah, harga, ket, id?, info?, centang? }] → baris terpilih (barang bisa diganti) */
    function pilihCalon(judul, keterangan, calon) {
      return new Promise((selesai) => {
        const A = acuan();
        const opsiB = opsiBarang(A);
        const dlg = document.createElement("dialog");
        dlg.style.width = "min(1100px, calc(100vw - 24px))";
        dlg.innerHTML = `<div class="dialog-kepala">${App.esc(judul)}<div class="kecil">${App.esc((A.k.kode || "") + " " + (A.k.nama || ""))} · ${App.esc(BLN[st.bulan - 1])} ${T}</div></div>
          <div class="dialog-isi" style="max-height:70vh">
            <p class="kecil">${keterangan} Centang barang yang dimasukkan; barang yang belum dikenali bisa dipilih dari Master Barang (✓ = ada di DPA / kontrak sub-kegiatan ini).</p>
            <label class="kecil"><input type="checkbox" data-semua checked> centang semua</label>
            <div class="tabel-bungkus"><table class="edit-item"><thead><tr><th></th><th>Di berkas / sumber</th><th>Barang (Master Barang)</th><th class="angka">Jumlah</th><th class="angka">Harga</th><th>Keterangan</th></tr></thead><tbody>
            ${calon.map((c, i) => { const b = D.petaBarang[c.barang]; return `<tr data-i="${i}"><td class="tengah"><input type="checkbox" data-pakai${c.centang === false ? "" : " checked"}></td>
              <td class="kecil">${App.esc(c.teks || "")}${c.info ? "<br><i>" + App.esc(c.info) + "</i>" : ""}</td>
              <td><span class="pilih-cari" style="display:block;min-width:280px"><input value="${App.esc(b ? labelB(b, A) : "")}" placeholder="🔍 pilih barang…" autocomplete="off"><div class="pilih-cari-daftar" hidden></div></span>
                <div class="kecil" data-per style="color:var(--bahaya)">${!b ? "⚠ belum dikenali — pilih barangnya" : !A.peta[b.id] ? "⚠ di luar DPA / kontrak sub-kegiatan ini" : ""}</div></td>
              <td class="angka">${App.rp(c.jumlah || 0)}</td><td class="angka">${c.harga ? App.rp(r2(c.harga)) : "-"}</td><td class="kecil">${App.esc(c.ket || "")}</td></tr>`; }).join("")}
            </tbody></table></div>
          </div>
          <div class="dialog-kaki"><span style="flex:1"></span><button class="tombol" type="button" data-tutup>Batal</button><button class="tombol utama" type="button" data-ok>Masukkan ke daftar</button></div>`;
        document.body.appendChild(dlg);
        dlg.querySelectorAll("tbody tr").forEach((tr) => {
          const c = calon[Number(tr.dataset.i)], kotak = tr.querySelector(".pilih-cari");
          App.pasangCari(kotak, opsiB);
          kotak.querySelector("input").addEventListener("change", (e) => {
            const x = opsiB.find((o) => o.label === e.target.value);
            if (!x) return;
            c.barang = x.nilai;
            if (!c.harga) c.harga = hargaAcuan(x.nilai);
            tr.querySelector("[data-per]").textContent = A.peta[x.nilai] ? "" : "⚠ di luar DPA / kontrak sub-kegiatan ini";
            tr.querySelector("[data-pakai]").checked = true;
          });
        });
        dlg.querySelector("[data-semua]").onchange = (e) => dlg.querySelectorAll("[data-pakai]").forEach((x) => (x.checked = e.target.checked));
        let hasil = null;
        dlg.addEventListener("close", () => { dlg.remove(); selesai(hasil); });
        dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
        dlg.querySelector("[data-ok]").onclick = () => {
          const pilih = [...dlg.querySelectorAll("tbody tr")].filter((tr) => tr.querySelector("[data-pakai]").checked).map((tr) => calon[Number(tr.dataset.i)]);
          const belum = pilih.filter((c) => !c.barang);
          if (belum.length) return App.toast(`${belum.length} barang dicentang belum dipilih padanannya di Master Barang (atau hapus centangnya).`, 6000);
          hasil = pilih;
          dlg.close();
        };
        dlg.showModal();
      });
    }
    // masukkan calon terpilih ke daftar: barang+harga yang sama → jumlahnya diganti, selain itu ditambah
    function terapkan(pilih, ganti) {
      let n = 0;
      pilih.forEach((c) => {
        const r = (c.id && BARIS.find((x) => x.id === c.id)) || (ganti && BARIS.find((x) => x.barang === c.barang && r2(x.harga) === r2(c.harga)));
        if (r) Object.assign(r, { barang: c.barang, jumlah: c.jumlah, harga: c.harga || r.harga, ket: c.ket || r.ket });
        else BARIS.push({ id: c.id, asli: c.id ? D.masuk.find((x) => x.id === c.id) : undefined, barang: c.barang, jumlah: c.jumlah, harga: c.harga, ket: c.ket || "", jenisM: "Pembelian" });
        // No. & tanggal BAST dari Excel → BAST rekening barang itu (bila belum diisi)
        if (MASUK && c.noBast) { const kel = kelDari(c); if (!BAST[kel] || !BAST[kel].no) BAST[kel] = { no: c.noBast, tgl: c.tglBast || "" }; }
        n++;
      });
      if (n) App.toast(`${n} barang masuk ke daftar — periksa lalu 💾 Simpan.`, 6000);
      gambar();
    }

    /* ---------- Barang Masuk dari SP dan dari DPA: HANYA barang persediaan ----------
       DPA : rekening belanjanya jelas → barang di Master Barang yang kelompoknya rekening persediaan (config.rekeningKelompok).
       SP  : rincian SP tidak memuat rekening. Barang yang ada di DPA rekening persediaan = pasti persediaan; selebihnya dikenali
             dari namanya (makan minum, jasa, publikasi, belanja modal → tidak ditampilkan, tetapi disebutkan di jendela). */
    const RE_JASA = /\bjasa\b|sewa|honor|pemeliharaan|perawatan|perbaikan|maintenance|hosting|server|servi[cs]e?\b|servis|perjalanan|transport|penginapan|langganan|internet|petugas|front office|pramusaji|sopir|penjaga|advertorial|\badv\b|publikasi|berita|pariwara|ucapan|pengumuman|karangan bunga|plugin/i;
    const RE_MODAL = /^(?!.*(tinta|toner|cartridge|catridge|kertas|kabel)).*(printer|scanner|\bpc\b|laptop|komputer|computer|print scan|\bkursi\b|\bsofa\b|\bmeja\b|\blemari\b|\bac \d|drone|camera|kamera|proyektor)/i;
    const persediaan = (nama, b) => { const rd = P.rekeningDpa(D.petaKeg[st.sub], nama);   // rekening di DPA sub-kegiatan ini yang menentukan
      if (rd && rd.bukan) return false;
      if ((rd && rd.kelompok && !P.makanMinum(nama)) || (b && Object.keys(b.dpa || {}).length && rekKel[b.kelompok])) return true;
      return !P.makanMinum(nama) && !RE_JASA.test(nama || "") && !(b ? false : RE_MODAL.test(nama || "")); };
    // deteksi per sub-kegiatan & bulan terpilih: apa yang tersedia di SP dan di DPA (dipakai tombol dan jendela pilihan)
    function isiSp() { const semua = calonKontrak(), calon = semua.filter((c) => persediaan(c.teks, D.petaBarang[c.barang])); return { semua, calon }; }
    function isiDpa() {
      const A = acuan(), nihil = P.rekeningNihil(NR, st.sub, T, Number(st.bulan));   // rekening NIHIL (Admin) tidak ditawarkan
      const dpa = D.barang.filter((b) => A.peta[b.id] && A.peta[b.id].dpa && rekKel[b.kelompok] && !nihil.has(kelB(b)));
      const urut = P.urutKelompok(), rapi = (a) => a.sort((x, y) => urut.indexOf(x.kelompok) - urut.indexOf(y.kelompok) || String(x.nama).localeCompare(y.nama, "id"));
      // sudah ada SP: barang yang seluruhnya sudah di SP tidak ditampilkan (agar tidak dobel); yang belum dikontrakkan tidak dicentang
      return { dpa, langsung: rapi(dpa.filter((b) => !A.adaKontrak || (P.bendaPos(b) && !A.peta[b.id].kontrak))), belumK: rapi(belumDikontrak(A, nihil).filter((b) => dpa.includes(b))) };
    }
    let DET = null;
    function deteksi() {
      if (!DET || DET.D !== D || DET.NR !== NR || DET.k !== st.sub + "|" + st.bulan) { const s = isiSp(), d = isiDpa(); DET = { D, NR, k: st.sub + "|" + st.bulan, sp: s.calon.length, adaSp: s.semua.length > 0, dpa: d.langsung.length + d.belumK.length, adaDpa: d.dpa.length > 0 }; }
      return DET;
    }
    async function inputDariSp() {
      const { semua, calon } = isiSp(), bln = BLN[st.bulan - 1];
      if (!semua.length) return App.toast(`Belum ada kontrak (SP) sub-kegiatan ini s.d. akhir ${bln}. Pakai ⤓ Input dari DPA.`, 7000);
      const lain = [...new Set(semua.filter((c) => !calon.includes(c)).map((c) => c.teks))];
      if (!calon.length) return App.toast(`SP sub-kegiatan ini s.d. akhir ${bln} tidak berisi barang persediaan (isinya: ${lain.slice(0, 4).join(", ")}${lain.length > 4 ? ", …" : ""}). Pakai ⤓ Input dari DPA.`, 9000);
      const pilih = await pilihCalon("⤓ Barang persediaan dari Kontrak (SP)", `Diambil dari SP yang sudah terbit s.d. akhir ${bln} (harga + PPN; SP “PPN 12%” = 11% efektif). Ubah jumlahnya sesuai BAST.`
        + (lain.length ? ` <br><i>Tidak ditampilkan karena bukan persediaan (${lain.length}): ${App.esc(lain.join("; "))}.</i><br>` : ""), calon);
      if (pilih) terapkan(pilih, false);
    }
    async function inputDariDpa() {
      const { dpa, langsung, belumK } = isiDpa(), bln = BLN[st.bulan - 1];
      if (!dpa.length) return App.toast("DPA sub-kegiatan ini tidak punya barang persediaan, atau DPA Rincian belum diunggah (Admin: Pusat Upload).", 7000);
      const diSp = dpa.length - langsung.length - belumK.length, calon = calonDpa(langsung).concat(calonBelumKontrak(belumK));
      calon.forEach((c) => { const b = D.petaBarang[c.barang]; c.info = `${rekKel[b.kelompok]} ${b.kelompok} · ${c.info}`; });
      if (!calon.length) return App.toast("Semua barang persediaan di DPA sub-kegiatan ini sudah ada di SP. Pakai ⤓ Input dari Kontrak (SP).", 7000);
      const pilih = await pilihCalon("⤓ Barang persediaan dari DPA", `DPA yang berlaku bulan ${bln}. Jumlah awal = volume DPA dikurangi yang sudah dibeli bulan lain — ubah sesuai BAST.`
        + (diSp ? ` ${diSp} barang yang sudah ada di SP tidak ditampilkan — ambil lewat ⤓ Input dari Kontrak (SP).` : "")
        + (belumK.length ? " Barang <b>belum dikontrakkan</b> tidak dicentang: centang hanya bila memang dibeli tanpa SP / SP-nya belum diunggah." : ""), calon);
      if (pilih) terapkan(pilih, false);
    }
    /* ---------- Barang Masuk dari SPJ (menu SPJ GU & SPJ LS), sub-kegiatan & bulan terpilih ----------
       GU : berkas belanja toko / meterai, bulan = tanggal dibayar; harga = harga di nota (sudah termasuk PPN).
       LS : tiap pengiriman (BA Serah Terima), bulan = tanggal pengiriman; harga = harga kontrak + PPN.
       Barang yang sudah dimasukkan lewat "Input dari Kontrak (SP)" tidak dicentang (agar tidak dobel). Input manual tetap bisa. */
    async function inputDariSpj() {
      const m = Number(st.bulan), bln = (iso) => (/^\d{4}-\d{2}/.test(iso || "") && Number(iso.slice(0, 4)) === Number(T) ? Number(iso.slice(5, 7)) : 0);
      let gu = [], ls = [], gagal = [];
      await Promise.all([["spjgu", (x) => (gu = x)], ["spjls", (x) => (ls = x)]].map(([k, f]) => App.db.semua(k).then(f).catch(() => gagal.push(k))));
      const calon = [];
      const catatan = (id) => { const lain = D.masuk.find((r) => r.id === id); return lain && Number(lain.bulan) !== m ? " · sudah dimasukkan bulan " + BLN[(lain.bulan || 1) - 1] + " (dicentang = dipindah ke bulan ini)" : BARIS.some((r) => r.id === id) ? " · sudah ada di daftar" : ""; };
      gu.filter((p) => p.kegiatan === st.sub && Number(p.tahun) === Number(T) && (p.jenis === "toko" || p.jenis === "materai") && bln(p.tanggal) === m).forEach((p) => {
        (p.items || []).forEach((x, i) => {
          if (!x.nama || !(Number(x.vol) > 0)) return;
          const id = `sg_${p.id}_${i}`, hit = cariBarang(x.nama), b = hit && hit.b, cat = catatan(id);
          calon.push({ id, teks: x.nama, info: `SPJ GU ${(p.toko || {}).nama || ""} · dibayar ${p.tanggal} · ${p.status || "Draf"}${hit && !hit.pasti ? " · dikenali sebagai “" + b.nama + "” — periksa" : ""}${cat}`,
            barang: b ? b.id : "", jumlah: Number(x.vol), harga: r2(Number(x.harga) || 0), ket: "SPJ GU " + ((p.toko || {}).nama || p.uraian || ""),
            noBast: p.noKwitansi ? "Kwitansi " + p.noKwitansi : "", tglBast: p.tanggal || "", centang: !!b && !/sudah dimasukkan/.test(cat) });
        });
      });
      ls.filter((p) => p.kegiatan === st.sub && Number(p.tahun) === Number(T)).forEach((p) => {
        const ks = Array.isArray(p.kirim) && p.kirim.length ? p.kirim : [{ tanggal: p.tanggal || "", vol: (p.items || []).map((x) => Number(x.vol) || 0), noBasthp: p.noBasthp || "" }];
        ks.forEach((k, ki) => {
          if (bln(k.tanggal || p.tanggal) !== m) return;
          (p.items || []).forEach((x, i) => {
            const v = Number((k.vol || [])[i]) || 0;
            if (!x.nama || !(v > 0) || /ongkos kirim/i.test(x.nama)) return;
            const id = `sl_${p.id}_${ki}_${i}`, hit = cariBarang(x.nama), b = hit && hit.b, cat = catatan(id);
            const dariSp = p.kontrak && D.masuk.find((r) => r.id === `kb_${p.kontrak}_${i}`);
            const h = x.ppnTarif != null ? r2((Number(x.harga) || 0) * (1 + (Number(x.ppnTarif) || 0))) : (b && hargaAcuan(b.id)) || r2(x.harga);
            calon.push({ id, teks: x.nama, info: `SPJ LS termin ${p.termin || "-"}${ks.length > 1 ? ", pengiriman ke-" + (ki + 1) : ""} · ${k.tanggal || p.tanggal} · ${p.status || "Draf"}${dariSp ? " · sudah dimasukkan dari Kontrak (SP) bulan " + BLN[(dariSp.bulan || 1) - 1] + " — jangan dobel" : ""}${cat}`,
              barang: b ? b.id : "", jumlah: v, harga: h, ket: "SPJ LS termin " + (p.termin || "-"), noBast: k.noBasthp || "", tglBast: k.tanggal || p.tanggal || "", centang: !!b && !dariSp && !/sudah dimasukkan/.test(cat) });
          });
        });
      });
      if (!calon.length) return App.toast(gagal.length ? "Data SPJ tidak bisa dibaca dengan akun ini." : `Tidak ada barang dari SPJ GU (belanja toko / meterai) maupun SPJ LS (pengiriman) di sub-kegiatan ini pada ${BLN[m - 1]} ${T}.`, 7000);
      const pilih = await pilihCalon("⤓ Barang Masuk dari SPJ — " + BLN[m - 1] + " " + T,
        "Barang dari SPJ GU (belanja toko / meterai, menurut tanggal dibayar) dan SPJ LS (menurut tanggal pengiriman / BA Serah Terima). Barang yang bukan persediaan (mis. makan minum, BBM) cukup tidak dicentang.", calon);
      if (pilih) terapkan(pilih, false);
    }
    function calonKontrak() {
      const batas = batasBulan();
      // hanya SP yang sudah terbit s.d. akhir bulan terpilih
      const ks = D.kontrak.filter((c) => c.kegiatan === st.sub && (c.rincian || []).length && !(c.tglSp && c.tglSp > batas));
      const m = Number(st.bulan), calon = [];
      // jumlah menurut adendum yang sudah dibuat pada bulan ini (riwayat AD01, AD02 …; cadangan: jumlah sebelum adendum)
      const jumlahPada = (x, c) => {
        if (Array.isArray(x.riwayat) && x.riwayat.length) { const r = x.riwayat.filter((q) => !q.t || q.t <= batas).pop(); if (r) return Number(r.v) || 0; }
        if (c.tglAdendum && c.tglAdendum > batas && x.jumlahLama != null) return Number(x.jumlahLama) || 0;
        return Number(x.jumlah) || 0;
      };
      ks.forEach((c) => (c.rincian || []).forEach((x, i) => {
        if (!x.nama || /ongkos kirim/i.test(x.nama)) return;
        const id = `kb_${c.id}_${i}`;
        const lain = D.masuk.find((r) => r.id === id);
        const tautan = D.barang.find((q) => (q.kontrak || {})[`${T}|${c.id}`] && (norm(q.nama) === norm(x.nama) || (q.alias || []).some((z) => norm(z) === norm(x.nama))));
        const hit = tautan ? { b: tautan, pasti: true } : cariBarang(x.nama), b = hit && hit.b;
        const ent = b && (b.kontrak || {})[`${T}|${c.id}`];
        const h = r2(ent && ent.h ? ent.h : (x.harga || 0) * (/\d/.test(x.ppn || "") ? 1.11 : 1));
        const diBulanLain = lain && Number(lain.bulan) !== m;
        const jml = jumlahPada(x, c);
        const catAd = c.noAdendum ? (jml !== (Number(x.jumlah) || 0) ? " · volume sebelum adendum (adendum " + (c.tglAdendum || "") + ")" : " · sesudah adendum") : "";
        calon.push({ id, teks: x.nama, info: "SP " + (c.noSp || c.paket || "") + (c.tglBast || c.tglSp ? " · " + (c.tglBast || c.tglSp) : "") + catAd + (diBulanLain ? " · sudah dimasukkan bulan " + BLN[(lain.bulan || 1) - 1] + " (dicentang = dipindah ke bulan ini)" : BARIS.some((r) => r.id === id) ? " · sudah ada di daftar" : ""),
          barang: b ? b.id : "", jumlah: jml, harga: h, ket: "SP " + (c.noSp || c.paket || ""), centang: !!b && !diBulanLain && jml > 0 });
      }));
      return calon;
    }
    // barang DPA yang belum dikontrakkan (sub-kegiatan sudah punya SP): ditawarkan TANPA centang
    function calonBelumKontrak(daftar) {
      const m = Number(st.bulan), A = acuan(), sudah = {};
      // pembelian di luar SP (bukan dari "Input dari Kontrak") pada bulan lain
      D.masuk.filter((r) => r.kegiatan === st.sub && r.jenis !== "Saldo awal" && Number(r.bulan) !== m && !String(r.id || "").startsWith("kb_")).forEach((r) => (sudah[r.barang] = (sudah[r.barang] || 0) + (Number(r.jumlah) || 0)));
      return daftar.map((b) => {
        const p = A.peta[b.id], vK = p.kontrak ? p.kontrak.v : 0;
        const sisa = Math.max(0, r2(p.dpa.v - vK - (sudah[b.id] || 0)));
        return { teks: b.nama, info: "DPA — belum dikontrakkan · DPA " + App.rp(p.dpa.v) + " " + (b.satuan || "") + (vK ? " · kontrak " + App.rp(vK) : "") + (sudah[b.id] ? " · sudah dibeli di luar SP " + App.rp(sudah[b.id]) : ""),
          barang: b.id, jumlah: sisa, harga: r2(p.dpa.h), ket: "DPA (belum dikontrakkan)", centang: false };
      });
    }
    // barang DPA (sub-kegiatan belum berkontrak; atau Benda Pos yang memang tanpa kontrak)
    function calonDpa(daftar) {
      const A = acuan(), m = Number(st.bulan);
      // jumlah awal = volume DPA dikurangi yang sudah dibeli bulan lain (boleh diubah sesudahnya)
      const sudah = {};
      D.masuk.filter((r) => r.kegiatan === st.sub && r.jenis !== "Saldo awal" && Number(r.bulan) !== m).forEach((r) => (sudah[r.barang] = (sudah[r.barang] || 0) + (Number(r.jumlah) || 0)));
      return daftar.map((b) => {
        const t = A.peta[b.id].dpa, sisa = Math.max(0, r2((t.v || 0) - (sudah[b.id] || 0)));
        return { teks: b.nama, info: "DPA " + App.rp(t.v) + " " + (b.satuan || "") + (sudah[b.id] ? " · sudah dibeli " + App.rp(sudah[b.id]) : ""), barang: b.id, jumlah: sisa, harga: r2(t.h), ket: "", centang: sisa > 0 };
      });
    }
    /* Keluar: barang kontrak / DPA sub-kegiatan → jumlah keluar = stok yang ada (bisa diubah);
       barang yang belum ada stoknya ikut ditampilkan (tidak dicentang) supaya terlihat belum dibeli. */
    async function keluarOtomatis(A, nihil) {
      const s = stok(), calon = [], sudah = new Set();
      Object.entries(s).filter(([, v]) => v > 0).forEach(([k, v]) => {
        const [bid, h] = k.split("|");
        sudah.add(bid);
        calon.push({ teks: (D.petaBarang[bid] || {}).nama || "", info: "stok " + App.rp(v) + (A.peta[bid] && A.peta[bid].tampil ? "" : " · di luar kontrak / DPA"), barang: bid, jumlah: v, harga: Number(h), ket: "", centang: true });
      });
      D.barang.filter((b) => A.peta[b.id] && A.peta[b.id].tampil && !sudah.has(b.id) && !(nihil && nihil.has(kelB(b)))).forEach((b) => {
        const t = A.peta[b.id].kontrak || A.peta[b.id].dpa;
        calon.push({ teks: b.nama, info: "stok 0 — belum ada Barang Masuk (" + (A.peta[b.id].kontrak ? "kontrak" : "DPA") + ")", barang: b.id, jumlah: 0, harga: r2(t.h), ket: "", centang: false });
      });
      if (!calon.length) return App.toast("Sub-kegiatan ini belum punya barang kontrak / DPA maupun stok.", 6000);
      const pilih = await pilihCalon("⤓ Barang Keluar dari " + (A.adaKontrak ? "Kontrak (SP)" : "DPA") + " — sesuai stok",
        "Jumlah keluar awal = stok yang ada (saldo awal bulan + barang masuk bulan ini); ubah sesuai pemakaian sebenarnya. Barang yang stoknya 0 belum dibeli.", calon);
      if (pilih) terapkan(pilih, true);
    }

    /* Keluar = barang masuk bulan ini (tanpa Saldo awal). Tiap catatan masuk punya pasangan kl_<id masuk>.
       Barang yang sudah terisi dengan jumlah lain tidak dicentang. */
    async function keluarSamaMasuk() {
      const m = Number(st.bulan), grup = {}, kunci = (r) => r.barang + "|" + r2(r.harga);
      D.masuk.filter((r) => r.kegiatan === st.sub && Number(r.bulan) === m && r.jenis !== "Saldo awal" && Number(r.jumlah) > 0).forEach((r) => (grup[kunci(r)] = grup[kunci(r)] || []).push(r));
      if (!Object.keys(grup).length) return App.toast(`Belum ada Barang Masuk ${BLN[m - 1]} ${T} yang tersimpan di sub-kegiatan ini.`, 6000);
      const calon = [];
      let sudahSama = 0;
      Object.entries(grup).forEach(([k, rs]) => {
        const jml = r2(rs.reduce((s, r) => s + Number(r.jumlah), 0)), ada = BARIS.filter((r) => r.barang && kunci(r) === k), isi = r2(ada.reduce((s, r) => s + (Number(r.jumlah) || 0), 0));
        if (ada.length && isi === jml) { sudahSama++; return; }
        calon.push({ k, rs, asal: rs[0].barang, teks: (D.petaBarang[rs[0].barang] || {}).nama || "", info: "masuk " + App.rp(jml) + (isi ? " · sudah diisi keluar " + App.rp(isi) + " (dicentang = diganti)" : ""), barang: rs[0].barang, jumlah: jml, harga: r2(rs[0].harga), ket: "Sama dengan barang masuk", centang: !isi });
      });
      if (!calon.length) return App.toast("Barang keluar sudah sama dengan barang masuk bulan ini.", 5000);
      const pilih = await pilihCalon("= Barang Keluar sama dengan Barang Masuk — " + BLN[m - 1] + " " + T, "Jumlah dan harga keluar = barang masuk bulan ini." + (sudahSama ? ` ${sudahSama} barang sudah sama, tidak ditampilkan.` : ""), calon);
      if (!pilih || !pilih.length) return;
      pilih.forEach((c) => {
        if (c.barang !== c.asal) return BARIS.push({ barang: c.barang, jumlah: c.jumlah, harga: c.harga, ket: "", jenisM: "Pembelian" });
        BARIS = BARIS.filter((r) => !(r.barang && kunci(r) === c.k));
        c.rs.forEach((r) => { const id = "kl_" + r.id; BARIS = BARIS.filter((x) => x.id !== id); BARIS.push({ id, asli: D.keluar.find((x) => x.id === id), barang: r.barang, jumlah: Number(r.jumlah), harga: r2(r.harga), ket: c.ket, jenisM: "Pembelian" }); });
      });
      App.toast(`${pilih.length} barang masuk ke daftar — periksa lalu 💾 Simpan.`, 6000);
      gambar();
    }

    /* ---------- Excel ---------- */
    /* Format Excel rapi untuk diisi lalu diunggah kembali (⤒ Upload Excel):
       Masuk : barang yang boleh dibeli sub-kegiatan ini (barang kontrak; bila belum berkontrak barang DPA; Benda Pos dari DPA),
               dikelompokkan per rekening, kolom No. & Tanggal BAST/BASTHP.
       Keluar: barang yang ada stoknya bulan ini (harga = harga saat masuk). */
    async function unduhFormat() {
      const A = acuan(), m = Number(st.bulan), urut = P.urutKelompok();
      let daftar;
      if (MASUK) daftar = D.barang.filter((b) => A.peta[b.id] && A.peta[b.id].tampil).map((b) => ({ b, h: r2((A.peta[b.id].kontrak || A.peta[b.id].dpa).h) }));
      else daftar = Object.entries(stok()).filter(([, v]) => v > 0).map(([k, v]) => { const [bid, h] = k.split("|"); return { b: D.petaBarang[bid] || { nama: bid }, h: Number(h), stok: v }; });
      const posisi = (k) => { const i = urut.indexOf(k || ""); return i < 0 ? 99 : i; };
      daftar.sort((x, y) => posisi(kelB(x.b)) - posisi(kelB(y.b)) || String(x.b.nama).localeCompare(y.b.nama, "id"));
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js");
      const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet(MASUK ? "Barang Masuk" : "Barang Keluar", { pageSetup: { paperSize: 14, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
      // kolom (huruf Excel): Masuk  A No · B Kode Rek · C Rekening · D Nama · E Satuan · F Volume · G Harga · H Jumlah (=F×G) · I No. BAST · J Tgl BAST · K Ket
      //                      Keluar A No · B Kode Rek · C Rekening · D Nama · E Satuan · F Stok · G Volume Keluar · H Harga · I Jumlah (=G×H) · J Ket
      const kolom = MASUK ? ["No", "Kode Rekening", "Rekening", "Nama Barang", "Satuan", "Volume", "Harga Satuan (Rp, termasuk PPN)", "Jumlah (Rp)", "No. BAST / BASTHP", "Tanggal BAST (tgl-bln-thn)", "Keterangan (SP / nota)"]
        : ["No", "Kode Rekening", "Rekening", "Nama Barang", "Satuan", "Stok", "Volume Keluar", "Harga Satuan (Rp)", "Jumlah (Rp)", "Keterangan"];
      const lebar = MASUK ? [5, 21, 24, 44, 9, 11, 20, 22, 22, 14, 24] : [5, 21, 24, 44, 9, 11, 12, 20, 22, 26];
      const kVol = MASUK ? "F" : "G", kHarga = MASUK ? "G" : "H", kJml = MASUK ? "H" : "I";
      const iVol = MASUK ? 6 : 7, iHarga = MASUK ? 7 : 8, iJml = MASUK ? 8 : 9;   // nomor kolom (1 = A)
      // format akuntansi (rupiah) dan angka akuntansi tanpa simbol
      const AKUN_RP = '_-"Rp"* #,##0.00_-;-"Rp"* #,##0.00_-;_-"Rp"* "-"??_-;_-@_-';
      const AKUN_VOL = '_-* #,##0.00_-;-* #,##0.00_-;_-* "-"??_-;_-@_-';   // 2 desimal: volume 20,5 tidak tampil dibulatkan
      ws.columns = lebar.map((w) => ({ width: w }));
      const n = kolom.length, garis = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
      const judul = (r, t, opsi) => { ws.mergeCells(r, 1, r, n); const c = ws.getCell(r, 1); c.value = t; c.font = Object.assign({ name: "Arial", size: 10 }, opsi || {}); c.alignment = { wrapText: true, vertical: "top" }; };
      judul(1, (MASUK ? "FORMAT BARANG MASUK (PEMBELIAN) — sesuai BAST / BASTHP" : "FORMAT BARANG KELUAR (PEMAKAIAN)"), { bold: true, size: 12 });
      judul(2, "Sub Kegiatan : " + ((A.k.kode ? A.k.kode + " " : "") + (A.k.nama || "")) + "     ·     Bulan : " + BLN[m - 1] + " " + T, { bold: true });
      judul(3, MASUK ? "Petunjuk: isi kolom Volume sesuai BAST (harga boleh diubah bila berbeda, termasuk PPN). Kolom Jumlah, Jumlah per rekening dan Jumlah keseluruhan terhitung otomatis (rumus). No. & Tanggal BAST boleh diisi per baris — satu BAST boleh untuk beberapa rekening. Baris yang Volume-nya kosong tidak diambil. Jangan ubah judul kolom (baris 5), lalu unggah lewat tombol ⤒ Upload Excel BAST."
        : "Petunjuk: isi kolom Volume Keluar (tidak boleh melebihi Stok). Kolom Jumlah dan total terhitung otomatis (rumus). Baris yang Volume Keluar-nya kosong tidak diambil. Jangan ubah judul kolom (baris 5), lalu unggah lewat tombol ⤒ Upload Excel.", { italic: true, size: 9 });
      ws.getRow(3).height = 32;
      const hr = ws.getRow(5);
      kolom.forEach((t, i) => { const c = hr.getCell(i + 1); c.value = t; c.font = { name: "Arial", size: 10, bold: true }; c.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8E8E8" } }; c.border = garis; });
      hr.height = 32;
      const rekKel = K.rekeningKelompok || {};
      const KUNING = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF8DC" } }, ABU = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F2F2" } };
      // baris barang, dikelompokkan per rekening + baris "Jumlah <rekening>" (rumus SUM) + "JUMLAH KESELURUHAN"
      let r = 6, no = 0;
      const selSub = [];
      const grupList = [];
      daftar.forEach((x) => { const g = grupList[grupList.length - 1]; if (g && g.kel === kelB(x.b)) g.isi.push(x); else grupList.push({ kel: kelB(x.b), isi: [x] }); });
      grupList.forEach((g) => {
        const awal = r;
        g.isi.forEach((x) => {
          no++;
          const nilai = MASUK ? [no, rekKel[kelB(x.b)] || "", kelB(x.b), x.b.nama, x.b.satuan || "", null, x.h, null, "", null, ""]
            : [no, rekKel[kelB(x.b)] || "", kelB(x.b), x.b.nama, x.b.satuan || "", x.stok, null, x.h, null, ""];
          const row = ws.getRow(r);
          nilai.forEach((v, j) => {
            const c = row.getCell(j + 1), kol = j + 1;
            c.value = kol === iJml ? { formula: `IFERROR(${kVol}${r}*${kHarga}${r},0)` } : v;
            c.border = garis; c.font = { name: "Arial", size: 10 };
            if (MASUK ? [6, 7, 9, 10, 11].includes(kol) : [7, 8, 10].includes(kol)) c.fill = KUNING;   // kolom yang diisi
            if (kol === iVol || (!MASUK && kol === 6)) c.numFmt = AKUN_VOL;
            if (kol === iHarga || kol === iJml) c.numFmt = AKUN_RP;
            if (MASUK && kol === 10) { c.numFmt = "dd-mm-yyyy"; c.alignment = { horizontal: "center" }; }
          });
          r++;
        });
        // jumlah per rekening belanja
        const row = ws.getRow(r);
        ws.mergeCells(r, 2, r, iJml - 1);
        row.getCell(2).value = "Jumlah " + (rekKel[g.kel] ? rekKel[g.kel] + " " : "") + (g.kel || "(tanpa rekening)");
        row.getCell(iJml).value = { formula: `SUM(${kJml}${awal}:${kJml}${r - 1})` };
        for (let k = 1; k <= n; k++) { const c = row.getCell(k); c.border = garis; c.fill = ABU; c.font = { name: "Arial", size: 10, bold: true }; }
        row.getCell(iJml).numFmt = AKUN_RP;
        selSub.push(kJml + r);
        r++;
      });
      if (daftar.length) {
        const row = ws.getRow(r);
        ws.mergeCells(r, 1, r, iJml - 1);
        row.getCell(1).value = "JUMLAH KESELURUHAN";
        row.getCell(1).alignment = { horizontal: "center" };
        row.getCell(iJml).value = { formula: selSub.length ? selSub.join("+") : "0" };
        for (let k = 1; k <= n; k++) { const c = row.getCell(k); c.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "double" }, right: { style: "thin" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E0E0" } }; c.font = { name: "Arial", size: 10, bold: true }; }
        row.getCell(iJml).numFmt = AKUN_RP;
      } else judul(6, MASUK ? "(Sub-kegiatan ini belum punya barang kontrak / DPA — tulis sendiri nama barangnya di kolom Nama Barang.)" : "(Tidak ada stok bulan ini.)", { italic: true });
      wb.calcProperties.fullCalcOnLoad = true;   // rumus langsung dihitung saat dibuka
      ws.views = [{ state: "frozen", ySplit: 5 }];
      ws.pageSetup.printTitlesRow = "5:5";
      const buf = await wb.xlsx.writeBuffer();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      a.download = `Format ${MASUK ? "Barang Masuk (BAST)" : "Barang Keluar"} ${A.k.kode || ""} ${BLN[m - 1]} ${T}.xlsx`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    }
    // angka dari sel Excel: angka asli dipakai apa adanya; teks "1.250,5" dibaca format Indonesia
    const angkaSel = (v) => (typeof v === "number" ? v : App.angka(String(v || "").replace(/^Rp\.?\s*/i, "")));
    // tanggal dari sel Excel (tanggal asli / "05-03-2026" / "05/03/2026" / "2026-03-05") → "2026-03-05"
    const tanggalSel = (v) => {
      if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}`;
      if (typeof v === "number" && v > 20000) { const d = new Date(Math.round((v - 25569) * 86400000)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`; }
      const s = String(v || "").trim();
      let x = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (x) return `${x[1]}-${x[2].padStart(2, "0")}-${x[3].padStart(2, "0")}`;
      x = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); if (x) return `${x[3]}-${x[2].padStart(2, "0")}-${x[1].padStart(2, "0")}`;
      return "";
    };
    async function unggahExcel(f) {
      await App.muatSkrip("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" });
      const hIdx = rows.findIndex((r) => r.some((c) => /nama|barang|uraian/i.test(String(c))) && r.some((c) => /jumlah|volume|qty|banyak/i.test(String(c))));
      if (hIdx < 0) return App.toast("Kolom Nama Barang & Jumlah tidak ditemukan. Gunakan “unduh format Excel”.", 7000);
      const H = rows[hIdx].map((c) => String(c));
      const col = (re, bukan) => H.findIndex((c) => re.test(c) && !(bukan && bukan.test(c)));
      const cN = col(/nama barang|^nama|uraian/i) >= 0 ? col(/nama barang|^nama|uraian/i) : col(/barang/i, /kode/i);
      // kolom banyaknya barang: "Volume" (format baru) atau "Jumlah" yang bukan nilai rupiah (format lama / BAST lain)
      const cariVol = (re) => col(re, /rp|nilai|harga|stok/i);
      const cJ = [!MASUK && cariVol(/volume keluar|jumlah keluar|keluar/i), cariVol(/volume|vol\b|qty|banyak|kuantitas/i), cariVol(/jumlah/i)].find((x) => x !== false && x >= 0);
      const cH = col(/harga/i), cB = col(/no\.?\s*bast|nomor bast|bast/i, /tanggal|tgl/i), cT = col(/tanggal|tgl/i), cK = col(/ket|nota/i, /bast/i);
      const calon = [];
      rows.slice(hIdx + 1).forEach((r) => {
        const nama = String(r[cN] || "").trim(), jml = angkaSel(r[cJ]);
        if (!nama || !jml || /^(jumlah|total)/i.test(nama)) return;
        const hit = cariBarang(nama), b = hit && hit.b;
        const noBast = MASUK && cB >= 0 ? String(r[cB] || "").trim() : "", tglBast = MASUK && cT >= 0 ? tanggalSel(r[cT]) : "";
        calon.push({ teks: nama, info: [b && !hit.pasti ? "dikenali sebagai “" + b.nama + "” — periksa" : "", noBast ? "BAST " + noBast + (tglBast ? " (" + tglBast.split("-").reverse().join("-") + ")" : "") : ""].filter(Boolean).join(" · "),
          barang: b ? b.id : "", jumlah: jml, harga: cH >= 0 && angkaSel(r[cH]) ? angkaSel(r[cH]) : b ? hargaAcuan(b.id) : "", ket: cK >= 0 && r[cK] ? String(r[cK]) : "", centang: !!b, noBast, tglBast });
      });
      if (!calon.length) return App.toast("Tidak ada baris barang ber-jumlah di " + f.name + ".", 6000);
      const pilih = await pilihCalon("⤒ Barang dari " + f.name, MASUK ? "Bila kolom harga kosong dipakai harga kontrak / DPA. Harga harus termasuk PPN." : "Bila kolom harga kosong dipakai harga stok.", calon);
      if (pilih) terapkan(pilih, false);
    }

    /* ---------- simpan ---------- */
    async function simpan(tombol) {
      bacaIsian();
      const m = Number(st.bulan), kini = new Date().toISOString(), o = oleh();
      for (const r of BARIS) {
        if (!r.barang && (r.jumlah || r.harga)) return App.toast("Ada baris tanpa barang — pilih barangnya atau hapus barisnya.", 6000);
        if (r.barang && !r.jumlah) return App.toast("“" + (D.petaBarang[r.barang] || {}).nama + "”: isi jumlahnya.", 6000);
        if (r.barang && !r.harga) return App.toast("“" + (D.petaBarang[r.barang] || {}).nama + "”: isi harga satuannya.", 6000);
      }
      const isi = BARIS.filter((r) => r.barang && r.jumlah);
      if (MASUK) {
        // barang dari SP/kontrak tahun ini semestinya "Pembelian", bukan "Saldo awal" (sisa stok tahun lalu)
        const saSp = isi.filter((r) => r.jenisM === "Saldo awal" && (String(r.id || "").startsWith("kb_") || /^SP /.test(r.ket || "")));
        if (saSp.length && !confirm(`${saSp.length} barang dari kontrak/SP dipilih berjenis “Saldo awal”.\nSaldo awal = sisa stok akhir tahun lalu — tidak dihitung sebagai pembelian (Monitoring & realisasi kontrak menganggapnya belum diinput).\n\nBarang dari SP tahun ${T} semestinya berjenis “Pembelian”.\nTetap simpan sebagai Saldo awal?`)) return;
        // No. & tanggal BAST/BASTHP per rekening belanja (pembelian)
        const kelBeli = [...new Set(isi.filter((r) => (r.jenisM || "Pembelian") === "Pembelian").map(kelDari))];
        const kosong = kelBeli.filter((k) => !(BAST[k] && BAST[k].no && !BAST[k].no.includes(TITIK.trim()) && BAST[k].tgl));
        if (kosong.length && !confirm(`No. / tanggal BAST (BASTHP) belum diisi untuk rekening:\n${kosong.map((k) => "• " + (rekKel[k] ? rekKel[k] + " " : "") + k).join("\n")}\n\nTetap simpan tanpa BAST?`)) return;
        const beda = kelBeli.filter((k) => BAST[k] && /^\d{4}-\d{2}/.test(BAST[k].tgl || "") && (Number(BAST[k].tgl.slice(5, 7)) !== m || Number(BAST[k].tgl.slice(0, 4)) !== Number(T)));
        if (beda.length && !confirm(`Tanggal BAST rekening ${beda.join(", ")} tidak di bulan ${BLN[m - 1]} ${T}.\nBarang masuk dicatat menurut bulan BAST — tetap simpan di ${BLN[m - 1]}?`)) return;
      }
      if (!MASUK) {
        const s = stok(), tot = {};
        isi.forEach((r) => { const k = r.barang + "|" + r2(r.harga); tot[k] = (tot[k] || 0) + Number(r.jumlah); });
        const lebih = Object.keys(tot).filter((k) => tot[k] > (s[k] || 0) + 1e-9);
        if (lebih.length && !confirm(`${lebih.length} barang keluar melebihi stok sub-kegiatan ini (saldo awal bulan + barang masuk). Tetap simpan?`)) return;
      }
      const simpanL = isi.map((r) => {
        const lama = r.asli || null;
        const d = Object.assign({}, lama || {}, {
          id: r.id || (MASUK ? "m_" : "k_") + App.uid(), tahun: T, bulan: (MASUK && r.jenisM === "Saldo awal") ? 1 : m, kegiatan: st.sub,
          barang: r.barang, jumlah: Number(r.jumlah), harga: r2(r.harga), _oleh: o, _waktu: kini,
          _dibuatOleh: (lama && lama._dibuatOleh) || o, _dibuatWaktu: (lama && lama._dibuatWaktu) || kini,
        });
        if (MASUK) {
          d.jenis = r.jenisM || "Pembelian"; d.sumber = r.ket;
          const bs = d.jenis === "Pembelian" ? BAST[kelDari(r)] || {} : {};
          d.noBast = bs.no || ""; d.tglBast = bs.tgl || "";
        } else d.keterangan = r.ket;
        return d;
      });
      const idBaru = new Set(simpanL.map((d) => d.id));
      const hapusL = ASLI.filter((r) => !idBaru.has(r.id)).map((r) => r.id);
      tombol.disabled = true;
      try {
        if (simpanL.length) await App.db.simpanBanyak(KOL, simpanL);
        if (hapusL.length) await App.db.hapusBanyak(KOL, hapusL);
        const nih = NIHIL.find((x) => x.kegiatan === st.sub && Number(x.bulan) === m);
        if (nih && simpanL.length) { await App.db.hapus("nihil", nih.id).catch(() => {}); NIHIL = NIHIL.filter((x) => x.id !== nih.id); }
        App.db.lupakan(KOL);
        D = await P.muat();
        muatBaris();
        App.toast(`✅ Tersimpan: ${simpanL.length} baris${hapusL.length ? ", " + hapusL.length + " dihapus" : ""}.`, 5000);
        gambar();
      } catch (x) {
        tombol.disabled = false;
        App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin menyimpan." : "Gagal menyimpan: " + x.message, 7000);
      }
    }

    /* ---------- Admin: NIHIL per rekening belanja (centang) — untuk bulan ini atau seluruh tahun ---------- */
    function nihilRekening() {
      const m = Number(st.bulan), A = acuan(), rekKel = K.rekeningKelompok || {};
      const idBulan = `nr_${st.sub}_${T}_${m}`, idTahun = `nr_${st.sub}_${T}_0`;
      const dBulan = NR.find((x) => x.id === idBulan), dTahun = NR.find((x) => x.id === idTahun);
      const adaDi = (k) => D.barang.some((b) => A.peta[b.id] && kelB(b) === k && (A.peta[b.id].dpa || A.peta[b.id].kontrak));
      const transaksi = (k) => D.masuk.concat(D.keluar).some((r) => r.kegiatan === st.sub && Number(r.bulan) === m && kelDari(r) === k);
      const dlg = document.createElement("dialog");
      dlg.style.width = "min(760px, calc(100vw - 24px))";
      const baris = (P.urutKelompok() || []).map((k) => {
        const ditahun = (dTahun && (dTahun.rekening || []).includes(k)), dibulan = (dBulan && (dBulan.rekening || []).includes(k));
        return `<tr><td class="tengah"><input type="checkbox" data-rek="${App.esc(k)}"${ditahun || dibulan ? " checked" : ""}></td><td class="kecil">${App.esc(rekKel[k] || "")}</td><td>${App.esc(k)}</td>
          <td class="kecil">${adaDi(k) ? "✓ ada di DPA / kontrak" : "—"}${transaksi(k) ? ' · <span style="color:var(--bahaya)">ada transaksi bulan ini</span>' : ""}${ditahun ? " · nihil seluruh tahun" : dibulan ? " · nihil bulan ini" : ""}</td></tr>`;
      }).join("");
      dlg.innerHTML = `<div class="dialog-kepala">∅ Nihil per rekening belanja<div class="kecil">${App.esc((A.k.kode || "") + " " + (A.k.nama || ""))}</div></div>
        <div class="dialog-isi" style="max-height:70vh">
          <p class="kecil">Centang rekening belanja persediaan yang <b>nihil</b> (tidak ada pembelian maupun pemakaian). Barang rekening itu tidak ditagihkan di laporan & monitoring, dan laporan diberi keterangan NIHIL.</p>
          <div class="baris-alat"><label><input type="radio" name="cakup" value="bulan"${dTahun ? "" : " checked"}> Bulan ${App.esc(BLN[m - 1])} ${T} saja</label>
            <label><input type="radio" name="cakup" value="tahun"${dTahun ? " checked" : ""}> Seluruh tahun ${T}</label></div>
          <div class="tabel-bungkus"><table><thead><tr><th>Nihil</th><th>Kode rekening</th><th>Rekening belanja</th><th>Keterangan</th></tr></thead><tbody>${baris}</tbody></table></div>
        </div>
        <div class="dialog-kaki"><span style="flex:1"></span><button class="tombol" type="button" data-tutup>Batal</button><button class="tombol utama" type="button" data-ok>💾 Simpan</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("close", () => dlg.remove());
      dlg.querySelector("[data-tutup]").onclick = () => dlg.close();
      dlg.querySelector("[data-ok]").onclick = async () => {
        const rek = [...dlg.querySelectorAll("[data-rek]:checked")].map((x) => x.dataset.rek);
        const tahun = dlg.querySelector('[name="cakup"]:checked').value === "tahun";
        const ada = rek.filter(transaksi);
        if (ada.length && !confirm(`Rekening ${ada.join(", ")} sudah punya transaksi bulan ini. Tetap nyatakan nihil?`)) return;
        try {
          const id = tahun ? idTahun : idBulan, lain = tahun ? idBulan : idTahun;
          if (rek.length) await App.db.simpan("nihilrek", { id, kegiatan: st.sub, tahun: T, bulan: tahun ? 0 : m, rekening: rek, _oleh: oleh(), _waktu: new Date().toISOString() });
          else if (NR.some((x) => x.id === id)) await App.db.hapus("nihilrek", id);
          // pilihan cakupan lain untuk sub-kegiatan ini dihapus supaya tidak bertumpuk
          if (NR.some((x) => x.id === lain)) await App.db.hapus("nihilrek", lain);
          App.db.lupakan("nihilrek");
          NR = await App.db.semua("nihilrek").catch(() => []);
          dlg.close();
          App.toast(rek.length ? `✅ ${rek.length} rekening dinyatakan nihil (${tahun ? "seluruh tahun " + T : BLN[m - 1] + " " + T}).` : "Nihil per rekening dibatalkan.", 5000);
          gambar();
        } catch (x) { App.toast("Gagal menyimpan: " + x.message, 7000); }
      };
      dlg.showModal();
    }
    async function nyatakanNihil() {
      const m = Number(st.bulan);
      const adaM = D.masuk.some((r) => r.kegiatan === st.sub && r.jenis !== "Saldo awal" && Number(r.bulan) === m);
      const adaK = D.keluar.some((r) => r.kegiatan === st.sub && Number(r.bulan) === m);
      if (adaM || adaK || BARIS.length) return App.toast(`Bulan ${BLN[m - 1]} masih ada barang masuk / keluar untuk sub-kegiatan ini — kosongkan dulu bila memang nihil.`, 7000);
      if (!confirm(`Nyatakan ${BLN[m - 1]} ${T} NIHIL untuk sub-kegiatan ini?\n(tidak ada barang masuk dan tidak ada barang keluar)`)) return;
      const d = { id: `nihil_${st.sub}_${T}_${m}`, tahun: T, bulan: m, kegiatan: st.sub, _oleh: oleh(), _waktu: new Date().toISOString() };
      try { await App.db.simpan("nihil", d); NIHIL = NIHIL.filter((x) => x.id !== d.id).concat([d]); gambar(); }
      catch (x) { App.toast(/permission|insufficient/i.test(x.message || "") ? "Akun Anda tidak punya izin." : "Gagal: " + x.message, 7000); }
    }

    if (opsi.tertanam) {   // sub-kegiatan & bulan dipilih di halaman induk
      el.innerHTML = '<div class="wadah-trx"></div>';
      muatBaris();
      gambar();
      return;
    }
    el.innerHTML = `
      <h1>${MASUK ? "Barang Masuk (Pembelian)" : "Barang Keluar (Pemakaian)"}</h1>
      <p class="ket">${MASUK ? "Pilih sub-kegiatan & bulan barang diterima (BAST), lalu tambah barang, ambil dari kontrak, atau unggah Excel BAST." : "Pilih sub-kegiatan & bulan, lalu isi barang yang dipakai — atau klik “⤓ Input dari Kontrak / DPA” (terisi sesuai stok)."} ⚠ muncul bila barang di luar DPA / kontrak sub-kegiatan${MASUK ? "" : " atau melebihi stok"}.</p>
      ${App.pitaBidang()}
      <div class="kartu"><div class="baris-alat">
        <label style="flex:1;min-width:320px">Sub-kegiatan <span class="pilih-cari pilih-sub" style="display:block"><input class="c-sub" value="${App.esc((pilihSub.find((x) => x.nilai === st.sub) || {}).label || "")}" placeholder="🔍 Ketik kode atau nama…" autocomplete="off"><div class="pilih-cari-daftar" hidden></div></span></label>
        <label>Bulan <select class="c-bulan">${App.pilihanBulan().map((b) => `<option value="${b.nilai}"${b.nilai == st.bulan ? " selected" : ""}>${b.label}</option>`).join("")}</select></label>
        <a class="tombol" href="#/persediaan-sub" style="text-decoration:none">🖨 Cetak laporan</a>
      </div></div>
      <div class="wadah-trx"></div>`;
    App.pasangCari(el.querySelector(".pilih-sub"), pilihSub);
    el.querySelector(".c-sub").addEventListener("change", (e) => {
      const x = pilihSub.find((o) => o.label === e.target.value);
      if (x && x.nilai !== st.sub) { st.sub = x.nilai; muatBaris(); gambar(); }
    });
    el.querySelector(".c-bulan").onchange = (e) => { st.bulan = Number(e.target.value); muatBaris(); gambar(); };
    muatBaris();
    gambar();
  };
})();
