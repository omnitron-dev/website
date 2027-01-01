---
id: "id/omnitron/terminal"
slug: "/id/docs/omnitron/terminal"
title: "Ruang kerja SSH"
description: "Beberapa tab SSH melalui Xec, dengan kunci host yang disematkan, otorisasi langsung, dan sesi terbatas yang digunakan bersama CLI."
locale: "id"
canonicalId: "omnitron/terminal"
canonicalSha256: "bbaa5831dc8b2087"
---

# Ruang kerja SSH {#ssh-workspace}

Buka **SSH workspace** dari bilah samping, atau **SSH** pada node yang terdaftar. Setiap tab membuat shell interaktif independen menggunakan identitas SSH yang dikonfigurasi untuk node tersebut. Ruang kerja ini mendukung tampilan terpisah, pencarian terminal, kontrol font, penyalinan seleksi, mode baca-saja lokal, serta peninjauan sebelum menempelkan jeda baris atau karakter kontrol.

Layanan ini berjalan di master dengan autentikasi dan audit yang didukung PostgreSQL. Daemon memiliki koneksi SSH. Kredensial tetap berada di server. Browser merender terminal melalui xterm.js yang dimuat secara lazy; CLI menggunakan layanan RPC `OmnitronTerminal` yang sama. Xec menangani autentikasi SSH, transpor protokol, dan siklus hidup kanal.

## Batas integrasi {#integration-boundary}

Omnitron CLI yang dipublikasikan menggunakan `SSHClient` milik Xec dari `@xec-sh/ssh`. [Omnitron 0.4.45](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/package.json) mendeklarasikan `^0.13.11` untuk paket SSH maupun paket inti Xec. [Daftar periksa rilis](./release-readiness.md) menjelaskan cara mengkualifikasi pembaruan runtime sebelum mengaktifkannya pada controller.

Driver terminal menggunakan API probe kunci host, `connect`, dan `requestShell` milik klien bersama tersebut. Referensi koneksinya mengekspos event siklus hidup; eksekusi transpor mentah tetap bersifat privat. Kontrak kanal SSH dan SFTP dimiliki oleh `@xec-sh/ssh`. Omnitron menangani otorisasi sesi, pemilihan target, ukuran PTY, pengurutan input, dan retensi output. Omnitron tidak menambahkan klien protokol kedua maupun menduplikasi autentikasi dan siklus hidup permintaan Xec.

Perintah otomatis dan unggahan menggunakan adaptor eksekusi Xec Core. Unggahan massal memiliki mesin tersendiri sehingga penghentian transfer tidak dapat menutup koneksi kontrol. Terowongan mesh memegang lease di dalam pool paket SSH: batas diam atau masa hidup tidak dapat menutup koneksi yang memiliki lease aktif. Setelah terowongan terakhir ditutup, reklamasi normal dilanjutkan kembali. Penutupan terowongan yang gagal dikembalikan ke pemiliknya; kegagalan tersebut tidak dilaporkan sebagai pembersihan yang berhasil. Sesi terminal interaktif mempertahankan batas sesinya sendiri di bawah ini alih-alih mewarisi kebijakan diam dari pool otomatisasi.

## Bekerja dengan tab {#working-with-tabs}

Jejak breadcrumb mengidentifikasi ruang kerja tanpa judul halaman ganda. Pemilih node dan **New SSH tab** tetap terlihat; **Workspace actions** berisi verifikasi kunci host, perintah CLI yang setara, dan jejak audit.

Kontrol tata letak bertuliskan **1 pane** secara default: hanya tab yang dipilih yang ditampilkan. Memilih **2 panes** secara eksplisit mengaktifkan tampilan terpisah, menampilkan tab yang dipilih dan sesi pasangannya. Beralih di antara kedua panel yang terlihat akan menukar seleksi aktif dalam pasangan tersebut tanpa menarik tab ketiga; memfokuskan panel sekunder akan mengaktifkannya secara bersih, sedangkan hanya panel utama atau panel tunggal yang mengambil fokus keyboard otomatis saat pemasangan atau perubahan tata letak. Setiap panel diberi label dengan nama tabnya yang stabil. Ruang kerja membagi ruang yang tersedia di antara kedua sesi: berdampingan jika lebar area konten minimal 960 px, atau bertumpuk jika kurang dari itu. Kedua panel tetap berada di dalam jendela. Menutup hingga tersisa satu tab akan mengatur ulang tata letak ke satu panel. Scrollback menggulir di dalam masing-masing terminal, dan mengubah ukuran jendela atau bilah samping akan memperbarui dimensi PTY jarak jauh. Tab tetap terhubung saat Anda mengikuti navigasi Console, termasuk breadcrumb.

Setiap panel menyediakan mode input, pencarian, dan menu **Terminal actions**. **READ** menonaktifkan input keyboard dan tempel lokal; hal ini tidak mengubah izin akun jarak jauh. Pencarian dibuka dengan ikon kaca pembesar atau **Ctrl/⌘ + Shift + F**. Gunakan **Enter** untuk kecocokan berikutnya, **Shift + Enter** untuk kecocokan sebelumnya, dan **Escape** untuk kembali ke shell. Menu tindakan menyediakan salin seleksi dan ukuran teks dari 10 hingga 24 px, dengan pengaturan ulang 14 px. Setiap tab memiliki tombol tutupnya sendiri. **Delete** pada tab yang sedang difokuskan meminta tindakan yang sama. Sesi yang sedang berjalan memerlukan konfirmasi yang menyebutkan targetnya, termasuk ketika tabnya tidak aktif. Sesi yang sudah dilaporkan tertutup akan dihapus secara lokal tanpa konfirmasi lain atau panggilan RPC. Jika shell keluar saat konfirmasi terbuka, tindakan yang tertunda menjadi pembersihan tab lokal. Menutup tab aktif akan memilih tab di sebelahnya; menutup tab terakhir akan mengembalikan fokus ke **New SSH tab**. Nomor tab tetap stabil ketika tab lain dihapus.

## Umpan balik koneksi dan penutupan {#connection-and-closure-feedback}

**New SSH tab** langsung membuat tab yang tertunda. Tab ini menyebutkan nama node dan identitas SSH, menampilkan waktu tunggu yang telah berlalu, dan tetap responsif saat daemon membuka shell. Tidak ada persentase atau tahap jabat tangan buatan. Beralih ke tab lain akan mempertahankan pilihan tersebut ketika koneksi baru selesai. Permintaan pembukaan duplikat diblokir hingga upaya tersebut selesai.

Koneksi yang ditolak menampilkan alasannya di dalam tab dan menawarkan **Retry connection**. Sebaliknya, batas waktu transpor bertuliskan **unconfirmed**: operasi jarak jauh mungkin saja tetap terjadi. Shell yang tidak terlampir tunduk pada batas waktu pemutusan klien daemon; permintaan browser yang gagal bukanlah bukti penutupan. Penemuan node/kebijakan yang gagal memiliki coba lagi tersendiri dan tidak meninggalkan status pemuatan permanen.

Panel yang tertutup mempertahankan scrollback, alasan keluar, dan kode keluarnya jika tersedia. Setelah kegagalan baca/tulis, input langsung berhenti dan Console meminta penutupan. Sesi ditampilkan sebagai **State unknown** hingga penutupan tersebut dikonfirmasi. Penutupan manual yang gagal mempertahankan tab dan dialog konfirmasi, beserta alasan yang terlihat dan opsi coba lagi. Penutupan yang berhasil menghapus tab. Mode input baca-saja tidak menimpa sesi yang tertutup atau koneksi yang tidak tersedia.

## Verifikasi host sebelum terhubung {#verify-the-host-before-connecting}

1. Daftarkan node beserta nama host SSH, port, pengguna, dan kredensialnya menggunakan [perintah node](./cli.md#nodes-infrastructure-machines).
2. Buka **Workspace actions** (ikon elipsis di samping pemilih node), lalu pilih **Verify host key**. Daemon mengamati kunci server dalam jabat tangan yang tidak melakukan autentikasi.
3. Bandingkan sidik jari SHA256 dengan sumber terpercaya secara independen, seperti konsol provisi host tersebut. Untuk host OpenSSH, administrator dapat menjalankan:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Masukkan sidik jari yang telah diverifikasi untuk menyimpan kepercayaan, lalu pilih **New SSH tab**.

Sidik jari yang diamati bukanlah bukti identitas host. Verifikasi tidak boleh dilakukan dengan menyalin kunci dari koneksi jaringan tidak terpercaya yang sama. Penggantian pin menggunakan pin sebelumnya sebagai kondisi compare-and-swap dan menutup sesi untuk node tersebut. Sebuah pin berlaku untuk host, port, dan nama pengguna yang terdaftar; mengubah target tersebut memerlukan verifikasi ulang.

Sidik jari terdaftar yang sama melindungi perintah otomatis, unggahan file, dan terowongan mesh. Untuk target otomatisasi yang belum memiliki pin, Xec dapat menggunakan entri `known_hosts` terpercaya yang sudah ada di controller. Sesi interaktif memerlukan pin pendaftaran yang terverifikasi. Stack yang memilih akun SSH atau port berbeda harus menyediakan kredensialnya sendiri.

Saat mengganti host, port SSH, atau akun yang terdaftar, berikan atau hapus kredensialnya secara eksplisit dalam pembaruan yang sama. Jika penyimpanan kredensial baru gagal, pendaftaran pengganti tetap tanpa kredensial aktif. Coba lagi pembaruan pada pendaftaran tersebut dan verifikasi sidik jari hostnya sebelum digunakan. Perintah jarak jauh yang sudah dikirim tetap dapat selesai setelah perubahan kepercayaan.

Pin disimpan di penyimpanan status SQLite milik daemon. Membuka terminal memerlukan kecocokan pin yang persis sebelum autentikasi. Pemeriksaan kunci host dan pembukaan terminal menggunakan koneksi terbatas dan siklus hidup permintaan shell milik Xec. Pool adaptor SSH menjaga agar kebijakan kunci host yang berbeda tetap terpisah dan mempertahankannya selama penyambungan ulang.

## Alur kerja CLI yang setara {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --expect SHA256:<trusted-fingerprint>
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Gunakan `--expect <fingerprint>` dalam pemeriksaan non-interaktif untuk mewajibkan ID node terdaftar lengkap beserta sidik jari SHA256 teramati dan terpercaya yang cocok. Pemilih node menerima nama atau ID yang terdaftar. `Ctrl+]` menutup terminal CLI dan memulihkan pengaturan terminal lokal. **Copy CLI command** di Console menghasilkan perintah node yang sama.

Pencantuman dan penutupan terminal dibatasi pada identitas pemilik pemanggil. Sesi CLI lokal dimiliki oleh identitas daemon lokal yang diotorisasi OS; sesi browser dimiliki oleh akun manusia beserta sesi terautentikasinya yang spesifik. Login browser lain, bahkan untuk akun yang sama, tidak dapat membaca atau mengontrol terminal yang sudah ada.

## Masa hidup dan batas sesi {#session-lifetime-and-limits}

| Pengaturan | Default |
| --- | --- |
| Diaktifkan | `true` pada master |
| Sesi aktif di seluruh daemon | 32 |
| Sesi aktif per pemilik | 8 |
| Diam tanpa input | 15 menit |
| Masa hidup absolut | 8 jam |
| Tidak ada pembacaan output dari klien | 90 detik |
| Output server yang dipertahankan per sesi | 256 KiB |
| Pembacaan output maksimum | 64 KiB |
| Input maksimum per RPC | 8 KiB |
| Retensi sesi yang ditutup | 60 detik |

Sesuaikan `TerminalPolicy` secara terprogram melalui `IDaemonConfig.terminal` (misalnya di `DaemonStartOptions`; `terminal` tidak dibaca dari `omnitron.config.ts` atau `~/.omnitron/config.json`):

```typescript
const terminalPolicy = {
  enabled: true,
  maxSessions: 32,
  maxSessionsPerOwner: 8,
  idleTimeoutMs: 15 * 60_000,
  absoluteTimeoutMs: 8 * 60 * 60_000,
  disconnectTimeoutMs: 90_000,
};
```

Jumlah harus berupa bilangan bulat positif; batas atas yang didukung adalah 128 di seluruh daemon dan 32 per pemilik. `enabled: false` menonaktifkan pembuatan terminal. Bangun dan mulai ulang daemon untuk menerapkan kode backend atau konfigurasi startup baru; membangun ulang frontend saja tidak mendaftarkan layanan RPC baru.

Output dikirim sebagai byte base64 dengan kursor byte absolut, menjaga batas UTF-8 dan protokol terminal. Pembaca yang lambat menerima jumlah byte yang terbuang secara eksplisit. `hasMore` memungkinkan klien menguras output yang dipertahankan setelah shell ditutup. Input diurutkan dan dideduplikasi; kegagalan tulis yang ambigu akan menutup sesi alih-alih memutar ulang perintah.

Menutup sesi bersifat idempoten setelah status server yang dipertahankannya kedaluwarsa, sehingga tab lama tetap dapat dihapus. Operasi ini tetap memerlukan otoritas administrator saat ini. Sesi aktif yang dimiliki oleh login lain tetap tidak dapat diakses.

## Otorisasi dan audit {#authorization-and-audit}

SSH memerlukan peran administrator dan sesi manusia saat ini, atau identitas soket Unix lokal yang terpercaya. `service_role` mesin tidak dapat membuka terminal interaktif. Daemon memeriksa ulang otorisasi dan kepemilikan pada setiap metode; pemindaian dua detiknya juga menutup sesi yang dicabut, target yang dihapus, dan shell yang kedaluwarsa.

Kepercayaan host dan pembukaan terminal memerlukan penulisan audit sebelum melanjutkan. Audit mencatat identitas target, kepemilikan, dan event siklus hidup. Audit sengaja tidak mencatat perintah, output terminal, kata sandi, atau materi kunci. Gunakan **Audit** atau `omnitron audit --resource terminal`. Audit masa hidup sesi bukanlah transkrip shell.

Gunakan HTTPS di luar loopback. xterm.js berjalan tanpa pembukaan URL otomatis atau penulisan papan klip OSC 52. Penempelan multi-baris/karakter kontrol memerlukan peninjauan. **Read only** menonaktifkan input untuk panel tersebut; ini adalah kontrol kegunaan lokal, bukan izin server terpisah. Shell jarak jauh tetap memiliki hak OS penuh dari pengguna SSH yang terdaftar.

## Apa yang bertahan {#what-persists}

Tab dan outputnya bertahan saat bernavigasi di dalam Console saat ini. Keduanya tidak bertahan saat browser dimuat ulang atau daemon dimulai ulang. Menutup browser mengakhiri sesi setelah batas waktu pemutusan koneksi. Tidak ada perintah yang diputar ulang secara otomatis dan tidak ada shell yang disambungkan ulang secara otomatis. Gunakan multiplexer terminal jarak jauh ketika beban kerja itu sendiri harus bertahan lebih lama dari satu koneksi.

Ruang kerja ini menyediakan shell PTY interaktif. Transfer file, konfigurasi jump-host, penerusan agen SSH, sesi bersama, dan perekaman sesi yang persisten tidak diekspos di sini. Fitur-fitur tersebut memerlukan desain izin dan siklus hidup terpisah sebelum ditambahkan.

Lihat [Akses Console](./access.md), [Panduan keamanan Xterm](https://xtermjs.org/docs/guides/security/), dan [Inspeksi sidik jari OpenSSH](https://man.openbsd.org/ssh-keygen.1).
