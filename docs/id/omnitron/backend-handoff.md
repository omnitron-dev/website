---
id: "id/omnitron/backend-handoff"
slug: "/id/docs/omnitron/backend-handoff"
title: "Penggantian backend"
description: "Ganti control plane sementara owner residen mempertahankan proses aplikasi."
locale: "id"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "5c76075783cc6398"
---

# Penggantian backend {#backend-replacement}

Eksekusi residen memisahkan backend dari proses yang memiliki aplikasi. `omnitron backend upgrade` mengganti backend sementara owner residen tetap mempertahankan PID aplikasi, pool, rute topologi lokal, watcher, dan penangkapan log disk. Permintaan CLI dan Console dijeda selama penggantian dan terhubung kembali setelahnya; ini bukan ketersediaan control-plane tanpa gangguan.

Eksekusi residen bersifat opt-in di POSIX. Fitur ini mendukung operasi tak terkelola serta layanan OS terpisah untuk execution owner dan backend guardian. Tata letak layanan tunggal lawas ditolak: melepaskan proses anak tidak membangun kepemilikan layanan yang independen. Mengganti owner atau runtime Node-nya tetap memerlukan jendela pemeliharaan aplikasi.

Untuk pengenalan visual mengenai terminologi owner, guardian, topologi node, dan
Console, mulailah dengan [panduan arsitektur](./architecture.md).

## Pilih mekanisme pembaruan {#choose-the-update-mechanism}

| Tujuan | Titik masuk | Batasan |
| --- | --- | --- |
| Memperbarui supervisi lokal, Console, dan stack yang tercatat | `runtime update prepare` / `apply` | Meninjau rencana lokal secara lengkap dan dapat memulai ulang aplikasi yang tercantum di dalamnya; lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates). |
| Mengganti backend residen lokal | `backend upgrade <sealed-dist>` melalui supervisor lokalnya | Mempertahankan owner dan proses aplikasi. Fleet tidak dapat memperbarui controller yang menginisiasinya. |
| Mengganti backend terkelola jarak jauh | `fleet rollout` atau Console **Nodes → Managed backend updates** | Menggunakan build tersegel dan satu tanda terima (receipt) bersama yang persisten di seluruh CLI dan Console. |
| Mem-bootstrap guardian independen versi lebih lama | `backend guardian prepare` bawaan dan `apply` yang telah ditinjau | Jendela terpisah yang memenuhi syarat sebelum menggunakan `kernelHandoff@1`. Mempertahankan backend dan owner yang dipilih. |
| Mengganti bundel workspace milik host terkopel | `fleet upgrade` atau Console **Advanced · workspace source bundle upgrades** | Menggunakan kontrak host/aplikasi lawas dan dapat memulai ulang aplikasi. Host yang disupervisi secara independen memerlukan jalur backend terkelola. |

Transisi pertama dari daemon terkopel ke owner independen tetap memerlukan
jendela pemeliharaan aplikasi. Baik rencana fleet maupun pembaruan guardian tidak
memindahkan kepemilikan aplikasi ke proses owner yang baru.

Untuk pembaruan runtime lokal, status kesehatan setiap aplikasi yang dicatat oleh `prepare`
tetap menjadi batas minimum penerimaan selama `apply` hingga penerimaan akhir. Pemeriksaan ulang
status kesehatan yang lebih buruk menolak pembaruan sebelum proses admission atau perubahan proses
dan membiarkan rencana yang telah ditinjau tetap utuh. Status kesehatan yang lebih baik saja tidak mengubah digest tinjauan.
Pemeriksaan generasi, konfigurasi, peran runtime, dan infrastruktur tetap berlaku; rotasi worker
masih dapat membatalkan validitas generasi atau inventaris yang telah ditinjau.

Penerimaan akhir mencakup semua peran, kesiapan aplikasi, pemantauan sumber (source watch), peluncuran
yang dipertahankan, Console, dan infrastruktur bawaan dalam satu tenggat waktu observasi tunggal.
Kesiapan startup sementara berbeda dari konflik kepemilikan maupun hasil yang tidak
diketahui. Observasi yang kehabisan waktu atau hilang tetap mempertahankan tanda terima yang belum terkonfirmasi; gunakan
`runtime update reconcile <digest>` untuk menerima kandidat yang teramati sepenuhnya dalam kondisi melayani
tanpa memulai ulang lagi. Lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates)
untuk keputusan pemulihan dan daftar perintahnya.

Instalasi layanan bawaan selesai sebelum RPC backend siap. Selama observasi
startup yang ditinjau, `status` JSON melaporkan `DAEMON_UNAVAILABLE` beserta
status ketiadaan terstruktur (`stopped`, `stale`, `silent`, atau `unknown`). Tiga yang pertama
tetap berstatus tertunda dalam tenggat waktu bersama; kegagalan transport yang tidak diketahui dan
konflik identitas menghentikan penerimaan. RPC yang tidak tersedia tidak pernah dianggap sebagai keberhasilan
atau izin untuk memulai owner lain.

Pada `main` saat ini, cold startup mengelola pembuatan Console melalui layanan siklus hidup
yang sama dengan perintah CLI eksplisit. Rencana yang ditinjau memilih Console target
untuk pembaruan dan Console sebelumnya yang persis sama untuk pemulihan, termasuk ketika
backend pemulihan sementara memiliki versi yang berbeda. Console yang sebelumnya dinonaktifkan
tetap nonaktif. Pembaruan runtime mengamati hasil ini alih-alih meluncurkan
`webapp start` yang bersaing. Handoff backend hangat mempertahankan Console yang sedang berjalan.
Ketika pemulihan membutuhkan aset Console dari rilis yang berbeda, cold starter
harus mengiklankan `coldConsoleProtocol: 1`. Pemulihan memverifikasi kapabilitas tersebut dan
artefak Console yang dipertahankan sebelum menghentikan kandidat; starter versi lebih lama yang tidak mendukungnya
akan membiarkan tanda terima dan proses tetap tersedia untuk diperiksa.

Pemulihan juga harus tetap berfungsi ketika backend tidak pernah mencapai kondisi siap. `xec update local-stage`
membangun dan menginstal CLI perbaikan tersegel tanpa memilihnya atau memerlukan backend
yang sedang berjalan. CLI ini dapat memulihkan tanda terima lama yang persis sama tanpa mengaktifkan runtime-nya sendiri. Di
macOS, jalur pemulihan sempit memverifikasi secara independen candidate owner yang kosong, menganggur, dan tidak diklaim,
guardian-nya, artefak yang dipilih, serta bukti proses bawaan.
Jalur ini mencatat owner yang akan dihentikan tersebut sebelum menghentikan layanannya, lalu menggunakan
pemulihan dari rencana asli. Backend, aplikasi, worker, operasi tertunda yang masih aktif,
atau identitas proses yang tidak diketahui akan menolak jalur ini. Tanda terima tidak pernah
diedit secara manual, dan pemeriksaan pemulihan backend aktif yang normal tetap berlaku.

Penerimaan cadangan pembaruan lokal mengikuti tanda terima bawaan yang persisten di seluruh penggantian
dan pemulihan backend. Jadwal dilanjutkan setelah tanda terima terminal
tersimpan secara persisten, tanpa notifikasi pelepasan terpisah. Operasi cadangan yang tidak diketahui
tetap mempertahankan klaim sumber dayanya; pembaruan runtime yang telah selesai tidak menyelesaikannya.

Pastikan bahwa alat pembaruan yang dijalankan mengimplementasikan kontrak ini dan periksa
peran runtime yang diamati secara independen;
menyiapkan atau menginstal artefak saja tidak mengaktifkannya.

## Kompatibilitas owner {#owner-compatibility}

Envelope RPC yang kompatibel tidak berarti perilaku siklus hidupnya kompatibel. Backend tersegel
mendeklarasikan kontrak owner yang dibutuhkannya; owner mengiklankan kontrak
yang diimplementasikannya. Kontrak `stackControl@1` saat ini mencakup niat stack yang persisten,
pagar penerimaan (admission fence), dan penghentian proses yang terkonfirmasi.
Penghentian stack dan penerimaan peluncuran mencakup prefiks stack lengkap yang sama, termasuk
aplikasi yang dipertahankan dengan nama bersarang lawas. Watch dan pemulihan tidak dapat memulai ulang
aplikasi tersebut selama stack induknya dipagari (fenced).

Kontrak owner opsional `executionScopes@1` menggunakan kembali mekanisme persisten tersebut untuk
`{ project, stack, application? }`. Operasi privat Netron
`inspectExecution`, `stopExecution`, dan `enableExecution` mengikat penghentian aplikasi
ke generasi peluncuran dan revisi stack induknya. Pagar anak (child fence) tetap bertahan melewati
restart owner; mengaktifkan induk tidak dapat menghapusnya. Melanjutkan anak memerlukan
revisi niat yang teramati. Pemulihan stack terinstal menolak anak yang dipagari secara terpisah
sebelum meluncurkan proses apa pun. Owner versi lebih lama ditolak sebelum perubahan RPC
atau status pemulihan.

Kontrak ini adalah primitif owner. Operasi publik bernama `stop` tetap
mengendalikan eksekusi saat ini tanpa menyimpan pagar anak yang persisten ini; operasi tersebut tidak boleh
digunakan untuk menjamin pengecualian setelah pemulihan boot. Tidak ada pula pemilih di Console maupun
CLI untuk mengalihkan satu aplikasi antara working tree dan rilisnya.
Mengaktifkannya memerlukan transisi owner, terlepas dari pembaruan backend.
Sebelum menurunkan versi owner, rekonsiliasi pagar anak secara eksplisit: owner lawas
tidak memahaminya.

Kontrak opsional `stoppedStackReconciliation@1` memungkinkan start stack lokal
eksplisit untuk merekonsiliasi graf aplikasi lengkap dari stack yang dihentikan, baik
sumbernya berasal dari rilis yang dipilih maupun konfigurasi pengembangan yang terdaftar.
Owner memvalidasi revisi induk saat ini, setiap generasi yang dipertahankan, dan
ketiadaan handle proses yang masih aktif. Kontrak ini mencabut pemantauan sumber yang sudah usang dan hanya memensiunkan
registrasi yang tidak ada dalam graf yang dipilih. Log, arsip rilis,
infrastruktur, dan stack lainnya tetap utuh. Penghentian dan rekonsiliasi berbagi
satu batas eksekusi yang sedang berjalan; start paralel tidak dapat membuka kembali stack tersebut.

Controller menyimpan pilihan rilis SQLite yang ada di balik pagar penghentian yang persisten.
Penulisan yang gagal, balasan yang hilang, atau kegagalan watcher akan membiarkan stack tetap dipagari
untuk pemeriksaan serta percobaan ulang atau rollback secara eksplisit. Boot/resume otomatis tidak pernah
memensiunkan registrasi yang dipertahankan. Kontrak ini bersifat opsional untuk handoff backend;
owner versi lebih lama tetap mendukung keanggotaan stack yang tidak berubah dan menolak perubahan graf
sebelum controller mengubah pilihan. Memperbarui owner itu sendiri
tetap memerlukan jendela pemeliharaan aplikasi. Lihat
[mengubah aplikasi stack lokal](./releases.md#changing-a-local-stacks-applications).

Jalankan **CLI kandidat** dengan `backend upgrade <sealed-dist> --check` sebelum
merencanakan aktivasi. Perintah ini memvalidasi identitas dan kontrak owner dari instans yang dipilih
sebelum mendelegasikan ke guardian atau menguras (drain) backend. Pemeriksaan dijalankan
lagi sebelum menyiapkan handoff, dan kandidat secara independen memverifikasi owner-nya
sebelum mengambil alih kendali. Owner versi lebih lama tanpa deklarasi kapabilitas
tidak dapat memenuhi persyaratan baru. Ketidakcocokan versi juga ditolak; nomor versi yang lebih besar
tidak diasumsikan kompatibel ke belakang.

`backend status --json` mengekspos `execution.ownerCapabilities`. Field yang tidak ada
berarti backend tidak melaporkan kontrak-kontrak ini; objek kosong berarti owner-nya
tidak mengiklankan satu pun kontrak. `handoffSupported: true` menjelaskan mekanisme transfer,
bukan kompatibilitas dengan setiap backend di masa mendatang. Jika kontrak yang dibutuhkan tidak ada,
biarkan backend saat ini tetap berjalan dan siapkan transisi owner yang terkontrol beserta
inventaris aplikasi, anggaran kesiapan, dan rollback. Jangan pernah memintas penolakan
tersebut dengan mengganti file aktif atau mengubah kapabilitas yang diiklankan.

Preflight kandidat memiliki tenggat waktu 30 detik. Kegagalan mempertahankan kode
`BACKEND_PREFLIGHT_*` terstruktur yang memuat hash runtime, PID anak, waktu berlalu, fase pemuatan terakhir
yang dilaporkan, status keluar, dan stderr yang dibatasi. JSON CLI mempertahankan detail kesalahan yang sama
yang dibawa melalui Netron. Pesan progres pemuatan hanya bersifat diagnostik:
penerimaan tetap memerlukan respons protokol yang berhasil. Timeout dengan fase
`not-reported` berarti tidak ada progres valid yang diterima; hal ini tidak menetapkan
penyebab tertentu maupun membenarkan aktivasi kandidat.

Pembaruan hangat memerlukan `backendHandoffReviewProtocol: 1` pada backend yang sedang berjalan
dan guardian-nya. `--check --json` mengembalikan admission read-only yang berisi
identitas controller, digest konfigurasi efektif, dan percobaan cadangan yang tepat.
Perintah ini dapat memeriksa cadangan milik sendiri yang diketahui saat pemulihan berstatus `pending`; perintah ini tidak
menerbitkan sertifikat siap, membatalkan pekerjaan, atau mengizinkan penghentian. Hasil yang tidak diketahui,
pemulihan (restore), dan operasi asing tetap memblokir tinjauan.

`backend upgrade` mandiri adalah operasi langsung: perintah ini memperoleh admission baru
dalam pemanggilan tersebut. `--check` terpisah bersifat inspeksi, bukan persetujuan yang tersimpan.
Rencana fleet dan local-sync mempertahankan admission yang telah ditinjau di seluruh pemanggilan.

Penerapan admission menggunakan pemeriksaan revisi compare-and-set pada jurnal operasi cadangan.
Percobaan yang telah ditinjau dan selesai diamati tanpa diputar ulang. Percobaan baru
atau revisi aktif yang berubah memerlukan rencana baru. Setelah proses drain,
controller membekukan checkpoint-nya dan membandingkan registri, definisi efektif,
deklarasi infrastruktur yang telah diselesaikan beserta ID bawaan, lingkungan eksekusi, izin owner,
dan inventaris aplikasi dengan tinjauan.
Kandidat memeriksa infrastruktur bawaan terhadap checkpoint beku yang persis sama tersebut
sebelum penghentian. Pengakuan prepare yang hilang tidak dicoba ulang: periksa
tiket asli dan checkpoint sebelum melanjutkan.

## Transisi pertama {#first-transition}

Jalankan `omnitron backend status --json` sebelum merencanakan pembaruan. `mode: coupled` berarti backend secara langsung memiliki worker-nya. Fork dan thread yang aktif tersebut tidak dapat dipindahkan ke proses induk lain tanpa mengubah siklus hidupnya. **Transisi pertama memerlukan satu kali mulai ulang aplikasi yang terkontrol.** Perintah upgrade menolak daemon lama sebelum melakukan drain atau menghentikan apa pun.

Selama jendela pemeliharaan yang telah disetujui, pertahankan konfigurasi saat ini, registrasi proyek, inventaris yang berjalan, dan build sebelumnya. Gabungkan konfigurasi berikut ke dalam konfigurasi daemon yang sudah ada; jangan mengganti pengaturan autentikasi atau aksesnya:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Direktori tersebut harus dimiliki oleh pengguna daemon, memiliki mode `0700`, dan cukup pendek untuk path soket Unix (soket terpanjang yang dihasilkan harus muat dalam 100 byte). Checkpoint dan soket menggunakan `0600`. Konfigurasi harus dapat diserialisasi; hook yang dapat dieksekusi ditempatkan di modul bootstrap aplikasi.

Mulailah dari artefak backend yang disegel dan verifikasi kesehatan aplikasi, kesiapan, PID anak, keanggotaan pool, serta integritas runtime yang terdaftar. Worker bootstrap aplikasi menggunakan adaptor Omnitron dan instance Titan yang terpasang pada aplikasinya masing-masing, sehingga identitas DI tetap terjaga secara independen dari pohon dependensi backend. Adaptor yang tidak kompatibel atau hilang akan ditolak dengan pesan error eksplisit.

## Build dan penyegelan {#build-and-seal}

Lakukan build dan pengujian di checkout terpisah atau direktori staging. Jangan pernah membangun ulang dependensi di bawah aplikasi yang sedang berjalan. Pohon sumber harus bersih dan backend harus berisi `BUILD.json` yang valid.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Freezer menyalin penutupan dependensi runtime yang terpasang dan eksekutabel Node saat ini ke pohon baru yang dimiliki oleh akun instance, menulis ulang tautan paket di dalam artefak, serta mencatat hash file di `RUNTIME.json`. Proses ini tidak menjalankan skrip instalasi, peningkatan paket, atau operasi jaringan. Argumen opsional `package=compiled-package-directory` memilih paket workspace yang dibangun secara eksplisit; versinya harus cocok dengan grafik yang terpasang. Simpan artefak tersegel saat ini untuk rollback. Jika paket menyertakan Console, output lengkapnya harus tersedia di `webapp/dist/index.html`; direktori `webapp` yang tidak lengkap akan ditolak. Paket headless tidak menyertakan direktori tersebut. Sertakan frontend sebelum penyegelan, bukan dengan memodifikasi artefak yang sudah terpasang.

Gunakan eksekutabel Node dan CLI milik artefak tersebut saat memulai rilis itu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalasi permanen dan cold start {#permanent-installation-and-cold-start}

`backend upgrade` memasang baik rilis kandidat maupun rollback ke penyimpanan permanen instance sebelum melakukan drain pada backend. Setiap direktori dialamatkan berdasarkan SHA-256 lengkapnya di bawah `$OMNITRON_HOME/runtime/releases/`. Penyalinan tidak pernah memindahkan atau menulis ulang rilis yang sedang berjalan. Eksekutabel Node, backend, dan penutupan dependensi yang disalin akan divalidasi ulang sebelum publikasi dan eksekusi; direktori yang sudah ada dengan isi berbeda akan ditolak.

Pemilih startup disimpan secara transaksional di `runtime/state.db`, menggunakan penyimpanan state daemon yang ada dengan durabilitas SQLite penuh. Di dalamnya tercatat rilis saat ini, rilis sebelumnya, revisi pemilih, dan rilis launcher yang disematkan secara terpisah. Lease instalasi eksklusif mencegah upgrader atau pemilih berjalan bersamaan; lease dari installer yang mati dapat dipulihkan. Cold startup berbagi lease tersebut hingga daemon selesai diinisialisasi, sehingga menutup race condition antara pemilihan versi dan file PID.

Setelah peningkatan pertama berhasil, gunakan titik masuk yang stabil berikut:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Untuk `OMNITRON_HOME` yang berbeda, launcher berada di direktori `runtime/bin` instance tersebut dan mempertahankan path instance-nya. Launcher mengikuti rilis yang dipilih dan menggunakan Node milik rilis tersebut. Jalur startup detached dan foreground normal juga mematuhi pemilih. Artefak terpilih yang hilang, termodifikasi, atau tidak kompatibel merupakan error, bukan fallback implisit ke checkout sumber.

Startup foreground melepaskan lease instalasi setelah inisialisasi sambil tetap menjaga proses daemon berjalan. Launcher yang meneruskan ke runtime terpilih akan menunggu proses tersebut dan mempertahankan status keluarnya. Kualifikasi CLI native mencakup startup detached, startup foreground terpasang, dan penerusan dari runtime lain, termasuk shutdown RPC serta pemanggilan berulang terhadap daemon yang sudah berjalan.

Untuk menyiapkan instalasi saat backend dan pemilik eksekusi dihentikan:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` hanya menyalin dan memverifikasi. `select` menolak backend atau pemilik yang sedang berjalan, aktivasi yang belum selesai, serta transisi migrasi yang tidak kompatibel. Gunakan `upgrade` untuk instalasi residen yang sedang berjalan. Memilih rilis tidak memutar ulang checkpoint handoff lama: cold start normal membaca registri proyek dan konfigurasi saat ini. Pemilik yang masih aktif dengan aplikasi yang sudah ada tetap memerlukan pemulihan tervalidasi, bukan rekonsiliasi saat startup.

Niat aktivasi disimpan secara tahan lama sebelum penghentian; pemilih baru melakukan commit setelah pemeriksaan kesiapan publik dan identitas aplikasi lulus. Jika koordinator mati atau publikasi gagal, aktivasi yang belum selesai akan memblokir cold startup. `backend recover` dapat memverifikasi dan mengonfirmasi penerus yang sudah siap tanpa meluncurkan pengendali kedua; jika tidak, perintah ini memulihkan rollback terverifikasi setelah membuktikan bahwa backend tidak ada dan inventaris pemilik tidak berubah. Diagnostik administratif dan pemulihan tetap dapat diakses melalui launcher stabil selama kondisi ini. Setelah aktivasi berhasil, rilis manajemen yang telah terbukti menjadi bootstrap pemulihan; kandidat yang gagal tidak dapat menggantikannya. Rollback lama di kemudian hari tetap mempertahankan rilis manajemen yang mampu tersebut.

`execution/active-backend.json` tetap menjadi tanda terima diagnostik. Basis data instalasi berfungsi sebagai pemilih startup. Tidak ada penghapusan rilis otomatis: pertahankan rilis yang dipilih, rilis rollback, rilis launcher, serta setiap artefak yang masih digunakan oleh pemilik atau aplikasi. Secara khusus, memasang backend permanen tidak memindahkan pemilik yang sudah berjalan dari artefak aslinya.

## Mengganti backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` memvalidasi artefak kandidat dan rollback tanpa menguras permintaan.
Setiap kali infrastruktur yang dipertahankan tersedia (termasuk generasi gateway checkout proyek yang dipertahankan), penggantian memverifikasi adopsi **baik** kandidat maupun rollback sebelum mendelegasikan ke guardian yang ada, dan sekali lagi terhadap checkpoint yang dibekukan sebelum penghentian, sambil membedakan penolakan kontainer vs. peer melalui kode masalah bertipe (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `peer-unverified`, `peer-unhealthy`). Aktivasi mengulangi validasi sebelum penghentian. File migrasi basis data yang berubah ditolak secara default. Ekspansi skema master yang kompatibel memerlukan rencana terpisah dan tepat seperti dijelaskan di bawah. Penggantian juga memeriksa jurnal migrasi yang ada melalui runner Kysera bersama milik Omnitron sebelum membuka ingress publik. Migrasi yang tertunda, berubah, atau tidak dikenal dan belum disetujui akan menolak kesiapan; pemeriksaan ini tidak pernah membuat riwayat atau menerapkan migrasi. Catatan lama tanpa checksum tetap secara eksplisit tidak terverifikasi oleh `omnitron migrate verify --daemon`. Menerapkan migrasi secara terpisah tidak melewati pemeriksaan kompatibilitas artefak.

Penggantian berjalan melalui batasan berikut:

1. Menolak sesi SSH aktif, transfer file, pipeline, dan build rilis. Menguras panggilan RPC yang sudah diterima, operasi properti, tugas Netron, dan rekonsiliasi infrastruktur hingga balasannya selesai.
2. Memverifikasi dan memasang artefak kandidat/rollback; memvalidasi identitas serta spesifikasi kontainer native. Mencatat kepemilikan proyek, backoff percobaan ulang, konfigurasi pemantauan, dan identitas aplikasi dalam checkpoint privat.
3. Menjeda polling metrik dan evaluasi peringatan. Menyelesaikan pengumpulan sampel anak yang telah diminta dan menyimpan batch yang diterima. Menunggu pekerjaan peringatan yang sedang berjalan hingga tuntas. Setelah langkah-langkah ini berhasil, catat hibah pengendali baru sebelum mengizinkan mutasi pertamanya. Pemilik memeriksa epoch pada operasi tulis dan pengakuan.
4. Menghentikan layanan backend saja. Pemilik terus menjalankan aplikasi dan menangkap log.
5. Memulai kandidat dan mengadopsi infrastruktur yang ada. Membuka RPC publik dan melanjutkan polling metrik setelah kandidat siap.
6. Memverifikasi kesiapan publik, identitas pemilik, epoch, PID aplikasi, waktu mulai, dan jumlah restart. Baru setelah itu selesaikan penghentian.

**Jika handoff mengalami timeout sebelum penghentian.** Backend yang sedang melayani akan melanjutkan polling.
Periksa `omnitron --json backend installation` untuk aktivasi yang belum selesai dan
`omnitron --json status` untuk generasi pemilik dan aplikasi.
`omnitron --json metrics` menampilkan penulisan terakhir yang sudah di-commit, sampel yang mengantre, serta
jumlah yang dibuang dalam proses ini.

Backend yang melayani dan dibangun dari `0f4b697b` atau turunannya melaporkan apa yang sedang
ditunggunya pada batas waktu 30 detik. Misalnya, `child metric sampling` mengidentifikasi
pengambilan yang masih tertunda, `metric storage flush` mengidentifikasi persistensi, dan
`writing the firing delivery receipt` mengidentifikasi penulisan basis data setelah peringatan
dikirim. `pendingSamples` dan `writing` menunjukkan antrean metrik pada saat itu.
Persistensi metrik dapat selesai sementara notifikasi masih dalam proses pengiriman.
Build yang lebih lama melaporkan satu timeout metrik yang sama untuk semua penungguan tersebut.

Sebuah pool dapat mengganti worker setelah handoff berdasarkan kebijakan daur ulang normalnya. Bandingkan inventaris yang ditangkap pada saat transfer terlebih dahulu. Untuk perubahan PID berikutnya, cocokkan ID worker di log pemilik dengan alasan daur ulangnya (misalnya, `max_lifetime`) dan kode keluarnya.

Kandidat yang gagal dihentikan dan artefak sebelumnya dijalankan di bawah epoch baru. Rollback tidak menggunakan ulang hibah lama. Kegagalan membuktikan identitas atau pemeliharaan inventaris menghentikan pemulihan otomatis daripada menebak proses mana yang harus dimatikan atau diluncurkan ulang.

Layanan yang gagal sebelum membuat kontainer dapat mentransfer status gagalnya ketika inspeksi Docker native memastikan bahwa kontainer tersebut tidak ada. Checkpoint mengikat ketiadaan tersebut secara terpisah dari layanan yang diinginkan dan error-nya; kandidat memverifikasinya lagi dan mempertahankan kegagalan tersebut. Daemon Docker yang tidak tersedia bukanlah bukti ketiadaan. Kontainer yang sebelumnya teramati lalu hilang, identitas/spesifikasi kontainer yang berubah, atau checkpoint lama tanpa bukti ini tetap menolak transfer. Handoff tidak memperbaiki infrastruktur atau mengubah layanan yang gagal menjadi sehat.

### Memverifikasi tanda terima mount sebelumnya {#historical-mounts}

Beberapa backend lama mencatat mount dalam urutan yang dikembalikan oleh Docker.
Selama handoff, kandidat memeriksa setiap kontainer yang dipertahankan satu kali. Jika
perbandingan kanonis berbeda, kandidat dapat membandingkan tanda terima sebelumnya
secara lengkap terhadap pengamatan yang sama dalam urutan aslinya.
Kandidat tidak dapat mencampur format perbandingan antar layanan atau mencoba urutan alternatif.

Setelah cocok, monitor menggunakan perbandingan kanonis. Monitor mempertahankan persetujuan
asli untuk pemulihan dan memeriksa sumber daya lagi saat kembali. Jika bukti yang diperlukan
hilang, handoff berhenti. File gateway yang berubah memerlukan
[pembaruan konfigurasi yang ditinjau](./releases.md#prepare-gateway) secara terpisah. Kontainer
yang sedang berjalan saja tidak dapat membuktikan konfigurasi mana yang dimuat oleh worker-nya.

## Pemulihan setelah crash backend {#recovery-after-a-backend-crash}

Backend residen yang tersegel memelihara jurnal pemulihan privat di samping soket owner, di `execution/recovery.db`. Backend ini menggunakan kembali penyimpanan SQLite daemon dengan `synchronous=FULL`. Sebelum mengubah pembukuan kepemilikan, backend membatalkan validitas sertifikat sebelumnya secara persisten; penulisan yang gagal akan menolak mutasi tersebut. Snapshot terakhir tetap tersedia secara privat untuk diagnosis, tetapi tidak pernah diterima sebagai sertifikat pemulihan saat ini.

Setiap lima detik, backend yang sedang tenang membaca pembukuan owner, registri proyek, dan infrastrukturnya tanpa mengosongkan ingress, memprovisikan kontainer, atau menjeda aplikasi. Backend hanya menerbitkan generasi yang stabil tanpa mutasi eksekusi atau operasi siklus hidup yang belum selesai. Sesi SSH, transfer, pipeline, dan build yang aktif akan mencegah sertifikasi. Snapshot yang tidak berubah tidak ditulis ulang. `execution.recovery` melaporkan `pending`, `ready`, atau `unavailable` beserta alasannya; operasi yang tertunda bukanlah kegagalan kesehatan aplikasi.

Jalankan `omnitron backend recover` tanpa checkpoint untuk memulihkan backend yang mengalami crash dari sertifikatnya saat ini. Perintah ini menolak controller yang masih hidup, aktivasi yang belum selesai, artefak terpilih yang tidak terverifikasi atau berbeda, registri proyek yang berubah dari luar, grant owner/controller yang berubah, atau perbedaan apa pun dalam inventaris aplikasi yang tercatat. Adopsi infrastruktur memeriksa spesifikasi kontainer aktual sebelum kesiapan publik. Pemulihan memperoleh fenced grant baru dan menggunakan jalur penggantian tervalidasi yang sama seperti pembaruan terencana; pemulihan tidak pernah memutar ulang startup aplikasi atau migrasi.

Crash selama mutasi dapat membuat pemulihan tidak tersertifikasi. Inventaris proses yang berubah, termasuk restart aplikasi setelah sertifikat diterbitkan, juga memerlukan rekonsiliasi alih-alih adopsi otomatis. Gunakan alasan yang dilaporkan dan jurnal privat untuk menyelidiki; jangan menghentikan owner yang masih hidup agar pemeriksaan lolos. Jika pemulihan itu sendiri terinterupsi setelah menyiapkan grant-nya, instalasi runtime mencatat checkpoint handoff eksplisit untuk `omnitron backend recover /absolute/private/handoff-ID.json`.

Kontrol pemulihan dan upgrade bertarget tambahan:

- **Rollback kandidat tersertifikasi:** jika backend kandidat telah menerbitkan sertifikat pemulihannya sendiri sebelum pemeriksaan inventaris akhir gagal, pratinjau dan terapkan rollback dengan `omnitron backend recover <checkpoint> --certified-candidate --check` dan `--review <sha256>`.
- **Pemulihan status terkini secara dingin (cold current-state recovery):** setelah writer yang ditinjau keluar di bawah status tahan `unconfirmed`, periksa `omnitron backend installation --recovery` (`userServiceBinding`) dan tinjau pemulihan dengan `omnitron backend recover --current-state --check` diikuti oleh `--review <digest>`.
- **Checkpoint guardian & upgrade pra-pemeriksaan:** siapkan penggantian guardian dari checkpoint pemulihan yang ada dengan `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`, atau jalankan upgrade yang terikat pada berkas pemeriksaan tersimpan dengan `omnitron backend upgrade <dist> --from-check <file>`.
- **Pelaporan progres & sinkronisasi lokal otomatis:** atur `OMNITRON_UPDATE_PROGRESS=1` untuk mengalirkan event progres yang dipisahkan baris baru pada stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan lokal yang tidak berubah, gunakan `pnpm exec xec update local-auto --status` dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (atau `pnpm exec xec host-update` untuk upgrade host).
- **Kompatibilitas rollback Studio dan Flows:** sebelum mengembalikan controller ke rilis tersegel yang lebih lama, periksa `shared/controller-journal-formats.json` (`studioProviders: 1`) serta kosongkan (drain) atau batasi (fence) giliran tim Studio yang aktif, sesi adaptor bersamaan, dan transfer flow peer; controller lama yang mendahului suatu format jurnal tidak dapat membuka kembali catatan ruang atau transfer flow yang lebih baru secara aman.

Jurnal itu sendiri tidak memasang supervisor OS maupun menjanjikan pemulihan dari kegagalan owner/host. Mode tak terkelola (unmanaged) tetap membutuhkan operator atau controller eksternal untuk memanggil pemulihan setelah membuktikan bahwa backend telah mati.

## Pengawasan OS Independen {#independent-os-supervision}

Dengan `executionHost.enabled`, `omnitron service install --prepare` menulis rencana yang dapat ditinjau di bawah `runtime/supervision-plan` tanpa menghentikan proses atau memuat layanan OS. Rencana tersebut berisi konfigurasi runtime privat serta kedua definisi layanan. Untuk backend yang masih berjalan, persiapan memerlukan sertifikat pemulihannya saat ini dan mengambil environment dari proses tersebut. Proses ini menunggu hingga 15 detik untuk sertifikat yang tertunda, sembari melepas lease instalasi di antara percobaan agar penerbit dapat melanjutkan progresnya. Setiap percobaan mengulang pemeriksaan admisi; sertifikat harus cocok dengan PID backend saat ini maupun runtime yang dipilih. Masa tunggu yang habis akan melaporkan penolakan konkret dan tidak menerbitkan rencana parsial. Penantian ini tidak pernah menghentikan proses atau melewati validasi pemulihan. Instalasi mempertahankan environment yang telah disiapkan melewati jeda tersebut alih-alih menggantinya dengan nilai dari shell yang menjalankan instalasi. Owner aktif yang tidak terkelola tidak dapat mengubah kepemilikan layanan OS di tempat: selesaikan penghentian awal yang terkendali sebelum `omnitron service install`. Instalasi menolak backend atau owner yang sedang berjalan alih-alih menghentikannya secara implisit.

Rencana default menyematkan kedua peran pada runtime yang dipilih. Untuk menyiapkan owner terinstal yang berbeda, gunakan `omnitron service install --prepare --owner-runtime <sha256>`. Pemverifikasi artefak standar memeriksa byte tersegel, kompatibilitas native, dan kapabilitas eksekusinya terhadap backend yang dipilih. Rencana ini mencatat kedua hash dan merender masing-masing peran dari executable-nya sendiri; instalasi mensyaratkan hash owner, hash backend yang dipilih, dan cakupan layanan yang sama. Hal ini memungkinkan kombinasi pemulihan yang dikualifikasi secara eksplisit tanpa menyunting berkas layanan yang dihasilkan. Hal ini tidak menetapkan kompatibilitas aplikasi atau skema data: kualifikasikan hal-hal tersebut secara terpisah, termasuk batasan source-watch apa pun.

Setelah menghentikan instance, ulangi `omnitron service install --prepare` untuk meninjau owner terinstal yang berbeda atau backend yang baru dipilih. Persiapan memvalidasi struktur rencana tersimpan, instance, direktori eksekusi, cakupan layanan, dan identitas peran native. Langkah ini menyalin environment privat yang tersimpan secara persis, termasuk rahasianya, meskipun shell yang melakukan persiapan tidak memiliki variabel yang sesuai. Catatan tersimpan yang tidak valid akan ditolak; persiapan tidak menggantinya dengan nilai default shell. Tinjau rencana baru tersebut sebelum menginstal. Instalasi tetap menolak pilihan owner atau backend yang berubah hingga persiapan eksplisit mencatat binding tersebut.

Persiapan dan instalasi berbagi kunci operasi runtime. Instalasi juga mensyaratkan job launchd telah di-unload, atau unit systemd dalam keadaan tidak aktif tanpa job yang mengantre, serta memeriksa ulang bukti proses sebelum menulis berkas aktif. Hasil kueri OS yang tidak diketahui akan menolak instalasi. Untuk jendela pemeliharaan owner yang terencana, pastikan terlebih dahulu adanya sertifikat pemulihan yang siap, guardian yang siap tanpa operasi yang tertunda, dan pilihan runtime yang telah mapan; sertifikat dapat menjadi siap sebelum handoff selesai.

Untuk jendela pemeliharaan owner, tinjau dan hentikan setiap stack aplikasi dengan `stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan mode yang sama dengan digest tinjauannya. Tindakan ini mempertahankan basis data, cache, kontainer stack lainnya, kepemilikan, dan rilis yang dipilih sambil menonaktifkan pemulihan aplikasi secara persisten serta membatasi (fencing) start watcher/pemulihan. Konfirmasikan bahwa proses telah keluar dan periksa setiap tanda terima per-node sebelum mematikan layanan owner native. Jangan menggantinya dengan penghentian stack penuh apabila rencana mengharuskan infrastruktur tetap tersedia. Kontainer yang dipertahankan saja tidak membuktikan keamanan pemulihan aplikasi atau skema data; kualifikasikan rilis persis dan pemulihan domain secara terpisah. Setelah owner baru terverifikasi, jalankan secara eksplisit rilis yang telah ditinjau dan periksa kesehatannya. Restart backend atau owner tidak boleh membatalkan penghentian pemeliharaan secara diam-diam.

Owner berjalan di `dev.omnitron.owner` pada macOS atau `omnitron-owner.service` pada Linux. Layanan daemon yang ada menjalankan sebuah guardian, yang memiliki semua generasi backend. Komponen ini menggunakan fungsi penggantian dan pemulihan tersertifikasi yang sama dengan CLI. Pembaruan dan pemulihan melalui CLI didelegasikan lewat soket Unix privatnya, sehingga penerus yang diluncurkan dari shell tidak dapat lepas dari pengawasan OS. Identitas kontrol privat milik backend yang dipilih menentukan direktori home instance-nya sebelum pencarian supervisor; soket publik kustom tidak pernah dialihkan ke instance default dari shell pemanggil. Pemulihan memperoleh instance dari checkpoint yang tervalidasi atau jurnal tersertifikasi dan memeriksa direktori eksekusinya. Guardian menolak pembaruan atau pemulihan milik instance lain. Tidak ada endpoint HTTP publik yang mengekspos soket ini.

Inspeksi kesehatan berkala oleh guardian bukanlah operasi operator. Satu perintah dapat mereservasi admisi selagi inspeksi baca-saja tersebut selesai, paling lama sepuluh detik. Perintah kedua, pemulihan aktif, atau penghentian akan ditolak. Admisi mengulang pemeriksaan isolasi sebelum memulai pekerjaan. Perintah yang melewati batas waktu tidak akan pernah dieksekusi di kemudian hari, dan `operationPending` mencakup perintah yang direservasi tersebut. Perbaikan ini berada pada guardian: mengganti backend saja tidak dapat memperbarui perilaku admisi guardian versi lama.

Sebelum menerima owner terkelola, backend memverifikasi PID utama launchd/systemd native, induk guardian-nya, dan, di Linux, cgroup owner/backend yang terpisah. Konfigurasi atau flag environment saja tidak dapat membuktikan isolasi. Titik masuk layanan memverifikasi artefak yang disematkan sebelum mengimpor runtime. Kandidat backend tetap berada dalam grup proses guardian; proses owner dan aplikasi tetap berada dalam layanannya masing-masing yang terpisah.

Jika backend mati, guardian hanya memulihkannya dari checkpoint tersertifikasi atau aktivasi terputus yang tercatat. Jika guardian mati, OS me-restart-nya dan pemeriksaan kepemilikan yang sama berlaku. Percobaan ulang pemulihan menggunakan backoff terbatas dan mempertahankan alasannya saat status tidak dapat dibuktikan. `omnitron service status` membaca diagnostik guardian bahkan saat backend tidak tersedia; berkas privat `execution/supervisor.log`, `supervisor-state.json`, dan `backend-startup.log` menyediakan bukti pendukungnya. Backend yang masih berjalan tetapi belum terverifikasi tidak pernah diduplikasi atau dihentikan secara otomatis.

Layanan owner sengaja tidak melakukan restart otomatis setelah crash pada sesi boot host yang sama. Beberapa aplikasi klasik menggunakan grup proses terpisah, sehingga owner yang baru tidak dapat berasumsi bahwa seluruh proses pendahulunya telah lenyap. Tanda terima persisten membedakan antara penghentian bersih, boot host baru, dan kepemilikan yang tidak pasti. Rekonsiliasikan proses yang masih bertahan sebelum pemulihan owner; mengubah tanda terima saja bukanlah rekonsiliasi. Perintah normal `omnitron down` menghentikan kedua layanan dan aplikasi, sementara `omnitron up` menjalankannya kembali. Restart OS khusus backend mempertahankan aplikasi apabila checkpoint tersertifikasi tersedia.

Untuk cakupan sistem, lakukan persiapan sebagai pemilik instance non-root dengan `omnitron service install --scope system --prepare`, lalu minta administrator menginstal berkas unit yang telah ditinjau pada path yang dilaporkan. Unit sistem menyebutkan akun tersebut secara eksplisit. Jangan menyiapkan runtime aplikasi sebagai root atau menyalin rahasia ke dalam direktif environment unit. Catatan pengawasan privat menyimpan nilai environment runtime yang diperlukan; definisi unit hanya membawa path instance.

### Memigrasikan Node Linux yang Sudah Ada {#migrating-an-existing-linux-node}

Daemon yang terkopel memiliki proses aplikasinya sendiri. Transisi pertamanya ke layanan sistem independen memerlukan restart aplikasi yang terkendali. Penggantian **backend** berikutnya mempertahankan owner, PID aplikasi, dan binding dependensi runtime. Mengganti owner itu sendiri tetap memerlukan jendela pemeliharaan.

Siapkan salinan tersegel menggunakan executable Node dan dependensi terinstal dari node tersebut. Sebelum menghentikan apa pun, validasikan pembaca bootstrap aplikasi, kesehatan operasional, izin soket privat, identitas supervisor native, dan environment yang tersimpan. Simpan konfigurasi lama, definisi unit, pendaftaran proyek, dan cadangan SQLite online; siapkan unit owner/backend yang baru serta prosedur rollback yang konkret berdampingan dengan instalasi yang sedang berjalan.

Penggantian owner juga memerlukan pemeriksaan pemulihan aplikasi dingin (cold recovery) di kedua arah. Jalankan admisi rilis standar terhadap pendaftaran proyek yang sebenarnya, input konfigurasi, dan arsip yang dipilih untuk kandidat maupun rollback. Handle peluncuran yang dipertahankan oleh aplikasi yang sedang berjalan tidak membuktikan bahwa owner yang baru dapat memuat rilisnya setelah input tersebut berubah. Keberhasilan pemeriksaan handoff backend saja tidak mengkualifikasi pemulihan tersebut. Selesaikan penyimpangan deklarasi sebelum jendela pemeliharaan; jangan melewati verifikasi digest selama pemulihan.

Proses anak bootstrap dan pool menggunakan `cwd` yang dideklarasikan aplikasi, dengan fallback ke direktori proyeknya. Berkas persisten harus berada di sana atau di direktori data yang dikonfigurasi secara eksplisit, tidak pernah di dalam runtime owner yang tersegel. Validasi batas ini dengan proses anak yang sebenarnya; hash paket yang tidak berubah tidak membenarkan penulisan tak terduga ke pohon runtime yang terinstal.

Pertahankan akun instance, direktori home, dan binding dependensi aplikasi yang ada. Mengubah instalasi lama yang dimiliki root ke akun lain merupakan migrasi terpisah: hal itu dapat memengaruhi berkas aplikasi, kredensial, dan akses kontainer. Alur otomatis `service install --prepare` tetap mensyaratkan akun non-root untuk instalasi sistem baru. Migrasi yang ditinjau administrator atas instance milik root yang sudah ada harus mempertahankan identitas tersebut dan path kontrol privatnya secara eksplisit; migrasi tersebut tidak mengizinkan daemon kedua atau soket bersama.

Selama jendela pemeliharaan yang disetujui, nonaktifkan pemantauan berkas, hentikan aplikasi secara teratur, verifikasikan bahwa prosesnya telah keluar, lalu pensiunkan daemon lama. Aktifkan eksekusi residen, pilih runtime tersegel, dan instal kedua layanan yang diawasi secara independen. Jalankan owner sebelum backend. Konfirmasikan inventaris aplikasi awal, kesehatan operasional, sertifikat pemulihan yang siap, cgroup native yang terpisah, dan pengiriman log yang persisten sebelum melanjutkan ke node lain.

Rencanakan pengaktifan proses dan kesiapan domain secara terpisah. Pemroses stream bisa saja sudah online sementara masih merekonstruksi jendela observasi yang lengkap; koneksi yang sehat atau PID yang berjalan bukan bukti bahwa output-nya siap digunakan. Tetapkan batas waktu penerimaan berdasarkan kebutuhan data aktual beban kerja, latensi startup, dan irama pengambilan sampel. Sebagai contoh, jendela input lima menit mungkin memerlukan satu menit penuh tambahan pada batas waktunya. Batas waktu kesehatan generik empat menit akan memaksa rollback yang tidak perlu dan menciptakan celah kedua pada input tersebut.

Catat pemeriksaan tertunda terbaru, alasannya, dan waktu tunggu yang telah berlalu. Koneksi yang berhasil di kemudian hari menggantikan galat soket sebelumnya dalam diagnosis; jangan laporkan galat usang tersebut ketika kesehatan domain adalah penghambat sebenarnya. Pertahankan hasil kesehatan asli dan tahan output dependen hingga pemeriksaan tersebut lolos. Jangan pernah memalsukan kelengkapan, memutar ulang prakiraan yang terlewat, atau me-restart kolektor yang sehat berulang kali untuk menghilangkan peringatan jendela data. Sertakan persyaratan kesiapan yang sama dalam verifikasi rollback. Jika pemulihan runtime telah berhasil tetapi kesiapan data masih tertunda, laporkan kedua status tersebut secara terpisah dan verifikasikan pemulihan sebelum menutup catatan pemeliharaan.

Rollback memulihkan kepemilikan layanan, konfigurasi, dan runtime yang dipertahankan. Prosedur ini harus terlebih dahulu membuktikan bahwa owner baru dan proses aplikasinya telah berhenti. Pertahankan log yang baru ditulis, acknowledgment replikasi, dan data aplikasi: jangan menimpanya dengan memulihkan snapshot SQLite pra-transisi. Simpan jurnal runtime dan eksekusi dari transisi yang gagal untuk keperluan diagnosis.

Deployment aplikasi jarak jauh mengenali backend terkelola yang telah mapan dan tersegel melalui runtime yang dipilih, induk guardian native, dan cgroup owner/backend yang terpisah. Pilihan yang usang atau proses yang tidak cocok akan ditolak. Alur kerja `fleet upgrade` yang terkopel menolak node yang diawasi secara independen sebelum menghentikan atau mengikat ulang aplikasi apa pun. Gunakan `fleet rollout` untuk backend terkelola jarak jauh yang terdaftar dan `backend upgrade <sealed-runtime>/packages/0/dist` untuk supervisor lokal. Pertahankan bundel framework yang masih direferensikan oleh aplikasi.

## Metadata checksum pada migrasi yang sudah ada {#checksum-metadata-on-existing-migrations}

Menambahkan checksum yang dideklarasikan ke migrasi prosedural yang sudah ada tidak mengubah operasi skemanya. Pemeriksaan kompatibilitas bersama yang digunakan oleh pemilihan dingin (cold selection) dan penggantian backend hanya mengizinkan perubahan ini apabila seluruh berkas dan folder migrasi tidak berubah dan sintaks registri yang dapat dieksekusi identik setelah menghapus properti checksum literal tersebut. Nama, urutan, binding `up`/`down` yang diimpor, serta referensi migrasi SQL harus tetap tidak berubah. Entri dinamis, isi yang diubah, hook, pernyataan tambahan, dan penggantian checksum yang sudah dideklarasikan akan ditolak. Inspeksi mem-parse registri tanpa mengimpor atau mengeksekusi kode migrasi.

Guardian versi lebih lama masih membandingkan keseluruhan registri byte demi byte. CLI kandidat menjelaskan batasan ini sebelum mengosongkan (draining) apa pun. Gunakan [transisi guardian yang ada](#updating-the-guardian) untuk memasang guardian dengan `migrationChecksumMetadata: 1`, sembari mempertahankan backend yang dipilih, execution owner, dan proses aplikasi. Kemudian ulangi `backend upgrade --check` dan transisi backend yang telah ditinjau. Langkah ini tidak memerlukan penggantian owner; perubahan kapabilitas owner lainnya tetap menjadi operasi pemeliharaan terpisah.

Tidak ada baris riwayat migrasi yang ditulis ulang atau diadopsi oleh pemeriksaan kompatibilitas ini. Checksum historis yang bernilai null tetap berstatus tidak diketahui, termasuk waktu eksekusi aslinya. Rollback ke registri yang lebih lama dapat menghapus deklarasi checksum, tetapi tidak pernah menghapus checksum yang tercatat dari basis data. Runtime yang lebih lama tersebut mungkin tidak dapat memverifikasi deklarasi tersebut; hal ini tidak boleh dilaporkan sebagai bukti integritas baru. Perubahan SQL/skema tetap memerlukan rencana skema terpisah di bawah ini.

## Ekspansi skema yang kompatibel {#compatible-schema-expansion}

Perubahan skema dan penggantian backend adalah operasi yang terpisah. `omnitron backend schema prepare` membaca basis data master yang sedang berjalan dan menyimpan rencana privat; `omnitron backend schema apply` menerapkan atau melanjutkan rencana tersebut di bawah advisory lock Kysera yang sama seperti migrasi Omnitron normal.

Jika launcher yang aktif lebih lama dari perintah-perintah ini, jalankan kandidat terverifikasi secara langsung: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Memasang artefak saja tidak memilihnya atau memperbarui launcher yang sedang berjalan. Setelah aktivasi backend berhasil, launcher stabil akan menggunakan rilis yang dipilih.

Sebelum melakukan persiapan, aktifkan jembatan kompatibilitas yang mendukung protokol ekspansi skema 1 sembari mempertahankan registri migrasi yang sudah ada. Untuk layanan independen, perbarui guardian ke rilis yang memahami rencana skema. Kedua langkah ini mempertahankan execution owner dan proses aplikasi. Backend lawas tanpa protokol kompatibilitas akan ditolak.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Tahap persiapan memasang kandidat tersegel tanpa memilih atau menjalankannya sebagai backend. Mulai Omnitron 0.4.13, tahap ini menggunakan tinjauan kepemilikan baru yang sama seperti serah terima backend: cadangan yang diketahui dan dimiliki secara lokal dapat tetap berjalan saat basis data diinspeksi. Tinjauan ini tidak membatalkan cadangan maupun mensertifikasi pemulihan. Penerapan skema tetap memerlukan sertifikat pemulihan idle terkini; tidak ada DDL yang diotorisasi hanya oleh persiapan. Rencana tersebut mengidentifikasi kedua hash runtime lengkap, instans, basis data PostgreSQL aktual serta identitas skema, isi migrasi yang tidak berubah, registri yang berurutan, checksum baru yang presisi, riwayat saat ini, dan owner yang dipertahankan. Rencana ini tidak memuat kata sandi basis data. Hanya migrasi yang dideklarasikan secara eksplisit sebagai ekspansi yang kompatibel ke belakang dalam kebijakan kandidat yang telah ditinjau yang memenuhi syarat. Nama berkas baru saja tidak cukup. Kebijakan 0.4.13 yang dipublikasikan mencakup hasil tanda terima replikasi, riwayat metrik, sewa kluster (cluster lease), dan catatan penerimaan pipeline yang dapat bernilai null. Setiap kandidat mendeklarasikan ekspansi yang didukungnya di `schema-expansion-policy.ts`. Rollback runtime mempertahankan kolom aditif beserta datanya. Rollback tidak boleh menjalankan migrasi down yang destruktif untuk menghapus permintaan yang telah ditinjau atau riwayat pemulihan. Kualifikasikan runtime rollback yang dipertahankan terhadap skema yang diperluas dan proyeksi DTO publiknya.

Tahap penerapan (apply) memverifikasi ulang instans aktif dan pilihan rilis. Tahap ini menerbitkan tanda terima kompatibilitas yang tepat secara tahan lama (durable) **sebelum** mengeksekusi DDL, lalu memeriksa ulang riwayat pada koneksi Kysera yang terkunci. Perolehan kunci basis data dibatasi hingga lima detik per kunci dan pernyataan individual hingga enam puluh detik; basis data yang terblokir menghasilkan galat, bukan penantian skema tanpa batas. Interupsi koordinator dapat meninggalkan rencana yang telah disetujui: jalankan ulang perintah `apply` yang sama. Penambahan yang sudah di-commit dikenali melalui checksum yang tercatat dan tidak dijalankan ulang. Perubahan riwayat yang tidak terkait, penyimpangan (drift), definisi yang hilang, atau basis data yang berbeda akan menghentikan operasi.

Jurnal daemon kini menyimpan checksum konten baru melalui kolom checksum Kysera yang dapat bernilai null. Nama yang sudah ada, stempel waktu, dan checksum lawas yang tidak diketahui tetap tidak berubah; hal ini tidak membuktikan keaslian sumber lama secara retroaktif. Inspeksi baca-saja tidak pernah membuat kolom tersebut. Selama penyiapan migrasi, Kysera menambahkannya sembari memegang kunci yang sudah ada. Jurnal yang terpasang dan identitas kunci tetap dipertahankan.

Runtime kompatibilitas hanya menerima riwayat migrasi mendatang apabila tanda terima privat cocok dengan artefak imutabelnya sendiri, isi migrasi asli, identitas basis data, dan setiap checksum mendatang yang teramati. Hal ini juga mendukung mulai ulang dingin (cold restart) setelah migrasi di-commit tetapi koordinator berhenti sebelum menandai rencana selesai. Baris mendatang yang tidak diketahui atau tidak memiliki checksum akan ditolak. Runtime kompatibilitas tidak dapat melakukan rollback terhadap migrasi yang tidak dimilikinya.

Pada build yang memuat `d52ccdde`, peringatan **Linux storage degraded** menambahkan migrasi PostgreSQL `018_host_storage_alert` pada master dan migrasi `002_host_storage_alert` pada node SQLite. Sebelum ekspansi, jalankan backend kompatibel yang dapat membedakan peringatan yang dihasilkan secara lokal dari peristiwa yang diterima dari node terautentikasi. Omnitron memverifikasi penulis (writer) yang dipertahankan dan isi migrasi yang persis sama. Peristiwa sebelumnya yang asalnya tidak dapat dipastikan tetap berada dalam riwayat sebagai tidak terverifikasi. Master mengikat skema baru ke kedua runtime tersegel dalam tanda terima lokalnya. Node SQLite menerapkan migrasinya saat startup dan dapat kembali ke backend kompatibel tersebut dengan riwayat lokalnya tetap utuh. [Diagnostik penyimpanan host](./diagnostics.md#host-storage-health)

Untuk kembali ke jembatan yang dipertahankan, gunakan `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Skema tetap dalam kondisi diperluas. Baik peningkatan maupun rollback memvalidasi ulang rencana yang diterapkan dan basis data; `--schema-plan` bukanlah penimpaan (override) kompatibilitas umum. Simpan rencana, tanda terima, indeks tanda terima, serta kedua rilis tersegel selama rollback masih diperlukan.

Mulai Omnitron 0.4.13, instans terkelola yang berhenti dapat memilih runtime yang terpasang menggunakan bukti terapan yang sama:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Basis data diinspeksi melalui lingkungan terkelola privat. Biner rollback asli tetap disematkan (pinned); kandidat yang telah diperbaiki harus mempertahankan pohon migrasi master dan node target secara lengkap. Persetujuan yang diterbitkan, identitas basis data, urutan registri, checksum, dan riwayat divalidasi ulang. Inspeksi menggunakan sesi PostgreSQL baca-saja. Tidak ada DDL atau persetujuan baru yang tersirat. Persyaratan layanan berhenti yang normal dan tinjauan infrastruktur tetap berlaku. Format persisten lainnya, seperti cadangan tak dikenal yang telah ditinjau, dapat secara independen melarang backend yang lebih lama meskipun skema SQL-nya kompatibel.

Setelah rollback tingkat aplikasi, skema aditif mungkin sudah di-commit. Untuk kandidat yang telah diperbaiki dengan **definisi migrasi yang identik**, siapkan pengikatan (binding) baru dari rencana terapan yang dipertahankan:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Tahap persiapan memverifikasi runtime tersegel asli, identitas basis data, urutan registri, isi migrasi, checksum, dan riwayat eksekusi lengkap. Tahap ini mempertahankan garis dasar (baseline) asli; checksum lawas yang tidak diketahui tetap tidak diketahui. Penerapan pengikatan baru mengambil kunci migrasi yang sama dan tidak melakukan DDL ketika ekspansi yang ditinjau sudah selesai. Rencana yang belum selesai harus dilanjutkan terlebih dahulu; migrasi baru, riwayat yang berubah, atau runtime rollback asing akan ditolak. Rencana asli dan tanda terima tetap tersedia untuk audit dan rollback.

Alur kerja ini saat ini mencakup ekspansi PostgreSQL master. Transisi SQLite node lokal, perubahan skema destruktif, perubahan urutan, dan penyuntingan terhadap isi migrasi yang telah diterapkan memerlukan peluncuran (rollout) terpisah. Tidak ada endpoint Console publik yang dapat mengeksekusi rencana skema atau artefak lokal.

## Memperbarui guardian {#updating-the-guardian}

`omnitron backend guardian` mengelola guardian secara independen dari pemilihan backend dan execution owner. Untuk layanan pengguna yang didukung dan layanan sistem Linux milik root yang memenuhi syarat, `omnitron backend guardian prepare` menyimpan rencana dan `omnitron backend guardian apply` menerapkannya atau melanjutkannya:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Berikan root runtime yang tersegel ke `guardian prepare`, bukan subdirektori `packages/0/dist`-nya. Direktori hasil kompilasi tersebut merupakan masukan untuk `backend upgrade`; penginstal guardian menyelesaikan file miliknya sendiri dari manifes runtime. Rollback yang telah ditinjau menggunakan artefak tercatat milik masing-masing peran ketika rilis-rilis ini berbeda.

Gunakan runtime manajemen yang menyediakan `--check`. Perintah ini membaca rencana yang telah disiapkan dan memeriksa ulang backend yang dipilih, owner, inventaris, operasi yang tertunda, unit native, dan batas penghentian Linux tanpa memulai transisi. Tinjau `phase: prepared` dan `checked: true` sebelum persetujuan. Rencana yang sudah selesai mengembalikan tanda terima sebelumnya dengan `checked: false`, yang bukan merupakan pemeriksaan kesiapan baru. Perintah apply menjalankan pemeriksaan tersebut lagi di bawah sewa instalasi.

Setelah meninjau bukti terkini, terapkan rencana yang sama secara terpisah.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jika peluncur yang terpasang lebih lama daripada perintah-perintah ini, panggil executable `node` kandidat dan `packages/0/dist/cli/omnitron.js` secara langsung. Persiapan memverifikasi dan memasang runtime manajemen yang tersegel, mencatat file unit yang dimuat serta identitas owner/aplikasi saat ini, dan menyimpan rencana privat. Langkah ini tidak menghentikan layanan. Catatan tersebut berisi konfigurasi supervisi asli dan unit untuk pemulihan; jangan publikasikan isinya.

Backend yang sedang melayani menyediakan jalur soket publiknya melalui layanan kontrol privat yang terautentikasi. Pembacaan konfigurasi ini tidak memerlukan sertifikat pemulihan. Dengan `backupHandoffProtocol: 1`, rencana juga mencatat secara persis upaya pencadangan milik lokal yang boleh dibatalkan oleh transisi. Persiapan dan `--check` hanya memeriksa operasi-operasi ini. Pemulihan, hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap menjadi pemblokir.

Apply meneruskan referensi yang telah ditinjau ke serah terima backend biasa. Sebelum menyiapkan, dan sekali lagi terhadap checkpoint yang dibekukan sebelum memensiunkan guardian lama, transisi memvalidasi ulang artefak backend yang dipilih dan kontrak adopsi. Upaya yang sudah selesai diamati tanpa pemutaran ulang; upaya aktif yang baru atau berubah memerlukan rencana baru. Setelah menguras pencadangan yang disetujui, backend memperoleh checkpoint ketatnya dan mencatat niat aktivasi. Baru setelah itu Omnitron menghentikan job OS native milik guardian, mengganti unit dan konfigurasi privatnya, lalu memulai guardian baru. Rilis backend yang ada dipulihkan dengan epoch controller baru. Proses owner dan aplikasi tetap berada di job terpisah masing-masing. Permintaan CLI dan Console terjeda saat kontrol backend dipulihkan.

Jika balasan persiapan hilang, rencana tetap berstatus `preparing` dengan `prepareBinding` SHA-256 persisten yang mengikat ID rencana, hash runtime, PID, revisi pemilihan, izin controller, dan digest konfigurasi (dihapus saat pembatalan). Melanjutkan rencana yang sama harus mengamati tiket controller aslinya dan ikatan yang cocok; proses ini tidak pernah mengulang persiapan yang belum diakui atau menyimpulkan keberhasilan dari balasan yang hilang.

Sebuah pool dapat mendaur ulang worker saat rencana menunggu peninjauan. Jika pemeriksaan baca-saja menolak inventaris yang berubah sebelum pemensiunan, siapkan rencana baru dan tinjau PID baru beserta bukti inventarisnya. Pertahankan tanda terima lama. Perubahan setelah transisi dimulai memerlukan pemeriksaan fase dan checkpoint aslinya.

Rencana ini dapat dilanjutkan kembali: jalankan perintah `apply` yang sama setelah interupsi koordinator. Perintah ini menolak unit yang berubah, owner yang berbeda, inventaris aplikasi yang berubah, atau aktivasi yang berkonflik. Rencana yang sudah selesai mengembalikan tanda terima aslinya tanpa memulai proses lain; gunakan `omnitron backend status` untuk melihat status terkini. Untuk kembali ke guardian sebelumnya, siapkan rencana baru untuk runtime tersegelnya yang dipertahankan. Tidak ada migrasi basis data yang dilakukan, dan pemeriksaan kompatibilitas kandidat backend tetap berlaku.

Penggantian guardian mendukung layanan launchd/systemd pengguna dan layanan sistem Linux milik root dengan unit yang dimuat dan dapat dihentikan secara independen. Untuk cakupan sistem, persiapan memeriksa unit yang terpasang, executable-nya, propagasi penghentian, hook, dan drop-in. Apply memeriksa ulang properti ini dan mempertahankan akun, lingkungan, serta direktori kerja unit. Siapkan dan tinjau rencana guardian terpisah untuk instalasi yang mendahului serah terima armada berpagar. Memperbarui runtime execution owner tetap memerlukan jendela pemeliharaan aplikasi.

Di Linux, cgroup guardian lengkap hanya boleh berisi guardian dan backend yang tercatat, tanpa turunan yang terisi. Penolakan melaporkan grup relatif dan PID yang diharapkan/diamati secara terpisah dari status grup yang dibekukan atau ambigu. Pemeriksaan kesehatan dapat secara singkat memulai proses lain di grup root. Selama persiapan, Omnitron dapat menunggu hingga 1,5 detik di antara pemeriksaan penuh ketika kedua proses asli hadir. Sistem memverifikasi masa hidup proses yang sama dan menerima rencana hanya setelah proses tambahan tersebut keluar. Jika penolakan terus berlanjut, periksa PID yang dilaporkan. Proses yang hilang, turunan yang terisi, atau status grup yang ambigu menyebabkan pemeriksaan gagal. Peninjauan dan apply memeriksa cakupan saat ini secara langsung, termasuk pemeriksaan sebelum menghentikan unit.

Kernel mendefinisikan `cgroup.procs` sebagai himpunan proses yang tidak berurutan dan dapat mengulang PID selama pembacaan. Pembaca menormalkan pengurutan dan entri berulang sambil mempertahankan penolakan ketat terhadap proses tambahan atau yang hilang. Masa hidup proses, identitas executable, dan keanggotaan cgroup diperiksa secara independen dua kali; normalisasi tidak menghapus pemeriksaan tersebut. Lihat [antarmuka cgroup v2 Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Pemantau checkpoint pemulihan mencoba ulang snapshot yang sibuk satu kali setelah 250 ms. Hal ini menghindari pengambilan sampel berulang pada pengurasan metrik singkat di fase yang sama dari periode lima detik bersama. Owner yang sibuk tidak pernah disertifikasi: generasi controller, operasi yang sedang berjalan, dan revisi kepemilikan harus tetap selaras. Status yang terus sibuk tetap menjadi `pending`, dan menghentikan pemantau akan membatalkan percobaan ulang yang dijadwalkan.

## Batas penghentian owner {#owner-shutdown-boundaries}

Pembaruan owner adalah operasi pemeliharaan yang terpisah dari serah terima backend. Kuras aplikasi melalui layanan kontrol owner privat, verifikasi bahwa PID mereka telah keluar, minta penghentian owner secara halus, dan tunggu tanda terima bersih yang tahan lama sebelum melepas muatan atau mengganti layanan native. Batas waktu yang terlampaui berarti transisi gagal; jangan memulai owner kedua atau melanjutkan ke host berikutnya.

Unit owner systemd baru menggunakan `SendSIGKILL=no` sambil mempertahankan cgroup dan `Restart=no`. Batas waktu penghentian menyisakan proses yang belum terselesaikan untuk pemulihan eksplisit; hal ini tidak mengizinkan penghentian paksa. Unit yang sudah terpasang mempertahankan pengaturan lamanya hingga ada pembaruan unit yang ditinjau. launchd mempertahankan batas waktu OS yang terbatas: selesaikan penghentian halus privat sebelum melepas muatan job-nya, alih-alih menetapkan batas waktu penghentian sistem yang tak terbatas.

Owner mencatat tahap-tahap penghentian (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Kesalahan penghentian aplikasi tidak melewati upaya terminasi manajer proses terakhir. Setiap kegagalan pada langkah penghentian aplikasi, pengurasan manajer, terminasi, atau persistensi mencegah diterbitkannya tanda terima bersih; panggilan penghentian berulang mempertahankan hasil gagal tersebut. Masa hidup PID native dan grup proses yang kosong harus tetap diverifikasi secara independen. `stopAll` aplikasi publik membiarkan manajer tetap dapat digunakan; hanya owner/lifecycle yang melakukan penghentian terminalnya. Pertahankan tanda terima yang tidak bersih dan jurnal native. Pemulihan memerlukan bukti mengenai masa hidup owner yang tercatat, inventaris aplikasi yang dihentikan, dan grup proses OS yang kosong; mengubah tanda terima saja tidak pernah menjadi bukti. Simpan bukti tersebut dan tanda terima asli saat mencatat rekonsiliasi eksplisit.

Rekonsiliasi crash eksplisit mendukung launchd di macOS dan layanan sistem systemd di Linux. CLI menyegel observasi native sebelum pengurasan yang disetujui secara terpisah, lalu memverifikasinya kembali sebelum menerbitkan pengakuan sekali pakai. Persiapan mengharuskan seluruh identitas owner sebelumnya yang tercatat terbukti telah hilang dan tidak ada soket owner yang aktif. Backend/guardian yang masih bertahan dan soketnya tetap berada dalam inventaris tersegel; mereka tidak menghalangi persiapan rencana yang dapat ditinjau. Mereka harus dihentikan, bersama seluruh proses dan soket aplikasi yang tercatat, sebelum pengakuan diterbitkan. Persiapan tidak pernah mengizinkan pengurasan atau memulai owner baru. Owner pengganti memeriksa bukti yang sama di bawah kunci kernel deskriptor yang diwariskan (`lockf` di macOS, `flock` di Linux). Keluarnya helper membuat kunci tetap dipegang oleh Node; matinya proses melepaskannya tanpa penghapusan file kunci yang kedaluwarsa. Tanda terima tidak bersih yang asli tetap utuh, dan catatan konsumsi yang tahan lama mencegah pemutaran ulang di seluruh publikasi pengakuan yang terinterupsi.

Bukti macOS mengikat domain launchd dan UUID sesi boot, identitas kelahiran PID, turunan yang diamati, grup proses yang dipertahankan, dan soket Unix direktori eksekusi. Ini mencakup worker non-Node. Pagar host dan masa hidup proses berbagi `kern.bootsessionuuid` yang stabil; perubahan teks `kern.boottime` lama tidak pernah menjadi bukti boot ulang. Tanda terima lama yang kotor dipertahankan dan hanya dapat diikat ke UUID saat ini melalui rekonsiliasi tersegel eksplisit. Tanda terima penghentian lama yang bersih tetap berlaku untuk startup biasa; perakitan log mempertahankan penulis lama yang masih aktif dan tidak dapat dibandingkan. Kelahiran proses dikumpulkan dalam UTC melalui satu kontrak identitas bersama untuk pemulihan log, bukti owner native, dan koordinasi peluncuran. Identitas waktu lokal lama tetap ambigu selama PID-nya hidup; mengubah zona waktu pengamat tidak dapat membuktikan matinya proses atau melepaskan pagar pembaruan. Rencana pemulihan macOS baru menggunakan protokol 2, sehingga alat pemulihan sebelumnya menolaknya alih-alih salah menafsirkan identitas UTC. Gunakan alat pemulihan dan owner saat ini untuk rencana tersebut; owner lama memerlukan prosedur pemulihan kompatibel yang ditinjau secara terpisah. Jurnal peluncuran mempertahankan kolom kelahiran lama yang bernilai null di samping masa hidup kanonik sehingga backend yang lebih lama secara konservatif tetap mempertahankan penulis aktif selama rollback. Tidak seperti cgroup Linux, grup proses tidak dapat mengungkap proses tidak tercatat yang memisahkan diri dan berganti induk sebelum observasi. Sediakan kohort tercatat yang lengkap dan audit pengurasan secara independen; observasi native yang tidak lengkap menolak pemulihan. Pemulihan tidak pernah mengirim sinyal ke proses atau mengadopsi handle-nya. Lihat [prosedur pemulihan CLI](./cli.md#recover-after-an-execution-owner-crash).

## Mengubah perutean log owner {#changing-owner-log-routing}

Unit launchd yang dihasilkan oleh Omnitron saat ini mempertahankan stdout terstruktur bersama dengan stderr; systemd menggunakan jurnal native. Lihat [jurnal owner dan supervisor](./observability.md#owner-and-supervisor-journals) untuk jalur dan batas retensi. Unit launchd yang dihasilkan sebelumnya mungkin masih berisi `StandardOutPath=/dev/null`.

Untuk perbaikan yang hanya menyangkut pencatatan log, pertahankan runtime owner, executable Node, argumen, lingkungan, dan kebijakan mulai ulang yang persis sama. Cadangkan unit yang terpasang dan ubah hanya tujuan stdout-nya. Siapkan rollback sebelum melepas muatan job: mengubah plist pada disk saja tidak memperbaiki stdout owner yang sedang aktif. Hentikan backend dan owner secara halus, verifikasi tanda terima penghentian owner yang bersih, muat ulang job yang telah diperbaiki, lalu pulihkan backend dan inventaris aplikasi yang persis sama. Konfirmasikan bahwa catatan JSON baru dan stderr mencapai tujuan. Jika startup atau kesehatan aplikasi gagal, hentikan job kandidat secara halus dan muat ulang unit tersimpan dengan runtime tersemat yang sama. Pertahankan basis data dan data eksperimen; jangan memulihkan snapshot basis data lama di atas penulisan baru. Penghentian owner yang tidak pasti memerlukan rekonsiliasi, bukan owner kedua secara otomatis.

## Klien RPC berumur panjang {#long-lived-rpc-clients}

Backend juga menyambung ulang ke pemilik eksekusi residen setelah soket privat terputus. Setiap koneksi memeriksa ulang kepemilikan dan izin soket, lalu memverifikasi identitas pemilik sebelum mengirim kursor peristiwa yang dipertahankan, konfirmasi (*acknowledgment*), atau mutasi. Pemilik yang berbeda tidak pernah diadopsi secara otomatis. Polling observasi menggunakan transportasinya sendiri dengan batas waktu permintaan empat detik; permintaan pemantauan yang lambat tidak dapat menumpuk polling yang terbengkalai atau mengganggu operasi aplikasi yang berjalan lama. Kegagalan konfirmasi memunculkan diagnostik terpisah dari kegagalan observasi. Keduanya terselesaikan setelah operasi yang bersangkutan berhasil.

Permintaan observasi yang berlangsung bersamaan berbagi operasi tertunda yang sama. Mengaktifkan pemutaran ulang akan menunggu operasi tersebut, termasuk persistensi dan konfirmasi, alih-alih kembali lebih awal karena polling berkala sudah berjalan. Penulisan atau konfirmasi yang gagal tetap meninggalkan catatan di jurnal pemilik dan memunculkan diagnostik pengiriman; selesainya observasi saja bukan bukti pengiriman yang tahan lama (*durable*).

Klien yang dikembalikan oleh `createDaemonClient()` dan klien TCP armada menyambung ulang pada pemanggilan berikutnya setelah backend terputus. *Handle* layanan yang diperoleh melalui `client.service(name)` tetap dapat digunakan: setiap pemanggilan me-resolve layanan terhadap koneksi saat ini. Netron tetap menangani penemuan (*discovery*), serialisasi, properti jarak jauh, dan transportasi stream.

Pemanggilan `Netron.connect(address)` yang berulang atau bersamaan berbagi satu peer persisten pada instans tersebut. Penggantian eksplisit membatalkan penyambungan ulang terjadwal yang sudah usang. Prinsipal terpisah atau koneksi yang dimiliki secara independen memerlukan instans Netron terpisah dengan ID unik.

*Handshake* transportasi biner memiliki masa berlaku terbatas. Pemutusan koneksi langsung menolak koneksi yang belum selesai; menghentikan Netron membatalkan *handshake* yang tertunda dan timer penyambungan ulang. Pemutusan terlambat dari koneksi sebelumnya tidak dapat menghapus peer pengganti dengan identitas yang sama.

Pemanggilan yang sudah terkirim saat koneksi gagal langsung ditolak dengan `TransportLostError`, termasuk `pendingPacketId`-nya. Ini adalah hasil yang tidak diketahui, bukan batas waktu permintaan habis (*timeout*). **Pemanggilan ini tidak pernah diputar ulang secara otomatis:** respons yang hilang tidak membuktikan bahwa mutasi belum di-commit. Periksa ID operasi atau status saat ini sebelum memutuskan apakah akan mengirimkannya kembali. Stream langsung dan referensi yang dimiliki oleh koneksi lama harus dibuka kembali oleh konsumennya.

Selama serah terima yang teratur, permintaan dan tugas baru menerima penolakan eksplisit `SHUTTING_DOWN` sementara pekerjaan yang sudah diterima diselesaikan. Pemutusan paksa masih dapat membuat balasan tidak tersedia. Pengiriman log dan metrik yang dipersistensikan merupakan protokol terpisah: jurnal/outbox mempertahankan ID asli hingga commit basis data dikonfirmasi, sehingga konfirmasi yang hilang dapat diputar ulang dengan aman. Lihat [penangkapan, persistensi, dan pemutaran ulang](./observability.md#capture-persistence-and-replay). Pemanggilan RPC generik, stream langsung, dan *event handler* sembarang tidak memperoleh pengiriman tahan lama hanya dari penyambungan ulang transportasi.

Perbarui konsumen yang berjalan lama ke klien ini sebelum mengandalkan penggantian backend. Memperbarui backend tidak dapat menggantikan kode klien yang sudah dimuat di proses lain; konsumen lama yang mempertahankan proksi layanan mentah memerlukan restart terkendali secara terpisah dengan dependensi yang telah diperbarui. Sematkan (*pin*) versi dependensi tersebut secara independen dari backend, terutama untuk aplikasi dengan pemeriksaan integritas runtime yang terdaftar.

## Probe soket berumur pendek {#short-lived-socket-probes}

Titan PM memeriksa berkas soket Unix lama sebelum mempertimbangkan penghapusan. Koneksi aktif tetap terbuka hingga sapaan server pertama, EOF, atau batas waktu 250 ms; hanya `ECONNREFUSED` eksplisit pada jalur lama yang tidak memiliki pemilik yang mengizinkan penghapusan. Hal ini menghindari penutupan seketika sebelum aplikasi yang dipertahankan mengirim sapaannya selama startup backend.

Netron juga membatalkan sapaan yang belum terkirim saat koneksi ditutup dan mengamati hasil penulisan. Penutupan pra-*handshake* yang diharapkan dicatat sebagai peristiwa debug; kegagalan penulisan pada koneksi terbuka adalah galat dengan `connectionId`, transportasi, dan `phase: handshake`. Jangan menekan semua galat penulisan transportasi: RPC aplikasi yang gagal memerlukan penilaian pengirimannya sendiri.

## Operasi yang terputus {#interrupted-operation}

Periksa galat dari perintah asli dan direktori eksekusi privat sebelum mengambil tindakan. Jangan pernah mencetak atau memublikasikan isi checkpoint: isinya mencakup konfigurasi yang telah di-resolve dan variabel lingkungan.

| Status | Tindakan |
| --- | --- |
| Memerlukan status baca-saja saat RPC publik mati | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` melaporkan fase, `previousAdoptionChecked`, dan `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared`, atau `unconfirmed`) tanpa mengubah status |
| Sudah disiapkan, backend asli belum pensiun | `omnitron backend abort /absolute/private/handoff-ID.json` melanjutkannya |
| Backend sudah pensiun atau kandidat gagal; tidak ada backend yang aktif | `omnitron backend recover /absolute/private/handoff-ID.json` memulihkan artefak sebelumnya dengan epoch baru |
| Pengganti sudah siap, tetapi publikasi pemilihan terputus | `backend recover` memvalidasi artefak, pemilik, epoch, dan inventarisnya, lalu mengonfirmasi proses yang ada tersebut |
| Penahanan `prepared` pengguna macOS terkelola setelah sumber yang dipulihkan memublikasikan `ready` dan keluar | `omnitron --json backend recover --certified-source --check`, lalu `--review <sha256>` untuk mengarsipkan penahanan yang belum dikonfirmasi dan mengotorisasi kelanjutan rilis yang sama |
| Penanda backend milik proses aktif yang tidak terkait atau backend aktif asli | Pemulihan menolak pengambilalihan; periksa proses tersebut atau batalkan persiapan yang belum pensiun |
| Pemilik mati, inventaris berubah, atau checkpoint usang | Pemulihan otomatis ditolak; rekonsiliasikan status aplikasi yang sebenarnya sebelum merencanakan pemeliharaan |
| Commit jurnal tidak pasti | Pemulihan membaca izin tahan lama (*durable grant*) sebelum menyiapkan epoch lain |

Checkpoint pemulihan menggambarkan penggantian tertentu, bukan cadangan status proyek yang terus diperbarui. Checkpoint tersebut tidak boleh diputar ulang setelah terjadi perubahan konfigurasi atau aplikasi yang tidak terkait.

Untuk instalasi pengguna macOS terkelola di mana backend sebelumnya keluar sementara pemilik tetap berada dalam status `prepared`, pemulihan sumber tersiapkan memerlukan guardian pengganti yang mengumumkan `preparedSourceRecoveryProtocol: 1`. Penggantian guardian memverifikasi baik PID yang telah keluar maupun supervisi launchd yang telah dibongkar di antara `bootout` dan `bootstrap`, serta mencatat `started` sebelum `bootstrap` agar melanjutkan langkah yang terputus tidak pernah mengeluarkan pemanggilan `bootout` atau `bootstrap` ganda. Dalam penahanan tahan lama, guardian hanya membatalkan tiket asli yang belum di-commit secara tepat dan meminta satu tiket pengganti dengan `controllerId` yang dipersistensikan alih-alih mencoba ulang konfirmasi yang hilang.

Saat memverifikasi infrastruktur yang dipulihkan pada serah terima `preparedSource`, probe kesehatan Docker yang membeku karena batas waktu habis (`exitCode: -1`) hanya dapat digantikan oleh probe berikutnya yang lulus (`exitCode: 0`) untuk ID kontainer, `startedAt`, status berjalan/sehat yang identik, dan stempel waktu yang terus maju secara ketat. `omnitron backend installation --recovery` memisahkan pemeriksaan lingkungan dari pemeriksaan penulis (*writer*) dan melaporkan kategori `stateMismatch` yang tepat (`readiness`, `probe-identity`, `probe-time`, `state`, atau `missing`). Selama kelanjutan `--certified-source`, rotasi kumpulan *worker* hanya diizinkan jika keanggotaan aplikasi, generasi, pemantauan (*watch*), dan jumlah *worker* cocok serta adopsi infrastruktur native terverifikasi ulang.

## Diagnostik dan akses {#diagnostics-and-access}

`omnitron status --json` menyertakan `execution`; `omnitron backend status --json` melaporkan PID/identitas pemilik, epoch pengendali, fase, usia observasi, dan pemblokir. Koneksi pemilik yang hilang membuat status aplikasi tidak diketahui. Backend tidak menyimpulkan bahwa aplikasi berhenti hanya dari kegagalan saluran kontrol. `execution.connection` melaporkan `connected`, `unavailable`, atau `owner-changed`, stempel waktu observasi terakhir yang berhasil, dan galat yang konkret. Observasi yang berusia lebih dari lima detik dianggap tidak tersedia bahkan sebelum permintaan yang gagal dikembalikan. `omnitron backend status` menggunakan titik akhir status kontrol independen jika inventaris aplikasi tidak dapat dibaca. Console Settings → General menampilkan informasi koneksi yang sama dan PID guardian supervisi independen; bilah statusnya menandai jumlah aplikasi yang dipertahankan sebagai usang (*stale*) dan memeriksa keterjangkauan backend secara independen.

Ketika pemilik dan backend sama-sama mengandung `df0cf685`, polling status rutin dan pemeriksaan serah terima saling bertukar identitas proses, kesehatan, dan kursor peristiwa. Permintaan untuk keluaran terbaru suatu aplikasi membaca bagian ekornya sesuai permintaan (*on demand*). Selama peningkatan bertahap (*rolling upgrade*), peer yang lebih lama tetap menggunakan inventaris penuh. Perintah `omnitron logs` biasa tetap membaca catatan yang tertangkap, termasuk riwayat yang dipertahankan.

Buffer observasi langsung pemilik yang terbatas mempertahankan 10.000 peristiwa. Ini bukan arsip log yang tahan lama. Pasangan pemilik/backend yang diperbarui menangkap catatan aplikasi secara penuh ke dalam jurnal SQLite privat, lalu mengonfirmasi ID dan konten yang tepat hanya setelah commit basis data dan proyeksi berkas selesai. `capture: legacy-owner` mengidentifikasi jalur volatil yang lebih lama, yang pesan log langsungnya dapat terpotong hingga 4.096 karakter; pembaruan backend saja tidak dapat memperbaikinya. Observasi langsung yang belum dikonfirmasi dapat diputar ulang setelah penggantian, dan luapan buffer tetap menjadi diagnostik yang terlihat. Gunakan [status ingesti](./observability.md#interpreting-diagnostics) dan tanda terima replikasi untuk menilai pengiriman tahan lama secara independen dari buffer langsung.

Peran pemirsa manusia (*viewer*), operator, dan administrator, ditambah identitas pengamat mesh eksplisit, dapat membaca status backend. Aktivasi artefak memerlukan soket Unix administrator lokal. Administrator HTTP tidak dapat memperoleh alamat kontrol privat tersebut. Netron menegakkan kebijakan metode untuk identitas pemanggil. CLI lokal menggunakan identitas administrator yang diotorisasi oleh OS pada soket Unix. Console menggunakan akun yang sudah masuk melalui HTTP dan WebSocket. Jalur artefak yang dapat dieksekusi hanya diterima melalui antarmuka administratif lokal.

Topologi aplikasi lokal tetap berada di pemilik. Transportasi backend publik menyambung ulang lintas pembaruan. Konsumen eksternal langsung dari layanan aplikasi yang diekspos pada transportasi Netron daemon sebelumnya tidak otomatis diteruskan ke pemilik; validasikan integrasi tersebut sebelum mengaktifkan eksekusi residen.

`OMNITRON_HOME=/absolute/instance` memilih direktori status daemon yang terisolasi untuk pengujian atau instans yang dikonfigurasi secara terpisah. Kontainer Console memiliki nama khusus instans dan label kepemilikan; instans default mempertahankan `omnitron-nginx`. Kontainer warisan harus membuktikan kepemilikan melalui mount konfigurasinya sebelum dapat diganti atau dihentikan. Penonaktifan instans tanpa Console aktif tidak pernah menghapus kontainer Console. Jalur aplikasi dan infrastruktur stack tidak dipetakan ulang; pendengar (*listener*) dan konfigurasi infrastruktur yang berbeda tetap diperlukan. Jangan mengubah `HOME` shell untuk mengisolasi daemon.

## Tingkatkan armada backend terkelola {#upgrade-a-fleet-of-managed-backends}

Controller mandiri dapat mendistribusikan dan mengaktifkan backend Omnitron pada hingga 128 server Linux jarak jauh terdaftar dengan supervisi systemd independen. Semua target harus memiliki kunci host SSH yang disematkan, pemilik eksekusi yang sehat, dan guardian yang mengiklankan `kernelHandoff@1`. Controller memperbarui server sesuai urutan yang diminta dan memverifikasi setiap handoff sebelum menghubungi server berikutnya untuk aktivasi. Proses aplikasi tetap berada pada pemiliknya yang ada.

Perencanaan armada menjalankan perintah `backend upgrade --check` standar milik kandidat pada setiap node. Oleh karena itu, CLI, Console, dan peningkatan lokal menggunakan kontrak pemilik, cakupan basis data teratestasi, dan aturan kompatibilitas migrasi yang sama. Worker mandiri memeriksa registri SQLite miliknya; controller atau worker terdaftar juga memeriksa registri PostgreSQL. Metadata checksum yang kompatibel memerlukan guardian yang dapat memverifikasinya. Perubahan skema yang sebenarnya tetap memerlukan transisi basis data terpisah; armada tidak menerapkan migrasi atau melewati penolakan guardian. Supervisor memvalidasi ulang identitas kandidat dan identitas yang sedang berjalan saat menerapkan rencana yang telah ditinjau.

Untuk guardian yang lebih lama, kualifikasikan transisinya di Linux native sebelum jendela pemeliharaan. Jalankan fixture repositori pada host native terisolasi atau gunakan alur kerja **Qualify a managed backend handoff** dengan commit serving dan kandidat lengkap serta versi Node target yang tepat. Publikasi GitHub dan npm tidak diperlukan untuk kualifikasi dari sumber lokal terverifikasi. Hasilnya harus mengidentifikasi artefak dan peran runtime persis yang sedang diuji; pengujian berbasis kontainer saja tidak memenuhi kualifikasi supervisi layanan native. Pengujian memulai aplikasi, mengganti guardian, memverifikasi identitas pemilik, serta melatih pembaruan backend dan rollback sembari memeriksa permintaan dan log aplikasi.
Skenario native lengkap meningkatkan guardian terlebih dahulu, lalu memverifikasi penggantian backend dan rollback di bawah guardian tersebut, pemulihan dari crash, dan rollback guardian dengan koordinator yang terinterupsi. Skenario `--backend-only` terpisah secara sengaja mempertahankan guardian asli dan hanya mengkualifikasi operasi yang lebih sempit tersebut.

Fixture native yang sama juga mengkualifikasi penggantian pemilik eksekusi dengan `--owner-roundtrip`. Fixture ini memverifikasi bahwa jejak yang ditinjau berisi tepat aplikasi penghitung privatnya dan tidak ada kontainer yang dimiliki, lalu menggunakan penghentian stack terikat digest standar. Operasi yang sama bekerja dengan backend lama yang dipertahankan dan kandidat; fixture ini tidak mengkualifikasi ekstensi retensi infrastruktur terpisah. Fixture memastikan penghentian bersih pemilik lama, memilih kandidat melalui CLI publik, dan memulai ulang layanan OS pengujian yang unik. Stack harus tetap berhenti hingga ada perintah mulai eksplisit. Fixture mengulangi urutan tersebut untuk rollback, membandingkan jurnal migrasi yang ada secara persis, dan memeriksa bahwa setiap proses pengujian yang tercatat telah keluar. Jurnal produsen dibandingkan dengan baris log SQLite persisten di kedua perubahan pemilik: stempel waktu dan teks multibaris harus cocok, tanpa kehilangan atau duplikat. Setiap layanan owner/guardian Linux privat dibatasi hingga 2 GiB memori, satu CPU, dan 128 tugas, termasuk turunannya.
Skenario ini memerlukan jeda aplikasi pada instalasi nyata; handoff backend yang berhasil tidak mengkualifikasi penggantian pemilik.

Pemilik eksekusi, guardian, dan backend yang melayani dapat menggunakan tiga runtime yang berbeda. Amati setiap peran secara independen dan kualifikasikan kombinasi tepatnya dengan `--initial-guardian` dan `--initial-backend`; keduanya secara default menggunakan artefak pemilik jika dihilangkan. Rollback memulihkan setiap peran asli. Misalnya, dari root repositori:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Untuk menguji stack pengembangan dan rilis aplikasi yang disematkan melalui penggantian pemilik yang sama, tambahkan `--application-sdk <installed-package>` dan `--application-sdk-commit <full-sha>` ke perintah. Ambil SHA dari rilis aplikasi yang telah ditinjau. Sebelum membuat layanan, fixture memverifikasi nama paket yang terpasang, stempel build bersih, dan commit. Hasilnya mencatat commit kerangka kerja aplikasi bersama commit pemilik eksekusi dan hash artefak. Ini mendukung SDK aplikasi yang dirilis secara independen dari controller.

Gunakan artefak sekali pakai tersegel yang dibangun untuk host dan versi Node tepatnya. Fixture menggunakan data aplikasi privat dan job launchd/systemd yang unik. Linux memerlukan izin untuk membuat layanan sistem terisolasinya. Kualifikasi GitHub native mencakup penggantian pemilik dan rollback dengan versi sebelumnya dan kandidat yang dipilih; pemilik yang melayani dengan versi terpisah tetap perlu diperiksa kombinasi peran tepatnya sebelum aktivasi.

Untuk proyek yang memerlukan controller MASTER, gunakan fixture yang sama dengan `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Ini adalah mode terpisah dari `--owner-roundtrip` dan `--backend-only`. File JSON harus dimiliki oleh pengguna terkait, berupa file reguler, berizin 0600, serta berisi nilai `port` dan `httpPort` eksplisit. Siapkan basis data PostgreSQL loopback terpisah dan teruskan URL-nya sebagai `OMNITRON_DATABASE_URL`. Skenario mengekspor `managedMasterScenario(context)`, menggunakan `context.createClient()` untuk layanan publik, mendaftarkan PID anaknya dengan `context.track(...)`, dan mengembalikan `{ success: true }` hanya setelah asersinya lolos. Fixture umum memiliki siklus hidup owner/guardian native serta pembersihannya; skenario tidak boleh meluncurkan daemon anonim lain atau menggandakan migrasi. Fixture basis data/penyimpanan eksternal tetap menjadi tanggung jawab pemanggil. `DOCKER_HOST` Unix eksplisit diteruskan ke runtime native dengan pemilih konteks/TLS Docker yang bersaing dibersihkan.

File unit OS fixture dibuat secara eksklusif dan dilacak berdasarkan identitas, isi, dan izinnya. Rencana guardian yang diperiksa hanya mengotorisasi penggantian persisnya; pembersihan menolak file yang disubstitusi. Ini melindungi layanan yang tidak terkait bahkan ketika penyiapan atau transisi terinterupsi. Ini adalah alat kualifikasi terisolasi, bukan jalur aktivasi produksi alternatif.

Pemeriksaan ketersediaan yang gagal mencatat fase transisinya, hasil dan durasi HTTP serta owner-RPC secara terpisah, identitas proses yang dikembalikan, dan keterlambatan event-loop pengamat. Periksa `availability-probe-failed` pada keluaran eksekusi dan `probe-failures.jsonl` di direktori fixture yang dipertahankan. Aplikasi juga melaporkan penulisan lambat atas bukti log yang diharapkan fixture. `availability-final` dan `availability-summary.json` yang dipertahankan menyimpan hitungan pemeriksaan meskipun fase berikutnya gagal. Koordinator yang terinterupsi menyimpan stdout, stderr, dan galat terminalnya di `coordinator-result.json`; anggaran checkpoint 180 detiknya mencakup verifikasi artefak lengkap. Kegagalan proses anak dilaporkan segera alih-alih dicoba ulang sebagai kesiapan. Tenggat pemeriksaan HTTP dan RPC tetap tidak berubah. Kegagalan ketersediaan tetap menolak kualifikasi meskipun transisi siklus hidup berhasil; retensi log lengkap adalah pemeriksaan terpisah.
Gunakan [prosedur transisi guardian](#updating-the-guardian) untuk instalasi satu kali. Handoff armada dimulai hanya setelah guardian mendukung protokol tersebut. Runtime manajemen pertama harus dipasang melalui jalur native yang dikualifikasikan secara terpisah, bukan dengan meminta guardian yang lebih lama melakukan handoff armada yang tidak didukung.

### Publikasikan batch ke controller {#publish-the-batch-to-the-controller}

Bangun dan kualifikasikan commit Git bersih yang sama untuk setiap arsitektur Linux yang berbeda dan versi Node yang tepat di dalam armada. Impor direktori tersegel di bawah akun daemon controller. Pipeline rilis dapat melakukan langkah ini sekali per varian. Beberapa server dapat menggunakan kembali satu build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Katalog privat mencatat commit sumber, platform target dan versi Node, SHA-256 runtime, SHA-256 arsip terkompresi, dan jumlah byte. Impor berulang dari build yang sama bersifat aman. Runtime yang berbeda untuk commit dan target yang sama mengharuskan penyelesaian perbedaan build tersebut. Penerbit dapat menerima arsitektur asing tanpa mengeksekusi biner Node yang ada di dalamnya. Hanya penerbit lokal yang dapat memasok jalur sistem file.

Node penerima memvalidasi entri arsip sebelum ekstraksi dan memulihkan izin setiap file reguler yang tervalidasi sebelum memverifikasi hash runtime tersegel. Bit eksekusi tetap identik meskipun layanan menggunakan `umask 077`; penerima tidak mengubah mask di seluruh proses. Bit mode khusus, entri yang dapat ditulis oleh grup/pihak lain, tautan di luar struktur arsip yang tervalidasi, dan perubahan kepemilikan ditolak. Distribusi tidak mengubah runtime yang dipilih maupun memulai backend.

### Distribusikan, tinjau, dan aktifkan {#distribute-review-and-activate}

Untuk canary yang diikuti produksi, substitusikan commit 40 karakter yang sebenarnya dan nama node terdaftar. Tanpa argumen node, controller memilih semua node jarak jauh terdaftar berdasarkan urutan nama. Controller lokal memiliki prosedur handoff-nya sendiri.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Untuk batch yang telah dikualifikasikan dalam jendela terjadwal, distribusi, kualifikasi, dan aktivasi dapat diminta dari satu perintah.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Dengan `--stage`, controller mencocokkan setiap runtime yang melayani ke varian katalog yang tepat, mentransfernya melalui koneksi SSH yang terdaftar, dan meminta instalasi penerima untuk memverifikasi serta menyimpannya. Staging mempertahankan pilihan yang aktif. Hilangkan `--stage` untuk memeriksa build yang sudah terpasang melalui `omnitron backend install <runtime>`. Satu target yang terblokir mencegah aktivasi seluruh rencana. Rencana yang berhasil mencatat artefak rollback persis, kandidat, revisi pilihan saat ini, PID backend, pemilik, dan inventaris aplikasi. Rencana ini juga mengikat digest konfigurasi efektif serta ID dan revisi operasi pencadangan yang tepat. CLI dan Console menampilkan izin pembatalan tersebut sebelum penerapan; arsip pencadangan yang telah selesai dipertahankan.

Di Console, buka **Nodes → Managed backend updates → Plan update**. Pilih commit katalog lalu pilih server dalam urutan canary, atau pilih secara eksplisit **All registered remote nodes**. Pilihan kosong tidak mengotorisasi seluruh armada. Aktifkan **Stage from controller catalog** jika distribusi diperlukan. Tinjau hasil per server dan pilih **Apply reviewed plan**. `?rollout=<plan-id>` pada URL Nodes dan `fleet rollout status <plan-id>` merujuk pada operasi persisten yang sama. CLI dan Console menampilkan status batch secara keseluruhan dan hasil setiap target. Jika persiapan terblokir, periksa target yang terdampak di Console atau `data.targets[].reason`-nya di `omnitron --json fleet rollout status <plan-id>`. Alasan tersebut menjelaskan pemeriksaan yang gagal. Misalnya, jika guardian melaporkan operasi sedang berlangsung, periksa operasi tersebut sebelum menyiapkan rencana baru. Tanda terima asli tetap tersedia di bawah ID-nya.

Panel bundel sumber ruang kerja lanjutan melaporkan operasi warisan terpisah.
Setelah setiap handoff yang berhasil, controller memeriksa kesiapan aplikasi dan identitas pemilik lalu melanjutkan ke server berikutnya. Jika prosedur penerimaan Anda juga mengharuskan watermark replikasi maju, transaksi publik berhasil, atau operator memeriksa hasilnya, gunakan satu rencana untuk canary. Selesaikan pemeriksaan tersebut sebelum mengirimkan rencana kedua untuk server yang tersisa. Sesi administratif dapat menyiapkan, memulai, dan merekonsiliasi peluncuran. Akses baca memungkinkan operator dan pemirsa mengikuti kemajuan. Setiap operasi server memeriksa ulang otoritas administrator yang memprakarsainya.

Rotasi pool yang sehat dapat mengubah PID atau digest inventaris setelah kualifikasi. Jika pengiriman belum dimulai, buat rencana baru dan tinjau identitas segarnya. Simpan tanda terima asli untuk audit. Penolakan usang bukanlah bukti bahwa aktivasi terjadi atau bahwa rollback dijalankan. Setelah pengiriman dimulai, periksa ID aslinya. Ikuti operasi yang masih berjalan dan rekonsiliasi hasil yang belum pasti sebelum membuat rencana lain.

Pemulihan otomatis mengikuti hibah controller yang terbukti dari penerus dan mempertahankan konfigurasi yang telah ditinjau. Daftar pembatalannya kosong: rollback tidak dapat membatalkan pencadangan yang dimulai setelah peninjauan awal. Upaya aktif baru harus selesai sebelum rollback dapat mengosongkan antrean. Rencana historis tanpa penerimaan pencadangan yang ditinjau tetap dapat dibaca, tetapi tidak dapat diaktifkan; siapkan rencana baru untuk protokol saat ini.

### Membalikkan node yang sudah diterima {#reverse-an-accepted-node}

Balikkan target sehat yang telah berhasil diterima menggunakan ID rencana baru. Sebutkan
tepat satu node dan gunakan commit sumber penuh sebelumnya. Runtime yang dipertahankan
sudah terpasang, jadi jangan sertakan `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Periksa JSON sebelum menerapkan. Pastikan ada tepat satu target yang siap serta
identitas owner dan PID tidak berubah. Nilai `previous` harus cocok dengan runtime
yang diterima. Nilai `candidate` harus cocok dengan SHA-256 lengkap yang disimpan
untuk node tersebut pada tanda terima maju (forward receipt). JSON menampilkan
hash secara lengkap.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jika kesiapan telah menurun, hentikan pembaruan lebih lanjut lalu periksa seleksi,
owner, dan inventaris. Rekonsiliasi terlebih dahulu tanda terima yang tidak pasti.
Rekonsiliasi mengamati hasilnya tanpa membalikkannya. Rencana pembalikan yang
ditolak memerlukan prosedur pemulihan berpagar (fenced recovery) yang ditinjau
secara terpisah.

### Mengikuti batch atau memulihkan handoff yang terputus {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Perencanaan mengembalikan sebuah ID sementara kualifikasi tetap berlangsung.
Dengan `--apply`, CLI menunggu kualifikasi selesai sebelum mengirimkan identitas
yang telah ditinjau. Gunakan `--json` untuk otomatisasi dan `--request-id <uuid>`
ketika pemanggil membutuhkan perencanaan yang idempoten. ID yang sama mengikat
commit yang diminta, pemilihan node, dan opsi staging. Menutup klien setelah
pengiriman tetap membiarkan pekerjaan yang sudah diterima berjalan di controller.

Saat terjadi kegagalan aktivasi, controller berhenti mengirimkan ke node berikutnya
dan mencatat hasil yang teramati. Sebelum pengiriman (dispatch), penolakan akan
membiarkan runtime yang sedang berjalan tetap berada di tempatnya. Target
`failed` dapat menggambarkan runtime awal, PID, dan revisi seleksi yang tidak
berubah. Target `rolled-back` memerlukan bukti aktivasi yang diikuti dengan
pengembalian ke runtime sebelumnya yang telah disematkan (pinned). Sekadar
melihat artefak sebelumnya tidak membuktikan adanya rollback.

Kandidat yang telah dikonfirmasi tetapi gagal dalam kesiapan dapat diserahkan
kembali selama guardian masih memverifikasi kepemilikan. Node yang sebelumnya
berhasil tetap mempertahankan versi yang telah diterima. Oleh karena itu, sebuah
batch dapat berstatus `failed` sementara target sebelumnya berstatus `succeeded`
dan target berikutnya tidak pernah dikirimkan. CLI dan Console menyimpan hasil
per target ini, termasuk hasil rekonsiliasi yang otoritatif ketika pembacaan
tindak lanjut tidak tersedia.

Tanda terima `uncertain` pasca-pengiriman memblokir peluncuran baru hingga
rekonsiliasi memeriksa bukti langsung. Rekonsiliasi mengamati node tanpa
mengulang handoff atau memperbaiki aplikasi yang tidak sehat. Jika identitas
tidak dapat dibuktikan, operasi tetap berstatus tidak pasti. Setelah meninjau
hasil terminal, buat rencana baru untuk node yang tersisa.

Klaster multi-controller terpilih memerlukan fencing di sisi penerima antar-leader;
alur kerja ini menolak pengiriman (dispatch) pada konfigurasi tersebut. Pembaruan
execution owner, perubahan versi Node, atau penerapan perubahan skema masing-masing
memerlukan transisi yang dikualifikasi secara terpisah. Kontainer Console lokal
mengikuti prosedur publikasi controller-nya.

### Pelestarian file unit layanan {#service-unit-file-preservation}

Pemulihan Systemd mempertahankan pemilik dan bit izin dari file layanan yang telah
ditinjau, termasuk di bawah umask proses yang restriktif. Proses ini menulis file
reguler sementara secara eksklusif, melakukan flush, memeriksa ulang identitas dan
konten aslinya, lalu mengganti file tersebut secara atomik dan melakukan flush
pada direktorinya. Symlink di salah satu jalur atau perubahan bersamaan akan
menolak penggantian alih-alih mengikuti tautan tersebut.
