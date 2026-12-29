---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artefak, lakukan atestasi pada stack, dan pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "d2c0f743769c5519"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan pembangunan artefak dari proses deployment-nya. Sebuah rilis mencatat **commit proyek** dan **commit Omnitron** yang digunakan untuk membangun aplikasinya. Proses build berjalan di dalam klon yang bersih dan menyimpan gate, artefak, serta manifesnya.

## Pengembangan SDK lokal dan deployment registri {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registri](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan hak pembaca terpisah kepada build runner. Verifikasi bahwa versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang tepat di katalog pnpm Anda beserta lockfile registri yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan sebuah hook pnpm kecil untuk repositori konsumer. Commit hook tersebut dan lockfile-nya yang diperbarui. Hentikan aplikasi working-tree sebelum mengganti dependensi terpasangnya. Dari workspace konsumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah ini membangun paket-paket yang dipilih dan memverifikasi resolusi fisiknya di seluruh importer workspace. Sebuah profil privat di bawah `.omnitron/dev-sdk` menyediakan override lokal dan lock pnpm ke instalasi normal, perintah pengujian, dan IDE. Biarkan perintah ini tetap berjalan saat Anda mengedit platform. Perintah ini memantau perubahan sumber, menunggu build yang berhasil, lalu menyegarkan aplikasi online terdampak yang kebijakan pantauannya diaktifkan pada stack lokal bernama tersebut. Frontend Vite dapat menyajikan modul terbuild dari paket-paket yang dipilih melalui jalur HMR normalnya. Hilangkan `--stack` untuk menangani muat ulang aplikasi sendiri. Gunakan `--no-watch` untuk memasang profil secara terpisah. Lanjutkan dengan `omnitron sdk dev --stack dev`. Pilihan yang disimpan akan tetap bertahan, tetapi watcher adalah proses foreground: proses ini berhenti saat perintah tersebut keluar.

Mengubah pilihan terlebih dahulu akan mempertahankan instalasi dependensi dan output build saat ini di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari cadangan basis data aplikasi: salinan ini memungkinkan `sdk recover` memulihkan byte SDK sebelumnya secara persis tanpa build ulang atau resolusi dependensi lainnya. Letakkan cache pada volume pengembangan dengan ruang yang cukup untuk jumlah byte yang dipertahankan sebagaimana dilaporkan. Build ulang satu kali secara eksplisit atau start yang telah ditinjau juga mempertahankan salinan pemulihan ketika pilihan sudah aktif. Hit cache Turbo tetap dapat mengganti file di direktori output.

Mulai Omnitron 0.4.13, setiap baris progres SDK menyebutkan fase berikutnya dan memberikan durasi fase yang telah selesai bersama total waktu berlalu. Inventaris mengukur file-file yang dipilih. Retensi menyalinnya dan memeriksa salinannya. Verifikasi memeriksa ulang file asli dan menyimpan bukti pemulihan. Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan file, pemeriksaan input, hashing tanda terima, verifikasi arsip, dan penyalinan independen berjalan dengan konkurensi terbatas (penyalinan pohon saudara secara paralel di seluruh jalur bersama, hashing worker-thread yang dapat dibatalkan untuk pohon yang tidak sepele, dan anggaran file descriptor bersama selama verifikasi arsip framework terpasang). Baris progres melaporkan file reguler yang selesai, tautan simbolik, dan MiB logis paling banyak sekali setiap 2 detik selama `retain` dan sekali pada `verify` (mencakup byte logis termasuk kandidat cache yang dibuang dan file hasil kloning, bukan penggunaan disk fisik). Bukti tersebut mencatat konten, mode, dan tautan simbolik dalam urutan deterministik. Jika penyalinan gagal, semua penulis aktif selesai sebelum direktori staging privat dihapus. Pemulihan menolak suntingan eksternal atau penulisan terhenti yang kepemilikannya tidak dapat dipastikan. Hentikan konsumer sumber sebelum pemulihan; batas waktu habis bukan bukti bahwa penulis lama telah berhenti.

Untuk stack working-tree yang sengaja dihentikan, pastikan terlebih dahulu bahwa penghentian terakhirnya mempertahankan infrastruktur. Dapatkan tinjauan start baru pada status terhenti tersebut, lalu berikan digest-nya kepada watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu kali start untuk penghentian tersebut. Generasi aplikasi pertama yang terkonfirmasi menetapkan tanda terima SDK. Jika balasannya hilang, periksa status yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola HMR-nya sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk satu kali start yang telah ditinjau.

`omnitron --json sdk status` melaporkan asal aktif dan jumlah impor terverifikasi. Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada terhadap generasi owner saat ini, termasuk rantai pembaruan runtime `local-sync` yang diterima dan diverifikasi melalui baseline `registrySdk` baca-saja yang dicatat selama persiapan runtime lokal yang ditinjau (yang menyelesaikan batas `registeredPath` tertaut ke `root` fisiknya dan tidak pernah memutasi tanda terima instalasi ataupun mengotorisasi pemilihan/pemulihan SDK).
Setelah menghentikan aplikasi yang menggunakan dev SDK, pilih perintah yang sesuai dengan distribusi di lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi terpasang dan SHA-512 cocok dengan lockfile registri yang dibekukan. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, file paket terpasang, dan dependensi framework transitif cocok. |

Atur `omnitron.release.frameworkInput` di manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut pada build rilis. Untuk rilis vendored, berikan revisi framework lengkap dengan `--omni-commit` dan repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum memasang proyek. Gunakan `omnitron sdk recover` jika peralihan distribusi terhenti.

## Membangun ulang artefak {#rebuilding-an-artifact}

Build yang ditargetkan menyelesaikan nama stack yang sama seperti daemon. Proses ini membaca `omnitron.stacks.json` dari direktori terdaftar di checkout bersih, lalu menerapkan deklarasi dari file ekosistem dengan prioritas saat terjadi tabrakan nama. Pemilihan artefak, program migrasi basis data, dan statik gateway menggunakan peta yang telah diselesaikan tersebut. File stack yang tidak valid menghentikan build.

Daftarkan direktori yang berisi konfigurasi ekosistem. Builder mengkloning seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini dari jalur terdaftarnya. Dimulai dari sana, builder mencari `pnpm-lock.yaml` terdekat yang di-commit hingga ke root repositori. Direktori lockfile tersebut memiliki kendali atas instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang dapat berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di `project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi bootstrap. Selama pemaketan, builder menyelesaikan titik masuk publiknya di dalam graf aplikasi yang terpasang. Dependensi Titan yang hanya disediakan oleh workspace induk akan gagal pada pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang telah di-check-in serta package manager yang disematkan. Stempel waktu build dalam paket framework yang bersih adalah waktu commit; catatan rilis merekam kapan build benar-benar berjalan. Ekspor sumber tanpa metadata Git dapat memberikan `SOURCE_DATE_EPOCH` dalam satuan detik Unix bulat untuk stempel build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan dipaketkan secara independen serta memverifikasi bahwa mengubah isi file atau izin eksekusi akan mengubah hash-nya.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut tidak dengan sendirinya mengidentifikasi proses yang berjalan, atau membuktikan bahwa dependensi native yang dibangun untuk macOS akan berjalan di Linux. Gunakan tanda terima peluncuran dan runtime tujuan saat memeriksa sebuah stack.

### Memilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artefak, dan pemangkasan menggunakan `OMNITRON_RELEASES_DIR` yang sama. Tanpa variabel ini, rilis disimpan di `$OMNITRON_HOME/releases` (default: `~/.omnitron/releases`). Atur variabel ini di lingkungan baik controller maupun CLI untuk menempatkan checkout sumber, dependensi build terpasang, log, dan artefak pada disk khusus.

Buat direktori pada disk build yang sudah ter-mount terlebih dahulu. Sebagai contoh:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus bersifat absolut dan sudah ada. Disk yang tidak tersedia menggagalkan operasi; Omnitron tidak membuat jalur mount pengganti atau kembali ke disk sistem. Output build sementara menggunakan direktori privat unik di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows). Setiap proses anak menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan pembatalan akan menghapusnya. Penghentian paksa proses build dapat menyisakan data sementara. Jaga agar root sementara tetap pendek ketika pengujian membuat soket Unix. `--keep-source` mempertahankan checkout sumber, tetapi tidak mempertahankan file sementara.

Pemilihan penyimpanan menjadi milik host. Penimpaan environment per build tidak dapat mengubah jalur ini. Mengubah direktori tidak memigrasi katalog yang sudah ada: pertahankan artefak serta registrasinya, dan koordinasikan pemindahan apa pun dengan build dan deployment yang sedang aktif. Controller yang sedang berjalan harus menerima pengaturan yang sama melalui aktivasi normal yang telah ditinjau.

### Mengkualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Pasang dependensi di setiap checkout menggunakan target Node dan versi pnpm yang disematkan oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke seluruh `node_modules` milik checkout lain juga menggunakan ulang status workspace dan tautan checkout tersebut; lockfile yang cocok saja tidak menjadikannya instalasi checkout ini. Bagikan [penyimpanan content-addressable](https://pnpm.io/symlinked-node-modules-structure) milik package manager sebagai gantinya. Pada checkout baru, jalankan pemeriksaan yang dideklarasikan proyek secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi ketika penyimpanan sudah berisi setiap paket yang diperlukan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan lockfile, pemeriksaan integritas arsip, dan skrip build yang diizinkan tetap utuh. Menjalankan biner pengujian yang mendasarinya secara langsung dapat membantu mendiagnosis kegagalan, tetapi tidak membuktikan bahwa titik masuk package manager normal telah lulus. Dependensi native harus sesuai dengan Node, sistem operasi, dan arsitektur yang dipilih.

Pemeriksaan salinan kerja mencakup file yang ada selama proses tersebut berjalan. Untuk sebuah rilis, commit sumber yang dimaksudkan dan gunakan builder yang ada. Builder membuat klon baru, memasang dari lockfile yang dibekukan, serta mencatat gate dan artefak yang dideklarasikan. Untuk arsip framework vendored, berikan revisi sumber lengkapnya dan repositori lokal yang memuatnya; builder mereproduksi dan memverifikasi byte-nya. Reproduksi mengeksekusi `pnpm run build` yang dideklarasikan framework, termasuk langkah pembuatan/deklarasi tambahan apa pun, dengan pembacaan cache Turbo dinonaktifkan. Proses ini tidak menggantikannya dengan daftar tugas parsial. Hasilnya harus cocok dengan SHA-512 setiap arsip yang di-commit sebelum instalasi aplikasi atau gate dijalankan. Repositori Git lokal merupakan sumber yang didukung dan tidak memerlukan push.

Build paket SDK saat ini menyelesaikan compiler dari lockfile workspace. Untuk SDK historis, sediakan alat build yang diperlukan oleh revisi tersebut di `PATH` milik builder yang terisolasi. Jika skrip build-nya memanggil `npx`, sertakan CLI npm yang dibundel bersama distribusi Node.js yang disematkan. Jalankan build yang dideklarasikan paket dalam image yang sama, dengan `PATH` dan kebijakan jaringan yang sama, sebelum mengkualifikasi rilis penuh. Tanda terima untuk build penuh mengidentifikasi artefak yang dihasilkan.

Direktori controller terisolasi menjaga agar registrasi dan output kualifikasi tidak masuk ke registri controller yang sedang berjalan. Buat direktori baru untuk percobaan tersebut, biarkan daemon-nya tetap berhenti, dan gunakan direktori yang sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat berada secara bersarang di dalam monorepo. Deklarasikan gate melalui `omnitron.release.gates` di `package.json` workspace atau `scripts/gates.mjs` yang ada (yang harus berupa blob Git reguler pada commit yang disematkan), jangan keduanya. `omnitron.release.gateTimeoutMinutes` opsional memetakan nama `omnitron.release.gates` yang dideklarasikan ke tenggat menit bulat (`1..1440`, default `120` menit, dicatat di setiap `GateOutcome.timeoutMs`). Builder memverifikasi nama gate, batas waktu, dan isi skrip di `package.json` — serta keberadaan/tipe `scripts/gates.mjs` — terhadap commit Git yang disematkan setelah instalasi dan sebelum **setiap** skrip gate sehingga lifecycle hook tidak dapat mengubah kebijakan gate pasca-checkout. Tanpa keduanya, manifes mencatat `not-run`; sebuah artefak bukanlah bukti bahwa pengujian telah lulus. `OMNITRON_HOME` mengisolasi status controller, bukan basis data pengujian, port aplikasi, atau layanan eksternal. Konfigurasikan hal-hal tersebut secara terpisah untuk pemeriksaan proyek.

### Pertahankan semantik resolusi pengelola paket {#keep-package-manager-resolution-semantics}

Rilis yang telah diperiksa mempertahankan graf dependensi produksi yang terpasang dari lockfile bekunya. Penggunaan ulang build melakukan hashing terhadap aturan override pnpm yang efektif, urutannya, serta isi arsip override lokal. Oleh karena itu, file berkualifikasi versi, alias, pemilih khusus induk, dan penghapusan dependensi ikut berpartisipasi dalam identitas build yang sama tanpa dikonversi ke aturan pengelola paket lain. Mengubah byte arsip pada jalur yang sama akan membatalkan penggunaan ulang; checkout yang identik di jalur sementara lain tidak membatalkannya. Arsip override lokal harus tetap berada di dalam ruang kerja yang dipilih dan mempertahankan byte-nya yang telah diverifikasi.

Bundel sumber yang dapat diinstal melalui npm merupakan keluaran yang berbeda. Bentuk override yang didukungnya lebih sempit. Secara khusus, `parent>child` pada pnpm menargetkan anak langsung, sedangkan override bersarang pada npm juga memengaruhi turunan yang lebih dalam. Omnitron menolak konversi yang tidak didukung alih-alih memperluas efeknya. Arsip lokal berkualifikasi versi juga memerlukan jalur rilis yang telah diperiksa:

```bash
omnitron release build <project>
```

Ini memaketkan graf terpasang yang telah diverifikasi untuk target yang dipilih. Hal ini tidak melonggarkan pemeriksaan admisi sumber, lockfile, arsip, maupun runtime. Lihat [semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides) dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bawaan.

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi asal-usul build publik di CLI, Console, dan manifes yang diekspor. Gunakan pembantu kredensial Git atau agen SSH untuk autentikasi. Build rilis menolak URL remote yang berisi informasi pengguna HTTP, kata sandi, parameter kueri, atau fragmen sebelum mengkloning atau mencatat alamat tersebut. Nama pengguna SSH biasa dan jalur repositori lokal tetap didukung.

Manifes yang ada namun tidak aman atau rusak dilaporkan sebagai **manifes tidak valid**, disertai alasan penolakan yang aman; manifes tersebut tidak ditampilkan sebagai build yang belum selesai. Katalog menahan metadata mentahnya, termasuk manifes produsen yang tertanam. Admisi memeriksa identitas yang sama tanpa mengubah byte yang disematkan. Pulihkan manifes asli yang telah diverifikasi atau buat rilis baru dengan remote tanpa kredensial; mengedit manifes yang dipilih akan membatalkan digest-nya.

### Operasi proyek independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build** di Console. Keduanya mengirimkan ke layanan Netron yang sama. ID pekerjaan yang dikembalikan mengidentifikasi pekerjaan tersebut di seluruh klien. Menutup klien akan membiarkan pekerjaan tetap berada di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terpasang, slot build, dan dukungan publikasi. Dialog build Console membaca kapabilitas yang sama dan menghormati controller lama dengan satu builder eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan. Pengiriman duplikat akan ditolak dengan menyertakan ID pekerjaan yang sudah ada. Gunakan ID tersebut untuk mengikuti atau membatalkan pekerjaan. Secara default, controller memulai hingga dua build, atau satu pada builder ber-CPU tunggal. Atur `releaseBuildConcurrency` di konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan pekerjaan yang sedang antre akan menghapusnya sebelum instalasi atau eksekusi. Setiap pekerjaan yang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya sendiri.

Pekerjaan yang sedang antre maupun berjalan muncul di tampilan **Releases** proyek. Ruang kerja global menampilkan pekerjaan aktif di seluruh proyek. Operator dapat membatalkan satu pekerjaan. Peninjau dapat memeriksa kemajuannya. Override lingkungan memerlukan akses administrator. Riwayat pekerjaan menyimpan nama variabel lingkungan dan menghilangkan nilainya. Setelah controller dimulai ulang, manifes akhir akan memulihkan hasilnya. Pekerjaan yang tidak selesai diidentifikasi sebagai terhenti dan tersedia untuk diperiksa. Gunakan pengiriman baru untuk mencobanya kembali.

#### Deploy rilis yang memenuhi syarat {#deploy-a-qualified-release}

Lakukan build pada mesin yang sesuai dengan target eksekusi, termasuk executable Node, ABI, dan libc. Titik masuk `release build` latar depan mendukung builder CI terisolasi tanpa controller yang aktif. Penyimpanan rilis bersama yang kompatibel dengan S3 dan telah dikonfigurasi membawa rilis yang memenuhi syarat antara builder dan controller. Indeks dipublikasikan setelah semua byte tiba. Penulis saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan S3 PUT bersyarat. Penerbit konkuren dengan build berbeda di bawah ID yang sama tidak dapat menimpa payload yang menang. Pengukuran konkuren dari build yang sama digabungkan terhadap indeks saat ini. Pembaca memverifikasi setiap payload dan manifes sebelum menginstal rilis.

Tingkatkan controller yang menerbitkan atau menarik dari penyimpanan bersama sebelum mengaktifkan penulisan format 2. Pembaca saat ini juga menerima format 1. Indeks lama yang tidak berubah tetap menggunakan format 1. Memperbarui isinya atau menjalankan perbaikan akan menerbitkan snapshot format 2 yang telah diverifikasi. Aplikasi yang sudah terpasang menggunakan pilihan lokalnya. Endpoint S3 harus mendukung PUT bersyarat dan ETag yang kuat.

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

**Releases → Build a release** menawarkan **Publish verified build to shared store** ketika controller mengumumkan tujuan yang telah dikonfigurasi. Kedua klien mengirimkan pekerjaan yang sama. Publikasi dimulai setelah semua gerbang lolos dan artefak yang diminta selesai di-build. Tanda terima akhir menyertakan SHA-256 indeks. Jika controller kehilangan balasan, periksa pekerjaan tersebut dan gunakan `release push <id>` untuk merekonsiliasi build yang telah selesai. Builder terisolasi tetap dapat menjalankan build latar depan dan menerbitkan direktorinya yang telah diperiksa dengan `release push` dari mesin yang telah dikonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID rilis persis. Pemeriksaan awal bersifat hanya-baca. **Fetch and verify** mentransfer rilis yang hilang ke dalam katalog controller dan mengulang admisi target. Persiapan juga men-stage arsip yang terpasang untuk stack lokal. Operator pada stack berbeda yang meminta rilis hilang yang sama akan berbagi unduhan. Direktori lokal yang tidak lengkap tetap dibiarkan utuh untuk investigasi. Perintah eksplisit `stack start --release` dapat mengambil langsung dari penyimpanan yang dikonfigurasi. Pelanjutan otomatis menggunakan pilihan yang sudah terpasang.

Selama proses start, CLI interaktif dan Console menampilkan perubahan observasi node dan aplikasi untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack sementara eksekusi terus berjalan. Transfer yang selesai atau feed kemajuan yang tidak tersedia tidak menandakan proses start telah selesai. Setelah deployment, periksa tanda terima peluncuran dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi admisi dan start yang sama. Periksa kompatibilitas basis data dan simpan titik pemulihan khusus stack ketika migrasi mengubah data yang dipersistensikan.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node yang terpisah, proyek melakukan deployment secara independen. Deployment imutabel menunggu hingga lima menit untuk penulis yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 di deklarasi stack. Nilai nol langsung melaporkan kontensi. `stack progress` dan tampilan deployment Console menampilkan node yang sedang digunakan beserta stack yang memegangnya. Node lain yang telah diperoleh dilepaskan saat menunggu. Pemeriksaan admisi baru mendahului mutasi pertama setelah kontensi. Perintah remote yang belum terselesaikan memerlukan pemeriksaan. Semua node target harus dapat dijangkau untuk memperoleh lease-nya bagi deployment imutabel.

Desain control-plane menjelaskan batas kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multiproyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa asal-usul migrasi {#inspect-migration-provenance}

Artefak aplikasi mencatat paket Git pemiliknya di `artifacts[].packageSource`. Peta `migrations` mengidentifikasi file migrasi yang dilacak; `migrationPrograms` mengidentifikasi modul masuk yang dideklarasikan secara eksplisit, termasuk registri yang nama filenya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat jalur sumber, blob Git, dan SHA-256, ditambah jalur hasil kompilasi dan SHA-256 dari closure yang benar-benar dipaketkan. Builder menggunakan kepemilikan basis data dan override stack yang sama seperti deployment. Dengan `--for <stack>`, builder mencatat deklarasi stack tersebut. Tanpa stack yang dipilih, builder menggabungkan stack yang dikonfigurasi dan menolak binding yang bertentangan. Proses ini memverifikasi file fisik dan byte sumber yang telah di-commit tanpa mengevaluasi kode aplikasi maupun migrasi.

Asal-usul program tidak membuktikan migrasi mana yang telah berjalan di dalam basis data, dan juga tidak menginventarisasi setiap file sumber yang diimpor. Registri dapat berubah saat menambahkan migrasi; sidik jarinya terpisah dari peta file migrasi yang bersifat imutabel. Runner Kysera bersama tetap bertanggung jawab untuk membandingkan isi migrasi yang diterapkan dengan riwayat basis data. Aplikasi yang diimpor mempertahankan catatan produsennya. Catatan yang hilang pada artefak yang lebih lama berarti **tidak diketahui**, dan peta file migrasi yang kosong tidak membuktikan tidak adanya program migrasi.

### Periksa arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik masuk publik `@omnitron-dev/omnitron/release-archive` ketika perkakas perlu memeriksa modul hasil kompilasi, biner asli, atau aset statis secara luring:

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

Dapatkan `trustedManifestSha256` dari pilihan rilis yang telah ditinjau, secara terpisah dari penyimpanan yang diperiksa. Hasilnya mencakup artefak konsumen, produsen dan target aslinya, closure yang telah diverifikasi, serta ukuran dan SHA-256 dari setiap file yang diminta. Penyimpanan default dapat di-override dengan `releasesRoot`.

Pemeriksaan menggunakan kembali pemuatan rilis, ekstraksi terbatas, dan verifikasi closure lengkap. Pemeriksaan ini menerima target yang berbeda dari mesin pemeriksa dan tidak pernah mengimpor kode aplikasi, memulai owner, atau mencatat instalasi. File yang diminta harus berupa anggota reguler fisik. Hashing dilakukan secara streaming; `includeContents` memilih batas maksimal 4 MiB per file dan 16 MiB per permintaan. File yang diminta dapat berjumlah hingga 64 file, selain entri peluncuran. Salinan sementara privat akan dihapus baik saat berhasil maupun gagal. Batas sumber daya pemverifikasi pohon penuh yang ada tetap berlaku.

Hal ini membuktikan integritas terhadap manifes tepercaya, bukan izin deployment, kelulusan gerbang rilis, perilaku aplikasi, maupun keamanan migrasi. Arsip lama tanpa peluncuran terkompilasi, closure, atau target yang tercatat akan ditolak. Pemuat bersama memverifikasi semua arsip dalam rilis yang dipilih, sehingga artefak saudara yang tidak ada atau rusak juga akan menyebabkan pemeriksaan ditolak.

### Sesuaikan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang telah diperiksa berisi kode terkompilasi, dependensi produksi,
paket opsional yang terinstal, dan peer yang telah diselesaikan. Bangun arsip tersebut dengan
sistem operasi target, arsitektur, biner Node, dan libc target. `omnitron release show <release>` dan
**Releases → Built with** menampilkan target tersebut. Manifes yang lebih lama menampilkan *Target not
recorded*. Output JSON juga menyertakan digest executable Node.

Aplikasi memiliki SDK lengkap dan adaptor bootstrap-nya sendiri. Instalasi lokal dan
jarak jauh mempertahankan grafik dependensi terarsip yang sama: byte paket, peer,
dependensi opsional, dan identitas modul tetap sama seperti yang diizinkan oleh build.
Owner yang diperbarui secara independen menyediakan supervisi proses dan executable Node
yang persis sama; ia tidak menggantikan paket Titan atau Omnitron milik aplikasi.
Commit SDK aplikasi dan commit owner merupakan identitas terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi closure yang sama.
Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri peluncuran terkompilasi,
grafik paket privat, payload lengkap, target, dan opsi Node yang diizinkan. Pengiriman
yang diperiksa berjalan secara offline, tanpa menginstal dependensi atau mengikat ulang grafik.
Ketidakcocokan akan menolak operasi beserta penyebabnya; bangun ulang untuk target yang dibutuhkan
atau perbaiki input yang dideklarasikan alih-alih memodifikasi arsip yang sudah terinstal.

Admisi jarak jauh dan pengiriman yang diperiksa menggunakan probe owner native terautentikasi
yang sama. Probe tersebut memverifikasi supervisor terdaftar, proses yang aktif, runtime tersegel, dan
protokol eksekusi residen Netron privat 1. Probe mengukur target dengan
executable Node aktual milik owner, secara independen dari controller dan shell
login SSH. Admisi membandingkan platform, arsitektur, versi Node, ABI native,
SHA-256 executable, dan libc terhadap produsen masing-masing artefak. Commit framework
yang cocok tidak dapat menggantikan bukti ini; commit framework yang berbeda tetap valid.

Backend penerima menyediakan ekstraktor dari runtime-nya yang telah diatestasi;
owner menyediakan pengikatan eksekusi. ID owner, PID, dan epoch controller
diperiksa sebelum pengiriman, pendaftaran, dan mulai.
Protokol yang tidak dikenal, daemon yang terkopel, atau grant yang berubah akan menolak operasi.
Pemeriksaan ini mempertahankan persyaratan peran dan pembatasan penerima (recipient-fencing) yang sudah ada;
pemeriksaan ini bukan transaksi lintas node. Owner yang lebih lama dapat menjalankan SDK aplikasi
yang kompatibel miliknya sendiri tanpa mengklaim kapabilitas tanda terima peluncuran yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus cocok dengan
nilai yang tercatat di dalam arsip. Jalur modul tambahan, loader, dan preload tidak dapat
diatestasi. Setelah dimulai, owner memverifikasi titik masuk aplikasi, runtime, dan
pohon file yang terinstal. Tanda terima peluncuran memungkinkan CLI dan Console membedakan riwayat
pengiriman dari rilis yang benar-benar sedang dijalankan oleh suatu proses.

### Menafsirkan start jarak jauh setelah balasan hilang {#remote-start-evidence}

Koneksi yang terputus meninggalkan dua pertanyaan terpisah. Apakah node penerima sudah memulai aplikasi? Dapatkah controller mengonfirmasi rilis mana yang sedang berjalan? Periksa tanda terima peluncuran penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi start.

Controller dapat membaca diagnostik tercakup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda, batas waktu habis (timeout), koneksi daemon yang terputus, dan konfigurasi yang berubah. Start parsial dapat menyertakan jumlah aplikasi yang online. Output CLI mentah tetap berada di node penerima.

Penyediaan (provisioning) dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Proses ini memeriksa identitas kontainer yang sama dan hasil penyediaan lengkap sebelum instalasi aplikasi.

### Menetapkan pin pada stack lokal {#pin-a-local-stack}

Stack lokal dapat memisahkan kode aplikasinya dari checkout pengembang.
Rilis yang dipilih mengidentifikasi arsip dan manifes yang digunakan untuk start di masa mendatang.
Konfigurasi proyek yang terdaftar tetap menyediakan direktori kerja,
lingkungan, lokasi data, dan infrastrukturnya. Stack yang belum pernah memilih
rilis akan terus dimulai dari working tree-nya.

Admisi membandingkan input sumber konfigurasi dengan commit rilis.
Impor relatif dapat menjangkau konfigurasi saudara atau file bersama di mana saja dalam
repositori yang sama; file tersebut dan direktori konfigurasi yang disertakan ikut serta
dalam pemeriksaan. Tautan simbolik yang digunakan dan target hasil resolusinya sama-sama ikut serta:
mengubah tautan saja tidak dapat secara diam-diam memilih konfigurasi lain dengan byte saat ini
yang identik. Setiap tautan yang digunakan harus dilacak, termasuk tautan di dalam jalur direktori;
target hasil resolusinya harus tetap berada di dalam repositori yang sama dan tidak boleh menjadi input
sumber yang diabaikan. Aturan yang sama berlaku untuk tautan yang digunakan oleh file konfigurasi yang disertakan.
Tautan yang tidak terlacak atau keluar dari batas repositori, target yang diabaikan, kode impor di luar repositori,
dan sumber di dalam submodul Git tanpa pengikatan terverifikasi miliknya sendiri akan menolak admisi.

Kesalahan inventarisasi input menghentikan persiapan; hal itu tidak secara diam-diam mengurangi rangkaian
file yang diperiksa. File runtime biasa yang diabaikan, seperti secret lokal mesin yang dibaca
secara eksplisit oleh konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi
terhadap commit rilis. Pengecualian ini tidak membuat kode impor yang diabaikan atau
target symlink yang digunakan namun diabaikan menjadi dapat diterima. Tanda terima sumber tidak mengatestasi setiap
file eksternal atau layanan yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi
   memerlukan entri terpaket dan grafik dependensi produksi yang lengkap. Aplikasi bootstrap
   harus menyelesaikan adaptor Titan dan Omnitron miliknya sendiri yang kompatibel. Secara default
   bootstrap yang dipaketkan adalah `dist/bootstrap.js`. Atur `releaseEntry` aplikasi
   untuk memilih file JavaScript terkompilasi lain di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`.
   Persiapan memverifikasi arsip dan menyiapkannya di direktori privat.
   Proses ini dapat berjalan saat stack sedang melayani lalu lintas. Persiapan yang berhasil dapat
   melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`. File
   sudah siap, tetapi aplikasi yang aktif masih menggunakan kode sebelumnya.
   Untuk stack lokal yang dimiliki secara independen, `declarations: "refresh-required"`
   berarti controller memerlukan deklarasi dari kandidat spesifik ini sebelum
   dapat meninjau preservasi. Administrator menjalankan
   `omnitron topology refresh <project> <stack> --release <release>` saat
   deployment saat ini sedang melayani. Periksa kegagalan penangkapan per aplikasi jika ada.
   Periksa kembali admisi dan jalankan `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` untuk meninjau sumber daya aktual sebelum
   menjadwalkan penghentian. Penempatan yang memerlukan penghentian tetap melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>`
   dan sepakati jendela pemeliharaan aplikasi. Untuk menjaga basis data dan kontainer
   stack lainnya tetap berjalan, tinjau
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu
   jalankan mode yang sama dengan `--review <digest>`. Tindakan ini menghentikan aplikasi,
   menonaktifkan pelanjutan otomatis, serta mempertahankan kepemilikan infrastruktur dan
   rilis yang dipilih. Konfirmasikan setiap tanda terima penghentian sebelum melanjutkan. Hilangkan
   `--keep-infrastructure` hanya apabila rencana yang ditinjau mencakup penghapusan kontainer.
   Pastikan rilis sebelumnya atau working tree tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`. Verifikasi
   kesiapan aplikasi dan pemeriksaan kesehatan spesifik sumber. Start berikutnya
   tanpa opsi tambahan, termasuk pemulihan controller, akan memilih manifes yang sama. Muat ulang
   proyek mempertahankan entri rilis fisiknya.

Controller menyimpan ID yang dipilih dan SHA-256 manifes di SQLite. Owner
menjaga aplikasi tetap terisolasi (fenced) selama definisinya berubah. Jika owner kehilangan
acknowledgment saat peralihan berlangsung, periksa stack sebelum mengeluarkan perintah start
eksplisit untuk menyelesaikan operasi. Isi rilis yang berubah atau hilang akan memblokir peluncuran.

Sebelum menguji pemulihan crash controller, pastikan bahwa
`execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan atau
memulai aplikasi akan membatalkan sertifikat sebelumnya. Crash sebelum
sertifikat berikutnya terbit akan meninggalkan owner residen tetap melayani aplikasinya dan
supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah crash
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, pastikan aplikasi yang terdampak telah berhenti dan jalankan perintah
start yang sama dengan ID rilis sebelumnya. Jika sumber aslinya adalah
working tree, gunakan `omnitron stack start <project> <stack> --working-tree`.
Pilihan ini memengaruhi restart berikutnya. Migrasi basis data, penulisan eksternal, dan
event yang tiba selama waktu henti memerlukan rencana kompatibilitas dan pemulihan
tersendiri. Rollback kode tidak memulihkan data tersebut.

Pin lokal memerlukan execution owner independen yang terhubung pada macOS atau Linux
serta digest executable Node yang tercatat saat waktu build. Alokasi yang dimiliki oleh controller lain
mengambil rilisnya dari controller tersebut. Gateway lokal yang melayani direktori
statis working tree yang dapat berubah tidak dapat menggunakan pemilihan rilis ini. Aplikasi
yang bergantung pada skrip atau symlink di luar arsip harus memaketkan dependensi tersebut
terlebih dahulu sebelum dapat dipin.

### Mengubah aplikasi pada stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan start eksplisit yang sama ketika sebuah stack lokal menambahkan atau menghapus aplikasi. Stack pengembangan yang tidak di-pin menggunakan kontrak owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengiklankan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan admisi rilis di Console menampilkan registrasi tertahan mana yang akan dipensiunkan. Owner yang lebih lama akan melaporkan peningkatan owner yang diperlukan sebelum rilis yang dipilih berubah.

1. Pertahankan konfigurasi, rilis, dan rencana pemulihan data sebelumnya. Siapkan konfigurasi dan rilis baru, termasuk arsip producer yang lengkap untuk setiap aplikasi yang diimpor. Hash skrip dari shared worker saja tidak mengunci SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris tertahannya mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` ketika basis data dan kontainer lainnya harus tetap berjalan.
3. Jalankan rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara persis, membuang pemantauan sumber yang usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar graf target. Setelah itu, owner menerima startup normal sesuai urutan dependensi. Log, artefak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis yang diamati dan kesehatan setiap aplikasi. Setelah terjadi interupsi controller, periksa status owner yang sebenarnya dan coba ulang start yang dipilih secara eksplisit. Pemulihan dingin membaca pilihan SQLite yang sama. Boot dan pemulihan otomatis tidak pernah menghapus aplikasi yang dipertahankan dengan sendirinya.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan dibuat kembali dari artefak tersegel aslinya. Rencana yang kedaluwarsa, penghentian proses yang belum terkonfirmasi, operasi yang belum selesai, atau penulisan tahan lama yang gagal akan memblokir transisi; hal tersebut tidak dianggap sebagai penghapusan yang berhasil.

Stack pengembangan terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama mempertahankan graf producer tersegelnya. Memisahkan stack campuran yang ada tetap memerlukan satu penghentian yang ditinjau terhadap semua aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian per aplikasi atau pemilihan sumber publik yang persisten, dan tidak membuat peralihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terpengaruh.

### Mode pengembangan dan rilis yang dipilih {#development-mode-and-a-selected-release}

Stack lokal dapat menjalankan working tree terdaftarnya atau rilis yang dipilih. Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak berarti kode yang berjalan berasal dari checkout tersebut. Periksa identitas rilis yang diamati dan entry point masing-masing aplikasi. Server web statis yang dipaketkan tidak menjalankan Vite maupun menyediakan HMR; mengedit checkout tidak dapat memperbarui server tersebut.

Pilihan persisten saat ini berlaku untuk **seluruh stack**. `stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya dan memerlukan penghentian yang ditinjau pada stack tersebut. `project reread` mempertahankan rilis yang dipilih. Saat ini belum ada pengalihan per aplikasi yang tahan lama antara kode working tree dan rilis. Jangan mengganti payload terinstal atau mendefinisikan ulang entri owner secara privat untuk menyimulasikannya: hal tersebut melewati mekanisme seleksi dan dapat hilang saat pemulihan.

Transisi per aplikasi yang andal memerlukan pemilihan sumber persisten yang sama pada startup, pembacaan ulang, dan diagnostik, bersama dengan transisi owner yang dibatasi pada aplikasi yang dipilih. Transisi tersebut harus mempertahankan identitas proses lainnya, bertahan dari interupsi controller, dan menyimpan sumber sebelumnya untuk rollback. Hingga kontrak tersebut diimplementasikan dan dikualifikasi, stack yang berisi layanan ilmiah bersama atau produksi tidak boleh dialihkan ke mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Consumer dapat menyematkan satu aplikasi dari rilis producer yang dibangun secara independen. Rilis producer tersebut harus sudah ada di release store controller. Dapatkan ID dan `manifestSha256` persisnya dengan `omnitron --json release show <release-id>`; Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**. Catat kedua nilai tersebut di konfigurasi consumer:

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

Bangun consumer melalui perintah `omnitron release build` biasa. Perintah ini memeriksa gerbang producer, ukuran dan digest arsip, entri beku, sumber paket, dan target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias consumer mengubah nama aplikasi di stack-nya; alias tidak membangun ulang arsip maupun mengganti SDK producer. Consumer membawa byte manifes producer yang persis beserta arsipnya, sehingga tetap mandiri jika rilis producer yang berdiri sendiri nantinya dihapus dari store. Impor bersarang mempertahankan setiap referensi producer beserta hasil gate independennya.

Di **Releases → Artifacts**, bentangkan sumber aplikasi untuk melihat repositori dan commit producer-nya, commit SDK, target, dan rantai manifes. Teks CLI dan JSON menampilkan asal per aplikasi yang sama. Field sumber tingkat atas milik consumer tetap mendeskripsikan build-nya sendiri. Ini adalah input build yang tercatat; pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** terverifikasi. Siapkan dan pilih rilis consumer seperti yang dijelaskan di atas. Executable Node, ABI, dan platform producer harus sesuai dengan execution owner lokal, serta adapter dan dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja default-nya adalah paket yang terinstal. `cwd` eksplisit dapat menunjuk ke data eksternal yang dapat diubah, tetapi tidak boleh memasukkan kembali kode runtime atau dependensi dari checkout pengembangan. Entri `releaseFrom` juga tidak dapat menimpa `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan watcher.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap producer. Detail prasyarat dan topologi tetap tidak diketahui hingga deklarasinya tersedia melalui siklus hidup aplikasi normal; impor yang belum terselesaikan dilaporkan secara eksplisit. Saat mengganti rilis yang dipilih, pemeriksaan migrasi membandingkan paket producer yang sebenarnya beserta berkas migrasi yang ada. Provenance sebelumnya yang hilang atau migrasi terapan yang berubah akan memblokir pembaruan.

Deployment jarak jauh atas aplikasi yang diimpor akan ditolak sebelum perubahan provisioning atau registrasi dilakukan. Hal tersebut memerlukan deklarasi deployment yang ditangkap oleh producer serta owner jarak jauh yang kompatibel; impor lokal tidak memberikan kapabilitas tersebut. Owner lokal yang lebih lama dapat menjalankan paket terverifikasi tanpa melaporkan tanda terima peluncuran. Rilis yang dipilih dan berkas yang diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artefak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika sebuah layanan seperti gateway membutuhkan berkas yang dikirimkan di dalam artefak aplikasi. Sebagai contoh, sebuah gateway dapat menyajikan direktori `dist/public` dari aplikasi yang di-pin bernama `web`:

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

Deklarasikan `web` di `apps`. Atur `enabled: false` ketika gateway menyajikan berkasnya dan stack tidak perlu menjalankan proses web apa pun. Pembuat rilis menyertakan artefak yang direferensikan, memeriksa deklarasi mount, dan mencatat program migrasi apa pun yang dideklarasikan. Membangun rilis consumer pertama tidak memerlukan stack yang berjalan atau instalasi consumer yang sudah ada.

Sebelum menjalankan stack, siapkan dan pilih rilis consumer. Omnitron memverifikasi payload terinstal dan memasang direktorinya secara read-only di `target`. Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum artefaknya diinstal.

### Membaca asal aplikasi yang sedang dieksekusi {#read-the-executing-applications-origin}

Aplikasi yang dipaketkan dapat menggunakan entry point publik `@omnitron-dev/omnitron/runtime` untuk mengaitkan output tahan lamanya dengan byte yang diterima saat peluncurannya. Bootstrap Omnitron normal menyediakan `RUNTIME_CONTEXT` melalui injeksi dependensi Titan sebelum eager provider diinisialisasi. Hal ini tidak menambahkan dependensi pada Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terinstal, binding SDK, executable Node, dan opsi yang diizinkan sesuai dengan tanda terima instalasi privat. | Catat identitas producer dan consumer bersama output baru. |
| `unavailable` | Lingkungan pengembangan atau instalasi lawas tidak memiliki kontrak asal yang kompatibel. | Laporkan provenance tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang rusak, payload yang berubah, atau runtime yang tidak cocok akan melempar `RuntimeOriginVerificationError`. Kegagalan tersebut tidak pernah berubah menjadi konteks unavailable. Proses anak bootstrap terverifikasi harus memuat modul terkompilasi dari instalasi terperiksa yang sama. Pengembangan berbasis working tree tetap mempertahankan jalur pemuatan biasanya.

Konteks terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256`, dan `observedAt`. Artefak yang diimpor mempertahankan rilis, manifes, arsip, commit proyek, dan commit SDK dari producer aslinya. Consumer mencatat rilis yang dipilih dan alias aplikasi secara terpisah. Persiapan lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner yang kompatibel memverifikasi binding consumer, CLI dan Console mengelompokkan aplikasinya di bawah rilis yang dipilih tersebut dan mempertahankan setiap producer asli di dalam bukti yang dibentangkan. Oleh karena itu, producer yang berbeda dalam satu rilis consumer tidak disalahartikan sebagai deployment yang saling bertentangan. Bukti consumer yang hilang atau rusak tidak pernah menjadi pilihan yang terkonfirmasi; tanda terima peluncuran lawas mempertahankan makna aslinya.
Impor jarak jauh tetap tunduk pada pembatasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload startup bukanlah tanda terima peluncuran dari pemilik proses atau verifikasi berkelanjutan terhadap memori yang berjalan. Owner yang lebih lama dapat mengeksekusi aplikasi sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan kapabilitas owner yang tidak didukung.

Untuk skrip terkompilasi yang berdiri sendiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))` sebelum memulai pekerjaan. Ini memverifikasi entri skrip yang sebenarnya; variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah penggantinya. DTO browser dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa mengimpor API sistem berkas atau proses. Parsing memvalidasi keenam field identitas; hal ini tidak menerima artefak maupun membuktikan bahwa pemanggil memberikan metadata yang benar.

Untuk pengumpul data, lakukan commit sesi ingesti dengan konteks ini sebelum membuka stream eksternal, dan pertahankan identitas sesi tersebut di seluruh pemrosesan hilir. Jangan melabeli ulang baris historis atau pesan milik producer lain dengan runtime agregator saat ini. Pertahankan bukti historis yang tidak ada tetap eksplisit.

### Memaketkan rilis khusus proyek {#package-a-project-specific-release}

Gunakan entry point headless `@omnitron-dev/omnitron/release-archive` ketika sebuah proyek menambahkan manifes bertanda tangan atau artefak native miliknya sendiri. Isi direktori staging baru dengan berkas yang telah disetujui, lalu hasilkan hash sebelum menambahkan manifes Anda.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` menolak symlink. Penulis arsip juga mendukung tautan relatif internal untuk graf dependensi, mengurutkan entri, mempertahankan bit executable, dan menghapus timestamp sistem berkas. Pembuatan eksklusif melindungi rilis yang ada ketika dua builder selesai pada saat yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan commit `pnpm-lock.yaml`-nya. Commit proyek yang dipilih
menentukan cara controller memperoleh framework.

- **Package registry.** Deklarasikan `@omnitron-dev/omnitron` di dalam importer workspace.
  Controller menyelesaikan konfigurasi registry proyek, memeriksa arsip asli
  terhadap digest SHA-512 di lockfile, memverifikasi source commit bersama mereka,
  dan memeriksa file paket yang terinstal. Checkout Omnitron yang bersebelahan tidak
  diperlukan. Arsip harus berisi `gitHead` lengkap; paket lama tanpa
  bukti tersebut tidak dapat menetapkan commit framework mereka. Kredensial registry
  termasuk dalam konfigurasi package manager, bukan di manifest rilis.
- **Arsip framework yang di-commit.** Workspace dapat menyematkan tarball framework
  lokal di Git. Berikan source commit yang tepat dengan `--omni-commit <sha>`.
  Release builder secara independen membangun commit tersebut dari sumber yang dipilih,
  membandingkan isi paket dengan arsip, memeriksa digest SHA-512 lockfile mereka,
  dan memverifikasi file paket yang terinstal. Tidak ada penyedia hosting atau nama
  branch yang diwajibkan. Manifest yang ditulis oleh proyek pengguna tidak dapat menetapkan
  asal-usul paket dengan sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace ke
  satu checkout Omnitron. Controller membangun paket-paket tertaut dari
  clone bersihnya. Mencampur paket framework tertaut dan dari registry akan menggagalkan build.

### Baca hasil build {#read-the-build-result}

Manifest yang tersimpan berarti pemaketan telah selesai; itu tidak berarti rilis lolos
pemeriksaannya. CLI dan Console menginterpretasikan hasil gate dan artifak yang tercatat sama.
`release build` keluar dengan kode **0** hanya ketika setiap pemeriksaan yang tercatat lolos dan tidak ada artifak
yang gagal, **1** untuk pemeriksaan atau artifak yang gagal, dan **2** ketika pemeriksaan tidak ada atau
belum selesai (termasuk `--skip-gates`, timeout, dan pemeriksaan yang dihentikan paksa). Kegagalan diprioritaskan
daripada pemeriksaan yang belum selesai. Sinyal dan pengecualian build sebelumnya mempertahankan
kode keluar bukan nol mereka yang biasa.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan gate atau
artifak secara spesifik, dan menyimpan ID rilis, manifest, log, serta hasil individualnya
untuk diagnosis. Pemeriksaan build yang berhasil tidak otomatis mengizinkan deployment: admisi tujuan,
sumber, runtime, peran, dan siklus hidup tetap dijalankan saat memilih rilis.

### Pilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah hal yang terpisah. Omnitron menggunakan Git, bukan
API penyedia hosting, untuk memeriksa riwayat sumber. GitHub, GitLab, server
privat, mirror, dan repositori lokal menggunakan kontrak yang sama. Repositori
paket resmi adalah nilai default yang disediakan oleh metadatanya, bukan persyaratan
platform.

Simpan nilai default proyek di samping release gate yang sudah ada di `package.json`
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
lengkap mengharuskan commit yang tepat berada di branch tersebut; `refs/tags/...`
lengkap mengharuskannya cocok dengan tag tersebut. Mengabaikannya tidak berarti `main`.
Konfigurasi dibaca dari commit proyek yang dipilih. Pemilihan mengikuti satu
urutan: override build, `omnitron.framework` yang di-commit, lalu metadata repositori
paket framework yang terkunci. Paket lama tanpa metadata repositori
menggunakan repositori yang dideklarasikan oleh paket builder. Pengembangan tertaut menggunakan
checkout tertautnya kecuali sumber eksplisit dipilih. Konfigurasi eksplisit yang tidak valid
akan gagal alih-alih memilih sumber lain secara diam-diam.

Override per-build yang disengaja akan menggantikan pemilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau memberikan override
environment yang tidak kosong memerlukan sesi administrator yang aktif dan
audit intent yang persisten sebelum build dimulai. Skrip sumber dan pengaturan
environment untuk Git, package manager, atau interpreter dapat mengeksekusi kode sebagai
pengguna OS milik controller. Audit mencatat nama variabel environment, bukan
nilainya. Objek environment yang kosong tidak dianggap sebagai override.
Operator tetap dapat membangun proyek terdaftar menggunakan pengaturan sumber yang sudah di-commit
dan environment controller yang ada. CLI lokal beroperasi dengan akses pengguna OS
pemanggil yang sudah ada; validasi environment tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir browser dapat memvalidasi permintaan yang sama dengan fungsi murni
`parseFrameworkSource` dari `@omnitron-dev/omnitron/release-source`.
Fungsi ini mengembalikan kontrak `FrameworkSource` dan menolak field yang tidak dikenal, ref
yang ambigu, serta kredensial; fungsi ini tidak mengambil kode atau memberikan izin untuk melakukan build.

Dialog build Console menampilkan opsi yang sama di bawah **SDK source**. Build
biasa tidak memerlukan field tambahan. CLI dan Console melaporkan repositori, ref,
dan commit yang tepat yang dipilih dalam progres build. Override dicatat bersama permintaan build, dan
manifest yang dihasilkan menyimpan repositori yang terselesaikan, commit yang tepat, dan setiap
ref yang diperlukan. Console menonaktifkan override tanpa akses administrator yang aktif atau
ketika controller versi lama tidak melaporkan dukungan; controller tersebut mempertahankan
perilaku pemilihan sumber sebelumnya.
Kredensial harus tetap berada di SSH agent atau credential helper milik Git; URL yang berisi
kata sandi atau token HTTP ditolak sebelum permintaan dicatat ke log.

Pengunduhan dari registry menggunakan konfigurasi, autentikasi, dan klien HTTP milik pnpm sendiri.
Workspace bersih yang dipilih menyediakan `pnpm-workspace.yaml` dan `.npmrc`; konfigurasi
pengguna menyediakan kredensial, termasuk perintah `tokenHelper` khusus pengguna.
Registry cakupan (scope), TLS, dan opsi proxy mengikuti prioritas yang sama seperti frozen
install. Verifikasi unduhan tidak pernah mengeksekusi hook siklus hidup paket atau `.pnpmfile`.
Byte terkompresi asli harus cocok dengan SHA-512 yang di-commit sebelum isinya
dapat menetapkan identitas paket.

Jalankan controller di environment biasa tanpa pengalihan repositori/objek Git
seperti `GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak
override ini karena dapat mengubah repositori mana yang diperiksa.
Eksekutor rilis mewarisi kunci environment sekitar (ambient). Permintaan registry internal
yang mengharuskan penghapusan suatu kunci akan ditolak sebelum memulai worker; environment
parsial tidak diperlakukan sebagai environment proses yang terisolasi. Credential helper Git
dan konfigurasi SSH tetap tersedia.

### Bangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal milik proyek yang terdaftar menyediakan commit yang dipilih; layanan
hosting proyek yang dapat dijangkau tidak diperlukan untuk meng-clone input lokal tersebut.
Gunakan repositori SDK lokal secara eksplisit ketika commit-nya hanya tersedia di
mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder tetap membuat clone bersih, menjalankan frozen install dan gate yang
dideklarasikan, serta memverifikasi isi arsip. Dependensi yang telah disiapkan atau registry
yang dapat diakses tetap diperlukan; memilih Git lokal tidak membuat paket yang hilang menjadi tersedia.
Untuk build yang sepenuhnya luring (offline), siapkan dependensi tersebut dan semua fixture gate terlebih dahulu.

Publikasi sumber adalah pengamatan terpisah pada waktu build. Repositori lokal
dapat menjadi input build yang valid tanpa dipublikasikan ke remote. Kegagalan jaringan
atau leluhur (ancestry) yang tidak tersedia berstatus **unverified**, bukan bukti bahwa suatu commit
belum dipublikasikan. Branch pelacak remote (remote-tracking branch) yang tersimpan di cache saja tidak membuktikan publikasi.
Kebijakan `release.requireOnRemote` pada stack menentukan apakah publikasi remote yang
terkonfirmasi diperlukan untuk deployment. Jika dihilangkan atau bernilai `false`, publikasi
bukanlah prasyarat; rilis tetap harus memenuhi setiap persyaratan lainnya.
Nilai `true` yang eksplisit tetap diberlakukan, termasuk untuk producer yang diimpor. Override
sumber tidak melewati gate, pemeriksaan checksum, atau kebijakan tersebut. Status ini tidak pernah menunjukkan di mana suatu aplikasi
sedang berjalan. Penggunaan luring juga mengharuskan sumber yang dipilih, dependensi,
dan gate yang dideklarasikan tersedia di environment tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show`
mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI untuk
memeriksa versi npm dan digest integritas yang tercatat. Pada stack remote, rilis
registry memerlukan execution owner yang terverifikasi dan target Node yang kompatibel.
SDK aplikasinya tetap berupa graf paket (packed graph) persis yang diidentifikasi oleh producer;
graf tersebut tidak harus berbagi commit SDK milik owner. Peningkatan backend saja dapat
membiarkan owner yang lebih lama tetap menangani aplikasi.

Admisi rilis memperoleh bukti native melalui kredensial SSH terdaftar, verifikasi host,
dan endpoint Netron privat yang sama seperti saat instalasi. Admisi ini tidak menyimpulkan kompatibilitas
dari versi daemon publik atau menuntut agar aplikasi menggunakan SDK milik controller. Probe
remote managed-owner saat ini mendukung instalasi systemd Linux; instalasi lokal memverifikasi
owner residen dan executable native di host lokal. Owner atau grant controller yang berubah
membatalkan bukti tersebut. Owner yang tidak tersedia, target yang tidak lengkap, atau daemon yang
terkopel menghasilkan penolakan sebelum migrasi atau restart aplikasi dilakukan. Perbaiki
kondisi yang disebutkan dan ulangi pemeriksaan rilis; mengubah stempel build tidak
menetapkan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi build. Untuk sumber tertaut,
`--omni-commit` memilih suatu revisi. Untuk paket registry, opsi ini memeriksa commit
tepat yang sudah disematkan oleh arsip mereka.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` menyertakan bundle statis untuk environment gateway stack tersebut.
Deployment mempertahankan direktori build yang dipasang (mount) oleh gateway yang berjalan maupun yang berhenti,
termasuk gateway lama yang memasang build secara langsung. Tautan
`current-<project>-<stack>` yang hilang tidak mengidentifikasi build lain: mount
aslinya tetap terlindungi dari pembersihan retensi. Tab browser yang ada tetap memiliki
akses ke aset ber-hash kontennya ketika build yang lebih baru dipublikasikan.

`--keep-source` mempertahankan clone build setelah berhasil. `--skip-gates` mencatat
gate sebagai tidak dijalankan; opsi ini tidak menghasilkan rilis terverifikasi yang sesuai untuk
stack yang mewajibkan gate tersebut.

Untuk menjalankan pemeriksaan workspace yang sudah ada sebagai release gate, deklarasikan nama
skripnya di `package.json` workspace. Misalnya, atur
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
ketika kedua skrip tersebut ada. Masing-masing berjalan melalui `pnpm run` secara berurutan dengan batas waktu
per gate (`1..1440` menit bulat; gate yang tidak tercantum bernilai default `120` menit dan
setiap `GateOutcome` mencatat `timeoutMs`). Nama gate yang tidak dikenal atau timeout di luar rentang
menggagalkan pratinjau maupun build, dan builder memverifikasi ulang kebijakan gate yang disematkan Git
serta isi skrip sebelum setiap gate. Skrip yang gagal atau terhenti
membuat setiap gate berikutnya ditandai `not-run`. Gunakan satu definisi gate per workspace.
Proyek yang menyediakan daftar ini (atau `gateTimeoutMinutes`) sekaligus
`scripts/gates.mjs` akan gagal validasi.

Baca hasil gate dan daftar artifak sebelum deployment. Manifest
menjelaskan apa yang dibangun; jejak audit daemon menjelaskan rilis mana
yang diambil oleh suatu stack.

## Memahami apa yang dibangun dan apa yang sedang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Rilis adalah build tersimpan yang dapat di-deploy ke beberapa stack; membangun atau mengunduhnya tidak menjalankan aplikasi apa pun. Pisahkan observasi berikut:

| Bukti | Apa yang dipastikannya |
| --- | --- |
| Manifes rilis | Commit sumber, build gate, dan artefak yang dikemas |
| Inventaris stack saat ini | Status proses yang teramati, jumlah aplikasi, dan keterjangkauan node |
| Deployment terakhir yang tercatat | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat pada waktu build; build baru melakukan kueri ke origin yang dideklarasikan |

Di Console, pilih proyek lalu buka **Releases**. **Deployment state** mencantumkan stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi, dan deployment terakhir yang tercatat. Tampilan yang sama muncul pada detail rilis dan stack. Tautan stack dan rilis menghubungkan tampilan-tampilan ini. Daftar artefak menghitung penyimpanan pada controller, dalam filter proyek yang dipilih. Daftar ini bukan hitungan deployment aktif. **High host load** mencatat rata-rata beban lima menit host build di atas jumlah inti CPU-nya saat pemeriksaan selesai; hasil gate tetap terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6` mendeskripsikan dua stack terkonfigurasi dengan hanya stack jarak jauh (remote) yang berjalan. Rilis historis di samping `test` tidak membuktikan bahwa proses-proses tersebut masih menggunakan build itu setelah pembaruan berikutnya. Owner yang telah diperbarui melaporkan tanda terima peluncuran (launch receipt) yang terverifikasi: ID rilis, SHA-256 manifes asli, SHA-256 artefak, ID peluncuran, dan waktu verifikasi ikut disertakan bersama setiap observasi proses. Console hanya menampilkan **Launch release verified** ketika setiap aplikasi yang teramati sedang berjalan memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang, owner lama, manifes yang bertentangan, dan rilis campuran tetap ditampilkan secara eksplisit. Tanda terima mengidentifikasi artefak yang diterima saat peluncuran; tanda terima tidak terus-menerus memeriksa kode yang sudah dimuat ke dalam memori. Jangan pernah menyimpulkan identitas peluncuran dari catatan audit terakhir, nama direktori, atau penanda cache build. Node yang tidak dapat dijangkau atau permintaan inventaris yang gagal tetap berstatus tidak diketahui, bukan berhenti atau kosong. Tanda terima peluncuran memercayai node, pemilik prosesnya, dan filesystem lokal; tanda terima tersebut bukanlah atestasi jarak jauh yang ditandatangani terhadap host yang disusupi atau proses lain dengan hak istimewa pengguna OS yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara independen dari `launchId` pada tanda terimanya. Pembaca bersama mewajibkan keduanya cocok saat owner menyertakan generation. Hal ini mencakup thread worker, pool proses, dan aplikasi khusus worker yang tidak memiliki satu PID utama; `pid: null` tidak berarti aplikasi semacam itu berhenti. Penggantian proses anak membatalkan tanda terima saat ini. Untuk aplikasi terpasang, penggantian otomatis mengulang verifikasi executable asli dan lingkungan loader sebelum melakukan spawn. Setelah keanggotaan stabil, owner memeriksa ulang rilis terpasang dan hanya mengonfirmasi proses anak supervisor serta worker pool yang benar-benar hidup dan teramati sepanjang pemeriksaan tersebut. File yang berubah, penerimaan yang gagal, worker yang hilang, atau penghentian bersamaan membuat alasannya tetap eksplisit **tidak dilaporkan**. Dengan demikian, daur ulang worker normal dapat memperoleh kembali tanda terima terverifikasi tanpa memulai ulang seluruh aplikasi. Pengubahan ukuran (resize) yang selesai sebagian dapat mengonfirmasi anggota yang sebenarnya; kesiapan dan jumlah worker yang diminta tetap menjadi observasi yang terpisah.

Generation yang kedaluwarsa atau cacat tidak dapat diselamatkan oleh PID positif. Owner yang lebih lama tanpa generation tetap menggunakan pembacaan berbasis PID; aplikasi tanpa PID utama tetap **tidak dilaporkan** sampai owner yang diperbarui dapat mengamati peluncurannya. Pembaruan backend saja tidak dapat mengada-adakan bukti yang hilang ini. Untuk stack terdistribusi, setiap replika fisik membawa generation dan tanda terimanya sendiri; baris agregat tidak pernah menggantikan replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah read-only ini menggunakan model yang sama dengan Console. Kode keluar `0` berarti observasi yang tersedia menyelesaikan laporan; `2` berarti bukti tidak lengkap, termasuk rilis saat ini yang tidak dilaporkan atau riwayat/inventaris yang tidak tersedia; `1` berarti kegagalan perintah. JSON memisahkan `inventory`, `history`, dan `runningRelease` per stack. JSON `list` dan `show` yang lebih lama mempertahankan `deployedOn` untuk kompatibilitas dan mengidentifikasi maknanya dengan `deploymentEvidence: "audit-history"`.

Ketika bukti peluncuran hilang atau instalasi mungkin telah berubah, gunakan **Inspect installed files** pada baris Deployment state stack tersebut, atau `--inspect-installed` di CLI. Ini adalah operasi read-only eksplisit yang tersedia bagi viewer; operasi ini tidak pernah berjalan selama polling status dan tidak pernah memulai ulang aplikasi. Node mengikat pembacaannya pada observasi owner terbaru atas proses, waktu mulai, dan titik masuk (entry point), lalu menghitung hash arsip yang dipertahankan dan bootstrap saat ini. Controller mencocokkan SHA-256 arsip **dan jumlah byte** terhadap setiap manifes proyek yang cocok.

Hasilnya memisahkan rilis dasar yang dipertahankan dari modifikasi yang terpasang. Bootstrap yang berubah atau build framework yang dilaporkan berbeda berstatus **dimodifikasi**. Artefak yang digunakan ulang dapat cocok dengan beberapa rilis: semua kandidat tetap terlihat sebagai ambigu. Bootstrap yang cocok hanyalah pemeriksaan instalasi parsial; file lain dan memori yang dimuat belum terbukti. Observasi disk tidak pernah membuat tanda terima peluncuran. Arsip yang hilang, backend node yang tidak didukung, stempel build yang tidak tersedia, kesalahan katalog, dan perubahan selama inspeksi tetap ditampilkan secara eksplisit, alih-alih menjadi kecocokan palsu. JSON menambahkan koleksi `installed` terpisah tanpa mengubah `runningRelease`; modifikasi, ambiguitas, atau inspeksi yang tidak lengkap juga keluar dengan kode `2`.

Inspeksi dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi, delapan arsip per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node. Subproses arsip memiliki batas waktu sepuluh detik dan output yang dibatasi; pekerjaan disk node memiliki batas waktu 45 detik. Sebuah stack memeriksa maksimal 16 node dengan empat permintaan konkuren dan melaporkan node mana pun yang dikecualikan oleh anggaran waktu. Instalasi yang lebih besar atau sumber yang hilang memerlukan investigasi integritas terpisah. Tidak ada path file, variabel lingkungan, atau isi arsip yang diterima dari viewer.

Label netral **History: test** berarti deployment yang tercatat. **Git: publication recorded** berarti manifes mencatat hasil publikasi sumber yang positif. **Git: unpublished source** berarti manifes mencatat hasil negatif, termasuk sumber yang secara eksplisit lokal. **Git: unverified** berarti builder tidak dapat memastikan publikasi. Label-label ini mendeskripsikan bukti sumber, bukan eksekusi pada localhost, status unggah penyimpanan artefak, atau ketersediaan server Git saat ini.

Build baru melakukan kueri ke branch dan tag saat ini pada origin yang dideklarasikan. Ref remote yang di-cache saja tidak dapat memastikan publikasi. Manifes yang lebih lama mempertahankan observasi pelacakan remote (remote-tracking) yang lebih lemah yang dibuat oleh builder-nya; memutakhirkan Console tidak memperkuat atau menulis ulang tanda terima tersebut. Lakukan build ulang untuk mendapatkan observasi baru. Kebijakan stack `requireOnRemote` yang ada terus mengevaluasi hasil yang tercatat sehingga pemutakhiran tidak secara diam-diam membatalkan rilis yang disematkan (pinned) atau rollback.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment menggabungkan namespace tersebut ke proyek/stack kanonis dan memilih catatan terbaru. Catatan yang bertentangan atau stempel waktu (timestamp) yang tidak valid tetap menjadi ketidakpastian eksplisit; tidak diperlukan pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk browser mengekspor `readReleaseDeploymentState`, `stackDeploymentHistory`, dan `readSourcePublication` untuk klien lain. Titik masuk ini menyusun API stack dan audit yang ada tanpa melakukan provisi, menjalankan, menghentikan, atau men-deploy apa pun.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` untuk memasang atau memutakhirkan hook pnpm terkelola. Override `file:` dan `link:` relatif diresolusi dari workspace konsumen dalam profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang dipublikasikan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal. Bundel ini menanyakan pnpm untuk override yang berlaku, memvalidasi nama paket setiap arsip, serta mencatat versi dan SHA-256-nya di `BUNDLE.json`. Tujuan memasang byte yang sama persis. Arsip yang hilang atau arsip di luar workspace sumbernya akan menggagalkan build alih-alih secara diam-diam memilih paket yang dipublikasikan. Salinan tersebut diverifikasi kembali sebelum bundel selesai dibuat; mengubah arsip selama pengemasan akan menggagalkan build. Isi arsip, konfigurasi resolusi, dan lockfile juga ikut serta dalam cache build aplikasi, termasuk penggantian pada versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama seperti konsumen transitif. Override versi registry juga dipertahankan. Biner khusus platform dipasang pada tujuan; pohon `node_modules` macOS tidak pernah disalin ke Linux. Setelah memublikasikan dependensi ke npm, perbarui versi dan lockfile-nya, hapus override arsip lokalnya, dan verifikasi instalasi bersih sebelum deployment.

### Memverifikasi dependensi dari registry {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis dengan SHA-512 yang disimpan oleh penerbit. Unggahan yang diterima, tag distribusi, dan tarball yang dapat diunduh dapat menjadi terlihat pada waktu yang berbeda. Unduh berdasarkan nama paket dan versi persis dari cache baru untuk menguji indeks yang sama seperti instalasi. Jika pembacaan ini mengembalikan `ETARGET` setelah npm menerima unggahan, simpan tanda terima asli dan coba ulang pembacaan seiring pembaruan indeks registry.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registry dan tanda terima persiapan. Setelah seluruh batch cocok, perbarui manifes dan lockfile secara bersamaan. Pertahankan pengecualian usia rilis minimum apa pun agar hanya berlaku pada versi paket yang persis dan terverifikasi. Jalankan dua build dari checkout bersih yang terpisah dengan executable Node, versi pnpm, dan target yang sama. Bandingkan runtime, arsip aplikasi, dan aset statis, lalu uji penerimaan (admission) arsip yang dihasilkan terhadap runtime target. Pendaftaran rilis yang sedang berjalan tetap merujuk ke digest aslinya.

### Mengikuti transfer jarak jauh {#following-a-remote-transfer}

Buka **Deployments** di workspace proyek atau jalankan `omnitron --json stack progress <project> [stack]`. Setiap permulaan stack jarak jauh menetapkan satu ID operasi untuk provisi dan pengiriman di seluruh node-nya. Bentangkan **Transfer details** untuk menyalin ID tersebut, stempel waktu, atau rilis yang dipilih. Dua stack yang berbagi host dan nama aplikasi memiliki observasi yang terpisah. Laporan terbaru untuk setiap stack, node, dan aplikasi disimpan di memori controller. Controller versi sebelumnya mungkin menyediakan laporan tanpa identitas workspace. Console menyimpannya di balik kontrol eksplisit. Gunakan **Audit** untuk permulaan yang tercatat dan **Releases** untuk bukti mengenai artefak mana yang dimuat oleh sebuah proses.

## Memvalidasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron sejajar (sibling). Builder rilis mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang disematkan. Perkakas aplikasi dapat menggunakan validasi yang sama melalui titik masuk khusus Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planner menolak beberapa akar sumber eksternal, target non-workspace, dan tata letak yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa bahwa tautan yang terpasang dan manifes paket benar-benar ada. Dependensi yang dipublikasikan tidak memerlukan tata letak checkout sejajar. Jangan mengganti validasi ini dengan jumlah tautan yang diizinkan: menambahkan modul framework tidak mengubah apakah sebuah tata letak dapat direproduksi.

## Verifikasi sistem yang di-deploy {#verify-the-deployed-system}

Atestasi mencatat hasil pengukuran probe mengenai suatu rilis pada stack tertentu.
Keberhasilan build saja tidak membuktikan bahwa aplikasi yang di-deploy berfungsi dengan baik.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` menyiapkan probe milik rilis itu sendiri di node stack tersebut dan menjalankannya
di bawah lease deployment-nya. Proyek menyediakan implementasi probe-nya sendiri.
Daemon mencatat hasilnya serta asal-usul sumber probe tersebut.

Sebagai gantinya, untuk mengirimkan hasil yang sudah dikumpulkan:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan satu mode input: `--on-node` atau `--from`. Daemon memeriksa kesegaran
atestasi terhadap riwayat deployment. Kegagalan probe yang tercatat tetap menjadi
kegagalan; menyimpan hasilnya tidak mengubahnya menjadi gate yang lolos.

## Memindahkan rilis antar-mesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` pada konfigurasi daemon dan simpan kredensialnya
di dalam vault. Perintah transfer menggunakan penyimpanan artefak:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operasi pull memeriksa rilis yang diterima sebelum menyediakannya secara lokal.
`--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek
saat penyimpanan ditemukan rusak; ini adalah operasi perbaikan eksplisit.

### S3 privat pada node build {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder di mesin yang berbeda. Gunakan endpoint HTTPS-nya ketika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang di-bind ke loopback, konfigurasikan builder di host penyimpanan dengan endpoint lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama di dalam konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket penerusan (forwarding) privat bagi setiap transfer. CLI, tugas build, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan penerusan lokal ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya ke tujuan tersebut. Nonaktifkan sesi shell, agent forwarding, PTY, dan remote forwarding. Kunci privat yang terenkripsi dapat menamai entri vault di `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui registrasi node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi cakupan writer hanya pada objek proyeknya dan berikan reader akses yang dibutuhkan saja untuk mengambil rilis yang terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang terkonfigurasi. Inspeksi ini membaca konfigurasi. Konfirmasikan pengiriman aktual dengan menerbitkan rilis yang telah diperiksa, menariknya di host lain, dan membandingkan SHA-256 indeksnya. Rute SSH yang tertutup akan membatalkan transfer. Mengulang operasi akan memeriksa indeks S3. Endpoint loopback pada mesin yang berbeda merujuk ke layanan yang terpisah kecuali rute tersebut dikonfigurasi. Tingkatkan versi semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk penyimpanan bersama, terbitkan kredensial writer independen untuk prefiks setiap proyek dan kredensial baca-saja untuk para konsumennya. Berikan izin PUT bersyarat dan GET kepada writer pada objek proyek mereka. Pertahankan identitas administratif di host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Reader harus gagal menulis, builder harus gagal menulis ke prefiks proyek lain, dan permintaan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah pull di setiap host yang berpartisipasi serta setelah transfer yang terhenti.

Akun OpenSSH khusus penerusan (forwarding-only) dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan penerusan Unix-socket dan reverse forwarding, agent forwarding, X11, serta alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan pastikan kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan efektif `sshd -T -C` serta uji tujuan yang diizinkan dan yang ditolak. Simpan kredensial SSH dan kredensial S3 di dalam vault node masing-masing.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan bersyarat (conditional writes). Citra MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan pada imbauan vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Imbauan keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Pertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, perintah prune melaporkan apa yang akan dihapusnya. Pemangkasan yang diterapkan melindungi
rilis yang disebutkan oleh catatan deployment terbaru. Jika riwayat tersebut tidak tersedia
atau rilis yang tercatat tidak memiliki identitas, pemangkasan normal yang diterapkan akan menolak berjalan.
Perlindungan ini tidak membuktikan identitas proses saat ini; pertahankan artefak pemulihan secara eksplisit
dan selidiki deployment di luar jalur (out-of-band) sebelum penghapusan.

Mempertahankan artefak hanyalah salah satu bagian dari pemulihan. Aplikasi sebelumnya
harus tetap kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

## Integrasi alat proyek {#project-tool-integration}

Probe khusus aplikasi dan alat akun berada di repositori aplikasi.
Omnitron menyediakan transport node, koordinasi deployment, dan
alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace
berasal dari nama proyek yang terdaftar, diubah ke huruf kapital dengan tanda baca diganti
oleh garis bawah. Nilainya menggunakan prefiks kontainer aktual milik stack. Oleh karena itu,
proyek bernama `sample` akan menerima `SAMPLE_PG_CONTAINER`, meskipun kontainernya
menggunakan prefiks kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi lahan uji integrasi
tanpa menjadikan identitasnya bagian dari framework.

Alat TypeScript di sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini adalah titik masuk server/CLI: jauhkan dari bundel peramban dan biarkan
daemon menyimpan kredensial transport di dalam vault-nya. CLI reguler dan pipeline Console
tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah menyiapkan build. Untuk mengetahui apakah
Pipeline tersebut juga mengaktifkan aplikasi yang dimaksud, periksa target yang tersimpan dan
tanda terima eksekusi secara terpisah. Fungsi pembantu di
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat, tanpa percobaan ulang atau dependensi. Target mengikat proyek, stack, ID node, commit operator, revisi, dan digest artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang telah ditinjau? | `matchesDeploymentRequest` membandingkan ID eksekusi dan Pipeline, revisi definisi yang diharapkan, target, serta digest tinjauan opsional. Eksekusi berparameter tidak dapat memenuhi syarat. |
| Apakah ia melaporkan aktivasi? | `deploymentConfirmed` mensyaratkan keberhasilan untuk eksekusi dan satu langkah Xec tersebut, kode keluar nol, serta baris JSON akhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan bercakupan (scoped discovery).
Fungsi ini menolak baris yang tidak terkait dari pengontrol lama yang mengabaikan cakupan.
Rute yang tersimpan tidak memberikan otoritas apa pun. Untuk status proses saat ini, ikuti
[rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Membangun commit proyek dan runtime yang telah disematkan |
| `omnitron release list` | Menampilkan daftar artefak pengontrol dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Mengamati penempatan stack, status proses, dan riwayat deployment terpisah |
| `omnitron release show <id>` | Memeriksa commit, gate, dan artefak |
| `omnitron release attest <id>` | Mencatat hasil probe untuk suatu stack |
| `omnitron release push <id>` | Mengunggah ke penyimpanan artefak yang terkonfigurasi |
| `omnitron release pull <id>` | Mengambil dan memverifikasi rilis yang tersimpan |
| `omnitron release prune` | Meninjau pratinjau atau menerapkan retensi |

Gunakan `--help` pada suatu perintah untuk melihat daftar lengkap opsinya.

## Siapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi paket dan digest artifak. Menginstal ulang suatu versi paket tidak menghapus direktori yang sedang berjalan saat ini. Transfer, validasi arsip, atau pemeriksaan target yang gagal akan membiarkan file aplikasi yang ada tetap di tempatnya. Rilis yang diperiksa tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan lawas yang eksplisit memiliki pemeriksaan instalasi dan mesin tersendiri; jalur tersebut bukanlah cadangan untuk rilis yang diperiksa yang ditolak.

Tanda terima instalasi mencatat SDK dan payload aplikasi yang tidak berubah, identitas produsen dan konsumen, target eksekusi persis, serta pengikatan pemilik fisik. Penggunaan ulang tanda terima milik pemilik lain ditolak meskipun byte SDK-nya cocok. Persiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat secara diam-diam mengubahnya menjadi aplikasi pengembangan.

Untuk setiap node, semua artifak yang dipilih harus berhasil diinstal dan dimigrasikan sebelum mempublikasikan definisi boot baru. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi sebelumnya yang berhasil mungkin sudah di-commit: ini bukanlah transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel mundur dan pencadangan basis data yang terverifikasi.

Publikasi mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis kontrak host-upgrade eksplisit sambil mempertahankan hook-nya, dan menulis file boot privat melalui penggantian file atomik. Snapshot registrasi privat pada node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan publikasi/registrasi. Publikasi multi-file dapat terinterupsi; preflight host-upgrade menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi dengan sendirinya tidak membuktikan bahwa proses yang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Bangun mendahului checkout yang berjalan {#published-source}

Misalkan sebuah checkout terdaftar yang bersih perlu tetap berada pada revisi A sementara cabang yang dipublikasikannya siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, letakkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek tersebut menerima tepat tiga kolom.

| Kolom | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Cabang yang di-checkout, ref cabang lokalnya, dan HEAD harus sesuai. |
| `commit` | SHA lengkap dari B, yaitu commit berbeda yang diturunkan dari A. Ref pelacakan jarak jauh lokal dan cabang yang diiklankan oleh remote harus sama-sama menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Penerbit membangun snapshot bersih dari ref pelacakan yang terverifikasi, membiarkan checkout terdaftar dan dependensinya tetap di tempat. Perubahan pada salah satu revisi atau remote sebelum pengiriman akan memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan cabang di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang dikirim telah berjalan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti cabang lokal. Untuk serah terima backend, verifikasi secara terpisah setiap [tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Pengujian selektif, build penerbit, dan bundel offline {#selective-tests-and-issuer-builds}

- **Pratinjau dan eksekusi pengujian selektif:** pratinjau gerbang pengujian mana yang akan dijalankan oleh build pada revisi yang disematkan sebelum memulainya:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (meneruskan `--test-scope <digest>` yang dikembalikan akan mengikat build ke pilihan yang persis sama tersebut; perhatikan bahwa shallow clone tanpa riwayat `--test-base` tidak dapat membuktikan himpunan yang terdampak). Proyek yang mengimplementasikan gerbang selektif mengekspos `scripts/gates.mjs --only=...`. Stack yang mengimpor artifak produsen juga dapat memberlakukan `release.requiredProducerGates` di `StackReleaseRequirements`.
- **Build penerbit dan bundel registri offline:** delegasikan pembuatan rilis ke node penerbit yang terdaftar dengan `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (atau periksa rencana build dengan `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Untuk build penerbit Linux x64 tanpa akses registri langsung, sediakan mirror offline yang terverifikasi melalui `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifikasi subpohon web offline dan `sourceStamp` native:**
  `inspectReleaseArtifact` memverifikasi baik `subtree: { directory, manifestSha256, artifactSha256 }`
  untuk build web statis maupun `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) untuk artifak native.
- **Adopsi SDK yang di-vendor dan persiapan rollback:** vendor revisi Omnitron yang bersih dengan `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  dan adopsi melalui `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Sebelum mengalihkan stack konsumen ke rilis SDK registri baru, siapkan snapshot rollback-nya dengan `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Kumpulan aset statis imutabel {#immutable-static-asset-pools}

Untuk mencegah `ChunkLoadError` saat pengguna membiarkan tab tetap terbuka lintas deployment frontend, pertahankan aset ber-hash sebelumnya di kumpulan aset imutabel host pada
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Setiap permintaan mendeklarasikan pemilik `(project, stack, app)` dan manifes SHA-256 direktori lengkap. Publikasi menolak tabrakan URL dengan byte yang berbeda, mencatat manifes tertunda yang tahan lama untuk pemulihan crash, dan menyajikan respons `404` asli dengan `Cache-Control: no-store` untuk aset yang tidak ada (tidak pernah fallback HTML SPA). Skrip deployment sisi server dapat menggunakan `RemoteDeployer.carryPreviousBuildForward` (terlingkup pemilik), `immutableAssetsRoot(owner)`, dan `publishLocalAssets` dari `@omnitron-dev/omnitron/operations`.

### Siapkan gateway selagi situs lama melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta penyiapan selama pengiriman Files **pertama**.
Dari checkout pengontrol yang sudah dibangun dengan kebijakan aplikasi yang telah ditinjau, berhenti pada tahap persiapan untuk memeriksa hasilnya sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Persiapan memverifikasi pohon kandidat sementara situs asli tetap aktif.
Persiapan yang ada tetap mempertahankan input aslinya. Saat aktivasi, transisi `preserve` memeriksa infrastruktur yang berjalan serta pohon sumber dan target yang telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang sudah ada, kedua peer harus mendukung `--stage-gateway-lua`. Sertakan flag tersebut bersama `--stage-direct-gateway` pada persiapan pertama. Hanya satu file reguler `lua/<name>.lua` dengan mode `0644` yang boleh berubah di dalam pohon yang di-mount. Direktori tersebut harus tetap di-mount sebagai read-only di dalam kontainer gateway yang sama.

Selama penghentian yang dipertahankan, penerima memverifikasi byte yang di-mount, menguji konfigurasi, dan mengizinkan satu kali muat ulang setelah validasi. Penerima harus mengamati worker pengganti yang stabil di bawah master yang sama. Jika balasan hilang atau worker menyimpang, pertahankan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi operasi tersebut sebelum melakukan tindakan lain. Jangan ulangi muat ulang.

Jika unggahan gateway langsung ditolak sebelum publikasi, CLI penerima keluar dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa mengubah pemilih aktif atau aplikasi yang berjalan. Baik pengontrol maupun CLI penerima dapat meninjau satu kali percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hilangkan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec memulihkan input penyiapan asli dari jurnal persiapan. Peninjauan memverifikasi permintaan asli, kedua pohon aplikasi yang terinstal pada penerima, pemilih aktif, dan bukti penolakan (protokol 1 memeriksa satu unggahan yang ditolak dan tidak tersentuh agar cocok dengan ukuran arsip dan SHA-256; protokol 2 memverifikasi segel penolakan bertipe). Percobaan ulang hanya menyiapkan pohon statis tanpa menginstal ulang aplikasi, mengalihkan pemilih, atau memuat ulang gateway.

Untuk stack pohon kerja lokal dengan kontainer yang dipertahankan, lihat [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) untuk meninjau dan mengesahkan satu perubahan lokal `lua/*.lua` terhadap commit Git dan file yang di-mount secara langsung. Setelah cold boot pada stack lokal yang dinonaktifkan tanpa monitor infrastruktur aktif, tinjau terlebih dahulu kontainer yang dipertahankan dengan `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (yang menandai `coldGateway: true` dan memerlukan `--review <digest>` eksplisit untuk mencatat `retainedGatewaySha256`), lalu jalankan `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Mengonfirmasi cold gateway membuat aplikasi tetap berhenti (`savedStart: null`, `launch: "separate-review-required"`) dan tidak mengotorisasi peluncuran, pembaruan SDK, pencadangan, atau migrasi basis data.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik imutabel. Pilih satu ID node atau `--local` dan berikan `--request` dengan pemilik serta inventaris sumber yang disematkan. Tanda terima melaporkan file yang ditambahkan dan yang digunakan ulang. Ini dapat menjaga chunk ber-hash lama tetap tersedia bagi peramban di seluruh peralihan.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun layanan terdaftar dengan deskriptor arsip privat `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum publikasi:
`omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terinstal dan bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan direktori kunci privat, `omnitron fleet receive-static` mengalirkan dan memvalidasi arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan secara read-only, `omnitron fleet select-static` memeriksa atau mengalihkan pemilih langsung, dan `omnitron fleet gateway-operation` menangani publikasi yang disetujui. Jalankan alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat [panduan peningkatan host](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md).

Untuk migrasi PostgreSQL aditif yang memerlukan penyiapan rilis pengembalian ber-SDK sama yang kompatibel (`xec recovery-handlers`), memverifikasi program migrasi registri historis (`reviewRegistryCliRelease`), dan mengoordinasikan pemilik data PostgreSQL yang terdaftar (`xec migrate-release`), lihat [Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

### Verifikasi startup daemon berikutnya {#verify-daemon-startup}

Sebelum peningkatan daemon terkendali, Omnitron membandingkan inventaris yang dilayani dengan konfigurasi yang akan dimuat oleh daemon baru dari disk. Aplikasi yang hilang atau jalur rilis yang usang menggagalkan preflight sebelum menghentikan daemon. Eksekutabel Node aktual milik daemon yang di-fork ditangkap dan digunakan ulang untuk mulai ulang terkendali, tanpa mengubah tautan Node global host. Peningkatan systemd mempertahankan pengikatan runtime unit yang ditangkap. Pemeriksaan kesehatan khusus aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime menggunakan Node 22.23.4 secara default. Runtime yang ada tidak diganti secara global oleh suatu deployment. Periksa kompatibilitas mesin aplikasi dan gunakan konfigurasi runtime atau supervisor yang terlingkup secara eksplisit saat meningkatkan host yang menjalankan perangkat lunak lain.
