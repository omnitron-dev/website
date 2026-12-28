---
id: "uk/lumen/overview"
slug: "/uk/docs/lumen/overview"
title: "Огляд Lumen"
description: "Створіть статичний сайт документації за допомогою Lumen та оберіть пакети, потрібні для вашої публікації."
locale: "uk"
canonicalId: "lumen/overview"
canonicalSha256: "d65402ba680f1221"
---

# Lumen {#lumen}

Lumen — це компілятор документів і система публікації в Omnitron. Вона перетворює корпус документів у форматах Markdown і PDX на статичний HTML, локальний пошуковий індекс, дзеркала у форматі Markdown та експорти, придатні для читання агентами. Типізоване дерево документа та граф корпусу пов'язують ці вихідні дані з маршрутами, заголовками, посиланнями й метаданими доступу.

Використовуйте її для сайту продуктової документації, інженерної бази знань або технічної публікації, якій потрібні як зручні для читання сторінки, так і структуроване повторне використання. React-острівці додають інтерактивні приклади там, де вони корисні. Цей вебсайт використовує такий підхід із компонентами Prism; звичайний документ залишається доступним для читання ще до завантаження інтерактивних елементів керування.

## Почніть із запитання, на яке вам потрібна відповідь {#start-with-the-question-you-need-to-answer}

| Запитання | Що прочитати далі |
| --- | --- |
| Що відбувається між вихідним файлом і браузером? | [Архітектура](./architecture.md) описує парсинг, перевірки, проєкцію, рендеринг та активацію |
| Які частини вже готові, а які потребують доопрацювання в застосунку? | [Сценарії використання](./use-cases.md) розмежовує статичну публікацію та автентифіковані сервіси |
| Як система порівнюється з іншими інструментами для документації? | [Інженерне порівняння](./comparison.md) аналізує рендеринг, написання контенту, пошук та операційні витрати |
| З чим я можу реально взаємодіяти? | [Вітрина прикладів](./showcase.md) містить робочі приклади та пояснює їхні межі виконання |
| Як написати сторінку? | [Написання контенту](./authoring.md) охоплює директиви, типізовані приклади, математику та інтерактивні пісочниці |

## Оберіть межу {#choose-the-boundary}

| Пакет | Відповідальність |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Парсинг Markdown/PDX, типізовані вузли, перетворення в HTML/Markdown/Typst, підсвічування синтаксису, підтримка математики та діаграм |
| `@omnitron-dev/lumen` | Граф корпусу, верифікаційні шлюзи, статична генерація та CLI |
| `@omnitron-dev/lumen-ui` | Макети документації, інтерфейс локального пошуку та спільний контекст React для вибірково активованих острівців |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Сервіси документів у застосунку Titan, відкриті через Netron, проєкція доступу, редагування з урахуванням ревізій та HTTP-адаптер MCP |
| `@omnitron-dev/lumen-migrate` | Конвертація контенту Docusaurus та порівняння маршрутів і якорів |

Prism надає систему компонентів React, дизайн-токени та елементи керування дослідженнями й документами; Lumen забезпечує життєвий цикл документів і публікацій. Їхні ролі взаємодоповнюють одна одну.

Для статичної збірки сервер Titan не потрібен. Додавайте Titan-Lumen лише тоді, коли застосунку потрібні автентифіковані сервіси документів. Публічний статичний артефакт може прочитати будь-хто, хто отримав його файли; привілейовані збірки потребують відповідної межі хостингу.

## Створіть сайт документації {#build-a-document-site}

Почніть з одного документа й одного файлу конфігурації. Каталог вихідних файлів визначає маршрути документів. За стандартних правил маршрутизації `docs/intro.md` стає `/docs/intro`.

:::filetree{title="Інженерний посібник"}
- `docs/` — вихідні файли публічних документів
  - `intro.md` — перша сторінка
- `lumen.config.ts` — конфігурація збірки
:::

Вкажіть вхідний і вихідний каталоги явно (у `defineLumenConfig` за замовчуванням `outDir` має значення `'dist'`, `url` — `'http://localhost:3000'`, `baseUrl` — `'/'`, `trailingSlash` — `false`, а `theme.defaultMode` — `'dark'`):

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

Ключові параметри `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` із `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` і `pdf: { paperSections }`.

Команда `build` відхиляє некоректні маршрути та непрацюючі внутрішні посилання ще до публікації результату. `serve` відкриває попередній перегляд наявної збірки; вона не запускає бекенд і не розгортає сайт. `dev` перебудовує відстежуваний контент і перезавантажує локальний попередній перегляд. Перезапускайте її після зміни конфігурації збірки.

## Читайте й повторно використовуйте корпус {#read-and-reuse-the-corpus}

Кожен публічний документ має дзеркало у форматі Markdown. [Ця сторінка у форматі Markdown](/uk/docs/lumen/overview.md), [індекс для агентів](https://omnitron.dev/llms.txt) і [повний публічний корпус](https://omnitron.dev/llms-full.txt) формуються з тієї самої публічної проєкції, що й сайт.

Відкрийте дзеркало у форматі Markdown поруч з HTML-сторінкою та порівняйте заголовки. Індекс для агентів містить посилання на окремі документи. Повний корпус об'єднує їх для клієнтів, яким потрібне завантаження одним файлом.

Стандартною аудиторією статичної збірки є анонімні користувачі. Документи та розділи з обмеженим доступом виключаються на етапі проєкції ще до створення HTML, пошукового індексу або експортів для агентів. Не розміщуйте секрети в публічному контенті чи клієнтських пропсах.

## Локальний доступ через MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Офіційний MCP SDK обслуговує `search_corpus`, `get_document` та `lumen_inspect_ast`. Шляхи до ресурсів задаються відносно корпусу, наприклад `lumen://corpus/docs/intro.md`. Локальна кінцева точка відкриває лише анонімну проєкцію: документи й розділи з обмеженим доступом відсутні в пошуку, ресурсах і виводі AST. За відсутності або некоректності корпусу сервер завершує запуск із помилкою.

Процес, що запускає сервер, володіє цією локальною межею довіри. Ролі, передані стороною виклику, не надають доступу. Для автентифікованих інтерактивних викликів через Netron використовуйте адаптер Titan-Lumen. Обидва адаптери спільно використовують ізольовану точку входу лише для Node — `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); коренева точка входу AST і браузерна точка входу не імпортують серверний SDK. Діагностика виводиться в stderr, а транспорт закриває вхідний потік у разі перевищення ліміту буфера в 1 MiB ще до надходження символу нового рядка.

## Програмний API для корпусу та збірки {#programmatic-corpus-and-build-api}

Сайти та інструменти, які безпосередньо вбудовують Lumen, можуть програмно викликати його граф корпусу, верифікаційні шлюзи, статичний збирач і виконавець CLI:

| Точка входу | Ключові експорти |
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

### Математичні публікації та альтернативні доведення {#mathematical-publications}

`CorpusGraph` може відстежувати опубліковані математичні твердження (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) у різних виданнях і локалях та перераховувати підтвердження щоразу, коли вихідний документ замінюється або видаляється:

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

Викликайте `projectCorpus(graph, { roles })` перед перевіркою `getMathSupport` для аудиторії з обмеженим доступом, щоб виключені джерела не могли надавати підтвердження доведень; використовуйте `resolveMathRef(anchor, docId)`, якщо кілька видань мають спільний якір.

## Поточні межі можливостей {#current-boundaries}

CLI вже має робочу статичну генерацію, перевірки корпусу, публічні експорти, локальний MCP, експорт у PDF та згенеровані типи ідентифікаторів. Розширені сервіси є окремими інтеграціями: Titan-Lumen потрібно налаштувати всередині застосунку, а компонент редактора сам по собі не створює сервіс збереження.

Метадані локалей, перевірки застарілості перекладів і полокальна індексація Pagefind вбудовані в систему (зокрема полокальні індекси заголовків і перевірена таблиця сегментації японської мови за наявності сегментації ICU для японської), тоді як робочі процеси створення перекладів, інтерфейс перемикача локалей і версіонування документації залишаються інтеграціями рівня сайту. Явно перевіряйте багатомовний пошук. Так само блок коду не є протестованою програмою: `codeExamplesGate` перевіряє порожні приклади верхнього рівня, тоді як Twoslash аналізує лише явно позначені блоки коду. Дивіться [межі верифікації](./architecture.md#what-checks-prove).

## Дивіться також {#continue}

- [Архітектура та верифікація](./architecture.md)
- [Варіанти розгортання та сценарії використання](./use-cases.md)
- [Інженерне порівняння](./comparison.md)
- [Робоча вітрина прикладів](./showcase.md)
- [Довідник зі створення контенту](./authoring.md)
- [Збірка цього сайту](./this-site.md)
- [Точні публічні експорти пакетів](../reference/api-index.mdx)
