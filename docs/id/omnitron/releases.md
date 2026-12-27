---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artefak, lakukan atestasi pada stack, dan pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "c3fba497bf794aaa"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan proses membangun artefak dari proses men-deploy-nya. Sebuah rilis mencatat **commit proyek** dan **commit Omnitron** yang digunakan untuk membangun aplikasinya. Proses build berjalan di dalam klon yang bersih serta menyimpan gate, artefak, dan manifesnya.

## Pengembangan SDK lokal dan deployment registry {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registry](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan reader terpisah kepada build runner. Verifikasi bahwa versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang persis di dalam katalog pnpm Anda beserta lockfile registry yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan hook pnpm kecil untuk repositori konsumer. Commit hook tersebut beserta lockfile yang telah diperbarui. Hentikan aplikasi working-tree sebelum mengalihkan dependensi yang terinstal di dalamnya. Dari workspace konsumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah ini membangun paket-paket yang dipilih dan memverifikasi resolusi fisiknya di seluruh importer workspace. Sebuah profil privat di bawah `.omnitron/dev-sdk` menyediakan override lokal dan pnpm lock ke instalasi normal, perintah pengujian, dan IDE. Biarkan perintah tetap berjalan saat mengedit platform. Perintah ini memantau perubahan sumber, menunggu build berhasil, lalu me-refresh aplikasi online yang terdampak yang kebijakan watch-nya diaktifkan di dalam stack lokal yang disebutkan. Frontend Vite dapat menyajikan modul hasil build dari paket yang dipilih melalui jalur HMR normalnya. Hilangkan `--stack` untuk mengelola reload aplikasi sendiri. Gunakan `--no-watch` untuk menginstal profil secara terpisah. Lanjutkan dengan `omnitron sdk dev --stack dev`. Pilihan yang disimpan tetap bertahan, tetapi watcher adalah proses foreground: proses tersebut berhenti ketika perintah itu keluar.

Mengubah pilihan terlebih dahulu menyimpan instalasi dependensi dan output build saat ini di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari cadangan basis data aplikasi: salinan ini memungkinkan `sdk recover` memulihkan byte SDK sebelumnya secara persis tanpa build ulang atau resolusi dependensi lain. Letakkan cache pada volume pengembangan dengan ruang yang cukup untuk jumlah byte tersimpan yang dilaporkan. Build ulang satu kali secara eksplisit atau start yang ditinjau juga menyimpan salinan pemulihan ketika pilihan sudah aktif. Cache hit Turbo tetap dapat menggantikan file di direktori output.

Mulai Omnitron 0.4.13, setiap baris progres SDK menyebutkan fase berikutnya dan memberikan durasi fase yang telah selesai beserta total waktu yang telah berlalu. Inventarisasi mengukur file yang dipilih. Retensi menyalinnya dan memeriksa salinan tersebut. Verifikasi memeriksa ulang file asli dan menyimpan bukti pemulihan. Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan file, pemeriksaan input, dan penyalinan independen berjalan dengan konkurensi terbatas. Bukti tersebut mencatat konten, mode, dan symbolic link dalam urutan yang deterministik. Jika penyalinan gagal, semua writer yang aktif akan selesai sebelum direktori staging privat dihapus. Pemulihan menolak editan asing atau penulisan yang terputus yang kepemilikannya tidak dapat dipastikan. Hentikan konsumer sumber sebelum pemulihan; timeout bukanlah bukti bahwa writer lama telah berhenti.

Untuk stack working-tree yang dihentikan secara sengaja, pastikan terlebih dahulu bahwa penghentian terakhirnya mempertahankan infrastruktur. Dapatkan tinjauan start baru pada status berhenti tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu kali start untuk penghentian tersebut. Generasi aplikasi pertama yang terkonfirmasi menetapkan tanda terima SDK. Jika balasan hilang, periksa status yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola HMR-nya sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk satu kali start yang ditinjau.

`omnitron --json sdk status` melaporkan origin aktif dan jumlah impor yang terverifikasi. Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada terhadap generasi pemilik saat ini.
Setelah menghentikan aplikasi yang menggunakan SDK dev, pilih perintah yang sesuai dengan distribusi dalam lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi yang terinstal dan SHA-512 cocok dengan lockfile registry yang dibekukan. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Git blob arsip, hash lockfile, file paket yang terinstal, dan dependensi framework transitif cocok. |

Tetapkan `omnitron.release.frameworkInput` dalam manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut bagi build rilis. Untuk rilis vendored, sertakan revisi framework lengkap dengan `--omni-commit` dan repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum menginstal proyek. Gunakan `omnitron sdk recover` jika pengalihan distribusi terputus.

## Membangun ulang artefak {#rebuilding-an-artifact}

Build tertarget me-resolve nama stack yang sama seperti daemon. Build ini membaca `omnitron.stacks.json` dari direktori terdaftar di checkout yang bersih, lalu menerapkan deklarasi dari file ecosystem dengan prioritas pada tabrakan nama. Pemilihan artefak, program migrasi basis data, dan file statis gateway menggunakan peta yang telah di-resolve tersebut. File stack yang tidak valid menghentikan build.

Daftarkan direktori yang berisi konfigurasi ecosystem. Builder mengkloning seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini dari path terdaftarnya. Mulai dari sana, builder menemukan `pnpm-lock.yaml` terdekat yang di-commit hingga ke root repositori. Direktori lockfile tersebut memiliki tanggung jawab atas instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang dapat berbagi lockfile monorepo. Manifes mencatat path relatifnya di `project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi bootstrap. Selama pemaketan, builder me-resolve entry point publiknya di dalam graf aplikasi yang terinstal. Dependensi Titan yang hanya disediakan oleh workspace induk akan gagal dalam pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang telah di-check-in dan manajer paket yang disematkan. Timestamp build dalam paket framework yang bersih adalah waktu commit; catatan rilis merekam kapan build benar-benar dijalankan. Ekspor sumber tanpa metadata Git dapat menyediakan `SOURCE_DATE_EPOCH` dalam detik Unix bulat untuk stempel build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan dipaketkan secara independen serta memverifikasi bahwa perubahan isi file atau izin eksekusi mengubah hash.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut tidak dengan sendirinya mengidentifikasi proses yang berjalan, atau membuktikan bahwa dependensi native yang dibangun untuk macOS akan berjalan di Linux. Gunakan tanda terima peluncuran dan runtime tujuan saat memeriksa stack.

### Memilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artefak, dan pemangkasan menggunakan `OMNITRON_RELEASES_DIR` yang sama. Tanpanya, rilis berada di `$OMNITRON_HOME/releases` (default: `~/.omnitron/releases`). Tetapkan variabel ini di environment controller dan CLI untuk menempatkan checkout sumber, dependensi build yang terinstal, log, dan artefak pada disk khusus.

Buat direktori pada disk build yang ter-mount terlebih dahulu. Sebagai contoh:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus bersifat absolut dan sudah ada. Disk yang tidak tersedia akan menggagalkan operasi; Omnitron tidak membuat path mount pengganti atau beralih ke disk sistem. Output build sementara menggunakan direktori privat unik di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows). Setiap child menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan pembatalan akan menghapusnya. Penghentian mendadak proses build dapat meninggalkan data sementara. Jaga agar root sementara tetap pendek ketika pengujian membuat Unix socket. `--keep-source` mempertahankan checkout sumber, tetapi bukan file sementara.

Pemilihan penyimpanan menjadi milik host. Override environment per build tidak dapat mengubah path ini. Mengubah direktori tidak memigrasikan katalog yang ada: pertahankan artefak dan registrasinya, serta koordinasikan relokasi apa pun dengan build dan deployment yang aktif. Controller yang sedang berjalan harus menerima pengaturan yang sama melalui aktivasi normal yang ditinjau.

### Mengkualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Instal dependensi di setiap checkout menggunakan target Node dan versi pnpm yang disematkan oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke seluruh `node_modules` milik checkout lain juga menggunakan kembali status workspace dan tautan checkout tersebut; lockfile yang cocok saja tidak menjadikannya instalasi checkout ini. Sebaliknya, bagikan [content-addressable store](https://pnpm.io/symlinked-node-modules-structure) milik manajer paket. Pada checkout baru, jalankan pemeriksaan proyek yang dideklarasikan secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi ketika store sudah berisi setiap paket yang diperlukan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan lockfile, pemeriksaan integritas arsip, dan skrip build yang diizinkan tetap utuh. Menjalankan biner pengujian yang mendasarinya secara langsung dapat membantu mendiagnosis kegagalan, tetapi tidak membuktikan bahwa entry point manajer paket normal telah lulus. Dependensi native harus cocok dengan Node, sistem operasi, dan arsitektur yang dipilih.

Pemeriksaan salinan kerja mencakup file-file yang ada selama proses tersebut berjalan. Untuk sebuah rilis, commit sumber yang diinginkan dan gunakan builder yang ada. Builder membuat klon baru, menginstal dari lockfile yang dibekukan, serta mencatat gate dan artefak yang dideklarasikan. Untuk arsip framework vendored, sertakan revisi sumber lengkapnya dan repositori lokal yang memuatnya; builder mereproduksi dan memverifikasi byte-nya. Reproduksi mengeksekusi `pnpm run build` yang dideklarasikan framework, termasuk langkah generasi/deklarasi tambahan apa pun, dengan pembacaan cache Turbo dinonaktifkan. Langkah ini tidak menggantikannya dengan daftar tugas parsial. Hasilnya harus cocok dengan SHA-512 setiap arsip yang di-commit sebelum instalasi aplikasi atau gate dijalankan.
Repositori Git lokal merupakan sumber yang didukung dan tidak memerlukan push.

Build paket SDK saat ini me-resolve compiler dari lockfile workspace. Untuk SDK historis, simpan alat build yang diperlukan oleh revisi tersebut di `PATH` builder yang terisolasi. Jika skrip build-nya memanggil `npx`, sertakan npm CLI yang dibundel bersama distribusi Node.js yang disematkan. Jalankan build yang dideklarasikan paket tersebut di image yang sama, dengan `PATH` dan kebijakan jaringan yang sama, sebelum mengkualifikasi rilis penuh. Tanda terima untuk build penuh mengidentifikasi artefak yang dihasilkan.

Direktori controller yang terisolasi menjaga registrasi kualifikasi dan output tetap terpisah dari registry controller yang sedang berjalan. Buat direktori baru untuk percobaan tersebut, biarkan daemon-nya dalam keadaan berhenti, dan gunakan direktori yang sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat berada secara bersarang di dalam monorepo. Deklarasikan gate melalui `omnitron.release.gates` di `package.json` workspace atau `scripts/gates.mjs` yang ada, jangan pernah keduanya. Tanpa keduanya, manifes mencatat `not-run`; sebuah artefak bukanlah bukti bahwa pengujian telah lulus. `OMNITRON_HOME` mengisolasi status controller, bukan basis data pengujian, port aplikasi, atau layanan eksternal. Konfigurasikan hal-hal tersebut secara terpisah untuk pemeriksaan proyek.

### Pertahankan semantik resolusi manajer paket {#keep-package-manager-resolution-semantics}

Rilis yang telah diperiksa mempertahankan graf dependensi produksi yang terpasang dari
lockfile bekunya. Penggunaan ulang build melakukan hash terhadap aturan override pnpm
yang berlaku, urutannya, serta isi arsip override lokal. Oleh karena itu, file
berkualifikasi versi, alias, pemilih khusus induk, dan penghapusan dependensi
berpartisipasi dalam identitas build yang sama tanpa dikonversi ke aturan manajer paket
lain. Mengubah byte arsip pada jalur yang sama akan membatalkan penggunaan ulang;
checkout identik pada jalur sementara lain tidak. Arsip override lokal harus tetap
berada di dalam workspace yang dipilih dan mempertahankan byte-nya yang telah terverifikasi.

Bundel sumber yang dapat dipasang dengan npm merupakan keluaran yang berbeda. Bentuk
override yang didukungnya lebih sempit. Secara khusus, `parent>child` milik pnpm
menargetkan turunan langsung, sedangkan override bersarang npm juga memengaruhi turunan
yang lebih dalam. Omnitron menolak konversi yang tidak didukung daripada memperluas
efeknya. Arsip lokal berkualifikasi versi juga memerlukan jalur rilis yang telah diperiksa:

```bash
omnitron release build <project>
```

Perintah ini mengemas graf terpasang yang telah terverifikasi untuk target yang dipilih.
Hal ini tidak melonggarkan pemeriksaan admisi sumber, lockfile, arsip, maupun runtime.
Lihat [semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
bawaan dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi asal-usul build publik di CLI, Console, dan manifes yang
diekspor. Gunakan Git credential helper atau SSH agent untuk autentikasi. Build rilis
menolak URL remote yang berisi informasi pengguna HTTP, kata sandi, parameter kueri,
atau fragmen sebelum melakukan kloning atau mencatat alamat tersebut. Nama pengguna SSH
biasa dan jalur repositori lokal tetap didukung.

Manifes yang sudah ada tetapi tidak aman atau cacat dilaporkan sebagai **manifes tidak valid**,
dengan alasan penolakan yang aman; manifes tersebut tidak ditampilkan sebagai build yang
belum selesai. Katalog menahan metadata mentahnya, termasuk manifes produser yang
disematkan. Admisi memeriksa identitas yang sama tanpa mengubah byte yang disematkan.
Pulihkan manifes asli yang terverifikasi atau buat rilis baru dengan remote tanpa
kredensial; mengedit manifes yang dipilih akan membatalkan digest-nya.

### Operasi proyek independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build** di Console. Keduanya mengirim ke layanan Netron yang sama. ID pekerjaan yang dikembalikan mengidentifikasi pekerjaan di seluruh klien. Menutup klien akan membiarkan pekerjaan tetap berada di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terpasang, slot build, dan dukungan publikasi. Dialog build Console membaca kapabilitas yang sama dan menghormati controller versi lama dengan satu builder eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan. Pengiriman duplikat ditolak dengan menyertakan ID pekerjaan yang sudah ada. Gunakan ID tersebut untuk memantau atau membatalkan pekerjaan. Secara default, controller memulai hingga dua build, atau satu build pada builder ber-CPU tunggal. Atur `releaseBuildConcurrency` pada konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan pekerjaan yang mengantre akan menghapusnya sebelum instalasi atau eksekusi. Setiap pekerjaan yang sedang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya sendiri.

Pekerjaan yang mengantre dan sedang berjalan muncul di tampilan **Releases** proyek. Workspace global menampilkan pekerjaan aktif lintas proyek. Operator dapat membatalkan satu pekerjaan. Viewer dapat memeriksa progresnya. Override lingkungan memerlukan akses administrator. Riwayat pekerjaan mempertahankan nama variabel lingkungan dan menghilangkan nilainya. Setelah controller dimulai ulang, manifes akhir memulihkan hasilnya. Pekerjaan yang tidak selesai diidentifikasi sebagai terputus dan tersedia untuk diperiksa. Gunakan pengiriman baru untuk mencobanya kembali.

#### Deploy rilis yang memenuhi kualifikasi {#deploy-a-qualified-release}

Lakukan build pada mesin yang sesuai dengan target eksekusi, termasuk eksekutabel Node, ABI, dan libc. Titik masuk foreground `release build` mendukung builder CI terisolasi tanpa controller yang berjalan. Penyimpanan rilis bersama yang kompatibel dengan S3 dan telah dikonfigurasi membawa rilis yang memenuhi kualifikasi antara builder dan controller. Indeks dipublikasikan setelah semua byte tiba. Penulis saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan S3 PUT bersyarat. Penerbit bersamaan dengan build berbeda di bawah ID yang sama tidak dapat menimpa payload yang menang. Pengukuran bersamaan dari build yang sama digabungkan terhadap indeks saat ini. Pembaca memverifikasi setiap payload dan manifes sebelum memasang rilis.

Tingkatkan versi controller yang menerbitkan atau menarik dari penyimpanan bersama sebelum mengaktifkan penulisan format 2. Pembaca saat ini juga menerima format 1. Indeks lama yang tidak berubah tetap berada dalam format 1. Memperbarui isinya atau menjalankan perbaikan akan memublikasikan snapshot format 2 yang terverifikasi. Aplikasi yang sudah terpasang menggunakan pilihan lokalnya. Endpoint S3 harus mendukung PUT bersyarat dan ETag yang kuat.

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

**Releases → Build a release** menawarkan **Publish verified build to shared store** ketika controller mengumumkan tujuan yang telah dikonfigurasi. Kedua klien mengirimkan pekerjaan yang sama. Publikasi dimulai setelah semua gerbang lolos dan artifak yang diminta selesai di-build. Tanda terima akhir mencakup SHA-256 indeks. Jika controller kehilangan balasan, periksa pekerjaan dan gunakan `release push <id>` untuk merekonsiliasi build yang selesai. Builder terisolasi tetap dapat menjalankan build foreground dan memublikasikan direktori yang telah diperiksa dengan `release push` dari mesin yang terkonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID rilis persis. Pemeriksaan awal bersifat hanya-baca. **Fetch and verify** mentransfer rilis yang hilang ke dalam katalog controller dan mengulang admisi target. Persiapan juga menyiapkan arsip yang terpasang untuk stack lokal. Operator pada stack berbeda yang meminta rilis hilang yang sama berbagi unduhan tersebut. Direktori lokal yang tidak lengkap tetap dibiarkan utuh untuk investigasi. `stack start --release` eksplisit dapat mengambil langsung dari penyimpanan yang terkonfigurasi. Pelanjutan otomatis menggunakan pilihan yang terpasang.

Selama memulai, CLI interaktif dan Console menampilkan observasi node dan aplikasi yang terus berubah untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack sementara eksekusi berlanjut. Transfer yang selesai atau umpan progres yang tidak tersedia tidak menandakan proses mulai telah tuntas. Setelah deployment, periksa tanda terima peluncuran dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi admisi dan mulai yang sama. Periksa kompatibilitas basis data dan simpan titik pemulihan khusus stack ketika migrasi mengubah data yang persisten.

Slot build dan sewa deployment melindungi sumber daya yang berbeda. Pada node yang terpisah, proyek di-deploy secara independen. Deployment imutabel menunggu hingga lima menit untuk penulis yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 dalam deklarasi stack. Nilai nol langsung melaporkan kontensi. `stack progress` dan tampilan deployment Console menampilkan node yang sedang ditempati beserta stack yang menahannya. Node lain yang telah diperoleh dilepaskan selama menunggu. Pemeriksaan admisi baru mendahului mutasi pertama setelah kontensi. Perintah remote yang belum terselesaikan memerlukan inspeksi. Semua node target harus dapat dijangkau untuk memperoleh sewanya demi deployment imutabel.

Desain bidang kontrol menjelaskan batas kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multiproyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa asal-usul migrasi {#inspect-migration-provenance}

Artifak aplikasi mencatat paket Git pemiliknya pada `artifacts[].packageSource`. Peta
`migrations` mengidentifikasi file migrasi yang terlacak; `migrationPrograms`
mengidentifikasi modul entri yang dideklarasikan secara eksplisit, termasuk registri
yang nama filenya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat jalur sumber, blob Git, dan SHA-256, ditambah
jalur terkompilasi dan SHA-256 dari closure terkemas yang sebenarnya. Builder menggunakan
kepemilikan basis data dan override stack yang sama seperti deployment. Dengan `--for <stack>`,
builder mencatat deklarasi stack tersebut. Tanpa stack yang dipilih, builder menggabungkan
stack yang terkonfigurasi dan menolak pengikatan yang bertentangan. Builder memverifikasi
file fisik dan byte sumber yang telah di-commit tanpa mengevaluasi kode aplikasi atau migrasi.

Asal-usul program tidak membuktikan migrasi mana yang dijalankan di basis data, maupun
menginventarisasi setiap file sumber yang diimpor. Registri dapat berubah saat menambahkan
migrasi; sidik jarinya terpisah dari peta file migrasi yang imutabel. Runner Kysera bersama
tetap bertanggung jawab membandingkan isi migrasi yang diterapkan dengan riwayat basis data.
Aplikasi yang diimpor mempertahankan catatan produser. Catatan yang hilang pada artifak lama
berarti **tidak diketahui**, dan peta file migrasi yang kosong tidak membuktikan ketiadaan
program migrasi.

### Periksa arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik masuk publik `@omnitron-dev/omnitron/release-archive` ketika perkakas
perlu memeriksa modul terkompilasi, biner natif, atau aset statis secara luring:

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

Dapatkan `trustedManifestSha256` dari pilihan rilis yang telah ditinjau, terlepas
dari penyimpanan yang diperiksa. Hasilnya mencakup artifak konsumen, produser dan target
aslinya, closure yang terverifikasi, serta ukuran dan SHA-256 setiap file yang diminta.
Penyimpanan default dapat di-override dengan `releasesRoot`.

Inspeksi menggunakan kembali pemuatan rilis, ekstraksi berbatas, dan verifikasi closure
lengkap. Inspeksi ini menerima target yang berbeda dari mesin inspeksi dan tidak pernah
mengimpor kode aplikasi, memulai owner, maupun mencatat instalasi. File yang diminta
harus berupa anggota reguler fisik. Hashing dilakukan secara streaming;
`includeContents` mengaktifkan penyertaan hingga maksimal 4 MiB per file dan 16 MiB per
permintaan. File yang diminta maksimal berjumlah 64 file, selain entri peluncuran.
Salinan sementara privat dihapus baik saat berhasil maupun gagal. Batas sumber daya
pemverifikasi pohon penuh yang ada tetap berlaku.

Hal ini membuktikan integritas terhadap manifes tepercaya, bukan izin deployment,
kelulusan gerbang rilis, perilaku aplikasi, maupun keamanan migrasi. Arsip lama tanpa
catatan peluncuran terkompilasi, closure, atau target akan ditolak. Pemuat bersama
memverifikasi semua arsip dalam rilis yang dipilih, sehingga artifak saudara yang tidak
ada atau rusak juga akan menolak inspeksi.

### Menyesuaikan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang telah diperiksa berisi kode terkompilasi, dependensi produksi,
paket opsional yang terpasang, dan peer yang telah diselesaikan. Bangun arsip tersebut dengan sistem operasi
target, arsitektur, biner Node, dan libc yang sesuai. `omnitron release show <release>` dan
**Releases → Built with** menampilkan target tersebut. Manifes yang lebih lama menampilkan *Target not
recorded*. Output JSON juga menyertakan digest executable Node.

Aplikasi memiliki SDK lengkap dan adaptor bootstrap miliknya sendiri. Instalasi lokal dan jarak jauh
mempertahankan graf dependensi arsip yang sama: byte paket, peer,
dependensi opsional, dan identitas modul tetap sama seperti yang diterima oleh build.
Owner yang diperbarui secara independen menyediakan supervisi proses dan executable Node yang
persis; owner tersebut tidak menggantikan paket Titan atau Omnitron milik aplikasi.
Commit SDK aplikasi dan commit owner merupakan identitas yang terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi closure yang sama.
Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri peluncuran terkompilasi,
graf paket privat, payload lengkap, target, serta opsi Node yang diizinkan. Pengiriman
terperiksa berjalan secara offline, tanpa menginstal dependensi atau mengikat ulang graf.
Ketidakcocokan akan menolak operasi beserta penyebabnya; bangun ulang untuk target yang dibutuhkan
atau perbaiki input yang dideklarasikan, alih-alih memodifikasi arsip yang sudah terpasang.

Admisi jarak jauh dan pengiriman terperiksa menggunakan probe owner native terautentikasi
yang sama. Probe ini memverifikasi supervisor terdaftar, proses yang aktif, runtime tersegel, dan
Netron resident execution protocol 1 privat. Probe mengukur target menggunakan
executable Node aktual milik owner, secara independen dari controller dan shell
login SSH. Admisi membandingkan platform, arsitektur, versi Node, ABI native,
SHA-256 executable, dan libc terhadap penghasil masing-masing artefak. Commit framework
yang cocok tidak dapat menggantikan bukti ini; commit framework yang berbeda tetap valid.

Backend penerima menyediakan ekstraktor dari runtime-nya yang telah diatestasi;
owner menyediakan binding eksekusi. ID owner, PID, dan epoch controller
diperiksa sebelum pengiriman, pendaftaran, dan start.
Protokol yang tidak dikenal, daemon yang terkopel, atau grant yang berubah akan menolak operasi.
Pemeriksaan ini mempertahankan persyaratan peran dan recipient-fencing yang ada;
pemeriksaan ini bukan transaksi lintas node. Owner yang lebih lama dapat menjalankan SDK aplikasi
yang kompatibel miliknya sendiri tanpa mengklaim kemampuan launch-receipt yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus cocok dengan
nilai yang tercatat di dalam arsip. Path modul tambahan, loader, dan preload tidak dapat
diatestasi. Setelah start, owner memverifikasi titik masuk aplikasi, runtime, dan
pohon file yang terpasang. Launch receipt memungkinkan CLI dan Console membedakan riwayat
pengiriman dari rilis yang benar-benar dijalankan oleh suatu proses.

### Menafsirkan start jarak jauh setelah balasan hilang {#remote-start-evidence}

Koneksi yang terputus menyisakan dua pertanyaan terpisah. Apakah node penerima sudah memulai aplikasi? Dapatkah controller mengonfirmasi rilis mana yang sedang berjalan? Periksa launch receipt penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi start.

**Tersedia di 0.4.16.** Controller dapat membaca diagnostik tercakup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda, timeout, koneksi daemon yang terputus, dan konfigurasi yang berubah. Start parsial dapat menyertakan jumlah aplikasi yang online. Output CLI mentah tetap berada di node penerima. [Implementasi](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

Pada revisi sumber yang sama, provisioning dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Proses ini memeriksa identitas kontainer yang sama dan hasil provisioning lengkap sebelum instalasi aplikasi. [Perubahan provisioning](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Menyematkan stack lokal {#pin-a-local-stack}

Stack lokal dapat memisahkan kode aplikasinya dari checkout pengembang.
Rilis yang dipilih mengidentifikasi arsip dan manifes yang digunakan untuk start di masa mendatang.
Konfigurasi proyek yang terdaftar tetap menyediakan direktori kerja,
lingkungan, lokasi data, dan infrastrukturnya. Stack yang belum pernah memilih
rilis akan terus dimulai dari working tree-nya.

Admisi membandingkan input sumber konfigurasi dengan commit rilis.
Impor relatif dapat menjangkau konfigurasi saudara atau file bersama di mana saja dalam
repositori yang sama; file tersebut dan direktori konfigurasi yang dikirimkan ikut serta
dalam pemeriksaan. Symbolic link yang digunakan dan target hasil resolusinya sama-sama ikut serta:
mengubah link saja tidak dapat secara diam-diam memilih konfigurasi lain dengan byte saat ini
yang identik. Setiap link yang digunakan harus dilacak, termasuk link di dalam path direktori;
target hasil resolusinya harus tetap berada di dalam repositori yang sama dan tidak boleh menjadi input
sumber yang diabaikan. Aturan yang sama berlaku untuk link yang digunakan oleh file konfigurasi yang dikirimkan.
Link yang tidak terlacak atau keluar dari batas, target yang diabaikan, kode yang diimpor dari luar repositori,
serta sumber di dalam submodule Git tanpa binding terverifikasinya sendiri akan menolak admisi.

Kesalahan inventaris input akan menghentikan persiapan; hal itu tidak akan mengurangi himpunan
file yang diperiksa secara diam-diam. File runtime biasa yang diabaikan, seperti rahasia lokal mesin yang dibaca
secara eksplisit oleh konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi
terhadap commit rilis. Pengecualian ini tidak membuat kode impor yang diabaikan atau
target symlink terpakai yang diabaikan menjadi dapat diterima. Source receipt tidak mengatestasi setiap
file atau layanan eksternal yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi
   memerlukan entri yang dikemas dan graf dependensi produksi yang lengkap. Aplikasi
   bootstrap harus menyelesaikan adaptor Titan dan Omnitron miliknya sendiri yang kompatibel. Secara default
   bootstrap yang dikemas adalah `dist/bootstrap.js`. Atur `releaseEntry` milik aplikasi
   untuk memilih file JavaScript terkompilasi lain di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`.
   Persiapan memverifikasi arsip dan menyiapkannya di direktori privat.
   Proses ini dapat berjalan saat stack sedang melayani trafik. Persiapan yang berhasil dapat
   melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`. File-file
   sudah siap, tetapi aplikasi yang aktif masih menggunakan kode sebelumnya.
   Untuk stack lokal yang dimiliki secara independen, `declarations: "refresh-required"`
   berarti controller memerlukan deklarasi dari kandidat spesifik ini sebelum
   dapat meninjau preservasi. Administrator menjalankan
   `omnitron topology refresh <project> <stack> --release <release>` saat
   deployment saat ini melayani trafik. Periksa setiap kegagalan pengambilan per aplikasi.
   Periksa admisi lagi dan jalankan `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` untuk meninjau sumber daya aktual sebelum
   menjadwalkan penghentian. Penempatan yang memerlukan penghentian tetap akan melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>`
   dan sepakati jendela pemeliharaan aplikasi. Untuk menjaga basis data dan kontainer
   stack lainnya tetap berjalan, tinjau
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu
   eksekusi mode yang sama dengan `--review <digest>`. Langkah ini menghentikan aplikasi,
   menonaktifkan resume otomatis, serta mempertahankan kepemilikan infrastruktur dan
   rilis yang dipilih. Konfirmasikan setiap stop receipt sebelum melanjutkan. Hapus
   `--keep-infrastructure` hanya jika rencana yang ditinjau mencakup penghapusan kontainer.
   Pertahankan rilis sebelumnya atau working tree tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`. Verifikasi
   kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Start berikutnya
   secara biasa, termasuk pemulihan controller, akan memilih manifes yang sama. Muat ulang
   proyek mempertahankan entri rilis fisiknya.

Controller menyimpan ID terpilih dan SHA-256 manifes di SQLite. Owner
menjaga aplikasi tetap terisolasi (fenced) selama definisinya berubah. Jika owner kehilangan
acknowledgement saat pergantian berlangsung, periksa stack sebelum mengeluarkan perintah start
eksplisit untuk menyelesaikan operasi. Isi rilis yang berubah atau hilang akan memblokir peluncuran.

Sebelum menguji pemulihan crash controller, periksa bahwa
`execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan atau
memulai aplikasi akan membatalkan validitas sertifikat sebelumnya. Crash sebelum
sertifikat berikutnya membuat owner residen tetap melayani aplikasinya sementara
supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah crash
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, pastikan aplikasi yang terdampak telah berhenti dan jalankan perintah
start yang sama dengan ID rilis sebelumnya. Jika sumber awalnya adalah
working tree, gunakan `omnitron stack start <project> <stack> --working-tree`.
Pilihan ini memengaruhi restart berikutnya. Migrasi basis data, penulisan eksternal, dan
event yang masuk selama waktu henti memerlukan rencana kompatibilitas dan pemulihannya
sendiri. Rollback kode tidak memulihkan data tersebut.

Penyematan lokal memerlukan owner eksekusi independen yang terhubung di macOS atau Linux
serta digest executable Node yang tercatat saat build. Alokasi yang dimiliki oleh controller lain
mengambil rilisnya dari controller tersebut. Gateway lokal yang melayani direktori statis
working tree yang dapat berubah tidak dapat menggunakan pemilihan rilis ini. Aplikasi
yang bergantung pada skrip atau symlink di luar arsip harus mengemas dependensi tersebut
sebelum dapat disematkan.

### Mengubah aplikasi pada stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan penyalaan eksplisit yang sama ketika sebuah stack lokal menambahkan atau menghapus aplikasi. Stack pengembangan yang tidak di-pin menggunakan kontrak owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengiklankan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan admisi rilis di Console menampilkan registrasi yang dipertahankan mana yang akan dipensiunkan. Owner yang lebih lama melaporkan pembaruan owner yang diperlukan sebelum rilis terpilih berubah.

1. Pertahankan konfigurasi, rilis, dan rencana pemulihan data sebelumnya. Siapkan konfigurasi dan rilis baru, termasuk arsip produser yang lengkap untuk setiap aplikasi yang diimpor. Hash skrip dari worker bersama saja tidak mengunci (pin) SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris yang dipertahankannya mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` ketika basis data dan kontainer lainnya harus tetap berjalan.
3. Jalankan rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara tepat, membuang pemantau sumber (source watch) yang usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar graf target. Selanjutnya, owner menerima proses penyalaan berurutan sesuai dependensi seperti biasa. Log, artefak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis yang teramati dan status kesehatan setiap aplikasi. Setelah terjadi interupsi controller, periksa status owner yang sebenarnya dan coba ulang penyalaan yang dipilih secara eksplisit. Pemulihan dingin (cold recovery) membaca pilihan SQLite yang sama. Boot dan pelanjutan otomatis tidak pernah menghapus aplikasi yang dipertahankan secara sepihak.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan dibuat ulang dari artefak tersegel aslinya tersebut. Rencana yang usang, keluarnya proses yang belum terkonfirmasi, operasi yang belum selesai, atau penulisan durabel yang gagal akan memblokir transisi; hal tersebut tidak dianggap sebagai penghapusan yang berhasil.

Sebuah stack pengembangan terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama mempertahankan graf produser tersegelnya. Memisahkan stack campuran yang ada tetap memerlukan satu penghentian yang ditinjau atas semua aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian atau pemilihan sumber per aplikasi yang persisten secara publik, dan tidak membuat peralihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terpengaruh.

### Mode pengembangan dan rilis terpilih {#development-mode-and-a-selected-release}

Sebuah stack lokal dapat menjalankan working tree terdaftarnya atau rilis terpilih. Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak berarti bahwa kode yang berjalan berasal dari checkout tersebut. Periksa identitas rilis yang teramati dan titik masuk (entry point) setiap aplikasi. Server web statis yang dikemas tidak menjalankan Vite maupun menyediakan HMR; menyunting checkout tidak dapat memperbarui server tersebut.

Pilihan persisten saat ini berlaku untuk **seluruh stack**. `stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya dan memerlukan penghentian yang ditinjau atas stack tersebut. `project reread` mempertahankan rilis terpilih. Saat ini belum ada pengalihan per aplikasi yang durabel antara kode working-tree dan kode rilis. Jangan mengganti payload terpasang atau mendefinisikan ulang entri owner secara privat untuk menyimulasikannya: tindakan itu melewati proses seleksi dan dapat hilang saat pemulihan.

Transisi per aplikasi yang andal memerlukan pemilihan sumber terpersisten yang sama pada saat penyalaan, pembacaan ulang, dan diagnostik, bersama dengan transisi owner yang dibatasi pada aplikasi yang dipilih. Transisi tersebut harus mempertahankan identitas proses lainnya, bertahan dari interupsi controller, dan mempertahankan sumber sebelumnya untuk rollback. Sebelum kontrak tersebut diimplementasikan dan dikualifikasi, stack yang berisi layanan ilmiah bersama atau layanan produksi tidak boleh dialihkan ke mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Konsumer dapat mengunci (pin) satu aplikasi dari rilis produser yang dibangun secara independen. Rilis produser tersebut harus sudah ada di penyimpanan rilis controller. Dapatkan ID dan `manifestSha256` tepatnya dengan `omnitron --json release show <release-id>`; Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**. Catat kedua nilai tersebut dalam konfigurasi konsumer:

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

Bangun konsumer melalui perintah `omnitron release build` biasa. Perintah ini memeriksa gerbang produser, ukuran dan digest arsip, entri beku (frozen entry), sumber paket, dan target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias konsumer mengubah nama aplikasi dalam stack-nya; alias tersebut tidak membangun ulang arsip atau menggantikan SDK produser. Konsumer membawa byte manifes produser yang persis sama beserta arsipnya, sehingga tetap mandiri jika rilis produser yang berdiri sendiri nantinya dihapus dari penyimpanan. Impor bersarang mempertahankan setiap referensi produser dan hasil gerbang independennya.

Di **Releases → Artifacts**, bentangkan sumber aplikasi untuk melihat repositori dan commit produser, commit SDK, target, dan rantai manifesnya. Teks CLI dan JSON menampilkan asal per aplikasi yang sama. Kolom sumber tingkat atas konsumer tetap mendeskripsikan build-nya sendiri. Ini adalah input build yang tercatat; pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** yang terverifikasi. Siapkan dan pilih rilis konsumer seperti yang dijelaskan di atas. Executable Node, ABI, dan platform produser harus cocok dengan execution owner lokal, serta adaptor dan dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja default-nya adalah paket yang terpasang. `cwd` eksplisit dapat menunjuk data eksternal yang dapat diubah, tetapi tidak boleh memperkenalkan kembali kode runtime atau dependensi dari checkout pengembangan. Entri `releaseFrom` juga tidak dapat menimpa `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan watcher.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap produser. Detail prasyarat dan topologi tetap tidak diketahui hingga deklarasinya tersedia melalui siklus hidup aplikasi normal; impor yang tidak terselesaikan dilaporkan secara eksplisit. Saat mengganti rilis terpilih, pemeriksaan migrasi membandingkan paket produser aktual dengan berkas migrasi yang ada. Provenans sebelumnya yang hilang atau migrasi yang sudah diterapkan yang berubah akan memblokir pembaruan.

Deployment jarak jauh untuk aplikasi yang diimpor ditolak sebelum provisi atau perubahan registrasi dilakukan. Hal tersebut memerlukan deklarasi deployment yang ditangkap oleh produser dan remote owner yang kompatibel; impor lokal tidak memberikan kapabilitas tersebut. Owner lokal yang lebih lama dapat menjalankan paket terverifikasi sembari melaporkan tidak ada tanda terima peluncuran (launch receipt). Rilis terpilih dan berkas yang diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artefak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika layanan seperti gateway memerlukan berkas yang dikirimkan dalam artefak aplikasi. Misalnya, sebuah gateway dapat menyajikan direktori `dist/public` dari aplikasi yang di-pin bernama `web`:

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

Deklarasikan `web` di `apps`. Atur `enabled: false` ketika gateway menyajikan berkasnya dan stack tidak boleh menjalankan proses web. Pembangun rilis (release builder) menyertakan artefak yang dirujuk, memeriksa deklarasi mount, dan mencatat program migrasi apa pun yang dideklarasikan. Membangun rilis konsumer pertama tidak memerlukan stack yang berjalan atau instalasi konsumer yang sudah ada.

Sebelum menyalakan stack, siapkan dan pilih rilis konsumer. Omnitron memverifikasi payload terpasang dan memasang direktorinya secara read-only pada `target`. Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum artefaknya dipasang.

### Membaca asal aplikasi yang sedang dieksekusi {#read-the-executing-applications-origin}

Aplikasi yang dikemas dapat menggunakan titik masuk publik `@omnitron-dev/omnitron/runtime` untuk mengaitkan keluaran durabelnya dengan byte yang diterima untuk peluncurannya. Bootstrap Omnitron normal menyediakan `RUNTIME_CONTEXT` melalui injeksi dependensi Titan sebelum provider eager diinisialisasi. Hal ini tidak menambahkan dependensi pada Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terpasang, ikatan SDK, executable Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas produser dan konsumer bersama keluaran baru. |
| `unavailable` | Pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan provenans tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang cacat, payload yang berubah, atau runtime yang tidak cocok akan melemparkan `RuntimeOriginVerificationError`. Kegagalan ini tidak pernah menjadi konteks unavailable. Child bootstrap terverifikasi harus memuat modul terkompilasi dari instalasi yang diperiksa yang sama. Pengembangan working-tree mempertahankan jalur pemuatan biasanya.

Konteks terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256`, dan `observedAt`. Artefak yang diimpor mempertahankan rilis, manifes, arsip, commit proyek, dan commit SDK milik produser asli. Konsumer mencatat rilis terpilih dan alias aplikasi secara terpisah. Persiapan lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner yang kompatibel memverifikasi ikatan konsumer, CLI dan Console mengelompokkan aplikasinya di bawah rilis terpilih tersebut dan mempertahankan setiap produser asli dalam bukti yang dibentangkan. Oleh karena itu, produser yang berbeda dalam satu rilis konsumer tidak disalahartikan sebagai deployment yang bertentangan. Bukti konsumer yang hilang atau cacat tidak pernah menjadi pilihan yang terkonfirmasi; tanda terima peluncuran lama mempertahankan arti aslinya.
Impor jarak jauh tetap tunduk pada pembatasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload saat startup bukanlah tanda terima peluncuran dari process-owner atau verifikasi berkelanjutan terhadap memori yang sedang berjalan. Owner yang lebih lama dapat mengeksekusi aplikasi sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan kapabilitas owner yang tidak didukung.

Untuk skrip terkompilasi mandiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))` sebelum memulai pekerjaan. Ini memverifikasi entri skrip yang sebenarnya; variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah penggantinya. DTO browser dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa mengimpor API sistem berkas atau proses. Penguraian memvalidasi keenam kolom identitas; hal itu tidak meloloskan artefak atau membuktikan bahwa pemanggil memberikan metadata yang jujur.

Untuk pengumpul data, komit sesi ingesti dengan konteks ini sebelum membuka aliran eksternal, dan pertahankan identitas sesi tersebut melalui pemrosesan hilir. Jangan melabeli ulang baris historis atau pesan produser lain dengan runtime agregator saat ini. Biarkan bukti historis yang tidak ada tetap eksplisit.

### Mengemas rilis khusus proyek {#package-a-project-specific-release}

Gunakan titik masuk headless `@omnitron-dev/omnitron/release-archive` ketika sebuah proyek menambahkan manifes bertanda tangan atau artefak native miliknya sendiri. Isi direktori staging baru dengan berkas yang disetujui, lalu hasilkan hash sebelum menambahkan manifes Anda.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` menolak symlink. Penulis arsip (archive writer) juga mendukung tautan relatif internal untuk graf dependensi, mengurutkan entri, mempertahankan bit executable, dan menghapus stempel waktu sistem berkas. Pembuatan eksklusif melindungi rilis yang sudah ada ketika dua builder selesai pada waktu yang sama.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan commit berkas `pnpm-lock.yaml`-nya. Commit proyek yang dipilih
menentukan bagaimana controller memperoleh framework.

- **Registri paket.** Deklarasikan `@omnitron-dev/omnitron` di sebuah importer workspace.
  Controller menyelesaikan konfigurasi registri proyek, memeriksa arsip asli
  terhadap digest SHA-512 pada lockfile, memverifikasi commit sumber bersamanya,
  dan memeriksa berkas paket yang terpasang. Checkout Omnitron pendamping tidak
  diperlukan. Arsip harus berisi `gitHead` lengkap; paket lama tanpa bukti tersebut
  tidak dapat menetapkan commit framework-nya. Kredensial registri berada pada
  konfigurasi pengelola paket, bukan pada manifes rilis.
- **Arsip framework yang di-commit.** Sebuah workspace dapat menyematkan tarball
  framework lokal di Git. Sertakan commit sumber yang tepat dengan `--omni-commit <sha>`.
  Pembuat rilis membangun commit tersebut secara independen dari sumber yang dipilih,
  membandingkan isi paket dengan arsip, memeriksa digest SHA-512 pada lockfile-nya,
  dan memverifikasi berkas paket yang terpasang. Tidak ada penyedia hosting atau nama
  branch yang diwajibkan. Manifes yang ditulis oleh proyek pengguna tidak dapat
  membuktikan asal paket dengan sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace ke
  satu checkout Omnitron. Controller membangun paket-paket yang tertaut dari clone
  bersihnya. Mencampur paket framework tertaut dan paket dari registri akan menggagalkan build.

### Membaca hasil build {#read-the-build-result}

Manifes yang tersimpan berarti pengemasan telah selesai; itu tidak berarti rilis lolos
pemeriksaannya. CLI dan Console menafsirkan hasil gate dan artifak tercatat yang sama.
`release build` keluar dengan kode **0** hanya jika setiap pemeriksaan yang tercatat lolos
dan tidak ada artifak yang gagal, **1** untuk pemeriksaan atau artifak yang gagal, dan
**2** ketika pemeriksaan tidak ada atau belum selesai (termasuk `--skip-gates`, timeout,
dan pemeriksaan yang dihentikan paksa). Kegagalan diprioritaskan di atas pemeriksaan yang
belum selesai. Sinyal dan pengecualian build sebelumnya tetap mempertahankan kode keluar
bukan nol sebagaimana mestinya.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan gate atau
artifak yang spesifik, dan menyimpan ID rilis, manifes, log, serta hasil individualnya
untuk diagnosis. Pemeriksaan build yang berhasil tidak mengotorisasi deployment: admisi
tujuan, sumber, runtime, peran, dan siklus hidup tetap dijalankan saat memilih rilis.

### Memilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah dua hal yang terpisah. Omnitron menggunakan Git,
bukan API penyedia hosting, untuk memeriksa riwayat sumber. GitHub, GitLab, server privat,
mirror, dan repositori lokal menggunakan kontrak yang sama. Repositori paket resmi
adalah nilai bawaan yang disediakan oleh metadatanya, bukan persyaratan platform.

Simpan pengaturan bawaan proyek di samping release gate yang ada pada `package.json`
workspace:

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

`repository` memilih sumber SDK yang sebenarnya. `ref` bersifat opsional: `refs/heads/...`
lengkap mengharuskan commit yang tepat berada di branch tersebut; `refs/tags/...` lengkap
mengharuskannya cocok dengan tag tersebut. Menghilangkannya tidak berarti `main`.
Konfigurasi dibaca dari commit proyek yang dipilih. Pemilihan mengikuti satu urutan:
override build, `omnitron.framework` yang di-commit, lalu metadata repositori paket
framework yang terkunci. Paket lawas tanpa metadata repositori menggunakan repositori
yang dideklarasikan oleh paket builder. Pengembangan tertaut menggunakan checkout
tertautnya kecuali sumber eksplisit dipilih. Konfigurasi eksplisit yang tidak valid
akan gagal alih-alih memilih sumber lain secara diam-diam.

Override per-build yang disengaja menggantikan pilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau menyertakan override environment
yang tidak kosong memerlukan sesi administrator yang aktif dan niat audit yang persisten
sebelum build dimulai. Skrip sumber dan pengaturan environment untuk Git, pengelola paket,
atau interpreter dapat mengeksekusi kode sebagai pengguna OS milik controller. Audit mencatat
nama variabel environment, tidak pernah nilainya. Objek environment yang kosong tidak
dianggap sebagai override. Operator tetap dapat membangun proyek terdaftar menggunakan
pengaturan sumber yang di-commit dan environment controller yang ada. CLI lokal beroperasi
dengan akses pengguna OS pemanggil yang ada; validasi environment tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir browser dapat memvalidasi permintaan yang sama dengan fungsi murni
`parseFrameworkSource` dari `@omnitron-dev/omnitron/release-source`.
Fungsi ini mengembalikan kontrak `FrameworkSource` dan menolak field yang tidak dikenal,
ref yang ambigu, serta kredensial; fungsi ini tidak mengambil kode atau memberikan izin untuk membangun.

Dialog build Console menyediakan opsi yang sama di bawah **SDK source**. Build biasa
tidak memerlukan field tambahan. CLI dan Console melaporkan repositori, ref, dan commit
tepat yang dipilih dalam progres build. Override dicatat bersama permintaan build, dan
manifes yang dihasilkan menyimpan repositori yang terselesaikan, commit yang tepat, dan
ref apa pun yang diperlukan. Console menonaktifkan override tanpa akses administrator aktif
atau ketika controller yang lebih lama tidak melaporkan dukungan; controller tersebut
mempertahankan perilaku pemilihan sumber sebelumnya.
Kredensial harus tetap berada di SSH agent atau credential helper Git; URL yang berisi
kata sandi atau token HTTP ditolak sebelum permintaan dicatat.

Unduhan registri menggunakan konfigurasi, autentikasi, dan klien HTTP milik pnpm sendiri.
Workspace terpilih yang bersih menyediakan `pnpm-workspace.yaml` dan `.npmrc`; konfigurasi
pengguna menyediakan kredensial, termasuk perintah `tokenHelper` khusus pengguna.
Registri scope, TLS, dan opsi proxy mengikuti prioritas yang sama seperti frozen install.
Verifikasi unduhan tidak pernah mengeksekusi hook siklus hidup paket atau `.pnpmfile`.
Byte terkompresi asli harus cocok dengan SHA-512 yang di-commit sebelum isinya dapat
menetapkan identitas paket.

Jalankan controller di environment biasa tanpa pengalihan repositori/objek Git seperti
`GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak override ini karena dapat
mengubah repositori mana yang diperiksa. Eksekutor rilis mewarisi kunci environment sekitar.
Permintaan registri internal yang mengharuskan penghapusan suatu kunci ditolak sebelum
memulai worker; environment parsial tidak diperlakukan sebagai environment proses yang
terisolasi. Credential helper Git dan konfigurasi SSH tetap tersedia.

### Membangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal proyek yang terdaftar menyediakan commit yang dipilihnya; layanan
hosting proyek yang dapat dijangkau tidak diperlukan untuk meng-clone input lokal tersebut.
Gunakan repositori SDK lokal secara eksplisit ketika commit-nya hanya tersedia di mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder tetap membuat clone bersih, menjalankan frozen install dan gate yang dideklarasikan,
serta memverifikasi isi arsip. Dependensi yang telah disiapkan atau registri yang dapat
diakses tetap diperlukan; memilih Git lokal tidak membuat paket yang hilang menjadi tersedia.
Untuk build offline sepenuhnya, siapkan dependensi tersebut dan fixture gate apa pun terlebih dahulu.

Publikasi sumber adalah pengamatan terpisah pada waktu build. Repositori lokal dapat
menjadi input build yang valid tanpa dipublikasikan secara remote. Kegagalan jaringan
atau riwayat silsilah yang tidak tersedia berstatus **unverified**, bukan bukti bahwa
commit belum dipublikasikan. Branch pelacakan remote yang di-cache saja tidak membuktikan
publikasi. Kebijakan `release.requireOnRemote` milik stack menentukan apakah publikasi
remote yang terkonfirmasi diperlukan untuk deployment. Jika dihilangkan atau bernilai `false`,
publikasi bukan merupakan prasyarat; rilis tetap harus memenuhi setiap persyaratan lainnya.
Nilai `true` yang eksplisit tetap diberlakukan, termasuk untuk producer yang diimpor. Override
sumber tidak melewati gate, pemeriksaan checksum, atau kebijakan tersebut. Status-status ini
tidak pernah menunjukkan di mana aplikasi sedang berjalan. Penggunaan offline juga mengharuskan
sumber yang dipilih, dependensi, dan gate yang dideklarasikan tersedia di environment tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show`
mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI untuk
memeriksa versi npm dan digest integritas yang tercatat. Pada stack remote, rilis
registri memerlukan execution owner yang terverifikasi dan target Node yang kompatibel.
SDK aplikasinya tetap merupakan graf terkemas yang persis seperti yang diidentifikasi oleh
producer; SDK tersebut tidak harus memiliki commit SDK yang sama dengan owner. Pembaruan
backend saja dapat membiarkan owner yang lebih lama tetap memegang kendali atas aplikasi.

Admisi rilis memperoleh bukti native melalui kredensial SSH terdaftar, verifikasi host,
dan endpoint privat Netron yang sama dengan instalasi. Admisi ini tidak menyimpulkan
kompatibilitas dari versi daemon publik atau menuntut agar aplikasi menggunakan SDK
controller. Probe remote managed-owner saat ini mendukung instalasi systemd Linux;
instalasi lokal memverifikasi resident owner dan executable native pada host lokal.
Owner atau izin controller yang berubah membatalkan bukti tersebut. Owner yang tidak
tersedia, target yang tidak lengkap, atau daemon yang terkopel menghasilkan penolakan
sebelum migrasi atau restart aplikasi apa pun. Perbaiki kondisi yang disebutkan dan ulangi
pemeriksaan rilis; mengubah stempel build tidak menetapkan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi build. Untuk sumber tertaut,
`--omni-commit` memilih suatu revisi. Untuk paket registri, opsi ini memeriksa commit
tepat yang sudah disematkan oleh arsipnya.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` menyertakan bundel statis untuk environment gateway stack tersebut.
Deployment mempertahankan direktori build yang di-mount oleh gateway yang sedang berjalan
maupun yang berhenti, termasuk gateway yang lebih lama yang me-mount build secara langsung.
Tautan `current-<project>-<stack>` yang hilang tidak mengidentifikasi build lain: mount
aslinya tetap terlindungi dari pembersihan retensi. Tab browser yang sudah terbuka tetap
memiliki akses ke aset ber-hash kontennya saat build yang lebih baru dipublikasikan.

`--keep-source` mempertahankan clone build setelah berhasil. `--skip-gates` mencatat
gate sebagai tidak dijalankan; ini tidak menghasilkan rilis terverifikasi yang cocok untuk
stack yang memerlukan gate tersebut.

Untuk menjalankan pemeriksaan yang ada di workspace sebagai release gate, deklarasikan nama
skripnya di `package.json` workspace. Misalnya, tetapkan
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` jika kedua skrip tersebut
ada. Masing-masing dijalankan melalui `pnpm run` secara berurutan. Skrip yang gagal atau
terhenti akan membuat setiap gate berikutnya ditandai `not-run`. Gunakan satu definisi gate
per workspace. Proyek yang menyertakan daftar ini sekaligus `scripts/gates.mjs` akan gagal validasi.

Baca hasil gate dan daftar artifak sebelum deployment. Manifes menjelaskan apa yang
dibangun; jejak audit daemon menjelaskan rilis mana yang diambil oleh suatu stack.

## Memahami apa yang dibangun dan apa yang sedang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Sebuah rilis adalah build tersimpan yang dapat di-deploy ke beberapa stack; membangun atau mengunduhnya tidak menjalankan aplikasi apa pun. Pisahkan pengamatan berikut ini:

| Bukti | Apa yang dibuktikannya |
| --- | --- |
| Manifes rilis | Commit sumber, gate build, dan artifak yang dipaketkan |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment terakhir yang tercatat | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat saat waktu build; build baru menanyakan origin yang dideklarasikan |

Di Console, pilih proyek dan buka **Releases**. **Deployment state** mencantumkan daftar stack, penempatan, jumlah aplikasi yang berjalan/dikonfigurasi, dan deployment terakhir yang tercatat. Tampilan yang sama muncul di detail rilis dan stack. Tautan stack dan rilis menghubungkan tampilan-tampilan tersebut. Daftar artifak menghitung penyimpanan pada controller, dalam filter proyek yang dipilih. Itu bukan jumlah deployment aktif. **High host load** mencatat rata-rata beban lima menit host build yang melebihi jumlah core CPU-nya saat pemeriksaan selesai; hasil gate tetap terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6` menggambarkan dua stack yang dikonfigurasi dengan hanya stack remote yang berjalan. Rilis historis di samping `test` tidak membuktikan bahwa proses-proses tersebut masih menggunakan build itu setelah pembaruan berikutnya. Owner yang diperbarui melaporkan tanda terima peluncuran (*launch receipt*) yang terverifikasi: ID rilis, SHA-256 manifes asli, SHA-256 artifak, ID peluncuran, dan waktu verifikasi ikut disertakan bersama setiap pengamatan proses. Console menampilkan **Launch release verified** hanya ketika setiap aplikasi berjalan yang diamati memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang, owner lama, manifes yang berkonflik, dan rilis campuran tetap ditampilkan secara eksplisit. Tanda terima mengidentifikasi artifak yang diterima saat peluncuran; tanda terima tidak terus-menerus memeriksa kode yang sudah dimuat ke memori. Jangan pernah menyimpulkan identitas peluncuran dari catatan audit terakhir, nama direktori, atau penanda cache build. Node yang tidak dapat dijangkau atau permintaan inventaris yang gagal tetap berstatus tidak diketahui, bukan berhenti atau kosong. Tanda terima peluncuran memercayai node, owner prosesnya, dan sistem file lokal; tanda terima tersebut bukanlah atestasi remote yang ditandatangani untuk melawan host yang disusupi atau proses lain dengan hak istimewa pengguna OS yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara independen dari `launchId` pada tanda terimanya. Pembaca bersama mewajibkan keduanya cocok saat owner menyertakan generation. Hal ini mencakup thread worker, pool proses, dan aplikasi khusus worker yang tidak memiliki satu PID utama; `pid: null` tidak berarti aplikasi semacam itu berhenti. Penggantian child membatalkan tanda terima saat ini. Untuk aplikasi yang terinstal, penggantian otomatis mengulang verifikasi executable asli dan lingkungan loader sebelum melakukan spawn. Setelah keanggotaan stabil, owner memeriksa ulang rilis yang terinstal dan hanya mengonfirmasi child supervisor dan worker pool yang aktif dan persis teramati selama pemeriksaan tersebut. File yang berubah, penerimaan yang gagal, worker yang hilang, atau penghentian bersamaan membuat alasannya tetap dinyatakan secara eksplisit sebagai **unreported**. Daur ulang worker yang normal dengan demikian dapat memperoleh kembali tanda terima terverifikasi tanpa memulai ulang seluruh aplikasi. Pengubahan ukuran yang selesai sebagian dapat mengonfirmasi anggota yang sebenarnya; kesiapan (*readiness*) dan jumlah worker yang diminta tetap menjadi pengamatan yang terpisah.

Generation yang kedaluwarsa atau cacat tidak dapat diselamatkan oleh PID positif. Owner yang lebih lama tanpa generation tetap menggunakan pembacaan berbasis PID; aplikasi tanpa PID utama tetap berstatus **unreported** sampai owner yang diperbarui dapat mengamati peluncurannya. Pembaruan backend saja tidak dapat menciptakan bukti yang hilang ini. Untuk stack terdistribusi, setiap replika fisik membawa generation dan tanda terimanya sendiri; baris agregat tidak pernah menggantikan replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah baca-saja ini menggunakan model yang sama dengan Console. Kode keluar `0` berarti pengamatan yang tersedia menyelesaikan laporan; `2` berarti bukti tidak lengkap, termasuk rilis saat ini yang belum dilaporkan atau riwayat/inventaris yang tidak tersedia; `1` berarti kegagalan perintah. JSON memisahkan `inventory`, `history`, dan `runningRelease` per stack. JSON `list` dan `show` yang lebih lama mempertahankan `deployedOn` demi kompatibilitas dan mengidentifikasi artinya dengan `deploymentEvidence: "audit-history"`.

Ketika bukti peluncuran tidak ada atau suatu instalasi mungkin telah berubah, gunakan **Inspect installed files** pada baris Deployment state milik stack, atau `--inspect-installed` di CLI. Ini adalah operasi baca-saja eksplisit yang tersedia bagi viewer; operasi ini tidak pernah berjalan selama polling status dan tidak pernah memulai ulang aplikasi. Node mengikat pembacaannya ke pengamatan owner terbaru atas proses, waktu mulai, dan titik masuk, lalu menghitung hash arsip yang disimpan dan bootstrap saat ini. Controller mencocokkan SHA-256 arsip **dan jumlah byte** terhadap setiap manifes proyek yang cocok.

Hasilnya memisahkan rilis dasar yang disimpan dari modifikasi yang terinstal. Bootstrap yang berubah atau build framework yang dilaporkan berbeda berstatus **modified**. Artifak yang digunakan kembali dapat cocok dengan beberapa rilis: semua kandidat tetap terlihat sebagai ambigu. Bootstrap yang cocok hanyalah pemeriksaan instalasi sebagian; file lain dan memori yang dimuat belum terbukti. Pengamatan disk tidak pernah membuat tanda terima peluncuran. Arsip yang hilang, backend node yang tidak didukung, stempel build yang tidak tersedia, kesalahan katalog, dan perubahan selama inspeksi tetap dilaporkan secara eksplisit, alih-alih menjadi kecocokan palsu. JSON menambahkan koleksi `installed` terpisah tanpa mengubah `runningRelease`; modifikasi, ambiguitas, atau inspeksi yang tidak lengkap juga keluar dengan kode `2`.

Inspeksi bersifat terbatas: satu pemindaian per node, maksimal 32 handle aplikasi, delapan arsip per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node. Subproses arsip memiliki batas waktu sepuluh detik dan output yang dibatasi; pekerjaan disk node memiliki batas waktu 45 detik. Sebuah stack memeriksa maksimal 16 node dengan empat permintaan serentak dan melaporkan setiap node yang dikecualikan karena anggaran waktu. Instalasi yang lebih besar atau sumber yang hilang memerlukan investigasi integritas terpisah. Tidak ada jalur file, variabel lingkungan, atau isi arsip yang diterima dari viewer.

Label netral **History: test** berarti deployment yang tercatat. **Git: publication recorded** berarti manifes mencatat hasil publikasi sumber yang positif. **Git: unpublished source** berarti manifes mencatat hasil negatif, termasuk sumber yang secara eksplisit bersifat lokal. **Git: unverified** berarti builder tidak dapat memastikan publikasi. Label-label ini menjelaskan bukti sumber, bukan eksekusi di localhost, status unggahan penyimpanan artifak, atau ketersediaan server Git saat ini.

Build baru menanyakan branch dan tag saat ini dari origin yang dideklarasikan. Ref remote yang di-cache saja tidak dapat memastikan publikasi. Manifes yang lebih lama mempertahankan pengamatan pelacakan remote (*remote-tracking*) yang lebih lemah yang dibuat oleh builder-nya; memperbarui Console tidak memperkuat atau menulis ulang tanda terima tersebut. Bangun ulang untuk mendapatkan pengamatan baru. Kebijakan stack `requireOnRemote` yang ada tetap mengevaluasi hasil yang tercatat sehingga pembaruan tidak secara diam-diam membatalkan rilis yang disematkan atau rollback.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment menggabungkan namespace tersebut ke proyek/stack kanonik dan memilih catatan terbaru. Catatan yang berkonflik atau stempel waktu yang tidak valid tetap menjadi ketidakpastian yang eksplisit; tidak diperlukan pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk browser mengekspor `readReleaseDeploymentState`, `stackDeploymentHistory`, dan `readSourcePublication` untuk klien lain. Titik masuk ini menyusun API stack dan audit yang ada tanpa melakukan provisioning, memulai, menghentikan, atau men-deploy apa pun.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` untuk menginstal atau memperbarui hook pnpm terkelola. Override relatif `file:` dan `link:` di-resolve dari workspace konsumen dalam profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang dipublikasikan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal. Bundel ini menanyakan override efektif kepada pnpm, memvalidasi nama paket setiap arsip, serta mencatat versi dan SHA-256-nya di `BUNDLE.json`. Tujuan akan menginstal byte yang sama persis. Arsip yang hilang atau arsip di luar workspace sumbernya akan menggagalkan build alih-alih secara diam-diam memilih paket yang dipublikasikan. Salinan diverifikasi ulang sebelum bundel selesai; mengubah arsip selama pengemasan akan menggagalkan build. Isi arsip, konfigurasi resolusi, dan lockfile juga berpartisipasi dalam cache build aplikasi, termasuk penggantian dengan versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama seperti konsumen transitif. Override versi registry juga dipertahankan. Biner khusus platform diinstal di tujuan; pohon `node_modules` macOS tidak pernah disalin ke Linux. Setelah memublikasikan dependensi ke npm, perbarui versi dan lockfile-nya, hapus override arsip lokalnya, dan verifikasi instalasi bersih sebelum deployment.

### Memverifikasi dependensi dari registry {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis dengan SHA-512 yang disimpan oleh penerbit. Unggahan yang diterima, tag distribusi, dan tarball yang dapat diunduh dapat menjadi terlihat pada waktu yang berbeda. Unduh berdasarkan nama paket dan versi persis dari cache baru untuk menggunakan indeks yang sama seperti saat instalasi. Jika pembacaan ini mengembalikan `ETARGET` setelah npm menerima unggahan, simpan tanda terima asli dan coba ulang pembacaan saat indeks registry diperbarui.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registry maupun tanda terima persiapan. Setelah seluruh batch cocok, perbarui manifes dan lockfile secara bersamaan. Batasi pengecualian usia rilis minimum apa pun hanya pada versi paket yang persis dan terverifikasi. Jalankan dua build dari checkout bersih yang terpisah dengan executable Node, versi pnpm, dan target yang sama. Bandingkan runtime, arsip aplikasi, dan aset statis, lalu uji penerimaan arsip yang dihasilkan terhadap runtime target. Pendaftaran rilis aktif tetap merujuk pada digest aslinya.

### Mengikuti transfer remote {#following-a-remote-transfer}

Buka **Deployments** di workspace proyek atau jalankan `omnitron --json stack progress <project> [stack]`. Setiap permulaan stack remote menetapkan satu ID operasi untuk provisioning dan pengiriman di seluruh node-nya. Perluas **Transfer details** untuk menyalin ID tersebut, stempel waktu, atau rilis yang dipilih. Dua stack yang berbagi host dan nama aplikasi memiliki pengamatan yang terpisah. Laporan terbaru untuk setiap stack, node, dan aplikasi disimpan di memori controller. Controller versi sebelumnya mungkin menyuplai laporan tanpa identitas workspace. Console menyimpannya di balik kontrol eksplisit. Gunakan **Audit** untuk permulaan yang tercatat dan **Releases** untuk bukti mengenai artifak mana yang dimuat oleh suatu proses.

## Memvalidasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron saudara (*sibling*). Builder rilis mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang disematkan. Perkakas aplikasi dapat menggunakan validasi yang sama melalui titik masuk `@omnitron-dev/omnitron/source-layout` yang khusus Node:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planner menolak beberapa root sumber eksternal, target non-workspace, dan tata letak yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa bahwa tautan yang terinstal dan manifes paket ada. Dependensi yang dipublikasikan tidak memerlukan tata letak checkout saudara. Jangan mengganti validasi ini dengan jumlah tautan yang diizinkan: menambahkan modul framework tidak mengubah apakah suatu tata letak dapat direproduksi.

## Verifikasi sistem yang di-deploy {#verify-the-deployed-system}

Atestasi mencatat hasil pengukuran probe terhadap sebuah rilis pada stack tertentu.
Keberhasilan build saja tidak membuktikan bahwa aplikasi yang di-deploy berfungsi dengan baik.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` menyiapkan probe milik rilis itu sendiri pada node stack dan menjalankannya
di bawah lease deployment miliknya. Proyek menyediakan implementasi probe-nya.
Daemon mencatat hasilnya beserta asal-usul sumber probe tersebut.

Sebagai gantinya, untuk mengirimkan hasil yang sudah dikumpulkan:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan salah satu mode input: `--on-node` atau `--from`. Daemon memeriksa kebaruan
atestasi terhadap riwayat deployment. Kegagalan probe yang tercatat tetap menjadi
kegagalan; menyimpan hasilnya tidak mengubahnya menjadi gate yang lolos.

## Memindahkan rilis antar-mesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` di konfigurasi daemon dan simpan kredensialnya
di vault. Perintah transfer menggunakan penyimpanan artefak:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operasi pull memeriksa rilis yang diterima sebelum membuatnya tersedia secara lokal.
`--root <dir>` mengubah direktori akar rilis lokal. `push --repair` menulis ulang objek
ketika penyimpanan ditemukan rusak; ini adalah operasi perbaikan eksplisit.

### S3 privat pada node build {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder di berbagai mesin yang berbeda. Gunakan endpoint HTTPS-nya ketika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang terikat pada loopback, konfigurasikan builder di host penyimpanan dengan endpoint lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama dalam konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket penerusan privat untuk setiap transfer. CLI, pekerjaan build, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan penerusan lokal ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya hanya ke tujuan tersebut. Biarkan sesi shell, penerusan agen, PTY, dan penerusan jarak jauh tetap dinonaktifkan. Kunci privat terenkripsi dapat merujuk ke entri vault di `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui registrasi node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi cakupan writer ke objek proyeknya dan berikan reader hanya akses yang diperlukan untuk mengambil rilis yang terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang terkonfigurasi. Inspeksi ini membaca konfigurasi. Konfirmasikan pengiriman aktual dengan menerbitkan rilis yang sudah diperiksa, melakukan pull di host lain, dan membandingkan indeks SHA-256. Rute SSH yang tertutup akan membatalkan transfer. Mengulang operasi akan memeriksa indeks S3. Endpoint loopback pada mesin yang berbeda merujuk ke layanan yang terpisah kecuali rutenya dikonfigurasi. Tingkatkan versi semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk penyimpanan bersama, terbitkan kredensial writer independen untuk prefiks setiap proyek dan kredensial baca-saja untuk konsumennya. Berikan writer izin PUT bersyarat dan GET pada objek proyek mereka. Simpan identitas administratif di host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Reader harus gagal menulis, builder harus gagal menulis ke prefiks proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah melakukan pull di setiap host yang berpartisipasi serta setelah transfer yang terputus.

Akun OpenSSH khusus penerusan dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan penerusan soket Unix dan penerusan balik, penerusan agen, X11, serta alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan pastikan kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan `sshd -T -C` yang berlaku serta uji tujuan yang diizinkan dan yang ditolak. Simpan kredensial SSH dan kredensial S3 di vault node masing-masing.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan bersyarat. Citra MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan dalam buletin keamanan vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Buletin keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Mempertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, prune melaporkan apa yang akan dihapusnya. Pemangkasan yang diterapkan
melindungi rilis yang disebutkan oleh catatan deployment terbaru. Jika riwayat tersebut tidak tersedia
atau rilis yang tercatat tidak memiliki identitas, pemangkasan normal yang diterapkan akan menolak berjalan.
Perlindungan ini tidak membuktikan identitas proses saat ini; pertahankan artefak pemulihan
secara eksplisit dan selidiki deployment di luar jalur sebelum melakukan penghapusan.

Mempertahankan artefak hanyalah satu bagian dari pemulihan. Aplikasi sebelumnya
harus tetap kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

## Integrasi alat proyek {#project-tool-integration}

Probe khusus aplikasi dan alat akun berada di repositori aplikasi.
Omnitron menyediakan transport node, koordinasi deployment, dan alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace
berasal dari nama proyek yang terdaftar, diubah menjadi huruf kapital dengan tanda baca diganti
garis bawah. Nilainya menggunakan prefiks kontainer aktual milik stack. Oleh karena itu,
proyek bernama `sample` menerima `SAMPLE_PG_CONTAINER`, meskipun kontainernya
menggunakan prefiks kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi tempat pengujian integrasi
tanpa menjadikan identitasnya bagian dari framework.

Alat TypeScript di sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini adalah titik masuk server/CLI: jauhkan dari bundle browser dan biarkan
daemon menyimpan kredensial transport di vault-nya. CLI reguler dan pipeline Console
tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah menyiapkan build. Untuk mengetahui apakah
Pipeline tersebut juga mengaktifkan aplikasi yang dimaksud, periksa target yang tersimpan dan tanda terima
eksekusi secara terpisah. Fungsi pembantu di
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat, tanpa percobaan ulang, atau dependensi. Target mengikat proyek, stack, ID node, commit operator, revisi, dan digest artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang ditinjau? | `matchesDeploymentRequest` membandingkan ID run dan Pipeline, revisi definisi yang diharapkan, target, serta digest tinjauan opsional. Run berparameter tidak dapat memenuhi syarat. |
| Apakah aktivasi dilaporkan? | `deploymentConfirmed` mewajibkan keberhasilan pada run dan satu langkah Xec tersebut, kode keluar nol, serta baris JSON terakhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan tercakup.
Fungsi ini menolak baris yang tidak terkait dari pengontrol lama yang mengabaikan cakupan.
Rute yang tersimpan tidak memberikan otoritas apa pun. Untuk status proses saat ini, ikuti
[rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Mem-build commit proyek dan runtime yang disematkan |
| `omnitron release list` | Menampilkan daftar artefak pengontrol dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Mengamati penempatan stack, status proses, dan riwayat deployment terpisah |
| `omnitron release show <id>` | Memeriksa commit, gate, dan artefak |
| `omnitron release attest <id>` | Mencatat hasil probe untuk sebuah stack |
| `omnitron release push <id>` | Mengunggah ke penyimpanan artefak yang terkonfigurasi |
| `omnitron release pull <id>` | Mengambil dan memverifikasi rilis yang tersimpan |
| `omnitron release prune` | Mempratinjau atau menerapkan retensi |

Gunakan `--help` pada perintah untuk melihat kumpulan opsi lengkapnya.

## Menyiapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi paket dan digest artefak. Menginstal ulang suatu versi paket tidak menghapus direktori yang sedang berjalan saat ini. Transfer, validasi arsip, atau pemeriksaan target yang gagal membiarkan berkas aplikasi yang ada tetap berada di tempatnya. Rilis terverifikasi tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan lawas eksplisit memiliki pemeriksaan instalasi dan mesin yang terpisah; jalur ini bukan cadangan untuk rilis terverifikasi yang ditolak.

Tanda terima instalasi mencatat SDK dan payload aplikasi yang tidak berubah, identitas produsen dan konsumen, target eksekusi yang tepat, serta pengikatan pemilik fisik. Penggunaan ulang tanda terima milik pemilik lain ditolak meskipun byte SDK-nya cocok. Persiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat secara diam-diam mengubahnya menjadi aplikasi pengembangan.

Untuk setiap node, semua artefak yang dipilih harus berhasil diinstal dan dimigrasikan sebelum menerbitkan definisi boot baru. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi yang berhasil sebelumnya mungkin sudah di-commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel ke belakang dan cadangan basis data yang terverifikasi.

Penerbitan mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis kontrak peningkatan host eksplisit sambil tetap mempertahankan hook-nya, dan menulis berkas boot privat melalui penggantian berkas atomik. Snapshot registrasi privat pada node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan penerbitan/registrasi. Penerbitan multi-berkas dapat terhenti di tengah jalan; preflight peningkatan host menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi itu sendiri tidak membuktikan bahwa proses yang sedang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Membangun lebih awal dari checkout yang sedang berjalan {#published-source}

Misalkan sebuah checkout terdaftar yang bersih perlu tetap berada di revisi A sementara branch yang diterbitkannya sudah siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, letakkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek ini menerima tepat tiga field.

| Field | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Branch yang sedang di-checkout, ref branch lokalnya, dan HEAD harus sesuai. |
| `commit` | SHA lengkap dari B, sebuah commit berbeda yang merupakan turunan dari A. Ref pelacakan remote lokal dan branch yang diumumkan oleh remote harus sama-sama menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Penerbit membangun snapshot bersih dari ref pelacakan yang terverifikasi, membiarkan checkout terdaftar dan dependensinya tetap di tempat. Perubahan pada salah satu revisi atau remote sebelum pengiriman akan memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan branch di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang telah dikirim benar-benar berjalan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti branch lokal. Untuk serah terima backend, verifikasi secara terpisah setiap [tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Melakukan staging gateway saat situs lama melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta staging selama pengiriman Files **pertama**. Dari checkout controller yang sudah dibangun dengan kebijakan aplikasi yang telah ditinjau, berhenti pada tahap persiapan untuk memeriksa hasilnya sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Persiapan memverifikasi pohon kandidat saat situs asli tetap aktif. Persiapan yang sudah ada mempertahankan input aslinya. Saat aktivasi, transisi `preserve` memeriksa infrastruktur yang sedang berjalan serta pohon sumber dan target yang telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang sudah ada, kedua peer harus mendukung `--stage-gateway-lua`. Sertakan opsi ini bersama `--stage-direct-gateway` pada persiapan pertama. Hanya satu berkas reguler `lua/<name>.lua` dengan mode `0644` yang boleh berubah di dalam pohon yang di-mount. Direktori tersebut harus tetap di-mount sebagai read-only di dalam kontainer gateway yang sama.

Selama penghentian yang dipertahankan, penerima memverifikasi byte yang di-mount, menguji konfigurasi, dan mengizinkan satu kali muat ulang setelah validasi. Penerima harus mengamati worker pengganti yang stabil di bawah master yang sama. Jika balasan hilang atau worker menyimpang, simpan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi operasi tersebut sebelum melakukan tindakan lain. Jangan ulangi muat ulang.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik yang tidak dapat diubah. Pilih satu ID node atau `--local` dan berikan `--request` beserta pemilik dan inventaris sumber yang disematkan. Tanda terima melaporkan berkas yang ditambahkan dan yang digunakan ulang. Hal ini dapat menjaga chunk ber-hash lama tetap tersedia bagi browser saat terjadi peralihan.

Protokol deployment menggunakan tiga perintah penerima tersembunyi. `omnitron fleet stage-static` memverifikasi pohon yang diunggah, `omnitron fleet select-static` memeriksa atau mengalihkan pemilih langsung, dan `omnitron fleet gateway-operation` menangani penerbitan yang disetujui. Jalankan alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat [panduan peningkatan host](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md).

### Memverifikasi startup daemon berikutnya {#verify-daemon-startup}

Sebelum peningkatan daemon yang terkontrol, Omnitron membandingkan inventaris yang sedang melayani dengan konfigurasi yang akan dimuat oleh daemon baru dari disk. Aplikasi yang hilang atau jalur rilis yang usang akan menggagalkan preflight sebelum daemon dihentikan. Executable Node aktual dari daemon yang di-fork diambil dan digunakan kembali untuk restart terkontrol, tanpa mengubah tautan Node global host. Peningkatan systemd mempertahankan pengikatan runtime unit yang diambil. Pemeriksaan kesehatan khusus aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime menggunakan Node 22.23.4 secara default. Runtime yang sudah ada tidak diganti secara global oleh sebuah deployment. Periksa kompatibilitas mesin aplikasi dan gunakan konfigurasi runtime atau supervisor dengan cakupan eksplisit saat meningkatkan host yang menjalankan perangkat lunak lain.
