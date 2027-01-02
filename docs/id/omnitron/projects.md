---
id: "id/omnitron/projects"
slug: "/id/docs/omnitron/projects"
title: "Proyek dan stack"
description: "Buat atau daftarkan proyek Xec dan Kysera, jalankan perintah satu kali, dan awasi aplikasi di lingkungan bernama."
locale: "id"
canonicalId: "omnitron/projects"
canonicalSha256: "437292505b634d78"
---

# Proyek dan stack {#projects-and-stacks}

Daftarkan repositori sekali saja. Sebuah proyek memiliki aplikasi dan pustaka internalnya;
sebuah stack memilih aplikasi, infrastruktur, dan penempatan untuk satu lingkungan bernama.
`local`, `test`, `stage`, dan `prod` adalah nama stack biasa, bukan proyek terpisah.
Sebuah stack dapat berjalan pada satu mesin atau menjangkau beberapa node, menggabungkan proses, kontainer,
dan layanan eksternal yang dikonfigurasi secara eksplisit.

| Batas | Memiliki | Tidak menyiratkan |
| --- | --- | --- |
| Proyek | Repositori, definisi aplikasi, pustaka internal, konfigurasi stack | Satu server atau satu lingkungan |
| Stack | Pemilihan aplikasi, override layanan, node, kebijakan deployment | Proyek baru atau salinan kode sumber |
| Penempatan | Aplikasi/layanan tertentu pada node fisik | Kepemilikan atas seluruh stack |
| Koneksi layanan | Tujuan dan kredensial eksplisit milik konsumen | Izin untuk men-deploy atau menghentikan penyedia |

Simpan kode internal bersama di dalam paket workspace. Ambil pustaka dengan versi independen
dari [registri paket Omnitron](../getting-started/package-registry.md) dan kunci versinya. Checkout pengembangan adalah
override lokal yang eksplisit, bukan dependensi produksi pada sistem berkas repositori lain.

## Pilih proyek berdasarkan beban kerjanya {#choose-a-project}

Omnitron 0.4.15 menyediakan pilihan independen untuk otomasi, penyimpanan, dan pengawasan di **Projects → Create project**. Pilih tugas di bawah untuk melihat perintah CLI yang sesuai. Jalankan setiap contoh di dalam direktori kosongnya masing-masing.

:::tabs{label="Pilih proyek mandiri"}
:::tab{label="Xec" value="xec"}
Gunakan Xec untuk pemeriksaan repositori sesuai permintaan. Starter ini memiliki satu dependensi runtime, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Perintah tersebut memeriksa program yang dihasilkan menggunakan Node, mencetak nama berkas, lalu keluar. Perluas `starter-task.js` dengan tugas yang perlu dijalankan oleh pemeriksaan Anda.
:::
:::tab{label="Kysera" value="kysera"}
Gunakan Kysera ketika skrip perlu menyimpan dan mengambil data. SQLite memungkinkan Anda mencoba seluruh alur di mesin Anda.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Perintah tersebut membuat `starter_events` di `starter.sqlite`, menyisipkan satu event melalui eksekutor Kysera, dan membacanya kembali berdasarkan ID-nya. Untuk basis data PostgreSQL atau MySQL yang sudah ada, pilih `--database postgresql` atau `--database mysql` saat pembuatan dan berikan `PROJECT_OBSERVATIONS_DATABASE_URL` saat menjalankan perintah. Gunakan basis data di mana contoh ini diizinkan membuat tabel dan menulis baris.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Gabungkan keduanya untuk tugas yang harus meninggalkan hasil persisten, seperti mencatat hasil pemeriksaan lokal.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec memeriksa program dan memanggil perintah data. Keluarannya mencakup ID event yang tersimpan. Setiap pemanggilan baru menulis satu baris. Manifesnya mencakup Xec, eksekutor Kysera, Kysely, dan driver SQLite. Tambahkan kueri laporan dan jadwal Anda saat beban kerja memerlukannya.
:::
:::

Setiap contoh berjalan hingga selesai dan mendeklarasikan nol stack. Jika suatu proses harus tetap online, pilih `--service node` untuk worker biasa atau `--service titan` untuk siklus hidup aplikasi Titan. Omnitron kemudian akan mendeklarasikan stack `dev` dan memantau kesiapan worker. Anda dapat menggabungkan salah satu layanan tersebut dengan pilihan otomasi dan penyimpanan yang sama.

Untuk mengoperasikan tugas melalui controller, hasilkan definisinya di direktori proyek dengan `npm run --silent pipeline`. README yang dihasilkan akan memandu Anda memeriksa, menyimpan, meninjau, dan memulai definisi tersebut secara tepat. Eksekusi dan keluarannya muncul di bawah **Pipelines** pada workspace sistem. Peninjauan menyematkan graf dan direktori kerja. Eksekusi menggunakan kode sumber dan dependensi yang ada di sana saat proses dimulai.

[Wawancara Studio](./studio.md#try-agent-studio) menyediakan cara terpandu untuk memilih kapabilitas yang sama dan memeriksa dampaknya sebelum membuat berkas.

## Bawa proyek Xec atau Kysera yang sudah ada {#bring-an-existing-project}

Dari repositori atau anggota workspace yang ingin Anda kelola, periksa deklarasi paket yang terdeteksi, hasilkan konfigurasinya, lalu daftarkan direktori tersebut.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Pratinjau membaca manifes paket serta anggota workspace npm, Yarn, atau pnpm yang dideklarasikan. Penulisan hanya menambahkan `omnitron.config.ts` dengan `apps` dan `stacks` kosong. Skrip, dependensi, lockfile, dan basis data Anda yang sudah ada tetap mempertahankan siklus hidupnya saat ini. Jika repositori sudah memiliki konfigurasi, tinjau konfigurasi tersebut dan langsung lanjutkan ke pendaftaran.

## Mulai dengan satu konfigurasi {#start-with-one-configuration}

Definisikan aplikasi sekali saja di root `omnitron.config.ts`, dan jelaskan lingkungan
di dalam peta `stacks`-nya. Daftarkan root tersebut, lalu gunakan identitas proyek yang sama di mana saja:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Lihat [konfigurasi](./configuration.md), [override infrastruktur](./infrastructure.md#stack-level-overrides),
dan [admisi rilis](./releases.md). Mempromosikan rilis tidak membuat proyek baru.

## Susun konfigurasi dalam repositori besar {#compose-configurations-in-a-large-repository}

Direktori konfigurasi yang dikelola secara independen di dalam repositori yang sama dapat
menyumbangkan stack ke pemiliknya. Direktori tersebut tetap menjadi sumber konfigurasi, bukan
workspace lain di menu proyek. Setiap stack sumber mendapatkan nama yang eksplisit dan unik di
proyek pemilik:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console menyediakan operasi yang sama melalui **Projects → Import stacks**. Direktori
harus mengarah ke dalam repositori yang terdaftar; symlink tidak dapat keluar dari batas tersebut.
Petakan semua stack sumber yang dikonfigurasi maupun yang dibuat pengguna. Bentrokan nama akan ditolak.
Konfigurasi adalah kode proyek yang dapat dieksekusi: mengimpornya merupakan operasi administrator.

Perintah `project add` baru untuk direktori yang sudah dimiliki oleh proyek terdaftar akan ditolak
dengan arahan untuk mengimpor stack-nya. Pengaturan proyek menampilkan sumber konfigurasi;
navigasi tetap berupa **proyek → stack**.

## Konsolidasikan pendaftaran lama tanpa mengganggu aplikasi {#consolidate-an-older-registration-without-interrupting-applications}

Jika subdirektori repositori sebelumnya terdaftar sebagai `sample-research`, lampirkan
identitas runtime-nya yang sudah ada secara eksplisit:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Langkah ini secara atomik menghapus proyek katalog yang terpisah dan menetapkan konfigurasinya
ke `sample`. Operasi ini tidak menghentikan, me-restart, atau mengganti nama proses. Pengaturan auto-start, secret,
checkpoint, identitas log/metrik, dan pendaftaran eksperimen yang ada tetap mempertahankan
namespace aslinya. Operasi stack CLI memetakan nama publik ke namespace tersebut.
`omnitron logs sample/research/api` merujuk pada aplikasi yang sama seperti nama lamanya.
Diagnostik proses tingkat rendah mungkin masih menampilkan nama runtime yang dipertahankan.

Log dan metrik tingkat proyek mencakup sumber konfigurasi yang dimiliki; memilih satu
stack akan menyaringnya hanya ke sumber tersebut. Console memulihkan pilihan tersimpan dari pendaftaran sebelumnya
di dalam proyek pemilik. Peta infrastruktur menggunakan kepemilikan yang sama.

RPC memerlukan `expectedRevision`; CLI dan Console menyertakan revisi katalog yang mereka
baca. Perubahan bersamaan akan menolak operasi alih-alih menimpanya. Kepemilikan konfigurasi
dan penghapusan baris proyek sebelumnya di-commit bersama di SQLite dengan durabilitas
sinkron FULL. Pemulihan dan enumerasi cadangan basis data mencakup setiap sumber.

Untuk membatalkan perubahan kepemilikan saja, tanpa mengembalikan riwayat yang lebih baru:

```bash
omnitron project configuration detach sample research
```

Langkah ini memulihkan pendaftaran mandiri sebelumnya dan mempertahankan status runtime-nya.
Jangan memulihkan seluruh basis data daemon lama di atas telemetri yang lebih baru untuk membatalkan impor.
Pemilik yang memiliki konfigurasi terimpor tidak dapat dihapus sampai konfigurasi tersebut dilepaskan.

## Gunakan kembali layanan lintas batas proyek {#reuse-a-service-across-project-boundaries}

Proyek konsumen tidak mengimpor konfigurasi penyedia atau berbagi siklus hidupnya.
Deklarasikan tujuan eksternal menggunakan `serviceOverrides.external` pada stack; ikat
kredensial konsumen melalui fasilitas secret milik proyek. Penyedia tetap bertanggung jawab
atas deployment, data, dan ketersediaannya. Menghentikan konsumen tidak boleh
menghentikan penyedia tersebut atau menghapus datanya. Gunakan kredensial terpisah dengan hak akses minimal untuk
setiap stack konsumen, beserta versi API/protokol dan kebijakan kompatibilitas yang eksplisit.

Saat ini koneksi tersebut merupakan endpoint eksplisit. Override eksternal menonaktifkan provisi
lokal dari layanan tersebut; topologi melaporkan bukti konfigurasi, bukan bukti
lalu lintas langsung atau kesehatan layanan. Penemuan kontrak lintas proyek, pemilihan penyedia
otomatis, dan rollout yang sadar konsumen adalah kapabilitas control-plane di masa mendatang, bukan
izin yang tersirat oleh endpoint atau nama tampilan yang sama.

Lihat [workspace topologi](./topology.md) dan
[kontrak control-plane yang tangguh](./resilient-control-plane.md) untuk perbedaan
antara penempatan yang diinginkan, status yang teramati, dan eksekusi yang diterima.


## Verifikasi awal jalannya stack mandiri {#verify-a-standalone-stack-start}

Untuk menjaga stack lokal tetap menggunakan kode yang telah ditinjau saat checkout pengembang berubah,
[siapkan dan pilih rilis lokal](./releases.md#pin-a-local-stack). Catat pilihan tersebut
untuk setiap stack. Direktori kerja dan data persistennya tetap
melekat pada proyek terdaftar.
Jalur checkout bukanlah bukti mode pengembangan: periksa identitas rilis aplikasi
yang sedang berjalan. Lihat [mode pengembangan dan rilis yang dipilih](./releases.md#development-mode-and-a-selected-release)
untuk batas pemilihan tingkat stack saat ini dan perilaku HMR.

Sebelum memulai stack lokal, buka **Stacks → Diagnose** atau jalankan
`omnitron stack diagnose sample local`. Pemeriksaan baca-saja ini menunjukkan siapa yang mengelola
setiap layanan dan prasyarat mana yang dapat diverifikasi saat aplikasi sedang berhenti.

Saat Anda bermaksud memulai stack, jalankan `omnitron --json stack start sample local`.
Periksa kode keluar, `data.outcome`, serta jumlah `data.online` dan `data.total`.
Start parsial mengembalikan kode keluar 1. Jika koneksi terputus, baca status
saat ini sebelum mengirimkan perintah start lagi.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Buka bagian **Applications** milik stack di Console atau baca baris **Apps**
pada status CLI. **Process** dan **Health** adalah kolom yang terpisah: proses yang online
mungkin saja gagal pada pemeriksaan domain. Ringkasan kesehatan stack mengidentifikasi peringatan,
kegagalan, dan observasi yang hilang; bagian detail mempertahankan informasi aplikasi dan node.
**Start prerequisites** memeriksa konfigurasi dan provisi tanpa memulai
apa pun. Lihat [pembacaan proses dan kesehatan](./diagnostics.md#process-health-and-start-prerequisites).

Deployment mandiri menggunakan alur kerja start biasa. Pada klaster HA yang terdaftar,
operator yang memulihkan instalasi yang sebelumnya dihentikan dapat
[melanjutkan rilis terverifikasinya](#resume-installed-applications).

## Penghentian stack terkonfirmasi {#confirmed-stack-stops}

Di Console, pilih **Review stop…** pada kartu stack atau halaman detailnya. Inventaris baca-saja yang sama tersedia bagi viewer dengan `omnitron --json stack stop <project> <stack> --dry-run`. Setiap baris mengidentifikasi node, registrasi runtime, aplikasi, dan kontainer. Owner yang tidak tersedia atau binding sumber yang hilang akan tampil beserta alasannya dan mencegah konfirmasi. Membuka atau menutup tinjauan tidak mengubah kelanjutan otomatis (automatic resume) maupun membuat operasi penghentian.

Pilih apakah akan menghentikan **aplikasi dan infrastruktur** (default) atau **aplikasi saja** dengan tetap mempertahankan kontainer stack. Untuk opsi kedua, gunakan `--keep-infrastructure` baik saat peninjauan maupun eksekusi:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operator dapat mengonfirmasi inventaris yang telah ditinjau di Console. Untuk otomatisasi, teruskan `data.digest` yang dikembalikan ke perintah yang sama dengan `--review <digest>`.
Administrator lokal yang menyiapkan transisi cold runtime juga dapat meneruskan `--for-runtime <artifact>` (mempertahankan infrastruktur cold dan menahan pencadangan) serta `--backup-window-minutes <1-60>` (default `15`).
Digest tersebut mengikat mode yang dipilih beserta inventaris aplikasi/sumber daya. Mengubah mode, generasi proses, alokasi, atau daftar sumber daya memerlukan peninjauan ulang.
Status keluar bukan nol dan digest bernilai null berarti dampak penuh tidak dapat diverifikasi.
Setelah koneksi jaringan terputus secara tidak pasti, periksa status penghentian umum, lokal, atau `--keep-infrastructure` dengan `omnitron stack status <project> <stack>` (periksa `stopOperation`).
Untuk penghentian **penuh** jarak jauh (tanpa `--keep-infrastructure`), konfirmasikan status dengan `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`;
untuk rilis imutabel terpilih pada penerima yang terdaftar, konfirmasikan peluncuran dengan `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>`
(lihat [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` menyiapkan rencana yang kepemilikannya telah diperiksa pada **setiap node yang berpartisipasi sebelum mengirim perintah henti apa pun**. Setiap node mencatat identitas operasi di jurnal SQLite privatnya, generasi aplikasi saat ini, dan ID kontainer Docker yang imutabel. Rencana kedaluwarsa setelah sepuluh menit sebelum eksekusi. Persiapan tidak menghentikan aplikasi maupun menghapus kontainer.

Setelah diterima, controller secara persisten menonaktifkan kelanjutan stack otomatis. Owner proses menyimpan pagar eksekusi (execution fence) terpisah sebelum menghentikan apa pun. Pagar tersebut juga menolak restart watcher, penskalaan, dan pemulihan otomatis. Perintah mulai stack baru secara eksplisit hanya dapat menghapusnya setelah penghentian sebelumnya terkonfirmasi.

Dalam mode default, aplikasi dihentikan sebelum infrastrukturnya. Rekonsiliasi infrastruktur dan provisioning yang sudah diterima dikuras terlebih dahulu sebelum penghapusan kontainer secara terkendali (graceful). Volume Docker dipertahankan. Proses yang gagal keluar akan mencegah penghapusan infrastruktur pada node tersebut.

Dengan `--keep-infrastructure`, penghentian aplikasi dan pagar eksekusinya sama, tetapi kontainer yang ada, kepemilikan infrastruktur, dan inventaris target jarak jauh tetap dipertahankan. Rilis yang dipilih tidak berubah. Kelanjutan aplikasi otomatis dinonaktifkan pada kedua mode: mempertahankan kontainer tidak mengaktifkan kembali aplikasi setelah backend atau owner dimulai ulang. Gunakan perintah mulai stack secara eksplisit saat pemeliharaan selesai. Oleh karena itu, stack aplikasi yang dihentikan dapat memiliki infrastruktur yang tetap berjalan; periksa `stack runtime` dan diagnostik infrastruktur secara terpisah. Stack lain dan koneksi RPC node tetap tersedia.

Node mengembalikan tanda terima persisten hanya setelah penghentian proses, pencabutan layanan RPC, dan hasil infrastruktur yang diminta terkonfirmasi: ketiadaan kontainer untuk penghentian penuh, atau ID kontainer yang sama tetap dipertahankan untuk penghentian aplikasi saja. Inventaris kontainer yang dipertahankan namun berubah membuat operasi tetap belum terkonfirmasi. Mencoba ulang suatu identitas operasi akan merekonsiliasi tanda terimanya; tanda terima lama tidak dapat mengakui generasi aplikasi yang lebih baru. Batas waktu habis (timeout) atau koneksi terputus tetap berstatus **belum terkonfirmasi**. Hal itu tidak berarti aplikasi telah berhenti, dan tidak memicu fallback yang mematikan proses berdasarkan nama aplikasi mentah, port, atau direktori.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Responsnya menyertakan `stopOperation`: identitas, fase, intensi yang dikomit, hasil per node, dan alasan diagnostiknya. Console menggunakan status persisten yang sama, termasuk setelah memuat ulang halaman atau backend. Penghentian yang gagal mempertahankan sumber daya yang diperlukan untuk rekonsiliasi; selesaikan penghentian tersebut sebelum memulai deployment baru. Setiap penghentian oleh pengguna mencatat keberhasilan atau kegagalan di jejak audit.

### Melanjutkan aplikasi terinstal {#resume-installed-applications}

Setelah operator mengonfirmasi penghentian bertanda tangan, controller terpilih dapat melanjutkan aplikasi terinstal yang sama pada node asalnya. Gunakan **Resume installed apps** di Console atau jalankan:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Setiap node harus masih terikat ke stack sumber serta mempertahankan generasi proses yang dihentikan dan artefak rilis terverifikasi. Penghentian harus mengidentifikasi operasi persis setiap node dan tidak boleh menghapus kontainer apa pun. Penempatan yang berubah, kapabilitas owner yang hilang, tanda terima lama tanpa ID operasi node, atau instalasi yang hilang akan mencegah pemulihan. Tinjau penghentian baru untuk menggantikan tanda terima yang lebih lama. Gunakan deployment ketika aplikasi memerlukan rilis atau konfigurasi yang berbeda.

Owner proses mengikat generasi aplikasi, konfigurasi peluncuran, manifes, arsip, dan pohon instalasi saat peluncuran terverifikasi. Peningkatan versi backend saja tidak dapat merekonstruksi bukti ini untuk owner lama. Aplikasi Node klasik harus mengonfirmasi kesiapan melalui IPC dalam 30 detik (misalnya, `process.send?.("ready")`).

Persiapan memeriksa setiap node sebelum peluncuran pertama. Setiap owner melanjutkan aplikasinya sesuai urutan dependensi. Sebuah node mengonfirmasi keberhasilan hanya setelah mengamati semuanya daring. Hasilnya mengidentifikasi operasi, masing-masing node, aplikasi yang diamati, waktu, dan alasan kegagalan. Pengakuan yang hilang memicu pembacaan tanda terima persisten node. Controller menghentikan pengiriman pada target pertama yang tidak pasti. CLI mengembalikan kode keluar bukan nol untuk hasil parsial atau yang belum terkonfirmasi.

Gunakan status stack untuk memeriksa `resumeOperation` yang tersimpan setelah terputus. Suatu pengamatan menggambarkan kondisi aplikasi pada saat itu. Untuk kesehatan terkini, periksa penempatan langsung stack dan diagnostik aplikasi. Setelah startup parsial, periksa node yang terdampak, lalu tinjau dan selesaikan penghentian baru sebelum percobaan pemulihan berikutnya. Pemulihan tetap mempertahankan kebijakan startup otomatis yang sebelumnya dinonaktifkan.

### Alokasi yang ada dan peluncuran bertahap {#existing-allocations-and-rollout}

Konfigurasi node yang dihasilkan membawa `managedOrigin: { project, stack }` dan `infrastructureOwnership: 'controller'`. Stack sumber memiliki hak provisioning dan migrasi; alokasi lokal yang dihasilkan menggunakan koneksi teresolusi secara eksplisit dan menjalankan aplikasi tanpa menciptakan stack infrastruktur lain. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership). Baik penghentian melalui controller jarak jauh maupun penghentian langsung pada stack lokal yang dihasilkan tersebut menggunakan protokol terikat-sumber yang sama, termasuk infrastrukturnya. Publikasi mempertahankan pengikatan tersebut dan menolak menimpa alokasi yang dimiliki oleh stack lain.
Alokasi tak terikat yang sudah ada memerlukan migrasi eksplisit berbasis bukti yang terperiksa; controller baru tidak pernah menebak kepemilikan dari nama proyek. Owner dan node lama yang belum mendukung protokol ini harus ditingkatkan versinya sebelum penghentian jarak jauh terkonfirmasi tersedia. Penerima harus mengonfirmasi `keepInfrastructure: true` secara eksplisit dalam inventaris/rencana dan tanda terimanya untuk penghentian aplikasi saja. Penerima lawas yang mengabaikan bidang tersebut akan ditolak saat persiapan, sebelum node mana pun dihentikan; controller tidak pernah diam-diam menggantinya dengan penghentian penuh. Ini merupakan prasyarat aktivasi, bukan mode kompatibilitas otomatis.

Namespace lawas `project/deployed/app` masih mendukung satu stack sumber per proyek pada sebuah node. Stack sumber yang berjalan bersamaan pada node yang sama memerlukan model alokasi kanonik di [G09](./release-readiness.md); untuk sementara, tabrakan ditolak.
Tujuan deployment dicatat secara persisten sebelum pekerjaan jarak jauh dimulai. Penghentian menggabungkan jurnal tersebut dengan deklarasi saat ini dan mempertahankan tujuan yang telah dihapus di seluruh restart controller; kewajiban hanya dibersihkan setelah setiap tanda terima dan revisi jurnal yang cocok terpenuhi. Bahkan perubahan dari deklarasi jarak jauh menjadi lokal tidak menghapus kewajiban jarak jauh. Deployment yang dibuat sebelum jurnal ini ada memerlukan inventaris awal yang diaudit; sumber historis yang tidak tersedia tetap menjadi celah eksplisit.
Inventaris Docker harus dapat dibaca pada setiap node yang berpartisipasi; daemon Docker yang tidak tersedia tidak ditafsirkan sebagai inventaris kosong. Batasan-batasan ini menjaga gerbang siklus hidup penuh tetap terbuka hingga migrasi alokasi dan penerimaan armada lolos.
