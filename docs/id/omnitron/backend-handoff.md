---
id: "id/omnitron/backend-handoff"
slug: "/id/docs/omnitron/backend-handoff"
title: "Penggantian backend"
description: "Ganti control plane sementara resident owner mempertahankan proses aplikasi."
locale: "id"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "3f7f3cc649e155fc"
---

# Penggantian backend {#backend-replacement}

Eksekusi residen memisahkan backend dari proses yang memiliki aplikasi. `omnitron backend upgrade` mengganti backend sementara resident owner tetap mempertahankan PID aplikasi, pool, rute topologi lokal, watcher, dan penangkapan log disk. Permintaan CLI dan Console dijeda selama penggantian dan terhubung kembali setelahnya; ini bukan ketersediaan control-plane tanpa gangguan.

Eksekusi residen bersifat opt-in pada POSIX. Mode ini mendukung operasi tak terkelola dan layanan OS terpisah untuk execution owner dan backend guardian. Tata letak layanan tunggal lawas ditolak: memisahkan (detach) child process tidak membentuk kepemilikan layanan yang independen. Penggantian owner atau runtime Node-nya tetap memerlukan jendela pemeliharaan aplikasi.

Untuk pengenalan visual mengenai istilah owner, guardian, topologi node, dan Console, mulailah dengan [panduan arsitektur](./architecture.md).

## Memilih mekanisme pembaruan {#choose-the-update-mechanism}

| Tujuan | Titik masuk | Batasan |
| --- | --- | --- |
| Memperbarui supervisi lokal, Console, dan stack yang tercatat | `runtime update prepare` / `apply` | Meninjau rencana lokal lengkap dan dapat me-restart aplikasi yang tercantum; lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates). |
| Mengganti backend residen lokal | `backend upgrade <sealed-dist>` melalui supervisor lokalnya | Mempertahankan owner dan proses aplikasi. Fleet tidak dapat memperbarui controller yang menginisiasinya. |
| Mengganti backend terkelola jarak jauh | `fleet rollout` atau Console **Nodes → Pembaruan backend terkelola** | Menggunakan build tersegel (*sealed build*) dan satu tanda terima bersama yang persisten di seluruh CLI dan Console. |
| Melakukan bootstrap pada guardian independen yang lebih lama | `backend guardian prepare` bawaan dan `apply` yang telah ditinjau | Jendela terpisah yang telah terkualifikasi sebelum menggunakan `kernelHandoff@1`. Mempertahankan backend dan owner yang dipilih. |
| Mengganti bundel workspace host yang terkopel | `fleet upgrade` atau Console **Lanjutan · pembaruan bundel sumber workspace** | Menggunakan kontrak host/aplikasi lawas dan dapat me-restart aplikasi. Host yang disupervisi secara independen memerlukan jalur backend terkelola. |

Transisi pertama dari daemon terkopel ke owner independen tetap memerlukan jendela pemeliharaan aplikasi. Baik rencana fleet maupun pembaruan guardian tidak memindahkan kepemilikan aplikasi ke proses owner yang baru.

Untuk pembaruan runtime lokal, status kesehatan setiap aplikasi yang dicatat oleh `prepare` tetap menjadi batas bawah penerimaan (*acceptance floor*) hingga `apply` dan penerimaan akhir. Pemeriksaan ulang yang mendapati kesehatan lebih buruk akan menolak pembaruan sebelum admisi atau perubahan proses terjadi, dan membiarkan rencana yang telah ditinjau tetap utuh. Kesehatan yang lebih baik saja tidak mengubah digest tinjauan. Pemeriksaan generasi, konfigurasi, peran runtime, dan infrastruktur tetap berlaku; rotasi worker tetap dapat membatalkan validitas generasi atau inventaris yang telah ditinjau.

Penerimaan akhir mencakup semua peran, kesiapan aplikasi, pemantauan sumber (*source watch*), peluncuran yang dipertahankan, Console, dan infrastruktur bawaan di bawah satu tenggat observasi tunggal. Kesiapan startup sementara berbeda dari kepemilikan yang berkonflik dan hasil yang tidak diketahui. Observasi yang kehabisan waktu (*timed-out*) atau hilang akan mempertahankan tanda terima yang belum terkonfirmasi; gunakan `runtime update reconcile <digest>` untuk menerima kandidat yang melayani dan telah terobservasi sepenuhnya tanpa restart ulang. Lihat [pembaruan runtime lokal](./cli.md#local-runtime-updates) untuk keputusan pemulihan dan perintahnya.

Instalasi layanan bawaan kembali sebelum RPC backend siap. Selama observasi startup yang ditinjau, `status` JSON melaporkan `DAEMON_UNAVAILABLE` dan ketidakhadiran terstruktur (`stopped`, `stale`, `silent`, atau `unknown`). Tiga status pertama tetap tertunda dalam tenggat bersama; kegagalan transport yang tidak diketahui dan identitas yang berkonflik akan menghentikan penerimaan. RPC yang tidak tersedia tidak pernah dianggap sebagai keberhasilan atau izin untuk memulai owner lain.

Pada `main` saat ini, cold startup mengelola pembuatan Console melalui layanan siklus hidup yang sama dengan perintah CLI eksplisit. Rencana yang ditinjau memilih Console target untuk pembaruan dan Console sebelumnya yang persis sama untuk pemulihan, termasuk ketika backend pemulihan sementara memiliki versi lain. Console yang sebelumnya dinonaktifkan akan tetap nonaktif. Pembaruan runtime mengobservasi hasil ini alih-alih meluncurkan `webapp start` yang bersaing. Serah terima backend hangat (*warm backend handoff*) mempertahankan Console yang sedang melayani. Ketika pemulihan memerlukan aset Console dari rilis yang berbeda, cold starter harus mengumumkan `coldConsoleProtocol: 1`. Pemulihan memverifikasi kapabilitas tersebut dan artefak Console yang dipertahankan sebelum menghentikan kandidat; starter lama yang tidak didukung akan membiarkan tanda terima dan proses tetap tersedia untuk inspeksi.

Pemulihan juga harus tetap berfungsi ketika backend tidak pernah mencapai kondisi siap. `xec update local-stage` membangun dan menginstal CLI perbaikan tersegel tanpa memilihnya atau memerlukan backend yang sedang melayani. CLI ini dapat memulihkan tanda terima lama yang persis sama tanpa mengaktifkan runtime-nya sendiri. Di macOS, jalur pemulihan terbatas secara independen memverifikasi candidate owner yang kosong, menganggur, dan belum diklaim, guardian-nya, artefak yang dipilih, serta bukti proses bawaan. Jalur ini mencatat owner yang akan dipensiunkan tersebut sebelum menghentikan layanannya, lalu menggunakan pemulihan dari rencana asli. Backend, aplikasi, worker yang masih hidup, operasi yang tertunda, atau identitas proses yang tidak diketahui akan menolak jalur ini. Tanda terima tidak pernah diedit secara manual, dan pemeriksaan pemulihan normal untuk backend yang melayani tetap berlaku.

Admisi pencadangan (*backup*) pembaruan lokal mengikuti tanda terima bawaan yang persisten di seluruh penggantian dan pemulihan backend. Jadwal dilanjutkan setelah tanda terima terminal disimpan secara persisten, tanpa pemberitahuan rilis terpisah. Operasi pencadangan yang tidak diketahui tetap mempertahankan klaim sumber dayanya; pembaruan runtime yang telah selesai tidak menyelesaikannya.

Verifikasi bahwa alat pembaruan yang dijalankan mengimplementasikan kontrak ini dan periksa peran runtime yang diobservasi secara independen; menyiapkan atau menginstal artefak saja tidak mengaktifkannya.

## Kompatibilitas owner {#owner-compatibility}

Amplop RPC yang kompatibel tidak berarti perilaku siklus hidupnya juga kompatibel. Backend tersegel mendeklarasikan kontrak owner yang dibutuhkannya; owner mengumumkan kontrak yang diimplementasikannya. Kontrak `stackControl@1` saat ini mencakup intent stack yang persisten, pagar admisi (*admission fence*), dan penghentian proses yang terkonfirmasi. Penghentian stack dan admisi peluncuran mencakup prefiks stack lengkap yang sama, termasuk aplikasi yang dipertahankan dengan nama bersarang lawas. Pemantauan (*watch*) dan pemulihan tidak dapat me-restart aplikasi semacam itu selama stack induknya masih dipagari (*fenced*).

Kontrak owner opsional `executionScopes@1` menggunakan kembali mekanisme persisten tersebut untuk `{ project, stack, application? }`. Operasi privat Netron `inspectExecution`, `stopExecution`, dan `enableExecution` mengikat penghentian aplikasi ke generasi peluncurannya dan revisi stack induknya. Pagar child bertahan melewati restart owner; mengaktifkan induk tidak dapat menghapusnya. Melanjutkan child memerlukan revisi intent yang terobservasi. Pemulihan stack terinstal menolak child yang dipagari secara terpisah sebelum meluncurkan proses apa pun. Owner yang lebih lama ditolak sebelum terjadi perubahan RPC atau status pemulihan.

Kontrak ini adalah primitif owner. Operasi publik bernama `stop` tetap mengendalikan eksekusi saat ini tanpa mencatat pagar child yang persisten ini; operasi tersebut tidak boleh digunakan untuk menjanjikan pengecualian setelah pemulihan saat boot. Juga tidak ada pemilih di Console maupun CLI untuk mengalihkan satu aplikasi antara working tree dan rilis. Mengaktifkannya memerlukan transisi owner, terlepas dari pembaruan backend. Sebelum menurunkan versi (*downgrade*) owner, rekonsiliasikan pagar child secara eksplisit: owner lawas tidak memahaminya.

Kontrak opsional `stoppedStackReconciliation@1` memungkinkan start stack lokal eksplisit untuk merekonsiliasi graf aplikasi lengkap dari stack yang dihentikan, baik sumbernya berupa rilis yang dipilih maupun konfigurasi pengembangan yang terdaftar. Owner memvalidasi revisi induk saat ini, setiap generasi yang dipertahankan, dan ketiadaan handle proses yang masih hidup. Owner mencabut pemantauan sumber (*source watch*) yang usang dan hanya memensiunkan registrasi yang tidak ada dalam graf yang dipilih. Log, arsip rilis, infrastruktur, dan stack lainnya tetap utuh. Penghentian dan rekonsiliasi berbagi satu batas eksekusi yang sedang berjalan; start paralel tidak dapat membuka kembali stack tersebut.

Controller melakukan commit pemilihan rilis SQLite yang ada di balik pagar penghentian yang persisten. Penulisan yang gagal, balasan yang hilang, atau kegagalan watcher membiarkan stack tetap dipagari untuk inspeksi serta percobaan ulang atau rollback eksplisit. Boot/resume otomatis tidak pernah memensiunkan registrasi yang dipertahankan. Kontrak ini bersifat opsional untuk serah terima backend; owner yang lebih lama tetap mendukung keanggotaan stack yang tidak berubah dan menolak perubahan graf sebelum controller mengubah pemilihannya. Memperbarui owner itu sendiri tetap memerlukan jendela pemeliharaan aplikasi. Lihat [mengubah aplikasi stack lokal](./releases.md#changing-a-local-stacks-applications).

Jalankan **CLI milik kandidat** dengan `backend upgrade <sealed-dist> --check` sebelum merencanakan aktivasi. Perintah ini memvalidasi identitas owner dan kontrak instans yang dipilih sebelum mendelegasikan ke guardian atau mengosongkan (*drain*) backend. Pemeriksaan dijalankan lagi sebelum menyiapkan serah terima, dan kandidat secara independen memverifikasi owner-nya sebelum mengambil alih kendali. Owner lama tanpa deklarasi kapabilitas tidak dapat memenuhi persyaratan baru. Ketidakcocokan versi juga ditolak; nomor versi yang lebih besar tidak diasumsikan kompatibel ke belakang.

`backend status --json` mengekspos `execution.ownerCapabilities`. Field yang tidak ada berarti backend tidak melaporkan kontrak-kontrak ini; objek kosong berarti owner-nya tidak mengumumkan satu pun. `handoffSupported: true` menjelaskan mekanisme transfer, bukan kompatibilitas dengan setiap backend di masa mendatang. Jika kontrak yang dibutuhkan tidak ada, biarkan backend saat ini tetap berjalan dan siapkan transisi owner terkendali dengan inventaris aplikasi, anggaran kesiapan (*readiness budget*), dan rollback. Jangan pernah melewati penolakan dengan mengganti file aktif atau mengubah kapabilitas yang diumumkan.

Preflight kandidat memiliki tenggat waktu 30 detik. Kegagalan mempertahankan kode terstruktur `BACKEND_PREFLIGHT_*` beserta hash runtime, child PID, waktu berlalu, fase pemuatan terakhir yang dilaporkan, status keluar, dan stderr yang dibatasi. JSON CLI mempertahankan detail kesalahan yang sama yang dikirim melalui Netron. Pesan progres pemuatan hanya bersifat diagnostik: admisi tetap memerlukan respons protokol yang berhasil. Timeout dengan fase `not-reported` berarti tidak ada progres valid yang diterima; hal ini tidak membuktikan penyebab tertentu atau membenarkan aktivasi kandidat.

Pembaruan hangat (*warm update*) memerlukan `backendHandoffReviewProtocol: 1` pada backend yang melayani dan guardian-nya. `--check --json` mengembalikan admisi baca-saja (*read-only*) yang berisi identitas controller, digest konfigurasi efektif, dan percobaan pencadangan yang persis sama. Perintah ini dapat memeriksa pencadangan milik sendiri yang diketahui saat pemulihan berstatus `pending`; perintah ini tidak menerbitkan sertifikat siap, membatalkan pekerjaan, atau mengotorisasi pemensiunan. Hasil yang tidak diketahui, pemulihan (*restore*), dan operasi asing tetap memblokir tinjauan.

Perintah mandiri `backend upgrade` adalah operasi langsung: perintah ini memperoleh admisi baru dalam pemanggilan tersebut. `--check` terpisah hanyalah inspeksi, bukan persetujuan tersimpan. Rencana fleet dan local-sync mempertahankan admisi yang telah ditinjau di seluruh pemanggilan.

Penerapan admisi menggunakan pemeriksaan revisi compare-and-set dari jurnal operasi pencadangan. Percobaan yang telah ditinjau dan selesai diobservasi tanpa pemutaran ulang (*replay*). Percobaan baru atau revisi aktif yang berubah memerlukan rencana baru. Setelah pengosongan (*drain*), controller membekukan checkpoint-nya dan membandingkan registri, definisi efektif, deklarasi infrastruktur yang terselesaikan dan ID bawaan, lingkungan eksekusi, izin owner (*owner grant*), serta inventaris aplikasi dengan tinjauan tersebut. Kandidat memeriksa infrastruktur bawaan terhadap checkpoint beku yang persis sama tersebut sebelum pemensiunan. Pengakuan (*acknowledgement*) prepare yang hilang tidak dicoba ulang: periksa tiket dan checkpoint asli sebelum melanjutkan.

## Transisi pertama {#first-transition}

Jalankan `omnitron backend status --json` sebelum merencanakan pembaruan. `mode: coupled` berarti backend secara langsung memiliki worker-nya. Fork dan thread yang sedang berjalan tersebut tidak dapat dipindahkan ke parent lain tanpa mengubah siklus hidupnya. **Transisi pertama memerlukan satu kali restart aplikasi secara terkendali.** Perintah upgrade menolak daemon legacy sebelum menguras (drain) atau menghentikan apa pun.

Selama jendela pemeliharaan yang disetujui, pertahankan konfigurasi saat ini, registrasi proyek, inventaris yang sedang berjalan, dan build sebelumnya. Gabungkan hal berikut ke dalam konfigurasi daemon yang ada; jangan ganti pengaturan autentikasi atau aksesnya:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Direktori tersebut harus dimiliki oleh pengguna daemon, memiliki mode `0700`, dan cukup pendek untuk path soket Unix (soket terpanjang yang dihasilkan harus muat dalam 100 byte). Checkpoint dan soket menggunakan `0600`. Konfigurasi harus dapat diserialisasi; hook yang dapat dieksekusi ditempatkan di modul bootstrap aplikasi.

Mulai dari artefak backend yang disegel dan verifikasi kesehatan aplikasi, kesiapan (readiness), PID child, keanggotaan pool, serta integritas runtime yang terdaftar. Worker bootstrap aplikasi menggunakan adaptor Omnitron dan instans Titan yang terpasang pada aplikasinya, sehingga mempertahankan identitas DI secara independen dari pohon dependensi backend. Adaptor yang tidak kompatibel atau hilang akan ditolak dengan error eksplisit.

## Build dan penyegelan {#build-and-seal}

Lakukan build dan pengujian di checkout terpisah atau direktori staging. Jangan pernah membangun ulang dependensi di bawah aplikasi yang sedang berjalan. Pohon sumber harus bersih dan backend harus berisi `BUILD.json` yang valid.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Freezer menyalin penutupan (closure) dependensi runtime yang terpasang dan eksekutabel Node saat ini ke pohon baru yang dimiliki oleh akun instans (menyalin paket bernomor dengan konkurensi 4 arah sambil mempertahankan biner Node 22 dan menolak penggabungan ke direktori root yang sudah ada), menulis ulang tautan paket di dalam artefak, serta mencatat hash file di `RUNTIME.json`. Proses ini tidak menjalankan skrip instalasi, pembaruan paket, maupun operasi jaringan. Argumen opsional `package=compiled-package-directory` memilih paket workspace yang dibangun secara eksplisit; versinya harus sesuai dengan graf yang terpasang. Simpan artefak tersegel saat ini untuk rollback. Jika paket menyertakan Console, output lengkapnya harus tersedia di `webapp/dist/index.html`; direktori `webapp` yang tidak lengkap akan ditolak. Paket headless tidak menyertakan direktori tersebut. Sertakan frontend sebelum penyegelan alih-alih memodifikasi artefak yang sudah terpasang.

Gunakan eksekutabel Node dan CLI milik artefak tersebut saat memulai rilis tersebut:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalasi permanen dan cold start {#permanent-installation-and-cold-start}

`backend upgrade` menginstal baik kandidat maupun rollback ke dalam penyimpanan permanen instans sebelum menguras backend. Setiap direktori dialamatkan berdasarkan SHA-256 lengkapnya di bawah `$OMNITRON_HOME/runtime/releases/`. Penyalinan tidak pernah memindahkan atau menulis ulang rilis yang sedang berjalan. Eksekutabel Node, backend, dan penutupan dependensi yang disalin divalidasi ulang sebelum publikasi dan eksekusi; direktori yang sudah ada dengan konten berbeda akan ditolak.

Pemilih startup disimpan secara transaksional di `runtime/state.db`, menggunakan penyimpanan status daemon yang ada dengan durabilitas penuh SQLite. Penyimpanan ini mencatat rilis saat ini, rilis sebelumnya, revisi pemilih, dan rilis launcher yang disematkan secara terpisah. Lease instalasi eksklusif mencegah peng-upgrade atau pemilih berjalan bersamaan; lease dari installer yang mati dapat dipulihkan. Cold startup berbagi lease tersebut hingga daemon selesai diinisialisasi, sehingga menutup kondisi balapan (race) antara pemilihan versi dan file PID.

Setelah upgrade pertama berhasil, gunakan titik masuk yang stabil:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Untuk `OMNITRON_HOME` yang berbeda, launcher berada di direktori `runtime/bin` instans tersebut dan mempertahankan path instansnya. Launcher mengikuti rilis yang dipilih dan menggunakan Node milik rilis tersebut. Jalur startup normal baik detached maupun foreground juga mematuhi pemilih tersebut. Artefak terpilih yang hilang, dimodifikasi, atau tidak kompatibel merupakan error, tidak pernah fallback implisit ke checkout sumber.

Startup foreground melepaskan lease instalasi setelah inisialisasi sambil tetap menjaga proses daemon berjalan. Launcher yang meneruskan ke runtime terpilih akan menunggu proses tersebut dan mempertahankan status keluarnya. Kualifikasi CLI native mencakup startup detached, startup foreground terinstal, dan penerusan dari runtime lain, termasuk shutdown RPC serta pemanggilan berulang terhadap daemon yang sudah berjalan.

Untuk menyiapkan instalasi saat backend dan pemilik eksekusi sedang dihentikan:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` hanya menyalin dan memverifikasi. `select` menolak backend atau pemilik yang sedang berjalan, aktivasi yang belum selesai, dan transisi migrasi yang tidak kompatibel. Gunakan `upgrade` untuk instalasi residen yang sedang berjalan. Memilih rilis tidak memutar ulang checkpoint handoff lama: cold start normal membaca registri proyek dan konfigurasi saat ini. Pemilik yang masih hidup dengan aplikasi yang sudah ada tetap memerlukan pemulihan tervalidasi, bukan rekonsiliasi saat startup.

Niat aktivasi bersifat tahan lama (durable) sebelum penghentian (retirement); pemilih melakukan commit hanya setelah pemeriksaan kesiapan publik dan identitas aplikasi berhasil. Jika koordinator mati atau publikasi gagal, aktivasi yang belum selesai memblokir cold startup. `backend recover` dapat memverifikasi dan mengakui penerus yang sudah siap tanpa meluncurkan controller kedua; jika tidak, perintah tersebut memulihkan rollback terverifikasi setelah membuktikan bahwa backend tidak ada dan inventaris pemilik tidak berubah. Diagnostik administratif dan pemulihan tetap dapat diakses melalui launcher stabil selama kondisi ini. Setelah aktivasi berhasil, rilis manajemen yang telah terbukti menjadi bootstrap pemulihan; kandidat yang gagal tidak dapat menggantikannya. Rollback legacy di kemudian hari tetap mempertahankan rilis manajemen yang berkemampuan tersebut.

`execution/active-backend.json` tetap menjadi tanda terima diagnostik. Basis data instalasi adalah pemilih startup. Tidak ada penghapusan rilis otomatis: pertahankan rilis terpilih, rollback, dan launcher, serta setiap artefak yang masih digunakan oleh pemilik atau aplikasi. Secara khusus, menginstal backend permanen tidak merelokasi pemilik yang sudah berjalan dari artefak aslinya.

## Mengganti backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` memvalidasi baik artefak kandidat maupun rollback tanpa menguras permintaan.
Kapan pun infrastruktur yang dipertahankan tersedia (termasuk generasi gateway
checkout proyek yang dipertahankan), penggantian memverifikasi adopsi **baik** kandidat
maupun rollback sebelum mendelegasikan ke guardian yang ada dan sekali lagi terhadap
checkpoint yang dibekukan sebelum penghentian, dengan membedakan penolakan container vs. peer
melalui kode masalah bertipe (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `peer-unverified`, `peer-unhealthy`). `omnitron backend select <sha256> --check`
juga melaporkan `directPairRestartProtocol: 1` ketika penggantian cold langsung A→C
didukung dan `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) untuk
aplikasi yang dikelola controller user-service yang memerlukan pengiriman ulang atau inspeksi tanda terima
sebelum pergantian pemilik. Aktivasi mengulang validasi sebelum penghentian. File migrasi basis data yang berubah ditolak secara default. Ekspansi skema master yang kompatibel memerlukan rencana terpisah yang persis seperti dijelaskan di bawah. Penggantian juga memeriksa jurnal migrasi yang ada melalui runner Kysera bersama milik Omnitron sebelum membuka ingress publik. Migrasi yang tertunda, berubah, atau tidak dikenal dan belum disetujui menolak kesiapan; pemeriksaan ini tidak pernah membuat riwayat atau menerapkan migrasi. Catatan legacy tanpa checksum tetap secara eksplisit tidak terverifikasi oleh `omnitron migrate verify --daemon`. Menerapkan migrasi secara terpisah tidak melewati pemeriksaan kompatibilitas artefak.

Penggantian berjalan melalui batasan berikut:

1. Tolak sesi SSH aktif, transfer file, pipeline, dan build rilis. Kuras panggilan RPC yang sudah diterima, operasi properti, tugas Netron, dan rekonsiliasi infrastruktur hingga balasannya selesai.
2. Verifikasi dan instal artefak kandidat/rollback; validasi identitas dan spesifikasi container native. Tangkap kepemilikan proyek, backoff percobaan ulang, konfigurasi pemantauan, dan identitas aplikasi dalam checkpoint privat.
3. Jeda polling metrik dan evaluasi peringatan. Selesaikan pengumpulan sampel child yang telah diminta dan simpan batch yang diterima. Tunggu pekerjaan peringatan yang sedang berjalan hingga selesai. Setelah langkah-langkah ini berhasil, catat grant controller baru sebelum mengizinkan mutasi pertamanya. Pemilik memeriksa epoch pada operasi tulis dan pengakuan (acknowledgement).
4. Hentikan layanan backend saja. Pemilik tetap menjalankan aplikasi dan menangkap log.
5. Mulai kandidat dan adopsi infrastruktur yang ada. Buka RPC publik dan lanjutkan polling metrik setelah kandidat siap.
6. Verifikasi kesiapan publik, identitas pemilik, epoch, PID aplikasi, waktu mulai, dan jumlah restart. Baru setelah itu selesaikan penghentian.

**Jika handoff mengalami timeout sebelum penghentian.** Backend yang sedang melayani melanjutkan polling.
Periksa `omnitron --json backend installation` untuk melihat aktivasi yang belum selesai dan
`omnitron --json status` untuk generasi pemilik dan aplikasi.
`omnitron --json metrics` menunjukkan penulisan terakhir yang di-commit, sampel yang mengantre, dan
jumlah yang dibuang dalam proses ini.

Backend yang sedang melayani yang dibangun dari `0f4b697b` atau turunannya melaporkan apa yang
sedang ditunggunya pada batas waktu 30 detik. Sebagai contoh, `child metric sampling` mengidentifikasi
penarikan yang belum selesai, `metric storage flush` mengidentifikasi persistensi, dan
`writing the firing delivery receipt` mengidentifikasi penulisan basis data setelah peringatan
dikirim. `pendingSamples` dan `writing` menunjukkan antrean metrik pada saat itu.
Persistensi metrik dapat selesai sementara notifikasi masih dalam proses pengiriman.
Build yang lebih lama melaporkan satu timeout metrik yang sama untuk semua penantian tersebut.

Pool dapat mengganti worker setelah handoff sesuai kebijakan daur ulang normalnya. Bandingkan terlebih dahulu inventaris yang ditangkap pada saat transfer. Untuk perubahan PID berikutnya, cocokkan ID worker di log pemilik dengan alasan daur ulangnya (misalnya, `max_lifetime`) dan kode keluarnya.

Kandidat yang gagal akan dihentikan dan artefak sebelumnya dijalankan di bawah epoch baru. Rollback tidak menggunakan kembali grant lama. Kegagalan membuktikan identitas atau pemeliharaan inventaris menghentikan pemulihan otomatis daripada menebak proses mana yang harus dihentikan atau diluncurkan ulang.

Layanan yang gagal sebelum membuat container dapat mentransfer status gagalnya ketika inspeksi Docker native mengonfirmasi bahwa container tersebut tidak ada. Checkpoint mengikat ketidakhadiran tersebut secara terpisah dari layanan yang diinginkan dan error-nya; kandidat memverifikasinya lagi dan mempertahankan kegagalan tersebut. Daemon Docker yang tidak tersedia bukanlah bukti ketidakhadiran. Container yang sebelumnya teramati lalu hilang, identitas/spesifikasi container yang berubah, atau checkpoint legacy tanpa bukti ini tetap menolak transfer. Handoff tidak memperbaiki infrastruktur atau mengubah layanan yang gagal menjadi sehat.

### Memverifikasi tanda terima mount sebelumnya {#historical-mounts}

Beberapa backend lama mencatat mount sesuai urutan yang dikembalikan oleh Docker.
Selama handoff, kandidat memeriksa setiap container yang dipertahankan satu kali. Jika
perbandingan kanonik berbeda, kandidat dapat membandingkan tanda terima sebelumnya secara utuh
terhadap pengamatan yang sama dalam urutan aslinya.
Kandidat tidak dapat mencampur format perbandingan lintas layanan atau mencoba urutan alternatif.

Setelah cocok, monitor menggunakan perbandingan kanonik. Monitor menyimpan
persetujuan awal untuk pemulihan dan memeriksa resource kembali saat kembali. Jika bukti
yang diperlukan hilang, handoff berhenti. File gateway yang berubah memerlukan
[pembaruan konfigurasi yang ditinjau](./releases.md#prepare-gateway) secara terpisah. Container yang
sedang berjalan saja tidak dapat membuktikan konfigurasi mana yang dimuat oleh worker-nya.

## Pemulihan setelah crash backend {#recovery-after-a-backend-crash}

Backend residen yang tersegel memelihara jurnal pemulihan privat di samping soket owner, pada `execution/recovery.db`. Jurnal ini menggunakan kembali penyimpanan SQLite daemon dengan `synchronous=FULL`. Sebelum mengubah pembukuan kepemilikan, backend tersebut membatalkan validitas sertifikat sebelumnya secara persisten; penulisan yang gagal akan menolak mutasi tersebut. Snapshot terakhir tetap tersedia secara privat untuk diagnosis tetapi tidak pernah diterima sebagai sertifikat pemulihan saat ini.

Setiap lima detik, backend yang sedang tenang membaca pembukuan owner, registri proyek, dan infrastrukturnya tanpa mengosongkan ingress, memprovisikan kontainer, atau menjeda aplikasi. Backend ini hanya menerbitkan generasi yang stabil tanpa mutasi eksekusi atau operasi siklus hidup yang belum selesai. Sesi SSH aktif, transfer, pipeline, dan build akan mencegah sertifikasi. Snapshot yang tidak berubah tidak akan ditulis ulang. `execution.recovery` melaporkan `pending`, `ready`, atau `unavailable` beserta alasannya; operasi yang tertunda bukanlah kegagalan kesehatan aplikasi.

Jalankan `omnitron backend recover` tanpa checkpoint untuk memulihkan backend yang mengalami crash dari sertifikatnya saat ini. Perintah ini menolak controller yang masih hidup, aktivasi yang belum selesai, artefak terpilih yang tidak terverifikasi atau berbeda, registri proyek yang diubah secara eksternal, grant owner/controller yang berubah, atau perbedaan apa pun dalam inventaris aplikasi yang tercatat. Adopsi infrastruktur memeriksa spesifikasi kontainer aktual sebelum kesiapan publik. Pemulihan memperoleh fenced grant baru dan menggunakan jalur penggantian tervalidasi yang sama seperti pembaruan terencana; pemulihan ini tidak pernah memutar ulang startup aplikasi atau migrasi.

Crash selama mutasi dapat membuat pemulihan tidak tersertifikasi. Inventaris proses yang berubah, termasuk restart aplikasi setelah sertifikat diterbitkan, juga memerlukan rekonsiliasi alih-alih adopsi otomatis. Gunakan alasan yang dilaporkan dan jurnal privat untuk menyelidiki masalah; jangan menghentikan owner yang masih hidup hanya agar pemeriksaan lolos. Jika pemulihan itu sendiri terinterupsi setelah menyiapkan grant-nya, instalasi runtime mencatat checkpoint serah terima eksplisit untuk `omnitron backend recover /absolute/private/handoff-ID.json`.

Kontrol pemulihan dan peningkatan bertarget tambahan:

- **Rollback kandidat tersertifikasi:** jika backend kandidat sudah menerbitkan sertifikat pemulihannya sendiri sebelum pemeriksaan inventaris akhir gagal, pratinjau dan terapkan rollback dengan `omnitron backend recover <checkpoint> --certified-candidate --check` dan `--review <sha256>`.
- **Pemulihan status saat ini secara dingin (cold current-state recovery):** setelah writer yang telah ditinjau keluar di bawah status penahanan `unconfirmed`, periksa `omnitron backend installation --recovery` (`userServiceBinding`) dan tinjau pemulihan dengan `omnitron backend recover --current-state --check` diikuti oleh `--review <digest>`.
- **Checkpoint guardian & peningkatan yang telah diperiksa sebelumnya:** siapkan penggantian guardian dari checkpoint pemulihan yang ada dengan `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`, atau jalankan peningkatan yang terikat pada file pemeriksaan tersimpan dengan `omnitron backend upgrade <dist> --from-check <file>`.
- **Pelaporan progres, revalidasi & sinkronisasi lokal otomatis:** atur `OMNITRON_UPDATE_PROGRESS=1` untuk mengalirkan event progres yang dipisahkan baris baru pada stderr selama `omnitron --json runtime update`. Untuk cakupan pengembangan lokal yang tidak berubah, gunakan `pnpm exec xec update local-auto --status` dan `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (menunggu hingga 60 detik di masing-masing sisi untuk sertifikat pemulihan `pending` sementara dengan `code: 'execution-busy'` selama shutdown/startup; menggunakan kembali runtime terinstal yang terverifikasi dan rencana tersiapkan yang cocok dari `--dry-run` sebelumnya, membangun controller secara inkremental melalui Turbo sembari me-resolve pemverifikasi controller dari paketnya sendiri, serta mematuhi `OMNITRON_DEV_BUILD_ENV` untuk variabel lingkungan kompiler yang masuk allowlist secara eksplisit), `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>` (`stack revalidate --checkout-restart`) saat menjembatani backend lokal sebelumnya yang lebih tua dari pemulihan restart gateway checkout, atau `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` untuk peningkatan host (termasuk serah terima residen `kind: 'user'` pada user-manager Linux yang disiapkan dengan `xec host-operator --user-pair`, di mana `verifyManagedBoot` membuktikan ulang tanda terima terinstal, executable, infrastruktur, dan pohon rilis di seluruh restart residen).
- **Kompatibilitas rollback Studio dan Flows:** sebelum mengembalikan controller ke rilis tersegel yang lebih lama, periksa `shared/controller-journal-formats.json` (`studioProviders: 1`) dan kosongkan atau batasi giliran tim Studio yang aktif, sesi adaptor konkuren, dan transfer peer flow; controller yang lebih lama dari suatu format jurnal tidak dapat membuka kembali catatan ruang atau transfer flow yang lebih baru secara aman.

Jurnal itu sendiri tidak menginstal supervisor OS atau menjanjikan pemulihan dari kegagalan owner/host. Mode yang tidak terkelola tetap memerlukan operator atau controller eksternal untuk memanggil pemulihan setelah membuktikan bahwa backend telah mati.

## Supervisi OS independen {#independent-os-supervision}

Dengan `executionHost.enabled`, `omnitron service install --prepare` menulis rencana yang dapat ditinjau di bawah `runtime/supervision-plan` tanpa menghentikan proses atau memuat layanan OS. Rencana tersebut berisi konfigurasi runtime privat dan kedua definisi layanan. Untuk backend yang masih berjalan, persiapan memerlukan sertifikat pemulihan saat ini dan mengambil environment dari proses tersebut. Perintah ini menunggu hingga 15 detik untuk sertifikat yang tertunda, melepaskan lease instalasi di antara percobaan agar penerbit dapat melanjutkan prosesnya. Setiap percobaan mengulang pemeriksaan admisi; sertifikat harus cocok dengan PID backend saat ini maupun runtime yang dipilih. Waktu tunggu yang habis melaporkan penolakan konkret dan tidak menerbitkan rencana parsial. Penantian ini tidak pernah menghentikan proses atau melewati validasi pemulihan. Instalasi mempertahankan environment yang telah disiapkan selama jeda tersebut alih-alih menggantinya dengan nilai dari shell yang menginstal. Owner aktif yang tidak terkelola tidak dapat mengubah kepemilikan layanan OS di tempat: selesaikan penghentian awal yang terkontrol sebelum `omnitron service install`. Instalasi menolak backend atau owner yang sedang berjalan alih-alih menghentikannya secara implisit.

Rencana bawaan menyematkan kedua peran pada runtime yang dipilih. Untuk menyiapkan owner terinstal yang berbeda, gunakan `omnitron service install --prepare --owner-runtime <sha256>`. Pemverifikasi artefak biasa memeriksa byte tersegel, kompatibilitas native, dan kapabilitas eksekusinya terhadap backend yang dipilih. Rencana ini mencatat kedua hash dan merender setiap peran dari executable-nya masing-masing; instalasi mensyaratkan hash owner dan backend yang dipilih serta cakupan layanan yang sama. Hal ini memungkinkan kombinasi pemulihan yang dikualifikasikan secara eksplisit tanpa mengedit berkas layanan yang dihasilkan. Hal ini tidak menetapkan kompatibilitas aplikasi atau skema data: kualifikasikan hal tersebut secara terpisah, termasuk batasan pemantauan sumber (source-watch).

Setelah menghentikan instans, ulangi `omnitron service install --prepare` untuk meninjau owner terinstal yang berbeda atau backend yang baru dipilih. Persiapan memvalidasi struktur rencana tersimpan, instans, direktori eksekusi, cakupan layanan, dan identitas peran native. Langkah ini menyalin environment privat yang tersimpan secara persis, termasuk rahasia (secrets) di dalamnya, bahkan ketika shell yang melakukan persiapan tidak memiliki variabel yang sesuai. Catatan tersimpan yang tidak valid akan ditolak; persiapan tidak menggantinya dengan nilai bawaan shell. Tinjau rencana baru sebelum menginstal. Instalasi tetap menolak pilihan owner atau backend yang berubah hingga persiapan eksplisit mencatat binding tersebut.

Persiapan dan instalasi berbagi kunci operasi runtime (runtime operation lock). Instalasi juga mensyaratkan job launchd telah di-unload, atau unit systemd dalam keadaan tidak aktif tanpa job yang mengantre, serta memeriksa ulang bukti proses sebelum menulis berkas aktif. Hasil kueri OS yang tidak diketahui akan menolak instalasi. Untuk jendela pemeliharaan owner yang direncanakan, pertama-tama syaratkan sertifikat pemulihan yang siap, guardian yang siap tanpa operasi tertunda, dan pemilihan runtime yang sudah mapan; sebuah sertifikat dapat menjadi siap sebelum serah terima selesai.

Untuk jendela pemeliharaan owner, tinjau dan hentikan setiap stack aplikasi dengan `stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan mode yang sama dengan digest tinjauannya. Langkah ini mempertahankan basis data, cache, kontainer stack lainnya, kepemilikan, dan rilis terpilih sambil menonaktifkan pemulihan lanjut aplikasi secara tahan lama (durable) dan membatasi (fencing) dimulainya watcher/pemulihan. Konfirmasikan keluarnya proses dan setiap tanda terima per-node sebelum mematikan layanan owner native. Jangan menggantinya dengan penghentian stack penuh ketika rencana mensyaratkan infrastruktur tetap tersedia. Kontainer yang dipertahankan saja tidak membuktikan keamanan pemulihan aplikasi atau skema data; kualifikasikan rilis yang tepat dan pemulihan domain secara terpisah. Setelah owner baru terverifikasi, mulai secara eksplisit rilis yang telah ditinjau dan periksa kesehatannya. Restart backend atau owner tidak boleh membatalkan penghentian pemeliharaan secara diam-diam.

Owner berjalan di `dev.omnitron.owner` pada macOS atau `omnitron-owner.service` pada Linux. Layanan daemon yang ada menjalankan guardian, yang memiliki semua generasi backend. Guardian menggunakan fungsi penggantian dan pemulihan tersertifikasi yang sama seperti CLI. Pemutakhiran dan pemulihan CLI didelegasikan melalui soket Unix privatnya, sehingga penerus yang diluncurkan dari shell tidak dapat lolos dari supervisi OS. Identitas kontrol privat backend yang dipilih menentukan home instansnya sebelum pencarian supervisor; soket publik kustom tidak pernah dialihkan ke instans bawaan shell pemanggil. Pemulihan memperoleh instans dari checkpoint tervalidasi atau jurnal tersertifikasi dan memeriksa direktori eksekusinya. Guardian menolak pemutakhiran atau pemulihan milik instans lain. Tidak ada endpoint HTTP publik yang mengekspos soket ini.

Inspeksi kesehatan guardian berkala bukanlah sebuah operasi operator. Satu perintah dapat mencadangkan admisi sementara inspeksi read-only tersebut selesai, paling lama sepuluh detik. Perintah kedua, pemulihan aktif, atau shutdown akan ditolak. Admisi mengulang pemeriksaan isolasi sebelum memulai pekerjaan. Perintah yang melewati batas waktu tidak pernah dieksekusi di kemudian hari, dan `operationPending` mencakup perintah yang dicadangkan tersebut. Perbaikannya berada di guardian: mengganti backend saja tidak dapat memperbarui perilaku admisi guardian versi lama.

Sebelum menerima owner terkelola, backend memverifikasi PID utama launchd/systemd native, induk guardian-nya, dan, pada Linux, cgroup owner/backend yang terpisah. Konfigurasi atau flag environment saja tidak dapat memastikan isolasi. Titik masuk layanan memverifikasi artefak yang disematkan sebelum mengimpor runtime. Kandidat backend tetap berada dalam grup proses guardian; proses owner dan aplikasi tetap berada dalam layanannya masing-masing yang terpisah.

Jika backend mati, guardian memulihkannya hanya dari checkpoint tersertifikasi atau aktivasi terinterupsi yang tercatat. Jika guardian mati, OS me-restart-nya dan pemeriksaan kepemilikan yang sama berlaku. Percobaan ulang pemulihan menggunakan backoff terbatas dan mempertahankan alasannya ketika status tidak dapat dibuktikan. `omnitron service status` membaca diagnostik guardian bahkan saat backend tidak tersedia; berkas privat `execution/supervisor.log`, `supervisor-state.json`, dan `backend-startup.log` menyediakan bukti pendukungnya. Backend aktif yang belum terverifikasi tidak pernah diduplikasi atau dimatikan secara otomatis.

Layanan owner sengaja tidak melakukan restart setelah mengalami crash pada boot host yang sama. Beberapa aplikasi klasik menggunakan grup proses terpisah, sehingga owner baru tidak dapat berasumsi semua proses pendahulunya telah hilang. Tanda terima yang tahan lama (durable receipt) membedakan antara shutdown yang bersih, boot host baru, dan kepemilikan yang tidak pasti. Rekonsiliasikan proses yang masih bertahan sebelum pemulihan owner; mengubah tanda terima saja bukanlah rekonsiliasi. Perintah `omnitron down` normal menghentikan kedua layanan beserta aplikasi, dan `omnitron up` memulainya kembali. Restart OS khusus backend tetap mempertahankan aplikasi ketika checkpoint tersertifikasi tersedia.

Untuk cakupan sistem, lakukan persiapan sebagai pemilik instans non-root dengan `omnitron service install --scope system --prepare`, lalu minta administrator menginstal berkas unit yang telah ditinjau pada jalur yang dilaporkan. Unit sistem menyebutkan akun tersebut secara eksplisit. Jangan menyiapkan runtime aplikasi sebagai root atau menyalin rahasia ke dalam direktif environment unit. Catatan supervisi privat menyimpan nilai environment runtime yang diperlukan; definisi unit hanya membawa jalur instans.

### Memigrasikan node Linux yang sudah ada {#migrating-an-existing-linux-node}

Daemon yang terkopel memiliki proses aplikasinya sendiri. Transisi pertamanya menuju layanan sistem independen memerlukan restart aplikasi yang terkontrol. Penggantian **backend** berikutnya mempertahankan owner, PID aplikasi, dan binding dependensi runtime. Mengganti owner itu sendiri tetap memerlukan jendela pemeliharaan.

Siapkan salinan tersegel menggunakan executable Node dan dependensi terinstal dari node tersebut. Sebelum menghentikan apa pun, validasikan pembaca bootstrap aplikasi, kesehatan operasional, izin soket privat, identitas supervisor native, dan environment tersimpan. Simpan konfigurasi lama, definisi unit, pendaftaran proyek, dan cadangan SQLite daring; siapkan unit owner/backend baru serta prosedur rollback konkret berdampingan dengan instalasi yang sedang berjalan.

Penggantian owner juga memerlukan pemeriksaan pemulihan aplikasi dingin (cold application recovery) di kedua arah. Jalankan admisi rilis biasa terhadap pendaftaran proyek aktual, input konfigurasi, dan arsip terpilih untuk kandidat maupun rollback. Handle peluncuran yang dipertahankan oleh aplikasi yang sedang berjalan tidak membuktikan bahwa owner baru dapat memuat rilisnya setelah input tersebut berubah. Pemeriksaan serah terima backend yang berhasil saja tidak mengkualifikasi pemulihan tersebut. Selesaikan penyimpangan deklarasi sebelum jendela pemeliharaan; jangan melewati verifikasi digest selama pemulihan.

Anak bootstrap dan pool menggunakan `cwd` yang dideklarasikan aplikasi, dan kembali ke direktori proyeknya jika tidak ada. Berkas persisten berada di sana atau di direktori data yang dikonfigurasi secara eksplisit, tidak pernah di dalam runtime owner yang tersegel. Validasi batasan ini dengan proses anak yang nyata; hash paket yang tidak berubah tidak membenarkan penulisan tak terduga ke pohon runtime yang terinstal.

Pertahankan akun instans, direktori home, dan binding dependensi aplikasi yang sudah ada. Mengubah instalasi lama milik root ke akun lain merupakan migrasi terpisah: hal itu dapat memengaruhi berkas aplikasi, kredensial, dan akses kontainer. Alur otomatis `service install --prepare` tetap mensyaratkan akun non-root untuk instalasi sistem baru. Migrasi yang ditinjau administrator atas instans lama milik root harus secara eksplisit mempertahankan identitas tersebut dan jalur kontrol privatnya; hal ini tidak mengizinkan daemon kedua atau soket bersama.

Selama jendela yang disetujui, nonaktifkan pemantauan berkas (file watching), hentikan aplikasi secara anggun (gracefully), verifikasi bahwa prosesnya telah keluar, lalu hentikan daemon lama. Aktifkan eksekusi residen, pilih runtime tersegel, dan instal kedua layanan yang disupervisi secara independen. Mulai owner sebelum backend. Konfirmasikan inventaris aplikasi awal, kesehatan operasional, sertifikat pemulihan yang siap, cgroup native yang terpisah, dan pengiriman log yang tahan lama sebelum melanjutkan ke node lain.

Rencanakan pengaktifan proses dan kesiapan domain secara terpisah. Pemroses aliran (stream processor) dapat berstatus online sementara ia merekonstruksi jendela observasi yang lengkap; koneksi yang sehat atau PID yang berjalan bukanlah bukti bahwa keluarannya dapat digunakan. Tetapkan anggaran penerimaan (acceptance budget) dari kebutuhan data nyata beban kerja, latensi pengaktifan, dan irama pengambilan sampel (sampling cadence). Misalnya, jendela input lima menit mungkin memerlukan satu menit penuh tambahan pada batas waktunya. Batas waktu kesehatan generik empat menit akan memaksa rollback yang tidak perlu dan menciptakan celah kedua pada input tersebut.

Catat pemeriksaan tertunda terbaru, alasannya, dan waktu tunggu yang telah berlalu. Koneksi yang berhasil di kemudian hari menggantikan galat soket sebelumnya dalam diagnosis; jangan laporkan galat usang tersebut ketika kesehatan domain adalah penghalang sebenarnya. Pertahankan hasil kesehatan asli dan tahan keluaran yang bergantung padanya hingga pemeriksaan tersebut lulus. Jangan pernah memalsukan kelengkapan, memutar ulang prakiraan yang terlewat, atau berulang kali me-restart kolektor yang sehat untuk menghilangkan peringatan jendela data. Sertakan persyaratan kesiapan yang sama dalam verifikasi rollback. Jika pemulihan runtime telah berhasil tetapi kesiapan data masih tertunda, laporkan status tersebut secara terpisah dan verifikasi pemulihan sebelum menutup catatan pemeliharaan.

Rollback memulihkan kepemilikan layanan, konfigurasi, dan runtime yang dipertahankan. Langkah ini harus membuktikan terlebih dahulu bahwa owner baru beserta proses aplikasinya telah berhenti. Pertahankan log yang baru ditulis, konfirmasi replikasi, dan data aplikasi: jangan menimpa mereka dengan snapshot SQLite pra-transisi. Simpan jurnal runtime dan eksekusi dari transisi yang gagal untuk keperluan diagnosis.

Deployment aplikasi jarak jauh mengenali backend terkelola yang mapan dan tersegel melalui runtime terpilih, induk guardian native, dan cgroup owner/backend yang terpisah. Pilihan yang usang atau proses yang tidak cocok akan ditolak. Alur kerja `fleet upgrade` yang terkopel menolak node yang disupervisi secara independen sebelum menghentikan atau mengikat ulang aplikasi apa pun. Gunakan `fleet rollout` untuk backend terkelola jarak jauh yang terdaftar dan `backend upgrade <sealed-runtime>/packages/0/dist` untuk supervisor lokal. Pertahankan bundel framework yang masih dirujuk oleh aplikasi.

## Metadata checksum pada migrasi yang sudah ada {#checksum-metadata-on-existing-migrations}

Menambahkan checksum yang dideklarasikan ke migrasi prosedural yang sudah ada tidak mengubah operasi skemanya. Pemeriksaan kompatibilitas bersama yang digunakan oleh pemilihan dingin (cold selection) dan penggantian backend hanya mengizinkan perubahan ini ketika semua file dan folder migrasi tidak berubah serta sintaks registri yang dapat dieksekusi tetap identik setelah menghapus properti checksum literal tersebut. Nama, urutan, binding `up`/`down` yang diimpor, dan referensi migrasi SQL harus tetap tidak berubah. Entri dinamis, isi yang berubah, hook, pernyataan tambahan, dan penggantian checksum yang sudah dideklarasikan akan ditolak. Inspeksi mengurai registri tanpa mengimpornya atau mengeksekusi kode migrasi.

Guardian versi lama masih membandingkan keseluruhan registri byte demi byte. CLI kandidat menjelaskan batasan ini sebelum melakukan drain apa pun. Gunakan [transisi guardian yang ada](#updating-the-guardian) untuk memasang guardian dengan `migrationChecksumMetadata: 1`, sembari mempertahankan backend yang dipilih, pemilik eksekusi, dan proses aplikasi. Kemudian ulangi `backend upgrade --check` dan transisi backend yang telah ditinjau. Ini tidak memerlukan penggantian pemilik; perubahan kapabilitas pemilik lainnya tetap menjadi operasi pemeliharaan terpisah.

Tidak ada baris riwayat migrasi yang ditulis ulang atau diadopsi oleh pemeriksaan kompatibilitas ini. Checksum null historis tetap berstatus tidak diketahui, termasuk waktu eksekusi aslinya. Rollback ke registri yang lebih lama dapat menghapus deklarasi checksum, tetapi tidak pernah menghapus checksum yang sudah tercatat dari basis data. Runtime yang lebih lama tersebut mungkin tidak dapat memverifikasi deklarasi tersebut; hal ini tidak boleh dilaporkan sebagai bukti integritas baru. Perubahan SQL/skema tetap memerlukan rencana skema terpisah di bawah ini.

## Ekspansi skema yang kompatibel {#compatible-schema-expansion}

Perubahan skema dan penggantian backend adalah operasi yang terpisah. `omnitron backend schema prepare` membaca basis data master yang sedang berjalan dan menyimpan rencana privat; `omnitron backend schema apply` menerapkan atau melanjutkan rencana tersebut di bawah advisory lock Kysera yang sama seperti migrasi Omnitron normal.

Jika launcher aktif lebih lama dari perintah-perintah ini, jalankan kandidat yang telah diverifikasi secara langsung: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Memasang artefak saja tidak memilihnya atau memperbarui launcher yang sedang berjalan. Setelah aktivasi backend berhasil, launcher stabil menggunakan rilis yang dipilih.

Sebelum menyiapkan, aktifkan jembatan kompatibilitas yang mendukung protokol ekspansi skema 1 sambil mempertahankan registri migrasi yang sudah ada. Untuk layanan independen, perbarui guardian ke rilis yang memahami rencana skema. Kedua langkah ini mempertahankan pemilik eksekusi dan proses aplikasi. Backend lawas tanpa protokol kompatibilitas akan ditolak.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Persiapan memasang kandidat tersegel tanpa memilih atau menjalankannya sebagai backend. Mulai Omnitron 0.4.13, langkah ini menggunakan tinjauan kepemilikan baru yang sama seperti serah terima backend: cadangan yang dikenal dan dimiliki secara lokal dapat terus berjalan saat basis data diperiksa. Tinjauan ini tidak membatalkan cadangan maupun mensertifikasi pemulihan. Menerapkan skema tetap memerlukan sertifikat pemulihan idle terkini; tidak ada DDL yang diizinkan hanya oleh persiapan. Rencana tersebut mengidentifikasi kedua hash runtime lengkap, instans, identitas basis data dan skema PostgreSQL yang sebenarnya, isi migrasi yang tidak berubah, registri berurutan, checksum baru yang tepat, riwayat saat ini, dan pemilik yang dipertahankan. Rencana ini tidak berisi kata sandi basis data. Hanya migrasi yang secara eksplisit dideklarasikan sebagai ekspansi kompatibel ke belakang dalam kebijakan kandidat yang telah ditinjau yang memenuhi syarat. Nama file baru saja tidak cukup. Kebijakan 0.4.13 yang dipublikasikan mencakup hasil tanda terima replikasi, riwayat metrik, lease kluster, dan catatan penerimaan pipeline yang nullable. Setiap kandidat mendeklarasikan ekspansi yang didukungnya dalam `schema-expansion-policy.ts`. Rollback runtime mempertahankan kolom aditif beserta datanya. Rollback tidak boleh menjalankan migrasi down yang destruktif untuk menghapus permintaan yang telah ditinjau atau riwayat pemulihan. Kualifikasikan runtime rollback yang dipertahankan terhadap skema yang diperluas dan proyeksi DTO publiknya.

Penerapan memverifikasi ulang instans aktif dan pilihan yang ada. Langkah ini memublikasikan tanda terima kompatibilitas yang tepat secara tahan lama **sebelum** mengeksekusi DDL, lalu memeriksa kembali riwayat pada koneksi terkunci milik Kysera. Akuisisi kunci basis data dibatasi hingga lima detik per kunci dan pernyataan individual hingga enam puluh detik; basis data yang terblokir menghasilkan galat, bukan penantian skema tanpa batas. Interupsi koordinator dapat menyisakan rencana yang telah disetujui: jalankan ulang perintah `apply` yang sama. Penambahan yang sudah di-commit dikenali melalui checksum yang tercatat dan tidak dijalankan ulang. Perubahan riwayat yang tidak terkait, penyimpangan (drift), definisi yang hilang, atau basis data yang berbeda akan menghentikan operasi.

Jurnal daemon kini menyimpan checksum konten baru melalui kolom checksum nullable milik Kysera. Nama yang sudah ada, stempel waktu, dan checksum lawas yang tidak diketahui tetap tidak berubah; hal ini tidak membuktikan keaslian sumber lama secara retroaktif. Inspeksi baca-saja tidak pernah membuat kolom tersebut. Selama penyiapan migrasi, Kysera menambahkannya sembari memegang kunci yang sudah ada. Jurnal yang terpasang dan identitas kunci tetap dipertahankan.

Runtime kompatibilitas menerima riwayat migrasi masa depan hanya ketika tanda terima privat cocok dengan artefak imutabelnya sendiri, isi migrasi asli, identitas basis data, dan setiap checksum masa depan yang teramati. Hal ini juga mendukung restart dingin (cold restart) setelah migrasi di-commit namun koordinator mati sebelum menandai rencana selesai. Baris masa depan yang tidak diketahui atau tanpa checksum akan ditolak. Runtime kompatibilitas tidak dapat melakukan rollback terhadap migrasi yang tidak dimilikinya.

Pada build yang memuat `d52ccdde`, peringatan **Linux storage degraded** menambahkan migrasi PostgreSQL `018_host_storage_alert` pada master dan migrasi `002_host_storage_alert` pada node SQLite. Sebelum ekspansi, jalankan backend kompatibel yang dapat membedakan peringatan yang dihasilkan secara lokal dari peristiwa yang diterima dari node terautentikasi. Omnitron memverifikasi penulis yang dipertahankan dan isi migrasi yang tepat. Peristiwa sebelumnya yang asalnya tidak dapat dipastikan tetap berada dalam riwayat sebagai tidak terverifikasi. Master mengikat skema baru ke kedua runtime tersegel dalam tanda terima lokalnya. Node SQLite menerapkan migrasinya saat startup dan dapat kembali ke backend kompatibel tersebut dengan riwayat lokalnya tetap utuh.
[Diagnostik penyimpanan host](./diagnostics.md#host-storage-health)

Untuk kembali ke jembatan yang dipertahankan, gunakan `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Skema tetap dalam kondisi diperluas. Baik peningkatan maupun rollback memvalidasi ulang rencana yang diterapkan dan basis data; `--schema-plan` bukan merupakan pengesampingan kompatibilitas umum. Simpan rencana, tanda terima, indeks tanda terima, serta kedua rilis tersegelnya selama rollback masih diperlukan.

Mulai Omnitron 0.4.13, instans terkelola yang dihentikan dapat memilih runtime yang terpasang menggunakan bukti terapan yang sama:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Basis data diperiksa melalui lingkungan terkelola privat. Biner rollback asli tetap disematkan; kandidat yang diperbaiki harus mempertahankan pohon migrasi master dan node target secara lengkap. Persetujuan yang dipublikasikan, identitas basis data, urutan registri, checksum, dan riwayat divalidasi ulang. Inspeksi menggunakan sesi PostgreSQL baca-saja. Tidak ada DDL atau persetujuan baru yang tersirat. Persyaratan layanan yang dihentikan secara normal dan tinjauan infrastruktur tetap berlaku. Format tersimpan lainnya, seperti cadangan tidak dikenal yang telah ditinjau, dapat secara independen melarang backend yang lebih lama meskipun skema SQL-nya kompatibel.

Setelah rollback tingkat aplikasi, skema aditif mungkin sudah di-commit. Untuk kandidat yang diperbaiki dengan **definisi migrasi yang identik**, siapkan pengikatan baru dari rencana yang dipertahankan dan telah diterapkan:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Persiapan memverifikasi runtime tersegel asli, identitas basis data, urutan registri, isi migrasi, checksum, dan riwayat eksekusi lengkap. Langkah ini mempertahankan garis dasar asli; checksum lawas yang tidak diketahui tetap tidak diketahui. Menerapkan pengikatan baru mengambil kunci migrasi yang sama dan tidak melakukan DDL ketika ekspansi yang ditinjau sudah selesai. Rencana yang belum selesai harus dilanjutkan terlebih dahulu; migrasi baru, riwayat yang berubah, atau runtime rollback asing akan ditolak. Rencana asli dan tanda terima tetap tersedia untuk audit dan rollback.

Alur kerja ini saat ini mencakup ekspansi PostgreSQL master. Transisi SQLite node lokal, perubahan skema yang destruktif, perubahan urutan, dan penyuntingan isi migrasi yang sudah diterapkan memerlukan peluncuran terpisah. Tidak ada endpoint Console publik yang dapat mengeksekusi rencana skema atau artefak lokal.

## Memperbarui guardian {#updating-the-guardian}

`omnitron backend guardian` mengelola guardian secara independen dari pemilihan backend dan execution owner. Untuk layanan pengguna yang didukung dan layanan sistem Linux milik root yang memenuhi syarat, `omnitron backend guardian prepare` menyimpan sebuah rencana dan `omnitron backend guardian apply` menerapkannya atau melanjutkannya:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Berikan root runtime tersegel ke `guardian prepare`, bukan subdirektori `packages/0/dist`-nya. Direktori hasil kompilasi tersebut merupakan input untuk `backend upgrade`; penginstal guardian menyelesaikan file miliknya sendiri dari manifes runtime. Rollback yang ditinjau menggunakan artefak yang tercatat untuk masing-masing peran ketika rilis-rilis ini berbeda.

Gunakan runtime manajemen yang menyediakan `--check`. Perintah ini membaca rencana yang telah disiapkan dan memeriksa ulang backend yang dipilih, owner, inventaris, operasi tertunda, unit native, serta batas penghentian Linux tanpa memulai transisi. Tinjau `phase: prepared` dan `checked: true` sebelum persetujuan. Rencana yang sudah selesai akan mengembalikan tanda terima sebelumnya dengan `checked: false`, yang bukan merupakan pemeriksaan kesiapan baru. Perintah apply menjalankan pemeriksaan tersebut lagi di bawah lease instalasi.

Setelah meninjau bukti terkini, terapkan rencana yang sama secara terpisah.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jika launcher yang terpasang lebih lama daripada perintah-perintah ini, jalankan executable `node` milik kandidat dan `packages/0/dist/cli/omnitron.js` secara langsung. Persiapan memverifikasi dan menginstal runtime manajemen tersegel, mencatat file unit yang dimuat serta identitas owner/aplikasi saat ini, dan menyimpan rencana privat. Langkah ini tidak menghentikan layanan. Catatan tersebut berisi konfigurasi supervisi asli dan unit untuk pemulihan; jangan mempublikasikan isinya.

Backend yang melayani menyediakan jalur soket publiknya melalui layanan kontrol privat yang terautentikasi. Pembacaan konfigurasi ini tidak memerlukan sertifikat pemulihan. Dengan `backupHandoffProtocol: 1`, rencana tersebut juga mencatat percobaan pencadangan milik lokal secara persis yang boleh dibatalkan oleh transisi. Persiapan dan `--check` hanya memeriksa operasi-operasi ini. Pemulihan (restore), hasil yang tidak diketahui, dan operasi tanpa kepemilikan lokal yang terkonfirmasi tetap menjadi penghalang.

Apply meneruskan referensi yang telah ditinjau ke handoff backend biasa. Sebelum mempersiapkan, dan sekali lagi terhadap checkpoint yang dibekukan sebelum memensiunkan guardian lama, transisi memvalidasi ulang artefak backend yang dipilih dan kontrak adopsi. Percobaan yang sudah selesai diamati tanpa pemutaran ulang; percobaan aktif yang baru atau berubah memerlukan rencana baru. Setelah menguras pencadangan yang disetujui, backend memperoleh checkpoint ketatnya dan mencatat niat aktivasi. Baru setelah itu Omnitron menghentikan pekerjaan OS native milik guardian, mengganti unit serta konfigurasi privatnya, dan memulai guardian baru. Rilis backend yang ada dipulihkan dengan epoch controller baru. Proses owner dan aplikasi tetap berada di pekerjaannya yang terpisah. Permintaan CLI dan Console dijeda saat kontrol backend dipulihkan.

Jika balasan persiapan hilang, rencana tetap berada pada status `preparing` dengan `prepareBinding` SHA-256 yang dipersistenkan, yang mengikat ID rencana, hash runtime, PID, revisi seleksi, izin controller, dan digest konfigurasi (dihapus saat dibatalkan). Melanjutkan rencana yang sama harus mengamati tiket controller aslinya dan binding yang cocok; proses ini tidak pernah mengulang persiapan yang tidak diakui atau menyimpulkan keberhasilan dari balasan yang hilang.

Sebuah pool dapat mendaur ulang worker saat rencana menunggu peninjauan. Jika pemeriksaan baca-saja menolak inventaris yang berubah sebelum pemensiunan, siapkan rencana baru dan tinjau bukti PID dan inventaris yang baru. Simpan tanda terima lama. Perubahan setelah transisi dimulai memerlukan pemeriksaan terhadap fase dan checkpoint aslinya.

Rencana ini dapat dilanjutkan kembali: jalankan perintah `apply` yang sama setelah interupsi koordinator. Perintah ini menolak unit yang berubah, owner yang berbeda, inventaris aplikasi yang berubah, atau aktivasi yang bertentangan. Rencana yang selesai mengembalikan tanda terima aslinya tanpa memulai proses lain; gunakan `omnitron backend status` untuk status saat ini. Untuk kembali ke guardian sebelumnya, siapkan rencana baru untuk runtime tersegel yang dipertahankan. Tidak ada migrasi basis data yang dilakukan, dan pemeriksaan kompatibilitas kandidat backend tetap berlaku.

Penggantian guardian mendukung layanan launchd/systemd pengguna dan layanan sistem Linux milik root dengan unit yang dimuat dan dapat dihentikan secara independen. Untuk cakupan sistem, persiapan memeriksa unit yang terpasang, executable-nya, propagasi penghentian, hook, dan drop-in. Apply memeriksa ulang properti-properti ini dan mempertahankan akun, lingkungan, serta direktori kerja unit tersebut. Siapkan dan tinjau rencana guardian terpisah untuk instalasi yang dibuat sebelum fenced fleet handoff. Pembaruan runtime execution owner tetap memerlukan jendela pemeliharaan aplikasi.

Di Linux, cgroup guardian lengkap hanya boleh berisi guardian dan backend yang tercatat, tanpa turunan yang terisi. Penolakan melaporkan grup relatif dan PID yang diharapkan/diamati secara terpisah dari status grup yang dibekukan atau ambigu. Inspeksi kesehatan dapat memulai proses lain secara singkat di grup root. Selama persiapan, Omnitron dapat menunggu hingga 1,5 detik di antara inspeksi penuh ketika kedua proses asli hadir. Omnitron memverifikasi masa hidup proses yang sama dan menerima rencana hanya setelah proses tambahan tersebut keluar. Jika penolakan berlanjut, periksa PID yang dilaporkan. Proses yang hilang, turunan yang terisi, atau status grup yang ambigu menyebabkan inspeksi gagal. Peninjauan dan apply segera memeriksa cakupan saat ini, termasuk pemeriksaan sebelum menghentikan unit.

Kernel mendefinisikan `cgroup.procs` sebagai himpunan proses tidak berurutan dan dapat mengulang sebuah PID saat pembacaan. Pembaca menormalkan pengurutan dan entri berulang sambil tetap mempertahankan penolakan ketat terhadap proses tambahan atau proses yang hilang. Masa hidup proses, identitas executable, dan keanggotaan cgroup diperiksa secara independen dua kali; normalisasi tidak menghapus pemeriksaan tersebut. Lihat [antarmuka Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Pemantau checkpoint pemulihan mencoba ulang snapshot yang sibuk satu kali setelah 250 ms. Hal ini menghindari pengambilan sampel pengurasan metrik singkat secara berulang pada fase yang sama dalam periode lima detik bersama. Owner yang sibuk tidak pernah disertifikasi: generasi controller, operasi yang sedang berjalan, dan revisi kepemilikan tetap harus sesuai. Status sibuk yang persisten tetap menjadi `pending`, dan menghentikan pemantau akan membatalkan percobaan ulang yang dijadwalkan.

## Batas penghentian owner {#owner-shutdown-boundaries}

Pembaruan owner adalah operasi pemeliharaan yang terpisah dari handoff backend. Kuras aplikasi melalui layanan kontrol owner privat, verifikasi bahwa PID-nya telah keluar, minta penghentian owner secara halus (graceful shutdown), dan tunggu tanda terima bersih yang tahan lama sebelum membongkar atau mengganti layanan native. Waktu habis (timeout) merupakan transisi yang gagal; jangan memulai owner kedua atau melanjutkan ke host berikutnya.

Unit owner systemd baru menggunakan `SendSIGKILL=no` sambil mempertahankan cgroup-nya dan `Restart=no`. Waktu habis penghentian menyisakan proses yang belum terselesaikan untuk pemulihan eksplisit; hal ini tidak mengizinkan penghentian paksa (forced kill). Unit yang sudah terpasang tetap mempertahankan pengaturan lamanya hingga pembaruan unit yang ditinjau. launchd mempertahankan batas waktu OS yang terbatas: selesaikan penghentian halus privat sebelum membongkar pekerjaannya, alih-alih menetapkan batas waktu penghentian sistem tanpa batas.

Owner mencatat tahap-tahap penghentian (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Kesalahan penghentian aplikasi tidak melewatkan upaya penghentian akhir manajer proses. Setiap kegagalan penghentian aplikasi, pengurasan manajer, terminasi, atau langkah persistensi akan mencegah tanda terima bersih; pemanggilan penghentian berulang mempertahankan hasil gagal tersebut. Masa hidup PID native dan grup proses yang kosong tetap harus diverifikasi secara independen. `stopAll` aplikasi publik membiarkan manajer tetap dapat digunakan; hanya owner/siklus hidup yang melakukan penghentian terminalnya. Pertahankan tanda terima yang tidak bersih dan jurnal native. Pemulihan memerlukan bukti tentang masa hidup owner yang tercatat, inventaris aplikasi yang dihentikan, dan grup proses OS yang kosong; mengubah tanda terima saja tidak pernah menjadi bukti. Pertahankan bukti tersebut dan tanda terima asli saat mencatat rekonsiliasi eksplisit.

Rekonsiliasi crash eksplisit mendukung launchd di macOS dan layanan sistem systemd di Linux. CLI menyegel observasi native sebelum pengurasan yang disetujui secara terpisah, lalu memverifikasinya lagi sebelum menerbitkan pengakuan sekali pakai. Persiapan mensyaratkan semua identitas owner sebelumnya yang tercatat terbukti sudah hilang dan tidak ada soket owner yang aktif. Backend/guardian yang masih bertahan dan soketnya tetap berada dalam inventaris tersegel; keduanya tidak menghalangi persiapan rencana yang dapat ditinjau. Keduanya harus dihentikan, bersama dengan semua proses aplikasi dan soket yang tercatat, sebelum pengakuan. Persiapan tidak pernah mengizinkan pengurasan atau memulai owner baru. Owner pengganti memeriksa bukti yang sama di bawah kunci kernel deskriptor warisan (`lockf` di macOS, `flock` di Linux). Keluarnya helper membuat kunci tetap dipegang oleh Node; matinya proses akan melepaskannya tanpa penghapusan file kunci yang kedaluwarsa. Tanda terima tidak bersih yang asli tetap utuh, dan catatan konsumsi yang tahan lama mencegah pemutaran ulang di seluruh publikasi pengakuan yang terinterupsi.

Bukti macOS mengikat domain launchd dan UUID sesi boot, identitas kelahiran PID, turunan yang diamati, grup proses yang dipertahankan, dan soket Unix direktori eksekusi. Ini mencakup worker non-Node. Pagar host dan masa hidup proses berbagi `kern.bootsessionuuid` yang stabil; teks `kern.boottime` lama yang berubah tidak pernah menjadi bukti reboot. Tanda terima lama yang kotor dipertahankan dan dapat diikat ke UUID saat ini hanya melalui rekonsiliasi tersegel yang eksplisit. Tanda terima penghentian lama yang bersih tetap valid untuk startup biasa; perakitan log tetap mempertahankan penulis lama yang masih aktif dan tidak dapat dibandingkan. Kelahiran proses dikumpulkan dalam UTC melalui satu kontrak identitas bersama untuk pemulihan log, bukti owner native, dan koordinasi rollout. Identitas waktu lokal lama tetap ambigu selama PID-nya aktif; mengubah zona waktu pengamat tidak dapat membuktikan kematian proses atau melepaskan pagar pembaruan. Rencana pemulihan macOS baru menggunakan protokol 2, sehingga alat pemulihan sebelumnya menolaknya alih-alih salah menafsirkan identitas UTC. Gunakan alat pemulihan dan owner terkini untuk rencana semacam itu; owner lama memerlukan prosedur pemulihan kompatibel yang ditinjau secara terpisah. Jurnal rollout mempertahankan bidang kelahiran lama bernilai null bersama masa hidup kanonik sehingga backend yang lebih lama secara konservatif mempertahankan penulis aktif selama rollback. Tidak seperti cgroup Linux, grup proses tidak dapat mengungkapkan proses tak tercatat yang melepaskan diri dan berpindah induk (reparented) sebelum observasi. Berikan kohort tercatat yang lengkap dan audit pengurasan secara independen; observasi native yang tidak lengkap akan menolak pemulihan. Pemulihan tidak pernah mengirim sinyal ke proses atau mengadopsi handle-nya. Lihat [prosedur pemulihan CLI](./cli.md#recover-after-an-execution-owner-crash).

## Mengubah perutean log owner {#changing-owner-log-routing}

Unit launchd yang dihasilkan oleh Omnitron saat ini mempertahankan stdout terstruktur bersama dengan stderr; systemd menggunakan jurnal native. Lihat [jurnal owner dan supervisor](./observability.md#owner-and-supervisor-journals) untuk jalur dan batas retensi. Unit launchd yang dihasilkan sebelumnya mungkin masih berisi `StandardOutPath=/dev/null`.

Untuk koreksi khusus pencatatan log, pertahankan runtime owner yang persis sama, executable Node, argumen, lingkungan, dan kebijakan restart. Cadangkan unit yang terpasang dan ubah hanya tujuan stdout-nya. Siapkan rollback sebelum membongkar pekerjaan: mengubah plist di disk saja tidak memperbaiki stdout owner yang sedang berjalan. Hentikan backend dan owner secara halus, verifikasi tanda terima penghentian owner yang bersih, muat ulang pekerjaan yang telah diperbaiki, lalu pulihkan backend dan inventaris aplikasi yang persis sama. Pastikan catatan JSON baru dan stderr mencapai tujuan. Jika startup atau kesehatan aplikasi gagal, hentikan pekerjaan kandidat secara halus dan muat ulang unit yang disimpan dengan runtime tersemat yang sama. Pertahankan basis data dan data eksperimen; jangan memulihkan snapshot basis data yang kedaluwarsa di atas penulisan baru. Penghentian owner yang tidak pasti memerlukan rekonsiliasi, bukan owner kedua secara otomatis.

## Klien RPC berumur panjang {#long-lived-rpc-clients}

Backend juga terhubung kembali ke pemilik eksekusi residen setelah soket privat terputus. Setiap koneksi memeriksa ulang kepemilikan dan izin soket, lalu memverifikasi identitas pemilik sebelum mengirim kursor peristiwa yang dipertahankan, konfirmasi (*acknowledgment*), atau mutasi. Pemilik yang berbeda tidak pernah diadopsi secara otomatis. Polling observasi menggunakan transportnya sendiri dengan batas waktu permintaan empat detik; permintaan pemantauan yang lambat tidak dapat menumpuk polling yang terbengkalai atau mengganggu operasi aplikasi yang berjalan lama. Kegagalan konfirmasi memunculkan diagnostik terpisah dari kegagalan observasi. Keduanya terselesaikan setelah operasi yang bersangkutan berhasil.

Permintaan observasi yang berlangsung bersamaan berbagi operasi tertunda yang sama. Mengaktifkan pemutaran ulang (*replay*) menunggu operasi tersebut selesai, termasuk persistensi dan konfirmasi, alih-alih kembali lebih awal karena polling berkala sudah berjalan. Penulisan atau konfirmasi yang gagal tetap meninggalkan rekaman di jurnal pemilik dan memunculkan diagnostik pengiriman; selesainya suatu observasi saja bukanlah bukti pengiriman yang tahan lama (*durable*).

Klien yang dikembalikan oleh `createDaemonClient()` dan klien TCP armada (*fleet*) terhubung kembali pada pemanggilan berikutnya setelah koneksi backend terputus. *Handle* layanan yang diperoleh melalui `client.service(name)` tetap dapat digunakan: setiap pemanggilan me-resolve layanan terhadap koneksi saat ini. Netron tetap menangani penemuan layanan, serialisasi, properti jarak jauh, dan transport aliran (*stream*).

Pemanggilan `Netron.connect(address)` yang berulang atau bersamaan berbagi satu *peer* persisten pada instans tersebut. Penggantian eksplisit membatalkan jadwal koneksi ulang yang sudah usang. Prinsipal yang terpisah atau koneksi yang dimiliki secara independen memerlukan instans Netron terpisah dengan ID unik.

*Handshake* transport biner memiliki masa berlaku terbatas. Pemutusan koneksi langsung menolak koneksi yang belum selesai; menghentikan Netron membatalkan *handshake* yang tertunda dan timer koneksi ulang. Pemutusan koneksi yang terlambat dari koneksi sebelumnya tidak dapat menghapus *peer* pengganti dengan identitas yang sama.

Pemanggilan yang sudah terkirim ketika koneksi gagal langsung ditolak dengan `TransportLostError`, termasuk `pendingPacketId`-nya. Ini adalah hasil yang tidak diketahui, bukan batas waktu permintaan habis (*timeout*). **Pemanggilan ini tidak pernah diputar ulang secara otomatis:** respons yang hilang tidak membuktikan bahwa mutasi tidak di-commit. Periksa ID operasi atau status saat ini sebelum memutuskan apakah akan mengirim ulang. Aliran langsung (*live stream*) dan referensi yang dimiliki oleh koneksi lama harus dibuka kembali oleh konsumernya.

Selama serah terima yang teratur, permintaan dan tugas baru menerima penolakan `SHUTTING_DOWN` secara eksplisit sementara pekerjaan yang sudah diterima diselesaikan. Pemutusan paksa tetap dapat membuat balasan tidak tersedia. Pengiriman log dan metrik yang dipersistensikan merupakan protokol terpisah: jurnal/outbox mempertahankan ID asli hingga *commit* basis data dikonfirmasi, sehingga konfirmasi yang hilang dapat diputar ulang dengan aman. Lihat [penangkapan, persistensi, dan pemutaran ulang](./observability.md#capture-persistence-and-replay). Pemanggilan RPC umum, aliran langsung, dan *event handler* arbitrer tidak mendapatkan pengiriman yang tahan lama hanya dari penyambungan ulang transport.

Perbarui konsumer yang berjalan lama ke klien ini sebelum mengandalkan penggantian backend. Memperbarui backend tidak dapat menggantikan kode klien yang sudah dimuat di proses lain; konsumer lama yang mempertahankan proksi layanan mentah memerlukan restart terkontrol secara terpisah dengan dependensi yang telah diperbarui. Sematkan (*pin*) dependensi tersebut secara independen dari backend, terutama untuk aplikasi yang memiliki pemeriksaan integritas runtime terdaftar.

## Probe soket berumur pendek {#short-lived-socket-probes}

Titan PM memeriksa berkas soket Unix lama sebelum mempertimbangkan penghapusannya. Koneksi aktif tetap terbuka hingga sapaan server pertama, EOF, atau batas waktu 250 ms; hanya `ECONNREFUSED` eksplisit pada jalur lama yang tidak memiliki pemilik yang mengizinkan penghapusan. Hal ini mencegah penutupan seketika sebelum aplikasi yang dipertahankan mengirim sapaannya selama proses startup backend.

Netron juga membatalkan sapaan yang belum terkirim ketika koneksi ditutup dan mengamati hasil penulisannya. Penutupan pra-*handshake* yang memang diharapkan dicatat sebagai peristiwa debug; kegagalan penulisan pada koneksi yang terbuka merupakan kesalahan dengan `connectionId`, transport, dan `phase: handshake`. Jangan meredam semua kesalahan penulisan transport: RPC aplikasi yang gagal memerlukan penilaian pengirimannya sendiri.

## Operasi yang terputus {#interrupted-operation}

Periksa kesalahan dari perintah asli serta direktori eksekusi privat sebelum mengambil tindakan. Jangan pernah mencetak atau memublikasikan isi checkpoint: isinya mencakup konfigurasi yang telah di-resolve dan variabel lingkungan.

| Status | Tindakan |
| --- | --- |
| Membutuhkan status baca-saja saat RPC publik tidak aktif | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` melaporkan fase, `previousAdoptionChecked`, dan `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared`, atau `unconfirmed`) tanpa mengubah status |
| Sudah dipersiapkan, backend asli belum berhenti | `omnitron backend abort /absolute/private/handoff-ID.json` melanjutkannya kembali |
| Backend berhenti atau kandidat gagal; tidak ada backend yang aktif | `omnitron backend recover /absolute/private/handoff-ID.json` memulihkan artefak sebelumnya dengan epoch baru |
| Penerus sudah siap, tetapi publikasi pilihan terputus | `backend recover` memvalidasi artefak, pemilik, epoch, dan inventarisnya, lalu mengonfirmasi proses yang sudah ada tersebut |
| Penahanan `prepared` pengguna macOS terkelola setelah sumber yang dipulihkan memublikasikan `ready` lalu keluar | `omnitron --json backend recover --certified-source --check`, lalu `--review <sha256>` untuk mengarsipkan penahanan yang belum terkonfirmasi dan mengotorisasi kelanjutan rilis yang sama |
| Penanda backend milik proses aktif yang tidak terkait atau milik backend aktif asli | Pemulihan menolak pengambilalihan; periksa proses tersebut atau batalkan persiapan yang belum berhenti |
| Pemilik mati, inventaris berubah, atau checkpoint usang | Pemulihan otomatis ditolak; rekonsiliasi status aplikasi yang sebenarnya sebelum merencanakan pemeliharaan |
| *Commit* jurnal tidak pasti | Pemulihan membaca izin tahan lama (*durable grant*) sebelum menyiapkan epoch lain |

Checkpoint pemulihan mendeskripsikan suatu penggantian tertentu, bukan cadangan status proyek yang diperbarui terus-menerus. Checkpoint tersebut tidak boleh diputar ulang setelah terjadi perubahan konfigurasi atau aplikasi yang tidak terkait.

Untuk instalasi pengguna macOS terkelola di mana backend sebelumnya keluar sementara pemilik tetap berada dalam status `prepared`, pemulihan *prepared-source* memerlukan guardian pengganti yang mengumumkan `preparedSourceRecoveryProtocol: 1`. Penggantian guardian memverifikasi PID yang telah keluar sekaligus supervisi launchd yang sudah dilepas (*unloaded*) di antara `bootout` dan `bootstrap`, serta mencatat `started` sebelum `bootstrap` agar melanjutkan langkah yang terputus tidak pernah mengeluarkan pemanggilan `bootout` atau `bootstrap` ganda. Dalam penahanan tahan lama (*durable hold*), guardian hanya membatalkan tiket asli yang belum di-commit tersebut dan meminta satu tiket pengganti dengan `controllerId` yang dipersistensikan alih-alih mencoba ulang konfirmasi yang hilang.

Saat memverifikasi infrastruktur yang dipulihkan pada serah terima `preparedSource`, probe kesehatan Docker yang membeku karena habis waktu (`exitCode: -1`) hanya dapat digantikan oleh probe berikutnya yang berhasil (`exitCode: 0`) jika ID kontainer, `startedAt`, status berjalan/sehat identik, serta stempel waktunya terus maju secara ketat. `omnitron backend
installation --recovery` memisahkan pemeriksaan lingkungan dari pemeriksaan penulis (*writer*) dan melaporkan kategori `stateMismatch` yang tepat (`readiness`, `probe-identity`, `probe-time`, `state`, atau `missing`). Selama kelanjutan `--certified-source`, rotasi kumpulan *worker* hanya diizinkan jika keanggotaan aplikasi, generasi, pemantauan (*watch*), dan jumlah *worker* cocok serta adopsi infrastruktur asli telah diverifikasi ulang.

## Diagnostik dan akses {#diagnostics-and-access}

`omnitron status --json` menyertakan `execution`; `omnitron backend status --json` melaporkan PID/identitas pemilik, epoch pengendali, fase, usia observasi, dan pemblokir. Koneksi pemilik yang hilang membuat status aplikasi tidak diketahui. Backend tidak menyimpulkan bahwa aplikasi berhenti hanya dari kegagalan saluran kontrol. `execution.connection` melaporkan `connected`, `unavailable`, atau `owner-changed`, stempel waktu observasi terakhir yang berhasil, dan kesalahan konkret. Observasi yang berusia lebih dari lima detik dianggap tidak tersedia bahkan sebelum permintaan yang gagal selesai dikembalikan. `omnitron backend status` menggunakan titik akhir status kontrol independen jika inventaris aplikasi tidak dapat dibaca. Console Settings → General menampilkan informasi koneksi yang sama beserta PID guardian supervisi independen; bilah statusnya menandai jumlah aplikasi yang dipertahankan sebagai usang (*stale*) dan memeriksa keterjangkauan backend secara independen.

Ketika pemilik dan backend sama-sama mengandung `df0cf685`, polling status rutin dan pemeriksaan serah terima saling bertukar identitas proses, status kesehatan, dan kursor peristiwa. Permintaan untuk keluaran terbaru suatu aplikasi membaca bagian akhirnya (*tail*) sesuai permintaan. Selama peningkatan bergulir (*rolling upgrade*), *peer* yang lebih lama terus menggunakan inventaris lengkap. Perintah `omnitron logs` biasa tetap membaca rekaman yang tertangkap, termasuk riwayat yang dipertahankan.

Buffer observasi langsung yang terbatas milik pemilik menyimpan 10.000 peristiwa. Ini bukan arsip log yang tahan lama. Pasangan pemilik/backend yang telah diperbarui menangkap rekaman aplikasi secara penuh dalam jurnal SQLite privat, lalu mengonfirmasi ID dan konten persisnya hanya setelah *commit* basis data dan proyeksi berkas selesai. `capture: legacy-owner` mengidentifikasi jalur volatil yang lebih lama, yang pesan log langsungnya dapat terpotong hingga 4.096 karakter; pembaruan backend saja tidak dapat memperbaikinya. Observasi langsung yang belum dikonfirmasi dapat diputar ulang setelah penggantian, dan luapan buffer tetap menjadi diagnostik yang terlihat. Gunakan [status ingesti](./observability.md#interpreting-diagnostics) dan tanda terima replikasi untuk menilai pengiriman yang tahan lama secara independen dari buffer langsung.

Peran manusia *viewer*, *operator*, dan *administrator*, ditambah identitas pengamat *mesh* eksplisit, dapat membaca status backend. Aktivasi artefak memerlukan soket Unix administrator lokal. Administrator HTTP tidak dapat memperoleh alamat kontrol privat tersebut. Netron menegakkan kebijakan metode untuk identitas pemanggil. CLI lokal menggunakan identitas administrator yang diotorisasi OS pada soket Unix. Console menggunakan akun yang masuk melalui HTTP dan WebSocket. Jalur artefak yang dapat dieksekusi hanya diterima melalui antarmuka administratif lokal.

Topologi aplikasi lokal tetap berada di pemilik. Transport backend publik terhubung kembali melintasi pembaruan. Konsumer eksternal langsung dari layanan aplikasi yang diekspos pada transport Netron daemon sebelumnya tidak secara otomatis diteruskan ke pemilik; validasi integrasi tersebut sebelum mengaktifkan eksekusi residen.

`OMNITRON_HOME=/absolute/instance` memilih direktori status daemon yang terisolasi untuk pengujian atau instans yang dikonfigurasi secara terpisah. Kontainer Console memiliki nama dan label kepemilikan yang spesifik per instans; instans bawaan mempertahankan `omnitron-nginx`. Kontainer lama harus membuktikan kepemilikan melalui *mount* konfigurasinya sebelum dapat diganti atau dihentikan. Penghentian instans tanpa Console yang diaktifkan tidak pernah menghapus kontainer Console. Jalur aplikasi dan infrastruktur *stack* tidak dipetakan ulang; *listener* dan konfigurasi infrastruktur yang berbeda tetap diperlukan. Jangan mengubah `HOME` shell untuk mengisolasi daemon.

## Meningkatkan armada backend terkelola {#upgrade-a-fleet-of-managed-backends}

Pengendali mandiri dapat mendistribusikan dan mengaktifkan backend Omnitron pada hingga 128 server Linux jarak jauh yang terdaftar dengan pengawasan systemd independen. Semua target harus memiliki kunci host SSH yang disematkan (pinned), pemilik eksekusi yang sehat, dan guardian yang mengiklankan `kernelHandoff@1`. Pengendali memperbarui server sesuai urutan yang diminta dan memverifikasi setiap serah terima sebelum menghubungi server berikutnya untuk aktivasi. Proses aplikasi tetap berada pada pemiliknya yang ada.

Perencanaan armada menjalankan `backend upgrade --check` standar milik kandidat pada setiap node. Oleh karena itu, CLI, Console, dan peningkatan lokal menggunakan kontrak pemilik, cakupan basis data teratestasi, dan aturan kompatibilitas migrasi yang sama. Worker mandiri memeriksa registri SQLite miliknya; pengendali atau worker yang terdaftar juga memeriksa registri PostgreSQL. Metadata checksum yang kompatibel memerlukan guardian yang dapat memverifikasinya. Perubahan skema yang sebenarnya tetap memerlukan transisi basis data secara terpisah; armada tidak menerapkan migrasi atau melewati penolakan guardian. Supervisor memvalidasi ulang identitas kandidat dan identitas aktif saat menerapkan rencana yang telah ditinjau.

Untuk guardian yang lebih lama, kualifikasikan transisinya pada Linux native sebelum jendela pemeliharaan. Jalankan fixture repositori pada host native yang terisolasi atau gunakan alur kerja **Qualify a managed backend handoff** dengan commit serving dan kandidat lengkap serta versi Node target yang tepat. Publikasi GitHub dan npm tidak diperlukan untuk kualifikasi dari sumber lokal yang terverifikasi. Hasilnya harus mengidentifikasi artefak dan peran runtime yang diuji secara tepat; pengujian berbasis kontainer saja tidak mengkualifikasi pengawasan layanan native. Pengujian ini memulai aplikasi, mengganti guardian, memverifikasi identitas pemilik, serta menguji pembaruan dan rollback backend sambil memeriksa permintaan dan log aplikasi.
Skenario native lengkap meningkatkan guardian terlebih dahulu, lalu memverifikasi penggantian dan rollback backend di bawah guardian tersebut, pemulihan dari crash, serta rollback guardian dengan koordinator yang terinterupsi. Skenario `--backend-only` yang terpisah sengaja mempertahankan guardian asli dan hanya mengkualifikasi operasi yang lebih sempit tersebut.

Fixture native yang sama juga mengkualifikasi penggantian pemilik eksekusi dengan `--owner-roundtrip`. Fixture ini memverifikasi bahwa jejak yang ditinjau hanya berisi aplikasi penghitung privatnya dan tidak ada kontainer yang dimiliki, lalu menggunakan penghentian stack terikat-digest biasa. Operasi yang sama bekerja dengan backend lama yang dipertahankan dan kandidat; fixture ini tidak mengkualifikasi ekstensi retensi infrastruktur yang terpisah. Fixture ini memastikan penonaktifan bersih pemilik lama, memilih kandidat melalui CLI publik, dan memulai ulang layanan OS pengujian yang unik. Stack harus tetap berhenti sampai ada perintah mulai secara eksplisit. Fixture mengulangi urutan tersebut untuk rollback, membandingkan jurnal migrasi yang ada secara persis, dan memeriksa bahwa setiap proses pengujian yang tercatat telah keluar. Jurnal produsen dibandingkan dengan baris log SQLite yang tahan lama di kedua perubahan pemilik: stempel waktu dan teks multibaris harus cocok, tanpa kehilangan atau duplikat. Setiap layanan pemilik/guardian Linux privat dibatasi hingga 2 GiB memori, satu CPU, dan 128 tugas, termasuk turunannya.
Skenario ini memerlukan jeda aplikasi pada instalasi nyata; serah terima backend yang berhasil tidak mengkualifikasi penggantian pemilik.

Pemilik eksekusi, guardian, dan serving backend dapat menggunakan tiga runtime yang berbeda. Amati setiap peran secara independen dan kualifikasikan kombinasi tepatnya dengan `--initial-guardian` dan `--initial-backend`; keduanya menggunakan artefak pemilik secara default jika dihilangkan. Rollback memulihkan setiap peran aslinya. Misalnya, dari root repositori:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Untuk menguji stack pengembangan dan rilis aplikasi yang disematkan melalui penggantian pemilik yang sama, tambahkan `--application-sdk <installed-package>` dan `--application-sdk-commit <full-sha>` ke perintah tersebut. Ambil SHA dari rilis aplikasi yang telah ditinjau. Sebelum membuat layanan, fixture memverifikasi nama paket yang terinstal, stempel build yang bersih, dan commit. Hasilnya mencatat commit kerangka kerja aplikasi bersama commit pemilik eksekusi dan hash artefak. Hal ini mendukung SDK aplikasi yang dirilis secara independen dari pengendali.

Gunakan artefak sekali pakai yang tersegel yang dibangun untuk host dan versi Node tepatnya. Fixture menggunakan data aplikasi privat dan job launchd/systemd yang unik. Linux memerlukan izin untuk membuat layanan sistemnya yang terisolasi. Kualifikasi GitHub native mencakup penggantian pemilik dan rollback dengan versi sebelumnya dan kandidat yang dipilih; pemilik serving yang diberi versi terpisah tetap perlu diperiksa kombinasi perannya secara tepat sebelum aktivasi.

Untuk proyek yang membutuhkan pengendali MASTER, gunakan fixture yang sama dengan `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Ini adalah mode terpisah dari `--owner-roundtrip` dan `--backend-only`. Berkas JSON tersebut harus memiliki kepemilikan yang sah, berupa berkas reguler, berizin 0600, serta berisi nilai `port` dan `httpPort` yang eksplisit. Siapkan basis data PostgreSQL loopback terpisah dan teruskan URL-nya sebagai `OMNITRON_DATABASE_URL`. Skenario mengekspor `managedMasterScenario(context)`, menggunakan `context.createClient()` untuk layanan publik, mendaftarkan PID anaknya dengan `context.track(...)`, dan mengembalikan `{ success: true }` hanya setelah seluruh asersinya lolos. Fixture umum memiliki siklus hidup dan pembersihan pemilik/guardian native; skenario tidak boleh meluncurkan daemon anonim lain atau menduplikasi migrasi. Fixture basis data/penyimpanan eksternal tetap menjadi tanggung jawab pemanggil. Variabel `DOCKER_HOST` Unix yang eksplisit diteruskan ke runtime native dengan pemilih konteks/TLS Docker yang bersaing dibersihkan.

Berkas unit OS fixture dibuat secara eksklusif dan dilacak berdasarkan identitas, isi, dan izinnya. Rencana guardian yang diperiksa hanya mengotorisasi penggantian yang persis sama; pembersihan akan menolak berkas yang telah diganti. Hal ini melindungi layanan yang tidak terkait bahkan ketika penyiapan atau transisi terinterupsi. Alat-alat ini adalah alat kualifikasi terisolasi, bukan jalur aktivasi produksi alternatif.

Probe ketersediaan yang gagal mencatat fase transisinya, hasil serta durasi HTTP dan RPC pemilik secara terpisah, identitas proses yang dikembalikan, serta penundaan event-loop pengamat. Periksa `availability-probe-failed` pada keluaran eksekusi dan `probe-failures.jsonl` di direktori fixture yang dipertahankan. Aplikasi juga melaporkan penulisan lambat untuk bukti log yang diharapkan fixture. `availability-final` dan `availability-summary.json` yang dipertahankan tetap menyimpan jumlah probe bahkan ketika fase berikutnya gagal. Koordinator yang terinterupsi menyimpan stdout, stderr, dan galat terminalnya dalam `coordinator-result.json`; anggaran checkpoint 180 detiknya mencakup verifikasi artefak lengkap. Kegagalan proses anak dilaporkan segera alih-alih dicoba ulang sebagai kesiapan. Batas waktu probe HTTP dan RPC tetap tidak berubah. Kegagalan ketersediaan tetap menolak kualifikasi meskipun transisi siklus hidup berhasil; retensi log lengkap merupakan pemeriksaan terpisah.
Gunakan [prosedur transisi guardian](#updating-the-guardian) untuk instalasi satu kali. Serah terima armada dimulai hanya setelah guardian mendukung protokol tersebut. Runtime manajemen pertama harus diinstal melalui jalur native yang dikualifikasikan secara terpisah, alih-alih meminta guardian yang lebih lama melakukan serah terima armada yang tidak didukung.

### Publikasikan batch ke controller {#publish-the-batch-to-the-controller}

Bangun dan kualifikasi commit Git bersih yang sama untuk setiap arsitektur Linux yang berbeda dan versi Node yang tepat di dalam fleet. Impor direktori tersegel di bawah akun daemon controller. Pipeline rilis dapat menjalankan langkah ini satu kali per varian. Beberapa server dapat menggunakan kembali satu build yang sama.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Katalog privat mencatat commit sumber, platform target dan versi Node, SHA-256 runtime, SHA-256 arsip terkompresi, serta jumlah byte. Impor berulang untuk build yang sama aman dilakukan. Runtime yang berbeda untuk commit dan target yang sama mengharuskan penyelesaian ketidaksesuaian build terlebih dahulu. Publisher dapat menerima arsitektur asing tanpa mengeksekusi biner Node di dalamnya. Hanya publisher lokal yang dapat menyediakan path sistem berkas.

Node penerima memvalidasi entri arsip sebelum ekstraksi dan memulihkan izin setiap berkas reguler yang telah divalidasi sebelum memverifikasi hash runtime tersegel. Bit eksekusi tetap identik bahkan ketika layanan menggunakan `umask 077`; penerima tidak mengubah mask di tingkat proses. Bit mode khusus, entri yang dapat ditulis oleh grup/lainnya, tautan di luar struktur arsip yang divalidasi, serta perubahan kepemilikan akan ditolak. Distribusi tidak mengubah runtime yang dipilih maupun memulai backend.

### Distribusikan, tinjau, dan aktifkan {#distribute-review-and-activate}

Untuk canary yang diikuti oleh produksi, gantikan dengan commit 40 karakter yang sebenarnya dan nama node yang terdaftar. Tanpa argumen node, controller memilih semua node jarak jauh yang terdaftar berdasarkan urutan nama. Controller lokal memiliki prosedur handoff tersendiri.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Untuk batch yang telah terkualifikasi dalam jendela terjadwal, distribusi, kualifikasi, dan aktivasi dapat diminta melalui satu perintah.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Dengan `--stage`, controller mencocokkan setiap runtime yang sedang melayani dengan varian katalog yang tepat, mentransfernya melalui koneksi SSH yang terdaftar, dan meminta instalasi penerima untuk memverifikasi serta menyimpannya. Staging mempertahankan pilihan yang sedang aktif. Hilangkan `--stage` untuk memeriksa build yang sudah terpasang melalui `omnitron backend install <runtime>`. Satu target yang terblokir mencegah aktivasi seluruh rencana. Rencana yang berhasil mencatat artefak rollback yang tepat, kandidat, revisi pilihan saat ini (`preflightSelectionRevision`, yang dicetak oleh `fleet rollout status` dan ditampilkan di Console pada **Owner and rollback details**), PID backend, pemilik, dan inventaris aplikasi. Rencana ini juga mengikat digest konfigurasi efektif serta ID dan revisi operasi pencadangan yang tepat. CLI dan Console menampilkan izin pembatalan tersebut sebelum penerapan; arsip pencadangan yang telah selesai tetap dipertahankan. Jika transisi sistem Linux skema-5 yang belum dicoba telah diselesaikan secara independen melalui instalasi langsung, rekonsiliasikan dengan `fleet rollout system-transition observe-external <inboxId> --review <sha256>` dan hentikan entri jurnal `pending: 'prepare'` yang usang dengan `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Di Console, buka **Nodes → Managed backend updates → Plan update**. Pilih commit katalog dan pilih server dalam urutan canary, atau pilih secara eksplisit **All registered remote nodes**. Pilihan yang kosong tidak mengotorisasi seluruh fleet. Aktifkan **Stage from controller catalog** jika distribusi diperlukan. Tinjau hasil per server dan pilih **Apply reviewed plan**. URL Nodes `?rollout=<plan-id>` dan `fleet rollout status <plan-id>` merujuk pada operasi tersimpan yang sama. CLI dan Console menampilkan status batch secara keseluruhan dan hasil setiap target. Jika persiapan terblokir, periksa target yang terdampak di Console atau `data.targets[].reason` miliknya pada `omnitron --json fleet rollout status <plan-id>`. Alasan tersebut menjelaskan pemeriksaan yang gagal. Misalnya, jika guardian melaporkan ada operasi yang sedang berlangsung, periksa operasi tersebut sebelum menyiapkan rencana baru. Tanda terima asli tetap tersedia di bawah ID-nya.

Panel bundel sumber ruang kerja lanjutan melaporkan operasi legacy yang terpisah. Setelah setiap handoff yang berhasil, controller memeriksa kesiapan aplikasi dan identitas pemilik lalu melanjutkan ke server berikutnya. Jika prosedur penerimaan Anda juga mengharuskan watermark replikasi bergerak maju, transaksi publik berhasil, atau operator memeriksa hasilnya, gunakan satu rencana untuk canary. Selesaikan pemeriksaan tersebut sebelum mengirimkan rencana kedua untuk server yang tersisa. Sesi administratif dapat menyiapkan, memulai, dan merekonsiliasi rollout. Akses baca memungkinkan operator dan viewer mengikuti progres. Setiap operasi server memeriksa ulang otoritas administrator yang menginisiasi.

Rotasi pool yang sehat dapat mengubah PID atau digest inventaris setelah kualifikasi. Jika pengiriman belum dimulai, buat rencana baru dan tinjau identitas terbarunya. Simpan tanda terima asli untuk audit. Penolakan karena data usang bukan bukti bahwa aktivasi terjadi atau rollback berjalan. Setelah pengiriman, periksa ID asli. Ikuti operasi yang masih berjalan dan rekonsiliasikan hasil yang tidak pasti sebelum membuat rencana lain.

Pemulihan otomatis mengikuti grant controller yang telah terbukti dari penerusnya dan mempertahankan konfigurasi yang telah ditinjau. Daftar pembatalannya kosong: rollback tidak dapat membatalkan pencadangan yang dimulai setelah tinjauan asli. Percobaan aktif yang baru harus selesai sebelum rollback dapat melakukan drain. Rencana historis tanpa penerimaan pencadangan yang ditinjau tetap dapat dibaca, tetapi tidak dapat diaktifkan; siapkan rencana baru untuk protokol saat ini.

### Kembalikan node yang telah diterima {#reverse-an-accepted-node}

Kembalikan target sehat yang telah berhasil diterima menggunakan ID rencana baru. Sebutkan tepat satu node dan gunakan commit sumber lengkap sebelumnya. Runtime yang dipertahankan sudah terpasang, sehingga hilangkan `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Periksa JSON sebelum menerapkan. Pastikan hanya ada tepat satu target yang siap serta identitas pemilik dan PID tidak berubah. Nilai `previous` harus cocok dengan runtime yang diterima. Nilai `candidate` harus cocok dengan SHA-256 lengkap yang disimpan untuk node tersebut di tanda terima maju. JSON menampilkan hash lengkap.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jika kesiapan mengalami penurunan, hentikan pembaruan lebih lanjut dan periksa pilihan, pemilik, serta inventaris. Rekonsiliasikan tanda terima yang tidak pasti terlebih dahulu. Rekonsiliasi mengamati hasil tanpa membalikkannya. Rencana pembalikan yang ditolak memerlukan prosedur pemulihan berpagar yang ditinjau secara terpisah.

### Ikuti batch atau pulihkan handoff yang terputus {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Perencanaan mengembalikan sebuah ID sementara kualifikasi terus berjalan. Dengan `--apply`, CLI menunggu kualifikasi selesai sebelum mengirimkan identitas yang telah ditinjau. Gunakan `--json` untuk otomasi dan `--request-id <uuid>` ketika pemanggil membutuhkan perencanaan yang idempoten. ID yang sama mengikat commit yang diminta, pilihan node, dan pilihan staging. Menutup klien setelah pengiriman tetap membiarkan pekerjaan yang diterima berjalan di controller.

Saat aktivasi gagal, controller berhenti mengirim ke node berikutnya dan mencatat hasil yang diamati. Sebelum pengiriman, penolakan membiarkan runtime petahana tetap berjalan. Target berstatus `failed` dapat menggambarkan runtime asli, PID, dan revisi pilihan yang tidak berubah. Target berstatus `rolled-back` memerlukan bukti aktivasi yang diikuti oleh pengembalian ke runtime sebelumnya yang telah disematkan. Sekadar melihat artefak sebelumnya tidak membuktikan terjadinya rollback.

Kandidat yang telah dikonfirmasi dengan kesiapan yang gagal dapat diserahkan kembali ketika guardian masih memverifikasi kepemilikan. Node yang sebelumnya berhasil tetap mempertahankan versi yang telah diterimanya. Oleh karena itu, sebuah batch dapat berstatus `failed` sementara target sebelumnya berstatus `succeeded` dan target berikutnya tidak pernah dikirim. CLI dan Console menyimpan hasil per target ini, termasuk hasil rekonsiliasi yang otoritatif ketika pembacaan lanjutan tidak tersedia.

Tanda terima `uncertain` pasca-pengiriman memblokir rollout baru hingga rekonsiliasi memeriksa bukti langsung. Rekonsiliasi mengamati node tanpa memutar ulang handoff atau memperbaiki aplikasi yang tidak sehat. Jika identitas tidak dapat dibuktikan, operasi tetap berstatus tidak pasti. Setelah meninjau hasil terminal, buat rencana baru untuk node yang tersisa.

Klaster multi-controller terpilih memerlukan fencing di sisi penerima antar-leader; alur kerja ini menolak pengiriman dalam konfigurasi tersebut. Meningkatkan execution owner, mengubah versi Node, atau menerapkan perubahan skema masing-masing memerlukan transisi yang terkualifikasi secara terpisah. Kontainer Console lokal mengikuti prosedur publikasi controller-nya.

### Pelestarian berkas unit layanan {#service-unit-file-preservation}

Pemulihan systemd mempertahankan pemilik dan bit izin berkas layanan yang telah ditinjau, termasuk di bawah umask proses yang restriktif. Pemulihan ini menulis berkas reguler sementara secara eksklusif, melakukan flush, memeriksa ulang identitas dan konten asli, lalu mengganti berkas secara atomik dan melakukan flush pada direktorinya. Symlink di salah satu path atau perubahan bersamaan akan menolak penggantian tersebut alih-alih mengikuti tautan.
