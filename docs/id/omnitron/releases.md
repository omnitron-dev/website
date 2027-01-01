---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artefak, lakukan atestasi pada stack, dan pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "c4dc8d1fb979b6c7"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan pembangunan artefak dari proses deployment-nya. Sebuah rilis mencatat **project commit** dan **Omnitron commit** yang digunakan untuk membangun aplikasinya. Proses build berjalan di dalam clone yang bersih serta menyimpan gate, artefak, dan manifesnya.

## Pengembangan SDK lokal dan deployment registry {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registry](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan reader terpisah kepada build runner. Verifikasi bahwa versi yang disematkan sudah tersedia sebelum membuat rilis.

Commit versi platform yang persis sama di katalog pnpm Anda beserta lockfile registry yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan hook pnpm kecil untuk repositori consumer. Commit hook tersebut dan lockfile yang telah diperbarui. Hentikan aplikasi working-tree sebelum mengganti dependensi yang terinstal. Dari workspace consumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah tersebut membangun paket-paket yang dipilih dan memverifikasi resolusi fisiknya di seluruh importer workspace. Profil privat di bawah `.omnitron/dev-sdk` menyediakan override lokal dan lock pnpm untuk instalasi normal, perintah pengujian, dan IDE. Biarkan perintah ini tetap berjalan saat Anda mengedit platform. Perintah ini memantau perubahan sumber, menunggu build berhasil, lalu menyegarkan aplikasi online terdampak yang kebijakan watch-nya diaktifkan pada stack lokal bernama tersebut. Frontend Vite dapat menyajikan modul hasil build dari paket yang dipilih melalui jalur HMR normalnya. Hilangkan `--stack` untuk menangani reload aplikasi sendiri. Gunakan `--no-watch` untuk menginstal profil secara terpisah. Lanjutkan dengan `omnitron sdk dev --stack dev`. Pilihan yang disimpan tetap bertahan, tetapi watcher adalah proses foreground: proses tersebut berhenti ketika perintah itu keluar.

Mengubah pilihan terlebih dahulu akan mempertahankan instalasi dependensi dan output build saat ini di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari cadangan basis data aplikasi: fitur ini memungkinkan `sdk recover` memulihkan byte SDK sebelumnya secara persis tanpa build ulang atau resolusi dependensi ulang. Tempatkan cache pada volume pengembangan dengan ruang yang cukup untuk jumlah byte yang dilaporkan dipertahankan. Build ulang satu kali secara eksplisit atau start yang telah ditinjau juga mempertahankan salinan pemulihan saat pilihan tersebut sudah aktif. Cache hit Turbo tetap dapat menggantikan file di direktori output.

Mulai Omnitron 0.4.13, setiap baris progres SDK menyebutkan fase berikutnya dan memberikan durasi fase yang telah selesai beserta total waktu yang telah berlalu. Inventarisasi mengukur file yang dipilih. Retensi menyalin file tersebut dan memeriksa salinannya. Verifikasi memeriksa ulang file asli dan menyimpan bukti pemulihan. Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan file, pemeriksaan input, hashing receipt, verifikasi arsip, dan penyalinan independen dijalankan dengan konkurensi terbatas (penyalinan pohon sibling paralel melalui jalur bersama, hashing worker-thread yang dapat dibatalkan untuk pohon nontrivial, serta anggaran deskriptor file bersama selama verifikasi arsip framework yang terinstal). Baris progres melaporkan file reguler yang selesai, symbolic link, dan MiB logis paling sering sekali setiap 2 detik selama `retain` dan sekali saat `verify` (mencakup byte logis termasuk kandidat cache yang dibuang dan file hasil clone, bukan penggunaan disk fisik). Bukti tersebut mencatat konten, mode, dan symbolic link dalam urutan deterministik. Jika penyalinan gagal, semua penulis aktif diselesaikan sebelum direktori staging privat dihapus. Pemulihan menolak suntingan asing atau penulisan yang terputus yang kepemilikannya tidak dapat dipastikan. Hentikan consumer sumber sebelum pemulihan; timeout bukan bukti bahwa penulis lama telah berhenti.

Untuk stack working-tree yang sengaja dihentikan, pastikan terlebih dahulu bahwa penghentian terakhirnya mempertahankan infrastruktur. Dapatkan tinjauan start baru pada status terhenti tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu kali start untuk penghentian tersebut. Generasi aplikasi pertama yang terkonfirmasi menetapkan receipt SDK. Jika balasannya hilang, periksa status yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola HMR-nya sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk satu kali start yang ditinjau.

`omnitron --json sdk status` melaporkan origin aktif dan jumlah impor yang terverifikasi.
Tambahkan `--explain` untuk diagnostik offline yang membandingkan metadata registry lokal, revisi/pohon checkout, lockfile/input, versi SDK yang diresolusi, dan `previous.identity` (mengidentifikasi receipt macOS yang lebih lama sebagai `device-changed-without-uuid` — receipt macOS baru mengikat UUID volume APFS + inode sehingga remount tetap dapat diverifikasi, dan `verifyPreparedRegistryInputs` mendukung migrasi dari receipt nomor perangkat yang lebih lama) tanpa menghubungi pemilik eksekusi (`admission: "not-checked"`).
Tambahkan `--stack dev` untuk memeriksa receipt yang ada terhadap generasi pemilik saat ini, termasuk rantai pembaruan runtime `local-sync` yang diterima yang diverifikasi melalui baseline `registrySdk` baca-saja yang tercatat selama persiapan runtime lokal yang ditinjau (yang meresolusi batas `registeredPath` tertaut ke `root` fisiknya dan tidak pernah memutasi receipt instalasi atau mengotorisasi pemilihan/pemulihan SDK).
Untuk mengonfirmasi satu peluncuran `preserve` baru (atau perubahan yang terbatas pada `staticCheckoutFiles` yang dideklarasikan) pada SDK registry yang diterima dan tidak berubah tanpa menyentuh stack lain, jalankan
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(atau `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Revisi repositori consumer pada `sdk reattest` dan transisi SDK menerima ID objek Git huruf kecil lengkap dalam format **SHA-1 (40 hex)** maupun **SHA-256 (64 hex)** yang sesuai dengan `--show-object-format=storage` — hash singkat dan tag ditolak, kedua checkout dalam transisi atau tinjauan statis harus menggunakan format objek consumer yang sama, dan revisi framework/runtime (`--omni-commit`, `--reader-commit`, `framework`) tetap berupa SHA-1 40 karakter.
Saat memeriksa proyek lokal sejawat yang menyematkan pnpm berbeda selama `sdk registry --prepare/--check/--review`, atur `OMNITRON_SDK_INSPECTION_PNPM` ke jalur executable pnpm absolut. Pada transisi registry tercakup **pertama** (`omnitron sdk registry --previous-registry-artifacts --stack <name>` dengan `--prepare` atau `--prepared --start-stopped` dan tanpa receipt peluncuran SDK sebelumnya), perencana dapat mempertahankan satu patch `@omnitron-dev/prism@<semver>` yang telah di-commit secara persis di bawah `patches/<name>.patch` (blob Git reguler `<= 1 MiB`, dirujuk oleh `pnpm-workspace.yaml` dan disematkan oleh SHA-256 di lockfile) untuk rollback setelah verifikasi dalam memori yang ketat atas penggantian teks LF yang persis di hingga 16 file `dist/**/*.js` / `dist/**/*.d.ts` (total `<= 8 MiB`); patch yang terverifikasi muncul di bawah `plan.before.rollbackPatch` (tercakup oleh digest tinjauan), sementara rilis kandidat harus berpindah ke versi `@omnitron-dev/prism` dan commit framework yang berbeda **tanpa** patch `@omnitron-dev/*` apa pun. Lihat [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Setelah menghentikan aplikasi yang menggunakan SDK dev, pilih perintah yang sesuai dengan distribusi pada lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi yang terinstal dan SHA-512 cocok dengan lockfile registry yang dibekukan. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, file paket yang terinstal, dan dependensi framework transitif cocok. |

Atur `omnitron.release.frameworkInput` di manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut pada build rilis. Untuk rilis vendored, sertakan revisi framework lengkap dengan `--omni-commit` beserta repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum menginstal proyek. Gunakan `omnitron sdk recover` jika pergantian distribusi terputus.

## Membangun ulang artefak {#rebuilding-an-artifact}

Build tertarget meresolusi nama stack yang sama seperti daemon. Build ini membaca `omnitron.stacks.json` dari direktori terdaftar di dalam checkout bersih, lalu menerapkan deklarasi dari file ekosistem dengan prioritas lebih tinggi jika terjadi tabrakan nama. Pemilihan artefak, program migrasi basis data, dan statik gateway menggunakan peta yang telah diresolusi tersebut. File stack yang tidak valid akan menghentikan build.

Daftarkan direktori yang berisi konfigurasi ekosistem. Builder meng-clone seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini dari jalur yang terdaftar. Dimulai dari sana, builder mencari `pnpm-lock.yaml` terdekat yang sudah di-commit hingga ke root repositori. Direktori lockfile tersebut memegang kendali atas instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang dapat berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di `project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi bootstrap. Selama pemaketan, builder meresolusi entry point publiknya di dalam graf aplikasi yang terinstal. Dependensi Titan yang hanya disediakan oleh workspace induk akan gagal dalam pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang telah di-commit serta manajer paket yang disematkan. Timestamp build dalam paket framework yang bersih adalah waktu commit; catatan rilis mencatat waktu aktual saat build berjalan. Ekspor sumber tanpa metadata Git dapat menyertakan `SOURCE_DATE_EPOCH` dalam detik Unix bulat untuk stempel build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan dipaketkan secara independen serta memverifikasi bahwa perubahan isi file atau izin eksekusi akan mengubah hash-nya.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut tidak dengan sendirinya mengidentifikasi proses yang sedang berjalan, atau membuktikan bahwa dependensi native yang dibangun untuk macOS akan berjalan di Linux. Gunakan receipt peluncuran dan runtime tujuan saat memeriksa sebuah stack.

### Memilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artefak, dan pembersihan menggunakan `OMNITRON_RELEASES_DIR` yang sama. Tanpa variabel ini, rilis disimpan di `$OMNITRON_HOME/releases` (default: `~/.omnitron/releases`). Atur variabel ini di lingkungan controller maupun CLI untuk menempatkan checkout sumber, dependensi build yang terinstal, log, dan artefak pada disk khusus.

Buat direktori pada disk build yang sudah terpasang (mounted) terlebih dahulu. Sebagai contoh:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus bersifat absolut dan sudah ada. Disk yang tidak tersedia akan menggagalkan operasi; Omnitron tidak membuat jalur mount pengganti atau beralih ke disk sistem. Output build sementara menggunakan direktori privat unik di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows). Setiap proses turunan menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan pembatalan akan menghapusnya. Penghentian paksa proses build dapat menyisakan data sementara. Jaga agar jalur root sementara tetap pendek saat pengujian membuat soket Unix. `--keep-source` mempertahankan checkout sumber, tetapi bukan file sementara.

Pemilihan penyimpanan merupakan tanggung jawab host. Override lingkungan per build tidak dapat mengubah jalur ini. Mengubah direktori tidak memigrasikan katalog yang sudah ada: pertahankan artefak dan pendaftarannya, serta koordinasikan setiap pemindahan dengan build dan deployment yang sedang aktif. Controller yang sedang berjalan harus menerima pengaturan yang sama melalui aktivasi normal yang ditinjau.

### Mengkualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Pasang dependensi di setiap checkout menggunakan target Node dan versi pnpm yang disematkan oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke seluruh `node_modules` milik checkout lain juga menggunakan kembali status workspace dan tautan checkout tersebut; lockfile yang cocok saja tidak menjadikannya instalasi checkout ini. Sebaliknya, bagikan [penyimpanan beralamat konten](https://pnpm.io/symlinked-node-modules-structure) milik manajer paket. Pada checkout baru, jalankan pemeriksaan yang dideklarasikan proyek secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi ketika store sudah berisi setiap paket yang diperlukan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan keutuhan lockfile, pemeriksaan integritas arsip, dan skrip build yang diizinkan. Menjalankan biner pengujian yang mendasarinya secara langsung dapat membantu mendiagnosis kegagalan, tetapi tidak membuktikan bahwa titik masuk manajer paket yang normal telah lolos. Dependensi native harus sesuai dengan Node, sistem operasi, dan arsitektur yang dipilih.

Pemeriksaan salinan kerja mencakup berkas yang ada selama eksekusi tersebut. Untuk sebuah rilis, commit sumber yang dimaksud dan gunakan builder yang ada. Builder tersebut membuat clone baru, memasang dari frozen lockfile, dan mencatat gate serta artefak yang dideklarasikan. Untuk arsip framework yang di-vendor, berikan revisi sumber lengkapnya dan repositori lokal yang memuatnya; builder akan mereproduksi dan memverifikasi byte arsip tersebut. Reproduksi menjalankan `pnpm run build` yang dideklarasikan framework, termasuk setiap langkah generasi/deklarasi tambahan, dengan pembacaan cache Turbo dinonaktifkan. Langkah ini tidak menggantikannya dengan daftar tugas parsial. Hasilnya harus cocok dengan SHA-512 setiap arsip yang di-commit sebelum instalasi aplikasi atau gate dijalankan.
Repositori Git lokal merupakan sumber yang didukung dan tidak memerlukan push.

Build paket SDK saat ini menyelesaikan compiler dari lockfile workspace. Untuk SDK historis, simpan alat build yang diperlukan oleh revisi tersebut di `PATH` builder terisolasi. Jika skrip build-nya memanggil `npx`, sertakan npm CLI yang dibundel dengan distribusi Node.js yang disematkan. Jalankan build yang dideklarasikan paket tersebut pada image yang sama, dengan `PATH` dan kebijakan jaringan yang sama, sebelum mengkualifikasi rilis penuh. Tanda terima untuk build penuh mengidentifikasi artefak yang dihasilkan.

Direktori controller terisolasi menjaga pendaftaran kualifikasi dan output terpisah dari registri controller yang sedang berjalan. Buat direktori baru untuk percobaan tersebut, biarkan daemon-nya tetap berhenti, dan gunakan direktori yang sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat berada di dalam subdirektori monorepo. Deklarasikan gate melalui `omnitron.release.gates` di `package.json` workspace atau berkas `scripts/gates.mjs` yang sudah ada (yang harus berupa blob Git reguler pada commit yang disematkan), jangan keduanya. Opsional `omnitron.release.gateTimeoutMinutes` memetakan nama `omnitron.release.gates` yang dideklarasikan ke batas waktu dalam menit bulat (`1..1440`, default `120` menit, dicatat dalam setiap `GateOutcome.timeoutMs`). Builder memverifikasi nama gate `package.json`, timeout, input Git `omnitronEsbuildRecovery`, dan isi skrip — serta keberadaan/jenis `scripts/gates.mjs` — terhadap commit Git yang disematkan setelah instalasi dan sebelum **setiap** skrip gate sehingga lifecycle hook tidak dapat mengubah kebijakan gate pasca-checkout. Tanpa keduanya, manifes mencatat `not-run`; sebuah artefak bukanlah bukti bahwa pengujian telah lolos. `OMNITRON_HOME` mengisolasi status controller, bukan basis data pengujian, port aplikasi, atau layanan eksternal. Konfigurasikan hal-hal tersebut secara terpisah untuk pemeriksaan proyek.

### Pertahankan semantik resolusi manajer paket {#keep-package-manager-resolution-semantics}

Rilis yang diperiksa mempertahankan grafik dependensi produksi yang dipasang dari frozen lockfile-nya. Penggunaan ulang build melakukan hash terhadap aturan override pnpm yang efektif, urutannya, dan isi arsip override lokal. Oleh karena itu, berkas berkualifikasi versi, alias, pemilih khusus induk, dan penghapusan dependensi berpartisipasi dalam identitas build yang sama tanpa dikonversi ke aturan manajer paket lain. Mengubah byte arsip di jalur yang sama membatalkan penggunaan ulang; checkout identik di jalur sementara lain tidak membatalkannya. Arsip override lokal harus tetap berada di dalam workspace yang dipilih dan mempertahankan byte-nya yang terverifikasi.

Bundel sumber yang dapat dipasang melalui npm merupakan output yang berbeda. Bentuk override yang didukungnya lebih sempit. Secara khusus, `parent>child` milik pnpm menargetkan turunan langsung, sedangkan override bersarang npm juga memengaruhi turunan yang lebih dalam. Omnitron menolak konversi yang tidak didukung alih-alih memperluas efeknya. Arsip lokal berkualifikasi versi juga memerlukan jalur rilis yang diperiksa:

```bash
omnitron release build <project>
```

Ini memaketkan grafik terpasang yang terverifikasi untuk target yang dipilih. Langkah ini tidak melonggarkan pemeriksaan penerimaan sumber, lockfile, arsip, maupun runtime. Lihat [semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides) asli dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi provenans build publik di CLI, Console, dan manifes yang diekspor. Gunakan Git credential helper atau agen SSH untuk autentikasi. Build rilis menolak URL remote yang berisi informasi pengguna HTTP, kata sandi, parameter kueri, atau fragmen sebelum melakukan clone atau mencatat alamat tersebut. Nama pengguna SSH biasa dan jalur repositori lokal tetap didukung.

Manifes yang tidak aman atau cacat format yang sudah ada dilaporkan sebagai **invalid manifest**, dengan alasan penolakan yang aman; manifes tersebut tidak ditampilkan sebagai build yang belum selesai. Katalog menahan metadata mentahnya, termasuk manifes produsen yang disematkan. Pemeriksaan penerimaan memverifikasi identitas yang sama tanpa mengubah byte yang disematkannya. Pulihkan manifes asli yang terverifikasi atau buat rilis baru dengan remote bebas kredensial; menyunting manifes yang dipilih akan membatalkan digest-nya.

### Operasi proyek independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build** di Console. Keduanya mengirimkan ke layanan Netron yang sama. ID pekerjaan yang dikembalikan mengidentifikasi pekerjaan di seluruh klien. Menutup klien membiarkan pekerjaan tetap berada di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terpasang, slot build, dan dukungan publikasi. Dialog build Console membaca kapabilitas yang sama dan menghormati controller yang lebih lama dengan satu builder eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan. Pengiriman duplikat ditolak dengan menyertakan ID pekerjaan yang ada. Gunakan ID tersebut untuk mengikuti atau membatalkan pekerjaan. Controller memulai hingga dua build secara default, atau satu pada builder ber-CPU tunggal. Atur `releaseBuildConcurrency` dalam konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan pekerjaan yang mengantre akan menghapusnya sebelum instalasi atau eksekusi. Setiap pekerjaan yang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya sendiri.

Pekerjaan yang mengantre dan berjalan muncul di tampilan **Releases** proyek. Workspace global menampilkan pekerjaan aktif di seluruh proyek. Operator dapat membatalkan satu pekerjaan. Viewer dapat memeriksa progresnya. Override lingkungan memerlukan akses administrator. Riwayat pekerjaan menyimpan nama variabel lingkungan dan menghilangkan nilainya. Setelah controller dimulai ulang, manifes akhir memulihkan hasilnya. Pekerjaan yang tidak lengkap diidentifikasi sebagai terputus dan tersedia untuk diperiksa. Gunakan pengiriman baru untuk mencobanya lagi.

#### Men-deploy rilis yang terkualifikasi {#deploy-a-qualified-release}

Lakukan build pada mesin yang cocok dengan target eksekusi, termasuk executable Node, ABI, dan libc. Titik masuk foreground `release build` mendukung builder CI terisolasi tanpa controller yang aktif. Penyimpanan rilis kompatibel S3 bersama yang terkonfigurasi membawa rilis terkualifikasi antara builder dan controller. Indeks dipublikasikan setelah semua byte tiba. Penulis saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan meng-commit indeks format 2 menggunakan S3 PUT bersyarat. Penerbit konkuren dengan build berbeda di bawah ID yang sama tidak dapat menimpa payload pemenang. Pengukuran konkuren dari build yang sama digabungkan terhadap indeks saat ini. Pembaca memverifikasi setiap payload dan manifes sebelum memasang rilis.

Tingkatkan controller yang memublikasikan atau menarik dari penyimpanan bersama sebelum mengaktifkan penulisan format 2. Pembaca saat ini juga menerima format 1. Indeks lama yang tidak berubah tetap dalam format 1. Memperbarui isinya atau menjalankan perbaikan akan memublikasikan snapshot format 2 yang terverifikasi. Aplikasi yang sudah terpasang menggunakan pilihan lokalnya. Endpoint S3 harus mendukung PUT bersyarat dan ETag yang kuat.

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

**Releases → Build a release** menawarkan **Publish verified build to shared store** ketika controller mengumumkan tujuan yang terkonfigurasi. Kedua klien mengirimkan pekerjaan yang sama. Publikasi dimulai setelah semua gate lolos dan artefak yang diminta selesai dibangun. Tanda terima akhir menyertakan SHA-256 indeks. Jika controller kehilangan balasan, periksa pekerjaan dan gunakan `release push <id>` untuk merekonsiliasi build yang telah selesai. Builder terisolasi tetap dapat menjalankan build foreground dan memublikasikan direktori yang diperiksanya dengan `release push` dari mesin yang terkonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID rilis persis. Pemeriksaan awal bersifat hanya-baca. **Fetch and verify** mentransfer rilis yang hilang ke dalam katalog controller dan mengulangi pemeriksaan penerimaan target. Persiapan juga men-stage arsip terpasang untuk stack lokal. Operator pada stack yang berbeda yang meminta rilis hilang yang sama berbagi unduhan tersebut. Direktori lokal yang tidak lengkap tetap utuh untuk penyelidikan. Perintah eksplisit `stack start --release` dapat mengambil langsung dari penyimpanan yang terkonfigurasi. Pemulihan otomatis menggunakan pilihan yang sudah terpasang.

Selama proses start, CLI interaktif dan Console menampilkan perubahan observasi node dan aplikasi untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack sementara eksekusi berlanjut. Transfer yang selesai atau feed progres yang tidak tersedia tidak menandakan proses start telah tuntas. Setelah deployment, periksa tanda terima peluncuran dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi penerimaan dan start yang sama. Periksa kompatibilitas basis data dan simpan titik pemulihan khusus stack ketika migrasi mengubah data yang dipersistensikan.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node yang terpisah, proyek melakukan deployment secara independen. Deployment imutabel menunggu hingga lima menit untuk penulis yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 dalam deklarasi stack. Nilai nol langsung melaporkan kontensi. `stack progress` dan tampilan deployment Console menunjukkan node yang ditempati beserta stack yang menahannya. Node lain yang telah diperoleh dilepaskan saat menunggu. Pemeriksaan penerimaan baru mendahului mutasi pertama setelah kontensi. Perintah jarak jauh yang belum terselesaikan memerlukan pemeriksaan. Semua node target harus dapat dijangkau untuk memperoleh lease-nya bagi deployment imutabel.

Desain control plane menjelaskan batas kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multi-proyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa asal-usul migrasi {#inspect-migration-provenance}

Sebuah artefak aplikasi mencatat paket Git pemiliknya di
`artifacts[].packageSource`. Peta `migrations` mengidentifikasi file migrasi
yang terlacak; `migrationPrograms` mengidentifikasi modul entri yang dideklarasikan
secara eksplisit, termasuk registri yang nama filenya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat path sumber, blob Git dan SHA-256, serta
path terkompilasi dan SHA-256 dari closure terkemas yang sebenarnya. Builder menggunakan
kepemilikan basis data dan override stack yang sama seperti saat deployment. Dengan `--for <stack>`,
ia mencatat deklarasi stack tersebut. Tanpa stack yang dipilih, ia menggabungkan
stack yang dikonfigurasi dan menolak binding yang saling bertentangan. Ia memverifikasi file
fisik dan byte sumber yang di-commit tanpa mengevaluasi kode aplikasi atau kode migrasi.

Asal-usul program tidak membuktikan migrasi mana yang dijalankan di suatu basis data, maupun
menginventarisasi setiap file sumber yang diimpor. Sebuah registri dapat berubah saat menambahkan
migrasi; sidik jarinya terpisah dari peta file migrasi yang tidak dapat diubah (immutable).
Runner Kysera bersama tetap bertanggung jawab untuk membandingkan isi migrasi yang
diterapkan dengan riwayat basis data. Aplikasi yang diimpor mempertahankan catatan dari
produsennya. Catatan yang hilang pada artefak yang lebih lama berarti **tidak diketahui**, dan peta
file migrasi yang kosong tidak membuktikan ketiadaan program migrasi.

### Periksa arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik entri publik `@omnitron-dev/omnitron/release-archive` saat perkakas
perlu memeriksa modul terkompilasi, biner native, atau aset statis secara luring (offline):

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

Dapatkan `trustedManifestSha256` dari pilihan rilis yang telah ditinjau, secara independen
dari store yang diperiksa. Hasilnya mencakup artefak konsumen, produsen dan target
aslinya, closure yang terverifikasi, serta ukuran dan SHA-256 dari setiap file yang diminta.
Store bawaan dapat di-override dengan `releasesRoot`.

Inspeksi menggunakan kembali pemuatan rilis, ekstraksi terbatas, dan verifikasi closure
lengkap. Fitur ini menerima target yang berbeda dari mesin inspeksi dan
tidak pernah mengimpor kode aplikasi, menjalankan owner, atau mencatat instalasi.
File yang diminta harus berupa anggota reguler fisik. Hashing dilakukan secara streaming;
`includeContents` mengaktifkan penyertaan hingga maksimal 4 MiB per file dan 16 MiB per permintaan.
Terdapat batas hingga 64 file yang dapat diminta, selain entri peluncuran. Salinan
sementara (scratch) privat akan dihapus baik saat berhasil maupun gagal. Batas sumber daya
verifikator pohon lengkap yang ada tetap berlaku.

Hal ini membuktikan integritas terhadap manifes tepercaya, bukan izin deployment,
gerbang rilis yang lolos, perilaku aplikasi, atau keamanan migrasi. Arsip lama
tanpa peluncuran terkompilasi, closure, atau target yang tercatat akan ditolak. Loader bersama
memverifikasi semua arsip dalam rilis yang dipilih, sehingga artefak saudara yang tidak ada
atau rusak juga menyebabkan inspeksi ditolak.

### Cocokkan target eksekusi {#match-the-execution-target}

Sebuah arsip aplikasi yang telah diperiksa berisi kode terkompilasi, dependensi produksi,
paket opsional yang terpasang, dan peer yang telah diselesaikan. Bangun arsip tersebut dengan sistem
operasi, arsitektur, biner Node, dan libc target. `omnitron release show <release>` dan
**Releases → Built with** menampilkan target tersebut. Manifes lama menampilkan *Target not
recorded*. Output JSON juga menyertakan digest executable Node.

Aplikasi memiliki SDK dan adaptor bootstrap-nya sendiri secara penuh. Instalasi lokal
maupun jarak jauh mempertahankan grafik dependensi terarsip yang sama: byte paket, peer,
dependensi opsional, dan identitas modul tetap sama seperti yang diterima saat build.
Owner yang diperbarui secara independen menyediakan supervisi proses dan executable Node
yang tepat; owner tidak menggantikan paket Titan atau Omnitron milik aplikasi.
Commit SDK aplikasi dan commit owner merupakan identitas terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi closure yang sama.
Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri peluncuran terkompilasi,
grafik paket privat, payload lengkap, target, dan opsi Node yang diizinkan. Pengiriman
terperiksa berjalan secara luring, tanpa menginstal dependensi atau mengikat ulang grafik.
Ketidakcocokan akan menolak operasi beserta penyebabnya; bangun ulang untuk target yang dibutuhkan
atau perbaiki input yang dideklarasikan alih-alih memodifikasi arsip yang sudah terpasang.

Admisi jarak jauh dan pengiriman terperiksa menggunakan probe owner native terautentikasi
yang sama. Probe ini memverifikasi supervisor terdaftar, proses aktif, runtime tersegel, dan
protokol eksekusi residen Netron privat 1. Probe mengukur target menggunakan
executable Node milik owner yang sebenarnya, secara independen dari pengontrol dan shell
login SSH. Admisi membandingkan platform, arsitektur, versi Node, ABI native,
SHA-256 executable, dan libc terhadap produsen masing-masing artefak. Commit kerangka kerja
yang cocok tidak dapat menggantikan bukti ini; commit kerangka kerja yang berbeda tetap valid.

Backend penerima menyediakan ekstraktor dari runtime-nya yang telah diatestasi; owner
menyediakan binding eksekusi. ID owner, PID, dan epoch pengontrol diperiksa sebelum
pengiriman, pendaftaran, dan mulai (start).
Protokol yang tidak dikenal, daemon yang terkopel, atau grant yang berubah akan menolak operasi.
Pemeriksaan ini mempertahankan persyaratan peran dan pembatasan (fencing) penerima yang ada;
pemeriksaan ini bukan transaksi lintas node. Owner yang lebih lama dapat menjalankan SDK
kompatibel milik aplikasinya sendiri tanpa mengklaim kemampuan tanda terima peluncuran (launch-receipt) yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus sesuai dengan
nilai yang tercatat di dalam arsip. Path modul tambahan, loader, dan preload tidak dapat
diatestasi. Setelah mulai, owner memverifikasi titik entri aplikasi, runtime, dan
pohon file yang terpasang. Tanda terima peluncuran memungkinkan CLI dan Console membedakan riwayat
pengiriman dari rilis yang benar-benar sedang dijalankan oleh suatu proses.

### Tafsirkan start jarak jauh setelah balasan yang hilang {#remote-start-evidence}

Koneksi yang terputus menyisakan dua pertanyaan terpisah. Apakah node penerima telah menjalankan aplikasi? Bisakah pengontrol memastikan rilis mana yang sedang berjalan? Periksa tanda terima peluncuran (launch receipt) penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi start.

Pengontrol dapat membaca diagnostik tercakup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda (pending), timeout, koneksi daemon yang terputus, dan konfigurasi yang berubah. Start parsial dapat menyertakan jumlah aplikasi yang online. Output CLI mentah tetap berada di node penerima.

Provisioning dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Proses ini memeriksa identitas kontainer yang sama dan hasil provisioning lengkap sebelum instalasi aplikasi.

### Sematkan stack lokal {#pin-a-local-stack}

Sebuah stack lokal dapat menjaga kode aplikasinya terpisah dari checkout pengembang.
Rilis yang dipilih mengidentifikasi arsip dan manifes yang digunakan untuk start di masa mendatang.
Konfigurasi proyek terdaftar tetap menyediakan direktori kerja, lingkungan,
lokasi data, dan infrastrukturnya. Stack yang belum pernah memilih rilis
akan terus dijalankan dari pohon kerja (working tree).

Admisi membandingkan input sumber konfigurasi dengan commit rilis.
Impor relatif dapat menjangkau konfigurasi saudara atau file bersama di mana saja dalam
repositori yang sama; file tersebut dan direktori konfigurasi yang dikirim ikut serta
dalam pemeriksaan. Tautan simbolik (symbolic link) yang digunakan beserta target resolusinya sama-sama ikut serta:
mengubah tautan saja tidak dapat secara diam-diam memilih konfigurasi lain dengan byte saat ini
yang identik. Setiap tautan yang digunakan harus terlacak, termasuk tautan di dalam path direktori;
target resolusinya harus tetap berada di dalam repositori yang sama dan tidak boleh menjadi input
sumber yang diabaikan (ignored). Aturan yang sama berlaku untuk tautan yang digunakan oleh file konfigurasi yang dikirim.
Tautan yang tidak terlacak atau keluar dari repositori, target yang diabaikan, kode impor di luar repositori,
dan sumber di dalam submodul Git tanpa binding terverifikasinya sendiri akan menolak admisi.

Kesalahan inventarisasi input menghentikan persiapan; kesalahan tersebut tidak secara diam-diam mengurangi himpunan
file yang diperiksa. File runtime biasa yang diabaikan, seperti rahasia lokal mesin yang dibaca
secara eksplisit oleh konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi
terhadap commit rilis. Pengecualian ini tidak membuat kode impor yang diabaikan atau
target terabaikan dari symlink yang digunakan menjadi dapat diterima. Tanda terima sumber tidak mengatestasi setiap
file atau layanan eksternal yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi
   membutuhkan entri terkemas dan grafik dependensi produksi yang lengkap. Aplikasi
   bootstrap harus menyelesaikan adaptor Titan dan Omnitron miliknya sendiri yang kompatibel. Secara bawaan,
   bootstrap terkemas adalah `dist/bootstrap.js`. Atur `releaseEntry` aplikasi
   untuk memilih file JavaScript terkompilasi yang berbeda di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`.
   Persiapan memverifikasi arsip dan menyimpannya sementara (staging) di direktori privat.
   Proses ini dapat berjalan saat stack melayani lalu lintas. Persiapan yang berhasil dapat
   melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`. File-file
   sudah siap, tetapi aplikasi yang aktif masih menggunakan kode sebelumnya.
   Untuk stack lokal yang dimiliki secara independen, `declarations: "refresh-required"`
   berarti pengontrol memerlukan deklarasi dari kandidat spesifik ini sebelum
   dapat meninjau preservasi. Administrator menjalankan
   `omnitron topology refresh <project> <stack> --release <release>` saat
   deployment saat ini masih melayani. Periksa setiap kegagalan pengambilan (capture) per aplikasi.
   Periksa admisi lagi dan jalankan `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` untuk meninjau sumber daya aktual sebelum
   menjadwalkan penghentian. Penempatan yang memerlukan penghentian tetap melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>`
   dan sepakati jendela pemeliharaan aplikasi. Untuk menjaga basis data dan kontainer
   stack lainnya tetap berjalan, tinjau
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu
   eksekusi mode yang sama dengan `--review <digest>`. Langkah ini menghentikan aplikasi,
   menonaktifkan kelanjutan otomatis, serta mempertahankan kepemilikan infrastruktur dan
   rilis yang dipilih. Pastikan setiap tanda terima penghentian sebelum melanjutkan. Hapus
   `--keep-infrastructure` hanya jika rencana yang ditinjau mencakup penghapusan kontainer.
   Simpan rilis sebelumnya atau pohon kerja agar tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`. Verifikasi
   kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Start biasa berikutnya,
   termasuk pemulihan pengontrol, akan memilih manifes yang sama. Muat ulang (reload) proyek
   tetap mempertahankan entri rilis fisik.

Pengontrol menyimpan ID yang dipilih dan SHA-256 manifes di SQLite. Owner
menjaga aplikasi tetap dibatasi (fenced) sementara definisinya berubah. Jika owner kehilangan
pengakuan (acknowledgement) selama peralihan, periksa stack sebelum mengeluarkan perintah
start eksplisit untuk menyelesaikan operasi. Konten rilis yang berubah atau hilang akan memblokir peluncuran.

Sebelum menguji pemulihan crash pengontrol, periksa apakah
`execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan atau
menjalankan aplikasi membatalkan sertifikat sebelumnya. Crash sebelum
sertifikat berikutnya membuat owner residen tetap melayani aplikasinya dan
supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah crash backend](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, pastikan aplikasi yang terdampak telah berhenti dan jalankan perintah
start yang sama dengan ID rilis sebelumnya. Jika sumber aslinya adalah
pohon kerja, gunakan `omnitron stack start <project> <stack> --working-tree`.
Pilihan ini memengaruhi restart berikutnya. Migrasi basis data, penulisan eksternal, dan
event yang tiba selama waktu henti memerlukan rencana kompatibilitas dan pemulihannya
sendiri. Rollback kode tidak memulihkan data tersebut.

Penyematan lokal (local pin) memerlukan owner eksekusi independen yang terhubung di macOS atau Linux
serta digest executable Node yang tercatat pada waktu build. Alokasi yang dimiliki oleh pengontrol lain
mengambil rilisnya dari pengontrol tersebut. Gateway lokal yang melayani direktori
statis pohon kerja yang dapat diubah (mutable) tidak dapat menggunakan pilihan rilis ini. Aplikasi
yang bergantung pada skrip atau symlink di luar arsip harus mengemas dependensi tersebut
sebelum dapat disematkan.

### Mengubah aplikasi stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan startup eksplisit yang sama ketika sebuah stack lokal menambah atau menghapus aplikasi. Stack pengembangan yang tidak dipin menggunakan kontrak owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengiklankan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan admisi rilis di Console menampilkan registrasi tertahan mana yang akan dipensiunkan. Owner yang lebih lama akan melaporkan pembaruan owner yang diperlukan sebelum rilis terpilih berubah.

1. Pertahankan konfigurasi sebelumnya, rilis, dan rencana pemulihan data. Siapkan konfigurasi dan rilis baru, termasuk arsip producer yang lengkap untuk setiap aplikasi yang diimpor. Hash skrip dari shared worker saja tidak mem-pin SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris tertahannya mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` jika basis data dan kontainer lainnya harus tetap dipertahankan.
3. Mulai rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara persis, membuang pemantau sumber yang usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar graf target. Setelah itu, owner mengizinkan startup normal sesuai urutan dependensi. Log, artifak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis yang teramati dan kesehatan setiap aplikasi. Setelah terjadi interupsi controller, periksa status owner yang sebenarnya dan coba ulang startup yang dipilih secara eksplisit. Pemulihan dingin membaca pilihan SQLite yang sama. Boot dan pemulihan otomatis tidak pernah menghapus aplikasi yang dipertahankan secara sepihak.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan akan dibuat ulang dari artifak tersegel aslinya. Rencana yang usang, keluarnya proses yang belum terkonfirmasi, operasi yang belum selesai, atau kegagalan penulisan tahan lama akan memblokir transisi; hal tersebut tidak dianggap sebagai penghapusan yang berhasil.

Untuk ekspansi satu aplikasi yang dapat dibalik pada penerima yang mengiklankan `stoppedStackReconciliation`, `omnitron stack check-release` dan `omnitron stack start` menerima `--infrastructure preserve --add-application <name>` (untuk satu aplikasi independen tanpa dependensi startup atau migrasi) dan `--return-expansion <digest>` (dengan `--deployment-review`) untuk kembali dengan bersih.

Stack pengembangan terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama tetap mempertahankan graf producer-nya yang tersegel. Memisahkan stack campuran yang ada tetap memerlukan satu penghentian yang ditinjau atas semua aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian atau pemilihan sumber per-aplikasi yang persisten secara publik, dan tidak membuat peralihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terdampak.

### Mode pengembangan dan rilis terpilih {#development-mode-and-a-selected-release}

Sebuah stack lokal dapat menjalankan working tree yang terdaftar atau rilis terpilih. Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak berarti kode yang sedang berjalan berasal dari checkout tersebut. Periksa identitas rilis yang teramati dan titik masuk setiap aplikasi. Server web statis yang dipaketkan tidak menjalankan Vite atau menyediakan HMR; mengedit checkout tidak akan memperbarui server tersebut.

Pemilihan persisten saat ini berlaku untuk **seluruh stack**. `stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya dan memerlukan penghentian yang ditinjau atas stack tersebut. `project reread` mempertahankan rilis terpilih. Saat ini tidak ada peralihan per-aplikasi yang tahan lama antara kode working tree dan kode rilis. Jangan mengganti payload terinstal atau mendefinisikan ulang entri owner secara privat untuk menyimulasikannya: tindakan tersebut melewati pemilihan dan dapat hilang saat pemulihan.

Transisi per-aplikasi yang andal memerlukan pemilihan sumber terpersisten yang sama dalam startup, reread, dan diagnostik, bersama transisi owner yang dibatasi pada aplikasi terpilih. Transisi ini harus mempertahankan identitas proses lain, bertahan melewati interupsi controller, dan menyimpan sumber sebelumnya untuk rollback. Hingga kontrak tersebut diimplementasikan dan dikualifikasikan, stack yang berisi layanan ilmiah bersama atau layanan produksi tidak boleh dialihkan ke mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Consumer dapat mem-pin satu aplikasi dari rilis producer yang dibangun secara independen. Rilis producer tersebut harus sudah ada di penyimpanan rilis controller. Dapatkan ID dan nilai `manifestSha256` persisnya dengan `omnitron --json release show <release-id>`; Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**. Catat kedua nilai tersebut dalam konfigurasi consumer:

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

Bangun consumer melalui perintah `omnitron release build` biasa. Perintah ini memeriksa gerbang producer, ukuran dan digest arsip, entri beku, sumber paket, serta target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias consumer mengubah nama aplikasi di dalam stack-nya; alias ini tidak membangun ulang arsip atau mengganti SDK producer. Consumer membawa byte manifes producer yang persis beserta arsipnya, sehingga tetap mandiri jika rilis producer yang berdiri sendiri tersebut nantinya dihapus dari penyimpanan. Impor bersarang mempertahankan setiap referensi producer dan hasil gerbang independennya.

Di **Releases → Artifacts**, perluas sumber aplikasi untuk melihat repositori dan komit producer-nya, komit SDK, target, serta rantai manifes. Teks dan JSON CLI menampilkan asal per-aplikasi yang sama. Kolom sumber tingkat atas consumer tetap mendeskripsikan build-nya sendiri. Informasi ini adalah input build yang tercatat; pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** yang terverifikasi. Siapkan dan pilih rilis consumer seperti yang dijelaskan di atas. Eksekutabel Node, ABI, dan platform producer harus cocok dengan owner eksekusi lokal, serta adapter dan dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja default-nya adalah paket yang terinstal. Nilai `cwd` eksplisit dapat menunjuk data eksternal yang dapat diubah, tetapi tidak boleh memasukkan kembali kode runtime atau dependensi dari checkout pengembangan. Entri `releaseFrom` juga tidak dapat menimpa `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan pemantau.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap producer. Detail prasyarat dan topologi tetap tidak diketahui hingga deklarasinya tersedia melalui siklus hidup aplikasi normal; impor yang belum terselesaikan dilaporkan secara eksplisit. Saat mengganti rilis terpilih, pemeriksaan migrasi membandingkan paket producer yang sebenarnya dengan file migrasi yang ada. Provenans sebelumnya yang hilang atau migrasi yang sudah diterapkan namun berubah akan memblokir pembaruan.

Deployment jarak jauh untuk aplikasi yang diimpor ditolak sebelum penyediaan atau perubahan registrasi dilakukan. Hal tersebut memerlukan deklarasi deployment yang ditangkap oleh producer dan owner jarak jauh yang kompatibel; impor lokal tidak memberikan kemampuan tersebut. Owner lokal yang lebih lama dapat menjalankan paket terverifikasi sambil tidak melaporkan tanda terima peluncuran. Rilis terpilih dan file yang diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artifak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika sebuah layanan seperti gateway membutuhkan file yang dikirim dalam artifak aplikasi. Misalnya, gateway dapat melayani direktori `dist/public` dari aplikasi yang dipin bernama `web`:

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

Deklarasikan `web` di dalam `apps`. Tetapkan `enabled: false` ketika gateway melayani file-nya dan stack tidak perlu memulai proses web apa pun. Builder rilis menyertakan artifak yang dirujuk, memeriksa deklarasi mount, dan mencatat program migrasi yang dideklarasikan. Membangun rilis consumer pertama tidak memerlukan stack yang sedang berjalan atau instalasi consumer yang sudah ada.

Sebelum memulai stack, siapkan dan pilih rilis consumer. Omnitron memverifikasi payload terinstal dan memasang direktorinya secara hanya-baca di `target`. Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum artifaknya diinstal.

### Membaca asal aplikasi yang sedang berjalan {#read-the-executing-applications-origin}

Aplikasi yang dipaketkan dapat menggunakan titik masuk publik `@omnitron-dev/omnitron/runtime` untuk mengaitkan output tahan lamanya dengan byte yang diizinkan untuk peluncurannya. Bootstrap Omnitron normal menyediakan `RUNTIME_CONTEXT` melalui injeksi dependensi Titan sebelum provider eager diinisialisasi. Hal ini tidak menambahkan dependensi pada Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terinstal, pengikatan SDK, eksekutabel Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas producer dan consumer bersama output baru. |
| `unavailable` | Pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan provenans tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang cacat, payload yang berubah, atau runtime yang tidak cocok akan melempar `RuntimeOriginVerificationError`. Kegagalan ini tidak pernah menjadi konteks tidak tersedia. Anak bootstrap yang terverifikasi harus memuat modul terkompilasi dari instalasi yang sama yang telah diperiksa. Pengembangan working tree tetap mempertahankan jalur pemuatan biasanya.

Konteks terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256`, dan `observedAt`. Artifak yang diimpor mempertahankan rilis, manifes, arsip, komit proyek, dan komit SDK dari producer aslinya. Consumer mencatat rilis terpilih dan alias aplikasi secara terpisah. Persiapan lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner yang kompatibel memverifikasi pengikatan consumer, CLI dan Console mengelompokkan aplikasinya di bawah rilis terpilih tersebut dan mempertahankan setiap producer asli dalam bukti yang diperluas. Dengan demikian, producer yang berbeda dalam satu rilis consumer tidak disalahartikan sebagai deployment yang saling bertentangan. Bukti consumer yang hilang atau cacat tidak pernah menjadi pilihan yang terkonfirmasi; tanda terima peluncuran lama mempertahankan arti aslinya. Impor jarak jauh tetap tunduk pada pembatasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload saat startup bukanlah tanda terima peluncuran pemilik proses atau verifikasi berkelanjutan terhadap memori yang sedang berjalan. Owner yang lebih lama dapat mengeksekusi aplikasi sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan kemampuan owner yang tidak didukung.

Untuk skrip terkompilasi yang berdiri sendiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))` sebelum mulai bekerja. Ini memverifikasi entri skrip yang sebenarnya; variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah pengganti. DTO browser dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa mengimpor API sistem file atau proses. Parsing memvalidasi keenam kolom identitas; hal ini tidak mengizinkan suatu artifak atau membuktikan bahwa pemanggil memberikan metadata yang benar.

Untuk pengumpul data, komit sesi ingesti dengan konteks ini sebelum membuka aliran eksternal, dan pertahankan identitas sesi tersebut di seluruh pemrosesan hilir. Jangan melabeli ulang baris historis atau pesan producer lain dengan runtime agregator saat ini. Pertahankan bukti historis yang tidak ada secara eksplisit.

### Memaketkan rilis khusus proyek {#package-a-project-specific-release}

Gunakan titik masuk headless `@omnitron-dev/omnitron/release-archive` ketika sebuah proyek menambahkan manifes bertanda tangan atau artifak native miliknya sendiri. Isi direktori staging yang baru dengan file yang disetujui, lalu hasilkan hash sebelum menambahkan manifes Anda.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` menolak symlink. Penulis arsip juga mendukung tautan relatif internal untuk graf dependensi, mengurutkan entri, mempertahankan bit eksekusi, dan menghapus stempel waktu sistem file. Pembuatan eksklusif melindungi rilis yang sudah ada ketika dua builder selesai pada saat yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan lakukan commit pada `pnpm-lock.yaml`-nya. Commit proyek yang dipilih menentukan cara controller memperoleh framework.

- **Registri paket.** Deklarasikan `@omnitron-dev/omnitron` di sebuah importer workspace.
  Controller me-resolve konfigurasi registri proyek, memeriksa arsip asli terhadap
  digest SHA-512 milik lockfile, memverifikasi commit sumber bersama mereka, dan
  memeriksa file paket yang terpasang. Checkout Omnitron yang berdampingan tidak
  diperlukan. Arsip harus berisi `gitHead` lengkap; paket lama tanpa bukti
  tersebut tidak dapat menetapkan commit framework-nya. Kredensial registri menjadi
  bagian dari konfigurasi manajer paket, bukan manifes rilis.
- **Arsip framework yang di-commit.** Sebuah workspace dapat menyematkan tarball
  framework lokal di Git. Berikan commit sumber yang tepat dengan `--omni-commit <sha>`.
  Pembuat rilis secara independen membangun commit tersebut dari sumber yang dipilih,
  membandingkan isi paket dengan arsip, memeriksa digest SHA-512 lockfile-nya,
  dan memverifikasi file paket yang terpasang. Tidak ada penyedia hosting atau nama
  branch yang diwajibkan. Manifes yang ditulis oleh proyek pengguna tidak dapat
  menetapkan asal paket dengan sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace ke
  satu checkout Omnitron. Controller membangun paket yang ditautkan dari klon
  bersihnya. Mencampur paket framework tertaut dan dari registri akan menggagalkan build.

### Membaca hasil build {#read-the-build-result}

Manifes yang dipertahankan berarti pemaketan telah selesai; ini bukan berarti rilis
tersebut lolos pemeriksaan. CLI dan Console menginterpretasikan hasil gate dan
artefak yang sama yang tercatat. `release build` keluar dengan kode **0** hanya
ketika setiap pemeriksaan yang tercatat lolos dan tidak ada artefak yang gagal,
**1** untuk pemeriksaan atau artefak yang gagal, dan **2** ketika pemeriksaan tidak
ada atau belum selesai (termasuk `--skip-gates`, timeout, dan pemeriksaan yang
dihentikan paksa). Kegagalan didahulukan daripada pemeriksaan yang belum selesai.
Sinyal dan pengecualian build sebelumnya tetap mempertahankan kode keluar bukan nol
sebagaimana mestinya.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan gate
atau artefak secara spesifik, serta mempertahankan ID rilis, manifes, log, dan
hasil individualnya untuk diagnosis. Pemeriksaan build yang berhasil tidak
mengotorisasi deployment: admisi tujuan, sumber, runtime, peran, dan siklus hidup
tetap dijalankan saat memilih rilis.

### Memilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah dua hal yang terpisah. Omnitron menggunakan
Git, bukan API penyedia hosting, untuk memeriksa riwayat sumber. GitHub, GitLab,
server privat, mirror, dan repositori lokal menggunakan kontrak yang sama.
Repositori paket resmi adalah nilai bawaan yang disediakan oleh metadatanya,
bukan persyaratan platform.

Simpan nilai bawaan proyek di samping release gate yang sudah ada pada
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
`refs/heads/...` yang lengkap mewajibkan commit persis tersebut berada di branch
itu; `refs/tags/...` yang lengkap mewajibkannya cocok dengan tag tersebut.
Mengosongkannya tidak berarti mengasumsikan `main`. Konfigurasi dibaca dari commit
proyek yang dipilih. Pemilihan mengikuti satu urutan: override build,
`omnitron.framework` yang di-commit, lalu metadata repositori dari paket framework
yang dikunci. Paket lama tanpa metadata repositori menggunakan repositori yang
dideklarasikan oleh paket builder. Pengembangan tertaut menggunakan checkout
tertautnya kecuali sumber eksplisit dipilih. Konfigurasi eksplisit yang tidak
valid akan gagal alih-alih diam-diam memilih sumber lain.

Override per-build yang disengaja menggantikan pemilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau menyediakan override
environment yang tidak kosong memerlukan sesi administrator aktif dan intensi audit
yang persisten sebelum build dimulai. Skrip sumber dan pengaturan environment untuk
Git, manajer paket, atau interpreter dapat mengeksekusi kode sebagai pengguna OS
milik controller. Audit mencatat nama variabel environment, tidak pernah nilainya.
Objek environment yang kosong tidak dianggap sebagai override. Operator tetap dapat
membangun proyek terdaftar menggunakan pengaturan sumber yang di-commit dan
environment controller yang ada. CLI lokal beroperasi dengan akses pengguna OS yang
memanggilnya; validasi environment tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir browser dapat memvalidasi permintaan yang sama dengan fungsi
murni `parseFrameworkSource` dari `@omnitron-dev/omnitron/release-source`. Fungsi
ini mengembalikan kontrak `FrameworkSource` dan menolak field yang tidak dikenal,
ref yang ambigu, serta kredensial; fungsi ini tidak mengambil kode maupun
memberikan izin untuk melakukan build.

Dialog build di Console menampilkan opsi yang sama di bawah **SDK source**. Build
biasa tidak memerlukan field tambahan. CLI dan Console melaporkan repositori yang
dipilih, ref, dan commit persisnya dalam progres build. Override dicatat bersama
permintaan build, dan manifes yang dihasilkan mempertahankan repositori yang telah
di-resolve, commit persis, dan ref apa pun yang diperlukan. Console menonaktifkan
override tanpa akses administrator aktif atau ketika controller yang lebih lama
tidak melaporkan dukungan; controller tersebut mempertahankan perilaku pemilihan
sumber sebelumnya. Kredensial harus tetap berada di SSH agent atau credential
helper Git; URL yang berisi kata sandi atau token HTTP ditolak sebelum mencatat
permintaan.

Unduhan registri menggunakan konfigurasi, autentikasi, dan klien HTTP milik pnpm
sendiri. Workspace bersih yang dipilih menyediakan `pnpm-workspace.yaml` dan
`.npmrc`; konfigurasi pengguna menyediakan kredensial, termasuk perintah
`tokenHelper` khusus pengguna. Registri scope, TLS, dan opsi proxy mengikuti
prioritas yang sama seperti frozen install. Verifikasi unduhan tidak pernah
mengeksekusi hook siklus hidup paket atau `.pnpmfile`. Byte terkompresi asli harus
cocok dengan SHA-512 yang di-commit sebelum isinya dapat menetapkan identitas paket.

Jalankan controller dalam environment biasa tanpa pengalihan repositori/objek Git
seperti `GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak override
ini karena dapat mengubah repositori mana yang diperiksa. Eksekutor rilis mewarisi
kunci environment sekitar. Permintaan registri internal yang memerlukan penghapusan
suatu kunci ditolak sebelum memulai worker; environment parsial tidak diperlakukan
sebagai environment proses yang terisolasi. Credential helper Git dan konfigurasi SSH
tetap tersedia.

### Build dari sumber lokal {#build-from-local-sources}

Checkout Git lokal dari proyek terdaftar menyediakan commit yang dipilih; layanan
hosting proyek yang dapat dijangkau tidak diperlukan untuk mengkloning input lokal
tersebut. Gunakan repositori SDK lokal secara eksplisit ketika commit-nya hanya
tersedia di mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder tetap membuat klon bersih, melakukan frozen install dan gate yang
dideklarasikan, serta memverifikasi isi arsip. Dependensi yang telah disiapkan atau
registri yang dapat diakses tetap diperlukan; memilih Git lokal tidak membuat paket
yang hilang menjadi tersedia. Untuk build yang sepenuhnya offline, siapkan
dependensi tersebut dan fixture gate apa pun terlebih dahulu.

Publikasi sumber adalah pengamatan terpisah pada waktu build. Repositori lokal
dapat menjadi input build yang valid tanpa dipublikasikan secara remote. Kegagalan
jaringan atau riwayat silsilah yang tidak tersedia berstatus **unverified**, bukan
bukti bahwa sebuah commit belum dipublikasikan. Branch remote-tracking yang
di-cache saja tidak menetapkan publikasi. Kebijakan `release.requireOnRemote` milik
stack menentukan apakah publikasi remote yang terkonfirmasi diperlukan untuk
deployment. Bila dihilangkan atau bernilai `false`, publikasi bukan merupakan
prasyarat; suatu rilis tetap harus memenuhi setiap persyaratan lainnya. Nilai
`true` yang eksplisit tetap diberlakukan, termasuk untuk producer yang diimpor.
Override sumber tidak melewati gate, pemeriksaan checksum, atau kebijakan tersebut.
Status-status ini tidak pernah menunjukkan di mana aplikasi sedang berjalan.
Penggunaan offline juga mengharuskan sumber yang dipilih, dependensi, dan gate yang
dideklarasikan tersedia di environment tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show`
mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI
untuk memeriksa versi npm dan digest integritas yang tercatat. Pada stack remote,
rilis registri memerlukan execution owner yang terverifikasi dan target Node yang
kompatibel. SDK aplikasinya tetap berupa graf terpaket yang persis seperti yang
diidentifikasi oleh producer; SDK tersebut tidak harus berbagi commit SDK milik
owner. Peningkatan backend saja dapat membiarkan owner yang lebih lama tetap
menangani aplikasi.

Admisi rilis memperoleh bukti native melalui kredensial SSH terdaftar, verifikasi
host, dan endpoint Netron privat yang sama seperti saat instalasi. Admisi tidak
menyimpulkan kompatibilitas dari versi daemon publik maupun menuntut aplikasi
menggunakan SDK milik controller. Probe remote managed-owner saat ini mendukung
instalasi systemd Linux; instalasi lokal memverifikasi resident owner dan
executable native di host lokal. Owner atau grant controller yang berubah
membatalkan bukti tersebut. Owner yang tidak tersedia, target yang tidak lengkap,
atau daemon yang terkopel menghasilkan penolakan sebelum migrasi atau restart
aplikasi apa pun dilakukan. Perbaiki kondisi yang disebutkan dan ulangi pemeriksaan
rilis; mengubah stempel build tidak menetapkan kompatibilitas.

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

`--for <stack>` menyertakan bundel statis untuk environment gateway stack tersebut.
Deployment mempertahankan direktori build yang dipasang oleh gateway yang sedang
berjalan maupun yang dihentikan, termasuk gateway lama yang memasang build secara
langsung. Tautan `current-<project>-<stack>` yang hilang tidak mengidentifikasi
build lain: mount asli tetap terlindungi dari pembersihan retensi. Tab browser yang
sudah terbuka tetap memiliki akses ke aset ber-hash kontennya saat build yang
lebih baru dipublikasikan.

`--keep-source` mempertahankan klon build setelah berhasil. `--skip-gates` mencatat
gate sebagai tidak dijalankan; opsi ini tidak menghasilkan rilis terverifikasi yang
layak untuk stack yang mewajibkan gate tersebut.

Untuk menjalankan pemeriksaan yang ada di workspace sebagai release gate,
deklarasikan nama skripnya di `package.json` workspace. Misalnya, atur
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
ketika kedua skrip tersebut ada. Masing-masing dijalankan melalui `pnpm run` secara
berurutan dengan batas waktu per gate (`1..1440` menit penuh; gate yang tidak
tercantum memiliki nilai bawaan `120` menit dan setiap `GateOutcome` mencatat
`timeoutMs`). Nama gate yang tidak dikenal atau timeout di luar rentang akan
menggagalkan pratinjau maupun build, dan builder memverifikasi ulang kebijakan gate
yang disematkan di Git serta isi skrip sebelum setiap gate dijalankan. Skrip yang
gagal atau terputus membuat setiap gate berikutnya ditandai `not-run`. Gunakan satu
definisi gate per workspace. Proyek yang menyediakan daftar ini (atau
`gateTimeoutMinutes`) sekaligus `scripts/gates.mjs` akan gagal validasi.

Baca hasil gate dan daftar artefak sebelum deployment. Manifes menjelaskan apa
yang dibangun; jejak audit daemon menjelaskan rilis mana yang diambil oleh sebuah
stack.

## Memahami apa yang dibangun dan apa yang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Rilis adalah build tersimpan yang dapat di-deploy
ke beberapa stack; membangun atau mengunduhnya tidak menjalankan aplikasi apa pun.
Pisahkan pengamatan berikut:

| Bukti | Apa yang dibuktikannya |
| --- | --- |
| Manifes rilis | Commit sumber, build gate, dan artefak yang dipaketkan |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment terakhir yang tercatat | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat pada waktu build; build baru melakukan kueri ke origin yang dideklarasikan |

Di Console, pilih proyek dan buka **Releases**. **Deployment state** mencantumkan
daftar stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi, dan deployment
terakhir yang tercatat. Tampilan yang sama muncul pada detail rilis dan detail stack.
Tautan stack dan rilis menghubungkan tampilan-tampilan ini. Daftar artefak menghitung
penyimpanan pada controller, di dalam filter proyek yang dipilih. Daftar tersebut bukan
hitungan deployment aktif. **High host load** mencatat beban rata-rata lima menit host
build di atas jumlah inti CPU saat pemeriksaan selesai; hasil gate tetap terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6` menggambarkan
dua stack terkonfigurasi dengan hanya stack remote yang berjalan. Rilis historis di
samping `test` tidak membuktikan proses tersebut masih menggunakan build itu setelah
pembaruan berikutnya. Owner yang diperbarui melaporkan tanda terima peluncuran
(launch receipt) yang terverifikasi: ID rilis, SHA-256 manifes asli, SHA-256 artefak,
ID peluncuran, dan waktu verifikasi ikut terbawa bersama setiap pengamatan proses.
Console menampilkan **Launch release verified** hanya ketika setiap aplikasi berjalan
yang diamati memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang,
owner lama, manifes yang bertentangan, dan rilis campuran tetap ditampilkan secara
eksplisit. Tanda terima mengidentifikasi artefak yang diterima saat peluncuran; ia tidak
terus-menerus memeriksa kode yang sudah dimuat ke memori. Jangan pernah menyimpulkan
identitas peluncuran dari catatan audit terakhir, nama direktori, atau penanda build-cache.
Node yang tidak terjangkau atau permintaan inventaris yang gagal tetap berstatus tidak
diketahui, bukan berhenti atau kosong. Tanda terima peluncuran memercayai node, process
owner, dan sistem berkas lokal; tanda terima ini bukan atestasi jarak jauh bertanda
tangan terhadap host yang disusupi atau proses lain dengan hak istimewa OS-user yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara independen dari `launchId`
tanda terimanya. Pembaca bersama mengharuskan keduanya cocok saat owner menyertakan
generation. Hal ini mencakup thread worker, process pool, dan aplikasi khusus worker
yang tidak memiliki satu PID utama; `pid: null` tidak berarti aplikasi tersebut berhenti.
Penggantian child membatalkan tanda terima saat ini. Untuk aplikasi terinstal, penggantian
otomatis mengulang verifikasi executable asli dan loader-environment sebelum melakukan
spawn. Setelah keanggotaan stabil, owner memeriksa ulang rilis terinstal dan hanya
mengonfirmasi supervisor child serta pool worker yang persis dan aktif diamati sepanjang
pemeriksaan tersebut. Berkas yang berubah, penerimaan yang gagal, worker yang hilang,
atau penghentian bersamaan membiarkan alasannya tetap berstatus **unreported** secara
eksplisit. Oleh karena itu, daur ulang worker normal dapat memperoleh kembali tanda
terima terverifikasi tanpa me-restart seluruh aplikasi. Pengubahan ukuran (resize) yang
selesai sebagian dapat mengonfirmasi anggota yang sebenarnya; kesiapan dan jumlah worker
yang diminta tetap menjadi pengamatan terpisah.

Generation yang usang atau rusak formatnya tidak dapat diselamatkan oleh PID positif.
Owner lama tanpa generation mempertahankan pembacaan berbasis PID; aplikasi tanpa PID
utama tetap berstatus **unreported** sampai owner yang diperbarui dapat mengamati
peluncurannya. Pembaruan backend saja tidak dapat mengada-adakan bukti yang hilang ini.
Untuk stack terdistribusi, setiap replika fisik membawa generation dan tanda terimanya
sendiri; baris agregat tidak pernah menggantikan replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah baca-saja ini menggunakan model yang sama dengan Console. Kode keluar `0` berarti
pengamatan yang tersedia menyelesaikan laporan; `2` berarti bukti tidak lengkap,
termasuk rilis saat ini yang tidak dilaporkan atau riwayat/inventaris yang tidak
tersedia; `1` berarti kegagalan perintah. JSON memisahkan `inventory`, `history`, dan
`runningRelease` per stack. JSON `list` dan `show` yang lebih lama mempertahankan
`deployedOn` demi kompatibilitas dan mengidentifikasi maknanya dengan
`deploymentEvidence: "audit-history"`.

Ketika bukti peluncuran tidak ada atau instalasi mungkin telah berubah, gunakan
**Inspect installed files** pada baris Deployment state stack, atau `--inspect-installed`
di CLI. Ini adalah operasi baca-saja eksplisit yang tersedia bagi viewer; operasi ini
tidak pernah berjalan selama polling status dan tidak pernah me-restart aplikasi. Node
mengikat pembacaannya ke pengamatan owner terbaru atas proses, waktu mulai, dan titik
masuk, lalu melakukan hash terhadap arsip yang dipertahankan dan bootstrap saat ini.
Controller mencocokkan SHA-256 arsip **dan jumlah byte** terhadap setiap manifes proyek
yang cocok.

Hasilnya memisahkan rilis dasar yang dipertahankan dari modifikasi yang terinstal.
Bootstrap yang berubah atau build framework yang dilaporkan berbeda berstatus
**modified**. Arsip yang digunakan kembali dapat cocok dengan beberapa rilis: semua
kandidat tetap terlihat sebagai ambigu. Bootstrap yang cocok hanyalah pemeriksaan
instalasi parsial; berkas lain dan memori yang dimuat belum terbukti. Pengamatan disk
tidak pernah membuat tanda terima peluncuran. Arsip yang hilang, backend node yang tidak
didukung, cap build yang tidak tersedia, galat katalog, dan perubahan selama inspeksi
tetap ditampilkan secara eksplisit, bukan menjadi kecocokan palsu. JSON menambahkan
koleksi `installed` terpisah tanpa mengubah `runningRelease`; modifikasi, ambiguitas,
atau inspeksi yang tidak lengkap juga keluar dengan kode `2`.

Inspeksi dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi, delapan arsip
per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node. Subproses arsip
memiliki batas waktu sepuluh detik dan keluaran terbatas; pekerjaan disk node memiliki
batas waktu 45 detik. Satu stack memeriksa maksimal 16 node dengan empat permintaan
bersamaan dan melaporkan node mana pun yang dikecualikan oleh anggaran waktu. Instalasi
yang lebih besar atau sumber yang hilang memerlukan investigasi integritas terpisah.
Tidak ada jalur berkas, variabel lingkungan, atau isi arsip yang diterima dari viewer.

Label netral **History: test** berarti deployment yang tercatat. **Git: publication
recorded** berarti manifes mencatat hasil publikasi sumber yang positif. **Git:
unpublished source** berarti manifes mencatat hasil negatif, termasuk sumber yang secara
eksplisit bersifat lokal. **Git: unverified** berarti builder tidak dapat memastikan
publikasi. Label-label ini menggambarkan bukti sumber, bukan eksekusi di localhost,
status unggahan artifact-store, atau ketersediaan server Git saat ini.

Build baru melakukan kueri ke branch dan tag origin yang dideklarasikan saat ini.
Referensi remote yang di-cache saja tidak dapat memastikan publikasi. Manifes lama
mempertahankan pengamatan pelacakan-remote yang lebih lemah yang dibuat oleh builder-nya;
meningkatkan versi Console tidak memperkuat atau menulis ulang tanda terima tersebut.
Bangun ulang untuk memperoleh pengamatan baru. Kebijakan stack `requireOnRemote` yang ada
terus mengevaluasi hasil yang tercatat agar pembaruan tidak secara diam-diam membatalkan
rilis yang disematkan atau rollback.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment
menggabungkan namespace tersebut ke proyek/stack kanonik dan memilih catatan terbaru.
Catatan yang bertentangan atau stempel waktu yang tidak valid tetap menjadi ketidakpastian
yang eksplisit; tidak diperlukan pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk browser mengekspor
`readReleaseDeploymentState`, `stackDeploymentHistory`, dan `readSourcePublication` untuk
klien lain. Titik masuk ini menyusun API stack dan audit yang ada tanpa melakukan provisi,
menjalankan, menghentikan, atau men-deploy apa pun.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` untuk menginstal atau memutakhirkan hook pnpm terkelola. Override `file:` dan `link:` relatif diselesaikan dari workspace konsumen di profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang dipublikasikan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal. Ia meminta pnpm
untuk memberikan override efektif, memvalidasi nama paket setiap arsip, dan mencatat versi
serta SHA-256-nya di `BUNDLE.json`. Tujuan menginstal byte yang sama persis. Arsip yang
hilang atau arsip di luar workspace sumbernya menggagalkan build alih-alih memilih paket
terpublikasi secara diam-diam. Salinan diverifikasi lagi sebelum bundel selesai; mengubah
arsip selama pengemasan menggagalkan build. Isi arsip, konfigurasi resolusi, dan lockfile
juga berpartisipasi dalam build cache aplikasi, termasuk penggantian versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama dengan
konsumen transitif. Override versi registry juga dipertahankan. Biner khusus platform
diinstal di tujuan; pohon `node_modules` macOS tidak pernah disalin ke Linux. Setelah
memublikasikan dependensi ke npm, perbarui versi dan lockfile-nya, hapus override arsip
lokalnya, dan verifikasi instalasi bersih sebelum deployment.

### Memverifikasi dependensi dari registry {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis dengan
SHA-512 tersimpan milik penerbit. Unggahan yang diterima, tag distribusi, dan tarball
yang dapat diunduh dapat menjadi terlihat pada waktu yang berbeda. Unduh berdasarkan
nama paket dan versi persis dari cache baru untuk menguji indeks yang sama seperti
instalasi. Jika pembacaan ini mengembalikan `ETARGET` setelah npm menerima unggahan,
simpan tanda terima asli dan coba ulang pembacaan saat indeks registry diperbarui.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registry dan tanda terima
persiapan (Omnitron 0.4.46 menyematkan Xec `0.13.11` dan Kysera `0.10.8`). Setelah seluruh
batch cocok, perbarui manifes dan lockfile secara bersamaan. Pertahankan pengecualian
minimum-release-age agar tetap terbatas pada versi paket terverifikasi yang persis.
Jalankan dua build dari checkout bersih terpisah dengan executable Node, versi pnpm, dan
target yang sama. Bandingkan runtime, arsip aplikasi, dan aset statis, lalu uji
penerimaan arsip yang dihasilkan terhadap runtime target. Pendaftaran rilis aktif terus
merujuk pada digest aslinya.

### Mengikuti transfer jarak jauh {#following-a-remote-transfer}

Buka **Deployments** di workspace proyek atau jalankan
`omnitron --json stack progress <project> [stack]`. Setiap mulai stack jarak jauh
menetapkan satu ID operasi untuk provisi dan pengiriman di seluruh node-nya.
Perluas **Transfer details** untuk menyalin ID tersebut, stempel waktu, atau rilis yang
dipilih. Dua stack yang berbagi host dan nama aplikasi memiliki pengamatan terpisah.
Laporan terbaru untuk setiap stack, node, dan aplikasi disimpan di memori controller.
Controller yang lebih lama mungkin menyuplai laporan tanpa identitas workspace.
Console menyimpan laporan tersebut di balik kontrol eksplisit. Gunakan **Audit** untuk
mulai yang tercatat dan **Releases** untuk bukti artefak mana yang dimuat oleh suatu proses.

## Memvalidasi source checkout tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron saudara (sibling). Release
builder mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang
disematkan. Perkakas aplikasi dapat menggunakan validasi yang sama melalui titik masuk
khusus Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Perencana menolak beberapa root sumber eksternal, target non-workspace, dan tata letak
yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa bahwa tautan
terinstal dan manifes paket ada. Dependensi terpublikasi tidak memerlukan tata letak
sibling-checkout. Jangan ganti validasi ini dengan jumlah tautan yang diizinkan:
menambahkan modul framework tidak mengubah apakah suatu tata letak dapat direproduksi.

Saat memverifikasi lockfile pendahulu yang di-patch selama transisi scoped registry
pertama, `@omnitron-dev/omnitron/source-layout` juga mengekspor
`previousPrismLayout(lockfile, selector, digest)` (memerlukan selektor
`'@omnitron-dev/prism@<semver>'` yang persis dan digest SHA-256 64-heksadesimal yang
cocok dengan `patchedDependencies` lockfile dan `patch_hash` setiap snapshot Prism).
`readReleaseGraph` dan `readFrameworkLayout` terus menolak semua patch
`@omnitron-dev/*` lokal pada kandidat rilis.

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

Atestasi mencatat apa yang diukur oleh probe mengenai sebuah rilis pada stack tertentu.
Keberhasilan build saja tidak membuktikan bahwa aplikasi yang di-deploy berfungsi.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` menyiapkan probe milik rilis tersebut pada node milik stack dan menjalankannya
di bawah lease deployment-nya. Proyek menyediakan implementasi probe-nya sendiri.
Daemon mencatat hasil serta asal-usul sumber probe tersebut.

Sebagai gantinya, untuk mengirimkan hasil yang sudah dikumpulkan:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan salah satu mode input: `--on-node` atau `--from`. Daemon memeriksa kebaruan atestasi
terhadap riwayat deployment. Kegagalan probe yang tercatat tetap merupakan
kegagalan; menyimpan hasilnya tidak mengubahnya menjadi gate yang lolos.

## Memindahkan rilis antar mesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` dalam konfigurasi daemon dan simpan kredensialnya
di vault. Perintah transfer menggunakan penyimpanan artefak:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operasi pull memeriksa rilis yang diterima sebelum menyediakannya secara lokal.
`--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek
ketika penyimpanan ditemukan rusak; ini adalah operasi perbaikan eksplisit.

### S3 privat pada node build {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder pada mesin yang berbeda-beda. Gunakan endpoint HTTPS-nya ketika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang terikat pada loopback, konfigurasikan builder pada host penyimpanan dengan endpoint lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama dalam konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket penerusan privat untuk setiap transfer. CLI, pekerjaan build, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan penerusan lokal ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya ke tujuan tersebut. Biarkan sesi shell, penerusan agen, PTY, dan penerusan jarak jauh tetap dinonaktifkan. Kunci privat yang terenkripsi dapat menyebutkan entri vault pada `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui registrasi node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi cakupan penulis hanya pada objek proyeknya dan berikan pembaca hanya akses yang diperlukan untuk mengambil rilis yang terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang terkonfigurasi. Inspeksi ini membaca konfigurasi. Konfirmasikan pengiriman aktual dengan menerbitkan rilis yang sudah diperiksa, menariknya di host lain, dan membandingkan SHA-256 indeksnya. Rute SSH yang tertutup akan membatalkan transfer. Mengulangi operasi akan memeriksa indeks S3. Endpoint loopback pada mesin yang berbeda merujuk ke layanan yang terpisah kecuali rute tersebut dikonfigurasi. Tingkatkan semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk penyimpanan bersama, terbitkan kredensial penulis independen untuk setiap prefiks proyek dan kredensial baca-saja untuk konsumennya. Berikan izin PUT bersyarat dan GET kepada penulis pada objek proyek mereka. Simpan identitas administratif di host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Pembaca harus gagal menulis, builder harus gagal menulis ke prefiks proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah pull di setiap host yang berpartisipasi serta setelah transfer yang terganggu.

Akun OpenSSH khusus penerusan dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan penerusan soket Unix dan penerusan balik, penerusan agen, X11, serta alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan pastikan kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan `sshd -T -C` yang efektif dan uji tujuan yang diizinkan maupun yang ditolak. Simpan kredensial SSH dan kredensial S3 di vault node masing-masing.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan bersyarat. Image MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan pada penasihat vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Penasihat keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Pertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, prune melaporkan apa yang akan dihapusnya. Melalui RPC (`OmnitronRelease.prune`)
dan di Console **Releases → Prune**, penghapusan memerlukan digest `review` heksadesimal
64 karakter yang dikembalikan oleh pratinjau (`apply: true` versi lama ditolak) dan mendukung
pembatasan cakupan per proyek. Pemangkasan yang diterapkan melindungi rilis yang disebutkan oleh catatan
deployment terbaru dan pilihan stack yang aktif (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, serta bukti worker
atau konsumen). Jika riwayat tersebut tidak tersedia
atau rilis yang tercatat tidak memiliki identitas, pemangkasan normal yang diterapkan akan menolak. Perlindungan
ini tidak membuktikan identitas proses saat ini; pertahankan artefak pemulihan secara eksplisit
dan selidiki deployment di luar jalur sebelum melakukan penghapusan.

Mempertahankan artefak hanyalah satu bagian dari pemulihan. Aplikasi sebelumnya
harus tetap kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

## Integrasi perkakas proyek {#project-tool-integration}

Probe khusus aplikasi dan perkakas akun merupakan bagian dari repositori
aplikasi. Omnitron menyediakan transport node, koordinasi deployment, dan
alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace-nya
berasal dari nama proyek yang terdaftar, diubah menjadi huruf kapital dengan tanda baca diganti
oleh garis bawah. Nilainya menggunakan prefiks kontainer aktual milik stack tersebut. Oleh karena itu, proyek
bernama `sample` menerima `SAMPLE_PG_CONTAINER`, meskipun kontainernya
menggunakan prefiks kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi lingkungan uji integrasi
tanpa menjadikan identitasnya bagian dari framework.

Perkakas TypeScript sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini adalah entry point server/CLI: jauhkan dari bundel browser dan biarkan
daemon menyimpan kredensial transport di dalam vault-nya. Pipeline CLI dan Console reguler
tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah men-stage build. Untuk mengetahui apakah Pipeline tersebut
juga mengaktifkan aplikasi yang dimaksud, periksa target yang tersimpan dan
tanda terima eksekusi secara terpisah. Helper dalam
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat, tanpa percobaan ulang, atau dependensi. Target tersebut mengikat proyek, stack, ID node, commit operator, revisi, dan digest artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang telah ditinjau? | `matchesDeploymentRequest` membandingkan ID eksekusi dan Pipeline, revisi definisi yang diharapkan, target, dan digest tinjauan opsional. Eksekusi berparameter tidak dapat memenuhi syarat. |
| Apakah eksekusi melaporkan aktivasi? | `deploymentConfirmed` mensyaratkan keberhasilan untuk eksekusi dan langkah Xec tunggal tersebut, kode keluar nol, serta baris JSON akhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan bercakupan.
Ini menolak baris yang tidak terkait dari pengontrol lama yang mengabaikan cakupan.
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

Gunakan `--help` pada suatu perintah untuk melihat daftar opsi selengkapnya.

## Siapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi paket dan digest artifak. Menginstal ulang versi paket tidak menghapus direktori yang sedang berjalan saat ini. Kegagalan transfer, validasi arsip, atau pemeriksaan target membiarkan berkas aplikasi yang ada tetap berada di tempatnya. Rilis yang telah diperiksa tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan warisan yang eksplisit memiliki pemeriksaan instalasi dan engine terpisah; jalur tersebut bukan fallback untuk rilis yang telah diperiksa yang ditolak.

Tanda terima instalasi mencatat SDK dan payload aplikasi yang tidak berubah, identitas produsen dan konsumen, target eksekusi persis, serta pengikatan pemilik fisik. Penggunaan kembali tanda terima milik pemilik lain ditolak meskipun byte SDK-nya cocok. Tahap persiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat diam-diam mengubahnya menjadi aplikasi pengembangan.

Untuk setiap node, semua artifak yang dipilih harus berhasil diinstal dan dimigrasi sebelum memublikasikan definisi boot baru. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi sebelumnya yang berhasil mungkin sudah di-commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel mundur dan cadangan basis data yang terverifikasi.

Publikasi mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis kontrak peningkatan host eksplisit sambil tetap mempertahankan hook-nya, dan menulis berkas boot privat melalui penggantian berkas atomik. Snapshot registrasi privat pada node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan publikasi atau registrasi. Publikasi multi-berkas dapat terinterupsi; preflight peningkatan host menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi itu sendiri tidak membuktikan bahwa proses yang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Bangun lebih awal dari checkout yang sedang berjalan {#published-source}

Misalkan checkout terdaftar yang bersih perlu tetap berada pada revisi A sementara branch yang dipublikasikan sudah siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, letakkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek ini menerima tepat tiga field.

| Field | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Branch yang di-checkout, ref branch lokalnya, dan HEAD harus cocok. |
| `commit` | SHA lengkap dari B, commit berbeda yang merupakan turunan dari A. Ref pelacakan remote lokal dan branch yang diiklankan oleh remote keduanya harus menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Penerbit membangun snapshot bersih dari ref pelacakan yang terverifikasi, membiarkan checkout terdaftar dan dependensinya tetap berada di tempatnya. Perubahan pada salah satu revisi atau remote sebelum pengiriman akan memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan branch di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang dikirim telah berjalan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Abaikan `publishedSource` untuk mengikuti branch lokal. Untuk serah terima backend, verifikasi secara terpisah setiap [tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Pengujian selektif, build penerbit, dan bundel luring {#selective-tests-and-issuer-builds}

- **Pratinjau dan eksekusi pengujian selektif:** pratinjau gerbang pengujian mana yang akan dijalankan oleh build pada revisi yang dipasak sebelum memulainya:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (meneruskan `--test-scope <digest>` yang dikembalikan akan mengikat build ke pilihan persis tersebut; perhatikan bahwa clone dangkal tanpa riwayat `--test-base` tidak dapat membuktikan set yang terdampak). Proyek yang mengimplementasikan gerbang selektif mengekspos
  `scripts/gates.mjs --only=...`. Stack yang mengimpor artifak produsen juga dapat menerapkan
  `release.requiredProducerGates` di `StackReleaseRequirements`.
- **Build penerbit dan bundel registri luring:** delegasikan pembangunan rilis ke node penerbit terdaftar dengan `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (atau periksa rencana build dengan `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Untuk build penerbit Linux x64 tanpa akses registri langsung, berikan mirror luring terverifikasi melalui `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifikasi subpohon web luring dan `sourceStamp` native:**
  `inspectReleaseArtifact` memverifikasi baik `subtree: { directory, manifestSha256, artifactSha256 }`
  untuk build web statis maupun `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) untuk artifak native.
- **Adopsi SDK vendored dan persiapan rollback:** vendor revisi Omnitron yang bersih dengan `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  dan adopsi melalui `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Sebelum mengalihkan stack konsumen ke rilis SDK registri baru, siapkan snapshot rollback-nya dengan `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Pool aset statis tak berubah {#immutable-static-asset-pools}

Untuk mencegah `ChunkLoadError` saat pengguna membiarkan tab tetap terbuka melintasi deployment frontend, pertahankan aset ber-hash sebelumnya di pool aset tak berubah pada host di `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Setiap permintaan mendeklarasikan pemilik `(project, stack, app)` dan manifes SHA-256 direktori lengkap. Publikasi menolak tabrakan URL dengan byte yang berbeda, mencatat manifes tertunda yang tahan lama untuk pemulihan dari crash, dan menyajikan respons `404` asli dengan `Cache-Control: no-store` untuk aset yang tidak ada (bukan fallback HTML SPA). Skrip deployment sisi server dapat menggunakan `RemoteDeployer.carryPreviousBuildForward`
(berlingkup pemilik), `immutableAssetsRoot(owner)`, `publishLocalAssets`, dan `verifyLocalAssets` (`LocalAssetProof`) dari `@omnitron-dev/omnitron/operations`.

### Siapkan gateway selagi situs lama melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta penyiapan selama pengiriman Files **pertama**. Dari checkout pengontrol yang sudah di-build dengan kebijakan aplikasi yang telah ditinjau, hentikan pada tahap persiapan untuk memeriksa hasilnya sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Persiapan memverifikasi pohon kandidat selagi situs asli tetap aktif. Persiapan yang sudah ada mempertahankan input aslinya. Saat aktivasi, transisi `preserve` memeriksa infrastruktur yang sedang berjalan serta pohon sumber dan target yang telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang ada, kedua peer harus mendukung `--stage-gateway-lua`. Sertakan opsi ini bersama `--stage-direct-gateway` pada persiapan pertama. Hanya satu berkas reguler `lua/<name>.lua` dengan mode `0644` yang boleh berubah di pohon yang di-mount. Direktori tersebut harus tetap di-mount sebagai read-only di kontainer gateway yang sama.

Selama penghentian yang dipertahankan, penerima memverifikasi byte yang di-mount, menguji konfigurasi, dan mengizinkan satu kali muat ulang setelah validasi. Penerima harus mengamati worker pengganti yang stabil di bawah master yang sama. Pemagaran pemeliharaan gateway menggunakan Redis Lua compare-and-set pada kunci deploy dan notice, dan baik peningkatan host maupun rollout aplikasi memverifikasi `/` dan `/api/main/health` (memerlukan JSON `status: "online"` dan menolak fallback HTML SPA) di bawah satu generasi gateway dan token probe. Pengiriman rollout aplikasi menggunakan `OmnitronProject.dispatchReviewedRelease` (mengikat penghitung percobaan pengontrol sekali pakai sehingga pengiriman yang terinterupsi dapat dilanjutkan satu kali dengan aman, memerlukan 3 observasi sehat baru yang berjarak minimal 5 detik serta memverifikasi `builder.sdk` dan handle pool worker); deployment Linux tanpa pengawasan juga dapat dijalankan melalui `pnpm exec xec update deploy <policy>`. Jika balasan hilang atau worker menyimpang, simpan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi operasi tersebut sebelum melakukan tindakan lain. Jangan ulangi pemuatan ulang.

Jika unggahan gateway langsung ditolak sebelum publikasi, CLI penerima keluar dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa mengubah pemilih aktif atau aplikasi yang berjalan. Baik pengontrol maupun CLI penerima dapat meninjau satu kali percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Abaikan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec memulihkan input penyiapan asli dari jurnal persiapan. Peninjauan memverifikasi permintaan asli, kedua pohon aplikasi yang terinstal pada penerima, pemilih aktif, dan bukti penolakan (protokol 1 memeriksa unggahan tunggal yang ditolak dan belum disentuh yang cocok dengan ukuran arsip dan SHA-256; protokol 2 memverifikasi segel penolakan bertipe). Mencoba ulang hanya menyiapkan pohon statis tanpa menginstal ulang aplikasi, mengalihkan pemilih, atau memuat ulang gateway.

Untuk stack working-tree lokal dengan kontainer yang dipertahankan, lihat [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) untuk meninjau dan membuktikan satu perubahan `lua/*.lua` lokal terhadap commit Git dan berkas aktif yang di-mount. Setelah cold boot pada stack lokal yang dinonaktifkan tanpa monitor infrastruktur aktif, tinjau terlebih dahulu kontainer yang dipertahankan dengan `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (yang menandai `coldGateway: true` dan memerlukan `--review <digest>` eksplisit untuk mencatat `retainedGatewaySha256`), lalu jalankan `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Mengonfirmasi cold gateway membuat aplikasi tetap berhenti (`savedStart: null`, `launch: "separate-review-required"`) dan tidak mengotorisasi peluncuran, pembaruan SDK, pencadangan, atau migrasi basis data.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik yang tak berubah. Pilih satu ID node atau `--local` dan berikan `--request` beserta pemilik dan inventaris sumber yang dipasak. Tanda terima melaporkan berkas yang ditambahkan dan digunakan kembali. Hal ini dapat menjaga chunk ber-hash lama tetap tersedia bagi browser melintasi peralihan.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun layanan terdaftar dengan deskriptor arsip privat `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum publikasi: `omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terinstal dan bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan direktori kunci privat, `omnitron fleet receive-static` melakukan streaming dan memvalidasi arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan secara read-only, `omnitron fleet select-static` memeriksa atau mengalihkan pemilih langsung, dan `omnitron fleet gateway-operation` menangani publikasi yang disetujui. Jalankan alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat [panduan peningkatan host](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

Untuk migrasi PostgreSQL aditif yang memerlukan penyiapan rilis pengembalian ber-SDK sama yang kompatibel (`xec recovery-handlers`), verifikasi program migrasi registri historis (`reviewRegistryCliRelease`), dan koordinasi pemilik data PostgreSQL terdaftar (`xec migrate-release`), lihat [Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

### Verifikasi startup daemon berikutnya {#verify-daemon-startup}

Sebelum peningkatan daemon terkontrol, Omnitron membandingkan inventaris yang melayani dengan konfigurasi yang akan dimuat oleh daemon baru dari disk. Aplikasi yang hilang atau jalur rilis yang usang menggagalkan preflight sebelum menghentikan daemon. Executable Node aktual dari daemon yang di-fork ditangkap dan digunakan kembali untuk mulai ulang terkontrol, tanpa mengubah tautan Node global host. Peningkatan Systemd mempertahankan pengikatan runtime unit yang ditangkap. Pemeriksaan kesehatan khusus aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime menggunakan Node 22.23.4 secara bawaan. Runtime yang sudah ada tidak diganti secara global oleh deployment. Periksa kompatibilitas engine aplikasi dan gunakan konfigurasi runtime atau supervisor yang cakupannya ditentukan secara eksplisit saat meningkatkan host yang menjalankan perangkat lunak lain.
