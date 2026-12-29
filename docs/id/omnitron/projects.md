---
id: "id/omnitron/projects"
slug: "/id/docs/omnitron/projects"
title: "Proyek dan stack"
description: "Buat atau daftarkan proyek Xec dan Kysera, jalankan perintah sekali jalan (one-shot), dan awasi aplikasi dalam lingkungan bernama."
locale: "id"
canonicalId: "omnitron/projects"
canonicalSha256: "c4dade65c1ca4ebd"
---

# Proyek dan stack {#projects-and-stacks}

Daftarkan repositori cukup sekali. Sebuah proyek memiliki aplikasi dan pustaka internalnya sendiri;
sebuah stack memilih aplikasi, infrastruktur, dan penempatan untuk satu lingkungan bernama.
`local`, `test`, `stage`, dan `prod` adalah nama stack biasa, bukan proyek yang terpisah.
Sebuah stack dapat berjalan di satu mesin atau mencakup beberapa node, menggabungkan proses, kontainer,
dan layanan eksternal yang dikonfigurasi secara eksplisit.

| Batas | Memiliki | Tidak menyiratkan |
| --- | --- | --- |
| Proyek | Repositori, definisi aplikasi, pustaka internal, konfigurasi stack | Satu server atau satu lingkungan |
| Stack | Pemilihan aplikasi, penimpaan layanan, node, kebijakan deployment | Proyek baru atau salinan kode sumber |
| Penempatan | Aplikasi/layanan tertentu pada node fisik | Kepemilikan seluruh stack |
| Koneksi layanan | Tujuan dan kredensial eksplisit milik konsumen | Izin untuk men-deploy atau menghentikan penyedia |

Simpan kode internal bersama di dalam paket workspace. Ambil pustaka dengan versi independen
dari [registri paket Omnitron](../getting-started/package-registry.md) dan kunci versinya. Checkout pengembangan adalah
penimpaan lokal yang eksplisit, bukan dependensi produksi terhadap sistem file repositori lain.

## Pilih proyek berdasarkan beban kerjanya {#choose-a-project}

Omnitron 0.4.15 menawarkan pilihan independen untuk otomatisasi, penyimpanan, dan pengawasan di **Projects → Create project**. Pilih tugas di bawah ini untuk melihat perintah CLI yang sesuai. Jalankan setiap contoh di direktori kosongnya masing-masing.

:::tabs{label="Pilih proyek mandiri"}
:::tab{label="Xec" value="xec"}
Gunakan Xec untuk pemeriksaan repositori sesuai permintaan. Starter ini memiliki satu dependensi runtime, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Perintah ini memeriksa program yang dihasilkan dengan Node, mencetak nama file, lalu keluar. Perluas `starter-task.js` dengan pekerjaan yang harus dilakukan oleh pemeriksaan Anda.
:::
:::tab{label="Kysera" value="kysera"}
Gunakan Kysera ketika sebuah skrip perlu menyimpan dan mengambil data. SQLite memungkinkan Anda mencoba seluruh alur di mesin Anda.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Perintah ini membuat `starter_events` di `starter.sqlite`, menyisipkan satu event melalui eksekutor Kysera, dan membacanya kembali berdasarkan ID-nya. Untuk database PostgreSQL atau MySQL yang sudah ada, pilih `--database postgresql` atau `--database mysql` saat pembuatan dan berikan `PROJECT_OBSERVATIONS_DATABASE_URL` saat menjalankan perintah. Gunakan database tempat contoh tersebut dapat membuat tabel dan menulis baris.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Gabungkan keduanya untuk tugas yang harus meninggalkan hasil yang persisten, seperti mencatat hasil pemeriksaan lokal.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec memeriksa program dan memanggil perintah data. Output-nya menyertakan ID event yang disimpan. Setiap pemanggilan baru menulis satu baris. Manifesnya menyertakan Xec, eksekutor Kysera, Kysely, dan driver SQLite. Tambahkan kueri laporan dan jadwal Anda ketika beban kerja membutuhkannya.
:::
:::

Setiap contoh berjalan hingga selesai dan mendeklarasikan nol stack. Jika suatu proses harus tetap online, pilih `--service node` untuk worker biasa atau `--service titan` untuk siklus hidup aplikasi Titan. Omnitron kemudian mendeklarasikan stack `dev` dan mengamati kesiapan worker tersebut. Anda dapat menggabungkan salah satu layanan tersebut dengan pilihan otomatisasi dan penyimpanan yang sama.

Untuk mengoperasikan tugas melalui controller, buat definisinya di direktori proyek dengan `npm run --silent pipeline`. README yang dihasilkan memandu Anda memeriksa, menyimpan, meninjau, dan memulai definisi tersebut secara persis. Eksekusi dan output-nya muncul di bawah **Pipelines** pada workspace sistem. Peninjauan mengunci graf dan direktori kerja. Eksekusi menggunakan sumber dan dependensi yang ada di sana saat proses dijalankan.

[Wawancara Studio](./studio.md#try-agent-studio) menawarkan cara terpandu untuk memilih kapabilitas yang sama dan memeriksa efeknya sebelum membuat file.

## Bawa proyek Xec atau Kysera yang sudah ada {#bring-an-existing-project}

Dari repositori atau anggota workspace yang ingin Anda kelola, periksa deklarasi paket yang terdeteksi, buat konfigurasinya, lalu daftarkan direktorinya.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Pratinjau membaca manifes paket dan anggota workspace npm, Yarn, atau pnpm yang dideklarasikan. Penulisan hanya menambahkan `omnitron.config.ts` dengan `apps` dan `stacks` yang kosong. Skrip, dependensi, lockfile, dan database Anda yang sudah ada tetap mempertahankan siklus hidupnya saat ini. Jika repositori sudah memiliki konfigurasi, tinjau konfigurasi tersebut dan langsung lanjutkan ke pendaftaran.

## Mulai dengan satu konfigurasi {#start-with-one-configuration}

Definisikan aplikasi satu kali di `omnitron.config.ts` root, dan jelaskan lingkungan
dalam peta `stacks`-nya. Daftarkan root tersebut, lalu gunakan identitas proyek yang sama di mana saja:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Lihat [konfigurasi](./configuration.md), [penimpaan infrastruktur](./infrastructure.md#stack-level-overrides),
dan [admisi rilis](./releases.md). Mempromosikan sebuah rilis tidak membuat proyek baru.

## Susun konfigurasi di repositori besar {#compose-configurations-in-a-large-repository}

Direktori konfigurasi yang dikelola secara independen di dalam repositori yang sama dapat
menyumbangkan stack ke pemiliknya. Direktori itu tetap menjadi sumber konfigurasi, bukan
workspace lain di menu proyek. Setiap stack sumber mendapatkan nama yang eksplisit dan unik di
proyek pemiliknya:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console menyediakan operasi yang sama melalui **Projects → Import stacks**. Direktori
tersebut harus berada di dalam repositori terdaftar; symlink tidak dapat keluar dari batas tersebut.
Petakan semua stack sumber yang dikonfigurasi dan yang dibuat pengguna. Benturan nama akan ditolak.
Konfigurasi ini merupakan kode proyek yang dapat dieksekusi: mengimpornya adalah operasi administrator.

`project add` baru untuk direktori yang sudah dimiliki oleh proyek terdaftar akan ditolak
dengan panduan untuk mengimpor stack-nya. Pengaturan proyek menampilkan sumber konfigurasi;
navigasi tetap menggunakan **proyek → stack**.

## Konsolidasikan pendaftaran lama tanpa mengganggu aplikasi {#consolidate-an-older-registration-without-interrupting-applications}

Jika subdirektori repositori sebelumnya terdaftar sebagai `sample-research`, lampirkan
identitas runtime yang ada secara eksplisit:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Langkah ini secara atomik menghapus proyek katalog yang terpisah dan menetapkan konfigurasinya
ke `sample`. Operasi ini tidak menghentikan, memulai ulang, atau mengganti nama proses. Pengaturan mulai otomatis, rahasia (secrets),
checkpoint, identitas log/metrik, dan pendaftaran eksperimen yang ada mempertahankan
namespace aslinya. Operasi stack CLI meresolusi nama publik ke namespace tersebut.
`omnitron logs sample/research/api` meresolusi aplikasi yang sama seperti nama sebelumnya.
Diagnostik proses tingkat rendah mungkin masih menampilkan nama runtime yang dipertahankan.

Log dan metrik di seluruh proyek mencakup sumber konfigurasi yang dimiliki; memilih satu
stack akan mempersempitnya ke sumber tersebut. Console memulihkan pilihan tersimpan dari
pendaftaran sebelumnya di dalam proyek pemilik. Peta infrastruktur menggunakan kepemilikan yang sama.

RPC memerlukan `expectedRevision`; CLI dan Console memberikan revisi katalog yang mereka
baca. Perubahan bersamaan akan menolak operasi alih-alih menimpanya. Kepemilikan konfigurasi
dan penghapusan baris proyek sebelumnya dilakukan (commit) bersama-sama di SQLite dengan durabilitas sinkron FULL.
Pemulihan dan enumerasi cadangan database menyertakan setiap sumber.

Untuk membatalkan hanya perubahan kepemilikan, tanpa mengembalikan riwayat yang lebih baru:

```bash
omnitron project configuration detach sample research
```

Perintah ini memulihkan pendaftaran mandiri sebelumnya dan mempertahankan status runtime-nya.
Jangan pulihkan database daemon lengkap yang lama di atas telemetri yang lebih baru untuk membatalkan impor.
Pemilik dengan konfigurasi yang diimpor tidak dapat dihapus sampai konfigurasi tersebut dilepaskan.

## Gunakan ulang layanan lintas batas proyek {#reuse-a-service-across-project-boundaries}

Proyek konsumen tidak mengimpor konfigurasi penyedia atau berbagi siklus hidupnya.
Deklarasikan tujuan eksternal menggunakan `serviceOverrides.external` milik stack; ikat
kredensial konsumen melalui fasilitas rahasia proyek. Penyedia tetap
bertanggung jawab atas deployment, data, dan ketersediaannya. Menghentikan konsumen tidak boleh
menghentikan penyedia tersebut atau menghapus datanya. Gunakan kredensial terpisah dengan hak istimewa minimal untuk
setiap stack konsumen, dengan versi API/protokol dan kebijakan kompatibilitas yang eksplisit.

Saat ini koneksi tersebut berupa endpoint eksplisit. Penimpaan eksternal menonaktifkan
penyediaan lokal untuk layanan tersebut; topologi melaporkan bukti konfigurasi, bukan bukti
lalu lintas langsung atau kesehatan. Penemuan kontrak lintas proyek, pemilihan penyedia
otomatis, dan peluncuran yang sadar-konsumen merupakan kapabilitas control-plane di masa mendatang, bukan
izin yang disiratkan oleh sebuah endpoint atau nama tampilan yang sama.

Lihat [workspace topologi](./topology.md) dan
[kontrak control-plane yang tangguh](./resilient-control-plane.md) untuk memahami perbedaan
antara penempatan yang diinginkan, status yang diamati, dan eksekusi yang diizinkan.


## Verifikasi permulaan stack mandiri {#verify-a-standalone-stack-start}

Untuk menjaga stack lokal tetap pada kode yang telah ditinjau sementara checkout pengembang berubah,
[siapkan dan pilih rilis lokal](./releases.md#pin-a-local-stack). Catat
pilihan tersebut untuk setiap stack. Direktori kerja dan data persistennya tetap
melekat pada proyek terdaftar.
Jalur checkout bukan bukti mode pengembangan: periksa
identitas rilis aplikasi yang sedang berjalan. Lihat [mode pengembangan dan rilis yang dipilih](./releases.md#development-mode-and-a-selected-release)
untuk batas pemilihan di seluruh stack saat ini dan perilaku HMR.

Sebelum memulai stack lokal, buka **Stacks → Diagnose** atau jalankan
`omnitron stack diagnose sample local`. Pemeriksaan baca-saja ini menunjukkan siapa yang mengelola
setiap layanan dan prasyarat apa saja yang dapat diverifikasi saat aplikasi dihentikan.

Ketika Anda bermaksud memulai stack, jalankan `omnitron --json stack start sample local`.
Periksa kode keluar, `data.outcome`, serta jumlah `data.online` dan `data.total`.
Permulaan parsial mengembalikan kode keluar 1. Jika koneksi terputus, baca status
saat ini sebelum mengirimkan perintah mulai lainnya.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Buka bagian **Applications** milik stack di Console atau baca baris **Apps**
pada status CLI. **Process** dan **Health** adalah kolom terpisah: proses yang online
mungkin saja gagal dalam pemeriksaan domain. Ringkasan kesehatan stack mengidentifikasi peringatan,
kegagalan, dan observasi yang hilang; detailnya tetap mencatat aplikasi dan node-nya.
**Start prerequisites** memeriksa konfigurasi dan penyediaan tanpa memulai
apa pun. Lihat [pembacaan proses dan kesehatan](./diagnostics.md#process-health-and-start-prerequisites).

Deployment mandiri menggunakan alur kerja mulai biasa. Pada klaster HA
yang terdaftar, operator yang memulihkan instalasi yang sebelumnya dihentikan dapat
[melanjutkan rilisnya yang telah terverifikasi](#resume-installed-applications).

## Penghentian stack terkonfirmasi {#confirmed-stack-stops}

Di Console, pilih **Review stop…** pada kartu stack atau halaman detailnya. Inventaris baca-saja yang sama tersedia bagi viewer dengan
`omnitron --json stack stop <project> <stack> --dry-run`. Setiap baris mengidentifikasi node, registrasi runtime,
aplikasi, dan kontainer. Owner yang tidak tersedia atau binding sumber yang hilang
akan muncul beserta alasannya dan mencegah konfirmasi. Membuka atau menutup tinjauan
tidak mengubah resume otomatis ataupun membuat operasi penghentian.

Pilih apakah akan menghentikan **aplikasi dan infrastruktur** (default) atau
**hanya aplikasi**, dengan tetap mempertahankan kontainer milik stack. Untuk opsi kedua, gunakan
`--keep-infrastructure` pada tahap tinjauan maupun eksekusi:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operator dapat mengonfirmasi inventaris yang telah ditinjau di Console. Untuk otomatisasi, teruskan
`data.digest` yang dikembalikan ke perintah yang sama dengan `--review <digest>`.
Administrator lokal yang menyiapkan transisi runtime dingin juga dapat menyertakan
`--for-runtime <artifact>` (mempertahankan infrastruktur dingin dan menahan pencadangan)
serta `--backup-window-minutes <1-60>` (default `15`).
Digest tersebut mengikat mode yang dipilih beserta inventaris aplikasi/sumber daya.
Mengubah mode, generasi proses, alokasi, atau daftar sumber daya memerlukan tinjauan ulang.
Status keluar bukan nol dan digest bernilai null berarti dampak penuh tidak dapat diverifikasi.
Setelah koneksi jaringan terputus secara tidak pasti, periksa status terkonfirmasi dengan
`omnitron stack confirm-stop` / `stack confirm-start` (lihat [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` menyiapkan rencana yang telah diperiksa kepemilikannya pada
**setiap node yang berpartisipasi sebelum mengirim penghentian apa pun**. Setiap node mencatat identitas
operasi di jurnal SQLite pribadinya, generasi aplikasi saat ini, dan
ID kontainer Docker yang immutable. Rencana kedaluwarsa setelah sepuluh menit sebelum eksekusi.
Tahap persiapan tidak menghentikan aplikasi atau menghapus kontainer.

Setelah diterima, controller menonaktifkan resume stack otomatis secara tahan lama. Process
owner menyimpan pagar eksekusi terpisah sebelum menghentikan apa pun. Pagar tersebut
juga menolak restart watcher, penskalaan, dan permulaan pemulihan otomatis. Permulaan
stack baru yang eksplisit hanya dapat membersihkannya setelah penghentian sebelumnya terkonfirmasi.

Pada mode default, aplikasi dihentikan sebelum infrastrukturnya.
Rekonsiliasi infrastruktur dan penyediaan yang sudah diterima dikuras terlebih dahulu sebelum
penghapusan kontainer secara terkendali. Volume Docker tetap dipertahankan. Keluarnya proses yang gagal
mencegah penghapusan infrastruktur pada node tersebut.

Dengan `--keep-infrastructure`, penghentian aplikasi dan pagar eksekusinya tetap
sama, tetapi kontainer yang ada, kepemilikan infrastruktur, dan inventaris target jarak jauh
tetap dipertahankan. Rilis yang dipilih tidak berubah. Resume aplikasi otomatis
dinonaktifkan pada kedua mode: mempertahankan kontainer tidak mengaktifkan kembali aplikasi
setelah backend atau owner dimulai ulang. Gunakan permulaan stack secara eksplisit setelah pemeliharaan
selesai. Oleh karena itu, stack aplikasi yang berhenti dapat memiliki infrastruktur yang tetap berjalan;
periksa `stack runtime` dan diagnostik infrastruktur secara terpisah. Stack lain
dan koneksi RPC node tetap tersedia.

Node hanya mengembalikan tanda terima yang tahan lama setelah penghentian proses, penarikan layanan
RPC, dan hasil infrastruktur yang diminta terkonfirmasi: ketiadaan kontainer
untuk penghentian penuh, atau ID kontainer yang sama yang dipertahankan untuk penghentian khusus aplikasi.
Inventaris kontainer yang dipertahankan namun berubah membuat operasi tetap tidak terkonfirmasi. Mencoba ulang identitas operasi
akan merekonsiliasi tanda terimanya; tanda terima lama tidak dapat mengakui generasi aplikasi
yang lebih baru. Batas waktu habis atau koneksi terputus tetap berstatus **tidak terkonfirmasi**. Hal itu tidak berarti
bahwa aplikasi telah berhenti, dan tidak memicu fallback yang mematikan proses berdasarkan
nama aplikasi mentah, port, atau direktori saja.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Respons mencakup `stopOperation`: identitasnya, fase, niat yang dikomit,
hasil per node, dan alasan diagnostik. Console menggunakan status tersimpan yang sama,
termasuk setelah halaman atau backend dimuat ulang. Penghentian yang gagal mempertahankan sumber daya yang diperlukan
untuk rekonsiliasi; selesaikan terlebih dahulu sebelum memulai deployment baru. Setiap penghentian oleh pengguna
mencatat keberhasilan atau kegagalan di jejak audit.

### Melanjutkan aplikasi terpasang {#resume-installed-applications}

Setelah operator mengonfirmasi penghentian yang ditandatangani, controller terpilih dapat melanjutkan aplikasi terpasang yang sama pada node asalnya. Gunakan **Resume installed apps** di Console atau jalankan:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Setiap node harus masih terikat ke stack sumber serta mempertahankan generasi proses yang dihentikan dan artefak rilis yang terverifikasi. Penghentian tersebut harus mengidentifikasi operasi persis dari setiap node dan tidak boleh menghapus kontainer apa pun. Penempatan yang berubah, kapabilitas owner yang hilang, tanda terima lama tanpa ID operasi node, atau instalasi yang hilang akan mencegah pemulihan. Tinjau penghentian baru untuk menggantikan tanda terima yang lebih lama. Gunakan deployment ketika aplikasi memerlukan rilis atau konfigurasi yang berbeda.

Process owner mengikat generasi aplikasi, konfigurasi peluncuran, manifes, arsip, dan pohon direktori terpasang saat peluncuran terverifikasi. Peningkatan backend saja tidak dapat merekonstruksi bukti ini untuk owner lama. Aplikasi Node klasik harus mengonfirmasi kesiapannya melalui IPC dalam waktu 30 detik (misalnya, `process.send?.("ready")`).

Tahap persiapan memeriksa setiap node sebelum peluncuran pertama. Setiap owner melanjutkan aplikasinya sesuai urutan dependensi. Sebuah node hanya mengonfirmasi keberhasilan setelah mengamati semuanya dalam kondisi online. Hasilnya mengidentifikasi operasi, masing-masing node, aplikasi yang diamati, waktu, dan alasan kegagalan. Pengakuan yang hilang memicu pembacaan tanda terima tahan lama milik node tersebut. Controller menghentikan pengiriman pada target pertama yang tidak pasti. CLI mengembalikan kode keluar bukan nol untuk hasil parsial atau tidak terkonfirmasi.

Gunakan status stack untuk memeriksa `resumeOperation` yang tersimpan setelah koneksi terputus. Suatu pengamatan menggambarkan kondisi aplikasi pada saat itu. Untuk kondisi kesehatan saat ini, periksa penempatan aktif stack dan diagnostik aplikasi. Setelah permulaan parsial, periksa node yang terdampak, lalu tinjau dan selesaikan penghentian baru sebelum percobaan pemulihan lainnya. Pemulihan tetap mempertahankan kebijakan startup otomatis yang sebelumnya dinonaktifkan.

### Alokasi yang ada dan peluncuran bertahap {#existing-allocations-and-rollout}

Konfigurasi node yang dihasilkan membawa `managedOrigin: { project, stack }` dan
`infrastructureOwnership: 'controller'`. Stack sumber memiliki hak penyediaan dan
migrasi; alokasi lokal yang dihasilkan menggunakan koneksi teresolusi secara eksplisit dan
memulai aplikasi tanpa menciptakan stack infrastruktur lain. Lihat
[kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership). Baik
penghentian controller jarak jauh maupun penghentian langsung pada stack lokal yang dihasilkan tersebut menggunakan
protokol terikat-sumber yang sama, termasuk infrastrukturnya. Publikasi mempertahankan
binding tersebut dan menolak untuk menimpa alokasi yang dimiliki oleh stack lain.
Alokasi yang sudah ada tetapi belum terikat memerlukan migrasi eksplisit yang diperiksa buktinya;
controller baru tidak pernah menebak kepemilikan dari nama proyek. Owner dan
node lama yang tidak memiliki protokol ini harus ditingkatkan sebelum penghentian jarak jauh terkonfirmasi
tersedia. Penerima harus mengonfirmasi `keepInfrastructure: true` secara eksplisit dalam
inventaris/rencana dan tanda terimanya untuk penghentian khusus aplikasi. Penerima lawas yang
mengabaikan bidang tersebut akan ditolak selama persiapan, sebelum node mana pun dihentikan;
controller tidak pernah diam-diam menggantinya dengan penghentian penuh. Ini merupakan prasyarat
aktivasi, bukan mode kompatibilitas otomatis.

Namespace lawas `project/deployed/app` masih mendukung satu stack sumber per
proyek pada satu node. Stack sumber yang berjalan bersamaan pada node yang sama memerlukan model
alokasi kanonis di [G09](./release-readiness.md); sementara itu, tabrakan akan ditolak.
Tujuan deployment dicatat secara tahan lama sebelum pekerjaan jarak jauh dimulai. Penghentian menggabungkan
jurnal tersebut dengan deklarasi saat ini dan mempertahankan tujuan yang dihapus di seluruh
restart controller; kewajiban hanya dibersihkan setelah setiap tanda terima dan revisi jurnal
yang cocok diperoleh. Bahkan perubahan dari deklarasi jarak jauh ke lokal tidak menghapus
kewajiban jarak jauh. Deployment yang dibuat sebelum jurnal ini ada memerlukan inventaris awal
yang diaudit; sumber historis yang tidak tersedia tetap menjadi celah eksplisit.
Inventaris Docker harus dapat dibaca di setiap node yang berpartisipasi; daemon Docker yang
tidak tersedia tidak ditafsirkan sebagai inventaris kosong. Batasan-batasan ini menjaga
gerbang siklus hidup penuh tetap terbuka hingga migrasi alokasi dan penerimaan armada lulus.
