---
id: "id/omnitron/projects"
slug: "/id/docs/omnitron/projects"
title: "Proyek dan stack"
description: "Buat atau daftarkan proyek Xec dan Kysera, jalankan perintah sekali jalan, dan awasi aplikasi di lingkungan bernama."
locale: "id"
canonicalId: "omnitron/projects"
canonicalSha256: "e3f00ddaa7514bb3"
---

# Proyek dan stack {#projects-and-stacks}

Daftarkan repositori sekali saja. Sebuah proyek memiliki aplikasi dan pustaka internalnya sendiri;
sebuah stack memilih aplikasi, infrastruktur, dan penempatan untuk satu lingkungan bernama.
`local`, `test`, `stage`, dan `prod` adalah nama stack biasa, bukan proyek terpisah.
Sebuah stack dapat berjalan di satu mesin atau mencakup beberapa node, menggabungkan proses, kontainer,
dan layanan eksternal yang dikonfigurasi secara eksplisit.

| Batasan | Memiliki | Tidak menyiratkan |
| --- | --- | --- |
| Proyek | Repositori, definisi aplikasi, pustaka internal, konfigurasi stack | Satu server atau satu lingkungan |
| Stack | Pemilihan aplikasi, penimpaan layanan, node, kebijakan deployment | Proyek baru atau salinan kode sumber |
| Penempatan | Aplikasi/layanan tertentu pada node fisik | Kepemilikan atas keseluruhan stack |
| Koneksi layanan | Tujuan dan kredensial eksplisit milik konsumen | Izin untuk men-deploy atau menghentikan penyedia |

Simpan kode internal bersama dalam paket workspace. Ambil pustaka dengan versi independen
dari [registri paket Omnitron](../getting-started/package-registry.md) dan kunci versinya. Checkout pengembangan adalah
penimpaan lokal yang eksplisit, bukan dependensi produksi pada sistem file repositori lain.

## Memilih proyek berdasarkan beban kerjanya {#choose-a-project}

Omnitron 0.4.15 menawarkan pilihan independen untuk otomatisasi, penyimpanan, dan pengawasan di **Projects → Create project**. Pilih pekerjaan di bawah ini untuk melihat perintah CLI yang sesuai. Jalankan setiap contoh di direktori kosongnya sendiri.

:::tabs{label="Pilih proyek mandiri"}
:::tab{label="Xec" value="xec"}
Gunakan Xec untuk pemeriksaan repositori sesuai permintaan. Starter ini memiliki satu dependensi runtime, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Perintah tersebut memeriksa program yang dihasilkan dengan Node, mencetak nama file, lalu keluar. Perluas `starter-task.js` dengan pekerjaan yang harus dilakukan oleh pemeriksaan Anda.
:::
:::tab{label="Kysera" value="kysera"}
Gunakan Kysera ketika sebuah skrip perlu menyimpan dan mengambil data. SQLite memungkinkan Anda mencoba seluruh alur di mesin Anda.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Perintah tersebut membuat `starter_events` di `starter.sqlite`, menyisipkan satu event melalui eksekutor Kysera, dan membacanya kembali berdasarkan ID-nya. Untuk basis data PostgreSQL atau MySQL yang sudah ada, pilih `--database postgresql` atau `--database mysql` saat pembuatan dan berikan `PROJECT_OBSERVATIONS_DATABASE_URL` saat menjalankan perintah. Gunakan basis data tempat contoh tersebut boleh membuat tabel dan menulis baris.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Gabungkan keduanya untuk pekerjaan yang harus meninggalkan hasil persisten, seperti mencatat hasil dari pemeriksaan lokal.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec memeriksa program dan memanggil perintah data. Output-nya mencakup ID event yang tersimpan. Setiap pemanggilan baru menulis satu baris. Manifes mencakup Xec, eksekutor Kysera, Kysely, dan driver SQLite. Tambahkan kueri laporan dan jadwal Anda ketika beban kerja memerlukannya.
:::
:::

Setiap contoh berjalan hingga selesai dan mendeklarasikan nol stack. Jika sebuah proses perlu tetap online, pilih `--service node` untuk worker biasa atau `--service titan` untuk siklus hidup aplikasi Titan. Omnitron kemudian mendeklarasikan stack `dev` dan mengamati kesiapan worker. Anda dapat menggabungkan layanan mana pun dengan pilihan otomatisasi dan penyimpanan yang sama.

Untuk mengoperasikan tugas melalui pengontrol, hasilkan definisinya di direktori proyek dengan `npm run --silent pipeline`. README yang dihasilkan memandu Anda melalui pemeriksaan, penyimpanan, peninjauan, dan pemulaian definisi persis tersebut. Eksekusi dan output-nya muncul di bawah **Pipelines** pada ruang kerja sistem. Peninjauan mengunci graf dan direktori kerja. Eksekusi menggunakan sumber dan dependensi yang ada di sana saat proses dimulai.

[Wawancara Studio](./studio.md#try-agent-studio) menawarkan cara terpandu untuk memilih kapabilitas yang sama dan memeriksa efeknya sebelum membuat file.

## Membawa proyek Xec atau Kysera yang sudah ada {#bring-an-existing-project}

Dari repositori atau anggota workspace yang ingin Anda kelola, periksa deklarasi paket yang terdeteksi, hasilkan konfigurasi, lalu daftarkan direktori tersebut.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Pratinjau membaca manifes paket dan anggota workspace npm, Yarn, atau pnpm yang dideklarasikan. Penulisan hanya menambahkan `omnitron.config.ts` dengan `apps` dan `stacks` kosong. Skrip, dependensi, lockfile, dan basis data Anda yang ada tetap mempertahankan siklus hidupnya saat ini. Jika repositori sudah memiliki konfigurasi, tinjau konfigurasi tersebut dan langsung lanjutkan ke pendaftaran.

## Memulai dengan satu konfigurasi {#start-with-one-configuration}

Definisikan aplikasi sekali di `omnitron.config.ts` root, dan jelaskan lingkungan
dalam peta `stacks`-nya. Daftarkan root, lalu gunakan identitas proyek yang sama di mana saja:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Lihat [konfigurasi](./configuration.md), [penimpaan infrastruktur](./infrastructure.md#stack-level-overrides),
dan [penerimaan rilis](./releases.md). Mempromosikan rilis tidak membuat proyek lain.

## Menyusun konfigurasi di repositori besar {#compose-configurations-in-a-large-repository}

Direktori konfigurasi yang dikelola secara independen di dalam repositori yang sama dapat
menyumbangkan stack kepada pemiliknya. Direktori itu tetap menjadi sumber konfigurasi, bukan
ruang kerja lain di menu proyek. Setiap stack sumber mendapatkan nama yang eksplisit dan unik di
proyek pemiliknya:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console mengekspos operasi yang sama melalui **Projects → Import stacks**. Direktori
harus berada di dalam repositori terdaftar; symlink tidak dapat keluar dari batas tersebut.
Petakan semua stack sumber yang dikonfigurasi dan yang dibuat pengguna. Tabrakan nama akan ditolak.
Konfigurasi adalah kode proyek yang dapat dieksekusi: mengimpornya adalah operasi administrator.

`project add` baru untuk direktori yang sudah dimiliki oleh proyek terdaftar ditolak
dengan panduan untuk mengimpor stack-nya. Pengaturan proyek menampilkan sumber konfigurasi;
navigasi tetap **project → stack**.

## Mengonsolidasikan pendaftaran lama tanpa mengganggu aplikasi {#consolidate-an-older-registration-without-interrupting-applications}

Jika subdirektori repositori sebelumnya terdaftar sebagai `sample-research`, lampirkan
identitas runtime yang sudah ada secara eksplisit:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Ini secara atomik menghapus proyek katalog yang terpisah dan menetapkan konfigurasinya
ke `sample`. Tindakan ini tidak menghentikan, memulai ulang, atau mengganti nama proses. Pengaturan mulai otomatis, rahasia,
checkpoint, identitas log/metrik, dan pendaftaran eksperimen yang ada mempertahankan
namespace aslinya. Operasi stack CLI menyelesaikan nama publik ke namespace tersebut.
`omnitron logs sample/research/api` mengarah ke aplikasi yang sama seperti nama lamanya.
Diagnostik proses tingkat rendah mungkin masih menampilkan nama runtime yang dipertahankan.

Log dan metrik tingkat proyek mencakup sumber konfigurasi yang dimiliki; memilih satu
stack mempersempitnya ke sumber tersebut. Console memulihkan pilihan tersimpan dari pendaftaran lama
di dalam proyek pemiliknya. Peta infrastruktur menggunakan kepemilikan yang sama.

RPC memerlukan `expectedRevision`; CLI dan Console memberikan revisi katalog yang mereka
baca. Perubahan bersamaan menolak operasi alih-alih menimpanya. Kepemilikan konfigurasi
dan penghapusan baris proyek lama di-commit bersama di SQLite dengan durabilitas sinkron penuh (`FULL`).
Pemulihan dan pencacahan cadangan basis data mencakup setiap sumber.

Untuk membatalkan hanya perubahan kepemilikan, tanpa mengembalikan riwayat yang lebih baru:

```bash
omnitron project configuration detach sample research
```

Ini memulihkan pendaftaran mandiri yang lama dan mempertahankan status runtime-nya.
Jangan memulihkan basis data daemon lengkap yang lama di atas telemetri yang lebih baru untuk membatalkan impor.
Pemilik dengan konfigurasi impor tidak dapat dihapus sampai konfigurasi tersebut dilepas.

## Menggunakan kembali layanan lintas batas proyek {#reuse-a-service-across-project-boundaries}

Proyek konsumen tidak mengimpor konfigurasi penyedia atau berbagi siklus hidupnya.
Deklarasikan tujuan eksternal menggunakan `serviceOverrides.external` milik stack; ikat
kredensial konsumen melalui fasilitas rahasia proyek. Penyedia tetap
bertanggung jawab atas deployment, data, dan ketersediaannya. Menghentikan konsumen tidak boleh
menghentikan penyedia tersebut atau menghapus datanya. Gunakan kredensial terpisah dengan hak istimewa paling minimal untuk
setiap stack konsumen, dengan versi API/protokol dan kebijakan kompatibilitas yang eksplisit.

Saat ini koneksi tersebut merupakan endpoint eksplisit. Penimpaan eksternal menonaktifkan penyediaan lokal
untuk layanan tersebut; topologi melaporkan bukti konfigurasi, bukan bukti
lalu lintas langsung atau kesehatan. Penemuan kontrak lintas proyek, pemilihan penyedia otomatis,
dan peluncuran yang sadar konsumen adalah kapabilitas control-plane masa depan, bukan
izin yang tersirat oleh endpoint atau nama tampilan bersama.

Lihat [ruang kerja topologi](./topology.md) dan
[kontrak control-plane yang tangguh](./resilient-control-plane.md) untuk perbedaan
antara penempatan yang diinginkan, status yang diamati, dan eksekusi yang diterima.


## Memverifikasi startup stack mandiri {#verify-a-standalone-stack-start}

Untuk menjaga stack lokal pada kode yang telah ditinjau sementara checkout pengembang berubah,
[siapkan dan pilih rilis lokal](./releases.md#pin-a-local-stack). Catat
pilihan untuk setiap stack. Direktori kerja dan data persistennya tetap
terpasang pada proyek terdaftar.
Path checkout bukan bukti mode pengembangan: periksa identitas rilis
aplikasi yang sedang berjalan. Lihat [mode pengembangan dan rilis terpilih](./releases.md#development-mode-and-a-selected-release)
untuk batasan pemilihan tingkat stack saat ini dan perilaku HMR.

Sebelum memulai stack lokal, buka **Stacks → Diagnose** atau jalankan
`omnitron stack diagnose sample local`. Pemeriksaan baca-saja ini menunjukkan siapa yang mengelola
setiap layanan dan prasyarat mana yang dapat diverifikasi saat aplikasi dihentikan.

Ketika Anda bermaksud memulai stack, jalankan `omnitron --json stack start sample local`.
Periksa kode keluar, `data.outcome`, serta hitungan `data.online` dan `data.total`.
Pemulaian sebagian mengembalikan kode keluar 1. Jika koneksi terputus, baca status
saat ini sebelum mengirimkan pemulaian lagi.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Buka bagian **Applications** milik stack di Console atau baca baris **Apps**
di status CLI. **Process** dan **Health** adalah kolom terpisah: proses yang online
mungkin memiliki pemeriksaan domain yang gagal. Ringkasan kesehatan stack mengidentifikasi peringatan,
kegagalan, dan pengamatan yang hilang; detailnya menyimpan informasi aplikasi dan node.
**Start prerequisites** memeriksa konfigurasi dan penyediaan tanpa memulai
apa pun. Lihat [pembacaan proses dan kesehatan](./diagnostics.md#process-health-and-start-prerequisites).

Deployment mandiri menggunakan alur kerja pemulaian biasa. Pada klaster HA yang terdaftar,
operator yang memulihkan instalasi yang sebelumnya dihentikan dapat
[melanjutkan rilis terverifikasinya](#resume-installed-applications).

## Penghentian stack terkonfirmasi {#confirmed-stack-stops}

Di Console, pilih **Review stop…** pada kartu stack atau halaman detailnya. Inventaris
hanya-baca yang sama tersedia bagi viewer dengan
`omnitron --json stack stop <project> <stack> --dry-run`. Setiap baris mengidentifikasi node, pendaftaran runtime,
aplikasi, dan kontainer. Owner yang tidak tersedia atau source binding yang hilang
akan ditampilkan beserta alasannya dan mencegah konfirmasi. Membuka atau menutup tinjauan
tidak mengubah pelanjutan otomatis atau membuat operasi penghentian.

Pilih apakah akan menghentikan **aplikasi dan infrastruktur** (default) atau
**aplikasi saja**, dengan mempertahankan kontainer stack tersebut. Untuk opsi kedua, gunakan
`--keep-infrastructure` baik saat peninjauan maupun eksekusi:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operator dapat mengonfirmasi inventaris yang telah ditinjau di Console. Untuk otomatisasi, teruskan
`data.digest` yang dikembalikan ke perintah yang sama dengan `--review <digest>`.
Digest ini mengikat mode yang dipilih serta inventaris aplikasi/sumber daya.
Mengubah mode, generasi proses, alokasi, atau daftar sumber daya memerlukan tinjauan ulang.
Status keluar bukan nol dan digest bernilai null berarti dampak penuh tidak dapat diverifikasi.

`omnitron stack stop <project> <stack>` menyiapkan rencana yang telah diperiksa kepemilikannya pada
**setiap node yang berpartisipasi sebelum mengirim perintah henti apa pun**. Setiap node mencatat identitas
operasi dalam jurnal SQLite privatnya, generasi aplikasi saat ini, dan
ID kontainer Docker yang immutable. Rencana kedaluwarsa setelah sepuluh menit sebelum eksekusi.
Tahap persiapan tidak menghentikan aplikasi atau menghapus kontainer.

Setelah diterima, controller menonaktifkan pelanjutan stack otomatis secara persisten. Process
owner menyimpan pembatas eksekusi (execution fence) terpisah sebelum menghentikan apa pun. Pembatas tersebut
juga menolak restart watcher, penskalaan, dan startup pemulihan otomatis. Perintah mulai
stack baru yang eksplisit hanya dapat menghapusnya setelah penghentian sebelumnya terkonfirmasi.

Dalam mode default, aplikasi dihentikan sebelum infrastrukturnya.
Rekonsiliasi infrastruktur dan penyediaan (provisioning) yang sudah diterima diselesaikan terlebih dahulu sebelum
penghapusan kontainer secara anggun (graceful). Volume Docker tetap dipertahankan. Kegagalan proses untuk keluar
mencegah penghapusan infrastruktur pada node tersebut.

Dengan `--keep-infrastructure`, penghentian aplikasi dan pembatas eksekusinya bekerja dengan cara
yang sama, tetapi kontainer yang ada, kepemilikan infrastruktur, dan inventaris target jarak jauh
tetap dipertahankan. Rilis yang dipilih tidak berubah. Pelanjutan aplikasi otomatis
dinonaktifkan pada kedua mode: mempertahankan kontainer tidak akan mengaktifkan kembali aplikasi
setelah backend atau owner dimulai ulang. Gunakan perintah mulai stack secara eksplisit saat pemeliharaan
selesai. Oleh karena itu, stack aplikasi yang dihentikan dapat memiliki infrastruktur yang tetap berjalan;
periksa `stack runtime` dan diagnostik infrastruktur secara terpisah. Stack lain
dan koneksi RPC node tetap tersedia.

Node mengembalikan tanda terima persisten hanya setelah penghentian proses, penarikan layanan
RPC, dan hasil infrastruktur yang diminta terkonfirmasi: ketiadaan kontainer
untuk penghentian penuh, atau ID kontainer yang sama yang dipertahankan untuk penghentian aplikasi saja.
Perubahan inventaris kontainer yang dipertahankan membuat operasi tetap tidak terkonfirmasi. Mencoba ulang identitas operasi
akan merekonsiliasi tanda terimanya; tanda terima lama tidak dapat mengakui generasi aplikasi
berikutnya. Timeout atau koneksi yang terputus tetap berstatus **tidak terkonfirmasi**. Hal itu tidak berarti
bahwa aplikasi telah berhenti, dan tidak memicu mekanisme cadangan yang mematikan proses berdasarkan
nama aplikasi mentah, port, atau direktori saja.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Respons mencakup `stopOperation`: identitas, fase, intensi yang telah dikomit,
hasil per node, dan alasan diagnostik. Console menggunakan state persisten yang sama,
termasuk setelah muat ulang halaman atau backend. Penghentian yang gagal mempertahankan sumber daya yang diperlukan
untuk rekonsiliasi; selesaikan terlebih dahulu sebelum memulai deployment baru. Setiap penghentian oleh pengguna
mencatat keberhasilan maupun kegagalan dalam jejak audit.

### Melanjutkan aplikasi yang terpasang {#resume-installed-applications}

Setelah operator mengonfirmasi penghentian yang ditandatangani, controller terpilih dapat melanjutkan aplikasi terpasang yang sama pada node asalnya. Gunakan **Resume installed apps** di Console atau jalankan:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Setiap node harus masih terikat ke stack sumber serta mempertahankan generasi proses yang dihentikan dan artefak rilis yang terverifikasi. Penghentian harus mengidentifikasi operasi yang tepat pada setiap node dan tidak boleh menghapus kontainer apa pun. Perubahan penempatan (placement), kapabilitas owner yang hilang, tanda terima lama tanpa ID operasi node, atau instalasi yang hilang akan mencegah pemulihan. Tinjau penghentian baru untuk menggantikan tanda terima yang lebih lama. Gunakan deployment ketika aplikasi memerlukan rilis atau konfigurasi yang berbeda.

Process owner mengikat generasi aplikasi, konfigurasi peluncuran, manifes, arsip, dan pohon direktori terpasang saat peluncuran terverifikasi. Pembaruan backend saja tidak dapat merekonstruksi bukti ini untuk owner lama. Aplikasi Node klasik harus mengirimkan pengakuan kesiapan melalui IPC dalam waktu 30 detik (misalnya, `process.send?.("ready")`).

Tahap persiapan memeriksa setiap node sebelum peluncuran pertama. Setiap owner melanjutkan aplikasinya sesuai urutan dependensi. Sebuah node mengonfirmasi keberhasilan hanya setelah mengamati semuanya dalam kondisi online. Hasilnya mengidentifikasi operasi, masing-masing node, aplikasi yang diamati, waktu, dan alasan kegagalan. Pengakuan yang hilang memicu pembacaan tanda terima persisten node. Controller berhenti melakukan pengiriman perintah pada target pertama yang tidak pasti. CLI mengembalikan kode keluar bukan nol untuk hasil parsial atau tidak terkonfirmasi.

Gunakan status stack untuk memeriksa `resumeOperation` yang tersimpan setelah terjadi pemutusan koneksi. Sebuah observasi menggambarkan kondisi aplikasi pada saat itu juga. Untuk kesehatan terkini, periksa penempatan langsung (live placement) stack dan diagnostik aplikasi. Setelah startup parsial, periksa node yang terdampak, lalu tinjau dan selesaikan penghentian baru sebelum melakukan upaya pemulihan lainnya. Pemulihan membiarkan kebijakan startup otomatis yang sebelumnya dinonaktifkan tetap berlaku.

### Alokasi yang ada dan peluncuran bertahap {#existing-allocations-and-rollout}

Konfigurasi node yang dihasilkan membawa `managedOrigin: { project, stack }` dan
`infrastructureOwnership: 'controller'`. Stack sumber memiliki kendali atas provisioning dan
migrasi; alokasi lokal yang dihasilkan menggunakan koneksi terselesaikan (resolved connections) yang eksplisit dan
memulai aplikasi tanpa menciptakan stack infrastruktur lain. Lihat
[kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership). Baik
penghentian controller jarak jauh maupun penghentian langsung pada stack lokal yang dihasilkan tersebut menggunakan
protokol terikat-sumber yang sama, termasuk infrastrukturnya. Publikasi mempertahankan
ikatan tersebut dan menolak menimpa alokasi yang dimiliki oleh stack lain.
Alokasi yang sudah ada tanpa ikatan memerlukan migrasi eksplisit yang diperiksa buktinya;
controller baru tidak pernah menebak kepemilikan dari nama proyek. Owner dan
node lama yang belum memiliki protokol ini harus diperbarui sebelum penghentian jarak jauh terkonfirmasi
tersedia. Penerima harus mengonfirmasi secara eksplisit `keepInfrastructure: true` dalam
inventaris/rencana dan tanda terimanya untuk penghentian aplikasi saja. Penerima lawas yang
mengabaikan kolom tersebut ditolak selama tahap persiapan, sebelum node mana pun dihentikan;
controller tidak pernah diam-diam menggantinya dengan penghentian penuh. Ini merupakan prasyarat
aktivasi, bukan mode kompatibilitas otomatis.

Namespace `project/deployed/app` lawas masih mendukung satu stack sumber per
proyek pada sebuah node. Stack sumber yang berjalan bersamaan pada node yang sama memerlukan model
alokasi kanonis di [G09](./release-readiness.md); sementara itu, tabrakan (collision) akan ditolak.
Tujuan deployment dicatat secara persisten sebelum pekerjaan jarak jauh dimulai. Operasi henti menggabungkan
jurnal tersebut dengan deklarasi saat ini dan mempertahankan tujuan yang telah dihapus di seluruh
restart controller; kewajiban hanya dibersihkan setelah setiap tanda terima dan revisi jurnal
yang cocok terpenuhi. Bahkan perubahan dari deklarasi jarak jauh ke lokal tidak menghapus
kewajiban jarak jauh. Deployment yang dibuat sebelum jurnal ini ada memerlukan inventaris awal
yang diaudit; sumber historis yang tidak tersedia tetap menjadi celah eksplisit.
Inventaris Docker harus dapat dibaca di setiap node yang berpartisipasi; daemon Docker yang tidak tersedia
tidak ditafsirkan sebagai inventaris kosong. Batasan-batasan ini menjaga
gerbang siklus hidup penuh tetap terbuka hingga migrasi alokasi dan penerimaan armada (fleet acceptance) lolos.
