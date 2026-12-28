---
sidebar_position: 6
id: "tr/utilities/kb"
slug: "/tr/docs/utilities/kb"
title: "Bilgi Tabanı (kb)"
description: "Bilgi tabanı çatısı — kod zekâsı + anlamsal arama."
locale: "tr"
canonicalId: "utilities/kb"
canonicalSha256: "f2baf841bf6a5927"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript kod tabanlarından yapılandırılmış bilgi çıkarmak, dizinlemek ve
sorgulamak için bir bilgi tabanı çatısı. Ajanların, yığının geri kalanıyla
aynı temel yapı taşlarını kullanarak kod tabanı hakkında akıl yürütebilmesi
için Omnitron'un MCP sunucusuna (`omnitron kb mcp`) güç verir.

`packages/kb/src/` ile doğrulanmıştır.

## Ne yapar {#what-it-does}

- TypeScript paketlerinden yapılandırılmış bilgiyi (semboller, modüller,
  örüntüler, tuzaklar, dokümanlar) **çıkarır**.
- Çıkarılanları hibrit bir tam metin + anlamsal depoya **dizinler**.
- Doğal dil soruları ve kesin sembol/örüntü aramalarıyla **sorgular**.

Uçtan uca: diskteki `.ts` dosyalarından milisaniyeler içinde "X'i yapmanın
kurallı yolunu bul" yanıtlarına.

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

## Girdi türleri {#entry-types}

| Tür | Ne | Örnek |
| --- | -- | ----- |
| **Sembol** | Sınıf, arayüz, tip, fonksiyon, enum | `TitanError`, `IUserService`, `cuid()` |
| **Modül** | Paket veya özellik modülü | `titan-auth`, `omnitron/orchestrator` |
| **Örüntü** | Kurallı geliştirme tarifi | "service-rpc-module", "preset-infrastructure" |
| **Tuzak** | Bilinen tuzak + kritik uyarı | "@PostConstruct içinde await kullanmayın" |
| **Şartname** | Teknik şartname belgesi | "Ödemeler motoru şartnamesi v0.2" |
| **Doküman** | Uzun biçimli markdown | README, CONTRIBUTING, tasarım dokümanları |

Her girdide şunlar bulunur: id, type, name, summary, body, related (çapraz
referanslar), source-location (dosya + satır).

## Paket bazlı yapılandırma — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Her paket kendi çıkarma kurallarını bir `kb/kb.config.ts` dosyasından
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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` makul varsayılanları doldurur (`symbols: true`, standart bir
dekoratör kümesi, `entryPoints: ['src/index.ts']`, `specs: './specs'`). Keşif
süreci çalışma alanını her `kb/kb.config.ts` dosyası için tarar ve
dizinleyici sonuçları merkezi depoda birleştirir.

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

→ [Omnitron MCP sayfası](../omnitron/mcp.md) ajan entegrasyonunu eksiksiz
olarak ele alır.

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Dönüş biçimleri MCP araç yanıtlarını birebir yansıtır — bkz.
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Depo arka uçları {#store-backends}

| Arka uç | Ne zaman | Notlar |
| ------- | -------- | ------ |
| **SurrealKV** (varsayılan) | Yerel tek kullanıcı | Dosya tabanlı; yeniden başlatmalarda korunur |
| **SurrealDB** (uzak) | Paylaşımlı ekip dizini | Çalışan bir SurrealDB örneği gerektirir |
| **Bellek içi (In-memory)** | CI / testler | Geçicidir |

Depo arayüzü (`IKbStore`) takılabilir yapıdadır — türe özgü upsert
yöntemlerinin yanında hibrit bir `query` sunar:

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

`SurrealKbStore` (`@omnitron-dev/kb/surreal` içinden) paketle birlikte gelen
tek uygulamadır (`surrealdb` isteğe bağlı bir eş bağımlılıktır — `SurrealKbStore`
kullanırken yükleyin); kb'yi tercih ettiğiniz herhangi bir arka uç deposuna
yönlendirmek için `IKbStore` arayüzünü uygulayın. `@omnitron-dev/kb/surreal`,
SurrealDB şemasını doğrudan başlatırken veya incelerken kullanılmak üzere
`KB_SCHEMA` ve `getVectorIndexSchema(dimensions)` öğelerini de dışa aktarır.

## Titan DI entegrasyonu ve alt yol dışa aktarımları {#titan-di-and-subpaths}

Titan üzerinde çalışan uygulamalar bilgi tabanını doğrudan
`@omnitron-dev/kb/titan` aracılığıyla kaydedebilir:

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

`KnowledgeBaseModule.forRoot`, `KB_CONFIG`, `KB_STORE` (`SurrealKbStore`
destekli) ve `KB_SERVICE` (`KnowledgeBaseService`) öğelerini singleton olarak
kaydeder. Paket ayrıca `kb-extract` CLI ikili dosyasını içerir ve paket kökünden
`KnowledgeBase` ile birlikte `Indexer`'ı dışa aktarır.

Daha alt düzey çıkarma ve şartname araçları özel alt yollarda sunulur:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` ve paket bildirimi keşif yardımcıları |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Hibrit arama {#hybrid-search}

Girdi başına iki dizin:

| Dizin | Sürücü | Kullanım alanı |
| ----- | ------ | -------------- |
| **BM25 tam metin** | SurrealKV yerel | Tam / kısmi ad eşleşmeleri; anahtar kelime sorguları |
| **Anlamsal gömmeler (Semantic embeddings)** | İsteğe bağlı (yapılandırılan modele bağlı) | Açık uçlu sorular, farklı ifadelerle aramalar |

Varsayılan sorgu her ikisini de çalıştırır ve birleşik sıralama yapar. Yalnızca
anahtar kelime içeren sorgular gömmeler olmadan da çalışır; anlam odaklı
sorgular ise bağlı bir gömme modeli gerektirir.

### Gömme modeli kurulumu {#embedding-model-setup}

`KnowledgeBase` varsayılan olarak `NullEmbeddingProvider` kullanır (anlamsal
vektör yok). Anlamsal aramayı etkinleştirmek için gerçek bir sağlayıcı verin —
gömme sağlayıcıları `@omnitron-dev/kb/embeddings` alt yolunda bulunur:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Paketle gelen sağlayıcılar: `NullEmbeddingProvider` (varsayılan, paket kökünden
de dışa aktarılır), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` ve
`VoyageEmbeddingProvider`. Gerçek bir sağlayıcı olmadan anlamsal arama
etkisizdir — tam metin araması yine de çalışır.

## Keşif {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` bunu `reindex()` sırasında dahili olarak çalıştırır. Yapıcı,
yerleşik kesişen şartnamelerin yolunu alır; `discover(workspaceRoot)` yöntemi
ise çalışma alanındaki tüm `kb/kb.config.ts` dosyalarını sizin elle
listelemenize gerek kalmadan bulur.

## Bunu doğrudan ne zaman kullanırsınız {#when-youd-use-this-directly}

- **Özel bir MCP sunucusu oluşturma** — standart kb tabanının üzerine projeye
  özgü araçlar ekleme.
- **Programatik olarak dokümantasyon üretme** — KB girdilerinden doğrudan
  dokümantasyon oluşturma.
- **Dahili arama arayüzü** — kb sorgularını bir arama kutusuna bağlama.
- **Mimari raporlar** — bağımlılık grafikleri oluşturmak için
  "titan-auth'a neler bağımlı" şeklinde sorgulama yapma.

Çoğu kullanıcı için `omnitron kb mcp` CLI'ı yeterlidir.

## Performans {#performance}

| İşlem | Süre |
| ----- | ---- |
| 1 000 kaynak dosyasını dizinleme (tam) | ~10–30 sn |
| Değişen 1 dosyanın artımlı yeniden dizinlenmesi | ~50–200 ms |
| Tam metin sorgusu | 10 ms altı |
| Anlamsal sorgu (gömmelerle) | soğuk ~50–200 ms; sıcak 50 ms altı |
| MCP sunucusu açılışı (soğuk) | ~1–3 sn |
| MCP araç çağrısı (sıcak) | ~10–50 ms |

Gömme modeli baskın maliyettir; geri kalanı neredeyse sıfır maliyetlidir.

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

- [Omnitron / MCP](../omnitron/mcp.md) — bu paketin üzerine inşa edilmiş ajan
  enteegrasyonu
- [Omnitron / CLI bilgi tabanı](../omnitron/cli.md#knowledge-base-mcp) —
  `omnitron kb ...` komutları
- [common](./common.md) — kb'nin dahili olarak kullandığı yardımcı temel yapı
  taşları
