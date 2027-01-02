---
id: "id/lumen/architecture"
slug: "/id/docs/lumen/architecture"
title: "Arsitektur Lumen"
description: "Ikuti alur dokumen melalui parsing, proyeksi akses, perenderan statis, pencarian lokal, dan aktivasi browser."
locale: "id"
canonicalId: "lumen/architecture"
canonicalSha256: "4b7e480009bcc570"
---

# Arsitektur Lumen {#lumen-architecture}

Lumen memisahkan makna dokumen, publikasi, dan perilaku browser. Kompiler menghasilkan pohon bertipe (typed tree); korpus menetapkan identitas dokumen dan me-resolve referensi; publisher menghasilkan artefak untuk audiens yang dipilih. Komponen React tepercaya kemudian membuat bagian tertentu menjadi interaktif. Pemisahan ini memungkinkan dokumen yang sama menyuplai halaman web, klien Markdown, indeks pencarian, atau PDF tanpa memperlakukan sumbernya sebagai modul aplikasi.

## Jelajahi pipeline {#explore-the-pipeline}

Pilih tahap pada contoh Prism yang berfungsi ini. Panel parsing, resolusi tautan, verifikasi, proyeksi, dan publikasi menampilkan hasil yang diambil dari API Lumen terpasang untuk sebuah korpus fiktif berukuran kecil. Tahap **Activate** berisi pembaruan state React yang sebenarnya. Pemilihan tahap itu sendiri tidak membangun ulang situs atau menjalankan layanan.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="id" />

Tahap **Verify** membandingkan tautan yang diterima dengan target yang hilang; **Project** menunjukkan mengapa menghapus konten terbatas sebelum publikasi berbeda dengan menyembunyikannya di browser. **Render** memungkinkan Anda memeriksa HTML, Markdown, rekaman pencarian, dan indeks agen. Panel sumber menampilkan komponen contoh yang digunakan di sini.

## Mengikuti alur dokumen {#follow-a-document}

| Tahap | Input | Output | Dijalankan di |
| --- | --- | --- | --- |
| Parse | Markdown/PDX dan frontmatter | `LumenDocumentAst`, posisi, dan diagnostik | Proses build; API parsing juga dapat digunakan secara independen |
| Assemble | Dokumen hasil parse dan konfigurasi rute | `CorpusGraph` dengan ID, rute, anchor, dan relasi yang dideklarasikan | Proses build |
| Verify | Graf, pohon dokumen, dan gate yang dipilih | Hasil bernama beserta error atau peringatan | CLI atau integrasi Anda sendiri |
| Project | Korpus beserta peran audiens | Dokumen dan bagian yang diizinkan, dengan metadata turunan | Sebelum perenderan publik, pengindeksan, dan ekspor |
| Publish | Dokumen terproyeksi, tata letak tepercaya, dan registri island | HTML, aset ter-bundle, file Pagefind, cermin Markdown, dan ekspor agen | Proses build |
| Activate | HTML terpublikasi, deskriptor island, dan registri klien | Komponen interaktif di bawah `LumenShell` | Browser pembaca |

Tahap-tahap tersebut menjelaskan tanggung jawab masing-masing, bukan jaminan bahwa setiap perintah menjalankan seluruh gate. [Tabel verifikasi](#what-checks-prove) menjelaskan perbedaan tersebut. Aktivasi browser tidak melakukan parse ulang terhadap seluruh korpus sumber maupun menjalankan layanan Titan.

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

Sebuah widget merujuk nama komponen di registri tepercaya situs dan meneruskan data yang dapat diserialisasi. Build memerlukan komponen tersebut untuk menghasilkan pratinjau awal yang bermanfaat; browser memerlukan registrasi yang sesuai untuk melampirkan perilaku. Registrasi yang hilang adalah error integrasi, bukan komponen baru yang disimpulkan dari namanya.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` adalah pembungkus milik situs web ini di atas `ComponentExample` dari Lumen UI (`@omnitron-dev/lumen-ui/blocks`); ini bukan tag bawaan Lumen yang tersedia di setiap proyek. Sumber dan pratinjaunya berasal dari modul contoh yang sama. Lihat [penulisan dokumen](./authoring.md) untuk detail registrasi dan tampilan sumber.

## Graf menghubungkan dokumen {#the-graph-connects-documents}

`CorpusGraph` menyimpan ID dokumen, jalur sumber, rute output, anchor judul, objek matematika, dan relasi. Tautan dapat di-resolve melalui graf alih-alih hanya mengandalkan nama file. Sisi dependensi eksplisit ikut serta dalam pengurutan dependensi; tautan navigasi biasa dapat membentuk siklus.

`lumen types --outDir generated` menerbitkan union dari ID dokumen publik, rute, dan ID objek matematika. Aplikasi dapat menggunakan deklarasi ini ketika membutuhkan pemeriksaan pengidentifikasi pada waktu kompilasi. Hal ini tidak secara otomatis memberi tipe pada setiap tautan Markdown atau setiap string sembarang di kode aplikasi.

## Apa yang dibuktikan oleh pemeriksaan {#what-checks-prove}

| Pemeriksaan | Bukti yang diimplementasikan | Batasan |
| --- | --- | --- |
| Parsing dan perakitan rute | Diagnostik sintaks; ID/rute duplikat dan rute tidak valid ditolak | Dokumen yang valid tetap dapat berisi klaim yang keliru |
| `linksGate` dan `anchorsGate` | Target internal dan fragmen berhasil di-resolve di dalam korpus | URL eksternal dan perilaku HTTP yang di-deploy memerlukan pemeriksaan terpisah |
| `codeDefaultsGate` | Nilai default terdokumentasi yang dipilih dibandingkan dengan deklarasi TypeScript yang didukung, termasuk file sumber yang direferensikan secara eksplisit | Tidak dapat menyimpulkan setiap nilai default runtime atau cabang konfigurasi |
| `undocumentedExportsGate` | Simbol yang dideklarasikan dan ekspor sumber yang dipilih dicocokkan dengan bukti dokumentasi | Penyebutan simbol tidak menjamin cakupan perilaku |
| `codeExamplesGate` | Blok kode tingkat atas yang kosong ditolak | Tidak mengompilasi atau mengeksekusi contoh |
| `mathKernelGate` | Integritas dependensi/referensi matematika, pemeriksaan siklus, dan diagnostik terjemahan usang | Bukan asisten pembuktian atau pemverifikasi teorema |
| Blok `typescript twoslash` | Analisis layanan bahasa TypeScript pada blok tersebut dengan pustaka standar bawaan paket | Tidak mengeksekusi contoh atau me-resolve dependensi workspace situs web ini |

`lumen check` menjalankan kumpulan gate bawaan dan gate kustom yang dikonfigurasi; `--gates` memilih sebagian di antaranya. `lumen build` melakukan pemeriksaan parse/rute, pemeriksaan tautan/anchor yang dikonfigurasi, dan gate kustom. Perintah tersebut tidak secara implisit menjalankan seluruh rangkaian `check`. Konfigurasikan tautan dan anchor yang rusak sebagai `throw` apabila publikasi harus berhenti saat terjadi error tersebut.

Repositori ini menambahkan pemeriksaan sumber, impor, rute, dan browser untuk memenuhi jaminannya sendiri. Skrip-skrip tersebut merupakan integrasi situs web, bukan kapabilitas yang otomatis diwarisi oleh proyek Lumen baru. Setiap kegagalan harus menyebutkan buktinya: error parse, anchor tidak ter-resolve, impor tidak valid, kontrol tidak dapat diakses, atau prosa yang tidak akurat.

## Satu proyeksi publik, beberapa output {#one-public-projection-several-outputs}

Audiens default adalah anonim. `projectDocumentAst`, `projectCorpusDocument`, dan `projectCorpus` menerapkan aturan akses sebelum menurunkan output publik. Pohon hasil proyeksi menyuplai konten untuk HTML, teks pencarian, cermin Markdown, dan ekspor agen. Data navigasi dan tata letak publik harus menggunakan korpus terproyeksi yang sama.

Artefak statis tidak memiliki pemeriksaan identitas pada waktu permintaan (request-time). Siapa pun yang menerima build berhak istimewa dapat membaca file-filenya, termasuk shard pencarian dan ekspor Markdown. Simpan artefak publik dan berhak istimewa di batas publikasi yang terpisah serta periksa semua format output. Menyembunyikan item navigasi bukanlah kebijakan akses.

Pagefind membuat indeks lokal selama proses build. Browser mengambil modul dan shard yang dipublikasikan dari host situs; kueri biasa tidak memerlukan SaaS pencarian atau endpoint Titan. Log hosting, island kustom, analitik, dan penyedia pencarian tambahan Anda tetap menjadi keputusan privasi yang terpisah. Pagefind mengindeks setiap dokumen di bawah lokal kanonisnya (kembali ke nilai default yang dikonfigurasi hanya jika dihilangkan), menghasilkan indeks judul per lokal (`lumen-titles.<tag>.<hash>.json`), dan — ketika dukungan ICU bahasa Jepang mendeteksi batas yang tidak ambigu — menghasilkan tabel segmentasi bahasa Jepang terverifikasi (`lumen-segments.ja.<hash>.json`) yang dimuat sesuai permintaan dengan verifikasi digest. Baik klien pencarian Worker maupun inline menggunakan SHA-256 dari `pagefind-entry.json` sebagai tag cache metadata mereka, mengizinkan 15 detik idle / 90 detik total per transfer file, serta melakukan satu kali percobaan ulang tanpa cache (cache-bypassing retry) pada error jaringan sementara/408/429/5xx; deploy seluruh direktori `pagefind/` secara bersamaan dan validasi indeks bahasa yang dihasilkan secara eksplisit.

Untuk manual yang di-host di `/manual/`, arahkan `LumenSearchDialog` kustom ke `/manual/pagefind/pagefind.js`. Lumen 0.4.13 menyimpan rute secara relatif terhadap indeks dan membiarkan Pagefind me-resolve prefiks deployment. Entri `buildSearchIndex` publiknya menyertakan jalur situs lengkap dan mematuhi `trailingSlash`. `LumenSearchDialog` juga menerima `describeResult` (dipasangkan dengan `resolveSearchSelection`) untuk memvalidasi anchor bab terpublikasi terhadap manifes dan mengidentifikasi `contentLocale` bab yang tersedia saat terjemahan tidak ada, tanpa pengambilan jaringan tambahan.

## HTML statis dan aktivasi React selektif {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` mengekspor `LumenShell`, primitif runtime island, komponen navigasi, dan komponen pencarian. Island berbagi konteks provider React milik shell. Pemicu `load`, `idle`, `visible`, `interaction`, atau `on<event>` kustom mengontrol waktu aktivasi (props melewati batas JSON ketat yang dibatasi pada `MAX_ISLAND_PROPS_BYTES` = `256 KiB` dan `64` tingkat bersarang). Runtime mempertahankan pratinjau server hingga penggantinya di-commit; HTML sumber tetap tersedia saat kode yang ditunda dimuat. Selama serah terima pratinjau, `replacePreview` memeriksa apakah target fokus pengganti atau salah satu leluhurnya dinonaktifkan, disembunyikan, inert, atau `aria-hidden="true"`, dan mempertahankan fokus pada kontrol pratinjau saat penggantinya disembunyikan dari teknologi asistif.

Manual ini menyediakan klien untuk seluruh situs bagi header, pencarian, dan contohnya. Untuk proyek yang menggunakan tata letak dan klien default, Lumen memuat klien pada halaman yang berisi tab dokumen, diagram, atau widget. Manual yang satu-satunya kontrolnya berupa grup `:::tabs` mendapatkan navigasi keyboard, dan halaman Markdown biasa dalam build yang sama tidak memerlukan skrip klien. Semua panel tetap dapat dibaca sebelum aktivasi. Selama hidrasi tab, panel yang sudah memiliki fokus keyboard diprioritaskan di atas fragmen URL dan menyebarkan nilainya ke grup `syncKey` yang cocok, sementara `LumenShell` menunda penutupan panel tab statis hingga setiap penekanan pointer aktif di mana pun dalam dokumen selesai agar tautan di bawah grup tab tidak bergeser saat diklik.

Sebuah island bukanlah sandbox keamanan. Kode komponen tepercayanya memiliki kapabilitas biasa seperti aplikasi klien Anda. Playground QuickJS yang terisolasi adalah mekanisme eksekusi terpisah dengan batas yang berbeda. Jangan gunakan pemuatan tertunda pada island sebagai pembatasan akses.

Mermaid juga merupakan beban kerja browser yang terpisah: mesin aslinya mengonversi sumber diagram menjadi SVG setelah aktivasi. Tanpa JavaScript, pembaca tetap mendapatkan sumber cadangan (fallback). Penyorotan sintaks, analisis Twoslash yang diminta secara eksplisit, dan penyusunan huruf HTML KaTeX dapat terjadi selama proses build. Operasi-operasi ini memiliki biaya yang berbeda dan tidak boleh digabungkan menjadi klaim bahwa setiap fitur bersifat statis.

### Merender korpus berukuran besar {#rendering-a-large-corpus}

Mulai Lumen 0.4.13, renderer memproses empat dokumen sekaligus secara default. Atur `renderConcurrency` di `lumen.config.ts` untuk memilih bilangan bulat positif yang berbeda. Batas waktu 30 detik suatu halaman dimulai saat perenderannya dimulai. Jika suatu halaman gagal, Lumen membatalkan render yang aktif dan mempertahankan generasi terpublikasi sebelumnya. Rute dan entri manifes mengikuti urutan korpus meskipun halaman berikutnya selesai lebih dulu. Renderer memberi jeda (yield) di antara halaman agar pratinjau React yang tertunda dapat selesai dimuat selama build paralel. Untuk build statis yang menggunakan satu identitas Prism yang immutable, `externalSsrStyles: true`, `cacheSsrThemes: true` (didukung oleh `createPrismSsrThemeScope()` dari `@omnitron-dev/prism/core`), `singleClientStylesheet: true`, dan `compactCodeLines: true` mendeduplikasi CSS umum dan pembungkus baris di seluruh halaman. Ketika `externalSsrStyles: true` aktif, build klien menyatukan bootstrap serah terima gaya SSR dan impor statisnya dalam chunk awal (`$initial`) sehingga gaya yang dirender server diadopsi sebelum cache klien bersama diinisialisasi, sementara contoh interaktif yang dimuat lambat (lazy) terus dipisahkan sesuai permintaan. Konsumen terprogram membungkus pemuatan korpus, pemeriksaan, dan perenderan dalam `withLumenProject(root, async ({ config, build }) => { ... })`. [Renderer statis](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/lumen/src/ssg/ssg-engine.ts)

## Format dan titik masuk runtime {#formats-and-runtime-entry-points}

| Kebutuhan | Titik masuk atau perintah publik | Batas integrasi |
| --- | --- | --- |
| Mengurai atau mentransformasi dokumen | `@omnitron-dev/lumen-ast` | Pohon bertipe dan transformasi keluaran |
| Penyorotan atau diagram di browser | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Muat fitur browser spesifik; hindari impor luas yang berorientasi server |
| Proyek statis | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfigurasi build, korpus, tata letak, dan deployment |
| UI bersama dan island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Daftarkan komponen dan perilaku klien secara eksplisit |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst luring khusus Node; bagian kertas dan font terpilih |
| Akses agen lokal | `lumen mcp --stdio` | Proyeksi korpus lokal anonim; kontrak MCP khusus Node |
| Dokumen langsung terautentikasi | `@omnitron-dev/titan-lumen` | Aplikasi host, identitas Netron yang diterima, persistensi, dan kebijakan |

Ekspor PDF menggunakan kompiler Typst asli dengan font bawaan dan sumber dalam memori. Proses ini tidak memiliki pencarian registri paket maupun font host. Ekspresi matematika yang tidak didukung atau glif yang hilang akan gagal; diagram mempertahankan sumbernya pada keluaran ini. Ini adalah ekspor dokumen, bukan tangkapan layar dari tata letak React situs.

Titan-Lumen mengekspos `LumenService`, factory modulnya, penyaringan akses, pengeditan langsung yang sadar revisi, dan `LumenMcpAdapter` (lihat [panduan modul Titan-Lumen](../titan/modules/lumen.mdx)). Peran berasal dari pemanggilan Netron yang diterima. Adaptor HTTP MCP mendelegasikan melalui handler Netron yang sudah ada pada host; adaptor ini tidak membuat tumpukan autentikasi atau listener lain. Pencarian berkas lokal berbeda dari pencarian Pagefind statis. Basis pengetahuan opsional yang dikonfigurasi menambahkan dependensi pengambilan lebih lanjut. Pencarian server saat ini menerima opsi `locale`, tetapi tidak menerapkannya ke sumber mana pun; jangan gunakan opsi tersebut sebagai filter bahasa yang diberlakukan. Memperbaiki hal ini memerlukan kontrak penyaringan bersama yang berlaku sebelum pembatasan hasil, termasuk pengambilan basis pengetahuan.

## Mereproduksi panduan langkah demi langkah {#reproduce-the-walkthrough}

Di repositori situs web ini, tugas Xec di `.xec/tasks/lumen-example.js` membangun korpus sementara berisi dua dokumen menggunakan ekspor paket publik. Tugas ini menjalankan parser asli, graf, gerbang tautan/jangkar, proyeksi audiens, serializer, dan pembangun Pagefind, lalu menangkap hasilnya di `src/data/lumen-pipeline.json`.

Dari root repositori situs web setelah instalasi dependensi terbekukannya:

```bash
pnpm exec xec run check-lumen-example
```

Pemeriksaan tersebut membandingkan hasil yang ditangkap dengan SDK yang terpasang, termasuk tautan yang sengaja dibuat rusak dan penghilangan catatan tim contoh dari keluaran publik. `pnpm build` biasa sudah menyertakan pemeriksaan ini. Gunakan `pnpm exec xec run update-lumen-example` untuk membuat ulang fixture guna ditinjau. Ini adalah pemeriksaan demonstrasi situs web, bukan perintah bawaan Lumen tambahan. Situs statis lengkap tetap memerlukan build dan verifikasi browser tersendiri.

## Meninjau implementasi {#review-the-implementation}

Batas sumber utama adalah `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration`, dan `packages/titan-lumen/src`. Manifes paket menentukan titik masuk mana yang bersifat publik. Baca implementasi dan pengujian untuk perilaku yang Anda andalkan; nama tipe yang diekspor dan laporan audit historis tidak dengan sendirinya membuktikan perilaku tersebut.

## Lihat juga {#see-also}

- [Kasus penggunaan dan tanggung jawab deployment](./use-cases.md)
- [Perbandingan rekayasa](./comparison.md)
- [Contoh kerja](./showcase.md)
- [Perintah penulisan dan ekspor](./authoring.md)
- [Implementasi situs web ini](./this-site.md)
