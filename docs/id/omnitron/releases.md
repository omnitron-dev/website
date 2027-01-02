---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artefak, lakukan atestasi pada stack, dan pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "d229b559ebb09879"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan proses membangun artefak dari men-deploy-nya. Sebuah rilis
mencatat **commit proyek** dan **commit Omnitron** yang digunakan untuk membangun
aplikasinya. Build berjalan dalam clone yang bersih serta menyimpan gate, artefak,
dan manifesnya.

## Pengembangan SDK lokal dan deployment registri {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registri](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan runner build reader yang terpisah. Verifikasi bahwa versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang tepat di katalog pnpm Anda dan lockfile registri yang
dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan hook
pnpm kecil untuk repositori konsumer. Commit hook tersebut beserta lockfile yang
telah diperbarui. Hentikan aplikasi working-tree sebelum mengganti dependensi yang
terpasang. Dari workspace konsumer:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah tersebut membangun paket-paket yang dipilih dan memverifikasi resolusi
fisiknya di seluruh importer workspace. Profil privat di bawah `.omnitron/dev-sdk`
menyediakan override lokal dan kunci pnpm untuk instalasi normal, perintah pengujian,
dan IDE. Biarkan perintah tetap berjalan saat mengedit platform. Perintah ini
memantau perubahan sumber, menunggu build yang berhasil, lalu menyegarkan aplikasi
online yang terdampak yang kebijakan watch-nya diaktifkan pada stack lokal bernama
tersebut. Frontend Vite dapat menyajikan modul hasil build dari paket yang dipilih
melalui jalur HMR normalnya. Hilangkan `--stack` untuk mengelola muat ulang aplikasi
sendiri. Gunakan `--no-watch` untuk menginstal profil secara terpisah. Lanjutkan
dengan `omnitron sdk dev --stack dev`. Pilihan yang disimpan akan tetap bertahan,
tetapi watcher adalah proses latar depan: proses ini berhenti saat perintah tersebut
keluar.

Mengubah pilihan terlebih dahulu akan mempertahankan instalasi dependensi saat ini
dan output build di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari
cadangan basis data aplikasi: salinan ini memungkinkan `sdk recover` untuk memulihkan
byte SDK sebelumnya yang persis sama tanpa membangun ulang atau melakukan resolusi
dependensi lagi. Letakkan cache pada volume pengembangan dengan ruang yang cukup
untuk jumlah byte yang dilaporkan dipertahankan. Build ulang satu kali secara eksplisit
atau start yang ditinjau juga mempertahankan salinan pemulihan ketika pilihan sudah
aktif. Hit cache Turbo masih dapat menggantikan berkas di direktori output.

Untuk pohon `node_modules` berukuran `8 MiB` atau lebih, snapshot pemulihan dev
dan registri menggunakan **format citra pemulihan SDK 1** — dua berkas privat (`data`
sebagai aliran berurutan dan `index` yang mencatat digest SHA-256 per halaman, digest
berkas, mode, stempel waktu, direktori, dan symlink). Memulihkan snapshot format-1
memerlukan CLI yang mendukung format citra 1 (snapshot direktori sebelumnya tetap
dapat dibaca). `omnitron sdk dev --prepared` membaca instalasi langsung dan citra
pemulihan secara bersamaan, `preflightRuntimeRegistrySdks` memeriksa status Git di
awal, memverifikasi hingga tiga root SDK independen secara bersamaan
(`REGISTRY_PROJECT_CONCURRENCY = 3`) dengan pemeriksaan ulang tautan registrasi lintas-peer
pada setiap penyelesaian dan sebelum setiap slot baru, berbagi bukti arsip terurai
yang deterministik (`archiveScope`) di antara para pembaca, serta memungkinkan penelusuran
direktori yang panjang meminjam thread pekerja yang menganggur secara dinamis pada
batas eksekusi (`>= 128` entri tersisa) seiring selesainya pemeriksaan yang lebih pendek.

Sejak Omnitron 0.4.13, setiap baris progres SDK menamai fase berikutnya dan
memberikan durasi fase yang telah selesai beserta total waktu yang telah berlalu.
Inventarisasi mengukur berkas yang dipilih. Retensi menyalinnya dan memeriksa
salinannya. Verifikasi memeriksa ulang berkas asli dan menyimpan bukti pemulihan.
Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan berkas, pemeriksaan input, hashing tanda terima, verifikasi arsip, dan
salinan independen berjalan dengan konkurensi terbatas (salinan pohon saudara paralel
di seluruh jalur bersama, hashing thread pekerja yang dapat dibatalkan untuk pohon
yang nontrivial, dan anggaran deskriptor berkas bersama selama verifikasi arsip framework
yang terpasang). Baris progres melaporkan berkas reguler, tautan simbolis, dan MiB
logis yang telah selesai paling banyak sekali setiap 2 detik selama `retain` dan
sekali pada `verify` (mencakup byte logis termasuk kandidat cache yang dibuang dan
berkas yang di-clone, bukan penggunaan disk fisik). Bukti mencatat konten, mode,
dan tautan simbolis dalam urutan yang deterministik. Jika penyalinan gagal, semua
penulis yang aktif menyelesaikan tugasnya sebelum direktori staging privat dihapus.
Pemulihan menolak pengeditan asing atau penulisan yang terhenti yang kepemilikannya
tidak dapat dipastikan. Hentikan konsumer sumber sebelum pemulihan; batas waktu habis
bukanlah bukti bahwa penulis lama telah berhenti.

Untuk stack working-tree yang sengaja dihentikan, pastikan terlebih dahulu bahwa
penghentian terakhirnya mempertahankan infrastruktur. Dapatkan tinjauan start baru pada
keadaan berhenti tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
# Or wait for two distinct healthy observations of the same process generations:
omnitron stack start example dev --working-tree --infrastructure preserve --review <digest> --wait-healthy 120
```

Watcher membangun SDK dan meminta satu start untuk penghentian tersebut. Generasi
aplikasi pertama yang dikonfirmasi menetapkan tanda terima SDK. Jika balasannya hilang,
periksa keadaan yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola HMR-nya
sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk
satu start yang ditinjau.

`omnitron --json sdk status` melaporkan origin yang aktif dan jumlah impor yang
terverifikasi. Tambahkan `--explain` untuk diagnostik luring yang membandingkan
metadata registri lokal, revisi/pohon checkout, lockfile/input, versi SDK yang
terselesaikan, dan `previous.identity` (mengidentifikasi tanda terima macOS lama
sebagai `device-changed-without-uuid` — tanda terima macOS baru mengikat UUID volume
APFS + inode sehingga mount ulang tetap dapat diverifikasi, dan `verifyPreparedRegistryInputs`
mendukung migrasi dari tanda terima nomor perangkat yang lebih lama) tanpa menghubungi
pemilik eksekusi (`admission: "not-checked"`).
Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada terhadap generasi
pemilik saat ini, termasuk rantai pembaruan runtime `local-sync` yang diterima dan
diverifikasi melalui baseline `registrySdk` baca-saja yang dicatat selama persiapan
runtime lokal yang ditinjau (yang menyelesaikan batas `registeredPath` tertaut ke `root`
fisiknya dan tidak pernah mengubah tanda terima instalasi atau mengotorisasi
pemilihan/pemulihan SDK).
Untuk mengonfirmasi satu peluncuran `preserve` baru (atau perubahan yang terbatas pada
`staticCheckoutFiles` yang dideklarasikan) pada SDK registri yang diterima dan tidak
berubah tanpa menyentuh stack lain, jalankan
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(atau `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Ketika checkout konsumer dengan `scopedReview` yang diterima maju ke commit yang bersih,
`xec update local-auto` juga dapat memverifikasi `stack-reattest` yang diterima secara
independen pada pemilik yang sama melalui
`omnitron --json sdk status --project-dir <root> --stack <stack>` sebelum persiapan
dan lagi sebelum aktivasi.
Revisi repositori konsumer dalam `sdk reattest` dan transisi SDK menerima ID objek Git
huruf kecil lengkap dalam format **SHA-1 (40 hex)** maupun **SHA-256 (64 hex)**
yang cocok dengan `--show-object-format=storage` — hash yang disingkat dan tag akan
ditolak, kedua checkout dalam suatu transisi atau tinjauan statis harus menggunakan
format objek konsumer yang sama, dan revisi framework/runtime (`--omni-commit`,
`--reader-commit`, `framework`) tetap berupa SHA-1 40 karakter.
Saat memeriksa proyek lokal peer yang menyematkan pnpm berbeda selama
`sdk registry --prepare/--check/--review`, atur `OMNITRON_SDK_INSPECTION_PNPM` ke
jalur eksekusi pnpm absolut. Pada transisi registri tercakup **pertama**
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` dengan
`--prepare` atau `--prepared --start-stopped` and tanpa tanda terima peluncuran SDK
sebelumnya), perencana dapat mempertahankan satu patch `@omnitron-dev/prism@<semver>`
tepat yang telah di-commit di bawah `patches/<name>.patch` (blob Git reguler `<= 1 MiB`,
dirujuk oleh `pnpm-workspace.yaml` dan disematkan dengan SHA-256 di dalam lockfile)
untuk rollback setelah verifikasi dalam-memori yang ketat terhadap penggantian teks
LF yang persis di hingga 16 berkas `dist/**/*.js` / `dist/**/*.d.ts` (total `<= 8 MiB`);
patch yang terverifikasi muncul di bawah `plan.before.rollbackPatch` (dicakup oleh
digest tinjauan), sementara rilis kandidat harus berpindah ke versi `@omnitron-dev/prism`
dan commit framework yang berbeda dengan **tanpa** patch `@omnitron-dev/*`. Lihat
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/SDK-REATTEST.md).
Setelah menghentikan aplikasi yang menggunakan SDK dev, pilih perintah yang sesuai
dengan distribusi pada lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi terpasang dan SHA-512 cocok dengan lockfile registri beku. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, berkas paket terpasang, dan dependensi framework transitif cocok. |

Atur `omnitron.release.frameworkInput` dalam manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut pada build rilis. Untuk rilis vendored, berikan revisi framework lengkap dengan `--omni-commit` dan repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum menginstal proyek. Gunakan `omnitron sdk recover` jika peralihan distribusi terhenti.

## Membangun ulang artefak {#rebuilding-an-artifact}

Build yang ditargetkan menyelesaikan nama stack yang sama dengan daemon. Build ini
membaca `omnitron.stacks.json` dari direktori terdaftar di checkout yang bersih,
lalu menerapkan deklarasi dari berkas ekosistem dengan prioritas pada bentrokan nama.
Pemilihan artefak, program migrasi basis data, dan statis gateway menggunakan peta
yang telah diselesaikan tersebut. Berkas stack yang tidak valid akan menghentikan build.

Daftarkan direktori yang berisi konfigurasi ekosistem. Builder meng-clone seluruh
repositori pada commit yang dipilih dan membaca konfigurasi ini dari jalur
terdaftarnya. Dimulai dari sana, builder mencari `pnpm-lock.yaml` terdekat yang
telah di-commit hingga ke root repositori. Direktori lockfile tersebut memiliki
wewenang atas instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang
dapat berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di
`project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi
bootstrap. Selama pengemasan, builder menyelesaikan titik masuk publiknya di dalam
grafik aplikasi yang terpasang. Dependensi Titan yang hanya disediakan oleh workspace
induk akan menggagalkan pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang telah
di-check-in serta manajer paket yang disematkan. Commit proyek di seluruh build,
resolusi workspace, pratinjau pengujian (`previewTests`), inspeksi artefak,
kualifikasi pemulihan (`probeCommit`), penempatan jarak jauh, dan dialog Console
menerima OID Git huruf kecil lengkap dalam format **SHA-1 (40 hex)** maupun
**SHA-256 (64 hex)** (`isGitOid` diekspor dari `@omnitron-dev/omnitron/release-reading`),
yang diberlakukan dengan `--no-replace-objects`, kesetaraan commit yang persis
(sehingga SHA-1 40-hex tidak dapat mencocokkan awalan commit SHA-256 64-hex), dan
format objek yang cocok antara `projectCommit` dan `testBase`; commit framework tetap
berupa SHA-1 40 karakter. Stempel waktu build dalam paket framework yang bersih adalah
waktu commit; catatan rilis mencatat kapan build sebenarnya dijalankan. Ekspor sumber
tanpa metadata Git dapat memasok `SOURCE_DATE_EPOCH` dalam detik Unix bulat untuk
stempel build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan dikemas
secara independen serta memverifikasi bahwa mengubah isi berkas atau izin eksekusi
akan mengubah hash.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut tidak dengan
sendirinya mengidentifikasi proses yang berjalan, atau membuktikan bahwa dependensi
asli yang dibangun untuk macOS akan berjalan di Linux. Gunakan tanda terima peluncuran
dan runtime tujuan saat memeriksa stack.

### Pilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artefak, dan pemangkasan menggunakan
`OMNITRON_RELEASES_DIR` yang sama. Tanpanya, rilis disimpan di
`$OMNITRON_HOME/releases` (bawaan: `~/.omnitron/releases`). Atur variabel ini pada
lingkungan controller dan CLI untuk menempatkan checkout sumber,
dependensi build yang terpasang, log, dan artefak pada disk khusus.

Buat direktori tersebut terlebih dahulu pada disk build yang sudah di-mount. Sebagai contoh:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus berupa path absolut dan sudah ada. Disk yang tidak tersedia
menggagalkan operasi; Omnitron tidak membuat path mount pengganti atau beralih
kembali ke disk sistem. Output build sementara menggunakan direktori privat unik
di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows).
Setiap proses anak menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan
pembatalan akan menghapusnya. Penghentian paksa proses build dapat meninggalkan
data sementara. Jaga agar root sementara tetap pendek saat pengujian membuat soket
Unix. `--keep-source` mempertahankan checkout sumber, tetapi bukan file sementara.

Pemilihan penyimpanan merupakan tanggung jawab host. Penimpaan environment per-build tidak dapat
mengubah path ini. Mengubah direktori tidak memigrasikan katalog yang ada:
pertahankan artefak dan registrasinya, serta koordinasikan relokasi apa pun dengan
build dan deployment yang aktif. Controller yang sedang berjalan harus menerima pengaturan
yang sama melalui aktivasi normal yang telah ditinjau.

### Kualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Pasang dependensi di setiap checkout menggunakan target Node dan versi pnpm
yang dipin oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke seluruh
`node_modules` milik checkout lain juga menggunakan ulang status workspace dan tautan
checkout tersebut; lockfile yang cocok saja tidak menjadikannya instalasi checkout ini.
Sebagai gantinya, bagikan [content-addressable store](https://pnpm.io/symlinked-node-modules-structure)
milik manajer paket. Pada checkout baru, jalankan pemeriksaan proyek yang dideklarasikan secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi ketika store sudah berisi setiap paket yang
diperlukan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan lockfile, pemeriksaan
integritas arsip, dan skrip build yang diizinkan tetap utuh. Menjalankan biner pengujian
di baliknya secara langsung dapat membantu mendiagnosis kegagalan, tetapi tidak membuktikan bahwa titik
masuk manajer paket yang normal berhasil. Dependensi native harus sesuai dengan Node,
sistem operasi, dan arsitektur yang dipilih.

Pemeriksaan salinan kerja mencakup file yang ada selama eksekusi tersebut. Untuk sebuah rilis,
commit sumber yang dimaksud dan gunakan builder yang ada. Builder membuat klona baru,
memasang dari lockfile beku (frozen lockfile), serta mencatat gate dan artefak yang dideklarasikan.
Untuk arsip framework yang di-vendor, berikan revisi sumber lengkapnya dan repositori lokal
yang memuatnya; builder mereproduksi dan memverifikasi byte-nya.
Reproduksi mengeksekusi `pnpm run build` yang dideklarasikan framework, termasuk semua
langkah pembuatan/deklarasi tambahan, dengan pembacaan cache Turbo dinonaktifkan. Langkah ini tidak
menggantikannya dengan daftar tugas parsial. Hasilnya harus cocok dengan SHA-512 setiap arsip
yang di-commit sebelum instalasi aplikasi atau gate dijalankan.
Repositori Git lokal merupakan sumber yang didukung dan tidak memerlukan push.

Build paket SDK saat ini me-resolve compiler dari lockfile workspace. Untuk
SDK historis, simpan alat build yang diperlukan oleh revisi tersebut di dalam `PATH`
builder yang terisolasi. Jika skrip build-nya memanggil `npx`, sertakan npm CLI yang dibundel
dengan distribusi Node.js yang dipin. Jalankan build yang dideklarasikan paket tersebut di dalam
image yang sama, dengan `PATH` dan kebijakan jaringan yang sama, sebelum mengkualifikasi rilis
penuh. Tanda terima untuk build penuh mengidentifikasi artefak yang dihasilkan.

Direktori controller yang terisolasi menjaga registrasi dan output kualifikasi terpisah
dari registri controller yang sedang berjalan. Buat direktori baru untuk percobaan tersebut,
biarkan daemon-nya tetap berhenti, dan gunakan direktori yang sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat berada di dalam subdirektori
monorepo. Deklarasikan gate melalui `omnitron.release.gates` di `package.json` milik
workspace atau `scripts/gates.mjs` yang ada (yang harus berupa blob Git reguler
di dalam commit yang dipin), jangan pernah keduanya. Opsional
`omnitron.release.gateTimeoutMinutes` memetakan nama `omnitron.release.gates` yang
dideklarasikan ke batas waktu dalam menit penuh (`1..1440`, bawaan `120` menit, dicatat di
setiap `GateOutcome.timeoutMs`). Builder memverifikasi nama gate, batas waktu,
input Git `omnitronEsbuildRecovery`, dan isi skrip pada `package.json` — serta keberadaan/tipe `scripts/gates.mjs` — terhadap
commit Git yang dipin setelah instalasi dan sebelum **setiap** skrip gate sehingga
hook siklus hidup tidak dapat mengubah kebijakan gate pasca-checkout. Tanpa keduanya,
manifes mencatat `not-run`; sebuah artefak bukanlah bukti bahwa pengujian lolos.
`OMNITRON_HOME` mengisolasi status controller, bukan basis data pengujian, port aplikasi,
atau layanan eksternal. Konfigurasikan hal-hal tersebut secara terpisah untuk pemeriksaan proyek.

### Pertahankan semantik resolusi pengelola paket {#keep-package-manager-resolution-semantics}

Rilis yang telah diperiksa mempertahankan graf dependensi produksi yang diinstal dari
lockfile yang dibekukan. Penggunaan kembali build melakukan hashing terhadap aturan override pnpm yang efektif,
urutannya, serta isi arsip override lokal. Berkas dengan kualifikasi versi, alias,
selektor khusus induk, dan penghapusan dependensi pun ikut berpartisipasi dalam
identitas build yang sama tanpa dikonversi ke aturan pengelola paket lain.
Mengubah byte arsip pada jalur yang sama membatalkan penggunaan kembali; checkout yang identik
pada jalur sementara lain tidak membatalkannya. Arsip override lokal harus tetap berada di dalam
workspace yang dipilih dan mempertahankan byte yang telah diverifikasi.

Bundel sumber yang dapat diinstal dengan npm merupakan keluaran yang berbeda. Bentuk override
yang didukungnya lebih sempit. Secara khusus, `parent>child` milik pnpm menargetkan turunan
langsung, sedangkan override bersarang pada npm juga memengaruhi keturunan yang lebih dalam. Omnitron
menolak konversi yang tidak didukung alih-alih memperluas efeknya.
Arsip lokal dengan kualifikasi versi juga memerlukan jalur rilis yang telah diperiksa:

```bash
omnitron release build <project>
```

Perintah ini mengemas graf terinstal yang terverifikasi untuk target yang dipilih. Hal ini tidak
melonggarkan pemeriksaan penerimaan sumber, lockfile, arsip, maupun runtime. Lihat
[semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides) asli
dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi catatan asal-usul build publik di CLI, Console, dan manifes yang
diekspor. Gunakan Git credential helper atau SSH agent untuk autentikasi. Build
rilis menolak URL remote yang berisi informasi pengguna HTTP, kata sandi, parameter
kueri, atau fragmen sebelum melakukan kloning atau mencatat alamat tersebut. Nama pengguna
SSH biasa dan jalur repositori lokal tetap didukung.

Manifes yang sudah ada tetapi tidak aman atau cacat format dilaporkan sebagai **invalid manifest**,
disertai alasan penolakan yang aman; manifes tersebut tidak ditampilkan sebagai build yang belum selesai.
Katalog menahan metadata mentahnya, termasuk manifes produser yang disematkan.
Pemeriksaan penerimaan memvalidasi identitas yang sama tanpa mengubah byte yang disematkan. Pulihkan
manifes asli yang terverifikasi atau buat rilis baru dengan remote bebas
kredensial; mengedit manifes yang dipilih akan membatalkan digest-nya.

### Operasi proyek independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build** di Console. Keduanya dikirimkan ke layanan Netron yang sama. ID pekerjaan yang dikembalikan mengidentifikasi pekerjaan di seluruh klien. Menutup klien tetap membiarkan pekerjaan berada di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terinstal, slot build, dan dukungan publikasi. Dialog build Console membaca kapabilitas yang sama dan menghormati controller lama dengan satu builder eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan. Pengiriman duplikat ditolak dengan menyertakan ID pekerjaan yang sudah ada. Gunakan ID tersebut untuk mengikuti atau membatalkan pekerjaan. Controller memulai hingga dua build secara default, atau satu pada builder ber-CPU tunggal. Atur `releaseBuildConcurrency` pada konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan pekerjaan yang masih antre akan menghapusnya sebelum instalasi atau eksekusi. Setiap pekerjaan yang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya masing-masing.

Pekerjaan yang mengantre dan berjalan muncul di tampilan **Releases** milik proyek. Workspace global menampilkan pekerjaan aktif di seluruh proyek. Operator dapat membatalkan satu pekerjaan. Viewer dapat memeriksa progresnya. Override lingkungan memerlukan akses administrator. Riwayat pekerjaan menyimpan nama variabel lingkungan dan menghilangkan nilainya. Setelah restart controller, manifes final memulihkan hasilnya. Pekerjaan yang tidak lengkap diidentifikasi sebagai terputus dan tersedia untuk diperiksa. Gunakan pengiriman baru untuk mencobanya kembali.

#### Terapkan rilis yang memenuhi kualifikasi {#deploy-a-qualified-release}

Lakukan build pada mesin yang sesuai dengan target eksekusi, termasuk executable Node, ABI, dan libc. Titik masuk foreground `release build` mendukung builder CI terisolasi tanpa controller yang berjalan. Penyimpanan rilis kompatibel-S3 bersama yang terkonfigurasi membawa rilis terkualifikasi antara builder dan controller. Indeks dipublikasikan setelah semua byte tiba. Writer saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan S3 PUT bersyarat. Publisher konkuren dengan build berbeda di bawah ID yang sama tidak dapat menimpa payload pemenang. Pengukuran konkuren dari build yang sama digabungkan terhadap indeks saat ini. Reader memverifikasi setiap payload dan manifes sebelum menginstal rilis.

Tingkatkan controller yang memublikasikan atau menarik dari penyimpanan bersama sebelum mengaktifkan penulisan format 2. Reader saat ini juga menerima format 1. Indeks lama yang tidak berubah tetap dalam format 1. Memperbarui isinya atau menjalankan perbaikan akan memublikasikan snapshot format 2 yang terverifikasi. Aplikasi yang sudah terinstal tetap menggunakan pilihan lokalnya. Endpoint S3 harus mendukung PUT bersyarat dan ETag yang kuat.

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

**Releases → Build a release** menawarkan **Publish verified build to shared store** ketika controller mengumumkan tujuan yang terkonfigurasi. Kedua klien mengirimkan pekerjaan yang sama. Publikasi dimulai setelah seluruh gerbang lolos dan artifak yang diminta selesai di-build. Tanda terima final menyertakan SHA-256 indeks. Jika controller kehilangan balasan, periksa pekerjaan dan gunakan `release push <id>` untuk merekonsiliasi build yang selesai. Builder terisolasi tetap dapat menjalankan build foreground dan memublikasikan direktori terperiksanya dengan `release push` dari mesin yang terkonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID rilis yang persis. Pemeriksaan awal bersifat hanya-baca. **Fetch and verify** mentransfer rilis yang hilang ke katalog controller dan mengulang pemeriksaan penerimaan target. Persiapan juga menyiapkan arsip terinstal untuk stack lokal. Operator pada stack berbeda yang meminta rilis hilang yang sama berbagi unduhan tersebut. Direktori lokal yang tidak lengkap tetap dibiarkan utuh untuk investigasi. `stack start --release` eksplisit dapat mengambilnya sendiri dari penyimpanan yang terkonfigurasi. Pelanjutan otomatis menggunakan pilihan yang terinstal.

Selama start, CLI interaktif dan Console menampilkan observasi node dan aplikasi yang terus berubah untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack sementara eksekusi berlanjut. Transfer yang selesai atau umpan progres yang tidak tersedia tidak menandakan start telah tuntas. Setelah deployment, periksa tanda terima peluncuran dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi penerimaan dan start yang sama. Periksa kompatibilitas basis data dan pertahankan titik pemulihan khusus stack ketika migrasi mengubah data yang dipersistenkan.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node yang terpisah, proyek melakukan deployment secara independen. Deployment imutabel menunggu hingga lima menit untuk writer yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 pada deklarasi stack. Nilai nol langsung melaporkan kontensi. `stack progress` dan tampilan deployment Console menampilkan node yang ditempati serta stack yang menahannya. Node lain yang telah diperoleh dilepaskan saat menunggu. Pemeriksaan penerimaan baru mendahului mutasi pertama setelah kontensi. Perintah remote yang belum terselesaikan memerlukan inspeksi. Semua node target harus dapat dijangkau untuk memperoleh lease-nya bagi deployment imutabel.

Desain control plane menjelaskan batas kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multiproyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspeksi asal-usul migrasi {#inspect-migration-provenance}

Artifak aplikasi mencatat paket Git pemiliknya pada
`artifacts[].packageSource`. Peta `migrations` mengidentifikasi berkas migrasi yang
dilacak; `migrationPrograms` mengidentifikasi modul entri yang dideklarasikan secara eksplisit,
termasuk registri yang nama berkasnya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat jalur sumber, blob Git dan SHA-256, serta
jalur terkompilasi dan SHA-256 dari closure terkemas yang sebenarnya. Builder menggunakan
kepemilikan basis data dan override stack yang sama seperti deployment. Dengan `--for <stack>`,
builder mencatat deklarasi stack tersebut. Tanpa stack yang dipilih, builder menggabungkan
stack yang terkonfigurasi dan menolak binding yang berkonflik. Builder memverifikasi berkas fisik
dan byte sumber yang di-commit tanpa mengevaluasi kode aplikasi atau migrasi.

Asal-usul program tidak membuktikan migrasi mana yang dijalankan di dalam basis data, maupun
menginventarisasi setiap berkas sumber yang diimpor. Sebuah registri dapat berubah saat menambahkan
migrasi; sidik jarinya terpisah dari peta berkas migrasi yang imutabel.
Runner Kysera bersama tetap bertanggung jawab membandingkan isi migrasi yang diterapkan
dengan riwayat basis data. Aplikasi yang diimpor mempertahankan catatan
produser. Catatan yang hilang pada artifak yang lebih lama berarti **unknown**, dan
peta berkas migrasi yang kosong tidak membuktikan ketiadaan program migrasi.

### Inspeksi arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik masuk publik `@omnitron-dev/omnitron/release-archive` ketika perkakas
perlu memeriksa modul terkompilasi, biner native, atau aset statis secara luring:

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
dari penyimpanan yang diperiksa. Hasilnya mencakup artifak konsumen, produser dan
target aslinya, closure yang terverifikasi, serta ukuran dan SHA-256 setiap berkas yang diminta.
Penyimpanan default dapat ditimpa dengan `releasesRoot`.

Inspeksi menggunakan kembali pemuatan rilis, ekstraksi berbatas, dan verifikasi closure
lengkap. Inspeksi menerima target yang berbeda dari mesin inspeksi serta
tidak pernah mengimpor kode aplikasi, memulai owner, ataupun mencatat instalasi.
Berkas yang diminta harus berupa anggota reguler fisik. Hashing dilakukan secara streaming;
`includeContents` mengaktifkan pengembalian isi hingga maksimal 4 MiB per berkas dan 16 MiB per permintaan.
Jumlah berkas yang diminta paling banyak 64 berkas, selain entri peluncuran. Salinan sementara
privat dihapus baik saat berhasil maupun gagal. Batas sumber daya pemverifikasi
pohon lengkap yang ada tetap berlaku.

Hal ini membuktikan integritas terhadap manifes tepercaya, bukan izin deployment,
gerbang rilis yang lolos, perilaku aplikasi, maupun keamanan migrasi. Arsip lama
tanpa catatan peluncuran terkompilasi, closure, atau target akan ditolak. Pemuat
bersama memverifikasi semua arsip dalam rilis yang dipilih, sehingga artifak saudara yang tidak ada
atau rusak juga akan menolak inspeksi.

### Cocokkan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang diperiksa berisi kode terkompilasi, dependensi produksi, paket opsional yang terpasang, dan peer yang telah diselesaikan. Bangun arsip tersebut dengan sistem operasi, arsitektur, biner Node, dan libc target. `omnitron release show <release>` dan **Releases → Built with** menampilkan target tersebut. Manifes yang lebih lama menampilkan *Target not recorded*. Keluaran JSON juga menyertakan digest executable Node.

Aplikasi memiliki SDK lengkap dan adaptor bootstrap-nya sendiri. Instalasi lokal dan jarak jauh mempertahankan grafik dependensi terarsip yang sama: byte paket, peer, dependensi opsional, dan identitas modul tetap sama seperti yang diterima oleh build. Owner yang diperbarui secara independen menyediakan supervisi proses dan executable Node yang persis sama; owner tidak menggantikan paket Titan atau Omnitron milik aplikasi. Commit SDK aplikasi dan commit owner merupakan identitas terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi penutupan (*closure verification*) yang sama. Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri peluncuran terkompilasi, grafik paket privat, payload lengkap, target, serta opsi Node yang diizinkan. Pengiriman yang diperiksa berjalan secara luring (*offline*), tanpa memasang dependensi atau mengikat ulang grafik. Ketidakcocokan akan menolak operasi beserta penyebabnya; bangun ulang untuk target yang diperlukan atau perbaiki input yang dideklarasikan, bukan memodifikasi arsip yang sudah terpasang.

Admisi jarak jauh dan pengiriman yang diperiksa menggunakan probe owner native terautentikasi yang sama. Probe ini memverifikasi supervisor terdaftar, proses yang aktif, runtime tersegel, dan protokol eksekusi residen Netron privat 1. Probe mengukur target dengan executable Node owner yang sebenarnya, secara independen dari controller dan shell login SSH. Admisi membandingkan platform, arsitektur, versi Node, ABI native, SHA-256 executable, dan libc terhadap produsen setiap artefak. Commit framework yang cocok tidak dapat menggantikan bukti ini; commit framework yang berbeda tetap valid.

Backend penerima menyediakan ekstraktor dari runtime yang telah diatestasi; owner menyediakan pengikatan eksekusi. Owner ID, PID, dan epoch controller diperiksa sebelum pengiriman, pendaftaran, dan start. Protokol yang tidak dikenal, daemon yang terkopel, atau grant yang berubah akan menolak operasi. Pemeriksaan ini mempertahankan persyaratan peran dan pembatasan penerima (*recipient-fencing*) yang ada; pemeriksaan ini bukan transaksi lintas node. Owner yang lebih lama dapat menjalankan SDK aplikasinya sendiri yang kompatibel tanpa mengklaim kapabilitas tanda terima peluncuran (*launch receipt*) yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus cocok dengan nilai yang tercatat di dalam arsip. Path modul tambahan, loader, dan preload tidak dapat diatestasi. Verifikasi bootstrap rilis memeriksa tree Git dalam batch terbatas, verifikasi aplikasi beku menghitung `treeSha256` dalam satu lintasan (dan peluncuran klasik melewati verifikasi pra-introspeksi yang redundan), dan setelah start, owner memverifikasi titik masuk aplikasi, runtime, serta tree file yang terpasang. Tanda terima peluncuran (*launch receipt*) memungkinkan CLI dan Console membedakan riwayat pengiriman dari rilis yang benar-benar dijalankan oleh suatu proses.

### Tafsirkan start jarak jauh setelah balasan hilang {#remote-start-evidence}

Koneksi yang terputus meninggalkan dua pertanyaan terpisah. Apakah node penerima sudah memulai aplikasi? Dapatkah controller mengonfirmasi rilis mana yang sedang berjalan? Periksa tanda terima peluncuran (*launch receipt*) penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi start.

Controller dapat membaca diagnostik tercakup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda, timeout, koneksi daemon yang terputus, dan konfigurasi yang berubah. Start parsial dapat menyertakan jumlah aplikasi yang online. Keluaran CLI mentah tetap berada di node penerima.

Provisi dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Provisi memeriksa identitas kontainer yang sama dan hasil provisi lengkap sebelum instalasi aplikasi.

### Pin stack lokal {#pin-a-local-stack}

Stack lokal dapat memisahkan kode aplikasinya dari checkout pengembang. Rilis yang dipilih mengidentifikasi arsip dan manifes yang digunakan untuk start di masa mendatang. Konfigurasi proyek yang terdaftar tetap menyediakan direktori kerja, lingkungan, lokasi data, dan infrastrukturnya. Stack yang belum pernah memilih rilis akan terus melakukan start dari working tree-nya.

Admisi membandingkan input sumber konfigurasi dengan commit rilis. Impor relatif dapat menjangkau konfigurasi saudara atau file bersama di mana saja dalam repositori yang sama; file tersebut dan direktori konfigurasi yang dikirim ikut serta dalam pemeriksaan. Tautan simbolik (*symbolic link*) yang digunakan beserta target teresolusinya sama-sama berpartisipasi: mengubah tautannya saja tidak dapat secara diam-diam memilih konfigurasi lain dengan byte saat ini yang identik. Setiap tautan yang digunakan harus dilacak, termasuk tautan di dalam path direktori; target teresolusinya harus tetap berada di dalam repositori yang sama dan tidak boleh berupa input sumber yang diabaikan (*ignored*). Aturan yang sama berlaku untuk tautan yang digunakan oleh file konfigurasi yang dikirim. Tautan yang tidak dilacak atau keluar dari repositori, target yang diabaikan, kode yang diimpor dari luar repositori, dan sumber di dalam submodul Git tanpa pengikatan terverifikasinya sendiri akan menolak admisi.

Kesalahan inventaris input akan menghentikan persiapan; hal itu tidak secara diam-diam mengurangi kumpulan file yang diperiksa. File runtime biasa yang diabaikan, seperti rahasia lokal mesin yang dibaca secara eksplisit oleh konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi terhadap commit rilis. Pengecualian ini tidak membuat kode impor yang diabaikan atau target symlink yang diabaikan menjadi dapat diterima. Tanda terima sumber (*source receipt*) tidak mengatestasi setiap file atau layanan eksternal yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi memerlukan entri terpaket dan grafik dependensi produksi yang lengkap. Aplikasi bootstrap harus menyelesaikan adaptor Titan dan Omnitron miliknya sendiri yang kompatibel. Secara default, bootstrap yang dipaketkan adalah `dist/bootstrap.js`. Atur `releaseEntry` aplikasi untuk memilih file JavaScript terkompilasi yang berbeda di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`. Persiapan memverifikasi arsip dan menaruhnya di direktori privat (*staging*). Proses ini dapat berjalan saat stack melayani lalu lintas. Persiapan yang berhasil dapat melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`. File sudah siap, tetapi aplikasi yang aktif masih menggunakan kode sebelumnya. Untuk stack lokal yang dimiliki secara independen, `declarations: "refresh-required"` berarti controller memerlukan deklarasi dari kandidat spesifik ini sebelum dapat meninjau preservasi. Administrator menjalankan `omnitron topology refresh <project> <stack> --release <release>` saat deployment saat ini melayani. Periksa setiap kegagalan penangkapan per aplikasi. Periksa admisi lagi dan jalankan `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` untuk meninjau sumber daya aktual sebelum menjadwalkan penghentian. Penempatan yang memerlukan penghentian akan tetap melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>` dan sepakati jendela pemeliharaan aplikasi. Untuk menjaga basis data dan kontainer stack lainnya tetap berjalan, tinjau `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu jalankan mode yang sama dengan `--review <digest>`. Perintah ini menghentikan aplikasi, menonaktifkan pemulihan otomatis (*automatic resume*), serta mempertahankan kepemilikan infrastruktur dan rilis yang dipilih. Konfirmasikan setiap tanda terima penghentian (*stop receipt*) sebelum melanjutkan. Hilangkan `--keep-infrastructure` hanya ketika rencana yang ditinjau mencakup penghapusan kontainer. Pertahankan rilis atau working tree sebelumnya tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`. Verifikasi kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Start biasa berikutnya, termasuk pemulihan controller, akan memilih manifes yang sama. Muat ulang proyek mempertahankan entri rilis fisik.

Controller menyimpan ID terpilih dan SHA-256 manifes di SQLite. Owner menjaga aplikasi tetap terisolasi (*fenced*) saat definisinya berubah. Jika owner kehilangan pengakuan (*acknowledgement*) selama peralihan, periksa stack sebelum mengeluarkan start eksplisit untuk menyelesaikan operasi. Konten rilis yang berubah atau hilang akan memblokir peluncuran.

Sebelum menguji pemulihan crash controller, periksa apakah `execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan atau memulai aplikasi akan membatalkan sertifikat sebelumnya. Crash sebelum sertifikat berikutnya membuat owner residen tetap melayani aplikasinya dan supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah crash backend](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, pastikan aplikasi yang terdampak telah berhenti dan jalankan perintah start yang sama dengan ID rilis sebelumnya. Jika sumber aslinya adalah working tree, gunakan `omnitron stack start <project> <stack> --working-tree`. Pilihan ini memengaruhi restart berikutnya. Migrasi basis data, penulisan eksternal, dan event yang masuk selama waktu henti memerlukan rencana kompatibilitas dan pemulihannya sendiri. Rollback kode tidak memulihkan data tersebut.

Pin lokal memerlukan owner eksekusi independen yang terhubung pada macOS atau Linux serta digest executable Node yang tercatat pada waktu build. Alokasi yang dimiliki oleh controller lain mengambil rilisnya dari controller tersebut. Gateway lokal yang melayani direktori statis working-tree yang dapat diubah tidak dapat menggunakan pemilihan rilis ini. Aplikasi yang bergantung pada skrip atau symlink di luar arsip harus memaketkan dependensi tersebut sebelum dapat di-pin.

### Mengubah aplikasi pada stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan start eksplisit yang sama ketika stack lokal menambah atau menghapus aplikasi. Stack pengembangan yang tidak di-pin menggunakan kontrak owner yang sama dengan konfigurasinya yang terdaftar. Owner harus mengumumkan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan admisi rilis Console menunjukkan registrasi yang dipertahankan mana saja yang akan dipensiunkan. Owner yang lebih lama melaporkan pemutakhiran owner yang diperlukan sebelum rilis terpilih berubah.

1. Simpan konfigurasi, rilis, dan rencana pemulihan data sebelumnya. Siapkan konfigurasi dan rilis baru, termasuk arsip produsen yang lengkap untuk setiap aplikasi yang diimpor. Hash skrip shared worker saja tidak mem-pin SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris yang dipertahankannya mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` bila basis data dan kontainer lainnya harus tetap berjalan.
3. Mulai rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara persis, membuang pantauan sumber (*source watch*) yang usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar grafik target. Owner kemudian menerima startup berurutan sesuai dependensi yang normal. Log, artefak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis yang teramati dan kesehatan setiap aplikasi. Setelah gangguan pada controller, periksa status owner yang sebenarnya dan coba ulang start yang dipilih secara eksplisit. Pemulihan dingin (*cold recovery*) membaca pilihan SQLite yang sama. Boot dan pemulihan otomatis (*automatic resume*) tidak pernah menghapus aplikasi yang dipertahankan dengan sendirinya.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan dibuat kembali dari artefak tersegel asli tersebut. Rencana yang kedaluwarsa, keluarnya proses yang belum terkonfirmasi, operasi yang belum selesai, atau penulisan tahan lama (*durable write*) yang gagal akan memblokir transisi; hal tersebut tidak dianggap sebagai penghapusan yang berhasil.

Untuk ekspansi aplikasi tunggal yang dapat dibalikkan pada penerima yang mengumumkan `stoppedStackReconciliation`, `omnitron stack check-release` dan `omnitron stack start` menerima `--infrastructure preserve --add-application <name>` (untuk satu aplikasi independen tanpa dependensi startup atau migrasi) dan `--return-expansion <digest>` (dengan `--deployment-review`) untuk kembali dengan bersih.

Stack pengembangan yang terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama mempertahankan grafik produsen tersegelnya. Memisahkan stack campuran yang sudah ada tetap memerlukan satu penghentian yang ditinjau terhadap semua aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian atau pemilihan sumber publik per aplikasi yang persisten, dan tidak membuat peralihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terpengaruh.

### Mode pengembangan dan rilis yang dipilih {#development-mode-and-a-selected-release}

Stack lokal dapat menjalankan working tree yang terdaftar atau rilis yang dipilih.
Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak
berarti bahwa kode yang berjalan berasal dari checkout tersebut. Periksa identitas
rilis yang teramati dan entry point masing-masing aplikasi. Server web statis yang
dipaketkan tidak menjalankan Vite maupun menyediakan HMR; mengedit checkout tidak
dapat memperbarui server tersebut.

Pemilihan persisten saat ini berlaku untuk **seluruh stack**.
`stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya
dan memerlukan penghentian yang ditinjau atas stack tersebut. `project reread`
mempertahankan rilis yang dipilih. Saat ini tidak ada peralihan per aplikasi yang
tahan lama antara kode working-tree dan kode rilis. Jangan mengganti payload yang
terpasang atau mendefinisikan ulang entri owner secara privat untuk menyimulasikannya:
hal itu melewati pemilihan dan dapat hilang saat pemulihan.

Transisi per aplikasi yang andal memerlukan pemilihan sumber persisten yang sama
pada startup, reread, dan diagnostik, bersama dengan transisi owner yang cakupannya
dibatasi pada aplikasi yang dipilih. Transisi tersebut harus mempertahankan identitas
proses lain, bertahan melewati interupsi controller, dan menyimpan sumber sebelumnya
untuk rollback. Hingga kontrak tersebut diimplementasikan dan dikualifikasi, stack
yang berisi layanan ilmiah bersama atau layanan produksi tidak boleh dialihkan ke
mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Konsumen dapat menyematkan satu aplikasi dari rilis produsen yang dibangun secara
independen. Rilis produsen tersebut harus sudah ada di penyimpanan rilis controller.
Dapatkan ID dan `manifestSha256` persisnya dengan `omnitron --json release show <release-id>`;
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
memeriksa gate produsen, ukuran dan digest arsip, entri beku, sumber paket, dan
target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias
konsumen mengubah nama aplikasi di dalam stack-nya; alias ini tidak membangun ulang
arsip atau mengganti SDK produsen. Konsumen membawa byte manifes produsen yang
persis beserta arsipnya, sehingga tetap mandiri apabila rilis produsen berdiri
sendiri tersebut kemudian dihapus dari penyimpanan. Impor bersarang mempertahankan
setiap referensi produsen dan hasil gate independennya.

Di **Releases → Artifacts**, perluas sumber aplikasi untuk melihat repositori dan
commit produsennya, commit SDK, target, dan rantai manifes. Teks CLI dan JSON
menampilkan asal per aplikasi yang sama. Field sumber tingkat atas milik konsumen
tetap mendeskripsikan build-nya sendiri. Ini merupakan input build yang tercatat;
pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** yang terverifikasi.
Siapkan dan pilih rilis konsumen sebagaimana dijelaskan di atas. Executable Node,
ABI, dan platform produsen harus cocok dengan execution owner lokal, serta adapter
dan dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja
default-nya adalah paket yang terpasang. `cwd` eksplisit dapat menunjuk ke data
eksternal yang dapat diubah, tetapi tidak boleh memasukkan kembali kode runtime atau
dependensi dari checkout pengembangan. Entri `releaseFrom` juga tidak dapat menimpa
`bootstrap`, `script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan watcher.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap produsen. Detail prasyarat
dan topologi tetap tidak diketahui hingga deklarasinya tersedia melalui siklus hidup
aplikasi normal; impor yang belum terselesaikan dilaporkan secara eksplisit. Saat
mengganti rilis yang dipilih, pemeriksaan migrasi membandingkan paket produsen yang
sebenarnya dan file migrasi yang ada. Provenans sebelumnya yang hilang atau migrasi
yang sudah diterapkan yang berubah akan memblokir pembaruan.

Deployment jarak jauh untuk aplikasi yang diimpor ditolak sebelum perubahan
provisioning atau registrasi dilakukan. Hal tersebut memerlukan deklarasi deployment
yang ditangkap oleh produsen dan owner jarak jauh yang kompatibel; impor lokal
tidak memberikan kapabilitas tersebut. Owner lokal yang lebih lama mungkin menjalankan
paket yang terverifikasi tanpa melaporkan tanda terima peluncuran. Rilis yang dipilih
dan file yang diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak
disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artefak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika layanan seperti gateway memerlukan
file yang disertakan dalam artefak aplikasi. Sebagai contoh, gateway dapat menyajikan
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

Deklarasikan `web` di dalam `apps`. Atur `enabled: false` ketika gateway menyajikan
file-nya dan stack tidak perlu memulai proses web. Pembangun rilis menyertakan
artefak yang direferensikan, memeriksa deklarasi mount, dan mencatat program migrasi
apa pun yang dideklarasikan. Membangun rilis konsumen pertama tidak memerlukan stack
yang sedang berjalan maupun instalasi konsumen yang sudah ada.

Sebelum memulai stack, siapkan dan pilih rilis konsumen. Omnitron memverifikasi
payload yang terpasang dan memasang direktorinya secara read-only di `target`.
Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang
masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan
sebelum artefaknya dipasang.

### Membaca asal aplikasi yang sedang berjalan {#read-the-executing-applications-origin}

Aplikasi yang dipaketkan dapat menggunakan entry point publik `@omnitron-dev/omnitron/runtime`
untuk mengaitkan output tahan lamanya dengan byte yang diizinkan untuk peluncurannya.
Bootstrap Omnitron normal menyediakan `RUNTIME_CONTEXT` melalui injeksi dependensi
Titan sebelum eager provider diinisialisasi. Hal ini tidak menambahkan dependensi
pada Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri yang dikompilasi, payload yang terpasang, binding SDK, executable Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas produsen dan konsumen bersama output baru. |
| `unavailable` | Pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan provenans tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang cacat, payload yang berubah, atau runtime yang tidak cocok akan melempar
`RuntimeOriginVerificationError`. Kegagalan ini tidak pernah berubah menjadi konteks
`unavailable`. Child bootstrap yang terverifikasi harus memuat modul yang dikompilasi
dari instalasi yang telah diperiksa yang sama. Pengembangan working-tree tetap
menggunakan jalur pemuatan biasanya.

Konteks yang terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256`, dan `observedAt`. Artefak yang diimpor mempertahankan
rilis, manifes, arsip, commit proyek, dan commit SDK milik produsen asli. Konsumen
mencatat rilis yang dipilih dan alias aplikasi secara terpisah. Persiapan lokal dan
pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner
yang kompatibel memverifikasi binding konsumen, CLI dan Console mengelompokkan
aplikasinya di bawah rilis yang dipilih tersebut dan mempertahankan setiap produsen
asli dalam bukti yang diperluas. Produsen yang berbeda dalam satu rilis konsumen
karenanya tidak disalahartikan sebagai deployment yang saling bertentangan. Bukti
konsumen yang hilang atau cacat tidak pernah menjadi pemilihan yang terkonfirmasi;
tanda terima peluncuran lama mempertahankan arti aslinya.
Impor jarak jauh tetap tunduk pada batasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload saat startup
bukanlah tanda terima peluncuran process-owner atau verifikasi berkelanjutan atas
memori yang sedang berjalan. Owner yang lebih lama dapat mengeksekusi aplikasi
sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat
menambahkan kapabilitas owner yang tidak didukung.

Untuk skrip terkompilasi yang berdiri sendiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))`
sebelum memulai pekerjaan. Ini memverifikasi entri skrip yang sebenarnya; variabel
lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah penggantinya.
DTO browser dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan
`parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa
mengimpor API sistem file atau proses. Parsing memvalidasi keenam field identitas;
hal ini tidak mengizinkan artefak atau membuktikan bahwa pemanggil memberikan metadata
yang benar.

Untuk pengumpul data, commit sesi ingesti dengan konteks ini sebelum membuka aliran
eksternal, dan pertahankan identitas sesi tersebut di seluruh pemrosesan hilir.
Jangan memberi label ulang pada baris historis atau pesan produsen lain dengan
runtime agregator saat ini. Pertahankan bukti historis yang tidak ada agar tetap eksplisit.

### Memaketkan rilis khusus proyek {#package-a-project-specific-release}

Gunakan entry point headless `@omnitron-dev/omnitron/release-archive` ketika sebuah
proyek menambahkan manifes bertanda tangan atau artefak natif miliknya sendiri. Isi
direktori staging yang baru dengan file yang disetujui, lalu buat hash sebelum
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
dan menghapus timestamp sistem file. Pembuatan eksklusif melindungi rilis yang sudah
ada ketika dua builder selesai pada saat yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan commit file `pnpm-lock.yaml` miliknya. Commit proyek yang dipilih
menentukan cara controller memperoleh framework.

- **Registri paket.** Deklarasikan `@omnitron-dev/omnitron` di dalam importer workspace.
  Controller akan me-resolve konfigurasi registri proyek, memeriksa arsip asli
  terhadap digest SHA-512 pada lockfile, memverifikasi commit sumber bersama
  mereka, dan memeriksa file paket yang terpasang. Checkout Omnitron yang
  bersebelahan tidak diperlukan. Arsip harus berisi `gitHead` lengkap; paket
  lama tanpa bukti tersebut tidak dapat menetapkan commit framework-nya.
  Kredensial registri berada di konfigurasi package manager, bukan di manifes rilis.
- **Arsip framework yang di-commit.** Sebuah workspace dapat menyematkan tarball
  framework lokal di Git. Sertakan commit sumber yang tepat dengan `--omni-commit <sha>`.
  Pembangun rilis secara independen membangun commit tersebut dari sumber yang dipilih,
  membandingkan isi paket dengan arsip, memeriksa digest SHA-512 lockfile-nya,
  dan memverifikasi file paket yang terpasang. Tidak ada penyedia hosting atau nama
  branch yang wajib ada. Manifes yang ditulis oleh proyek konsumen tidak dapat
  menetapkan asal paket dengan sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace ke
  satu checkout Omnitron. Controller akan membangun paket tertaut tersebut dari
  clone-nya yang bersih. Mencampur paket framework tertaut dan dari registri akan
  menggagalkan build.

### Membaca hasil build {#read-the-build-result}

Manifes yang dipertahankan berarti pengemasan telah selesai; ini tidak berarti rilis
telah lolos pemeriksaannya. CLI dan Console menafsirkan hasil gate dan artefak yang
sama yang tercatat. `release build` keluar dengan kode **0** hanya ketika setiap
pemeriksaan yang tercatat lolos dan tidak ada artefak yang gagal, **1** jika ada
pemeriksaan atau artefak yang gagal, dan **2** ketika pemeriksaan tidak ada atau
belum selesai (termasuk `--skip-gates`, timeout, dan pemeriksaan yang dihentikan
paksa). Kegagalan lebih diprioritaskan daripada pemeriksaan yang belum selesai.
Sinyal dan pengecualian build yang terjadi lebih awal tetap mempertahankan kode
keluar bukan nol sebagaimana mestinya.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan gate
atau artefak yang spesifik, serta mempertahankan ID rilis, manifes, log, dan hasil
individualnya untuk diagnosis. Pemeriksaan build yang berhasil tidak mengotorisasi
deployment: admisi tujuan, sumber, runtime, peran, dan siklus hidup tetap dijalankan
saat memilih rilis.

### Memilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah dua hal yang terpisah. Omnitron menggunakan
Git alih-alih API penyedia hosting untuk memeriksa riwayat sumber. GitHub, GitLab,
server privat, mirror, dan repositori lokal menggunakan kontrak yang sama. Repositori
paket resmi merupakan nilai default yang disediakan oleh metadatanya, bukan
persyaratan platform.

Simpan default proyek di samping release gate yang ada di `package.json` workspace:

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
`refs/heads/...` lengkap mengharuskan commit yang tepat termasuk dalam branch
tersebut; `refs/tags/...` lengkap mengharuskannya cocok dengan tag tersebut.
Mengabaikannya tidak berarti menggunakan `main`. Konfigurasi dibaca dari commit
proyek yang dipilih. Pemilihan mengikuti satu urutan: override build,
`omnitron.framework` yang di-commit, lalu metadata repositori paket framework
yang terkunci. Paket lawas tanpa metadata repositori menggunakan repositori yang
dideklarasikan oleh paket builder. Pengembangan tertaut menggunakan checkout
tertautnya kecuali sumber eksplisit dipilih. Konfigurasi eksplisit yang tidak
valid akan gagal alih-alih memilih sumber lain secara diam-diam.

Override per-build yang disengaja menggantikan pemilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau menyertakan override
environment yang tidak kosong memerlukan sesi administrator aktif dan audit intent
yang persisten sebelum build dimulai. Skrip sumber dan pengaturan environment
untuk Git, package manager, atau interpreter dapat mengeksekusi kode sebagai pengguna
OS controller. Audit mencatat nama variabel environment, tidak pernah nilainya.
Objek environment yang kosong tidak dianggap sebagai override. Operator tetap dapat
membangun proyek terdaftar menggunakan pengaturan sumber yang di-commit dan
environment controller yang ada. CLI lokal beroperasi dengan akses pengguna OS yang
menjalankannya; validasi environment tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir browser dapat memvalidasi permintaan yang sama dengan fungsi
murni `parseFrameworkSource` dari `@omnitron-dev/omnitron/release-source`.
Fungsi ini mengembalikan kontrak `FrameworkSource` dan menolak field yang tidak
dikenal, ref yang ambigu, serta kredensial; fungsi ini tidak mengambil kode atau
memberikan izin untuk melakukan build.

Dialog build Console menampilkan opsi yang sama di bawah **SDK source**. Build
biasa tidak memerlukan field tambahan. CLI dan Console melaporkan repositori, ref,
dan commit tepat yang dipilih dalam progres build. Override dicatat bersama
permintaan build, dan manifes yang dihasilkan mempertahankan repositori yang
di-resolve, commit yang tepat, serta ref apa pun yang diperlukan. Console
menonaktifkan override tanpa akses administrator aktif atau ketika controller versi
lebih lama tidak melaporkan dukungan; controller tersebut mempertahankan perilaku
pemilihan sumber sebelumnya. Kredensial harus tetap berada di SSH agent atau
credential helper milik Git; URL yang berisi kata sandi atau token HTTP ditolak
sebelum permintaan dicatat.

Unduhan registri menggunakan konfigurasi, autentikasi, dan klien HTTP milik pnpm
sendiri. Workspace bersih yang dipilih menyediakan `pnpm-workspace.yaml` dan
`.npmrc`; konfigurasi pengguna menyediakan kredensial, termasuk perintah
`tokenHelper` khusus pengguna. Registri scope, TLS, dan opsi proxy mengikuti
prioritas yang sama seperti frozen install. Verifikasi unduhan tidak pernah
mengeksekusi siklus hidup paket atau hook `.pnpmfile`. Byte terkompresi asli harus
cocok dengan SHA-512 yang di-commit sebelum isinya dapat menetapkan identitas paket.

Jalankan controller di environment biasa tanpa pengalihan repositori/objek Git
seperti `GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak override
ini karena dapat mengubah repositori mana yang diperiksa. Eksekutor rilis mewarisi
kunci environment sekitar. Permintaan registri internal yang mengharuskan penghapusan
suatu kunci akan ditolak sebelum memulai worker; environment parsial tidak
diperlakukan sebagai environment proses yang terisolasi. Credential helper Git dan
konfigurasi SSH tetap tersedia.

### Membangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal proyek terdaftar menyediakan commit yang dipilih; layanan
hosting proyek yang dapat dijangkau tidak diperlukan untuk melakukan clone input
lokal tersebut. Gunakan repositori SDK lokal secara eksplisit ketika commit-nya
hanya tersedia di mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder tetap membuat clone yang bersih, melakukan frozen install dan menjalankan
gate yang dideklarasikan, serta memverifikasi isi arsip. Dependensi yang telah
disiapkan atau registri yang dapat diakses tetap diperlukan; memilih Git lokal
tidak membuat paket yang hilang menjadi tersedia. Untuk build offline sepenuhnya,
siapkan dependensi tersebut dan fixture gate apa pun terlebih dahulu.

Publikasi sumber adalah pengamatan terpisah pada waktu build. Repositori lokal
dapat menjadi input build yang valid tanpa harus dipublikasikan secara remote.
Kegagalan jaringan atau silsilah yang tidak tersedia berstatus **unverified**,
bukan bukti bahwa sebuah commit belum dipublikasikan. Branch pelacak remote yang
di-cache saja tidak menetapkan publikasi. Kebijakan `release.requireOnRemote`
milik stack menentukan apakah publikasi remote yang terkonfirmasi diperlukan untuk
deployment. Bila diabaikan atau bernilai `false`, publikasi bukan merupakan
prasyarat; rilis tetap harus memenuhi setiap persyaratan lainnya. Nilai `true`
eksplisit tetap diberlakukan, termasuk untuk producer yang diimpor. Override sumber
tidak melewati gate, pemeriksaan checksum, atau kebijakan tersebut. Status ini tidak
pernah menunjukkan di mana aplikasi sedang berjalan. Penggunaan offline juga
mengharuskan sumber yang dipilih, dependensi, dan gate yang dideklarasikan tersedia
di environment tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show`
mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI
untuk memeriksa versi npm dan digest integritas yang tercatat. Pada stack remote,
rilis registri memerlukan execution owner yang terverifikasi dan target Node yang
kompatibel. SDK aplikasinya tetap merupakan graf terkemas persis yang diidentifikasi
oleh producer; SDK tersebut tidak harus berbagi commit SDK milik owner. Peningkatan
backend saja dapat membiarkan owner yang lebih lama tetap memegang kendali atas aplikasi.

Admisi rilis memperoleh bukti native melalui kredensial SSH terdaftar, verifikasi
host, dan endpoint Netron privat yang sama seperti instalasi. Admisi ini tidak
menyimpulkan kompatibilitas dari versi daemon publik atau menuntut aplikasi
menggunakan SDK milik controller. Probe managed-owner remote saat ini mendukung
instalasi systemd Linux; instalasi lokal memverifikasi owner residen dan executable
native-nya di host lokal. Perubahan owner atau grant controller membatalkan bukti
tersebut. Owner yang tidak tersedia, target yang tidak lengkap, atau daemon yang
terpasang berpasangan menghasilkan penolakan sebelum migrasi atau restart aplikasi
apa pun. Perbaiki kondisi yang disebutkan dan ulangi pemeriksaan rilis; mengubah
stempel build tidak menetapkan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi sebuah build. Untuk sumber tertaut,
`--omni-commit` memilih sebuah revisi. Untuk paket registri, opsi ini memeriksa
commit tepat yang sudah disematkan oleh arsipnya.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` menyertakan bundel statis untuk environment gateway stack tersebut.
Deployment mempertahankan direktori build yang di-mount oleh gateway yang sedang
berjalan maupun yang dihentikan, termasuk gateway lebih lama yang me-mount build
secara langsung. Tautan `current-<project>-<stack>` yang hilang tidak mengidentifikasi
build lain: mount asli tetap terlindungi dari pembersihan retensi. Tab browser yang
ada tetap memiliki akses ke aset content-hashed miliknya ketika build yang lebih baru
dipublikasikan.

`--keep-source` mempertahankan clone build setelah berhasil. `--skip-gates` mencatat
gate sebagai tidak dijalankan; opsi ini tidak menghasilkan rilis terverifikasi yang
cocok untuk stack yang memerlukan gate tersebut.

Untuk menjalankan pemeriksaan yang sudah ada di workspace sebagai release gate,
deklarasikan nama skripnya di `package.json` workspace. Misalnya, atur
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
ketika kedua skrip tersebut ada. Masing-masing dijalankan melalui `pnpm run` secara
berurutan dengan batas waktu per gate (`1..1440` menit bulat; gate yang tidak
tercantum memiliki default `120` menit dan setiap `GateOutcome` mencatat `timeoutMs`).
Nama gate yang tidak dikenal atau timeout di luar rentang menggagalkan pratinjau
maupun build, dan builder memverifikasi ulang kebijakan gate yang disematkan Git
serta isi skrip sebelum setiap gate. Skrip yang gagal atau terganggu membuat setiap
gate berikutnya ditandai `not-run`. Gunakan satu definisi gate per workspace. Proyek
yang menyediakan daftar ini (atau `gateTimeoutMinutes`) sekaligus `scripts/gates.mjs`
akan gagal validasi.

Baca hasil gate dan daftar artefak sebelum deployment. Manifes menjelaskan apa
yang dibangun; jejak audit daemon menjelaskan rilis mana yang diambil oleh sebuah stack.

## Memahami apa yang dibangun dan apa yang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Rilis adalah build tersimpan yang dapat di-deploy
ke beberapa stack; membangun atau mengunduhnya tidak akan menjalankan aplikasi apa pun.
Pisahkan observasi berikut:

| Bukti | Apa yang dipastikan |
| --- | --- |
| Manifes rilis | Commit sumber, gerbang build, dan artefak yang dikemas |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment terakhir yang tercatat | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat pada waktu build; build baru melakukan kueri ke origin yang dideklarasikan |

Di Console, pilih proyek dan buka **Rilis**. **Status deployment** mencantumkan
stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi, dan deployment terakhir
yang tercatat. Tampilan yang sama muncul pada detail rilis dan stack. Tautan stack dan rilis
menghubungkan tampilan ini. Daftar artefak menghitung penyimpanan pada controller,
dalam filter proyek yang dipilih. Ini bukan hitungan deployment aktif.
**Beban host tinggi** mencatat rata-rata beban lima menit dari host build yang melebihi jumlah
inti CPU-nya saat pemeriksaan selesai; hasil gerbang tetap terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6` menggambarkan dua
stack terkonfigurasi dengan hanya stack remote yang berjalan. Rilis historis di samping
`test` tidak membuktikan bahwa proses tersebut masih menggunakan build itu setelah pembaruan berikutnya.
Owner yang telah diperbarui melaporkan tanda terima peluncuran terverifikasi: ID rilis, SHA-256 manifes
asli, SHA-256 artefak, ID peluncuran, dan waktu verifikasi disertakan bersama setiap observasi
proses. Console menampilkan **Rilis peluncuran terverifikasi** hanya jika setiap aplikasi
yang diamati sedang berjalan memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang,
owner lama, manifes yang bertentangan, dan rilis campuran tetap ditampilkan secara eksplisit. Tanda terima
mengidentifikasi artefak yang diterima saat peluncuran; tanda terima tidak terus-menerus memeriksa kode
yang sudah dimuat ke memori. Jangan pernah menyimpulkan identitas peluncuran dari catatan audit terakhir,
nama direktori, atau penanda build-cache. Node yang tidak dapat dijangkau atau permintaan inventaris
yang gagal tetap berstatus tidak diketahui, bukan dihentikan atau kosong. Tanda terima peluncuran memercayai node,
owner prosesnya, dan sistem file lokal; ini bukan atestasi remote yang ditandatangani
terhadap host yang disusupi atau proses lain dengan hak istimewa pengguna OS yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara independen dari
`launchId` pada tanda terimanya. Pembaca bersama mengharuskan keduanya cocok ketika
owner menyertakan generasi. Hal ini mencakup thread worker, process pool, dan
aplikasi khusus worker yang tidak memiliki satu PID utama; `pid: null` tidak berarti
aplikasi semacam itu berhenti. Penggantian child membuat tanda terima saat ini tidak valid.
Untuk aplikasi yang terpasang, penggantian otomatis mengulangi verifikasi executable
asli dan lingkungan loader sebelum melakukan spawn. Setelah keanggotaan stabil,
owner memeriksa kembali rilis yang terpasang dan hanya mengonfirmasi child supervisor
dan worker pool yang benar-benar aktif serta diamati sepanjang pemeriksaan tersebut. File yang berubah,
admisi yang gagal, worker yang hilang, atau penghentian bersamaan membuat alasannya tetap
eksplisit sebagai **tidak dilaporkan**. Oleh karena itu, daur ulang worker normal dapat memperoleh kembali
tanda terima terverifikasi tanpa me-restart seluruh aplikasi. Pengubahan ukuran yang selesai sebagian
dapat mengonfirmasi anggota yang sebenarnya; kesiapan dan jumlah worker yang diminta tetap menjadi
observasi yang terpisah.

Generasi yang kedaluwarsa atau cacat tidak dapat diselamatkan oleh PID positif. Owner lama
tanpa generasi tetap mempertahankan pembacaan berbasis PID; aplikasi tanpa
PID utama tetap **tidak dilaporkan** hingga owner yang diperbarui dapat mengamati peluncurannya.
Pembaruan backend saja tidak dapat menciptakan bukti yang hilang ini. Untuk stack terdistribusi,
setiap replika fisik membawa generasi dan tanda terimanya sendiri; baris agregat
tidak pernah menggantikan replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah read-only ini menggunakan model yang sama dengan Console. Kode keluar `0` berarti observasi
yang tersedia berhasil menyelesaikan laporan; `2` berarti bukti tidak lengkap, termasuk
rilis saat ini yang tidak dilaporkan atau riwayat/inventaris yang tidak tersedia; `1` berarti kegagalan
perintah. JSON memisahkan `inventory`, `history`, dan `runningRelease` per stack.
JSON `list` dan `show` versi lama mempertahankan `deployedOn` untuk kompatibilitas dan mengidentifikasi
maknanya dengan `deploymentEvidence: "audit-history"`.

Ketika bukti peluncuran hilang atau instalasi mungkin telah berubah, gunakan **Periksa
file terpasang** pada baris Status deployment stack, atau `--inspect-installed` di
CLI. Ini adalah operasi read-only eksplisit yang tersedia bagi viewer; operasi ini tidak pernah
berjalan saat polling status dan tidak pernah me-restart aplikasi. Node mengikat pembacaannya
pada observasi owner terbaru terhadap proses, waktu mulai, dan titik masuk,
lalu melakukan hash terhadap arsip yang disimpan dan bootstrap saat ini. Controller mencocokkan
SHA-256 arsip **dan jumlah byte** terhadap setiap manifes proyek yang cocok.

Hasilnya memisahkan rilis dasar yang disimpan dari modifikasi yang terpasang. Bootstrap
yang berubah atau build framework yang dilaporkan berbeda berstatus **dimodifikasi**. Artefak yang
digunakan kembali dapat cocok dengan beberapa rilis: semua kandidat tetap terlihat sebagai ambigu.
Pada instalasi yang dibekukan, `InstalledArtifactObservation` juga dapat membawa hingga dua
`retentionPins` (`{ releaseId, manifestSha256 }` dari tanda terima v2 privat,
dibersihkan saat `changed-during-inspection`) hanya sebagai petunjuk retensi positif — tidak pernah
menjadi bukti kode yang dimuat dan tidak pernah menjadi izin untuk menghapus rilis yang tidak di-pin.
Bootstrap yang cocok hanyalah pemeriksaan instalasi sebagian; file lain dan memori
yang dimuat belum terbukti. Observasi disk tidak pernah membuat tanda terima peluncuran.
Arsip yang hilang, backend node yang tidak didukung, cap build yang tidak tersedia, kesalahan
katalog, dan perubahan selama pemeriksaan tetap eksplisit, alih-alih menjadi
kecocokan palsu. JSON menambahkan koleksi `installed` terpisah tanpa mengubah
`runningRelease`; modifikasi, ambiguitas, atau pemeriksaan yang tidak lengkap juga keluar dengan kode `2`.

Pemeriksaan dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi, delapan
arsip per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node.
Subproses arsip memiliki batas waktu sepuluh detik dan output yang dibatasi; pekerjaan disk
node memiliki batas waktu 45 detik. Sebuah stack memeriksa maksimal 16 node dengan empat
permintaan bersamaan dan melaporkan node mana pun yang dikecualikan oleh batas waktu. Instalasi
yang lebih besar atau sumber yang hilang memerlukan investigasi integritas terpisah. Tidak ada
jalur file, variabel lingkungan, atau konten arsip yang diterima dari viewer.

Label netral **Riwayat: test** berarti deployment yang tercatat. **Git:
publikasi tercatat** berarti manifes mencatat hasil publikasi sumber yang
positif. **Git: sumber belum dipublikasikan** berarti manifes mencatat hasil negatif, termasuk
sumber yang secara eksplisit bersifat lokal. **Git: belum terverifikasi** berarti builder tidak dapat
memastikan publikasi. Label ini menjelaskan bukti sumber, bukan eksekusi pada
localhost, status unggah penyimpanan artefak, atau ketersediaan server Git saat ini.

Build baru melakukan kueri terhadap branch dan tag saat ini dari origin yang dideklarasikan. Ref remote
yang di-cache saja tidak dapat memastikan publikasi. Manifes yang lebih lama mempertahankan observasi
pelacakan remote yang lebih lemah yang dibuat oleh builder-nya; memperbarui Console tidak
memperkuat atau menulis ulang tanda terima tersebut. Lakukan rebuild untuk mendapatkan observasi baru.
Kebijakan stack `requireOnRemote` yang ada terus mengevaluasi hasil yang tercatat
sehingga pembaruan tidak secara diam-diam membatalkan rilis yang di-pin atau rollback.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment menggabungkan
namespace tersebut ke proyek/stack kanonik dan memilih catatan terbaru.
Catatan yang bertentangan atau stempel waktu yang tidak valid tetap menjadi ketidakpastian eksplisit; tidak
diperlukan pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk browser mengekspor
`isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory`, dan
`readSourcePublication` untuk klien lain. Modul ini menyusun API stack dan
audit yang ada tanpa melakukan provisi, memulai, menghentikan, atau men-deploy apa pun;
`preparationFromRun` dan `deploymentConfirmed` menolak proses penerbitan atau deployment
yang langkah-langkahnya melaporkan `remoteOutcome === 'unconfirmed'`.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` guna memasang atau memperbarui hook pnpm yang dikelola. Override `file:` dan `link:` relatif di-resolve dari workspace konsumen pada profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang dipublikasikan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal.
Bundel ini meminta override efektif kepada pnpm, memvalidasi nama paket setiap arsip,
serta mencatat versi dan SHA-256-nya di `BUNDLE.json`. Tujuan akan memasang
byte yang sama tersebut. Arsip yang hilang atau arsip di luar workspace sumbernya
akan menggagalkan build alih-alih memilih paket yang dipublikasikan secara diam-diam. Salinan
diverifikasi ulang sebelum bundel selesai dibuat; mengubah arsip selama pengemasan
akan menggagalkan build. Konten arsip, konfigurasi resolusi, dan lockfile juga
berpartisipasi dalam cache build aplikasi, termasuk penggantian dengan versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama seperti konsumen
transitif. Override versi registry juga dipertahankan. Biner spesifik platform
dipasang pada tujuan; struktur `node_modules` macOS tidak pernah disalin ke
Linux. Setelah memublikasikan dependensi ke npm, perbarui versi dan lockfile-nya,
hapus override arsip lokalnya, dan verifikasi instalasi bersih sebelum deployment.

### Memverifikasi dependensi dari registry {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis dengan
SHA-512 yang disimpan oleh penerbit. Unggahan yang diterima, tag distribusi, dan
tarball yang dapat diunduh dapat muncul pada waktu yang berbeda. Unduh berdasarkan nama
paket dan versi persis dari cache baru untuk menguji indeks yang sama seperti saat
instalasi. Jika pembacaan ini mengembalikan `ETARGET` setelah npm menerima unggahan, simpan
tanda terima asli dan coba ulang pembacaan seiring pembaruan indeks registry.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registry
dan tanda terima persiapan (Omnitron 0.4.51 menyematkan Xec `0.13.11` dan Kysera
`0.10.8`). Setelah seluruh batch cocok, perbarui
manifes dan lockfile secara bersamaan. Pastikan pengecualian usia rilis minimum
tetap dibatasi pada versi paket yang persis dan terverifikasi. Jalankan dua build dari
checkout bersih yang terpisah dengan executable Node, versi pnpm, dan target yang sama.
Bandingkan runtime, arsip aplikasi, dan aset statis, lalu uji
admisi arsip yang dihasilkan terhadap runtime target. Pendaftaran rilis aktif
tetap merujuk pada digest aslinya.

### Mengikuti transfer remote {#following-a-remote-transfer}

Buka **Deployment** di workspace proyek atau jalankan
`omnitron --json stack progress <project> [stack]`. Setiap mulai stack remote
menetapkan satu ID operasi untuk provisi dan pengiriman di seluruh node-nya.
Bentangkan **Detail transfer** untuk menyalin ID tersebut, stempel waktu, atau rilis yang dipilih.
Dua stack yang berbagi host dan nama aplikasi memiliki observasi terpisah.
Laporan terbaru untuk setiap stack, node, dan aplikasi disimpan di memori
controller. Controller versi sebelumnya mungkin memberikan laporan tanpa identitas workspace.
Console menyimpannya di balik kontrol eksplisit. Gunakan **Audit** untuk permulaan yang
tercatat dan **Rilis** untuk bukti artefak mana yang dimuat oleh sebuah proses.

## Memvalidasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron yang bersaudara (sibling checkout). Pembangun rilis mereproduksi tata letak relatif tersebut dengan klon bersih dari komit yang disematkan. Perkakas aplikasi dapat menggunakan validasi yang sama melalui titik masuk khusus Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Perencana menolak beberapa root sumber eksternal, target non-workspace, dan tata letak yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa bahwa tautan yang terpasang dan manifes paket memang ada. Dependensi yang dipublikasikan tidak memerlukan tata letak sibling-checkout. Jangan mengganti validasi ini dengan jumlah tautan yang diizinkan: menambahkan modul kerangka kerja tidak mengubah apakah suatu tata letak dapat direproduksi.

Saat memverifikasi lockfile pendahulu yang ditambal (patched) selama transisi registri tercakup pertama, `@omnitron-dev/omnitron/source-layout` juga mengekspor `previousPrismLayout(lockfile, selector, digest)` (yang memerlukan pemilih `'@omnitron-dev/prism@<semver>'` persis dan ringkasan SHA-256 64-heksadesimal yang cocok dengan `patchedDependencies` milik lockfile serta `patch_hash` milik setiap snapshot Prism). `readReleaseGraph` dan `readFrameworkLayout` tetap menolak semua tambalan `@omnitron-dev/*` lokal pada kandidat rilis.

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

## Memverifikasi sistem yang di-deploy {#verify-the-deployed-system}

Sebuah atestasi mencatat apa yang diukur oleh probe mengenai suatu rilis pada stack bernama. Keberhasilan build saja tidak membuktikan bahwa aplikasi yang di-deploy berjalan dengan baik.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` menyiapkan probe milik rilis itu sendiri di node stack dan menjalankannya di bawah sewa (lease) deployment-nya. Proyek menyediakan implementasi probe-nya sendiri. Daemon mencatat hasil beserta asal-usul sumber probe tersebut.

Sebagai gantinya, untuk mengirimkan hasil yang sudah dikumpulkan:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan satu mode input: `--on-node` atau `--from`. Daemon memeriksa kesegaran atestasi terhadap riwayat deployment. Kegagalan probe yang tercatat tetap menjadi kegagalan; menyimpan hasilnya tidak mengubahnya menjadi gerbang yang lolos.

## Memindahkan rilis antar mesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` di konfigurasi daemon dan simpan kredensialnya di vault. Perintah transfer menggunakan penyimpanan artefak:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operasi pull memeriksa rilis yang diterima sebelum menjadikannya tersedia secara lokal. `--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek ketika penyimpanan ditemukan rusak; ini adalah operasi perbaikan eksplisit.

### S3 privat pada node build {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder pada mesin yang berbeda. Gunakan titik akhir HTTPS-nya jika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang terikat ke loopback, konfigurasikan builder pada host penyimpanan dengan titik akhir lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama di konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket penerusan (forwarding) privat untuk setiap transfer. CLI, pekerjaan build, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan penerusan lokal ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya ke tujuan tersebut. Nonaktifkan sesi shell, penerusan agen, PTY, dan penerusan jarak jauh. Kunci privat terenkripsi dapat menyebutkan entri vault di `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui registrasi node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi cakupan penulis (writer) pada objek proyeknya dan berikan pembaca (reader) hanya akses yang dibutuhkan untuk mengambil rilis terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang dikonfigurasi. Inspeksi ini membaca konfigurasi. Konfirmasikan pengiriman aktual dengan menerbitkan rilis yang sudah diperiksa, melakukan pull di host lain, dan membandingkan SHA-256 indeks. Rute SSH yang tertutup akan membatalkan transfer. Mengulangi operasi akan memeriksa indeks S3. Titik akhir loopback pada mesin yang berbeda mengarah ke layanan yang terpisah kecuali rutenya dikonfigurasi. Tingkatkan semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk penyimpanan bersama, terbitkan kredensial penulis independen untuk setiap prefiks proyek dan kredensial baca-saja untuk konsumennya. Berikan izin PUT bersyarat dan GET kepada penulis pada objek proyek mereka. Pertahankan identitas administratif pada host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Pembaca harus gagal menulis, builder harus gagal menulis ke prefiks proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan ringkasan indeks aktual dan byte arsip setelah pull pada setiap host yang berpartisipasi serta setelah transfer yang terputus.

Akun OpenSSH khusus penerusan (forwarding-only) dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan penerusan soket Unix dan penerusan balik, penerusan agen, X11, dan alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan pastikan kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan efektif `sshd -T -C` dan uji tujuan yang diizinkan serta yang ditolak. Simpan kredensial SSH dan kredensial S3 di vault node masing-masing.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan bersyarat. Citra MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan dalam advisori vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Advisori keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Mempertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, prune melaporkan apa yang akan dihapusnya. Melalui RPC (`OmnitronRelease.prune`) dan di Console **Releases → Prune**, penghapusan memerlukan ringkasan `review` heksadesimal 64-karakter yang dikembalikan oleh pratinjau (`apply: true` lawas ditolak) dan mendukung pencakupan per proyek. Pemangkasan yang diterapkan melindungi rilis yang disebutkan oleh catatan deployment terbaru dan pilihan stack aktif (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, serta bukti worker atau konsumen). Jika riwayat tersebut tidak tersedia atau rilis yang tercatat tidak memiliki identitas, pemangkasan terapan normal akan menolak. Perlindungan ini tidak mengatestasi identitas proses saat ini; pertahankan artefak pemulihan secara eksplisit dan selidiki deployment out-of-band sebelum penghapusan.

Mempertahankan artefak hanyalah satu bagian dari pemulihan. Aplikasi sebelumnya harus tetap kompatibel dengan skema saat ini. Lihat [Kesiapan produksi](../deployment/production-readiness.md).

### Penghentian arsip pasca-konfirmasi {#post-confirmation-archive-retirement}

Di penyimpanan rilis privat-daemon bawaan controller (dilewati kapan pun `OMNITRON_RELEASES_DIR` disetel, build sedang berjalan atau antre, audit tidak tersedia, atau stack mana pun memiliki operasi yang belum selesai, bukti penempatan tidak lengkap, atau rilis aplikasi yang belum terkonfirmasi), deployment atau serah terima baru yang terkonfirmasi secara otomatis menghentikan arsip aplikasi usang yang tidak direferensikan:

- **Set terlindungi:** mempertahankan 5 build lengkap terbaru per proyek fisik (identitas `project` + `omni`), pilihan stack aktif, konfirmasi peluncuran, target deployment aktif dan rilis rollback, rilis worker/konsumen, rantai produser yang diimpor, checkout dengan `src/`, dan transfer `files:job:*` yang aktif.
- **Pelepasan hibah terpakai:** melepaskan hibah publikasi Files yang telah terpakai hanya setelah menelusuri rantai deployment terkonfirmasi yang tidak terputus mundur setidaknya dua penggantian terkonfirmasi (`depth >= 2`, mempertahankan rollback) dan memverifikasi satu pekerjaan transfer yang selesai terhadap inode direktori rilis fisik.
- **Pelepasan atomik dan reklamasi penerima:** di bawah kunci penulis SQLite, memeriksa ulang kepemilikan, secara atomik mengganti nama `<release>/artifacts` menjadi `<release>/.retired-artifacts`, dan melakukan unlink hanya pada arsip `.tar.gz` terverifikasi (mengisolasi arsip yang rusak atau tidak lengkap alih-alih menghapus byte yang belum terverifikasi). Direktori rilis, jalur gateway `statics/`, `manifest.json`, dan log persiapan tetap utuh, pohon instalasi worker yang terpasang tidak tersentuh, rilis yang dihentikan turun dari daftar yang dapat di-deploy (`loadRelease` menolak dengan `'The release archives have been retired'`), dan hasilnya diaudit sebagai `release.retention.archived` atau `release.retention.deferred`. Setelah promosi controller terkonfirmasi menghentikan arsip usang secara lokal, controller juga memberi tahu slave penerima yang menganggur melalui `OmnitronFileNode.confirmArchiveRetirement` (ketika `OMNITRON_RELEASES_DIR` tidak disetel) untuk melepaskan dan menghapus secara aman arsip rilis usang terverifikasi serta pohon instalasi yang terbukti berhenti melalui penelusuran deskriptor `O_NOFOLLOW` (mengaudit `release.retention.recipient-archived` atau `release.retention.recipient-deferred`), mengunjungi kembali hingga 4 pembersihan penerima tertunda tertua pada peluncuran terkonfirmasi berikutnya.

## Integrasi perkakas proyek {#project-tool-integration}

Probe khusus aplikasi dan perkakas akun adalah milik repositori aplikasi. Omnitron menyediakan transport node, koordinasi deployment, dan alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace berasal dari nama proyek terdaftar, diubah menjadi huruf kapital dengan tanda baca diganti garis bawah. Nilai menggunakan prefiks kontainer aktual milik stack. Oleh karena itu, proyek bernama `sample` menerima `SAMPLE_PG_CONTAINER`, meskipun kontainernya menggunakan prefiks kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi lahan uji integrasi tanpa menjadikan identitasnya bagian dari kerangka kerja.

Perkakas TypeScript sisi operator dapat mengimpor `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan `StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`. Ini adalah titik masuk server/CLI: jauhkan dari bundel peramban dan biarkan daemon menyimpan kredensial transport di vault-nya. CLI reguler dan Pipeline Console tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Memverifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah menyiapkan build. Untuk mengetahui apakah Pipeline tersebut juga mengaktifkan aplikasi yang dimaksud, periksa target yang disimpan dan tanda terima eksekusi secara terpisah. Pembantu di `@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat tanpa percobaan ulang atau dependensi. Target mengikat proyek, stack, ID node, komit operator, revisi, dan ringkasan artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang ditinjau? | `matchesDeploymentRequest` membandingkan ID eksekusi dan Pipeline, revisi definisi yang diharapkan, target, dan ringkasan tinjauan opsional. Eksekusi berparameter tidak memenuhi syarat. |
| Apakah ia melaporkan aktivasi? | `deploymentConfirmed` memerlukan keberhasilan untuk eksekusi dan satu langkah Xec tersebut, kode keluar nol, serta baris JSON akhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan tercakup. Fungsi ini menolak baris yang tidak terkait dari controller lama yang mengabaikan cakupan. Rute tersimpan tidak memberikan otoritas apa pun. Untuk status proses saat ini, ikuti [rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Membangun komit proyek dan runtime yang disematkan |
| `omnitron release list` | Mencantumkan artefak controller dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Mengamati penempatan stack, status proses, dan riwayat deployment terpisah |
| `omnitron release show <id>` | Memeriksa komit, gerbang, dan artefak |
| `omnitron release attest <id>` | Mencatat hasil probe untuk suatu stack |
| `omnitron release push <id>` | Mengunggah ke penyimpanan artefak yang dikonfigurasi |
| `omnitron release pull <id>` | Mengambil dan memverifikasi rilis tersimpan |
| `omnitron release prune` | Mempratinjau atau menerapkan retensi |

Gunakan `--help` pada perintah untuk rangkaian opsinya secara lengkap.

## Menyiapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi paket dan digest artefak. Menginstal ulang suatu versi paket tidak menghapus direktori yang sedang berjalan saat ini. Membuka kembali publikasi jarak jauh yang sudah disiapkan akan menggunakan kembali jalur aplikasi yang tercatat (baik `directory`/`treeSha256` utama maupun `requestDirectory`/`requestTreeSha256` dari serah terima terkelola ditambah `installationDigest`) dan memvalidasi direktori, akun, serta peta pasangan secara menyeluruh **sebelum** mengekstrak atau menyentuh aplikasi mana pun — menolak setiap pasangan yang berubah atau ketidakcocokan direktori alih-alih mengalokasikan direktori kolisi UUID tambahan. Transfer, validasi arsip, atau pemeriksaan target yang gagal akan membiarkan file aplikasi yang ada tetap di tempatnya. Rilis yang terverifikasi tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan lawas yang eksplisit memiliki pemeriksaan instalasi dan engine terpisah; jalur tersebut bukan cadangan (fallback) untuk rilis terverifikasi yang ditolak.

Tanda terima instalasi mencatat SDK dan payload aplikasi yang tidak berubah, identitas produsen dan konsumen, target eksekusi yang tepat, serta pengikatan pemilik fisik. Penggunaan kembali tanda terima milik pemilik lain akan ditolak meskipun byte SDK-nya cocok. Tahap persiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat mengubahnya secara diam-diam menjadi aplikasi pengembangan.

Untuk setiap node, semua artefak yang dipilih harus berhasil diinstal dan dimigrasi sebelum definisi boot baru dipublikasikan. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi sebelumnya yang berhasil mungkin sudah melakukan commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel ke belakang dan cadangan basis data yang terverifikasi.

Publikasi mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis kontrak peningkatan host eksplisit sambil tetap mempertahankan hook-nya, dan menulis file boot privat melalui penggantian file atomik. Snapshot registrasi privat pada node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan publikasi/registrasi. Publikasi multi-file dapat terinterupsi; preflight peningkatan host menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi saja tidak membuktikan bahwa proses yang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Melakukan build mendahului checkout yang sedang berjalan {#published-source}

Misalkan checkout terdaftar yang bersih perlu tetap berada di revisi A sementara branch yang dipublikasikan sudah siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, letakkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek ini menerima tepat tiga field.

| Field | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Branch yang di-checkout, ref branch lokalnya, dan HEAD harus sesuai. |
| `commit` | SHA lengkap dari B, commit berbeda yang merupakan turunan dari A. Ref remote-tracking lokal dan branch yang diiklankan oleh remote harus sama-sama menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Issuer membuat snapshot yang bersih dari ref tracking yang terverifikasi, membiarkan checkout terdaftar beserta dependensinya tetap di tempat. Perubahan pada salah satu revisi atau remote sebelum pengiriman (dispatch) akan memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan branch di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang dikirim telah berjalan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti branch lokal. Untuk serah terima backend, verifikasi secara terpisah setiap [tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Pengujian selektif, build issuer, dan bundel luring {#selective-tests-and-issuer-builds}

- **Pratinjau dan eksekusi pengujian selektif:** tinjau gerbang pengujian mana yang akan dijalankan oleh build pada revisi yang disematkan sebelum memulainya: `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]` (meneruskan `--test-scope <digest>` yang dikembalikan akan mengikat build ke pilihan persis tersebut; perhatikan bahwa shallow clone tanpa riwayat `--test-base` tidak dapat membuktikan set yang terdampak). Proyek yang mengimplementasikan gerbang selektif mengekspos `scripts/gates.mjs --only=...`. Stack yang mengimpor artefak produsen juga dapat memberlakukan `release.requiredProducerGates` dalam `StackReleaseRequirements`.
- **Build issuer dan bundel registri luring:** delegasikan pembuatan rilis ke node issuer yang terdaftar dengan `omnitron release build ... --issuer <node-id> --run-id <uuid>` (memvalidasi `--run-id` sebelum menyelesaikan baseline pengujian, menguras seluruh aliran stdout sebelum memvalidasi tanda terima build issuer, dan menahan `releaseBuild` setiap kali langkah jarak jauh berakhir dengan `remoteOutcome === 'unconfirmed'`; atau periksa rencana build dengan `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Untuk build issuer Linux x64 tanpa akses registri langsung, berikan mirror luring yang terverifikasi melalui `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifikasi subtree web luring dan `sourceStamp` native:** `inspectReleaseArtifact` memverifikasi baik `subtree: { directory, manifestSha256, artifactSha256 }` untuk build web statis maupun `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) untuk artefak native.
- **Adopsi SDK yang di-vendor dan persiapan rollback:** vendor revisi Omnitron yang bersih dengan `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` dan adopsi melalui `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Sebelum mengalihkan stack konsumen ke rilis SDK registri baru, siapkan snapshot rollback-nya dengan `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`, lalu periksa token siap yang dihasilkan dengan `omnitron sdk registry --prepared <token> [--start-stopped] --check` (`--prepare` dan `--check` bersifat saling eksklusif, dan `--previous` memerlukan `--registry-artifacts`).

### Pool aset statis yang tidak dapat diubah {#immutable-static-asset-pools}

Untuk mencegah `ChunkLoadError` ketika pengguna membiarkan tab tetap terbuka di seluruh deployment frontend, pertahankan aset ber-hash sebelumnya di pool aset host yang tidak dapat diubah pada `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Setiap permintaan mendeklarasikan pemilik `(project, stack, app)` dan manifes SHA-256 direktori lengkap. Publikasi menolak kolisi URL dengan byte yang berbeda, mencatat manifes tertunda yang tahan lama untuk pemulihan dari crash, dan menyajikan respons `404` yang sebenarnya dengan `Cache-Control: no-store` untuk aset yang tidak ada (tidak pernah menggunakan fallback HTML SPA). Skrip deployment sisi server dapat menggunakan `RemoteDeployer.carryPreviousBuildForward` (cakupan pemilik), `immutableAssetsRoot(owner)`, `publishLocalAssets`, dan `verifyLocalAssets` (`LocalAssetProof`) dari `@omnitron-dev/omnitron/operations`.

### Menyiapkan gateway saat situs lama melayani trafik {#prepare-gateway}

Untuk gateway langsung, minta penyiapan (staging) selama pengiriman Files **pertama**. Dari checkout controller yang sudah di-build dengan kebijakan aplikasi yang telah ditinjau, berhenti pada tahap persiapan untuk memeriksa hasilnya sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Tahap persiapan memverifikasi pohon kandidat saat situs asli tetap aktif. Persiapan yang sudah ada tetap mempertahankan input aslinya. Saat aktivasi, transisi `preserve` memeriksa infrastruktur yang sedang berjalan serta pohon sumber dan target yang telah ditinjau. Pengembalian (return) juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang ada, kedua peer harus mendukung `--stage-gateway-lua`. Sertakan opsi tersebut bersama `--stage-direct-gateway` pada persiapan pertama. Hanya satu file reguler `lua/<name>.lua` dengan mode `0644` yang boleh berubah di pohon yang di-mount. Direktori tersebut harus tetap di-mount sebagai read-only di kontainer gateway yang sama.

Selama penghentian yang dipertahankan (retained stop), penerima memverifikasi byte yang di-mount, menguji konfigurasi, dan mengizinkan satu kali muat ulang (reload) setelah validasi. Penerima harus mengamati worker pengganti yang stabil di bawah master yang sama. Pembatasan pemeliharaan gateway (maintenance fencing) menggunakan compare-and-set Redis Lua pada kunci deploy dan notice, dan baik peningkatan host maupun peluncuran aplikasi memverifikasi `/` dan `/api/main/health` (mewajibkan JSON `status: "online"` dan menolak fallback HTML SPA) di bawah satu generasi gateway dan token probe. Pengiriman peluncuran aplikasi menggunakan `OmnitronProject.dispatchReviewedRelease` (mengikat penghitung percobaan controller sekali pakai sehingga pengiriman yang terinterupsi dapat dilanjutkan sekali dengan aman, mewajibkan 3 observasi sehat baru yang berjarak minimal 5 detik serta memverifikasi `builder.sdk` dan handle pool worker); deployment Linux tanpa pengawasan juga dapat dijalankan melalui `pnpm exec xec update deploy <policy>`. Jika balasan hilang atau worker menyimpang, simpan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi operasi tersebut sebelum melakukan tindakan lain. Jangan mengulangi reload.

Jika unggahan gateway langsung ditolak sebelum publikasi, CLI penerima keluar dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa mengubah selektor langsung maupun aplikasi yang sedang berjalan. Baik controller maupun CLI penerima dapat meninjau satu percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hilangkan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec memulihkan input penyiapan asli dari jurnal persiapan. Peninjauan memverifikasi permintaan asli, kedua pohon aplikasi yang terinstal pada penerima, selektor langsung, dan bukti penolakan (protokol 1 memeriksa satu unggahan ditolak yang tidak tersentuh yang cocok dengan ukuran arsip dan SHA-256; protokol 2 memverifikasi segel penolakan bertipe). Mencoba ulang hanya menyiapkan pohon statis tanpa menginstal ulang aplikasi, mengalihkan selektor, atau memuat ulang gateway.

Untuk stack working-tree lokal dengan kontainer yang dipertahankan, lihat [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) guna meninjau dan membuktikan satu perubahan `lua/*.lua` lokal terhadap commit Git dan file yang di-mount secara langsung. Setelah cold boot pada stack lokal yang dinonaktifkan tanpa monitor infrastruktur aktif, tinjau terlebih dahulu kontainer yang dipertahankan dengan `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (yang menandai `coldGateway: true` dan memerlukan `--review <digest>` eksplisit untuk mencatat `retainedGatewaySha256`), lalu jalankan `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Mengonfirmasi cold gateway membuat aplikasi tetap berhenti (`savedStart: null`, `launch: "separate-review-required"`) dan tidak mengizinkan peluncuran, pembaruan SDK, pencadangan, atau migrasi basis data.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik yang tidak dapat diubah. Pilih satu ID node atau `--local` dan berikan `--request` beserta pemilik serta inventaris sumber yang disematkan. Tanda terima melaporkan file yang ditambahkan dan yang digunakan kembali. Hal ini dapat menjaga chunk ber-hash lama tetap tersedia bagi browser selama peralihan.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun layanan terdaftar dengan deskriptor arsip privat `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum publikasi: `omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terinstal dan bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan direktori kunci privat, `omnitron fleet receive-static` mengalirkan dan memvalidasi arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan secara read-only, `omnitron fleet select-static` memeriksa atau mengalihkan selektor langsung, dan `omnitron fleet gateway-operation` menangani publikasi yang disetujui. Jalankan alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat [panduan peningkatan host](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md).

Untuk migrasi PostgreSQL aditif yang memerlukan penyiapan rilis pengembalian ber-SDK sama yang kompatibel (`xec recovery-handlers`), memverifikasi program migrasi registri historis (`reviewRegistryCliRelease`), dan mengoordinasikan pemilik data PostgreSQL yang terdaftar (`xec migrate-release`), lihat [Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

### Verifikasi startup daemon berikutnya {#verify-daemon-startup}

Sebelum peningkatan daemon terkontrol, Omnitron membandingkan inventaris yang sedang melayani dengan konfigurasi yang akan dimuat oleh daemon baru dari disk. Aplikasi yang hilang atau path rilis yang usang akan menggagalkan pemeriksaan preflight sebelum daemon dihentikan. Executable Node aktual dari daemon yang di-fork akan ditangkap dan digunakan kembali untuk restart terkontrol, tanpa mengubah tautan Node global pada host. Peningkatan Systemd mempertahankan binding runtime dari unit yang telah ditangkap. Pemeriksaan kesehatan khusus aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime akan menggunakan Node 22.23.4 secara default. Runtime yang sudah ada tidak digantikan secara global oleh suatu deployment. Periksa kompatibilitas engine aplikasi dan gunakan konfigurasi runtime atau supervisor dengan cakupan eksplisit saat meningkatkan host yang menjalankan perangkat lunak lain.
