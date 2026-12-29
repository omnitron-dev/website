---
id: "uk/lumen/overview"
slug: "/uk/docs/lumen/overview"
title: "Огляд Lumen"
description: "Створіть статичний сайт документації за допомогою Lumen та оберіть пакети, потрібні для вашої публікації."
locale: "uk"
canonicalId: "lumen/overview"
canonicalSha256: "7ab9cb53ee60c56d"
---

# Lumen {#lumen}

Lumen — це компілятор документів і система публікації в Omnitron. Вона перетворює корпус документів у форматах Markdown та PDX на статичний HTML, локальний пошуковий індекс, дзеркала у форматі Markdown та експорти, придатні для зчитування агентами. Типізоване дерево документа та граф корпусу пов’язують ці результати з маршрутами, заголовками, посиланнями та метаданими доступу.

Використовуйте її для сайту документації продукту, інженерної бази знань або технічної публікації, якій потрібні як зручні для читання сторінки, так і структуроване повторне використання. Острівці React додають інтерактивні приклади там, де вони корисні. Цей вебсайт використовує саме такий підхід із компонентами Prism; звичайний документ залишається придатним для читання ще до завантаження його інтерактивних елементів керування.

## Почніть із запитання, на яке вам потрібно відповісти {#start-with-the-question-you-need-to-answer}

| Запитання | Що прочитати далі |
| --- | --- |
| Що відбувається між вихідним файлом і браузером? | [Архітектура](./architecture.md) простежує парсинг, перевірки, проєкцію, рендеринг та активацію |
| Які частини готові, а які потребують доопрацювання на рівні застосунку? | [Сценарії використання](./use-cases.md) розмежовують статичну публікацію та автентифіковані сервіси |
| Як система порівнюється з іншими інструментами документації? | [Інженерне порівняння](./comparison.md) розглядає рендеринг, створення контенту, пошук та експлуатаційні витрати |
| З чим я можу взаємодіяти на практиці? | [Демонстрація](./showcase.md) містить робочі приклади та пояснює межі їхнього виконання |
| Як написати сторінку? | [Створення контенту](./authoring.md) охоплює директиви, типізовані приклади, математичні формули та інтерактивні майданчики |

## Оберіть межу {#choose-the-boundary}

| Пакет | Відповідальність |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Парсинг Markdown/PDX, типізовані вузли, перетворення в HTML/Markdown/Typst, підсвічування синтаксису, підтримка математичних формул і діаграм |
| `@omnitron-dev/lumen` | Граф корпусу, контрольні перевірки верифікації, статична генерація та CLI |
| `@omnitron-dev/lumen-ui` | Макети документації, інтерфейс локального пошуку та спільний контекст React для вибірково активованих острівців |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Документні сервіси в застосунку Titan, відкриті через Netron, проєкція доступу, редагування з урахуванням ревізій та HTTP-адаптер MCP |
| `@omnitron-dev/lumen-migrate` | Конвертація контенту Docusaurus та порівняння маршрутів/якорів |

Prism забезпечує систему компонентів React, дизайн-токени та елементи керування для досліджень і документів; Lumen забезпечує життєвий цикл документів і публікації. Їхні ролі доповнюють одна одну.

Статична збірка не потребує сервера Titan. Додавайте Titan-Lumen лише тоді, коли застосунку потрібні автентифіковані документні сервіси. Публічний статичний артефакт може прочитати кожен, хто отримує його файли; привілейовані збірки потребують відповідного розмежування на рівні хостингу.

## Створіть сайт документації {#build-a-document-site}

Почніть з одного документа та одного файлу конфігурації. Вихідний каталог визначає маршрути документів. За стандартними правилами маршрутизації `docs/intro.md` стає `/docs/intro`.

:::filetree{title="Інженерний посібник"}
- `docs/` — публічні вихідні файли документів
  - `intro.md` — перша сторінка
- `lumen.config.ts` — конфігурація збірки
:::

Вкажіть вхідний та вихідний каталоги явно (`defineLumenConfig` за замовчуванням встановлює `outDir` у `'dist'`, `url` у `'http://localhost:3000'`, `baseUrl` у `'/'`, `trailingSlash` у `false`, а `theme.defaultMode` у `'dark'`):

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

Основні параметри `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` із `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` та `pdf: { paperSections }`.

`build` відхиляє недійсні маршрути та пошкоджені внутрішні посилання перед публікацією результату. `serve` відкриває попередній перегляд наявної збірки; вона не запускає бекенд і не розгортає сайт. `dev` перезбирає відстежуваний контент і перезавантажує локальний попередній перегляд. Перезапустіть її після зміни конфігурації збірки.

## Читання та повторне використання корпусу {#read-and-reuse-the-corpus}

Кожен публічний документ має дзеркало у форматі Markdown. [Ця сторінка у форматі Markdown](/uk/docs/lumen/overview.md), [індекс для агентів](https://omnitron.dev/llms.txt) та [повний публічний корпус](https://omnitron.dev/llms-full.txt) створюються з тієї самої публічної проєкції, що й сайт.

Відкрийте дзеркало у форматі Markdown поруч зі сторінкою HTML і порівняйте заголовки. Індекс для агентів містить посилання на окремі документи. Повний корпус об’єднує їх для клієнтів, яким потрібне завантаження одним файлом.

Стандартна статична аудиторія є анонімною. Документи та розділи з обмеженим доступом виключаються під час проєкції ще до створення HTML, пошукового індексу або експортів для агентів. Не розміщуйте секрети в публічному контенті чи клієнтських пропсах.

## Локальний доступ через MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Офіційний MCP SDK обслуговує `search_corpus`, `get_document` та `lumen_inspect_ast`. Шляхи ресурсів задаються відносно корпусу, наприклад `lumen://corpus/docs/intro.md`. Локальна кінцева точка відкриває лише анонімну проєкцію: документи та розділи з обмеженим доступом відсутні в результатах пошуку, ресурсах і виводі AST. Вона відхиляє відсутні або недійсні корпуси під час запуску.

Процес, що запускає сервер, володіє цією локальною межею довіри. Ролі, передані клієнтом, не надають доступу. Для автентифікованих викликів у реальному часі через Netron використовуйте адаптер Titan-Lumen. Обидва адаптери спільно використовують ізольовану точку входу лише для Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); корінь AST та браузерна точка входу не імпортують серверний SDK. Діагностика виводиться в stderr, а транспорт закриває вхідний потік, що перевищує буферний ліміт 1 MiB, ще до надходження символу нового рядка.

`createLumenMcpServer(corpus, identity)` створює автономний `McpServer` із загальносерверним лімітом `maxToolInputElements: 128`. Коли застосунок уже має власний `McpServer` (зі своїми інструментами, ресурсами та лімітом `maxToolInputElements` на рівні хоста), викличте `registerLumenMcp(server, corpus)` **до** `server.connect(transport)` (виклик після підключення призведе до винятку):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Кожен інструмент Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) застосовує власне рекурсивне обмеження на 128 елементів в аргументах перед суворою валідацією Zod, зберігаючи точну JSON Schema для `tools/list` (нижчий ліміт `maxToolInputElements` хоста все одно застосовується першим; байтові обмеження транспорту налаштовуються окремо). `registerLumenMcp` резервує імена інструментів `search_corpus`, `get_document` і `lumen_inspect_ast`, шаблон ресурсу `'corpus'` та префікс URI `lumen://corpus/`. У разі будь-якого конфлікту імен (зокрема при реєстрації другого корпусу на тому самому сервері) вона відкочує кожен запис, доданий під час цього виклику, і залишає попередні можливості та обробники сервера без змін. Хост-застосунок залишається відповідальним за автентифікацію, налаштування транспорту, завершення роботи та надання однієї авторизованої проєкції корпусу на сервер.

## Програмний API корпусу та збірки {#programmatic-corpus-and-build-api}

Сайти та інструменти, які вбудовують Lumen безпосередньо, можуть програмно викликати його граф корпусу, контрольні перевірки верифікації, статичний збирач і виконавець CLI:

| Точка входу | Основні експорти |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

### Математичні публікації та альтернативні доведення {#mathematical-publications}

`CorpusGraph` може відстежувати опубліковані математичні твердження (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) між виданнями та локалями й переобчислювати підтримку щоразу, коли вихідний документ замінюється або видаляється:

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

Виконайте запит `projectCorpus(graph, { roles })` перед перевіркою `getMathSupport` для обмеженої аудиторії, щоб виключені джерела не могли надавати підтримку доведень; використовуйте `resolveMathRef(anchor, docId)`, коли кілька видань мають однаковий якір.

## Поточні межі {#current-boundaries}

CLI вже підтримує статичну генерацію, перевірки корпусу, публічні експорти, локальний MCP, експорт у PDF та згенеровані типи ідентифікаторів. Розширені сервіси є окремими інтеграціями: Titan-Lumen потрібно налаштувати всередині застосунку, а компонент редактора сам по собі не створює сервіс збереження.

Метадані локалей, перевірки актуальності перекладів та індексація Pagefind для кожної локалі є вбудованими (зокрема індекси заголовків для кожної локалі та верифікована таблиця японської сегментації за наявності сегментації японської мови в ICU), тоді як робочі процеси створення перекладів, інтерфейс перемикача локалей і версіонування документації залишаються інтеграціями на рівні сайту. Явно перевіряйте багатомовний пошук. Так само блок коду не є протестованою програмою: `codeExamplesGate` перевіряє порожні приклади верхнього рівня, тоді як Twoslash аналізує лише явно позначені блоки коду. Див. [межі верифікації](./architecture.md#what-checks-prove).

## Дивіться також {#continue}

- [Архітектура та верифікація](./architecture.md)
- [Варіанти розгортання та сценарії використання](./use-cases.md)
- [Інженерне порівняння](./comparison.md)
- [Робоча демонстрація](./showcase.md)
- [Довідник зі створення контенту](./authoring.md)
- [Збірка цього сайту](./this-site.md)
- [Точні публічні експорти пакетів](../reference/api-index.mdx)
