---
sidebar_position: 1
id: "id/community/contributing"
slug: "/id/docs/community/contributing"
title: "Berkontribusi"
description: "Siapkan repositori sumber atau dokumentasi dan verifikasi perubahan yang terfokus."
locale: "id"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# Berkontribusi {#contributing}

Omnitron mengelola dua repositori publik:

| Repositori | Isi |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, paket, supervisor, CLI, dan konsol web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Situs dokumentasi ini |

Setiap repositori memiliki manifes paket dan lockfile masing-masing. Pilih lokasinya
secara independen. Pemeriksaan sumber dokumentasi menerima path ke checkout
Omni yang diperoleh secara terpisah sebagai argumen eksplisit; situs web tidak menemukannya dari
direktori induk. Ganti contoh path absolut di bawah ini dengan path Anda sendiri.

## Mengerjakan runtime {#work-on-the-runtime}

Gunakan [persyaratan runtime](../getting-started/installation.md#prerequisites) untuk paket yang Anda build dan versi pnpm yang dideklarasikan di `package.json` workspace.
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

`pnpm -F @omnitron-dev/omnitron typecheck` milik Omnitron memeriksa implementasi Node.js
dan setiap pengujian server. `typecheck:tests` menjalankan pemeriksaan yang terakhir tersebut
secara terpisah. Fixture server mempertahankan pengaturan ketat backend, dengan
resolusi modul yang digunakan oleh Vitest. `pnpm -F @omnitron/console typecheck` memeriksa
implementasi browser dan semua pengujian Console terhadap kontrak Prism dan
browser yang sama. Perintah-perintah ini berjalan di job typecheck CI workspace.
Pengujian yang berhasil dieksekusi juga harus memenuhi tipe publiknya saat ini;
jangan menyembunyikan field fixture yang usang atau bukti yang hilang di balik cast.

Teruskan path pengujian secara langsung ke skrip pnpm, misalnya:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

`pnpm test` di root menjalankan suite workspace. `pnpm test:ci` memulai proyek
Compose khusus, menjalankan suite tersebut, dan menghapus resource pengujiannya baik saat berhasil maupun
gagal. CI menjalankan suite lengkap selain gerbang rilis dan keamanan
yang terfokus; lolosnya gerbang yang terfokus tidak menggantikan eksekusi penuh. Untuk pengujian
lokal yang berulang, gunakan `pnpm test:up` dan `pnpm test:down` sebagai gantinya. Suite yang didukung Redis
juga menggunakan infrastruktur pengujian nyata di CI. `USE_MOCK_REDIS=true` adalah mode
khusus unit yang eksplisit; Redis yang tidak tersedia tidak memilihnya secara diam-diam. Baca
[Pengujian](../testing/index.md) untuk memahami perbedaan antara pengujian unit,
integrasi, dan lintas runtime.

## Memperbarui dependensi secara bersamaan {#update-dependencies-together}

Perbarui manifes dan lockfile di checkout yang terisolasi, lalu build dan uji
sebelum mengubah deployment yang sedang berjalan. Gunakan versi manajer paket yang disematkan di
`package.json`; pnpm yang lebih lama tidak dapat membaca setiap lockfile yang dihasilkan oleh pnpm 12.
Workspace menyimpan aturan resolusi, patch, dan izin lifecycle-script eksplisit
di `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Tinjau migrasi versi mayor dan rentang peer. Override keamanan transitif
lintas versi mayor memerlukan pemeriksaan kompatibilitas untuk API konsumen yang sebenarnya;
mengubah resolusinya saja tidak membuktikan kompatibilitas. Pertahankan pemeriksaan rantai pasok
manajer paket dan tinjau pengecualian spesifik versi. Jalankan pemeriksaan untuk
jalur runtime, browser, dan CLI yang terdampak.

Workspace menggunakan tata letak pnpm hoisted yang dideklarasikan di `pnpm-workspace.yaml`
(menyematkan pnpm `12.31.0` di `package.json`, dengan root `workspaces` dan `overrides`
untuk kompatibilitas Bun opsional).
Tata letak ini mengaktifkan arsip `bundledDependencies` standar untuk toolchain ekstraksi KB:
`ts-morph` dan pohon dependensinya dikemas dari lockfile yang teruji. Ini menjaga
implementasi glob yang telah diperbaiki tetap berada di dalam paket yang dipublikasikan. Konsumen memilih
tata letak instalasinya sendiri dan tidak memerlukan override workspace Omnitron. Instal ulang
dengan `pnpm install --frozen-lockfile` saat mengubah tata letak workspace; konfigurasi
manajer paket lokal tidak boleh menimpa tata letak yang dilacak.

Workspace menginstal compiler TypeScript 7 native sebagai `@typescript/native`
dan Compiler API kompatibel saat ini sebagai `typescript` melalui
alias npm `@typescript/typescript6`. `tsc` menggunakan compiler native; ESLint dan
perkakas berbasis API menggunakan paket kompatibilitas. Keduanya adalah alat pengembangan,
bukan persyaratan runtime untuk aplikasi.

`pnpm check:packages` mengemas setiap workspace publik dan memverifikasi bahwa semua
export, tipe, source map mandiri, dan titik masuk perintah yang dideklarasikan ada di dalam
arsip (`pnpm exec xec check-packages --archives <inventory.json>` memvalidasi inventaris
rilis yang sudah dikemas tanpa mengemas ulang). CI menjalankannya setelah
build. Tambahkan `--install-consumer /absolute/new/directory` untuk menguji arsip
dalam tiga instalasi independen. Runtime CLI dan Lumen masing-masing menggunakan `npm install`
biasa. SDK lengkap diinstal dari lockfile baru dengan `npm ci`.
Setiap instalasi memverifikasi arsip dan mengaudit dependensi produksinya.
Persiapan rilis memerlukan audit tersebut dan pemeriksaan runtime publik, termasuk
ekstraksi TypeScript dan pembacaan/penulisan jurnal SQLite. Audit yang tidak tersedia atau
kerentanan yang dilaporkan akan menggagalkan persiapan; audit workspace yang bersih tidak dapat menggantikan
pemeriksaan konsumen ini.

Ketika sebuah library menyematkan dependensi pengembangan, cantumkan nama persisnya di
`package.json#tsup.noExternal` dan gunakan daftar tersebut dalam build tsup. Pemeriksaan sumber
menerima input build tersebut; pemeriksaan arsip menolak impor JavaScript atau
deklarasi tipe yang masih memerlukan paket tersebut di mesin konsumen.

Netron React menyediakan deklarasi ESM maupun CommonJS. Paket pengujian
menggunakan dukungan native `require(esm)` Node.js 22.12+ untuk kondisi entri CommonJS-nya. Validasi
aplikasi konsumen terhadap artefak paket yang sama dan pastikan Titan
di-resolve ke satu instance per aplikasi. Pertahankan lockfile,
artefak, dan snapshot state sebelumnya untuk rollback. Eksperimen imutabel yang menyematkan
runtime yang lebih lama memerlukan registrasi terpisah untuk lingkungan yang ditingkatkan;
mengganti hash yang tercatat akan mengubah eksperimen tersebut alih-alih mereproduksinya.

Workspace Omnitron menyematkan Xec di manifes root-nya. Manifes paket dan lockfile yang di-commit mengidentifikasi setiap dependensi beserta integritasnya. Konfigurasi workspace mendeklarasikan override dan patch. Periksa rilis bertag saat mereproduksi build yang lebih lama, termasuk arsip apa pun yang tercatat di bawah `vendor/`. Jalankan pemeriksaan dependensi dan konsumen paket
saat memperbarui input ini; jangan tambahkan transport SSH kedua ke Omnitron.

Sejak Omnitron 0.4.13, pemulihan cadangan memerlukan kontrak execution-ownership
Xec Core 0.13.2. Persiapan rilis memeriksa baik dependensi aplikasi yang dideklarasikan
maupun paket yang terinstal sebelum mengubah versi atau
memulai build. Build lokal terisolasi mengulangi pemeriksaan tersebut setelah instalasi beku.
Saat memperbarui kontrak tersebut, publikasikan paket Xec yang diperlukan dan perbarui
lockfile sebelum persiapan; kontrak yang hilang akan gagal secara eksplisit. Arsip tersegel yang ada masih dapat diinspeksi atau dipublikasikan
tanpa mem-build ulang. Driver repositori tetaplah CLI yang dipublikasikan dan disematkan;
biner Xec yang di-build secara lokal bukanlah pengganti kontrak runtime terpublikasi yang diperlukan.

Konsumen yang melakukan pengembangan terhadap sumber Omnitron dapat menggunakan dependensi `link:`
relatif ke dalam satu checkout. Jaga agar manifes dan override workspace-nya tetap
selaras. Builder rilis mereproduksi tata letak tersebut dengan clone Git yang bersih dan
memeriksa bahwa setiap tautan framework me-resolve ke dalam clone yang dipilih. Lockfile pnpm 12
berisi dokumen YAML terpisah untuk paket perkakas dan paket aplikasi;
perkakas rilis membaca grafik importer aplikasi di seluruh dokumen tersebut.

## Mengerjakan dokumentasi {#work-on-the-documentation}

Clone situs web ke direktori yang Anda pilih. Checkout Omni tidak diperlukan
untuk menginstal, melihat pratinjau, atau mem-build situs dengan renderer terilisnya:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Server pengembangan mencetak URL lokalnya. Jalankan pemeriksaan berikut dari
root repositori situs web sebelum mengirimkan perubahan:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Build produksi menolak tautan halaman dan anchor yang rusak. Uji pencarian
terhadap build produksi dengan `pnpm serve`; indeks pencarian lokal
dihasilkan selama proses build.

Pemeriksaan inventaris sumber juga memerlukan revisi sumber Omni yang tercatat di
`src/data/api-index.json`. Untuk perubahan teks saja, perintah berikut membuat
checkout sumber terpisah pada revisi tersebut. Jalankan dari root situs web dan
pilih tujuan yang belum digunakan untuk `OMNI_SOURCE_DIR`; tujuannya tidak perlu berbagi direktori induk
dengan situs web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Pemeriksaan inventaris ini tidak mengharuskan instalasi atau build runtime Omni.
Untuk checkout sumber yang sudah ada, atur `OMNI_SOURCE_DIR` ke path absolutnya dan
verifikasi commit-nya dengan `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` sebelum menjalankan
`pnpm check:source "$OMNI_SOURCE_DIR"` dari root situs web.

Pemeriksaan ini membandingkan inventaris, perintah CLI, subpath paket, nilai default,
nama layanan, dan cakupan katalog dengan sumber. Pemeriksaan ini juga memverifikasi indeks API
yang dihasilkan terhadap commit persis checkout tersebut. Pemeriksaan ini tidak membuktikan bahwa setiap
contoh dokumentasi berjalan; jalankan contoh yang Anda ubah.

Saat mendokumentasikan API publik yang lebih baru, atur `OMNI_SOURCE_DIR` ke checkout platform
yang bersih dan sudah di-commit yang berisi perubahan tersebut. Dari root situs web, jalankan
`pnpm docs:api "$OMNI_SOURCE_DIR"` dan tinjau indeks yang dihasilkan bersama perubahan panduan.
Push commit Omni persis tersebut sebelum mem-push situs web: CI melakukan checkout atas commit tersebut
sebelum memverifikasi dokumentasi,
dan tautan deklarasi mengarah ke commit tersebut. Revisi sumber yang belum dipublikasikan gagal saat
checkout dengan `upload-pack: not our ref`; push sumber yang telah ditinjau dan jalankan ulang
pemeriksaan tanpa mengubah pin. Renderer situs dan contoh langsung tetap
menggunakan versi Lumen dan Prism yang dirilis dalam lockfile situs web.

## Menulis halaman yang bermanfaat {#write-a-useful-page}

Nyatakan hasil dan prasyarat terlebih dahulu. Gunakan nama file yang lengkap untuk
contoh yang dapat dijalankan dan beri label kutipan sebagai kutipan. Jelaskan nilai default konfigurasi,
error, perilaku lifecycle, dan langkah operasional berikutnya jika
hal tersebut memengaruhi pembaca.

- Gunakan sentence case, bahasa kode eksplisit, dan tautan relatif.
- Jaga agar referensi pihak ketiga tetap relevan dengan dependensi atau integrasi yang sebenarnya.
- Gunakan nama contoh yang netral dan domain contoh yang dicadangkan.
- Tautkan ke path sumber publik yang dapat di-resolve oleh checkout baru.
- Tandai proposal sebagai **Design RFC** dan bedakan dari API yang sudah dirilis.
- Tambahkan halaman ke `src/data/sidebars.json` agar pembaca dapat menemukannya.

## Mengubah kode {#change-the-code}

Ikuti konvensi paket yang ada dan instruksi repositori. Selama
refactoring, hapus implementasi yang digantikan, alias, dan pemanggilnya dalam
perubahan yang sama. Perbarui export publik, pengujian, dan dokumentasi secara bersamaan, serta
dokumentasikan migrasi saat kontrak publik berubah. Untuk perbaikan bug, tambahkan
pengujian regresi yang menguji perilaku yang gagal tersebut.

Jaga agar impor type-only tetap eksplisit dan gunakan ekstensi `.js` untuk impor ESM
relatif. Gunakan konfigurasi lint dan pemformatan repositori.

## Mengirimkan perubahan {#submit-a-change}

Buka pull request yang terfokus di repositori yang Anda ubah. Jelaskan
masalah, perilaku yang dihasilkan, dan pemeriksaan yang benar-benar Anda jalankan. Tautkan
PR dokumentasi terkait ketika kode dan panduan perlu diubah secara bersamaan.

Gunakan judul commit konvensional yang deskriptif, seperti
`fix(titan-cache): invalidate tagged entries` atau
`docs(netron): explain HTTP startup`.

## Proses rilis {#release-process}

Repositori ini menggunakan Xec sebagai mesin skripnya. Jalankan resep yang ada di repositori melalui CLI yang dipin yang diinstal oleh `pnpm install --frozen-lockfile`; `pnpm release` adalah titik masuk yang sama dengan `pnpm exec xec release`. Tidak diperlukan penerbit sementara atau pengaturan shell pribadi.

Implementasinya berada di `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce`, dan `update`. Semuanya mendaftarkan opsi, argumen, dan subperintah pembaruannya secara langsung dengan Xec; tidak ada pengurai argumen kedua atau skrip rilis alternatif. Gunakan `pnpm exec xec release --help`, `pnpm exec xec update --help`, atau `--help` milik subperintah tertentu. Opsi yang tidak dikenal, argumen tambahan, dan operasi rilis yang bertentangan akan gagal sebelum tindakan dijalankan.

Dari `main` yang bersih, pilih `VERSION` stabil yang belum digunakan dan catat perubahannya di bawah `## [Unreleased]` dalam `CHANGELOG.md`. Periksa inventaris paket dan rencananya.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Simulasi (dry run) memeriksa ketersediaan tag jarak jauh dan paket tanpa memesan versi tersebut. Untuk rilis lengkap, penerbit yang ditunjuk menjalankan perintah berikutnya di host operator. **Tindakan ini mengirim (push) kode sumber dan tag, menerbitkan paket, serta membuat rilis GitHub.** Layanan yang sedang berjalan tidak akan diganggu.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` meminta persiapan Linux di GitHub dan menunggu job CI sumber yang diperlukan pada commit yang tepat. Xec memverifikasi batch yang disegel dan tag sebelum penerbit lokal dapat mengunggah. Tanda terima akhir `complete: true` menyusul pemeriksaan arsip, versi, revisi Git, dan catatan rilis. `--published` membandingkan metadata registri publik dengan tag dan inventaris GitHub secara independen dari arsip lokal.

### Persiapan secara lokal {#prepare-a-release-locally}

Untuk persiapan lokal terpisah dan penerbitan di kemudian hari, mulailah dengan commit sumber yang tepat.

```sh
pnpm exec xec release <version> --prepare
```

Perintah ini melakukan commit versi publik yang disinkronkan, membangun dan memeriksa arsip paket dalam ekspor sumber yang terisolasi, serta membuat tag beranotasi lokal setelah penerimaan konsumen. Penerbitan menggunakan arsip yang diterima tersebut. Perbandingan build independen, CI, dan transisi/rollback native termasuk dalam kualifikasi runtime terpisah di bawah ini; penerbitan npm tidak memerlukan kualifikasi tersebut maupun mengaktifkan instalasi.

Produsen membangun dan membekukan runtime-nya satu kali. Xec mengemas setiap paket publik satu kali, menambahkan provenans sumbernya yang tepat, memvalidasinya (termasuk source map mandiri di dalam arsip yang dikemas), dan menyimpan batch imutabel yang dihasilkan sebelum penerimaan konsumen. Pemeriksaan konsumen membaca byte arsip yang sama; pemeriksaan ini tidak pernah mengemas penggantinya. Kontrak ini memerlukan Xec Ops yang sudah diterbitkan. Untuk Omnitron 0.4.45, workspace dan CLI mempin paket Xec yang kompatibel di `^0.13.11`. Pertahankan lockfile yang sudah di-commit.

Jika penerimaan gagal, ulangi `--prepare` dari commit dan input bersih yang sama. Xec memverifikasi `producer.json` dan setiap arsip, lalu menjalankan penerimaan dalam snapshot khusus sumber yang baru. Langkah ini menginstal alat verifikasi tetapi tidak membangun ulang produsen. `release.json` akhir hanya ditulis setelah penerimaan dan pembersihan berhasil. Input yang berubah atau arsip yang rusak merupakan penolakan eksplisit, bukan cache miss yang secara diam-diam memulai build lain.

Kualifikasi runtime memverifikasi build pertama yang diterima dan melakukan satu build lagi dari checkout baru dan instalasi yang dibekukan. Oleh karena itu, persiapan dan kualifikasi runtime menggunakan total dua build bersih yang independen. Keduanya menggunakan commit, versi Node, platform, arsitektur, pnpm yang dipin, dan kebijakan build yang sama, dengan pembacaan cache build dinonaktifkan. Lingkungan diganti secara eksplisit alih-alih ditimpa (overlaid): pengaturan sistem/alat/cache yang diperlukan dan input Vite publik dipilih; otoritas daemon dan kredensial Turbo sekitar (ambient) dikecualikan. Tanda terima mengikat digest lingkungan dan konfigurasi, lockfile yang dibekukan, serta closure driver Xec yang terinstal tanpa mencatat nilai kredensial. `NODE_OPTIONS` dapat menetapkan batas sumber daya dan diagnostik, tetapi tidak boleh menyuntikkan loader eksternal ke dalam produsen. Kedua produsen menjalankan build dependensi yang tertunda di bawah kebijakan pnpm yang ada di repositori tanpa memulihkan cache efek samping native. Runtime yang disegel, Console, dan arsip paket yang dinormalisasi harus cocok. Bukti persiapan yang hilang, berubah, atau tidak kompatibel akan menghentikan kualifikasi. Job CI dan native tetap melakukan build spesifik targetnya masing-masing. Gerbang mandiri `pnpm check:reproducibility` melakukan dua build baru apabila tidak ada persiapan yang disediakan.

Di dalam setiap build workspace, `pnpm build` menjalankan `scripts/ci/workspace-build.mjs`, meminta `build` dan `build:titan` dalam satu grafik Turbo serta memverifikasi tugas yang direncanakan dan hash input terhadap `.turbo/runs/*.json`, sehingga prasyarat bersama berjalan sekali sementara urutan yang dideklarasikan tetap diberlakukan. `pnpm exec xec verify --ci --serial` menjalankan rangkaian verifikasi dengan `--concurrency=1` dan `--workspace-concurrency=1` saat mengisolasi builder dengan sumber daya terbatas. Job pengujian workspace penuh menyelesaikan build tersebut sebelum menjalankan `pnpm test:ci --only` dengan `TURBO_FORCE=true`: setiap pengujian paket normal dieksekusi tanpa memulihkan hasil cache, dan prasyarat build-nya sudah tersedia. Perintah pengembang biasa `pnpm test:ci` tetap membangun prasyarat. Perubahan ini menghilangkan pekerjaan duplikat; durasi rilis bergantung pada eksekusi lokal dan jarak jauh yang selesai.

Job reprodusibilitas CI menginstal workspace beku yang sama sebelum menjalankan `pnpm check:reproducibility`, yang memanggil mesin Xec yang dipin. Runner yang baru tidak bergantung pada Xec yang terinstal secara global maupun output build dari job lain.

Jalankan kualifikasi runtime untuk transisi instalasi terkelola:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` hanya mengirim (push) branch sumber yang tepat untuk CI; abaikan opsi ini jika publikasi Git ditangani secara terpisah. Perbandingan build independen, CI, dan transisi/rollback native berjalan secara bersamaan. `.xec/release-policy.mjs` memilih eksekutor CI dan versi Node yang tepat. Repositori ini menggunakan GitHub Actions; deployment aplikasi tidak memerlukan GitHub.

Kualifikasi mengikat setiap hasil ke commit kandidat, backend sebelumnya, kebijakan, dan versi Node build. Kualifikasi memerlukan semua job CI yang dikonfigurasi serta transisi dan rollback native pada setiap Node yang dikonfigurasi. Pemeriksaan ini mengesahkan pembaruan runtime; penerimaan npm saja tidak memenuhinya. Respons workflow dispatch yang hilang direkonsiliasi oleh intensi yang tersimpan; mengulang perintah tidak mengirimkan duplikat. Eksekusi native yang gagal tetap berstatus gagal. Periksa terlebih dahulu sebelum mencoba ulang eksekusi GitHub secara eksplisit; Xec akan mengamati percobaan barunya saat kualifikasi dilanjutkan.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Bukti persiapan disimpan di bawah `.release-artifacts/qualification/<commit>/preparation/`: `BUILD.json` milik runtime mencatat produksi, sedangkan `PREPARATION.json`, `sdk/`, dan `sdk-inventory.json` hanya difinalisasi setelah Xec menyegel batch yang diterima. `BUILD.json` saja bukan merupakan otoritas penerimaan konsumen maupun penerbitan. Direktori kualifikasi menyimpan `qualification.json` bersama bukti setiap tahap, ditambah `QUALIFICATION.json`, runtime, dan arsip SDK dari build independen yang diterima. Saat dilanjutkan, tahap yang telah selesai diverifikasi ulang dan digunakan kembali. Direktori build parsial bukanlah tanda terima yang lengkap. Mengulang `--qualify` akan melanjutkan kualifikasi runtime ini; perintah tersebut tidak menerbitkan paket.

`pnpm exec xec release <version> --status` memeriksa arsip npm yang diterima dan tanda terima penerbitan tanpa build, pengiriman workflow, atau perubahan tanda terima. Perintah ini melaporkan kesiapan penerbitan, bukan kesiapan aktivasi runtime.

CI native menyimpan runtime Linux aktual yang diuji. Xec mengunduhnya, memverifikasi sumber, eksekusi (run), percobaan (attempt), checksum arsip, dan digest runtime-nya, lalu mengekstraknya dengan validator arsip Omnitron. Untuk menggunakan volume build eksternal, letakkan checkout rilis, direktori sementara, dan cache pengelola paket di volume tersebut. Di Unix, Xec mewajibkan `.release-artifacts` dan direktori versinya berupa direktori nyata yang dimiliki oleh operator rilis dengan mode `0700`. Selesaikan dari checkout tersebut dengan `origin` mengarah ke repositori proyek.

Persiapan paket menguji CLI dan Netron React bersama-sama, SDK publik lengkap, dan Lumen secara mandiri. Pemeriksaan SSR, MCP, dan browser milik Lumen menggunakan paket yang terinstal beserta dependensi opsionalnya. Periksa `release.json`, digest SHA-512, dan `NOTES.md` di bawah `.release-artifacts/<version>/<commit>/`.

Terbitkan batch yang telah disegel:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Penerbitan memverifikasi inventaris arsip yang diterima, tanda terima produsen kanonis dan penerimaan, commit sumber, resep, kebijakan, dan lockfile dependensi. Penerimaan yang hilang, pembersihan yang tidak lengkap, atau bukti yang berubah akan mencegah penerbitan. Proses ini tidak mengulang build, pemeriksaan konsumen, atau hashing pohon runtime; proses penerbitan dapat menggunakan versi Node atau lingkungan yang berbeda dari produsen yang tercatat.

Hanya penerbit terkelola yang dapat mengunggah arsip yang telah disegel. Workflow GitHub mengunduh dependensi secara anonim dan tidak dapat menerbitkan. Operator lokal memerlukan keberhasilan push CI sumber untuk revisi yang tepat di `main`, bahkan untuk batch yang disiapkan secara terpisah.

### Akses registri dan pemulihan {#browser-approval-for-a-package-batch}

Simpan komit versi asli, tag beranotasi, dan direktori `.release-artifacts/`. Gunakan `pnpm exec xec release "$VERSION" --status` untuk menentukan langkah yang tersisa.

| Pengamatan | Langkah berikutnya |
| --- | --- |
| `waiting-for-preparation` | Ulangi `--ship --managed-registry` asli pada komit yang sama untuk menemukan permintaan GitHub yang tercatat. |
| `awaiting-acceptance` | Ulangi `--prepare` untuk persiapan lokal. Xec menggunakan kembali arsip tersegel tersebut. |
| `prepared` | Gunakan `--finish --managed-registry`. Xec memeriksa seluruh batch sebelum mendorong tag. |
| `partial-publication` | Periksa bukti unggahan asli. Setelah menyelesaikan ketidakpastian apa pun, gunakan `--resume --managed-registry` dengan tag jarak jauh yang persis sama. |
| `registry-receipts-complete` | Verifikasi `--published`. Pulihkan rilis GitHub secara terpisah jika tidak ditemukan. |

Unggahan yang tidak pasti bisa saja sudah berhasil. Konfirmasikan versi yang tersimpan dengan operator registri sebelum melanjutkan. Pertahankan jurnal tetap utuh. Unggahan kedua tidak aman sebagai pengujian.

Untuk memulihkan rilis GitHub yang hilang, tetapkan `CHECKOUT` ke root dari checkout bersih tag asli beserta arsip, catatan, dan bukti aslinya. Driver saat ini memverifikasi tag serta arsip yang diunduh dan dapat membuat rilis GitHub. Driver tidak dapat mengunggah paket atau mengubah rilis yang sudah ada.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Memperbaiki draf yang belum dikirim {#correct-an-unsubmitted-draft}

Jika kualifikasi menemukan cacat setelah persiapan lokal, pertahankan komit yang disiapkan dalam checkout bersih dari repositori yang sama beserta arsip aslinya. Komit perbaikannya di `main`, lalu jalankan `pnpm exec xec release <version> --supersede <old-checkout>` dari `main`. Xec memverifikasi artefak tersegel lama, menolak jurnal publikasi atau tag jarak jauh apa pun, dan mempertahankan objek beranotasi di bawah `refs/release-attempts/` sebelum menghapus tag lokal lama dengan compare-and-swap. Perintah ini tidak pernah mengubah versi npm atau referensi jarak jauh. Kemudian ulangi persiapan pada komit baru. Rilis yang sudah dikirimkan harus melanjutkan byte persisnya atau menggunakan versi baru.

### Pembaruan pengontrol terkelola {#managed-controller-updates}

Xec mengoordinasikan pembaruan melalui API siklus hidup Omnitron yang sudah ada. Daemon memiliki tanggung jawab atas pemeriksaan peran, pin runtime yang tidak dapat diubah (*immutable*), kunci operasi, progres, dan rollback. Xec tidak menghentikan layanan melalui SSH atau mengimplementasikan pemilik proses lain.

Dari checkout yang terkualifikasi, siapkan node jarak jauh terdaftar yang dipilih untuk versi rilis yang dipublikasikan:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Resep ini mengimpor runtime native yang dipertahankan, menyiapkan (*stage*) varian yang cocok, dan mengembalikan rencana Omnitron yang tahan lama (*durable*). Resep ini tidak mengaktifkannya. Tinjau rencana tersebut beserta dampaknya sebelum menerapkannya (sertakan `--release <version>` agar cocok dengan rencana yang ditinjau, ditambah `--managed-registry` saat menarik dari registri terkelola):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Untuk mengkualifikasikan versi yang dipublikasikan atau mengambil runtime komit sebelum perencanaan, gunakan `pnpm exec xec update qualify <version>` atau `pnpm exec xec update fetch <commit>`.

Operasi yang diblokir atau tidak pasti mempertahankan tanda terimanya dan mengembalikan status keluar bukan nol beserta alasan pengontrol. Ketidakcocokan migrasi memerlukan transisi basis data terpisah; resep ini tidak melewati penolakan tersebut.

Gunakan `--request-id <uuid>` untuk menggunakan kembali permintaan perencanaan yang sudah diketahui. Setelah respons aktivasi yang hilang, periksa atau rekonsiliasikan ID tersebut; jangan pernah memutar ulang aktivasi secara membabi buta. Runtime yang sudah terkualifikasi dari builder lain dapat disertakan dengan `--runtime <directory>`. `--cli <executable>` memilih CLI pengontrol armada.

Untuk batch pengembangan lokal yang telah selesai, gunakan perintah local-sync bawaan (atau `local-auto` jika cakupan stack lokal tidak berubah):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Persiapan mengembalikan tinjauan supervisi, Console, dan pilihan stack lokal yang persis. Penerapan digest dapat memulai ulang aplikasi-aplikasi tersebut; tinjau cakupan dan batasan pemulihan terlebih dahulu. Setelah interupsi, periksa status. Jika kandidat sudah melayani status yang ditinjau, gunakan `local-sync --review <sha256> --reconcile`; perintah ini mengamati penerimaan penuh tanpa memulai ulang apa pun. Minta pemulihan dengan `local-sync --review <sha256> --rollback` bila diperlukan. Pengamatan penerimaan yang kedaluwarsa tetap belum terkonfirmasi dan tidak dengan sendirinya mengizinkan mulai ulang lainnya. Tetapkan `OMNITRON_DEV_CACHE` atau gunakan `--cache-dir` untuk mempertahankan build terverifikasi di antara batch. Status, rekonsiliasi, dan pemulihan menggunakan kembali bukti yang dipertahankan dan tidak memulai build. Perintah lokal pendukung mencakup `local-stage` (menyiapkan artefak kandidat tanpa menerapkannya), `local-cleanup` (`--status` untuk memeriksa cache build, atau `--installed --status` dan `--installed --review <sha256>` untuk menonaktifkan runtime terinstal yang tidak direferensikan di bawah `$OMNITRON_HOME/runtime/releases/` sambil melindungi 5 versi terbaru, pohon yang baru-baru ini diakses, serta referensi aktif/rollback/Docker), `revalidate` (menjalankan `stack revalidate --checkout-restart` melalui CLI `--reader-commit` yang tersegel), `reattest` (mengonfirmasi peluncuran preserve satu proyek lokal), dan `local-sync --reserve-console` / `--discard-console` untuk mengelola reservasi kontainer Console. Komit lokal yang bersih menggunakan kembali pohon `node_modules` beku terverifikasi di bawah `.runtime-build.lock`, sementara pemeriksaan ruang build mengambil sampel ruang kosong setiap 2 detik (termasuk deteksi volume pendukung citra disk macOS otomatis; naikkan batas bawah kapasitas 1/64, yang dibatasi hingga 1–8 GiB, dengan `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Untuk deployment Linux tanpa pengawasan (*unattended*) dan penggantian sistem host A→C dingin (*cold*) secara langsung, gunakan perintah deployment terpadu dan generator peluncur:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` menangani `kind: 'platform'` (transisi Linux A→C langsung), `kind: 'owner'` (`ownerAdapter` yang disediakan proyek dengan pemeliharaan ingress host), dan kebijakan stack terdaftar (`stackAuto`). `xec host-client` menulis peluncur `0700` yang menurunkan hak root melalui `runuser` untuk menjalankan CLI akun layanan yang terdaftar.

Untuk transisi khusus backend, perintah terpisah di bawah ini mempertahankan pemilik eksekusi. Xec menjalankan Node dan CLI milik kandidat tersegel itu sendiri sehingga pemeriksaan admisi memahami persyaratannya; `--cli` tidak dapat menggantikan CLI yang lebih lama untuk operasi pemeriksaan/penerapan lokal ini:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Perintah-perintah ini mempertahankan pemilik eksekusi. Transisi pemilik, guardian, atau skema yang diperlukan dilaporkan oleh Omnitron dan harus mengikuti rencananya sendiri yang telah ditinjau; transisi tersebut tidak pernah digabungkan secara diam-diam ke dalam pembaruan backend. Pembaruan kontainer Console juga merupakan operasi layanan terpisah bila diwajibkan oleh konfigurasi deployment-nya.

Latihan CI (*CI rehearsal*) menjalankan rilis melalui CLI Xec aktual terhadap registri loopback. Ini mencakup publikasi parsial, visibilitas tertunda, digest yang bertentangan, dan ref Git yang persis. Pengujian kualifikasi mencakup pekerjaan yang gagal dan dilewati, respons dispatch yang hilang, build yang dilanjutkan, dan bukti yang tidak lengkap. Pengujian pembaruan memverifikasi bahwa perencanaan tidak dapat mengaktifkan backend dan aktivasi yang tidak pasti tidak diulangi.

## Laporkan masalah {#report-a-problem}

Sertakan versi paket, versi Node.js, sistem operasi, perilaku yang diharapkan, perilaku yang diamati, dan reproduksi minimal dalam [isu sumber](https://github.com/omnitron-dev/omni/issues/new). Laporkan masalah dokumentasi di [repositori situs web](https://github.com/omnitron-dev/website/issues/new). Untuk laporan keamanan, ikuti [kebijakan keamanan](./security.md).

Kontribusi menggunakan lisensi MIT proyek ini.
