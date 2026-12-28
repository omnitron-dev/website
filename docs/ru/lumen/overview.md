---
id: "ru/lumen/overview"
slug: "/ru/docs/lumen/overview"
title: "Обзор Lumen"
description: "Создайте статический сайт документации с помощью Lumen и выберите пакеты, необходимые для вашей публикации."
locale: "ru"
canonicalId: "lumen/overview"
canonicalSha256: "d65402ba680f1221"
---

# Lumen {#lumen}

Lumen — это компилятор документов и система публикаций Omnitron. Он преобразует корпус документов Markdown и PDX в статический HTML, локальный поисковый индекс, зеркала в формате Markdown и экспорты для чтения агентами. Типизированное дерево документов и граф корпуса связывают эти выходные данные с маршрутами, заголовками, ссылками и метаданными доступа.

Используйте его для сайта документации продукта, инженерной базы знаний или технической публикации, которым нужны как удобные для чтения страницы, так и структурированное повторное использование. React-острова добавляют интерактивные примеры там, где они полезны. Этот сайт использует такой подход с компонентами Prism; обычный документ остаётся читаемым ещё до загрузки его интерактивных элементов управления.

## Начните с вопроса, на который вам нужно ответить {#start-with-the-question-you-need-to-answer}

| Вопрос | Что читать дальше |
| --- | --- |
| Что происходит между исходным файлом и браузером? | [Архитектура](./architecture.md) описывает разбор, проверки, проекцию, рендеринг и активацию |
| Какие части уже готовы, а какие требуют доработки в приложении? | [Сценарии использования](./use-cases.md) разделяют статическую публикацию и аутентифицированные сервисы |
| Как система соотносится с другими инструментами документации? | [Инженерное сравнение](./comparison.md) рассматривает рендеринг, написание материалов, поиск и эксплуатационные затраты |
| С чем я действительно могу взаимодействовать? | [Витрина примеров](./showcase.md) содержит рабочие примеры и объясняет границы их выполнения |
| Как написать страницу? | [Создание материалов](./authoring.md) охватывает директивы, типизированные примеры, математику и песочницы |

## Выберите границу ответственности {#choose-the-boundary}

| Пакет | Зона ответственности |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Разбор Markdown/PDX, типизированные узлы, преобразования в HTML/Markdown/Typst, подсветка синтаксиса, поддержка математики и диаграмм |
| `@omnitron-dev/lumen` | Граф корпуса, шлюзы верификации, статическая генерация и CLI |
| `@omnitron-dev/lumen-ui` | Макеты документации, интерфейс локального поиска и общий контекст React для избирательно активируемых островов |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Сервисы документов, предоставляемые через Netron в приложении Titan, проекция доступа, редактирование с учётом ревизий и HTTP-адаптер MCP |
| `@omnitron-dev/lumen-migrate` | Конвертация контента из Docusaurus и сравнение маршрутов и якорей |

Prism предоставляет систему компонентов React, дизайн-токены и элементы управления для исследований и документов; Lumen обеспечивает жизненный цикл документов и публикаций. Их роли дополняют друг друга.

Статической сборке не нужен сервер Titan. Добавляйте Titan-Lumen только тогда, когда приложению требуются аутентифицированные сервисы документов. Публичный статический артефакт может прочитать любой, кто получит его файлы; для привилегированных сборок требуется соответствующая граница хостинга.

## Создайте сайт документации {#build-a-document-site}

Начните с одного документа и одного файла конфигурации. Исходный каталог определяет маршруты документов. При правилах маршрутизации по умолчанию `docs/intro.md` становится `/docs/intro`.

:::filetree{title="Инженерное руководство"}
- `docs/` — публичные исходники документов
  - `intro.md` — первая страница
- `lumen.config.ts` — конфигурация сборки
:::

Задайте каталоги ввода и вывода явно (по умолчанию `defineLumenConfig` задаёт для `outDir` значение `'dist'`, для `url` — `'http://localhost:3000'`, для `baseUrl` — `'/'`, для `trailingSlash` — `false`, а для `theme.defaultMode` — `'dark'`):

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

`build` отклоняет некорректные маршруты и битые внутренние ссылки до публикации результата. `serve` открывает предпросмотр существующей сборки; он не запускает бэкенд и не выполняет развёртывание сайта. `dev` пересобирает отслеживаемый контент и перезагружает локальный предпросмотр. Перезапустите его после изменения конфигурации сборки.

## Чтение и повторное использование корпуса {#read-and-reuse-the-corpus}

У каждого публичного документа есть зеркало в формате Markdown. [Эта страница в формате Markdown](/ru/docs/lumen/overview.md), [индекс для агентов](https://omnitron.dev/llms.txt) и [полный публичный корпус](https://omnitron.dev/llms-full.txt) формируются из той же публичной проекции, что и сам сайт.

Откройте зеркало Markdown рядом с HTML-страницей и сравните заголовки. Индекс для агентов содержит ссылки на отдельные документы. Полный корпус объединяет их для клиентов, которым нужна загрузка одним файлом.

Статическая аудитория по умолчанию является анонимной. Документы и разделы с ограниченным доступом исключаются на этапе проекции до генерации HTML, поискового индекса или экспортов для агентов. Не размещайте секреты в публичном контенте или свойствах клиента.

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
вызывающей стороной, не предоставляют доступ. Для аутентифицированных вызовов в
реальном времени через Netron используйте адаптер Titan-Lumen. Оба адаптера
совместно используют изолированную точку входа только для Node
`@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`,
`MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); корневая
точка входа AST и браузерная точка входа не импортируют серверный SDK.
Диагностика выводится в stderr, а транспорт закрывает ввод, превышающий лимит
буфера в 1 МиБ, ещё до получения символа новой строки.

## Программный API корпуса и сборки {#programmatic-corpus-and-build-api}

Сайты и инструменты, напрямую встраивающие Lumen, могут программно вызывать его
граф корпуса, шлюзы верификации, статический сборщик и исполнитель CLI:

| Точка входа | Ключевые экспорты |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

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

### Математические публикации и альтернативные доказательства {#mathematical-publications}

`CorpusGraph` может отслеживать опубликованные математические утверждения
(`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`,
`CorpusMathOccurrence`, `CorpusMathSupport`) по редакциям и локалям и
пересчитывать подтверждения каждый раз, когда исходный документ заменяется или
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

Выполните запрос `projectCorpus(graph, { roles })` перед проверкой
`getMathSupport` для аудитории с ограниченным доступом, чтобы исключённые
источники не могли служить подтверждением доказательства; используйте
`resolveMathRef(anchor, docId)`, когда несколько редакций используют один и тот
же якорь.

## Текущие границы {#current-boundaries}

CLI поддерживает рабочую статическую генерацию, проверки корпуса, публичные экспорты, локальный MCP, экспорт в PDF и сгенерированные типы идентификаторов. Более развитые сервисы реализованы как отдельные интеграции: Titan-Lumen необходимо настраивать внутри приложения, а компонент редактора сам по себе не создаёт сервис хранения данных.

Метаданные локалей, проверки устаревания переводов и индексация Pagefind по каждой локали встроены в систему (включая индексы заголовков по локалям и верифицированную таблицу японской сегментации при наличии японской сегментации ICU), тогда как рабочие процессы подготовки переводов, элементы интерфейса переключения локалей и версионирование документации остаются интеграциями уровня сайта. Проверяйте многоязычный поиск явно. Аналогично, блок кода не является протестированной программой: `codeExamplesGate` проверяет пустые примеры верхнего уровня, в то время как Twoslash анализирует только явно помеченные блоки кода. См. [границы верификации](./architecture.md#what-checks-prove).

## Смотрите также {#continue}

- [Архитектура и верификация](./architecture.md)
- [Варианты развёртывания и сценарии использования](./use-cases.md)
- [Инженерное сравнение](./comparison.md)
- [Рабочая витрина примеров](./showcase.md)
- [Справочник по созданию материалов](./authoring.md)
- [Сборка этого сайта](./this-site.md)
- [Точные публичные экспорты пакетов](../reference/api-index.mdx)
