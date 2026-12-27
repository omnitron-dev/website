---
id: "id/lumen/authoring"
slug: "/id/docs/lumen/authoring"
title: "Menulis dengan Lumen"
description: "Tulis halaman Lumen dengan tautan, tab, contoh yang dapat dijalankan, matematika, dan diagram."
locale: "id"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# Menulis dengan Lumen {#authoring-with-lumen}

Pastikan dokumen tetap berguna sebagai HTML statis. Tambahkan island ketika interaksi membantu pembaca memeriksa hasil.

## Rute dan tajuk yang stabil {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Garis miring di awal menjadikan `slug` sebagai rute situs absolut. Slug relatif diselesaikan dari direktori dokumen. Berkas `index.md` menggunakan rute induknya. `id` menamai dokumen di dalam korpus dan bilah sisi; nilainya terpisah dari rute publik.

Gunakan ID tajuk eksplisit ketika halaman lain atau pembaca eksternal bergantung pada suatu tautan. Tajuk otomatis yang berulang menerima akhiran angka yang unik. ID eksplisit yang duplikat dianggap sebagai galat.

## Satu sumber, banyak pembaca {#one-source-multiple-readers}

:::note{title="Pertahankan visibilitas kontrak"}
Nyatakan kepemilikan, prasyarat, perilaku kegagalan, dan pembersihan di sebelah contoh. Pencarian dan ekspor agen melihat pohon dokumen publik yang sama.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Buka **Sumber diagram** di bawah gambar untuk melihat input Mermaid-nya. Itu adalah input yang sama dengan yang dirender oleh peramban.

Diagram Mermaid menggunakan mesin peramban yang sebenarnya, termasuk tata letak ELK-nya. HTML
statis mempertahankan sumber diagram yang dapat dibaca. Klien mendaftarkan `MermaidDiagram` dan
memuat mesinnya ketika island mulai terlihat; diagram yang tidak valid menampilkan galat
dan mempertahankan sumbernya. Helper bersama tersedia dari
`@omnitron-dev/lumen-ast/diagrams`. Helper ini memerlukan DOM peramban untuk rendering SVG;
ekspor PDF dan Markdown saat ini mempertahankan sumber diagram. Letakkan label yang mengandung tanda baca di dalam tanda kutip, misalnya `A["Infrastructure (Docker / bare-metal)"]`. Kode escape Mermaid menggunakan `#quot;` atau `#40;`, tanpa awalan `&` HTML. Pada layar sempit, gulir diagram secara horizontal atau buka sumbernya.

## Pohon berkas {#file-trees}

Gunakan blok pohon berkas bawaan untuk tata letak direktori. Simpan nama berkas dalam kode
sebaris dan deskripsi dalam Markdown biasa. Mulai Lumen 0.4.8, folder yang memiliki
isi menggunakan kontrol buka-tutup bawaan yang dapat diakses lewat papan ketik dan ditampilkan terbuka secara bawaan.

:::filetree{title="my-service/"}
- `src/` — sumber aplikasi
  - `main.ts` — titik masuk
  - `modules/`
    - `users.module.ts` — modul fitur
- `package.json` — dependensi dan perintah
:::

Salin Markdown ini untuk mereproduksi pohon berkas tersebut:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok ini dirender sebagai HTML statis. Daftar bersarang, nama berkas, dan anotasi tetap
dapat dibaca dalam pencarian, ekspor Markdown, dan PDF; berkas bukan merupakan tautan semu.
Ini adalah direktif build Lumen. Prism ResearchEditor mempertahankannya sebagai sumber
buram; pembaca ResearchDocument mandiri melaporkan direktif yang tidak dikenal
alih-alih merender pohon berkas.

## React island selektif {#selective-react-islands}

Widget PDX mendeklarasikan prop literal. Titik masuk klien situs mendaftarkan komponen React-nya dengan `LumenShell`; runtime portal bersama mengaktifkannya pada pemicu yang dideklarasikan.

```jsx
<ApiExplorer hydrate="load" />
```

[Penjelajah API](../reference/api-index.mdx) situs ini adalah island yang berfungsi dan didukung oleh inventaris ekspor publik yang dihasilkan secara otomatis. Bagian dokumen lainnya tetap dirender di sisi server dan dapat dibaca tanpa JavaScript.

Pemicu aktivasi yang didukung adalah `load`, `idle`, `visible`, dan `interaction`.
Prop melintasi batas JSON ketat yang dibagikan antara SSR dan peramban melalui
`@omnitron-dev/lumen-ast/islands`. Nilai yang tidak didukung, siklus, dan prop yang terlalu besar
akan gagal secara eksplisit; semuanya tidak dikonversi secara diam-diam menjadi nilai lain. Ekspresi dokumen sembarang bukanlah kode aplikasi. Impor dan daftarkan komponen aplikasi di titik masuk klien yang tepercaya.

## Sumber komponen {#component-source}

Gunakan `ComponentExample` dari `@omnitron-dev/lumen-ui/blocks` untuk menjaga pratinjau React yang tepercaya tetap berada di samping modul persis yang mengimplementasikannya:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Persyaratan versi"}
`ComponentExample`, panel Source bawaan, dan kontrol Reset tersedia mulai Lumen 0.4.8. Isolasi galat pratinjau, penyorotan sintaksis progresif, dan titik masuk `@omnitron-dev/lumen-ast/highlight` memerlukan Lumen 0.4.9 atau yang lebih baru.
:::

Source menggunakan kontrol buka-tutup bawaan dan tetap dapat dibaca sebelum hidrasi. Reset memasang ulang pratinjau sambil tetap membiarkan sumber terbuka; galat render klien tetap terisolasi di dalam pratinjau sehingga Source dan Reset tetap tersedia. Kontrol salin mempertahankan teks asli, komentar, dan baris baru. [Katalog Prism](../frontend/prism/components.md) menggunakan bingkai yang sama ini.

`CodeBlock` menambahkan warna sintaksis terang dan gelap ketika sumbernya mulai terlihat. Komponen ini menggunakan titik masuk `@omnitron-dev/lumen-ast/highlight` yang aman untuk peramban, yang mengekspor `highlightCode` dan tipe token literal serta memuat tata bahasa pemrograman yang diminta sesuai kebutuhan. Kompilator TypeScript dan Twoslash tetap berada di luar bundel klien. Bahasa yang tidak dikenal tetap berupa teks biasa; unduhan tata bahasa yang gagal akan menampilkan status di samping sumber yang lengkap.

Mulai versi 0.4.12, warna sintaksis tidak bergantung pada beban mesin. Tokenisasi menggunakan anggaran input yang deterministik: hingga 2.500 baris (400 baris pertama untuk blok yang lebih besar), 2.048 karakter per baris, dan total 131.072 karakter. Proses ini berhenti sebelum baris pertama yang melebihi anggaran dan mempertahankan baris tersebut beserta seluruh sumber berikutnya sebagai teks biasa. Penyalinan selalu mempertahankan sumber asli lengkap beserta akhiran barisnya.

## Memeriksa tipe yang disimpulkan {#inspect-inferred-types}

Blok kode `typescript twoslash` meminta analisis dari layanan bahasa TypeScript yang sebenarnya. Tanda sisipan menunjuk ke simbol pada baris sebelumnya:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Anotasi di atas dihasilkan selama proses build situs ini. Itu bukan label tipe yang ditulis tangan. Analisis menggunakan pustaka standar bawaan kompilator dalam sebuah berkas virtual mandiri; proses ini tidak mengeksekusi kode ataupun mengimpor dependensi workspace situs web ini.

## Dokumen matematika {#mathematical-documents}

Matematika sebaris seperti $E = mc^2$ dan persamaan tampilan menggunakan KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Titik masuk klien situs ini mengimpor `@omnitron-dev/prism/components/research/styles.css`, sehingga Vite menerbitkan lembar gaya matematika bersama dan font-nya bersama aset lokal lainnya. Tidak diperlukan CDN font.

Untuk makalah, atur `pdf.paperSections` ke ID dokumen atau jalur sumber yang Anda inginkan, lalu jalankan:

```bash
lumen pdf --outDir papers
```

Perintah tersebut menulis satu PDF per dokumen publik yang dipilih menggunakan kompilator Typst luring. Direktori keluaran wajib ditentukan; pilihan publik yang kosong atau entri `pdf.paperSections` yang tidak dikenal akan gagal sebelum kompilasi. ID dokumen menentukan nama berkas PDF di dalam direktori tersebut; jalur absolut dan penelusuran direktori ditolak. Perintah matematika yang tidak didukung gagal secara eksplisit. `katexMacros` HTML tidak mendefinisikan makro PDF; blok diagram mempertahankan sumbernya dalam keluaran PDF.

Gunakan `lumen types --outDir generated` untuk mengekspor union TypeScript dari ID dokumen publik, rute, dan ID objek matematika. Korpus yang sengaja dikosongkan menghasilkan union `never`. Kedua perintah ekspor menolak galat penguraian dan menggantikan seluruh hasil generasi sebelumnya secara lengkap melalui penerbit terverifikasi Lumen. Kompilasi yang gagal mempertahankan keluaran sebelumnya. Gunakan direktori khusus untuk setiap ekspor, terpisah dari keluaran situs statis serta direktori induk maupun turunannya.

Direktori sumber yang dikonfigurasi (`docs` secara bawaan) harus ada. Direktori ini boleh kosong, termasuk pada situs yang hanya memiliki konten di `pagesDir`; direktori halaman yang dikonfigurasi secara eksplisit juga harus ada. Direktori yang tidak ditemukan dianggap sebagai galat, bukan korpus kosong.

## Menjalankan contoh terisolasi {#run-an-isolated-example}

Potongan kode JavaScript ini berjalan di dalam worker peramban khusus dengan runtime QuickJS
tanpa kapabilitas. Runtime ini tidak memiliki akses jaringan, DOM, sistem berkas, atau kredensial host. Mengedit
potongan kode ini hanya mengubah contoh lokal ini; tidak memanggil layanan Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Editor di atas dimulai dengan nilai `code` literal dari widget PDX ini:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Jalankan ekspresi awal untuk menghasilkan `[2, 4, 6]`. Ubah pengalinya dan jalankan lagi. Setel ulang ekspresi dengan memuat ulang halaman. Batas waktu habis atau ekspresi yang tidak valid muncul di area hasil; eksekusi berikutnya dimulai dari keadaan baru.

## Membaca konten lebar {#reading-wide-content}

Kode, tabel, diagram, dan daftar simbol API mempertahankan pengguliran bawaannya masing-masing.
Bilah gulir internal tetap tipis dan muncul saat diarahkan kursor atau diberi fokus papan ketik tanpa
mengubah tata letak. Mode sentuh dan kontras tinggi mempertahankan visibilitas bawaan.
Gunakan Tab untuk menjangkau blok kode, tabel, atau diagram, lalu tombol panah untuk menggulir; pohon
berkas menggunakan kontrol buka-tutup yang sudah ada. HTML statis tetap dapat digunakan
tanpa JavaScript klien.

Dalam tabel Markdown, baris tanda hubung menandai tajuk kolom. Tambahkan titik dua di akhir untuk meratakan kanan kolom numerik, atau titik dua di kedua ujung untuk meratakannya di tengah. Panduan ini memuat perbaikan perender Lumen yang mempertahankan pilihan tersebut di HTML dan PDF. Cerminan Markdown-nya mempertahankan perataan asli. Anda dapat memeriksa tabelnya di [daftar paket](../reference/packages.md).

## Verifikasi hasil {#verify-the-result}

Jalankan `lumen check` saat menulis, lalu build dan periksa keluaran aktualnya. Pengurai yang menerima suatu widget bukanlah bukti bahwa komponen terdaftarnya berhasil dimuat; ujilah dalam pratinjau produksi. Periksa fokus papan ketik, viewport sempit, dan kedua tema warna.

## Titik masuk AST dan UI terprogram {#programmatic-ast-and-ui}

Alat build kustom, editor, dan island interaktif dapat menggunakan kompilator AST serta
primitif UI yang mendasarinya secara langsung tanpa memanggil CLI melalui shell:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Lihat juga {#see-also}

- [Arsitektur dan batas verifikasi](./architecture.md)
- [Etalase kerja](./showcase.md)
- [Kasus penggunaan](./use-cases.md)
- [Build situs ini](./this-site.md)
