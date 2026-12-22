# Panduan ThermoTrack: dari awal sampai deploy otomatis

Dokumen ini mencatat alur pembuatan dan cara kerja aplikasi ThermoTrack, serta langkah yang perlu diulang setiap kali ada perubahan.

## 1. Hasil yang sudah dibuat

ThermoTrack adalah aplikasi pencatatan hasil inspeksi hotspot menggunakan thermovision. Fitur utamanya:

- Dashboard berisi ringkasan temuan dan peta geospasial.
- Form input ULP, tanggal, nomor tiang, koordinat GPS, foto, dan suhu temuan.
- Dropdown ULP: Kudus Kota, Bangsri, Jepara, Pati, Juwana, Rembang, Blora, dan Cepu.
- Rekap data dari Google Sheets agar sama di semua perangkat, dengan thumbnail foto dan ekspor.
- Penghapusan catatan terkonfirmasi ke spreadsheet; file foto yang terkait tetap berada di Google Drive.
- Tampilan responsif untuk komputer dan ponsel.
- Tema hijau-keemasan interaktif dan judul dashboard **Dashboard Kudus**.
- Data disimpan ke Google Sheets; foto diunggah ke Google Drive.
- Push ke branch `main` di GitHub menjalankan deploy otomatis ke Apps Script.

## 2. File penting

| File | Kegunaan |
|---|---|
| `index.html` | Tampilan aplikasi, gaya warna, peta, form input, dashboard, dan rekap. |
| `Code.gs` | Backend Google Apps Script: menampilkan halaman, memeriksa koneksi, memvalidasi data, menyimpan/membaca/menghapus baris Sheets, dan mengunggah foto ke Drive. |
| `appsscript.json` | Konfigurasi runtime V8, zona waktu Asia/Jakarta, serta pengaturan akses Web App. |
| `.github/workflows/deploy-apps-script.yml` | Otomatisasi GitHub Actions untuk mengirim kode dan memperbarui deployment Web App. |
| `.claspignore` | Menentukan file kode yang dikirim ke Apps Script. |
| `.gitignore` | Mencegah konfigurasi clasp dan kredensial lokal ikut masuk ke Git. |
| `netlify.toml` | Pengaturan build Netlify dan direktori fungsi server. |
| `netlify/functions/hotspot-api.js` | Proxy server Netlify untuk meneruskan permintaan ke Apps Script. |
| `scripts/build-netlify.js` | Menyalin halaman aplikasi ke folder publik `dist`. |
| `.clasp.json` | ID proyek Apps Script untuk clasp di komputer lokal. File ini sengaja tidak disimpan di Git. |
| `README.md` | Panduan ini. |

Folder kerja komputer:

```text
D:\latihan vscode\pengukuran hotspot
```

Repositori GitHub:

```text
BDX41POLINES-hub/HOTSPOT
```

Branch produksi yang dipakai workflow:

```text
main
```

## 3. Alur data aplikasi

1. Petugas mengisi form di Web App.
2. Browser meminta izin lokasi ketika tombol GPS digunakan. Agar koordinat terbaca, GPS/lokasi perangkat dan izin lokasi browser harus aktif.
3. Halaman mengirim catatan ke fungsi Google Apps Script.
4. Backend memvalidasi data, termasuk pilihan ULP, tanggal, nomor tiang, koordinat, dan suhu.
5. Catatan ditambahkan ke tab `Data Hotspot` di spreadsheet. Backend membuat tab dan header bila belum tersedia.
6. Foto disimpan di Google Drive dan tautannya dicatat pada spreadsheet.
7. Dashboard, peta, serta rekap menampilkan catatan yang sudah tersimpan.

ID spreadsheet dan konfigurasi proyek berada di kode/konfigurasi aplikasi. Jangan mengganti ID tersebut kecuali memang memindahkan aplikasi ke spreadsheet atau proyek Apps Script lain.

## 4. Gambaran setup awal yang sudah dilakukan

### A. Menyiapkan Google Sheets dan Apps Script

1. Siapkan spreadsheet tujuan dan akun Google yang menjadi pemilik/deployer aplikasi.
2. Buat atau gunakan proyek Apps Script untuk Web App.
3. Aktifkan Apps Script API pada akun Google yang dipakai untuk deploy.
4. `Code.gs` menghubungkan backend ke spreadsheet dan tab `Data Hotspot`.
5. `appsscript.json` mengatur runtime V8 dan zona waktu `Asia/Jakarta`.
6. Aplikasi menggunakan foto di Drive. Saat pertama kali diminta, berikan izin Google yang diperlukan kepada proyek Apps Script.

### B. Menghubungkan komputer ke proyek Apps Script dengan clasp

`clasp` adalah alat command line untuk mengirim kode dari komputer ke Apps Script.

1. Pasang Node.js jika belum tersedia.
2. Login clasp satu kali dari terminal:

   ```powershell
   clasp login
   ```

3. Selesaikan izin Google di browser.
4. clasp menyimpan token autentikasi di file `.clasprc.json` pada folder profil pengguna Windows.
5. File `.clasp.json` di folder proyek menghubungkan folder kerja ini ke Script ID yang benar.

Jangan kirim isi `.clasprc.json` atau secret GitHub melalui chat, tangkapan layar, atau commit. File tersebut berisi kredensial akun.

### C. Menyiapkan repositori dan deploy otomatis

1. Kode aplikasi disimpan di repositori GitHub `BDX41POLINES-hub/HOTSPOT`.
2. GitHub Actions memakai dua repository secrets:
   - `CLASPRC_JSON`: isi file autentikasi clasp `.clasprc.json`.
   - `CLASP_JSON`: isi konfigurasi proyek `.clasp.json`.
3. Secret dibuat di GitHub: **Repository → Settings → Secrets and variables → Actions → New repository secret**.
4. Workflow `.github/workflows/deploy-apps-script.yml` berjalan saat perubahan file aplikasi di-push ke branch `main`. Workflow juga bisa dijalankan manual melalui tab **Actions** dengan **Run workflow**.
5. Workflow memasang clasp, menyiapkan autentikasi dari secrets, menjalankan `clasp push`, lalu memperbarui deployment Web App yang sudah dipakai.

Jangan mengetik atau menempelkan nilai rahasia ke file README, kode, commit, atau percakapan. Jika secret perlu diperbarui, ganti nilainya langsung di halaman GitHub Secrets.

## 5. Cara kerja deploy otomatis

Urutannya:

```text
Edit dan simpan file
        ↓
git add
        ↓
git commit
        ↓
git push origin main
        ↓
GitHub Actions menjalankan clasp push
        ↓
GitHub Actions memperbarui deployment Apps Script
        ↓
Buka/refresh URL Web App untuk melihat hasil
```

**Commit saja belum mengirim perubahan ke GitHub.** Yang memicu workflow adalah push ke `main`.

File yang saat ini memicu deploy otomatis:

- `Code.gs`
- `index.html`
- `appsscript.json`
- `.claspignore`
- `.github/workflows/deploy-apps-script.yml`

Perubahan README saja tidak menjalankan deploy, karena README bukan file aplikasi dan tidak termasuk daftar pemicu workflow.

## 6. Rutinitas setiap kali ingin mengubah aplikasi

### Langkah 1 — Buka folder proyek

Buka folder berikut di VS Code:

```text
D:\latihan vscode\pengukuran hotspot
```

Sebelum mulai, cek agar tidak menimpa perubahan yang belum dikirim:

```powershell
git status
git pull origin main
```

Jika `git status` menunjukkan perubahan lokal yang belum selesai, periksa dulu perubahan tersebut sebelum melakukan pull.

### Langkah 2 — Edit dan simpan

- Perubahan tampilan, label, warna, atau interaksi halaman biasanya di `index.html`.
- Perubahan validasi, koneksi Sheets, penyimpanan data, atau foto biasanya di `Code.gs`.
- Perubahan konfigurasi runtime/akses ada di `appsscript.json`.
- Perubahan urutan deploy ada di workflow GitHub Actions.

Jika menambah pilihan ULP, perbarui daftar di frontend **dan** daftar validasi backend di `Code.gs`. Jika hanya satu sisi diubah, backend dapat menolak pilihan yang belum dikenal.

### Langkah 3 — Periksa hasil

1. Simpan file.
2. Boleh buka `index.html` lokal untuk memeriksa tampilan dasar.
3. Halaman yang dibuka sebagai `file:///...` hanya pemeriksaan lokal. Pesan **“Belum terhubung ke Google Sheets”** pada mode ini adalah normal; mode file lokal bukan Web App Apps Script.
4. Sinkronisasi Sheets, GPS, dan upload foto harus diuji dari URL Web App Apps Script, bukan dari `file:///...`.
5. Untuk perubahan kode, pastikan tidak ada kesalahan sintaks sebelum commit.

### Langkah 4 — Commit dan push

Di terminal VS Code pada folder proyek, jalankan:

```powershell
git status
git add index.html
git commit -m "Jelaskan perubahan singkat"
git push origin main
```

Sesuaikan file pada `git add` dengan yang diubah. Contoh jika mengubah backend dan halaman:

```powershell
git add Code.gs index.html
```

Contoh jika hanya mengubah panduan:

```powershell
git add README.md
```

Setelah push, pastikan perintah selesai tanpa error. Jika push ditolak karena branch di GitHub memiliki commit baru, ambil perubahan GitHub terlebih dahulu, selesaikan konflik jika ada, lalu commit dan push kembali.

### Langkah 5 — Pantau deploy

1. Buka repositori GitHub.
2. Pilih tab **Actions**.
3. Buka run terbaru bernama **Deploy Apps Script**.
4. Tunggu sampai status selesai:
   - **Success / hijau**: kode sudah dikirim dan deployment diperbarui.
   - **Failure / merah**: buka job `deploy`, lalu baca langkah yang gagal dan log-nya.
5. Setelah sukses, buka URL Web App Apps Script dan lakukan hard refresh dengan **Ctrl+F5**.
6. Uji perubahan yang dibuat, bukan hanya tampilan awal. Contohnya, untuk perubahan form, lakukan satu input uji dan periksa spreadsheet.

Tidak perlu membuat deployment Web App baru untuk setiap perubahan. Workflow memperbarui deployment yang sama. Membuat deployment baru tanpa sengaja dapat menghasilkan URL berbeda.

## 7. Menyiapkan preview Netlify

Netlify hanya meng-host tampilan. Google Sheets dan Drive tetap diakses melalui Apps Script; fungsi Netlify menjadi perantara agar browser tidak perlu mengirim permintaan langsung lintas domain.

1. Hubungkan repositori GitHub ke Netlify dan pilih branch `netlify-preview`, bukan `main`.
2. Netlify membaca `netlify.toml`, membangun halaman ke `dist`, dan menerbitkan fungsi `hotspot-api`.
3. Di pengaturan situs Netlify, tambahkan environment variable `APPS_SCRIPT_WEB_APP_URL` dengan URL deployment Apps Script yang mendukung API `doPost` untuk aksi `getSyncStatus`, `getRecords`, `saveRecords`, dan `deleteRecord`.
4. Jalankan ulang deployment Netlify setelah mengatur atau mengubah environment variable.
5. Uji dulu dengan spreadsheet dan deployment Apps Script khusus percobaan. Jangan arahkan preview ke spreadsheet operasional sebelum siap: semua pengunjung Netlify dapat membaca rekap dan menghapus baris melalui aplikasi, dan uji simpan mengubah data sungguhan.

Penting: workflow Apps Script hanya berjalan pada branch `main`. Perubahan `Code.gs` di `netlify-preview` **tidak** otomatis memperbarui Apps Script produksi. Deployment Apps Script yang sekarang dipakai tidak otomatis kompatibel dengan Netlify hanya karena tampilan Netlify sudah terbit. Siapkan backend percobaan yang memiliki perubahan API tersebut sebelum mengisi URL di Netlify. Untuk build lokal statis (tanpa backend), jalankan:

```powershell
node scripts/build-netlify.js
```

Folder `dist` adalah hasil build dan tidak perlu di-commit. Jangan mengatur secret clasp di Netlify; hanya URL Web App yang diperlukan.

## 8. Hal yang perlu dijaga

- Web App saat ini dapat dibuka siapa pun yang memiliki URL dan berjalan sebagai akun deployer. Pemegang URL dapat membaca seluruh rekap serta menghapus baris spreadsheet melalui aplikasi. Bagikan URL hanya kepada orang yang berwenang.
- Jangan mengunggah `.clasp.json`, `.clasprc.json`, token, password, atau isi GitHub secrets ke repositori.
- Jangan menaruh data pelanggan/rahasia di log, screenshot, atau pesan commit.
- Jangan mengganti `Script ID`, `deployment ID`, atau spreadsheet tujuan tanpa memahami dampaknya terhadap workflow dan URL aplikasi.
- Simpan perubahan hanya pada file yang memang diperlukan. Jangan commit folder `.git`, `node_modules`, atau kredensial lokal.
- Untuk perubahan struktur kolom spreadsheet, periksa seluruh bagian pembentukan header, validasi, dan pemetaan baris di `Code.gs`, bukan hanya label di form.

## 9. Mengatasi masalah umum

### Workflow tidak muncul setelah push

- Pastikan commit sudah di-push ke branch `main`, bukan hanya disimpan atau di-commit lokal.
- Pastikan ada perubahan pada salah satu file pemicu deploy yang tercantum di bagian 5.
- Perubahan README saja memang tidak memicu deployment otomatis.
- Jika perlu menjalankan ulang tanpa perubahan kode, buka **Actions → Deploy Apps Script → Run workflow**.

### Workflow gagal dengan pesan kredensial tidak ditemukan

- Periksa bahwa repository secrets bernama persis `CLASPRC_JSON` dan `CLASP_JSON`.
- Periksa apakah nilainya masih tersedia dan merupakan isi JSON yang benar, bukan path file.
- Jangan menampilkan nilai secret di log atau mengirimkannya ke orang lain. Perbarui langsung dari sumber lokal yang aman.

### Workflow gagal karena manifest tidak ditemukan

- Pastikan `appsscript.json` berada di root proyek.
- Pastikan file tersebut sudah ditambahkan ke Git dan di-push ke branch `main`.

### Perubahan belum terlihat di Web App

- Pastikan workflow untuk commit terbaru berstatus **Success**.
- Pastikan membuka URL Web App Apps Script, bukan halaman lokal `file:///...`.
- Lakukan **Ctrl+F5** atau buka ulang halaman.
- Pastikan file yang diedit termasuk file aplikasi dan perubahan sudah di-commit serta di-push.

### Input belum terlihat di Rekap Data pada HP

- Buka **Rekap Data** dari URL Web App; halaman akan meminta data terbaru dari spreadsheet.
- Pastikan barisnya ada di tab `Data Hotspot` dan koneksi internet aktif.
- Setelah menyimpan, tunggu pesan bahwa data berhasil dikonfirmasi masuk ke spreadsheet.
- Jika pesan menyebut data masih tersimpan di perangkat, jangan hapus data browser. Buka kembali Web App saat internet tersedia agar sinkronisasi dicoba lagi.

### GPS tidak mengisi koordinat

- Aktifkan lokasi/GPS perangkat.
- Izinkan akses lokasi untuk browser.
- Coba dari URL Web App, karena akses lokasi tidak berjalan sama pada setiap konteks file lokal.
- Pastikan perangkat mendapatkan sinyal lokasi dan jaringan.

### Data atau foto tidak masuk

- Pastikan aplikasi dibuka dari Web App yang sudah di-deploy dan internet tersedia.
- Periksa pesan status di aplikasi dan jalankan **Actions** untuk memastikan deploy terakhir sukses.
- Pastikan akun pemilik deployment masih memiliki akses ke spreadsheet dan Drive.
- Periksa tab `Data Hotspot` serta Drive milik akun deployer.
- Jangan mengirim data autentikasi atau secret ketika meminta bantuan.

## 10. Status saat panduan ini dibuat

- Judul yang ditampilkan pada tab dan heading aplikasi adalah **Dashboard Kudus**.
- Tema utama aplikasi berwarna hijau-keemasan dengan interaksi hover/fokus.
- Logo resmi PLN belum ditambahkan; gunakan aset resmi yang disetujui saat tersedia.
- Branch produksi adalah `main`.
- Integrasi Netlify sedang disiapkan terpisah di branch `netlify-preview`; belum berarti situs Netlify atau backend percobaannya sudah dideploy.
- Perubahan di `netlify-preview` tidak memperbarui deployment Apps Script produksi. Pastikan backend percobaan dan deployment Netlify sudah diuji sebelum menganggap integrasi berjalan.
