# Potong.in: Timeline Produksi (web)

Web untuk sheet **Timeline Produksi 2026 - Ringkas (Job Load & Work Load)**. Cara kerjanya sama seperti StokPas:
halaman `index.html` ada di GitHub Pages, sedangkan `apps-script/Code.gs` membaca dan menulis sheet.

Alamat web: **https://operationkpi.github.io/timelineproduksi/**

Menu: Laporan (mingguan dan bulanan, dengan grafik line), Input mingguan (permintaan, stok, kehadiran staff), Ringkasan, Timeline line (per hari), Staff.
Web hanya menulis ke sel input: Input Permintaan C3, B6:B45, E6:K45; Input Stok B6:B40, E6:F40, H6:H40;
Data Master V2 kolom AJ (hadir); Line Produksi New Q34:X53 (revisi staff). Sel rumus tidak pernah diubah.

Menu Laporan membaca tab **Input Produksi** (salinan otomatis sheet DAILY REPORT) dan tab **Report Harian** untuk bulan yang tidak ada di sana.
Minggu laporan = Sabtu sampai Jumat (`MULAI_MINGGU` di `index.html`).

## 1. Tab Users (di sheet Timeline Ringkas)
1. Tambah tab bernama `Users`.
2. Isi `Email` di A1, lalu satu email Google per baris mulai A2 untuk orang yang boleh memakai web.
3. Pemilik Apps Script selalu boleh masuk walau tidak ada di daftar.
4. Isi `*` di A2 supaya semua email Google boleh masuk, atau `@kelolapanganid.com` untuk semua email domain itu.

## 2. Pasang Apps Script (satu kali)
1. Buka sheet Timeline Ringkas dengan akun pemilik, lalu **Extensions > Apps Script**.
2. Hapus isi `Code.gs`, tempel isi file `apps-script/Code.gs` dari repo ini, lalu simpan.
3. **Project Settings (ikon gerigi) > Script properties > Add script property**:
   `OAUTH_CLIENT_ID` = `504185838603-hnatj6j8iaqldfai0uv8p1l3jgrs5v6l.apps.googleusercontent.com`
   (Client ID yang sama dengan StokPas, tidak rahasia.)
4. Pilih fungsi `testSetup`, klik **Run**, izinkan semua akses. Hasilnya muncul di Execution log; semua baris harus OK.
5. **Deploy > New deployment > Select type: Web app**. Execute as: **Me**, Who has access: **Anyone**. Klik **Deploy**.
6. Salin **Web app URL** (berakhiran `/exec`).

Repo ini ada di organisasi `operationkpi`, jadi alamat webnya `https://operationkpi.github.io`. Alamat itu WAJIB ditambahkan ke Client ID (lihat langkah 2b), karena Client ID StokPas baru mengizinkan `https://spvgudangptkpi-blip.github.io`.
### 2b. Izinkan alamat web di Client ID
1. Buka https://console.cloud.google.com/apis/credentials dengan akun yang membuat Client ID StokPas.
2. Klik Client ID web StokPas. Di **Authorized JavaScript origins** klik **Add URI**, isi `https://operationkpi.github.io` (tanpa garis miring di akhir), lalu **Save**.
3. Tunggu 5 menit sampai beberapa jam sampai berlaku. Kalau login masih ditolak dengan pesan "origin", tunggu sebentar lagi.

## 3. Isi API_URL
Di `index.html`, cari `API_URL` di bagian atas script, lalu tempel Web app URL tadi
(atau kirim URL-nya ke Claude). GitHub Pages memperbarui halaman dalam 1-2 menit.

## Perubahan nanti
- Server: tempel `Code.gs` baru, lalu **Deploy > Manage deployments > Edit (pensil) > Version: New version > Deploy**. URL tetap sama.
- Halaman: ganti `index.html` di repo, pertahankan nilai `API_URL`.

## Keamanan
- URL Apps Script terlihat di kode halaman, tapi server hanya menjawab permintaan yang membawa login Google
  yang masih berlaku dari email di tab Users.
- Server hanya mau membaca dan menulis range yang sudah ditentukan di `Code.gs`.
- Script berjalan sebagai pemilik, jadi staff tidak perlu akses edit ke sheet.
