---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artefak, lakukan atestasi pada stack, dan pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "833598c43be96c95"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan proses pembangunan artefak dari proses deployment-nya. Sebuah rilis mencatat **commit proyek** dan **commit Omnitron** yang digunakan untuk membangun aplikasinya. Proses build berjalan di dalam clone yang bersih dan menyimpan gate, artefak, serta manifesnya.

## Pengembangan SDK lokal dan deployment registri {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registri](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan hak pembaca terpisah kepada build runner. Verifikasi bahwa versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang tepat di katalog pnpm Anda beserta lockfile registri yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan hook pnpm kecil untuk repositori konsumen. Commit hook tersebut beserta lockfile yang telah diperbarui. Hentikan aplikasi working-tree sebelum mengganti dependensi yang terpasang. Dari workspace konsumen:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah ini membangun paket yang dipilih dan memverifikasi resolusi fisiknya di seluruh importer workspace. Profil privat di bawah `.omnitron/dev-sdk` menyediakan override lokal dan pnpm lock untuk instalasi normal, perintah pengujian, dan IDE. Biarkan perintah tetap berjalan saat mengedit platform. Perintah tersebut memantau perubahan sumber, menunggu build yang berhasil, lalu menyegarkan aplikasi daring yang terdampak yang kebijakan watch-nya diaktifkan pada stack lokal bernama tersebut. Frontend Vite dapat menyajikan modul hasil build dari paket yang dipilih melalui jalur HMR normalnya. Hilangkan `--stack` untuk mengelola pemuatan ulang aplikasi sendiri. Gunakan `--no-watch` untuk memasang profil secara terpisah. Lanjutkan dengan `omnitron sdk dev --stack dev`. Pilihan yang disimpan tetap bertahan, tetapi watcher adalah proses latar depan: proses ini berhenti saat perintah tersebut keluar.

Mengubah pilihan terlebih dahulu menyimpan instalasi dependensi dan output build saat ini di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari cadangan basis data aplikasi: salinan ini memungkinkan `sdk recover` memulihkan byte SDK sebelumnya yang persis sama tanpa build ulang atau resolusi dependensi lagi. Letakkan cache pada volume pengembangan dengan ruang yang cukup untuk jumlah byte tersimpan yang dilaporkan. Build ulang one-shot eksplisit atau mulai ulang yang ditinjau juga menyimpan salinan pemulihan ketika pilihan sudah aktif. Hit cache Turbo tetap dapat menggantikan file di direktori output.

Sejak Omnitron 0.4.13, setiap baris progres SDK menyebutkan fase berikutnya dan memberikan durasi fase yang telah selesai beserta total waktu yang berlalu. Inventaris mengukur file yang dipilih. Retensi menyalin file tersebut dan memeriksa salinannya. Verifikasi memeriksa ulang file asli dan menyimpan bukti pemulihan. Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan file, pemeriksaan input, dan penyalinan independen berjalan dengan konkurensi terbatas. Bukti mencatat konten, mode, dan tautan simbolik dalam urutan deterministik. Jika penyalinan gagal, semua penulis aktif selesai sebelum direktori staging privat dihapus. Pemulihan menolak suntingan eksternal atau penulisan terputus yang kepemilikannya tidak dapat dipastikan. Hentikan konsumen sumber sebelum pemulihan; timeout bukanlah bukti bahwa penulis lama telah berhenti.

Untuk stack working-tree yang dihentikan secara sengaja, pertama-tama pastikan bahwa penghentian terakhirnya mempertahankan infrastruktur. Dapatkan tinjauan mulai ulang yang baru pada status terhenti tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu kali mulai untuk penghentian tersebut. Generasi aplikasi terkonfirmasi pertama menetapkan tanda terima SDK. Jika balasan hilang, periksa status yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola HMR-nya sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk satu kali mulai yang ditinjau.

`omnitron --json sdk status` melaporkan asal aktif dan jumlah impor terverifikasi. Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada terhadap generasi pemilik saat ini.
Setelah menghentikan aplikasi yang menggunakan SDK pengembangan, pilih perintah yang sesuai dengan distribusi di lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi terpasang dan SHA-512 cocok dengan lockfile registri yang dibekukan. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, file paket terpasang, dan dependensi framework transitif cocok. |

Atur `omnitron.release.frameworkInput` di manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut bagi build rilis. Untuk rilis vendored, berikan revisi framework lengkap dengan `--omni-commit` dan repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum memasang proyek. Gunakan `omnitron sdk recover` jika pergantian distribusi terputus.

## Membangun ulang artefak {#rebuilding-an-artifact}

Build bertarget me-resolve nama stack yang sama dengan daemon. Builder membaca `omnitron.stacks.json` dari direktori terdaftar di checkout bersih, lalu menerapkan deklarasi dari file ekosistem dengan prioritas pada tabrakan nama. Pemilihan artefak, program migrasi basis data, dan file statis gateway menggunakan peta yang telah di-resolve tersebut. File stack yang tidak valid menghentikan build.

Daftarkan direktori yang berisi konfigurasi ekosistem. Builder meng-clone seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini dari jalur terdaftarnya. Dimulai dari sana, builder mencari `pnpm-lock.yaml` terdekat yang telah di-commit hingga ke root repositori. Direktori lockfile tersebut memiliki kendali atas instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang dapat berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di `project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi bootstrap. Selama pengemasan, builder me-resolve titik masuk publiknya di dalam graf aplikasi yang terpasang. Dependensi Titan yang hanya disediakan oleh workspace induk akan menggagalkan pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang telah di-check-in serta manajer paket yang disematkan. Stempel waktu build dalam paket framework yang bersih adalah waktu commit; catatan rilis mencatat kapan build benar-benar berjalan. Ekspor sumber tanpa metadata Git dapat memberikan `SOURCE_DATE_EPOCH` dalam detik Unix bulat untuk stempel build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan dikemas secara independen serta memverifikasi bahwa mengubah isi file atau izin eksekusi akan mengubah hash.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut tidak dengan sendirinya mengidentifikasi proses yang sedang berjalan, atau membuktikan bahwa dependensi native yang dibangun untuk macOS akan berjalan di Linux. Gunakan tanda terima peluncuran dan runtime tujuan saat memeriksa stack.

### Pilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artefak, dan pemangkasan menggunakan `OMNITRON_RELEASES_DIR` yang sama. Tanpanya, rilis berada di `$OMNITRON_HOME/releases` (bawaan: `~/.omnitron/releases`). Atur variabel ini di lingkungan baik controller maupun CLI untuk menempatkan checkout sumber, dependensi build terpasang, log, dan artefak pada disk khusus.

Buat direktori pada disk build yang terpasang terlebih dahulu. Misalnya:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus bersifat absolut dan sudah ada. Disk yang tidak tersedia menggagalkan operasi; Omnitron tidak membuat jalur mount pengganti atau kembali ke disk sistem. Output build sementara menggunakan direktori privat unik di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows). Setiap proses anak menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan pembatalan akan menghapusnya. Penghentian paksa proses build dapat meninggalkan data sementara. Jaga agar root sementara tetap pendek saat pengujian membuat soket Unix. `--keep-source` mempertahankan checkout sumber, tetapi bukan file sementara.

Pemilihan penyimpanan merupakan tanggung jawab host. Penimpaan lingkungan per-build tidak dapat mengubah jalur ini. Mengubah direktori tidak memigrasikan katalog yang sudah ada: pertahankan artefak dan registrasinya, serta koordinasikan pemindahan apa pun dengan build dan deployment yang sedang aktif. Controller yang sedang berjalan harus menerima pengaturan yang sama melalui aktivasi normal yang ditinjau.

### Kualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Pasang dependensi di setiap checkout menggunakan target Node dan versi pnpm yang disematkan oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke seluruh `node_modules` milik checkout lain juga menggunakan kembali status workspace dan tautan checkout tersebut; lockfile yang cocok saja tidak menjadikannya instalasi checkout ini. Sebaliknya, bagikan [content-addressable store](https://pnpm.io/symlinked-node-modules-structure) milik manajer paket. Pada checkout baru, jalankan pemeriksaan yang dideklarasikan proyek secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi ketika store sudah berisi setiap paket yang diperlukan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan lockfile, pemeriksaan integritas arsip, dan skrip build yang diizinkan tetap utuh. Menjalankan biner pengujian yang mendasarinya secara langsung dapat membantu mendiagnosis kegagalan, tetapi tidak membuktikan bahwa titik masuk manajer paket normal lolos. Dependensi native harus cocok dengan Node, sistem operasi, dan arsitektur yang dipilih.

Pemeriksaan working-copy mencakup file yang ada selama proses tersebut. Untuk rilis, commit sumber yang dimaksud dan gunakan builder yang ada. Builder membuat clone baru, memasang dari lockfile yang dibekukan, dan mencatat gate serta artefak yang dideklarasikan. Untuk arsip framework vendored, berikan revisi sumber lengkap dan repositori lokal yang memuatnya; builder mereproduksi dan memverifikasi byte-nya. Reproduksi mengeksekusi `pnpm run build` yang dideklarasikan framework, termasuk langkah pembuatan/deklarasi tambahan apa pun, dengan pembacaan cache Turbo dinonaktifkan. Langkah ini tidak menggantinya dengan daftar tugas parsial. Hasilnya harus cocok dengan SHA-512 setiap arsip yang di-commit sebelum instalasi aplikasi atau gate dijalankan.
Repositori Git lokal merupakan sumber yang didukung dan tidak memerlukan push.

Build paket SDK saat ini me-resolve compiler dari lockfile workspace. Untuk SDK historis, simpan alat build yang diperlukan oleh revisi tersebut di `PATH` milik builder terisolasi. Jika skrip build-nya memanggil `npx`, sertakan npm CLI yang dibundel dengan distribusi Node.js yang disematkan. Jalankan build paket yang dideklarasikan dalam image yang sama, dengan `PATH` dan kebijakan jaringan yang sama, sebelum mengkualifikasi rilis penuh. Tanda terima untuk build penuh mengidentifikasi artefak yang dihasilkan.

Direktori controller terisolasi menjaga agar registrasi kualifikasi dan output terpisah dari registri controller yang sedang berjalan. Buat direktori baru untuk percobaan tersebut, biarkan daemon-nya tetap berhenti, dan gunakan direktori yang sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat bersarang di dalam monorepo. Deklarasikan gate melalui `omnitron.release.gates` di `package.json` workspace atau `scripts/gates.mjs` yang ada, jangan pernah keduanya. Tanpa keduanya, manifes mencatat `not-run`; artefak bukanlah bukti bahwa pengujian lolos. `OMNITRON_HOME` mengisolasi status controller, bukan basis data pengujian, port aplikasi, atau layanan eksternal. Konfigurasikan hal-hal tersebut secara terpisah untuk pemeriksaan proyek.

### Pertahankan semantik resolusi manajer paket {#keep-package-manager-resolution-semantics}

Rilis yang telah diperiksa mempertahankan graf dependensi produksi yang terpasang dari
lockfile bekunya. Penggunaan ulang build melakukan hashing terhadap aturan override pnpm
yang berlaku, urutannya, serta isi arsip override lokal. Oleh karena itu, file dengan
kualifikasi versi, alias, pemilih khusus induk (parent-specific selector), dan penghapusan
dependensi turut membentuk identitas build yang sama tanpa dikonversi menjadi aturan
manajer paket lain. Mengubah byte arsip pada jalur yang sama akan membatalkan kelayakan
penggunaan ulang; sementara checkout yang identik pada jalur sementara lain tidak
membatalkannya. Arsip override lokal harus tetap berada di dalam workspace yang dipilih
dan mempertahankan byte-nya yang telah terverifikasi.

Bundel sumber yang dapat dipasang melalui npm merupakan keluaran yang berbeda. Bentuk
override yang didukungnya lebih sempit. Secara khusus, `parent>child` pada pnpm hanya
menargetkan turunan langsung, sedangkan override bersarang pada npm juga memengaruhi
turunan yang lebih dalam. Omnitron menolak konversi yang tidak didukung alih-alih
memperluas dampaknya. Arsip lokal dengan kualifikasi versi juga memerlukan jalur rilis
yang telah diperiksa:

```bash
omnitron release build <project>
```

Langkah ini mengemas graf terpasang yang telah terverifikasi untuk target yang dipilih.
Hal ini tidak melonggarkan pemeriksaan admisi sumber, lockfile, arsip, maupun runtime.
Lihat [semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
bawaan dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi jejak asal (provenance) build publik di CLI, Console, dan
manifes yang diekspor. Gunakan Git credential helper atau SSH agent untuk autentikasi.
Build rilis menolak URL remote yang mengandung informasi pengguna HTTP, kata sandi,
parameter kueri, atau fragmen sebelum melakukan kloning atau mencatat alamat tersebut.
Nama pengguna SSH biasa dan jalur repositori lokal tetap didukung.

Manifes yang sudah ada namun tidak aman atau tidak valid formatnya akan dilaporkan sebagai
**invalid manifest**, disertai alasan penolakan yang aman; manifes tersebut tidak
ditampilkan sebagai build yang belum selesai. Katalog menahan metadata mentahnya,
termasuk manifes produsen yang tertanam. Pemeriksaan admisi memvalidasi identitas yang
sama tanpa mengubah byte yang telah dipasangkan. Pulihkan manifes asli yang terverifikasi
atau buat rilis baru dengan remote bebas kredensial; menyunting manifes yang sudah
dipilih akan membatalkan digest-nya.

### Operasi proyek yang independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau melalui **Releases → Build** di Console. Keduanya mengirimkan permintaan ke layanan Netron yang sama. ID tugas (job ID) yang dikembalikan mengidentifikasi pekerjaan tersebut di seluruh klien. Menutup klien tetap membiarkan tugas berjalan di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terpasang, slot build, dan dukungan publikasi. Dialog build di Console membaca kapabilitas yang sama dan menghormati controller versi lama yang hanya memiliki satu builder eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan. Pengiriman duplikat akan ditolak dengan mengembalikan ID tugas yang sudah ada. Gunakan ID tersebut untuk memantau atau membatalkan tugas. Secara default, controller menjalankan hingga dua build secara bersamaan, atau satu build pada builder dengan CPU tunggal. Atur `releaseBuildConcurrency` pada konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan tugas yang berada dalam antrean akan menghapusnya sebelum instalasi atau eksekusi dimulai. Setiap tugas yang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya masing-masing.

Tugas yang berada dalam antrean maupun yang sedang berjalan muncul di tampilan **Releases** milik proyek. Workspace global menampilkan tugas aktif di seluruh proyek. Operator dapat membatalkan satu tugas. Viewer dapat memeriksa progresnya. Override lingkungan (environment) memerlukan akses administrator. Riwayat tugas menyimpan nama variabel lingkungan dan menghilangkan nilainya. Setelah controller dimulai ulang, manifes akhir akan memulihkan hasilnya. Tugas yang belum selesai diidentifikasi sebagai terhenti (interrupted) dan tersedia untuk diperiksa. Gunakan pengiriman baru untuk mencobanya kembali.

#### Deploy rilis yang telah terkualifikasi {#deploy-a-qualified-release}

Lakukan build pada mesin yang sesuai dengan target eksekusi, termasuk executable Node, ABI, dan libc. Titik masuk latar depan `release build` mendukung builder CI terisolasi tanpa controller yang aktif. Penyimpanan rilis bersama yang kompatibel dengan S3 dan telah dikonfigurasi membawa rilis terkualifikasi antara builder dan controller. Indeks dipublikasikan setelah seluruh byte tiba. Penulis (writer) saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan S3 PUT bersyarat. Penerbit bersamaan dengan build yang berbeda di bawah ID yang sama tidak dapat menimpa payload yang menang. Pengukuran bersamaan dari build yang sama digabungkan (merge) terhadap indeks saat ini. Pembaca (reader) memverifikasi setiap payload dan manifes sebelum memasang rilis.

Tingkatkan versi controller yang menerbitkan atau menarik data dari penyimpanan bersama sebelum mengaktifkan penulisan format 2. Pembaca saat ini juga menerima format 1. Indeks lama yang tidak berubah tetap berada dalam format 1. Memperbarui isinya atau menjalankan perbaikan akan menerbitkan snapshot format 2 yang telah terverifikasi. Aplikasi yang sudah terpasang menggunakan pilihan lokalnya. Endpoint S3 harus mendukung PUT bersyarat dan ETag yang kuat (strong ETag).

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

**Releases → Build a release** menawarkan opsi **Publish verified build to shared store** ketika controller mengiklankan tujuan penyimpanan yang telah dikonfigurasi. Kedua klien mengirimkan tugas yang sama. Publikasi dimulai setelah seluruh gerbang pemeriksaan lulus dan artefak yang diminta selesai dibangun. Tanda terima akhir menyertakan SHA-256 indeks. Jika controller kehilangan balasan, periksa tugas tersebut dan gunakan `release push <id>` untuk merekonsiliasi build yang telah selesai. Builder terisolasi tetap dapat menjalankan build latar depan dan memublikasikan direktorinya yang telah diperiksa dengan `release push` dari mesin yang telah dikonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan dari katalog atau ID rilis yang tepat. Pemeriksaan awal bersifat hanya-baca (read-only). **Fetch and verify** mentransfer rilis yang belum ada ke dalam katalog controller dan mengulang pemeriksaan admisi target. Tahap persiapan juga menyiapkan arsip terpasang untuk stack lokal. Operator pada stack yang berbeda yang meminta rilis hilang yang sama akan berbagi unduhan. Direktori lokal yang tidak lengkap tetap dipertahankan untuk keperluan investigasi. Perintah eksplisit `stack start --release` dapat mengambil rilis langsung dari penyimpanan yang dikonfigurasi. Pelanjutan otomatis menggunakan pilihan yang sudah terpasang.

Selama proses start, CLI interaktif dan Console menampilkan perubahan observasi node dan aplikasi untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack selagi eksekusi terus berlangsung. Transfer yang selesai atau feed progres yang tidak tersedia tidak menandakan proses start telah tuntas. Setelah deployment, periksa tanda terima peluncuran (launch receipt) dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi admisi dan start yang sama. Periksa kompatibilitas basis data dan simpan titik pemulihan khusus stack ketika migrasi mengubah data yang persisten.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node yang terpisah (disjoint), proyek dapat melakukan deploy secara independen. Deployment imutabel menunggu hingga lima menit untuk penulis yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 pada deklarasi stack. Nilai nol langsung melaporkan terjadinya kontensi. `stack progress` dan tampilan deployment Console menampilkan node yang sedang ditempati beserta stack yang menahannya. Node lain yang telah diperoleh akan dilepaskan selama menunggu. Pemeriksaan admisi baru mendahului mutasi pertama setelah kontensi. Perintah jarak jauh yang belum terselesaikan memerlukan pemeriksaan. Seluruh node target harus dapat dijangkau untuk memperoleh lease-nya bagi deployment imutabel.

Desain control-plane menjelaskan batasan kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multiproyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa asal-usul migrasi {#inspect-migration-provenance}

Artefak aplikasi mencatat paket Git pemiliknya di
`artifacts[].packageSource`. Peta `migrations` mengidentifikasi file migrasi
yang dilacak; `migrationPrograms` mengidentifikasi modul entri yang dideklarasikan
secara eksplisit, termasuk registri yang nama filenya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat jalur sumber, blob Git, dan SHA-256,
ditambah jalur hasil kompilasi dan SHA-256 dari closure terkemas yang sebenarnya.
Builder menggunakan kepemilikan basis data dan override stack yang sama dengan
deployment. Dengan `--for <stack>`, builder mencatat deklarasi stack tersebut.
Tanpa stack yang dipilih, builder menggabungkan stack yang dikonfigurasi dan
menolak binding yang saling bertentangan. Builder memverifikasi file fisik dan
byte sumber yang telah di-commit tanpa mengeksekusi kode aplikasi maupun migrasi.

Asal-usul program (program provenance) tidak membuktikan migrasi mana yang telah
berjalan di dalam basis data, dan tidak pula menginventarisasi setiap file sumber
yang diimpor. Registri dapat berubah ketika menambahkan migrasi; sidik jarinya
terpisah dari peta file migrasi yang bersifat imutabel. Runner Kysera bersama tetap
bertanggung jawab membandingkan isi migrasi yang telah diterapkan dengan riwayat
basis data. Aplikasi yang diimpor mempertahankan catatan dari produsennya. Catatan
yang hilang pada artefak yang lebih lama berarti **tidak diketahui**, dan peta
file migrasi yang kosong tidak membuktikan tidak adanya program migrasi.

### Periksa arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik masuk publik `@omnitron-dev/omnitron/release-archive` saat
perkakas perlu memeriksa modul terkompilasi, biner bawaan (native binary), atau
aset statis secara luring:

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
terpisah dari penyimpanan yang diperiksa. Hasilnya mencakup artefak konsumen,
produsen dan target aslinya, closure yang telah terverifikasi, serta ukuran dan
SHA-256 dari setiap file yang diminta. Penyimpanan default dapat ditimpa dengan
`releasesRoot`.

Inspeksi menggunakan kembali pemuatan rilis, ekstraksi terbatas (bounded extraction),
dan verifikasi closure secara menyeluruh. Inspeksi menerima target yang berbeda dari
mesin pemeriksa dan tidak pernah mengimpor kode aplikasi, menjalankan owner, maupun
mencatat instalasi. File yang diminta harus berupa anggota fisik reguler. Hashing
dilakukan secara streaming; `includeContents` memungkinkan penyertaan isi file
dengan batas maksimal 4 MiB per file dan 16 MiB per permintaan. File yang diminta
maksimal berjumlah 64 file, di luar entri peluncuran. Salinan sementara (scratch)
privat akan dihapus baik saat berhasil maupun gagal. Batas sumber daya pemverifikasi
pohon penuh (full-tree verifier) yang ada tetap berlaku.

Hal ini membuktikan integritas terhadap manifes tepercaya, bukan izin deployment,
kelulusan gerbang rilis, perilaku aplikasi, atau keamanan migrasi. Arsip lama tanpa
catatan peluncuran terkompilasi, closure, atau target akan ditolak. Pemuat bersama
(shared loader) memverifikasi seluruh arsip dalam rilis yang dipilih, sehingga
artefak pendamping (sibling artifact) yang hilang atau rusak juga akan menggagalkan
inspeksi.

### Cocokkan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang diperiksa berisi kode terkompilasi, dependensi produksi,
paket opsional yang terpasang, dan peer yang telah diresolusi. Bangun arsip tersebut dengan sistem operasi,
arsitektur, biner Node, dan libc target. `omnitron release show <release>` dan
**Releases → Built with** menampilkan target tersebut. Manifes lama menampilkan *Target not
recorded*. Output JSON juga menyertakan digest eksekutabel Node.

Aplikasi memiliki SDK lengkap dan adaptor bootstrap-nya sendiri. Instalasi lokal dan jarak jauh
mempertahankan graf dependensi terarsip yang sama: byte paket, peer,
dependensi opsional, dan identitas modul tetap sama seperti yang diterima oleh build.
Owner yang diperbarui secara independen menyediakan supervisi proses dan eksekutabel Node yang tepat;
ia tidak menggantikan paket Titan atau Omnitron milik aplikasi.
Commit SDK aplikasi dan commit owner merupakan identitas yang terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi closure yang sama.
Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri peluncuran terkompilasi,
graf paket privat, payload lengkap, target, serta opsi Node yang diizinkan. Pengiriman yang diperiksa
berjalan secara offline, tanpa menginstal dependensi atau mengikat ulang graf.
Ketidakcocokan akan menolak operasi beserta penyebabnya; bangun ulang untuk target yang diperlukan
atau perbaiki input yang dideklarasikan alih-alih memodifikasi arsip yang sudah terpasang.

Admisi jarak jauh dan pengiriman yang diperiksa menggunakan probe owner native terautentikasi yang sama.
Probe ini memverifikasi supervisor terdaftar, proses aktif, runtime tersegel, dan
protokol eksekusi residen Netron privat 1. Probe mengukur target menggunakan
eksekutabel Node aktual milik owner, secara independen dari controller dan shell login SSH.
Admisi membandingkan platform, arsitektur, versi Node, ABI native,
SHA-256 eksekutabel, dan libc terhadap produsen setiap artefak. Commit framework yang cocok
tidak dapat menggantikan bukti ini; commit framework yang berbeda tetap valid.

Backend penerima menyediakan ekstraktor dari runtime teratestasi miliknya;
owner menyediakan pengikatan eksekusi. ID owner, PID, dan epoch controller
diperiksa sebelum pengiriman, pendaftaran, dan mulai.
Protokol yang tidak dikenal, daemon yang terkopel, atau grant yang berubah akan menolak operasi.
Pemeriksaan ini mempertahankan persyaratan peran dan recipient-fencing yang ada;
ini bukan transaksi lintas node. Owner yang lebih lama dapat menjalankan SDK kompatibel
milik aplikasinya sendiri tanpa mengklaim kapabilitas tanda terima peluncuran yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus cocok dengan
nilai yang tercatat di dalam arsip. Path modul, loader, dan preload tambahan tidak dapat
diatestasi. Setelah dimulai, owner memverifikasi titik masuk aplikasi, runtime, dan
pohon berkas yang terpasang. Tanda terima peluncuran memungkinkan CLI dan Console membedakan riwayat
pengiriman dari rilis yang benar-benar sedang dijalankan oleh sebuah proses.

### Tafsirkan start jarak jauh setelah balasan hilang {#remote-start-evidence}

Koneksi yang terputus menyisakan dua pertanyaan terpisah. Apakah node penerima sudah memulai aplikasi? Dapatkah controller mengonfirmasi rilis mana yang sedang berjalan? Periksa tanda terima peluncuran penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi start.

Controller dapat membaca diagnostik tercakup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang masih tertunda, timeout, koneksi daemon yang terputus, dan konfigurasi yang berubah. Start parsial dapat menyertakan jumlah aplikasi yang online. Output CLI mentah tetap berada di node penerima.

Provisioning dapat menunggu hingga dua menit apabila satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Proses ini memeriksa identitas kontainer yang sama dan hasil provisioning lengkap sebelum instalasi aplikasi.

### Sematkan stack lokal {#pin-a-local-stack}

Stack lokal dapat memisahkan kode aplikasinya dari checkout pengembang.
Rilis yang dipilih mengidentifikasi arsip dan manifes yang digunakan untuk start di masa mendatang.
Konfigurasi proyek yang terdaftar tetap menyediakan direktori kerja,
lingkungan, lokasi data, dan infrastrukturnya. Stack yang belum pernah memilih
rilis akan tetap dimulai dari working tree-nya.

Admisi membandingkan input sumber konfigurasi dengan commit rilis.
Impor relatif dapat menjangkau konfigurasi saudara atau berkas bersama di mana saja dalam
repositori yang sama; berkas tersebut dan direktori konfigurasi yang disertakan ikut
dalam pemeriksaan. Tautan simbolik yang digunakan dan target yang diresolusinya sama-sama berpartisipasi:
mengubah tautan saja tidak dapat secara diam-diam memilih konfigurasi lain dengan byte saat ini yang identik.
Setiap tautan yang digunakan harus dilacak, termasuk tautan dalam path direktori;
target yang diresolusinya harus tetap berada di dalam repositori yang sama dan tidak boleh berupa input
sumber yang diabaikan. Aturan yang sama berlaku untuk tautan yang digunakan oleh berkas konfigurasi yang disertakan.
Tautan yang tidak dilacak atau keluar dari repositori, target yang diabaikan, kode terimpor di luar repositori,
dan sumber di dalam submodul Git tanpa pengikatan terverifikasinya sendiri akan menolak admisi.

Kesalahan inventaris input menghentikan persiapan; kesalahan ini tidak secara diam-diam mengurangi himpunan
berkas yang diperiksa. Berkas runtime biasa yang diabaikan, seperti secret lokal mesin yang dibaca
secara eksplisit oleh konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi
terhadap commit rilis. Pengecualian ini tidak membuat kode terimpor yang diabaikan atau
target terabaikan dari symlink yang digunakan menjadi dapat diterima. Tanda terima sumber tidak mengatestasi setiap
berkas atau layanan eksternal yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi
   memerlukan entri terpaket dan graf dependensi produksi yang lengkap. Aplikasi bootstrap
   harus meresolusi adaptor Titan dan Omnitron miliknya sendiri yang kompatibel. Secara default
   bootstrap yang dikemas adalah `dist/bootstrap.js`. Atur `releaseEntry` milik aplikasi
   untuk memilih berkas JavaScript terkompilasi yang berbeda di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`.
   Persiapan memverifikasi arsip dan menyiapkannya di direktori privat.
   Proses ini dapat berjalan saat stack melayani trafik. Persiapan yang berhasil dapat
   melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`. Berkas-berkas
   sudah siap, tetapi aplikasi yang aktif masih menggunakan kode sebelumnya.
   Untuk stack lokal dengan owner independen, `declarations: "refresh-required"`
   berarti controller memerlukan deklarasi dari kandidat spesifik ini sebelum
   dapat meninjau preservasi. Administrator menjalankan
   `omnitron topology refresh <project> <stack> --release <release>` saat
   deployment saat ini melayani. Periksa setiap kegagalan penangkapan per aplikasi.
   Periksa admisi lagi dan jalankan `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` untuk meninjau sumber daya aktual sebelum
   menjadwalkan penghentian. Penempatan yang memerlukan penghentian tetap melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>`
   dan sepakati jendela pemeliharaan aplikasi. Untuk menjaga basis data dan kontainer
   stack lainnya tetap berjalan, tinjau
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu
   eksekusi mode yang sama dengan `--review <digest>`. Tindakan ini menghentikan aplikasi,
   menonaktifkan pemulihan otomatis, serta mempertahankan kepemilikan infrastruktur dan
   rilis yang dipilih. Konfirmasikan setiap tanda terima penghentian sebelum melanjutkan. Hilangkan
   `--keep-infrastructure` hanya apabila rencana yang ditinjau mencakup penghapusan kontainer.
   Simpan rilis atau working tree sebelumnya agar tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`. Verifikasi
   kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Start berikutnya yang biasa,
   termasuk pemulihan controller, akan memilih manifes yang sama. Muat ulang proyek
   mempertahankan entri rilis fisiknya.

Controller menyimpan ID yang dipilih dan SHA-256 manifes di SQLite. Owner
menjaga aplikasi tetap terisolasi (fenced) selama definisinya berubah. Jika owner kehilangan
acknowledgement selama pergantian, periksa stack sebelum mengeluarkan start
eksplisit untuk menyelesaikan operasi. Isi rilis yang berubah atau hilang akan memblokir peluncuran.

Sebelum menguji pemulihan crash controller, periksa apakah
`execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan atau
memulai aplikasi akan membatalkan validitas sertifikat sebelumnya. Crash sebelum
sertifikat berikutnya membuat owner residen tetap melayani aplikasinya dan
supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah backend crash](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, konfirmasikan bahwa aplikasi yang terdampak telah berhenti dan jalankan perintah
start yang sama dengan ID rilis sebelumnya. Jika sumber asalnya adalah
working tree, gunakan `omnitron stack start <project> <stack> --working-tree`.
Pilihan ini memengaruhi restart berikutnya. Migrasi basis data, penulisan eksternal, dan
event yang masuk selama waktu henti memerlukan rencana kompatibilitas dan pemulihan
tersendiri. Rollback kode tidak memulihkan data tersebut.

Penyematan lokal memerlukan owner eksekusi independen yang terhubung di macOS atau Linux
dan digest eksekutabel Node yang dicatat saat waktu build. Alokasi yang dimiliki oleh controller lain
mengambil rilisnya dari controller tersebut. Gateway lokal yang melayani direktori statis
working-tree yang dapat berubah tidak dapat menggunakan pemilihan rilis ini. Aplikasi
yang bergantung pada skrip atau symlink di luar arsip harus mengemas dependensi tersebut
sebelum dapat disematkan.

### Mengubah aplikasi pada stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan startup eksplisit yang sama ketika stack lokal menambah atau menghapus aplikasi. Stack pengembangan yang tidak di-pin menggunakan kontrak owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengumumkan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan admisi rilis di Console menampilkan registrasi yang dipertahankan mana saja yang akan dipensiunkan. Owner yang lebih lama melaporkan pemutakhiran owner yang diperlukan sebelum rilis yang dipilih berubah.

1. Simpan konfigurasi sebelumnya, rilis, dan rencana pemulihan data. Siapkan konfigurasi dan rilis baru, termasuk arsip producer yang lengkap untuk setiap aplikasi yang diimpor. Hash skrip worker bersama saja tidak mem-pin SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris yang dipertahankan mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` ketika basis data dan kontainer lainnya harus tetap berjalan.
3. Jalankan rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara tepat, membuang pemantauan sumber yang usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar graf target. Kemudian owner mengizinkan startup normal sesuai urutan dependensi. Log, artifak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis yang teramati dan kesehatan setiap aplikasi. Setelah terjadi interupsi controller, periksa status owner yang sebenarnya dan coba ulang startup yang dipilih secara eksplisit. Pemulihan dingin membaca pilihan SQLite yang sama. Boot dan pelanjutan otomatis tidak pernah menghapus aplikasi yang dipertahankan dengan sendirinya.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih kembali rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan dibuat ulang dari artifak tersegel aslinya. Rencana yang kedaluwarsa, keluarnya proses yang belum terkonfirmasi, operasi yang belum selesai, atau penulisan persisten yang gagal akan memblokir transisi; hal tersebut tidak dianggap sebagai penghapusan yang berhasil.

Stack pengembangan terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama tetap mempertahankan graf producer tersegelnya. Memisahkan stack campuran yang ada tetap memerlukan satu penghentian yang ditinjau untuk semua aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian atau pemilihan sumber per aplikasi secara persisten dan publik, serta tidak membuat pengalihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terdampak.

### Mode pengembangan dan rilis yang dipilih {#development-mode-and-a-selected-release}

Stack lokal dapat menjalankan working tree terdaftarnya atau rilis yang dipilih. Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak berarti kode yang berjalan berasal dari checkout tersebut. Periksa identitas rilis yang teramati dan titik masuk setiap aplikasi. Server web statis yang dipaketkan tidak menjalankan Vite maupun menyediakan HMR; mengedit checkout tidak dapat memperbarui server tersebut.

Pilihan persisten saat ini berlaku untuk **seluruh stack**. `stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya dan memerlukan penghentian yang ditinjau untuk stack tersebut. `project reread` mempertahankan rilis yang dipilih. Saat ini belum ada pengalih per aplikasi yang persisten antara kode working tree dan kode rilis. Jangan mengganti payload terinstal atau mendefinisikan ulang entri owner secara privat untuk menyimulasikannya: tindakan tersebut melewati mekanisme pemilihan dan dapat hilang saat pemulihan.

Transisi per aplikasi yang andal memerlukan pemilihan sumber persisten yang sama pada startup, reread, dan diagnostik, bersama dengan transisi owner yang dibatasi pada aplikasi yang dipilih. Transisi tersebut harus mempertahankan identitas proses lain, bertahan melewati interupsi controller, dan mempertahankan sumber sebelumnya untuk rollback. Hingga kontrak tersebut diimplementasikan dan terkualifikasi, stack yang berisi layanan ilmiah atau produksi bersama tidak boleh dialihkan ke mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Consumer dapat mem-pin satu aplikasi dari rilis producer yang dibangun secara independen. Rilis producer harus sudah ada di penyimpanan rilis controller. Dapatkan ID dan `manifestSha256` tepatnya menggunakan `omnitron --json release show <release-id>`; Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**. Catat kedua nilai tersebut dalam konfigurasi consumer:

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

Bangun consumer melalui perintah `omnitron release build` biasa. Perintah ini memeriksa gate producer, ukuran dan digest arsip, entri beku, sumber paket, dan target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias consumer mengubah nama aplikasi di stack-nya; ini tidak membangun ulang arsip atau mengganti SDK producer. Consumer membawa byte manifes producer yang tepat beserta arsipnya, sehingga tetap mandiri jika rilis producer yang berdiri sendiri kemudian dihapus dari penyimpanan. Impor bersarang mempertahankan setiap referensi producer dan hasil gate independennya.

Di **Releases → Artifacts**, perluas sumber aplikasi untuk melihat repositori dan commit producer-nya, commit SDK, target, dan rantai manifes. Teks CLI dan JSON menampilkan asal per aplikasi yang sama. Bidang sumber tingkat atas milik consumer tetap mendeskripsikan build-nya sendiri. Semua ini adalah input build yang tercatat; pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** yang terverifikasi. Siapkan dan pilih rilis consumer seperti dijelaskan di atas. Eksekutabel Node, ABI, dan platform producer harus sesuai dengan execution owner lokal, serta adaptor dan dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja default-nya adalah paket yang terinstal. `cwd` eksplisit dapat menunjuk ke data eksternal yang dapat berubah, tetapi tidak boleh memasukkan kembali kode runtime atau dependensi dari checkout pengembangan. Entri `releaseFrom` juga tidak dapat menimpa `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan watcher.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap producer. Detail prasyarat dan topologi tetap tidak diketahui hingga deklarasinya tersedia melalui siklus hidup aplikasi normal; impor yang tidak terselesaikan dilaporkan secara eksplisit. Saat mengganti rilis yang dipilih, pemeriksaan migrasi membandingkan paket producer yang sebenarnya dan berkas migrasinya yang sudah ada. Provenansi sebelumnya yang hilang atau migrasi terterapkan yang berubah akan memblokir pembaruan.

Deployment jarak jauh dari aplikasi yang diimpor ditolak sebelum perubahan penyediaan atau registrasi dilakukan. Hal ini membutuhkan deklarasi deployment yang ditangkap oleh producer dan owner jarak jauh yang kompatibel; impor lokal tidak memberikan kemampuan tersebut. Owner lokal yang lebih lama mungkin menjalankan paket yang terverifikasi sambil tidak melaporkan tanda terima peluncuran. Rilis yang dipilih dan berkas yang diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artifak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika sebuah layanan seperti gateway memerlukan berkas yang dikirimkan dalam artifak aplikasi. Misalnya, gateway dapat menyajikan direktori `dist/public` dari aplikasi yang di-pin bernama `web`:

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

Deklarasikan `web` di dalam `apps`. Tetapkan `enabled: false` ketika gateway menyajikan berkasnya dan stack tidak perlu menjalankan proses web. Pembangun rilis menyertakan artifak yang direferensikan, memeriksa deklarasi mount, dan mencatat setiap program migrasi yang dideklarasikan. Membangun rilis consumer pertama tidak memerlukan stack yang sedang berjalan maupun instalasi consumer yang sudah ada.

Sebelum menjalankan stack, siapkan dan pilih rilis consumer. Omnitron memverifikasi payload terinstal dan memasang direktorinya secara hanya-baca di `target`. Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum artifaknya terinstal.

### Membaca asal aplikasi yang sedang berjalan {#read-the-executing-applications-origin}

Aplikasi yang dipaketkan dapat menggunakan titik masuk publik `@omnitron-dev/omnitron/runtime` untuk mengaitkan output persistennya dengan byte yang diizinkan untuk peluncurannya. Bootstrap normal Omnitron menyediakan `RUNTIME_CONTEXT` melalui injeksi dependensi Titan sebelum provider eager diinisialisasi. Hal ini tidak menambahkan dependensi pada Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terinstal, binding SDK, eksekutabel Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas producer dan consumer bersama output baru. |
| `unavailable` | Pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan provenansi yang tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang rusak, payload yang berubah, atau runtime yang tidak cocok akan melempar `RuntimeOriginVerificationError`. Kegagalan tersebut tidak pernah berubah menjadi konteks yang tidak tersedia. Child bootstrap yang terverifikasi harus memuat modul terkompilasi dari instalasi terperiksa yang sama. Pengembangan working tree tetap mempertahankan jalur pemuatan biasanya.

Konteks yang terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256`, dan `observedAt`. Artifak yang diimpor mempertahankan rilis, manifes, arsip, commit proyek, dan commit SDK asli milik producer. Consumer mencatat rilis yang dipilih dan alias aplikasi secara terpisah. Persiapan lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner yang kompatibel memverifikasi binding consumer, CLI dan Console mengelompokkan aplikasinya di bawah rilis yang dipilih tersebut dan mempertahankan masing-masing producer asli dalam bukti yang diperluas. Dengan demikian, producer yang berbeda dalam satu rilis consumer tidak salah dianggap sebagai deployment yang saling bertentangan. Bukti consumer yang hilang atau rusak tidak pernah menjadi pilihan yang terkonfirmasi; tanda terima peluncuran lama tetap mempertahankan arti aslinya.
Impor jarak jauh tetap tunduk pada batasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload saat startup bukanlah tanda terima peluncuran dari process-owner atau verifikasi berkelanjutan terhadap memori yang sedang berjalan. Owner yang lebih lama dapat mengeksekusi aplikasi sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan kemampuan owner yang tidak didukung.

Untuk skrip terkompilasi yang berdiri sendiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))` sebelum memulai pekerjaan. Pemanggilan ini memverifikasi entri skrip yang sebenarnya; variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah penggantinya. DTO browser dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa mengimpor API sistem berkas atau proses. Parsing memvalidasi keenam bidang identitas; proses tersebut tidak mengesahkan artifak atau membuktikan bahwa pemanggil memberikan metadata yang benar.

Untuk pengumpul data, komit sesi ingesti dengan konteks ini sebelum membuka aliran eksternal, dan pertahankan identitas sesi tersebut sepanjang pemrosesan hilir. Jangan melabeli ulang baris historis atau pesan milik producer lain dengan runtime agregator saat ini. Pertahankan ketiadaan bukti historis secara eksplisit.

### Memaketkan rilis khusus proyek {#package-a-project-specific-release}

Gunakan titik masuk headless `@omnitron-dev/omnitron/release-archive` ketika proyek menambahkan manifes bertanda tangan atau artifak native miliknya sendiri. Isi direktori staging baru dengan berkas yang disetujui, lalu buat hash sebelum menambahkan manifes Anda.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` menolak symlink. Penulis arsip juga mendukung tautan relatif internal untuk graf dependensi, mengurutkan entri, mempertahankan bit eksekutabel, dan menghapus stempel waktu sistem berkas. Pembuatan eksklusif melindungi rilis yang ada ketika dua pembangun selesai pada saat yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan lakukan commit pada `pnpm-lock.yaml`-nya. Commit proyek yang dipilih menentukan cara controller memperoleh framework.

- **Registry paket.** Deklarasikan `@omnitron-dev/omnitron` di dalam importer workspace.
  Controller menyelesaikan konfigurasi registry proyek, memeriksa arsip asli
  terhadap digest SHA-512 pada lockfile, memverifikasi commit sumber bersama
  mereka, serta memeriksa file paket yang terpasang. Checkout Omnitron yang
  sejajar tidak diperlukan. Arsip harus berisi `gitHead` lengkap; paket lama
  tanpa bukti tersebut tidak dapat menetapkan commit framework-nya. Kredensial
  registry termasuk ke dalam konfigurasi package manager, bukan manifes rilis.
- **Arsip framework yang di-commit.** Sebuah workspace dapat menyematkan tarball
  framework lokal di Git. Berikan commit sumber yang tepat dengan `--omni-commit <sha>`.
  Release builder secara independen membangun commit tersebut dari sumber yang
  dipilih, membandingkan isi paket dengan arsip, memeriksa digest SHA-512 pada
  lockfile, dan memverifikasi file paket yang terpasang. Tidak ada penyedia
  hosting atau nama branch yang diwajibkan. Manifes yang ditulis oleh proyek
  pengguna tidak dapat menetapkan asal paket dengan sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace
  ke satu checkout Omnitron. Controller membangun paket-paket tertaut tersebut
  dari klon bersihnya. Mencampur paket framework tertaut dan paket dari registry
  akan menggagalkan build.

### Membaca hasil build {#read-the-build-result}

Manifes yang dipertahankan berarti pemaketan telah selesai; hal itu tidak berarti
rilis lolos pemeriksaan. CLI dan Console menginterpretasikan hasil gate dan artefak
yang sama seperti yang tercatat. `release build` keluar dengan kode **0** hanya
ketika setiap pemeriksaan yang tercatat lolos dan tidak ada artefak yang gagal,
**1** untuk pemeriksaan atau artefak yang gagal, serta **2** ketika pemeriksaan
tidak ada atau belum selesai (termasuk `--skip-gates`, batas waktu habis, dan
pemeriksaan yang dihentikan paksa). Kegagalan diprioritaskan di atas pemeriksaan
yang belum selesai. Sinyal dan pengecualian build sebelumnya mempertahankan kode
keluar bukan nol yang biasa.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan
spesifik dari gate atau artefak, serta menyimpan ID rilis, manifes, log, dan
hasil individualnya untuk diagnosis. Pemeriksaan build yang berhasil tidak
memberikan otorisasi deployment: penerimaan tujuan, sumber, runtime, peran, dan
siklus hidup tetap dijalankan saat memilih rilis.

### Memilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah dua hal yang terpisah. Omnitron
menggunakan Git alih-alih API penyedia hosting untuk memeriksa riwayat sumber.
GitHub, GitLab, server privat, mirror, dan repositori lokal menggunakan kontrak
yang sama. Repositori paket resmi merupakan nilai bawaan yang disediakan oleh
metadatanya, bukan persyaratan platform.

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
`refs/heads/...` lengkap mengharuskan commit persis tersebut berada di branch
itu; `refs/tags/...` lengkap mengharuskannya cocok dengan tag tersebut.
Menghilangkannya tidak berarti `main`. Konfigurasi dibaca dari commit proyek yang
dipilih. Pemilihan mengikuti satu urutan: override build, `omnitron.framework`
yang di-commit, lalu metadata repositori paket framework yang terkunci. Paket
lama tanpa metadata repositori menggunakan repositori yang dideklarasikan oleh
paket builder. Pengembangan tertaut menggunakan checkout tertautnya kecuali
sumber eksplisit dipilih. Konfigurasi eksplisit yang tidak valid akan gagal
alih-alih diam-diam memilih sumber lain.

Override per-build yang disengaja menggantikan pilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau menyediakan override
environment yang tidak kosong memerlukan sesi administrator yang aktif dan
intensi audit yang persisten sebelum build dimulai. Skrip sumber serta pengaturan
environment untuk Git, package manager, atau interpreter dapat mengeksekusi kode
sebagai pengguna OS milik controller. Audit hanya mencatat nama variabel
environment, tidak pernah nilainya. Objek environment yang kosong tidak
dianggap sebagai override. Operator tetap dapat membangun proyek terdaftar
menggunakan pengaturan sumber yang di-commit dan environment controller yang
ada. CLI lokal beroperasi dengan akses pengguna OS yang memanggilnya; validasi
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

Dialog build di Console menampilkan opsi yang sama di bawah **SDK source**.
Build biasa tidak memerlukan field tambahan. CLI dan Console melaporkan
repositori, ref, dan commit persis yang dipilih dalam progres build. Override
dicatat bersama permintaan build, dan manifes yang dihasilkan menyimpan
repositori yang terselesaikan, commit persis, serta ref apa pun yang
disyaratkan. Console menonaktifkan override tanpa akses administrator yang aktif
atau ketika controller yang lebih lama tidak melaporkan dukungan; controller
tersebut mempertahankan perilaku pemilihan sumber sebelumnya. Kredensial harus
tetap berada di SSH agent atau credential helper Git; URL yang berisi kata sandi
atau token HTTP ditolak sebelum permintaan dicatat ke log.

Unduhan registry menggunakan konfigurasi, autentikasi, dan klien HTTP milik pnpm
sendiri. Workspace bersih yang dipilih menyediakan `pnpm-workspace.yaml` dan
`.npmrc`; konfigurasi pengguna menyediakan kredensial, termasuk perintah
`tokenHelper` khusus pengguna. Registry scope, TLS, dan opsi proxy mengikuti
prioritas yang sama seperti frozen install. Verifikasi unduhan tidak pernah
mengeksekusi hook siklus hidup paket atau `.pnpmfile`. Byte terkompresi asli
harus cocok dengan SHA-512 yang di-commit sebelum isinya dapat menetapkan
identitas paket.

Jalankan controller di environment biasa tanpa pengalihan repositori/objek Git
seperti `GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak
override ini karena dapat mengubah repositori mana yang diperiksa. Eksekutor
rilis mewarisi kunci environment sekitar. Permintaan registry internal yang
mengharuskan penghapusan kunci ditolak sebelum memulai worker; environment
parsial tidak diperlakukan sebagai environment proses yang terisolasi.
Credential helper Git dan konfigurasi SSH tetap tersedia.

### Membangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal dari proyek terdaftar menyediakan commit yang dipilih;
layanan hosting proyek yang dapat dijangkau tidak diperlukan untuk mengklon
input lokal tersebut. Gunakan repositori SDK lokal secara eksplisit ketika
commit-nya hanya tersedia di mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder tetap membuat klon bersih, menjalankan frozen install dan gate yang
dideklarasikan, serta memverifikasi isi arsip. Dependensi yang telah disiapkan
atau registry yang dapat diakses tetap diperlukan; memilih Git lokal tidak
membuat paket yang hilang menjadi tersedia. Untuk build yang sepenuhnya luring,
siapkan dependensi tersebut dan semua fixture gate terlebih dahulu.

Publikasi sumber adalah pengamatan terpisah pada waktu build. Repositori lokal
dapat menjadi input build yang valid tanpa harus dipublikasikan di remote.
Kegagalan jaringan atau riwayat garis keturunan yang tidak tersedia berstatus
**unverified**, bukan bukti bahwa sebuah commit belum dipublikasikan. Branch
remote-tracking yang tersimpan di cache saja tidak membuktikan publikasi.
Kebijakan `release.requireOnRemote` milik stack menentukan apakah publikasi
remote yang terkonfirmasi diperlukan untuk deployment. Bila dihilangkan atau
bernilai `false`, publikasi bukan prasyarat; rilis tetap harus memenuhi setiap
persyaratan lainnya. Nilai eksplisit `true` tetap diberlakukan, termasuk untuk
producer yang diimpor. Override sumber tidak melewati gate, pemeriksaan
checksum, atau kebijakan tersebut. Status-status ini tidak pernah menunjukkan di
mana aplikasi sedang berjalan. Penggunaan luring juga mengharuskan sumber yang
dipilih, dependensi, dan gate yang dideklarasikan tersedia di environment
tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show`
mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI
untuk memeriksa versi npm dan digest integritas yang tercatat. Pada stack
remote, rilis registry memerlukan execution owner yang terverifikasi dan target
Node yang kompatibel. SDK aplikasinya tetap berupa graf terkemas persis seperti
yang diidentifikasi oleh producer; SDK tersebut tidak harus berbagi commit SDK
milik owner. Peningkatan backend saja dapat membiarkan owner yang lebih lama
tetap menangani aplikasi.

Penerimaan rilis memperoleh bukti natif melalui kredensial SSH terdaftar,
verifikasi host, dan endpoint Netron privat yang sama seperti instalasi.
Penerimaan ini tidak menyimpulkan kompatibilitas dari versi daemon publik atau
menuntut aplikasi menggunakan SDK milik controller. Probe managed-owner remote
saat ini mendukung instalasi systemd Linux; instalasi lokal memverifikasi
owner residen dan eksekutabel natifnya di host lokal. Owner atau izin
controller yang berubah akan membatalkan bukti tersebut. Owner yang tidak
tersedia, target yang tidak lengkap, atau daemon yang masih terikat akan
menghasilkan penolakan sebelum migrasi atau restart aplikasi apa pun dilakukan.
Perbaiki kondisi yang disebutkan dan ulangi pemeriksaan rilis; mengubah stempel
build tidak menetapkan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi build. Untuk sumber tertaut,
`--omni-commit` memilih suatu revisi. Untuk paket registry, opsi ini memeriksa
commit persis yang sudah disematkan oleh arsipnya.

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
yang berjalan maupun yang dihentikan, termasuk gateway lama yang me-mount build
secara langsung. Tautan `current-<project>-<stack>` yang hilang tidak
mengidentifikasi build lain: mount asli tetap terlindungi dari pembersihan
retensi. Tab browser yang sudah ada tetap memiliki akses ke aset dengan hash
kontennya saat build yang lebih baru dipublikasikan.

`--keep-source` mempertahankan klon build setelah berhasil. `--skip-gates`
mencatat gate sebagai tidak dijalankan; opsi ini tidak menghasilkan rilis
terverifikasi yang layak untuk stack yang mewajibkan gate tersebut.

Untuk menjalankan pemeriksaan yang sudah ada di workspace sebagai release gate,
deklarasikan nama skripnya di `package.json` workspace. Misalnya, atur
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` jika kedua skrip
tersebut ada. Masing-masing dijalankan melalui `pnpm run` secara berurutan.
Skrip yang gagal atau terhenti akan membuat setiap gate berikutnya ditandai
sebagai `not-run`. Gunakan satu definisi gate per workspace. Proyek yang
menyediakan daftar ini sekaligus `scripts/gates.mjs` akan gagal validasi.

Baca hasil gate dan daftar artefak sebelum deployment. Manifes menjelaskan apa
yang dibangun; jejak audit daemon menjelaskan rilis mana yang diambil oleh
suatu stack.

## Memahami apa yang dibangun dan apa yang sedang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Rilis adalah build tersimpan yang dapat
di-deploy ke beberapa stack; membangun atau mengunduhnya tidak menjalankan
aplikasi apa pun. Pisahkan pengamatan berikut:

| Bukti | Apa yang dibuktikannya |
| --- | --- |
| Manifes rilis | Commit sumber, gerbang build, dan artefak yang dipaketkan |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment terakhir yang tercatat | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat pada waktu build; build baru mengkueri origin yang dideklarasikan |

Di Console, pilih proyek dan buka **Releases**. **Deployment state**
mencantumkan daftar stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi,
serta deployment terakhir yang tercatat. Tampilan yang sama muncul pada detail
rilis dan stack. Tautan stack dan rilis menghubungkan tampilan-tampilan ini.
Daftar artefak menghitung penyimpanan di controller, dalam filter proyek yang
dipilih. Daftar tersebut bukan hitungan deployment yang aktif.
**High host load** mencatat rata-rata beban lima menit host build di atas jumlah
inti CPU-nya saat pemeriksaan selesai; hasil gerbang tetap terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6`
menggambarkan dua stack terkonfigurasi dengan hanya stack jarak jauh yang
sedang berjalan. Rilis historis di samping `test` tidak membuktikan bahwa
proses-proses tersebut masih menggunakan build itu setelah pembaruan berikutnya.
Owner yang telah diperbarui melaporkan tanda terima peluncuran terverifikasi: ID
rilis, SHA-256 manifes asli, SHA-256 artefak, ID peluncuran, dan waktu
verifikasi ikut terbawa bersama setiap pengamatan proses. Console menampilkan
**Launch release verified** hanya ketika setiap aplikasi berjalan yang diamati
memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang, owner
lama, manifes yang saling bertentangan, dan rilis campuran tetap ditampilkan
secara eksplisit. Tanda terima mengidentifikasi artefak yang diterima saat
peluncuran; tanda terima tidak terus-menerus memeriksa kode yang sudah dimuat ke
dalam memori. Jangan pernah menyimpulkan identitas peluncuran dari catatan audit
terakhir, nama direktori, atau penanda cache build. Node yang tidak terjangkau
atau permintaan inventaris yang gagal tetap berstatus tidak diketahui, bukan
berhenti atau kosong. Tanda terima peluncuran memercayai node, owner prosesnya,
dan sistem berkas lokal; tanda terima tersebut bukanlah atestasi jarak jauh yang
ditandatangani terhadap host yang disusupi atau proses lain dengan hak istimewa
pengguna OS yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara independen dari
`launchId` tanda terimanya. Pembaca bersama mengharuskan keduanya cocok ketika
owner menyertakan generasi. Hal ini mencakup thread worker, pool proses, dan
aplikasi khusus worker yang tidak memiliki satu PID utama; `pid: null` tidak
berarti aplikasi semacam itu berhenti. Penggantian child membatalkan validitas
tanda terima saat ini. Untuk aplikasi terinstal, penggantian otomatis mengulangi
verifikasi executable asli dan lingkungan loader sebelum spawning. Setelah
keanggotaan stabil, owner memeriksa ulang rilis terinstal dan hanya
mengonfirmasi child supervisor dan worker pool yang benar-benar hidup yang
diamati selama pemeriksaan tersebut. Berkas yang berubah, penerimaan yang gagal,
worker yang hilang, atau penghentian bersamaan membuat alasannya tetap berstatus
**unreported** secara eksplisit. Oleh karena itu, daur ulang worker normal dapat
memperoleh kembali tanda terima terverifikasi tanpa memulai ulang seluruh
aplikasi. Pengubahan ukuran yang selesai sebagian dapat mengonfirmasi anggota
yang sebenarnya; kesiapan dan jumlah worker yang diminta tetap menjadi
pengamatan terpisah.

Generasi yang usang atau cacat tidak dapat diselamatkan oleh PID positif. Owner
yang lebih lama tanpa generasi tetap mempertahankan pembacaan berbasis PID-nya;
aplikasi tanpa PID utama tetap **unreported** hingga owner yang diperbarui dapat
mengamati peluncurannya. Pembaruan backend saja tidak dapat mengada-adakan bukti
yang hilang ini. Untuk stack terdistribusi, setiap replika fisik membawa
generasi dan tanda terimanya sendiri; baris agregat tidak pernah menggantikan
replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah baca-saja ini menggunakan model yang sama dengan Console. Kode keluar
`0` berarti pengamatan yang tersedia menyelesaikan laporan; `2` berarti bukti
tidak lengkap, termasuk rilis saat ini yang belum dilaporkan atau
riwayat/inventaris yang tidak tersedia; `1` berarti kegagalan perintah. JSON
memisahkan `inventory`, `history`, dan `runningRelease` per stack. JSON `list` dan
`show` yang lebih lama mempertahankan `deployedOn` untuk kompatibilitas dan
mengidentifikasi maknanya dengan `deploymentEvidence: "audit-history"`.

Ketika bukti peluncuran hilang atau suatu instalasi mungkin telah berubah,
gunakan **Inspect installed files** pada baris Deployment state milik stack
tersebut, atau `--inspect-installed` di CLI. Ini adalah operasi baca-saja
eksplisit yang tersedia untuk viewer; operasi ini tidak pernah berjalan saat
polling status dan tidak pernah memulai ulang aplikasi. Node mengikat
pembacaannya ke pengamatan owner terbaru atas proses, waktu mulai, dan titik
masuk, lalu melakukan hash terhadap arsip yang disimpan dan bootstrap saat ini.
Controller mencocokkan SHA-256 arsip **dan jumlah byte** terhadap setiap manifes
proyek yang cocok.

Hasilnya memisahkan rilis dasar yang dipertahankan dari modifikasi yang
terinstal. Bootstrap yang berubah atau build framework yang dilaporkan berbeda
berstatus **modified**. Artefak yang digunakan kembali dapat cocok dengan
beberapa rilis: semua kandidat tetap terlihat sebagai ambigu. Bootstrap yang
cocok hanyalah pemeriksaan instalasi parsial; berkas lain dan memori yang dimuat
belum terbukti. Pengamatan disk tidak pernah membuat tanda terima peluncuran.
Arsip yang hilang, backend node yang tidak didukung, stempel build yang tidak
tersedia, kesalahan katalog, dan perubahan selama inspeksi tetap ditampilkan
secara eksplisit, alih-alih menjadi kecocokan palsu. JSON menambahkan koleksi
`installed` terpisah tanpa mengubah `runningRelease`; modifikasi, ambiguitas,
atau inspeksi yang tidak lengkap juga keluar dengan kode `2`.

Inspeksi dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi,
delapan arsip per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node.
Subproses arsip memiliki batas waktu sepuluh detik dan keluaran terbatas;
pekerjaan disk node memiliki batas waktu 45 detik. Sebuah stack menginspeksi
maksimal 16 node dengan empat permintaan bersamaan dan melaporkan setiap node
yang dikecualikan oleh anggaran waktu. Instalasi yang lebih besar atau sumber
yang hilang memerlukan investigasi integritas terpisah. Tidak ada jalur berkas,
variabel lingkungan, atau isi arsip yang diterima dari viewer.

Label netral **History: test** berarti deployment yang tercatat. **Git:
publication recorded** berarti manifes mencatat hasil publikasi sumber yang
positif. **Git: unpublished source** berarti manifes mencatat hasil negatif,
termasuk sumber yang secara eksplisit bersifat lokal. **Git: unverified**
berarti builder tidak dapat memastikan publikasi. Label-label ini menggambarkan
bukti sumber, bukan eksekusi di localhost, status unggahan penyimpanan artefak,
atau ketersediaan server Git saat ini.

Build baru mengkueri branch dan tag terkini dari origin yang dideklarasikan.
Ref remote yang di-cache saja tidak dapat memastikan publikasi. Manifes yang
lebih lama mempertahankan pengamatan pelacakan-remote yang lebih lemah yang
dibuat oleh builder-nya; memperbarui Console tidak memperkuat atau menulis
ulang tanda terima tersebut. Lakukan build ulang untuk memperoleh pengamatan
baru. Kebijakan stack `requireOnRemote` yang ada terus mengevaluasi hasil yang
tercatat sehingga pembaruan tidak secara diam-diam membatalkan rilis yang
disematkan atau rollback.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment
menggabungkan namespace tersebut ke proyek/stack kanonis dan memilih catatan
terbaru. Catatan yang bertentangan atau stempel waktu yang tidak valid tetap
menjadi ketidakpastian yang eksplisit; tidak diperlukan pendaftaran proyek
tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk peramban
mengekspor `readReleaseDeploymentState`, `stackDeploymentHistory`, dan
`readSourcePublication` untuk klien lain. Modul ini menyusun API stack dan audit
yang ada tanpa melakukan provisi, memulai, menghentikan, atau men-deploy apa
pun.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` untuk memasang atau memperbarui hook pnpm terkelola. Override `file:` dan `link:` relatif diselesaikan dari workspace konsumen dalam profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang dipublikasikan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal. Bundel
ini menanyakan override yang efektif kepada pnpm, memvalidasi nama paket setiap
arsip, serta mencatat versi dan SHA-256-nya di `BUNDLE.json`. Tujuan memasang
byte yang sama tersebut. Arsip yang hilang atau arsip di luar workspace
sumbernya menggagalkan build alih-alih memilih paket yang dipublikasikan secara
diam-diam. Salinan diverifikasi lagi sebelum bundel diselesaikan; mengubah arsip
selama pengemasan akan menggagalkan build. Isi arsip, konfigurasi resolusi, dan
lockfile juga berpartisipasi dalam cache build aplikasi, termasuk penggantian
dengan versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama
seperti konsumen transitif. Override versi registri juga dipertahankan. Biner
khusus platform dipasang di tujuan; pohon `node_modules` macOS tidak pernah
disalin ke Linux. Setelah memublikasikan dependensi ke npm, perbarui versi dan
lockfile-nya, hapus override arsip lokalnya, dan verifikasi instalasi bersih
sebelum deployment.

### Memverifikasi dependensi dari registri {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis
dengan SHA-512 tersimpan milik penerbit. Unggahan yang diterima, tag
distribusi, dan tarball yang dapat diunduh dapat menjadi terlihat pada waktu
yang berbeda. Unduh berdasarkan nama paket dan versi persis dari cache baru
untuk menguji indeks yang sama seperti saat instalasi. Jika pembacaan ini
mengembalikan `ETARGET` setelah npm menerima unggahan, simpan tanda terima asli
dan coba ulang pembacaan seiring pembaruan indeks registri.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registri dan tanda
terima persiapan. Setelah seluruh batch cocok, perbarui manifes dan lockfile
secara bersamaan. Pertahankan setiap pengecualian usia rilis minimum agar
terbatas pada versi paket persis yang terverifikasi. Jalankan dua build dari
checkout bersih terpisah dengan executable Node, versi pnpm, dan target yang
sama. Bandingkan runtime, arsip aplikasi, dan aset statis, lalu uji penerimaan
arsip yang dihasilkan terhadap runtime target. Pendaftaran rilis langsung terus
merujuk ke digest aslinya.

### Mengikuti transfer jarak jauh {#following-a-remote-transfer}

Buka **Deployments** di workspace proyek atau jalankan
`omnitron --json stack progress <project> [stack]`. Setiap permulaan stack jarak
jauh menetapkan satu ID operasi untuk provisi dan pengiriman di seluruh
node-nya. Perluas **Transfer details** untuk menyalin ID tersebut, stempel waktu,
atau rilis yang dipilih. Dua stack yang berbagi host dan nama aplikasi memiliki
pengamatan terpisah. Laporan terbaru untuk setiap stack, node, dan aplikasi
disimpan di memori controller. Controller yang lebih lama mungkin menyertakan
laporan tanpa identitas workspace. Console menyimpannya di balik kontrol
eksplisit. Gunakan **Audit** untuk permulaan yang tercatat dan **Releases** untuk
bukti artefak mana yang dimuat oleh suatu proses.

## Memvalidasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron saudara. Builder rilis
mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang
disematkan. Perkakas aplikasi dapat menggunakan validasi yang sama melalui
titik masuk `@omnitron-dev/omnitron/source-layout` khusus Node:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Perencana menolak beberapa root sumber eksternal, target non-workspace, dan tata
letak yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa
bahwa tautan yang terpasang dan manifes paket ada. Dependensi yang
dipublikasikan tidak memerlukan tata letak checkout saudara. Jangan mengganti
validasi ini dengan jumlah tautan yang diizinkan: menambahkan modul framework
tidak mengubah apakah suatu tata letak dapat direproduksi.

## Verifikasi sistem yang dideploy {#verify-the-deployed-system}

Atestasi mencatat apa yang diukur oleh probe mengenai suatu rilis pada stack bernama.
Keberhasilan build saja tidak membuktikan bahwa aplikasi yang dideploy berfungsi.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` menyiapkan probe milik rilis tersebut pada node stack dan menjalankannya
di bawah lease deployment-nya. Proyek menyediakan implementasi probe-nya sendiri.
Daemon mencatat hasil dan asal-usul sumber probe tersebut.

Untuk mengirimkan hasil yang sudah dikumpulkan sebelumnya sebagai gantinya:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan satu mode input: `--on-node` atau `--from`. Daemon memeriksa kebaruan
atestasi terhadap riwayat deployment. Kegagalan probe yang tercatat tetap menjadi
kegagalan; menyimpan hasilnya tidak mengubahnya menjadi gate yang lolos.

## Pindahkan rilis antar mesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` di konfigurasi daemon dan simpan kredensialnya
di dalam vault. Perintah transfer menggunakan penyimpanan artefak:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Pull memeriksa rilis yang diterima sebelum membuatnya tersedia secara lokal.
`--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek
ketika penyimpanan ditemukan rusak; ini merupakan operasi perbaikan eksplisit.

### S3 privat pada node build {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder pada mesin yang berbeda. Gunakan endpoint HTTPS-nya ketika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang terikat ke loopback, konfigurasikan builder pada host penyimpanan dengan endpoint lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama di konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket forwarding privat untuk setiap transfer. CLI, pekerjaan build, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan local forwarding ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya ke tujuan tersebut. Biarkan sesi shell, agent forwarding, PTY, dan remote forwarding tetap dinonaktifkan. Kunci privat terenkripsi dapat menamai entri vault di `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui registrasi node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi cakupan penulis (writer) ke objek proyeknya dan berikan pembaca (reader) hanya akses yang diperlukan untuk mengambil rilis terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang dikonfigurasi. Pemeriksaan ini membaca konfigurasi. Konfirmasikan pengiriman aktual dengan menerbitkan rilis yang sudah diperiksa, melakukan pull di host lain, dan membandingkan SHA-256 indeks. Rute SSH yang tertutup membatalkan transfer. Mengulangi operasi akan memeriksa indeks S3. Endpoint loopback pada mesin yang berbeda mengarah ke layanan terpisah kecuali rute tersebut dikonfigurasi. Tingkatkan semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk penyimpanan bersama, terbitkan kredensial penulis independen untuk prefiks masing-masing proyek dan kredensial hanya-baca untuk konsumennya. Berikan penulis PUT bersyarat dan GET pada objek proyek mereka. Pertahankan identitas administratif pada host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Pembaca harus gagal menulis, builder harus gagal menulis ke prefiks proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah pull pada setiap host yang berpartisipasi serta setelah transfer yang terputus.

Akun OpenSSH khusus forwarding dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan forwarding soket Unix dan reverse forwarding, agent forwarding, X11, serta alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan buat kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan efektif `sshd -T -C` dan uji tujuan yang diizinkan serta yang ditolak. Simpan kredensial SSH dan kredensial S3 di masing-masing vault node.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan bersyarat (conditional writes). Image MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan pada peringatan vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Peringatan keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Pertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, prune melaporkan apa yang akan dihapusnya. Pemangkasan yang diterapkan melindungi
rilis yang disebutkan oleh catatan deployment terbaru. Jika riwayat tersebut tidak tersedia
atau rilis yang tercatat tidak memiliki identitas, pemangkasan normal yang diterapkan akan menolak. Perlindungan
ini tidak mengatestasi identitas proses saat ini; pertahankan artefak pemulihan secara eksplisit
dan selidiki deployment di luar jalur (out-of-band) sebelum penghapusan.

Mempertahankan artefak hanyalah salah satu bagian dari pemulihan. Aplikasi sebelumnya
harus tetap kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

## Integrasi alat proyek {#project-tool-integration}

Probe khusus aplikasi dan alat akun merupakan milik repositori
aplikasi. Omnitron menyediakan transport node, koordinasi deployment, dan
alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace
berasal dari nama proyek terdaftar, diubah ke huruf besar dengan tanda baca diganti
garis bawah. Nilai menggunakan prefiks kontainer aktual milik stack. Oleh karena itu, proyek
bernama `sample` menerima `SAMPLE_PG_CONTAINER`, meskipun
kontainernya menggunakan prefiks kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi lahan uji integrasi
tanpa menjadikan identitasnya bagian dari kerangka kerja.

Alat TypeScript sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini adalah titik masuk server/CLI: jauhkan dari bundel browser dan biarkan
daemon menyimpan kredensial transport di dalam vault-nya. Pipeline CLI dan Console reguler
tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah menyiapkan build. Untuk mengetahui apakah Pipeline tersebut
juga mengaktifkan aplikasi yang dimaksud, periksa target yang tersimpan dan
tanda terima eksekusi secara terpisah. Helper di
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat tanpa percobaan ulang atau dependensi. Target mengikat proyek, stack, ID node, commit operator, revisi, dan digest artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang telah ditinjau? | `matchesDeploymentRequest` membandingkan ID run dan ID Pipeline, revisi definisi yang diharapkan, target, dan digest tinjauan opsional. Run yang diparameterisasi tidak dapat memenuhi syarat. |
| Apakah ia melaporkan aktivasi? | `deploymentConfirmed` mensyaratkan keberhasilan untuk run dan langkah Xec tunggal tersebut, kode keluar nol, serta baris JSON akhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan bercakupan (scoped discovery).
Ini menolak baris yang tidak terkait dari controller lama yang mengabaikan cakupan.
Rute yang tersimpan tidak memberikan otoritas apa pun. Untuk status proses saat ini, ikuti
[rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Membangun commit proyek dan runtime yang dipin |
| `omnitron release list` | Mencantumkan artefak controller dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Mengamati penempatan stack, status proses, dan riwayat deployment terpisah |
| `omnitron release show <id>` | Memeriksa commit, gate, dan artefak |
| `omnitron release attest <id>` | Mencatat hasil probe untuk suatu stack |
| `omnitron release push <id>` | Mengunggah ke penyimpanan artefak yang dikonfigurasi |
| `omnitron release pull <id>` | Mengambil dan memverifikasi rilis yang tersimpan |
| `omnitron release prune` | Mempratinjau atau menerapkan retensi |

Gunakan `--help` pada suatu perintah untuk melihat kumpulan opsinya yang lengkap.

## Menyiapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi paket dan digest artefak. Menginstal ulang suatu versi paket tidak menghapus direktori yang sedang berjalan saat ini. Transfer, validasi arsip, atau pemeriksaan target yang gagal akan membiarkan berkas aplikasi yang ada tetap di tempatnya. Rilis terperiksa tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan lawas yang eksplisit memiliki pemeriksaan instalasi dan mesin terpisah; jalur ini bukan fallback untuk rilis terperiksa yang ditolak.

Tanda terima instalasi mencatat SDK dan payload aplikasi yang tidak berubah, identitas produsen dan konsumen, target eksekusi persis, serta pengikatan pemilik fisik. Penggunaan ulang tanda terima milik pemilik lain ditolak meskipun byte SDK-nya cocok. Tahap persiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat secara diam-diam mengubahnya menjadi aplikasi pengembangan.

Untuk setiap node, semua artefak yang dipilih harus berhasil diinstal dan dimigrasikan sebelum menerbitkan definisi boot baru. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi yang berhasil sebelumnya mungkin sudah di-commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel mundur dan cadangan basis data yang terverifikasi.

Penerbitan mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis dari kontrak pemutakhiran host eksplisit sambil tetap mempertahankan hook-nya, dan menulis berkas boot privat melalui penggantian berkas secara atomik. Snapshot pendaftaran privat pada node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan penerbitan/pendaftaran. Penerbitan multi-berkas dapat terinterupsi; preflight pemutakhiran host menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi dengan sendirinya tidak membuktikan bahwa proses yang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Membangun mendahului checkout yang sedang berjalan {#published-source}

Misalkan sebuah checkout terdaftar yang bersih perlu tetap berada pada revisi A sementara branch terbitannya sudah siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, letakkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek ini menerima tepat tiga bidang.

| Bidang | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Branch yang di-checkout, ref branch lokalnya, dan HEAD harus sesuai. |
| `commit` | SHA lengkap dari B, yaitu commit berbeda yang merupakan turunan dari A. Ref pelacakan remote lokal dan branch yang diiklankan oleh remote harus sama-sama menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Penerbit membangun snapshot bersih dari ref pelacakan yang terverifikasi, membiarkan checkout terdaftar beserta dependensinya tetap di tempatnya. Perubahan pada salah satu revisi atau remote sebelum pengiriman akan memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan branch di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang dikirimkan telah berjalan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti branch lokal. Untuk serah terima backend, verifikasi secara terpisah setiap [tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Melakukan staging gateway saat situs lama melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta staging selama pengiriman Files **pertama**. Dari checkout pengontrol yang sudah dibangun dengan kebijakan aplikasi yang telah ditinjau, berhenti pada tahap persiapan untuk memeriksa hasilnya sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Tahap persiapan memverifikasi pohon kandidat sementara situs asli tetap aktif. Persiapan yang sudah ada mempertahankan input aslinya. Saat aktivasi, transisi `preserve` memeriksa infrastruktur yang sedang berjalan serta pohon sumber dan target yang telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang ada, kedua peer harus mendukung `--stage-gateway-lua`. Sertakan opsi tersebut bersama `--stage-direct-gateway` pada persiapan pertama. Hanya satu berkas reguler `lua/<name>.lua` dengan mode `0644` yang boleh berubah dalam pohon yang di-mount. Direktori harus tetap di-mount sebagai read-only di kontainer gateway yang sama.

Selama penghentian yang ditahan, penerima memverifikasi byte yang di-mount, menguji konfigurasi, dan mengizinkan satu kali muat ulang setelah validasi. Penerima harus mengamati worker pengganti yang stabil di bawah master yang sama. Jika balasan hilang atau worker menyimpang, simpan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi operasi sebelum melakukan tindakan lain. Jangan mengulangi muat ulang.

Jika unggahan gateway langsung ditolak sebelum penerbitan, CLI penerima keluar dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa memodifikasi pemilih langsung maupun aplikasi yang sedang berjalan. Baik pengontrol maupun CLI penerima dapat meninjau satu kali percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hilangkan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec memulihkan input staging asli dari jurnal persiapan. Peninjauan memverifikasi permintaan asli, kedua pohon aplikasi yang terinstal pada penerima, pemilih langsung, dan bukti penolakan (protokol 1 memeriksa satu unggahan tertolak yang belum tersentuh yang cocok dengan ukuran arsip dan SHA-256; protokol 2 memverifikasi segel penolakan bertipe). Percobaan ulang hanya melakukan staging pada pohon statis tanpa menginstal ulang aplikasi, mengalihkan pemilih, atau memuat ulang gateway.

Untuk stack working-tree lokal dengan kontainer yang dipertahankan, lihat [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) untuk meninjau dan mengesahkan satu perubahan `lua/*.lua` lokal terhadap commit Git dan berkas yang di-mount secara langsung.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik yang immutable. Pilih satu ID node atau `--local` dan berikan `--request` beserta pemilik dan inventaris sumber yang disematkan. Tanda terima melaporkan berkas yang ditambahkan dan digunakan kembali. Hal ini dapat menjaga potongan berkas ber-hash lama tetap tersedia bagi peramban selama pergantian.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun layanan terdaftar dengan deskriptor arsip privat `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum penerbitan: `omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terinstal dan bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan direktori kunci privat, `omnitron fleet receive-static` mengalirkan dan memvalidasi arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan secara read-only, `omnitron fleet select-static` memeriksa atau mengalihkan pemilih langsung, dan `omnitron fleet gateway-operation` menangani penerbitan yang disetujui. Jalankan alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat [panduan pemutakhiran host](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md).

Untuk migrasi PostgreSQL aditif yang memerlukan staging rilis pengembalian dengan SDK yang sama dan kompatibel (`xec recovery-handlers`), memverifikasi program migrasi registri historis (`reviewRegistryCliRelease`), serta mengoordinasikan pemilik data PostgreSQL terdaftar (`xec migrate-release`), lihat [Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

### Verifikasi pengaktifan daemon berikutnya {#verify-daemon-startup}

Sebelum pemutakhiran daemon terkendali, Omnitron membandingkan inventaris yang sedang melayani dengan konfigurasi yang akan dimuat oleh daemon baru dari disk. Aplikasi yang hilang atau jalur rilis yang usang akan menggagalkan preflight sebelum menghentikan daemon. Eksekutabel Node aktual milik daemon yang di-fork akan ditangkap dan digunakan kembali untuk restart terkendali, tanpa mengubah tautan Node global host. Pemutakhiran Systemd mempertahankan pengikatan runtime unit yang ditangkap. Pemeriksaan kesehatan khusus aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime akan menggunakan Node 22.23.4 secara default. Runtime yang sudah ada tidak diganti secara global oleh suatu deployment. Periksa kompatibilitas mesin aplikasi dan gunakan konfigurasi runtime atau supervisor yang tercakup secara eksplisit saat memutakhirkan host yang menjalankan perangkat lunak lain.
