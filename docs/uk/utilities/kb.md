---
sidebar_position: 6
id: "uk/utilities/kb"
slug: "/uk/docs/utilities/kb"
title: "База знань (kb)"
description: "Фреймворк бази знань — аналіз коду та семантичний пошук."
locale: "uk"
canonicalId: "utilities/kb"
canonicalSha256: "f2baf841bf6a5927"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк бази знань для видобування, індексування та виконання запитів
до структурованої інформації про кодові бази TypeScript. Забезпечує
роботу MCP-сервера Omnitron (`omnitron kb mcp`), щоб агенти могли
аналізувати кодову базу, використовуючи ті самі примітиви, що й решта
стеку.

Перевірено відповідно до `packages/kb/src/`.

## Що він робить {#what-it-does}

- **Видобуває** структуровані знання (символи, модулі, патерни,
  підводні камені, документацію) з пакетів TypeScript.
- **Індексує** видобуті дані в гібридне сховище з повнотекстовим
  і семантичним пошуком.
- **Виконує запити** природною мовою та точний пошук
  символів і патернів.

Наскрізний цикл: від `.ts`-файлів на диску до відповідей на запитання
на кшталт «знайти канонічний спосіб зробити X» за мілісекунди.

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
| **Символ** | Клас, інтерфейс, тип, функція, enum | `TitanError`, `IUserService`, `cuid()` |
| **Модуль** | Пакет або функціональний модуль | `titan-auth`, `omnitron/orchestrator` |
| **Патерн** | Канонічний рецепт розробки | "service-rpc-module", "preset-infrastructure" |
| **Підводний камінь** | Відома проблема та критичне застереження | "Don't await inside @PostConstruct" |
| **Специфікація** | Документ специфікації | "Payments engine spec v0.2" |
| **Документація** | Розгорнутий markdown-документ | README, CONTRIBUTING, проєктна документація |

Кожен запис містить: id, type, name, summary, body, related (перехресні
посилання), source-location (файл і рядок).

## Конфігурація на рівні пакета — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Кожен пакет задає власні правила видобування у файлі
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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` підставляє розумні значення за замовчуванням (`symbols: true`,
стандартний набір декораторів, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). Механізм виявлення обходить робочий простір у пошуках
кожного файлу `kb/kb.config.ts`, а індексатор об'єднує результати в
центральному сховищі.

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

→ На сторінці [Omnitron MCP](../omnitron/mcp.md) детально описано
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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Структура повернених даних відповідає формату відповідей MCP-інструментів —
дивіться [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бекенди сховища {#store-backends}

| Бекенд | Коли використовувати | Примітки |
| ------ | -------------------- | -------- |
| **SurrealKV** (за замовчуванням) | Локально для одного користувача | Файлове сховище; зберігає дані між перезапусками |
| **SurrealDB** (віддалений) | Спільний командний індекс | Потребує запущеного екземпляра SurrealDB |
| **In-memory** | CI / тести | Енергозалежне (дані втрачаються після завершення) |

Інтерфейс сховища (`IKbStore`) є змінним — він містить типізовані
методи upsert і гібридний `query`:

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

`SurrealKbStore` (з `@omnitron-dev/kb/surreal`) — єдина реалізація
в комплекті постачання (`surrealdb` є опціональною peer-залежністю — встановіть її
при використанні `SurrealKbStore`); реалізуйте `IKbStore`, щоб підключити kb
до будь-якого бажаного сховища. `@omnitron-dev/kb/surreal` також експортує `KB_SCHEMA`
та `getVectorIndexSchema(dimensions)` для безпосередньої ініціалізації або
перевірки схеми SurrealDB.

## Інтеграція з Titan DI та експорти підшляхів {#titan-di-and-subpaths}

Застосунки на базі Titan можуть реєструвати базу знань безпосередньо
через `@omnitron-dev/kb/titan`:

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

`KnowledgeBaseModule.forRoot` реєструє `KB_CONFIG`, `KB_STORE` (на базі
`SurrealKbStore`) і `KB_SERVICE` (`KnowledgeBaseService`) як синглтони.
Пакет також містить виконуваний CLI-файл `kb-extract` і експортує `Indexer`
з кореня пакета поряд із `KnowledgeBase`.

Нижньорівневі інструменти для видобування даних та роботи зі специфікаціями
доступні через окремі підшляхи:

| Точка входу | Ключові експорти |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` та допоміжні утиліти виявлення маніфестів пакетів |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Гібридний пошук {#hybrid-search}

Два індекси на кожен запис:

| Індекс | Драйвер | Сценарій використання |
| ------ | ------- | --------------------- |
| **Повнотекстовий BM25** | Вбудований у SurrealKV | Точні / часткові збіги імен; запити за ключовими словами |
| **Семантичні ембединги** | Опціональний (залежить від налаштованої моделі) | Відкриті запитання, перефразування |

Запит за замовчуванням виконує пошук за обома індексами та об'єднує ранжування.
Пошук суто за ключовими словами працює без ембедингів; для семантичних запитів
потрібно підключити модель ембедингів.

### Налаштування моделі ембедингів {#embedding-model-setup}

`KnowledgeBase` за замовчуванням використовує `NullEmbeddingProvider` (без
семантичних векторів). Щоб увімкнути семантичний пошук, передайте реальний
провайдер — провайдери ембедингів розташовані в підшляху `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Провайдери в комплекті постачання: `NullEmbeddingProvider` (за замовчуванням,
також експортується з кореня пакета), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` і `VoyageEmbeddingProvider`. Без реального провайдера
семантичний пошук не виконується (є порожньою операцією) — повнотекстовий пошук
водночас працює.

## Виявлення {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` запускає цей процес усередині під час `reindex()`.
Конструктор приймає шлях до вбудованих наскрізних специфікацій;
метод `discover(workspaceRoot)` знаходить кожен файл `kb/kb.config.ts`
у робочому просторі без потреби перелічувати їх вручну.

## Коли варто використовувати напряму {#when-youd-use-this-directly}

- **Створення власного MCP-сервера** зі специфічними для проєкту інструментами
  поверх стандартної бази kb.
- **Програмна генерація документації** із записів бази знань (KB).
- **Внутрішній інтерфейс пошуку** — підключення запитів до kb у поле пошуку.
- **Архітектурні звіти** — запит «що залежить від titan-auth»
  для побудови графів залежностей.

Для більшості користувачів достатньо CLI-команди `omnitron kb mcp`.

## Продуктивність {#performance}

| Операція | Час |
| -------- | --- |
| Повна індексація 1 000 вихідних файлів | ~10–30 с |
| Інкрементальна переіндексація 1 зміненого файлу | ~50–200 мс |
| Повнотекстовий запит | менше ніж 10 мс |
| Семантичний запит (з ембедингами) | ~50–200 мс на холодну; менше ніж 50 мс на прогріту |
| Запуск MCP-сервера (холодний старт) | ~1–3 с |
| Виклик MCP-інструмента (прогрітий) | ~10–50 мс |

Основні витрати часу припадають на модель ембедингів; усе інше виконується майже миттєво.

## Місце в стеку {#where-it-sits-in-the-stack}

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

Сховище є єдиним артефактом, що обслуговує запити як людей, так і агентів —
окремого «API для агентів» немає.

## Дивіться також {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — інтеграція з агентами,
  побудована поверх цього пакета
- [Omnitron / CLI бази знань](../omnitron/cli.md#knowledge-base-mcp) —
  команди `omnitron kb ...`
- [common](./common.md) — базові утиліти, які kb використовує всередині
