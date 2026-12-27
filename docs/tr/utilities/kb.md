---
sidebar_position: 6
id: "tr/utilities/kb"
slug: "/tr/docs/utilities/kb"
title: "Bilgi Tabanı (kb)"
description: "Bilgi tabanı çatısı — kod istihbaratı ve anlamsal arama."
locale: "tr"
canonicalId: "utilities/kb"
canonicalSha256: "2ef79f704acf7e0d"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript kod tabanlarından yapılandırılmış bilgi çıkaran, indeksleyen ve sorgulayan bir bilgi tabanı çatısıdır. Ajanların kod tabanı üzerinde yığının geri kalanıyla aynı temel yapıları kullanarak akıl yürütebilmesi için Omnitron'un MCP sunucusuna (`omnitron kb mcp`) güç verir.

`packages/kb/src/` temel alınarak doğrulanmıştır.

## Ne yapar? {#what-it-does}

- TypeScript paketlerinden yapılandırılmış bilgiyi (semboller, modüller, örüntüler, tuzaklar, dokümanlar) **çıkarır**.
- Çıkarılan verileri hibrit tam metin + anlamsal depoda **indeksler**.
- Doğal dil soruları ve kesin sembol/örüntü aramalarıyla **sorgular**.

Diskteki `.ts` dosyalarından "X'i yapmanın kurallı yolunu bul" yanıtlarına kadar milisaniyeler içinde uçtan uca çalışır.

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

| Tür | Açıklama | Örnek |
| --- | -------- | ----- |
| **Symbol** | Sınıf, arayüz, tip, fonksiyon, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Paket veya özellik modülü | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Kurallı geliştirme tarifi | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Bilinen tuzak ve kritik uyarı | "@PostConstruct içinde await kullanmayın" |
| **Spec** | Teknik şartname belgesi | "Ödeme motoru şartnamesi v0.2" |
| **Doc** | Uzun biçimli Markdown | README, CONTRIBUTING, tasarım dokümanları |

Her girdi şu alanlara sahiptir: id, type, name, summary, body, related (çapraz referanslar), source-location (dosya + satır).

## Paket bazlı yapılandırma — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Her paket, kendi çıkarma kurallarını bir `kb/kb.config.ts` dosyasından sağlar:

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

`defineKnowledge` makul varsayılanları doldurur (`symbols: true`, standart bir dekoratör kümesi, `entryPoints: ['src/index.ts']`, `specs: './specs'`). Keşif mekanizması çalışma alanındaki her `kb/kb.config.ts` dosyasını tarar ve indeksleyici sonuçları merkezi depoda birleştirir.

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

→ [Omnitron MCP sayfası](../omnitron/mcp.md) ajan entegrasyonunu tüm ayrıntılarıyla ele alır.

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

Dönüş biçimleri MCP araç yanıtlarını yansıtır — bkz. [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Depo arka uçları {#store-backends}

| Arka Uç | Ne Zaman | Notlar |
| ------- | -------- | ------ |
| **SurrealKV** (varsayılan) | Yerel tek kullanıcılı | Dosya tabanlı; yeniden başlatmalarda kalıcıdır |
| **SurrealDB** (uzak) | Paylaşılan ekip indeksi | Çalışan bir SurrealDB örneği gerektirir |
| **Bellek içi (In-memory)** | CI / testler | Geçicidir |

Depo arayüzü (`IKbStore`) takılabilir yapıdadır — tipe özgü upsert yöntemleri ve hibrit bir `query` içerir:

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

`SurrealKbStore` (`@omnitron-dev/kb/surreal` alt yolundan) paketle birlikte sunulan tek uygulamadır; kb'yi tercih ettiğiniz herhangi bir arka uç deposuna yönlendirmek için `IKbStore` arayüzünü uygulayabilirsiniz. `@omnitron-dev/kb/surreal` ayrıca SurrealDB şemasını doğrudan başlatırken veya incelerken kullanılmak üzere `KB_SCHEMA` ve `getVectorIndexSchema(dimensions)` export'larını da sunar.

## Titan DI entegrasyonu ve alt yol export'ları {#titan-di-and-subpaths}

Titan üzerinde çalışan uygulamalar bilgi tabanını doğrudan `@omnitron-dev/kb/titan` üzerinden kaydedebilir:

```typescript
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
      dbPath: '~/.omnitron/kb.db',
      root: process.cwd(),
      autoIndex: true,
    }),
  ],
})
export class KbAppModule {}
```

`KnowledgeBaseModule.forRoot`; `KB_CONFIG`, `KB_STORE` (`SurrealKbStore` destekli) ve `KB_SERVICE` (`KnowledgeBaseService`) bileşenlerini tekil (singleton) olarak kaydeder.

Daha düşük seviyeli çıkarma ve şartname araçları, özel alt yollarda dışa aktarılır:

| Giriş noktası | Temel export'lar |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Hibrit arama {#hybrid-search}

Her girdi için iki indeks bulunur:

| İndeks | Sürücü | Kullanım alanı |
| ------ | ------ | -------------- |
| **BM25 tam metin** | SurrealKV yerleşik | Tam / kısmi ad eşleşmeleri; anahtar kelime sorguları |
| **Anlamsal gömmeler (embeddings)** | İsteğe bağlı (yapılandırılan modele bağlıdır) | Açık uçlu sorular, farklı ifadelerle aramalar |

Varsayılan sorgu her ikisini de çalıştırır ve sıralamaları birleştirir. Saf anahtar kelime sorguları gömme olmadan da çalışır; anlamsal farkındalığa sahip sorgular için bir gömme modelinin bağlanması gerekir.

### Gömme modeli kurulumu {#embedding-model-setup}

`KnowledgeBase` varsayılan olarak `NullEmbeddingProvider` kullanır (anlamsal vektörler olmadan). Anlamsal aramayı etkinleştirmek için gerçek bir sağlayıcı geçin — gömme sağlayıcıları `@omnitron-dev/kb/embeddings` alt yolunda bulunur:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Paketle sunulan sağlayıcılar: `NullEmbeddingProvider` (varsayılan, paket kökünden de dışa aktarılır), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` ve `VoyageEmbeddingProvider`. Gerçek bir sağlayıcı olmadan anlamsal arama etkisiz bir işlem (no-op) olur — tam metin arama çalışmaya devam eder.

## Keşif {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` bunu `reindex()` sırasında dahili olarak çalıştırır. Yapıcı (constructor), yerleşik kesişen (cross-cutting) şartnamelerin yolunu alır; `discover(workspaceRoot)` yöntemi ise çalışma alanındaki her `kb/kb.config.ts` dosyasını manuel olarak listelemenize gerek kalmadan bulur.

## Bunu ne zaman doğrudan kullanırsınız? {#when-youd-use-this-directly}

- **Özel bir MCP sunucusu oluştururken** — standart kb tabanı üzerine projeye özgü araçlar eklemek için.
- **Programatik olarak dokümantasyon üretirken** — KB girdilerinden otomatik doküman oluşturmak için.
- **Dahili arama arayüzünde** — kb sorgularını bir arama kutusuna yönlendirmek için.
- **Mimari raporlarda** — bağımlılık grafikleri oluşturmak amacıyla "titan-auth'a neler bağımlı?" şeklinde sorgular çalıştırmak için.

Çoğu kullanıcı için `omnitron kb mcp` CLI komutu yeterlidir.

## Performans {#performance}

| İşlem | Süre |
| ----- | ---- |
| 1.000 kaynak dosyayı indeksleme (tam) | ~10–30 sn |
| Değişen 1 dosyanın artımlı yeniden indekslenmesi | ~50–200 ms |
| Tam metin sorgusu | 10 ms altı |
| Anlamsal sorgu (gömmeler ile) | Soğuk ~50–200 ms; sıcak 50 ms altı |
| MCP sunucusu başlatma (soğuk) | ~1–3 sn |
| MCP araç çağrısı (sıcak) | ~10–50 ms |

Baskın maliyet gömme modelindedir; geri kalan işlemler neredeyse ücretsizdir.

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

Depo, hem insan hem de ajan sorgularına hizmet veren aynı yapıdır — ayrı bir "ajan API'si" yoktur.

## Ayrıca bkz. {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — bu paketin üzerine inşa edilmiş ajan entegrasyonu
- [Omnitron / CLI bilgi tabanı](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` komutları
- [common](./common.md) — kb'nin dahili olarak kullandığı yardımcı temel yapılar
