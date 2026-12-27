---
sidebar_position: 6
id: "id/utilities/kb"
slug: "/id/docs/utilities/kb"
title: "Basis Pengetahuan (kb)"
description: "Kerangka kerja basis pengetahuan — inteligensi kode + pencarian semantik."
locale: "id"
canonicalId: "utilities/kb"
canonicalSha256: "ce92c5823ed286c1"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Kerangka kerja basis pengetahuan untuk mengekstrak, mengindeks, dan
melakukan kueri inteligensi terstruktur dari basis kode TypeScript.
Menggerakkan server MCP Omnitron (`omnitron kb mcp`) sehingga agen dapat
bernalar tentang basis kode menggunakan primitif yang sama dengan bagian
stack lainnya.

Diverifikasi terhadap `packages/kb/src/`.

## Apa fungsinya {#what-it-does}

- **Mengekstrak** pengetahuan terstruktur (simbol, modul, pola,
  jebakan/gotcha, dokumen) dari paket TypeScript.
- **Mengindeks** hasil ekstraksi ke dalam penyimpanan hibrida teks penuh +
  semantik.
- **Melakukan kueri** dengan pertanyaan bahasa alami dan pencarian
  simbol/pola yang presisi.

Secara ujung ke ujung: dari file `.ts` di disk hingga jawaban "temukan
cara kanonik untuk melakukan X" dalam hitungan milidetik.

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
| **Symbol** | Class, interface, type, function, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Paket atau modul fitur | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Resep pengembangan kanonik | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Jebakan umum + peringatan kritis | "Jangan gunakan await di dalam @PostConstruct" |
| **Spec** | Dokumen spesifikasi | "Spesifikasi mesin pembayaran v0.2" |
| **Doc** | Markdown bentuk panjang | README, CONTRIBUTING, dokumen desain |

Setiap entri memiliki: id, type, name, summary, body, related (referensi
silang), source-location (file + baris).

## Konfigurasi per paket — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Setiap paket menyumbangkan aturan ekstraksinya sendiri dari file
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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` mengisi nilai default yang masuk akal (`symbols: true`,
sekumpulan dekorator standar, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). Penemuan (discovery) menelusuri workspace untuk setiap
`kb/kb.config.ts` dan pengindeks menggabungkan hasilnya ke penyimpanan
pusat.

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

→ [Halaman Omnitron MCP](../omnitron/mcp.md) membahas integrasi agen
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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Bentuk nilai kembaliannya mencerminkan respons alat MCP — lihat
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backend penyimpanan {#store-backends}

| Backend | Kapan digunakan | Catatan |
| ------- | ----- | ----- |
| **SurrealKV** (default) | Lokal pengguna tunggal | Berbasis file; bertahan saat restart |
| **SurrealDB** (jarak jauh) | Indeks tim bersama | Memerlukan instance SurrealDB yang berjalan |
| **In-memory** | CI / pengujian | Volatil |

Antarmuka penyimpanan (`IKbStore`) bersifat pluggable — metode upsert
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
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

`SurrealKbStore` (dari `@omnitron-dev/kb/surreal`) adalah satu-satunya
implementasi bawaan; implementasikan `IKbStore` untuk mengarahkan kb ke
penyimpanan pendukung mana pun yang Anda pilih.

## Pencarian hibrida {#hybrid-search}

Dua indeks per entri:

| Indeks | Driver | Kasus penggunaan |
| ----- | ------ | -------- |
| **BM25 full-text** | SurrealKV native | Pencocokan nama persis / parsial; kueri kata kunci |
| **Semantic embeddings** | Opsional (tergantung model yang dikonfigurasi) | Pertanyaan terbuka, parafrasa |

Kueri default menjalankan keduanya dan menggabungkan peringkatnya. Kueri
kata kunci murni berfungsi tanpa embedding; kueri sadar semantik
memerlukan model embedding yang terpasang.

### Penyiapan model embedding {#embedding-model-setup}

`KnowledgeBase` secara default menggunakan `NullEmbeddingProvider` (tanpa
vektor semantik). Untuk mengaktifkan pencarian semantik, teruskan penyedia
yang sebenarnya — penyedia embedding berada di subpath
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

Penyedia bawaan: `NullEmbeddingProvider` (default, juga diekspor dari
root paket), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, dan
`VoyageEmbeddingProvider`. Tanpa penyedia yang sebenarnya, pencarian
semantik tidak melakukan apa-apa (no-op) — pencarian teks penuh tetap
berfungsi.

## Penemuan (Discovery) {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` menjalankan ini secara internal selama `reindex()`.
Konstruktor menerima path ke spesifikasi lintas-komponen bawaan; metode
`discover(workspaceRoot)` menemukan setiap `kb/kb.config.ts` di workspace
tanpa Anda harus mencantumkannya secara manual.

## Kapan Anda menggunakannya secara langsung {#when-youd-use-this-directly}

- **Membangun server MCP kustom** dengan alat khusus proyek di atas
  basis kb standar.
- **Menghasilkan dokumentasi** secara terprogram dari entri KB.
- **UI pencarian internal** — salurkan kueri kb ke dalam kotak pencarian.
- **Laporan arsitektur** — lakukan kueri "apa yang bergantung pada
  titan-auth" untuk menghasilkan grafik dependensi.

Bagi sebagian besar pengguna, CLI `omnitron kb mcp` sudah cukup.

## Performa {#performance}

| Operasi | Waktu |
| -- | ---- |
| Mengindeks 1.000 file sumber (penuh) | ~10–30 detik |
| Pengindeksan ulang inkremental untuk 1 file yang berubah | ~50–200 ms |
| Kueri teks penuh | di bawah 10 ms |
| Kueri semantik (dengan embedding) | ~50–200 ms cold; di bawah 50 ms warm |
| Boot server MCP (cold) | ~1–3 detik |
| Pemanggilan alat MCP (warm) | ~10–50 ms |

Model embedding merupakan biaya dominan; sisanya hampir tanpa biaya.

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

Penyimpanan tersebut adalah artefak yang sama untuk melayani kueri manusia
maupun agen — tidak ada "API agen" yang terpisah.

## Lihat juga {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integrasi agen yang dibangun
  di atas paket ini
- [Omnitron / Basis pengetahuan CLI](../omnitron/cli.md#knowledge-base-mcp) —
  perintah `omnitron kb ...`
- [common](./common.md) — primitif utilitas yang digunakan kb secara internal
