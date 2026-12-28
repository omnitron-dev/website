---
sidebar_position: 6
id: "id/utilities/kb"
slug: "/id/docs/utilities/kb"
title: "Basis Pengetahuan"
description: "Framework basis pengetahuan — inteligensi kode + pencarian semantik."
locale: "id"
canonicalId: "utilities/kb"
canonicalSha256: "f2baf841bf6a5927"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Framework basis pengetahuan untuk mengekstrak, mengindeks, dan melakukan kueri inteligensi terstruktur dari codebase TypeScript. Menggerakkan server MCP Omnitron (`omnitron kb mcp`) sehingga agen dapat bernalar tentang codebase menggunakan primitif yang sama dengan bagian stack lainnya.

Diverifikasi terhadap `packages/kb/src/`.

## Apa yang dilakukannya {#what-it-does}

- **Mengekstrak** pengetahuan terstruktur (simbol, modul, pola, gotcha, dokumen) dari paket TypeScript.
- **Mengindeks** hasil ekstraksi ke dalam penyimpanan hibrida teks penuh + semantik.
- **Melakukan kueri** dengan pertanyaan bahasa alami serta pencarian simbol/pola yang presisi.

Secara menyeluruh: dari file `.ts` di disk hingga jawaban "temukan cara kanonik untuk melakukan X" dalam hitungan milidetik.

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

## Tipe entri {#entry-types}

| Tipe | Penjelasan | Contoh |
| ---- | ---------- | ------ |
| **Symbol** | Class, interface, type, function, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Paket atau modul fitur | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Resep pengembangan kanonik | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Jebakan umum + peringatan penting | "Don't await inside @PostConstruct" |
| **Spec** | Dokumen spesifikasi | "Payments engine spec v0.2" |
| **Doc** | Markdown panjang | README, CONTRIBUTING, dokumen desain |

Setiap entri memiliki: id, type, name, summary, body, related (referensi silang), source-location (file + baris).

## Konfigurasi per paket — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Setiap paket menyumbangkan aturan ekstraksinya sendiri dari file `kb/kb.config.ts`:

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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` mengisi nilai default yang masuk akal (`symbols: true`, kumpulan dekorator standar, `entryPoints: ['src/index.ts']`, `specs: './specs'`). Penemuan (discovery) menelusuri workspace untuk setiap `kb/kb.config.ts` dan pengindeks menggabungkan hasilnya ke dalam penyimpanan terpusat.

## CLI {#cli}

```bash
# Build / rebuild the index:
omnitron kb index --full        # ignore cached manifests; reindex everything
omnitron kb index --watch       # incremental + watch for file changes

# Inspect the index:
omnitron kb status

# Test a query (hybrid full-text + semantic):
omnitron kb query "how do I expose a service over Netron with auth"

# Start the MCP server:
omnitron kb mcp                 # stdio MCP for AI agents
```

→ [Halaman MCP Omnitron](../omnitron/mcp.md) membahas integrasi agen secara lengkap.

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Bentuk nilai kembaliannya mencerminkan respons alat MCP — lihat [MCP Omnitron](../omnitron/mcp.md#kb-tools).

## Backend penyimpanan {#store-backends}

| Backend | Kapan digunakan | Catatan |
| ------- | --------------- | ------- |
| **SurrealKV** (default) | Lokal pengguna tunggal | Berbasis file; bertahan saat restart |
| **SurrealDB** (jarak jauh) | Indeks tim bersama | Memerlukan instance SurrealDB yang berjalan |
| **In-memory** | CI / pengujian | Volatil |

Antarmuka penyimpanan (`IKbStore`) bersifat pluggable — metode upsert khusus tipe ditambah `query` hibrida:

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
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

`SurrealKbStore` (dari `@omnitron-dev/kb/surreal`) adalah satu-satunya implementasi yang disertakan (`surrealdb` adalah peer dependency opsional — instal paket tersebut saat menggunakan `SurrealKbStore`); implementasikan `IKbStore` untuk mengarahkan kb ke penyimpanan pendukung mana pun yang Anda pilih. `@omnitron-dev/kb/surreal` juga mengekspor `KB_SCHEMA` dan `getVectorIndexSchema(dimensions)` saat menginisialisasi atau memeriksa skema SurrealDB secara langsung.

## Integrasi DI Titan dan ekspor subpath {#titan-di-and-subpaths}

Aplikasi yang berjalan di atas Titan dapat mendaftarkan basis pengetahuan secara langsung melalui `@omnitron-dev/kb/titan`:

```typescript
import os from 'node:os';
import path from 'node:path';
import { Module } from '@omnitron-dev/titan/decorators';
import {
  KnowledgeBaseModule,
  KnowledgeBaseService,
  KB_SERVICE,
  KB_STORE,
  KB_CONFIG,
} from '@omnitron-dev/kb/titan';

@Module({
  imports: [
    KnowledgeBaseModule.forRoot({
      // Resolve home paths explicitly — `forRoot` passes `surrealkv://${dbPath}`
      // verbatim without expanding `~`.
      dbPath: path.join(os.homedir(), '.omnitron', 'kb.db'),
      root: process.cwd(),
      autoIndex: true,
    }),
  ],
})
export class KbAppModule {}
```

`KnowledgeBaseModule.forRoot` mendaftarkan `KB_CONFIG`, `KB_STORE` (didukung oleh `SurrealKbStore`), dan `KB_SERVICE` (`KnowledgeBaseService`) sebagai singleton. Paket ini juga menyertakan biner CLI `kb-extract` dan mengekspor `Indexer` dari root paket bersama `KnowledgeBase`.

Perkakas ekstraksi dan spesifikasi tingkat rendah diekspos pada subpath khusus:

| Entry point | Ekspor utama |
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
| ------ | ------ | ---------------- |
| **Teks penuh BM25** | Asli SurrealKV | Kecocokan nama persis / parsial; kueri kata kunci |
| **Embedding semantik** | Opsional (bergantung pada model yang dikonfigurasi) | Pertanyaan terbuka, parafrasa |

Kueri default menjalankan keduanya dan menggabungkan peringkatnya. Kueri kata kunci murni bekerja tanpa embedding; kueri yang memahami semantik memerlukan model embedding yang terpasang.

### Pengaturan model embedding {#embedding-model-setup}

`KnowledgeBase` menggunakan `NullEmbeddingProvider` secara default (tanpa vektor semantik). Untuk mengaktifkan pencarian semantik, teruskan provider yang sebenarnya — provider embedding berada pada subpath `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Provider yang disertakan: `NullEmbeddingProvider` (default, juga diekspor dari root paket), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, dan `VoyageEmbeddingProvider`. Tanpa provider yang sebenarnya, pencarian semantik tidak melakukan apa pun — pencarian teks penuh tetap berfungsi.

## Penemuan {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` menjalankan ini secara internal selama `reindex()`. Konstruktornya menerima jalur ke spesifikasi lintas-lapisan bawaan; metode `discover(workspaceRoot)` menemukan setiap `kb/kb.config.ts` di workspace tanpa Anda perlu mencantumkannya secara manual.

## Kapan Anda menggunakannya secara langsung {#when-youd-use-this-directly}

- **Membangun server MCP kustom** dengan alat khusus proyek di atas basis kb standar.
- **Menghasilkan dokumentasi** secara terprogram dari entri KB.
- **UI pencarian internal** — salurkan kueri kb ke kotak pencarian.
- **Laporan arsitektural** — lakukan kueri "apa yang bergantung pada titan-auth" untuk menghasilkan grafik dependensi.

Bagi sebagian besar pengguna, CLI `omnitron kb mcp` sudah cukup.

## Performa {#performance}

| Operasi | Waktu |
| ------- | ----- |
| Mengindeks 1.000 file sumber (penuh) | ~10–30 dtk |
| Reindeks inkremental untuk 1 file yang diubah | ~50–200 ms |
| Kueri teks penuh | di bawah 10 ms |
| Kueri semantik (dengan embedding) | ~50–200 ms dingin; di bawah 50 ms hangat |
| Boot server MCP (dingin) | ~1–3 dtk |
| Pemanggilan alat MCP (hangat) | ~10–50 ms |

Model embedding adalah biaya dominannya; sisanya hampir gratis.

## Posisinya dalam stack {#where-it-sits-in-the-stack}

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

Penyimpanannya adalah artefak yang sama untuk melayani kueri manusia maupun agen — tidak ada "API agen" yang terpisah.

## Lihat juga {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integrasi agen yang dibangun di atas paket ini
- [Omnitron / Basis pengetahuan CLI](../omnitron/cli.md#knowledge-base-mcp) — perintah `omnitron kb ...`
- [common](./common.md) — primitif utilitas yang digunakan kb secara internal
