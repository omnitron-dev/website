---
id: "id/lumen/authoring"
slug: "/id/docs/lumen/authoring"
title: "Menulis Dokumen dengan Lumen"
description: "Tulis halaman Lumen yang dilengkapi tautan, tab, contoh yang dapat dijalankan, notasi matematika, dan diagram."
locale: "id"
canonicalId: "lumen/authoring"
canonicalSha256: "335686912b764c63"
---

# Menulis Dokumen dengan Lumen {#authoring-with-lumen}

Pastikan dokumen tetap bermanfaat sebagai HTML statis. Tambahkan island hanya di bagian yang interaksinya membantu pembaca memeriksa hasil.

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

Garis miring di awal menjadikan `slug` sebagai rute situs absolut. Slug relatif diselesaikan dari direktori dokumen. Berkas `index.md` menggunakan rute induknya. `id` memberi nama dokumen di dalam korpus dan bilah sisi; pengenal ini terpisah dari rute publik.

Gunakan ID tajuk eksplisit apabila halaman lain atau pembaca eksternal bergantung pada tautan tersebut. Tajuk otomatis yang berulang akan menerima akhiran angka yang unik. ID eksplisit yang duplikat merupakan kesalahan.

## Satu sumber, banyak pembaca {#one-source-multiple-readers}

:::note{title="Jaga agar kontrak tetap terlihat"}
Nyatakan kepemilikan, prasyarat, perilaku kegagalan, dan pembersihan tepat di sebelah contoh. Pencarian dan ekspor agen melihat pohon dokumen publik yang sama.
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

Buka **Diagram source** di bawah gambar untuk melihat input Mermaid-nya. Input tersebut sama dengan yang dirender oleh peramban.

Diagram Mermaid menggunakan mesin peramban yang sesungguhnya, termasuk tata letak ELK-nya. HTML statis mempertahankan sumber diagram yang tetap dapat dibaca. Klien mendaftarkan `MermaidDiagram` dan memuat mesinnya ketika island mulai terlihat; diagram yang tidak valid menampilkan pesan kesalahan sambil tetap mempertahankan sumbernya. Pembantu bersama tersedia dari `@omnitron-dev/lumen-ast/diagrams`. Pembantu ini memerlukan DOM peramban untuk merender SVG; ekspor PDF dan Markdown saat ini mempertahankan sumber diagram. Letakkan label yang mengandung tanda baca di dalam tanda kutip, misalnya `A["Infrastructure (Docker / bare-metal)"]`. Kode escape Mermaid menggunakan `#quot;` atau `#40;`, tanpa awalan `&` HTML. Pada layar sempit, gulir diagram secara horizontal atau buka sumbernya.

## Pohon berkas {#file-trees}

Gunakan blok pohon berkas bawaan untuk menampilkan tata letak direktori. Pertahankan nama berkas dalam kode sebaris dan deskripsi dalam Markdown biasa. Mulai Lumen 0.4.8, folder yang memiliki turunan menggunakan kontrol buka-tutup bawaan yang dapat diakses lewat papan ketik dan dimulai dalam keadaan terbuka.

:::filetree{title="my-service/"}
- `src/` — kode sumber aplikasi
  - `main.ts` — titik masuk
  - `modules/`
    - `users.module.ts` — modul fitur
- `package.json` — dependensi dan perintah
:::

Salin Markdown berikut untuk mereproduksi pohon tersebut:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok ini dirender sebagai HTML statis. Daftar bersarang, nama berkas, dan anotasi tetap dapat dibaca di hasil pencarian, ekspor Markdown, dan PDF; berkas bukan merupakan tautan palsu. Ini adalah direktif build Lumen. Prism ResearchEditor mempertahankannya sebagai sumber buram; pembaca ResearchDocument mandiri melaporkan direktif yang tidak dikenal alih-alih merender pohon berkas.

## Island React selektif {#selective-react-islands}

Widget PDX mendeklarasikan prop literal. Titik masuk klien situs mendaftarkan komponen React-nya dengan `LumenShell`; runtime portal bersama mengaktifkannya pada pemicu yang dideklarasikan.

```jsx
<ApiExplorer hydrate="load" />
```

[Penjelajah API](../reference/api-index.mdx) situs ini adalah island aktif yang didukung oleh inventaris ekspor publik hasil pembangkitan. Bagian dokumen lainnya tetap dirender di server dan dapat dibaca tanpa JavaScript.

Pemicu aktivasi yang didukung adalah `load`, `idle`, `visible`, dan `interaction`. Prop melintasi batas JSON yang ketat yang dipakai bersama oleh SSR dan peramban melalui `@omnitron-dev/lumen-ast/islands`. Nilai yang tidak didukung, siklus referensi, dan prop yang terlalu besar akan gagal secara eksplisit; nilai tersebut tidak dikonversi diam-diam menjadi nilai lain. Ekspresi dokumen sembarang bukanlah kode aplikasi. Impor dan daftarkan komponen aplikasi di titik masuk klien yang tepercaya.

## Kode sumber komponen {#component-source}

Gunakan `ComponentExample` dari `@omnitron-dev/lumen-ui/blocks` untuk menampilkan pratinjau React tepercaya tepat di samping modul yang mengimplementasikannya:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Persyaratan versi"}
`ComponentExample`, kontrol buka-tutup Source bawaan, dan kontrol Reset tersedia mulai Lumen 0.4.8. Isolasi kesalahan pratinjau, penyorotan sintaks progresif, dan titik masuk `@omnitron-dev/lumen-ast/highlight` memerlukan Lumen 0.4.9 atau lebih baru.
:::

Source menggunakan kontrol buka-tutup bawaan dan tetap dapat dibaca sebelum hidrasi. Reset memasang ulang pratinjau sambil membiarkan kode sumber tetap terbuka; kesalahan render di sisi klien tetap berada di dalam pratinjau sehingga Source dan Reset tetap tersedia. Kontrol salin mempertahankan teks asli, komentar, dan baris baru. [Katalog Prism](../frontend/prism/components.md) menggunakan bingkai yang sama.

`CodeBlock` menambahkan pewarnaan sintaks mode terang dan gelap ketika kode sumbernya terlihat. Komponen ini menggunakan titik masuk `@omnitron-dev/lumen-ast/highlight` yang aman untuk peramban, yang mengekspor `highlightCode` beserta tipe token literal serta memuat tata bahasa yang diminta sesuai kebutuhan. Kompiler TypeScript dan Twoslash tetap berada di luar bundel klien. Bahasa yang tidak dikenal tetap berupa teks biasa; pengunduhan tata bahasa yang gagal menampilkan status di samping kode sumber lengkap.

Mulai versi 0.4.12, pewarnaan sintaks tidak bergantung pada beban mesin. Tokenisasi menggunakan anggaran input deterministik: hingga 2.500 baris (400 baris pertama untuk blok yang lebih besar), 2.048 karakter per baris, dan total 131.072 karakter. Proses ini berhenti sebelum baris pertama yang melebihi anggaran dan membiarkan baris tersebut beserta seluruh kode sumber berikutnya sebagai teks biasa. Penyalinan selalu mempertahankan kode sumber asli lengkap beserta akhiran barisnya.

## Memeriksa tipe yang disimpulkan {#inspect-inferred-types}

Blok kode `typescript twoslash` meminta analisis dari layanan bahasa TypeScript yang sebenarnya. Tanda sisipan menunjuk ke simbol pada baris sebelumnya:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Anotasi di atas dihasilkan saat build situs ini. Anotasi tersebut bukan label tipe yang ditulis tangan. Analisis menggunakan pustaka standar bawaan kompiler di dalam berkas virtual mandiri; proses ini tidak mengeksekusi kode ataupun mengimpor dependensi ruang kerja situs web ini.

## Dokumen matematika {#mathematical-documents}

Notasi matematika sebaris seperti $E = mc^2$ dan persamaan tampilan menggunakan KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Titik masuk klien situs ini mengimpor `@omnitron-dev/prism/components/research/styles.css`, sehingga Vite menerbitkan lembar gaya matematika bersama dan font-nya bersama aset lokal lainnya. Tidak diperlukan CDN font.

Untuk sebuah makalah, tetapkan `pdf.paperSections` ke ID dokumen atau jalur sumber yang Anda inginkan, lalu jalankan:

```bash
lumen pdf --outDir papers
```

Perintah tersebut menulis satu PDF per dokumen publik yang dipilih menggunakan kompiler Typst luring. Direktori keluaran wajib diisi; pilihan publik yang kosong atau entri `pdf.paperSections` yang tidak dikenal akan gagal sebelum kompilasi. ID dokumen menentukan nama berkas PDF di dalam direktori tersebut; jalur absolut dan penelusuran direktori induk ditolak. Perintah matematika yang tidak didukung gagal secara eksplisit. `katexMacros` HTML tidak mendefinisikan makro PDF; blok diagram mempertahankan sumbernya pada keluaran PDF.

Gunakan `lumen types --outDir generated` untuk mengekspor union TypeScript dari ID dokumen publik, rute, dan ID objek matematika. Korpus yang sengaja dikosongkan menghasilkan union `never`. Kedua perintah ekspor menolak kesalahan penguraian dan mengganti seluruh hasil pembangkitan sebelumnya melalui penerbit terverifikasi Lumen. Kompilasi yang gagal mempertahankan keluaran sebelumnya. Gunakan direktori khusus untuk setiap ekspor, terpisah dari keluaran situs statis beserta direktori induk maupun turunannya.

Direktori sumber yang dikonfigurasi (secara bawaan `docs`) harus ada. Direktori tersebut boleh kosong, termasuk pada situs yang hanya memiliki konten di `pagesDir`; direktori halaman yang dikonfigurasi secara eksplisit juga harus ada. Direktori yang tidak ada dianggap sebagai kesalahan, bukan korpus kosong.

## Menjalankan contoh terisolasi {#run-an-isolated-example}

Cuplikan JavaScript ini berjalan di dalam worker peramban khusus dengan runtime QuickJS tanpa kapabilitas eksternal. Runtime ini tidak memiliki akses jaringan, DOM, sistem berkas, maupun kredensial host. Mengubah cuplikan ini hanya mengubah contoh lokal ini; cuplikan tidak memanggil layanan Omnitron apa pun.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Editor di atas dimulai dengan nilai `code` literal dari widget PDX berikut:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Jalankan ekspresi awal untuk menghasilkan `[2, 4, 6]`. Ubah pengalinya lalu jalankan lagi. Setel ulang ekspresi dengan memuat ulang halaman. Batas waktu habis atau ekspresi yang tidak valid muncul di area hasil; eksekusi berikutnya dimulai sebagai eksekusi baru yang bersih.

## Membaca konten lebar {#reading-wide-content}

Kode, tabel, diagram, dan daftar simbol API mempertahankan pengguliran bawaan masing-masing. Bilah gulir internal tetap tipis dan muncul saat kursor melayang atau saat menerima fokus papan ketik tanpa mengubah tata letak. Mode sentuh dan kontras tinggi mempertahankan visibilitas bawaan. Gunakan tombol Tab untuk mencapai blok kode, tabel, atau diagram, lalu tombol panah untuk menggulir; pohon berkas menggunakan kontrol buka-tutup yang sudah ada. HTML statis tetap dapat digunakan tanpa JavaScript di sisi klien.

Di dalam tabel Markdown, baris tanda hubung menandai tajuk kolom. Tambahkan titik dua di akhir untuk meratakan kolom numerik ke kanan, atau titik dua di kedua ujung untuk menengahkan teks. Panduan ini membawa perbaikan perender Lumen yang mempertahankan pilihan perataan tersebut di HTML dan PDF. Salinan cermin Markdown-nya mempertahankan perataan aslinya. Anda dapat memeriksa tabelnya di [daftar paket](../reference/packages.md).

## Memverifikasi hasil {#verify-the-result}

Jalankan `lumen check` selama menulis, lalu lakukan build dan periksa keluaran sebenarnya. Fakta bahwa pengurai menerima sebuah widget bukan bukti bahwa komponen terdaftarnya berhasil dimuat; uji komponen tersebut di pratinjau produksi. Periksa fokus papan ketik, viewport sempit, dan kedua tema warna.

## Titik masuk AST dan UI terprogram {#programmatic-ast-and-ui}

Alat build kustom, editor, dan island interaktif dapat menggunakan kompiler AST dasar dan primitif UI secara langsung tanpa perlu memanggil CLI:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` memetakan rentang UTF-16 setengah terbuka berbasis nol (`LumenTextRange`) di kedua arah (`'text'` → `'source'` atau `'source'` → `'text'`), hanya mengizinkan normalisasi akhiran baris CRLF/CR → LF, serta mengembalikan `{ kind: 'unavailable', reason }` kapan pun posisi tidak tersedia, teks telah ditransformasikan, batas tidak valid, atau batas tersebut membelah pasangan CRLF/surrogate.

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Lihat juga {#see-also}

- [Arsitektur dan batas verifikasi](./architecture.md)
- [Etalase contoh kerja](./showcase.md)
- [Kasus penggunaan](./use-cases.md)
- [Build situs ini](./this-site.md)
