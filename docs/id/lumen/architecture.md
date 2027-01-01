---
id: "id/lumen/architecture"
slug: "/id/docs/lumen/architecture"
title: "Arsitektur Lumen"
description: "Ikuti alur dokumen melalui penguraian, proyeksi akses, rendering statis, pencarian lokal, dan aktivasi browser."
locale: "id"
canonicalId: "lumen/architecture"
canonicalSha256: "f583b16e9454cdaf"
---

# Arsitektur Lumen {#lumen-architecture}

Lumen memisahkan makna dokumen, publikasi, dan perilaku browser. Kompilator menghasilkan pohon bertipe; korpus menetapkan identitas dokumen dan menyelesaikan referensi; penerbit mengeluarkan artefak audiens yang dipilih. Komponen React tepercaya kemudian membuat wilayah yang dipilih menjadi interaktif. Pemisahan ini memungkinkan dokumen yang sama memberi umpan ke halaman web, klien Markdown, indeks pencarian, atau PDF tanpa memperlakukan sumber sebagai modul aplikasi.

## Jelajahi pipeline {#explore-the-pipeline}

Pilih tahapan pada contoh Prism yang berfungsi ini. Panel penguraian, resolusi tautan, verifikasi, proyeksi, dan publikasi menampilkan hasil yang diambil dari API Lumen yang terpasang untuk korpus fiktif kecil. Tahapan **Activate** berisi pembaruan state React yang nyata. Pemilihan tahapan itu sendiri tidak membangun ulang situs atau menjalankan layanan.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="id" />

Tahapan **Verify** membandingkan tautan yang diterima dengan target yang hilang; **Project** menunjukkan mengapa menghapus konten terbatas sebelum publikasi berbeda dengan menyembunyikannya di browser. **Render** memungkinkan Anda memeriksa HTML, Markdown, rekaman pencarian, dan indeks agen. Panel sumber menampilkan komponen contoh yang digunakan di sini.

## Ikuti alur dokumen {#follow-a-document}

| Tahapan | Masukan | Keluaran | Berjalan di |
| --- | --- | --- | --- |
| Parse | Markdown/PDX dan frontmatter | `LumenDocumentAst`, posisi, dan diagnostik | Proses build; API penguraian juga dapat digunakan secara independen |
| Assemble | Dokumen yang telah diurai dan konfigurasi rute | `CorpusGraph` dengan ID, rute, jangkar, dan relasi yang dideklarasikan | Proses build |
| Verify | Graf, pohon dokumen, dan gate yang dipilih | Hasil bernama dengan galat atau peringatan | CLI atau integrasi Anda sendiri |
| Project | Korpus beserta peran audiens | Dokumen dan bagian yang diizinkan, dengan metadata turunan | Sebelum rendering publik, pengindeksan, dan ekspor |
| Publish | Dokumen yang diproyeksikan, tata letak tepercaya, dan registri island | HTML, aset yang dibundel, berkas Pagefind, cerminan Markdown, dan ekspor agen | Proses build |
| Activate | HTML yang dipublikasikan, deskriptor island, dan registri klien | Komponen interaktif di bawah `LumenShell` | Browser pembaca |

Tahapan-tahapan tersebut menjelaskan tanggung jawab, bukan janji bahwa setiap perintah menjalankan setiap gate. [Tabel verifikasi](#what-checks-prove) menjelaskan perbedaan tersebut. Aktivasi browser tidak mengurai ulang seluruh korpus sumber maupun memulai layanan Titan.

## Dokumen adalah data; komponen adalah kode tepercaya {#a-document-is-data-a-component-is-trusted-code}

Entri publik `@omnitron-dev/lumen-ast` mengekspor `parseDocument`, `parseDocumentSync`, simpul bertipe, dan transformasi. Pengurai menerima Markdown, direktif yang didukung, dan widget PDX literal. Pengurai tidak mengeksekusi impor MDX, ekspresi JavaScript sembarang, atau ekspresi penangan kejadian dari teks dokumen.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Sebuah widget menamai komponen dalam registri tepercaya situs dan meneruskan data yang dapat diserialisasi. Build memerlukan komponen tersebut untuk menghasilkan pratinjau awal yang berguna; browser memerlukan registrasi yang sesuai untuk melampirkan perilaku. Registrasi yang hilang merupakan galat integrasi, bukan komponen baru yang disimpulkan dari namanya.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` adalah pembungkus situs web ini di sekitar `ComponentExample` milik Prism; itu bukan tag bawaan Lumen yang tersedia di setiap proyek. Sumber dan pratinjaunya berasal dari modul contoh yang sama. Lihat [penulisan](./authoring.md) untuk detail registrasi dan tampilan sumber.

## Graf menghubungkan dokumen {#the-graph-connects-documents}

`CorpusGraph` menyimpan ID dokumen, jalur sumber, rute keluaran, jangkar judul, objek matematika, dan relasi. Tautan dapat diselesaikan melalui graf alih-alih hanya bergantung pada nama berkas. Sisi dependensi eksplisit berpartisipasi dalam pengurutan dependensi; tautan navigasi biasa dapat membentuk siklus.

`lumen types --outDir generated` memublikasikan gabungan ID dokumen publik, rute, dan ID objek matematika. Aplikasi dapat mengonsumsi deklarasi ini saat memerlukan pemeriksaan pengenal pada waktu kompilasi. Hal ini tidak secara otomatis memberi tipe pada setiap tautan Markdown atau setiap string sembarang dalam kode aplikasi.

## Apa yang dibuktikan oleh pemeriksaan {#what-checks-prove}

| Pemeriksaan | Bukti yang diimplementasikan | Batasan |
| --- | --- | --- |
| Penguraian dan perakitan rute | Diagnostik sintaksis; ID/rute duplikat dan rute tidak valid ditolak | Dokumen yang valid masih dapat berisi klaim yang keliru |
| `linksGate` dan `anchorsGate` | Target internal dan fragmen diselesaikan dalam korpus | URL eksternal dan perilaku HTTP yang diterapkan memerlukan pemeriksaan terpisah |
| `codeDefaultsGate` | Nilai bawaan terdokumentasi yang dipilih dibandingkan dengan deklarasi TypeScript yang didukung, termasuk berkas sumber yang direferensikan secara eksplisit | Tidak dapat menyimpulkan setiap nilai bawaan runtime atau cabang konfigurasi |
| `undocumentedExportsGate` | Simbol yang dideklarasikan dan ekspor sumber yang dipilih dicocokkan dengan bukti dokumentasi | Penyebutan simbol tidak membuktikan cakupan perilaku |
| `codeExamplesGate` | Blok kode tingkat atas yang kosong ditolak | Tidak mengompilasi atau mengeksekusi contoh |
| `mathKernelGate` | Integritas dependensi/referensi matematika, pemeriksaan siklus, dan diagnostik terjemahan usang | Ini bukan asisten pembuktian atau pemverifikasi teorema |
| Pagar `typescript twoslash` | Analisis layanan bahasa TypeScript atas pagar tersebut dengan pustaka standar yang dipaketkan | Tidak mengeksekusi contoh atau menyelesaikan dependensi workspace situs web ini |

`lumen check` menjalankan kumpulan gate bawaan dan gate kustom yang dikonfigurasi; `--gates` memilih sebagian himpunan. `lumen build` melakukan pemeriksaan penguraian/rute, pemeriksaan tautan/jangkar yang dikonfigurasi, dan gate kustom. Perintah ini tidak secara implisit menjalankan seluruh rangkaian `check`. Konfigurasikan tautan dan jangkar yang rusak sebagai `throw` ketika publikasi harus berhenti pada galat tersebut.

Repositori ini menambahkan pemeriksaan sumber, impor, rute, dan browser untuk mencakup janji-janjinya sendiri. Skrip-skrip tersebut adalah integrasi situs web, bukan kapabilitas yang otomatis diwarisi oleh proyek Lumen baru. Kegagalan harus menyebutkan buktinya: galat penguraian, jangkar yang tidak terselesaikan, impor tidak valid, kontrol yang tidak dapat diakses, atau prosa yang tidak akurat.

## Satu proyeksi publik, beberapa keluaran {#one-public-projection-several-outputs}

Audiens bawaan adalah anonim. `projectDocumentAst`, `projectCorpusDocument`, dan `projectCorpus` menerapkan aturan akses sebelum menurunkan keluaran publik. Pohon yang diproyeksikan memasok konten untuk HTML, teks pencarian, cerminan Markdown, dan ekspor agen. Data navigasi dan tata letak publik harus menggunakan korpus yang diproyeksikan yang sama.

Artefak statis tidak memiliki pemeriksaan identitas pada waktu permintaan. Siapa pun yang menerima build berhak istimewa dapat membaca berkasnya, termasuk shard pencarian dan ekspor Markdown. Simpan artefak publik dan berhak istimewa dalam batas publikasi yang terpisah dan periksa semua format keluaran. Menyembunyikan item navigasi bukanlah kebijakan akses.

Pagefind membuat indeks lokal selama proses build. Browser mengambil modul dan shard yang dipublikasikan dari host situs; kueri biasa tidak memerlukan SaaS pencarian atau endpoint Titan. Log hosting, island kustom, analitik, dan penyedia pencarian tambahan Anda tetap merupakan keputusan privasi yang terpisah. Pagefind mengindeks setiap dokumen di bawah lokal kanoniknya (kembali ke bawaan yang dikonfigurasi hanya ketika dihilangkan), mengeluarkan indeks judul per lokal (`lumen-titles.<tag>.<hash>.json`), dan — ketika dukungan ICU Jepang mendeteksi batas yang tidak ambigu — mengeluarkan tabel segmentasi bahasa Jepang terverifikasi (`lumen-segments.ja.<hash>.json`) yang dimuat sesuai permintaan dengan verifikasi digest. Baik klien pencarian Worker maupun inline menggunakan SHA-256 dari `pagefind-entry.json` sebagai tag cache metadatanya, mengizinkan 15 detik idle / 90 detik total per transfer berkas, dan melakukan satu percobaan ulang yang melewati cache pada galat jaringan sementara/408/429/5xx; terapkan seluruh direktori `pagefind/` bersama-sama dan validasikan indeks bahasa yang dikeluarkan secara eksplisit.

Untuk manual yang di-host di `/manual/`, arahkan `LumenSearchDialog` kustom ke `/manual/pagefind/pagefind.js`. Lumen 0.4.13 menyimpan rute relatif terhadap indeks dan menyerahkan penyelesaian awalan deployment kepada Pagefind. Entri `buildSearchIndex` publiknya menyertakan jalur situs lengkap dan mematuhi `trailingSlash`. `LumenSearchDialog` juga menerima `describeResult` (dipasangkan dengan `resolveSearchSelection`) untuk memvalidasi jangkar bab yang dipublikasikan terhadap manifes dan mengidentifikasi `contentLocale` bab yang tersedia ketika terjemahan tidak ada, tanpa pengambilan jaringan tambahan.

## HTML statis dan aktivasi React selektif {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` mengekspor `LumenShell`, primitif runtime island, serta komponen navigasi dan pencarian. Island berbagi konteks penyedia React milik shell. Pemicu `load`, `idle`, `visible`, `interaction`, atau `on<event>` kustomnya mengontrol waktu aktivasi (props melintasi batas JSON ketat yang dibatasi pada `MAX_ISLAND_PROPS_BYTES` = `256 KiB` dan `64` tingkat bersarang). Runtime mempertahankan pratinjau server hingga penggantinya di-commit; HTML sumber tetap tersedia sementara kode yang ditunda dimuat. Selama serah terima pratinjau, `replacePreview` memeriksa apakah target fokus pengganti atau salah satu leluhurnya dinonaktifkan, disembunyikan, inert, atau `aria-hidden="true"`, serta mempertahankan fokus pada kontrol pratinjau ketika pengganti disembunyikan dari teknologi bantu.

Manual ini menyediakan klien tingkat situs untuk header, pencarian, dan contoh-contohnya. Untuk proyek yang menggunakan tata letak dan klien bawaan, Lumen memuat klien pada halaman yang berisi tab dokumen, diagram, atau widget. Manual yang satu-satunya kontrolnya adalah grup `:::tabs` mendapatkan navigasi keyboard, dan halaman Markdown biasa dalam build yang sama tidak memerlukan skrip klien. Semua panel tetap dapat dibaca sebelum aktivasi. Selama hidrasi tab, panel yang sudah berisi fokus keyboard diprioritaskan di atas fragmen URL dan menyebarkan nilainya ke grup `syncKey` yang cocok, sementara `LumenShell` menunda penutupan panel tab statis hingga penekanan pointer aktif di mana saja dalam dokumen selesai agar tautan di bawah grup tab tidak bergeser saat diklik.

Island bukanlah sandbox keamanan. Kode komponen tepercayanya memiliki kapabilitas biasa dari aplikasi klien Anda. Playground QuickJS terisolasi merupakan mekanisme eksekusi terpisah dengan batas yang berbeda. Jangan gunakan pemuatan tertunda sebuah island sebagai pembatasan akses.

Mermaid juga merupakan beban kerja browser yang berbeda: mesin aslinya mengubah sumber diagram menjadi SVG setelah aktivasi. Tanpa JavaScript, pembaca tetap mendapatkan sumber cadangan. Penyorotan sintaksis, analisis Twoslash yang diminta secara eksplisit, dan penyusunan huruf HTML KaTeX dapat terjadi selama proses build. Operasi-operasi ini memiliki biaya yang berbeda dan tidak boleh digabungkan ke dalam klaim bahwa setiap fitur bersifat statis.

### Merender korpus besar {#rendering-a-large-corpus}

Mulai Lumen 0.4.13, renderer memproses empat dokumen sekaligus secara bawaan. Tetapkan
`renderConcurrency` di `lumen.config.ts` untuk memilih bilangan bulat positif
yang berbeda. Batas waktu 30 detik suatu halaman dimulai saat rendernya dimulai. Jika suatu halaman
gagal, Lumen membatalkan render yang aktif dan mempertahankan generasi yang dipublikasikan
sebelumnya. Rute dan entri manifes mengikuti urutan korpus meskipun halaman yang lebih akhir
selesai lebih dulu. Renderer memberi jeda di antara halaman agar pratinjau React yang tertunda
dapat selesai dimuat selama build paralel. Untuk build statis yang menggunakan satu
identitas Prism yang imutabel, `externalSsrStyles: true`, `cacheSsrThemes: true`
(didukung oleh `createPrismSsrThemeScope()` dari `@omnitron-dev/prism/core`),
`singleClientStylesheet: true`, dan `compactCodeLines: true` mendeduplikasi
CSS umum dan pembungkus baris di seluruh halaman. Ketika `externalSsrStyles: true` aktif,
build klien menjaga bootstrap serah terima gaya SSR dan impor statisnya
bersama-sama dalam chunk awal (`$initial`) sehingga gaya yang dirender server
diadopsi sebelum cache klien bersama diinisialisasi, sementara contoh interaktif lazy
terus dipecah sesuai permintaan. Konsumen terprogram membungkus pemuatan korpus,
pemeriksaan, dan rendering dalam `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderer statis](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/lumen/src/ssg/ssg-engine.ts)

## Format dan titik masuk runtime {#formats-and-runtime-entry-points}

| Kebutuhan | Titik masuk publik atau perintah | Batas integrasi |
| --- | --- | --- |
| Mengurai atau mentransformasikan dokumen | `@omnitron-dev/lumen-ast` | Pohon bertipe dan transformasi keluaran |
| Penyorotan atau diagram di peramban | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Muat fitur peramban spesifik; hindari impor luas yang berorientasi server |
| Proyek statis | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfigurasi build, korpus, tata letak, dan deployment |
| UI bersama dan island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Daftarkan komponen dan perilaku klien secara eksplisit |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst luring khusus Node; bagian kertas dan font yang dipilih |
| Akses agen lokal | `lumen mcp --stdio` | Proyeksi korpus lokal anonim; kontrak MCP khusus Node |
| Dokumen aktif terautentikasi | `@omnitron-dev/titan-lumen` | Aplikasi host, identitas Netron yang diterima, persistensi, dan kebijakan |

Ekspor PDF menggunakan kompiler Typst sungguhan dengan font yang dibundel dan sumber dalam memori. Tidak ada pencarian ke registri paket atau font host. Matematika yang tidak didukung atau glif yang hilang akan gagal; diagram mempertahankan kode sumbernya pada keluaran ini. Ini adalah ekspor dokumen, bukan tangkapan layar dari tata letak React situs.

Titan-Lumen mengekspos `LumenService`, pabrik modulnya, penyaringan akses, penyuntingan langsung berbasis revisi, dan `LumenMcpAdapter` (lihat [panduan modul Titan-Lumen](../titan/modules/lumen.mdx)). Peran berasal dari pemanggilan Netron yang diterima. Adaptor HTTP MCP mendelegasikan melalui handler Netron yang sudah ada pada host; adaptor ini tidak membangun tumpukan autentikasi atau listener lain. Pencarian berkas lokal berbeda dari pencarian statis Pagefind. Basis pengetahuan opsional yang dikonfigurasi menambahkan dependensi pengambilan data lebih lanjut. Pencarian server saat ini menerima opsi `locale`, tetapi tidak menerapkannya ke salah satu sumber; jangan gunakan opsi tersebut sebagai filter bahasa yang diberlakukan. Memperbaiki hal ini memerlukan kontrak penyaringan bersama yang berlaku sebelum batas hasil, termasuk pengambilan data basis pengetahuan.

## Reproduksi panduan langkah demi langkah {#reproduce-the-walkthrough}

Pada repositori situs web ini, tugas Xec di `.xec/tasks/lumen-example.js` membangun korpus sementara berisi dua dokumen menggunakan ekspor paket publik. Tugas ini menjalankan pengurai sungguhan, graf, gerbang tautan/jangkar, proyeksi audiens, serializer, dan pembangun Pagefind, lalu menangkap hasilnya di `src/data/lumen-pipeline.json`.

Dari root repositori situs web setelah instalasi dependensi beku:

```bash
pnpm exec xec run check-lumen-example
```

Pemeriksaan tersebut membandingkan hasil yang ditangkap dengan SDK yang terpasang, termasuk tautan yang sengaja dirusak dan pengecualian catatan tim contoh dari keluaran publik. Perintah `pnpm build` standar mencakup pemeriksaan ini. Gunakan `pnpm exec xec run update-lumen-example` untuk membuat ulang fixture guna ditinjau. Ini adalah pemeriksaan demonstrasi situs web, bukan perintah bawaan Lumen tambahan. Situs statis lengkap tetap memerlukan build dan verifikasi perambannya sendiri.

## Tinjau implementasi {#review-the-implementation}

Batas sumber utama berada di `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration`, dan `packages/titan-lumen/src`. Manifes paket menentukan titik masuk mana yang bersifat publik. Bacalah implementasi dan pengujian untuk perilaku yang Anda andalkan; nama tipe yang diekspor dan laporan audit historis saja tidak memastikan perilaku tersebut.

## Lihat juga {#see-also}

- [Kasus penggunaan dan tanggung jawab deployment](./use-cases.md)
- [Perbandingan teknis](./comparison.md)
- [Showcase yang berfungsi](./showcase.md)
- [Perintah penulisan dan ekspor](./authoring.md)
- [Implementasi situs web ini](./this-site.md)
