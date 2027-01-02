---
id: "id/lumen/overview"
slug: "/id/docs/lumen/overview"
title: "Ikhtisar Lumen"
description: "Bangun situs dokumentasi statis dengan Lumen dan pilih paket yang dibutuhkan publikasi Anda."
locale: "id"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen adalah compiler dokumen dan sistem penerbitan milik Omnitron. Sistem ini mengubah korpus dokumen Markdown dan PDX menjadi HTML statis, indeks pencarian lokal, salinan Markdown (mirror), dan ekspor yang dapat dibaca agen. Pohon dokumen bertipe (typed document tree) dan graf korpus menghubungkan keluaran tersebut ke rute, heading, referensi, serta metadata akses.

Gunakan Lumen untuk situs dokumentasi produk, basis pengetahuan rekayasa (engineering knowledge base), atau publikasi teknis yang membutuhkan halaman yang mudah dibaca sekaligus penggunaan ulang yang terstruktur. React islands menambahkan contoh interaktif di tempat yang memerlukannya. Situs web ini menggunakan jalur tersebut bersama komponen Prism; dokumen biasa tetap dapat dibaca sebelum kontrol interaktifnya dimuat.

## Mulai dari pertanyaan yang perlu Anda jawab {#start-with-the-question-you-need-to-answer}

| Pertanyaan | Baca selanjutnya |
| --- | --- |
| Apa yang terjadi antara file sumber dan browser? | [Arsitektur](./architecture.md) membahas penguraian (parsing), pemeriksaan, proyeksi, rendering, dan aktivasi |
| Bagian mana yang sudah siap pakai, dan mana yang memerlukan pengembangan aplikasi? | [Kasus penggunaan](./use-cases.md) memisahkan penerbitan statis dari layanan terautentikasi |
| Bagaimana perbandingannya dengan alat dokumentasi lain? | [Perbandingan teknis](./comparison.md) menelaah rendering, penulisan konten, pencarian, dan biaya operasional |
| Apa saja yang benar-benar bisa saya coba secara interaktif? | [Demonstrasi](./showcase.md) berisi contoh kerja dan menjelaskan batasan eksekusinya |
| Bagaimana cara menulis halaman? | [Penulisan konten](./authoring.md) mencakup direktif, contoh bertipe, matematika, dan playground |

## Tentukan batasannya {#choose-the-boundary}

| Paket | Tanggung jawab |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Penguraian Markdown/PDX, node bertipe, transformasi HTML/Markdown/Typst, penyorotan sintaks, matematika, dan dukungan diagram |
| `@omnitron-dev/lumen` | Graf korpus, gerbang verifikasi, generasi statis, dan CLI |
| `@omnitron-dev/lumen-ui` | Tata letak dokumentasi, UI pencarian lokal, dan konteks React bersama untuk islands yang diaktifkan secara selektif |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Layanan dokumen yang diekspos Netron dalam aplikasi Titan, proyeksi akses, penyuntingan sadar revisi (revision-aware editing), dan adaptor HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Konversi konten Docusaurus dan perbandingan rute/anchor |

Prism menyediakan sistem komponen React, token desain, serta kontrol riset/dokumen; Lumen menyediakan siklus hidup dokumen dan publikasi. Peran keduanya saling melengkapi.

Build statis tidak memerlukan server Titan. Tambahkan Titan-Lumen hanya ketika aplikasi membutuhkan layanan dokumen yang terautentikasi. Artefak statis publik dapat dibaca oleh siapa pun yang menerima file-filenya; build dengan hak akses terbatas memerlukan batasan hosting yang sesuai.

## Bangun situs dokumentasi {#build-a-document-site}

Mulailah dengan satu dokumen dan satu file konfigurasi. Direktori sumber menentukan rute dokumen. Dengan aturan rute bawaan, `docs/intro.md` menjadi `/docs/intro`.

:::filetree{title="Panduan rekayasa"}
- `docs/` — sumber dokumen publik
  - `intro.md` — halaman pertama
- `lumen.config.ts` — konfigurasi build
:::

Tetapkan direktori input dan output secara eksplisit (`defineLumenConfig` secara default menetapkan `outDir` ke `'dist'`, `url` ke `'http://localhost:3000'`, `baseUrl` ke `'/'`, `trailingSlash` ke `false`, dan `theme.defaultMode` ke `'dark'`):

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'dist',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check [--root <dir>] [--json | --format json] [--strict] [--gates <names>]
lumen build [--root <dir>] [--outDir <dir>]
lumen dev   [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen serve [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen pdf   --outDir <dir> [--root <dir>]
lumen types --outDir <dir> [--root <dir>]   # emits lumen-corpus.d.ts (LumenDocumentId, LumenRoutePath, LumenMathObjectId)
lumen mcp   --stdio [--root <dir>]
```

Opsi utama `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `titleTemplate` (format tab browser yang berisi satu `{title}` dan paling banyak satu `{site}`, misalnya `'{title} · {site}'`, tanpa mengubah `<h1>`, `og:title`, atau salinan Markdown), `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` dengan `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `llmsFull` (default `{ mode: 'single' }`, atau `{ mode: 'split', maxBytes }` untuk menghasilkan katalog `llms-full.txt` per bahasa dengan bagian `llms-full/<locale>/NNNN.txt` yang dibatasi ukurannya), `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes`, dan `pdf: { paperSections }`.

`build` menolak rute yang tidak valid dan tautan internal yang rusak sebelum menerbitkan keluarannya. `serve` menampilkan pratinjau build yang ada; perintah ini tidak menjalankan backend atau melakukan deploy situs. `dev` membangun ulang konten yang dipantau dan memuat ulang pratinjau lokal. Mulai ulang perintah ini setelah mengubah konfigurasi build.

## Baca dan gunakan ulang korpus {#read-and-reuse-the-corpus}

Setiap dokumen publik memiliki salinan Markdown. [Halaman ini sebagai Markdown](/id/docs/lumen/overview.md), [indeks agen](https://omnitron.dev/llms.txt), dan [korpus publik lengkap](https://omnitron.dev/llms-full.txt) dihasilkan dari proyeksi publik yang sama dengan situs ini.

Buka salinan Markdown di samping halaman HTML dan bandingkan heading-nya. Indeks agen menautkan ke masing-masing dokumen (dan ke katalog `llms-full.txt` saat mode split diaktifkan). Secara default, `llms-full.txt` menggabungkan semua dokumen yang terlihat ke dalam satu file; dengan `llmsFull: { mode: 'split', maxBytes }`, `llms-full.txt` menjadi katalog Markdown per bahasa yang menautkan ke bagian `llms-full/<locale>/0001.txt` dengan ukuran terbatas sambil tetap menjaga setiap dokumen tetap utuh.

Audiens statis default bersifat anonim. Dokumen dan bagian yang dibatasi diproyeksikan keluar sebelum HTML, pencarian, atau ekspor agen dihasilkan. Jangan menaruh rahasia di dalam konten publik atau props klien.

## Akses MCP lokal {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

SDK MCP resmi melayani `search_corpus`, `get_document`, dan `lumen_inspect_ast`. Path resource bersifat relatif terhadap korpus, misalnya `lumen://corpus/docs/intro.md`. Endpoint lokal hanya mengekspos proyeksi anonim: dokumen dan bagian yang dibatasi tidak ada dalam hasil pencarian, resource, dan keluaran AST. Endpoint ini menolak korpus yang hilang atau tidak valid saat startup.

Proses pemanggil (spawning process) memiliki batas kepercayaan lokal ini. Role yang diberikan oleh pemanggil tidak memberikan akses. Gunakan adaptor Titan-Lumen untuk panggilan langsung yang terautentikasi melalui Netron. Kedua adaptor berbagi titik masuk khusus Node yang terisolasi `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); root AST dan titik masuk browser tidak mengimpor SDK server. Diagnostik dikirim ke stderr, dan transport menutup input yang melebihi batas buffer 1 MiB bahkan sebelum baris baru tiba.

`createLumenMcpServer(corpus, identity)` membuat `McpServer` mandiri dengan batas `maxToolInputElements: 128` di seluruh server. Jika aplikasi sudah memiliki `McpServer` (dengan tool, resource, dan `maxToolInputElements` host-nya sendiri), panggil `registerLumenMcp(server, corpus)` **sebelum** `server.connect(transport)` (memanggilnya setelah terhubung akan melempar error):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Setiap tool Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) menerapkan batas argumen rekursifnya sendiri sebesar 128 elemen sebelum validasi Zod yang ketat sambil mempertahankan JSON Schema `tools/list` secara persis (`maxToolInputElements` host yang lebih rendah tetap berlaku lebih dulu; batas byte transport dikonfigurasi secara terpisah). `registerLumenMcp` mencadangkan nama tool `search_corpus`, `get_document`, dan `lumen_inspect_ast`, template resource `'corpus'`, serta prefiks URI `lumen://corpus/`. Pada setiap konflik nama (termasuk mendaftarkan korpus kedua pada server yang sama), fungsi ini mengembalikan (roll back) setiap entri yang ditambahkan selama pemanggilan tersebut dan membiarkan kapabilitas serta handler server sebelumnya tidak tersentuh. Aplikasi host tetap bertanggung jawab atas autentikasi, penyiapan transport, shutdown, dan penyediaan satu proyeksi korpus yang terotorisasi per server.

## API korpus dan build terprogram {#programmatic-corpus-and-build-api}

Situs dan perkakas yang menyematkan Lumen secara langsung dapat memanggil graf korpus, gerbang verifikasi, builder statis, dan runner CLI-nya secara terprogram:

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenLlmsFullConfigSchema`, `LumenLlmsFullConfig`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateLlmsFullFiles`, `LlmsFullFiles`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

### Publikasi matematika dan alternatif pembuktian {#mathematical-publications}

`CorpusGraph` dapat melacak klaim matematika yang diterbitkan (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) di berbagai edisi dan lokal serta menghitung ulang dukungan kapan pun dokumen sumber diganti atau dihapus:

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

Kueri `projectCorpus(graph, { roles })` sebelum memeriksa `getMathSupport` untuk audiens terbatas sehingga sumber yang dikecualikan tidak dapat memberikan dukungan pembuktian; gunakan `resolveMathRef(anchor, docId)` ketika beberapa edisi berbagi anchor yang sama.

## Batasan saat ini {#current-boundaries}

CLI sudah memiliki generasi statis yang berfungsi, pemeriksaan korpus, ekspor publik, MCP lokal, ekspor PDF, dan tipe pengenal yang dihasilkan otomatis. Layanan yang lebih kaya merupakan integrasi terpisah: Titan-Lumen harus dikonfigurasi di dalam aplikasi, dan komponen editor tidak membuat layanan persistensi dengan sendirinya.

Metadata lokal, pemeriksaan keterlambatan terjemahan (translation-staleness), dan pengindeksan Pagefind per lokal sudah tersedia secara bawaan (termasuk indeks judul per lokal dan tabel segmentasi bahasa Jepang terverifikasi saat segmentasi bahasa Jepang ICU tersedia), sedangkan alur kerja penulisan terjemahan, antarmuka pengalih lokal, dan pembuatan versi dokumentasi tetap menjadi integrasi tingkat situs. Validasi pengambilan (retrieval) multibahasa secara eksplisit. Demikian pula, blok kode bukanlah program yang teruji: `codeExamplesGate` memeriksa contoh tingkat atas yang kosong, sementara Twoslash hanya menganalisis blok kode yang ditandai secara eksplisit. Lihat [batasan verifikasi](./architecture.md#what-checks-prove).

## Lihat juga {#continue}

- [Arsitektur dan verifikasi](./architecture.md)
- [Pilihan deployment dan kasus penggunaan](./use-cases.md)
- [Perbandingan teknis](./comparison.md)
- [Demonstrasi kerja](./showcase.md)
- [Referensi penulisan konten](./authoring.md)
- [Build situs ini](./this-site.md)
- [Ekspor paket publik yang tersedia](../reference/api-index.mdx)
