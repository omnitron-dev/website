---
sidebar_position: 6
id: "uk/utilities/kb"
slug: "/uk/docs/utilities/kb"
title: "База знань (kb)"
description: "Фреймворк бази знань — аналіз коду та семантичний пошук."
locale: "uk"
canonicalId: "utilities/kb"
canonicalSha256: "2ef79f704acf7e0d"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк бази знань для витягування, індексування та пошуку структурованої інформації з кодових баз TypeScript. Забезпечує роботу MCP-сервера Omnitron (`omnitron kb mcp`), щоб агенти могли аналізувати кодову базу за допомогою тих самих примітивів, які використовує решта стеку.

Перевірено відповідно до `packages/kb/src/`.

## Можливості {#what-it-does}

- **Витягує** структуровані знання (символи, модулі, патерни, підводні камені, документацію) з пакетів TypeScript.
- **Індексує** витягнуті дані у гібридне сховище з повнотекстовим і семантичним пошуком.
- **Виконує запити** природною мовою та точний пошук за символами й патернами.

Повний цикл: від файлів `.ts` на диску до відповідей на кшталт «знайти канонічний спосіб виконати X» за мілісекунди.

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
| --- | ----- | ------- |
| **Символ** | Клас, інтерфейс, тип, функція, перелік (enum) | `TitanError`, `IUserService`, `cuid()` |
| **Модуль** | Пакет або функціональний модуль | `titan-auth`, `omnitron/orchestrator` |
| **Патерн** | Канонічний рецепт розробки | «service-rpc-module», «preset-infrastructure» |
| **Підводний камінь** | Відома пастка та критичне застереження | «Не використовуйте await усередині @PostConstruct» |
| **Специфікація** | Документ специфікації | «Специфікація платіжного рушія v0.2» |
| **Документ** | Розгорнута документація у Markdown | README, CONTRIBUTING, проєктна документація |

Кожен запис містить: id, type, name, summary, body, related (перехресні посилання), source-location (файл і рядок).

## Конфігурація на рівні пакета — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Кожен пакет надає власні правила витягування через файл `kb/kb.config.ts`:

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

`defineKnowledge` заповнює розумні значення за замовчуванням (`symbols: true`, стандартний набір декораторів, `entryPoints: ['src/index.ts']`, `specs: './specs'`). Механізм виявлення обходить робочу область у пошуках усіх файлів `kb/kb.config.ts`, а індексатор об'єднує результати в центральному сховищі.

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

→ На [сторінці Omnitron MCP](../omnitron/mcp.md) детально описано інтеграцію з агентами.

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Формати значень, що повертаються, відповідають відповідям інструментів MCP — див. [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бекенди сховища {#store-backends}

| Бекенд | Коли використовувати | Примітки |
| ------ | -------------------- | -------- |
| **SurrealKV** (за замовчуванням) | Локально для одного користувача | Файлове сховище; зберігає дані після перезапусків |
| **SurrealDB** (віддалений) | Спільний командний індекс | Потребує запущеного екземпляра SurrealDB |
| **In-memory** (у пам'яті) | CI / тести | Тимчасове |

Інтерфейс сховища (`IKbStore`) є змінним — він містить типізовані методи вставки й оновлення (upsert), а також гібридний метод `query`:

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

`SurrealKbStore` (із `@omnitron-dev/kb/surreal`) — єдина реалізація, що постачається з пакетом; реалізуйте `IKbStore`, щоб підключити kb до будь-якого бажаного сховища. Пакет `@omnitron-dev/kb/surreal` також експортує `KB_SCHEMA` та `getVectorIndexSchema(dimensions)` для безпосередньої ініціалізації або перевірки схеми SurrealDB.

## Інтеграція з Titan DI та експорти підшляхів {#titan-di-and-subpaths}

Застосунки, що працюють на Titan, можуть реєструвати базу знань безпосередньо через `@omnitron-dev/kb/titan`:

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

`KnowledgeBaseModule.forRoot` реєструє `KB_CONFIG`, `KB_STORE` (на базі `SurrealKbStore`) і `KB_SERVICE` (`KnowledgeBaseService`) як синглтони.

Низькорівневі інструменти для витягування даних і роботи зі специфікаціями доступні за окремими підшляхами:

| Точка входу | Основні експорти |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Гібридний пошук {#hybrid-search}

Для кожного запису створюються два індекси:

| Індекс | Драйвер | Сценарій використання |
| ------ | ------- | --------------------- |
| **Повнотекстовий BM25** | Вбудований у SurrealKV | Точні та часткові збіги імен; запити за ключовими словами |
| **Семантичні ембединги** | Опціональний (залежить від налаштованої моделі) | Відкриті запитання, перефразування |

Запит за замовчуванням виконує пошук за обома індексами та об'єднує ранжування результатів. Пошук суто за ключовими словами працює без ембедингів, а семантичні запити потребують підключеної моделі ембедингів.

### Налаштування моделі ембедингів {#embedding-model-setup}

`KnowledgeBase` за замовчуванням використовує `NullEmbeddingProvider` (без семантичних векторів). Щоб увімкнути семантичний пошук, передайте реального провайдера — провайдери ембедингів містяться на підшляху `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Доступні провайдери: `NullEmbeddingProvider` (за замовчуванням, також експортується з кореня пакета), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` і `VoyageEmbeddingProvider`. Без реального провайдера семантичний пошук не виконується (no-op), проте повнотекстовий пошук продовжує працювати.

## Виявлення {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` запускає це внутрішньо під час виклику `reindex()`. Конструктор приймає шлях до вбудованих наскрізних специфікацій; метод `discover(workspaceRoot)` знаходить усі файли `kb/kb.config.ts` у робочій області, тож вам не потрібно перелічувати їх вручну.

## Коли варто використовувати напряму {#when-youd-use-this-directly}

- **Створення власного MCP-сервера** зі специфічними для проєкту інструментами поверх стандартної бази kb.
- **Програмне генерування документації** на основі записів бази знань.
- **Внутрішній інтерфейс пошуку** — передача запитів до kb безпосередньо з поля пошуку.
- **Архітектурні звіти** — запити на кшталт «що залежить від titan-auth» для побудови графів залежностей.

Для більшості користувачів достатньо CLI-команди `omnitron kb mcp`.

## Продуктивність {#performance}

| Операція | Час |
| -------- | --- |
| Повне індексування 1 000 вихідних файлів | ~10–30 с |
| Інкрементальне переіндексування 1 зміненого файлу | ~50–200 мс |
| Повнотекстовий запит | менше 10 мс |
| Семантичний запит (з ембедингами) | ~50–200 мс холодний; менше 50 мс прогрітий |
| Запуск MCP-сервера (холодний) | ~1–3 с |
| Виклик інструменту MCP (прогрітий) | ~10–50 мс |

Основні витрати часу припадають на модель ембедингів; усе інше виконується майже миттєво.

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

Те саме сховище обслуговує запити як людей, так і агентів — окремого «API для агентів» немає.

## Див. також {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — інтеграція з агентами, побудована поверх цього пакета
- [Omnitron / CLI бази знань](../omnitron/cli.md#knowledge-base-mcp) — команди `omnitron kb ...`
- [common](./common.md) — допоміжні примітиви, які kb використовує внутрішньо
