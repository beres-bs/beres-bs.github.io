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

- **Laptop** dan **Kendaraan Dinas** diambil dari KIB B. Kendaraan dinas (kode 1.3.2.02 atau bernomor polisi) **tidak masuk KIR**.
- Klik **🤝 Tetapkan** → pilih pegawai (dari Daftar Pegawai) atau isi manual, nomor/tanggal BAST, dan kelengkapan.
  Isian *Pemakai* di KIB B ikut diperbarui. Bila pegawai mutasi/pensiun, klik **↩️ Kembalikan**.
- Tab **BASTB**: cetak *BASTB perorangan*, *BASTB kolektif* (satu berita acara + lampiran tanda tangan penerima), atau *BA Pengembalian* — F4 tegak, bisa diunduh Word.
- Tab **SK Pemegang**: isi nomor/tanggal SK, menimbang, mengingat, dan tembusan, lalu cetak SK + lampiran.
- Setiap tab punya kotak **Catatan / keterangan**. Centang **Cetak keterangan** bila catatan (dan kolom Keterangan) ikut dicetak; hilangkan centangnya bila tidak.
- Penandatangan diambil dari menu **Penandatangan** (peran *Pengguna Anggaran* dan *Pengurus Barang*).

## Impor ulang KIB

Saat file KIB diunggah lagi, tabel **Perbandingan** menunjukkan setiap barang: **🆕 Baru**, **✏️ Berubah** (isian lama → baru),
**＝ Sama**, atau **🗑 Dihapus** (ada di aplikasi, tidak ada lagi di file). Perbandingan bisa diunduh ke Excel sebelum mengklik Impor.

## KIR — pindah banyak barang sekaligus

Buka KIR satu ruangan, centang barang di kolom paling kiri (atau kotak di judul kolom untuk semua),
pilih ruangan tujuan, lalu klik **Pindahkan**. Riwayat pindah tersimpan di data barang dan di Catatan Aktivitas.

---

## Setiap kali ada perubahan aplikasi

Buka GitHub Desktop, isi kolom *Summary*, klik **Commit to main**, lalu klik **Push origin**.
Sekitar 1 menit kemudian, alamat web sudah memakai versi terbaru.
Kalau bagian `peran` di config.js diubah, Admin cukup masuk sekali supaya aturan server ikut diperbarui.

Catatan: membuka `index.html` dari laptop tetap memakai **mode coba**, tanpa login, dan data hanya ada di laptop itu.
Pilihan **"Coba lihat sebagai"** di kiri bawah bisa dipakai untuk melihat tampilan setiap peran.
