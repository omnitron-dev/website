---
sidebar_position: 6
id: "tr/utilities/kb"
slug: "/tr/docs/utilities/kb"
title: "Bilgi Tabanı (kb)"
description: "Bilgi tabanı çatısı — kod zekâsı + anlamsal arama."
locale: "tr"
canonicalId: "utilities/kb"
canonicalSha256: "4c1e780f4ca9c7db"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript kod tabanlarından yapılandırılmış bilgi çıkarmak, indekslemek ve
sorgulamak için geliştirilmiş bir bilgi tabanı çatısı.
Omnitron'un MCP sunucusuna (`omnitron kb mcp`) güç verir; böylece ajanlar,
yığının geri kalanının kullandığı aynı temel yapıları kullanarak kod tabanı
üzerinde akıl yürütebilir.

`packages/kb/src/` üzerinden doğrulanmıştır.

## Ne yapar {#what-it-does}

- TypeScript paketlerinden yapılandırılmış bilgi (semboller, modüller, kalıplar,
  tuzaklar, dokümanlar) **çıkarır**.
- Çıkarılan verileri hibrit bir tam metin + anlamsal depoda **indeksler**.
- Doğal dil soruları ve kesin sembol/kalıp aramalarıyla **sorgulama yapar**.

Uçtan uca: diskteki `.ts` dosyalarından milisaniyeler içinde "X'i yapmanın
standart yolu nedir" yanıtlarına kadar.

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
| **Symbol** | Sınıf, arayüz, tip, fonksiyon, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Paket veya özellik modülü | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Standart geliştirme tarifi | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Bilinen tuzak + kritik uyarı | "@PostConstruct içinde await kullanmayın" |
| **Spec** | Spesifikasyon belgesi | "Ödeme motoru spesifikasyonu v0.2" |
| **Doc** | Uzun biçimli markdown | README, CONTRIBUTING, tasarım dokümanları |

Her kayıt şu alanlara sahiptir: id, type, name, summary, body, related (çapraz
referanslar), source-location (dosya + satır).

## Paket başına yapılandırma — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Her paket, kendi çıkarma kurallarını bir `kb/kb.config.ts` dosyası üzerinden
sağlar:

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

`defineKnowledge` makul varsayılanları doldurur (`symbols: true`,
standart bir dekoratör kümesi, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` yapılandırma tipinde mevcuttur ancak `v0.4.45`
sürümünde keşif veya indeksleme tarafından okunmaz.) Keşif mekanizması çalışma
alanındaki her `kb/kb.config.ts` dosyasını tarar ve indeksleyici sonuçları
merkezi depoda birleştirir.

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

*(Not: `--watch` CLI seçenek ayrıştırması tarafından kabul edilir ve `IKbModuleConfig.watchMode`
tipte mevcuttur, ancak izleme modu `v0.4.45` sürümünde henüz uygulanmamıştır — `omnitron kb index`
tek seferlik yeniden indeksleme çalıştırır ve sonlanır.)*

→ Ajan entegrasyonunun tamamı için [Omnitron MCP sayfasına](../omnitron/mcp.md) bakın.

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

`KnowledgeBaseConfig` ayrıca `builtinSpecs` ve `usePrebuilt` seçeneklerini de kabul eder.
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` ve `IKbModuleConfig.additionalSpecs` alanlarının
tiplerde tanımlı olduğunu ancak `v0.4.45` sürümünde `NOT IMPLEMENTED` olarak işaretlendiğini unutmayın.
Kök dışa aktarımlar ayrıca `SpecsManager` ve `SpecsParser` bileşenlerini de içerir.

Dönüş biçimleri MCP araç yanıtlarıyla birebir örtüşür — bkz.
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Depolama arka uçları {#store-backends}

| Arka uç | Ne zaman | Notlar |
| ------- | -------- | ------ |
| **SurrealKV** (varsayılan) | Yerel tek kullanıcı | Dosya tabanlı; yeniden başlatmalarda kalıcıdır |
| **SurrealDB** (uzak) | Paylaşılan ekip indeksi | Çalışan bir SurrealDB örneği gerektirir |
| **Bellek içi (In-memory)** | CI / testler | Geçicidir |

Depo arayüzü (`IKbStore`) takılabilir yapıdadır — türe özgü
upsert metotları ve hibrit bir `query` içerir:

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

`SurrealKbStore` (`@omnitron-dev/kb/surreal` içinden), paketle birlikte gelen tek
uygulamadır (`surrealdb` isteğe bağlı bir eş bağımlılıktır — `SurrealKbStore` kullanırken
kurun); kb'yi tercih ettiğiniz herhangi bir depolama arka ucuna yönlendirmek için
`IKbStore` arayüzünü uygulayabilirsiniz. `@omnitron-dev/kb/surreal` ayrıca SurrealDB
şemasını doğrudan başlatırken veya incelerken kullanabileceğiniz `KB_SCHEMA` ve
`getVectorIndexSchema(dimensions)` öğelerini de dışa aktarır.

## Titan DI entegrasyonu ve alt yol dışa aktarımları {#titan-di-and-subpaths}

Titan üzerinde çalışan uygulamalar, `@omnitron-dev/kb/titan` belirteçleri (`KB_CONFIG`,
`KB_STORE`, `KB_SERVICE`) aracılığıyla bir `KnowledgeBase` veya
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

:::note{title="`v0.4.45` sürümünde `KnowledgeBaseModule.forRoot` uyumluluğu"}
`@omnitron-dev/kb/titan` ayrıca `KnowledgeBaseModule.forRoot(...)` metodunu da dışa aktarır;
bu metot, Nexus demet (tuple) sağlayıcıları olan bir sınıf modülü yerine string bir `module` adı
ve NestJS tarzı `{ provide, useValue }` sağlayıcı nesneleri döndürür. Titan'ın
`ModuleRegistry` yapısı bir sınıf yapıcısı ve Nexus sağlayıcı demetleri gerektirir; bu nedenle
yukarıda gösterildiği gibi `KnowledgeBase` / `SurrealKbStore` bileşenlerini doğrudan
`[TOKEN, { useValue }]` ile kaydedin.
:::

Paket ayrıca `kb-extract` CLI ikili dosyasını da içerir ve paket kökünden
`KnowledgeBase` ile birlikte `Indexer`, `SpecsManager` ve `SpecsParser`
sınıflarını dışa aktarır.

Daha alt düzey çıkarma ve spesifikasyon araçları ise özel alt yollarda
sunulur:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` ve paket bildirimi keşif yardımcıları |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Hibrit arama {#hybrid-search}

Her kayıt için iki indeks bulunur:

| İndeks | Sürücü | Kullanım alanı |
| ------ | ------ | -------------- |
| **BM25 tam metin** | SurrealKV yerleşik | Tam / kısmi ad eşleşmeleri; anahtar kelime sorguları |
| **Anlamsal embedding'ler** | İsteğe bağlı (yapılandırılan modele bağlıdır) | Açık uçlu sorular, farklı ifadelerle aramalar |

Varsayılan sorgu her ikisini de çalıştırır ve birleşik sıralama yapar. Yalnızca
anahtar kelime içeren sorgular embedding olmadan çalışır; anlamsal farkındalık
gerektiren sorgular için ise bir embedding modelinin bağlanması gerekir.

### Embedding modeli kurulumu {#embedding-model-setup}

`KnowledgeBase` varsayılan olarak `NullEmbeddingProvider` kullanır (anlamsal
vektörler yoktur). Anlamsal aramayı etkinleştirmek için gerçek bir sağlayıcı verin —
embedding sağlayıcıları `@omnitron-dev/kb/embeddings` alt yolunda yer alır:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Yerleşik sağlayıcılar: `NullEmbeddingProvider` (varsayılan, paket kökünden de
dışa aktarılır), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` ve
`VoyageEmbeddingProvider`. Gerçek bir sağlayıcı olmadan anlamsal arama
etkisiz işlem (no-op) olarak kalır — tam metin araması ise çalışmaya devam eder.

## Keşif {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` bunu `reindex()` sırasında dahili olarak çalıştırır.
Yapıcı metot, yerleşik çapraz kesen spesifikasyonların yolunu alır;
`discover(workspaceRoot)` metodu ise çalışma alanındaki her `kb/kb.config.ts`
dosyasını manuel olarak listelemenize gerek kalmadan bulur.

## Doğrudan ne zaman kullanılır {#when-youd-use-this-directly}

- Standart kb temeli üzerine projeye özgü araçlarla **özel bir MCP sunucusu oluşturmak**.
- KB kayıtlarından programatik olarak **dokümantasyon üretmek**.
- **Dahili arama arayüzü** — kb sorgularını bir arama kutusuna bağlamak.
- **Mimari raporlar** — bağımlılık grafikleri oluşturmak için "titan-auth'a neler bağımlı" şeklinde sorgular çalıştırmak.

Çoğu kullanıcı için `omnitron kb mcp` CLI komutu yeterlidir.

## Performans {#performance}

| İşlem | Süre |
| ----- | ---- |
| 1.000 kaynak dosyasını indeksleme (tam) | ~10–30 sn |
| Değişen 1 dosyanın artımlı yeniden indekslenmesi | ~50–200 ms |
| Tam metin sorgusu | 10 ms'nin altında |
| Anlamsal sorgu (embedding'ler ile) | ~50–200 ms soğuk; 50 ms'nin altında sıcak |
| MCP sunucusu başlatma (soğuk) | ~1–3 sn |
| MCP araç çağrısı (sıcak) | ~10–50 ms |

Baskın maliyet embedding modelidir; geri kalanı neredeyse sıfır maliyetlidir.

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

- [Omnitron / MCP](../omnitron/mcp.md) — bu paketin üzerine inşa edilmiş
  ajan entegrasyonu
- [Omnitron / CLI bilgi tabanı](../omnitron/cli.md#knowledge-base-mcp) —
  `omnitron kb ...` komutları
- [common](./common.md) — kb'nin dahili olarak kullandığı yardımcı temel yapılar
