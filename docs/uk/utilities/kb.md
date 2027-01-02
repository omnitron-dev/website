---
sidebar_position: 6
id: "uk/utilities/kb"
slug: "/uk/docs/utilities/kb"
title: "База знань (kb)"
description: "Фреймворк бази знань — аналіз коду та семантичний пошук."
locale: "uk"
canonicalId: "utilities/kb"
canonicalSha256: "b2676b9caa170972"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк бази знань для витягування, індексування та
виконання запитів до структурованих знань із кодових баз TypeScript.
Забезпечує роботу MCP-сервера Omnitron (`omnitron kb mcp`), щоб агенти могли
аналізувати кодову базу, використовуючи ті самі примітиви, що й решта
стеку.

Перевірено відповідно до `packages/kb/src/`.

## Що він робить {#what-it-does}

- **Витягує** структуровані знання (символи, модулі, патерни,
  підводні камені, документацію) з пакетів TypeScript.
- **Індексує** витягнуті дані в гібридне повнотекстове + семантичне
  сховище.
- **Виконує запити** з питаннями природною мовою та точним
  пошуком символів і патернів.

Наскрізно: від файлів `.ts` на диску до відповідей «знайди канонічний спосіб
зробити X» за мілісекунди.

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
| **Gotcha** | Відома пастка + критичне попередження | "Don't await inside @PostConstruct" |
| **Spec** | Документ специфікації | "Payments engine spec v0.2" |
| **Doc** | Розгорнутий markdown | README, CONTRIBUTING, проєктна документація |

Кожен запис має: id, type, name, summary, body, related (перехресні
посилання), source-location (файл + рядок).

## Конфігурація на рівні пакета — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Кожен пакет надає власні правила витягування з файлу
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

`defineKnowledge` заповнює розумні значення за замовчуванням (`symbols: true`,
стандартний набір декораторів, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (Властивість `relationships` присутня в типі конфігурації,
але не зчитується під час виявлення чи індексування у `v0.4.47`.) Виявлення обходить робочу область у пошуках
кожного `kb/kb.config.ts`, а індексатор об'єднує результати в центральне
сховище.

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

*(Примітка: `--watch` приймається парсером параметрів CLI, а `IKbModuleConfig.watchMode`
існує в типі, але режим спостереження не реалізований у `v0.4.47` — `omnitron kb index`
виконує одноразову переіндексацію та завершує роботу.)*

→ [Сторінка Omnitron MCP](../omnitron/mcp.md) детально описує інтеграцію
з агентами.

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
в типах, але позначені як `NOT IMPLEMENTED` у `v0.4.47`. Кореневі експорти також
включають `SpecsManager` та `SpecsParser`.

Формати відповідей дзеркально відображають відповіді інструментів MCP — див.
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бекенди сховища {#store-backends}

| Бекенд | Коли використовувати | Примітки |
| ------- | ---- | ----- |
| **SurrealKV** (за замовчуванням) | Локально для одного користувача | На основі файлів; зберігається між перезапусками |
| **SurrealDB** (віддалений) | Спільний командний індекс | Потребує запущеного екземпляра SurrealDB |
| **In-memory** | CI / тести | Тимчасовий (у пам'яті) |

Інтерфейс сховища (`IKbStore`) є підключним — містить методи upsert для конкретних типів
та гібридний метод `query`:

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

`SurrealKbStore` (з `@omnitron-dev/kb/surreal`) є єдиною
постачуваною реалізацією (`surrealdb` є необов'язковою peer-залежністю — встановіть її
під час використання `SurrealKbStore`); реалізуйте `IKbStore`, щоб спрямувати kb до будь-якого
бажаного сховища. `@omnitron-dev/kb/surreal` також експортує `KB_SCHEMA`
та `getVectorIndexSchema(dimensions)` для безпосередньої ініціалізації або інспектування
схеми SurrealDB.

## Інтеграція з Titan DI та експорти підшляхів {#titan-di-and-subpaths}

Застосунки, що працюють на Titan, можуть реєструвати екземпляр `KnowledgeBase` або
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

:::note{title="Сумісність `KnowledgeBaseModule.forRoot` у `v0.4.47`"}
`@omnitron-dev/kb/titan` також експортує `KnowledgeBaseModule.forRoot(...)`, який
встановлює `module: 'KnowledgeBaseModule'` (рядок) замість конструктора класу.
`ModuleRegistry` у Titan вимагає конструктор класу в `DynamicModule.module`
(хоча Nexus підтримує об'єкти провайдерів `{ provide, useValue }`), тому реєструйте
`KnowledgeBase` / `SurrealKbStore` безпосередньо за допомогою `[TOKEN, { useValue }]`, як
показано вище.
:::

Пакет також постачає виконуваний файл CLI `kb-extract` і експортує `Indexer`,
`SpecsManager` та `SpecsParser` із кореня пакета поряд із
`KnowledgeBase`.

Нижчорівневі інструменти витягування та роботи зі специфікаціями доступні на окремих
підшляхах:

| Точка входу | Ключові експорти |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` та допоміжні засоби виявлення маніфестів пакетів |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Гібридний пошук {#hybrid-search}

Два індекси на кожен запис:

| Індекс | Драйвер | Сценарій використання |
| ----- | ------ | -------- |
| **Повнотекстовий BM25** | Вбудований у SurrealKV | Точні / часткові збіги імен; запити за ключовими словами |
| **Семантичні ембединги** | Необов'язковий (залежить від налаштованої моделі) | Довільні запитання, перефразування |

Запит за замовчуванням запускає обидва індекси та комбінує ранжування. Запити виключно за ключовими
словами працюють без ембедингів; семантичні запити потребують підключеної
моделі ембедингів.

### Налаштування моделі ембедингів {#embedding-model-setup}

`KnowledgeBase` за замовчуванням використовує `NullEmbeddingProvider` (без семантичних
векторів). Щоб увімкнути семантичний пошук, передайте реальний провайдер — провайдери
ембедингів розташовані на підшляху `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Постачувані провайдери: `NullEmbeddingProvider` (за замовчуванням, також експортується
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

`KnowledgeBase` запускає це внутрішньо під час `reindex()`.
Конструктор приймає шлях до вбудованих наскрізних специфікацій; метод
`discover(workspaceRoot)` знаходить кожен файл `kb/kb.config.ts` у
робочій області без необхідності перелічувати їх вручну.

## Коли це варто використовувати напряму {#when-youd-use-this-directly}

- **Створення власного MCP-сервера** зі специфічними для проєкту інструментами
  поверх стандартної бази kb.
- **Програмна генерація документації** із записів бази знань (KB).
- **Внутрішній інтерфейс пошуку** — спрямовуйте запити kb у рядок пошуку.
- **Архітектурні звіти** — виконуйте запит «що залежить від titan-auth»
  для побудови графів залежностей.

Для більшості користувачів достатньо CLI `omnitron kb mcp`.

## Продуктивність {#performance}

| Операція | Час |
| -- | ---- |
| Індексація 1 000 вихідних файлів (повна) | ~10–30 с |
| Інкрементальна переіндексація 1 зміненого файлу | ~50–200 мс |
| Повнотекстовий запит | менше 10 мс |
| Семантичний запит (з ембедингами) | ~50–200 мс на холодному старті; менше 50 мс на прогрітому |
| Запуск MCP-сервера (холодний) | ~1–3 с |
| Виклик інструмента MCP (прогрітий) | ~10–50 мс |

Основні витрати припадають на модель ембедингів; решта операцій майже миттєві.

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

Одне й те саме сховище обслуговує як запити людей, так і запити
агентів — окремого «API для агентів» немає.

## Див. також {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — інтеграція з агентами,
  побудована на основі цього пакета
- [Omnitron / CLI бази знань](../omnitron/cli.md#knowledge-base-mcp) —
  команди `omnitron kb ...`
- [common](./common.md) — утилітарні примітиви, які kb використовує внутрішньо
