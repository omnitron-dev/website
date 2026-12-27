---
id: "id/omnitron/terminal"
slug: "/id/docs/omnitron/terminal"
title: "Ruang kerja SSH"
description: "Beberapa tab SSH melalui Xec, dengan host key tersemat, otorisasi langsung, dan sesi terbatas yang dibagikan bersama CLI."
locale: "id"
canonicalId: "omnitron/terminal"
canonicalSha256: "617715a42e65b091"
---

# Ruang kerja SSH {#ssh-workspace}

Buka **SSH workspace** dari bilah samping, atau **SSH** pada node yang terdaftar. Setiap tab membuat shell interaktif yang independen menggunakan identitas SSH yang dikonfigurasi untuk node tersebut. Ruang kerja ini mendukung tampilan terpisah (split view), pencarian terminal, kontrol font, penyalinan teks terseleksi, mode baca-saja lokal, dan peninjauan sebelum menempelkan jeda baris atau karakter kontrol.

Layanan ini berjalan di master dengan autentikasi dan audit yang didukung PostgreSQL. Daemon memegang kepemilikan koneksi SSH. Kredensial tetap berada di server. Peramban me-render terminal melalui xterm.js yang dimuat secara lazy; CLI menggunakan layanan RPC `OmnitronTerminal` yang sama. Xec menangani autentikasi SSH, transport protokol, dan siklus hidup channel.

## Batas integrasi {#integration-boundary}

Omnitron CLI yang dipublikasikan menggunakan `SSHClient` milik Xec dari `@xec-sh/ssh`. [Omnitron 0.4.40](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/package.json) mendeklarasikan `^0.13.10` untuk paket SSH maupun paket inti Xec. [Daftar periksa rilis](./release-readiness.md) menjelaskan cara mengkualifikasi pembaruan runtime sebelum mengaktifkannya di controller.

Driver terminal menggunakan API probe host-key, `connect`, dan `requestShell` dari klien bersama tersebut. Referensi koneksinya mengekspos event siklus hidup; eksekusi transport mentah tetap bersifat privat. Kontrak channel SSH dan SFTP menjadi milik `@xec-sh/ssh`. Omnitron menangani otorisasi sesi, pemilihan target, ukuran PTY, pengurutan input, dan retensi output. Omnitron tidak menambahkan klien protokol kedua atau menduplikasi siklus hidup autentikasi dan permintaan milik Xec.

Perintah otomatis dan pengunggahan menggunakan adapter eksekusi Xec Core. Pengunggahan massal memiliki engine terpisah sehingga penghentian transfer tidak dapat menutup koneksi kontrol. Tunnel mesh memegang lease di dalam pool paket SSH: batas idle atau masa pakai tidak dapat menutup koneksi yang memiliki lease aktif. Setelah tunnel terakhir ditutup, reklamasi normal berlanjut kembali. Penutupan tunnel yang gagal dikembalikan ke pemiliknya; kondisi ini tidak dilaporkan sebagai pembersihan yang berhasil. Sesi terminal interaktif mempertahankan batas sesinya sendiri seperti di bawah ini alih-alih mewarisi kebijakan idle dari pool otomatisasi.

## Bekerja dengan tab {#working-with-tabs}

Jejak breadcrumb mengidentifikasi ruang kerja tanpa judul halaman duplikat. Pemilih node dan **New SSH tab** tetap terlihat; **Workspace actions** berisi verifikasi host-key, perintah CLI yang setara, dan jejak audit.

Kontrol tata letak menampilkan **1 pane** secara default: hanya tab yang dipilih yang ditampilkan. Memilih **2 panes** secara eksplisit mengaktifkan tampilan terpisah, yang menampilkan tab yang dipilih beserta sesi pasangannya. Beralih di antara dua panel yang terlihat menukar pilihan aktif di dalam pasangan tersebut tanpa menarik tab ketiga; memfokuskan panel sekunder akan mengaktifkannya dengan bersih, sementara hanya panel utama atau panel tunggal yang mengambil fokus keyboard otomatis saat mount atau perubahan tata letak. Setiap panel diberi label dengan nama tabnya yang stabil. Ruang kerja membagi ruang yang tersedia di antara kedua sesi: berdampingan jika lebar area konten minimal 960 px, atau bertumpuk jika kurang dari itu. Kedua panel tetap berada di dalam jendela. Menutup tab hingga tersisa satu tab akan mereset tata letak menjadi satu panel. Scrollback menggulir di dalam masing-masing terminal, dan mengubah ukuran jendela atau bilah samping akan memperbarui dimensi PTY jarak jauh. Tab tetap terhubung saat Anda mengikuti navigasi Console, termasuk breadcrumb.

Setiap panel menyediakan mode input, pencarian, dan menu **Terminal actions**. **READ** menonaktifkan input keyboard dan tempel (paste) lokal; mode ini tidak mengubah izin akun jarak jauh. Pencarian dibuka dengan ikon kaca pembesar atau **Ctrl/⌘ + Shift + F**. Gunakan **Enter** untuk kecocokan berikutnya, **Shift + Enter** untuk kecocokan sebelumnya, dan **Escape** untuk kembali ke shell. Menu tindakan menyediakan salin teks terseleksi dan ukuran teks dari 10 hingga 24 px, dengan reset ke 14 px. Setiap tab memiliki tombol tutupnya sendiri. **Delete** pada tab yang sedang fokus meminta tindakan yang sama. Sesi yang sedang berjalan memerlukan konfirmasi yang menyebutkan targetnya, termasuk saat tabnya tidak aktif. Sesi yang sudah dilaporkan tertutup dihapus secara lokal tanpa konfirmasi atau panggilan RPC lagi. Jika shell keluar saat dialog konfirmasi terbuka, tindakan yang tertunda menjadi pembersihan tab lokal. Menutup tab aktif akan memilih tab di sebelahnya; menutup tab terakhir mengembalikan fokus ke **New SSH tab**. Nomor tab tetap stabil saat tab lain dihapus.

## Umpan balik koneksi dan penutupan {#connection-and-closure-feedback}

**New SSH tab** langsung membuat tab yang tertunda. Tab ini menampilkan nama node dan identitas SSH, menunjukkan waktu tunggu yang telah berlalu, dan tetap responsif sementara daemon membuka shell. Tidak ada persentase atau tahap handshake buatan. Beralih ke tab lain tetap mempertahankan pilihan tersebut saat koneksi baru selesai dibuat. Permintaan pembukaan ganda diblokir hingga upaya sebelumnya selesai.

Koneksi yang ditolak menampilkan alasannya di tab tersebut dan menawarkan **Retry connection**. Sebaliknya, batas waktu transport menampilkan **unconfirmed**: operasi jarak jauh mungkin saja tetap terjadi. Shell yang tidak terlampir tunduk pada batas waktu pemutusan klien milik daemon; permintaan peramban yang gagal bukan merupakan bukti penutupan. Penemuan node/kebijakan yang gagal memiliki tombol coba ulang terpisah dan tidak meninggalkan status pemuatan permanen.

Panel yang tertutup mempertahankan scrollback, alasan keluar, dan kode keluarnya jika tersedia. Setelah kegagalan baca/tulis, input langsung berhenti dan Console meminta penutupan. Sesi ditampilkan sebagai **State unknown** hingga penutupan tersebut dikonfirmasi. Penutupan manual yang gagal mempertahankan tab dan dialog konfirmasi, dengan alasan yang terlihat serta opsi coba lagi. Penutupan yang berhasil akan menghapus tab. Mode input baca-saja tidak menimpa sesi yang tertutup atau koneksi yang tidak tersedia.

## Verifikasi host sebelum terhubung {#verify-the-host-before-connecting}

1. Daftarkan node beserta hostname SSH, port, pengguna, dan kredensialnya menggunakan [perintah node](./cli.md#nodes-infrastructure-machines).
2. Buka **Workspace actions** (ikon elipsis di samping pemilih node), lalu pilih **Verify host key**. Daemon mengamati kunci server dalam handshake yang tidak melakukan autentikasi.
3. Bandingkan sidik jari SHA256 dengan sumber tepercaya secara independen, seperti konsol provisi host tersebut. Untuk host OpenSSH, administrator dapat menjalankan:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Masukkan sidik jari yang telah diverifikasi untuk menyimpan kepercayaan, lalu pilih **New SSH tab**.

Sidik jari yang diamati bukan merupakan bukti identitas host. Verifikasi tidak boleh dilakukan hanya dengan menyalin kunci dari koneksi jaringan tidak tepercaya yang sama. Penggantian pin menggunakan pin sebelumnya sebagai kondisi compare-and-swap dan menutup sesi untuk node tersebut. Pin berlaku untuk host, port, dan nama pengguna yang terdaftar; mengubah target tersebut memerlukan verifikasi ulang.

Sidik jari terdaftar yang sama melindungi perintah otomatis, pengunggahan file, dan tunneling mesh. Untuk target otomatisasi yang tidak disematkan (unpinned), Xec dapat menggunakan entri `known_hosts` tepercaya yang sudah ada di controller. Sesi interaktif memerlukan pin pendaftaran yang terverifikasi. Stack yang memilih akun SSH atau port berbeda harus menyediakan kredensialnya sendiri.

Saat mengganti host, port SSH, atau akun yang terdaftar, berikan atau hapus kredensialnya secara eksplisit dalam pembaruan yang sama. Jika penyimpanan kredensial baru gagal, pendaftaran pengganti tetap tanpa kredensial aktif. Coba ulang pembaruan pada pendaftaran tersebut dan verifikasi sidik jari host-nya sebelum digunakan. Perintah jarak jauh yang sudah dikirim tetap dapat selesai setelah perubahan kepercayaan.

Pin disimpan di penyimpanan status SQLite milik daemon. Pembukaan terminal memerlukan kecocokan pin yang persis sebelum autentikasi. Pemeriksaan host-key dan pembukaan terminal menggunakan siklus hidup koneksi dan permintaan shell Xec yang terbatas. Pool adapter SSH memisahkan kebijakan host-key yang berbeda dan mempertahankannya saat menyambung kembali.

## Alur kerja CLI yang setara {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Pemilih node menerima nama atau ID yang terdaftar. `Ctrl+]` menutup terminal CLI dan memulihkan pengaturan terminal lokal. **Copy CLI command** di Console menghasilkan perintah node yang sama.

Daftar dan penutupan terminal dibatasi pada identitas pemilik pemanggil. Sesi CLI lokal menjadi milik identitas daemon lokal yang diotorisasi OS; sesi peramban menjadi milik akun manusia beserta sesi terautentikasi spesifiknya. Proses masuk peramban lain, meskipun untuk akun yang sama, tidak dapat membaca atau mengontrol terminal yang sudah ada.

## Masa pakai dan batas sesi {#session-lifetime-and-limits}

| Pengaturan | Default |
| --- | --- |
| Diaktifkan | `true` pada master |
| Sesi aktif di seluruh daemon | 32 |
| Sesi aktif per pemilik | 8 |
| Idle tanpa input | 15 menit |
| Masa pakai absolut | 8 jam |
| Tidak ada pembacaan output dari klien | 90 detik |
| Output server yang dipertahankan per sesi | 256 KiB |
| Pembacaan output maksimum | 64 KiB |
| Input maksimum per RPC | 8 KiB |
| Retensi sesi yang ditutup | 60 detik |

Konfigurasikan kebijakan di konfigurasi daemon:

```typescript
export default {
  daemon: {
    terminal: {
      enabled: true,
      maxSessions: 32,
      maxSessionsPerOwner: 8,
      idleTimeoutMs: 15 * 60_000,
      absoluteTimeoutMs: 8 * 60 * 60_000,
      disconnectTimeoutMs: 90_000,
    },
  },
};
```

Jumlah harus berupa bilangan bulat positif; batas atas yang didukung adalah 128 untuk seluruh daemon dan 32 per pemilik. `enabled: false` menonaktifkan pembuatan terminal. Bangun dan mulai ulang daemon untuk menerapkan kode backend atau konfigurasi startup baru; membangun ulang frontend saja tidak akan mendaftarkan layanan RPC baru.

Output dikirim sebagai byte base64 dengan kursor byte absolut, mempertahankan batas UTF-8 dan protokol terminal. Pembaca yang lambat menerima jumlah byte yang terbuang secara eksplisit. `hasMore` memungkinkan klien menguras output yang dipertahankan setelah shell ditutup. Input diurutkan dan dideduplikasi; kegagalan penulisan yang ambigu akan menutup sesi alih-alih memutar ulang perintah.

Penutupan sesi bersifat idempoten setelah status server yang dipertahankannya kedaluwarsa, sehingga tab lama tetap dapat dihapus. Operasi ini tetap memerlukan otoritas administrator saat ini. Sesi aktif yang dimiliki oleh proses masuk lain tetap tidak dapat diakses.

## Otorisasi dan audit {#authorization-and-audit}

SSH memerlukan peran administrator dan sesi manusia yang sedang berjalan, atau identitas soket Unix lokal yang tepercaya. `service_role` mesin tidak dapat membuka terminal interaktif. Daemon memeriksa ulang otorisasi dan kepemilikan pada setiap metode; pemindaian dua detiknya juga menutup sesi yang dicabut, target yang dihapus, dan shell yang kedaluwarsa.

Kepercayaan host dan pembukaan terminal memerlukan penulisan audit sebelum dilanjutkan. Audit mencatat identitas target, kepemilikan, dan event siklus hidup. Audit ini sengaja tidak mencatat perintah, output terminal, kata sandi, atau materi kunci. Gunakan **Audit** atau `omnitron audit --resource terminal`. Audit masa pakai sesi bukanlah transkrip shell.

Gunakan HTTPS di luar loopback. xterm.js berjalan tanpa pembukaan URL otomatis atau penulisan papan klip OSC 52. Penempelan multi-baris/karakter kontrol memerlukan peninjauan. **Read only** menonaktifkan input untuk panel tersebut; ini adalah kontrol kegunaan lokal, bukan izin server yang terpisah. Shell jarak jauh tetap memiliki hak OS penuh dari pengguna SSH yang terdaftar.

## Apa yang bertahan {#what-persists}

Tab dan output-nya tetap bertahan selama navigasi di dalam Console saat ini. Keduanya tidak bertahan setelah muat ulang peramban atau restart daemon. Menutup peramban akan mengakhiri sesi setelah batas waktu pemutusan koneksi. Tidak ada perintah yang diputar ulang secara otomatis dan tidak ada shell yang disambungkan ulang secara otomatis. Gunakan multiplexer terminal jarak jauh ketika beban kerja itu sendiri harus bertahan melampaui sebuah koneksi.

Ruang kerja ini menyediakan shell PTY interaktif. Transfer file, konfigurasi jump-host, penerusan agen SSH, sesi bersama, dan perekaman sesi yang persisten tidak diekspos di sini. Fitur-fitur tersebut memerlukan desain izin dan siklus hidup terpisah sebelum ditambahkan.

Lihat [Akses Console](./access.md), [Panduan keamanan Xterm](https://xtermjs.org/docs/guides/security/), dan [Inspeksi sidik jari OpenSSH](https://man.openbsd.org/ssh-keygen.1).
