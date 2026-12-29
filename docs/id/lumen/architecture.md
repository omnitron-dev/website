---
id: "id/lumen/architecture"
slug: "/id/docs/lumen/architecture"
title: "Arsitektur Lumen"
description: "Ikuti perjalanan sebuah dokumen melalui penguraian, proyeksi akses, perenderan statis, pencarian lokal, dan aktivasi di peramban."
locale: "id"
canonicalId: "lumen/architecture"
canonicalSha256: "01b731f28150644a"
---

# Arsitektur Lumen {#lumen-architecture}

Lumen memisahkan makna dokumen, publikasi, dan perilaku peramban. Kompiler menghasilkan pohon bertipe (*typed tree*); korpus menetapkan identitas dokumen dan menyelesaikan referensi; penerbit mengeluarkan artefak untuk audiens yang dipilih. Komponen React tepercaya kemudian membuat bagian tertentu menjadi interaktif. Pemisahan ini memungkinkan dokumen yang sama menyuplai halaman web, klien Markdown, indeks pencarian, atau PDF tanpa memperlakukan sumbernya sebagai modul aplikasi.

## Jelajahi alur pemrosesan {#explore-the-pipeline}

Pilih tahap pada contoh Prism yang berfungsi ini. Panel penguraian (*parsing*), resolusi tautan, verifikasi, proyeksi, dan publikasi menampilkan hasil yang diambil dari API Lumen yang terpasang untuk sebuah korpus fiksi kecil. Tahap **Activate** berisi pembaruan state React yang sebenarnya. Pemilihan tahap itu sendiri tidak membangun ulang situs atau menjalankan layanan apa pun.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="id" />

Tahap **Verify** membandingkan tautan yang diterima dengan target yang hilang; **Project** menunjukkan mengapa menghapus konten terbatas sebelum publikasi berbeda dengan menyembunyikannya di peramban. **Render** memungkinkan Anda memeriksa HTML, Markdown, rekaman pencarian, dan indeks agen. Panel sumber memperlihatkan komponen contoh yang digunakan di sini.

## Ikuti perjalanan dokumen {#follow-a-document}

| Tahap | Masukan | Keluaran | Berjalan di |
| --- | --- | --- | --- |
| Parse | Markdown/PDX dan frontmatter | `LumenDocumentAst`, posisi, dan diagnostik | Proses build; API penguraian juga dapat digunakan secara independen |
| Assemble | Dokumen yang telah diurai dan konfigurasi rute | `CorpusGraph` dengan ID, rute, jangkar (*anchor*), dan relasi yang dideklarasikan | Proses build |
| Verify | Graf, pohon dokumen, dan gate yang dipilih | Hasil bernama dengan galat atau peringatan | CLI atau integrasi Anda sendiri |
| Project | Korpus ditambah peran audiens | Dokumen dan bagian yang diizinkan, beserta metadata turunan | Sebelum perenderan publik, pengindeksan, dan ekspor |
| Publish | Dokumen terproyeksi, tata letak tepercaya, dan registri island | HTML, aset yang dibundel, berkas Pagefind, cermin Markdown, dan ekspor agen | Proses build |
| Activate | HTML terpublikasi, deskriptor island, dan registri klien | Komponen interaktif di bawah `LumenShell` | Peramban pembaca |

Tahap-tahap tersebut menggambarkan tanggung jawab, bukan janji bahwa setiap perintah menjalankan setiap gate. [Tabel verifikasi](#what-checks-prove) menjelaskan perbedaan tersebut. Aktivasi peramban tidak mengurai ulang seluruh korpus sumber maupun memulai layanan Titan.

## Dokumen adalah data; komponen adalah kode tepercaya {#a-document-is-data-a-component-is-trusted-code}

Entri publik `@omnitron-dev/lumen-ast` mengekspor `parseDocument`, `parseDocumentSync`, node bertipe, dan transformasi. Pengurai menerima Markdown, direktif yang didukung, dan widget PDX literal. Pengurai ini tidak mengeksekusi impor MDX, ekspresi JavaScript arbitrer, atau ekspresi *event-handler* dari teks dokumen.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Sebuah widget menamai komponen di dalam registri tepercaya situs dan meneruskan data yang dapat diserialisasi. Build memerlukan komponen tersebut untuk menghasilkan pratinjau awal yang berguna; peramban memerlukan pendaftaran yang sesuai untuk melampirkan perilaku. Pendaftaran yang hilang adalah galat integrasi, bukan komponen baru yang disimpulkan dari namanya.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` adalah pembungkus milik situs web ini untuk `ComponentExample` milik Prism; tag ini bukan tag bawaan Lumen yang tersedia di setiap proyek. Sumber dan pratinjaunya berasal dari modul contoh yang sama. Lihat [penulisan dokumen](./authoring.md) untuk detail pendaftaran dan tampilan sumber.

## Graf menghubungkan dokumen {#the-graph-connects-documents}

`CorpusGraph` menyimpan ID dokumen, jalur sumber, rute keluaran, jangkar heading, objek matematika, dan relasi. Tautan dapat diselesaikan melalui graf alih-alih hanya mengandalkan nama berkas. Sisi dependensi eksplisit berpartisipasi dalam pengurutan dependensi; tautan navigasi biasa dapat membentuk siklus.

`lumen types --outDir generated` memublikasikan union dari ID dokumen publik, rute, dan ID objek matematika. Aplikasi dapat mengonsumsi deklarasi ini di bagian yang membutuhkan pemeriksaan pengidentifikasi pada waktu kompilasi. Hal ini tidak secara otomatis memberi tipe pada setiap tautan Markdown atau setiap string arbitrer di dalam kode aplikasi.

## Apa yang dibuktikan oleh pemeriksaan {#what-checks-prove}

| Pemeriksaan | Bukti yang diimplementasikan | Batasan |
| --- | --- | --- |
| Penguraian dan perakitan rute | Diagnostik sintaks; ID/rute duplikat dan rute yang tidak valid ditolak | Dokumen yang valid tetap dapat berisi klaim yang keliru |
| `linksGate` dan `anchorsGate` | Target internal dan fragmen terselesaikan di dalam korpus | URL eksternal dan perilaku HTTP yang sudah di-deploy memerlukan pemeriksaan terpisah |
| `codeDefaultsGate` | Nilai default terdokumentasi yang dipilih dibandingkan dengan deklarasi TypeScript yang didukung, termasuk berkas sumber yang dirujuk secara eksplisit | Tidak dapat menyimpulkan setiap nilai default saat runtime atau cabang konfigurasi |
| `undocumentedExportsGate` | Simbol yang dideklarasikan dan ekspor sumber yang dipilih dicocokkan dengan bukti dokumentasi | Penyebutan simbol tidak membuktikan cakupan perilaku |
| `codeExamplesGate` | Blok kode tingkat atas yang kosong ditolak | Tidak mengompilasi atau mengeksekusi contoh |
| `mathKernelGate` | Integritas dependensi/referensi matematika, pemeriksaan siklus, dan diagnostik terjemahan usang | Bukan asisten pembuktian (*proof assistant*) atau pemverifikasi teorema |
| Blok kode `typescript twoslash` | Analisis layanan bahasa TypeScript atas blok kode tersebut dengan pustaka standar yang dipaketkan | Tidak mengeksekusi contoh atau menyelesaikan dependensi workspace situs web ini |

`lumen check` menjalankan rangkaian gate bawaan dan gate kustom yang dikonfigurasi; `--gates` memilih sebagian darinya. `lumen build` melakukan pemeriksaan penguraian/rute, pemeriksaan tautan/jangkar yang dikonfigurasi, dan gate kustom. Perintah ini tidak secara implisit menjalankan seluruh rangkaian `check`. Konfigurasikan tautan dan jangkar yang rusak sebagai `throw` ketika publikasi harus berhenti pada galat tersebut.

Repositori ini menambahkan pemeriksaan sumber, impor, rute, dan peramban untuk mencakup janjinya sendiri. Skrip tersebut merupakan integrasi situs web, bukan kapabilitas yang otomatis diwarisi oleh proyek Lumen baru. Sebuah kegagalan harus menyebutkan buktinya: galat penguraian, jangkar tidak terselesaikan, impor tidak valid, kontrol yang tidak dapat diakses, atau prosa yang tidak akurat.

## Satu proyeksi publik, beberapa keluaran {#one-public-projection-several-outputs}

Audiens default adalah anonim. `projectDocumentAst`, `projectCorpusDocument`, dan `projectCorpus` menerapkan aturan akses sebelum menurunkan keluaran publik. Pohon terproyeksi menyediakan konten untuk HTML, teks pencarian, cermin Markdown, dan ekspor agen. Data navigasi dan tata letak publik harus menggunakan korpus terproyeksi yang sama.

Artefak statis tidak memiliki pemeriksaan identitas pada waktu permintaan. Siapa pun yang menerima build berhak istimewa dapat membaca berkasnya, termasuk shard pencarian dan ekspor Markdown. Simpan artefak publik dan artefak berhak istimewa dalam batas publikasi yang terpisah serta periksa semua format keluaran. Menyembunyikan item navigasi bukanlah kebijakan akses.

Pagefind membuat indeks lokal selama build. Peramban mengambil modul dan shard yang dipublikasikan dari host situs; kueri biasa tidak memerlukan SaaS pencarian atau titik akhir Titan. Log hosting Anda, island kustom, analitik, dan penyedia pencarian tambahan tetap merupakan keputusan privasi yang terpisah. Pagefind mengindeks setiap dokumen di bawah lokal kanonisnya (kembali ke default yang dikonfigurasi hanya jika dihilangkan), mengeluarkan indeks judul per lokal (`lumen-titles.<tag>.<hash>.json`), dan — ketika dukungan ICU bahasa Jepang mendeteksi batas yang tidak ambigu — mengeluarkan tabel segmentasi bahasa Jepang terverifikasi (`lumen-segments.ja.<hash>.json`) yang dimuat sesuai permintaan dengan verifikasi digest. Baik klien pencarian Worker maupun inline menggunakan SHA-256 dari `pagefind-entry.json` sebagai tag cache metadatanya, mengizinkan waktu diam 15 detik / total 90 detik per transfer berkas, dan melakukan satu kali percobaan ulang tanpa cache pada galat jaringan sementara/408/429/5xx; deploy seluruh direktori `pagefind/` secara bersamaan dan validasikan indeks bahasa yang dihasilkan secara eksplisit.

Untuk manual yang di-host di `/manual/`, arahkan `LumenSearchDialog` kustom ke `/manual/pagefind/pagefind.js`. Lumen 0.4.13 menyimpan rute secara relatif terhadap indeks dan menyerahkan kepada Pagefind untuk menyelesaikan prefiks deployment. Entri `buildSearchIndex` publiknya menyertakan jalur situs lengkap dan mematuhi `trailingSlash`.

## HTML statis dan aktivasi React selektif {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` mengekspor `LumenShell`, primitif runtime island, komponen navigasi, dan komponen pencarian. Island berbagi konteks penyedia React milik shell. Pemicu `load`, `idle`, `visible`, `interaction`, atau `on<event>` kustomnya mengontrol waktu aktivasi (props melewati batas JSON ketat yang dibatasi hingga `MAX_ISLAND_PROPS_BYTES` = `256 KiB` dan `64` tingkat persarangan). Runtime mempertahankan pratinjau server hingga penggantinya di-commit; HTML sumber tetap tersedia selagi kode yang ditunda dimuat. Selama serah terima pratinjau, `replacePreview` memeriksa apakah target fokus pengganti atau salah satu leluhurnya dinonaktifkan, disembunyikan, inert, atau `aria-hidden="true"`, lalu mempertahankan fokus pada kontrol pratinjau ketika pengganti disembunyikan dari teknologi asistif.

Manual ini menyediakan klien untuk seluruh situs bagi header, pencarian, dan contoh-contohnya. Untuk proyek yang menggunakan tata letak dan klien default, Lumen memuat klien pada halaman yang berisi tab dokumen, diagram, atau widget. Manual yang satu-satunya kontrolnya adalah grup `:::tabs` mendapatkan navigasi papan ketik, dan halaman Markdown biasa dalam build yang sama tidak memerlukan skrip klien. Semua panel tetap dapat dibaca sebelum aktivasi. Selama hidrasi tab, panel yang sudah memiliki fokus papan ketik diprioritaskan di atas fragmen URL dan menyebarkan nilainya ke grup `syncKey` yang cocok, sementara `LumenShell` menunda penciutan panel tab statis hingga penekanan pointer aktif di mana pun di dalam dokumen selesai agar tautan di bawah grup tab tidak bergeser saat diklik.

Island bukanlah sandbox keamanan. Kode komponen tepercayanya memiliki kapabilitas biasa dari aplikasi klien Anda. Playground QuickJS yang terisolasi adalah mekanisme eksekusi terpisah dengan batas yang berbeda. Jangan gunakan pemuatan tertunda sebuah island sebagai pembatasan akses.

Mermaid juga merupakan beban kerja peramban yang berbeda: mesin aslinya mengonversi sumber diagram menjadi SVG setelah aktivasi. Tanpa JavaScript, pembaca tetap mendapatkan cadangan sumber. Penyorotan sintaks, analisis Twoslash yang diminta secara eksplisit, dan pengaturan huruf HTML KaTeX dapat terjadi selama build. Operasi-operasi ini memiliki biaya yang berbeda dan tidak boleh digabungkan ke dalam klaim bahwa setiap fitur bersifat statis.

### Merender korpus berukuran besar {#rendering-a-large-corpus}

Mulai Lumen 0.4.13, perender memproses empat dokumen sekaligus secara default. Atur
`renderConcurrency` di `lumen.config.ts` untuk memilih bilangan bulat positif
yang berbeda. Batas waktu 30 detik suatu halaman dimulai saat perenderannya dimulai. Jika sebuah halaman
gagal, Lumen membatalkan perenderan yang aktif dan mempertahankan generasi terpublikasi
sebelumnya. Rute dan entri manifes mengikuti urutan korpus meskipun halaman berikutnya
selesai lebih dulu. Perender memberi jeda (*yield*) di antara halaman agar pratinjau React yang tertunda
dapat selesai dimuat selama build paralel. Untuk build statis yang menggunakan satu
identitas Prism yang tidak dapat diubah, `externalSsrStyles: true`, `cacheSsrThemes: true`
(didukung oleh `createPrismSsrThemeScope()` dari `@omnitron-dev/prism/core`),
`singleClientStylesheet: true`, dan `compactCodeLines: true` menduplikasi ulang
CSS umum dan pembungkus baris di seluruh halaman. Ketika `externalSsrStyles: true` aktif,
build klien menyimpan bootstrap serah terima gaya SSR dan impor statisnya
bersama-sama dalam chunk awal (`$initial`) sehingga gaya yang dirender server
diadopsi sebelum cache klien bersama diinisialisasi, sementara contoh interaktif yang dimuat lambat
terus dipecah sesuai permintaan. Konsumen terprogram membungkus pemuatan korpus,
pemeriksaan, dan perenderan dalam `withLumenProject(root, async ({ config, build }) => { ... })`.
[Perender statis](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/lumen/src/ssg/ssg-engine.ts)

## Format dan titik masuk runtime {#formats-and-runtime-entry-points}

| Kebutuhan | Titik masuk publik atau perintah | Batas integrasi |
| --- | --- | --- |
| Mengurai atau mentransformasikan dokumen | `@omnitron-dev/lumen-ast` | Pohon bertipe dan transformasi keluaran |
| Penyorotan atau diagram di browser | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Muat fitur browser spesifik; hindari impor luas yang berorientasi server |
| Proyek statis | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfigurasi build, korpus, tata letak, dan deployment |
| UI bersama dan island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Daftarkan komponen dan perilaku klien secara eksplisit |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline khusus Node; bagian kertas dan font terpilih |
| Akses agen lokal | `lumen mcp --stdio` | Proyeksi korpus lokal anonim; kontrak MCP khusus Node |
| Dokumen langsung terautentikasi | `@omnitron-dev/titan-lumen` | Aplikasi host, identitas Netron yang diterima, persistensi, dan kebijakan |

Ekspor PDF menggunakan kompiler Typst asli dengan font bawaan dan sumber di dalam memori. Proses ini tidak memiliki pencarian registri paket maupun font host. Matematika yang tidak didukung atau glif yang hilang akan gagal; diagram mempertahankan kode sumbernya pada keluaran ini. Ini adalah ekspor dokumen, bukan tangkapan layar dari tata letak React situs.

Titan-Lumen mengekspos `LumenService`, factory modulnya, pemfilteran akses, penyuntingan langsung yang sadar revisi, serta `LumenMcpAdapter` (lihat [panduan modul Titan-Lumen](../titan/modules/lumen.mdx)). Peran berasal dari pemanggilan Netron yang diterima. Adaptor HTTP MCP mendelegasikan permintaan melalui handler Netron yang sudah ada pada host; adaptor ini tidak membuat tumpukan autentikasi atau listener lain. Pencarian berkas lokal berbeda dari pencarian statis Pagefind. Basis pengetahuan opsional yang dikonfigurasi menambahkan dependensi pengambilan data lebih lanjut. Pencarian server saat ini menerima opsi `locale`, tetapi tidak menerapkannya pada sumber mana pun; jangan gunakan opsi tersebut sebagai filter bahasa yang diberlakukan. Memperbaiki hal ini memerlukan kontrak pemfilteran bersama yang berlaku sebelum batas jumlah hasil, termasuk pengambilan data dari basis pengetahuan.

## Mereproduksi penelusuran {#reproduce-the-walkthrough}

Di repositori situs web ini, tugas Xec di `.xec/tasks/lumen-example.js` membangun korpus dua dokumen sementara menggunakan ekspor paket publik. Tugas ini menjalankan parser asli, graf, gerbang tautan/jangkar, proyeksi audiens, serializer, dan pembangun Pagefind, lalu menangkap hasilnya di `src/data/lumen-pipeline.json`.

Dari direktori root repositori situs web setelah instalasi dependensi terkunci:

```bash
pnpm exec xec run check-lumen-example
```

Pemeriksaan ini membandingkan hasil yang ditangkap dengan SDK yang terpasang, termasuk tautan yang sengaja dirusak dan penghilangan catatan tim contoh dari keluaran publik. Perintah `pnpm build` biasa sudah menyertakan pemeriksaan ini. Gunakan `pnpm exec xec run update-lumen-example` untuk membuat ulang fixture guna peninjauan. Ini adalah pemeriksaan demonstrasi situs web, bukan perintah bawaan Lumen tambahan. Situs statis lengkap tetap memerlukan build dan verifikasi browser tersendiri.

## Meninjau implementasi {#review-the-implementation}

Batas sumber utama meliputi `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration`, dan `packages/titan-lumen/src`. Manifes paket menentukan titik masuk mana yang bersifat publik. Bacalah implementasi dan pengujian untuk memahami perilaku yang Anda andalkan; nama tipe yang diekspor dan laporan audit historis saja tidak menjamin perilaku tersebut.

## Lihat juga {#see-also}

- [Kasus penggunaan dan tanggung jawab deployment](./use-cases.md)
- [Perbandingan teknis](./comparison.md)
- [Showcase yang berfungsi](./showcase.md)
- [Perintah penulisan dan ekspor](./authoring.md)
- [Implementasi situs web ini](./this-site.md)
