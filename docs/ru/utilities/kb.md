---
sidebar_position: 6
id: "ru/utilities/kb"
slug: "/ru/docs/utilities/kb"
title: "База знаний (kb)"
description: "Фреймворк базы знаний — анализ кода и семантический поиск."
locale: "ru"
canonicalId: "utilities/kb"
canonicalSha256: "ce92c5823ed286c1"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк базы знаний для извлечения, индексирования и запроса структурированных сведений из кодовых баз TypeScript. Обеспечивает работу MCP-сервера Omnitron (`omnitron kb mcp`), позволяя агентам анализировать кодовую базу с помощью тех же примитивов, что и остальной стек.

Проверено по `packages/kb/src/`.

## Что делает пакет {#what-it-does}

- **Извлекает** структурированные знания (символы, модули, паттерны, подводные камни, документацию) из пакетов TypeScript.
- **Индексирует** извлечённые данные в гибридном полнотекстовом и семантическом хранилище.
- **Выполняет запросы** на естественном языке, а также точный поиск по символам и паттернам.

Полный цикл: от файлов `.ts` на диске до ответов на вопросы вроде «найти канонический способ сделать X» за миллисекунды.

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

| Тип | Что содержит | Пример |
| --- | ------------ | ------ |
| **Symbol** | Класс, интерфейс, тип, функция, перечисление | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Пакет или функциональный модуль | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Канонический рецепт разработки | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Известная проблема и важное предупреждение | "Don't await inside @PostConstruct" |
| **Spec** | Документ спецификации | "Payments engine spec v0.2" |
| **Doc** | Подробная документация в Markdown | README, CONTRIBUTING, проектные документы |

Каждая запись содержит поля: id, type, name, summary, body, related (перекрёстные ссылки), source-location (файл и строка).

## Конфигурация на уровне пакета — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Каждый пакет задаёт собственные правила извлечения данных в файле `kb/kb.config.ts`:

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

`defineKnowledge` заполняет разумные значения по умолчанию (`symbols: true`, стандартный набор декораторов, `entryPoints: ['src/index.ts']`, `specs: './specs'`). Механизм обнаружения обходит рабочее пространство в поисках всех файлов `kb/kb.config.ts`, а индексатор объединяет результаты в центральном хранилище.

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

→ Подробное описание интеграции с агентами см. на странице [Omnitron MCP](../omnitron/mcp.md).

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Форматы возвращаемых значений повторяют ответы инструментов MCP — см. [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бэкенды хранилища {#store-backends}

| Бэкенд | Когда использовать | Примечания |
| ------ | ------------------ | ---------- |
| **SurrealKV** (по умолчанию) | Локально, один пользователь | Файловое хранилище; сохраняется между перезапусками |
| **SurrealDB** (удалённый) | Общий командный индекс | Требуется запущенный экземпляр SurrealDB |
| **In-memory** | CI / тесты | Энергозависимое |

Интерфейс хранилища (`IKbStore`) является подключаемым — он содержит методы `upsert` для конкретных типов записей и гибридный метод `query`:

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

`SurrealKbStore` (из `@omnitron-dev/kb/surreal`) — единственная поставляемая реализация; реализуйте `IKbStore`, чтобы подключить kb к любому предпочитаемому хранилищу.

## Гибридный поиск {#hybrid-search}

Для каждой записи создаются два индекса:

| Индекс | Драйвер | Сценарий использования |
| ------ | ------- | ---------------------- |
| **Полнотекстовый BM25** | Встроенный в SurrealKV | Точное и частичное совпадение имён; поиск по ключевым словам |
| **Семантические эмбеддинги** | Опционально (зависит от настроенной модели) | Открытые вопросы, перефразировки |

Запрос по умолчанию запускает оба индекса и объединяет результаты ранжирования. Чистый поиск по ключевым словам работает без эмбеддингов; для семантических запросов необходимо подключить модель эмбеддингов.

### Настройка модели эмбеддингов {#embedding-model-setup}

По умолчанию `KnowledgeBase` использует `NullEmbeddingProvider` (без семантических векторов). Чтобы включить семантический поиск, передайте реальный провайдер — провайдеры эмбеддингов находятся в подпути `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Поставляемые провайдеры: `NullEmbeddingProvider` (по умолчанию, также экспортируется из корня пакета), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` и `VoyageEmbeddingProvider`. Без реального провайдера семантический поиск ничего не делает, но полнотекстовый поиск продолжает работать.

## Обнаружение {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` выполняет это внутренне во время вызова `reindex()`. Конструктор принимает путь к встроенным сквозным спецификациям; метод `discover(workspaceRoot)` находит все файлы `kb/kb.config.ts` в рабочем пространстве, избавляя вас от необходимости перечислять их вручную.

## Когда использовать напрямую {#when-youd-use-this-directly}

- **Создание собственного MCP-сервера** со специфичными для проекта инструментами поверх стандартной базы знаний kb.
- **Программная генерация документации** из записей базы знаний.
- **Внутренний интерфейс поиска** — подключение запросов к kb к строке поиска.
- **Архитектурные отчёты** — запросы вида «что зависит от titan-auth» для построения графов зависимостей.

Для большинства пользователей достаточно CLI-команды `omnitron kb mcp`.

## Производительность {#performance}

| Операция | Время |
| -------- | ----- |
| Индексация 1 000 исходных файлов (полная) | ~10–30 с |
| Инкрементальная переиндексация 1 изменённого файла | ~50–200 мс |
| Полнотекстовый запрос | менее 10 мс |
| Семантический запрос (с эмбеддингами) | ~50–200 мс (холодный старт); менее 50 мс (прогретый) |
| Запуск MCP-сервера (холодный старт) | ~1–3 с |
| Вызов инструмента MCP (прогретый) | ~10–50 мс |

Основную долю затрат времени составляет модель эмбеддингов; всё остальное выполняется практически мгновенно.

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

Одно и то же хранилище обслуживает запросы как людей, так и агентов — отдельного «API для агентов» нет.

## См. также {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — интеграция с агентами, построенная поверх этого пакета
- [Omnitron / база знаний CLI](../omnitron/cli.md#knowledge-base-mcp) — команды `omnitron kb ...`
- [common](./common.md) — вспомогательные примитивы, которые kb использует внутри
