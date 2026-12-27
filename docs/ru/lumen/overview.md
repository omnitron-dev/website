---
id: "ru/lumen/overview"
slug: "/ru/docs/lumen/overview"
title: "Обзор Lumen"
description: "Создайте статический сайт документации с помощью Lumen и выберите пакеты, необходимые для вашей публикации."
locale: "ru"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen — это компилятор документов и издательская система Omnitron. Она преобразует корпус документов в форматах Markdown и PDX в статический HTML, локальный поисковый индекс, зеркала в Markdown и экспорты для чтения агентами. Типизированное дерево документа и граф корпуса связывают эти выходные артефакты с маршрутами, заголовками, ссылками и метаданными доступа.

Используйте её для сайта документации продукта, инженерной базы знаний или технической публикации, где нужны как удобные для чтения страницы, так и структурированное повторное использование. Островки React добавляют интерактивные примеры там, где они полезны. Этот сайт использует такой подход с компонентами Prism; обычный документ остаётся читаемым ещё до загрузки интерактивных элементов управления.

## Начните с вопроса, на который вам нужно ответить {#start-with-the-question-you-need-to-answer}

| Вопрос | Что читать дальше |
| --- | --- |
| Что происходит между исходным файлом и браузером? | Раздел [Архитектура](./architecture.md) описывает разбор, проверки, проекцию, рендеринг и активацию |
| Какие части уже готовы, а какие требуют доработки в приложении? | Раздел [Сценарии использования](./use-cases.md) разделяет статическую публикацию и аутентифицированные сервисы |
| Как система соотносится с другими инструментами документации? | Раздел [Инженерное сравнение](./comparison.md) рассматривает рендеринг, авторскую работу, поиск и эксплуатационные затраты |
| С чем можно повзаимодействовать на практике? | Раздел [Витрина возможностей](./showcase.md) содержит рабочие примеры и объясняет границы их выполнения |
| Как написать страницу? | Раздел [Создание документов](./authoring.md) охватывает директивы, типизированные примеры, математику и песочницы |

## Выберите границы {#choose-the-boundary}

| Пакет | Зона ответственности |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Разбор Markdown/PDX, типизированные узлы, преобразования в HTML/Markdown/Typst, подсветка синтаксиса, поддержка математики и диаграмм |
| `@omnitron-dev/lumen` | Граф корпуса, шлюзы верификации, статическая генерация и CLI |
| `@omnitron-dev/lumen-ui` | Макеты документации, интерфейс локального поиска и общий контекст React для избирательно активируемых островков |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Сервисы документов в приложении Titan, предоставляемые через Netron, проекция доступа, редактирование с учётом ревизий и HTTP-адаптер MCP |
| `@omnitron-dev/lumen-migrate` | Преобразование контента из Docusaurus и сравнение маршрутов и якорей |

Prism предоставляет систему компонентов React, дизайн-токены и элементы управления для исследований и документов; Lumen обеспечивает жизненный цикл документа и публикации. Их роли дополняют друг друга.

Статической сборке не нужен сервер Titan. Добавляйте Titan-Lumen только тогда, когда приложению требуются аутентифицированные сервисы работы с документами. Публичный статический артефакт доступен для чтения любому, кто получил его файлы; сборки с ограниченным доступом требуют соответствующей границы хостинга.

## Соберите сайт документации {#build-a-document-site}

Начните с одного документа и одного файла конфигурации. Исходный каталог определяет маршруты документов. При правилах маршрутизации по умолчанию файл `docs/intro.md` становится маршрутом `/docs/intro`.

:::filetree{title="Техническое руководство"}
- `docs/` — исходники публичных документов
  - `intro.md` — первая страница
- `lumen.config.ts` — конфигурация сборки
:::

Явно задайте входной и выходной каталоги:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Команда `build` отклоняет некорректные маршруты и битые внутренние ссылки до публикации результата. Команда `serve` запускает предпросмотр существующей сборки; она не поднимает бэкенд и не развёртывает сайт. Команда `dev` пересобирает отслеживаемый контент и перезагружает локальный предпросмотр. Перезапустите её после изменения конфигурации сборки.

## Чтение и повторное использование корпуса {#read-and-reuse-the-corpus}

У каждого публичного документа есть зеркало в формате Markdown. [Эта страница в виде Markdown](/ru/docs/lumen/overview.md), [индекс для агентов](https://omnitron.dev/llms.txt) и [полный публичный корпус](https://omnitron.dev/llms-full.txt) формируются из той же публичной проекции, что и сам сайт.

Откройте зеркало Markdown рядом с HTML-страницей и сравните заголовки. Индекс для агентов ссылается на отдельные документы. Полный корпус объединяет их для клиентов, которым нужна загрузка одним файлом.

Аудитория статической сборки по умолчанию анонимна. Документы и разделы с ограниченным доступом отсекаются проекцией ещё до создания HTML, поискового индекса или экспортов для агентов. Не размещайте секреты в публичном контенте или клиентских пропсах.

## Локальный доступ по MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Официальный MCP SDK обслуживает инструменты `search_corpus`, `get_document` и `lumen_inspect_ast`. Пути к ресурсам задаются относительно корпуса, например `lumen://corpus/docs/intro.md`. Локальная конечная точка открывает только анонимную проекцию: документы и разделы с ограниченным доступом отсутствуют в поиске, ресурсах и выводе AST. Отсутствующие или некорректные корпуса отклоняются при запуске.

Этой локальной границей доверия владеет порождающий процесс. Роли, переданные вызывающей стороной, не предоставляют доступ. Для аутентифицированных вызовов в реальном времени через Netron используйте адаптер Titan-Lumen. Оба адаптера используют общую изолированную точку входа только для Node — `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); корневой модуль AST и браузерная точка входа не импортируют серверный SDK. Диагностические сообщения направляются в stderr, а транспорт закрывает входной поток при превышении лимита буфера в 1 МиБ ещё до прихода символа новой строки.

## Программный API корпуса и сборки {#programmatic-corpus-and-build-api}

Сайты и инструменты, встраивающие Lumen напрямую, могут программно вызывать его граф корпуса, шлюзы верификации, статический сборщик и исполнитель CLI:

| Точка входа | Ключевые экспорты |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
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

`CorpusGraph` может отслеживать опубликованные математические утверждения (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) в разных редакциях и локалях и пересчитывать обоснование всякий раз, когда исходный документ заменяется или удаляется:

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

Вызывайте `projectCorpus(graph, { roles })` перед проверкой `getMathSupport` для аудитории с ограниченным доступом, чтобы исключённые источники не могли обеспечивать поддержку доказательств; используйте `resolveMathRef(anchor, docId)`, когда несколько редакций разделяют один и тот же якорь.

## Текущие границы возможностей {#current-boundaries}

В CLI реализованы работающая статическая генерация, проверки корпуса, публичные экспорты, локальный MCP, экспорт в PDF и сгенерированные типы идентификаторов. Более богатые сервисы представляют собой отдельные интеграции: Titan-Lumen должен быть настроен внутри приложения, а компонент редактора сам по себе не создаёт сервис сохранения данных.

Метаданные локалей, проверки устаревания переводов и индексация Pagefind по каждой локали встроены в систему (включая индексы заголовков по локалям и верифицированную таблицу сегментации для японского языка при наличии японской сегментации ICU), тогда как рабочие процессы подготовки переводов, интерфейс переключателя локалей и версионирование документации остаются интеграциями на уровне сайта. Проверяйте многоязычный поиск явно. Точно так же блок кода в разметке сам по себе не является протестированной программой: `codeExamplesGate` проверяет пустые примеры верхнего уровня, а Twoslash анализирует только явно помеченные блоки кода. См. [границы верификации](./architecture.md#what-checks-prove).

## Смотрите также {#continue}

- [Архитектура и верификация](./architecture.md)
- [Варианты развёртывания и сценарии использования](./use-cases.md)
- [Инженерное сравнение](./comparison.md)
- [Рабочая витрина возможностей](./showcase.md)
- [Справочник по созданию документов](./authoring.md)
- [Сборка этого сайта](./this-site.md)
- [Точные публичные экспорты пакетов](../reference/api-index.mdx)
