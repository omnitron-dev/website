---
id: "id/omnitron/backend-handoff"
slug: "/id/docs/omnitron/backend-handoff"
title: "Penggantian backend"
description: "Mengganti control plane saat resident owner tetap mempertahankan proses aplikasi."
locale: "id"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "729a057e8c859993"
---

# Penggantian backend {#backend-replacement}

Eksekusi residen memisahkan backend dari proses yang memiliki aplikasi. `omnitron backend upgrade` mengganti backend sementara resident owner mempertahankan PID aplikasi, pool, rute topologi lokal, watcher, dan perekaman log ke disk. Permintaan CLI dan Console dijeda selama penggantian dan terhubung kembali setelahnya; ini bukanlah ketersediaan control-plane tanpa gangguan.

Eksekusi residen bersifat opt-in pada POSIX. Mode ini mendukung operasi tak terkelola (unmanaged) serta layanan OS terpisah untuk execution owner dan backend guardian. Tata letak layanan tunggal lawas ditolak: melepaskan child process tidak membentuk kepemilikan layanan yang independen. Mengganti owner atau runtime Node-nya tetap memerlukan jendela pemeliharaan aplikasi.

Untuk pengantar visual mengenai owner, guardian, topologi node, dan terminologi
Console, mulailah dengan [panduan arsitektur](./architecture.md).

## Memilih mekanisme pembaruan {#choose-the-update-mechanism}

| Tujuan | Titik masuk | Batasan |
| --- | --- | --- |
| Memperbarui supervisi lokal, Console, dan stack yang tercatat | `runtime update prepare` / `apply` | Meninjau rencana lokal lengkap dan dapat memulai ulang aplikasi yang tercantum di dalamnya; lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates). |
| Mengganti backend residen lokal | `backend upgrade <sealed-dist>` melalui supervisor lokalnya | Mempertahankan owner dan proses aplikasi. Fleet tidak dapat memperbarui controller yang menginisiasinya. |
| Mengganti backend terkelola jarak jauh | `fleet rollout` atau Console **Nodes → Managed backend updates** | Menggunakan build tersegel dan satu tanda terima tahan lama yang dibagikan antara CLI dan Console. |
| Melakukan bootstrap pada guardian independen versi lama | `backend guardian prepare` bawaan dan `apply` yang telah ditinjau | Jendela terpisah yang terkualifikasi sebelum menggunakan `kernelHandoff@1`. Mempertahankan backend dan owner yang dipilih. |
| Mengganti bundel workspace host yang terkopel | `fleet upgrade` atau Console **Advanced · workspace source bundle upgrades** | Menggunakan kontrak host/aplikasi lawas dan dapat memulai ulang aplikasi. Host yang disupervisi secara independen memerlukan jalur backend terkelola. |

Transisi pertama dari daemon terkopel ke owner independen tetap memerlukan
jendela pemeliharaan aplikasi. Baik rencana fleet maupun pembaruan guardian tidak
memindahkan kepemilikan aplikasi ke proses owner yang baru.

Untuk pembaruan runtime lokal, status kesehatan setiap aplikasi yang dicatat oleh `prepare`
tetap menjadi batas minimum penerimaan selama `apply` dan penerimaan akhir. Jika
pemeriksaan ulang mendapati status kesehatan yang lebih buruk, pembaruan akan ditolak sebelum
admisi atau perubahan proses dilakukan dan rencana yang telah ditinjau tetap utuh. Status
kesehatan yang lebih baik saja tidak mengubah digest tinjauan. Pemeriksaan generasi,
konfigurasi, peran runtime, dan infrastruktur tetap berlaku; rotasi worker
masih dapat membuat generasi atau inventaris yang telah ditinjau menjadi tidak valid.

Penerimaan akhir mencakup semua peran, kesiapan aplikasi, pemantauan sumber (source watches),
peluncuran yang dipertahankan, Console, dan infrastruktur bawaan dalam satu tenggat waktu observasi tunggal.
Kesiapan startup sementara berbeda dari kepemilikan yang berkonflik dan hasil yang tidak
diketahui. Observasi yang kehabisan waktu atau hilang tetap mempertahankan tanda terima yang belum terkonfirmasi; gunakan
`runtime update reconcile <digest>` untuk menerima kandidat yang telah diamati sepenuhnya sedang melayani
tanpa memulai ulang lagi. Lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates)
untuk keputusan pemulihan dan perintahnya.

Instalasi layanan bawaan selesai sebelum RPC backend siap. Selama observasi
startup yang ditinjau, JSON `status` melaporkan `DAEMON_UNAVAILABLE` beserta
status ketiadaan terstruktur (`stopped`, `stale`, `silent`, atau `unknown`). Tiga status pertama
tetap menunggu dalam tenggat waktu bersama; kegagalan transport yang tidak diketahui dan
identitas yang berkonflik akan menghentikan penerimaan. RPC yang tidak tersedia tidak pernah dianggap sebagai keberhasilan
atau izin untuk memulai owner lain.

Pada `main` saat ini, cold startup mengelola pembuatan Console melalui layanan siklus hidup
yang sama dengan perintah CLI eksplisit. Rencana yang ditinjau memilih Console target
untuk pembaruan dan Console sebelumnya secara persis untuk pemulihan, termasuk ketika
backend pemulihan sementara memiliki versi lain. Console yang sebelumnya dinonaktifkan
tetap nonaktif. Pembaruan runtime mengamati hasil ini alih-alih meluncurkan
`webapp start` yang saling bersaing. Serah terima backend hangat mempertahankan Console yang sedang melayani.
Ketika pemulihan memerlukan aset Console dari rilis yang berbeda, cold starter
harus mengiklankan `coldConsoleProtocol: 1`. Pemulihan memverifikasi kapabilitas tersebut dan
artefak Console yang dipertahankan sebelum menghentikan kandidat; starter lama yang tidak mendukungnya
akan membiarkan tanda terima dan proses tetap tersedia untuk diperiksa.

Pemulihan juga harus tetap berjalan ketika backend tidak pernah menjadi siap. `xec update local-stage`
membangun dan menginstal CLI perbaikan tersegel tanpa memilihnya atau memerlukan backend yang sedang
melayani. CLI ini dapat memulihkan tanda terima lama secara persis tanpa mengaktifkan runtime-nya sendiri. Pada
macOS, jalur pemulihan yang ketat secara independen memverifikasi owner kandidat yang kosong, menganggur, dan tidak
diklaim, guardian-nya, artefak yang dipilih, serta bukti proses bawaan.
Jalur ini mencatat owner yang akan dihentikan tersebut sebelum menghentikan layanannya, lalu menggunakan
pemulihan dari rencana awal. Backend, aplikasi, worker, operasi tertunda yang masih aktif,
atau identitas proses yang tidak diketahui akan menolak jalur ini. Tanda terima tidak pernah
diedit secara manual, dan pemeriksaan pemulihan backend yang sedang melayani secara normal tetap berlaku.

Admisi pencadangan pembaruan lokal mengikuti tanda terima bawaan yang tahan lama di sepanjang penggantian
dan pemulihan backend. Jadwal dilanjutkan setelah tanda terima terminal
tersimpan secara persisten, tanpa pemberitahuan pelepasan terpisah. Operasi pencadangan yang tidak diketahui
tetap mempertahankan klaim sumber dayanya; pembaruan runtime yang telah selesai tidak menyelesaikannya.

Pastikan alat pembaruan yang dijalankan mengimplementasikan kontrak ini dan periksa
peran runtime yang diamati secara independen;
menyiapkan atau menginstal artefak saja tidak mengaktifkannya.

## Kompatibilitas owner {#owner-compatibility}

Amplop RPC yang kompatibel tidak berarti perilaku siklus hidupnya juga kompatibel. Backend
tersegel mendeklarasikan kontrak owner yang dibutuhkannya; owner mengiklankan
kontrak yang diimplementasikannya. Kontrak `stackControl@1` saat ini mencakup intent
stack yang tahan lama, pagar admisi (admission fence), dan penghentian proses yang terkonfirmasi.
Admisi penghentian dan peluncuran stack mencakup awalan stack lengkap yang sama, termasuk
aplikasi yang dipertahankan dengan nama bersarang lawas. Pemantauan dan pemulihan tidak dapat memulai ulang
aplikasi tersebut selama stack induknya dipagari.

Kontrak owner opsional `executionScopes@1` menggunakan kembali mekanisme tahan lama tersebut untuk
`{ project, stack, application? }`. Operasi privat Netron
`inspectExecution`, `stopExecution`, dan `enableExecution` mengikat penghentian aplikasi
ke generasi peluncurannya dan revisi stack induknya. Pagar child bertahan melewati
restart owner; mengaktifkan induk tidak dapat menghapusnya. Melanjutkan child memerlukan
revisi intent yang teramati. Pemulihan stack terinstal menolak child yang dipagari secara
terpisah sebelum meluncurkan proses apa pun. Owner versi lama ditolak sebelum terjadi perubahan RPC
atau status pemulihan.

Kontrak ini adalah primitif owner. Operasi publik bernama `stop` tetap
mengendalikan eksekusi saat ini tanpa menyimpan pagar child yang tahan lama ini; operasi tersebut
tidak boleh digunakan untuk menjanjikan pengecualian setelah pemulihan boot. Juga tidak ada pemilih Console atau
CLI untuk mengalihkan satu aplikasi antara pohon kerjanya dan sebuah rilis.
Mengaktifkannya memerlukan transisi owner, terlepas dari pembaruan backend.
Sebelum menurunkan versi owner, rekonsiliasi pagar child secara eksplisit: owner lawas
tidak memahaminya.

Kontrak opsional `stoppedStackReconciliation@1` memungkinkan startup stack lokal
eksplisit untuk merekonsiliasi graf aplikasi lengkap dari stack yang berhenti, baik
sumbernya adalah rilis yang dipilih maupun konfigurasi pengembangan yang terdaftar.
Owner memvalidasi revisi induk saat ini, setiap generasi yang dipertahankan, dan
ketiadaan handle proses yang aktif. Kontrak ini mencabut pemantauan sumber yang usang dan hanya
memensiunkan registrasi yang tidak ada dalam graf terpilih. Log, arsip rilis,
infrastruktur, dan stack lainnya tetap utuh. Penghentian dan rekonsiliasi berbagi
satu batas eksekusi yang sedang berjalan; startup paralel tidak dapat membuka kembali stack.

Controller menyimpan pemilihan rilis SQLite yang ada di balik pagar penghentian
yang tahan lama. Penulisan yang gagal, balasan yang hilang, atau kegagalan watcher membiarkan stack tetap dipagari
untuk inspeksi serta percobaan ulang atau rollback eksplisit. Boot/resume otomatis tidak pernah
memensiunkan registrasi yang dipertahankan. Kontrak ini bersifat opsional untuk serah terima backend;
owner versi lama terus mendukung keanggotaan stack yang tidak berubah dan menolak perubahan graf
sebelum controller mengubah pilihan. Memperbarui owner itu sendiri
tetap memerlukan jendela pemeliharaan aplikasi. Lihat
[mengubah aplikasi stack lokal](./releases.md#changing-a-local-stacks-applications).

Jalankan **CLI kandidat** dengan `backend upgrade <sealed-dist> --check` sebelum
merencanakan aktivasi. Perintah ini memvalidasi identitas owner dan kontrak dari instans yang dipilih
sebelum mendelegasikan ke guardian atau mengosongkan (drain) backend. Pemeriksaan dijalankan
lagi sebelum menyiapkan serah terima, dan kandidat secara independen memverifikasi
owner-nya sebelum mengambil alih kendali. Owner versi lama tanpa deklarasi kapabilitas
tidak dapat memenuhi persyaratan baru. Ketidakcocokan versi juga ditolak; nomor
versi yang lebih besar tidak diasumsikan kompatibel ke belakang.

`backend status --json` mengekspos `execution.ownerCapabilities`. Bidang yang tidak ada
berarti backend tidak melaporkan kontrak ini; objek kosong berarti
owner-nya tidak mengiklankan kontrak apa pun. `handoffSupported: true` mendeskripsikan mekanisme transfer,
bukan kompatibilitas dengan setiap backend di masa depan. Jika kontrak yang dibutuhkan tidak ada,
biarkan backend saat ini tetap berjalan dan siapkan transisi owner yang terkendali beserta
inventaris aplikasi, anggaran kesiapan, dan rollback. Jangan pernah melewati penolakan
tersebut dengan mengganti berkas yang aktif atau mengubah kapabilitas yang diiklankan.

Preflight kandidat memiliki tenggat waktu 30 detik. Kegagalan mempertahankan kode
`BACKEND_PREFLIGHT_*` terstruktur beserta hash runtime, PID child, waktu yang telah berlalu, fase
pemuatan yang terakhir dilaporkan, status keluar, dan stderr yang dibatasi. JSON CLI mempertahankan detail
kesalahan yang sama yang dibawa melalui Netron. Pesan progres pemuatan hanya bersifat diagnostik:
admisi tetap memerlukan respons protokol yang berhasil. Timeout dengan fase
`not-reported` berarti tidak ada progres valid yang diterima; hal ini tidak menetapkan
penyebab tertentu atau membenarkan aktivasi kandidat.

Pembaruan hangat memerlukan `backendHandoffReviewProtocol: 1` pada backend yang sedang melayani
dan guardian-nya. `--check --json` mengembalikan admisi hanya-baca yang berisi
identitas controller, digest konfigurasi efektif, dan percobaan pencadangan secara persis.
Perintah ini dapat memeriksa pencadangan milik sendiri yang diketahui saat pemulihan berstatus `pending`; perintah ini tidak
menerbitkan sertifikat siap, membatalkan pekerjaan, atau mengotorisasi penghentian. Hasil yang tidak
diketahui, pemulihan, dan operasi asing tetap memblokir tinjauan.

Perintah `backend upgrade` mandiri adalah operasi langsung: perintah ini memperoleh admisi
baru dalam pemanggilan tersebut. `--check` yang terpisah adalah inspeksi, bukan persetujuan
yang disimpan. Rencana fleet dan local-sync mempertahankan admisi yang telah ditinjau di berbagai pemanggilan.

Penerapan admisi menggunakan pemeriksaan revisi compare-and-set dari jurnal operasi
pencadangan. Percobaan yang telah ditinjau dan selesai diamati tanpa pengulangan. Percobaan
baru atau revisi aktif yang berubah memerlukan rencana baru. Setelah pengosongan (drain),
controller membekukan checkpoint-nya dan membandingkan registri, definisi efektif,
deklarasi infrastruktur yang diselesaikan dan ID bawaan, lingkungan eksekusi, izin
owner, serta inventaris aplikasi dengan hasil tinjauan.
Kandidat memeriksa infrastruktur bawaan terhadap checkpoint beku yang persis tersebut
sebelum penghentian. Konfirmasi prepare yang hilang tidak dicoba ulang: periksa
tiket awal dan checkpoint sebelum melanjutkan.

## Transisi pertama {#first-transition}

Jalankan `omnitron backend status --json` sebelum merencanakan pembaruan. `mode: coupled` berarti backend secara langsung memiliki worker-nya. Fork dan thread yang sedang berjalan tersebut tidak dapat dipindahkan ke parent lain tanpa mengubah siklus hidupnya. **Transisi pertama memerlukan satu kali restart aplikasi secara terkendali.** Perintah upgrade menolak daemon lama sebelum menguras (draining) atau menghentikan apa pun.

Selama jendela pemeliharaan yang disetujui, pertahankan konfigurasi saat ini, pendaftaran proyek, inventaris yang berjalan, dan build sebelumnya. Gabungkan konfigurasi berikut ke dalam konfigurasi daemon yang sudah ada; jangan mengganti pengaturan autentikasi atau aksesnya:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Direktori tersebut harus dimiliki oleh pengguna daemon, memiliki mode `0700`, dan cukup pendek untuk path Unix socket (socket terpanjang yang dihasilkan harus muat dalam 100 byte). Checkpoint dan socket menggunakan `0600`. Konfigurasi harus dapat diserialisasi; hook yang dapat dieksekusi ditempatkan di modul bootstrap aplikasi.

Mulai dari artefak backend yang tersegel (sealed) dan verifikasi kesehatan aplikasi, kesiapan, child PID, keanggotaan pool, dan integritas runtime yang terdaftar. Worker bootstrap aplikasi menggunakan adaptor Omnitron dan instance Titan yang terpasang pada aplikasinya masing-masing, menjaga identitas DI tetap independen dari pohon dependensi backend. Adaptor yang tidak kompatibel atau hilang akan ditolak dengan error eksplisit.

## Build dan segel {#build-and-seal}

Lakukan build dan pengujian di checkout terpisah atau direktori staging. Jangan pernah membangun ulang dependensi di bawah aplikasi yang sedang berjalan. Source tree harus bersih dan backend harus berisi `BUILD.json` yang valid.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Freezer menyalin penutupan (closure) dependensi runtime yang terpasang dan executable Node saat ini ke pohon baru yang dimiliki oleh akun instance, menulis ulang tautan paket di dalam artefak, dan mencatat hash file di `RUNTIME.json`. Proses ini tidak menjalankan skrip instalasi, upgrade paket, atau operasi jaringan. Argumen opsional `package=compiled-package-directory` memilih paket workspace yang dibangun secara eksplisit; versinya harus cocok dengan grafik yang terpasang. Simpan artefak tersegel saat ini untuk rollback. Jika paket menyertakan Console, output lengkapnya harus ada di `webapp/dist/index.html`; direktori `webapp` yang tidak lengkap akan ditolak. Paket headless tidak menyertakan direktori tersebut. Sertakan frontend sebelum penyegelan alih-alih memodifikasi artefak yang sudah terpasang.

Gunakan executable Node dan CLI milik artefak tersebut saat memulai rilis tersebut:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalasi permanen dan cold start {#permanent-installation-and-cold-start}

`backend upgrade` memasang rilis kandidat dan rollback ke penyimpanan permanen instance sebelum menguras backend. Setiap direktori dialamatkan menggunakan SHA-256 lengkapnya di bawah `$OMNITRON_HOME/runtime/releases/`. Penyalinan tidak pernah memindahkan atau menulis ulang rilis yang sedang berjalan. Executable Node, backend, dan penutupan dependensi yang disalin divalidasi ulang sebelum publikasi dan eksekusi; direktori yang sudah ada dengan isi berbeda akan ditolak.

Selektor startup disimpan secara transaksional di `runtime/state.db`, menggunakan penyimpanan status daemon yang sudah ada dengan durabilitas SQLite penuh. Selektor ini mencatat rilis saat ini, rilis sebelumnya, revisi selektor, dan rilis launcher yang dipin secara terpisah. Lease instalasi eksklusif mencegah upgrader atau selektor berjalan bersamaan; lease dari installer yang sudah mati dapat dipulihkan. Cold startup berbagi lease tersebut hingga daemon selesai diinisialisasi, menutup kondisi balapan (race) antara pemilihan versi dan file PID.

Setelah upgrade pertama berhasil, gunakan titik masuk (entry point) yang stabil:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Untuk `OMNITRON_HOME` yang berbeda, launcher berada di direktori `runtime/bin` milik instance tersebut dan mempertahankan path instance-nya. Launcher mengikuti rilis yang dipilih dan menggunakan Node milik rilis itu sendiri. Jalur startup detached dan foreground normal juga menghormati selektor. Artefak terpilih yang hilang, dimodifikasi, atau tidak kompatibel akan menghasilkan error, dan tidak pernah melakukan fallback implisit ke source checkout.

Startup foreground melepaskan lease instalasi setelah inisialisasi sambil tetap menjalankan proses daemon. Launcher yang meneruskan eksekusi ke runtime terpilih akan menunggu proses tersebut dan mempertahankan exit status-nya. Kualifikasi CLI native mencakup startup detached, startup foreground terpasang, dan penerusan dari runtime lain, termasuk shutdown RPC dan pemanggilan berulang terhadap daemon yang sudah berjalan.

Untuk menyiapkan instalasi saat backend dan execution owner dalam keadaan berhenti:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` hanya menyalin dan memverifikasi. `select` menolak backend atau owner yang sedang berjalan, aktivasi yang belum selesai, dan transisi migrasi yang tidak kompatibel. Gunakan `upgrade` untuk instalasi residen yang sedang berjalan. Memilih rilis tidak memutar ulang checkpoint handoff lama: cold start normal membaca registri proyek dan konfigurasi saat ini. Owner yang masih hidup dengan aplikasi yang ada tetap memerlukan pemulihan tervalidasi, bukan rekonsiliasi startup.

Niat aktivasi disimpan secara persisten sebelum penghentian (retirement); selektor melakukan commit hanya setelah pemeriksaan kesiapan publik dan identitas aplikasi lulus. Jika koordinator mati atau publikasi gagal, aktivasi yang belum selesai akan memblokir cold startup. `backend recover` dapat memverifikasi dan mengakui penerus yang sudah siap tanpa meluncurkan pengendali kedua; jika tidak, perintah tersebut memulihkan rollback terverifikasi setelah membuktikan bahwa backend tidak ada dan inventaris owner tidak berubah. Diagnostik administratif dan pemulihan tetap dapat diakses melalui launcher stabil selama kondisi ini. Setelah aktivasi berhasil, rilis manajemen yang terbukti berfungsi menjadi bootstrap pemulihan; kandidat yang gagal tidak dapat menggantikannya. Rollback lama di kemudian hari tetap mempertahankan rilis manajemen yang mumpuni tersebut.

`execution/active-backend.json` tetap menjadi tanda terima diagnostik. Basis data instalasi adalah selektor startup. Tidak ada penghapusan rilis otomatis: pertahankan rilis yang dipilih, rollback, dan launcher, serta setiap artefak yang masih digunakan oleh owner atau aplikasi. Secara khusus, memasang backend permanen tidak memindahkan owner yang sudah berjalan dari artefak aslinya.

## Mengganti backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` memvalidasi artefak kandidat dan rollback tanpa menguras permintaan. Aktivasi mengulangi validasi sebelum penghentian. File migrasi basis data yang berubah ditolak secara default. Ekspansi skema master yang kompatibel memerlukan rencana terpisah dan tepat seperti yang dijelaskan di bawah ini. Penggantian juga memeriksa jurnal migrasi yang ada melalui runner Kysera bersama milik Omnitron sebelum membuka ingress publik. Migrasi yang tertunda, berubah, atau tidak dikenal serta belum disetujui akan menolak kesiapan; pemeriksaan ini tidak pernah membuat riwayat atau menerapkan migrasi. Catatan lama tanpa checksum tetap berstatus tidak terverifikasi secara eksplisit oleh `omnitron migrate verify --daemon`. Menerapkan migrasi secara terpisah tidak melewati pemeriksaan kompatibilitas artefak.

Penggantian berjalan melalui batasan-batasan berikut:

1. Tolak sesi SSH aktif, transfer file, pipeline, dan build rilis. Kuras (drain) panggilan RPC yang sudah diterima, operasi properti, tugas Netron, dan rekonsiliasi infrastruktur hingga balasannya selesai.
2. Verifikasi dan pasang artefak kandidat/rollback; validasi identitas dan spesifikasi kontainer native. Tangkap kepemilikan proyek, retry backoff, konfigurasi pemantauan, dan identitas aplikasi dalam checkpoint privat.
3. Jeda polling metrik dan evaluasi peringatan. Selesaikan pengumpulan sampel child yang sudah diminta dan simpan batch yang diterima. Tunggu pekerjaan peringatan yang sudah berjalan hingga selesai. Setelah langkah-langkah ini berhasil, catat grant pengendali baru sebelum mengizinkan mutasi pertamanya. Owner memeriksa epoch pada operasi tulis dan pengakuan (acknowledgement).
4. Hentikan layanan backend saja. Owner terus menjalankan aplikasi dan menangkap log.
5. Jalankan kandidat dan adopsi infrastruktur yang ada. Buka RPC publik dan lanjutkan polling metrik setelah kandidat siap.
6. Verifikasi kesiapan publik, identitas owner, epoch, PID aplikasi, waktu mulai, dan jumlah restart. Baru setelah itu selesaikan penghentian.

**Jika handoff habis waktu (timeout) sebelum penghentian.** Backend yang melayani akan melanjutkan polling.
Periksa `omnitron --json backend installation` untuk melihat aktivasi yang belum selesai dan
`omnitron --json status` untuk generasi owner dan aplikasi.
`omnitron --json metrics` menampilkan penulisan terakhir yang di-commit, sampel dalam antrean, dan
jumlah yang dibuang dalam proses ini.

Backend yang melayani yang dibangun dari `0f4b697b` atau turunannya melaporkan apa yang sedang
ditunggu pada batas waktu 30 detik. Misalnya, `child metric sampling` mengidentifikasi
penarikan yang belum selesai, `metric storage flush` mengidentifikasi persistensi, dan
`writing the firing delivery receipt` mengidentifikasi penulisan basis data setelah peringatan
dikirim. `pendingSamples` dan `writing` menunjukkan antrean metrik pada saat itu.
Persistensi metrik dapat selesai sementara notifikasi masih dikirimkan.
Build yang lebih lama melaporkan satu timeout metrik tunggal untuk semua penantian ini.

Sebuah pool dapat mengganti worker setelah handoff sesuai kebijakan daur ulang normalnya. Bandingkan inventaris yang ditangkap pada saat transfer terlebih dahulu. Untuk perubahan PID berikutnya, cocokkan ID worker di log owner dengan alasan daur ulangnya (misalnya, `max_lifetime`) dan exit code-nya.

Kandidat yang gagal akan dihentikan dan artefak sebelumnya dijalankan di bawah epoch baru. Rollback tidak menggunakan kembali grant lama. Kegagalan membuktikan identitas atau pelestarian inventaris akan menghentikan pemulihan otomatis alih-alih menebak proses mana yang harus dimatikan atau diluncurkan ulang.

Layanan yang gagal sebelum membuat kontainer dapat mentransfer status gagalnya ketika inspeksi Docker native memastikan bahwa kontainer tersebut tidak ada. Checkpoint mengikat ketidakhadiran tersebut secara terpisah dari layanan yang diinginkan dan error-nya; kandidat memverifikasinya lagi dan mempertahankan status kegagalan tersebut. Daemon Docker yang tidak tersedia bukanlah bukti ketidakhadiran. Kontainer yang sebelumnya teramati lalu hilang, identitas/spesifikasi kontainer yang berubah, atau checkpoint lama tanpa bukti ini tetap menolak transfer. Handoff tidak memperbaiki infrastruktur atau mengubah layanan yang gagal menjadi sehat.

### Memverifikasi tanda terima mount sebelumnya {#historical-mounts}

Beberapa backend lama mencatat mount sesuai urutan yang dikembalikan oleh Docker.
Selama handoff, kandidat memeriksa setiap kontainer yang dipertahankan satu kali. Jika
perbandingan kanonis berbeda, kandidat dapat membandingkan tanda terima
sebelumnya secara lengkap terhadap pengamatan yang sama dalam urutan aslinya.
Proses ini tidak dapat mencampur format perbandingan antar layanan atau mencoba urutan alternatif.

Setelah cocok, monitor menggunakan perbandingan kanonis. Monitor mempertahankan
persetujuan asli untuk pemulihan dan memeriksa kembali sumber daya saat kembali. Jika bukti yang
diperlukan hilang, handoff berhenti. File gateway yang berubah memerlukan
[pembaruan konfigurasi yang ditinjau](./releases.md#prepare-gateway) secara terpisah. Kontainer yang sedang berjalan
saja tidak dapat membuktikan konfigurasi mana yang dimuat oleh worker-nya.

## Pemulihan setelah crash backend {#recovery-after-a-backend-crash}

Backend residen yang tersegel memelihara jurnal pemulihan privat di samping soket owner, tepatnya di `execution/recovery.db`. Jurnal ini menggunakan kembali penyimpanan SQLite daemon dengan `synchronous=FULL`. Sebelum mengubah pembukuan kepemilikan, backend secara persisten membatalkan sertifikat sebelumnya; penulisan yang gagal akan menolak mutasi tersebut. Snapshot terakhir tetap tersedia secara privat untuk diagnosis, tetapi tidak pernah diterima sebagai sertifikat pemulihan yang berlaku saat ini.

Setiap lima detik, backend yang sedang tenang membaca pembukuan owner, registri proyek, dan infrastrukturnya tanpa mengosongkan ingress, memprovisi kontainer, atau menjeda aplikasi. Backend ini hanya memublikasikan generasi yang stabil tanpa mutasi eksekusi atau operasi siklus hidup yang belum selesai. Sesi SSH, transfer, pipeline, dan build yang aktif mencegah sertifikasi. Snapshot yang tidak berubah tidak akan ditulis ulang. `execution.recovery` melaporkan `pending`, `ready`, atau `unavailable` beserta alasannya; operasi yang tertunda bukanlah kegagalan kesehatan aplikasi.

Jalankan `omnitron backend recover` tanpa checkpoint untuk memulihkan backend yang mengalami crash dari sertifikatnya saat ini. Perintah ini menolak controller yang masih hidup, aktivasi yang belum selesai, artefak terpilih yang tidak terverifikasi atau berbeda, registri proyek yang diubah dari luar, grant owner/controller yang berubah, atau perbedaan apa pun dalam inventaris aplikasi yang tercatat. Adopsi infrastruktur memeriksa spesifikasi kontainer aktual sebelum kesiapan publik. Pemulihan memperoleh fenced grant baru dan menggunakan jalur penggantian tervalidasi yang sama seperti pembaruan terencana; pemulihan ini tidak pernah memutar ulang startup aplikasi atau migrasi.

Crash yang terjadi selama mutasi dapat membuat pemulihan tidak tersertifikasi. Inventaris proses yang berubah, termasuk restart aplikasi setelah sertifikat diterbitkan, juga memerlukan rekonsiliasi alih-alih adopsi otomatis. Gunakan alasan yang dilaporkan dan jurnal privat untuk menyelidiki; jangan menghentikan owner yang masih hidup hanya agar pemeriksaan lolos. Jika pemulihan itu sendiri terinterupsi setelah menyiapkan grant-nya, instalasi runtime mencatat checkpoint handoff eksplisit untuk `omnitron backend recover /absolute/private/handoff-ID.json`.

Jurnal itu sendiri tidak memasang supervisor OS atau menjanjikan pemulihan dari kegagalan owner/host. Mode tidak terkelola tetap memerlukan operator atau controller eksternal untuk memanggil pemulihan setelah membuktikan bahwa backend telah mati.

## Supervisi OS Independen {#independent-os-supervision}

Dengan `executionHost.enabled`, `omnitron service install --prepare` menulis rencana yang dapat ditinjau di bawah `runtime/supervision-plan` tanpa menghentikan proses atau memuat layanan OS. Rencana tersebut berisi konfigurasi runtime privat dan kedua definisi layanan. Untuk backend yang sedang berjalan, persiapan memerlukan sertifikat pemulihannya saat ini dan mengambil environment dari proses tersebut. Perintah ini menunggu hingga 15 detik untuk sertifikat yang tertunda, sembari melepaskan lease instalasi di antara percobaan agar penerbit dapat melanjutkan prosesnya. Setiap percobaan mengulang pemeriksaan admisi; sertifikat harus cocok dengan PID backend saat ini dan runtime yang dipilih. Waktu tunggu yang habis akan melaporkan penolakan secara spesifik dan tidak menerbitkan rencana parsial. Penantian ini tidak pernah menghentikan proses atau melewati validasi pemulihan. Instalasi mempertahankan environment yang telah disiapkan selama jeda tersebut alih-alih menggantinya dengan nilai dari shell yang menjalankan instalasi. Owner aktif yang tidak terkelola tidak dapat mengubah kepemilikan layanan OS secara langsung di tempat: selesaikan penonaktifan awal yang terkendali sebelum menjalankan `omnitron service install`. Instalasi akan menolak backend atau owner yang sedang berjalan alih-alih menghentikannya secara implisit.

Rencana bawaan mengikat kedua peran ke runtime yang dipilih. Untuk menyiapkan owner terpasang yang berbeda, gunakan `omnitron service install --prepare --owner-runtime <sha256>`. Verifikator artefak biasa memeriksa byte tersegelnya, kompatibilitas native, dan kapabilitas eksekusinya terhadap backend yang dipilih. Rencana ini mencatat kedua hash dan merender setiap peran dari file eksekusinya masing-masing; instalasi mensyaratkan hash owner, hash backend yang dipilih, dan cakupan layanan yang sama. Hal ini memungkinkan kombinasi pemulihan yang dikualifikasi secara eksplisit tanpa mengedit file layanan yang dihasilkan. Namun, hal ini tidak menjamin kompatibilitas aplikasi atau skema data: kualifikasikan keduanya secara terpisah, termasuk segala keterbatasan pemantauan sumber (source-watch).

Setelah menghentikan instance, ulangi `omnitron service install --prepare` untuk meninjau owner terpasang yang berbeda atau backend yang baru dipilih. Persiapan memvalidasi struktur rencana tersimpan, instance, direktori eksekusi, cakupan layanan, dan identitas peran native. Perintah ini menyalin environment privat yang tersimpan secara persis, termasuk rahasianya, meskipun shell yang melakukan persiapan tidak memiliki variabel terkait. Catatan tersimpan yang tidak valid akan ditolak; persiapan tidak menggantinya dengan nilai bawaan shell. Tinjau rencana baru tersebut sebelum melakukan instalasi. Instalasi tetap menolak pilihan owner atau backend yang berubah hingga persiapan eksplisit mencatat pengikatan tersebut.

Persiapan dan instalasi berbagi kunci operasi runtime. Instalasi juga mensyaratkan agar pekerjaan launchd tidak dimuat (unloaded), atau unit systemd berstatus tidak aktif tanpa pekerjaan yang mengantre, serta memeriksa ulang bukti proses sebelum menulis file aktif. Hasil kueri OS yang tidak dikenal akan menolak instalasi. Untuk jendela owner yang direncanakan, pastikan terlebih dahulu adanya sertifikat pemulihan yang siap, guardian yang siap tanpa operasi yang tertunda, dan pemilihan runtime yang sudah menetap; sertifikat dapat menjadi siap sebelum serah terima selesai.

Untuk jendela pemeliharaan owner, tinjau dan hentikan setiap stack aplikasi dengan `stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan mode yang sama dengan digest tinjauannya. Langkah ini mempertahankan database, cache, kontainer stack lainnya, kepemilikan, dan rilis yang dipilih sambil menonaktifkan pemulihan aplikasi secara persisten serta membatasi pemulai watcher/pemulihan. Konfirmasikan penghentian proses dan setiap tanda terima per-node sebelum mematikan layanan owner native. Jangan menggantinya dengan penghentian stack penuh ketika rencana mensyaratkan infrastruktur tetap tersedia. Kontainer yang dipertahankan saja tidak membuktikan keamanan pemulihan aplikasi atau skema data; kualifikasikan rilis yang tepat dan pemulihan domain secara terpisah. Setelah owner baru terverifikasi, mulai rilis yang telah ditinjau secara eksplisit dan periksa kesehatannya. Restart backend atau owner tidak boleh membatalkan penghentian pemeliharaan secara diam-diam.

Owner berjalan di `dev.omnitron.owner` pada macOS atau `omnitron-owner.service` pada Linux. Layanan daemon yang ada menjalankan guardian, yang memiliki semua generasi backend. Guardian menggunakan fungsi penggantian dan pemulihan tersertifikasi yang sama seperti CLI. Pembaruan dan pemulihan CLI didelegasikan melalui Unix socket privatnya, sehingga penerus yang diluncurkan dari shell tidak dapat lolos dari supervisi OS. Identitas kontrol privat backend yang dipilih menentukan home instance-nya sebelum pencarian supervisor; socket publik kustom tidak pernah dialihkan ke instance bawaan milik shell pemanggil. Pemulihan memperoleh instance dari checkpoint yang tervalidasi atau jurnal tersertifikasi dan memeriksa direktori eksekusinya. Guardian menolak pembaruan atau pemulihan milik instance lain. Tidak ada endpoint HTTP publik yang mengekspos socket ini.

Inspeksi kesehatan berkala oleh guardian tidak dianggap sebagai operasi operator. Satu perintah dapat memesan admisi selama inspeksi baca-saja tersebut berlangsung, paling lama sepuluh detik. Perintah kedua, pemulihan aktif, atau penonaktifan akan ditolak. Admisi mengulang pemeriksaan isolasi sebelum memulai pekerjaan. Perintah yang melebihi batas waktu tidak pernah dieksekusi di kemudian hari, dan `operationPending` mencakup perintah yang dipesan tersebut. Perbaikan ini berada di dalam guardian: mengganti backend saja tidak dapat memperbarui perilaku admisi guardian yang lebih lama.

Sebelum menerima owner terkelola, backend memverifikasi PID utama launchd/systemd native, parent guardian-nya, dan, pada Linux, cgroup owner/backend yang terpisah. Flag konfigurasi atau environment saja tidak dapat memastikan isolasi. Titik masuk layanan memverifikasi artefak yang terikat sebelum mengimpor runtime. Kandidat backend tetap berada dalam grup proses guardian; proses owner dan aplikasi tetap berada dalam layanannya yang terpisah.

Jika backend mati, guardian hanya memulihkannya dari checkpoint tersertifikasi atau aktivasi terinterupsi yang tercatat. Jika guardian mati, OS me-restart-nya dan pemeriksaan kepemilikan yang sama tetap berlaku. Percobaan ulang pemulihan menggunakan backoff terbatas dan mempertahankan alasannya ketika status tidak dapat dibuktikan. `omnitron service status` membaca diagnostik guardian bahkan saat backend tidak tersedia; `execution/supervisor.log`, `supervisor-state.json`, dan `backend-startup.log` privat menyediakan bukti dasarnya. Backend aktif yang belum terverifikasi tidak pernah diduplikasi atau dihentikan secara otomatis.

Layanan owner secara sengaja tidak me-restart setelah mengalami crash pada boot host yang sama. Beberapa aplikasi klasik menggunakan grup proses terpisah, sehingga owner baru tidak dapat berasumsi semua proses pendahulunya telah hilang. Tanda terima persisten membedakan penonaktifan bersih, boot host baru, dan kepemilikan yang tidak pasti. Rekonsiliasi proses yang masih bertahan sebelum pemulihan owner; mengubah tanda terima saja bukanlah rekonsiliasi. Perintah normal `omnitron down` menghentikan layanan dan aplikasi, dan `omnitron up` memulainya kembali. Restart OS khusus backend tetap mempertahankan aplikasi ketika checkpoint tersertifikasi tersedia.

Untuk cakupan sistem, lakukan persiapan sebagai pemilik instance non-root dengan `omnitron service install --scope system --prepare`, lalu minta administrator menginstal file unit yang telah ditinjau pada path yang dilaporkan. Unit sistem menyebutkan akun tersebut secara eksplisit. Jangan menyiapkan runtime aplikasi sebagai root atau menyalin rahasia ke dalam direktif environment unit. Catatan supervisi privat menyimpan nilai environment runtime yang diperlukan; definisi unit hanya memuat path instance.

### Memigrasi node Linux yang sudah ada {#migrating-an-existing-linux-node}

Daemon yang terkopel memiliki proses aplikasinya sendiri. Transisi pertamanya ke layanan sistem independen memerlukan restart aplikasi yang terkendali. Penggantian **backend** berikutnya mempertahankan owner, PID aplikasi, dan pengikatan dependensi runtime. Mengganti owner itu sendiri tetap memerlukan jendela pemeliharaan.

Siapkan salinan tersegel menggunakan file eksekusi Node dan dependensi terpasang dari node tersebut. Sebelum menghentikan apa pun, validasi pembaca bootstrap aplikasi, kesehatan operasional, izin socket privat, identitas supervisor native, dan environment tersimpannya. Simpan konfigurasi lama, definisi unit, registrasi proyek, dan cadangan SQLite daring; siapkan unit owner/backend baru serta prosedur rollback yang konkret secara berdampingan dengan instalasi yang sedang berjalan.

Penggantian owner juga memerlukan pemeriksaan pemulihan aplikasi dingin (cold application recovery) di kedua arah. Jalankan admisi rilis biasa terhadap registrasi proyek aktual, input konfigurasi, dan arsip yang dipilih untuk kandidat maupun rollback. Handle peluncuran yang dipertahankan oleh aplikasi yang sedang berjalan tidak membuktikan bahwa owner baru dapat memuat rilisnya setelah input tersebut berubah. Pemeriksaan serah terima backend yang berhasil saja tidak mengkualifikasi pemulihan tersebut. Selesaikan penyimpangan deklarasi sebelum jendela pemeliharaan dimulai; jangan melewati verifikasi digest selama pemulihan.

Proses anak bootstrap dan pool menggunakan `cwd` yang dideklarasikan aplikasi, dengan fallback ke direktori proyeknya. File persisten seharusnya berada di sana atau di direktori data yang dikonfigurasi secara eksplisit, tidak pernah di dalam runtime owner yang tersegel. Validasi batasan ini dengan proses anak nyata; hash paket yang tidak berubah tidak membenarkan penulisan tak terduga ke pohon runtime terpasang.

Pertahankan akun instance yang ada, direktori home, dan pengikatan dependensi aplikasi. Mengubah instalasi lama milik root ke akun lain merupakan migrasi terpisah: hal itu dapat memengaruhi file aplikasi, kredensial, dan akses kontainer. Alur otomatis `service install --prepare` tetap mensyaratkan akun non-root untuk instalasi sistem baru. Migrasi yang ditinjau administrator atas instance milik root yang sudah ada harus secara eksplisit mempertahankan identitas dan path kontrol privat tersebut; hal itu tidak mengizinkan daemon kedua atau socket bersama.

Selama jendela pemeliharaan yang disetujui, nonaktifkan pemantauan file, hentikan aplikasi secara tertib, verifikasi bahwa prosesnya telah keluar, lalu nonaktifkan daemon lama. Aktifkan eksekusi residen, pilih runtime tersegel, dan instal kedua layanan yang disupervisi secara independen. Mulai owner sebelum backend. Konfirmasikan inventaris aplikasi awal, kesehatan operasional, sertifikat pemulihan yang siap, cgroup native yang terpisah, dan pengiriman log yang persisten sebelum melanjutkan ke node lain.

Rencanakan startup proses dan kesiapan domain secara terpisah. Sebuah pemroses aliran (stream processor) dapat berstatus daring saat sedang merekonstruksi jendela observasi yang lengkap; koneksi yang sehat atau PID yang berjalan bukanlah bukti bahwa keluarannya dapat digunakan. Tetapkan anggaran penerimaan berdasarkan kebutuhan data nyata beban kerja, latensi startup, dan ritme pengambilan sampel. Misalnya, jendela input lima menit dapat memerlukan satu menit penuh tambahan pada batasnya. Batas waktu kesehatan umum selama empat menit akan memaksa rollback yang tidak perlu dan menimbulkan celah kedua pada input tersebut.

Catat pemeriksaan tertunda terbaru, alasannya, dan waktu tunggu yang telah berlalu. Koneksi yang berhasil di kemudian hari menggantikan kesalahan socket sebelumnya dalam diagnosis; jangan laporkan kesalahan usang tersebut ketika kesehatan domain adalah penghambat sebenarnya. Pertahankan hasil kesehatan asli dan tahan keluaran dependen hingga pemeriksaan tersebut lolos. Jangan pernah memalsukan kelengkapan, memutar ulang prakiraan yang terlewat, atau me-restart kolektor yang sehat berulang kali demi menghilangkan peringatan jendela data. Sertakan persyaratan kesiapan yang sama dalam verifikasi rollback. Jika pemulihan runtime telah berhasil tetapi kesiapan data masih tertunda, laporkan kedua status tersebut secara terpisah dan verifikasi pemulihan sebelum menutup catatan pemeliharaan.

Rollback memulihkan kepemilikan layanan, konfigurasi, dan runtime yang dipertahankan. Proses ini harus terlebih dahulu membuktikan bahwa owner baru dan proses aplikasinya telah berhenti. Pertahankan log yang baru ditulis, konfirmasi replikasi, dan data aplikasi: jangan memulihkan snapshot SQLite pra-transisi di atasnya. Simpan jurnal runtime dan eksekusi dari transisi yang gagal untuk keperluan diagnosis.

Deployment aplikasi jarak jauh mengenali backend terkelola yang menetap dan tersegel melalui runtime yang dipilih, parent guardian native, dan cgroup owner/backend yang terpisah. Pilihan yang usang atau proses yang tidak cocok akan ditolak. Alur kerja `fleet upgrade` yang terkopel akan menolak node yang disupervisi secara independen sebelum menghentikan atau mengikat ulang aplikasi apa pun. Gunakan `fleet rollout` untuk backend terkelola jarak jauh yang terdaftar dan `backend upgrade <sealed-runtime>/packages/0/dist` untuk supervisor lokal. Pertahankan bundel framework yang masih dirujuk oleh aplikasi.

## Metadata checksum pada migrasi yang ada {#checksum-metadata-on-existing-migrations}

Menambahkan checksum yang dideklarasikan ke migrasi prosedural yang ada tidak mengubah operasi skemanya. Pemeriksaan kompatibilitas bersama yang digunakan oleh pemilihan dingin (*cold selection*) dan penggantian backend hanya menerima perubahan ini apabila semua berkas dan folder migrasi tidak berubah serta sintaksis yang dapat dieksekusi pada registri identik setelah properti checksum literal tersebut dihapus. Nama, urutan, binding `up`/`down` yang diimpor, serta referensi migrasi SQL harus tetap tidak berubah. Entri dinamis, isi yang diubah, hook, pernyataan tambahan, dan penggantian checksum yang sudah dideklarasikan akan ditolak. Inspeksi mem-parsing registri tanpa mengimpornya atau mengeksekusi kode migrasi.

Guardian yang lebih lama masih membandingkan keseluruhan registri byte demi byte. CLI kandidat menjelaskan keterbatasan ini sebelum mengosongkan (*drain*) apa pun. Gunakan [transisi guardian yang ada](#updating-the-guardian) untuk memasang guardian dengan `migrationChecksumMetadata: 1`, sambil mempertahankan backend yang dipilih, pemilik eksekusi, dan proses aplikasi. Lalu ulangi `backend upgrade --check` dan transisi backend yang telah ditinjau. Langkah ini tidak memerlukan penggantian pemilik; perubahan kapabilitas pemilik lainnya tetap menjadi operasi pemeliharaan yang terpisah.

Tidak ada baris riwayat migrasi yang ditulis ulang atau diadopsi oleh pemeriksaan kompatibilitas ini. Checksum historis yang bernilai null tetap berstatus tidak diketahui, termasuk waktu eksekusi aslinya. Rollback ke registri yang lebih lama dapat menghapus deklarasi checksum, tetapi tidak pernah menghapus checksum yang sudah tercatat dari basis data. Runtime yang lebih lama tersebut mungkin tidak dapat memverifikasi deklarasi tersebut; hal ini tidak boleh dilaporkan sebagai bukti integritas yang baru. Perubahan SQL/skema tetap memerlukan rencana skema terpisah di bawah ini.

## Ekspansi skema yang kompatibel {#compatible-schema-expansion}

Perubahan skema dan penggantian backend adalah operasi yang terpisah. `omnitron backend schema prepare` membaca basis data master yang sedang berjalan dan menyimpan rencana privat; `omnitron backend schema apply` menerapkan atau melanjutkan rencana tersebut di bawah *advisory lock* Kysera yang sama seperti migrasi Omnitron biasa.

Jika peluncur (*launcher*) yang aktif lebih lama dari perintah-perintah ini, panggil kandidat terverifikasi secara langsung: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Memasang artefak saja tidak memilihnya atau memperbarui peluncur yang sedang berjalan. Setelah aktivasi backend berhasil, peluncur stabil menggunakan rilis yang dipilih.

Sebelum melakukan persiapan, aktifkan jembatan kompatibilitas yang mendukung protokol ekspansi skema 1 sambil mempertahankan registri migrasi yang ada. Untuk layanan independen, perbarui guardian ke rilis yang memahami rencana skema. Kedua langkah ini mempertahankan pemilik eksekusi dan proses aplikasi. Backend lawas tanpa protokol kompatibilitas akan ditolak.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Persiapan memasang kandidat tersegel (*sealed candidate*) tanpa memilih atau menjalankannya sebagai backend. Mulai Omnitron 0.4.13, tahap ini menggunakan peninjauan kepemilikan terbaru yang sama seperti serah terima backend: cadangan yang diketahui dan dimiliki secara lokal dapat tetap berjalan selama basis data diinspeksi. Peninjauan ini tidak membatalkan cadangan maupun mensertifikasi pemulihan. Penerapan skema tetap memerlukan sertifikat pemulihan idle yang berlaku saat ini; tidak ada DDL yang diotorisasi oleh persiapan saja. Rencana tersebut mengidentifikasi kedua hash runtime lengkap, instans, basis data PostgreSQL dan identitas skema yang sebenarnya, isi migrasi yang tidak berubah, registri berurutan, checksum baru yang persis, riwayat saat ini, dan pemilik yang dipertahankan. Rencana tidak berisi kata sandi basis data. Hanya migrasi yang dideklarasikan secara eksplisit sebagai ekspansi yang kompatibel ke belakang dalam kebijakan kandidat yang telah ditinjau yang memenuhi syarat. Nama berkas baru saja tidak cukup. Kebijakan 0.4.13 yang dipublikasikan mencakup hasil tanda terima replikasi, riwayat metrik, *lease* klaster, dan catatan admisi pipeline yang nullable. Setiap kandidat mendeklarasikan ekspansi yang didukungnya di `schema-expansion-policy.ts`. Rollback runtime mempertahankan kolom aditif beserta datanya. Rollback tidak boleh menjalankan *down migration* yang bersifat destruktif untuk menghapus permintaan yang telah ditinjau atau riwayat pemulihan. Kualifikasikan runtime rollback yang dipertahankan terhadap skema yang diperluas dan proyeksi DTO publiknya.

Tahap apply memverifikasi kembali instans aktif dan pilihan yang berlaku. Tahap ini menerbitkan tanda terima kompatibilitas yang persis secara persisten **sebelum** mengeksekusi DDL, lalu memeriksa riwayat sekali lagi pada koneksi terkunci milik Kysera. Akuisisi kunci basis data dibatasi lima detik per kunci dan masing-masing pernyataan dibatasi enam puluh detik; basis data yang terblokir menghasilkan galat, bukan penantian skema tanpa batas. Interupsi koordinator dapat meninggalkan rencana yang sudah disetujui: jalankan ulang perintah `apply` yang sama. Penambahan yang sudah ter-commit dikenali dari checksum yang tercatat dan tidak diputar ulang. Perubahan riwayat yang tidak terkait, penyimpangan (*drift*), definisi yang hilang, atau basis data yang berbeda akan menghentikan operasi.

Jurnal daemon kini menyimpan checksum konten baru melalui kolom checksum nullable milik Kysera. Nama yang sudah ada, stempel waktu, dan checksum lawas yang tidak diketahui tetap tidak berubah; hal ini tidak membuktikan sumber lama secara retroaktif. Inspeksi baca-saja tidak pernah membuat kolom tersebut. Selama penyiapan migrasi, Kysera menambahkannya sambil memegang kunci yang ada. Jurnal dan identitas kunci yang telah diterapkan tetap dipertahankan.

Runtime kompatibilitas menerima riwayat migrasi masa depan hanya apabila tanda terima privat cocok dengan artefak imutabelnya sendiri, isi migrasi asli, identitas basis data, dan setiap checksum masa depan yang teramati. Hal ini juga mendukung *cold restart* setelah migrasi ter-commit tetapi koordinator mati sebelum menandai rencana sebagai selesai. Baris masa depan yang tidak diketahui atau tanpa checksum akan ditolak. Runtime kompatibilitas tidak dapat melakukan rollback terhadap migrasi yang tidak dimilikinya.

Pada build yang memuat `d52ccdde`, peringatan **Linux storage degraded** menambahkan migrasi PostgreSQL `018_host_storage_alert` di master dan migrasi `002_host_storage_alert` di node SQLite. Sebelum ekspansi, jalankan backend kompatibel yang dapat membedakan peringatan yang dihasilkan secara lokal dari peristiwa yang diterima dari node terautentikasi. Omnitron memverifikasi penulis yang dipertahankan dan isi migrasi yang persis. Peristiwa sebelumnya yang asalnya tidak dapat dipastikan tetap berada di riwayat sebagai tidak terverifikasi. Master mengikat skema baru ke kedua runtime tersegel di dalam tanda terima lokalnya. Node SQLite menerapkan migrasinya saat startup dan dapat kembali ke backend kompatibel tersebut dengan riwayat lokal yang tetap utuh.
[Diagnostik penyimpanan host](./diagnostics.md#host-storage-health)

Untuk kembali ke jembatan yang dipertahankan, gunakan `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Skema tetap dalam kondisi diperluas. Baik upgrade maupun rollback memvalidasi ulang rencana yang diterapkan dan basis data; `--schema-plan` bukanlah penimpa (*override*) kompatibilitas umum. Simpan rencana, tanda terima, indeks tanda terima, serta kedua rilis tersegel selama rollback masih diperlukan.

Mulai Omnitron 0.4.13, instans terkelola yang dihentikan dapat memilih runtime terpasang menggunakan bukti terapan yang sama:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Basis data diinspeksi melalui lingkungan terkelola privat. Biner rollback asli tetap disematkan (*pinned*); kandidat yang diperbaiki harus mempertahankan seluruh pohon migrasi master dan node milik target. Persetujuan yang dipublikasikan, identitas basis data, urutan registri, checksum, dan riwayat divalidasi ulang. Inspeksi menggunakan sesi PostgreSQL baca-saja. Tidak ada DDL atau persetujuan baru yang tersirat. Persyaratan layanan yang dihentikan dan peninjauan infrastruktur yang normal tetap berlaku. Format terpersisten lainnya, seperti cadangan tidak dikenal yang telah ditinjau, dapat secara independen melarang backend yang lebih lama meskipun skema SQL-nya kompatibel.

Setelah rollback di tingkat aplikasi, skema aditif mungkin sudah ter-commit. Untuk kandidat yang diperbaiki dengan **definisi migrasi yang identik**, siapkan pengikatan baru dari rencana yang dipertahankan dan telah diterapkan:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Persiapan memverifikasi runtime tersegel asli, identitas basis data, urutan registri, isi migrasi, checksum, dan seluruh riwayat eksekusi. Persiapan mempertahankan garis dasar (*baseline*) asli; checksum lawas yang tidak diketahui tetap berstatus tidak diketahui. Penerapan pengikatan baru mengambil kunci migrasi yang sama dan tidak melakukan DDL apabila ekspansi yang ditinjau sudah selesai. Rencana yang belum selesai harus dilanjutkan terlebih dahulu; migrasi baru, riwayat yang berubah, atau runtime rollback asing akan ditolak. Rencana dan tanda terima asli tetap tersedia untuk audit dan rollback.

Alur kerja ini saat ini mencakup ekspansi PostgreSQL master. Transisi SQLite node lokal, perubahan skema yang bersifat destruktif, perubahan urutan, dan penyuntingan pada isi migrasi yang telah diterapkan memerlukan peluncuran terpisah. Tidak ada endpoint Console publik yang dapat mengeksekusi rencana skema atau artefak lokal.

## Memperbarui guardian {#updating-the-guardian}

`omnitron backend guardian` mengelola guardian secara independen dari pemilihan backend dan execution owner. Untuk layanan pengguna yang didukung dan layanan sistem Linux milik root yang memenuhi syarat, `omnitron backend guardian prepare` menyimpan sebuah rencana dan `omnitron backend guardian apply` menerapkannya atau melanjutkannya:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Berikan root runtime tersegel ke `guardian prepare`, bukan subdirektori `packages/0/dist`-nya. Direktori hasil kompilasi tersebut merupakan input untuk `backend upgrade`; penginstal guardian menyelesaikan file-filenya sendiri dari manifes runtime. Rollback yang telah ditinjau menggunakan artefak yang tercatat untuk masing-masing peran ketika rilis-rilis tersebut berbeda.

Gunakan runtime manajemen yang menyediakan `--check`. Perintah ini membaca rencana yang telah disiapkan dan memeriksa ulang backend terpilih, owner, inventaris, operasi yang tertunda, unit native, serta batas penghentian Linux tanpa memulai transisi. Tinjau `phase: prepared` dan `checked: true` sebelum persetujuan. Rencana yang sudah selesai mengembalikan tanda terima sebelumnya dengan `checked: false`, yang bukan merupakan pemeriksaan kesiapan baru. Penerapan melakukan pemeriksaan tersebut kembali di bawah lease instalasi.

Setelah meninjau bukti terkini, terapkan rencana yang sama secara terpisah.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jika peluncur yang terinstal lebih lama daripada perintah-perintah ini, panggil executable `node` kandidat dan `packages/0/dist/cli/omnitron.js` secara langsung. Tahap persiapan memverifikasi dan menginstal runtime manajemen tersegel, mencatat file unit yang dimuat serta identitas owner/aplikasi saat ini, dan menyimpan rencana privat. Tahap ini tidak menghentikan layanan. Catatan tersebut berisi konfigurasi supervisi dan unit asli untuk pemulihan; jangan publikasikan isinya.

Backend yang sedang melayani menyediakan jalur soket publiknya melalui layanan kontrol privat terautentikasi miliknya. Membaca konfigurasi ini tidak memerlukan sertifikat pemulihan. Dengan `backupHandoffProtocol: 1`, rencana juga mencatat secara persis upaya pencadangan milik lokal yang boleh dibatalkan oleh transisi. Persiapan dan `--check` hanya memeriksa operasi-operasi ini. Pemulihan, hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap menjadi penghalang.

Penerapan meneruskan referensi yang telah ditinjau ke handoff backend biasa. Upaya yang sudah selesai diamati tanpa pemutaran ulang; upaya aktif yang baru atau berubah memerlukan rencana baru. Setelah menguras pencadangan yang disetujui, backend memperoleh checkpoint ketatnya dan mencatat intensi aktivasi. Barulah setelah itu Omnitron menghentikan job OS native milik guardian, mengganti unit dan konfigurasi privatnya, lalu memulai guardian baru. Rilis backend yang ada dipulihkan dengan epoch controller yang baru. Proses owner dan aplikasi tetap berada di job terpisah milik mereka. Permintaan CLI dan Console dijeda sementara kontrol backend dipulihkan.

Jika balasan persiapan hilang, rencana tetap berada dalam status `preparing`. Melanjutkan rencana yang sama harus mengamati tiket controller aslinya; hal ini tidak pernah mengulang persiapan yang belum diakui atau menyimpulkan keberhasilan dari balasan yang hilang.

Sebuah pool dapat mendaur ulang worker saat rencana menunggu peninjauan. Jika pemeriksaan baca-saja menolak inventaris yang berubah sebelum penghentian, siapkan rencana baru dan tinjau bukti PID serta inventaris barunya. Pertahankan tanda terima lama. Perubahan setelah transisi dimulai memerlukan pemeriksaan terhadap fase dan checkpoint aslinya.

Rencana ini dapat dilanjutkan: jalankan perintah `apply` yang sama setelah terjadi interupsi koordinator. Perintah ini menolak unit yang berubah, owner yang berbeda, inventaris aplikasi yang berubah, atau aktivasi yang bertentangan. Rencana yang sudah selesai mengembalikan tanda terima aslinya tanpa memulai proses lain; gunakan `omnitron backend status` untuk melihat status saat ini. Untuk kembali ke guardian sebelumnya, siapkan rencana baru bagi runtime tersegelnya yang dipertahankan. Tidak ada migrasi basis data yang dilakukan, dan pemeriksaan kompatibilitas kandidat backend tetap berlaku.

Penggantian guardian mendukung layanan launchd/systemd pengguna serta layanan sistem Linux milik root dengan unit yang dimuat dan dapat dihentikan secara independen. Untuk cakupan sistem, persiapan memeriksa unit yang terinstal, executable-nya, propagasi penghentian, hook, dan drop-in. Penerapan memeriksa ulang properti-properti ini dan mempertahankan akun, lingkungan, serta direktori kerja unit tersebut. Siapkan dan tinjau rencana guardian terpisah untuk instalasi yang lebih lama daripada handoff fleet berpagar. Pembaruan runtime execution owner tetap memerlukan jendela pemeliharaan aplikasi.

Di Linux, cgroup guardian secara keseluruhan hanya boleh berisi guardian dan backend yang tercatat, tanpa turunan yang terisi. Penolakan melaporkan grup relatif serta PID yang diharapkan/diamati secara terpisah dari status grup yang beku atau ambigu. Inspeksi kesehatan dapat secara singkat memulai proses lain di grup root. Selama persiapan, Omnitron dapat menunggu hingga 1,5 detik di antara inspeksi penuh ketika kedua proses asli masih ada. Sistem memverifikasi masa hidup proses yang sama dan menerima rencana hanya setelah proses tambahan tersebut keluar. Jika penolakan berlanjut, periksa PID yang dilaporkan. Proses yang hilang, turunan yang terisi, atau status grup yang ambigu menyebabkan inspeksi gagal. Peninjauan dan penerapan memeriksa cakupan saat ini secara langsung, termasuk pemeriksaan sebelum menghentikan unit.

Kernel mendefinisikan `cgroup.procs` sebagai himpunan proses tidak terurut dan dapat mengulang suatu PID saat pembacaan. Pembaca menormalkan pengurutan dan entri berulang sembari tetap mempertahankan penolakan ketat terhadap proses tambahan atau yang hilang. Masa hidup proses, identitas executable, dan keanggotaan cgroup diperiksa dua kali secara independen; normalisasi tidak mengecualikan pemeriksaan tersebut. Lihat [antarmuka Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Pemantau checkpoint pemulihan mencoba ulang snapshot yang sibuk satu kali setelah 250 ms. Hal ini menghindari pengambilan sampel berulang terhadap pengurasan metrik singkat pada fase yang sama dari periode lima detik bersama. Owner yang sibuk tidak pernah disertifikasi: generasi controller, operasi yang sedang berjalan, dan revisi kepemilikan tetap harus sesuai. Status yang terus-menerus sibuk tetap `pending`, dan menghentikan pemantau akan membatalkan percobaan ulang yang terjadwal.

## Batasan penghentian owner {#owner-shutdown-boundaries}

Pembaruan owner adalah operasi pemeliharaan yang terpisah dari handoff backend. Kuras aplikasi melalui layanan kontrol owner privat, verifikasi bahwa PID-nya telah keluar, minta penghentian owner secara halus, dan tunggu tanda terima bersih yang tahan lama sebelum membongkar atau mengganti layanan native. Batas waktu yang terlampaui berarti transisi gagal; jangan memulai owner kedua atau melanjutkan ke host berikutnya.

Unit owner systemd baru menggunakan `SendSIGKILL=no` sambil mempertahankan cgroup-nya dan `Restart=no`. Batas waktu penghentian menyisakan proses yang belum terselesaikan untuk pemulihan eksplisit; hal ini tidak mengizinkan penghentian paksa (forced kill). Unit yang sudah terinstal mempertahankan pengaturan lamanya hingga pembaruan unit yang ditinjau dilakukan. launchd mempertahankan batas waktu OS yang terbatas: selesaikan penghentian halus privat sebelum membongkar job-nya, daripada menetapkan batas waktu penghentian sistem tak terbatas.

Owner mencatat tahap-tahap penghentian (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Kesalahan saat menghentikan aplikasi tidak melewatkan upaya terminasi pengelola proses terakhir. Setiap kegagalan penghentian aplikasi, pengurasan pengelola, terminasi, atau langkah persistensi akan mencegah terbitnya tanda terima bersih; panggilan penghentian berulang mempertahankan hasil gagal tersebut. Masa hidup PID native dan grup proses yang kosong tetap harus diverifikasi secara independen. `stopAll` aplikasi publik membiarkan pengelola tetap dapat digunakan; hanya owner/lifecycle yang melakukan penghentian terminalnya. Pertahankan tanda terima yang tidak bersih dan jurnal native. Pemulihan memerlukan bukti mengenai masa hidup owner yang tercatat, inventaris aplikasi yang dihentikan, dan grup proses OS yang kosong; mengubah tanda terima saja tidak pernah menjadi bukti. Pertahankan bukti tersebut dan tanda terima asli saat mencatat rekonsiliasi eksplisit.

Rekonsiliasi crash eksplisit mendukung launchd di macOS dan layanan sistem systemd di Linux. CLI menyegel observasi native sebelum pengurasan yang disetujui secara terpisah, lalu memverifikasinya kembali sebelum menerbitkan pengakuan sekali pakai. Persiapan mengharuskan seluruh identitas owner sebelumnya yang tercatat terbukti telah hilang dan tidak ada soket owner yang aktif. Backend/guardian yang masih bertahan beserta soketnya tetap berada dalam inventaris tersegel; keduanya tidak menghalangi persiapan rencana yang dapat ditinjau. Keduanya harus dihentikan, bersama seluruh proses dan soket aplikasi yang tercatat, sebelum pengakuan diberikan. Persiapan tidak pernah mengizinkan pengurasan atau memulai owner baru. Owner pengganti memeriksa bukti yang sama di bawah kunci kernel deskriptor warisan (`lockf` di macOS, `flock` di Linux). Keluarnya helper membiarkan kunci tetap dipegang oleh Node; matinya proses melepaskannya tanpa penghapusan file kunci usang. Tanda terima tidak bersih asli tetap utuh, dan catatan konsumsi yang tahan lama mencegah pemutaran ulang saat publikasi pengakuan terganggu.

Bukti macOS mengikat domain launchd dan UUID sesi boot, identitas kelahiran PID, turunan yang diamati, grup proses yang dipertahankan, dan soket Unix direktori eksekusi. Ini mencakup worker non-Node. Pagar host dan masa hidup proses berbagi `kern.bootsessionuuid` yang stabil; perubahan teks `kern.boottime` lawas tidak pernah menjadi bukti reboot. Tanda terima lawas yang kotor dipertahankan dan dapat diikat ke UUID saat ini hanya melalui rekonsiliasi tersegel eksplisit. Tanda terima penghentian lawas yang bersih tetap berlaku untuk startup biasa; perakitan log tetap mempertahankan penulis lawas aktif yang tidak dapat dibandingkan. Kelahiran proses dikumpulkan dalam UTC melalui satu kontrak identitas bersama untuk pemulihan log, bukti owner native, dan koordinasi peluncuran. Identitas waktu lokal lawas tetap ambigu selama PID-nya hidup; mengubah zona waktu pengamat tidak dapat membuktikan kematian proses atau melepaskan pagar pembaruan. Rencana pemulihan macOS baru menggunakan protokol 2, sehingga alat pemulihan sebelumnya menolaknya alih-alih salah menafsirkan identitas UTC. Gunakan alat pemulihan dan owner saat ini untuk rencana tersebut; owner lawas memerlukan prosedur pemulihan yang kompatibel dan ditinjau secara terpisah. Jurnal peluncuran mempertahankan bidang kelahiran lawas bernilai null di samping masa hidup kanonis sehingga backend yang lebih lama secara konservatif tetap mempertahankan penulis aktif selama rollback. Berbeda dengan cgroup Linux, grup proses tidak dapat mengungkap proses tak tercatat yang melepaskan diri dan berpindah induk sebelum observasi. Berikan kohort tercatat secara lengkap dan audit pengurasan secara independen; observasi native yang tidak lengkap menolak pemulihan. Pemulihan tidak pernah mengirim sinyal ke proses atau mengadopsi handle-nya. Lihat [prosedur pemulihan CLI](./cli.md#recover-after-an-execution-owner-crash).

## Mengubah perutean log owner {#changing-owner-log-routing}

Unit launchd yang dibuat oleh Omnitron saat ini mempertahankan stdout terstruktur bersama stderr; systemd menggunakan jurnal native. Lihat [jurnal owner dan supervisor](./observability.md#owner-and-supervisor-journals) untuk jalur dan batas retensi. Unit launchd yang dibuat sebelumnya mungkin masih berisi `StandardOutPath=/dev/null`.

Untuk perbaikan yang hanya menyangkut pencatatan log, pertahankan runtime owner, executable Node, argumen, lingkungan, dan kebijakan restart yang persis sama. Cadangkan unit yang terinstal dan ubah hanya tujuan stdout-nya. Siapkan rollback sebelum membongkar job: mengubah plist di disk saja tidak memperbaiki stdout owner yang sedang berjalan. Hentikan backend dan owner secara halus, verifikasi tanda terima penghentian owner yang bersih, muat ulang job yang telah diperbaiki, lalu pulihkan backend dan inventaris aplikasi yang persis sama. Pastikan catatan JSON baru dan stderr mencapai tujuan. Jika startup atau kesehatan aplikasi gagal, hentikan job kandidat secara halus dan muat ulang unit yang disimpan dengan runtime yang disematkan yang sama. Pertahankan basis data dan data eksperimen; jangan pulihkan snapshot basis data usang di atas penulisan baru. Penghentian owner yang tidak pasti memerlukan rekonsiliasi, bukan owner kedua secara otomatis.

## Klien RPC berumur panjang {#long-lived-rpc-clients}

Backend juga terhubung kembali ke execution owner residen setelah soket privat terputus. Setiap koneksi memeriksa ulang kepemilikan dan izin soket, lalu memverifikasi identitas owner sebelum mengirim kursor event yang dipertahankan, acknowledgment, atau mutasi. Owner yang berbeda tidak pernah diadopsi secara otomatis. Polling observasi menggunakan transport-nya sendiri dengan batas waktu permintaan empat detik; permintaan pemantauan yang lambat tidak dapat menumpuk poll yang terbengkalai atau mengganggu operasi aplikasi yang berjalan lama. Kegagalan acknowledgment memunculkan diagnostik yang terpisah dari kegagalan observasi. Keduanya terselesaikan setelah operasi yang bersangkutan berhasil.

Permintaan observasi yang berlangsung bersamaan berbagi operasi tertunda yang sama. Mengaktifkan pemutaran ulang akan menunggu operasi tersebut, termasuk persistensi dan acknowledgment, alih-alih kembali lebih awal hanya karena poll berkala sudah berjalan. Penulisan atau acknowledgment yang gagal tetap meninggalkan catatan di jurnal owner dan memunculkan diagnostik pengiriman; selesainya observasi saja bukan bukti pengiriman yang tahan lama (durable).

Klien yang dikembalikan oleh `createDaemonClient()` dan klien TCP fleet terhubung kembali pada pemanggilan berikutnya setelah backend terputus. Handle layanan yang diperoleh melalui `client.service(name)` tetap dapat digunakan: setiap pemanggilan me-resolve layanan terhadap koneksi saat ini. Netron tetap memegang kendali atas discovery, serialisasi, properti jarak jauh, dan transport stream.

Pemanggilan `Netron.connect(address)` yang berulang atau bersamaan berbagi satu peer persisten pada instance tersebut. Penggantian eksplisit membatalkan jadwal penyambungan ulang yang sudah usang. Principal yang terpisah atau koneksi yang dimiliki secara independen memerlukan instance Netron terpisah dengan ID unik.

Handshake transport biner memiliki masa hidup yang terbatas. Pemutusan koneksi langsung menolak koneksi yang belum selesai; menghentikan Netron membatalkan handshake yang tertunda dan timer penyambungan ulang. Pemutusan koneksi yang datang terlambat dari koneksi sebelumnya tidak dapat menghapus peer pengganti dengan identitas yang sama.

Pemanggilan yang sudah terkirim saat koneksi gagal langsung ditolak dengan `TransportLostError`, termasuk `pendingPacketId`-nya. Ini adalah hasil yang tidak diketahui, bukan timeout permintaan. **Pemanggilan ini tidak pernah diputar ulang secara otomatis:** tidak adanya respons tidak membuktikan bahwa mutasi tidak di-commit. Periksa ID operasi atau status saat ini sebelum memutuskan apakah akan mengirim ulang. Live stream dan referensi yang dimiliki oleh koneksi lama harus dibuka kembali oleh konsumernya.

Selama handoff yang teratur, permintaan dan tugas baru menerima penolakan `SHUTTING_DOWN` secara eksplisit sementara pekerjaan yang sudah diterima diselesaikan. Pemutusan paksa tetap dapat membuat balasan tidak tersedia. Pengiriman log dan metrik yang dipersistensikan merupakan protokol terpisah: jurnal/outbox mempertahankan ID asli hingga commit basis data dikonfirmasi, sehingga acknowledgment yang hilang dapat diputar ulang dengan aman. Lihat [penangkapan, persistensi, dan pemutaran ulang](./observability.md#capture-persistence-and-replay). Pemanggilan RPC generik, live stream, dan event handler arbitrer tidak memperoleh pengiriman yang tahan lama dari penyambungan ulang transport.

Perbarui konsumer yang berjalan lama ke klien ini sebelum mengandalkan penggantian backend. Memperbarui backend tidak dapat menggantikan kode klien yang sudah dimuat di proses lain; konsumer lama yang masih mempertahankan proxy layanan mentah memerlukan restart terkontrol secara terpisah dengan dependensi yang telah diperbarui. Sematkan dependensi tersebut secara independen dari backend, terutama untuk aplikasi dengan pemeriksaan integritas runtime terdaftar.

## Probe soket berumur pendek {#short-lived-socket-probes}

Titan PM memeriksa file soket Unix lama sebelum mempertimbangkan penghapusan. Koneksi aktif tetap terbuka hingga sapaan server pertama, EOF, atau batas waktu 250 ms yang terikat; hanya `ECONNREFUSED` eksplisit pada jalur lama yang tidak dimiliki proses mana pun yang mengizinkan penghapusan. Hal ini menghindari penutupan seketika sebelum aplikasi yang dipertahankan mengirim sapaannya saat startup backend.

Netron juga membatalkan sapaan yang belum terkirim saat koneksi ditutup dan mengamati hasil penulisan. Penutupan pra-handshake yang memang diharapkan merupakan event debug; kegagalan penulisan pada koneksi terbuka adalah error dengan `connectionId`, transport, dan `phase: handshake`. Jangan meredam semua error penulisan transport: RPC aplikasi yang gagal memerlukan penilaian pengirimannya sendiri.

## Operasi yang terganggu {#interrupted-operation}

Periksa error dari perintah awal dan direktori eksekusi privat sebelum mengambil tindakan. Jangan pernah mencetak atau mempublikasikan isi checkpoint: isinya mencakup konfigurasi yang telah di-resolve dan variabel lingkungan.

| Status | Tindakan |
| --- | --- |
| Memerlukan status baca-saja saat RPC publik mati | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` melaporkan fase, `previousAdoptionChecked`, dan `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared`, atau `unconfirmed`) tanpa mengubah status |
| Sudah disiapkan (`prepared`), backend asli belum berhenti | `omnitron backend abort /absolute/private/handoff-ID.json` melanjutkannya kembali |
| Backend berhenti atau kandidat gagal; tidak ada backend yang hidup | `omnitron backend recover /absolute/private/handoff-ID.json` memulihkan artefak sebelumnya dengan epoch baru |
| Penerus sudah siap, tetapi publikasi seleksi terganggu | `backend recover` memvalidasi artefak, owner, epoch, dan inventarisnya, lalu mengonfirmasi proses yang sudah ada tersebut |
| Penahanan `prepared` pengguna macOS terkelola setelah sumber yang dipulihkan mempublikasikan `ready` lalu keluar | `omnitron --json backend recover --certified-source --check`, lalu `--review <sha256>` untuk mengarsipkan penahanan yang belum terkonfirmasi dan mengotorisasi kelanjutan rilis yang sama |
| Penanda backend milik proses aktif yang tidak terkait atau milik backend aktif asli | Pemulihan menolak pengambilalihan; periksa proses tersebut atau batalkan persiapan yang belum berhenti |
| Owner mati, inventaris berubah, atau checkpoint usang | Pemulihan otomatis ditolak; rekonsiliasi status aplikasi yang sebenarnya sebelum merencanakan pemeliharaan |
| Commit jurnal tidak pasti | Pemulihan membaca grant yang tahan lama sebelum menyiapkan epoch lain |

Checkpoint pemulihan menggambarkan penggantian tertentu, bukan cadangan status proyek yang terus diperbarui. Checkpoint ini tidak boleh diputar ulang setelah adanya perubahan konfigurasi atau aplikasi yang tidak terkait.

Untuk instalasi pengguna macOS terkelola di mana backend sebelumnya keluar sementara owner tetap berada dalam status `prepared`, pemulihan sumber tersiapkan memerlukan guardian pengganti yang mengiklankan `preparedSourceRecoveryProtocol: 1`. Penggantian guardian memverifikasi baik PID yang telah keluar maupun supervisi launchd yang telah di-unload di antara `bootout` dan `bootstrap`, serta mencatat `started` sebelum `bootstrap` sehingga melanjutkan langkah yang terganggu tidak pernah mengeluarkan pemanggilan `bootout` atau `bootstrap` ganda. Di bawah penahanan tahan lama, guardian hanya membatalkan tiket asli yang belum di-commit secara persis dan meminta satu tiket pengganti dengan `controllerId`-nya yang dipersistensikan alih-alih mencoba ulang acknowledgment yang hilang.

Saat memverifikasi infrastruktur yang dipulihkan pada handoff `preparedSource`, probe kesehatan Docker yang membeku karena timeout (`exitCode: -1`) hanya dapat digantikan oleh probe berikutnya yang lolos (`exitCode: 0`) untuk ID kontainer, `startedAt`, status berjalan/sehat yang identik, serta stempel waktu yang terus maju secara ketat. `omnitron backend installation --recovery` memisahkan pemeriksaan lingkungan dari pemeriksaan penulis dan melaporkan kategori `stateMismatch` secara persis (`readiness`, `probe-identity`, `probe-time`, `state`, atau `missing`). Selama kelanjutan `--certified-source`, rotasi worker pool hanya diizinkan apabila keanggotaan aplikasi, generasi, watch, dan jumlah worker cocok serta adopsi infrastruktur native terverifikasi ulang.

## Diagnostik dan akses {#diagnostics-and-access}

`omnitron status --json` menyertakan `execution`; `omnitron backend status --json` melaporkan PID/identitas owner, epoch controller, fase, usia observasi, dan pemblokir. Koneksi owner yang hilang membuat status aplikasi tidak diketahui. Backend tidak menyimpulkan bahwa aplikasi berhenti hanya dari kegagalan saluran kontrol. `execution.connection` melaporkan `connected`, `unavailable`, atau `owner-changed`, stempel waktu observasi terakhir yang berhasil, dan error yang konkret. Observasi yang lebih lama dari lima detik dianggap tidak tersedia bahkan sebelum permintaan yang gagal kembali. `omnitron backend status` menggunakan endpoint control-status independen jika inventaris aplikasi tidak dapat dibaca. Console Settings → General menampilkan informasi koneksi yang sama dan PID guardian supervisi independen; bilah statusnya melabeli jumlah aplikasi yang dipertahankan sebagai usang dan memeriksa keterjangkauan backend secara independen.

Ketika owner dan backend sama-sama mengandung `df0cf685`, poll status rutin dan pemeriksaan handoff bertukar identitas proses, status kesehatan, dan kursor event. Permintaan untuk keluaran terbaru suatu aplikasi membaca bagian akhirnya sesuai permintaan. Selama upgrade bergilir, peer yang lebih lama tetap menggunakan inventaris lengkap. Perintah `omnitron logs` biasa tetap membaca catatan yang tertangkap, termasuk riwayat yang dipertahankan.

Buffer observasi langsung yang terikat milik owner menyimpan 10.000 event. Buffer ini bukan arsip log yang tahan lama. Pasangan owner/backend yang telah diperbarui menangkap catatan aplikasi secara penuh ke dalam jurnal SQLite privat, lalu mengonfirmasi ID dan isi persisnya hanya setelah commit basis data dan proyeksi file. `capture: legacy-owner` mengidentifikasi jalur volatil yang lebih lama, yang pesan log langsungnya dapat terpotong hingga 4.096 karakter; pembaruan backend saja tidak dapat memperbaikinya. Observasi langsung yang belum mendapat acknowledgment dapat diputar ulang setelah penggantian, dan luapan buffer tetap menjadi diagnostik yang terlihat. Gunakan [status ingesti](./observability.md#interpreting-diagnostics) dan tanda terima replikasi untuk menilai pengiriman yang tahan lama secara independen dari buffer langsung.

Peran viewer, operator, dan administrator manusia, ditambah identitas mesh observer eksplisit, dapat membaca status backend. Aktivasi artefak memerlukan soket Unix administrator lokal. Administrator HTTP tidak dapat memperoleh alamat kontrol privat tersebut. Netron memberlakukan kebijakan metode untuk identitas pemanggil. CLI lokal menggunakan identitas administrator yang diotorisasi OS pada soket Unix. Console menggunakan akun yang masuk melalui HTTP dan WebSocket. Jalur artefak yang dapat dieksekusi hanya diterima melalui antarmuka administratif lokal.

Topologi aplikasi lokal tetap berada di owner. Transport backend publik terhubung kembali melintasi pembaruan. Konsumer eksternal langsung dari layanan aplikasi yang diekspos pada transport Netron daemon sebelumnya tidak diteruskan secara otomatis ke owner; validasi integrasi tersebut sebelum mengaktifkan eksekusi residen.

`OMNITRON_HOME=/absolute/instance` memilih direktori status daemon yang terisolasi untuk pengujian atau instance yang dikonfigurasi secara terpisah. Kontainer Console memiliki nama khusus instance dan label kepemilikan; instance default mempertahankan `omnitron-nginx`. Kontainer lama harus membuktikan kepemilikan melalui mount konfigurasinya sebelum dapat diganti atau dihentikan. Penonaktifan instance tanpa Console yang aktif tidak pernah menghapus kontainer Console. Jalur aplikasi dan infrastruktur stack tidak dipetakan ulang; listener dan konfigurasi infrastruktur yang berbeda tetap diperlukan. Jangan ubah `HOME` shell untuk mengisolasi daemon.

## Memutakhirkan armada backend terkelola {#upgrade-a-fleet-of-managed-backends}

Controller mandiri dapat mendistribusikan dan mengaktifkan backend Omnitron pada hingga 128 server Linux jarak jauh terdaftar dengan supervisi systemd independen. Semua target harus memiliki kunci host SSH yang disematkan, execution owner yang sehat, dan guardian yang mengumumkan `kernelHandoff@1`. Controller memperbarui server sesuai urutan yang diminta dan memverifikasi setiap handoff sebelum menghubungi server berikutnya untuk aktivasi. Proses aplikasi tetap berada di bawah pemiliknya yang sudah ada.

Perencanaan armada menjalankan `backend upgrade --check` standar milik kandidat pada setiap node. Oleh karena itu, CLI, Console, dan pembaruan lokal menggunakan kontrak owner, cakupan basis data teratestasi, serta aturan kompatibilitas migrasi yang sama. Worker mandiri memeriksa registri SQLite-nya; controller atau worker yang terdaftar juga memeriksa registri PostgreSQL. Metadata checksum yang kompatibel memerlukan guardian yang dapat memverifikasinya. Perubahan skema aktual tetap memerlukan transisi basis data terpisah; armada tidak menerapkan migrasi maupun melewati penolakan guardian. Supervisor memvalidasi ulang identitas kandidat dan identitas yang sedang berjalan saat menerapkan rencana yang telah ditinjau.

Untuk guardian versi lama, kualifikasikan transisinya di Linux native sebelum jendela pemeliharaan. Jalankan fixture repositori pada host native yang terisolasi atau gunakan alur kerja **Qualify a managed backend handoff** dengan commit serving dan kandidat lengkap serta versi Node target yang tepat. Publikasi GitHub dan npm tidak diperlukan untuk kualifikasi dari sumber lokal yang terverifikasi. Hasilnya harus mengidentifikasi secara tepat artefak dan peran runtime yang diuji; pengujian berbasis kontainer saja tidak mengkualifikasi supervisi layanan native. Pengujian ini menjalankan aplikasi, mengganti guardian, memverifikasi identitas owner, serta menguji pembaruan dan rollback backend sambil memeriksa permintaan dan log aplikasi.
Skenario native lengkap memutakhirkan guardian terlebih dahulu, lalu memverifikasi penggantian dan rollback backend di bawah guardian tersebut, pemulihan dari crash, serta rollback guardian dengan koordinator yang terinterupsi. Skenario `--backend-only` yang terpisah sengaja mempertahankan guardian asli dan hanya mengkualifikasi operasi yang lebih sempit tersebut.

Fixture native yang sama juga mengkualifikasi penggantian execution owner dengan `--owner-roundtrip`. Fixture ini memverifikasi bahwa jejak yang ditinjau hanya berisi aplikasi penghitung (counter) privatnya dan tidak memiliki kontainer yang dimiliki, lalu menggunakan penghentian stack terikat digest standar. Operasi yang sama berfungsi dengan backend lama yang dipertahankan dan kandidat; fixture ini tidak mengkualifikasi ekstensi retensi infrastruktur terpisah. Fixture ini memastikan penghentian bersih owner lama, memilih kandidat melalui CLI publik, dan memulai ulang layanan OS pengujian yang unik. Stack harus tetap berhenti sampai ada perintah mulai secara eksplisit. Fixture mengulangi urutan tersebut untuk rollback, membandingkan jurnal migrasi yang ada secara persis, dan memeriksa bahwa setiap proses pengujian yang tercatat telah keluar. Jurnal produsen dibandingkan dengan baris log SQLite yang tahan lama di kedua pergantian owner: stempel waktu dan teks multibaris harus cocok, tanpa kehilangan atau duplikasi. Setiap layanan owner/guardian Linux privat dibatasi hingga 2 GiB memori, satu CPU, dan 128 tugas, termasuk turunannya.
Skenario ini memerlukan jeda aplikasi pada instalasi nyata; handoff backend yang berhasil tidak mengkualifikasi penggantian owner.

Execution owner, guardian, dan serving backend dapat menggunakan tiga runtime yang berbeda. Amati setiap peran secara independen dan kualifikasikan kombinasi tepatnya dengan `--initial-guardian` dan `--initial-backend`; keduanya secara default menggunakan artefak owner jika tidak disertakan. Rollback memulihkan setiap peran asli. Misalnya, dari root repositori:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Untuk menguji stack pengembangan dan rilis aplikasi yang disematkan melalui penggantian owner yang sama, tambahkan `--application-sdk <installed-package>` dan `--application-sdk-commit <full-sha>` ke perintah tersebut. Ambil SHA dari rilis aplikasi yang telah ditinjau. Sebelum membuat layanan, fixture memverifikasi nama paket yang terpasang, stempel build bersih, dan commit. Hasilnya mencatat commit kerangka kerja aplikasi bersama commit execution owner dan hash artefak. Hal ini mendukung SDK aplikasi yang dirilis secara independen dari controller.

Gunakan artefak sekali pakai tersegel yang dibangun untuk host dan versi Node tepatnya. Fixture menggunakan data aplikasi privat serta pekerjaan launchd/systemd yang unik. Linux memerlukan izin untuk membuat layanan sistemnya yang terisolasi. Kualifikasi GitHub native mencakup penggantian owner dan rollback dengan versi sebelumnya dan versi kandidat yang dipilih; serving owner dengan versi terpisah tetap perlu diperiksa kombinasi peran tepatnya sebelum aktivasi.

Untuk proyek yang membutuhkan controller MASTER, gunakan fixture yang sama dengan `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Ini adalah mode terpisah dari `--owner-roundtrip` dan `--backend-only`. Berkas JSON tersebut harus dimiliki, berupa berkas reguler, berizin 0600, serta memuat nilai `port` dan `httpPort` secara eksplisit. Siapkan basis data PostgreSQL loopback terpisah dan teruskan URL-nya sebagai `OMNITRON_DATABASE_URL`. Skenario mengekspor `managedMasterScenario(context)`, menggunakan `context.createClient()` untuk layanan publik, mendaftarkan PID anaknya dengan `context.track(...)`, dan mengembalikan `{ success: true }` hanya setelah seluruh asersinya lolos. Fixture umum mengelola siklus hidup owner/guardian native dan pembersihannya; skenario tidak boleh meluncurkan daemon anonim lain atau menggandakan migrasi. Fixture basis data/penyimpanan eksternal tetap menjadi tanggung jawab pemanggil. `DOCKER_HOST` Unix eksplisit diteruskan ke runtime native dengan pemilih konteks/TLS Docker yang bersaing dibersihkan.

Berkas unit OS fixture dibuat secara eksklusif dan dilacak berdasarkan identitas, isi, dan izinnya. Rencana guardian yang telah diperiksa hanya mengotorisasi penggantian tepatnya; pembersihan menolak berkas yang telah disubstitusi. Hal ini melindungi layanan yang tidak terkait bahkan ketika penyiapan atau transisi terinterupsi. Ini merupakan alat kualifikasi terisolasi, bukan jalur aktivasi produksi alternatif.

Probe ketersediaan yang gagal mencatat fase transisinya, hasil dan durasi HTTP serta owner-RPC secara terpisah, identitas proses yang dikembalikan, dan penundaan event-loop pengamat. Periksa `availability-probe-failed` pada keluaran proses dan `probe-failures.jsonl` di direktori fixture yang dipertahankan. Aplikasi juga melaporkan penulisan lambat untuk bukti expected-log milik fixture. `availability-final` dan `availability-summary.json` yang dipertahankan menyimpan hitungan probe bahkan ketika fase berikutnya gagal. Koordinator yang terinterupsi menyimpan stdout, stderr, dan kesalahan terminalnya di `coordinator-result.json`; anggaran checkpoint 180 detiknya mencakup verifikasi artefak lengkap. Kegagalan proses anak dilaporkan segera alih-alih dicoba ulang sebagai kesiapan. Batas waktu probe HTTP dan RPC tetap tidak berubah. Kegagalan ketersediaan tetap menolak kualifikasi meskipun transisi siklus hidup berhasil; retensi log lengkap merupakan pemeriksaan terpisah.
Gunakan [prosedur transisi guardian](#updating-the-guardian) untuk pemasangan satu kali. Handoff armada baru dimulai setelah guardian mendukung protokol tersebut. Runtime manajemen pertama harus dipasang melalui jalur native yang dikualifikasikan secara terpisah, bukan dengan meminta guardian versi lama melakukan handoff armada yang tidak didukung.

### Publikasikan batch ke controller {#publish-the-batch-to-the-controller}

Bangun dan kualifikasikan commit Git bersih yang sama untuk setiap arsitektur Linux yang berbeda dan versi Node yang tepat di dalam armada. Impor direktori tersegel tersebut di bawah akun daemon controller. Pipeline rilis dapat melakukan langkah ini sekali per varian. Beberapa server dapat menggunakan kembali satu build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Katalog privat mencatat commit sumber, platform target dan versi Node, SHA-256 runtime, SHA-256 arsip terkompresi, dan jumlah byte. Impor berulang dari build yang sama bersifat aman. Runtime yang berbeda untuk commit dan target yang sama mengharuskan penyelesaian ketidaksesuaian build. Penerbit dapat menerima arsitektur asing tanpa mengeksekusi biner Node yang terkandung di dalamnya. Hanya penerbit lokal yang dapat memasok jalur sistem berkas.

Node penerima memvalidasi entri arsip sebelum ekstraksi dan memulihkan izin setiap berkas reguler yang tervalidasi sebelum memverifikasi hash runtime tersegel. Bit eksekusi tetap identik meskipun layanan menggunakan `umask 077`; penerima tidak mengubah mask di seluruh proses. Bit mode khusus, entri yang dapat ditulis oleh grup/lainnya, tautan di luar struktur arsip yang tervalidasi, dan perubahan kepemilikan akan ditolak. Distribusi tidak mengubah runtime yang dipilih maupun menjalankan backend.

### Distribusikan, tinjau, dan aktifkan {#distribute-review-and-activate}

Untuk canary yang diikuti produksi, ganti dengan commit 40 karakter aktual dan nama node terdaftar. Tanpa argumen node, controller memilih semua node jarak jauh terdaftar sesuai urutan nama. Controller lokal memiliki prosedur handoff tersendiri.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Untuk batch yang telah dikualifikasi dalam jendela terjadwal, distribusi, kualifikasi, dan aktivasi dapat diminta dari satu perintah.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Dengan `--stage`, controller mencocokkan setiap runtime yang sedang melayani dengan varian katalog yang tepat, mentransfernya melalui koneksi SSH yang terdaftar, dan meminta instalasi penerima untuk memverifikasi serta menyimpannya. Penyiapan bertahap (staging) mempertahankan pilihan yang aktif. Hilangkan `--stage` untuk memeriksa build yang sudah terpasang melalui `omnitron backend install <runtime>`. Satu target yang terblokir mencegah aktivasi seluruh rencana. Rencana yang berhasil mencatat artefak rollback yang tepat, kandidat, revisi pilihan saat ini, PID backend, owner, dan inventaris aplikasi. Rencana ini juga mengikat digest konfigurasi efektif serta ID dan revisi operasi pencadangan yang tepat. CLI dan Console menampilkan izin pembatalan tersebut sebelum penerapan; arsip cadangan yang telah selesai tetap dipertahankan.

Di Console, buka **Nodes → Managed backend updates → Plan update**. Pilih commit katalog dan pilih server dalam urutan canary, atau pilih secara eksplisit **All registered remote nodes**. Pilihan kosong tidak mengotorisasi seluruh armada. Aktifkan **Stage from controller catalog** jika distribusi diperlukan. Tinjau hasil per server lalu pilih **Apply reviewed plan**. Parameter `?rollout=<plan-id>` pada URL Nodes dan `fleet rollout status <plan-id>` merujuk pada operasi tersimpan yang sama. CLI dan Console menampilkan status batch secara keseluruhan dan hasil setiap target. Jika persiapan terblokir, periksa target yang terdampak di Console atau `data.targets[].reason` pada `omnitron --json fleet rollout status <plan-id>`. Alasan tersebut menjelaskan pemeriksaan yang gagal. Misalnya, jika guardian melaporkan adanya operasi yang sedang berlangsung, periksa operasi tersebut sebelum menyiapkan rencana baru. Tanda terima asli tetap tersedia di bawah ID-nya.

Panel bundel sumber ruang kerja lanjutan melaporkan operasi legacy yang terpisah.
Setelah setiap handoff berhasil, controller memeriksa kesiapan aplikasi dan identitas owner, lalu melanjutkan ke server berikutnya. Jika prosedur penerimaan Anda juga mengharuskan watermark replikasi maju, transaksi publik berhasil, atau operator memeriksa hasilnya, gunakan satu rencana untuk canary. Selesaikan pemeriksaan tersebut sebelum mengirimkan rencana kedua untuk server yang tersisa. Sesi administratif dapat menyiapkan, memulai, dan merekonsiliasi peluncuran (rollout). Akses baca memungkinkan operator dan pemirsa mengikuti progresnya. Setiap operasi server memeriksa ulang otoritas administrator yang memulainya.

Rotasi pool yang sehat dapat mengubah PID atau digest inventaris setelah kualifikasi. Jika pengiriman (dispatch) belum dimulai, buat rencana baru dan tinjau identitas terbarunya. Simpan tanda terima asli untuk audit. Penolakan karena kedaluwarsa bukanlah bukti bahwa aktivasi telah terjadi atau rollback telah berjalan. Setelah pengiriman dimulai, periksa ID aslinya. Pantau operasi yang masih berjalan dan rekonsiliasi hasil yang belum pasti sebelum membuat rencana lain.

Pemulihan otomatis mengikuti hibah controller penerus yang terbukti dan mempertahankan konfigurasi yang telah ditinjau. Daftar pembatalannya kosong: rollback tidak dapat membatalkan pencadangan yang dimulai setelah tinjauan awal. Upaya aktif yang baru harus selesai sebelum rollback dapat melakukan pengurasan (drain). Rencana historis tanpa penerimaan pencadangan yang ditinjau tetap dapat dibaca, tetapi tidak dapat diaktifkan; siapkan rencana baru untuk protokol saat ini.

### Membalikkan node yang telah diterima {#reverse-an-accepted-node}

Balikkan target yang sehat dan berhasil diterima dengan ID rencana baru. Sebutkan tepat satu node dan gunakan commit sumber lengkap sebelumnya. Runtime yang dipertahankan sudah terpasang, jadi abaikan `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Periksa JSON sebelum menerapkan. Pastikan ada tepat satu target yang siap serta identitas owner dan PID tidak berubah. Nilai `previous` harus cocok dengan runtime yang telah diterima. Nilai `candidate` harus cocok dengan SHA-256 lengkap yang disimpan untuk node tersebut di tanda terima maju. JSON menampilkan hash secara lengkap.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jika kesiapan telah menurun, hentikan pembaruan lebih lanjut dan periksa seleksi, owner, serta inventaris. Rekonsiliasi tanda terima yang tidak pasti terlebih dahulu. Rekonsiliasi mengamati hasilnya tanpa membalikkannya. Rencana pembalikan yang ditolak memerlukan prosedur pemulihan berpagar (fenced recovery) yang ditinjau secara terpisah.

### Memantau batch atau memulihkan serah terima yang terinterupsi {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Perencanaan mengembalikan sebuah ID sementara kualifikasi tetap berjalan. Dengan `--apply`, CLI menunggu kualifikasi selesai sebelum mengirimkan identitas yang telah ditinjau. Gunakan `--json` untuk otomatisasi dan `--request-id <uuid>` ketika pemanggil membutuhkan perencanaan yang idempoten. ID yang sama mengikat commit yang diminta, pemilihan node, dan pilihan staging. Menutup klien setelah pengiriman akan tetap meninggalkan pekerjaan yang telah diterima pada controller.

Saat aktivasi gagal, controller berhenti mengirimkan pekerjaan ke node-node berikutnya dan mencatat hasil yang diamati. Sebelum pengiriman (dispatch), penolakan akan membiarkan instans petahana tetap berjalan. Target `failed` dapat menggambarkan runtime asli, PID, dan revisi seleksi yang tidak berubah. Target `rolled-back` memerlukan bukti aktivasi yang diikuti dengan pengembalian ke runtime sebelumnya yang disematkan. Sekadar melihat artefak sebelumnya tidak membuktikan terjadinya rollback.

Kandidat yang telah dikonfirmasi dengan kesiapan yang gagal dapat diserahkan kembali ketika guardian masih memverifikasi kepemilikan. Node yang sebelumnya berhasil akan mempertahankan versi yang telah diterimanya. Oleh karena itu, sebuah batch dapat berstatus `failed` sementara target sebelumnya berstatus `succeeded` dan target-target berikutnya tidak pernah dikirimkan. CLI dan Console menyimpan hasil per target ini, termasuk hasil rekonsiliasi yang otoritatif saat pembacaan tindak lanjut tidak tersedia.

Tanda terima `uncertain` pasca-pengiriman memblokir peluncuran baru hingga rekonsiliasi memeriksa bukti langsung. Rekonsiliasi mengamati node tanpa memutar ulang serah terima atau memperbaiki aplikasi yang tidak sehat. Jika identitas tidak dapat dibuktikan, operasi tetap berada dalam status tidak pasti. Setelah meninjau hasil terminal, buat rencana baru untuk node yang tersisa.

Klaster multi-controller terpilih memerlukan pemagaran (fencing) di sisi penerima lintas leader; alur kerja ini menolak pengiriman pada konfigurasi tersebut. Meningkatkan execution owner, mengubah versi Node, atau menerapkan perubahan skema masing-masing memerlukan transisi yang dikualifikasikan secara terpisah. Kontainer Console lokal mengikuti prosedur publikasi controller-nya.

### Pelestarian file unit layanan {#service-unit-file-preservation}

Pemulihan Systemd mempertahankan pemilik dan bit izin file layanan yang ditinjau, termasuk di bawah umask proses yang ketat. Proses ini menulis file reguler sementara secara eksklusif, melakukan flush, memeriksa ulang identitas dan konten asli, lalu mengganti file tersebut secara atomik dan melakukan flush pada direktorinya. Adanya symlink di salah satu jalur atau perubahan bersamaan akan menolak penggantian tersebut alih-alih mengikuti tautannya.
