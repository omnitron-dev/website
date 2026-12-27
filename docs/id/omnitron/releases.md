---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artefak, atestasi pada stack, dan pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "a9e2452d7b24d583"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan pembangunan artefak dari penerapannya. Sebuah rilis
mencatat **commit proyek** dan **commit Omnitron** yang digunakan untuk membangun
aplikasinya. Build berjalan di dalam klon bersih dan menyimpan gate, artefak,
serta manifesnya.

## Pengembangan SDK lokal dan penerapan registri {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registri](../getting-started/package-registry.md#project) untuk ruang kerja Anda. Berikan pembaca terpisah kepada build runner. Verifikasi bahwa versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang tepat di katalog pnpm Anda dan lockfile registri
yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan hook
pnpm kecil untuk repositori konsumen. Commit hook tersebut beserta lockfile yang telah diperbarui.
Hentikan aplikasi pohon kerja sebelum mengganti dependensi yang terinstal.
Dari ruang kerja konsumen:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah tersebut membangun paket yang dipilih dan memverifikasi resolusi fisiknya
di seluruh importer ruang kerja. Profil privat di bawah `.omnitron/dev-sdk` menyediakan
override lokal dan lock pnpm ke instalasi normal, perintah pengujian, dan IDE.
Biarkan perintah tetap berjalan saat mengedit platform. Perintah ini memantau perubahan sumber,
menunggu build yang berhasil, lalu menyegarkan aplikasi daring terdampak yang kebijakan
watch-nya diaktifkan di stack lokal bernama tersebut. Frontend Vite dapat menyajikan
modul hasil build dari paket yang dipilih melalui jalur HMR normalnya. Hapus `--stack`
untuk menangani pemuatan ulang aplikasi sendiri. Gunakan `--no-watch` untuk menginstal profil
secara terpisah. Lanjutkan dengan `omnitron sdk dev --stack dev`. Pilihan yang disimpan tetap bertahan,
tetapi watcher adalah proses latar depan: ia berhenti saat perintah tersebut keluar.

Mengubah pilihan terlebih dahulu akan menyimpan instalasi dependensi dan output build
saat ini di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari cadangan
basis data aplikasi: ini memungkinkan `sdk recover` memulihkan byte SDK sebelumnya
secara persis tanpa build ulang atau resolusi dependensi lain. Letakkan cache
di volume pengembangan dengan ruang yang cukup untuk jumlah byte tersimpan yang dilaporkan.
Build ulang sekali jalan eksplisit atau permulaan yang ditinjau juga menyimpan salinan pemulihan
saat pilihan sudah aktif. Cache hit Turbo tetap dapat menggantikan berkas
di direktori output.

Sejak Omnitron 0.4.13, setiap baris progres SDK menamai fase berikutnya dan
memberikan durasi fase yang telah selesai bersama total waktu yang telah berlalu.
Inventarisasi mengukur berkas yang dipilih. Retensi menyalinnya dan memeriksa
salinan tersebut. Verifikasi memeriksa kembali berkas asli dan menyimpan bukti pemulihan.
Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan berkas, pemeriksaan input, dan penyalinan independen berjalan dengan konkurensi terbatas.
Bukti mencatat konten, mode, dan tautan simbolik dalam urutan deterministik.
Jika penyalinan gagal, semua penulis aktif selesai sebelum direktori staging privat
dihapus. Pemulihan menolak suntingan asing
atau penulisan yang terputus yang kepemilikannya tidak dapat dipastikan. Hentikan konsumen
sumber sebelum pemulihan; batas waktu bukanlah bukti bahwa penulis lama telah berhenti.

Untuk stack pohon kerja yang sengaja dihentikan, pastikan terlebih dahulu bahwa penghentian terakhirnya
mempertahankan infrastruktur. Dapatkan tinjauan mulai baru pada status terhenti
tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu kali start untuk penghentian tersebut. Generasi
aplikasi pertama yang terkonfirmasi menetapkan tanda terima SDK. Jika balasan
hilang, periksa status yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola
HMR-nya sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk
satu kali start yang ditinjau.

`omnitron --json sdk status` melaporkan origin aktif dan jumlah impor terverifikasi.
Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada terhadap generasi
pemilik saat ini.
Setelah menghentikan aplikasi yang menggunakan SDK dev, pilih perintah yang sesuai dengan distribusi dalam lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi terinstal dan SHA-512 cocok dengan lockfile registri yang dibekukan. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, berkas paket terinstal, dan dependensi framework transitif cocok. |

Atur `omnitron.release.frameworkInput` di manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut bagi build rilis. Untuk rilis vendored, sertakan revisi framework lengkap dengan `--omni-commit` dan repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum menginstal proyek. Gunakan `omnitron sdk recover` jika peralihan distribusi terputus.

## Membangun ulang artefak {#rebuilding-an-artifact}

Build yang ditargetkan menyelesaikan nama stack yang sama dengan daemon. Ia membaca
`omnitron.stacks.json` dari direktori terdaftar di checkout bersih,
lalu menerapkan deklarasi dari berkas ekosistem dengan prioritas lebih tinggi jika terjadi bentrokan nama.
Pemilihan artefak, program migrasi basis data, dan berkas statis gateway
menggunakan peta hasil resolusi tersebut. Berkas stack yang tidak valid akan menghentikan build.

Daftarkan direktori yang berisi konfigurasi ekosistem. Builder
mengkloning seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini
dari jalur terdaftarnya. Dimulai dari sana, ia mencari `pnpm-lock.yaml` terdekat
yang di-commit hingga ke root repositori. Direktori lockfile tersebut memiliki
instalasi dependensi, build ruang kerja, dan gate. Konfigurasi bersarang dapat
berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di
`project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi
bootstrap. Selama pemaketan, builder menyelesaikan titik masuk publiknya
di dalam graf aplikasi terinstal. Dependensi Titan yang hanya disediakan oleh
ruang kerja induk akan gagal pada pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang telah di-check-in
dan manajer paket yang disematkan. Stempel waktu build dalam paket framework yang bersih adalah
waktu commit; catatan rilis merekam kapan build benar-benar dijalankan. Ekspor sumber
tanpa metadata Git dapat menyediakan `SOURCE_DATE_EPOCH` dalam satuan detik Unix bulat
untuk stempel build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan
dipaketkan secara independen serta memverifikasi bahwa mengubah isi berkas atau izin eksekusi
akan mengubah hash tersebut.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hal tersebut tidak dengan sendirinya mengidentifikasi
proses yang sedang berjalan, atau membuktikan bahwa dependensi native yang dibangun untuk macOS dapat berjalan di
Linux. Gunakan tanda terima peluncuran dan runtime tujuan saat memeriksa sebuah stack.

### Memilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artefak, dan pemangkasan menggunakan
`OMNITRON_RELEASES_DIR` yang sama. Tanpanya, rilis disimpan di
`$OMNITRON_HOME/releases` (bawaan: `~/.omnitron/releases`). Atur variabel ini di
lingkungan pengontrol dan CLI untuk menempatkan checkout sumber,
dependensi build terinstal, log, dan artefak pada disk khusus.

Buat direktori pada disk build yang terpasang terlebih dahulu. Misalnya:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus berupa jalur absolut dan sudah ada. Disk yang tidak tersedia
menggagalkan operasi; Omnitron tidak membuat jalur mount pengganti atau beralih
ke disk sistem. Output build sementara menggunakan direktori privat unik
di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows).
Setiap proses anak menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan
pembatalan akan menghapusnya. Penghentian proses build secara mendadak dapat meninggalkan
data sementara. Jaga agar root sementara tetap pendek ketika pengujian membuat soket
Unix. `--keep-source` mempertahankan checkout sumber, tetapi bukan berkas sementara.

Pemilihan penyimpanan adalah milik host. Override lingkungan per-build tidak dapat
mengubah jalur ini. Mengubah direktori tidak memigrasikan katalog yang ada:
pertahankan artefak dan pendaftarannya, serta koordinasikan setiap relokasi dengan
build dan penerapan yang aktif. Pengontrol yang sedang berjalan harus menerima pengaturan
yang sama melalui aktivasi normalnya yang telah ditinjau.

### Mengkualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Instal dependensi di setiap checkout menggunakan target Node dan versi pnpm
yang disematkan oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke seluruh
`node_modules` milik checkout lain juga menggunakan kembali status dan tautan ruang kerja
checkout tersebut; lockfile yang cocok saja tidak menjadikannya instalasi checkout ini.
Sebagai gantinya, bagikan [penyimpanan beralamat konten](https://pnpm.io/symlinked-node-modules-structure)
milik manajer paket. Pada checkout baru, jalankan pemeriksaan proyek yang dideklarasikan secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi ketika penyimpanan sudah berisi setiap paket yang
diperlukan. Paket yang hilang adalah prasyarat yang gagal. Pertahankan lockfile, pemeriksaan
integritas arsip, dan skrip build yang diizinkan tetap utuh. Menjalankan biner pengujian dasar
secara langsung dapat membantu mendiagnosis kegagalan, tetapi tidak membuktikan bahwa titik masuk
manajer paket normal telah lulus. Dependensi native harus cocok dengan Node,
sistem operasi, dan arsitektur yang dipilih.

Pemeriksaan salinan kerja mencakup berkas yang ada selama proses tersebut. Untuk rilis,
commit sumber yang dimaksud dan gunakan builder yang ada. Ia membuat klon baru,
menginstal dari lockfile yang dibekukan, serta mencatat gate dan artefak yang dideklarasikan.
Untuk arsip framework vendored, sertakan revisi sumber lengkapnya dan repositori lokal
yang memuatnya; builder mereproduksi dan memverifikasi byte-nya.
Reproduksi mengeksekusi `pnpm run build` yang dideklarasikan framework, termasuk setiap
langkah pembuatan/deklarasi tambahan, dengan pembacaan cache Turbo dinonaktifkan. Ini tidak
menggantikannya dengan daftar tugas parsial. Hasilnya harus cocok dengan SHA-512 setiap arsip
yang di-commit sebelum instalasi aplikasi atau gate dijalankan.
Repositori Git lokal adalah sumber yang didukung dan tidak memerlukan push.

Build paket SDK saat ini menyelesaikan kompilator dari lockfile ruang kerja. Untuk
SDK historis, simpan alat build yang diperlukan oleh revisi tersebut di `PATH`
builder terisolasi. Jika skrip build-nya memanggil `npx`, sertakan CLI npm yang dibundel
dengan distribusi Node.js yang disematkan. Jalankan build paket yang dideklarasikan dalam
image yang sama, dengan `PATH` dan kebijakan jaringan yang sama, sebelum mengkualifikasi rilis
lengkap. Tanda terima untuk build lengkap mengidentifikasi artefak yang dihasilkan.

Direktori pengontrol yang terisolasi menjaga pendaftaran dan output kualifikasi tetap terpisah
dari registri pengontrol yang sedang berjalan. Buat direktori baru untuk percobaan tersebut,
biarkan daemon-nya dalam keadaan berhenti, dan gunakan direktori yang sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat bersarang di dalam
monorepo. Deklarasikan gate melalui `omnitron.release.gates` di `package.json`
ruang kerja atau `scripts/gates.mjs` yang sudah ada, jangan pernah keduanya. Tanpa keduanya,
manifes mencatat `not-run`; sebuah artefak bukanlah bukti bahwa pengujian telah lulus.
`OMNITRON_HOME` mengisolasi status pengontrol, bukan basis data pengujian, port aplikasi,
atau layanan eksternal. Konfigurasikan hal-hal tersebut secara terpisah untuk pemeriksaan proyek.

### Pertahankan semantik resolusi pengelola paket {#keep-package-manager-resolution-semantics}

Rilis yang telah diperiksa mempertahankan graf dependensi produksi yang diinstal dari
lockfile bekunya. Penggunaan ulang build melakukan hash terhadap aturan override pnpm
yang berlaku, urutannya, dan isi arsip override lokal. Oleh karena itu, file
berkualifikasi versi, alias, pemilih khusus induk, dan penghapusan dependensi
berpartisipasi dalam identitas build yang sama tanpa dikonversi ke aturan pengelola
paket lain. Mengubah byte arsip pada jalur yang sama akan membatalkan penggunaan ulang;
checkout yang identik pada jalur sementara lain tidak membatalkannya. Arsip override
lokal harus tetap berada di dalam workspace yang dipilih dan mempertahankan byte yang
telah diverifikasi.

Bundel sumber yang dapat diinstal dengan npm merupakan keluaran yang berbeda. Bentuk
override yang didukungnya lebih sempit. Secara khusus, `parent>child` pada pnpm
menargetkan turunan langsung, sedangkan override bersarang pada npm juga memengaruhi
turunan yang lebih dalam. Omnitron menolak konversi yang tidak didukung daripada
memperluas efeknya. Arsip lokal berkualifikasi versi juga memerlukan jalur rilis yang
telah diperiksa:

```bash
omnitron release build <project>
```

Perintah ini memaketkan graf terinstal yang telah diverifikasi untuk target yang dipilih.
Ini tidak melonggarkan pemeriksaan admisi sumber, lockfile, arsip, maupun runtime. Lihat
[semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)
bawaan.

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi catatan asal-usul build publik di CLI, Console, dan manifes
yang diekspor. Gunakan Git credential helper atau SSH agent untuk autentikasi. Build
rilis menolak URL remote yang berisi informasi pengguna HTTP, kata sandi, parameter kueri,
atau fragmen sebelum melakukan kloning atau mencatat alamat tersebut. Nama pengguna SSH
biasa dan jalur repositori lokal tetap didukung.

Manifes yang sudah ada tetapi tidak aman atau cacat dilaporkan sebagai **invalid manifest**,
disertai alasan penolakan yang aman; manifes tersebut tidak ditampilkan sebagai build
yang belum selesai. Katalog menahan metadata mentahnya, termasuk manifes produser yang
tertanam. Admisi memeriksa identitas yang sama tanpa mengubah byte yang disematkan. Pulihkan
manifes asli yang telah diverifikasi atau buat rilis baru dengan remote tanpa kredensial;
mengedit manifes yang dipilih akan membatalkan digest-nya.

### Operasi proyek independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build** di Console. Keduanya mengirim ke layanan Netron yang sama. ID pekerjaan yang dikembalikan mengidentifikasi pekerjaan tersebut di seluruh klien. Menutup klien akan membiarkan pekerjaan tetap berada di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terinstal, slot build, dan dukungan publikasi. Dialog build di Console membaca kapabilitas yang sama dan menghormati controller lama yang hanya memiliki satu builder eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan. Pengiriman duplikat ditolak dengan menyertakan ID pekerjaan yang sudah ada. Gunakan ID tersebut untuk mengikuti atau membatalkan pekerjaan. Secara default, controller memulai hingga dua build, atau satu pada builder ber-CPU tunggal. Atur `releaseBuildConcurrency` pada konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan pekerjaan dalam antrean akan menghapusnya sebelum instalasi atau eksekusi. Setiap pekerjaan yang sedang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya sendiri.

Pekerjaan yang mengantre dan sedang berjalan muncul di tampilan **Releases** proyek. Workspace global menampilkan pekerjaan aktif di seluruh proyek. Operator dapat membatalkan satu pekerjaan. Viewer dapat memeriksa progresnya. Override environment memerlukan akses administrator. Riwayat pekerjaan menyimpan nama environment dan menghilangkan nilainya. Setelah controller dimulai ulang, manifes akhir memulihkan hasilnya. Pekerjaan yang tidak lengkap diidentifikasi sebagai terhenti (interrupted) dan tersedia untuk diperiksa. Gunakan pengiriman baru untuk mencobanya lagi.

#### Men-deploy rilis yang memenuhi syarat {#deploy-a-qualified-release}

Lakukan build pada mesin yang sesuai dengan target eksekusi, termasuk executable Node, ABI, dan libc. Titik masuk latar depan `release build` mendukung builder CI terisolasi tanpa controller yang berjalan. Penyimpanan rilis bersama yang kompatibel dengan S3 dan telah dikonfigurasi membawa rilis yang memenuhi syarat antara builder dan controller. Indeks dipublikasikan setelah semua byte tiba. Penulis saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan conditional S3 PUT. Publisher bersamaan dengan build berbeda di bawah ID yang sama tidak dapat menimpa payload yang menang. Pengukuran bersamaan dari build yang sama digabungkan terhadap indeks saat ini. Pembaca memverifikasi setiap payload dan manifes sebelum menginstal rilis.

Tingkatkan controller yang memublikasikan atau menarik dari penyimpanan bersama sebelum mengaktifkan penulisan format 2. Pembaca saat ini juga menerima format 1. Indeks lama yang tidak diubah tetap berada dalam format 1. Memperbarui isinya atau menjalankan perbaikan akan memublikasikan snapshot format 2 yang telah diverifikasi. Aplikasi yang sudah terinstal menggunakan pilihan lokalnya. Endpoint S3 harus mendukung conditional PUT dan ETag yang kuat.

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

**Releases → Build a release** menawarkan **Publish verified build to shared store** saat controller mengumumkan tujuan yang telah dikonfigurasi. Kedua klien mengirimkan pekerjaan yang sama. Publikasi dimulai setelah semua gerbang lolos dan artefak yang diminta selesai di-build. Tanda terima akhir mencakup SHA-256 indeks. Jika controller kehilangan balasan, periksa pekerjaan dan gunakan `release push <id>` untuk merekonsiliasi build yang selesai. Builder terisolasi tetap dapat menjalankan build latar depan dan memublikasikan direktori yang telah diperiksa dengan `release push` dari mesin yang terkonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID rilis persis. Pemeriksaan awal bersifat hanya-baca. **Fetch and verify** mentransfer rilis yang belum ada ke dalam katalog controller dan mengulangi admisi target. Persiapan juga menyiapkan arsip yang terinstal untuk stack lokal. Operator pada stack berbeda yang meminta rilis yang sama berbagi unduhan tersebut. Direktori lokal yang tidak lengkap tetap dibiarkan utuh untuk investigasi. Perintah eksplisit `stack start --release` dapat mengambil langsung dari penyimpanan yang dikonfigurasi. Pemulihan otomatis menggunakan pilihan yang terinstal.

Selama proses start, CLI interaktif dan Console menampilkan perubahan observasi node dan aplikasi untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack sementara eksekusi berlanjut. Transfer yang selesai atau umpan progres yang tidak tersedia tidak menyelesaikan proses start. Setelah deployment, periksa tanda terima peluncuran dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi admisi dan start yang sama. Periksa kompatibilitas basis data dan simpan titik pemulihan khusus stack saat migrasi mengubah data yang persisten.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node yang terpisah, proyek melakukan deployment secara independen. Deployment immutable menunggu hingga lima menit untuk penulis yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 dalam deklarasi stack. Nilai nol langsung melaporkan kontensi. `stack progress` dan tampilan deployment Console menampilkan node yang ditempati dan stack yang memegangnya. Node lain yang sudah diperoleh akan dilepaskan selama menunggu. Pemeriksaan admisi baru mendahului mutasi pertama setelah kontensi. Perintah remote yang belum terselesaikan memerlukan inspeksi. Semua node target harus dapat dijangkau untuk memperoleh lease-nya bagi deployment immutable.

Desain control-plane menjelaskan batas kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multiproyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa asal-usul migrasi {#inspect-migration-provenance}

Artefak aplikasi mencatat paket Git pemiliknya di
`artifacts[].packageSource`. Peta `migrations` mengidentifikasi file migrasi yang
dilacak; `migrationPrograms` mengidentifikasi modul entri yang dideklarasikan secara
eksplisit, termasuk registri yang nama filenya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat jalur sumber, Git blob, dan SHA-256, serta
jalur terkompilasi dan SHA-256 dari closure yang benar-benar dipaketkan. Builder
menggunakan kepemilikan basis data dan override stack yang sama seperti deployment.
Dengan `--for <stack>`, builder mencatat deklarasi stack tersebut. Tanpa stack yang
dipilih, builder menggabungkan stack yang dikonfigurasi dan menolak binding yang
bertentangan. Builder memverifikasi file fisik dan byte sumber yang telah di-commit
tanpa mengeksekusi kode aplikasi atau migrasi.

Asal-usul program tidak membuktikan migrasi mana yang telah dijalankan di dalam basis
data, dan tidak pula menginventarisasi setiap file sumber yang diimpor. Registri dapat
berubah saat menambahkan migrasi; sidik jarinya terpisah dari peta file migrasi yang
immutable. Runner Kysera bersama tetap bertanggung jawab membandingkan isi migrasi
yang diterapkan dengan riwayat basis data. Aplikasi yang diimpor mempertahankan catatan
produser. Catatan yang hilang pada artefak lama berarti **unknown** (tidak diketahui),
dan peta file migrasi yang kosong tidak membuktikan tidak adanya program migrasi.

### Periksa arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik masuk publik `@omnitron-dev/omnitron/release-archive` saat perkakas perlu
memeriksa modul terkompilasi, biner native, atau aset statis secara luring:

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

Dapatkan `trustedManifestSha256` dari pilihan rilis yang telah ditinjau, secara terpisah
dari penyimpanan yang diperiksa. Hasilnya mencakup artefak konsumen, produser dan target
aslinya, closure yang telah diverifikasi, serta ukuran dan SHA-256 setiap file yang
diminta. Penyimpanan default dapat di-override dengan `releasesRoot`.

Inspeksi menggunakan kembali pemuatan rilis, ekstraksi terbatas, dan verifikasi closure
penuh. Inspeksi menerima target yang berbeda dari mesin inspeksi dan tidak pernah
mengimpor kode aplikasi, menjalankan owner, atau mencatat instalasi. File yang diminta
harus berupa anggota reguler fisik. Hashing dilakukan secara streaming;
`includeContents` mengaktifkan penyertaan konten paling banyak 4 MiB per file dan 16 MiB
per permintaan. Maksimal terdapat 64 file yang diminta, selain entri peluncuran. Salinan
sementara privat dihapus baik saat berhasil maupun gagal. Batas sumber daya milik
verifikator pohon penuh yang ada tetap berlaku.

Ini membuktikan integritas terhadap manifes tepercaya, bukan izin deployment, kelulusan
gerbang rilis, perilaku aplikasi, atau keamanan migrasi. Arsip lama tanpa catatan
peluncuran terkompilasi, closure, atau target akan ditolak. Pemuat bersama memverifikasi
semua arsip dalam rilis yang dipilih, sehingga artefak saudara yang tidak ada atau rusak
juga akan menolak inspeksi.

### Sesuaikan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang telah diperiksa berisi kode terkompilasi, dependensi produksi,
paket opsional yang terpasang, dan peer yang telah diselesaikan. Bangun arsip tersebut dengan
sistem operasi, arsitektur, biner Node, dan libc target. `omnitron release show <release>` dan
**Releases → Built with** menampilkan target tersebut. Manifes yang lebih lama menampilkan
*Target not recorded*. Keluaran JSON juga menyertakan digest executable Node.

Aplikasi memiliki SDK lengkap dan adaptor bootstrap-nya sendiri. Instalasi lokal dan jarak jauh
mempertahankan grafik dependensi terarsip yang sama: byte paket, peer,
dependensi opsional, dan identitas modul tetap sama seperti yang diterima oleh build.
Owner yang diperbarui secara independen menyediakan supervisi proses dan executable Node yang persis sama;
ia tidak menggantikan paket Titan maupun Omnitron milik aplikasi.
Commit SDK aplikasi dan commit owner merupakan identitas yang terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi closure yang sama.
Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri peluncuran terkompilasi,
grafik paket privat, payload lengkap, target, serta opsi Node yang diizinkan. Pengiriman yang diperiksa
berjalan secara luring, tanpa memasang dependensi atau mengikat ulang grafik.
Ketidakcocokan akan menolak operasi beserta penyebabnya; bangun ulang untuk target yang diperlukan
atau perbaiki input yang dideklarasikan alih-alih memodifikasi arsip yang sudah terpasang.

Admisi jarak jauh dan pengiriman yang diperiksa menggunakan probe owner native terautentikasi
yang sama. Probe ini memverifikasi supervisor terdaftar, proses yang berjalan, runtime tersegel, serta
protokol eksekusi residen Netron privat versi 1. Probe mengukur target menggunakan
executable Node milik owner yang sebenarnya, secara independen dari controller dan shell
login SSH. Admisi membandingkan platform, arsitektur, versi Node, ABI native,
SHA-256 executable, dan libc terhadap produsen masing-masing artefak. Commit kerangka kerja yang cocok
tidak dapat menggantikan bukti ini; commit kerangka kerja yang berbeda tetap valid.

Backend penerima menyediakan ekstraktor dari runtime yang telah diatestasi;
owner menyediakan pengikatan eksekusi. ID owner, PID, dan epoch controller
diperiksa sebelum pengiriman, pendaftaran, dan mulai dijalankan.
Protokol yang tidak dikenal, daemon yang terkopel, atau grant yang berubah akan menolak operasi.
Pemeriksaan ini menjaga persyaratan peran dan pembatasan penerima (recipient-fencing) yang ada;
pemeriksaan ini bukan transaksi lintas node. Owner yang lebih lama dapat menjalankan SDK
milik aplikasinya sendiri yang kompatibel tanpa mengklaim kapabilitas tanda terima peluncuran yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus cocok dengan
nilai yang tercatat di dalam arsip. Jalur modul tambahan, loader, dan preload tidak dapat
diatestasi. Setelah dimulai, owner memverifikasi titik masuk aplikasi, runtime, dan
pohon berkas yang terpasang. Tanda terima peluncuran memungkinkan CLI dan Console membedakan riwayat
pengiriman dari rilis yang benar-benar sedang dijalankan oleh sebuah proses.

### Menafsirkan start jarak jauh setelah balasan hilang {#remote-start-evidence}

Koneksi yang terputus menyisakan dua pertanyaan terpisah. Apakah node penerima sudah memulai aplikasi? Dapatkah controller memastikan rilis mana yang sedang berjalan? Periksa tanda terima peluncuran milik penerima, jumlah aplikasi yang daring, dan kesehatan aplikasi sebelum mengulangi start.

**Tersedia di 0.4.16.** Controller dapat membaca diagnostik terlingkup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda, batas waktu habis, koneksi daemon yang terputus, dan konfigurasi yang berubah. Start parsial dapat menyertakan jumlah aplikasi yang daring. Keluaran CLI mentah tetap berada di node penerima. [Implementasi](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

Pada revisi sumber yang sama, provisioning dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Proses ini memeriksa identitas kontainer yang sama dan hasil provisioning lengkap sebelum instalasi aplikasi. [Perubahan provisioning](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Sematkan stack lokal {#pin-a-local-stack}

Stack lokal dapat menjaga kode aplikasinya tetap terpisah dari checkout pengembang.
Rilis yang dipilih mengidentifikasi arsip dan manifes yang digunakan untuk start di masa mendatang.
Konfigurasi proyek yang terdaftar tetap menyediakan direktori kerja,
lingkungan, lokasi data, dan infrastrukturnya. Stack yang belum pernah memilih
rilis akan tetap dimulai dari working tree-nya.

Admisi membandingkan input sumber konfigurasi dengan commit rilis.
Impor relatif dapat menjangkau konfigurasi selevel atau berkas bersama di mana saja dalam
repositori yang sama; berkas tersebut dan direktori konfigurasi yang disertakan ikut
dalam pemeriksaan. Tautan simbolis yang digunakan beserta target yang diselesaikannya sama-sama diperiksa:
mengubah tautan saja tidak dapat secara diam-diam memilih konfigurasi lain dengan byte saat ini yang identik.
Setiap tautan yang digunakan harus dilacak, termasuk tautan di jalur direktori;
target yang diselesaikannya harus tetap berada di dalam repositori yang sama dan tidak boleh menjadi input sumber yang diabaikan.
Aturan yang sama berlaku untuk tautan yang digunakan oleh berkas konfigurasi yang disertakan.
Tautan yang tidak dilacak atau keluar dari batas, target yang diabaikan, kode yang diimpor dari luar repositori,
dan sumber di dalam submodul Git tanpa pengikatan terverifikasinya sendiri akan menolak admisi.

Kesalahan inventaris input menghentikan persiapan; kesalahan tersebut tidak secara diam-diam mengurangi himpunan
berkas yang diperiksa. Berkas runtime biasa yang diabaikan, seperti rahasia lokal mesin yang dibaca
secara eksplisit oleh konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi
terhadap commit rilis. Pengecualian ini tidak membuat kode impor yang diabaikan atau
target yang diabaikan dari symlink yang digunakan menjadi dapat diterima. Tanda terima sumber tidak mengatestasi setiap
berkas eksternal atau layanan yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi
   memerlukan entri yang dikemas dan grafik dependensi produksi yang lengkap. Aplikasi
   bootstrap harus menyelesaikan adaptor Titan dan Omnitron yang kompatibel miliknya sendiri. Secara bawaan
   bootstrap yang dikemas adalah `dist/bootstrap.js`. Atur `releaseEntry` milik aplikasi
   untuk memilih berkas JavaScript terkompilasi yang berbeda di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`.
   Persiapan memverifikasi arsip dan menyiapkannya di direktori privat.
   Proses ini dapat berjalan saat stack melayani lalu lintas. Persiapan yang berhasil dapat
   melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`. Berkas-berkas
   sudah siap, tetapi aplikasi yang aktif masih menggunakan kode sebelumnya.
   Untuk stack lokal yang dimiliki secara independen, `declarations: "refresh-required"`
   berarti controller memerlukan deklarasi dari kandidat spesifik ini sebelum
   dapat meninjau preservasi. Administrator menjalankan
   `omnitron topology refresh <project> <stack> --release <release>` saat
   deployment saat ini melayani lalu lintas. Periksa setiap kegagalan pengambilan per aplikasi.
   Periksa admisi lagi dan jalankan `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` untuk meninjau sumber daya aktual sebelum
   menjadwalkan penghentian. Penempatan yang memerlukan penghentian tetap melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>`
   dan sepakati jendela pemeliharaan aplikasi. Untuk menjaga basis data dan
   kontainer stack lainnya tetap berjalan, tinjau
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu
   eksekusi mode yang sama dengan `--review <digest>`. Ini menghentikan aplikasi,
   menonaktifkan lanjut otomatis, dan menjaga kepemilikan infrastruktur serta
   rilis yang dipilih. Konfirmasi setiap tanda terima penghentian sebelum melanjutkan. Hilangkan
   `--keep-infrastructure` hanya ketika rencana yang ditinjau mencakup penghapusan kontainer.
   Simpan rilis sebelumnya atau working tree tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`. Verifikasi
   kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Start berikutnya
   yang biasa, termasuk pemulihan controller, memilih manifes yang sama. Muat ulang proyek
   mempertahankan entri rilis fisik.

Controller menyimpan ID yang dipilih dan SHA-256 manifes di SQLite. Owner
menjaga aplikasi tetap dibatasi (fenced) sementara definisinya berubah. Jika owner kehilangan
pengakuan (acknowledgement) selama pergantian, periksa stack sebelum mengeluarkan start
eksplisit untuk menyelesaikan operasi. Isi rilis yang berubah atau hilang memblokir peluncuran.

Sebelum menguji pemulihan crash controller, periksa bahwa
`execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan atau
memulai aplikasi akan membatalkan sertifikat sebelumnya. Crash sebelum
sertifikat berikutnya meninggalkan owner residen tetap melayani aplikasinya dan
supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah crash
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, pastikan aplikasi yang terdampak telah berhenti dan jalankan perintah
start yang sama dengan ID rilis sebelumnya. Jika sumber awalnya adalah
working tree, gunakan `omnitron stack start <project> <stack> --working-tree`.
Pilihan ini memengaruhi restart berikutnya. Migrasi basis data, penulisan eksternal, dan
event yang masuk selama waktu henti memerlukan rencana kompatibilitas dan pemulihan tersendiri.
Rollback kode tidak memulihkan data tersebut.

Penyematan lokal memerlukan owner eksekusi independen yang terhubung pada macOS atau Linux
dan digest executable Node yang dicatat saat waktu build. Alokasi yang dimiliki oleh controller lain
mengambil rilisnya dari controller tersebut. Gateway lokal yang melayani direktori statis
working-tree yang dapat diubah tidak dapat menggunakan pilihan rilis ini. Aplikasi yang
bergantung pada skrip atau symlink di luar arsip harus mengemas dependensi tersebut
sebelum dapat disematkan.

### Mengubah aplikasi pada stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan pemulaian eksplisit yang sama ketika stack lokal menambahkan atau menghapus aplikasi. Stack pengembangan yang tidak di-pin menggunakan kontrak owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengiklankan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan admisi rilis di Console menampilkan registrasi tertahan mana yang akan dipensiunkan. Owner yang lebih lama melaporkan peningkatan owner yang diperlukan sebelum rilis terpilih berubah.

1. Simpan konfigurasi, rilis, dan rencana pemulihan data sebelumnya. Siapkan konfigurasi dan rilis baru, termasuk arsip produser yang lengkap untuk setiap aplikasi yang diimpor. Hash skrip shared worker saja tidak mem-pin SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris tertahannya mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` ketika basis data dan kontainer lainnya harus tetap berjalan.
3. Mulai rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara persis, membuang pemantauan sumber (source watch) yang usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar graf target. Setelah itu, owner mengizinkan pemulaian normal sesuai urutan dependensi. Log, artifak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis dan kesehatan yang teramati pada setiap aplikasi. Setelah interupsi controller, periksa status owner yang sebenarnya dan coba ulang pemulaian yang dipilih secara eksplisit. Pemulihan dingin (cold recovery) membaca pilihan SQLite yang sama. Boot dan kelanjutan otomatis tidak pernah menghapus aplikasi yang dipertahankan dengan sendirinya.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan dibuat ulang dari artifak tersegel aslinya. Rencana yang usang, penghentian proses yang belum terkonfirmasi, operasi yang belum selesai, atau penulisan persisten (durable write) yang gagal akan memblokir transisi tersebut; hal itu tidak dianggap sebagai penghapusan yang berhasil.

Stack pengembangan yang terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama tetap mempertahankan graf produser tersegelnya. Memecah stack campuran yang sudah ada tetap memerlukan satu penghentian yang ditinjau untuk seluruh aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian atau pemilihan sumber per aplikasi secara persisten dan publik, serta tidak membuat peralihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terpengaruh.

### Mode pengembangan dan rilis terpilih {#development-mode-and-a-selected-release}

Stack lokal dapat menjalankan pohon kerja (working tree) terdaftarnya atau rilis terpilih. Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak berarti bahwa kode yang berjalan berasal dari checkout tersebut. Periksa identitas rilis dan titik masuk yang teramati pada setiap aplikasi. Server web statis yang dipaketkan tidak menjalankan Vite maupun menyediakan HMR; menyunting checkout tidak dapat memperbarui server tersebut.

Pilihan persisten saat ini berlaku untuk **seluruh stack**. `stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya dan memerlukan penghentian yang ditinjau pada stack tersebut. `project reread` mempertahankan rilis terpilih. Saat ini belum ada pengalihan per aplikasi yang persisten antara kode working tree dan kode rilis. Jangan mengganti payload terpasang atau mendefinisikan ulang entri owner secara privat untuk menyimulasikannya: hal tersebut melewati proses pemilihan dan dapat hilang saat pemulihan.

Transisi per aplikasi yang andal memerlukan pemilihan sumber persisten yang sama saat pemulaian, pembacaan ulang (reread), dan diagnostik, bersama dengan transisi owner yang dicakupkan pada aplikasi terpilih. Transisi tersebut harus mempertahankan identitas proses lainnya, bertahan terhadap interupsi controller, serta mempertahankan sumber sebelumnya untuk rollback. Hingga kontrak tersebut diimplementasikan dan terkualifikasi, stack yang berisi layanan ilmiah bersama atau layanan produksi tidak boleh dialihkan ke mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Konsumen dapat mem-pin satu aplikasi dari rilis produser yang dibangun secara independen. Rilis produser tersebut harus sudah tersedia di penyimpanan rilis controller. Dapatkan ID dan nilai `manifestSha256` persisnya dengan `omnitron --json release show <release-id>`; Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**. Catat kedua nilai tersebut dalam konfigurasi konsumen:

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

Bangun konsumen melalui perintah `omnitron release build` seperti biasa. Perintah ini memeriksa gerbang (gate) produser, ukuran dan digest arsip, entri beku (frozen entry), sumber paket, serta target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias konsumen mengubah nama aplikasi di dalam stack-nya; alias ini tidak membangun ulang arsip ataupun mengganti SDK produser. Konsumen membawa byte manifes produser yang persis beserta arsipnya, sehingga tetap mandiri jika rilis produser yang berdiri sendiri nantinya dihapus dari penyimpanan. Impor bersarang mempertahankan setiap referensi produser dan hasil gerbang independennya.

Di **Releases → Artifacts**, luaskan sumber aplikasi untuk melihat repositori dan commit produser, commit SDK, target, serta rantai manifesnya. Output teks dan JSON di CLI menampilkan asal per aplikasi yang sama. Bidang sumber tingkat atas milik konsumen tetap mendeskripsikan build miliknya sendiri. Ini adalah input build yang tercatat; pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** yang terverifikasi. Siapkan dan pilih rilis konsumen sebagaimana dijelaskan di atas. Eksekutabel Node, ABI, dan platform produser harus sesuai dengan execution owner lokal, serta adapter dan dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja bawaannya adalah paket yang terpasang. Nilai `cwd` eksplisit dapat menunjuk data eksternal yang dapat diubah, tetapi tidak boleh memasukkan kembali kode runtime atau dependensi dari checkout pengembangan. Entri `releaseFrom` juga tidak boleh menimpa `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan watcher.

Tahap persiapan memverifikasi kode tanpa mengeksekusi bootstrap produser. Detail prasyarat dan topologi tetap belum diketahui hingga deklarasinya tersedia melalui siklus hidup aplikasi yang normal; impor yang belum terselesaikan dilaporkan secara eksplisit. Saat mengganti rilis terpilih, pemeriksaan migrasi membandingkan paket produser yang sebenarnya dengan berkas migrasi yang ada. Provenans sebelumnya yang hilang atau migrasi yang sudah diterapkan namun berubah akan memblokir pembaruan.

Deployment jarak jauh untuk aplikasi yang diimpor ditolak sebelum perubahan penyediaan (provisioning) atau registrasi dilakukan. Deployment jarak jauh memerlukan deklarasi deployment yang ditangkap oleh produser dan owner jarak jauh yang kompatibel; impor lokal tidak memberikan kapabilitas tersebut. Owner lokal yang lebih lama mungkin menjalankan paket terverifikasi tanpa melaporkan tanda terima peluncuran (launch receipt). Rilis terpilih dan berkas yang diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artifak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika suatu layanan seperti gateway membutuhkan berkas yang dikirimkan di dalam artifak aplikasi. Misalnya, sebuah gateway dapat menyajikan direktori `dist/public` milik aplikasi yang di-pin bernama `web`:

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

Deklarasikan `web` di dalam `apps`. Tetapkan `enabled: false` ketika gateway menyajikan berkasnya dan stack tidak boleh memulai proses web. Pembangun rilis menyertakan artifak yang direferensikan, memeriksa deklarasi mount, dan mencatat setiap program migrasi yang dideklarasikan. Membangun rilis konsumen pertama tidak memerlukan stack yang berjalan maupun instalasi konsumen yang sudah ada.

Sebelum memulai stack, siapkan dan pilih rilis konsumen. Omnitron memverifikasi payload terpasang dan memasang (mount) direktorinya secara read-only pada `target`. Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum artifaknya terpasang.

### Membaca asal aplikasi yang sedang berjalan {#read-the-executing-applications-origin}

Aplikasi yang dipaketkan dapat menggunakan titik masuk publik `@omnitron-dev/omnitron/runtime` untuk mengaitkan output persistennya dengan byte yang diizinkan untuk peluncurannya. Bootstrap Omnitron yang normal menyuplai `RUNTIME_CONTEXT` melalui injeksi dependensi Titan sebelum provider eager diinisialisasi. Hal ini tidak menambahkan dependensi terhadap Omnitron pada Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terpasang, binding SDK, eksekutabel Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas produser dan konsumen bersama output baru. |
| `unavailable` | Lingkungan pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan provenans tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang cacat, payload yang berubah, atau runtime yang tidak cocok akan melempar `RuntimeOriginVerificationError`. Kegagalan tersebut tidak pernah berubah menjadi konteks `unavailable`. Proses turunan bootstrap yang terverifikasi harus memuat modul terkompilasi dari instalasi terperiksa yang sama. Pengembangan pada working tree tetap menggunakan jalur pemuatan biasanya.

Konteks terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256`, dan `observedAt`. Artifak yang diimpor mempertahankan rilis, manifes, arsip, commit proyek, dan commit SDK dari produser aslinya. Konsumen mencatat rilis terpilih dan alias aplikasi secara terpisah. Persiapan lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner yang kompatibel memverifikasi binding konsumen, CLI dan Console mengelompokkan aplikasinya di bawah rilis terpilih tersebut dan mempertahankan setiap produser asli pada bukti yang diperluas. Produser yang berbeda dalam satu rilis konsumen tidak akan disalahartikan sebagai deployment yang saling bertentangan. Bukti konsumen yang hilang atau cacat tidak pernah menjadi pilihan yang terkonfirmasi; tanda terima peluncuran lama tetap mempertahankan arti aslinya.
Impor jarak jauh tetap tunduk pada batasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload saat startup bukanlah tanda terima peluncuran process-owner ataupun verifikasi berkelanjutan atas memori yang sedang berjalan. Owner yang lebih lama dapat mengeksekusi aplikasi sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan kapabilitas owner yang tidak didukung.

Untuk skrip terkompilasi yang berdiri sendiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))` sebelum memulai pekerjaan. Pemanggilan ini memverifikasi entri skrip yang sebenarnya; variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah penggantinya. DTO peramban (browser) dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa mengimpor API sistem berkas atau proses. Penguraian (parsing) memvalidasi keenam bidang identitas tersebut; hal ini tidak mengizinkan artifak ataupun membuktikan bahwa pemanggil memberikan metadata yang benar.

Untuk pengumpul data (data collector), lakukan commit sesi ingesti dengan konteks ini sebelum membuka aliran eksternal, dan pertahankan identitas sesi tersebut melalui pemrosesan hilir. Jangan melabeli ulang baris historis atau pesan produser lain dengan runtime agregator saat ini. Pertahankan bukti historis yang tidak ada secara eksplisit.

### Memaketkan rilis spesifik proyek {#package-a-project-specific-release}

Gunakan titik masuk headless `@omnitron-dev/omnitron/release-archive` ketika suatu proyek menambahkan manifes bertanda tangan atau artifak natifnya sendiri. Isi direktori staging yang baru dengan berkas yang disetujui, lalu hasilkan hash sebelum menambahkan manifes Anda.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` menolak symlink. Penulis arsip juga mendukung tautan relatif internal untuk graf dependensi, mengurutkan entri, mempertahankan bit eksekutabel, dan menghapus stempel waktu sistem berkas. Pembuatan eksklusif melindungi rilis yang sudah ada ketika dua builder selesai pada saat yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan commit `pnpm-lock.yaml`-nya. Commit proyek yang dipilih menentukan bagaimana controller memperoleh framework.

- **Registri paket.** Deklarasikan `@omnitron-dev/omnitron` dalam importer workspace. Controller menyelesaikan konfigurasi registri proyek, memeriksa arsip asli terhadap digest SHA-512 lockfile, memverifikasi commit sumber umumnya, dan memeriksa file paket yang terpasang. Checkout Omnitron yang berdampingan tidak diperlukan. Arsip harus berisi `gitHead` lengkap; paket lama tanpa bukti tersebut tidak dapat menetapkan commit framework-nya. Kredensial registri menjadi bagian dari konfigurasi package manager, bukan manifes rilis.
- **Arsip framework yang di-commit.** Sebuah workspace dapat menyematkan tarball framework lokal di Git. Berikan commit sumber yang tepat dengan `--omni-commit <sha>`. Builder rilis secara independen membangun commit tersebut dari sumber yang dipilih, membandingkan isi paket dengan arsip, memeriksa digest SHA-512 lockfile-nya, dan memverifikasi file paket yang terpasang. Penyedia hosting atau nama cabang tidak wajib. Manifes yang ditulis oleh proyek pengguna tidak dapat menetapkan asal paket dengan sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace ke satu checkout Omnitron. Controller membangun paket tertaut dari salinan bersihnya. Mencampurkan paket framework tertaut dan registri akan menggagalkan build.

### Baca hasil build {#read-the-build-result}

Manifes yang disimpan berarti pengemasan telah selesai; hal itu tidak berarti rilis lolos pemeriksaannya. CLI dan Console menafsirkan hasil gate dan artefak yang tercatat yang sama. `release build` keluar dengan kode **0** hanya ketika setiap pemeriksaan yang tercatat lolos dan tidak ada artefak yang gagal, **1** untuk pemeriksaan atau artefak yang gagal, dan **2** ketika pemeriksaan tidak ada atau belum selesai (termasuk `--skip-gates`, batas waktu habis, dan pemeriksaan yang dihentikan paksa). Kegagalan diprioritaskan di atas pemeriksaan yang belum selesai. Sinyal dan pengecualian build sebelumnya mempertahankan kode keluar bukan nol yang biasa.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan gate atau artefak yang spesifik, dan mempertahankan ID rilis, manifes, log, serta hasil individualnya untuk diagnosis. Pemeriksaan build yang berhasil tidak mengotorisasi deployment: admisi tujuan, sumber, runtime, peran, dan siklus hidup tetap berjalan saat memilih rilis.

### Pilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah dua hal yang terpisah. Omnitron menggunakan Git alih-alih API penyedia hosting untuk memeriksa riwayat sumber. GitHub, GitLab, server privat, mirror, dan repositori lokal menggunakan kontrak yang sama. Repositori paket resmi adalah default yang disediakan oleh metadatanya, bukan persyaratan platform.

Simpan default proyek di samping gate rilisnya yang sudah ada dalam `package.json` workspace:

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

`repository` memilih sumber SDK yang sebenarnya. `ref` bersifat opsional: `refs/heads/...` lengkap mengharuskan commit yang tepat termasuk dalam cabang tersebut; `refs/tags/...` lengkap mengharuskannya cocok dengan tag tersebut. Menghilangkannya tidak menyiratkan `main`. Konfigurasi dibaca dari commit proyek yang dipilih. Pemilihan mengikuti satu urutan: override build, `omnitron.framework` yang di-commit, lalu metadata repositori paket framework yang dikunci. Paket lama tanpa metadata repositori menggunakan repositori yang dideklarasikan paket builder. Pengembangan tertaut menggunakan checkout tertautnya kecuali sumber eksplisit dipilih. Konfigurasi eksplisit yang tidak valid akan gagal alih-alih memilih sumber lain secara diam-diam.

Override per-build yang disengaja menggantikan pemilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau memberikan override lingkungan yang tidak kosong memerlukan sesi administrator saat ini dan maksud audit yang tahan lama sebelum build dimulai. Skrip sumber dan pengaturan lingkungan untuk Git, package manager, atau interpreter dapat mengeksekusi kode sebagai pengguna OS milik controller. Audit mencatat nama variabel lingkungan, tidak pernah nilainya. Objek lingkungan kosong bukan merupakan override. Operator tetap dapat membangun proyek terdaftar menggunakan pengaturan sumber yang di-commit dan lingkungan controller yang ada. CLI lokal beroperasi dengan akses pengguna OS pemanggil yang ada; validasi lingkungan tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir browser dapat memvalidasi permintaan yang sama dengan fungsi murni `parseFrameworkSource` dari `@omnitron-dev/omnitron/release-source`. Fungsi ini mengembalikan kontrak `FrameworkSource` dan menolak field yang tidak dikenal, ref yang ambigu, serta kredensial; fungsi ini tidak mengambil kode atau memberikan izin untuk membangun.

Dialog build Console menampilkan opsi yang sama di bawah **SDK source**. Build biasa tidak memerlukan field tambahan. CLI dan Console melaporkan repositori, ref, dan commit tepat yang dipilih dalam progres build. Override dicatat bersama permintaan build, dan manifes yang dihasilkan mempertahankan repositori yang diselesaikan, commit yang tepat, dan ref yang diperlukan. Console menonaktifkan override tanpa akses administrator saat ini atau ketika controller yang lebih lama tidak melaporkan dukungan; controller tersebut mempertahankan perilaku pemilihan sumber sebelumnya. Kredensial harus tetap berada di SSH agent atau credential helper Git; URL yang berisi kata sandi atau token HTTP ditolak sebelum mencatat permintaan.

Unduhan registri menggunakan konfigurasi, autentikasi, dan klien HTTP milik pnpm sendiri. Workspace bersih yang dipilih menyediakan `pnpm-workspace.yaml` dan `.npmrc`; konfigurasi pengguna menyediakan kredensial, termasuk perintah `tokenHelper` khusus pengguna. Registri cakupan, TLS, dan opsi proxy mengikuti prioritas yang sama dengan instalasi beku. Verifikasi unduhan tidak pernah mengeksekusi siklus hidup paket atau hook `.pnpmfile`. Byte terkompresi asli harus cocok dengan SHA-512 yang di-commit sebelum isinya dapat menetapkan identitas paket.

Jalankan controller di lingkungan biasa tanpa pengalihan repositori/objek Git seperti `GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak override ini karena dapat mengubah repositori mana yang diperiksa. Eksekutor rilis mewarisi kunci lingkungan sekitar. Permintaan registri internal yang memerlukan penghapusan kunci ditolak sebelum memulai worker; lingkungan parsial tidak diperlakukan sebagai lingkungan proses yang terisolasi. Credential helper Git dan konfigurasi SSH tetap tersedia.

### Bangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal proyek terdaftar menyediakan commit yang dipilih; layanan hosting proyek yang dapat dijangkau tidak diperlukan untuk mengkloning input lokal tersebut. Gunakan repositori SDK lokal secara eksplisit ketika commit-nya hanya tersedia di mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder tetap membuat klon bersih, melakukan instalasi beku dan gate yang dideklarasikan, serta memverifikasi isi arsip. Dependensi yang disiapkan atau registri yang dapat diakses diperlukan; memilih Git lokal tidak membuat paket yang hilang menjadi tersedia. Untuk build yang sepenuhnya offline, siapkan dependensi tersebut dan fixture gate apa pun terlebih dahulu.

Publikasi sumber adalah pengamatan terpisah pada waktu build. Repositori lokal dapat menjadi input build yang valid tanpa dipublikasikan secara jarak jauh. Kegagalan jaringan atau silsilah yang tidak tersedia berstatus **unverified**, bukan bukti bahwa sebuah commit belum dipublikasikan. Cabang pelacakan jarak jauh yang di-cache saja tidak menetapkan publikasi. Kebijakan `release.requireOnRemote` milik stack memutuskan apakah publikasi jarak jauh yang terkonfirmasi diperlukan untuk deployment. Jika dihilangkan atau `false`, publikasi bukan prasyarat; rilis tetap harus memenuhi setiap persyaratan lainnya. Nilai `true` eksplisit tetap diberlakukan, termasuk untuk produsen yang diimpor. Override sumber tidak melewati gate, pemeriksaan checksum, atau kebijakan tersebut. Status ini tidak pernah menunjukkan di mana aplikasi berjalan. Penggunaan offline juga mengharuskan sumber yang dipilih, dependensi, dan gate yang dideklarasikan tersedia di lingkungan tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show` mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI untuk memeriksa versi npm yang tercatat dan digest integritas. Pada stack jarak jauh, rilis registri memerlukan pemilik eksekusi yang terverifikasi dan target Node yang kompatibel. SDK aplikasinya tetap menjadi graf terkemas yang tepat yang diidentifikasi oleh produsen; tidak harus berbagi commit SDK milik pemilik. Pembaruan backend saja dapat membiarkan pemilik yang lebih lama tetap bertanggung jawab atas aplikasi.

Admisi rilis memperoleh bukti asli melalui kredensial SSH terdaftar, verifikasi host, dan endpoint Netron privat yang sama dengan instalasi. Ia tidak menyimpulkan kompatibilitas dari versi daemon publik atau menuntut agar aplikasi menggunakan SDK controller. Pemeriksaan pemilik terkelola jarak jauh saat ini mendukung instalasi systemd Linux; instalasi lokal memverifikasi pemilik residen dan executable aslinya di host lokal. Pemilik yang berubah atau pemberian izin controller membatalkan bukti. Pemilik yang tidak tersedia, target tidak lengkap, atau daemon yang terkopel menghasilkan penolakan sebelum migrasi atau restart aplikasi apa pun. Perbaiki kondisi yang dinyatakan dan ulangi pemeriksaan rilis; mengubah stempel build tidak menetapkan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi build. Untuk sumber tertaut, `--omni-commit` memilih revisi. Untuk paket registri, opsi ini memeriksa commit tepat yang sudah disematkan oleh arsipnya.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` menyertakan bundel statis untuk lingkungan gateway stack tersebut. Deployment mempertahankan direktori build yang di-mount oleh gateway yang sedang berjalan dan yang dihentikan, termasuk gateway lama yang me-mount build secara langsung. Tautan `current-<project>-<stack>` yang hilang tidak mengidentifikasi build lain: mount asli tetap terlindungi dari pembersihan retensi. Tab browser yang ada tetap mempertahankan akses ke aset berbasis hash kontennya ketika build baru dipublikasikan.

`--keep-source` mempertahankan klon build setelah berhasil. `--skip-gates` mencatat gate sebagai tidak dijalankan; ini tidak menghasilkan rilis terverifikasi yang cocok untuk stack yang memerlukan gate tersebut.

Untuk menjalankan pemeriksaan workspace yang sudah ada sebagai gate rilis, deklarasikan nama skripnya dalam `package.json` workspace. Misalnya, atur `"omnitron": {"release": {"gates": ["typecheck", "test"]}}` ketika kedua skrip ada. Masing-masing dijalankan melalui `pnpm run` secara berurutan. Skrip yang gagal atau terhenti membuat setiap gate berikutnya ditandai `not-run`. Gunakan satu definisi gate per workspace. Proyek yang menyediakan daftar ini sekaligus `scripts/gates.mjs` akan gagal validasi.

Baca hasil gate dan daftar artefak sebelum deployment. Manifes menjelaskan apa yang dibangun; jejak audit daemon menjelaskan rilis mana yang diambil oleh sebuah stack.

## Memahami apa yang dibangun dan apa yang sedang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Rilis adalah build tersimpan yang dapat
diterapkan ke beberapa stack; membangun atau mengunduhnya tidak menjalankan aplikasi
apa pun. Pisahkan pengamatan berikut:

| Bukti | Apa yang dipastikan |
| --- | --- |
| Manifes rilis | Commit sumber, gate build, dan artifak yang dipaketkan |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment tercatat terakhir | Rekaman audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat saat waktu build; build baru melakukan kueri ke origin yang dideklarasikan |

Di Console, pilih proyek lalu buka **Releases**. **Deployment state** mencantumkan
daftar stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi, dan deployment
tercatat terakhir. Tampilan yang sama muncul pada detail rilis dan detail stack.
Tautan stack dan rilis menghubungkan tampilan-tampilan ini. Daftar artifak menghitung
penyimpanan pada controller, di dalam filter proyek yang dipilih. Daftar ini bukan
jumlah deployment yang aktif. **High host load** mencatat rata-rata beban lima menit
host build di atas jumlah inti CPU-nya saat pemeriksaan selesai; hasil gate tetap
terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6` menggambarkan
dua stack terkonfigurasi dengan hanya stack jarak jauh yang sedang berjalan. Rilis
historis di samping `test` tidak membuktikan bahwa proses-proses tersebut masih
menggunakan build itu setelah pembaruan berikutnya. Owner yang telah diperbarui
melaporkan tanda terima peluncuran terverifikasi: ID rilis, SHA-256 manifes asli,
SHA-256 artifak, ID peluncuran, dan waktu verifikasi menyertai setiap pengamatan
proses. Console menampilkan **Launch release verified** hanya ketika setiap aplikasi
yang diamati sedang berjalan memiliki bukti peluncuran yang lengkap dan konsisten.
Peer yang hilang, owner lama, manifes yang berkonflik, dan rilis campuran tetap
ditampilkan secara eksplisit. Tanda terima mengidentifikasi artifak yang diterima saat
peluncuran; tanda terima ini tidak terus-menerus memeriksa kode yang sudah dimuat ke
dalam memori. Jangan pernah menyimpulkan identitas peluncuran dari rekaman audit
terakhir, nama direktori, atau penanda build-cache. Node yang tidak dapat dijangkau
atau permintaan inventaris yang gagal tetap berstatus tidak diketahui, bukan berhenti
atau kosong. Tanda terima peluncuran memercayai node, process owner-nya, dan sistem
berkas lokal; tanda terima tersebut bukan atestasi jarak jauh yang ditandatangani
untuk melawan host yang disusupi atau proses lain dengan hak akses pengguna OS yang
sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara terpisah dari `launchId`
pada tanda terimanya. Pembaca bersama mengharuskan keduanya cocok ketika owner
menyertakan generation. Hal ini mencakup thread worker, pool proses, dan aplikasi
khusus worker yang tidak memiliki satu PID utama; `pid: null` tidak berarti aplikasi
semacam itu berhenti. Penggantian child membatalkan validitas tanda terima saat ini.
Untuk aplikasi yang terpasang, penggantian otomatis mengulang verifikasi executable
asli dan lingkungan loader sebelum melakukan spawn. Setelah keanggotaan stabil, owner
memeriksa rilis yang terpasang lagi dan hanya mengonfirmasi child supervisor dan worker
pool yang benar-benar hidup serta diamati sepanjang pemeriksaan tersebut. Berkas yang
berubah, admisi yang gagal, worker yang hilang, atau penghentian bersamaan membuat
alasannya tetap berstatus **unreported** secara eksplisit. Oleh karena itu, daur ulang
worker yang normal dapat memperoleh kembali tanda terima terverifikasi tanpa memulai
ulang seluruh aplikasi. Pengubahan ukuran yang baru selesai sebagian dapat mengonfirmasi
anggota yang sebenarnya; kesiapan dan jumlah worker yang diminta tetap menjadi
pengamatan terpisah.

Generation yang usang atau rusak tidak dapat diselamatkan oleh PID bernilai positif.
Owner yang lebih lama tanpa generation mempertahankan pembacaan berbasis PID-nya;
aplikasi tanpa PID utama tetap berstatus **unreported** hingga owner yang diperbarui
dapat mengamati peluncurannya. Pembaruan backend saja tidak dapat menciptakan bukti
yang hilang ini. Untuk stack terdistribusi, setiap replika fisik membawa generation
dan tanda terimanya sendiri; baris agregat tidak pernah menggantikan replika yang
tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah baca-saja ini menggunakan model yang sama seperti Console. Kode keluar `0`
berarti pengamatan yang tersedia menyelesaikan laporan; `2` berarti bukti tidak
lengkap, termasuk rilis saat ini yang tidak dilaporkan atau riwayat/inventaris yang
tidak tersedia; `1` berarti kegagalan perintah. JSON memisahkan `inventory`, `history`,
dan `runningRelease` per stack. JSON `list` dan `show` yang lebih lama tetap
mempertahankan `deployedOn` demi kompatibilitas dan mengidentifikasi maknanya dengan
`deploymentEvidence: "audit-history"`.

Ketika bukti peluncuran hilang atau suatu instalasi mungkin telah berubah, gunakan
**Inspect installed files** pada baris Deployment state stack, atau `--inspect-installed`
di CLI. Ini adalah operasi baca-saja eksplisit yang tersedia bagi viewer; operasi ini
tidak pernah berjalan selama polling status dan tidak pernah memulai ulang aplikasi.
Node mengikat pembacaannya pada pengamatan owner terbaru terhadap proses, waktu mulai,
dan titik masuk, lalu menghitung hash arsip yang dipertahankan dan bootstrap saat ini.
Controller mencocokkan SHA-256 arsip **dan jumlah byte** terhadap setiap manifes
proyek yang cocok.

Hasilnya memisahkan rilis dasar yang dipertahankan dari modifikasi yang terpasang.
Bootstrap yang berubah atau build kerangka kerja yang dilaporkan berbeda berstatus
**modified**. Artifak yang digunakan ulang dapat cocok dengan beberapa rilis: semua
kandidat tetap terlihat sebagai ambigu. Bootstrap yang cocok hanyalah pemeriksaan
instalasi sebagian; berkas lain dan memori yang dimuat belum terbukti. Pengamatan disk
tidak pernah membuat tanda terima peluncuran. Arsip yang hilang, backend node yang
tidak didukung, stempel build yang tidak tersedia, kesalahan katalog, dan perubahan
selama inspeksi tetap ditampilkan secara eksplisit, alih-alih menjadi kecocokan palsu.
JSON menambahkan koleksi `installed` terpisah tanpa mengubah `runningRelease`;
modifikasi, ambiguitas, atau inspeksi yang tidak lengkap juga keluar dengan kode `2`.

Inspeksi dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi, delapan arsip
per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node. Subproses arsip
memiliki batas waktu sepuluh detik dan keluaran terbatas; pekerjaan disk node memiliki
batas waktu 45 detik. Sebuah stack memeriksa maksimal 16 node dengan empat permintaan
bersamaan dan melaporkan node mana pun yang dikecualikan oleh anggaran waktu.
Instalasi yang lebih besar atau sumber yang hilang memerlukan investigasi integritas
terpisah. Tidak ada jalur berkas, variabel lingkungan, atau isi arsip yang diterima
dari viewer.

Label netral **History: test** berarti deployment yang tercatat. **Git: publication
recorded** berarti manifes mencatat hasil publikasi sumber yang positif. **Git:
unpublished source** berarti manifes mencatat hasil negatif, termasuk sumber yang
secara eksplisit bersifat lokal. **Git: unverified** berarti builder tidak dapat
memastikan publikasi. Label-label ini menjelaskan bukti sumber, bukan eksekusi di
localhost, status unggahan artifact-store, atau ketersediaan server Git saat ini.

Build baru melakukan kueri terhadap branch dan tag saat ini milik origin yang
dideklarasikan. Ref remote yang di-cache saja tidak dapat memastikan publikasi. Manifes
yang lebih lama mempertahankan pengamatan remote-tracking yang lebih lemah yang dibuat
oleh builder-nya; memperbarui Console tidak memperkuat atau menulis ulang tanda terima
tersebut. Bangun ulang untuk memperoleh pengamatan baru. Kebijakan stack
`requireOnRemote` yang ada tetap mengevaluasi hasil yang tercatat agar pembaruan tidak
diam-diam membatalkan validitas rilis yang disematkan atau rollback.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment
menggabungkan namespace tersebut ke proyek/stack kanonik dan memilih rekaman terbaru.
Rekaman yang berkonflik atau stempel waktu yang tidak valid tetap menjadi ketidakpastian
eksplisit; tidak diperlukan pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk peramban mengekspor
`readReleaseDeploymentState`, `stackDeploymentHistory`, dan `readSourcePublication` bagi
klien lain. Titik masuk ini menyusun API stack dan audit yang ada tanpa memprovisikan,
memulai, menghentikan, atau menerapkan apa pun.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` guna memasang atau memperbarui hook pnpm terkelola. Override `file:` dan `link:` relatif di-resolve dari workspace konsumen pada profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang dipublikasikan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal. Bundel ini
menanyakan override yang efektif kepada pnpm, memvalidasi nama paket setiap arsip,
serta mencatat versi dan SHA-256-nya di `BUNDLE.json`. Tujuan akan memasang byte yang
sama persis. Arsip yang hilang atau arsip di luar workspace sumbernya akan menggagalkan
build alih-alih diam-diam memilih paket yang dipublikasikan. Salinan diverifikasi ulang
sebelum bundel selesai; mengubah arsip selama pengemasan akan menggagalkan build. Isi
arsip, konfigurasi resolusi, dan lockfile juga ikut serta dalam build cache aplikasi,
termasuk penggantian pada versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama seperti
konsumen transitif. Override versi registri juga dipertahankan. Biner khusus platform
dipasang di tujuan; pohon `node_modules` macOS tidak pernah disalin ke Linux. Setelah
memublikasikan dependensi ke npm, perbarui versi dan lockfile-nya, hapus override arsip
lokalnya, lalu verifikasi instalasi bersih sebelum deployment.

### Memverifikasi dependensi dari registri {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis dengan
SHA-512 tersimpan milik penerbit. Unggahan yang diterima, tag distribusi, dan tarball
yang dapat diunduh dapat muncul pada waktu yang berbeda. Unduh berdasarkan nama paket
dan versi persis dari cache baru untuk menguji indeks yang sama seperti instalasi. Jika
pembacaan ini mengembalikan `ETARGET` setelah npm menerima unggahan, simpan tanda terima
asli dan coba lagi pembacaan saat indeks registri diperbarui.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registri dan tanda terima
persiapan. Setelah seluruh batch cocok, perbarui manifes dan lockfile secara bersamaan.
Batasi pengecualian minimum-release-age hanya pada versi paket yang persis dan
terverifikasi. Jalankan dua build dari checkout bersih terpisah dengan executable Node,
versi pnpm, dan target yang sama. Bandingkan runtime, arsip aplikasi, dan aset statis,
lalu uji admisi arsip yang dihasilkan terhadap runtime target. Registrasi rilis aktif
tetap merujuk ke digest aslinya.

### Mengikuti transfer jarak jauh {#following-a-remote-transfer}

Buka **Deployments** di workspace proyek atau jalankan
`omnitron --json stack progress <project> [stack]`. Setiap pemulaian stack jarak jauh
menetapkan satu ID operasi untuk provisi dan pengiriman di seluruh node-nya. Perluas
**Transfer details** untuk menyalin ID tersebut, stempel waktu, atau rilis yang dipilih.
Dua stack yang berbagi host dan nama aplikasi memiliki pengamatan terpisah. Laporan
terbaru untuk setiap stack, node, dan aplikasi disimpan di memori controller. Controller
versi sebelumnya mungkin menyuplai laporan tanpa identitas workspace. Console
menyimpannya di balik kontrol eksplisit. Gunakan **Audit** untuk pemulaian yang
tercatat dan **Releases** untuk bukti mengenai artifak mana yang dimuat oleh suatu
proses.

## Memvalidasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron saudara. Builder rilis
mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang disematkan.
Perkakas aplikasi dapat menggunakan validasi yang sama melalui titik masuk
`@omnitron-dev/omnitron/source-layout` yang khusus untuk Node:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Perencana menolak beberapa root sumber eksternal, target non-workspace, dan tata letak
yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa bahwa tautan
yang terpasang dan manifes paket tersedia. Dependensi yang dipublikasikan tidak
memerlukan tata letak checkout saudara. Jangan mengganti validasi ini dengan jumlah
tautan yang diizinkan: menambahkan modul kerangka kerja tidak mengubah apakah suatu
tata letak dapat direproduksi.

## Verifikasi sistem yang ter-deploy {#verify-the-deployed-system}

Sebuah atestasi mencatat hasil pengukuran probe terhadap sebuah rilis pada stack bernama.
Keberhasilan build saja tidak membuktikan bahwa aplikasi yang di-deploy berjalan dengan baik.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` men-stage probe milik rilis itu sendiri pada node stack dan menjalankannya
di bawah deployment lease miliknya. Proyek menyediakan implementasi probe-nya.
Daemon mencatat hasil serta asal-usul sumber probe tersebut.

Sebagai gantinya, untuk mengirimkan hasil yang sudah dikumpulkan:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan salah satu mode input: `--on-node` atau `--from`. Daemon memeriksa kebaruan
atestasi terhadap riwayat deployment. Kegagalan probe yang tercatat tetap merupakan
kegagalan; menyimpan hasilnya tidak mengubahnya menjadi gate yang lolos.

## Memindahkan rilis antar-mesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` pada konfigurasi daemon dan simpan kredensialnya
di dalam vault. Perintah transfer menggunakan store artefak:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Perintah pull memeriksa rilis yang diterima sebelum membuatnya tersedia secara lokal.
`--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek
ketika store ditemukan rusak; ini merupakan operasi perbaikan eksplisit.

### S3 privat pada build node {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder pada mesin yang berbeda. Gunakan endpoint HTTPS-nya ketika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang di-bind ke loopback, konfigurasikan builder pada host penyimpanan dengan endpoint lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama di dalam konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket forwarding privat bagi setiap transfer. CLI, build job, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan local forwarding ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya ke tujuan tersebut. Biarkan sesi shell, agent forwarding, PTY, dan remote forwarding tetap nonaktif. Kunci privat yang terenkripsi dapat menyebutkan entri vault pada `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui registrasi node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi cakupan writer ke objek proyeknya dan berikan akses kepada reader hanya sebatas yang diperlukan untuk mengambil rilis terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang dikonfigurasi. Inspeksi ini membaca konfigurasi. Pastikan pengiriman aktual dengan menerbitkan rilis yang telah diperiksa, melakukan pull pada host lain, dan membandingkan SHA-256 indeksnya. Rute SSH yang tertutup membatalkan transfer. Mengulangi operasi akan memeriksa indeks S3. Endpoint loopback pada mesin yang berbeda merujuk ke layanan yang terpisah kecuali rute dikonfigurasi. Tingkatkan versi seluruh klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk store bersama, terbitkan kredensial writer independen untuk setiap prefiks proyek dan kredensial read-only bagi konsumennya. Berikan izin conditional PUT dan GET kepada writer pada objek proyek mereka. Simpan identitas administratif di host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Reader harus gagal menulis, builder harus gagal menulis ke prefiks proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah melakukan pull pada setiap host yang berpartisipasi dan setelah transfer yang terputus.

Akun OpenSSH khusus forwarding dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan Unix-socket dan reverse forwarding, agent forwarding, X11, serta alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan pastikan kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan efektif `sshd -T -C` serta uji tujuan yang diizinkan maupun yang ditolak. Simpan kredensial SSH dan kredensial S3 di dalam vault node masing-masing.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan conditional write. Image MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan pada buletin keamanan vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Buletin keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Pertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, perintah prune melaporkan apa saja yang akan dihapusnya. Pruning yang diterapkan melindungi
rilis yang disebutkan oleh catatan deployment terbaru. Jika riwayat tersebut tidak tersedia
atau rilis yang tercatat tidak memiliki identitas, pruning normal yang diterapkan akan menolak eksekusi.
Perlindungan ini tidak mengatestasi identitas proses saat ini; pertahankan artefak
pemulihan secara eksplisit dan selidiki deployment di luar jalur resmi sebelum penghapusan.

Mempertahankan artefak hanyalah salah satu bagian dari pemulihan. Aplikasi sebelumnya
harus tetap kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

## Integrasi perkakas proyek {#project-tool-integration}

Probe spesifik aplikasi dan perkakas akun merupakan bagian dari repositori
aplikasi. Omnitron menyediakan transport node, koordinasi deployment, dan
alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace-nya
berasal dari nama proyek terdaftar, diubah ke huruf kapital dengan tanda baca diganti
oleh garis bawah. Nilainya menggunakan prefiks kontainer aktual milik stack. Oleh karena itu, proyek
bernama `sample` menerima `SAMPLE_PG_CONTAINER`, meskipun
kontainernya menggunakan prefiks kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi lingkungan uji integrasi
tanpa menjadikan identitasnya bagian dari framework.

Perkakas TypeScript di sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini adalah titik masuk server/CLI: jauhkan dari bundle browser dan biarkan
daemon menyimpan kredensial transport di dalam vault-nya. CLI reguler dan pipeline Console
tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah men-stage build. Untuk mengetahui apakah
ia juga mengaktifkan aplikasi yang dimaksud, periksa target yang tersimpan dan
tanda terima eksekusi secara terpisah. Helper di dalam
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat, tanpa percobaan ulang atau dependensi. Target tersebut mengikat proyek, stack, ID node, commit operator, revisi, dan digest artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang telah ditinjau? | `matchesDeploymentRequest` membandingkan ID run dan Pipeline, revisi definisi yang diharapkan, target, serta digest tinjauan opsional. Run yang berparameter tidak dapat memenuhi syarat. |
| Apakah ia melaporkan aktivasi? | `deploymentConfirmed` mensyaratkan keberhasilan untuk run dan satu langkah Xec tersebut, kode keluar nol, serta baris JSON terakhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan bercakupan (scoped discovery).
Ini menolak baris yang tidak terkait dari controller lama yang mengabaikan cakupan tersebut.
Rute yang tersimpan tidak memberikan otoritas apa pun. Untuk status proses saat ini, ikuti
[rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Mem-build commit proyek dan runtime yang dipin |
| `omnitron release list` | Menampilkan daftar artefak controller dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Mengamati penempatan stack, status proses, dan riwayat deployment secara terpisah |
| `omnitron release show <id>` | Memeriksa commit, gate, dan artefak |
| `omnitron release attest <id>` | Mencatat hasil probe untuk sebuah stack |
| `omnitron release push <id>` | Mengunggah ke store artefak yang dikonfigurasi |
| `omnitron release pull <id>` | Mengambil dan memverifikasi rilis yang tersimpan |
| `omnitron release prune` | Mempratinjau atau menerapkan retensi |

Gunakan `--help` pada suatu perintah untuk melihat daftar opsi lengkapnya.

## Persiapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi paket dan digest artefak. Menginstal ulang versi paket tidak menghapus direktori yang sedang berjalan. Transfer, validasi arsip, atau pemeriksaan target yang gagal akan membiarkan berkas aplikasi yang ada tetap di tempatnya. Rilis yang telah diperiksa tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan lawas yang eksplisit memiliki pemeriksaan instalasi dan mesin terpisah; jalur ini bukan fallback untuk rilis terperiksa yang ditolak.

Tanda terima instalasi mencatat SDK dan payload aplikasi yang tidak berubah, identitas produsen dan konsumen, target eksekusi persis, serta pengikatan pemilik fisik. Menggunakan kembali tanda terima milik pemilik lain akan ditolak meskipun byte SDK-nya cocok. Tahap persiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat diam-diam mengubahnya menjadi aplikasi pengembangan.

Untuk setiap node, semua artefak yang dipilih harus berhasil diinstal dan dimigrasi sebelum menerbitkan definisi boot baru. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi sebelumnya yang berhasil mungkin sudah di-commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel ke belakang dan cadangan basis data yang terverifikasi.

Publikasi mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis kontrak host-upgrade eksplisit sambil mempertahankan hook-nya, dan menulis berkas boot privat melalui penggantian berkas secara atomik. Snapshot registrasi privat di dalam node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan publikasi/registrasi. Publikasi multi-berkas dapat terinterupsi; preflight host-upgrade menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi itu sendiri tidak membuktikan proses yang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Bangun mendahului checkout yang sedang berjalan {#published-source}

Misalkan sebuah checkout terdaftar yang bersih perlu tetap berada pada revisi A sementara cabang yang diterbitkannya sudah siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, letakkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek ini menerima tepat tiga bidang.

| Bidang | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Cabang yang di-checkout, ref cabang lokalnya, dan HEAD harus cocok. |
| `commit` | SHA lengkap dari B, commit berbeda yang merupakan turunan dari A. Ref pelacakan jarak jauh lokal dan cabang yang diiklankan oleh remote harus sama-sama menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Penerbit membangun snapshot bersih dari ref pelacakan yang terverifikasi, membiarkan checkout terdaftar dan dependensinya tetap di tempat. Perubahan pada salah satu revisi atau remote sebelum pengiriman akan memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan cabang di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang dikirim telah berjalan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti cabang lokal. Untuk serah terima backend, verifikasi secara terpisah setiap [tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Lakukan staging gateway sementara situs lama melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta staging selama pengiriman Files **pertama**. Dari checkout pengontrol yang sudah dibangun dengan kebijakan aplikasi yang telah ditinjau, berhenti di tahap persiapan untuk memeriksa hasil sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Tahap persiapan memverifikasi pohon kandidat sementara situs asli tetap aktif. Persiapan yang sudah ada mempertahankan input aslinya. Saat aktivasi, transisi `preserve` memeriksa infrastruktur yang sedang berjalan serta pohon sumber dan target yang telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang ada, kedua peer harus mendukung `--stage-gateway-lua`. Sertakan opsi ini bersama `--stage-direct-gateway` pada persiapan pertama. Hanya satu berkas reguler `lua/<name>.lua` dengan mode `0644` yang boleh berubah di dalam pohon yang di-mount. Direktori tersebut harus tetap di-mount secara read-only di dalam kontainer gateway yang sama.

Selama penghentian tertahan, penerima memverifikasi byte yang di-mount, menguji konfigurasi, dan mengizinkan satu kali muat ulang setelah validasi. Penerima harus mengamati worker pengganti yang stabil di bawah master yang sama. Jika balasan hilang atau worker menyimpang, pertahankan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi operasi sebelum melakukan tindakan lain. Jangan mengulangi muat ulang.

Jika unggahan gateway langsung ditolak sebelum publikasi, CLI penerima keluar dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa mengubah pemilih aktif atau aplikasi yang sedang berjalan. Baik pengontrol maupun CLI penerima dapat meninjau satu kali percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hilangkan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec memulihkan input staging asli dari jurnal persiapan. Peninjauan memverifikasi permintaan asli, kedua pohon aplikasi yang terinstal di penerima, pemilih aktif, dan bukti penolakan (protokol 1 memeriksa satu unggahan tertolak yang belum tersentuh dengan ukuran arsip dan SHA-256 yang cocok; protokol 2 memverifikasi segel penolakan bertipe). Percobaan ulang hanya melakukan staging pada pohon statis tanpa menginstal ulang aplikasi, mengganti pemilih, atau memuat ulang gateway.

Untuk stack pohon kerja lokal dengan kontainer yang dipertahankan, lihat [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) untuk meninjau dan mengesahkan satu perubahan `lua/*.lua` lokal terhadap commit Git dan berkas aktif yang di-mount.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik yang tidak dapat diubah. Pilih satu ID node atau `--local` dan berikan `--request` beserta inventaris pemilik dan sumber yang disematkan. Tanda terima melaporkan berkas yang ditambahkan dan yang digunakan kembali. Hal ini dapat menjaga chunk ber-hash lama tetap tersedia bagi peramban selama perpindahan.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun layanan terdaftar dengan deskriptor arsip privat `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum publikasi: `omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terinstal dan bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan direktori kunci privat, `omnitron fleet receive-static` melakukan streaming dan memvalidasi arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan secara read-only, `omnitron fleet select-static` memeriksa atau mengalihkan pemilih langsung, dan `omnitron fleet gateway-operation` menangani publikasi yang disetujui. Jalankan alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat [panduan peningkatan host](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Verifikasi startup daemon berikutnya {#verify-daemon-startup}

Sebelum peningkatan daemon terkontrol, Omnitron membandingkan inventaris yang sedang melayani dengan konfigurasi yang akan dimuat daemon baru dari disk. Aplikasi yang hilang atau jalur rilis yang kedaluwarsa akan menggagalkan preflight sebelum menghentikan daemon. Eksekutabel Node aktual milik daemon yang di-fork akan ditangkap dan digunakan kembali untuk mulai ulang terkontrol, tanpa mengubah tautan Node global milik host. Peningkatan systemd mempertahankan pengikatan runtime unit yang ditangkap. Pemeriksaan kesehatan khusus aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime secara default menggunakan Node 22.23.4. Runtime yang ada tidak diganti secara global oleh sebuah deployment. Periksa kompatibilitas mesin aplikasi dan gunakan konfigurasi runtime atau supervisor yang cakupannya ditentukan secara eksplisit saat meningkatkan host yang menjalankan perangkat lunak lain.
