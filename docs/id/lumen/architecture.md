---
id: "id/lumen/architecture"
slug: "/id/docs/lumen/architecture"
title: "Arsitektur Lumen"
description: "Ikuti perjalanan sebuah dokumen melalui proses parsing, proyeksi akses, rendering statis, pencarian lokal, dan aktivasi di browser."
locale: "id"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Arsitektur Lumen {#lumen-architecture}

Lumen memisahkan makna dokumen, publikasi, dan perilaku browser. Compiler menghasilkan tree bertipe; corpus menetapkan identitas dokumen dan menyelesaikan referensi; publisher menghasilkan artefak untuk audiens yang dipilih. Komponen React tepercaya kemudian membuat bagian-bagian tertentu menjadi interaktif. Pemisahan ini memungkinkan dokumen yang sama memberi umpan ke halaman web, klien Markdown, indeks pencarian, atau PDF tanpa memperlakukan sumbernya sebagai modul aplikasi.

## Jelajahi pipeline {#explore-the-pipeline}

Pilih sebuah tahap dalam contoh Prism yang berfungsi ini. Panel parsing, resolusi tautan, verifikasi, proyeksi, dan publikasi menampilkan hasil yang ditangkap dari API Lumen yang terpasang untuk sebuah corpus fiksi berukuran kecil. Tahap **Activate** berisi pembaruan state React yang nyata. Pemilihan tahap itu sendiri tidak membangun ulang situs maupun memulai layanan.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="id" />

Tahap **Verify** membandingkan tautan yang diterima dengan target yang hilang; **Project** menunjukkan mengapa menghapus konten terbatas sebelum publikasi berbeda dari sekadar menyembunyikannya di browser. **Render** memungkinkan Anda memeriksa HTML, Markdown, rekaman pencarian, dan indeks agen. Panel sumber menampilkan komponen contoh yang digunakan di sini.

## Ikuti perjalanan sebuah dokumen {#follow-a-document}

| Tahap | Masukan | Keluaran | Berjalan di |
| --- | --- | --- | --- |
| Parse | Markdown/PDX dan frontmatter | `LumenDocumentAst`, posisi, dan diagnostik | Proses build; API parsing juga dapat digunakan secara independen |
| Assemble | Dokumen yang telah di-parse dan konfigurasi rute | `CorpusGraph` dengan ID, rute, anchor, dan relasi yang dideklarasikan | Proses build |
| Verify | Graf, tree dokumen, dan gate yang dipilih | Hasil bernama dengan error atau peringatan | CLI atau integrasi Anda sendiri |
| Project | Corpus beserta peran audiens | Dokumen dan bagian yang diizinkan, dengan metadata turunan | Sebelum rendering publik, pengindeksan, dan ekspor |
| Publish | Dokumen yang diproyeksikan, layout tepercaya, dan registri island | HTML, aset terbundel, file Pagefind, cerminan Markdown, dan ekspor agen | Proses build |
| Activate | HTML yang dipublikasikan, deskriptor island, dan registri klien | Komponen interaktif di bawah `LumenShell` | Browser pembaca |

Tahap-tahap tersebut menjelaskan tanggung jawab, bukan jaminan bahwa setiap perintah menjalankan semua gate. [Tabel verifikasi](#what-checks-prove) menjelaskan perbedaan tersebut. Aktivasi browser tidak melakukan parsing ulang terhadap seluruh corpus sumber maupun memulai layanan Titan.

## Dokumen adalah data; komponen adalah kode tepercaya {#a-document-is-data-a-component-is-trusted-code}

Titik masuk publik `@omnitron-dev/lumen-ast` mengekspor `parseDocument`, `parseDocumentSync`, node bertipe, dan transformasi. Parser menerima Markdown, direktif yang didukung, dan widget PDX literal. Parser tidak mengeksekusi impor MDX, ekspresi JavaScript sembarang, atau ekspresi event-handler dari teks dokumen.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Sebuah widget menamai komponen di registri tepercaya situs dan meneruskan data yang dapat diserialisasi. Proses build memerlukan komponen tersebut untuk menghasilkan pratinjau awal yang berguna; browser memerlukan registrasi yang sesuai untuk melampirkan perilaku. Registrasi yang hilang adalah error integrasi, bukan komponen baru yang disimpulkan dari namanya.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` adalah pembungkus situs web ini di sekitar `ComponentExample` milik Lumen UI (`@omnitron-dev/lumen-ui/blocks`); ini bukan tag bawaan Lumen yang tersedia di setiap proyek. Sumber dan pratinjaunya berasal dari modul contoh yang sama. Lihat [panduan penulisan](./authoring.md) untuk detail registrasi dan tampilan sumber.

## Graf menghubungkan dokumen {#the-graph-connects-documents}

`CorpusGraph` menyimpan ID dokumen, path sumber, rute keluaran, anchor judul, objek matematika, dan relasi. Tautan dapat diselesaikan melalui graf alih-alih hanya bergantung pada nama file. Edge dependensi eksplisit berpartisipasi dalam pengurutan dependensi; tautan navigasi biasa boleh membentuk siklus.

`lumen types --outDir generated` memublikasikan gabungan dari ID dokumen publik, rute, dan ID objek matematika. Aplikasi dapat mengonsumsi deklarasi ini di tempat yang membutuhkan pemeriksaan pengenal pada waktu kompilasi. Hal ini tidak secara otomatis memberi tipe pada setiap tautan Markdown atau setiap string sembarang di kode aplikasi.

## Apa yang dibuktikan oleh pemeriksaan {#what-checks-prove}

| Pemeriksaan | Bukti yang diimplementasikan | Batasan |
| --- | --- | --- |
| Parsing dan perakitan rute | Diagnostik sintaks; ID/rute duplikat dan rute yang tidak valid ditolak | Dokumen yang valid masih dapat berisi klaim yang salah |
| `linksGate` dan `anchorsGate` | Target internal dan fragmen dapat diselesaikan di dalam corpus | URL eksternal dan perilaku HTTP yang di-deploy memerlukan pemeriksaan terpisah |
| `codeDefaultsGate` | Nilai default terdokumentasi yang dipilih dibandingkan dengan deklarasi TypeScript yang didukung, termasuk file sumber yang direferensikan secara eksplisit | Tidak dapat menyimpulkan setiap nilai default runtime atau cabang konfigurasi |
| `undocumentedExportsGate` | Simbol yang dideklarasikan dan ekspor sumber yang dipilih dicocokkan dengan bukti dokumentasi | Penyebutan simbol tidak membuktikan cakupan perilaku |
| `codeExamplesGate` | Blok kode tingkat atas yang kosong ditolak | Tidak mengompilasi atau mengeksekusi contoh |
| `mathKernelGate` | Integritas dependensi/referensi matematika, pemeriksaan siklus, dan diagnostik terjemahan usang | Bukan proof assistant atau pemverifikasi teorema |
| Blok kode `typescript twoslash` | Analisis language-service TypeScript terhadap blok kode tersebut dengan pustaka standar yang dipaketkan | Tidak mengeksekusi contoh atau menyelesaikan dependensi workspace situs web ini |

`lumen check` menjalankan kumpulan gate bawaan dan gate kustom yang dikonfigurasi; `--gates` memilih sebagian darinya. `lumen build` melakukan pemeriksaan parsing/rute, pemeriksaan tautan/anchor yang dikonfigurasi, dan gate kustom. Perintah ini tidak secara implisit menjalankan seluruh rangkaian `check`. Konfigurasikan tautan dan anchor yang rusak sebagai `throw` ketika publikasi harus berhenti pada error tersebut.

Repositori ini menambahkan pemeriksaan sumber, impor, rute, dan browser untuk mencakup janjinya sendiri. Skrip-skrip tersebut merupakan integrasi situs web, bukan kapabilitas yang secara otomatis diwarisi oleh proyek Lumen baru. Suatu kegagalan harus menyebutkan buktinya: error parsing, anchor yang tidak terselesaikan, impor tidak valid, kontrol yang tidak dapat diakses, atau prosa yang tidak akurat.

## Satu proyeksi publik, beberapa keluaran {#one-public-projection-several-outputs}

Audiens default-nya adalah anonim. `projectDocumentAst`, `projectCorpusDocument`, dan `projectCorpus` menerapkan aturan akses sebelum menurunkan keluaran publik, membangun ulang `headers` dari judul yang terlihat dan menurunkan ulang judul yang disimpulkan dari judul pertama yang terlihat (atau ID dokumen) sehingga bagian yang dibatasi tidak pernah bocor ke `<title>`, `og:title`, `llms.txt`, atau `llms-full.txt`. Tree yang diproyeksikan memasok konten untuk HTML, teks pencarian, cerminan Markdown, dan ekspor agen (termasuk bagian `llms-full/<locale>/NNNN.txt` yang dipecah per bahasa saat `llmsFull: { mode: 'split', maxBytes }` dikonfigurasi). Navigasi publik dan data layout harus menggunakan corpus yang diproyeksikan yang sama.

Artefak statis tidak memiliki pemeriksaan identitas pada waktu permintaan. Siapa pun yang menerima hasil build berhak istimewa dapat membaca file-filenya, termasuk shard pencarian dan ekspor Markdown. Simpan artefak publik dan artefak berhak istimewa dalam batas publikasi yang terpisah dan periksa semua format keluaran. Menyembunyikan item navigasi bukanlah kebijakan akses.

Pagefind membuat indeks lokal selama build. Browser mengambil modul dan shard yang dipublikasikan dari host situs; kueri biasa tidak memerlukan SaaS pencarian atau endpoint Titan. Log hosting Anda, island kustom, analitik, dan penyedia pencarian tambahan tetap merupakan keputusan privasi yang terpisah. Pagefind mengindeks setiap dokumen di bawah locale kanonisnya (hanya kembali ke default yang dikonfigurasi jika dihilangkan), memancarkan indeks judul per locale (`lumen-titles.<tag>.<hash>.json`), dan — ketika dukungan ICU bahasa Jepang mendeteksi batas yang tidak ambigu — memancarkan tabel segmentasi bahasa Jepang terverifikasi (`lumen-segments.ja.<hash>.json`) yang dimuat sesuai permintaan dengan verifikasi digest. Baik klien pencarian Worker maupun inline menggunakan SHA-256 dari `pagefind-entry.json` sebagai tag cache metadata mereka, mengizinkan 15 detik idle / 90 detik total per transfer file, dan melakukan satu percobaan ulang yang melewati cache pada error jaringan sementara/408/429/5xx; deploy seluruh direktori `pagefind/` secara bersamaan dan validasikan indeks bahasa yang dipancarkan secara eksplisit.

Untuk manual yang di-host di `/manual/`, arahkan `LumenSearchDialog` kustom ke `/manual/pagefind/pagefind.js`. Lumen 0.4.13 menyimpan rute secara relatif terhadap indeks dan menyerahkan resolusi prefiks deployment kepada Pagefind. Entri `buildSearchIndex` publiknya menyertakan path situs lengkap dan mematuhi `trailingSlash`. `LumenSearchDialog` juga menerima `describeResult` (dipasangkan dengan `resolveSearchSelection`) untuk memvalidasi anchor bab yang dipublikasikan terhadap manifes dan mengidentifikasi `contentLocale` bab yang tersedia ketika terjemahan tidak ada, tanpa pengambilan jaringan tambahan.

## HTML statis dan aktivasi React selektif {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` mengekspor `LumenShell`, primitif runtime island, serta komponen navigasi dan pencarian. Island berbagi konteks provider React milik shell. Pemicu `load`, `idle`, `visible`, `interaction`, atau pemicu kustom `on<event>` mengontrol waktu aktivasi (props melintasi batas JSON ketat yang dibatasi hingga `MAX_ISLAND_PROPS_BYTES` = `256 KiB` dan `64` tingkat bersarang). Runtime mempertahankan pratinjau server hingga penggantinya ter-commit; HTML sumber tetap tersedia sementara kode yang ditunda dimuat. Selama serah terima pratinjau, `replacePreview` memeriksa apakah target fokus pengganti atau salah satu leluhurnya dinonaktifkan, disembunyikan, inert, atau memiliki `aria-hidden="true"`, sehingga mempertahankan fokus pada kontrol pratinjau ketika penggantinya disembunyikan dari teknologi asistif.

Manual ini menyediakan klien untuk seluruh situs bagi header, pencarian, dan contoh-contohnya. Untuk proyek yang menggunakan tata letak dan klien bawaan, Lumen memuat klien pada halaman yang berisi tab dokumen, diagram, atau widget. Manual yang satu-satunya kontrolnya berupa grup `:::tabs` mendapatkan navigasi papan ketik, dan halaman Markdown biasa dalam build yang sama tidak memerlukan skrip klien. Semua panel tetap dapat dibaca sebelum aktivasi. Selama hidrasi tab, panel yang sudah memiliki fokus papan ketik diprioritaskan di atas fragmen URL dan menyebarkan nilainya ke grup `syncKey` yang cocok, sementara `LumenShell` menunda penciutan panel tab statis hingga penekanan pointer aktif di mana pun dalam dokumen selesai agar tautan di bawah grup tab tidak bergeser saat diklik.

Island bukanlah sandbox keamanan. Kode komponennya yang tepercaya memiliki kapabilitas biasa dari aplikasi klien Anda. Playground QuickJS yang terisolasi adalah mekanisme eksekusi terpisah dengan batas yang berbeda. Jangan gunakan pemuatan tertunda pada island sebagai pembatasan akses.

Mermaid juga merupakan beban kerja browser yang tersendiri: mesin sebenarnya mengonversi sumber diagram menjadi SVG setelah aktivasi. Tanpa JavaScript, pembaca tetap mendapatkan cadangan sumbernya. Penyorotan sintaks, analisis Twoslash yang diminta secara eksplisit, dan penataan huruf HTML KaTeX dapat dilakukan selama proses build. Operasi-operasi ini memiliki biaya yang berbeda dan tidak boleh digabungkan menjadi klaim bahwa setiap fitur bersifat statis.

### Merender korpus besar {#rendering-a-large-corpus}

Mulai Lumen 0.4.13, perender memproses empat dokumen sekaligus secara bawaan. Tetapkan `renderConcurrency` di `lumen.config.ts` untuk memilih bilangan bulat positif yang berbeda. Batas waktu 30 detik untuk sebuah halaman dimulai saat proses rendernya berjalan. Jika suatu halaman gagal, Lumen membatalkan render yang aktif dan mempertahankan generasi terbitan sebelumnya. Rute dan entri manifes mengikuti urutan korpus meskipun halaman berikutnya selesai lebih dahulu. Perender memberi jeda antarhalaman agar pratinjau React yang ditangguhkan dapat selesai dimuat selama build paralel. Untuk build statis yang menggunakan satu identitas Prism yang tidak berubah, `externalSsrStyles: true`, `cacheSsrThemes: true` (didukung oleh `createPrismSsrThemeScope()` dari `@omnitron-dev/prism/core`), `singleClientStylesheet: true`, dan `compactCodeLines: true` mendeduplikasi CSS umum dan pembungkus baris di seluruh halaman. Ketika `externalSsrStyles: true` aktif, build klien menjaga bootstrap serah terima gaya SSR dan impor statisnya bersama dalam chunk awal (`$initial`) sehingga gaya yang dirender server diadopsi sebelum cache klien bersama diinisialisasi, sementara contoh interaktif yang dimuat lambat terus dipecah sesuai permintaan. Bukti generasi yang diterbitkan di `.lumen-generation.json` mengurutkan jalur inventaris secara deterministik terlepas dari urutan penyelesaian render yang konkuren. Konsumen terprogram membungkus pemuatan korpus, pemeriksaan, dan perenderan dalam `withLumenProject(root, async ({ config, build }) => { ... })`.
[Perender statis](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## Format dan titik masuk runtime {#formats-and-runtime-entry-points}

| Kebutuhan | Titik masuk publik atau perintah | Batas integrasi |
| --- | --- | --- |
| Mengurai atau mentransformasi dokumen | `@omnitron-dev/lumen-ast` | Pohon bertipe dan transformasi keluaran |
| Penyorotan atau diagram di browser | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Memuat fitur browser spesifik; hindari impor umum yang berorientasi server |
| Proyek statis | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfigurasi build, korpus, tata letak, dan deployment |
| UI bersama dan island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Mendaftarkan komponen dan perilaku klien secara eksplisit |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst luring khusus Node; bagian kertas dan font yang dipilih |
| Akses agen lokal | `lumen mcp --stdio` | Proyeksi korpus lokal anonim; kontrak MCP khusus Node |
| Dokumen langsung terautentikasi | `@omnitron-dev/titan-lumen` | Aplikasi host, identitas Netron yang diterima, persistensi, dan kebijakan |

Ekspor PDF menggunakan kompiler Typst sungguhan dengan font terbundel dan sumber dalam memori. Ekspor ini tidak melakukan pencarian registri paket maupun font host. Matematika yang tidak didukung atau glif yang hilang akan gagal; diagram mempertahankan kode sumbernya dalam keluaran ini. Ini adalah ekspor dokumen, bukan tangkapan layar dari tata letak React situs.

Titan-Lumen mengekspos `LumenService`, factory modulnya, pemfilteran akses, penyuntingan langsung yang sadar revisi, dan `LumenMcpAdapter` (lihat [panduan modul Titan-Lumen](../titan/modules/lumen.mdx)). Peran berasal dari pemanggilan Netron yang diterima. Adaptor MCP HTTP mendelegasikan melalui handler Netron yang sudah ada pada host; adaptor ini tidak membangun tumpukan autentikasi atau listener lain. Pencarian berkas lokal berbeda dari pencarian Pagefind statis. Basis pengetahuan opsional yang dikonfigurasi menambahkan dependensi pengambilan data lebih lanjut. Pencarian server saat ini menerima opsi `locale`, tetapi tidak menerapkannya pada kedua sumber tersebut; jangan gunakan opsi tersebut sebagai filter bahasa yang ditegakkan. Memperbaiki hal ini memerlukan kontrak pemfilteran bersama yang berlaku sebelum pembatasan hasil, termasuk pengambilan data dari basis pengetahuan.

## Mereproduksi panduan langkah demi langkah {#reproduce-the-walkthrough}

Di repositori situs web ini, tugas Xec di `.xec/tasks/lumen-example.js` membangun korpus sementara berisi dua dokumen menggunakan ekspor paket publik. Tugas ini menjalankan pengurai, graf, gerbang tautan/jangkar, proyeksi audiens, serializer, dan pembangun Pagefind yang sebenarnya, lalu menangkap hasilnya ke dalam `src/data/lumen-pipeline.json`.

Dari direktori root repositori situs web setelah instalasi dependensi terbekunya:

```bash
pnpm exec xec run check-lumen-example
```

Pemeriksaan tersebut membandingkan hasil yang ditangkap dengan SDK yang terpasang, termasuk tautan yang sengaja dirusak dan pengabaian catatan tim pada contoh dari keluaran publik. Perintah `pnpm build` biasa sudah menyertakan pemeriksaan ini. Gunakan `pnpm exec xec run update-lumen-example` untuk membuat ulang fixture guna peninjauan. Ini adalah pemeriksaan demonstrasi situs web, bukan perintah bawaan Lumen tambahan. Situs statis lengkap tetap memerlukan build dan verifikasi browsernya sendiri.

## Meninjau implementasi {#review-the-implementation}

Batas sumber utamanya adalah `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration`, dan `packages/titan-lumen/src`. Manifes paket menentukan titik masuk mana yang bersifat publik. Bacalah implementasi dan pengujian untuk perilaku yang Anda andalkan; nama tipe yang diekspor dan laporan audit historis tidak membuktikan perilaku tersebut dengan sendirinya.

## Lihat juga {#see-also}

- [Kasus penggunaan dan tanggung jawab deployment](./use-cases.md)
- [Perbandingan teknik](./comparison.md)
- [Etalase kerja](./showcase.md)
- [Perintah penulisan dan ekspor](./authoring.md)
- [Implementasi situs web ini](./this-site.md)
