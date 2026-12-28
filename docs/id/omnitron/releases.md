---
id: "id/omnitron/releases"
slug: "/id/docs/omnitron/releases"
title: "Rilis dan verifikasi"
description: "Bangun dari commit proyek dan runtime yang disematkan, verifikasi artefak, lakukan atestasi pada stack, dan pertahankan jalur pemulihan."
locale: "id"
canonicalId: "omnitron/releases"
canonicalSha256: "a23cd19decdfe9c2"
---

# Rilis dan verifikasi {#releases-and-verification}

`omnitron release` memisahkan proses pembangunan artefak dari deployment-nya. Sebuah rilis
mencatat **commit proyek** dan **commit Omnitron** yang digunakan untuk membangun
aplikasi-aplikasinya. Build berjalan di clone yang bersih dan menyimpan gate, artefak,
serta manifesnya.

## Pengembangan SDK lokal dan deployment registry {#local-sdk-development-and-registry-deployments}

[Konfigurasikan registry](../getting-started/package-registry.md#project) untuk workspace Anda. Berikan reader terpisah kepada build runner. Verifikasi bahwa versi yang disematkan tersedia sebelum membuat rilis.

Commit versi platform yang tepat di katalog pnpm Anda beserta lockfile registry
yang dihasilkan. Dengan checkout framework lokal, `omnitron sdk init` menyiapkan sebuah
hook pnpm kecil untuk repositori konsumen. Commit hook tersebut beserta lockfile yang telah diperbarui.
Hentikan aplikasi working-tree sebelum mengalihkan dependensi terpasangnya.
Dari workspace konsumen:

```sh
omnitron sdk dev /work/framework --stack dev
```

Perintah ini membangun paket yang dipilih dan memverifikasi resolusi fisiknya
di seluruh importer workspace. Profil privat di bawah `.omnitron/dev-sdk` menyediakan
override lokal dan lockfile pnpm untuk instalasi normal, perintah pengujian, dan IDE.
Biarkan perintah tetap berjalan saat mengedit platform. Perintah ini memantau perubahan sumber,
menunggu build yang berhasil, lalu me-refresh aplikasi online terdampak yang
kebijakan watch-nya diaktifkan di stack lokal bernama tersebut. Frontend Vite dapat menyajikan
modul hasil build dari paket yang dipilih melalui jalur HMR normalnya. Hilangkan `--stack`
untuk menangani reload aplikasi sendiri. Gunakan `--no-watch` untuk menginstal profil
secara terpisah. Lanjutkan dengan `omnitron sdk dev --stack dev`. Pilihan yang tersimpan tetap bertahan,
tetapi watcher adalah proses foreground: proses ini berhenti ketika perintah tersebut keluar.

Mengubah pilihan terlebih dahulu akan mempertahankan instalasi dependensi dan
output build saat ini di `OMNITRON_DEV_CACHE`. Salinan pemulihan ini terpisah dari
cadangan basis data aplikasi: ini memungkinkan `sdk recover` memulihkan byte SDK
sebelumnya yang persis sama tanpa rebuild atau resolusi dependensi ulang. Letakkan
cache di volume pengembangan dengan ruang yang cukup untuk byte yang dipertahankan sesuai laporan.
Rebuild satu kali secara eksplisit atau start yang ditinjau juga mempertahankan salinan pemulihan
ketika pilihan sudah aktif. Cache hit Turbo tetap dapat menggantikan file
di direktori output.

Mulai Omnitron 0.4.13, setiap baris progres SDK menamai fase berikutnya dan
memberikan durasi fase yang telah selesai beserta total waktu berlalu.
Inventarisasi mengukur file yang dipilih. Retensi menyalinnya dan memeriksa
salinan tersebut. Verifikasi memeriksa ulang file asli dan menyimpan bukti pemulihan.
Jumlah MiB yang dilaporkan mencakup dependensi dan output yang dihasilkan.

Pembacaan file, pemeriksaan input, dan penyalinan independen berjalan dengan konkurensi terbatas.
Bukti mencatat konten, mode, dan symbolic link dalam urutan deterministik.
Jika penyalinan gagal, semua penulis aktif selesai terlebih dahulu sebelum direktori staging privat
dihapus. Pemulihan menolak pengeditan asing
atau penulisan yang terputus yang kepemilikannya tidak dapat dipastikan. Hentikan konsumen sumber
sebelum pemulihan; timeout bukanlah bukti bahwa penulis lama telah berhenti.

Untuk stack working-tree yang sengaja dihentikan, pastikan terlebih dahulu bahwa penghentian terakhirnya
mempertahankan infrastruktur. Dapatkan tinjauan start baru pada status terhenti
tersebut, lalu berikan digest-nya ke watcher SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher membangun SDK dan meminta satu kali start untuk penghentian tersebut. Generasi aplikasi
pertama yang terkonfirmasi menetapkan tanda terima SDK. Jika balasan
hilang, periksa status yang dilaporkan sebelum mencoba lagi. Aplikasi yang mengelola
HMR-nya sendiri (`watch: false`) dilaporkan secara terpisah. Tambahkan `--no-watch` untuk
satu kali start yang ditinjau.

`omnitron --json sdk status` melaporkan origin aktif dan jumlah impor terverifikasi.
Tambahkan `--stack dev` untuk memeriksa tanda terima yang ada terhadap generasi
pemilik saat ini.
Setelah menghentikan aplikasi yang menggunakan dev SDK, pilih perintah yang sesuai dengan distribusi di lockfile proyek.

| Distribusi proyek | Kembali dari pengembangan | Verifikasi |
| --- | --- | --- |
| Paket npm | `omnitron sdk registry` | Versi terpasang dan SHA-512 cocok dengan lockfile registry yang dibekukan. |
| Arsip SDK yang di-commit | `omnitron sdk vendored` | Blob Git arsip, hash lockfile, file paket terpasang, dan dependensi framework transitif cocok. |

Atur `omnitron.release.frameworkInput` di manifes paket root ke `"registry"` atau `"vendored"` untuk mewajibkan input tersebut bagi release build. Untuk rilis vendored, berikan revisi framework lengkap dengan `--omni-commit` dan repositori sumber untuk reproduksi. Builder memeriksa arsip sebelum menginstal proyek. Gunakan `omnitron sdk recover` jika pengalihan distribusi terputus.

## Membangun ulang artefak {#rebuilding-an-artifact}

Build yang ditargetkan me-resolve nama stack yang sama dengan daemon. Build membaca
`omnitron.stacks.json` dari direktori terdaftar di checkout bersih,
lalu menerapkan deklarasi dari file ekosistem dengan prioritas lebih tinggi saat terjadi
tabrakan nama. Pemilihan artefak, program migrasi basis data, dan file statis gateway
menggunakan peta hasil resolve tersebut. File stack yang tidak valid menghentikan build.

Daftarkan direktori yang berisi konfigurasi ekosistem. Builder
meng-clone seluruh repositori pada commit yang dipilih dan membaca konfigurasi ini
dari jalur terdaftarnya. Dimulai dari sana, builder mencari `pnpm-lock.yaml`
terdekat yang di-commit hingga ke root repositori. Direktori lockfile tersebut memiliki
instalasi dependensi, build workspace, dan gate. Konfigurasi bersarang dapat
berbagi lockfile monorepo. Manifes mencatat jalur relatifnya di
`project.directory`.

Deklarasikan `@omnitron-dev/titan` sebagai dependensi runtime dari setiap aplikasi
bootstrap. Selama pengemasan, builder me-resolve entry point publiknya
di dalam grafik aplikasi yang terpasang. Dependensi Titan yang hanya disediakan oleh
workspace induk akan gagal pada pemeriksaan ini sebelum arsip ditulis.

Bangun dari commit proyek dan framework yang bersih dengan lockfile yang di-check-in serta
package manager yang disematkan. Timestamp build di paket framework bersih adalah
waktu commit; catatan rilis mencatat kapan build benar-benar berjalan. Ekspor sumber
tanpa metadata Git dapat menyediakan `SOURCE_DATE_EPOCH` dalam satuan detik Unix bulat
untuk cap build. CI membandingkan SHA-256 dari dua arsip yang dikompilasi dan dikemas
secara independen serta memverifikasi bahwa perubahan isi file atau izin eksekusi
mengubah hash tersebut.

Hash arsip yang sama mengidentifikasi byte yang dikirimkan. Hash tersebut tidak dengan sendirinya mengidentifikasi
proses yang berjalan, atau membuktikan bahwa dependensi native yang dibangun untuk macOS akan berjalan di
Linux. Gunakan tanda terima peluncuran dan runtime tujuan saat memeriksa sebuah stack.

### Memilih penyimpanan build {#choose-build-storage}

Builder native, katalog rilis, inspeksi artefak, dan pemangkasan menggunakan
`OMNITRON_RELEASES_DIR` yang sama. Tanpanya, rilis berada di
`$OMNITRON_HOME/releases` (default: `~/.omnitron/releases`). Atur variabel ini di
environment controller maupun CLI untuk menempatkan checkout sumber,
dependensi build terpasang, log, dan artefak pada disk khusus.

Buat direktori pada disk build yang sudah terpasang terlebih dahulu. Contohnya:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Direktori rilis harus bersifat absolut dan sudah ada. Disk yang tidak tersedia
menggagalkan operasi; Omnitron tidak membuat jalur mount pengganti atau melakukan fallback
ke disk sistem. Output build sementara menggunakan direktori privat unik
di bawah root sementara OS (`TMPDIR` di macOS/Linux, `TEMP`/`TMP` di Windows).
Setiap proses anak menerima direktori privat tersebut; penyelesaian normal, kegagalan, dan
pembatalan akan menghapusnya. Penghentian paksa proses build dapat meninggalkan
data sementara. Jaga agar root sementara tetap pendek saat pengujian membuat soket
Unix. `--keep-source` mempertahankan checkout sumber, tetapi bukan file sementara.

Pemilihan penyimpanan menjadi milik host. Override environment per-build tidak dapat
mengubah jalur ini. Mengubah direktori tidak memigrasikan katalog yang sudah ada:
pertahankan artefak dan pendaftarannya, dan koordinasikan setiap relokasi dengan
build dan deployment yang aktif. Controller yang sedang berjalan harus menerima pengaturan
yang sama melalui aktivasi normal yang ditinjau.

### Mengkualifikasi salinan kerja terpisah {#qualify-a-separate-working-copy}

Instal dependensi di setiap checkout menggunakan target Node dan versi pnpm
yang disematkan oleh proyek. Pertahankan `verifyDepsBeforeRun: error`. Symlink ke seluruh
`node_modules` milik checkout lain juga menggunakan kembali status dan tautan workspace checkout
tersebut; kecocokan lockfile saja tidak menjadikannya instalasi checkout ini.
Sebagai gantinya, bagikan [content-addressable store](https://pnpm.io/symlinked-node-modules-structure) milik
package manager. Pada checkout baru, jalankan pemeriksaan proyek yang dideklarasikan secara normal:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Gunakan `--offline` untuk instalasi saat store sudah berisi setiap paket
yang diperlukan. Paket yang hilang merupakan prasyarat yang gagal. Pertahankan lockfile, pemeriksaan
integritas arsip, dan skrip build yang diizinkan tetap utuh. Menjalankan biner pengujian
yang mendasarinya secara langsung dapat membantu mendiagnosis kegagalan, tetapi tidak membuktikan bahwa
entry point package-manager normal telah lolos. Dependensi native harus cocok dengan
Node, sistem operasi, dan arsitektur yang dipilih.

Pemeriksaan working-copy mencakup file yang ada selama proses tersebut berjalan. Untuk rilis,
commit sumber yang dimaksud dan gunakan builder yang ada. Builder membuat clone baru,
menginstal dari lockfile yang dibekukan, dan mencatat gate serta artefak yang dideklarasikan.
Untuk arsip framework vendored, berikan revisi sumber lengkapnya dan repositori lokal
yang memuatnya; builder mereproduksi dan memverifikasi byte-nya.
Reproduksi mengeksekusi `pnpm run build` yang dideklarasikan framework, termasuk setiap
langkah pembuatan/deklarasi tambahan, dengan pembacaan cache Turbo dinonaktifkan. Langkah ini tidak
menggantikannya dengan daftar tugas parsial. Hasilnya harus cocok dengan SHA-512 setiap arsip
yang di-commit sebelum instalasi aplikasi atau gate dijalankan.
Repositori Git lokal merupakan sumber yang didukung dan tidak memerlukan push.

Build paket SDK saat ini me-resolve compiler dari lockfile workspace. Untuk
SDK historis, simpan alat build yang diperlukan oleh revisi tersebut di `PATH` milik
builder terisolasi. Jika skrip build-nya memanggil `npx`, sertakan CLI npm yang dibundel
bersama distribusi Node.js yang disematkan. Jalankan build paket yang dideklarasikan di
image yang sama, dengan `PATH` dan kebijakan jaringan yang sama, sebelum mengkualifikasi rilis
penuh. Tanda terima untuk build penuh mengidentifikasi artefak yang dihasilkan.

Direktori controller terisolasi menjaga agar pendaftaran kualifikasi dan output terpisah
dari registry controller yang sedang berjalan. Buat direktori baru untuk percobaan tersebut,
biarkan daemon-nya dalam keadaan berhenti, dan gunakan direktori yang sama untuk kedua perintah:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Daftarkan direktori yang berisi `omnitron.config.ts`, yang dapat berada di dalam
monorepo secara bersarang. Deklarasikan gate melalui `omnitron.release.gates` di `package.json` milik
workspace atau `scripts/gates.mjs` yang sudah ada, jangan keduanya. Tanpa keduanya,
manifes mencatat `not-run`; artefak bukanlah bukti bahwa pengujian lolos.
`OMNITRON_HOME` mengisolasi status controller, bukan basis data pengujian, port aplikasi,
atau layanan eksternal. Konfigurasikan hal-hal tersebut secara terpisah untuk pemeriksaan proyek.

### Pertahankan semantik resolusi pengelola paket {#keep-package-manager-resolution-semantics}

Rilis yang telah diperiksa mempertahankan graf dependensi produksi yang diinstal dari lockfile bekunya. Penggunaan ulang build melakukan hashing terhadap aturan override pnpm yang berlaku, urutannya, serta isi arsip override lokal. File berkualifikasi versi, alias, pemilih khusus induk, dan penghapusan dependensi pun ikut serta dalam identitas build yang sama tanpa dikonversi ke aturan pengelola paket lain. Mengubah byte arsip pada jalur yang sama akan membatalkan penggunaan ulang; checkout yang identik di jalur sementara lain tidak membatalkannya. Arsip override lokal harus tetap berada di dalam ruang kerja yang dipilih dan mempertahankan byte terverifikasinya.

Bundel sumber yang dapat diinstal melalui npm merupakan output yang berbeda. Bentuk override yang didukungnya lebih sempit. Secara khusus, `parent>child` milik pnpm menargetkan turunan langsung, sedangkan override bersarang npm juga memengaruhi turunan yang lebih dalam. Omnitron menolak konversi yang tidak didukung daripada memperluas efeknya. Arsip lokal berkualifikasi versi juga memerlukan jalur rilis yang telah diperiksa:

```bash
omnitron release build <project>
```

Perintah ini memaketkan graf terinstal yang telah terverifikasi untuk target yang dipilih. Hal ini tidak melonggarkan pemeriksaan penerimaan sumber, lockfile, arsip, maupun runtime. Lihat [semantik override pnpm](https://pnpm.io/settings/dependency-resolution#overrides) dan [semantik override bundel npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bawaan.

### Pisahkan identitas repositori dari kredensial {#keep-repository-identity-separate-from-credentials}

Alamat repositori menjadi asal-usul build publik di CLI, Console, dan manifes yang diekspor. Gunakan pembantu kredensial Git atau agen SSH untuk autentikasi. Build rilis menolak URL remote yang berisi informasi pengguna HTTP, kata sandi, parameter kueri, atau fragmen sebelum melakukan kloning atau mencatat alamat tersebut. Nama pengguna SSH biasa dan jalur repositori lokal tetap didukung.

Manifes yang sudah ada tetapi tidak aman atau berformat salah dilaporkan sebagai **invalid manifest**, disertai alasan penolakan yang aman; manifes tersebut tidak ditampilkan sebagai build yang belum selesai. Katalog menahan metadata mentahnya, termasuk manifes produsen yang disematkan. Pemeriksaan penerimaan memverifikasi identitas yang sama tanpa mengubah byte yang disematkan. Pulihkan manifes asli yang terverifikasi atau buat rilis baru dengan remote tanpa kredensial; mengedit manifes yang dipilih akan membatalkan digest-nya.

### Operasi proyek independen {#independent-project-operations}

Tim proyek dapat mengirimkan build controller dari CLI atau **Releases → Build** di Console. Keduanya mengirim ke layanan Netron yang sama. ID pekerjaan yang dikembalikan mengidentifikasi pekerjaan tersebut di seluruh klien. Menutup klien akan membiarkan pekerjaan tetap berjalan di bawah pengawasan controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Jalankan `omnitron --json release preflight` untuk memeriksa alat yang terinstal, slot build, dan dukungan publikasi. Dialog build di Console membaca kapabilitas yang sama dan tetap menghormati controller versi lama yang hanya memiliki satu builder eksklusif. Proyek yang berbeda dapat melakukan build secara bersamaan. Pengiriman duplikat ditolak dengan menyertakan ID pekerjaan yang sudah ada. Gunakan ID tersebut untuk memantau atau membatalkan pekerjaan. Secara default, controller memulai hingga dua build sekaligus, atau satu pada builder ber-CPU tunggal. Atur `releaseBuildConcurrency` di konfigurasi instans agar sesuai dengan kapasitas CPU, memori, disk, dan layanan pengujian. Proyek berikutnya menunggu sesuai urutan pengiriman. Membatalkan pekerjaan dalam antrean akan menghapusnya sebelum instalasi atau eksekusi. Setiap pekerjaan yang berjalan memiliki direktori sumber, log, grup proses, dan sinyal pembatalannya sendiri.

Pekerjaan yang sedang mengantre dan berjalan muncul di tampilan **Releases** proyek. Ruang kerja global menampilkan pekerjaan aktif di seluruh proyek. Operator dapat membatalkan suatu pekerjaan. Viewer dapat memeriksa progresnya. Override lingkungan memerlukan akses administrator. Riwayat pekerjaan menyimpan nama variabel lingkungan dan menghilangkan nilainya. Setelah controller dimulai ulang, manifes akhir akan memulihkan hasilnya. Pekerjaan yang tidak selesai diidentifikasi sebagai terhenti dan tersedia untuk diperiksa. Gunakan pengiriman baru untuk mencobanya lagi.

#### Deploy rilis yang memenuhi syarat {#deploy-a-qualified-release}

Lakukan build pada mesin yang sesuai dengan target eksekusi, termasuk executable Node, ABI, dan libc. Titik masuk foreground `release build` mendukung builder CI terisolasi tanpa controller yang aktif. Penyimpanan rilis bersama yang kompatibel dengan S3 dan telah dikonfigurasi membawa rilis yang memenuhi syarat antara builder dan controller. Indeks dipublikasikan setelah semua byte tiba. Writer saat ini mengalamatkan setiap payload berdasarkan SHA-256 dan melakukan commit indeks format 2 menggunakan S3 PUT bersyarat. Publisher bersamaan dengan build berbeda di bawah ID yang sama tidak dapat menimpa payload yang menang. Pengukuran bersamaan atas build yang sama digabungkan terhadap indeks saat ini. Reader memverifikasi setiap payload dan manifes sebelum menginstal rilis.

Tingkatkan versi controller yang memublikasikan atau menarik dari penyimpanan bersama sebelum mengaktifkan penulisan format 2. Reader saat ini juga menerima format 1. Indeks lawas yang tidak diubah tetap dalam format 1. Memperbarui isinya atau menjalankan perbaikan akan memublikasikan snapshot format 2 yang terverifikasi. Aplikasi yang sudah terinstal menggunakan pilihan lokalnya. Endpoint S3 harus mendukung PUT bersyarat dan ETag yang kuat.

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

**Releases → Build a release** menawarkan opsi **Publish verified build to shared store** saat controller mengumumkan tujuan yang telah dikonfigurasi. Kedua klien mengirimkan pekerjaan yang sama. Publikasi dimulai setelah semua gerbang lolos dan artefak yang diminta selesai di-build. Tanda terima akhir mencakup SHA-256 indeks. Jika controller kehilangan balasan, periksa pekerjaan tersebut dan gunakan `release push <id>` untuk merekonsiliasi build yang telah selesai. Builder terisolasi tetap dapat menjalankan build foreground dan memublikasikan direktorinya yang telah diperiksa dengan `release push` dari mesin yang terkonfigurasi.

**Releases → Deploy** dan dialog rilis stack menerima pilihan katalog atau ID rilis yang tepat. Pemeriksaan awal bersifat hanya-baca. **Fetch and verify** mentransfer rilis yang hilang ke dalam katalog controller dan mengulangi pemeriksaan penerimaan target. Tahap persiapan juga menyiapkan arsip terinstal untuk stack lokal. Operator pada stack yang berbeda yang meminta rilis yang sama yang belum tersedia akan berbagi pengunduhan. Direktori lokal yang tidak lengkap tetap dibiarkan utuh untuk investigasi. Perintah eksplisit `stack start --release` dapat mengambil langsung dari penyimpanan yang dikonfigurasi. Pemulihan otomatis menggunakan pilihan yang sudah terinstal.

Selama proses start, CLI interaktif dan Console menampilkan perubahan observasi node dan aplikasi untuk proyek, stack, dan rilis yang dipilih. Dialog dapat membuka stack sementara eksekusi terus berjalan. Transfer yang selesai atau feed progres yang tidak tersedia tidak menandakan proses start telah tuntas. Setelah deployment, periksa tanda terima peluncuran dan kesiapan aplikasi. Rollback menggunakan rilis terverifikasi sebelumnya melalui operasi penerimaan dan start yang sama. Periksa kompatibilitas basis data dan simpan titik pemulihan khusus stack ketika migrasi mengubah data yang tersimpan.

Slot build dan lease deployment melindungi sumber daya yang berbeda. Pada node yang terpisah, proyek melakukan deployment secara independen. Deployment imutabel menunggu hingga lima menit untuk writer yang teridentifikasi pada node bersama. Atur `settings.deploymentLeaseWaitSeconds` dari 0 hingga 1800 dalam deklarasi stack. Nilai nol langsung melaporkan kontensi. `stack progress` dan tampilan deployment Console menampilkan node yang ditempati serta stack yang memegangnya. Node lain yang telah diperoleh akan dilepaskan selama menunggu. Pemeriksaan penerimaan baru mendahului mutasi pertama setelah kontensi. Perintah remote yang belum terselesaikan memerlukan inspeksi. Semua node target harus dapat dijangkau untuk memperoleh lease-nya bagi deployment imutabel.

Desain control-plane menjelaskan batas kepemilikan dan skenario kegagalan untuk host bersama. [Audit dan desain deployment multi-proyek](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Periksa asal-usul migrasi {#inspect-migration-provenance}

Artefak aplikasi mencatat paket Git pemiliknya di `artifacts[].packageSource`. Peta `migrations` mengidentifikasi file migrasi yang dilacak; `migrationPrograms` mengidentifikasi modul entri yang dideklarasikan secara eksplisit, termasuk registri yang nama filenya tidak mengandung `migrations`.

Setiap entri yang dideklarasikan mencatat jalur sumber, blob Git dan SHA-256, ditambah jalur hasil kompilasi dan SHA-256 dari closure terpaket yang sebenarnya. Builder menggunakan kepemilikan basis data dan override stack yang sama seperti deployment. Dengan `--for <stack>`, builder mencatat deklarasi stack tersebut. Tanpa stack yang dipilih, builder menggabungkan stack yang dikonfigurasi dan menolak binding yang berkonflik. Builder memverifikasi file fisik dan byte sumber yang telah di-commit tanpa mengeksekusi kode aplikasi maupun kode migrasi.

Asal-usul program tidak membuktikan migrasi mana yang telah berjalan di basis data, dan tidak pula menginventarisasi setiap file sumber yang diimpor. Registri dapat berubah saat menambahkan migrasi; sidik jarinya terpisah dari peta file migrasi yang imutabel. Runner Kysera bersama tetap bertanggung jawab untuk membandingkan isi migrasi yang diterapkan dengan riwayat basis data. Aplikasi yang diimpor mempertahankan catatan produsennya. Catatan yang tidak ada pada artefak lama berarti **unknown**, dan peta file migrasi yang kosong tidak membuktikan tidak adanya program migrasi.

### Periksa arsip tanpa menjalankannya {#inspect-an-archive-without-running-it}

Gunakan titik masuk publik `@omnitron-dev/omnitron/release-archive` ketika perkakas perlu memeriksa modul hasil kompilasi, biner native, atau aset statis secara offline:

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

Dapatkan `trustedManifestSha256` dari pilihan rilis yang telah ditinjau, secara terpisah dari penyimpanan yang diperiksa. Hasilnya mencakup artefak konsumen, produsen dan target aslinya, closure yang terverifikasi, serta ukuran dan SHA-256 dari setiap file yang diminta. Penyimpanan default dapat di-override dengan `releasesRoot`.

Inspeksi menggunakan kembali pemuatan rilis, ekstraksi terbatas, dan verifikasi closure lengkap. Inspeksi menerima target yang berbeda dari mesin pemeriksa dan tidak pernah mengimpor kode aplikasi, menjalankan owner, atau mencatat instalasi. File yang diminta harus berupa anggota reguler fisik. Hashing dilakukan secara streaming; `includeContents` mengaktifkan penyertaan isi maksimal 4 MiB per file dan 16 MiB per permintaan. Jumlah file yang diminta maksimal 64 buah, selain entri peluncuran. Salinan sementara privat dihapus baik saat berhasil maupun gagal. Batas sumber daya pemverifikasi pohon lengkap yang ada tetap berlaku.

Hal ini membuktikan integritas terhadap manifes tepercaya, bukan izin deployment, kelulusan gerbang rilis, perilaku aplikasi, atau keamanan migrasi. Arsip lawas tanpa peluncuran terkompilasi, closure, atau target yang tercatat akan ditolak. Loader bersama memverifikasi semua arsip dalam rilis yang dipilih, sehingga artefak saudara yang hilang atau rusak juga menyebabkan penolakan inspeksi.

### Sesuaikan target eksekusi {#match-the-execution-target}

Arsip aplikasi yang diperiksa berisi kode terkompilasinya, dependensi produksi,
paket opsional yang terpasang, dan peer yang telah diselesaikan. Bangun arsip tersebut
dengan sistem operasi, arsitektur, biner Node, dan libc target. `omnitron release show <release>` dan
**Releases → Built with** menampilkan target tersebut. Manifes yang lebih lama menampilkan *Target not
recorded*. Output JSON juga menyertakan digest executable Node.

Aplikasi memiliki SDK dan adaptor bootstrap-nya sendiri secara lengkap. Instalasi lokal
dan jarak jauh mempertahankan grafik dependensi terarsip yang sama: byte paket, peer,
dependensi opsional, dan identitas modul tetap sama seperti yang diterima oleh build.
Owner yang diperbarui secara independen menyediakan pengawasan proses dan executable Node
yang persis sama; owner tidak menggantikan paket Titan atau Omnitron milik aplikasi.
Commit SDK aplikasi dan commit owner merupakan identitas yang terpisah dan dapat berbeda.

Kedua jalur menggunakan ekstraksi arsip terbatas dan verifikasi penutupan yang sama.
Sebelum eksekusi, keduanya memverifikasi digest dan ukuran arsip, entri peluncuran terkompilasi,
grafik paket privat, payload lengkap, target, serta opsi Node yang diizinkan. Pengiriman yang diperiksa
berjalan secara offline, tanpa memasang dependensi atau mengikat ulang grafik.
Ketidakcocokan akan menolak operasi beserta penyebabnya; bangun ulang untuk target yang diperlukan
atau perbaiki input yang dideklarasikan alih-alih memodifikasi arsip yang sudah terpasang.

Penerimaan jarak jauh dan pengiriman yang diperiksa menggunakan probe owner native
terautentikasi yang sama. Probe ini memverifikasi supervisor terdaftar, proses yang aktif, runtime tersegel,
dan protokol eksekusi residen Netron privat 1. Probe mengukur target dengan
executable Node aktual milik owner, secara independen dari controller dan shell login
SSH. Penerimaan membandingkan platform, arsitektur, versi Node, ABI native,
SHA-256 executable, dan libc terhadap produsen setiap artefak. Commit framework
yang cocok tidak dapat menggantikan bukti ini; commit framework yang berbeda tetap valid.

Backend penerima menyediakan ekstraktor dari runtime-nya yang telah diatestasi;
owner menyediakan pengikatan eksekusi. ID owner, PID, dan epoch controller
diperiksa sebelum pengiriman, pendaftaran, dan mulai.
Protokol yang tidak dikenal, daemon yang terkopel, atau grant yang berubah akan menolak operasi.
Pemeriksaan ini mempertahankan persyaratan peran dan pembatasan penerima yang ada;
pemeriksaan ini bukanlah transaksi lintas node. Owner yang lebih lama dapat menjalankan SDK
kompatibel milik aplikasinya sendiri tanpa mengklaim kemampuan tanda terima peluncuran yang lebih baru.

Pengaturan opsional `NODE_OPTIONS=--max-old-space-size=<MiB>` harus cocok dengan
nilai yang tercatat di dalam arsip. Jalur modul tambahan, loader, dan preload tidak dapat
diatestasi. Setelah dimulai, owner memverifikasi titik masuk aplikasi, runtime, dan
pohon berkas yang terpasang. Tanda terima peluncuran memungkinkan CLI dan Console membedakan
riwayat pengiriman dari rilis yang benar-benar dijalankan oleh suatu proses.

### Menafsirkan mulai jarak jauh setelah balasan hilang {#remote-start-evidence}

Koneksi yang terputus meninggalkan dua pertanyaan terpisah. Apakah node penerima memulai aplikasi? Dapatkah controller mengonfirmasi rilis mana yang sedang berjalan? Periksa tanda terima peluncuran penerima, jumlah aplikasi yang online, dan kesehatan aplikasi sebelum mengulangi proses mulai.

Controller dapat membaca diagnostik terlingkup milik penerima setelah balasan SSH hilang. Diagnostik ini membedakan hasil yang tertunda, batas waktu habis, koneksi daemon yang terputus, dan konfigurasi yang berubah. Mulai parsial dapat mencakup jumlah aplikasi yang online. Output CLI mentah tetap berada di node penerima.

Provisi dapat menunggu hingga dua menit ketika satu-satunya pemeriksaan yang belum selesai adalah probe kesehatan Docker pertama. Provisi memeriksa identitas kontainer yang sama dan hasil provisi lengkap sebelum instalasi aplikasi.

### Menyematkan stack lokal {#pin-a-local-stack}

Stack lokal dapat menjaga kode aplikasinya tetap terpisah dari checkout pengembang.
Rilis yang dipilihnya mengidentifikasi arsip dan manifes yang digunakan untuk proses mulai di masa mendatang.
Konfigurasi proyek yang terdaftar tetap menyediakan direktori kerja,
lingkungan, lokasi data, dan infrastrukturnya. Stack yang belum pernah memilih
rilis akan terus dimulai dari working tree-nya.

Penerimaan membandingkan input sumber konfigurasi dengan commit rilis.
Impor relatif dapat menjangkau konfigurasi saudara atau berkas bersama di mana saja dalam
repositori yang sama; berkas tersebut dan direktori konfigurasi yang dikirimkan ikut serta
dalam pemeriksaan. Tautan simbolik yang digunakan dan target yang diselesaikannya sama-sama ikut serta:
mengubah tautan saja tidak dapat secara diam-diam memilih konfigurasi lain dengan byte saat ini
yang identik. Setiap tautan yang digunakan harus dilacak, termasuk tautan di jalur direktori;
target yang diselesaikannya harus tetap berada di dalam repositori yang sama dan tidak boleh menjadi input
sumber yang diabaikan. Aturan yang sama mencakup tautan yang digunakan oleh berkas konfigurasi yang dikirimkan.
Tautan yang tidak dilacak atau keluar dari repositori, target yang diabaikan, kode impor di luar repositori,
dan sumber di dalam submodul Git tanpa pengikatan terverifikasinya sendiri akan menolak penerimaan.

Kesalahan inventaris input akan menghentikan persiapan; kesalahan tersebut tidak secara diam-diam mengurangi himpunan
berkas yang diperiksa. Berkas runtime biasa yang diabaikan, seperti rahasia lokal mesin yang dibaca
secara eksplisit oleh konfigurasi, tetap menjadi input runtime yang byte-nya tidak diverifikasi
terhadap commit rilis. Pengecualian ini tidak membuat kode impor yang diabaikan atau
target symlink yang digunakan yang diabaikan menjadi dapat diterima. Tanda terima sumber tidak mengatestasi setiap
berkas atau layanan eksternal yang dapat dibaca oleh kode konfigurasi tepercaya.

1. Bangun rilis proyek untuk target eksekusi lokal. Setiap aplikasi
   memerlukan entri yang dipaketkan dan grafik dependensi produksi yang lengkap. Aplikasi
   bootstrap harus menyelesaikan adaptor Titan dan Omnitron-nya sendiri yang kompatibel. Secara default,
   bootstrap yang dipaketkan adalah `dist/bootstrap.js`. Atur `releaseEntry` aplikasi
   untuk memilih berkas JavaScript terkompilasi yang berbeda di dalam paketnya.
2. Jalankan `omnitron --json stack prepare-release <project> <stack> <release>`.
   Persiapan memverifikasi arsip dan menyiapkannya di direktori privat.
   Proses ini dapat berjalan saat stack melayani lalu lintas. Persiapan yang berhasil dapat
   melaporkan `prepared: true`, `ok: false`, `state: "requires-stop"`. Berkas-berkas
   tersebut sudah siap, tetapi aplikasi yang aktif masih menggunakan kode sebelumnya.
   Untuk stack lokal yang dimiliki secara independen, `declarations: "refresh-required"`
   berarti controller memerlukan deklarasi dari kandidat spesifik ini sebelum
   dapat meninjau pelestarian. Administrator menjalankan
   `omnitron topology refresh <project> <stack> --release <release>` saat
   deployment saat ini melayani. Periksa setiap kegagalan pengambilan per aplikasi.
   Periksa kembali penerimaan dan jalankan `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` untuk meninjau sumber daya aktual sebelum
   menjadwalkan penghentian. Penempatan yang memerlukan penghentian tetap melaporkan status tersebut.
3. Catat pilihan saat ini dari `omnitron --json stack status <project> <stack>`
   dan sepakati jendela pemeliharaan aplikasi. Untuk menjaga basis data dan kontainer
   stack lainnya tetap berjalan, tinjau
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, lalu
   jalankan mode yang sama dengan `--review <digest>`. Tindakan ini menghentikan aplikasi,
   menonaktifkan kelanjutan otomatis, serta mempertahankan kepemilikan infrastruktur dan
   rilis yang dipilih. Konfirmasikan setiap tanda terima penghentian sebelum melanjutkan. Hapus
   `--keep-infrastructure` hanya jika rencana yang ditinjau mencakup penghapusan kontainer.
   Jaga agar rilis atau working tree sebelumnya tetap tersedia untuk pemulihan.
4. Jalankan `omnitron stack start <project> <stack> --release <release>`. Verifikasi
   kesiapan aplikasi dan pemeriksaan kesehatan khusus sumber. Mulai berikutnya secara
   langsung, termasuk pemulihan controller, memilih manifes yang sama. Muat ulang
   proyek mempertahankan entri rilis fisik.

Controller menyimpan ID yang dipilih dan SHA-256 manifes di SQLite. Owner
menjaga aplikasi tetap terbatasi saat definisinya berubah. Jika owner kehilangan
pengakuan selama peralihan, periksa stack sebelum mengeluarkan perintah mulai
eksplisit untuk menyelesaikan operasi. Konten rilis yang berubah atau hilang memblokir peluncuran.

Sebelum menguji pemulihan crash controller, periksa bahwa
`execution.recovery.status` adalah `ready` untuk generasi baru. Menghentikan atau
memulai aplikasi akan membatalkan sertifikat sebelumnya. Crash sebelum
sertifikat berikutnya membuat owner residen tetap melayani aplikasinya dan
supervisor menunggu rekonsiliasi. Lihat [Pemulihan setelah crash
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Untuk melakukan rollback, pastikan aplikasi yang terdampak telah berhenti dan jalankan perintah
mulai yang sama dengan ID rilis sebelumnya. Jika sumber aslinya adalah
working tree, gunakan `omnitron stack start <project> <stack> --working-tree`.
Pilihan ini memengaruhi restart berikutnya. Migrasi basis data, penulisan eksternal, dan
event yang tiba selama waktu henti memerlukan rencana kompatibilitas dan pemulihan
tersendiri. Rollback kode tidak memulihkan data tersebut.

Penyematan lokal memerlukan owner eksekusi independen yang terhubung di macOS atau Linux
dan digest executable Node yang tercatat pada waktu build. Alokasi yang dimiliki oleh controller lain
mengambil rilisnya dari controller tersebut. Gateway lokal yang melayani direktori statis
working-tree yang dapat diubah tidak dapat menggunakan pemilihan rilis ini. Aplikasi yang
bergantung pada skrip atau symlink di luar arsip harus memaketkan dependensi tersebut
sebelum dapat disematkan.

### Mengubah aplikasi stack lokal {#changing-a-local-stacks-applications}

Gunakan persiapan rilis, penghentian yang ditinjau, dan pengaktifan eksplisit yang sama ketika sebuah stack lokal menambah atau menghapus aplikasi. Stack pengembangan yang tidak di-pin menggunakan kontrak owner yang sama dengan konfigurasi terdaftarnya. Owner harus mengiklankan `stoppedStackReconciliation@1`. CLI `stack prepare-release` dan penerimaan rilis Console menampilkan registrasi yang dipertahankan mana yang akan dipensiunkan. Owner versi lebih lama melaporkan pemutakhiran owner yang diperlukan sebelum rilis terpilih berubah.

1. Pertahankan konfigurasi sebelumnya, rilis, dan rencana pemulihan data. Siapkan konfigurasi dan rilis baru, termasuk arsip produsen yang lengkap untuk setiap aplikasi yang diimpor. Hash skrip shared worker saja tidak mengunci (pin) SDK yang diimpornya.
2. Tinjau dan selesaikan penghentian **seluruh stack lama**. Inventaris yang dipertahankannya mencakup aplikasi yang sudah dihapus dari konfigurasi target. Gunakan `--keep-infrastructure` ketika basis data dan kontainer lainnya harus tetap ada.
3. Jalankan rilis baru secara eksplisit. Owner memverifikasi generasi yang dihentikan secara tepat, membuang pemantau sumber yang usang, memperbarui definisi yang dipertahankan, dan memensiunkan registrasi di luar graf target. Kemudian owner menerima startup normal yang berurutan berdasarkan dependensi. Log, artifak, dan infrastruktur tetap dipertahankan.
4. Verifikasi rilis yang teramati dan kesehatan setiap aplikasi. Setelah terjadi interupsi kontroler, periksa status owner yang sebenarnya dan coba lagi startup terpilih secara eksplisit. Pemulihan dingin membaca pilihan SQLite yang sama. Boot dan pelanjutan otomatis tidak pernah menghapus aplikasi yang dipertahankan dengan sendirinya.

Untuk rollback, hentikan stack saat ini, pulihkan konfigurasi sebelumnya, dan pilih rilis sebelumnya secara eksplisit. Registrasi yang sebelumnya dipensiunkan dibuat ulang dari artifak tersegel asli tersebut. Rencana yang kedaluwarsa, proses keluar yang belum terkonfirmasi, operasi yang belum selesai, atau penulisan tahan lama yang gagal akan memblokir transisi; hal tersebut tidak dianggap sebagai penghapusan yang berhasil.

Stack pengembangan terpisah kemudian dapat menyediakan HMR sementara stack layanan bersama mempertahankan graf produsen tersegelnya. Memisahkan stack campuran yang ada tetap memerlukan satu penghentian yang ditinjau untuk semua aplikasi milik stack lama tersebut. Hal ini tidak menyediakan penghentian per aplikasi atau pemilihan sumber yang persisten secara publik, dan tidak membuat peralihan seluruh stack menjadi aman tanpa meninjau layanan bersama yang terpengaruh.

### Mode pengembangan dan rilis terpilih {#development-mode-and-a-selected-release}

Stack lokal dapat menjalankan working tree terdaftarnya maupun rilis terpilih. Host lokal, checkout proyek yang digunakan sebagai `cwd`, dan `watch: true` tidak berarti bahwa kode yang berjalan berasal dari checkout tersebut. Periksa identitas rilis yang teramati dan titik masuk setiap aplikasi. Server web statis yang dipaketkan tidak menjalankan Vite atau menyediakan HMR; mengedit checkout tidak dapat memperbarui server tersebut.

Pemilihan persisten saat ini berlaku untuk **seluruh stack**. `stack start --working-tree` mengubah peluncuran berikutnya untuk semua aplikasinya dan memerlukan penghentian yang ditinjau pada stack tersebut. `project reread` mempertahankan rilis terpilih. Saat ini belum ada pengalih per aplikasi yang tahan lama antara kode working-tree dan kode rilis. Jangan mengganti payload terinstal atau mendefinisikan ulang entri owner secara privat untuk mensimulasikannya: tindakan tersebut melewati mekanisme pemilihan dan dapat hilang saat pemulihan.

Transisi per aplikasi yang andal memerlukan pemilihan sumber persisten yang sama pada startup, reread, dan diagnostik, bersama dengan transisi owner yang dibatasi cakupannya hanya pada aplikasi terpilih. Transisi tersebut harus mempertahankan identitas proses lain, bertahan dari interupsi kontroler, dan mempertahankan sumber sebelumnya untuk rollback. Hingga kontrak tersebut diimplementasikan dan dikualifikasi, stack yang berisi layanan ilmiah bersama atau layanan produksi tidak boleh dialihkan ke mode pengembangan sebagai perbaikan frontend.

### Menggunakan aplikasi dari proyek lain {#use-an-application-from-another-project}

Konsumen dapat mengunci (pin) satu aplikasi dari rilis produsen yang dibangun secara independen. Rilis produsen tersebut harus sudah ada di penyimpanan rilis kontroler. Dapatkan ID dan nilai `manifestSha256` pastinya dengan `omnitron --json release show <release-id>`; Console menampilkan digest yang sama di bawah **Releases → Built with → Manifest SHA-256**. Catat kedua nilai tersebut dalam konfigurasi konsumen:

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

Bangun konsumen melalui perintah `omnitron release build` biasa. Perintah ini memeriksa gerbang produsen, ukuran dan digest arsip, entri beku, sumber paket, dan target eksekusi. Arsip lama tanpa catatan tersebut tidak dapat diimpor. Alias konsumen mengubah nama aplikasi di stack-nya; alias tersebut tidak membangun ulang arsip atau mengganti SDK produsen. Konsumen membawa byte manifes produsen yang persis sama beserta arsipnya, sehingga tetap mandiri jika rilis produsen mandiri tersebut nantinya dihapus dari penyimpanan. Impor bersarang mempertahankan setiap referensi produsen dan hasil gerbang independennya.

Di **Releases → Artifacts**, perluas sumber aplikasi untuk melihat repositori dan commit produsennya, commit SDK, target, dan rantai manifes. Teks CLI dan JSON menampilkan asal per aplikasi yang sama. Field sumber tingkat atas konsumen tetap menjelaskan build-nya sendiri. Nilai-nilai ini adalah input build yang tercatat; pengamatan peluncuran saat ini tetap berada di **Deployment state**.

Aplikasi yang diimpor saat ini menggunakan instalasi rilis **lokal** terverifikasi. Siapkan dan pilih rilis konsumen seperti dijelaskan di atas. Executable Node, ABI, dan platform produsen harus cocok dengan execution owner lokal, serta adaptor dan dependensinya sendiri harus tetap berada di dalam arsip. Direktori kerja default-nya adalah paket terinstal. `cwd` eksplisit dapat menunjuk ke data eksternal yang dapat berubah, tetapi tidak boleh memasukkan kembali kode runtime atau dependensi dari checkout pengembangan. Entri `releaseFrom` tidak boleh juga menimpa `bootstrap`, `script`, `releaseEntry`, `releaseRoot`, atau mengaktifkan watcher.

Persiapan memverifikasi kode tanpa mengeksekusi bootstrap produsen. Detail prasyarat dan topologi tetap tidak diketahui hingga deklarasinya tersedia melalui siklus hidup aplikasi normal; impor yang belum terselesaikan dilaporkan secara eksplisit. Saat mengganti rilis terpilih, pemeriksaan migrasi membandingkan paket produsen yang sebenarnya dan file migrasinya yang ada. Asal-usul sebelumnya yang hilang atau migrasi yang telah diterapkan yang berubah akan memblokir pembaruan.

Deployment jarak jauh dari aplikasi yang diimpor ditolak sebelum perubahan provisi atau registrasi dilakukan. Hal tersebut memerlukan deklarasi deployment yang ditangkap oleh produsen dan remote owner yang kompatibel; impor lokal tidak memberikan kapabilitas tersebut. Local owner versi lebih lama mungkin menjalankan paket terverifikasi sambil tidak melaporkan tanda terima peluncuran. Rilis terpilih dan file yang diperiksa tetap menjadi bukti yang berguna, tetapi keduanya tidak disajikan sebagai identitas proses saat ini yang terkonfirmasi.

### Memasang artifak rilis di layanan Docker lokal {#mount-a-release-artifact-in-a-local-docker-service}

Gunakan `infrastructure.artifactVolumes` ketika layanan seperti gateway memerlukan file yang dikirimkan dalam artifak aplikasi. Misalnya, sebuah gateway dapat menyajikan direktori `dist/public` dari aplikasi yang di-pin bernama `web`:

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

Deklarasikan `web` di `apps`. Atur `enabled: false` ketika gateway menyajikan file-filenya dan stack tidak seharusnya menjalankan proses web. Pembangun rilis menyertakan artifak yang direferensikan, memeriksa deklarasi mount, dan mencatat program migrasi apa pun yang dideklarasikan. Membangun rilis konsumen pertama tidak memerlukan stack yang berjalan atau instalasi konsumen yang sudah ada.

Sebelum menjalankan stack, siapkan dan pilih rilis konsumen. Omnitron memverifikasi payload terinstal dan memasang direktorinya secara baca-saja di `target`. Diagnosis stack di CLI dan Console menyebutkan aplikasi, layanan, dan target yang masih menunggu pemilihan. Topologi dapat menampilkan layanan yang dideklarasikan sebelum artifaknya diinstal.

### Membaca asal aplikasi yang sedang berjalan {#read-the-executing-applications-origin}

Aplikasi yang dipaketkan dapat menggunakan titik masuk publik `@omnitron-dev/omnitron/runtime` untuk mengaitkan output tahan lamanya dengan byte yang diterima untuk peluncurannya. Bootstrap Omnitron normal menyediakan `RUNTIME_CONTEXT` melalui dependency injection Titan sebelum eager provider melakukan inisialisasi. Hal ini tidak menambahkan dependensi pada Omnitron ke Titan itu sendiri.

`InstalledRuntimeContext` memiliki dua status eksplisit:

| Status | Arti | Perilaku aplikasi |
| --- | --- | --- |
| `verified` | Entri terkompilasi, payload terinstal, binding SDK, executable Node, dan opsi yang diizinkan cocok dengan tanda terima instalasi privat. | Catat identitas produsen dan konsumen bersama output baru. |
| `unavailable` | Pengembangan atau instalasi lama tidak memiliki kontrak asal yang kompatibel. | Laporkan asal-usul yang tidak diketahui atau tolak operasi yang memerlukannya. |

Metadata yang tidak valid, payload yang berubah, atau runtime yang tidak cocok akan melempar `RuntimeOriginVerificationError`. Kegagalan ini tidak pernah berubah menjadi konteks `unavailable`. Child bootstrap terverifikasi harus memuat modul terkompilasi dari instalasi yang sama yang telah diperiksa. Pengembangan working-tree mempertahankan jalur pemuatan biasanya.

Konteks terverifikasi berisi `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256`, dan `observedAt`. Artifak yang diimpor mempertahankan rilis, manifes, arsip, commit proyek, dan commit SDK milik produsen asli. Konsumen mencatat rilis terpilih dan alias aplikasi secara terpisah. Persiapan lokal dan pembuatan tanda terima jarak jauh menggunakan pemetaan asal yang sama. Ketika owner yang kompatibel memverifikasi binding konsumen, CLI dan Console mengelompokkan aplikasinya di bawah rilis terpilih tersebut dan mempertahankan setiap produsen asli dalam bukti yang diperluas. Produsen yang berbeda dalam satu rilis konsumen tidak akan disalahartikan sebagai deployment yang berkonflik. Bukti konsumen yang hilang atau tidak valid tidak pernah menjadi pilihan terkonfirmasi; tanda terima peluncuran lama tetap mempertahankan arti aslinya.
Impor jarak jauh tetap tunduk pada pembatasan deployment yang dijelaskan di atas.

`ownerAttestation` secara eksplisit bernilai `null`: verifikasi payload startup bukanlah tanda terima peluncuran dari process-owner atau verifikasi berkelanjutan terhadap memori yang berjalan. Owner versi lebih lama mungkin mengeksekusi aplikasi sementara identitas peluncurannya tetap tidak dilaporkan. SDK aplikasi tidak dapat menambahkan kapabilitas owner yang tidak didukung.

Untuk skrip terkompilasi mandiri, panggil `verifyInstalledRuntime(new URL(import.meta.url))` sebelum memulai pekerjaan. Ini memverifikasi entri skrip yang sebenarnya; variabel lingkungan, Git HEAD dari checkout sumber, dan versi paket bukanlah penggantinya. DTO browser dapat menggunakan `ArtifactIdentity`, `assertArtifactIdentity`, dan `parseArtifactIdentity` dari `@omnitron-dev/omnitron/runtime/identity` tanpa mengimpor API sistem file atau proses. Parsing memvalidasi keenam field identitas; ini tidak menerima artifak atau membuktikan bahwa pemanggil memberikan metadata yang benar.

Untuk pengumpul data, lakukan commit sesi ingesti dengan konteks ini sebelum membuka aliran eksternal, dan pertahankan identitas sesi tersebut melalui pemrosesan hilir. Jangan melabeli ulang baris historis atau pesan produsen lain dengan runtime agregator saat ini. Pertahankan ketiadaan bukti historis secara eksplisit.

### Memaketkan rilis khusus proyek {#package-a-project-specific-release}

Gunakan titik masuk headless `@omnitron-dev/omnitron/release-archive` ketika sebuah proyek menambahkan manifes bertanda tangan atau artifak native miliknya sendiri. Isi direktori staging baru dengan file yang telah disetujui, lalu hasilkan hash sebelum menambahkan manifes Anda.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` menolak symlink. Penulis arsip juga mendukung tautan relatif internal untuk graf dependensi, mengurutkan entri, mempertahankan bit eksekusi, dan menghapus stempel waktu sistem file. Pembuatan eksklusif melindungi rilis yang ada ketika dua builder selesai pada waktu yang bersamaan.

## Bangun dan periksa {#build-and-inspect}

Daftarkan proyek dan lakukan commit pada `pnpm-lock.yaml`-nya. Commit proyek yang dipilih menentukan cara controller memperoleh framework.

- **Registry paket.** Deklarasikan `@omnitron-dev/omnitron` di dalam importer workspace.
  Controller menyelesaikan konfigurasi registry proyek, memeriksa arsip asli
  terhadap digest SHA-512 milik lockfile, memverifikasi commit sumber
  bersamanya, dan memeriksa file paket yang terpasang. Checkout Omnitron
  saudara (sibling) tidak diperlukan. Arsip harus berisi `gitHead` lengkap;
  paket lama tanpa bukti tersebut tidak dapat menetapkan commit framework-nya.
  Kredensial registry termasuk dalam konfigurasi package manager, bukan manifes rilis.
- **Arsip framework yang di-commit.** Sebuah workspace dapat menyematkan tarball
  framework lokal di Git. Berikan commit sumber yang tepat dengan `--omni-commit <sha>`.
  Release builder membangun commit tersebut secara independen dari sumber yang dipilih,
  membandingkan isi paket dengan arsip, memeriksa digest SHA-512 lockfile-nya,
  dan memverifikasi file paket yang terpasang. Tidak ada penyedia hosting atau nama
  branch yang wajib. Manifes yang ditulis oleh proyek konsumen tidak dapat menetapkan
  asal paket dengan sendirinya.
- **Checkout tertaut.** Untuk pengembangan framework, arahkan tautan workspace ke
  satu checkout Omnitron. Controller membangun paket-paket tertaut tersebut dari
  klon bersihnya. Mencampur paket framework tertaut dan paket framework dari registry
  akan menggagalkan build.

### Membaca hasil build {#read-the-build-result}

Manifes yang dipertahankan berarti pemaketan telah selesai; ini tidak berarti rilis lolos
pemeriksaannya. CLI dan Console menafsirkan hasil gate dan artifak tercatat yang sama.
`release build` keluar dengan kode **0** hanya ketika setiap pemeriksaan yang tercatat lolos dan
tidak ada artifak yang gagal, **1** untuk pemeriksaan atau artifak yang gagal, dan **2** ketika
pemeriksaan tidak ada atau belum selesai (termasuk `--skip-gates`, timeout, dan pemeriksaan
yang dihentikan paksa). Kegagalan diprioritaskan di atas pemeriksaan yang belum selesai.
Sinyal dan pengecualian build sebelumnya mempertahankan kode keluar bukan nol yang biasa.

Console menandai build yang tidak berhasil sebagai gagal, menampilkan alasan gate atau
artifak yang spesifik, dan mempertahankan ID rilis, manifes, log, serta hasil individualnya
untuk diagnosis. Pemeriksaan build yang berhasil tidak mengizinkan deployment: admisi tujuan,
sumber, runtime, peran, dan siklus hidup tetap dijalankan saat memilih rilis.

### Memilih sumber SDK {#choose-an-sdk-source}

Lokasi repositori dan kepercayaan adalah hal yang terpisah. Omnitron menggunakan Git
alih-alih API penyedia hosting untuk memeriksa riwayat sumber. GitHub, GitLab, server
privat, mirror, dan repositori lokal menggunakan kontrak yang sama. Repositori paket
resmi adalah default yang disediakan oleh metadatanya, bukan persyaratan platform.

Simpan default proyek di samping release gate yang sudah ada di dalam `package.json`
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
`refs/heads/...` lengkap mengharuskan commit yang tepat termasuk dalam branch tersebut;
`refs/tags/...` lengkap mengharuskannya cocok dengan tag tersebut. Mengabaikannya tidak
menyiratkan `main`. Konfigurasi dibaca dari commit proyek yang dipilih. Pemilihan mengikuti satu
urutan: override build, `omnitron.framework` yang di-commit, lalu metadata repositori
paket framework yang terkunci. Paket lama tanpa metadata repositori menggunakan repositori
yang dideklarasikan paket builder. Pengembangan tertaut menggunakan checkout tertautnya
kecuali sumber eksplisit dipilih. Konfigurasi eksplisit yang tidak valid akan gagal
alih-alih memilih sumber lain secara diam-diam.

Override per-build yang disengaja menggantikan pilihan tersebut:

Melalui Console atau RPC, memilih repositori SDK lain atau menyediakan override
environment yang tidak kosong memerlukan sesi administrator saat ini dan maksud audit
yang tahan lama (durable) sebelum build dimulai. Skrip sumber dan pengaturan environment
untuk Git, package manager, atau interpreter dapat mengeksekusi kode sebagai pengguna OS
milik controller. Audit mencatat nama variabel environment, tidak pernah nilainya.
Objek environment yang kosong tidak dianggap sebagai override. Operator tetap dapat
membangun proyek terdaftar menggunakan pengaturan sumber yang di-commit dan environment
controller yang ada. CLI lokal beroperasi dengan akses pengguna OS pemanggil yang sudah ada;
validasi environment tetap berlaku.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrasi dan formulir browser dapat memvalidasi permintaan yang sama dengan fungsi murni
`parseFrameworkSource` dari `@omnitron-dev/omnitron/release-source`.
Fungsi ini mengembalikan kontrak `FrameworkSource` serta menolak field yang tidak dikenal,
ref yang ambigu, dan kredensial; fungsi ini tidak mengambil kode maupun memberikan izin untuk membangun.

Dialog build Console mengekspos opsi yang sama di bawah **SDK source**. Build biasa tidak
memerlukan field tambahan. CLI dan Console melaporkan repositori yang dipilih, ref,
dan commit yang tepat dalam progres build. Override dicatat bersama permintaan build, dan
manifes yang dihasilkan mempertahankan repositori yang terselesaikan, commit yang tepat, dan
ref apa pun yang diperlukan. Console menonaktifkan override tanpa akses administrator saat ini atau
ketika controller yang lebih lama tidak melaporkan dukungan; controller tersebut mempertahankan
perilaku pemilihan sumber sebelumnya.
Kredensial harus tetap berada di SSH agent atau credential helper Git; URL yang berisi
kata sandi atau token HTTP ditolak sebelum permintaan dicatat ke log.

Unduhan registry menggunakan konfigurasi, autentikasi, dan klien HTTP milik pnpm sendiri.
Workspace bersih yang dipilih menyediakan `pnpm-workspace.yaml` dan `.npmrc`; konfigurasi
pengguna menyediakan kredensial, termasuk perintah `tokenHelper` khusus pengguna.
Registry scope, TLS, dan opsi proksi mengikuti presedensi yang sama seperti frozen
install. Verifikasi unduhan tidak pernah mengeksekusi hook siklus hidup paket atau `.pnpmfile`.
Byte terkompresi asli harus cocok dengan SHA-512 yang di-commit sebelum isinya
dapat menetapkan identitas paket.

Jalankan controller dalam environment biasa tanpa pengalihan repositori/objek Git
seperti `GIT_DIR` atau `GIT_OBJECT_DIRECTORY`. Verifikasi sumber menolak override ini
karena dapat mengubah repositori mana yang diperiksa. Eksekutor rilis mewarisi kunci
environment sekitar (ambient). Permintaan registry internal yang mengharuskan penghapusan
kunci ditolak sebelum memulai worker; environment parsial tidak diperlakukan sebagai
environment proses yang terisolasi. Credential helper Git dan konfigurasi SSH tetap tersedia.

### Bangun dari sumber lokal {#build-from-local-sources}

Checkout Git lokal proyek yang terdaftar menyediakan commit yang dipilih; layanan hosting
proyek yang dapat dijangkau tidak diperlukan untuk mengkloning input lokal tersebut.
Gunakan repositori SDK lokal secara eksplisit ketika commit-nya hanya tersedia di
mesin build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder tetap membuat klon bersih, menjalankan frozen install dan gate yang dideklarasikan,
serta memverifikasi isi arsip. Dependensi yang telah disiapkan atau registry yang dapat
diakses tetap diperlukan; memilih Git lokal tidak membuat paket yang hilang menjadi tersedia.
Untuk build offline sepenuhnya, siapkan dependensi tersebut dan perlengkapan (fixture) gate apa pun terlebih dahulu.

Publikasi sumber adalah pengamatan waktu build yang terpisah. Repositori lokal
dapat menjadi input build yang valid tanpa dipublikasikan secara remote. Kegagalan jaringan
atau riwayat turunan (ancestry) yang tidak tersedia berstatus **unverified**, bukan bukti bahwa commit
belum dipublikasikan. Branch pelacak remote yang di-cache saja tidak menetapkan publikasi.
Kebijakan `release.requireOnRemote` milik stack menentukan apakah publikasi remote yang
terkonfirmasi diperlukan untuk deployment. Bila diabaikan atau bernilai `false`, publikasi
bukan prasyarat; rilis tetap harus memenuhi setiap persyaratan lainnya.
Nilai `true` eksplisit tetap diberlakukan, termasuk untuk producer yang diimpor. Override sumber
tidak melewatkan gate, pemeriksaan checksum, atau kebijakan tersebut. Status-status ini tidak pernah
menunjukkan di mana aplikasi sedang berjalan. Penggunaan offline juga mengharuskan sumber yang
dipilih, dependensi, dan gate yang dideklarasikan tersedia di environment tersebut.

Di Console, **Releases → Built with** dan perintah CLI `omnitron release show`
mengidentifikasi sumber framework dan jumlah paket. Gunakan `--json` pada CLI untuk
memeriksa versi npm dan digest integritas yang tercatat. Pada stack remote, rilis
registry memerlukan execution owner yang terverifikasi dan target Node yang kompatibel.
SDK aplikasinya tetap berupa graf terkemas yang persis seperti yang diidentifikasi oleh producer;
tidak harus berbagi commit SDK milik owner. Peningkatan backend saja dapat
membuat owner yang lebih lama tetap memegang kendali atas aplikasi.

Admisi rilis memperoleh bukti native melalui kredensial SSH terdaftar,
verifikasi host, dan endpoint Netron privat yang sama seperti instalasi. Admisi tidak
menyimpulkan kompatibilitas dari versi daemon publik maupun menuntut aplikasi menggunakan
SDK milik controller. Probe managed-owner remote saat ini mendukung instalasi systemd Linux;
instalasi lokal memverifikasi owner residen dan executable native-nya di host lokal.
Owner atau grant controller yang berubah membatalkan bukti tersebut. Owner yang tidak tersedia,
target yang tidak lengkap, atau daemon yang terkopel menghasilkan penolakan sebelum migrasi
atau restart aplikasi apa pun. Perbaiki kondisi yang disebutkan dan ulangi pemeriksaan rilis;
mengubah cap build (build stamp) tidak menetapkan kompatibilitas.

Sematkan `--project-commit` untuk mereproduksi build. Untuk sumber tertaut,
`--omni-commit` memilih revisi. Untuk paket registry, opsi ini memeriksa commit persis
yang sudah disematkan oleh arsipnya.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` menyertakan bundel statis untuk environment gateway stack tersebut.
Deployment mempertahankan direktori build yang di-mount oleh gateway yang berjalan dan yang dihentikan,
termasuk gateway lama yang me-mount build secara langsung. Tautan `current-<project>-<stack>`
yang hilang tidak mengidentifikasi build lain: mount asli tetap terlindungi dari pembersihan
retensi. Tab browser yang sudah ada tetap memiliki akses ke aset berbasis hash kontennya
ketika build yang lebih baru dipublikasikan.

`--keep-source` mempertahankan klon build setelah berhasil. `--skip-gates` mencatat
gate sebagai tidak dijalankan; opsi ini tidak menghasilkan rilis terverifikasi yang sesuai
untuk stack yang memerlukan gate tersebut.

Untuk menjalankan pemeriksaan workspace yang ada sebagai release gate, deklarasikan nama
skripnya di dalam `package.json` workspace. Misalnya, atur
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` ketika kedua skrip tersedia.
Masing-masing dijalankan melalui `pnpm run` secara berurutan. Skrip yang gagal atau terinterupsi
membuat setiap gate berikutnya ditandai `not-run`. Gunakan satu definisi gate per workspace.
Proyek yang menyediakan daftar ini sekaligus `scripts/gates.mjs` akan gagal validasi.

Baca hasil gate dan daftar artifak sebelum deployment. Manifes menjelaskan apa yang dibangun;
jejak audit daemon menjelaskan rilis mana yang diambil oleh sebuah stack.

## Memahami apa yang dibangun dan apa yang berjalan {#understand-what-is-built-and-what-is-running}

Sebuah proyek memiliki beberapa stack. Rilis adalah build tersimpan yang dapat di-deploy
ke beberapa stack; membangun atau mengunduhnya tidak menjalankan aplikasi apa pun.
Pisahkan pengamatan-pengamatan berikut:

| Bukti | Apa yang ditetapkannya |
| --- | --- |
| Manifes rilis | Commit sumber, build gate, dan artefak yang dikemas |
| Inventaris stack saat ini | Status proses yang diamati, jumlah aplikasi, dan keterjangkauan node |
| Deployment tercatat terakhir | Catatan audit `stack.start` terbaru untuk stack tersebut |
| Atestasi | Apa yang diukur oleh probe, pada stack mana, dan pada waktu kapan |
| Snapshot publikasi Git | Hasil publikasi sumber yang tercatat saat waktu build; build baru melakukan kueri ke origin yang dideklarasikan |

Di Console, pilih proyek dan buka **Releases**. **Deployment state** mencantumkan
stack, penempatan, jumlah aplikasi yang berjalan/terkonfigurasi, dan deployment tercatat
terakhirnya. Tampilan yang sama muncul pada detail rilis dan stack. Tautan stack dan rilis
menghubungkan tampilan-tampilan ini. Daftar artefak menghitung penyimpanan pada controller,
dalam filter proyek yang dipilih. Daftar tersebut bukan hitungan deployment aktif.
**High host load** mencatat rata-rata beban lima menit host build di atas jumlah core CPU-nya
saat pemeriksaan selesai; hasil gate tetap terpisah.

Sebagai contoh, `dev: stopped, Apps 0/6` dan `test: running, Apps 6/6` mendeskripsikan dua
stack terkonfigurasi dengan hanya stack jarak jauh yang berjalan. Rilis historis di samping
`test` tidak membuktikan bahwa proses-proses tersebut masih menggunakan build itu setelah pembaruan berikutnya.
Owner yang diperbarui melaporkan tanda terima peluncuran terverifikasi: ID rilis, SHA-256 manifes
asli, SHA-256 artefak, ID peluncuran, dan waktu verifikasi menyertai setiap pengamatan
proses. Console menampilkan **Launch release verified** hanya ketika setiap aplikasi berjalan
yang diamati memiliki bukti peluncuran yang lengkap dan konsisten. Peer yang hilang,
owner lama, manifes yang berkonflik, dan rilis campuran tetap ditampilkan secara eksplisit. Tanda terima
mengidentifikasi artefak yang diterima saat peluncuran; tanda terima tidak memeriksa kode yang sudah
dimuat ke memori secara terus-menerus. Jangan pernah menyimpulkan identitas peluncuran dari catatan audit terakhir,
nama direktori, atau penanda build-cache. Node yang tidak terjangkau atau permintaan inventaris yang gagal
tetap berstatus tidak diketahui, bukan berhenti atau kosong. Tanda terima peluncuran memercayai node,
process owner, dan sistem berkas lokalnya; tanda terima tersebut bukanlah atestasi jarak jauh yang ditandatangani
terhadap host yang disusupi atau proses lain dengan hak istimewa OS-user yang sama.

Owner juga melaporkan `generation` aplikasi saat ini, secara independen dari
`launchId` pada tanda terimanya. Pembaca bersama mengharuskan nilai-nilai ini cocok ketika
owner menyediakan generation. Hal ini mencakup thread worker, process pool, dan
aplikasi khusus worker yang tidak memiliki satu PID utama; `pid: null` tidak berarti
aplikasi semacam itu berhenti. Penggantian proses anak membatalkan keabsahan tanda terima saat ini.
Untuk aplikasi terpasang, penggantian otomatis mengulangi verifikasi executable asli
dan lingkungan loader sebelum melakukan spawn. Setelah keanggotaan stabil,
owner memeriksa rilis terpasang lagi dan hanya mengonfirmasi proses anak supervisor yang aktif dan persis
serta pool worker yang diamati selama pemeriksaan tersebut. Berkas yang berubah,
admisi yang gagal, worker yang hilang, atau penghentian bersamaan menjaga alasannya tetap
secara eksplisit **unreported**. Daur ulang worker normal oleh karenanya dapat memperoleh kembali tanda terima
terverifikasi tanpa me-restart seluruh aplikasi. Pengubahan ukuran yang selesai sebagian
dapat mengonfirmasi anggota yang sebenarnya; kesiapan dan jumlah worker yang diminta tetap
menjadi pengamatan terpisah.

Generation yang usang atau tidak valid formatnya tidak dapat diselamatkan oleh PID positif. Owner
lama tanpa generation mempertahankan pembacaan berbasis PID mereka; aplikasi tanpa
PID utama tetap berstatus **unreported** hingga owner yang diperbarui dapat mengamati peluncurannya.
Pembaruan backend saja tidak dapat menciptakan bukti yang hilang ini. Untuk stack
terdistribusi, setiap replika fisik membawa generation dan tanda terimanya sendiri; baris agregat
tidak pernah menggantikan replika yang tidak tersedia.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Perintah read-only ini menggunakan model yang sama dengan Console. Exit `0` berarti pengamatan
yang tersedia menyelesaikan laporan; `2` berarti bukti tidak lengkap, termasuk rilis saat ini
yang tidak dilaporkan atau riwayat/inventaris yang tidak tersedia; `1` berarti kegagalan
perintah. JSON memisahkan `inventory`, `history`, dan `runningRelease` per stack.
JSON `list` dan `show` yang lebih lama mempertahankan `deployedOn` demi kompatibilitas dan mengidentifikasi
maknanya dengan `deploymentEvidence: "audit-history"`.

Saat bukti peluncuran hilang atau suatu instalasi mungkin telah berubah, gunakan **Inspect
installed files** pada baris Deployment state stack tersebut, atau `--inspect-installed` di
CLI. Ini adalah operasi read-only eksplisit yang tersedia bagi viewer; operasi ini tidak pernah
berjalan saat polling status dan tidak pernah me-restart aplikasi. Node mengikat
pembacaannya pada pengamatan owner terbaru atas proses, waktu mulai, dan titik masuk,
lalu melakukan hash pada arsip yang disimpan dan bootstrap saat ini. Controller mencocokkan
SHA-256 arsip **dan jumlah byte** terhadap setiap manifes proyek yang cocok.

Hasilnya memisahkan rilis dasar yang disimpan dari modifikasi yang terpasang.
Bootstrap yang berubah atau build framework berbeda yang dilaporkan berstatus **modified**. Artefak yang
digunakan ulang dapat cocok dengan beberapa rilis: semua kandidat tetap terlihat sebagai ambigu.
Bootstrap yang cocok hanyalah pemeriksaan instalasi sebagian; berkas lain dan memori yang dimuat
belum terbukti. Pengamatan disk tidak pernah membuat tanda terima peluncuran.
Arsip yang hilang, backend node yang tidak didukung, build stamp yang tidak tersedia, kesalahan katalog,
dan perubahan selama inspeksi tetap ditampilkan secara eksplisit, alih-alih menjadi
kecocokan palsu. JSON menambahkan koleksi `installed` terpisah tanpa mengubah
`runningRelease`; modifikasi, ambiguitas, atau inspeksi yang tidak lengkap juga keluar dengan kode `2`.

Inspeksi dibatasi: satu pemindaian per node, maksimal 32 handle aplikasi, delapan
arsip per instalasi, 512 MiB per arsip, dan 2 GiB input arsip per node.
Subproses arsip memiliki batas waktu sepuluh detik dan output terbatas; pekerjaan disk node
memiliki batas waktu 45 detik. Sebuah stack memeriksa maksimal 16 node dengan empat
permintaan konkuren dan melaporkan node mana pun yang dikecualikan oleh anggaran waktu. Instalasi
yang lebih besar atau sumber yang hilang memerlukan investigasi integritas terpisah. Tidak ada
jalur berkas, variabel lingkungan, atau konten arsip yang diterima dari viewer.

Label netral **History: test** berarti deployment yang tercatat. **Git:
publication recorded** berarti manifes mencatat hasil publikasi sumber yang positif.
**Git: unpublished source** berarti manifes mencatat hasil negatif, termasuk
sumber lokal secara eksplisit. **Git: unverified** berarti builder tidak dapat
memastikan publikasi. Label-label ini mendeskripsikan bukti sumber, bukan eksekusi pada
localhost, status unggahan artifact-store, atau ketersediaan server Git saat ini.

Build baru melakukan kueri terhadap branch dan tag origin yang dideklarasikan saat ini. Referensi remote
yang di-cache saja tidak dapat memastikan publikasi. Manifes yang lebih lama mempertahankan pengamatan
remote-tracking yang lebih lemah yang dibuat oleh builder-nya; memperbarui Console tidak
memperkuat atau menulis ulang tanda terima tersebut. Bangun ulang untuk mendapatkan pengamatan baru.
Kebijakan stack `requireOnRemote` yang ada tetap mengevaluasi hasil yang tercatat
sehingga pembaruan tidak secara diam-diam membatalkan keabsahan rilis yang disematkan atau rollback.

Konfigurasi yang diimpor mempertahankan namespace runtime-nya. Status deployment menggabungkan
namespace tersebut ke proyek/stack kanonis dan memilih catatan terbaru.
Catatan yang berkonflik atau stempel waktu yang tidak valid tetap menjadi ketidakpastian eksplisit; tidak diperlukan
pendaftaran proyek tambahan.

Titik masuk `@omnitron-dev/omnitron/release-reading` yang aman untuk peramban mengekspor
`readReleaseDeploymentState`, `stackDeploymentHistory`, dan
`readSourcePublication` untuk klien lain. Titik masuk ini menyusun API stack dan
audit yang ada tanpa melakukan provisi, menjalankan, menghentikan, atau men-deploy apa pun.

## Identitas dependensi {#dependency-identity}

Untuk pengembangan SDK lokal, jalankan `omnitron sdk init` untuk memasang atau memperbarui hook pnpm yang dikelola. Override `file:` dan `link:` relatif diselesaikan dari workspace konsumen dalam profil pengembangan, termasuk dependensi transitif. Gunakan `omnitron sdk registry` untuk paket yang diterbitkan atau `omnitron sdk vendored` untuk arsip yang di-commit.

Bundel lokal membawa paket workspace dan override arsip `file:` lokal.
Bundel ini meminta override efektif dari pnpm, memvalidasi nama paket setiap arsip,
dan mencatat versi serta SHA-256-nya di `BUNDLE.json`. Tujuan memasang
byte yang sama persis. Arsip yang hilang atau arsip di luar workspace sumbernya
menggagalkan build alih-alih secara diam-diam memilih paket yang diterbitkan. Salinannya
diverifikasi lagi sebelum bundel diselesaikan; mengubah arsip selama pengemasan
menggagalkan build. Isi arsip, konfigurasi resolusi, dan lockfile juga
berpartisipasi dalam build cache aplikasi, termasuk penggantian versi yang sama.

Dependensi langsung dan dependensi opsional menggunakan override yang sama seperti konsumen
transitif. Override versi registri juga dipertahankan. Biner khusus platform
dipasang pada tujuan; pohon `node_modules` macOS tidak pernah disalin ke
Linux. Setelah menerbitkan dependensi ke npm, perbarui versi dan lockfile-nya,
hapus override arsip lokalnya, dan verifikasi instalasi bersih sebelum deployment.

### Memverifikasi dependensi dari registri {#promoting-a-dependency-from-npm}

Untuk rilis Xec atau Kysera yang terkoordinasi, bandingkan setiap versi persis dengan
SHA-512 yang disimpan oleh penerbit. Unggahan yang diterima, tag distribusi, dan
tarball yang dapat diunduh dapat menjadi terlihat pada waktu yang berbeda. Unduh berdasarkan nama
paket dan versi persis dari cache baru untuk menguji indeks yang sama seperti
instalasi. Jika pembacaan ini mengembalikan `ETARGET` setelah npm menerima unggahan, simpan
tanda terima asli dan coba ulang pembacaan seiring pembaruan indeks registri.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Bandingkan SHA-512 dari byte yang diunduh dengan integritas registri
maupun tanda terima persiapan. Setelah seluruh batch cocok, perbarui
manifes dan lockfile secara bersamaan. Pertahankan pengecualian minimum-release-age apa pun
agar terbatas pada versi paket persis yang terverifikasi. Jalankan dua build dari
checkout bersih terpisah dengan executable Node, versi pnpm, dan target yang sama.
Bandingkan runtime, arsip aplikasi, dan aset statis, lalu uji
admisi arsip yang dihasilkan terhadap runtime target. Pendaftaran rilis langsung
tetap merujuk pada digest aslinya.

### Mengikuti transfer jarak jauh {#following-a-remote-transfer}

Buka **Deployments** di workspace proyek atau jalankan
`omnitron --json stack progress <project> [stack]`. Setiap permulaan stack jarak jauh
menetapkan satu ID operasi untuk provisi dan pengiriman di seluruh node-nya.
Perluas **Transfer details** untuk menyalin ID tersebut, stempel waktu, atau rilis yang dipilih.
Dua stack yang berbagi host dan nama aplikasi memiliki pengamatan terpisah.
Laporan terbaru untuk setiap stack, node, dan aplikasi disimpan di memori
controller. Controller versi sebelumnya mungkin menyediakan laporan tanpa identitas workspace.
Console menyimpannya di balik kontrol eksplisit. Gunakan **Audit** untuk permulaan yang
tercatat dan **Releases** untuk bukti artefak mana yang dimuat oleh suatu proses.

## Memvalidasi checkout sumber tertaut {#validate-linked-source-checkouts}

Aplikasi pengembangan dapat berbagi checkout Omnitron yang berdekatan. Pembuat
rilis mereproduksi tata letak relatif tersebut dengan klon bersih dari commit yang disematkan.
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
tautan yang terpasang dan manifes paket ada. Dependensi yang diterbitkan tidak memerlukan
tata letak checkout berdekatan. Jangan ganti validasi ini dengan jumlah tautan yang
diizinkan: menambahkan modul framework tidak mengubah apakah suatu tata letak dapat direproduksi.

## Verifikasi sistem yang di-deploy {#verify-the-deployed-system}

Sebuah atestasi mencatat apa yang diukur oleh probe mengenai suatu rilis pada stack tertentu.
Keberhasilan build saja tidak membuktikan bahwa aplikasi yang di-deploy berjalan dengan baik.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` menyiapkan probe milik rilis tersebut pada node milik stack dan menjalankannya
di bawah lease deployment-nya. Proyek menyediakan implementasi probe-nya sendiri.
Daemon mencatat hasil beserta asal-usul sumber probe tersebut.

Untuk mengirimkan hasil yang sudah dikumpulkan sebelumnya:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Gunakan satu mode input: `--on-node` atau `--from`. Daemon memeriksa kebaruan atestasi
terhadap riwayat deployment. Kegagalan probe yang tercatat tetap berstatus
gagal; menyimpan hasilnya tidak mengubahnya menjadi gate yang lolos.

## Memindahkan rilis antar-mesin {#move-a-release-between-machines}

Konfigurasikan `releaseStore` pada konfigurasi daemon dan simpan kredensialnya
di dalam vault. Perintah transfer menggunakan artifact store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Perintah pull memeriksa rilis yang diterima sebelum menjadikannya tersedia secara lokal.
`--root <dir>` mengubah root rilis lokal. `push --repair` menulis ulang objek
ketika store ditemukan rusak; ini adalah operasi perbaikan eksplisit.

### S3 privat pada node build {#private-s3-on-a-build-node}

Satu bucket S3 dapat melayani builder pada mesin yang berbeda. Gunakan endpoint HTTPS-nya ketika builder dapat menjangkaunya secara langsung. Untuk layanan MinIO yang terikat pada loopback, konfigurasikan builder pada host penyimpanan dengan endpoint lokalnya. Pada builder lain, tambahkan rute SSH ke bucket yang sama dalam konfigurasi daemon. Omnitron menggunakan Xec untuk membuka soket penerusan privat untuk setiap transfer. CLI, build job, dan Console menggunakan konfigurasi yang sama.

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

Akun layanan SSH hanya memerlukan penerusan lokal ke alamat loopback numerik dan port yang dideklarasikan. Batasi kuncinya hanya ke tujuan tersebut. Biarkan sesi shell, penerusan agen, PTY, dan penerusan jarak jauh tetap dinonaktifkan. Kunci privat terenkripsi dapat menyebutkan entri vault pada `ssh.passphrase`. Sebelum mengaktifkan rute, verifikasi sidik jari server SSH melalui registrasi node atau saluran tepercaya lainnya. Kunci S3 mengontrol akses secara independen. Batasi cakupan writer ke objek proyeknya dan berikan reader hanya akses yang diperlukan untuk mengambil rilis terverifikasi.

Jalankan `omnitron release preflight` atau buka **Releases → Build a release** untuk melihat tujuan yang dikonfigurasi. Inspeksi ini membaca konfigurasi. Konfirmasikan pengiriman aktual dengan memublikasikan rilis yang sudah diperiksa, melakukan pull pada host lain, dan membandingkan SHA-256 indeks. Rute SSH yang tertutup membatalkan transfer. Mengulangi operasi akan memeriksa indeks S3. Endpoint loopback pada mesin berbeda mengarah ke layanan yang terpisah kecuali rutenya dikonfigurasi. Tingkatkan semua klien yang berpartisipasi sebelum memperkenalkan konfigurasi SSH opsional atau menulis indeks format 2 ke bucket bersama.

Untuk store bersama, terbitkan kredensial writer independen untuk setiap awalan proyek dan kredensial baca-saja untuk konsumennya. Berikan writer izin conditional PUT dan GET pada objek proyeknya. Simpan identitas administratif pada host penyimpanan. Validasi akses dengan rilis sintetis sebelum menetapkan profil kerja. Reader harus gagal menulis, builder harus gagal menulis ke awalan proyek lain, dan GET anonim terhadap indeks yang diketahui harus gagal. Bandingkan digest indeks aktual dan byte arsip setelah pull pada setiap host yang berpartisipasi serta setelah transfer yang terputus.

Akun OpenSSH khusus penerusan dapat menggunakan `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>`, dan `MaxSessions 0`. Nonaktifkan penerusan soket Unix dan penerusan balik, penerusan agen, X11, serta alokasi PTY untuk akun ini. Terbitkan kunci terpisah per node dan buat kunci publik yang diotorisasi dapat dibaca oleh akun tersebut. Konfirmasikan kebijakan `sshd -T -C` yang efektif dan uji tujuan yang diizinkan maupun yang ditolak. Simpan kredensial SSH dan kredensial S3 di dalam vault node masing-masing.

Periksa dukungan keamanan server S3 serta kompatibilitasnya dengan penulisan bersyarat. Image MinIO Community yang diarsipkan dari September 2025 menerima penulisan unsigned-trailer yang dipalsukan dalam kondisi yang didokumentasikan dalam advisori vendor. Bucket yang terisolasi dan jaringan privat tidak memverifikasi tanda tangan permintaan. [Advisori keamanan MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Mempertahankan artefak yang dapat dipulihkan {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Tanpa `--yes`, prune melaporkan apa yang akan dihapusnya. Pemangkasan terapan melindungi
rilis yang disebutkan oleh catatan deployment terbaru. Jika riwayat tersebut tidak tersedia
atau rilis yang tercatat tidak memiliki identitas, pemangkasan terapan normal akan menolak berjalan. Perlindungan
ini tidak mengatestasi identitas proses saat ini; pertahankan artefak pemulihan secara
eksplisit dan selidiki deployment di luar jalur sebelum penghapusan.

Mempertahankan artefak hanyalah satu bagian dari pemulihan. Aplikasi sebelumnya
harus tetap kompatibel dengan skema saat ini. Lihat
[Kesiapan produksi](../deployment/production-readiness.md).

## Integrasi alat proyek {#project-tool-integration}

Probe khusus aplikasi dan alat akun berada di dalam repositori
aplikasi. Omnitron menyediakan transport node, koordinasi deployment, dan
alamat kontainer.

Lingkungan kontainer menggunakan `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER`, dan `<PROJECT>_GATEWAY_CONTAINER`. Namespace
berasal dari nama proyek yang terdaftar, diubah menjadi huruf kapital dengan tanda baca diganti
menjadi garis bawah. Nilainya menggunakan awalan kontainer aktual milik stack. Oleh karena itu, proyek
bernama `sample` menerima `SAMPLE_PG_CONTAINER`, meskipun kontainernya
menggunakan awalan kustom.

Kontrak ini memungkinkan aplikasi privat tetap menjadi lingkungan uji integrasi
tanpa menjadikan identitasnya bagian dari framework.

Alat TypeScript sisi operator dapat mengimpor `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle`, dan
`StackInfrastructureManager` dari `@omnitron-dev/omnitron/operations`.
Ini adalah entry point server/CLI: jauhkan dari bundle browser dan biarkan
daemon menyimpan kredensial transport di dalam vault-nya. CLI reguler dan Pipeline Console
tetap menjadi antarmuka untuk menjalankan dan melacak deployment.

### Verifikasi tanda terima deployment {#deployment-target}

Sebuah Pipeline dapat selesai dengan sukses setelah men-stage build. Untuk mengetahui apakah Pipeline
tersebut juga mengaktifkan aplikasi yang dimaksud, periksa target yang tersimpan dan
tanda terima eksekusi secara terpisah. Helper di dalam
`@omnitron-dev/omnitron/deployment-target` menjawab tiga pertanyaan.

| Pertanyaan | Pemeriksaan |
| --- | --- |
| Apakah ini rute yang dimaksud? | `registeredDeploymentTarget` membaca `OMNITRON_DEPLOYMENT_TARGET` dari satu langkah Xec tanpa syarat, tanpa percobaan ulang atau dependensi. Target mengikat proyek, stack, ID node, commit operator, revisi, dan digest artefak. Node harus cocok dengan langkah tersebut. |
| Apakah ini permintaan yang telah ditinjau? | `matchesDeploymentRequest` membandingkan ID run dan Pipeline, revisi definisi yang diharapkan, target, serta digest tinjauan opsional. Run yang diparameterkan tidak dapat memenuhi syarat. |
| Apakah proses tersebut melaporkan aktivasi? | `deploymentConfirmed` mensyaratkan keberhasilan untuk run dan satu langkah Xec tersebut, kode keluar nol, dan baris JSON akhir yang hanya berisi `status: "confirmed"` serta `deployment` yang cocok. |

Gunakan `checkedDeploymentCatalog` pada dua hasil pertama dari penemuan bercakupan.
Fungsi ini menolak baris yang tidak terkait dari controller lama yang mengabaikan cakupan.
Rute yang tersimpan tidak memberikan otoritas apa pun. Untuk status proses saat ini, ikuti
[rilis yang sedang berjalan](#understand-what-is-built-and-what-is-running).

## Referensi perintah {#command-reference}

| Perintah | Tujuan |
| --- | --- |
| `omnitron release build <project>` | Bangun commit proyek dan runtime yang di-pin |
| `omnitron release list` | Daftar artefak controller dan riwayat deployment yang tercatat |
| `omnitron release status <project>` | Amati penempatan stack, status proses, dan riwayat deployment terpisah |
| `omnitron release show <id>` | Periksa commit, gate, dan artefak |
| `omnitron release attest <id>` | Catat hasil probe untuk suatu stack |
| `omnitron release push <id>` | Unggah ke artifact store yang dikonfigurasi |
| `omnitron release pull <id>` | Ambil dan verifikasi rilis yang tersimpan |
| `omnitron release prune` | Pratinjau atau terapkan retensi |

Gunakan `--help` pada suatu perintah untuk melihat kumpulan opsinya secara lengkap.

## Siapkan tanpa merusak rilis yang sedang berjalan {#prepare-without-damaging-the-running-release}

Instalasi aplikasi jarak jauh menggunakan direktori terpisah yang diidentifikasi berdasarkan versi paket dan digest artefak. Menginstal ulang suatu versi paket tidak menghapus direktori yang sedang berjalan saat ini. Transfer, validasi arsip, atau pemeriksaan target yang gagal akan membiarkan berkas aplikasi yang ada tetap pada tempatnya. Rilis terperiksa tidak pernah menginstal paket saat tiba. Jalur bundel pengembangan warisan eksplisit memiliki pemeriksaan instalasi dan engine terpisah; jalur tersebut bukan fallback untuk rilis terperiksa yang ditolak.

Tanda terima instalasi mencatat SDK dan payload aplikasi yang tidak berubah, identitas produsen dan konsumen, target eksekusi persis, serta pengikatan pemilik fisik. Menggunakan kembali tanda terima milik pemilik lain ditolak meskipun byte SDK-nya cocok. Persiapan tidak mengevaluasi modul aplikasi. Entri yang terinstal harus lulus pemeriksaan tanda terimanya sebelum introspeksi bootstrap atau eksekusi skrip; tanda terima yang hilang atau dimodifikasi tidak dapat secara diam-diam mengubahnya menjadi aplikasi pengembangan.

Untuk setiap node, semua artefak yang dipilih harus berhasil diinstal dan dimigrasikan sebelum menerbitkan definisi boot baru. Jika satu persiapan gagal, tidak ada kandidat pada node tersebut yang diaktifkan. Migrasi sebelumnya yang berhasil mungkin sudah di-commit: ini bukan transaksi lintas basis data aplikasi. Gunakan perubahan skema yang kompatibel ke belakang dan cadangan basis data yang terverifikasi.

Penerbitan mempertahankan definisi aplikasi di luar deployment yang dipilih, memperbarui jalur rilis dari kontrak pemutakhiran host eksplisit sambil mempertahankan hook-nya, dan menulis berkas boot privat melalui penggantian berkas atomik. Snapshot registrasi privat di node mendukung pemulihan konfigurasi sebelumnya setelah kegagalan penerbitan/registrasi. Penerbitan multi-berkas dapat terinterupsi; preflight pemutakhiran host menolak konfigurasi yang tidak konsisten. Pemulihan konfigurasi itu sendiri tidak membuktikan proses yang berjalan telah di-rollback; periksa kesehatan aplikasi dan hasil deployment.

### Bangun mendahului checkout yang sedang berjalan {#published-source}

Misalkan sebuah checkout terdaftar yang bersih harus tetap berada di revisi A sementara cabang yang diterbitkannya siap untuk revisi B. Untuk satu operasi `xec update stack-auto`, letakkan objek `publishedSource` di bawah `builder` dalam kebijakan privat terpisah. Objek ini menerima tepat tiga kolom.

| Kolom | Bukti yang diperlukan |
| --- | --- |
| `localCommit` | SHA lengkap dari A. Cabang yang sedang di-checkout, ref cabang lokalnya, dan HEAD harus sesuai. |
| `commit` | SHA lengkap dari B, komit berbeda yang merupakan turunan dari A. Ref pelacakan remote lokal dan cabang yang diiklankan oleh remote harus sama-sama menunjuk ke B. |
| `remoteSha256` | SHA-256 huruf kecil dari URL fetch yang disetujui, tanpa baris baru di akhir. Remote harus memiliki satu URL fetch dan satu URL push yang identik. |

Penerbit membangun snapshot bersih dari ref pelacakan yang terverifikasi, membiarkan checkout terdaftar dan dependensinya tetap di tempatnya. Perubahan pada salah satu revisi atau remote sebelum pengiriman memblokir pembaruan. Pertahankan kebijakan yang sama untuk peninjauan, persiapan, aktivasi, dan rekonsiliasi setelah balasan yang hilang. Perubahan cabang di kemudian hari tidak dapat memberi tahu Anda apakah operasi yang dikirim telah berjalan. Periksa tanda terimanya sebelum mengambil keputusan lain.

Mode ini mengecualikan `--watch`. Hilangkan `publishedSource` untuk mengikuti cabang lokal. Untuk serah terima backend, verifikasi secara terpisah setiap [tanda terima mount historis](./backend-handoff.md#historical-mounts).

### Pengujian selektif, build penerbit, dan bundel offline {#selective-tests-and-issuer-builds}

- **Pratinjau dan eksekusi pengujian selektif:** tinjau gerbang pengujian mana yang akan dijalankan oleh build pada revisi yang disematkan sebelum memulainya:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (meneruskan `--test-scope <digest>` yang dikembalikan akan mengikat build ke pilihan persis tersebut; perhatikan bahwa shallow clone tanpa riwayat `--test-base` tidak dapat membuktikan set yang terdampak). Proyek yang mengimplementasikan gerbang selektif mengekspos
  `scripts/gates.mjs --only=...`. Stack yang mengimpor artefak produsen juga dapat memberlakukan `release.requiredProducerGates` di `StackReleaseRequirements`.
- **Build penerbit dan bundel registri offline:** delegasikan pembuatan rilis ke node penerbit terdaftar dengan `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (atau periksa rencana build dengan `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Untuk build penerbit Linux x64 tanpa akses registri langsung, sediakan mirror offline terverifikasi melalui `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verifikasi subpohon web offline dan `sourceStamp` native:**
  `inspectReleaseArtifact` memverifikasi `subtree: { directory, manifestSha256, artifactSha256 }`
  untuk build web statis maupun `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) untuk artefak native.
- **Adopsi SDK ter-vendor dan persiapan rollback:** lakukan vendor revisi Omnitron yang bersih
  dengan `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  dan adopsi melalui `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Sebelum mengalihkan stack konsumen ke rilis SDK registri baru, siapkan
  snapshot rollback-nya dengan `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Kumpulan aset statis yang tidak dapat diubah {#immutable-static-asset-pools}

Untuk mencegah `ChunkLoadError` saat pengguna mempertahankan tab terbuka lintas deployment frontend, pertahankan aset ber-hash sebelumnya di kumpulan aset immutable host pada
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Setiap permintaan mendeklarasikan pemilik `(project, stack, app)` dan manifes SHA-256 direktori lengkap. Penerbitan menolak tabrakan URL dengan byte yang berbeda, mencatat manifes tertunda yang tahan lama untuk pemulihan dari crash, dan menyajikan respons `404` asli dengan `Cache-Control: no-store` untuk aset yang tidak ada (tidak pernah menggunakan fallback HTML SPA). Skrip deployment sisi server dapat menggunakan `RemoteDeployer.carryPreviousBuildForward`
(tercakup pemilik), `immutableAssetsRoot(owner)`, dan `publishLocalAssets` dari
`@omnitron-dev/omnitron/operations`.

### Tahapkan gateway saat situs lama melayani lalu lintas {#prepare-gateway}

Untuk gateway langsung, minta penahapan selama pengiriman Files **pertama**.
Dari checkout pengontrol yang telah dibangun dengan kebijakan aplikasi yang ditinjau, berhenti
pada persiapan untuk memeriksa hasilnya sebelum beralih.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Persiapan memverifikasi pohon kandidat sementara situs asli tetap aktif.
Persiapan yang sudah ada mempertahankan input aslinya. Saat aktivasi,
transisi `preserve` memeriksa infrastruktur yang berjalan serta pohon sumber dan target yang telah ditinjau. Pengembalian juga memeriksa generasi yang dipilih.

Jika rilis mengubah satu modul OpenResty yang ada, kedua peer harus mendukung
`--stage-gateway-lua`. Sertakan opsi tersebut bersama `--stage-direct-gateway` pada
persiapan pertama. Hanya satu berkas reguler `lua/<name>.lua` dengan mode `0644`
yang boleh berubah di pohon yang di-mount. Direktori harus tetap di-mount baca-saja
di kontainer gateway yang sama.

Selama pemberhentian yang ditahan, penerima memverifikasi byte yang di-mount, menguji
konfigurasi, dan mengizinkan satu kali muat ulang setelah validasi. Penerima harus mengamati worker pengganti yang stabil di bawah master yang sama. Jika balasan hilang atau worker menyimpang, pertahankan kedua build, catatan pemberhentian, dan jurnal penerima. Rekonsiliasi operasi sebelum melakukan tindakan lain. Jangan ulangi muat ulang.

Jika unggahan gateway langsung ditolak sebelum penerbitan, CLI penerima keluar
dengan `GATEWAY_UPLOAD_REFUSED` dan mempertahankan jurnal penerima tanpa mengubah
pemilih aktif atau aplikasi yang berjalan. Baik pengontrol maupun CLI penerima
dapat meninjau satu kali percobaan ulang khusus statis:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hilangkan `--stage-direct-gateway` dan `--stage-gateway-lua` saat peninjauan dan percobaan ulang; Xec
memulihkan input penahapan asli dari jurnal persiapan. Peninjauan memverifikasi
permintaan asli, kedua pohon aplikasi yang terinstal pada penerima, pemilih
aktif, dan bukti penolakan (protokol 1 memeriksa satu unggahan tertolak yang belum tersentuh dengan ukuran arsip dan SHA-256 yang cocok; protokol 2 memverifikasi segel penolakan bertipe). Percobaan ulang hanya menahapkan pohon statis tanpa menginstal ulang aplikasi,
mengalihkan pemilih, atau memuat ulang gateway.

Untuk stack working-tree lokal dengan kontainer yang dipertahankan, lihat
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) untuk meninjau dan
mengatestasi satu perubahan `lua/*.lua` lokal terhadap komit Git dan berkas yang ter-mount aktif.

`omnitron fleet publish-assets` secara terpisah mempertahankan aset publik yang tidak dapat diubah.
Pilih satu ID node atau `--local` dan berikan `--request` dengan pemilik serta
inventaris sumber yang disematkan. Tanda terima melaporkan berkas yang ditambahkan dan digunakan kembali.
Hal ini dapat menjaga chunk ber-hash lama tetap tersedia bagi peramban selama peralihan.

Protokol deployment menggunakan perintah penerima tersembunyi yang dijalankan sebagai akun
layanan terdaftar dengan deskriptor arsip privat `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
batas 512 MiB) dan pemeriksaan identitas deskriptor sebelum penerbitan:
`omnitron fleet verify-published` memverifikasi kedua pohon aplikasi yang terinstal dan
bukti pemilik, `omnitron fleet probe-static` memeriksa akun layanan dan
direktori kunci privat, `omnitron fleet receive-static` mengalirkan dan memvalidasi
arsip melalui stdin, `omnitron fleet review-static` memeriksa bukti penolakan
secara baca-saja, `omnitron fleet select-static` memeriksa atau mengalihkan pemilih langsung,
dan `omnitron fleet gateway-operation` menangani penerbitan yang disetujui. Jalankan alur kerja
deployment yang ditinjau alih-alih memanggil worker ini secara manual. Lihat
[panduan pemutakhiran host](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md).

Untuk migrasi PostgreSQL aditif yang memerlukan penahapan rilis pengembalian SDK yang sama dan kompatibel (`xec recovery-handlers`), memverifikasi program migrasi CLI registri historis (`reviewRegistryCliRelease`), dan mengoordinasikan pemilik data PostgreSQL terdaftar (`xec migrate-release`), lihat
[Migrasi PostgreSQL aditif yang ditinjau](./migrations.md#reviewed-additive-postgres-migrations).

### Verifikasi pengaktifan daemon berikutnya {#verify-daemon-startup}

Sebelum pemutakhiran daemon terkontrol, Omnitron membandingkan inventaris yang sedang melayani dengan konfigurasi yang akan dimuat oleh daemon baru dari disk. Aplikasi yang hilang atau jalur rilis yang usang menggagalkan preflight sebelum menghentikan daemon. Executable Node aktual dari daemon yang di-fork diambil dan digunakan kembali untuk mulai ulang terkontrol, tanpa mengubah tautan Node global host. Pemutakhiran Systemd mempertahankan pengikatan runtime unit yang diambil. Pemeriksaan kesehatan khusus aplikasi harus lulus setelah pemulihan.

Node baru tanpa runtime menggunakan Node 22.23.4 secara default. Runtime yang ada tidak diganti secara global oleh deployment. Periksa kompatibilitas engine aplikasi dan gunakan konfigurasi runtime atau supervisor yang tercakup secara eksplisit saat memutakhirkan host yang menjalankan perangkat lunak lain.
