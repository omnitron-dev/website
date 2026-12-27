---
id: "id/lumen/overview"
slug: "/id/docs/lumen/overview"
title: "Ikhtisar Lumen"
description: "Bangun situs dokumentasi statis dengan Lumen dan pilih paket yang dibutuhkan publikasi Anda."
locale: "id"
canonicalId: "lumen/overview"
canonicalSha256: "b495f1ddf145d77c"
---

# Lumen {#lumen}

Lumen adalah sistem kompilator dan penerbitan dokumen milik Omnitron. Sistem ini mengubah korpus dokumen Markdown dan PDX menjadi HTML statis, indeks pencarian lokal, salinan cermin Markdown, serta ekspor yang dapat dibaca oleh agen. Pohon dokumen bertipe dan graf korpus menghubungkan keluaran tersebut ke rute, tajuk, referensi, dan metadata akses.

Gunakan Lumen untuk situs dokumentasi produk, basis pengetahuan rekayasa, atau publikasi teknis yang membutuhkan halaman yang mudah dibaca sekaligus pemanfaatan ulang yang terstruktur. Pulau React (React islands) menambahkan contoh interaktif di bagian yang membutuhkannya. Situs web ini menggunakan pendekatan tersebut dengan komponen Prism; dokumen biasa tetap dapat dibaca sebelum kontrol interaktifnya selesai dimuat.

## Mulai dengan pertanyaan yang ingin Anda jawab {#start-with-the-question-you-need-to-answer}

| Pertanyaan | Baca selanjutnya |
| --- | --- |
| Apa yang terjadi di antara berkas sumber dan peramban? | [Arsitektur](./architecture.md) menelusuri penguraian, pemeriksaan, proyeksi, perenderan, dan aktivasi |
| Bagian mana yang sudah siap, dan bagian mana yang memerlukan pekerjaan aplikasi? | [Kasus penggunaan](./use-cases.md) memisahkan penerbitan statis dari layanan terautentikasi |
| Bagaimana perbandingannya dengan alat dokumentasi lain? | [Perbandingan rekayasa](./comparison.md) membahas perenderan, penulisan, pencarian, dan biaya operasional |
| Apa saja yang benar-benar dapat saya operasikan secara interaktif? | [Etalase](./showcase.md) berisi contoh yang berfungsi dan menjelaskan batasan eksekusinya |
| Bagaimana cara menulis halaman? | [Penulisan](./authoring.md) membahas direktif, contoh bertipe, matematika, dan playground |

## Pilih batasannya {#choose-the-boundary}

| Paket | Tanggung jawab |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Penguraian Markdown/PDX, simpul bertipe, transformasi HTML/Markdown/Typst, penyorotan sintaks, serta dukungan matematika dan diagram |
| `@omnitron-dev/lumen` | Graf korpus, gerbang verifikasi, pembuatan situs statis, dan CLI |
| `@omnitron-dev/lumen-ui` | Tata letak dokumentasi, UI pencarian lokal, dan konteks React bersama untuk pulau yang diaktifkan secara selektif |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Layanan dokumen yang diekspos Netron dalam aplikasi Titan, proyeksi akses, penyuntingan sadar revisi, dan adaptor MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Konversi konten Docusaurus serta perbandingan rute dan jangkar |

Prism menyediakan sistem komponen React, token desain, serta kontrol riset/dokumen; Lumen menyediakan siklus hidup dokumen dan publikasi. Peran keduanya saling melengkapi.

Build statis tidak memerlukan server Titan. Tambahkan Titan-Lumen hanya ketika aplikasi memerlukan layanan dokumen terautentikasi. Artefak statis publik dapat dibaca oleh siapa saja yang menerima berkasnya; build berhak istimewa memerlukan batasan hosting yang sesuai.

## Bangun situs dokumen {#build-a-document-site}

Mulailah dengan satu dokumen dan satu berkas konfigurasi. Direktori sumber menentukan rute dokumen. Dengan aturan rute bawaan, `docs/intro.md` menjadi `/docs/intro`.

:::filetree{title="Manual rekayasa"}
- `docs/` — sumber dokumen publik
  - `intro.md` — halaman pertama
- `lumen.config.ts` — konfigurasi build
:::

Tetapkan direktori input dan output secara eksplisit:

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

`build` menolak rute yang tidak valid dan tautan internal yang rusak sebelum menerbitkan keluarannya. `serve` menampilkan pratinjau build yang ada; perintah ini tidak menjalankan backend maupun men-deploy situs. `dev` membangun ulang konten yang dipantau dan memuat ulang pratinjau lokal. Mulai ulang proses tersebut setelah mengubah konfigurasi build.

## Baca dan gunakan ulang korpus {#read-and-reuse-the-corpus}

Setiap dokumen publik memiliki salinan cermin Markdown. [Halaman ini sebagai Markdown](/id/docs/lumen/overview.md), [indeks agen](https://omnitron.dev/llms.txt), dan [korpus publik lengkap](https://omnitron.dev/llms-full.txt) dihasilkan dari proyeksi publik yang sama dengan situs.

Buka salinan cermin Markdown di samping halaman HTML dan bandingkan tajuknya. Indeks agen menautkan ke masing-masing dokumen. Korpus lengkap menggabungkannya untuk klien yang membutuhkan satu kali pengunduhan.

Audiens statis bawaan bersifat anonim. Dokumen dan bagian yang dibatasi dikeluarkan dari proyeksi sebelum ekspor HTML, pencarian, atau agen dihasilkan. Jangan menaruh rahasia di dalam konten publik atau prop klien.

## Akses MCP lokal {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

SDK MCP resmi melayani `search_corpus`, `get_document`, dan `lumen_inspect_ast`. Jalur sumber daya bersifat relatif terhadap korpus, misalnya `lumen://corpus/docs/intro.md`. Titik akhir lokal hanya mengekspos proyeksi anonim: dokumen dan bagian yang dibatasi tidak ada dalam hasil pencarian, sumber daya, maupun keluaran AST. Layanan ini menolak korpus yang hilang atau tidak valid saat dimulai.

Proses pembuat memiliki batas kepercayaan lokal ini. Peran yang diberikan oleh pemanggil tidak memberikan akses. Gunakan adaptor Titan-Lumen untuk panggilan langsung terautentikasi melalui Netron. Kedua adaptor berbagi titik masuk khusus Node yang terisolasi yaitu `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); titik masuk root AST dan peramban tidak mengimpor SDK server. Diagnostik dikirim ke stderr, dan transport menutup input yang melebihi batas buffer 1 MiB bahkan sebelum baris baru tiba.

## API korpus dan build terprogram {#programmatic-corpus-and-build-api}

Situs dan perkakas yang menyematkan Lumen secara langsung dapat memanggil graf korpus, gerbang verifikasi, pembangun statis, dan pelari CLI secara terprogram:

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

## Batasan saat ini {#current-boundaries}

CLI sudah memiliki pembuatan situs statis, pemeriksaan korpus, ekspor publik, MCP lokal, ekspor PDF, dan tipe pengidentifikasi yang dihasilkan secara otomatis. Layanan yang lebih kaya merupakan integrasi terpisah: Titan-Lumen harus dikonfigurasi di dalam aplikasi, dan komponen penyunting tidak membuat layanan persistensi dengan sendirinya.

Metadata lokal, pemeriksaan keusangan terjemahan, dan pengindeksan Pagefind per lokal sudah terpasang bawaan (termasuk indeks judul per lokal dan tabel segmentasi bahasa Jepang terverifikasi ketika segmentasi ICU bahasa Jepang tersedia), sedangkan alur kerja penulisan terjemahan, elemen antarmuka pengalih lokal, dan pembuatan versi dokumentasi tetap menjadi integrasi tingkat situs. Validasi pengambilan multibahasa secara eksplisit. Demikian pula, blok kode berpagar bukanlah program yang diuji: `codeExamplesGate` memeriksa contoh tingkat atas yang kosong, sementara Twoslash hanya menganalisis blok kode yang ditandai secara eksplisit. Lihat [batasan verifikasi](./architecture.md#what-checks-prove).

## Lihat juga {#continue}

- [Arsitektur dan verifikasi](./architecture.md)
- [Pilihan deployment dan kasus penggunaan](./use-cases.md)
- [Perbandingan rekayasa](./comparison.md)
- [Etalase yang berfungsi](./showcase.md)
- [Referensi penulisan](./authoring.md)
- [Build situs ini](./this-site.md)
- [Ekspor paket publik persis](../reference/api-index.mdx)
