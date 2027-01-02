---
sidebar_position: 6
id: "uk/utilities/kb"
slug: "/uk/docs/utilities/kb"
title: "База знань (kb)"
description: "Фреймворк бази знань — аналіз коду та семантичний пошук."
locale: "uk"
canonicalId: "utilities/kb"
canonicalSha256: "6285db4021eb5376"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк бази знань для витягування, індексування та пошуку
структурованої інформації про кодові бази TypeScript. Забезпечує
роботу MCP-сервера Omnitron (`omnitron kb mcp`), завдяки чому агенти
можуть аналізувати кодову базу, використовуючи ті самі примітиви,
що й решта стеку.

Перевірено на відповідність до `packages/kb/src/`.

## Що він робить {#what-it-does}

- **Витягує** структуровані знання (символи, модулі, патерни,
  підводні камені, документацію) з пакетів TypeScript.
- **Індексує** витягнуті дані в гібридне повнотекстове та
  семантичне сховище.
- **Виконує запити** природною мовою, а також точний пошук
  за символами та патернами.

Повний цикл: від файлів `.ts` на диску до відповідей рівня
«знайди канонічний спосіб зробити X» за мілісекунди.

## Архітектура {#architecture}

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

## Типи записів {#entry-types}

| Тип | Що це | Приклад |
| ---- | ---- | ------- |
| **Symbol** | Клас, інтерфейс, тип, функція, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Пакет або функціональний модуль | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Канонічний рецепт розробки | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Відома пастка та критичне попередження | «Не використовуйте await усередині @PostConstruct» |
| **Spec** | Документ специфікації | «Специфікація платіжного рушія v0.2» |
| **CodeChunk** (`chunk`) | Фрагмент вихідного коду для пошуку/векторизації | Витягнутий фрагмент файлу/секції |

Записи `IKnowledgeEntry`, доступні для запитів, містять: `id`, `kind` (`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`), `module`, `title`, `content`, `tags` та `tokens` (`filePath` і `line` зберігаються в `ISymbolDoc`).

## Конфігурація на рівні пакета — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Кожен пакет додає власні правила витягування з файлу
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

`defineKnowledge` заповнює розумні типові значення (`symbols: true`,
стандартний набір декораторів, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` присутнє в типі конфігурації,
але не зчитується під час виявлення чи індексування у `v0.4.49`.)
Виявлення обходить робочий простір у пошуках кожного `kb/kb.config.ts`,
а індексатор об'єднує результати в центральному сховищі.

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

*(Примітка: `--watch` приймається парсером опцій CLI, а `IKbModuleConfig.watchMode`
існує в типі, проте режим спостереження не реалізовано у `v0.4.49` — `omnitron kb index`
виконує одне переіндексування та завершує роботу.)*

→ [Сторінка Omnitron MCP](../omnitron/mcp.md) детально описує
інтеграцію з агентами.

## Програмний API {#programmatic-api}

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

`KnowledgeBaseConfig` також приймає `builtinSpecs` та `usePrebuilt`. Зверніть увагу,
що `IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` та `IKbModuleConfig.additionalSpecs` оголошені
в типах, але позначені як `NOT IMPLEMENTED` у `v0.4.49`. Кореневі експорти
також включають `SpecsManager` і `SpecsParser`.

Формати відповідей збігаються з відповідями інструментів MCP — див.
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бекенди сховища {#store-backends}

| Бекенд | Коли використовувати | Примітки |
| ------- | -------------------- | -------- |
| **SurrealKV** (типово) | Локально для одного користувача | Файлове сховище; зберігає дані після перезапусків |
| **SurrealDB** (віддалений) | Спільний командний індекс | Потребує запущеного екземпляра SurrealDB |
| **In-memory** | CI / тести | Енергозалежне |

Інтерфейс сховища (`IKbStore`) є змінним — методи `upsert` для
конкретних типів плюс гібридний `query`:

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

`SurrealKbStore` (з `@omnitron-dev/kb/surreal`) — єдина реалізація,
що постачається з пакетом (`surrealdb` є необов'язковою peer-залежністю —
установіть її, якщо використовуєте `SurrealKbStore`); реалізуйте `IKbStore`,
щоб підключити kb до будь-якого бажаного сховища. `@omnitron-dev/kb/surreal`
також експортує `KB_SCHEMA` та `getVectorIndexSchema(dimensions)` для
безпосередньої ініціалізації або інспектування схеми SurrealDB.

## Інтеграція з Titan DI та експорти підшляхів {#titan-di-and-subpaths}

Застосунки на базі Titan можуть зареєструвати екземпляр `KnowledgeBase` або
`KnowledgeBaseService` через токени `@omnitron-dev/kb/titan` (`KB_CONFIG`,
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

:::note{title="Сумісність `KnowledgeBaseModule.forRoot` у `v0.4.49`"}
`@omnitron-dev/kb/titan` також експортує `KnowledgeBaseModule.forRoot(...)`,
який встановлює `module: 'KnowledgeBaseModule'` (рядок) замість конструктора класу.
`ModuleRegistry` у Titan вимагає конструктор класу в `DynamicModule.module`
(хоча Nexus підтримує об'єкти провайдерів `{ provide, useValue }`), тому
реєструйте `KnowledgeBase` / `SurrealKbStore` безпосередньо за допомогою
`[TOKEN, { useValue }]`, як показано вище.
:::

Пакет також постачає CLI-бінарник `kb-extract` та експортує `Indexer`,
`SpecsManager` і `SpecsParser` з кореня пакета поряд із
`KnowledgeBase`.

Нижньорівневі інструменти витягування та роботи зі специфікаціями
доступні через окремі підшляхи:

| Точка входу | Основні експорти |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` та допоміжні функції виявлення маніфестів пакетів |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Гібридний пошук {#hybrid-search}

Два шляхи пошуку в `SurrealKbStore.query()`:

| Шлях пошуку | Рушій | Сценарій використання |
| ----------- | ----- | --------------------- |
| **Фільтр підрядків** | `string::contains` у `spec`, `symbol`, `gotcha`, `pattern` | Нечутливий до регістру пошук за ключовими словами та точний/частковий пошук символів |
| **Семантичні ембединги** | Опційний HNSW косинусний KNN у `spec` (потребує `embeddingDimension` у `SurrealKbStore`) | Відкриті запитання, перефразування |

Типово `query()` виконує нечутливий до регістру пошук підрядків у `spec`,
`symbol`, `gotcha` та `pattern` (не в `chunk`), а потім опційно додає
дедупліковані збіги за косинусною подібністю HNSW зі `spec` без
комбінованого переранжування оцінок (у `v0.4.49` немає повнотекстового
індексу BM25). Чисто ключові запити працюють без ембедингів; для
семантичних збігів потрібні як провайдер ембедингів, так і відповідне
значення `embeddingDimension` у `SurrealKbStore`.

### Налаштування моделі ембедингів {#embedding-model-setup}

Типово `KnowledgeBase` використовує `NullEmbeddingProvider` (без семантичних
векторів). Щоб увімкнути семантичний пошук, передайте реального провайдера з
`@omnitron-dev/kb/embeddings` **та** задайте `embeddingDimension` у
`SurrealKbStore`, щоб `store.initialize()` створив векторний індекс HNSW:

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

Вбудовані провайдери: `NullEmbeddingProvider` (типовий, також експортується
з кореня пакета), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` та `VoyageEmbeddingProvider`. Без реального
провайдера семантичний пошук не виконується (no-op) — повнотекстовий пошук продовжує працювати.

## Виявлення {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` запускає це внутрішньо під час `reindex()`. Конструктор
приймає шлях до вбудованих наскрізних специфікацій; метод
`discover(workspaceRoot)` знаходить усі файли `kb/kb.config.ts` у
робочому просторі без необхідності перелічувати їх вручну.

## Коли варто використовувати це напряму {#when-youd-use-this-directly}

- **Створення власного MCP-сервера** зі специфічними для проєкту
  інструментами поверх стандартної бази kb.
- **Програмна генерація документації** із записів бази знань.
- **Внутрішній UI пошуку** — підключення запитів kb до поля пошуку.
- **Архітектурні звіти** — запити на кшталт «що залежить від titan-auth»
  для побудови графів залежностей.

Для більшості користувачів достатньо CLI-команди `omnitron kb mcp`.

## Продуктивність {#performance}

| Операція | Час |
| -- | --- |
| Індексування 1 000 вихідних файлів (повне) | ~10–30 с |
| Інкрементальне переіндексування 1 зміненого файлу | ~50–200 мс |
| Повнотекстовий запит | менше 10 мс |
| Семантичний запит (з ембедингами) | ~50–200 мс холодний; менше 50 мс теплий |
| Запуск MCP-сервера (холодний) | ~1–3 с |
| Виклик інструмента MCP (теплий) | ~10–50 мс |

Модель ембедингів є основною статтею витрат часу; усе інше виконується майже миттєво.

## Місце у стеку {#where-it-sits-in-the-stack}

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

Те саме сховище є єдиним артефактом, що обслуговує запити як людей,
так і агентів — без окремого «API для агентів».

## Дивіться також {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — інтеграція з агентами,
  побудована поверх цього пакета
- [Omnitron / CLI knowledge base](../omnitron/cli.md#knowledge-base-mcp) —
  команди `omnitron kb ...`
- [common](./common.md) — допоміжні примітиви, які kb використовує внутрішньо
