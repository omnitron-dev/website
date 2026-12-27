---
id: "uk/lumen/overview"
slug: "/uk/docs/lumen/overview"
title: "Огляд Lumen"
description: "Створіть статичний сайт документації за допомогою Lumen та оберіть пакети, потрібні вашій публікації."
locale: "uk"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen — це компілятор документів і система публікації Omnitron. Вона перетворює корпус документів у форматах Markdown і PDX на статичний HTML, локальний пошуковий індекс, дзеркала у форматі Markdown та експорти, придатні для зчитування агентами. Типізоване дерево документа та граф корпусу пов'язують ці результати з маршрутами, заголовками, посиланнями та метаданими доступу.

Використовуйте її для сайту документації продукту, інженерної бази знань або технічної публікації, якій потрібні як зручні для читання сторінки, так і структуроване повторне використання. Острівці React додають інтерактивні приклади там, де вони корисні. Цей вебсайт використовує саме такий підхід із компонентами Prism; звичайний документ залишається придатним для читання ще до завантаження інтерактивних елементів керування.

## Почніть із запитання, на яке вам потрібно відповісти {#start-with-the-question-you-need-to-answer}

| Запитання | Що читати далі |
| --- | --- |
| Що відбувається між вихідним файлом і браузером? | [Архітектура](./architecture.md) простежує синтаксичний розбір, перевірки, проєкцію, рендеринг та активацію |
| Які частини вже готові, а які потребують доопрацювання на рівні застосунку? | [Сценарії використання](./use-cases.md) відокремлює статичну публікацію від автентифікованих сервісів |
| Як це порівнюється з іншими інструментами документування? | [Інженерне порівняння](./comparison.md) розглядає рендеринг, написання матеріалів, пошук і витрати на експлуатацію |
| З чим насправді можна взаємодіяти? | [Демонстрація можливостей](./showcase.md) містить робочі приклади та пояснює межі їх виконання |
| Як написати сторінку? | [Створення контенту](./authoring.md) охоплює директиви, типізовані приклади, математичні формули та інтерактивні пісочниці |

## Визначте межі інтеграції {#choose-the-boundary}

| Пакет | Відповідальність |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Синтаксичний розбір Markdown/PDX, типізовані вузли, перетворення HTML/Markdown/Typst, підсвічування коду, підтримка формул і діаграм |
| `@omnitron-dev/lumen` | Граф корпусу, контрольні шлюзи перевірки, статична генерація та CLI |
| `@omnitron-dev/lumen-ui` | Макети документації, інтерфейс локального пошуку та спільний контекст React для вибірково активованих острівців |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Сервіси документів, експоновані через Netron у застосунку Titan, проєкція доступу, редагування з урахуванням ревізій і HTTP-адаптер MCP |
| `@omnitron-dev/lumen-migrate` | Конвертація контенту Docusaurus та порівняння маршрутів і якорів |

Prism забезпечує систему React-компонентів, дизайн-токени та елементи керування для досліджень і документів; Lumen забезпечує життєвий цикл документа й публікації. Їхні ролі взаємодоповнюють одна одну.

Статичній збірці не потрібен сервер Titan. Додавайте Titan-Lumen лише тоді, коли застосунку потрібні автентифіковані сервіси документів. Публічний статичний артефакт може прочитати кожен, хто отримає його файли; привілейовані збірки потребують відповідного контуру хостингу.

## Побудова сайту документації {#build-a-document-site}

Почніть з одного документа й одного файлу конфігурації. Вихідний каталог визначає маршрути документів. За стандартними правилами маршрутизації `docs/intro.md` стає `/docs/intro`.

:::filetree{title="Інженерний посібник"}
- `docs/` — публічні вихідні документи
  - `intro.md` — перша сторінка
- `lumen.config.ts` — конфігурація збірки
:::

Задайте вхідний і вихідний каталоги явно:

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

`build` відхиляє некоректні маршрути та зламані внутрішні посилання ще до публікації результату. `serve` відкриває попередній перегляд наявної збірки; вона не запускає бекенд і не розгортає сайт. `dev` повторно збирає відстежуваний контент і перезавантажує локальний перегляд. Перезапустіть її після зміни конфігурації збірки.

## Читання та повторне використання корпусу {#read-and-reuse-the-corpus}

Кожен публічний документ має дзеркало у форматі Markdown. [Ця сторінка у форматі Markdown](/uk/docs/lumen/overview.md), [індекс для агентів](https://omnitron.dev/llms.txt) і [повний публічний корпус](https://omnitron.dev/llms-full.txt) створюються з тієї самої публічної проєкції, що й сайт.

Відкрийте дзеркало у форматі Markdown поруч зі сторінкою HTML і порівняйте заголовки. Індекс для агентів посилається на окремі документи. Повний корпус об'єднує їх для клієнтів, яким потрібне завантаження одним файлом.

Стандартною аудиторією статичної збірки є анонімні користувачі. Документи й розділи з обмеженим доступом виключаються на етапі проєкції ще до створення HTML, пошукового індексу або експортів для агентів. Не розміщуйте секретні дані в публічному контенті чи клієнтських пропсах.

## Локальний доступ через MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Офіційний MCP SDK обслуговує `search_corpus`, `get_document` і `lumen_inspect_ast`. Шляхи ресурсів задаються відносно корпусу, наприклад `lumen://corpus/docs/intro.md`. Локальна кінцева точка надає доступ лише до анонімної проєкції: документи й розділи з обмеженим доступом відсутні в результатах пошуку, ресурсах і виводі AST. Під час запуску вона відхиляє відсутні або некоректні корпуси.

Цією локальною межею довіри володіє процес, що запускає сервер. Ролі, передані стороною виклику, не надають доступу. Для автентифікованих викликів у реальному часі через Netron використовуйте адаптер Titan-Lumen. Обидва адаптери спільно використовують ізольовану точку входу лише для Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); коренева точка входу AST і браузерна точка входу не імпортують серверний SDK. Діагностичні повідомлення спрямовуються у stderr, а транспорт закриває вхідний потік, що перевищує ліміт буфера в 1 МіБ, ще до появи символу нового рядка.

## Програмний API корпусу та збірки {#programmatic-corpus-and-build-api}

Сайти та інструменти, що безпосередньо вбудовують Lumen, можуть програмно викликати його граф корпусу, контрольні шлюзи перевірки, статичний збирач і виконавець CLI:

| Точка входу | Основні експорти |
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

### Математичні публікації та варіанти доведень {#mathematical-publications}

`CorpusGraph` може відстежувати опубліковані математичні твердження (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) між редакціями та локалями й перераховувати обґрунтування щоразу, коли вихідний документ замінюється або видаляється:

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

Викликайте `projectCorpus(graph, { roles })` перед перевіркою `getMathSupport` для обмеженої аудиторії, щоб виключені джерела не могли надавати підтвердження доведення; використовуйте `resolveMathRef(anchor, docId)`, коли кілька редакцій мають спільний якір.

## Поточні обмеження {#current-boundaries}

CLI підтримує робочу статичну генерацію, перевірки корпусу, публічні експорти, локальний MCP, експорт у PDF і згенеровані типи ідентифікаторів. Розширені сервіси є окремими інтеграціями: Titan-Lumen потрібно налаштовувати всередині застосунку, а компонент редактора сам по собі не створює сервіс збереження стану.

Метадані локалей, перевірки застарілості перекладів і індексація Pagefind для кожної локалі є вбудованими (зокрема індекси заголовків для кожної локалі та верифікована таблиця сегментації японської мови за наявності сегментації японської в ICU), тоді як процеси створення перекладів, інтерфейс перемикача локалей і версіонування документації залишаються інтеграціями на рівні сайту. Явно перевіряйте багатомовний пошук. Так само блок коду не є протестованою програмою: `codeExamplesGate` перевіряє порожні приклади верхнього рівня, тоді як Twoslash аналізує лише явно позначені блоки коду. Див. [межі верифікації](./architecture.md#what-checks-prove).

## Дивіться також {#continue}

- [Архітектура та верифікація](./architecture.md)
- [Варіанти розгортання та сценарії використання](./use-cases.md)
- [Інженерне порівняння](./comparison.md)
- [Робоча демонстрація](./showcase.md)
- [Довідник зі створення контенту](./authoring.md)
- [Збірка цього сайту](./this-site.md)
- [Точні публічні експорти пакетів](../reference/api-index.mdx)
