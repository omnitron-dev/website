---
sidebar_position: 6
id: "ru/utilities/kb"
slug: "/ru/docs/utilities/kb"
title: "База знаний (kb)"
description: "Фреймворк базы знаний — анализ кода и семантический поиск."
locale: "ru"
canonicalId: "utilities/kb"
canonicalSha256: "f2baf841bf6a5927"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Фреймворк базы знаний для извлечения, индексации и выполнения запросов
к структурированной информации из кодовых баз TypeScript. Обеспечивает
работу MCP-сервера Omnitron (`omnitron kb mcp`), позволяя агентам
анализировать кодовую базу с помощью тех же примитивов, которые
использует остальной стек.

Проверено по `packages/kb/src/`.

## Что он делает {#what-it-does}

- **Извлекает** структурированные знания (символы, модули, паттерны,
  подводные камни, документацию) из пакетов TypeScript.
- **Индексирует** извлечённые данные в гибридное хранилище
  (полнотекстовый + семантический поиск).
- **Обрабатывает запросы** на естественном языке, а также точный
  поиск по символам и паттернам.

Полный цикл: от `.ts`-файлов на диске до ответов на вопросы «как сделать
X каноническим способом» за миллисекунды.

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
| **Symbol** (Символ) | Класс, интерфейс, тип, функция, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** (Модуль) | Пакет или функциональный модуль | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** (Паттерн) | Канонический рецепт разработки | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** (Подводный камень) | Известная проблема и критическое предупреждение | «Не используйте await внутри @PostConstruct» |
| **Spec** (Спецификация) | Документ спецификации | «Спецификация платёжного движка v0.2» |
| **Doc** (Документация) | Подробная документация в Markdown | README, CONTRIBUTING, проектные документы |

Каждая запись содержит: id, type, name, summary, body, related
(перекрёстные ссылки), source-location (файл и строка).

## Конфигурация на уровне пакета — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Каждый пакет предоставляет собственные правила извлечения из файла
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

Функция `defineKnowledge` подставляет разумные значения по умолчанию
(`symbols: true`, стандартный набор декораторов,
`entryPoints: ['src/index.ts']`, `specs: './specs'`). Механизм обнаружения
обходит рабочее пространство в поисках каждого файла `kb/kb.config.ts`,
а индексатор объединяет результаты в центральном хранилище.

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

→ Подробнее об интеграции с агентами читайте на странице
[Omnitron MCP](../omnitron/mcp.md).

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

Форматы возвращаемых данных соответствуют ответам инструментов MCP — см.
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Бэкенды хранилища {#store-backends}

| Бэкенд | Когда использовать | Примечания |
| ------ | ------------------ | ---------- |
| **SurrealKV** (по умолчанию) | Локально для одного пользователя | Файловое хранилище; сохраняет данные после перезапуска |
| **SurrealDB** (удалённый) | Общий индекс команды | Требуется запущенный экземпляр SurrealDB |
| **In-memory** | CI / тесты | Энергозависимое (данные в памяти) |

Интерфейс хранилища (`IKbStore`) является подключаемым — он включает
методы upsert для конкретных типов и гибридный метод `query`:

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
поставляемая реализация (`surrealdb` является опциональной
peer-зависимостью — установите её при использовании `SurrealKbStore`);
реализуйте `IKbStore`, чтобы подключить kb к любому предпочтительному
хранилищу. `@omnitron-dev/kb/surreal` также экспортирует `KB_SCHEMA`
и `getVectorIndexSchema(dimensions)` для прямой инициализации или
проверки схемы SurrealDB.

## Интеграция с Titan DI и экспорты подпутей {#titan-di-and-subpaths}

Приложения, работающие на Titan, могут регистрировать базу знаний
напрямую через `@omnitron-dev/kb/titan`:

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

`KnowledgeBaseModule.forRoot` регистрирует `KB_CONFIG`, `KB_STORE`
(на базе `SurrealKbStore`) и `KB_SERVICE` (`KnowledgeBaseService`) как
синглтоны. Пакет также поставляет бинарный файл CLI `kb-extract` и
экспортирует `Indexer` из корня пакета наряду с `KnowledgeBase`.

Низкоуровневые инструменты для извлечения данных и работы со
спецификациями доступны через отдельные подпути:

| Точка входа | Основные экспорты |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` и вспомогательные функции обнаружения манифестов пакетов |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Гибридный поиск {#hybrid-search}

Два индекса для каждой записи:

| Индекс | Драйвер | Сценарий использования |
| ------ | ------- | ---------------------- |
| **Полнотекстовый BM25** | Встроенный SurrealKV | Точные и частичные совпадения имён; запросы по ключевым словам |
| **Семантические эмбеддинги** | Опционально (зависит от настроенной модели) | Открытые вопросы, перефразировки |

Запрос по умолчанию запускает оба индекса и объединяет результаты
ранжирования. Запросы только по ключевым словам работают без
эмбеддингов; для семантических запросов необходимо подключить модель
эмбеддингов.

### Настройка модели эмбеддингов {#embedding-model-setup}

`KnowledgeBase` по умолчанию использует `NullEmbeddingProvider` (без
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
провайдера семантический поиск не выполняется (no-op) — полнотекстовый
поиск при этом продолжает работать.

## Обнаружение {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` запускает этот процесс внутренне во время `reindex()`.
Конструктор принимает путь к встроенным сквозным спецификациям; метод
`discover(workspaceRoot)` находит каждый файл `kb/kb.config.ts` в
рабочем пространстве без необходимости перечислять их вручную.

## Когда использовать напрямую {#when-youd-use-this-directly}

- **Создание собственного MCP-сервера** с инструментами, специфичными
  для проекта, поверх стандартной базы знаний kb.
- **Программная генерация документации** на основе записей KB.
- **Внутренний интерфейс поиска** — подключение запросов kb к строке
  поиска.
- **Архитектурные отчёты** — запросы вида «что зависит от titan-auth»
  для построения графов зависимостей.

Для большинства пользователей достаточно CLI `omnitron kb mcp`.

## Производительность {#performance}

| Операция | Время |
| -------- | ----- |
| Индексация 1 000 исходных файлов (полная) | ~10–30 с |
| Инкрементальная переиндексация 1 изменённого файла | ~50–200 мс |
| Полнотекстовый запрос | менее 10 мс |
| Семантический запрос (с эмбеддингами) | ~50–200 мс (холодный); менее 50 мс (тёплый) |
| Запуск MCP-сервера (холодный) | ~1–3 с |
| Вызов инструмента MCP (тёплый) | ~10–50 мс |

Основная нагрузка приходится на модель эмбеддингов; всё остальное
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

Хранилище представляет собой один и тот же артефакт, обслуживающий
запросы как людей, так и агентов — отдельного «API для агентов» нет.

## См. также {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — интеграция с агентами,
  построенная поверх этого пакета
- [Omnitron / База знаний CLI](../omnitron/cli.md#knowledge-base-mcp) —
  команды `omnitron kb ...`
- [common](./common.md) — служебные примитивы, которые kb использует внутри
