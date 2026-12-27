---
id: "id/deployment/production-readiness"
slug: "/id/docs/deployment/production-readiness"
title: "Kesiapan produksi"
description: "Daftar periksa penerimaan praktis untuk deployment, observabilitas, kontrol akses, dan pemulihan."
locale: "id"
canonicalId: "deployment/production-readiness"
canonicalSha256: "982df57bb916b89a"
---

# Kesiapan produksi {#production-readiness}

Proses yang berhasil berjalan hanyalah pemeriksaan pertama. Sebelum menerima lalu lintas produksi, verifikasi kontrak aplikasi, dependensinya, artifak deployment, serta jalur pemulihannya.

## Menentukan apa yang siap {#define-what-is-ready}

| Gerbang | Bukti yang perlu dikumpulkan | Referensi |
| --- | --- | --- |
| Build | Artifak yang dapat direproduksi dari commit dan lockfile yang diketahui | [Deployment](./index.md) |
| Konfigurasi | Nilai yang wajib sudah divalidasi; secret disediakan saat runtime | [Konfigurasi](../omnitron/configuration.md) |
| Data | Migrasi selesai dijalankan dan kredensial aplikasi sudah diuji | [Basis data](../titan/modules/database.mdx) |
| Aplikasi | Pemanggilan RPC nyata berhasil dengan identitas yang dimaksud | [Netron](../titan/netron.md) |
| Kesiapan | Dependensi yang wajib dapat dijangkau; kegagalan akan menghapus status kesiapan | [Kesehatan](../titan/modules/health.mdx) |
| Observabilitas | Galat, saturasi, dan kegagalan dependensi terlihat | [Observabilitas](../omnitron/observability.md) |
| Pemulihan | Artifak sebelumnya dan prosedur pemulihan data yang teruji tersedia | [Referensi CLI](../omnitron/cli.md) |

Perlakukan poin-poin ini sebagai kriteria penerimaan untuk beban kerja Anda sendiri. Keberadaan modul saja belum membuktikan terpenuhinya gerbang mana pun.

## Menetapkan batas akses {#set-the-access-boundary}

Ikat endpoint kontrol lokal ke loopback atau jaringan terbatas. Terminasi TLS di proxy tepercaya jika sesuai. Konfigurasikan autentikasi dan otorisasi tingkat metode sebelum memublikasikan endpoint RPC.

Uji operasi yang diizinkan dan ditolak dengan identitas yang terpisah. Pastikan log dan galat yang terlihat oleh klien tidak membocorkan kredensial atau detail infrastruktur. Pisahkan kebijakan origin browser dari autentikasi: CORS mengendalikan perilaku browser, bukan akses server-to-server.

Lihat [keamanan modul](../titan/modules/security-checklist.mdx) dan
[autentikasi operator](../omnitron/auth-rbac.md).

## Mengamati sinyal yang tepat {#observe-the-right-signals}

Lacak galat permintaan, latensi, restart proses, saturasi sumber daya, dan dependensi yang dibutuhkan oleh setiap aplikasi. Berikan pemilik dan tindakan konkret untuk setiap peringatan.

Listener metrik daemon menyajikan `/metrics` dan `/healthz`. Modul kesehatan Titan mengekspos kesehatan aplikasi melalui RPC; mengimpornya tidak otomatis menambahkan rute kesehatan HTTP ke aplikasi Anda. Konfigurasikan probe ingress atau platform Anda ke endpoint yang benar-benar telah Anda implementasikan.

Pemeriksaan liveness menjawab apakah proses perlu di-restart. Pemeriksaan readiness menjawab apakah proses boleh menerima lalu lintas. Gangguan pada dependensi tidak boleh secara otomatis memicu siklus restart tanpa henti.

## Melakukan gladi bersih rilis {#rehearse-a-release}

1. Lakukan build dari checkout yang bersih dan simpan revisi sumber beserta artifaknya.
2. Jalankan migrasi basis data dengan kredensial dan kebijakan penguncian yang dimaksud.
3. Deploy ke lingkungan staging dengan konfigurasi yang representatif.
4. Jalankan pemanggilan RPC terautentikasi dan alur utama pengguna akhir.
5. Putuskan salah satu dependensi dan pastikan timeout, peringatan, serta pemulihannya berjalan sesuai harapan.
6. Kirim SIGTERM di bawah beban dan verifikasi penghentian berjalan dalam batas waktu yang terkendali.
7. Pulihkan artifak sebelumnya dan verifikasi kompatibilitasnya dengan skema.

Saat menggunakan supervisor, ikuti panduan
[orkestrator](../omnitron/orchestrator.md) dan
[praktik operasional](../omnitron/best-practices.md). Saat menjalankan Titan
secara langsung, process manager Anda yang bertanggung jawab atas kebijakan restart dan rollout.

## Mengoordinasikan proses yang diawasi secara independen {#coordinate-independently-supervised-processes}

Catat artifak backend, guardian, dan execution-owner secara terpisah, bersama dengan inventaris aplikasi, stack yang diaktifkan, status pengawasan, dan definisi layanan bawaan. Serah terima controller harus mempertahankan identitas owner dan proses aplikasi; verifikasi penyambungan ulang RPC serta pengiriman log/outbox yang tahan lama setelahnya. Perubahan PID controller adalah hal yang wajar, sedangkan restart aplikasi memerlukan penjelasan.

Jika owner perlu diganti, siapkan jendela pemeliharaan yang terukur serta artifak sebelumnya sebelum menghentikannya. Pastikan tersedia tanda terima penghentian owner yang bersih dan konfirmasikan bahwa semua proses anaknya telah berhenti sebelum memulai penggantinya. Jangan menghapus checkpoint kepemilikan untuk melewati penghentian yang statusnya belum pasti. Pulihkan stack yang diaktifkan dan status pengawasan dari niat yang dideklarasikan, lalu periksa kesiapan domain serta keberadaan proses sebelum berpindah ke host berikutnya.

Simpan isi cadangan privat dan konfigurasi pada host pemiliknya sebisa mungkin; rencana peninjauan dapat memuat path, checksum, dan hasil verifikasi. Validasi cadangan SQLite online melalui API cadangan SQLite dan pemeriksaan integritas. Keberhasilan membaca dump basis data hanya membuktikan keterbacaan arsip, bukan keberhasilan pemulihan basis data; catat verifikasi mana yang benar-benar dijalankan.

## Memisahkan rollback dan restore {#keep-rollback-and-restore-separate}

Melakukan rollback kode tidak membatalkan perubahan skema atau data. Utamakan migrasi aditif ketika versi lama dan baru harus hidup berdampingan. Ambil cadangan yang sesuai untuk penyimpanan data Anda dan verifikasi pemulihan di lingkungan yang terisolasi.

Catat titik pemulihan yang dapat Anda toleransi dan waktu yang benar-benar dibutuhkan untuk pemulihan. Simpan kredensial cadangan secara terpisah dari kredensial aplikasi. Hindari baru menyadari saat insiden berlangsung bahwa cadangan ternyata bergantung pada host yang sama yang mengalami kegagalan.

## Mendiagnosis kegagalan {#diagnose-a-failure}

| Gejala | Pemeriksaan awal |
| --- | --- |
| Listener menolak koneksi | Status proses, alamat yang diikat, port, dan target proxy |
| Layanan RPC tidak ditemukan | ID layanan yang tepat, registrasi provider, dan log eksposur |
| Autentikasi berhasil tetapi pemanggilan gagal | Daftar peran metode, audiens token, dan identitas pemanggil |
| Kontainer yang dihentikan muncul kembali | [Rekonsiliasi infrastruktur](../omnitron/infrastructure.md); ubah niat yang dideklarasikan melalui supervisor |
| Rilis berjalan tetapi lalu lintas gagal | Migrasi, konfigurasi runtime, konektivitas dependensi, dan kesiapan |
| Penghentian melebihi anggaran waktunya | Permintaan yang masih berjalan, sumber daya yang masih terbuka, dan tenggat lifecycle hook |

Simpan catatan insiden berisi revisi aplikasi, perubahan konfigurasi, lini masa, dan bukti yang teramati. Lanjutkan ke
[Pemecahan masalah](../troubleshooting.md) untuk gejala khusus per paket.
