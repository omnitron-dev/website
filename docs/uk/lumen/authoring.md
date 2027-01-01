---
id: "uk/lumen/authoring"
slug: "/uk/docs/lumen/authoring"
title: "Створення документів у Lumen"
description: "Створення сторінки Lumen із посиланнями, вкладками, виконуваними прикладами, математичними формулами та діаграмами."
locale: "uk"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# Створення документів у Lumen {#authoring-with-lumen}

Робіть документ корисним як статичний HTML. Додавайте острівець там, де інтерактивність допомагає читачеві дослідити результат.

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

Початковий скісний слеш робить `slug` абсолютним маршрутом сайту. Відносний `slug` визначається від каталогу документа. Файл `index.md` використовує батьківський маршрут. `id` іменує документ у корпусі та бічній панелі; він існує окремо від публічного маршруту.

Використовуйте явні ідентифікатори заголовків, коли інші сторінки або зовнішні читачі залежать від посилання. Повторювані автоматичні заголовки отримують унікальні числові суфікси. Дублювання явних ідентифікаторів є помилкою.

### Схема frontmatter та проєкція доступу {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, із жорсткими обмеженнями
`MAX_DOCUMENT_BYTES` = `10 MiB` та `MAX_FRONTMATTER_BYTES` = `64 KiB`)
перевіряє `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` і `custom_edit_url` (із `.passthrough()`,
через який додаткові ключі, як-от `locale`, передаються до завантажувача корпусу).

Проєкція доступу використовує `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) і `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), завершуючись
безпечним блокуванням (fail-closed) з кодом `FRONTMATTER_INVALID_ACCESS` у разі
нерозпізнаних значень. Ви також можете обмежити окремий заголовок або блок за
допомогою атрибута `access` / `data-access` — обмеження заголовка вирізає весь
його розділ і вкладені підрозділи перед експортом у HTML, пошук або Markdown.

## Одне джерело — багато читачів {#one-source-multiple-readers}

Lumen підтримує шість вбудованих типів застережень (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) із використанням синтаксису `:::<kind>{title="..."}`:

:::note{title="Тримайте контракт видимим"}
Зазначайте володіння станом, передумови, поведінку в разі збою та очищення поруч із прикладом. Пошук та експорти для агентів бачать те саме дерево публічного документа.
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

Розкрийте **Джерело діаграми** під рисунком, щоб переглянути його вихідний код Mermaid. Це той самий вхідний код, який відмальовує браузер.

Діаграми Mermaid використовують справжній браузерний рушій, включно з його
компонуванням ELK. Статичний HTML зберігає читабельний вихідний код діаграми.
Клієнт реєструє `MermaidDiagram` і завантажує рушій, коли острівець стає видимим;
некоректні діаграми показують помилку та зберігають свій вихідний код. Спільний
помічник доступний із `@omnitron-dev/lumen-ast/diagrams`. Для рендерингу SVG
потрібен браузерний DOM; експорти в PDF і Markdown наразі зберігають вихідний
код діаграми. Беріть підписи зі знаками пунктуації в лапки, наприклад
`A["Infrastructure (Docker / bare-metal)"]`. Екрановані коди Mermaid використовують
`#quot;` або `#40;` без HTML-префікса `&`. На вузьких екранах прокручуйте
діаграму горизонтально або розгорніть її вихідний код.

## Дерева файлів {#file-trees}

Використовуйте вбудований блок дерева файлів для структури каталогів. Назви
файлів оформлюйте як вбудований код, а описи — як звичайний Markdown. Починаючи з
Lumen 0.4.8, теки з дочірніми елементами використовують нативні елементи
розкриття, доступні з клавіатури, і за замовчуванням розгорнуті.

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

Блок рендериться як статичний HTML. Вкладені списки, назви файлів і примітки
залишаються читабельними в пошуку, експортах у Markdown і PDF; файли не видаються
за посилання. Це директива збірки Lumen. Prism ResearchEditor зберігає її як
непрозорий вихідний код; автономний читач ResearchDocument повідомляє про
невідому директиву замість рендерингу дерева файлів.

## Вибіркові острівці React {#selective-react-islands}

Віджет PDX оголошує літеральні пропси. Клієнтська точка входу сайту реєструє його React-компонент у `LumenShell`; спільне середовище виконання порталу активує його за оголошеним тригером.

```jsx
<ApiExplorer hydrate="load" />
```

[Оглядач API](../reference/api-index.mdx) цього сайту — це робочий острівець, що спирається на згенерований перелік публічних експортів. Решта документа залишається відрендереною на сервері та доступною для читання без JavaScript.

Підтримувані тригери активації — це `load`, `idle`, `visible`, `interaction`,
а також власні тригери подій DOM (`on<event>`, наприклад `onopen-inspector`,
що підтримуються через `setupEventTrigger`).
Пропси перетинають сувору межу JSON, спільну для SSR і браузера через
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, максимум
`64` рівні вкладеності). Непідтримувані значення, цикли та надто великі пропси
завершуються явною помилкою; вони не перетворюються мовчки на інші значення.
Довільні вирази документа не є кодом застосунку. Імпортуйте та реєструйте
компоненти застосунку в довіреній клієнтській точці входу.

## Вихідний код компонентів {#component-source}

Використовуйте `ComponentExample` із `@omnitron-dev/lumen-ui/blocks`, щоб розмістити довірений попередній перегляд React поруч із точним модулем, який його реалізує:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Вимоги до версії"}
`ComponentExample`, його нативне розкриття Source та елемент керування Reset доступні починаючи з Lumen 0.4.8. Ізоляція помилок попереднього перегляду, прогресивне підсвічування синтаксису та точка входу `@omnitron-dev/lumen-ast/highlight` вимагають Lumen 0.4.9 або новішої версії.
:::

Source використовує нативний елемент розкриття та залишається читабельним до гідратації. Reset повторно монтує попередній перегляд, залишаючи вихідний код відкритим; помилка рендерингу на клієнті залишається в межах попереднього перегляду, тож Source і Reset залишаються доступними. Кнопка копіювання зберігає оригінальний текст, коментарі та переноси рядків. [Каталог Prism](../frontend/prism/components.md) використовує таку саму рамку.

`CodeBlock` додає світлі й темні кольори підсвічування синтаксису, коли його вихідний код стає видимим. Він використовує безпечну для браузера точку входу `@omnitron-dev/lumen-ast/highlight`, яка експортує `highlightCode(code, language?, { signal? })` та літеральні типи токенів і завантажує потрібну граматику мови на вимогу. Передача `AbortSignal` дозволяє ділити завантаження граматики між викликами, пропускаючи токенізацію, коли навігація або зміна пропсів роблять блок неактуальним (`CodeBlock` автоматично передає сигнал з областю дії ефекту). Компілятор TypeScript і Twoslash залишаються поза клієнтським бандлом. Невідомі мови залишаються звичайним текстом; у разі збою завантаження граматики поруч із повним вихідним кодом відображається статус.

Починаючи з версії 0.4.12, кольори підсвічування синтаксису не залежать від навантаження на машину. Токенізація використовує детермінований бюджет вхідних даних: до 2 500 рядків (перші 400 для більших блоків), 2 048 символів на рядок і 131 072 символи загалом. Вона зупиняється перед першим рядком, що перевищує бюджет, і зберігає цей рядок та весь подальший вихідний код як єдиний вузол звичайного тексту зі збереженням точних кодових одиниць UTF-16 та закінчень рядків `\n`/`\r\n`/`\r`. Копіювання завжди зберігає повний оригінальний вихідний код і закінчення рядків. Контролер елементів копіювання в `LumenShell` (`DocumentCode`) інкрементально відстежує приналежність хостів у `WeakMap` (непов'язані видалення з DOM не спричиняють повторного сканування блоків коду), приховує кнопки копіювання всередині областей `contenteditable="true"` і відновлює їх після завершення режиму редагування, а також коректно оновлює цілі копіювання, коли `<pre>` замінюється або переміщується в `.lumen-doc`.

Блоки коду також підтримують спеціальні рядкові коментарі (`parseCodeDirectives` у
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (додано в diff),
`[!code --]` (видалено в diff) та `[!code focus]` у коментарях `//`, `#` або
`/* */`.

## Перевірка виведених типів {#inspect-inferred-types}

Блок `typescript twoslash` запитує аналіз у справжнього мовного сервісу TypeScript. Каретка вказує на символ у попередньому рядку:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Наведена вище анотація генерується під час збірки цього сайту. Це не написана вручну мітка типу. Аналіз використовує стандартні бібліотеки компілятора з пакета в автономному віртуальному файлі; він не виконує код і не імпортує залежності робочого простору цього вебсайту.

## Математичні документи {#mathematical-documents}

Вбудовані математичні вирази, як-от $E = mc^2$, та виносні рівняння використовують KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Клієнтська точка входу цього сайту імпортує `@omnitron-dev/prism/components/research/styles.css`, тому Vite публікує спільну таблицю стилів для математики та її шрифти разом з іншими локальними ресурсами. CDN для шрифтів не потрібен.

### Формальні математичні середовища та розумні перехресні посилання {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` підтримує десять формальних типів математичних середовищ
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) з
атрибутами `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` та `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` і `QED_SYMBOL` забезпечують автоматичну нумерацію та
зв'язування доведень між документами.

Вбудовані **розумні перехресні посилання** (`@<domain>:<target>`, як-от
`@thm:spectral-decomp` або `@api:CorpusGraph#resolveAnchor`) розбираються
функціями `parseSmartRef` та `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) і
розв'язуються за графом корпусу.

Для наукової статті вкажіть у `pdf.paperSections` потрібні ідентифікатори документів або вихідні шляхи, а потім виконайте:

```bash
lumen pdf --outDir papers
```

Команда записує по одному PDF-файлу для кожного вибраного публічного документа за допомогою офлайн-компілятора Typst (`compileTypst(ast, options)` з `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` налаштовують `paperSize` (за замовчуванням `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, власні `fontData` (до `16` файлів / `32 MiB`), `timeoutMs` (за замовчуванням `30_000`, максимум `120_000`) і `signal`. Вбудовані офлайн-шрифти — `NewCM10-*`, `NewCMMath-Regular.otf` і `DejaVuSansMono.ttf`; жорсткі ліміти обмежують вихідний код Typst розміром `2 MiB`, згенерований PDF — `64 MiB`, окремі рівняння — `32 KiB`, а паралелізм — `4` воркерами. Вихідний каталог є обов'язковим; порожня вибірка публічних документів або невідомий запис у `pdf.paperSections` призводять до помилки ще до компіляції. Ідентифікатори документів визначають імена PDF-файлів у цьому каталозі; абсолютні шляхи та вихід за межі каталогу (traversal) відхиляються. Непідтримувані математичні команди завершуються явною помилкою. HTML-макроси `katexMacros` не визначають PDF-макроси; блоки діаграм зберігають свій вихідний код у виводі PDF.

Використовуйте `lumen types --outDir generated`, щоб експортувати об'єднання (unions) TypeScript із публічних ідентифікаторів документів, маршрутів та ідентифікаторів математичних об'єктів. Навмисно порожній корпус створює об'єднання `never`. Обидві команди експорту відхиляють помилки розбору та замінюють увесь попередній результат генерації через верифікований публікатор Lumen. Невдала компіляція зберігає попередній вивід. Використовуйте окремий каталог для кожного експорту, відокремлений від каталогу виводу статичного сайту та його предків або нащадків.

Налаштований вихідний каталог (за замовчуванням `docs`) повинен існувати. Він може бути порожнім, зокрема для сайту, що має контент лише в `pagesDir`; явно налаштований каталог сторінок також повинен існувати. Відсутній каталог вважається помилкою, а не порожнім корпусом.

## Запуск ізольованого прикладу {#run-an-isolated-example}

Цей фрагмент JavaScript виконується всередині окремого браузерного воркера в
середовищі виконання QuickJS без жодних привілеїв (capability-free). Він не має
доступу до мережі, DOM, файлової системи чи облікових даних хоста. Редагування
фрагмента змінює лише цей локальний приклад і не викликає жодних сервісів Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Редактор вище запускається з літеральним значенням `code` із цього віджета PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Виконайте початковий вираз, щоб отримати `[2, 4, 6]`. Змініть множник і запустіть його знову. Щоб скинути вираз, перезавантажте сторінку. Перевищення часу очікування або некоректний вираз відобразяться в області результату; наступний запуск розпочне нове виконання.

Застосунки, які вбудовують власний інтерактивний майданчик, можуть використовувати
`NetronPlayground` та `executeSandboxedCode` з `@omnitron-dev/lumen-ui`
(`mode: 'local' | 'server'`, `execute`, `timeoutMs`, `readOnly`, `snapshot`,
`onExecute`).

## Читання широкого вмісту {#reading-wide-content}

Код, таблиці, діаграми та список символів API зберігають власне нативне прокручування.
Внутрішні смуги прокручування залишаються тонкими й з'являються при наведенні курсора або фокусі з клавіатури, не
змінюючи макета. Сенсорний режим і режим високої контрастності зберігають нативну видимість.
Використовуйте Tab, щоб перейти до блока коду, таблиці чи діаграми, а потім клавіші зі стрілками для прокручування; дерева
файлів використовують наявні елементи керування розгортанням. Статичний HTML залишається придатним для використання
без клієнтського JavaScript.

У таблиці Markdown рядок із дефісів позначає заголовки стовпців. Додайте двокрапку в кінці, щоб вирівняти числовий стовпець праворуч, або двокрапки з обох боків, щоб вирівняти його по центру. Цей посібник містить виправлення рендерера Lumen, яке зберігає ці налаштування вирівнювання в HTML та PDF. Його дзеркало в Markdown зберігає початкове вирівнювання. Ви можете переглянути таблицю в [списку пакетів](../reference/packages.md).

## Перевірте результат {#verify-the-result}

Під час написання запускайте `lumen check`, а потім зберіть і перевірте фактичний результат. Те, що парсер приймає віджет, не доводить, що його зареєстрований компонент завантажився; випробуйте його у продакшн-попередньому перегляді. Перевірте фокус із клавіатури, вузькі області перегляду та обидві колірні теми.

## Програмні точки входу AST та UI {#programmatic-ast-and-ui}

Власні інструменти збирання, редактори та інтерактивні острівці можуть напряму використовувати базовий
компілятор AST і примітиви UI без запуску CLI через оболонку:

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

`projectTextRange(input, leaf, rendered, space, range)` відображає напіввідкриті
діапазони UTF-16 з відліком від нуля (`LumenTextRange`) в обох напрямках (`'text'` →
`'source'` або `'source'` → `'text'`), допускаючи лише нормалізацію закінчень рядків CRLF/CR → LF
та повертаючи `{ kind: 'unavailable', reason }` щоразу, коли позиції
відсутні, текст було трансформовано, межі недійсні або межа розрізає
CRLF/сурогатну пару.

| Точка входу | Ключові експорти |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, та захисники типів AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (утримує вибір із клавіатури та `aria-activedescendant` обмеженими видимими рядками під час прокручування), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Дивіться також {#see-also}

- [Архітектура та межі верифікації](./architecture.md)
- [Робоча вітрина](./showcase.md)
- [Сценарії використання](./use-cases.md)
- [Збирання цього сайту](./this-site.md)
