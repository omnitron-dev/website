---
id: "id/omnitron/backend-handoff"
slug: "/id/docs/omnitron/backend-handoff"
title: "Penggantian backend"
description: "Mengganti control plane sementara resident owner mempertahankan proses aplikasi."
locale: "id"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f0c68dd51b8c6066"
---

# Penggantian backend {#backend-replacement}

Eksekusi residen memisahkan backend dari proses yang memiliki aplikasi. `omnitron backend upgrade` mengganti backend sementara resident owner tetap mempertahankan PID aplikasi, pool, rute topologi lokal, watcher, dan penangkapan log disk. Permintaan CLI dan Console dijeda selama penggantian lalu tersambung kembali setelahnya; ini bukan ketersediaan control plane tanpa gangguan.

Eksekusi residen bersifat opt-in pada POSIX. Fitur ini mendukung operasi tidak terkelola serta layanan OS terpisah untuk execution owner dan backend guardian. Tata letak layanan tunggal lawas ditolak: melepaskan proses anak (child) tidak membentuk kepemilikan layanan yang independen. Mengganti owner atau runtime Node-nya tetap memerlukan jendela pemeliharaan aplikasi.

Untuk pengenalan visual mengenai istilah owner, guardian, topologi node, dan Console,
mulailah dengan [panduan arsitektur](./architecture.md).

## Pilih mekanisme pembaruan {#choose-the-update-mechanism}

| Tujuan | Titik masuk | Batasan |
| --- | --- | --- |
| Memperbarui supervisi lokal, Console, dan stack yang tercatat | `runtime update prepare` / `apply` | Meninjau rencana lokal secara lengkap dan dapat memulai ulang aplikasi yang tercantum di dalamnya; lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates). |
| Mengganti resident backend lokal | `backend upgrade <sealed-dist>` melalui supervisor lokalnya | Mempertahankan owner dan proses aplikasi. Fleet tidak dapat memperbarui controller yang menginisiasinya. |
| Mengganti backend terkelola jarak jauh | `fleet rollout` atau Console **Nodes → Managed backend updates** | Menggunakan build tersegel dan satu tanda terima bersama yang persisten di seluruh CLI dan Console. |
| Melakukan bootstrap pada guardian independen versi lama | `backend guardian prepare` bawaan dan `apply` yang telah ditinjau | Jendela terpisah yang terkualifikasi sebelum menggunakan `kernelHandoff@1`. Mempertahankan backend dan owner yang dipilih. |
| Mengganti bundel workspace pada host yang terkopel | `fleet upgrade` atau Console **Advanced · workspace source bundle upgrades** | Menggunakan kontrak host/aplikasi lawas dan dapat memulai ulang aplikasi. Host yang disupervisi secara independen memerlukan jalur managed backend. |

Transisi pertama dari daemon terkopel ke owner independen tetap memerlukan
jendela pemeliharaan aplikasi. Baik rencana fleet maupun pembaruan guardian tidak
memindahkan kepemilikan aplikasi ke proses owner yang baru.

Untuk pembaruan runtime lokal, status kesehatan setiap aplikasi yang dicatat oleh
`prepare` tetap menjadi batas minimal penerimaan hingga `apply` dan penerimaan
akhir; verifikasi artefak runtime rollback berjalan tumpang tindih dengan
peninjauan SDK konsumen dan source-watch sehingga artefak yang dipertahankan tetap
terverifikasi tanpa membuat inspeksi berjalan serial. Pemeriksaan ulang yang
mendapati kesehatan lebih buruk akan menolak pembaruan sebelum admisi atau
perubahan proses terjadi dan membiarkan rencana yang ditinjau tetap utuh. Kesehatan
yang lebih baik saja tidak mengubah digest tinjauan. Pemeriksaan generasi,
konfigurasi, peran runtime, dan infrastruktur tetap berlaku; rotasi worker tetap
dapat membatalkan validitas generasi atau inventaris yang telah ditinjau.

Penerimaan akhir mencakup seluruh peran, kesiapan aplikasi, source watch,
peluncuran yang dipertahankan, Console, dan infrastruktur bawaan di bawah satu
tenggat observasi. Kesiapan startup sementara berbeda dari kepemilikan yang
berkonflik dan hasil yang tidak diketahui. Observasi yang kehabisan waktu atau
hilang akan mempertahankan tanda terima yang belum terkonfirmasi; gunakan
`runtime update reconcile <digest>` untuk menerima kandidat yang melayani dan telah
terobservasi sepenuhnya tanpa memulai ulang lagi. Lihat
[pembaruan runtime lokal](./cli.md#local-runtime-updates) untuk keputusan pemulihan
dan perintahnya.

Instalasi layanan bawaan selesai sebelum RPC backend siap. Selama observasi
startup yang ditinjau, `status` JSON melaporkan `DAEMON_UNAVAILABLE` serta status
ketidakhadiran terstruktur (`stopped`, `stale`, `silent`, atau `unknown`). Tiga
status pertama tetap tertunda dalam tenggat waktu bersama; kegagalan transpor yang
tidak diketahui dan identitas yang berkonflik menghentikan penerimaan. RPC yang
tidak tersedia tidak pernah dianggap sebagai keberhasilan atau izin untuk
menjalankan owner lain.

Pada `main` saat ini, cold startup mengelola pembuatan Console melalui layanan
siklus hidup yang sama dengan perintah CLI eksplisit. Rencana yang ditinjau memilih
Console target untuk pembaruan dan Console sebelumnya secara persis untuk
pemulihan, termasuk ketika backend pemulihan sementara memiliki versi yang berbeda.
Console yang sebelumnya dinonaktifkan tetap nonaktif. Pembaruan runtime
mengobservasi hasil ini alih-alih meluncurkan `webapp start` yang bersaing.
Handoff backend hangat mempertahankan Console yang sedang melayani. Ketika pemulihan
membutuhkan aset Console dari rilis yang berbeda, cold starter harus mengiklankan
`coldConsoleProtocol: 1`. Pemulihan memverifikasi kapabilitas tersebut dan artefak
Console yang dipertahankan sebelum menghentikan kandidat; starter versi lama yang
tidak didukung membiarkan tanda terima dan proses tetap tersedia untuk diinspeksi.

Pemulihan juga harus bekerja ketika backend tidak pernah mencapai kondisi siap.
`xec update local-stage` membangun dan menginstal CLI perbaikan tersegel tanpa
memilihnya atau memerlukan backend yang sedang melayani. CLI ini dapat memulihkan
tanda terima lama secara persis tanpa mengaktifkan runtime-nya sendiri. Pada
macOS, jalur pemulihan yang sempit secara independen memverifikasi owner kandidat
yang kosong, menganggur, dan tidak diklaim, guardian-nya, artefak yang dipilih,
serta bukti proses bawaan. Jalur ini mencatat owner yang dipensiunkan tersebut
sebelum menghentikan layanannya, lalu menggunakan pemulihan dari rencana asli.
Backend, aplikasi, worker, operasi tertunda, atau identitas proses yang tidak
diketahui yang masih aktif akan menolak jalur ini. Tanda terima tidak pernah
disunting secara manual, dan pemeriksaan pemulihan backend yang melayani secara
normal tetap berlaku.

Admisi pencadangan pembaruan lokal mengikuti tanda terima bawaan yang persisten di
seluruh penggantian dan pemulihan backend. Jadwal dilanjutkan setelah tanda terima
terminal disimpan secara persisten, tanpa notifikasi rilis terpisah. Operasi
pencadangan yang tidak diketahui tetap mempertahankan klaim sumber dayanya;
pembaruan runtime yang telah selesai tidak menyelesaikannya.

Pastikan alat pembaruan yang dijalankan mengimplementasikan kontrak ini dan
periksa peran runtime yang diobservasi secara independen; menyiapkan atau
menginstal artefak saja tidak mengaktifkannya.

## Kompatibilitas owner {#owner-compatibility}

Amplop RPC yang kompatibel tidak berarti perilaku siklus hidupnya juga kompatibel.
Backend tersegel mendeklarasikan kontrak owner yang dibutuhkannya; owner
mengiklankan kontrak yang diimplementasikannya. Kontrak `stackControl@1` saat ini
mencakup intensi stack yang persisten, pagar admisi, dan penghentian proses yang
terkonfirmasi. Penghentian stack dan admisi peluncuran mencakup prefiks stack
lengkap yang sama, termasuk aplikasi yang dipertahankan dengan nama bersarang
lawas. Watch dan pemulihan tidak dapat memulai ulang aplikasi semacam itu selama
stack induknya dipagari.

Kontrak owner opsional `executionScopes@1` menggunakan kembali mekanisme persisten
tersebut untuk `{ project, stack, application? }`. Operasi Netron privat
`inspectExecution`, `stopExecution`, dan `enableExecution` mengikat penghentian
aplikasi ke generasi peluncurannya dan revisi stack induknya. Pagar proses anak
bertahan melewati restart owner; mengaktifkan induknya tidak dapat menghapusnya.
Melanjutkan proses anak memerlukan revisi intensi yang terobservasi. Pemulihan
stack terinstal menolak proses anak yang dipagari secara terpisah sebelum
meluncurkan proses apa pun. Owner versi lama ditolak sebelum perubahan RPC atau
status pemulihan.

Kontrak ini adalah primitif owner. Operasi publik bernama `stop` tetap
mengendalikan eksekusi saat ini tanpa menyimpan pagar anak yang persisten ini;
operasi tersebut tidak boleh digunakan untuk menjanjikan eksklusi setelah pemulihan
boot. Tidak ada juga pemilih di Console atau CLI untuk mengalihkan satu aplikasi
antara working tree dan suatu rilis. Mengaktifkannya memerlukan transisi owner,
terlepas dari pembaruan backend. Sebelum menurunkan versi owner, rekonsiliasikan
pagar anak secara eksplisit: owner lawas tidak memahaminya.

Kontrak opsional `stoppedStackReconciliation@1` memungkinkan start stack lokal
eksplisit untuk merekonsiliasi graf aplikasi lengkap dari stack yang dihentikan,
baik sumbernya berupa rilis yang dipilih maupun konfigurasi pengembangan terdaftar.
Owner memvalidasi revisi induk saat ini, setiap generasi yang dipertahankan, dan
ketiadaan handle proses yang aktif. Kontrak ini mencabut source watch yang usang
dan hanya memensiunkan registrasi yang tidak ada dalam graf yang dipilih. Log,
arsip rilis, infrastruktur, dan stack lain tetap utuh. Penghentian dan rekonsiliasi
berbagi satu batas eksekusi yang sedang berjalan; start paralel tidak dapat
membuka kembali stack.

Controller melakukan commit atas pemilihan rilis SQLite yang ada di balik pagar
penghentian yang persisten. Penulisan yang gagal, balasan yang hilang, atau
kegagalan watcher membiarkan stack tetap dipagari untuk inspeksi dan percobaan
ulang atau rollback eksplisit. Boot/resume otomatis tidak pernah memensiunkan
registrasi yang dipertahankan. Kontrak ini bersifat opsional untuk handoff backend;
owner versi lama tetap mendukung keanggotaan stack yang tidak berubah dan menolak
perubahan graf sebelum controller mengubah pemilihan. Memperbarui owner itu
sendiri tetap memerlukan jendela pemeliharaan aplikasi. Lihat
[mengubah aplikasi stack lokal](./releases.md#changing-a-local-stacks-applications).

Jalankan **CLI kandidat** dengan `backend upgrade <sealed-dist> --check` sebelum
merencanakan aktivasi. Perintah ini memvalidasi identitas owner dan kontrak instans
yang dipilih sebelum mendelegasikan ke guardian atau mengosongkan backend.
Pemeriksaan dijalankan kembali sebelum menyiapkan handoff, dan kandidat secara
independen memverifikasi owner-nya sebelum mengambil alih kendali. Owner versi
lama tanpa deklarasi kapabilitas tidak dapat memenuhi persyaratan baru.
Ketidakcocokan versi juga ditolak; nomor versi yang lebih besar tidak diasumsikan
kompatibel ke belakang.

`backend status --json` mengekspos `execution.ownerCapabilities`. Bidang yang tidak
ada berarti backend tidak melaporkan kontrak-kontrak ini; objek kosong berarti
owner-nya tidak mengiklankan satu pun. `handoffSupported: true` mendeskripsikan
mekanisme transfer, bukan kompatibilitas dengan setiap backend di masa depan. Jika
kontrak yang dibutuhkan tidak ada, biarkan backend saat ini tetap berjalan dan
siapkan transisi owner yang terkontrol beserta inventaris aplikasi, anggaran
kesiapan, dan rollback. Jangan pernah memintas penolakan dengan mengganti berkas
yang aktif atau mengubah kapabilitas yang diiklankan.

Preflight kandidat memiliki tenggat waktu 30 detik. Kegagalan mempertahankan kode
`BACKEND_PREFLIGHT_*` terstruktur beserta hash runtime, PID anak, waktu berlalu,
fase muat terakhir yang dilaporkan, status keluar, dan stderr terbatas. JSON CLI
mempertahankan detail galat yang sama yang dikirimkan melalui Netron. Pesan
progres muat hanya bersifat diagnostik: admisi tetap memerlukan respons protokol
yang berhasil. Timeout dengan fase `not-reported` berarti tidak ada progres valid
yang diterima; hal ini tidak menetapkan penyebab tertentu ataupun membenarkan
aktivasi kandidat.

Pembaruan hangat memerlukan `backendHandoffReviewProtocol: 1` pada backend yang
melayani dan guardian-nya. `--check --json` mengembalikan admisi hanya-baca yang
berisi identitas controller, digest konfigurasi efektif, dan percobaan pencadangan
persis. Perintah ini dapat menginspeksi pencadangan milik sendiri yang diketahui
saat pemulihan berstatus `pending`; ia tidak menerbitkan sertifikat siap,
membatalkan pekerjaan, atau mengotorisasi pemensiunan. Hasil yang tidak diketahui,
pemulihan, dan operasi asing tetap memblokir peninjauan.

`backend upgrade` yang berdiri sendiri adalah operasi langsung: ia memperoleh
admisi baru pada pemanggilan tersebut. `--check` yang terpisah merupakan inspeksi,
bukan persetujuan yang tersimpan. Rencana fleet dan local-sync mempertahankan admisi
yang telah ditinjau di seluruh pemanggilan.

Penerapan admisi menggunakan pemeriksaan revisi compare-and-set pada jurnal
operasi pencadangan. Percobaan yang telah ditinjau dan selesai diobservasi tanpa
pemutaran ulang. Percobaan baru atau revisi aktif yang berubah memerlukan rencana
baru. Setelah pengosongan, controller membekukan checkpoint-nya dan membandingkan
registri, definisi efektif, deklarasi infrastruktur teresolusi dan ID bawaan,
lingkungan eksekusi, izin owner, serta inventaris aplikasi dengan tinjauan.
Kandidat memeriksa infrastruktur bawaan terhadap checkpoint beku tersebut secara
persis sebelum pemensiunan. Pengakuan prepare yang hilang tidak dicoba ulang:
periksa tiket asli dan checkpoint sebelum melanjutkan.

## Transisi pertama {#first-transition}

Jalankan `omnitron backend status --json` sebelum merencanakan pembaruan. `mode: coupled` berarti backend secara langsung memiliki worker-nya. Fork dan thread yang sedang aktif tersebut tidak dapat dipindahkan ke parent lain tanpa mengubah siklus hidupnya. **Transisi pertama memerlukan satu kali restart aplikasi yang terkendali.** Perintah upgrade menolak daemon lama sebelum melakukan drain atau menghentikan apa pun.

Selama jendela pemeliharaan yang disetujui, pertahankan konfigurasi saat ini, registrasi proyek, inventaris yang sedang berjalan, dan build sebelumnya. Gabungkan konfigurasi berikut ke dalam konfigurasi daemon yang sudah ada; jangan mengganti pengaturan autentikasi atau aksesnya:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Direktori tersebut harus dimiliki oleh pengguna daemon, memiliki mode `0700`, dan cukup pendek untuk jalur Unix socket (socket terpanjang yang dihasilkan harus muat dalam 100 byte). Checkpoint dan socket menggunakan mode `0600`. Konfigurasi harus dapat diserialisasi; hook yang dapat dieksekusi ditempatkan di modul bootstrap aplikasi.

Mulailah dari artefak backend yang disegel dan verifikasi kesehatan aplikasi, kesiapan, PID anak, keanggotaan pool, serta integritas runtime yang terdaftar. Worker bootstrap aplikasi menggunakan adaptor Omnitron dan instans Titan yang terpasang pada aplikasi tersebut, menjaga identitas DI secara independen dari pohon dependensi backend (entri modul kelas juga menerima konstruktor `RootModule` persis yang dimuat pada `afterCreate(app, RootModule)`, dan owner tepercaya memasang eksekutor penyimpanan single-claim khusus melalui `@omnitron-dev/omnitron/storage-bootstrap`). Adaptor yang tidak kompatibel atau tidak ada ditolak dengan galat eksplisit.

## Build dan penyegelan {#build-and-seal}

Lakukan build dan pengujian di checkout terpisah atau direktori staging. Jangan pernah membangun ulang dependensi di bawah aplikasi yang sedang aktif. Pohon sumber harus bersih dan backend harus berisi `BUILD.json` yang valid.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Freezer menyalin closure dependensi runtime yang terpasang dan executable Node saat ini ke dalam pohon baru yang dimiliki oleh akun instans (menyalin paket bernomor dengan konkurensi 4-arah sambil mempertahankan biner Node 22 dan menolak penggabungan ke direktori root yang sudah ada), menulis ulang tautan paket di dalam artefak, dan mencatat hash berkas ke dalam `RUNTIME.json`. Freezer tidak menjalankan skrip instalasi, pembaruan paket, atau operasi jaringan. Argumen opsional `package=compiled-package-directory` memilih paket workspace yang dibangun secara eksplisit; versinya harus cocok dengan graf yang terpasang. Simpan artefak tersegel saat ini untuk rollback. Jika paket menyertakan Console, keluaran lengkapnya harus ada di `webapp/dist/index.html`; direktori `webapp` yang tidak lengkap akan ditolak. Paket headless tidak menyertakan direktori tersebut. Sertakan frontend sebelum penyegelan alih-alih memodifikasi artefak yang sudah terpasang.

Gunakan executable Node dan CLI milik artefak saat memulai rilis tersebut:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalasi permanen dan cold start {#permanent-installation-and-cold-start}

`backend upgrade` memasang baik kandidat maupun rollback ke dalam penyimpanan permanen instans sebelum melakukan drain pada backend. Setiap direktori dialamatkan menggunakan SHA-256 lengkapnya di bawah `$OMNITRON_HOME/runtime/releases/`. Penyalinan tidak pernah memindahkan atau menulis ulang rilis yang sedang berjalan. Executable Node, backend, dan closure dependensi yang disalin divalidasi ulang sebelum publikasi dan eksekusi; direktori yang sudah ada dengan isi berbeda akan ditolak.

Pemilih startup disimpan secara transaksional di `runtime/state.db`, menggunakan penyimpanan status daemon yang sudah ada dengan durabilitas SQLite penuh. Pemilih ini mencatat rilis saat ini, rilis sebelumnya, revisi pemilih, dan rilis launcher yang disematkan secara terpisah. Lease instalasi eksklusif mencegah upgrader atau pemilih berjalan bersamaan; lease dari installer yang sudah mati dapat dipulihkan. Cold startup berbagi lease tersebut hingga daemon selesai diinisialisasi, sehingga menutup celah race condition antara pemilihan versi dan berkas PID.

Setelah upgrade pertama berhasil, gunakan titik masuk stabil berikut:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Untuk `OMNITRON_HOME` yang berbeda, launcher berada di direktori `runtime/bin` milik instans tersebut dan mempertahankan jalur instansnya. Launcher mengikuti rilis yang dipilih dan menggunakan Node milik rilis itu sendiri. Jalur startup detached dan foreground normal juga mematuhi pemilih tersebut. Artefak terpilih yang hilang, dimodifikasi, atau tidak kompatibel merupakan galat, bukan fallback implisit ke checkout sumber.

Startup foreground melepaskan lease instalasi setelah inisialisasi sambil tetap menjaga proses daemon berjalan. Launcher yang meneruskan eksekusi ke runtime terpilih akan menunggu proses tersebut dan mempertahankan status keluarannya. Kualifikasi CLI native mencakup startup detached, startup foreground terpasang, dan penerusan dari runtime lain, termasuk shutdown RPC serta pemanggilan berulang terhadap daemon yang sudah berjalan.

Untuk menyiapkan instalasi saat backend dan execution owner sedang dihentikan:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` hanya menyalin dan memverifikasi. `select` menolak backend atau owner yang sedang berjalan, aktivasi yang belum selesai, serta transisi migrasi yang tidak kompatibel. Gunakan `upgrade` untuk instalasi residen yang sedang berjalan. Memilih rilis tidak memutar ulang checkpoint handoff lama: cold start normal membaca registri proyek dan konfigurasi saat ini. Owner yang masih hidup dengan aplikasi yang ada tetap memerlukan pemulihan tervalidasi, bukan rekonsiliasi startup.

Niat aktivasi bersifat tahan lama sebelum penonaktifan; pemilih hanya melakukan commit setelah pemeriksaan kesiapan publik dan identitas aplikasi lulus. Jika koordinator mati atau publikasi gagal, aktivasi yang belum selesai akan memblokir cold startup. `backend recover` dapat memverifikasi dan mengonfirmasi penerus yang sudah siap tanpa meluncurkan pengendali kedua; jika tidak, perintah tersebut memulihkan rollback terverifikasi setelah membuktikan bahwa backend tidak ada dan inventaris owner tidak berubah. Diagnostik administratif dan pemulihan tetap dapat diakses melalui launcher stabil selama kondisi ini. Setelah aktivasi berhasil, rilis manajemen yang terbukti menjadi bootstrap pemulihan; kandidat yang gagal tidak dapat menggantikannya. Rollback lama di kemudian hari tetap mempertahankan rilis manajemen yang mampu tersebut.

`execution/active-backend.json` tetap menjadi tanda terima diagnostik. Basis data instalasi berfungsi sebagai pemilih startup. Tidak ada penghapusan rilis otomatis: pertahankan rilis terpilih, rilis rollback, rilis launcher, serta setiap artefak yang masih digunakan oleh owner atau aplikasi. Secara khusus, memasang backend permanen tidak memindahkan owner yang sudah berjalan dari artefak asalnya.

## Mengganti backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` memvalidasi artefak kandidat dan artefak rollback tanpa menguras (*draining*) permintaan. Setiap kali infrastruktur yang dipertahankan tersedia (termasuk generasi gateway checkout proyek yang dipertahankan), penggantian memverifikasi adopsi kandidat **dan** rollback sebelum mendelegasikan ke guardian yang ada dan sekali lagi terhadap checkpoint yang dibekukan sebelum penonaktifan (*retirement*), serta membedakan penolakan kontainer vs. peer melalui kode masalah bertipe (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Selama penerimaan pasca-mulai pada alokasi yang sedang berjalan yang tidak berubah dan sepenuhnya cocok, `probe-pending` (probe native yang usang atau gagal pada generasi yang masih sehat) menunda penerimaan dalam batas waktu observasi alih-alih langsung gagal. `omnitron backend select <sha256> --check` juga mendukung `--check-return <selected-sha256>` (tidak kompatibel dengan `--schema-plan`) untuk memverifikasi runtime deployment dan pengembalian, migrasi dua arah, serta pratinjau infrastruktur *cold-start* langsung dalam satu inspeksi baca-saja (`returnCheck`), dan melaporkan `directPairRestartProtocol: 1` ketika penggantian A→C dingin langsung didukung serta `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) untuk aplikasi yang dikelola controller layanan pengguna yang memerlukan pengiriman baru atau inspeksi tanda terima sebelum pergantian pemilik. `omnitron --json backend install` melaporkan `receiverRetentionProtocol: 1` pada instalasi penerima administratif dan memancarkan `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) ketika pemeriksaan cadangan pra-salin menolak sebelum menyalin. Aktivasi mengulang validasi sebelum penonaktifan. File migrasi basis data yang berubah ditolak secara default. Ekspansi skema master yang kompatibel memerlukan rencana terpisah yang tepat seperti yang dijelaskan di bawah ini. Penggantian juga memeriksa jurnal migrasi yang ada melalui runner Kysera bersama milik Omnitron sebelum membuka ingress publik. Migrasi yang tertunda, berubah, atau tidak dikenal dan belum disetujui akan menolak kesiapan (*readiness*); pemeriksaan ini tidak pernah membuat riwayat atau menerapkan migrasi. Catatan lama tanpa checksum tetap secara eksplisit tidak terverifikasi oleh `omnitron migrate verify --daemon`. Menerapkan migrasi secara terpisah tidak melewati pemeriksaan kompatibilitas artefak.

Penggantian berlangsung melalui batasan-batasan berikut:

1. Tolak sesi SSH aktif, transfer file, pipeline, dan build rilis. Kuras panggilan RPC yang sudah diterima, operasi properti, tugas Netron, dan rekonsiliasi infrastruktur hingga balasannya selesai.
2. Verifikasi dan instal artefak kandidat/rollback; validasi identitas dan spesifikasi kontainer native. Tangkap kepemilikan proyek, backoff percobaan ulang, konfigurasi pemantauan, dan identitas aplikasi dalam sebuah checkpoint privat.
3. Jeda polling metrik dan evaluasi peringatan (*alert*). Selesaikan pengumpulan sampel anak yang diminta dan simpan batch yang diterima. Tunggu hingga pekerjaan peringatan yang sedang berjalan selesai. Setelah langkah-langkah ini berhasil, catat hibah (*grant*) controller baru sebelum mengizinkan mutasi pertamanya. Pemilik memeriksa epoch pada penulisan dan pengakuan (*acknowledgement*).
4. Nonaktifkan hanya layanan backend. Pemilik tetap menjalankan aplikasi dan menangkap log.
5. Mulai kandidat dan adopsi infrastruktur yang ada. Buka RPC publik dan lanjutkan polling metrik setelah kandidat siap.
6. Verifikasi kesiapan publik, identitas pemilik, epoch, PID aplikasi, waktu mulai, dan jumlah restart. Baru setelah itu selesaikan penonaktifan.

**Jika handoff kehabisan waktu sebelum penonaktifan.** Backend yang melayani melanjutkan polling. Periksa `omnitron --json backend installation` untuk aktivasi yang belum selesai dan `omnitron --json status` untuk generasi pemilik dan aplikasi. `omnitron --json metrics` menampilkan penulisan terakhir yang di-commit, sampel yang diantrekan, dan jumlah yang dibuang dalam proses ini.

Backend yang melayani yang dibangun dari `0f4b697b` atau turunannya melaporkan apa yang sedang ditunggunya pada batas waktu 30 detik. Misalnya, `child metric sampling` mengidentifikasi penarikan (*pull*) yang masih tertunda, `metric storage flush` mengidentifikasi persistensi, dan `writing the firing delivery receipt` mengidentifikasi penulisan basis data setelah peringatan dikirim. `pendingSamples` dan `writing` menunjukkan antrean metrik pada saat itu. Persistensi metrik dapat selesai sementara notifikasi masih dikirimkan. Build yang lebih lama melaporkan satu batas waktu metrik tunggal untuk semua penantian ini.

Sebuah pool dapat mengganti worker setelah handoff berdasarkan kebijakan daur ulang (*recycling*) normalnya. Bandingkan inventaris yang ditangkap pada waktu transfer terlebih dahulu. Untuk perubahan PID berikutnya, cocokkan ID worker di log pemilik dengan alasan daur ulangnya (misalnya, `max_lifetime`) dan kode keluarnya (*exit code*).

Kandidat yang gagal akan dihentikan dan artefak sebelumnya dimulai di bawah epoch baru. Rollback tidak menggunakan ulang hibah lama. Kegagalan untuk membuktikan identitas atau pelestarian inventaris menghentikan pemulihan otomatis daripada menebak proses mana yang harus dihentikan atau diluncurkan ulang.

Layanan yang gagal sebelum membuat kontainer dapat mentransfer status gagalnya ketika inspeksi Docker native mengonfirmasi bahwa kontainer tersebut tidak ada. Checkpoint mengikat ketiadaan tersebut secara terpisah dari layanan yang diinginkan beserta kesalahannya; kandidat memverifikasinya lagi dan mempertahankan kegagalan tersebut. Daemon Docker yang tidak tersedia bukanlah bukti ketiadaan. Kontainer yang sebelumnya teramati tetapi hilang, identitas/spesifikasi kontainer yang berubah, atau checkpoint lama tanpa bukti ini tetap menolak transfer. Handoff tidak memperbaiki infrastruktur atau mengubah layanan yang gagal menjadi sehat.

### Memverifikasi tanda terima mount sebelumnya {#historical-mounts}

Beberapa backend lama mencatat mount dalam urutan yang dikembalikan oleh Docker. Selama handoff, kandidat memeriksa setiap kontainer yang dipertahankan satu kali. Jika perbandingan kanonisnya berbeda, kandidat dapat membandingkan tanda terima lengkap sebelumnya dengan observasi yang sama dalam urutan aslinya. Kandidat tidak dapat mencampur format perbandingan antar layanan atau mencoba pengurutan alternatif.

Setelah cocok, monitor menggunakan perbandingan kanonis. Monitor mempertahankan persetujuan awal untuk pemulihan dan memeriksa sumber daya lagi saat kembali. Jika bukti yang diperlukan hilang, handoff berhenti. File gateway yang berubah memerlukan [pembaruan konfigurasi yang telah ditinjau](./releases.md#prepare-gateway) secara terpisah. Kontainer yang berjalan saja tidak dapat membuktikan konfigurasi mana yang dimuat oleh worker-nya.

## Pemulihan setelah crash backend {#recovery-after-a-backend-crash}

Backend residen yang tersegel (*sealed*) memelihara jurnal pemulihan privat di samping soket pemilik, di `execution/recovery.db`. Jurnal ini menggunakan ulang penyimpanan SQLite daemon dengan `synchronous=FULL`. Sebelum mengubah pembukuan kepemilikan, backend secara tahan lama membatalkan validitas sertifikat sebelumnya; penulisan yang gagal menolak mutasi tersebut. Snapshot terakhir tetap tersedia secara privat untuk diagnosis tetapi tidak pernah diterima sebagai sertifikat pemulihan saat ini.

Setiap lima detik, backend yang tenang membaca pemilik, registri proyek, dan pembukuan infrastrukturnya tanpa menguras ingress, melakukan provisi kontainer, atau menjeda aplikasi. Backend hanya menerbitkan generasi yang stabil tanpa mutasi eksekusi atau operasi siklus hidup yang belum selesai. Sesi SSH aktif, transfer, pipeline, dan build mencegah sertifikasi. Snapshot yang tidak berubah tidak ditulis ulang. `execution.recovery` melaporkan `pending`, `ready`, atau `unavailable` beserta alasannya; operasi yang tertunda bukanlah kegagalan kesehatan aplikasi.

Jalankan `omnitron backend recover` tanpa checkpoint untuk memulihkan backend yang mengalami crash dari sertifikatnya saat ini. Perintah ini menolak controller yang masih hidup, aktivasi yang belum selesai, artefak terpilih yang tidak terverifikasi atau berbeda, registri proyek yang berubah secara eksternal, hibah pemilik/controller yang berubah, atau perbedaan apa pun dalam inventaris aplikasi yang tercatat. Adopsi infrastruktur memeriksa spesifikasi kontainer aktual sebelum kesiapan publik. Pemulihan memperoleh hibah berpagar (*fenced grant*) yang baru dan menggunakan jalur penggantian tervalidasi yang sama seperti pembaruan terencana; pemulihan tidak pernah memutar ulang startup aplikasi atau migrasi.

Crash selama mutasi dapat membuat pemulihan tidak tersertifikasi. Inventaris proses yang berubah, termasuk restart aplikasi setelah sertifikat diterbitkan, juga memerlukan rekonsiliasi alih-alih adopsi otomatis. Gunakan alasan yang dilaporkan dan jurnal privat untuk menyelidiki; jangan hentikan pemilik yang masih hidup agar pemeriksaan lolos. Jika pemulihan itu sendiri terganggu setelah menyiapkan hibahnya, instalasi runtime mencatat checkpoint handoff eksplisit untuk `omnitron backend recover /absolute/private/handoff-ID.json`.

Kontrol pemulihan dan peningkatan (*upgrade*) terarah tambahan:

- **Rollback kandidat tersertifikasi:** jika backend kandidat sudah menerbitkan sertifikat pemulihannya sendiri sebelum pemeriksaan inventaris akhir gagal, pratinjau dan terapkan rollback dengan `omnitron backend recover <checkpoint> --certified-candidate --check` dan `--review <sha256>`.
- **Pemulihan status saat ini dingin (*cold current-state recovery*):** setelah penulis (*writer*) yang telah ditinjau keluar di bawah penahanan `unconfirmed`, periksa `omnitron backend installation --recovery` (`userServiceBinding`) dan tinjau pemulihan dengan `omnitron backend recover --current-state --check` diikuti oleh `--review <digest>`.
- **Checkpoint guardian & peningkatan pra-periksa:** siapkan penggantian guardian dari checkpoint pemulihan yang ada dengan `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`, atau jalankan peningkatan yang terikat pada file pemeriksaan tersimpan dengan `omnitron backend upgrade <dist> --from-check <file>`.
- **Pelaporan progres, revalidasi & sinkronisasi lokal otomatis:** atur `OMNITRON_UPDATE_PROGRESS=1` untuk mengalirkan event progres yang dipisahkan baris baru pada stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan lokal yang tidak berubah, gunakan `pnpm exec xec update local-auto --status` dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (menunggu hingga 60 detik di setiap sisi untuk sertifikat pemulihan `pending` sementara dengan `code: 'execution-busy'` selama penghentian/startup; menggunakan ulang runtime terinstal yang terverifikasi dan rencana yang disiapkan yang cocok dari `--dry-run` sebelumnya, memverifikasi setiap handoff `stack-reattest` (`scopedReview`) yang diterima secara terpisah untuk commit konsumen bersih yang berubah melalui `omnitron --json sdk status --project-dir <root> --stack <stack>` sebelum persiapan dan sekali lagi sebelum aktivasi, membangun controller secara inkremental melalui Turbo sambil me-resolve verifikator controller dari paketnya sendiri, menghormati `OMNITRON_DEV_BUILD_ENV` untuk variabel lingkungan kompiler yang secara eksplisit diizinkan dalam allowlist, dan setelah penerimaan menyerahkan pembersihan ke worker latar belakang terpisah yang dicatat dalam `runtime/accepted-cleanup.json` sambil melepaskan referensi peran yang usang di `runtime/local-updates/` hanya di seluruh rantai handoff pemilik yang diterima tanpa putus, melaporkan alasan retensi terstruktur di bawah `policy` / `reasons` dan menonaktifkan referensi Console yang telah digantikan setelah verifikasi), `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>` (`stack revalidate --checkout-restart`) saat menjembatani backend lokal sebelumnya yang mendahului pemulihan restart gateway checkout, atau `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` untuk peningkatan host (termasuk handoff residen manajer pengguna Linux `kind: 'user'` yang disiapkan dengan `xec host-operator --user-pair`, di mana `verifyManagedBoot` membuktikan ulang tanda terima terinstal, executable, infrastruktur, dan pohon rilis di seluruh restart residen; setelah pembaruan dingin cakupan sistem atau pengguna Linux yang terkonfirmasi, controller secara otomatis mengirimkan sewa (*lease*) retensi terpisah untuk menonaktifkan runtime yang telah digantikan setelah memverifikasi keempat penyimpanan SQLite lokal dan mengaudit `node.runtime.retention`).
- **Kompatibilitas rollback Studio dan Flows:** sebelum melakukan rollback controller ke rilis tersegel yang lebih lama, periksa `shared/controller-journal-formats.json` (`studioProviders: 1`) dan kuras atau pagari (*fence*) giliran tim Studio yang aktif, sesi adaptor konkuren, dan transfer flow peer; controller yang lebih lama yang mendahului suatu format jurnal tidak dapat membuka kembali catatan ruang atau transfer flow yang lebih baru dengan aman.

Jurnal itu sendiri tidak menginstal supervisor OS atau menjanjikan pemulihan dari kegagalan pemilik/host. Mode tak terkelola (*unmanaged*) tetap memerlukan operator atau controller eksternal untuk memanggil pemulihan setelah membuktikan bahwa backend telah mati.

## Supervisi OS independen {#independent-os-supervision}

Dengan `executionHost.enabled`, `omnitron service install --prepare` menulis rencana yang dapat ditinjau di bawah `runtime/supervision-plan` tanpa menghentikan proses atau memuat layanan OS. Rencana tersebut berisi konfigurasi runtime privat dan kedua definisi layanan. Untuk backend yang masih hidup, persiapan memerlukan sertifikat pemulihannya saat ini dan mengambil environment dari proses tersebut. Perintah ini menunggu hingga 15 detik untuk sertifikat yang tertunda, sembari melepaskan lease instalasi di antara percobaan agar penerbit dapat melanjutkan progres. Setiap percobaan mengulang pemeriksaan admisi; sertifikat harus cocok dengan PID backend saat ini maupun runtime yang dipilih. Waktu tunggu yang habis melaporkan penolakan konkret dan tidak menerbitkan rencana parsial. Penungguan ini tidak pernah menghentikan proses atau melewati validasi pemulihan. Instalasi mempertahankan environment yang telah disiapkan selama jeda tersebut alih-alih menggantinya dengan nilai dari shell yang menjalankan instalasi. Owner aktif yang tidak terkelola tidak dapat mengubah kepemilikan layanan OS secara langsung di tempat: selesaikan shutdown awal yang terkontrol sebelum `omnitron service install`. Instalasi menolak backend atau owner yang sedang berjalan alih-alih menghentikannya secara implisit.

Rencana default mengunci kedua peran ke runtime yang dipilih. Untuk menyiapkan
owner terinstal yang berbeda, gunakan `omnitron service install --prepare --owner-runtime <sha256>`.
Pemverifikasi artifak biasa memeriksa byte tersegel, kompatibilitas native, dan
kapabilitas eksekusinya terhadap backend yang dipilih. Rencana mencatat kedua hash
dan merender masing-masing peran dari executable-nya sendiri; instalasi mensyaratkan hash owner
dan backend terpilih serta cakupan layanan yang sama. Hal ini memungkinkan kombinasi
pemulihan yang terkualifikasi secara eksplisit tanpa mengedit berkas layanan yang dihasilkan. Hal ini tidak menetapkan kompatibilitas aplikasi atau skema
data: kualifikasikan keduanya secara terpisah, termasuk keterbatasan source-watch apa pun.

Setelah menghentikan instance, ulangi `omnitron service install --prepare` untuk
meninjau owner terinstal yang berbeda atau backend yang baru dipilih. Persiapan memvalidasi
struktur rencana tersimpan, instance, direktori eksekusi, cakupan layanan, dan identitas
peran native. Proses ini menyalin environment privat yang tersimpan secara persis, termasuk
rahasianya, bahkan ketika shell yang melakukan persiapan tidak memiliki variabel yang sesuai. Catatan
tersimpan yang tidak valid akan ditolak; persiapan tidak menggantinya dengan nilai default shell.
Tinjau rencana baru tersebut sebelum menginstal. Instalasi tetap menolak pilihan owner
atau backend yang berubah sampai persiapan eksplisit mencatat binding tersebut.

Persiapan dan instalasi berbagi kunci operasi runtime. Instalasi juga
mensyaratkan job launchd telah di-unload, atau unit systemd berstatus inactive tanpa ada job
yang mengantre, serta memeriksa ulang bukti proses sebelum menulis berkas aktif. Hasil kueri OS yang tidak diketahui
akan menolak instalasi. Untuk jendela pemeliharaan owner yang direncanakan, pertama-tama pastikan tersedianya
sertifikat pemulihan yang siap, guardian yang siap tanpa operasi yang tertunda, dan pilihan runtime
yang sudah menetap; sertifikat dapat menjadi siap sebelum handoff selesai.

Untuk jendela pemeliharaan owner, tinjau dan hentikan setiap stack aplikasi dengan
`stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan
mode yang sama dengan digest tinjauannya. Ini mempertahankan basis data, cache, kontainer stack
lainnya, kepemilikan, dan rilis terpilih sembari menonaktifkan pelanjutan aplikasi secara tahan lama
serta memblokir start watcher/pemulihan. Konfirmasikan keluarnya proses dan setiap
tanda terima per node sebelum mematikan layanan owner native. Jangan menggantinya dengan
penghentian stack penuh ketika rencana mensyaratkan infrastruktur tetap tersedia.
Kontainer yang dipertahankan saja tidak membuktikan keamanan pemulihan aplikasi atau skema data;
kualifikasikan rilis yang tepat dan pemulihan domain secara terpisah. Setelah owner baru
diverifikasi, mulai secara eksplisit rilis yang telah ditinjau dan periksa kesehatannya. Restart backend
atau owner tidak boleh secara diam-diam membatalkan penghentian pemeliharaan tersebut.

Owner berjalan di `dev.omnitron.owner` pada macOS atau `omnitron-owner.service` pada Linux. Layanan daemon yang ada menjalankan guardian, yang memiliki semua generasi backend. Guardian menggunakan fungsi penggantian dan pemulihan bersertifikat yang sama seperti CLI. Upgrade dan pemulihan CLI didelegasikan melalui soket Unix privatnya, sehingga penerus yang diluncurkan dari shell tidak dapat lolos dari supervisi OS. Identitas kontrol privat backend yang dipilih menentukan home instance-nya sebelum pencarian supervisor; soket publik kustom tidak pernah dialihkan ke instance default shell pemanggil. Pemulihan memperoleh instance dari checkpoint yang tervalidasi atau jurnal bersertifikat dan memeriksa direktori eksekusinya. Guardian menolak upgrade atau pemulihan milik instance lain. Tidak ada endpoint HTTP publik yang mengekspos soket ini.

Inspeksi kesehatan guardian secara berkala tidak merepresentasikan operasi operator. Satu perintah dapat mereservasi admisi sementara inspeksi baca-saja tersebut selesai, selama maksimal sepuluh detik. Perintah kedua, pemulihan aktif, atau shutdown akan ditolak. Admisi mengulang pemeriksaan isolasi sebelum memulai pekerjaan. Perintah yang melewati batas waktu tidak pernah dieksekusi di kemudian hari, dan `operationPending` mencakup perintah yang direservasi tersebut. Perbaikannya berada di dalam guardian: mengganti backend saja tidak dapat memperbarui perilaku admisi guardian yang lebih lama.

Sebelum menerima owner terkelola, backend memverifikasi PID utama launchd/systemd native, induk guardian-nya, dan, pada Linux, cgroup owner/backend yang terpisah. Flag konfigurasi atau environment saja tidak dapat membuktikan isolasi. Titik masuk layanan memverifikasi artifak yang disematkannya sebelum mengimpor runtime. Kandidat backend tetap berada dalam grup proses guardian; proses owner dan aplikasi tetap berada dalam layanannya yang terpisah.

Jika backend mati, guardian memulihkannya hanya dari checkpoint bersertifikat atau aktivasi terhenti yang tercatat. Jika guardian mati, OS me-restart-nya dan pemeriksaan kepemilikan yang sama berlaku. Percobaan ulang pemulihan menggunakan backoff terbatas dan mempertahankan alasannya ketika state tidak dapat dibuktikan. `omnitron service status` membaca diagnostik guardian bahkan saat backend tidak tersedia; berkas privat `execution/supervisor.log`, `supervisor-state.json`, dan `backend-startup.log` menyediakan bukti dasarnya. Backend hidup yang belum terverifikasi tidak pernah diduplikasi atau dimatikan secara otomatis.

Layanan owner sengaja tidak di-restart setelah crash pada boot host yang sama. Beberapa aplikasi klasik menggunakan grup proses terpisah, sehingga owner baru tidak dapat berasumsi bahwa seluruh proses pendahulunya telah hilang. Tanda terima yang tahan lama membedakan shutdown bersih, boot host baru, dan kepemilikan yang tidak pasti. Rekonsiliasikan proses yang masih bertahan sebelum pemulihan owner; mengubah tanda terima saja bukan merupakan rekonsiliasi. `omnitron down` biasa menghentikan layanan maupun aplikasi, dan `omnitron up` memulainya kembali. Restart OS khusus backend mempertahankan aplikasi apabila checkpoint bersertifikat tersedia.

Untuk cakupan sistem, lakukan persiapan sebagai pemilik instance non-root dengan `omnitron service install --scope system --prepare`, lalu minta administrator menginstal berkas unit yang telah ditinjau pada path yang dilaporkan. Unit sistem menyebutkan akun tersebut secara eksplisit. Jangan menyiapkan runtime aplikasi sebagai root atau menyalin rahasia ke dalam direktif environment unit. Catatan supervisi privat menyimpan nilai environment runtime yang diperlukan; definisi unit hanya membawa path instance.

### Memigrasikan node Linux yang ada {#migrating-an-existing-linux-node}

Daemon yang terikat memiliki proses aplikasinya sendiri. Transisi pertamanya ke layanan sistem independen memerlukan restart aplikasi yang terkontrol. Penggantian **backend** berikutnya mempertahankan owner, PID aplikasi, dan binding dependensi runtime. Mengganti owner itu sendiri tetap memerlukan jendela pemeliharaan.

Siapkan salinan tersegel menggunakan executable Node dan dependensi terinstal dari node tersebut. Sebelum menghentikan apa pun, validasikan pembaca bootstrap aplikasinya, kesehatan operasional, izin soket privat, identitas supervisor native, dan environment yang tersimpan. Simpan konfigurasi lama, definisi unit, registrasi proyek, dan cadangan SQLite daring; siapkan unit owner/backend baru serta prosedur rollback yang konkret berdampingan dengan instalasi yang sedang berjalan.

Penggantian owner juga memerlukan pemeriksaan pemulihan aplikasi dingin (cold recovery) di kedua
arah. Jalankan admisi rilis biasa terhadap registrasi proyek aktual,
masukan konfigurasi, dan arsip terpilih untuk kandidat maupun
rollback. Handle peluncuran yang dipertahankan oleh aplikasi yang sedang berjalan tidak membuktikan bahwa
owner baru dapat memuat rilisnya setelah masukan tersebut berubah. Pemeriksaan handoff backend yang berhasil
saja tidak cukup untuk mengkualifikasi pemulihan tersebut. Selesaikan penyimpangan deklarasi
sebelum jendela pemeliharaan; jangan melewati verifikasi digest selama pemulihan.

Child bootstrap dan pool menggunakan `cwd` yang dideklarasikan aplikasi, dengan fallback
ke direktori proyeknya. Berkas persisten semestinya berada di sana atau di direktori
data yang dikonfigurasi secara eksplisit, tidak pernah di dalam runtime owner yang tersegel. Validasikan
batasan ini dengan proses child nyata; hash paket yang tidak berubah tidak membenarkan
penulisan tak terduga ke pohon runtime yang terinstal.

Pertahankan akun instance yang ada, direktori home, dan binding dependensi aplikasi. Mengubah instalasi warisan milik root ke akun lain merupakan migrasi terpisah: hal ini dapat memengaruhi berkas aplikasi, kredensial, dan akses kontainer. Alur otomatis `service install --prepare` tetap mensyaratkan akun non-root untuk instalasi sistem baru. Migrasi yang ditinjau administrator atas instance milik root yang sudah ada harus secara eksplisit mempertahankan identitas tersebut dan path kontrol privatnya; migrasi ini tidak mengizinkan daemon kedua atau soket bersama.

Selama jendela pemeliharaan yang disetujui, nonaktifkan pemantauan berkas, hentikan aplikasi secara anggun (graceful), verifikasi bahwa prosesnya telah keluar, lalu nonaktifkan daemon lama. Aktifkan eksekusi residen, pilih runtime tersegel, dan instal kedua layanan yang disupervisi secara independen. Mulai owner sebelum backend. Konfirmasikan inventaris aplikasi awal, kesehatan operasional, sertifikat pemulihan yang siap, cgroup native yang terpisah, dan pengiriman log yang tahan lama sebelum melanjutkan ke node lain.

Rencanakan startup proses dan kesiapan domain secara terpisah. Pemroses stream dapat
berstatus online sementara ia merekonstruksi jendela observasi yang lengkap; koneksi yang sehat
atau PID yang berjalan bukanlah bukti bahwa keluarannya sudah dapat digunakan. Tetapkan anggaran
penerimaan dari kebutuhan data aktual beban kerja, latensi startup, dan kadensi
pengambilan sampel. Sebagai contoh, jendela masukan lima menit dapat memerlukan tambahan satu menit penuh
di batasnya. Batas waktu kesehatan generik selama empat menit akan memaksakan rollback
yang tidak perlu dan menciptakan celah kedua pada masukan tersebut.

Catat pemeriksaan tertunda terbaru, alasannya, dan waktu tunggu yang telah berlalu. Koneksi
berhasil yang terjadi kemudian menggantikan galat soket sebelumnya dalam diagnosis; jangan
melaporkan galat usang tersebut ketika kesehatan domain adalah penghalang sebenarnya. Pertahankan
hasil kesehatan awal dan tahan keluaran dependen hingga pemeriksaan tersebut lulus. Jangan pernah
memalsukan kelengkapan, memutar ulang prakiraan yang terlewat, atau berulang kali me-restart kolektor
yang sehat untuk menghilangkan peringatan jendela data. Sertakan persyaratan kesiapan yang sama
dalam verifikasi rollback. Jika pemulihan runtime telah berhasil tetapi kesiapan data
masih tertunda, laporkan status tersebut secara terpisah dan verifikasi pemulihan sebelum menutup
catatan pemeliharaan.

Rollback memulihkan kepemilikan layanan, konfigurasi, dan runtime yang dipertahankan. Proses ini harus terlebih dahulu membuktikan bahwa owner baru dan proses aplikasinya telah berhenti. Simpan log yang baru ditulis, acknowledgment replikasi, dan data aplikasi: jangan memulihkan snapshot SQLite pra-transisi di atasnya. Pertahankan runtime dan jurnal eksekusi dari transisi yang gagal untuk diagnosis.

Deployment aplikasi jarak jauh mengenali backend terkelola tersegel yang sudah menetap melalui runtime pilihannya, induk guardian native, dan cgroup owner/backend yang terpisah. Pilihan yang usang atau proses yang tidak cocok akan ditolak. Alur kerja `fleet upgrade` yang terikat menolak node yang disupervisi secara independen sebelum menghentikan atau mengikat ulang aplikasi apa pun. Gunakan `fleet rollout` untuk backend terkelola jarak jauh yang terdaftar dan `backend upgrade <sealed-runtime>/packages/0/dist` untuk supervisor lokal. Pertahankan bundel framework yang masih dirujuk oleh aplikasi.

## Metadata checksum pada migrasi yang ada {#checksum-metadata-on-existing-migrations}

Menambahkan checksum yang dideklarasikan ke migrasi prosedural yang sudah ada tidak mengubah
operasi skemanya. Pemeriksaan kompatibilitas bersama yang digunakan oleh pemilihan dingin (*cold selection*) dan
penggantian backend hanya mengizinkan perubahan ini ketika semua file dan folder migrasi
tidak berubah serta sintaks registri yang dapat dieksekusi identik setelah
menghapus properti checksum literal tersebut. Nama, urutan, binding `up`/`down` yang diimpor,
dan referensi migrasi SQL harus tetap tidak berubah. Entri dinamis,
isi yang diubah, hook, pernyataan tambahan, dan penggantian checksum yang sudah
dideklarasikan akan ditolak. Inspeksi mem-parse registri tanpa mengimpornya atau
mengeksekusi kode migrasi.

Guardian yang lebih lama masih membandingkan seluruh registri byte demi byte.
CLI kandidat menjelaskan keterbatasan ini sebelum mengosongkan (*draining*) apa pun. Gunakan
[transisi guardian yang ada](#updating-the-guardian) untuk memasang guardian dengan
`migrationChecksumMetadata: 1`, sambil mempertahankan backend terpilih, pemilik eksekusi,
dan proses aplikasi. Kemudian ulangi `backend upgrade --check` dan transisi
backend yang telah ditinjau. Ini tidak memerlukan penggantian pemilik; perubahan
kapabilitas pemilik lainnya tetap menjadi operasi pemeliharaan yang terpisah.

Tidak ada baris riwayat migrasi yang ditulis ulang atau diadopsi oleh pemeriksaan kompatibilitas ini.
Checksum null historis tetap tidak diketahui, termasuk waktu eksekusi aslinya.
Rollback ke registri yang lebih lama dapat menghapus deklarasi checksum, tetapi tidak pernah menghapus
checksum yang sudah tercatat dari basis data. Runtime yang lebih lama tersebut mungkin tidak dapat memverifikasi
deklarasi tersebut; hal ini tidak boleh dilaporkan sebagai bukti integritas baru. SQL/skema
yang berubah tetap memerlukan rencana skema terpisah di bawah ini.

## Ekspansi skema yang kompatibel {#compatible-schema-expansion}

Perubahan skema dan penggantian backend adalah operasi yang terpisah. `omnitron backend schema prepare` membaca basis data master yang sedang berjalan dan menyimpan rencana privat; `omnitron backend schema apply` menerapkan atau melanjutkan rencana tersebut di bawah *advisory lock* Kysera yang sama seperti migrasi Omnitron normal.

Jika peluncur aktif mendahului perintah-perintah ini, panggil kandidat terverifikasi secara langsung: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Memasang artefak saja tidak akan memilihnya atau memperbarui peluncur yang sedang berjalan. Setelah aktivasi backend berhasil, peluncur stabil akan menggunakan rilis yang dipilih.

Sebelum mempersiapkan, aktifkan jembatan kompatibilitas yang mendukung protokol ekspansi skema 1 sambil mempertahankan registri migrasi yang ada. Untuk layanan independen, perbarui guardian ke rilis yang memahami rencana skema. Kedua langkah ini mempertahankan pemilik eksekusi dan proses aplikasi. Backend lawas tanpa protokol kompatibilitas akan ditolak.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Persiapan akan memasang kandidat tersegel tanpa memilih atau menjalankannya sebagai backend. Mulai Omnitron 0.4.13, langkah ini menggunakan tinjauan kepemilikan baru yang sama seperti serah terima backend: cadangan yang diketahui dan dimiliki secara lokal dapat berlanjut saat basis data diinspeksi. Tinjauan ini tidak membatalkan cadangan maupun mensertifikasi pemulihan. Penerapan skema tetap memerlukan sertifikat pemulihan diam (*idle recovery certificate*) terkini; tidak ada DDL yang diotorisasi hanya oleh persiapan. Rencana mengidentifikasi kedua hash runtime lengkap, instans, basis data PostgreSQL aktual dan identitas skema, isi migrasi yang tidak berubah, registri berurutan, checksum baru yang persis, riwayat saat ini, dan pemilik yang dipertahankan. Rencana ini tidak berisi kata sandi basis data. Hanya migrasi yang secara eksplisit dideklarasikan sebagai ekspansi kompatibel mundur (*backward-compatible*) dalam kebijakan kandidat yang ditinjau yang memenuhi syarat. Nama file baru saja tidak cukup. Kebijakan 0.4.13 yang diterbitkan mencakup hasil tanda terima replikasi, riwayat metrik, *lease* klaster, dan catatan admisi pipeline nullable. Setiap kandidat mendeklarasikan ekspansi yang didukungnya dalam `schema-expansion-policy.ts`. Rollback runtime mempertahankan kolom aditif dan datanya. Rollback tidak boleh menjalankan migrasi turun (*down migration*) yang destruktif untuk menghapus permintaan yang ditinjau atau riwayat pemulihan. Kualifikasikan runtime rollback yang dipertahankan terhadap skema yang diperluas dan proyeksi DTO publiknya.

Langkah apply memverifikasi ulang instans langsung dan pemilihannya. Langkah ini secara tahan lama menerbitkan tanda terima kompatibilitas yang persis **sebelum** mengeksekusi DDL, lalu memeriksa riwayat lagi pada koneksi Kysera yang terkunci. Pengambilan kunci basis data dibatasi hingga lima detik per kunci dan pernyataan individual hingga enam puluh detik; basis data yang terblokir akan menghasilkan kesalahan, bukan penantian skema tanpa batas. Interupsi koordinator dapat meninggalkan rencana yang disetujui: jalankan kembali perintah `apply` yang sama. Penambahan yang sudah di-commit dikenali melalui checksum tercatatnya dan tidak diputar ulang. Perubahan riwayat yang tidak terkait, pergeseran (*drift*), definisi yang hilang, atau basis data yang berbeda akan menghentikan operasi.

Jurnal daemon kini menyimpan checksum konten baru melalui kolom checksum nullable milik Kysera. Nama yang ada, stempel waktu, dan checksum lawas yang tidak diketahui tetap tidak berubah; hal ini tidak mengesahkan sumber lama secara retroaktif. Inspeksi baca-saja tidak pernah membuat kolom tersebut. Selama penyiapan migrasi, Kysera menambahkannya sambil memegang kunci yang sudah ada. Jurnal yang diterapkan dan identitas kunci tetap dipertahankan.

Runtime kompatibilitas menerima riwayat migrasi masa depan hanya ketika tanda terima privat cocok dengan artefak imutabelnya sendiri, isi migrasi asli, identitas basis data, dan setiap checksum masa depan yang teramati. Hal ini juga mendukung *cold restart* setelah migrasi di-commit tetapi koordinator mati sebelum menandai rencana selesai. Baris masa depan yang tidak diketahui atau tanpa checksum akan ditolak. Runtime kompatibilitas tidak dapat melakukan rollback migrasi yang tidak dimilikinya.

Pada build yang memuat `d52ccdde`, peringatan **Linux storage degraded** menambahkan
migrasi PostgreSQL `018_host_storage_alert` pada master dan migrasi
`002_host_storage_alert` pada node SQLite. Sebelum ekspansi, jalankan backend
kompatibel yang dapat membedakan peringatan yang dihasilkan secara lokal dari peristiwa yang diterima dari
node terautentikasi. Omnitron memverifikasi penulis yang dipertahankan dan isi
migrasi yang persis. Peristiwa sebelumnya yang asalnya tidak dapat dipastikan tetap berada di
riwayat sebagai tidak terverifikasi. Master mengikat skema baru ke kedua runtime tersegel
dalam tanda terima lokalnya. Node SQLite menerapkan migrasinya saat startup dan dapat
kembali ke backend kompatibel tersebut dengan riwayat lokalnya tetap utuh.
[Diagnostik penyimpanan host](./diagnostics.md#host-storage-health)

Untuk kembali ke jembatan yang dipertahankan, gunakan `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Skema tetap diperluas. Baik peningkatan maupun rollback memvalidasi ulang rencana yang diterapkan dan basis data; `--schema-plan` bukanlah pengesampingan kompatibilitas umum. Simpan rencana, tanda terima, indeks tanda terima, dan kedua rilis tersegel selama rollback masih diperlukan.

Mulai Omnitron 0.4.13, instans terkelola yang dihentikan dapat memilih runtime terpasang menggunakan bukti terapan yang sama:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Basis data diinspeksi melalui lingkungan terkelola privat. Biner rollback asli tetap disematkan; kandidat yang diperbaiki harus mempertahankan pohon migrasi master dan node target secara lengkap. Persetujuan yang diterbitkan, identitas basis data, urutan registri, checksum, dan riwayat divalidasi ulang. Inspeksi menggunakan sesi PostgreSQL baca-saja. Tidak ada DDL atau persetujuan baru yang tersirat. Persyaratan layanan terhenti normal dan tinjauan infrastruktur tetap berlaku. Format tersimpan lainnya, seperti cadangan tidak dikenal yang ditinjau, secara independen dapat melarang backend yang lebih lama meskipun skema SQL-nya kompatibel.

Setelah rollback tingkat aplikasi, skema aditif mungkin sudah di-commit.
Untuk kandidat yang diperbaiki dengan **definisi migrasi yang identik**, siapkan
pengikatan baru dari rencana terapan yang dipertahankan:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Persiapan memverifikasi runtime tersegel asli, identitas basis data, urutan
registri, isi migrasi, checksum, dan riwayat eksekusi lengkap. Langkah ini mempertahankan
baseline asli; checksum lawas yang tidak diketahui tetap tidak diketahui. Penerapan
pengikatan baru mengambil kunci migrasi yang sama dan tidak melakukan DDL ketika ekspansi
yang ditinjau sudah selesai. Rencana yang belum selesai harus dilanjutkan terlebih dahulu; migrasi
baru, riwayat yang berubah, atau runtime rollback asing akan ditolak. Rencana asli
dan tanda terima tetap tersedia untuk audit dan rollback.

Alur kerja ini saat ini mencakup ekspansi PostgreSQL master. Transisi SQLite node lokal, perubahan skema destruktif, perubahan urutan, dan pengeditan pada isi migrasi yang sudah diterapkan memerlukan peluncuran terpisah. Tidak ada endpoint Console publik yang dapat mengeksekusi rencana skema atau artefak lokal.

## Memperbarui guardian {#updating-the-guardian}

`omnitron backend guardian` mengelola guardian secara independen dari pemilihan backend dan execution owner. Untuk layanan pengguna yang didukung dan layanan sistem Linux milik root yang memenuhi syarat, `omnitron backend guardian prepare` menyimpan sebuah rencana dan `omnitron backend guardian apply` menerapkan atau melanjutkannya:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Teruskan root runtime tersegel ke `guardian prepare`, bukan subdirektori `packages/0/dist`-nya. Direktori hasil kompilasi tersebut adalah input untuk `backend upgrade`; penginstal guardian me-resolve berkasnya sendiri dari manifes runtime. Rollback yang telah ditinjau menggunakan artifak yang tercatat untuk setiap peran ketika rilis-rilis ini berbeda.

Gunakan runtime manajemen yang menyediakan `--check`. Perintah ini membaca rencana yang telah disiapkan dan memeriksa ulang backend yang dipilih, owner, inventaris, operasi yang tertunda, unit native, serta batas penghentian Linux tanpa memulai transisi. Tinjau `phase: prepared` dan `checked: true` sebelum memberikan persetujuan. Rencana yang telah selesai mengembalikan tanda terima sebelumnya dengan `checked: false`, yang bukan merupakan pemeriksaan kesiapan baru. Apply menjalankan pemeriksaan tersebut kembali di bawah lease instalasi.

Setelah meninjau bukti saat ini, terapkan rencana yang sama secara terpisah.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jika launcher yang terpasang berasal dari versi sebelum perintah-perintah ini tersedia, panggil executable `node` milik kandidat dan `packages/0/dist/cli/omnitron.js` secara langsung. Tahap persiapan memverifikasi dan memasang runtime manajemen tersegel, mencatat berkas unit yang dimuat serta identitas owner/aplikasi saat ini, dan menyimpan rencana privat. Tahap ini tidak menghentikan layanan. Catatan tersebut berisi konfigurasi supervisi dan unit asli untuk pemulihan; jangan memublikasikan isinya.

Backend yang sedang melayani menyediakan jalur soket publiknya melalui layanan kontrol privat terautentikasi miliknya. Membaca konfigurasi ini tidak memerlukan sertifikat pemulihan. Dengan `backupHandoffProtocol: 1`, rencana juga mencatat secara persis upaya pencadangan milik lokal yang dapat dibatalkan oleh transisi. Persiapan dan `--check` hanya memeriksa operasi-operasi ini. Pemulihan (restore), hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap menjadi pemblokir.

Apply meneruskan referensi yang telah ditinjau ke handoff backend biasa. Sebelum menyiapkan, dan sekali lagi terhadap checkpoint yang dibekukan sebelum mempensiunkan guardian lama, transisi memvalidasi ulang artifak backend yang dipilih dan kontrak adopsi. Upaya yang sudah selesai akan diamati tanpa pemutaran ulang (replay); upaya aktif yang baru atau berubah memerlukan rencana baru. Setelah menguras (drain) pencadangan yang disetujui, backend memperoleh checkpoint ketatnya dan mencatat maksud aktivasi (activation intent). Baru setelah itulah Omnitron menghentikan pekerjaan OS native milik guardian, mengganti unit dan konfigurasi privatnya, lalu memulai guardian baru. Rilis backend yang ada dipulihkan dengan epoch pengendali baru. Proses owner dan aplikasi tetap berada di pekerjaan terpisahnya. Permintaan CLI dan Console dijeda saat kendali backend dipulihkan.

Jika balasan persiapan hilang, rencana tetap berstatus `preparing` dengan `prepareBinding` SHA-256 yang tersimpan secara persisten untuk mengunci ID rencana, hash runtime, PID, revisi pemilihan, izin pengendali (controller grant), dan digest konfigurasi (dihapus saat pembatalan). Melanjutkan rencana yang sama harus mengamati tiket pengendali aslinya dan binding yang cocok; proses ini tidak pernah mengulang persiapan yang belum dikonfirmasi atau menyimpulkan keberhasilan dari balasan yang hilang.

Sebuah pool dapat mendaur ulang worker sementara rencana menunggu peninjauan. Jika pemeriksaan baca-saja (read-only) menolak inventaris yang berubah sebelum pensiun, siapkan rencana baru dan tinjau bukti PID serta inventaris barunya. Pertahankan tanda terima lama. Perubahan setelah transisi dimulai memerlukan pemeriksaan terhadap fase dan checkpoint aslinya.

Rencana ini dapat dilanjutkan kembali (resumable): jalankan perintah `apply` yang sama setelah interupsi koordinator. Perintah ini menolak unit yang berubah, owner yang berbeda, inventaris aplikasi yang berubah, atau aktivasi yang bertentangan. Rencana yang telah selesai mengembalikan tanda terima aslinya tanpa memulai proses lain; gunakan `omnitron backend status` untuk status saat ini. Untuk kembali ke guardian sebelumnya, siapkan rencana baru untuk runtime tersegelnya yang dipertahankan. Tidak ada migrasi basis data yang dilakukan, dan pemeriksaan kompatibilitas kandidat backend tetap berlaku.

Penggantian guardian mendukung layanan pengguna launchd/systemd dan layanan sistem Linux milik root dengan unit yang dimuat dan dapat dihentikan secara independen. Untuk cakupan sistem, persiapan memeriksa unit yang terpasang, executable-nya, propagasi penghentian, hook, dan drop-in. Apply memeriksa ulang properti-properti ini serta mempertahankan akun, lingkungan (environment), dan direktori kerja unit tersebut. Siapkan dan tinjau rencana guardian terpisah untuk instalasi yang berasal dari versi sebelum fenced fleet handoff. Memperbarui runtime execution owner tetap memerlukan jendela pemeliharaan aplikasi.

Di Linux, keseluruhan cgroup guardian hanya boleh berisi guardian dan backend yang tercatat, tanpa proses turunan yang terisi. Penolakan melaporkan grup relatif dan PID yang diharapkan/diamati secara terpisah dari status grup yang membeku (frozen) atau ambigu. Inspeksi kesehatan dapat secara singkat memulai proses lain di grup root. Selama persiapan dan pada pemeriksaan batas penghentian pasca-drain di `applySupervisorTransition`, Omnitron dapat menunggu hingga 1,5 detik di antara inspeksi penuh ketika kedua proses asli ada (`observeServiceFence` dengan callback `revalidate`). Mekanisme ini memverifikasi masa hidup proses yang sama dan memvalidasi ulang inventaris owner, catatan boot, rencana transisi, pemilihan, dan aktivasi setelah proses anak sementara keluar sebelum menghentikan unit guardian (tidak pernah mengulang persiapan, aktivasi, atau pensiun). Jika penolakan berlanjut, periksa PID yang dilaporkan. Proses yang hilang, turunan yang terisi, atau status grup yang ambigu menyebabkan inspeksi gagal. Peninjauan dan penerapan memeriksa cakupan saat ini secara langsung, termasuk pemeriksaan sebelum menghentikan unit.

Kernel mendefinisikan `cgroup.procs` sebagai himpunan proses tak berurutan dan dapat mengulang PID selama pembacaan. Pembaca menormalkan pengurutan dan entri berulang sambil tetap mempertahankan penolakan ketat terhadap proses tambahan atau yang hilang. Masa hidup proses, identitas executable, dan keanggotaan cgroup diperiksa secara independen dua kali; normalisasi tidak menggugurkan pemeriksaan tersebut. Lihat [antarmuka cgroup v2 Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor checkpoint pemulihan mencoba ulang snapshot yang sibuk satu kali setelah 250 ms. Hal ini menghindari pengambilan sampel berulang pada drain metrik singkat di fase yang sama dari periode lima detik bersama. Owner yang sibuk tidak pernah disertifikasi: generasi pengendali, operasi yang sedang berjalan, dan revisi kepemilikan harus tetap sesuai. Status yang terus-menerus sibuk tetap `pending`, dan menghentikan monitor membatalkan percobaan ulang yang dijadwalkan.

## Batas shutdown owner {#owner-shutdown-boundaries}

Pembaruan owner adalah operasi pemeliharaan yang terpisah dari handoff backend. Kuras (drain) aplikasi melalui layanan kontrol owner privat, verifikasi bahwa PID-nya telah keluar, minta shutdown owner secara graceful, dan tunggu tanda terima bersih yang tahan lama (durable) sebelum membongkar (unload) atau mengganti layanan native. Timeout berarti transisi gagal; jangan memulai owner kedua atau melanjutkan ke host berikutnya.

Unit owner systemd baru menggunakan `SendSIGKILL=no` sambil mempertahankan cgroup dan `Restart=no`-nya. Timeout penghentian meninggalkan proses yang belum terselesaikan untuk pemulihan eksplisit; hal ini tidak mengizinkan penghentian paksa (forced kill). Unit terpasang yang sudah ada mempertahankan pengaturan lamanya hingga pembaruan unit yang ditinjau. launchd mempertahankan timeout OS terbatasnya: selesaikan shutdown graceful privat sebelum membongkar pekerjaannya, alih-alih menetapkan timeout shutdown sistem tak terbatas.

Owner mencatat tahap-tahap shutdown (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Kesalahan penghentian aplikasi tidak melewati upaya terminasi manajer proses akhir. Setiap penghentian aplikasi, drain manajer, terminasi, atau langkah persistensi yang gagal mencegah diterbitkannya tanda terima bersih; panggilan shutdown berulang mempertahankan hasil yang gagal tersebut. Masa hidup PID native dan grup proses kosong harus tetap diverifikasi secara independen. `stopAll` aplikasi publik membiarkan manajer tetap dapat digunakan; hanya owner/siklus hidup yang melakukan shutdown terminalnya. Pertahankan tanda terima yang tidak bersih dan jurnal native. Pemulihan memerlukan bukti tentang masa hidup owner yang tercatat, inventaris aplikasi yang dihentikan, dan grup proses OS yang kosong; mengubah tanda terima saja tidak pernah menjadi bukti. Pertahankan bukti tersebut dan tanda terima asli saat mencatat rekonsiliasi eksplisit.

Rekonsiliasi crash eksplisit mendukung launchd di macOS dan layanan sistem systemd di Linux. CLI menyegel pengamatan native sebelum drain yang disetujui secara terpisah, lalu memverifikasinya kembali sebelum menerbitkan pengakuan (acknowledgment) sekali pakai. Persiapan mensyaratkan semua identitas owner sebelumnya yang tercatat terbukti telah hilang dan tidak ada soket owner yang aktif. Backend/guardian yang masih bertahan beserta soketnya tetap berada dalam inventaris tersegel; keduanya tidak menghalangi persiapan rencana yang dapat ditinjau. Keduanya harus dihentikan, bersama dengan semua proses aplikasi dan soket yang tercatat, sebelum pengakuan diberikan. Persiapan tidak pernah mengizinkan drain atau memulai owner baru. Owner pengganti memeriksa bukti yang sama di bawah kunci kernel deskriptor turunan (`lockf` di macOS, `flock` di Linux). Keluarnya helper membiarkan kunci tetap dipegang oleh Node; kematian proses melepaskannya tanpa penghapusan berkas kunci usang. Tanda terima tidak bersih yang asli tetap utuh, dan catatan konsumsi yang tahan lama mencegah pemutaran ulang di seluruh publikasi pengakuan yang terganggu.

Bukti macOS mengikat domain launchd dan UUID sesi boot, identitas kelahiran PID, turunan yang diamati, grup proses yang dipertahankan, dan soket Unix direktori eksekusi. Bukti ini mencakup worker non-Node. Pembatas (fence) host dan masa hidup proses berbagi `kern.bootsessionuuid` yang stabil; teks `kern.boottime` lama yang berubah tidak pernah menjadi bukti reboot. Tanda terima lama yang kotor dipertahankan dan dapat diikat ke UUID saat ini hanya melalui rekonsiliasi tersegel eksplisit. Tanda terima shutdown lama yang bersih tetap berlaku untuk startup biasa; perakitan log mempertahankan penulis lama yang masih hidup dan tidak dapat dibandingkan. Kelahiran proses dikumpulkan dalam UTC melalui satu kontrak identitas bersama untuk pemulihan log, bukti owner native, dan koordinasi peluncuran (rollout). Identitas waktu lokal lama tetap ambigu selama PID-nya masih hidup; mengubah zona waktu pengamat tidak dapat membuktikan kematian proses atau melepaskan pembatas pembaruan. Rencana pemulihan macOS baru menggunakan protokol 2, sehingga alat pemulihan versi lebih lama menolaknya alih-alih salah menafsirkan identitas UTC tersebut. Gunakan alat pemulihan dan owner saat ini untuk rencana tersebut; owner lama memerlukan prosedur pemulihan kompatibel yang ditinjau secara terpisah. Jurnal peluncuran mempertahankan kolom kelahiran lama bernilai null di samping masa hidup kanonis sehingga backend yang lebih lama secara konservatif mempertahankan penulis yang masih hidup selama rollback. Tidak seperti cgroup Linux, grup proses tidak dapat mengungkap proses tidak tercatat yang melepaskan diri (detached) dan berganti induk (reparented) sebelum pengamatan. Sediakan kohort tercatat yang lengkap dan audit drain secara independen; pengamatan native yang tidak lengkap menolak pemulihan. Pemulihan tidak pernah mengirim sinyal ke proses atau mengadopsi handle-nya. Lihat [prosedur pemulihan CLI](./cli.md#recover-after-an-execution-owner-crash).

## Mengubah perutean log owner {#changing-owner-log-routing}

Unit launchd yang dihasilkan oleh Omnitron saat ini mempertahankan stdout terstruktur bersama dengan stderr; systemd menggunakan jurnal native. Lihat [jurnal owner dan supervisor](./observability.md#owner-and-supervisor-journals) untuk jalur dan batas retensi. Unit launchd yang dibuat sebelumnya mungkin masih berisi `StandardOutPath=/dev/null`.

Untuk perbaikan yang hanya menyangkut pencatatan log, pertahankan secara persis runtime owner, executable Node, argumen, lingkungan (environment), dan kebijakan restart. Cadangkan unit yang terpasang dan ubah hanya tujuan stdout-nya. Siapkan rollback sebelum membongkar pekerjaan: mengubah plist di disk saja tidak memperbaiki stdout owner yang sedang berjalan. Hentikan backend dan owner secara graceful, verifikasi tanda terima shutdown owner yang bersih, muat ulang pekerjaan yang telah diperbaiki, lalu pulihkan backend dan inventaris aplikasi secara persis. Pastikan catatan JSON baru dan stderr mencapai tujuan. Jika startup atau kesehatan aplikasi gagal, hentikan pekerjaan kandidat secara graceful dan muat ulang unit yang disimpan dengan runtime yang sama yang telah disematkan. Pertahankan basis data dan data eksperimen; jangan memulihkan snapshot basis data lama di atas penulisan baru. Shutdown owner yang tidak pasti memerlukan rekonsiliasi, bukan owner kedua secara otomatis.

## Klien RPC berumur panjang {#long-lived-rpc-clients}

Backend juga terhubung kembali ke pemilik eksekusi residen setelah soket privat terputus. Setiap koneksi memeriksa ulang kepemilikan dan izin soket, lalu memverifikasi identitas pemilik sebelum mengirim kursor event yang tersimpan, konfirmasi penerimaan (acknowledgment), atau mutasi. Pemilik yang berbeda tidak pernah diadopsi secara otomatis. Polling observasi menggunakan transport-nya sendiri dengan batas waktu permintaan empat detik; permintaan pemantauan yang lambat tidak dapat menumpuk polling yang terbengkalai atau mengganggu operasi aplikasi yang berjalan lama. Kegagalan acknowledgment memunculkan diagnostik terpisah dari kegagalan observasi. Keduanya terselesaikan setelah operasi terkait berhasil.

Permintaan observasi yang berlangsung bersamaan berbagi operasi tertunda yang sama. Mengaktifkan replay akan menunggu operasi tersebut, termasuk persistensi dan acknowledgment, alih-alih kembali lebih awal karena polling berkala sedang berjalan. Penulisan atau acknowledgment yang gagal tetap meninggalkan catatan di jurnal pemilik dan memunculkan diagnostik pengiriman; selesainya suatu observasi saja bukan bukti pengiriman yang tahan lama.

Klien yang dikembalikan oleh `createDaemonClient()` dan klien TCP fleet akan terhubung kembali pada panggilan berikutnya setelah backend terputus. Handle layanan yang diperoleh melalui `client.service(name)` tetap dapat digunakan: setiap panggilan me-resolve layanan terhadap koneksi saat ini. Netron tetap menangani penemuan (discovery), serialisasi, properti jarak jauh, dan transport stream.

Panggilan `Netron.connect(address)` yang berulang atau bersamaan berbagi satu peer persisten pada instance tersebut. Penggantian eksplisit membatalkan penyambungan ulang terjadwal yang sudah usang. Principal terpisah atau koneksi yang dimiliki secara independen memerlukan instance Netron terpisah dengan ID unik.

Handshake transport biner memiliki masa berlaku terbatas. Pemutusan koneksi langsung menolak koneksi yang belum selesai; menghentikan Netron membatalkan handshake yang tertunda dan timer penyambungan ulang. Pemutusan yang terlambat dari koneksi sebelumnya tidak dapat menghapus peer pengganti dengan identitas yang sama.

Pemanggilan yang sudah dikirim saat koneksi gagal akan langsung ditolak dengan `TransportLostError`, beserta `pendingPacketId`-nya. Ini adalah hasil yang tidak diketahui, bukan batas waktu permintaan. **Hal ini tidak pernah di-replay secara otomatis:** respons yang hilang tidak membuktikan bahwa mutasi belum di-commit. Periksa ID operasi atau status saat ini sebelum memutuskan apakah akan mengirim ulang. Stream langsung dan referensi yang dimiliki oleh koneksi lama harus dibuka kembali oleh konsumernya.

Selama serah terima yang tertib, permintaan dan tugas baru menerima penolakan `SHUTTING_DOWN` secara eksplisit sementara pekerjaan yang sudah diterima diselesaikan. Pemutusan paksa tetap dapat membuat balasan tidak tersedia. Pengiriman log dan metrik yang dipersistensikan merupakan protokol terpisah: jurnal/outbox mempertahankan ID asli hingga commit basis data dikonfirmasi, sehingga acknowledgment yang hilang dapat di-replay dengan aman. Lihat [pengambilan, persistensi, dan replay](./observability.md#capture-persistence-and-replay). Panggilan RPC generik, stream langsung, dan handler event sembarang tidak memperoleh pengiriman tahan lama dari penyambungan ulang transport.

Perbarui konsumer yang berjalan lama ke klien ini sebelum mengandalkan penggantian backend. Memperbarui backend tidak dapat menggantikan kode klien yang sudah dimuat di proses lain; konsumer lama yang menyimpan proxy layanan mentah memerlukan restart terkontrol terpisah dengan dependensi yang sudah diperbarui. Sematkan (pin) dependensi tersebut secara independen dari backend, terutama untuk aplikasi dengan pemeriksaan integritas runtime yang terdaftar.

## Probe soket berumur pendek {#short-lived-socket-probes}

Titan PM memeriksa berkas soket Unix lama sebelum mempertimbangkan penghapusan. Koneksi aktif tetap terbuka hingga sapaan server pertama, EOF, atau batas waktu 250 ms; hanya `ECONNREFUSED` eksplisit pada jalur lama yang tidak dimiliki yang mengizinkan penghapusan. Hal ini menghindari penutupan langsung sebelum aplikasi yang dipertahankan mengirim sapaannya saat startup backend.

Netron juga membatalkan sapaan yang belum terkirim saat koneksi ditutup dan mengamati hasil penulisan. Penutupan pra-handshake yang diharapkan adalah event debug; kegagalan penulisan pada koneksi terbuka adalah galat dengan `connectionId`, transport, dan `phase: handshake`. Jangan sembunyikan semua galat penulisan transport: RPC aplikasi yang gagal memerlukan penilaian pengiriman tersendiri.

## Operasi yang terputus {#interrupted-operation}

Periksa galat dari perintah asli dan direktori eksekusi privat sebelum mengambil tindakan. Jangan pernah mencetak atau memublikasikan isi checkpoint: isinya mencakup konfigurasi yang telah di-resolve dan variabel lingkungan.

| Status | Tindakan |
| --- | --- |
| Memerlukan status read-only saat RPC publik mati | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` melaporkan fase, `previousAdoptionChecked`, dan `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared`, atau `unconfirmed`) tanpa mengubah status |
| Sudah dipersiapkan, backend asli belum berhenti | `omnitron backend abort /absolute/private/handoff-ID.json` melanjutkannya kembali |
| Backend berhenti atau kandidat gagal; tidak ada backend yang aktif | `omnitron backend recover /absolute/private/handoff-ID.json` memulihkan artefak sebelumnya dengan epoch baru |
| Penerus sudah siap, tetapi publikasi seleksi terputus | `backend recover` memvalidasi artefak, pemilik, epoch, dan inventarisnya, lalu mengonfirmasi proses yang sudah ada tersebut |
| Penahanan `prepared` pengguna macOS terkelola setelah sumber yang dipulihkan memublikasikan `ready` lalu keluar | `omnitron --json backend recover --certified-source --check`, lalu `--review <sha256>` untuk mengarsipkan penahanan yang belum dikonfirmasi dan mengotorisasi kelanjutan rilis yang sama |
| Penanda backend milik proses aktif yang tidak terkait atau milik backend aktif asli | Pemulihan menolak pengambilalihan; periksa proses tersebut atau batalkan persiapan yang belum berhenti |
| Pemilik mati, inventaris berubah, atau checkpoint usang | Pemulihan otomatis ditolak; rekonsiliasi status aplikasi yang sebenarnya sebelum merencanakan pemeliharaan |
| Commit jurnal tidak pasti | Pemulihan membaca izin (grant) tahan lama sebelum mempersiapkan epoch lain |

Checkpoint pemulihan menggambarkan suatu penggantian tertentu, bukan cadangan status proyek yang terus diperbarui. Checkpoint tidak boleh di-replay setelah adanya perubahan konfigurasi atau aplikasi yang tidak terkait.

Untuk instalasi pengguna macOS terkelola di mana backend sebelumnya keluar sementara pemilik tetap dalam status `prepared`, pemulihan sumber yang dipersiapkan memerlukan guardian pengganti yang mengumumkan `preparedSourceRecoveryProtocol: 1`. Penggantian guardian memverifikasi baik PID yang keluar maupun supervisi launchd yang telah di-unload di antara `bootout` dan `bootstrap`, serta mencatat `started` sebelum `bootstrap` sehingga melanjutkan langkah yang terputus tidak pernah mengeluarkan panggilan `bootout` atau `bootstrap` ganda. Dalam penahanan tahan lama, guardian hanya membatalkan tiket asli yang belum di-commit secara persis dan meminta satu tiket pengganti dengan `controllerId` yang dipersistensikan alih-alih mencoba ulang acknowledgment yang hilang.

Saat memverifikasi infrastruktur yang dipulihkan pada serah terima `preparedSource`, probe kesehatan Docker yang membeku karena habis waktu (`exitCode: -1`) dapat digantikan oleh probe berikutnya yang lolos (`exitCode: 0`) hanya untuk ID kontainer, `startedAt`, status berjalan/sehat yang identik, dan stempel waktu yang terus maju secara ketat. `omnitron backend installation --recovery` memisahkan pemeriksaan lingkungan dari pemeriksaan penulis dan melaporkan kategori `stateMismatch` yang tepat (`readiness`, `probe-identity`, `probe-time`, `state`, atau `missing`). Selama kelanjutan `--certified-source`, rotasi pool worker hanya diizinkan ketika keanggotaan aplikasi, generasi, watch, dan jumlah worker cocok serta adopsi infrastruktur native terverifikasi ulang.

## Diagnostik dan akses {#diagnostics-and-access}

`omnitron status --json` menyertakan `execution`; `omnitron backend status --json` melaporkan PID/identitas pemilik, epoch controller, fase, usia observasi, dan pemblokir (blocker). Koneksi pemilik yang hilang membuat status aplikasi tidak diketahui. Backend tidak menyimpulkan bahwa aplikasi berhenti hanya dari kegagalan saluran kontrol. `execution.connection` melaporkan `connected`, `unavailable`, atau `owner-changed`, stempel waktu observasi terakhir yang berhasil, dan galat yang konkret. Observasi yang berusia lebih dari lima detik dianggap tidak tersedia bahkan sebelum permintaan yang gagal kembali. `omnitron backend status` menggunakan endpoint status kontrol independen jika inventaris aplikasi tidak dapat dibaca. Console Settings → General menampilkan informasi koneksi yang sama dan PID guardian supervisi independen; bilah statusnya melabeli jumlah aplikasi yang tersimpan sebagai usang (stale) dan memeriksa keterjangkauan backend secara independen.

Ketika pemilik dan backend sama-sama memuat `df0cf685`, polling status rutin dan pemeriksaan serah terima bertukar identitas proses, kesehatan, dan kursor event. Permintaan untuk output terbaru aplikasi membaca bagian ekornya (tail) sesuai permintaan. Selama upgrade bergulir, peer yang lebih lama terus menggunakan inventaris lengkap. Perintah `omnitron logs` biasa tetap membaca catatan yang tertangkap, termasuk riwayat yang disimpan.

Buffer observasi langsung yang terbatas milik pemilik menyimpan 10.000 event. Ini bukan arsip log yang tahan lama. Pasangan pemilik/backend yang diperbarui menangkap catatan aplikasi secara penuh ke dalam jurnal SQLite privat, lalu mengonfirmasi ID dan konten yang tepat hanya setelah commit basis data dan proyeksi berkas. `capture: legacy-owner` mengidentifikasi jalur volatil yang lebih lama, yang pesan log langsungnya dapat terpotong hingga 4.096 karakter; pembaruan backend saja tidak dapat memperbaikinya. Observasi langsung yang belum dikonfirmasi dapat di-replay setelah penggantian, dan luapan (overflow) buffer tetap menjadi diagnostik yang terlihat. Gunakan [status ingesti](./observability.md#interpreting-diagnostics) dan tanda terima replikasi untuk menilai pengiriman tahan lama secara independen dari buffer langsung.

Peran manusia viewer, operator, dan administrator, ditambah identitas observer mesh eksplisit, dapat membaca status backend. Aktivasi artefak memerlukan soket Unix administrator lokal. Administrator HTTP tidak dapat memperoleh alamat kontrol privat tersebut. Netron menegakkan kebijakan metode untuk identitas pemanggil. CLI lokal menggunakan identitas administrator yang diotorisasi OS pada soket Unix. Console menggunakan akun yang sudah masuk pada HTTP dan WebSocket. Jalur artefak yang dapat dieksekusi hanya diterima melalui antarmuka administratif lokal.

Topologi aplikasi lokal tetap berada di pemilik. Transport backend publik terhubung kembali di seluruh pembaruan. Konsumer eksternal langsung dari layanan aplikasi yang diekspos pada transport Netron milik daemon sebelumnya tidak diteruskan secara otomatis ke pemilik; validasi integrasi tersebut sebelum mengaktifkan eksekusi residen.

`OMNITRON_HOME=/absolute/instance` memilih direktori status daemon yang terisolasi untuk pengujian atau instance yang dikonfigurasi secara terpisah. Kontainer Console memiliki nama dan label kepemilikan khusus instance; instance bawaan mempertahankan `omnitron-nginx`. Kontainer lama harus membuktikan kepemilikan melalui mount konfigurasinya sebelum dapat diganti atau dihentikan. Penonaktifan instance tanpa Console yang diaktifkan tidak pernah menghapus kontainer Console. Jalur aplikasi dan infrastruktur stack tidak dipetakan ulang; listener dan konfigurasi infrastruktur yang berbeda tetap diperlukan. Jangan ubah `HOME` shell untuk mengisolasi daemon.

## Memperbarui armada backend terkelola {#upgrade-a-fleet-of-managed-backends}

Controller mandiri dapat mendistribusikan dan mengaktifkan backend Omnitron pada hingga 128 server Linux jarak jauh terdaftar dengan supervisi systemd independen. Semua target harus memiliki SSH host key yang disematkan, execution owner yang sehat, dan guardian yang mengiklankan `kernelHandoff@1`. Controller memperbarui server sesuai urutan yang diminta dan memverifikasi setiap handoff sebelum menghubungi server berikutnya untuk aktivasi. Proses aplikasi tetap berada di bawah owner yang sudah ada.

Perencanaan armada menjalankan `backend upgrade --check` standar milik kandidat pada setiap node. Oleh karena itu, CLI, Console, dan upgrade lokal menggunakan kontrak owner, cakupan basis data yang teratestasi, dan aturan kompatibilitas migrasi yang sama. Worker mandiri memeriksa registri SQLite miliknya; controller atau worker yang terdaftar juga memeriksa registri PostgreSQL. Metadata checksum yang kompatibel memerlukan guardian yang dapat memverifikasinya. Perubahan skema yang sebenarnya tetap memerlukan transisi basis data terpisah; armada tidak menerapkan migrasi atau melewati penolakan guardian. Supervisor memvalidasi ulang identitas kandidat dan identitas aktif saat menerapkan rencana yang telah ditinjau.

Untuk guardian versi lebih lama, lakukan kualifikasi transisinya di Linux native sebelum jendela pemeliharaan. Jalankan fixture repositori pada host native yang terisolasi atau gunakan alur kerja **Qualify a managed backend handoff** dengan commit serving dan kandidat lengkap serta versi Node target yang tepat. Publikasi GitHub dan npm tidak diperlukan untuk kualifikasi dari sumber lokal terverifikasi. Hasilnya harus mengidentifikasi artefak persis dan peran runtime yang diuji; pengujian berbasis kontainer saja tidak mengkualifikasi supervisi layanan native. Pengujian memulai aplikasi, mengganti guardian, memverifikasi identitas owner, serta menguji pembaruan dan rollback backend sambil memeriksa permintaan dan log aplikasi.
Skenario native lengkap memperbarui guardian terlebih dahulu, lalu memverifikasi penggantian dan rollback backend di bawah guardian tersebut, pemulihan dari crash, dan rollback guardian dengan coordinator yang terhenti. Skenario `--backend-only` terpisah secara sengaja mempertahankan guardian asli dan hanya mengkualifikasi operasi yang lebih sempit tersebut.

Fixture native yang sama juga mengkualifikasi penggantian execution owner dengan `--owner-roundtrip`. Fixture ini memverifikasi bahwa footprint yang ditinjau berisi tepat aplikasi penghitung privatnya dan tidak ada kontainer yang dimiliki, lalu menggunakan penghentian stack terikat digest standar. Operasi yang sama bekerja dengan backend lama yang dipertahankan dan kandidat; fixture ini tidak mengkualifikasi ekstensi retensi infrastruktur terpisah. Fixture ini mengonfirmasi shutdown bersih dari owner lama, memilih kandidat melalui CLI publik, dan memulai ulang layanan OS pengujian yang unik. Stack harus tetap berhenti sampai ada perintah start eksplisit. Fixture mengulangi urutan tersebut untuk rollback, membandingkan jurnal migrasi yang ada secara persis, dan memeriksa bahwa setiap proses pengujian yang tercatat telah keluar. Jurnal produsen dibandingkan dengan baris log SQLite yang tahan lama di kedua perubahan owner: stempel waktu dan teks multibaris harus cocok, tanpa kehilangan atau duplikat. Setiap layanan owner/guardian Linux privat dibatasi hingga memori 2 GiB, satu CPU, dan 128 task, termasuk turunannya.
Skenario ini memerlukan jeda aplikasi pada instalasi nyata; handoff backend yang berhasil tidak mengkualifikasi penggantian owner.

Execution owner, guardian, dan backend yang melayani dapat menggunakan tiga runtime yang berbeda. Amati setiap peran secara independen dan kualifikasi kombinasi persisnya dengan `--initial-guardian` dan `--initial-backend`; keduanya secara default menggunakan artefak owner jika dihilangkan. Rollback memulihkan setiap peran asli. Sebagai contoh, dari root repositori:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Untuk menguji stack pengembangan dan rilis aplikasi yang disematkan melalui penggantian owner yang sama, tambahkan `--application-sdk <installed-package>` dan `--application-sdk-commit <full-sha>` ke perintah tersebut. Ambil SHA dari rilis aplikasi yang telah ditinjau. Sebelum membuat layanan, fixture memverifikasi nama paket yang terpasang, stempel build yang bersih, dan commit. Hasilnya mencatat commit kerangka kerja aplikasi bersama commit dan hash artefak execution owner. Hal ini mendukung SDK aplikasi yang dirilis secara independen dari controller.

Gunakan artefak sekali pakai yang tersegel yang dibangun untuk host dan versi Node persisnya. Fixture menggunakan data aplikasi privat dan job launchd/systemd yang unik. Linux memerlukan izin untuk membuat layanan sistem terisolasinya. Kualifikasi GitHub native mencakup penggantian owner dan rollback dengan versi sebelumnya dan versi kandidat yang dipilih; serving owner dengan versi terpisah tetap perlu diperiksa kombinasi peran persisnya sebelum aktivasi.

Untuk proyek yang membutuhkan controller MASTER, gunakan fixture yang sama dengan `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Ini adalah mode terpisah dari `--owner-roundtrip` dan `--backend-only`. File JSON tersebut harus dimiliki oleh Anda, berupa file reguler, berizin 0600, dan berisi nilai `port` serta `httpPort` secara eksplisit. Siapkan basis data PostgreSQL loopback terpisah dan teruskan URL-nya sebagai `OMNITRON_DATABASE_URL`. Skenario mengekspor `managedMasterScenario(context)`, menggunakan `context.createClient()` untuk layanan publik, mendaftarkan PID turunannya dengan `context.track(...)`, dan mengembalikan `{ success: true }` hanya setelah asersinya lolos. Fixture umum memiliki siklus hidup dan pembersihan owner/guardian native; skenario tidak boleh meluncurkan daemon anonim lain atau menduplikasi migrasi. Fixture basis data/penyimpanan eksternal tetap menjadi tanggung jawab pemanggil. Unix `DOCKER_HOST` eksplisit diteruskan ke runtime native dengan pemilih konteks/TLS Docker yang bersaing dibersihkan.

File unit OS fixture dibuat secara eksklusif dan dilacak berdasarkan identitas, isi, dan izinnya. Rencana guardian yang telah diperiksa hanya mengotorisasi penggantian persisnya; pembersihan akan menolak file yang telah ditukar. Hal ini melindungi layanan yang tidak terkait bahkan ketika penyiapan atau transisi terganggu. Ini adalah alat kualifikasi terisolasi, bukan jalur aktivasi produksi alternatif.

Probe ketersediaan yang gagal mencatat fase transisinya, hasil dan durasi HTTP serta owner-RPC secara terpisah, identitas proses yang dikembalikan, dan keterlambatan event-loop pengamat. Periksa `availability-probe-failed` pada keluaran eksekusi dan `probe-failures.jsonl` di direktori fixture yang dipertahankan. Aplikasi juga melaporkan penulisan lambat atas bukti expected-log milik fixture. `availability-final` dan `availability-summary.json` yang dipertahankan menyimpan jumlah probe meskipun fase selanjutnya gagal. Coordinator yang terhenti menyimpan stdout, stderr, dan kesalahan terminalnya di `coordinator-result.json`; anggaran checkpoint 180 detiknya mencakup verifikasi artefak lengkap. Kegagalan proses turunan dilaporkan segera alih-alih dicoba ulang sebagai readiness. Batas waktu probe HTTP dan RPC tetap tidak berubah. Kegagalan ketersediaan tetap menolak kualifikasi meskipun transisi siklus hidup berhasil; retensi log yang lengkap merupakan pemeriksaan terpisah.
Gunakan [prosedur transisi guardian](#updating-the-guardian) untuk instalasi satu kali. Handoff armada hanya dimulai setelah guardian mendukung protokol tersebut. Runtime manajemen pertama harus dipasang melalui jalur native yang dikualifikasi secara terpisah, alih-alih meminta guardian lama melakukan handoff armada yang tidak didukung.

### Publikasikan batch ke controller {#publish-the-batch-to-the-controller}

Build dan kualifikasikan commit Git bersih yang sama untuk setiap arsitektur Linux yang berbeda dan versi Node yang tepat dalam fleet. Impor direktori tersegel (*sealed*) di bawah akun daemon controller. Pipeline rilis dapat melakukan langkah ini satu kali per varian. Beberapa server dapat menggunakan kembali satu build yang sama.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Katalog privat mencatat commit sumber, platform target dan versi Node, SHA-256 runtime, SHA-256 arsip terkompresi, serta jumlah byte. Impor ulang atas build yang sama bersifat aman. Runtime yang berbeda untuk commit dan target yang sama mengharuskan penyelesaian ketidaksesuaian build tersebut. Publisher dapat menerima (*admit*) arsitektur asing tanpa mengeksekusi biner Node yang terkandung di dalamnya. Hanya publisher lokal yang dapat menyediakan path sistem berkas.

Node penerima memvalidasi entri arsip sebelum ekstraksi dan memulihkan izin setiap berkas reguler yang tervalidasi sebelum memverifikasi hash runtime tersegel. Bit eksekusi tetap identik meskipun layanan menggunakan `umask 077`; penerima tidak mengubah mask seluruh proses. Bit mode khusus, entri yang dapat ditulisi oleh grup/pihak lain (*group/other-writable*), tautan di luar struktur arsip yang tervalidasi, serta perubahan kepemilikan akan ditolak. Distribusi tidak mengubah runtime yang dipilih maupun memulai backend.

### Distribusikan, tinjau, dan aktifkan {#distribute-review-and-activate}

Untuk canary yang diikuti oleh produksi, substitusikan commit 40 karakter yang sebenarnya dan nama node yang terdaftar. Tanpa argumen node, controller memilih semua node remote terdaftar sesuai urutan nama. Controller lokal memiliki prosedur serah terima (*handoff*) tersendiri.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Untuk batch yang terkualifikasi dalam jendela terjadwal, distribusi, kualifikasi, dan aktivasi dapat diminta melalui satu perintah.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Dengan `--stage`, controller mencocokkan setiap runtime yang berjalan dengan varian katalog yang tepat, mentransfernya melalui koneksi SSH yang terdaftar, dan meminta instalasi penerima untuk memverifikasi serta menyimpannya. Staging mempertahankan pilihan yang aktif. Abaikan `--stage` untuk memeriksa build yang sudah terpasang melalui `omnitron backend install <runtime>`. Satu target yang terblokir mencegah aktivasi seluruh rencana (*plan*). Rencana yang berhasil mencatat artefak rollback yang tepat, kandidat, revisi pilihan saat ini (`preflightSelectionRevision`, dicetak oleh `fleet rollout status` dan ditampilkan di Console **Owner and rollback details**), PID backend, owner, dan inventaris aplikasi.
Rencana tersebut juga mengikat digest konfigurasi yang berlaku serta ID dan revisi operasi pencadangan (*backup*) yang tepat. CLI dan Console menampilkan izin pembatalan tersebut sebelum penerapan (*apply*); arsip pencadangan yang telah selesai akan dipertahankan. Jika transisi sistem Linux schema-5 yang belum dicoba telah diselesaikan secara independen melalui instalasi langsung, rekonsiliasikan dengan `fleet rollout system-transition observe-external <inboxId> --review <sha256>` dan hentikan entri jurnal `pending: 'prepare'` yang kedaluwarsa dengan `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Di Console, buka **Nodes → Managed backend updates → Plan update**. Pilih commit katalog dan pilih server dalam urutan canary, atau pilih secara eksplisit **All registered remote nodes**. Pilihan yang kosong tidak mengotorisasi seluruh fleet. Aktifkan **Stage from controller catalog** jika distribusi diperlukan. Tinjau hasil per server dan pilih **Apply reviewed plan**. `?rollout=<plan-id>` pada URL Nodes dan `fleet rollout status <plan-id>` merujuk pada operasi persisten yang sama. CLI dan Console menampilkan status batch secara keseluruhan dan hasil setiap target. Jika persiapan terblokir, periksa target yang terdampak di Console atau `data.targets[].reason` di `omnitron --json fleet rollout status <plan-id>`. Alasan tersebut menjelaskan pemeriksaan yang gagal. Misalnya, jika guardian melaporkan adanya operasi yang sedang berlangsung, periksa operasi tersebut sebelum menyiapkan rencana baru. Tanda terima (*receipt*) asli tetap tersedia di bawah ID-nya.

Panel bundel sumber workspace lanjutan melaporkan operasi legacy yang terpisah.
Setelah setiap serah terima yang berhasil, controller memeriksa kesiapan aplikasi dan identitas owner, lalu melanjutkan ke server berikutnya. Jika prosedur penerimaan Anda juga mengharuskan watermark replikasi bergerak maju, transaksi publik berhasil, atau operator memeriksa hasilnya, gunakan satu rencana untuk canary. Selesaikan pemeriksaan tersebut sebelum mengirimkan rencana kedua untuk server yang tersisa. Sesi administratif dapat menyiapkan, memulai, dan merekonsiliasi rollout. Akses baca memungkinkan operator dan viewer memantau kemajuan. Setiap operasi server memeriksa ulang wewenang administrator yang menginisiasi.

Rotasi pool yang sehat dapat mengubah PID atau digest inventaris setelah kualifikasi. Jika pengiriman (*dispatch*) belum dimulai, buat rencana baru dan tinjau identitas barunya. Simpan tanda terima asli untuk keperluan audit. Penolakan yang kedaluwarsa bukanlah bukti bahwa aktivasi telah terjadi atau rollback telah berjalan. Setelah pengiriman dimulai, periksa ID asli. Pantau operasi yang masih berjalan dan rekonsiliasikan hasil yang belum pasti sebelum membuat rencana lain.

Pemulihan otomatis mengikuti grant controller yang terbukti milik penerus dan mempertahankan konfigurasi yang telah ditinjau. Daftar pembatalannya kosong: rollback tidak dapat membatalkan pencadangan yang dimulai setelah peninjauan awal. Upaya aktif yang baru harus selesai sebelum rollback dapat melakukan pengurasan (*drain*). Rencana historis tanpa izin pencadangan yang ditinjau tetap dapat dibaca, tetapi tidak dapat diaktifkan; siapkan rencana baru untuk protokol saat ini.

### Kembalikan node yang telah diterima {#reverse-an-accepted-node}

Kembalikan (*reverse*) target sehat yang telah berhasil diterima dengan ID rencana baru. Sebutkan tepat satu node dan gunakan commit sumber lengkap sebelumnya. Runtime yang dipertahankan sudah terpasang, jadi abaikan `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Periksa JSON sebelum menerapkan. Pastikan ada tepat satu target yang siap (*ready*) serta identitas owner dan PID yang tidak berubah. Nilai `previous`-nya harus cocok dengan runtime yang diterima. Nilai `candidate`-nya harus cocok dengan SHA-256 lengkap yang disimpan untuk node tersebut dalam tanda terima penerusan (*forward receipt*). JSON mengekspos hash lengkap.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jika kesiapan mengalami degradasi, hentikan pembaruan lebih lanjut dan periksa pilihan, owner, dan inventaris. Rekonsiliasikan tanda terima yang belum pasti terlebih dahulu. Rekonsiliasi mengamati hasil tanpa membalikkannya. Rencana pembalikan yang ditolak memerlukan prosedur pemulihan berpagar (*fenced recovery*) yang ditinjau secara terpisah.

### Ikuti batch atau pulihkan handoff yang terganggu {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Perencanaan mengembalikan sebuah ID sementara kualifikasi terus berlanjut. Dengan `--apply`, CLI menunggu kualifikasi selesai sebelum mengirimkan identitas yang ditinjau. Gunakan `--json` untuk otomasi dan `--request-id <uuid>` saat pemanggil membutuhkan perencanaan yang idempoten. ID yang sama mengikat commit yang diminta, pilihan node, dan opsi staging. Menutup klien setelah pengiriman akan membiarkan pekerjaan yang diterima tetap berjalan di controller.

Saat terjadi kegagalan aktivasi, controller menghentikan pengiriman ke node berikutnya dan mencatat hasil yang diamati. Sebelum pengiriman, penolakan akan membiarkan versi incumbent tetap berjalan. Target berstatus `failed` dapat menggambarkan runtime asli, PID, dan revisi pilihan yang tidak berubah. Target berstatus `rolled-back` memerlukan bukti adanya aktivasi yang diikuti oleh pengembalian ke runtime sebelumnya yang telah disematkan (*pinned*). Sekadar melihat artefak sebelumnya tidak membuktikan terjadinya rollback.

Kandidat yang terkonfirmasi dengan kesiapan yang gagal dapat diserahkan kembali (*handed back*) ketika guardian masih memverifikasi kepemilikan. Node yang sebelumnya berhasil tetap mempertahankan versi yang telah diterimanya. Oleh karena itu, sebuah batch dapat berstatus `failed` sementara target sebelumnya berstatus `succeeded` dan target selanjutnya tidak pernah dikirim. CLI dan Console menyimpan hasil per target ini, termasuk hasil rekonsiliasi yang otoritatif saat pembacaan lanjutan tidak tersedia.

Tanda terima `uncertain` pasca-pengiriman memblokir rollout baru hingga rekonsiliasi memeriksa bukti langsung (*live evidence*). Rekonsiliasi mengamati node tanpa memutar ulang serah terima atau memperbaiki aplikasi yang tidak sehat. Jika identitas tidak dapat dibuktikan, operasi tetap berada dalam status tidak pasti (*uncertain*). Setelah meninjau hasil terminal, buat rencana baru untuk node yang tersisa.

Klaster multi-controller terpilih memerlukan fencing di sisi penerima antar-leader; alur kerja ini menolak pengiriman dalam konfigurasi tersebut. Meningkatkan versi execution owner, mengubah versi Node, atau menerapkan perubahan skema masing-masing memerlukan transisi yang terkualifikasi secara terpisah. Kontainer Console lokal mengikuti prosedur publikasi controller-nya.

### Pelestarian berkas unit layanan {#service-unit-file-preservation}

Pemulihan systemd mempertahankan pemilik dan bit izin berkas layanan yang ditinjau, termasuk di bawah umask proses yang restriktif. Pemulihan ini menulis berkas reguler sementara secara eksklusif, membersihkannya (*flush*) ke disk, memeriksa ulang identitas dan konten asli, lalu mengganti berkas secara atomik dan membersihkan (*flush*) direktorinya. Symlink di salah satu path atau perubahan bersamaan akan menolak penggantian alih-alih mengikuti tautan tersebut.
