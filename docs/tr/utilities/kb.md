---
sidebar_position: 6
id: "tr/utilities/kb"
slug: "/tr/docs/utilities/kb"
title: "Bilgi Tabanı (kb)"
description: "Bilgi tabanı çerçevesi — kod zekâsı + anlamsal arama."
locale: "tr"
canonicalId: "utilities/kb"
canonicalSha256: "6285db4021eb5376"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript kod tabanlarından yapılandırılmış bilgi çıkarmak, indekslemek ve
sorgulamak için geliştirilmiş bir bilgi tabanı çerçevesi. Omnitron'un MCP
sunucusuna (`omnitron kb mcp`) güç vererek ajanların, yığının geri kalanının
kullandığı temel yapı taşlarıyla kod tabanı hakkında akıl yürütmesini sağlar.

`packages/kb/src/` ile doğrulanmıştır.

## Ne yapar {#what-it-does}

- TypeScript paketlerinden yapılandırılmış bilgiyi (semboller, modüller,
  örüntüler, kritik tuzaklar, belgeler) **çıkarır**.
- Çıkarılan verileri hibrit tam metin + anlamsal bir depoda **indeksler**.
- Doğal dil soruları ve kesin sembol/örüntü aramalarıyla **sorgular**.

Uçtan uca: diskteki `.ts` dosyalarından milisaniyeler içinde "X'i yapmanın
standart yolunu bul" yanıtlarına.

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

| Tür | Açıklama | Örnek |
| --- | -------- | ----- |
| **Symbol** | Sınıf, arayüz, tür, fonksiyon, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Paket veya özellik modülü | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Standart geliştirme tarifi | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Bilinen tuzak + kritik uyarı | "@PostConstruct içinde await kullanmayın" |
| **Spec** | Teknik şartname belgesi | "Ödeme motoru teknik şartnamesi v0.2" |
| **CodeChunk** (`chunk`) | Arama/gömme (embedding) için kaynak kod parçası | Çıkarılmış dosya/bölüm kesiti |

Sorgulanabilir `IKnowledgeEntry` kayıtları şunları içerir: `id`, `kind` (`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`), `module`, `title`, `content`, `tags` ve `tokens` (`filePath` ve `line` alanları `ISymbolDoc` üzerinde saklanır).

## Paket bazlı yapılandırma — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Her paket, kendi çıkarma kurallarını bir `kb/kb.config.ts` dosyası üzerinden
tanımlar:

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

`defineKnowledge` makul varsayılanları doldurur (`symbols: true`, standart bir
dekoratör kümesi, `entryPoints: ['src/index.ts']`, `specs: './specs'`).
(`relationships` yapılandırma türünde mevcuttur ancak `v0.4.49` sürümünde keşif
veya indeksleme tarafından okunmaz.) Keşif mekanizması çalışma alanındaki tüm
`kb/kb.config.ts` dosyalarını tarar ve indeksleyici sonuçları merkezi depoda
birleştirir.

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

*(Not: `--watch` seçeneği CLI argüman ayrıştırması tarafından kabul edilir ve
`IKbModuleConfig.watchMode` tür üzerinde tanımlıdır; ancak `v0.4.49` sürümünde
izleme modu uygulanmamıştır — `omnitron kb index` tek bir yeniden indeksleme
çalıştırır ve sonlanır.)*

→ [Omnitron MCP sayfası](../omnitron/mcp.md), ajan entegrasyonunu tüm
ayrıntılarıyla ele alır.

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
const moduleInfo = await kb.getModule('titan-auth');       // config.module from kb/kb.config.ts
const deps       = await kb.getDependencies('titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` ayrıca `builtinSpecs` ve `usePrebuilt` seçeneklerini de
kabul eder. `IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` ve `IKbModuleConfig.additionalSpecs` alanlarının
türlerde tanımlandığını ancak `v0.4.49` sürümünde `NOT IMPLEMENTED` olarak
işaretlendiğini unutmayın. Kök dışa aktarımlar arasında `SpecsManager` ve
`SpecsParser` da yer alır.

Dönüş yapıları MCP araç yanıtlarıyla birebir örtüşür — bkz.
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Depolama arka uçları {#store-backends}

| Arka uç | Ne zaman | Notlar |
| ------- | -------- | ------ |
| **SurrealKV** (varsayılan) | Yerel tek kullanıcı | Dosya tabanlı; yeniden başlatmalarda kalıcıdır |
| **SurrealDB** (uzak) | Paylaşılan ekip indeksi | Çalışan bir SurrealDB örneği gerektirir |
| **In-memory** | CI / testler | Geçici |

Depo arayüzü (`IKbStore`) takılabilir yapıdadır — türe özgü upsert yöntemleri
ile birlikte hibrit bir `query` sunar:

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

`SurrealKbStore` (`@omnitron-dev/kb/surreal` içinden), paketle birlikte sunulan
tek gerçeklemedir (`surrealdb` isteğe bağlı bir eş bağımlılıktır —
`SurrealKbStore` kullanırken yükleyin); kb'yi tercih ettiğiniz herhangi bir arka
uç depoya yönlendirmek için `IKbStore` arayüzünü uygulayabilirsiniz.
`@omnitron-dev/kb/surreal`, SurrealDB şemasını doğrudan başlatmak veya incelemek
için `KB_SCHEMA` ve `getVectorIndexSchema(dimensions)` bileşenlerini de dışa
aktarır.

## Titan DI entegrasyonu ve alt yol dışa aktarımları {#titan-di-and-subpaths}

Titan üzerinde çalışan uygulamalar, `@omnitron-dev/kb/titan` belirteçleri
(`KB_CONFIG`, `KB_STORE`, `KB_SERVICE`) aracılığıyla bir `KnowledgeBase` veya
`KnowledgeBaseService` örneği kaydedebilir:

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

:::note{title="`v0.4.49` sürümünde `KnowledgeBaseModule.forRoot` uyumluluğu"}
`@omnitron-dev/kb/titan` ayrıca `KnowledgeBaseModule.forRoot(...)` yöntemini de
dışa aktarır; bu yöntem `module` alanını bir sınıf yapıcısı yerine
`'KnowledgeBaseModule'` (bir dize) olarak ayarlar. Titan'ın `ModuleRegistry`
bileşeni `DynamicModule.module` üzerinde bir sınıf yapıcısı gerektirir (Nexus
`{ provide, useValue }` sağlayıcı nesnelerini desteklese de); bu nedenle
yukarıda gösterildiği gibi `KnowledgeBase` / `SurrealKbStore` bileşenlerini
doğrudan `[TOKEN, { useValue }]` ile kaydedin.
:::

Paket ayrıca `kb-extract` CLI ikili dosyasını içerir ve `KnowledgeBase` ile
birlikte paket kökünden `Indexer`, `SpecsManager` ve `SpecsParser` sınıflarını
dışa aktarır.

Daha düşük seviyeli çıkarma ve teknik şartname araçları özel alt yollar
üzerinden sunulur:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` ve paket bildirimi keşif yardımcıları |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Hibrit arama {#hybrid-search}

`SurrealKbStore.query()` içindeki iki arama yolu:

| Arama yolu | Sürücü | Kullanım senaryosu |
| ----------- | ------ | ------------------ |
| **Alt dize filtresi** | `spec`, `symbol`, `gotcha`, `pattern` üzerinde `string::contains` | Büyük/küçük harf duyarsız anahtar kelime ve tam/kısmi sembol eşleşmeleri |
| **Anlamsal gömmeler** | `spec` üzerinde isteğe bağlı HNSW kosinüs KNN (`SurrealKbStore` üzerinde `embeddingDimension` gerektirir) | Açık uçlu sorular, farklı ifadelerle aramalar |

Varsayılan olarak `query()`, `spec`, `symbol`, `gotcha` ve `pattern` üzerinde
(`chunk` hariç) büyük/küçük harf duyarsız alt dize eşleştirmesi çalıştırır;
ardından birleşik puan yeniden sıralaması olmadan `spec` üzerinden
tekilleştirilmiş HNSW kosinüs benzerliği eşleşmelerini isteğe bağlı olarak ekler
(`v0.4.49` sürümünde BM25 tam metin indeksi yoktur). Salt anahtar kelime
sorguları gömme olmadan da çalışır; anlamsal eşleşmeler ise hem bir gömme
sağlayıcısı hem de `SurrealKbStore` üzerinde eşleşen bir `embeddingDimension`
değeri gerektirir.

### Gömme modeli kurulumu {#embedding-model-setup}

`KnowledgeBase` varsayılan olarak `NullEmbeddingProvider` kullanır (anlamsal
vektör üretmez). Anlamsal aramayı etkinleştirmek için `@omnitron-dev/kb/embeddings`
altından gerçek bir sağlayıcı geçin **ve** `store.initialize()` çağrısının HNSW
vektör indeksini oluşturabilmesi için `SurrealKbStore` üzerinde
`embeddingDimension` değerini ayarlayın:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const store = new SurrealKbStore({
  url:                'surrealkv://./.omnitron/kb.db',
  embeddingDimension: embeddings.dimension,
});

const kb = new KnowledgeBase({ store, root: process.cwd(), embeddings });
```

Paketle birlikte gelen sağlayıcılar: `NullEmbeddingProvider` (varsayılan, paket
kökünden de dışa aktarılır), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` ve `VoyageEmbeddingProvider`. Gerçek bir sağlayıcı
olmadan anlamsal arama etkisiz kalır — tam metin araması ise çalışmaya devam
eder.

## Keşif {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` bunu `reindex()` sırasında dahili olarak çalıştırır. Yapıcı
metot yerleşik kesişen teknik şartnamelerin yolunu alır; `discover(workspaceRoot)`
yöntemi ise manuel olarak listelemenize gerek kalmadan çalışma alanındaki her
`kb/kb.config.ts` dosyasını bulur.

## Doğrudan ne zaman kullanılır {#when-youd-use-this-directly}

- Standart kb tabanı üzerine projeye özel araçlarla **özel bir MCP sunucusu
  oluşturmak**.
- KB kayıtlarından programatik olarak **dokümantasyon üretmek**.
- **Dahili arama arayüzü** — kb sorgularını bir arama kutusuna bağlamak.
- **Mimari raporlar** — bağımlılık grafikleri oluşturmak için
  "titan-auth'a neler bağımlı" gibi sorgular çalıştırmak.

Çoğu kullanıcı için `omnitron kb mcp` CLI komutu yeterlidir.

## Performans {#performance}

| İşlem | Süre |
| ----- | ---- |
| 1.000 kaynak dosyasını indeksleme (tam) | ~10–30 sn |
| Değişen 1 dosyayı artımlı yeniden indeksleme | ~50–200 ms |
| Tam metin sorgusu | 10 ms altı |
| Anlamsal sorgu (gömmelerle) | ~50–200 ms soğuk; 50 ms altı sıcak |
| MCP sunucu başlatma (soğuk) | ~1–3 sn |
| MCP araç çağrısı (sıcak) | ~10–50 ms |

Baskın maliyet gömme modelidir; geri kalanı neredeyse sıfır maliyetlidir.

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

Depo, hem insan hem de ajan sorgularına hizmet veren aynı yapıdır — ayrı bir
"ajan API'si" yoktur.

## Ayrıca bkz. {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — bu paket üzerine kurulu ajan
  enteegrasyonu
- [Omnitron / CLI bilgi tabanı](../omnitron/cli.md#knowledge-base-mcp) —
  `omnitron kb ...` komutları
- [common](./common.md) — kb'nin dahili olarak kullandığı yardımcı temel yapılar
