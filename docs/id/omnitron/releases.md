---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artefak, atestasi pada stack, serta pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "27bfe82204c9fa07"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan pembuatan artefak dari penerapan. Sebuah rilis
mencatat **commit proyek** dan **commit Omnitron** yang digunakan untuk membangun
aplikasi-aplikasinya. Build dijalankan pada clone yang bersih serta menyimpan gate,
artefak, dan manifesnya.

## Pengembangan SDK lokal dan penerapan registri {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registri](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan kredensial pembaca (reader) terpisah kepada build runner. Verifikasi bahwa versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang tepat di katalog pnpm Anda beserta lockfile registri
yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan
hook pnpm kecil untuk repositori konsumer. Commit hook tersebut beserta lockfile
yang telah diperbarui. Hentikan aplikasi working-tree sebelum mengalihkan
dependensi yang terpasang. Dari workspace konsumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah tersebut membangun paket-paket yang dipilih dan memverifikasi resolusi
fisiknya di seluruh importer workspace. Profil privat di bawah `.omnitron/dev-sdk`
menyediakan override lokal dan lock pnpm untuk instalasi normal, perintah pengujian,
dan IDE. Biarkan perintah tetap berjalan saat mengedit platform. Perintah ini
memantau perubahan sumber, menunggu build berhasil, lalu menyegarkan aplikasi
online terdampak yang kebijakan watch-nya diaktifkan di stack lokal bernama
tersebut. Frontend Vite dapat menyajikan modul hasil build dari paket yang dipilih
melalui jalur HMR normalnya. Hilangkan `--stack` jika Anda ingin menangani pemuatan
ulang aplikasi sendiri. Gunakan `--no-watch` untuk memasang profil secara terpisah.
Lanjutkan kembali dengan `omnitron sdk dev --stack dev`. Pilihan yang disimpan tetap
bertahan, tetapi watcher adalah proses foreground: proses tersebut berhenti ketika
perintah tersebut keluar.

Mengubah pilihan terlebih dahulu menyimpan instalasi dependensi dan output build
saat ini di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari cadangan
basis data aplikasi: hal ini memungkinkan `sdk recover` memulihkan byte SDK
sebelumnya secara persis tanpa build ulang atau resolusi dependensi ulang.
Letakkan cache pada volume pengembangan dengan ruang yang cukup untuk jumlah
byte tersimpan yang dilaporkan. Build ulang one-shot eksplisit atau start yang
ditinjau juga menyimpan salinan pemulihan ketika pilihan sudah aktif. Cache hit
Turbo tetap dapat menggantikan file di direktori output.

Mulai Omnitron 0.4.13, setiap baris progres SDK menyebutkan fase berikutnya dan
memberikan durasi fase yang telah selesai beserta total waktu yang telah berlalu.
Inventarisasi mengukur file yang dipilih. Retensi menyalin file tersebut dan
memeriksa salinannya. Verifikasi memeriksa ulang file asli dan menyimpan bukti
pemulihan. Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan file, pemeriksaan input, dan penyalinan independen berjalan dengan
konkurensi terbatas. Bukti tersebut mencatat konten, mode, dan symbolic link dalam
urutan deterministik. Jika penyalinan gagal, semua penulis aktif menyelesaikan
tugasnya sebelum direktori staging privat dihapus. Pemulihan menolak suntingan
eksternal atau penulisan terinterupsi yang kepemilikannya tidak dapat dipastikan.
Hentikan konsumer sumber sebelum pemulihan; timeout bukanlah bukti bahwa writer
lama telah berhenti.

Untuk stack working-tree yang dihentikan secara sengaja, pastikan terlebih dahulu
bahwa penghentian terakhirnya mempertahankan infrastruktur. Dapatkan tinjauan start
baru pada kondisi terhenti tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu kali start untuk penghentian tersebut.
Generasi aplikasi pertama yang terkonfirmasi menetapkan tanda terima (receipt) SDK.
Jika balasannya hilang, periksa status yang dilaporkan sebelum mencoba lagi.
Aplikasi yang mengelola HMR-nya sendiri (`watch: false`) dilaporkan secara
terpisah. Tambahkan `--no-watch` untuk satu kali start yang ditinjau.

`omnitron --json sdk status` melaporkan origin aktif dan jumlah impor yang
terverifikasi. Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada
terhadap generasi owner saat ini.
Setelah menghentikan aplikasi yang menggunakan dev SDK, pilih perintah yang sesuai dengan distribusi di lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi terpasang dan SHA-512 cocok dengan lockfile registri yang dibekukan. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, file paket terpasang, dan dependensi transitif framework cocok. |

Atur `omnitron.release.frameworkInput` di manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut pada build rilis. Untuk rilis vendored, berikan revisi framework lengkap dengan `--omni-commit` beserta repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum memasang proyek. Gunakan `omnitron sdk recover` jika pengalihan distribusi terinterupsi.

## Membangun ulang artefak {#rebuilding-an-artifact}

Build tertarget menyelesaikan nama stack yang sama seperti daemon. Build membaca
`omnitron.stacks.json` dari direktori terdaftar di checkout yang bersih, lalu
menerapkan deklarasi dari file ecosystem dengan prioritas lebih tinggi jika
terjadi benturan nama. Pemilihan artefak, program migrasi basis data, dan statik
gateway menggunakan peta yang telah diselesaikan tersebut. File stack yang tidak
valid akan menghentikan build.

Daftarkan direktori yang berisi konfigurasi ecosystem. Builder melakukan clone
seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini dari
jalur yang terdaftar. Dimulai dari sana, builder mencari `pnpm-lock.yaml` terdekat
yang di-commit hingga ke root repositori. Direktori lockfile tersebut memiliki
instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang (nested)
dapat berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di
`project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi
bootstrap. Selama pemaketan, builder menyelesaikan titik masuk publiknya di dalam
graf aplikasi yang terpasang. Dependensi Titan yang hanya disediakan oleh
workspace induk akan gagal pada pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang
di-check-in dan manajer paket yang disematkan. Stempel waktu build dalam paket
framework yang bersih adalah waktu commit; catatan rilis merekam kapan build
benar-benar berjalan. Ekspor sumber tanpa metadata Git dapat memberikan
`SOURCE_DATE_EPOCH` dalam detik Unix penuh untuk stempel build. CI membandingkan
SHA-256 dari dua arsip yang dikompilasi dan dipaketkan secara independen serta
memverifikasi bahwa perubahan isi file atau izin eksekusi akan mengubah hash.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut dengan
sendirinya tidak mengidentifikasi proses yang sedang berjalan, atau membuktikan
bahwa dependensi native yang dibangun untuk macOS akan berjalan di Linux. Gunakan
tanda terima peluncuran dan runtime tujuan saat memeriksa stack.

### Memilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artefak, dan pemangkasan menggunakan
`OMNITRON_RELEASES_DIR` yang sama. Tanpanya, rilis berada di
`$OMNITRON_HOME/releases` (default: `~/.omnitron/releases`). Atur variabel ini di
lingkungan controller maupun CLI untuk menempatkan checkout sumber, dependensi
build terpasang, log, dan artefak pada disk khusus.

Buat direktori pada disk build yang sudah di-mount terlebih dahulu. Sebagai contoh:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus bersifat absolut dan sudah ada. Disk yang tidak tersedia
menggagalkan operasi; Omnitron tidak membuat jalur mount pengganti atau beralih
ke disk sistem. Output build sementara menggunakan direktori privat unik di
bawah root sementara OS (`TMPDIR` pada macOS/Linux, `TEMP`/`TMP` pada Windows).
Setiap child menerima direktori privat tersebut; penyelesaian normal, kegagalan,
dan pembatalan akan menghapusnya. Penghentian paksa proses build dapat
meninggalkan data sementara. Jaga agar jalur root sementara tetap pendek ketika
pengujian membuat soket Unix. `--keep-source` mempertahankan checkout sumber,
tetapi bukan file sementara.

Pemilihan penyimpanan menjadi milik host. Override lingkungan per-build tidak
dapat mengubah jalur ini. Mengubah direktori tidak memigrasikan katalog yang
sudah ada: pertahankan artefak dan registrasinya, serta koordinasikan relokasi
apa pun dengan build dan deployment yang aktif. Controller yang sedang berjalan
harus menerima pengaturan yang sama melalui aktivasi normal yang ditinjau.

### Mengkualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Pasang dependensi di setiap checkout menggunakan target Node dan versi pnpm yang
disematkan oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke
seluruh `node_modules` milik checkout lain juga menggunakan kembali status
workspace dan tautan checkout tersebut; lockfile yang cocok saja tidak
menjadikannya instalasi checkout ini. Sebaliknya, bagikan
[content-addressable store](https://pnpm.io/symlinked-node-modules-structure)
milik manajer paket. Pada checkout baru, jalankan pemeriksaan proyek yang
dideklarasikan secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi ketika store sudah berisi setiap paket yang
dibutuhkan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan
lockfile, pemeriksaan integritas arsip, dan skrip build yang diizinkan tetap
utuh. Menjalankan biner pengujian di baliknya secara langsung dapat membantu
mendiagnosis kegagalan, tetapi tidak membuktikan bahwa titik masuk manajer paket
normal telah lulus. Dependensi native harus sesuai dengan Node, sistem operasi,
dan arsitektur yang dipilih.

Pemeriksaan salinan kerja mencakup file yang ada selama proses tersebut. Untuk
rilis, commit sumber yang dimaksud dan gunakan builder yang ada. Builder membuat
clone baru, memasang dari lockfile yang dibekukan, serta mencatat gate dan
artefak yang dideklarasikan. Untuk arsip framework vendored, berikan revisi
sumber lengkap dan repositori lokal yang memuatnya; builder akan mereproduksi dan
memverifikasi byte-nya. Reproduksi menjalankan `pnpm run build` yang
dideklarasikan oleh framework, termasuk langkah generasi/deklarasi tambahan apa
pun, dengan pembacaan cache Turbo dinonaktifkan. Langkah ini tidak
menggantikannya dengan daftar tugas parsial. Hasilnya harus cocok dengan SHA-512
setiap arsip yang di-commit sebelum instalasi aplikasi atau gate dijalankan.
Repositori Git lokal adalah sumber yang didukung dan tidak memerlukan push.

Build paket SDK saat ini menyelesaikan compiler dari lockfile workspace. Untuk
SDK historis, pertahankan alat build yang dibutuhkan oleh revisi tersebut pada
`PATH` builder yang terisolasi. Jika skrip build-nya memanggil `npx`, sertakan
CLI npm yang dibundel bersama distribusi Node.js yang disematkan. Jalankan build
paket yang dideklarasikan dalam image yang sama, dengan `PATH` dan kebijakan
jaringan yang sama, sebelum mengkualifikasi rilis penuh. Tanda terima untuk
build penuh mengidentifikasi artefak yang dihasilkan.

Direktori controller yang terisolasi menjaga registrasi dan output kualifikasi
tetap berada di luar registri controller yang sedang berjalan. Buat direktori baru
untuk percobaan tersebut, biarkan daemon-nya berhenti, dan gunakan direktori
yang sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat berada secara
bersarang di dalam monorepo. Deklarasikan gate melalui `omnitron.release.gates`
di `package.json` milik workspace atau `scripts/gates.mjs` yang sudah ada, jangan
pernah keduanya. Tanpa salah satunya, manifes mencatat `not-run`; sebuah artefak
bukanlah bukti bahwa pengujian telah lulus. `OMNITRON_HOME` mengisolasi status
controller, bukan basis data pengujian, port aplikasi, atau layanan eksternal.
Konfigurasikan hal-hal tersebut secara terpisah untuk pemeriksaan proyek.

### Pertahankan semantik resolusi manajer paket {#keep-package-manager-resolution-semantics}

Rilis yang telah diperiksa mempertahankan graf dependensi produksi yang terpasang dari lockfile yang dibekukan (*frozen lockfile*). Penggunaan ulang build menghitung hash aturan override pnpm yang berlaku, urutannya, serta isi arsip override lokal. Berkas dengan kualifikasi versi, alias, pemilih khusus induk (*parent-specific selector*), dan penghapusan dependensi karenanya turut serta dalam identitas build yang sama tanpa dikonversi ke aturan manajer paket lain. Mengubah byte arsip pada jalur yang sama membatalkan kelayakan penggunaan ulang; checkout yang identik pada jalur sementara lain tidak membatalkannya. Arsip override lokal harus tetap berada di dalam workspace yang dipilih dan mempertahankan byte yang telah diverifikasi.

Bundel sumber yang dapat dipasang melalui npm merupakan keluaran yang berbeda. Bentuk override yang didukungnya lebih terbatas. Secara khusus, `parent>child` milik pnpm menargetkan turunan langsung (*immediate child*), sedangkan override bersarang npm juga memengaruhi keturunan yang lebih dalam. Omnitron menolak konversi yang tidak didukung alih-alih memperluas dampaknya. Arsip lokal dengan kualifikasi versi juga memerlukan jalur rilis yang telah diperiksa:

```bash
omnitron release build <project>
```

Langkah ini memaketkan graf terpasang yang telah diverifikasi untuk target yang dipilih. Langkah ini tidak melonggarkan pemeriksaan admisi sumber, lockfile, arsip, maupun runtime. Lihat [semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides) dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bawaan.

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi catatan asal-usul build publik di CLI, Console, dan manifes yang diekspor. Gunakan Git credential helper atau SSH agent untuk autentikasi. Build rilis menolak URL remote yang berisi informasi pengguna HTTP, kata sandi, parameter kueri, atau fragmen sebelum mengkloning atau mencatat alamat tersebut. Nama pengguna SSH biasa dan jalur repositori lokal tetap didukung.

Manifes yang sudah ada tetapi tidak aman atau cacat dilaporkan sebagai **manifest tidak valid**, beserta alasan penolakan yang aman; manifes tersebut tidak ditampilkan sebagai build yang belum selesai. Katalog menahan metadata mentahnya, termasuk manifes produser yang disematkan. Admisi memeriksa identitas yang sama tanpa mengubah byte yang telah dipinkan. Pulihkan manifes asli yang telah diverifikasi atau buat rilis baru dengan remote bebas kredensial; menyunting manifes yang dipilih akan membatalkan digest-nya.

### Operasi proyek yang independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build** di Console. Keduanya mengirim ke layanan Netron yang sama. ID pekerjaan yang dikembalikan mengidentifikasi pekerjaan tersebut di seluruh klien. Menutup klien tetap membiarkan pekerjaan berada di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terpasang, slot build, dan dukungan publikasi. Dialog build Console membaca kapabilitas yang sama dan menghormati controller lama yang hanya memiliki satu builder eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan. Pengiriman duplikat ditolak dengan menyertakan ID pekerjaan yang sudah ada. Gunakan ID tersebut untuk mengikuti atau membatalkan pekerjaan. Secara default, controller memulai hingga dua build, atau satu pada builder ber-CPU tunggal. Atur `releaseBuildConcurrency` pada konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan pekerjaan dalam antrean akan menghapusnya sebelum pemasangan atau eksekusi. Setiap pekerjaan yang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya sendiri.

Pekerjaan yang mengantre dan berjalan muncul di tampilan **Releases** proyek. Workspace global menampilkan pekerjaan aktif di seluruh proyek. Operator dapat membatalkan satu pekerjaan. Viewer dapat memeriksa progresnya. Override environment memerlukan akses administrator. Riwayat pekerjaan menyimpan nama environment dan menghilangkan nilainya. Setelah restart controller, manifes akhir memulihkan hasilnya. Pekerjaan yang tidak lengkap diidentifikasi sebagai terputus dan tersedia untuk diperiksa. Gunakan pengiriman baru untuk mencobanya kembali.

#### Deploy rilis yang terkualifikasi {#deploy-a-qualified-release}

Lakukan build pada mesin yang sesuai dengan target eksekusi, termasuk executable Node, ABI, dan libc. Titik masuk foreground `release build` mendukung builder CI terisolasi tanpa controller yang berjalan. Penyimpanan rilis bersama yang kompatibel dengan S3 dan telah dikonfigurasi membawa rilis terkualifikasi antara builder dan controller. Indeks dipublikasikan setelah seluruh byte tiba. Penulis saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan S3 PUT bersyarat (*conditional PUT*). Penerbit konkuren dengan build berbeda di bawah ID yang sama tidak dapat menimpa payload yang menang. Pengukuran konkuren dari build yang sama digabungkan terhadap indeks saat ini. Pembaca memverifikasi setiap payload dan manifes sebelum memasang rilis.

Tingkatkan controller yang memublikasikan atau menarik dari penyimpanan bersama sebelum mengaktifkan penulisan format 2. Pembaca saat ini juga menerima format 1. Indeks lama yang tidak berubah tetap berada dalam format 1. Memperbarui isinya atau menjalankan perbaikan akan memublikasikan snapshot format 2 yang terverifikasi. Aplikasi yang sudah terpasang menggunakan pilihan lokalnya. Endpoint S3 harus mendukung conditional PUT dan strong ETag.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

**Releases → Build a release** menawarkan **Publish verified build to shared store** ketika controller mengumumkan tujuan yang dikonfigurasi. Kedua klien mengirimkan pekerjaan yang sama. Publikasi dimulai setelah seluruh gerbang lolos dan artefak yang diminta selesai di-build. Tanda terima akhir mencakup SHA-256 indeks. Jika controller kehilangan balasan, periksa pekerjaan dan gunakan `release push <id>` untuk merekonsiliasi build yang telah selesai. Builder terisolasi tetap dapat menjalankan build foreground dan memublikasikan direktori terperiksanya dengan `release push` dari mesin yang terkonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID rilis yang tepat. Pemeriksaan awal bersifat hanya-baca (*read-only*). **Fetch and verify** mentransfer rilis yang belum ada ke dalam katalog controller dan mengulangi admisi target. Persiapan juga men-stage arsip terpasang untuk stack lokal. Operator pada stack berbeda yang meminta rilis belum ada yang sama berbagi unduhan tersebut. Direktori lokal yang tidak lengkap tetap dibiarkan utuh untuk investigasi. Perintah `stack start --release` eksplisit dapat mengambil sendiri dari penyimpanan yang dikonfigurasi. Pelanjutan otomatis menggunakan pilihan yang terpasang.

Selama proses start, CLI interaktif dan Console menampilkan observasi node dan aplikasi yang berubah untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack sementara eksekusi berlanjut. Transfer yang selesai atau umpan progres yang tidak tersedia tidak menuntaskan proses start. Setelah deployment, periksa tanda terima peluncuran (*launch receipt*) dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi admisi dan start yang sama. Periksa kompatibilitas basis data dan simpan titik pemulihan khusus stack ketika migrasi mengubah data yang dipersistenkan.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node yang terpisah (*disjoint*), proyek melakukan deployment secara independen. Deployment imutabel menunggu hingga lima menit untuk penulis yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 dalam deklarasi stack. Nilai nol langsung melaporkan kontensi. `stack progress` dan tampilan deployment Console menampilkan node yang ditempati serta stack yang memegangnya. Node lain yang diperoleh akan dilepaskan selama menunggu. Pemeriksaan admisi baru mendahului mutasi pertama setelah kontensi. Perintah jarak jauh yang belum selesai memerlukan pemeriksaan. Semua node target harus dapat dijangkau untuk memperoleh lease bagi deployment imutabel.

Desain control plane menjelaskan batas kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multi-proyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa asal-usul migrasi {#inspect-migration-provenance}

Artefak aplikasi mencatat paket Git pemiliknya pada `artifacts[].packageSource`. Peta `migrations` mengidentifikasi berkas migrasi yang dilacak; `migrationPrograms` mengidentifikasi modul entri yang dideklarasikan secara eksplisit, termasuk registri yang nama berkasnya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat jalur sumber, blob Git dan SHA-256, serta jalur terkompilasi dan SHA-256 dari closure terpaket yang sesungguhnya. Builder menggunakan kepemilikan basis data dan override stack yang sama seperti deployment. Dengan `--for <stack>`, builder mencatat deklarasi stack tersebut. Tanpa stack yang dipilih, builder menggabungkan stack yang dikonfigurasi dan menolak pengikatan yang berkonflik. Builder memverifikasi berkas fisik dan byte sumber yang di-commit tanpa mengevaluasi kode aplikasi atau migrasi.

Asal-usul program tidak membuktikan migrasi mana yang berjalan di basis data, serta tidak menginventarisasi setiap berkas sumber yang diimpor. Sebuah registri dapat berubah saat menambahkan migrasi; sidik jarinya terpisah dari peta berkas migrasi yang imutabel. Runner Kysera bersama tetap bertanggung jawab membandingkan isi migrasi yang diterapkan dengan riwayat basis data. Aplikasi yang diimpor mempertahankan catatan produser. Catatan yang hilang pada artefak lama berarti **tidak diketahui**, dan peta berkas migrasi yang kosong tidak membuktikan ketiadaan program migrasi.

### Periksa arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik masuk publik `@omnitron-dev/omnitron/release-archive` ketika perkakas perlu memeriksa modul terkompilasi, biner native, atau aset statis secara offline:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Dapatkan `trustedManifestSha256` dari pilihan rilis yang telah ditinjau, secara independen dari penyimpanan yang diperiksa. Hasilnya mencakup artefak konsumen, produser dan target aslinya, closure yang terverifikasi, serta ukuran dan SHA-256 dari setiap berkas yang diminta. Penyimpanan default dapat ditimpa dengan `releasesRoot`.

Inspeksi menggunakan kembali pemuatan rilis, ekstraksi berbatas, dan verifikasi closure menyeluruh. Inspeksi menerima target yang berbeda dari mesin inspeksi dan tidak pernah mengimpor kode aplikasi, memulai owner, ataupun mencatat pemasangan. Berkas yang diminta harus berupa anggota reguler fisik. Hashing dilakukan secara streaming; `includeContents` memilih untuk menyertakan paling banyak 4 MiB per berkas dan 16 MiB per permintaan. Jumlah berkas yang diminta paling banyak 64 berkas, di luar entri peluncuran. Salinan sementara privat dihapus saat berhasil maupun gagal. Batas sumber daya pemverifikasi pohon lengkap yang ada tetap berlaku.

Langkah ini membuktikan integritas terhadap manifes tepercaya, bukan izin deployment, gerbang rilis yang lolos, perilaku aplikasi, maupun keamanan migrasi. Arsip lama tanpa catatan peluncuran terkompilasi, closure, atau target akan ditolak. Pemuat bersama memverifikasi seluruh arsip dalam rilis yang dipilih, sehingga artefak sejawat yang tidak ada atau rusak juga akan menolak inspeksi.

### Mencocokkan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang diperiksa berisi kode terkompilasi, dependensi produksi, paket opsional yang terpasang, dan peer yang telah diselesaikan. Bangun arsip tersebut dengan sistem operasi, arsitektur, biner Node, dan libc target. `omnitron release show <release>` dan **Releases → Built with** menampilkan target tersebut. Manifes yang lebih lama menampilkan *Target not recorded*. Output JSON juga menyertakan digest executable Node.

Aplikasi memiliki SDK lengkap dan adaptor bootstrap-nya sendiri. Instalasi lokal dan jarak jauh mempertahankan graf dependensi arsip yang sama: byte paket, peer, dependensi opsional, dan identitas modul tetap sama seperti yang diterima oleh build. Owner yang diperbarui secara independen menyediakan supervisi proses dan executable Node yang persis; owner tersebut tidak menggantikan paket Titan atau Omnitron milik aplikasi. Commit SDK aplikasi dan commit owner merupakan identitas yang terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi closure yang sama. Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri peluncuran terkompilasi, graf paket privat, payload lengkap, target, dan opsi Node yang diizinkan. Pengiriman terverifikasi berjalan secara offline, tanpa memasang dependensi atau mengikat ulang graf. Ketidakcocokan akan menolak operasi beserta penyebabnya; bangun ulang untuk target yang dibutuhkan atau perbaiki input yang dideklarasikan alih-alih memodifikasi arsip yang sudah terpasang.

Admisi jarak jauh dan pengiriman terverifikasi menggunakan probe owner native terautentikasi yang sama. Probe ini memverifikasi supervisor terdaftar, proses yang aktif, runtime tersegel, dan protokol eksekusi residen privat Netron 1. Probe mengukur target menggunakan executable Node owner yang sebenarnya, secara independen dari controller dan shell login SSH. Admisi membandingkan platform, arsitektur, versi Node, ABI native, SHA-256 executable, dan libc terhadap produsen masing-masing artefak. Commit framework yang cocok tidak dapat menggantikan bukti ini; commit framework yang berbeda tetap valid.

Backend penerima menyediakan ekstraktor dari runtime yang telah diatestasi; owner menyediakan binding eksekusi. ID owner, PID, dan epoch controller diperiksa sebelum pengiriman, pendaftaran, dan mulai dijalankan. Protokol yang tidak dikenal, daemon yang terkopel, atau grant yang berubah akan menolak operasi. Pemeriksaan ini mempertahankan persyaratan peran dan pembatasan penerima (recipient-fencing) yang ada; pemeriksaan ini bukanlah transaksi lintas node. Owner yang lebih lama dapat menjalankan SDK yang kompatibel milik aplikasinya sendiri tanpa mengklaim kapabilitas tanda terima peluncuran (launch-receipt) yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus cocok dengan nilai yang tercatat di dalam arsip. Path modul tambahan, loader, dan preload tidak dapat diatestasi. Setelah dimulai, owner memverifikasi titik masuk aplikasi, runtime, dan pohon berkas yang terpasang. Tanda terima peluncuran memungkinkan CLI dan Console membedakan riwayat pengiriman dari rilis yang benar-benar dijalankan oleh suatu proses.

### Menginterpretasikan mulai jarak jauh setelah balasan hilang {#remote-start-evidence}

Koneksi yang terputus meninggalkan dua pertanyaan terpisah. Apakah node penerima sudah memulai aplikasi? Dapatkah controller mengonfirmasi rilis mana yang sedang berjalan? Periksa tanda terima peluncuran penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi proses mulai.

Controller dapat membaca diagnostik tercakup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda, timeout, koneksi daemon yang terputus, dan konfigurasi yang berubah. Mulai sebagian (partial start) dapat menyertakan jumlah aplikasi yang online. Output CLI mentah tetap berada di node penerima.

Provisi dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Provisi memeriksa identitas kontainer yang sama dan hasil provisi lengkap sebelum instalasi aplikasi.

### Menyematkan stack lokal {#pin-a-local-stack}

Stack lokal dapat memisahkan kode aplikasinya dari checkout pengembang. Rilis yang dipilih mengidentifikasi arsip dan manifes yang digunakan untuk proses mulai berikutnya. Konfigurasi proyek yang terdaftar tetap menyediakan direktori kerja, environment, lokasi data, dan infrastrukturnya. Stack yang belum pernah memilih rilis akan terus berjalan dari working tree-nya.

Admisi membandingkan input sumber konfigurasi dengan commit rilis. Impor relatif dapat menjangkau konfigurasi saudara atau berkas bersama di mana saja dalam repositori yang sama; berkas tersebut dan direktori konfigurasi yang disertakan ikut diperiksa. Tautan simbolik (symlink) yang digunakan beserta target hasil resolusinya sama-sama ikut diperiksa: mengubah tautan saja tidak dapat secara diam-diam memilih konfigurasi lain dengan byte saat ini yang identik. Setiap tautan yang digunakan harus dilacak, termasuk tautan di dalam path direktori; target hasil resolusinya harus tetap berada di dalam repositori yang sama dan tidak boleh menjadi input sumber yang diabaikan. Aturan yang sama berlaku untuk tautan yang digunakan oleh berkas konfigurasi yang disertakan. Tautan yang tidak terlacak atau keluar dari repositori, target yang diabaikan, kode yang diimpor dari luar repositori, dan sumber di dalam submodul Git tanpa binding terverifikasi miliknya sendiri akan menolak admisi.

Kesalahan inventaris input menghentikan persiapan; hal itu tidak secara diam-diam mengurangi himpunan berkas yang diperiksa. Berkas runtime biasa yang diabaikan, seperti rahasia lokal mesin yang dibaca secara eksplisit oleh konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi terhadap commit rilis. Pengecualian ini tidak membuat kode terimpor yang diabaikan atau target yang diabaikan dari symlink yang digunakan menjadi dapat diterima. Tanda terima sumber tidak mengatestasi setiap berkas atau layanan eksternal yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi memerlukan entri terpaket dan graf dependensi produksi yang lengkap. Aplikasi bootstrap harus menyelesaikan adaptor Titan dan Omnitron yang kompatibel miliknya sendiri. Secara default, bootstrap yang dipaketkan adalah `dist/bootstrap.js`. Atur `releaseEntry` aplikasi untuk memilih berkas JavaScript terkompilasi yang berbeda di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`. Persiapan ini memverifikasi arsip dan menyiapkannya (staging) di direktori privat. Langkah ini dapat berjalan saat stack sedang melayani lalu lintas. Persiapan yang berhasil dapat melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`. Berkas-berkasnya sudah siap, tetapi aplikasi yang aktif masih menggunakan kode sebelumnya. Untuk stack lokal dengan owner independen, `declarations: "refresh-required"` berarti controller memerlukan deklarasi dari kandidat spesifik ini sebelum dapat meninjau preservasi. Administrator menjalankan `omnitron topology refresh <project> <stack> --release <release>` saat deployment saat ini masih melayani. Periksa jika ada kegagalan pengambilan (capture) per aplikasi. Periksa admisi lagi dan jalankan `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` untuk meninjau sumber daya aktual sebelum menjadwalkan penghentian. Penempatan yang memerlukan penghentian akan tetap melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>` dan sepakati jendela pemeliharaan aplikasi. Agar basis data dan kontainer stack lainnya tetap berjalan, tinjau `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan mode yang sama dengan `--review <digest>`. Tindakan ini menghentikan aplikasi, menonaktifkan kelanjutan otomatis, serta mempertahankan kepemilikan infrastruktur dan rilis yang dipilih. Konfirmasikan setiap tanda terima penghentian sebelum melanjutkan. Hilangkan `--keep-infrastructure` hanya jika rencana yang ditinjau mencakup penghapusan kontainer. Pastikan rilis sebelumnya atau working tree tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`. Verifikasi kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Proses mulai berikutnya secara langsung, termasuk pemulihan controller, akan memilih manifes yang sama. Muat ulang proyek tetap mempertahankan entri rilis fisiknya.

Controller menyimpan ID yang dipilih dan SHA-256 manifes di SQLite. Owner menjaga aplikasi tetap terbatasi (fenced) selama definisinya berubah. Jika owner kehilangan pengakuan (acknowledgement) saat pergantian berlangsung, periksa stack terlebih dahulu sebelum mengeluarkan perintah mulai eksplisit untuk menyelesaikan operasi. Isi rilis yang berubah atau hilang akan memblokir peluncuran.

Sebelum menguji pemulihan crash controller, pastikan `execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan atau memulai aplikasi akan membatalkan validitas sertifikat sebelumnya. Crash sebelum sertifikat berikutnya akan membuat owner residen tetap melayani aplikasinya sementara supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah crash backend](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, pastikan aplikasi yang terdampak telah berhenti dan jalankan perintah mulai yang sama dengan ID rilis sebelumnya. Jika sumber awalnya adalah working tree, gunakan `omnitron stack start <project> <stack> --working-tree`. Pilihan tersebut memengaruhi restart berikutnya. Migrasi basis data, penulisan eksternal, dan event yang tiba selama downtime memerlukan rencana kompatibilitas dan pemulihan tersendiri. Rollback kode tidak memulihkan data tersebut.

Penyematan lokal memerlukan owner eksekusi independen pada macOS atau Linux serta digest executable Node yang tercatat saat build. Alokasi yang dimiliki oleh controller lain mengambil rilisnya dari controller tersebut. Gateway lokal yang melayani direktori statis working tree yang dapat berubah tidak dapat menggunakan pemilihan rilis ini. Aplikasi yang bergantung pada skrip atau symlink di luar arsip harus memaketkan dependensi tersebut terlebih dahulu sebelum dapat disematkan.

### Mengubah aplikasi pada stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan pengaktifan eksplisit yang sama ketika sebuah stack lokal menambahkan atau menghapus aplikasi. Stack pengembangan yang tidak di-pin menggunakan kontrak owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengiklankan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan admisi rilis di Console menampilkan registrasi tersimpan mana yang akan dipensiunkan. Owner yang lebih lama melaporkan pemutakhiran owner yang diperlukan sebelum rilis terpilih berubah.

1. Pertahankan konfigurasi, rilis, dan rencana pemulihan data sebelumnya. Siapkan konfigurasi dan rilis baru, termasuk arsip producer yang lengkap untuk setiap aplikasi yang diimpor. Hash skrip worker bersama saja tidak mengunci (pin) SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris tersimpannya mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` ketika basis data dan kontainer lainnya harus tetap berjalan.
3. Mulai rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara persis, membuang source watch yang usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar graf target. Selanjutnya, owner mengizinkan startup berurutan sesuai dependensi seperti biasa. Log, artefak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis yang teramati dan kesehatan setiap aplikasi. Setelah terjadi interupsi controller, periksa status owner yang sebenarnya dan coba ulang startup terpilih secara eksplisit. Pemulihan dingin (cold recovery) membaca pilihan SQLite yang sama. Boot dan pemulihan otomatis tidak pernah menghapus aplikasi yang dipertahankan dengan sendirinya.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan dibuat ulang dari artefak tersegel aslinya tersebut. Rencana yang kedaluwarsa, keluarnya proses yang belum terkonfirmasi, operasi yang belum selesai, atau penulisan tahan lama (durable write) yang gagal akan memblokir transisi; hal tersebut tidak dianggap sebagai penghapusan yang berhasil.

Stack pengembangan terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama mempertahankan graf producer yang tersegel. Memisahkan stack campuran yang ada tetap memerlukan satu penghentian yang ditinjau atas semua aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian atau pemilihan sumber per aplikasi yang persisten secara publik, dan tidak membuat peralihan seluruh stack aman tanpa meninjau layanan bersama yang terdampak.

### Mode pengembangan dan rilis terpilih {#development-mode-and-a-selected-release}

Stack lokal dapat menjalankan working tree terdaftarnya atau rilis terpilih. Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak menyiratkan bahwa kode yang berjalan berasal dari checkout tersebut. Periksa identitas rilis yang teramati dan titik masuk (entry point) setiap aplikasi. Server web statis yang dipaketkan tidak menjalankan Vite atau menyediakan HMR; menyunting checkout tidak dapat memperbarui server tersebut.

Pemilihan persisten saat ini berlaku untuk **seluruh stack**.
`stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya dan memerlukan penghentian yang ditinjau atas stack tersebut. `project reread` mempertahankan rilis terpilih. Saat ini belum ada peralihan per aplikasi yang tahan lama antara kode working-tree dan rilis. Jangan mengganti payload terinstal atau mendefinisikan ulang entri owner secara privat untuk menyimulasikannya: hal itu melewati proses pemilihan dan dapat hilang saat pemulihan.

Transisi per aplikasi yang andal memerlukan pemilihan sumber terpersisten yang sama pada startup, reread, dan diagnostik, bersama dengan transisi owner yang dibatasi pada aplikasi terpilih. Transisi tersebut harus mempertahankan identitas proses lain, bertahan dari interupsi controller, dan mempertahankan sumber sebelumnya untuk rollback. Hingga kontrak tersebut diimplementasikan dan terkualifikasi, stack yang berisi layanan ilmiah atau produksi bersama tidak boleh dialihkan ke mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Consumer dapat mengunci (pin) satu aplikasi dari rilis producer yang dibangun secara independen. Rilis producer tersebut harus sudah ada di release store controller. Dapatkan ID dan `manifestSha256` persisnya dengan `omnitron --json release show <release-id>`; Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**. Catat kedua nilai tersebut di konfigurasi consumer:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Bangun consumer melalui perintah biasa `omnitron release build`. Perintah ini memeriksa gate producer, ukuran dan digest arsip, frozen entry, sumber paket, serta target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias consumer mengubah nama aplikasi di stack-nya; alias ini tidak membangun ulang arsip atau mengganti SDK producer. Consumer membawa byte manifes producer yang persis dan arsipnya, sehingga tetap mandiri jika rilis producer yang berdiri sendiri nantinya dihapus dari store. Impor bersarang mempertahankan setiap referensi producer dan hasil gate independennya.

Di **Releases → Artifacts**, perluas sumber aplikasi untuk melihat repositori dan commit producer, commit SDK, target, serta rantai manifesnya. Teks dan JSON CLI menampilkan asal per aplikasi yang sama. Field sumber tingkat atas milik consumer tetap mendeskripsikan build-nya sendiri. Ini adalah input build yang tercatat; pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** terverifikasi. Siapkan dan pilih rilis consumer seperti dijelaskan di atas. Executable Node, ABI, dan platform producer harus cocok dengan execution owner lokal, dan adapter serta dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja default-nya adalah paket yang terinstal. `cwd` eksplisit dapat menunjuk data eksternal yang dapat diubah, tetapi tidak boleh memasukkan kembali kode runtime atau dependensi dari checkout pengembangan. Entri `releaseFrom` juga tidak dapat menimpa `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan watcher.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap producer. Detail prasyarat dan topologi tetap tidak diketahui hingga deklarasinya tersedia melalui siklus hidup aplikasi normal; impor yang tidak terselesaikan dilaporkan secara eksplisit. Saat mengganti rilis terpilih, pemeriksaan migrasi membandingkan paket producer yang sebenarnya dan berkas migrasi yang ada. Provenance sebelumnya yang hilang atau migrasi terapan yang berubah akan memblokir pembaruan.

Deployment jarak jauh untuk aplikasi yang diimpor ditolak sebelum perubahan provisi atau registrasi. Hal itu memerlukan deklarasi deployment yang ditangkap producer dan remote owner yang kompatibel; impor lokal tidak memberikan kapabilitas tersebut. Local owner yang lebih lama mungkin menjalankan paket terverifikasi sambil melaporkan tidak ada tanda terima peluncuran. Rilis terpilih dan berkas yang diperiksa tetap menjadi bukti yang berguna, tetapi tidak satu pun yang disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artefak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika layanan seperti gateway memerlukan berkas yang dikirimkan dalam artefak aplikasi. Misalnya, gateway dapat menyajikan direktori `dist/public` dari aplikasi yang di-pin bernama `web`:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Deklarasikan `web` di `apps`. Atur `enabled: false` ketika gateway menyajikan berkasnya dan stack tidak boleh memulai proses web. Pembangun rilis menyertakan artefak yang dirujuk, memeriksa deklarasi mount, dan mencatat program migrasi apa pun yang dideklarasikan. Membangun rilis consumer pertama tidak memerlukan stack yang berjalan atau instalasi consumer yang sudah ada.

Sebelum memulai stack, siapkan dan pilih rilis consumer. Omnitron memverifikasi payload terinstal dan memasang (mount) direktorinya secara read-only di `target`. Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum artefaknya diinstal.

### Membaca asal aplikasi yang sedang berjalan {#read-the-executing-applications-origin}

Aplikasi yang dipaketkan dapat menggunakan titik masuk publik `@omnitron-dev/omnitron/runtime` untuk mengaitkan output tahan lamanya dengan byte yang diizinkan untuk peluncurannya. Bootstrap Omnitron normal menyediakan `RUNTIME_CONTEXT` melalui injeksi dependensi Titan sebelum provider eager diinisialisasi. Hal ini tidak menambahkan dependensi terhadap Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terinstal, binding SDK, executable Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas producer dan consumer bersama output baru. |
| `unavailable` | Pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan provenance tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang rusak, payload yang berubah, atau runtime yang tidak cocok akan melempar `RuntimeOriginVerificationError`. Kegagalan ini tidak pernah menjadi konteks unavailable. Child bootstrap terverifikasi harus memuat modul terkompilasi dari instalasi terperiksa yang sama. Pengembangan working-tree mempertahankan jalur pemuatan biasanya.

Konteks terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256`, dan `observedAt`. Artefak yang diimpor mempertahankan rilis, manifes, arsip, commit proyek, dan commit SDK milik producer asli. Consumer mencatat rilis terpilih dan alias aplikasi secara terpisah. Persiapan lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner yang kompatibel memverifikasi binding consumer, CLI dan Console mengelompokkan aplikasinya di bawah rilis terpilih tersebut dan mempertahankan setiap producer asli dalam bukti yang diperluas. Oleh karena itu, producer yang berbeda dalam satu rilis consumer tidak disalahartikan sebagai deployment yang bertentangan. Bukti consumer yang hilang atau rusak tidak pernah menjadi pemilihan terkonfirmasi; tanda terima peluncuran lama mempertahankan arti aslinya.
Impor jarak jauh tetap tunduk pada pembatasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload saat startup bukanlah tanda terima peluncuran process-owner atau verifikasi berkelanjutan atas memori yang berjalan. Owner yang lebih lama mungkin mengeksekusi aplikasi sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan kapabilitas owner yang tidak didukung.

Untuk skrip terkompilasi mandiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))` sebelum memulai pekerjaan. Ini memverifikasi entri skrip yang sebenarnya; variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah pengganti. DTO browser dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa mengimpor API sistem berkas atau proses. Parsing memvalidasi keenam field identitas; hal itu tidak mengizinkan artefak atau membuktikan bahwa pemanggil memberikan metadata yang benar.

Untuk pengumpul data, commit sesi ingesti dengan konteks ini sebelum membuka stream eksternal, dan pertahankan identitas sesi tersebut melalui pemrosesan hilir. Jangan melabeli ulang baris historis atau pesan producer lain dengan runtime agregator saat ini. Pertahankan bukti historis yang tidak ada tetap eksplisit.

### Memaketkan rilis khusus proyek {#package-a-project-specific-release}

Gunakan titik masuk headless `@omnitron-dev/omnitron/release-archive` ketika sebuah proyek menambahkan manifes bertanda tangan atau artefak natifnya sendiri. Isi direktori staging baru dengan berkas yang disetujui, lalu buat hash sebelum menambahkan manifes Anda.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` menolak symlink. Penulis arsip juga mendukung tautan relatif internal untuk graf dependensi, mengurutkan entri, mempertahankan bit executable, dan menghapus timestamp sistem berkas. Pembuatan eksklusif melindungi rilis yang ada ketika dua builder selesai pada waktu yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan commit `pnpm-lock.yaml` miliknya. Commit proyek yang dipilih menentukan cara controller memperoleh framework.

- **Registri paket.** Deklarasikan `@omnitron-dev/omnitron` dalam importer workspace.
  Controller me-resolve konfigurasi registri proyek, memeriksa arsip asli
  terhadap digest SHA-512 pada lockfile, memverifikasi commit sumber bersama
  mereka, serta memeriksa file paket yang terpasang. Checkout Omnitron yang
  bersebelahan tidak diperlukan. Arsip harus berisi `gitHead` lengkap; paket
  lama tanpa bukti tersebut tidak dapat menetapkan commit framework-nya.
  Kredensial registri termasuk dalam konfigurasi manajer paket, bukan manifes
  rilis.
- **Arsip framework yang di-commit.** Sebuah workspace dapat menyematkan tarball
  framework lokal di Git. Berikan commit sumber yang persis dengan
  `--omni-commit <sha>`. Pembangun rilis membangun commit tersebut secara
  independen dari sumber yang dipilih, membandingkan isi paket dengan arsip,
  memeriksa digest SHA-512 lockfile mereka, dan memverifikasi file paket yang
  terpasang. Tidak ada penyedia hosting atau nama branch yang wajib. Manifes
  yang ditulis oleh proyek pengguna tidak dapat menetapkan asal paket dengan
  sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace
  ke satu checkout Omnitron. Controller membangun paket-paket tertaut dari
  klon bersihnya. Mencampurkan paket framework tertaut dan paket registri akan
  menggagalkan build.

### Baca hasil build {#read-the-build-result}

Manifes yang dipertahankan berarti pengemasan telah selesai; hal itu tidak
berarti rilis lolos pemeriksaannya. CLI dan Console menafsirkan hasil gate dan
artifak yang sama yang tercatat. `release build` keluar dengan kode **0** hanya
ketika setiap pemeriksaan yang tercatat lolos dan tidak ada artifak yang gagal,
**1** untuk pemeriksaan atau artifak yang gagal, dan **2** ketika pemeriksaan
tidak ada atau belum selesai (termasuk `--skip-gates`, timeout, dan pemeriksaan
yang dihentikan paksa). Kegagalan lebih diutamakan daripada pemeriksaan yang
belum selesai. Sinyal dan pengecualian build sebelumnya tetap menggunakan kode
keluar bukan nol yang biasa.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan
spesifik gate atau artifak, serta mempertahankan ID rilis, manifes, log, dan
hasil masing-masing untuk diagnosis. Pemeriksaan build yang berhasil tidak
memberikan otorisasi deployment: penerimaan tujuan, sumber, runtime, peran, dan
siklus hidup tetap dijalankan saat memilih rilis.

### Pilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah dua hal yang terpisah. Omnitron
menggunakan Git, bukan API penyedia hosting, untuk memeriksa riwayat sumber.
GitHub, GitLab, server privat, mirror, dan repositori lokal menggunakan kontrak
yang sama. Repositori paket resmi hanyalah nilai default yang disediakan oleh
metadatanya, bukan persyaratan platform.

Simpan nilai default proyek di samping release gate yang sudah ada di
`package.json` workspace:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` memilih sumber SDK yang sebenarnya. `ref` bersifat opsional:
`refs/heads/...` lengkap mengharuskan commit persis tersebut berada di branch
itu; `refs/tags/...` lengkap mengharuskannya cocok dengan tag itu.
Mengabaikannya tidak berarti menggunakan `main`. Konfigurasi dibaca dari commit
proyek yang dipilih. Pemilihan mengikuti satu urutan: override build,
`omnitron.framework` yang di-commit, lalu metadata repositori paket framework
yang terkunci. Paket lawas tanpa metadata repositori menggunakan repositori
yang dideklarasikan oleh paket builder. Pengembangan tertaut menggunakan
checkout tertautnya kecuali sumber eksplisit dipilih. Konfigurasi eksplisit
yang tidak valid akan gagal alih-alih diam-diam memilih sumber lain.

Override per-build yang disengaja menggantikan pemilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau memberikan override
environment yang tidak kosong memerlukan sesi administrator yang aktif serta
maksud audit yang persisten sebelum build dimulai. Skrip sumber dan pengaturan
environment untuk Git, manajer paket, atau interpreter dapat mengeksekusi kode
sebagai pengguna OS milik controller. Audit mencatat nama variabel environment,
tidak pernah nilainya. Objek environment yang kosong tidak dianggap sebagai
override. Operator tetap dapat membangun proyek terdaftar menggunakan
pengaturan sumber yang di-commit dan environment controller yang ada. CLI lokal
beroperasi dengan akses yang dimiliki pengguna OS pemanggil; validasi
environment tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir browser dapat memvalidasi permintaan yang sama dengan
fungsi murni `parseFrameworkSource` dari `@omnitron-dev/omnitron/release-source`.
Fungsi ini mengembalikan kontrak `FrameworkSource` serta menolak field yang
tidak dikenal, ref yang ambigu, dan kredensial; fungsi ini tidak mengambil kode
atau memberikan izin untuk membangun.

Dialog build Console menampilkan opsi yang sama di bawah **SDK source**. Build
biasa tidak memerlukan field tambahan. CLI dan Console melaporkan repositori
yang dipilih, ref, dan commit persis dalam progres build. Override dicatat
bersama permintaan build, dan manifes yang dihasilkan menyimpan repositori yang
di-resolve, commit persis, serta ref apa pun yang diperlukan. Console
menonaktifkan override tanpa akses administrator yang aktif atau ketika
controller lama tidak melaporkan dukungan; controller tersebut mempertahankan
perilaku pemilihan sumber sebelumnya. Kredensial harus tetap berada di SSH
agent atau credential helper Git; URL yang mengandung kata sandi atau token
HTTP ditolak sebelum permintaan dicatat ke log.

Pengunduhan registri menggunakan konfigurasi, autentikasi, dan klien HTTP milik
pnpm sendiri. Workspace bersih yang dipilih menyediakan `pnpm-workspace.yaml`
dan `.npmrc`; konfigurasi pengguna menyediakan kredensial, termasuk perintah
`tokenHelper` khusus pengguna. Registri cakupan, TLS, dan opsi proxy mengikuti
prioritas yang sama seperti frozen install. Verifikasi unduhan tidak pernah
mengeksekusi hook siklus hidup paket atau `.pnpmfile`. Byte terkompresi asli
harus cocok dengan SHA-512 yang di-commit sebelum isinya dapat menetapkan
identitas paket.

Jalankan controller di environment biasa tanpa pengalihan repositori/objek Git
seperti `GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak
override ini karena dapat mengubah repositori mana yang diperiksa. Eksekutor
rilis mewarisi kunci environment sekitar. Permintaan registri internal yang
memerlukan penghapusan kunci akan ditolak sebelum memulai worker; environment
parsial tidak diperlakukan sebagai environment proses yang terisolasi.
Credential helper Git dan konfigurasi SSH tetap tersedia.

### Bangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal dari proyek terdaftar menyediakan commit yang dipilihnya;
layanan hosting proyek yang dapat dijangkau tidak diperlukan untuk mengklon
input lokal tersebut. Gunakan repositori SDK lokal secara eksplisit ketika
commit-nya hanya tersedia di mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Pembangun tetap membuat klon bersih, melakukan frozen install dan gate yang
dideklarasikan, serta memverifikasi isi arsip. Dependensi yang telah disiapkan
atau registri yang dapat diakses tetap diperlukan; memilih Git lokal tidak
membuat paket yang hilang menjadi tersedia. Untuk build offline sepenuhnya,
siapkan dependensi tersebut dan perlengkapan gate apa pun terlebih dahulu.

Publikasi sumber adalah pengamatan waktu-build yang terpisah. Repositori lokal
dapat menjadi input build yang valid tanpa dipublikasikan secara remote.
Kegagalan jaringan atau silsilah yang tidak tersedia berstatus **unverified**,
bukan bukti bahwa sebuah commit belum dipublikasikan. Branch remote-tracking
yang di-cache saja tidak menetapkan publikasi. Kebijakan
`release.requireOnRemote` pada stack menentukan apakah publikasi remote yang
terkonfirmasi diperlukan untuk deployment. Bila diabaikan atau bernilai
`false`, publikasi bukanlah prasyarat; rilis tetap harus memenuhi setiap
persyaratan lainnya. Nilai `true` yang eksplisit tetap diberlakukan, termasuk
untuk producer yang diimpor. Override sumber tidak melewati gate, pemeriksaan
checksum, atau kebijakan tersebut. Status-status ini tidak pernah menunjukkan di
mana aplikasi sedang berjalan. Penggunaan offline juga mengharuskan sumber yang
dipilih, dependensi, dan gate yang dideklarasikan tersedia di environment
tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show`
mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI
untuk memeriksa versi npm dan digest integritas yang tercatat. Pada stack
remote, rilis registri memerlukan pemilik eksekusi yang terverifikasi dan target
Node yang kompatibel. SDK aplikasinya tetap merupakan graf terkemas persis
yang diidentifikasi oleh producer; tidak harus berbagi commit SDK milik pemilik
eksekusi. Peningkatan backend saja dapat membiarkan pemilik yang lebih lama
tetap mengelola aplikasi.

Penerimaan rilis memperoleh bukti native melalui kredensial SSH terdaftar,
verifikasi host, dan endpoint Netron privat yang sama seperti instalasi.
Penerimaan ini tidak menyimpulkan kompatibilitas dari versi daemon publik atau
menuntut aplikasi menggunakan SDK milik controller. Probe pemilik terkelola
remote saat ini mendukung instalasi systemd Linux; instalasi lokal
memverifikasi pemilik residen dan executable native-nya di host lokal.
Perubahan pemilik atau izin controller membatalkan bukti tersebut. Pemilik yang
tidak tersedia, target yang tidak lengkap, atau daemon yang tergandeng
menghasilkan penolakan sebelum migrasi atau restart aplikasi apa pun dilakukan.
Perbaiki kondisi yang disebutkan dan ulangi pemeriksaan rilis; mengubah stempel
build tidak menetapkan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi build. Untuk sumber tertaut,
`--omni-commit` memilih revisi. Untuk paket registri, opsi ini memeriksa commit
persis yang sudah disematkan oleh arsipnya.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` menyertakan bundel statis untuk environment gateway stack
tersebut. Deployment mempertahankan direktori build yang di-mount oleh gateway
yang berjalan maupun yang berhenti, termasuk gateway lama yang me-mount build
secara langsung. Tautan `current-<project>-<stack>` yang hilang tidak
mengidentifikasi build lain: mount asli tetap terlindungi dari pembersihan
retensi. Tab browser yang sudah terbuka tetap memiliki akses ke aset ber-hash
kontennya ketika build yang lebih baru dipublikasikan.

`--keep-source` mempertahankan klon build setelah berhasil. `--skip-gates`
mencatat gate sebagai tidak dijalankan; opsi ini tidak menghasilkan rilis
terverifikasi yang layak untuk stack yang mewajibkan gate tersebut.

Untuk menjalankan pemeriksaan workspace yang sudah ada sebagai release gate,
deklarasikan nama skripnya di `package.json` workspace. Misalnya, tetapkan
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` ketika kedua skrip
tersebut ada. Masing-masing dijalankan melalui `pnpm run` secara berurutan.
Skrip yang gagal atau terinterupsi membuat setiap gate berikutnya ditandai
`not-run`. Gunakan satu definisi gate per workspace. Proyek yang menyediakan
daftar ini sekaligus `scripts/gates.mjs` akan gagal validasi.

Baca hasil gate dan daftar artifak sebelum deployment. Manifes menjelaskan apa
yang dibangun; jejak audit daemon menjelaskan rilis mana yang diambil oleh
sebuah stack.

## Memahami apa yang dibangun dan apa yang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Rilis adalah build tersimpan yang dapat di-deploy ke beberapa stack; membangun atau mengunduhnya tidak akan menjalankan aplikasi apa pun. Pisahkan pengamatan berikut ini:

| Bukti | Apa yang ditetapkan |
| --- | --- |
| Manifes rilis | Commit sumber, gate build, dan artifak yang dipaketkan |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment terakhir yang tercatat | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat saat waktu build; build baru melakukan kueri ke origin yang dideklarasikan |

Di Console, pilih proyek lalu buka **Releases**. **Deployment state** mencantumkan daftar stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi, serta deployment terakhir yang tercatat. Tampilan yang sama muncul pada detail rilis dan stack. Tautan stack dan rilis menghubungkan tampilan-tampilan tersebut. Daftar artifak menghitung penyimpanan pada controller, di dalam filter proyek yang dipilih. Daftar ini bukan hitungan deployment yang aktif. **High host load** mencatat rata-rata beban lima menit host build yang melebihi jumlah inti CPU-nya saat pemeriksaan selesai; hasil gate tetap terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6` mendeskripsikan dua stack terkonfigurasi dengan hanya stack jarak jauh yang berjalan. Rilis historis di samping `test` tidak membuktikan bahwa proses-proses tersebut masih menggunakan build itu setelah pembaruan berikutnya. Owner yang telah diperbarui melaporkan tanda terima peluncuran terverifikasi: ID rilis, SHA-256 manifes asli, SHA-256 artifak, ID peluncuran, dan waktu verifikasi ikut disertakan pada setiap pengamatan proses. Console menampilkan **Launch release verified** hanya ketika setiap aplikasi berjalan yang diamati memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang, owner lama, manifes yang berkonflik, dan rilis campuran tetap ditampilkan secara eksplisit. Tanda terima mengidentifikasi artifak yang diterima saat peluncuran; tanda terima tersebut tidak memeriksa kode yang sudah dimuat ke memori secara terus-menerus. Jangan pernah menyimpulkan identitas peluncuran dari catatan audit terakhir, nama direktori, atau penanda cache build. Node yang tidak dapat dijangkau atau permintaan inventaris yang gagal tetap berstatus tidak diketahui, bukan berhenti atau kosong. Tanda terima peluncuran memercayai node, owner prosesnya, dan sistem berkas lokal; ini bukanlah atestasi jarak jauh yang ditandatangani terhadap host yang disusupi atau proses lain dengan hak istimewa pengguna OS yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara independen dari `launchId` pada tanda terimanya. Pembaca bersama mensyaratkan keduanya cocok saat owner menyertakan generation. Hal ini mencakup thread worker, pool proses, dan aplikasi khusus worker yang tidak memiliki satu PID utama tunggal; `pid: null` tidak berarti aplikasi semacam itu telah berhenti. Penggantian child membatalkan validitas tanda terima saat ini. Untuk aplikasi terpasang, penggantian otomatis mengulangi verifikasi executable asli dan lingkungan loader sebelum melakukan spawn. Setelah keanggotaan stabil, owner memeriksa ulang rilis terpasang dan hanya mengonfirmasi child supervisor serta worker pool aktif yang benar-benar diamati sepanjang pemeriksaan tersebut. Berkas yang berubah, admisi yang gagal, worker yang hilang, atau penghentian bersamaan tetap membuat alasannya berstatus **unreported** secara eksplisit. Oleh karena itu, daur ulang worker normal dapat memperoleh kembali tanda terima terverifikasi tanpa me-restart seluruh aplikasi. Pengubahan ukuran yang baru selesai sebagian dapat mengonfirmasi anggota yang sebenarnya; kesiapan dan jumlah worker yang diminta tetap menjadi pengamatan terpisah.

Generation yang usang atau rusak tidak dapat diselamatkan oleh PID positif. Owner yang lebih lama tanpa generation mempertahankan pembacaan berbasis PID-nya; aplikasi tanpa PID utama tetap **unreported** hingga owner yang diperbarui dapat mengamati peluncurannya. Pembaruan backend saja tidak dapat menciptakan bukti yang hilang ini. Untuk stack terdistribusi, setiap replika fisik membawa generation dan tanda terimanya sendiri; baris agregat tidak pernah menggantikan replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah baca-saja ini menggunakan model yang sama dengan Console. Kode keluar `0` berarti pengamatan yang tersedia menyelesaikan laporan; `2` berarti bukti tidak lengkap, termasuk rilis saat ini yang tidak dilaporkan atau riwayat/inventaris yang tidak tersedia; `1` berarti kegagalan perintah. JSON memisahkan `inventory`, `history`, dan `runningRelease` per stack. JSON `list` dan `show` yang lebih lama mempertahankan `deployedOn` untuk kompatibilitas dan mengidentifikasi artinya dengan `deploymentEvidence: "audit-history"`.

Ketika bukti peluncuran hilang atau instalasi mungkin telah berubah, gunakan **Inspect installed files** pada baris Deployment state stack, atau `--inspect-installed` di CLI. Ini adalah operasi baca-saja eksplisit yang tersedia bagi viewer; operasi ini tidak pernah berjalan saat polling status dan tidak pernah me-restart aplikasi. Node mengikat pembacaannya pada pengamatan owner terbaru terhadap proses, waktu mulai, dan titik masuk, lalu menghitung hash arsip yang disimpan serta bootstrap saat ini. Controller mencocokkan SHA-256 arsip **dan jumlah byte** terhadap setiap manifes proyek yang cocok.

Hasilnya memisahkan rilis dasar yang dipertahankan dari modifikasi yang terpasang. Bootstrap yang berubah atau build framework yang dilaporkan berbeda berstatus **modified**. Artifak yang digunakan ulang dapat cocok dengan beberapa rilis: semua kandidat tetap terlihat sebagai ambigu. Bootstrap yang cocok hanyalah pemeriksaan instalasi sebagian; berkas lain dan memori yang dimuat belum terbukti. Pengamatan disk tidak pernah membuat tanda terima peluncuran. Arsip yang hilang, backend node yang tidak didukung, cap build yang tidak tersedia, galat katalog, dan perubahan selama inspeksi tetap ditampilkan secara eksplisit, alih-alih menjadi kecocokan palsu. JSON menambahkan koleksi `installed` terpisah tanpa mengubah `runningRelease`; modifikasi, ambiguitas, atau inspeksi yang tidak lengkap juga menghasilkan kode keluar `2`.

Inspeksi bersifat dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi, delapan arsip per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node. Subproses arsip memiliki batas waktu sepuluh detik dan keluaran terbatas; pekerjaan disk node memiliki batas waktu 45 detik. Satu stack memeriksa maksimal 16 node dengan empat permintaan serentak dan melaporkan node mana pun yang dikecualikan oleh batas waktu. Instalasi yang lebih besar atau sumber yang hilang memerlukan investigasi integritas terpisah. Tidak ada jalur berkas, variabel lingkungan, atau isi arsip yang diterima dari viewer.

Label netral **History: test** berarti deployment yang tercatat. **Git: publication recorded** berarti manifes mencatat hasil publikasi sumber yang positif. **Git: unpublished source** berarti manifes mencatat hasil negatif, termasuk sumber yang secara eksplisit bersifat lokal. **Git: unverified** berarti builder tidak dapat memastikan publikasi. Label-label ini mendeskripsikan bukti sumber, bukan eksekusi pada localhost, status unggahan penyimpanan artifak, atau ketersediaan server Git saat ini.

Build baru melakukan kueri terhadap branch dan tag terkini pada origin yang dideklarasikan. Ref remote yang di-cache saja tidak dapat membuktikan publikasi. Manifes yang lebih lama mempertahankan pengamatan pelacakan remote yang lebih lemah yang dibuat oleh builder-nya; pemutakhiran Console tidak memperkuat atau menulis ulang tanda terima tersebut. Lakukan build ulang untuk memperoleh pengamatan yang baru. Kebijakan stack `requireOnRemote` yang ada terus mengevaluasi hasil yang tercatat agar pemutakhiran tidak secara diam-diam membatalkan validitas rilis yang disematkan atau rollback.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment menggabungkan namespace tersebut ke proyek/stack kanonis dan memilih catatan terbaru. Catatan yang berkonflik atau stempel waktu yang tidak valid tetap menjadi ketidakpastian eksplisit; tidak diperlukan pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk peramban mengekspor `readReleaseDeploymentState`, `stackDeploymentHistory`, dan `readSourcePublication` bagi klien lain. Titik masuk ini menyusun API stack dan audit yang ada tanpa melakukan provisi, memulai, menghentikan, atau men-deploy apa pun.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` guna memasang atau memutakhirkan hook pnpm terkelola. Override `file:` dan `link:` relatif diselesaikan dari workspace konsumen dalam profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang diterbitkan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal. Bundel ini menanyakan override efektif kepada pnpm, memvalidasi nama paket setiap arsip, serta mencatat versi dan SHA-256-nya di dalam `BUNDLE.json`. Tujuan memasang byte yang sama persis. Arsip yang hilang atau arsip di luar workspace sumbernya akan menggagalkan build alih-alih secara diam-diam memilih paket yang diterbitkan. Salinan diverifikasi lagi sebelum bundel diselesaikan; mengubah arsip selama pengemasan akan menggagalkan build. Isi arsip, konfigurasi resolusi, dan lockfile juga ikut serta dalam cache build aplikasi, termasuk penggantian pada versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama dengan konsumen transitif. Override versi registri juga dipertahankan. Biner khusus platform dipasang pada tujuan; pohon `node_modules` macOS tidak pernah disalin ke Linux. Setelah menerbitkan dependensi ke npm, perbarui versi dan lockfile-nya, hapus override arsip lokalnya, dan verifikasi instalasi bersih sebelum deployment.

### Memverifikasi dependensi dari registri {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persisnya dengan SHA-512 yang disimpan oleh penerbit. Unggahan yang diterima, tag distribusi, dan tarball yang dapat diunduh dapat muncul pada waktu yang berbeda. Unduh berdasarkan nama paket dan versi persis dari cache baru untuk menguji indeks yang sama seperti instalasi. Jika pembacaan ini mengembalikan `ETARGET` setelah npm menerima unggahan, simpan tanda terima asli dan coba ulang pembacaan saat indeks registri diperbarui.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registri maupun tanda terima persiapan. Setelah seluruh batch cocok, perbarui manifes dan lockfile secara bersamaan. Batasi setiap pengecualian usia-rilis-minimum hanya pada versi paket persis yang terverifikasi. Jalankan dua build dari checkout bersih yang terpisah dengan executable Node, versi pnpm, dan target yang sama. Bandingkan runtime, arsip aplikasi, dan aset statis, lalu uji admisi arsip yang dihasilkan terhadap runtime target. Pendaftaran rilis yang sedang berjalan tetap merujuk pada digest aslinya.

### Mengikuti transfer jarak jauh {#following-a-remote-transfer}

Buka **Deployments** di workspace proyek atau jalankan `omnitron --json stack progress <project> [stack]`. Setiap permulaan stack jarak jauh menetapkan satu ID operasi untuk provisi dan pengiriman di seluruh node-nya. Perluas **Transfer details** untuk menyalin ID tersebut, stempel waktu, atau rilis yang dipilih. Dua stack yang berbagi host dan nama aplikasi memiliki pengamatan terpisah. Laporan terbaru untuk setiap stack, node, dan aplikasi disimpan di memori controller. Controller versi sebelumnya mungkin menyuplai laporan tanpa identitas workspace. Console menempatkannya di balik kontrol eksplisit. Gunakan **Audit** untuk permulaan yang tercatat dan **Releases** untuk bukti mengenai artifak mana yang dimuat oleh suatu proses.

## Memvalidasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron seinduk. Builder rilis mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang disematkan. Perkakas aplikasi dapat menggunakan validasi yang sama melalui titik masuk khusus Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Perencana menolak beberapa root sumber eksternal, target non-workspace, dan tata letak yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa bahwa tautan terpasang dan manifes paket ada. Dependensi yang diterbitkan tidak memerlukan tata letak checkout seinduk. Jangan mengganti validasi ini dengan jumlah tautan yang diizinkan: menambahkan modul framework tidak mengubah apakah suatu tata letak dapat direproduksi.

## Verifikasi sistem yang diterapkan {#verify-the-deployed-system}

Atestasi mencatat hasil pengukuran probe terhadap sebuah rilis pada stack bernama.
Keberhasilan build saja tidak membuktikan bahwa aplikasi yang diterapkan berjalan dengan baik.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` menyiapkan probe milik rilis tersebut pada node stack dan menjalankannya
di bawah deployment lease-nya. Proyek menyediakan implementasi probe-nya sendiri.
Daemon mencatat hasilnya beserta asal-usul sumber probe tersebut.

Untuk mengirimkan hasil yang sudah dikumpulkan sebelumnya:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan satu mode input: `--on-node` atau `--from`. Daemon memeriksa keterbaruan
atestasi terhadap riwayat deployment. Kegagalan probe yang tercatat tetap menjadi
kegagalan; menyimpan hasilnya tidak mengubahnya menjadi gate yang lolos.

## Memindahkan rilis antarmesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` dalam konfigurasi daemon dan simpan kredensialnya
di dalam vault. Perintah transfer menggunakan penyimpanan artifak tersebut:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operasi pull memeriksa rilis yang diterima sebelum membuatnya tersedia secara lokal.
`--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek
ketika penyimpanan ditemukan rusak; ini adalah operasi perbaikan eksplisit.

### S3 privat pada node build {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder di berbagai mesin. Gunakan endpoint HTTPS-nya jika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang terikat pada loopback, konfigurasikan builder di host penyimpanan dengan endpoint lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama dalam konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket penerusan privat untuk setiap transfer. CLI, build job, dan Console menggunakan konfigurasi yang sama.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

Akun layanan SSH hanya memerlukan penerusan lokal ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya hanya ke tujuan tersebut. Biarkan sesi shell, penerusan agen, PTY, dan penerusan jarak jauh tetap nonaktif. Kunci privat yang terenkripsi dapat merujuk ke entri vault di `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui registrasi node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi penulis hanya pada objek proyeknya dan berikan pembaca hanya akses yang diperlukan untuk mengambil rilis yang telah terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang terkonfigurasi. Inspeksi ini membaca konfigurasi. Pastikan pengiriman yang sebenarnya dengan menerbitkan rilis yang sudah diperiksa, menariknya di host lain, dan membandingkan indeks SHA-256. Rute SSH yang tertutup akan membatalkan transfer. Mengulangi operasi akan memeriksa indeks S3. Endpoint loopback di mesin yang berbeda mengarah ke layanan yang terpisah kecuali rute telah dikonfigurasi. Tingkatkan versi semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk penyimpanan bersama, terbitkan kredensial penulis independen untuk setiap prefiks proyek dan kredensial hanya-baca untuk para konsumennya. Berikan penulis izin PUT kondisional dan GET pada objek proyek mereka. Pertahankan identitas administratif di host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Pembaca harus gagal menulis, builder harus gagal menulis ke prefiks proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah melakukan pull di setiap host yang berpartisipasi serta setelah transfer yang terhenti.

Akun OpenSSH khusus penerusan dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan penerusan soket Unix dan penerusan balik, penerusan agen, X11, serta alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan pastikan kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan `sshd -T -C` yang berlaku dan uji tujuan yang diizinkan maupun yang ditolak. Simpan kredensial SSH dan kredensial S3 di vault node masing-masing.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan kondisional. Image MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan pada imbauan vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Imbauan keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Pertahankan artifak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, prune melaporkan apa yang akan dihapusnya. Pemangkasan yang diterapkan melindungi
rilis yang disebutkan oleh catatan deployment terbaru. Jika riwayat tersebut tidak tersedia
atau rilis yang tercatat tidak memiliki identitas, pemangkasan normal yang diterapkan akan menolak berjalan. Perlindungan ini
tidak mengatestasi identitas proses saat ini; pertahankan artifak pemulihan secara eksplisit
dan selidiki deployment di luar jalur (out-of-band) sebelum melakukan penghapusan.

Mempertahankan artifak hanyalah salah satu bagian dari pemulihan. Aplikasi sebelumnya
harus tetap kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

## Integrasi perkakas proyek {#project-tool-integration}

Probe khusus aplikasi dan perkakas akun merupakan bagian dari repositori
aplikasi. Omnitron menyediakan transpor node, koordinasi deployment, dan
alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace
berasal dari nama proyek yang terdaftar, diubah menjadi huruf kapital dengan tanda baca diganti
garis bawah. Nilainya menggunakan prefiks kontainer stack yang sebenarnya. Dengan demikian, proyek
bernama `sample` menerima `SAMPLE_PG_CONTAINER`, meskipun kontainernya
menggunakan prefiks kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi lingkungan uji integrasi
tanpa menjadikan identitasnya bagian dari kerangka kerja.

Perkakas TypeScript di sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini adalah titik masuk server/CLI: jauhkan dari bundel peramban dan biarkan
daemon menyimpan kredensial transpor di dalam vault-nya. CLI reguler dan pipeline Console
tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah menyiapkan build. Untuk mengetahui apakah Pipeline tersebut
juga mengaktifkan aplikasi yang dimaksud, periksa target yang tersimpan dan
tanda terima eksekusi secara terpisah. Fungsi pembantu di
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa kondisi, tanpa percobaan ulang, atau dependensi. Target tersebut mengikat proyek, stack, ID node, commit operator, revisi, dan digest artifak. Node harus sesuai dengan langkah tersebut. |
| Apakah ini permintaan yang telah ditinjau? | `matchesDeploymentRequest` membandingkan ID eksekusi dan ID Pipeline, revisi definisi yang diharapkan, target, serta digest tinjauan opsional. Eksekusi berparameter tidak dapat memenuhi syarat. |
| Apakah aktivasi dilaporkan? | `deploymentConfirmed` mensyaratkan keberhasilan untuk eksekusi dan langkah Xec tunggal tersebut, kode keluar nol, serta baris JSON akhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan bercakupan.
Fungsi ini menolak baris yang tidak terkait dari pengontrol lama yang mengabaikan cakupan tersebut.
Rute yang tersimpan tidak memberikan otoritas apa pun. Untuk status proses saat ini, ikuti
[rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Membangun commit proyek dan runtime yang disematkan |
| `omnitron release list` | Menampilkan daftar artifak pengontrol dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Mengamati penempatan stack, status proses, dan riwayat deployment terpisah |
| `omnitron release show <id>` | Memeriksa commit, gate, dan artifak |
| `omnitron release attest <id>` | Mencatat hasil probe untuk sebuah stack |
| `omnitron release push <id>` | Mengunggah ke penyimpanan artifak yang terkonfigurasi |
| `omnitron release pull <id>` | Mengambil dan memverifikasi rilis yang tersimpan |
| `omnitron release prune` | Melihat pratinjau atau menerapkan retensi |

Gunakan `--help` pada suatu perintah untuk melihat kumpulan opsi selengkapnya.

## Menyiapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi paket dan digest artefak. Menginstal ulang suatu versi paket tidak menghapus direktori yang sedang berjalan. Kegagalan transfer, validasi arsip, atau pemeriksaan target akan membiarkan file aplikasi yang ada tetap berada di tempatnya. Rilis terverifikasi tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan lama yang eksplisit memiliki pemeriksaan instalasi dan mesin terpisah; jalur tersebut bukan cadangan untuk rilis terverifikasi yang ditolak.

Tanda terima instalasi mencatat SDK aplikasi dan payload yang tidak berubah, identitas produsen dan konsumen, target eksekusi persis, dan pengikatan pemilik fisik. Penggunaan ulang tanda terima milik pemilik lain akan ditolak meskipun byte SDK-nya cocok. Tahap persiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat secara diam-diam mengubahnya menjadi aplikasi pengembangan.

Untuk setiap node, semua artefak yang dipilih harus berhasil diinstal dan dimigrasi sebelum memublikasikan definisi boot baru. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi sebelumnya yang berhasil mungkin sudah ter-commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel mundur dan pencadangan basis data yang terverifikasi.

Publikasi mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis dari kontrak pemutakhiran host eksplisit sambil tetap mempertahankan hook-nya, dan menulis file boot privat melalui penggantian file atomik. Snapshot registrasi privat di dalam node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan publikasi/registrasi. Publikasi multi-file dapat terinterupsi; preflight pemutakhiran host menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi dengan sendirinya tidak membuktikan bahwa proses yang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Melakukan build mendahului checkout yang berjalan {#published-source}

Misalkan checkout terdaftar yang bersih harus tetap berada di revisi A sementara branch yang dipublikasikan sudah siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, tempatkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek ini memerlukan tepat tiga field.

| Field | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Branch yang sedang di-checkout, ref branch lokalnya, dan HEAD harus sesuai. |
| `commit` | SHA lengkap dari B, yaitu commit berbeda yang merupakan turunan dari A. Ref pelacakan jarak jauh lokal dan branch yang diiklankan oleh remote harus sama-sama menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Penerbit membangun snapshot yang bersih dari ref pelacakan yang terverifikasi, membiarkan checkout terdaftar dan dependensinya tetap di tempatnya. Perubahan pada salah satu revisi atau remote sebelum pengiriman akan memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan branch di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang telah dikirim benar-benar berjalan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti branch lokal. Untuk serah terima backend, verifikasi secara terpisah setiap [tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Pengujian selektif, build penerbit, dan bundel luring {#selective-tests-and-issuer-builds}

- **Pratinjau dan eksekusi pengujian selektif:** pratinjau gerbang pengujian mana yang akan dijalankan oleh build pada revisi yang disematkan sebelum memulainya:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (meneruskan `--test-scope <digest>` yang dikembalikan akan mengikat build pada pilihan tersebut secara persis; perhatikan bahwa klon dangkal tanpa riwayat `--test-base` tidak dapat membuktikan himpunan yang terdampak). Proyek yang mengimplementasikan gerbang selektif mengekspos `scripts/gates.mjs --only=...`. Stack yang mengimpor artefak produsen juga dapat memberlakukan `release.requiredProducerGates` di dalam `StackReleaseRequirements`.
- **Build penerbit dan bundel registri luring:** delegasikan pembuatan rilis ke node penerbit yang terdaftar dengan `omnitron release build ... --issuer <node-id> --run-id <uuid>` (atau periksa rencana build dengan `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Untuk build penerbit Linux x64 tanpa akses registri langsung, sediakan mirror luring yang terverifikasi melalui `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifikasi subpohon web luring dan `sourceStamp` natif:**
  `inspectReleaseArtifact` memverifikasi baik `subtree: { directory, manifestSha256, artifactSha256 }` untuk build web statis maupun `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) untuk artefak natif.
- **Adopsi SDK yang di-vendor dan persiapan rollback:** vendor revisi Omnitron yang bersih dengan `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` dan adopsi melalui `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Sebelum mengalihkan stack konsumen ke rilis SDK registri baru, siapkan snapshot rollback-nya dengan `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Kumpulan aset statis yang imutabel {#immutable-static-asset-pools}

Untuk mencegah `ChunkLoadError` ketika pengguna membiarkan tab tetap terbuka lintas deployment frontend, pertahankan aset ber-hash sebelumnya di kumpulan aset imutabel host pada `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Setiap permintaan mendeklarasikan pemilik `(project, stack, app)` dan manifes SHA-256 direktori lengkap. Publikasi menolak tabrakan URL dengan byte yang berbeda, mencatat manifes tertunda yang persisten untuk pemulihan crash, dan menyajikan respons `404` asli dengan `Cache-Control: no-store` untuk aset yang tidak ada (tidak pernah menggunakan fallback HTML SPA). Skrip deployment sisi server dapat menggunakan `RemoteDeployer.carryPreviousBuildForward` (cakupan pemilik), `immutableAssetsRoot(owner)`, dan `publishLocalAssets` dari `@omnitron-dev/omnitron/operations`.

### Menyiapkan gateway saat situs lama melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta staging selama pengiriman Files **pertama**. Dari checkout pengontrol yang sudah di-build dengan kebijakan aplikasi yang telah ditinjau, berhenti pada tahap persiapan untuk memeriksa hasilnya sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Persiapan memverifikasi pohon kandidat sementara situs asli tetap aktif. Persiapan yang sudah ada tetap mempertahankan input aslinya. Saat aktivasi, transisi `preserve` memeriksa infrastruktur yang berjalan serta pohon sumber dan target yang telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang sudah ada, kedua peer harus mendukung `--stage-gateway-lua`. Sertakan opsi ini bersama `--stage-direct-gateway` pada persiapan pertama. Hanya satu file reguler `lua/<name>.lua` dengan mode `0644` yang boleh berubah dalam pohon yang di-mount. Direktori tersebut harus tetap di-mount read-only dalam kontainer gateway yang sama.

Selama penghentian yang dipertahankan, penerima memverifikasi byte yang di-mount, menguji konfigurasi, dan mengizinkan satu kali muat ulang setelah validasi. Penerima harus mengamati worker pengganti yang stabil di bawah master yang sama. Jika balasan hilang atau worker menyimpang, simpan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi operasi sebelum mengambil tindakan lain. Jangan mengulangi muat ulang.

Jika unggahan gateway langsung ditolak sebelum publikasi, CLI penerima keluar dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa mengubah pemilih aktif atau aplikasi yang berjalan. Baik pengontrol maupun CLI penerima dapat meninjau satu kali percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hilangkan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec memulihkan input staging asli dari jurnal persiapan. Peninjauan memverifikasi permintaan asli, kedua pohon aplikasi yang terinstal pada penerima, pemilih aktif, dan bukti penolakan (protokol 1 memeriksa satu unggahan tertolak yang belum tersentuh yang cocok dengan ukuran arsip dan SHA-256; protokol 2 memverifikasi segel penolakan bertipe). Percobaan ulang hanya menyiapkan pohon statis tanpa menginstal ulang aplikasi, mengalihkan pemilih, atau memuat ulang gateway.

Untuk stack pohon kerja lokal dengan kontainer yang dipertahankan, lihat [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) untuk meninjau dan mengatestasi satu perubahan `lua/*.lua` lokal terhadap commit Git dan file yang sedang di-mount. Setelah cold boot pada stack lokal yang dinonaktifkan tanpa monitor infrastruktur aktif, tinjau terlebih dahulu kontainer yang dipertahankan dengan `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (yang menandai `coldGateway: true` dan memerlukan `--review <digest>` eksplisit untuk mencatat `retainedGatewaySha256`), lalu jalankan `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Mengonfirmasi cold gateway membuat aplikasi tetap berhenti (`savedStart: null`, `launch: "separate-review-required"`) dan tidak mengizinkan peluncuran, pembaruan SDK, pencadangan, atau migrasi basis data.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik yang imutabel. Pilih satu ID node atau `--local` dan sediakan `--request` dengan pemilik serta inventaris sumber yang disematkan. Tanda terima melaporkan file yang ditambahkan dan digunakan kembali. Hal ini dapat menjaga chunk ber-hash lama tetap tersedia bagi browser saat terjadi peralihan.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun layanan terdaftar dengan deskriptor arsip `0600` privat (`O_CREAT|O_EXCL|O_NOFOLLOW`, batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum publikasi: `omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terinstal dan bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan direktori kunci privat, `omnitron fleet receive-static` melakukan streaming dan memvalidasi arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan secara read-only, `omnitron fleet select-static` memeriksa atau mengalihkan pemilih langsung, dan `omnitron fleet gateway-operation` menangani publikasi yang disetujui. Jalankan alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat [panduan pemutakhiran host](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

Untuk migrasi PostgreSQL aditif yang memerlukan penyiapan rilis pengembalian SDK yang sama dan kompatibel (`xec recovery-handlers`), verifikasi program migrasi registri historis (`reviewRegistryCliRelease`), dan koordinasi pemilik data PostgreSQL terdaftar (`xec migrate-release`), lihat [Migrasi PostgreSQL aditif yang telah ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

### Memverifikasi startup daemon berikutnya {#verify-daemon-startup}

Sebelum pemutakhiran daemon yang terkendali, Omnitron membandingkan inventaris yang sedang melayani dengan konfigurasi yang akan dimuat daemon baru dari disk. Aplikasi yang hilang atau jalur rilis yang kedaluwarsa akan menggagalkan preflight sebelum menghentikan daemon. Eksekutabel Node aktual dari daemon yang di-fork akan ditangkap dan digunakan kembali untuk restart terkendali, tanpa mengubah tautan Node global milik host. Pemutakhiran Systemd mempertahankan pengikatan runtime unit yang ditangkap. Pemeriksaan kesehatan khusus aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime secara default menggunakan Node 22.23.4. Runtime yang sudah ada tidak diganti secara global oleh suatu deployment. Periksa kompatibilitas mesin aplikasi dan gunakan konfigurasi runtime atau supervisor dengan cakupan eksplisit saat memutakhirkan host yang menjalankan perangkat lunak lain.
