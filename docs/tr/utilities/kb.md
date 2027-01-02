---
sidebar_position: 6
id: "tr/utilities/kb"
slug: "/tr/docs/utilities/kb"
title: "Bilgi Tabanı"
description: "Bilgi tabanı çatısı — kod zekâsı + anlamsal arama."
locale: "tr"
canonicalId: "utilities/kb"
canonicalSha256: "b2676b9caa170972"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript kod tabanlarından yapılandırılmış bilgi çıkarmak, indekslemek ve sorgulamak için kullanılan bir bilgi tabanı çatısıdır. Ajanların kod tabanı üzerinde yığının geri kalanıyla aynı temel yapıları kullanarak akıl yürütebilmesi için Omnitron'un MCP sunucusuna (`omnitron kb mcp`) güç verir.

`packages/kb/src/` ile doğrulanmıştır.

## Ne yapar {#what-it-does}

- TypeScript paketlerinden yapılandırılmış bilgiyi (semboller, modüller, örüntüler, tuzaklar, dokümanlar) **çıkarır**.
- Çıkarılan verileri hibrit bir tam metin + anlamsal depoya **indeksler**.
- Doğal dil soruları ve kesin sembol/örüntü aramalarıyla **sorgular**.

Uçtan uca: diskteki `.ts` dosyalarından milisaniyeler içinde "X'i yapmanın standart yolunu bul" yanıtlarına.

## Mimari {#architecture}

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

## Kayıt türleri {#entry-types}

| Tür | Nedir | Örnek |
| --- | ----- | ----- |
| **Sembol (Symbol)** | Sınıf, arayüz, tip, fonksiyon, enum | `TitanError`, `IUserService`, `cuid()` |
| **Modül (Module)** | Paket veya özellik modülü | `titan-auth`, `omnitron/orchestrator` |
| **Örüntü (Pattern)** | Standart geliştirme tarifi | "service-rpc-module", "preset-infrastructure" |
| **Tuzak (Gotcha)** | Bilinen tuzak + kritik uyarı | "@PostConstruct içinde await kullanmayın" |
| **Şartname (Spec)** | Teknik şartname belgesi | "Ödeme motoru şartnamesi v0.2" |
| **Doküman (Doc)** | Uzun biçimli markdown | README, CONTRIBUTING, tasarım dokümanları |

Her kaydın şu alanları vardır: id, type, name, summary, body, related (çapraz referanslar), source-location (dosya + satır).

## Paket bazlı yapılandırma — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Her paket kendi veri çıkarma kurallarını bir `kb/kb.config.ts` dosyası üzerinden sağlar:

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

`defineKnowledge`, makul varsayılanları (`symbols: true`, standart bir dekoratör kümesi, `entryPoints: ['src/index.ts']`, `specs: './specs'`) doldurur. (`relationships` yapılandırma tipinde yer alır ancak `v0.4.47` sürümünde keşif veya indeksleme tarafından okunmaz.) Keşif mekanizması tüm çalışma alanında `kb/kb.config.ts` dosyalarını tarar ve indeksleyici sonuçları merkezi depoda birleştirir.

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

*(Not: `--watch` CLI seçenek ayrıştırıcısı tarafından kabul edilir ve tipte `IKbModuleConfig.watchMode` mevcuttur, ancak izleme modu `v0.4.47` sürümünde henüz uygulanmamıştır — `omnitron kb index` tek seferlik bir yeniden indeksleme çalıştırır ve sonlanır.)*

→ [Omnitron MCP sayfası](../omnitron/mcp.md) ajan entegrasyonunu ayrıntılı olarak ele alır.

## Programatik API {#programmatic-api}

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

`KnowledgeBaseConfig` ayrıca `builtinSpecs` ve `usePrebuilt` seçeneklerini de kabul eder. `IQueryOptions.includeScores`, `IQueryResult.scores`, `IKbModuleConfig.watchMode` ve `IKbModuleConfig.additionalSpecs` alanlarının tiplerde tanımlandığını ancak `v0.4.47` sürümünde `NOT IMPLEMENTED` olarak işaretlendiğini unutmayın. Kök dışa aktarımlar ayrıca `SpecsManager` ve `SpecsParser` bileşenlerini de içerir.

Dönüş yapıları MCP araç yanıtlarını birebir yansıtır — bkz. [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Depo arka uçları {#store-backends}

| Arka Uç | Ne Zaman | Notlar |
| ------- | -------- | ------ |
| **SurrealKV** (varsayılan) | Yerel tek kullanıcı | Dosya tabanlıdır; yeniden başlatmalarda korunur |
| **SurrealDB** (uzak) | Paylaşımlı ekip indeksi | Çalışan bir SurrealDB örneği gerektirir |
| **In-memory** (Bellek içi) | CI / testler | Geçicidir |

Depo arayüzü (`IKbStore`) tak-çalıştır (pluggable) yapıdadır — türe özgü upsert metotları ve hibrit bir `query` metodu sunar:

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

`SurrealKbStore` (`@omnitron-dev/kb/surreal` içinden) paketle birlikte sunulan tek gerçeklemedir (`surrealdb` isteğe bağlı bir eş bağımlılıktır — `SurrealKbStore` kullanırken onu kurun); `kb`'yi tercih ettiğiniz herhangi bir arka uç depoya yönlendirmek için `IKbStore` arayüzünü uygulayabilirsiniz. `@omnitron-dev/kb/surreal`, SurrealDB şemasını doğrudan başlatırken veya incelerken kullanılmak üzere `KB_SCHEMA` ve `getVectorIndexSchema(dimensions)` dışa aktarımlarını da sağlar.

## Titan DI entegrasyonu ve alt yol dışa aktarımları {#titan-di-and-subpaths}

Titan üzerinde çalışan uygulamalar, `@omnitron-dev/kb/titan` token'ları (`KB_CONFIG`, `KB_STORE`, `KB_SERVICE`) aracılığıyla bir `KnowledgeBase` veya `KnowledgeBaseService` örneği kaydedebilir:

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

:::note{title="`v0.4.47` sürümünde `KnowledgeBaseModule.forRoot` uyumluluğu"}
`@omnitron-dev/kb/titan` ayrıca `module: 'KnowledgeBaseModule'` (bir dize) değerini bir sınıf yapıcısı yerine atayan `KnowledgeBaseModule.forRoot(...)` metodunu da dışa aktarır. Titan'ın `ModuleRegistry` bileşeni `DynamicModule.module` üzerinde bir sınıf yapıcısı gerektirir (Nexus `{ provide, useValue }` sağlayıcı nesnelerini desteklese de); bu nedenle yukarıda gösterildiği gibi `KnowledgeBase` / `SurrealKbStore` bileşenlerini doğrudan `[TOKEN, { useValue }]` ile kaydedin.
:::

Paket ayrıca `kb-extract` CLI ikili dosyasını da içerir ve paket kökünden `KnowledgeBase` ile birlikte `Indexer`, `SpecsManager` ve `SpecsParser` bileşenlerini dışa aktarır.

Daha alt seviye veri çıkarma ve şartname araçları özel alt yollarda sunulur:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` ve paket bildirimi keşif yardımcıları |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Hibrit arama {#hybrid-search}

Kayıt başına iki indeks:

| İndeks | Sürücü | Kullanım alanı |
| ------ | ------ | -------------- |
| **BM25 tam metin** | SurrealKV yerel | Tam / kısmi ad eşleşmeleri; anahtar kelime sorguları |
| **Anlamsal embedding'ler** | İsteğe bağlı (yapılandırılan modele bağlıdır) | Açık uçlu sorular, farklı ifadelerle aramalar |

Varsayılan sorgu her ikisini de çalıştırır ve birleşik sıralama yapar. Yalnızca anahtar kelimeye dayalı sorgular embedding olmadan çalışır; anlamsal farkındalığa sahip sorgular için bağlı bir embedding modeli gerekir.

### Embedding modeli kurulumu {#embedding-model-setup}

`KnowledgeBase` varsayılan olarak `NullEmbeddingProvider` kullanır (anlamsal vektör üretilmez). Anlamsal aramayı etkinleştirmek için gerçek bir sağlayıcı verin — embedding sağlayıcıları `@omnitron-dev/kb/embeddings` alt yolunda bulunur:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Paketle birlikte gelen sağlayıcılar: `NullEmbeddingProvider` (varsayılan, paket kökünden de dışa aktarılır), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` ve `VoyageEmbeddingProvider`. Gerçek bir sağlayıcı olmadan anlamsal arama etkisiz (no-op) kalır — tam metin araması ise çalışmaya devam eder.

## Keşif {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` bunu `reindex()` sırasında dahili olarak çalıştırır. Yapıcı metot yerleşik kesişen (cross-cutting) şartnamelerin yolunu alır; `discover(workspaceRoot)` metodu ise çalışma alanındaki tüm `kb/kb.config.ts` dosyalarını sizin manuel olarak listelemenize gerek kalmadan bulur.

## Doğrudan ne zaman kullanılır {#when-youd-use-this-directly}

- Standart kb tabanı üzerine projeye özel araçlarla **özel bir MCP sunucusu oluşturmak**.
- KB kayıtlarından programatik olarak **dokümantasyon üretmek**.
- **Dahili arama arayüzü** — kb sorgularını bir arama kutusuna yönlendirmek.
- **Mimari raporlar** — bağımlılık grafikleri oluşturmak için "titan-auth paketine neler bağımlı" şeklinde sorgular çalıştırmak.

Çoğu kullanıcı için `omnitron kb mcp` CLI komutu yeterlidir.

## Performans {#performance}

| İşlem | Süre |
| ----- | ---- |
| 1.000 kaynak dosyasını indeksleme (tam) | ~10–30 sn |
| Değişen 1 dosyanın artımlı yeniden indekslenmesi | ~50–200 ms |
| Tam metin sorgusu | 10 ms altı |
| Anlamsal sorgu (embedding ile) | soğuk başlangıçta ~50–200 ms; sıcak durumda 50 ms altı |
| MCP sunucusu açılışı (soğuk) | ~1–3 sn |
| MCP araç çağrısı (sıcak) | ~10–50 ms |

Baskın maliyet embedding modelidir; geri kalanı neredeyse maliyetsizdir.

## Yığındaki yeri {#where-it-sits-in-the-stack}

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

Depo hem insan hem de ajan sorgularına hizmet eden aynı yapıdır — ayrı bir "ajan API'si" yoktur.

## Ayrıca bkz. {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — bu paket üzerine inşa edilen ajan entegrasyonu
- [Omnitron / CLI bilgi tabanı](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` komutları
- [common](./common.md) — kb'nin dahili olarak kullandığı yardımcı temel yapılar
