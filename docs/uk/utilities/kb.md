---
sidebar_position: 6
id: "uk/utilities/kb"
slug: "/uk/docs/utilities/kb"
title: "База знань (kb)"
description: "Фреймворк бази знань — аналіз коду та семантичний пошук."
locale: "uk"
canonicalId: "utilities/kb"
canonicalSha256: "0312be93dffa262a"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк бази знань для витягування, індексування та
запитування структурованих відомостей із кодових баз TypeScript.
Забезпечує роботу MCP-сервера Omnitron (`omnitron kb mcp`), завдяки чому агенти можуть
аналізувати кодову базу за допомогою тих самих примітивів, які використовує решта
стеку.

Перевірено за `packages/kb/src/`.

## Що він робить {#what-it-does}

- **Витягує** структуровані знання (символи, модулі, патерни,
  підводні камені, документацію) з пакетів TypeScript.
- **Індексує** витягнуті дані в гібридне сховище з повнотекстовим
  і семантичним пошуком.
- **Виконує запити** природною мовою та точний
  пошук за символами й патернами.

Наскрізний цикл: від файлів `.ts` на диску до відповідей на кшталт
«знайти канонічний спосіб зробити X» за мілісекунди.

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
| **Символ** | Клас, інтерфейс, тип, функція, enum | `TitanError`, `IUserService`, `cuid()` |
| **Модуль** | Пакет або функціональний модуль | `titan-auth`, `omnitron/orchestrator` |
| **Патерн** | Канонічний рецепт розробки | «service-rpc-module», «preset-infrastructure» |
| **Підводний камінь** | Відома пастка + критичне попередження | «Не використовуйте await усередині @PostConstruct» |
| **Специфікація** | Документ специфікації | «Специфікація платіжного рушія v0.2» |
| **Документ** | Розгорнутий markdown | README, CONTRIBUTING, проєктна документація |

Кожен запис містить: id, type, name, summary, body, related (перехресні
посилання), source-location (файл + рядок).

## Конфігурація на рівні пакета — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Кожен пакет визначає власні правила витягування знань у файлі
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

`defineKnowledge` підставляє розумні усталені значення (`symbols: true`,
стандартний набір декораторів, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (Поле `relationships` присутнє в типі конфігурації, але не
зчитується під час виявлення чи індексування у версії `v0.4.46`.) Механізм виявлення обходить робочу область у пошуках
кожного `kb/kb.config.ts`, а індексатор об’єднує результати в центральному
сховищі.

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

*(Примітка: `--watch` приймається під час розбору параметрів CLI, а `IKbModuleConfig.watchMode`
існує в типі, але режим спостереження не реалізовано у `v0.4.46` — `omnitron kb index`
виконує одноразове переіндексування та завершує роботу.)*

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const deps       = await kb.getDependencies('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` також приймає `builtinSpecs` та `usePrebuilt`. Зверніть увагу, що
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` та `IKbModuleConfig.additionalSpecs` оголошені
в типах, але позначені як `NOT IMPLEMENTED` у `v0.4.46`. Кореневі експорти також
включають `SpecsManager` та `SpecsParser`.

Формати значень, що повертаються, повторюють відповіді інструментів MCP — див.
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бекенди сховища {#store-backends}

| Бекенд | Коли використовувати | Примітки |
| ------- | ---- | ----- |
| **SurrealKV** (усталено) | Локально для одного користувача | Файлове сховище; зберігає дані після перезапуску |
| **SurrealDB** (віддалений) | Спільний індекс команди | Потребує запущеного екземпляра SurrealDB |
| **In-memory** | CI / тести | Тимчасове |

Інтерфейс сховища (`IKbStore`) є змінним — методи оновлення/вставлення (upsert)
для конкретних типів плюс гібридний `query`:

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

`SurrealKbStore` (з `@omnitron-dev/kb/surreal`) — єдина
реалізація у комплекті (`surrealdb` є опційною peer-залежністю — установіть її,
якщо використовуєте `SurrealKbStore`); реалізуйте `IKbStore`, щоб під’єднати kb до
будь-якого бажаного сховища. `@omnitron-dev/kb/surreal` також експортує `KB_SCHEMA`
та `getVectorIndexSchema(dimensions)` для безпосередньої ініціалізації або перевірки
схеми SurrealDB.

## Інтеграція з Titan DI та експорти підшляхів {#titan-di-and-subpaths}

Застосунки, що працюють на Titan, можуть реєструвати екземпляр `KnowledgeBase` або
`KnowledgeBaseService` за допомогою токенів `@omnitron-dev/kb/titan` (`KB_CONFIG`,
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

:::note{title="Сумісність `KnowledgeBaseModule.forRoot` у `v0.4.46`"}
`@omnitron-dev/kb/titan` також експортує `KnowledgeBaseModule.forRoot(...)`, який
повертає рядкову назву `module` і об’єкти провайдерів у стилі NestJS
`{ provide, useValue }` замість класу модуля з кортежами провайдерів Nexus.
`ModuleRegistry` у Titan вимагає конструктор класу та кортежі провайдерів Nexus,
тому реєструйте `KnowledgeBase` / `SurrealKbStore` безпосередньо через `[TOKEN, { useValue }]`,
як показано вище.
:::

Пакет також постачає виконуваний файл CLI `kb-extract` і експортує `Indexer`,
`SpecsManager` та `SpecsParser` з кореня пакета поряд із
`KnowledgeBase`.

Низькорівневі інструменти витягування та роботи зі специфікаціями доступні через окремі
підшляхи:

| Точка входу | Ключові експорти |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` та допоміжні функції виявлення маніфестів пакетів |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Гібридний пошук {#hybrid-search}

Два індекси на кожен запис:

| Індекс | Драйвер | Сценарій використання |
| ----- | ------ | -------- |
| **Повнотекстовий BM25** | Вбудований SurrealKV | Точні / часткові збіги імен; запити за ключовими словами |
| **Семантичні ембединги** | Опційний (залежить від налаштованої моделі) | Відкриті запитання, перефразування |

Усталений запит запускає обидва індекси та комбінує ранжування результатів.
Суто ключові запити працюють без ембедингів; семантичні запити потребують
під’єднаної моделі ембедингів.

### Налаштування моделі ембедингів {#embedding-model-setup}

`KnowledgeBase` усталено використовує `NullEmbeddingProvider` (без семантичних
векторів). Щоб увімкнути семантичний пошук, передайте реальний провайдер —
провайдери ембедингів містяться на підшляху `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Провайдери у комплекті: `NullEmbeddingProvider` (усталений, також експортується
з кореня пакета), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` та `VoyageEmbeddingProvider`. Без
реального провайдера семантичний пошук не виконує жодних дій — повнотекстовий пошук продовжує працювати.

## Виявлення {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` виконує це внутрішньо під час `reindex()`. Конструктор
приймає шлях до вбудованих наскрізних специфікацій; метод
`discover(workspaceRoot)` знаходить усі `kb/kb.config.ts` у
робочій області без потреби перелічувати їх вручну.

## Коли варто використовувати це напряму {#when-youd-use-this-directly}

- **Створення власного MCP-сервера** зі специфічними для проєкту інструментами
  поверх стандартної бази kb.
- **Програмна генерація документації** із записів бази знань.
- **Внутрішній інтерфейс пошуку** — передача запитів до kb із поля пошуку.
- **Архітектурні звіти** — запити на кшталт «що залежить від titan-auth»
  для побудови графів залежностей.

Для більшості користувачів достатньо CLI `omnitron kb mcp`.

## Продуктивність {#performance}

| Операція | Час |
| -- | ---- |
| Повне індексування 1 000 вихідних файлів | ~10–30 с |
| Інкрементне переіндексування 1 зміненого файлу | ~50–200 мс |
| Повнотекстовий запит | менше 10 мс |
| Семантичний запит (з ембедингами) | ~50–200 мс холодний; менше 50 мс теплий |
| Запуск MCP-сервера (холодний) | ~1–3 с |
| Виклик інструмента MCP (теплий) | ~10–50 мс |

Основну вартість становить модель ембедингів; усе інше виконується майже миттєво.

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

Це сховище є єдиним артефактом, що обслуговує як запити людей, так і запити
агентів — без окремого «агентського API».

## Дивіться також {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — інтеграція з агентами,
  побудована поверх цього пакета
- [Omnitron / База знань CLI](../omnitron/cli.md#knowledge-base-mcp) —
  команди `omnitron kb ...`
- [common](./common.md) — утилітарні примітиви, які kb використовує внутрішньо
