---
sidebar_position: 6
id: "ru/utilities/kb"
slug: "/ru/docs/utilities/kb"
title: "База знаний (kb)"
description: "Фреймворк базы знаний — анализ кода и семантический поиск."
locale: "ru"
canonicalId: "utilities/kb"
canonicalSha256: "4c1e780f4ca9c7db"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк базы знаний для извлечения, индексирования и
выполнения запросов к структурированным сведениям из кодовых баз на TypeScript.
Обеспечивает работу MCP-сервера Omnitron (`omnitron kb mcp`), чтобы агенты могли
анализировать кодовую базу с помощью тех же примитивов, которые использует остальной
стек.

Проверено по `packages/kb/src/`.

## Возможности {#what-it-does}

- **Извлекает** структурированные знания (символы, модули, паттерны,
  подводные камни, документацию) из TypeScript-пакетов.
- **Индексирует** извлечённые данные в гибридном хранилище с полнотекстовым и семантическим
  поиском.
- **Обрабатывает запросы** на естественном языке, а также выполняет точный поиск
  по символам и паттернам.

Полный цикл: от `.ts`-файлов на диске до ответов на вопросы вроде «найти канонический способ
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

| Тип | Что это | Пример |
| --- | ------- | ------ |
| **Symbol** | Класс, интерфейс, тип, функция, перечисление (`enum`) | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Пакет или функциональный модуль | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Канонический рецепт разработки | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Известная проблема и важное предупреждение | "Не используйте await внутри @PostConstruct" |
| **Spec** | Документ спецификации | "Спецификация платёжного движка v0.2" |
| **Doc** | Подробная документация в Markdown | README, CONTRIBUTING, проектные документы |

У каждой записи есть поля: id, type, name, summary, body, related (перекрёстные
ссылки), source-location (файл и строка).

## Конфигурация на уровне пакета — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Каждый пакет задаёт собственные правила извлечения знаний в файле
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
читается на этапе обнаружения или индексирования в `v0.4.45`.) Механизм обнаружения обходит рабочее пространство в поисках
всех файлов `kb/kb.config.ts`, а индексатор объединяет результаты в единое
хранилище.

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

*(Примечание: флаг `--watch` принимается парсером параметров CLI, а поле `IKbModuleConfig.watchMode`
объявлено в типе, однако режим наблюдения не реализован в `v0.4.45` — команда `omnitron kb index`
выполняет однократную переиндексацию и завершает работу.)*

→ Подробности об интеграции с агентами см. на [странице Omnitron MCP](../omnitron/mcp.md).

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
в типах, но отмечены как `NOT IMPLEMENTED` в `v0.4.45`. Корневые экспорты также
включают `SpecsManager` и `SpecsParser`.

Формат возвращаемых значений соответствует ответам инструментов MCP — см.
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бэкенды хранилища {#store-backends}

| Бэкенд | Когда использовать | Примечания |
| ------ | ------------------ | ---------- |
| **SurrealKV** (по умолчанию) | Локальная однопользовательская работа | Файловое хранилище; сохраняет данные между перезапусками |
| **SurrealDB** (удалённый) | Общий командный индекс | Требует запущенного экземпляра SurrealDB |
| **In-memory** | CI и тесты | Энергозависимое |

Интерфейс хранилища (`IKbStore`) является подключаемым — он содержит методы `upsert` для конкретных типов записей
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
встроенная реализация (`surrealdb` является необязательной peer-зависимостью — установите её
при использовании `SurrealKbStore`); реализуйте `IKbStore`, чтобы подключить kb к любому
удобному для вас хранилищу. Модуль `@omnitron-dev/kb/surreal` также экспортирует `KB_SCHEMA`
и `getVectorIndexSchema(dimensions)` для прямой инициализации или инспектирования
схемы SurrealDB напрямую.

## Интеграция с Titan DI и экспорты подпутей {#titan-di-and-subpaths}

Приложения на базе Titan могут регистрировать экземпляр `KnowledgeBase` или
`KnowledgeBaseService` с помощью токенов `@omnitron-dev/kb/titan` (`KB_CONFIG`,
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

:::note{title="Совместимость `KnowledgeBaseModule.forRoot` в `v0.4.45`"}
`@omnitron-dev/kb/titan` также экспортирует `KnowledgeBaseModule.forRoot(...)`, который
возвращает строковое имя `module` и объекты провайдеров в стиле NestJS `{ provide, useValue }`,
а не классовый модуль с кортежами провайдеров Nexus. Для `ModuleRegistry` в Titan
требуется конструктор класса и кортежи провайдеров Nexus, поэтому
регистрируйте `KnowledgeBase` / `SurrealKbStore` напрямую через `[TOKEN, { useValue }]`,
как показано выше.
:::

Пакет также поставляет исполняемый файл CLI `kb-extract` и экспортирует `Indexer`,
`SpecsManager` и `SpecsParser` из корня пакета наряду с
`KnowledgeBase`.

Более низкоуровневые инструменты для извлечения данных и работы со спецификациями доступны через
отдельные подпути:

| Точка входа | Ключевые экспорты |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` и вспомогательные функции обнаружения манифестов пакетов |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Гибридный поиск {#hybrid-search}

По два индекса для каждой записи:

| Индекс | Движок | Сценарий использования |
| ------ | ------ | ---------------------- |
| **Полнотекстовый поиск BM25** | Встроенный SurrealKV | Точное / частичное совпадение имён; запросы по ключевым словам |
| **Семантические эмбеддинги** | Опциональный (зависит от настроенной модели) | Открытые вопросы, перефразировки |

Запрос по умолчанию запускает оба индекса и объединяет ранжирование. Запросы только по ключевым
словам работают и без эмбеддингов; для семантических запросов требуется подключённая
модель эмбеддингов.

### Настройка модели эмбеддингов {#embedding-model-setup}

По умолчанию `KnowledgeBase` использует `NullEmbeddingProvider` (без семантических
векторов). Чтобы включить семантический поиск, передайте реальный провайдер —
провайдеры эмбеддингов находятся в подпути
`@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Встроенные провайдеры: `NullEmbeddingProvider` (по умолчанию, также экспортируется
из корня пакета), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` и `VoyageEmbeddingProvider`. Без
реального провайдера семантический поиск ничего не делает — полнотекстовый при этом продолжает работать.

## Обнаружение {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` запускает этот механизм внутренне во время `reindex()`.
Конструктор принимает путь к встроенным сквозным спецификациям; метод
`discover(workspaceRoot)` находит каждый файл `kb/kb.config.ts` в
рабочем пространстве без необходимости перечислять их вручную.

## Когда использовать напрямую {#when-youd-use-this-directly}

- **Создание собственного MCP-сервера** с инструментами для конкретного проекта
  поверх стандартной базы знаний.
- **Программная генерация документации** на основе записей KB.
- **Внутренний интерфейс поиска** — подключение запросов к базе знаний к строке поиска.
- **Архитектурные отчёты** — запросы вроде «что зависит от titan-auth»
  для построения графов зависимостей.

Большинству пользователей достаточно CLI-команды `omnitron kb mcp`.

## Производительность {#performance}

| Операция | Время |
| -------- | ----- |
| Индексирование 1 000 исходных файлов (полное) | ~10–30 с |
| Инкрементальная переиндексация 1 изменённого файла | ~50–200 мс |
| Полнотекстовый запрос | менее 10 мс |
| Семантический запрос (с эмбеддингами) | ~50–200 мс на холодную; менее 50 мс на горячую |
| Запуск MCP-сервера (холодный) | ~1–3 с |
| Вызов инструмента MCP (горячий) | ~10–50 мс |

Основную часть затрат составляет модель эмбеддингов; всё остальное работает практически мгновенно.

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

Одни и те же данные хранилища обслуживают запросы и людей, и агентов — отдельного «API для агентов» нет.

## См. также {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — интеграция с агентами,
  построенная поверх этого пакета
- [Omnitron / База знаний в CLI](../omnitron/cli.md#knowledge-base-mcp) —
  команды `omnitron kb ...`
- [common](./common.md) — вспомогательные примитивы, которые kb использует внутри
