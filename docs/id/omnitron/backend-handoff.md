---
id: "id/omnitron/backend-handoff"
slug: "/id/docs/omnitron/backend-handoff"
title: "Penggantian backend"
description: "Mengganti control plane sementara pemilik residen mempertahankan proses aplikasi."
locale: "id"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d0d6e784b5537060"
---

# Penggantian backend {#backend-replacement}

Eksekusi residen memisahkan backend dari proses yang memiliki aplikasi. `omnitron backend upgrade` mengganti backend sementara pemilik residen mempertahankan PID aplikasi, pool, rute topologi lokal, watcher, dan penangkapan log disk. Permintaan CLI dan Console dijeda selama penggantian dan terhubung kembali setelahnya; ini bukanlah ketersediaan control plane tanpa gangguan.

Eksekusi residen bersifat opt-in pada POSIX. Fitur ini mendukung operasi tidak terkelola (unmanaged) serta layanan OS terpisah untuk pemilik eksekusi dan guardian backend. Tata letak layanan tunggal lawas ditolak: melepaskan (detach) proses turunan tidak membangun kepemilikan layanan yang independen. Mengganti pemilik atau runtime Node-nya tetap memerlukan jendela pemeliharaan aplikasi.

Untuk pengantar visual mengenai terminologi pemilik, guardian, topologi node, dan Console, mulailah dengan [panduan arsitektur](./architecture.md).

## Memilih mekanisme pembaruan {#choose-the-update-mechanism}

| Tujuan | Titik masuk | Batasan |
| --- | --- | --- |
| Memperbarui supervisi lokal, Console, dan stack yang tercatat | `runtime update prepare` / `apply` | Meninjau rencana lokal lengkap dan dapat memulai ulang aplikasi yang tercantum di dalamnya; lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates). |
| Mengganti backend residen lokal | `backend upgrade <sealed-dist>` melalui supervisor lokalnya | Mempertahankan pemilik dan proses aplikasi. Fleet tidak dapat memperbarui controller yang menginisiasinya. |
| Mengganti backend terkelola jarak jauh | `fleet rollout` atau Console **Nodes → Managed backend updates** | Menggunakan build tersegel dan satu tanda terima (receipt) tahan lama yang dibagikan di seluruh CLI dan Console. |
| Melakukan bootstrap pada guardian independen versi lama | `backend guardian prepare` native dan `apply` yang telah ditinjau | Jendela terpisah yang terkualifikasi sebelum menggunakan `kernelHandoff@1`. Mempertahankan backend dan pemilik yang dipilih. |
| Mengganti bundel ruang kerja host yang terkopel | `fleet upgrade` atau Console **Advanced · workspace source bundle upgrades** | Menggunakan kontrak host/aplikasi lawas dan dapat memulai ulang aplikasi. Host yang disupervisi secara independen memerlukan jalur backend terkelola. |

Transisi pertama dari daemon yang terkopel ke pemilik independen tetap memerlukan jendela pemeliharaan aplikasi. Baik rencana fleet maupun pembaruan guardian tidak memindahkan kepemilikan aplikasi ke proses pemilik yang baru.

Untuk pembaruan runtime lokal, kesehatan setiap aplikasi yang dicatat oleh `prepare` tetap menjadi batas bawah penerimaan hingga `apply` dan penerimaan akhir. Pemeriksaan ulang yang mendapati kesehatan lebih buruk akan menolak pembaruan sebelum admisi atau perubahan proses dan membiarkan rencana yang ditinjau tetap utuh. Kesehatan yang lebih baik saja tidak mengubah digest tinjauan. Pemeriksaan generasi, konfigurasi, peran runtime, dan infrastruktur tetap berlaku; rotasi worker tetap dapat membatalkan generasi atau inventaris yang telah ditinjau.

Penerimaan akhir mencakup semua peran, kesiapan aplikasi, pemantauan sumber (source watch), peluncuran yang dipertahankan, Console, dan infrastruktur native di bawah satu tenggat observasi. Kesiapan startup sementara berbeda dari konflik kepemilikan dan hasil yang tidak diketahui. Observasi yang kehabisan waktu atau hilang akan mempertahankan tanda terima yang belum terkonfirmasi; gunakan `runtime update reconcile <digest>` untuk menerima kandidat yang melayani dan telah terobservasi sepenuhnya tanpa memulai ulang lagi. Lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates) untuk keputusan dan perintah pemulihan.

Instalasi layanan native selesai sebelum RPC backend siap. Selama observasi startup yang ditinjau, `status` JSON melaporkan `DAEMON_UNAVAILABLE` dan ketidakhadiran terstruktur (`stopped`, `stale`, `silent`, atau `unknown`). Tiga kondisi pertama tetap berstatus tertunda dalam tenggat bersama; kegagalan transport yang tidak diketahui dan identitas yang berkonflik menghentikan penerimaan. RPC yang tidak tersedia tidak pernah dianggap sebagai keberhasilan atau izin untuk memulai pemilik lain.

Pada `main` saat ini, cold startup mengelola pembuatan Console melalui layanan siklus hidup yang sama seperti perintah CLI eksplisit. Rencana yang ditinjau memilih Console target untuk pembaruan dan Console sebelumnya yang persis sama untuk pemulihan, termasuk saat backend pemulihan sementara memiliki versi lain. Console yang sebelumnya dinonaktifkan tetap nonaktif. Pembaruan runtime mengobservasi hasil ini alih-alih meluncurkan `webapp start` yang bersaing. Serah terima (handoff) backend hangat mempertahankan Console yang sedang melayani. Saat pemulihan memerlukan aset Console dari rilis yang berbeda, cold starter harus mengiklankan `coldConsoleProtocol: 1`. Pemulihan memverifikasi kapabilitas tersebut dan artefak Console yang dipertahankan sebelum menghentikan kandidat; starter versi lama yang tidak didukung akan membiarkan tanda terima dan proses tetap tersedia untuk inspeksi.

Pemulihan juga harus berfungsi ketika backend tidak pernah mencapai kondisi siap. `xec update local-stage` membangun dan menginstal CLI perbaikan tersegel tanpa memilihnya atau memerlukan backend yang melayani. CLI ini dapat memulihkan tanda terima lama yang persis sama tanpa mengaktifkan runtime-nya sendiri. Pada macOS, jalur pemulihan terbatas secara independen memverifikasi pemilik kandidat yang kosong, diam, dan belum diklaim, guardian-nya, artefak yang dipilih, serta bukti proses native. Jalur ini mencatat pemilik yang akan dipensiunkan tersebut sebelum menghentikan layanannya, lalu menggunakan pemulihan dari rencana asli. Backend yang masih hidup, aplikasi, worker, operasi tertunda, atau identitas proses yang tidak diketahui akan menolak jalur ini. Tanda terima tidak pernah diedit secara manual, dan pemeriksaan pemulihan backend yang melayani secara normal tetap berlaku.

Admisi cadangan (backup) pembaruan lokal mengikuti tanda terima native yang tahan lama di seluruh penggantian dan pemulihan backend. Jadwal dilanjutkan setelah tanda terima terminal disimpan secara persisten, tanpa pemberitahuan rilis terpisah. Operasi cadangan yang tidak diketahui mempertahankan klaim sumber dayanya; pembaruan runtime yang selesai tidak menyelesaikannya.

Pastikan alat pembaruan yang dieksekusi mengimplementasikan kontrak ini dan periksa peran runtime yang terobservasi secara independen; menyiapkan atau menginstal artefak saja tidak mengaktifkannya.

## Kompatibilitas pemilik {#owner-compatibility}

Amplop RPC yang kompatibel tidak berarti perilaku siklus hidup juga kompatibel. Backend tersegel mendeklarasikan kontrak pemilik yang dibutuhkannya; pemilik mengiklankan kontrak yang diimplementasikannya. Kontrak `stackControl@1` saat ini mencakup intensi stack yang tahan lama, pagar admisi (admission fence), dan terminasi proses yang terkonfirmasi. Penghentian stack dan admisi peluncuran mencakup prefiks stack lengkap yang sama, termasuk aplikasi yang dipertahankan dengan nama bersarang lawas. Watch dan pemulihan tidak dapat memulai ulang aplikasi tersebut selama stack induknya dipagari.

Kontrak pemilik opsional `executionScopes@1` menggunakan kembali mekanisme tahan lama tersebut untuk `{ project, stack, application? }`. Operasi privat Netron `inspectExecution`, `stopExecution`, dan `enableExecution` mengikat penghentian aplikasi ke generasi peluncurannya dan revisi stack induknya. Pagar turunan bertahan melampaui mulai ulang pemilik; mengaktifkan induk tidak dapat menghapusnya. Melanjutkan turunan memerlukan revisi intensi yang terobservasi. Pemulihan stack terinstal menolak turunan yang dipagari secara terpisah sebelum meluncurkan proses apa pun. Pemilik versi lama ditolak sebelum perubahan RPC atau status pemulihan.

Kontrak ini adalah primitif pemilik. Operasi publik bernama `stop` tetap mengendalikan eksekusi saat ini tanpa melakukan commit pagar turunan tahan lama ini; operasi ini tidak boleh digunakan untuk menjanjikan pengecualian setelah pemulihan boot. Juga tidak ada pemilih Console atau CLI untuk mengalihkan satu aplikasi antara working tree-nya dan sebuah rilis. Mengaktifkannya memerlukan transisi pemilik, terlepas dari pembaruan backend. Sebelum menurunkan versi pemilik, rekonsiliasi pagar turunan secara eksplisit: pemilik lawas tidak memahaminya.

Kontrak opsional `stoppedStackReconciliation@1` memungkinkan start stack lokal eksplisit untuk merekonsiliasi graf aplikasi lengkap dari stack yang dihentikan, baik sumbernya berupa rilis yang dipilih maupun konfigurasi pengembangan yang terdaftar. Pemilik memvalidasi revisi induk saat ini, setiap generasi yang dipertahankan, dan ketiadaan handle proses yang aktif. Kontrak ini mencabut pemantauan sumber yang usang dan hanya memensiunkan registrasi yang tidak ada dalam graf yang dipilih. Log, arsip rilis, infrastruktur, dan stack lainnya tetap utuh. Penghentian dan rekonsiliasi berbagi satu batas eksekusi yang sedang berjalan (in-flight); start paralel tidak dapat membuka kembali stack tersebut.

Controller melakukan commit pemilihan rilis SQLite yang ada di balik pagar penghentian yang tahan lama. Penulisan yang gagal, balasan yang hilang, atau kegagalan watcher membiarkan stack tetap dipagari untuk inspeksi serta percobaan ulang atau rollback eksplisit. Boot/resume otomatis tidak pernah memensiunkan registrasi yang dipertahankan. Kontrak ini bersifat opsional untuk serah terima backend; pemilik versi lama terus mendukung keanggotaan stack yang tidak berubah dan menolak perubahan graf sebelum controller mengubah pemilihan. Memperbarui pemilik itu sendiri tetap memerlukan jendela pemeliharaan aplikasi. Lihat [mengubah aplikasi stack lokal](./releases.md#changing-a-local-stacks-applications).

Jalankan **CLI kandidat** dengan `backend upgrade <sealed-dist> --check` sebelum merencanakan aktivasi. Perintah ini memvalidasi identitas pemilik dan kontrak dari instans yang dipilih sebelum mendelegasikan ke guardian atau mengosongkan (drain) backend. Pemeriksaan dijalankan kembali sebelum menyiapkan serah terima, dan kandidat memverifikasi pemiliknya secara independen sebelum mengambil alih kendali. Pemilik versi lama tanpa deklarasi kapabilitas tidak dapat memenuhi persyaratan baru. Ketidakcocokan versi juga ditolak; nomor versi yang lebih besar tidak diasumsikan kompatibel ke belakang.

`backend status --json` mengekspos `execution.ownerCapabilities`. Bidang yang tidak ada berarti backend tidak melaporkan kontrak-kontrak ini; objek kosong berarti pemiliknya tidak mengiklankan satu pun. `handoffSupported: true` menjelaskan mekanisme transfer, bukan kompatibilitas dengan setiap backend di masa mendatang. Jika kontrak yang diperlukan tidak ada, biarkan backend saat ini tetap berjalan dan siapkan transisi pemilik yang terkendali dengan inventaris aplikasi, anggaran kesiapan, dan rollback. Jangan pernah memintas penolakan dengan mengganti berkas aktif atau mengubah kapabilitas yang diiklankan.

Preflight kandidat memiliki tenggat waktu 30 detik. Kegagalan mempertahankan kode `BACKEND_PREFLIGHT_*` terstruktur beserta hash runtime, PID turunan, waktu berlalu, fase pemuatan terakhir yang dilaporkan, status keluar, dan stderr yang dibatasi. JSON CLI mempertahankan detail galat yang sama yang dibawa melalui Netron. Pesan progres pemuatan hanya bersifat diagnostik: admisi tetap memerlukan respons protokol yang berhasil. Habis waktu (timeout) dengan fase `not-reported` berarti tidak ada progres valid yang diterima; hal ini tidak menetapkan penyebab tertentu maupun membenarkan pengaktifan kandidat.

Pembaruan hangat memerlukan `backendHandoffReviewProtocol: 1` pada backend yang melayani dan guardian-nya. `--check --json` mengembalikan admisi hanya-baca yang berisi identitas controller, digest konfigurasi efektif, dan percobaan cadangan yang persis. Perintah ini dapat menginspeksi cadangan milik sendiri yang diketahui saat pemulihan berstatus `pending`; perintah ini tidak menerbitkan sertifikat siap, membatalkan pekerjaan, atau mengotorisasi pemensiunan. Hasil yang tidak diketahui, pemulihan (restore), dan operasi asing tetap memblokir tinjauan.

`backend upgrade` mandiri adalah operasi langsung: perintah ini memperoleh admisi baru dalam pemanggilan tersebut. `--check` terpisah hanyalah inspeksi, bukan persetujuan yang disimpan. Rencana fleet dan local-sync mempertahankan admisi yang telah ditinjau di seluruh pemanggilan.

Penerapan admisi menggunakan pemeriksaan revisi compare-and-set dari jurnal operasi cadangan. Percobaan yang telah ditinjau dan selesai akan diobservasi tanpa pemutaran ulang. Percobaan baru atau revisi aktif yang berubah memerlukan rencana baru. Setelah pengosongan (drain), controller membekukan checkpoint-nya dan membandingkan registri, definisi efektif, deklarasi infrastruktur yang terselesaikan dan ID native, lingkungan eksekusi, izin pemilik, serta inventaris aplikasi dengan tinjauan tersebut. Kandidat memeriksa infrastruktur native terhadap checkpoint beku yang persis sama sebelum pemensiunan. Pengakuan (acknowledgement) prepare yang hilang tidak dicoba ulang: periksa tiket asli dan checkpoint sebelum melanjutkan.

## Transisi pertama {#first-transition}

Jalankan `omnitron backend status --json` sebelum merencanakan pembaruan. `mode: coupled` berarti backend memiliki pekerjanya secara langsung. Fork dan thread yang sedang berjalan tersebut tidak dapat dialihkan ke induk lain tanpa mengubah siklus hidupnya. **Transisi pertama memerlukan satu kali restart aplikasi yang terkendali.** Perintah peningkatan versi menolak daemon lama sebelum melakukan drain atau menghentikan apa pun.

Selama jendela pemeliharaan yang disetujui, pertahankan konfigurasi saat ini, registrasi proyek, inventaris yang sedang berjalan, dan build sebelumnya. Gabungkan bagian berikut ke dalam konfigurasi daemon yang sudah ada; jangan mengganti pengaturan autentikasi atau aksesnya:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Direktori tersebut harus dimiliki oleh pengguna daemon, memiliki mode `0700`, dan cukup pendek untuk path soket Unix (soket terpanjang yang dihasilkan harus muat dalam 100 byte). Checkpoint dan soket menggunakan `0600`. Konfigurasi harus dapat diserialisasi; hook yang dapat dieksekusi ditempatkan di modul bootstrap aplikasi.

Mulailah dari artefak backend yang tersegel dan verifikasi kesehatan aplikasi, kesiapan (*readiness*), PID anak, keanggotaan pool, dan integritas runtime terdaftar. Pekerja bootstrap aplikasi menggunakan adaptor Omnitron dan instans Titan yang terpasang pada aplikasinya masing-masing, mempertahankan identitas DI secara independen dari pohon dependensi backend. Adaptor yang tidak kompatibel atau hilang akan ditolak dengan galat yang eksplisit.

## Build dan penyegelan {#build-and-seal}

Lakukan build dan pengujian di direktori checkout atau staging terpisah. Jangan pernah membangun ulang dependensi di bawah aplikasi yang sedang aktif berjalan. Pohon sumber harus bersih dan backend harus berisi `BUILD.json` yang valid.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Freezer menyalin seluruh ketergantungan runtime (*runtime dependency closure*) yang terpasang serta eksekusi Node saat ini ke dalam pohon direktori baru yang dimiliki oleh akun instans, menulis ulang tautan paket di dalam artefak, dan mencatat hash berkas ke dalam `RUNTIME.json`. Proses ini tidak menjalankan skrip instalasi, peningkatan paket, atau operasi jaringan. Argumen opsional `package=compiled-package-directory` memilih paket workspace yang dibangun secara eksplisit; versinya harus cocok dengan graf yang terpasang. Simpan artefak tersegel saat ini untuk rollback. Jika paket menyertakan Console, keluaran lengkapnya harus tersedia di `webapp/dist/index.html`; direktori `webapp` yang tidak lengkap akan ditolak. Paket headless tidak menyertakan direktori tersebut. Sertakan frontend sebelum menyegel daripada memodifikasi artefak yang sudah terpasang.

Gunakan eksekusi Node dan CLI milik artefak tersebut saat memulai rilis tersebut:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalasi permanen dan cold start {#permanent-installation-and-cold-start}

`backend upgrade` memasang rilis kandidat maupun rollback ke penyimpanan permanen instans sebelum melakukan drain pada backend. Setiap direktori dialamatkan menggunakan SHA-256 lengkapnya di bawah `$OMNITRON_HOME/runtime/releases/`. Penyalinan tidak pernah memindahkan atau menulis ulang rilis yang sedang berjalan. Eksekusi Node, backend, dan dependensi runtime yang disalin akan divalidasi ulang sebelum publikasi dan eksekusi; direktori yang sudah ada dengan isi berbeda akan ditolak.

Pemilih startup (*startup selector*) disimpan secara transaksional di `runtime/state.db`, menggunakan penyimpanan state daemon yang sudah ada dengan durabilitas SQLite penuh. Di dalamnya tercatat rilis saat ini, rilis sebelumnya, revisi pemilih, dan rilis peluncur (*launcher*) yang disematkan secara terpisah. Lease instalasi eksklusif mencegah proses upgrade atau pemilih berjalan bersamaan; lease dari installer yang mati dapat dipulihkan. Cold startup berbagi lease tersebut hingga daemon selesai diinisialisasi, sehingga menutup kondisi balapan (*race condition*) antara pemilihan versi dan berkas PID.

Setelah upgrade pertama berhasil, gunakan titik masuk (*entry point*) yang stabil:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Untuk `OMNITRON_HOME` yang berbeda, peluncur berada di direktori `runtime/bin` milik instans tersebut dan mempertahankan path instansnya. Peluncur mengikuti rilis yang dipilih dan menggunakan Node milik rilis tersebut. Jalur startup normal secara *detached* maupun *foreground* juga mematuhi pemilih. Artefak terpilih yang hilang, dimodifikasi, atau tidak kompatibel akan menghasilkan galat, tidak pernah melakukan *fallback* implisit ke checkout sumber.

Startup *foreground* melepaskan lease instalasi setelah inisialisasi sembari menjaga proses daemon tetap berjalan. Peluncur yang meneruskan eksekusi ke runtime terpilih akan menunggu proses tersebut dan mempertahankan status keluarnya (*exit status*). Kualifikasi CLI native mencakup startup *detached*, startup *foreground* yang terpasang, dan penerusan dari runtime lain, termasuk shutdown RPC serta pemanggilan berulang terhadap daemon yang sudah berjalan.

Untuk menyiapkan instalasi saat backend dan pemilik eksekusi (*execution owner*) dalam kondisi berhenti:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` hanya menyalin dan memverifikasi. `select` menolak backend atau pemilik yang sedang berjalan, aktivasi yang belum selesai, serta transisi migrasi yang tidak kompatibel. Gunakan `upgrade` untuk instalasi residen yang sedang berjalan. Memilih rilis tidak memutar ulang checkpoint serah terima lama: cold start normal membaca registri proyek dan konfigurasi saat ini. Pemilik yang masih aktif dengan aplikasi yang ada tetap memerlukan pemulihan tervalidasi, bukan rekonsiliasi saat startup.

Niat aktivasi bersifat tahan lama (*durable*) sebelum penghentian backend lama (*retirement*); pemilih baru melakukan commit setelah pemeriksaan kesiapan publik dan identitas aplikasi lulus. Jika koordinator mati atau publikasi gagal, aktivasi yang belum selesai akan memblokir cold startup. `backend recover` dapat memverifikasi dan mengonfirmasi penerus yang sudah siap tanpa meluncurkan pengendali kedua; jika tidak, perintah ini memulihkan rollback terverifikasi setelah membuktikan bahwa backend tidak ada dan inventaris pemilik tidak berubah. Diagnostik administratif dan pemulihan tetap dapat diakses melalui peluncur stabil selama kondisi ini. Setelah aktivasi berhasil, rilis manajemen yang teruji menjadi bootstrap pemulihan; kandidat yang gagal tidak dapat menggantikannya. Rollback lama berikutnya tetap mempertahankan rilis manajemen yang kapabel tersebut.

`execution/active-backend.json` tetap menjadi tanda terima diagnostik. Basis data instalasi berfungsi sebagai pemilih startup. Tidak ada penghapusan rilis otomatis: simpan rilis yang dipilih, rilis rollback, rilis peluncur, serta setiap artefak yang masih digunakan oleh pemilik atau aplikasi. Secara khusus, memasang backend permanen tidak memindahkan pemilik yang sudah berjalan dari artefak asalnya.

## Mengganti backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` memvalidasi artefak kandidat dan rollback tanpa melakukan drain permintaan. Aktivasi mengulang validasi sebelum penghentian. Berkas migrasi basis data yang berubah ditolak secara default. Ekspansi skema master yang kompatibel memerlukan rencana terpisah dan persis sebagaimana dijelaskan di bawah ini. Penggantian juga memeriksa jurnal migrasi yang ada melalui runner Kysera bersama milik Omnitron sebelum membuka ingress publik. Migrasi yang tertunda, berubah, atau tidak dikenal dan belum disetujui akan menolak kesiapan; pemeriksaan ini tidak pernah membuat riwayat atau menerapkan migrasi. Catatan lama tanpa checksum tetap secara eksplisit tidak terverifikasi oleh `omnitron migrate verify --daemon`. Menerapkan migrasi secara terpisah tidak melewati pemeriksaan kompatibilitas artefak.

Penggantian berlangsung melalui batasan-batasan berikut:

1. Tolak sesi SSH aktif, transfer berkas, pipeline, dan build rilis. Lakukan drain terhadap panggilan RPC yang sudah diterima, operasi properti, tugas Netron, dan rekonsiliasi infrastruktur hingga balasannya selesai.
2. Verifikasi dan pasang artefak kandidat/rollback; validasi identitas dan spesifikasi kontainer native. Rekam kepemilikan proyek, backoff percobaan ulang, konfigurasi pemantauan, dan identitas aplikasi dalam checkpoint privat.
3. Jeda polling metrik dan evaluasi peringatan (*alert*). Selesaikan pengumpulan sampel anak yang telah diminta dan simpan batch yang diterima. Tunggu pekerjaan peringatan yang sedang berjalan hingga tuntas. Setelah langkah-langkah ini berhasil, catat pemberian hak pengendali (*controller grant*) baru sebelum mengizinkan mutasi pertamanya. Pemilik memeriksa epoch pada setiap penulisan dan konfirmasi (*acknowledgement*).
4. Hentikan hanya layanan backend. Pemilik tetap menjalankan aplikasi dan menangkap log.
5. Jalankan kandidat dan adopsi infrastruktur yang ada. Buka RPC publik dan lanjutkan polling metrik setelah kandidat siap.
6. Verifikasi kesiapan publik, identitas pemilik, epoch, PID aplikasi, waktu mulai, dan jumlah restart. Baru setelah itu selesaikan penghentian backend lama.

**Jika serah terima mengalami timeout sebelum penghentian.** Backend yang sedang melayani akan melanjutkan polling.
Periksa `omnitron --json backend installation` untuk melihat aktivasi yang belum selesai dan
`omnitron --json status` untuk generasi pemilik dan aplikasi.
`omnitron --json metrics` menampilkan penulisan terakhir yang berhasil di-commit, sampel yang mengantre, dan
jumlah sampel yang dibuang dalam proses ini.

Backend yang sedang melayani yang dibangun dari `0f4b697b` atau turunannya melaporkan apa yang sedang
ditunggu pada batas waktu 30 detik. Misalnya, `child metric sampling` mengidentifikasi penarikan
yang masih tertunda, `metric storage flush` mengidentifikasi persistensi, dan
`writing the firing delivery receipt` mengidentifikasi penulisan basis data setelah peringatan
dikirim. `pendingSamples` dan `writing` menunjukkan antrean metrik pada saat itu.
Persistensi metrik dapat selesai sementara notifikasi masih dalam proses pengiriman.
Build yang lebih lama melaporkan satu timeout metrik yang sama untuk seluruh penantian tersebut.

Sebuah pool dapat mengganti pekerja setelah serah terima sesuai kebijakan daur ulang (*recycling*) normalnya. Bandingkan inventaris yang direkam saat transfer terlebih dahulu. Untuk perubahan PID berikutnya, cocokkan ID pekerja di log pemilik dengan alasan daur ulangnya (misalnya, `max_lifetime`) dan kode keluarnya (*exit code*).

Kandidat yang gagal dihentikan dan artefak sebelumnya dijalankan di bawah epoch baru. Rollback tidak menggunakan ulang hak (*grant*) lama. Kegagalan membuktikan identitas atau pemeliharaan inventaris akan menghentikan pemulihan otomatis daripada menebak proses mana yang harus dihentikan atau diluncurkan ulang.

Layanan yang gagal sebelum membuat kontainer dapat mentransfer status gagalnya ketika inspeksi Docker native memastikan bahwa kontainer tersebut tidak ada. Checkpoint mengikat ketiadaan tersebut secara terpisah dari layanan yang diinginkan dan galatnya; kandidat memverifikasinya kembali dan mempertahankan status kegagalan tersebut. Daemon Docker yang tidak tersedia bukanlah bukti ketiadaan. Kontainer yang sebelumnya teramati tetapi hilang, identitas/spesifikasi kontainer yang berubah, atau checkpoint lama tanpa bukti ini tetap menolak transfer. Serah terima tidak memperbaiki infrastruktur atau mengubah layanan yang gagal menjadi sehat.

### Verifikasi tanda terima mount sebelumnya {#historical-mounts}

Beberapa backend yang lebih lama mencatat mount sesuai urutan yang dikembalikan oleh Docker.
Selama serah terima, kandidat memeriksa setiap kontainer yang dipertahankan satu kali. Jika
perbandingan kanonik berbeda, kandidat dapat membandingkan keseluruhan
tanda terima sebelumnya dengan pengamatan yang sama dalam urutan aslinya.
Kandidat tidak dapat mencampur format perbandingan antarlayanan atau mencoba urutan alternatif.

Setelah cocok, monitor menggunakan perbandingan kanonik. Monitor menyimpan persetujuan
asli untuk pemulihan dan memeriksa sumber daya lagi saat kembali. Jika bukti yang diperlukan
hilang, serah terima berhenti. Berkas gateway yang berubah memerlukan
[pembaruan konfigurasi yang ditinjau](./releases.md#prepare-gateway) secara terpisah. Kontainer yang sedang berjalan
saja tidak dapat membuktikan konfigurasi mana yang dimuat oleh para pekerjanya.

## Pemulihan setelah backend crash {#recovery-after-a-backend-crash}

Backend residen yang tersegel memelihara jurnal pemulihan privat di samping soket pemilik, pada `execution/recovery.db`. Jurnal ini menggunakan kembali penyimpanan SQLite daemon dengan `synchronous=FULL`. Sebelum mengubah pencatatan kepemilikan, sistem membatalkan validitas sertifikat sebelumnya secara persisten; penulisan yang gagal akan menolak mutasi tersebut. Snapshot terakhir tetap tersedia secara privat untuk diagnosis, tetapi tidak pernah diterima sebagai sertifikat pemulihan yang berlaku saat ini.

Setiap lima detik, backend yang sedang tenang membaca pencatatan pemilik, registri proyek, dan infrastruktur tanpa mengosongkan ingress, memprovisikan kontainer, atau menjeda aplikasi. Backend ini hanya memublikasikan generasi yang stabil tanpa mutasi eksekusi atau operasi siklus hidup yang belum selesai. Sesi SSH yang aktif, transfer, pipeline, dan build akan mencegah sertifikasi. Snapshot yang tidak berubah tidak ditulis ulang. `execution.recovery` melaporkan `pending`, `ready`, atau `unavailable` beserta alasannya; operasi yang berstatus pending bukanlah kegagalan kesehatan aplikasi.

Jalankan `omnitron backend recover` tanpa checkpoint untuk memulihkan backend yang mengalami crash dari sertifikatnya saat ini. Perintah ini menolak controller yang masih hidup, aktivasi yang belum selesai, artefak terpilih yang belum terverifikasi atau berbeda, registri proyek yang diubah secara eksternal, grant pemilik/controller yang berubah, atau perbedaan apa pun dalam inventaris aplikasi yang tercatat. Adopsi infrastruktur memeriksa spesifikasi kontainer aktual sebelum kesiapan publik. Pemulihan memperoleh fenced grant baru dan menggunakan jalur penggantian tervalidasi yang sama seperti pembaruan terencana; proses ini tidak pernah memutar ulang startup aplikasi maupun migrasi.

Crash yang terjadi selama mutasi dapat membuat pemulihan tidak tersertifikasi. Inventaris proses yang berubah, termasuk restart aplikasi setelah sertifikat diterbitkan, juga memerlukan rekonsiliasi alih-alih adopsi otomatis. Gunakan alasan yang dilaporkan dan jurnal privat untuk menyelidiki masalah; jangan menghentikan pemilik yang masih hidup hanya agar pemeriksaan lolos. Jika proses pemulihan itu sendiri terhenti setelah menyiapkan grant-nya, instalasi runtime akan mencatat checkpoint handoff eksplisit untuk `omnitron backend recover /absolute/private/handoff-ID.json`.

Jurnal tersebut dengan sendirinya tidak memasang supervisor OS maupun menjamin pemulihan dari kegagalan pemilik atau host. Mode unmanaged tetap memerlukan operator atau controller eksternal untuk memanggil pemulihan setelah memastikan bahwa backend telah mati.

## Supervisi OS independen {#independent-os-supervision}

Dengan `executionHost.enabled`, `omnitron service install --prepare` menulis rencana yang dapat ditinjau di bawah `runtime/supervision-plan` tanpa menghentikan proses atau memuat layanan OS. Rencana tersebut berisi konfigurasi runtime privat dan kedua definisi layanan. Untuk backend yang masih hidup, persiapan memerlukan sertifikat pemulihannya saat ini dan mengambil lingkungan dari proses tersebut. Perintah ini menunggu hingga 15 detik untuk sertifikat yang tertunda, melepaskan lease instalasi di antara percobaan agar penerbit dapat melanjutkan prosesnya. Setiap percobaan mengulangi pemeriksaan admisi; sertifikat harus cocok dengan PID backend saat ini maupun runtime yang dipilih. Waktu tunggu yang habis akan melaporkan penolakan konkret dan tidak menerbitkan rencana parsial. Penantian ini tidak pernah menghentikan proses atau melewati validasi pemulihan. Instalasi mempertahankan lingkungan yang telah disiapkan sepanjang jeda tersebut alih-alih menggantinya dengan nilai dari shell yang menginstal. Owner aktif yang tidak dikelola tidak dapat mengubah kepemilikan layanan OS secara langsung di tempat: selesaikan penghentian awal yang terkontrol sebelum `omnitron service install`. Instalasi menolak backend atau owner yang sedang berjalan alih-alih menghentikannya secara implisit.

Rencana bawaan menyematkan kedua peran pada runtime yang dipilih. Untuk menyiapkan owner terinstal yang berbeda, gunakan `omnitron service install --prepare --owner-runtime <sha256>`. Pemverifikasi artefak biasa memeriksa byte tersegel, kompatibilitas native, dan kapabilitas eksekusinya terhadap backend yang dipilih. Rencana tersebut mencatat kedua hash dan merender masing-masing peran dari executable-nya sendiri; instalasi mensyaratkan hash owner, hash backend terpilih, dan cakupan layanan yang sama. Hal ini memungkinkan kombinasi pemulihan yang dikualifikasi secara eksplisit tanpa menyunting file layanan yang dihasilkan. Hal ini tidak menetapkan kompatibilitas aplikasi atau skema data: kualifikasikan hal-hal tersebut secara terpisah, termasuk batasan pemantauan sumber apa pun.

Setelah menghentikan instans, ulangi `omnitron service install --prepare` untuk meninjau owner terinstal yang berbeda atau backend yang baru dipilih. Persiapan memvalidasi struktur, instans, direktori eksekusi, cakupan layanan, dan identitas peran native dari rencana yang tersimpan. Proses ini menyalin lingkungan privat yang tersimpan secara persis, termasuk rahasianya, meskipun shell yang melakukan persiapan tidak memiliki variabel yang sesuai. Catatan tersimpan yang tidak valid akan ditolak; persiapan tidak menggantinya dengan nilai bawaan shell. Tinjau rencana baru sebelum menginstal. Instalasi tetap menolak pilihan owner atau backend yang berubah sampai persiapan eksplisit mencatat binding tersebut.

Persiapan dan instalasi berbagi kunci operasi runtime. Instalasi juga mensyaratkan job launchd sudah di-unload, atau unit systemd dalam keadaan tidak aktif tanpa job yang antre, serta memeriksa ulang bukti proses sebelum menulis file aktif. Hasil kueri OS yang tidak diketahui akan menolak instalasi. Untuk jendela pemeliharaan owner yang terencana, pertama-tama pastikan tersedianya sertifikat pemulihan yang siap, guardian yang siap tanpa operasi yang tertunda, dan pilihan runtime yang sudah menetap; sebuah sertifikat dapat menjadi siap sebelum handoff selesai.

Untuk jendela pemeliharaan owner, tinjau dan hentikan setiap stack aplikasi dengan `stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan mode yang sama dengan digest tinjauannya. Langkah ini mempertahankan database, cache, kontainer stack lainnya, kepemilikan, dan rilis terpilih sambil menonaktifkan pemulihan lanjut aplikasi secara tahan lama serta membatasi (fencing) dimulainya watcher/pemulihan. Konfirmasikan keluarnya proses dan setiap tanda terima per node sebelum mematikan layanan owner native. Jangan menggantinya dengan penghentian stack penuh ketika rencana mengharuskan infrastruktur tetap tersedia. Kontainer yang dipertahankan saja tidak membuktikan keamanan pemulihan aplikasi atau skema data; kualifikasikan rilis yang tepat dan pemulihan domain secara terpisah. Setelah owner baru diverifikasi, mulai rilis yang telah ditinjau secara eksplisit dan periksa kesehatannya. Restart backend atau owner tidak boleh membatalkan penghentian pemeliharaan secara diam-diam.

Owner berjalan di `dev.omnitron.owner` pada macOS atau `omnitron-owner.service` pada Linux. Layanan daemon yang ada menjalankan sebuah guardian, yang memiliki semua generasi backend. Layanan ini menggunakan fungsi penggantian dan pemulihan tersertifikasi yang sama seperti CLI. Pembaruan dan pemulihan CLI didelegasikan melalui soket Unix privatnya, sehingga penerus yang diluncurkan dari shell tidak dapat lolos dari supervisi OS. Identitas kontrol privat backend yang dipilih menentukan home instansnya sebelum pencarian supervisor; soket publik kustom tidak pernah dialihkan ke instans bawaan shell pemanggil. Pemulihan memperoleh instans dari checkpoint tervalidasi atau jurnal tersertifikasi dan memeriksa direktori eksekusinya. Guardian menolak pembaruan atau pemulihan milik instans lain. Tidak ada endpoint HTTP publik yang mengekspos soket ini.

Inspeksi kesehatan guardian secara berkala tidak merepresentasikan operasi operator. Satu perintah dapat mencadangkan admisi sementara inspeksi read-only tersebut selesai, maksimal selama sepuluh detik. Perintah kedua, pemulihan aktif, atau shutdown akan ditolak. Admisi mengulangi pemeriksaan isolasi sebelum memulai pekerjaan. Perintah yang melewati batas waktu tidak pernah dieksekusi di kemudian hari, dan `operationPending` mencakup perintah yang dicadangkan tersebut. Perbaikan ini berada di dalam guardian: mengganti backend saja tidak dapat memperbarui perilaku admisi guardian yang lebih lama.

Sebelum menerima owner terkelola, backend memverifikasi PID utama launchd/systemd native, induk guardian-nya, dan, pada Linux, cgroup owner/backend yang terpisah. Flag konfigurasi atau lingkungan saja tidak dapat menetapkan isolasi. Titik masuk layanan memverifikasi artefak yang disematkannya sebelum mengimpor runtime. Kandidat backend tetap berada di grup proses guardian; proses owner dan aplikasi tetap berada di layanannya masing-masing yang terpisah.

Jika backend mati, guardian memulihkannya hanya dari checkpoint tersertifikasi atau aktivasi terinterupsi yang tercatat. Jika guardian mati, OS merestartnya dan pemeriksaan kepemilikan yang sama berlaku. Percobaan ulang pemulihan menggunakan backoff terbatas dan mempertahankan alasannya ketika status tidak dapat dibuktikan. `omnitron service status` membaca diagnostik guardian bahkan saat backend tidak tersedia; `execution/supervisor.log`, `supervisor-state.json`, dan `backend-startup.log` privat menyediakan bukti dasarnya. Backend yang masih hidup tetapi tidak terverifikasi tidak pernah diduplikasi atau dimatikan secara otomatis.

Layanan owner sengaja tidak merestart setelah mengalami crash pada boot host yang sama. Beberapa aplikasi klasik menggunakan grup proses terpisah, sehingga owner baru tidak dapat berasumsi bahwa seluruh proses pendahulunya telah hilang. Tanda terima yang tahan lama membedakan shutdown yang bersih, boot host baru, dan kepemilikan yang tidak pasti. Rekonsiliasi proses-proses yang masih bertahan sebelum pemulihan owner; mengubah tanda terima saja bukanlah rekonsiliasi. `omnitron down` normal menghentikan layanan sekaligus aplikasi, dan `omnitron up` memulainya kembali. Restart OS khusus backend mempertahankan aplikasi ketika checkpoint tersertifikasi tersedia.

Untuk cakupan sistem, lakukan persiapan sebagai pemilik instans non-root dengan `omnitron service install --scope system --prepare`, lalu minta administrator menginstal file unit yang telah ditinjau pada path yang dilaporkan. Unit sistem menyebutkan akun tersebut secara eksplisit. Jangan menyiapkan runtime aplikasi sebagai root atau menyalin rahasia ke dalam direktif lingkungan unit. Catatan supervisi privat mempertahankan nilai lingkungan runtime yang diperlukan; definisi unit hanya membawa path instans.

### Memigrasikan node Linux yang sudah ada {#migrating-an-existing-linux-node}

Daemon yang terkopel memiliki proses aplikasinya sendiri. Transisi pertamanya ke layanan sistem independen memerlukan restart aplikasi yang terkontrol. Penggantian **backend** berikutnya mempertahankan owner, PID aplikasi, dan binding dependensi runtime. Mengganti owner itu sendiri tetap memerlukan jendela pemeliharaan.

Siapkan salinan tersegel menggunakan executable Node dan dependensi terinstal dari node tersebut. Sebelum menghentikan apa pun, validasi pembaca bootstrap aplikasi, kesehatan operasional, izin soket privat, identitas supervisor native, dan lingkungan tersimpannya. Simpan konfigurasi lama, definisi unit, registrasi proyek, dan cadangan SQLite online; siapkan unit owner/backend yang baru serta prosedur rollback konkret berdampingan dengan instalasi yang sedang berjalan.

Penggantian owner juga memerlukan pemeriksaan pemulihan aplikasi dingin di kedua arah. Jalankan admisi rilis biasa terhadap registrasi proyek aktual, input konfigurasi, dan arsip terpilih untuk kandidat maupun rollback. Handle peluncuran yang dipertahankan oleh aplikasi yang sedang berjalan tidak membuktikan bahwa owner baru dapat memuat rilisnya setelah input tersebut berubah. Pemeriksaan serah terima backend yang berhasil saja tidak mengkualifikasi pemulihan tersebut. Selesaikan penyimpangan deklarasi sebelum jendela pemeliharaan; jangan melewati verifikasi digest selama pemulihan.

Proses anak bootstrap dan pool menggunakan `cwd` yang dideklarasikan aplikasi, dengan fallback ke direktori proyeknya. File persisten seharusnya berada di sana atau di direktori data yang dikonfigurasi secara eksplisit, jangan pernah di dalam runtime owner tersegel. Validasi batasan ini dengan proses anak yang nyata; hash paket yang tidak berubah tidak membenarkan penulisan tak terduga ke pohon runtime yang terinstal.

Pertahankan akun instans, home, dan binding dependensi aplikasi yang sudah ada. Mengubah instalasi lama milik root ke akun lain adalah migrasi terpisah: hal itu dapat memengaruhi file aplikasi, kredensial, dan akses kontainer. Alur `service install --prepare` otomatis tetap mensyaratkan akun non-root untuk instalasi sistem baru. Migrasi yang ditinjau administrator atas instans milik root yang sudah ada harus mempertahankan identitas tersebut dan path kontrol privat secara eksplisit; migrasi tersebut tidak mengotorisasi daemon kedua atau soket bersama.

Selama jendela pemeliharaan yang disetujui, nonaktifkan pemantauan file, hentikan aplikasi secara terkendali, verifikasi bahwa prosesnya telah keluar, lalu pensiunkan daemon lama. Aktifkan eksekusi residen, pilih runtime tersegel, dan instal kedua layanan yang disupervisi secara independen. Mulai owner sebelum backend. Konfirmasikan inventaris aplikasi awal, kesehatan operasional, sertifikat pemulihan yang siap, cgroup native yang terpisah, dan pengiriman log yang tahan lama sebelum melanjutkan ke node lain.

Rencanakan startup proses dan kesiapan domain secara terpisah. Sebuah pemroses aliran data dapat berada dalam kondisi online sementara ia merekonstruksi jendela observasi yang lengkap; koneksi yang sehat atau PID yang berjalan bukanlah bukti bahwa keluarannya dapat digunakan. Tetapkan anggaran penerimaan dari kebutuhan data nyata beban kerja, latensi startup, dan irama pengambilan sampelnya. Sebagai contoh, jendela input lima menit mungkin memerlukan satu menit penuh tambahan pada batasnya. Batas waktu kesehatan umum empat menit akan memaksa rollback yang tidak perlu dan menciptakan celah kedua pada input tersebut.

Catat pemeriksaan tertunda terbaru, alasannya, dan waktu tunggu yang telah berlalu. Koneksi yang berhasil di kemudian waktu menggantikan kesalahan soket sebelumnya dalam diagnosis; jangan laporkan kesalahan usang tersebut ketika kesehatan domain adalah penghambat sebenarnya. Pertahankan hasil kesehatan asli dan tahan keluaran dependen sampai pemeriksaan tersebut lulus. Jangan pernah memalsukan kelengkapan, memutar ulang prakiraan yang terlewat, atau merestart kolektor yang sehat berulang kali untuk menghilangkan peringatan jendela data. Sertakan persyaratan kesiapan yang sama dalam verifikasi rollback. Jika pemulihan runtime telah berhasil tetapi kesiapan data masih tertunda, laporkan kedua status tersebut secara terpisah dan verifikasi pemulihan sebelum menutup catatan pemeliharaan.

Rollback memulihkan kepemilikan layanan, konfigurasi, dan runtime yang dipertahankan. Proses ini harus terlebih dahulu membuktikan bahwa owner baru beserta proses aplikasinya telah berhenti. Simpan log yang baru ditulis, pengakuan replikasi, dan data aplikasi: jangan menimpa semuanya dengan snapshot SQLite pra-transisi. Pertahankan runtime dan jurnal eksekusi dari transisi yang gagal untuk keperluan diagnosis.

Deployment aplikasi jarak jauh mengenali backend terkelola tersegel yang sudah menetap melalui runtime terpilih, induk guardian native, dan cgroup owner/backend yang terpisah. Pilihan yang usang atau proses yang tidak cocok akan ditolak. Alur kerja `fleet upgrade` yang terkopel menolak node yang disupervisi secara independen sebelum menghentikan atau mengikat ulang aplikasi apa pun. Gunakan `fleet rollout` untuk backend terkelola jarak jauh yang terdaftar dan `backend upgrade <sealed-runtime>/packages/0/dist` untuk supervisor lokal. Pertahankan bundel framework yang masih dirujuk oleh aplikasi.

## Metadata checksum pada migrasi yang sudah ada {#checksum-metadata-on-existing-migrations}

Menambahkan checksum yang dideklarasikan ke migrasi prosedural yang sudah ada tidak mengubah operasi skemanya. Pemeriksaan kompatibilitas bersama yang digunakan oleh pemilihan dingin (*cold selection*) dan penggantian backend hanya menerima perubahan ini jika seluruh file dan folder migrasi tidak berubah serta sintaks registri yang dapat dieksekusi identik setelah properti checksum literal tersebut dihapus. Nama, urutan, binding `up`/`down` yang diimpor, dan referensi migrasi SQL harus tetap tidak berubah. Entri dinamis, isi yang berubah, hook, pernyataan tambahan, dan penggantian checksum yang sudah dideklarasikan ditolak. Inspeksi mem-parsing registri tanpa mengimpornya atau mengeksekusi kode migrasi.

Guardian versi lama masih membandingkan keseluruhan registri byte demi byte. CLI kandidat menjelaskan batasan ini sebelum melakukan *drain* apa pun. Gunakan [transisi guardian yang ada](#updating-the-guardian) untuk memasang guardian dengan `migrationChecksumMetadata: 1`, sambil mempertahankan backend yang dipilih, pemilik eksekusi, dan proses aplikasi. Kemudian ulangi `backend upgrade --check` dan transisi backend yang telah ditinjau. Langkah ini tidak memerlukan penggantian pemilik; perubahan kapabilitas pemilik lainnya tetap menjadi operasi pemeliharaan terpisah.

Tidak ada baris riwayat migrasi yang ditulis ulang atau diadopsi oleh pemeriksaan kompatibilitas ini. Checksum null historis tetap tidak diketahui, termasuk waktu eksekusi aslinya. Rollback ke registri yang lebih lama dapat menghapus deklarasi checksum, tetapi tidak pernah menghapus checksum yang sudah tercatat dari basis data. Runtime yang lebih lama tersebut mungkin tidak dapat memverifikasi deklarasi tersebut; hal itu tidak boleh dilaporkan sebagai bukti integritas baru. Perubahan SQL/skema tetap memerlukan rencana skema terpisah di bawah ini.

## Ekspansi skema yang kompatibel {#compatible-schema-expansion}

Perubahan skema dan penggantian backend adalah operasi yang terpisah. `omnitron backend schema prepare` membaca basis data master yang sedang berjalan dan menyimpan rencana privat; `omnitron backend schema apply` menerapkan atau melanjutkan rencana tersebut di bawah *advisory lock* Kysera yang sama seperti migrasi Omnitron normal.

Jika peluncur (*launcher*) yang aktif berasal dari versi sebelum perintah ini ada, panggil kandidat terverifikasi secara langsung: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Memasang artifak saja tidak memilihnya atau memperbarui peluncur yang sedang berjalan. Setelah aktivasi backend berhasil, peluncur stabil akan menggunakan rilis yang dipilih.

Sebelum mempersiapkan, aktifkan jembatan kompatibilitas (*compatibility bridge*) yang mendukung protokol ekspansi skema 1 sambil mempertahankan registri migrasi yang ada. Untuk layanan independen, perbarui guardian ke rilis yang memahami rencana skema. Kedua langkah ini mempertahankan pemilik eksekusi dan proses aplikasi. Backend lawas tanpa protokol kompatibilitas akan ditolak.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Persiapan memasang kandidat tersegel tanpa memilih atau menjalankannya sebagai backend. Mulai Omnitron 0.4.13, tahap ini menggunakan peninjauan kepemilikan baru yang sama seperti serah terima backend: cadangan (*backup*) yang diketahui dan dimiliki secara lokal dapat terus berjalan saat basis data diinspeksi. Peninjauan ini tidak membatalkan cadangan maupun mensertifikasi pemulihan. Penerapan skema tetap memerlukan sertifikat pemulihan idle terkini; tidak ada DDL yang diotorisasi hanya oleh persiapan. Rencana tersebut mengidentifikasi kedua hash runtime lengkap, instans, basis data PostgreSQL aktual dan identitas skema, isi migrasi yang tidak berubah, registri berurutan, checksum baru yang persis, riwayat saat ini, dan pemilik yang dipertahankan. Rencana ini tidak berisi kata sandi basis data. Hanya migrasi yang secara eksplisit dideklarasikan sebagai ekspansi yang kompatibel ke belakang dalam kebijakan kandidat yang telah ditinjau yang memenuhi syarat. Nama file baru saja tidak cukup. Kebijakan 0.4.13 yang dipublikasikan mencakup hasil tanda terima replikasi, riwayat metrik, *lease* klaster, dan catatan admisi *pipeline* yang dapat bernilai null. Setiap kandidat mendeklarasikan ekspansi yang didukungnya dalam `schema-expansion-policy.ts`. Rollback runtime tetap mempertahankan kolom aditif beserta datanya. Rollback tidak boleh menjalankan migrasi down yang destruktif untuk menghapus permintaan yang telah ditinjau atau riwayat pemulihan. Kualifikasikan runtime rollback yang dipertahankan terhadap skema yang diperluas dan proyeksi DTO publiknya.

Penerapan memverifikasi kembali instans aktif dan pilihan yang ada. Operasi ini menerbitkan tanda terima kompatibilitas yang tepat secara tahan lama (*durable*) **sebelum** mengeksekusi DDL, lalu memeriksa riwayat kembali pada koneksi terkunci Kysera. Perolehan kunci basis data dibatasi hingga lima detik per kunci dan pernyataan individual hingga enam puluh detik; basis data yang terblokir menghasilkan kesalahan, bukan penantian skema tanpa batas. Interupsi koordinator dapat meninggalkan rencana yang sudah disetujui: jalankan ulang perintah `apply` yang sama. Penambahan yang sudah di-commit dikenali melalui checksum yang tercatat dan tidak dijalankan ulang. Perubahan riwayat yang tidak terkait, *drift*, definisi yang hilang, atau basis data yang berbeda akan menghentikan operasi.

Jurnal daemon kini menyimpan checksum konten baru melalui kolom checksum Kysera yang dapat bernilai null. Nama yang ada, stempel waktu (*timestamp*), dan checksum lawas yang tidak diketahui tetap tidak berubah; hal ini tidak membuktikan keabsahan sumber lama secara retroaktif. Inspeksi baca-saja tidak pernah membuat kolom tersebut. Selama penyiapan migrasi, Kysera menambahkannya sambil memegang kunci yang sudah ada. Jurnal yang terpasang dan identitas kunci tetap dipertahankan.

Runtime kompatibilitas menerima riwayat migrasi masa depan hanya jika tanda terima privat cocok dengan artifak imutabel miliknya sendiri, isi migrasi asli, identitas basis data, dan setiap checksum masa depan yang teramati. Hal ini juga mendukung restart dingin (*cold restart*) setelah migrasi di-commit tetapi koordinator mati sebelum menandai rencana selesai. Baris masa depan yang tidak diketahui atau tanpa checksum ditolak. Runtime kompatibilitas tidak dapat melakukan rollback terhadap migrasi yang bukan miliknya.

Pada build yang berisi `d52ccdde`, peringatan **Linux storage degraded** menambahkan migrasi PostgreSQL `018_host_storage_alert` pada master dan migrasi `002_host_storage_alert` pada node SQLite. Sebelum ekspansi, jalankan backend yang kompatibel yang dapat membedakan peringatan yang dihasilkan secara lokal dari peristiwa yang diterima dari node terautentikasi. Omnitron memverifikasi penulis yang dipertahankan dan isi migrasi yang persis. Peristiwa sebelumnya yang asalnya tidak dapat dipastikan tetap berada di riwayat sebagai belum terverifikasi. Master mengikat skema baru ke kedua runtime tersegel dalam tanda terima lokalnya. Node SQLite menerapkan migrasinya saat startup dan dapat kembali ke backend yang kompatibel tersebut dengan riwayat lokalnya tetap utuh. [Diagnostik penyimpanan host](./diagnostics.md#host-storage-health)

Untuk kembali ke jembatan yang dipertahankan, gunakan `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Skema tetap diperluas. Baik peningkatan maupun rollback memvalidasi ulang rencana yang diterapkan dan basis data; `--schema-plan` bukan merupakan penimpaan kompatibilitas umum. Simpan rencana, tanda terima, indeks tanda terima, dan kedua rilis tersegel tersebut selama rollback masih diperlukan.

Mulai Omnitron 0.4.13, instans terkelola yang berhenti dapat memilih runtime yang terpasang menggunakan bukti penerapan yang sama:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Basis data diinspeksi melalui lingkungan terkelola privat. Biner rollback asli tetap disematkan (*pinned*); kandidat yang diperbaiki harus mempertahankan seluruh pohon migrasi master dan node milik target. Persetujuan yang dipublikasikan, identitas basis data, urutan registri, checksum, dan riwayat divalidasi ulang. Inspeksi menggunakan sesi PostgreSQL baca-saja. Tidak ada DDL atau persetujuan baru yang tersirat. Persyaratan layanan berhenti normal dan peninjauan infrastruktur tetap berlaku. Format tersimpan lainnya, seperti cadangan tidak dikenal yang telah ditinjau, dapat secara independen melarang backend yang lebih lama meskipun skema SQL-nya kompatibel.

Setelah rollback tingkat aplikasi, skema aditif mungkin sudah di-commit. Untuk kandidat yang diperbaiki dengan **definisi migrasi yang identik**, siapkan ikatan (*binding*) baru dari rencana yang dipertahankan dan sudah diterapkan:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Persiapan memverifikasi runtime tersegel asli, identitas basis data, urutan registri, isi migrasi, checksum, dan riwayat eksekusi lengkap. Tahap ini mempertahankan garis dasar (*baseline*) asli; checksum lawas yang tidak diketahui tetap tidak diketahui. Penerapan ikatan baru mengambil kunci migrasi yang sama dan tidak melakukan DDL apa pun ketika ekspansi yang ditinjau sudah selesai. Rencana yang belum selesai harus dilanjutkan terlebih dahulu; migrasi baru, riwayat yang berubah, atau runtime rollback asing akan ditolak. Rencana dan tanda terima asli tetap tersedia untuk audit dan rollback.

Alur kerja ini saat ini mencakup ekspansi PostgreSQL master. Transisi SQLite node lokal, perubahan skema destruktif, perubahan urutan, dan penyuntingan isi migrasi yang sudah diterapkan memerlukan peluncuran (*rollout*) terpisah. Tidak ada endpoint Console publik yang dapat mengeksekusi rencana skema atau artifak lokal.

## Memperbarui guardian {#updating-the-guardian}

`omnitron backend guardian` mengelola guardian secara independen dari pemilihan backend dan execution owner. Untuk layanan pengguna yang didukung serta layanan sistem Linux milik root yang memenuhi syarat, `omnitron backend guardian prepare` menyimpan sebuah rencana dan `omnitron backend guardian apply` menerapkannya atau melanjutkannya:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Berikan root runtime yang tersegel ke `guardian prepare`, bukan subdirektori
`packages/0/dist`-nya. Direktori terkompilasi tersebut adalah input untuk
`backend upgrade`; penginstal guardian me-resolve berkasnya sendiri dari
manifes runtime. Rollback yang telah ditinjau menggunakan artefak yang
tercatat untuk masing-masing peran ketika rilis-rilis ini berbeda.

Gunakan runtime manajemen yang menyediakan `--check`. Opsi ini membaca rencana
yang telah disiapkan dan memeriksa ulang backend yang dipilih, owner,
inventaris, operasi yang tertunda, unit native, serta batas penghentian Linux
tanpa memulai transisi. Tinjau `phase: prepared` dan `checked: true` sebelum
memberikan persetujuan. Rencana yang telah selesai mengembalikan tanda terima
sebelumnya dengan `checked: false`, yang bukan merupakan pemeriksaan kesiapan
baru. Penerapan (`apply`) melakukan pemeriksaan kembali di bawah sewa (lease)
instalasi.

Setelah meninjau bukti saat ini, terapkan rencana yang sama secara terpisah.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jika peluncur yang terpasang lebih lama daripada perintah-perintah ini, jalankan executable `node` milik kandidat dan `packages/0/dist/cli/omnitron.js` secara langsung. Persiapan memverifikasi dan memasang runtime manajemen yang tersegel, mencatat berkas unit yang dimuat serta identitas owner/aplikasi saat ini, dan menyimpan rencana privat. Langkah ini tidak menghentikan layanan. Catatan tersebut berisi konfigurasi supervisi asli dan unit untuk pemulihan; jangan publikasikan isinya.

Backend yang sedang melayani menyediakan jalur soket publiknya melalui layanan
kontrol privat yang terautentikasi. Membaca konfigurasi ini tidak memerlukan
sertifikat pemulihan. Dengan `backupHandoffProtocol: 1`, rencana juga mencatat
secara persis percobaan pencadangan milik lokal yang dapat dibatalkan oleh
transisi. Persiapan dan `--check` hanya menginspeksi operasi-operasi ini.
Pemulihan (restore), hasil yang tidak diketahui, dan operasi tanpa kepemilikan
lokal yang terkonfirmasi tetap menjadi pemblokir.

Tahap apply meneruskan referensi yang telah ditinjau ke handoff backend biasa.
Percobaan yang sudah selesai akan diamati tanpa pemutaran ulang (replay);
percobaan aktif yang baru atau berubah memerlukan rencana baru. Setelah
mengosongkan pencadangan yang disetujui, backend memperoleh checkpoint ketatnya
dan mencatat niat aktivasi. Barulah setelah itu Omnitron menghentikan job OS
native milik guardian, mengganti unit serta konfigurasi privatnya, dan memulai
guardian baru. Rilis backend yang ada dipulihkan dengan epoch pengontrol baru.
Proses owner dan aplikasi tetap berada di job terpisahnya. Permintaan CLI dan
Console berhenti sejenak sementara kontrol backend dipulihkan.

Jika balasan persiapan hilang, rencana tetap berstatus `preparing`. Melanjutkan
rencana yang sama harus mengamati tiket pengontrol aslinya; sistem tidak pernah
mengulang persiapan yang belum diakui atau menyimpulkan keberhasilan dari
balasan yang hilang.

Sebuah pool dapat mendaur ulang worker sementara rencana menunggu peninjauan.
Jika pemeriksaan read-only menolak inventaris yang berubah sebelum penghentian,
siapkan rencana baru dan tinjau bukti PID dan inventaris barunya. Simpan tanda
terima lama. Perubahan setelah transisi dimulai memerlukan inspeksi terhadap
fase dan checkpoint aslinya.

Rencana ini dapat dilanjutkan kembali: jalankan perintah `apply` yang sama setelah interupsi koordinator. Perintah tersebut menolak unit yang berubah, owner yang berbeda, inventaris aplikasi yang berubah, atau aktivasi yang berkonflik. Rencana yang telah selesai mengembalikan tanda terima aslinya tanpa memulai proses lain; gunakan `omnitron backend status` untuk melihat status saat ini. Untuk kembali ke guardian sebelumnya, siapkan rencana baru untuk runtime tersegelnya yang disimpan. Tidak ada migrasi basis data yang dilakukan, dan pemeriksaan kompatibilitas kandidat backend tetap berlaku.

Penggantian guardian mendukung layanan pengguna launchd/systemd dan layanan
sistem Linux milik root dengan unit yang dimuat dan dapat dihentikan secara
independen. Untuk cakupan sistem, persiapan memeriksa unit yang terpasang,
executable-nya, propagasi penghentian, hook, dan drop-in. Tahap apply memeriksa
ulang properti-properti ini dan mempertahankan akun, environment, serta
direktori kerja unit tersebut. Siapkan dan tinjau rencana guardian terpisah
untuk instalasi yang lebih lama daripada handoff fleet berpagar. Memperbarui
runtime execution owner tetap memerlukan jendela pemeliharaan aplikasi.

Di Linux, keseluruhan cgroup guardian hanya boleh berisi guardian dan backend
yang tercatat, tanpa turunan yang terisi. Penolakan melaporkan grup relatif
serta PID yang diharapkan/diamati secara terpisah dari status grup yang membeku
atau ambigu. Inspeksi kesehatan dapat secara singkat memulai proses lain di
grup root. Selama persiapan, Omnitron dapat menunggu hingga 1,5 detik di antara
inspeksi penuh ketika kedua proses asli hadir. Sistem memverifikasi masa hidup
proses yang sama dan menerima rencana hanya setelah proses tambahan tersebut
keluar. Jika penolakan berlanjut, periksa PID yang dilaporkan. Proses yang
hilang, turunan yang terisi, atau status grup yang ambigu membuat inspeksi
gagal. Peninjauan dan apply langsung memeriksa cakupan saat ini, termasuk
pemeriksaan sebelum menghentikan unit.

Kernel mendefinisikan `cgroup.procs` sebagai himpunan proses tak berurutan dan
dapat mengulang PID selama pembacaan. Pembaca menormalkan pengurutan dan entri
berulang sambil tetap mempertahankan penolakan ketat terhadap proses tambahan
atau yang hilang. Masa hidup proses, identitas executable, dan keanggotaan
cgroup diperiksa secara independen dua kali; normalisasi tidak menghapuskan
pemeriksaan tersebut. Lihat [antarmuka cgroup v2 Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Pemantau checkpoint pemulihan mencoba ulang snapshot yang sibuk satu kali
setelah 250 ms. Hal ini menghindari pengambilan sampel berulang kali pada
pengosongan metrik singkat di fase yang sama dari periode lima detik bersama.
Owner yang sibuk tidak pernah disertifikasi: generasi pengontrol, operasi yang
sedang berjalan, dan revisi kepemilikan harus tetap sesuai. Status yang
terus-menerus sibuk tetap `pending`, dan menghentikan pemantau akan
membatalkan percobaan ulang yang dijadwalkan.

## Batas penghentian owner {#owner-shutdown-boundaries}

Pembaruan owner adalah operasi pemeliharaan yang terpisah dari handoff
backend. Kosongkan aplikasi melalui layanan kontrol owner privat, verifikasi
bahwa PID-nya telah keluar, minta penghentian owner secara halus (graceful),
dan tunggu tanda terima bersih yang persisten sebelum membongkar atau mengganti
layanan native. Batas waktu yang habis berarti transisi gagal; jangan mulai
owner kedua atau lanjut ke host berikutnya.

Unit owner systemd yang baru menggunakan `SendSIGKILL=no` sambil tetap
mempertahankan cgroup-nya dan `Restart=no`. Batas waktu penghentian yang habis
meninggalkan proses yang belum terselesaikan untuk pemulihan eksplisit; hal ini
tidak mengizinkan penghentian paksa (forced kill). Unit yang sudah terpasang
sebelumnya mempertahankan pengaturan lamanya hingga pembaruan unit yang
ditinjau. launchd mempertahankan batas waktu OS yang terbatas: selesaikan
penghentian halus privat sebelum membongkar job-nya, alih-alih menetapkan batas
waktu penghentian sistem yang tak terbatas.

Owner mencatat tahap-tahap penghentian (`watchers`, `applications`, `processes`,
`state`, `logs`, `rpc`, `storage`, `complete`). Kesalahan saat menghentikan
aplikasi tidak melewatkan upaya terminasi akhir pada pengelola proses. Setiap
penghentian aplikasi, pengosongan pengelola, terminasi, atau langkah persistensi
yang gagal akan mencegah terbentuknya tanda terima bersih; pemanggilan
penghentian berulang tetap mempertahankan hasil gagal tersebut. Masa hidup PID
native dan grup proses yang kosong tetap harus diverifikasi secara independen.
`stopAll` aplikasi publik membiarkan pengelola tetap dapat digunakan; hanya
owner/lifecycle yang melakukan penghentian terminalnya. Simpan tanda terima
yang tidak bersih dan jurnal native. Pemulihan memerlukan bukti tentang masa
hidup owner yang tercatat, inventaris aplikasi yang dihentikan, dan grup proses
OS yang kosong; mengubah tanda terima saja tidak pernah menjadi bukti. Simpan
bukti tersebut dan tanda terima asli saat mencatat rekonsiliasi eksplisit.

Rekonsiliasi crash eksplisit mendukung launchd di macOS dan layanan sistem
systemd di Linux. CLI menyegel observasi native sebelum pengosongan yang
disetujui secara terpisah, lalu memverifikasinya lagi sebelum menerbitkan
pengakuan sekali pakai. Persiapan mensyaratkan semua identitas owner sebelumnya
yang tercatat terbukti telah tiada dan tidak ada soket owner yang aktif.
Backend/guardian yang masih bertahan dan soketnya tetap berada dalam
inventaris tersegel; keduanya tidak menghalangi persiapan rencana yang dapat
ditinjau. Keduanya harus dihentikan, bersama semua proses aplikasi dan soket
yang tercatat, sebelum pengakuan diterbitkan. Persiapan tidak pernah
mengizinkan pengosongan atau memulai owner baru. Owner pengganti memeriksa
bukti yang sama di bawah kunci kernel deskriptor terwariskan (`lockf` di macOS,
`flock` di Linux). Keluarnya helper membiarkan kunci tetap dipegang oleh Node;
matinya proses melepaskannya tanpa penghapusan berkas kunci basi. Tanda terima
tidak bersih yang asli tetap utuh, dan catatan konsumsi yang persisten
mencegah pemutaran ulang lintas publikasi pengakuan yang terputus.

Bukti macOS mengikat domain launchd dan UUID sesi-boot, identitas kelahiran PID,
turunan yang diamati, grup proses yang dipertahankan, dan soket Unix direktori
eksekusi. Ini mencakup worker non-Node. Pagar host dan masa hidup proses
berbagi `kern.bootsessionuuid` yang stabil; perubahan teks `kern.boottime` lama
tidak pernah menjadi bukti reboot. Tanda terima lama yang kotor dipertahankan
dan dapat diikat ke UUID saat ini hanya melalui rekonsiliasi tersegel yang
eksplisit. Tanda terima penghentian lama yang bersih tetap berlaku untuk
startup biasa; perakitan log mempertahankan penulis lama yang masih aktif dan
tidak dapat dibandingkan. Kelahiran proses dikumpulkan dalam UTC melalui satu
kontrak identitas bersama untuk pemulihan log, bukti owner native, dan
koordinasi peluncuran. Identitas waktu lokal lama tetap ambigu selama PID-nya
masih hidup; mengubah zona waktu pengamat tidak dapat membuktikan matinya proses
atau melepaskan pagar pembaruan. Rencana pemulihan macOS baru menggunakan
protokol 2, sehingga alat pemulihan yang lebih lama menolaknya alih-alih salah
menafsirkan identitas UTC. Gunakan alat pemulihan dan owner saat ini untuk
rencana semacam itu; owner lama memerlukan prosedur pemulihan kompatibel yang
ditinjau secara terpisah. Jurnal peluncuran mempertahankan bidang kelahiran lama
bernilai null di samping masa hidup kanonik sehingga backend yang lebih lama
secara konservatif mempertahankan penulis yang masih aktif selama rollback.
Tidak seperti cgroup Linux, grup proses tidak dapat mengungkapkan proses tak
tercatat yang melepaskan diri dan berpindah induk sebelum observasi. Sediakan
kohort tercatat yang lengkap dan audit pengosongan secara independen; observasi
native yang tidak lengkap menolak pemulihan. Pemulihan tidak pernah mengirim
sinyal ke proses atau mengadopsi handle-nya. Lihat
[prosedur pemulihan CLI](./cli.md#recover-after-an-execution-owner-crash).

## Mengubah perutean log owner {#changing-owner-log-routing}

Unit launchd yang dihasilkan oleh Omnitron saat ini mempertahankan stdout
terstruktur bersama stderr; systemd menggunakan jurnal native. Lihat
[jurnal owner dan supervisor](./observability.md#owner-and-supervisor-journals)
untuk jalur dan batas retensi. Unit launchd yang dibuat sebelumnya mungkin
masih berisi `StandardOutPath=/dev/null`.

Untuk koreksi khusus pencatatan log, pertahankan runtime owner, executable
Node, argumen, environment, dan kebijakan restart yang persis sama. Cadangkan
unit yang terpasang dan ubah hanya tujuan stdout-nya. Siapkan rollback sebelum
membongkar job: mengubah plist di disk saja tidak memperbaiki stdout owner
yang sedang berjalan. Hentikan backend dan owner secara halus, verifikasi
tanda terima penghentian owner yang bersih, muat ulang job yang telah
dikoreksi, lalu pulihkan backend dan inventaris aplikasi yang persis sama.
Pastikan catatan JSON baru dan stderr mencapai tujuan. Jika startup atau
kesehatan aplikasi gagal, hentikan job kandidat secara halus dan muat ulang
unit yang disimpan dengan runtime tersemat yang sama. Pertahankan basis data
dan data eksperimen; jangan pulihkan snapshot basis data lama di atas penulisan
baru. Penghentian owner yang tidak pasti memerlukan rekonsiliasi, bukan owner
kedua secara otomatis.

## Klien RPC berumur panjang {#long-lived-rpc-clients}

Backend juga terhubung kembali ke pemilik eksekusi residen setelah soket privat terputus. Setiap koneksi memeriksa ulang kepemilikan dan izin soket, lalu memverifikasi identitas pemilik sebelum mengirimkan kursor peristiwa yang dipertahankan, konfirmasi (*acknowledgment*), atau mutasi. Pemilik yang berbeda tidak pernah diadopsi secara otomatis. Polling observasi menggunakan transportnya sendiri dengan batas waktu permintaan empat detik; permintaan pemantauan yang lambat tidak dapat menumpuk polling yang terbengkalai atau mengganggu operasi aplikasi yang berjalan lama. Kegagalan konfirmasi memunculkan diagnostik terpisah dari kegagalan observasi. Keduanya terselesaikan setelah operasi terkait berhasil.

Permintaan observasi yang berlangsung bersamaan berbagi operasi tertunda yang sama. Mengaktifkan pemutaran ulang (*replay*) akan menunggu operasi tersebut, termasuk persistensi dan konfirmasi, alih-alih kembali lebih awal hanya karena polling berkala sudah berjalan. Penulisan atau konfirmasi yang gagal tetap meninggalkan rekaman di jurnal pemilik dan memunculkan diagnostik pengiriman; selesainya suatu observasi saja bukanlah bukti pengiriman yang tahan lama (*durable*).

Klien yang dikembalikan oleh `createDaemonClient()` dan klien TCP armada terhubung kembali pada panggilan berikutnya setelah backend terputus. Handle layanan yang diperoleh melalui `client.service(name)` tetap dapat digunakan: setiap panggilan me-resolve layanan terhadap koneksi saat ini. Netron tetap memegang kendali atas penemuan (*discovery*), serialisasi, properti jarak jauh, dan transport aliran (*stream*).

Panggilan `Netron.connect(address)` yang berulang atau bersamaan berbagi satu peer persisten pada instans tersebut. Penggantian eksplisit membatalkan penyambungan ulang terjadwal yang sudah usang. Prinsipal yang terpisah atau koneksi yang dimiliki secara independen memerlukan instans Netron terpisah dengan ID unik.

Handshake transport biner memiliki masa berlaku terbatas. Pemutusan koneksi langsung menolak koneksi yang belum selesai; menghentikan Netron akan membatalkan handshake yang tertunda dan timer penyambungan ulang. Pemutusan yang datang terlambat dari koneksi sebelumnya tidak dapat menghapus peer pengganti dengan identitas yang sama.

Pemanggilan yang sudah terkirim saat koneksi gagal langsung ditolak dengan `TransportLostError`, termasuk `pendingPacketId`-nya. Ini merupakan hasil yang tidak diketahui, bukan batas waktu permintaan (*timeout*). **Pemanggilan ini tidak pernah diputar ulang secara otomatis:** respons yang hilang tidak membuktikan bahwa suatu mutasi tidak di-commit. Periksa ID operasi atau status saat ini sebelum memutuskan apakah akan mengirim ulang. Aliran langsung (*live stream*) dan referensi yang dimiliki oleh koneksi lama harus dibuka ulang oleh konsumennya.

Selama serah terima yang teratur, permintaan dan tugas baru menerima penolakan `SHUTTING_DOWN` secara eksplisit sementara pekerjaan yang sudah diterima diselesaikan. Pemutusan paksa tetap dapat membuat balasan tidak tersedia. Pengiriman log dan metrik yang dipersistensikan merupakan protokol terpisah: jurnal/outbox mempertahankan ID asli hingga commit basis data dikonfirmasi, sehingga konfirmasi yang hilang dapat diputar ulang dengan aman. Lihat [pengambilan, persistensi, dan pemutaran ulang](./observability.md#capture-persistence-and-replay). Panggilan RPC generik, aliran langsung, dan penangan peristiwa (*event handler*) sembarang tidak memperoleh pengiriman tahan lama dari penyambungan ulang transport.

Perbarui konsumen yang berjalan lama ke klien ini sebelum mengandalkan penggantian backend. Memperbarui backend tidak dapat menggantikan kode klien yang sudah dimuat di proses lain; konsumen lama yang mempertahankan proksi layanan mentah memerlukan restart terkontrol terpisah dengan dependensi yang telah diperbarui. Sematkan (*pin*) dependensi tersebut secara independen dari backend, terutama untuk aplikasi dengan pemeriksaan integritas runtime yang terdaftar.

## Pemeriksaan soket berumur pendek {#short-lived-socket-probes}

Titan PM memeriksa berkas soket Unix lama sebelum mempertimbangkan penghapusan. Koneksi yang aktif tetap terbuka hingga sapaan server pertama, EOF, atau batas waktu 250 ms; hanya `ECONNREFUSED` eksplisit pada jalur lama yang tidak memiliki pemilik yang mengizinkan penghapusan. Hal ini mencegah penutupan seketika sebelum aplikasi yang dipertahankan sempat mengirimkan sapaannya saat startup backend.

Netron juga membatalkan sapaan yang belum terkirim saat koneksi ditutup dan mengamati hasil penulisannya. Penutupan pra-handshake yang wajar dicatat sebagai peristiwa debug; kegagalan penulisan pada koneksi terbuka merupakan galat dengan `connectionId`, transport, dan `phase: handshake`. Jangan menekan semua galat penulisan transport: RPC aplikasi yang gagal memerlukan penilaian pengirimannya sendiri.

## Operasi yang terputus {#interrupted-operation}

Periksa galat dari perintah asli dan direktori eksekusi privat sebelum mengambil tindakan. Jangan pernah mencetak atau memublikasikan isi checkpoint: isinya mencakup konfigurasi yang telah di-resolve dan variabel lingkungan.

| Status | Tindakan |
| --- | --- |
| Disiapkan (*prepared*), backend asli belum berhenti | `omnitron backend abort /absolute/private/handoff-ID.json` melanjutkannya |
| Backend berhenti atau kandidat gagal; tidak ada backend yang hidup | `omnitron backend recover /absolute/private/handoff-ID.json` memulihkan artefak sebelumnya dengan epoch baru |
| Penerus sudah siap, tetapi publikasi pemilihan terputus | `backend recover` memvalidasi artefak, pemilik, epoch, dan inventarisnya, lalu mengonfirmasi proses yang sudah ada tersebut |
| Penanda backend milik proses aktif yang tidak terkait atau milik backend asli yang aktif | Pemulihan menolak pengambilalihan; periksa proses tersebut atau batalkan persiapan yang belum berhenti |
| Pemilik mati, inventaris berubah, atau checkpoint usang | Pemulihan otomatis ditolak; rekonsiliasi status aplikasi yang sebenarnya sebelum merencanakan pemeliharaan |
| Commit jurnal tidak pasti | Pemulihan membaca izin tahan lama (*durable grant*) sebelum menyiapkan epoch lain |

Checkpoint pemulihan menggambarkan penggantian tertentu, bukan cadangan status proyek yang diperbarui terus-menerus. Checkpoint tersebut tidak boleh diputar ulang setelah terjadi perubahan konfigurasi atau aplikasi yang tidak terkait.

## Diagnostik dan akses {#diagnostics-and-access}

`omnitron status --json` menyertakan `execution`; `omnitron backend status --json` melaporkan PID/identitas pemilik, epoch pengendali, fase, usia observasi, dan penghambat (*blocker*). Koneksi pemilik yang hilang membuat status aplikasi tidak diketahui. Backend tidak menyimpulkan bahwa aplikasi berhenti hanya dari kegagalan saluran kontrol. `execution.connection` melaporkan `connected`, `unavailable`, atau `owner-changed`, stempel waktu observasi terakhir yang berhasil, dan galat konkret. Observasi yang berusia lebih dari lima detik dianggap tidak tersedia bahkan sebelum permintaan yang gagal dikembalikan. `omnitron backend status` menggunakan endpoint status-kontrol independen jika inventaris aplikasi tidak dapat dibaca. Console Settings → General menampilkan informasi koneksi yang sama dan PID guardian pengawasan independen; bilah statusnya menandai jumlah aplikasi yang dipertahankan sebagai usang (*stale*) dan memeriksa keterjangkauan backend secara independen.

Ketika pemilik dan backend sama-sama memuat `df0cf685`, polling status rutin dan
pemeriksaan serah terima bertukar identitas proses, kesehatan, dan kursor peristiwa. Permintaan
untuk keluaran terbaru aplikasi membaca bagian akhirnya (*tail*) sesuai permintaan. Selama peningkatan
bergulir (*rolling upgrade*), peer yang lebih lama terus menggunakan inventaris lengkap. Perintah
`omnitron logs` biasa tetap membaca rekaman yang tertangkap, termasuk riwayat yang dipertahankan.

Buffer observasi langsung berkapasitas terbatas milik pemilik menyimpan 10.000 peristiwa. Ini bukanlah arsip log yang tahan lama. Pasangan pemilik/backend yang telah diperbarui menangkap rekaman aplikasi secara penuh dalam jurnal SQLite privat, lalu mengonfirmasi ID dan konten persisnya hanya setelah commit basis data dan proyeksi berkas selesai. `capture: legacy-owner` mengidentifikasi jalur volatil yang lebih lama, yang pesan log langsungnya dapat terpotong hingga 4.096 karakter; pembaruan backend saja tidak dapat memperbaikinya. Observasi langsung yang belum dikonfirmasi dapat diputar ulang setelah penggantian, dan luapan (*overflow*) buffer tetap menjadi diagnostik yang terlihat. Gunakan [status ingesti](./observability.md#interpreting-diagnostics) dan tanda terima replikasi untuk menilai pengiriman tahan lama secara independen dari buffer langsung.

Peran manusia viewer, operator, dan administrator, ditambah identitas pengamat mesh eksplisit, dapat membaca status backend. Aktivasi artefak memerlukan soket Unix administrator lokal. Administrator HTTP tidak dapat memperoleh alamat kontrol privat tersebut. Netron memberlakukan kebijakan metode untuk identitas pemanggil. CLI lokal menggunakan identitas administrator yang diotorisasi OS pada soket Unix. Console menggunakan akun yang masuk melalui HTTP dan WebSocket. Jalur artefak yang dapat dieksekusi hanya diterima melalui antarmuka administratif lokal.

Topologi aplikasi lokal tetap berada di pemilik. Transport backend publik terhubung kembali di seluruh pembaruan. Konsumen eksternal langsung dari layanan aplikasi yang diekspos pada transport Netron daemon sebelumnya tidak diteruskan secara otomatis ke pemilik; validasikan integrasi tersebut sebelum mengaktifkan eksekusi residen.

`OMNITRON_HOME=/absolute/instance` memilih direktori status daemon yang terisolasi untuk pengujian atau instans yang dikonfigurasi secara terpisah. Kontainer Console memiliki nama khusus instans dan label kepemilikan; instans bawaan tetap menggunakan `omnitron-nginx`. Kontainer warisan (*legacy*) harus membuktikan kepemilikan melalui mount konfigurasinya sebelum dapat diganti atau dihentikan. Penonaktifan instans yang tidak mengaktifkan Console tidak pernah menghapus kontainer Console. Jalur aplikasi dan infrastruktur stack tidak dipetakan ulang; pendengar (*listener*) yang berbeda dan konfigurasi infrastruktur tetap diperlukan. Jangan mengubah `HOME` shell untuk mengisolasi daemon.

## Memutakhirkan armada backend terkelola {#upgrade-a-fleet-of-managed-backends}

Sebuah controller mandiri dapat mendistribusikan dan mengaktifkan backend Omnitron pada hingga 128 server Linux jarak jauh terdaftar dengan supervisi systemd yang independen. Semua target harus memiliki kunci host SSH yang disematkan (pinned), execution owner yang sehat, dan guardian yang mengiklankan `kernelHandoff@1`. Controller memutakhirkan server sesuai urutan yang diminta dan memverifikasi setiap handoff sebelum menghubungi server berikutnya untuk aktivasi. Proses aplikasi tetap berada pada owner yang sudah ada.

Perencanaan armada menjalankan `backend upgrade --check` standar milik kandidat pada setiap node. Oleh karena itu, CLI, Console, dan pemutakhiran lokal menggunakan kontrak owner, cakupan database teratestasi, dan aturan kompatibilitas migrasi yang sama. Worker mandiri memeriksa registri SQLite miliknya; controller atau worker terdaftar juga memeriksa registri PostgreSQL. Metadata checksum yang kompatibel memerlukan guardian yang dapat memverifikasinya. Perubahan skema yang sebenarnya tetap memerlukan transisi database terpisah; armada tidak menerapkan migrasi atau melewati penolakan guardian. Supervisor memvalidasi ulang identitas kandidat dan identitas yang sedang berjalan saat menerapkan rencana yang telah ditinjau.

Untuk guardian versi lebih lama, kualifikasikan transisinya pada Linux native sebelum jendela pemeliharaan. Jalankan fixture repositori pada host native yang terisolasi atau gunakan alur kerja **Qualify a managed backend handoff** dengan commit serving dan kandidat lengkap serta versi Node target yang tepat. Publikasi GitHub dan npm tidak diperlukan untuk kualifikasi dari sumber lokal yang terverifikasi. Hasilnya harus mengidentifikasi artefak dan peran runtime persis yang diuji; pengujian yang hanya menggunakan kontainer tidak mengkualifikasi supervisi layanan native. Pengujian tersebut memulai sebuah aplikasi, mengganti guardian, memverifikasi identitas owner, serta melatih pemutakhiran dan rollback backend sambil memeriksa permintaan dan log aplikasi.
Skenario native lengkap memutakhirkan guardian terlebih dahulu, lalu memverifikasi penggantian dan rollback backend di bawah guardian tersebut, pemulihan dari crash, dan rollback guardian dengan koordinator yang terputus. Skenario `--backend-only` yang terpisah secara sengaja mempertahankan guardian asli dan hanya mengkualifikasi operasi yang lebih sempit tersebut.

Fixture native yang sama juga mengkualifikasi penggantian execution owner dengan `--owner-roundtrip`. Pengujian ini memverifikasi bahwa footprint yang ditinjau berisi tepat aplikasi penghitung (counter) privat miliknya dan tidak ada kontainer yang dimiliki, lalu menggunakan penghentian stack terikat digest standar. Operasi yang sama bekerja dengan backend lama yang dipertahankan maupun kandidat; fixture ini tidak mengkualifikasi ekstensi retensi infrastruktur yang terpisah. Pengujian ini memastikan penghentian bersih owner lama, memilih kandidat melalui CLI publik, dan memulai ulang layanan OS pengujian yang unik. Stack harus tetap berhenti hingga ada perintah mulai yang eksplisit. Fixture mengulangi urutan tersebut untuk rollback, membandingkan jurnal migrasi yang ada secara persis, dan memeriksa bahwa setiap proses pengujian yang tercatat telah keluar. Jurnal produsen dibandingkan dengan baris log SQLite yang tahan lama di kedua perubahan owner: stempel waktu (timestamp) dan teks multibaris harus cocok, tanpa kehilangan atau duplikat. Setiap layanan owner/guardian Linux privat dibatasi hingga 2 GiB memori, satu CPU, dan 128 task, termasuk turunannya.
Skenario ini memerlukan jeda aplikasi pada instalasi nyata; handoff backend yang berhasil tidak mengkualifikasi penggantian owner.

Execution owner, guardian, dan backend yang melayani (serving backend) dapat menggunakan tiga runtime yang berbeda. Amati setiap peran secara independen dan kualifikasikan kombinasi persisnya dengan `--initial-guardian` dan `--initial-backend`; keduanya secara default menggunakan artefak owner jika tidak disertakan. Rollback memulihkan setiap peran aslinya. Misalnya, dari root repositori:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Untuk menguji stack pengembangan dan rilis aplikasi yang disematkan melalui penggantian owner yang sama, tambahkan `--application-sdk <installed-package>` dan `--application-sdk-commit <full-sha>` pada perintah tersebut. Ambil SHA dari rilis aplikasi yang telah ditinjau. Sebelum membuat layanan, fixture memverifikasi nama paket yang terinstal, stempel build bersih, dan commit. Hasilnya mencatat commit kerangka kerja aplikasi bersama commit execution owner dan hash artefaknya. Hal ini mendukung SDK aplikasi yang dirilis secara independen dari controller.

Gunakan artefak sekali pakai tersegel yang dibangun untuk host tersebut dan versi Node persisnya. Fixture menggunakan data aplikasi privat serta job launchd/systemd yang unik. Linux memerlukan izin untuk membuat layanan sistemnya yang terisolasi. Kualifikasi GitHub native mencakup penggantian owner dan rollback dengan versi sebelumnya dan kandidat yang dipilih; serving owner dengan versi terpisah tetap perlu diperiksa kombinasi peran persisnya sebelum aktivasi.

Untuk proyek yang membutuhkan controller MASTER, gunakan fixture yang sama dengan `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Ini adalah mode terpisah dari `--owner-roundtrip` dan `--backend-only`. File JSON tersebut harus dimiliki oleh pengguna terkait, berupa file reguler, berizin 0600, serta berisi nilai `port` dan `httpPort` yang eksplisit. Siapkan database PostgreSQL loopback terpisah dan teruskan URL-nya sebagai `OMNITRON_DATABASE_URL`. Skenario tersebut mengekspor `managedMasterScenario(context)`, menggunakan `context.createClient()` untuk layanan publik, mendaftarkan PID anaknya dengan `context.track(...)`, dan mengembalikan `{ success: true }` hanya setelah seluruh asersinya lulus. Fixture umum memegang kepemilikan siklus hidup dan pembersihan owner/guardian native; skenario tidak boleh meluncurkan daemon anonim lain atau menduplikasi migrasi. Fixture database/penyimpanan eksternal tetap menjadi tanggung jawab pemanggil. `DOCKER_HOST` Unix eksplisit diteruskan ke runtime native dengan pemilih konteks/TLS Docker yang bersaing dibersihkan.

File unit OS fixture dibuat secara eksklusif dan dilacak berdasarkan identitas, isi, dan izinnya. Rencana guardian yang diperiksa hanya mengotorisasi penggantian persisnya; pembersihan menolak file yang telah ditukar. Hal ini melindungi layanan lain yang tidak terkait bahkan ketika penyiapan atau transisi terputus. Ini adalah alat kualifikasi terisolasi, bukan jalur aktivasi produksi alternatif.

Probe ketersediaan yang gagal mencatat fase transisinya, hasil dan durasi HTTP serta owner-RPC secara terpisah, identitas proses yang dikembalikan, dan keterlambatan event-loop pengamat. Periksa `availability-probe-failed` pada keluaran eksekusi dan `probe-failures.jsonl` di direktori fixture yang dipertahankan. Aplikasi juga melaporkan penulisan lambat untuk bukti expected-log milik fixture. `availability-final` dan `availability-summary.json` yang dipertahankan tetap menyimpan hitungan probe meskipun fase berikutnya gagal. Koordinator yang terputus menyimpan stdout, stderr, dan galat terminalnya di `coordinator-result.json`; anggaran checkpoint 180 detiknya mencakup verifikasi artefak penuh. Kegagalan proses anak dilaporkan segera alih-alih dicoba ulang sebagai pemeriksaan kesiapan (readiness). Batas waktu probe HTTP dan RPC tetap tidak berubah. Kegagalan ketersediaan tetap menolak kualifikasi meskipun transisi siklus hidup berhasil; retensi log lengkap adalah pemeriksaan terpisah.
Gunakan [prosedur transisi guardian](#updating-the-guardian) untuk instalasi satu kali. Handoff armada baru dimulai setelah guardian mendukung protokol tersebut. Runtime manajemen pertama harus diinstal melalui jalur native yang dikualifikasikan secara terpisah, alih-alih meminta guardian yang lebih lama melakukan handoff armada yang tidak didukung.

### Publikasikan batch ke controller {#publish-the-batch-to-the-controller}

Bangun dan kualifikasikan commit Git bersih yang sama untuk setiap arsitektur Linux yang berbeda dan versi Node persis di dalam armada. Impor direktori tersegel tersebut di bawah akun daemon controller. Pipeline rilis dapat menjalankan langkah ini satu kali per varian. Beberapa server dapat menggunakan ulang satu build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Katalog privat mencatat commit sumber, platform target dan versi Node, SHA-256 runtime, SHA-256 arsip terkompresi, dan jumlah byte. Pengimporan berulang atas build yang sama bersifat aman. Runtime yang berbeda untuk commit dan target yang sama mengharuskan penyelesaian perbedaan build tersebut. Penerbit (publisher) dapat menerima arsitektur asing tanpa mengeksekusi biner Node yang terkandung di dalamnya. Hanya penerbit lokal yang dapat memasok jalur sistem file.

Node penerima memvalidasi entri arsip sebelum ekstraksi dan memulihkan izin setiap file reguler yang tervalidasi sebelum memverifikasi hash runtime tersegel. Bit eksekusi tetap identik bahkan ketika layanan menggunakan `umask 077`; penerima tidak mengubah mask di seluruh proses. Bit mode khusus, entri yang dapat ditulis oleh grup/lainnya, tautan di luar struktur arsip yang tervalidasi, dan perubahan kepemilikan akan ditolak. Distribusi tidak mengubah runtime yang dipilih maupun memulai backend.

### Distribusikan, tinjau, dan aktifkan {#distribute-review-and-activate}

Untuk canary yang diikuti oleh produksi, gantikan dengan commit 40 karakter dan nama node terdaftar yang sebenarnya. Tanpa argumen node, controller memilih semua node jarak jauh terdaftar berdasarkan urutan nama. Controller lokal memiliki prosedur handoff-nya sendiri.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Untuk batch yang telah dikualifikasikan dalam jendela terjadwal, distribusi, kualifikasi, dan aktivasi dapat diminta dari satu perintah.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Dengan `--stage`, controller mencocokkan setiap runtime yang sedang melayani ke varian katalog yang tepat, mentransfernya melalui koneksi SSH terdaftar, dan meminta instalasi penerima untuk memverifikasi serta menyimpannya. Penyiapan (staging) mempertahankan pilihan aktif. Hilangkan `--stage` untuk memeriksa build yang sudah terinstal melalui `omnitron backend install <runtime>`. Satu target yang terblokir mencegah aktivasi seluruh rencana. Rencana yang berhasil mencatat artefak rollback persis, kandidat, revisi pilihan saat ini, PID backend, owner, dan inventaris aplikasi. Rencana tersebut juga mengikat digest konfigurasi efektif serta ID dan revisi operasi pencadangan (backup) yang tepat. CLI dan Console menampilkan izin pembatalan tersebut sebelum penerapan; arsip cadangan yang telah selesai tetap dipertahankan.

Di Console, buka **Nodes → Managed backend updates → Plan update**. Pilih commit katalog dan pilih server dalam urutan canary, atau pilih secara eksplisit **All registered remote nodes**. Pilihan yang kosong tidak mengotorisasi seluruh armada. Aktifkan **Stage from controller catalog** jika distribusi diperlukan. Tinjau hasil per server dan pilih **Apply reviewed plan**. `?rollout=<plan-id>` pada URL Nodes dan `fleet rollout status <plan-id>` merujuk pada operasi tersimpan yang sama. CLI dan Console menampilkan status batch secara keseluruhan dan hasil setiap target. Jika persiapan terblokir, periksa target yang terdampak di Console atau `data.targets[].reason` miliknya pada `omnitron --json fleet rollout status <plan-id>`. Alasan tersebut menjelaskan pemeriksaan yang gagal. Misalnya, jika guardian melaporkan adanya operasi yang sedang berlangsung, periksa operasi tersebut sebelum menyiapkan rencana baru. Tanda terima (receipt) asli tetap tersedia di bawah ID-nya.

Panel bundel sumber ruang kerja lanjutan melaporkan operasi legacy yang terpisah.
Setelah setiap handoff berhasil, controller memeriksa kesiapan aplikasi dan identitas owner, lalu melanjutkan ke server berikutnya. Jika prosedur penerimaan Anda juga mengharuskan watermark replikasi maju, transaksi publik berhasil, atau operator memeriksa hasilnya, gunakan satu rencana untuk canary. Selesaikan pemeriksaan tersebut sebelum mengirimkan rencana kedua untuk server yang tersisa. Sesi administratif dapat menyiapkan, memulai, dan merekonsiliasi rollout. Akses baca memungkinkan operator dan pengamat (viewer) mengikuti kemajuan. Setiap operasi server memeriksa ulang wewenang administrator yang menginisiasi.

Rotasi pool yang sehat dapat mengubah PID atau digest inventaris setelah kualifikasi. Jika pengiriman (dispatch) belum dimulai, buat rencana baru dan tinjau identitas barunya. Simpan tanda terima asli untuk audit. Penolakan karena kedaluwarsa (stale refusal) bukanlah bukti bahwa aktivasi telah terjadi atau bahwa rollback telah berjalan. Setelah pengiriman dimulai, periksa ID aslinya. Pantau operasi yang masih berjalan dan rekonsiliasi hasil yang belum pasti sebelum membuat rencana lain.

Pemulihan otomatis mengikuti izin controller penerus yang telah terbukti dan mempertahankan konfigurasi yang ditinjau. Daftar pembatalannya kosong: rollback tidak dapat membatalkan pencadangan yang dimulai setelah tinjauan asli. Upaya aktif yang baru harus selesai sebelum rollback dapat menguras (drain) antrean. Rencana historis tanpa penerimaan pencadangan yang ditinjau tetap dapat dibaca, tetapi tidak dapat diaktifkan; siapkan rencana baru untuk protokol saat ini.

### Membalikkan node yang telah diterima {#reverse-an-accepted-node}

Balikkan target yang telah berhasil diterima dan dalam kondisi sehat menggunakan
ID rencana baru. Sebutkan tepat satu node dan gunakan commit sumber penuh
sebelumnya. Runtime yang dipertahankannya sudah terpasang, jadi abaikan `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Periksa JSON sebelum menerapkan. Pastikan ada tepat satu target yang siap serta
identitas owner dan PID tidak berubah. Nilai `previous` harus cocok dengan runtime
yang diterima. Nilai `candidate` harus cocok dengan SHA-256 penuh yang tersimpan
untuk node tersebut di tanda terima maju. JSON menampilkan hash secara lengkap.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jika kesiapan mengalami degradasi, hentikan pembaruan lebih lanjut dan periksa
pemilihan, owner, serta inventaris. Rekonsiliasikan tanda terima yang tidak pasti
terlebih dahulu. Rekonsiliasi mengamati hasil tanpa membalikkannya. Rencana
pembalikan yang ditolak memerlukan prosedur pemulihan dengan fencing yang ditinjau
secara terpisah.

### Mengikuti batch atau memulihkan handoff yang terhenti {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Perencanaan mengembalikan sebuah ID sementara kualifikasi terus berjalan. Dengan
`--apply`, CLI menunggu kualifikasi selesai sebelum mengirimkan identitas yang
telah ditinjau. Gunakan `--json` untuk otomasi dan `--request-id <uuid>` saat
pemanggil memerlukan perencanaan yang idempoten. ID yang sama mengikat commit yang
diminta, pemilihan node, dan opsi staging. Menutup klien setelah pengiriman akan
tetap membiarkan pekerjaan yang diterima berjalan di controller.

Saat aktivasi gagal, controller berhenti mengirimkan tugas ke node berikutnya dan
mencatat hasil yang diamati. Sebelum pengiriman tugas, penolakan membiarkan instans
yang sedang berjalan tetap berada di tempatnya. Target `failed` dapat menggambarkan
runtime asli, PID, dan revisi pemilihan yang tidak berubah. Target `rolled-back`
memerlukan bukti aktivasi yang diikuti oleh pengembalian ke runtime sebelumnya
yang dipin. Sekadar melihat artefak sebelumnya tidak membuktikan terjadinya rollback.

Kandidat yang terkonfirmasi dengan kesiapan yang gagal dapat diserahkan kembali
selama guardian masih memverifikasi kepemilikan. Node yang berhasil sebelumnya
mempertahankan versi yang telah diterimanya. Oleh karena itu, sebuah batch dapat
berstatus `failed` sementara target sebelumnya berstatus `succeeded` dan target
berikutnya tidak pernah dikirimkan tugasnya. CLI dan Console menyimpan hasil
per-target ini, termasuk hasil rekonsiliasi otoritatif saat pembacaan tindak lanjut
tidak tersedia.

Tanda terima `uncertain` pasca-pengiriman memblokir rollout baru hingga rekonsiliasi
memeriksa bukti langsung. Rekonsiliasi mengamati node tanpa memutar ulang handoff
atau memperbaiki aplikasi yang tidak sehat. Jika identitas tidak dapat dibuktikan,
operasi tetap berada dalam status tidak pasti. Setelah meninjau hasil terminal,
buat rencana baru untuk node yang tersisa.

Kluster multi-controller terpilih memerlukan fencing di sisi penerima antar-leader;
alur kerja ini menolak pengiriman tugas dalam konfigurasi tersebut. Meningkatkan
execution owner, mengubah versi Node, atau menerapkan perubahan skema masing-masing
memerlukan transisi yang dikualifikasikan secara terpisah. Kontainer Console lokal
mengikuti prosedur publikasi controller-nya.

### Pelestarian file unit layanan {#service-unit-file-preservation}

Pemulihan systemd mempertahankan pemilik dan bit izin dari file layanan yang
ditinjau, termasuk di bawah umask proses yang restriktif. Proses ini menulis file
reguler sementara secara eksklusif, melakukan flush, memeriksa ulang identitas dan
konten aslinya, lalu mengganti file tersebut secara atomik dan melakukan flush
pada direktorinya. Symlink di salah satu jalur atau perubahan konkuren akan menolak
penggantian tersebut alih-alih mengikuti tautan.
