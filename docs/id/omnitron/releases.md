---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artefak, atestasi pada stack, dan pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "99ea618b5987f3ed"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan proses pembangunan artefak dari deployment-nya. Sebuah rilis
mencatat **commit proyek** dan **commit Omnitron** yang digunakan untuk membangun
aplikasinya. Proses build berjalan di klon bersih dan menyimpan gate, artefak,
serta manifesnya.

## Pengembangan SDK lokal dan deployment registri {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registri](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan reader terpisah kepada build runner. Pastikan versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang tepat ke dalam katalog pnpm Anda beserta lockfile registri
yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan hook
pnpm kecil untuk repositori konsumer. Commit hook tersebut beserta lockfile yang telah diperbarui.
Hentikan aplikasi di working tree sebelum mengalihkan dependensi yang terinstal.
Dari workspace konsumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah tersebut membangun paket-paket yang dipilih dan memverifikasi resolusi fisiknya
di seluruh importer workspace. Profil privat di bawah `.omnitron/dev-sdk` menyediakan
override lokal dan lock pnpm untuk instalasi normal, perintah pengujian, dan IDE.
Biarkan perintah tetap berjalan saat mengedit platform. Perintah ini memantau perubahan sumber,
menunggu build berhasil, lalu menyegarkan aplikasi online terdampak yang kebijakan
watch-nya diaktifkan di stack lokal bernama tersebut. Frontend Vite dapat menyajikan
modul yang dibangun dari paket-paket yang dipilih melalui jalur HMR normalnya. Hilangkan `--stack`
untuk mengelola pemuatan ulang aplikasi sendiri. Gunakan `--no-watch` untuk menginstal profil
secara terpisah. Lanjutkan dengan `omnitron sdk dev --stack dev`. Pilihan yang disimpan akan tetap bertahan,
tetapi watcher adalah proses foreground: proses tersebut berhenti ketika perintah itu keluar.

Mengubah pilihan terlebih dahulu akan menyimpan instalasi dependensi dan
output build saat ini di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari
pencadangan basis data aplikasi: hal ini memungkinkan `sdk recover` memulihkan byte SDK
sebelumnya secara persis tanpa build ulang atau resolusi dependensi lagi. Tempatkan
cache pada volume pengembangan dengan ruang yang cukup untuk jumlah byte yang dipertahankan yang dilaporkan.
Rebuild satu kali eksplisit atau start yang telah ditinjau juga menyimpan salinan pemulihan
ketika pilihan sudah aktif. Hit cache Turbo tetap dapat mengganti berkas
di direktori output.

Untuk pohon `node_modules` berukuran `8 MiB` atau lebih, snapshot pemulihan dev dan registri
menggunakan **format gambar pemulihan SDK 1** — dua berkas privat (`data` sebagai stream
sekuensial dan `index` yang mencatat digest SHA-256 per halaman, digest berkas, mode,
stempel waktu, direktori, dan symlink). Pemulihan snapshot format-1 memerlukan
CLI yang mendukung format gambar 1 (snapshot direktori sebelumnya tetap dapat dibaca).
`omnitron sdk dev --prepared` membaca instalasi aktif dan gambar pemulihan
secara bersamaan, `preflightRuntimeRegistrySdks` memeriksa status Git di awal,
memverifikasi hingga tiga root SDK independen secara bersamaan
(`REGISTRY_PROJECT_CONCURRENCY = 3`) dengan pemeriksaan ulang tautan registrasi lintas peer
pada setiap penyelesaian dan sebelum setiap slot baru, berbagi bukti arsip yang telah diurai
secara deterministik (`archiveScope`) antar-reader, serta memungkinkan penelusuran direktori yang panjang
untuk meminjam thread worker yang menganggur secara dinamis pada batas eksekusi (`>= 128` entri
tersisa) saat pemeriksaan yang lebih singkat selesai.

Mulai Omnitron 0.4.13, setiap baris progres SDK menyebutkan fase berikutnya dan
memberikan durasi fase yang telah selesai beserta total waktu yang berlalu.
Inventarisasi mengukur berkas yang dipilih. Retensi menyalinnya dan memeriksa
salinan tersebut. Verifikasi memeriksa ulang berkas asli dan menyimpan bukti pemulihan.
Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan berkas, pemeriksaan input, hashing tanda terima, verifikasi arsip, dan penyalinan
independen berjalan dengan konkurensi terbatas (penyalinan pohon saudara secara paralel melintasi
jalur bersama, hashing di worker-thread yang dapat dibatalkan untuk pohon yang nontrivial, dan anggaran
deskriptor berkas bersama selama verifikasi arsip framework yang terinstal). Baris progres
melaporkan berkas reguler yang selesai, tautan simbolis, dan MiB logis paling banyak
sekali setiap 2 detik selama `retain` dan sekali pada `verify` (mencakup byte logis
termasuk kandidat cache yang dibuang dan berkas yang dikloning, bukan penggunaan disk
fisik). Bukti mencatat konten, mode, dan tautan simbolis dalam urutan deterministik.
Jika penyalinan gagal, semua writer aktif selesai terlebih dahulu sebelum direktori staging
privat dihapus. Pemulihan menolak suntingan eksternal atau penulisan terputus yang
kepemilikannya tidak dapat dipastikan. Hentikan konsumer sumber sebelum pemulihan;
timeout bukanlah bukti bahwa writer lama telah berhenti.

Untuk stack working-tree yang dihentikan secara sengaja, pastikan terlebih dahulu bahwa penghentian
terakhirnya mempertahankan infrastruktur. Dapatkan tinjauan start baru pada status berhenti
tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu kali start untuk penghentian tersebut. Generasi
aplikasi pertama yang terkonfirmasi menetapkan tanda terima SDK. Jika balasannya
hilang, periksa status yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola
HMR-nya sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk
satu kali start yang ditinjau.

`omnitron --json sdk status` melaporkan asal aktif dan jumlah impor yang terverifikasi.
Tambahkan `--explain` untuk diagnostik luring yang membandingkan metadata registri lokal,
revisi/pohon checkout, lockfile/input, versi SDK yang diselesaikan, dan
`previous.identity` (mengidentifikasi tanda terima macOS yang lebih lama sebagai
`device-changed-without-uuid` — tanda terima macOS baru mengikat UUID volume APFS + inode
sehingga remount tetap dapat diverifikasi, dan `verifyPreparedRegistryInputs` mendukung
migrasi dari tanda terima nomor perangkat yang lebih lama) tanpa menghubungi pemilik eksekusi
(`admission: "not-checked"`).
Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada terhadap generasi pemilik saat ini,
termasuk rantai pembaruan runtime `local-sync` yang diterima dan diverifikasi
melalui baseline `registrySdk` baca-saja yang dicatat selama persiapan runtime lokal
yang ditinjau (yang menyelesaikan batas `registeredPath` tertaut ke `root` fisiknya
dan tidak pernah mengubah tanda terima instalasi atau mengotorisasi pemilihan/pemulihan SDK).
Untuk mengonfirmasi satu peluncuran `preserve` baru (atau perubahan yang terbatas pada
`staticCheckoutFiles` yang dideklarasikan) pada SDK registri yang diterima dan tidak berubah tanpa menyentuh
stack lain, jalankan
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(atau `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Revisi repositori konsumer pada `sdk reattest` dan transisi SDK menerima ID objek
Git huruf kecil lengkap dalam format **SHA-1 (40 heksadesimal)** atau **SHA-256 (64 heksadesimal)**
yang sesuai dengan `--show-object-format=storage` — hash yang disingkat dan tag
ditolak, kedua checkout dalam transisi atau tinjauan statis harus menggunakan format
objek konsumer yang sama, dan revisi framework/runtime (`--omni-commit`,
`--reader-commit`, `framework`) tetap berupa SHA-1 40 karakter.
Saat memeriksa proyek lokal peer yang menyematkan pnpm berbeda selama
`sdk registry --prepare/--check/--review`, tetapkan `OMNITRON_SDK_INSPECTION_PNPM` ke
jalur eksekutabel pnpm absolut. Pada transisi registri tercakup **pertama**
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` dengan
`--prepare` atau `--prepared --start-stopped` dan tanpa tanda terima peluncuran SDK sebelumnya),
perencana dapat mempertahankan satu patch `@omnitron-dev/prism@<semver>` persis yang telah di-commit
di bawah `patches/<name>.patch` (blob Git reguler `<= 1 MiB`, direferensikan oleh
`pnpm-workspace.yaml` dan disematkan oleh SHA-256 di lockfile) untuk rollback setelah
verifikasi dalam memori yang ketat terhadap penggantian teks LF yang persis di hingga 16
berkas `dist/**/*.js` / `dist/**/*.d.ts` (total `<= 8 MiB`); patch yang terverifikasi
muncul di bawah `plan.before.rollbackPatch` (dicakup oleh digest tinjauan), sementara
rilis kandidat harus berpindah ke versi `@omnitron-dev/prism` dan
commit framework yang berbeda **tanpa** patch `@omnitron-dev/*`. Lihat
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/SDK-REATTEST.md).
Setelah menghentikan aplikasi yang menggunakan dev SDK, pilih perintah yang sesuai dengan distribusi di lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi terinstal dan SHA-512 cocok dengan lockfile registri yang dibekukan. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, berkas paket terinstal, dan dependensi framework transitif cocok. |

Tetapkan `omnitron.release.frameworkInput` di manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut pada build rilis. Untuk rilis vendored, berikan revisi framework lengkap dengan `--omni-commit` dan repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum menginstal proyek. Gunakan `omnitron sdk recover` jika pengalihan distribusi terputus.

## Membangun ulang artefak {#rebuilding-an-artifact}

Build bertarget menyelesaikan nama stack yang sama seperti daemon. Build tersebut membaca
`omnitron.stacks.json` dari direktori terdaftar di checkout bersih,
lalu menerapkan deklarasi dari berkas ekosistem dengan prioritas saat terjadi tabrakan
nama. Pemilihan artefak, program migrasi basis data, dan berkas statis gateway
menggunakan peta yang telah diselesaikan tersebut. Berkas stack yang tidak valid akan menghentikan build.

Daftarkan direktori yang berisi konfigurasi ekosistem. Builder mengkloning
seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini
dari jalur terdaftarnya. Dimulai dari sana, builder mencari `pnpm-lock.yaml`
terdekat yang telah di-commit hingga ke root repositori. Direktori lockfile tersebut mengelola
instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang dapat
berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di
`project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi
bootstrap. Selama pengemasan, builder menyelesaikan titik masuk publiknya
di dalam grafik aplikasi yang terinstal. Dependensi Titan yang hanya disediakan oleh
workspace induk akan gagal melewati pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang telah dicek masuk dan
manajer paket yang disematkan. Stempel waktu build dalam paket framework bersih adalah
waktu commit; catatan rilis mencatat kapan build benar-benar berjalan. Ekspor sumber
tanpa metadata Git dapat memberikan `SOURCE_DATE_EPOCH` dalam detik Unix bulat
untuk stempel build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan
dikemas secara independen serta memverifikasi bahwa mengubah isi berkas atau izin eksekusi
mengubah hash.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut tidak dengan sendirinya mengidentifikasi
proses yang sedang berjalan, atau membuktikan bahwa dependensi native yang dibangun untuk macOS akan berjalan di
Linux. Gunakan tanda terima peluncuran dan runtime tujuan saat memeriksa sebuah stack.

### Memilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artefak, dan pemangkasan menggunakan
`OMNITRON_RELEASES_DIR` yang sama. Tanpa variabel ini, rilis berada di
`$OMNITRON_HOME/releases` (bawaan: `~/.omnitron/releases`). Tetapkan variabel ini di
lingkungan baik controller maupun CLI untuk menempatkan checkout sumber,
dependensi build terinstal, log, dan artefak pada disk khusus.

Buat direktori pada disk build yang terpasang terlebih dahulu. Sebagai contoh:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus bersifat absolut dan sudah ada. Disk yang tidak tersedia akan
menggagalkan operasi; Omnitron tidak membuat jalur mount pengganti atau beralih
ke disk sistem. Output build sementara menggunakan direktori privat unik
di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows).
Setiap child menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan
pembatalan akan menghapusnya. Penghentian paksa proses build dapat meninggalkan
data sementara. Pertahankan root sementara tetap pendek ketika pengujian membuat soket
Unix. `--keep-source` mempertahankan checkout sumber, tetapi bukan berkas sementara.

Pemilihan penyimpanan merupakan tanggung jawab host. Override lingkungan per-build tidak dapat
mengubah jalur ini. Mengubah direktori tidak memigrasikan katalog yang sudah ada:
pertahankan artefak dan registrasinya, dan koordinasikan setiap relokasi dengan
build dan deployment yang sedang aktif. Controller yang sedang berjalan harus menerima pengaturan
yang sama melalui aktivasi normalnya yang telah ditinjau.

### Kualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Pasang dependensi di setiap checkout menggunakan target Node dan versi pnpm yang
disematkan oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke seluruh
`node_modules` milik checkout lain juga menggunakan kembali status workspace dan
tautan checkout tersebut; kecocokan lockfile saja tidak menjadikannya instalasi
checkout ini. Sebaliknya, bagikan [penyimpanan beralamat konten](https://pnpm.io/symlinked-node-modules-structure)
milik manajer paket. Pada checkout baru, jalankan pemeriksaan yang dideklarasikan
proyek secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi ketika penyimpanan sudah berisi setiap paket
yang diperlukan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan
lockfile, pemeriksaan integritas arsip, dan skrip build yang diizinkan tetap utuh.
Menjalankan biner pengujian yang mendasarinya secara langsung dapat membantu
mendiagnosis kegagalan, tetapi tidak membuktikan bahwa titik masuk manajer paket
yang normal telah lulus. Dependensi native harus cocok dengan Node, sistem
operasi, dan arsitektur yang dipilih.

Pemeriksaan salinan kerja mencakup berkas yang ada selama eksekusi tersebut. Untuk
sebuah rilis, commit sumber yang dimaksud dan gunakan builder yang ada. Builder
tersebut membuat klona baru, memasang dari frozen lockfile, serta mencatat gate dan
artefak yang dideklarasikan. Untuk arsip framework yang di-vendor, berikan revisi
sumber lengkapnya dan repositori lokal yang memuatnya; builder mereproduksi dan
memverifikasi byte-nya. Reproduksi mengeksekusi `pnpm run build` yang dideklarasikan
framework, termasuk langkah pembuatan/deklarasi tambahan apa pun, dengan pembacaan
cache Turbo dinonaktifkan. Langkah ini tidak menggantikan daftar tugas parsial.
Hasilnya harus cocok dengan SHA-512 setiap arsip yang di-commit sebelum instalasi
aplikasi atau gate dijalankan. Repositori Git lokal adalah sumber yang didukung dan
tidak memerlukan push.

Build paket SDK saat ini me-resolve compiler dari lockfile workspace. Untuk SDK
historis, simpan alat build yang diperlukan oleh revisi tersebut di `PATH` builder
terisolasi. Jika skrip build-nya memanggil `npx`, sertakan CLI npm yang dibundel
bersama distribusi Node.js yang disematkan. Jalankan build yang dideklarasikan paket
tersebut di image yang sama, dengan `PATH` dan kebijakan jaringan yang sama,
sebelum mengkualifikasi rilis penuh. Tanda terima untuk build penuh
mengidentifikasi artefak yang dihasilkan.

Direktori controller terisolasi menjaga pendaftaran dan keluaran kualifikasi
terpisah dari registri controller yang sedang berjalan. Buat direktori baru untuk
percobaan tersebut, biarkan daemon-nya tetap berhenti, dan gunakan direktori yang
sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat berada di dalam
subdirektori monorepo. Deklarasikan gate melalui `omnitron.release.gates` di
`package.json` workspace atau `scripts/gates.mjs` yang sudah ada (yang harus berupa
blob Git reguler pada commit yang disematkan), jangan keduanya. Opsional
`omnitron.release.gateTimeoutMinutes` memetakan nama `omnitron.release.gates` yang
dideklarasikan ke batas waktu dalam menit bulat (`1..1440`, default `120` menit,
dicatat pada setiap `GateOutcome.timeoutMs`). Builder memverifikasi nama gate
`package.json`, batas waktu, input Git `omnitronEsbuildRecovery`, dan isi skrip —
serta keberadaan/jenis `scripts/gates.mjs` — terhadap commit Git yang disematkan
setelah instalasi dan sebelum **setiap** skrip gate sehingga hook siklus hidup
tidak dapat mengubah kebijakan gate pasca-checkout. Tanpa keduanya, manifes mencatat
`not-run`; sebuah artefak bukanlah bukti bahwa pengujian telah lulus.
`OMNITRON_HOME` mengisolasi status controller, bukan basis data pengujian, port
aplikasi, atau layanan eksternal. Konfigurasikan hal-hal tersebut secara terpisah
untuk pemeriksaan proyek.

### Pertahankan semantik resolusi manajer paket {#keep-package-manager-resolution-semantics}

Rilis yang diperiksa mempertahankan graf dependensi produksi yang dipasang dari
frozen lockfile-nya. Penggunaan ulang build melakukan hash terhadap aturan override
pnpm yang efektif, urutannya, dan isi arsip override lokal. Berkas berkualifikasi
versi, alias, pemilih khusus induk, dan penghapusan dependensi dengan demikian
berpartisipasi dalam identitas build yang sama tanpa dikonversi ke aturan manajer
paket lain. Mengubah byte arsip di jalur yang sama membatalkan penggunaan ulang;
checkout identik di jalur sementara lain tidak membatalkannya. Arsip override lokal
harus tetap berada di dalam workspace yang dipilih dan mempertahankan byte-nya yang
telah terverifikasi.

Bundel sumber yang dapat dipasang melalui npm merupakan keluaran yang berbeda.
Bentuk override yang didukungnya lebih sempit. Secara khusus, `parent>child` pada
pnpm menargetkan turunan langsung, sedangkan override bersarang pada npm juga
memengaruhi turunan yang lebih dalam. Omnitron menolak konversi yang tidak didukung
alih-alih memperluas efeknya. Arsip lokal berkualifikasi versi juga memerlukan
jalur rilis yang diperiksa:

```bash
omnitron release build <project>
```

Ini memaketkan graf terpasang yang telah terverifikasi untuk target yang dipilih.
Hal ini tidak melonggarkan pemeriksaan penerimaan sumber, lockfile, arsip, maupun
runtime. Lihat [semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
bawaan dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi asal-usul build publik di CLI, Console, dan manifes yang
diekspor. Gunakan pembantu kredensial Git atau agen SSH untuk autentikasi. Build
rilis menolak URL remote yang berisi informasi pengguna HTTP, kata sandi, parameter
kueri, atau fragmen sebelum mengklona atau mencatat alamat tersebut. Nama pengguna
SSH biasa dan jalur repositori lokal tetap didukung.

Manifes yang sudah ada tetapi tidak aman atau cacat dilaporkan sebagai **invalid manifest**,
dengan alasan penolakan yang aman; manifes tersebut tidak disajikan sebagai build
yang belum selesai. Katalog menahan metadata mentahnya, termasuk manifes produsen
yang disematkan. Pemeriksaan penerimaan memeriksa identitas yang sama tanpa mengubah
byte yang disematkannya. Pulihkan manifes asli yang terverifikasi atau buat rilis
baru dengan remote bebas kredensial; mengedit manifes yang dipilih membatalkan
digest-nya.

### Operasi proyek independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build** di Console. Keduanya mengirim ke layanan Netron yang sama. ID tugas yang dikembalikan mengidentifikasi pekerjaan tersebut di seluruh klien. Menutup klien membiarkan tugas tetap berada di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terpasang, slot build, dan dukungan publikasi. Dialog build Console membaca kapabilitas yang sama dan menghormati controller yang lebih lama dengan satu builder eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan. Pengiriman duplikat ditolak dengan ID tugas yang sudah ada. Gunakan ID tersebut untuk mengikuti atau membatalkan tugas. Controller memulai hingga dua build secara default, atau satu pada builder ber-CPU tunggal. Atur `releaseBuildConcurrency` di konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan tugas dalam antrean akan menghapusnya sebelum instalasi atau eksekusi. Setiap tugas yang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya sendiri.

Tugas dalam antrean dan yang sedang berjalan muncul di tampilan **Releases** proyek. Workspace global menampilkan tugas aktif di seluruh proyek. Operator dapat membatalkan satu tugas. Viewer dapat memeriksa progresnya. Override environment memerlukan akses administrator. Riwayat tugas mempertahankan nama environment dan menghilangkan nilainya. Setelah controller dimulai ulang, manifes akhir memulihkan hasilnya. Tugas yang tidak lengkap diidentifikasi sebagai terputus dan tersedia untuk diperiksa. Gunakan pengiriman baru untuk mencobanya kembali.

#### Deploy rilis yang terkualifikasi {#deploy-a-qualified-release}

Lakukan build pada mesin yang cocok dengan target eksekusi, termasuk eksekutabel Node, ABI, dan libc. Titik masuk `release build` latar depan mendukung builder CI terisolasi tanpa controller yang berjalan. Penyimpanan rilis bersama yang kompatibel dengan S3 dan telah dikonfigurasi membawa rilis terkualifikasi antara builder dan controller. Indeks dipublikasikan setelah semua byte tiba. Penulis saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan S3 PUT bersyarat. Penerbit bersamaan dengan build berbeda di bawah ID yang sama tidak dapat menimpa payload yang menang. Pengukuran bersamaan dari build yang sama digabungkan terhadap indeks saat ini. Pembaca memverifikasi setiap payload dan manifes sebelum memasang rilis.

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

**Releases → Build a release** menawarkan **Publish verified build to shared store** ketika controller mengumumkan tujuan yang telah dikonfigurasi. Kedua klien mengirimkan tugas yang sama. Publikasi dimulai setelah semua gate lulus dan artefak yang diminta selesai dibangun. Tanda terima akhir menyertakan SHA-256 indeks. Jika controller kehilangan balasan, periksa tugas dan gunakan `release push <id>` untuk merekonsiliasi build yang telah selesai. Builder terisolasi tetap dapat menjalankan build latar depan dan memublikasikan direktorinya yang telah diperiksa dengan `release push` dari mesin yang terkonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID rilis persis. Pemeriksaan awal bersifat baca-saja. **Fetch and verify** mentransfer rilis yang hilang ke dalam katalog controller dan mengulangi pemeriksaan penerimaan target. Persiapan juga menyiapkan arsip terpasang untuk stack lokal. Operator pada stack yang berbeda yang meminta rilis hilang yang sama berbagi unduhan tersebut. Direktori lokal yang tidak lengkap tetap utuh untuk penyelidikan. `stack start --release` eksplisit dapat mengambilnya sendiri dari penyimpanan yang dikonfigurasi. Pelanjutan otomatis menggunakan pilihan yang terpasang.

Selama proses mulai, CLI interaktif dan Console menampilkan perubahan observasi node dan aplikasi untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack sementara eksekusi berlanjut. Transfer yang selesai atau umpan progres yang tidak tersedia tidak menyelesaikan proses mulai. Setelah deployment, periksa tanda terima peluncuran dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi penerimaan dan mulai yang sama. Periksa kompatibilitas basis data dan pertahankan titik pemulihan khusus stack ketika migrasi mengubah data yang dipersistensikan.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node yang terpisah, proyek melakukan deployment secara independen. Deployment immutable menunggu hingga lima menit untuk penulis yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 di deklarasi stack. Nol melaporkan kontensi secara langsung. `stack progress` dan tampilan deployment Console menampilkan node yang ditempati dan stack yang menahannya. Node lain yang diperoleh dilepaskan selama menunggu. Pemeriksaan penerimaan baru mendahului mutasi pertama setelah kontensi. Perintah remote yang tidak terselesaikan memerlukan pemeriksaan. Semua node target harus dapat dijangkau untuk memperoleh lease-nya bagi deployment immutable.

Desain control-plane menjelaskan batas kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multi-proyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa asal-usul migrasi {#inspect-migration-provenance}

Artefak aplikasi mencatat paket Git pemiliknya di
`artifacts[].packageSource`. Peta `migrations` mengidentifikasi file migrasi
yang dilacak; `migrationPrograms` mengidentifikasi modul entri yang dideklarasikan
secara eksplisit, termasuk registri yang nama filenya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat jalur sumber, blob Git, dan SHA-256,
serta jalur terkompilasi dan SHA-256 dari closure yang benar-benar dikemas.
Builder menggunakan kepemilikan basis data dan penimpaan stack yang sama dengan
deployment. Dengan `--for <stack>`, builder mencatat deklarasi stack tersebut.
Tanpa stack yang dipilih, builder menggabungkan stack yang dikonfigurasi dan
menolak binding yang berkonflik. Builder memverifikasi file fisik dan byte sumber
yang telah di-commit tanpa mengevaluasi kode aplikasi atau migrasi.

Asal-usul program tidak membuktikan migrasi mana yang berjalan di basis data,
maupun menginventarisasi setiap file sumber yang diimpor. Registri dapat berubah
saat menambahkan migrasi; sidik jarinya terpisah dari peta file migrasi yang
tidak dapat diubah. Runner Kysera bersama tetap bertanggung jawab membandingkan
isi migrasi yang diterapkan dengan riwayat basis data. Aplikasi yang diimpor
mempertahankan catatan produsernya. Catatan yang hilang pada artefak lama berarti
**tidak diketahui**, dan peta file migrasi yang kosong tidak membuktikan
ketiadaan program migrasi.

### Periksa arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik masuk publik `@omnitron-dev/omnitron/release-archive` saat
perkakas perlu memeriksa modul terkompilasi, biner native, atau aset statis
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
produsen dan target aslinya, closure yang terverifikasi, serta ukuran dan
SHA-256 setiap file yang diminta. Penyimpanan bawaan dapat ditimpa dengan
`releasesRoot`.

Inspeksi menggunakan kembali pemuatan rilis, ekstraksi terbatas, dan verifikasi
closure lengkap. Inspeksi menerima target yang berbeda dari mesin inspeksi dan
tidak pernah mengimpor kode aplikasi, menjalankan owner, atau mencatat
instalasi. File yang diminta harus berupa anggota reguler fisik. Hashing
dilakukan secara streaming; `includeContents` mengaktifkan penyertaan konten
dengan batas maksimal 4 MiB per file dan 16 MiB per permintaan. File yang diminta
maksimal berjumlah 64 file, di luar entri peluncuran. Salinan scratch privat
dihapus baik saat berhasil maupun gagal. Batas sumber daya pemverifikasi
full-tree yang ada tetap berlaku.

Hal ini membuktikan integritas terhadap manifes tepercaya, bukan izin
deployment, kelulusan gerbang rilis, perilaku aplikasi, atau keamanan migrasi.
Arsip lama tanpa peluncuran terkompilasi, closure, atau target yang tercatat
akan ditolak. Loader bersama memverifikasi semua arsip dalam rilis yang
dipilih, sehingga artefak pendamping yang tidak ada atau rusak juga akan
menolak inspeksi.

### Cocokkan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang telah diperiksa berisi kode terkompilasi, dependensi
produksi, paket opsional yang terpasang, dan peer yang telah diselesaikan.
Bangun arsip dengan sistem operasi target, arsitektur, biner Node, dan libc.
`omnitron release show <release>` dan **Releases → Built with** menampilkan
target tersebut. Manifes yang lebih lama menampilkan *Target not recorded*.
Output JSON juga menyertakan digest eksekutabel Node.

Aplikasi memiliki SDK lengkap dan adaptor bootstrap-nya sendiri. Instalasi lokal
dan jarak jauh mempertahankan grafik dependensi terarsip yang sama: byte paket,
peer, dependensi opsional, dan identitas modul tetap sama dengan yang diterima
oleh build. Owner yang diperbarui secara independen menyediakan supervisi
proses dan eksekutabel Node yang tepat; owner tidak menggantikan paket Titan
atau Omnitron milik aplikasi. Commit SDK aplikasi dan commit owner merupakan
identitas terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi closure yang
sama. Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri
peluncuran terkompilasi, grafik paket privat, payload lengkap, target, dan opsi
Node yang diizinkan. Pengiriman yang diperiksa berjalan secara offline, tanpa
menginstal dependensi atau mengikat ulang grafik. Ketidakcocokan menolak operasi
beserta penyebabnya; bangun ulang untuk target yang diperlukan atau perbaiki
input yang dideklarasikan alih-alih memodifikasi arsip yang terpasang.

Admisi jarak jauh dan pengiriman yang diperiksa menggunakan probe owner native
terautentikasi yang sama. Probe tersebut memverifikasi supervisor terdaftar,
proses aktif, runtime tersegel, dan protokol eksekusi residen Netron privat 1.
Probe mengukur target menggunakan eksekutabel Node milik owner yang sebenarnya,
secara independen dari controller dan shell login SSH. Admisi membandingkan
platform, arsitektur, versi Node, ABI native, SHA-256 eksekutabel, dan libc
terhadap produsen setiap artefak. Commit framework yang cocok tidak dapat
menggantikan bukti ini; commit framework yang berbeda tetap sah.

Backend penerima menyediakan ekstraktor dari runtime yang telah diatestasi;
owner menyediakan binding eksekusi. ID owner, PID, dan epoch controller
diperiksa sebelum pengiriman, pendaftaran, dan start.
Protokol yang tidak dikenal, daemon yang terkopel, atau grant yang berubah
menolak operasi. Pemeriksaan ini mempertahankan persyaratan peran dan fencing
penerima yang ada; pemeriksaan ini bukanlah transaksi lintas node. Owner yang
lebih lama dapat menjalankan SDK kompatibel milik aplikasinya sendiri tanpa
mengklaim kapabilitas tanda terima peluncuran yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus cocok dengan
nilai yang tercatat di dalam arsip. Jalur modul tambahan, loader, dan preload
tidak dapat diatestasi. Verifikasi bootstrap rilis memeriksa tree Git dalam
batch terbatas, verifikasi aplikasi beku menghitung `treeSha256` dalam satu
lintasan (dan peluncuran klasik melewati verifikasi pra-introspeksi yang
redundan), serta setelah start owner memverifikasi titik masuk aplikasi,
runtime, dan pohon file yang terpasang. Tanda terima peluncuran memungkinkan CLI
dan Console membedakan riwayat pengiriman dari rilis yang benar-benar dijalankan
oleh suatu proses.

### Tafsirkan start jarak jauh setelah balasan hilang {#remote-start-evidence}

Koneksi yang terputus meninggalkan dua pertanyaan terpisah. Apakah node penerima memulai aplikasi? Dapatkah controller mengonfirmasi rilis mana yang sedang berjalan? Periksa tanda terima peluncuran penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi start.

Controller dapat membaca diagnostik tercakup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda, timeout, koneksi daemon yang terputus, dan konfigurasi yang berubah. Start parsial dapat menyertakan jumlah aplikasi yang online. Output CLI mentah tetap berada di node penerima.

Provisioning dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Provisioning memeriksa identitas kontainer yang sama dan hasil provisioning lengkap sebelum instalasi aplikasi.

### Sematkan stack lokal {#pin-a-local-stack}

Stack lokal dapat menjaga kode aplikasinya tetap terpisah dari checkout
pengembang. Rilis yang dipilihnya mengidentifikasi arsip dan manifes yang
digunakan untuk start di masa mendatang. Konfigurasi proyek yang terdaftar tetap
menyediakan direktori kerja, lingkungan, lokasi data, dan infrastrukturnya.
Stack yang belum pernah memilih rilis akan terus berjalan dari working tree-nya.

Admisi membandingkan input sumber konfigurasi dengan commit rilis. Impor relatif
dapat menjangkau konfigurasi saudara atau file bersama di mana saja dalam
repositori yang sama; file tersebut dan direktori konfigurasi yang dikirim ikut
serta dalam pemeriksaan. Tautan simbolik yang digunakan dan target hasil
resolusinya sama-sama ikut serta: mengubah tautan saja tidak dapat secara
diam-diam memilih konfigurasi lain dengan byte saat ini yang identik. Setiap
tautan yang digunakan harus dilacak, termasuk tautan di jalur direktori; target
hasil resolusinya harus tetap berada di dalam repositori yang sama dan tidak
boleh menjadi input sumber yang diabaikan. Aturan yang sama mencakup tautan yang
digunakan oleh file konfigurasi yang dikirim. Tautan yang tidak dilacak atau
keluar dari repositori, target yang diabaikan, kode impor di luar repositori,
dan sumber di dalam submodule Git tanpa binding terverifikasi miliknya sendiri
akan menolak admisi.

Kesalahan inventarisasi input menghentikan persiapan; hal itu tidak secara
diam-diam mengurangi himpunan file yang diperiksa. File runtime biasa yang
diabaikan, seperti rahasia lokal mesin yang dibaca secara eksplisit oleh
konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi
terhadap commit rilis. Pengecualian ini tidak menjadikan kode impor yang
diabaikan atau target yang diabaikan dari symlink yang digunakan dapat
diterima. Tanda terima sumber tidak mengatestasi setiap file atau layanan
eksternal yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi memerlukan
   entri yang dikemas dan grafik dependensi produksi yang lengkap. Aplikasi
   bootstrap harus menyelesaikan adaptor Titan dan Omnitron yang kompatibel
   miliknya sendiri. Secara bawaan bootstrap yang dikemas adalah
   `dist/bootstrap.js`. Atur `releaseEntry` aplikasi untuk memilih file
   JavaScript terkompilasi lain di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`.
   Persiapan memverifikasi arsip dan menyiapkannya di direktori privat. Perintah
   ini dapat berjalan saat stack melayani lalu lintas. Persiapan yang berhasil
   dapat melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`.
   File sudah siap, tetapi aplikasi aktif masih menggunakan kode sebelumnya.
   Untuk stack lokal yang dimiliki secara independen,
   `declarations: "refresh-required"` berarti controller memerlukan deklarasi
   dari kandidat spesifik ini sebelum dapat meninjau preservasi. Administrator
   menjalankan `omnitron topology refresh <project> <stack> --release <release>`
   saat deployment saat ini sedang melayani. Periksa setiap kegagalan
   pengambilan per aplikasi. Periksa admisi lagi dan jalankan
   `stack start <project> <stack> --release <release> --infrastructure preserve
   --dry-run` untuk meninjau sumber daya aktual sebelum menjadwalkan
   penghentian. Penempatan yang memerlukan penghentian tetap melaporkan status
   tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>`
   dan sepakati jendela pemeliharaan aplikasi. Untuk menjaga basis data dan
   kontainer stack lainnya tetap berjalan, tinjau
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu
   jalankan mode yang sama dengan `--review <digest>`. Ini menghentikan
   aplikasi, menonaktifkan kelanjutan otomatis, serta mempertahankan kepemilikan
   infrastruktur dan rilis yang dipilih. Konfirmasikan setiap tanda terima
   penghentian sebelum melanjutkan. Hilangkan `--keep-infrastructure` hanya
   ketika rencana yang ditinjau mencakup penghapusan kontainer. Pertahankan
   rilis atau working tree sebelumnya agar tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`.
   Verifikasi kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Start
   berikutnya tanpa argumen tambahan, termasuk pemulihan controller, akan
   memilih manifes yang sama. Muat ulang proyek mempertahankan entri rilis
   fisik.

Controller menyimpan ID yang dipilih dan SHA-256 manifes di SQLite. Owner
menjaga aplikasi tetap di-fence saat definisinya berubah. Jika owner kehilangan
acknowledgment selama peralihan, periksa stack sebelum mengeluarkan start
eksplisit untuk menyelesaikan operasi. Konten rilis yang berubah atau hilang
memblokir peluncuran.

Sebelum menguji pemulihan crash controller, periksa bahwa
`execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan
atau memulai aplikasi membatalkan sertifikat sebelumnya. Crash sebelum
sertifikat berikutnya membuat owner residen tetap melayani aplikasinya dan
supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah crash
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, pastikan aplikasi yang terdampak telah berhenti dan
jalankan perintah start yang sama dengan ID rilis sebelumnya. Jika sumber
aslinya adalah working tree, gunakan
`omnitron stack start <project> <stack> --working-tree`. Pilihan tersebut
memengaruhi restart berikutnya. Migrasi basis data, penulisan eksternal, dan
event yang masuk selama waktu henti memerlukan rencana kompatibilitas dan
pemulihan tersendiri. Rollback kode tidak memulihkan data tersebut.

Penyematan lokal memerlukan owner eksekusi independen yang terhubung di macOS
atau Linux serta digest eksekutabel Node yang tercatat pada waktu build. Alokasi
yang dimiliki oleh controller lain mengambil rilisnya dari controller tersebut.
Gateway lokal yang melayani direktori statis working-tree yang dapat berubah
tidak dapat menggunakan pemilihan rilis ini. Aplikasi yang bergantung pada
skrip atau symlink di luar arsip harus mengemas dependensi tersebut sebelum
dapat disematkan.

### Mengubah aplikasi pada stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan start eksplisit yang sama ketika stack lokal menambahkan atau menghapus aplikasi. Stack pengembangan yang tidak di-pin menggunakan kontrak owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengiklankan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan admisi rilis di Console menampilkan registrasi tersimpan mana yang akan dipensiunkan. Owner yang lebih lama akan melaporkan pembaruan owner yang diperlukan sebelum rilis terpilih berubah.

1. Pertahankan konfigurasi, rilis, dan rencana pemulihan data sebelumnya. Siapkan konfigurasi dan rilis baru, termasuk arsip produser yang lengkap untuk setiap aplikasi yang diimpor. Hash skrip worker bersama saja tidak mem-pin SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris tersimpannya mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` ketika basis data dan kontainer lainnya harus tetap dipertahankan.
3. Jalankan rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara persis, membuang pemantauan sumber yang sudah usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar graf target. Setelah itu, owner menerima startup normal sesuai urutan dependensi. Log, artifak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis yang teramati dan kesehatan setiap aplikasi. Setelah interupsi controller, periksa status owner yang sebenarnya dan coba ulang start terpilih secara eksplisit. Pemulihan dingin (cold recovery) membaca pilihan SQLite yang sama. Boot dan resume otomatis tidak pernah menghapus aplikasi yang dipertahankan dengan sendirinya.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan dibuat ulang dari artifak tersegel asli tersebut. Rencana yang kedaluwarsa, keluarnya proses yang belum terkonfirmasi, operasi yang belum selesai, atau penulisan tahan lama (durable write) yang gagal akan memblokir transisi; hal tersebut tidak dianggap sebagai penghapusan yang berhasil.

Untuk ekspansi satu aplikasi yang dapat dibalik pada penerima yang mengiklankan `stoppedStackReconciliation`, `omnitron stack check-release` dan `omnitron stack start` menerima `--infrastructure preserve --add-application <name>` (untuk satu aplikasi independen tanpa dependensi startup atau migrasi) dan `--return-expansion <digest>` (dengan `--deployment-review`) untuk kembali dengan bersih.

Stack pengembangan terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama mempertahankan graf produser tersegelnya. Memisahkan stack campuran yang ada tetap memerlukan satu penghentian yang ditinjau terhadap semua aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian atau pemilihan sumber per-aplikasi publik yang persisten, dan tidak membuat peralihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terdampak.

### Mode pengembangan dan rilis terpilih {#development-mode-and-a-selected-release}

Stack lokal dapat menjalankan working tree terdaftarnya atau rilis terpilih. Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak berarti bahwa kode yang berjalan berasal dari checkout tersebut. Periksa identitas rilis yang teramati dan titik masuk (entry point) setiap aplikasi. Server web statis yang dikemas tidak menjalankan Vite maupun menyediakan HMR; mengedit checkout tidak dapat memperbarui server tersebut.

Pilihan persisten saat ini berlaku untuk **seluruh stack**. `stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya dan memerlukan penghentian yang ditinjau pada stack tersebut. `project reread` mempertahankan rilis terpilih. Saat ini belum ada sakelar per-aplikasi yang persisten antara kode working-tree dan kode rilis. Jangan mengganti payload terinstal atau mendefinisikan ulang entri owner secara privat untuk mensimulasikannya: tindakan itu melewati mekanisme pemilihan dan dapat hilang saat pemulihan.

Transisi per-aplikasi yang andal memerlukan pemilihan sumber persisten yang sama di startup, pembacaan ulang (reread), dan diagnostik, bersama dengan transisi owner yang dibatasi pada aplikasi yang dipilih. Transisi tersebut harus mempertahankan identitas proses lain, bertahan dari interupsi controller, dan mempertahankan sumber sebelumnya untuk rollback. Sampai kontrak tersebut diimplementasikan dan dikualifikasi, stack yang berisi layanan ilmiah atau produksi bersama tidak boleh dialihkan ke mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Konsumen dapat mem-pin satu aplikasi dari rilis produser yang dibangun secara independen. Rilis produser tersebut harus sudah ada di penyimpanan rilis controller. Dapatkan ID dan `manifestSha256` persisnya dengan `omnitron --json release show <release-id>`; Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**. Catat kedua nilai tersebut dalam konfigurasi konsumen:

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

Bangun konsumen melalui perintah biasa `omnitron release build`. Perintah ini memeriksa gerbang (gate) produser, ukuran dan digest arsip, entri beku, sumber paket, dan target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias konsumen mengubah nama aplikasi di dalam stack-nya; ini tidak membangun ulang arsip atau mengganti SDK produser. Konsumen membawa byte manifes produser yang persis dan arsipnya, sehingga tetap mandiri jika rilis produser yang berdiri sendiri nantinya dihapus dari penyimpanan. Impor bersarang mempertahankan setiap referensi produser dan hasil gerbang independennya.

Di **Releases → Artifacts**, perluas sumber aplikasi untuk melihat repositori dan komit produser, komit SDK, target, dan rantai manifesnya. Teks dan JSON CLI menampilkan asal per-aplikasi yang sama. Kolom sumber tingkat atas konsumen tetap mendeskripsikan build-nya sendiri. Semua ini adalah input build yang tercatat; pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** terverifikasi. Siapkan dan pilih rilis konsumen seperti dijelaskan di atas. Eksekutabel Node, ABI, dan platform produser harus cocok dengan owner eksekusi lokal, serta adaptor dan dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja default-nya adalah paket yang terinstal. `cwd` eksplisit dapat menunjuk data eksternal yang dapat berubah (mutable), tetapi tidak boleh memasukkan kembali kode runtime atau dependensi dari checkout pengembangan. Entri `releaseFrom` juga tidak dapat menimpa `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan watcher.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap produser. Detail prasyarat dan topologi tetap tidak diketahui sampai deklarasinya tersedia melalui siklus hidup aplikasi normal; impor yang belum terselesaikan dilaporkan secara eksplisit. Saat mengganti rilis terpilih, pemeriksaan migrasi membandingkan paket produser aktual dan file migrasi yang ada. Provenans sebelumnya yang hilang atau migrasi yang telah diterapkan yang berubah akan memblokir pembaruan.

Deployment jarak jauh dari aplikasi yang diimpor ditolak sebelum perubahan provisioning atau registrasi. Hal itu memerlukan deklarasi deployment yang ditangkap oleh produser dan owner jarak jauh yang kompatibel; impor lokal tidak memberikan kemampuan tersebut. Owner lokal yang lebih lama mungkin menjalankan paket terverifikasi tanpa melaporkan tanda terima peluncuran (launch receipt). Rilis terpilih dan file yang diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artifak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika suatu layanan seperti gateway membutuhkan file yang dikirim dalam artifak aplikasi. Misalnya, gateway dapat melayani direktori `dist/public` dari aplikasi yang di-pin bernama `web`:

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

Deklarasikan `web` di `apps`. Atur `enabled: false` ketika gateway melayani file-filenya dan stack tidak boleh memulai proses web apa pun. Builder rilis menyertakan artifak yang direferensikan, memeriksa deklarasi mount, dan mencatat setiap program migrasi yang dideklarasikan. Membangun rilis konsumen pertama tidak memerlukan stack yang sedang berjalan atau instalasi konsumen yang sudah ada.

Sebelum menjalankan stack, siapkan dan pilih rilis konsumen. Omnitron memverifikasi payload terinstal dan memasang (mount) direktorinya secara read-only di `target`. Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum artifaknya diinstal.

### Membaca asal aplikasi yang sedang berjalan {#read-the-executing-applications-origin}

Aplikasi yang dikemas dapat menggunakan titik masuk publik `@omnitron-dev/omnitron/runtime` untuk mengaitkan output tahan lamanya dengan byte yang diterima untuk peluncurannya. Bootstrap Omnitron normal menyediakan `RUNTIME_CONTEXT` melalui injeksi dependensi Titan sebelum provider eager diinisialisasi. Hal ini tidak menambahkan dependensi pada Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terinstal, pengikatan SDK, eksekutabel Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas produser dan konsumen bersama output baru. |
| `unavailable` | Lingkungan pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan provenans tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang cacat, payload yang berubah, atau runtime yang tidak cocok akan melempar `RuntimeOriginVerificationError`. Kegagalan ini tidak pernah menjadi konteks `unavailable`. Proses turunan (child) bootstrap terverifikasi harus memuat modul terkompilasi dari instalasi terperiksa yang sama. Pengembangan working-tree mempertahankan jalur pemuatan biasanya.

Konteks terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256`, dan `observedAt`. Artifak yang diimpor mempertahankan rilis, manifes, arsip, komit proyek, dan komit SDK produser aslinya. Konsumen mencatat rilis terpilih dan alias aplikasi secara terpisah. Persiapan lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner yang kompatibel memverifikasi pengikatan konsumen, CLI dan Console mengelompokkan aplikasinya di bawah rilis terpilih tersebut dan mempertahankan setiap produser asli dalam bukti yang diperluas. Produser yang berbeda dalam satu rilis konsumen karenanya tidak disalahartikan sebagai deployment yang saling bertentangan. Bukti konsumen yang hilang atau cacat tidak pernah menjadi pilihan terkonfirmasi; tanda terima peluncuran lama mempertahankan arti aslinya.
Impor jarak jauh tetap tunduk pada batasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload saat startup bukanlah tanda terima peluncuran dari owner proses ataupun verifikasi berkelanjutan atas memori yang sedang berjalan. Owner yang lebih lama dapat mengeksekusi aplikasi sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan kemampuan owner yang tidak didukung.

Untuk skrip terkompilasi yang berdiri sendiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))` sebelum mulai bekerja. Ini memverifikasi entri skrip yang sebenarnya; variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah penggantinya. DTO browser dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa mengimpor API sistem file atau proses. Parsing memvalidasi enam kolom identitas tersebut; itu tidak mengesahkan artifak atau membuktikan bahwa pemanggil memberikan metadata yang jujur.

Untuk pengumpul data, komit sesi ingesti dengan konteks ini sebelum membuka aliran (stream) eksternal, dan pertahankan identitas sesi tersebut di seluruh pemrosesan hilir. Jangan melabeli ulang baris historis atau pesan produser lain dengan runtime agregator saat ini. Pertahankan bukti historis yang tidak ada secara eksplisit.

### Mengemas rilis khusus proyek {#package-a-project-specific-release}

Gunakan titik masuk headless `@omnitron-dev/omnitron/release-archive` ketika proyek menambahkan manifes bertanda tangan atau artifak native miliknya sendiri. Isi direktori staging baru dengan file yang disetujui, lalu hasilkan hash sebelum menambahkan manifes Anda.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` menolak symlink. Penulis arsip juga mendukung tautan relatif internal untuk graf dependensi, mengurutkan entri, mempertahankan bit eksekutabel, dan menghapus stempel waktu (timestamp) sistem file. Pembuatan eksklusif melindungi rilis yang sudah ada ketika dua builder selesai pada saat yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan lakukan commit pada `pnpm-lock.yaml`. Commit proyek yang
dipilih menentukan cara controller memperoleh framework.

- **Registri paket.** Deklarasikan `@omnitron-dev/omnitron` dalam importer
  workspace. Controller menyelesaikan konfigurasi registri proyek, memeriksa
  arsip asli terhadap digest SHA-512 pada lockfile, memverifikasi commit
  sumber bersama mereka, dan memeriksa file paket yang terpasang. Checkout
  Omnitron saudara tidak diperlukan. Arsip harus berisi `gitHead` lengkap;
  paket lama tanpa bukti tersebut tidak dapat menetapkan commit framework-nya.
  Kredensial registri termasuk dalam konfigurasi pengelola paket, bukan
  manifes rilis.
- **Arsip framework yang di-commit.** Sebuah workspace dapat menyematkan
  tarball framework lokal di Git. Berikan commit sumber yang tepat dengan
  `--omni-commit <sha>`. Builder rilis secara independen membangun commit
  tersebut dari sumber yang dipilih, membandingkan isi paket dengan arsip,
  memeriksa digest SHA-512 lockfile mereka, dan memverifikasi file paket yang
  terpasang. Tidak ada penyedia hosting atau nama branch yang wajib. Manifes
  yang ditulis oleh proyek pengguna tidak dapat menetapkan asal paket dengan
  sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace
  ke satu checkout Omnitron. Controller membangun paket yang ditautkan dari
  klon bersihnya. Mencampurkan paket framework tertaut dan registri akan
  menggagalkan build.

### Membaca hasil build {#read-the-build-result}

Manifes yang disimpan berarti pemaketan telah selesai; hal itu tidak berarti
rilis telah lolos pemeriksaannya. CLI dan Console menafsirkan hasil gate dan
artifak tercatat yang sama. `release build` keluar dengan kode **0** hanya
ketika setiap pemeriksaan yang tercatat lolos dan tidak ada artifak yang
gagal, **1** untuk pemeriksaan atau artifak yang gagal, dan **2** ketika
pemeriksaan tidak ada atau belum selesai (termasuk `--skip-gates`, batas waktu
terlampaui, dan pemeriksaan yang dihentikan paksa). Kegagalan lebih
diprioritaskan daripada pemeriksaan yang belum selesai. Sinyal dan
pengecualian build sebelumnya tetap mempertahankan kode keluar bukan nol
standarnya.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan
gate atau artifak yang spesifik, serta menyimpan ID rilis, manifes, log, dan
hasil individualnya untuk diagnosis. Pemeriksaan build yang berhasil tidak
mengotorisasi deployment: admisi tujuan, sumber, runtime, peran, dan siklus
hidup tetap dijalankan saat memilih rilis.

### Memilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah dua hal yang terpisah. Omnitron
menggunakan Git, bukan API penyedia hosting, untuk memeriksa riwayat sumber.
GitHub, GitLab, server privat, mirror, dan repositori lokal menggunakan
kontrak yang sama. Repositori paket resmi merupakan nilai bawaan yang
disediakan oleh metadatanya, bukan persyaratan platform.

Simpan pengaturan bawaan proyek di samping gate rilis yang ada pada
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
`refs/heads/...` lengkap mewajibkan commit yang tepat berada di branch
tersebut; `refs/tags/...` lengkap mewajibkannya cocok dengan tag tersebut.
Mengabaikannya tidak menyiratkan `main`. Konfigurasi dibaca dari commit
proyek yang dipilih. Pemilihan mengikuti satu urutan: penimpaan build,
`omnitron.framework` yang di-commit, lalu metadata repositori paket framework
yang terkunci. Paket lama tanpa metadata repositori menggunakan repositori
yang dideklarasikan paket builder. Pengembangan tertaut menggunakan checkout
tertautnya kecuali sumber eksplisit dipilih. Konfigurasi eksplisit yang tidak
valid akan gagal alih-alih memilih sumber lain secara diam-diam.

Penimpaan per-build yang disengaja menggantikan pemilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau memberikan
penimpaan lingkungan yang tidak kosong memerlukan sesi administrator yang
aktif dan niat audit yang persisten sebelum build dimulai. Skrip sumber dan
pengaturan lingkungan untuk Git, pengelola paket, atau interpreter dapat
mengeksekusi kode sebagai pengguna OS milik controller. Audit mencatat nama
variabel lingkungan, tidak pernah nilainya. Objek lingkungan yang kosong tidak
dianggap sebagai penimpaan. Operator tetap dapat membangun proyek terdaftar
menggunakan pengaturan sumber yang di-commit dan lingkungan controller yang
ada. CLI lokal beroperasi dengan akses yang dimiliki pengguna OS pemanggil;
validasi lingkungan tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir peramban dapat memvalidasi permintaan yang sama dengan
fungsi murni `parseFrameworkSource` dari
`@omnitron-dev/omnitron/release-source`. Fungsi ini mengembalikan kontrak
`FrameworkSource` dan menolak bidang yang tidak dikenal, ref yang ambigu,
serta kredensial; fungsi ini tidak mengambil kode maupun memberikan izin
untuk membangun.

Dialog build Console menampilkan opsi yang sama di bawah **SDK source**.
Build biasa tidak memerlukan bidang tambahan. CLI dan Console melaporkan
repositori, ref, dan commit tepat yang dipilih dalam progres build. Penimpaan
dicatat bersama permintaan build, dan manifes yang dihasilkan menyimpan
repositori yang terselesaikan, commit yang tepat, dan ref apa pun yang
diperlukan. Console menonaktifkan penimpaan tanpa akses administrator aktif
atau ketika controller yang lebih lama tidak melaporkan dukungan; controller
tersebut mempertahankan perilaku pemilihan sumber sebelumnya. Kredensial harus
tetap berada di agen SSH Git atau credential helper; URL yang berisi kata sandi
atau token HTTP ditolak sebelum mencatat permintaan.

Unduhan registri menggunakan konfigurasi, autentikasi, dan klien HTTP milik
pnpm sendiri. Workspace bersih yang dipilih menyediakan `pnpm-workspace.yaml`
dan `.npmrc`; konfigurasi pengguna menyediakan kredensial, termasuk perintah
`tokenHelper` khusus pengguna. Registri cakupan, TLS, dan opsi proksi
mengikuti prioritas yang sama dengan instalasi beku. Verifikasi unduhan tidak
pernah mengeksekusi hook siklus hidup paket atau `.pnpmfile`. Byte terkompresi
asli harus cocok dengan SHA-512 yang di-commit sebelum isinya dapat
menetapkan identitas paket.

Jalankan controller di lingkungan biasa tanpa pengalihan repositori/objek Git
seperti `GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak
penimpaan ini karena dapat mengubah repositori mana yang diperiksa. Eksekutor
rilis mewarisi kunci lingkungan sekitar. Permintaan registri internal yang
mengharuskan penghapusan kunci ditolak sebelum memulai worker; lingkungan
parsial tidak diperlakukan sebagai lingkungan proses yang terisolasi.
Credential helper Git dan konfigurasi SSH tetap tersedia.

### Membangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal proyek terdaftar menyediakan commit yang dipilih; layanan
hosting proyek yang dapat dijangkau tidak diperlukan untuk mengkloning input
lokal tersebut. Gunakan repositori SDK lokal secara eksplisit ketika
commit-nya hanya tersedia di mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder tetap membuat klon bersih, menjalankan instalasi beku dan gate yang
dideklarasikan, serta memverifikasi isi arsip. Dependensi yang telah disiapkan
atau registri yang dapat diakses diperlukan; memilih Git lokal tidak membuat
paket yang hilang menjadi tersedia. Untuk build offline sepenuhnya, siapkan
dependensi tersebut dan perlengkapan gate apa pun terlebih dahulu.

Publikasi sumber adalah pengamatan waktu build yang terpisah. Repositori
lokal dapat menjadi input build yang valid tanpa dipublikasikan secara jarak
jauh. Kegagalan jaringan atau silsilah yang tidak tersedia berstatus
**unverified**, bukan bukti bahwa sebuah commit belum dipublikasikan. Branch
pelacakan jarak jauh yang di-cache saja tidak menetapkan publikasi. Kebijakan
`release.requireOnRemote` pada stack menentukan apakah publikasi jarak jauh
yang terkonfirmasi diperlukan untuk deployment. Jika diabaikan atau bernilai
`false`, publikasi bukanlah prasyarat; rilis tetap harus memenuhi setiap
persyaratan lainnya. Nilai `true` yang eksplisit tetap diberlakukan, termasuk
untuk producer yang diimpor. Penimpaan sumber tidak melewatkan gate,
pemeriksaan checksum, atau kebijakan tersebut. Status ini tidak pernah
menunjukkan di mana aplikasi sedang berjalan. Penggunaan offline juga
mengharuskan sumber yang dipilih, dependensi, dan gate yang dideklarasikan
tersedia di lingkungan tersebut.

Di Console, **Releases → Built with** dan perintah CLI
`omnitron release show` mengidentifikasi sumber framework dan jumlah paket.
Gunakan `--json` pada CLI untuk memeriksa versi npm dan digest integritas yang
tercatat. Pada stack jarak jauh, rilis registri memerlukan execution owner
yang terverifikasi dan target Node yang kompatibel. SDK aplikasinya tetap
berupa graf terpaket persis yang diidentifikasi oleh producer; graf tersebut
tidak harus berbagi commit SDK milik owner. Peningkatan backend saja dapat
meninggalkan owner yang lebih lama tetap menangani aplikasi.

Admisi rilis memperoleh bukti asli melalui kredensial SSH terdaftar,
verifikasi host, dan endpoint Netron privat yang sama seperti instalasi.
Proses ini tidak menyimpulkan kompatibilitas dari versi daemon publik maupun
menuntut aplikasi menggunakan SDK milik controller. Pemeriksaan managed-owner
jarak jauh saat ini mendukung instalasi systemd Linux; instalasi lokal
memverifikasi owner residen dan file eksekusi aslinya di host lokal. Owner
atau izin controller yang berubah membatalkan bukti tersebut. Owner yang tidak
tersedia, target yang tidak lengkap, atau daemon yang terkopel akan
menghasilkan penolakan sebelum migrasi atau mulai ulang aplikasi apa pun.
Perbaiki kondisi yang disebutkan dan ulangi pemeriksaan rilis; mengubah
stempel build tidak menetapkan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi build. Untuk sumber tertaut,
`--omni-commit` memilih revisi. Untuk paket registri, opsi ini memeriksa commit
tepat yang sudah disematkan oleh arsipnya.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` menyertakan bundel statis untuk lingkungan gateway stack
tersebut. Deployment mempertahankan direktori build yang di-mount oleh
gateway yang berjalan maupun yang dihentikan, termasuk gateway lama yang
me-mount build secara langsung. Tautan `current-<project>-<stack>` yang hilang
tidak mengidentifikasi build lain: mount asli tetap terlindungi dari
pembersihan retensi. Tab peramban yang ada tetap memiliki akses ke aset
ber-hash kontennya ketika build yang lebih baru dipublikasikan.

`--keep-source` mempertahankan klon build setelah berhasil. `--skip-gates`
mencatat gate sebagai tidak dijalankan; opsi ini tidak menghasilkan rilis
terverifikasi yang sesuai untuk stack yang memerlukan gate tersebut.

Untuk menjalankan pemeriksaan yang ada pada workspace sebagai gate rilis,
deklarasikan nama skripnya di `package.json` workspace. Misalnya, atur
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
ketika kedua skrip tersedia. Masing-masing dijalankan melalui `pnpm run` secara
berurutan dengan batas waktu per gate (`1..1440` menit penuh; gate yang tidak
terdaftar secara bawaan berdurasi `120` menit dan setiap `GateOutcome` mencatat
`timeoutMs`). Nama gate yang tidak dikenal atau batas waktu di luar rentang
akan menggagalkan pratinjau maupun build, dan builder memverifikasi ulang
kebijakan gate yang disematkan Git serta isi skrip sebelum setiap gate. Skrip
yang gagal atau terhenti membuat setiap gate berikutnya ditandai `not-run`.
Gunakan satu definisi gate per workspace. Proyek yang menyediakan daftar ini
(atau `gateTimeoutMinutes`) sekaligus `scripts/gates.mjs` akan gagal validasi.

Baca hasil gate dan daftar artifak sebelum deployment. Manifes menjelaskan
apa yang dibangun; jejak audit daemon menjelaskan rilis mana yang diambil oleh
sebuah stack.

## Memahami apa yang dibangun dan apa yang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Rilis adalah build tersimpan yang dapat
di-deploy ke beberapa stack; membangun atau mengunduhnya tidak menjalankan
aplikasi apa pun. Pisahkan pengamatan berikut:

| Bukti | Apa yang dibuktikannya |
| --- | --- |
| Manifes rilis | Commit sumber, gerbang build, dan artefak yang dipaketkan |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment terakhir yang tercatat | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat saat build; build baru melakukan kueri ke origin yang dideklarasikan |

Di Console, pilih proyek lalu buka **Rilis**. **Status deployment** mencantumkan
daftar stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi, dan
deployment terakhir yang tercatat. Tampilan yang sama muncul pada detail rilis
dan stack. Tautan stack dan rilis menghubungkan tampilan-tampilan ini. Daftar
artefak menghitung penyimpanan pada controller, dalam filter proyek yang
dipilih. Daftar tersebut bukan jumlah deployment yang aktif. **Beban host tinggi**
mencatat rata-rata beban lima menit host build di atas jumlah inti CPU-nya saat
pemeriksaan selesai; hasil gerbang tetap terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6`
menggambarkan dua stack terkonfigurasi dengan hanya stack jarak jauh yang
berjalan. Rilis historis di samping `test` tidak membuktikan bahwa proses-proses
tersebut masih menggunakan build itu setelah pembaruan berikutnya. Owner yang
telah diperbarui melaporkan tanda terima peluncuran terverifikasi: ID rilis,
SHA-256 manifes asli, SHA-256 artefak, ID peluncuran, dan waktu verifikasi ikut
disertakan bersama setiap pengamatan proses. Console hanya menampilkan **Rilis
peluncuran terverifikasi** ketika setiap aplikasi berjalan yang diamati
memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang, owner
lama, manifes yang berkonflik, dan rilis yang tercampur tetap ditampilkan secara
eksplisit. Tanda terima mengidentifikasi artefak yang diterima saat peluncuran;
tanda terima tidak terus-menerus memeriksa kode yang sudah dimuat ke dalam
memori. Jangan pernah menyimpulkan identitas peluncuran dari catatan audit
terakhir, nama direktori, atau penanda cache build. Node yang tidak terjangkau
atau permintaan inventaris yang gagal tetap berstatus tidak diketahui, bukan
berhenti atau kosong. Tanda terima peluncuran memercayai node, owner prosesnya,
dan sistem berkas lokal; tanda terima tersebut bukan atestasi jarak jauh
bertanda tangan terhadap host yang disusupi atau proses lain dengan hak istimewa
pengguna OS yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara independen dari
`launchId` pada tanda terimanya. Pembaca bersama mewajibkan keduanya cocok
ketika owner menyediakan generation. Hal ini mencakup thread worker, pool
proses, dan aplikasi khusus worker yang tidak memiliki satu PID utama;
`pid: null` tidak berarti aplikasi tersebut telah berhenti. Penggantian proses
anak membatalkan validitas tanda terima saat ini. Untuk aplikasi yang terpasang,
penggantian otomatis mengulangi verifikasi executable asli dan lingkungan
loader sebelum melakukan spawn. Setelah keanggotaan stabil, owner memeriksa
ulang rilis yang terpasang dan hanya mengonfirmasi anak supervisor serta worker
pool yang benar-benar aktif dan diamati sepanjang pemeriksaan tersebut. Berkas
yang berubah, admisi yang gagal, worker yang hilang, atau penghentian bersamaan
membuat alasannya tetap eksplisit sebagai **tidak dilaporkan**. Oleh karena itu,
daur ulang worker normal dapat memperoleh kembali tanda terima terverifikasi
tanpa me-restart seluruh aplikasi. Pengubahan ukuran yang selesai sebagian
tetap dapat mengonfirmasi anggota yang sebenarnya; kesiapan dan jumlah worker
yang diminta tetap menjadi pengamatan terpisah.

Generation yang usang atau tidak valid tidak dapat diselamatkan oleh PID yang
positif. Owner lama tanpa generation mempertahankan pembacaan berbasis PID;
aplikasi tanpa PID utama tetap **tidak dilaporkan** hingga owner yang diperbarui
dapat mengamati peluncurannya. Pembaruan backend saja tidak dapat menciptakan
bukti yang hilang ini. Untuk stack terdistribusi, setiap replika fisik membawa
generation dan tanda terimanya sendiri; baris agregat tidak pernah menggantikan
replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah baca-saja ini menggunakan model yang sama dengan Console. Kode keluar
`0` berarti pengamatan yang tersedia menyelesaikan laporan; `2` berarti bukti
tidak lengkap, termasuk rilis saat ini yang tidak dilaporkan atau
riwayat/inventaris yang tidak tersedia; `1` berarti kegagalan perintah. JSON
memisahkan `inventory`, `history`, dan `runningRelease` per stack. JSON `list`
dan `show` yang lebih lama mempertahankan `deployedOn` demi kompatibilitas dan
mengidentifikasi maknanya dengan `deploymentEvidence: "audit-history"`.

Ketika bukti peluncuran hilang atau instalasi mungkin telah berubah, gunakan
**Periksa berkas terpasang** pada baris Status deployment stack, atau
`--inspect-installed` di CLI. Ini adalah operasi baca-saja eksplisit yang
tersedia bagi viewer; operasi ini tidak pernah berjalan saat polling status dan
tidak pernah me-restart aplikasi. Node mengikat pembacaannya pada pengamatan
owner terbaru atas proses, waktu mulai, dan titik masuk, lalu menghitung hash
arsip yang dipertahankan serta bootstrap saat ini. Controller mencocokkan SHA-256
arsip **dan jumlah byte** terhadap setiap manifes proyek yang cocok.

Hasilnya memisahkan rilis dasar yang dipertahankan dari modifikasi yang
terpasang. Bootstrap yang berubah atau build framework yang dilaporkan berbeda
berstatus **dimodifikasi**. Artefak yang digunakan ulang dapat cocok dengan
beberapa rilis: semua kandidat tetap terlihat sebagai ambigu. Pada instalasi yang
dibekukan, `InstalledArtifactObservation` juga dapat membawa hingga dua
`retentionPins` (`{ releaseId, manifestSha256 }` dari tanda terima v2 privat,
yang dihapus pada `changed-during-inspection`) hanya sebagai petunjuk retensi
positif — bukan bukti kode yang dimuat dan bukan izin untuk menghapus rilis yang
tidak disematkan. Bootstrap yang cocok hanyalah pemeriksaan instalasi sebagian;
berkas lain dan memori yang dimuat belum terbukti. Pengamatan disk tidak pernah
membuat tanda terima peluncuran. Arsip yang hilang, backend node yang tidak
didukung, stempel build yang tidak tersedia, kesalahan katalog, dan perubahan
selama pemeriksaan tetap eksplisit, alih-alih menjadi kecocokan palsu. JSON
menambahkan koleksi `installed` terpisah tanpa mengubah `runningRelease`;
modifikasi, ambiguitas, atau pemeriksaan yang tidak lengkap juga keluar dengan
kode `2`.

Pemeriksaan dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi,
delapan arsip per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per
node. Subproses arsip memiliki batas waktu sepuluh detik dan keluaran terbatas;
pekerjaan disk node memiliki batas waktu 45 detik. Satu stack memeriksa maksimal
16 node dengan empat permintaan bersamaan dan melaporkan setiap node yang
dikecualikan karena anggaran waktu. Instalasi yang lebih besar atau sumber yang
hilang memerlukan investigasi integritas terpisah. Tidak ada jalur berkas,
variabel lingkungan, atau isi arsip yang diterima dari viewer.

Label netral **Riwayat: test** berarti deployment yang tercatat. **Git:
publikasi tercatat** berarti manifes mencatat hasil publikasi sumber yang
positif. **Git: sumber tidak dipublikasikan** berarti manifes mencatat hasil
negatif, termasuk sumber yang secara eksplisit bersifat lokal. **Git: tidak
terverifikasi** berarti builder tidak dapat memastikan publikasi. Label-label
ini menjelaskan bukti sumber, bukan eksekusi di localhost, status unggahan
penyimpanan artefak, atau ketersediaan server Git saat ini.

Build baru melakukan kueri terhadap branch dan tag origin yang dideklarasikan
saat ini. Referensi jarak jauh yang di-cache saja tidak dapat memastikan
publikasi. Manifes yang lebih lama mempertahankan pengamatan pelacakan jarak
jauh yang lebih lemah yang dibuat oleh builder-nya; memperbarui Console tidak
memperkuat atau menulis ulang tanda terima tersebut. Lakukan build ulang untuk
memperoleh pengamatan baru. Kebijakan stack `requireOnRemote` yang ada tetap
mengevaluasi hasil yang tercatat sehingga pembaruan tidak membatalkan rilis
yang disematkan atau rollback secara diam-diam.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment
menggabungkan namespace tersebut ke proyek/stack kanonik dan memilih catatan
terbaru. Catatan yang berkonflik atau stempel waktu yang tidak valid tetap
menjadi ketidakpastian eksplisit; tidak diperlukan pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk browser
mengekspor `readReleaseDeploymentState`, `stackDeploymentHistory`, dan
`readSourcePublication` bagi klien lain. Titik masuk ini menyusun API stack
dan audit yang ada tanpa melakukan provisi, memulai, menghentikan, atau
men-deploy apa pun.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` untuk memasang atau memperbarui hook pnpm yang dikelola. Override `file:` dan `link:` relatif diselesaikan dari workspace konsumen dalam profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang dipublikasikan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal. Bundel
meminta override efektif kepada pnpm, memvalidasi nama paket setiap arsip,
serta mencatat versi dan SHA-256-nya di `BUNDLE.json`. Tujuan akan memasang
byte yang sama persis. Arsip yang hilang atau arsip di luar workspace sumbernya
akan menggagalkan build alih-alih memilih paket yang dipublikasikan secara
diam-diam. Salinan diverifikasi ulang sebelum bundel selesai dibuat; mengubah
arsip selama pengemasan akan menggagalkan build. Isi arsip, konfigurasi
resolusi, dan lockfile juga ikut serta dalam cache build aplikasi, termasuk
penggantian pada versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama dengan
konsumen transitif. Override versi registri juga dipertahankan. Biner khusus
platform dipasang di tujuan; pohon `node_modules` macOS tidak pernah disalin ke
Linux. Setelah memublikasikan dependensi ke npm, perbarui versi dan lockfile-nya,
hapus override arsip lokalnya, dan verifikasi instalasi bersih sebelum
deployment.

### Memverifikasi dependensi dari registri {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis
dengan SHA-512 yang disimpan oleh penerbit. Unggahan yang diterima, tag
distribusi, dan tarball yang dapat diunduh dapat menjadi terlihat pada waktu
yang berbeda. Unduh berdasarkan nama paket dan versi persis dari cache baru
untuk menguji indeks yang sama seperti saat instalasi. Jika pembacaan ini
mengembalikan `ETARGET` setelah npm menerima unggahan, simpan tanda terima asli
dan coba lagi pembacaan saat indeks registri diperbarui.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registri maupun
tanda terima persiapan (Omnitron 0.4.48 menyematkan Xec `0.13.11` dan Kysera
`0.10.8`). Setelah seluruh batch cocok, perbarui manifes dan lockfile secara
bersamaan. Pertahankan pengecualian usia-rilis-minimum tetap terbatas pada versi
paket terverifikasi yang persis. Jalankan dua build dari checkout bersih yang
terpisah dengan executable Node, versi pnpm, dan target yang sama. Bandingkan
runtime, arsip aplikasi, dan aset statis, lalu uji admisi arsip yang dihasilkan
terhadap runtime target. Pendaftaran rilis yang sedang berjalan tetap merujuk ke
digest aslinya.

### Mengikuti transfer jarak jauh {#following-a-remote-transfer}

Buka **Deployment** di workspace proyek atau jalankan
`omnitron --json stack progress <project> [stack]`. Setiap start stack jarak jauh
menetapkan satu ID operasi untuk provisi dan pengiriman di seluruh node-nya.
Bentangkan **Detail transfer** untuk menyalin ID tersebut, stempel waktu, atau
rilis yang dipilih. Dua stack yang berbagi host dan nama aplikasi memiliki
pengamatan terpisah. Laporan terbaru untuk setiap stack, node, dan aplikasi
disimpan di memori controller. Controller versi sebelumnya mungkin mengirimkan
laporan tanpa identitas workspace. Console menyimpan laporan tersebut di balik
kontrol eksplisit. Gunakan **Audit** untuk start yang tercatat dan **Rilis**
untuk bukti artefak mana yang dimuat oleh suatu proses.

## Validasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron saudara (sibling). Pembangun
rilis mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang
disematkan. Perkakas aplikasi dapat menggunakan validasi yang sama melalui entry
point khusus Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Perencana menolak beberapa root sumber eksternal, target non-workspace, dan tata
letak yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa
bahwa tautan yang terpasang dan manifes paket tersedia. Dependensi yang diterbitkan
tidak memerlukan tata letak sibling-checkout. Jangan mengganti validasi ini dengan
batas jumlah tautan yang diizinkan: menambahkan modul framework tidak mengubah
apakah suatu tata letak dapat direproduksi.

Saat memverifikasi lockfile pendahulu yang dipatch selama transisi registri
terlingkup pertama, `@omnitron-dev/omnitron/source-layout` juga mengekspor
`previousPrismLayout(lockfile, selector, digest)` (memerlukan pemilih
`'@omnitron-dev/prism@<semver>'` yang persis dan digest SHA-256 64-heksadesimal
yang cocok dengan `patchedDependencies` milik lockfile serta `patch_hash` milik
setiap snapshot Prism). `readReleaseGraph` dan `readFrameworkLayout` tetap
menolak semua patch `@omnitron-dev/*` lokal pada kandidat rilis.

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

Sebuah atestasi mencatat apa yang diukur oleh probe mengenai suatu rilis pada
stack bernama. Keberhasilan build saja tidak membuktikan bahwa aplikasi yang
di-deploy berjalan dengan baik.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` men-stage probe milik rilis itu sendiri di node stack dan menjalankannya
di bawah lease deployment-nya. Proyek menyediakan implementasi probe-nya. Daemon
mencatat hasilnya serta asal-usul sumber probe.

Sebagai gantinya, untuk mengirimkan hasil yang sudah dikumpulkan:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan satu mode input: `--on-node` atau `--from`. Daemon memeriksa kebaruan
atestasi terhadap riwayat deployment. Kegagalan probe yang tercatat tetap menjadi
kegagalan; menyimpan hasilnya tidak mengubahnya menjadi gerbang yang lolos.

## Pindahkan rilis antar mesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` dalam konfigurasi daemon dan simpan kredensialnya di
vault. Perintah transfer menggunakan penyimpanan artefak:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operasi pull memeriksa rilis yang diterima sebelum membuatnya tersedia secara lokal.
`--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek ketika
penyimpanan ditemukan rusak; ini merupakan operasi perbaikan eksplisit.

### S3 privat pada node build {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder pada mesin yang berbeda. Gunakan endpoint HTTPS-nya ketika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang terikat pada loopback, konfigurasikan builder pada host penyimpanan dengan endpoint lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama dalam konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket penerusan privat bagi setiap transfer. CLI, pekerjaan build, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan penerusan lokal ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya ke tujuan tersebut. Biarkan sesi shell, penerusan agen, PTY, dan penerusan jarak jauh tetap dinonaktifkan. Kunci privat terenkripsi dapat menyebutkan entri vault di `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui pendaftaran node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi cakupan writer ke objek proyeknya dan berikan reader hanya akses yang diperlukan untuk mengambil rilis terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang dikonfigurasi. Inspeksi ini membaca konfigurasi. Konfirmasikan pengiriman aktual dengan menerbitkan rilis yang telah diperiksa, melakukan pull pada host lain, dan membandingkan SHA-256 indeks. Rute SSH yang tertutup membatalkan transfer. Mengulangi operasi akan memeriksa indeks S3. Endpoint loopback pada mesin yang berbeda mengarah ke layanan terpisah kecuali rute dikonfigurasi. Tingkatkan semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk penyimpanan bersama, terbitkan kredensial writer independen untuk setiap prefiks proyek dan kredensial hanya-baca untuk konsumennya. Berikan writer izin PUT bersyarat dan GET pada objek proyek mereka. Simpan identitas administratif di host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Reader harus gagal menulis, builder harus gagal menulis ke prefiks proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah pull pada setiap host yang berpartisipasi dan setelah transfer yang terhenti.

Akun OpenSSH khusus penerusan dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan penerusan soket Unix dan penerusan balik, penerusan agen, X11, dan alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan pastikan kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan `sshd -T -C` yang efektif dan uji tujuan yang diizinkan maupun yang ditolak. Simpan kredensial SSH dan kredensial S3 di vault node masing-masing.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan bersyarat. Image MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan pada peringatan vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Peringatan keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Pertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, prune melaporkan apa yang akan dihapus. Melalui RPC
(`OmnitronRelease.prune`) dan di Console **Releases → Prune**, penghapusan memerlukan
digest `review` heksadesimal 64 karakter yang dikembalikan oleh pratinjau (`apply: true`
versi lama ditolak) serta mendukung cakupan per proyek. Pemangkasan yang diterapkan
melindungi rilis yang disebutkan oleh catatan deployment terbaru dan pilihan stack
aktif (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease`, dan bukti worker atau konsumen). Jika
riwayat tersebut tidak tersedia atau rilis yang tercatat tidak memiliki identitas,
pemangkasan normal yang diterapkan akan menolak. Perlindungan ini tidak membuktikan
identitas proses saat ini; pertahankan artefak pemulihan secara eksplisit dan
selidiki deployment di luar jalur sebelum penghapusan.

Mempertahankan artefak hanyalah salah satu bagian dari pemulihan. Aplikasi
sebelumnya harus tetap kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

### Penghentian arsip pasca-konfirmasi {#post-confirmation-archive-retirement}

Di penyimpanan rilis privat-daemon bawaan milik controller (dilewati setiap kali
`OMNITRON_RELEASES_DIR` disetel, ada build yang sedang berjalan atau mengantre, audit
tidak tersedia, atau ada stack yang memiliki operasi belum selesai, bukti penempatan
tidak lengkap, atau rilis aplikasi belum dikonfirmasi), deployment atau serah terima
baru yang terkonfirmasi secara otomatis menghentikan arsip aplikasi usang yang tidak
lagi dirujuk:

- **Set terlindungi:** mempertahankan 5 build lengkap terbaru per proyek fisik
  (identitas `project` + `omni`), pilihan stack aktif, konfirmasi peluncuran,
  target deployment aktif dan rilis rollback, rilis worker/konsumen, rantai produser
  yang diimpor, checkout dengan `src/`, serta transfer `files:job:*` yang aktif.
- **Pelepasan grant yang telah dikonsumsi:** melepaskan grant publikasi Files yang
  telah dikonsumsi hanya setelah menelusuri mundur rantai deployment terkonfirmasi yang
  tidak terputus sedikitnya dua penggantian terkonfirmasi (`depth >= 2`, menjaga
  rollback) dan memverifikasi satu pekerjaan transfer yang selesai terhadap inode
  direktori rilis fisik.
- **Pelepasan atomik:** di bawah kunci penulis SQLite, memeriksa ulang kepemilikan,
  mengganti nama `<release>/artifacts` menjadi `<release>/.retired-artifacts` secara
  atomik, dan hanya melakukan unlink pada arsip `.tar.gz` yang terverifikasi.
  Direktori rilis, jalur gateway `statics/`, `manifest.json`, dan log persiapan
  tetap utuh, pohon worker yang terpasang tidak disentuh, rilis yang dihentikan keluar
  dari daftar yang dapat di-deploy (`loadRelease` menolak dengan `'The release
  archives have been retired'`), dan hasilnya diaudit sebagai
  `release.retention.archived` atau `release.retention.deferred`.

## Integrasi alat proyek {#project-tool-integration}

Probe dan alat akun yang spesifik untuk aplikasi berada di repositori aplikasi.
Omnitron menyediakan transport node, koordinasi deployment, dan alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace berasal
dari nama proyek terdaftar, diubah menjadi huruf kapital dengan tanda baca diganti
garis bawah. Nilai menggunakan prefiks kontainer aktual milik stack. Oleh karena
itu, proyek bernama `sample` menerima `SAMPLE_PG_CONTAINER`, meskipun kontainernya
menggunakan prefiks kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi lingkungan uji integrasi
tanpa menjadikan identitasnya bagian dari framework.

Alat TypeScript sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini adalah entry point server/CLI: jauhkan dari bundel peramban dan biarkan daemon
menyimpan kredensial transport di vault-nya. CLI reguler dan pipeline Console tetap
menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah men-stage build. Untuk
mengetahui apakah Pipeline tersebut juga mengaktifkan aplikasi yang dimaksud,
periksa target yang tersimpan dan tanda terima eksekusi secara terpisah. Helper di
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat tanpa percobaan ulang atau dependensi. Target mengikat proyek, stack, ID node, commit operator, revisi, dan digest artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang ditinjau? | `matchesDeploymentRequest` membandingkan ID run dan Pipeline, revisi definisi yang diharapkan, target, dan digest tinjauan opsional. Run berparameter tidak memenuhi syarat. |
| Apakah ini melaporkan aktivasi? | `deploymentConfirmed` mensyaratkan keberhasilan untuk run dan satu langkah Xec tersebut, kode keluar nol, serta baris JSON akhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan terlingkup.
Fungsi ini menolak baris yang tidak terkait dari controller lama yang mengabaikan
cakupan. Rute yang tersimpan tidak memberikan wewenang apa pun. Untuk status proses
saat ini, ikuti [rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Bangun commit proyek dan runtime yang disematkan |
| `omnitron release list` | Daftar artefak controller dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Amati penempatan stack, status proses, dan riwayat deployment terpisah |
| `omnitron release show <id>` | Periksa commit, gerbang, dan artefak |
| `omnitron release attest <id>` | Catat hasil probe untuk sebuah stack |
| `omnitron release push <id>` | Unggah ke penyimpanan artefak yang dikonfigurasi |
| `omnitron release pull <id>` | Ambil dan verifikasi rilis yang tersimpan |
| `omnitron release prune` | Pratinjau atau terapkan retensi |

Gunakan `--help` pada suatu perintah untuk melihat kumpulan opsi lengkapnya.

## Menyiapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi paket dan digest artifak. Menginstal ulang suatu versi paket tidak menghapus direktori yang sedang berjalan. Membuka kembali publikasi jarak jauh yang sudah disiapkan akan menggunakan kembali jalur aplikasi yang tercatat (baik `directory`/`treeSha256` utama maupun `requestDirectory`/`requestTreeSha256` untuk managed-handoff beserta `installationDigest`) dan memvalidasi seluruh direktori, akun, serta peta pasangan **sebelum** mengekstrak atau menyentuh aplikasi apa pun — menolak setiap pasangan yang berubah atau ketidaksesuaian direktori alih-alih mengalokasikan direktori tabrakan UUID tambahan. Transfer, validasi arsip, atau pemeriksaan target yang gagal akan membiarkan file aplikasi yang ada tetap di tempatnya. Rilis terperiksa tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan warisan yang eksplisit memiliki pemeriksaan instalasi dan mesin tersendiri; jalur tersebut bukan cadangan untuk rilis terperiksa yang ditolak.

Tanda terima instalasi mencatat SDK dan payload aplikasi yang tidak berubah, identitas produsen dan konsumen, target eksekusi persis, serta pengikatan pemilik fisik. Penggunaan ulang tanda terima milik pemilik lain ditolak meskipun byte SDK-nya cocok. Tahap penyiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat mengubahnya secara diam-diam menjadi aplikasi pengembangan.

Untuk setiap node, semua artifak yang dipilih harus berhasil diinstal dan dimigrasikan sebelum menerbitkan definisi boot baru. Jika satu penyiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi sebelumnya yang berhasil mungkin sudah di-commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel ke belakang dan cadangan basis data yang terverifikasi.

Publikasi mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis dari kontrak upgrade host eksplisit sambil tetap mempertahankan hook-nya, dan menulis file boot privat melalui penggantian file secara atomik. Snapshot registrasi privat pada node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan publikasi atau registrasi. Publikasi multi-file dapat terinterupsi; pemeriksaan preflight upgrade host menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi tidak dengan sendirinya membuktikan bahwa proses yang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Build mendahului checkout yang sedang berjalan {#published-source}

Misalkan suatu checkout terdaftar yang bersih perlu tetap berada pada revisi A sementara branch yang dipublikasikan sudah siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, letakkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek ini menerima tepat tiga bidang.

| Bidang | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Branch yang sedang di-checkout, ref branch lokalnya, dan HEAD harus cocok. |
| `commit` | SHA lengkap dari B, commit berbeda yang merupakan turunan dari A. Ref pelacakan jarak jauh lokal dan branch yang diumumkan oleh remote harus sama-sama mengarah ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Issuer membangun snapshot bersih dari ref pelacakan yang terverifikasi, membiarkan checkout terdaftar dan dependensinya tetap di tempatnya. Perubahan pada salah satu revisi atau remote sebelum pengiriman akan memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, penyiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan branch di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang telah dikirim sempat berjalan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti branch lokal. Untuk serah terima backend, verifikasi secara terpisah semua
[tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Pengujian selektif, build issuer, dan bundel offline {#selective-tests-and-issuer-builds}

- **Pratinjau dan eksekusi pengujian selektif:** pratinjau gerbang pengujian mana yang akan dijalankan oleh build pada revisi yang disematkan sebelum memulainya:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (meneruskan `--test-scope <digest>` yang dikembalikan akan mengikat build pada pilihan persis tersebut; perhatikan bahwa shallow clone tanpa riwayat `--test-base` tidak dapat membuktikan himpunan terdampak). Proyek yang mengimplementasikan gerbang selektif mengekspos
  `scripts/gates.mjs --only=...`. Stack yang mengimpor artifak produsen juga dapat
  memberlakukan `release.requiredProducerGates` di `StackReleaseRequirements`.
- **Build issuer dan bundel registri offline:** delegasikan pembuatan rilis ke
  node issuer terdaftar dengan `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (atau periksa rencana build dengan `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Untuk build issuer Linux x64 tanpa akses registri langsung, sediakan mirror
  offline terverifikasi melalui `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifikasi subtree web offline dan `sourceStamp` native:**
  `inspectReleaseArtifact` memverifikasi baik `subtree: { directory, manifestSha256, artifactSha256 }`
  untuk build web statis maupun `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) untuk artifak native.
- **Adopsi SDK ter-vendor dan persiapan rollback:** vendor revisi Omnitron yang bersih
  dengan `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  dan adopsi melalui `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Sebelum mengalihkan stack konsumen ke rilis SDK registri yang baru, siapkan
  snapshot rollback-nya dengan
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  lalu periksa token persiapan yang dihasilkan dengan
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` dan `--check` bersifat saling eksklusif, dan `--previous` memerlukan
  `--registry-artifacts`).

### Kumpulan aset statis yang tidak dapat diubah {#immutable-static-asset-pools}

Untuk mencegah `ChunkLoadError` saat pengguna tetap membuka tab di antara
deployment frontend, pertahankan aset ber-hash sebelumnya di kumpulan aset immutable milik host pada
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
mencatat manifes tertunda yang persisten untuk pemulihan crash, dan menyajikan respons `404`
asli dengan `Cache-Control: no-store` untuk aset yang tidak ada (tidak pernah menggunakan fallback
HTML SPA). Skrip deployment sisi server dapat menggunakan `RemoteDeployer.carryPreviousBuildForward`
(berlingkup pemilik), `immutableAssetsRoot(owner)`, `publishLocalAssets`, dan
`verifyLocalAssets` (`LocalAssetProof`) dari
`@omnitron-dev/omnitron/operations`.

### Menyiapkan gateway saat situs lama melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta penyiapan selama pengiriman Files **pertama**.
Dari checkout pengendali yang sudah di-build dengan kebijakan aplikasi yang telah ditinjau, berhenti
pada tahap penyiapan untuk memeriksa hasilnya sebelum melakukan peralihan.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Penyiapan memverifikasi pohon kandidat sementara situs asli tetap aktif.
Penyiapan yang sudah ada mempertahankan input aslinya. Saat aktivasi, transisi
`preserve` memeriksa infrastruktur yang sedang berjalan serta pohon sumber dan target
yang telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang sudah ada, kedua peer harus mendukung
`--stage-gateway-lua`. Sertakan opsi ini bersama `--stage-direct-gateway` pada
penyiapan pertama. Hanya satu file reguler `lua/<name>.lua` dengan mode `0644`
yang boleh berubah di pohon yang di-mount. Direktori tersebut harus tetap di-mount sebagai read-only
di kontainer gateway yang sama.

Selama penghentian tertahan, penerima memverifikasi byte yang di-mount, menguji
konfigurasi, dan mengizinkan satu kali muat ulang setelah validasi. Penerima harus mengamati worker
pengganti yang stabil di bawah master yang sama. Pemagaran pemeliharaan gateway menggunakan
compare-and-set Lua Redis pada kunci deploy dan notice, serta baik upgrade host maupun
peluncuran aplikasi memverifikasi `/` dan `/api/main/health` (mewajibkan JSON
`status: "online"` dan menolak fallback HTML SPA) di bawah satu generasi gateway
dan token probe. Pengiriman peluncuran aplikasi menggunakan
`OmnitronProject.dispatchReviewedRelease` (mengikat penghitung percobaan pengendali sekali pakai
sehingga pengiriman yang terinterupsi dapat dilanjutkan satu kali dengan aman, mewajibkan 3 pengamatan sehat
yang baru dengan jarak minimal 5 detik dan memverifikasi `builder.sdk` serta
handle pool worker); deployment Linux tanpa pengawasan juga dapat dijalankan melalui
`pnpm exec xec update deploy <policy>`. Jika ada balasan yang hilang atau worker
mengalami penyimpangan, pertahankan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi
operasi tersebut sebelum melakukan tindakan lain. Jangan mengulangi muat ulang.

Jika unggahan gateway langsung ditolak sebelum publikasi, CLI penerima keluar
dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa mengubah
selektor aktif atau aplikasi yang berjalan. Baik pengendali maupun CLI penerima
dapat meninjau satu kali percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hilangkan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec
memulihkan input penyiapan asli dari jurnal penyiapan. Peninjauan memverifikasi
permintaan asli, kedua pohon aplikasi yang terinstal pada penerima, selektor
aktif, dan bukti penolakan (protokol 1 memeriksa satu unggahan yang ditolak dan belum tersentuh
yang cocok dengan ukuran arsip dan SHA-256; protokol 2 memverifikasi segel penolakan
bertipe). Percobaan ulang hanya menyiapkan pohon statis tanpa menginstal ulang aplikasi,
mengalihkan selektor, atau memuat ulang gateway.

Untuk stack working-tree lokal dengan kontainer yang dipertahankan, lihat
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) untuk meninjau dan
mengesahkan satu perubahan `lua/*.lua` lokal terhadap commit Git dan file yang di-mount secara langsung.
Setelah cold boot pada stack lokal yang dinonaktifkan tanpa pemantau infrastruktur
aktif, tinjau terlebih dahulu kontainer yang dipertahankan dengan
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (yang
menandai `coldGateway: true` dan memerlukan `--review <digest>` eksplisit untuk mencatat
`retainedGatewaySha256`), lalu jalankan
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Mengonfirmasi cold gateway membuat aplikasi tetap berhenti (`savedStart: null`,
`launch: "separate-review-required"`) dan tidak mengizinkan peluncuran, pembaruan SDK,
pencadangan, maupun migrasi basis data.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik yang tidak dapat diubah.
Pilih satu ID node atau `--local` dan berikan `--request` beserta pemilik dan
inventaris sumber yang disematkan. Tanda terima melaporkan file yang ditambahkan dan digunakan kembali.
Hal ini dapat menjaga chunk ber-hash lama tetap tersedia bagi peramban di seluruh peralihan.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun layanan
terdaftar dengan deskriptor arsip privat `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum publikasi:
`omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terinstal dan
bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan
direktori kunci privat, `omnitron fleet receive-static` melakukan streaming dan memvalidasi
arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan secara
read-only, `omnitron fleet select-static` memeriksa atau mengalihkan selektor langsung,
dan `omnitron fleet gateway-operation` menangani publikasi yang disetujui. Jalankan
alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat
[panduan upgrade host](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md).

Untuk migrasi PostgreSQL aditif yang memerlukan penyiapan rilis pengembalian
SDK-sama yang kompatibel (`xec recovery-handlers`), memverifikasi program migrasi
registri historis (`reviewRegistryCliRelease`), dan mengoordinasikan pemilik data
PostgreSQL terdaftar (`xec migrate-release`), lihat
[Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

### Verifikasi startup daemon berikutnya {#verify-daemon-startup}

Sebelum pemutakhiran daemon terkontrol, Omnitron membandingkan inventaris yang sedang melayani dengan konfigurasi yang akan dimuat oleh daemon baru dari disk. Aplikasi yang hilang atau path rilis yang usang akan gagal pada tahap preflight sebelum daemon dihentikan. Executable Node aktual milik daemon yang di-fork akan dicatat dan digunakan kembali untuk restart terkontrol, tanpa mengubah tautan Node global pada host. Pemutakhiran systemd mempertahankan binding runtime unit yang telah dicatat. Pemeriksaan kesehatan khusus aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime akan menggunakan Node 22.23.4 secara default. Runtime yang sudah ada tidak digantikan secara global oleh deployment. Periksa kompatibilitas engine aplikasi dan gunakan konfigurasi runtime atau supervisor dengan cakupan eksplisit saat memutakhirkan host yang menjalankan perangkat lunak lain.
