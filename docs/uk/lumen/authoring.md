---
id: "uk/lumen/authoring"
slug: "/uk/docs/lumen/authoring"
title: "Створення документів у Lumen"
description: "Створіть сторінку Lumen із посиланнями, вкладками, виконуваними прикладами, математичними формулами та діаграмами."
locale: "uk"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# Створення документів у Lumen {#authoring-with-lumen}

Зберігайте документ корисним як статичний HTML. Додавайте інтерактивний острів там, де взаємодія допомагає читачеві дослідити результат.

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

Початковий слеш робить `slug` абсолютним маршрутом сайту. Відносний `slug` обчислюється від каталогу документа. Файл `index.md` використовує маршрут свого батьківського каталогу. `id` задає ім'я документа в корпусі та бічній панелі; воно не залежить від публічного маршруту.

Використовуйте явні ідентифікатори заголовків, якщо від посилання залежать інші сторінки або зовнішні читачі. Повторювані автоматичні заголовки отримують унікальні числові суфікси. Дублювання явних ідентифікаторів є помилкою.

### Схема frontmatter та проєкція доступу {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, із жорсткими обмеженнями
`MAX_DOCUMENT_BYTES` = `10 MiB` та `MAX_FRONTMATTER_BYTES` = `64 KiB`)
перевіряє `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` та `custom_edit_url` (через `.passthrough()`,
завдяки чому додаткові ключі, як-от `locale`, передаються завантажувачу корпусу).

Проєкція доступу використовує `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) та `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), завершуючись відмовою
з помилкою `FRONTMATTER_INVALID_ACCESS` у разі нерозпізнаних значень. Ви також можете обмежити
окремий заголовок або блок атрибутом `access` / `data-access` —
обмеження заголовка вирізає весь його розділ і вкладені підрозділи перед
експортом у HTML, пошуковий індекс або Markdown.

## Одне джерело, багато читачів {#one-source-multiple-readers}

Lumen підтримує шість вбудованих типів зауважень (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) із синтаксисом `:::<kind>{title="..."}`:

:::note{title="Тримайте контракт у полі зору"}
Вказуйте власність стану, передумови, поведінку в разі помилки та очищення поруч із прикладом. Пошук і експорт для агентів бачать те саме публічне дерево документа.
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

Відкрийте **Джерело діаграми** під рисунком, щоб переглянути його вихідний код Mermaid. Це той самий вхідний код, який рендерить браузер.

Діаграми Mermaid використовують справжній рушій браузера, включно з його компонуваннями ELK. Статичний
HTML зберігає читабельний вихідний код діаграми. Клієнт реєструє `MermaidDiagram` і
завантажує рушій, коли острів стає видимим; некоректні діаграми показують помилку
та зберігають свій вихідний код. Спільний допоміжний модуль доступний із
`@omnitron-dev/lumen-ast/diagrams`. Для рендерингу SVG йому потрібен DOM браузера;
експорт у PDF і Markdown наразі зберігає вихідний код діаграми. Беріть підписи зі знаками пунктуації в лапки, наприклад `A["Infrastructure (Docker / bare-metal)"]`. Екрановані послідовності Mermaid використовують `#quot;` або `#40;` без HTML-префікса `&`. На вузьких екранах прокручуйте діаграму горизонтально або розгорніть її вихідний код.

## Дерева файлів {#file-trees}

Використовуйте вбудований блок дерева файлів для відображення структури каталогів. Назви файлів записуйте як вбудований
код, а описи — звичайним Markdown. Починаючи з Lumen 0.4.8, теки з
вкладеними елементами використовують нативні доступні з клавіатури елементи розкриття та початково розгорнуті.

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
читабельними під час пошуку, а також в експорті у Markdown і PDF; файли не є фальшивими посиланнями.
Це директива збірки Lumen. Редактор Prism ResearchEditor зберігає її як непрозорий
вихідний код; окремий читач ResearchDocument повідомляє про невідому директиву
замість того, щоб рендерити дерево файлів.

## Вибіркові острови React {#selective-react-islands}

Віджет PDX оголошує літеральні пропси. Клієнтська точка входу сайту реєструє його React-компонент за допомогою `LumenShell`; спільне середовище виконання порталу активує його за оголошеним тригером.

```jsx
<ApiExplorer hydrate="load" />
```

[Дослідник API](../reference/api-index.mdx) цього сайту є робочим островом, що спирається на згенерований реєстр публічних експортів. Решта документа залишається серверно відрендереною та читабельною без JavaScript.

Підтримувані тригери активації: `load`, `idle`, `visible`, `interaction` та
власні тригери DOM-подій (`on<event>`, наприклад `onopen-inspector`, на базі
`setupEventTrigger`).
Пропси перетинають сувору межу JSON, спільну для SSR і браузера, через
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, максимум
`64` рівні вкладеності). Непідтримувані значення, цикли та надто великі пропси
спричиняють явну помилку; вони не перетворюються непомітно на інші значення. Довільні вирази документа не є кодом застосунку. Імпортуйте та реєструйте компоненти застосунку в довіреній клієнтській точці входу.

## Вихідний код компонента {#component-source}

Використовуйте `ComponentExample` з `@omnitron-dev/lumen-ui/blocks`, щоб тримати довірений попередній перегляд React поруч із тим самим модулем, який його реалізує:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Вимоги до версій"}
`ComponentExample`, його нативний блок розкриття Source та елемент керування Reset доступні починаючи з Lumen 0.4.8. Ізоляція помилок попереднього перегляду, прогресивне підсвічування синтаксису та точка входу `@omnitron-dev/lumen-ast/highlight` вимагають Lumen 0.4.9 або новішої версії.
:::

Блок Source використовує нативний елемент розкриття та залишається читабельним до гідратації. Reset повторно монтує попередній перегляд, залишаючи вихідний код відкритим; помилка клієнтського рендерингу залишається всередині попереднього перегляду, тому Source і Reset залишаються доступними. Кнопка копіювання зберігає вихідний текст, коментарі та переноси рядків. [Каталог Prism](../frontend/prism/components.md) використовує цю саму рамку.

`CodeBlock` додає світлі й темні кольори синтаксису, коли його вихідний код стає видимим. Він використовує безпечну для браузера точку входу `@omnitron-dev/lumen-ast/highlight`, яка експортує `highlightCode(code, language?, { signal? })` та літеральні типи токенів і завантажує потрібну граматику мови за запитом. Передання `AbortSignal` дозволяє спільно використовувати завантаження граматики між викликами та пропускати токенізацію, коли навігація або зміна пропсів заміщують блок (`CodeBlock` автоматично передає сигнал, прив'язаний до ефекту). Компілятор TypeScript і Twoslash залишаються поза клієнтським бандлом. Невідомі мови залишаються звичайним текстом; у разі збою завантаження граматики поруч із повним вихідним кодом відображається статус.

Починаючи з версії 0.4.12, кольори синтаксису не залежать від навантаження на машину. Токенізація використовує детермінований бюджет вхідних даних: до 2 500 рядків (перші 400 для більших блоків), 2 048 символів на рядок і 131 072 символи загалом. Вона зупиняється перед першим рядком, що перевищує бюджет, і зберігає цей рядок та весь подальший вихідний код як єдиний текстовий вузол зі збереженням точних кодових одиниць UTF-16 і завершень рядків `\n`/`\r\n`/`\r`. Копіювання завжди зберігає повний вихідний код і завершення рядків. Контролер копіювання `LumenShell` (`DocumentCode`) інкрементально відстежує приналежність хоста у `WeakMap` (непов'язані видалення з DOM не спричиняють повторного сканування блоків коду), приховує елементи керування копіюванням усередині областей `contenteditable="true"` та відновлює їх після завершення режиму редагування, а також коректно оновлює цілі копіювання, коли `<pre>` замінюється або переміщується в `.lumen-doc`.

Блоки коду також підтримують магічні рядкові коментарі (`parseCodeDirectives` у
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (додано в diff),
`[!code --]` (вилучено в diff) і `[!code focus]` у коментарях `//`, `#` або `/* */`.

## Перевірка виведених типів {#inspect-inferred-types}

Блок `typescript twoslash` запитує аналіз у справжнього мовного сервісу TypeScript. Каретка вказує на символ у попередньому рядку:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Наведена вище анотація генерується під час збірки цього сайту. Це не написана вручну позначка типу. Аналіз використовує упаковані стандартні бібліотеки компілятора в окремому віртуальному файлі; він не виконує код і не імпортує залежності робочого простору цього вебсайту.

## Математичні документи {#mathematical-documents}

Вбудована математика, як-от $E = mc^2$, і винесені рівняння використовують KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Клієнтська точка входу цього сайту імпортує `@omnitron-dev/prism/components/research/styles.css`, тому Vite публікує спільну таблицю математичних стилів і її шрифти разом з іншими локальними ресурсами. CDN шрифтів не потрібен.

### Формальні математичні середовища та розумні перехресні посилання {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` підтримує десять типів формальних математичних середовищ
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) з
атрибутами `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` і `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` і `QED_SYMBOL` забезпечують автоматичну нумерацію та зв'язування доведень між документами.

Вбудовані **розумні перехресні посилання** (`@<domain>:<target>`, наприклад
`@thm:spectral-decomp` або `@api:CorpusGraph#resolveAnchor`) розбираються функціями
`parseSmartRef` і `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) та розв'язуються
за графом корпусу.

Для наукової статті встановіть `pdf.paperSections` на потрібні ідентифікатори документів або вихідні шляхи, а потім виконайте:

```bash
lumen pdf --outDir papers
```

Команда записує по одному PDF-файлу для кожного вибраного публічного документа за допомогою офлайн-компілятора Typst (`compileTypst(ast, options)` з `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` налаштовують `paperSize` (за замовчуванням `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, власні `fontData` (до `16` файлів / `32 MiB`), `timeoutMs` (за замовчуванням `30_000`, максимум `120_000`) та `signal`. Вбудовані офлайн-шрифти: `NewCM10-*`, `NewCMMath-Regular.otf` та `DejaVuSansMono.ttf`; жорсткі ліміти обмежують вихідний код Typst до `2 MiB`, згенерований PDF — до `64 MiB`, окремі рівняння — до `32 KiB`, а паралельність — до `4` воркерів. Вихідний каталог є обов'язковим; порожня публічна вибірка або невідомий запис у `pdf.paperSections` призводить до помилки ще до компіляції. Ідентифікатори документів визначають імена PDF-файлів у межах цього каталогу; абсолютні шляхи та вихід за межі каталогу відхиляються. Непідтримувані математичні команди спричиняють явну помилку. HTML `katexMacros` не визначають макросів PDF; блоки діаграм зберігають свій вихідний код у виводі PDF.

Використовуйте `lumen types --outDir generated` для експорту TypeScript-об'єднань ідентифікаторів публічних документів, маршрутів та ідентифікаторів математичних об'єктів. Навмисно порожній корпус створює об'єднання типу `never`. Обидві команди експорту відхиляють помилки розбору та замінюють всю свою попередню генерацію через верифікований видавець Lumen. У разі збою компіляції попередній результат зберігається. Використовуйте окремий каталог для кожного експорту, ізольований від вихідного каталогу статичного сайту та його батьківських або дочірніх каталогів.

Налаштований вихідний каталог (`docs` за замовчуванням) має існувати. Він може бути порожнім, зокрема на сайті, де контент міститься лише в `pagesDir`; явно налаштований каталог сторінок також має існувати. Відсутній каталог є помилкою, а не порожнім корпусом.

## Запуск ізольованого прикладу {#run-an-isolated-example}

Цей фрагмент JavaScript виконується в окремому браузерному воркері з середовищем виконання QuickJS без привілеїв. Він не має доступу до мережі, DOM, файлової системи або облікових даних хоста. Редагування фрагмента змінює лише цей локальний приклад; воно не викликає сервіси Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Редактор вище запускається з літеральним значенням `code` із цього віджета PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Запустіть початковий вираз, щоб отримати `[2, 4, 6]`. Змініть множник і запустіть його знову. Щоб скинути вираз, перезавантажте сторінку. Перевищення часу очікування або некоректний вираз відображається в області результатів; наступний запуск починає нове виконання.

Застосунки, що вбудовують власний інтерактивний майданчик, можуть використовувати `NetronPlayground`
та `executeSandboxedCode` з `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Читання широкого вмісту {#reading-wide-content}

Код, таблиці, діаграми та список символів API зберігають власне нативне прокручування.
Внутрішні смуги прокручування залишаються тонкими й з'являються при наведенні або фокусі з клавіатури, не
змінюючи макета. У сенсорному режимі та режимі високої контрастності зберігається нативна видимість.
Використовуйте Tab, щоб перейти до блоку коду, таблиці чи діаграми, а потім клавіші зі стрілками для прокручування; дерева
файлів використовують наявні елементи керування розкриттям. Статичний HTML залишається придатним для використання
без клієнтського JavaScript.

У таблиці Markdown рядок із дефісів позначає заголовки стовпців. Додайте двокрапку в кінці, щоб вирівняти числовий стовпець праворуч, або двокрапки з обох боків, щоб вирівняти його по центру. Цей посібник містить виправлення рендерера Lumen, яке зберігає таке вирівнювання в HTML та PDF. Його дзеркало в Markdown зберігає початкове вирівнювання. Ви можете переглянути таблицю у [списку пакетів](../reference/packages.md).

## Перевірка результату {#verify-the-result}

Виконуйте `lumen check` під час написання, а потім зберіть і перевірте фактичний результат. Те, що парсер приймає віджет, ще не гарантує завантаження його зареєстрованого компонента — випробуйте його в попередньому перегляді продакшн-збірки. Перевірте фокус із клавіатури, вузькі області перегляду та обидві колірні теми.

## Програмні точки входу AST та UI {#programmatic-ast-and-ui}

Власні інструменти збірки, редактори та інтерактивні острови можуть безпосередньо використовувати базовий
компілятор AST і примітиви UI без виклику CLI:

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

`projectTextRange(input, leaf, rendered, space, range)` відображає напіввідкриті діапазони UTF-16 з нульовою індексацією (`LumenTextRange`) в обох напрямках (`'text'` →
`'source'` або `'source'` → `'text'`), допускаючи лише нормалізацію закінчень рядків CRLF/CR → LF і повертаючи `{ kind: 'unavailable', reason }` щоразу, коли позиції
відсутні, текст було трансформовано, межі некоректні або межа розриває пару
CRLF чи сурогатну пару.

| Точка входу | Основні експорти |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, та захисники типів AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Дивіться також {#see-also}

- [Архітектура та межі верифікації](./architecture.md)
- [Робоча демонстрація](./showcase.md)
- [Сценарії використання](./use-cases.md)
- [Збірка цього сайту](./this-site.md)
