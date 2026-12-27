---
sidebar_position: 6
id: "tr/utilities/kb"
slug: "/tr/docs/utilities/kb"
title: "Bilgi Tabanı (kb)"
description: "Bilgi tabanı çerçevesi — kod zekâsı + anlamsal arama."
locale: "tr"
canonicalId: "utilities/kb"
canonicalSha256: "ce92c5823ed286c1"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript kod tabanlarından yapılandırılmış bilgi çıkarmak, indekslemek ve
sorgulamak için geliştirilmiş bir bilgi tabanı çerçevesidir. Omnitron'un MCP
sunucusuna (`omnitron kb mcp`) güç vererek ajanların kod tabanı üzerinde
yığının geri kalanıyla aynı temel bileşenleri kullanarak akıl yürütmesini
sağlar.

`packages/kb/src/` dizinine göre doğrulanmıştır.

## Ne işe yarar {#what-it-does}

- TypeScript paketlerinden yapılandırılmış bilgi (semboller, modüller,
  örüntüler, tuzaklar, dokümanlar) **çıkarır**.
- Çıkarılan bilgileri hibrit bir tam metin + anlamsal depoda
  **indeksler**.
- Doğal dil soruları ve kesin sembol/örüntü aramalarıyla
  **sorgular**.

Uçtan uca: diskteki `.ts` dosyalarından milisaniyeler içinde "X'i yapmanın
kurallı yolunu bul" yanıtlarına ulaşmanızı sağlar.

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
| **Sembol** | Sınıf, arayüz, tip, fonksiyon, enum | `TitanError`, `IUserService`, `cuid()` |
| **Modül** | Paket veya özellik modülü | `titan-auth`, `omnitron/orchestrator` |
| **Örüntü** | Kurallı geliştirme tarifi | "service-rpc-module", "preset-infrastructure" |
| **Tuzak (Gotcha)** | Bilinen tuzak + kritik uyarı | "@PostConstruct içinde await kullanmayın" |
| **Spesifikasyon (Spec)** | Spesifikasyon belgesi | "Ödeme motoru spesifikasyonu v0.2" |
| **Doküman (Doc)** | Uzun biçimli markdown | README, CONTRIBUTING, tasarım dokümanları |

Her kaydın şu alanları vardır: id, type, name, summary, body, related
(çapraz referanslar), source-location (dosya + satır).

## Paket başına yapılandırma — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Her paket kendi çıkarım kurallarını bir `kb/kb.config.ts` dosyası
üzerinden sağlar:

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

`defineKnowledge` mantıklı varsayılanları doldurur (`symbols: true`,
standart bir dekoratör kümesi, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). Keşif mekanizması çalışma alanını her
`kb/kb.config.ts` dosyası için tarar ve indeksleyici sonuçları
merkezi depoda birleştirir.

## Komut satırı (CLI) {#cli}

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

→ [Omnitron MCP sayfası](../omnitron/mcp.md) ajan entegrasyonunu tüm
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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Dönüş biçimleri MCP araç yanıtlarını yansıtır — bkz.
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Depolama arka uçları {#store-backends}

| Arka uç | Ne zaman | Notlar |
| ------- | -------- | ------ |
| **SurrealKV** (varsayılan) | Yerel tek kullanıcı | Dosya tabanlı; yeniden başlatmalarda korunur |
| **SurrealDB** (uzak) | Paylaşılan ekip indeksi | Çalışan bir SurrealDB örneği gerektirir |
| **In-memory** (bellek içi) | CI / testler | Geçicidir |

Depolama arayüzü (`IKbStore`) takıp çıkarılabilir yapıdadır — türe özgü
upsert yöntemleri ve hibrit bir `query` içerir:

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

`SurrealKbStore` (`@omnitron-dev/kb/surreal` içinden) paketle birlikte
sunulan tek uygulamadır; kb'yi tercih ettiğiniz herhangi bir depolama
arka ucuna yönlendirmek için `IKbStore` arayüzünü uygulayabilirsiniz.

## Hibrit arama {#hybrid-search}

Kayıt başına iki indeks bulunur:

| İndeks | Sürücü | Kullanım alanı |
| ------ | ------ | -------------- |
| **BM25 tam metin** | SurrealKV yerel | Tam / kısmi ad eşleşmeleri; anahtar kelime sorguları |
| **Anlamsal gömmeler (embeddings)** | İsteğe bağlı (yapılandırılan modele bağlıdır) | Açık uçlu sorular, farklı ifadelerle aramalar |

Varsayılan sorgu her ikisini de çalıştırır ve birleştirilmiş sıralama
uygular. Salt anahtar kelime sorguları gömme olmadan da çalışır; anlamsal
sorgular ise bağlı bir gömme modeli gerektirir.

### Gömme (embedding) modeli kurulumu {#embedding-model-setup}

`KnowledgeBase` varsayılan olarak `NullEmbeddingProvider` kullanır
(anlamsal vektörler üretilmez). Anlamsal aramayı etkinleştirmek için
gerçek bir sağlayıcı geçin — gömme sağlayıcıları
`@omnitron-dev/kb/embeddings` alt yolunda bulunur:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Paketle birlikte sunulan sağlayıcılar: `NullEmbeddingProvider` (varsayılan,
paket kökünden de dışa aktarılır), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` ve `VoyageEmbeddingProvider`. Gerçek bir
sağlayıcı olmadan anlamsal arama etkisiz (no-op) kalır — tam metin arama
ise çalışmaya devam eder.

## Keşif {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` bunu `reindex()` sırasında dahili olarak çalıştırır.
Yapıcı (constructor), yerleşik çapraz kesen spesifikasyonların yolunu
alır; `discover(workspaceRoot)` yöntemi ise çalışma alanındaki her
`kb/kb.config.ts` dosyasını sizin tek tek listelemenize gerek kalmadan
bulur.

## Doğrudan ne zaman kullanılır {#when-youd-use-this-directly}

- Standart kb tabanının üzerine projeye özgü araçlarla **özel bir MCP
  sunucusu oluşturmak**.
- KB kayıtlarından programatik olarak **dokümantasyon üretmek**.
- **Dahili arama arayüzü** — kb sorgularını bir arama kutusuna
  yönlendirmek.
- **Mimari raporlar** — bağımlılık grafikleri oluşturmak için
  "titan-auth'a ne bağımlı" gibi sorgular çalıştırmak.

Çoğu kullanıcı için `omnitron kb mcp` CLI komutu yeterlidir.

## Performans {#performance}

| İşlem | Süre |
| ----- | ---- |
| 1 000 kaynak dosyayı indeksleme (tam) | ~10–30 sn |
| Değişen 1 dosyanın artımlı yeniden indekslenmesi | ~50–200 ms |
| Tam metin sorgusu | 10 ms altı |
| Anlamsal sorgu (gömmelerle) | soğuk ~50–200 ms; sıcak 50 ms altı |
| MCP sunucusu açılışı (soğuk) | ~1–3 sn |
| MCP araç çağrısı (sıcak) | ~10–50 ms |

Baskın maliyet gömme modelindedir; geri kalanı neredeyse sıfır
maliyetlidir.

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

Depo, hem insan hem de ajan sorgularına hizmet veren aynı yapıdır — ayrı
bir "ajan API'si" yoktur.

## Ayrıca bakınız {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — bu paketin üzerine kurulu
  ajan entegrasyonu
- [Omnitron / CLI bilgi tabanı](../omnitron/cli.md#knowledge-base-mcp) —
  `omnitron kb ...` komutları
- [common](./common.md) — kb'nin dahili olarak kullandığı yardımcı
  temel bileşenler
