---
id: "id/omnitron/backend-handoff"
slug: "/id/docs/omnitron/backend-handoff"
title: "Penggantian backend"
description: "Mengganti control plane sementara pemilik residen mempertahankan proses aplikasi."
locale: "id"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d50761b98fb312c1"
---

# Penggantian backend {#backend-replacement}

Eksekusi residen memisahkan backend dari proses yang memiliki aplikasi. `omnitron backend upgrade` mengganti backend sementara pemilik residen mempertahankan PID aplikasi, pool, rute topologi lokal, watcher, dan pengambilan log disk. Permintaan CLI dan Console dijeda selama penggantian dan terhubung kembali setelahnya; ini bukan ketersediaan control-plane tanpa gangguan.

Eksekusi residen bersifat opt-in pada POSIX. Ini mendukung operasi tidak terkelola dan layanan OS terpisah untuk pemilik eksekusi dan penjaga backend. Tata letak layanan tunggal lawas ditolak: melepaskan anak proses tidak membentuk kepemilikan layanan yang independen. Mengganti pemilik atau runtime Node-nya tetap memerlukan jendela pemeliharaan aplikasi.

Untuk pengantar visual mengenai istilah pemilik, penjaga, topologi node, dan Console,
mulailah dengan [panduan arsitektur](./architecture.md).

## Memilih mekanisme pembaruan {#choose-the-update-mechanism}

| Tujuan | Titik masuk | Batasan |
| --- | --- | --- |
| Memperbarui supervisi lokal, Console, dan stack yang tercatat | `runtime update prepare` / `apply` | Meninjau rencana lokal lengkap dan dapat memulai ulang aplikasi yang tercantum di dalamnya; lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates). |
| Mengganti backend residen lokal | `backend upgrade <sealed-dist>` melalui supervisor lokalnya | Mempertahankan pemilik dan proses aplikasi. Fleet tidak dapat memperbarui controller yang menginisiasinya. |
| Mengganti backend terkelola jarak jauh | `fleet rollout` atau Console **Nodes → Managed backend updates** | Menggunakan build tersegel dan satu tanda terima tahan lama yang dibagikan di seluruh CLI dan Console. |
| Mem-bootstrap penjaga independen yang lebih lama | `backend guardian prepare` asli dan `apply` yang ditinjau | Jendela terpisah yang terkualifikasi sebelum menggunakan `kernelHandoff@1`. Mempertahankan backend dan pemilik yang dipilih. |
| Mengganti bundel ruang kerja host yang terkopel | `fleet upgrade` atau Console **Advanced · workspace source bundle upgrades** | Menggunakan kontrak host/aplikasi lawas dan dapat memulai ulang aplikasi. Host yang disupervisi secara independen memerlukan jalur backend terkelola. |

Transisi pertama dari daemon terkopel ke pemilik independen tetap memerlukan
jendela pemeliharaan aplikasi. Baik rencana fleet maupun pembaruan penjaga tidak
memindahkan kepemilikan aplikasi ke proses pemilik baru.

Untuk pembaruan runtime lokal, kesehatan setiap aplikasi yang dicatat oleh `prepare` tetap
menjadi batas bawah penerimaan hingga `apply` dan penerimaan akhir. Pemeriksaan ulang yang
mendapati kesehatan lebih buruk akan menolak pembaruan sebelum admisi atau perubahan proses
dan membiarkan rencana yang ditinjau tetap utuh. Kesehatan yang lebih baik saja tidak mengubah
digest tinjauan. Pemeriksaan generasi, konfigurasi, peran runtime, dan infrastruktur tetap
berlaku; rotasi worker tetap dapat membatalkan generasi atau inventaris yang ditinjau.

Penerimaan akhir mencakup semua peran, kesiapan aplikasi, pemantauan sumber,
peluncuran yang dipertahankan, Console, dan infrastruktur asli di bawah satu tenggat
observasi tunggal. Kesiapan startup sementara berbeda dari kepemilikan yang berkonflik
dan hasil yang tidak diketahui. Observasi yang kehabisan waktu atau hilang akan mempertahankan
tanda terima yang belum terkonfirmasi; gunakan `runtime update reconcile <digest>` untuk
menerima kandidat yang melayani dan telah terobservasi sepenuhnya tanpa memulai ulang lagi.
Lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates) untuk keputusan dan perintah pemulihan.

Instalasi layanan asli kembali sebelum RPC backend siap. Selama observasi
startup yang ditinjau, JSON `status` melaporkan `DAEMON_UNAVAILABLE` dan ketidakhadiran
terstruktur (`stopped`, `stale`, `silent`, atau `unknown`). Tiga yang pertama tetap tertunda
dalam tenggat bersama; kegagalan transpor yang tidak diketahui dan identitas yang berkonflik
menghentikan penerimaan. RPC yang tidak ada tidak pernah dianggap sebagai keberhasilan atau
izin untuk memulai pemilik lain.

Pada `main` saat ini, cold startup memiliki pembuatan Console melalui layanan siklus hidup
yang sama dengan perintah CLI eksplisit. Rencana yang ditinjau memilih Console target untuk
pembaruan dan Console sebelumnya yang persis sama untuk pemulihan, termasuk ketika backend
pemulihan sementara memiliki versi lain. Console yang sebelumnya dinonaktifkan tetap
dinonaktifkan. Pembaruan runtime mengobservasi hasil ini alih-alih meluncurkan `webapp start`
yang bersaing. Handoff backend hangat mempertahankan Console yang sedang melayani. Ketika
pemulihan membutuhkan aset Console dari rilis yang berbeda, cold starter harus mengiklankan
`coldConsoleProtocol: 1`. Pemulihan memverifikasi kapabilitas tersebut dan artefak Console
yang dipertahankan sebelum menghentikan kandidat; starter lama yang tidak mendukungnya
membiarkan tanda terima dan proses tetap tersedia untuk inspeksi.

Pemulihan juga harus berfungsi ketika backend tidak pernah menjadi siap. `xec update local-stage`
membangun dan menginstal CLI perbaikan tersegel tanpa memilihnya atau memerlukan backend yang
melayani. CLI ini dapat memulihkan tanda terima lama yang persis sama tanpa mengaktifkan
runtime-nya sendiri. Di macOS, jalur pemulihan yang sempit secara independen memverifikasi
pemilik kandidat yang kosong, menganggur, dan tidak diklaim, penjaganya, artefak yang dipilih,
serta bukti proses asli. Jalur ini mencatat pemilik yang pensiun tersebut sebelum menghentikan
layanannya, lalu menggunakan pemulihan dari rencana awal. Backend, aplikasi, worker yang masih
hidup, operasi yang tertunda, atau identitas proses yang tidak diketahui akan menolak jalur ini.
Tanda terima tidak pernah diedit secara manual, dan pemeriksaan pemulihan backend yang melayani
secara normal tetap berlaku.

Admisi cadangan pembaruan lokal mengikuti tanda terima asli yang tahan lama di seluruh
penggantian dan pemulihan backend. Jadwal dilanjutkan setelah tanda terima terminal disimpan,
tanpa notifikasi rilis terpisah. Operasi cadangan yang tidak diketahui mempertahankan klaim
sumber dayanya; pembaruan runtime yang selesai tidak menyelesaikannya.

Pastikan alat pembaruan yang berjalan mengimplementasikan kontrak ini dan periksa peran
runtime yang diobservasi secara independen; menyiapkan atau menginstal artefak saja tidak
mengaktifkannya.

## Kompatibilitas pemilik {#owner-compatibility}

Amplop RPC yang kompatibel tidak berarti perilaku siklus hidup yang kompatibel. Backend
tersegel mendeklarasikan kontrak pemilik yang diperlukannya; pemilik mengiklankan kontrak
yang diimplementasikannya. Kontrak `stackControl@1` saat ini mencakup intent stack yang tahan
lama, pagar admisi, dan penghentian proses yang terkonfirmasi. Penghentian stack dan admisi
peluncuran mencakup prefiks stack lengkap yang sama, termasuk aplikasi yang dipertahankan
dengan nama bersarang lawas. Pemantauan dan pemulihan tidak dapat memulai ulang aplikasi
tersebut selama stack induknya dipagari.

Kontrak pemilik opsional `executionScopes@1` menggunakan kembali mekanisme tahan lama tersebut
untuk `{ project, stack, application? }`. Operasi Netron privat `inspectExecution`,
`stopExecution`, dan `enableExecution` mengikat penghentian aplikasi ke generasi peluncurannya
dan revisi stack induknya. Pagar anak bertahan melewati restart pemilik; mengaktifkan induk
tidak dapat menghapusnya. Melanjutkan anak memerlukan revisi intent yang terobservasi. Pemulihan
stack terinstal menolak anak yang dipagari secara terpisah sebelum meluncurkan proses apa pun.
Pemilik yang lebih lama ditolak sebelum RPC atau status pemulihan berubah.

Kontrak ini merupakan primitif pemilik. Operasi publik bernama `stop` tetap mengendalikan
eksekusi saat ini tanpa mengikat pagar anak tahan lama ini; operasi tersebut tidak boleh
digunakan untuk menjanjikan pengecualian setelah pemulihan boot. Tidak ada pula pemilih Console
atau CLI untuk mengalihkan satu aplikasi antara working tree-nya dan sebuah rilis.
Mengaktifkannya memerlukan transisi pemilik, terlepas dari pembaruan backend. Sebelum
menurunkan versi pemilik, rekonsiliasikan pagar anak secara eksplisit: pemilik lawas tidak
memahaminya.

Kontrak opsional `stoppedStackReconciliation@1` memungkinkan start stack lokal eksplisit
untuk merekonsiliasi graf aplikasi lengkap dari stack yang dihentikan, baik sumbernya berupa
rilis yang dipilih maupun konfigurasi pengembangan yang terdaftar. Pemilik memvalidasi revisi
induk saat ini, setiap generasi yang dipertahankan, dan ketiadaan handle proses yang aktif.
Kontrak ini mencabut pemantauan sumber yang usang dan hanya memensiunkan registrasi yang tidak
ada dalam graf yang dipilih. Log, arsip rilis, infrastruktur, dan stack lainnya tetap utuh.
Penghentian dan rekonsiliasi berbagi satu batas eksekusi yang sedang berjalan; start paralel
tidak dapat membuka kembali stack tersebut.

Controller melakukan commit atas pemilihan rilis SQLite yang ada di balik pagar penghentian
tahan lama. Penulisan yang gagal, balasan yang hilang, atau kegagalan watcher membiarkan stack
tetap dipagari untuk inspeksi dan percobaan ulang atau rollback eksplisit. Boot/resume otomatis
tidak pernah memensiunkan registrasi yang dipertahankan. Kontrak ini bersifat opsional untuk
handoff backend; pemilik yang lebih lama tetap mendukung keanggotaan stack yang tidak berubah
dan menolak perubahan graf sebelum controller mengubah pemilihan. Memperbarui pemilik itu
sendiri tetap memerlukan jendela pemeliharaan aplikasi. Lihat
[mengubah aplikasi stack lokal](./releases.md#changing-a-local-stacks-applications).

Jalankan **CLI kandidat** dengan `backend upgrade <sealed-dist> --check` sebelum merencanakan
aktivasi. Perintah ini memvalidasi identitas pemilik dan kontrak instans yang dipilih sebelum
mendelegasikan ke penjaga atau mengosongkan backend. Pemeriksaan berjalan lagi sebelum menyiapkan
handoff, dan kandidat memverifikasi pemiliknya secara independen sebelum mengambil alih kendali.
Pemilik yang lebih lama tanpa deklarasi kapabilitas tidak dapat memenuhi persyaratan baru.
Ketidakcocokan versi juga ditolak; nomor versi yang lebih besar tidak diasumsikan kompatibel ke belakang.

`backend status --json` mengekspos `execution.ownerCapabilities`. Bidang yang tidak ada berarti
backend tidak melaporkan kontrak ini; objek kosong berarti pemiliknya tidak mengiklankan satu
pun. `handoffSupported: true` menjelaskan mekanisme transfer, bukan kompatibilitas dengan setiap
backend di masa depan. Jika kontrak yang diperlukan tidak ada, biarkan backend saat ini tetap
berjalan dan siapkan transisi pemilik yang terkendali dengan inventaris aplikasi, anggaran
kesiapan, dan rollback. Jangan pernah melewati penolakan dengan mengganti berkas aktif atau
mengubah kapabilitas yang diiklankan.

Preflight kandidat memiliki tenggat waktu 30 detik. Kegagalan mempertahankan kode
`BACKEND_PREFLIGHT_*` terstruktur beserta hash runtime, PID anak, waktu berlalu, fase
pemuatan terakhir yang dilaporkan, status keluar, dan stderr yang dibatasi. JSON CLI
mempertahankan detail kesalahan yang sama yang dibawa melalui Netron. Pesan progres pemuatan
hanya bersifat diagnostik: admisi tetap memerlukan respons protokol yang berhasil. Timeout dengan
fase `not-reported` berarti tidak ada progres valid yang diterima; hal tersebut tidak
membuktikan penyebab tertentu atau membenarkan aktivasi kandidat.

Pembaruan hangat memerlukan `backendHandoffReviewProtocol: 1` pada backend yang melayani dan
penjaganya. `--check --json` mengembalikan admisi baca-saja yang berisi identitas controller,
digest konfigurasi efektif, dan percobaan cadangan yang tepat. Perintah ini dapat memeriksa
cadangan milik sendiri yang diketahui saat pemulihan berstatus `pending`; ia tidak menerbitkan
sertifikat siap, membatalkan pekerjaan, atau mengesahkan penghentian. Hasil yang tidak diketahui,
pemulihan, dan operasi asing tetap memblokir tinjauan.

Perintah `backend upgrade` mandiri adalah operasi langsung: ia memperoleh admisi baru dalam
pemanggilan tersebut. `--check` terpisah adalah inspeksi, bukan persetujuan yang tersimpan.
Rencana fleet dan local-sync mempertahankan admisi yang telah ditinjau di seluruh pemanggilan.

Penerapan admisi menggunakan pemeriksaan revisi compare-and-set dari jurnal operasi cadangan.
Percobaan yang telah ditinjau dan selesai diobservasi tanpa pemutaran ulang. Percobaan baru atau
revisi aktif yang berubah memerlukan rencana baru. Setelah pengosongan, controller membekukan
checkpoint-nya dan membandingkan registri, definisi efektif, deklarasi infrastruktur yang
terselesaikan dan ID asli, lingkungan eksekusi, izin pemilik, serta inventaris aplikasi dengan
tinjauan tersebut. Kandidat memeriksa infrastruktur asli terhadap checkpoint beku yang persis
sama sebelum penghentian. Konfirmasi prepare yang hilang tidak dicoba ulang: periksa tiket asli
dan checkpoint sebelum melanjutkan.

## Transisi pertama {#first-transition}

Jalankan `omnitron backend status --json` sebelum merencanakan pembaruan. `mode: coupled` berarti backend memiliki worker-nya secara langsung. Fork dan thread yang sedang berjalan tersebut tidak dapat dipindahkan ke parent lain tanpa mengubah siklus hidupnya. **Transisi pertama memerlukan satu kali restart aplikasi yang terkontrol.** Perintah upgrade akan menolak daemon lama sebelum melakukan drain atau menghentikan apa pun.

Selama jendela pemeliharaan yang disetujui, pertahankan konfigurasi saat ini, registrasi proyek, inventaris yang sedang berjalan, dan build sebelumnya. Gabungkan konfigurasi berikut ke dalam konfigurasi daemon yang sudah ada; jangan mengganti pengaturan autentikasi atau aksesnya:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Direktori tersebut harus dimiliki oleh pengguna daemon, memiliki mode `0700`, dan cukup pendek untuk path Unix socket (socket terpanjang yang dihasilkan harus muat dalam 100 byte). Checkpoint dan socket menggunakan `0600`. Konfigurasi harus dapat diserialisasi; hook yang dapat dieksekusi berada di dalam modul bootstrap aplikasi.

Mulailah dari artefak backend yang telah disegel dan verifikasi kesehatan aplikasi, kesiapan (readiness), PID child, keanggotaan pool, serta integritas runtime yang terdaftar. Worker bootstrap aplikasi menggunakan adaptor Omnitron dan instance Titan yang terinstal pada aplikasinya masing-masing, mempertahankan identitas DI secara independen dari pohon dependensi backend. Adaptor yang tidak kompatibel atau tidak ada akan ditolak dengan pesan galat yang eksplisit.

## Build dan penyegelan {#build-and-seal}

Lakukan build dan pengujian di direktori checkout atau staging yang terpisah. Jangan pernah membangun ulang dependensi di bawah aplikasi yang sedang berjalan. Source tree harus bersih dan backend harus berisi `BUILD.json` yang valid.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Freezer menyalin seluruh closure dependensi runtime yang terinstal beserta executable Node saat ini ke dalam pohon direktori baru yang dimiliki oleh akun instance, menulis ulang tautan paket di dalam artefak, dan mencatat hash berkas di `RUNTIME.json`. Proses ini tidak menjalankan skrip instalasi, pembaruan paket, atau operasi jaringan. Argumen opsional `package=compiled-package-directory` memilih paket workspace yang dibangun secara eksplisit; versinya harus cocok dengan graf dependensi yang terinstal. Simpan artefak tersegel saat ini untuk rollback. Jika paket menyertakan Console, output lengkapnya harus tersedia di `webapp/dist/index.html`; direktori `webapp` yang tidak lengkap akan ditolak. Paket headless tidak menyertakan direktori tersebut. Sertakan frontend sebelum proses penyegelan alih-alih memodifikasi artefak yang sudah terinstal.

Gunakan executable Node dan CLI milik artefak tersebut saat memulai rilis tersebut:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalasi permanen dan cold start {#permanent-installation-and-cold-start}

`backend upgrade` menginstal rilis kandidat maupun rollback ke penyimpanan permanen instance sebelum melakukan drain pada backend. Setiap direktori dialamati menggunakan SHA-256 lengkapnya di bawah `$OMNITRON_HOME/runtime/releases/`. Penyalinan tidak pernah memindahkan atau menulis ulang rilis yang sedang berjalan. Executable Node, backend, dan closure dependensi yang disalin divalidasi ulang sebelum publikasi dan eksekusi; direktori yang sudah ada dengan isi berbeda akan ditolak.

Pemilih startup (startup selector) disimpan secara transaksional di `runtime/state.db`, menggunakan penyimpanan state daemon yang sudah ada dengan durabilitas penuh SQLite. Basis data ini mencatat rilis saat ini, rilis sebelumnya, revisi pemilih, dan rilis launcher yang dipin secara terpisah. Lease instalasi eksklusif mencegah proses upgrade atau pemilihan berjalan bersamaan; lease dari installer yang telah mati dapat dipulihkan. Cold startup berbagi lease tersebut hingga daemon selesai diinisialisasi, sehingga menutup race condition antara pemilihan versi dan berkas PID.

Setelah upgrade pertama berhasil, gunakan titik masuk (entry point) yang stabil:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Untuk `OMNITRON_HOME` yang berbeda, launcher berada di direktori `runtime/bin` milik instance tersebut dan tetap menyimpan path instance-nya. Launcher ini mengikuti rilis yang dipilih dan menggunakan Node milik rilis tersebut. Jalur startup normal secara detached maupun foreground juga mematuhi pemilih ini. Artefak terpilih yang hilang, dimodifikasi, atau tidak kompatibel akan menghasilkan galat, dan tidak pernah melakukan fallback implisit ke source checkout.

Startup foreground melepaskan lease instalasi setelah inisialisasi sambil tetap menjaga proses daemon berjalan. Launcher yang meneruskan eksekusi ke runtime terpilih akan menunggu proses tersebut dan mempertahankan status keluarnya. Kualifikasi CLI native mencakup startup detached, startup foreground yang terinstal, serta penerusan dari runtime lain, termasuk penutupan via RPC dan pemanggilan berulang terhadap daemon yang sudah berjalan.

Untuk menyiapkan instalasi saat backend dan execution owner sedang dihentikan:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` hanya menyalin dan memverifikasi. `select` menolak backend atau owner yang sedang berjalan, aktivasi yang belum selesai, serta transisi migrasi yang tidak kompatibel. Gunakan `upgrade` untuk instalasi residen yang sedang berjalan. Memilih rilis tidak memutar ulang checkpoint handoff lama: cold start normal membaca registri proyek dan konfigurasi saat ini. Owner yang masih hidup dengan aplikasi yang ada tetap memerlukan pemulihan tervalidasi alih-alih rekonsiliasi startup.

Niat aktivasi bersifat tahan lama (durable) sebelum proses penghentian (retirement); pemilih hanya melakukan commit setelah pemeriksaan kesiapan publik dan identitas aplikasi berhasil. Jika koordinator mati atau publikasi gagal, aktivasi yang belum selesai akan memblokir cold startup. `backend recover` dapat memverifikasi dan mengonfirmasi penerus yang sudah siap tanpa meluncurkan pengendali kedua; jika tidak, perintah tersebut memulihkan rollback yang terverifikasi setelah membuktikan bahwa backend tidak aktif dan inventaris owner tidak berubah. Diagnostik administratif dan pemulihan tetap dapat diakses melalui launcher stabil selama kondisi ini. Setelah aktivasi berhasil, rilis manajemen yang telah terbukti menjadi bootstrap pemulihan; kandidat yang gagal tidak dapat menggantikannya. Rollback ke versi lama di kemudian hari tetap mempertahankan rilis manajemen yang mumpuni tersebut.

`execution/active-backend.json` tetap berfungsi sebagai tanda terima diagnostik. Basis data instalasi adalah pemilih startup. Tidak ada penghapusan rilis otomatis: pertahankan rilis yang dipilih, rollback, launcher, serta setiap artefak yang masih digunakan oleh owner atau aplikasi. Secara khusus, menginstal backend permanen tidak memindahkan owner yang sudah berjalan dari artefak aslinya.

## Mengganti backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` memvalidasi artefak kandidat dan rollback tanpa melakukan drain terhadap permintaan.
Setiap kali infrastruktur yang dipertahankan tersedia (termasuk generasi gateway project-checkout yang dipertahankan),
penggantian memverifikasi adopsi kandidat **dan** rollback sebelum mendelegasikan ke guardian yang ada,
dan sekali lagi terhadap checkpoint yang dibekukan sebelum penghentian, dengan membedakan penolakan container vs. peer melalui
kode masalah bertipe (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `peer-unverified`, `peer-unhealthy`). `omnitron backend select <sha256> --check`
juga melaporkan `directPairRestartProtocol: 1` ketika penggantian dingin langsung A→C didukung,
serta `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) untuk
aplikasi yang dikelola pengendali user-service yang memerlukan pengiriman ulang atau inspeksi tanda terima
sebelum pergantian owner. Aktivasi mengulang validasi sebelum penghentian. Berkas migrasi basis data yang berubah ditolak secara default. Ekspansi skema master yang kompatibel memerlukan rencana terpisah yang persis seperti dijelaskan di bawah. Penggantian juga memeriksa jurnal migrasi yang ada melalui runner Kysera bersama milik Omnitron sebelum membuka ingress publik. Migrasi yang tertunda, berubah, atau tidak dikenal dan belum disetujui akan menolak kesiapan; pemeriksaan ini tidak pernah membuat riwayat atau menerapkan migrasi. Catatan lama tanpa checksum tetap berstatus tidak terverifikasi secara eksplisit oleh `omnitron migrate verify --daemon`. Menerapkan migrasi secara terpisah tidak melewati pemeriksaan kompatibilitas artefak.

Penggantian berlangsung melalui batasan-batasan berikut:

1. Tolak sesi SSH aktif, transfer berkas, pipeline, dan build rilis. Lakukan drain pada panggilan RPC yang sudah diterima, operasi properti, tugas Netron, dan rekonsiliasi infrastruktur hingga balasannya selesai.
2. Verifikasi dan instal artefak kandidat/rollback; validasi identitas dan spesifikasi container native. Tangkap kepemilikan proyek, backoff percobaan ulang, konfigurasi pemantauan, dan identitas aplikasi ke dalam checkpoint privat.
3. Jeda polling metrik dan evaluasi peringatan (alert). Selesaikan pengumpulan sampel child yang telah diminta dan simpan batch yang diterima. Tunggu pekerjaan peringatan yang sudah berjalan hingga selesai. Setelah langkah-langkah ini berhasil, catat pemberian izin pengendali baru sebelum mengizinkan mutasi pertamanya. Owner memeriksa epoch pada operasi tulis dan konfirmasi (acknowledgement).
4. Hentikan hanya layanan backend. Owner tetap menjalankan aplikasi dan menangkap log.
5. Jalankan kandidat dan adopsi infrastruktur yang ada. Buka RPC publik dan lanjutkan polling metrik setelah kandidat siap.
6. Verifikasi kesiapan publik, identitas owner, epoch, PID aplikasi, waktu mulai, dan jumlah restart. Baru setelah itu selesaikan penghentian.

**Jika handoff mengalami batas waktu (timeout) sebelum penghentian.** Backend yang sedang melayani melanjutkan polling.
Periksa `omnitron --json backend installation` untuk aktivasi yang belum selesai dan
`omnitron --json status` untuk generasi owner dan aplikasi.
`omnitron --json metrics` menampilkan penulisan terakhir yang di-commit, sampel yang mengantre, dan
jumlah yang dibuang dalam proses ini.

Backend yang sedang melayani yang dibangun dari `0f4b697b` atau turunannya melaporkan apa yang sedang
ditunggunya saat tenggat 30 detik tercapai. Misalnya, `child metric sampling` mengidentifikasi
pengambilan sampel yang masih berjalan, `metric storage flush` mengidentifikasi penyimpanan ke disk, dan
`writing the firing delivery receipt` mengidentifikasi penulisan basis data setelah peringatan
dikirim. `pendingSamples` dan `writing` menunjukkan antrean metrik pada saat itu.
Penyimpanan metrik dapat selesai sementara notifikasi masih dikirimkan.
Build yang lebih lama melaporkan satu timeout metrik tunggal untuk semua penantian ini.

Sebuah pool dapat mengganti worker setelah handoff berdasarkan kebijakan daur ulang normalnya. Bandingkan inventaris yang ditangkap saat waktu pemindahan terlebih dahulu. Untuk perubahan PID berikutnya, cocokkan ID worker di log owner dengan alasan daur ulangnya (misalnya, `max_lifetime`) dan kode keluarnya.

Kandidat yang gagal dihentikan dan artefak sebelumnya dijalankan di bawah epoch baru. Rollback tidak menggunakan kembali izin (grant) lama. Kegagalan membuktikan pelestarian identitas atau inventaris akan menghentikan pemulihan otomatis daripada menebak proses mana yang harus dimatikan atau diluncurkan ulang.

Layanan yang gagal sebelum membuat container dapat mentransfer status gagalnya ketika inspeksi Docker native mengonfirmasi bahwa container tersebut tidak ada. Checkpoint mengikat ketiadaan tersebut secara terpisah dari layanan yang diinginkan dan galatnya; kandidat memverifikasinya lagi dan mempertahankan status gagal tersebut. Daemon Docker yang tidak tersedia bukanlah bukti ketiadaan. Container yang sebelumnya teramati lalu hilang, identitas/spesifikasi container yang berubah, atau checkpoint lama tanpa bukti ini tetap menolak transfer. Handoff tidak memperbaiki infrastruktur atau mengubah layanan yang gagal menjadi sehat.

### Memverifikasi tanda terima mount sebelumnya {#historical-mounts}

Beberapa backend versi lama mencatat mount dalam urutan yang dikembalikan oleh Docker.
Selama handoff, kandidat memeriksa setiap container yang dipertahankan satu kali. Jika
perbandingan kanonik berbeda, kandidat dapat membandingkan tanda terima sebelumnya yang
lengkap terhadap pengamatan yang sama dalam urutan aslinya.
Proses ini tidak boleh mencampur format perbandingan lintas layanan atau mencoba urutan alternatif lainnya.

Setelah cocok, monitor menggunakan perbandingan kanonik. Monitor menyimpan persetujuan
asli untuk pemulihan dan memeriksa sumber daya lagi saat kembali. Jika bukti yang diperlukan
tidak ada, handoff berhenti. Berkas gateway yang berubah memerlukan
[pembaruan konfigurasi yang ditinjau](./releases.md#prepare-gateway) secara terpisah. Container yang sedang
berjalan saja tidak dapat membuktikan konfigurasi mana yang dimuat oleh worker-nya.

## Pemulihan setelah crash backend {#recovery-after-a-backend-crash}

Backend residen yang tersegel memelihara jurnal pemulihan privat di samping soket pemilik, pada `execution/recovery.db`. Jurnal ini menggunakan kembali penyimpanan SQLite daemon dengan `synchronous=FULL`. Sebelum mengubah pencatatan kepemilikan, backend membatalkan validitas sertifikat sebelumnya secara persisten; penulisan yang gagal akan menolak mutasi tersebut. Snapshot terakhir tetap tersedia secara privat untuk diagnosis, tetapi tidak pernah diterima sebagai sertifikat pemulihan yang berlaku saat ini.

Setiap lima detik, backend yang tenang membaca pencatatan pemilik, registri proyek, dan infrastrukturnya tanpa menguras (*draining*) ingress, memprovisikan kontainer, atau menjeda aplikasi. Backend ini hanya menerbitkan generasi yang stabil tanpa mutasi eksekusi atau operasi siklus hidup yang belum selesai. Sesi SSH aktif, transfer, pipeline, dan build mencegah sertifikasi. Snapshot yang tidak berubah tidak ditulis ulang. `execution.recovery` melaporkan `pending`, `ready`, atau `unavailable` beserta alasannya; operasi yang tertunda bukan merupakan kegagalan kesehatan aplikasi.

Jalankan `omnitron backend recover` tanpa checkpoint untuk memulihkan backend yang mengalami crash dari sertifikatnya saat ini. Perintah ini menolak controller yang masih hidup, aktivasi yang belum selesai, artefak terpilih yang tidak terverifikasi atau berbeda, registri proyek yang diubah secara eksternal, grant pemilik/controller yang berubah, atau perbedaan apa pun dalam inventaris aplikasi yang tercatat. Adopsi infrastruktur memeriksa spesifikasi kontainer aktual sebelum kesiapan publik. Pemulihan memperoleh grant berpagar (*fenced*) baru dan menggunakan jalur penggantian tervalidasi yang sama seperti pembaruan terencana; pemulihan tidak pernah memutar ulang startup aplikasi atau migrasi.

Crash selama mutasi dapat meninggalkan pemulihan dalam status tidak tersertifikasi. Inventaris proses yang berubah, termasuk restart aplikasi setelah sertifikat dibuat, juga memerlukan rekonsiliasi alih-alih adopsi otomatis. Gunakan alasan yang dilaporkan dan jurnal privat untuk menyelidikinya; jangan menghentikan pemilik yang masih hidup hanya agar pemeriksaan lolos. Jika pemulihan itu sendiri terinterupsi setelah menyiapkan grant-nya, instalasi runtime mencatat checkpoint serah terima eksplisit untuk `omnitron backend recover /absolute/private/handoff-ID.json`.

Kontrol pemulihan dan peningkatan terarah tambahan:

- **Rollback kandidat tersertifikasi:** jika backend kandidat telah menerbitkan
  sertifikat pemulihannya sendiri sebelum pemeriksaan inventaris akhir gagal,
  pratinjau dan terapkan rollback dengan
  `omnitron backend recover <checkpoint> --certified-candidate --check` dan
  `--review <sha256>`.
- **Pemulihan kondisi saat ini secara dingin:** setelah penulis yang telah
  ditinjau keluar dalam status tahanan `unconfirmed`, periksa
  `omnitron backend installation --recovery` (`userServiceBinding`) dan tinjau
  pemulihan dengan `omnitron backend recover --current-state --check` diikuti
  dengan `--review <digest>`.
- **Checkpoint guardian & peningkatan terperiksa sebelumnya:** siapkan
  penggantian guardian dari checkpoint pemulihan yang ada dengan
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  atau jalankan peningkatan yang terikat pada berkas pemeriksaan tersimpan
  dengan `omnitron backend upgrade <dist> --from-check <file>`.
- **Pelaporan progres, revalidasi & sinkronisasi lokal otomatis:** atur
  `OMNITRON_UPDATE_PROGRESS=1` untuk mengalirkan kejadian progres yang
  dipisahkan baris baru ke stderr selama `omnitron --json runtime update`. Untuk
  cakupan pengembangan lokal yang tidak berubah, gunakan
  `pnpm exec xec update local-auto --status` dan
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (menunggu hingga
  60 detik di setiap sisi untuk sertifikat pemulihan `pending` sementara dengan
  `code: 'execution-busy'` selama shutdown/startup),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) saat menjembatani backend lokal
  sebelumnya yang mendahului pemulihan restart gateway checkout, atau
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` untuk
  peningkatan host.
- **Kompatibilitas rollback Studio dan Flows:** sebelum melakukan rollback
  controller ke rilis tersegel yang lebih lama, periksa
  `shared/controller-journal-formats.json` (`studioProviders: 1`) dan kuras atau
  pagari giliran tim Studio aktif, sesi adaptor konkuren, dan transfer flow
  peer; controller yang lebih lama yang mendahului format jurnal tidak dapat
  membuka kembali catatan ruang atau transfer flow yang lebih baru dengan aman.

Jurnal ini tidak dengan sendirinya memasang supervisor OS atau menjanjikan pemulihan dari kegagalan pemilik/host. Mode tidak terkelola tetap membutuhkan operator atau controller eksternal untuk memanggil pemulihan setelah membuktikan bahwa backend telah mati.

## Supervisi OS independen {#independent-os-supervision}

Dengan `executionHost.enabled`, `omnitron service install --prepare` menulis rencana yang dapat ditinjau di bawah `runtime/supervision-plan` tanpa menghentikan proses atau memuat layanan OS. Rencana tersebut berisi konfigurasi runtime privat dan kedua definisi layanan. Untuk backend yang sedang berjalan, persiapan memerlukan sertifikat pemulihan terkininya dan mengambil environment dari proses tersebut. Proses ini menunggu hingga 15 detik untuk sertifikat yang tertunda, sambil melepaskan lease instalasi di antara percobaan agar penerbit dapat melanjutkan prosesnya. Setiap percobaan mengulang pemeriksaan admisi; sertifikat harus cocok dengan PID backend saat ini dan runtime yang dipilih. Waktu tunggu yang habis melaporkan penolakan konkret dan tidak menerbitkan rencana parsial. Penantian ini tidak pernah menghentikan proses atau melewati validasi pemulihan. Instalasi mempertahankan environment yang telah disiapkan selama jeda tersebut alih-alih menggantinya dengan nilai dari shell yang menginstal. Owner aktif yang tidak dikelola tidak dapat mengubah kepemilikan layanan OS secara langsung di tempat: selesaikan penghentian awal yang terkontrol sebelum `omnitron service install`. Instalasi menolak backend atau owner yang sedang berjalan alih-alih menghentikannya secara implisit.

Rencana bawaan menyematkan kedua peran ke runtime yang dipilih. Untuk menyiapkan owner terinstal yang berbeda, gunakan `omnitron service install --prepare --owner-runtime <sha256>`. Pemverifikasi artefak biasa memeriksa byte tersegelnya, kompatibilitas native, dan kapabilitas eksekusinya terhadap backend yang dipilih. Rencana ini mencatat kedua hash dan merender setiap peran dari executable-nya masing-masing; instalasi memerlukan hash owner dan backend terpilih serta cakupan layanan yang sama. Hal ini memungkinkan kombinasi pemulihan yang dikualifikasi secara eksplisit tanpa menyunting berkas layanan yang dihasilkan. Hal ini tidak menetapkan kompatibilitas aplikasi atau skema data: kualifikasi hal tersebut secara terpisah, termasuk batasan pemantauan sumber (source-watch) apa pun.

Setelah menghentikan instance, ulangi `omnitron service install --prepare` untuk meninjau owner terinstal yang berbeda atau backend yang baru dipilih. Persiapan memvalidasi struktur, instance, direktori eksekusi, cakupan layanan, dan identitas peran native dari rencana yang tersimpan. Proses ini menyalin environment privat yang tersimpan secara persis, termasuk rahasianya, meskipun shell yang melakukan persiapan tidak memiliki variabel yang sesuai. Catatan tersimpan yang tidak valid akan ditolak; persiapan tidak menggantinya dengan nilai bawaan shell. Tinjau rencana baru sebelum menginstal. Instalasi tetap menolak pilihan owner atau backend yang berubah hingga persiapan eksplisit mencatat pengikatan tersebut.

Persiapan dan instalasi berbagi kunci operasi runtime. Instalasi juga mengharuskan job launchd tidak dimuat (unloaded), atau unit systemd tidak aktif tanpa job dalam antrean, serta memeriksa ulang bukti proses sebelum menulis berkas aktif. Hasil kueri OS yang tidak diketahui akan menolak instalasi. Untuk jendela pemeliharaan owner yang terencana, pastikan terlebih dahulu tersedianya sertifikat pemulihan yang siap, guardian yang siap tanpa operasi yang tertunda, dan pilihan runtime yang telah mantap; sebuah sertifikat dapat menjadi siap sebelum proses serah terima selesai.

Untuk jendela pemeliharaan owner, tinjau dan hentikan setiap stack aplikasi dengan `stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan mode yang sama dengan digest tinjauannya. Langkah ini mempertahankan basis data, cache, kontainer stack lainnya, kepemilikan, dan rilis terpilih sambil menonaktifkan pelanjutan aplikasi secara persisten dan membatasi (fencing) dimulainya watcher/pemulihan. Konfirmasikan keluarnya proses dan setiap tanda terima per-node sebelum mematikan layanan owner native. Jangan menggantinya dengan penghentian stack penuh ketika rencana mengharuskan infrastruktur tetap tersedia. Kontainer yang dipertahankan saja tidak membuktikan keamanan pemulihan aplikasi atau skema data; kualifikasi rilis yang tepat dan pemulihan domain secara terpisah. Setelah owner baru terverifikasi, mulai rilis yang telah ditinjau secara eksplisit dan periksa kesehatannya. Restart backend atau owner tidak boleh membatalkan penghentian pemeliharaan secara diam-diam.

Owner berjalan di `dev.omnitron.owner` pada macOS atau `omnitron-owner.service` pada Linux. Layanan daemon yang ada menjalankan guardian, yang memiliki semua generasi backend. Ia menggunakan fungsi penggantian dan pemulihan tersertifikasi yang sama dengan CLI. Pembaruan dan pemulihan CLI didelegasikan melalui soket Unix privatnya, sehingga penerus yang diluncurkan dari shell tidak dapat lolos dari supervisi OS. Identitas kontrol privat dari backend yang dipilih menentukan direktori utama instance-nya sebelum pencarian supervisor; soket publik kustom tidak pernah dialihkan ke instance bawaan milik shell pemanggil. Pemulihan memperoleh instance dari checkpoint yang tervalidasi atau jurnal tersertifikasi dan memeriksa direktori eksekusinya. Guardian menolak pembaruan atau pemulihan milik instance lain. Tidak ada endpoint HTTP publik yang mengekspos soket ini.

Inspeksi kesehatan guardian berkala bukanlah sebuah operasi operator. Satu perintah dapat memesan admisi sementara inspeksi read-only tersebut selesai, maksimal selama sepuluh detik. Perintah kedua, pemulihan aktif, atau shutdown akan ditolak. Admisi mengulang pemeriksaan isolasi sebelum memulai pekerjaan. Perintah yang melewati batas waktu tidak pernah dieksekusi di kemudian hari, dan `operationPending` mencakup perintah yang dipesan tersebut. Perbaikan ini berada di dalam guardian: mengganti backend saja tidak dapat memperbarui perilaku admisi guardian yang lebih lama.

Sebelum menerima owner yang dikelola, backend memverifikasi PID utama launchd/systemd native, induk guardian-nya, dan, pada Linux, cgroup owner/backend yang terpisah. Konfigurasi atau flag environment saja tidak dapat menetapkan isolasi. Titik masuk layanan memverifikasi artefak yang disematkan sebelum mengimpor runtime. Kandidat backend tetap berada di grup proses guardian; proses owner dan aplikasi tetap berada di layanan terpisah mereka.

Jika backend mati, guardian memulihkannya hanya dari checkpoint tersertifikasi atau aktivasi terinterupsi yang tercatat. Jika guardian mati, OS me-restart-nya dan pemeriksaan kepemilikan yang sama berlaku. Percobaan ulang pemulihan menggunakan backoff terbatas dan mempertahankan alasannya ketika status tidak dapat dibuktikan. `omnitron service status` membaca diagnostik guardian bahkan saat backend tidak tersedia; berkas privat `execution/supervisor.log`, `supervisor-state.json`, dan `backend-startup.log` menyediakan bukti yang mendasarinya. Backend aktif yang belum terverifikasi tidak pernah diduplikasi atau dimatikan secara otomatis.

Layanan owner sengaja tidak melakukan restart setelah crash pada boot host yang sama. Beberapa aplikasi klasik menggunakan grup proses terpisah, sehingga owner yang baru tidak dapat berasumsi bahwa seluruh proses pendahulunya telah hilang. Tanda terima yang tahan lama (durable receipt) membedakan antara shutdown bersih, boot host baru, dan kepemilikan yang tidak pasti. Rekonsiliasi proses yang masih bertahan sebelum pemulihan owner; mengubah tanda terima saja bukanlah rekonsiliasi. Perintah `omnitron down` normal menghentikan layanan maupun aplikasi, dan `omnitron up` memulainya kembali. Restart OS khusus backend mempertahankan aplikasi saat checkpoint tersertifikasi tersedia.

Untuk cakupan sistem, lakukan persiapan sebagai pemilik instance non-root dengan `omnitron service install --scope system --prepare`, lalu minta administrator menginstal berkas unit yang telah ditinjau pada jalur yang dilaporkan. Unit sistem menyebutkan akun tersebut secara eksplisit. Jangan menyiapkan runtime aplikasi sebagai root atau menyalin rahasia ke dalam direktif environment unit. Catatan supervisi privat menyimpan nilai environment runtime yang diperlukan; definisi unit hanya membawa jalur instance.

### Memigrasikan node Linux yang sudah ada {#migrating-an-existing-linux-node}

Daemon yang terkopel memiliki proses aplikasinya. Transisi pertamanya ke layanan sistem independen memerlukan restart aplikasi yang terkontrol. Penggantian **backend** berikutnya mempertahankan owner, PID aplikasi, dan pengikatan dependensi runtime. Mengganti owner itu sendiri tetap memerlukan jendela pemeliharaan.

Siapkan salinan tersegel menggunakan executable Node dan dependensi terinstal dari node tersebut. Sebelum menghentikan apa pun, validasi pembaca bootstrap aplikasinya, kesehatan operasional, izin soket privat, identitas supervisor native, dan environment yang tersimpan. Simpan konfigurasi lama, definisi unit, registrasi proyek, dan cadangan SQLite online; siapkan unit owner/backend yang baru serta prosedur rollback konkret berdampingan dengan instalasi yang sedang berjalan.

Penggantian owner juga memerlukan pemeriksaan pemulihan aplikasi dingin (cold application recovery) di kedua arah. Jalankan admisi rilis biasa terhadap registrasi proyek aktual, input konfigurasi, dan arsip terpilih untuk kandidat dan rollback. Handle peluncuran yang dipertahankan oleh aplikasi yang sedang berjalan tidak membuktikan bahwa owner baru dapat memuat rilisnya setelah input tersebut berubah. Keberhasilan pemeriksaan serah terima backend saja tidak mengkualifikasi pemulihan tersebut. Selesaikan penyimpangan deklarasi sebelum jendela pemeliharaan; jangan melewati verifikasi digest selama pemulihan.

Proses anak bootstrap dan pool menggunakan `cwd` yang dideklarasikan aplikasi, dengan fallback ke direktori proyeknya. Berkas persisten harus berada di sana atau di direktori data yang dikonfigurasi secara eksplisit, tidak pernah di dalam runtime owner yang tersegel. Validasi batasan ini dengan proses anak yang sebenarnya; hash paket yang tidak berubah tidak membenarkan penulisan yang tidak terduga ke pohon runtime yang terinstal.

Pertahankan akun instance, direktori utama, dan pengikatan dependensi aplikasi yang ada. Mengubah instalasi lama milik root ke akun lain merupakan migrasi terpisah: hal itu dapat memengaruhi berkas aplikasi, kredensial, dan akses kontainer. Alur otomatis `service install --prepare` tetap mewajibkan akun non-root untuk instalasi sistem yang baru. Migrasi yang ditinjau administrator atas instance milik root yang sudah ada harus secara eksplisit mempertahankan identitas dan jalur kontrol privat tersebut; hal ini tidak mengizinkan daemon kedua atau soket bersama.

Selama jendela yang disetujui, nonaktifkan pemantauan berkas, hentikan aplikasi secara halus (gracefully), verifikasi bahwa prosesnya telah keluar, lalu pensiunkan daemon lama. Aktifkan eksekusi residen, pilih runtime yang tersegel, dan instal kedua layanan yang disupervisi secara independen. Mulai owner sebelum backend. Konfirmasikan inventaris aplikasi awal, kesehatan operasional, sertifikat pemulihan yang siap, cgroup native yang terpisah, dan pengiriman log yang tahan lama sebelum melanjutkan ke node lain.

Rencanakan startup proses dan kesiapan domain secara terpisah. Prosesor stream dapat berada dalam kondisi online selagi merekonstruksi jendela observasi yang lengkap; koneksi yang sehat atau PID yang berjalan bukanlah bukti bahwa keluarannya dapat digunakan. Tetapkan anggaran penerimaan berdasarkan kebutuhan data aktual beban kerja, latensi startup, dan irama pengambilan sampel. Sebagai contoh, jendela input lima menit dapat memerlukan satu menit penuh tambahan pada batasannya. Batas waktu kesehatan generik empat menit akan memaksa rollback yang tidak perlu dan menciptakan celah kedua pada input tersebut.

Catat pemeriksaan tertunda terbaru, alasannya, dan waktu tunggu yang telah berlalu. Koneksi yang berhasil di kemudian hari menggantikan kesalahan soket sebelumnya dalam diagnosis; jangan melaporkan kesalahan usang tersebut ketika kesehatan domain adalah penghambat sebenarnya. Pertahankan hasil kesehatan asli dan tahan keluaran dependen hingga pemeriksaan tersebut lulus. Jangan pernah memalsukan kelengkapan, memutar ulang prakiraan yang terlewat, atau terus-menerus me-restart kolektor yang sehat untuk menghilangkan peringatan jendela data. Sertakan persyaratan kesiapan yang sama dalam verifikasi rollback. Jika pemulihan runtime telah berhasil tetapi kesiapan data masih tertunda, laporkan status tersebut secara terpisah dan verifikasi pemulihan sebelum menutup catatan pemeliharaan.

Rollback memulihkan kepemilikan layanan, konfigurasi, dan runtime yang dipertahankan. Prosedur ini harus terlebih dahulu membuktikan bahwa owner baru beserta proses aplikasinya telah berhenti. Simpan log yang baru ditulis, konfirmasi replikasi, dan data aplikasi: jangan memulihkan snapshot SQLite pra-transisi di atasnya. Pertahankan jurnal runtime dan eksekusi dari transisi yang gagal untuk keperluan diagnosis.

Deployment aplikasi jarak jauh mengenali backend terkelola yang mantap dan tersegel melalui runtime terpilihnya, induk guardian native, dan cgroup owner/backend yang terpisah. Pilihan yang usang atau proses yang tidak cocok akan ditolak. Alur kerja `fleet upgrade` yang terkopel menolak node yang disupervisi secara independen sebelum menghentikan atau mengikat ulang aplikasi apa pun. Gunakan `fleet rollout` untuk backend terkelola jarak jauh yang terdaftar dan `backend upgrade <sealed-runtime>/packages/0/dist` untuk supervisor lokal. Pertahankan bundel framework yang masih direferensikan oleh aplikasi.

## Metadata checksum pada migrasi yang ada {#checksum-metadata-on-existing-migrations}

Menambahkan checksum yang dideklarasikan ke migrasi prosedural yang sudah ada tidak mengubah
operasi skemanya. Pemeriksaan kompatibilitas bersama yang digunakan oleh pemilihan dingin dan
penggantian backend hanya mengizinkan perubahan ini ketika semua file dan folder migrasi
tidak berubah serta sintaks registri yang dapat dieksekusi identik setelah
menghapus properti checksum literal tersebut. Nama, urutan, binding `up`/`down` yang
diimpor, dan referensi migrasi SQL harus tetap tidak berubah. Entri dinamis,
isi yang diubah, hook, pernyataan tambahan, dan penggantian checksum yang sudah dideklarasikan
akan ditolak. Inspeksi mem-parsing registri tanpa mengimpornya atau
mengeksekusi kode migrasi.

Guardian yang lebih lama masih membandingkan keseluruhan registri byte demi byte. CLI
kandidat menjelaskan batasan ini sebelum melakukan pengosongan (drain) apa pun. Gunakan
[transisi guardian yang ada](#updating-the-guardian) untuk memasang guardian dengan
`migrationChecksumMetadata: 1`, sambil mempertahankan backend yang dipilih, execution owner,
dan proses aplikasi. Kemudian ulangi `backend upgrade --check` serta transisi backend
yang telah ditinjau. Ini tidak memerlukan penggantian owner; perubahan kapabilitas owner
lainnya tetap menjadi operasi pemeliharaan terpisah.

Tidak ada baris riwayat migrasi yang ditulis ulang atau diadopsi oleh pemeriksaan kompatibilitas ini.
Checksum historis yang bernilai null tetap tidak diketahui, termasuk waktu eksekusi aslinya.
Rollback ke registri yang lebih lama dapat menghapus deklarasi checksum, tetapi tidak pernah menghapus
checksum yang tercatat dari basis data. Runtime yang lebih lama tersebut mungkin tidak dapat memverifikasi
deklarasi itu; hal tersebut tidak boleh dilaporkan sebagai bukti integritas baru. SQL/skema yang
diubah tetap memerlukan rencana skema terpisah di bawah ini.

## Ekspansi skema yang kompatibel {#compatible-schema-expansion}

Perubahan skema dan penggantian backend adalah operasi yang terpisah. `omnitron backend schema prepare` membaca basis data master yang sedang berjalan dan menyimpan rencana privat; `omnitron backend schema apply` menerapkan atau melanjutkan rencana tersebut di bawah kunci advisori (advisory lock) Kysera yang sama seperti migrasi Omnitron normal.

Jika peluncur (launcher) aktif lebih lama dari perintah-perintah ini, panggil kandidat terverifikasi secara langsung: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Memasang artifak saja tidak memilihnya atau memperbarui peluncur yang sedang berjalan. Setelah aktivasi backend berhasil, peluncur stabil menggunakan rilis yang dipilih.

Sebelum melakukan persiapan, aktifkan jembatan kompatibilitas yang mendukung protokol ekspansi skema 1 sambil mempertahankan registri migrasi yang ada. Untuk layanan independen, perbarui guardian ke rilis yang memahami rencana skema. Kedua langkah ini mempertahankan execution owner dan proses aplikasi. Backend lawas tanpa protokol kompatibilitas akan ditolak.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Persiapan akan memasang kandidat tersegel tanpa memilih atau menjalankannya sebagai backend. Mulai Omnitron 0.4.13, proses ini menggunakan tinjauan kepemilikan baru yang sama seperti serah terima backend: cadangan yang diketahui dan dimiliki secara lokal dapat terus berjalan sementara basis data diinspeksi. Tinjauan ini tidak membatalkan cadangan maupun mensertifikasi pemulihan. Penerapan skema tetap memerlukan sertifikat pemulihan idle terkini; tidak ada DDL yang diotorisasi hanya oleh persiapan. Rencana tersebut mengidentifikasi kedua hash runtime lengkap, instans, identitas basis data dan skema PostgreSQL aktual, isi migrasi yang tidak berubah, registri terurut, checksum baru yang tepat, riwayat saat ini, dan owner yang dipertahankan. Rencana tidak memuat kata sandi basis data. Hanya migrasi yang dideklarasikan secara eksplisit sebagai ekspansi yang kompatibel mundur (backward-compatible) dalam kebijakan kandidat yang telah ditinjau yang memenuhi syarat. Nama file baru saja tidak cukup. Kebijakan 0.4.13 yang dipublikasikan mencakup hasil tanda terima replikasi, riwayat metrik, sewa klaster (cluster leases), dan catatan penerimaan pipeline yang nullable. Setiap kandidat mendeklarasikan ekspansi yang didukungnya di `schema-expansion-policy.ts`. Rollback runtime mempertahankan kolom aditif beserta datanya. Rollback tidak boleh menjalankan down migration destruktif untuk menghapus permintaan yang telah ditinjau atau riwayat pemulihan. Kualifikasikan runtime rollback yang dipertahankan terhadap skema yang diperluas dan proyeksi DTO publiknya.

Penerapan memverifikasi kembali instans langsung dan pilihan yang aktif. Langkah ini memublikasikan tanda terima kompatibilitas yang tepat secara tahan lama **sebelum** mengeksekusi DDL, lalu memeriksa kembali riwayat pada koneksi Kysera yang terkunci. Akuisisi kunci basis data dibatasi hingga lima detik per kunci dan pernyataan individual hingga enam puluh detik; basis data yang terblokir menghasilkan galat, bukan penantian skema tanpa batas. Interupsi koordinator dapat menyisakan rencana yang telah disetujui: jalankan ulang perintah `apply` yang sama. Penambahan yang sudah di-commit dikenali dari checksum yang tercatat dan tidak diputar ulang. Perubahan riwayat yang tidak terkait, penyimpangan (drift), definisi yang hilang, atau basis data yang berbeda akan menghentikan operasi.

Jurnal daemon kini menyimpan checksum konten baru melalui kolom checksum nullable milik Kysera. Nama yang ada, stempel waktu (timestamp), dan checksum lawas yang tidak diketahui tetap tidak berubah; hal ini tidak membuktikan keaslian sumber lama secara retroaktif. Inspeksi baca-saja tidak pernah membuat kolom tersebut. Selama penyiapan migrasi, Kysera menambahkannya sambil memegang kunci yang ada. Jurnal yang terpasang dan identitas kunci tetap dipertahankan.

Runtime kompatibilitas menerima riwayat migrasi mendatang hanya ketika tanda terima privat cocok dengan artifak imutabel miliknya sendiri, isi migrasi asli, identitas basis data, dan setiap checksum mendatang yang teramati. Ini juga mendukung restart dingin (cold restart) setelah migrasi di-commit tetapi koordinator mati sebelum menandai rencana selesai. Baris mendatang yang tidak diketahui atau tanpa checksum akan ditolak. Runtime kompatibilitas tidak dapat melakukan rollback terhadap migrasi yang tidak dimilikinya.

Pada build yang memuat `d52ccdde`, peringatan **Linux storage degraded** menambahkan
migrasi PostgreSQL `018_host_storage_alert` pada master dan migrasi
`002_host_storage_alert` pada node SQLite. Sebelum ekspansi, jalankan backend kompatibel
yang dapat membedakan peringatan yang dihasilkan secara lokal dari peristiwa yang diterima dari
node terautentikasi. Omnitron memverifikasi penulis (writer) yang dipertahankan dan isi
migrasi yang tepat. Peristiwa sebelumnya yang asalnya tidak dapat dipastikan tetap berada di
riwayat sebagai belum terverifikasi. Master mengikat skema baru ke kedua runtime tersegel
dalam tanda terima lokalnya. Node SQLite menerapkan migrasinya saat startup dan dapat
kembali ke backend kompatibel tersebut dengan riwayat lokalnya tetap utuh.
[Diagnostik penyimpanan host](./diagnostics.md#host-storage-health)

Untuk kembali ke jembatan yang dipertahankan, gunakan `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Skema tetap dalam kondisi diperluas. Baik peningkatan maupun rollback memvalidasi ulang rencana yang diterapkan dan basis datanya; `--schema-plan` bukanlah penimpaan (override) kompatibilitas umum. Simpan rencana, tanda terima, indeks tanda terima, serta kedua rilis tersegelnya selama rollback masih diperlukan.

Mulai Omnitron 0.4.13, instans terkelola yang dihentikan dapat memilih runtime terpasang menggunakan bukti terapan yang sama:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Basis data diinspeksi melalui lingkungan terkelola privat. Biner rollback asli tetap disematkan (pinned); kandidat yang dikoreksi harus mempertahankan pohon migrasi master dan node target secara lengkap. Persetujuan yang dipublikasikan, identitas basis data, urutan registri, checksum, dan riwayat divalidasi ulang. Inspeksi menggunakan sesi PostgreSQL baca-saja. Tidak ada DDL atau persetujuan baru yang tersirat. Persyaratan layanan terhenti normal dan tinjauan infrastruktur tetap berlaku. Format terpersisten lainnya, seperti cadangan tidak dikenal yang telah ditinjau, dapat secara independen melarang backend yang lebih lama meskipun skema SQL-nya kompatibel.

Setelah rollback tingkat aplikasi, skema aditif mungkin sudah di-commit.
Untuk kandidat yang dikoreksi dengan **definisi migrasi yang identik**, siapkan pengikatan
baru dari rencana yang dipertahankan dan telah diterapkan:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Persiapan memverifikasi runtime tersegel asli, identitas basis data, urutan
registri, isi migrasi, checksum, dan riwayat eksekusi lengkap. Langkah ini mempertahankan
baseline asli; checksum lawas yang tidak diketahui tetap tidak diketahui. Penerapan pengikatan
baru mengambil kunci migrasi yang sama dan tidak melakukan DDL ketika ekspansi yang
ditinjau sudah selesai. Rencana yang belum selesai harus dilanjutkan terlebih dahulu; migrasi
baru, riwayat yang berubah, atau runtime rollback asing akan ditolak. Rencana dan
tanda terima asli tetap tersedia untuk audit dan rollback.

Alur kerja ini saat ini mencakup ekspansi PostgreSQL master. Transisi SQLite node lokal, perubahan skema destruktif, perubahan urutan, dan suntingan pada isi migrasi yang telah dideploy memerlukan peluncuran terpisah. Tidak ada endpoint Console publik yang dapat mengeksekusi rencana skema atau artifak lokal.

## Memperbarui guardian {#updating-the-guardian}

`omnitron backend guardian` mengelola guardian secara independen dari pemilihan backend dan execution owner. Untuk layanan pengguna yang didukung dan layanan sistem Linux milik root yang memenuhi syarat, `omnitron backend guardian prepare` menyimpan sebuah rencana dan `omnitron backend guardian apply` menerapkannya atau melanjutkannya:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Berikan root runtime tersegel ke `guardian prepare`, bukan subdirektori `packages/0/dist`-nya. Direktori hasil kompilasi tersebut adalah input untuk `backend upgrade`; penginstal guardian me-resolve berkasnya sendiri dari manifes runtime. Rollback yang ditinjau menggunakan artifak yang tercatat untuk setiap peran ketika rilis ini berbeda.

Gunakan runtime manajemen yang menyediakan `--check`. Opsi ini membaca rencana yang telah disiapkan dan memeriksa ulang backend yang dipilih, owner, inventaris, operasi yang tertunda, unit native, dan batas penghentian Linux tanpa memulai transisi. Tinjau `phase: prepared` dan `checked: true` sebelum persetujuan. Rencana yang sudah selesai mengembalikan tanda terima sebelumnya dengan `checked: false`, yang bukan merupakan pemeriksaan kesiapan baru. Apply menjalankan pemeriksaan tersebut lagi di bawah lease instalasi.

Setelah meninjau bukti saat ini, terapkan rencana yang sama secara terpisah.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jika launcher yang terpasang berasal dari versi sebelum perintah ini ada, panggil executable `node` kandidat dan `packages/0/dist/cli/omnitron.js` secara langsung. Persiapan memverifikasi dan memasang runtime manajemen tersegel, mencatat berkas unit yang dimuat beserta identitas owner/aplikasi saat ini, dan menyimpan rencana privat. Tahap ini tidak menghentikan layanan. Catatan tersebut berisi konfigurasi supervisi asli dan unit untuk pemulihan; jangan mempublikasikan isinya.

Backend yang sedang melayani menyediakan jalur soket publiknya melalui layanan kontrol privat yang terautentikasi. Membaca konfigurasi ini tidak memerlukan sertifikat pemulihan. Dengan `backupHandoffProtocol: 1`, rencana juga mencatat secara persis percobaan pencadangan milik lokal yang boleh dibatalkan oleh transisi. Persiapan dan `--check` hanya menginspeksi operasi ini. Pemulihan (restore), hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap menjadi penghalang.

Apply meneruskan referensi yang telah ditinjau ke serah terima backend biasa. Sebelum mempersiapkan, dan sekali lagi terhadap checkpoint yang dibekukan sebelum memensiunkan guardian lama, transisi memvalidasi ulang artifak backend yang dipilih dan kontrak adopsi. Percobaan yang sudah selesai diamati tanpa pemutaran ulang (replay); percobaan aktif yang baru atau berubah memerlukan rencana baru. Setelah menguras (drain) pencadangan yang disetujui, backend memperoleh checkpoint ketatnya dan mencatat intent aktivasi. Baru setelah itu Omnitron menghentikan tugas OS native guardian, mengganti unit dan konfigurasi privatnya, serta memulai guardian baru. Rilis backend yang ada dipulihkan dengan epoch pengontrol baru. Proses owner dan aplikasi tetap berada di tugas terpisahnya. Permintaan CLI dan Console dijeda sementara kontrol backend dipulihkan.

Jika balasan persiapan hilang, rencana tetap berstatus `preparing` dengan `prepareBinding` SHA-256 yang dipersistensikan, yang mengikat ID rencana, hash runtime, PID, revisi pemilihan, grant pengontrol, dan digest konfigurasi (dihapus saat dibatalkan). Melanjutkan rencana yang sama harus mengamati tiket pengontrol aslinya dan binding yang cocok; proses ini tidak pernah mengulang persiapan yang tidak diakui atau menyimpulkan keberhasilan dari balasan yang hilang.

Pool dapat mendaur ulang worker sementara rencana menunggu peninjauan. Jika pemeriksaan read-only menolak inventaris yang berubah sebelum pemensiunan, siapkan rencana baru dan tinjau PID serta bukti inventaris barunya. Pertahankan tanda terima lama. Perubahan setelah transisi dimulai memerlukan inspeksi atas fase dan checkpoint aslinya.

Rencana ini dapat dilanjutkan: jalankan perintah `apply` yang sama setelah interupsi koordinator. Perintah ini menolak unit yang berubah, owner yang berbeda, inventaris aplikasi yang berubah, atau aktivasi yang bertentangan. Rencana yang sudah selesai mengembalikan tanda terima aslinya tanpa memulai proses lain; gunakan `omnitron backend status` untuk status saat ini. Untuk kembali ke guardian sebelumnya, siapkan rencana baru untuk runtime tersegelnya yang dipertahankan. Tidak ada migrasi basis data yang dilakukan, dan pemeriksaan kompatibilitas kandidat backend tetap berlaku.

Penggantian guardian mendukung layanan launchd/systemd pengguna dan layanan sistem Linux milik root dengan unit yang dimuat dan dapat dihentikan secara independen. Untuk cakupan sistem, persiapan memeriksa unit yang terpasang, executable-nya, propagasi penghentian, hook, dan drop-in. Apply memeriksa ulang properti ini dan mempertahankan akun, environment, serta direktori kerja unit. Siapkan dan tinjau rencana guardian terpisah untuk instalasi yang berasal dari sebelum serah terima armada berpagar (fenced fleet handoff). Pembaruan runtime execution owner tetap memerlukan jendela pemeliharaan aplikasi.

Di Linux, seluruh cgroup guardian harus hanya berisi guardian dan backend yang tercatat, tanpa turunan yang terisi. Penolakan melaporkan grup relatif dan PID yang diharapkan/diamati secara terpisah dari status grup yang dibekukan atau ambigu. Inspeksi kesehatan dapat memulai proses lain secara singkat di grup root. Selama persiapan, Omnitron dapat menunggu hingga 1,5 detik di antara inspeksi penuh ketika kedua proses asli hadir. Sistem memverifikasi masa hidup proses yang sama dan menerima rencana hanya setelah proses tambahan tersebut keluar. Jika penolakan berlanjut, inspeksi PID yang dilaporkan. Proses yang hilang, turunan yang terisi, atau status grup yang ambigu menyebabkan inspeksi gagal. Peninjauan dan apply segera memeriksa cakupan saat ini, termasuk pemeriksaan sebelum menghentikan unit.

Kernel mendefinisikan `cgroup.procs` sebagai himpunan proses yang tidak berurutan dan dapat mengulang PID selama pembacaan. Pembaca menormalkan pengurutan dan entri yang berulang sambil mempertahankan penolakan ketat terhadap proses tambahan atau yang hilang. Masa hidup proses, identitas executable, dan keanggotaan cgroup diperiksa secara independen dua kali; normalisasi tidak menghapuskan pemeriksaan tersebut. Lihat [antarmuka cgroup v2 Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor checkpoint pemulihan mencoba ulang snapshot yang sibuk satu kali setelah 250 ms. Hal ini menghindari pengambilan sampel berulang kali pada pengurasan metrik singkat di fase yang sama dari periode lima detik bersama. Owner yang sibuk tidak pernah disertifikasi: generasi pengontrol, operasi yang sedang berjalan, dan revisi kepemilikan harus tetap sepakat. Status sibuk yang persisten tetap berstatus `pending`, dan menghentikan monitor akan membatalkan percobaan ulang yang dijadwalkan.

## Batas shutdown owner {#owner-shutdown-boundaries}

Pembaruan owner adalah operasi pemeliharaan yang terpisah dari serah terima backend. Kuras (drain) aplikasi melalui layanan kontrol owner privat, verifikasi bahwa PID-nya telah keluar, minta shutdown owner secara halus (graceful), dan tunggu tanda terima bersih yang tahan lama (durable) sebelum membongkar (unload) atau mengganti layanan native. Timeout adalah transisi yang gagal; jangan memulai owner kedua atau melanjutkan ke host berikutnya.

Unit owner systemd baru menggunakan `SendSIGKILL=no` sambil mempertahankan cgroup dan `Restart=no`-nya. Timeout penghentian menyisakan proses yang belum terselesaikan untuk pemulihan eksplisit; hal itu tidak mengizinkan penghentian paksa (forced kill). Unit terpasang yang ada mempertahankan pengaturan lamanya hingga pembaruan unit yang ditinjau. launchd mempertahankan timeout OS terbatasnya: selesaikan shutdown halus privat sebelum membongkar tugasnya, alih-alih menetapkan timeout shutdown sistem yang tak terbatas.

Owner mencatat tahapan shutdown (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Kesalahan penghentian aplikasi tidak melewatkan upaya terminasi akhir process-manager. Setiap penghentian aplikasi, pengurasan manajer, terminasi, atau langkah persistensi yang gagal mencegah diterbitkannya tanda terima bersih; panggilan shutdown berulang mempertahankan hasil gagal tersebut. Masa hidup PID native dan grup proses yang kosong harus tetap diverifikasi secara independen. `stopAll` aplikasi publik membiarkan manajer tetap dapat digunakan; hanya owner/lifecycle yang melakukan shutdown terminalnya. Pertahankan tanda terima yang tidak bersih dan jurnal native. Pemulihan memerlukan bukti tentang masa hidup owner yang tercatat, inventaris aplikasi yang dihentikan, dan grup proses OS yang kosong; mengubah tanda terima saja tidak pernah menjadi bukti. Pertahankan bukti tersebut dan tanda terima asli saat mencatat rekonsiliasi eksplisit.

Rekonsiliasi crash eksplisit mendukung launchd di macOS dan layanan sistem systemd di Linux. CLI menyegel observasi native sebelum pengurasan (drain) yang disetujui secara terpisah, lalu memverifikasinya lagi sebelum menerbitkan pengakuan sekali pakai. Persiapan mengharuskan semua identitas owner sebelumnya yang tercatat terbukti telah hilang dan tidak ada soket owner yang aktif. Backend/guardian yang masih bertahan dan soketnya tetap berada di inventaris tersegel; keduanya tidak menghalangi persiapan rencana yang dapat ditinjau. Keduanya harus dihentikan, bersama dengan semua proses dan soket aplikasi yang tercatat, sebelum pengakuan. Persiapan tidak pernah mengizinkan pengurasan atau memulai owner baru. Owner pengganti memeriksa bukti yang sama di bawah kunci kernel deskriptor turunan (`lockf` di macOS, `flock` di Linux). Keluarnya helper membuat kunci tetap dipegang oleh Node; matinya proses akan melepaskannya tanpa penghapusan berkas kunci basi. Tanda terima tidak bersih yang asli tetap utuh, dan catatan konsumsi yang tahan lama mencegah pemutaran ulang lintas publikasi pengakuan yang terinterupsi.

Bukti macOS mengikat domain launchd dan UUID sesi boot, identitas kelahiran PID, turunan yang diamati, grup proses yang dipertahankan, serta soket Unix direktori eksekusi. Ini mencakup worker non-Node. Pagar host dan masa hidup proses berbagi `kern.bootsessionuuid` yang stabil; perubahan teks `kern.boottime` lama tidak pernah menjadi bukti reboot. Tanda terima lama yang kotor dipertahankan dan hanya dapat diikat ke UUID saat ini melalui rekonsiliasi tersegel yang eksplisit. Tanda terima shutdown lama yang bersih tetap valid untuk startup biasa; perakitan log mempertahankan penulis lama aktif yang tidak dapat dibandingkan. Kelahiran proses dikumpulkan dalam UTC melalui satu kontrak identitas bersama untuk pemulihan log, bukti owner native, dan koordinasi peluncuran. Identitas waktu lokal lama tetap ambigu selama PID-nya aktif; mengubah zona waktu pengamat tidak dapat membuktikan matinya proses atau melepaskan pagar pembaruan. Rencana pemulihan macOS baru menggunakan protokol 2, sehingga alat pemulihan sebelumnya menolaknya alih-alih salah menafsirkan identitas UTC. Gunakan alat pemulihan dan owner saat ini untuk rencana tersebut; owner lama memerlukan prosedur pemulihan yang kompatibel dan ditinjau secara terpisah. Jurnal peluncuran mempertahankan kolom kelahiran lama bernilai null di samping masa hidup kanonis sehingga backend yang lebih lama secara konservatif mempertahankan penulis aktif selama rollback. Tidak seperti cgroup Linux, grup proses tidak dapat mengungkap proses tidak tercatat yang melepaskan diri dan melakukan reparent sebelum observasi. Berikan kohor tercatat yang lengkap dan audit pengurasan secara independen; observasi native yang tidak lengkap akan menolak pemulihan. Pemulihan tidak pernah mengirim sinyal ke proses atau mengadopsi handle-nya. Lihat [prosedur pemulihan CLI](./cli.md#recover-after-an-execution-owner-crash).

## Mengubah perutean log owner {#changing-owner-log-routing}

Unit launchd yang dihasilkan oleh Omnitron saat ini mempertahankan stdout terstruktur bersama dengan stderr; systemd menggunakan jurnal native. Lihat [jurnal owner dan supervisor](./observability.md#owner-and-supervisor-journals) untuk jalur dan batas retensi. Unit launchd yang dihasilkan sebelumnya mungkin masih berisi `StandardOutPath=/dev/null`.

Untuk koreksi khusus logging, pertahankan runtime owner, executable Node, argumen, environment, dan kebijakan mulai ulang yang persis sama. Cadangkan unit yang terpasang dan ubah hanya tujuan stdout-nya. Siapkan rollback sebelum membongkar (unload) tugas: mengubah plist pada disk saja tidak memperbaiki stdout owner yang sedang berjalan. Hentikan backend dan owner secara halus (graceful), verifikasi tanda terima shutdown owner yang bersih, muat ulang tugas yang sudah diperbaiki, lalu pulihkan backend dan inventaris aplikasi yang persis sama. Konfirmasikan bahwa rekaman JSON baru dan stderr mencapai tujuan. Jika startup atau kesehatan aplikasi gagal, hentikan tugas kandidat secara halus dan muat ulang unit yang tersimpan dengan runtime tersemat (pinned) yang sama. Pertahankan basis data dan data eksperimen; jangan memulihkan snapshot basis data lama di atas penulisan baru. Shutdown owner yang tidak pasti memerlukan rekonsiliasi, bukan owner kedua secara otomatis.

## Klien RPC berumur panjang {#long-lived-rpc-clients}

Backend juga terhubung kembali ke pemilik eksekusi residen setelah soket privat terputus. Setiap koneksi memeriksa ulang kepemilikan dan izin soket, lalu memverifikasi identitas pemilik sebelum mengirimkan kursor peristiwa yang dipertahankan, konfirmasi (acknowledgment), atau mutasi. Pemilik yang berbeda tidak pernah diadopsi secara otomatis. Polling observasi menggunakan transport-nya sendiri dengan batas waktu permintaan empat detik; permintaan pemantauan yang lambat tidak dapat menumpuk poll yang terbengkalai atau mengganggu operasi aplikasi yang berjalan lama. Kegagalan konfirmasi memicu diagnostik terpisah dari kegagalan observasi. Keduanya terselesaikan setelah operasi yang bersangkutan berhasil.

Permintaan observasi yang bersamaan berbagi operasi tertunda yang sama. Mengaktifkan pemutaran ulang akan menunggu operasi tersebut selesai, termasuk persistensi dan konfirmasi, alih-alih langsung kembali hanya karena poll berkala sudah berjalan. Penulisan atau konfirmasi yang gagal tetap meninggalkan rekaman di jurnal pemilik dan memicu diagnostik pengiriman; selesainya suatu observasi saja bukan merupakan bukti pengiriman yang tahan lama (durable).

Klien yang dikembalikan oleh `createDaemonClient()` dan klien TCP armada terhubung kembali pada pemanggilan berikutnya setelah backend terputus. Handle layanan yang diperoleh melalui `client.service(name)` tetap dapat digunakan: setiap pemanggilan me-resolve layanan terhadap koneksi saat ini. Netron tetap menangani penemuan (discovery), serialisasi, properti jarak jauh, dan transport stream.

Pemanggilan `Netron.connect(address)` yang berulang atau bersamaan berbagi satu peer persisten pada instance tersebut. Penggantian eksplisit membatalkan jadwal koneksi ulang yang sudah usang. Principal yang terpisah atau koneksi yang dimiliki secara independen memerlukan instance Netron terpisah dengan ID unik.

Handshake transport biner memiliki masa aktif yang terbatas. Pemutusan koneksi langsung menolak koneksi yang belum selesai; menghentikan Netron membatalkan handshake yang tertunda serta timer koneksi ulang. Pemutusan koneksi yang datang terlambat dari koneksi sebelumnya tidak dapat menghapus peer pengganti dengan identitas yang sama.

Pemanggilan yang sudah terkirim saat koneksi gagal akan langsung ditolak dengan `TransportLostError`, beserta `pendingPacketId`-nya. Ini merupakan hasil yang tidak diketahui, bukan batas waktu permintaan (request timeout). **Pemanggilan ini tidak pernah diputar ulang secara otomatis:** respons yang tidak ada tidak membuktikan bahwa mutasi belum di-commit. Periksa ID operasi atau status saat ini sebelum memutuskan apakah akan mengirim ulang. Stream langsung dan referensi yang dimiliki oleh koneksi lama harus dibuka kembali oleh konsumernya.

Selama serah terima yang teratur, permintaan dan tugas baru menerima penolakan `SHUTTING_DOWN` secara eksplisit sementara pekerjaan yang sudah diterima diselesaikan. Pemutusan paksa tetap dapat membuat balasan tidak tersedia. Pengiriman log dan metrik yang dipersistensikan merupakan protokol terpisah: jurnal/outbox mempertahankan ID asli hingga commit basis data terkonfirmasi, sehingga konfirmasi yang hilang dapat diputar ulang dengan aman. Lihat [penangkapan, persistensi, dan pemutaran ulang](./observability.md#capture-persistence-and-replay). Pemanggilan RPC generik, stream langsung, dan handler peristiwa arbitrer tidak memperoleh pengiriman tahan lama dari penyambungan ulang transport.

Perbarui konsumer yang berjalan lama ke klien ini sebelum mengandalkan penggantian backend. Memperbarui backend tidak dapat menggantikan kode klien yang sudah dimuat di proses lain; konsumer lama yang masih menyimpan proxy layanan mentah memerlukan restart terkontrol secara terpisah dengan dependensi yang telah diperbarui. Sematkan (pin) dependensi tersebut secara terpisah dari backend, terutama untuk aplikasi yang memiliki pemeriksaan integritas runtime terdaftar.

## Probe soket berumur pendek {#short-lived-socket-probes}

Titan PM memeriksa file soket Unix lama sebelum mempertimbangkan penghapusannya. Koneksi aktif tetap terbuka hingga sapaan server pertama, EOF, atau batas waktu 250 ms; hanya `ECONNREFUSED` eksplisit pada jalur lama yang tidak memiliki pemilik yang mengizinkan penghapusan. Hal ini menghindari penutupan seketika sebelum aplikasi yang dipertahankan sempat mengirimkan sapaannya saat startup backend.

Netron juga membatalkan sapaan yang belum terkirim ketika koneksi ditutup dan mengamati hasil penulisannya. Penutupan pra-handshake yang memang diharapkan dicatat sebagai peristiwa debug; kegagalan penulisan pada koneksi yang terbuka merupakan galat dengan `connectionId`, transport, dan `phase: handshake`. Jangan menekan semua galat penulisan transport: RPC aplikasi yang gagal memerlukan penilaian pengirimannya sendiri.

## Operasi yang terganggu {#interrupted-operation}

Periksa galat dari perintah asli dan direktori eksekusi privat sebelum mengambil tindakan. Jangan pernah mencetak atau mempublikasikan isi checkpoint: isinya mencakup konfigurasi yang telah di-resolve dan variabel lingkungan.

| Status | Tindakan |
| --- | --- |
| Membutuhkan status baca-saja saat RPC publik mati | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` melaporkan fase, `previousAdoptionChecked`, dan `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared`, atau `unconfirmed`) tanpa mengubah status |
| Siap (`prepared`), backend asli belum berhenti | `omnitron backend abort /absolute/private/handoff-ID.json` melanjutkannya kembali |
| Backend sudah berhenti atau kandidat gagal; tidak ada backend yang aktif | `omnitron backend recover /absolute/private/handoff-ID.json` memulihkan artefak sebelumnya dengan epoch baru |
| Pengganti sudah siap, tetapi publikasi pemilihan terganggu | `backend recover` memvalidasi artefak, pemilik, epoch, dan inventarisnya, lalu mengonfirmasi proses yang sudah ada tersebut |
| Penahanan `prepared` pengguna macOS terkelola setelah sumber yang dipulihkan mempublikasikan `ready` lalu keluar | `omnitron --json backend recover --certified-source --check`, lalu `--review <sha256>` untuk mengarsipkan penahanan yang belum terkonfirmasi dan mengotorisasi kelanjutan rilis yang sama |
| Penanda backend milik proses aktif lain yang tidak terkait atau milik backend aktif asli | Pemulihan menolak pengambilalihan; periksa proses tersebut atau batalkan persiapan yang belum berhenti |
| Pemilik mati, inventaris berubah, atau checkpoint kedaluwarsa | Pemulihan otomatis ditolak; rekonsiliasi status aplikasi yang sebenarnya sebelum merencanakan pemeliharaan |
| Commit jurnal tidak pasti | Pemulihan membaca grant tahan lama sebelum menyiapkan epoch lain |

Checkpoint pemulihan menggambarkan penggantian tertentu, bukan cadangan status proyek yang diperbarui secara terus-menerus. Checkpoint tersebut tidak boleh diputar ulang setelah adanya perubahan konfigurasi atau aplikasi yang tidak terkait.

Untuk instalasi pengguna macOS terkelola di mana backend sebelumnya keluar sementara pemilik tetap berada dalam status `prepared`, pemulihan sumber tersiapkan memerlukan guardian pengganti yang mengiklankan `preparedSourceRecoveryProtocol: 1`. Penggantian guardian memverifikasi baik PID yang telah keluar maupun pengawasan launchd yang sudah dibongkar antara `bootout` dan `bootstrap`, serta mencatat `started` sebelum `bootstrap` sehingga melanjutkan langkah yang terganggu tidak pernah mengeluarkan panggilan `bootout` atau `bootstrap` ganda. Dalam penahanan tahan lama, guardian hanya membatalkan tiket asli yang belum di-commit secara tepat dan meminta satu tiket pengganti dengan `controllerId` yang tersimpan alih-alih mencoba ulang konfirmasi yang hilang.

Saat memverifikasi infrastruktur yang dipulihkan pada serah terima `preparedSource`, probe kesehatan Docker yang membeku karena batas waktu habis (`exitCode: -1`) hanya dapat digantikan oleh probe berikutnya yang lolos (`exitCode: 0`) untuk ID kontainer, `startedAt`, status berjalan/sehat, dan stempel waktu yang bergerak maju secara ketat yang identik. `omnitron backend installation --recovery` memisahkan pemeriksaan lingkungan dari pemeriksaan penulis (writer) dan melaporkan kategori `stateMismatch` secara tepat (`readiness`, `probe-identity`, `probe-time`, `state`, atau `missing`). Selama kelanjutan `--certified-source`, rotasi pool worker hanya diizinkan apabila keanggotaan aplikasi, generasi, pemantauan (watch), dan jumlah worker cocok serta adopsi infrastruktur native telah diverifikasi ulang.

## Diagnostik dan akses {#diagnostics-and-access}

`omnitron status --json` menyertakan `execution`; `omnitron backend status --json` melaporkan PID/identitas pemilik, epoch controller, fase, usia observasi, dan penghambat (blocker). Koneksi pemilik yang hilang membuat status aplikasi tidak diketahui. Backend tidak menyimpulkan bahwa aplikasi berhenti hanya dari kegagalan saluran kontrol. `execution.connection` melaporkan `connected`, `unavailable`, atau `owner-changed`, stempel waktu observasi terakhir yang berhasil, dan galat konkret. Observasi yang berusia lebih dari lima detik dianggap tidak tersedia bahkan sebelum permintaan yang gagal dikembalikan. `omnitron backend status` menggunakan endpoint status kontrol independen jika inventaris aplikasi tidak dapat dibaca. Console Settings → General menampilkan informasi koneksi yang sama dan PID guardian pengawasan independen; bilah statusnya melabeli jumlah aplikasi yang dipertahankan sebagai usang (stale) dan memeriksa keterjangkauan backend secara independen.

Ketika pemilik maupun backend sama-sama mengandung `df0cf685`, poll status rutin dan pemeriksaan serah terima saling bertukar identitas proses, kesehatan, dan kursor peristiwa. Permintaan untuk output terbaru suatu aplikasi membaca bagian akhirnya sesuai permintaan. Selama pembaruan bergulir (rolling upgrade), peer yang lebih lama tetap menggunakan inventaris penuh. Perintah `omnitron logs` biasa tetap membaca rekaman yang tertangkap, termasuk riwayat yang dipertahankan.

Buffer observasi langsung yang terbatas milik pemilik menyimpan 10.000 peristiwa. Buffer ini bukan arsip log yang tahan lama. Pasangan pemilik/backend yang telah diperbarui menangkap rekaman aplikasi lengkap dalam jurnal SQLite privat, lalu mengonfirmasi ID dan konten secara tepat hanya setelah commit basis data dan proyeksi file. `capture: legacy-owner` mengidentifikasi jalur volatil yang lebih lama, yang pesan log langsungnya dapat terpotong hingga 4.096 karakter; pembaruan backend saja tidak dapat memperbaikinya. Observasi langsung yang belum terkonfirmasi dapat diputar ulang setelah penggantian, dan luapan buffer (buffer overflow) tetap menjadi diagnostik yang terlihat. Gunakan [status ingesti](./observability.md#interpreting-diagnostics) dan tanda terima replikasi untuk menilai pengiriman tahan lama secara independen dari buffer langsung.

Peran viewer, operator, dan administrator manusia, ditambah identitas pengamat mesh eksplisit, dapat membaca status backend. Aktivasi artefak memerlukan soket Unix administrator lokal. Administrator HTTP tidak dapat memperoleh alamat kontrol privat tersebut. Netron menegakkan kebijakan metode untuk identitas pemanggil. CLI lokal menggunakan identitas administrator yang diotorisasi OS pada soket Unix. Console menggunakan akun yang masuk (signed-in) melalui HTTP dan WebSocket. Jalur artefak yang dapat dieksekusi hanya diterima melalui antarmuka administratif lokal.

Topologi aplikasi lokal tetap berada di pemilik. Transport backend publik terhubung kembali selama pembaruan. Konsumer eksternal langsung dari layanan aplikasi yang diekspos pada transport Netron daemon sebelumnya tidak secara otomatis diteruskan ke pemilik; validasi integrasi tersebut sebelum mengaktifkan eksekusi residen.

`OMNITRON_HOME=/absolute/instance` memilih direktori status daemon yang terisolasi untuk pengujian atau instance yang dikonfigurasi secara terpisah. Kontainer Console memiliki nama dan label kepemilikan khusus instance; instance default mempertahankan `omnitron-nginx`. Kontainer lama harus membuktikan kepemilikan melalui mount konfigurasinya sebelum dapat diganti atau dihentikan. Penghentian instance tanpa Console yang aktif tidak pernah menghapus kontainer Console. Jalur aplikasi dan infrastruktur stack tidak dipetakan ulang; listener dan konfigurasi infrastruktur yang berbeda tetap diperlukan. Jangan mengubah `HOME` shell untuk mengisolasi daemon.

## Memutakhirkan armada backend terkelola {#upgrade-a-fleet-of-managed-backends}

Sebuah pengendali mandiri dapat mendistribusikan dan mengaktifkan backend Omnitron pada hingga 128 server Linux jarak jauh terdaftar dengan supervisi systemd independen. Semua target harus memiliki kunci host SSH yang disematkan (pinned), pemilik eksekusi yang sehat, dan guardian yang mengiklankan `kernelHandoff@1`. Pengendali memperbarui server sesuai urutan yang diminta dan memverifikasi setiap serah terima sebelum menghubungi server berikutnya untuk aktivasi. Proses aplikasi tetap berada pada pemilik yang ada.

Perencanaan armada menjalankan `backend upgrade --check` biasa milik kandidat pada setiap node. Oleh karena itu, CLI, Console, dan pemutakhiran lokal menggunakan kontrak pemilik, cakupan basis data yang disahkan, serta aturan kompatibilitas migrasi yang sama. Worker mandiri memeriksa registri SQLite miliknya; pengendali atau worker terdaftar juga memeriksa registri PostgreSQL. Metadata checksum yang kompatibel memerlukan guardian yang dapat memverifikasinya. Perubahan skema aktual tetap memerlukan transisi basis data terpisah; armada tidak menerapkan migrasi atau melewati penolakan guardian. Supervisor memvalidasi ulang identitas kandidat dan identitas yang sedang berjalan saat menerapkan rencana yang telah ditinjau.

Untuk guardian yang lebih lama, kualifikasikan transisinya pada Linux native sebelum jendela pemeliharaan. Jalankan fixture repositori pada host native terisolasi atau gunakan alur kerja **Qualify a managed backend handoff** dengan commit penyaji dan kandidat lengkap serta versi Node target yang tepat. Publikasi GitHub dan npm tidak diperlukan untuk kualifikasi dari sumber lokal terverifikasi. Hasilnya harus mengidentifikasi artefak dan peran runtime yang tepat yang sedang diuji; pengujian berbasis kontainer saja tidak mengkualifikasi supervisi layanan native. Pengujian ini menjalankan aplikasi, mengganti guardian, memverifikasi identitas pemilik, serta menguji pembaruan dan rollback backend sambil memeriksa permintaan dan log aplikasi.
Skenario native lengkap memutakhirkan guardian terlebih dahulu, lalu memverifikasi penggantian dan rollback backend di bawah guardian tersebut, pemulihan crash, serta rollback guardian dengan koordinator yang terputus. Skenario `--backend-only` terpisah secara sengaja mempertahankan guardian asli dan hanya mengkualifikasi operasi yang lebih sempit tersebut.

Fixture native yang sama juga mengkualifikasi penggantian pemilik eksekusi dengan `--owner-roundtrip`. Pengujian ini memverifikasi bahwa jejak yang ditinjau hanya berisi aplikasi penghitung privatnya dan tidak ada kontainer yang dimiliki, lalu menggunakan penghentian stack terikat-digest biasa. Operasi yang sama bekerja dengan backend lama yang dipertahankan dan kandidat; fixture ini tidak mengkualifikasi ekstensi retensi infrastruktur terpisah. Pengujian ini mengonfirmasi pematian bersih pemilik lama, memilih kandidat melalui CLI publik, dan memulai ulang layanan OS pengujian yang unik. Stack harus tetap berhenti hingga ada perintah mulai eksplisit. Fixture mengulangi urutan tersebut untuk rollback, membandingkan jurnal migrasi yang ada secara persis, dan memeriksa bahwa setiap proses pengujian yang tercatat telah keluar. Jurnal produsen dibandingkan dengan baris log SQLite yang tahan lama di kedua perubahan pemilik: stempel waktu dan teks multibaris harus cocok, tanpa kehilangan atau duplikasi. Setiap layanan pemilik/guardian Linux privat dibatasi hingga 2 GiB memori, satu CPU, dan 128 tugas, termasuk turunannya.
Skenario ini memerlukan jeda aplikasi pada instalasi nyata; serah terima backend yang berhasil tidak mengkualifikasi penggantian pemilik.

Pemilik eksekusi, guardian, dan backend penyaji dapat menggunakan tiga runtime yang berbeda. Amati setiap peran secara independen dan kualifikasikan kombinasi yang tepat dengan `--initial-guardian` dan `--initial-backend`; keduanya menggunakan artefak pemilik secara default jika dihilangkan. Rollback memulihkan setiap peran asli. Misalnya, dari root repositori:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Untuk menguji stack pengembangan dan rilis aplikasi yang disematkan melalui penggantian pemilik yang sama, tambahkan `--application-sdk <installed-package>` dan `--application-sdk-commit <full-sha>` ke perintah tersebut. Ambil SHA dari rilis aplikasi yang ditinjau. Sebelum membuat layanan, fixture memverifikasi nama paket yang terpasang, stempel build bersih, dan commit. Hasilnya mencatat commit kerangka kerja aplikasi bersama commit pemilik eksekusi dan hash artefak. Hal ini mendukung SDK aplikasi yang dirilis secara independen dari pengendali.

Gunakan artefak sekali pakai tersegel yang dibangun untuk host dan versi Node persisnya. Fixture menggunakan data aplikasi privat serta pekerjaan launchd/systemd yang unik. Linux memerlukan izin untuk membuat layanan sistem terisolasinya. Kualifikasi GitHub native mencakup penggantian pemilik dan rollback dengan versi sebelumnya dan kandidat terpilih; pemilik penyaji dengan versi terpisah tetap perlu diperiksa kombinasi perannya yang tepat sebelum aktivasi.

Untuk proyek yang memerlukan pengendali MASTER, gunakan fixture yang sama dengan `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Ini adalah mode terpisah dari `--owner-roundtrip` dan `--backend-only`. Berkas JSON harus dimiliki, berupa berkas reguler, berizin 0600, dan berisi nilai `port` serta `httpPort` yang eksplisit. Siapkan basis data PostgreSQL loopback terpisah dan teruskan URL-nya sebagai `OMNITRON_DATABASE_URL`. Skenario mengekspor `managedMasterScenario(context)`, menggunakan `context.createClient()` untuk layanan publik, mendaftarkan PID anaknya dengan `context.track(...)`, dan mengembalikan `{ success: true }` hanya setelah asersinya lulus. Fixture umum memiliki siklus hidup dan pembersihan pemilik/guardian native; skenario tidak boleh meluncurkan daemon anonim lain atau menggandakan migrasi. Fixture basis data/penyimpanan eksternal tetap menjadi tanggung jawab pemanggil. `DOCKER_HOST` Unix eksplisit diteruskan ke runtime native dengan pemilih konteks/TLS Docker yang bersaing dibersihkan.

Berkas unit OS fixture dibuat secara eksklusif dan dilacak berdasarkan identitas, isi, dan izinnya. Rencana guardian yang diperiksa hanya mengotorisasi penggantian tepatnya; pembersihan menolak berkas yang disubstitusi. Hal ini melindungi layanan yang tidak terkait bahkan ketika penyiapan atau transisi terputus. Ini adalah alat kualifikasi terisolasi, bukan jalur aktivasi produksi alternatif.

Probe ketersediaan yang gagal mencatat fase transisinya, hasil dan durasi HTTP serta owner-RPC yang terpisah, identitas proses yang dikembalikan, dan penundaan event-loop pengamat. Periksa `availability-probe-failed` dalam keluaran eksekusi dan `probe-failures.jsonl` dalam direktori fixture yang dipertahankan. Aplikasi juga melaporkan penulisan lambat dari bukti log yang diharapkan oleh fixture. `availability-final` dan `availability-summary.json` yang dipertahankan tetap menyimpan jumlah probe meskipun fase berikutnya gagal. Koordinator yang terputus menyimpan stdout, stderr, dan galat terminalnya di `coordinator-result.json`; anggaran titik pemeriksaan 180 detiknya mencakup verifikasi artefak penuh. Kegagalan anak segera dilaporkan alih-alih dicoba ulang sebagai kesiapan. Batas waktu probe HTTP dan RPC tetap tidak berubah. Kegagalan ketersediaan tetap menolak kualifikasi meskipun transisi siklus hidup berhasil; retensi log lengkap adalah pemeriksaan terpisah.
Gunakan [prosedur transisi guardian](#updating-the-guardian) untuk instalasi satu kali. Serah terima armada dimulai hanya setelah guardian mendukung protokol tersebut. Runtime manajemen pertama harus dipasang melalui jalur native yang dikualifikasikan secara terpisah, alih-alih meminta guardian yang lebih lama melakukan serah terima armada yang tidak didukung.

### Memublikasikan batch ke pengendali {#publish-the-batch-to-the-controller}

Bangun dan kualifikasikan commit Git bersih yang sama untuk setiap arsitektur Linux yang berbeda dan versi Node yang tepat dalam armada. Impor direktori tersegel di bawah akun daemon pengendali. Pipeline rilis dapat melakukan langkah ini sekali per varian. Beberapa server dapat menggunakan kembali satu build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Katalog privat mencatat commit sumber, platform target dan versi Node, SHA-256 runtime, SHA-256 arsip terkompresi, dan jumlah byte. Impor berulang dari build yang sama aman dilakukan. Runtime yang berbeda untuk commit dan target yang sama memerlukan penyelesaian ketidaksesuaian build. Penerbit dapat menerima arsitektur asing tanpa mengeksekusi biner Node yang terkandung. Hanya penerbit lokal yang dapat memasok jalur sistem berkas.

Node penerima memvalidasi entri arsip sebelum ekstraksi dan memulihkan izin setiap berkas reguler yang tervalidasi sebelum memverifikasi hash runtime tersegel. Bit eksekusi tetap identik bahkan ketika layanan menggunakan `umask 077`; penerima tidak mengubah mask seluruh proses. Bit mode khusus, entri yang dapat ditulis grup/lainnya, tautan di luar struktur arsip yang tervalidasi, dan perubahan kepemilikan ditolak. Distribusi tidak mengubah runtime yang dipilih maupun memulai backend.

### Mendistribusikan, meninjau, dan mengaktifkan {#distribute-review-and-activate}

Untuk canary yang diikuti oleh produksi, ganti dengan commit 40 karakter dan nama node terdaftar yang sebenarnya. Tanpa argumen node, pengendali memilih semua node jarak jauh terdaftar sesuai urutan nama. Pengendali lokal memiliki prosedur serah terimanya sendiri.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Untuk batch terkualifikasi dalam jendela terjadwal, distribusi, kualifikasi, dan aktivasi dapat diminta dari satu perintah.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Dengan `--stage`, pengendali mencocokkan setiap runtime penyaji dengan varian katalog yang tepat, mentransfernya melalui koneksi SSH terdaftar, dan meminta instalasi penerima untuk memverifikasi serta menyimpannya. Penyiapan (staging) mempertahankan pilihan aktif. Hilangkan `--stage` untuk memeriksa build yang sudah terpasang melalui `omnitron backend install <runtime>`. Satu target yang terblokir mencegah aktivasi seluruh rencana. Rencana yang berhasil mencatat artefak rollback yang tepat, kandidat, revisi pilihan saat ini, PID backend, pemilik, dan inventaris aplikasi. Rencana tersebut juga mengikat digest konfigurasi efektif serta ID operasi dan revisi pencadangan yang tepat. CLI dan Console menampilkan izin pembatalan tersebut sebelum penerapan; arsip cadangan yang telah selesai tetap dipertahankan.

Di Console, buka **Nodes → Managed backend updates → Plan update**. Pilih commit katalog dan pilih server dalam urutan canary, atau pilih **All registered remote nodes** secara eksplisit. Pilihan kosong tidak mengotorisasi seluruh armada. Aktifkan **Stage from controller catalog** jika distribusi diperlukan. Tinjau hasil per server dan pilih **Apply reviewed plan**. `?rollout=<plan-id>` pada URL Nodes dan `fleet rollout status <plan-id>` merujuk pada operasi tersimpan yang sama. CLI dan Console menampilkan status batch keseluruhan dan hasil setiap target. Jika persiapan terblokir, periksa target yang terdampak di Console atau `data.targets[].reason` miliknya di `omnitron --json fleet rollout status <plan-id>`. Alasan tersebut menjelaskan pemeriksaan yang gagal. Misalnya, jika guardian melaporkan operasi sedang berlangsung, periksa operasi tersebut sebelum menyiapkan rencana baru. Tanda terima asli tetap tersedia di bawah ID-nya.

Panel bundel sumber ruang kerja lanjutan melaporkan operasi lawas yang terpisah.
Setelah setiap serah terima yang berhasil, pengendali memeriksa kesiapan aplikasi dan identitas pemilik lalu melanjutkan ke server berikutnya. Jika prosedur penerimaan Anda juga mengharuskan watermark replikasi untuk maju, transaksi publik untuk berhasil, atau operator untuk memeriksa hasilnya, gunakan satu rencana untuk canary. Selesaikan pemeriksaan tersebut sebelum mengirimkan rencana kedua untuk server yang tersisa. Sesi administratif dapat menyiapkan, memulai, dan merekonsiliasi peluncuran. Akses baca memungkinkan operator dan pemantau mengikuti perkembangan. Setiap operasi server memeriksa ulang wewenang administrator yang menginisiasi.

Rotasi pool yang sehat dapat mengubah PID atau digest inventaris setelah kualifikasi. Jika pengiriman (dispatch) belum dimulai, buat rencana baru dan tinjau identitas barunya. Simpan tanda terima asli untuk audit. Penolakan basi bukan bukti bahwa aktivasi terjadi atau rollback berjalan. Setelah pengiriman, periksa ID asli. Ikuti operasi yang masih berjalan dan rekonsiliasikan hasil yang tidak pasti sebelum membuat rencana lain.

Pemulihan otomatis mengikuti hibah pengendali penerus yang terbukti dan mempertahankan konfigurasi yang ditinjau. Daftar pembatalannya kosong: rollback tidak dapat membatalkan pencadangan yang dimulai setelah peninjauan awal. Upaya aktif baru harus selesai sebelum rollback dapat menguras (drain). Rencana historis tanpa penerimaan pencadangan yang ditinjau tetap dapat dibaca, tetapi tidak dapat diaktifkan; siapkan rencana baru untuk protokol saat ini.

### Balikkan simpul yang diterima {#reverse-an-accepted-node}

Balikkan target sehat yang berhasil diterima dengan ID rencana baru. Sebutkan tepat satu simpul dan gunakan commit sumber penuh sebelumnya. Runtime yang dipertahankannya sudah terpasang, jadi abaikan `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Periksa JSON sebelum menerapkan. Pastikan ada tepat satu target yang siap serta identitas owner dan PID tidak berubah. Nilai `previous` harus cocok dengan runtime yang diterima. Nilai `candidate` harus cocok dengan SHA-256 lengkap yang disimpan untuk simpul tersebut pada tanda terima maju. JSON menampilkan hash lengkap.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jika kesiapan menurun, hentikan pembaruan lebih lanjut dan periksa pemilihan, owner, serta inventaris. Rekonsiliasi tanda terima yang tidak pasti terlebih dahulu. Rekonsiliasi mengamati hasil tanpa membalikkannya. Rencana pembalikan yang ditolak memerlukan prosedur pemulihan berpagar yang ditinjau secara terpisah.

### Ikuti batch atau pulihkan handoff yang terputus {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Perencanaan mengembalikan ID sementara kualifikasi tetap berlangsung. Dengan `--apply`, CLI menunggu kualifikasi sebelum mengirimkan identitas yang ditinjau. Gunakan `--json` untuk otomatisasi dan `--request-id <uuid>` saat pemanggil memerlukan perencanaan yang idempoten. ID yang sama mengikat commit yang diminta, pemilihan simpul, dan pilihan staging. Menutup klien setelah pengiriman membiarkan pekerjaan yang diterima tetap berjalan di controller.

Saat aktivasi gagal, controller berhenti mengirimkan ke simpul berikutnya dan mencatat hasil yang diamati. Sebelum pengiriman, penolakan membiarkan incumbent tetap berada di tempatnya. Target `failed` dapat menggambarkan runtime asli, PID, dan revisi pemilihan yang tidak berubah. Target `rolled-back` memerlukan bukti aktivasi yang diikuti dengan pengembalian ke runtime sebelumnya yang disematkan. Sekadar melihat artefak sebelumnya tidak membuktikan adanya rollback.

Kandidat yang terkonfirmasi dengan kesiapan yang gagal dapat diserahkan kembali ketika guardian masih memverifikasi kepemilikan. Simpul yang sebelumnya berhasil mempertahankan versi yang telah diterimanya. Oleh karena itu, sebuah batch dapat berstatus `failed` sementara target sebelumnya berstatus `succeeded` dan target selanjutnya tidak pernah dikirim. CLI dan Console menyimpan hasil per target ini, termasuk hasil rekonsiliasi otoritatif saat pembacaan tindak lanjut tidak tersedia.

Tanda terima `uncertain` pasca-pengiriman memblokir peluncuran baru hingga rekonsiliasi memeriksa bukti langsung. Rekonsiliasi mengamati simpul tanpa memutar ulang handoff atau memperbaiki aplikasi yang tidak sehat. Jika identitas tidak dapat dibuktikan, operasi tetap tidak pasti. Setelah meninjau hasil terminal, buat rencana baru untuk simpul yang tersisa.

Klaster multi-controller terpilih memerlukan fencing di sisi penerima antar pemimpin; alur kerja ini menolak pengiriman dalam konfigurasi tersebut. Meningkatkan owner eksekusi, mengubah versi Node, atau menerapkan perubahan skema masing-masing memerlukan transisi yang dikualifikasikan secara terpisah. Kontainer Console lokal mengikuti prosedur publikasi controller-nya.

### Pelestarian berkas unit layanan {#service-unit-file-preservation}

Pemulihan Systemd mempertahankan pemilik dan bit izin berkas layanan yang ditinjau, termasuk di bawah umask proses yang restriktif. Proses ini menulis berkas reguler sementara yang eksklusif, melakukan flush, memeriksa ulang identitas dan konten aslinya, lalu mengganti berkas secara atomik dan melakukan flush pada direktorinya. Symlink di salah satu jalur atau perubahan bersamaan akan menolak penggantian alih-alih mengikuti tautan tersebut.
