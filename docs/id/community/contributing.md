---
sidebar_position: 1
id: "id/community/contributing"
slug: "/id/docs/community/contributing"
title: "Berkontribusi"
description: "Siapkan repositori sumber atau dokumentasi dan verifikasi perubahan yang terfokus."
locale: "id"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# Berkontribusi {#contributing}

Omnitron mengelola dua repositori publik:

| Repositori | Isi |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, paket, supervisor, CLI, dan konsol web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Situs dokumentasi ini |

Setiap repositori memiliki manifes paket dan lockfile sendiri. Pilih lokasinya
secara terpisah. Pemeriksaan sumber dokumentasi menerima path ke checkout Omni
yang diperoleh secara terpisah sebagai argumen eksplisit; situs web tidak
menemukannya dari direktori induk. Ganti contoh path absolut di bawah ini
dengan path Anda sendiri.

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

Jalankan pemeriksaan paket yang relevan sebelum pemeriksaan workspace secara menyeluruh:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Perintah `pnpm -F @omnitron-dev/omnitron typecheck` milik Omnitron memeriksa
implementasi Node.js dan setiap pengujian server. `typecheck:tests` menjalankan
pemeriksaan yang kedua itu secara mandiri. Fixture server mempertahankan
pengaturan ketat backend, dengan resolusi modul yang digunakan oleh Vitest.
`pnpm -F @omnitron/console typecheck` memeriksa implementasi browser dan semua
pengujian Console terhadap kontrak Prism dan browser yang sama. Perintah-perintah
ini berjalan di job typecheck CI workspace. Pengujian yang berhasil dieksekusi
juga harus memenuhi tipe publiknya saat ini; jangan menyembunyikan field fixture
yang usang atau bukti yang hilang di balik type cast.

Teruskan path pengujian secara langsung ke skrip pnpm, misalnya:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Perintah `pnpm test` di root menjalankan suite workspace. `pnpm test:ci` memulai
proyek Compose khusus, menjalankan suite tersebut, dan menghapus sumber daya
pengujiannya baik saat berhasil maupun gagal. CI menjalankan suite lengkap di
samping gerbang rilis dan keamanan yang terfokus; keberhasilan gerbang terfokus
tidak menggantikan eksekusi penuh. Untuk pengujian lokal berulang, gunakan
`pnpm test:up` dan `pnpm test:down` sebagai gantinya. Suite berbasis Redis juga
menggunakan infrastruktur pengujian nyata di CI. `USE_MOCK_REDIS=true` adalah
mode khusus unit yang eksplisit; Redis yang tidak tersedia tidak akan memilihnya
secara diam-diam. Baca [Pengujian](../testing/index.md) untuk memahami perbedaan
antara pengujian unit, integrasi, dan lintas-runtime.

## Memperbarui dependensi secara bersamaan {#update-dependencies-together}

Perbarui manifes dan lockfile di dalam checkout yang terisolasi, lalu build dan
uji sebelum mengubah deployment yang sedang berjalan. Gunakan versi package
manager yang disematkan di `package.json`; pnpm yang lebih lama tidak dapat
membaca semua lockfile yang dihasilkan oleh pnpm 12. Workspace menyimpan aturan
resolusi, patch, dan izin skrip siklus hidup eksplisit di `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Tinjau migrasi versi mayor dan rentang peer. Override keamanan transitif lintas
versi mayor memerlukan pemeriksaan kompatibilitas terhadap API konsumen yang
sebenarnya; mengubah resolusinya saja tidak memastikan kompatibilitas.
Pertahankan pemeriksaan rantai pasok package manager dan tinjau pengecualian
khusus versi. Jalankan pemeriksaan untuk jalur runtime, browser, dan CLI yang
terdampak.

Workspace menggunakan tata letak pnpm hoisted yang dideklarasikan di
`pnpm-workspace.yaml` (menyematkan pnpm `12.31.0` di `package.json`, dengan
`workspaces` dan `overrides` di root untuk kompatibilitas Bun opsional).
Hal ini mengaktifkan arsip `bundledDependencies` standar untuk toolchain ekstraksi
KB: `ts-morph` dan pohon dependensinya dikemas dari lockfile yang telah diuji.
Ini menjaga implementasi glob yang telah diperbaiki tetap berada di dalam paket
yang diterbitkan. Konsumen bebas memilih tata letak instalasi mereka sendiri dan
tidak memerlukan override workspace Omnitron. Instal ulang dengan
`pnpm install --frozen-lockfile` saat mengubah tata letak workspace; konfigurasi
package manager lokal tidak boleh menimpa tata letak yang dilacak.

Workspace menginstal compiler TypeScript 7 native sebagai `@typescript/native`
dan Compiler API yang kompatibel saat ini sebagai `typescript` melalui alias
npm `@typescript/typescript6`. `tsc` menggunakan compiler native; ESLint dan
perkakas berbasis API menggunakan paket kompatibilitas tersebut. Keduanya adalah
alat pengembangan, bukan persyaratan runtime untuk aplikasi.

`pnpm check:packages` mengemas setiap workspace publik dan memverifikasi bahwa
semua ekspor, tipe, source map mandiri, dan titik masuk perintah yang
dideklarasikan ada di dalam arsip (`pnpm exec xec check-packages --archives <inventory.json>`
memvalidasi inventaris rilis yang sudah dikemas tanpa mengemas ulang). CI
menjalankannya setelah proses build. Tambahkan
`--install-consumer /absolute/new/directory` untuk menguji arsip dalam tiga
instalasi independen. Runtime CLI dan Lumen masing-masing menggunakan
`npm install` biasa. SDK lengkap diinstal dari lockfile baru dengan `npm ci`.
Setiap instalasi memverifikasi arsip dan mengaudit dependensi produksinya.
Persiapan rilis memerlukan audit tersebut serta pemeriksaan runtime publik,
termasuk ekstraksi TypeScript dan penulisan/pembacaan jurnal SQLite. Audit yang
tidak tersedia atau kerentanan yang dilaporkan akan menggagalkan persiapan;
audit workspace yang bersih tidak dapat menggantikan pemeriksaan konsumen ini.

Saat sebuah pustaka menyematkan dependensi pengembangan, cantumkan nama tepatnya
di `package.json#tsup.noExternal` dan gunakan daftar tersebut dalam build tsup.
Pemeriksaan sumber menerima input build tersebut; pemeriksaan arsip akan menolak
impor JavaScript atau deklarasi tipe yang masih membutuhkan paket tersebut di
mesin konsumen.

Netron React menyediakan deklarasi ESM maupun CommonJS. Paket pengujian
menggunakan dukungan native `require(esm)` Node.js 22.12+ untuk kondisi entri
CommonJS-nya. Validasi aplikasi konsumen terhadap artefak paket yang sama dan
pastikan Titan teresolusi ke satu instans per aplikasi. Pertahankan lockfile,
artefak, dan snapshot status sebelumnya untuk rollback. Eksperimen imutabel yang
menyematkan runtime yang lebih lama memerlukan registrasi terpisah untuk
lingkungan yang ditingkatkan; mengganti hash yang tercatat berarti mengubah
eksperimen tersebut alih-alih mereproduksinya.

Workspace Omnitron menyematkan Xec dalam manifes root-nya. Manifes paket dan
lockfile yang di-commit mengidentifikasi setiap dependensi beserta integritasnya.
Konfigurasi workspace mendeklarasikan override dan patch. Periksa rilis bertag
saat mereproduksi build yang lebih lama, termasuk arsip apa pun yang tercatat di
bawah `vendor/`. Jalankan pemeriksaan dependensi dan konsumen paket saat
memperbarui input ini; jangan menambahkan transport SSH kedua ke Omnitron.

Sejak Omnitron 0.4.13, pemulihan cadangan memerlukan kontrak kepemilikan
eksekusi Xec Core 0.13.2. Persiapan rilis memeriksa dependensi aplikasi yang
dideklarasikan maupun paket yang terinstal sebelum mengubah versi atau memulai
build. Build terisolasi lokal mengulangi pemeriksaan tersebut setelah frozen
install. Saat memperbarui kontrak tersebut, terbitkan paket Xec yang diperlukan
dan perbarui lockfile sebelum persiapan; kontrak yang hilang akan gagal secara
eksplisit. Arsip tersegel yang ada tetap dapat diperiksa atau diterbitkan tanpa
perlu mem-build ulang. Penggerak repositori tetap berupa CLI terbitan yang
disematkan; biner Xec yang di-build secara lokal bukan pengganti kontrak runtime
terbitan yang diwajibkan.

Konsumen yang melakukan pengembangan terhadap kode sumber Omnitron dapat
menggunakan dependensi `link:` relatif ke satu checkout. Pastikan manifes dan
override workspace-nya tetap selaras. Builder rilis mereproduksi tata letak
tersebut dengan clone Git yang bersih dan memeriksa bahwa setiap tautan
framework teresolusi ke dalam clone yang dipilih. Lockfile pnpm 12 berisi
dokumen YAML terpisah untuk paket perkakas dan paket aplikasi; perkakas rilis
membaca grafik importer aplikasi di seluruh dokumen tersebut.

## Bekerja pada dokumentasi {#work-on-the-documentation}

Clone situs web ke direktori pilihan Anda. Checkout Omni tidak diperlukan untuk
menginstal, mempratinjau, atau mem-build situs dengan renderer yang telah dirilis:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Server pengembangan akan mencetak URL lokalnya. Jalankan pemeriksaan berikut
dari root repositori situs web sebelum mengirimkan perubahan:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Build produksi menolak tautan halaman dan anchor yang rusak. Uji pencarian pada
build produksi dengan `pnpm serve`; indeks pencarian lokal dibuat selama proses
build.

Pemeriksaan inventaris sumber juga memerlukan revisi sumber Omni yang tercatat
di `src/data/api-index.json`. Untuk perubahan prosa saja, perintah berikut
membuat checkout sumber terpisah pada revisi tersebut. Jalankan dari root situs
web dan pilih tujuan yang belum terpakai untuk `OMNI_SOURCE_DIR`; direktori ini
tidak harus berbagi induk yang sama dengan situs web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Pemeriksaan inventaris ini tidak memerlukan instalasi atau build runtime Omni.
Untuk checkout sumber yang sudah ada, atur `OMNI_SOURCE_DIR` ke path absolutnya
dan verifikasi commit-nya dengan `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`
sebelum menjalankan `pnpm check:source "$OMNI_SOURCE_DIR"` dari root situs web.

Pemeriksaan ini membandingkan inventaris, perintah CLI, subpath paket, nilai
default, nama layanan, dan cakupan katalog dengan kode sumber. Pemeriksaan ini
juga memverifikasi indeks API yang dihasilkan terhadap commit yang tepat dari
checkout tersebut. Namun, pemeriksaan ini tidak memastikan bahwa setiap contoh
dokumentasi dapat berjalan; eksekusi langsung contoh yang Anda ubah.

Saat mendokumentasikan API publik yang lebih baru, atur `OMNI_SOURCE_DIR` ke
checkout platform yang bersih dan sudah di-commit yang memuat perubahan tersebut.
Dari root situs web, jalankan `pnpm docs:api "$OMNI_SOURCE_DIR"` dan tinjau
indeks yang dihasilkan bersama perubahan panduan. Push commit Omni yang tepat
tersebut sebelum mem-push situs web: CI akan melakukan checkout commit tersebut
sebelum memverifikasi dokumentasi, dan tautan deklarasi mengarah ke sana. Revisi
sumber yang belum dipublikasikan akan gagal saat checkout dengan
`upload-pack: not our ref`; push sumber yang sudah ditinjau dan jalankan ulang
pemeriksaan tanpa mengubah pin. Renderer situs dan contoh langsung tetap
menggunakan versi Lumen dan Prism yang telah dirilis di lockfile situs web.

## Menulis halaman yang bermanfaat {#write-a-useful-page}

Nyatakan hasil dan prasyarat terlebih dahulu. Gunakan nama file yang lengkap
untuk contoh yang dapat dijalankan dan beri label pada kutipan sebagai kutipan.
Jelaskan default konfigurasi, galat, perilaku siklus hidup, dan langkah
operasional berikutnya di mana hal tersebut memengaruhi pembaca.

- Gunakan huruf besar di awal kalimat (sentence case), bahasa kode eksplisit, dan tautan relatif.
- Pastikan referensi pihak ketiga tetap relevan dengan dependensi atau integrasi yang sebenarnya.
- Gunakan nama contoh yang netral dan domain contoh yang dicadangkan.
- Tautkan ke path sumber publik yang dapat diresolusi oleh checkout baru.
- Tandai proposal sebagai **Design RFC** dan bedakan dari API yang sudah dirilis.
- Tambahkan halaman ke `src/data/sidebars.json` agar pembaca dapat menemukannya.

## Mengubah kode {#change-the-code}

Ikuti konvensi paket yang sudah ada dan instruksi repositori. Selama
refactoring, hapus implementasi yang telah digantikan, alias, dan pemanggilnya
dalam perubahan yang sama. Perbarui ekspor publik, pengujian, dan dokumentasi
secara bersamaan, serta dokumentasikan migrasinya saat kontrak publik berubah.
Untuk perbaikan bug, tambahkan pengujian regresi yang menguji perilaku yang gagal
tersebut.

Pertahankan impor khusus tipe (type-only import) secara eksplisit dan gunakan
ekstensi `.js` untuk impor ESM relatif. Gunakan konfigurasi lint dan pemformatan
repositori.

## Mengirimkan perubahan {#submit-a-change}

Buka pull request yang terfokus di repositori yang Anda ubah. Jelaskan
masalahnya, perilaku yang dihasilkan, dan pemeriksaan yang benar-benar Anda
jalankan. Tautkan PR dokumentasi terkait saat kode dan manual perlu berubah
bersamaan.

Gunakan judul conventional commit yang deskriptif, seperti
`fix(titan-cache): invalidate tagged entries` atau
`docs(netron): explain HTTP startup`.

## Proses rilis {#release-process}

Repositori ini menggunakan Xec sebagai mesin skripnya. Jalankan resep yang telah dicommit melalui CLI tersemat yang diinstal oleh `pnpm install --frozen-lockfile`; `pnpm release` merupakan titik masuk yang sama dengan `pnpm exec xec release`. Tidak diperlukan penerbit sementara atau pengaturan shell pribadi.

Implementasinya berada di `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce`, dan `update`. Semuanya mendaftarkan opsi, argumen,
dan subperintah pembaruannya secara langsung ke Xec; tidak ada parser argumen kedua maupun
skrip rilis alternatif. Gunakan `pnpm exec xec release --help`,
`pnpm exec xec update --help`, atau `--help` untuk subperintah tertentu. Opsi yang tidak dikenal,
argumen tambahan, dan operasi rilis yang saling bertentangan akan gagal sebelum tindakan dijalankan.

Dari branch `main` yang bersih, pilih `VERSION` stabil yang belum digunakan dan catat perubahannya
di bawah `## [Unreleased]` dalam `CHANGELOG.md`. Periksa inventaris paket dan rencananya.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Dry run memeriksa ketersediaan tag jarak jauh dan paket tanpa memesan
versinya. Untuk rilis lengkap, penerbit yang ditunjuk menjalankan perintah berikutnya
di host operator. **Tindakan ini melakukan push kode sumber dan tag, menerbitkan
paket, serta membuat rilis GitHub.** Layanan yang sedang berjalan tidak akan disentuh.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` meminta penyiapan Linux di GitHub dan menunggu job CI sumber yang diperlukan
pada commit yang persis sama. Xec memverifikasi batch tersegel dan
tag sebelum penerbit lokal dapat mengunggah. Tanda terima akhir `complete: true`
diberikan setelah pemeriksaan arsip, versi, revisi Git, dan catatan rilis.
`--published` membandingkan metadata registri publik dengan tag GitHub dan
inventaris secara independen dari arsip lokal.

### Siapkan secara lokal {#prepare-a-release-locally}

Untuk penyiapan lokal terpisah dan penerbitan di kemudian hari, mulailah dengan commit
sumber yang tepat.

```sh
pnpm exec xec release <version> --prepare
```

Perintah ini melakukan commit versi publik yang tersinkronisasi, membangun dan memeriksa
arsip paket dalam ekspor sumber yang terisolasi, serta membuat tag beranotasi lokal setelah
penerimaan konsumen. Penerbitan menggunakan arsip-arsip yang telah diterima tersebut. Perbandingan build
independen, CI, dan transisi/rollback native termasuk dalam kualifikasi runtime terpisah
di bawah ini; penerbitan npm tidak memerlukan kualifikasi tersebut atau
mengaktifkan instalasi.

Producer membangun dan membekukan runtime-nya satu kali. Xec mengemas setiap paket publik
satu kali, menambahkan provenans sumber yang tepat, memvalidasinya (termasuk source map
mandiri di dalam arsip yang dikemas), dan menyimpan batch imutabel yang dihasilkan
sebelum penerimaan konsumen. Pemeriksaan konsumen membaca byte arsip yang sama tersebut;
pemeriksaan tersebut tidak pernah mengemas ulang penggantinya. Kontrak ini memerlukan Xec Ops
yang sudah diterbitkan. Untuk Omnitron 0.4.51, workspace dan CLI menyematkan paket Xec
yang kompatibel pada `^0.13.11`. Pertahankan lockfile yang telah dicommit.

Jika penerimaan gagal, ulangi `--prepare` dari commit bersih dan input yang sama.
Xec memverifikasi `producer.json` dan setiap arsip, lalu menjalankan penerimaan di
snapshot khusus sumber yang baru. Proses ini menginstal alat verifikasi tetapi tidak membangun ulang
producer. Berkas `release.json` akhir hanya ditulis setelah penerimaan dan pembersihan
berhasil. Input yang berubah atau arsip yang rusak merupakan penolakan eksplisit, bukan cache miss
yang diam-diam memulai build lain.

Kualifikasi runtime memverifikasi build pertama yang telah diterima dan melakukan satu build
lanjutan dari checkout baru dan instalasi beku. Oleh karena itu, penyiapan dan
kualifikasi runtime menggunakan total dua build bersih yang independen. Keduanya menggunakan
commit, versi Node, platform, arsitektur, pnpm tersemat, dan kebijakan build yang sama, dengan
pembacaan build-cache dinonaktifkan. Lingkungan diganti secara eksplisit alih-alih ditumpuk:
pengaturan sistem/alat/cache yang diperlukan dan input Vite publik dipilih; otoritas daemon
dan kredensial Turbo ambient dikecualikan. Tanda terima mengikat digest lingkungan dan
konfigurasi, lockfile beku, serta closure driver Xec yang terinstal tanpa mencatat nilai
kredensial. `NODE_OPTIONS` dapat menetapkan batas sumber daya dan diagnostik, tetapi tidak boleh
menyuntikkan loader eksternal ke dalam producer. Kedua producer menjalankan build dependensi yang tertunda
di bawah kebijakan pnpm yang dicommit tanpa memulihkan cache efek samping native. Runtime tersegel,
Console, dan arsip paket yang dinormalisasi harus cocok. Bukti penyiapan yang hilang, berubah,
atau tidak kompatibel akan menghentikan kualifikasi. Job CI dan native tetap melakukan build spesifik
targetnya masing-masing. Gerbang mandiri `pnpm check:reproducibility` melakukan dua build baru
ketika tidak ada penyiapan yang diberikan.

Di dalam setiap build workspace, `pnpm build` menjalankan `scripts/ci/workspace-build.mjs`,
meminta `build` dan `build:titan` dalam satu graf Turbo serta memverifikasi tugas yang direncanakan
dan hash input terhadap `.turbo/runs/*.json`, sehingga prasyarat bersama berjalan satu kali
sementara urutan yang dideklarasikan tetap ditegakkan. `pnpm exec xec verify --ci --serial`
menjalankan rangkaian verifikasi dengan `--concurrency=1` dan `--workspace-concurrency=1`
saat mengisolasi builder dengan sumber daya terbatas. Job pengujian workspace lengkap menyelesaikan
build tersebut sebelum menjalankan `pnpm test:ci --only` dengan `TURBO_FORCE=true`: setiap pengujian
paket normal dieksekusi tanpa memulihkan hasil cache, dan prasyarat build-nya sudah tersedia.
Perintah pengembang biasa `pnpm test:ci` tetap membangun prasyarat. Perubahan ini menghilangkan
pekerjaan duplikat; total waktu rilis bergantung pada eksekusi lokal dan jarak jauh yang diselesaikan.

Job reprodusibilitas CI menginstal workspace beku yang sama ini sebelum menjalankan
`pnpm check:reproducibility`, yang memanggil mesin Xec tersemat. Runner baru
tidak bergantung pada Xec yang terinstal secara global maupun keluaran build dari job lain.

Jalankan kualifikasi runtime untuk transisi instalasi terkelola:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` hanya melakukan push branch sumber yang tepat untuk CI; abaikan opsi ini jika
penerbitan Git ditangani secara terpisah. Perbandingan build independen, CI, dan transisi/rollback
native berjalan secara bersamaan. `.xec/release-policy.mjs` memilih eksekutor CI
dan versi Node yang tepat. Repositori ini menggunakan GitHub Actions; deployment aplikasi
tidak memerlukan GitHub.

Kualifikasi ini mengikat setiap hasil ke commit kandidat, backend sebelumnya,
kebijakan, dan versi Node build. Proses ini memerlukan seluruh job CI yang dikonfigurasi serta
transisi dan rollback native pada setiap versi Node yang dikonfigurasi. Pemeriksaan ini menjadi syarat
pembaruan runtime; penerimaan npm saja tidak mencukupi. Respons workflow dispatch yang hilang
direkonsiliasi berdasarkan intent yang tersimpan; mengulang perintah tidak akan memicu dispatch duplikat.
Eksekusi native yang gagal tetap berstatus gagal. Periksa kegagalan tersebut sebelum mencoba ulang
eksekusi GitHub secara eksplisit; Xec mengamati percobaan barunya saat kualifikasi dilanjutkan.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Bukti penyiapan disimpan di bawah
`.release-artifacts/qualification/<commit>/preparation/`: berkas `BUILD.json` milik runtime
mencatat produksi, sedangkan `PREPARATION.json`, `sdk/`, dan `sdk-inventory.json`
hanya difinalisasi setelah Xec menyegel batch yang diterima. `BUILD.json` saja
bukanlah bukti penerimaan konsumen atau otoritas penerbitan. Direktori kualifikasi menyimpan
`qualification.json` berisi bukti setiap tahap, ditambah `QUALIFICATION.json`, runtime, dan arsip SDK
dari build independen yang diterima. Saat dilanjutkan, tahap yang telah selesai diverifikasi ulang
dan digunakan kembali. Direktori build parsial bukanlah tanda terima yang selesai. Mengulang `--qualify`
akan melanjutkan kualifikasi runtime ini; tindakan ini tidak menerbitkan paket.

`pnpm exec xec release <version> --status` memeriksa arsip npm yang diterima dan
tanda terima penerbitan tanpa melakukan build, workflow dispatch, atau perubahan tanda terima. Perintah ini
melaporkan kesiapan penerbitan, bukan kesiapan aktivasi runtime.

Native CI menyimpan runtime Linux aktual yang diuji. Xec mengunduhnya, memverifikasi
sumber, eksekusi, percobaan, checksum arsip, dan digest runtime-nya, lalu mengekstraknya
dengan validator arsip Omnitron. Untuk menggunakan volume build eksternal, letakkan
checkout rilis, direktori sementara, dan cache manajer paket pada volume tersebut.
Di Unix, Xec mensyaratkan `.release-artifacts` dan direktori versinya berupa direktori asli
yang dimiliki oleh operator rilis dengan mode `0700`. Selesaikan proses dari checkout tersebut
dengan `origin` yang mengarah ke repositori proyek.

Penyiapan paket menguji CLI dan Netron React bersama-sama, SDK publik lengkap,
serta Lumen secara terpisah. Pemeriksaan SSR, MCP, dan browser Lumen menggunakan
paket yang terinstal beserta dependensi opsionalnya. Periksa `release.json`,
digest SHA-512, dan `NOTES.md` di bawah `.release-artifacts/<version>/<commit>/`.

Terbitkan batch tersegel:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Penerbitan memverifikasi inventaris arsip yang diterima, tanda terima producer kanonis dan
penerimaan, commit sumber, resep, kebijakan, dan lockfile dependensi. Penerimaan yang hilang,
pembersihan yang tidak lengkap, atau bukti yang berubah akan mencegah penerbitan. Proses ini
tidak mengulang build, pemeriksaan konsumen, atau hashing pohon runtime; proses penerbitan
dapat menggunakan versi Node atau lingkungan yang berbeda dari producer yang tercatat.

Hanya penerbit terkelola yang dapat mengunggah arsip tersegel. Alur kerja GitHub
mengunduh dependensi secara anonim dan tidak dapat menerbitkan. Operator lokal
memerlukan push CI sumber yang berhasil untuk revisi yang tepat di `main`, bahkan
untuk batch yang disiapkan secara terpisah.

### Akses dan pemulihan registri {#browser-approval-for-a-package-batch}

Pertahankan komit versi asli, tag beranotasi, dan direktori `.release-artifacts/`.
Gunakan `pnpm exec xec release "$VERSION" --status` untuk menentukan apa yang
tersisa.

| Observasi | Langkah berikutnya |
| --- | --- |
| `waiting-for-preparation` | Ulangi `--ship --managed-registry` asli pada komit yang sama untuk menemukan permintaan GitHub yang tercatat. |
| `awaiting-acceptance` | Ulangi `--prepare` untuk persiapan lokal. Xec menggunakan kembali arsip yang telah disegel. |
| `prepared` | Gunakan `--finish --managed-registry`. Xec memeriksa seluruh batch sebelum mendorong tag. |
| `partial-publication` | Periksa tanda terima unggahan asli. Setelah menyelesaikan ketidakpastian apa pun, gunakan `--resume --managed-registry` dengan tag jarak jauh yang tepat. |
| `registry-receipts-complete` | Verifikasi `--published`. Pulihkan rilis GitHub secara terpisah jika hilang. |

Unggahan yang tidak pasti bisa jadi sudah berhasil. Konfirmasikan versi yang tersimpan
dengan operator registri sebelum melanjutkan. Pertahankan jurnal tetap utuh.
Unggahan kedua tidak aman sebagai pengujian.

Untuk memulihkan rilis GitHub yang hilang, atur `CHECKOUT` ke root dari checkout
bersih dari tag asli beserta arsip, catatan, dan tanda terima aslinya.
Driver saat ini memverifikasi tag serta arsip yang diunduh dan dapat membuat
rilis GitHub. Driver ini tidak dapat mengunggah paket atau mengubah rilis yang sudah ada.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Perbaiki draf yang belum dikirimkan {#correct-an-unsubmitted-draft}

Jika kualifikasi menemukan cacat setelah persiapan lokal, pertahankan komit yang
telah disiapkan dalam checkout bersih dari repositori yang sama beserta arsip aslinya.
Komit perbaikan tersebut di `main`, lalu jalankan
`pnpm exec xec release <version> --supersede <old-checkout>` dari `main`.
Xec memverifikasi artefak tersegel lama, menolak jurnal publikasi atau tag jarak jauh
apa pun, dan mempertahankan objek beranotasi di bawah `refs/release-attempts/` sebelum
menghapus tag lokal lama dengan compare-and-swap. Perintah ini tidak pernah mengubah versi npm
atau referensi jarak jauh. Kemudian ulangi persiapan pada komit baru. Rilis yang
sudah dikirimkan harus melanjutkan byte persisnya atau menggunakan versi baru.

### Pembaruan pengontrol terkelola {#managed-controller-updates}

Xec mengoordinasikan pembaruan melalui API siklus hidup Omnitron yang ada. Daemon
memiliki pemeriksaan peran, pin runtime yang tidak dapat diubah, kunci operasi, progres, dan rollback.
Xec tidak menghentikan layanan melalui SSH atau mengimplementasikan pemilik proses lain.

Dari checkout yang memenuhi syarat, siapkan node jarak jauh terdaftar yang dipilih untuk
versi rilis yang diterbitkan:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Resep ini mengimpor runtime native yang dipertahankan, men-stage varian yang cocok, dan
mengembalikan rencana Omnitron yang tahan lama. Resep ini tidak mengaktifkannya. Tinjau rencana tersebut beserta
dampaknya sebelum menerapkannya (berikan `--release <version>` agar cocok dengan
rencana yang ditinjau, ditambah `--managed-registry` saat menarik dari registri terkelola):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Untuk mengkualifikasi versi yang diterbitkan atau mengambil runtime komit sebelum perencanaan, gunakan
`pnpm exec xec update qualify <version>` atau `pnpm exec xec update fetch <commit>`.

Operasi yang diblokir atau tidak pasti mempertahankan tanda terimanya dan mengembalikan status
keluar bukan nol beserta alasan pengontrol. Ketidakcocokan migrasi memerlukan transisi
basis data terpisah; resep ini tidak melewati penolakan tersebut.

Gunakan `--request-id <uuid>` untuk menggunakan kembali permintaan perencanaan yang diketahui. Setelah respons
aktivasi yang hilang, periksa atau rekonsiliasi ID tersebut; jangan pernah mengulang aktivasi
secara membabi buta. Runtime yang sudah memenuhi syarat dari builder lain dapat diberikan dengan
`--runtime <directory>`. `--cli <executable>` memilih CLI pengontrol armada.

Untuk batch pengembangan lokal yang telah selesai, gunakan perintah local-sync bawaan (atau
`local-auto` ketika cakupan stack lokal tidak berubah):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Persiapan mengembalikan tinjauan supervisi, Console, dan pilihan stack lokal
yang tepat. Menerapkan digest dapat memulai ulang aplikasi tersebut; tinjau cakupan
dan batasan pemulihan terlebih dahulu. Setelah interupsi, periksa status. Jika
kandidat sudah melayani status yang ditinjau, gunakan
`local-sync --review <sha256> --reconcile`; perintah ini mengamati penerimaan penuh tanpa
memulai ulang apa pun. Minta pemulihan dengan
`local-sync --review <sha256> --rollback` bila diperlukan. Observasi penerimaan yang kedaluwarsa
tetap belum terkonfirmasi dan dengan sendirinya tidak mengotorisasi mulai ulang lainnya. Atur
`OMNITRON_DEV_CACHE` atau gunakan `--cache-dir` untuk mempertahankan build terverifikasi antar-batch.
Status, rekonsiliasi, dan pemulihan menggunakan kembali bukti yang dipertahankan dan tidak memulai build.
Perintah lokal pendukung mencakup `local-stage` (men-stage artefak kandidat tanpa
menerapkan), `local-cleanup` (`--status` untuk memeriksa cache build, atau `--installed --status`
dan `--installed --review <sha256>` untuk menghentikan penggunaan runtime terpasang yang tidak dirujuk di bawah
`$OMNITRON_HOME/runtime/releases/` sambil melindungi 5 versi terbaru, pohon direktori yang baru saja
disentuh, dan referensi aktif/rollback/Docker), `revalidate` (menjalankan
`stack revalidate --checkout-restart` melalui CLI `--reader-commit` tersegel), `reattest`
(mengonfirmasi peluncuran preserve satu proyek lokal; baik `reattest` maupun `local-auto`
menerima komit konsumen SHA-1 atau SHA-256 penuh yang cocok dengan format objek repo
sementara `--reader-commit` dan komit framework tetap berupa SHA-1 40 karakter, dan
`local-auto` memverifikasi serah terima `scopedReview` `stack-reattest` yang diterima secara terpisah
melalui `omnitron --json sdk status --project-dir <root> --stack <stack>`
sebelum persiapan dan sebelum aktivasi), serta
`local-sync --reserve-console` / `--discard-console` untuk mengelola reservasi kontainer
Console. Komit lokal yang bersih menggunakan kembali pohon `node_modules` beku yang terverifikasi di bawah
`.runtime-build.lock`, sementara pemeriksaan ruang build mengambil sampel ruang kosong setiap 2 detik
(termasuk deteksi volume pendukung disk-image macOS otomatis; naikkan batas bawah kapasitas 1/64,
yang dibatasi pada 1–8 GiB, dengan `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Untuk deployment Linux tanpa pengawasan dan penggantian sistem host cold A→C langsung,
gunakan perintah deployment terpadu dan generator peluncur:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` menangani `kind: 'platform'` (transisi Linux A→C langsung),
`kind: 'owner'` (`ownerAdapter` yang disediakan proyek dengan pemeliharaan ingress host),
dan kebijakan stack terdaftar (`stackAuto`). `xec host-client` menulis peluncur `0700`
yang menurunkan hak root melalui `runuser` untuk menjalankan CLI akun layanan yang terdaftar.
`xec publish-initial-runtime` mengkualifikasi/melanjutkan atau mengimpor distribusi instalasi awal Linux x64
`v24.10.0` terverifikasi dengan `@xec-sh/linux-fs` `0.13.10` yang disematkan
ke dalam `$OMNITRON_HOME/initial-node-catalog/<artifact>` untuk **Install Omnitron** di Console.

Untuk transisi khusus backend, perintah terpisah di bawah ini mempertahankan pemilik
eksekusi. Xec menjalankan Node dan CLI milik kandidat tersegel itu sendiri sehingga pemeriksaan admisi
memahami persyaratannya; `--cli` tidak dapat menggantikan CLI yang lebih lama untuk operasi
pemeriksaan/penerapan lokal ini:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Perintah ini mempertahankan pemilik eksekusi. Transisi pemilik, guardian, atau skema yang diperlukan
dilaporkan oleh Omnitron dan harus mengikuti rencananya sendiri yang ditinjau; hal ini
tidak pernah digabungkan secara diam-diam ke dalam pembaruan backend. Memperbarui kontainer Console
juga merupakan operasi layanan terpisah bila diperlukan oleh konfigurasi deployment-nya.

Latihan CI menjalankan rilis melalui CLI Xec yang sebenarnya terhadap
registri loopback. Latihan ini mencakup publikasi parsial, visibilitas tertunda, digest yang bertentangan,
dan ref Git yang tepat. Pengujian kualifikasi mencakup job yang gagal dan dilewati,
respons dispatch yang hilang, build yang dilanjutkan, dan bukti yang tidak lengkap. Pengujian pembaruan
memverifikasi bahwa perencanaan tidak dapat mengaktifkan backend dan aktivasi yang tidak pasti
tidak diulang.

## Laporkan masalah {#report-a-problem}

Sertakan versi paket, versi Node.js, sistem operasi, perilaku
yang diharapkan, perilaku yang diamati, dan reproduksi minimal dalam
[isu sumber](https://github.com/omnitron-dev/omni/issues/new).
Laporkan masalah dokumentasi di
[repositori situs web](https://github.com/omnitron-dev/website/issues/new).
Untuk laporan keamanan, ikuti [kebijakan keamanan](./security.md).

Kontribusi menggunakan lisensi MIT proyek ini.
