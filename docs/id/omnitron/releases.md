---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artifak, lakukan atestasi pada stack, dan simpan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "5ddac7f63569c6ef"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan proses pembangunan artifak dari proses deployment-nya. Sebuah rilis mencatat **commit proyek** dan **commit Omnitron** yang digunakan untuk membangun aplikasinya. Proses build berjalan di dalam clone yang bersih dan menyimpan gate, artifak, serta manifesnya.

## Pengembangan SDK lokal dan deployment registry {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registry](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan build runner sebuah reader terpisah. Verifikasi bahwa versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang tepat dalam katalog pnpm Anda beserta lockfile registry yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan sebuah hook pnpm kecil untuk repositori consumer. Commit hook tersebut dan lockfile-nya yang telah diperbarui. Hentikan aplikasi working-tree sebelum mengalihkan dependensi yang terpasang. Dari workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah tersebut membangun paket-paket yang dipilih dan memverifikasi resolusi fisiknya di seluruh importer workspace. Sebuah profil privat di bawah `.omnitron/dev-sdk` menyediakan override lokal dan kunci pnpm untuk instalasi normal, perintah pengujian, serta IDE. Biarkan perintah ini tetap berjalan saat Anda mengedit platform. Perintah ini memantau perubahan sumber, menunggu build yang berhasil, lalu menyegarkan aplikasi online yang terdampak yang kebijakan watch-nya diaktifkan di stack lokal bernama tersebut. Frontend Vite dapat menyajikan modul hasil build dari paket yang dipilih melalui jalur HMR normalnya. Hilangkan `--stack` untuk menangani muat ulang aplikasi secara mandiri. Gunakan `--no-watch` untuk memasang profil secara terpisah. Lanjutkan dengan `omnitron sdk dev --stack dev`. Pilihan yang tersimpan tetap bertahan, tetapi watcher adalah proses foreground: proses tersebut berhenti ketika perintah itu keluar.

Mengubah pilihan terlebih dahulu akan menyimpan instalasi dependensi dan output build saat ini di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari pencadangan basis data aplikasi: fitur ini memungkinkan `sdk recover` memulihkan byte SDK sebelumnya secara persis tanpa build ulang atau resolusi dependensi ulang. Tempatkan cache pada volume pengembangan dengan ruang yang cukup untuk jumlah byte tersimpan yang dilaporkan. Build ulang one-shot eksplisit atau start yang telah ditinjau juga menyimpan salinan pemulihan ketika pilihan sudah aktif. Cache hit Turbo tetap dapat mengganti berkas di direktori output.

Untuk pohon `node_modules` berukuran `8 MiB` atau lebih, snapshot pemulihan dev dan registry menggunakan **format image pemulihan SDK 1** — dua berkas privat (`data` sebagai stream berurutan dan `index` yang mencatat digest SHA-256 per halaman, digest berkas, mode, stempel waktu, direktori, dan symlink). Memulihkan snapshot format-1 memerlukan CLI yang mendukung format image 1 (snapshot direktori sebelumnya tetap dapat dibaca). `omnitron sdk dev --prepared` membaca instalasi aktif dan image pemulihan secara bersamaan, dan `preflightRuntimeRegistrySdks` memeriksa status Git di awal, memverifikasi hingga dua root SDK secara bersamaan, serta membagikan bukti arsip yang diparsing secara deterministik (`archiveScope`) ke seluruh reader.

Mulai Omnitron 0.4.13, setiap baris progres SDK menyebutkan fase berikutnya dan memberikan durasi fase yang telah selesai beserta total waktu yang telah berlalu. Inventarisasi mengukur berkas yang dipilih. Retensi menyalinnya dan memeriksa hasil salinannya. Verifikasi memeriksa ulang berkas asli dan menyimpan bukti pemulihan. Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan berkas, pemeriksaan input, hashing tanda terima, verifikasi arsip, dan penyalinan independen berjalan dengan konkurensi terbatas (penyalinan paralel pohon saudara lintas jalur bersama, hashing worker-thread yang dapat dibatalkan untuk pohon non-trivial, dan anggaran deskriptor berkas bersama selama verifikasi arsip framework yang terpasang). Baris progres melaporkan berkas reguler yang selesai, tautan simbolik, dan MiB logis paling banyak sekali setiap 2 detik selama `retain` dan sekali pada `verify` (mencakup byte logis termasuk kandidat cache yang dibuang dan berkas yang di-clone, bukan penggunaan disk fisik). Bukti mencatat konten, mode, dan tautan simbolik dalam urutan deterministik. Jika penyalinan gagal, semua penulis aktif selesai sebelum direktori staging privat dihapus. Pemulihan menolak suntingan asing atau penulisan yang terputus yang kepemilikannya tidak dapat dipastikan. Hentikan consumer sumber sebelum pemulihan; batas waktu bukanlah bukti bahwa penulis lama telah berhenti.

Untuk stack working-tree yang dihentikan secara sengaja, pastikan terlebih dahulu bahwa penghentian terakhirnya mempertahankan infrastruktur. Dapatkan tinjauan start baru pada status terhenti tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu kali start untuk penghentian tersebut. Generasi aplikasi terkonfirmasi pertama menetapkan tanda terima SDK. Jika balasannya hilang, periksa status yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola HMR-nya sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk satu kali start yang ditinjau.

`omnitron --json sdk status` melaporkan origin aktif dan jumlah impor yang terverifikasi. Tambahkan `--explain` untuk diagnostik offline yang membandingkan metadata registry lokal, revisi/pohon checkout, lockfile/input, versi SDK yang terselesaikan, dan `previous.identity` (mengidentifikasi tanda terima macOS lama sebagai `device-changed-without-uuid` — tanda terima macOS baru mengikat UUID volume APFS + inode sehingga mount ulang tetap dapat diverifikasi, dan `verifyPreparedRegistryInputs` mendukung migrasi dari tanda terima nomor perangkat lama) tanpa menghubungi execution owner (`admission: "not-checked"`). Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada terhadap generasi owner saat ini, termasuk rantai pembaruan runtime `local-sync` yang diterima dan diverifikasi melalui baseline `registrySdk` hanya-baca yang dicatat selama persiapan runtime lokal yang ditinjau (yang menyelesaikan batas `registeredPath` tertaut ke `root` fisiknya dan tidak pernah memodifikasi tanda terima instalasi atau mengotorisasi pemilihan/pemulihan SDK). Untuk mengonfirmasi satu peluncuran `preserve` baru (atau perubahan yang terbatas pada `staticCheckoutFiles` yang dideklarasikan) pada registry SDK yang diterima dan tidak berubah tanpa menyentuh stack lain, jalankan `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]` (atau `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`). Revisi repositori consumer di `sdk reattest` dan transisi SDK menerima ID objek Git huruf kecil lengkap dalam **SHA-1 (40 heksadesimal)** atau **SHA-256 (64 heksadesimal)** yang cocok dengan `--show-object-format=storage` — hash singkat dan tag ditolak, kedua checkout dalam transisi atau tinjauan statis harus menggunakan format objek consumer yang sama, dan revisi framework/runtime (`--omni-commit`, `--reader-commit`, `framework`) tetap berupa SHA-1 40 karakter. Saat memeriksa proyek lokal sejawat yang menyematkan pnpm berbeda selama `sdk registry --prepare/--check/--review`, tetapkan `OMNITRON_SDK_INSPECTION_PNPM` ke jalur executable pnpm absolut. Pada transisi registry cakupan **pertama** (`omnitron sdk registry --previous-registry-artifacts --stack <name>` dengan `--prepare` atau `--prepared --start-stopped` dan tanpa tanda terima peluncuran SDK sebelumnya), planner dapat menyimpan satu patch `@omnitron-dev/prism@<semver>` yang di-commit persis di bawah `patches/<name>.patch` (blob Git reguler `<= 1 MiB`, direferensikan oleh `pnpm-workspace.yaml` dan disematkan dengan SHA-256 di lockfile) untuk rollback setelah verifikasi ketat di memori atas penggantian teks LF persis di hingga 16 berkas `dist/**/*.js` / `dist/**/*.d.ts` (total `<= 8 MiB`); patch yang terverifikasi muncul di bawah `plan.before.rollbackPatch` (dicakup oleh digest tinjauan), sementara rilis kandidat harus beralih ke versi `@omnitron-dev/prism` dan commit framework yang berbeda **tanpa** patch `@omnitron-dev/*`. Lihat [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/SDK-REATTEST.md). Setelah menghentikan aplikasi yang menggunakan dev SDK, pilih perintah yang sesuai dengan distribusi di lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi terpasang dan SHA-512 cocok dengan lockfile registry yang dibekukan. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, berkas paket terpasang, dan dependensi framework transitif cocok. |

Tetapkan `omnitron.release.frameworkInput` di manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut pada build rilis. Untuk rilis vendored, berikan revisi framework lengkap dengan `--omni-commit` dan repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum memasang proyek. Gunakan `omnitron sdk recover` jika pengalihan distribusi terputus.

## Membangun ulang artifak {#rebuilding-an-artifact}

Build bertarget menyelesaikan nama stack yang sama seperti daemon. Build ini membaca `omnitron.stacks.json` dari direktori terdaftar di checkout yang bersih, lalu menerapkan deklarasi dari berkas ekosistem dengan prioritas saat terjadi tabrakan nama. Pemilihan artifak, program migrasi basis data, dan berkas statis gateway menggunakan peta hasil resolusi tersebut. Berkas stack yang tidak valid menghentikan build.

Daftarkan direktori yang berisi konfigurasi ekosistem. Builder melakukan clone seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini dari jalur terdaftarnya. Dimulai dari sana, builder mencari `pnpm-lock.yaml` yang di-commit terdekat hingga ke root repositori. Direktori lockfile tersebut memiliki instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang dapat berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di `project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi bootstrap. Selama pemaketan, builder menyelesaikan titik masuk publiknya di dalam graf aplikasi yang terpasang. Dependensi Titan yang hanya disediakan oleh workspace induk gagal melewati pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang di-check-in serta manajer paket yang disematkan. Stempel waktu build dalam paket framework yang bersih adalah waktu commit; catatan rilis mencatat kapan build benar-benar berjalan. Ekspor sumber tanpa metadata Git dapat menyediakan `SOURCE_DATE_EPOCH` dalam detik Unix bulat untuk stempel build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan dipaketkan secara independen serta memverifikasi bahwa perubahan isi berkas atau izin eksekusi mengubah hash tersebut.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut tidak dengan sendirinya mengidentifikasi proses yang sedang berjalan, atau membuktikan bahwa dependensi native yang dibangun untuk macOS akan berjalan di Linux. Gunakan tanda terima peluncuran dan runtime tujuan saat memeriksa sebuah stack.

### Memilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artifak, dan pemangkasan menggunakan `OMNITRON_RELEASES_DIR` yang sama. Tanpanya, rilis disimpan di `$OMNITRON_HOME/releases` (default: `~/.omnitron/releases`). Tetapkan variabel ini di lingkungan controller maupun CLI untuk menempatkan checkout sumber, dependensi build yang terpasang, log, dan artifak pada disk khusus.

Buat direktori pada disk build yang terpasang terlebih dahulu. Misalnya:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus absolut dan sudah ada. Disk yang tidak tersedia menggagalkan operasi; Omnitron tidak membuat jalur mount pengganti atau kembali ke disk sistem. Output build sementara menggunakan direktori privat unik di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows). Setiap proses anak menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan pembatalan akan menghapusnya. Penghentian mendadak proses build dapat meninggalkan data sementara. Jaga agar root sementara tetap pendek ketika pengujian membuat soket Unix. `--keep-source` mempertahankan checkout sumber, tetapi tidak mempertahankan berkas sementara.

Pemilihan penyimpanan merupakan wewenang host. Override lingkungan per build tidak dapat mengubah jalur ini. Mengubah direktori tidak memigrasikan katalog yang ada: pertahankan artifak dan pendaftarannya, lalu koordinasikan setiap relokasi dengan build dan deployment yang aktif. Controller yang sedang berjalan harus menerima pengaturan yang sama melalui aktivasi normalnya yang telah ditinjau.

### Kualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Pasang dependensi di setiap checkout menggunakan target Node dan versi pnpm yang
disematkan oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke
seluruh `node_modules` milik checkout lain juga menggunakan kembali status
workspace dan tautan checkout tersebut; lockfile yang cocok saja tidak
menjadikannya instalasi checkout ini. Sebaliknya, bagikan
[penyimpanan beralamat konten (content-addressable store)](https://pnpm.io/symlinked-node-modules-structure)
milik pengelola paket. Pada checkout baru, jalankan pemeriksaan yang
dideklarasikan proyek secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk pemasangan saat store sudah berisi setiap paket yang
diperlukan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan
lockfile, pemeriksaan integritas arsip, dan skrip build yang diizinkan tetap
utuh. Menjalankan biner pengujian yang mendasarinya secara langsung dapat
membantu mendiagnosis kegagalan, tetapi tidak membuktikan bahwa titik masuk
pengelola paket normal telah lolos. Dependensi native harus cocok dengan Node,
sistem operasi, dan arsitektur yang dipilih.

Pemeriksaan salinan kerja mencakup file yang ada selama eksekusi tersebut.
Untuk sebuah rilis, commit sumber yang dimaksudkan dan gunakan builder yang ada.
Builder akan membuat klon baru, memasang dari frozen lockfile, serta mencatat
gate dan artefak yang dideklarasikan. Untuk arsip framework yang di-vendor,
sediakan revisi sumber lengkapnya dan repositori lokal yang memuatnya; builder
akan mereproduksi dan memverifikasi byte-nya. Reproduksi mengeksekusi
`pnpm run build` yang dideklarasikan framework, termasuk langkah
pembuatan/deklarasi tambahan apa pun, dengan pembacaan cache Turbo dinonaktifkan.
Langkah ini tidak menggantinya dengan daftar tugas parsial. Hasilnya harus
cocok dengan SHA-512 setiap arsip yang di-commit sebelum pemasangan aplikasi
atau gate dijalankan. Repositori Git lokal adalah sumber yang didukung dan tidak
memerlukan push.

Build paket SDK saat ini menyelesaikan compiler dari lockfile workspace. Untuk
SDK historis, simpan alat build yang diperlukan oleh revisi tersebut di `PATH`
milik builder yang terisolasi. Jika skrip build-nya memanggil `npx`, sertakan
CLI npm yang dibundel bersama distribusi Node.js yang disematkan. Jalankan
build paket yang dideklarasikan dalam image yang sama, dengan `PATH` dan
kebijakan jaringan yang sama, sebelum mengkualifikasi rilis lengkap. Tanda
terima untuk build lengkap mengidentifikasi artefak yang dihasilkan.

Direktori controller yang terisolasi menjaga registrasi dan output kualifikasi
tetap terpisah dari registri controller yang sedang berjalan. Buat direktori
baru untuk percobaan tersebut, biarkan daemon-nya berhenti, dan gunakan
direktori yang sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat bersarang di
dalam monorepo. Deklarasikan gate melalui `omnitron.release.gates` di
`package.json` milik workspace atau `scripts/gates.mjs` yang sudah ada (yang
harus berupa blob Git reguler dalam commit yang disematkan), jangan keduanya.
Opsi `omnitron.release.gateTimeoutMinutes` memetakan nama
`omnitron.release.gates` yang dideklarasikan ke batas waktu dalam menit bulat
(`1..1440`, default `120` menit, dicatat di setiap `GateOutcome.timeoutMs`).
Builder memverifikasi nama gate di `package.json`, timeout, input Git
`omnitronEsbuildRecovery`, dan isi skrip — serta keberadaan/jenis
`scripts/gates.mjs` — terhadap commit Git yang disematkan setelah pemasangan
dan sebelum **setiap** skrip gate agar lifecycle hook tidak dapat mengubah
kebijakan gate pasca-checkout. Tanpa keduanya, manifes mencatat `not-run`;
sebuah artefak bukanlah bukti bahwa pengujian telah lolos. `OMNITRON_HOME`
mengisolasi status controller, bukan basis data pengujian, port aplikasi, atau
layanan eksternal. Konfigurasikan hal-hal tersebut secara terpisah untuk
pemeriksaan proyek.

### Pertahankan semantik resolusi pengelola paket {#keep-package-manager-resolution-semantics}

Rilis yang diperiksa mempertahankan graf dependensi produksi yang dipasang dari
frozen lockfile-nya. Penggunaan ulang build melakukan hash terhadap aturan
override pnpm yang efektif, urutannya, serta isi arsip override lokal. Oleh
karena itu, file dengan kualifikasi versi, alias, pemilih khusus induk, dan
penghapusan dependensi berpartisipasi dalam identitas build yang sama tanpa
dikonversi ke aturan pengelola paket lain. Mengubah byte arsip pada jalur yang
sama membatalkan penggunaan ulang; checkout identik pada jalur sementara lain
tidak membatalkannya. Arsip override lokal harus tetap berada di dalam
workspace yang dipilih dan mempertahankan byte-nya yang telah terverifikasi.

Bundel sumber yang dapat dipasang dengan npm adalah output yang berbeda. Bentuk
override yang didukungnya lebih sempit. Secara khusus, `parent>child` milik
pnpm menargetkan turunan langsung, sedangkan override bersarang npm juga
memengaruhi turunan yang lebih dalam. Omnitron menolak konversi yang tidak
didukung alih-alih memperluas efeknya. Arsip lokal dengan kualifikasi versi juga
memerlukan jalur rilis yang diperiksa:

```bash
omnitron release build <project>
```

Ini mengemas graf terpasang yang telah terverifikasi untuk target yang dipilih.
Hal ini tidak melonggarkan pemeriksaan sumber, lockfile, arsip, atau admisi
runtime. Lihat
[semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
dan
[semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)
bawaan.

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi asal-usul build publik di CLI, Console, dan manifes
yang diekspor. Gunakan Git credential helper atau SSH agent untuk autentikasi.
Build rilis menolak URL remote yang berisi informasi pengguna HTTP, kata sandi,
parameter kueri, atau fragmen sebelum melakukan klon atau mencatat alamat
tersebut. Nama pengguna SSH biasa dan jalur repositori lokal tetap didukung.

Manifes yang sudah ada yang tidak aman atau cacat format dilaporkan sebagai
**invalid manifest**, disertai alasan penolakan yang aman; manifes tersebut
tidak ditampilkan sebagai build yang belum selesai. Katalog menahan metadata
mentahnya, termasuk manifes produsen yang tertanam. Admisi memeriksa identitas
yang sama tanpa mengubah byte yang disematkan. Pulihkan manifes asli yang
terverifikasi atau buat rilis baru dengan remote bebas kredensial; mengedit
manifes yang dipilih akan membatalkan digest-nya.

### Operasi proyek independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build** di Console. Keduanya mengirim ke layanan Netron yang sama. ID pekerjaan yang dikembalikan mengidentifikasi pekerjaan tersebut di seluruh klien. Menutup klien membiarkan pekerjaan tetap berada di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terpasang, slot build, dan dukungan publikasi. Dialog build Console membaca kapabilitas yang sama dan menghormati controller yang lebih lama dengan satu builder eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan. Pengiriman duplikat ditolak dengan menyertakan ID pekerjaan yang sudah ada. Gunakan ID tersebut untuk mengikuti atau membatalkan pekerjaan. Controller memulai hingga dua build secara default, atau satu pada builder ber-CPU tunggal. Atur `releaseBuildConcurrency` di konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan pekerjaan yang sedang antre akan menghapusnya sebelum pemasangan atau eksekusi. Setiap pekerjaan yang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya sendiri.

Pekerjaan yang sedang antre dan berjalan muncul di tampilan **Releases** proyek. Workspace global menampilkan pekerjaan aktif di seluruh proyek. Operator dapat membatalkan satu pekerjaan. Viewer dapat memeriksa kemajuannya. Override lingkungan memerlukan akses administrator. Riwayat pekerjaan menyimpan nama variabel lingkungan dan menghilangkan nilainya. Setelah controller dimulai ulang, manifes akhir memulihkan hasilnya. Pekerjaan yang tidak lengkap diidentifikasi sebagai terinterupsi dan tersedia untuk diperiksa. Gunakan pengiriman baru untuk mencobanya lagi.

#### Deploy rilis yang telah terkualifikasi {#deploy-a-qualified-release}

Lakukan build pada mesin yang cocok dengan target eksekusi, termasuk executable Node, ABI, dan libc. Titik masuk `release build` foreground mendukung builder CI yang terisolasi tanpa controller yang aktif. Penyimpanan rilis bersama yang kompatibel dengan S3 dan telah dikonfigurasi membawa rilis yang terkualifikasi antara builder dan controller. Indeks dipublikasikan setelah semua byte tiba. Penulis saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan S3 PUT bersyarat. Penerbit bersamaan dengan build berbeda di bawah ID yang sama tidak dapat menimpa payload pemenang. Pengukuran bersamaan dari build yang sama digabungkan terhadap indeks saat ini. Pembaca memverifikasi setiap payload dan manifes sebelum memasang rilis.

Tingkatkan versi controller yang menerbitkan atau menarik dari penyimpanan bersama sebelum mengaktifkan penulisan format 2. Pembaca saat ini juga menerima format 1. Indeks lama yang tidak berubah tetap dalam format 1. Memperbarui isinya atau menjalankan perbaikan akan menerbitkan snapshot format 2 yang terverifikasi. Aplikasi yang sudah terpasang menggunakan pilihan lokalnya. Endpoint S3 harus mendukung PUT bersyarat dan ETag yang kuat.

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

**Releases → Build a release** menawarkan opsi **Publish verified build to shared store** saat controller mengumumkan tujuan yang dikonfigurasi. Kedua klien mengirimkan pekerjaan yang sama. Publikasi dimulai setelah semua gate lolos dan artefak yang diminta selesai di-build. Tanda terima akhir mencakup SHA-256 indeks. Jika controller kehilangan balasan, periksa pekerjaan dan gunakan `release push <id>` untuk merekonsiliasi build yang telah selesai. Builder terisolasi tetap dapat menjalankan build foreground dan menerbitkan direktori yang telah diperiksa dengan `release push` dari mesin yang terkonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID rilis yang tepat. Pemeriksaan awal bersifat hanya-baca. **Fetch and verify** mentransfer rilis yang hilang ke dalam katalog controller dan mengulang admisi target. Persiapan juga menyiapkan arsip yang terpasang untuk stack lokal. Operator pada stack berbeda yang meminta rilis hilang yang sama berbagi unduhan tersebut. Direktori lokal yang tidak lengkap tetap utuh untuk penyelidikan. Perintah eksplisit `stack start --release` dapat mengambil langsung dari penyimpanan yang dikonfigurasi. Pemulihan otomatis menggunakan pilihan yang sudah terpasang.

Selama proses start, CLI interaktif dan Console menampilkan perubahan observasi node dan aplikasi untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack sementara eksekusi terus berjalan. Transfer yang selesai atau feed progres yang tidak tersedia tidak menandakan proses start telah selesai. Setelah deployment, periksa tanda terima peluncuran dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi admisi dan start yang sama. Periksa kompatibilitas basis data dan simpan titik pemulihan khusus stack saat migrasi mengubah data yang tersimpan secara persisten.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node yang terpisah, proyek melakukan deploy secara independen. Deployment imutabel menunggu hingga lima menit untuk penulis yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 dalam deklarasi stack. Nilai nol langsung melaporkan kontensi. `stack progress` dan tampilan deployment Console menampilkan node yang sedang ditempati beserta stack yang menahannya. Node lain yang telah diperoleh akan dilepaskan selama menunggu. Pemeriksaan admisi baru mendahului mutasi pertama setelah kontensi. Perintah remote yang belum terselesaikan memerlukan pemeriksaan. Semua node target harus dapat dijangkau untuk memperoleh lease-nya bagi deployment imutabel.

Desain control-plane menjelaskan batas kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multi-proyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa asal-usul migrasi {#inspect-migration-provenance}

Artefak aplikasi mencatat paket Git pemiliknya di
`artifacts[].packageSource`. Peta `migrations` mengidentifikasi file migrasi
yang dilacak; `migrationPrograms` mengidentifikasi modul entri yang dideklarasikan
secara eksplisit, termasuk registri yang nama filenya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat jalur sumber, blob Git, dan SHA-256,
ditambah jalur hasil kompilasi dan SHA-256 dari closure terkemas yang sebenarnya.
Builder menggunakan kepemilikan database dan override stack yang sama dengan
deployment. Dengan `--for <stack>`, builder mencatat deklarasi stack tersebut.
Tanpa stack yang dipilih, builder menggabungkan stack yang terkonfigurasi dan
menolak binding yang berkonflik. Builder memverifikasi file fisik dan byte sumber
yang telah di-commit tanpa mengevaluasi kode aplikasi atau migrasi.

Asal-usul program tidak membuktikan migrasi mana yang telah berjalan di dalam
database, dan juga tidak menginventarisasi setiap file sumber yang diimpor.
Registri dapat berubah saat menambahkan migrasi; sidik jarinya terpisah dari
peta file migrasi yang bersifat imutabel. Runner Kysera bersama tetap bertanggung
jawab membandingkan isi migrasi yang diterapkan dengan riwayat database. Aplikasi
yang diimpor mempertahankan catatan dari produsennya. Catatan yang hilang pada
artefak lama berarti **tidak diketahui**, dan peta file migrasi yang kosong
tidak membuktikan ketiadaan program migrasi.

### Periksa arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik masuk publik `@omnitron-dev/omnitron/release-archive` saat
perkakas perlu memeriksa modul hasil kompilasi, biner native, atau aset statis
secara offline:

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

Dapatkan `trustedManifestSha256` dari pilihan rilis yang telah ditinjau, secara
independen dari penyimpanan yang diperiksa. Hasilnya mencakup artefak konsumen,
produsen dan target aslinya, closure yang terverifikasi, serta ukuran dan SHA-256
dari setiap file yang diminta. Penyimpanan bawaan dapat ditimpa menggunakan
`releasesRoot`.

Pemeriksaan menggunakan kembali pemuatan rilis, ekstraksi terbatas, dan
verifikasi closure penuh. Pemeriksaan ini menerima target yang berbeda dari
mesin pemeriksa dan tidak pernah mengimpor kode aplikasi, menjalankan owner,
atau mencatat instalasi. File yang diminta harus berupa anggota reguler fisik.
Hashing dilakukan secara streaming; `includeContents` mengaktifkan pengembalian
isi dengan batas paling banyak 4 MiB per file dan 16 MiB per permintaan.
Maksimal dapat ada hingga 64 file yang diminta, selain entri peluncuran. Salinan
scratch privat akan dihapus baik saat berhasil maupun gagal. Batasan sumber daya
dari verifikator pohon penuh yang ada tetap berlaku.

Hal ini membuktikan integritas terhadap manifes tepercaya, bukan izin
deployment, kelulusan gerbang rilis, perilaku aplikasi, atau keamanan migrasi.
Arsip lama tanpa catatan peluncuran terkompilasi, closure, atau target akan
ditolak. Loader bersama memverifikasi semua arsip dalam rilis yang dipilih,
sehingga artefak pendamping yang tidak ada atau rusak juga akan menolak
pemeriksaan.

### Cocokkan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang diperiksa berisi kode hasil kompilasinya, dependensi
produksi, paket opsional yang terpasang, dan peer yang telah diselesaikan.
Bangun arsip tersebut dengan sistem operasi, arsitektur, biner Node, dan libc
target. `omnitron release show <release>` dan **Releases → Built with**
menampilkan target tersebut. Manifes lama menampilkan *Target not recorded*.
Output JSON juga menyertakan digest executable Node.

Aplikasi memiliki SDK dan adaptor bootstrap-nya secara utuh. Instalasi lokal
dan jarak jauh mempertahankan graf dependensi terarsip yang sama: byte paket,
peer, dependensi opsional, dan identitas modul tetap sama dengan yang diterima
oleh build. Owner yang diperbarui secara independen menyediakan supervisi proses
dan executable Node yang persis; ia tidak menggantikan paket Titan atau Omnitron
milik aplikasi. Commit SDK aplikasi dan commit owner merupakan identitas
terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi closure yang
sama. Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri
peluncuran terkompilasi, graf paket privat, payload lengkap, target, serta opsi
Node yang diizinkan. Pengiriman yang diperiksa berjalan secara offline, tanpa
menginstal dependensi atau mengikat ulang graf. Ketidakcocokan akan menolak
operasi beserta penyebabnya; bangun ulang untuk target yang diperlukan atau
perbaiki input yang dideklarasikan alih-alih memodifikasi arsip yang sudah
terinstal.

Penerimaan jarak jauh dan pengiriman yang diperiksa menggunakan probe owner
native terautentikasi yang sama. Probe ini memverifikasi supervisor terdaftar,
proses aktif, runtime tersegel, dan protokol eksekusi residen Netron privat 1.
Probe mengukur target menggunakan executable Node aktual milik owner, secara
independen dari controller dan shell login SSH. Penerimaan membandingkan
platform, arsitektur, versi Node, ABI native, SHA-256 executable, dan libc
terhadap produsen masing-masing artefak. Commit framework yang cocok tidak
dapat menggantikan bukti ini; commit framework yang berbeda tetap sah.

Backend penerima menyediakan ekstraktor dari runtime yang telah diatestasi;
owner menyediakan binding eksekusi. ID owner, PID, dan epoch controller
diperiksa sebelum pengiriman, pendaftaran, dan mulai dijalankan. Protokol yang
tidak dikenal, daemon yang terkopel, atau grant yang berubah akan menolak
operasi. Pemeriksaan ini mempertahankan persyaratan peran dan pemagaran penerima
(recipient-fencing) yang ada; pemeriksaan ini bukan transaksi lintas node. Owner
versi lama dapat menjalankan SDK kompatibel milik aplikasinya sendiri tanpa
mengklaim kapabilitas tanda terima peluncuran yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus cocok dengan
nilai yang tercatat di dalam arsip. Jalur modul tambahan, loader, dan preload
tidak dapat diatestasi. Verifikasi bootstrap rilis memeriksa pohon Git dalam
batch terbatas, verifikasi aplikasi beku menghitung `treeSha256` dalam satu
lintasan (dan peluncuran klasik melewati verifikasi pra-introspeksi yang
berlebihan), dan setelah dijalankan owner memverifikasi titik masuk aplikasi,
runtime, serta pohon file yang terinstal. Tanda terima peluncuran memungkinkan
CLI dan Console membedakan riwayat pengiriman dari rilis yang benar-benar sedang
dijalankan oleh suatu proses.

### Tafsirkan start jarak jauh setelah balasan hilang {#remote-start-evidence}

Koneksi yang terputus menyisakan dua pertanyaan terpisah. Apakah node penerima sudah menjalankan aplikasi? Dapatkah controller mengonfirmasi rilis mana yang sedang berjalan? Periksa tanda terima peluncuran penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi start.

Controller dapat membaca diagnostik tercakup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda, batas waktu habis (timeout), koneksi daemon yang terputus, dan konfigurasi yang berubah. Start sebagian dapat menyertakan jumlah aplikasi yang online. Output CLI mentah tetap berada di node penerima.

Provisioning dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Ia memeriksa identitas kontainer yang sama dan hasil provisioning lengkap sebelum instalasi aplikasi.

### Sematkan stack lokal {#pin-a-local-stack}

Stack lokal dapat memisahkan kode aplikasinya dari checkout pengembang. Rilis
yang dipilih mengidentifikasi arsip dan manifes yang digunakan untuk start di
masa mendatang. Konfigurasi proyek yang terdaftar tetap menyediakan direktori
kerja, lingkungan, lokasi data, dan infrastrukturnya. Stack yang belum pernah
memilih rilis akan terus dijalankan dari pohon kerjanya.

Penerimaan membandingkan input sumber konfigurasi dengan commit rilis. Impor
relatif dapat menjangkau konfigurasi saudara atau file bersama di mana saja
dalam repositori yang sama; file-file tersebut dan direktori konfigurasi yang
dikirim ikut serta dalam pemeriksaan. Tautan simbolik yang digunakan dan target
teresolusinya sama-sama ikut serta: mengubah tautan saja tidak dapat secara
diam-diam memilih konfigurasi lain dengan byte saat ini yang identik. Setiap
tautan yang digunakan harus dilacak, termasuk tautan dalam jalur direktori;
target teresolusinya harus tetap berada di dalam repositori yang sama dan tidak
boleh menjadi input sumber yang diabaikan. Aturan yang sama berlaku untuk
tautan yang digunakan oleh file konfigurasi yang dikirim. Tautan yang tidak
dilacak atau keluar dari repositori, target yang diabaikan, kode impor di luar
repositori, dan sumber di dalam submodul Git tanpa binding terverifikasinya
sendiri akan menolak penerimaan.

Kesalahan inventarisasi input akan menghentikan persiapan; hal itu tidak akan
mengurangi himpunan file yang diperiksa secara diam-diam. File runtime biasa yang
diabaikan, seperti rahasia lokal mesin yang dibaca secara eksplisit oleh
konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi
terhadap commit rilis. Pengecualian ini tidak membuat kode impor yang diabaikan
atau target yang diabaikan dari symlink yang digunakan menjadi dapat diterima.
Tanda terima sumber tidak mengatestasi setiap file eksternal atau layanan yang
dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi memerlukan
   entri terkemas dan graf dependensi produksi yang lengkap. Aplikasi bootstrap
   harus menyelesaikan adaptor Titan dan Omnitron yang kompatibel miliknya
   sendiri. Secara bawaan, bootstrap yang dikemas adalah `dist/bootstrap.js`.
   Atur `releaseEntry` aplikasi untuk memilih file JavaScript terkompilasi yang
   berbeda di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`.
   Persiapan memverifikasi arsip dan menyiapkannya di direktori privat. Proses
   ini dapat berjalan saat stack melayani lalu lintas. Persiapan yang berhasil
   dapat melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`. File
   sudah siap, tetapi aplikasi yang aktif masih menggunakan kode sebelumnya.
   Untuk stack lokal yang dimiliki secara independen,
   `declarations: "refresh-required"` berarti controller memerlukan deklarasi
   dari kandidat spesifik ini sebelum dapat meninjau preservasi. Administrator
   menjalankan `omnitron topology refresh <project> <stack> --release <release>`
   saat deployment saat ini masih melayani. Periksa kegagalan pengambilan per
   aplikasi jika ada. Periksa penerimaan lagi dan jalankan
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   untuk meninjau sumber daya aktual sebelum menjadwalkan penghentian.
   Penempatan yang memerlukan penghentian tetap melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>`
   dan sepakati jendela pemeliharaan aplikasi. Untuk menjaga database dan
   kontainer stack lainnya tetap berjalan, tinjau
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu
   jalankan mode yang sama dengan `--review <digest>`. Tindakan ini menghentikan
   aplikasi, menonaktifkan pelanjutan otomatis, serta mempertahankan kepemilikan
   infrastruktur dan rilis yang dipilih. Konfirmasikan setiap tanda terima
   penghentian sebelum melanjutkan. Hilangkan `--keep-infrastructure` hanya jika
   rencana yang ditinjau mencakup penghapusan kontainer. Pertahankan rilis atau
   pohon kerja sebelumnya tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`.
   Verifikasi kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Start
   biasa berikutnya, termasuk pemulihan controller, akan memilih manifes yang
   sama. Muat ulang proyek mempertahankan entri rilis fisik.

Controller menyimpan ID yang dipilih dan SHA-256 manifes di SQLite. Owner
menjaga aplikasi tetap terpagari (fenced) saat definisinya berubah. Jika owner
kehilangan konfirmasi penerimaan (acknowledgement) selama peralihan, periksa
stack sebelum mengeluarkan start eksplisit untuk menyelesaikan operasi. Isi
rilis yang berubah atau hilang akan memblokir peluncuran.

Sebelum menguji pemulihan controller dari crash, periksa bahwa
`execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan
atau menjalankan aplikasi akan membatalkan sertifikat sebelumnya. Crash sebelum
sertifikat berikutnya membuat owner residen tetap melayani aplikasinya dan
supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah backend
crash](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, konfirmasikan bahwa aplikasi yang terdampak telah
berhenti dan jalankan perintah start yang sama dengan ID rilis sebelumnya. Jika
sumber asalnya adalah pohon kerja, gunakan
`omnitron stack start <project> <stack> --working-tree`. Pilihan tersebut
memengaruhi restart berikutnya. Migrasi database, penulisan eksternal, dan event
yang tiba selama downtime memerlukan rencana kompatibilitas dan pemulihan
tersendiri. Rollback kode tidak memulihkan data tersebut.

Penyematan lokal memerlukan execution owner independen yang terhubung di macOS
atau Linux serta digest executable Node yang tercatat pada waktu build. Alokasi
yang dimiliki oleh controller lain mengambil rilisnya dari controller tersebut.
Gateway lokal yang melayani direktori statis pohon kerja yang dapat diubah
tidak dapat menggunakan pilihan rilis ini. Aplikasi yang bergantung pada skrip
atau symlink di luar arsip harus mengemas dependensi tersebut sebelum dapat
disematkan.

### Mengubah aplikasi pada stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan penyalaan eksplisit yang sama ketika sebuah stack lokal menambahkan atau menghapus aplikasi. Stack pengembangan yang tidak di-pin menggunakan kontrak owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengiklankan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan admisi rilis di Console menampilkan registrasi yang dipertahankan mana yang akan dipensiunkan. Owner yang lebih lama melaporkan peningkatan owner yang diperlukan sebelum rilis terpilih berubah.

1. Pertahankan konfigurasi, rilis, dan rencana pemulihan data sebelumnya. Siapkan konfigurasi dan rilis baru, termasuk arsip produsen yang lengkap untuk setiap aplikasi yang diimpor. Hash skrip dari shared worker saja tidak mengunci (pin) SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris yang dipertahankannya mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` ketika basis data dan kontainer lainnya harus tetap berjalan.
3. Jalankan rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara persis, membuang source watch yang usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar graf target. Setelah itu, owner menerima penyalaan berurutan sesuai dependensi seperti biasa. Log, artefak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis teramati dan kesehatan setiap aplikasi. Setelah terjadi interupsi controller, periksa status owner yang sebenarnya dan coba ulang penyalaan terpilih secara eksplisit. Pemulihan dingin membaca pilihan SQLite yang sama. Boot dan pemulihan otomatis tidak pernah menghapus aplikasi yang dipertahankan dengan sendirinya.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan dibuat kembali dari artefak tersegel asli tersebut. Rencana yang usang, keluarnya proses yang belum terkonfirmasi, operasi yang belum selesai, atau penulisan tahan lama yang gagal akan memblokir transisi; hal tersebut tidak diperlakukan sebagai penghapusan yang berhasil.

Untuk perluasan satu aplikasi yang dapat dibalik pada penerima yang mengiklankan `stoppedStackReconciliation`, `omnitron stack check-release` dan `omnitron stack start` menerima `--infrastructure preserve --add-application <name>` (untuk satu aplikasi independen tanpa dependensi penyalaan atau migrasi) dan `--return-expansion <digest>` (dengan `--deployment-review`) untuk kembali dengan bersih.

Dengan demikian, stack pengembangan terpisah dapat menyediakan HMR sementara stack layanan bersama menjaga graf produsennya tetap tersegel. Memisahkan stack campuran yang ada tetap memerlukan satu penghentian yang ditinjau untuk seluruh aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian atau pemilihan sumber per aplikasi yang persisten secara publik, dan tidak membuat peralihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terpengaruh.

### Mode pengembangan dan rilis terpilih {#development-mode-and-a-selected-release}

Sebuah stack lokal dapat menjalankan pohon kerja (working tree) terdaftarnya atau rilis terpilih. Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak berarti bahwa kode yang berjalan berasal dari checkout tersebut. Periksa identitas rilis teramati dan entry point masing-masing aplikasi. Server web statis yang sudah dikemas tidak menjalankan Vite atau menyediakan HMR; mengedit checkout tidak dapat memperbarui server tersebut.

Pilihan persisten saat ini berlaku untuk **seluruh stack**. `stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya dan memerlukan penghentian yang ditinjau pada stack tersebut. `project reread` mempertahankan rilis terpilih. Saat ini belum ada pengalihan per aplikasi yang tahan lama antara kode working-tree dan rilis. Jangan mengganti payload terinstal atau mendefinisikan ulang entri owner secara privat untuk mensimulasikannya: tindakan tersebut melewati mekanisme pemilihan dan dapat hilang saat pemulihan.

Transisi per aplikasi yang andal memerlukan pemilihan sumber terpersisten yang sama pada penyalaan, pembacaan ulang, dan diagnostik, bersama dengan transisi owner yang dibatasi cakupannya pada aplikasi terpilih. Transisi tersebut harus mempertahankan identitas proses lain, bertahan dari interupsi controller, dan menyimpan sumber sebelumnya untuk rollback. Sampai kontrak tersebut diimplementasikan dan terkualifikasi, stack yang berisi layanan ilmiah atau produksi bersama tidak boleh dialihkan ke mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Konsumen dapat mengunci (pin) satu aplikasi dari rilis produsen yang dibangun secara independen. Rilis produsen tersebut harus sudah ada di penyimpanan rilis controller. Dapatkan ID dan `manifestSha256` tepatnya dengan `omnitron --json release show <release-id>`; Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**. Catat kedua nilai tersebut dalam konfigurasi konsumen:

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

Bangun konsumen melalui perintah `omnitron release build` seperti biasa. Perintah ini memeriksa gerbang produsen, ukuran dan digest arsip, entri beku, sumber paket, serta target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias konsumen mengubah nama aplikasi di dalam stack-nya; alias tersebut tidak membangun ulang arsip maupun mengganti SDK produsen. Konsumen membawa byte manifes produsen yang persis beserta arsipnya, sehingga tetap mandiri jika rilis produsen yang berdiri sendiri nantinya dihapus dari penyimpanan. Impor bersarang mempertahankan setiap referensi produsen dan hasil gerbang independennya.

Di **Releases → Artifacts**, bentangkan sumber aplikasi untuk melihat repositori dan commit produsennya, commit SDK, target, serta rantai manifes. Teks CLI dan JSON menampilkan asal per aplikasi yang sama. Kolom sumber tingkat atas konsumen tetap mendeskripsikan build-nya sendiri. Ini merupakan input build yang tercatat; pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** yang terverifikasi. Siapkan dan pilih rilis konsumen seperti dijelaskan di atas. Eksekutabel Node, ABI, dan platform produsen harus cocok dengan execution owner lokal, serta adaptor dan dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja default-nya adalah paket yang terinstal. `cwd` eksplisit dapat menunjuk ke data eksternal yang dapat diubah, tetapi tidak boleh memasukkan kembali kode runtime atau dependensi dari checkout pengembangan. Entri `releaseFrom` juga tidak dapat menimpa `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, maupun mengaktifkan watcher.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap produsen. Detail prasyarat dan topologi tetap tidak diketahui hingga deklarasinya tersedia melalui siklus hidup aplikasi yang normal; impor yang tidak terselesaikan dilaporkan secara eksplisit. Saat mengganti rilis terpilih, pemeriksaan migrasi membandingkan paket produsen yang sebenarnya dan berkas migrasinya yang ada. Asal-usul sebelumnya yang hilang atau migrasi yang sudah diterapkan namun berubah akan memblokir pembaruan.

Deployment jarak jauh untuk aplikasi yang diimpor ditolak sebelum perubahan penyediaan (provisioning) atau registrasi dilakukan. Deployment jarak jauh memerlukan deklarasi deployment yang ditangkap oleh produsen dan remote owner yang kompatibel; impor lokal tidak memberikan kapabilitas tersebut. Owner lokal yang lebih lama dapat menjalankan paket terverifikasi sambil melaporkan tidak adanya tanda terima peluncuran. Rilis terpilih dan berkas yang diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artefak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika suatu layanan seperti gateway membutuhkan berkas yang dikirimkan dalam artefak aplikasi. Misalnya, gateway dapat melayani direktori `dist/public` dari aplikasi yang di-pin bernama `web`:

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

Deklarasikan `web` di `apps`. Atur `enabled: false` ketika gateway melayani berkasnya dan stack tidak boleh menyalakan proses web apa pun. Builder rilis menyertakan artefak yang direferensikan, memeriksa deklarasi mount, dan mencatat program migrasi apa pun yang dideklarasikan. Membangun rilis konsumen pertama tidak memerlukan stack yang berjalan atau instalasi konsumen yang sudah ada.

Sebelum menyalakan stack, siapkan dan pilih rilis konsumen. Omnitron memverifikasi payload yang terinstal dan memasang direktorinya secara read-only di `target`. Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum artefaknya terinstal.

### Membaca asal aplikasi yang sedang berjalan {#read-the-executing-applications-origin}

Aplikasi yang dikemas dapat menggunakan entry point publik `@omnitron-dev/omnitron/runtime` untuk mengaitkan keluaran tahan lamanya dengan byte yang diizinkan untuk peluncurannya. Bootstrap Omnitron normal menyediakan `RUNTIME_CONTEXT` melalui dependency injection Titan sebelum eager provider melakukan inisialisasi. Hal ini tidak menambahkan dependensi pada Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terinstal, pengikatan SDK, eksekutabel Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas produsen dan konsumen bersama keluaran baru. |
| `unavailable` | Pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan asal-usul yang tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang rusak formatnya, payload yang berubah, atau runtime yang tidak cocok melempar `RuntimeOriginVerificationError`. Kegagalan ini tidak pernah menjadi konteks tidak tersedia. Anak bootstrap terverifikasi harus memuat modul terkompilasi dari instalasi yang diperiksa yang sama. Pengembangan working-tree mempertahankan jalur pemuatan standarnya.

Konteks terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256`, dan `observedAt`. Artefak yang diimpor mempertahankan rilis, manifes, arsip, commit proyek, dan commit SDK milik produsen asli. Konsumen mencatat rilis terpilih dan alias aplikasi secara terpisah. Persiapan lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner yang kompatibel memverifikasi pengikatan konsumen, CLI dan Console mengelompokkan aplikasinya di bawah rilis terpilih tersebut dan mempertahankan setiap produsen asli dalam bukti yang diperluas. Oleh karena itu, produsen yang berbeda dalam satu rilis konsumen tidak disalahartikan sebagai deployment yang berkonflik. Bukti konsumen yang hilang atau rusak formatnya tidak pernah menjadi pilihan terkonfirmasi; tanda terima peluncuran lama mempertahankan arti aslinya.
Impor jarak jauh tetap tunduk pada pembatasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload saat penyalaan bukanlah tanda terima peluncuran process-owner atau verifikasi berkelanjutan terhadap memori yang berjalan. Owner yang lebih lama dapat mengeksekusi aplikasi sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan kapabilitas owner yang tidak didukung.

Untuk skrip terkompilasi yang berdiri sendiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))` sebelum memulai pekerjaan. Pemanggilan ini memverifikasi entri skrip yang sebenarnya; variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah penggantinya.
DTO peramban dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa mengimpor API sistem berkas atau proses. Penguraian memvalidasi enam kolom identitas; langkah ini tidak mengizinkan artefak ataupun membuktikan bahwa pemanggil memberikan metadata yang benar.

Untuk pengumpul data, komit sesi ingesti dengan konteks ini sebelum membuka aliran eksternal, dan pertahankan identitas sesi tersebut melalui pemrosesan hilir. Jangan melabeli ulang baris historis atau pesan produsen lain dengan runtime agregator saat ini. Pertahankan bukti historis yang tidak ada secara eksplisit.

### Mengemas rilis khusus proyek {#package-a-project-specific-release}

Gunakan entry point headless `@omnitron-dev/omnitron/release-archive` ketika sebuah proyek menambahkan manifes bertanda tangan atau artefak native miliknya sendiri. Isi direktori staging yang baru dengan berkas yang disetujui, lalu hasilkan hash sebelum menambahkan manifes Anda.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` menolak symlink. Penulis arsip juga mendukung tautan relatif internal untuk graf dependensi, mengurutkan entri, mempertahankan bit eksekusi, dan menghapus stempel waktu sistem berkas. Pembuatan eksklusif melindungi rilis yang ada ketika dua builder selesai pada saat yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan commit `pnpm-lock.yaml`-nya. Commit proyek yang dipilih menentukan cara controller memperoleh framework.

- **Registri paket.** Deklarasikan `@omnitron-dev/omnitron` dalam sebuah importer workspace. Controller menyelesaikan konfigurasi registri proyek, memeriksa arsip asli terhadap digest SHA-512 pada lockfile, memverifikasi commit sumber bersamanya, dan memeriksa file paket yang terpasang. Checkout Omnitron pendamping tidak diperlukan. Arsip harus berisi `gitHead` lengkap; paket lama tanpa bukti tersebut tidak dapat menetapkan commit framework-nya. Kredensial registri termasuk dalam konfigurasi manajer paket, bukan manifes rilis.
- **Arsip framework yang di-commit.** Sebuah workspace dapat menyematkan tarball framework lokal di Git. Sertakan commit sumber persisnya dengan `--omni-commit <sha>`. Builder rilis secara independen membangun commit tersebut dari sumber yang dipilih, membandingkan isi paket dengan arsip, memeriksa digest SHA-512 lockfile-nya, dan memverifikasi file paket yang terpasang. Tidak ada penyedia hosting atau nama branch yang diwajibkan. Manifes yang ditulis oleh proyek pengguna tidak dapat menetapkan asal paket dengan sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace ke satu checkout Omnitron. Controller membangun paket-paket tertaut tersebut dari clone bersihnya. Mencampur paket framework tertaut dan registri akan menggagalkan build.

### Baca hasil build {#read-the-build-result}

Manifes yang dipertahankan berarti pemaketan telah selesai; hal ini tidak berarti rilis telah lolos pemeriksaannya. CLI dan Console menafsirkan hasil gate dan artifak tercatat yang sama. `release build` keluar dengan kode **0** hanya ketika setiap pemeriksaan yang tercatat lolos dan tidak ada artifak yang gagal, **1** untuk pemeriksaan atau artifak yang gagal, serta **2** ketika pemeriksaan tidak ada atau belum selesai (termasuk `--skip-gates`, timeout, dan pemeriksaan yang dihentikan paksa). Kegagalan lebih diprioritaskan daripada pemeriksaan yang belum selesai. Sinyal dan pengecualian build sebelumnya mempertahankan kode keluar bukan nol sebagaimana mestinya.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan gate atau artifak spesifiknya, serta mempertahankan ID rilis, manifes, log, dan hasil masing-masing untuk diagnosis. Pemeriksaan build yang berhasil tidak mengotorisasi deployment: admisi tujuan, sumber, runtime, peran, dan siklus hidup tetap dijalankan saat memilih rilis.

### Pilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah hal yang terpisah. Omnitron menggunakan Git, bukan API penyedia hosting, untuk memeriksa riwayat sumber. GitHub, GitLab, server privat, mirror, dan repositori lokal menggunakan kontrak yang sama. Repositori paket resmi adalah nilai default yang disediakan oleh metadatanya, bukan persyaratan platform.

Simpan nilai default proyek di samping release gate yang sudah ada di `package.json` workspace:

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

`repository` memilih sumber SDK yang sebenarnya. `ref` bersifat opsional: `refs/heads/...` lengkap mewajibkan commit persisnya berada di branch tersebut; `refs/tags/...` lengkap mewajibkannya cocok dengan tag tersebut. Mengabaikannya tidak berarti menggunakan `main`. Konfigurasi dibaca dari commit proyek yang dipilih. Pemilihan mengikuti satu urutan: override build, `omnitron.framework` yang di-commit, lalu metadata repositori paket framework yang terkunci. Paket lama tanpa metadata repositori menggunakan repositori yang dideklarasikan oleh paket builder. Pengembangan tertaut menggunakan checkout tertautnya kecuali sumber eksplisit dipilih. Konfigurasi eksplisit yang tidak valid akan gagal, alih-alih memilih sumber lain secara diam-diam.

Override per-build yang disengaja menggantikan pemilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau menyertakan override environment yang tidak kosong memerlukan sesi administrator aktif dan niat audit yang persisten sebelum build dimulai. Skrip sumber dan pengaturan environment untuk Git, manajer paket, atau interpreter dapat mengeksekusi kode sebagai pengguna OS milik controller. Audit mencatat nama variabel environment, bukan nilainya. Objek environment yang kosong tidak dianggap sebagai override. Operator tetap dapat membangun proyek terdaftar menggunakan pengaturan sumber yang sudah di-commit dan environment controller yang ada. CLI lokal beroperasi dengan akses pengguna OS pemanggil yang sudah ada; validasi environment tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir browser dapat memvalidasi permintaan yang sama dengan fungsi murni `parseFrameworkSource` dari `@omnitron-dev/omnitron/release-source`. Fungsi ini mengembalikan kontrak `FrameworkSource` serta menolak field yang tidak dikenal, ref yang ambigu, dan kredensial; fungsi ini tidak mengambil kode atau memberikan izin untuk melakukan build.

Dialog build Console menampilkan opsi yang sama di bawah **SDK source**. Build biasa tidak memerlukan field tambahan. CLI dan Console melaporkan repositori yang dipilih, ref, dan commit persisnya dalam progres build. Override dicatat bersama permintaan build, dan manifes yang dihasilkan mempertahankan repositori yang telah diselesaikan, commit persisnya, dan ref apa pun yang diperlukan. Console menonaktifkan override tanpa akses administrator aktif atau ketika controller yang lebih lama tidak melaporkan dukungan; controller tersebut mempertahankan perilaku pemilihan sumber sebelumnya.
Kredensial harus tetap berada di SSH agent atau credential helper milik Git; URL yang mengandung kata sandi atau token HTTP ditolak sebelum permintaan dicatat ke log.

Unduhan registri menggunakan konfigurasi, autentikasi, dan klien HTTP milik pnpm sendiri. Workspace bersih yang dipilih menyediakan `pnpm-workspace.yaml` dan `.npmrc`; konfigurasi pengguna menyediakan kredensial, termasuk perintah `tokenHelper` khusus pengguna. Registri scope, TLS, dan opsi proxy mengikuti prioritas yang sama seperti frozen install. Verifikasi unduhan tidak pernah mengeksekusi hook siklus hidup paket atau `.pnpmfile`. Byte terkompresi asli harus cocok dengan SHA-512 yang di-commit sebelum isinya dapat menetapkan identitas paket.

Jalankan controller dalam environment biasa tanpa pengalihan repositori/objek Git seperti `GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak override ini karena dapat mengubah repositori mana yang diperiksa. Eksekutor rilis mewarisi kunci environment sekitar. Permintaan registri internal yang memerlukan penghapusan kunci akan ditolak sebelum memulai worker; environment parsial tidak diperlakukan sebagai environment proses yang terisolasi. Credential helper Git dan konfigurasi SSH tetap tersedia.

### Bangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal milik proyek terdaftar menyediakan commit yang dipilih; layanan hosting proyek yang dapat dijangkau tidak diperlukan untuk meng-clone input lokal tersebut. Gunakan repositori SDK lokal secara eksplisit ketika commit-nya hanya tersedia di mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder tetap membuat clone bersih, menjalankan frozen install dan gate yang dideklarasikan, serta memverifikasi isi arsip. Dependensi yang telah disiapkan atau registri yang dapat diakses tetap diperlukan; memilih Git lokal tidak membuat paket yang hilang menjadi tersedia. Untuk build offline sepenuhnya, siapkan dependensi tersebut dan fixture gate apa pun terlebih dahulu.

Publikasi sumber adalah pengamatan waktu build yang terpisah. Repositori lokal dapat menjadi input build yang valid tanpa dipublikasikan secara remote. Kegagalan jaringan atau riwayat silsilah commit yang tidak tersedia berstatus **belum terverifikasi**, bukan bukti bahwa sebuah commit belum dipublikasikan. Branch remote-tracking yang di-cache saja tidak membuktikan publikasi. Kebijakan `release.requireOnRemote` milik stack menentukan apakah publikasi remote yang terkonfirmasi diperlukan untuk deployment. Jika diabaikan atau bernilai `false`, publikasi bukan prasyarat; rilis tetap harus memenuhi setiap persyaratan lainnya. Nilai `true` eksplisit tetap diberlakukan, termasuk untuk producer yang diimpor. Override sumber tidak melewati gate, pemeriksaan checksum, maupun kebijakan tersebut. Status ini tidak pernah menunjukkan di mana suatu aplikasi sedang berjalan. Penggunaan offline juga mewajibkan sumber yang dipilih, dependensi, dan gate yang dideklarasikan tersedia di environment tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show` mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI untuk memeriksa versi npm dan digest integritas yang tercatat. Pada stack remote, rilis registri memerlukan execution owner yang terverifikasi dan target Node yang kompatibel. SDK aplikasinya tetap berupa graf paket persis seperti yang diidentifikasi oleh producer; SDK tersebut tidak harus memiliki commit SDK yang sama dengan owner. Pembaruan backend saja dapat membiarkan owner yang lebih lama tetap menangani aplikasi.

Admisi rilis memperoleh bukti native melalui kredensial SSH terdaftar, verifikasi host, dan endpoint Netron privat yang sama seperti instalasi. Admisi ini tidak menyimpulkan kompatibilitas dari versi daemon publik atau menuntut aplikasi menggunakan SDK milik controller. Pemeriksaan managed-owner remote saat ini mendukung instalasi systemd Linux; instalasi lokal memverifikasi owner residen dan executable native-nya pada host lokal. Owner atau izin controller yang berubah akan membatalkan bukti tersebut. Owner yang tidak tersedia, target yang tidak lengkap, atau daemon yang terkopel menghasilkan penolakan sebelum migrasi atau restart aplikasi apa pun dilakukan. Perbaiki kondisi yang disebutkan dan ulangi pemeriksaan rilis; mengubah stempel build tidak menetapkan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi sebuah build. Untuk sumber tertaut, `--omni-commit` memilih revisi. Untuk paket registri, opsi ini memeriksa commit persis yang sudah disematkan oleh arsipnya.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` menyertakan bundel statis untuk environment gateway stack tersebut. Deployment mempertahankan direktori build yang di-mount oleh gateway yang berjalan maupun yang dihentikan, termasuk gateway lama yang me-mount build secara langsung. Tautan `current-<project>-<stack>` yang hilang tidak mengidentifikasi build lain: mount asli tetap terlindungi dari pembersihan retensi. Tab browser yang sudah terbuka tetap memiliki akses ke aset ber-hash kontennya ketika build yang lebih baru dipublikasikan.

`--keep-source` mempertahankan clone build setelah berhasil. `--skip-gates` mencatat gate sebagai tidak dijalankan; opsi ini tidak menghasilkan rilis terverifikasi yang layak untuk stack yang mewajibkan gate tersebut.

Untuk menjalankan pemeriksaan workspace yang sudah ada sebagai release gate, deklarasikan nama skripnya di `package.json` workspace. Misalnya, tetapkan `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` ketika kedua skrip tersebut ada. Masing-masing dijalankan melalui `pnpm run` secara berurutan dengan batas waktu per gate (`1..1440` menit penuh; gate yang tidak tercantum bernilai default `120` menit dan setiap `GateOutcome` mencatat `timeoutMs`). Nama gate yang tidak dikenal atau timeout di luar rentang akan menggagalkan pratinjau maupun build, dan builder memverifikasi ulang kebijakan gate yang disematkan Git serta isi skrip sebelum setiap gate dijalankan. Skrip yang gagal atau terputus membuat setiap gate berikutnya ditandai `not-run`. Gunakan satu definisi gate per workspace. Proyek yang menyertakan daftar ini (atau `gateTimeoutMinutes`) sekaligus `scripts/gates.mjs` akan gagal validasi.

Baca hasil gate dan daftar artifak sebelum deployment. Manifes menjelaskan apa yang dibangun; jejak audit daemon menjelaskan rilis mana yang diambil oleh sebuah stack.

## Memahami apa yang dibangun dan apa yang sedang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Rilis adalah build tersimpan yang dapat di-deploy ke beberapa stack; membangun atau mengunduhnya tidak menjalankan aplikasi apa pun. Pisahkan observasi berikut:

| Bukti | Apa yang dibuktikannya |
| --- | --- |
| Manifes rilis | Commit sumber, build gate, dan artefak yang dikemas |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment terakhir yang tercatat | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat saat waktu build; build baru melakukan kueri ke origin yang dideklarasikan |

Di Console, pilih proyek lalu buka **Releases**. **Status deployment** mencantumkan stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi, serta deployment terakhir yang tercatat. Tampilan yang sama muncul pada detail rilis dan stack. Tautan stack dan rilis menghubungkan tampilan-tampilan tersebut. Daftar artefak menghitung penyimpanan pada controller, dalam filter proyek yang dipilih. Daftar ini bukan jumlah deployment yang aktif. **Beban host tinggi** mencatat rata-rata beban lima menit host build di atas jumlah inti CPU-nya saat pemeriksaan selesai; hasil gate tetap terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6` menggambarkan dua stack terkonfigurasi dengan hanya stack jarak jauh yang berjalan. Rilis historis di samping `test` tidak membuktikan bahwa proses-proses tersebut masih menggunakan build itu setelah pembaruan berikutnya. Owner yang diperbarui melaporkan tanda terima peluncuran terverifikasi: ID rilis, SHA-256 manifes asli, SHA-256 artefak, ID peluncuran, dan waktu verifikasi menyertai setiap observasi proses. Console menampilkan **Rilis peluncuran terverifikasi** hanya jika setiap aplikasi berjalan yang diamati memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang, owner lama, manifes yang bertentangan, dan rilis campuran tetap ditampilkan secara eksplisit. Tanda terima mengidentifikasi artefak yang diterima saat peluncuran; tanda terima ini tidak terus-menerus memeriksa kode yang sudah dimuat ke dalam memori. Jangan pernah menyimpulkan identitas peluncuran dari catatan audit terakhir, nama direktori, atau penanda build-cache. Node yang tidak dapat dijangkau atau permintaan inventaris yang gagal tetap berstatus tidak diketahui, bukan berhenti atau kosong. Tanda terima peluncuran memercayai node, process owner-nya, dan sistem file lokal; tanda terima tersebut bukanlah atestasi jarak jauh bertanda tangan terhadap host yang disusupi atau proses lain dengan hak istimewa pengguna OS yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara terpisah dari `launchId` pada tanda terimanya. Pembaca bersama mengharuskan nilai-nilai ini cocok ketika owner menyertakan generasi. Hal ini mencakup thread worker, process pool, dan aplikasi khusus worker yang tidak memiliki satu PID utama; `pid: null` tidak berarti aplikasi semacam itu berhenti. Penggantian child membatalkan tanda terima saat ini. Untuk aplikasi terpasang, penggantian otomatis mengulang verifikasi executable asli dan lingkungan loader sebelum melakukan spawn. Setelah keanggotaan stabil, owner memeriksa ulang rilis yang terpasang dan hanya mengonfirmasi child supervisor serta pool worker aktif yang benar-benar diamati sepanjang pemeriksaan tersebut. File yang berubah, penerimaan yang gagal, worker yang hilang, atau penghentian bersamaan membuat alasannya tetap dinyatakan secara eksplisit sebagai **tidak dilaporkan**. Oleh karena itu, daur ulang worker normal dapat memperoleh kembali tanda terima terverifikasi tanpa memulai ulang seluruh aplikasi. Perubahan ukuran yang baru selesai sebagian tetap dapat mengonfirmasi anggota aktualnya; kesiapan dan jumlah worker yang diminta tetap menjadi observasi yang terpisah.

Generasi yang kedaluwarsa atau cacat format tidak dapat diselamatkan oleh PID bernilai positif. Owner lama tanpa generasi tetap mempertahankan pembacaan berbasis PID; aplikasi tanpa PID utama tetap berstatus **tidak dilaporkan** hingga owner yang diperbarui dapat mengamati peluncurannya. Pembaruan backend saja tidak dapat menciptakan bukti yang hilang ini. Untuk stack terdistribusi, setiap replika fisik membawa generasi dan tanda terimanya sendiri; baris agregat tidak pernah menggantikan replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah baca-saja ini menggunakan model yang sama dengan Console. Kode keluar `0` berarti observasi yang tersedia berhasil menyelesaikan laporan; `2` berarti bukti tidak lengkap, termasuk rilis saat ini yang tidak dilaporkan atau riwayat/inventaris yang tidak tersedia; `1` berarti kegagalan perintah. JSON memisahkan `inventory`, `history`, dan `runningRelease` per stack. JSON `list` dan `show` yang lebih lama mempertahankan `deployedOn` untuk kompatibilitas dan mengidentifikasi maknanya dengan `deploymentEvidence: "audit-history"`.

Jika bukti peluncuran hilang atau instalasi mungkin telah berubah, gunakan **Periksa file terpasang** pada baris Status deployment stack, atau `--inspect-installed` di CLI. Ini adalah operasi baca-saja eksplisit yang tersedia untuk viewer; operasi ini tidak pernah berjalan saat polling status dan tidak pernah memulai ulang aplikasi. Node mengikat pembacaannya ke observasi owner terbaru atas proses, waktu mulai, dan titik masuk, lalu menghitung hash arsip yang disimpan dan bootstrap saat ini. Controller mencocokkan SHA-256 arsip **dan jumlah byte** terhadap setiap manifes proyek yang cocok.

Hasilnya memisahkan rilis dasar yang disimpan dari modifikasi yang terpasang. Bootstrap yang berubah atau build framework terlapor yang berbeda berstatus **dimodifikasi**. Artefak yang digunakan kembali dapat cocok dengan beberapa rilis: semua kandidat tetap terlihat sebagai ambigu. Bootstrap yang cocok hanyalah pemeriksaan instalasi parsial; file lain dan memori yang dimuat belum terbukti. Observasi disk tidak pernah membuat tanda terima peluncuran. Arsip yang hilang, backend node yang tidak didukung, build stamp yang tidak tersedia, kesalahan katalog, dan perubahan selama pemeriksaan tetap ditampilkan secara eksplisit, alih-alih menjadi kecocokan palsu. JSON menambahkan koleksi `installed` terpisah tanpa mengubah `runningRelease`; modifikasi, ambiguitas, atau pemeriksaan yang tidak lengkap juga menghasilkan kode keluar `2`.

Pemeriksaan dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi, delapan arsip per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node. Subproses arsip memiliki batas waktu sepuluh detik dan output terbatas; pekerjaan disk node memiliki batas waktu 45 detik. Satu stack memeriksa maksimal 16 node dengan empat permintaan konkuren dan melaporkan node mana pun yang dikecualikan oleh anggaran waktu. Instalasi yang lebih besar atau sumber yang hilang memerlukan investigasi integritas terpisah. Tidak ada jalur file, variabel lingkungan, atau konten arsip yang diterima dari viewer.

Label netral **Riwayat: test** berarti deployment yang tercatat. **Git: publikasi tercatat** berarti manifes mencatat hasil publikasi sumber yang positif. **Git: sumber belum dipublikasikan** berarti manifes mencatat hasil negatif, termasuk sumber yang secara eksplisit bersifat lokal. **Git: belum terverifikasi** berarti builder tidak dapat memastikan publikasi. Label-label ini menjelaskan bukti sumber, bukan eksekusi pada localhost, status unggahan artifact-store, atau ketersediaan server Git saat ini.

Build baru melakukan kueri terhadap branch dan tag origin yang dideklarasikan saat ini. Remote ref yang di-cache saja tidak dapat memastikan publikasi. Manifes lama mempertahankan observasi pelacakan jarak jauh yang lebih lemah yang dibuat oleh builder-nya; memperbarui Console tidak memperkuat atau menulis ulang tanda terima tersebut. Lakukan build ulang untuk memperoleh observasi baru. Kebijakan stack `requireOnRemote` yang ada tetap mengevaluasi hasil yang tercatat sehingga pembaruan tidak secara diam-diam membatalkan rilis yang di-pin atau rollback.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment menggabungkan namespace tersebut ke proyek/stack kanonik dan memilih catatan terbaru. Catatan yang bertentangan atau timestamp yang tidak valid tetap menjadi ketidakpastian eksplisit; tidak diperlukan pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk browser mengekspor `readReleaseDeploymentState`, `stackDeploymentHistory`, dan `readSourcePublication` untuk klien lain. Modul ini menyusun API stack dan audit yang ada tanpa melakukan provisioning, memulai, menghentikan, atau men-deploy apa pun.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` untuk memasang atau memperbarui hook pnpm terkelola. Override `file:` dan `link:` relatif diselesaikan dari workspace konsumen dalam profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang dipublikasikan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal. Bundel meminta override efektif kepada pnpm, memvalidasi nama paket setiap arsip, serta mencatat versi dan SHA-256-nya di `BUNDLE.json`. Tujuan memasang byte yang sama persis. Arsip yang hilang atau arsip di luar workspace sumbernya menggagalkan build alih-alih memilih paket yang dipublikasikan secara diam-diam. Salinan diverifikasi ulang sebelum bundel selesai; mengubah arsip selama pengemasan menggagalkan build. Konten arsip, konfigurasi resolusi, dan lockfile juga ikut serta dalam cache build aplikasi, termasuk penggantian dengan versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama dengan konsumen transitif. Override versi registri juga dipertahankan. Biner khusus platform dipasang di tujuan; pohon `node_modules` macOS tidak pernah disalin ke Linux. Setelah memublikasikan dependensi ke npm, perbarui versi dan lockfile-nya, hapus override arsip lokalnya, dan verifikasi instalasi bersih sebelum deployment.

### Verifikasi dependensi dari registri {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis dengan SHA-512 yang disimpan oleh penerbit. Unggahan yang diterima, tag distribusi, dan tarball yang dapat diunduh dapat menjadi terlihat pada waktu yang berbeda. Unduh berdasarkan nama paket dan versi persis dari cache baru untuk menggunakan indeks yang sama seperti saat instalasi. Jika pembacaan ini mengembalikan `ETARGET` setelah npm menerima unggahan, simpan tanda terima asli dan coba lagi pembacaan seiring pembaruan indeks registri.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registri dan tanda terima persiapan (Omnitron 0.4.47 menyematkan Xec `0.13.11` dan Kysera `0.10.8`). Setelah seluruh batch cocok, perbarui manifes dan lockfile secara bersamaan. Pertahankan pengecualian usia rilis minimum apa pun agar tetap terbatas pada versi paket terverifikasi yang tepat. Jalankan dua build dari checkout bersih terpisah dengan executable Node, versi pnpm, dan target yang sama. Bandingkan runtime, arsip aplikasi, dan aset statis, lalu uji penerimaan arsip yang dihasilkan terhadap runtime target. Pendaftaran rilis aktif tetap merujuk pada digest aslinya.

### Mengikuti transfer jarak jauh {#following-a-remote-transfer}

Buka **Deployments** di workspace proyek atau jalankan `omnitron --json stack progress <project> [stack]`. Setiap permulaan stack jarak jauh menetapkan satu ID operasi untuk provisioning dan pengiriman di seluruh node-nya. Perluas **Detail transfer** untuk menyalin ID tersebut, timestamp, atau rilis yang dipilih. Dua stack yang berbagi host dan nama aplikasi memiliki observasi yang terpisah. Laporan terbaru untuk setiap stack, node, dan aplikasi disimpan dalam memori controller. Controller versi sebelumnya dapat mengirimkan laporan tanpa identitas workspace. Console menyimpan laporan tersebut di balik kontrol eksplisit. Gunakan **Audit** untuk permulaan yang tercatat dan **Releases** untuk bukti mengenai artefak mana yang dimuat oleh sebuah proses.

## Validasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron yang bersisian. Builder rilis mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang disematkan. Perkakas aplikasi dapat menggunakan validasi yang sama melalui titik masuk `@omnitron-dev/omnitron/source-layout` yang hanya untuk Node:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Perencana menolak beberapa root sumber eksternal, target non-workspace, dan tata letak yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa bahwa tautan terpasang dan manifes paket ada. Dependensi yang dipublikasikan tidak memerlukan tata letak checkout bersisian. Jangan mengganti validasi ini dengan batas jumlah tautan yang diizinkan: menambahkan modul framework tidak mengubah apakah suatu tata letak dapat direproduksi.

Saat memverifikasi lockfile pendahulu yang di-patch selama transisi registri terlingkup pertama, `@omnitron-dev/omnitron/source-layout` juga mengekspor `previousPrismLayout(lockfile, selector, digest)` (memerlukan pemilih `'@omnitron-dev/prism@<semver>'` yang persis dan digest SHA-256 64-heksadesimal yang cocok dengan `patchedDependencies` milik lockfile dan `patch_hash` setiap snapshot Prism). `readReleaseGraph` dan `readFrameworkLayout` tetap menolak semua patch `@omnitron-dev/*` lokal pada rilis kandidat.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Verifikasi sistem yang di-deploy {#verify-the-deployed-system}

Atestasi mencatat apa yang diukur oleh probe mengenai sebuah rilis pada stack bernama tertentu.
Keberhasilan build saja tidak membuktikan bahwa aplikasi yang di-deploy berfungsi dengan baik.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` menyiapkan probe milik rilis itu sendiri pada node milik stack dan menjalankannya
di bawah lease deployment-nya. Proyek menyediakan implementasi probe-nya sendiri.
Daemon mencatat hasil serta asal-usul sumber probe tersebut.

Sebagai gantinya, untuk mengirimkan hasil yang sudah dikumpulkan:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan salah satu mode input: `--on-node` atau `--from`. Daemon memeriksa kebaruan
atestasi terhadap riwayat deployment. Kegagalan probe yang tercatat tetap merupakan
kegagalan; menyimpan hasilnya tidak mengubahnya menjadi gate yang lolos.

## Memindahkan rilis antar-mesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` di konfigurasi daemon dan simpan kredensialnya
di dalam vault. Perintah transfer menggunakan penyimpanan artefak:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operasi pull memeriksa rilis yang diterima sebelum membuatnya tersedia secara lokal.
`--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek
ketika penyimpanan ditemukan rusak; ini merupakan operasi perbaikan eksplisit.

### S3 privat pada build node {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder pada mesin yang berbeda. Gunakan endpoint HTTPS-nya jika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang terikat ke loopback, konfigurasikan builder pada host penyimpanan dengan endpoint lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama di konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket penerusan (forwarding socket) privat untuk setiap transfer. CLI, build job, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan penerusan lokal (local forwarding) ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya hanya ke tujuan tersebut. Biarkan sesi shell, penerusan agen (agent forwarding), PTY, dan penerusan jarak jauh (remote forwarding) tetap dinonaktifkan. Kunci privat terenkripsi dapat menamai entri vault di `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui registrasi node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi penulis (writer) hanya pada objek proyeknya dan berikan pembaca (reader) hanya akses yang diperlukan untuk mengambil rilis terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang telah dikonfigurasi. Pemeriksaan ini membaca konfigurasi. Konfirmasikan pengiriman aktual dengan menerbitkan rilis yang sudah diperiksa, melakukan pull pada host lain, dan membandingkan SHA-256 indeksnya. Rute SSH yang tertutup akan membatalkan transfer. Mengulang operasi akan memeriksa indeks S3. Endpoint loopback pada mesin yang berbeda merujuk ke layanan terpisah kecuali rute tersebut dikonfigurasi. Tingkatkan versi semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk penyimpanan bersama, terbitkan kredensial penulis (writer) independen untuk setiap awalan (prefix) proyek dan kredensial baca-saja (read-only) untuk konsumennya. Berikan izin PUT dan GET bersyarat kepada penulis pada objek proyek mereka. Simpan identitas administratif di host penyimpanan. Validasi akses menggunakan rilis sintetis sebelum menetapkan profil kerja. Pembaca harus gagal saat mencoba menulis, builder harus gagal saat mencoba menulis ke awalan proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah melakukan pull pada setiap host yang berpartisipasi dan setelah transfer yang terputus.

Akun OpenSSH khusus penerusan (forwarding-only) dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan penerusan soket Unix dan penerusan balik (reverse forwarding), penerusan agen, X11, serta alokasi PTY untuk akun ini. Terbitkan kunci terpisah untuk setiap node dan pastikan kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan `sshd -T -C` yang efektif dan uji tujuan yang diizinkan maupun yang ditolak. Simpan kredensial SSH dan kredensial S3 di dalam vault node masing-masing.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan bersyarat (conditional writes). Image MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan pada buletin keamanan vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Buletin keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Pertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, perintah prune melaporkan apa saja yang akan dihapus. Melalui RPC (`OmnitronRelease.prune`)
dan di Console **Releases → Prune**, penghapusan memerlukan digest `review` heksadesimal 64 karakter
yang dikembalikan oleh pratinjau (`apply: true` versi lama ditolak) dan mendukung
pembatasan cakupan per proyek. Pemangkasan (pruning) yang diterapkan melindungi rilis yang disebut oleh catatan
deployment terbaru dan pilihan stack yang aktif (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, serta bukti worker
atau konsumen). Jika riwayat tersebut tidak tersedia
atau rilis yang tercatat tidak memiliki identitas, pemangkasan yang diterapkan secara normal akan ditolak. Perlindungan ini
tidak mengatestasi identitas proses saat ini; pertahankan artefak pemulihan secara eksplisit
dan selidiki deployment di luar jalur (out-of-band) sebelum melakukan penghapusan.

Mempertahankan artefak hanyalah satu bagian dari pemulihan. Aplikasi sebelumnya
harus tetap kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

## Integrasi alat proyek {#project-tool-integration}

Probe khusus aplikasi dan alat akun berada di dalam repositori aplikasi.
Omnitron menyediakan transpor node, koordinasi deployment, dan
alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace
berasal dari nama proyek yang terdaftar, diubah menjadi huruf kapital dengan tanda baca diganti
oleh garis bawah (underscore). Nilai menggunakan awalan kontainer aktual milik stack. Proyek
bernama `sample` akan menerima `SAMPLE_PG_CONTAINER`, meskipun
kontainernya menggunakan awalan kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi lahan uji integrasi
tanpa menjadikan identitasnya bagian dari framework.

Alat TypeScript sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini merupakan titik masuk (entry point) server/CLI: jauhkan dari bundel peramban dan biarkan
daemon menyimpan kredensial transpor di dalam vault-nya. Pipeline CLI dan Console reguler
tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah menyiapkan build (staging). Untuk mengetahui apakah Pipeline tersebut
juga mengaktifkan aplikasi yang dimaksud, periksa target yang tersimpan dan
tanda terima eksekusi secara terpisah. Fungsi pembantu (helper) di
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat, tanpa percobaan ulang (retry) atau dependensi. Target mengikat proyek, stack, ID node, commit operator, revisi, dan digest artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang telah ditinjau? | `matchesDeploymentRequest` membandingkan ID run dan ID Pipeline, revisi definisi yang diharapkan, target, serta digest tinjauan opsional. Run berparameter tidak dapat memenuhi syarat. |
| Apakah ia melaporkan aktivasi? | `deploymentConfirmed` mensyaratkan keberhasilan untuk run dan satu langkah Xec tersebut, kode keluar nol, serta baris JSON akhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan bercakupan (scoped discovery).
Fungsi ini menolak baris yang tidak terkait dari pengontrol lama yang mengabaikan cakupan.
Rute yang tersimpan tidak memberikan otoritas apa pun. Untuk status proses saat ini, ikuti
[rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Bangun commit proyek dan runtime yang disematkan (pinned) |
| `omnitron release list` | Tampilkan daftar artefak pengontrol dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Amati penempatan stack, status proses, dan riwayat deployment terpisah |
| `omnitron release show <id>` | Periksa commit, gate, dan artefak |
| `omnitron release attest <id>` | Catat hasil probe untuk sebuah stack |
| `omnitron release push <id>` | Unggah ke penyimpanan artefak yang telah dikonfigurasi |
| `omnitron release pull <id>` | Ambil dan verifikasi rilis yang tersimpan |
| `omnitron release prune` | Pratinjau atau terapkan retensi |

Gunakan `--help` pada sebuah perintah untuk melihat daftar lengkap opsinya.

## Persiapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi
paket dan digest artefak. Menginstal ulang suatu versi paket tidak menghapus
direktori yang sedang berjalan saat ini. Kegagalan transfer, validasi arsip, atau pemeriksaan target
membiarkan file aplikasi yang ada tetap di tempatnya. Rilis terverifikasi (checked release) tidak pernah menginstal
paket saat tiba. Jalur bundel pengembangan lawas yang eksplisit memiliki pemeriksaan instalasi
dan mesin (engine) terpisah; jalur tersebut bukan merupakan cadangan (fallback) untuk rilis terverifikasi yang ditolak.

Tanda terima instalasi mencatat SDK aplikasi dan payload yang tidak berubah,
identitas produsen dan konsumen, target eksekusi persis, serta pengikatan pemilik
fisik. Penggunaan ulang tanda terima milik pemilik lain ditolak meskipun byte SDK-nya
cocok. Persiapan tidak mengevaluasi modul aplikasi. Entri yang terpasang
harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip;
tanda terima yang hilang atau dimodifikasi tidak dapat mengubahnya secara diam-diam menjadi aplikasi pengembangan.

Untuk setiap node, semua artefak yang dipilih harus berhasil diinstal dan dimigrasi sebelum menerbitkan definisi boot baru. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi yang berhasil sebelumnya mungkin sudah ter-commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel mundur (backward-compatible) dan cadangan basis data yang terverifikasi.

Penerbitan mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis kontrak peningkatan host (host-upgrade) eksplisit sambil mempertahankan hook-nya, dan menulis file boot privat melalui penggantian file secara atomik. Snapshot registrasi privat pada node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan penerbitan/registrasi. Penerbitan multi-file dapat terputus; pemeriksaan pra-penerbangan (preflight) peningkatan host menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi itu sendiri tidak membuktikan bahwa proses yang berjalan telah dikembalikan (rolled back); periksa kesehatan aplikasi dan hasil deployment.

### Bangun mendahului checkout yang sedang berjalan {#published-source}

Misalkan sebuah checkout terdaftar yang bersih perlu tetap berada pada revisi A sementara
cabang (branch) yang diterbitkan sudah siap untuk revisi B. Untuk satu operasi `xec update stack-auto`,
letakkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah.
Objek ini memerlukan tepat tiga kolom (field).

| Kolom | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Cabang yang di-checkout, ref cabang lokalnya, dan HEAD harus sesuai. |
| `commit` | SHA lengkap dari B, commit berbeda yang merupakan turunan dari A. Ref pelacakan remote lokal (local remote-tracking ref) dan cabang yang diiklankan oleh remote harus sama-sama menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL pengambilan (fetch URL) yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL pengambilan dan satu URL dorong (push URL) yang identik. |

Penerbit (issuer) membangun snapshot bersih dari ref pelacakan yang terverifikasi, membiarkan
checkout terdaftar beserta dependensinya tetap di tempatnya. Perubahan pada salah satu
revisi atau remote sebelum pengiriman (dispatch) akan memblokir pembaruan. Pertahankan kebijakan yang sama
untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang.
Perubahan cabang di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang telah dikirim
berjalan atau tidak. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti cabang
lokal. Untuk serah terima backend (backend handoff), verifikasi secara terpisah setiap
[tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Pengujian selektif, build issuer, dan bundel offline {#selective-tests-and-issuer-builds}

- **Pratinjau dan eksekusi pengujian selektif:** lihat pratinjau gerbang pengujian
  mana yang akan dijalankan oleh build pada revisi yang disematkan sebelum memulainya:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (meneruskan `--test-scope <digest>` yang dikembalikan akan mengikat build ke pilihan
  persis tersebut; perhatikan bahwa shallow clone tanpa riwayat `--test-base` tidak dapat
  membuktikan set yang terdampak). Proyek yang mengimplementasikan gerbang selektif mengekspos
  `scripts/gates.mjs --only=...`. Stack yang mengimpor artefak produser juga dapat
  memberlakukan `release.requiredProducerGates` di `StackReleaseRequirements`.
- **Build issuer dan bundel registri offline:** delegasikan pembuatan rilis ke
  node issuer yang terdaftar dengan `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (atau periksa rencana build dengan `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Untuk build issuer Linux x64 tanpa akses registri langsung, sediakan mirror
  offline terverifikasi melalui `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifikasi subtree web offline dan `sourceStamp` native:**
  `inspectReleaseArtifact` memverifikasi baik `subtree: { directory, manifestSha256, artifactSha256 }`
  untuk build web statis maupun `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) untuk artefak native.
- **Adopsi SDK yang di-vendor dan persiapan rollback:** vendor revisi Omnitron yang bersih
  dengan `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  dan adopsi melalui `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Sebelum mengalihkan stack konsumen ke rilis SDK registri baru, siapkan snapshot
  rollback-nya dengan
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  lalu periksa token yang disiapkan yang dihasilkan dengan
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` dan `--check` bersifat saling eksklusif, dan `--previous` memerlukan
  `--registry-artifacts`).

### Pool aset statis imutabel {#immutable-static-asset-pools}

Untuk mencegah `ChunkLoadError` saat pengguna tetap membuka tab di seluruh deployment
frontend, simpan aset ber-hash sebelumnya di pool aset imutabel host pada
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Setiap permintaan mendeklarasikan pemilik `(project, stack, app)` dan manifes SHA-256
direktori lengkap. Publikasi menolak tabrakan URL dengan byte yang berbeda,
mencatat manifes tertunda yang tahan lama untuk pemulihan crash, dan menyajikan respons
`404` asli dengan `Cache-Control: no-store` untuk aset yang tidak ada (bukan fallback
HTML SPA). Skrip deployment sisi server dapat menggunakan `RemoteDeployer.carryPreviousBuildForward`
(cakupan pemilik), `immutableAssetsRoot(owner)`, `publishLocalAssets`, dan
`verifyLocalAssets` (`LocalAssetProof`) dari
`@omnitron-dev/omnitron/operations`.

### Menyiapkan gateway saat situs lama melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta staging selama pengiriman Files **pertama**.
Dari checkout pengontrol yang sudah di-build dengan kebijakan aplikasi yang telah ditinjau,
berhenti pada persiapan untuk memeriksa hasilnya sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Persiapan memverifikasi pohon kandidat sementara situs asli tetap aktif.
Persiapan yang sudah ada mempertahankan input aslinya. Saat aktivasi, transisi
`preserve` memeriksa infrastruktur yang berjalan serta pohon sumber dan target yang
telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang ada, kedua peer harus mendukung
`--stage-gateway-lua`. Sertakan opsi tersebut bersama `--stage-direct-gateway` pada
persiapan pertama. Hanya satu file reguler `lua/<name>.lua` dengan mode `0644`
yang boleh berubah di pohon yang di-mount. Direktori tersebut harus tetap di-mount
read-only di kontainer gateway yang sama.

Selama penghentian yang dipertahankan, penerima memverifikasi byte yang di-mount, menguji
konfigurasi, dan mengizinkan satu kali reload setelah validasi. Penerima harus mengamati
worker pengganti yang stabil di bawah master yang sama. Pemagaran pemeliharaan gateway
menggunakan compare-and-set Lua Redis pada kunci deploy dan notice, dan baik upgrade
host maupun rollout aplikasi memverifikasi `/` dan `/api/main/health` (mensyaratkan JSON
`status: "online"` dan menolak fallback HTML SPA) di bawah satu generasi gateway
dan token probe. Pengiriman rollout aplikasi menggunakan
`OmnitronProject.dispatchReviewedRelease` (mengikat penghitung percobaan pengontrol sekali pakai
sehingga pengiriman yang terputus dapat dilanjutkan satu kali dengan aman, mensyaratkan 3 observasi
sehat baru yang berjarak minimal 5 detik dan memverifikasi handle `builder.sdk` serta
pool worker); deployment Linux tanpa pengawasan juga dapat dijalankan melalui
`pnpm exec xec update deploy <policy>`. Jika balasan tidak ada atau worker
menyimpang, pertahankan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi
operasi sebelum melakukan tindakan lain. Jangan ulangi reload.

Jika unggahan gateway langsung ditolak sebelum publikasi, CLI penerima keluar
dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa mengubah
pemilih aktif atau aplikasi yang berjalan. Baik pengontrol maupun CLI penerima
dapat meninjau satu percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hilangkan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec
memulihkan input staging asli dari jurnal persiapan. Peninjauan memverifikasi
permintaan asli, kedua pohon aplikasi yang terpasang pada penerima, pemilih aktif,
dan bukti penolakan (protokol 1 memeriksa satu unggahan yang ditolak dan belum tersentuh
yang cocok dengan ukuran arsip dan SHA-256; protokol 2 memverifikasi segel penolakan
bertipe). Percobaan ulang hanya melakukan staging pohon statis tanpa menginstal ulang aplikasi,
mengalihkan pemilih, atau memuat ulang gateway.

Untuk stack working-tree lokal dengan kontainer yang dipertahankan, lihat
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) untuk meninjau dan
membuktikan satu perubahan lokal `lua/*.lua` terhadap commit Git dan file yang di-mount secara langsung.
Setelah cold boot pada stack lokal yang dinonaktifkan tanpa monitor infrastruktur
aktif, tinjau terlebih dahulu kontainer yang dipertahankan dengan
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (yang
menandai `coldGateway: true` dan memerlukan `--review <digest>` eksplisit untuk mencatat
`retainedGatewaySha256`), lalu jalankan
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Mengonfirmasi gateway dingin mempertahankan aplikasi tetap berhenti (`savedStart: null`,
`launch: "separate-review-required"`) dan tidak mengotorisasi peluncuran, pembaruan SDK,
pencadangan, atau migrasi basis data.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik imutabel.
Pilih satu ID node atau `--local` dan berikan `--request` beserta pemilik dan
inventaris sumber yang disematkan. Tanda terima melaporkan file yang ditambahkan dan digunakan kembali.
Hal ini dapat menjaga chunk ber-hash lama tetap tersedia bagi browser di seluruh peralihan.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun
layanan terdaftar dengan deskriptor arsip `0600` privat (`O_CREAT|O_EXCL|O_NOFOLLOW`,
batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum publikasi:
`omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terpasang dan
bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan
direktori kunci privat, `omnitron fleet receive-static` mengalirkan dan memvalidasi
arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan
secara read-only, `omnitron fleet select-static` memeriksa atau mengalihkan pemilih langsung,
dan `omnitron fleet gateway-operation` menangani publikasi yang disetujui. Jalankan
alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat
[panduan upgrade host](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md).

Untuk migrasi PostgreSQL aditif yang memerlukan staging rilis pengembalian SDK yang
kompatibel dan sama (`xec recovery-handlers`), memverifikasi program migrasi registri
historis (`reviewRegistryCliRelease`), dan mengoordinasikan pemilik data PostgreSQL
terdaftar (`xec migrate-release`), lihat
[Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

### Verifikasi startup daemon berikutnya {#verify-daemon-startup}

Sebelum upgrade daemon terkontrol, Omnitron membandingkan inventaris yang melayani dengan konfigurasi yang akan dimuat daemon baru dari disk. Aplikasi yang hilang atau jalur rilis yang usang menggagalkan preflight sebelum menghentikan daemon. Executable Node aktual dari daemon yang di-fork diambil dan digunakan kembali untuk restart terkontrol, tanpa mengubah tautan Node global host. Upgrade systemd mempertahankan pengikatan runtime unit yang diambil. Pemeriksaan kesehatan khusus aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime menggunakan Node 22.23.4 secara default. Runtime yang ada tidak diganti secara global oleh deployment. Periksa kompatibilitas engine aplikasi dan gunakan konfigurasi runtime atau supervisor yang tercakup secara eksplisit saat meng-upgrade host yang menjalankan perangkat lunak lain.
