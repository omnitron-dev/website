---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artifak, lakukan atestasi pada stack, dan pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "4c7f32cea79de756"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan proses membangun artifak dari men-deploy-nya. Sebuah rilis mencatat **project commit** dan **Omnitron commit** yang digunakan untuk membangun aplikasinya. Build berjalan di clone yang bersih dan menyimpan gate, artifak, serta manifesnya.

## Pengembangan SDK lokal dan deployment registry {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registry](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan reader terpisah kepada build runner. Verifikasi bahwa versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang tepat di katalog pnpm Anda dan lockfile registry yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan hook pnpm kecil untuk repositori consumer. Commit hook tersebut dan lockfile-nya yang diperbarui. Hentikan aplikasi working-tree sebelum mengganti dependensi terpasangnya. Dari workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah tersebut membangun paket yang dipilih dan memverifikasi resolusi fisiknya di seluruh importer workspace. Profil privat di bawah `.omnitron/dev-sdk` menyediakan override lokal dan pnpm lock untuk instalasi normal, perintah pengujian, dan IDE. Biarkan perintah tetap berjalan saat mengedit platform. Perintah ini memantau perubahan sumber, menunggu build yang berhasil, lalu me-refresh aplikasi online yang terdampak yang kebijakan watch-nya diaktifkan di stack lokal bernama tersebut. Frontend Vite dapat menyajikan modul ter-build dari paket yang dipilih melalui jalur HMR normalnya. Hilangkan `--stack` untuk menangani reload aplikasi sendiri. Gunakan `--no-watch` untuk memasang profil secara terpisah. Lanjutkan dengan `omnitron sdk dev --stack dev`. Pilihan yang disimpan tetap bertahan, tetapi watcher adalah proses foreground: ia berhenti ketika perintah tersebut keluar.

Mengubah pilihan terlebih dahulu mempertahankan instalasi dependensi saat ini dan output build di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari backup database aplikasi: ini memungkinkan `sdk recover` memulihkan byte SDK sebelumnya yang persis sama tanpa rebuild atau resolusi dependensi lain. Letakkan cache pada volume pengembangan dengan ruang yang cukup untuk byte tersimpan yang dilaporkan. Rebuild one-shot eksplisit atau start yang ditinjau juga mempertahankan salinan pemulihan ketika pilihan sudah aktif. Hit cache Turbo tetap dapat mengganti file di direktori output.

Untuk pohon `node_modules` berukuran `8 MiB` atau lebih, snapshot pemulihan dev dan registry menggunakan **format image pemulihan SDK 1** — dua file privat (`data` sebagai stream sekuensial dan `index` yang mencatat digest SHA-256 per halaman, digest file, mode, stempel waktu, direktori, dan symlink). Memulihkan snapshot format-1 memerlukan CLI yang mendukung format image 1 (snapshot direktori sebelumnya tetap dapat dibaca). `omnitron sdk dev --prepared` membaca instalasi langsung dan image pemulihan secara bersamaan, `preflightRuntimeRegistrySdks` memeriksa status Git sejak awal, memverifikasi hingga tiga root SDK independen secara bersamaan (`REGISTRY_PROJECT_CONCURRENCY = 3`) dengan pemeriksaan ulang tautan registrasi lintas-peer pada setiap penyelesaian dan sebelum setiap slot baru, membagikan bukti arsip terurai yang deterministik (`archiveScope`) di antara para reader, serta membiarkan penelusuran direktori yang panjang meminjam worker thread yang menganggur secara dinamis pada batas run (`>= 128` entri tersisa) saat pemeriksaan yang lebih singkat selesai.

Mulai Omnitron 0.4.13, setiap baris progres SDK menyebutkan fase berikutnya dan memberikan durasi fase yang telah selesai bersama total waktu yang berlalu. Inventarisasi mengukur file yang dipilih. Retensi menyalinnya dan memeriksa salinannya. Verifikasi memeriksa ulang file asli dan menyimpan bukti pemulihan. Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan file, pemeriksaan input, hashing tanda terima, verifikasi arsip, dan salinan independen berjalan dengan konkurensi terbatas (penyalinan pohon sibling paralel di seluruh jalur bersama, hashing worker-thread yang dapat dibatalkan untuk pohon yang tidak sepele, dan anggaran deskriptor file bersama selama verifikasi arsip framework terpasang). Baris progres melaporkan file reguler yang selesai, tautan simbolik, dan MiB logis paling banyak sekali setiap 2 detik selama `retain` dan sekali saat `verify` (mencakup byte logis termasuk kandidat cache yang dibuang dan file yang di-clone, bukan penggunaan disk fisik). Bukti mencatat konten, mode, dan tautan simbolik dalam urutan deterministik. Jika penyalinan gagal, semua writer aktif selesai sebelum direktori staging privat dihapus. Pemulihan menolak pengeditan asing atau penulisan yang terputus yang kepemilikannya tidak dapat dipastikan. Hentikan consumer sumber sebelum pemulihan; timeout bukanlah bukti bahwa writer lama telah berhenti.

Untuk stack working-tree yang sengaja dihentikan, pastikan terlebih dahulu bahwa penghentian terakhirnya mempertahankan infrastruktur. Dapatkan tinjauan start baru pada status yang dihentikan tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu start untuk penghentian tersebut. Generasi aplikasi terkonfirmasi pertama menetapkan tanda terima SDK. Jika balasannya hilang, periksa status yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola HMR-nya sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk satu start yang ditinjau.

`omnitron --json sdk status` melaporkan origin aktif dan jumlah impor terverifikasi. Tambahkan `--explain` untuk diagnostik offline yang membandingkan metadata registry lokal, revisi/pohon checkout, lockfile/input, versi SDK yang diselesaikan, dan `previous.identity` (mengidentifikasi tanda terima macOS yang lebih lama sebagai `device-changed-without-uuid` — tanda terima macOS baru mengikat UUID volume APFS + inode sehingga remount tetap dapat diverifikasi, dan `verifyPreparedRegistryInputs` mendukung migrasi dari tanda terima nomor perangkat yang lebih lama) tanpa menghubungi pemilik eksekusi (`admission: "not-checked"`).
Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada terhadap generasi pemilik saat ini, termasuk rantai pembaruan runtime `local-sync` yang diterima yang diverifikasi melalui baseline `registrySdk` read-only yang dicatat selama persiapan runtime lokal yang ditinjau (yang menyelesaikan batas `registeredPath` tertaut ke `root` fisiknya dan tidak pernah memutasi tanda terima instalasi atau mengotorisasi pemilihan/pemulihan SDK).
Untuk mengonfirmasi satu peluncuran `preserve` baru (atau perubahan yang terbatas pada `staticCheckoutFiles` yang dideklarasikan) pada SDK registry yang diterima dan tidak berubah tanpa menyentuh stack lain, jalankan `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]` (atau `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Revisi repositori consumer di `sdk reattest` dan transisi SDK menerima ID objek Git huruf kecil penuh dalam **SHA-1 (40 hex)** atau **SHA-256 (64 hex)** yang cocok dengan `--show-object-format=storage` — hash yang disingkat dan tag ditolak, kedua checkout dalam transisi atau tinjauan statis harus menggunakan format objek consumer yang sama, dan revisi framework/runtime (`--omni-commit`, `--reader-commit`, `framework`) tetap berupa SHA-1 40 karakter.
Saat memeriksa proyek lokal peer yang menyematkan pnpm berbeda selama `sdk registry --prepare/--check/--review`, tetapkan `OMNITRON_SDK_INSPECTION_PNPM` ke jalur eksekutabel pnpm absolut. Pada transisi registry tercakup **pertama** (`omnitron sdk registry --previous-registry-artifacts --stack <name>` dengan `--prepare` atau `--prepared --start-stopped` dan tanpa tanda terima peluncuran SDK sebelumnya), perencana dapat mempertahankan satu patch `@omnitron-dev/prism@<semver>` yang di-commit persis di bawah `patches/<name>.patch` (blob Git reguler `<= 1 MiB`, direferensikan oleh `pnpm-workspace.yaml` dan disematkan oleh SHA-256 di lockfile) untuk rollback setelah verifikasi in-memory yang ketat atas penggantian teks LF yang persis di hingga 16 file `dist/**/*.js` / `dist/**/*.d.ts` (total `<= 8 MiB`); patch terverifikasi muncul di bawah `plan.before.rollbackPatch` (tercakup oleh digest tinjauan), sementara rilis kandidat harus berpindah ke versi `@omnitron-dev/prism` dan commit framework yang berbeda dengan **tanpa** patch `@omnitron-dev/*`. Lihat [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/SDK-REATTEST.md).
Setelah menghentikan aplikasi yang menggunakan dev SDK, pilih perintah yang sesuai dengan distribusi di lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi terpasang dan SHA-512 cocok dengan frozen registry lockfile. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, file paket terpasang, dan dependensi framework transitif cocok. |

Tetapkan `omnitron.release.frameworkInput` di manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut bagi build rilis. Untuk rilis vendored, berikan revisi framework penuh dengan `--omni-commit` dan repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum memasang proyek. Gunakan `omnitron sdk recover` jika peralihan distribusi terputus.

## Membangun ulang artifak {#rebuilding-an-artifact}

Build yang ditargetkan menyelesaikan nama stack yang sama dengan daemon. Ia membaca `omnitron.stacks.json` dari direktori terdaftar di checkout yang bersih, lalu menerapkan deklarasi dari file ekosistem dengan prioritas pada tabrakan nama. Pemilihan artifak, program migrasi database, dan file statis gateway menggunakan peta yang telah diselesaikan tersebut. File stack yang tidak valid menghentikan build.

Daftarkan direktori yang berisi konfigurasi ekosistem. Builder meng-clone seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini dari jalur terdaftarnya. Dimulai dari sana, ia menemukan `pnpm-lock.yaml` terdekat yang di-commit hingga ke root repositori. Direktori lockfile tersebut memiliki instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang dapat berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di `project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi bootstrap. Selama pemaketan, builder menyelesaikan titik masuk publiknya di dalam grafik aplikasi terpasang. Dependensi Titan yang hanya disediakan oleh workspace induk gagal dalam pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang di-commit serta manajer paket yang disematkan. Commit proyek di seluruh build, resolusi workspace, pratinjau pengujian (`previewTests`), inspeksi artifak, kualifikasi pemulihan (`probeCommit`), penempatan jarak jauh, dan dialog Console menerima OID Git huruf kecil penuh dalam **SHA-1 (40 hex)** atau **SHA-256 (64 hex)** (`isGitOid` diekspor dari `@omnitron-dev/omnitron/release-reading`), diberlakukan dengan `--no-replace-objects`, kesetaraan commit yang persis (sehingga commit SHA-1 40-hex tidak dapat mencocokkan awalan commit SHA-256 64-hex), dan format objek yang cocok antara `projectCommit` dan `testBase`; commit framework tetap berupa SHA-1 40 karakter. Stempel waktu build dalam paket framework bersih adalah waktu commit; catatan rilis merekam kapan build benar-benar berjalan. Ekspor sumber tanpa metadata Git dapat menyediakan `SOURCE_DATE_EPOCH` dalam detik Unix bulat untuk stempel build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan dipaketkan secara independen serta memverifikasi bahwa mengubah isi file atau izin eksekusi akan mengubah hash.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut tidak dengan sendirinya mengidentifikasi proses yang sedang berjalan, atau membuktikan bahwa dependensi native yang dibangun untuk macOS akan berjalan di Linux. Gunakan tanda terima peluncuran dan runtime tujuan saat memeriksa sebuah stack.

### Pilih penyimpanan build {#choose-build-storage}

Builder bawaan, katalog rilis, inspeksi artefak, dan pembersihan (*pruning*) menggunakan
`OMNITRON_RELEASES_DIR` yang sama. Tanpa variabel ini, rilis disimpan di
`$OMNITRON_HOME/releases` (bawaan: `~/.omnitron/releases`). Atur variabel ini di
environment controller maupun CLI untuk menempatkan checkout sumber,
dependensi build yang terinstal, log, dan artefak pada disk khusus.

Buat direktori pada disk build yang sudah di-mount terlebih dahulu. Sebagai contoh:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus berupa path absolut dan sudah ada. Disk yang tidak tersedia
akan menggagalkan operasi; Omnitron tidak membuat path mount pengganti atau beralih
ke disk sistem. Output build sementara menggunakan direktori privat yang unik
di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows).
Setiap proses anak menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan
pembatalan akan menghapusnya. Penghentian paksa proses build dapat meninggalkan
data sementara. Jaga agar path root sementara tetap pendek saat pengujian membuat soket
Unix. `--keep-source` mempertahankan checkout sumber, tetapi tidak untuk file sementara.

Pemilihan penyimpanan ditentukan oleh host. Penimpaan environment per-build tidak dapat
mengubah path ini. Mengubah direktori tidak memigrasikan katalog yang sudah ada:
pertahankan artefak dan registrasinya, serta koordinasikan relokasi apa pun dengan
build dan deployment yang aktif. Controller yang sedang berjalan harus menerima pengaturan
yang sama melalui aktivasi normal yang telah ditinjau.

### Kualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Instal dependensi di setiap checkout menggunakan target Node dan versi pnpm
yang disematkan oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke seluruh
`node_modules` milik checkout lain juga menggunakan kembali status workspace dan tautan
checkout tersebut; lockfile yang cocok saja tidak menjadikannya instalasi milik checkout ini.
Sebagai gantinya, bagikan [content-addressable store](https://pnpm.io/symlinked-node-modules-structure)
milik manajer paket. Pada checkout baru, jalankan pemeriksaan yang dideklarasikan proyek secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi ketika store sudah berisi setiap paket yang
diperlukan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan lockfile, pemeriksaan
integritas arsip, dan skrip build yang diizinkan tetap utuh. Menjalankan biner pengujian
dasar secara langsung dapat membantu mendiagnosis kegagalan, tetapi tidak membuktikan bahwa
titik masuk manajer paket normal telah lulus. Dependensi native harus cocok dengan Node,
sistem operasi, dan arsitektur yang dipilih.

Pemeriksaan salinan kerja mencakup file yang ada selama eksekusi tersebut. Untuk sebuah rilis,
commit sumber yang dimaksud dan gunakan builder yang ada. Builder membuat klon baru,
menginstal dari frozen lockfile, serta mencatat gate dan artefak yang dideklarasikan.
Untuk arsip framework yang di-vendor, berikan revisi sumber lengkapnya beserta repositori lokal
yang memuatnya; builder mereproduksi dan memverifikasi byte-nya.
Reproduksi mengeksekusi `pnpm run build` yang dideklarasikan framework, termasuk semua
langkah pembuatan/deklarasi tambahan, dengan pembacaan cache Turbo dinonaktifkan. Langkah ini
tidak menggantikannya dengan daftar tugas parsial. Hasilnya harus cocok dengan SHA-512 setiap
arsip yang di-commit sebelum instalasi aplikasi atau gate dijalankan.
Repositori Git lokal merupakan sumber yang didukung dan tidak memerlukan push.

Build paket SDK saat ini me-resolve kompiler dari lockfile workspace. Untuk
SDK historis, simpan alat build yang diperlukan oleh revisi tersebut pada `PATH` builder
yang terisolasi. Jika skrip build-nya memanggil `npx`, sertakan npm CLI yang dibundel
bersama distribusi Node.js yang disematkan. Jalankan build yang dideklarasikan paket pada
image yang sama, dengan `PATH` dan kebijakan jaringan yang sama, sebelum mengkualifikasi rilis
penuh. Tanda terima untuk build penuh mengidentifikasi artefak yang dihasilkan.

Direktori controller yang terisolasi menjaga registrasi dan output kualifikasi tetap terpisah
dari registri controller yang sedang berjalan. Buat direktori baru untuk percobaan tersebut,
biarkan daemon-nya tetap berhenti, dan gunakan direktori yang sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat bersarang di dalam
monorepo. Deklarasikan gate melalui `omnitron.release.gates` di `package.json`
workspace atau `scripts/gates.mjs` yang sudah ada (yang harus berupa blob Git reguler
pada commit yang disematkan), jangan pernah keduanya. Opsional
`omnitron.release.gateTimeoutMinutes` memetakan nama `omnitron.release.gates` yang
dideklarasikan ke batas waktu dalam satuan menit bulat (`1..1440`, bawaan `120` menit, dicatat pada
setiap `GateOutcome.timeoutMs`). Builder memverifikasi nama gate `package.json`,
batas waktu, input Git `omnitronEsbuildRecovery`, dan isi skrip — serta keberadaan/tipe `scripts/gates.mjs` — terhadap
commit Git yang disematkan setelah instalasi dan sebelum **setiap** skrip gate sehingga
hook siklus hidup tidak dapat mengubah kebijakan gate setelah checkout. Tanpa keduanya,
manifes mencatat `not-run`; sebuah artefak bukanlah bukti bahwa pengujian telah lulus.
`OMNITRON_HOME` mengisolasi status controller, bukan basis data pengujian, port aplikasi,
atau layanan eksternal. Konfigurasikan hal-hal tersebut secara terpisah untuk pemeriksaan proyek.

### Pertahankan semantik resolusi manajer paket {#keep-package-manager-resolution-semantics}

Rilis yang telah diperiksa mempertahankan graf dependensi produksi yang diinstal dari lockfile bekunya (frozen lockfile). Penggunaan ulang build melakukan hashing terhadap aturan override pnpm yang berlaku, urutannya, dan isi arsip override lokal. Oleh karena itu, file berkualifikasi versi, alias, pemilih khusus induk (parent-specific selectors), dan penghapusan dependensi berpartisipasi dalam identitas build yang sama tanpa dikonversi ke aturan manajer paket lain. Mengubah byte arsip pada path yang sama akan membatalkan penggunaan ulang; checkout identik pada path sementara lainnya tidak membatalkannya. Arsip override lokal harus tetap berada di dalam workspace yang dipilih dan mempertahankan byte terverifikasinya.

Bundel sumber yang dapat diinstal oleh npm merupakan keluaran yang berbeda. Bentuk override yang didukungnya lebih sempit. Secara khusus, `parent>child` milik pnpm menargetkan turunan langsung (immediate child), sedangkan override bersarang npm juga memengaruhi turunan yang lebih dalam. Omnitron menolak konversi yang tidak didukung alih-alih memperluas efeknya. Arsip lokal berkualifikasi versi juga memerlukan path rilis yang telah diperiksa:

```bash
omnitron release build <project>
```

Perintah ini mengemas graf terinstal yang telah diverifikasi untuk target yang dipilih. Ini tidak melonggarkan pemeriksaan sumber, lockfile, arsip, maupun penerimaan runtime. Lihat [semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides) dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bawaan.

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi asal-usul (provenance) build publik di CLI, Console, dan manifes yang diekspor. Gunakan Git credential helper atau SSH agent untuk autentikasi. Build rilis menolak URL remote yang berisi informasi pengguna HTTP, kata sandi, parameter kueri, atau fragmen sebelum melakukan kloning atau mencatat alamat tersebut. Nama pengguna SSH biasa dan path repositori lokal tetap didukung.

Manifes yang sudah ada tetapi tidak aman atau cacat dilaporkan sebagai **invalid manifest**, disertai alasan penolakan yang aman; manifes tersebut tidak ditampilkan sebagai build yang belum selesai. Katalog menahan metadata mentahnya, termasuk manifes produser yang disematkan. Pemeriksaan penerimaan memeriksa identitas yang sama tanpa mengubah byte yang disematkan. Pulihkan manifes asli yang terverifikasi atau buat rilis baru dengan remote bebas kredensial; mengedit manifes yang dipilih akan membatalkan digest-nya.

### Operasi proyek independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build** di Console. Keduanya mengirim ke layanan Netron yang sama. ID job yang dikembalikan mengidentifikasi pekerjaan tersebut di seluruh klien. Menutup klien akan membiarkan job tetap berjalan di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terinstal, slot build, dan dukungan publikasi. Dialog build Console membaca kapabilitas yang sama dan menghormati controller versi lama yang hanya memiliki satu builder eksklusif. Proyek yang berbeda dapat menjalankan build secara bersamaan. Pengiriman duplikat ditolak dengan menyertakan ID job yang sudah ada. Gunakan ID tersebut untuk mengikuti atau membatalkan job. Secara default controller memulai hingga dua build, atau satu pada builder ber-CPU tunggal. Atur `releaseBuildConcurrency` di konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan job yang sedang mengantre akan menghapusnya sebelum instalasi atau eksekusi. Setiap job yang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya sendiri.

Job yang mengantre dan berjalan muncul di tampilan **Releases** proyek. Workspace global menampilkan job aktif di seluruh proyek. Operator dapat membatalkan satu job. Viewer dapat memeriksa progresnya. Override environment memerlukan akses administrator. Riwayat job menyimpan nama environment dan menghilangkan nilainya. Setelah controller dimulai ulang, manifes final akan memulihkan hasilnya. Job yang tidak lengkap diidentifikasi sebagai terhenti (interrupted) dan tersedia untuk inspeksi. Gunakan pengiriman baru untuk mencobanya kembali.

#### Deploy rilis yang memenuhi syarat {#deploy-a-qualified-release}

Lakukan build pada mesin yang sesuai dengan target eksekusi, termasuk executable Node, ABI, dan libc. Titik masuk `release build` foreground mendukung builder CI terisolasi tanpa controller yang aktif. Penyimpanan rilis bersama yang kompatibel dengan S3 dan telah dikonfigurasi membawa rilis yang memenuhi syarat antara builder dan controller. Indeks dipublikasikan setelah semua byte tiba. Writer saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan S3 PUT kondisional. Publisher konkuren dengan build berbeda di bawah ID yang sama tidak dapat menimpa payload yang menang. Pengukuran konkuren dari build yang sama digabungkan (merge) ke indeks saat ini. Reader memverifikasi setiap payload dan manifes sebelum menginstal rilis.

Tingkatkan versi controller yang mempublikasikan atau menarik dari penyimpanan bersama sebelum mengaktifkan penulisan format 2. Reader saat ini juga menerima format 1. Indeks lama yang tidak berubah tetap berada dalam format 1. Memperbarui isinya atau menjalankan perbaikan (repair) akan mempublikasikan snapshot format 2 yang terverifikasi. Aplikasi yang sudah terinstal menggunakan pilihan lokalnya. Endpoint S3 harus mendukung PUT kondisional dan ETag yang kuat (strong ETags).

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

**Releases → Build a release** menawarkan **Publish verified build to shared store** ketika controller mengiklankan tujuan yang telah dikonfigurasi. Kedua klien mengirimkan job yang sama. Publikasi dimulai setelah semua gerbang verifikasi (gates) lulus dan artifak yang diminta selesai di-build. Tanda terima akhir mencakup SHA-256 indeks. Jika controller kehilangan balasan, periksa job dan gunakan `release push <id>` untuk merekonsiliasi build yang telah selesai. Builder terisolasi tetap dapat menjalankan build foreground dan memublikasikan direktorinya yang telah diperiksa dengan `release push` dari mesin yang terkonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID rilis yang tepat. Pemeriksaan awal bersifat hanya-baca (read-only). **Fetch and verify** mentransfer rilis yang hilang ke dalam katalog controller dan mengulang pemeriksaan penerimaan target. Persiapan juga menata (stage) arsip yang terinstal untuk stack lokal. Operator pada stack berbeda yang meminta rilis hilang yang sama akan berbagi unduhan tersebut. Direktori lokal yang tidak lengkap tetap dibiarkan utuh untuk investigasi. Perintah `stack start --release` eksplisit dapat mengambil langsung dari penyimpanan yang dikonfigurasi. Pelanjutan otomatis menggunakan pilihan yang terinstal.

Selama proses start, CLI interaktif dan Console menampilkan perubahan observasi node dan aplikasi untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack sementara eksekusi terus berjalan. Transfer yang selesai atau feed progres yang tidak tersedia tidak menandakan proses start telah tuntas. Setelah deployment, periksa tanda terima peluncuran (launch receipts) dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi penerimaan dan start yang sama. Periksa kompatibilitas basis data dan simpan titik pemulihan khusus stack ketika migrasi mengubah data yang dipersistensikan.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node yang terpisah (disjoint), proyek di-deploy secara independen. Deployment immutable menunggu hingga lima menit untuk writer yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 di deklarasi stack. Nilai nol langsung melaporkan kontensi. `stack progress` dan tampilan deployment Console menampilkan node yang sedang terpakai dan stack yang memegangnya. Node lain yang telah diakuisisi akan dilepaskan selama menunggu. Pemeriksaan penerimaan baru mendahului mutasi pertama setelah kontensi. Perintah jarak jauh (remote command) yang belum terselesaikan memerlukan inspeksi. Semua node target harus dapat dijangkau untuk memperoleh lease mereka bagi deployment immutable.

Desain control-plane menjelaskan batasan kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multiproyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa provenance migrasi {#inspect-migration-provenance}

Artifak aplikasi mencatat paket Git pemiliknya di `artifacts[].packageSource`. Peta `migrations` mengidentifikasi file migrasi yang dilacak; `migrationPrograms` mengidentifikasi modul entri yang dideklarasikan secara eksplisit, termasuk registri yang nama filenya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat path sumber, Git blob dan SHA-256, serta path terkompilasi dan SHA-256 dari closure terkemas yang sebenarnya. Builder menggunakan kepemilikan basis data dan override stack yang sama dengan deployment. Dengan `--for <stack>`, builder mencatat deklarasi stack tersebut. Tanpa stack yang dipilih, builder menggabungkan stack yang terkonfigurasi dan menolak binding yang berkonflik. Builder memverifikasi file fisik dan byte sumber yang telah di-commit tanpa mengevaluasi kode aplikasi atau migrasi.

Provenance program tidak membuktikan migrasi mana yang telah dijalankan di basis data, dan juga tidak menginventarisasi setiap file sumber yang diimpor. Registri dapat berubah saat menambahkan migrasi; sidik jarinya (fingerprint) terpisah dari peta file migrasi yang immutable. Runner Kysera bersama tetap bertanggung jawab membandingkan isi migrasi yang diterapkan dengan riwayat basis data. Aplikasi yang diimpor mempertahankan catatan produser. Catatan yang hilang pada artifak lama berarti **unknown**, dan peta file migrasi yang kosong tidak membuktikan ketiadaan program migrasi.

### Periksa arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik masuk publik `@omnitron-dev/omnitron/release-archive` saat perkakas perlu memeriksa modul terkompilasi, biner native, atau aset statis secara luring (offline):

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

Dapatkan `trustedManifestSha256` dari pilihan rilis yang telah ditinjau, secara independen dari penyimpanan yang diperiksa. Hasilnya mencakup artifak konsumen, produser dan target aslinya, closure terverifikasi, serta ukuran dan SHA-256 setiap file yang diminta. Penyimpanan default dapat di-override dengan `releasesRoot`.

Inspeksi menggunakan kembali pemuatan rilis, ekstraksi terbatas (bounded extraction), dan verifikasi closure penuh. Inspeksi menerima target yang berbeda dari mesin inspeksi dan tidak pernah mengimpor kode aplikasi, memulai owner, atau mencatat instalasi. File yang diminta harus berupa anggota reguler fisik. Hashing dilakukan secara streaming; `includeContents` mengizinkan maksimal 4 MiB per file dan 16 MiB per permintaan. File yang diminta dapat mencapai hingga 64 file, di samping entri peluncuran (launch entry). Salinan sementara pribadi dihapus baik saat berhasil maupun gagal. Batas sumber daya pemverifikasi pohon penuh (full-tree verifier) yang ada tetap berlaku.

Hal ini membuktikan integritas terhadap manifes tepercaya, bukan izin deployment, kelulusan gerbang rilis, perilaku aplikasi, atau keamanan migrasi. Arsip lama tanpa catatan peluncuran terkompilasi, closure, atau target akan ditolak. Loader bersama memverifikasi semua arsip dalam rilis yang dipilih, sehingga artifak saudara (sibling artifact) yang hilang atau rusak juga akan menolak inspeksi.

### Cocokkan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang diperiksa berisi kode terkompilasi, dependensi produksi,
paket opsional yang terpasang, dan peer yang telah diselesaikan. Bangun arsip tersebut
dengan sistem operasi, arsitektur, biner Node, dan libc target. `omnitron release show <release>` dan
**Releases → Built with** menampilkan target tersebut. Manifes yang lebih lama menampilkan *Target not
recorded*. Output JSON juga menyertakan digest executable Node.

Aplikasi memiliki SDK lengkap dan adaptor bootstrap miliknya sendiri. Instalasi lokal
dan jarak jauh mempertahankan graf dependensi terarsip yang sama: byte paket, peer,
dependensi opsional, dan identitas modul tetap sama seperti yang diterima oleh build.
Owner yang diperbarui secara independen menyediakan supervisi proses dan executable Node
yang persis sama; owner tidak menggantikan paket Titan atau Omnitron milik aplikasi.
Commit SDK aplikasi dan commit owner adalah identitas yang terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi closure yang sama.
Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri peluncuran terkompilasi,
graf paket privat, payload lengkap, target, serta opsi Node yang diizinkan. Pengiriman yang diperiksa
berjalan secara luring, tanpa menginstal dependensi atau mengikat ulang graf.
Ketidakcocokan akan menolak operasi beserta penyebabnya; bangun ulang untuk target yang diperlukan
atau perbaiki input yang dideklarasikan alih-alih memodifikasi arsip yang sudah terpasang.

Admisi jarak jauh dan pengiriman yang diperiksa menggunakan probe owner native terautentikasi
yang sama. Probe ini memverifikasi supervisor terdaftar, proses aktif, runtime tersegel, dan
protokol eksekusi residen privat Netron 1. Probe mengukur target menggunakan
executable Node milik owner yang sebenarnya, secara independen dari controller dan shell
login SSH. Admisi membandingkan platform, arsitektur, versi Node, ABI native,
SHA-256 executable, dan libc terhadap produsen setiap artefak. Commit framework
yang cocok tidak dapat menggantikan bukti ini; commit framework yang berbeda tetap valid.

Backend penerima menyediakan ekstraktor dari runtime yang telah diatestasi;
owner menyediakan binding eksekusi. ID owner, PID, dan epoch controller
diperiksa sebelum pengiriman, pendaftaran, dan mulai.
Protokol yang tidak dikenal, daemon yang terkopel, atau grant yang berubah akan menolak operasi.
Pemeriksaan ini mempertahankan persyaratan peran dan recipient-fencing yang ada;
ini bukan transaksi lintas node. Owner yang lebih lama dapat menjalankan SDK aplikasinya
sendiri yang kompatibel tanpa mengklaim kemampuan launch-receipt yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus cocok dengan
nilai yang tercatat di dalam arsip. Jalur modul tambahan, loader, dan preload tidak dapat
diatestasi. Verifikasi bootstrap rilis memeriksa pohon Git dalam batch terbatas,
verifikasi aplikasi beku menghitung `treeSha256` dalam satu lintasan
(dan peluncuran klasik melewati verifikasi pra-introspeksi yang redundan), lalu setelah
dimulai owner memverifikasi titik masuk aplikasi, runtime, dan pohon berkas
yang terpasang. Tanda terima peluncuran memungkinkan CLI dan Console membedakan riwayat pengiriman dari
rilis yang benar-benar sedang dijalankan oleh sebuah proses.

### Menafsirkan start jarak jauh setelah balasan hilang {#remote-start-evidence}

Koneksi yang terputus menyisakan dua pertanyaan terpisah. Apakah node penerima memulai aplikasi? Dapatkah controller memastikan rilis mana yang sedang berjalan? Periksa tanda terima peluncuran penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi start.

Controller dapat membaca diagnostik terlingkup (scoped diagnostic) milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda, timeout, koneksi daemon yang terputus, dan konfigurasi yang berubah. Start parsial dapat menyertakan jumlah aplikasi yang online. Output CLI mentah tetap berada di node penerima.

Provisioning dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Proses ini memeriksa identitas kontainer yang sama dan hasil provisioning lengkap sebelum instalasi aplikasi.

### Sematkan stack lokal {#pin-a-local-stack}

Stack lokal dapat memisahkan kode aplikasinya dari checkout pengembang.
Rilis yang dipilih mengidentifikasi arsip dan manifes yang digunakan untuk start di masa mendatang.
Konfigurasi proyek yang terdaftar tetap menyediakan direktori kerja,
environment, lokasi data, dan infrastrukturnya. Stack yang belum pernah memilih
rilis akan terus dimulai dari working tree-nya.

Admisi membandingkan input sumber konfigurasi dengan commit rilis.
Impor relatif dapat menjangkau konfigurasi saudara atau berkas bersama di mana saja dalam
repositori yang sama; berkas-berkas tersebut dan direktori konfigurasi yang dikirim ikut serta
dalam pemeriksaan. Tautan simbolik yang digunakan dan target hasil resolusinya sama-sama ikut serta:
mengubah tautan saja tidak dapat secara diam-diam memilih konfigurasi lain dengan byte saat ini
yang identik. Setiap tautan yang digunakan harus dilacak, termasuk tautan dalam jalur direktori;
target hasil resolusinya harus tetap berada di dalam repositori yang sama dan tidak boleh menjadi input
sumber yang diabaikan. Aturan yang sama berlaku untuk tautan yang digunakan oleh berkas konfigurasi yang dikirim.
Tautan yang tidak dilacak atau keluar dari batas repositori, target yang diabaikan, kode yang diimpor dari luar repositori,
serta sumber di dalam submodule Git tanpa binding terverifikasi miliknya sendiri akan menolak admisi.

Kesalahan inventaris input akan menghentikan persiapan; hal itu tidak secara diam-diam mengurangi himpunan
berkas yang diperiksa. Berkas runtime biasa yang diabaikan, seperti secret lokal mesin yang dibaca
secara eksplisit oleh konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi
terhadap commit rilis. Pengecualian ini tidak membuat kode impor yang diabaikan atau
target terabaikan dari symlink yang digunakan menjadi dapat diterima. Tanda terima sumber tidak mengatestasi setiap
berkas eksternal atau layanan yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi
   memerlukan entri yang dikemas dan graf dependensi produksi yang lengkap. Aplikasi bootstrap
   harus menyelesaikan adaptor Titan dan Omnitron miliknya sendiri yang kompatibel. Secara default,
   bootstrap yang dikemas adalah `dist/bootstrap.js`. Atur `releaseEntry` aplikasi
   untuk memilih berkas JavaScript terkompilasi yang berbeda di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`.
   Persiapan memverifikasi arsip dan menyiapkannya di direktori privat.
   Langkah ini dapat berjalan saat stack sedang melayani lalu lintas. Persiapan yang berhasil dapat
   melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`. Berkas-berkas
   sudah siap, tetapi aplikasi yang aktif masih menggunakan kode sebelumnya.
   Untuk stack lokal yang dimiliki secara independen, `declarations: "refresh-required"`
   berarti controller memerlukan deklarasi dari kandidat spesifik ini sebelum
   dapat meninjau preservasi. Administrator menjalankan
   `omnitron topology refresh <project> <stack> --release <release>` sementara
   deployment saat ini masih melayani. Periksa setiap kegagalan penangkapan per aplikasi.
   Periksa admisi lagi dan jalankan `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` untuk meninjau sumber daya aktual sebelum
   menjadwalkan penghentian. Penempatan yang memerlukan penghentian tetap melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>`
   dan sepakati jendela pemeliharaan aplikasi. Agar basis data dan kontainer stack
   lainnya tetap berjalan, tinjau
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu
   eksekusi mode yang sama dengan `--review <digest>`. Tindakan ini menghentikan aplikasi,
   menonaktifkan pemulihan otomatis, serta mempertahankan kepemilikan infrastruktur dan
   rilis yang dipilih. Konfirmasikan setiap tanda terima penghentian sebelum melanjutkan. Hapus
   `--keep-infrastructure` hanya jika rencana yang ditinjau mencakup penghapusan kontainer.
   Pastikan rilis sebelumnya atau working tree tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`. Verifikasi
   kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Start berikutnya
   yang biasa, termasuk pemulihan controller, akan memilih manifes yang sama. Muat ulang
   proyek mempertahankan entri rilis fisik.

Controller menyimpan ID yang dipilih dan SHA-256 manifes di SQLite. Owner
menjaga aplikasi tetap terisolasi (fenced) selama definisinya berubah. Jika owner kehilangan
konfirmasi selama pergantian, periksa stack sebelum mengeluarkan start
eksplisit untuk menyelesaikan operasi. Konten rilis yang berubah atau hilang akan memblokir peluncuran.

Sebelum menguji pemulihan crash controller, periksa apakah
`execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan atau
memulai aplikasi membatalkan validitas sertifikat sebelumnya. Crash sebelum
sertifikat berikutnya membuat owner residen tetap melayani aplikasinya sementara
supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah crash
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, pastikan aplikasi yang terdampak telah berhenti dan jalankan perintah
start yang sama dengan ID rilis sebelumnya. Jika sumber asalnya adalah
working tree, gunakan `omnitron stack start <project> <stack> --working-tree`.
Pilihan ini memengaruhi restart berikutnya. Migrasi basis data, penulisan eksternal, dan
event yang masuk selama downtime memerlukan rencana kompatibilitas dan pemulihan tersendiri.
Rollback kode tidak memulihkan data tersebut.

Penyematan lokal memerlukan execution owner independen pada macOS atau Linux
dan digest executable Node yang dicatat saat waktu build. Alokasi yang dimiliki oleh controller lain
mengambil rilisnya dari controller tersebut. Gateway lokal yang melayani direktori statis
working-tree yang dapat berubah tidak dapat menggunakan pemilihan rilis ini. Aplikasi
yang bergantung pada skrip atau symlink di luar arsip harus mengemas dependensi tersebut
sebelum dapat disematkan.

### Mengubah aplikasi stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan start eksplisit yang sama ketika stack
lokal menambah atau menghapus aplikasi. Stack pengembangan yang tidak disematkan menggunakan kontrak
owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengiklankan
`stoppedStackReconciliation@1`. `stack prepare-release` pada CLI dan admisi rilis di Console
menunjukkan registrasi tertahan mana yang akan dipensiunkan. Owner yang lebih lama
melaporkan pembaruan owner yang diperlukan sebelum rilis yang dipilih berubah.

1. Simpan konfigurasi sebelumnya, rilis, dan rencana pemulihan data. Siapkan
   konfigurasi dan rilis baru, termasuk arsip produsen yang lengkap untuk setiap
   aplikasi yang diimpor. Hash skrip worker bersama saja tidak menyematkan
   SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris yang tertahan
   mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan
   `--keep-infrastructure` jika basis data dan kontainer lainnya harus tetap berjalan.
3. Mulai rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan
   secara persis, membuang pemantauan sumber yang usang, memperbarui definisi yang tertahan,
   dan memensiunkan registrasi di luar graf target. Kemudian owner menerima startup
   normal sesuai urutan dependensi. Log, artefak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis yang diamati dan kesehatan setiap aplikasi. Setelah gangguan
   controller, periksa status owner yang sebenarnya dan coba lagi start yang dipilih
   secara eksplisit. Pemulihan dingin membaca pilihan SQLite yang sama. Boot dan pemulihan otomatis
   tidak pernah menghapus aplikasi yang tertahan secara mandiri.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan
pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan
dibuat ulang dari artefak tersegel asli tersebut. Rencana yang kedaluwarsa, keluarnya proses yang belum terkonfirmasi,
operasi yang belum selesai, atau penulisan persisten yang gagal akan memblokir transisi; hal itu
tidak dianggap sebagai penghapusan yang berhasil.

Untuk ekspansi aplikasi tunggal yang dapat dikembalikan pada penerima yang mengiklankan
`stoppedStackReconciliation`, `omnitron stack check-release` dan
`omnitron stack start` menerima `--infrastructure preserve --add-application <name>`
(untuk satu aplikasi independen tanpa dependensi startup atau migrasi) dan
`--return-expansion <digest>` (bersama `--deployment-review`) untuk kembali dengan bersih.

Stack pengembangan terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama
tetap menjaga graf produsen tersegelnya. Memisahkan stack campuran yang ada tetap memerlukan
satu penghentian yang ditinjau atas semua aplikasi milik stack lama tersebut. Hal ini tidak
menyediakan penghentian per aplikasi atau pemilihan sumber publik yang persisten, dan tidak
membuat peralihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terdampak.

### Mode pengembangan dan rilis terpilih {#development-mode-and-a-selected-release}

Stack lokal dapat menjalankan working tree terdaftarnya maupun rilis terpilih.
Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak
menjamin bahwa kode yang berjalan berasal dari checkout tersebut. Periksa identitas
rilis teramati dan titik masuk masing-masing aplikasi. Server web statis yang telah
dikemas tidak menjalankan Vite atau menyediakan HMR; mengedit checkout tidak dapat
memperbarui server tersebut.

Pemilihan persisten saat ini berlaku untuk **seluruh stack**.
`stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya
dan memerlukan penghentian stack tersebut yang telah ditinjau. `project reread`
mempertahankan rilis terpilih. Saat ini belum ada pengalihan per-aplikasi yang tahan
lama antara kode working-tree dan kode rilis. Jangan mengganti payload terpasang atau
mendefinisikan ulang entri owner secara privat untuk menyimulasikannya: tindakan itu
melewati pemilihan dan dapat hilang saat pemulihan.

Transisi per-aplikasi yang andal memerlukan pemilihan sumber terpersisten yang sama
pada startup, pembacaan ulang, dan diagnostik, bersama dengan transisi owner yang
dicakupkan ke aplikasi terpilih. Mekanisme ini harus mempertahankan identitas proses
lainnya, bertahan dari interupsi controller, dan menyimpan sumber sebelumnya untuk
rollback. Hingga kontrak tersebut diimplementasikan dan dikualifikasi, stack yang
berisi layanan ilmiah bersama atau layanan produksi tidak boleh dialihkan ke mode
pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Konsumen dapat menyematkan satu aplikasi dari rilis produsen yang dibangun secara
independen. Rilis produsen harus sudah ada di penyimpanan rilis controller. Dapatkan
ID-nya dan nilai `manifestSha256` persisnya dengan `omnitron --json release show <release-id>`;
Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**.
Catat kedua nilai tersebut dalam konfigurasi konsumen:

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

Bangun konsumen melalui perintah `omnitron release build` biasa. Perintah ini
memeriksa gate produsen, ukuran dan digest arsip, entri beku, sumber paket, serta
target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias
konsumen mengubah nama aplikasi di dalam stack-nya; ini tidak membangun ulang arsip
atau mengganti SDK produsen. Konsumen membawa byte manifes produsen yang persis dan
arsipnya, sehingga tetap mandiri jika rilis produsen berdiri sendiri nantinya dihapus
dari penyimpanan. Impor bersarang mempertahankan setiap referensi produsen dan hasil
gate independennya.

Di **Releases → Artifacts**, luaskan sumber aplikasi untuk melihat repositori dan
commit produsen, commit SDK, target, dan rantai manifesnya. Teks CLI dan JSON
menampilkan asal per-aplikasi yang sama. Bidang sumber tingkat atas konsumen tetap
mendeskripsikan build-nya sendiri. Ini merupakan input build yang tercatat; pengamatan
peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** terverifikasi.
Siapkan dan pilih rilis konsumen seperti dijelaskan di atas. Executable Node, ABI,
dan platform produsen harus cocok dengan owner eksekusi lokal, serta adapter dan
dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja default-nya
adalah paket yang terpasang. `cwd` eksplisit dapat menamai data eksternal yang dapat
diubah, tetapi tidak boleh memasukkan kembali kode runtime atau dependensi dari
checkout pengembangan. Entri `releaseFrom` juga tidak dapat menimpa `bootstrap`,
`script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan watcher.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap produsen. Detail prasyarat
dan topologi tetap tidak diketahui hingga deklarasinya tersedia melalui siklus hidup
aplikasi normal; impor yang belum terselesaikan dilaporkan secara eksplisit. Saat
mengganti rilis terpilih, pemeriksaan migrasi membandingkan paket produsen yang
sebenarnya dan berkas migrasinya yang ada. Provenans sebelumnya yang hilang atau
migrasi yang sudah diterapkan namun berubah akan memblokir pembaruan.

Deployment jarak jauh atas aplikasi yang diimpor ditolak sebelum perubahan
provisi atau registrasi dilakukan. Deployment tersebut memerlukan deklarasi deployment
yang ditangkap oleh produsen dan owner jarak jauh yang kompatibel; impor lokal tidak
memberikan kemampuan tersebut. Owner lokal yang lebih lama mungkin menjalankan paket
terverifikasi tanpa melaporkan tanda terima peluncuran. Rilis terpilih dan berkas yang
diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak disajikan sebagai
identitas proses saat ini yang terkonfirmasi.

### Memasang artefak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika layanan seperti gateway membutuhkan
berkas yang dikirimkan dalam artefak aplikasi. Misalnya, gateway dapat menyajikan
direktori `dist/public` dari aplikasi yang disematkan bernama `web`:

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

Deklarasikan `web` di dalam `apps`. Tetapkan `enabled: false` ketika gateway
menyajikan berkasnya dan stack tidak boleh memulai proses web apa pun. Pembangun rilis
menyertakan artefak yang dirujuk, memeriksa deklarasi mount, dan mencatat program
migrasi yang dideklarasikan. Membangun rilis konsumen pertama tidak memerlukan stack
yang berjalan atau instalasi konsumen yang sudah ada.

Sebelum memulai stack, siapkan dan pilih rilis konsumen. Omnitron memverifikasi
payload terpasang dan memasang direktorinya secara read-only di `target`. Diagnosis
stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih
menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum
artefaknya dipasang.

### Membaca asal aplikasi yang sedang berjalan {#read-the-executing-applications-origin}

Aplikasi yang telah dikemas dapat menggunakan titik masuk publik `@omnitron-dev/omnitron/runtime`
untuk mengaitkan output tahan lamanya dengan byte yang diterima saat peluncurannya.
Bootstrap Omnitron normal menyediakan `RUNTIME_CONTEXT` melalui dependency injection
Titan sebelum provider eager diinisialisasi. Hal ini tidak menambahkan dependensi pada
Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terpasang, pengikatan SDK, executable Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas produsen dan konsumen bersama output baru. |
| `unavailable` | Pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan provenans tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang tidak valid, payload yang berubah, atau runtime yang tidak cocok akan
melempar `RuntimeOriginVerificationError`. Kegagalan ini tidak pernah berubah menjadi
konteks unavailable. Child bootstrap terverifikasi harus memuat modul terkompilasi
dari instalasi yang sama yang telah diperiksa. Pengembangan working-tree tetap
mempertahankan jalur pemuatan standarnya.

Konteks terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256`, dan `observedAt`. Artefak yang diimpor
mempertahankan rilis, manifes, arsip, commit proyek, dan commit SDK dari produsen
asli. Konsumen mencatat rilis terpilih dan alias aplikasi secara terpisah. Persiapan
lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama.
Ketika owner yang kompatibel memverifikasi pengikatan konsumen, CLI dan Console
mengelompokkan aplikasinya di bawah rilis terpilih tersebut dan mempertahankan setiap
produsen asli dalam bukti yang diluaskan. Dengan demikian, produsen yang berbeda di
dalam satu rilis konsumen tidak disalahartikan sebagai deployment yang saling
bertentangan. Bukti konsumen yang hilang atau tidak valid tidak pernah menjadi
pemilihan terkonfirmasi; tanda terima peluncuran lama mempertahankan arti aslinya.
Impor jarak jauh tetap tunduk pada pembatasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload startup bukanlah
tanda terima peluncuran owner proses atau verifikasi berkelanjutan terhadap memori
yang sedang berjalan. Owner yang lebih lama dapat mengeksekusi aplikasi sementara
identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan
kemampuan owner yang tidak didukung.

Untuk skrip terkompilasi berdiri sendiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))`
sebelum memulai pekerjaan. Pemanggilan ini memverifikasi entri skrip yang sebenarnya;
variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah
penggantinya. DTO browser dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`,
dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa
mengimpor API sistem berkas atau proses. Penguraian memvalidasi keenam bidang
identitas; langkah ini tidak menerima artefak atau membuktikan bahwa pemanggil
menyediakan metadata yang benar.

Untuk pengumpul data, lakukan commit sesi ingesti dengan konteks ini sebelum membuka
aliran eksternal, dan pertahankan identitas sesi tersebut melalui pemrosesan hilir.
Jangan memberi label ulang baris historis atau pesan produsen lain dengan runtime
agregator saat ini. Pertahankan bukti historis yang tidak ada tetap eksplisit.

### Mengemas rilis spesifik proyek {#package-a-project-specific-release}

Gunakan titik masuk headless `@omnitron-dev/omnitron/release-archive` ketika suatu
proyek menambahkan manifes tertandatangani atau artefak native miliknya sendiri. Isi
direktori staging yang bersih dengan berkas yang disetujui, lalu hasilkan hash sebelum
menambahkan manifes Anda.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` menolak symlink. Penulis arsip juga mendukung tautan relatif
internal untuk graf dependensi, mengurutkan entri, mempertahankan bit executable,
dan menghapus stempel waktu sistem berkas. Pembuatan eksklusif melindungi rilis yang
sudah ada ketika dua builder selesai pada saat yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan lakukan commit pada `pnpm-lock.yaml` miliknya. Commit proyek yang dipilih menentukan bagaimana controller memperoleh framework tersebut.

- **Registri paket.** Deklarasikan `@omnitron-dev/omnitron` di dalam importer workspace. Controller menyelesaikan konfigurasi registri proyek, memeriksa arsip asli terhadap digest SHA-512 milik lockfile, memverifikasi commit sumber yang sama di antara semuanya, dan memeriksa berkas paket yang terpasang. Checkout Omnitron pendamping tidak diperlukan. Arsip harus berisi `gitHead` lengkap; paket lama tanpa bukti tersebut tidak dapat membuktikan commit framework-nya. Kredensial registri berada di konfigurasi manajer paket, bukan di manifes rilis.
- **Arsip framework yang di-commit.** Workspace dapat menyematkan tarball framework lokal di Git. Berikan commit sumber yang tepat dengan `--omni-commit <sha>`. Pembuat rilis secara independen membangun commit tersebut dari sumber yang dipilih, membandingkan isi paket dengan arsip, memeriksa digest SHA-512 lockfile-nya, dan memverifikasi berkas paket yang terpasang. Tidak ada penyedia hosting atau nama branch yang diwajibkan. Manifes yang ditulis oleh proyek pengguna tidak dapat membuktikan asal paket dengan sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace ke satu checkout Omnitron tunggal. Controller membangun paket-paket tertaut dari klon bersihnya. Mencampur paket framework tertaut dan paket registri akan menggagalkan build.

### Membaca hasil build {#read-the-build-result}

Manifes yang tersimpan berarti pengemasan telah selesai; itu tidak berarti rilis telah lolos pemeriksaannya. CLI dan Console menafsirkan hasil gate dan artifak yang tercatat secara sama. `release build` keluar dengan kode **0** hanya ketika setiap pemeriksaan yang tercatat lolos dan tidak ada artifak yang gagal, **1** untuk pemeriksaan atau artifak yang gagal, dan **2** ketika pemeriksaan tidak ada atau belum selesai (termasuk `--skip-gates`, timeout, dan pemeriksaan yang dihentikan paksa). Kegagalan diprioritaskan di atas pemeriksaan yang belum selesai. Sinyal dan pengecualian build sebelumnya tetap mempertahankan kode keluar bukan nol yang biasa.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan gate atau artifak yang spesifik, serta menyimpan ID rilis, manifes, log, dan hasil individualnya untuk diagnosis. Pemeriksaan build yang berhasil tidak serta-merta mengizinkan deployment: admisi tujuan, sumber, runtime, peran, dan siklus hidup tetap dijalankan saat memilih rilis.

### Memilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah dua hal yang terpisah. Omnitron menggunakan Git alih-alih API penyedia hosting untuk memeriksa riwayat sumber. GitHub, GitLab, server privat, mirror, dan repositori lokal menggunakan kontrak yang sama. Repositori paket resmi hanyalah nilai default yang disediakan oleh metadatanya, bukan persyaratan platform.

Simpan nilai default proyek di samping gate rilis yang sudah ada di `package.json` workspace:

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

`repository` memilih sumber SDK yang sebenarnya. `ref` bersifat opsional: `refs/heads/...` lengkap mewajibkan commit yang tepat berada di branch tersebut; `refs/tags/...` lengkap mewajibkannya cocok dengan tag tersebut. Mengabaikannya tidak berarti `main`. Konfigurasi dibaca dari commit proyek yang dipilih. Pemilihan mengikuti satu urutan: override build, `omnitron.framework` yang di-commit, lalu metadata repositori paket framework yang terkunci. Paket lama tanpa metadata repositori menggunakan repositori yang dideklarasikan oleh paket builder. Pengembangan tertaut menggunakan checkout tertautnya kecuali sumber eksplisit dipilih. Konfigurasi eksplisit yang tidak valid akan gagal alih-alih diam-diam memilih sumber lain.

Override per-build yang disengaja menggantikan pemilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau memberikan override environment apa pun yang tidak kosong memerlukan sesi administrator yang aktif dan niat audit yang persisten sebelum build dimulai. Skrip sumber dan pengaturan environment untuk Git, manajer paket, atau interpreter dapat mengeksekusi kode sebagai pengguna OS controller. Audit mencatat nama variabel environment, tidak pernah nilainya. Objek environment kosong tidak dianggap sebagai override. Operator tetap dapat membangun proyek terdaftar menggunakan pengaturan sumber yang di-commit dan environment controller yang ada. CLI lokal beroperasi dengan akses yang sudah dimiliki pengguna OS yang memanggilnya; validasi environment tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir browser dapat memvalidasi permintaan yang sama dengan fungsi murni `parseFrameworkSource` dari `@omnitron-dev/omnitron/release-source`. Fungsi ini mengembalikan kontrak `FrameworkSource` dan menolak field yang tidak dikenal, ref yang ambigu, serta kredensial; fungsi ini tidak mengambil kode atau memberikan izin untuk membangun.

Dialog build Console menampilkan opsi yang sama di bawah **SDK source**. Build biasa tidak memerlukan field tambahan. CLI dan Console melaporkan repositori, ref, dan commit tepat yang dipilih dalam progres build. Override dicatat bersama permintaan build, dan manifes yang dihasilkan menyimpan repositori yang terselesaikan, commit yang tepat, dan ref apa pun yang diperlukan. Console menonaktifkan override tanpa akses administrator yang aktif atau ketika controller yang lebih lama tidak melaporkan dukungan; controller tersebut mempertahankan perilaku pemilihan sumber sebelumnya. Kredensial harus tetap berada di agen SSH atau credential helper Git; URL yang berisi kata sandi atau token HTTP ditolak sebelum permintaan dicatat ke log.

Unduhan registri menggunakan konfigurasi, autentikasi, dan klien HTTP milik pnpm sendiri. Workspace bersih yang dipilih menyediakan `pnpm-workspace.yaml` dan `.npmrc`; konfigurasi pengguna menyediakan kredensial, termasuk perintah `tokenHelper` khusus pengguna. Registri scope, TLS, dan opsi proxy mengikuti prioritas yang sama seperti frozen install. Verifikasi unduhan tidak pernah mengeksekusi hook siklus hidup paket atau `.pnpmfile`. Byte terkompresi asli harus cocok dengan SHA-512 yang di-commit sebelum isinya dapat membuktikan identitas paket.

Jalankan controller di environment biasa tanpa pengalihan repositori/objek Git seperti `GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak override ini karena dapat mengubah repositori mana yang diperiksa. Eksekutor rilis mewarisi kunci environment sekitar. Permintaan registri internal yang mengharuskan penghapusan suatu kunci ditolak sebelum memulai worker; environment parsial tidak diperlakukan sebagai environment proses yang terisolasi. Credential helper Git dan konfigurasi SSH tetap tersedia.

### Bangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal milik proyek terdaftar menyediakan commit yang dipilih; layanan hosting proyek yang dapat dijangkau tidak diperlukan untuk mengkloning input lokal tersebut. Gunakan repositori SDK lokal secara eksplisit ketika commit-nya hanya tersedia di mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Pembuat rilis tetap membuat klon bersih, menjalankan frozen install dan gate yang dideklarasikan, serta memverifikasi isi arsip. Dependensi yang telah disiapkan atau registri yang dapat diakses tetap diperlukan; memilih Git lokal tidak membuat paket yang hilang menjadi tersedia. Untuk build yang sepenuhnya offline, siapkan dependensi tersebut dan fixture gate apa pun terlebih dahulu.

Publikasi sumber adalah pengamatan terpisah saat waktu build. Repositori lokal dapat menjadi input build yang valid tanpa dipublikasikan secara remote. Kegagalan jaringan atau riwayat leluhur yang tidak tersedia berstatus **unverified**, bukan bukti bahwa sebuah commit belum dipublikasikan. Branch pelacakan remote yang di-cache saja tidak membuktikan publikasi. Kebijakan `release.requireOnRemote` milik stack menentukan apakah publikasi remote yang terkonfirmasi diperlukan untuk deployment. Jika dihilangkan atau bernilai `false`, publikasi bukan prasyarat; suatu rilis tetap harus memenuhi setiap persyaratan lainnya. Nilai `true` yang eksplisit tetap diberlakukan, termasuk untuk producer yang diimpor. Override sumber tidak melewati gate, pemeriksaan checksum, atau kebijakan tersebut. Status-status ini tidak pernah menunjukkan di mana aplikasi sedang berjalan. Penggunaan offline juga mengharuskan sumber yang dipilih, dependensi, dan gate yang dideklarasikan tersedia di environment tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show` mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI untuk memeriksa versi npm dan digest integritas yang tercatat. Pada stack remote, rilis registri memerlukan pemilik eksekusi yang terverifikasi dan target Node yang kompatibel. SDK aplikasinya tetap merupakan graf terpaket persis seperti yang diidentifikasi oleh producer; SDK tersebut tidak harus berbagi commit SDK milik pemilik eksekusi. Peningkatan backend saja dapat membuat pemilik lama tetap menangani aplikasi.

Admisi rilis memperoleh bukti native melalui kredensial SSH terdaftar, verifikasi host, dan endpoint Netron privat yang sama seperti instalasi. Admisi ini tidak menyimpulkan kompatibilitas dari versi daemon publik atau menuntut agar aplikasi menggunakan SDK controller. Pemeriksaan pemilik terkelola remote saat ini mendukung instalasi systemd Linux; instalasi lokal memverifikasi pemilik residen dan executable native-nya di host lokal. Perubahan pemilik atau izin controller membatalkan bukti tersebut. Pemilik yang tidak tersedia, target yang tidak lengkap, atau daemon yang terkopel menghasilkan penolakan sebelum migrasi atau restart aplikasi apa pun. Perbaiki kondisi yang disebutkan dan ulangi pemeriksaan rilis; mengubah stempel build tidak membuktikan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi build. Untuk sumber tertaut, `--omni-commit` memilih revisi. Untuk paket registri, opsi tersebut memeriksa commit tepat yang sudah disematkan oleh arsipnya.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` menyertakan bundel statis untuk environment gateway stack tersebut. Deployment mempertahankan direktori build yang di-mount oleh gateway yang berjalan maupun yang dihentikan, termasuk gateway lama yang melakukan mount build secara langsung. Tautan `current-<project>-<stack>` yang hilang tidak mengidentifikasi build lain: mount asli tetap terlindungi dari pembersihan retensi. Tab browser yang sudah terbuka tetap memiliki akses ke aset ber-hash kontennya saat build yang lebih baru dipublikasikan.

`--keep-source` mempertahankan klon build setelah berhasil. `--skip-gates` mencatat gate sebagai tidak dijalankan; ini tidak menghasilkan rilis terverifikasi yang cocok untuk stack yang mewajibkan gate tersebut.

Untuk menjalankan pemeriksaan workspace yang sudah ada sebagai gate rilis, deklarasikan nama skripnya di `package.json` workspace. Misalnya, atur `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` jika kedua skrip tersedia. Masing-masing dijalankan melalui `pnpm run` secara berurutan dengan batas waktu per gate (`1..1440` menit bulat; gate yang tidak tercantum memiliki nilai default `120` menit dan setiap `GateOutcome` mencatat `timeoutMs`). Nama gate yang tidak dikenal atau batas waktu di luar rentang akan menggagalkan pratinjau maupun build, dan pembuat rilis memverifikasi ulang kebijakan gate yang disematkan Git serta isi skrip sebelum setiap gate. Skrip yang gagal atau terinterupsi membuat setiap gate berikutnya ditandai sebagai `not-run`. Gunakan satu definisi gate per workspace. Proyek yang menyediakan daftar ini (atau `gateTimeoutMinutes`) sekaligus `scripts/gates.mjs` akan gagal validasi.

Baca hasil gate dan daftar artifak sebelum deployment. Manifes menjelaskan apa yang dibangun; jejak audit daemon menjelaskan rilis mana yang diambil oleh suatu stack.

## Memahami apa yang dibangun dan apa yang sedang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Rilis adalah build tersimpan yang dapat di-deploy ke beberapa stack; membangun atau mengunduhnya tidak akan menjalankan aplikasi apa pun. Pisahkan pengamatan berikut:

| Bukti | Apa yang dibuktikan |
| --- | --- |
| Manifes rilis | Commit sumber, build gate, dan artefak yang dipaketkan |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment terakhir yang tercatat | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat saat waktu build; build baru melakukan kueri ke origin yang dideklarasikan |

Di Console, pilih proyek dan buka **Releases**. **Deployment state** mencantumkan daftar stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi, serta deployment terakhir yang tercatat. Tampilan yang sama muncul pada detail rilis dan detail stack. Tautan stack dan rilis menghubungkan tampilan-tampilan tersebut. Daftar artefak menghitung penyimpanan pada controller, dalam filter proyek yang dipilih. Daftar tersebut bukan jumlah deployment yang aktif. **High host load** mencatat beban rata-rata lima menit pada host build yang melebihi jumlah inti CPU-nya saat pemeriksaan selesai; hasil gate tetap terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6` menggambarkan dua stack terkonfigurasi dengan hanya stack jarak jauh yang sedang berjalan. Rilis historis di samping `test` tidak membuktikan bahwa proses tersebut masih menggunakan build itu setelah pembaruan berikutnya. Owner yang telah diperbarui melaporkan tanda terima peluncuran terverifikasi: ID rilis, SHA-256 manifes asli, SHA-256 artefak, ID peluncuran, dan waktu verifikasi disertakan bersama setiap pengamatan proses. Console menampilkan **Launch release verified** hanya ketika setiap aplikasi yang diamati sedang berjalan memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang, owner lama, manifes yang saling bertentangan, dan rilis yang tercampur tetap ditampilkan secara eksplisit. Tanda terima mengidentifikasi artefak yang diterima saat peluncuran; tanda terima tersebut tidak memeriksa kode yang sudah dimuat ke dalam memori secara terus-menerus. Jangan pernah menyimpulkan identitas peluncuran dari catatan audit terakhir, nama direktori, atau penanda cache build. Node yang tidak dapat dijangkau atau permintaan inventaris yang gagal tetap berstatus tidak diketahui, bukan dihentikan atau kosong. Tanda terima peluncuran mempercayai node, pemilik prosesnya, dan sistem berkas lokal; tanda terima tersebut bukan atestasi jarak jauh yang ditandatangani terhadap host yang disusupi atau proses lain dengan hak akses pengguna OS yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara terpisah dari `launchId` pada tanda terimanya. Pembaca bersama mewajibkan keduanya cocok ketika owner menyediakan sebuah generasi. Hal ini mencakup thread worker, process pool, dan aplikasi khusus worker yang tidak memiliki satu PID utama; `pid: null` tidak berarti aplikasi semacam itu telah berhenti. Penggantian proses anak akan membatalkan tanda terima saat ini. Untuk aplikasi yang terinstal, penggantian otomatis mengulangi verifikasi executable asli dan lingkungan loader sebelum melakukan spawn. Setelah keanggotaan stabil, owner memeriksa ulang rilis yang terinstal dan hanya mengonfirmasi proses anak supervisor yang aktif serta worker pool yang benar-benar diamati sepanjang pemeriksaan tersebut. Berkas yang berubah, penerimaan yang gagal, worker yang hilang, atau penghentian bersamaan membuat alasannya tetap **unreported** secara eksplisit. Oleh karena itu, daur ulang worker yang normal dapat memperoleh kembali tanda terima terverifikasi tanpa me-restart seluruh aplikasi. Pengubahan ukuran yang baru selesai sebagian dapat mengonfirmasi anggota yang sebenarnya; kesiapan dan jumlah worker yang diminta tetap menjadi pengamatan terpisah.

Generasi yang usang atau cacat tidak dapat diselamatkan oleh PID positif. Owner yang lebih lama tanpa generasi tetap mempertahankan pembacaan berbasis PID; aplikasi tanpa PID utama tetap **unreported** hingga owner yang telah diperbarui dapat mengamati peluncurannya. Pembaruan backend saja tidak dapat menciptakan bukti yang hilang ini. Untuk stack terdistribusi, setiap replika fisik membawa generasi dan tanda terimanya sendiri; baris agregat tidak pernah menggantikan replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah baca-saja ini menggunakan model yang sama dengan Console. Kode keluar `0` berarti pengamatan yang tersedia berhasil menyelesaikan laporan; `2` berarti bukti tidak lengkap, termasuk rilis saat ini yang tidak dilaporkan atau riwayat/inventaris yang tidak tersedia; `1` berarti kegagalan perintah. JSON memisahkan `inventory`, `history`, dan `runningRelease` per stack. JSON `list` dan `show` yang lebih lama tetap mempertahankan `deployedOn` untuk kompatibilitas dan mengidentifikasi artinya dengan `deploymentEvidence: "audit-history"`.

Ketika bukti peluncuran tidak ada atau suatu instalasi mungkin telah berubah, gunakan **Inspect installed files** pada baris Deployment state stack tersebut, atau `--inspect-installed` di CLI. Ini adalah operasi baca-saja eksplisit yang tersedia bagi viewer; operasi ini tidak pernah berjalan saat polling status dan tidak pernah me-restart aplikasi. Node mengikat pembacaannya ke pengamatan owner terbaru atas proses, waktu mulai, dan titik masuk, lalu melakukan hash terhadap arsip yang disimpan dan bootstrap saat ini. Controller mencocokkan SHA-256 arsip **dan jumlah byte** terhadap setiap manifes proyek yang cocok.

Hasilnya memisahkan rilis dasar yang disimpan dari modifikasi yang terinstal. Bootstrap yang berubah atau build framework yang dilaporkan berbeda berstatus **modified**. Artefak yang digunakan kembali dapat cocok dengan beberapa rilis: semua kandidat tetap terlihat sebagai ambigu. Pada instalasi yang dibekukan, `InstalledArtifactObservation` juga dapat membawa hingga dua `retentionPins` (`{ releaseId, manifestSha256 }` dari tanda terima v2 privat, yang dihapus pada `changed-during-inspection`) hanya sebagai petunjuk retensi positif — bukan bukti kode yang dimuat dan bukan izin untuk menghapus rilis yang tidak disematkan. Bootstrap yang cocok hanyalah pemeriksaan instalasi sebagian; berkas lain dan memori yang dimuat belum terbukti. Pengamatan disk tidak pernah membuat tanda terima peluncuran. Arsip yang hilang, backend node yang tidak didukung, stempel build yang tidak tersedia, kesalahan katalog, dan perubahan selama inspeksi tetap dilaporkan secara eksplisit, alih-alih menjadi kecocokan palsu. JSON menambahkan koleksi `installed` terpisah tanpa mengubah `runningRelease`; modifikasi, ambiguitas, atau inspeksi yang tidak lengkap juga keluar dengan kode `2`.

Inspeksi dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi, delapan arsip per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node. Subproses arsip memiliki batas waktu sepuluh detik dan keluaran yang dibatasi; pekerjaan disk node memiliki batas waktu 45 detik. Sebuah stack memeriksa maksimal 16 node dengan empat permintaan bersamaan dan melaporkan node mana pun yang dikecualikan oleh anggaran waktu. Instalasi yang lebih besar atau sumber yang hilang memerlukan investigasi integritas terpisah. Tidak ada jalur berkas, variabel lingkungan, atau isi arsip yang diterima dari viewer.

Label netral **History: test** berarti deployment yang tercatat. **Git: publication recorded** berarti manifes mencatat hasil publikasi sumber yang positif. **Git: unpublished source** berarti manifes mencatat hasil negatif, termasuk sumber yang secara eksplisit bersifat lokal. **Git: unverified** berarti builder tidak dapat memastikan publikasi. Label-label ini menggambarkan bukti sumber, bukan eksekusi pada localhost, status unggahan penyimpanan artefak, atau ketersediaan server Git saat ini.

Build baru melakukan kueri terhadap branch dan tag terkini milik origin yang dideklarasikan. Ref remote yang di-cache saja tidak dapat memastikan publikasi. Manifes yang lebih lama mempertahankan pengamatan remote-tracking yang lebih lemah yang dibuat oleh builder-nya; memutakhirkan Console tidak memperkuat atau menulis ulang tanda terima tersebut. Bangun ulang untuk mendapatkan pengamatan baru. Kebijakan stack `requireOnRemote` yang ada tetap mengevaluasi hasil yang tercatat sehingga pemutakhiran tidak secara diam-diam membatalkan rilis yang disematkan atau rollback.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment menggabungkan namespace tersebut ke proyek/stack kanonik dan memilih catatan terbaru. Catatan yang saling bertentangan atau stempel waktu yang tidak valid tetap menjadi ketidakpastian yang eksplisit; tidak diperlukan pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk peramban mengekspor `isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory`, dan `readSourcePublication` untuk klien lain. Titik masuk ini menyusun API stack dan audit yang ada tanpa melakukan provisi, menjalankan, menghentikan, atau men-deploy apa pun; `preparationFromRun` dan `deploymentConfirmed` menolak proses penerbit atau deployment yang langkah-langkahnya melaporkan `remoteOutcome === 'unconfirmed'`.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` untuk menginstal atau memutakhirkan hook pnpm terkelola. Override `file:` dan `link:` relatif diselesaikan dari workspace konsumen dalam profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang dipublikasikan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal. Bundel ini menanyakan override yang efektif kepada pnpm, memvalidasi nama paket setiap arsip, dan mencatat versi serta SHA-256-nya di `BUNDLE.json`. Tujuan akan menginstal byte yang sama persis. Arsip yang hilang atau arsip di luar workspace sumbernya akan menggagalkan build alih-alih memilih paket yang dipublikasikan secara diam-diam. Salinannya diverifikasi lagi sebelum bundel selesai dibuat; mengubah arsip selama pengemasan akan menggagalkan build. Isi arsip, konfigurasi resolusi, dan lockfile juga berpartisipasi dalam cache build aplikasi, termasuk penggantian versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama seperti konsumen transitif. Override versi registri juga dipertahankan. Biner khusus platform diinstal pada tujuan; pohon `node_modules` macOS tidak pernah disalin ke Linux. Setelah memublikasikan dependensi ke npm, perbarui versi dan lockfile-nya, hapus override arsip lokalnya, dan verifikasi instalasi bersih sebelum deployment.

### Memverifikasi dependensi dari registri {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis dengan SHA-512 yang disimpan oleh penerbit. Unggahan yang diterima, tag distribusi, dan tarball yang dapat diunduh dapat terlihat pada waktu yang berbeda. Unduh berdasarkan nama paket dan versi persis dari cache baru untuk menguji indeks yang sama seperti instalasi. Jika pembacaan ini mengembalikan `ETARGET` setelah npm menerima unggahan, simpan tanda terima asli dan coba ulang pembacaan seiring pembaruan indeks registri.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registri dan tanda terima persiapan (Omnitron 0.4.49 menyematkan Xec `0.13.11` dan Kysera `0.10.8`). Setelah seluruh batch cocok, perbarui manifes dan lockfile secara bersamaan. Pertahankan pengecualian usia rilis minimum apa pun dalam cakupan versi paket yang persis dan terverifikasi. Jalankan dua build dari checkout bersih yang terpisah dengan executable Node, versi pnpm, dan target yang sama. Bandingkan runtime, arsip aplikasi, dan aset statis, lalu uji penerimaan arsip yang dihasilkan terhadap runtime target. Pendaftaran rilis yang aktif tetap merujuk pada digest aslinya.

### Mengikuti transfer jarak jauh {#following-a-remote-transfer}

Buka **Deployments** di workspace proyek atau jalankan `omnitron --json stack progress <project> [stack]`. Setiap pemulaian stack jarak jauh menetapkan satu ID operasi untuk provisi dan pengiriman di seluruh node-nya. Perluas **Transfer details** untuk menyalin ID tersebut, stempel waktu, atau rilis yang dipilih. Dua stack yang berbagi host dan nama aplikasi memiliki pengamatan terpisah. Laporan terbaru untuk setiap stack, node, dan aplikasi disimpan di memori controller. Controller yang lebih lama mungkin mengirimkan laporan tanpa identitas workspace. Console menyimpannya di balik kontrol eksplisit. Gunakan **Audit** untuk pemulaian yang tercatat dan **Releases** untuk bukti mengenai artefak mana yang dimuat oleh sebuah proses.

## Validasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron yang sejajar. Pembangun rilis
mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang disematkan.
Perkakas aplikasi dapat menggunakan validasi yang sama melalui titik masuk khusus Node
`@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Perencana menolak beberapa root sumber eksternal, target non-workspace, dan
tata letak yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa bahwa
tautan terpasang dan manifes paket tersedia. Dependensi yang dipublikasikan tidak
memerlukan tata letak checkout sejajar. Jangan mengganti validasi ini dengan jumlah tautan
yang diizinkan: menambahkan modul kerangka kerja tidak mengubah apakah suatu tata letak dapat direproduksi.

Saat memverifikasi lockfile pendahulu yang di-patch selama transisi registri bercakupan
pertama, `@omnitron-dev/omnitron/source-layout` juga mengekspor
`previousPrismLayout(lockfile, selector, digest)` (yang memerlukan pemilih persis
`'@omnitron-dev/prism@<semver>'` dan digest SHA-256 64-heksadesimal yang cocok dengan
`patchedDependencies` milik lockfile serta `patch_hash` setiap snapshot Prism).
`readReleaseGraph` dan `readFrameworkLayout` tetap menolak semua patch
`@omnitron-dev/*` lokal pada rilis kandidat.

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

## Verifikasi sistem yang telah di-deploy {#verify-the-deployed-system}

Sebuah atestasi mencatat apa yang diukur oleh probe mengenai suatu rilis pada stack bernama.
Keberhasilan build saja tidak membuktikan bahwa aplikasi yang telah di-deploy berfungsi.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` menyiapkan probe milik rilis itu sendiri pada node stack dan menjalankannya
di bawah sewa deployment-nya. Proyek menyediakan implementasi probe-nya sendiri.
Daemon mencatat hasilnya beserta asal-usul sumber probe tersebut.

Untuk mengirimkan hasil yang sudah dikumpulkan sebagai gantinya:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan satu mode input: `--on-node` atau `--from`. Daemon memeriksa kesegaran
atestasi terhadap riwayat deployment. Kegagalan probe yang tercatat tetap menjadi
kegagalan; menyimpan hasilnya tidak mengubahnya menjadi gerbang yang lulus.

## Pindahkan rilis antarmesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` di konfigurasi daemon dan simpan kredensialnya
di vault. Perintah transfer menggunakan penyimpanan artefak:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operasi pull memeriksa rilis yang diterima sebelum membuatnya tersedia secara lokal.
`--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek
ketika penyimpanan ditemukan rusak; ini adalah operasi perbaikan eksplisit.

### S3 privat pada node build {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani pembangun di mesin yang berbeda. Gunakan endpoint HTTPS-nya ketika pembangun dapat menjangkaunya secara langsung. Untuk layanan MinIO yang terikat ke loopback, konfigurasikan pembangun pada host penyimpanan dengan endpoint lokalnya. Pada pembangun lainnya, tambahkan rute SSH ke bucket yang sama dalam konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket penerusan privat bagi setiap transfer. CLI, tugas build, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan penerusan lokal ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya ke tujuan tersebut. Nonaktifkan sesi shell, penerusan agen, PTY, dan penerusan jarak jauh. Kunci privat terenkripsi dapat menyebutkan entri vault di `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui pendaftaran node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi cakupan penulis ke objek proyeknya dan berikan pembaca hanya akses yang diperlukan untuk mengambil rilis terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang dikonfigurasi. Inspeksi ini membaca konfigurasi. Konfirmasikan pengiriman sebenarnya dengan memublikasikan rilis yang sudah diperiksa, melakukan pull di host lain, dan membandingkan indeks SHA-256. Rute SSH yang tertutup akan membatalkan transfer. Mengulang operasi akan memeriksa indeks S3. Endpoint loopback pada mesin yang berbeda mengarah ke layanan terpisah kecuali rute dikonfigurasi. Tingkatkan versi semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk penyimpanan bersama, terbitkan kredensial penulis independen untuk setiap awalan proyek dan kredensial hanya-baca untuk konsumennya. Berikan penulis izin PUT dan GET bersyarat pada objek proyek mereka. Pertahankan identitas administratif di host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Pembaca harus gagal menulis, pembangun harus gagal menulis ke awalan proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah melakukan pull di setiap host yang berpartisipasi serta setelah transfer yang terhenti.

Akun OpenSSH khusus penerusan dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan penerusan soket Unix dan penerusan balik, penerusan agen, X11, serta alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan pastikan kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan `sshd -T -C` yang berlaku dan uji tujuan yang diizinkan serta tujuan yang ditolak. Simpan kredensial SSH dan kredensial S3 di vault node masing-masing.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan bersyarat. Image MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan dalam penasihat vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Penasihat keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Pertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, prune melaporkan apa yang akan dihapusnya. Melalui RPC (`OmnitronRelease.prune`)
dan di Console **Releases → Prune**, penghapusan memerlukan digest `review` heksadesimal
64-karakter yang dikembalikan oleh pratinjau (`apply: true` lama ditolak) dan mendukung
cakupan per-proyek. Pemangkasan yang diterapkan melindungi rilis yang disebutkan oleh catatan
deployment terbaru dan pilihan stack aktif (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, serta bukti worker
atau konsumen). Jika riwayat tersebut tidak tersedia
atau rilis yang tercatat tidak memiliki identitas, pemangkasan terapan normal akan menolak. Perlindungan
ini tidak mengatestasi identitas proses saat ini; pertahankan artefak pemulihan
secara eksplisit dan selidiki deployment di luar jalur sebelum penghapusan.

Mempertahankan artefak hanyalah salah satu bagian dari pemulihan. Aplikasi sebelumnya
tetap harus kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

### Penghentian arsip pasca-konfirmasi {#post-confirmation-archive-retirement}

Di penyimpanan rilis privat-daemon default milik pengontrol (dilewati setiap kali
`OMNITRON_RELEASES_DIR` disetel, build sedang berjalan atau dalam antrean, audit tidak
tersedia, atau stack mana pun memiliki operasi yang belum selesai, bukti penempatan yang
tidak lengkap, atau rilis aplikasi yang belum terkonfirmasi), deployment atau serah terima baru yang telah terkonfirmasi secara otomatis menghentikan arsip aplikasi usang yang tidak direferensikan:

- **Himpunan yang dilindungi:** mempertahankan 5 build lengkap terbaru per proyek fisik
  (identitas `project` + `omni`), pilihan stack aktif, konfirmasi peluncuran,
  target deployment aktif dan rilis rollback, rilis worker/konsumen,
  rantai produsen yang diimpor, checkout dengan `src/`, dan transfer `files:job:*`
  yang aktif.
- **Pelepasan izin yang terpakai:** melepaskan izin publikasi Files yang terpakai hanya
  setelah menelusuri rantai deployment terkonfirmasi yang tidak terputus mundur setidaknya dua
  penggantian terkonfirmasi (`depth >= 2`, mempertahankan rollback) dan memverifikasi
  tugas transfer tunggal yang telah selesai terhadap inode direktori rilis fisik.
- **Pelepasan atomik dan reklamasi penerima:** di bawah kunci penulis SQLite,
  memeriksa ulang kepemilikan, secara atomik mengganti nama `<release>/artifacts` menjadi
  `<release>/.retired-artifacts`, dan hanya memutus tautan arsip `.tar.gz` yang terverifikasi
  (mengisolasi arsip yang rusak atau tidak lengkap alih-alih menghapus byte yang belum
  terverifikasi). Direktori rilis, jalur gateway `statics/`, `manifest.json`, dan
  log persiapan tetap utuh, pohon worker yang terpasang tidak disentuh, rilis yang dihentikan
  dihapus dari daftar yang dapat di-deploy (`loadRelease` menolak dengan `'The
  release archives have been retired'`), dan hasilnya diaudit sebagai
  `release.retention.archived` atau `release.retention.deferred`. Setelah promosi
  pengontrol yang terkonfirmasi menghentikan arsip usang secara lokal, pengontrol juga
  memberi tahu slave penerima yang menganggur melalui `OmnitronFileNode.confirmArchiveRetirement`
  (ketika `OMNITRON_RELEASES_DIR` tidak disetel) untuk melepas dan menghapus arsip rilis usang
  yang terverifikasi serta pohon instalasi yang terbukti telah berhenti secara aman melalui
  penelusuran deskriptor `O_NOFOLLOW` (mengaudit `release.retention.recipient-archived`
  atau `release.retention.recipient-deferred`), dengan meninjau ulang hingga 4 pembersihan
  penerima tertunda yang paling lama pada peluncuran terkonfirmasi berikutnya.

## Integrasi perkakas proyek {#project-tool-integration}

Probe khusus aplikasi dan perkakas akun merupakan milik repositori
aplikasi. Omnitron menyediakan transport node, koordinasi deployment, dan
alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace
berasal dari nama proyek terdaftar, diubah menjadi huruf kapital dengan tanda baca diganti
garis bawah. Nilainya menggunakan awalan kontainer stack yang sebenarnya. Oleh karena itu, proyek
bernama `sample` menerima `SAMPLE_PG_CONTAINER`, meskipun
kontainernya menggunakan awalan kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi lingkungan uji integrasi
tanpa menjadikan identitasnya bagian dari kerangka kerja.

Perkakas TypeScript sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini adalah titik masuk server/CLI: jauhkan dari bundel browser dan biarkan
daemon menyimpan kredensial transport di vault-nya. Pipeline CLI dan Console
reguler tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah menyiapkan build. Untuk mengetahui apakah Pipeline tersebut
juga mengaktifkan aplikasi yang dimaksud, periksa target yang tersimpan dan
tanda terima eksekusi secara terpisah. Pembantu di
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat tanpa percobaan ulang atau dependensi. Target mengikat proyek, stack, ID node, commit operator, revisi, dan digest artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang ditinjau? | `matchesDeploymentRequest` membandingkan ID eksekusi dan Pipeline, revisi definisi yang diharapkan, target, dan digest ulasan opsional. Eksekusi berparameter tidak dapat memenuhi syarat. |
| Apakah eksekusi melaporkan aktivasi? | `deploymentConfirmed` mensyaratkan keberhasilan untuk eksekusi dan satu langkah Xec tersebut, kode keluar nol, serta baris JSON akhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan bercakupan.
Fungsi ini menolak baris yang tidak terkait dari pengontrol lama yang mengabaikan cakupan.
Rute yang tersimpan tidak memberikan otoritas apa pun. Untuk status proses saat ini, ikuti
[rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Membangun commit proyek dan runtime yang disematkan |
| `omnitron release list` | Mencantumkan artefak pengontrol dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Mengamati penempatan stack, status proses, dan riwayat deployment terpisah |
| `omnitron release show <id>` | Memeriksa commit, gerbang, dan artefak |
| `omnitron release attest <id>` | Mencatat hasil probe untuk suatu stack |
| `omnitron release push <id>` | Mengunggah ke penyimpanan artefak yang dikonfigurasi |
| `omnitron release pull <id>` | Mengambil dan memverifikasi rilis yang tersimpan |
| `omnitron release prune` | Mempratinjau atau menerapkan retensi |

Gunakan `--help` pada suatu perintah untuk melihat daftar opsinya secara lengkap.

## Menyiapkan rilis tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi paket dan digest artifak. Menginstal ulang suatu versi paket tidak menghapus direktori yang sedang berjalan saat ini. Membuka kembali publikasi jarak jauh yang sudah disiapkan akan menggunakan kembali jalur aplikasi yang tercatat (baik `directory`/`treeSha256` utama maupun `requestDirectory`/`requestTreeSha256` serah terima terkelola ditambah `installationDigest`) dan memvalidasi peta direktori, akun, dan pasangan secara lengkap **sebelum** mengekstrak atau menyentuh aplikasi mana pun — menolak setiap pasangan yang berubah atau ketidakcocokan direktori alih-alih mengalokasikan direktori tumbukan UUID tambahan. Transfer yang gagal, validasi arsip yang gagal, atau pemeriksaan target yang gagal akan membiarkan file aplikasi yang ada tetap di tempatnya. Rilis yang diperiksa tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan warisan eksplisit memiliki pemeriksaan instalasi dan mesin yang terpisah; jalur ini bukanlah cadangan untuk rilis yang diperiksa yang ditolak.

Tanda terima instalasi mencatat SDK dan payload aplikasi yang tidak berubah, identitas produsen dan konsumen, target eksekusi persis, serta pengikatan pemilik fisik. Penggunaan kembali tanda terima pemilik lain ditolak meskipun byte SDK-nya cocok. Persiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat mengubahnya secara diam-diam menjadi aplikasi pengembangan.

Untuk setiap node, semua artifak yang dipilih harus berhasil diinstal dan dimigrasi sebelum menerbitkan definisi boot baru. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi sebelumnya yang berhasil mungkin sudah di-commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel mundur dan pencadangan basis data yang terverifikasi.

Publikasi mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis kontrak peningkatan host eksplisit sambil tetap mempertahankan hook-nya, dan menulis file boot privat melalui penggantian file atomik. Snapshot pendaftaran privat di node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan publikasi/pendaftaran. Publikasi multi-file dapat terinterupsi; preflight peningkatan host menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi tidak dengan sendirinya membuktikan bahwa proses yang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Build di depan checkout yang sedang berjalan {#published-source}

Misalkan checkout terdaftar yang bersih perlu tetap berada di revisi A sementara branch yang diterbitkan sudah siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, letakkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek ini menerima tepat tiga bidang.

| Bidang | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Branch yang di-checkout, ref branch lokalnya, dan HEAD harus sesuai. |
| `commit` | SHA lengkap dari B, commit berbeda yang merupakan turunan dari A. Ref pelacakan remote lokal dan branch yang diiklankan oleh remote harus sama-sama menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Penerbit membangun snapshot bersih dari ref pelacakan yang terverifikasi, membiarkan checkout terdaftar dan dependensinya tetap di tempatnya. Perubahan pada salah satu revisi atau remote sebelum pengiriman akan memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan branch di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang dikirim telah berjalan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti branch lokal. Untuk serah terima backend, verifikasi secara terpisah setiap
[tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Pengujian selektif, build penerbit, dan bundel offline {#selective-tests-and-issuer-builds}

- **Pratinjau dan eksekusi pengujian selektif:** pratinjau gerbang pengujian mana yang akan dijalankan oleh build pada revisi yang disematkan sebelum memulainya:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (meneruskan `--test-scope <digest>` yang dikembalikan akan mengikat build ke pilihan persis tersebut; perhatikan bahwa clone dangkal tanpa riwayat `--test-base` tidak dapat membuktikan set yang terdampak). Proyek yang mengimplementasikan gerbang selektif mengekspos
  `scripts/gates.mjs --only=...`. Stack yang mengimpor artifak produsen juga dapat memberlakukan `release.requiredProducerGates` di `StackReleaseRequirements`.
- **Build penerbit dan bundel registri offline:** delegasikan pembuatan rilis ke
  node penerbit yang terdaftar dengan `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (memvalidasi `--run-id` sebelum menyelesaikan baseline pengujian, menguras seluruh aliran stdout sebelum memvalidasi tanda terima build penerbit, dan menahan
  `releaseBuild` setiap kali langkah jarak jauh berakhir dengan `remoteOutcome === 'unconfirmed'`;
  atau periksa rencana build dengan `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Untuk build penerbit Linux x64 tanpa akses registri langsung, berikan mirror offline yang terverifikasi melalui `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifikasi subpohon web offline dan `sourceStamp` asli:**
  `inspectReleaseArtifact` memverifikasi baik `subtree: { directory, manifestSha256, artifactSha256 }`
  untuk build web statis maupun `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) untuk artifak asli.
- **Adopsi SDK vendored dan persiapan rollback:** vendorkan revisi Omnitron yang bersih
  dengan `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  dan adopsi melalui `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Sebelum mengalihkan stack konsumen ke rilis SDK registri baru, siapkan snapshot rollback-nya dengan
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  lalu periksa token yang disiapkan yang dihasilkan dengan
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` dan `--check` saling eksklusif, dan `--previous` memerlukan
  `--registry-artifacts`).

### Pool aset statis yang tidak dapat diubah {#immutable-static-asset-pools}

Untuk mencegah `ChunkLoadError` saat pengguna membiarkan tab tetap terbuka di seluruh deployment frontend, pertahankan aset ber-hash sebelumnya dalam pool aset tidak dapat diubah milik host di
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

Setiap permintaan mendeklarasikan pemilik `(project, stack, app)` dan manifes SHA-256 direktori lengkap. Publikasi menolak tumbukan URL dengan byte yang berbeda, mencatat manifes tertunda yang tahan lama untuk pemulihan dari crash, dan menyajikan respons `404` asli dengan `Cache-Control: no-store` untuk aset yang tidak ada (tidak pernah menggunakan fallback HTML SPA). Skrip deployment sisi server dapat menggunakan `RemoteDeployer.carryPreviousBuildForward`
(cakupan pemilik), `immutableAssetsRoot(owner)`, `publishLocalAssets`, dan
`verifyLocalAssets` (`LocalAssetProof`) dari
`@omnitron-dev/omnitron/operations`.

### Menyiapkan gateway saat situs lama masih melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta staging selama pengiriman Files **pertama**.
Dari checkout pengendali yang sudah di-build dengan kebijakan aplikasi yang ditinjau, berhenti di tahap persiapan untuk memeriksa hasilnya sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Persiapan memverifikasi pohon kandidat saat situs asli tetap aktif.
Persiapan yang sudah ada mempertahankan input aslinya. Saat aktivasi, transisi
`preserve` memeriksa infrastruktur yang sedang berjalan serta pohon sumber dan target yang telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang ada, kedua peer harus mendukung
`--stage-gateway-lua`. Sertakan opsi ini bersama `--stage-direct-gateway` pada persiapan pertama. Hanya satu file reguler `lua/<name>.lua` dengan mode `0644`
yang boleh berubah di pohon yang di-mount. Direktori tersebut harus tetap di-mount sebagai baca-saja di kontainer gateway yang sama.

Selama penghentian yang dipertahankan, penerima memverifikasi byte yang di-mount, menguji konfigurasi, dan mengizinkan satu kali muat ulang setelah validasi. Penerima harus mengamati worker pengganti yang stabil di bawah master yang sama. Pembatasan pemeliharaan gateway menggunakan Redis Lua compare-and-set pada kunci deploy dan notice, dan baik peningkatan host maupun peluncuran aplikasi memverifikasi `/` dan `/api/main/health` (mensyaratkan JSON
`status: "online"` dan menolak fallback HTML SPA) di bawah satu generasi gateway dan token probe. Pengiriman peluncuran aplikasi menggunakan
`OmnitronProject.dispatchReviewedRelease` (mengikat penghitung percobaan pengendali sekali pakai sehingga pengiriman yang terinterupsi dapat dilanjutkan sekali dengan aman, mensyaratkan 3 pengamatan sehat baru yang berjarak minimal 5 detik serta memverifikasi `builder.sdk` dan handle pool worker); deployment Linux tanpa pengawasan juga dapat dijalankan melalui
`pnpm exec xec update deploy <policy>`. Jika balasan hilang atau worker menyimpang, simpan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi operasi sebelum melakukan tindakan lain. Jangan ulangi muat ulang.

Jika unggahan gateway langsung ditolak sebelum publikasi, CLI penerima keluar dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa mengubah pemilih aktif atau aplikasi yang sedang berjalan. Baik pengendali maupun CLI penerima dapat meninjau satu kali percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hilangkan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec memulihkan input staging asli dari jurnal persiapan. Peninjauan memverifikasi permintaan asli, kedua pohon aplikasi yang terinstal pada penerima, pemilih aktif, dan bukti penolakan (protokol 1 memeriksa satu unggahan yang ditolak dan tidak tersentuh yang cocok dengan ukuran arsip dan SHA-256; protokol 2 memverifikasi segel penolakan bertipe). Percobaan ulang hanya men-stage pohon statis tanpa menginstal ulang aplikasi, mengalihkan pemilih, atau memuat ulang gateway.

Untuk stack pohon kerja lokal dengan kontainer yang dipertahankan, lihat
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) untuk meninjau dan mengesahkan satu perubahan `lua/*.lua` lokal terhadap commit Git dan file yang ter-mount langsung. Setelah cold boot pada stack lokal yang dinonaktifkan tanpa monitor infrastruktur aktif, tinjau terlebih dahulu kontainer yang dipertahankan dengan
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (yang menandai `coldGateway: true` dan memerlukan `--review <digest>` eksplisit untuk mencatat
`retainedGatewaySha256`), lalu jalankan
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Mengonfirmasi cold gateway membuat aplikasi tetap berhenti (`savedStart: null`,
`launch: "separate-review-required"`) dan tidak mengizinkan peluncuran, pembaruan SDK, pencadangan, atau migrasi basis data.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik yang tidak dapat diubah. Pilih satu ID node atau `--local` dan berikan `--request` dengan pemilik serta inventaris sumber yang disematkan. Tanda terima melaporkan file yang ditambahkan dan digunakan kembali. Hal ini dapat menjaga chunk ber-hash lama tetap tersedia bagi peramban selama peralihan.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun layanan terdaftar dengan deskriptor arsip privat `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum publikasi:
`omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terinstal dan bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan direktori kunci privat, `omnitron fleet receive-static` mengalirkan dan memvalidasi arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan secara baca-saja, `omnitron fleet select-static` memeriksa atau mengalihkan pemilih langsung, dan `omnitron fleet gateway-operation` menangani publikasi yang disetujui. Jalankan alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat
[panduan peningkatan host](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md).

Untuk migrasi PostgreSQL aditif yang memerlukan staging rilis pengembalian SDK yang sama dan kompatibel (`xec recovery-handlers`), memverifikasi program migrasi registri historis (`reviewRegistryCliRelease`), dan mengoordinasikan pemilik data PostgreSQL terdaftar (`xec migrate-release`), lihat
[Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

### Verifikasi startup daemon berikutnya {#verify-daemon-startup}

Sebelum upgrade daemon terkontrol, Omnitron membandingkan inventaris yang sedang melayani dengan konfigurasi yang akan dimuat oleh daemon baru dari disk. Aplikasi yang hilang atau path rilis yang usang akan menggagalkan preflight sebelum daemon dihentikan. Eksekutabel Node aktual milik daemon yang di-fork akan dicatat dan digunakan kembali untuk restart terkontrol, tanpa mengubah tautan Node global pada host. Upgrade systemd mempertahankan binding runtime unit yang telah dicatat. Pemeriksaan kesehatan khusus aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime akan menggunakan Node 22.23.4 secara default. Runtime yang sudah ada tidak akan diganti secara global oleh suatu deployment. Periksa kompatibilitas engine aplikasi dan gunakan konfigurasi runtime atau supervisor yang cakupannya ditentukan secara eksplisit saat meng-upgrade host yang menjalankan perangkat lunak lain.
