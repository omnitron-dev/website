---
sidebar_position: 1
id: "id/community/contributing"
slug: "/id/docs/community/contributing"
title: "Berkontribusi"
description: "Siapkan repositori sumber atau dokumentasi dan verifikasi perubahan yang terfokus."
locale: "id"
canonicalId: "community/contributing"
canonicalSha256: "8726291470933d8a"
---

# Berkontribusi {#contributing}

Omnitron mengelola dua repositori publik:

| Repositori | Isi |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, paket, supervisor, CLI, dan konsol web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Situs dokumentasi ini |

Setiap repositori memiliki manifes paket dan lockfile-nya sendiri. Pilih lokasinya secara independen. Pemeriksaan sumber dokumentasi menerima path ke checkout Omni yang diperoleh secara terpisah sebagai argumen eksplisit; situs web tidak menemukannya dari direktori induk. Ganti contoh path absolut di bawah ini dengan path Anda sendiri.

## Bekerja pada runtime {#work-on-the-runtime}

Gunakan [persyaratan runtime](../getting-started/installation.md#prerequisites) untuk paket yang Anda bangun serta versi pnpm yang dideklarasikan di `package.json` workspace.
Docker diperlukan untuk pengujian yang menggunakan layanan eksternal. [Periksa akses paket](../getting-started/package-registry.md#access) sebelum menginstal. Proyek ini merutekan paket platform dan dependensi pihak ketiga melalui registri Omnitron. Instalasi biasa tidak memerlukan akun.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Jalankan pemeriksaan paket yang relevan sebelum pemeriksaan workspace yang lebih luas:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

`pnpm -F @omnitron-dev/omnitron typecheck` milik Omnitron memeriksa implementasi Node.js dan setiap pengujian server. `typecheck:tests` menjalankan pemeriksaan yang kedua itu secara mandiri. Fixture server mempertahankan pengaturan ketat backend, dengan resolusi modul yang digunakan oleh Vitest. `pnpm -F @omnitron/console typecheck` memeriksa implementasi browser dan semua pengujian Console terhadap kontrak Prism dan browser yang sama. Perintah-perintah ini berjalan di job typecheck CI workspace.
Pengujian yang berhasil dieksekusi juga harus memenuhi tipe publiknya saat ini; jangan sembunyikan field fixture yang usang atau bukti yang hilang di balik cast.

Teruskan path pengujian langsung ke skrip pnpm, misalnya:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

`pnpm test` di root menjalankan suite workspace. `pnpm test:ci` memulai proyek Compose khusus, menjalankan suite tersebut, dan menghapus resource pengujiannya baik saat berhasil maupun gagal. CI menjalankan suite lengkap sebagai tambahan terhadap gerbang rilis dan keamanan yang terfokus; gerbang terfokus yang lolos tidak menggantikan eksekusi penuh. Untuk pengujian lokal berulang, gunakan `pnpm test:up` dan `pnpm test:down` sebagai gantinya. Suite yang didukung Redis juga menggunakan infrastruktur pengujian nyata di CI. `USE_MOCK_REDIS=true` adalah mode khusus unit yang eksplisit; Redis yang tidak tersedia tidak akan memilihnya secara diam-diam. Baca [Pengujian](../testing/index.md) untuk mengetahui perbedaan antara pengujian unit, integrasi, dan lintas-runtime.

## Memperbarui dependensi secara bersamaan {#update-dependencies-together}

Perbarui manifes dan lockfile di dalam checkout yang terisolasi, lalu build dan uji sebelum mengubah deployment yang sedang berjalan. Gunakan versi manajer paket yang disematkan di `package.json`; pnpm yang lebih lama tidak dapat membaca semua lockfile yang dihasilkan oleh pnpm 12.
Workspace menyimpan aturan resolusi, patch, dan izin skrip siklus hidup eksplisit di `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Tinjau migrasi versi mayor dan rentang peer. Override keamanan transitif lintas versi mayor memerlukan pemeriksaan kompatibilitas untuk API konsumen yang sebenarnya; mengubah resolusinya saja tidak membuktikan kompatibilitas. Pertahankan pemeriksaan rantai pasokan manajer paket dan tinjau pengecualian khusus versi. Jalankan pemeriksaan untuk jalur runtime, browser, dan CLI yang terdampak.

Workspace menggunakan tata letak pnpm hoisted yang dideklarasikan di `pnpm-workspace.yaml`.
Konfigurasi ini mengaktifkan arsip `bundledDependencies` standar untuk toolchain ekstraksi KB:
`ts-morph` beserta pohon dependensinya dikemas dari lockfile yang telah diuji. Ini menjaga implementasi glob yang telah dikoreksi tetap berada di dalam paket yang diterbitkan. Konsumen memilih tata letak instalasi mereka sendiri dan tidak memerlukan override workspace Omnitron. Instal ulang dengan `pnpm install --frozen-lockfile` saat mengubah tata letak workspace; konfigurasi manajer paket lokal tidak boleh menimpa tata letak yang terlacak.

Workspace menginstal kompiler TypeScript 7 native sebagai `@typescript/native` dan Compiler API yang kompatibel saat ini sebagai `typescript` melalui alias npm `@typescript/typescript6`. `tsc` menggunakan kompiler native; ESLint dan perkakas berbasis API menggunakan paket kompatibilitas. Keduanya adalah alat pengembangan, bukan persyaratan runtime bagi aplikasi.

`pnpm check:packages` mengemas setiap workspace publik dan memverifikasi bahwa semua ekspor, tipe, dan titik masuk perintah yang dideklarasikan tersedia di dalam arsip. CI menjalankannya setelah proses build. Tambahkan `--install-consumer /absolute/new/directory` untuk menguji arsip dalam tiga instalasi independen. Runtime CLI dan Lumen masing-masing menggunakan `npm install` biasa. SDK lengkap diinstal dari lockfile baru dengan `npm ci`.
Setiap instalasi memverifikasi arsip dan mengaudit dependensi produksinya.
Persiapan rilis mewajibkan audit tersebut dan pemeriksaan runtime publik, termasuk ekstraksi TypeScript serta penulisan/pembacaan jurnal SQLite. Audit yang tidak tersedia atau kerentanan yang dilaporkan akan menggagalkan persiapan; audit workspace yang bersih tidak dapat menggantikan pemeriksaan konsumen ini.

Ketika sebuah pustaka menyematkan dependensi pengembangan, cantumkan nama persisnya di `package.json#tsup.noExternal` dan gunakan daftar tersebut dalam build tsup. Pemeriksaan sumber menerima input build tersebut; pemeriksaan arsip menolak impor JavaScript atau deklarasi tipe yang masih memerlukan paket tersebut di mesin konsumen.

Netron React menyediakan deklarasi ESM dan CommonJS sekaligus. Paket pengujian menggunakan dukungan native `require(esm)` pada Node.js 22.12+ untuk kondisi entri CommonJS-nya. Validasi aplikasi konsumen terhadap artefak paket yang sama dan pastikan Titan teresolusi ke satu instans per aplikasi. Pertahankan lockfile, artefak, dan snapshot status sebelumnya untuk rollback. Eksperimen imutabel yang menyematkan runtime lebih lama memerlukan pendaftaran terpisah untuk lingkungan yang ditingkatkan; mengganti hash yang tercatat akan mengubah eksperimen alih-alih mereproduksinya.

Workspace Omnitron menyematkan Xec di manifes root-nya. Manifes paket dan lockfile yang di-commit mengidentifikasi setiap dependensi beserta integritasnya. Konfigurasi workspace mendeklarasikan override dan patch. Periksa rilis yang di-tag saat mereproduksi build yang lebih lama, termasuk arsip apa pun yang tercatat di bawah `vendor/`. Jalankan pemeriksaan dependensi dan paket konsumen saat memperbarui input ini; jangan menambahkan transport SSH kedua ke Omnitron.

Sejak Omnitron 0.4.13, pemulihan cadangan memerlukan kontrak kepemilikan eksekusi Xec Core 0.13.2. Persiapan rilis memeriksa baik dependensi aplikasi yang dideklarasikan maupun paket yang terinstal sebelum mengubah versi atau memulai build. Build terisolasi lokal mengulangi pemeriksaan tersebut setelah instalasi frozen.
Saat memperbarui kontrak tersebut, terbitkan paket Xec yang diperlukan dan perbarui lockfile sebelum persiapan; kontrak yang hilang akan gagal secara eksplisit. Arsip tersegel yang sudah ada tetap dapat diinspeksi atau diterbitkan tanpa membangunnya ulang. Driver repositori tetap berupa CLI terbit yang disematkan; biner Xec yang dibangun secara lokal bukanlah pengganti kontrak runtime terbit yang diperlukan.

Konsumen yang mengembangkan terhadap sumber Omnitron dapat menggunakan dependensi `link:` relatif ke dalam satu checkout. Jaga agar manifes dan override workspace-nya tetap selaras. Builder rilis mereproduksi tata letak tersebut dengan klon Git yang bersih dan memeriksa bahwa setiap tautan framework teresolusi ke dalam klon yang dipilih. Lockfile pnpm 12 berisi dokumen YAML terpisah untuk paket perkakas dan paket aplikasi; perkakas rilis membaca grafik pengimpor aplikasi di seluruh dokumen tersebut.

## Bekerja pada dokumentasi {#work-on-the-documentation}

Kloning situs web ke direktori pilihan Anda. Checkout Omni tidak diperlukan untuk menginstal, meninjau pratinjau, atau mem-build situs dengan renderer terbitnya:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Server pengembangan mencetak URL lokalnya. Jalankan pemeriksaan berikut dari root repositori situs web sebelum mengirimkan perubahan:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Build produksi menolak tautan halaman dan jangkar yang rusak. Uji pencarian terhadap build produksi dengan `pnpm serve`; indeks pencarian lokal dibuat selama proses build.

Pemeriksaan inventaris sumber juga memerlukan revisi sumber Omni yang tercatat di `src/data/api-index.json`. Untuk perubahan khusus prosa, perintah berikut membuat checkout sumber terpisah pada revisi tersebut. Jalankan perintah tersebut dari root situs web dan pilih tujuan yang belum digunakan untuk `OMNI_SOURCE_DIR`; tujuannya tidak harus berbagi direktori induk dengan situs web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Pemeriksaan inventaris ini tidak mengharuskan instalasi atau build runtime Omni.
Untuk checkout sumber yang sudah ada, atur `OMNI_SOURCE_DIR` ke path absolutnya dan verifikasi commit-nya dengan `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` sebelum menjalankan `pnpm check:source "$OMNI_SOURCE_DIR"` dari root situs web.

Pemeriksaan ini membandingkan inventaris, perintah CLI, subpath paket, nilai default, nama layanan, dan cakupan katalog dengan sumber. Pemeriksaan ini juga memverifikasi indeks API yang dihasilkan terhadap commit persis dari checkout tersebut. Namun, pemeriksaan ini tidak membuktikan bahwa setiap contoh dokumentasi berjalan; eksekusi contoh yang Anda ubah.

Saat mendokumentasikan API publik yang lebih baru, atur `OMNI_SOURCE_DIR` ke checkout platform yang bersih dan sudah di-commit yang memuat perubahan tersebut. Dari root situs web, jalankan `pnpm docs:api "$OMNI_SOURCE_DIR"` dan tinjau indeks yang dihasilkan bersama perubahan panduan. Push commit Omni yang persis tersebut sebelum melakukan push situs web: CI akan melakukan checkout terhadapnya sebelum memverifikasi dokumentasi, dan tautan deklarasi mengarah ke sana. Revisi sumber yang belum dipublikasikan akan gagal saat checkout dengan `upload-pack: not our ref`; push sumber yang telah ditinjau dan jalankan ulang pemeriksaan tanpa mengubah pin. Renderer situs dan contoh langsung tetap menggunakan versi Lumen dan Prism terbit yang ada di lockfile situs web.

## Menulis halaman yang bermanfaat {#write-a-useful-page}

Nyatakan hasil yang dicapai dan prasyaratnya terlebih dahulu. Gunakan nama berkas lengkap untuk contoh yang dapat dijalankan dan beri label kutipan sebagai kutipan. Jelaskan nilai default konfigurasi, error, perilaku siklus hidup, dan langkah operasional berikutnya jika hal tersebut memengaruhi pembaca.

- Gunakan sentence case, bahasa kode eksplisit, dan tautan relatif.
- Jaga agar referensi pihak ketiga relevan dengan dependensi atau integrasi yang sebenarnya.
- Gunakan nama contoh yang netral dan domain contoh yang dicadangkan.
- Tautkan ke path sumber publik yang dapat diresolusi oleh checkout baru.
- Tandai proposal sebagai **Design RFC** dan bedakan dari API yang sudah dirilis.
- Tambahkan halaman ke `src/data/sidebars.json` agar pembaca dapat menemukannya.

## Mengubah kode {#change-the-code}

Ikuti konvensi paket yang sudah ada dan instruksi repositori. Selama refactoring, hapus implementasi, alias, dan pemanggilnya yang sudah digantikan dalam perubahan yang sama. Perbarui ekspor publik, pengujian, dan dokumentasi secara bersamaan, serta dokumentasikan migrasinya saat kontrak publik berubah. Untuk perbaikan bug, tambahkan pengujian regresi yang menguji perilaku yang gagal tersebut.

Pertahankan impor khusus tipe secara eksplisit dan gunakan ekstensi `.js` untuk impor ESM relatif. Gunakan konfigurasi lint dan pemformatan milik repositori.

## Mengirimkan perubahan {#submit-a-change}

Buka pull request yang terfokus di repositori yang Anda ubah. Jelaskan masalahnya, perilaku yang dihasilkan, dan pemeriksaan yang benar-benar Anda jalankan. Tautkan PR dokumentasi terkait jika kode dan panduan perlu diubah bersama.

Gunakan judul commit konvensional yang deskriptif, seperti
`fix(titan-cache): invalidate tagged entries` atau
`docs(netron): explain HTTP startup`.

## Proses rilis {#release-process}

Repositori ini menggunakan Xec sebagai mesin skripnya. Jalankan resep yang sudah
di-commit melalui CLI yang dipin dan diinstal oleh `pnpm install --frozen-lockfile`;
`pnpm release` adalah titik masuk yang sama dengan `pnpm exec xec release`. Tidak
diperlukan publisher sementara atau pengaturan shell pribadi.

Implementasinya berada di `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce`, dan `update`. Perintah-perintah ini mendaftarkan
opsi, argumen, dan subperintah pembaruannya secara langsung dengan Xec; tidak ada
parser argumen kedua atau skrip rilis alternatif. Gunakan
`pnpm exec xec release --help`, `pnpm exec xec update --help`, atau `--help`
untuk subperintah tertentu. Opsi yang tidak dikenal, argumen tambahan, dan
operasi rilis yang bertentangan akan gagal sebelum tindakan dijalankan.

Dari branch `main` yang bersih, pilih `VERSION` stabil yang belum digunakan dan
catat perubahannya di bawah `## [Unreleased]` pada `CHANGELOG.md`. Periksa
inventaris paket dan rencananya.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Dry run memeriksa ketersediaan tag jarak jauh dan paket tanpa memesan versi
tersebut. Untuk rilis lengkap, publisher yang ditunjuk menjalankan perintah
berikutnya di host operator. **Perintah ini melakukan push terhadap source dan
tag, memublikasikan paket, serta membuat rilis GitHub.** Layanan yang sedang
berjalan tidak akan disentuh.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` meminta persiapan Linux di GitHub dan menunggu job CI source yang
diwajibkan pada commit yang tepat. Xec memverifikasi batch yang disegel dan
tag sebelum publisher lokal dapat mengunggah. Tanda terima akhir `complete: true`
menyusul setelah pemeriksaan arsip, versi, revisi Git, dan catatan rilis.
`--published` membandingkan metadata registri publik dengan tag GitHub dan
inventaris secara independen dari arsip lokal.

### Persiapan secara lokal {#prepare-a-release-locally}

Untuk persiapan lokal terpisah dan publikasi di kemudian hari, mulailah dengan
commit source yang tepat.

```sh
pnpm exec xec release <version> --prepare
```

Perintah ini melakukan commit terhadap versi publik yang tersinkronisasi,
membangun dan memeriksa arsip paket dalam ekspor source yang terisolasi, serta
membuat tag beranotasi lokal setelah penerimaan konsumen. Publikasi menggunakan
arsip yang telah diterima tersebut. Perbandingan build independen, CI, serta
transisi/rollback native termasuk dalam kualifikasi runtime terpisah di bawah
ini; publikasi npm tidak memerlukan kualifikasi tersebut atau mengaktifkan
suatu instalasi.

Produsen membangun dan membekukan runtime-nya satu kali. Xec mengemas setiap
paket publik satu kali, menambahkan provenans source-nya yang tepat,
memvalidasinya, dan menyimpan batch imutabel yang dihasilkan sebelum penerimaan
konsumen. Pemeriksaan konsumen membaca byte arsip yang sama tersebut;
pemeriksaan itu tidak pernah mengemas pengganti. Kontrak ini memerlukan Xec Ops
yang telah dipublikasikan. Untuk Omnitron 0.4.39, workspace dan CLI memin paket
Xec yang kompatibel pada `^0.13.10`. Pertahankan lockfile yang sudah di-commit.

Jika penerimaan gagal, ulangi `--prepare` dari commit bersih dan input yang sama.
Xec memverifikasi `producer.json` dan setiap arsip, lalu menjalankan penerimaan
dalam snapshot khusus source yang baru. Proses ini menginstal alat verifikasi
tetapi tidak membangun ulang produsen. Berkas `release.json` akhir baru ditulis
setelah penerimaan dan pembersihan berhasil. Input yang berubah atau arsip yang
rusak merupakan penolakan eksplisit, bukan cache miss yang secara diam-diam
memulai build lain.

Kualifikasi runtime memverifikasi build pertama yang diterima dan melakukan satu
build lagi dari checkout baru dan instalasi yang dibekukan. Oleh karena itu,
persiapan dan kualifikasi runtime menggunakan dua clean build independen secara
total. Keduanya menggunakan commit, versi Node, platform, arsitektur, pnpm yang
dipin, dan kebijakan build yang sama, dengan pembacaan cache build
dinonaktifkan. Lingkungan diganti secara eksplisit alih-alih ditumpuk:
pengaturan sistem/alat/cache yang diperlukan dan input Vite publik dipilih;
otoritas daemon dan kredensial Turbo di lingkungan sekitar dikecualikan. Tanda
terima mengikat digest lingkungan dan konfigurasi, lockfile yang dibekukan,
serta penutupan driver Xec yang terinstal tanpa mencatat nilai kredensial.
`NODE_OPTIONS` dapat menetapkan batas sumber daya dan diagnostik, tetapi tidak
boleh menyuntikkan loader eksternal ke dalam produsen. Kedua produsen
menjalankan build dependensi yang tertunda di bawah kebijakan pnpm yang sudah
di-commit tanpa memulihkan cache efek samping native. Runtime yang disegel,
Console, dan arsip paket yang dinormalisasi harus cocok. Bukti persiapan yang
hilang, berubah, atau tidak kompatibel akan menghentikan kualifikasi. Job CI dan
native tetap melakukan build spesifik targetnya sendiri. Gerbang mandiri
`pnpm check:reproducibility` melakukan dua build baru apabila tidak ada
persiapan yang diberikan.

Di dalam setiap build workspace, `pnpm build` meminta `build` dan `build:titan`
dalam satu grafik Turbo, sehingga prasyarat bersama berjalan satu kali sementara
urutan yang dideklarasikan tetap diberlakukan. Job pengujian workspace lengkap
menyelesaikan build tersebut sebelum menjalankan `pnpm test:ci --only` dengan
`TURBO_FORCE=true`: setiap pengujian paket normal dijalankan tanpa memulihkan
hasil cache, dan prasyarat build-nya sudah tersedia. Perintah pengembang biasa
`pnpm test:ci` tetap membangun prasyarat. Perubahan ini menghilangkan pekerjaan
duplikat; durasi waktu rilis bergantung pada eksekusi lokal dan jarak jauh yang
selesai.

Job reprodusibilitas CI menginstal workspace yang dibekukan sama persis ini
sebelum menjalankan `pnpm check:reproducibility`, yang memanggil mesin Xec yang
dipin. Runner baru tidak bergantung pada Xec yang terinstal secara global atau
output build milik job lain.

Jalankan kualifikasi runtime untuk transisi instalasi terkelola:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` hanya melakukan push pada branch source yang tepat untuk CI;
hilangkan opsi ini apabila publikasi Git ditangani secara terpisah. Perbandingan
build independen, CI, dan transisi/rollback native berjalan secara bersamaan.
`.xec/release-policy.mjs` memilih eksekutor CI dan versi Node yang tepat.
Repositori ini menggunakan GitHub Actions; deployment aplikasi tidak memerlukan
GitHub.

Kualifikasi mengikat setiap hasil ke commit kandidat, backend sebelumnya,
kebijakan, dan versi Node build. Kualifikasi ini mewajibkan semua job CI yang
dikonfigurasi serta transisi dan rollback native pada setiap Node yang
dikonfigurasi. Pemeriksaan ini mengizinkan pembaruan runtime; penerimaan npm saja
tidak memenuhinya. Respons workflow dispatch yang hilang direkonsiliasi oleh
intensi yang tersimpan; mengulang perintah tidak mengirimkan duplikat. Eksekusi
native yang gagal tetap berstatus gagal. Periksa terlebih dahulu sebelum
mencoba ulang eksekusi GitHub secara eksplisit; Xec mengamati percobaan barunya
saat kualifikasi dilanjutkan.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Bukti persiapan disimpan di bawah
`.release-artifacts/qualification/<commit>/preparation/`: `BUILD.json` milik
runtime mencatat produksi, sementara `PREPARATION.json`, `sdk/`, dan
`sdk-inventory.json` difinalisasi hanya setelah Xec menyegel batch yang
diterima. `BUILD.json` saja bukanlah otoritas penerimaan konsumen atau
publikasi. Direktori kualifikasi menyimpan `qualification.json` berisi bukti
setiap tahap, ditambah `QUALIFICATION.json`, arsip runtime, dan arsip SDK dari
build independen yang diterima. Saat dilanjutkan, tahap yang telah selesai
diverifikasi ulang dan digunakan kembali. Direktori build parsial bukanlah tanda
terima yang selesai. Mengulang `--qualify` akan melanjutkan kualifikasi runtime
ini; perintah ini tidak memublikasikan paket.

`pnpm exec xec release <version> --status` memeriksa arsip npm yang diterima dan
tanda terima publikasi tanpa build, pengiriman workflow, atau perubahan tanda
terima. Perintah ini melaporkan kesiapan publikasi, bukan kesiapan aktivasi
runtime.

CI native menyimpan runtime Linux aktual yang telah diuji. Xec mengunduhnya,
memverifikasi source, eksekusi, percobaan, checksum arsip, dan digest
runtime-nya, lalu mengekstraknya dengan validator arsip Omnitron. Untuk
menggunakan volume build eksternal, letakkan checkout rilis, direktori
sementara, dan cache pengelola paket di volume tersebut. Di Unix, Xec mewajibkan
`.release-artifacts` dan direktori versinya berupa direktori nyata yang dimiliki
oleh operator rilis dengan mode `0700`. Selesaikan dari checkout tersebut dengan
`origin` mengarah ke repositori proyek.

Persiapan paket menguji CLI dan Netron React bersama-sama, SDK publik lengkap,
serta Lumen secara mandiri. Pemeriksaan SSR, MCP, dan browser Lumen menggunakan
paket yang terinstal beserta dependensi opsionalnya. Periksa `release.json`,
digest SHA-512, dan `NOTES.md` di bawah
`.release-artifacts/<version>/<commit>/`.

Publikasikan batch yang telah disegel:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

Publikasi memverifikasi inventaris arsip yang diterima, tanda terima produsen
dan penerimaan kanonis, commit source, resep, kebijakan, dan lockfile
dependensi. Penerimaan yang hilang, pembersihan yang tidak lengkap, atau bukti
yang berubah akan mencegah publikasi. Proses ini tidak mengulang build,
pemeriksaan konsumen, atau hashing pohon runtime; proses publikasi dapat
menggunakan versi Node atau lingkungan yang berbeda dari produsen yang
tercatat.

Hanya publisher terkelola yang dapat mengunggah arsip yang disegel. Workflow
GitHub mengunduh dependensi secara anonim dan tidak dapat melakukan publikasi.
Operator lokal memerlukan push CI source yang berhasil untuk revisi yang tepat
pada `main`, bahkan untuk batch yang disiapkan secara terpisah.

### Akses registri dan pemulihan {#browser-approval-for-a-package-batch}

Simpan commit versi asli, tag beranotasi, dan direktori `.release-artifacts/`. Gunakan `pnpm exec xec release "$VERSION" --status` untuk menentukan apa yang masih tersisa.

| Pengamatan | Langkah selanjutnya |
| --- | --- |
| `waiting-for-preparation` | Ulangi `--ship --managed-registry` asli pada commit yang sama untuk menemukan permintaan GitHub yang tercatat. |
| `awaiting-acceptance` | Ulangi `--prepare` untuk persiapan lokal. Xec menggunakan kembali arsip yang telah disegel. |
| `prepared` | Gunakan `--finish --managed-registry`. Xec memeriksa seluruh batch sebelum melakukan push tag. |
| `partial-publication` | Periksa bukti unggahan asli. Setelah mengatasi ketidakpastian apa pun, gunakan `--resume --managed-registry` dengan tag remote yang tepat. |
| `registry-receipts-complete` | Verifikasi `--published`. Pulihkan rilis GitHub secara terpisah jika tidak ada. |

Unggahan yang tidak pasti mungkin sudah berhasil. Konfirmasikan versi yang tersimpan dengan operator registri sebelum melanjutkan. Pertahankan jurnal tetap utuh. Unggahan kedua tidak aman dijadikan pengujian.

Untuk memulihkan rilis GitHub yang hilang, atur `CHECKOUT` ke root checkout bersih dari tag asli beserta arsip, catatan, dan bukti aslinya. Driver saat ini memverifikasi tag serta arsip yang diunduh dan dapat membuat rilis GitHub. Driver ini tidak dapat mengunggah paket atau mengubah rilis yang sudah ada.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Memperbaiki draf yang belum dikirim {#correct-an-unsubmitted-draft}

Jika kualifikasi menemukan cacat setelah persiapan lokal, pertahankan commit yang telah disiapkan dalam checkout bersih pada repositori yang sama beserta arsip aslinya. Commit perbaikan di `main`, lalu jalankan `pnpm exec xec release <version> --supersede <old-checkout>` dari `main`. Xec memverifikasi artefak tersegel yang lama, menolak jurnal publikasi atau tag remote apa pun, dan mempertahankan objek beranotasi di bawah `refs/release-attempts/` sebelum menghapus tag lokal lama dengan compare-and-swap. Perintah ini tidak pernah mengubah versi npm atau referensi remote. Setelah itu, ulangi persiapan pada commit baru. Rilis yang sudah dikirim harus melanjutkan byte persisnya atau menggunakan versi baru.

### Pembaruan controller terkelola {#managed-controller-updates}

Xec mengoordinasikan pembaruan melalui API siklus hidup Omnitron yang sudah ada. Daemon menangani pemeriksaan peran, pin runtime yang immutable, penguncian operasi, progres, dan rollback. Xec tidak menghentikan layanan melalui SSH atau mengimplementasikan pemilik proses lain.

Dari checkout yang telah lolos kualifikasi, siapkan node remote terdaftar yang dipilih:

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

Resep ini mengimpor runtime native yang disimpan, menyiapkan varian yang cocok, dan mengembalikan rencana Omnitron yang tahan lama. Resep ini tidak mengaktifkannya. Tinjau rencana tersebut dan dampaknya sebelum menerapkannya:

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Operasi yang diblokir atau tidak pasti menyimpan buktinya dan mengembalikan status keluar bukan nol beserta alasan dari controller. Ketidakcocokan migrasi memerlukan transisi basis data terpisah; resep ini tidak melewati penolakan tersebut.

Gunakan `--request-id <uuid>` untuk menggunakan kembali permintaan perencanaan yang diketahui. Setelah respons aktivasi hilang, periksa atau rekonsiliasi ID tersebut; jangan pernah mengulang aktivasi secara membabi buta. Runtime yang sudah lolos kualifikasi dari builder lain dapat disediakan dengan `--runtime <directory>`. `--cli <executable>` memilih CLI fleet controller.

Untuk batch pengembangan lokal yang telah selesai, gunakan perintah native local-sync:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

Persiapan mengembalikan tinjauan supervisi, Console, dan pilihan stack lokal yang tepat. Menerapkan digest dapat memulai ulang aplikasi tersebut; tinjau cakupan dan batasan pemulihan terlebih dahulu. Setelah terjadi interupsi, periksa status. Jika kandidat sudah melayani status yang ditinjau, gunakan `local-sync --review <sha256> --reconcile`; perintah ini mengamati penerimaan penuh tanpa memulai ulang apa pun. Minta pemulihan dengan `local-sync --review <sha256> --rollback` bila diperlukan. Pengamatan penerimaan yang kedaluwarsa tetap tidak terkonfirmasi dan dengan sendirinya tidak mengizinkan restart lain. Atur `OMNITRON_DEV_CACHE` atau gunakan `--cache-dir` untuk menyimpan build terverifikasi antar-batch. Pemeriksaan status, rekonsiliasi, dan pemulihan menggunakan kembali bukti yang disimpan dan tidak memulai build.

Untuk transisi khusus backend, perintah terpisah di bawah ini mempertahankan pemilik eksekusi. Xec menjalankan Node dan CLI milik kandidat yang telah disegel sehingga pemeriksaan admisi memahami kebutuhannya; `--cli` tidak dapat menggantikan CLI yang lebih lama untuk operasi pemeriksaan/penerapan lokal ini:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Perintah-perintah ini mempertahankan pemilik eksekusi. Transisi pemilik, guardian, atau skema yang diperlukan akan dilaporkan oleh Omnitron dan harus mengikuti rencananya sendiri yang telah ditinjau; transisi tersebut tidak pernah digabungkan secara diam-diam ke dalam pembaruan backend. Memperbarui kontainer Console juga merupakan operasi layanan terpisah apabila diperlukan oleh konfigurasi deployment-nya.

Gladi resik CI mengeksekusi rilis melalui CLI Xec yang sebenarnya terhadap registri loopback. Ini mencakup publikasi parsial, visibilitas tertunda, digest yang bertentangan, dan ref Git yang tepat. Pengujian kualifikasi mencakup job yang gagal dan dilewati, respons dispatch yang hilang, build yang dilanjutkan, dan bukti yang tidak lengkap. Pengujian pembaruan memverifikasi bahwa perencanaan tidak dapat mengaktifkan backend dan bahwa aktivasi yang tidak pasti tidak diulang.

## Laporkan masalah {#report-a-problem}

Sertakan versi paket, versi Node.js, sistem operasi, perilaku yang diharapkan, perilaku yang diamati, dan reproduksi minimal dalam [issue sumber](https://github.com/omnitron-dev/omni/issues/new). Laporkan masalah dokumentasi di [repositori situs web](https://github.com/omnitron-dev/website/issues/new). Untuk laporan keamanan, ikuti [kebijakan keamanan](./security.md).

Kontribusi menggunakan lisensi MIT proyek ini.
