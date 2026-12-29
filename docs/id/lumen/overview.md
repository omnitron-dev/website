---
id: "id/lumen/overview"
slug: "/id/docs/lumen/overview"
title: "Ikhtisar Lumen"
description: "Bangun situs dokumentasi statis dengan Lumen dan pilih paket yang dibutuhkan oleh publikasi Anda."
locale: "id"
canonicalId: "lumen/overview"
canonicalSha256: "ed3d95d6f8827c51"
---

# Lumen {#lumen}

Lumen adalah sistem kompilator dokumen dan penerbitan milik Omnitron. Sistem ini mengubah korpus dokumen Markdown dan PDX menjadi HTML statis, indeks pencarian lokal, salinan cermin Markdown, dan ekspor yang dapat dibaca agen. Pohon dokumen bertipe dan graf korpus menghubungkan keluaran tersebut ke rute, tajuk, referensi, dan metadata akses.

Gunakan untuk situs dokumentasi produk, basis pengetahuan rekayasa, atau publikasi teknis yang membutuhkan halaman yang mudah dibaca sekaligus penggunaan ulang secara terstruktur. React islands menambahkan contoh interaktif di bagian yang membutuhkannya. Situs web ini menggunakan jalur tersebut dengan komponen Prism; dokumen biasa tetap dapat dibaca sebelum kontrol interaktifnya dimuat.

## Mulai dari pertanyaan yang perlu Anda jawab {#start-with-the-question-you-need-to-answer}

| Pertanyaan | Baca selanjutnya |
| --- | --- |
| Apa yang terjadi di antara berkas sumber dan peramban? | [Arsitektur](./architecture.md) menelusuri penguraian, pemeriksaan, proyeksi, perenderan, dan aktivasi |
| Bagian mana yang sudah siap, dan bagian mana yang memerlukan pekerjaan aplikasi? | [Kasus penggunaan](./use-cases.md) memisahkan penerbitan statis dari layanan terautentikasi |
| Bagaimana perbandingannya dengan alat dokumentasi lain? | [Perbandingan rekayasa](./comparison.md) mengulas perenderan, penulisan, pencarian, dan biaya operasional |
| Apa yang sebenarnya dapat saya gunakan secara interaktif? | [Etalase](./showcase.md) berisi contoh kerja dan menjelaskan batas eksekusinya |
| Bagaimana cara menulis halaman? | [Penulisan](./authoring.md) membahas direktif, contoh bertipe, matematika, dan playground |

## Pilih batasan {#choose-the-boundary}

| Paket | Tanggung jawab |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Penguraian Markdown/PDX, node bertipe, transformasi HTML/Markdown/Typst, penyorotan sintaks, dukungan matematika, dan diagram |
| `@omnitron-dev/lumen` | Graf korpus, gerbang verifikasi, pembuatan situs statis, dan CLI |
| `@omnitron-dev/lumen-ui` | Tata letak dokumentasi, UI pencarian lokal, dan konteks React bersama untuk island yang diaktifkan secara selektif |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Layanan dokumen yang diekspos Netron dalam aplikasi Titan, proyeksi akses, penyuntingan sadar revisi, dan adaptor HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Konversi konten Docusaurus dan perbandingan rute/jangkar |

Prism menyediakan sistem komponen React, token desain, dan kontrol riset/dokumen; Lumen menyediakan siklus hidup dokumen dan penerbitan. Peran keduanya saling melengkapi.

Build statis tidak memerlukan server Titan. Tambahkan Titan-Lumen hanya ketika aplikasi membutuhkan layanan dokumen terautentikasi. Artefak statis publik dapat dibaca oleh siapa saja yang menerima berkasnya; build berhak istimewa memerlukan batasan hosting yang sesuai.

## Bangun situs dokumen {#build-a-document-site}

Mulai dengan satu dokumen dan satu berkas konfigurasi. Direktori sumber menentukan rute dokumen. Dengan aturan rute bawaan, `docs/intro.md` menjadi `/docs/intro`.

:::filetree{title="Manual rekayasa"}
- `docs/` — sumber dokumen publik
  - `intro.md` — halaman pertama
- `lumen.config.ts` — konfigurasi build
:::

Tetapkan direktori masukan dan keluaran secara eksplisit (`defineLumenConfig` mengatur nilai bawaan `outDir` ke `'dist'`, `url` ke `'http://localhost:3000'`, `baseUrl` ke `'/'`, `trailingSlash` ke `false`, dan `theme.defaultMode` ke `'dark'`):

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

Opsi utama `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` dengan `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes`, dan `pdf: { paperSections }`.

`build` menolak rute yang tidak valid dan tautan internal yang rusak sebelum menerbitkan keluarannya. `serve` mempratinjau build yang sudah ada; perintah ini tidak menjalankan backend atau men-deploy situs. `dev` membangun ulang konten yang dipantau dan memuat ulang pratinjau lokal. Mulai ulang perintah ini setelah mengubah konfigurasi build.

## Baca dan gunakan ulang korpus {#read-and-reuse-the-corpus}

Setiap dokumen publik memiliki salinan cermin Markdown. [Halaman ini sebagai Markdown](/id/docs/lumen/overview.md), [indeks agen](https://omnitron.dev/llms.txt), dan [korpus publik lengkap](https://omnitron.dev/llms-full.txt) dihasilkan dari proyeksi publik yang sama dengan situs.

Buka salinan cermin Markdown di samping halaman HTML dan bandingkan tajuk-tajuknya. Indeks agen menautkan ke masing-masing dokumen. Korpus lengkap menggabungkannya untuk klien yang membutuhkan satu unduhan.

Audiens statis bawaan bersifat anonim. Dokumen dan bagian terbatas disaring keluar sebelum HTML, pencarian, atau ekspor agen dihasilkan. Jangan menaruh rahasia di konten publik atau prop klien.

## Akses MCP lokal {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

SDK MCP resmi menyajikan `search_corpus`, `get_document`, dan `lumen_inspect_ast`. Jalur resource bersifat relatif terhadap korpus, misalnya `lumen://corpus/docs/intro.md`. Endpoint lokal hanya mengekspos proyeksi anonim: dokumen dan bagian terbatas tidak ada di hasil pencarian, resource, dan keluaran AST. Endpoint ini menolak korpus yang hilang atau tidak valid saat startup.

Proses pemanggil memiliki batasan kepercayaan lokal ini. Peran yang dikirimkan oleh pemanggil tidak memberikan akses. Gunakan adaptor Titan-Lumen untuk panggilan langsung terautentikasi melalui Netron. Kedua adaptor berbagi titik masuk khusus Node yang terisolasi `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); root AST dan titik masuk peramban tidak mengimpor SDK server. Diagnostik diarahkan ke stderr, dan transport menutup masukan yang melebihi batas buffer 1 MiB bahkan sebelum baris baru tiba.

`createLumenMcpServer(corpus, identity)` membangun `McpServer` mandiri dengan batas `maxToolInputElements: 128` di seluruh server. Ketika aplikasi sudah memiliki `McpServer` (dengan alat, resource, dan `maxToolInputElements` host-nya sendiri), panggil `registerLumenMcp(server, corpus)` **sebelum** `server.connect(transport)` (memanggilnya setelah terhubung akan melempar galat):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Setiap alat Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) menerapkan batas argumen rekursif 128 elemen miliknya sendiri sebelum validasi Zod yang ketat sambil mempertahankan JSON Schema `tools/list` yang persis sama (`maxToolInputElements` host yang lebih rendah tetap berlaku terlebih dahulu; batas byte transport dikonfigurasi secara terpisah). `registerLumenMcp` mencadangkan nama alat `search_corpus`, `get_document`, dan `lumen_inspect_ast`, templat resource `'corpus'`, serta prefiks URI `lumen://corpus/`. Jika terjadi konflik nama apa pun (termasuk mendaftarkan korpus kedua pada server yang sama), fungsi ini mengembalikan semua entri yang ditambahkan selama panggilan tersebut dan membiarkan kapabilitas serta handler server sebelumnya tidak tersentuh. Aplikasi host tetap bertanggung jawab atas autentikasi, penyiapan transport, penghentian, dan penyediaan satu proyeksi korpus yang diotorisasi per server.

## API korpus dan build terprogram {#programmatic-corpus-and-build-api}

Situs dan perkakas yang menyematkan Lumen secara langsung dapat memanggil graf korpus, gerbang verifikasi, pembuat situs statis, dan runner CLI-nya secara terprogram:

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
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

`CorpusGraph` dapat melacak klaim matematika yang diterbitkan (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) lintas edisi dan lokal, serta menghitung ulang dukungan setiap kali dokumen sumber diganti atau dihapus:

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

Kueri `projectCorpus(graph, { roles })` sebelum memeriksa `getMathSupport` untuk audiens terbatas agar sumber yang dikecualikan tidak dapat memasok dukungan pembuktian; gunakan `resolveMathRef(anchor, docId)` ketika beberapa edisi berbagi jangkar yang sama.

## Batasan saat ini {#current-boundaries}

CLI sudah memiliki pembuatan situs statis, pemeriksaan korpus, ekspor publik, MCP lokal, ekspor PDF, dan tipe pengidentifikasi yang dihasilkan secara otomatis. Layanan yang lebih lengkap merupakan integrasi terpisah: Titan-Lumen harus dikonfigurasi di dalam aplikasi, dan komponen penyunting tidak membuat layanan persistensi dengan sendirinya.

Metadata lokal, pemeriksaan keusangan terjemahan, dan pengindeksan Pagefind per lokal sudah terpasang bawaan (termasuk indeks judul per lokal dan tabel segmentasi bahasa Jepang yang terverifikasi ketika segmentasi bahasa Jepang ICU tersedia), sementara alur kerja penulisan terjemahan, antarmuka pengalih lokal, dan pembuatan versi dokumentasi tetap menjadi integrasi tingkat situs. Validasi pengambilan multibahasa secara eksplisit. Demikian pula, blok kode bukanlah program yang diuji: `codeExamplesGate` memeriksa contoh tingkat atas yang kosong, sementara Twoslash hanya menganalisis blok kode yang ditandai secara eksplisit. Lihat [batasan verifikasi](./architecture.md#what-checks-prove).

## Lihat juga {#continue}

- [Arsitektur dan verifikasi](./architecture.md)
- [Pilihan deployment dan kasus penggunaan](./use-cases.md)
- [Perbandingan rekayasa](./comparison.md)
- [Etalase kerja](./showcase.md)
- [Referensi penulisan](./authoring.md)
- [Build situs ini](./this-site.md)
- [Ekspor paket publik persis](../reference/api-index.mdx)
