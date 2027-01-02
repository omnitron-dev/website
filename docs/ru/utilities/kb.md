---
sidebar_position: 6
id: "ru/utilities/kb"
slug: "/ru/docs/utilities/kb"
title: "База знаний (kb)"
description: "Фреймворк базы знаний — анализ кода и семантический поиск."
locale: "ru"
canonicalId: "utilities/kb"
canonicalSha256: "b2676b9caa170972"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк базы знаний для извлечения, индексирования и
выполнения запросов к структурированным сведениям из кодовых баз TypeScript.
Обеспечивает работу MCP-сервера Omnitron (`omnitron kb mcp`), чтобы агенты могли
анализировать кодовую базу с помощью тех же примитивов, которые использует остальной
стек.

Проверено по `packages/kb/src/`.

## Возможности {#what-it-does}

- **Извлекает** структурированные знания (символы, модули, паттерны,
  подводные камни, документацию) из пакетов TypeScript.
- **Индексирует** извлечённые данные в гибридное хранилище с полнотекстовым и
  семантическим поиском.
- **Выполняет запросы** — как на естественном языке, так и точный
  поиск по символам и паттернам.

Полный цикл: от файлов `.ts` на диске до ответов на вопросы вида «как канонически
сделать X» за миллисекунды.

## Архитектура {#architecture}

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

## Типы записей {#entry-types}

| Тип | Назначение | Пример |
| ---- | ---- | ------- |
| **Символ** | Класс, интерфейс, тип, функция, перечисление | `TitanError`, `IUserService`, `cuid()` |
| **Модуль** | Пакет или функциональный модуль | `titan-auth`, `omnitron/orchestrator` |
| **Паттерн** | Канонический рецепт разработки | «service-rpc-module», «preset-infrastructure» |
| **Подводный камень** | Известная проблема и критическое предупреждение | «Не используйте await внутри @PostConstruct» |
| **Спецификация** | Документ спецификации | «Спецификация платёжного движка v0.2» |
| **Документ** | Подробная документация в Markdown | README, CONTRIBUTING, проектные документы |

Каждая запись содержит: id, type, name, summary, body, related (перекрёстные
ссылки), source-location (файл и строка).

## Конфигурация на уровне пакета — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Каждый пакет задаёт собственные правила извлечения данных в файле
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

Функция `defineKnowledge` подставляет разумные значения по умолчанию (`symbols: true`,
стандартный набор декораторов, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (Поле `relationships` присутствует в типе конфигурации, но не
читается при обнаружении и индексировании в `v0.4.47`.) Механизм обнаружения обходит
рабочее пространство в поисках каждого `kb/kb.config.ts`, а индексатор объединяет
результаты в центральном хранилище.

## Командная строка (CLI) {#cli}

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

*(Примечание: флаг `--watch` принимается парсером параметров CLI, а свойство `IKbModuleConfig.watchMode`
объявлено в типе, но режим отслеживания изменений не реализован в `v0.4.47` — команда `omnitron kb index`
выполняет однократную переиндексацию и завершает работу.)*

→ Подробно интеграция с агентами описана на странице [Omnitron MCP](../omnitron/mcp.md).

## Программный API {#programmatic-api}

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

`KnowledgeBaseConfig` также принимает параметры `builtinSpecs` и `usePrebuilt`. Обратите внимание, что
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` и `IKbModuleConfig.additionalSpecs` объявлены
в типах, но помечены как `NOT IMPLEMENTED` в `v0.4.47`. Корневые экспорты также
включают `SpecsManager` и `SpecsParser`.

Формат возвращаемых значений повторяет ответы инструментов MCP — см.
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бэкенды хранилища {#store-backends}

| Бэкенд | Когда использовать | Примечания |
| ------- | ---- | ----- |
| **SurrealKV** (по умолчанию) | Локальная однопользовательская работа | Файловое хранилище; сохраняется между перезапусками |
| **SurrealDB** (удалённый) | Общий командный индекс | Требует запущенного экземпляра SurrealDB |
| **In-memory** | CI / тесты | Энергозависимое |

Интерфейс хранилища (`IKbStore`) является подключаемым — методы upsert для конкретных типов
и гибридный метод `query`:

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

`SurrealKbStore` (из `@omnitron-dev/kb/surreal`) — единственная
поставляемая реализация (`surrealdb` является необязательной peer-зависимостью — установите её
при использовании `SurrealKbStore`); реализуйте `IKbStore`, чтобы направить kb в любое
предпочитаемое вами хранилище. `@omnitron-dev/kb/surreal` также экспортирует `KB_SCHEMA`
и `getVectorIndexSchema(dimensions)` для прямой инициализации или инспекции схемы
SurrealDB.

## Интеграция с Titan DI и экспорты подпутей {#titan-di-and-subpaths}

Приложения на базе Titan могут регистрировать экземпляр `KnowledgeBase` или
`KnowledgeBaseService` через токены `@omnitron-dev/kb/titan` (`KB_CONFIG`,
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

:::note{title="Совместимость `KnowledgeBaseModule.forRoot` в `v0.4.47`"}
Пакет `@omnitron-dev/kb/titan` также экспортирует `KnowledgeBaseModule.forRoot(...)`, который
задаёт `module: 'KnowledgeBaseModule'` (строку) вместо конструктора класса.
`ModuleRegistry` в Titan требует конструктор класса в поле `DynamicModule.module`
(хотя Nexus поддерживает объекты провайдеров `{ provide, useValue }`), поэтому регистрируйте
`KnowledgeBase` / `SurrealKbStore` напрямую с помощью `[TOKEN, { useValue }]`, как
показано выше.
:::

Пакет также поставляет исполняемый файл CLI `kb-extract` и экспортирует `Indexer`,
`SpecsManager` и `SpecsParser` из корня пакета наряду с
`KnowledgeBase`.

Более низкоуровневые инструменты извлечения и работы со спецификациями доступны по отдельным
подпутям:

| Точка входа | Ключевые экспорты |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` и вспомогательные средства обнаружения манифестов пакетов |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Гибридный поиск {#hybrid-search}

По два индекса на каждую запись:

| Индекс | Драйвер | Сценарий использования |
| ----- | ------ | -------- |
| **Полнотекстовый BM25** | Встроенный в SurrealKV | Точные и частичные совпадения имён; запросы по ключевым словам |
| **Семантические эмбеддинги** | Необязательный (зависит от настроенной модели) | Открытые вопросы, перефразирования |

Запрос по умолчанию запускает оба индекса и объединяет ранжирование. Запросы исключительно по
ключевым словам работают без эмбеддингов; для семантических запросов необходимо
подключить модель эмбеддингов.

### Настройка модели эмбеддингов {#embedding-model-setup}

По умолчанию `KnowledgeBase` использует `NullEmbeddingProvider` (без семантических
векторов). Чтобы включить семантический поиск, передайте реального провайдера —
провайдеры эмбеддингов находятся в подпути `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Поставляемые провайдеры: `NullEmbeddingProvider` (по умолчанию, также экспортируется
из корня пакета), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` и `VoyageEmbeddingProvider`. Без
реального провайдера семантический поиск ничего не делает — полнотекстовый поиск при этом продолжает работать.

## Обнаружение {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` выполняет это внутри во время вызова `reindex()`.
Конструктор принимает путь к встроенным сквозным спецификациям;
метод `discover(workspaceRoot)` находит каждый `kb/kb.config.ts` в
рабочем пространстве без необходимости перечислять их вручную.

## Когда использовать напрямую {#when-youd-use-this-directly}

- **Создание собственного MCP-сервера** со специфичными для проекта инструментами
  поверх стандартной базы kb.
- **Программная генерация документации** из записей базы знаний.
- **Внутренний интерфейс поиска** — подключение запросов kb к строке поиска.
- **Архитектурные отчёты** — запросы вида «что зависит от titan-auth»
  для построения графов зависимостей.

Для большинства пользователей достаточно CLI-команды `omnitron kb mcp`.

## Производительность {#performance}

| Операция | Время |
| -- | ---- |
| Индексирование 1 000 исходных файлов (полное) | ~10–30 с |
| Инкрементальная переиндексация 1 изменённого файла | ~50–200 мс |
| Полнотекстовый запрос | менее 10 мс |
| Семантический запрос (с эмбеддингами) | ~50–200 мс на холодную; менее 50 мс на тёплую |
| Запуск MCP-сервера (холодный) | ~1–3 с |
| Вызов инструмента MCP (тёплый) | ~10–50 мс |

Основную часть времени занимает модель эмбеддингов; всё остальное выполняется практически мгновенно.

## Место в стеке {#where-it-sits-in-the-stack}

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

Хранилище представляет собой единый артефакт, обслуживающий запросы как людей, так и
агентов — отдельного «API для агентов» нет.

## Смотрите также {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — интеграция с агентами,
  построенная поверх этого пакета
- [Omnitron / База знаний в CLI](../omnitron/cli.md#knowledge-base-mcp) —
  команды `omnitron kb ...`
- [common](./common.md) — вспомогательные примитивы, которые kb использует внутри
