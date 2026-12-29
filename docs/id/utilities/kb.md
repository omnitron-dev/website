---
sidebar_position: 6
id: "id/utilities/kb"
slug: "/id/docs/utilities/kb"
title: "Basis Pengetahuan"
description: "Kerangka kerja basis pengetahuan — inteligensi kode + pencarian semantik."
locale: "id"
canonicalId: "utilities/kb"
canonicalSha256: "7f1bce059f813b8c"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Kerangka kerja basis pengetahuan untuk mengekstrak, mengindeks, dan
melakukan kueri inteligensi terstruktur dari basis kode TypeScript.
Menjadi penggerak server MCP Omnitron (`omnitron kb mcp`) sehingga agen dapat
bernalar tentang basis kode menggunakan primitif yang sama dengan yang digunakan oleh bagian lain dari
stack.

Diverifikasi terhadap `packages/kb/src/`.

## Apa yang dilakukannya {#what-it-does}

- **Mengekstrak** pengetahuan terstruktur (simbol, modul, pola,
  jebakan umum, dokumen) dari paket TypeScript.
- **Mengindeks** hasil ekstraksi ke dalam penyimpanan hibrida teks penuh +
  semantik.
- **Melakukan kueri** dengan pertanyaan bahasa alami serta pencarian
  simbol/pola yang presisi.

Dari ujung ke ujung: mulai dari berkas `.ts` di disk hingga jawaban untuk "temukan cara kanonik
melakukan X" dalam hitungan milidetik.

## Arsitektur {#architecture}

```mermaid
flowchart LR
  TS[TypeScript source files]
  Manifest[kb/kb.config.ts<br/>per-package]
  Extr[Extractors<br/>symbols, specs, gotchas, patterns]
  Embed[Embeddings<br/>optional]
  Store[(SurrealKV store<br/>~/.omnitron/kb.db)]
  Q[Query API]
  CLI[omnitron kb ...]
  MCP[MCP server]

  TS --> Extr
  Manifest --> Extr
  Extr --> Embed
  Extr --> Store
  Embed --> Store
  Store --> Q
  Q --> CLI
  Q --> MCP
```

## Jenis entri {#entry-types}

| Jenis | Penjelasan | Contoh |
| ---- | ---- | ------- |
| **Symbol** | Kelas, antarmuka, tipe, fungsi, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Paket atau modul fitur | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Resep pengembangan kanonik | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Masalah yang sudah diketahui + peringatan kritis | "Don't await inside @PostConstruct" |
| **Spec** | Dokumen spesifikasi | "Payments engine spec v0.2" |
| **Doc** | Markdown bentuk panjang | README, CONTRIBUTING, dokumen desain |

Setiap entri memiliki: id, type, name, summary, body, related (referensi
silang), source-location (berkas + baris).

## Konfigurasi per paket — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Setiap paket menyumbangkan aturan ekstraksinya sendiri dari berkas
`kb/kb.config.ts`:

```typescript
// packages/titan/kb/kb.config.ts
import { defineKnowledge } from '@omnitron-dev/kb';

export default defineKnowledge({
  module: 'titan',
  name: 'Titan Framework',
  tags: ['di', 'modules', 'lifecycle'],
  extract: {
    symbols: true,                                   // or an array of entry points
    decorators: ['Injectable', 'Module', 'Inject'],
    entryPoints: ['src/index.ts'],
  },
  specs: './specs',
});
```

`defineKnowledge` mengisi nilai bawaan yang masuk akal (`symbols: true`, satu
set dekorator standar, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` ada pada tipe konfigurasi, tetapi tidak
dibaca oleh proses penemuan maupun pengindeksan pada `v0.4.43`.) Penemuan menelusuri workspace untuk
setiap `kb/kb.config.ts` dan pengindeks menggabungkan hasilnya ke dalam penyimpanan
terpusat.

## CLI {#cli}

```bash
# Build / rebuild the index:
omnitron kb index               # incremental reindex
omnitron kb index --full        # ignore cached manifests; reindex everything

# Inspect the index:
omnitron kb status

# Test a query (hybrid full-text + semantic):
omnitron kb query "how do I expose a service over Netron with auth"

# Start the MCP server:
omnitron kb mcp                 # stdio MCP for AI agents
```

*(Catatan: `--watch` diterima oleh penguraian opsi CLI dan `IKbModuleConfig.watchMode`
ada pada tipe tersebut, tetapi mode pantau belum diimplementasikan pada `v0.4.43` — `omnitron kb index`
menjalankan satu kali pengindeksan ulang lalu keluar.)*

→ Halaman [Omnitron MCP](../omnitron/mcp.md) membahas integrasi agen
secara lengkap.

## API Terprogram {#programmatic-api}

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';   // store lives on a subpath

const store = new SurrealKbStore({ url: 'surrealkv://./.omnitron/kb.db' });
const kb    = new KnowledgeBase({ store, root: process.cwd() });
await kb.initialize();

// Build:
await kb.reindex({ full: false });   // { indexed, skipped }

// Query (question is a positional string; options are optional):
const results = await kb.query(
  'how do I make a service stream events to the browser',
  { maxResults: 10, scope: 'titan' },
);

// Direct lookups:
const api        = await kb.getApi('TitanAuthModule');     // ISymbolDoc | null
const matches    = await kb.searchSymbols('Auth', 'class');
const moduleInfo = await kb.getModule('packages/titan-auth');
const deps       = await kb.getDependencies('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` juga menerima `builtinSpecs` dan `usePrebuilt`. Perlu dicatat bahwa
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode`, dan `IKbModuleConfig.additionalSpecs` dideklarasikan
pada tipe, tetapi ditandai `NOT IMPLEMENTED` pada `v0.4.43`. Ekspor root juga
mencakup `SpecsManager` dan `SpecsParser`.

Bentuk nilai kembalian mencerminkan respons alat MCP — lihat
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backend penyimpanan {#store-backends}

| Backend | Kapan digunakan | Catatan |
| ------- | ----- | ----- |
| **SurrealKV** (bawaan) | Lokal pengguna tunggal | Berbasis berkas; tetap bertahan saat dimulai ulang |
| **SurrealDB** (jarak jauh) | Indeks tim bersama | Memerlukan instance SurrealDB yang berjalan |
| **In-memory** | CI / pengujian | Volatil |

Antarmuka penyimpanan (`IKbStore`) bersifat dapat dipasang-lepas (*pluggable*) — metode upsert
khusus tipe ditambah `query` hibrida:

```typescript
interface IKbStore {
  initialize(): Promise<void>;
  upsertModule(m: IModuleInfo): Promise<void>;
  upsertSymbols(s: ISymbolDoc[]): Promise<void>;
  upsertSpecs(s: ISpecDoc[]): Promise<void>;
  upsertChunks(c: ICodeChunk[]): Promise<void>;
  upsertGotchas(g: IGotchaDoc[]): Promise<void>;
  upsertPatterns(p: IPatternDoc[]): Promise<void>;
  upsertDependencies(d: IDependency[]): Promise<void>;
  query(question: string, embedding: number[] | null, options: IQueryOptions): Promise<IQueryResult>;
  getSymbol(name: string): Promise<ISymbolDoc | null>;
  getModule(path: string): Promise<IModuleInfo | null>;
  getGotchas(modulePath?: string): Promise<IGotchaDoc[]>;
  getPattern(name: string): Promise<IPatternDoc | null>;
  listPatterns(): Promise<IPatternDoc[]>;
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

`SurrealKbStore` (dari `@omnitron-dev/kb/surreal`) adalah satu-satunya
implementasi yang disertakan (`surrealdb` merupakan dependensi peer opsional — pasang paket tersebut
saat menggunakan `SurrealKbStore`); implementasikan `IKbStore` untuk mengarahkan kb ke
backend penyimpanan mana pun yang Anda pilih. `@omnitron-dev/kb/surreal` juga mengekspor `KB_SCHEMA`
dan `getVectorIndexSchema(dimensions)` saat menginisialisasi atau memeriksa skema
SurrealDB secara langsung.

## Integrasi Titan DI dan ekspor subpath {#titan-di-and-subpaths}

Aplikasi yang berjalan di atas Titan dapat mendaftarkan instance `KnowledgeBase` atau
`KnowledgeBaseService` melalui token `@omnitron-dev/kb/titan` (`KB_CONFIG`,
`KB_STORE`, `KB_SERVICE`):

```typescript
import os from 'node:os';
import path from 'node:path';
import { Module } from '@omnitron-dev/titan/decorators';
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';
import { KB_SERVICE } from '@omnitron-dev/kb/titan';

const store = new SurrealKbStore({
  // Resolve home paths explicitly — `~` is not expanded automatically.
  url: `surrealkv://${path.join(os.homedir(), '.omnitron', 'kb.db')}`,
});
const kb = new KnowledgeBase({ store, root: process.cwd() });

@Module({
  providers: [[KB_SERVICE, { useValue: kb }]],
  exports: [KB_SERVICE],
})
export class KbAppModule {}
```

:::note{title="Kompatibilitas `KnowledgeBaseModule.forRoot` pada `v0.4.43`"}
`@omnitron-dev/kb/titan` juga mengekspor `KnowledgeBaseModule.forRoot(...)`, yang
mengembalikan nama `module` bertipe string dan objek penyedia bergaya NestJS `{ provide, useValue }`
alih-alih modul kelas dengan penyedia tuple Nexus. `ModuleRegistry` milik
Titan memerlukan konstruktor kelas dan tuple penyedia Nexus, jadi daftarkan
`KnowledgeBase` / `SurrealKbStore` secara langsung dengan `[TOKEN, { useValue }]`
seperti yang ditunjukkan di atas.
:::

Paket ini juga menyertakan biner CLI `kb-extract` dan mengekspor `Indexer`,
`SpecsManager`, serta `SpecsParser` dari root paket bersama
`KnowledgeBase`.

Perkakas ekstraksi dan spesifikasi tingkat lebih rendah diekspos pada subpath
khusus:

| Titik masuk | Ekspor utama |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` dan helper penemuan manifes paket |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Pencarian hibrida {#hybrid-search}

Dua indeks per entri:

| Indeks | Driver | Kasus penggunaan |
| ----- | ------ | -------- |
| **Teks penuh BM25** | Asli SurrealKV | Pencocokan nama persis / parsial; kueri kata kunci |
| **Embedding semantik** | Opsional (bergantung pada model yang dikonfigurasi) | Pertanyaan terbuka, parafrasa |

Kueri bawaan menjalankan keduanya dan menggabungkan peringkatnya. Kueri kata kunci murni
bekerja tanpa embedding; kueri sadar-semantik memerlukan
model embedding yang terhubung.

### Pengaturan model embedding {#embedding-model-setup}

`KnowledgeBase` secara bawaan menggunakan `NullEmbeddingProvider` (tanpa vektor
semantik). Untuk mengaktifkan pencarian semantik, teruskan penyedia nyata — penyedia
embedding berada pada subpath
`@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Penyedia yang disertakan: `NullEmbeddingProvider` (bawaan, juga diekspor
dari root paket), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider`, dan `VoyageEmbeddingProvider`. Tanpa
penyedia nyata, pencarian semantik tidak melakukan apa pun — pencarian teks penuh tetap berfungsi.

## Penemuan {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` menjalankan ini secara internal selama `reindex()`. Konstruktornya
menerima jalur ke spesifikasi lintas-bidang bawaan; metode
`discover(workspaceRoot)` menemukan setiap `kb/kb.config.ts` di dalam
workspace tanpa Anda harus mendaftarkannya secara manual.

## Kapan Anda menggunakannya secara langsung {#when-youd-use-this-directly}

- **Membangun server MCP kustom** dengan alat khusus proyek
  di atas basis kb standar.
- **Menghasilkan dokumentasi** secara terprogram dari entri KB.
- **UI pencarian internal** — salurkan kueri kb ke dalam kotak pencarian.
- **Laporan arsitektur** — lakukan kueri "what depends on titan-auth"
  untuk menghasilkan grafik dependensi.

Bagi sebagian besar pengguna, CLI `omnitron kb mcp` sudah cukup.

## Performa {#performance}

| Operasi | Waktu |
| -- | ---- |
| Mengindeks 1.000 berkas sumber (penuh) | ~10–30 dtk |
| Pengindeksan ulang inkremental untuk 1 berkas yang berubah | ~50–200 mdtk |
| Kueri teks penuh | di bawah 10 mdtk |
| Kueri semantik (dengan embedding) | ~50–200 mdtk dingin; di bawah 50 mdtk hangat |
| Boot server MCP (dingin) | ~1–3 dtk |
| Pemanggilan alat MCP (hangat) | ~10–50 mdtk |

Model embedding adalah biaya dominannya; sisanya hampir gratis.

## Posisinya di dalam stack {#where-it-sits-in-the-stack}

```mermaid
flowchart LR
  Source[packages/**/*.ts]
  Source --> Kb[kb framework<br/>extract + index]
  Kb --> Store[(~/.omnitron/kb.db)]
  Store --> Mcp[omnitron kb mcp<br/>MCP server]
  Store --> CLI[omnitron kb query]
  Mcp --> Agents[Claude, IDE assistants, CI agents]
  CLI --> Operator[Operator at the terminal]
```

Penyimpanan tersebut adalah artefak yang sama yang melayani kueri manusia maupun
agen — tidak ada "API agen" yang terpisah.

## Lihat juga {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integrasi agen
  yang dibangun di atas paket ini
- [Omnitron / Basis pengetahuan CLI](../omnitron/cli.md#knowledge-base-mcp) —
  perintah `omnitron kb ...`
- [common](./common.md) — primitif utilitas yang digunakan kb secara internal
