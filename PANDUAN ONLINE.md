# Cara membuat BERES online (gratis)

> **Sudah online di: https://beres-bs.github.io**
> (GitHub: akun `beres-bs`, repositori `beres-bs.github.io` · Firebase: proyek `beres-bappeda`)
> Panduan di bawah ini disimpan sebagai catatan, kalau suatu saat perlu membuat ulang.

Waktu yang dibutuhkan: sekitar 30–40 menit, dan cukup dilakukan sekali.
Yang diperlukan: akun Gmail (untuk membuat proyek Firebase) dan koneksi internet.
Pengguna aplikasi nanti **tidak perlu Gmail**, karena mereka masuk dengan **NIP + kata sandi**.

---

## BAGIAN A — Firebase (tempat menyimpan data + login)

1. Buka **https://console.firebase.google.com**, lalu login dengan Gmail Anda.
2. Klik **Create a project**.
   - Nama proyek: `beres-bappeda`
   - Google Analytics: **matikan**, lalu klik **Create project**.
3. Aktifkan login NIP:
   - Di menu kiri, buka **Build → Authentication**, lalu klik **Get started**.
   - Buka tab **Sign-in method**, pilih **Email/Password**, geser **Enable** (yang pertama saja), lalu klik **Save**.
   - (Di belakang layar, NIP diubah menjadi alamat login seperti `198501012010011001@beres-bappeda.id`.
     Alamat ini tidak perlu benar-benar ada.)
4. Buat database:
   - Di menu kiri, buka **Build → Firestore Database**, lalu klik **Create database**.
   - Lokasi: **asia-southeast2 (Jakarta)**. Lokasi ini tidak bisa diganti lagi nanti.
   - Pilih **Start in production mode**, lalu klik **Create**.
5. Pasang kunci keamanan:
   - Di Firestore Database, buka tab **Rules**.
   - Hapus semua isinya, tempel **seluruh isi file `aturan-firestore.txt`** dari folder aplikasi, lalu klik **Publish**.
   - Aturan ini memastikan hanya pengguna terdaftar yang bisa membaca data, dan tiap peran hanya bisa mengubah menunya sendiri.
6. Ambil kode sambungan:
   - Klik ikon ⚙️ (Project settings) di kiri atas.
   - Di bagian **Your apps**, klik ikon **</>** (Web).
   - Nama aplikasi: `beres`. **Jangan** centang Firebase Hosting. Klik **Register app**.
   - **Salin** nilai `apiKey`, `authDomain`, `projectId`, dan `appId`, lalu kirim ke Claude
     (atau isi sendiri di `config.js` bagian `firebase`).
     `apiKey` **bukan kata sandi**, jadi aman tercantum di kode.

---

## BAGIAN B — GitHub (tempat menayangkan aplikasi)

1. Buka **https://github.com**, klik **Sign up**, lalu buat akun.
   Pilih nama pengguna yang rapi, karena nama itu akan menjadi alamat web, misalnya `bappedabs`.
2. Unduh dan pasang **GitHub Desktop**: **https://desktop.github.com**. Setelah terpasang, login dengan akun GitHub.
3. Di GitHub Desktop, klik **File → Add local repository**, lalu pilih folder
   `C:\Users\Acer\OneDrive\Documents\APK Persediaan dan SPJ`.
   - Akan muncul tulisan *"not a Git repository"*. Klik **create a repository**.
   - Name: `beres`, lalu klik **Create repository**.
4. Klik **Publish repository**.
   - **Hapus centang** *Keep this code private*. GitHub Pages gratis hanya untuk repositori publik.
     Yang terlihat publik hanya kode aplikasinya. Data, NIP, dan kata sandi ada di Firebase dan tetap terkunci.
   - Klik **Publish repository**.
5. Buka **https://github.com/NAMA-ANDA/beres**, lalu buka **Settings → Pages**.
   - Source: **Deploy from a branch**
   - Branch: **main**, folder **/ (root)**, lalu klik **Save**.
   - Tunggu 1–2 menit. Akan muncul alamat **https://NAMA-ANDA.github.io/beres/**

---

## BAGIAN C — Mulai memakai

1. Buka **https://NAMA-ANDA.github.io/beres/**.
2. Karena belum ada Admin, akan muncul form **"Buat akun Admin pertama"**.
   Isi **NIP Anda**, nama, dan kata sandi, lalu klik **Buat akun Admin**.
   **Segera lakukan langkah ini setelah web online**, karena orang pertama yang mengisi form ini yang akan menjadi Admin.
3. Masuk sebagai Admin, lalu buka **Lainnya → Pengguna → + Tambah pengguna**:
   isi NIP, nama, jabatan, **peran**, dan kata sandi awal. Ulangi untuk setiap pegawai.
4. Pindahkan data dari mode coba:
   - Buka `index.html` di laptop, lalu pilih **Data & Cadangan → Unduh cadangan**.
   - Di versi online, pilih **Data & Cadangan → Pulihkan**, lalu pilih file cadangan tadi.
5. Bagikan alamat web ke pegawai. Mereka masuk dengan **NIP + kata sandi awal**,
   lalu mengganti kata sandinya sendiri (kiri bawah → **Ganti kata sandi**).
6. Di HP: buka alamatnya di Chrome, lalu pilih menu ⋮ → **Tambahkan ke layar utama**.

---

## Peran pengguna (bisa diubah di config.js)

| Peran | Lihat & cetak | Tambah / ubah |
|---|---|---|
| Admin | Semua | Semua + Pengguna + Cadangan |
| Operator SPJ | SPJ | SPJ |
| Operator Barang | Barang (Persediaan + KIB) | Barang |
| Operator SPJ & Barang | SPJ, Barang | SPJ, Barang |
| Pimpinan | SPJ, Barang | — |

Setiap baris data mencatat **siapa yang membuat dan siapa yang terakhir mengubah**, beserta waktunya.

---

## Keamanan (berlaku sejak Desember 2026)

- **Keluar otomatis**: login berakhir saat tab/browser ditutup, dan setelah **30 menit** tanpa aktivitas
  (peringatan muncul 1 menit sebelumnya). Lamanya diatur di `config.js` → `keluarOtomatisMenit`.
- **Kata sandi**: minimal 8 karakter, tidak boleh sama dengan NIP, dan tidak boleh yang mudah ditebak.
  Pengguna yang kata sandinya masih lemah akan diminta menggantinya saat masuk.
- **Catatan Aktivitas** (Lainnya → Catatan Aktivitas, khusus Admin): merekam siapa menambah, mengubah, menghapus,
  mengimpor, memindah ruangan, menetapkan pemegang, serta masuk/keluar. Catatan ini tidak bisa diubah atau dihapus.
- **Pengingat cadangan**: Beranda Admin menampilkan peringatan bila cadangan terakhir sudah 7 hari atau lebih.

> **Wajib sekali saja setelah pembaruan ini:** buka Firebase Console → Firestore Database → **Rules**,
> hapus semua isinya, tempel **seluruh isi `aturan-firestore.txt` yang terbaru**, lalu klik **Publish**.
> Tanpa langkah ini, Catatan Aktivitas dari akun selain Admin tidak tersimpan.

Pengaturan tambahan di Firebase Console (disarankan):
1. **Authentication → Settings → Authorized domains**: cukup `localhost`, `beres-bappeda.firebaseapp.com`, dan alamat GitHub Pages Anda.
2. **Authentication → Settings → User actions**: aktifkan *Email enumeration protection*.
3. **Google Cloud Console → APIs & Services → Credentials → API key**: batasi *HTTP referrers* ke alamat GitHub Pages Anda.
4. **Billing / Budget alert** (bila memakai paket berbayar): pasang batas peringatan.

---

## Pemegang Barang (Barang → Pemegang Barang)

- **Laptop & PC** dan **Kendaraan Dinas** diambil dari KIB B. Tab Laptop & PC berisi Lap Top, Note Book, P.C Unit / Komputer PC, dan Personal Computer. Jenis / nama barang dan merk selalu mengikuti KIB B. Kendaraan dinas (kode 1.3.2.02 atau bernomor polisi) **tidak masuk KIR**.
- Klik **🤝 Tetapkan** → pilih pegawai (dari Daftar Pegawai) atau isi manual, nomor/tanggal BAST, dan kelengkapan.
  Isian *Pemakai* di KIB B ikut diperbarui. Bila pegawai mutasi/pensiun, klik **↩️ Kembalikan**.
- Tab Laptop/Kendaraan punya pilihan **Semua / Sudah ada pemegang / Belum ada pemegang**. Klik kotak ringkasan
  "Belum ada pemegang" untuk melihat dan mencetak rekap barang yang belum ada pemegangnya.
- **⤒ Impor lampiran SK (Excel)**: pilih file lampiran SK lama (mis. *SK Laptop.xlsx* dan *SK Kendaraan.xlsx*, boleh sekaligus).
  Aplikasi mencocokkan setiap baris dengan barang di KIB B (no. seri, no. polisi, no. rangka/mesin, register; bila KIB tidak
  punya nomor seri → dipasangkan "≈ sejenis" menurut tahun/harga/merk — periksa tanda ≈ sebelum menyimpan).
  Periksa/ubah nomor dan tanggal SK di layar pratinjau, lalu klik Simpan. Pemegang tercatat, dan SK masuk Riwayat.
  Baris yang tidak ketemu tetap dicatat; kaitkan ke barangnya lewat **Riwayat → Ubah**.
- **Format Excel isian (semua menu)** sekarang berwarna dan berisi keterangan asal kolom (baris kecil di atas judul kolom):
  - abu-abu = jangan diubah (kunci pencocokan);
  - biru = hanya dilihat (dari KIB B);
  - kuning = isi atau perbaiki;
  - hijau = **pilih dari Daftar Pegawai** (klik panah ▼);
  - hijau muda = **NIP dan jabatan terisi otomatis** mengikuti nama yang dipilih.
  Daftar pegawai ada di lembar "Daftar Pegawai". Lembar "Petunjuk" berisi langkah mengisinya.
  Format Daftar Pegawai berisi pegawai yang sudah ada beserta 25 baris kosong. Golongan, bidang, status, dan keterangan dipilih dari daftar (▼).
- **⤓ Format Excel isian** (cara paling tepat untuk memperbaiki daftar pemegang):
  1. Di tab Laptop (atau Kendaraan), klik **⤓ Format Excel isian**. Yang terunduh adalah semua laptop/kendaraan dari KIB B
     beserta pemegang sekarang, lengkap dengan KODE BARANG dan REGISTER.
  2. Buka di Excel. Perbaiki nomor seri (kendaraan: no. polisi/rangka/mesin/BPKB), nama pemegang, NIP, dan jabatan.
     Kolom JENIS / NAMA BARANG dan MERK / TYPE (KIB B) mengikuti KIB B dan hanya untuk dilihat. Kalau salah, perbaiki di KIB B.
     Kolom **MERK / TYPE (SK)** berisi merk seperti tertulis di SK. Kolom ini boleh diisi atau diperbaiki.
     Isi juga NOMOR dan TANGGAL SK di baris atas. **Jangan ubah KODE BARANG dan REGISTER.**
     Baris yang KODE BARANG-nya kosong adalah barang dari SK lama yang tidak ditemukan di KIB B. Isi kode dan register yang benar dari menu KIB B.
  3. Simpan file, lalu klik **⤒ Impor lampiran SK (Excel)** dan pilih file itu.
     Barang dicocokkan **pasti** lewat kode + register, tanpa tebakan "≈ sejenis".
  4. Biarkan centang **🔄 Ganti hasil impor sebelumnya** aktif. Pemegang dari impor SK lama yang belum punya nomor BAST diganti
     seluruhnya oleh isi file. Pemegang yang ditetapkan manual atau sudah punya nomor BAST tidak disentuh.
  - Mengunggah file yang sama dua kali tidak membuat data dobel. SK dengan nomor dan tanggal yang sama cukup diperbarui lampirannya.
  - Nama barang dan merk/type di daftar pemegang, BAST, dan SK mengikuti **KIB B**. KIB B dari aplikasi BMD tidak memuat nomor seri laptop,
    jadi **nomor seri** diambil dari SK atau format isian.
  - **Merk / type dari SK** disimpan terpisah dan ditandai label **SK**. Pilih yang dicetak lewat **🏷️ Merk / Type dicetak**
    (di tab Laptop & PC, Kendaraan, BAST, dan SK): *Merk KIB B*, *Merk di SK*, atau *KIB B + SK*.
    Merk yang tidak dipilih tetap terlihat di layar (abu-abu dicoret) tetapi tidak ikut dicetak, PDF, Excel, maupun Word.
    Merk SK satu barang bisa diubah lewat **Riwayat → Ubah**.
  - **Nama, NIP, pangkat/golongan, dan jabatan pemegang mengikuti Daftar Pegawai** (dicari lewat NIP, lalu nama tanpa gelar).
    Pemegang yang belum ada di Daftar Pegawai ditandai **⚠** di layar (tanda ini tidak ikut dicetak) dan masih memakai tulisan dari SK.
  - Urutan kolom identitas barang di daftar, BAST, lampiran SK, dan format isian: **Kode Barang | Noreg | Tahun**.
  - **✏️ Ubah data** (setiap baris di tab Laptop & PC dan Kendaraan) memperbaiki data langsung di sumbernya:
    - jenis/nama barang, merk KIB, tahun, nomor seri / nopol / rangka / mesin / BPKB, dan kondisi → disimpan ke **KIB B**
      (Kode Barang dan Noreg tidak bisa diubah karena dipakai untuk mencocokkan dengan BMD);
    - pemegang: pilih dari Daftar Pegawai (nama, NIP, dan jabatan langsung terisi), merk menurut SK, nomor/tanggal BAST, kelengkapan, keterangan;
    - NIP dan jabatan pegawai terdaftar yang diperbaiki **ikut disimpan di Daftar Pegawai**.
    Data yang diperbaiki di aplikasi sebaiknya juga dibetulkan di aplikasi BMD.
  - Saat KIB diunggah ulang, isian yang **berbeda antara aplikasi dan file BMD ditanyakan dulu** di bagian **❓** (sebelum tombol Impor).
    Untuk setiap isian pilih **Isi aplikasi** atau **Isi BMD**, atau pakai tombol *Semua pakai isi aplikasi* / *Semua pakai isi BMD*.
    Pilihan bawaannya isi aplikasi, kecuali bila BMD juga mengubah isian itu (bawaannya isi BMD). Kode barang, register, harga,
    dan kualifikasi selalu mengikuti BMD.
  - **Keterangan per pemegang**: klik **✏️ Ubah data** pada baris barang (tab Laptop & PC atau Kendaraan), atau isi kolom
    KETERANGAN di Format Excel isian. Kotak **📝 Catatan / keterangan** di bawah daftar adalah catatan umum untuk seluruh lembar.
- **Asal isi kolom**: di bawah setiap judul kolom ada tulisan kecil (hanya di layar, tidak ikut dicetak/PDF/Excel/Word):
  **KIB B** = dari KIB (impor BMD), **SK** = dari file SK yang diunggah, **Daftar Pegawai**, atau **Aplikasi** = diisi di aplikasi.
  Sel bertanda **SK** (mis. nomor seri) berarti isinya diambil dari SK karena di KIB B kosong.
- **Mencari pegawai**: di jendela 🤝 Tetapkan dan ✏️ Ubah data, ketik sebagian nama atau NIP di kotak 🔍. Pegawai yang cocok langsung
  terpilih, dan nama, NIP, serta jabatannya ikut terisi.
- **Status SK & BAST — 📝 Draf → ✅ Berlaku → ⏹ Diganti**:
  - Dokumen baru selalu **draf**. Cetakannya bertanda **KONSEP**, dan lampiran SK draf selalu mengikuti pemegang yang aktif saat ini.
  - Setelah diperiksa, klik **📢 Terbitkan & cetak**. Dokumen dikunci: nomor, tanggal, teks, dan lampirannya dibekukan, lalu jendela cetak terbuka.
  - Saat SK baru terbit, **SK sebelumnya dengan cakupan yang sama otomatis menjadi ⏹ Diganti** dan tetap tersimpan di Riwayat (bisa dicetak ulang).
    Setiap pemegang mencatat "berdasarkan SK …", dan SK sebelumnya masuk riwayatnya.
  - Saat BAST baru terbit untuk barang yang sama, **BAST lamanya menjadi riwayat** ("BAST sebelumnya: …").
  - Bila ada yang salah setelah terbit, klik **↩ Kembalikan ke draf** (khusus SK), perbaiki, lalu terbitkan lagi.
  - **📄 SK baru dari SK ini** membuat draf baru dengan teks yang sama. Nomor dan tanggalnya dikosongkan.
  - SK hasil impor file Excel yang sudah bernomor dianggap sudah terbit.
- Tab **📄 BAST**: pilih *Laptop / Kendaraan / Semua*, lalu pilih jenisnya: *BAST perorangan*, *BAST kolektif* (berita acara +
  lampiran mendatar dengan tanda tangan penerima), atau *BAST Pengembalian*.
  - Centang barangnya, klik **🖨 Cetak konsep** untuk memeriksa, lalu klik **📢 Terbitkan & cetak**.
  - BAST perorangan: nomor dan tanggal diisi per barang di jendela yang muncul.
  - BAST kolektif: satu nomor (isi Nomor BA di atas) untuk semua barang yang dicentang.
  - Setelah **↩️ Kembalikan**, aplikasi menawarkan langsung mencetak BAST Pengembalian.
- Tab **SK Pemegang**:
  - SK boleh lebih dari satu dalam setahun. Pilih SK di daftar (✅ berlaku, 📝 draf, ⏹ diganti) atau **➕ Buat SK baru**.
  - Pilih cakupan *Laptop / Kendaraan / Semua*. Judul "tentang" dan menimbang ikut berubah.
  - Kolom *tentang* dan *pejabat* boleh di-Enter untuk memenggal baris.
  - Lampiran dicetak mendatar (landscape).
- Tab **🕘 Riwayat SK & BAST**:
  - Semua SK dan BAST kolektif beserta **statusnya**, bisa dibuka, dicetak ulang, atau dihapus.
  - Riwayat serah terima per barang: BAST yang berlaku, BAST/SK sebelumnya, pengembalian.
  - Bisa disaring Laptop / Kendaraan / Semua.
  - **🧹 Mulai riwayat dari awal…** (khusus Admin) menghapus SK dan BAST kolektif tersimpan. Nomor BAST/SK pemegang aktif ikut dikosongkan,
    sehingga semuanya bisa diterbitkan ulang dengan tertib. Pemegang dan data barang tidak dihapus. Untuk melanjutkan, ketik **MULAI**.
- Tombol **Word** mengunduh file Word asli (.docx): kertas F4, rata kiri-kanan, isi tabel rata atas, lampiran mendatar,
  kop resmi dengan logo, tanda tangan di tengah kolomnya.
- Setiap tab punya kotak **Catatan / keterangan**. Centang **Cetak keterangan** bila catatan (dan kolom Keterangan) ikut dicetak; hilangkan centangnya bila tidak.
- Penandatangan diambil dari menu **Penandatangan** (peran *Pengguna Anggaran* dan *Pengurus Barang*).
- Kop surat diambil dari `config.js` → `kop` (baris nama pemda, nama OPD per baris, alamat, logo).

## KIB — Awal dan Perubahan

- Setiap KIB punya dua tab: **📥 KIB Awal** (persis seperti file yang diunggah, tidak bisa diubah) dan
  **✏️ KIB Perubahan / Perbaikan** (data yang sedang dipakai; sel yang berbeda dari file awal diberi warna).
  Unggah ulang file KIB **sekali** agar tab KIB Awal terisi.
- Pembagian ke ruangan dilakukan di **KIR** (bukan di form KIB). Barang yang belum masuk ruangan ada di kelompok **⚠ Belum ditempatkan**.
- Saringan di atas tabel:
  - **Semua kategori barang** — kelompok menurut kode barang, mis. *1.3.2.02 Alat Angkutan*, *1.3.2.05 Alat Kantor dan Rumah Tangga*, *1.3.2.10 Komputer*.
  - **Semua nama barang** — mis. *Lap Top*, *Printer*, *Kursi Besi/Metal*. Setelah kategori dipilih, daftar nama hanya berisi barang di kategori itu.
  - **Kondisi** dan **tahun**. Semua saringan bisa digabung (mis. Komputer + Rusak Berat + 2015).
- Kotak ringkasan kondisi (Baik / Rusak Ringan / Rusak Berat) mengikuti saringan yang dipilih dan bisa diklik untuk menyaring.
- Urutkan lewat pilihan **Urut: …** (termasuk **Urut: Kategori barang** dan **Urut: Nama / jenis barang**) atau klik judul kolom (klik lagi untuk membalik urutan).
- Kata di kotak **Cari** juga mencocokkan nama kategori (mis. ketik "komputer" atau "angkutan").
- Tombol **⤓ Excel** mengekspor baris yang sedang tampil, lengkap dengan kolom Kategori barang.

## Daftar Pegawai — urutan dan absen

- Urutkan menurut nama, golongan, jabatan, NIP, bidang, dll. (pilih di "Urutkan" atau klik judul kolom).
- **🗒 Cetak Absen**: atur judul, sub-judul, baris isian (Hari/Tanggal, Kegiatan, …), cakupan (semua, per bidang
  masing-masing satu lembar, atau bidang pilihan), kolom yang ditampilkan, urutan, baris kosong tambahan, dan penandatangan.
  Bisa dicetak atau diunduh Word.

## Penandatangan & Pegawai — masa berlaku (cetak ulang tahun lalu tetap benar)

Data Pegawai dan Penandatangan dipakai untuk semua tahun. Supaya cetak ulang dokumen 2026 di tahun 2027 tetap memakai
nama, gelar, jabatan, dan pejabat tahun 2026, setiap dokumen mengambil data yang **berlaku pada tanggal dokumen** itu.

| Yang terjadi | Caranya |
|---|---|
| **Salah ketik** | **Ubah** biasa. Perbaikan ini berlaku untuk semua dokumen, termasuk dokumen lama. |
| **Gelar baru / naik pangkat / jabatan baru** (orangnya sama) | **🕘 Ganti data**: isi tanggal mulai berlaku dan data barunya. Data lama disimpan dan berlaku sampai sehari sebelum tanggal itu. |
| **Pejabat diganti orang lain** | Pejabat lama: **Ubah** lalu isi *Menjabat sampai tanggal*. Lalu **tambah** pejabat baru dengan *Menjabat mulai tanggal*. Jangan menimpa data pejabat lama. |
| **Pegawai pindah / pensiun** | **Ubah** lalu isi *Bertugas sampai tanggal*, atau pilih Keterangan "Pindah / pensiun" (tanggal terisi otomatis kemarin). |

- **⚠ Peringatan tanggal bertabrakan**:
  - Penandatangan baru/diubah yang masa jabatannya bertabrakan dengan pejabat lain akan memunculkan peringatan dan daftar pejabat yang bertabrakan.
    Yang diperiksa: peran yang sama (Pengguna Anggaran, Bendahara Pengeluaran, Pengurus Barang), jabatan yang sama persis,
    atau PPTK dengan sub-kegiatan yang sama.
  - Pilih **Batal** untuk kembali memperbaiki tanggal, atau **OK** untuk tetap menyimpan.
  - "Sampai" yang lebih awal dari "mulai" ditolak. Di **🕘 Ganti data**, tanggal yang bertabrakan dengan data lama
    atau sebelum awal masa jabatan juga ditolak.
- Kolom **Masa berlaku** menunjukkan masa jabatan dan jumlah data lama (🕘). Tabel selalu menampilkan data terbaru.
- Data lama yang salah bisa dihapus lewat **🕘 Ganti data** dengan mencentang data lama tersebut.
- Tanggal yang dipakai untuk memilih data:

  | Dokumen | Tanggal |
  |---|---|
  | KIR | Tanggal TTD. Untuk TA yang sudah lewat, bawaannya 31 Desember TA itu. |
  | Laporan Persediaan | Akhir periode laporan |
  | BAST | Tanggal BAST |
  | SK | Tanggal SK |
  | Pilihan pejabat di Kontrak | Pejabat yang menjabat pada TA yang dipilih |

- SPJ yang dibuat nanti memakai cara yang sama.

## Kolom isian

Kotak isian teks otomatis melebar/meninggi mengikuti isi tulisan, jadi teks panjang terlihat utuh saat diketik.

## Impor ulang KIB

Saat file KIB diunggah lagi, tabel **Perbandingan** menunjukkan setiap barang: **🆕 Baru**, **✏️ Berubah** (isian lama → baru),
**＝ Sama**, atau **🗑 Dihapus** (ada di aplikasi, tidak ada lagi di file). Perbandingan bisa diunduh ke Excel sebelum mengklik Impor.

### Cara terbaik agar KIB tidak dobel dan tidak ada yang tertinggal

1. Unduh KIB dari aplikasi aset (BMD) dalam bentuk **Excel** dan **PDF**, untuk semua kualifikasi sekaligus (Intra, Ekstra, Aset Lainnya).
2. Unggah **Excel** dulu di menu Impor, lalu klik **Impor**. Excel memuat angka dan nomor yang paling persis.
3. Unggah **PDF** dari tanggal yang sama, lalu klik **Impor**. PDF menambahkan kolom **Keterangan** (mis. siapa pemegang kendaraan),
   yang tidak ada di Excel. Perbedaan yang hanya soal spasi diabaikan.
4. Cek kolom **Pencocokan** di layar periksa. **✅ cocok** artinya jumlah barang dan total harga sama dengan baris "Jumlah" di file,
   jadi tidak ada yang tertinggal.
5. Jangan menambah barang BMD dengan **+ Tambah** di menu KIB. Perbaiki datanya di tab **KIB Perubahan / Perbaikan**.
   Bila dulu pernah input manual, layar periksa menampilkan **⚠ barang input manual yang sama dengan barang di file**. Biarkan centang
   **Gabungkan** aktif: baris manual diganti barang dari file, dan ruangan, keterangan, serta data Pemegang Barang-nya ikut dipindah.
6. Barang input manual yang tidak ada di file tetap disimpan, dan ditampilkan sebagai catatan supaya bisa didaftarkan di aplikasi aset.
7. Unggah ulang kapan saja (mis. setiap semester). Data tidak dobel, karena setiap barang dikenali dari kode + register (+ kualifikasi).

### Bila muncul 🆕 Baru dan 🗑 Dihapus

- **🔁 Barang berganti kode/register di BMD** (mis. reklasifikasi): aplikasi mengenalinya otomatis bila tahun dan harga sama,
  ditambah nama, merk, atau nomor pabrik/rangka/mesin/polisi yang sama. Barang itu tampil sebagai **✏️ Berubah** (kode lama → baru),
  bukan Baru + Dihapus. Ruangan, riwayat pindah ruangan, keterangan, dan data Pemegang Barang-nya ikut pindah.
- **🗑 Dihapus** = barang yang tidak ada lagi di file (mis. sudah dihapuskan atau dimutasi di BMD).
  - Klik tombol **🗑 Dihapus** di tabel Perbandingan untuk melihat barangnya, atau unduh **⤓ Excel perbandingan**.
  - Bila benar sudah tidak ada, biarkan centang **"Hapus … barang yang tidak ada lagi di file"** aktif.
  - Bila file belum lengkap atau Anda ragu, **hilangkan centangnya**. Barang tetap disimpan dan akan muncul lagi di daftar ini pada impor berikutnya.
  - Bila barang yang dihapus masih **dipegang pegawai**, namanya ditampilkan. Catat pengembaliannya di menu Pemegang Barang (↩️ Kembalikan).
- **🆕 Baru** yang tersisa = barang baru di BMD (mis. pembelian tahun ini). Aman, langsung diimpor.
- Riwayat pindah ruangan dari KIR tidak hilang saat KIB diimpor ulang.
- **🏠 Ruangan di KIR saat impor KIB** (di bagian 3. Impor). Kode ruang dari BMD sering kurang tepat, jadi ada pilihan:
  - **Masukkan dulu ke ruangan khusus “Dari KIB (belum ditata)”** (bawaan): barang baru / belum ditempatkan masuk ke ruangan ini,
    ruangan barang yang sudah ada di aplikasi tidak diubah. Centang *Pindahkan juga … barang lama* bila ingin menata ulang KIR dari awal
    (barang yang ruangannya masih mengikuti kode BMD dan belum pernah dipindah di KIR ikut masuk “Dari KIB”).
  - **Ikuti kode ruang BMD**: cara lama, ruangan “Ruang 013” dst. dibuat otomatis.
  Setelah impor, buka **KIR → Dari KIB (belum ditata)**, centang barangnya, pilih ruangan sebenarnya, lalu **Pindahkan**.

## KIR — pindah banyak barang sekaligus

Buka KIR satu ruangan, centang barang di kolom paling kiri (atau kotak di judul kolom untuk semua),
pilih ruangan tujuan, lalu klik **Pindahkan**. Riwayat pindah tersimpan di data barang dan di Catatan Aktivitas.

## KIR — dengan atau tanpa laptop & PC

Di bagian atas menu KIR ada centang **💻 Sertakan laptop & PC** (bawaannya tercentang).
Menurut Permendagri 47/2021, KIR memuat semua barang yang ada di ruangan, termasuk laptop.
- **Tercentang**: laptop, notebook, dan PC ikut tampil, dicetak, dan diunduh (PDF/Excel).
- **Tidak tercentang**: laptop & PC disembunyikan dari KIR dan ringkasan, termasuk jumlah dan nilainya.
  Pita 💻 menunjukkan berapa yang disembunyikan; pita ini tidak ikut tercetak.
Pilihan ini diingat di perangkat yang sama. Data barang tidak berubah; ini hanya pilihan tampilan dan cetak.

## KIR — semua barang, urutkan, centang

- Pilih **📋 Semua barang** di daftar ruangan, atau klik **📋 Lihat semua barang** di Ringkasan.
  Semua barang KIB B dan KIB E tampil dalam satu tabel, dengan kolom **Ruangan**.
- **Cari**: ketik nama, merk, kode, register, ruangan, atau keterangan. Bisa juga **saring** menurut Kondisi dan Ruangan.
  Nomor, jumlah, dan nilai langsung menyesuaikan dengan barang yang tampil.
- **Urutkan**: klik judul kolom, misalnya Harga, Tahun, Nama, atau Kondisi. Klik sekali lagi untuk membalik urutan (▲ / ▼).
  Cara ini juga berlaku di KIR per ruangan. Urutan bawaan adalah No. Kode Barang + Register.
- **Centang**: centang barang (atau kotak di judul kolom untuk semua yang tampil), pilih ruangan tujuan, lalu klik **Pindahkan**.
  Centang tidak hilang saat tabel diurutkan.
- Cetak, PDF, dan Excel hanya berisi barang yang tampil. Saringan yang dipakai ikut tertulis di kop.

## KIR — barang apa saja yang tidak masuk KIR

Di Ringkasan KIR ada kotak **🧮 Asal jumlah barang di KIR**. Klik kotak itu untuk melihat rinciannya:

| | Contoh |
|---|---|
| Barang di KIB B | 387 |
| − Kendaraan dinas (kode 1.3.2.02 Alat Angkutan atau bernomor polisi) | 26 |
| + Barang di KIB E (dihitung menurut kolom jumlah) | 3 |
| − Laptop & PC, hanya bila centang 💻 dimatikan | 0 |
| **= Jumlah barang di KIR** | **364** |

- Selain kendaraan dinas, semua barang KIB B masuk KIR. KIB A, C, D, dan F tidak masuk KIR karena bukan barang di dalam ruangan.
- **Penanda di KIB B**: pilih saringan **status KIR** → *Tidak masuk KIR (kendaraan dinas)*. Kolom *Status KIR* juga ikut di unduhan Excel KIB B.
- **Penanda di KIR → 📋 Semua barang**: saringan **Sumber** (KIB B / KIB E). Penghitungnya menampilkan jumlah baris dan jumlah barang,
  karena satu baris KIB E bisa berisi beberapa barang.

## KIR — kolom Ket (keterangan khusus KIR)

- **Keterangan (dari KIB)**: kolom abu-abu miring. Hanya tampil di layar, **tidak ikut** dicetak, PDF, maupun Excel KIR.
  Isinya tetap mengikuti KIB dan tidak dihapus.
- **Ket**: keterangan baru khusus KIR yang **ikut dicetak** (kolom 13). Contoh isinya: "Dipakai Sekretariat", "Menunggu perbaikan".
  - Satu barang: klik **Ubah**, lalu isi *Ket di KIR (ikut dicetak)*.
  - Banyak barang: centang barangnya, klik **✏️ Isi Ket yang dicentang**, lalu ketik keterangannya. Kosongkan isian untuk menghapus.
- Isi Ket tidak hilang saat KIB diimpor ulang. Kolom Ket juga bisa diurutkan dan dicari di 📋 Semua barang.

## KIR — format cetak F4

- Keadaan barang ditulis dalam **satu kolom Kondisi**: Baik, Kurang Baik, atau Rusak Berat, sama seperti di KIB.
  Kolom B / KB / RB dengan tanda ✓ sudah tidak dipakai, jadi tabelnya lebih ringkas.
- Tabel punya 13 kolom dengan baris nomor kolom (1–13). Lebar tiap kolom sudah diatur pas untuk F4 mendatar,
  dan lebarnya sama di cetak langsung, PDF, dan Excel.
- Judul tabel diulang di setiap halaman. Kalimat "Tidak dibenarkan memindahkan…" selalu berada di atas tanda tangan.
- Jabatan yang panjang dilipat menjadi dua baris. Nama dan NIP ketiga penandatangan tetap sejajar.
- Ringkasan per ruangan tetap menampilkan jumlah B / KB / RB per ruangan.

## 📷 Foto barang (KIB dan KIR)

Setiap barang di KIB dan KIR punya tombol **📷** di ujung kanan baris. Angka di tombol menunjukkan jumlah fotonya, misalnya 📷 2.
Tombol ini tidak ikut tercetak dan tidak ikut PDF atau Excel.

**Menambah foto** (Admin dan operator yang boleh mengubah KIB/KIR):

1. Klik 📷 pada barang.
2. Klik **📁 Pilih foto** (bisa beberapa sekaligus) atau **📷 Kamera** (di HP langsung membuka kamera).
3. Foto otomatis dikecilkan sebelum dikirim: sisi terpanjang 1600 px, sekitar 200–250 KB per foto.
   Foto HP yang miring ikut diputar dengan benar. Hasilnya tetap jelas bila dicetak sampai sekitar 13 cm.

Setiap barang boleh punya paling banyak **3 foto**. Peran lain (misalnya Pimpinan) hanya bisa melihat dan mengunduh.

**Menghapus foto:**

| Yang dihapus | Caranya | Siapa |
|---|---|---|
| Satu foto | Tombol 🗑 di bawah foto | Yang boleh mengubah KIB/KIR |
| Semua foto satu barang | **🗑 Hapus semua foto barang ini** di jendela foto | Yang boleh mengubah KIB/KIR |
| Foto barang yang sudah tidak ada di KIB | Menu **Data & Cadangan** → Foto barang | Admin |
| Foto barang Rusak Berat | Menu **Data & Cadangan** → Foto barang | Admin |
| **Semua foto** | Menu **Data & Cadangan** → **Hapus SEMUA foto**, lalu ketik `HAPUS` | Admin |

Foto yang dihapus tidak bisa dikembalikan. Penghapusan tercatat di Catatan Aktivitas.

**Ruang server:** menu Data & Cadangan menampilkan jumlah foto dan perkiraan ruang terpakai dari 1 GB gratis.
Satu foto memakai sekitar 300 KB, jadi muat sekitar 2.500–3.000 foto.

**Catatan:**

- Foto **tidak ikut** file cadangan .json karena terlalu besar. Untuk menyimpan salinan, unduh foto (⤓) dari jendela foto.
- Bila kode atau register barang berganti saat KIB diimpor ulang, fotonya ikut pindah ke barang yang baru.
- Setelah pembaruan aplikasi ini, **Admin perlu masuk sekali** supaya operator diizinkan menambah foto.
- Di mode coba (index.html dari laptop), ruang browser hanya sekitar 5 MB, jadi hanya muat beberapa foto.

---

## Data & Cadangan — khusus Admin: kembali ke tanggal tertentu & hapus data

- **⏪ Kembalikan data ke tanggal tertentu**: data dikembalikan **persis seperti saat itu**, dan bisa dipilih per menu.
  - Data yang diubah sesudahnya dikembalikan, data yang terhapus muncul lagi, dan data yang *ditambahkan sesudahnya dihapus*.
  - Sumbernya ada dua:
    - **titik pulih**: dibuat otomatis sekali sehari saat Admin memakai aplikasi, dan disimpan di browser laptop Admin itu (14 hari terakhir).
      Bisa juga dibuat kapan saja dengan **📸 Buat titik pulih sekarang**.
    - **file cadangan .json** yang pernah diunduh. Untuk tanggal yang lebih lama, simpan cadangan rutin.
  - Klik **🔍 Bandingkan**. Tabel menunjukkan, per menu, berapa data yang muncul lagi, dikembalikan isinya, atau dihapus.
    Centang menu yang dikembalikan, klik **⏪ Kembalikan**, lalu ketik **KEMBALIKAN**.
- **🗑 Hapus data per menu**: pilih *Tahun anggaran ini saja* atau *Semua tahun*, centang menunya, klik hapus, lalu ketik **HAPUS**.
- Sebelum mengembalikan atau menghapus, aplikasi **otomatis membuat titik pulih "sebelum …"**. Jadi bila keliru, data masih bisa
  dikembalikan lewat ⏪ (pilih titik pulih "sebelum pemulihan" atau "sebelum hapus").
- Foto barang, akun pengguna, dan Catatan Aktivitas tidak termasuk. Perubahan ini berlaku untuk semua pengguna.
- **Cadangan foto**: buka kotak **📷 Foto barang** di menu Data & Cadangan, lalu klik **⤓ Unduh semua foto (.zip)**. Bisa semua KIB sekaligus atau satu KIB saja.
  - Isi file .zip:
    - folder per KIB, lalu folder per barang (*kode barang - reg … - nama barang*) berisi *Foto 1.jpg*, *Foto 2.jpg*, …;
    - **Daftar Foto.csv**, bisa dibuka di Excel: barang, ruangan, kondisi, pengunggah, tanggal;
    - **foto_info.json**, jangan dihapus karena dipakai untuk memulihkan.
  - **⤒ Pulihkan foto dari .zip** (khusus Admin) mengembalikan foto yang hilang atau terhapus. Foto yang masih ada dilewati,
    dan batas 3 foto per barang tetap berlaku.
- Titik pulih hanya ada di laptop tempat ia dibuat. Bila memakai laptop lain atau membersihkan data browser, pakai file cadangan .json.

## Setiap kali ada perubahan aplikasi

Buka GitHub Desktop, isi kolom *Summary*, klik **Commit to main**, lalu klik **Push origin**.
Sekitar 1 menit kemudian, alamat web sudah memakai versi terbaru.
Kalau bagian `peran` di config.js diubah, Admin cukup masuk sekali supaya aturan server ikut diperbarui.

Catatan: membuka `index.html` dari laptop tetap memakai **mode coba**, tanpa login, dan data hanya ada di laptop itu.
Pilihan **"Coba lihat sebagai"** di kiri bawah bisa dipakai untuk melihat tampilan setiap peran.
