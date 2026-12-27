---
sidebar_position: 6
id: "ru/utilities/kb"
slug: "/ru/docs/utilities/kb"
title: "База знаний (kb)"
description: "Фреймворк базы знаний — анализ кода и семантический поиск."
locale: "ru"
canonicalId: "utilities/kb"
canonicalSha256: "2ef79f704acf7e0d"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк базы знаний для извлечения, индексации и запроса
структурированной информации из кодовых баз TypeScript.
Обеспечивает работу MCP-сервера Omnitron (`omnitron kb mcp`),
позволяя агентам анализировать кодовую базу с помощью тех же
примитивов, которые использует остальная часть стека.

Проверено по `packages/kb/src/`.

## Возможности {#what-it-does}

- **Извлекает** структурированные знания (символы, модули, паттерны,
  подводные камни, документацию) из пакетов TypeScript.
- **Индексирует** извлечённые данные в гибридное хранилище с
  полнотекстовым и семантическим поиском.
- **Выполняет запросы** на естественном языке и точный поиск по
  символам и паттернам.

Полный цикл: от файлов `.ts` на диске до ответов на вопросы
«как канонически сделать X» за миллисекунды.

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

| Тип | Описание | Пример |
| ---- | ---- | ------- |
| **Symbol** (символ) | Класс, интерфейс, тип, функция, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** (модуль) | Пакет или функциональный модуль | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** (паттерн) | Канонический рецепт разработки | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** (подводный камень) | Известная проблема + критическое предупреждение | «Не используйте await внутри @PostConstruct» |
| **Spec** (спецификация) | Документ спецификации | «Спецификация платёжного движка v0.2» |
| **Doc** (документация) | Развёрнутый документ в Markdown | README, CONTRIBUTING, проектные документы |

Каждая запись содержит: id, type, name, summary, body, related
(перекрёстные ссылки), source-location (файл и строка).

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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` заполняет разумные значения по умолчанию (`symbols: true`,
стандартный набор декораторов, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). Механизм обнаружения обходит рабочую область
в поисках каждого файла `kb/kb.config.ts`, а индексатор объединяет
результаты в центральном хранилище.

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

→ На странице [Omnitron MCP](../omnitron/mcp.md) подробно описана
интеграция с агентами.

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

Форматы возвращаемых данных соответствуют ответам инструментов MCP —
см. [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бэкенды хранилища {#store-backends}

| Бэкенд | Когда использовать | Примечания |
| ------- | ---- | ----- |
| **SurrealKV** (по умолчанию) | Локально для одного пользователя | Файловое хранилище; сохраняется между перезапусками |
| **SurrealDB** (удалённый) | Общий командный индекс | Требует запущенного экземпляра SurrealDB |
| **In-memory** | CI / тесты | Энергозависимое (в памяти) |

Интерфейс хранилища (`IKbStore`) является подключаемым — он
предоставляет методы обновления/вставки для конкретных типов и
гибридный метод `query`:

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

`SurrealKbStore` (из `@omnitron-dev/kb/surreal`) — единственная
поставляемая реализация; реализуйте `IKbStore`, чтобы подключить kb
к любому предпочтительному хранилищу. Пакет `@omnitron-dev/kb/surreal`
также экспортирует `KB_SCHEMA` и `getVectorIndexSchema(dimensions)` для
прямой инициализации или инспекции схемы SurrealDB.

## Интеграция с Titan DI и экспорты подпутей {#titan-di-and-subpaths}

Приложения на базе Titan могут зарегистрировать базу знаний напрямую
через `@omnitron-dev/kb/titan`:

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

`KnowledgeBaseModule.forRoot` регистрирует `KB_CONFIG`, `KB_STORE`
(на базе `SurrealKbStore`) и `KB_SERVICE` (`KnowledgeBaseService`) как
синглтоны.

Низкоуровневые инструменты для извлечения данных и работы со
спецификациями доступны через выделенные подпути:

| Точка входа | Основные экспорты |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Гибридный поиск {#hybrid-search}

Два индекса на каждую запись:

| Индекс | Драйвер | Сценарий использования |
| ----- | ------ | -------- |
| **Полнотекстовый BM25** | Встроенный в SurrealKV | Точное / частичное совпадение имён; запросы по ключевым словам |
| **Семантические эмбеддинги** | Опционально (зависит от настроенной модели) | Вопросы в свободной форме, перефразирования |

Запрос по умолчанию выполняет поиск по обоим индексам и объединяет
ранжирование. Поиск исключительно по ключевым словам работает без
эмбеддингов; для семантических запросов необходимо подключить модель
эмбеддингов.

### Настройка модели эмбеддингов {#embedding-model-setup}

По умолчанию `KnowledgeBase` использует `NullEmbeddingProvider` (без
семантических векторов). Чтобы включить семантический поиск, передайте
реальный провайдер — провайдеры эмбеддингов находятся в подпути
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

Поставляемые провайдеры: `NullEmbeddingProvider` (по умолчанию, также
экспортируется из корня пакета), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` и `VoyageEmbeddingProvider`. Без реального
провайдера семантический поиск не выполняется, но полнотекстовый поиск
продолжает работать.

## Обнаружение {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` запускает этот процесс внутри `reindex()`. Конструктор
принимает путь к встроенным сквозным спецификациям; метод
`discover(workspaceRoot)` находит все файлы `kb/kb.config.ts` в рабочей
области без необходимости перечислять их вручную.

## Когда использовать напрямую {#when-youd-use-this-directly}

- **Создание собственного MCP-сервера** со специфичными для проекта
  инструментами поверх стандартной базы знаний kb.
- **Программная генерация документации** на основе записей базы знаний.
- **Внутренний интерфейс поиска** — подключение запросов к kb к строке
  поиска.
- **Архитектурные отчёты** — запросы вроде «что зависит от titan-auth»
  для построения графов зависимостей.

Для большинства пользователей достаточно CLI-команды `omnitron kb mcp`.

## Производительность {#performance}

| Операция | Время |
| -- | ---- |
| Индексация 1 000 исходных файлов (полная) | ~10–30 с |
| Инкрементальная переиндексация 1 изменённого файла | ~50–200 мс |
| Полнотекстовый запрос | менее 10 мс |
| Семантический запрос (с эмбеддингами) | ~50–200 мс (холодный); менее 50 мс (тёплый) |
| Запуск MCP-сервера (холодный) | ~1–3 с |
| Вызов инструмента MCP (тёплый) | ~10–50 мс |

Основное время занимает модель эмбеддингов; всё остальное выполняется
практически мгновенно.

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

Одно и то же хранилище обслуживает запросы как людей, так и агентов —
отдельного «агентского API» нет.

## См. также {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — интеграция с агентами,
  построенная на базе этого пакета
- [Omnitron / База знаний CLI](../omnitron/cli.md#knowledge-base-mcp) —
  команды `omnitron kb ...`
- [common](./common.md) — вспомогательные примитивы, используемые в kb
  внутри
