---
id: "id/omnitron/access"
slug: "/id/docs/omnitron/access"
title: "Akses Console"
description: "Peran manusia, izin RPC efektif, administrasi akun, serta pencabutan akses yang digunakan bersama oleh Console dan CLI."
locale: "id"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Akses Console {#console-access}

Halaman **Access** (`/access`) menampilkan izin untuk akun yang sedang digunakan. Administrator dapat membuat akun, mengubah peran, dan mencabut sesi. `omnitron access` memanggil layanan `OmnitronAccess` yang sama. Layanan ini berjalan pada master bersama PostgreSQL dan layanan audit.

## Satu kebijakan di seluruh antarmuka {#one-policy-across-interfaces}

Daemon memublikasikan metode dengan metadata Titan `@Public({ auth: … })`. `OmnitronAccess.describe()` membaca metadata tersebut dari layanan yang benar-benar terdaftar di Netron dan mengevaluasinya dengan validator akses dan manajer otorisasi Titan. Browser menerima katalog kapabilitas `service.method`; browser tidak menyimpan matriks peran-ke-tindakan kedua.

| Peran | Tujuan penggunaan | Contoh |
| --- | --- | --- |
| `viewer` | Mengamati infrastruktur | Status, log, metrik, kesehatan, dan riwayat deployment |
| `operator` | Mengoperasikan aplikasi | Akses baca viewer ditambah siklus hidup, deployment, dan operasi node yang diizinkan |
| `admin` | Mengadministrasikan control plane | Tindakan operator ditambah akun, konfigurasi, secret, terminal SSH, dan otomatisasi kode arbitrer |

Pembacaan trace (`getTrace`, `queryTraces`, `getServiceMap`) mengizinkan peran viewer.
Ingesti trace (`ingestSpan`, `ingestBatch`) menulis data pemantauan dan memerlukan
`operator` atau `admin`; akses viewer tidak mencakup pengiriman telemetri.
Metode RPC ini tidak secara implisit memberikan akses kepada identitas mesin.

Berikut adalah peran daemon yang ada, yang didefinisikan melalui `@omnitron-dev/access/roles`. Pemberian izin yang tepat berasal dari masing-masing metode RPC, bukan dari ringkasan ini. `service_role` merupakan identitas mesin yang terpisah dan tidak dapat ditetapkan ke akun manusia.

Entri ringkas `@omnitron-dev/prism/auth` milik Prism menyediakan guard tanpa mengimpor formulir atau tata letak autentikasi. Console membatasi navigasi, akses halaman, kontrol mutasi, dan dialog menggunakan katalog tersebut. Katalog ini diperbarui setiap 15 detik selama halaman terlihat; pembaruan yang gagal akan menghapus izin efektif hingga verifikasi berhasil. Perubahan peran diberlakukan oleh server secara independen dari interval pembaruan ini.

Izin katalog menjelaskan aturan tingkat metode. Kepemilikan sumber daya, sesi aktif, dan pemeriksaan lainnya tetap berlaku saat pemanggilan. Kebijakan dinamis yang memerlukan argumen panggilan ditandai **Conditional**, dan UI tidak memberikannya secara spekulatif. Kontrol yang disembunyikan tidak pernah menggantikan otorisasi server.

## Mengelola akun {#manage-accounts}

Di **Access → Console accounts**, buat akun bernama dengan peran paling terbatas yang sesuai. Pembuatan akun secara default menggunakan peran viewer. Nama pengguna mengizinkan 1–128 huruf, angka, dan `. _ @ + -`, yang diawali dengan huruf atau angka. Kata sandi awal dan perubahan kata sandi berikutnya menggunakan validasi yang sama: minimal 15 karakter Unicode dan maksimal 256 byte UTF-8. Secret tidak pernah disertakan dalam daftar akun maupun detail audit.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

Di terminal, `--password-stdin` membuka prompt tersembunyi. Pipe dibaca hingga EOF. Jangan memasukkan kata sandi ke dalam argumen shell atau skrip yang di-commit ke repositori. Pembuatan akun di browser memerlukan HTTPS, dengan pengecualian loopback untuk pengembangan lokal.

Daftar akun berisi paling banyak 100 entri dan kursor kelanjutan. Gunakan `omnitron access users --after <id>` untuk halaman berikutnya. Opsi global `--json` didukung.

### Login bersamaan {#concurrent-sign-ins}

Pemeriksaan kata sandi yang gagal untuk akun yang sama terakumulasi di PostgreSQL meskipun beberapa permintaan tiba bersamaan. Setelah terkunci, akun menolak login baru hingga batas waktu yang tercatat. Login yang berhasil memeriksa ulang catatan kata sandi saat ini, status penguncian, dan peran, lalu membuat sesi dan mengatur ulang penghitung dalam satu transaksi. Kegagalan basis data membatalkan (rollback) kedua penulisan tersebut. Kebijakan yang sama berlaku saat permintaan Console mencapai layanan melalui HTTP atau WebSocket.

## Mengubah peran dan mencabut sesi {#change-roles-and-revoke-sessions}

Tinjau peran saat ini terlebih dahulu, lalu kirimkan sebagai nilai sebelumnya yang diharapkan:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Perubahan peran diserialisasi di PostgreSQL dan memvalidasi ulang aktor di dalam transaksi. Nilai peran yang diharapkan yang sudah usang akan gagal alih-alih menimpa perubahan administrator lain. Administrator terakhir tidak dapat diturunkan perannya. Administrator manusia tidak dapat mengubah perannya sendiri; gunakan administrator lain. CLI lokal khusus pemilik tetap mempertahankan jalur pemulihan yang diotorisasi oleh OS.

Mengubah peran akan menghapus sesi akun tersebut dan mencatat `account.role.change` dalam transaksi yang sama. Membuat akun mencatat `account.create`; pencabutan eksplisit mencatat `account.sessions.revoke`. Jika penyisipan audit gagal, transaksi akan di-rollback. Baca event tersebut di **Audit** atau dengan `omnitron audit --resource account`.

Jejak audit membedakan pemanggil manusia atau CLI lokal (`user`), peer control-plane (`service`), dan pekerjaan daemon otonom (`system`). Sebuah layanan mempertahankan ID subjeknya yang terautentikasi; memiliki ID tidak mengubahnya menjadi manusia. Console dan CLI menampilkan jenis layanan di samping ID tersebut. Baris audit yang sudah ada mempertahankan bukti aslinya dan tidak diberi label ulang secara retrospektif.

Setelah commit, daemon membatalkan validitas token yang di-cache dan mencabut otoritas dari peer persisten yang telah diterima. Validasi yang sedang berjalan tidak dapat memulihkan izin yang di-cache setelah pencabutan. SSH memeriksa sesi aktif pada setiap operasi dan selama pembersihan siklus hidup dua detiknya. Akun harus login kembali untuk mendapatkan peran barunya.

Setiap pemanggilan HTTP, WebSocket, dan TCP yang terautentikasi juga memeriksa identitas yang telah diterimanya. JWT manusia memerlukan sesi master yang aktif (`sid`); peran yang ditandatangani tanpa sesi tidaklah cukup. Perubahan peran menolak peer yang sudah ada alih-alih mengubah izinnya setelah gerbang metode. JWT yang kedaluwarsa harus diperbarui meskipun soketnya tetap terhubung. Gangguan pada penyimpanan sesi mengembalikan `503 SESSION_STORE_UNAVAILABLE`, bukan pencabutan palsu.

Langganan event memeriksa ulang otoritas sebelum setiap pengiriman. Setiap peer memiliki satu pengiriman yang sedang berjalan, paling banyak 256 event dalam antrean, dan 1 MiB payload dalam antrean; satu event dibatasi hingga 256 KiB. Kegagalan otorisasi, batas waktu pengiriman, atau luapan antrean menutup aliran sehingga Console kembali melakukan polling. Ini adalah aliran notifikasi langsung, bukan jurnal event yang dapat diputar ulang; menyambung ulang akan menyegarkan status otoritatif.

Pencabutan mengakhiri sesi; hal ini tidak menonaktifkan akun atau mengubah kata sandinya. Pemilik akun dapat login kembali. Mengubah kata sandi sendiri akan mempertahankan sesi pemanggil dan mencabut sesi lainnya. Logout juga membatalkan validitas otoritas yang di-cache untuk sesi yang terdampak.

## Ruang lingkup dan titik ekstensi {#scope-and-extension-points}

Peran Console mengatur administrasi infrastruktur. Pengguna aplikasi, keanggotaan organisasi, dan kebijakan khusus tenant berada di lapisan akses aplikasi; lihat [Autentikasi dan otorisasi](../auth/index.md). Memilih proyek di Console hanya memfilter ruang kerja dan **bukan** batas keamanan tenant.

Rilis ini mengelola tiga peran daemon tetap. Rilis ini tidak menambahkan pengeditan peran kustom, izin per proyek, undangan, penangguhan akun, SSO, passkey, atau pendaftaran MFA. Kolom faktor kedua pada basis data saja tidak mengaktifkan alur tersebut. Tambahkan fitur semacam itu melalui kebijakan akses bersama dan otorisasi server sebelum menampilkan kontrolnya di Console.

## Aktivasi {#activation}

Perbarui backend master dan Console sebagai satu rilis. Sebelum mengalihkan
frontend yang disajikan, verifikasi `omnitron access show` terhadap master yang telah dimulai ulang.
Daemon versi lama tanpa `OmnitronAccess` tidak dapat menyediakan katalog izin;
UI baru kemudian akan menolak akses alih-alih mengarang pemberian izin. Lihat
[Alur kerja build Console](./console.md#production-build) untuk menyiapkan aset validasi
tanpa mengganti frontend yang sedang berjalan.

## Implementasi dan validasi {#implementation-and-validation}

Implementasinya berada di `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts`, dan `webapp/src/auth/access.tsx`. Metode publik baru muncul secara otomatis di katalog; tindakan UI baru harus menggunakan izin RPC yang bertipe.

Pengujian integrasi menguji transaksi PostgreSQL dan otorisasi HTTP yang sebenarnya: batas peran, pengeditan usang, perlindungan admin terakhir, rollback kegagalan audit, dan pencabutan token yang di-cache. Pengujian regresi HTTP terpisah memverifikasi bahwa viewer dapat membaca trace tetapi tidak dapat
melakukan ingesti span atau batch, dan panggilan yang ditolak tidak pernah mencapai collector.
Pengujian browser mencakup izin yang tertunda, pembaruan yang gagal, perubahan akun, dan isolasi viewer. Lihat [Ruang kerja SSH](./terminal.md) untuk kepemilikan dan batasan khusus terminal.

## Otomatisasi dan agen masa depan {#automation-and-future-agents}

Metode pipeline Xec memerlukan `admin`, termasuk pembacaan definisi dan riwayat eksekusi. Setiap eksekusi memvalidasi ulang sesi manusia dan memerlukan intensi audit yang tahan lama serta revisi definisi yang telah ditinjau. Hak siklus hidup aplikasi milik operator tidak memberikan izin eksekusi shell arbitrer. Lihat [Otomatisasi Xec](./automation.md).

Build rilis mengikuti batas yang sama: operator membangun kode proyek terdaftar
menggunakan pengaturan yang dideklarasikan. Sumber SDK eksplisit atau penimpaan environment
yang tidak kosong memerlukan administrator yang divalidasi ulang dan intensi audit yang tahan lama sebelum
eksekusi. Keduanya dapat mengubah kode mana yang dieksekusi oleh alat. Catatan audit hanya menyertakan
nama variabel environment, bukan nilainya; pencabutan selama penulisan audit
mencegah build dimulai.

Server MCP lokal menggunakan soket Unix administratif milik pemilik daemon. Pemilihan alat di klien agen tidak mengurangi otoritas yang mendasarinya. Itu bukan identitas yang didelegasikan. Agen tersemat memerlukan broker, worker terisolasi, dan izin berskala sumber daya yang dievaluasi oleh lapisan akses yang sama; [desain agen](./agents.md) menjelaskan batasan dan pengujian penerimaannya. Jalur yang didelegasikan tersebut belum diaktifkan.
