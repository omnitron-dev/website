---
id: "uk/lumen/authoring"
slug: "/uk/docs/lumen/authoring"
title: "Створення документів у Lumen"
description: "Напишіть сторінку Lumen із посиланнями, вкладками, виконуваними прикладами, математичними формулами та діаграмами."
locale: "uk"
canonicalId: "lumen/authoring"
canonicalSha256: "a65c2904cca05484"
---

# Створення документів у Lumen {#authoring-with-lumen}

Зберігайте документ корисним у вигляді статичного HTML. Додавайте острівці там, де інтерактивність допомагає читачеві дослідити результат.

## Стабільні маршрути та заголовки {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Початкова коса риска робить `slug` абсолютним маршрутом сайту. Відносний `slug` обчислюється від каталогу документа. Файл `index.md` використовує батьківський маршрут. `id` задає назву документа в корпусі та на бічній панелі; він не залежить від публічного маршруту.

Використовуйте явні ідентифікатори заголовків, якщо інші сторінки або зовнішні читачі покладаються на посилання. Повторювані автоматичні заголовки отримують унікальні числові суфікси. Дублювання явних ідентифікаторів вважається помилкою.

### Схема frontmatter і проєкція доступу {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, із жорсткими обмеженнями
`MAX_DOCUMENT_BYTES` = `10 MiB` та `MAX_FRONTMATTER_BYTES` = `64 KiB`)
перевіряє `id`, `title`, `titleTemplate` (`false`, щоб вимкнути `titleTemplate`
сайту для сторінки), `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` та `custom_edit_url` (із `.passthrough()`,
через який додаткові ключі, наприклад `locale`, передаються до завантажувача корпусу).
`toHtmlSsr` і `toHtmlTree` додають `data-status` / `properties.dataStatus` до
`<article class="lumen-doc">` **лише** тоді, коли у frontmatter оголошено непорожній `status`
(інакше атрибут не виводиться; оголосіть `status: draft` і
застосовуйте селектор `article[data-status="draft"]` для стилізації чернеток). Якщо на сторінці
у frontmatter не вказано `title`, Lumen визначає її публічний заголовок із першого **видимого**
заголовка після проєкції доступу (а за його відсутності використовує ідентифікатор документа, щоб обмежені в доступі
заголовки ніколи не витікали назовні).

Проєкція доступу використовує `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) та `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), завершуючи роботу із забороною доступу
(`FRONTMATTER_INVALID_ACCESS`) при нерозпізнаних значеннях. Ви також можете обмежити доступ
до окремого заголовка чи блока за допомогою атрибута `access` / `data-access` —
обмеження заголовка видаляє весь його розділ і вкладені підрозділи перед експортом
у HTML, пошуковий індекс або Markdown.

## Одне джерело — багато читачів {#one-source-multiple-readers}

Lumen підтримує шість вбудованих типів приміток (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) із синтаксисом `:::<kind>{title="..."}`:

:::note{title="Тримайте контракт на виду"}
Вказуйте володіння станом, передумови, поведінку в разі помилок і очищення поруч із прикладом. Пошук і експорти для агентів бачать те саме публічне дерево документа.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Відкрийте **Джерело діаграми** під рисунком, щоб побачити її вихідний код Mermaid. Саме цей код відтворює браузер.

Діаграми Mermaid використовують справжній браузерний рушій, зокрема його компонування ELK. Статичний
HTML зберігає читабельний вихідний код діаграми. Клієнт реєструє `MermaidDiagram` і
завантажує рушій, коли острівець стає видимим; некоректні діаграми показують помилку
та зберігають свій вихідний код. Спільна допоміжна утиліта доступна з
`@omnitron-dev/lumen-ast/diagrams`. Для рендерингу SVG їй потрібен браузерний DOM;
експорти в PDF і Markdown наразі зберігають вихідний код діаграми. Поміщайте підписи зі знаками пунктуації в лапки, наприклад `A["Infrastructure (Docker / bare-metal)"]`. Екрановані коди Mermaid використовують `#quot;` або `#40;` без HTML-префікса `&`. На вузьких екранах прокручуйте діаграму горизонтально або розгорніть її вихідний код.

## Дерева файлів {#file-trees}

Використовуйте вбудований блок дерева файлів для відображення структури каталогів. Назви файлів оформлюйте як вбудований
код, а описи — як звичайний Markdown. Починаючи з Lumen 0.4.8, теки з
дочірніми елементами використовують нативні елементи розкриття, доступні з клавіатури, і за замовчуванням розгорнуті.

:::filetree{title="my-service/"}
- `src/` — вихідний код застосунку
  - `main.ts` — точка входу
  - `modules/`
    - `users.module.ts` — функціональний модуль
- `package.json` — залежності та команди
:::

Скопіюйте цей Markdown, щоб відтворити дерево:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Блок рендериться як статичний HTML. Вкладені списки, назви файлів і примітки залишаються
читабельними в пошуку, а також в експортах Markdown і PDF; файли не є псевдопосиланнями.
Це директива збірки Lumen. Prism ResearchEditor зберігає її як непрозорий
вихідний код; автономний переглядач ResearchDocument повідомляє про невідому директиву
замість рендерингу дерева файлів.

## Вибіркові React-острівці {#selective-react-islands}

Віджет PDX оголошує літеральні пропси. Клієнтська точка входу сайту реєструє його React-компонент у `LumenShell`; спільне середовище виконання порталу активує його за вказаним тригером.

```jsx
<ApiExplorer hydrate="load" />
```

[Оглядач API](../reference/api-index.mdx) цього сайту — це робочий острівець на основі згенерованого реєстру публічних експортів. Решта документа залишається відрендереною на сервері та читабельною без JavaScript.

Підтримувані тригери активації: `load`, `idle`, `visible`, `interaction`, а також
користувацькі тригери DOM-подій (`on<event>`, наприклад `onopen-inspector`, на базі
`setupEventTrigger`).
Пропси проходять через сувору межу JSON, спільну для SSR і браузера, через
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, максимум
`64` рівні вкладеності). Непідтримувані значення, циклічні посилання та завеликі пропси
явно спричиняють помилку; вони не перетворюються непомітно на інші значення. Довільні вирази в документі не є кодом застосунку. Імпортуйте та реєструйте компоненти застосунку в довіреній клієнтській точці входу.

## Вихідний код компонента {#component-source}

Використовуйте `ComponentExample` з `@omnitron-dev/lumen-ui/blocks`, щоб тримати довірений попередній перегляд React поруч із точним модулем, який його реалізує:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Вимоги до версії"}
`ComponentExample`, його нативний елемент розкриття Source і кнопка Reset доступні з Lumen 0.4.8. Ізоляція помилок попереднього перегляду, прогресивне підсвічування синтаксису та точка входу `@omnitron-dev/lumen-ast/highlight` потребують Lumen 0.4.9 або новішої версії.
:::

Source використовує нативний елемент розкриття та залишається читабельним ще до гідратації. Reset повторно монтує попередній перегляд, залишаючи код відкритим; помилка рендерингу на клієнті локалізується в межах попереднього перегляду, тож Source і Reset залишаються доступними. Кнопка копіювання зберігає оригінальний текст, коментарі та переноси рядків. [Каталог Prism](../frontend/prism/components.md) використовує таке саме обрамлення.

`CodeBlock` додає світлі та темні кольори синтаксису, коли його код стає видимим. Він використовує безпечну для браузера точку входу `@omnitron-dev/lumen-ast/highlight`, яка експортує `highlightCode(code, language?, { signal? })` та літеральні типи токенів і завантажує потрібну граматику мови за запитом. Передання `AbortSignal` дозволяє спільно використовувати завантаження граматики між викликами та пропускати токенізацію, коли навігація або зміна пропсів роблять блок неактуальним (`CodeBlock` автоматично передає сигнал, прив'язаний до ефекту). Компілятор TypeScript і Twoslash не потрапляють у клієнтський бандл. Невідомі мови залишаються звичайним текстом; у разі збою завантаження граматики поруч із повним вихідним кодом відображається статус.

Починаючи з версії 0.4.12, підсвічування синтаксису не залежить від навантаження на машину. Токенізація використовує детермінований бюджет вхідних даних: до 2 500 рядків (перші 400 для більших блоків), 2 048 символів на рядок і 131 072 символи загалом. Вона зупиняється перед першим рядком, що перевищує бюджет, і залишає цей рядок разом з усім подальшим кодом як єдиний вузол звичайного тексту зі збереженням точних кодових одиниць UTF-16 та закінчень рядків `\n`/`\r\n`/`\r`. Копіювання завжди зберігає повний оригінальний код і закінчення рядків. Контролер кнопки копіювання `LumenShell` (`DocumentCode`) інкрементально відстежує належність хосту у `WeakMap` (сторонні видалення в DOM не спричиняють повторного сканування блоків коду), приховує елементи керування копіюванням усередині областей `contenteditable="true"` та відновлює їх після завершення режиму редагування, а також коректно оновлює цілі копіювання, коли `<pre>` замінюється або переміщується в `.lumen-doc`.

Блоки коду також підтримують спеціальні рядкові коментарі (`parseCodeDirectives` у
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (додано в diff),
`[!code --]` (видалено в diff) та `[!code focus]` у коментарях `//`, `#` або `/* */`.

## Інспектування виведених типів {#inspect-inferred-types}

Блок коду `typescript twoslash` запитує аналіз у справжнього мовного сервісу TypeScript. Каретка вказує на символ у попередньому рядку:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Анотація вище генерується під час збірки цього сайту. Це не написана вручну мітка типу. Аналіз використовує стандартні бібліотеки, упаковані разом із компілятором, в автономному віртуальному файлі; він не виконує код і не імпортує залежності робочого простору цього вебсайту.

## Математичні документи {#mathematical-documents}

Вбудовані математичні вирази, як-от $E = mc^2$, та виокремлені формули використовують KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Клієнтська точка входу цього сайту імпортує `@omnitron-dev/prism/components/research/styles.css`, тому Vite публікує спільну таблицю стилів для математики та її шрифти разом з іншими локальними ресурсами. CDN для шрифтів не потрібен.

### Формальні математичні середовища та розумні перехресні посилання {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` підтримує десять типів формальних математичних середовищ
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) з
атрибутами `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` та `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` і `QED_SYMBOL` забезпечують автоматичну нумерацію та зв'язування
доведень між документами.

Вбудовані **розумні перехресні посилання** (`@<domain>:<target>`, наприклад
`@thm:spectral-decomp` або `@api:CorpusGraph#resolveAnchor`) розбираються функціями
`parseSmartRef` та `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) і розв'язуються
за графом корпусу.

Щоб зібрати наукову статтю, задайте в `pdf.paperSections` потрібні ідентифікатори документів або шляхи до вихідних файлів, а потім виконайте:

```bash
lumen pdf --outDir papers
```

Ця команда записує по одному PDF-файлу для кожного вибраного публічного документа за допомогою офлайн-компілятора Typst (`compileTypst(ast, options)` з `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` налаштовують `paperSize` (за замовчуванням `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, власні дані шрифтів `fontData` (до `16` файлів / `32 MiB`), `timeoutMs` (за замовчуванням `30_000`, максимум `120_000`) та `signal`. До вбудованих офлайн-шрифтів належать `NewCM10-*`, `NewCMMath-Regular.otf` і `DejaVuSansMono.ttf`; жорсткі обмеження обмежують вихідний код Typst розміром `2 MiB`, згенерований PDF — `64 MiB`, окремі формули — `32 KiB`, а паралелізм — `4` воркерами. Вихідний каталог є обов'язковим; порожня публічна вибірка або невідомий запис у `pdf.paperSections` спричиняють помилку ще до компіляції. Ідентифікатори документів визначають імена PDF-файлів у цьому каталозі; абсолютні шляхи та обхід каталогів відхиляються. Непідтримувані математичні команди явно завершуються помию. HTML-параметр `katexMacros` не визначає макроси для PDF; блоки діаграм зберігають свій вихідний код у вихідному PDF.

Використовуйте `lumen types --outDir generated`, щоб експортувати об'єднання TypeScript для публічних ідентифікаторів документів, маршрутів та ідентифікаторів математичних об'єктів. Навмисно порожній корпус створює об'єднання `never`. Обидві команди експорту відхиляють помилки розбору та повністю замінюють попередню генерацію через верифікований публікатор Lumen. У разі невдалої компіляції попередній результат зберігається. Використовуйте окремий каталог для кожного експорту, ізольований від каталогу виводу статичного сайту, а також його предків чи нащадків.

Налаштований вихідний каталог (за замовчуванням `docs`) має існувати. Він може бути порожнім, зокрема для сайту, вміст якого міститься лише в `pagesDir`; явно налаштований каталог сторінок також має існувати. Відсутній каталог вважається помилкою, а не порожнім корпусом.

## Запуск ізольованого прикладу {#run-an-isolated-example}

Цей фрагмент JavaScript виконується в окремому воркері браузера з середовищем виконання
QuickJS без жодних привілеїв. Він не має доступу до мережі, DOM, файлової системи чи облікових даних хоста. Редагування
фрагмента змінює лише цей локальний приклад і не викликає жодного сервісу Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Редактор вище запускається з буквальним значенням `code` із цього віджета PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Запустіть початковий вираз, щоб отримати `[2, 4, 6]`. Змініть множник і запустіть його знову. Щоб скинути вираз, перезавантажте сторінку. Перевищення часу очікування або некоректний вираз відображається в області результату; наступний запуск розпочне нове виконання.

Застосунки, які вбудовують власний інтерактивний майданчик, можуть використовувати `NetronPlayground`
і `executeSandboxedCode` з `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Читання широкого вмісту {#reading-wide-content}

Код, таблиці, діаграми та список символів API зберігають власне нативне прокручування.
Внутрішні смуги прокручування залишаються тонкими та з’являються при наведенні курсора або фокусуванні з клавіатури, не
змінюючи макет. Режими сенсорного керування та високої контрастності зберігають нативну видимість.
Використовуйте Tab, щоб перейти до блока коду, таблиці або діаграми, а потім клавіші зі стрілками для прокручування; дерева
файлів використовують наявні елементи керування розгортанням. Статичний HTML залишається придатним до використання
без клієнтського JavaScript.

У таблиці Markdown рядок дефісів позначає заголовки стовпців. Додайте двокрапку в кінці, щоб вирівняти числовий стовпець праворуч, або двокрапки з обох боків, щоб відцентрувати його. У цьому посібнику застосовано виправлення рендерера Lumen, яке зберігає це вирівнювання в HTML і PDF. Його дзеркало в Markdown зберігає початкове вирівнювання. Ви можете переглянути таблицю у [списку пакетів](../reference/packages.md).

## Перевірка результату {#verify-the-result}

Запускайте `lumen check` під час написання документації, а потім зберіть і перевірте фактичний вивід. Те, що парсер приймає віджет, ще не доводить, що його зареєстрований компонент завантажився; перевірте його роботу в попередньому перегляді продакшн-збірки. Перевірте фокус із клавіатури, вузькі області перегляду та обидві колірні теми.

## Програмні точки входу AST та UI {#programmatic-ast-and-ui}

Власні інструменти збирання, редактори та інтерактивні острівці можуть напряму використовувати базовий
компілятор AST і примітиви UI без виклику CLI через оболонку:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` зіставляє напіввідкриті
діапазони UTF-16 із нульовою індексацією (`LumenTextRange`) в обох напрямках (`'text'` →
`'source'` або `'source'` → `'text'`), допускаючи лише нормалізацію кінців рядків CRLF/CR → LF
і повертаючи `{ kind: 'unavailable', reason }`, коли позиції
відсутні, текст було трансформовано, межі некоректні або межа розриває
CRLF чи сурогатну пару.

| Точка входу | Ключові експорти |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `htmlHeadTitles`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, а також предикати типів AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` та `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (утримує вибір із клавіатури та `aria-activedescendant` у межах видимих рядків під час прокручування), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Див. також {#see-also}

- [Архітектура та межі верифікації](./architecture.md)
- [Робоча демонстрація](./showcase.md)
- [Сценарії використання](./use-cases.md)
- [Збирання цього сайту](./this-site.md)
