---
id: "id/omnitron/backend-handoff"
slug: "/id/docs/omnitron/backend-handoff"
title: "Penggantian backend"
description: "Mengganti control plane sementara pemilik residen mempertahankan proses aplikasi."
locale: "id"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "1c62a1ab46b304ea"
---

# Penggantian backend {#backend-replacement}

Eksekusi residen memisahkan backend dari proses yang memiliki aplikasi. `omnitron backend upgrade` mengganti backend sementara pemilik residen mempertahankan PID aplikasi, pool, rute topologi lokal, watcher, dan perekaman log disk. Permintaan CLI dan Console dijeda selama penggantian dan terhubung kembali setelahnya; ini bukanlah ketersediaan control plane tanpa jeda.

Eksekusi residen bersifat opt-in pada POSIX. Eksekusi ini mendukung operasi tak terkelola serta layanan OS terpisah untuk pemilik eksekusi dan guardian backend. Tata letak layanan tunggal lawas akan ditolak: melepaskan proses anak tidak membentuk kepemilikan layanan yang independen. Penggantian pemilik atau runtime Node-nya tetap memerlukan jendela pemeliharaan aplikasi.

Untuk pengenalan visual mengenai pemilik, guardian, topologi node, dan terminologi Console, mulailah dengan [panduan arsitektur](./architecture.md).

## Memilih mekanisme pembaruan {#choose-the-update-mechanism}

| Tujuan | Titik masuk | Batasan |
| --- | --- | --- |
| Memperbarui supervisi lokal, Console, dan stack yang tercatat | `runtime update prepare` / `apply` | Meninjau rencana lokal secara lengkap dan dapat memulai ulang aplikasi yang tercantum; lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates). |
| Mengganti backend residen lokal | `backend upgrade <sealed-dist>` melalui supervisor lokalnya | Mempertahankan pemilik dan proses aplikasi. Fleet tidak dapat memperbarui controller yang menginisiasinya. |
| Mengganti backend terkelola jarak jauh | `fleet rollout` atau Console **Nodes → Managed backend updates** | Menggunakan build tersegel serta satu tanda terima tahan lama yang dibagikan di seluruh CLI dan Console. |
| Melakukan bootstrap pada guardian independen yang lebih lama | `backend guardian prepare` bawaan dan `apply` yang ditinjau | Jendela terpisah yang terkualifikasi sebelum menggunakan `kernelHandoff@1`. Mempertahankan backend dan pemilik yang dipilih. |
| Mengganti bundel ruang kerja host yang terkopel | `fleet upgrade` atau Console **Advanced · workspace source bundle upgrades** | Menggunakan kontrak host/aplikasi lawas dan dapat memulai ulang aplikasi. Host yang disupervisi secara independen memerlukan jalur backend terkelola. |

Transisi pertama dari daemon terkopel ke pemilik independen tetap memerlukan
jendela pemeliharaan aplikasi. Baik rencana fleet maupun pembaruan guardian tidak
memindahkan kepemilikan aplikasi ke proses pemilik yang baru.

Untuk pembaruan runtime lokal, kesehatan setiap aplikasi yang dicatat oleh `prepare`
tetap menjadi batas minimum penerimaan selama `apply` hingga penerimaan akhir.
Jika pemeriksaan ulang menemukan kondisi kesehatan yang lebih buruk, pembaruan akan
ditolak sebelum admisi atau perubahan proses terjadi, dan rencana yang telah ditinjau
tetap utuh. Kondisi kesehatan yang lebih baik saja tidak mengubah digest tinjauan.
Pemeriksaan generasi, konfigurasi, peran runtime, dan infrastruktur tetap berlaku;
rotasi worker tetap dapat membatalkan validitas generasi atau inventaris yang telah ditinjau.

Penerimaan akhir mencakup seluruh peran, kesiapan aplikasi, pemantauan sumber,
peluncuran yang dipertahankan, Console, dan infrastruktur bawaan di bawah satu
batas waktu observasi tunggal. Kesiapan startup sementara berbeda dari kepemilikan
yang berkonflik dan hasil yang tidak diketahui. Observasi yang kehabisan waktu atau
hilang akan mempertahankan tanda terima yang belum terkonfirmasi; gunakan
`runtime update reconcile <digest>` untuk menerima kandidat yang telah diamati
sepenuhnya sedang melayani tanpa memulai ulang lagi. Lihat
[pembaruan runtime lokal](./cli.md#local-runtime-updates) untuk keputusan dan
perintah pemulihan.

Instalasi layanan bawaan kembali sebelum RPC backend siap. Selama observasi
startup yang ditinjau, JSON `status` melaporkan `DAEMON_UNAVAILABLE` dan
ketidakhadiran terstruktur (`stopped`, `stale`, `silent`, atau `unknown`). Tiga
status pertama tetap berstatus tertunda dalam batas waktu bersama; kegagalan
transport yang tidak diketahui dan identitas yang berkonflik akan menghentikan
penerimaan. RPC yang tidak tersedia tidak pernah dianggap sebagai keberhasilan atau
izin untuk memulai pemilik lain.

Pada `main` saat ini, cold startup mengelola pembuatan Console melalui layanan
siklus hidup yang sama dengan perintah CLI eksplisit. Rencana yang ditinjau
memilih Console target untuk pembaruan dan Console sebelumnya yang persis sama
untuk pemulihan, termasuk ketika backend pemulihan sementara memiliki versi lain.
Console yang sebelumnya dinonaktifkan tetap nonaktif. Pembaruan runtime mengamati
hasil ini alih-alih meluncurkan `webapp start` yang saling bersaing. Penyerahan
backend hangat mempertahankan Console yang sedang melayani. Ketika pemulihan
memerlukan aset Console dari rilis yang berbeda, cold starter harus mengiklankan
`coldConsoleProtocol: 1`. Pemulihan memverifikasi kapabilitas tersebut dan artefak
Console yang dipertahankan sebelum menghentikan kandidat; starter lama yang tidak
mendukungnya akan membiarkan tanda terima dan proses tetap tersedia untuk diperiksa.

Pemulihan juga harus bekerja ketika backend tidak pernah mencapai status siap.
`xec update local-stage` membangun dan menginstal CLI perbaikan tersegel tanpa
memilihnya atau memerlukan backend yang sedang melayani. CLI ini dapat memulihkan
tanda terima lama yang persis sama tanpa mengaktifkan runtime-nya sendiri. Pada
macOS, jalur pemulihan sempit secara independen memverifikasi pemilik kandidat yang
kosong, menganggur, dan belum diklaim, guardian-nya, artefak yang dipilih, serta
bukti proses bawaan. Jalur ini mencatat pemilik yang akan dipensiunkan tersebut
sebelum menghentikan layanannya, lalu menggunakan pemulihan dari rencana awal.
Backend, aplikasi, worker, operasi tertunda yang masih hidup, atau identitas proses
yang tidak diketahui akan menolak jalur ini. Tanda terima tidak pernah diedit
secara manual, dan pemeriksaan pemulihan backend yang sedang melayani secara
normal tetap berlaku.

Admisi cadangan pembaruan lokal mengikuti tanda terima bawaan yang tahan lama di
seluruh penggantian dan pemulihan backend. Jadwal dilanjutkan setelah tanda terima
terminal disimpan secara persisten, tanpa notifikasi pelepasan terpisah. Operasi
cadangan yang tidak diketahui mempertahankan klaim sumber dayanya; pembaruan runtime
yang telah selesai tidak menyelesaikannya.

Pastikan alat pembaruan yang dieksekusi mengimplementasikan kontrak ini dan periksa
peran runtime yang diamati secara independen;
menyiapkan atau menginstal artefak saja tidak mengaktifkannya.

## Kompatibilitas pemilik {#owner-compatibility}

Amplop RPC yang kompatibel tidak berarti perilaku siklus hidupnya juga kompatibel.
Backend tersegel mendeklarasikan kontrak pemilik yang dibutuhkannya; pemilik
mengiklankan kontrak yang diimplementasikannya. Kontrak `stackControl@1` saat ini
mencakup intent stack yang tahan lama, pagar admisi, dan penghentian proses yang
terkonfirmasi. Penghentian stack dan admisi peluncuran mencakup prefiks stack
lengkap yang sama, termasuk aplikasi yang dipertahankan dengan nama bersarang lawas.
Pemantauan dan pemulihan tidak dapat memulai ulang aplikasi tersebut selama stack
induknya dipagari.

Kontrak pemilik opsional `executionScopes@1` menggunakan kembali mekanisme tahan
lama tersebut untuk `{ project, stack, application? }`. Operasi privat Netron
`inspectExecution`, `stopExecution`, dan `enableExecution` mengikat penghentian
aplikasi ke generasi peluncurannya dan revisi stack induknya. Pagar anak bertahan
melewati restart pemilik; mengaktifkan induk tidak dapat menghapusnya. Melanjutkan
anak memerlukan revisi intent yang teramati. Pemulihan stack terinstal menolak
anak yang dipagari secara terpisah sebelum meluncurkan proses apa pun. Pemilik yang
lebih lama ditolak sebelum terjadi perubahan RPC atau status pemulihan.

Kontrak ini merupakan primitif pemilik. Operasi publik bernama `stop` tetap
mengendalikan eksekusi saat ini tanpa mencatat pagar anak yang tahan lama ini;
operasi tersebut tidak boleh digunakan untuk menjanjikan eksklusi setelah pemulihan
boot. Tidak ada juga pemilih Console atau CLI untuk mengalihkan satu aplikasi antara
working tree-nya dan sebuah rilis. Mengaktifkannya memerlukan transisi pemilik,
terlepas dari pembaruan backend. Sebelum menurunkan versi pemilik, rekonsiliasikan
pagar anak secara eksplisit: pemilik lawas tidak memahaminya.

Kontrak opsional `stoppedStackReconciliation@1` memungkinkan mulai stack lokal
secara eksplisit untuk merekonsiliasi graf aplikasi lengkap dari stack yang
dihentikan, baik sumbernya berupa rilis yang dipilih maupun konfigurasi pengembangan
yang terdaftar. Pemilik memvalidasi revisi induk saat ini, setiap generasi yang
dipertahankan, dan ketiadaan handle proses yang aktif. Kontrak ini mencabut
pemantauan sumber yang usang dan hanya memensiunkan registrasi yang tidak ada dalam
graf yang dipilih. Log, arsip rilis, infrastruktur, dan stack lain tetap utuh.
Penghentian dan rekonsiliasi berbagi satu batas eksekusi dalam perjalanan;
peluncuran paralel tidak dapat membuka kembali stack tersebut.

Controller mencatat pilihan rilis SQLite yang sudah ada di balik pagar penghentian
yang tahan lama. Penulisan yang gagal, balasan yang hilang, atau kegagalan watcher
membiarkan stack tetap dipagari untuk inspeksi dan percobaan ulang atau rollback
secara eksplisit. Boot/resume otomatis tidak pernah memensiunkan registrasi yang
dipertahankan. Kontrak ini bersifat opsional untuk penyerahan backend; pemilik yang
lebih lama terus mendukung keanggotaan stack yang tidak berubah dan menolak
perubahan graf sebelum controller mengubah pilihan. Pembaruan pemilik itu sendiri
tetap memerlukan jendela pemeliharaan aplikasi. Lihat
[mengubah aplikasi stack lokal](./releases.md#changing-a-local-stacks-applications).

Jalankan **CLI kandidat** dengan `backend upgrade <sealed-dist> --check` sebelum
merencanakan aktivasi. Perintah ini memvalidasi identitas pemilik dan kontrak dari
instans yang dipilih sebelum mendelegasikan ke guardian atau menguras backend.
Pemeriksaan dijalankan lagi sebelum menyiapkan penyerahan, dan kandidat
memverifikasi pemiliknya secara independen sebelum mengambil alih kendali. Pemilik
yang lebih lama tanpa deklarasi kapabilitas tidak dapat memenuhi persyaratan baru.
Ketidakcocokan versi juga ditolak; nomor versi yang lebih besar tidak diasumsikan
kompatibel ke belakang.

`backend status --json` mengekspos `execution.ownerCapabilities`. Field yang tidak
ada berarti backend tidak melaporkan kontrak-kontrak ini; objek kosong berarti
pemiliknya tidak mengiklankan satu pun. `handoffSupported: true` menggambarkan
mekanisme transfer, bukan kompatibilitas dengan setiap backend di masa mendatang.
Jika kontrak yang dibutuhkan tidak ada, biarkan backend saat ini tetap berjalan
dan siapkan transisi pemilik yang terkendali beserta inventaris aplikasi, anggaran
kesiapan, dan rollback. Jangan pernah melewati penolakan dengan mengganti berkas
aktif atau mengubah kapabilitas yang diiklankan.

Preflight kandidat memiliki batas waktu 30 detik. Kegagalan mempertahankan kode
terstruktur `BACKEND_PREFLIGHT_*` beserta hash runtime, PID anak, waktu berlalu,
fase pemuatan terakhir yang dilaporkan, status keluar, dan stderr yang dibatasi.
CLI JSON mempertahankan detail kesalahan yang sama yang dibawa melalui Netron.
Pesan kemajuan pemuatan hanya bersifat diagnostik: admisi tetap memerlukan respons
protokol yang berhasil. Timeout dengan fase `not-reported` berarti tidak ada
kemajuan valid yang diterima; hal ini tidak menetapkan penyebab tertentu ataupun
membenarkan aktivasi kandidat.

Pembaruan hangat memerlukan `backendHandoffReviewProtocol: 1` pada backend yang
melayani dan guardian-nya. `--check --json` mengembalikan admisi baca-saja yang
berisi identitas controller, digest konfigurasi efektif, dan percobaan cadangan yang
persis sama. Perintah ini dapat memeriksa cadangan milik sendiri yang diketahui saat
pemulihan berstatus `pending`; perintah ini tidak menerbitkan sertifikat siap,
membatalkan pekerjaan, atau mengotorisasi pemensiunan. Hasil yang tidak diketahui,
pemulihan, dan operasi asing tetap memblokir tinjauan.

`backend upgrade` mandiri merupakan operasi langsung: perintah ini memperoleh admisi
baru dalam pemanggilan tersebut. `--check` terpisah adalah inspeksi, bukan
persetujuan yang tersimpan. Rencana fleet dan local-sync mempertahankan admisi yang
telah ditinjau di seluruh pemanggilan.

Penerapan admisi menggunakan pemeriksaan revisi compare-and-set pada jurnal
operasi cadangan. Percobaan yang telah ditinjau dan selesai diamati tanpa pemutaran
ulang. Percobaan baru atau revisi aktif yang berubah memerlukan rencana baru.
Setelah pengurasan, controller membekukan checkpoint-nya dan membandingkan registri,
definisi efektif, deklarasi infrastruktur yang terselesaikan dan ID bawaan,
lingkungan eksekusi, hibah pemilik, serta inventaris aplikasi dengan tinjauan.
Kandidat memeriksa infrastruktur bawaan terhadap checkpoint beku yang persis sama
tersebut sebelum pemensiunan. Pengakuan prepare yang hilang tidak dicoba ulang:
periksa tiket asli dan checkpoint sebelum melanjutkan.

## Transisi pertama {#first-transition}

Jalankan `omnitron backend status --json` sebelum merencanakan pembaruan. `mode: coupled` berarti backend secara langsung memiliki worker-nya. Fork dan thread yang sedang berjalan tersebut tidak dapat dipindahkan ke parent lain tanpa mengubah siklus hidupnya. **Transisi pertama memerlukan satu kali restart aplikasi yang terkontrol.** Perintah upgrade menolak daemon legacy sebelum melakukan drain atau menghentikan apa pun.

Selama jendela pemeliharaan yang disetujui, pertahankan konfigurasi saat ini, registrasi proyek, inventaris yang sedang berjalan, dan build sebelumnya. Gabungkan pengaturan berikut ke dalam konfigurasi daemon yang sudah ada; jangan mengganti pengaturan autentikasi atau aksesnya:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Direktori tersebut harus dimiliki oleh pengguna daemon, memiliki mode `0700`, dan cukup pendek untuk path soket Unix (soket terpanjang yang dihasilkan harus muat dalam 100 byte). Checkpoint dan soket menggunakan `0600`. Konfigurasi harus dapat diserialisasi; hook yang dapat dieksekusi ditempatkan di modul bootstrap aplikasi.

Mulai dari artefak backend yang tersegel dan verifikasi kesehatan aplikasi, kesiapan (readiness), PID child, keanggotaan pool, serta integritas runtime yang terdaftar. Worker bootstrap aplikasi menggunakan adaptor Omnitron dan instance Titan yang terpasang pada aplikasinya, sehingga mempertahankan identitas DI secara independen dari pohon dependensi backend. Adaptor yang tidak kompatibel atau hilang akan ditolak dengan error yang eksplisit.

## Build dan segel {#build-and-seal}

Lakukan build dan pengujian di direktori checkout atau staging yang terpisah. Jangan pernah membangun ulang dependensi di bawah aplikasi yang sedang berjalan. Source tree harus bersih dan backend harus berisi `BUILD.json` yang valid.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Freezer menyalin runtime dependency closure yang terpasang dan executable Node saat ini ke dalam tree baru yang dimiliki oleh akun instance, menulis ulang tautan paket di dalam artefak, dan mencatat hash berkas di `RUNTIME.json`. Freezer tidak menjalankan skrip instalasi, pembaruan paket, atau operasi jaringan apa pun. Argumen opsional `package=compiled-package-directory` memilih paket workspace yang di-build secara eksplisit; versinya harus cocok dengan graf dependensi yang terpasang. Simpan artefak tersegel saat ini untuk rollback. Jika paket menyertakan Console, output lengkapnya harus tersedia di `webapp/dist/index.html`; direktori `webapp` yang tidak lengkap akan ditolak. Paket headless tidak menyertakan direktori tersebut. Sertakan frontend sebelum proses penyegelan alih-alih memodifikasi artefak yang sudah terpasang.

Gunakan executable Node dan CLI milik artefak saat menjalankan rilis tersebut:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalasi permanen dan cold start {#permanent-installation-and-cold-start}

`backend upgrade` menginstal baik rilis kandidat maupun rollback ke penyimpanan permanen instance sebelum melakukan drain pada backend. Setiap direktori dialamatkan berdasarkan SHA-256 lengkapnya di bawah `$OMNITRON_HOME/runtime/releases/`. Penyalinan tidak pernah memindahkan atau menulis ulang rilis yang sedang berjalan. Executable Node, backend, dan dependency closure yang disalin akan divalidasi ulang sebelum publikasi dan eksekusi; direktori yang sudah ada dengan isi berbeda akan ditolak.

Pemilih (selector) startup disimpan secara transaksional di `runtime/state.db`, menggunakan penyimpan state daemon yang ada dengan durabilitas penuh SQLite. Penyimpan ini mencatat rilis saat ini, rilis sebelumnya, revisi selector, dan rilis launcher yang disematkan secara terpisah. Lease instalasi eksklusif mencegah upgrader atau selector berjalan bersamaan; lease dari installer yang sudah mati dapat dipulihkan. Cold startup berbagi lease tersebut hingga daemon selesai diinisialisasi, sehingga menutup race condition antara pemilihan versi dan berkas PID.

Setelah upgrade pertama berhasil, gunakan entry point yang stabil:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Untuk `OMNITRON_HOME` yang berbeda, launcher berada di direktori `runtime/bin` instance tersebut dan mempertahankan path instance-nya. Launcher mengikuti rilis yang dipilih dan menggunakan Node milik rilis itu sendiri. Jalur startup detached dan foreground yang normal juga menghormati selector. Artefak terpilih yang hilang, dimodifikasi, atau tidak kompatibel merupakan error, bukan fallback implisit ke source checkout.

Startup foreground melepaskan lease instalasi setelah inisialisasi sambil tetap menjaga proses daemon berjalan. Launcher yang meneruskan eksekusi ke runtime terpilih akan menunggu proses tersebut dan mempertahankan status keluarnya (exit status). Kualifikasi CLI native mencakup startup detached, startup foreground yang terinstal, dan penerusan dari runtime lain, termasuk shutdown RPC serta pemanggilan berulang terhadap daemon yang sudah berjalan.

Untuk menyiapkan instalasi saat backend dan execution owner dalam kondisi berhenti:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` hanya menyalin dan memverifikasi. `select` menolak backend atau owner yang sedang berjalan, aktivasi yang belum selesai, dan transisi migrasi yang tidak kompatibel. Gunakan `upgrade` untuk instalasi residen yang sedang berjalan. Memilih rilis tidak memutar ulang checkpoint handoff lama: cold start normal membaca registri proyek dan konfigurasi saat ini. Owner yang masih hidup dengan aplikasi yang ada tetap memerlukan pemulihan tervalidasi, bukan rekonsiliasi startup.

Maksud (intent) aktivasi bersifat tahan lama sebelum penghentian (retirement); selector hanya melakukan commit setelah pemeriksaan kesiapan publik dan identitas aplikasi berhasil. Jika koordinator mati atau publikasi gagal, aktivasi yang belum selesai akan memblokir cold startup. `backend recover` dapat memverifikasi dan mengakui penerus (successor) yang sudah siap tanpa meluncurkan pengendali kedua; jika tidak, perintah ini memulihkan rollback terverifikasi setelah membuktikan bahwa backend tidak ada dan inventaris owner tidak berubah. Diagnostik administratif dan pemulihan tetap dapat diakses melalui launcher stabil selama kondisi ini. Setelah aktivasi berhasil, rilis manajemen yang teruji menjadi bootstrap pemulihan; kandidat yang gagal tidak dapat menggantikannya. Rollback legacy di kemudian hari tetap mempertahankan rilis manajemen yang mumpuni tersebut.

`execution/active-backend.json` tetap menjadi tanda terima (receipt) diagnostik. Basis data instalasi adalah selector startup. Tidak ada penghapusan rilis otomatis: pertahankan rilis terpilih, rilis rollback, rilis launcher, dan setiap artefak yang masih digunakan oleh owner atau aplikasi. Secara khusus, menginstal backend permanen tidak memindahkan owner yang sudah berjalan dari artefak asalnya.

## Mengganti backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` memvalidasi baik artefak kandidat maupun rollback tanpa melakukan drain terhadap permintaan. Aktivasi mengulang validasi sebelum penghentian (retirement). Berkas migrasi basis data yang berubah ditolak secara default. Ekspansi skema master yang kompatibel memerlukan rencana terpisah dan presisi seperti yang dijelaskan di bawah ini. Penggantian juga memeriksa jurnal migrasi yang ada melalui Kysera runner bersama milik Omnitron sebelum membuka ingress publik. Migrasi yang tertunda, berubah, atau tidak dikenal dan belum disetujui akan menolak kesiapan (readiness); pemeriksaan ini tidak pernah membuat riwayat atau menerapkan migrasi. Catatan legacy tanpa checksum tetap secara eksplisit tidak terverifikasi oleh `omnitron migrate verify --daemon`. Menerapkan migrasi secara terpisah tidak melewati pemeriksaan kompatibilitas artefak.

Penggantian berjalan melalui batasan-batasan berikut:

1. Tolak sesi SSH aktif, transfer berkas, pipeline, dan build rilis. Lakukan drain pada panggilan RPC yang sudah diterima, operasi properti, tugas Netron, dan rekonsiliasi infrastruktur hingga balasannya selesai.
2. Verifikasi dan instal artefak kandidat/rollback; validasi identitas serta spesifikasi kontainer native. Tangkap kepemilikan proyek, retry backoff, konfigurasi pemantauan, dan identitas aplikasi dalam sebuah checkpoint privat.
3. Jeda polling metrik dan evaluasi peringatan (alert). Selesaikan pengumpulan sampel child yang sudah diminta dan simpan batch yang diterima secara persisten. Tunggu pekerjaan peringatan yang sedang berjalan hingga selesai. Setelah langkah-langkah ini berhasil, catat grant pengendali baru sebelum mengizinkan mutasi pertamanya. Owner memeriksa epoch pada setiap penulisan dan pengakuan (acknowledgement).
4. Hentikan hanya layanan backend. Owner terus menjalankan aplikasi dan menangkap log.
5. Jalankan kandidat dan adopsi infrastruktur yang ada. Buka RPC publik dan lanjutkan polling metrik setelah kandidat siap.
6. Verifikasi kesiapan publik, identitas owner, epoch, PID aplikasi, waktu mulai, dan jumlah restart. Baru setelah itu selesaikan penghentian (retirement).

**Jika handoff mengalami timeout sebelum penghentian.** Backend yang sedang melayani akan melanjutkan polling.
Periksa `omnitron --json backend installation` untuk melihat aktivasi yang belum selesai dan
`omnitron --json status` untuk melihat generasi owner serta aplikasi.
`omnitron --json metrics` menampilkan penulisan terakhir yang di-commit, sampel dalam antrean, dan
jumlah yang dibuang dalam proses ini.

Backend yang sedang melayani dan dibangun dari `0f4b697b` atau turunannya melaporkan apa yang sedang
ditunggunya pada batas waktu 30 detik. Sebagai contoh, `child metric sampling` mengidentifikasi
penarikan sampel yang belum selesai, `metric storage flush` mengidentifikasi persistensi, dan
`writing the firing delivery receipt` mengidentifikasi penulisan basis data setelah peringatan
dikirim. `pendingSamples` dan `writing` menunjukkan antrean metrik pada saat itu.
Persistensi metrik dapat selesai sementara notifikasi masih dalam proses pengiriman.
Build yang lebih lama melaporkan satu timeout metrik tunggal untuk semua penantian ini.

Sebuah pool dapat mengganti worker setelah handoff sesuai kebijakan daur ulang (recycling) normalnya. Bandingkan inventaris yang ditangkap pada waktu transfer terlebih dahulu. Untuk perubahan PID yang terjadi setelahnya, cocokkan ID worker di log owner dengan alasan daur ulangnya (misalnya, `max_lifetime`) dan kode keluarnya.

Kandidat yang gagal akan dihentikan dan artefak sebelumnya dijalankan di bawah epoch baru. Rollback tidak menggunakan kembali grant lama. Kegagalan untuk membuktikan identitas atau pelestarian inventaris akan menghentikan pemulihan otomatis alih-alih menebak proses mana yang harus dihentikan atau diluncurkan ulang.

Layanan yang gagal sebelum membuat kontainer dapat mentransfer status gagalnya apabila inspeksi Docker native mengonfirmasi bahwa kontainer tersebut tidak ada. Checkpoint mengikat ketiadaan tersebut secara terpisah dari layanan yang diinginkan beserta error-nya; kandidat memverifikasinya kembali dan mempertahankan kegagalan tersebut. Daemon Docker yang tidak tersedia bukanlah bukti ketiadaan. Kontainer yang sebelumnya teramati lalu hilang, identitas/spesifikasi kontainer yang berubah, atau checkpoint legacy tanpa bukti ini tetap menolak transfer. Handoff tidak memperbaiki infrastruktur atau mengubah layanan yang gagal menjadi sehat.

### Verifikasi tanda terima mount sebelumnya {#historical-mounts}

Beberapa backend versi lama mencatat mount sesuai urutan yang dikembalikan oleh Docker.
Selama handoff, kandidat memeriksa setiap kontainer yang dipertahankan satu kali. Jika
perbandingan kanonis berbeda, kandidat dapat membandingkan tanda terima sebelumnya
yang lengkap terhadap observasi yang sama dalam urutan aslinya.
Kandidat tidak dapat mencampur format perbandingan antarlayanan atau mencoba urutan alternatif.

Setelah cocok, monitor menggunakan perbandingan kanonis. Monitor mempertahankan
persetujuan awal untuk pemulihan dan memeriksa sumber daya kembali saat kembali. Jika bukti
yang diperlukan hilang, handoff berhenti. Berkas gateway yang berubah memerlukan
[pembaruan konfigurasi yang ditinjau](./releases.md#prepare-gateway) secara terpisah. Kontainer yang sedang
berjalan saja tidak dapat membuktikan konfigurasi mana yang dimuat oleh worker-nya.

## Pemulihan setelah backend crash {#recovery-after-a-backend-crash}

Backend residen yang tersegel mengelola jurnal pemulihan privat di samping soket pemilik, pada `execution/recovery.db`. Jurnal ini menggunakan kembali penyimpanan SQLite daemon dengan `synchronous=FULL`. Sebelum mengubah pencatatan kepemilikan, backend membatalkan validitas sertifikat sebelumnya secara persisten; penulisan yang gagal akan menolak mutasi tersebut. Snapshot terakhir tetap tersedia secara privat untuk diagnosis, tetapi tidak pernah diterima sebagai sertifikat pemulihan saat ini.

Setiap lima detik, backend yang tenang membaca pemilik, registri proyek, dan pencatatan infrastrukturnya tanpa mengosongkan ingress, menyediakan kontainer, atau menjeda aplikasi. Backend ini hanya memublikasikan generasi yang stabil tanpa mutasi eksekusi atau operasi siklus hidup yang belum selesai. Sesi SSH aktif, transfer, pipeline, dan build mencegah sertifikasi. Snapshot yang tidak berubah tidak ditulis ulang. `execution.recovery` melaporkan `pending`, `ready`, atau `unavailable` beserta alasannya; operasi yang tertunda bukanlah kegagalan kesehatan aplikasi.

Jalankan `omnitron backend recover` tanpa checkpoint untuk memulihkan backend yang mengalami crash dari sertifikatnya saat ini. Perintah ini menolak controller yang masih hidup, aktivasi yang belum selesai, artefak terpilih yang belum terverifikasi atau berbeda, registri proyek yang berubah dari luar, grant pemilik/controller yang berubah, atau perbedaan apa pun dalam inventaris aplikasi yang tercatat. Adopsi infrastruktur memeriksa spesifikasi kontainer aktual sebelum kesiapan publik. Pemulihan memperoleh grant berpagar (fenced grant) baru dan menggunakan jalur penggantian tervalidasi yang sama seperti pembaruan terencana; pemulihan tidak pernah memutar ulang startup aplikasi atau migrasi.

Crash selama mutasi dapat membuat pemulihan tidak tersertifikasi. Inventaris proses yang berubah, termasuk restart aplikasi setelah sertifikat diterbitkan, juga memerlukan rekonsiliasi alih-alih adopsi otomatis. Gunakan alasan yang dilaporkan dan jurnal privat untuk menyelidiki masalah; jangan menghentikan pemilik yang masih hidup agar pemeriksaan lolos. Jika pemulihan itu sendiri terhenti setelah menyiapkan grant-nya, instalasi runtime akan mencatat checkpoint handoff eksplisit untuk `omnitron backend recover /absolute/private/handoff-ID.json`.

Kontrol pemulihan dan upgrade bertarget tambahan:

- **Rollback kandidat tersertifikasi:** jika backend kandidat sudah
  memublikasikan sertifikat pemulihannya sendiri sebelum pemeriksaan inventaris
  akhir gagal, pratinjau dan terapkan rollback dengan
  `omnitron backend recover <checkpoint> --certified-candidate --check` dan
  `--review <sha256>`.
- **Pemulihan status saat ini secara dingin (cold current-state recovery):** setelah
  penulis yang ditinjau keluar dalam status penahanan `unconfirmed`, periksa
  `omnitron backend installation --recovery` (`userServiceBinding`) dan tinjau
  pemulihan dengan `omnitron backend recover --current-state --check` diikuti
  oleh `--review <digest>`.
- **Checkpoint guardian & upgrade pra-periksa:** siapkan penggantian guardian
  dari checkpoint pemulihan yang ada dengan
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  atau jalankan upgrade yang terikat pada berkas pemeriksaan tersimpan dengan
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Pelaporan progres & sinkronisasi lokal otomatis:** atur
  `OMNITRON_UPDATE_PROGRESS=1` untuk mengalirkan event progres berbatas baris
  baru (newline-delimited) di stderr selama `omnitron --json runtime update`.
  Untuk cakupan pengembangan lokal yang tidak berubah, gunakan
  `pnpm exec xec update local-auto --status` dan
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (atau
  `pnpm exec xec host-update` untuk upgrade host).
- **Kompatibilitas rollback Studio dan Flows:** sebelum melakukan rollback
  controller ke rilis tersegel yang lebih lama, periksa
  `shared/controller-journal-formats.json` (`studioProviders: 1`) dan kosongkan
  atau pagari giliran tim Studio yang aktif, sesi adapter bersamaan, serta
  transfer flow antar-peer; controller lama yang mendahului suatu format jurnal
  tidak dapat membuka kembali catatan ruang atau transfer flow yang lebih baru
  dengan aman.

Jurnal ini sendiri tidak memasang supervisor OS atau menjanjikan pemulihan dari kegagalan pemilik/host. Mode tak terkelola tetap membutuhkan operator atau controller eksternal untuk memanggil pemulihan setelah membuktikan bahwa backend telah mati.

## Supervisi OS independen {#independent-os-supervision}

Dengan `executionHost.enabled`, `omnitron service install --prepare` menulis rencana yang dapat ditinjau di bawah `runtime/supervision-plan` tanpa menghentikan proses atau memuat layanan OS. Rencana tersebut berisi konfigurasi runtime privat dan kedua definisi layanan. Untuk backend yang sedang berjalan, persiapan memerlukan sertifikat pemulihannya saat ini dan mengambil lingkungan dari proses tersebut. Perintah ini menunggu hingga 15 detik untuk sertifikat yang tertunda, sembari melepaskan lease instalasi di antara percobaan agar penerbit dapat melanjutkan prosesnya. Setiap percobaan mengulang pemeriksaan admisi; sertifikat harus cocok dengan PID backend saat ini dan runtime yang dipilih. Penantian yang kedaluwarsa melaporkan penolakan yang konkret dan tidak menerbitkan rencana parsial. Penantian ini tidak pernah menghentikan proses atau melewati validasi pemulihan. Instalasi mempertahankan lingkungan yang telah disiapkan selama jeda tersebut alih-alih menggantinya dengan nilai dari shell yang menginstal. Owner tak terkelola yang aktif tidak dapat mengubah kepemilikan layanan OS secara langsung di tempat: selesaikan shutdown awal yang terkontrol sebelum menjalankan `omnitron service install`. Instalasi menolak backend atau owner yang sedang berjalan alih-alih menghentikannya secara implisit.

Rencana default menyematkan kedua peran pada runtime yang dipilih. Untuk menyiapkan
owner terinstal yang berbeda, gunakan `omnitron service install --prepare --owner-runtime <sha256>`.
Pemverifikasi artefak standar memeriksa byte tersegel, kompatibilitas native, serta
kapabilitas eksekusinya terhadap backend yang dipilih. Rencana mencatat kedua hash
dan merender masing-masing peran dari executable-nya sendiri; instalasi memerlukan hash
owner dan backend terpilih serta cakupan layanan yang sama. Hal ini memungkinkan kombinasi
pemulihan yang dikualifikasi secara eksplisit tanpa mengedit file layanan yang dihasilkan. Hal ini tidak menetapkan kompatibilitas aplikasi atau skema data: kualifikasikan keduanya secara terpisah, termasuk segala batasan pemantauan sumber (source-watch).

Setelah menghentikan instance, ulangi `omnitron service install --prepare` untuk
meninjau owner terinstal yang berbeda atau backend yang baru dipilih. Persiapan memvalidasi
struktur rencana yang tersimpan, instance, direktori eksekusi, cakupan layanan, serta identitas
peran native. Proses ini menyalin lingkungan privat yang tersimpan secara persis, termasuk
rahasia (secret) di dalamnya, meskipun shell yang melakukan persiapan tidak memiliki variabel yang bersangkutan. Catatan tersimpan
yang tidak valid akan ditolak; persiapan tidak menggantinya dengan nilai default shell.
Tinjau rencana baru tersebut sebelum menginstal. Instalasi tetap menolak pilihan owner
atau backend yang berubah sampai persiapan eksplisit mencatat binding tersebut.

Persiapan dan instalasi berbagi kunci operasi runtime. Instalasi juga
mensyaratkan job launchd telah di-unload, atau unit systemd berstatus tidak aktif tanpa job yang
mengantre, dan memeriksa ulang bukti proses sebelum menulis file aktif. Hasil kueri OS yang tidak
diketahui akan menolak instalasi. Untuk jendela pemeliharaan owner yang terencana, pastikan terlebih dahulu
sertifikat pemulihan sudah siap, guardian dalam kondisi siap tanpa operasi yang tertunda, dan pilihan
runtime sudah mantap; sertifikat dapat menjadi siap sebelum serah terima selesai.

Untuk jendela pemeliharaan owner, tinjau dan hentikan setiap stack aplikasi dengan
`stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan
mode yang sama dengan digest tinjauannya. Langkah ini mempertahankan database, cache, kontainer
stack lainnya, kepemilikan, dan rilis terpilih sembari menonaktifkan pemulihan aplikasi (resume)
secara tahan lama serta memblokir (fencing) dimulainya watcher/pemulihan. Konfirmasikan keluarnya proses dan setiap
tanda terima per node sebelum mematikan layanan owner native. Jangan menggantinya dengan
penghentian stack penuh apabila rencana mengharuskan infrastruktur tetap tersedia.
Kontainer yang dipertahankan saja tidak membuktikan keamanan pemulihan aplikasi atau skema data;
kualifikasikan rilis yang tepat dan pemulihan domain secara terpisah. Setelah owner baru
terverifikasi, mulai rilis yang telah ditinjau secara eksplisit dan periksa kesehatannya. Restart backend
atau owner tidak boleh membatalkan penghentian pemeliharaan secara diam-diam.

Owner berjalan di `dev.omnitron.owner` pada macOS atau `omnitron-owner.service` pada Linux. Layanan daemon yang ada menjalankan guardian, yang memiliki semua generasi backend. Guardian menggunakan fungsi penggantian dan pemulihan tersertifikasi yang sama dengan CLI. Pembaruan dan pemulihan melalui CLI didelegasikan lewat soket Unix privatnya, sehingga penerus yang diluncurkan dari shell tidak dapat lolos dari supervisi OS. Identitas kontrol privat backend yang dipilih menentukan direktori home instance-nya sebelum pencarian supervisor; soket publik kustom tidak pernah diarahkan ke instance default shell pemanggil. Pemulihan memperoleh instance dari checkpoint yang tervalidasi atau jurnal tersertifikasi dan memeriksa direktori eksekusinya. Guardian menolak pembaruan atau pemulihan milik instance lain. Tidak ada endpoint HTTP publik yang mengekspos soket ini.

Inspeksi kesehatan guardian secara berkala bukan merupakan operasi operator. Satu perintah dapat mereservasi admisi sementara inspeksi baca-saja tersebut selesai, paling lama sepuluh detik. Perintah kedua, pemulihan aktif, atau shutdown akan ditolak. Admisi mengulang pemeriksaan isolasi sebelum memulai pekerjaan. Perintah yang melewati batas waktu tidak pernah dijalankan belakangan, dan `operationPending` mencakup perintah yang direservasi tersebut. Perbaikan ini berada di dalam guardian: mengganti backend saja tidak dapat memperbarui perilaku admisi guardian versi lama.

Sebelum menerima owner terkelola, backend memverifikasi PID utama launchd/systemd native, induk guardian-nya, dan, di Linux, cgroup owner/backend yang terpisah. Konfigurasi atau flag lingkungan saja tidak dapat menetapkan isolasi. Titik masuk layanan memverifikasi artefak yang disematkan sebelum mengimpor runtime. Kandidat backend tetap berada di grup proses guardian; proses owner dan aplikasi tetap berada di layanan terpisahnya masing-masing.

Jika backend mati, guardian memulihkannya hanya dari checkpoint tersertifikasi atau aktivasi terputus yang tercatat. Jika guardian mati, OS me-restart-nya dan pemeriksaan kepemilikan yang sama berlaku. Percobaan ulang pemulihan menggunakan backoff terbatas dan mempertahankan alasannya ketika status tidak dapat dibuktikan. `omnitron service status` membaca diagnostik guardian bahkan saat backend tidak tersedia; `execution/supervisor.log`, `supervisor-state.json`, dan `backend-startup.log` privat menyediakan bukti dasarnya. Backend yang masih hidup namun belum terverifikasi tidak pernah diduplikasi atau dimatikan secara otomatis.

Layanan owner secara sengaja tidak melakukan restart setelah crash pada boot host yang sama. Beberapa aplikasi klasik menggunakan grup proses terpisah, sehingga owner baru tidak dapat berasumsi bahwa seluruh proses pendahulunya telah lenyap. Tanda terima yang tahan lama (durable receipt) membedakan antara shutdown bersih, boot host baru, dan kepemilikan yang tidak pasti. Rekonsiliasi proses yang masih bertahan sebelum pemulihan owner; mengubah tanda terima saja bukanlah rekonsiliasi. `omnitron down` normal menghentikan layanan sekaligus aplikasi, dan `omnitron up` memulainya kembali. Restart OS khusus backend mempertahankan aplikasi apabila checkpoint tersertifikasi tersedia.

Untuk cakupan sistem, lakukan persiapan sebagai pemilik instance non-root dengan `omnitron service install --scope system --prepare`, lalu minta administrator menginstal file unit yang telah ditinjau pada path yang dilaporkan. Unit sistem menyebutkan akun tersebut secara eksplisit. Jangan menyiapkan runtime aplikasi sebagai root atau menyalin rahasia (secret) ke dalam direktif lingkungan unit. Catatan supervisi privat menyimpan nilai lingkungan runtime yang diperlukan; definisi unit hanya membawa path instance.

### Memigrasikan node Linux yang sudah ada {#migrating-an-existing-linux-node}

Daemon yang terkopel memiliki proses aplikasinya sendiri. Transisi pertamanya ke layanan sistem independen memerlukan restart aplikasi yang terkontrol. Penggantian **backend** berikutnya mempertahankan owner, PID aplikasi, dan binding dependensi runtime. Mengganti owner itu sendiri tetap memerlukan jendela pemeliharaan.

Siapkan salinan tersegel menggunakan executable Node dan dependensi terinstal dari node tersebut. Sebelum menghentikan apa pun, validasi pembaca bootstrap aplikasi, kesehatan operasional, izin soket privat, identitas supervisor native, dan lingkungan yang tersimpan. Simpan konfigurasi lama, definisi unit, registrasi proyek, dan cadangan SQLite online; siapkan unit owner/backend yang baru serta prosedur rollback yang konkret berdampingan dengan instalasi yang sedang berjalan.

Penggantian owner juga memerlukan pemeriksaan pemulihan aplikasi dingin (cold application recovery) di kedua
arah. Jalankan admisi rilis standar terhadap registrasi proyek yang sebenarnya,
input konfigurasi, dan arsip terpilih untuk kandidat maupun
rollback. Handle peluncuran yang dipertahankan oleh aplikasi yang sedang berjalan tidak membuktikan bahwa
owner baru dapat memuat rilisnya setelah input tersebut berubah. Keberhasilan pemeriksaan serah terima backend
saja tidak mengkualifikasi pemulihan tersebut. Selesaikan penyimpangan deklarasi
sebelum jendela pemeliharaan; jangan melewati verifikasi digest selama pemulihan.

Proses anak bootstrap dan pool menggunakan `cwd` yang dideklarasikan aplikasi, dan mundur
ke direktori proyeknya jika tidak ada. File persisten harus berada di sana atau di direktori
data yang dikonfigurasi secara eksplisit, tidak pernah di dalam runtime owner yang tersegel. Validasi
batasan ini dengan proses anak yang nyata; hash paket yang tidak berubah tidak membenarkan
penulisan tak terduga ke pohon runtime yang terinstal.

Pertahankan akun instance, direktori home, dan binding dependensi aplikasi yang sudah ada. Mengubah instalasi lama milik root ke akun lain merupakan migrasi terpisah: hal itu dapat memengaruhi file aplikasi, kredensial, dan akses kontainer. Alur otomatis `service install --prepare` tetap mensyaratkan akun non-root untuk instalasi sistem baru. Migrasi yang ditinjau administrator atas instance lama milik root harus secara eksplisit mempertahankan identitas dan path kontrol privat tersebut; hal ini tidak mengizinkan daemon kedua atau soket bersama.

Selama jendela yang disetujui, nonaktifkan pemantauan file (file watching), hentikan aplikasi secara graceful, verifikasi bahwa prosesnya telah keluar, lalu pensiunkan daemon lama. Aktifkan eksekusi residen, pilih runtime tersegel, dan instal kedua layanan yang disupervisi secara independen. Mulai owner sebelum backend. Konfirmasikan inventaris aplikasi awal, kesehatan operasional, sertifikat pemulihan yang siap, cgroup native yang terpisah, dan pengiriman log yang tahan lama sebelum melanjutkan ke node lain.

Rencanakan startup proses dan kesiapan domain secara terpisah. Prosesor aliran (stream processor) dapat
berstatus online sementara ia merekonstruksi jendela observasi yang lengkap; koneksi yang sehat
atau PID yang berjalan bukanlah bukti bahwa keluarannya dapat digunakan. Tetapkan anggaran
penerimaan dari kebutuhan data riil beban kerja, latensi startup, dan irama
pengambilan sampel. Misalnya, jendela input lima menit dapat memerlukan satu menit penuh tambahan
pada batasnya. Batas waktu kesehatan generik empat menit akan memaksa rollback yang tidak perlu
dan menciptakan celah kedua pada input tersebut.

Catat pemeriksaan tertunda terbaru, alasannya, dan waktu tunggu yang telah berlalu. Koneksi
berhasil berikutnya menggantikan galat soket sebelumnya dalam diagnosis; jangan
laporkan galat lama tersebut ketika kesehatan domain adalah penghambat sebenarnya. Pertahankan
hasil kesehatan awal dan tahan keluaran dependen hingga pemeriksaan tersebut lulus. Jangan pernah
memalsukan kelengkapan, memutar ulang prakiraan yang terlewat, atau me-restart kolektor yang sehat berulang kali
untuk menghilangkan peringatan jendela data. Sertakan persyaratan kesiapan yang sama
dalam verifikasi rollback. Jika pemulihan runtime telah berhasil tetapi kesiapan data
masih tertunda, laporkan kedua status tersebut secara terpisah dan verifikasi pemulihan sebelum menutup
catatan pemeliharaan.

Rollback memulihkan kepemilikan layanan, konfigurasi, dan runtime yang dipertahankan. Proses ini harus terlebih dahulu membuktikan bahwa owner baru dan proses aplikasinya telah berhenti. Simpan log yang baru ditulis, konfirmasi replikasi, dan data aplikasi: jangan memulihkan snapshot SQLite pra-transisi di atasnya. Pertahankan jurnal runtime dan eksekusi dari transisi yang gagal untuk keperluan diagnosis.

Deployment aplikasi jarak jauh mengenali backend terkelola tersegel yang sudah mantap melalui runtime yang dipilih, induk guardian native, dan cgroup owner/backend yang terpisah. Pilihan yang usang atau proses yang tidak cocok akan ditolak. Alur kerja `fleet upgrade` yang terkopel menolak node yang disupervisi secara independen sebelum menghentikan atau mengikat ulang aplikasi apa pun. Gunakan `fleet rollout` untuk backend terkelola jarak jauh yang terdaftar dan `backend upgrade <sealed-runtime>/packages/0/dist` untuk supervisor lokal. Pertahankan bundel kerangka kerja yang masih dirujuk oleh aplikasi.

## Metadata checksum pada migrasi yang sudah ada {#checksum-metadata-on-existing-migrations}

Menambahkan checksum yang dideklarasikan ke migrasi prosedural yang sudah ada tidak mengubah operasi skemanya. Pemeriksaan kompatibilitas bersama yang digunakan oleh pemilihan dingin (cold selection) dan penggantian backend hanya mengizinkan perubahan ini jika semua file dan folder migrasi tidak berubah serta sintaks yang dapat dieksekusi pada registri identik setelah menghapus properti checksum literal tersebut. Nama, urutan, binding `up`/`down` yang diimpor, dan referensi migrasi SQL harus tetap tidak berubah. Entri dinamis, isi yang diubah, hook, pernyataan tambahan, dan penggantian checksum yang sudah dideklarasikan akan ditolak. Inspeksi mem-parse registri tanpa mengimpornya atau mengeksekusi kode migrasi.

Guardian yang lebih lama masih membandingkan keseluruhan registri byte demi byte. CLI kandidat menjelaskan batasan ini sebelum mengosongkan (drain) apa pun. Gunakan [transisi guardian yang ada](#updating-the-guardian) untuk menginstal guardian dengan `migrationChecksumMetadata: 1`, sambil mempertahankan backend yang dipilih, pemilik eksekusi, dan proses aplikasi. Lalu ulangi `backend upgrade --check` dan transisi backend yang telah ditinjau. Ini tidak memerlukan penggantian pemilik; perubahan kapabilitas pemilik lainnya tetap menjadi operasi pemeliharaan terpisah.

Tidak ada baris riwayat migrasi yang ditulis ulang atau diadopsi oleh pemeriksaan kompatibilitas ini. Checksum historis yang bernilai null tetap tidak diketahui, termasuk waktu eksekusi aslinya. Rollback ke registri yang lebih lama dapat menghapus deklarasi checksum, tetapi tidak pernah menghapus checksum yang tercatat dari database. Runtime yang lebih lama tersebut mungkin tidak dapat memverifikasi deklarasi tersebut; hal itu tidak boleh dilaporkan sebagai bukti integritas baru. SQL/skema yang berubah tetap memerlukan rencana skema terpisah di bawah ini.

## Ekspansi skema yang kompatibel {#compatible-schema-expansion}

Perubahan skema dan penggantian backend adalah operasi yang terpisah. `omnitron backend schema prepare` membaca database master yang sedang berjalan dan menyimpan rencana privat; `omnitron backend schema apply` menerapkan atau melanjutkan rencana tersebut di bawah advisory lock Kysera yang sama seperti migrasi Omnitron normal.

Jika peluncur aktif lebih lama dari perintah ini, panggil kandidat terverifikasi secara langsung: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Menginstal artefak saja tidak memilihnya atau memperbarui peluncur yang sedang berjalan. Setelah aktivasi backend berhasil, peluncur stabil menggunakan rilis yang dipilih.

Sebelum mempersiapkan, aktifkan bridge kompatibilitas yang mendukung protokol ekspansi skema 1 sambil mempertahankan registri migrasi yang ada. Untuk layanan independen, perbarui guardian ke rilis yang memahami rencana skema. Kedua langkah ini mempertahankan pemilik eksekusi dan proses aplikasi. Backend lama tanpa protokol kompatibilitas akan ditolak.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Persiapan menginstal kandidat tersegel tanpa memilih atau menjalankannya sebagai backend. Mulai Omnitron 0.4.13, tahap ini menggunakan tinjauan kepemilikan baru yang sama seperti serah terima backend: cadangan lokal yang diketahui kepemilikannya dapat terus berjalan saat database diinspeksi. Tinjauan ini tidak membatalkan cadangan maupun mensertifikasi pemulihan. Menerapkan skema tetap memerlukan sertifikat pemulihan idle terkini; tidak ada DDL yang diotorisasi hanya oleh persiapan. Rencana tersebut mengidentifikasi kedua hash runtime lengkap, instans, identitas database dan skema PostgreSQL yang sebenarnya, isi migrasi yang tidak berubah, registri yang berurutan, checksum baru yang persis, riwayat saat ini, dan pemilik yang dipertahankan. Rencana ini tidak memuat kata sandi database. Hanya migrasi yang dideklarasikan secara eksplisit sebagai ekspansi kompatibel ke belakang dalam kebijakan kandidat yang ditinjau yang memenuhi syarat. Nama file baru saja tidak cukup. Kebijakan 0.4.13 yang dipublikasikan mencakup hasil tanda terima replikasi, riwayat metrik, lease klaster, dan catatan penerimaan pipeline yang dapat bernilai null. Setiap kandidat mendeklarasikan ekspansi yang didukungnya di `schema-expansion-policy.ts`. Rollback runtime tetap mempertahankan kolom aditif beserta datanya. Rollback tidak boleh menjalankan down migration yang bersifat destruktif untuk menghapus permintaan yang ditinjau atau riwayat pemulihan. Kualifikasikan runtime rollback yang dipertahankan terhadap skema yang diperluas dan proyeksi DTO publiknya.

Penerapan memverifikasi ulang instans langsung dan pilihan. Proses ini mempublikasikan tanda terima kompatibilitas yang tepat secara persisten **sebelum** mengeksekusi DDL, lalu memeriksa riwayat lagi pada koneksi terkunci Kysera. Perolehan kunci database dibatasi hingga lima detik per kunci dan pernyataan individual hingga enam puluh detik; database yang terblokir menghasilkan kesalahan, bukan penantian skema tanpa batas. Interupsi koordinator dapat meninggalkan rencana yang disetujui: jalankan ulang perintah `apply` yang sama. Penambahan yang telah di-commit dikenali dari checksum yang tercatat dan tidak diputar ulang. Perubahan riwayat yang tidak terkait, penyimpangan (drift), definisi yang hilang, atau database yang berbeda akan menghentikan operasi.

Jurnal daemon kini menyimpan checksum konten baru melalui kolom checksum Kysera yang dapat bernilai null. Nama yang ada, stempel waktu, dan checksum lama yang tidak diketahui tetap tidak berubah; hal ini tidak membuktikan keaslian sumber lama secara retroaktif. Inspeksi baca-saja tidak pernah membuat kolom tersebut. Selama penyiapan migrasi, Kysera menambahkannya sambil memegang kunci yang ada. Jurnal yang terpasang dan identitas kunci tetap dipertahankan.

Runtime kompatibilitas menerima riwayat migrasi masa depan hanya jika tanda terima privat cocok dengan artefak imutabelnya sendiri, isi migrasi asli, identitas database, dan setiap checksum masa depan yang diamati. Hal ini juga mendukung restart dingin setelah migrasi di-commit tetapi koordinator mati sebelum menandai rencana selesai. Baris masa depan yang tidak diketahui atau tanpa checksum akan ditolak. Runtime kompatibilitas tidak dapat melakukan rollback terhadap migrasi yang tidak dimilikinya.

Pada build yang berisi `d52ccdde`, peringatan **Linux storage degraded** menambahkan migrasi PostgreSQL `018_host_storage_alert` di master dan migrasi `002_host_storage_alert` di node SQLite. Sebelum ekspansi, jalankan backend yang kompatibel yang dapat membedakan peringatan yang dihasilkan secara lokal dari peristiwa yang diterima dari node terautentikasi. Omnitron memverifikasi penulis yang dipertahankan dan isi migrasi yang persis. Peristiwa sebelumnya yang asalnya tidak dapat dipastikan tetap berada dalam riwayat sebagai tidak terverifikasi. Master mengikat skema baru ke kedua runtime tersegel dalam tanda terima lokalnya. Node SQLite menerapkan migrasinya saat startup dan dapat kembali ke backend yang kompatibel tersebut dengan riwayat lokalnya tetap utuh.
[Diagnostik penyimpanan host](./diagnostics.md#host-storage-health)

Untuk kembali ke bridge yang dipertahankan, gunakan `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Skema tetap dalam kondisi diperluas. Baik peningkatan maupun rollback memvalidasi ulang rencana dan database yang diterapkan; `--schema-plan` bukan pengesampingan kompatibilitas umum. Simpan rencana, tanda terima, indeks tanda terima, dan kedua rilis tersegel selama rollback masih diperlukan.

Mulai Omnitron 0.4.13, instans terkelola yang berhenti dapat memilih runtime yang terinstal menggunakan bukti terapan yang sama:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Database diinspeksi melalui lingkungan terkelola privat. Biner rollback asli tetap disematkan; kandidat yang diperbaiki harus mempertahankan pohon migrasi master dan node target secara lengkap. Persetujuan yang dipublikasikan, identitas database, urutan registri, checksum, dan riwayat divalidasi ulang. Inspeksi menggunakan sesi PostgreSQL baca-saja. Tidak ada DDL atau persetujuan baru yang tersirat. Persyaratan layanan berhenti yang normal dan tinjauan infrastruktur tetap berlaku. Format tersimpan lainnya, seperti cadangan yang tidak diketahui yang ditinjau, dapat secara independen melarang backend yang lebih lama meskipun skema SQL-nya kompatibel.

Setelah rollback tingkat aplikasi, skema aditif mungkin sudah di-commit. Untuk kandidat yang diperbaiki dengan **definisi migrasi yang identik**, siapkan pengikatan baru dari rencana terapan yang dipertahankan:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Persiapan memverifikasi runtime tersegel asli, identitas database, urutan registri, isi migrasi, checksum, dan riwayat eksekusi lengkap. Tahap ini mempertahankan baseline asli; checksum lama yang tidak diketahui tetap tidak diketahui. Menerapkan pengikatan baru mengambil kunci migrasi yang sama dan tidak melakukan DDL ketika ekspansi yang ditinjau sudah selesai. Rencana yang belum selesai harus dilanjutkan terlebih dahulu; migrasi baru, riwayat yang berubah, atau runtime rollback asing akan ditolak. Rencana dan tanda terima asli tetap tersedia untuk audit dan rollback.

Alur kerja ini saat ini mencakup ekspansi PostgreSQL master. Transisi SQLite node lokal, perubahan skema destruktif, perubahan urutan, dan pengeditan pada isi migrasi yang sudah diterapkan memerlukan peluncuran terpisah. Tidak ada endpoint Console publik yang dapat mengeksekusi rencana skema atau artefak lokal.

## Memperbarui guardian {#updating-the-guardian}

`omnitron backend guardian` mengelola guardian secara independen dari pemilihan backend dan execution owner. Untuk layanan pengguna yang didukung dan layanan sistem Linux milik root yang memenuhi syarat, `omnitron backend guardian prepare` menyimpan sebuah rencana dan `omnitron backend guardian apply` menerapkan atau melanjutkannya:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Teruskan root runtime yang tersegel ke `guardian prepare`, bukan subdirektori `packages/0/dist`-nya. Direktori hasil kompilasi tersebut merupakan input untuk `backend upgrade`; penginstal guardian menyelesaikan file miliknya sendiri dari manifes runtime. Rollback yang telah ditinjau menggunakan artefak yang tercatat untuk masing-masing peran ketika rilis-rilis ini berbeda.

Gunakan runtime manajemen yang menyediakan `--check`. Opsi ini membaca rencana yang telah disiapkan dan memeriksa ulang backend yang dipilih, owner, inventaris, operasi yang tertunda, unit native, dan batas penghentian Linux tanpa memulai transisi. Tinjau `phase: prepared` dan `checked: true` sebelum memberikan persetujuan. Rencana yang sudah selesai akan mengembalikan tanda terima sebelumnya dengan `checked: false`, yang bukan merupakan pemeriksaan kesiapan baru. Proses apply melakukan pemeriksaan tersebut kembali di bawah lease instalasi.

Setelah meninjau bukti saat ini, terapkan rencana yang sama secara terpisah.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jika launcher yang terpasang berasal dari versi sebelum perintah-perintah ini tersedia, panggil executable `node` milik kandidat dan `packages/0/dist/cli/omnitron.js` secara langsung. Tahap persiapan memverifikasi dan memasang runtime manajemen yang tersegel, mencatat file unit yang dimuat serta identitas owner/aplikasi saat ini, dan menyimpan rencana privat. Tahap ini tidak menghentikan layanan. Catatan tersebut berisi konfigurasi supervisi dan unit asli untuk pemulihan; jangan mempublikasikan isinya.

Backend yang sedang melayani menyediakan jalur soket publiknya melalui layanan kontrol privat yang terautentikasi. Membaca konfigurasi ini tidak memerlukan sertifikat pemulihan. Dengan `backupHandoffProtocol: 1`, rencana juga mencatat secara persis percobaan pencadangan milik lokal yang boleh dibatalkan oleh transisi. Persiapan dan `--check` hanya memeriksa operasi-operasi ini. Operasi pemulihan (restore), hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap menjadi penghambat.

Proses apply meneruskan referensi yang telah ditinjau ke handoff backend biasa. Percobaan yang sudah selesai diamati tanpa pemutaran ulang (replay); percobaan aktif yang baru atau berubah memerlukan rencana baru. Setelah menguras (drain) pencadangan yang disetujui, backend memperoleh checkpoint ketatnya dan mencatat intensi aktivasi. Barulah setelah itu Omnitron menghentikan job OS native milik guardian, mengganti unit dan konfigurasi privatnya, serta memulai guardian yang baru. Rilis backend yang sudah ada dipulihkan dengan epoch controller yang baru. Proses owner dan aplikasi tetap berada di job terpisah mereka. Permintaan CLI dan Console dijeda sementara kontrol backend dipulihkan.

Jika balasan persiapan hilang, rencana tetap berstatus `preparing`. Melanjutkan rencana yang sama harus mengamati tiket controller aslinya; sistem tidak pernah mengulang persiapan yang belum diakui atau menyimpulkan keberhasilan dari balasan yang hilang.

Sebuah pool dapat mendaur ulang worker saat rencana menunggu peninjauan. Jika pemeriksaan read-only menolak inventaris yang berubah sebelum penghentian (retirement), siapkan rencana baru dan tinjau PID serta bukti inventaris barunya. Pertahankan tanda terima yang lama. Perubahan setelah transisi dimulai memerlukan inspeksi terhadap fase dan checkpoint aslinya.

Rencana ini dapat dilanjutkan kembali: jalankan perintah `apply` yang sama setelah terjadi interupsi koordinator. Perintah ini menolak unit yang berubah, owner yang berbeda, inventaris aplikasi yang berubah, atau aktivasi yang berkonflik. Rencana yang sudah selesai mengembalikan tanda terima aslinya tanpa memulai proses lain; gunakan `omnitron backend status` untuk melihat status saat ini. Untuk kembali ke guardian sebelumnya, siapkan rencana baru untuk runtime tersegelnya yang dipertahankan. Tidak ada migrasi basis data yang dilakukan, dan pemeriksaan kompatibilitas kandidat backend tetap berlaku.

Penggantian guardian mendukung layanan pengguna launchd/systemd dan layanan sistem Linux milik root dengan unit yang dimuat dan dapat dihentikan secara independen. Untuk cakupan sistem, tahap persiapan memeriksa unit yang terpasang, executable-nya, propagasi penghentian, hook, dan drop-in. Tahap apply memeriksa ulang properti-properti tersebut serta mempertahankan akun, environment, dan direktori kerja milik unit. Siapkan dan tinjau rencana guardian terpisah untuk instalasi yang berasal dari sebelum adanya fenced fleet handoff. Memperbarui runtime milik execution owner tetap memerlukan jendela pemeliharaan aplikasi.

Di Linux, cgroup guardian secara lengkap hanya boleh berisi guardian dan backend yang tercatat, tanpa turunan (descendant) yang terisi. Penolakan melaporkan grup relatif serta PID yang diharapkan/diamati secara terpisah dari status grup yang beku (frozen) atau ambigu. Inspeksi kesehatan dapat memulai proses lain secara singkat di grup root. Selama persiapan, Omnitron dapat menunggu hingga 1,5 detik di antara inspeksi penuh ketika kedua proses asli hadir. Sistem memverifikasi masa hidup proses yang sama dan menerima rencana hanya setelah proses tambahan tersebut keluar. Jika penolakan berlanjut, periksa PID yang dilaporkan. Proses yang hilang, turunan yang terisi, atau status grup yang ambigu akan menggagalkan inspeksi. Peninjauan dan apply langsung memeriksa cakupan saat ini, termasuk pemeriksaan sebelum menghentikan unit.

Kernel mendefinisikan `cgroup.procs` sebagai himpunan proses yang tidak berurutan dan dapat mengulang sebuah PID saat pembacaan. Pembaca menormalkan pengurutan dan entri yang berulang sambil tetap mempertahankan penolakan ketat terhadap proses tambahan atau yang hilang. Masa hidup proses, identitas executable, dan keanggotaan cgroup diperiksa secara independen sebanyak dua kali; normalisasi tidak menghapus pemeriksaan tersebut. Lihat [antarmuka cgroup v2 Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor checkpoint pemulihan mencoba ulang snapshot yang sibuk satu kali setelah 250 ms. Hal ini menghindari pengambilan sampel berulang kali pada pengurasan metrik singkat di fase yang sama dari periode lima detik bersama. Owner yang sibuk tidak pernah disertifikasi: generasi controller, operasi yang sedang berjalan (in-flight), dan revisi kepemilikan tetap harus sesuai. Status yang terus-menerus sibuk tetap berstatus `pending`, dan menghentikan monitor akan membatalkan percobaan ulang yang dijadwalkan.

## Batas penghentian owner {#owner-shutdown-boundaries}

Pembaruan owner adalah operasi pemeliharaan yang terpisah dari handoff backend. Kuras (drain) aplikasi melalui layanan kontrol privat owner, verifikasi bahwa PID mereka telah keluar, minta penghentian owner secara aman (graceful shutdown), dan tunggu tanda terima bersihnya yang tahan lama sebelum membongkar (unload) atau mengganti layanan native. Batas waktu yang habis (timeout) merupakan transisi yang gagal; jangan memulai owner kedua atau melanjutkan ke host berikutnya.

Unit owner systemd yang baru menggunakan `SendSIGKILL=no` sambil tetap mempertahankan cgroup-nya dan `Restart=no`. Batas waktu penghentian yang habis meninggalkan proses yang belum terselesaikan untuk pemulihan eksplisit; hal ini tidak mengizinkan penghentian paksa (forced kill). Unit yang sudah terpasang tetap mempertahankan pengaturan lamanya hingga dilakukan pembaruan unit yang telah ditinjau. launchd mempertahankan batas waktu OS-nya yang terbatas: selesaikan penghentian aman secara privat sebelum membongkar job-nya, alih-alih menetapkan batas waktu penghentian sistem yang tak terbatas.

Owner mencatat tahapan penghentian (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Kesalahan penghentian aplikasi tidak melewati upaya terminasi akhir dari pengelola proses. Setiap kegagalan penghentian aplikasi, pengurasan pengelola, terminasi, atau langkah persistensi akan mencegah terciptanya tanda terima bersih; panggilan penghentian berulang tetap mempertahankan hasil gagal tersebut. Masa hidup PID native dan grup proses yang kosong tetap harus diverifikasi secara independen. Pemanggilan `stopAll` aplikasi publik membiarkan pengelola tetap dapat digunakan; hanya owner/lifecycle yang melakukan penghentian terminalnya. Pertahankan tanda terima yang tidak bersih dan jurnal native-nya. Pemulihan memerlukan bukti mengenai masa hidup owner yang tercatat, inventaris aplikasi yang dihentikan, dan grup proses OS yang kosong; mengubah tanda terima saja tidak pernah menjadi bukti. Pertahankan bukti tersebut dan tanda terima asli saat mencatat rekonsiliasi eksplisit.

Rekonsiliasi crash eksplisit mendukung launchd di macOS dan layanan sistem systemd di Linux. CLI menyegel observasi native sebelum pengurasan yang disetujui secara terpisah, lalu memverifikasinya lagi sebelum menerbitkan pengakuan sekali pakai. Persiapan mensyaratkan semua identitas owner sebelumnya yang tercatat terbukti telah hilang dan tidak ada soket owner yang aktif. Backend/guardian yang masih bertahan beserta soketnya tetap berada dalam inventaris tersegel; mereka tidak menghalangi penyusunan rencana yang dapat ditinjau. Mereka harus dihentikan, bersama dengan semua proses aplikasi dan soket yang tercatat, sebelum pengakuan diberikan. Persiapan tidak pernah mengizinkan pengurasan atau memulai owner baru. Owner pengganti memeriksa bukti yang sama di bawah kunci kernel deskriptor yang diwariskan (`lockf` di macOS, `flock` di Linux). Keluarnya helper membiarkan kunci tetap dipegang oleh Node; matinya proses akan melepaskannya tanpa penghapusan file kunci yang kedaluwarsa. Tanda terima tidak bersih yang asli tetap utuh, dan catatan konsumsi yang tahan lama mencegah pemutaran ulang (replay) di seluruh publikasi pengakuan yang terinterupsi.

Bukti macOS mengikat domain launchd dan UUID sesi boot, identitas kelahiran PID, turunan yang diamati, grup proses yang dipertahankan, serta soket Unix direktori eksekusi. Ini mencakup worker non-Node. Pembatas (fence) host dan masa hidup proses berbagi `kern.bootsessionuuid` yang stabil; perubahan teks `kern.boottime` lawas tidak pernah menjadi bukti reboot. Tanda terima lawas yang kotor dipertahankan dan hanya dapat diikat ke UUID saat ini melalui rekonsiliasi tersegel yang eksplisit. Tanda terima penghentian lawas yang bersih tetap valid untuk startup biasa; perakitan log tetap mempertahankan penulis lawas aktif yang tidak dapat dibandingkan. Kelahiran proses dikumpulkan dalam UTC melalui satu kontrak identitas bersama untuk pemulihan log, bukti owner native, dan koordinasi peluncuran. Identitas waktu lokal lawas tetap ambigu selama PID-nya masih hidup; mengubah zona waktu pengamat tidak dapat membuktikan matinya proses atau melepaskan pembatas pembaruan. Rencana pemulihan macOS yang baru menggunakan protokol 2, sehingga alat pemulihan versi lebih lama menolaknya alih-alih salah menafsirkan identitas UTC. Gunakan alat pemulihan dan owner saat ini untuk rencana tersebut; owner lawas memerlukan prosedur pemulihan kompatibel yang ditinjau secara terpisah. Jurnal peluncuran mempertahankan kolom kelahiran lawas bernilai null di samping masa hidup kanonis sehingga backend yang lebih lama secara konservatif tetap mempertahankan penulis aktif selama rollback. Berbeda dengan cgroup Linux, grup proses tidak dapat mengungkap proses tidak tercatat yang melepaskan diri dan berpindah induk (reparented) sebelum observasi. Berikan kohor tercatat yang lengkap dan audit pengurasan secara independen; observasi native yang tidak lengkap akan menolak pemulihan. Pemulihan tidak pernah mengirim sinyal ke proses atau mengadopsi handle mereka. Lihat [prosedur pemulihan CLI](./cli.md#recover-after-an-execution-owner-crash).

## Mengubah perutean log owner {#changing-owner-log-routing}

Unit launchd yang dihasilkan oleh Omnitron saat ini mempertahankan stdout terstruktur bersama dengan stderr; systemd menggunakan jurnal native. Lihat [jurnal owner dan supervisor](./observability.md#owner-and-supervisor-journals) untuk jalur dan batas retensi. Unit launchd yang dihasilkan sebelumnya mungkin masih berisi `StandardOutPath=/dev/null`.

Untuk koreksi yang hanya terkait pencatatan log, pertahankan secara persis runtime owner, executable Node, argumen, environment, dan kebijakan restart yang sama. Cadangkan unit yang terpasang dan ubah hanya tujuan stdout-nya. Siapkan rollback sebelum membongkar job: mengubah plist di disk saja tidak memperbaiki stdout milik owner yang sedang berjalan. Hentikan backend dan owner secara aman (graceful), verifikasi tanda terima penghentian owner yang bersih, muat ulang job yang telah diperbaiki, lalu pulihkan backend dan inventaris aplikasi yang persis sama. Konfirmasikan bahwa catatan JSON baru dan stderr mencapai tujuan. Jika startup atau kesehatan aplikasi gagal, hentikan job kandidat secara aman dan muat ulang unit yang disimpan dengan runtime tersemat yang sama. Pertahankan basis data dan data eksperimen; jangan memulihkan snapshot basis data yang kedaluwarsa di atas penulisan baru. Penghentian owner yang tidak pasti memerlukan rekonsiliasi, bukan owner kedua secara otomatis.

## Klien RPC berumur panjang {#long-lived-rpc-clients}

Backend juga terhubung kembali ke pemilik eksekusi residen setelah soket privat terputus. Setiap koneksi memeriksa ulang kepemilikan dan izin soket, lalu memverifikasi identitas pemilik sebelum mengirim kursor kejadian yang dipertahankan, konfirmasi (*acknowledgment*), atau mutasi. Pemilik yang berbeda tidak pernah diadopsi secara otomatis. *Polling* observasi menggunakan transportasinya sendiri dengan tenggat waktu permintaan empat detik; permintaan pemantauan yang lambat tidak dapat menumpuk *poll* yang terbengkalai atau mengganggu operasi aplikasi yang berjalan lama. Kegagalan konfirmasi memicu diagnostik terpisah dari kegagalan observasi. Keduanya terselesaikan setelah operasi yang bersangkutan berhasil.

Permintaan observasi yang bersamaan berbagi operasi tertunda yang sama. Mengaktifkan pemutaran ulang (*replay*) akan menunggu operasi tersebut, termasuk persistensi dan konfirmasi, alih-alih kembali lebih awal karena *poll* berkala sudah berjalan. Penulisan atau konfirmasi yang gagal tetap meninggalkan rekaman di jurnal pemilik dan memicu diagnostik pengiriman; selesainya sebuah observasi saja bukanlah bukti pengiriman yang tahan lama (*durable*).

Klien yang dikembalikan oleh `createDaemonClient()` dan klien TCP *fleet* terhubung kembali pada pemanggilan berikutnya setelah backend terputus. *Handle* layanan yang diperoleh melalui `client.service(name)` tetap dapat digunakan: setiap pemanggilan me-*resolve* layanan terhadap koneksi saat ini. Netron tetap memegang kendali atas penemuan (*discovery*), serialisasi, properti jarak jauh, dan transportasi *stream*.

Pemanggilan `Netron.connect(address)` yang berulang atau bersamaan berbagi satu *peer* persisten pada instans tersebut. Penggantian eksplisit membatalkan penjadwalan koneksi ulang yang sudah usang. Prinsipal yang terpisah atau koneksi yang dimiliki secara independen memerlukan instans Netron terpisah dengan ID unik.

*Handshake* transportasi biner memiliki masa berlaku terbatas. Pemutusan koneksi langsung menolak koneksi yang belum selesai; menghentikan Netron membatalkan *handshake* yang tertunda dan pengatur waktu koneksi ulang. Pemutusan terlambat dari koneksi sebelumnya tidak dapat menghapus *peer* pengganti dengan identitas yang sama.

Pemanggilan yang sudah terkirim saat koneksi gagal langsung ditolak dengan `TransportLostError`, termasuk `pendingPacketId`-nya. Ini merupakan hasil yang tidak diketahui, bukan batas waktu permintaan (*request timeout*). **Pemanggilan ini tidak pernah diputar ulang secara otomatis:** respons yang hilang tidak membuktikan bahwa mutasi tidak di-*commit*. Periksa ID operasi atau status saat ini sebelum memutuskan apakah akan mengirim ulang. *Live stream* dan referensi yang dimiliki oleh koneksi lama harus dibuka kembali oleh konsumernya.

Selama serah terima yang teratur, permintaan dan tugas baru menerima penolakan `SHUTTING_DOWN` secara eksplisit sementara pekerjaan yang sudah diterima diselesaikan. Pemutusan paksa tetap dapat membuat balasan tidak tersedia. Pengiriman log dan metrik yang dipersistensikan merupakan protokol terpisah: jurnal/*outbox* mempertahankan ID asli hingga *commit* basis data dikonfirmasi, sehingga konfirmasi yang hilang dapat diputar ulang dengan aman. Lihat [pengambilan, persistensi, dan pemutaran ulang](./observability.md#capture-persistence-and-replay). Pemanggilan RPC generik, *live stream*, dan *event handler* sembarang tidak memperoleh pengiriman tahan lama dari penyambungan ulang transportasi.

Perbarui konsumer yang berjalan lama ke klien ini sebelum mengandalkan penggantian backend. Memperbarui backend tidak dapat menggantikan kode klien yang sudah dimuat di proses lain; konsumer lama yang mempertahankan *proxy* layanan mentah memerlukan mulai ulang terkontrol secara terpisah dengan dependensi yang telah diperbarui. Sematkan (*pin*) dependensi tersebut secara independen dari backend, terutama untuk aplikasi dengan pemeriksaan integritas *runtime* yang terdaftar.

## Probe soket berumur pendek {#short-lived-socket-probes}

Titan PM memeriksa berkas soket Unix lama sebelum mempertimbangkan penghapusan. Koneksi aktif tetap terbuka hingga sapaan server pertama, EOF, atau batas waktu 250 ms; hanya `ECONNREFUSED` eksplisit pada jalur lama yang tidak memiliki pemilik yang mengizinkan penghapusan. Hal ini menghindari penutupan seketika sebelum aplikasi yang dipertahankan mengirim sapaannya selama proses mulai backend.

Netron juga membatalkan sapaan yang belum terkirim ketika koneksi ditutup dan mengamati hasil penulisannya. Penutupan pra-*handshake* yang diharapkan adalah kejadian debug; kegagalan penulisan pada koneksi terbuka adalah galat dengan `connectionId`, transportasi, dan `phase: handshake`. Jangan meredam semua galat penulisan transportasi: RPC aplikasi yang gagal memerlukan penilaian pengirimannya sendiri.

## Operasi yang terganggu {#interrupted-operation}

Periksa galat perintah asli dan direktori eksekusi privat sebelum mengambil tindakan. Jangan pernah mencetak atau memublikasikan isi *checkpoint*: isinya mencakup konfigurasi yang telah di-*resolve* dan variabel lingkungan.

| Status | Tindakan |
| --- | --- |
| Memerlukan status baca-saja saat RPC publik mati | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` melaporkan fase, `previousAdoptionChecked`, dan `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared`, atau `unconfirmed`) tanpa mengubah status |
| Sudah dipersiapkan, backend asli belum berhenti | `omnitron backend abort /absolute/private/handoff-ID.json` melanjutkannya kembali |
| Backend sudah berhenti atau kandidat gagal; tidak ada backend yang hidup | `omnitron backend recover /absolute/private/handoff-ID.json` memulihkan artefak sebelumnya dengan *epoch* baru |
| Penerus sudah siap, tetapi publikasi seleksi terganggu | `backend recover` memvalidasi artefak, pemilik, *epoch*, dan inventarisnya, lalu mengonfirmasi proses yang sudah ada tersebut |
| Penahanan `prepared` pengguna macOS terkelola setelah sumber yang dipulihkan memublikasikan `ready` lalu keluar | `omnitron --json backend recover --certified-source --check`, lalu `--review <sha256>` untuk mengarsipkan penahanan yang belum dikonfirmasi dan mengotorisasi kelanjutan rilis yang sama |
| Penanda backend milik proses hidup yang tidak terkait atau backend aktif asli | Pemulihan menolak pengambilalihan; periksa proses tersebut atau batalkan persiapan yang belum berhenti |
| Pemilik mati, inventaris berubah, atau *checkpoint* kedaluwarsa | Pemulihan otomatis ditolak; rekonsiliasi status aplikasi aktual sebelum merencanakan pemeliharaan |
| *Commit* jurnal tidak pasti | Pemulihan membaca izin tahan lama (*durable grant*) sebelum mempersiapkan *epoch* lain |

*Checkpoint* pemulihan menggambarkan penggantian tertentu, bukan cadangan status proyek yang terus diperbarui. *Checkpoint* tidak boleh diputar ulang setelah perubahan konfigurasi atau aplikasi yang tidak terkait.

Untuk instalasi pengguna macOS terkelola di mana backend sebelumnya keluar sementara pemilik tetap berada dalam status `prepared`, pemulihan *prepared-source* memerlukan *guardian* pengganti yang mengumumkan `preparedSourceRecoveryProtocol: 1`. Penggantian *guardian* memverifikasi PID yang telah keluar sekaligus supervisi launchd yang telah dilepas (*unloaded*) di antara `bootout` dan `bootstrap`, serta mencatat `started` sebelum `bootstrap` sehingga melanjutkan langkah yang terganggu tidak pernah menerbitkan pemanggilan `bootout` atau `bootstrap` ganda. Di bawah penahanan tahan lama (*durable hold*), *guardian* hanya membatalkan tiket asli yang belum di-*commit* secara tepat dan meminta satu tiket pengganti dengan `controllerId` yang dipersistensikannya alih-alih mencoba ulang konfirmasi yang hilang.

Saat memverifikasi infrastruktur yang dipulihkan pada serah terima `preparedSource`, *probe* kesehatan Docker yang membeku karena habis waktu (`exitCode: -1`) dapat digantikan oleh *probe* berikutnya yang lolos (`exitCode: 0`) hanya untuk ID kontainer, `startedAt`, status berjalan/sehat yang identik, serta stempel waktu yang bergerak maju secara ketat. `omnitron backend installation --recovery` memisahkan pemeriksaan lingkungan dari pemeriksaan penulis dan melaporkan kategori `stateMismatch` secara tepat (`readiness`, `probe-identity`, `probe-time`, `state`, atau `missing`). Selama kelanjutan `--certified-source`, rotasi *worker pool* hanya diizinkan apabila keanggotaan aplikasi, generasi, *watch*, dan jumlah *worker* cocok serta adopsi infrastruktur native terverifikasi ulang.

## Diagnostik dan akses {#diagnostics-and-access}

`omnitron status --json` menyertakan `execution`; `omnitron backend status --json` melaporkan PID/identitas pemilik, *epoch* pengontrol, fase, usia observasi, dan pemblokir. Koneksi pemilik yang hilang membuat status aplikasi tidak diketahui. Backend tidak menyimpulkan bahwa aplikasi berhenti hanya dari kegagalan saluran kontrol. `execution.connection` melaporkan `connected`, `unavailable`, atau `owner-changed`, stempel waktu observasi terakhir yang berhasil, serta galat konkret. Observasi yang berusia lebih dari lima detik dianggap tidak tersedia bahkan sebelum permintaan yang gagal kembali. `omnitron backend status` menggunakan *endpoint* status kontrol independen jika inventaris aplikasi tidak dapat dibaca. Console Settings → General menampilkan informasi koneksi yang sama serta PID *guardian* supervisi independen; bilah statusnya menandai jumlah aplikasi yang dipertahankan sebagai usang (*stale*) dan memeriksa keterjangkauan backend secara independen.

Ketika pemilik dan backend sama-sama mengandung `df0cf685`, *poll* status rutin dan pemeriksaan serah terima saling bertukar identitas proses, kesehatan, dan kursor kejadian. Permintaan untuk keluaran terbaru aplikasi membaca bagian akhirnya (*tail*) sesuai permintaan. Selama *rolling upgrade*, *peer* yang lebih lama tetap menggunakan inventaris lengkap. Perintah `omnitron logs` biasa tetap membaca rekaman yang ditangkap, termasuk riwayat yang dipertahankan.

*Buffer* observasi langsung milik pemilik yang berkapasitas terbatas menyimpan 10.000 kejadian. *Buffer* ini bukan arsip log tahan lama. Pasangan pemilik/backend yang telah diperbarui menangkap rekaman aplikasi lengkap dalam jurnal SQLite privat, lalu mengonfirmasi ID dan konten persisnya hanya setelah *commit* basis data dan proyeksi berkas selesai. `capture: legacy-owner` mengidentifikasi jalur volatil yang lebih lama, di mana pesan log langsungnya dapat terpotong hingga 4.096 karakter; pembaruan backend saja tidak dapat memperbaikinya. Observasi langsung yang belum dikonfirmasi dapat diputar ulang setelah penggantian, dan luapan *buffer* tetap menjadi diagnostik yang terlihat. Gunakan [status ingesti](./observability.md#interpreting-diagnostics) dan tanda terima replikasi untuk menilai pengiriman tahan lama secara independen dari *buffer* langsung.

Peran *viewer*, operator, dan administrator manusia, ditambah identitas pengamat *mesh* eksplisit, dapat membaca status backend. Aktivasi artefak memerlukan soket Unix administrator lokal. Administrator HTTP tidak dapat memperoleh alamat kontrol privat tersebut. Netron menegakkan kebijakan metode untuk identitas pemanggil. CLI lokal menggunakan identitas administrator yang diotorisasi OS pada soket Unix. Console menggunakan akun yang masuk melalui HTTP dan WebSocket. Jalur artefak yang dapat dieksekusi hanya diterima melalui antarmuka administratif lokal.

Topologi aplikasi lokal tetap berada di pemilik. Transportasi backend publik terhubung kembali di seluruh pembaruan. Konsumer eksternal langsung dari layanan aplikasi yang diekspos pada transportasi Netron daemon sebelumnya tidak diteruskan secara otomatis ke pemilik; validasi integrasi tersebut sebelum mengaktifkan eksekusi residen.

`OMNITRON_HOME=/absolute/instance` memilih direktori status daemon yang terisolasi untuk pengujian atau instans yang dikonfigurasi secara terpisah. Kontainer Console memiliki nama khusus instans dan label kepemilikan; instans bawaan mempertahankan `omnitron-nginx`. Kontainer lama harus membuktikan kepemilikan melalui *mount* konfigurasinya sebelum dapat diganti atau dihentikan. Mematikan instans tanpa Console yang diaktifkan tidak pernah menghapus kontainer Console. Jalur aplikasi dan infrastruktur *stack* tidak dipetakan ulang; *listener* yang berbeda dan konfigurasi infrastruktur tetap diperlukan. Jangan mengubah `HOME` shell untuk mengisolasi daemon.

## Meningkatkan armada backend terkelola {#upgrade-a-fleet-of-managed-backends}

Sebuah controller mandiri dapat mendistribusikan dan mengaktifkan backend Omnitron pada hingga 128 server Linux jarak jauh yang terdaftar dengan pengawasan systemd independen. Semua target harus memiliki kunci host SSH yang disematkan (pinned), execution owner yang sehat, dan guardian yang mengiklankan `kernelHandoff@1`. Controller memperbarui server sesuai urutan yang diminta dan memverifikasi setiap handoff sebelum menghubungi server berikutnya untuk aktivasi. Proses aplikasi tetap berada di bawah owner yang sudah ada.

Perencanaan armada menjalankan perintah `backend upgrade --check` biasa milik kandidat pada setiap node. Oleh karena itu, CLI, Console, dan peningkatan lokal menggunakan kontrak owner, cakupan basis data yang teratestasi, serta aturan kompatibilitas migrasi yang sama. Worker mandiri memeriksa registri SQLite miliknya; controller atau worker yang terdaftar juga memeriksa registri PostgreSQL. Metadata checksum yang kompatibel memerlukan guardian yang dapat memverifikasinya. Perubahan skema aktual tetap memerlukan transisi basis data terpisah; armada tidak menerapkan migrasi atau melewati penolakan guardian. Supervisor memvalidasi ulang identitas kandidat dan identitas yang sedang berjalan saat menerapkan rencana yang telah ditinjau.

Untuk guardian versi lama, kualifikasikan transisinya di Linux native sebelum jendela pemeliharaan. Jalankan fixture repositori pada host native yang terisolasi atau gunakan alur kerja **Qualify a managed backend handoff** dengan commit serving dan kandidat lengkap serta versi Node target yang tepat. Publikasi GitHub dan npm tidak diperlukan untuk kualifikasi dari sumber lokal yang terverifikasi. Hasilnya harus mengidentifikasi artefak persis dan peran runtime yang sedang diuji; pengujian berbasis kontainer saja tidak mengkualifikasi pengawasan layanan native. Pengujian memulai sebuah aplikasi, mengganti guardian, memverifikasi identitas owner, dan menguji pembaruan backend serta rollback sambil memeriksa permintaan dan log aplikasi.
Skenario native lengkap meningkatkan guardian terlebih dahulu, lalu memverifikasi penggantian dan rollback backend di bawah guardian tersebut, pemulihan dari crash, serta rollback guardian dengan koordinator yang terinterupsi. Skenario `--backend-only` yang terpisah sengaja mempertahankan guardian asli dan hanya mengkualifikasi operasi yang lebih sempit tersebut.

Fixture native yang sama juga mengkualifikasi penggantian execution-owner dengan `--owner-roundtrip`. Fixture ini memverifikasi bahwa footprint yang ditinjau hanya berisi aplikasi counter privatnya dan tanpa kontainer yang dimiliki, lalu menggunakan penghentian stack biasa yang terikat digest. Operasi yang sama berfungsi dengan backend lama yang dipertahankan maupun kandidat; fixture ini tidak mengkualifikasi ekstensi retensi infrastruktur yang terpisah. Fixture ini memastikan penghentian bersih owner lama, memilih kandidat melalui CLI publik, dan memulai ulang layanan OS pengujian yang unik. Stack harus tetap berhenti hingga dimulai secara eksplisit. Fixture mengulangi urutan tersebut untuk rollback, membandingkan jurnal migrasi yang ada secara persis, dan memeriksa bahwa setiap proses pengujian yang tercatat telah keluar. Jurnal produsen dibandingkan dengan baris log SQLite yang tahan lama di kedua pergantian owner: stempel waktu dan teks multibaris harus cocok, tanpa kehilangan atau duplikasi. Setiap layanan owner/guardian Linux privat dibatasi hingga 2 GiB memori, satu CPU, dan 128 task, termasuk turunannya.
Skenario ini memerlukan jeda aplikasi pada instalasi nyata; handoff backend yang berhasil tidak mengkualifikasi penggantian owner.

Execution owner, guardian, dan serving backend dapat menggunakan tiga runtime yang berbeda. Amati setiap peran secara independen dan kualifikasikan kombinasi persisnya dengan `--initial-guardian` dan `--initial-backend`; keduanya menggunakan artefak owner secara default jika dihilangkan. Rollback memulihkan setiap peran asli. Misalnya, dari root repositori:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Untuk menguji stack pengembangan dan rilis aplikasi yang disematkan melalui penggantian owner yang sama, tambahkan `--application-sdk <installed-package>` dan `--application-sdk-commit <full-sha>` ke perintah tersebut. Ambil SHA dari rilis aplikasi yang ditinjau. Sebelum membuat layanan, fixture memverifikasi nama paket yang terpasang, stempel build bersih, dan commit. Hasilnya mencatat commit kerangka kerja aplikasi bersama commit execution owner dan hash artefak. Hal ini mendukung SDK aplikasi yang dirilis secara independen dari controller.

Gunakan artefak sekali pakai yang tersegel (sealed) yang dibangun untuk host dan versi Node persisnya. Fixture menggunakan data aplikasi privat serta job launchd/systemd yang unik. Linux memerlukan izin untuk membuat layanan sistemnya yang terisolasi. Kualifikasi GitHub native mencakup penggantian owner dan rollback dengan versi sebelumnya dan kandidat yang dipilih; serving owner dengan versi terpisah tetap perlu diperiksa kombinasi perannya secara persis sebelum aktivasi.

Untuk proyek yang membutuhkan controller MASTER, gunakan fixture yang sama dengan `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Ini adalah mode terpisah dari `--owner-roundtrip` dan `--backend-only`. Berkas JSON tersebut harus dimiliki oleh Anda, berupa berkas reguler, berizin 0600, dan berisi nilai `port` dan `httpPort` yang eksplisit. Siapkan basis data PostgreSQL loopback terpisah dan teruskan URL-nya sebagai `OMNITRON_DATABASE_URL`. Skenario mengekspor `managedMasterScenario(context)`, menggunakan `context.createClient()` untuk layanan publik, mendaftarkan PID turunannya dengan `context.track(...)`, dan mengembalikan `{ success: true }` hanya setelah asersinya lulus. Fixture umum memiliki siklus hidup dan pembersihan owner/guardian native; skenario tidak boleh meluncurkan daemon anonim lain atau menduplikasi migrasi. Fixture basis data/penyimpanan eksternal tetap menjadi tanggung jawab pemanggil. `DOCKER_HOST` Unix eksplisit diteruskan ke runtime native dengan selektor konteks/TLS Docker yang bersaing dibersihkan.

Berkas unit OS fixture dibuat secara eksklusif dan dilacak berdasarkan identitas, isi, dan izinnya. Rencana guardian yang diperiksa hanya mengotorisasi penggantian persisnya; pembersihan menolak berkas yang telah disubstitusi. Hal ini melindungi layanan yang tidak terkait bahkan ketika penyiapan atau transisi terinterupsi. Alat-alat ini adalah perkakas kualifikasi terisolasi, bukan jalur aktivasi produksi alternatif.

Probe ketersediaan yang gagal mencatat fase transisinya, hasil dan durasi HTTP serta owner-RPC secara terpisah, identitas proses yang dikembalikan, dan penundaan event-loop milik pengamat. Periksa `availability-probe-failed` pada keluaran eksekusi dan `probe-failures.jsonl` di direktori fixture yang dipertahankan. Aplikasi juga melaporkan penulisan lambat atas bukti log yang diharapkan fixture. `availability-final` dan `availability-summary.json` yang dipertahankan menyimpan jumlah probe bahkan ketika fase berikutnya gagal. Koordinator yang terinterupsi menyimpan stdout, stderr, dan galat terminalnya di `coordinator-result.json`; anggaran checkpoint 180 detiknya mencakup verifikasi artefak penuh. Kegagalan proses turunan dilaporkan segera alih-alih dicoba ulang sebagai kesiapan. Tenggat waktu probe HTTP dan RPC tetap tidak berubah. Kegagalan ketersediaan tetap menolak kualifikasi meskipun transisi siklus hidup berhasil; retensi log lengkap adalah pemeriksaan terpisah.
Gunakan [prosedur transisi guardian](#updating-the-guardian) untuk instalasi satu kali. Handoff armada hanya dimulai setelah guardian mendukung protokol tersebut. Runtime manajemen pertama harus dipasang melalui jalur native yang dikualifikasikan secara terpisah, alih-alih meminta guardian lama melakukan handoff armada yang tidak didukung.

### Memublikasikan batch ke controller {#publish-the-batch-to-the-controller}

Bangun dan kualifikasikan commit Git bersih yang sama untuk setiap arsitektur Linux yang berbeda dan versi Node yang tepat di armada. Impor direktori tersegel tersebut di bawah akun daemon milik controller. Pipeline rilis dapat melakukan langkah ini sekali per varian. Beberapa server dapat menggunakan kembali satu build yang sama.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Katalog privat mencatat commit sumber, platform target dan versi Node, SHA-256 runtime, SHA-256 arsip terkompresi, dan jumlah byte. Impor berulang dari build yang sama aman dilakukan. Runtime yang berbeda untuk commit dan target yang sama mengharuskan penyelesaian ketidaksesuaian build tersebut. Penerbit dapat menerima arsitektur asing tanpa mengeksekusi biner Node yang ada di dalamnya. Hanya penerbit lokal yang dapat menyediakan path sistem berkas.

Node penerima memvalidasi entri arsip sebelum ekstraksi dan memulihkan izin setiap berkas reguler yang tervalidasi sebelum memverifikasi hash runtime tersegel. Bit eksekusi tetap identik meskipun layanan menggunakan `umask 077`; penerima tidak mengubah mask di seluruh proses. Bit mode khusus, entri yang dapat ditulis grup/lainnya, tautan di luar struktur arsip yang tervalidasi, dan perubahan kepemilikan ditolak. Distribusi tidak mengubah runtime yang dipilih maupun memulai backend.

### Mendistribusikan, meninjau, dan mengaktifkan {#distribute-review-and-activate}

Untuk canary yang diikuti oleh produksi, substitusikan commit 40-karakter yang sebenarnya dan nama node yang terdaftar. Tanpa argumen node, controller memilih semua node jarak jauh yang terdaftar sesuai urutan nama. Controller lokal memiliki prosedur handoff-nya sendiri.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Untuk batch yang telah dikualifikasikan dalam jendela terjadwal, distribusi, kualifikasi, dan aktivasi dapat diminta dari satu perintah.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Dengan `--stage`, controller mencocokkan setiap runtime yang sedang melayani dengan varian katalog yang tepat, mentransfernya melalui koneksi SSH yang terdaftar, dan meminta instalasi penerima untuk memverifikasi serta menyimpannya. Penyiapan (staging) mempertahankan pilihan yang aktif. Hilangkan `--stage` untuk memeriksa build yang sudah terpasang melalui `omnitron backend install <runtime>`. Satu target yang terblokir mencegah aktivasi seluruh rencana. Rencana yang berhasil mencatat artefak rollback, kandidat, revisi pilihan saat ini, PID backend, owner, dan inventaris aplikasi secara persis. Rencana tersebut juga mengikat digest konfigurasi efektif serta ID dan revisi operasi pencadangan secara persis. CLI dan Console menampilkan izin pembatalan tersebut sebelum penerapan; arsip cadangan yang telah selesai tetap dipertahankan.

Di Console, buka **Nodes → Managed backend updates → Plan update**. Pilih commit katalog dan pilih server dalam urutan canary, atau pilih **All registered remote nodes** secara eksplisit. Pilihan kosong tidak mengotorisasi seluruh armada. Aktifkan **Stage from controller catalog** jika distribusi diperlukan. Tinjau hasil per server dan pilih **Apply reviewed plan**. `?rollout=<plan-id>` pada URL Nodes dan `fleet rollout status <plan-id>` merujuk pada operasi tersimpan yang sama. CLI dan Console menampilkan status batch secara keseluruhan dan hasil setiap target. Jika persiapan terblokir, periksa target yang terdampak di Console atau `data.targets[].reason` pada `omnitron --json fleet rollout status <plan-id>`. Alasan tersebut menjelaskan pemeriksaan yang gagal. Misalnya, jika guardian melaporkan ada operasi yang sedang berlangsung, periksa operasi tersebut sebelum menyiapkan rencana baru. Tanda terima asli tetap tersedia di bawah ID-nya.

Panel bundel sumber ruang kerja lanjutan melaporkan operasi lama (legacy) yang terpisah.
Setelah setiap handoff berhasil, controller memeriksa kesiapan aplikasi dan identitas owner, lalu melanjutkan ke server berikutnya. Jika prosedur penerimaan Anda juga mensyaratkan watermark replikasi untuk maju, transaksi publik untuk berhasil, atau operator untuk memeriksa hasilnya, gunakan satu rencana untuk canary. Selesaikan pemeriksaan tersebut sebelum mengirimkan rencana kedua untuk server yang tersisa. Sesi administratif dapat menyiapkan, memulai, dan merekosiliasi rollout. Akses baca memungkinkan operator dan pemirsa mengikuti progres. Setiap operasi server memeriksa ulang otoritas administrator yang memprakarsainya.

Rotasi pool yang sehat dapat mengubah PID atau digest inventaris setelah kualifikasi. Jika pengiriman (dispatch) belum dimulai, buat rencana baru dan tinjau identitas segarnya. Simpan tanda terima asli untuk audit. Penolakan karena usang (stale) bukanlah bukti bahwa aktivasi telah terjadi atau rollback telah berjalan. Setelah pengiriman, periksa ID aslinya. Ikuti operasi yang masih berjalan dan rekonsiliasikan hasil yang tidak pasti sebelum membuat rencana lain.

Pemulihan otomatis mengikuti hibah (grant) controller penerus yang terbukti dan mempertahankan konfigurasi yang telah ditinjau. Daftar pembatalannya kosong: rollback tidak dapat membatalkan pencadangan yang dimulai setelah peninjauan asli. Upaya aktif yang baru harus selesai sebelum rollback dapat menguras (drain). Rencana historis tanpa penerimaan pencadangan yang ditinjau tetap dapat dibaca, tetapi tidak dapat diaktifkan; siapkan rencana baru untuk protokol saat ini.

### Membalikkan node yang telah diterima {#reverse-an-accepted-node}

Balikkan target yang sehat dan berhasil diterima dengan ID rencana baru. Sebutkan tepat satu node dan gunakan commit sumber penuhnya yang sebelumnya. Runtime-nya yang dipertahankan sudah terinstal, jadi abaikan `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Periksa JSON sebelum menerapkan. Pastikan ada tepat satu target yang siap serta identitas owner dan PID yang tidak berubah. Nilai `previous` harus cocok dengan runtime yang diterima. Nilai `candidate` harus cocok dengan SHA-256 penuh yang disimpan untuk node tersebut di tanda terima maju (forward receipt). JSON menampilkan hash secara lengkap.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jika kesiapan mengalami penurunan, hentikan pembaruan lebih lanjut lalu periksa seleksi, owner, dan inventaris. Rekonsiliasi tanda terima yang tidak pasti terlebih dahulu. Rekonsiliasi mengamati hasilnya tanpa membalikkannya. Rencana pembalikan yang ditolak memerlukan prosedur pemulihan berpagar (fenced recovery) yang ditinjau secara terpisah.

### Mengikuti batch atau memulihkan handoff yang terinterupsi {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Perencanaan mengembalikan sebuah ID sementara kualifikasi tetap berjalan. Dengan `--apply`, CLI menunggu kualifikasi selesai sebelum mengirimkan identitas yang telah ditinjau. Gunakan `--json` untuk otomatisasi dan `--request-id <uuid>` saat pemanggil memerlukan perencanaan yang idempoten. ID yang sama mengikat commit yang diminta, pemilihan node, dan pilihan staging. Menutup klien setelah pengiriman tetap membiarkan pekerjaan yang diterima berjalan pada controller.

Saat terjadi kegagalan aktivasi, controller berhenti mengirimkan tugas ke node berikutnya dan mencatat hasil yang diamati. Sebelum pengiriman tugas, penolakan akan membiarkan instans yang sedang berjalan (incumbent) tetap di tempatnya. Target berstatus `failed` dapat menggambarkan runtime asli, PID, dan revisi seleksi yang tidak berubah. Target berstatus `rolled-back` memerlukan bukti aktivasi yang diikuti dengan pengembalian ke runtime sebelumnya yang disematkan. Sekadar melihat artefak sebelumnya belum membuktikan terjadinya rollback.

Kandidat yang terkonfirmasi tetapi gagal memenuhi kesiapan dapat diserahkan kembali selama guardian masih memverifikasi kepemilikan. Node yang sebelumnya berhasil akan mempertahankan versi yang telah diterimanya. Oleh karena itu, sebuah batch dapat berstatus `failed` sementara target sebelumnya berstatus `succeeded` dan target berikutnya tidak pernah dikirimkan tugas. CLI dan Console menyimpan hasil per target ini, termasuk hasil rekonsiliasi otoritatif saat pembacaan tindak lanjut tidak tersedia.

Tanda terima `uncertain` pasca-pengiriman memblokir rollout baru hingga rekonsiliasi memeriksa bukti langsung. Rekonsiliasi mengamati node tanpa memutar ulang handoff atau memperbaiki aplikasi yang tidak sehat. Jika identitas tidak dapat dibuktikan, operasi tetap berada dalam status tidak pasti. Setelah meninjau hasil terminal, buat rencana baru untuk node yang tersisa.

Klaster multi-controller terpilih memerlukan pemagaran di sisi penerima (recipient-side fencing) lintas pemimpin; alur kerja ini menolak pengiriman tugas dalam konfigurasi tersebut. Meningkatkan execution owner, mengubah versi Node, atau menerapkan perubahan skema masing-masing memerlukan transisi yang dikualifikasikan secara terpisah. Kontainer Console lokal mengikuti prosedur publikasi controller-nya.

### Pelestarian file unit service {#service-unit-file-preservation}

Pemulihan systemd mempertahankan pemilik dan bit izin dari file service yang telah ditinjau, termasuk di bawah umask proses yang restriktif. Proses ini menulis file reguler sementara secara eksklusif, melakukan flush, memeriksa ulang identitas dan konten aslinya, lalu mengganti file tersebut secara atomik dan melakukan flush pada direktorinya. Adanya symlink di salah satu jalur atau perubahan secara bersamaan akan menolak penggantian tersebut alih-alih mengikuti tautan.
