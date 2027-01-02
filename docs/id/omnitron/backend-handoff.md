---
id: "id/omnitron/backend-handoff"
slug: "/id/docs/omnitron/backend-handoff"
title: "Penggantian backend"
description: "Mengganti control plane sementara owner residen mempertahankan proses aplikasi."
locale: "id"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f3384906f76d4bd8"
---

# Penggantian backend {#backend-replacement}

Eksekusi residen memisahkan backend dari proses yang memiliki aplikasi. `omnitron backend upgrade` mengganti backend sementara owner residen mempertahankan PID aplikasi, pool, rute topologi lokal, watcher, dan penangkapan log disk. Permintaan CLI dan Console dijeda selama penggantian dan terhubung kembali setelahnya; ini bukanlah ketersediaan control-plane tanpa gangguan.

Eksekusi residen bersifat opt-in di POSIX. Fitur ini mendukung operasi tidak terkelola dan layanan OS terpisah untuk execution owner dan backend guardian. Tata letak layanan tunggal lawas ditolak: melepaskan child process tidak membentuk kepemilikan layanan yang independen. Penggantian owner atau runtime Node-nya tetap memerlukan jendela pemeliharaan aplikasi.

Untuk pengenalan visual mengenai terminologi owner, guardian, topologi node, dan Console, mulai dengan [panduan arsitektur](./architecture.md).

## Memilih mekanisme pembaruan {#choose-the-update-mechanism}

| Tujuan | Titik masuk | Batasan |
| --- | --- | --- |
| Memperbarui supervisi lokal, Console, dan stack yang tercatat | `runtime update prepare` / `apply` | Meninjau rencana lokal lengkap dan dapat memulai ulang aplikasi yang tercantum di dalamnya; lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates). |
| Mengganti backend residen lokal | `backend upgrade <sealed-dist>` melalui supervisor lokalnya | Mempertahankan owner dan proses aplikasi. Fleet tidak dapat memperbarui controller pemicunya. |
| Mengganti backend terkelola jarak jauh | `fleet rollout` atau Console **Nodes → Managed backend updates** | Menggunakan build tersegel dan satu tanda terima tahan lama bersama di seluruh CLI dan Console. |
| Melakukan bootstrap pada guardian independen versi lebih lama | `backend guardian prepare` native dan `apply` yang ditinjau | Jendela terpisah yang terkualifikasi sebelum menggunakan `kernelHandoff@1`. Mempertahankan backend dan owner yang dipilih. |
| Mengganti bundel sumber workspace pada host tergandeng | `fleet upgrade` atau Console **Advanced · workspace source bundle upgrades** | Menggunakan kontrak host/aplikasi lawas dan dapat memulai ulang aplikasi. Host yang disupervisi secara independen memerlukan jalur backend terkelola. |

Transisi pertama dari daemon tergandeng ke owner independen tetap memerlukan jendela pemeliharaan aplikasi. Baik rencana fleet maupun pembaruan guardian tidak memindahkan kepemilikan aplikasi ke proses owner baru.

Untuk pembaruan runtime lokal, kesehatan setiap aplikasi yang dicatat oleh `prepare` tetap menjadi batas minimum penerimaan selama `apply` hingga penerimaan akhir; verifikasi artefak runtime rollback berjalan tumpang tindih dengan peninjauan SDK konsumen dan source-watch sehingga artefak yang dipertahankan tetap terverifikasi tanpa membuat inspeksi berjalan secara serial. Pemeriksaan ulang yang mendapati kesehatan lebih buruk akan menolak pembaruan sebelum admisi atau perubahan proses dan membiarkan rencana yang ditinjau tetap utuh. Kesehatan yang lebih baik saja tidak mengubah digest peninjauan. Pemeriksaan generasi, konfigurasi, peran runtime, dan infrastruktur tetap berlaku; rotasi worker masih dapat membatalkan validitas generasi atau inventaris yang telah ditinjau.

Penerimaan akhir mencakup semua peran, kesiapan aplikasi, source watch, peluncuran yang dipertahankan, Console, dan infrastruktur native di bawah satu tenggat observasi tunggal. Kesiapan startup sementara berbeda dari kepemilikan yang berkonflik dan hasil yang tidak diketahui. Observasi yang kehabisan waktu atau hilang mempertahankan tanda terima yang belum terkonfirmasi; gunakan `runtime update reconcile <digest>` untuk menerima kandidat yang melayani dan telah terobservasi sepenuhnya tanpa memulai ulang lagi. Lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates) untuk keputusan dan perintah pemulihan.

Instalasi layanan native selesai sebelum RPC backend siap. Selama observasi startup yang ditinjau, JSON `status` melaporkan `DAEMON_UNAVAILABLE` dan ketiadaan terstruktur (`stopped`, `stale`, `silent`, atau `unknown`). Tiga status pertama tetap tertunda dalam tenggat bersama; kegagalan transport yang tidak diketahui dan identitas yang berkonflik menghentikan penerimaan. RPC yang tidak tersedia tidak pernah dianggap sebagai keberhasilan atau izin untuk memulai owner lain.

Pada `main` saat ini, cold startup mengelola pembuatan Console melalui layanan siklus hidup yang sama dengan perintah CLI eksplisit. Rencana yang ditinjau memilih Console target untuk pembaruan dan Console sebelumnya yang persis sama untuk pemulihan, termasuk ketika backend pemulihan sementara memiliki versi lain. Console yang sebelumnya dinonaktifkan tetap dinonaktifkan. Pembaruan runtime mengamati hasil ini alih-alih meluncurkan `webapp start` yang bersaing. Handoff backend hangat mempertahankan Console yang sedang melayani. Ketika pemulihan membutuhkan aset Console dari rilis yang berbeda, cold starter harus mengiklankan `coldConsoleProtocol: 1`. Pemulihan memverifikasi kapabilitas tersebut dan artefak Console yang dipertahankan sebelum menghentikan kandidat; starter lama yang tidak mendukungnya membiarkan tanda terima dan proses tetap tersedia untuk diinspeksi.

Pemulihan juga harus berfungsi ketika backend tidak pernah menjadi siap. `xec update local-stage` membangun dan menginstal CLI perbaikan tersegel tanpa memilihnya atau memerlukan backend yang sedang melayani. CLI ini dapat memulihkan tanda terima persis yang lebih lama tanpa mengaktifkan runtime-nya sendiri. Di macOS, jalur pemulihan sempit secara independen memverifikasi owner kandidat yang kosong, menganggur, dan belum diklaim, guardian-nya, artefak yang dipilih, serta bukti proses native. Jalur ini mencatat owner yang akan dipensiunkan tersebut sebelum menghentikan layanannya, lalu menggunakan pemulihan dari rencana awal. Backend yang masih hidup, aplikasi, worker, operasi tertunda, atau identitas proses yang tidak diketahui akan menolak jalur ini. Tanda terima tidak pernah diedit secara manual, dan pemeriksaan pemulihan backend yang melayani tetap berlaku.

Admisi cadangan pembaruan lokal mengikuti tanda terima native yang tahan lama selama penggantian dan pemulihan backend. Jadwal dilanjutkan setelah tanda terima terminal disimpan secara persisten, tanpa notifikasi pelepasan terpisah. Operasi cadangan yang tidak diketahui mempertahankan klaim sumber dayanya; pembaruan runtime yang telah selesai tidak menyelesaikannya.

Pastikan alat pembaruan yang dijalankan mengimplementasikan kontrak ini dan periksa peran runtime yang diamati secara independen; menyiapkan atau menginstal artefak saja tidak mengaktifkannya.

## Kompatibilitas owner {#owner-compatibility}

Amplop RPC yang kompatibel tidak berarti perilaku siklus hidupnya kompatibel. Backend tersegel mendeklarasikan kontrak owner yang dibutuhkannya; owner mengiklankan kontrak yang diimplementasikannya. Kontrak `stackControl@1` saat ini mencakup intensi stack yang tahan lama, pagar admisi, dan terminasi proses yang terkonfirmasi. Penghentian stack dan admisi peluncuran mencakup awalan stack lengkap yang sama, termasuk aplikasi yang dipertahankan dengan nama bersarang lawas. Watch dan pemulihan tidak dapat memulai ulang aplikasi semacam itu selama stack induknya dipagari.

Kontrak owner opsional `executionScopes@1` menggunakan kembali mekanisme tahan lama tersebut untuk `{ project, stack, application? }`. Operasi Netron privat `inspectExecution`, `stopExecution`, dan `enableExecution` mengikat penghentian aplikasi ke generasi peluncurannya dan revisi stack induknya. Pagar child bertahan melintasi restart owner; mengaktifkan induk tidak dapat menghapusnya. Melanjutkan child memerlukan revisi intensi yang diamatinya. Pemulihan stack terinstal menolak child yang dipagari secara terpisah sebelum meluncurkan proses apa pun. Owner versi lama ditolak sebelum terjadi perubahan RPC atau status pemulihan.

Kontrak ini adalah primitif owner. Operasi publik bernama `stop` tetap mengontrol eksekusi saat ini tanpa melakukan commit pagar child yang tahan lama ini; operasi tersebut tidak boleh digunakan untuk menjanjikan eksklusi setelah pemulihan boot. Tidak ada pula pemilih di Console atau CLI untuk mengalihkan satu aplikasi antara pohon kerjanya dan suatu rilis. Mengaktifkannya memerlukan transisi owner, terlepas dari pembaruan backend. Sebelum menurunkan versi owner, rekonsiliasikan pagar child secara eksplisit: owner lawas tidak memahaminya.

Kontrak opsional `stoppedStackReconciliation@1` memungkinkan startup stack lokal eksplisit untuk merekonsiliasi graf aplikasi lengkap dari stack yang dihentikan, baik sumbernya berupa rilis yang dipilih maupun konfigurasi pengembangan yang terdaftar. Owner memvalidasi revisi induk saat ini, setiap generasi yang dipertahankan, dan ketiadaan handle proses yang masih hidup. Owner mencabut source watch yang usang dan hanya memensiunkan registrasi yang tidak ada dalam graf yang dipilih. Log, arsip rilis, infrastruktur, dan stack lainnya tetap utuh. Penghentian dan rekonsiliasi berbagi satu batas eksekusi yang sedang berjalan; startup paralel tidak dapat membuka kembali stack tersebut.

Controller melakukan commit pemilihan rilis SQLite yang sudah ada di balik pagar penghentian tahan lama. Penulisan yang gagal, balasan yang hilang, atau kegagalan watcher membiarkan stack tetap dipagari untuk inspeksi dan percobaan ulang atau rollback eksplisit. Boot/resume otomatis tidak pernah memensiunkan registrasi yang dipertahankan. Kontrak ini bersifat opsional untuk handoff backend; owner versi lama tetap mendukung keanggotaan stack yang tidak berubah dan menolak perubahan graf sebelum controller mengubah pemilihan. Pembaruan owner itu sendiri tetap memerlukan jendela pemeliharaan aplikasi. Lihat [mengubah aplikasi stack lokal](./releases.md#changing-a-local-stacks-applications).

Jalankan **CLI kandidat** dengan `backend upgrade <sealed-dist> --check` sebelum merencanakan aktivasi. Perintah ini memvalidasi identitas owner dan kontrak instans yang dipilih sebelum mendelegasikannya ke guardian atau mengosongkan backend. Pemeriksaan dijalankan lagi sebelum menyiapkan handoff, dan kandidat secara independen memverifikasi owner-nya sebelum mengambil alih kendali. Owner versi lama tanpa deklarasi kapabilitas tidak dapat memenuhi persyaratan baru. Ketidakcocokan versi juga ditolak; nomor versi yang lebih besar tidak diasumsikan kompatibel mundur.

`backend status --json` mengekspos `execution.ownerCapabilities`. Bidang yang tidak ada berarti backend tidak melaporkan kontrak-kontrak ini; objek kosong berarti owner-nya tidak mengiklankan satu pun. `handoffSupported: true` mendeskripsikan mekanisme transfer, bukan kompatibilitas dengan setiap backend di masa mendatang. Jika kontrak yang dibutuhkan tidak ada, biarkan backend saat ini tetap berjalan dan siapkan transisi owner yang terkendali beserta inventaris aplikasi, anggaran kesiapan, dan rollback. Jangan pernah melewati penolakan dengan mengganti file aktif atau mengubah kapabilitas yang diiklankan.

Preflight kandidat memiliki tenggat waktu 30 detik. Kegagalan mempertahankan kode `BACKEND_PREFLIGHT_*` terstruktur beserta hash runtime, PID child, waktu berlalu, fase pemuatan terakhir yang dilaporkan, status keluar, dan stderr yang dibatasi. JSON CLI mempertahankan detail kesalahan yang sama yang dibawa melalui Netron. Pesan progres pemuatan hanya bersifat diagnostik: admisi tetap memerlukan respons protokol yang berhasil. Habis waktu dengan fase `not-reported` berarti tidak ada progres valid yang diterima; hal itu tidak memastikan penyebab tertentu atau membenarkan aktivasi kandidat.

Pembaruan hangat memerlukan `backendHandoffReviewProtocol: 1` pada backend yang melayani dan guardian-nya. `--check --json` mengembalikan admisi hanya-baca yang berisi identitas controller, digest konfigurasi efektif, dan percobaan cadangan yang persis. Perintah ini dapat memeriksa cadangan milik sendiri yang diketahui saat pemulihan berstatus `pending`; perintah ini tidak menerbitkan sertifikat siap, membatalkan pekerjaan, atau mengotorisasi pemensiunan. Hasil yang tidak diketahui, pemulihan, dan operasi asing tetap memblokir peninjauan.

`backend upgrade` mandiri adalah operasi langsung: perintah ini memperoleh admisi baru dalam pemanggilan tersebut. `--check` terpisah adalah inspeksi, bukan persetujuan yang disimpan. Rencana fleet dan local-sync mempertahankan admisi yang telah ditinjau di seluruh pemanggilan.

Penerapan admisi menggunakan pemeriksaan revisi compare-and-set pada jurnal operasi cadangan. Percobaan yang telah ditinjau dan selesai akan diamati tanpa pemutaran ulang. Percobaan baru atau revisi aktif yang berubah memerlukan rencana baru. Setelah pengosongan, controller membekukan checkpoint-nya dan membandingkan registri, definisi efektif, deklarasi infrastruktur yang diselesaikan serta ID native, lingkungan eksekusi, hibah owner, dan inventaris aplikasi dengan hasil peninjauan. Kandidat memeriksa infrastruktur native terhadap checkpoint beku yang persis sama tersebut sebelum pemensiunan. Acknowledgment prepare yang hilang tidak dicoba ulang: periksa tiket asli dan checkpoint sebelum melanjutkan.

## Transisi pertama {#first-transition}

Jalankan `omnitron backend status --json` sebelum merencanakan pembaruan. `mode: coupled` berarti backend memiliki worker-nya secara langsung. Fork dan thread yang sedang berjalan tersebut tidak dapat dipindahkan ke parent lain tanpa mengubah siklus hidupnya. **Transisi pertama memerlukan satu kali restart aplikasi yang terkontrol.** Perintah peningkatan versi akan menolak daemon lama sebelum menguras (draining) atau menghentikan apa pun.

Selama jendela pemeliharaan yang telah disetujui, pertahankan konfigurasi saat ini, registrasi proyek, inventaris yang sedang berjalan, serta build sebelumnya. Gabungkan hal berikut ke dalam konfigurasi daemon yang sudah ada; jangan mengganti pengaturan autentikasi atau aksesnya:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Direktori tersebut harus dimiliki oleh pengguna daemon, memiliki mode `0700`, dan cukup pendek untuk jalur Unix socket (socket terpanjang yang dihasilkan harus muat dalam 100 byte). Checkpoint dan socket menggunakan mode `0600`. Konfigurasi harus dapat diserialisasi; hook yang dapat dieksekusi ditempatkan di dalam modul bootstrap aplikasi.

Mulailah dari artefak backend yang tersegel (sealed) dan verifikasi kesehatan aplikasi, kesiapan (readiness), PID turunan, keanggotaan pool, dan integritas runtime yang terdaftar. Worker bootstrap aplikasi menggunakan adaptor Omnitron dan instans Titan yang terpasang pada aplikasi masing-masing, sehingga mempertahankan identitas DI secara independen dari pohon dependensi backend (entri modul kelas juga menerima konstruktor `RootModule` persis yang dimuat di `afterCreate(app, RootModule)`, dan owner tepercaya melampirkan eksekutor penyimpanan klaim-tunggal khusus melalui `@omnitron-dev/omnitron/storage-bootstrap`). Adaptor yang tidak kompatibel atau tidak ada akan ditolak dengan pesan galat eksplisit.

## Build dan penyegelan {#build-and-seal}

Lakukan build dan pengujian di direktori checkout atau staging yang terpisah. Jangan pernah membangun ulang dependensi di bawah aplikasi yang sedang berjalan. Pohon sumber harus bersih dan backend harus berisi `BUILD.json` yang valid.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Freezer menyalin seluruh dependensi runtime yang terpasang dan executable Node saat ini ke dalam pohon direktori baru yang dimiliki oleh akun instans (menyalin paket bernomor dengan konkurensi 4 arah sambil mempertahankan biner Node 22 dan menolak penggabungan ke direktori root yang sudah ada), menulis ulang tautan paket di dalam artefak, dan mencatat hash berkas di `RUNTIME.json`. Proses ini tidak menjalankan skrip instalasi, peningkatan paket, atau operasi jaringan. Argumen opsional `package=compiled-package-directory` memilih paket workspace yang dibangun secara eksplisit; versinya harus cocok dengan grafik dependensi yang terpasang. Simpan artefak tersegel saat ini untuk keperluan rollback. Jika paket menyertakan Console, keluaran lengkapnya harus ada di `webapp/dist/index.html`; direktori `webapp` yang tidak lengkap akan ditolak. Paket headless tidak menyertakan direktori tersebut. Sertakan frontend sebelum penyegelan, alih-alih memodifikasi artefak yang sudah terpasang.

Gunakan executable Node dan CLI milik artefak tersebut saat memulai rilis tersebut:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalasi permanen dan cold start {#permanent-installation-and-cold-start}

`backend upgrade` memasang baik kandidat maupun rollback ke penyimpanan permanen instans sebelum menguras backend. Setiap direktori dialamatkan berdasarkan SHA-256 lengkapnya di bawah `$OMNITRON_HOME/runtime/releases/`. Penyalinan tidak pernah memindahkan atau menulis ulang rilis yang sedang berjalan. Executable Node, backend, dan seluruh dependensi yang disalin divalidasi ulang sebelum publikasi dan eksekusi; direktori yang sudah ada dengan isi berbeda akan ditolak.

Pemilih startup (startup selector) disimpan secara transaksional di `runtime/state.db`, menggunakan penyimpanan status daemon yang sudah ada dengan durabilitas penuh SQLite. Penyimpanan ini mencatat rilis saat ini, rilis sebelumnya, revisi pemilih, dan rilis peluncur (launcher) yang disematkan secara terpisah. Sewa instalasi eksklusif (exclusive installation lease) mencegah beberapa proses upgrade atau pemilih berjalan bersamaan; sewa dari installer yang mati dapat dipulihkan. Cold startup berbagi sewa tersebut hingga daemon selesai diinisialisasi, sehingga menutup race condition antara pemilihan versi dan berkas PID.

Setelah peningkatan versi pertama berhasil, gunakan titik masuk (entry point) yang stabil:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Untuk `OMNITRON_HOME` yang berbeda, peluncur berada di direktori `runtime/bin` milik instans tersebut dan mempertahankan jalur instansnya. Peluncur mengikuti rilis yang dipilih dan menggunakan Node milik rilis itu sendiri. Jalur startup normal secara detached maupun foreground juga mematuhi pemilih tersebut. Artefak terpilih yang hilang, termodifikasi, atau tidak kompatibel merupakan galat, bukan fallback implisit ke checkout sumber.

Startup foreground melepaskan sewa instalasi setelah inisialisasi sambil mempertahankan proses daemon tetap berjalan. Peluncur yang meneruskan eksekusi ke runtime terpilih akan menunggu proses tersebut dan mempertahankan kode keluar (exit status)-nya. Kualifikasi CLI bawaan mencakup startup detached, startup foreground terpasang, dan penerusan dari runtime lain, termasuk shutdown RPC serta pemanggilan berulang terhadap daemon yang sudah berjalan.

Untuk menyiapkan instalasi saat backend dan execution owner sedang berhenti:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` hanya menyalin dan memverifikasi. `select` menolak backend atau owner yang sedang berjalan, aktivasi yang belum selesai, serta transisi migrasi yang tidak kompatibel. Gunakan `upgrade` untuk instalasi residen yang sedang berjalan. Memilih rilis tidak memutar ulang checkpoint handoff lama: cold start normal membaca registri proyek dan konfigurasi saat ini. Owner yang masih hidup dengan aplikasi yang sudah ada tetap memerlukan pemulihan tervalidasi, alih-alih rekonsiliasi saat startup.

Niat aktivasi bersifat persisten sebelum proses penghentian (retirement); pemilih hanya melakukan commit setelah pemeriksaan kesiapan publik dan identitas aplikasi berhasil. Jika koordinator mati atau publikasi gagal, aktivasi yang belum selesai akan memblokir cold startup. `backend recover` dapat memverifikasi dan mengakui penerus yang sudah siap tanpa meluncurkan pengendali kedua; jika tidak, perintah tersebut memulihkan rollback terverifikasi setelah membuktikan bahwa backend tidak ada dan inventaris owner tidak berubah. Diagnostik administratif dan pemulihan tetap dapat diakses melalui peluncur stabil selama kondisi ini. Setelah aktivasi berhasil, rilis manajemen yang teruji menjadi bootstrap pemulihan; kandidat yang gagal tidak dapat menggantikannya. Rollback lama di kemudian hari tetap mempertahankan rilis manajemen yang mumpuni tersebut.

`execution/active-backend.json` tetap menjadi tanda terima diagnostik. Basis data instalasi berfungsi sebagai pemilih startup. Tidak ada penghapusan rilis otomatis: pertahankan rilis terpilih, rilis rollback, rilis peluncur, serta setiap artefak yang masih digunakan oleh owner atau aplikasi. Khususnya, memasang backend permanen tidak memindahkan owner yang sudah berjalan dari artefak asalnya.

## Mengganti backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` memvalidasi artefak kandidat dan artefak rollback tanpa melakukan *drain* permintaan.
Setiap kali infrastruktur yang dipertahankan tersedia (termasuk generasi gateway
*project-checkout* yang dipertahankan), penggantian memverifikasi adopsi **baik** kandidat maupun
rollback sebelum mendelegasikan ke guardian yang sudah ada, dan memverifikasinya kembali terhadap
checkpoint yang dibekukan sebelum penonaktifan (*retirement*), dengan membedakan penolakan kontainer vs. peer melalui
kode masalah bertipe (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Selama
penerimaan pasca-mulai pada alokasi yang berjalan yang tidak berubah dan sepenuhnya cocok,
`probe-pending` (probe native yang usang atau gagal pada generasi yang masih sehat)
menunda penerimaan dalam batas waktu observasi daripada langsung
gagal. `omnitron backend select <sha256> --check`
juga mendukung `--check-return <selected-sha256>` (tidak kompatibel dengan
`--schema-plan`) untuk memverifikasi runtime deployment dan runtime pengembalian, migrasi
dua arah, serta pratinjau infrastruktur *cold-start* langsung dalam satu inspeksi baca-saja
(`returnCheck`), dan melaporkan `directPairRestartProtocol: 1` ketika
penggantian *cold* langsung A→C didukung serta `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) untuk aplikasi yang dikelola oleh controller layanan pengguna yang
memerlukan pengiriman ulang atau inspeksi tanda terima sebelum peralihan pemilik.
`omnitron --json backend install` melaporkan `receiverRetentionProtocol: 1` pada
instalasi penerima administratif dan memancarkan `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) ketika pemeriksaan cadangan pra-penyalinan menolak sebelum
menyalin. Aktivasi mengulangi validasi sebelum penonaktifan. File migrasi basis data yang berubah ditolak secara default. Ekspansi skema master yang kompatibel memerlukan rencana terpisah yang presisi sebagaimana dijelaskan di bawah ini. Penggantian juga memeriksa jurnal migrasi yang ada melalui runner Kysera bersama milik Omnitron sebelum membuka ingress publik. Migrasi yang tertunda, berubah, atau tidak dikenal dan belum disetujui akan menolak kesiapan; pemeriksaan ini tidak pernah membuat riwayat atau menerapkan migrasi. Catatan lama tanpa checksum tetap secara eksplisit tidak terverifikasi oleh `omnitron migrate verify --daemon`. Menerapkan migrasi secara terpisah tidak melewati pemeriksaan kompatibilitas artefak.

Penggantian berlangsung melalui batasan-batasan berikut:

1. Menolak sesi SSH aktif, transfer file, pipeline, dan build rilis. Menyelesaikan (*drain*) panggilan RPC yang sudah diterima, operasi properti, tugas Netron, dan rekonsiliasi infrastruktur hingga balasannya selesai.
2. Memverifikasi dan memasang artefak kandidat/rollback; memvalidasi identitas dan spesifikasi kontainer native. Menangkap kepemilikan proyek, backoff percobaan ulang, konfigurasi pemantauan, dan identitas aplikasi dalam sebuah checkpoint privat.
3. Menjeda polling metrik dan evaluasi peringatan. Menyelesaikan pengumpulan sampel turunan yang diminta dan menyimpan batch yang diterima. Menunggu pekerjaan peringatan yang sedang berjalan hingga selesai. Setelah langkah-langkah ini berhasil, mencatat grant controller baru sebelum mengizinkan mutasi pertamanya. Pemilik memeriksa epoch pada operasi tulis dan konfirmasi (*acknowledgement*).
4. Menonaktifkan hanya layanan backend. Pemilik tetap menjalankan aplikasi dan menangkap log.
5. Memulai kandidat dan mengadopsi infrastruktur yang ada. Membuka RPC publik dan melanjutkan polling metrik setelah kandidat siap.
6. Memverifikasi kesiapan publik, identitas pemilik, epoch, PID aplikasi, waktu mulai, dan jumlah restart. Baru setelah itu menyelesaikan penonaktifan.

**Jika serah terima mengalami timeout sebelum penonaktifan.** Backend yang sedang melayani akan melanjutkan polling.
Periksa `omnitron --json backend installation` untuk melihat aktivasi yang belum selesai dan
`omnitron --json status` untuk melihat generasi pemilik dan aplikasi.
`omnitron --json metrics` menampilkan penulisan terakhir yang sudah di-commit, sampel dalam antrean, dan
jumlah yang dibuang dalam proses ini.

Backend yang sedang melayani yang dibangun dari `0f4b697b` atau turunannya melaporkan apa yang sedang
ditunggu pada batas waktu 30 detik. Misalnya, `child metric sampling` mengidentifikasi
pengambilan yang masih tertunda, `metric storage flush` mengidentifikasi penyimpanan persisten, dan
`writing the firing delivery receipt` mengidentifikasi penulisan basis data setelah peringatan
dikirim. `pendingSamples` dan `writing` menunjukkan antrean metrik pada saat itu.
Persistensi metrik dapat selesai sementara notifikasi masih dalam proses pengiriman.
Build yang lebih lama melaporkan satu timeout metrik tunggal untuk semua penantian ini.

Sebuah pool dapat mengganti worker setelah serah terima sesuai kebijakan daur ulang normalnya. Bandingkan inventaris yang ditangkap pada saat transfer terlebih dahulu. Untuk perubahan PID yang terjadi kemudian, cocokkan ID worker di log pemilik dengan alasan daur ulangnya (misalnya, `max_lifetime`) dan kode keluarnya.

Kandidat yang gagal akan dihentikan dan artefak sebelumnya dijalankan kembali di bawah epoch baru. Rollback tidak menggunakan kembali grant lama. Kegagalan membuktikan identitas atau pelestarian inventaris akan menghentikan pemulihan otomatis daripada menebak proses mana yang harus dihentikan atau diluncurkan ulang.

Layanan yang gagal sebelum membuat kontainer dapat mentransfer status gagalnya ketika inspeksi Docker native mengonfirmasi bahwa kontainer tersebut tidak ada. Checkpoint mengikat ketidakhadiran tersebut secara terpisah dari layanan yang diinginkan dan kesalahannya; kandidat memverifikasinya kembali dan mempertahankan status kegagalan tersebut. Daemon Docker yang tidak tersedia bukanlah bukti ketidakhadiran. Kontainer yang sebelumnya teramati namun hilang, identitas/spesifikasi kontainer yang berubah, atau checkpoint lama tanpa bukti ini tetap menolak transfer. Serah terima tidak memperbaiki infrastruktur atau mengubah layanan yang gagal menjadi sehat.

### Memverifikasi tanda terima mount sebelumnya {#historical-mounts}

Beberapa backend lama mencatat mount sesuai urutan yang dikembalikan oleh Docker.
Selama serah terima, kandidat memeriksa setiap kontainer yang dipertahankan satu kali. Jika
perbandingan kanonis berbeda, kandidat dapat membandingkan tanda terima
sebelumnya secara utuh terhadap pengamatan yang sama dalam urutan aslinya.
Kandidat tidak boleh mencampur format perbandingan antar layanan atau mencoba urutan alternatif.

Setelah cocok, monitor menggunakan perbandingan kanonis. Monitor menyimpan persetujuan
asli untuk pemulihan dan memeriksa sumber daya lagi saat kembali. Jika bukti yang diperlukan
tidak ada, serah terima berhenti. File gateway yang berubah memerlukan
[pembaruan konfigurasi yang ditinjau](./releases.md#prepare-gateway) secara terpisah. Kontainer yang
berjalan saja tidak dapat membuktikan konfigurasi mana yang dimuat oleh worker-nya.

## Pemulihan setelah backend crash {#recovery-after-a-backend-crash}

Backend residen yang tersegel memelihara jurnal pemulihan privat di samping soket pemilik, di `execution/recovery.db`. Jurnal ini menggunakan kembali penyimpanan SQLite daemon dengan `synchronous=FULL`. Sebelum mengubah pembukuan kepemilikan, backend membatalkan validitas sertifikat sebelumnya secara tahan lama (*durable*); penulisan yang gagal akan menolak mutasi tersebut. Snapshot terakhir tetap tersedia secara privat untuk diagnosis, tetapi tidak pernah diterima sebagai sertifikat pemulihan saat ini.

Setiap lima detik, backend yang sedang tenang membaca pembukuan pemilik, registri proyek, dan infrastrukturnya tanpa melakukan *drain* ingress, menyediakan kontainer, atau menjeda aplikasi. Backend hanya menerbitkan generasi yang stabil tanpa mutasi eksekusi atau operasi siklus hidup yang belum selesai. Sesi SSH aktif, transfer, pipeline, dan build mencegah sertifikasi. Snapshot yang tidak berubah tidak ditulis ulang. `execution.recovery` melaporkan `pending`, `ready`, atau `unavailable` beserta alasannya; operasi yang tertunda bukanlah kegagalan kesehatan aplikasi.

Jalankan `omnitron backend recover` tanpa checkpoint untuk memulihkan backend yang crash dari sertifikatnya saat ini. Perintah ini menolak controller yang masih hidup, aktivasi yang belum selesai, artefak terpilih yang belum terverifikasi atau berbeda, registri proyek yang berubah secara eksternal, grant pemilik/controller yang berubah, atau perbedaan apa pun dalam inventaris aplikasi yang tercatat. Adopsi infrastruktur memeriksa spesifikasi kontainer aktual sebelum kesiapan publik. Pemulihan memperoleh grant berpagar (*fenced grant*) yang baru dan menggunakan jalur penggantian tervalidasi yang sama seperti pembaruan terencana; pemulihan tidak pernah memutar ulang startup aplikasi atau migrasi.

Crash saat mutasi dapat membuat pemulihan tidak tersertifikasi. Inventaris proses yang berubah, termasuk restart aplikasi setelah sertifikat dibuat, juga memerlukan rekonsiliasi alih-alih adopsi otomatis. Gunakan alasan yang dilaporkan dan jurnal privat untuk melakukan investigasi; jangan menghentikan pemilik yang masih hidup agar pemeriksaan lolos. Jika pemulihan itu sendiri terinterupsi setelah menyiapkan grant-nya, instalasi runtime akan mencatat checkpoint serah terima eksplisit untuk `omnitron backend recover /absolute/private/handoff-ID.json`.

Kontrol pemulihan dan peningkatan bertarget tambahan:

- **Rollback kandidat tersertifikasi:** jika backend kandidat sudah menerbitkan
  sertifikat pemulihannya sendiri sebelum pemeriksaan inventaris akhir gagal, pratinjau dan
  terapkan rollback dengan
  `omnitron backend recover <checkpoint> --certified-candidate --check` dan
  `--review <sha256>`.
- **Pemulihan status saat ini secara cold:** setelah penulis yang ditinjau keluar di bawah
  penahanan `unconfirmed`, periksa `omnitron backend installation --recovery`
  (`userServiceBinding`) dan tinjau pemulihan dengan
  `omnitron backend recover --current-state --check` diikuti oleh
  `--review <digest>`.
- **Checkpoint guardian & peningkatan pra-periksa:** siapkan penggantian guardian
  dari checkpoint pemulihan yang ada dengan
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  atau jalankan peningkatan yang terikat pada file pemeriksaan tersimpan dengan
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Pelaporan progres, revalidasi & sinkronisasi lokal otomatis:** atur
  `OMNITRON_UPDATE_PROGRESS=1` untuk mengalirkan event progres berbatas baris baru pada
  stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan lokal
  yang tidak berubah, gunakan `pnpm exec xec update local-auto --status` dan
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (menunggu hingga 60 detik
  di setiap sisi untuk sertifikat pemulihan `pending` transien dengan
  `code: 'execution-busy'` selama shutdown/startup; menggunakan kembali runtime terpasang
  yang terverifikasi dan rencana terpasang yang cocok dari `--dry-run` sebelumnya, membangun
  controller secara inkremental melalui Turbo sembari me-resolve pemverifikasi controller
  dari paketnya sendiri, mematuhi `OMNITRON_DEV_BUILD_ENV` untuk variabel lingkungan
  compiler yang masuk daftar izin secara eksplisit, dan setelah penerimaan menyerahkan pembersihan
  ke worker latar belakang terpisah yang dicatat di `runtime/accepted-cleanup.json`
  sembari melepaskan referensi peran usang di `runtime/local-updates/` hanya
  di sepanjang rantai serah terima pemilik yang diterima tanpa terputus, melaporkan alasan
  retensi terstruktur di bawah `policy` / `reasons`, serta menonaktifkan Console
  referensi yang digantikan setelah verifikasi),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) saat menjembatani backend lokal sebelumnya
  yang lebih tua daripada pemulihan restart gateway checkout, atau
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` untuk peningkatan
  host (termasuk serah terima residen `kind: 'user'` user-manager Linux yang disiapkan
  dengan `xec host-operator --user-pair`, di mana `verifyManagedBoot` membuktikan ulang
  tanda terima terpasang, executable, infrastruktur, dan pohon rilis di seluruh
  restart residen; setelah pembaruan cold cakupan sistem atau pengguna Linux yang terkonfirmasi,
  controller secara otomatis mengirimkan sewa retensi terpisah untuk menonaktifkan
  runtime yang digantikan setelah memverifikasi keempat penyimpanan SQLite lokal dan mengaudit
  `node.runtime.retention`).
- **Kompatibilitas rollback Studio dan Flows:** sebelum mengembalikan controller
  ke rilis tersegel yang lebih lama, periksa `shared/controller-journal-formats.json`
  (`studioProviders: 1`) dan selesaikan (*drain*) atau pagari giliran tim Studio yang aktif,
  sesi adaptor konkuren, dan transfer alur peer; controller yang lebih lama daripada suatu
  format jurnal tidak dapat membuka kembali catatan ruang atau transfer alur yang lebih baru dengan aman.

Jurnal itu sendiri tidak memasang supervisor OS atau menjanjikan pemulihan dari kegagalan pemilik/host. Mode tidak terkelola tetap memerlukan operator atau controller eksternal untuk memanggil pemulihan setelah membuktikan bahwa backend sudah mati.

## Supervisi OS independen {#independent-os-supervision}

Dengan `executionHost.enabled`, `omnitron service install --prepare` menulis rencana yang dapat ditinjau di bawah `runtime/supervision-plan` tanpa menghentikan proses atau memuat layanan OS. Rencana tersebut berisi konfigurasi runtime privat dan kedua definisi layanan. Untuk backend yang masih berjalan, persiapan memerlukan sertifikat pemulihannya saat ini dan mengambil environment dari proses tersebut. Proses ini menunggu hingga 15 detik untuk sertifikat yang tertunda, sembari melepaskan lease instalasi di antara percobaan agar penerbit dapat melanjutkan prosesnya. Setiap percobaan mengulang pemeriksaan admisi; sertifikat harus cocok dengan PID backend saat ini dan runtime yang dipilih. Penungguan yang kedaluwarsa melaporkan penolakan konkret dan tidak menerbitkan rencana parsial. Penungguan ini tidak pernah menghentikan proses atau melewati validasi pemulihan. Instalasi mempertahankan environment yang telah disiapkan selama jeda alih-alih menggantinya dengan nilai dari shell yang menginstal. Owner tidak terkelola yang aktif tidak dapat mengubah kepemilikan layanan OS secara langsung di tempat: selesaikan shutdown awal yang terkendali sebelum menjalankan `omnitron service install`. Instalasi menolak backend atau owner yang sedang berjalan alih-alih menghentikannya secara implisit.

Rencana default menambatkan kedua peran ke runtime yang dipilih. Untuk menyiapkan owner terinstal yang berbeda, gunakan `omnitron service install --prepare --owner-runtime <sha256>`. Verifikator artefak biasa memeriksa byte tersegel, kompatibilitas native, dan kapabilitas eksekusinya terhadap backend yang dipilih. Rencana mencatat kedua hash dan merender setiap peran dari executable-nya sendiri; instalasi memerlukan hash owner dan backend terpilih serta cakupan layanan yang sama. Ini memungkinkan kombinasi pemulihan yang dikualifikasikan secara eksplisit tanpa mengedit berkas layanan yang dihasilkan. Hal ini tidak menetapkan kompatibilitas aplikasi atau skema data: kualifikasikan hal-hal tersebut secara terpisah, termasuk keterbatasan pemantauan sumber (source-watch) apa pun.

Setelah menghentikan instance, ulangi `omnitron service install --prepare` untuk meninjau owner terinstal yang berbeda atau backend yang baru dipilih. Persiapan memvalidasi struktur, instance, direktori eksekusi, cakupan layanan, dan identitas peran native dari rencana yang tersimpan. Persiapan menyalin environment privat yang tersimpan secara persis, termasuk rahasianya, bahkan ketika shell yang melakukan persiapan tidak memiliki variabel terkait. Catatan tersimpan yang tidak valid ditolak; persiapan tidak menggantinya dengan nilai default shell. Tinjau rencana baru sebelum menginstal. Instalasi tetap menolak pilihan owner atau backend yang berubah sampai persiapan eksplisit mencatat pengikatan tersebut.

Persiapan dan instalasi berbagi kunci operasi runtime. Instalasi juga mengharuskan job launchd telah di-unload, atau unit systemd dalam keadaan tidak aktif tanpa job yang mengantre, serta memeriksa ulang bukti proses sebelum menulis berkas aktif. Hasil kueri OS yang tidak diketahui akan menolak instalasi. Untuk jendela pemeliharaan owner yang direncanakan, pertama-tama syaratkan sertifikat pemulihan yang siap, guardian yang siap tanpa operasi tertunda, dan pemilihan runtime yang sudah stabil; sertifikat dapat menjadi siap sebelum handoff selesai.

Untuk jendela pemeliharaan owner, tinjau dan hentikan setiap stack aplikasi dengan `stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan mode yang sama dengan digest tinjauannya. Ini mempertahankan basis data, cache, kontainer stack lainnya, kepemilikan, dan rilis terpilih sekaligus menonaktifkan pelanjutan aplikasi secara tahan lama (durable) dan memagari start watcher/pemulihan. Pastikan proses telah keluar dan setiap tanda terima per-node dikonfirmasi sebelum mematikan layanan owner native. Jangan menggantinya dengan penghentian stack penuh ketika rencana mengharuskan infrastruktur tetap tersedia. Kontainer yang dipertahankan saja tidak membuktikan keamanan pemulihan aplikasi atau skema data; kualifikasikan rilis yang tepat dan pemulihan domain secara terpisah. Setelah owner baru terverifikasi, jalankan rilis yang telah ditinjau secara eksplisit dan periksa kesehatannya. Restart backend atau owner tidak boleh membatalkan penghentian pemeliharaan secara diam-diam.

Owner berjalan di `dev.omnitron.owner` pada macOS atau `omnitron-owner.service` pada Linux. Layanan daemon yang ada menjalankan guardian, yang memiliki semua generasi backend. Layanan ini menggunakan fungsi penggantian dan pemulihan tersertifikasi yang sama seperti CLI. Upgrade dan pemulihan CLI didelegasikan melalui soket Unix privatnya, sehingga penerus yang diluncurkan dari shell tidak dapat lolos dari supervisi OS. Identitas kontrol privat backend yang dipilih menentukan home instance-nya sebelum pencarian supervisor; soket publik kustom tidak pernah dialihkan ke instance default shell pemanggil. Pemulihan memperoleh instance dari checkpoint yang tervalidasi atau jurnal tersertifikasi dan memeriksa direktori eksekusinya. Guardian menolak upgrade atau pemulihan milik instance lain. Tidak ada endpoint HTTP publik yang mengekspos soket ini.

Inspeksi kesehatan guardian berkala bukanlah operasi operator. Satu perintah dapat mereservasi admisi selagi inspeksi baca-saja tersebut selesai, paling lama sepuluh detik. Perintah kedua, pemulihan aktif, atau shutdown akan ditolak. Admisi mengulang pemeriksaan isolasi sebelum memulai pekerjaan. Perintah yang melewati batas waktu tidak pernah dieksekusi di kemudian hari, dan `operationPending` mencakup perintah yang direservasi tersebut. Perbaikan ini berada di dalam guardian: mengganti backend saja tidak dapat memperbarui perilaku admisi guardian yang lebih lama.

Sebelum menerima owner terkelola, backend memverifikasi PID utama launchd/systemd native, induk guardian-nya, dan pada Linux, cgroup owner/backend yang terpisah. Flag konfigurasi atau environment saja tidak dapat membuktikan isolasi. Titik masuk layanan memverifikasi artefak tertambatnya sebelum mengimpor runtime. Kandidat backend tetap berada dalam grup proses guardian; proses owner dan aplikasi tetap berada di layanan mereka yang terpisah.

Jika backend mati, guardian memulihkannya hanya dari checkpoint tersertifikasi atau aktivasi terputus yang tercatat. Jika guardian mati, OS me-restart-nya dan pemeriksaan kepemilikan yang sama berlaku. Percobaan ulang pemulihan menggunakan backoff terbatas dan mempertahankan alasannya ketika status tidak dapat dibuktikan. `omnitron service status` membaca diagnostik guardian bahkan saat backend tidak tersedia; berkas privat `execution/supervisor.log`, `supervisor-state.json`, dan `backend-startup.log` menyediakan bukti yang mendasarinya. Backend yang masih hidup tetapi belum terverifikasi tidak pernah diduplikasi atau dimatikan secara otomatis.

Layanan owner secara sengaja tidak melakukan restart setelah crash pada boot host yang sama. Beberapa aplikasi klasik menggunakan grup proses terpisah, sehingga owner baru tidak dapat berasumsi semua proses pendahulunya telah hilang. Tanda terima tahan lama membedakan shutdown yang bersih, boot host baru, dan kepemilikan yang tidak pasti. Rekonsiliasi proses yang masih bertahan sebelum pemulihan owner; mengubah tanda terima saja bukanlah rekonsiliasi. Perintah normal `omnitron down` menghentikan kedua layanan dan aplikasi, sedangkan `omnitron up` menjalankannya kembali. Restart OS khusus backend mempertahankan aplikasi ketika checkpoint tersertifikasi tersedia.

Untuk cakupan sistem, lakukan persiapan sebagai pemilik instance non-root dengan `omnitron service install --scope system --prepare`, lalu minta administrator menginstal berkas unit yang telah ditinjau pada path yang dilaporkan. Unit sistem menyebutkan akun tersebut secara eksplisit. Jangan menyiapkan runtime aplikasi sebagai root atau menyalin rahasia ke dalam direktif environment unit. Catatan supervisi privat mempertahankan nilai environment runtime yang diperlukan; definisi unit hanya membawa path instance.

### Memigrasi node Linux yang ada {#migrating-an-existing-linux-node}

Daemon yang terkopel memiliki proses aplikasinya. Transisi pertamanya ke layanan sistem independen memerlukan restart aplikasi yang terkendali. Penggantian **backend** berikutnya mempertahankan owner, PID aplikasi, dan pengikatan dependensi runtime. Mengganti owner itu sendiri tetap memerlukan jendela pemeliharaan.

Siapkan salinan tersegel menggunakan executable Node dan dependensi terinstal dari node tersebut. Sebelum menghentikan apa pun, validasi pembaca bootstrap aplikasi, kesehatan operasional, izin soket privat, identitas supervisor native, dan environment tersimpan milik node itu. Simpan konfigurasi lama, definisi unit, registrasi proyek, dan cadangan SQLite online; siapkan unit owner/backend baru serta prosedur rollback yang konkret di samping instalasi yang sedang berjalan.

Penggantian owner juga memerlukan pemeriksaan pemulihan aplikasi dingin (cold application recovery) di kedua arah. Jalankan admisi rilis biasa terhadap registrasi proyek aktual, input konfigurasi, dan arsip terpilih untuk kandidat dan rollback. Handle peluncuran yang dipertahankan oleh aplikasi yang sedang berjalan tidak membuktikan bahwa owner baru dapat memuat rilisnya setelah input tersebut berubah. Pemeriksaan keberhasilan handoff backend saja tidak mengkualifikasikan pemulihan tersebut. Selesaikan pergeseran deklarasi (declaration drift) sebelum jendela pemeliharaan; jangan melewati verifikasi digest selama pemulihan.

Child bootstrap dan pool menggunakan `cwd` yang dideklarasikan aplikasi, dengan fallback ke direktori proyeknya. Berkas persisten seharusnya berada di sana atau di direktori data yang dikonfigurasi secara eksplisit, tidak pernah di dalam runtime owner tersegel. Validasi batasan ini dengan proses child nyata; hash paket yang tidak berubah tidak membenarkan penulisan tak terduga ke pohon runtime terinstal.

Pertahankan akun instance, home, dan pengikatan dependensi aplikasi yang ada. Mengubah instalasi lama milik root ke akun lain adalah migrasi terpisah: hal itu dapat memengaruhi berkas aplikasi, kredensial, dan akses kontainer. Alur otomatis `service install --prepare` tetap mensyaratkan akun non-root untuk instalasi sistem baru. Migrasi yang ditinjau administrator atas instance milik root yang ada harus secara eksplisit mempertahankan identitas tersebut dan path kontrol privat; hal ini tidak mengizinkan daemon kedua atau soket bersama.

Selama jendela yang disetujui, nonaktifkan pemantauan berkas, hentikan aplikasi secara anggun (graceful), verifikasi bahwa prosesnya telah keluar, lalu pensiunkan daemon lama. Aktifkan eksekusi residen, pilih runtime tersegel, dan instal kedua layanan yang disupervisi secara independen. Jalankan owner sebelum backend. Konfirmasikan inventaris aplikasi awal, kesehatan operasional, sertifikat pemulihan yang siap, cgroup native yang terpisah, dan pengiriman log tahan lama sebelum melanjutkan ke node lain.

Rencanakan startup proses dan kesiapan domain secara terpisah. Pemroses stream bisa saja online selagi merekonstruksi jendela observasi yang lengkap; koneksi yang sehat atau PID yang berjalan bukan bukti bahwa output-nya dapat digunakan. Tetapkan anggaran penerimaan dari kebutuhan data aktual beban kerja, latensi startup, dan irama pengambilan sampel. Sebagai contoh, jendela input lima menit mungkin memerlukan satu menit penuh tambahan pada batasnya. Batas waktu kesehatan generik empat menit akan memaksa rollback yang tidak perlu dan menciptakan celah kedua pada input tersebut.

Catat pemeriksaan tertunda terbaru, alasannya, dan waktu tunggu yang telah berlalu. Koneksi yang berhasil di kemudian hari menggantikan galat soket sebelumnya dalam diagnosis; jangan laporkan galat usang tersebut ketika kesehatan domain adalah penghambat sebenarnya. Pertahankan hasil kesehatan asli dan tahan output dependen hingga pemeriksaan lolos. Jangan pernah memalsukan kelengkapan, memutar ulang prakiraan yang terlewat, atau me-restart kolektor yang sehat berulang kali untuk menghilangkan peringatan jendela data. Sertakan persyaratan kesiapan yang sama dalam verifikasi rollback. Jika pemulihan runtime telah berhasil tetapi kesiapan data masih tertunda, laporkan status tersebut secara terpisah dan verifikasi pemulihan sebelum menutup catatan pemeliharaan.

Rollback memulihkan kepemilikan layanan, konfigurasi, dan runtime yang dipertahankan. Rollback harus terlebih dahulu membuktikan bahwa owner baru beserta proses aplikasinya telah berhenti. Simpan log yang baru ditulis, konfirmasi replikasi (replication acknowledgment), dan data aplikasi: jangan menimpa mereka dengan memulihkan snapshot SQLite pra-transisi. Pertahankan runtime dan jurnal eksekusi dari transisi yang gagal untuk diagnosis.

Deployment aplikasi jarak jauh mengenali backend terkelola tersegel yang sudah stabil melalui runtime terpilihnya, induk guardian native, dan cgroup owner/backend yang terpisah. Pemilihan yang usang atau proses yang tidak cocok akan ditolak. Alur kerja `fleet upgrade` yang terkopel menolak node yang disupervisi secara independen sebelum menghentikan atau mengikat ulang aplikasi apa pun. Gunakan `fleet rollout` untuk backend terkelola jarak jauh yang terdaftar dan `backend upgrade <sealed-runtime>/packages/0/dist` untuk supervisor lokal. Pertahankan bundel framework yang masih dirujuk oleh aplikasi.

## Metadata checksum pada migrasi yang sudah ada {#checksum-metadata-on-existing-migrations}

Menambahkan checksum yang dideklarasikan ke migrasi prosedural yang sudah ada tidak mengubah operasi skemanya. Pemeriksaan kompatibilitas bersama yang digunakan oleh pemilihan dingin (cold selection) dan penggantian backend hanya mengizinkan perubahan ini apabila seluruh file dan folder migrasi tidak berubah serta sintaks registri yang dapat dieksekusi identik setelah menghapus properti checksum literal tersebut. Nama, urutan, binding `up`/`down` yang diimpor, serta referensi migrasi SQL harus tetap tidak berubah. Entri dinamis, isi yang berubah, hook, pernyataan tambahan, dan penggantian checksum yang sudah dideklarasikan akan ditolak. Inspeksi mem-parsing registri tanpa mengimpornya atau mengeksekusi kode migrasi.

Guardian versi lama masih membandingkan keseluruhan registri byte demi byte. CLI kandidat menjelaskan keterbatasan ini sebelum mengosongkan (drain) apa pun. Gunakan [transisi guardian yang sudah ada](#updating-the-guardian) untuk memasang guardian dengan `migrationChecksumMetadata: 1`, sambil mempertahankan backend terpilih, pemilik eksekusi (execution owner), dan proses aplikasi. Lalu ulangi `backend upgrade --check` dan transisi backend yang telah ditinjau. Langkah ini tidak memerlukan penggantian pemilik; perubahan kapabilitas pemilik lainnya tetap menjadi operasi pemeliharaan terpisah.

Tidak ada baris riwayat migrasi yang ditulis ulang atau diadopsi oleh pemeriksaan kompatibilitas ini. Checksum historis yang bernilai null tetap tidak diketahui, termasuk waktu eksekusi aslinya. Rollback ke registri yang lebih lama dapat menghapus deklarasi checksum, tetapi tidak pernah menghapus checksum yang tercatat dari basis data. Runtime yang lebih lama tersebut mungkin tidak dapat memverifikasi deklarasi tersebut; hal itu tidak boleh dilaporkan sebagai bukti integritas baru. Perubahan SQL/skema tetap memerlukan rencana skema terpisah di bawah ini.

## Ekspansi skema yang kompatibel {#compatible-schema-expansion}

Perubahan skema dan penggantian backend adalah dua operasi yang terpisah. `omnitron backend schema prepare` membaca basis data master yang sedang berjalan dan menyimpan rencana privat; `omnitron backend schema apply` menerapkan atau melanjutkan rencana tersebut di bawah advisory lock Kysera yang sama seperti migrasi Omnitron normal.

Jika launcher aktif berasal dari versi sebelum perintah ini tersedia, panggil kandidat terverifikasi secara langsung: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Memasang artefak saja tidak otomatis memilihnya atau memperbarui launcher yang sedang berjalan. Setelah aktivasi backend berhasil, launcher stabil akan menggunakan rilis yang dipilih.

Sebelum melakukan persiapan, aktifkan bridge kompatibilitas yang mendukung protokol ekspansi skema 1 sambil mempertahankan registri migrasi yang sudah ada. Untuk layanan independen, perbarui guardian ke rilis yang memahami rencana skema. Kedua langkah ini mempertahankan pemilik eksekusi dan proses aplikasi. Backend lawas tanpa protokol kompatibilitas akan ditolak.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Tahap persiapan memasang kandidat tersegel (sealed candidate) tanpa memilih atau menjalankannya sebagai backend. Mulai Omnitron 0.4.13, tahap ini menggunakan peninjauan kepemilikan terbaru yang sama seperti serah terima backend: cadangan yang dikenal dan dimiliki secara lokal dapat terus berjalan saat basis data diinspeksi. Peninjauan ini tidak membatalkan cadangan maupun mensertifikasi pemulihan. Penerapan skema tetap memerlukan sertifikat pemulihan idle terkini; tidak ada DDL yang diotorisasi hanya oleh tahap persiapan. Rencana tersebut mengidentifikasi kedua hash runtime lengkap, instans, basis data PostgreSQL aktual dan identitas skema, isi migrasi yang tidak berubah, registri berurutan, checksum baru yang tepat, riwayat saat ini, dan pemilik yang dipertahankan. Rencana ini tidak berisi kata sandi basis data. Hanya migrasi yang dideklarasikan secara eksplisit sebagai ekspansi kompatibel mundur (backward-compatible) dalam kebijakan kandidat yang telah ditinjau yang memenuhi syarat. Nama file baru saja tidak cukup. Kebijakan 0.4.13 yang dipublikasikan mencakup hasil tanda terima replikasi, riwayat metrik, lease klaster, dan catatan penerimaan pipeline yang nullable. Setiap kandidat mendeklarasikan ekspansi yang didukungnya di `schema-expansion-policy.ts`. Rollback runtime mempertahankan kolom aditif beserta datanya. Rollback tidak boleh menjalankan down migration destruktif untuk menghapus permintaan yang telah ditinjau atau riwayat pemulihan. Kualifikasikan runtime rollback yang dipertahankan terhadap skema yang diperluas dan proyeksi DTO publiknya.

Tahap penerapan (apply) memverifikasi kembali instans aktif dan pilihan yang sedang berjalan. Tahap ini menerbitkan tanda terima kompatibilitas yang tepat secara persisten **sebelum** mengeksekusi DDL, lalu memeriksa kembali riwayat pada koneksi Kysera yang terkunci. Perolehan kunci basis data dibatasi hingga lima detik per kunci dan pernyataan individual dibatasi hingga enam puluh detik; basis data yang terblokir menghasilkan galat, bukan penantian skema tanpa batas. Interupsi koordinator dapat meninggalkan rencana yang telah disetujui: jalankan ulang perintah `apply` yang sama. Penambahan yang sudah di-commit dikenali dari checksum yang tercatat dan tidak dijalankan ulang. Perubahan riwayat yang tidak terkait, drift, definisi yang hilang, atau basis data yang berbeda akan menghentikan operasi.

Jurnal daemon kini menyimpan checksum konten baru melalui kolom checksum Kysera yang nullable. Nama, stempel waktu (timestamp), dan checksum lawas yang tidak diketahui tetap tidak berubah; hal ini tidak mengesahkan sumber lama secara retroaktif. Inspeksi baca-saja (read-only) tidak pernah membuat kolom tersebut. Selama penyiapan migrasi, Kysera menambahkannya sambil memegang kunci yang sudah ada. Jurnal yang terpasang dan identitas kunci tetap dipertahankan.

Runtime kompatibilitas menerima riwayat migrasi mendatang hanya apabila tanda terima privat cocok dengan artefak imutabelnya sendiri, isi migrasi asli, identitas basis data, dan setiap checksum mendatang yang teramati. Hal ini juga mendukung restart dingin (cold restart) setelah suatu migrasi di-commit tetapi koordinator mati sebelum menandai rencana sebagai selesai. Baris mendatang yang tidak dikenal atau tidak memiliki checksum akan ditolak. Runtime kompatibilitas tidak dapat melakukan rollback terhadap migrasi yang tidak dimilikinya.

Pada build yang memuat `d52ccdde`, peringatan **Linux storage degraded** menambahkan migrasi PostgreSQL `018_host_storage_alert` pada master dan migrasi `002_host_storage_alert` pada node SQLite. Sebelum ekspansi, jalankan backend kompatibel yang dapat membedakan peringatan yang dihasilkan secara lokal dari peristiwa yang diterima dari node terautentikasi. Omnitron memverifikasi penulis (writer) yang dipertahankan dan isi migrasi yang tepat. Peristiwa sebelumnya yang asalnya tidak dapat dipastikan tetap berada dalam riwayat sebagai tidak terverifikasi. Master mengikat skema baru ke kedua runtime tersegel dalam tanda terima lokalnya. Node SQLite menerapkan migrasinya saat startup dan dapat kembali ke backend kompatibel tersebut dengan riwayat lokal yang tetap utuh. [Diagnostik penyimpanan host](./diagnostics.md#host-storage-health)

Untuk kembali ke bridge yang dipertahankan, gunakan `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Skema tetap dalam kondisi diperluas. Baik peningkatan maupun rollback memvalidasi ulang rencana yang diterapkan dan basis data; `--schema-plan` bukanlah penimpaan (override) kompatibilitas umum. Simpan rencana, tanda terima, indeks tanda terima, serta kedua rilis tersegel selama rollback masih diperlukan.

Mulai Omnitron 0.4.13, instans terkelola yang dihentikan dapat memilih runtime terpasang menggunakan bukti penerapan yang sama:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Basis data diinspeksi melalui lingkungan terkelola privat. Biner rollback asli tetap disematkan; kandidat yang telah diperbaiki harus mempertahankan pohon migrasi master dan node target secara lengkap. Persetujuan yang dipublikasikan, identitas basis data, urutan registri, checksum, dan riwayat divalidasi ulang. Inspeksi menggunakan sesi PostgreSQL baca-saja. Tidak ada DDL atau persetujuan baru yang tersirat. Persyaratan layanan-berhenti yang normal dan peninjauan infrastruktur tetap berlaku. Format tersimpan lainnya, seperti cadangan tak dikenal yang telah ditinjau, dapat secara independen melarang backend yang lebih lama meskipun skema SQL-nya kompatibel.

Setelah rollback di tingkat aplikasi, skema aditif mungkin sudah di-commit. Untuk kandidat yang telah diperbaiki dengan **definisi migrasi yang identik**, siapkan pengikatan (binding) baru dari rencana yang dipertahankan dan telah diterapkan:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Tahap persiapan memverifikasi runtime tersegel asli, identitas basis data, urutan registri, isi migrasi, checksum, dan riwayat eksekusi lengkap. Tahap ini mempertahankan baseline asli; checksum lawas yang tidak diketahui tetap tidak diketahui. Penerapan pengikatan baru mengambil kunci migrasi yang sama dan tidak melakukan DDL apabila ekspansi yang ditinjau sudah selesai. Rencana yang belum selesai harus dilanjutkan terlebih dahulu; migrasi baru, riwayat yang berubah, atau runtime rollback asing akan ditolak. Rencana dan tanda terima asli tetap tersedia untuk audit dan rollback.

Alur kerja ini saat ini mencakup ekspansi PostgreSQL master. Transisi SQLite node lokal, perubahan skema destruktif, perubahan urutan, dan penyuntingan isi migrasi yang sudah diterapkan memerlukan peluncuran (rollout) terpisah. Tidak ada endpoint Console publik yang dapat mengeksekusi rencana skema atau artefak lokal.

## Memperbarui guardian {#updating-the-guardian}

`omnitron backend guardian` mengelola guardian secara independen dari pemilihan backend dan execution owner. Untuk layanan pengguna (user service) yang didukung dan layanan sistem Linux milik root yang memenuhi syarat, `omnitron backend guardian prepare` menyimpan rencana dan `omnitron backend guardian apply` menerapkannya atau melanjutkannya:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Teruskan root runtime tersegel ke `guardian prepare`, bukan subdirektori `packages/0/dist`-nya. Direktori hasil kompilasi tersebut merupakan masukan bagi `backend upgrade`; penginstal guardian menyelesaikan berkasnya sendiri dari manifes runtime. Rollback yang ditinjau menggunakan artifak yang tercatat untuk setiap peran ketika rilis-rilis ini berbeda.

Gunakan runtime manajemen yang menyediakan `--check`. Opsi ini membaca rencana yang telah disiapkan dan memeriksa ulang backend yang dipilih, owner, inventaris, operasi yang tertunda, unit native, serta batas penghentian Linux tanpa memulai transisi. Tinjau `phase: prepared` dan `checked: true` sebelum persetujuan. Rencana yang sudah selesai mengembalikan tanda terima sebelumnya dengan `checked: false`, yang bukan merupakan pemeriksaan kesiapan baru. Apply melakukan pemeriksaan tersebut kembali di bawah lease instalasi.

Setelah meninjau bukti terkini, terapkan rencana yang sama secara terpisah.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jika peluncur yang terpasang lebih lama daripada perintah-perintah ini, panggil executable `node` milik kandidat dan `packages/0/dist/cli/omnitron.js` secara langsung. Persiapan memverifikasi dan memasang runtime manajemen tersegel, mencatat berkas unit yang dimuat serta identitas owner/aplikasi saat ini, dan menyimpan rencana privat. Langkah ini tidak menghentikan layanan. Catatan tersebut berisi konfigurasi supervisi dan unit asli untuk pemulihan; jangan memublikasikan isinya.

Backend yang sedang melayani menyediakan jalur soket publiknya melalui layanan kontrol privat terautentikasi miliknya. Membaca konfigurasi ini tidak memerlukan sertifikat pemulihan. Dengan `backupHandoffProtocol: 1`, rencana juga mencatat secara persis upaya pencadangan milik lokal yang boleh dibatalkan oleh transisi. Persiapan dan `--check` hanya menginspeksi operasi-operasi ini. Pemulihan (restore), hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap menjadi pemblokir.

Apply meneruskan referensi yang telah ditinjau ke handoff backend biasa. Sebelum menyiapkan, dan sekali lagi terhadap checkpoint yang dibekukan sebelum memensiunkan guardian lama, transisi memvalidasi ulang artifak backend yang dipilih dan kontrak adopsi. Upaya yang sudah selesai diamati tanpa pemutaran ulang (replay); upaya aktif yang baru atau berubah memerlukan rencana baru. Setelah menguras (drain) pencadangan yang disetujui, backend memperoleh checkpoint ketatnya dan mencatat intensi aktivasi. Baru setelah itu Omnitron menghentikan job OS native milik guardian, mengganti unit dan konfigurasi privatnya, lalu memulai guardian baru. Rilis backend yang ada dipulihkan dengan epoch pengendali baru. Proses owner dan aplikasi tetap berada di job terpisah mereka. Permintaan CLI dan Console dijeda sementara kontrol backend dipulihkan.

Jika balasan persiapan hilang, rencana tetap berstatus `preparing` dengan `prepareBinding` SHA-256 yang dipersistensikan untuk menyematkan ID rencana, hash runtime, PID, revisi pemilihan, grant pengendali, dan digest konfigurasi (dihapus saat dibatalkan). Melanjutkan rencana yang sama harus mengamati tiket pengendali aslinya dan binding yang cocok; proses ini tidak pernah mengulang persiapan yang belum dikonfirmasi atau menyimpulkan keberhasilan dari balasan yang hilang.

Sebuah pool dapat mendaur ulang worker sementara rencana menunggu peninjauan. Jika pemeriksaan baca-saja menolak inventaris yang berubah sebelum pemensiunan, siapkan rencana baru dan tinjau bukti PID serta inventaris barunya. Pertahankan tanda terima lama. Perubahan setelah transisi dimulai memerlukan inspeksi terhadap fase asli dan checkpoint-nya.

Rencana dapat dilanjutkan kembali: jalankan perintah `apply` yang sama setelah terjadi interupsi koordinator. Perintah ini menolak unit yang berubah, owner yang berbeda, inventaris aplikasi yang berubah, atau aktivasi yang berkonflik. Rencana yang telah selesai mengembalikan tanda terima aslinya tanpa memulai proses lain; gunakan `omnitron backend status` untuk melihat status saat ini. Untuk kembali ke guardian sebelumnya, siapkan rencana baru bagi runtime tersegelnya yang dipertahankan. Tidak ada migrasi basis data yang dilakukan, dan pemeriksaan kompatibilitas kandidat backend tetap berlaku.

Penggantian guardian mendukung layanan launchd/systemd pengguna serta layanan sistem Linux milik root dengan unit yang dimuat dan dapat dihentikan secara independen. Untuk cakupan sistem, persiapan memeriksa unit yang terpasang, executable-nya, propagasi penghentian, hook, dan drop-in. Apply memeriksa ulang properti-properti ini dan mempertahankan akun, lingkungan, serta direktori kerja unit tersebut. Siapkan dan tinjau rencana guardian terpisah untuk instalasi yang lebih lama daripada fenced fleet handoff. Pembaruan runtime execution owner tetap memerlukan jendela pemeliharaan aplikasi.

Di Linux, keseluruhan cgroup guardian harus hanya berisi guardian dan backend yang tercatat, tanpa turunan yang terisi. Penolakan melaporkan grup relatif serta PID yang diharapkan/diamati secara terpisah dari status grup yang beku atau ambigu. Inspeksi kesehatan dapat secara singkat memulai proses lain di grup root. Selama persiapan dan pada pemeriksaan batas penghentian pasca-drain di `applySupervisorTransition`, Omnitron dapat menunggu hingga 1,5 detik di antara inspeksi penuh ketika kedua proses asli hadir (`observeServiceFence` dengan callback `revalidate`). Ia memverifikasi masa hidup proses yang sama dan memvalidasi ulang inventaris owner, catatan boot, rencana transisi, pemilihan, dan aktivasi setelah anak proses sementara tersebut keluar sebelum menghentikan unit guardian (tanpa pernah mengulang persiapan, aktivasi, atau pemensiunan). Jika penolakan berlanjut, periksa PID yang dilaporkan. Proses yang hilang, turunan yang terisi, atau status grup yang ambigu akan menggagalkan inspeksi. Peninjauan dan apply langsung memeriksa cakupan saat ini, termasuk pemeriksaan sebelum menghentikan unit.

Kernel mendefinisikan `cgroup.procs` sebagai himpunan proses yang tidak terurut dan dapat mengulang suatu PID selama pembacaan. Pembaca menormalisasi urutan dan entri yang berulang sambil tetap mempertahankan penolakan ketat terhadap proses tambahan atau yang hilang. Masa hidup proses, identitas executable, dan keanggotaan cgroup diperiksa secara independen dua kali; normalisasi tidak menggugurkan pemeriksaan tersebut. Lihat [antarmuka Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Pemantau checkpoint pemulihan mencoba ulang snapshot yang sibuk satu kali setelah 250 ms. Hal ini menghindari pengambilan sampel berulang terhadap pengurasan metrik singkat pada fase yang sama dalam periode lima detik bersama. Owner yang sibuk tidak pernah disertifikasi: generasi pengendali, operasi yang sedang berjalan, dan revisi kepemilikan harus tetap sesuai. Status yang terus-menerus sibuk tetap berstatus `pending`, dan menghentikan pemantau akan membatalkan percobaan ulang yang terjadwal.

## Batas penghentian owner {#owner-shutdown-boundaries}

Pembaruan owner merupakan operasi pemeliharaan yang terpisah dari handoff backend. Kuras aplikasi melalui layanan kontrol owner privat, verifikasi bahwa PID mereka telah keluar, minta penghentian owner secara halus (graceful shutdown), dan tunggu tanda terima bersihnya yang tahan lama sebelum membongkar (unload) atau mengganti layanan native. Batas waktu yang terlampaui (timeout) adalah transisi yang gagal; jangan memulai owner kedua atau melanjutkan ke host berikutnya.

Unit owner systemd baru menggunakan `SendSIGKILL=no` sambil mempertahankan cgroup mereka dan `Restart=no`. Timeout penghentian meninggalkan proses yang belum terselesaikan untuk pemulihan eksplisit; hal itu tidak memberi otorisasi untuk penghentian paksa (forced kill). Unit yang sudah terpasang tetap mempertahankan pengaturan lamanya hingga pembaruan unit yang ditinjau. launchd tetap mempertahankan batas waktu OS yang terbatas: selesaikan penghentian halus privat sebelum membongkar job-nya, alih-alih menetapkan batas waktu penghentian sistem yang tak terbatas.

Owner mencatat tahapan penghentian (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Galat penghentian aplikasi tidak melewatkan upaya terminasi akhir manajer proses. Setiap penghentian aplikasi, pengurasan manajer, terminasi, atau langkah persistensi yang gagal akan mencegah terbentuknya tanda terima bersih; pemanggilan penghentian berulang tetap mempertahankan hasil gagal tersebut. Masa hidup PID native dan grup proses yang kosong tetap harus diverifikasi secara independen. `stopAll` aplikasi publik membiarkan manajer tetap dapat digunakan; hanya owner/lifecycle yang melakukan penghentian terminalnya. Pertahankan tanda terima yang tidak bersih dan jurnal native. Pemulihan memerlukan bukti tentang masa hidup owner yang tercatat, inventaris aplikasi yang dihentikan, dan grup proses OS yang kosong; mengubah tanda terima saja tidak pernah menjadi bukti. Pertahankan bukti tersebut dan tanda terima asli saat mencatat rekonsiliasi eksplisit.

Rekonsiliasi crash eksplisit mendukung launchd di macOS dan layanan sistem systemd di Linux. CLI menyegel pengamatan native sebelum pengurasan yang disetujui secara terpisah, lalu memverifikasinya lagi sebelum menerbitkan pengakuan satu kali pakai (one-use acknowledgment). Persiapan mensyaratkan semua identitas owner sebelumnya yang tercatat terbukti telah hilang dan tidak ada soket owner yang aktif. Backend/guardian yang masih bertahan beserta soketnya tetap berada di inventaris tersegel; hal tersebut tidak menghalangi persiapan rencana yang dapat ditinjau. Mereka harus dihentikan, bersama semua proses dan soket aplikasi yang tercatat, sebelum pengakuan diterbitkan. Persiapan tidak pernah mengizinkan pengurasan atau memulai owner baru. Owner pengganti memeriksa bukti yang sama di bawah kunci kernel deskriptor terwariskan (`lockf` di macOS, `flock` di Linux). Keluarnya helper membuat kunci tetap dipegang oleh Node; matinya proses akan melepaskannya tanpa penghapusan berkas kunci usang. Tanda terima tidak bersih asli tetap utuh, dan catatan konsumsi yang tahan lama mencegah pemutaran ulang lintas publikasi pengakuan yang terinterupsi.

Bukti macOS mengikat domain launchd dan UUID sesi boot, identitas kelahiran PID, turunan yang diamati, grup proses yang dipertahankan, serta soket Unix direktori eksekusi. Bukti ini mencakup worker non-Node. Pembatas host dan masa hidup proses berbagi `kern.bootsessionuuid` yang stabil; perubahan teks `kern.boottime` lawas tidak pernah menjadi bukti reboot. Tanda terima lawas yang kotor tetap dipertahankan dan dapat diikat ke UUID saat ini hanya melalui rekonsiliasi tersegel eksplisit. Tanda terima penghentian lawas yang bersih tetap valid untuk startup biasa; perakitan log tetap mempertahankan penulis lawas aktif yang tidak dapat dibandingkan. Kelahiran proses dikumpulkan dalam UTC melalui satu kontrak identitas bersama untuk pemulihan log, bukti owner native, dan koordinasi rollout. Identitas waktu lokal lawas tetap ambigu selama PID-nya hidup; mengubah zona waktu pengamat tidak dapat membuktikan matinya proses atau melepaskan pembatas pembaruan. Rencana pemulihan macOS baru menggunakan protokol 2, sehingga alat pemulihan versi lebih lama menolaknya alih-alih salah menafsirkan identitas UTC. Gunakan alat pemulihan dan owner terkini untuk rencana semacam itu; owner lawas memerlukan prosedur pemulihan kompatibel yang ditinjau secara terpisah. Jurnal rollout mempertahankan kolom kelahiran lawas bernilai null di samping masa hidup kanonik sehingga backend yang lebih lama secara konservatif mempertahankan penulis aktif selama rollback. Tidak seperti cgroup Linux, grup proses tidak dapat mengungkapkan proses tak tercatat yang melepaskan diri dan berganti induk sebelum pengamatan. Sediakan kohort tercatat yang lengkap dan audit pengurasan secara independen; pengamatan native yang tidak lengkap akan menolak pemulihan. Pemulihan tidak pernah mengirim sinyal ke proses atau mengadopsi handle-nya. Lihat [prosedur pemulihan CLI](./cli.md#recover-after-an-execution-owner-crash).

## Mengubah perutean log owner {#changing-owner-log-routing}

Unit launchd yang dihasilkan oleh Omnitron saat ini mempertahankan stdout terstruktur bersama dengan stderr; systemd menggunakan jurnal native. Lihat [jurnal owner dan supervisor](./observability.md#owner-and-supervisor-journals) untuk jalur dan batas retensi. Unit launchd yang dihasilkan sebelumnya mungkin masih berisi `StandardOutPath=/dev/null`.

Untuk koreksi yang hanya menyangkut pencatatan log, pertahankan runtime owner, executable Node, argumen, lingkungan, dan kebijakan restart yang persis sama. Cadangkan unit yang terpasang dan ubah hanya tujuan stdout-nya. Siapkan rollback sebelum membongkar job: mengubah plist di disk saja tidak memperbaiki stdout owner yang sedang aktif. Hentikan backend dan owner secara halus, verifikasi tanda terima penghentian owner yang bersih, muat ulang job yang telah dikoreksi, lalu pulihkan backend dan inventaris aplikasi yang persis sama. Pastikan catatan JSON baru dan stderr mencapai tujuannya. Jika startup atau kesehatan aplikasi gagal, hentikan job kandidat secara halus dan muat ulang unit yang tersimpan dengan runtime tersemat yang sama. Pertahankan basis data dan data eksperimen; jangan memulihkan snapshot basis data usang di atas penulisan baru. Penghentian owner yang tidak pasti memerlukan rekonsiliasi, bukan owner kedua secara otomatis.

## Klien RPC berumur panjang {#long-lived-rpc-clients}

Backend juga terhubung kembali ke execution owner residen setelah soket privat terputus. Setiap koneksi memeriksa ulang kepemilikan dan izin soket, lalu memverifikasi identitas owner sebelum mengirim kursor event yang dipertahankan, acknowledgment, atau mutasi. Owner yang berbeda tidak pernah diadopsi secara otomatis. Polling observasi menggunakan transport-nya sendiri dengan batas waktu permintaan empat detik; permintaan pemantauan yang lambat tidak dapat menumpuk polling yang terbengkalai atau mengganggu operasi aplikasi yang berjalan lama. Kegagalan acknowledgment memunculkan diagnostik yang terpisah dari kegagalan observasi. Keduanya terselesaikan setelah operasi yang bersangkutan berhasil.

Permintaan observasi yang berlangsung bersamaan berbagi operasi tertunda yang sama. Mengaktifkan pemutaran ulang (replay) akan menunggu operasi tersebut, termasuk persistensi dan acknowledgment, alih-alih kembali lebih awal hanya karena polling berkala sudah berjalan. Penulisan atau acknowledgment yang gagal tetap meninggalkan catatan di jurnal owner dan memunculkan diagnostik pengiriman; selesainya suatu observasi saja bukanlah bukti pengiriman yang tahan lama (durable).

Klien yang dikembalikan oleh `createDaemonClient()` dan klien TCP fleet terhubung kembali pada pemanggilan berikutnya setelah backend terputus. Handle layanan yang diperoleh dengan `client.service(name)` tetap dapat digunakan: setiap pemanggilan me-resolve layanan tersebut terhadap koneksi saat ini. Netron tetap memegang kendali atas penemuan (discovery), serialisasi, properti jarak jauh, dan transport stream.

Pemanggilan `Netron.connect(address)` yang berulang atau bersamaan berbagi satu peer persisten pada instance tersebut. Penggantian eksplisit membatalkan penyambungan ulang terjadwal yang sudah usang. Principal yang terpisah atau koneksi yang dimiliki secara independen memerlukan instance Netron terpisah dengan ID unik.

Handshake transport biner memiliki masa aktif yang terbatas. Pemutusan koneksi langsung menolak koneksi yang belum selesai; menghentikan Netron membatalkan handshake yang tertunda serta timer penyambungan ulang. Pemutusan koneksi yang terlambat dari koneksi sebelumnya tidak dapat menghapus peer pengganti dengan identitas yang sama.

Pemanggilan yang sudah terkirim ketika koneksi gagal langsung ditolak dengan `TransportLostError`, beserta `pendingPacketId`-nya. Ini adalah hasil yang tidak diketahui, bukan batas waktu permintaan (request timeout). **Pemanggilan tersebut tidak pernah diputar ulang secara otomatis:** respons yang hilang tidak membuktikan bahwa mutasi tidak di-commit. Periksa ID operasi atau status saat ini sebelum memutuskan apakah akan mengirim ulang. Live stream dan referensi yang dimiliki oleh koneksi lama harus dibuka kembali oleh konsumernya.

Selama handoff yang tertib, permintaan dan tugas baru menerima penolakan `SHUTTING_DOWN` secara eksplisit sementara pekerjaan yang sudah diterima diselesaikan. Pemutusan paksa tetap dapat membuat balasan tidak tersedia. Pengiriman log dan metrik yang dipersistensikan adalah protokol terpisah: jurnal/outbox mempertahankan ID asli hingga commit basis data terkonfirmasi, sehingga acknowledgment yang hilang dapat diputar ulang dengan aman. Lihat [penangkapan, persistensi, dan pemutaran ulang](./observability.md#capture-persistence-and-replay). Pemanggilan RPC generik, live stream, dan event handler sembarang tidak memperoleh pengiriman yang tahan lama hanya dari penyambungan ulang transport.

Perbarui konsumer yang berjalan lama ke klien ini sebelum mengandalkan penggantian backend. Memperbarui backend tidak dapat menggantikan kode klien yang sudah dimuat di proses lain; konsumer lama yang masih mempertahankan proxy layanan mentah memerlukan restart terkendali secara terpisah dengan dependensi yang sudah diperbarui. Sematkan (pin) dependensi tersebut secara independen dari backend, terutama untuk aplikasi yang memiliki pemeriksaan integritas runtime terdaftar.

## Probe soket berumur pendek {#short-lived-socket-probes}

Titan PM memeriksa berkas soket Unix lama sebelum mempertimbangkan penghapusan. Koneksi yang aktif tetap terbuka hingga sapaan (greeting) server pertama, EOF, atau batas waktu 250 ms yang ditentukan; hanya `ECONNREFUSED` eksplisit pada jalur lama yang tidak memiliki pemilik yang mengizinkan penghapusan. Hal ini mencegah penutupan seketika sebelum aplikasi yang dipertahankan mengirim sapaannya selama startup backend.

Netron juga membatalkan sapaan yang belum terkirim ketika koneksi ditutup dan mengamati hasil penulisannya. Penutupan pra-handshake yang memang diharapkan merupakan event debug; kegagalan penulisan pada koneksi terbuka adalah error dengan `connectionId`, transport, dan `phase: handshake`. Jangan meredam semua error penulisan transport: RPC aplikasi yang gagal memerlukan penilaian pengirimannya sendiri.

## Operasi yang terganggu {#interrupted-operation}

Periksa error dari perintah awal dan direktori eksekusi privat sebelum mengambil tindakan. Jangan pernah mencetak atau memublikasikan isi checkpoint: isinya mencakup konfigurasi yang telah di-resolve dan variabel lingkungan.

| Status | Tindakan |
| --- | --- |
| Membutuhkan status read-only saat RPC publik mati | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` melaporkan fase, `previousAdoptionChecked`, dan `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared`, atau `unconfirmed`) tanpa mengubah status |
| Sudah dipersiapkan, backend asli belum berhenti | `omnitron backend abort /absolute/private/handoff-ID.json` melanjutkannya kembali |
| Backend berhenti atau kandidat gagal; tidak ada backend yang aktif | `omnitron backend recover /absolute/private/handoff-ID.json` memulihkan artefak sebelumnya dengan epoch baru |
| Penerus sudah siap, tetapi publikasi seleksi terganggu | `backend recover` memvalidasi artefak, owner, epoch, dan inventarisnya, lalu mengonfirmasi (acknowledge) proses yang sudah ada tersebut |
| Penahanan `prepared` pengguna macOS terkelola setelah sumber yang dipulihkan memublikasikan `ready` dan keluar | `omnitron --json backend recover --certified-source --check`, lalu `--review <sha256>` untuk mengarsipkan penahanan yang belum terkonfirmasi dan mengotorisasi kelanjutan rilis yang sama |
| Penanda backend milik proses aktif yang tidak terkait atau milik backend aktif asli | Pemulihan menolak pengambilalihan; periksa proses tersebut atau batalkan persiapan yang belum berhenti |
| Owner mati, inventaris berubah, atau checkpoint usang | Pemulihan otomatis ditolak; rekonsiliasikan status aplikasi aktual sebelum merencanakan pemeliharaan |
| Commit jurnal tidak pasti | Pemulihan membaca grant yang tahan lama sebelum menyiapkan epoch lain |

Checkpoint pemulihan menggambarkan penggantian tertentu, bukan cadangan status proyek yang diperbarui terus-menerus. Checkpoint tersebut tidak boleh diputar ulang setelah terjadi perubahan konfigurasi atau aplikasi yang tidak terkait.

Untuk instalasi pengguna macOS terkelola saat backend sebelumnya keluar sementara owner tetap berada dalam status `prepared`, pemulihan prepared-source memerlukan guardian pengganti yang mengiklankan `preparedSourceRecoveryProtocol: 1`. Penggantian guardian memverifikasi baik PID yang telah keluar maupun supervisi launchd yang telah di-unload di antara `bootout` dan `bootstrap`, serta mencatat `started` sebelum `bootstrap` agar melanjutkan langkah yang terganggu tidak pernah mengeluarkan pemanggilan `bootout` atau `bootstrap` ganda. Di bawah penahanan yang tahan lama (durable hold), guardian hanya membatalkan tiket asli yang belum di-commit tersebut dan meminta satu tiket pengganti dengan `controllerId` yang dipersistensikan alih-alih mencoba ulang acknowledgment yang hilang.

Saat memverifikasi infrastruktur yang dipulihkan pada handoff `preparedSource`, probe kesehatan Docker yang membeku karena timeout (`exitCode: -1`) hanya dapat digantikan oleh probe berikutnya yang lolos (`exitCode: 0`) untuk ID kontainer, `startedAt`, status berjalan/sehat yang identik, serta stempel waktu yang bergerak maju secara ketat. `omnitron backend installation --recovery` memisahkan pemeriksaan lingkungan dari pemeriksaan penulis (writer) dan melaporkan kategori `stateMismatch` secara persis (`readiness`, `probe-identity`, `probe-time`, `state`, atau `missing`). Selama kelanjutan `--certified-source`, rotasi worker pool hanya diizinkan apabila keanggotaan aplikasi, generasi, watch, dan jumlah worker cocok serta adopsi infrastruktur native terverifikasi ulang.

## Diagnostik dan akses {#diagnostics-and-access}

`omnitron status --json` menyertakan `execution`; `omnitron backend status --json` melaporkan PID/identitas owner, epoch controller, fase, usia observasi, dan pemblokir. Koneksi owner yang hilang membuat status aplikasi tidak diketahui. Backend tidak menyimpulkan bahwa aplikasi berhenti hanya dari kegagalan saluran kontrol. `execution.connection` melaporkan `connected`, `unavailable`, atau `owner-changed`, stempel waktu observasi terakhir yang berhasil, dan error konkret. Observasi yang berusia lebih dari lima detik dianggap tidak tersedia bahkan sebelum permintaan yang gagal dikembalikan. `omnitron backend status` menggunakan endpoint status kontrol independen jika inventaris aplikasi tidak dapat dibaca. Console Settings → General menampilkan informasi koneksi yang sama dan PID guardian supervisi independen; bilah statusnya melabeli jumlah aplikasi yang dipertahankan sebagai usang (stale) dan memeriksa keterjangkauan backend secara independen.

Ketika owner dan backend sama-sama mengandung `df0cf685`, polling status rutin dan pemeriksaan handoff saling bertukar identitas proses, kesehatan, dan kursor event. Permintaan atas keluaran terbaru suatu aplikasi membaca bagian akhirnya (tail) sesuai permintaan. Selama rolling upgrade, peer yang lebih lama terus menggunakan inventaris lengkap. Perintah `omnitron logs` biasa tetap membaca catatan yang tertangkap, termasuk riwayat yang dipertahankan.

Buffer observasi langsung yang dibatasi milik owner menyimpan 10.000 event. Ini bukanlah arsip log yang tahan lama. Pasangan owner/backend yang telah diperbarui menangkap catatan aplikasi lengkap dalam jurnal SQLite privat, lalu mengonfirmasi ID dan konten secara persis hanya setelah commit basis data dan proyeksi berkas. `capture: legacy-owner` mengidentifikasi jalur volatil yang lebih lama, yang pesan log langsungnya dapat terpotong hingga 4.096 karakter; pembaruan backend saja tidak dapat memperbaikinya. Observasi langsung yang belum di-acknowledge dapat diputar ulang setelah penggantian, dan luapan buffer tetap menjadi diagnostik yang terlihat. Gunakan [status ingesti](./observability.md#interpreting-diagnostics) dan tanda terima replikasi untuk menilai pengiriman yang tahan lama secara independen dari buffer langsung.

Peran manusia viewer, operator, dan administrator, ditambah identitas mesh observer eksplisit, dapat membaca status backend. Aktivasi artefak memerlukan soket Unix administrator lokal. Administrator HTTP tidak dapat memperoleh alamat kontrol privat tersebut. Netron memberlakukan kebijakan metode untuk identitas pemanggil. CLI lokal menggunakan identitas administrator yang diotorisasi OS pada soket Unix. Console menggunakan akun yang sudah masuk melalui HTTP dan WebSocket. Jalur artefak yang dapat dieksekusi hanya diterima melalui antarmuka administratif lokal.

Topologi aplikasi lokal tetap berada di owner. Transport backend publik terhubung kembali melintasi pembaruan. Konsumer eksternal langsung dari layanan aplikasi yang diekspos pada transport Netron daemon sebelumnya tidak otomatis diteruskan ke owner; validasikan integrasi tersebut sebelum mengaktifkan eksekusi residen.

`OMNITRON_HOME=/absolute/instance` memilih direktori status daemon yang terisolasi untuk pengujian atau instance yang dikonfigurasi secara terpisah. Kontainer Console memiliki nama spesifik instance dan label kepemilikan; instance default tetap mempertahankan `omnitron-nginx`. Kontainer lama harus membuktikan kepemilikan melalui mount konfigurasinya sebelum dapat diganti atau dihentikan. Penghentian instance tanpa Console yang diaktifkan tidak pernah menghapus kontainer Console. Jalur aplikasi dan infrastruktur stack tidak dipetakan ulang; listener dan konfigurasi infrastruktur yang berbeda tetap diperlukan. Jangan mengubah `HOME` shell untuk mengisolasi daemon.

## Memutakhirkan armada backend terkelola {#upgrade-a-fleet-of-managed-backends}

Controller mandiri dapat mendistribusikan dan mengaktifkan backend Omnitron pada hingga 128 server Linux jarak jauh yang terdaftar dengan supervisi systemd independen. Semua target harus memiliki kunci host SSH yang disematkan, execution owner yang sehat, dan guardian yang mengiklankan `kernelHandoff@1`. Controller memutakhirkan server sesuai urutan yang diminta dan memverifikasi setiap handoff sebelum menghubungi server berikutnya untuk aktivasi. Proses aplikasi tetap berada di bawah owner yang ada.

Perencanaan armada menjalankan `backend upgrade --check` biasa milik kandidat pada setiap node. Oleh karena itu, CLI, Console, dan pemutakhiran lokal menggunakan kontrak owner, cakupan database yang teruji (attested), dan aturan kompatibilitas migrasi yang sama. Worker mandiri memeriksa registri SQLite miliknya; controller atau worker yang terdaftar juga memeriksa registri PostgreSQL. Metadata checksum yang kompatibel memerlukan guardian yang dapat memverifikasinya. Perubahan skema yang sebenarnya tetap memerlukan transisi database terpisah; armada tidak menerapkan migrasi atau melewati penolakan guardian. Supervisor memvalidasi ulang identitas kandidat dan identitas yang sedang aktif saat menerapkan rencana yang telah ditinjau.

Untuk guardian yang lebih lama, kualifikasikan transisinya di Linux native sebelum jendela pemeliharaan. Jalankan fixture repositori pada host native yang terisolasi atau gunakan alur kerja **Qualify a managed backend handoff** dengan commit serving dan kandidat lengkap serta versi Node target yang tepat. Publikasi GitHub dan npm tidak diperlukan untuk kualifikasi dari sumber lokal yang terverifikasi. Hasilnya harus mengidentifikasi artefak yang tepat dan peran runtime yang sedang diuji; pengujian khusus kontainer tidak mengkualifikasikan supervisi layanan native. Pengujian memulai aplikasi, mengganti guardian, memverifikasi identitas owner, dan menguji pembaruan serta rollback backend sambil memeriksa permintaan dan log aplikasi.
Skenario native lengkap memutakhirkan guardian terlebih dahulu, lalu memverifikasi penggantian dan rollback backend di bawah guardian tersebut, pemulihan dari crash, dan rollback guardian dengan coordinator yang terinterupsi. Skenario `--backend-only` yang terpisah sengaja mempertahankan guardian asli dan hanya mengkualifikasikan operasi yang lebih sempit tersebut.

Fixture native yang sama juga mengkualifikasikan penggantian execution-owner dengan `--owner-roundtrip`. Fixture ini memverifikasi bahwa footprint yang ditinjau berisi tepat aplikasi penghitung privatnya dan tanpa kontainer yang dimiliki, lalu menggunakan penghentian stack terikat digest biasa. Operasi yang sama bekerja dengan backend lama yang dipertahankan dan kandidat; fixture ini tidak mengkualifikasikan ekstensi retensi infrastruktur terpisah. Fixture ini memastikan penghentian bersih owner lama, memilih kandidat melalui CLI publik, dan memulai ulang layanan OS pengujian yang unik. Stack harus tetap berhenti sampai ada perintah mulai yang eksplisit. Fixture mengulangi urutan tersebut untuk rollback, membandingkan jurnal migrasi yang ada secara persis, dan memeriksa bahwa setiap proses pengujian yang tercatat telah keluar. Jurnal produsen dibandingkan dengan baris log SQLite yang tahan lama di kedua pergantian owner: stempel waktu dan teks multibaris harus cocok, tanpa kehilangan atau duplikat. Setiap layanan owner/guardian Linux privat dibatasi hingga 2 GiB memori, satu CPU, dan 128 tugas, termasuk proses turunannya.
Skenario ini memerlukan jeda aplikasi pada instalasi nyata; handoff backend yang berhasil tidak mengkualifikasikan penggantian owner.

Execution owner, guardian, dan serving backend dapat menggunakan tiga runtime yang berbeda. Amati setiap peran secara independen dan kualifikasikan kombinasi pastinya dengan `--initial-guardian` dan `--initial-backend`; keduanya secara default menggunakan artefak owner jika dihilangkan. Rollback memulihkan setiap peran asli. Misalnya, dari root repositori:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Untuk menguji stack pengembangan dan rilis aplikasi yang disematkan melalui penggantian owner yang sama, tambahkan `--application-sdk <installed-package>` dan `--application-sdk-commit <full-sha>` ke perintah tersebut. Ambil SHA dari rilis aplikasi yang telah ditinjau. Sebelum membuat layanan, fixture memverifikasi nama paket yang terpasang, stempel build yang bersih, dan commit. Hasilnya mencatat commit kerangka kerja aplikasi bersama commit dan hash artefak execution owner. Ini mendukung SDK aplikasi yang dirilis secara independen dari controller.

Gunakan artefak sekali pakai yang tersegel yang dibangun untuk host dan versi Node yang tepat. Fixture menggunakan data aplikasi privat dan job launchd/systemd yang unik. Linux memerlukan izin untuk membuat layanan sistemnya yang terisolasi. Kualifikasi GitHub native mencakup penggantian owner dan rollback dengan versi sebelumnya dan versi kandidat yang dipilih; serving owner dengan versi terpisah tetap perlu diperiksa kombinasi peran pastinya sebelum aktivasi.

Untuk proyek yang memerlukan controller MASTER, gunakan fixture yang sama dengan `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Ini adalah mode yang terpisah dari `--owner-roundtrip` dan `--backend-only`. File JSON harus dimiliki oleh pengguna terkait, berupa file reguler, berizin 0600, dan berisi nilai `port` serta `httpPort` secara eksplisit. Siapkan database PostgreSQL loopback terpisah dan teruskan URL-nya sebagai `OMNITRON_DATABASE_URL`. Skenario mengekspor `managedMasterScenario(context)`, menggunakan `context.createClient()` untuk layanan publik, mendaftarkan PID turunannya dengan `context.track(...)`, dan mengembalikan `{ success: true }` hanya setelah asersinya lolos. Fixture umum memegang kendali siklus hidup dan pembersihan owner/guardian native; skenario tidak boleh meluncurkan daemon anonim lain atau menduplikasi migrasi. Fixture database/store eksternal tetap menjadi tanggung jawab pemanggil. `DOCKER_HOST` Unix eksplisit diteruskan ke runtime native dengan pemilih konteks/TLS Docker yang bersaing dibersihkan.

File unit OS fixture dibuat secara eksklusif dan dilacak berdasarkan identitas, isi, dan izinnya. Rencana guardian yang telah diperiksa hanya mengotorisasi penggantian yang persis sama; pembersihan menolak file yang telah diganti. Ini melindungi layanan yang tidak terkait bahkan ketika penyiapan atau transisi terinterupsi. Alat-alat ini adalah perkakas kualifikasi terisolasi, bukan jalur aktivasi produksi alternatif.

Probe ketersediaan yang gagal mencatat fase transisinya, hasil dan durasi HTTP serta owner-RPC secara terpisah, identitas proses yang dikembalikan, dan penundaan event-loop pengamat. Periksa `availability-probe-failed` di output eksekusi dan `probe-failures.jsonl` di direktori fixture yang dipertahankan. Aplikasi juga melaporkan penulisan lambat untuk bukti log yang diharapkan oleh fixture. `availability-final` dan `availability-summary.json` yang dipertahankan tetap menyimpan jumlah probe bahkan ketika fase berikutnya gagal. Coordinator yang terinterupsi menyimpan stdout, stderr, dan galat terminalnya di `coordinator-result.json`; anggaran checkpoint 180 detiknya mencakup verifikasi artefak lengkap. Kegagalan proses turunan dilaporkan segera alih-alih dicoba ulang sebagai kesiapan. Batas waktu probe HTTP dan RPC tetap tidak berubah. Kegagalan ketersediaan tetap menolak kualifikasi bahkan ketika transisi siklus hidup berhasil; retensi log lengkap adalah pemeriksaan terpisah.
Gunakan [prosedur transisi guardian](#updating-the-guardian) untuk instalasi satu kali. Handoff armada dimulai hanya setelah guardian mendukung protokol tersebut. Runtime manajemen pertama harus dipasang melalui jalur native yang terkualifikasi secara terpisah, alih-alih meminta guardian yang lebih lama melakukan handoff armada yang tidak didukung.

### Publikasikan batch ke controller {#publish-the-batch-to-the-controller}

Bangun dan kualifikasi commit Git bersih yang sama untuk setiap arsitektur Linux
dan versi Node persis yang berbeda di dalam fleet. Impor direktori tersegel tersebut
menggunakan akun daemon controller. Sebuah pipeline rilis dapat melakukan langkah ini sekali per
varian. Beberapa server dapat menggunakan kembali satu build yang sama.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Katalog privat mencatat commit sumber, platform target dan versi Node,
SHA-256 runtime, SHA-256 arsip terkompresi, serta jumlah byte. Pengimporan ulang
build yang sama bersifat aman. Runtime yang berbeda untuk commit dan target yang sama
mengharuskan penyelesaian ketidaksesuaian build terlebih dahulu. Publisher dapat menerima
arsitektur asing tanpa mengeksekusi biner Node di dalamnya. Hanya publisher lokal
yang dapat memasok jalur sistem berkas.

Node penerima memvalidasi entri arsip sebelum ekstraksi dan memulihkan izin setiap berkas reguler yang tervalidasi sebelum memverifikasi hash runtime tersegel. Bit eksekusi tetap identik meskipun layanan menggunakan `umask 077`; penerima tidak mengubah mask di seluruh proses. Bit mode khusus, entri yang dapat ditulis oleh grup/lainnya, tautan di luar struktur arsip yang tervalidasi, dan perubahan kepemilikan akan ditolak. Distribusi tidak mengubah runtime yang dipilih maupun memulai backend.

### Distribusikan, tinjau, dan aktifkan {#distribute-review-and-activate}

Untuk canary yang diikuti oleh produksi, substitusikan commit 40-karakter yang sebenarnya
dan nama-nama node yang terdaftar. Tanpa argumen node, controller akan memilih semua
node jarak jauh yang terdaftar berdasarkan urutan nama. Controller lokal memiliki prosedur handoff
tersendiri.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Untuk batch yang telah terkualifikasi dalam jendela terjadwal, distribusi, kualifikasi, dan
aktivasi dapat diminta dari satu perintah.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Dengan `--stage`, controller mencocokkan setiap runtime yang sedang melayani dengan varian katalog
yang persis, mentransfernya melalui koneksi SSH yang terdaftar, dan meminta instalasi penerima
untuk memverifikasi serta menyimpannya. Staging mempertahankan pilihan yang sedang aktif.
Hilangkan `--stage` untuk memeriksa build yang sudah terinstal melalui
`omnitron backend install <runtime>`. Satu target yang terblokir mencegah aktivasi
seluruh rencana. Rencana yang berhasil mencatat artefak rollback yang persis,
kandidat, revisi pilihan saat ini (`preflightSelectionRevision`, dicetak oleh
`fleet rollout status` dan ditampilkan di Console pada **Owner and rollback details**),
PID backend, pemilik, dan inventaris aplikasi.
Rencana ini juga mengikat digest konfigurasi efektif serta ID dan revisi operasi pencadangan
yang persis. CLI dan Console menampilkan izin pembatalan tersebut sebelum penerapan;
arsip cadangan yang telah selesai tetap dipertahankan. Jika transisi sistem Linux skema-5
yang belum dicoba telah diselesaikan secara independen melalui instalasi langsung, rekonsiliasikan dengan
`fleet rollout system-transition observe-external <inboxId> --review <sha256>`
dan hentikan entri jurnal `pending: 'prepare'` yang usang dengan
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Di Console, buka **Nodes → Managed backend updates → Plan update**. Pilih sebuah commit
katalog dan pilih server-server dalam urutan canary, atau pilih secara eksplisit **All
registered remote nodes**. Pilihan yang kosong tidak mengotorisasi seluruh fleet.
Aktifkan **Stage from controller catalog** jika distribusi diperlukan. Tinjau
hasil per server dan pilih **Apply reviewed plan**. Parameter `?rollout=<plan-id>` pada URL Nodes dan `fleet rollout status
<plan-id>` merujuk pada operasi persisten yang sama. CLI dan Console menampilkan status
batch secara keseluruhan dan hasil setiap target. Jika persiapan terblokir, periksa target yang terdampak di Console atau `data.targets[].reason` pada `omnitron --json fleet rollout status <plan-id>`. Alasan tersebut menjelaskan pemeriksaan yang gagal. Misalnya, jika guardian melaporkan ada operasi yang sedang berlangsung, periksa operasi tersebut sebelum menyiapkan rencana baru. Tanda terima asli tetap tersedia di bawah ID-nya.

Panel bundel sumber ruang kerja lanjutan
melaporkan operasi warisan yang terpisah.
Setelah setiap handoff berhasil, controller memeriksa kesiapan aplikasi dan
identitas pemilik lalu melanjutkan ke server berikutnya. Jika prosedur penerimaan Anda
juga mensyaratkan watermark replikasi untuk maju, transaksi publik untuk
berhasil, atau operator untuk memeriksa hasilnya, gunakan satu rencana untuk canary.
Selesaikan pemeriksaan tersebut sebelum mengirimkan rencana kedua untuk server yang tersisa.
Sesi administratif dapat menyiapkan, memulai, dan merekonsiliasi rollout. Akses baca
memungkinkan operator dan pemirsa mengikuti progres. Setiap operasi server memeriksa ulang
otoritas administrator yang memulainya.

Rotasi pool yang sehat dapat mengubah PID atau digest inventaris setelah kualifikasi.
Jika pengiriman belum dimulai, buat rencana baru dan tinjau identitas barunya.
Simpan tanda terima asli untuk audit. Penolakan karena data usang bukanlah bukti bahwa
aktivasi terjadi atau rollback berjalan. Setelah pengiriman, periksa ID
asli. Ikuti operasi yang masih berjalan dan rekonsiliasikan hasil yang tidak pasti
sebelum membuat rencana lain.

Pemulihan otomatis mengikuti hibah controller penerus yang telah terbukti dan mempertahankan
konfigurasi yang ditinjau. Daftar pembatalannya kosong: rollback tidak dapat membatalkan
pencadangan yang dimulai setelah tinjauan awal. Upaya aktif yang baru harus selesai sebelum
rollback dapat dikuras. Rencana historis tanpa penerimaan pencadangan yang ditinjau tetap
dapat dibaca, tetapi tidak dapat diaktifkan; siapkan rencana baru untuk protokol saat ini.

### Kembalikan node yang telah diterima {#reverse-an-accepted-node}

Kembalikan target yang sehat dan telah berhasil diterima menggunakan ID rencana baru. Sebutkan tepat
satu node dan gunakan commit sumber lengkap sebelumnya. Runtime yang dipertahankannya sudah
terinstal, jadi hilangkan `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Periksa JSON sebelum menerapkan. Pastikan ada tepat satu target yang siap serta identitas
pemilik dan PID yang tidak berubah. Nilai `previous`-nya harus cocok dengan runtime yang diterima. Nilai
`candidate`-nya harus cocok dengan SHA-256 lengkap yang disimpan untuk node tersebut dalam tanda terima penerusan.
JSON menampilkan hash secara lengkap.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jika kesiapan mengalami degradasi, hentikan pembaruan lebih lanjut dan periksa pilihan, pemilik, dan
inventaris. Rekonsiliasikan tanda terima yang tidak pasti terlebih dahulu. Rekonsiliasi mengamati
hasilnya tanpa membalikkannya. Rencana pengembalian yang ditolak memerlukan prosedur pemulihan
berpagar (fenced recovery) yang ditinjau secara terpisah.

### Ikuti batch atau pulihkan handoff yang terputus {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Perencanaan mengembalikan sebuah ID sementara kualifikasi terus berjalan. Dengan `--apply`, CLI
menunggu kualifikasi selesai sebelum mengirimkan identitas yang ditinjau. Gunakan `--json`
untuk otomatisasi dan `--request-id <uuid>` ketika pemanggil memerlukan perencanaan yang idempoten.
ID yang sama mengikat commit yang diminta, pilihan node, dan pilihan staging.
Menutup klien setelah pengiriman membiarkan pekerjaan yang diterima tetap berjalan di controller.

Saat aktivasi gagal, controller berhenti mengirimkan ke node berikutnya dan mencatat
hasil yang diamati. Sebelum pengiriman, penolakan membiarkan versi petahana tetap berjalan.
Target berstatus `failed` dapat menggambarkan runtime asli, PID, dan revisi pilihan
yang tidak berubah. Target berstatus `rolled-back` memerlukan bukti aktivasi yang diikuti dengan pengembalian
ke runtime sebelumnya yang disematkan. Sekadar melihat artefak sebelumnya tidak
membuktikan adanya rollback.

Kandidat yang terkonfirmasi dengan kesiapan yang gagal dapat diserahkan kembali ketika guardian
masih memverifikasi kepemilikan. Node yang sebelumnya berhasil tetap mempertahankan versi
yang telah diterimanya. Oleh karena itu, sebuah batch dapat berstatus `failed` sementara target sebelumnya
berstatus `succeeded` dan target berikutnya tidak pernah dikirimkan. CLI dan Console menyimpan hasil
per target ini, termasuk hasil rekonsiliasi otoritatif selama pembacaan
tindak lanjut tidak tersedia.

Tanda terima `uncertain` pasca-pengiriman memblokir rollout baru hingga rekonsiliasi
memeriksa bukti langsung. Rekonsiliasi mengamati node tanpa memutar ulang
handoff atau memperbaiki aplikasi yang tidak sehat. Jika identitas tidak dapat dibuktikan,
operasi tetap berstatus uncertain. Setelah meninjau hasil terminal, buat rencana baru
untuk node-node yang tersisa.

Klaster multi-controller terpilih memerlukan fencing di sisi penerima antar-leader;
alur kerja ini menolak pengiriman dalam konfigurasi tersebut. Pemutakhiran execution
owner, perubahan versi Node, atau penerapan perubahan skema masing-masing memerlukan
transisi yang dikualifikasi secara terpisah. Kontainer Console lokal mengikuti prosedur
publikasi controller-nya.

### Pelestarian berkas unit layanan {#service-unit-file-preservation}

Pemulihan systemd mempertahankan pemilik dan bit izin berkas layanan yang ditinjau,
termasuk di bawah umask proses yang ketat. Proses ini menulis berkas reguler sementara
secara eksklusif, melakukan flush, memeriksa ulang identitas dan isi aslinya, lalu
mengganti berkas secara atomik dan melakukan flush pada direktorinya. Symlink di salah satu jalur
atau perubahan bersamaan akan menolak penggantian tersebut alih-alih mengikuti tautannya.
