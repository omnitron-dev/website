---
id: "id/lumen/authoring"
slug: "/id/docs/lumen/authoring"
title: "Menulis dengan Lumen"
description: "Tulis halaman Lumen dengan tautan, tab, contoh yang dapat dijalankan, matematika, dan diagram."
locale: "id"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Menulis dengan Lumen {#authoring-with-lumen}

Pastikan dokumen tetap bermanfaat sebagai HTML statis. Tambahkan island ketika interaksi membantu pembaca memeriksa hasil.

## Rute dan heading yang stabil {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Garis miring di awal menjadikan `slug` sebagai rute situs absolut. Slug relatif diselesaikan dari direktori dokumen. File `index.md` menggunakan rute induknya. `id` menamai dokumen di dalam korpus dan sidebar; ini terpisah dari rute publik.

Gunakan ID heading eksplisit saat halaman lain atau pembaca eksternal bergantung pada suatu tautan. Heading otomatis yang berulang menerima akhiran numerik unik. ID eksplisit yang duplikat akan dianggap error.

### Skema frontmatter dan proyeksi akses {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, dengan batas keras
`MAX_DOCUMENT_BYTES` = `10 MiB` dan `MAX_FRONTMATTER_BYTES` = `64 KiB`)
memvalidasi `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url`, dan `locale`.

Proyeksi akses menggunakan `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) dan `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), serta gagal secara tertutup (fail closed)
dengan `FRONTMATTER_INVALID_ACCESS` pada nilai yang tidak dikenali. Anda juga dapat membatasi
heading atau blok individual dengan atribut `access` / `data-access` —
membatasi suatu heading akan menghapus seluruh bagian tersebut beserta subbagian bersarangnya sebelum
ekspor HTML, pencarian, atau Markdown.

## Satu sumber, banyak pembaca {#one-source-multiple-readers}

Lumen mendukung enam jenis admonisi bawaan (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) menggunakan sintaks `:::<kind>{title="..."}`:

:::note{title="Pastikan kontrak tetap terlihat"}
Kepemilikan state, prasyarat, perilaku kegagalan, dan pembersihan berada di samping contoh. Ekspor pencarian dan agen melihat pohon dokumen publik yang sama.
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

Buka **Diagram source** di bawah gambar untuk melihat input Mermaid-nya. Input ini sama dengan yang dirender oleh browser.

Diagram Mermaid menggunakan engine browser yang sebenarnya, termasuk tata letak ELK-nya. HTML
statis mempertahankan sumber diagram yang dapat dibaca. Klien mendaftarkan `MermaidDiagram` dan
memuat engine tersebut saat island terlihat; diagram yang tidak valid menampilkan pesan error
dan mempertahankan sumbernya. Helper bersama tersedia dari
`@omnitron-dev/lumen-ast/diagrams`. Helper ini memerlukan DOM browser untuk rendering SVG;
ekspor PDF dan Markdown saat ini mempertahankan sumber diagram. Letakkan label yang mengandung tanda baca di dalam tanda kutip, misalnya `A["Infrastructure (Docker / bare-metal)"]`. Kode escape Mermaid menggunakan `#quot;` atau `#40;`, tanpa awalan HTML `&`. Pada layar sempit, gulir diagram secara horizontal atau buka sumbernya.

## Pohon file {#file-trees}

Gunakan blok pohon file bawaan untuk tata letak direktori. Pertahankan nama file dalam kode
sebaris dan deskripsi dalam Markdown biasa. Mulai Lumen 0.4.8, folder yang memiliki
turunan menggunakan kontrol disclosure bawaan yang dapat diakses dengan keyboard dan dimulai dalam keadaan terbuka.

:::filetree{title="my-service/"}
- `src/` — sumber aplikasi
  - `main.ts` — titik masuk
  - `modules/`
    - `users.module.ts` — modul fitur
- `package.json` — dependensi dan perintah
:::

Salin Markdown ini untuk mereproduksi pohon tersebut:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok ini dirender sebagai HTML statis. Daftar bersarang, nama file, dan anotasi tetap
dapat dibaca dalam pencarian, ekspor Markdown, dan PDF; file bukanlah tautan palsu.
Ini adalah direktif build Lumen. Prism ResearchEditor mempertahankannya sebagai sumber
opak; pembaca ResearchDocument mandiri melaporkan direktif yang tidak dikenal
alih-alih merender pohon file.

## Island React selektif {#selective-react-islands}

Widget PDX mendeklarasikan prop literal. Titik masuk klien situs mendaftarkan komponen React-nya ke `LumenShell`; runtime portal bersama mengaktifkannya pada pemicu yang dideklarasikan.

```jsx
<ApiExplorer hydrate="load" />
```

[Penjelajah API](../reference/api-index.mdx) situs ini adalah island yang berfungsi dan didukung oleh inventaris ekspor publik yang dihasilkan secara otomatis. Bagian dokumen lainnya tetap dirender di server dan dapat dibaca tanpa JavaScript.

Pemicu aktivasi yang didukung adalah `load`, `idle`, `visible`, `interaction`, dan
pemicu event DOM kustom (`on<event>`, misalnya `onopen-inspector`, yang didukung oleh
`setupEventTrigger`).
Prop melintasi batas JSON yang ketat yang digunakan bersama oleh SSR dan browser melalui
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, maks
`64` tingkat bersarang). Nilai yang tidak didukung, siklus, dan prop yang terlalu besar
akan gagal secara eksplisit; nilai tersebut tidak dikonversi secara diam-diam menjadi nilai lain. Ekspresi dokumen sembarang bukanlah kode aplikasi. Impor dan daftarkan komponen aplikasi di titik masuk klien tepercaya.

## Sumber komponen {#component-source}

Gunakan `ComponentExample` dari `@omnitron-dev/lumen-ui/blocks` untuk menempatkan pratinjau React tepercaya di samping modul persis yang mengimplementasikannya:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Persyaratan versi"}
`ComponentExample`, kontrol disclosure Source bawaannya, dan kontrol Reset tersedia mulai Lumen 0.4.8. Isolasi error pratinjau, penyorotan sintaks progresif, dan titik masuk `@omnitron-dev/lumen-ast/highlight` memerlukan Lumen 0.4.9 atau yang lebih baru.
:::

Source menggunakan kontrol disclosure bawaan dan tetap dapat dibaca sebelum hidrasi. Reset me-mount ulang pratinjau sambil menjaga sumber tetap terbuka; error render klien tetap berada di dalam pratinjau sehingga Source dan Reset tetap tersedia. Kontrol salin mempertahankan teks asli, komentar, dan baris baru. [Katalog Prism](../frontend/prism/components.md) menggunakan bingkai yang sama ini.

`CodeBlock` menambahkan warna sintaks terang dan gelap saat sumbernya terlihat. Komponen ini menggunakan titik masuk `@omnitron-dev/lumen-ast/highlight` yang aman untuk browser, yang mengekspor `highlightCode(code, language?, { signal? })` dan tipe token literal serta memuat grammar bahasa yang diminta sesuai kebutuhan. Meneruskan `AbortSignal` akan berbagi unduhan grammar di seluruh pemanggil sekaligus melewati tokenisasi saat navigasi atau perubahan prop menggantikan blok tersebut (`CodeBlock` meneruskan sinyal cakupan efek secara otomatis). Kompiler TypeScript dan Twoslash tetap berada di luar bundel klien. Bahasa yang tidak dikenal tetap berupa teks biasa; unduhan grammar yang gagal menampilkan status di samping sumber lengkap.

Mulai versi 0.4.12, warna sintaks tidak bergantung pada beban mesin. Tokenisasi menggunakan anggaran input deterministik: hingga 2.500 baris (400 baris pertama untuk blok yang lebih besar), 2.048 karakter per baris, dan total 131.072 karakter. Proses berhenti sebelum baris pertama yang melebihi anggaran dan mempertahankan baris tersebut beserta seluruh sumber berikutnya sebagai satu simpul teks biasa dengan mempertahankan unit kode UTF-16 dan akhiran baris `\n`/`\r\n`/`\r` secara persis. Penyalinan selalu mempertahankan seluruh sumber asli dan akhiran barisnya. Pengontrol kontrol salin `LumenShell` (`DocumentCode`) melacak kepemilikan host secara inkremental dalam `WeakMap` (penghapusan DOM yang tidak terkait tidak memindai ulang blok kode), menyembunyikan kontrol salin di dalam area `contenteditable="true"` dan memulihkannya saat mode dapat diedit berakhir, serta memperbarui target salinan dengan bersih saat `<pre>` diganti atau dipindahkan ke dalam `.lumen-doc`.

Blok kode juga mendukung komentar baris ajaib (`parseCodeDirectives` di
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (diff ditambahkan),
`[!code --]` (diff dihapus), dan `[!code focus]` di dalam komentar `//`, `#`, atau `/* */`.

## Memeriksa tipe yang disimpulkan {#inspect-inferred-types}

Blok kode `typescript twoslash` meminta analisis dari layanan bahasa TypeScript yang sebenarnya. Tanda caret menunjuk ke simbol pada baris sebelumnya:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Anotasi di atas dihasilkan selama proses build situs ini. Ini bukan label tipe yang ditulis secara manual. Analisis menggunakan pustaka standar bawaan kompiler dalam file virtual mandiri; proses ini tidak mengeksekusi kode atau mengimpor dependensi workspace situs web ini.

## Dokumen matematika {#mathematical-documents}

Matematika sebaris seperti $E = mc^2$ dan persamaan tampilan menggunakan KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Titik masuk klien situs ini mengimpor `@omnitron-dev/prism/components/research/styles.css`, sehingga Vite menerbitkan stylesheet matematika bersama dan font-nya bersama aset lokal lainnya. Tidak diperlukan CDN font.

### Lingkungan matematika formal dan referensi silang pintar {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` mendukung sepuluh jenis lingkungan matematika formal
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) dengan
atribut `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for`, dan `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor`, dan `QED_SYMBOL` menggerakkan penomoran otomatis dan penautan
bukti antar dokumen.

**Referensi silang pintar** sebaris (`@<domain>:<target>`, seperti
`@thm:spectral-decomp` atau `@api:CorpusGraph#resolveAnchor`) diurai oleh
`parseSmartRef` dan `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) serta diselesaikan
terhadap grafik korpus.

Untuk sebuah makalah, atur `pdf.paperSections` ke ID dokumen atau jalur sumber yang Anda inginkan, lalu jalankan:

```bash
lumen pdf --outDir papers
```

Perintah ini menulis satu PDF per dokumen publik yang dipilih menggunakan kompiler Typst luring (`compileTypst(ast, options)` dari `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` mengonfigurasi `paperSize` (bawaan `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` kustom (hingga `16` file / `32 MiB`), `timeoutMs` (bawaan `30_000`, maks `120_000`), dan `signal`. Font luring bawaan adalah `NewCM10-*`, `NewCMMath-Regular.otf`, dan `DejaVuSansMono.ttf`; batas keras membatasi sumber Typst pada `2 MiB`, PDF yang dihasilkan pada `64 MiB`, persamaan individual pada `32 KiB`, dan konkurensi pada `4` worker. Direktori keluaran wajib diisi; pilihan publik yang kosong atau entri `pdf.paperSections` yang tidak dikenal akan gagal sebelum kompilasi. ID dokumen menentukan nama file PDF di dalam direktori tersebut; jalur absolut dan traversal ditolak. Perintah matematika yang tidak didukung gagal secara eksplisit. `katexMacros` HTML tidak mendefinisikan makro PDF; blok diagram mempertahankan sumbernya dalam keluaran PDF.

Gunakan `lumen types --outDir generated` untuk mengekspor union TypeScript dari ID dokumen publik, rute, dan ID objek matematika. Korpus yang sengaja dikosongkan menghasilkan union `never`. Kedua perintah ekspor tersebut menolak error penguraian dan mengganti seluruh hasil generasi sebelumnya melalui penerbit terverifikasi Lumen. Kompilasi yang gagal mempertahankan keluaran sebelumnya. Gunakan direktori khusus untuk setiap ekspor, terpisah dari keluaran situs statis beserta direktori induk maupun turunannya.

Direktori sumber yang dikonfigurasi (secara bawaan `docs`) harus ada. Direktori tersebut boleh kosong, termasuk situs yang hanya memiliki konten di `pagesDir`; direktori halaman yang dikonfigurasi secara eksplisit juga harus ada. Direktori yang tidak ditemukan dianggap sebagai error, bukan korpus kosong.

## Jalankan contoh terisolasi {#run-an-isolated-example}

Cuplikan JavaScript ini berjalan di dalam worker browser khusus dengan runtime QuickJS
tanpa kapabilitas. Runtime ini tidak memiliki akses jaringan, DOM, sistem file, atau kredensial host. Mengedit
cuplikan ini hanya mengubah contoh lokal ini; hal ini tidak memanggil layanan Omnitron apa pun.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Editor di atas dimulai dengan nilai `code` literal dari widget PDX ini:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Jalankan ekspresi awal untuk menghasilkan `[2, 4, 6]`. Ubah pengalinya dan jalankan lagi. Setel ulang ekspresi dengan memuat ulang halaman. Batas waktu terlampaui (timeout) atau ekspresi yang tidak valid akan muncul di area hasil; eksekusi berikutnya memulai eksekusi baru.

Aplikasi yang menyematkan playground interaktifnya sendiri dapat menggunakan `NetronPlayground`
dan `executeSandboxedCode` dari `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Membaca konten lebar {#reading-wide-content}

Kode, tabel, diagram, dan daftar simbol API tetap menggunakan pengguliran bawaannya masing-masing. Bilah gulir internal tetap tipis dan muncul saat diarahkan kursor atau mendapat fokus keyboard tanpa mengubah tata letak. Mode sentuh dan kontras tinggi mempertahankan visibilitas bawaannya. Gunakan Tab untuk menjangkau blok kode, tabel, atau diagram, lalu tombol panah untuk menggulir; pohon berkas menggunakan kontrol pembuka/penutupnya yang sudah ada. HTML statis tetap dapat digunakan tanpa JavaScript klien.

Dalam tabel Markdown, baris tanda hubung menandai header kolom. Tambahkan titik dua di akhir untuk meratakan kanan kolom numerik, atau titik dua di kedua ujungnya untuk meratakannya di tengah. Manual ini memuat perbaikan perender Lumen yang mempertahankan pilihan perataan tersebut di HTML dan PDF. Salinan Markdown-nya mempertahankan perataan asli. Anda dapat memeriksa tabelnya di [daftar paket](../reference/packages.md).

## Memverifikasi hasil {#verify-the-result}

Jalankan `lumen check` saat menulis, lalu build dan periksa keluaran aktualnya. Parser yang menerima suatu widget bukanlah bukti bahwa komponen terdaftarnya berhasil dimuat; ujilah dalam pratinjau produksi. Periksa fokus keyboard, viewport sempit, serta kedua tema warna.

## Titik masuk AST dan UI terprogram {#programmatic-ast-and-ui}

Alat build kustom, editor, dan island interaktif dapat langsung menggunakan kompiler AST dan primitif UI di baliknya tanpa harus memanggil CLI secara eksternal:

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

`projectTextRange(input, leaf, rendered, space, range)` memetakan rentang UTF-16 setengah-terbuka berbasis nol (`LumenTextRange`) di kedua arah (`'text'` → `'source'` atau `'source'` → `'text'`), hanya mengizinkan normalisasi akhiran baris CRLF/CR → LF dan mengembalikan `{ kind: 'unavailable', reason }` setiap kali posisi hilang, teks telah ditransformasikan, batas tidak valid, atau batas membelah pasangan CRLF/surrogate.

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Lihat juga {#see-also}

- [Arsitektur dan batasan verifikasi](./architecture.md)
- [Etalase fungsional](./showcase.md)
- [Kasus penggunaan](./use-cases.md)
- [Build situs ini](./this-site.md)
