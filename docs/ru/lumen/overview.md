---
id: "ru/lumen/overview"
slug: "/ru/docs/lumen/overview"
title: "Обзор Lumen"
description: "Создайте статический сайт документации с помощью Lumen и выберите пакеты, необходимые для вашей публикации."
locale: "ru"
canonicalId: "lumen/overview"
canonicalSha256: "ed3d95d6f8827c51"
---

# Lumen {#lumen}

Lumen — это компилятор документов и издательская система Omnitron. Она преобразует корпус документов Markdown и PDX в статический HTML, локальный поисковый индекс, зеркала Markdown и экспорты, пригодные для чтения агентами. Типизированное дерево документов и граф корпуса связывают эти выходные данные с маршрутами, заголовками, ссылками и метаданными доступа.

Используйте её для сайта документации продукта, инженерной базы знаний или технической публикации, которым требуются как удобные для чтения страницы, так и структурированное повторное использование. Острова React добавляют интерактивные примеры там, где они полезны. Этот сайт использует такой подход с компонентами Prism; обычный документ остаётся читаемым ещё до загрузки интерактивных элементов управления.

## Начните с вопроса, на который нужно ответить {#start-with-the-question-you-need-to-answer}

| Вопрос | Что читать дальше |
| --- | --- |
| Что происходит между исходным файлом и браузером? | [Архитектура](./architecture.md) описывает разбор, проверки, проекцию, рендеринг и активацию |
| Какие части готовы, а какие требуют доработки в приложении? | [Сценарии использования](./use-cases.md) разделяют статическую публикацию и аутентифицированные сервисы |
| Как система соотносится с другими инструментами документации? | [Инженерное сравнение](./comparison.md) рассматривает рендеринг, написание текстов, поиск и эксплуатационные расходы |
| С чем можно по-настоящему взаимодействовать? | [Демонстрация](./showcase.md) содержит рабочие примеры и объясняет границы их выполнения |
| Как написать страницу? | [Написание документации](./authoring.md) охватывает директивы, типизированные примеры, математику и песочницы |

## Выбор границы {#choose-the-boundary}

| Пакет | Зона ответственности |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Разбор Markdown/PDX, типизированные узлы, преобразования HTML/Markdown/Typst, подсветка синтаксиса, поддержка математики и диаграмм |
| `@omnitron-dev/lumen` | Граф корпуса, шлюзы проверки, статическая генерация и CLI |
| `@omnitron-dev/lumen-ui` | Макеты документации, интерфейс локального поиска и общий контекст React для выборочно активируемых островов |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Сервисы документов, предоставляемые через Netron в приложении Titan, проекция доступа, редактирование с учётом ревизий и HTTP-адаптер MCP |
| `@omnitron-dev/lumen-migrate` | Конвертация контента Docusaurus и сравнение маршрутов/якорей |

Prism предоставляет систему компонентов React, дизайн-токены и элементы управления для исследований и документов; Lumen обеспечивает жизненный цикл документов и публикаций. Их роли дополняют друг друга.

Для статической сборки сервер Titan не нужен. Добавляйте Titan-Lumen только тогда, когда приложению требуются аутентифицированные сервисы документов. Публичный статический артефакт доступен для чтения каждому, кто получает его файлы; сборки с ограниченным доступом требуют соответствующей границы хостинга.

## Создание сайта документации {#build-a-document-site}

Начните с одного документа и одного файла конфигурации. Исходный каталог определяет маршруты документов. При правилах маршрутизации по умолчанию `docs/intro.md` становится `/docs/intro`.

:::filetree{title="Инженерное руководство"}
- `docs/` — публичные исходники документов
  - `intro.md` — первая страница
- `lumen.config.ts` — конфигурация сборки
:::

Укажите входной и выходной каталоги явно (`defineLumenConfig` по умолчанию задаёт `'dist'` для `outDir`, `'http://localhost:3000'` для `url`, `'/'` для `baseUrl`, `false` для `trailingSlash` и `'dark'` для `theme.defaultMode`):

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'dist',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check [--root <dir>] [--json | --format json] [--strict] [--gates <names>]
lumen build [--root <dir>] [--outDir <dir>]
lumen dev   [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen serve [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen pdf   --outDir <dir> [--root <dir>]
lumen types --outDir <dir> [--root <dir>]   # emits lumen-corpus.d.ts (LumenDocumentId, LumenRoutePath, LumenMathObjectId)
lumen mcp   --stdio [--root <dir>]
```

Основные параметры `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`,
`url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`,
`clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`,
`labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` с `collapsed`/
`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` и
`pdf: { paperSections }`.

Команда `build` отклоняет некорректные маршруты и битые внутренние ссылки до публикации результатов. `serve` запускает предпросмотр существующей сборки; она не поднимает бэкенд и не развёртывает сайт. `dev` пересобирает отслеживаемый контент и перезагружает локальный предпросмотр. Перезапустите её после изменения конфигурации сборки.

## Чтение и повторное использование корпуса {#read-and-reuse-the-corpus}

У каждого публичного документа есть зеркало в формате Markdown. [Эта страница в формате Markdown](/ru/docs/lumen/overview.md), [индекс для агентов](https://omnitron.dev/llms.txt) и [полный публичный корпус](https://omnitron.dev/llms-full.txt) создаются из той же публичной проекции, что и сам сайт.

Откройте зеркало Markdown рядом со страницей HTML и сравните заголовки. Индекс для агентов ссылается на отдельные документы. Полный корпус объединяет их для клиентов, которым нужна загрузка одним файлом.

Статическая аудитория по умолчанию — анонимная. Документы и разделы с ограниченным доступом исключаются на этапе проекции ещё до формирования HTML, поискового индекса или экспортов для агентов. Не размещайте секреты в публичном контенте или клиентских пропсах.

## Локальный доступ по MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Официальный MCP SDK обслуживает `search_corpus`, `get_document` и
`lumen_inspect_ast`. Пути ресурсов задаются относительно корпуса, например
`lumen://corpus/docs/intro.md`. Локальная конечная точка предоставляет только
анонимную проекцию: документы и разделы с ограниченным доступом отсутствуют в
поиске, ресурсах и выводе AST. При запуске она отклоняет отсутствующие или
некорректные корпуса.

Порождающий процесс владеет этой локальной границей доверия. Роли, переданные
вызывающей стороной, доступ не предоставляют. Используйте адаптер Titan-Lumen
для аутентифицированных живых вызовов через Netron. Оба адаптера используют
общую изолированную точку входа только для Node — `@omnitron-dev/lumen-ast/mcp`
(`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`,
`LumenMcpCorpus`, `LumenMcpSearchResult`); корневой модуль AST и браузерная
точка входа не импортируют серверный SDK. Диагностика выводится в stderr, а
транспорт закрывает ввод, превышающий лимит буфера в 1 MiB, ещё до прихода
символа новой строки.

`createLumenMcpServer(corpus, identity)` создаёт автономный `McpServer` с
общесерверным лимитом `maxToolInputElements: 128`. Когда приложение уже владеет
экземпляром `McpServer` (со своими инструментами, ресурсами и лимитом хоста
`maxToolInputElements`), вызовите `registerLumenMcp(server, corpus)` **до**
`server.connect(transport)` (вызов после подключения выбросит исключение):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Каждый инструмент Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`)
применяет собственное рекурсивное ограничение в 128 элементов аргументов перед
строгой валидацией Zod, сохраняя точную JSON Schema для `tools/list` (меньшее
значение `maxToolInputElements` на стороне хоста по-прежнему применяется первым;
лимиты байтов транспорта настраиваются отдельно). `registerLumenMcp` резервирует
имена инструментов `search_corpus`, `get_document` и `lumen_inspect_ast`, шаблон
ресурса `'corpus'` и префикс URI `lumen://corpus/`. При любом конфликте имён
(включая регистрацию второго корпуса на том же сервере) функция откатывает все
записи, добавленные в ходе этого вызова, оставляя прежние возможности и
обработчики сервера нетронутыми. Хост-приложение по-прежнему отвечает за
аутентификацию, настройку транспорта, завершение работы и передачу ровно одной
авторизованной проекции корпуса на сервер.

## Программный API корпуса и сборки {#programmatic-corpus-and-build-api}

Сайты и инструменты, встраивающие Lumen напрямую, могут вызывать граф корпуса,
шлюзы проверки, статический сборщик и исполнитель CLI программно:

| Точка входа | Основные экспорты |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

### Математические публикации и альтернативы доказательств {#mathematical-publications}

`CorpusGraph` умеет отслеживать опубликованные математические утверждения
(`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`,
`CorpusMathOccurrence`, `CorpusMathSupport`) по редакциям и локалям и
пересчитывать поддержку всякий раз, когда исходный документ заменяется или
удаляется:

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

Вызывайте `projectCorpus(graph, { roles })` перед проверкой `getMathSupport` для
аудитории с ограниченным доступом, чтобы исключённые источники не могли
обеспечивать поддержку доказательств; используйте `resolveMathRef(anchor, docId)`,
когда несколько редакций разделяют один и тот же якорь.

## Текущие границы {#current-boundaries}

В CLI уже работают статическая генерация, проверки корпуса, публичные экспорты, локальный MCP, экспорт в PDF и сгенерированные типы идентификаторов. Более богатые сервисы подключаются как отдельные интеграции: Titan-Lumen нужно настроить внутри приложения, а компонент редактора сам по себе не создаёт сервис хранения данных.

Метаданные локалей, проверки устаревания переводов и индексация Pagefind по локалям встроены (включая полокальные индексы заголовков и верифицированную таблицу сегментации японского языка при наличии ICU-сегментации японского), тогда как рабочие процессы написания переводов, интерфейс переключения локалей и версионирование документации остаются интеграциями на уровне сайта. Проверяйте многоязычный поиск явно. Аналогично, блок кода не является протестированной программой: `codeExamplesGate` проверяет пустые примеры верхнего уровня, тогда как Twoslash анализирует только явно помеченные блоки. См. [границы верификации](./architecture.md#what-checks-prove).

## Смотрите также {#continue}

- [Архитектура и верификация](./architecture.md)
- [Варианты развёртывания и сценарии использования](./use-cases.md)
- [Инженерное сравнение](./comparison.md)
- [Рабочая демонстрация](./showcase.md)
- [Справочник по написанию документации](./authoring.md)
- [Сборка этого сайта](./this-site.md)
- [Точные публичные экспорты пакетов](../reference/api-index.mdx)
