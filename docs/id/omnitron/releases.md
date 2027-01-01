---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artefak, lakukan atestasi pada stack, dan pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "e028a816d5103a3f"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan pembangunan artefak dari penerapannya. Sebuah rilis
mencatat **commit proyek** dan **commit Omnitron** yang digunakan untuk membangun
aplikasi-aplikasinya. Pembangunan berjalan di dalam klon yang bersih dan menyimpan gate, artefak,
serta manifesnya.

## Pengembangan SDK lokal dan penerapan registry {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registry](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan build runner pembaca terpisah. Verifikasi bahwa versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang tepat ke dalam katalog pnpm Anda beserta registry lockfile
yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan sebuah
hook pnpm kecil untuk repositori konsumen. Commit hook tersebut beserta lockfile yang telah diperbarui.
Hentikan aplikasi working-tree sebelum mengganti dependensi yang terpasang.
Dari workspace konsumen:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah tersebut membangun paket-paket yang dipilih dan memverifikasi resolusi fisiknya
di seluruh importer workspace. Profil privat di bawah `.omnitron/dev-sdk` menyediakan
override lokal dan pnpm lock untuk instalasi normal, perintah pengujian, dan IDE.
Biarkan perintah tetap berjalan saat mengedit platform. Perintah ini memantau perubahan sumber,
menunggu build berhasil, lalu menyegarkan aplikasi daring yang terdampak yang kebijakan
watch-nya diaktifkan di stack lokal bernama tersebut. Frontend Vite dapat menyajikan modul
terbangun dari paket yang dipilih melalui jalur HMR normalnya. Hilangkan `--stack`
untuk menangani pemuatan ulang aplikasi sendiri. Gunakan `--no-watch` untuk memasang profil
secara terpisah. Lanjutkan dengan `omnitron sdk dev --stack dev`. Pilihan yang disimpan tetap bertahan,
tetapi watcher adalah proses latar depan: ia berhenti saat perintah tersebut keluar.

Mengubah pilihan terlebih dahulu menyimpan instalasi dependensi dan keluaran build saat ini
di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari cadangan basis data aplikasi:
salinan ini memungkinkan `sdk recover` mengembalikan byte SDK sebelumnya secara persis
tanpa membangun ulang atau melakukan resolusi dependensi lagi. Letakkan cache pada volume
pengembangan dengan ruang yang cukup untuk jumlah byte tersimpan yang dilaporkan.
Build ulang sekali jalan secara eksplisit atau start yang telah ditinjau juga menyimpan salinan
pemulihan ketika pilihan sudah aktif. Cache hit Turbo tetap dapat menggantikan berkas
di dalam direktori keluaran.

Sejak Omnitron 0.4.13, setiap baris progres SDK menyebutkan fase berikutnya dan
memberikan durasi fase yang telah selesai beserta total waktu berlalu.
Inventarisasi mengukur berkas yang dipilih. Retensi menyalinnya dan memeriksa
salinan tersebut. Verifikasi memeriksa ulang berkas asli dan menyimpan bukti pemulihan.
Jumlah MiB yang dilaporkan mencakup dependensi dan keluaran yang dihasilkan.

Pembacaan berkas, pemeriksaan input, hashing tanda terima, verifikasi arsip, dan penyalinan
independen berjalan dengan konkurensi terbatas (penyalinan pohon saudara secara paralel di
lintas jalur bersama, hashing worker-thread yang dapat dibatalkan untuk pohon yang tidak sepele,
serta anggaran deskriptor berkas bersama selama verifikasi arsip framework yang terpasang). Baris
progres melaporkan berkas reguler, tautan simbolis, dan MiB logis yang selesai paling banyak
sekali setiap 2 detik selama `retain` dan sekali saat `verify` (mencakup byte logis
termasuk kandidat cache yang dibuang dan berkas yang dikloning, bukan penggunaan disk
fisik). Bukti mencatat konten, mode, dan tautan simbolis dalam urutan deterministik.
Jika penyalinan gagal, semua penulis aktif selesai terlebih dahulu sebelum direktori staging
privat dihapus. Pemulihan menolak suntingan asing atau penulisan yang terputus yang
kepemilikannya tidak dapat dipastikan. Hentikan konsumen sumber sebelum pemulihan; timeout
bukanlah bukti bahwa penulis lama telah berhenti.

Untuk stack working-tree yang sengaja dihentikan, pastikan terlebih dahulu bahwa penghentian
terakhirnya mempertahankan infrastruktur. Dapatkan tinjauan start baru pada kondisi berhenti
tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu kali start untuk penghentian tersebut. Generasi
aplikasi pertama yang terkonfirmasi menetapkan tanda terima SDK. Jika balasannya hilang,
periksa kondisi yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola HMR-nya
sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk satu
kali start yang telah ditinjau.

`omnitron --json sdk status` melaporkan asal aktif dan jumlah impor terverifikasi.
Tambahkan `--explain` untuk diagnostik luring yang membandingkan metadata registry lokal,
revisi/pohon checkout, lockfile/input, versi SDK yang diselesaikan, dan
`previous.identity` (mengidentifikasi tanda terima macOS lama sebagai
`device-changed-without-uuid` — tanda terima macOS baru mengikat UUID volume APFS + inode
sehingga remount tetap dapat diverifikasi, dan `verifyPreparedRegistryInputs` mendukung
migrasi dari tanda terima nomor perangkat lama) tanpa menghubungi pemilik eksekusi
(`admission: "not-checked"`).
Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada terhadap generasi pemilik
saat ini, termasuk rantai pembaruan runtime `local-sync` yang diterima dan diverifikasi
melalui baseline `registrySdk` baca-saja yang dicatat selama persiapan runtime lokal yang
ditinjau (yang menyelesaikan batas `registeredPath` tertaut ke `root` fisiknya dan tidak
pernah mengubah tanda terima instalasi atau mengotorisasi pemilihan/pemulihan SDK).
Untuk mengonfirmasi satu peluncuran `preserve` baru (atau perubahan yang terbatas pada
`staticCheckoutFiles` yang dideklarasikan) pada SDK registry yang diterima dan tidak berubah
tanpa menyentuh stack lain, jalankan
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(atau `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Saat memeriksa proyek lokal rekan yang menyematkan pnpm berbeda selama
`sdk registry --prepare/--check/--review`, atur `OMNITRON_SDK_INSPECTION_PNPM` ke
jalur absolut executable pnpm. Lihat
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/SDK-REATTEST.md).
Setelah menghentikan aplikasi yang menggunakan dev SDK, pilih perintah yang sesuai dengan distribusi di lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi terpasang dan SHA-512 cocok dengan registry lockfile yang dibekukan. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, berkas paket terpasang, dan dependensi framework transitif cocok. |

Atur `omnitron.release.frameworkInput` di manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut bagi build rilis. Untuk rilis vendored, berikan revisi framework lengkap dengan `--omni-commit` beserta repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum memasang proyek. Gunakan `omnitron sdk recover` jika peralihan distribusi terputus.

## Membangun ulang artefak {#rebuilding-an-artifact}

Build bertarget menyelesaikan nama stack yang sama seperti daemon. Build ini membaca
`omnitron.stacks.json` dari direktori terdaftar di dalam checkout bersih,
lalu menerapkan deklarasi dari berkas ekosistem dengan prioritas lebih tinggi saat terjadi
benturan nama. Pemilihan artefak, program migrasi basis data, dan berkas statis gateway
menggunakan peta hasil resolusi tersebut. Berkas stack yang tidak valid menghentikan build.

Daftarkan direktori yang berisi konfigurasi ekosistem. Builder mengkloning
seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini
dari jalur terdaftarnya. Dimulai dari sana, ia menemukan `pnpm-lock.yaml`
terdekat yang di-commit hingga ke root repositori. Direktori lockfile tersebut memiliki
kendali atas instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang dapat
berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di
`project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime pada setiap aplikasi
bootstrap. Selama pengemasan, builder menyelesaikan titik masuk publiknya
di dalam graf aplikasi yang terpasang. Dependensi Titan yang hanya disediakan oleh
workspace induk akan gagal pada pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang tersimpan
di repositori serta pengelola paket yang disematkan. Stempel waktu build dalam paket framework
yang bersih adalah waktu commit; catatan rilis mencatat kapan build benar-benar dijalankan. Ekspor
sumber tanpa metadata Git dapat memberikan `SOURCE_DATE_EPOCH` dalam detik Unix bulat
untuk stempel build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan dikemas
secara independen serta memverifikasi bahwa perubahan isi berkas atau izin eksekusi
mengubah hash-nya.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut tidak dengan sendirinya
mengidentifikasi proses yang berjalan, atau membuktikan bahwa dependensi native yang dibangun untuk
macOS akan berjalan di Linux. Gunakan tanda terima peluncuran dan runtime tujuan saat memeriksa stack.

### Pilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artefak, dan pemangkasan menggunakan
`OMNITRON_RELEASES_DIR` yang sama. Tanpanya, rilis berada di
`$OMNITRON_HOME/releases` (default: `~/.omnitron/releases`). Atur variabel ini di
lingkungan controller maupun CLI untuk menempatkan checkout sumber,
dependensi build yang terpasang, log, dan artefak pada disk khusus.

Buat direktori pada disk build yang sudah terpasang (mounted) terlebih dahulu. Sebagai contoh:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus bersifat absolut dan sudah ada. Disk yang tidak tersedia
menggagalkan operasi; Omnitron tidak membuat jalur mount pengganti atau beralih
ke disk sistem. Keluaran build sementara menggunakan direktori privat unik
di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows).
Setiap proses anak menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan
pembatalan akan menghapusnya. Penghentian paksa proses build dapat meninggalkan
data sementara. Pertahankan jalur root sementara tetap pendek saat pengujian membuat soket
Unix. `--keep-source` mempertahankan checkout sumber, tetapi tidak berkas sementara.

Pemilihan penyimpanan menjadi tanggung jawab host. Override lingkungan per-build tidak dapat
mengubah jalur ini. Mengubah direktori tidak memigrasikan katalog yang sudah ada:
pertahankan artefak dan pendaftarannya, serta koordinasikan relokasi apa pun dengan
build dan penerapan yang sedang aktif. Controller yang sedang berjalan harus menerima pengaturan
yang sama melalui aktivasi normal yang telah ditinjau.

### Kualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Instal dependensi di setiap checkout menggunakan target Node dan versi pnpm
yang dipin oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke
seluruh `node_modules` milik checkout lain juga menggunakan kembali status dan
tautan workspace dari checkout tersebut; lockfile yang cocok saja tidak
menjadikannya instalasi milik checkout ini. Sebagai gantinya, bagikan
[content-addressable store](https://pnpm.io/symlinked-node-modules-structure)
milik pengelola paket. Pada checkout baru, jalankan pemeriksaan yang
dideklarasikan proyek secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi ketika store sudah berisi setiap paket
yang diperlukan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan
lockfile, pemeriksaan integritas arsip, dan skrip build yang diizinkan tetap
utuh. Menjalankan biner pengujian di baliknya secara langsung dapat membantu
mendiagnosis kegagalan, tetapi tidak membuktikan bahwa titik masuk pengelola
paket yang normal telah lulus. Dependensi native harus cocok dengan Node,
sistem operasi, dan arsitektur yang dipilih.

Pemeriksaan salinan kerja mencakup file yang ada selama proses tersebut
berjalan. Untuk sebuah rilis, commit sumber yang dimaksud dan gunakan builder
yang ada. Builder membuat klon baru, menginstal dari frozen lockfile, dan
mencatat gate serta artefak yang dideklarasikan. Untuk arsip framework yang
di-vendor, berikan revisi sumber lengkapnya dan repositori lokal yang
berisi revisi tersebut; builder mereproduksi dan memverifikasi byte-nya.
Reproduksi mengeksekusi `pnpm run build` yang dideklarasikan framework,
termasuk langkah pembuatan/deklarasi tambahan apa pun, dengan pembacaan cache
Turbo dinonaktifkan. Langkah ini tidak menggantinya dengan daftar tugas
parsial. Hasilnya harus cocok dengan SHA-512 setiap arsip yang di-commit
sebelum instalasi aplikasi atau gate dijalankan. Repositori Git lokal adalah
sumber yang didukung dan tidak memerlukan push.

Build paket SDK saat ini me-resolve compiler dari lockfile workspace. Untuk
SDK historis, pertahankan alat build yang diperlukan oleh revisi tersebut pada
`PATH` builder yang terisolasi. Jika skrip build-nya memanggil `npx`, sertakan
CLI npm yang dibundel bersama distribusi Node.js yang dipin. Jalankan build
yang dideklarasikan paket pada image yang sama, dengan `PATH` dan kebijakan
jaringan yang sama, sebelum mengkualifikasi rilis penuh. Tanda terima untuk
build penuh mengidentifikasi artefak yang dihasilkan.

Direktori controller yang terisolasi menjaga pendaftaran kualifikasi dan
output agar terpisah dari registri controller yang sedang berjalan. Buat
direktori baru untuk percobaan tersebut, biarkan daemon-nya dalam keadaan
berhenti, dan gunakan direktori yang sama untuk kedua perintah:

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
harus berupa blob Git biasa dalam commit yang dipin), jangan keduanya.
`omnitron.release.gateTimeoutMinutes` yang bersifat opsional memetakan nama
`omnitron.release.gates` yang dideklarasikan ke batas waktu dalam menit bulat
(`1..1440`, default `120` menit, dicatat di setiap `GateOutcome.timeoutMs`).
Builder memverifikasi nama gate `package.json`, timeout, input Git
`omnitronEsbuildRecovery`, dan isi skrip — serta keberadaan/jenis
`scripts/gates.mjs` — terhadap commit Git yang dipin setelah instalasi dan
sebelum **setiap** skrip gate agar lifecycle hook tidak dapat mengubah
kebijakan gate pasca-checkout. Tanpa keduanya, manifes mencatat `not-run`;
artefak bukanlah bukti bahwa pengujian telah lulus. `OMNITRON_HOME` mengisolasi
status controller, bukan database pengujian, port aplikasi, atau layanan
eksternal. Konfigurasikan hal-hal tersebut secara terpisah untuk pemeriksaan
proyek.

### Pertahankan semantik resolusi pengelola paket {#keep-package-manager-resolution-semantics}

Rilis yang diperiksa mempertahankan graf dependensi produksi yang diinstal
dari frozen lockfile-nya. Penggunaan ulang build melakukan hash terhadap aturan
override pnpm yang efektif, urutannya, dan isi arsip override lokal. File
berkualifikasi versi, alias, pemilih khusus induk, dan penghapusan dependensi
oleh karena itu berpartisipasi dalam identitas build yang sama tanpa dikonversi
ke aturan pengelola paket lain. Mengubah byte arsip di path yang sama akan
membatalkan penggunaan ulang; checkout identik di path sementara lain tidak
membatalkannya. Arsip override lokal harus tetap berada di dalam workspace
yang dipilih dan mempertahankan byte yang telah diverifikasi.

Bundel sumber yang dapat diinstal oleh npm merupakan output yang berbeda.
Bentuk override yang didukungnya lebih sempit. Secara khusus, `parent>child`
milik pnpm menargetkan child langsung, sedangkan override bersarang npm juga
memengaruhi turunan yang lebih dalam. Omnitron menolak konversi yang tidak
didukung alih-alih memperluas efeknya. Arsip lokal berkualifikasi versi juga
memerlukan jalur rilis yang diperiksa:

```bash
omnitron release build <project>
```

Perintah ini mengemas graf terinstal yang telah diverifikasi untuk target yang
dipilih. Perintah ini tidak melonggarkan pemeriksaan sumber, lockfile, arsip,
atau admisi runtime. Lihat
[semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)
bawaan.

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi provenans build publik di CLI, Console, dan manifes
yang diekspor. Gunakan Git credential helper atau agen SSH untuk autentikasi.
Build rilis menolak URL jarak jauh yang berisi informasi pengguna HTTP, kata
sandi, parameter kueri, atau fragmen sebelum melakukan klon atau mencatat alamat
tersebut. Nama pengguna SSH biasa dan path repositori lokal tetap didukung.

Manifes yang sudah ada namun tidak aman atau formatnya rusak dilaporkan sebagai
**invalid manifest**, dengan alasan penolakan yang aman; manifes tersebut tidak
ditampilkan sebagai build yang belum selesai. Katalog menahan metadata
mentahnya, termasuk manifes produsen yang disematkan. Admisi memeriksa
identitas yang sama tanpa mengubah byte yang dipin. Pulihkan manifes asli yang
terverifikasi atau buat rilis baru dengan remote bebas kredensial; mengedit
manifes yang dipilih akan membatalkan digest-nya.

### Operasi proyek independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build**
di Console. Keduanya mengirimkan permintaan ke layanan Netron yang sama. ID
pekerjaan yang dikembalikan mengidentifikasi pekerjaan di seluruh klien.
Menutup klien tetap membiarkan pekerjaan berada di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang
terinstal, slot build, dan dukungan publikasi. Dialog build Console membaca
kapabilitas yang sama dan menghormati controller lama dengan satu builder
eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan.
Pengiriman duplikat ditolak dengan menyertakan ID pekerjaan yang ada. Gunakan
ID tersebut untuk mengikuti atau membatalkan pekerjaan. Controller memulai
hingga dua build secara default, atau satu build pada builder dengan satu CPU.
Atur `releaseBuildConcurrency` di konfigurasi instans agar sesuai dengan
kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu
berdasarkan urutan pengiriman. Membatalkan pekerjaan yang sedang antre akan
menghapusnya sebelum instalasi atau eksekusi. Setiap pekerjaan yang berjalan
memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya sendiri.

Pekerjaan yang sedang antre dan berjalan muncul di tampilan **Releases**
proyek. Workspace global menampilkan pekerjaan aktif di seluruh proyek.
Operator dapat membatalkan satu pekerjaan. Viewer dapat memeriksa progresnya.
Override lingkungan memerlukan akses administrator. Riwayat pekerjaan
menyimpan nama variabel lingkungan dan menghilangkan nilainya. Setelah
controller dimulai ulang, manifes akhir memulihkan hasilnya. Pekerjaan yang
tidak lengkap diidentifikasi sebagai terinterupsi dan tersedia untuk diperiksa.
Gunakan pengiriman baru untuk mencobanya lagi.

#### Deploy rilis yang telah terkualifikasi {#deploy-a-qualified-release}

Lakukan build pada mesin yang cocok dengan target eksekusi, termasuk
executable Node, ABI, dan libc. Titik masuk foreground `release build`
mendukung builder CI yang terisolasi tanpa controller yang aktif. Penyimpanan
rilis yang kompatibel dengan S3 bersama yang terkonfigurasi membawa rilis yang
telah terkualifikasi antara builder dan controller. Indeks dipublikasikan
setelah seluruh byte tiba. Penulis saat ini mengalamatkan setiap payload
berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan PUT S3
kondisional. Penerbit bersamaan dengan build berbeda di bawah ID yang sama
tidak dapat menimpa payload yang menang. Pengukuran bersamaan dari build yang
sama digabungkan terhadap indeks saat ini. Pembaca memverifikasi setiap
payload dan manifes sebelum menginstal rilis.

Tingkatkan controller yang memublikasikan atau menarik dari penyimpanan bersama
sebelum mengaktifkan penulisan format 2. Pembaca saat ini juga menerima format
1. Indeks lama yang tidak berubah tetap berada di format 1. Memperbarui isinya
atau mengeluarkan perbaikan akan memublikasikan snapshot format 2 yang
terverifikasi. Aplikasi yang sudah terinstal menggunakan pilihan lokalnya.
Endpoint S3 harus mendukung PUT kondisional dan ETag yang kuat.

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

**Releases → Build a release** menawarkan **Publish verified build to shared
store** ketika controller mengumumkan tujuan yang terkonfigurasi. Kedua klien
mengirimkan pekerjaan yang sama. Publikasi dimulai setelah seluruh gate lulus
dan artefak yang diminta selesai dibangun. Tanda terima akhir menyertakan
SHA-256 indeks. Jika controller kehilangan balasan, periksa pekerjaan dan
gunakan `release push <id>` untuk merekonsiliasi build yang selesai. Builder
terisolasi tetap dapat menjalankan build foreground dan memublikasikan
direktori yang diperiksanya dengan `release push` dari mesin yang
terkonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID
rilis yang tepat. Pemeriksaan awal bersifat hanya-baca. **Fetch and verify**
mentransfer rilis yang hilang ke dalam katalog controller dan mengulangi
admisi target. Persiapan juga menyiapkan arsip terinstal untuk stack lokal.
Operator pada stack berbeda yang meminta rilis hilang yang sama berbagi
unduhan tersebut. Direktori lokal yang tidak lengkap tetap utuh untuk
investigasi. Perintah eksplisit `stack start --release` dapat mengambil
sendiri dari penyimpanan yang terkonfigurasi. Pelanjutan otomatis menggunakan
pilihan yang sudah terinstal.

Selama proses start, CLI interaktif dan Console menampilkan perubahan observasi
node dan aplikasi untuk proyek, stack, dan rilis yang dipilih. Dialog dapat
membuka stack sementara eksekusi berlanjut. Transfer yang selesai atau feed
progres yang tidak tersedia tidak menyelesaikan proses start. Setelah
deployment, periksa tanda terima peluncuran dan kesiapan aplikasi. Rollback
menggunakan rilis terverifikasi sebelumnya melalui operasi admisi dan start
yang sama. Periksa kompatibilitas database dan simpan titik pemulihan khusus
stack ketika migrasi mengubah data yang dipersistenkan.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node
yang terpisah, proyek melakukan deployment secara independen. Deployment
immutabel menunggu hingga lima menit untuk penulis yang teridentifikasi pada
node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800
dalam deklarasi stack. Nilai nol melaporkan kontensi secara langsung.
`stack progress` dan tampilan deployment Console menampilkan node yang ditempati
serta stack yang memegangnya. Node lain yang diperoleh dilepaskan saat
menunggu. Pemeriksaan admisi baru mendahului mutasi pertama setelah kontensi.
Perintah jarak jauh yang belum terselesaikan memerlukan pemeriksaan. Seluruh
node target harus dapat dijangkau untuk memperoleh lease-nya bagi deployment
immutabel.

Desain control-plane menjelaskan batasan kepemilikan dan skenario kegagalan
untuk host bersama. [Audit dan desain deployment multi-proyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa asal-usul migrasi {#inspect-migration-provenance}

Artefak aplikasi mencatat paket Git pemiliknya di `artifacts[].packageSource`.
Peta `migrations` mengidentifikasi file migrasi yang dilacak; `migrationPrograms`
mengidentifikasi modul entri yang dideklarasikan secara eksplisit, termasuk
registri yang nama filenya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat path sumber, blob Git, dan SHA-256,
serta path terkompilasi dan SHA-256 dari closure terkemas yang sebenarnya.
Builder menggunakan kepemilikan database dan override stack yang sama dengan
deployment. Dengan `--for <stack>`, builder mencatat deklarasi stack tersebut.
Tanpa stack yang dipilih, builder menggabungkan stack yang dikonfigurasi dan
menolak binding yang saling bertentangan. Proses ini memverifikasi file fisik
dan byte sumber yang telah di-commit tanpa mengevaluasi kode aplikasi atau
migrasi.

Asal-usul program tidak membuktikan migrasi mana yang telah dijalankan di dalam
database, dan tidak pula menginventarisasi setiap file sumber yang diimpor.
Registri dapat berubah saat menambahkan migrasi; sidik jarinya terpisah dari
peta file migrasi yang bersifat immutable. Runner Kysera bersama tetap
bertanggung jawab untuk membandingkan isi migrasi yang diterapkan dengan
riwayat database. Aplikasi yang diimpor mempertahankan catatan dari produsen.
Catatan yang hilang pada artefak yang lebih lama berarti **tidak diketahui**,
dan peta file migrasi yang kosong tidak membuktikan tidak adanya program
migrasi.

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
terpisah dari penyimpanan yang diperiksa. Hasilnya mencakup artefak konsumen,
produsen dan target aslinya, closure yang terverifikasi, serta ukuran dan
SHA-256 dari setiap file yang diminta. Penyimpanan default dapat ditimpa dengan
`releasesRoot`.

Inspeksi menggunakan kembali pemuatan rilis, ekstraksi terbatas, dan verifikasi
closure lengkap. Inspeksi menerima target yang berbeda dari mesin inspeksi dan
tidak pernah mengimpor kode aplikasi, menjalankan owner, atau mencatat
instalasi. File yang diminta harus berupa anggota reguler fisik. Hashing
dilakukan secara streaming; `includeContents` mengaktifkan penyertaan konten
dengan batas maksimal 4 MiB per file dan 16 MiB per permintaan. Jumlah file yang
dapat diminta maksimal 64 file, di luar entri peluncuran. Salinan sementara
privat dihapus baik saat berhasil maupun gagal. Batas sumber daya
pemverifikasi pohon penuh yang ada tetap berlaku.

Hal ini membuktikan integritas terhadap manifes tepercaya, bukan izin
deployment, kelulusan gerbang rilis, perilaku aplikasi, atau keamanan migrasi.
Arsip lawas tanpa peluncuran terkompilasi, closure, atau target yang tercatat
akan ditolak. Loader bersama memverifikasi semua arsip dalam rilis yang
dipilih, sehingga artefak pendamping yang tidak ada atau rusak juga akan menolak
inspeksi.

### Cocokkan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang telah diperiksa berisi kode terkompilasi, dependensi
produksi, paket opsional yang terpasang, dan peer yang telah diselesaikan.
Bangun arsip tersebut dengan sistem operasi, arsitektur, biner Node, dan libc
target. `omnitron release show <release>` dan **Releases → Built with**
menampilkan target tersebut. Manifes yang lebih lama menampilkan *Target not
recorded*. Output JSON juga menyertakan digest executable Node.

Aplikasi memiliki SDK dan adaptor bootstrap-nya secara lengkap. Instalasi lokal
dan jarak jauh mempertahankan grafik dependensi terarsip yang sama: byte paket,
peer, dependensi opsional, dan identitas modul tetap sama seperti yang diterima
oleh build. Owner yang diperbarui secara independen menyediakan supervisi proses
dan executable Node yang persis sama; owner tidak menggantikan paket Titan atau
Omnitron milik aplikasi. Commit SDK aplikasi dan commit owner merupakan
identitas yang terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi closure yang
sama. Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri
peluncuran terkompilasi, grafik paket privat, payload lengkap, target, dan opsi
Node yang diizinkan. Pengiriman yang diperiksa berjalan secara offline, tanpa
memasang dependensi atau mengikat ulang grafik. Ketidakcocokan akan menolak
operasi beserta penyebabnya; bangun ulang untuk target yang diperlukan atau
perbaiki input yang dideklarasikan alih-alih memodifikasi arsip yang sudah
terpasang.

Admisi jarak jauh dan pengiriman yang diperiksa menggunakan probe owner native
terautentikasi yang sama. Probe tersebut memverifikasi supervisor terdaftar,
proses aktif, runtime tersegel, dan protokol eksekusi residen Netron privat 1.
Probe mengukur target menggunakan executable Node aktual milik owner, secara
independen dari controller dan shell login SSH. Admisi membandingkan platform,
arsitektur, versi Node, ABI native, SHA-256 executable, dan libc terhadap
produsen setiap artefak. Commit framework yang cocok tidak dapat menggantikan
bukti ini; commit framework yang berbeda tetap valid.

Backend penerima menyediakan ekstraktor dari runtime yang telah diatestasi;
owner menyediakan binding eksekusi. ID owner, PID, dan epoch controller
diperiksa sebelum pengiriman, pendaftaran, dan start. Protokol yang tidak
dikenal, daemon yang terkopel, atau grant yang berubah akan menolak operasi.
Pemeriksaan ini mempertahankan persyaratan peran dan recipient-fencing yang ada;
pemeriksaan ini bukanlah transaksi lintas node. Owner yang lebih lama dapat
menjalankan SDK kompatibel milik aplikasinya sendiri tanpa mengklaim kemampuan
tanda terima peluncuran (launch receipt) yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus sesuai dengan
nilai yang tercatat di dalam arsip. Path modul tambahan, loader, dan preload
tidak dapat diatestasi. Setelah start, owner memverifikasi titik masuk
aplikasi, runtime, dan pohon file yang terpasang. Tanda terima peluncuran
memungkinkan CLI dan Console membedakan riwayat pengiriman dari rilis yang
benar-benar sedang dijalankan oleh suatu proses.

### Tafsirkan start jarak jauh setelah balasan yang hilang {#remote-start-evidence}

Koneksi yang terputus meninggalkan dua pertanyaan terpisah. Apakah node penerima sudah memulai aplikasi? Dapatkah controller mengonfirmasi rilis mana yang sedang berjalan? Periksa tanda terima peluncuran penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi start.

Controller dapat membaca diagnostik tercakup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda, batas waktu habis (timeout), koneksi daemon yang terputus, dan konfigurasi yang berubah. Start parsial dapat menyertakan jumlah aplikasi yang online. Output CLI mentah tetap berada di node penerima.

Provisioning dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Proses ini memeriksa identitas kontainer yang sama dan hasil provisioning lengkap sebelum instalasi aplikasi.

### Sematkan stack lokal {#pin-a-local-stack}

Stack lokal dapat memisahkan kode aplikasinya dari checkout pengembang. Rilis
yang dipilih mengidentifikasi arsip dan manifes yang digunakan untuk start di
masa mendatang. Konfigurasi proyek yang terdaftar tetap menyediakan direktori
kerja, environment, lokasi data, dan infrastrukturnya. Stack yang belum pernah
memilih rilis akan terus dijalankan dari pohon kerja (working tree).

Admisi membandingkan input sumber konfigurasi dengan commit rilis. Impor
relatif dapat menjangkau konfigurasi saudara atau file bersama di mana saja
dalam repositori yang sama; file-file tersebut dan direktori konfigurasi yang
dikirim ikut serta dalam pemeriksaan. Tautan simbolik yang digunakan dan target
hasil resolusinya sama-sama ikut serta: mengubah tautan saja tidak dapat secara
diam-diam memilih konfigurasi lain dengan byte saat ini yang identik. Setiap
tautan yang digunakan harus dilacak, termasuk tautan di dalam path direktori;
target hasil resolusinya harus tetap berada di dalam repositori yang sama dan
tidak boleh menjadi input sumber yang diabaikan. Aturan yang sama berlaku untuk
tautan yang digunakan oleh file konfigurasi yang dikirim. Tautan yang tidak
dilacak atau keluar dari repositori, target yang diabaikan, kode impor di luar
repositori, dan sumber di dalam submodul Git tanpa binding terverifikasi miliknya
sendiri akan ditolak admisinya.

Kesalahan inventaris input akan menghentikan persiapan; kesalahan tersebut tidak
secara diam-diam mengurangi kumpulan file yang diperiksa. File runtime biasa
yang diabaikan, seperti secret lokal mesin yang dibaca secara eksplisit oleh
konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi
terhadap commit rilis. Pengecualian ini tidak membuat kode impor yang
diabaikan atau target yang diabaikan dari symlink yang digunakan menjadi dapat
diterima. Tanda terima sumber tidak mengatestasi setiap file atau layanan
eksternal yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi memerlukan
   entri terkemas dan grafik dependensi produksi yang lengkap. Aplikasi
   bootstrap harus menyelesaikan adaptor Titan dan Omnitron miliknya sendiri
   yang kompatibel. Secara default, bootstrap yang dikemas adalah
   `dist/bootstrap.js`. Atur `releaseEntry` aplikasi untuk memilih file
   JavaScript terkompilasi yang berbeda di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`.
   Persiapan ini memverifikasi arsip dan menyiapkannya di direktori privat.
   Langkah ini dapat berjalan saat stack melayani lalu lintas. Persiapan yang
   berhasil dapat melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`.
   File-file sudah siap, tetapi aplikasi yang aktif masih menggunakan kode
   sebelumnya. Untuk stack lokal yang dimiliki secara independen,
   `declarations: "refresh-required"` berarti controller memerlukan deklarasi
   dari kandidat spesifik ini sebelum dapat meninjau preservasi. Administrator
   menjalankan `omnitron topology refresh <project> <stack> --release <release>`
   saat deployment saat ini sedang melayani. Periksa setiap kegagalan
   pengambilan per aplikasi. Periksa admisi lagi dan jalankan
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   untuk meninjau sumber daya aktual sebelum menjadwalkan penghentian.
   Penempatan yang memerlukan penghentian tetap akan melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>`
   dan sepakati jendela pemeliharaan aplikasi. Untuk menjaga database dan
   kontainer stack lainnya tetap berjalan, tinjau
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu
   jalankan mode yang sama dengan `--review <digest>`. Perintah ini menghentikan
   aplikasi, menonaktifkan kelanjutan otomatis, serta mempertahankan kepemilikan
   infrastruktur dan rilis yang dipilih. Konfirmasikan setiap tanda terima
   penghentian sebelum melanjutkan. Hilangkan `--keep-infrastructure` hanya
   apabila rencana yang ditinjau mencakup penghapusan kontainer. Pastikan rilis
   atau pohon kerja sebelumnya tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`.
   Verifikasi kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Start
   berikutnya tanpa argumen tambahan, termasuk pemulihan controller, akan
   memilih manifes yang sama. Muat ulang proyek mempertahankan entri rilis
   fisik.

Controller menyimpan ID yang dipilih dan SHA-256 manifes di dalam SQLite. Owner
menjaga aplikasi tetap terisolasi (fenced) selama definisinya berubah. Jika
owner kehilangan tanda terima (acknowledgement) selama peralihan, periksa stack
sebelum mengeluarkan start eksplisit untuk menyelesaikan operasi. Konten rilis
yang berubah atau hilang akan memblokir peluncuran.

Sebelum menguji pemulihan crash controller, pastikan bahwa
`execution.recovery.status` bernilai `ready` untuk generasi baru. Menghentikan
atau memulai aplikasi membatalkan sertifikat sebelumnya. Crash sebelum
sertifikat berikutnya membuat owner residen tetap melayani aplikasinya dan
supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah crash
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, pastikan aplikasi yang terdampak telah berhenti dan
jalankan perintah start yang sama dengan ID rilis sebelumnya. Jika sumber
aslinya adalah pohon kerja, gunakan
`omnitron stack start <project> <stack> --working-tree`. Pilihan ini
memengaruhi restart berikutnya. Migrasi database, penulisan eksternal, dan
event yang masuk selama waktu henti memerlukan rencana kompatibilitas dan
pemulihannya sendiri. Rollback kode tidak memulihkan data tersebut.

Penyematan lokal memerlukan execution owner independen yang terhubung pada
macOS atau Linux serta digest executable Node yang tercatat pada waktu build.
Alokasi yang dimiliki oleh controller lain mengambil rilisnya dari controller
tersebut. Gateway lokal yang melayani direktori statis pohon kerja yang dapat
diubah tidak dapat menggunakan pilihan rilis ini. Aplikasi yang bergantung pada
skrip atau symlink di luar arsip harus mengemas dependensi tersebut sebelum
dapat disematkan.

### Mengubah aplikasi stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan pengaktifan eksplisit yang sama ketika sebuah stack lokal menambah atau menghapus aplikasi. Stack pengembangan yang tidak di-pin menggunakan kontrak owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengiklankan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan penerimaan rilis Console menampilkan registrasi yang dipertahankan mana yang akan dipensiunkan. Owner yang lebih lama melaporkan pemutakhiran owner yang diperlukan sebelum rilis yang dipilih berubah.

1. Pertahankan konfigurasi, rilis, dan rencana pemulihan data sebelumnya. Siapkan konfigurasi dan rilis baru, termasuk arsip produsen yang lengkap untuk aplikasi apa pun yang diimpor. Hash skrip shared worker saja tidak mengunci SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris yang dipertahankan mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` jika basis data dan kontainer lainnya harus tetap ada.
3. Jalankan rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara tepat, membuang pemantauan sumber (source watches) yang sudah usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar graf target. Kemudian owner mengizinkan pengaktifan normal sesuai urutan dependensi. Log, artefak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis yang teramati dan kesehatan setiap aplikasi. Setelah terjadi interupsi pada controller, periksa status owner yang sebenarnya dan coba ulang pengaktifan yang dipilih secara eksplisit. Pemulihan dingin (cold recovery) membaca pilihan SQLite yang sama. Boot dan pelanjutan otomatis tidak pernah menghapus aplikasi yang dipertahankan dengan sendirinya.

Untuk melakukan rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan dibuat ulang dari artefak tersegel asli tersebut. Rencana yang kedaluwarsa, penghentian proses yang tidak terkonfirmasi, operasi yang belum selesai, atau penulisan persisten yang gagal akan memblokir transisi; hal tersebut tidak dianggap sebagai penghapusan yang berhasil.

Untuk ekspansi aplikasi tunggal yang dapat dikembalikan pada penerima yang mengiklankan `stoppedStackReconciliation`, `omnitron stack check-release` dan `omnitron stack start` menerima `--infrastructure preserve --add-application <name>` (untuk satu aplikasi independen tanpa dependensi startup atau migrasi) dan `--return-expansion <digest>` (dengan `--deployment-review`) untuk kembali secara bersih.

Stack pengembangan terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama mempertahankan graf produsen tersegelnya. Memisahkan stack campuran yang ada tetap memerlukan satu kali penghentian yang ditinjau untuk semua aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian atau pemilihan sumber per-aplikasi yang bersifat publik dan persisten, serta tidak membuat peralihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terpengaruh.

### Mode pengembangan dan rilis yang dipilih {#development-mode-and-a-selected-release}

Sebuah stack lokal dapat menjalankan pohon kerja (working tree) terdaftarnya atau rilis yang dipilih. Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak berarti kode yang berjalan berasal dari checkout tersebut. Periksa identitas rilis yang teramati dan titik masuk (entry point) setiap aplikasi. Server web statis yang dipaketkan tidak menjalankan Vite atau menyediakan HMR; mengedit checkout tidak dapat memperbarui server tersebut.

Pilihan persisten saat ini berlaku untuk **seluruh stack**. `stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya dan memerlukan penghentian yang ditinjau pada stack tersebut. `project reread` mempertahankan rilis yang dipilih. Saat ini belum ada pengalihan per-aplikasi yang persisten antara kode working-tree dan kode rilis. Jangan mengganti payload yang terpasang atau mendefinisikan ulang entri owner secara privat untuk menyimulasikannya: hal itu melewati mekanisme pemilihan dan dapat hilang saat pemulihan.

Transisi per-aplikasi yang andal memerlukan pemilihan sumber persisten yang sama pada startup, reread, dan diagnostik, bersama dengan transisi owner yang dibatasi cakupannya pada aplikasi yang dipilih. Transisi tersebut harus mempertahankan identitas proses lain, bertahan dari interupsi controller, dan menyimpan sumber sebelumnya untuk rollback. Hingga kontrak tersebut diimplementasikan dan dikualifikasi, stack yang berisi layanan ilmiah bersama atau layanan produksi tidak boleh dialihkan ke mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Konsumen dapat menyematkan (pin) satu aplikasi dari rilis produsen yang dibangun secara independen. Rilis produsen harus sudah ada di penyimpanan rilis controller. Dapatkan ID dan `manifestSha256` tepatnya dengan `omnitron --json release show <release-id>`; Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**. Catat kedua nilai tersebut dalam konfigurasi konsumen:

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

Bangun konsumen melalui perintah `omnitron release build` biasa. Perintah ini memeriksa gerbang (gates) produsen, ukuran dan digest arsip, entri beku (frozen entry), sumber paket, dan target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias konsumen mengubah nama aplikasi di dalam stack-nya; alias tidak membangun ulang arsip atau mengganti SDK produsen. Konsumen membawa byte manifes produsen yang persis sama beserta arsipnya, sehingga tetap mandiri jika rilis produsen yang berdiri sendiri nantinya dihapus dari penyimpanan. Impor bersarang (nested imports) mempertahankan setiap referensi produsen dan hasil gerbang independennya.

Di **Releases → Artifacts**, perluas sumber aplikasi untuk melihat repositori dan commit produsennya, commit SDK, target, dan rantai manifes. Teks CLI dan JSON menampilkan asal per-aplikasi yang sama. Kolom sumber tingkat atas konsumen tetap menjelaskan build-nya sendiri. Ini adalah input build yang tercatat; pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** yang terverifikasi. Siapkan dan pilih rilis konsumen seperti yang dijelaskan di atas. Eksekutabel Node, ABI, dan platform produsen harus sesuai dengan owner eksekusi lokal, serta adaptor dan dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja bawaannya adalah paket yang terpasang. `cwd` eksplisit dapat merujuk ke data eksternal yang dapat diubah (mutable), tetapi tidak boleh memasukkan kembali kode runtime atau dependensi dari checkout pengembangan. Entri `releaseFrom` juga tidak dapat menimpa `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan watcher.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap produsen. Detail prasyarat dan topologi tetap tidak diketahui hingga deklarasinya tersedia melalui siklus hidup aplikasi normal; impor yang belum terselesaikan dilaporkan secara eksplisit. Saat mengganti rilis yang dipilih, pemeriksaan migrasi membandingkan paket produsen yang sebenarnya dan berkas migrasinya yang ada. Asal-usul (provenance) sebelumnya yang hilang atau migrasi yang telah diterapkan yang berubah akan memblokir pembaruan.

Deployment jarak jauh dari aplikasi yang diimpor ditolak sebelum perubahan provisi atau registrasi dilakukan. Hal itu membutuhkan deklarasi deployment yang ditangkap oleh produsen dan owner jarak jauh yang kompatibel; impor lokal tidak memberikan kapabilitas tersebut. Owner lokal yang lebih lama mungkin menjalankan paket yang terverifikasi sambil tidak melaporkan tanda terima peluncuran (launch receipt). Rilis yang dipilih dan berkas yang diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artefak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika layanan seperti gateway memerlukan berkas yang dikirimkan dalam artefak aplikasi. Sebagai contoh, sebuah gateway dapat menyajikan direktori `dist/public` dari aplikasi yang di-pin bernama `web`:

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

Deklarasikan `web` di dalam `apps`. Tetapkan `enabled: false` ketika gateway menyajikan berkas-berkasnya dan stack tidak boleh menjalankan proses web apa pun. Pembuat rilis menyertakan artefak yang direferensikan, memeriksa deklarasi mount, dan mencatat program migrasi apa pun yang dideklarasikan. Membangun rilis konsumen pertama tidak memerlukan stack yang berjalan atau instalasi konsumen yang sudah ada.

Sebelum memulai stack, siapkan dan pilih rilis konsumen. Omnitron memverifikasi payload yang terpasang dan memasang (mount) direktorinya secara read-only di `target`. Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum artefaknya dipasang.

### Membaca asal aplikasi yang sedang dieksekusi {#read-the-executing-applications-origin}

Aplikasi yang dipaketkan dapat menggunakan titik masuk publik `@omnitron-dev/omnitron/runtime` untuk mengaitkan keluaran persistennya dengan byte yang diizinkan untuk peluncurannya. Bootstrap Omnitron normal memasok `RUNTIME_CONTEXT` melalui injeksi dependensi Titan sebelum provider eager diinisialisasi. Ini tidak menambahkan dependensi terhadap Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terpasang, pengikatan SDK, eksekutabel Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas produsen dan konsumen bersama keluaran baru. |
| `unavailable` | Pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan asal-usul tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang tidak valid, payload yang berubah, atau runtime yang tidak cocok akan melempar `RuntimeOriginVerificationError`. Kegagalan ini tidak pernah menjadi konteks `unavailable`. Child bootstrap yang terverifikasi harus memuat modul terkompilasi dari instalasi yang sama yang telah diperiksa. Pengembangan working-tree mempertahankan jalur pemuatan biasanya.

Konteks yang terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256`, dan `observedAt`. Artefak yang diimpor mempertahankan rilis, manifes, arsip, commit proyek, dan commit SDK dari produsen asli. Konsumen mencatat rilis yang dipilih dan alias aplikasi secara terpisah. Persiapan lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner yang kompatibel memverifikasi pengikatan konsumen, CLI dan Console mengelompokkan aplikasinya di bawah rilis yang dipilih tersebut dan mempertahankan setiap produsen asli dalam bukti yang diperluas. Produsen yang berbeda dalam satu rilis konsumen oleh karena itu tidak disalahartikan sebagai deployment yang berkonflik. Bukti konsumen yang hilang atau tidak valid tidak pernah menjadi pilihan yang terkonfirmasi; tanda terima peluncuran lama mempertahankan arti aslinya.
Impor jarak jauh tetap tunduk pada pembatasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload startup bukanlah tanda terima peluncuran pemilik proses (process-owner) atau verifikasi berkelanjutan atas memori yang berjalan. Owner yang lebih lama mungkin mengeksekusi aplikasi sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan kapabilitas owner yang tidak didukung.

Untuk skrip terkompilasi yang berdiri sendiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))` sebelum memulai pekerjaan. Ini memverifikasi entri skrip yang sebenarnya; variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah penggantinya. DTO peramban dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa mengimpor API sistem berkas atau proses. Penguraian memvalidasi enam kolom identitas; hal itu tidak mengizinkan artefak atau membuktikan bahwa pemanggil memberikan metadata yang benar.

Untuk pengumpul data (data collector), lakukan commit sesi ingesti dengan konteks ini sebelum membuka aliran (stream) eksternal, dan pertahankan identitas sesi tersebut di sepanjang pemrosesan hilir. Jangan memberi label ulang pada baris historis atau pesan produsen lain dengan runtime agregator saat ini. Pertahankan bukti historis yang tidak ada secara eksplisit.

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

`releaseFileHashes` menolak symlink. Penulis arsip juga mendukung tautan relatif internal untuk graf dependensi, mengurutkan entri, mempertahankan bit eksekutabel, dan menghapus stempel waktu sistem berkas. Pembuatan eksklusif melindungi rilis yang ada ketika dua builder selesai pada saat yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan commit berkas `pnpm-lock.yaml`-nya. Commit proyek yang dipilih
menentukan bagaimana controller memperoleh framework.

- **Registri paket.** Deklarasikan `@omnitron-dev/omnitron` dalam importer workspace.
  Controller menyelesaikan konfigurasi registri proyek, memeriksa arsip asli
  terhadap digest SHA-512 pada lockfile, memverifikasi commit sumber bersama
  mereka, serta memeriksa berkas paket yang terpasang. Checkout Omnitron saudara
  tidak diperlukan. Arsip harus berisi `gitHead` lengkap; paket lama tanpa bukti
  tersebut tidak dapat menetapkan commit framework-nya. Kredensial registri
  termasuk dalam konfigurasi manajer paket, bukan manifes rilis.
- **Arsip framework yang di-commit.** Sebuah workspace dapat menyematkan tarball
  framework lokal di Git. Berikan commit sumber yang tepat dengan `--omni-commit <sha>`.
  Pembangun rilis secara independen membangun commit tersebut dari sumber yang dipilih,
  membandingkan isi paket dengan arsip, memeriksa digest SHA-512 lockfile mereka,
  dan memverifikasi berkas paket yang terpasang. Tidak ada penyedia hosting atau nama
  branch yang wajib ada. Manifes yang ditulis oleh proyek pengguna tidak dapat
  menetapkan asal paket dengan sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace ke
  satu checkout Omnitron tunggal. Controller membangun paket-paket tertaut dari
  klon bersihnya. Mencampur paket framework tertaut dan registri akan menggagalkan build.

### Baca hasil build {#read-the-build-result}

Manifes yang dipertahankan berarti pengemasan telah selesai; bukan berarti rilis
lolos pemeriksaannya. CLI dan Console menafsirkan hasil gate dan artifak yang tercatat
dengan cara yang sama. `release build` keluar dengan kode **0** hanya jika setiap
pemeriksaan yang tercatat lulus dan tidak ada artifak yang gagal, **1** jika ada
pemeriksaan atau artifak yang gagal, dan **2** ketika pemeriksaan tidak ada atau
belum selesai (termasuk `--skip-gates`, timeout, dan pemeriksaan yang dihentikan paksa).
Kegagalan diprioritaskan di atas pemeriksaan yang belum selesai. Sinyal dan
pengecualian build sebelumnya tetap menggunakan kode keluar bukan nol yang biasa.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan gate
atau artifak secara spesifik, serta menyimpan ID rilis, manifes, log, dan hasil
individualnya untuk diagnosis. Pemeriksaan build yang berhasil tidak mengotorisasi
deployment: admisi tujuan, sumber, runtime, peran, dan siklus hidup tetap dijalankan
saat memilih rilis.

### Pilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah dua hal yang terpisah. Omnitron menggunakan
Git alih-alih API penyedia hosting untuk memeriksa riwayat sumber. GitHub, GitLab,
server privat, mirror, dan repositori lokal menggunakan kontrak yang sama. Repositori
paket resmi adalah nilai bawaan yang disediakan oleh metadatanya, bukan persyaratan
platform.

Simpan pengaturan bawaan proyek di samping gate rilis yang ada dalam `package.json`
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

`repository` memilih sumber SDK yang sebenarnya. `ref` bersifat opsional:
`refs/heads/...` lengkap mengharuskan commit yang tepat berada di branch tersebut;
`refs/tags/...` lengkap mengharuskannya cocok dengan tag tersebut. Menghilangkannya
tidak berarti `main`. Konfigurasi dibaca dari commit proyek yang dipilih. Pemilihan
mengikuti satu urutan: override build, `omnitron.framework` yang di-commit, lalu
metadata repositori dari paket framework yang terkunci. Paket lama tanpa metadata
repositori menggunakan repositori yang dideklarasikan oleh paket pembangun.
Pengembangan tertaut menggunakan checkout tertautnya kecuali sumber eksplisit
dipilih. Konfigurasi eksplisit yang tidak valid akan gagal alih-alih diam-diam
memilih sumber lain.

Override per build yang disengaja menggantikan pemilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau menyediakan override
environment yang tidak kosong memerlukan sesi administrator yang aktif serta
intensi audit yang tahan lama sebelum build dimulai. Skrip sumber dan pengaturan
environment untuk Git, manajer paket, atau interpreter dapat mengeksekusi kode
sebagai pengguna OS controller. Audit mencatat nama variabel environment, tidak
pernah nilainya. Objek environment yang kosong tidak dianggap sebagai override.
Operator tetap dapat membangun proyek terdaftar menggunakan pengaturan sumber yang
di-commit dan environment controller yang ada. CLI lokal beroperasi dengan akses
pengguna OS pemanggil yang sudah ada; validasi environment tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir browser dapat memvalidasi permintaan yang sama dengan fungsi
murni `parseFrameworkSource` dari `@omnitron-dev/omnitron/release-source`. Fungsi
tersebut mengembalikan kontrak `FrameworkSource` serta menolak bidang yang tidak
dikenal, ref yang ambigu, dan kredensial; fungsi ini tidak mengambil kode atau
memberikan izin untuk membangun.

Dialog build Console menampilkan opsi yang sama di bawah **SDK source**. Build biasa
tidak memerlukan bidang tambahan. CLI dan Console melaporkan repositori, ref, dan
commit persis yang dipilih pada progres build. Override dicatat bersama permintaan
build, dan manifes yang dihasilkan menyimpan repositori yang terselesaikan, commit
yang tepat, serta ref apa pun yang diperlukan. Console menonaktifkan override tanpa
akses administrator aktif atau ketika controller yang lebih lama tidak melaporkan
dukungan; controller tersebut mempertahankan perilaku pemilihan sumber sebelumnya.
Kredensial harus tetap berada di SSH agent atau credential helper Git; URL yang berisi
kata sandi atau token HTTP ditolak sebelum permintaan dicatat.

Pengunduhan registri menggunakan konfigurasi, autentikasi, dan klien HTTP milik pnpm
sendiri. Workspace terpilih yang bersih menyediakan `pnpm-workspace.yaml` dan `.npmrc`;
konfigurasi pengguna menyediakan kredensial, termasuk perintah `tokenHelper` khusus
pengguna. Registri scope, TLS, dan opsi proxy mengikuti prioritas yang sama seperti
frozen install. Verifikasi unduhan tidak pernah mengeksekusi siklus hidup paket atau
hook `.pnpmfile`. Byte terkompresi asli harus cocok dengan SHA-512 yang di-commit
sebelum isinya dapat menetapkan identitas paket.

Jalankan controller di environment biasa tanpa pengalihan repositori/objek Git seperti
`GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak override ini karena
dapat mengubah repositori mana yang diperiksa. Eksekutor rilis mewarisi kunci
environment sekitar. Permintaan registri internal yang mengharuskan penghapusan kunci
ditolak sebelum memulai worker; environment parsial tidak diperlakukan sebagai
environment proses yang terisolasi. Credential helper Git dan konfigurasi SSH tetap
tersedia.

### Bangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal proyek terdaftar menyediakan commit yang dipilihnya; layanan
hosting proyek yang dapat dijangkau tidak diperlukan untuk mengklon input lokal
tersebut. Gunakan repositori SDK lokal secara eksplisit ketika commit-nya hanya
tersedia di mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Pembangun tetap membuat klon bersih, menjalankan frozen install dan gate yang
dideklarasikan, serta memverifikasi isi arsip. Dependensi yang telah disiapkan atau
registri yang dapat diakses diperlukan; memilih Git lokal tidak membuat paket yang
hilang menjadi tersedia. Untuk build offline sepenuhnya, siapkan dependensi tersebut
dan perlengkapan gate apa pun terlebih dahulu.

Publikasi sumber adalah pengamatan waktu-build yang terpisah. Repositori lokal dapat
menjadi input build yang valid tanpa dipublikasikan secara remote. Kegagalan jaringan
atau silsilah yang tidak tersedia berstatus **tidak terverifikasi**, bukan bukti bahwa
sebuah commit belum dipublikasikan. Branch remote-tracking yang di-cache saja tidak
membuktikan publikasi. Kebijakan `release.requireOnRemote` milik stack menentukan
apakah publikasi remote yang terkonfirmasi diperlukan untuk deployment. Jika dihilangkan
atau bernilai `false`, publikasi bukan merupakan prasyarat; rilis tetap harus memenuhi
setiap persyaratan lainnya. Nilai `true` yang eksplisit tetap diberlakukan, termasuk
untuk producer yang diimpor. Override sumber tidak melewati gate, pemeriksaan checksum,
atau kebijakan tersebut. Status-status ini tidak pernah menunjukkan di mana suatu
aplikasi sedang berjalan. Penggunaan offline juga mengharuskan sumber yang dipilih,
dependensi, dan gate yang dideklarasikan tersedia di environment tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show`
mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI untuk
memeriksa versi npm dan digest integritas yang tercatat. Pada stack remote, rilis
registri memerlukan execution owner terverifikasi dan target Node yang kompatibel.
SDK aplikasinya tetap merupakan graf terkemas persis yang diidentifikasi oleh producer;
SDK tersebut tidak harus berbagi commit SDK milik owner. Peningkatan backend saja dapat
meninggalkan owner yang lebih lama tetap memegang kendali atas aplikasi.

Admisi rilis memperoleh bukti native melalui kredensial SSH terdaftar, verifikasi host,
dan endpoint Netron privat yang sama dengan instalasi. Proses ini tidak menyimpulkan
kompatibilitas dari versi daemon publik atau menuntut aplikasi menggunakan SDK milik
controller. Probe managed-owner remote saat ini mendukung instalasi Linux systemd;
instalasi lokal memverifikasi owner residen dan executable native-nya di host lokal.
Owner atau izin controller yang berubah membatalkan bukti tersebut. Owner yang tidak
tersedia, target yang tidak lengkap, atau daemon yang terkopel menghasilkan penolakan
sebelum migrasi atau restart aplikasi apa pun. Perbaiki kondisi yang disebutkan dan
ulangi pemeriksaan rilis; mengubah stempel build tidak menetapkan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi build. Untuk sumber tertaut,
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
Deployment mempertahankan direktori build yang di-mount oleh gateway yang berjalan dan
yang berhenti, termasuk gateway lama yang me-mount build secara langsung. Tautan
`current-<project>-<stack>` yang hilang tidak mengidentifikasi build lain: mount asli
tetap terlindungi dari pembersihan retensi. Tab browser yang ada tetap memiliki akses
ke aset ber-hash kontennya ketika build yang lebih baru dipublikasikan.

`--keep-source` mempertahankan klon build setelah berhasil. `--skip-gates` mencatat
gate sebagai tidak dijalankan; opsi ini tidak menghasilkan rilis terverifikasi yang
cocok untuk stack yang memerlukan gate tersebut.

Untuk menjalankan pemeriksaan yang ada di workspace sebagai gate rilis, deklarasikan
nama skripnya dalam `package.json` workspace. Sebagai contoh, atur
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
ketika kedua skrip ada. Masing-masing dijalankan melalui `pnpm run` secara berurutan
dengan batas waktu per gate (`1..1440` menit penuh; gate yang tidak tercantum bernilai
bawaan `120` menit dan setiap `GateOutcome` mencatat `timeoutMs`). Nama gate yang
tidak dikenal atau batas waktu di luar rentang akan menggagalkan pratinjau maupun build,
dan pembangun memverifikasi ulang kebijakan gate yang disematkan Git serta isi skrip
sebelum setiap gate. Skrip yang gagal atau terhenti meninggalkan setiap gate
berikutnya bertanda `not-run`. Gunakan satu definisi gate per workspace. Proyek yang
menyediakan daftar ini (atau `gateTimeoutMinutes`) sekaligus `scripts/gates.mjs` akan
gagal validasi.

Baca hasil gate dan daftar artifak sebelum deployment. Manifes menjelaskan apa yang
dibangun; jejak audit daemon menjelaskan rilis mana yang diambil oleh sebuah stack.

## Memahami apa yang di-build dan apa yang sedang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Sebuah rilis adalah build tersimpan yang dapat di-deploy ke beberapa stack; mem-build atau mengunduhnya tidak menjalankan aplikasi apa pun. Pisahkan pengamatan berikut:

| Bukti | Apa yang dipastikannya |
| --- | --- |
| Manifes rilis | Commit sumber, build gate, dan artefak yang dipaketkan |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment terakhir yang tercatat | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat pada waktu build; build baru melakukan kueri ke origin yang dideklarasikan |

Di Console, pilih proyek dan buka **Releases**. **Deployment state** mencantumkan stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi, dan deployment terakhir yang tercatat. Tampilan yang sama muncul pada detail rilis dan detail stack. Tautan stack dan rilis menghubungkan tampilan-tampilan ini. Daftar artefak menghitung penyimpanan pada controller, dalam filter proyek yang dipilih. Daftar ini bukan jumlah deployment yang aktif. **High host load** mencatat rata-rata beban lima menit host build di atas jumlah inti CPU-nya saat pemeriksaan selesai; hasil gate tetap terpisah.

Misalnya, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6` menggambarkan dua stack terkonfigurasi dengan hanya stack remote yang berjalan. Rilis historis di sebelah `test` tidak membuktikan bahwa proses-proses tersebut masih menggunakan build itu setelah pembaruan berikutnya. Owner yang diperbarui melaporkan tanda terima peluncuran (*launch receipt*) terverifikasi: ID rilis, SHA-256 manifes asli, SHA-256 artefak, ID peluncuran, dan waktu verifikasi disertakan bersama setiap pengamatan proses. Console hanya menampilkan **Launch release verified** jika setiap aplikasi berjalan yang diamati memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang, owner lama, manifes yang bertentangan, dan rilis campuran tetap ditampilkan secara eksplisit. Tanda terima mengidentifikasi artefak yang diterima saat peluncuran; ia tidak memeriksa kode yang sudah dimuat ke memori secara terus-menerus. Jangan pernah menyimpulkan identitas peluncuran dari catatan audit terakhir, nama direktori, atau penanda build-cache. Node yang tidak terjangkau atau permintaan inventaris yang gagal tetap berstatus tidak diketahui, bukan berhenti atau kosong. Tanda terima peluncuran mempercayai node, pemilik prosesnya (*process owner*), dan sistem berkas lokal; tanda terima ini bukan atestasi remote yang ditandatangani terhadap host yang disusupi atau proses lain dengan hak istimewa pengguna OS yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara independen dari `launchId` pada tanda terimanya. Pembaca bersama mewajibkan keduanya cocok saat owner menyertakan generation. Ini mencakup thread worker, process pool, dan aplikasi khusus worker yang tidak memiliki satu PID utama; `pid: null` tidak berarti aplikasi semacam itu berhenti. Penggantian child membatalkan validitas tanda terima saat ini. Untuk aplikasi terinstal, penggantian otomatis mengulangi verifikasi executable asli dan lingkungan loader sebelum melakukan spawn. Setelah keanggotaan stabil, owner memeriksa ulang rilis yang terinstal dan hanya mengonfirmasi child supervisor serta worker pool yang hidup dan persis seperti yang diamati selama pemeriksaan tersebut. Berkas yang berubah, admisi yang gagal, worker yang hilang, atau penghentian bersamaan menjaga alasannya tetap secara eksplisit **tidak dilaporkan**. Oleh karena itu, daur ulang worker normal dapat memperoleh kembali tanda terima terverifikasi tanpa me-restart seluruh aplikasi. Pengubahan ukuran (*resize*) yang selesai sebagian dapat mengonfirmasi anggota yang sebenarnya; kesiapan (*readiness*) dan jumlah worker yang diminta tetap menjadi pengamatan yang terpisah.

Generation yang kedaluwarsa atau cacat tidak dapat diselamatkan oleh PID positif. Owner lama tanpa generation mempertahankan pembacaan berbasis PID-nya; aplikasi tanpa PID utama tetap berstatus **tidak dilaporkan** hingga owner yang diperbarui dapat mengamati peluncurannya. Pembaruan backend saja tidak dapat menciptakan bukti yang hilang ini. Untuk stack terdistribusi, setiap replika fisik membawa generation dan tanda terimanya sendiri; baris agregat tidak pernah menggantikan replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah baca-saja (*read-only*) ini menggunakan model yang sama dengan Console. Kode keluar `0` berarti pengamatan yang tersedia menyelesaikan laporan; `2` berarti bukti tidak lengkap, termasuk rilis saat ini yang tidak dilaporkan atau riwayat/inventaris yang tidak tersedia; `1` berarti kegagalan perintah. JSON memisahkan `inventory`, `history`, dan `runningRelease` per stack. JSON `list` dan `show` yang lebih lama mempertahankan `deployedOn` demi kompatibilitas dan mengidentifikasi artinya dengan `deploymentEvidence: "audit-history"`.

Jika bukti peluncuran hilang atau instalasi mungkin telah berubah, gunakan **Inspect installed files** pada baris Deployment state milik stack, atau `--inspect-installed` di CLI. Ini adalah operasi baca-saja eksplisit yang tersedia bagi viewer; operasi ini tidak pernah berjalan selama polling status dan tidak pernah me-restart aplikasi. Node mengikat pembacaannya pada pengamatan owner yang baru mengenai proses, waktu mulai, dan titik masuk (*entry point*), lalu melakukan hash pada arsip yang tersimpan dan bootstrap saat ini. Controller mencocokkan SHA-256 arsip **dan jumlah byte** terhadap setiap manifes proyek yang cocok.

Hasilnya memisahkan rilis dasar yang tersimpan dari modifikasi yang terinstal. Bootstrap yang berubah atau build framework yang dilaporkan berbeda berstatus **dimodifikasi**. Artefak yang digunakan kembali dapat cocok dengan beberapa rilis: semua kandidat tetap terlihat sebagai ambigu. Bootstrap yang cocok hanyalah pemeriksaan instalasi parsial; berkas lain dan memori yang dimuat belum terbukti. Pengamatan disk tidak pernah membuat tanda terima peluncuran. Arsip yang hilang, backend node yang tidak didukung, stempel build yang tidak tersedia, kesalahan katalog, dan perubahan selama inspeksi tetap ditampilkan secara eksplisit, alih-alih menjadi kecocokan palsu. JSON menambahkan koleksi `installed` terpisah tanpa mengubah `runningRelease`; modifikasi, ambiguitas, atau inspeksi yang tidak lengkap juga keluar dengan kode `2`.

Inspeksi bersifat dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi, delapan arsip per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node. Subproses arsip memiliki batas waktu sepuluh detik dan output yang dibatasi; pekerjaan disk node memiliki batas waktu 45 detik. Sebuah stack menginspeksi maksimal 16 node dengan empat permintaan bersamaan dan melaporkan node mana pun yang dikecualikan oleh anggaran waktu. Instalasi yang lebih besar atau sumber yang hilang memerlukan investigasi integritas terpisah. Tidak ada jalur berkas (*file path*), variabel lingkungan, atau isi arsip yang diterima dari viewer.

Label netral **History: test** berarti deployment yang tercatat. **Git: publication recorded** berarti manifes mencatat hasil publikasi sumber yang positif. **Git: unpublished source** berarti manifes mencatat hasil negatif, termasuk sumber yang secara eksplisit lokal. **Git: unverified** berarti builder tidak dapat memastikan publikasi. Label-label ini mendeskripsikan bukti sumber, bukan eksekusi di localhost, status unggahan toko artefak (*artifact store*), atau ketersediaan server Git saat ini.

Build baru melakukan kueri ke branch dan tag origin yang dideklarasikan saat ini. Ref remote yang di-cache saja tidak dapat memastikan publikasi. Manifes lama mempertahankan pengamatan pelacakan remote yang lebih lemah yang dibuat oleh builder-nya; memperbarui Console tidak memperkuat atau menulis ulang tanda terima tersebut. Lakukan build ulang untuk mendapatkan pengamatan baru. Kebijakan stack `requireOnRemote` yang ada tetap mengevaluasi hasil yang tercatat agar pembaruan tidak membatalkan validitas rilis yang disematkan atau rollback secara diam-diam.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment menggabungkan namespace tersebut ke proyek/stack kanonik dan memilih catatan terbaru. Catatan yang bertentangan atau stempel waktu yang tidak valid tetap menjadi ketidakpastian eksplisit; tidak diperlukan pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk browser mengekspor `readReleaseDeploymentState`, `stackDeploymentHistory`, dan `readSourcePublication` untuk klien lain. Ini menyusun API stack dan audit yang ada tanpa memprovisikan, menjalankan, menghentikan, atau men-deploy apa pun.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` untuk menginstal atau memperbarui hook pnpm yang dikelola. Override `file:` dan `link:` relatif diselesaikan dari ruang kerja konsumen pada profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang dipublikasikan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket ruang kerja dan override arsip `file:` lokal. Bundel ini menanyakan override efektif kepada pnpm, memvalidasi nama paket setiap arsip, serta mencatat versi dan SHA-256-nya di `BUNDLE.json`. Tujuan menginstal byte yang sama tersebut. Arsip yang hilang atau arsip di luar ruang kerja sumbernya akan menggagalkan build alih-alih memilih paket yang dipublikasikan secara diam-diam. Salinan diverifikasi lagi sebelum bundel selesai; mengubah arsip selama pengemasan akan menggagalkan build. Isi arsip, konfigurasi resolusi, dan lockfile juga berpartisipasi dalam build cache aplikasi, termasuk penggantian pada versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama dengan konsumen transitif. Override versi registri juga dipertahankan. Biner khusus platform diinstal di tujuan; pohon `node_modules` macOS tidak pernah disalin ke Linux. Setelah memublikasikan dependensi ke npm, perbarui versi dan lockfile-nya, hapus override arsip lokalnya, dan verifikasi instalasi bersih sebelum deployment.

### Memverifikasi dependensi dari registri {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis dengan SHA-512 tersimpan milik penerbit. Unggahan yang diterima, tag distribusi, dan tarball yang dapat diunduh dapat menjadi terlihat pada waktu yang berbeda. Unduh berdasarkan nama paket dan versi persis dari cache baru untuk menguji indeks yang sama seperti instalasi. Jika pembacaan ini mengembalikan `ETARGET` setelah npm menerima unggahan, simpan tanda terima asli dan coba ulang pembacaan saat indeks registri diperbarui.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registri maupun tanda terima persiapan (Omnitron 0.4.45 menyematkan Xec `0.13.11` dan Kysera `0.10.8`). Setelah seluruh batch cocok, perbarui manifes dan lockfile secara bersamaan. Pertahankan pengecualian usia rilis minimum (*minimum-release-age*) agar hanya berlaku untuk versi paket yang persis dan terverifikasi. Jalankan dua build dari checkout bersih terpisah dengan executable Node, versi pnpm, dan target yang sama. Bandingkan runtime, arsip aplikasi, dan aset statis, lalu uji admisi arsip yang dihasilkan terhadap runtime target. Pendaftaran rilis aktif tetap merujuk ke digest aslinya.

### Mengikuti transfer remote {#following-a-remote-transfer}

Buka **Deployments** di ruang kerja proyek atau jalankan `omnitron --json stack progress <project> [stack]`. Setiap permulaan stack remote menetapkan satu ID operasi untuk provisi dan pengiriman di seluruh node-nya. Perluas **Transfer details** untuk menyalin ID tersebut, stempel waktu, atau rilis yang dipilih. Dua stack yang berbagi host dan nama aplikasi memiliki pengamatan terpisah. Laporan terbaru untuk setiap stack, node, dan aplikasi disimpan di memori controller. Controller versi sebelumnya mungkin menyuplai laporan tanpa identitas ruang kerja. Console menyimpannya di balik kontrol eksplisit. Gunakan **Audit** untuk permulaan yang tercatat dan **Releases** untuk bukti artefak mana yang dimuat oleh suatu proses.

## Memvalidasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron saudara (*sibling checkout*). Builder rilis mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang disematkan. Perkakas aplikasi dapat menggunakan validasi yang sama melalui titik masuk khusus Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Perencana menolak beberapa root sumber eksternal, target non-ruang-kerja, dan tata letak yang keluar dari direktori build terisolasi. Perkakas juga harus memeriksa bahwa tautan terinstal dan manifes paket ada. Dependensi yang dipublikasikan tidak memerlukan tata letak checkout saudara. Jangan ganti validasi ini dengan batas jumlah tautan yang diizinkan: menambahkan modul framework tidak mengubah apakah suatu tata letak dapat direproduksi.

## Verifikasi sistem yang di-deploy {#verify-the-deployed-system}

Atestasi mencatat hasil pengukuran probe terhadap sebuah rilis pada stack tertentu.
Keberhasilan build saja tidak membuktikan bahwa aplikasi yang di-deploy berjalan dengan baik.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` menyiapkan (stage) probe milik rilis tersebut di node stack terkait dan menjalankannya
di bawah lease deployment-nya. Proyek menyediakan implementasi probe-nya sendiri.
Daemon mencatat hasilnya serta asal-usul (provenance) sumber probe tersebut.

Sebagai gantinya, untuk mengirimkan hasil yang sudah dikumpulkan:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan satu mode input: `--on-node` atau `--from`. Daemon memeriksa kebaruan
(freshness) atestasi terhadap riwayat deployment. Kegagalan probe yang tercatat tetap
berstatus gagal; menyimpan hasilnya tidak mengubahnya menjadi gate yang lolos.

## Pindahkan rilis antar mesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` di konfigurasi daemon dan simpan kredensialnya
di vault. Perintah transfer menggunakan artifact store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Perintah pull memeriksa rilis yang diterima sebelum membuatnya tersedia secara lokal.
`--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek
ketika store ditemukan rusak; ini merupakan operasi perbaikan eksplisit.

### S3 privat pada node build {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder di berbagai mesin yang berbeda. Gunakan endpoint HTTPS-nya jika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang terikat ke loopback, konfigurasikan builder di host penyimpanan dengan endpoint lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama di konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket penerusan (forwarding) privat bagi setiap transfer. CLI, build job, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan penerusan lokal ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya ke tujuan tersebut. Biarkan sesi shell, penerusan agen, PTY, dan penerusan jarak jauh (remote forwarding) tetap dinonaktifkan. Kunci privat terenkripsi dapat menyebutkan entri vault di `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari (fingerprint) server SSH melalui registrasi node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi cakupan writer hanya pada objek proyeknya dan berikan reader akses secukupnya untuk mengambil rilis yang terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang dikonfigurasi. Inspeksi ini membaca konfigurasi. Pastikan pengiriman aktual dengan menerbitkan rilis yang sudah diperiksa, menariknya (pull) di host lain, dan membandingkan indeks SHA-256. Rute SSH yang tertutup akan membatalkan transfer. Mengulangi operasi akan memeriksa indeks S3. Endpoint loopback di mesin yang berbeda mengarah ke layanan yang terpisah kecuali rute dikonfigurasi. Tingkatkan (upgrade) semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk store bersama, terbitkan kredensial writer independen untuk setiap prefiks proyek dan kredensial hanya-baca (read-only) untuk konsumennya. Berikan izin conditional PUT dan GET kepada writer pada objek proyek mereka. Pertahankan identitas administratif di host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Reader harus gagal menulis, builder harus gagal menulis ke prefiks proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah pull di setiap host yang berpartisipasi serta setelah transfer yang terhenti.

Akun OpenSSH khusus penerusan (forwarding-only) dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan penerusan soket Unix dan penerusan balik (reverse forwarding), penerusan agen, X11, dan alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan pastikan kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan `sshd -T -C` yang berlaku serta uji tujuan yang diizinkan dan yang ditolak. Simpan kredensial SSH dan kredensial S3 di masing-masing vault node-nya.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan bersyarat (conditional writes). Image MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer palsu dalam kondisi yang didokumentasikan pada imbauan vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Imbauan keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Pertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, prune melaporkan apa yang akan dihapus. Melalui RPC (`OmnitronRelease.prune`)
dan di Console **Releases → Prune**, penghapusan memerlukan digest `review` heksadesimal 64 karakter
yang dikembalikan oleh pratinjau (`apply: true` versi lama ditolak) dan mendukung
cakupan per proyek. Pemangkasan (pruning) yang diterapkan melindungi rilis yang disebutkan dalam catatan
deployment terbaru dan pilihan stack aktif (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, serta bukti worker
atau consumer). Jika riwayat tersebut tidak tersedia
atau rilis yang tercatat tidak memiliki identitas, pemangkasan terapan normal akan menolak operasi. Perlindungan
ini tidak mengatestasi identitas proses saat ini; pertahankan artefak pemulihan secara eksplisit
dan selidiki deployment di luar jalur (out-of-band) sebelum menghapus.

Mempertahankan artefak hanyalah satu bagian dari pemulihan. Aplikasi sebelumnya
harus tetap kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

## Integrasi alat proyek {#project-tool-integration}

Probe khusus aplikasi dan alat akun merupakan bagian dari repositori
aplikasi. Omnitron menyediakan transport node, koordinasi deployment, dan
alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace
berasal dari nama proyek yang terdaftar, diubah menjadi huruf kapital dengan tanda baca diganti
garis bawah. Nilai-nilainya menggunakan prefiks kontainer aktual milik stack. Oleh karena itu, proyek
bernama `sample` menerima `SAMPLE_PG_CONTAINER`, meskipun
kontainernya menggunakan prefiks kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi sarana uji integrasi
tanpa menjadikan identitasnya bagian dari kerangka kerja.

Alat TypeScript sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini adalah titik masuk server/CLI: jauhkan dari bundel peramban dan biarkan
daemon menyimpan kredensial transport di dalam vault-nya. Pipeline CLI dan Console
reguler tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah men-stage build. Untuk mengetahui apakah
Pipeline tersebut juga mengaktifkan aplikasi yang dimaksud, periksa target yang tersimpan dan
tanda terima eksekusi secara terpisah. Helper di
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat tanpa percobaan ulang atau dependensi. Target mengikat proyek, stack, ID node, commit operator, revisi, dan digest artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang sudah ditinjau? | `matchesDeploymentRequest` membandingkan ID run dan Pipeline, revisi definisi yang diharapkan, target, dan digest tinjauan opsional. Run berparameter tidak dapat memenuhi syarat. |
| Apakah ini melaporkan aktivasi? | `deploymentConfirmed` mensyaratkan keberhasilan untuk run dan satu langkah Xec tersebut, kode keluar nol, serta baris JSON akhir yang hanya berisi `status: "confirmed"` dan `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan (discovery) bercakupan.
Fungsi ini menolak baris yang tidak terkait dari pengontrol lama yang mengabaikan cakupan.
Rute yang tersimpan tidak memberikan otoritas apa pun. Untuk status proses saat ini, ikuti
[rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Bangun commit proyek dan runtime yang disematkan (pinned) |
| `omnitron release list` | Daftar artefak pengontrol dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Amati penempatan stack, status proses, dan riwayat deployment terpisah |
| `omnitron release show <id>` | Periksa commit, gate, dan artefak |
| `omnitron release attest <id>` | Catat hasil probe untuk suatu stack |
| `omnitron release push <id>` | Unggah ke artifact store yang dikonfigurasi |
| `omnitron release pull <id>` | Ambil dan verifikasi rilis yang tersimpan |
| `omnitron release prune` | Pratinjau atau terapkan retensi |

Gunakan `--help` pada perintah untuk melihat rangkaian opsi lengkapnya.

## Menyiapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi oleh versi paket dan digest artefak. Menginstal ulang suatu versi paket tidak menghapus direktori yang sedang berjalan saat ini. Transfer, validasi arsip, atau pemeriksaan target yang gagal akan membiarkan file aplikasi yang ada tetap di tempatnya. Rilis yang diperiksa tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan warisan yang eksplisit memiliki pemeriksaan instalasi dan engine terpisah; jalur tersebut bukan cadangan untuk rilis terperiksa yang ditolak.

Tanda terima instalasi mencatat SDK aplikasi dan payload yang tidak berubah, identitas produsen dan konsumen, target eksekusi persis, serta pengikatan pemilik fisik. Penggunaan ulang tanda terima milik pemilik lain ditolak meskipun byte SDK-nya cocok. Tahap persiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lolos pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat secara diam-diam mengubahnya menjadi aplikasi pengembangan.

Untuk setiap node, semua artefak yang dipilih harus berhasil diinstal dan dimigrasikan sebelum memublikasikan definisi boot baru. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi sebelumnya yang berhasil mungkin sudah di-commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel ke belakang dan cadangan basis data yang terverifikasi.

Publikasi mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis kontrak peningkatan host eksplisit sambil tetap mempertahankan hook-nya, dan menulis file boot privat melalui penggantian file atomik. Snapshot registrasi privat pada node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan publikasi/registrasi. Publikasi multi-file dapat terinterupsi; preflight peningkatan host menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi itu sendiri tidak membuktikan bahwa proses yang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Build mendahului checkout yang sedang berjalan {#published-source}

Misalkan checkout terdaftar yang bersih perlu tetap berada di revisi A sementara branch yang dipublikasikan sudah siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, tempatkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek tersebut menerima tepat tiga field.

| Field | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Branch yang di-checkout, ref branch lokalnya, dan HEAD harus sesuai. |
| `commit` | SHA lengkap dari B, commit berbeda yang merupakan turunan dari A. Ref pelacakan-remote lokal dan branch yang diumumkan oleh remote harus sama-sama menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Penerbit membangun snapshot bersih dari ref pelacakan yang terverifikasi, membiarkan checkout terdaftar dan dependensinya tetap di tempat. Perubahan pada salah satu revisi atau remote sebelum pengiriman akan memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan branch di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang dikirim telah dijalankan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti branch lokal. Untuk serah terima backend, verifikasi secara terpisah semua
[tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Pengujian selektif, build penerbit, dan bundel offline {#selective-tests-and-issuer-builds}

- **Pratinjau dan eksekusi pengujian selektif:** pratinjau gerbang pengujian mana yang akan dijalankan oleh build pada revisi yang disematkan sebelum memulainya:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (meneruskan `--test-scope <digest>` yang dikembalikan akan mengikat build ke pilihan persis tersebut; perhatikan bahwa klon dangkal tanpa riwayat `--test-base` tidak dapat membuktikan himpunan terdampak). Proyek yang mengimplementasikan gerbang selektif mengekspos
  `scripts/gates.mjs --only=...`. Stack yang mengimpor artefak produsen juga dapat menerapkan `release.requiredProducerGates` di `StackReleaseRequirements`.
- **Build penerbit dan bundel registri offline:** delegasikan pembangunan rilis ke
  node penerbit terdaftar dengan `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (atau periksa rencana build dengan `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Untuk build penerbit Linux x64 tanpa akses registri langsung, sediakan cermin offline yang terverifikasi melalui `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifikasi subpohon web offline dan `sourceStamp` native:**
  `inspectReleaseArtifact` memverifikasi baik `subtree: { directory, manifestSha256, artifactSha256 }`
  untuk build web statis maupun `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) untuk artefak native.
- **Adopsi SDK yang di-vendor dan persiapan rollback:** vendor revisi Omnitron yang bersih
  dengan `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  dan adopsi melalui `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Sebelum mengalihkan stack konsumen ke rilis SDK registri baru, siapkan
  snapshot rollback-nya dengan `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Pool aset statis imutabel {#immutable-static-asset-pools}

Untuk mencegah `ChunkLoadError` saat pengguna membiarkan tab tetap terbuka lintas deployment frontend, pertahankan aset ber-hash sebelumnya di pool aset imutabel host pada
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

Setiap permintaan mendeklarasikan pemilik `(project, stack, app)` dan manifes SHA-256 direktori lengkap. Publikasi menolak tabrakan URL dengan byte yang berbeda, mencatat manifes tertunda yang tahan lama untuk pemulihan dari crash, dan menyajikan respons `404` asli dengan `Cache-Control: no-store` untuk aset yang tidak ada (tidak pernah berupa fallback HTML SPA). Skrip deployment sisi server dapat menggunakan `RemoteDeployer.carryPreviousBuildForward`
(terlingkup pemilik), `immutableAssetsRoot(owner)`, `publishLocalAssets`, dan
`verifyLocalAssets` (`LocalAssetProof`) dari
`@omnitron-dev/omnitron/operations`.

### Menyiapkan gateway sementara situs lama melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta penyiapan selama pengiriman Files **pertama**.
Dari checkout pengendali yang sudah dibangun dengan kebijakan aplikasi yang telah ditinjau, berhenti di tahap persiapan untuk memeriksa hasilnya sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Tahap persiapan memverifikasi pohon kandidat sementara situs asli tetap aktif.
Persiapan yang sudah ada mempertahankan input aslinya. Saat aktivasi, transisi
`preserve` memeriksa infrastruktur yang sedang berjalan serta pohon sumber dan target yang telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang sudah ada, kedua peer harus mendukung
`--stage-gateway-lua`. Sertakan opsi tersebut bersama `--stage-direct-gateway` pada persiapan pertama. Hanya satu file reguler `lua/<name>.lua` dengan mode `0644` yang boleh berubah di pohon yang di-mount. Direktori tersebut harus tetap di-mount secara read-only di dalam kontainer gateway yang sama.

Selama penghentian yang dipertahankan, penerima memverifikasi byte yang di-mount, menguji konfigurasi, dan mengizinkan satu pemuatan ulang setelah validasi. Penerima harus mengamati worker pengganti yang stabil di bawah master yang sama. Pembatasan pemeliharaan gateway menggunakan compare-and-set Lua Redis pada kunci deploy dan notice, dan baik peningkatan host maupun peluncuran aplikasi memverifikasi `/` dan `/api/main/health` (memerlukan JSON `status: "online"` dan menolak fallback HTML SPA) di bawah satu generasi gateway dan token probe. Pengiriman peluncuran aplikasi menggunakan `OmnitronProject.dispatchReviewedRelease` (mengikat penghitung percobaan pengendali sekali pakai sehingga pengiriman yang terinterupsi dapat dilanjutkan sekali dengan aman, memerlukan 3 pengamatan sehat baru yang berjarak setidaknya 5 detik serta memverifikasi `builder.sdk` dan handle pool worker); deployment Linux tanpa pengawasan juga dapat dijalankan melalui `pnpm exec xec update deploy <policy>`. Jika balasan hilang atau worker menyimpang, pertahankan kedua build, catatan penghentian, dan jurnal penerima. Rekonsiliasi operasi sebelum melakukan tindakan lain. Jangan ulangi pemuatan ulang.

Jika unggahan gateway langsung ditolak sebelum publikasi, CLI penerima keluar
dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa mengubah
selektor langsung atau aplikasi yang sedang berjalan. Baik pengendali maupun CLI penerima
dapat meninjau satu percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hilangkan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec memulihkan input penyiapan asli dari jurnal persiapan. Peninjauan memverifikasi permintaan asli, kedua pohon aplikasi yang terinstal pada penerima, selektor langsung, dan bukti penolakan (protokol 1 memeriksa satu unggahan tertolak yang belum tersentuh yang cocok dengan ukuran arsip dan SHA-256; protokol 2 memverifikasi segel penolakan bertipe). Percobaan ulang hanya menyiapkan pohon statis tanpa menginstal ulang aplikasi, mengalihkan selektor, atau memuat ulang gateway.

Untuk stack pohon kerja lokal dengan kontainer yang dipertahankan, lihat
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) guna meninjau dan
membuktikan satu perubahan `lua/*.lua` lokal terhadap commit Git dan file ter-mount langsung.
Setelah cold boot pada stack lokal yang dinonaktifkan tanpa monitor infrastruktur aktif, tinjau terlebih dahulu kontainer yang dipertahankan dengan
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (yang menandai `coldGateway: true` dan memerlukan `--review <digest>` eksplisit untuk mencatat `retainedGatewaySha256`), lalu jalankan
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Mengonfirmasi cold gateway membuat aplikasi tetap berhenti (`savedStart: null`,
`launch: "separate-review-required"`) dan tidak mengizinkan peluncuran, pembaruan SDK, pencadangan, atau migrasi basis data.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik imutabel.
Pilih satu ID node atau `--local` dan berikan `--request` beserta pemilik dan
inventaris sumber yang disematkan. Tanda terima melaporkan file yang ditambahkan dan digunakan ulang.
Hal ini dapat menjaga chunk ber-hash lama tetap tersedia bagi browser di seluruh pergantian.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun layanan terdaftar dengan deskriptor arsip `0600` privat (`O_CREAT|O_EXCL|O_NOFOLLOW`, batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum publikasi:
`omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terinstal dan
bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan
direktori kunci privat, `omnitron fleet receive-static` melakukan streaming dan memvalidasi
arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan
secara read-only, `omnitron fleet select-static` memeriksa atau mengalihkan selektor langsung,
dan `omnitron fleet gateway-operation` menangani publikasi yang disetujui. Jalankan alur kerja deployment yang telah ditinjau alih-alih memanggil worker ini secara manual. Lihat
[panduan peningkatan host](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md).

Untuk migrasi PostgreSQL aditif yang memerlukan penyiapan rilis pengembalian ber-SDK sama yang kompatibel (`xec recovery-handlers`), memverifikasi program migrasi registri historis (`reviewRegistryCliRelease`), dan mengoordinasikan pemilik data PostgreSQL yang terdaftar (`xec migrate-release`), lihat
[Migrasi PostgreSQL aditif yang telah ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

### Memverifikasi pengaktifan daemon berikutnya {#verify-daemon-startup}

Sebelum peningkatan daemon terkontrol, Omnitron membandingkan inventaris yang sedang melayani dengan konfigurasi yang akan dimuat oleh daemon baru dari disk. Aplikasi yang hilang atau jalur rilis yang usang akan menggagalkan preflight sebelum menghentikan daemon. File eksekusi Node aktual dari daemon yang di-fork diambil dan digunakan ulang untuk mulai ulang terkontrol, tanpa mengubah tautan Node global host. Peningkatan systemd mempertahankan pengikatan runtime unit yang diambil. Pemeriksaan kesehatan spesifik aplikasi harus lolos setelah pemulihan.

Node baru tanpa runtime secara default menggunakan Node 22.23.4. Runtime yang ada tidak diganti secara global oleh deployment. Periksa kompatibilitas engine aplikasi dan gunakan konfigurasi runtime atau supervisor dengan cakupan eksplisit saat meningkatkan host yang menjalankan perangkat lunak lain.
