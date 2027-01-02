---
sidebar_position: 1
id: "id/community/contributing"
slug: "/id/docs/community/contributing"
title: "Berkontribusi"
description: "Siapkan repositori kode sumber atau dokumentasi dan verifikasi perubahan yang terfokus."
locale: "id"
canonicalId: "community/contributing"
canonicalSha256: "382c21a6b36fbe49"
---

# Berkontribusi {#contributing}

Omnitron mengelola dua repositori publik:

| Repositori | Konten |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, paket, supervisor, CLI, dan konsol web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Situs dokumentasi ini |

Setiap repositori memiliki manifes paket dan lockfile masing-masing. Pilih lokasinya
secara independen. Pemeriksaan sumber dokumentasi menerima path ke checkout Omni
yang diperoleh secara terpisah sebagai argumen eksplisit; situs web tidak mencarinya
dari direktori induk. Ganti contoh path absolut di bawah ini dengan path Anda sendiri.

## Bekerja pada runtime {#work-on-the-runtime}

Gunakan [persyaratan runtime](../getting-started/installation.md#prerequisites) untuk paket yang Anda bangun dan versi pnpm yang dideklarasikan di `package.json` workspace.
Docker diperlukan untuk pengujian yang menggunakan layanan eksternal. [Periksa akses paket](../getting-started/package-registry.md#access) sebelum menginstal. Proyek ini mengarahkan paket platform dan dependensi pihak ketiga melalui registri Omnitron. Instalasi biasa tidak memerlukan akun.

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

`pnpm -F @omnitron-dev/omnitron typecheck` milik Omnitron memeriksa implementasi Node.js
dan setiap pengujian server. `typecheck:tests` menjalankan pemeriksaan yang terakhir tersebut
secara tersendiri. Fixture server mempertahankan pengaturan ketat backend, dengan
resolusi modul yang digunakan oleh Vitest. `pnpm -F @omnitron/console typecheck` memeriksa
implementasi browser dan semua pengujian Console terhadap kontrak Prism dan
browser yang sama. Perintah-perintah ini berjalan dalam job typecheck CI workspace.
Pengujian yang berhasil dieksekusi juga harus memenuhi tipe publiknya saat ini;
jangan menyembunyikan field fixture yang sudah usang atau bukti yang hilang di balik cast.

Teruskan path pengujian secara langsung ke skrip pnpm, misalnya:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

`pnpm test` pada root menjalankan rangkaian pengujian workspace. `pnpm test:ci` memulai proyek
Compose khusus, menjalankan rangkaian tersebut, dan menghapus resource pengujiannya baik saat
berhasil maupun gagal. CI menjalankan rangkaian lengkap sebagai tambahan dari gerbang rilis
dan keamanan yang terfokus; kelulusan gerbang yang terfokus tidak menggantikan eksekusi lengkap.
Untuk pengujian lokal yang berulang, gunakan `pnpm test:up` dan `pnpm test:down`. Rangkaian pengujian
yang didukung Redis juga menggunakan infrastruktur pengujian nyata di CI. `USE_MOCK_REDIS=true`
adalah mode khusus unit yang eksplisit; Redis yang tidak tersedia tidak akan memilihnya secara diam-diam.
Baca [Pengujian](../testing/index.md) untuk perbedaan antara pengujian unit,
integrasi, dan lintas-runtime.

## Memperbarui dependensi bersama-sama {#update-dependencies-together}

Perbarui manifes dan lockfile dalam checkout yang terisolasi, lalu bangun dan uji
sebelum mengubah deployment yang sedang berjalan. Gunakan versi manajer paket yang dipin di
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
mengubah resolusinya saja tidak membuktikan kompatibilitas. Pertahankan pemeriksaan rantai pasokan
manajer paket dan tinjau pengecualian khusus versi. Jalankan pemeriksaan untuk jalur
runtime, browser, dan CLI yang terdampak.

Workspace menggunakan tata letak pnpm hoisted yang dideklarasikan di `pnpm-workspace.yaml`
(mengepin pnpm `12.31.0` di `package.json`, dengan `workspaces` root dan `overrides`
untuk kompatibilitas Bun opsional).
Tata letak ini mengaktifkan arsip `bundledDependencies` standar untuk toolchain ekstraksi KB:
`ts-morph` dan pohon dependensinya dikemas dari lockfile yang telah diuji. Hal ini menjaga
implementasi glob yang telah dikoreksi di dalam paket yang dipublikasikan. Konsumen memilih tata letak
instalasi mereka sendiri dan tidak memerlukan override workspace Omnitron. Instal ulang
dengan `pnpm install --frozen-lockfile` saat mengubah tata letak workspace; konfigurasi
manajer paket lokal tidak boleh menimpa tata letak yang dilacak.

Workspace menginstal kompiler TypeScript 7 native sebagai `@typescript/native`
dan Compiler API yang kompatibel saat ini sebagai `typescript` melalui
alias npm `@typescript/typescript6`. `tsc` menggunakan kompiler native; ESLint dan
perkakas berbasis API menggunakan paket kompatibilitas. Keduanya adalah alat pengembangan,
bukan persyaratan runtime untuk aplikasi.

`pnpm check:packages` mengemas setiap workspace publik dan memverifikasi bahwa semua ekspor,
tipe, source map mandiri, dan titik masuk perintah yang dideklarasikan tersedia di dalam
arsip (`pnpm exec xec check-packages --archives <inventory.json>` memvalidasi inventaris
rilis yang sudah dikemas tanpa mengemas ulang). CI menjalankannya setelah
proses build. Tambahkan `--install-consumer /absolute/new/directory` untuk menguji arsip
dalam tiga instalasi independen. Runtime CLI dan Lumen masing-masing menggunakan
`npm install` biasa. SDK lengkap diinstal dari lockfile baru dengan `npm ci`.
Setiap instalasi memverifikasi arsip dan mengaudit dependensi produksinya.
Persiapan rilis memerlukan audit tersebut dan pemeriksaan runtime publik, termasuk
ekstraksi TypeScript dan penulisan/pembacaan jurnal SQLite. Audit yang tidak tersedia atau
kerentanan yang dilaporkan menggagalkan persiapan; audit workspace yang bersih tidak dapat menggantikan
pemeriksaan konsumen ini.

Ketika sebuah pustaka menyematkan dependensi pengembangan, daftarkan nama persisnya di
`package.json#tsup.noExternal` dan gunakan daftar tersebut dalam build tsup. Pemeriksaan sumber
menerima input build tersebut; pemeriksaan arsip menolak impor JavaScript atau
deklarasi tipe yang masih memerlukan paket tersebut pada mesin konsumen.

Netron React menyediakan deklarasi ESM maupun CommonJS. Paket pengujian
menggunakan dukungan `require(esm)` native Node.js 22.12+ untuk kondisi entri
CommonJS-nya. Validasi
aplikasi konsumen terhadap artefak paket yang sama dan pastikan Titan
teresolusi ke satu instans per aplikasi. Pertahankan lockfile,
artefak, dan snapshot state sebelumnya untuk rollback. Eksperimen imutabel yang mengepin
runtime yang lebih lama memerlukan registrasi terpisah untuk lingkungan yang ditingkatkan;
mengganti hash yang tercatat akan mengubah eksperimen alih-alih mereproduksinya.

Workspace Omnitron mengepin Xec di manifes root-nya. Manifes paket dan lockfile yang dikomit mengidentifikasi setiap dependensi beserta integritasnya. Konfigurasi workspace mendeklarasikan override dan patch. Periksa rilis yang ditandai tag saat mereproduksi build yang lebih lama, termasuk arsip apa pun yang tercatat di bawah `vendor/`. Jalankan pemeriksaan dependensi dan konsumen paket
saat memperbarui input ini; jangan menambahkan transport SSH kedua ke Omnitron.

Sejak Omnitron 0.4.13, pemulihan cadangan memerlukan kontrak kepemilikan eksekusi
Xec Core 0.13.2. Persiapan rilis memeriksa dependensi aplikasi yang dideklarasikan
maupun paket yang terinstal sebelum mengubah versi atau
memulai build. Build terisolasi lokal mengulangi pemeriksaan tersebut setelah instalasi beku.
Saat memperbarui kontrak tersebut, publikasikan paket Xec yang diperlukan dan perbarui
lockfile sebelum persiapan; kontrak yang hilang akan gagal secara eksplisit. Arsip tersegel yang ada tetap dapat diperiksa atau dipublikasikan
tanpa membangunnya kembali. Penggerak repositori tetap merupakan CLI terpublikasi yang dipin;
biner Xec yang dibangun secara lokal bukan pengganti kontrak runtime terpublikasi yang diperlukan.

Konsumen yang melakukan pengembangan terhadap kode sumber Omnitron dapat menggunakan dependensi `link:`
relatif ke dalam satu checkout. Jaga agar manifes dan override workspace-nya tetap
selaras. Pembangun rilis mereproduksi tata letak tersebut dengan klon Git yang bersih dan
memeriksa bahwa setiap tautan framework teresolusi ke dalam klon yang dipilih. Lockfile pnpm 12
berisi dokumen YAML terpisah untuk paket perkakas dan paket aplikasi;
perkakas rilis membaca grafik pengimpor aplikasi di seluruh dokumen tersebut.

## Bekerja pada dokumentasi {#work-on-the-documentation}

Klon situs web ke direktori yang Anda pilih. Checkout Omni tidak diperlukan
untuk menginstal, meninjau pratinjau, atau membangun situs dengan perender yang dirilis:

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

Build produksi menolak tautan halaman dan jangkar yang rusak. Uji pencarian
terhadap build produksi dengan `pnpm serve`; indeks pencarian lokal
dibuat selama proses build.

Pemeriksaan inventaris sumber juga memerlukan revisi sumber Omni yang tercatat di
`src/data/api-index.json`. Untuk perubahan khusus prosa, perintah berikut membuat
checkout sumber terpisah pada revisi tersebut. Jalankan dari root situs web dan
pilih tujuan yang belum digunakan untuk `OMNI_SOURCE_DIR`; direktori ini tidak harus berbagi induk
dengan situs web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Pemeriksaan inventaris ini tidak mengharuskan penginstalan atau pembangunan runtime Omni.
Untuk checkout sumber yang sudah ada, atur `OMNI_SOURCE_DIR` ke path absolutnya dan
verifikasi komitnya dengan `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` sebelum menjalankan
`pnpm check:source "$OMNI_SOURCE_DIR"` dari root situs web.

Pemeriksaan ini membandingkan inventaris, perintah CLI, subpath paket, nilai default,
nama layanan, dan cakupan katalog dengan kode sumber. Pemeriksaan ini juga memverifikasi
indeks API yang dihasilkan terhadap komit persis checkout tersebut. Pemeriksaan ini tidak membuktikan bahwa setiap
contoh dokumentasi dapat berjalan; eksekusi contoh yang Anda ubah.

Saat mendokumentasikan API publik yang lebih baru, atur `OMNI_SOURCE_DIR` ke checkout platform
yang bersih dan sudah dikomit yang berisi perubahan tersebut. Dari root situs web, jalankan
`pnpm docs:api "$OMNI_SOURCE_DIR"` dan tinjau indeks yang dihasilkan bersama perubahan
panduan. Lakukan push komit Omni yang persis tersebut sebelum melakukan push situs web: CI melakukan checkout
komit tersebut sebelum memverifikasi dokumentasi,
dan tautan deklarasi mengarah ke sana. Revisi sumber yang belum dipublikasikan gagal saat
checkout dengan `upload-pack: not our ref`; lakukan push sumber yang telah ditinjau dan jalankan ulang
pemeriksaan tanpa mengubah pin. Perender situs dan contoh langsung tetap
menggunakan versi Lumen dan Prism yang dirilis dalam lockfile situs web.

## Menulis halaman yang bermanfaat {#write-a-useful-page}

Nyatakan hasil yang diharapkan dan prasyaratnya terlebih dahulu. Gunakan nama file lengkap untuk
contoh yang dapat dijalankan dan beri label kutipan sebagai kutipan. Jelaskan nilai default
konfigurasi, error, perilaku siklus hidup, dan langkah operasional berikutnya di bagian yang
memengaruhi pembaca.

- Gunakan kapitalisasi kalimat, bahasa kode eksplisit, dan tautan relatif.
- Jaga agar referensi pihak ketiga relevan dengan dependensi atau integrasi yang sebenarnya.
- Gunakan nama contoh yang netral dan domain contoh yang dicadangkan.
- Tautkan ke path sumber publik yang dapat dipecahkan oleh checkout baru.
- Tandai proposal sebagai **Design RFC** dan bedakan dari API yang sudah dirilis.
- Tambahkan halaman ke `src/data/sidebars.json` agar pembaca dapat menemukannya.

## Mengubah kode {#change-the-code}

Ikuti konvensi paket yang ada dan instruksi repositori. Selama
refaktorisasi, hapus implementasi yang digantikan, alias, dan pemanggilnya dalam
perubahan yang sama. Perbarui ekspor publik, pengujian, dan dokumentasi secara bersamaan, serta
dokumentasikan migrasi ketika kontrak publik berubah. Untuk perbaikan bug, tambahkan
pengujian regresi yang menguji perilaku yang gagal tersebut.

Jaga agar impor khusus tipe tetap eksplisit dan gunakan ekstensi `.js` untuk impor ESM
relatif. Gunakan konfigurasi lint dan pemformatan repositori.

## Mengirimkan perubahan {#submit-a-change}

Buka pull request yang terfokus di repositori yang Anda ubah. Jelaskan
masalahnya, perilaku yang dihasilkan, dan pemeriksaan yang benar-benar Anda jalankan. Tautkan
PR dokumentasi terkait ketika kode dan manual perlu diubah bersama.

Gunakan judul komit konvensional yang deskriptif, seperti
`fix(titan-cache): invalidate tagged entries` atau
`docs(netron): explain HTTP startup`.

## Proses rilis {#release-process}

Repositori ini menggunakan Xec sebagai mesin skripnya. Jalankan resep yang sudah di-commit melalui
CLI tersemat yang diinstal oleh `pnpm install --frozen-lockfile`; `pnpm release` adalah
titik masuk yang sama dengan `pnpm exec xec release`. Tidak diperlukan publisher sementara
atau pengaturan shell pribadi.

Implementasinya berada di `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce`, dan `update`. Perintah-perintah tersebut mendaftarkan opsi, argumen,
dan subperintah pembaruannya secara langsung dengan Xec; tidak ada parser argumen kedua maupun skrip
rilis alternatif. Gunakan `pnpm exec xec release --help`,
`pnpm exec xec update --help`, atau `--help` pada subperintah tertentu. Opsi yang tidak dikenal,
argumen tambahan, dan operasi rilis yang saling bertentangan akan gagal sebelum tindakan dijalankan.

Dari `main` yang bersih, pilih `VERSION` stabil yang belum digunakan dan catat perubahannya
di bawah `## [Unreleased]` pada `CHANGELOG.md`. Periksa inventaris paket dan rencananya.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Uji coba (dry run) memeriksa ketersediaan tag jarak jauh dan paket tanpa memesan
versinya. Untuk rilis lengkap, publisher yang ditunjuk menjalankan perintah berikutnya
di host operator. **Perintah ini melakukan push sumber dan tag, memublikasikan
paket, serta membuat rilis GitHub.** Perintah ini tidak mengganggu layanan yang sedang berjalan.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` meminta persiapan Linux di GitHub dan menunggu job CI sumber yang diperlukan
pada commit yang tepat. Xec memverifikasi batch tersegel beserta tag sebelum
publisher lokal dapat mengunggah. Tanda terima akhir `complete: true`
dihasilkan setelah pemeriksaan arsip, versi, revisi Git, dan catatan rilis selesai.
`--published` membandingkan metadata registri publik dengan tag GitHub dan
inventaris secara independen dari arsip lokal.

### Persiapan secara lokal {#prepare-a-release-locally}

Untuk persiapan lokal secara terpisah dan publikasi di waktu berikutnya, mulai dari
commit sumber yang tepat.

```sh
pnpm exec xec release <version> --prepare
```

Perintah ini melakukan commit atas versi publik yang telah disinkronkan, membangun dan memeriksa
arsip paket dalam ekspor sumber yang terisolasi, serta membuat tag beranotasi lokal setelah
uji penerimaan konsumen lolos. Publikasi menggunakan arsip yang sudah diterima tersebut. Perbandingan
build independen, CI, serta transisi/rollback native termasuk dalam kualifikasi runtime
terpisah di bawah; publikasi npm tidak memerlukan kualifikasi tersebut maupun
mengaktifkan suatu instalasi.

Producer membangun dan membekukan runtime-nya satu kali. Xec mengemas setiap paket publik
satu kali, menambahkan provenansi sumber yang tepat, memvalidasinya (termasuk source map
mandiri di dalam arsip yang dikemas), dan menyimpan batch imutabel yang dihasilkan
sebelum uji penerimaan konsumen. Pemeriksaan konsumen membaca byte arsip yang sama tersebut;
pemeriksaan itu tidak pernah mengemas penggantinya. Kontrak ini memerlukan Xec Ops yang
telah dipublikasikan. Untuk Omnitron 0.4.49, workspace dan CLI menyematkan paket Xec yang
kompatibel pada `^0.13.11`. Pertahankan lockfile yang sudah di-commit.

Jika uji penerimaan gagal, ulangi `--prepare` dari commit bersih dan input yang sama.
Xec memverifikasi `producer.json` dan setiap arsip, lalu menjalankan uji penerimaan dalam snapshot
khusus sumber yang baru. Proses ini menginstal alat verifikasi tetapi tidak membangun ulang
producer. Berkas `release.json` akhir hanya ditulis setelah uji penerimaan dan pembersihan
berhasil. Input yang berubah atau arsip yang rusak akan ditolak secara eksplisit, bukan diperlakukan sebagai
cache miss yang diam-diam memulai build baru.

Kualifikasi runtime memverifikasi build pertama yang telah diterima dan melakukan satu build tambahan
dari checkout baru serta instalasi beku. Oleh karena itu, persiapan dan kualifikasi runtime
menggunakan total dua build bersih yang independen. Keduanya menggunakan commit, versi Node,
platform, arsitektur, pnpm tersemat, dan kebijakan build yang sama, dengan pembacaan build-cache
dinonaktifkan. Lingkungan diganti secara eksplisit alih-alih ditumpuk: pengaturan sistem/alat/cache
yang diperlukan dan input Vite publik dipilih; otoritas daemon dan kredensial Turbo ambient
dikecualikan. Tanda terima mengikat digest lingkungan dan konfigurasi, lockfile beku, serta
closure driver Xec yang terinstal tanpa mencatat nilai kredensial. `NODE_OPTIONS` dapat menetapkan
batas sumber daya dan diagnostik, tetapi tidak boleh menyuntikkan loader eksternal ke dalam producer.
Kedua producer menjalankan build dependensi yang tertunda di bawah kebijakan pnpm yang sudah di-commit
tanpa memulihkan cache efek samping native. Runtime tersegel, Console, dan arsip paket yang telah
dinormalisasi harus cocok. Bukti persiapan yang hilang, berubah, atau tidak kompatibel akan menghentikan kualifikasi.
Job CI dan native tetap melakukan build spesifik targetnya masing-masing. Gerbang mandiri
`pnpm check:reproducibility` melakukan dua build baru apabila tidak ada persiapan yang disediakan.

Di dalam setiap build workspace, `pnpm build` menjalankan `scripts/ci/workspace-build.mjs`,
meminta `build` dan `build:titan` dalam satu graf Turbo serta memverifikasi tugas yang direncanakan
dan hash input terhadap `.turbo/runs/*.json`, sehingga prasyarat bersama dijalankan sekali
sementara urutan yang dideklarasikan tetap ditegakkan. `pnpm exec xec verify --ci --serial`
menjalankan rangkaian verifikasi dengan `--concurrency=1` dan `--workspace-concurrency=1`
saat mengisolasi builder dengan sumber daya terbatas. Job pengujian workspace penuh menyelesaikan build tersebut sebelum menjalankan
`pnpm test:ci --only` dengan `TURBO_FORCE=true`: setiap pengujian paket normal dijalankan
tanpa memulihkan hasil cache, dan prasyarat build-nya sudah tersedia.
Perintah pengembang biasa `pnpm test:ci` tetap membangun prasyarat. Perubahan ini menghilangkan pekerjaan duplikat;
total waktu rilis bergantung pada eksekusi lokal dan jarak jauh yang diselesaikan.

Job reproduktibilitas CI menginstal workspace beku yang sama ini sebelum menjalankan
`pnpm check:reproducibility`, yang memanggil mesin Xec tersemat. Runner baru
tidak bergantung pada Xec yang terinstal secara global maupun keluaran build dari job lain.

Jalankan kualifikasi runtime untuk transisi instalasi terkelola:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` hanya melakukan push untuk branch sumber yang tepat bagi CI; abaikan opsi ini jika publikasi
Git ditangani secara terpisah. Perbandingan build independen, CI, dan transisi/rollback
native berjalan secara bersamaan. `.xec/release-policy.mjs` memilih eksekutor CI dan
versi Node yang tepat. Repositori ini menggunakan GitHub Actions; deployment aplikasi
tidak memerlukan GitHub.

Kualifikasi mengikat setiap hasil ke commit kandidat, backend sebelumnya, kebijakan,
dan versi Node build. Proses ini mewajibkan semua job CI yang dikonfigurasi serta transisi dan rollback
native pada setiap versi Node yang dikonfigurasi. Pemeriksaan ini meloloskan pembaruan runtime; uji penerimaan npm
saja tidak mencukupi. Respons dispatch workflow yang hilang direkonsiliasi melalui intent yang tersimpan;
mengulangi perintah tidak akan mengirimkan duplikat. Eksekusi native yang gagal tetap berstatus gagal.
Periksa kegagalan tersebut sebelum mencoba ulang eksekusi GitHub secara eksplisit; Xec mengamati percobaan
barunya saat kualifikasi dilanjutkan.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Bukti persiapan disimpan di bawah
`.release-artifacts/qualification/<commit>/preparation/`: berkas `BUILD.json` runtime
mencatat hasil produksi, sementara `PREPARATION.json`, `sdk/`, dan `sdk-inventory.json`
difinalisasi hanya setelah Xec menyegel batch yang diterima. `BUILD.json` saja
bukanlah bukti penerimaan konsumen atau otoritas publikasi. Direktori kualifikasi menyimpan
`qualification.json` dengan bukti setiap tahap, ditambah `QUALIFICATION.json`, runtime, dan
arsip SDK dari build independen yang diterima. Saat dilanjutkan, tahap yang sudah selesai
diverifikasi ulang dan digunakan kembali. Direktori build yang belum lengkap bukanlah tanda terima
yang selesai. Mengulangi `--qualify` melanjutkan kualifikasi runtime ini; perintah ini tidak
memublikasikan paket.

`pnpm exec xec release <version> --status` memeriksa arsip npm yang diterima dan
tanda terima publikasi tanpa build, dispatch workflow, atau perubahan tanda terima. Perintah ini
melaporkan kesiapan publikasi, bukan kesiapan aktivasi runtime.

CI native menyimpan runtime Linux aktual yang telah diuji. Xec mengunduhnya, memverifikasi
sumber, eksekusi, percobaan, checksum arsip, dan digest runtime-nya, lalu mengekstraknya
dengan validator arsip Omnitron. Untuk menggunakan volume build eksternal, letakkan
checkout rilis, direktori sementara, dan cache pengelola paket pada volume tersebut.
Di Unix, Xec mengharuskan `.release-artifacts` dan direktori versinya berupa direktori nyata
yang dimiliki oleh operator rilis dengan mode `0700`. Selesaikan dari
checkout tersebut dengan `origin` mengarah ke repositori proyek.

Persiapan paket menguji CLI dan Netron React bersama-sama, SDK publik lengkap,
serta Lumen secara mandiri. Pemeriksaan SSR, MCP, dan peramban Lumen menggunakan
paket yang terinstal beserta dependensi opsionalnya. Periksa `release.json`, digest
SHA-512, dan `NOTES.md` di bawah `.release-artifacts/<version>/<commit>/`.

Publikasikan batch tersegel:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Publikasi memverifikasi inventaris arsip yang diterima, tanda terima producer dan
penerimaan kanonis, commit sumber, resep, kebijakan, dan lockfile dependensi. Penerimaan
yang hilang, pembersihan yang tidak lengkap, atau bukti yang berubah akan mencegah publikasi. Proses ini
tidak mengulangi build, pemeriksaan konsumen, atau hashing pohon runtime; proses publikasi
dapat menggunakan versi Node atau lingkungan yang berbeda dari producer yang tercatat.

Hanya publisher terkelola yang dapat mengunggah arsip tersegel. Workflow GitHub
mengunduh dependensi secara anonim dan tidak dapat melakukan publikasi. Operator lokal
memerlukan push CI sumber yang berhasil untuk revisi yang tepat di
`main`, bahkan untuk batch yang disiapkan secara terpisah.

### Akses registri dan pemulihan {#browser-approval-for-a-package-batch}

Pertahankan commit versi asli, annotated tag, dan direktori `.release-artifacts/`. Gunakan `pnpm exec xec release "$VERSION" --status` untuk menentukan langkah yang tersisa.

| Pengamatan | Langkah selanjutnya |
| --- | --- |
| `waiting-for-preparation` | Ulangi `--ship --managed-registry` asli pada commit yang sama untuk menemukan permintaan GitHub yang tercatat. |
| `awaiting-acceptance` | Ulangi `--prepare` untuk persiapan lokal. Xec menggunakan kembali arsip yang telah disegel. |
| `prepared` | Gunakan `--finish --managed-registry`. Xec memeriksa seluruh batch sebelum melakukan push tag. |
| `partial-publication` | Periksa bukti unggahan asli. Setelah menyelesaikan ketidakpastian apa pun, gunakan `--resume --managed-registry` dengan tag remote yang tepat. |
| `registry-receipts-complete` | Verifikasi `--published`. Pulihkan rilis GitHub secara terpisah jika hilang. |

Unggahan yang statusnya tidak pasti bisa saja sebenarnya sudah berhasil. Konfirmasikan versi yang tersimpan dengan operator registri sebelum melanjutkan. Pertahankan jurnal tetap utuh. Unggahan kedua tidak aman jika dilakukan sebagai pengujian.

Untuk memulihkan rilis GitHub yang hilang, atur `CHECKOUT` ke root checkout bersih dari tag asli beserta arsip, catatan, dan bukti aslinya. Driver saat ini memverifikasi tag serta arsip yang diunduh dan dapat membuat rilis GitHub. Driver ini tidak dapat mengunggah paket atau mengubah rilis yang sudah ada.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Memperbaiki draf yang belum dikirim {#correct-an-unsubmitted-draft}

Jika kualifikasi menemukan cacat setelah persiapan lokal, pertahankan commit yang telah disiapkan di dalam checkout bersih dari repositori yang sama beserta arsip aslinya. Commit perbaikan pada `main`, lalu jalankan `pnpm exec xec release <version> --supersede <old-checkout>` dari `main`. Xec memverifikasi artefak tersegel yang lama, menolak jurnal publikasi atau tag remote apa pun, serta menyimpan objek beranotasi di bawah `refs/release-attempts/` sebelum menghapus tag lokal lama dengan compare-and-swap. Proses ini tidak pernah mengubah versi npm atau referensi remote. Setelah itu, ulangi persiapan pada commit baru. Rilis yang sudah terlanjur dikirim harus melanjutkan byte yang persis sama atau menggunakan versi baru.

### Pembaruan controller terkelola {#managed-controller-updates}

Xec mengoordinasikan pembaruan melalui API siklus hidup Omnitron yang sudah ada. Daemon memegang kendali atas pemeriksaan peran, pin runtime yang immutable, kunci operasi, progres, dan rollback. Xec tidak menghentikan layanan melalui SSH ataupun mengimplementasikan pemilik proses lain.

Dari checkout yang telah terkualifikasi, siapkan node remote terdaftar yang dipilih untuk versi rilis yang telah dipublikasikan:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Resep ini mengimpor runtime native yang dipertahankan, men-stage varian yang cocok, dan mengembalikan rencana Omnitron yang tahan lama. Langkah ini tidak mengaktifkannya. Tinjau rencana tersebut beserta dampaknya sebelum menerapkannya (dengan menyertakan `--release <version>` agar sesuai dengan rencana yang ditinjau, serta `--managed-registry` saat menarik dari registri terkelola):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Untuk mengkualifikasi versi yang telah dipublikasikan atau mengambil runtime commit sebelum perencanaan, gunakan `pnpm exec xec update qualify <version>` atau `pnpm exec xec update fetch <commit>`.

Operasi yang terblokir atau tidak pasti tetap menyimpan buktinya dan mengembalikan status keluar bukan nol beserta alasan dari controller. Ketidakcocokan migrasi memerlukan transisi basis data terpisah; resep ini tidak melewati penolakan tersebut.

Gunakan `--request-id <uuid>` untuk menggunakan kembali permintaan perencanaan yang sudah diketahui. Setelah respons aktivasi yang hilang, periksa atau rekonsiliasi ID tersebut; jangan pernah mengulang aktivasi secara membabi buta. Runtime yang sudah terkualifikasi dari builder lain dapat disertakan dengan `--runtime <directory>`. `--cli <executable>` memilih CLI controller armada.

Untuk batch pengembangan lokal yang telah selesai, gunakan perintah bawaan local-sync (atau `local-auto` ketika cakupan stack lokal tidak berubah):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Persiapan mengembalikan tinjauan supervisi, Console, dan pilihan stack lokal yang persis. Menerapkan digest dapat memulai ulang aplikasi-aplikasi tersebut; tinjau cakupan dan batasan pemulihannya terlebih dahulu. Setelah terjadi interupsi, periksa status. Jika kandidat sudah melayani status yang ditinjau, gunakan `local-sync --review <sha256> --reconcile`; perintah ini mengamati penerimaan penuh tanpa memulai ulang apa pun. Minta pemulihan dengan `local-sync --review <sha256> --rollback` bila diperlukan. Pengamatan penerimaan yang kedaluwarsa tetap tidak terkonfirmasi dan tidak dengan sendirinya mengotorisasi mulai ulang lainnya. Atur `OMNITRON_DEV_CACHE` atau gunakan `--cache-dir` untuk mempertahankan build terverifikasi antar-batch. Status, rekonsiliasi, dan pemulihan menggunakan kembali bukti yang dipertahankan dan tidak memulai build. Perintah lokal pendukung meliputi `local-stage` (men-stage artefak kandidat tanpa menerapkannya), `local-cleanup` (`--status` untuk memeriksa cache build, atau `--installed --status` dan `--installed --review <sha256>` untuk menghentikan runtime terinstal yang tidak direferensikan di bawah `$OMNITRON_HOME/runtime/releases/` sambil melindungi 5 versi terbaru, pohon yang baru-baru ini disentuh, serta referensi aktif/rollback/Docker), `revalidate` (menjalankan `stack revalidate --checkout-restart` melalui CLI `--reader-commit` yang tersegel), `reattest` (mengonfirmasi peluncuran preserve satu proyek lokal; baik `reattest` maupun `local-auto` menerima commit konsumen SHA-1 atau SHA-256 penuh yang sesuai dengan format objek repo, sementara `--reader-commit` dan commit framework tetap berupa SHA-1 40-karakter), serta `local-sync --reserve-console` / `--discard-console` untuk mengelola reservasi kontainer Console. Commit lokal yang bersih menggunakan kembali pohon `node_modules` beku yang terverifikasi di bawah `.runtime-build.lock`, sementara pemeriksaan ruang build mengambil sampel ruang kosong setiap 2 detik (termasuk deteksi volume pendukung disk-image macOS otomatis; naikkan batas bawah kapasitas 1/64, yang dibatasi hingga 1–8 GiB, dengan `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Untuk deployment Linux tanpa pengawasan dan penggantian sistem host A→C dingin secara langsung, gunakan perintah deployment terpadu dan generator peluncur:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` menangani `kind: 'platform'` (transisi Linux A→C langsung), `kind: 'owner'` (`ownerAdapter` yang disediakan proyek dengan pemeliharaan ingress host), dan kebijakan stack terdaftar (`stackAuto`). `xec host-client` menulis peluncur `0700` yang melepaskan hak root melalui `runuser` untuk menjalankan CLI akun layanan yang terdaftar.

Untuk transisi khusus backend, perintah terpisah di bawah ini mempertahankan pemilik eksekusi. Xec menjalankan Node dan CLI milik kandidat yang tersegel sehingga pemeriksaan admisi memahami persyaratannya; `--cli` tidak dapat menggantikan CLI yang lebih lama untuk operasi pemeriksaan/penerapan lokal ini:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Perintah-perintah ini mempertahankan pemilik eksekusi. Transisi pemilik, guardian, atau skema yang diperlukan akan dilaporkan oleh Omnitron dan harus mengikuti rencananya sendiri yang telah ditinjau; transisi tersebut tidak pernah digabungkan secara diam-diam ke dalam pembaruan backend. Memperbarui kontainer Console juga merupakan operasi layanan terpisah apabila diperlukan oleh konfigurasi deployment-nya.

Simulasi CI mengeksekusi rilis melalui CLI Xec yang sebenarnya terhadap registri loopback. Simulasi ini mencakup publikasi parsial, visibilitas tertunda, digest yang berkonflik, dan referensi Git yang persis. Pengujian kualifikasi mencakup job yang gagal dan dilewati, respons dispatch yang hilang, build yang dilanjutkan, dan bukti yang tidak lengkap. Pengujian pembaruan memverifikasi bahwa perencanaan tidak dapat mengaktifkan backend dan aktivasi yang tidak pasti tidak diulang.

## Melaporkan masalah {#report-a-problem}

Sertakan versi paket, versi Node.js, sistem operasi, perilaku yang diharapkan, perilaku yang teramati, dan reproduksi minimal dalam sebuah [issue sumber](https://github.com/omnitron-dev/omni/issues/new). Laporkan masalah dokumentasi di [repositori situs web](https://github.com/omnitron-dev/website/issues/new). Untuk laporan keamanan, ikuti [kebijakan keamanan](./security.md).

Kontribusi menggunakan lisensi MIT milik proyek ini.
