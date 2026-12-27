---
id: "id/lumen/overview"
slug: "/id/docs/lumen/overview"
title: "Ikhtisar Lumen"
description: "Bangun situs dokumentasi statis dengan Lumen dan pilih paket yang dibutuhkan publikasi Anda."
locale: "id"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen adalah kompilator dokumen dan sistem penerbitan milik Omnitron. Sistem ini mengubah korpus dokumen Markdown dan PDX menjadi HTML statis, indeks pencarian lokal, salinan cermin Markdown, serta ekspor yang dapat dibaca agen. Pohon dokumen bertipe dan graf korpus menghubungkan keluaran tersebut ke rute, tajuk, referensi, dan metadata akses.

Gunakan Lumen untuk situs dokumentasi produk, basis pengetahuan rekayasa, atau publikasi teknis yang membutuhkan halaman yang mudah dibaca sekaligus pemanfaatan ulang secara terstruktur. React islands menambahkan contoh interaktif di tempat yang membutuhkannya. Situs web ini menggunakan pendekatan tersebut bersama komponen Prism; dokumen biasa tetap dapat dibaca sebelum kontrol interaktifnya dimuat.

## Mulai dari pertanyaan yang perlu Anda jawab {#start-with-the-question-you-need-to-answer}

| Pertanyaan | Baca selanjutnya |
| --- | --- |
| Apa yang terjadi antara berkas sumber dan peramban? | [Arsitektur](./architecture.md) menelusuri penguraian, pemeriksaan, proyeksi, perenderan, dan aktivasi |
| Bagian mana yang siap pakai, dan mana yang memerlukan pekerjaan aplikasi? | [Kasus penggunaan](./use-cases.md) memisahkan penerbitan statis dari layanan terautentikasi |
| Bagaimana perbandingannya dengan alat dokumentasi lain? | [Perbandingan rekayasa](./comparison.md) menelaah perenderan, penulisan, pencarian, dan biaya operasional |
| Apa saja yang benar-benar dapat diinteraksikan? | [Etalase](./showcase.md) memuat contoh yang berfungsi dan menjelaskan batasan eksekusinya |
| Bagaimana cara menulis halaman? | [Penulisan](./authoring.md) membahas direktif, contoh bertipe, matematika, dan playground |

## Pilih batasan {#choose-the-boundary}

| Paket | Tanggung jawab |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Penguraian Markdown/PDX, node bertipe, transformasi HTML/Markdown/Typst, penyorotan sintaks, dukungan matematika dan diagram |
| `@omnitron-dev/lumen` | Graf korpus, gerbang verifikasi, pembuatan situs statis, dan CLI |
| `@omnitron-dev/lumen-ui` | Tata letak dokumentasi, UI pencarian lokal, dan konteks React bersama untuk island yang diaktifkan secara selektif |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Layanan dokumen yang diekspos melalui Netron dalam aplikasi Titan, proyeksi akses, penyuntingan sadar revisi, dan adaptor MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Konversi konten Docusaurus dan perbandingan rute/jangkar |

Prism menyediakan sistem komponen React, token desain, serta kontrol riset/dokumen; Lumen menyediakan siklus hidup dokumen dan penerbitan. Peran keduanya saling melengkapi.

Build statis tidak memerlukan server Titan. Tambahkan Titan-Lumen hanya jika aplikasi memerlukan layanan dokumen terautentikasi. Artifak statis publik dapat dibaca oleh siapa saja yang menerima berkasnya; build dengan hak akses terbatas memerlukan batasan hosting yang sesuai.

## Bangun situs dokumen {#build-a-document-site}

Mulailah dengan satu dokumen dan satu berkas konfigurasi. Direktori sumber menentukan rute dokumen. Dengan aturan rute bawaan, `docs/intro.md` menjadi `/docs/intro`.

:::filetree{title="Panduan rekayasa"}
- `docs/` — sumber dokumen publik
  - `intro.md` — halaman pertama
- `lumen.config.ts` — konfigurasi build
:::

Tetapkan direktori masukan dan keluaran secara eksplisit:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` menolak rute yang tidak valid dan tautan internal yang rusak sebelum menerbitkan keluarannya. `serve` meninjau build yang sudah ada; perintah ini tidak menjalankan backend atau men-deploy situs. `dev` membangun ulang konten yang dipantau dan memuat ulang pratinjau lokal. Mulai ulang perintah tersebut setelah mengubah konfigurasi build.

## Baca dan gunakan ulang korpus {#read-and-reuse-the-corpus}

Setiap dokumen publik memiliki salinan cermin Markdown. [Halaman ini sebagai Markdown](/id/docs/lumen/overview.md), [indeks agen](https://omnitron.dev/llms.txt), dan [korpus publik lengkap](https://omnitron.dev/llms-full.txt) dihasilkan dari proyeksi publik yang sama dengan situs.

Buka salinan cermin Markdown di samping halaman HTML dan bandingkan tajuk-tajuknya. Indeks agen menautkan ke masing-masing dokumen. Korpus lengkap menggabungkannya untuk klien yang membutuhkan satu unduhan.

Audiens statis bawaan bersifat anonim. Dokumen dan bagian yang dibatasi diproyeksikan keluar sebelum HTML, indeks pencarian, atau ekspor agen dihasilkan. Jangan menaruh rahasia di dalam konten publik atau prop klien.

## Akses MCP lokal {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

SDK MCP resmi melayani `search_corpus`, `get_document`, dan `lumen_inspect_ast`. Jalur sumber daya bersifat relatif terhadap korpus, misalnya `lumen://corpus/docs/intro.md`. Endpoint lokal hanya mengekspos proyeksi anonim: dokumen dan bagian yang dibatasi tidak ada dalam hasil pencarian, sumber daya, maupun keluaran AST. Endpoint ini menolak korpus yang hilang atau tidak valid saat startup.

Proses yang meluncurkannya memiliki batasan kepercayaan lokal ini. Peran yang diberikan oleh pemanggil tidak memberikan akses. Gunakan adaptor Titan-Lumen untuk panggilan langsung terautentikasi melalui Netron. Kedua adaptor berbagi titik masuk khusus Node yang terisolasi `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); root AST dan titik masuk peramban tidak mengimpor SDK server. Diagnostik dikirim ke stderr, dan transport menutup masukan yang melebihi batas buffer 1 MiB bahkan sebelum baris baru tiba.

## API korpus dan build terprogram {#programmatic-corpus-and-build-api}

Situs dan perkakas yang menyematkan Lumen secara langsung dapat memanggil graf korpus, gerbang verifikasi, pembangun statis, dan runner CLI-nya secara terprogram:

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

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

`CorpusGraph` dapat melacak klaim matematika yang diterbitkan (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) di berbagai edisi dan lokal, serta menghitung ulang dukungan setiap kali dokumen sumber diganti atau dihapus:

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

Lakukan kueri `projectCorpus(graph, { roles })` sebelum memeriksa `getMathSupport` untuk audiens terbatas agar sumber yang dikecualikan tidak dapat memberikan dukungan pembuktian; gunakan `resolveMathRef(anchor, docId)` ketika beberapa edisi berbagi jangkar yang sama.

## Batasan saat ini {#current-boundaries}

CLI telah memiliki pembuatan situs statis, pemeriksaan korpus, ekspor publik, MCP lokal, ekspor PDF, dan tipe pengidentifikasi yang dihasilkan secara otomatis yang semuanya siap digunakan. Layanan yang lebih lengkap merupakan integrasi terpisah: Titan-Lumen harus dikonfigurasi di dalam aplikasi, dan komponen penyunting tidak menciptakan layanan persistensi dengan sendirinya.

Metadata lokal, pemeriksaan keusangan terjemahan, dan pengindeksan Pagefind per lokal sudah tersedia secara bawaan (termasuk indeks judul per lokal dan tabel segmentasi bahasa Jepang terverifikasi saat segmentasi bahasa Jepang ICU tersedia), sedangkan alur kerja penulisan terjemahan, antarmuka pengalih lokal, dan pemversian dokumentasi tetap menjadi integrasi tingkat situs. Validasi pengambilan data multibahasa secara eksplisit. Demikian pula, blok kode berpagar bukanlah program yang teruji: `codeExamplesGate` memeriksa contoh tingkat atas yang kosong, sedangkan Twoslash hanya menganalisis blok kode yang ditandai secara eksplisit. Lihat [batasan verifikasi](./architecture.md#what-checks-prove).

## Lihat juga {#continue}

- [Arsitektur dan verifikasi](./architecture.md)
- [Pilihan deployment dan kasus penggunaan](./use-cases.md)
- [Perbandingan rekayasa](./comparison.md)
- [Etalase yang berfungsi](./showcase.md)
- [Referensi penulisan](./authoring.md)
- [Build situs ini](./this-site.md)
- [Ekspor paket publik persis](../reference/api-index.mdx)
