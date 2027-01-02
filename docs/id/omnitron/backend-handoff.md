---
id: "id/omnitron/backend-handoff"
slug: "/id/docs/omnitron/backend-handoff"
title: "Penggantian backend"
description: "Mengganti control plane sementara resident owner tetap mempertahankan proses aplikasi."
locale: "id"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "9c5fa5ebfbad2af8"
---

# Penggantian backend {#backend-replacement}

Eksekusi residen memisahkan backend dari proses yang memiliki aplikasi. `omnitron backend upgrade` mengganti backend sementara resident owner tetap mempertahankan PID aplikasi, pool, rute topologi lokal, watcher, dan perekaman log ke disk. Permintaan CLI dan Console dijeda selama penggantian lalu terhubung kembali setelahnya; ini bukanlah ketersediaan control plane tanpa jeda.

Eksekusi residen bersifat opt-in pada POSIX. Eksekusi ini mendukung pengoperasian tak terkelola dan layanan OS terpisah untuk execution owner dan backend guardian. Tata letak layanan tunggal lawas ditolak: melepaskan child process tidak membentuk kepemilikan layanan yang independen. Penggantian owner atau runtime Node-nya tetap memerlukan jendela pemeliharaan aplikasi.

Untuk pengenalan visual mengenai owner, guardian, topologi node, dan terminologi Console, mulailah dengan [panduan arsitektur](./architecture.md).

## Memilih mekanisme pembaruan {#choose-the-update-mechanism}

| Tujuan | Titik masuk | Batasan |
| --- | --- | --- |
| Memperbarui supervisi lokal, Console, dan stack yang tercatat | `runtime update prepare` / `apply` | Meninjau rencana lokal secara menyeluruh dan dapat memulai ulang aplikasi yang tercantum; lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates). |
| Mengganti backend residen lokal | `backend upgrade <sealed-dist>` melalui supervisor lokalnya | Mempertahankan owner dan proses aplikasi. Fleet tidak dapat memperbarui controller yang menginisiasinya. |
| Mengganti backend terkelola jarak jauh | `fleet rollout` atau Console **Nodes → Managed backend updates** | Menggunakan build tersegel dan satu tanda terima yang sama serta persisten di seluruh CLI dan Console. |
| Melakukan bootstrap pada guardian independen versi lama | `backend guardian prepare` bawaan dan `apply` yang telah ditinjau | Jendela terpisah yang telah terkualifikasi sebelum menggunakan `kernelHandoff@1`. Mempertahankan backend dan owner yang dipilih. |
| Mengganti bundel workspace host yang terkopel | `fleet upgrade` atau Console **Advanced · workspace source bundle upgrades** | Menggunakan kontrak host/aplikasi lawas dan dapat memulai ulang aplikasi. Host yang disupervisi secara independen memerlukan jalur backend terkelola. |

Transisi pertama dari daemon yang terkopel ke owner independen tetap memerlukan jendela pemeliharaan aplikasi. Baik rencana fleet maupun pembaruan guardian tidak memindahkan kepemilikan aplikasi ke proses owner yang baru.

Untuk pembaruan runtime lokal, kesehatan setiap aplikasi yang dicatat oleh `prepare` tetap menjadi batas minimum penerimaan selama `apply` hingga penerimaan akhir. Pemeriksaan ulang yang menunjukkan kesehatan lebih buruk akan menolak pembaruan sebelum proses penerimaan (admission) atau perubahan proses dilakukan, serta membiarkan rencana yang telah ditinjau tetap utuh. Kesehatan yang lebih baik saja tidak mengubah digest tinjauan. Pemeriksaan generasi, konfigurasi, peran runtime, dan infrastruktur tetap berlaku; rotasi worker tetap dapat membatalkan validitas generasi atau inventaris yang telah ditinjau.

Penerimaan akhir mencakup semua peran, kesiapan aplikasi, pemantauan sumber (source watch), peluncuran yang dipertahankan, Console, dan infrastruktur bawaan di bawah satu tenggat observasi tunggal. Kesiapan startup sementara berbeda dari konflik kepemilikan dan hasil yang tidak diketahui. Observasi yang kehabisan waktu atau hilang tetap menyimpan tanda terima yang belum terkonfirmasi; gunakan `runtime update reconcile <digest>` untuk menerima kandidat yang telah diamati melayani sepenuhnya tanpa memulai ulang lagi. Lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates) untuk keputusan pemulihan dan perintahnya.

Instalasi layanan bawaan selesai lebih dulu sebelum RPC backend siap. Selama observasi startup yang ditinjau, `status` JSON melaporkan `DAEMON_UNAVAILABLE` dan ketidakhadiran terstruktur (`stopped`, `stale`, `silent`, atau `unknown`). Tiga kondisi pertama tetap berstatus tertunda dalam tenggat bersama; kegagalan transport yang tidak diketahui dan konflik identitas menghentikan penerimaan. RPC yang tidak tersedia tidak pernah diperlakukan sebagai keberhasilan atau izin untuk memulai owner lain.

Pada `main` saat ini, cold startup mengelola pembuatan Console melalui layanan siklus hidup yang sama seperti perintah CLI eksplisit. Rencana yang ditinjau memilih Console target untuk pembaruan dan Console sebelumnya yang persis sama untuk pemulihan, termasuk ketika backend pemulihan sementara memiliki versi yang berbeda. Console yang sebelumnya dinonaktifkan tetap dinonaktifkan. Pembaruan runtime mengamati hasil ini alih-alih meluncurkan `webapp start` yang saling bersaing. Pengalihan (handoff) backend hangat mempertahankan Console yang sedang melayani. Ketika pemulihan memerlukan aset Console dari rilis yang berbeda, cold starter harus mengiklankan `coldConsoleProtocol: 1`. Pemulihan memverifikasi kapabilitas tersebut dan artefak Console yang dipertahankan sebelum menghentikan kandidat; starter lama yang tidak mendukung tetap membiarkan tanda terima dan proses tersedia untuk diperiksa.

Pemulihan juga harus berfungsi ketika backend tidak pernah mencapai kondisi siap. `xec update local-stage` membangun dan menginstal CLI perbaikan tersegel tanpa memilihnya atau memerlukan backend yang sedang melayani. CLI ini dapat memulihkan tanda terima lama secara persis tanpa mengaktifkan runtime-nya sendiri. Pada macOS, jalur pemulihan terbatas memverifikasi secara independen candidate owner yang kosong, menganggur, dan belum diklaim, guardian-nya, artefak yang dipilih, serta bukti proses bawaan. Jalur ini mencatat owner yang akan dihentikan tersebut sebelum menghentikan layanannya, lalu menggunakan pemulihan dari rencana aslinya. Backend, aplikasi, worker yang masih hidup, operasi yang tertunda, atau identitas proses yang tidak diketahui akan menolak jalur ini. Tanda terima tidak pernah disunting secara manual, dan pemeriksaan pemulihan backend yang sedang melayani secara normal tetap berlaku.

Penerimaan pencadangan (backup admission) pembaruan lokal mengikuti tanda terima bawaan yang persisten di seluruh penggantian dan pemulihan backend. Jadwal dilanjutkan kembali setelah tanda terima terminal disimpan secara persisten, tanpa notifikasi pelepasan terpisah. Operasi pencadangan yang tidak diketahui tetap mempertahankan klaim sumber dayanya; pembaruan runtime yang telah selesai tidak menyelesaikannya.

Pastikan alat pembaruan yang dijalankan mengimplementasikan kontrak ini dan periksa peran runtime yang diamati secara independen; menyiapkan atau menginstal artefak saja tidak mengaktifkannya.

## Kompatibilitas owner {#owner-compatibility}

Amplop RPC yang kompatibel tidak berarti perilaku siklus hidupnya juga kompatibel. Backend tersegel mendeklarasikan kontrak owner yang dibutuhkannya; owner mengiklankan kontrak yang diimplementasikannya. Kontrak `stackControl@1` saat ini mencakup intent stack yang persisten, admission fence, dan penghentian proses yang terkonfirmasi. Penghentian stack dan admission peluncuran mencakup prefiks stack lengkap yang sama, termasuk aplikasi yang dipertahankan dengan nama bersarang (nested name) lawas. Watch dan pemulihan tidak dapat memulai ulang aplikasi semacam itu selama stack induknya masih dibatasi (fenced).

Kontrak owner opsional `executionScopes@1` menggunakan kembali mekanisme persisten tersebut untuk `{ project, stack, application? }`. Operasi Netron privat `inspectExecution`, `stopExecution`, dan `enableExecution` mengikat penghentian aplikasi ke generasi peluncurannya dan revisi stack induknya. Child fence bertahan melewati restart owner; mengaktifkan induk tidak dapat menghapusnya. Melanjutkan child memerlukan revisi intent yang teramati. Pemulihan stack terinstal menolak child yang dibatasi (fenced) secara terpisah sebelum meluncurkan proses apa pun. Owner versi lama ditolak sebelum terjadi perubahan RPC atau status pemulihan.

Kontrak ini adalah primitif owner. Operasi publik bernama `stop` tetap mengendalikan eksekusi saat ini tanpa menyimpan child fence persisten ini; operasi tersebut tidak boleh digunakan untuk menjanjikan eksklusi setelah pemulihan boot. Tidak ada pula pemilih Console atau CLI untuk mengalihkan satu aplikasi antara working tree dan rilisnya. Mengaktifkannya memerlukan transisi owner, terlepas dari pembaruan backend. Sebelum menurunkan versi (downgrade) owner, rekonsiliasi child fence secara eksplisit: owner lawas tidak memahaminya.

Kontrak opsional `stoppedStackReconciliation@1` memungkinkan start stack lokal eksplisit untuk merekonsiliasi graf aplikasi lengkap dari stack yang dihentikan, baik sumbernya berasal dari rilis yang dipilih maupun konfigurasi pengembangan yang terdaftar. Owner memvalidasi revisi induk saat ini, setiap generasi yang dipertahankan, dan ketiadaan handle proses yang masih hidup. Kontrak ini mencabut source watch yang usang dan hanya memensiunkan registrasi yang tidak ada dalam graf yang dipilih. Log, arsip rilis, infrastruktur, dan stack lainnya tetap utuh. Penghentian dan rekonsiliasi berbagi satu batas eksekusi in-flight; start paralel tidak dapat membuka kembali stack tersebut.

Controller melakukan commit terhadap pilihan rilis SQLite yang ada di balik stop fence persisten. Penulisan yang gagal, balasan yang hilang, atau kegagalan watcher membiarkan stack tetap dibatasi (fenced) untuk inspeksi dan percobaan ulang atau rollback eksplisit. Boot/resume otomatis tidak pernah memensiunkan registrasi yang dipertahankan. Kontrak ini bersifat opsional untuk pengalihan (handoff) backend; owner versi lama tetap mendukung keanggotaan stack yang tidak berubah dan menolak perubahan graf sebelum controller mengubah pilihan. Memperbarui owner itu sendiri tetap memerlukan jendela pemeliharaan aplikasi. Lihat [mengubah aplikasi pada stack lokal](./releases.md#changing-a-local-stacks-applications).

Jalankan **CLI kandidat** dengan `backend upgrade <sealed-dist> --check` sebelum merencanakan aktivasi. Perintah ini memvalidasi identitas dan kontrak owner dari instance yang dipilih sebelum mendelegasikannya ke guardian atau mengosongkan (draining) backend. Pemeriksaan dijalankan lagi sebelum menyiapkan pengalihan (handoff), dan kandidat secara independen memverifikasi owner-nya sebelum mengambil alih kendali. Owner versi lama tanpa deklarasi kapabilitas tidak dapat memenuhi persyaratan baru. Ketidakcocokan versi juga ditolak; nomor versi yang lebih besar tidak diasumsikan kompatibel ke belakang.

`backend status --json` mengekspos `execution.ownerCapabilities`. Field yang tidak ada berarti backend tidak melaporkan kontrak-kontrak ini; objek kosong berarti owner-nya tidak mengiklankan apa pun. `handoffSupported: true` menjelaskan mekanisme transfer, bukan kompatibilitas dengan setiap backend di masa mendatang. Jika kontrak yang dibutuhkan tidak ada, biarkan backend saat ini tetap berjalan dan siapkan transisi owner yang terkendali dengan inventaris aplikasi, anggaran kesiapan (readiness budget), dan rollback. Jangan pernah memintas penolakan dengan mengganti file yang aktif atau mengubah kapabilitas yang diiklankan.

Preflight kandidat memiliki tenggat waktu 30 detik. Kegagalan menyimpan kode `BACKEND_PREFLIGHT_*` terstruktur beserta hash runtime, PID child, waktu berlalu, fase pemuatan terakhir yang dilaporkan, status keluar (exit status), dan stderr yang dibatasi. JSON CLI mempertahankan detail kesalahan yang sama yang dibawa melalui Netron. Pesan progres pemuatan hanya bersifat diagnostik: penerimaan (admission) tetap memerlukan respons protokol yang berhasil. Timeout dengan fase `not-reported` berarti tidak ada progres valid yang diterima; hal itu tidak memastikan penyebab tertentu atau membenarkan aktivasi kandidat.

Pembaruan hangat (warm update) memerlukan `backendHandoffReviewProtocol: 1` pada backend yang sedang melayani dan guardian-nya. `--check --json` mengembalikan penerimaan (admission) baca-saja yang berisi identitas controller, digest konfigurasi efektif, dan percobaan pencadangan (backup) yang persis. Perintah ini dapat memeriksa pencadangan milik sendiri yang diketahui saat pemulihan berstatus `pending`; perintah ini tidak menerbitkan sertifikat siap, membatalkan pekerjaan, atau mengotorisasi penghentian. Hasil yang tidak diketahui, pemulihan (restore), dan operasi asing tetap memblokir tinjauan.

Perintah mandiri `backend upgrade` adalah operasi langsung: perintah ini memperoleh penerimaan (admission) baru dalam pemanggilan tersebut. `--check` yang terpisah adalah inspeksi, bukan persetujuan yang disimpan. Rencana fleet dan local-sync mempertahankan penerimaan yang telah ditinjau di seluruh pemanggilan.

Penerapan penerimaan (admission) menggunakan pemeriksaan revisi compare-and-set dari jurnal operasi pencadangan. Percobaan yang telah ditinjau dan selesai akan diamati tanpa diputar ulang. Percobaan baru atau revisi aktif yang berubah memerlukan rencana baru. Setelah pengosongan (drain), controller membekukan checkpoint-nya dan membandingkan registri, definisi efektif, deklarasi infrastruktur yang telah di-resolve beserta ID bawaan, lingkungan eksekusi, izin (grant) owner, dan inventaris aplikasi dengan tinjauan tersebut.
Kandidat memeriksa infrastruktur bawaan terhadap checkpoint beku yang persis sama tersebut sebelum penghentian. Acknowledgement prepare yang hilang tidak dicoba ulang: periksa tiket dan checkpoint asli sebelum melanjutkan.

## Transisi pertama {#first-transition}

Jalankan `omnitron backend status --json` sebelum merencanakan pembaruan. `mode: coupled` berarti backend memiliki secara langsung worker-nya. Fork dan thread yang sedang berjalan tersebut tidak dapat dipindahkan ke induk lain tanpa mengubah siklus hidupnya. **Transisi pertama memerlukan satu kali restart aplikasi yang terkendali.** Perintah upgrade menolak daemon lawas sebelum menguras (draining) atau menghentikan apa pun.

Selama jendela pemeliharaan yang disetujui, pertahankan konfigurasi saat ini, registrasi proyek, inventaris yang sedang berjalan, dan build sebelumnya. Gabungkan hal berikut ke dalam konfigurasi daemon yang ada; jangan ganti pengaturan autentikasi atau aksesnya:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Direktori tersebut harus dimiliki oleh pengguna daemon, memiliki mode `0700`, dan cukup pendek untuk path soket Unix (soket terpanjang yang dihasilkan harus muat dalam 100 byte). Checkpoint dan soket menggunakan mode `0600`. Konfigurasi harus dapat diserialisasi; hook yang dapat dieksekusi ditempatkan di dalam modul bootstrap aplikasi.

Mulailah dari artifak backend yang disegel (sealed) dan verifikasi kesehatan aplikasi, kesiapan (readiness), PID turunan, keanggotaan pool, serta integritas runtime yang terdaftar. Worker bootstrap aplikasi menggunakan adaptor Omnitron dan instans Titan yang terpasang di aplikasinya masing-masing, sehingga mempertahankan identitas DI secara independen dari pohon dependensi backend (entri modul kelas juga menerima konstruktor `RootModule` persis yang dimuat di `afterCreate(app, RootModule)`, dan owner tepercaya memasang eksekutor penyimpanan klaim tunggal khusus melalui `@omnitron-dev/omnitron/storage-bootstrap`). Adaptor yang tidak kompatibel atau tidak ada akan ditolak dengan galat eksplisit.

## Bangun dan segel {#build-and-seal}

Lakukan build dan pengujian di checkout terpisah atau direktori staging. Jangan pernah membangun ulang dependensi di bawah aplikasi yang sedang berjalan. Pohon sumber harus bersih dan backend harus berisi `BUILD.json` yang valid.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Freezer menyalin closure dependensi runtime yang terpasang beserta berkas eksekusi Node saat ini ke dalam pohon baru yang dimiliki oleh akun instans (menyalin paket bernomor dengan konkurensi 4-arah sambil mempertahankan biner Node 22 dan menolak penggabungan ke direktori root yang sudah ada), menulis ulang tautan paket di dalam artifak, serta mencatat hash berkas di `RUNTIME.json`. Proses ini tidak menjalankan skrip instalasi, pembaruan paket, atau operasi jaringan. Argumen opsional `package=compiled-package-directory` memilih paket workspace yang dibangun secara eksplisit; versinya harus cocok dengan graf yang terpasang. Simpan artifak yang disegel saat ini untuk rollback. Jika paket menyertakan Console, keluaran lengkapnya harus tersedia di `webapp/dist/index.html`; direktori `webapp` yang tidak lengkap akan ditolak. Paket headless tidak menyertakan direktori tersebut. Sertakan frontend sebelum penyegelan, alih-alih memodifikasi artifak yang sudah terpasang.

Gunakan berkas eksekusi Node dan CLI milik artifak tersebut saat memulai rilis itu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalasi permanen dan cold start {#permanent-installation-and-cold-start}

`backend upgrade` memasang baik kandidat maupun rollback ke dalam penyimpanan permanen instans sebelum menguras (draining) backend. Setiap direktori dialamatkan menggunakan SHA-256 lengkapnya di bawah `$OMNITRON_HOME/runtime/releases/`. Penyalinan tidak pernah memindahkan atau menulis ulang rilis yang sedang berjalan. Berkas eksekusi Node, backend, dan closure dependensi yang disalin divalidasi ulang sebelum publikasi dan eksekusi; direktori yang sudah ada dengan isi berbeda akan ditolak.

Pemilih startup (startup selector) disimpan secara transaksional di `runtime/state.db`, menggunakan penyimpanan status daemon yang ada dengan durabilitas SQLite penuh. Berkas ini mencatat rilis saat ini, rilis sebelumnya, revisi pemilih, dan rilis peluncur (launcher) yang disematkan secara terpisah. Lease instalasi eksklusif mencegah peng-upgrade atau pemilih berjalan bersamaan; lease dari pemasang yang mati dapat dipulihkan. Cold startup berbagi lease tersebut hingga daemon selesai diinisialisasi, menutup kondisi balapan (race condition) antara pemilihan versi dan berkas PID.

Setelah upgrade pertama berhasil, gunakan titik masuk (entry point) yang stabil:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Untuk `OMNITRON_HOME` yang berbeda, peluncur berada di direktori `runtime/bin` instans tersebut dan mempertahankan path instansnya. Peluncur mengikuti rilis yang dipilih dan menggunakan Node milik rilis itu sendiri. Jalur startup normal secara detached maupun foreground juga mematuhi pemilih tersebut. Artifak terpilih yang hilang, dimodifikasi, atau tidak kompatibel merupakan galat, bukan fallback implisit ke checkout sumber.

Startup foreground melepaskan lease instalasi setelah inisialisasi sembari tetap menjaga proses daemon berjalan. Peluncur yang meneruskan ke runtime terpilih akan menunggu proses tersebut dan mempertahankan status keluarannya. Kualifikasi CLI native mencakup startup detached, startup foreground terpasang, dan penerusan dari runtime lain, termasuk shutdown RPC serta pemanggilan berulang terhadap daemon yang sudah berjalan.

Untuk menyiapkan instalasi saat backend dan execution owner dihentikan:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` hanya menyalin dan memverifikasi. `select` menolak backend atau owner yang sedang berjalan, aktivasi yang belum selesai, dan transisi migrasi yang tidak kompatibel. Gunakan `upgrade` untuk instalasi residen yang sedang berjalan. Memilih rilis tidak memutar ulang checkpoint handoff lama: cold start normal membaca registri proyek dan konfigurasi saat ini. Owner yang masih hidup dengan aplikasi yang sudah ada tetap memerlukan pemulihan tervalidasi alih-alih rekonsiliasi startup.

Niat aktivasi bersifat tahan lama (durable) sebelum penghentian (retirement); pemilih melakukan commit hanya setelah pemeriksaan kesiapan publik dan identitas aplikasi. Jika koordinator mati atau publikasi gagal, aktivasi yang belum selesai akan memblokir cold startup. `backend recover` dapat memverifikasi dan mengakui penerus yang sudah siap tanpa meluncurkan pengendali kedua; jika tidak, perintah tersebut memulihkan rollback terverifikasi setelah membuktikan bahwa backend tidak ada dan inventaris owner tidak berubah. Diagnostik administratif dan pemulihan tetap dapat diakses melalui peluncur stabil selama kondisi ini. Setelah aktivasi berhasil, rilis manajemen yang terbukti menjadi bootstrap pemulihan; kandidat yang gagal tidak dapat menggantikannya. Rollback lawas di kemudian hari tetap mempertahankan rilis manajemen yang kapabel tersebut.

`execution/active-backend.json` tetap menjadi tanda terima diagnostik. Basis data instalasi adalah pemilih startup. Tidak ada penghapusan rilis otomatis: pertahankan rilis terpilih, rollback, dan peluncur, serta setiap artifak yang masih digunakan oleh owner atau aplikasi. Secara khusus, memasang backend permanen tidak memindahkan owner yang sudah berjalan dari artifak aslinya.

## Ganti backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` memvalidasi artefak kandidat maupun rollback tanpa menguras (*draining*) permintaan.
Setiap kali infrastruktur yang dipertahankan tersedia (termasuk generasi gateway
checkout proyek yang dipertahankan), penggantian memverifikasi adopsi **baik** kandidat maupun rollback
sebelum mendelegasikan ke guardian yang ada, dan memverifikasinya kembali terhadap checkpoint
yang dibekukan sebelum penghentian (*retirement*), dengan membedakan penolakan kontainer vs. peer melalui
kode masalah bertipe (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Selama
penerimaan pasca-mulai (*post-start acceptance*) pada alokasi berjalan yang tidak berubah dan sepenuhnya cocok,
`probe-pending` (probe native yang usang atau gagal pada generasi yang masih sehat)
menunda penerimaan dalam batas waktu observasi alih-alih langsung
gagal. `omnitron backend select <sha256> --check`
juga mendukung `--check-return <selected-sha256>` (tidak kompatibel dengan
`--schema-plan`) untuk memverifikasi runtime penerapan dan pengembalian, migrasi
dua arah, serta pratinjau infrastruktur cold-start langsung dalam satu inspeksi baca-saja
(`returnCheck`), dan melaporkan `directPairRestartProtocol: 1` saat
penggantian cold A→C langsung didukung serta `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) untuk aplikasi yang dikelola controller layanan pengguna (*user-service*) yang
memerlukan pengiriman ulang baru atau inspeksi tanda terima sebelum pergantian owner.
`omnitron --json backend install` melaporkan `receiverRetentionProtocol: 1` pada
instalasi receiver administratif dan memancarkan `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) saat pemeriksaan cadangan pra-salin menolak sebelum
penyalinan. Aktivasi mengulang validasi sebelum penghentian. File migrasi basis data yang berubah ditolak secara default. Ekspansi skema master yang kompatibel memerlukan rencana terpisah yang tepat seperti yang dijelaskan di bawah ini. Penggantian juga memeriksa jurnal migrasi yang ada melalui runner Kysera bersama milik Omnitron sebelum membuka ingress publik. Migrasi yang tertunda, berubah, atau tidak dikenal dan belum disetujui akan menolak kesiapan; pemeriksaan ini tidak pernah membuat riwayat atau menerapkan migrasi. Catatan lama tanpa checksum tetap secara eksplisit tidak terverifikasi oleh `omnitron migrate verify --daemon`. Menerapkan migrasi secara terpisah tidak melewati pemeriksaan kompatibilitas artefak.

Penggantian berjalan melalui batasan-batasan berikut:

1. Tolak sesi SSH aktif, transfer file, pipeline, dan build rilis. Selesaikan (*drain*) panggilan RPC yang sudah diterima, operasi properti, tugas Netron, dan rekonsiliasi infrastruktur hingga balasannya selesai.
2. Verifikasi dan instal artefak kandidat/rollback; validasi identitas dan spesifikasi kontainer native. Rekam kepemilikan proyek, backoff percobaan ulang, konfigurasi pemantauan, dan identitas aplikasi dalam checkpoint privat.
3. Jeda polling metrik dan evaluasi peringatan (*alert*). Selesaikan pengumpulan sampel turunan yang diminta dan simpan batch yang diterima. Tunggu pekerjaan peringatan yang sedang berjalan hingga tuntas. Setelah langkah-langkah ini berhasil, catat grant controller baru sebelum mengizinkan mutasi pertamanya. Owner memeriksa epoch pada setiap penulisan dan konfirmasi (*acknowledgement*).
4. Hentikan (*retire*) layanan backend saja. Owner tetap menjalankan aplikasi dan menangkap log.
5. Jalankan kandidat dan adopsi infrastruktur yang ada. Buka RPC publik dan lanjutkan polling metrik setelah kandidat siap.
6. Verifikasi kesiapan publik, identitas owner, epoch, PID aplikasi, waktu mulai, dan jumlah restart. Barulah setelah itu selesaikan penghentian.

**Jika handoff kehabisan waktu (*timeout*) sebelum penghentian.** Backend yang sedang melayani akan melanjutkan polling.
Periksa `omnitron --json backend installation` untuk aktivasi yang belum selesai dan
`omnitron --json status` untuk generasi owner serta aplikasi.
`omnitron --json metrics` menampilkan penulisan terakhir yang di-commit, sampel yang mengantre, dan
jumlah yang dibuang dalam proses ini.

Backend yang sedang melayani yang dibangun dari `0f4b697b` atau turunannya melaporkan apa yang sedang
ditunggunya pada batas waktu 30 detik. Misalnya, `child metric sampling` mengidentifikasi
penarikan (*pull*) yang masih tertunda, `metric storage flush` mengidentifikasi persistensi, dan
`writing the firing delivery receipt` mengidentifikasi penulisan basis data setelah peringatan
dikirim. `pendingSamples` dan `writing` menunjukkan antrean metrik pada saat itu.
Persistensi metrik dapat selesai sementara notifikasi masih dalam proses pengiriman.
Build yang lebih lama melaporkan satu timeout metrik tunggal untuk seluruh penantian tersebut.

Sebuah pool dapat mengganti worker setelah handoff berdasarkan kebijakan daur ulang (*recycling*) normalnya. Bandingkan inventaris yang ditangkap pada waktu transfer terlebih dahulu. Untuk perubahan PID yang terjadi kemudian, cocokkan ID worker di log owner dengan alasan daur ulangnya (misalnya, `max_lifetime`) dan kode keluarnya (*exit code*).

Kandidat yang gagal akan dihentikan dan artefak sebelumnya dijalankan di bawah epoch baru. Rollback tidak menggunakan ulang grant lama. Kegagalan membuktikan identitas atau pelestarian inventaris akan menghentikan pemulihan otomatis alih-alih menebak proses mana yang harus dihentikan paksa atau diluncurkan ulang.

Layanan yang gagal sebelum membuat kontainer dapat mentransfer status gagalnya ketika inspeksi Docker native mengonfirmasi bahwa kontainer tersebut tidak ada. Checkpoint mengikat ketiadaan tersebut secara terpisah dari layanan yang diinginkan dan kesalahannya; kandidat memverifikasinya kembali dan mempertahankan kegagalan tersebut. Daemon Docker yang tidak tersedia bukanlah bukti ketiadaan. Kontainer yang sebelumnya teramati namun hilang, identitas/spesifikasi kontainer yang berubah, atau checkpoint lama tanpa bukti ini tetap akan menolak transfer. Handoff tidak memperbaiki infrastruktur atau mengubah layanan yang gagal menjadi sehat.

### Verifikasi tanda terima mount sebelumnya {#historical-mounts}

Beberapa backend lama mencatat mount sesuai urutan yang dikembalikan oleh Docker.
Selama handoff, kandidat memeriksa setiap kontainer yang dipertahankan satu kali. Jika
perbandingan kanonisnya berbeda, kandidat dapat membandingkan seluruh
tanda terima sebelumnya terhadap pengamatan yang sama dalam urutan aslinya.
Kandidat tidak dapat mencampur format perbandingan lintas layanan atau mencoba urutan alternatif.

Setelah cocok, monitor menggunakan perbandingan kanonis. Monitor mempertahankan persetujuan
asli untuk pemulihan dan memeriksa kembali sumber daya saat pengembalian. Jika bukti
yang diperlukan hilang, handoff berhenti. File gateway yang berubah memerlukan
[pembaruan konfigurasi yang ditinjau](./releases.md#prepare-gateway) secara terpisah. Kontainer yang
berjalan saja tidak dapat membuktikan konfigurasi mana yang dimuat oleh worker-nya.

## Pemulihan setelah crash backend {#recovery-after-a-backend-crash}

Backend residen yang tersegel (*sealed*) memelihara jurnal pemulihan privat di samping soket owner, di `execution/recovery.db`. Jurnal ini menggunakan ulang penyimpanan SQLite daemon dengan `synchronous=FULL`. Sebelum mengubah pembukuan kepemilikan, jurnal membatalkan validitas sertifikat sebelumnya secara permanen; penulisan yang gagal akan menolak mutasi tersebut. Snapshot terakhir tetap tersedia secara privat untuk diagnosis tetapi tidak pernah diterima sebagai sertifikat pemulihan saat ini.

Setiap lima detik, backend yang tenang membaca owner, registri proyek, dan pembukuan infrastrukturnya tanpa menguras ingress, melakukan provisioning kontainer, atau menjeda aplikasi. Backend hanya menerbitkan generasi yang stabil tanpa mutasi eksekusi atau operasi siklus hidup yang belum selesai. Sesi SSH aktif, transfer, pipeline, dan build mencegah sertifikasi. Snapshot yang tidak berubah tidak ditulis ulang. `execution.recovery` melaporkan `pending`, `ready`, atau `unavailable` beserta alasannya; operasi yang tertunda bukanlah kegagalan kesehatan aplikasi.

Jalankan `omnitron backend recover` tanpa checkpoint untuk memulihkan backend yang mengalami crash dari sertifikatnya saat ini. Perintah ini menolak controller yang masih hidup, aktivasi yang belum selesai, artefak terpilih yang belum terverifikasi atau berbeda, registri proyek yang diubah secara eksternal, grant owner/controller yang berubah, atau perbedaan apa pun dalam inventaris aplikasi yang tercatat. Adopsi infrastruktur memeriksa spesifikasi kontainer aktual sebelum kesiapan publik. Pemulihan memperoleh grant berpagar (*fenced grant*) yang baru dan menggunakan jalur penggantian tervalidasi yang sama seperti pembaruan terencana; pemulihan tidak pernah memutar ulang startup aplikasi maupun migrasi.

Crash selama mutasi dapat membuat pemulihan tidak tersertifikasi. Inventaris proses yang berubah, termasuk restart aplikasi setelah sertifikat dibuat, juga memerlukan rekonsiliasi alih-alih adopsi otomatis. Gunakan alasan yang dilaporkan dan jurnal privat untuk menyelidiki; jangan hentikan owner yang masih hidup agar pemeriksaan lolos. Jika pemulihan itu sendiri terinterupsi setelah menyiapkan grant-nya, instalasi runtime mencatat checkpoint handoff eksplisit untuk `omnitron backend recover /absolute/private/handoff-ID.json`.

Kontrol pemulihan dan peningkatan (*upgrade*) tertarget tambahan:

- **Rollback kandidat tersertifikasi:** jika backend kandidat sudah menerbitkan
  sertifikat pemulihannya sendiri sebelum pemeriksaan inventaris akhir gagal, pratinjau dan
  terapkan rollback dengan
  `omnitron backend recover <checkpoint> --certified-candidate --check` dan
  `--review <sha256>`.
- **Pemulihan status saat ini dingin (*cold current-state recovery*):** setelah writer yang ditinjau keluar di bawah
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
  `OMNITRON_UPDATE_PROGRESS=1` untuk mengalirkan event progres yang dipisahkan baris baru pada
  stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan lokal
  yang tidak berubah, gunakan `pnpm exec xec update local-auto --status` dan
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (menunggu hingga 60 detik
  di setiap sisi untuk sertifikat pemulihan `pending` sementara dengan
  `code: 'execution-busy'` selama shutdown/startup; menggunakan ulang runtime terinstal
  yang terverifikasi dan rencana tersiap yang cocok dari `--dry-run` sebelumnya, mem-build
  controller secara inkremental melalui Turbo sembari menyelesaikan verifikator controller
  dari paketnya sendiri, mematuhi `OMNITRON_DEV_BUILD_ENV` untuk variabel lingkungan
  kompilator yang diizinkan secara eksplisit dalam allowlist, dan setelah penerimaan menyerahkan pembersihan
  ke worker latar belakang terpisah (*detached*) yang tercatat di `runtime/accepted-cleanup.json`
  sembari melepas referensi peran usang di `runtime/local-updates/` hanya
  di seluruh rantai handoff owner yang diterima tanpa terputus),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) saat menjembatani backend lokal sebelumnya
  yang dibuat sebelum pemulihan restart gateway checkout, atau
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` untuk peningkatan
  host (termasuk handoff residen `kind: 'user'` user-manager Linux yang disiapkan
  dengan `xec host-operator --user-pair`, di mana `verifyManagedBoot` membuktikan ulang
  tanda terima terinstal, file eksekusi, infrastruktur, dan pohon rilis di seluruh
  restart residen).
- **Kompatibilitas rollback Studio dan Flows:** sebelum mengembalikan (*rollback*) controller
  ke rilis tersegel yang lebih lama, periksa `shared/controller-journal-formats.json`
  (`studioProviders: 1`) dan kosongkan (*drain*) atau pagari giliran tim Studio yang aktif, sesi
  adapter bersamaan, dan transfer flow peer; controller lama yang dibuat sebelum suatu
  format jurnal tidak dapat membuka kembali rekaman ruang atau transfer flow yang lebih baru dengan aman.

Jurnal itu sendiri tidak menginstal supervisor OS atau menjamin pemulihan dari kegagalan owner/host. Mode tak terkelola (*unmanaged*) tetap membutuhkan operator atau controller eksternal untuk memanggil pemulihan setelah membuktikan bahwa backend telah mati.

## Supervisi OS independen {#independent-os-supervision}

Dengan `executionHost.enabled`, `omnitron service install --prepare` menulis rencana yang dapat ditinjau di bawah `runtime/supervision-plan` tanpa menghentikan proses atau memuat layanan OS. Rencana tersebut berisi konfigurasi runtime privat dan kedua definisi layanan. Untuk backend yang masih hidup, persiapan memerlukan sertifikat pemulihannya saat ini dan mengambil environment dari proses tersebut. Perintah ini menunggu hingga 15 detik untuk sertifikat yang tertunda, melepaskan lease instalasi di antara percobaan agar penerbit dapat terus berjalan. Setiap percobaan mengulang pemeriksaan admisi; sertifikat harus cocok dengan PID backend saat ini maupun runtime yang dipilih. Penantian yang kedaluwarsa melaporkan penolakan konkret dan tidak menerbitkan rencana parsial. Penantian ini tidak pernah menghentikan proses atau melewati validasi pemulihan. Instalasi mempertahankan environment yang telah disiapkan melewati jeda tersebut alih-alih menggantinya dengan nilai dari shell penginstal. Owner aktif yang tidak terkelola tidak dapat mengubah kepemilikan layanan OS secara langsung di tempat: selesaikan penghentian awal yang terkendali sebelum `omnitron service install`. Instalasi menolak backend atau owner yang sedang berjalan alih-alih menghentikannya secara implisit.

Rencana default menyematkan kedua peran ke runtime yang dipilih. Untuk menyiapkan owner terinstal yang berbeda, gunakan `omnitron service install --prepare --owner-runtime <sha256>`. Verifikator artefak biasa memeriksa byte tersegel, kompatibilitas native, dan kapabilitas eksekusinya terhadap backend yang dipilih. Rencana ini mencatat kedua hash dan merender setiap peran dari executable-nya masing-masing; instalasi memerlukan hash owner, hash backend yang dipilih, dan cakupan layanan yang sama. Hal ini memungkinkan kombinasi pemulihan yang dikualifikasi secara eksplisit tanpa mengedit file layanan yang dihasilkan. Hal ini tidak menetapkan kompatibilitas aplikasi atau skema data: kualifikasikan hal tersebut secara terpisah, termasuk batasan pemantauan sumber (source-watch) apa pun.

Setelah menghentikan instans, ulangi `omnitron service install --prepare` untuk meninjau owner terinstal yang berbeda atau backend yang baru dipilih. Persiapan memvalidasi struktur rencana yang tersimpan, instans, direktori eksekusi, cakupan layanan, dan identitas peran native. Langkah ini menyalin environment privat yang tersimpan secara persis, termasuk rahasianya (secrets), bahkan ketika shell yang melakukan persiapan tidak memiliki variabel terkait. Catatan tersimpan yang tidak valid akan ditolak; persiapan tidak menggantinya dengan nilai default shell. Tinjau rencana baru sebelum menginstal. Instalasi tetap menolak pilihan owner atau backend yang berubah hingga persiapan eksplisit mencatat pengikatan tersebut.

Persiapan dan instalasi berbagi kunci operasi runtime. Instalasi juga mengharuskan job launchd telah di-unload, atau unit systemd dalam keadaan tidak aktif tanpa job yang mengantre, serta memeriksa ulang bukti proses sebelum menulis file aktif. Hasil kueri OS yang tidak diketahui akan menolak instalasi. Untuk jendela pemeliharaan owner yang terencana, pastikan terlebih dahulu adanya sertifikat pemulihan yang siap, guardian yang siap tanpa operasi tertunda, dan pilihan runtime yang telah stabil; sertifikat dapat menjadi siap sebelum handoff selesai.

Untuk jendela pemeliharaan owner, tinjau dan hentikan setiap stack aplikasi dengan `stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan mode yang sama dengan digest tinjauannya. Ini mempertahankan basis data, cache, kontainer stack lainnya, kepemilikan, dan rilis yang dipilih sambil menonaktifkan pelanjutan aplikasi secara tahan lama serta membatasi (fencing) dimulainya watcher/pemulihan. Konfirmasikan penghentian proses dan setiap tanda terima per-node sebelum mematikan layanan owner native. Jangan menggantinya dengan penghentian stack penuh ketika rencana mengharuskan infrastruktur tetap tersedia. Kontainer yang dipertahankan saja tidak membuktikan keamanan pemulihan aplikasi atau skema data; kualifikasikan rilis yang tepat dan pemulihan domain secara terpisah. Setelah owner baru terverifikasi, mulai rilis yang telah ditinjau secara eksplisit dan periksa kesehatannya. Restart backend atau owner tidak boleh membatalkan penghentian pemeliharaan secara diam-diam.

Owner berjalan di `dev.omnitron.owner` pada macOS atau `omnitron-owner.service` pada Linux. Layanan daemon yang ada menjalankan guardian, yang memiliki semua generasi backend. Ia menggunakan fungsi penggantian dan pemulihan tersertifikasi yang sama seperti CLI. Upgrade dan pemulihan CLI mendelegasikan melalui soket Unix privatnya, sehingga penerus yang diluncurkan melalui shell tidak dapat lepas dari supervisi OS. Identitas kontrol privat backend yang dipilih menentukan direktori utama instansnya sebelum pencarian supervisor; soket publik kustom tidak pernah dialihkan ke instans default shell pemanggil. Pemulihan memperoleh instans dari checkpoint yang tervalidasi atau jurnal tersertifikasi dan memeriksa direktori eksekusinya. Guardian menolak upgrade atau pemulihan milik instans lain. Tidak ada endpoint HTTP publik yang mengekspos soket ini.

Inspeksi kesehatan guardian secara berkala bukan merupakan operasi operator. Satu perintah dapat mereservasi admisi sementara inspeksi read-only tersebut selesai, paling lama sepuluh detik. Perintah kedua, pemulihan aktif, atau penghentian (shutdown) akan ditolak. Admisi mengulang pemeriksaan isolasi sebelum memulai pekerjaan. Perintah yang melewati batas waktu tidak pernah dieksekusi di kemudian hari, dan `operationPending` mencakup perintah yang direservasi tersebut. Perbaikan ini berada di dalam guardian: mengganti backend saja tidak dapat memperbarui perilaku admisi guardian yang lebih lama.

Sebelum menerima owner terkelola, backend memverifikasi PID utama launchd/systemd native, induk guardian-nya, dan, pada Linux, cgroup owner/backend yang terpisah. Konfigurasi atau flag environment saja tidak dapat menegakkan isolasi. Titik masuk layanan memverifikasi artefak yang disematkan sebelum mengimpor runtime. Kandidat backend tetap berada di grup proses guardian; proses owner dan aplikasi tetap berada di layanannya yang terpisah.

Jika backend mati, guardian memulihkannya hanya dari checkpoint tersertifikasi atau aktivasi terputus yang tercatat. Jika guardian mati, OS me-restart-nya dan pemeriksaan kepemilikan yang sama berlaku. Percobaan ulang pemulihan menggunakan backoff terbatas dan mempertahankan alasannya ketika status tidak dapat dibuktikan. `omnitron service status` membaca diagnostik guardian bahkan saat backend tidak tersedia; file privat `execution/supervisor.log`, `supervisor-state.json`, dan `backend-startup.log` menyediakan bukti yang mendasarinya. Backend hidup yang belum terverifikasi tidak pernah diduplikasi atau dimatikan secara otomatis.

Layanan owner sengaja tidak di-restart setelah crash pada boot host yang sama. Beberapa aplikasi klasik menggunakan grup proses terpisah, sehingga owner baru tidak dapat mengasumsikan semua proses pendahulunya telah hilang. Tanda terima yang tahan lama membedakan penghentian bersih, boot host baru, dan kepemilikan yang tidak pasti. Rekonsiliasi proses yang masih bertahan sebelum pemulihan owner; mengubah tanda terima saja bukanlah rekonsiliasi. `omnitron down` normal menghentikan kedua layanan dan aplikasi, dan `omnitron up` memulainya kembali. Restart OS khusus backend mempertahankan aplikasi ketika checkpoint tersertifikasi tersedia.

Untuk cakupan sistem, lakukan persiapan sebagai pemilik instans non-root dengan `omnitron service install --scope system --prepare`, lalu minta administrator menginstal file unit yang telah ditinjau pada jalur yang dilaporkan. Unit sistem menyebutkan akun tersebut secara eksplisit. Jangan menyiapkan runtime aplikasi sebagai root atau menyalin rahasia (secrets) ke dalam direktif environment unit. Catatan supervisi privat menyimpan nilai environment runtime yang diperlukan; definisi unit hanya membawa jalur instans.

### Memigrasikan node Linux yang sudah ada {#migrating-an-existing-linux-node}

Daemon yang tergabung (coupled) memiliki proses aplikasinya sendiri. Transisi pertamanya ke layanan sistem independen memerlukan restart aplikasi yang terkendali. Penggantian **backend** berikutnya mempertahankan owner, PID aplikasi, dan pengikatan dependensi runtime. Mengganti owner itu sendiri tetap memerlukan jendela pemeliharaan.

Siapkan salinan tersegel menggunakan executable Node dan dependensi terinstal dari node tersebut. Sebelum menghentikan apa pun, validasi pembaca bootstrap aplikasi, kesehatan operasional, izin soket privat, identitas supervisor native, dan environment yang tersimpan. Simpan konfigurasi lama, definisi unit, pendaftaran proyek, dan cadangan SQLite online; siapkan unit owner/backend yang baru serta prosedur rollback konkret di samping instalasi yang sedang berjalan.

Penggantian owner juga memerlukan pemeriksaan pemulihan aplikasi dingin (cold application recovery) di kedua arah. Jalankan admisi rilis biasa terhadap pendaftaran proyek aktual, input konfigurasi, dan arsip yang dipilih untuk kandidat dan rollback. Handle peluncuran yang dipertahankan dari aplikasi yang sedang berjalan tidak membuktikan bahwa owner baru dapat memuat rilisnya setelah input tersebut berubah. Pemeriksaan handoff backend yang berhasil saja tidak mengkualifikasi pemulihan tersebut. Selesaikan pergeseran deklarasi (declaration drift) sebelum jendela pemeliharaan; jangan melewati verifikasi digest selama pemulihan.

Child bootstrap dan pool menggunakan `cwd` yang dideklarasikan aplikasi, dan kembali ke direktori proyeknya jika tidak ada. File persisten harus berada di sana atau di direktori data yang dikonfigurasi secara eksplisit, tidak pernah di dalam runtime owner yang tersegel. Validasi batasan ini dengan proses child nyata; hash paket yang tidak berubah tidak membenarkan penulisan tak terduga ke pohon runtime terinstal.

Pertahankan akun instans yang ada, direktori utama (home), dan pengikatan dependensi aplikasi. Mengubah instalasi lama milik root ke akun lain adalah migrasi terpisah: hal itu dapat memengaruhi file aplikasi, kredensial, dan akses kontainer. Alur otomatis `service install --prepare` tetap mensyaratkan akun non-root untuk instalasi sistem baru. Migrasi yang ditinjau administrator atas instans milik root yang sudah ada harus secara eksplisit mempertahankan identitas dan jalur kontrol privat tersebut; hal itu tidak mengizinkan daemon kedua atau soket bersama.

Selama jendela yang disetujui, nonaktifkan pemantauan file, hentikan aplikasi secara anggun (gracefully), verifikasi bahwa prosesnya telah keluar, lalu pensiunkan daemon lama. Aktifkan eksekusi residen, pilih runtime tersegel, dan instal dua layanan yang disupervisi secara independen. Mulai owner sebelum backend. Konfirmasikan inventaris aplikasi awal, kesehatan operasional, sertifikat pemulihan yang siap, cgroup native yang terpisah, dan pengiriman log yang tahan lama sebelum melanjutkan ke node lain.

Rencanakan startup proses dan kesiapan domain secara terpisah. Pemroses stream dapat berada dalam kondisi online sementara ia merekonstruksi jendela observasi yang lengkap; koneksi yang sehat atau PID yang berjalan bukanlah bukti bahwa output-nya dapat digunakan. Tetapkan anggaran penerimaan berdasarkan kebutuhan data nyata beban kerja, latensi startup, dan irama pengambilan sampel (sampling cadence). Sebagai contoh, jendela input lima menit dapat memerlukan satu menit penuh tambahan pada batasnya. Batas waktu kesehatan generik empat menit akan memaksa rollback yang tidak perlu dan menciptakan celah kedua pada input tersebut.

Catat pemeriksaan tertunda terbaru, alasannya, dan waktu tunggu yang telah berlalu. Koneksi yang berhasil di kemudian hari menggantikan kesalahan soket sebelumnya dalam diagnosis; jangan laporkan kesalahan usang tersebut ketika kesehatan domain adalah penghalang sebenarnya. Pertahankan hasil kesehatan asli dan tahan output yang bergantung padanya hingga pemeriksaan tersebut lolos. Jangan pernah memalsukan kelengkapan, memutar ulang prakiraan yang terlewat, atau me-restart kolektor yang sehat berulang kali untuk menghilangkan peringatan jendela data. Sertakan persyaratan kesiapan yang sama dalam verifikasi rollback. Jika pemulihan runtime telah berhasil tetapi kesiapan data masih tertunda, laporkan kedua status tersebut secara terpisah dan verifikasi pemulihan sebelum menutup catatan pemeliharaan.

Rollback memulihkan kepemilikan layanan, konfigurasi, dan runtime yang dipertahankan. Proses ini harus terlebih dahulu membuktikan bahwa owner baru dan proses aplikasinya telah berhenti. Simpan log yang baru ditulis, pengakuan replikasi, dan data aplikasi: jangan timpa data tersebut dengan memulihkan snapshot SQLite pra-transisi. Pertahankan jurnal runtime dan eksekusi dari transisi yang gagal untuk diagnosis.

Deployment aplikasi jarak jauh mengenali backend terkelola yang tersegel dan telah stabil melalui runtime yang dipilih, induk guardian native, dan cgroup owner/backend yang terpisah. Pilihan yang usang atau proses yang tidak cocok akan ditolak. Alur kerja `fleet upgrade` yang tergabung (coupled) menolak node yang disupervisi secara independen sebelum menghentikan atau mengikat ulang aplikasi apa pun. Gunakan `fleet rollout` untuk backend terkelola jarak jauh yang terdaftar dan `backend upgrade <sealed-runtime>/packages/0/dist` untuk supervisor lokal. Pertahankan bundel framework yang masih dirujuk oleh aplikasi.

## Metadata checksum pada migrasi yang sudah ada {#checksum-metadata-on-existing-migrations}

Menambahkan checksum yang dideklarasikan ke migrasi prosedural yang sudah ada tidak mengubah
operasi skemanya. Pemeriksaan kompatibilitas bersama yang digunakan oleh pemilihan dingin dan
penggantian backend hanya menerima perubahan ini jika semua file dan folder migrasi
tidak berubah serta sintaks yang dapat dieksekusi pada registri identik setelah
menghapus properti checksum literal tersebut. Nama, urutan, binding `up`/`down` yang diimpor,
dan referensi migrasi SQL harus tetap tidak berubah. Entri dinamis,
isi yang berubah, hook, pernyataan tambahan, dan penggantian checksum yang sudah dideklarasikan
akan ditolak. Inspeksi mem-parse registri tanpa mengimpornya atau
mengeksekusi kode migrasi.

Guardian yang lebih lama masih membandingkan seluruh registri byte demi byte. CLI
kandidat menjelaskan batasan ini sebelum melakukan drain apa pun. Gunakan
[transisi guardian yang ada](#updating-the-guardian) untuk menginstal guardian dengan
`migrationChecksumMetadata: 1`, dengan tetap mempertahankan backend terpilih, pemilik eksekusi,
dan proses aplikasi. Lalu ulangi `backend upgrade --check` dan
transisi backend yang telah ditinjau. Langkah ini tidak memerlukan penggantian pemilik; perubahan
kapabilitas pemilik lainnya tetap menjadi operasi pemeliharaan terpisah.

Tidak ada baris riwayat migrasi yang ditulis ulang atau diadopsi oleh pemeriksaan kompatibilitas ini.
Checksum historis yang bernilai null tetap berstatus tidak diketahui, termasuk waktu eksekusi aslinya.
Rollback ke registri yang lebih lama dapat menghapus deklarasi checksum, tetapi tidak pernah menghapus
checksum yang sudah tercatat dari basis data. Runtime yang lebih lama tersebut mungkin tidak dapat memverifikasi
deklarasi tersebut; hal ini tidak boleh dilaporkan sebagai bukti integritas baru. Perubahan
SQL/skema tetap memerlukan rencana skema terpisah di bawah ini.

## Ekspansi skema yang kompatibel {#compatible-schema-expansion}

Perubahan skema dan penggantian backend adalah dua operasi yang terpisah. `omnitron backend schema prepare` membaca basis data master yang sedang berjalan dan menyimpan rencana privat; `omnitron backend schema apply` menerapkan atau melanjutkan rencana tersebut di bawah advisory lock Kysera yang sama seperti migrasi Omnitron normal.

Jika launcher aktif lebih lama dari perintah-perintah ini, jalankan kandidat yang terverifikasi secara langsung: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Menginstal artefak saja tidak memilihnya atau memperbarui launcher yang sedang berjalan. Setelah aktivasi backend berhasil, launcher stabil akan menggunakan rilis yang dipilih.

Sebelum melakukan persiapan, aktifkan bridge kompatibilitas yang mendukung protokol ekspansi skema 1 sambil tetap mempertahankan registri migrasi yang ada. Untuk layanan independen, perbarui guardian ke rilis yang memahami rencana skema. Kedua langkah ini mempertahankan pemilik eksekusi dan proses aplikasi. Backend lawas tanpa protokol kompatibilitas akan ditolak.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Tahap persiapan menginstal kandidat tersegel tanpa memilih atau menjalankannya sebagai backend. Mulai Omnitron 0.4.13, tahap ini menggunakan tinjauan kepemilikan terbaru yang sama seperti serah terima backend: cadangan yang dikenal dan dimiliki secara lokal dapat terus berjalan saat basis data diinspeksi. Tinjauan ini tidak membatalkan cadangan maupun mensertifikasi pemulihan. Penerapan skema tetap memerlukan sertifikat pemulihan idle saat ini; tidak ada DDL yang diotorisasi hanya oleh tahap persiapan. Rencana tersebut mengidentifikasi kedua hash runtime lengkap, instans, basis data PostgreSQL aktual dan identitas skema, isi migrasi yang tidak berubah, registri berurutan, checksum baru yang persis, riwayat saat ini, serta pemilik yang dipertahankan. Rencana ini tidak berisi kata sandi basis data. Hanya migrasi yang secara eksplisit dideklarasikan sebagai ekspansi yang kompatibel ke belakang dalam kebijakan kandidat yang telah ditinjau yang memenuhi syarat. Nama file baru saja tidak cukup. Kebijakan 0.4.13 yang diterbitkan mencakup hasil tanda terima replikasi, riwayat metrik, lease klaster, dan catatan admisi pipeline yang nullable. Setiap kandidat mendeklarasikan ekspansi yang didukungnya dalam `schema-expansion-policy.ts`. Rollback runtime mempertahankan kolom aditif beserta datanya. Rollback tidak boleh menjalankan migrasi down yang destruktif untuk menghapus permintaan yang telah ditinjau atau riwayat pemulihan. Kualifikasikan runtime rollback yang dipertahankan terhadap skema yang diperluas dan proyeksi DTO publiknya.

Tahap apply memverifikasi ulang instans aktif dan pilihan yang berlaku. Tahap ini menerbitkan tanda terima kompatibilitas yang persis secara persisten **sebelum** mengeksekusi DDL, lalu memeriksa riwayat kembali pada koneksi terkunci Kysera. Perolehan kunci basis data dibatasi hingga lima detik per kunci dan pernyataan individual dibatasi hingga enam puluh detik; basis data yang terblokir menghasilkan galat, bukan penantian skema tanpa batas. Interupsi koordinator dapat meninggalkan rencana yang sudah disetujui: jalankan ulang perintah `apply` yang sama. Penambahan yang sudah di-commit dikenali dari checksum-nya yang tercatat dan tidak dijalankan ulang. Perubahan riwayat yang tidak terkait, penyimpangan (drift), definisi yang hilang, atau basis data yang berbeda akan menghentikan operasi.

Jurnal daemon kini menyimpan checksum konten baru melalui kolom checksum Kysera yang nullable. Nama yang ada, stempel waktu, dan checksum lawas yang tidak diketahui tetap tidak berubah; hal ini tidak membuktikan sumber lama secara retroaktif. Inspeksi baca-saja tidak pernah membuat kolom tersebut. Selama penyiapan migrasi, Kysera menambahkannya sambil memegang kunci yang sudah ada. Jurnal yang terpasang dan identitas kunci tetap dipertahankan.

Runtime kompatibilitas menerima riwayat migrasi masa depan hanya jika tanda terima privat cocok dengan artefak imutabelnya sendiri, isi migrasi asli, identitas basis data, dan setiap checksum masa depan yang teramati. Hal ini juga mendukung mulai ulang dingin setelah migrasi di-commit tetapi koordinator berhenti sebelum menandai rencana selesai. Baris masa depan yang tidak diketahui atau tanpa checksum akan ditolak. Runtime kompatibilitas tidak dapat melakukan rollback atas migrasi yang tidak dimilikinya.

Pada build yang memuat `d52ccdde`, peringatan **Linux storage degraded** menambahkan
migrasi PostgreSQL `018_host_storage_alert` pada master dan migrasi
`002_host_storage_alert` pada node SQLite. Sebelum ekspansi, jalankan backend kompatibel
yang dapat membedakan peringatan yang dihasilkan secara lokal dari peristiwa yang diterima dari
node terautentikasi. Omnitron memverifikasi penulis yang dipertahankan serta isi
migrasi yang persis. Peristiwa sebelumnya yang asalnya tidak dapat dipastikan tetap berada di
riwayat sebagai tidak terverifikasi. Master mengikat skema baru ke kedua runtime tersegel
dalam tanda terima lokalnya. Node SQLite menerapkan migrasinya saat startup dan dapat
kembali ke backend kompatibel tersebut dengan riwayat lokalnya tetap utuh.
[Diagnostik penyimpanan host](./diagnostics.md#host-storage-health)

Untuk kembali ke bridge yang dipertahankan, gunakan `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Skema tetap dalam kondisi diperluas. Baik peningkatan maupun rollback memvalidasi ulang rencana yang diterapkan dan basis data; `--schema-plan` bukanlah penimpaan kompatibilitas umum. Simpan rencana, tanda terima, indeks tanda terima, dan kedua rilis tersegelnya selama rollback masih diperlukan.

Mulai Omnitron 0.4.13, instans terkelola yang berhenti dapat memilih runtime yang terinstal menggunakan bukti terapan yang sama:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Basis data diinspeksi melalui lingkungan terkelola privat. Biner rollback asli tetap disematkan; kandidat yang dikoreksi harus mempertahankan pohon migrasi master dan node target secara lengkap. Persetujuan yang diterbitkan, identitas basis data, urutan registri, checksum, dan riwayat divalidasi ulang. Inspeksi menggunakan sesi PostgreSQL baca-saja. Tidak ada DDL atau persetujuan baru yang tersirat. Persyaratan layanan yang berhenti dan tinjauan infrastruktur yang normal tetap berlaku. Format tersimpan lainnya, seperti cadangan tak dikenal yang ditinjau, secara independen dapat melarang backend yang lebih lama meskipun skema SQL-nya kompatibel.

Setelah rollback tingkat aplikasi, skema aditif mungkin sudah di-commit.
Untuk kandidat yang dikoreksi dengan **definisi migrasi yang identik**, siapkan pengikatan
baru dari rencana yang dipertahankan dan telah diterapkan:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Persiapan memverifikasi runtime tersegel asli, identitas basis data, urutan
registri, isi migrasi, checksum, dan riwayat eksekusi lengkap. Tahap ini mempertahankan
baseline asli; checksum lawas yang tidak diketahui tetap tidak diketahui. Menerapkan pengikatan
baru mengambil kunci migrasi yang sama dan tidak melakukan DDL saat ekspansi yang ditinjau
sudah selesai. Rencana yang belum selesai harus dilanjutkan terlebih dahulu; migrasi
baru, riwayat yang berubah, atau runtime rollback asing akan ditolak. Rencana asli
dan tanda terima tetap tersedia untuk audit dan rollback.

Alur kerja ini saat ini mencakup ekspansi PostgreSQL master. Transisi SQLite node lokal, perubahan skema destruktif, perubahan urutan, dan penyuntingan terhadap isi migrasi yang sudah terpasang memerlukan peluncuran terpisah. Tidak ada endpoint Console publik yang dapat mengeksekusi rencana skema atau artefak lokal.

## Memperbarui guardian {#updating-the-guardian}

`omnitron backend guardian` mengelola guardian secara independen dari pemilihan backend dan execution owner. Untuk layanan pengguna (user service) yang didukung dan layanan sistem Linux milik root yang memenuhi syarat, `omnitron backend guardian prepare` menyimpan rencana dan `omnitron backend guardian apply` menerapkannya atau melanjutkannya:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Teruskan root runtime tersegel ke `guardian prepare`, bukan subdirektori `packages/0/dist`-nya. Direktori hasil kompilasi tersebut merupakan input untuk `backend upgrade`; penginstal guardian me-resolve file-filenya sendiri dari manifes runtime. Rollback yang ditinjau menggunakan artefak tercatat untuk setiap peran ketika rilis-rilis tersebut berbeda.

Gunakan runtime manajemen yang menyediakan `--check`. Opsi ini membaca rencana yang telah disiapkan dan memeriksa ulang backend yang dipilih, owner, inventaris, operasi yang tertunda, unit native, serta batas penghentian Linux tanpa memulai transisi. Tinjau `phase: prepared` dan `checked: true` sebelum persetujuan. Rencana yang sudah selesai akan mengembalikan tanda terima (receipt) sebelumnya dengan `checked: false`, yang bukan merupakan pemeriksaan kesiapan baru. Perintah apply menjalankan pemeriksaan tersebut kembali di bawah lease instalasi.

Setelah meninjau bukti saat ini, terapkan rencana yang sama secara terpisah.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jika peluncur (launcher) yang terpasang lebih lama daripada perintah-perintah ini, panggil executable `node` milik kandidat dan `packages/0/dist/cli/omnitron.js` secara langsung. Persiapan memverifikasi dan memasang runtime manajemen tersegel, mencatat file unit yang dimuat beserta identitas owner/aplikasi saat ini, dan menyimpan rencana privat. Proses ini tidak menghentikan layanan. Catatan tersebut berisi konfigurasi supervisi dan unit asli untuk pemulihan; jangan mempublikasikan isinya.

Backend yang sedang melayani menyediakan jalur soket publiknya melalui layanan kontrol privat yang terautentikasi. Pembacaan konfigurasi ini tidak memerlukan sertifikat pemulihan. Dengan `backupHandoffProtocol: 1`, rencana juga mencatat secara persis percobaan pencadangan (backup attempt) milik lokal yang dapat dibatalkan oleh transisi. Persiapan dan `--check` hanya memeriksa operasi-operasi ini. Pemulihan (restore), hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap menjadi penghalang (blocker).

Perintah apply meneruskan referensi yang telah ditinjau ke handoff backend biasa. Sebelum menyiapkan, dan sekali lagi terhadap checkpoint yang dibekukan sebelum memensiunkan guardian lama, transisi memvalidasi ulang artefak backend yang dipilih beserta kontrak adopsinya. Percobaan yang sudah selesai diamati tanpa pemutaran ulang (replay); percobaan aktif yang baru atau berubah memerlukan rencana baru. Setelah menguras (drain) cadangan yang disetujui, backend memperoleh checkpoint ketatnya dan mencatat intensi aktivasi. Barulah setelah itu Omnitron menghentikan pekerjaan OS native milik guardian, mengganti unit dan konfigurasi privatnya, lalu memulai guardian yang baru. Rilis backend yang ada dipulihkan dengan epoch controller baru. Proses owner dan aplikasi tetap berada di pekerjaan terpisah mereka. Permintaan CLI dan Console dijeda sementara kontrol backend dipulihkan.

Jika balasan persiapan hilang, rencana tetap berada dalam status `preparing` dengan `prepareBinding` SHA-256 yang dipersistensikan untuk mengunci ID rencana, hash runtime, PID, revisi pemilihan, izin (grant) controller, dan digest konfigurasi (dihapus saat pembatalan). Melanjutkan rencana yang sama harus mengamati tiket controller aslinya dan binding yang cocok; proses ini tidak pernah mengulang persiapan yang belum diakui atau menyimpulkan keberhasilan dari balasan yang hilang.

Sebuah pool dapat mendaur ulang worker saat rencana menunggu peninjauan. Jika pemeriksaan read-only menolak inventaris yang berubah sebelum pemensiunan, siapkan rencana baru dan tinjau bukti PID dan inventaris barunya. Pertahankan tanda terima lama. Perubahan setelah transisi dimulai memerlukan pemeriksaan terhadap fase dan checkpoint aslinya.

Rencana ini dapat dilanjutkan (resumable): jalankan perintah `apply` yang sama setelah interupsi koordinator. Perintah ini menolak unit yang berubah, owner yang berbeda, inventaris aplikasi yang berubah, atau aktivasi yang berkonflik. Rencana yang telah selesai mengembalikan tanda terima aslinya tanpa memulai proses lain; gunakan `omnitron backend status` untuk status saat ini. Untuk kembali ke guardian sebelumnya, siapkan rencana baru untuk runtime tersegelnya yang dipertahankan. Tidak ada migrasi basis data yang dilakukan, dan pemeriksaan kompatibilitas kandidat backend tetap berlaku.

Penggantian guardian mendukung layanan launchd/systemd pengguna serta layanan sistem Linux milik root dengan unit yang dimuat dan dapat dihentikan secara independen. Untuk cakupan sistem, persiapan memeriksa unit yang terpasang, executable-nya, propagasi penghentian, hook, dan drop-in. Perintah apply memeriksa ulang properti-properti ini dan mempertahankan akun, environment, serta direktori kerja unit tersebut. Siapkan dan tinjau rencana guardian terpisah untuk instalasi yang lebih lama daripada fenced fleet handoff. Pembaruan runtime execution owner tetap memerlukan jendela pemeliharaan aplikasi.

Di Linux, cgroup guardian lengkap harus hanya berisi guardian dan backend yang tercatat, tanpa turunan (descendant) yang terisi. Penolakan melaporkan grup relatif serta PID yang diharapkan/diamati secara terpisah dari status grup yang dibekukan atau ambigu. Pemeriksaan kesehatan dapat secara singkat memulai proses lain di grup root. Selama persiapan dan pada pemeriksaan batas penghentian pasca-pengurasan (post-drain) di `applySupervisorTransition`, Omnitron dapat menunggu hingga 1,5 detik di antara pemeriksaan penuh ketika kedua proses asli hadir (`observeServiceFence` dengan callback `revalidate`). Proses ini memverifikasi masa hidup proses yang sama dan memvalidasi ulang inventaris owner, catatan boot, rencana transisi, pemilihan, dan aktivasi setelah proses anak sementara tersebut keluar sebelum menghentikan unit guardian (tidak pernah mengulang persiapan, aktivasi, atau pemensiunan). Jika penolakan berlanjut, periksa PID yang dilaporkan. Proses yang hilang, turunan yang terisi, atau status grup yang ambigu akan menggagalkan pemeriksaan. Peninjauan dan apply memeriksa cakupan saat ini secara langsung, termasuk pemeriksaan sebelum menghentikan unit.

Kernel mendefinisikan `cgroup.procs` sebagai himpunan proses tidak terurut dan dapat mengulang PID selama pembacaan. Pembaca menormalisasi pengurutan dan entri berulang sambil tetap mempertahankan penolakan ketat terhadap proses tambahan atau yang hilang. Masa hidup proses, identitas executable, dan keanggotaan cgroup diperiksa secara independen dua kali; normalisasi tidak menggugurkan pemeriksaan tersebut. Lihat [antarmuka Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Pemantau checkpoint pemulihan mencoba ulang snapshot yang sibuk satu kali setelah 250 ms. Hal ini menghindari pengambilan sampel berulang kali pada pengurasan metrik singkat di fase yang sama dari periode lima detik bersama. Owner yang sibuk tidak pernah disertifikasi: generasi controller, operasi yang sedang berjalan (in-flight), dan revisi kepemilikan tetap harus sesuai. Status yang terus-menerus sibuk tetap `pending`, dan menghentikan pemantau akan membatalkan percobaan ulang yang dijadwalkan.

## Batas shutdown owner {#owner-shutdown-boundaries}

Pembaruan owner adalah operasi pemeliharaan yang terpisah dari handoff backend. Kuras aplikasi melalui layanan kontrol owner privat, verifikasi bahwa PID-nya telah keluar, minta shutdown owner secara halus (graceful), dan tunggu tanda terima bersih yang tahan lama (durable) sebelum membongkar (unload) atau mengganti layanan native. Timeout merupakan transisi yang gagal; jangan memulai owner kedua atau melanjutkan ke host berikutnya.

Unit owner systemd baru menggunakan `SendSIGKILL=no` sambil mempertahankan cgroup dan `Restart=no`-nya. Timeout penghentian meninggalkan proses yang belum terselesaikan untuk pemulihan eksplisit; hal itu tidak mengizinkan penghentian paksa (forced kill). Unit terpasang yang sudah ada mempertahankan pengaturan lamanya hingga ada pembaruan unit yang ditinjau. launchd mempertahankan timeout OS terbatasnya: selesaikan shutdown halus privat sebelum membongkar pekerjaannya, alih-alih menetapkan timeout shutdown sistem tak terbatas.

Owner mencatat tahap-tahap shutdown (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Kesalahan penghentian aplikasi tidak melewatkan upaya terminasi pengelola proses akhir. Setiap kegagalan penghentian aplikasi, pengurasan pengelola, terminasi, atau langkah persistensi akan mencegah tanda terima bersih; panggilan shutdown berulang mempertahankan hasil gagal tersebut. Masa hidup PID native dan grup proses yang kosong tetap harus diverifikasi secara independen. `stopAll` aplikasi publik membiarkan pengelola tetap dapat digunakan; hanya owner/lifecycle yang menjalankan shutdown terminalnya. Pertahankan tanda terima yang tidak bersih dan jurnal native-nya. Pemulihan memerlukan bukti tentang masa hidup owner yang tercatat, inventaris aplikasi yang dihentikan, dan grup proses OS yang kosong; mengubah tanda terima saja tidak pernah menjadi bukti. Pertahankan bukti tersebut dan tanda terima aslinya saat mencatat rekonsiliasi eksplisit.

Rekonsiliasi crash eksplisit mendukung launchd di macOS dan layanan sistem systemd di Linux. CLI menyegel observasi native sebelum pengurasan yang disetujui secara terpisah, lalu memverifikasinya kembali sebelum menerbitkan pengakuan sekali pakai (one-use acknowledgment). Persiapan mengharuskan semua identitas owner sebelumnya yang tercatat terbukti sudah tiada dan tidak ada soket owner yang aktif. Backend/guardian yang masih hidup beserta soketnya tetap berada dalam inventaris tersegel; mereka tidak menghalangi persiapan rencana yang dapat ditinjau. Mereka harus dihentikan, bersama dengan semua proses aplikasi dan soket yang tercatat, sebelum pengakuan. Persiapan tidak pernah mengizinkan pengurasan atau memulai owner baru. Owner pengganti memeriksa bukti yang sama di bawah kunci kernel deskriptor terwariskan (`lockf` di macOS, `flock` di Linux). Keluarnya helper membiarkan kunci tetap dipegang oleh Node; kematian proses melepaskannya tanpa penghapusan file kunci yang kedaluwarsa. Tanda terima tidak bersih yang asli tetap utuh, dan catatan konsumsi yang tahan lama mencegah pemutaran ulang melintasi publikasi pengakuan yang terputus.

Bukti macOS mengikat domain launchd dan UUID sesi-boot, identitas kelahiran PID, turunan yang diamati, grup proses yang dipertahankan, dan soket Unix direktori eksekusi. Ini mencakup worker non-Node. Fence host dan masa hidup proses berbagi `kern.bootsessionuuid` yang stabil; perubahan teks `kern.boottime` lawas tidak pernah menjadi bukti reboot. Tanda terima lawas yang kotor dipertahankan dan dapat diikat ke UUID saat ini hanya melalui rekonsiliasi tersegel yang eksplisit. Tanda terima shutdown lawas yang bersih tetap valid untuk startup biasa; perakitan log mempertahankan penulis lawas aktif yang tidak dapat dibandingkan. Kelahiran proses dikumpulkan dalam UTC melalui satu kontrak identitas bersama untuk pemulihan log, bukti owner native, dan koordinasi peluncuran. Identitas waktu lokal lawas tetap ambigu selama PID-nya hidup; mengubah zona waktu pengamat tidak dapat membuktikan kematian proses atau melepaskan fence pembaruan. Rencana pemulihan macOS baru menggunakan protokol 2, sehingga alat pemulihan yang lebih lama menolaknya alih-alih salah menafsirkan identitas UTC tersebut. Gunakan alat pemulihan dan owner saat ini untuk rencana tersebut; owner lawas memerlukan prosedur pemulihan kompatibel yang ditinjau secara terpisah. Jurnal peluncuran mempertahankan bidang kelahiran lawas bernilai null di samping masa hidup kanonis sehingga backend yang lebih lama secara konservatif mempertahankan penulis yang aktif selama rollback. Tidak seperti cgroup Linux, grup proses tidak dapat mengungkap proses tidak tercatat yang melepaskan diri dan berpindah induk (reparented) sebelum observasi. Berikan kohort tercatat yang lengkap dan audit pengurasan secara independen; observasi native yang tidak lengkap menolak pemulihan. Pemulihan tidak pernah mengirim sinyal ke proses atau mengadopsi handle mereka. Lihat [prosedur pemulihan CLI](./cli.md#recover-after-an-execution-owner-crash).

## Mengubah perutean log owner {#changing-owner-log-routing}

Unit launchd yang dihasilkan oleh Omnitron saat ini mempertahankan stdout terstruktur bersama dengan stderr; systemd menggunakan jurnal native. Lihat [jurnal owner dan supervisor](./observability.md#owner-and-supervisor-journals) untuk jalur dan batas retensi. Unit launchd yang dihasilkan sebelumnya mungkin masih berisi `StandardOutPath=/dev/null`.

Untuk koreksi khusus logging, pertahankan runtime owner, executable Node, argumen, environment, dan kebijakan restart yang persis sama. Cadangkan unit yang terpasang dan ubah hanya tujuan stdout-nya. Siapkan rollback sebelum membongkar pekerjaan: mengubah plist di disk saja tidak memperbaiki stdout milik owner yang sedang berjalan. Hentikan backend dan owner secara halus, verifikasi tanda terima shutdown owner yang bersih, muat ulang pekerjaan yang telah dikoreksi, lalu pulihkan backend dan inventaris aplikasi yang persis sama. Pastikan catatan JSON baru dan stderr mencapai tujuannya. Jika startup atau kesehatan aplikasi gagal, hentikan pekerjaan kandidat secara halus dan muat ulang unit tersimpan dengan runtime yang sama dan tersemat (pinned). Pertahankan basis data dan data eksperimen; jangan memulihkan snapshot basis data lama di atas penulisan baru. Shutdown owner yang tidak pasti memerlukan rekonsiliasi, bukan owner kedua secara otomatis.

## Klien RPC berumur panjang {#long-lived-rpc-clients}

Backend juga terhubung kembali ke pemilik eksekusi residen setelah soket privat terputus. Setiap koneksi memeriksa ulang kepemilikan dan izin soket, lalu memverifikasi identitas pemilik sebelum mengirim kursor event yang disimpan, konfirmasi penerimaan (acknowledgment), atau mutasi. Pemilik yang berbeda tidak pernah diadopsi secara otomatis. Polling observasi menggunakan transport-nya sendiri dengan batas waktu permintaan empat detik; permintaan pemantauan yang lambat tidak dapat menumpuk poll yang terbengkalai atau mengganggu operasi aplikasi yang berjalan lama. Kegagalan konfirmasi penerimaan memunculkan diagnostik yang terpisah dari kegagalan observasi. Keduanya terselesaikan setelah operasi yang bersangkutan berhasil.

Permintaan observasi yang bersamaan berbagi operasi tertunda yang sama. Mengaktifkan pemutaran ulang akan menunggu operasi tersebut, termasuk persistensi dan konfirmasi penerimaan, alih-alih kembali lebih awal hanya karena poll berkala sudah berjalan. Penulisan atau konfirmasi penerimaan yang gagal tetap meninggalkan catatan di jurnal pemilik dan memunculkan diagnostik pengiriman; selesainya satu observasi saja bukanlah bukti pengiriman yang tahan lama (durable).

Klien yang dikembalikan oleh `createDaemonClient()` dan klien TCP fleet terhubung kembali pada pemanggilan berikutnya setelah backend terputus. Handle layanan yang diperoleh melalui `client.service(name)` tetap dapat digunakan: setiap pemanggilan me-resolve layanan terhadap koneksi saat ini. Netron tetap menangani penemuan (discovery), serialisasi, properti jarak jauh, dan transport stream.

Pemanggilan `Netron.connect(address)` yang berulang atau bersamaan berbagi satu peer persisten pada instans tersebut. Penggantian eksplisit membatalkan penyambungan ulang terjadwal yang sudah usang. Principal terpisah atau koneksi yang dimiliki secara independen memerlukan instans Netron terpisah dengan ID unik.

Handshake transport biner memiliki masa berlaku terbatas. Pemutusan koneksi langsung menolak koneksi yang belum selesai; menghentikan Netron membatalkan handshake yang tertunda dan timer penyambungan ulang. Pemutusan terlambat dari koneksi sebelumnya tidak dapat menghapus peer pengganti dengan identitas yang sama.

Pemanggilan yang sudah terkirim saat koneksi gagal akan langsung ditolak dengan `TransportLostError`, beserta `pendingPacketId`-nya. Ini adalah hasil yang tidak diketahui, bukan batas waktu permintaan habis (request timeout). **Hal ini tidak pernah diputar ulang secara otomatis:** respons yang hilang tidak membuktikan bahwa mutasi tidak dilakukan. Periksa ID operasi atau status saat ini sebelum memutuskan apakah akan mengirim ulang. Stream langsung dan referensi yang dimiliki oleh koneksi lama harus dibuka kembali oleh konsumernya.

Selama serah terima yang teratur, permintaan dan tugas baru menerima penolakan eksplisit `SHUTTING_DOWN` sementara pekerjaan yang sudah diterima diselesaikan. Pemutusan paksa tetap dapat membuat balasan tidak tersedia. Pengiriman log dan metrik yang dipersistensikan merupakan protokol terpisah: jurnal/outbox mempertahankan ID asli hingga commit basis data dikonfirmasi, sehingga konfirmasi penerimaan yang hilang dapat diputar ulang dengan aman. Lihat [penangkapan, persistensi, dan pemutaran ulang](./observability.md#capture-persistence-and-replay). Pemanggilan RPC generik, stream langsung, dan handler event sembarang tidak memperoleh pengiriman yang tahan lama dari penyambungan ulang transport.

Perbarui konsumer berumur panjang ke klien ini sebelum mengandalkan penggantian backend. Memperbarui backend tidak dapat menggantikan kode klien yang sudah dimuat di proses lain; konsumer lama yang mempertahankan proxy layanan mentah memerlukan restart terkontrol secara terpisah dengan dependensi yang telah diperbarui. Sematkan versi dependensi tersebut secara independen dari backend, terutama untuk aplikasi dengan pemeriksaan integritas runtime yang terdaftar.

## Pemeriksaan soket berumur pendek {#short-lived-socket-probes}

Titan PM memeriksa berkas soket Unix lama sebelum mempertimbangkan penghapusan. Koneksi aktif tetap terbuka hingga sapaan server pertama, EOF, atau batas waktu 250 ms; hanya `ECONNREFUSED` eksplisit pada jalur lama yang tidak dimiliki yang mengizinkan penghapusan. Hal ini menghindari penutupan langsung sebelum aplikasi yang dipertahankan mengirim sapaannya saat startup backend.

Netron juga membatalkan sapaan yang belum terkirim saat koneksi ditutup dan mengamati hasil penulisannya. Penutupan pra-handshake yang diharapkan adalah event debug; kegagalan penulisan pada koneksi yang terbuka adalah galat dengan `connectionId`, transport, dan `phase: handshake`. Jangan sembunyikan semua galat penulisan transport: RPC aplikasi yang gagal memerlukan penilaian pengirimannya sendiri.

## Operasi yang terputus {#interrupted-operation}

Periksa galat dari perintah awal dan direktori eksekusi privat sebelum mengambil tindakan. Jangan pernah mencetak atau memublikasikan isi checkpoint: di dalamnya terdapat konfigurasi yang telah di-resolve dan variabel lingkungan.

| Status | Tindakan |
| --- | --- |
| Memerlukan status baca-saja saat RPC publik mati | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` melaporkan fase, `previousAdoptionChecked`, dan `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared`, atau `unconfirmed`) tanpa mengubah status |
| Disiapkan (`prepared`), backend asli belum berhenti | `omnitron backend abort /absolute/private/handoff-ID.json` melanjutkannya kembali |
| Backend telah berhenti atau kandidat gagal; tidak ada backend yang aktif | `omnitron backend recover /absolute/private/handoff-ID.json` memulihkan artifak sebelumnya dengan epoch baru |
| Penerus sudah siap, tetapi publikasi seleksi terputus | `backend recover` memvalidasi artifak, pemilik, epoch, dan inventarisnya, lalu mengonfirmasi proses yang sudah ada tersebut |
| Penahanan `prepared` pengguna macOS terkelola setelah sumber yang dipulihkan memublikasikan `ready` lalu keluar | `omnitron --json backend recover --certified-source --check`, lalu `--review <sha256>` untuk mengarsipkan penahanan yang belum terkonfirmasi dan mengotorisasi kelanjutan rilis yang sama |
| Penanda backend milik proses aktif yang tidak terkait atau milik backend aktif asli | Pemulihan menolak pengambilalihan; periksa proses tersebut atau batalkan persiapan yang belum berhenti |
| Pemilik mati, inventaris berubah, atau checkpoint usang | Pemulihan otomatis ditolak; rekonsiliasi status aplikasi aktual sebelum merencanakan pemeliharaan |
| Commit jurnal tidak pasti | Pemulihan membaca izin tahan lama (durable grant) sebelum menyiapkan epoch lain |

Checkpoint pemulihan mendeskripsikan penggantian tertentu, bukan cadangan status proyek yang terus diperbarui. Checkpoint tersebut tidak boleh diputar ulang setelah perubahan konfigurasi atau aplikasi yang tidak terkait.

Untuk instalasi pengguna macOS terkelola ketika backend sebelumnya keluar sementara pemilik tetap berada di `prepared`, pemulihan sumber yang telah disiapkan memerlukan guardian pengganti yang mengiklankan `preparedSourceRecoveryProtocol: 1`. Penggantian guardian memverifikasi baik PID yang sudah keluar maupun supervisi launchd yang sudah dibongkar (unloaded) di antara `bootout` dan `bootstrap`, serta mencatat `started` sebelum `bootstrap` sehingga melanjutkan langkah yang terputus tidak pernah mengeluarkan pemanggilan `bootout` atau `bootstrap` ganda. Di bawah penahanan tahan lama (durable hold), guardian hanya membatalkan tiket asli yang belum di-commit secara persis dan meminta satu tiket pengganti dengan `controllerId`-nya yang tersimpan, alih-alih mencoba ulang konfirmasi penerimaan yang hilang.

Saat memverifikasi infrastruktur yang dipulihkan pada serah terima `preparedSource`, pemeriksaan kesehatan Docker yang membeku karena batas waktu habis (`exitCode: -1`) hanya dapat digantikan oleh pemeriksaan berikutnya yang lolos (`exitCode: 0`) untuk ID kontainer, `startedAt`, status berjalan/sehat yang identik, dan stempel waktu yang terus maju secara ketat. `omnitron backend installation --recovery` memisahkan pemeriksaan lingkungan dari pemeriksaan penulis (writer) dan melaporkan kategori `stateMismatch` secara persis (`readiness`, `probe-identity`, `probe-time`, `state`, atau `missing`). Selama kelanjutan `--certified-source`, rotasi pool worker hanya diizinkan jika keanggotaan aplikasi, generasi, watch, dan jumlah worker cocok serta adopsi infrastruktur native terverifikasi ulang.

## Diagnostik dan akses {#diagnostics-and-access}

`omnitron status --json` menyertakan `execution`; `omnitron backend status --json` melaporkan PID/identitas pemilik, epoch controller, fase, usia observasi, dan pemblokir. Koneksi pemilik yang hilang membuat status aplikasi menjadi tidak diketahui. Backend tidak menyimpulkan bahwa aplikasi berhenti hanya dari kegagalan saluran kontrol. `execution.connection` melaporkan `connected`, `unavailable`, atau `owner-changed`, stempel waktu observasi terakhir yang berhasil, dan galat yang konkret. Observasi yang berusia lebih dari lima detik dianggap tidak tersedia bahkan sebelum permintaan yang gagal kembali. `omnitron backend status` menggunakan endpoint status kontrol independen jika inventaris aplikasi tidak dapat dibaca. Console Settings → General menampilkan informasi koneksi yang sama serta PID guardian supervisi independen; bilah statusnya menandai jumlah aplikasi yang dipertahankan sebagai usang (stale) dan memeriksa keterjangkauan backend secara independen.

Ketika pemilik dan backend sama-sama mengandung `df0cf685`, poll status rutin dan pemeriksaan serah terima saling bertukar identitas proses, status kesehatan, dan kursor event. Permintaan untuk keluaran terbaru suatu aplikasi membaca bagian akhirnya (tail) sesuai kebutuhan. Selama pembaruan bergulir (rolling upgrade), peer yang lebih lama tetap menggunakan inventaris lengkap. Perintah `omnitron logs` biasa tetap membaca catatan yang tertangkap, termasuk riwayat yang dipertahankan.

Buffer observasi langsung yang terbatas milik pemilik menyimpan 10.000 event. Ini bukanlah arsip log yang tahan lama. Pasangan pemilik/backend yang telah diperbarui menangkap catatan aplikasi lengkap di dalam jurnal SQLite privat, lalu mengonfirmasi ID dan konten yang tepat hanya setelah commit basis data dan proyeksi berkas. `capture: legacy-owner` mengidentifikasi jalur volatil yang lebih lama, di mana pesan log langsungnya dapat terpotong hingga 4.096 karakter; pembaruan backend saja tidak dapat memperbaikinya. Observasi langsung yang belum dikonfirmasi dapat diputar ulang setelah penggantian, dan luapan buffer tetap menjadi diagnostik yang terlihat. Gunakan [status ingesti](./observability.md#interpreting-diagnostics) dan tanda terima replikasi untuk menilai pengiriman yang tahan lama secara independen dari buffer langsung.

Peran manusia viewer, operator, dan administrator, ditambah identitas pengamat mesh eksplisit, dapat membaca status backend. Aktivasi artifak memerlukan soket Unix administrator lokal. Administrator HTTP tidak dapat memperoleh alamat kontrol privat tersebut. Netron menegakkan kebijakan metode untuk identitas pemanggil. CLI lokal menggunakan identitas administrator yang diotorisasi OS pada soket Unix. Console menggunakan akun yang masuk melalui HTTP dan WebSocket. Jalur artifak yang dapat dieksekusi hanya diterima melalui antarmuka administratif lokal.

Topologi aplikasi lokal tetap berada di pemilik. Transport backend publik terhubung kembali di seluruh pembaruan. Konsumer eksternal langsung dari layanan aplikasi yang diekspos pada transport Netron daemon sebelumnya tidak otomatis diteruskan ke pemilik; validasikan integrasi tersebut sebelum mengaktifkan eksekusi residen.

`OMNITRON_HOME=/absolute/instance` memilih direktori status daemon yang terisolasi untuk pengujian atau instans yang dikonfigurasi secara terpisah. Kontainer Console memiliki nama dan label kepemilikan khusus instans; instans default mempertahankan `omnitron-nginx`. Kontainer lama harus membuktikan kepemilikan melalui mount konfigurasinya sebelum dapat diganti atau dihentikan. Penghentian instans tanpa Console yang aktif tidak pernah menghapus kontainer Console. Jalur aplikasi dan infrastruktur stack tidak dipetakan ulang; listener yang berbeda dan konfigurasi infrastruktur tetap diperlukan. Jangan mengubah `HOME` shell untuk mengisolasi daemon.

## Tingkatkan armada backend terkelola {#upgrade-a-fleet-of-managed-backends}

Controller mandiri dapat mendistribusikan dan mengaktifkan backend Omnitron hingga ke 128 server Linux jarak jauh yang terdaftar dengan pengawasan systemd independen. Semua target harus memiliki kunci host SSH yang disematkan, execution owner yang sehat, dan guardian yang mengiklankan `kernelHandoff@1`. Controller memperbarui server sesuai urutan yang diminta dan memverifikasi setiap handoff sebelum menghubungi server berikutnya untuk aktivasi. Proses aplikasi tetap berjalan di bawah owner yang sudah ada.

Perencanaan armada menjalankan `backend upgrade --check` biasa milik kandidat pada setiap node. Oleh karena itu, CLI, Console, dan peningkatan lokal menggunakan kontrak owner, cakupan database yang teratestasi, serta aturan kompatibilitas migrasi yang sama. Worker mandiri memeriksa registri SQLite-nya; controller atau worker yang terdaftar juga memeriksa registri PostgreSQL. Metadata checksum yang kompatibel memerlukan guardian yang dapat memverifikasinya. Perubahan skema yang sebenarnya tetap memerlukan transisi database terpisah; armada tidak menerapkan migrasi atau melewati penolakan guardian. Supervisor memvalidasi ulang identitas kandidat dan identitas yang sedang aktif saat menerapkan rencana yang telah ditinjau.

Untuk guardian yang lebih lama, lakukan kualifikasi transisinya di Linux native sebelum jendela pemeliharaan. Jalankan fixture repositori pada host native yang terisolasi atau gunakan alur kerja **Qualify a managed backend handoff** dengan commit serving dan kandidat yang lengkap serta versi Node target yang tepat. Publikasi GitHub dan npm tidak diperlukan untuk kualifikasi dari sumber lokal yang terverifikasi. Hasilnya harus mengidentifikasi artefak dan peran runtime yang tepat yang sedang diuji; pengujian berbasis kontainer saja tidak mengkualifikasi pengawasan layanan native. Pengujian ini memulai sebuah aplikasi, mengganti guardian, memverifikasi identitas owner, dan menguji pembaruan serta rollback backend sambil memeriksa permintaan dan log aplikasi.
Skenario native lengkap meningkatkan guardian terlebih dahulu, lalu memverifikasi penggantian dan rollback backend di bawah guardian tersebut, pemulihan dari crash, serta rollback guardian dengan koordinator yang terinterupsi. Skenario `--backend-only` yang terpisah secara sengaja mempertahankan guardian asli dan hanya mengkualifikasi operasi yang lebih sempit tersebut.

Fixture native yang sama juga mengkualifikasi penggantian execution owner dengan `--owner-roundtrip`. Fixture ini memverifikasi bahwa jejak yang ditinjau hanya berisi aplikasi penghitung privatnya dan tidak memiliki kontainer yang dimiliki, lalu menggunakan penghentian stack terikat-digest biasa. Operasi yang sama berfungsi dengan backend lama yang dipertahankan dan kandidatnya; fixture ini tidak mengkualifikasi ekstensi retensi infrastruktur yang terpisah. Fixture ini mengonfirmasi penghentian bersih owner lama, memilih kandidat melalui CLI publik, dan memulai ulang layanan OS pengujian yang unik. Stack harus tetap berhenti hingga dijalankan secara eksplisit. Fixture mengulangi urutan tersebut untuk rollback, membandingkan jurnal migrasi yang ada secara persis, dan memeriksa bahwa setiap proses pengujian yang tercatat telah keluar. Jurnal produser dibandingkan dengan baris log SQLite yang tahan lama di kedua perubahan owner: stempel waktu dan teks multibaris harus cocok, tanpa kehilangan atau duplikasi. Setiap layanan owner/guardian Linux privat dibatasi pada memori 2 GiB, satu CPU, dan 128 task, termasuk turunannya. Skenario ini memerlukan jeda aplikasi pada instalasi nyata; handoff backend yang berhasil tidak mengkualifikasi penggantian owner.

Execution owner, guardian, dan backend yang melayani dapat menggunakan tiga runtime yang berbeda. Amati setiap peran secara independen dan kualifikasikan kombinasi yang tepat dengan `--initial-guardian` dan `--initial-backend`; keduanya menggunakan artefak owner secara default jika dihilangkan. Rollback memulihkan setiap peran aslinya. Sebagai contoh, dari root repositori:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Untuk menguji stack pengembangan dan rilis aplikasi yang disematkan melalui penggantian owner yang sama, tambahkan `--application-sdk <installed-package>` dan `--application-sdk-commit <full-sha>` ke perintah tersebut. Ambil SHA dari rilis aplikasi yang telah ditinjau. Sebelum membuat layanan, fixture memverifikasi nama paket yang terpasang, stempel build bersih, dan commit. Hasilnya mencatat commit kerangka kerja aplikasi bersama commit execution owner dan hash artefaknya. Hal ini mendukung SDK aplikasi yang dirilis secara independen dari controller.

Gunakan artefak sekali pakai yang tersegel yang dibangun untuk host dan versi Node-nya yang tepat. Fixture menggunakan data aplikasi privat dan pekerjaan launchd/systemd yang unik. Linux memerlukan izin untuk membuat layanan sistemnya yang terisolasi. Kualifikasi GitHub native mencakup penggantian owner dan rollback dengan versi sebelumnya dan kandidat yang dipilih; serving owner yang memiliki versi terpisah tetap perlu diperiksa kombinasi perannya yang tepat sebelum aktivasi.

Untuk proyek yang membutuhkan controller MASTER, gunakan fixture yang sama dengan `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Ini merupakan mode terpisah dari `--owner-roundtrip` dan `--backend-only`. File JSON tersebut harus dimiliki secara sah, berjenis file reguler, berizin 0600, serta berisi nilai `port` dan `httpPort` yang eksplisit. Siapkan database PostgreSQL loopback terpisah dan teruskan URL-nya sebagai `OMNITRON_DATABASE_URL`. Skenario tersebut mengekspor `managedMasterScenario(context)`, menggunakan `context.createClient()` untuk layanan publik, mendaftarkan PID anaknya dengan `context.track(...)`, dan mengembalikan `{ success: true }` hanya setelah asersinya lolos. Fixture umum memiliki siklus hidup dan pembersihan owner/guardian native; skenario tidak boleh meluncurkan daemon anonim lain atau menduplikasi migrasi. Fixture database/penyimpanan eksternal tetap menjadi tanggung jawab pemanggil. `DOCKER_HOST` Unix yang eksplisit diteruskan ke runtime native dengan pemilih konteks/TLS Docker yang bersaing dibersihkan.

File unit OS fixture dibuat secara eksklusif dan dilacak berdasarkan identitas, isi, dan izinnya. Rencana guardian yang diperiksa hanya mengotorisasi penggantiannya yang persis sama; pembersihan akan menolak file yang telah ditukar. Hal ini melindungi layanan yang tidak terkait bahkan ketika penyiapan atau transisi terinterupsi. Ini adalah alat kualifikasi yang terisolasi, bukan jalur aktivasi produksi alternatif.

Probe ketersediaan yang gagal mencatat fase transisinya, hasil dan durasi HTTP serta owner-RPC secara terpisah, identitas proses yang dikembalikan, dan penundaan event-loop pengamat. Periksa `availability-probe-failed` pada keluaran eksekusi dan `probe-failures.jsonl` di direktori fixture yang dipertahankan. Aplikasi juga melaporkan penulisan lambat untuk bukti log yang diharapkan fixture. `availability-final` dan `availability-summary.json` yang dipertahankan menyimpan hitungan probe bahkan ketika fase berikutnya gagal. Koordinator yang terinterupsi menyimpan stdout, stderr, dan galat terminalnya di `coordinator-result.json`; anggaran checkpoint 180 detiknya mencakup verifikasi artefak penuh. Kegagalan proses anak dilaporkan segera alih-alih dicoba ulang sebagai kesiapan. Batas waktu probe HTTP dan RPC tetap tidak berubah. Kegagalan ketersediaan tetap menolak kualifikasi meskipun transisi siklus hidup berhasil; retensi log lengkap merupakan pemeriksaan terpisah.
Gunakan [prosedur transisi guardian](#updating-the-guardian) untuk instalasi satu kali. Handoff armada hanya dimulai setelah guardian mendukung protokol tersebut. Runtime manajemen pertama harus dipasang melalui jalur native yang terkualifikasi secara terpisah, alih-alih meminta guardian yang lebih lama untuk melakukan handoff armada yang tidak didukung.

### Publikasikan batch ke controller {#publish-the-batch-to-the-controller}

Build dan kualifikasikan commit Git bersih yang sama untuk setiap arsitektur Linux yang berbeda
dan versi Node persis di dalam armada. Impor direktori tersegel di bawah
akun daemon controller. Pipeline rilis dapat melakukan langkah ini sekali per
varian. Beberapa server dapat menggunakan kembali satu build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Katalog privat mencatat commit sumber, platform target dan versi Node,
SHA-256 runtime, SHA-256 arsip terkompresi, serta jumlah byte. Impor berulang dari
build yang sama bersifat aman. Runtime yang berbeda untuk commit dan target yang sama
mengharuskan penyelesaian perbedaan build. Publisher dapat menerima arsitektur
asing tanpa mengeksekusi biner Node yang terkandung di dalamnya. Hanya publisher lokal
yang dapat menyediakan path sistem berkas.

Node penerima memvalidasi entri arsip sebelum ekstraksi dan memulihkan izin setiap berkas reguler yang tervalidasi sebelum memverifikasi hash runtime tersegel. Bit eksekusi tetap identik meskipun layanan menggunakan `umask 077`; penerima tidak mengubah mask seluruh proses. Bit mode khusus, entri yang dapat ditulis oleh group/other, tautan di luar struktur arsip yang tervalidasi, dan perubahan kepemilikan akan ditolak. Distribusi tidak mengubah runtime yang dipilih maupun memulai backend.

### Distribusikan, tinjau, dan aktifkan {#distribute-review-and-activate}

Untuk canary yang diikuti oleh produksi, substitusikan commit 40 karakter yang sebenarnya
dan nama-nama node yang terdaftar. Tanpa argumen node, controller memilih semua
node jarak jauh yang terdaftar dalam urutan nama. Controller lokal memiliki prosedur serah terima (handoff)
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

Dengan `--stage`, controller mencocokkan setiap runtime yang melayani ke varian katalog
yang persis, mentransfernya melalui koneksi SSH yang terdaftar, dan meminta instalasi
penerima untuk memverifikasi serta menyimpannya. Staging mempertahankan pilihan yang aktif.
Hilangkan `--stage` untuk memeriksa build yang sudah terinstal melalui
`omnitron backend install <runtime>`. Satu target yang terblokir mencegah aktivasi
seluruh rencana. Rencana yang berhasil mencatat artefak rollback yang persis,
kandidat, revisi pilihan saat ini (`preflightSelectionRevision`, dicetak oleh
`fleet rollout status` dan ditampilkan di Console **Owner and rollback details**),
PID backend, pemilik, dan inventaris aplikasi.
Rencana tersebut juga mengikat digest konfigurasi yang efektif serta ID dan revisi operasi
pencadangan yang persis. CLI dan Console menampilkan izin pembatalan tersebut sebelum penerapan;
arsip cadangan yang selesai tetap dipertahankan. Jika transisi sistem Linux skema-5 yang belum dicoba
telah diselesaikan secara independen melalui instalasi langsung, rekonsiliasikan dengan
`fleet rollout system-transition observe-external <inboxId> --review <sha256>`
dan nonaktifkan entri jurnal `pending: 'prepare'` yang usang dengan
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Di Console, buka **Nodes → Managed backend updates → Plan update**. Pilih commit
katalog dan pilih server dalam urutan canary, atau pilih secara eksplisit **All
registered remote nodes**. Pilihan yang kosong tidak mengotorisasi seluruh armada.
Aktifkan **Stage from controller catalog** jika distribusi diperlukan. Tinjau
hasil per server dan pilih **Apply reviewed plan**. `?rollout=<plan-id>` pada URL Nodes dan `fleet rollout status
<plan-id>` merujuk pada operasi tersimpan yang sama. CLI dan Console menampilkan status
batch secara keseluruhan dan hasil setiap target. Jika persiapan terblokir, periksa target yang terdampak di Console atau `data.targets[].reason` miliknya di `omnitron --json fleet rollout status <plan-id>`. Alasan tersebut menjelaskan pemeriksaan yang gagal. Misalnya, jika guardian melaporkan operasi yang sedang berlangsung, periksa operasi tersebut sebelum menyiapkan rencana baru. Tanda terima asli tetap tersedia di bawah ID-nya.

Panel bundel sumber workspace lanjutan
melaporkan operasi lawas yang terpisah.
Setelah setiap serah terima (handoff) yang berhasil, controller memeriksa kesiapan aplikasi dan
identitas pemilik lalu melanjutkan ke server berikutnya. Jika prosedur penerimaan Anda
juga mengharuskan watermark replikasi untuk maju, transaksi publik untuk
berhasil, atau operator untuk memeriksa hasilnya, gunakan satu rencana untuk canary.
Selesaikan pemeriksaan tersebut sebelum mengirimkan rencana kedua untuk server yang tersisa.
Sesi administratif dapat menyiapkan, memulai, dan merekonsiliasi rollout. Akses baca
memungkinkan operator dan pemirsa (viewer) mengikuti progres. Setiap operasi server memeriksa ulang
otoritas administrator yang menginisiasi.

Rotasi pool yang sehat dapat mengubah PID atau digest inventaris setelah kualifikasi.
Jika pengiriman (dispatch) belum dimulai, buat rencana baru dan tinjau identitas barunya.
Simpan tanda terima asli untuk audit. Penolakan karena usang bukanlah bukti bahwa
aktivasi terjadi atau rollback berjalan. Setelah pengiriman, periksa ID
aslinya. Ikuti operasi yang masih berjalan dan rekonsiliasikan hasil yang tidak pasti
sebelum membuat rencana lain.

Pemulihan otomatis mengikuti hibah controller penerus yang terbukti dan mempertahankan
konfigurasi yang telah ditinjau. Daftar pembatalannya kosong: rollback tidak dapat membatalkan
pencadangan yang dimulai setelah tinjauan asli. Upaya aktif yang baru harus selesai sebelum
rollback dapat dikosongkan (drain). Rencana historis tanpa penerimaan pencadangan yang ditinjau tetap
dapat dibaca, tetapi tidak dapat diaktifkan; siapkan rencana baru untuk protokol saat ini.

### Balikkan node yang telah diterima {#reverse-an-accepted-node}

Balikkan target yang sehat dan berhasil diterima dengan ID rencana baru. Sebutkan tepat
satu node dan gunakan commit sumber penuh sebelumnya. Runtime yang dipertahankan sudah
terinstal, jadi hilangkan `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Periksa JSON sebelum menerapkan. Pastikan ada tepat satu target yang siap serta identitas
pemilik dan PID tidak berubah. Nilai `previous`-nya harus cocok dengan runtime yang diterima. Nilai
`candidate`-nya harus cocok dengan SHA-256 lengkap yang disimpan untuk node tersebut di tanda terima maju.
JSON mengekspos hash lengkap.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jika kesiapan menurun, hentikan pembaruan lebih lanjut dan periksa pilihan, pemilik, dan
inventaris. Rekonsiliasikan tanda terima yang tidak pasti terlebih dahulu. Rekonsiliasi mengamati
hasil tanpa membalikkannya. Rencana pembalikan yang ditolak memerlukan prosedur
pemulihan berpagar (fenced recovery) yang ditinjau secara terpisah.

### Ikuti batch atau pulihkan serah terima yang terganggu {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Perencanaan mengembalikan ID sementara kualifikasi berlanjut. Dengan `--apply`, CLI
menunggu kualifikasi sebelum mengirimkan identitas yang ditinjau. Gunakan `--json`
untuk otomasi dan `--request-id <uuid>` ketika pemanggil memerlukan perencanaan yang idempoten.
ID yang sama mengikat commit yang diminta, pilihan node, dan pilihan staging.
Menutup klien setelah pengiriman membiarkan pekerjaan yang diterima tetap berjalan di controller.

Pada kegagalan aktivasi, controller berhenti mengirimkan ke node berikutnya dan mencatat
hasil yang diamati. Sebelum pengiriman, penolakan membiarkan runtime petahana tetap di tempatnya.
Target berstatus `failed` dapat menggambarkan runtime asli, PID, dan revisi pilihan yang tidak berubah.
Target berstatus `rolled-back` memerlukan bukti aktivasi yang diikuti oleh pengembalian
ke runtime sebelumnya yang disematkan. Sekadar melihat artefak sebelumnya tidak
membuktikan adanya rollback.

Kandidat yang terkonfirmasi dengan kesiapan yang gagal dapat diserahkan kembali ketika guardian
masih memverifikasi kepemilikan. Node yang sebelumnya berhasil mempertahankan versi
yang telah diterimanya. Oleh karena itu, sebuah batch dapat berstatus `failed` sementara target sebelumnya
berstatus `succeeded` dan target berikutnya tidak pernah dikirimkan. CLI dan Console menyimpan
hasil per target ini, termasuk hasil rekonsiliasi otoritatif sementara pembacaan
tindak lanjut tidak tersedia.

Tanda terima `uncertain` pasca-pengiriman memblokir rollout baru hingga rekonsiliasi
memeriksa bukti langsung. Rekonsiliasi mengamati node tanpa memutar ulang
serah terima atau memperbaiki aplikasi yang tidak sehat. Jika identitas tidak dapat dibuktikan,
operasi tetap berstatus uncertain. Setelah meninjau hasil terminal, buat rencana baru
untuk node yang tersisa.

Klaster multi-controller terpilih memerlukan pemagaran (fencing) di sisi penerima antar pemimpin;
alur kerja ini menolak pengiriman dalam konfigurasi tersebut. Meningkatkan versi execution
owner, mengubah versi Node, atau menerapkan perubahan skema masing-masing memerlukan
transisi yang dikualifikasi secara terpisah. Kontainer Console lokal mengikuti prosedur
publikasi controller-nya.

### Pelestarian berkas unit layanan {#service-unit-file-preservation}

Pemulihan Systemd mempertahankan pemilik dan bit izin berkas layanan yang ditinjau,
termasuk di bawah umask proses yang restriktif. Pemulihan ini menulis berkas reguler sementara
secara eksklusif, mengosongkan buffer ke disk (flush), memeriksa ulang identitas dan konten asli, lalu
mengganti berkas secara atomik dan menyinkronkan (flush) direktorinya. Symlink pada salah satu path
atau perubahan konkuren akan menolak penggantian alih-alih mengikuti tautan tersebut.
