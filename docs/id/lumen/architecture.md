---
id: "id/lumen/architecture"
slug: "/id/docs/lumen/architecture"
title: "Arsitektur Lumen"
description: "Ikuti perjalanan dokumen melalui penguraian, proyeksi akses, rendering statis, pencarian lokal, dan aktivasi browser."
locale: "id"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Arsitektur Lumen {#lumen-architecture}

Lumen memisahkan makna dokumen, publikasi, dan perilaku browser. Kompiler menghasilkan pohon bertipe; korpus menetapkan identitas dokumen dan menyelesaikan referensi; penerbit menghasilkan artefak untuk audiens yang dipilih. Komponen React tepercaya kemudian membuat bagian tertentu menjadi interaktif. Pemisahan ini memungkinkan dokumen yang sama memasok halaman web, klien Markdown, indeks pencarian, atau PDF tanpa memperlakukan sumbernya sebagai modul aplikasi.

## Jelajahi pipeline {#explore-the-pipeline}

Pilih tahap pada contoh Prism yang berfungsi ini. Panel penguraian, resolusi tautan, verifikasi, proyeksi, dan publikasi menampilkan hasil yang diambil dari API Lumen yang terpasang untuk korpus fiktif berukuran kecil. Tahap **Activate** berisi pembaruan state React yang sebenarnya. Pemilihan tahap itu sendiri tidak membangun ulang situs atau memulai layanan.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="id" />

Tahap **Verify** membandingkan tautan yang diterima dengan target yang hilang; **Project** menunjukkan mengapa menghapus konten terbatas sebelum publikasi berbeda dengan menyembunyikannya di browser. **Render** memungkinkan Anda memeriksa HTML, Markdown, catatan pencarian, dan indeks agen. Panel sumber menampilkan komponen contoh yang digunakan di sini.

## Ikuti perjalanan sebuah dokumen {#follow-a-document}

| Tahap | Input | Output | Berjalan di |
| --- | --- | --- | --- |
| Parse | Markdown/PDX dan frontmatter | `LumenDocumentAst`, posisi, dan diagnostik | Proses build; API penguraian juga dapat digunakan secara terpisah |
| Assemble | Dokumen yang telah diurai dan konfigurasi rute | `CorpusGraph` dengan ID, rute, anchor, dan relasi yang dideklarasikan | Proses build |
| Verify | Graf, pohon dokumen, dan gerbang yang dipilih | Hasil bernama beserta error atau peringatan | CLI atau integrasi Anda sendiri |
| Project | Korpus beserta peran audiens | Dokumen dan bagian yang diizinkan, dengan metadata turunan | Sebelum rendering publik, pengindeksan, dan ekspor |
| Publish | Dokumen yang diproyeksikan, tata letak tepercaya, dan registri island | HTML, aset yang dibundel, file Pagefind, cerminan Markdown, dan ekspor agen | Proses build |
| Activate | HTML yang diterbitkan, deskriptor island, dan registri klien | Komponen interaktif di bawah `LumenShell` | Browser pembaca |

Tahap-tahap tersebut menjelaskan pembagian tanggung jawab, bukan jaminan bahwa setiap perintah menjalankan semua gerbang. [Tabel verifikasi](#what-checks-prove) menjelaskan perbedaan tersebut. Aktivasi browser tidak mengurai ulang seluruh korpus sumber maupun memulai layanan Titan.

## Dokumen adalah data; komponen adalah kode tepercaya {#a-document-is-data-a-component-is-trusted-code}

Titik masuk publik `@omnitron-dev/lumen-ast` mengekspor `parseDocument`, `parseDocumentSync`, node bertipe, dan transformasi. Pengurai menerima Markdown, direktif yang didukung, dan widget PDX literal. Pengurai tidak mengeksekusi impor MDX, ekspresi JavaScript sembarang, atau ekspresi event-handler dari teks dokumen.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Sebuah widget menyebutkan nama komponen di registri tepercaya situs dan meneruskan data yang dapat diserialisasi. Proses build memerlukan komponen tersebut untuk menghasilkan pratinjau awal yang berguna; browser memerlukan registrasi yang sesuai untuk melampirkan perilaku. Registrasi yang tidak ada merupakan kesalahan integrasi, bukan komponen baru yang disimpulkan dari namanya.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` adalah pembungkus situs web ini di sekitar `ComponentExample` milik Prism; ini bukan tag bawaan Lumen yang tersedia di setiap proyek. Sumber dan pratinjaunya berasal dari modul contoh yang sama. Lihat [penulisan dokumen](./authoring.md) untuk detail registrasi dan tampilan sumber.

## Graf menghubungkan dokumen {#the-graph-connects-documents}

`CorpusGraph` menyimpan ID dokumen, jalur sumber, rute output, anchor heading, objek matematika, dan relasi. Tautan dapat diselesaikan melalui graf alih-alih hanya bergantung pada nama file. Sisi dependensi eksplisit berpartisipasi dalam pengurutan dependensi; tautan navigasi biasa dapat membentuk siklus.

`lumen types --outDir generated` menerbitkan union dari ID dokumen publik, rute, dan ID objek matematika. Aplikasi dapat menggunakan deklarasi ini di bagian yang membutuhkan pemeriksaan pengidentifikasi pada waktu kompilasi. Hal ini tidak secara otomatis memberi tipe pada setiap tautan Markdown atau setiap string sembarang dalam kode aplikasi.

## Apa yang dibuktikan oleh pemeriksaan {#what-checks-prove}

| Pemeriksaan | Bukti yang diimplementasikan | Batasan |
| --- | --- | --- |
| Penguraian dan perakitan rute | Diagnostik sintaks; ID/rute duplikat dan rute tidak valid ditolak | Dokumen yang valid tetap dapat berisi klaim yang keliru |
| `linksGate` dan `anchorsGate` | Target internal dan fragmen terselesaikan di dalam korpus | URL eksternal dan perilaku HTTP yang diterapkan memerlukan pemeriksaan terpisah |
| `codeDefaultsGate` | Nilai default terdokumentasi yang dipilih dibandingkan dengan deklarasi TypeScript yang didukung, termasuk file sumber yang dirujuk secara eksplisit | Tidak dapat menyimpulkan setiap nilai default runtime atau cabang konfigurasi |
| `undocumentedExportsGate` | Simbol yang dideklarasikan dan ekspor sumber yang dipilih dicocokkan dengan bukti dokumentasi | Penyebutan simbol tidak membuktikan cakupan perilaku |
| `codeExamplesGate` | Blok kode tingkat atas yang kosong ditolak | Tidak mengompilasi atau mengeksekusi contoh |
| `mathKernelGate` | Integritas dependensi/referensi matematika, pemeriksaan siklus, dan diagnostik terjemahan usang | Bukan asisten pembuktian atau pemverifikasi teorema |
| Blok `typescript twoslash` | Analisis layanan bahasa TypeScript atas blok tersebut dengan pustaka standar yang dipaketkan | Tidak mengeksekusi contoh atau menyelesaikan dependensi workspace situs web ini |

`lumen check` menjalankan kumpulan gerbang bawaan dan gerbang kustom yang dikonfigurasi; `--gates` memilih sebagian di antaranya. `lumen build` melakukan pemeriksaan penguraian/rute, pemeriksaan tautan/anchor yang dikonfigurasi, dan gerbang kustom. Perintah ini tidak secara implisit menjalankan seluruh rangkaian `check`. Konfigurasikan tautan dan anchor yang rusak sebagai `throw` apabila publikasi harus berhenti saat terjadi kesalahan tersebut.

Repositori ini menambahkan pemeriksaan sumber, impor, rute, dan browser untuk memenuhi jaminannya sendiri. Skrip-skrip tersebut merupakan integrasi situs web, bukan kapabilitas yang secara otomatis diwarisi oleh proyek Lumen baru. Kegagalan harus menyebutkan buktinya: kesalahan penguraian, anchor yang tidak terselesaikan, impor tidak valid, kontrol yang tidak dapat diakses, atau prosa yang tidak akurat.

## Satu proyeksi publik, beberapa output {#one-public-projection-several-outputs}

Audiens default adalah anonim. `projectDocumentAst`, `projectCorpusDocument`, dan `projectCorpus` menerapkan aturan akses sebelum menurunkan output publik. Pohon yang diproyeksikan memasok konten untuk HTML, teks pencarian, cerminan Markdown, dan ekspor agen. Data navigasi dan tata letak publik harus menggunakan korpus terproyeksi yang sama.

Artefak statis tidak memiliki pemeriksaan identitas pada waktu permintaan. Siapa pun yang menerima build dengan hak akses khusus dapat membaca file-filenya, termasuk shard pencarian dan ekspor Markdown. Simpan artefak publik dan artefak dengan hak akses khusus dalam batas publikasi yang terpisah dan periksa semua format output. Menyembunyikan item navigasi bukanlah kebijakan akses.

Pagefind membuat indeks lokal selama proses build. Browser mengambil modul dan shard yang diterbitkan dari host situs; kueri biasa tidak memerlukan SaaS pencarian atau endpoint Titan. Log hosting Anda, island kustom, analitik, dan penyedia pencarian tambahan tetap merupakan keputusan privasi yang terpisah. Mulai Lumen 0.4.13, Pagefind mengindeks setiap dokumen di bawah lokal kanoniknya, dan hanya menggunakan nilai default yang dikonfigurasi untuk dokumen yang tidak memilikinya. Validasi indeks bahasa yang dihasilkan saat menerbitkan situs multibahasa.

Untuk manual yang dihosting di `/manual/`, arahkan `LumenSearchDialog` kustom ke `/manual/pagefind/pagefind.js`. Lumen 0.4.13 menyimpan rute secara relatif terhadap indeks dan menyerahkan resolusi awalan deployment kepada Pagefind. Entri `buildSearchIndex` publiknya menyertakan jalur situs lengkap dan mematuhi `trailingSlash`.

## HTML statis dan aktivasi React selektif {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` mengekspor `LumenShell`, primitif runtime island, komponen navigasi, dan komponen pencarian. Island berbagi konteks provider React milik shell. Pemicu `load`, `idle`, `visible`, atau `interaction` mengontrol waktu aktivasinya. Runtime mempertahankan pratinjau server hingga penggantinya di-commit; HTML sumber tetap tersedia saat kode yang ditangguhkan dimuat.

Manual ini menyediakan klien untuk seluruh situs bagi header, pencarian, dan contoh-contohnya. Untuk proyek yang menggunakan tata letak dan klien default, Lumen 0.4.13 memuat klien pada halaman yang berisi tab dokumen, diagram, atau widget. Manual yang satu-satunya kontrolnya adalah grup `:::tabs` mendapatkan navigasi keyboard, dan halaman Markdown biasa dalam build yang sama tidak memerlukan skrip klien. Semua panel tetap dapat dibaca sebelum aktivasi.

Island bukanlah sandbox keamanan. Kode komponen tepercayanya memiliki kapabilitas biasa seperti aplikasi klien Anda. Playground QuickJS yang terisolasi merupakan mekanisme eksekusi terpisah dengan batas yang berbeda. Jangan gunakan pemuatan tertunda pada island sebagai pembatasan akses.

Mermaid juga merupakan beban kerja browser yang terpisah: mesinnya mengubah sumber diagram menjadi SVG setelah aktivasi. Tanpa JavaScript, pembaca tetap melihat cadangan sumbernya. Penyorotan sintaks, analisis Twoslash yang diminta secara eksplisit, dan penataan huruf HTML KaTeX dapat berlangsung selama build. Operasi-operasi ini memiliki biaya yang berbeda dan tidak boleh digabungkan menjadi klaim bahwa setiap fitur bersifat statis.

### Merender korpus berukuran besar {#rendering-a-large-corpus}

Mulai Lumen 0.4.13, perender memproses empat dokumen sekaligus secara default. Atur
`renderConcurrency` di `lumen.config.ts` untuk memilih bilangan bulat positif yang
berbeda. Batas waktu 30 detik untuk sebuah halaman dimulai saat rendernya berjalan. Jika sebuah halaman
gagal, Lumen membatalkan render yang aktif dan mempertahankan generasi yang diterbitkan
sebelumnya. Rute dan entri manifes mengikuti urutan korpus meskipun halaman yang lebih akhir
selesai lebih dulu. Pada versi 0.4.15, perender melakukan yield di antara halaman sehingga pratinjau React yang tertunda dapat selesai dimuat selama build paralel.
[Perender statis](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## Format dan titik masuk runtime {#formats-and-runtime-entry-points}

| Kebutuhan | Titik masuk publik atau perintah | Batas integrasi |
| --- | --- | --- |
| Mengurai atau mentransformasi dokumen | `@omnitron-dev/lumen-ast` | Pohon bertipe dan transformasi output |
| Penyorotan atau diagram di browser | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Muat fitur browser spesifik; hindari impor luas yang berorientasi server |
| Proyek statis | `@omnitron-dev/lumen`, `lumen check/build/serve` | Konfigurasi build, korpus, tata letak, dan deployment |
| UI bersama dan island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Daftarkan komponen dan perilaku klien secara eksplisit |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline khusus Node; bagian kertas dan font yang dipilih |
| Akses agen lokal | `lumen mcp --stdio` | Proyeksi korpus lokal anonim; kontrak MCP khusus Node |
| Dokumen langsung terautentikasi | `@omnitron-dev/titan-lumen` | Aplikasi host, identitas Netron yang diterima, persistensi, dan kebijakan |

Ekspor PDF menggunakan kompiler Typst asli dengan font yang dibundel dan sumber di dalam memori. Proses ini tidak memiliki pencarian registri paket maupun font host. Ekspresi matematika yang tidak didukung atau glif yang hilang akan gagal; diagram mempertahankan kode sumbernya pada output ini. Ini adalah ekspor dokumen, bukan tangkapan layar tata letak React situs.

Titan-Lumen mengekspos `LumenService`, factory modulnya, pemfilteran akses, penyuntingan langsung berbasis revisi, dan `LumenMcpAdapter`. Peran berasal dari pemanggilan Netron yang diterima. Adaptor MCP HTTP mendelegasikan permintaan melalui handler Netron host yang sudah ada; adaptor ini tidak membangun tumpukan autentikasi atau listener lain. Pencarian file lokal berbeda dari pencarian Pagefind statis. Basis pengetahuan opsional yang dikonfigurasi menambahkan dependensi pengambilan tambahan. Pencarian server saat ini menerima opsi `locale` tetapi tidak menerapkannya ke sumber mana pun; jangan gunakan opsi tersebut sebagai filter bahasa yang ditegakkan. Memperbaiki hal ini memerlukan kontrak pemfilteran bersama yang berlaku sebelum pembatasan hasil, termasuk pengambilan dari basis pengetahuan.

## Mereproduksi penelusuran {#reproduce-the-walkthrough}

Pada repositori situs web ini, tugas Xec di `.xec/tasks/lumen-example.js` membangun korpus sementara berisi dua dokumen menggunakan ekspor paket publik. Tugas tersebut menjalankan parser, graf, gerbang tautan/jangkar, proyeksi audiens, serializer, dan builder Pagefind yang sebenarnya, lalu merekam hasilnya ke dalam `src/data/lumen-pipeline.json`.

Dari root repositori situs web setelah instalasi dependensi terkunci:

```bash
pnpm exec xec run check-lumen-example
```

Pemeriksaan ini membandingkan hasil yang terekam dengan SDK yang terinstal, termasuk tautan yang sengaja dirusak serta penghilangan catatan tim contoh dari keluaran publik. Perintah `pnpm build` standar sudah mencakup pemeriksaan ini. Gunakan `pnpm exec xec run update-lumen-example` untuk membuat ulang fixture guna ditinjau. Ini adalah pemeriksaan demonstrasi situs web, bukan perintah bawaan tambahan dari Lumen. Situs statis secara keseluruhan tetap memerlukan build dan verifikasi perambannya sendiri.

## Meninjau implementasi {#review-the-implementation}

Batasan sumber utama berada pada `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration`, dan `packages/titan-lumen/src`. Manifes paket menentukan entry point mana saja yang bersifat publik. Baca implementasi dan pengujian untuk perilaku yang Anda andalkan; nama tipe yang diekspor dan laporan audit historis tidak dengan sendirinya menetapkan perilaku tersebut.

## Lihat juga {#see-also}

- [Kasus penggunaan dan tanggung jawab deployment](./use-cases.md)
- [Perbandingan teknis](./comparison.md)
- [Demonstrasi yang berfungsi](./showcase.md)
- [Perintah penulisan dan ekspor](./authoring.md)
- [Implementasi situs web ini](./this-site.md)
