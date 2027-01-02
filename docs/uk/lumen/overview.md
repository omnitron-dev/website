---
id: "uk/lumen/overview"
slug: "/uk/docs/lumen/overview"
title: "Огляд Lumen"
description: "Створіть статичний сайт документації за допомогою Lumen та оберіть пакети, потрібні вашій публікації."
locale: "uk"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen — це компілятор документів та видавнича система Omnitron. Вона перетворює корпус документів Markdown і PDX на статичний HTML, локальний пошуковий індекс, дзеркала у форматі Markdown та експорти, придатні для читання агентами. Типізоване дерево документа та граф корпусу пов’язують ці результати з маршрутами, заголовками, посиланнями та метаданими доступу.

Використовуйте її для сайту документації продукту, інженерної бази знань або технічної публікації, де потрібні як зручні для читання сторінки, так і структуроване повторне використання. Острівці React додають інтерактивні приклади там, де вони корисні. Цей вебсайт використовує такий підхід із компонентами Prism; звичайний документ залишається доступним для читання ще до завантаження інтерактивних елементів керування.

## Почніть із запитання, на яке потрібно відповісти {#start-with-the-question-you-need-to-answer}

| Запитання | Що прочитати далі |
| --- | --- |
| Що відбувається між вихідним файлом і браузером? | [Архітектура](./architecture.md) описує синтаксичний розбір, перевірки, проєкцію, рендеринг та активацію |
| Які частини вже готові, а які потребують доопрацювання на рівні застосунку? | [Сценарії використання](./use-cases.md) розмежовує статичну публікацію та автентифіковані сервіси |
| Чим вона відрізняється від інших інструментів документації? | [Інженерне порівняння](./comparison.md) аналізує рендеринг, написання текстів, пошук та витрати на експлуатацію |
| З чим можна реально повзаємодіяти? | [Демонстрація](./showcase.md) містить робочі приклади та пояснює межі їхнього виконання |
| Як написати сторінку? | [Написання документів](./authoring.md) охоплює директиви, типізовані приклади, математику та інтерактивні майданчики |

## Оберіть межу відповідальності {#choose-the-boundary}

| Пакет | Зона відповідальності |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Розбір Markdown/PDX, типізовані вузли, перетворення HTML/Markdown/Typst, підсвічування синтаксису, підтримка математики та діаграм |
| `@omnitron-dev/lumen` | Граф корпусу, шлюзи перевірки, статична генерація та CLI |
| `@omnitron-dev/lumen-ui` | Макети документації, інтерфейс локального пошуку та спільний контекст React для вибірково активованих острівців |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Документні сервіси у застосунку Titan, відкриті через Netron, проєкція доступу, редагування з урахуванням ревізій та HTTP-адаптер MCP |
| `@omnitron-dev/lumen-migrate` | Конвертація контенту Docusaurus та порівняння маршрутів і якорів |

Prism надає систему компонентів React, токени дизайну та елементи керування для досліджень і документів; Lumen забезпечує життєвий цикл документів і публікації. Їхні ролі доповнюють одна одну.

Статична збірка не потребує сервера Titan. Додавайте Titan-Lumen лише тоді, коли застосунку потрібні автентифіковані документні сервіси. Публічний статичний артефакт може прочитати кожен, хто отримав його файли; для привілейованих збірок потрібна відповідна межа хостингу.

## Створення сайту документації {#build-a-document-site}

Почніть з одного документа та одного файлу конфігурації. Вихідний каталог визначає маршрути документів. За стандартних правил маршрутизації `docs/intro.md` стає `/docs/intro`.

:::filetree{title="Інженерний посібник"}
- `docs/` — публічні вихідні файли документації
  - `intro.md` — перша сторінка
- `lumen.config.ts` — конфігурація збірки
:::

Явно задайте вхідний і вихідний каталоги (`defineLumenConfig` за замовчуванням встановлює `outDir` у `'dist'`, `url` у `'http://localhost:3000'`, `baseUrl` у `'/'`, `trailingSlash` у `false`, а `theme.defaultMode` у `'dark'`):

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

Основні параметри `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `titleTemplate` (формат вкладки браузера, що містить один `{title}` і щонайбільше один `{site}`, наприклад `'{title} · {site}'`, без зміни `<h1>`, `og:title` чи дзеркал Markdown), `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` із `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `llmsFull` (за замовчуванням `{ mode: 'single' }`, або `{ mode: 'split', maxBytes }` для формування каталогу `llms-full.txt` для кожної мови з обмеженими за розміром частинами `llms-full/<locale>/NNNN.txt`), `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` та `pdf: { paperSections }`.

`build` відхиляє некоректні маршрути та зламані внутрішні посилання ще до публікації результатів. `serve` запускає попередній перегляд наявної збірки; ця команда не запускає бекенд і не розгортає сайт. `dev` перезбирає контент під час відстеження змін і перезавантажує локальний попередній перегляд. Перезапустіть її після зміни конфігурації збірки.

## Читання та повторне використання корпусу {#read-and-reuse-the-corpus}

Кожен публічний документ має дзеркало у форматі Markdown. [Ця сторінка у форматі Markdown](/uk/docs/lumen/overview.md), [індекс для агентів](https://omnitron.dev/llms.txt) та [повний публічний корпус](https://omnitron.dev/llms-full.txt) створюються з тієї самої публічної проєкції, що й сам сайт.

Відкрийте дзеркало Markdown поруч зі сторінкою HTML і порівняйте заголовки. Індекс для агентів посилається на окремі документи (а також на каталог `llms-full.txt`, коли увімкнено режим розділення). За замовчуванням `llms-full.txt` об’єднує всі видимі документи в один файл; із параметром `llmsFull: { mode: 'split', maxBytes }` файл `llms-full.txt` стає каталогом Markdown для кожної мови, який посилається на обмежені за розміром частини `llms-full/<locale>/0001.txt`, зберігаючи кожен документ цілісним.

Стандартна статична аудиторія — анонімна. Документи та розділи з обмеженим доступом вилучаються на етапі проєкції ще до створення HTML, пошукового індексу або експортів для агентів. Не розміщуйте секрети у публічному контенті або клієнтських пропсах.

## Локальний доступ MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Офіційний MCP SDK обслуговує інструменти `search_corpus`, `get_document` та `lumen_inspect_ast`. Шляхи ресурсів є відносними до корпусу, наприклад `lumen://corpus/docs/intro.md`. Локальна кінцева точка відкриває лише анонімну проєкцію: документи й розділи з обмеженим доступом відсутні у пошуку, ресурсах і виводі AST. Вона відхиляє відсутній або некоректний корпус під час запуску.

Процес, що запускає сервер, володіє цією локальною межею довіри. Ролі, передані викликачем, не надають доступу. Використовуйте адаптер Titan-Lumen для автентифікованих викликів у реальному часі через Netron. Обидва адаптери спільно використовують ізольовану точку входу лише для Node — `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); кореневий модуль AST і браузерна точка входу не імпортують серверний SDK. Діагностичні повідомлення виводяться в stderr, а транспорт закриває вхідний потік, якщо той перевищує буферний ліміт у 1 MiB ще до появи символу нового рядка.

`createLumenMcpServer(corpus, identity)` створює окремий `McpServer` із загальносерверним обмеженням `maxToolInputElements: 128`. Коли застосунок уже має власний `McpServer` (зі своїми інструментами, ресурсами та обмеженням хоста `maxToolInputElements`), викличте `registerLumenMcp(server, corpus)` **до** `server.connect(transport)` (виклик після підключення призведе до винятку):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Кожен інструмент Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) застосовує власне рекурсивне обмеження у 128 елементів аргументів перед суворою валідацією Zod, зберігаючи точну схему JSON Schema для `tools/list` (менше значення `maxToolInputElements` на рівні хоста все одно застосовується першим; обмеження байтів транспорту налаштовуються окремо). `registerLumenMcp` резервує імена інструментів `search_corpus`, `get_document` та `lumen_inspect_ast`, шаблон ресурсу `'corpus'` і префікс URI `lumen://corpus/`. У разі будь-якого конфлікту імен (зокрема під час реєстрації другого корпусу на тому самому сервері) функція відкочує кожен запис, доданий під час цього виклику, і залишає попередні можливості та обробники сервера без змін. Застосунок-хост залишається відповідальним за автентифікацію, налаштування транспорту, завершення роботи та надання однієї авторизованої проєкції корпусу на сервер.

## Програмний API корпусу та збірки {#programmatic-corpus-and-build-api}

Сайти та інструменти, які безпосередньо вбудовують Lumen, можуть програмно викликати його граф корпусу, шлюзи перевірки, статичний збирач і виконавець CLI:

| Точка входу | Основні експорти |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenLlmsFullConfigSchema`, `LumenLlmsFullConfig`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateLlmsFullFiles`, `LlmsFullFiles`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

### Математичні публікації та альтернативи доведень {#mathematical-publications}

`CorpusGraph` може відстежувати опубліковані математичні твердження (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) між виданнями й локалями та перераховувати підтримку щоразу, коли вихідний документ замінюється або видаляється:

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

Викликайте `projectCorpus(graph, { roles })` перед перевіркою `getMathSupport` для обмеженої аудиторії, щоб виключені джерела не могли надавати підтвердження доведення; використовуйте `resolveMathRef(anchor, docId)`, коли кілька видань мають однаковий якір.

## Поточні межі {#current-boundaries}

CLI містить робочу статичну генерацію, перевірки корпусу, публічні експорти, локальний MCP, експорт у PDF та згенеровані типи ідентифікаторів. Розширені сервіси є окремими інтеграціями: Titan-Lumen потрібно налаштувати всередині застосунку, а компонент редактора сам по собі не створює сервіс збереження даних.

Метадані локалей, перевірки застарілості перекладів та індексування Pagefind для кожної локалі є вбудованими (зокрема поіндексовані заголовки для кожної локалі та перевірена таблиця сегментації японської мови за наявності сегментації ICU для японської), тоді як робочі процеси написання перекладів, елементи перемикача локалей та версіонування документації залишаються інтеграціями на рівні сайту. Перевіряйте багатомовний пошук явно. Так само блок коду не є протестованою програмою: `codeExamplesGate` перевіряє порожні приклади верхнього рівня, тоді як Twoslash аналізує лише явно позначені блоки коду. Див. [межі перевірки](./architecture.md#what-checks-prove).

## Дивіться також {#continue}

- [Архітектура та перевірка](./architecture.md)
- [Варіанти розгортання та сценарії використання](./use-cases.md)
- [Інженерне порівняння](./comparison.md)
- [Робоча демонстрація](./showcase.md)
- [Довідник зі створення документів](./authoring.md)
- [Збірка цього сайту](./this-site.md)
- [Точний перелік публічних експортів пакетів](../reference/api-index.mdx)
