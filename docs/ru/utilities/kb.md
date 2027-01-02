---
sidebar_position: 6
id: "ru/utilities/kb"
slug: "/ru/docs/utilities/kb"
title: "База знаний (kb)"
description: "Фреймворк базы знаний — анализ кода и семантический поиск."
locale: "ru"
canonicalId: "utilities/kb"
canonicalSha256: "7d5d37fce2df8cbd"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк базы знаний для извлечения, индексирования и запроса структурированной информации из кодовых баз на TypeScript. Лежит в основе MCP-сервера Omnitron (`omnitron kb mcp`), позволяя агентам анализировать кодовую базу с помощью тех же примитивов, что использует остальная часть стека.

Проверено по `packages/kb/src/`.

## Возможности {#what-it-does}

- **Извлекает** структурированные знания (символы, модули, паттерны, подводные камни, документацию) из пакетов TypeScript.
- **Индексирует** извлечённые данные в гибридном хранилище с полнотекстовым и семантическим поиском.
- **Выполняет запросы** на естественном языке, а также точный поиск по символам и паттернам.

Полный цикл: от `.ts`-файлов на диске до ответов на вопросы вида «как правильно реализовать X» за миллисекунды.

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

| Тип | Что это | Пример |
| --- | ------- | ------ |
| **Symbol** | Класс, интерфейс, тип, функция, перечисление | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Пакет или функциональный модуль | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Канонический рецепт разработки | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Известный подводный камень и критическое предупреждение | "Don't await inside @PostConstruct" |
| **Spec** | Документ спецификации | "Payments engine spec v0.2" |
| **CodeChunk** (`chunk`) | Фрагмент исходного кода для поиска и эмбеддингов | Извлечённый фрагмент файла или раздела |

Запрашиваемые записи `IKnowledgeEntry` содержат поля: `id`, `kind` (`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`), `module`, `title`, `content`, `tags` и `tokens` (`filePath` и `line` хранятся в `ISymbolDoc`).

## Конфигурация на уровне пакета — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Каждый пакет задаёт собственные правила извлечения в файле `kb/kb.config.ts`:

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

`defineKnowledge` подставляет разумные значения по умолчанию (`symbols: true`, стандартный набор декораторов, `entryPoints: ['src/index.ts']`, `specs: './specs'`). (`relationships` присутствует в типе конфигурации, но не считывается при обнаружении или индексировании в `v0.4.48`.) Обнаружение обходит рабочую область в поисках каждого файла `kb/kb.config.ts`, а индексатор объединяет результаты в центральном хранилище.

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

*(Примечание: флаг `--watch` принимается парсером опций CLI, а `IKbModuleConfig.watchMode` присутствует в типе, однако режим отслеживания изменений не реализован в `v0.4.48` — `omnitron kb index` выполняет однократную переиндексацию и завершает работу.)*

→ Подробное описание интеграции с агентами приведено на [странице Omnitron MCP](../omnitron/mcp.md).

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
const moduleInfo = await kb.getModule('titan-auth');       // config.module from kb/kb.config.ts
const deps       = await kb.getDependencies('titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` также принимает `builtinSpecs` и `usePrebuilt`. Обратите внимание, что `IQueryOptions.includeScores`, `IQueryResult.scores`, `IKbModuleConfig.watchMode` и `IKbModuleConfig.additionalSpecs` объявлены в типах, но помечены как `NOT IMPLEMENTED` в `v0.4.48`. Корневые экспорты также включают `SpecsManager` и `SpecsParser`.

Форматы возвращаемых значений соответствуют ответам инструментов MCP — см. [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бэкенды хранилища {#store-backends}

| Бэкенд | Когда использовать | Примечания |
| ------ | ------------------ | ---------- |
| **SurrealKV** (по умолчанию) | Локально, для одного пользователя | Файловое хранилище; сохраняется между перезапусками |
| **SurrealDB** (удалённый) | Общий индекс команды | Требует запущенного экземпляра SurrealDB |
| **In-memory** | CI / тесты | Энергозависимое (не сохраняется) |

Интерфейс хранилища (`IKbStore`) является подключаемым — он содержит методы upsert для конкретных типов и гибридный метод `query`:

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

`SurrealKbStore` (из `@omnitron-dev/kb/surreal`) — единственная поставляемая реализация (`surrealdb` является опциональной peer-зависимостью — установите её при использовании `SurrealKbStore`); реализуйте `IKbStore`, чтобы подключить kb к любому предпочитаемому хранилищу. `@omnitron-dev/kb/surreal` также экспортирует `KB_SCHEMA` и `getVectorIndexSchema(dimensions)` для прямой инициализации или инспекции схемы SurrealDB.

## Интеграция с Titan DI и экспорты подпутей {#titan-di-and-subpaths}

Приложения, работающие на Titan, могут регистрировать экземпляр `KnowledgeBase` или `KnowledgeBaseService` через токены `@omnitron-dev/kb/titan` (`KB_CONFIG`, `KB_STORE`, `KB_SERVICE`):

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

:::note{title="Совместимость `KnowledgeBaseModule.forRoot` в `v0.4.48`"}
`@omnitron-dev/kb/titan` также экспортирует `KnowledgeBaseModule.forRoot(...)`, который устанавливает `module: 'KnowledgeBaseModule'` (строку) вместо конструктора класса. `ModuleRegistry` в Titan требует конструктор класса в `DynamicModule.module` (хотя Nexus поддерживает объекты провайдеров `{ provide, useValue }`), поэтому регистрируйте `KnowledgeBase` / `SurrealKbStore` напрямую с помощью `[TOKEN, { useValue }]`, как показано выше.
:::

Пакет также поставляет исполняемый файл CLI `kb-extract` и экспортирует `Indexer`, `SpecsManager` и `SpecsParser` из корня пакета наряду с `KnowledgeBase`.

Более низкоуровневые инструменты извлечения и работы со спецификациями доступны через выделенные подпути:

| Точка входа | Ключевые экспорты |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` и вспомогательные функции обнаружения манифестов пакетов |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Гибридный поиск {#hybrid-search}

Два пути поиска в `SurrealKbStore.query()`:

| Путь поиска | Механизм | Сценарий использования |
| ----------- | -------- | ---------------------- |
| **Фильтр по подстроке** | `string::contains` по `spec`, `symbol`, `gotcha`, `pattern` | Регистронезависимый поиск по ключевым словам и точные/частичные совпадения символов |
| **Семантические эмбеддинги** | Опциональный HNSW-поиск по косинусному сходству KNN в `spec` (требует `embeddingDimension` в `SurrealKbStore`) | Открытые вопросы, перефразировки |

По умолчанию `query()` выполняет регистронезависимый поиск по подстроке в `spec`, `symbol`, `gotcha` и `pattern` (но не в `chunk`), а затем при необходимости добавляет дедуплицированные совпадения HNSW по косинусному сходству из `spec` без комбинированного переранжирования по оценке (в `v0.4.48` нет полнотекстового индекса BM25). Запросы только по ключевым словам работают без эмбеддингов; для семантических совпадений требуются как провайдер эмбеддингов, так и соответствующее значение `embeddingDimension` в `SurrealKbStore`.

### Настройка модели эмбеддингов {#embedding-model-setup}

По умолчанию `KnowledgeBase` использует `NullEmbeddingProvider` (без семантических векторов). Чтобы включить семантический поиск, передайте реальный провайдер из `@omnitron-dev/kb/embeddings` **и** задайте `embeddingDimension` в `SurrealKbStore`, чтобы `store.initialize()` создал векторный индекс HNSW:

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

Поставляемые провайдеры: `NullEmbeddingProvider` (по умолчанию, также экспортируется из корня пакета), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` и `VoyageEmbeddingProvider`. Без реального провайдера семантический поиск ничего не делает — полнотекстовый поиск при этом продолжает работать.

## Обнаружение {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` запускает это внутри метода `reindex()`. Конструктор принимает путь к встроенным сквозным спецификациям; метод `discover(workspaceRoot)` находит каждый файл `kb/kb.config.ts` в рабочей области без необходимости перечислять их вручную.

## Когда стоит использовать напрямую {#when-youd-use-this-directly}

- **Создание собственного MCP-сервера** с инструментами для конкретного проекта поверх стандартной базы kb.
- **Программная генерация документации** на основе записей базы знаний.
- **Внутренний интерфейс поиска** — подключение запросов к kb к строке поиска.
- **Архитектурные отчёты** — запрос «что зависит от titan-auth» для построения графов зависимостей.

Для большинства пользователей достаточно CLI-команды `omnitron kb mcp`.

## Производительность {#performance}

| Операция | Время |
| -------- | ----- |
| Индексирование 1 000 исходных файлов (полное) | ~10–30 с |
| Инкрементальная переиндексация 1 изменённого файла | ~50–200 мс |
| Полнотекстовый запрос | менее 10 мс |
| Семантический запрос (с эмбеддингами) | ~50–200 мс при холодном запуске; менее 50 мс при прогретом кэше |
| Запуск MCP-сервера (холодный) | ~1–3 с |
| Вызов инструмента MCP (прогретый) | ~10–50 мс |

Основную часть времени занимает модель эмбеддингов; всё остальное практически мгновенно.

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

Хранилище — это один и тот же артефакт, обслуживающий запросы как людей, так и агентов, без отдельного «API для агентов».

## Смотрите также {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — интеграция с агентами, построенная поверх этого пакета
- [Omnitron / база знаний в CLI](../omnitron/cli.md#knowledge-base-mcp) — команды `omnitron kb ...`
- [common](./common.md) — вспомогательные примитивы, которые kb использует внутри
