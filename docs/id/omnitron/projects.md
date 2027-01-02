---
id: "id/omnitron/projects"
slug: "/id/docs/omnitron/projects"
title: "Proyek dan stack"
description: "Buat atau daftarkan proyek Xec dan Kysera, jalankan perintah satu kali, dan awasi aplikasi di lingkungan bernama."
locale: "id"
canonicalId: "omnitron/projects"
canonicalSha256: "771661463b5c590e"
---

# Proyek dan stack {#projects-and-stacks}

Daftarkan repositori satu kali saja. Sebuah proyek memiliki aplikasi dan pustaka internalnya;
sebuah stack memilih aplikasi, infrastruktur, dan penempatan untuk satu lingkungan bernama.
`local`, `test`, `stage`, dan `prod` adalah nama stack biasa, bukan proyek yang terpisah.
Sebuah stack dapat berjalan pada satu mesin atau mencakup beberapa node, mencampurkan proses, kontainer,
dan layanan eksternal yang dikonfigurasi secara eksplisit.

| Batasan | Memiliki | Tidak menyiratkan |
| --- | --- | --- |
| Proyek | Repositori, definisi aplikasi, pustaka internal, konfigurasi stack | Satu server atau satu lingkungan |
| Stack | Pemilihan aplikasi, penimpaan layanan, node, kebijakan deployment | Proyek baru atau salinan kode sumber |
| Penempatan | Aplikasi/layanan tertentu pada satu node fisik | Kepemilikan seluruh stack |
| Koneksi layanan | Tujuan dan kredensial eksplisit milik konsumen | Izin untuk men-deploy atau menghentikan penyedia |

Simpan kode internal bersama di dalam paket workspace. Ambil pustaka dengan versi independen
dari [registri paket Omnitron](../getting-started/package-registry.md) dan kunci versinya. Checkout pengembangan adalah
penimpaan lokal yang eksplisit, bukan dependensi produksi pada sistem berkas repositori lain.

## Pilih proyek berdasarkan beban kerjanya {#choose-a-project}

Omnitron 0.4.15 menyediakan pilihan independen untuk otomasi, penyimpanan, dan pengawasan di **Projects → Create project**. Pilih tugas di bawah ini untuk melihat perintah CLI yang sesuai. Jalankan setiap contoh di direktori kosongnya masing-masing.

:::tabs{label="Pilih proyek mandiri"}
:::tab{label="Xec" value="xec"}
Gunakan Xec untuk pemeriksaan repositori sesuai permintaan. Starter ini memiliki satu dependensi runtime, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Perintah ini memeriksa program yang dihasilkan dengan Node, mencetak nama berkas, lalu keluar. Perluas `starter-task.js` dengan pekerjaan yang harus dilakukan oleh pemeriksaan Anda.
:::
:::tab{label="Kysera" value="kysera"}
Gunakan Kysera ketika sebuah skrip perlu menyimpan dan mengambil data. SQLite memungkinkan Anda mencoba seluruh alur di mesin Anda.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Perintah ini membuat `starter_events` di `starter.sqlite`, menyisipkan satu event melalui eksekutor Kysera, dan membacanya kembali berdasarkan ID-nya. Untuk basis data PostgreSQL atau MySQL yang sudah ada, pilih `--database postgresql` atau `--database mysql` saat pembuatan dan berikan `PROJECT_OBSERVATIONS_DATABASE_URL` saat menjalankan perintah. Gunakan basis data tempat contoh ini diizinkan membuat tabel dan menulis baris.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Gabungkan keduanya untuk tugas yang harus meninggalkan hasil persisten, seperti mencatat hasil pemeriksaan lokal.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec memeriksa program-program tersebut dan memanggil perintah data. Outputnya menyertakan ID event yang tersimpan. Setiap pemanggilan baru menulis satu baris. Manifesnya mencakup Xec, eksekutor Kysera, Kysely, dan driver SQLite. Tambahkan kueri laporan dan jadwal Anda saat beban kerja memerlukannya.
:::
:::

Setiap contoh berjalan hingga selesai dan mendeklarasikan nol stack. Jika suatu proses perlu tetap online, pilih `--service node` untuk worker biasa atau `--service titan` untuk siklus hidup aplikasi Titan. Omnitron kemudian mendeklarasikan stack `dev` dan mengamati kesiapan worker tersebut. Anda dapat menggabungkan salah satu layanan tersebut dengan pilihan otomasi dan penyimpanan yang sama.

Untuk mengoperasikan tugas melalui pengontrol, hasilkan definisinya di direktori proyek dengan `npm run --silent pipeline`. README yang dihasilkan akan memandu Anda memeriksa, menyimpan, meninjau, dan memulai definisi persis tersebut. Eksekusi dan outputnya muncul di bawah **Pipelines** di ruang kerja sistem. Peninjauan mengunci graf dan direktori kerja. Eksekusi menggunakan sumber dan dependensi yang ada di sana saat proses dimulai.

[Wawancara Studio](./studio.md#try-agent-studio) menyediakan cara terpandu untuk memilih kapabilitas yang sama dan memeriksa dampaknya sebelum membuat berkas.

## Bawa proyek Xec atau Kysera yang sudah ada {#bring-an-existing-project}

Dari repositori atau anggota workspace yang ingin Anda kelola, periksa deklarasi paket yang terdeteksi, hasilkan konfigurasi, lalu daftarkan direktorinya.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Pratinjau membaca manifes paket serta anggota workspace npm, Yarn, atau pnpm yang dideklarasikan. Penulisan hanya menambahkan `omnitron.config.ts` dengan `apps` dan `stacks` yang kosong. Skrip, dependensi, lockfile, dan basis data Anda yang sudah ada tetap mempertahankan siklus hidupnya saat ini. Jika repositori sudah memiliki konfigurasi, tinjau konfigurasi tersebut dan langsung lanjutkan ke pendaftaran.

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
dan [admisi rilis](./releases.md). Mempromosikan rilis tidak membuat proyek lain.

## Susun konfigurasi di repositori besar {#compose-configurations-in-a-large-repository}

Direktori konfigurasi yang dikelola secara independen di dalam repositori yang sama dapat
menyumbangkan stack kepada pemiliknya. Direktori tersebut tetap menjadi sumber konfigurasi, bukan
ruang kerja lain di menu proyek. Setiap stack sumber mendapatkan nama unik dan eksplisit di
proyek pemilik:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console mengekspos operasi yang sama melalui **Projects → Import stacks**. Direktori
harus diselesaikan di dalam repositori yang terdaftar; symlink tidak dapat keluar dari batas tersebut.
Petakan semua stack sumber yang dikonfigurasi dan yang dibuat pengguna. Tabrakan nama akan ditolak.
Konfigurasi adalah kode proyek yang dapat dieksekusi: mengimpornya merupakan operasi administrator.

`project add` baru untuk direktori yang sudah dimiliki oleh proyek terdaftar akan ditolak
dengan panduan untuk mengimpor stack-nya. Pengaturan proyek menampilkan sumber konfigurasi;
navigasi tetap **proyek → stack**.

## Konsolidasikan pendaftaran lama tanpa mengganggu aplikasi {#consolidate-an-older-registration-without-interrupting-applications}

Jika subdirektori repositori sebelumnya didaftarkan sebagai `sample-research`, lampirkan
identitas runtime-nya yang sudah ada secara eksplisit:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Ini secara atomik menghapus proyek katalog terpisah dan menetapkan konfigurasinya
ke `sample`. Operasi ini tidak menghentikan, memulai ulang, atau mengganti nama proses. Pengaturan mulai otomatis, secret,
checkpoint, identitas log/metrik, dan pendaftaran eksperimen yang ada tetap mempertahankan
namespace aslinya. Operasi stack CLI menyelesaikan nama publik ke namespace tersebut.
`omnitron logs sample/research/api` menyelesaikan aplikasi yang sama dengan nama sebelumnya.
Diagnostik proses tingkat rendah mungkin masih menampilkan nama runtime yang dipertahankan.

Log dan metrik di seluruh proyek menyertakan sumber konfigurasi yang dimiliki; memilih satu
stack mempersempitnya ke sumber tersebut. Console memulihkan pilihan tersimpan dari pendaftaran sebelumnya
di dalam proyek pemilik. Peta infrastruktur menggunakan kepemilikan yang sama.

RPC memerlukan `expectedRevision`; CLI dan Console menyediakan revisi katalog yang mereka
baca. Perubahan bersamaan akan menolak operasi alih-alih menimpanya. Kepemilikan konfigurasi
dan penghapusan baris proyek sebelumnya di-commit bersama di SQLite dengan durabilitas sinkron
FULL. Pemulihan dan enumerasi pencadangan basis data menyertakan setiap sumber.

Untuk membatalkan perubahan kepemilikan saja, tanpa mengembalikan riwayat yang lebih baru:

```bash
omnitron project configuration detach sample research
```

Ini memulihkan pendaftaran mandiri sebelumnya dan mempertahankan status runtime-nya.
Jangan memulihkan basis data daemon lengkap yang lama di atas telemetri yang lebih baru untuk membatalkan impor.
Pemilik dengan konfigurasi yang diimpor tidak dapat dihapus sampai konfigurasi tersebut dilepas.

## Gunakan kembali layanan lintas batas proyek {#reuse-a-service-across-project-boundaries}

Proyek konsumen tidak mengimpor konfigurasi penyedia atau berbagi siklus hidupnya.
Deklarasikan tujuan eksternal menggunakan `serviceOverrides.external` milik stack; ikat
kredensial konsumen melalui fasilitas secret proyek. Penyedia tetap
bertanggung jawab atas deployment, data, dan ketersediaannya. Menghentikan konsumen tidak boleh
menghentikan penyedia tersebut atau menghapus datanya. Gunakan kredensial terpisah dengan hak akses paling minimal untuk
setiap stack konsumen, dengan versi API/protokol dan kebijakan kompatibilitas yang eksplisit.

Saat ini koneksi tersebut merupakan endpoint eksplisit. Penimpaan eksternal menonaktifkan penyediaan
lokal layanan tersebut; topologi melaporkan bukti konfigurasi, bukan bukti
lalu lintas langsung atau kesehatan. Penemuan kontrak lintas proyek, pemilihan penyedia otomatis,
dan peluncuran yang sadar-konsumen adalah kapabilitas bidang kontrol di masa depan, bukan
izin yang tersirat oleh endpoint atau nama tampilan bersama.

Lihat [ruang kerja topologi](./topology.md) dan
[kontrak bidang kontrol yang tangguh](./resilient-control-plane.md) untuk perbedaan
antara penempatan yang diinginkan, status yang diamati, dan eksekusi yang diterima.


## Verifikasi mulai stack mandiri {#verify-a-standalone-stack-start}

Untuk menjaga stack lokal tetap berada pada kode yang telah ditinjau sementara checkout pengembang berubah,
[siapkan dan pilih rilis lokal](./releases.md#pin-a-local-stack). Catat
pilihan tersebut untuk setiap stack. Direktori kerja dan data persistennya tetap
terpasang pada proyek yang terdaftar.
Jalur checkout bukan bukti mode pengembangan: periksa identitas rilis aplikasi
yang sedang berjalan. Lihat [mode pengembangan dan rilis terpilih](./releases.md#development-mode-and-a-selected-release)
untuk batasan pemilihan tingkat stack saat ini dan perilaku HMR.

Sebelum memulai stack lokal, buka **Stacks → Diagnose** atau jalankan
`omnitron stack diagnose sample local`. Pemeriksaan baca-saja ini menunjukkan siapa yang mengelola
setiap layanan dan prasyarat mana yang dapat diverifikasi saat aplikasi sedang dihentikan.

Saat Anda bermaksud memulai stack, jalankan `omnitron --json stack start sample local`.
Periksa kode keluar, `data.outcome`, serta hitungan `data.online` dan `data.total`.
Pemulaian sebagian mengembalikan kode keluar 1. Jika koneksi terputus, baca status
saat ini sebelum mengirimkan perintah mulai lainnya.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Buka bagian **Applications** pada stack di Console atau baca baris **Apps**
di status CLI. **Process** dan **Health** adalah kolom terpisah: proses yang online
mungkin gagal dalam pemeriksaan domain. Ringkasan kesehatan stack mengidentifikasi peringatan,
kegagalan, dan observasi yang hilang; detail mempertahankan aplikasi dan node.
**Start prerequisites** memeriksa konfigurasi dan penyediaan tanpa memulai
apa pun. Lihat [pembacaan proses dan kesehatan](./diagnostics.md#process-health-and-start-prerequisites).

Deployment mandiri menggunakan alur kerja mulai biasa. Pada klaster HA yang terdaftar,
operator yang memulihkan instalasi yang sebelumnya dihentikan dapat
[melanjutkan rilis terverifikasinya](#resume-installed-applications).

## Penghentian stack terkonfirmasi {#confirmed-stack-stops}

Di Console, pilih **Review stop…** pada kartu stack atau halaman detailnya. Inventaris
baca-saja yang sama tersedia bagi viewer dengan
`omnitron --json stack stop <project> <stack> --dry-run`. Setiap baris mengidentifikasi node, registrasi runtime,
aplikasi, dan kontainer. Owner yang tidak tersedia atau binding sumber yang hilang
tampil beserta alasannya dan mencegah konfirmasi. Membuka atau menutup peninjauan
tidak mengubah resume otomatis maupun membuat operasi penghentian.

Pilih apakah akan menghentikan **aplikasi dan infrastruktur** (default) atau
**aplikasi saja**, dengan mempertahankan kontainer stack tersebut. Untuk opsi yang terakhir, gunakan
`--keep-infrastructure` baik saat peninjauan maupun eksekusi:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operator dapat mengonfirmasi inventaris yang ditinjau di Console. Untuk otomatisasi, teruskan
`data.digest` yang dikembalikan ke perintah yang sama dengan `--review <digest>`.
Administrator lokal yang menyiapkan transisi runtime dingin juga dapat meneruskan
`--for-runtime <artifact>` (mempertahankan infrastruktur dingin dan menahan cadangan)
serta `--backup-window-minutes <1-60>` (default `15`).
Digest mengikat mode yang dipilih beserta inventaris aplikasi/sumber daya.
Mengubah mode, generasi proses, alokasi, atau daftar sumber daya memerlukan peninjauan ulang yang baru.
Status keluar bukan nol dan digest bernilai null berarti dampak penuh tidak dapat diverifikasi.
Setelah terputusnya jaringan yang tidak pasti, periksa status penghentian umum, lokal, atau `--keep-infrastructure`
dengan `omnitron stack status <project> <stack>` (memeriksa `stopOperation`).
Untuk penghentian **penuh** jarak jauh (tanpa `--keep-infrastructure`), konfirmasikan status dengan
`omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`;
untuk rilis immutable terpilih pada penerima yang terdaftar, konfirmasikan peluncuran dengan
`omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>`
(lihat [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` menyiapkan rencana yang telah diperiksa kepemilikannya pada
**setiap node yang berpartisipasi sebelum mengirim penghentian apa pun**. Setiap node mencatat identitas
operasi dalam jurnal SQLite pribadinya, generasi aplikasi saat ini, dan
ID kontainer Docker yang immutable. Rencana kedaluwarsa setelah sepuluh menit sebelum eksekusi.
Persiapan tidak menghentikan aplikasi atau menghapus kontainer.

Setelah diterima, controller menonaktifkan resume stack otomatis secara tahan lama. Process
owner menyimpan pagar eksekusi terpisah sebelum menghentikan apa pun. Pagar tersebut
juga menolak restart watcher, penskalaan, dan start pemulihan otomatis. Start stack
baru yang eksplisit hanya dapat menghapusnya setelah penghentian sebelumnya terkonfirmasi.

Pada mode default, aplikasi berhenti sebelum infrastrukturnya.
Rekonsiliasi infrastruktur dan provisioning yang sudah diterima dikuras sebelum
penghapusan kontainer secara anggun. Volume Docker dipertahankan. Keluarnya proses yang gagal
mencegah penghapusan infrastruktur pada node tersebut.

Dengan `--keep-infrastructure`, penghentian aplikasi dan pagar eksekusinya adalah
sama, tetapi kontainer yang ada, kepemilikan infrastruktur, dan inventaris target jarak jauh
tetap dipertahankan. Rilis yang dipilih tidak berubah. Resume aplikasi otomatis
dinonaktifkan di kedua mode: mempertahankan kontainer tidak mengaktifkan kembali aplikasi
setelah backend atau owner dimulai ulang. Gunakan start stack eksplisit ketika pemeliharaan
selesai. Oleh karena itu, stack aplikasi yang berhenti tetap dapat memiliki infrastruktur yang berjalan;
periksa `stack runtime` dan diagnostik infrastruktur secara terpisah. Stack lain
dan koneksi RPC node tetap tersedia.

Node mengembalikan tanda terima yang tahan lama hanya setelah penghentian proses, layanan RPC
yang ditarik, dan hasil infrastruktur yang diminta terkonfirmasi: ketiadaan kontainer
untuk penghentian penuh, atau ID kontainer yang dipertahankan yang sama untuk penghentian aplikasi saja.
Inventaris kontainer yang dipertahankan yang berubah membuat operasi tetap tidak terkonfirmasi. Mengulangi identitas operasi
akan merekonsiliasi tanda terimanya; tanda terima lama tidak dapat mengakui generasi aplikasi
yang lebih baru. Batas waktu habis atau koneksi yang terputus tetap **tidak terkonfirmasi**. Hal itu tidak berarti
bahwa aplikasi telah berhenti, dan tidak memicu fallback yang mematikan proses
hanya berdasarkan nama aplikasi, port, atau direktori.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Respons menyertakan `stopOperation`: identitas, fase, intensi yang dikomit,
hasil per node, dan alasan diagnostiknya. Console menggunakan status terpersistensi yang sama,
termasuk setelah muat ulang halaman/backend. Penghentian yang gagal mempertahankan sumber daya yang dibutuhkan
untuk rekonsiliasi; selesaikan penghentian tersebut sebelum memulai deployment baru. Setiap penghentian oleh pengguna
mencatat keberhasilan atau kegagalan di jejak audit.

### Melanjutkan aplikasi yang terinstal {#resume-installed-applications}

Setelah operator mengonfirmasi penghentian yang ditandatangani, controller terpilih dapat melanjutkan aplikasi terinstal yang sama pada node asalnya. Gunakan **Resume installed apps** di Console atau jalankan:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Setiap node harus masih terikat ke stack sumber serta mempertahankan generasi proses yang dihentikan dan artefak rilis yang terverifikasi. Penghentian tersebut harus mengidentifikasi operasi persis dari setiap node dan tidak boleh telah menghapus kontainer apa pun. Penempatan yang berubah, kapabilitas owner yang hilang, tanda terima lama tanpa ID operasi node, atau instalasi yang hilang akan mencegah pemulihan. Tinjau penghentian baru untuk menggantikan tanda terima yang lebih lama. Gunakan deployment ketika aplikasi memerlukan rilis atau konfigurasi yang berbeda.

Process owner mengikat generasi aplikasi, konfigurasi peluncuran, manifes, arsip, dan pohon terinstal saat peluncuran terverifikasi. Peningkatan backend saja tidak dapat merekonstruksi bukti ini untuk owner lama. Aplikasi Node klasik harus mengakui kesiapan melalui IPC dalam 30 detik (misalnya, `process.send?.("ready")`).

Persiapan memeriksa setiap node sebelum peluncuran pertama. Setiap owner melanjutkan aplikasinya sesuai urutan dependensi. Sebuah node mengonfirmasi keberhasilan hanya setelah mengamati semuanya daring. Hasilnya mengidentifikasi operasi, masing-masing node, aplikasi yang diamati, waktu, dan alasan kegagalan. Pengakuan yang hilang memicu pembacaan tanda terima tahan lama milik node tersebut. Controller berhenti mengirim ke target pertama yang tidak pasti. CLI mengembalikan kode keluar bukan nol untuk hasil parsial atau tidak terkonfirmasi.

Gunakan status stack untuk memeriksa `resumeOperation` yang terpersistensi setelah terputusnya koneksi. Suatu observasi menggambarkan aplikasi pada saat itu juga. Untuk kesehatan terkini, periksa penempatan langsung stack dan diagnostik aplikasi. Setelah start parsial, periksa node yang terdampak, lalu tinjau dan selesaikan penghentian baru sebelum percobaan pemulihan berikutnya. Pemulihan membiarkan kebijakan startup otomatis yang sebelumnya dinonaktifkan tetap berlaku.

### Alokasi yang ada dan peluncuran {#existing-allocations-and-rollout}

Konfigurasi node yang dihasilkan membawa `managedOrigin: { project, stack }` dan
`infrastructureOwnership: 'controller'`. Stack sumber memiliki provisioning dan
migrasi; alokasi lokal yang dihasilkan menggunakan koneksi terselesaikan yang eksplisit dan
memulai aplikasi tanpa menciptakan stack infrastruktur lain. Lihat
[kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership). Baik
penghentian controller jarak jauh maupun penghentian langsung pada stack lokal yang dihasilkan tersebut menggunakan
protokol terikat-sumber yang sama, termasuk infrastrukturnya. Publikasi mempertahankan
binding dan menolak menimpa alokasi yang dimiliki oleh stack lain.
Alokasi tak terikat yang ada memerlukan migrasi eksplisit yang diperiksa buktinya;
controller baru tidak pernah menebak kepemilikan dari nama proyek. Owner dan
node lama yang tidak memiliki protokol ini harus ditingkatkan sebelum penghentian jarak jauh terkonfirmasi
tersedia. Penerima harus secara eksplisit mengonfirmasi `keepInfrastructure: true` dalam
inventaris/rencana dan tanda terimanya untuk penghentian aplikasi saja. Penerima warisan yang
mengabaikan bidang tersebut ditolak selama persiapan, sebelum node mana pun dihentikan;
controller tidak pernah diam-diam menggantinya dengan penghentian penuh. Ini adalah prasyarat
aktivasi, bukan mode kompatibilitas otomatis.

Namespace warisan `project/deployed/app` masih mendukung satu stack sumber per
proyek pada sebuah node. Stack sumber konkuren pada node yang sama memerlukan model
alokasi kanonis di [G09](./release-readiness.md); tabrakan akan ditolak sementara itu.
Tujuan deployment dicatat secara tahan lama sebelum pekerjaan jarak jauh dimulai. Penghentian menggabungkan
jurnal tersebut dengan deklarasi saat ini dan mempertahankan tujuan yang dihapus di seluruh
restart controller; kewajiban hanya dibersihkan setelah setiap tanda terima dan revisi
jurnal yang cocok. Bahkan perubahan dari deklarasi jarak jauh ke lokal tidak menghapus
kewajiban jarak jauh. Deployment yang dibuat sebelum jurnal ini ada memerlukan inventaris
awal yang diaudit; sumber historis yang tidak tersedia tetap menjadi celah eksplisit.
Inventaris Docker harus dapat dibaca pada setiap node yang berpartisipasi; daemon Docker yang tidak tersedia
tidak ditafsirkan sebagai inventaris kosong. Untuk stack jarak jauh pada
host Linux user-manager, `omnitron stack maintenance --user-hold` mengunci secara ketat
ke rilis jarak jauh terpilih milik stack dan penerima yang terdaftar (lihat
[pengiriman sistem Linux](./cluster.md#linux-system-delivery)), dan deployment
jarak jauh terkonfirmasi di penyimpanan pribadi default controller secara otomatis
menghentikan arsip aplikasi usang yang tidak direferensikan setelah dua pengganti terkonfirmasi
sambil mempertahankan rollback (lihat
[penghentian arsip pasca-konfirmasi](./releases.md#post-confirmation-archive-retirement)).
Batasan-batasan ini menjaga gerbang siklus hidup penuh tetap terbuka hingga migrasi alokasi
dan penerimaan armada lulus.
