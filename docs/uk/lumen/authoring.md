---
id: "uk/lumen/authoring"
slug: "/uk/docs/lumen/authoring"
title: "Створення документів у Lumen"
description: "Напишіть сторінку Lumen із посиланнями, вкладками, виконуваними прикладами, математичними формулами та діаграмами."
locale: "uk"
canonicalId: "lumen/authoring"
canonicalSha256: "9970072231ae2dae"
---

# Створення документів у Lumen {#authoring-with-lumen}

Зберігайте документ корисним як статичний HTML. Додавайте острів там, де інтерактивність допомагає читачеві дослідити результат.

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

Початкова коса риска робить `slug` абсолютним маршрутом сайту. Відносний `slug` обчислюється від каталогу документа. Файл `index.md` використовує маршрут свого батьківського каталогу. `id` іменує документ у корпусі та бічній панелі; він не залежить від публічного маршруту.

Використовуйте явні ідентифікатори заголовків, коли інші сторінки або зовнішні читачі покладаються на посилання. Повторювані автоматичні заголовки отримують унікальні числові суфікси. Дублювання явних ідентифікаторів є помилкою.

### Схема frontmatter та проєкція доступу {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, із жорсткими обмеженнями
`MAX_DOCUMENT_BYTES` = `10 MiB` та `MAX_FRONTMATTER_BYTES` = `64 KiB`)
перевіряє `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` та `locale`.

Проєкція доступу використовує `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) і `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), завершуючи роботу із закритою відмовою (`FRONTMATTER_INVALID_ACCESS`) при нерозпізнаних значеннях. Ви також можете обмежити окремий заголовок або блок за допомогою атрибута `access` / `data-access` — обмеження заголовка видаляє весь його розділ і вкладені підрозділи перед експортом у HTML, пошуковий індекс або Markdown.

## Одне джерело, багато читачів {#one-source-multiple-readers}

Lumen підтримує шість вбудованих типів зауважень (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) із синтаксисом `:::<kind>{title="..."}`:

:::note{title="Тримайте контракт видимим"}
Розміщуйте інформацію про володіння станом, передумови, поведінку при збоях та очищення поруч із прикладом. Пошук та експорт для агентів бачать одне й те саме публічне дерево документа.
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

Відкрийте **Diagram source** під рисунком, щоб побачити його вихідний код Mermaid. Це той самий код, який рендерить браузер.

Діаграми Mermaid використовують справжній браузерний рушій, включно з його компонуванням ELK. Статичний HTML зберігає читабельний вихідний код діаграми. Клієнт реєструє `MermaidDiagram` і завантажує рушій, коли острів стає видимим; некоректні діаграми показують помилку та зберігають свій вихідний код. Спільний допоміжний модуль доступний у `@omnitron-dev/lumen-ast/diagrams`. Для рендерингу SVG потрібен DOM браузера; експорт у PDF та Markdown наразі зберігає вихідний код діаграми. Беріть підписи з пунктуацією в лапки, наприклад `A["Infrastructure (Docker / bare-metal)"]`. Коди екранування Mermaid використовують `#quot;` або `#40;` без префікса HTML `&`. На вузьких екранах прокручуйте діаграму горизонтально або розгорніть її вихідний код.

## Дерева файлів {#file-trees}

Використовуйте вбудований блок дерева файлів для структури каталогів. Зберігайте імена файлів у вбудованому коді, а описи — у звичайному Markdown. Починаючи з Lumen 0.4.8, каталоги з дочірніми елементами використовують нативні елементи розкриття, доступні з клавіатури, і відкриваються розгорнутими.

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

Блок рендериться як статичний HTML. Вкладені списки, імена файлів і примітки залишаються читабельними в пошуку, експорті Markdown і PDF; файли не є фальшивими посиланнями. Це директива збірки Lumen. Prism ResearchEditor зберігає її як непрозорий вихідний текст; автономний читач ResearchDocument повідомляє про невідому директиву замість рендерингу дерева файлів.

## Вибіркові React-острови {#selective-react-islands}

Віджет PDX оголошує літеральні пропси. Клієнтська точка входу сайту реєструє свій React-компонент у `LumenShell`; спільне середовище порталів активує його за оголошеним тригером.

```jsx
<ApiExplorer hydrate="load" />
```

[Оглядач API](../reference/api-index.mdx) на цьому сайті є робочим островом, побудованим на згенерованому публічному інвентарі експортів. Решта документа залишається серверно рендереною і доступною для читання без JavaScript.

Підтримувані тригери активації: `load`, `idle`, `visible`, `interaction` та
користувацькі тригери DOM-подій (`on<event>`, наприклад `onopen-inspector`, за підтримки `setupEventTrigger`).
Пропси перетинають сувору межу JSON, спільну для SSR і браузера, через
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, максимум `64` рівні вкладеності). Непідтримувані значення, цикли та занадто великі пропси завершуються явною помилкою; вони не перетворюються мовчки на інші значення. Довільні вирази в документі не є кодом застосунку. Імпортуйте та реєструйте компоненти застосунку в довіреній клієнтській точці входу.

## Вихідний код компонентів {#component-source}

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
`ComponentExample`, його нативний блок розкриття Source та елемент керування Reset доступні починаючи з Lumen 0.4.8. Ізоляція помилок попереднього перегляду, прогресивне підсвічування синтаксису та точка входу `@omnitron-dev/lumen-ast/highlight` вимагають Lumen 0.4.9 або новішої версії.
:::

Source використовує нативне розкриття і залишається читабельним до гідратації. Reset повторно монтує попередній перегляд, залишаючи вихідний код відкритим; помилка рендерингу на клієнті залишається всередині попереднього перегляду, тому Source і Reset залишаються доступними. Кнопка копіювання зберігає вихідний текст, коментарі та переноси рядків. [Каталог Prism](../frontend/prism/components.md) використовує ту саму рамку.

`CodeBlock` додає світлі та темні кольори синтаксису, коли його вихідний код стає видимим. Він використовує безпечну для браузера точку входу `@omnitron-dev/lumen-ast/highlight`, яка експортує `highlightCode` і типи літеральних токенів та завантажує граматику потрібної мови за вимогою. Компілятор TypeScript і Twoslash залишаються поза клієнтським бандлом. Невідомі мови залишаються звичайним текстом; невдале завантаження граматики показує статус поруч із повним вихідним кодом.

Починаючи з 0.4.12, кольори синтаксису не залежать від навантаження на машину. Токенізація використовує детермінований бюджет вхідних даних: до 2 500 рядків (перші 400 для більших блоків), 2 048 символів на рядок і 131 072 символи загалом. Вона зупиняється перед першим рядком, що перевищує бюджет, і залишає цей рядок та весь подальший вихідний код як звичайний текст. Копіювання завжди зберігає повний початковий вихідний код і закінчення рядків.

Блоки коду також підтримують магічні рядкові коментарі (`parseCodeDirectives` у `@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (додано в diff), `[!code --]` (видалено в diff) та `[!code focus]` у коментарях `//`, `#` або `/* */`.

## Перевірка виведених типів {#inspect-inferred-types}

Блок `typescript twoslash` запитує аналіз у справжньої мовної служби TypeScript. Символ вставки (`^`) вказує на символ у попередньому рядку:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Анотація вище генерується під час збірки цього сайту. Це не написана вручну мітка типу. Аналіз використовує стандартні бібліотеки компілятора в автономному віртуальному файлі; він не виконує код і не імпортує залежності робочої області цього вебсайту.

## Математичні документи {#mathematical-documents}

Вбудовані формули, як-от $E = mc^2$, і винесені рівняння використовують KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Клієнтська точка входу цього сайту імпортує `@omnitron-dev/prism/components/research/styles.css`, тому Vite публікує спільну таблицю стилів для математики та її шрифти разом з іншими локальними ресурсами. Зовнішній CDN шрифтів не потрібен.

### Формальні математичні середовища та розумні перехресні посилання {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` підтримує десять типів формальних математичних середовищ (`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) з
атрибутами `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` і `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` та `QED_SYMBOL` забезпечують автоматичну нумерацію та зв'язування доведень між документами.

Вбудовані **розумні перехресні посилання** (`@<domain>:<target>`, як-от
`@thm:spectral-decomp` або `@api:CorpusGraph#resolveAnchor`) розбираються функціями `parseSmartRef` та `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) і розв'язуються за графом корпусу.

Для наукової статті вкажіть у `pdf.paperSections` потрібні ідентифікатори документів або шляхи до вихідних файлів, а потім виконайте:

```bash
lumen pdf --outDir papers
```

Команда записує по одному PDF-файлу для кожного вибраного публічного документа за допомогою офлайн-компілятора Typst (`compileTypst(ast, options)` з `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` налаштовують `paperSize` (типово `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, власні `fontData` (до `16` файлів / `32 MiB`), `timeoutMs` (типово `30_000`, максимум `120_000`) та `signal`. Вбудовані офлайн-шрифти — `NewCM10-*`, `NewCMMath-Regular.otf` та `DejaVuSansMono.ttf`; жорсткі ліміти обмежують вихідний код Typst до `2 MiB`, згенерований PDF — до `64 MiB`, окремі рівняння — до `32 KiB`, а паралельність — до `4` воркерів. Каталог виводу є обов'язковим; порожня публічна вибірка або невідомий запис у `pdf.paperSections` завершуються помилкою ще до компіляції. Ідентифікатори документів визначають імена PDF-файлів у цьому каталозі; абсолютні шляхи та вихід за межі каталогу відхиляються. Непідтримувані математичні команди явно завершуються помилкою. Параметри HTML `katexMacros` не визначають макроси PDF; блоки діаграм зберігають свій вихідний код у виводі PDF.

Використовуйте `lumen types --outDir generated` для експорту TypeScript-об'єднань публічних ідентифікаторів документів, маршрутів та ідентифікаторів математичних об'єктів. Навмисно порожній корпус створює об'єднання типу `never`. Обидві команди експорту відхиляють помилки парсингу та замінюють всю попередню генерацію через верифікований видавець Lumen. Невдала компіляція зберігає попередній вивід. Використовуйте окремий каталог для кожного експорту, ізольований від виводу статичного сайту та його батьківських або дочірніх каталогів.

Налаштований вихідний каталог (типово `docs`) повинен існувати. Він може бути порожнім, зокрема для сайту, що має вміст лише в `pagesDir`; явно налаштований каталог сторінок також повинен існувати. Відсутній каталог вважається помилкою, а не порожнім корпусом.

## Запуск ізольованого прикладу {#run-an-isolated-example}

Цей фрагмент JavaScript виконується всередині виділеного браузерного воркера з ізольованим середовищем QuickJS без привілеїв. Він не має доступу до мережі, DOM, файлової системи або облікових даних хоста. Редагування фрагмента змінює лише цей локальний приклад; він не викликає жодного сервісу Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Редактор вище запускається з літеральним значенням `code` з цього віджета PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Запустіть початковий вираз, щоб отримати `[2, 4, 6]`. Змініть множник і запустіть знову. Скинути вираз можна перезавантаженням сторінки. Тайм-аут або некоректний вираз відображається в області результату; наступний запуск починає нове виконання.

Застосунки, що вбудовують власний інтерактивний майданчик, можуть використовувати `NetronPlayground`
та `executeSandboxedCode` з `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Читання широкого вмісту {#reading-wide-content}

Код, таблиці, діаграми та список символів API зберігають власну нативну прокрутку. Внутрішні смуги прокрутки залишаються тонкими та з'являються при наведенні або фокусі з клавіатури без зміни макета. Сенсорний режим і режим високої контрастності зберігають нативну видимість. Використовуйте Tab, щоб перейти до блока коду, таблиці або діаграми, а потім клавіші зі стрілками для прокрутки; дерева файлів використовують власні елементи керування розкриттям. Статичний HTML залишається придатним до використання без клієнтського JavaScript.

У таблиці Markdown рядок із дефісів позначає заголовки стовпців. Додайте двокрапку в кінці, щоб вирівняти числовий стовпець праворуч, або двокрапки з обох боків, щоб вирівняти його по центру. Цей посібник містить виправлення рендерера Lumen, яке зберігає ці параметри в HTML і PDF. Його Markdown-дзеркало зберігає початкове вирівнювання. Ви можете оглянути таблицю у [списку пакетів](../reference/packages.md).

## Перевірка результату {#verify-the-result}

Запускайте `lumen check` під час написання, а потім зберіть і перевірте фактичний результат. Те, що парсер приймає віджет, не є доказом завантаження його зареєстрованого компонента; перевірте його роботу в продакшн-попередньому перегляді. Перевірте фокус із клавіатури, вузькі області перегляду та обидві колірні теми.

## Програмні точки входу AST та UI {#programmatic-ast-and-ui}

Власні інструменти збирання, редактори та інтерактивні острівці можуть напряму використовувати базовий компілятор AST і примітиви UI без виклику CLI через оболонку:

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

`projectTextRange(input, leaf, rendered, space, range)` відображає напіввідкриті діапазони UTF-16 із нульовим індексом (`LumenTextRange`) в обох напрямках (`'text'` → `'source'` або `'source'` → `'text'`), допускаючи лише нормалізацію закінчень рядків CRLF/CR → LF і повертаючи `{ kind: 'unavailable', reason }`, коли позиції відсутні, текст було трансформовано, межі недійсні або межа розриває пару CRLF чи сурогатну пару.

| Точка входу | Основні експорти |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` та `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Дивіться також {#see-also}

- [Архітектура та межі верифікації](./architecture.md)
- [Робоча вітрина](./showcase.md)
- [Сценарії використання](./use-cases.md)
- [Збирання цього сайту](./this-site.md)
