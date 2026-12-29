---
sidebar_position: 1
id: "id/community/contributing"
slug: "/id/docs/community/contributing"
title: "Berkontribusi"
description: "Siapkan repositori sumber atau dokumentasi dan verifikasi perubahan yang terfokus."
locale: "id"
canonicalId: "community/contributing"
canonicalSha256: "4caf7885fb7e61fe"
---

# Berkontribusi {#contributing}

Omnitron mengelola dua repositori publik:

| Repositori | Isi |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, paket, supervisor, CLI, dan konsol web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Situs dokumentasi ini |

Setiap repositori memiliki manifes paket dan lockfile masing-masing. Pilih lokasinya
secara independen. Pemeriksaan sumber dokumentasi menerima path ke checkout Omni
yang diperoleh secara terpisah sebagai argumen eksplisit; situs web tidak
menemukannya dari direktori induk. Ganti contoh path absolut di bawah ini dengan
path Anda sendiri.

## Bekerja pada runtime {#work-on-the-runtime}

Gunakan [persyaratan runtime](../getting-started/installation.md#prerequisites) untuk paket yang Anda build dan versi pnpm yang dideklarasikan dalam `package.json` workspace.
Docker diperlukan untuk pengujian yang menggunakan layanan eksternal. [Periksa akses paket](../getting-started/package-registry.md#access) sebelum menginstal. Proyek ini merutekan paket platform dan dependensi pihak ketiga melalui registri Omnitron. Instalasi biasa tidak memerlukan akun.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Jalankan pemeriksaan paket yang relevan sebelum pemeriksaan workspace secara luas:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

`pnpm -F @omnitron-dev/omnitron typecheck` milik Omnitron memeriksa implementasi
Node.js dan setiap pengujian server. `typecheck:tests` menjalankan pemeriksaan
terakhir tersebut secara terpisah. Fixture server mempertahankan pengaturan ketat
backend, dengan resolusi modul yang digunakan oleh Vitest. `pnpm -F @omnitron/console typecheck`
memeriksa implementasi browser dan semua pengujian Console terhadap kontrak Prism
dan browser yang sama. Perintah-perintah ini dijalankan dalam job typecheck CI workspace.
Pengujian yang berhasil dieksekusi juga harus memenuhi tipe publiknya saat ini;
jangan menyembunyikan field fixture yang usang atau bukti yang hilang di balik cast.

Teruskan path pengujian secara langsung ke skrip pnpm, misalnya:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

`pnpm test` di root menjalankan suite workspace. `pnpm test:ci` memulai proyek
Compose khusus, menjalankan suite tersebut, dan menghapus resource pengujiannya
baik saat berhasil maupun gagal. CI menjalankan suite lengkap selain gerbang rilis
dan keamanan yang terfokus; gerbang terfokus yang lolos tidak menggantikan eksekusi
penuh. Untuk pengujian lokal berulang, gunakan `pnpm test:up` dan `pnpm test:down`
sebagai gantinya. Suite yang didukung Redis juga menggunakan infrastruktur pengujian
nyata di CI. `USE_MOCK_REDIS=true` adalah mode khusus unit yang eksplisit; Redis
yang tidak tersedia tidak akan memilihnya secara diam-diam. Baca
[Pengujian](../testing/index.md) untuk memahami perbedaan antara pengujian unit,
integrasi, dan lintas-runtime.

## Memperbarui dependensi bersama-sama {#update-dependencies-together}

Perbarui manifes dan lockfile dalam checkout yang terisolasi, lalu build dan uji
sebelum mengubah deployment yang sedang berjalan. Gunakan versi manajer paket yang
disematkan dalam `package.json`; pnpm versi lebih lama tidak dapat membaca setiap
lockfile yang dihasilkan oleh pnpm 12. Workspace menyimpan aturan resolusi, patch,
dan izin skrip siklus hidup eksplisit dalam `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Tinjau migrasi versi mayor dan rentang peer. Override keamanan transitif lintas
versi mayor memerlukan pemeriksaan kompatibilitas untuk API pengonsumsi yang
sebenarnya; mengubah resolusinya saja tidak membuktikan kompatibilitas. Pertahankan
pemeriksaan rantai pasokan manajer paket dan tinjau pengecualian spesifik versi.
Jalankan pemeriksaan untuk jalur runtime, browser, dan CLI yang terdampak.

Workspace menggunakan tata letak pnpm hoisted yang dideklarasikan dalam `pnpm-workspace.yaml`.
Tata letak ini mengaktifkan arsip `bundledDependencies` standar untuk toolchain ekstraksi KB:
`ts-morph` dan pohon dependensinya dipaketkan dari lockfile yang telah diuji. Ini menjaga
implementasi glob yang telah diperbaiki tetap berada dalam paket yang dipublikasikan.
Pengonsumsi memilih tata letak instalasinya sendiri dan tidak memerlukan override workspace
Omnitron. Instal ulang dengan `pnpm install --frozen-lockfile` saat mengubah tata letak
workspace; konfigurasi manajer paket lokal tidak boleh menimpa tata letak yang terlacak.

Workspace menginstal compiler TypeScript 7 native sebagai `@typescript/native`
dan Compiler API yang kompatibel saat ini sebagai `typescript` melalui alias npm
`@typescript/typescript6`. `tsc` menggunakan compiler native; ESLint dan perkakas
berbasis API menggunakan paket kompatibilitas. Keduanya adalah alat pengembangan,
bukan persyaratan runtime untuk aplikasi.

`pnpm check:packages` memaketkan setiap workspace publik dan memverifikasi bahwa
semua ekspor, tipe, dan titik masuk perintah yang dideklarasikan ada di dalam arsip.
CI menjalankannya setelah melakukan build. Tambahkan `--install-consumer /absolute/new/directory`
untuk menguji arsip dalam tiga instalasi independen. Runtime CLI dan Lumen masing-masing
menggunakan `npm install` biasa. SDK lengkap diinstal dari lockfile baru dengan `npm ci`.
Setiap instalasi memverifikasi arsip dan mengaudit dependensi produksinya. Persiapan rilis
memerlukan audit tersebut dan pemeriksaan runtime publik, termasuk ekstraksi TypeScript
dan tulis/baca jurnal SQLite. Audit yang tidak tersedia atau kerentanan yang dilaporkan
akan menggagalkan persiapan; audit workspace yang bersih tidak dapat menggantikan
pemeriksaan pengonsumsi ini.

Saat sebuah pustaka menyematkan dependensi pengembangan, cantumkan nama persisnya di
`package.json#tsup.noExternal` dan gunakan daftar tersebut dalam build tsup. Pemeriksaan
sumber menerima input build tersebut; pemeriksaan arsip menolak impor JavaScript atau
deklarasi tipe yang masih memerlukan paket tersebut pada mesin pengonsumsi.

Netron React menyediakan deklarasi ESM dan CommonJS. Paket pengujian menggunakan
dukungan `require(esm)` native Node.js 22.12+ untuk kondisi entri CommonJS-nya. Validasi
aplikasi pengonsumsi terhadap artefak paket yang sama dan pastikan Titan terselesaikan
ke satu instance per aplikasi. Pertahankan lockfile, artefak, dan snapshot state
sebelumnya untuk rollback. Eksperimen imutabel yang menyematkan runtime lebih lama
memerlukan pendaftaran terpisah untuk lingkungan yang ditingkatkan; mengganti hash
yang tercatat akan mengubah eksperimen alih-alih mereproduksinya.

Workspace Omnitron menyematkan Xec dalam manifes root-nya. Manifes paket dan lockfile
yang di-commit mengidentifikasi setiap dependensi beserta integritasnya. Konfigurasi
workspace mendeklarasikan override dan patch. Periksa rilis bertag saat mereproduksi
build yang lebih lama, termasuk arsip apa pun yang tercatat di bawah `vendor/`. Jalankan
pemeriksaan dependensi dan pengonsumsi paket saat memperbarui input ini; jangan
menambahkan transport SSH kedua ke Omnitron.

Sejak Omnitron 0.4.13, pemulihan cadangan memerlukan kontrak kepemilikan eksekusi
Xec Core 0.13.2. Persiapan rilis memeriksa dependensi aplikasi yang dideklarasikan
dan paket yang terinstal sebelum mengubah versi atau memulai build. Build terisolasi
lokal mengulangi pemeriksaan tersebut setelah instalasi beku (frozen install).
Saat memperbarui kontrak tersebut, publikasikan paket Xec yang diperlukan dan perbarui
lockfile sebelum persiapan; kontrak yang hilang gagal secara eksplisit. Arsip tersegel
yang ada tetap dapat diperiksa atau dipublikasikan tanpa membangunnya ulang. Penggerak
repositori tetap berupa CLI terpublikasi yang disematkan; biner Xec yang di-build secara
lokal bukanlah pengganti kontrak runtime terpublikasi yang diperlukan.

Pengonsumsi yang melakukan pengembangan terhadap sumber Omnitron dapat menggunakan
dependensi `link:` relatif ke satu checkout. Jaga kesesuaian antara manifes dan override
workspace-nya. Builder rilis mereproduksi tata letak tersebut dengan klon Git yang bersih
dan memeriksa bahwa setiap tautan framework terselesaikan ke dalam klon yang dipilih.
Lockfile pnpm 12 berisi dokumen YAML terpisah untuk paket perkakas dan aplikasi;
perkakas rilis membaca grafik pengimpor aplikasi di seluruh dokumen tersebut.

## Bekerja pada dokumentasi {#work-on-the-documentation}

Klon situs web ke direktori yang Anda pilih. Checkout Omni tidak diperlukan untuk
menginstal, mempratinjau, atau mem-build situs dengan renderer-nya yang telah dirilis:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Server pengembangan mencetak URL lokalnya. Jalankan pemeriksaan berikut dari root
repositori situs web sebelum mengirimkan perubahan:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Build produksi menolak tautan halaman dan anchor yang rusak. Uji pencarian terhadap
build produksi dengan `pnpm serve`; indeks pencarian lokal dihasilkan selama build.

Pemeriksaan inventaris sumber juga memerlukan revisi sumber Omni yang tercatat
dalam `src/data/api-index.json`. Untuk perubahan khusus prosa, perintah berikut
membuat checkout sumber terpisah pada revisi tersebut. Jalankan perintah tersebut
dari root situs web dan pilih tujuan yang belum digunakan untuk `OMNI_SOURCE_DIR`;
tujuannya tidak harus berbagi direktori induk yang sama dengan situs web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Pemeriksaan inventaris ini tidak memerlukan penginstalan atau pem-build-an runtime Omni.
Untuk checkout sumber yang sudah ada, tetapkan `OMNI_SOURCE_DIR` ke path absolutnya
dan verifikasi commit-nya dengan `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` sebelum
menjalankan `pnpm check:source "$OMNI_SOURCE_DIR"` dari root situs web.

Pemeriksaan ini membandingkan inventaris, perintah CLI, subpath paket, nilai default,
nama layanan, dan cakupan katalog dengan sumber. Pemeriksaan ini juga memverifikasi
indeks API yang dihasilkan terhadap commit yang sama persis dari checkout tersebut.
Pemeriksaan ini tidak membuktikan bahwa setiap contoh dokumentasi dapat berjalan;
eksekusi contoh yang Anda ubah.

Saat mendokumentasikan API publik yang lebih baru, tetapkan `OMNI_SOURCE_DIR` ke
checkout platform yang bersih dan sudah di-commit yang berisi perubahan tersebut.
Dari root situs web, jalankan `pnpm docs:api "$OMNI_SOURCE_DIR"` dan tinjau indeks
yang dihasilkan bersama perubahan panduan. Push commit Omni yang tepat tersebut
sebelum mem-push situs web: CI akan melakukan checkout terhadapnya sebelum memverifikasi
dokumentasi, dan tautan deklarasi mengarah ke sana. Revisi sumber yang belum
dipublikasikan gagal saat checkout dengan `upload-pack: not our ref`; push sumber
yang telah ditinjau dan jalankan ulang pemeriksaan tanpa mengubah pin. Renderer situs
dan contoh langsung tetap menggunakan versi Lumen dan Prism yang telah dirilis dalam
lockfile situs web.

## Menulis halaman yang berguna {#write-a-useful-page}

Nyatakan hasil dan prasyarat terlebih dahulu. Gunakan nama file lengkap untuk contoh
yang dapat dijalankan dan beri label kutipan sebagai kutipan. Jelaskan nilai default
konfigurasi, error, perilaku siklus hidup, dan langkah operasional berikutnya jika
hal tersebut memengaruhi pembaca.

- Gunakan huruf kapital awal kalimat (sentence case), bahasa kode eksplisit, dan tautan relatif.
- Pastikan referensi pihak ketiga tetap relevan dengan dependensi atau integrasi yang sebenarnya.
- Gunakan nama contoh yang netral dan domain contoh yang dicadangkan.
- Tautkan ke path sumber publik yang dapat diselesaikan oleh checkout baru.
- Tandai proposal dengan **Design RFC** dan bedakan dari API yang sudah dirilis.
- Tambahkan halaman ke `src/data/sidebars.json` agar pembaca dapat menemukannya.

## Mengubah kode {#change-the-code}

Ikuti konvensi paket yang ada dan instruksi repositori. Selama refactoring, hapus
implementasi yang digantikan, alias, dan pemanggilnya dalam perubahan yang sama.
Perbarui ekspor publik, pengujian, dan dokumentasi secara bersamaan, serta
dokumentasikan migrasi saat kontrak publik berubah. Untuk perbaikan bug, tambahkan
pengujian regresi yang menguji perilaku yang gagal tersebut.

Pertahankan impor khusus tipe (type-only) secara eksplisit dan gunakan ekstensi `.js`
untuk impor ESM relatif. Gunakan konfigurasi lint dan pemformatan repositori.

## Mengirimkan perubahan {#submit-a-change}

Buka pull request yang terfokus pada repositori yang Anda ubah. Jelaskan masalahnya,
perilaku yang dihasilkan, dan pemeriksaan yang benar-benar Anda jalankan. Tautkan PR
dokumentasi terkait saat kode dan panduan perlu diubah bersama.

Gunakan judul conventional commit yang deskriptif, seperti
`fix(titan-cache): invalidate tagged entries` atau
`docs(netron): explain HTTP startup`.

## Proses rilis {#release-process}

Repositori ini menggunakan Xec sebagai mesin skripnya. Jalankan resep yang telah di-commit melalui CLI yang dipinkan dan diinstal oleh `pnpm install --frozen-lockfile`; `pnpm release` adalah titik masuk yang sama dengan `pnpm exec xec release`. Tidak diperlukan publisher sementara maupun pengaturan shell pribadi.

Implementasinya berada di `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce`, dan `update`. Perintah-perintah ini mendaftarkan opsi, argumen, dan subperintah pembaruannya secara langsung ke Xec; tidak ada parser argumen kedua maupun skrip rilis alternatif. Gunakan `pnpm exec xec release --help`, `pnpm exec xec update --help`, atau `--help` pada subperintah tertentu. Opsi yang tidak dikenal, argumen tambahan, dan operasi rilis yang saling bertentangan akan gagal sebelum aksi dijalankan.

Dari `main` yang bersih, pilih `VERSION` stabil yang belum digunakan dan catat perubahannya di bawah `## [Unreleased]` pada `CHANGELOG.md`. Periksa inventaris paket dan rencananya.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Dry run memeriksa ketersediaan tag remote dan paket tanpa memesan versi tersebut. Untuk rilis lengkap, publisher yang ditunjuk menjalankan perintah berikutnya di host operator. **Langkah ini melakukan push sumber dan tag, memublikasikan paket, dan membuat rilis GitHub.** Layanan yang sedang berjalan tidak akan disentuh.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` meminta persiapan Linux di GitHub dan menunggu job CI sumber yang diwajibkan pada commit yang tepat tersebut. Xec memverifikasi batch tersegel dan tag sebelum publisher lokal dapat mengunggah. Tanda terima akhir `complete: true` dihasilkan setelah pemeriksaan arsip, versi, revisi Git, dan catatan rilis. `--published` membandingkan metadata registri publik dengan tag GitHub dan inventaris secara independen dari arsip lokal.

### Persiapkan secara lokal {#prepare-a-release-locally}

Untuk persiapan lokal secara terpisah dan publikasi di kemudian waktu, mulailah dari commit sumber yang tepat.

```sh
pnpm exec xec release <version> --prepare
```

Perintah ini melakukan commit versi publik yang disinkronkan, membangun dan memeriksa arsip paket dalam ekspor sumber yang terisolasi, serta membuat tag beranotasi lokal setelah penerimaan konsumen. Publikasi menggunakan arsip yang telah diterima tersebut. Perbandingan build independen, CI, serta transisi/rollback native termasuk dalam kualifikasi runtime terpisah di bawah ini; publikasi npm tidak memerlukan kualifikasi tersebut maupun mengaktifkan instalasi.

Producer membangun dan membekukan runtime-nya sekali. Xec mengemas setiap paket publik sekali, menambahkan provenans sumbernya yang tepat, memvalidasinya, dan mempertahankan batch imutabel yang dihasilkan sebelum penerimaan konsumen. Pemeriksaan konsumen membaca byte arsip yang sama tersebut; pemeriksaan tersebut tidak pernah mengemas ulang penggantinya. Kontrak ini memerlukan Xec Ops yang telah dipublikasikan. Untuk Omnitron 0.4.43, workspace dan CLI meminkan paket Xec yang kompatibel pada `^0.13.10`. Pertahankan lockfile yang telah di-commit.

Jika penerimaan gagal, ulangi `--prepare` dari commit bersih dan input yang sama. Xec memverifikasi `producer.json` dan setiap arsip, lalu menjalankan penerimaan dalam snapshot khusus sumber yang baru. Proses ini menginstal alat verifikasi, tetapi tidak membangun ulang producer. File `release.json` akhir hanya ditulis setelah penerimaan dan pembersihan berhasil. Input yang berubah atau arsip yang rusak akan ditolak secara eksplisit, bukan dianggap sebagai cache miss yang diam-diam memulai build baru.

Kualifikasi runtime memverifikasi build pertama yang telah diterima dan melakukan satu build tambahan dari checkout baru dengan instalasi yang dibekukan. Oleh karena itu, persiapan dan kualifikasi runtime secara total menggunakan dua clean build yang independen. Keduanya menggunakan commit, versi Node, platform, arsitektur, pnpm yang dipinkan, dan kebijakan build yang sama, dengan pembacaan build-cache dinonaktifkan. Lingkungan diganti secara eksplisit alih-alih ditumpuk: pengaturan sistem/alat/cache yang diperlukan dan input Vite publik dipilih; otoritas daemon dan kredensial Turbo ambien dikecualikan. Tanda terima mengikat digest lingkungan dan konfigurasi, lockfile yang dibekukan, serta closure driver Xec yang terinstal tanpa mencatat nilai kredensial. `NODE_OPTIONS` dapat menetapkan batas sumber daya dan diagnostik, tetapi tidak boleh menyuntikkan loader eksternal ke dalam producer. Kedua producer menjalankan build dependensi yang tertunda di bawah kebijakan pnpm yang telah di-commit tanpa memulihkan cache efek samping native. Runtime tersegel, Console, dan arsip paket yang dinormalisasi harus cocok. Bukti persiapan yang hilang, berubah, atau tidak kompatibel akan menghentikan kualifikasi. Job CI dan native tetap melakukan build spesifik targetnya masing-masing. Gerbang `pnpm check:reproducibility` mandiri melakukan dua build baru apabila tidak ada persiapan yang disediakan.

Di dalam setiap build workspace, `pnpm build` meminta `build` dan `build:titan` dalam satu grafik Turbo, sehingga prasyarat bersama dijalankan sekali sementara urutan yang dideklarasikan tetap ditegakkan. Job pengujian workspace penuh menyelesaikan build tersebut sebelum menjalankan `pnpm test:ci --only` dengan `TURBO_FORCE=true`: setiap pengujian paket normal dijalankan tanpa memulihkan hasil cache, dan prasyarat build-nya sudah tersedia. Perintah pengembang biasa `pnpm test:ci` tetap membangun prasyarat. Perubahan ini menghilangkan pekerjaan duplikat; total waktu rilis bergantung pada proses lokal dan remote yang selesai.

Job reproduktibilitas CI menginstal workspace beku yang sama sebelum menjalankan `pnpm check:reproducibility`, yang memanggil mesin Xec yang dipinkan. Runner baru tidak bergantung pada Xec yang terinstal secara global atau output build dari job lain.

Jalankan kualifikasi runtime untuk transisi instalasi terkelola:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` hanya melakukan push cabang sumber yang tepat untuk CI; abaikan opsi ini ketika publikasi Git ditangani secara terpisah. Perbandingan build independen, CI, dan transisi/rollback native berjalan secara bersamaan. `.xec/release-policy.mjs` memilih eksekutor CI dan versi Node yang tepat. Repositori ini menggunakan GitHub Actions; deployment aplikasi tidak memerlukan GitHub.

Kualifikasi mengikat setiap hasil pada commit kandidat, backend sebelumnya, kebijakan, dan versi Node build. Kualifikasi ini mewajibkan semua job CI yang dikonfigurasi serta transisi dan rollback native pada setiap Node yang dikonfigurasi. Pemeriksaan ini mengesahkan pembaruan runtime; penerimaan npm saja tidak mencukupinya. Respons dispatch workflow yang hilang direkonsiliasi berdasarkan niat yang tersimpan; mengulang perintah tidak akan mengirimkan dispatch duplikat. Proses native yang gagal tetap berstatus gagal. Periksa kegagalan tersebut sebelum mencoba ulang proses GitHub secara eksplisit; Xec akan mengamati percobaan barunya saat kualifikasi dilanjutkan.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Bukti persiapan disimpan di bawah `.release-artifacts/qualification/<commit>/preparation/`: file `BUILD.json` milik runtime mencatat produksi, sedangkan `PREPARATION.json`, `sdk/`, dan `sdk-inventory.json` hanya difinalisasi setelah Xec menyegel batch yang diterima. `BUILD.json` saja bukan merupakan bukti penerimaan konsumen maupun otoritas publikasi. Direktori kualifikasi menyimpan `qualification.json` berisi bukti setiap tahap, ditambah `QUALIFICATION.json`, arsip runtime, dan arsip SDK dari build independen yang diterima. Saat dilanjutkan, tahap yang telah selesai diverifikasi ulang dan digunakan kembali. Direktori build parsial bukanlah tanda terima yang selesai. Mengulangi `--qualify` akan melanjutkan kualifikasi runtime ini; perintah tersebut tidak memublikasikan paket.

`pnpm exec xec release <version> --status` memeriksa arsip npm yang diterima dan tanda terima publikasi tanpa build, dispatch workflow, atau perubahan tanda terima. Perintah ini melaporkan kesiapan publikasi, bukan kesiapan aktivasi runtime.

CI native menyimpan runtime Linux aktual yang telah diuji. Xec mengunduhnya, memverifikasi sumber, run, percobaan, checksum arsip, dan digest runtime-nya, lalu mengekstraknya menggunakan validator arsip Omnitron. Untuk menggunakan volume build eksternal, tempatkan checkout rilis, direktori sementara, dan cache pengelola paket pada volume tersebut. Di Unix, Xec mensyaratkan `.release-artifacts` dan direktori versinya berupa direktori nyata yang dimiliki oleh operator rilis dengan mode `0700`. Selesaikan proses dari checkout tersebut dengan `origin` mengarah ke repositori proyek.

Persiapan paket menguji CLI dan Netron React bersama-sama, SDK publik lengkap, serta Lumen secara mandiri. Pemeriksaan SSR, MCP, dan browser milik Lumen menggunakan paket yang terinstal beserta dependensi opsionalnya. Periksa `release.json`, digest SHA-512, dan `NOTES.md` di bawah `.release-artifacts/<version>/<commit>/`.

Publikasikan batch tersegel:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

Publikasi memverifikasi inventaris arsip yang diterima, tanda terima producer kanonik dan tanda terima penerimaan, commit sumber, resep, kebijakan, dan lockfile dependensi. Penerimaan yang hilang, pembersihan yang tidak lengkap, atau bukti yang berubah akan mencegah publikasi. Proses ini tidak mengulang build, pemeriksaan konsumen, atau hashing pohon runtime; proses publikasi dapat menggunakan versi Node atau lingkungan yang berbeda dari producer yang tercatat.

Hanya publisher terkelola yang dapat mengunggah arsip tersegel. Workflow GitHub mengunduh dependensi secara anonim dan tidak dapat melakukan publikasi. Operator lokal memerlukan push CI sumber yang berhasil untuk revisi yang tepat di `main`, bahkan untuk batch yang dipersiapkan secara terpisah.

### Akses dan pemulihan registri {#browser-approval-for-a-package-batch}

Simpan commit versi asli, annotated tag, dan direktori `.release-artifacts/`.
Gunakan `pnpm exec xec release "$VERSION" --status` untuk menentukan langkah
yang tersisa.

| Pengamatan | Langkah berikutnya |
| --- | --- |
| `waiting-for-preparation` | Ulangi `--ship --managed-registry` asli pada commit yang sama untuk menemukan permintaan GitHub yang tercatat. |
| `awaiting-acceptance` | Ulangi `--prepare` untuk persiapan lokal. Xec menggunakan kembali arsip yang telah disegel. |
| `prepared` | Gunakan `--finish --managed-registry`. Xec memeriksa seluruh batch sebelum melakukan push tag. |
| `partial-publication` | Periksa tanda terima unggahan asli. Setelah menyelesaikan ketidakpastian apa pun, gunakan `--resume --managed-registry` dengan remote tag yang tepat. |
| `registry-receipts-complete` | Verifikasi `--published`. Pulihkan rilis GitHub secara terpisah jika tidak ada. |

Unggahan yang statusnya tidak pasti mungkin sebenarnya sudah berhasil. Konfirmasikan
versi yang tersimpan dengan operator registri sebelum melanjutkan. Pertahankan
jurnal tetap utuh. Mengunggah ulang untuk kedua kalinya tidak aman jika dijadikan pengujian.

Untuk memulihkan rilis GitHub yang hilang, atur `CHECKOUT` ke root checkout bersih
dari tag asli beserta arsip, catatan, dan tanda terima aslinya. Driver saat ini
memverifikasi tag dan arsip yang diunduh serta dapat membuat rilis GitHub. Driver
tidak dapat mengunggah paket atau mengubah rilis yang sudah ada.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Memperbaiki draf yang belum dikirim {#correct-an-unsubmitted-draft}

Jika kualifikasi menemukan cacat setelah persiapan lokal, pertahankan commit
yang telah disiapkan dalam checkout bersih dari repositori yang sama beserta
arsip aslinya. Commit perbaikan tersebut di `main`, lalu jalankan
`pnpm exec xec release <version> --supersede <old-checkout>` dari `main`.
Xec memverifikasi artefak lama yang disegel, menolak jurnal publikasi atau remote
tag apa pun, dan mempertahankan objek beranotasi di bawah `refs/release-attempts/`
sebelum menghapus tag lokal lama dengan compare-and-swap. Xec tidak pernah mengubah
versi npm atau referensi remote. Setelah itu, ulangi persiapan pada commit baru.
Rilis yang sudah dikirim harus melanjutkan byte persisnya atau menggunakan versi baru.

### Pembaruan controller terkelola {#managed-controller-updates}

Xec mengoordinasikan pembaruan melalui API siklus hidup Omnitron yang sudah ada.
Daemon memiliki kendali penuh atas pemeriksaan peran, pin runtime yang tidak dapat
diubah, penguncian operasi, progres, dan rollback. Xec tidak menghentikan layanan
melalui SSH maupun mengimplementasikan pemilik proses lain.

Dari checkout yang telah lolos kualifikasi, siapkan node remote terdaftar yang
dipilih untuk versi rilis yang telah diterbitkan:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Resep ini mengimpor runtime native yang dipertahankan, menyiapkan varian yang
cocok, dan mengembalikan rencana Omnitron yang tahan lama. Resep ini tidak
mengaktifkannya. Tinjau rencana tersebut beserta dampaknya sebelum menerapkannya
(sertakan `--release <version>` agar sesuai dengan rencana yang ditinjau, serta
`--managed-registry` saat menarik dari registri terkelola):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Untuk mengualifikasi versi yang telah diterbitkan atau mengambil runtime commit
sebelum perencanaan, gunakan `pnpm exec xec update qualify <version>` atau
`pnpm exec xec update fetch <commit>`.

Operasi yang diblokir atau tidak pasti akan mempertahankan tanda terimanya dan
mengembalikan status keluar bukan nol disertai alasan dari controller. Ketidakcocokan
migrasi memerlukan transisi basis data terpisah; resep tidak melewati penolakan tersebut.

Gunakan `--request-id <uuid>` untuk menggunakan kembali permintaan perencanaan yang
sudah diketahui. Setelah respons aktivasi hilang, periksa atau rekonsiliasi ID
tersebut; jangan pernah memutar ulang aktivasi secara membabi buta. Runtime yang
sudah dikualifikasi dari builder lain dapat disediakan dengan `--runtime <directory>`.
`--cli <executable>` memilih CLI fleet controller.

Untuk batch pengembangan lokal yang telah selesai, gunakan perintah native
local-sync (atau `local-auto` saat cakupan stack lokal tidak berubah):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Persiapan mengembalikan tinjauan supervisi, Console, dan pilihan stack lokal yang
tepat. Menerapkan digest dapat memulai ulang aplikasi tersebut; tinjau cakupan
dan batasan pemulihan terlebih dahulu. Setelah terjadi interupsi, periksa status.
Jika kandidat sudah melayani status yang ditinjau, gunakan
`local-sync --review <sha256> --reconcile`; perintah ini mengamati penerimaan penuh
tanpa memulai ulang apa pun. Minta pemulihan dengan
`local-sync --review <sha256> --rollback` bila diperlukan. Pengamatan penerimaan
yang kedaluwarsa tetap tidak terkonfirmasi dan tidak dengan sendirinya mengizinkan
restart lain. Atur `OMNITRON_DEV_CACHE` atau gunakan `--cache-dir` untuk
mempertahankan build terverifikasi antar-batch. Status, rekonsiliasi, dan
pemulihan menggunakan kembali bukti yang tersimpan dan tidak memulai build baru.
Perintah lokal pendukung mencakup `local-stage` (menyiapkan artefak kandidat
tanpa menerapkannya), `local-cleanup` (`--status` untuk memeriksa artefak lokal
yang dipertahankan), dan `local-sync --reserve-console` / `--discard-console`
untuk mengelola reservasi kontainer Console.

Untuk transisi khusus backend, perintah terpisah di bawah ini mempertahankan
pemilik eksekusi. Xec menjalankan Node dan CLI milik kandidat yang disegel
sendiri agar pemeriksaan admisi memahami kebutuhannya; `--cli` tidak dapat
menggantikan CLI yang lebih lama untuk operasi pemeriksaan/penerapan lokal ini:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Perintah-perintah ini mempertahankan pemilik eksekusi. Transisi pemilik,
guardian, atau skema yang diperlukan dilaporkan oleh Omnitron dan harus mengikuti
rencananya sendiri yang telah ditinjau; transisi tersebut tidak pernah digabungkan
secara diam-diam ke dalam pembaruan backend. Memperbarui kontainer Console juga
merupakan operasi layanan terpisah jika diwajibkan oleh konfigurasi deployment-nya.

Latihan CI menjalankan rilis melalui CLI Xec yang sebenarnya terhadap registri
loopback. Pengujian ini mencakup publikasi parsial, visibilitas tertunda, digest
yang bertentangan, dan ref Git yang tepat. Pengujian kualifikasi mencakup job yang
gagal dan dilewati, respons dispatch yang hilang, build yang dilanjutkan, serta
bukti yang tidak lengkap. Pengujian pembaruan memverifikasi bahwa perencanaan tidak
dapat mengaktifkan backend dan aktivasi yang tidak pasti tidak diulang.

## Laporkan masalah {#report-a-problem}

Sertakan versi paket, versi Node.js, sistem operasi, perilaku yang diharapkan,
perilaku yang teramati, dan reproduksi minimal dalam
[issue sumber](https://github.com/omnitron-dev/omni/issues/new).
Laporkan masalah dokumentasi di
[repositori situs web](https://github.com/omnitron-dev/website/issues/new).
Untuk laporan keamanan, ikuti [kebijakan keamanan](./security.md).

Kontribusi menggunakan lisensi MIT proyek ini.
