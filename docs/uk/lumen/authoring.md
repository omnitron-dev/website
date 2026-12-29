---
id: "uk/lumen/authoring"
slug: "/uk/docs/lumen/authoring"
title: "Створення документів у Lumen"
description: "Напишіть сторінку Lumen із посиланнями, вкладками, виконуваними прикладами, математикою та діаграмами."
locale: "uk"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Створення документів у Lumen {#authoring-with-lumen}

Зберігайте документ корисним як статичний HTML. Додавайте острівець там, де інтерактивність допомагає читачеві дослідити результат.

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

Початковий слеш робить `slug` абсолютним маршрутом сайту. Відносний slug обчислюється відносно каталогу документа. Файл `index.md` використовує батьківський маршрут. Поле `id` називає документ у корпусі та бічній панелі; воно відокремлене від публічного маршруту.

Використовуйте явні ідентифікатори заголовків, коли інші сторінки або зовнішні читачі залежать від посилання. Повторювані автоматичні заголовки отримують унікальні числові суфікси. Дублювання явних ідентифікаторів є помилкою.

### Схема frontmatter і проєкція доступу {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, із жорсткими обмеженнями
`MAX_DOCUMENT_BYTES` = `10 MiB` та `MAX_FRONTMATTER_BYTES` = `64 KiB`)
перевіряє `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` та `locale`.

Проєкція доступу використовує `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) та `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), відмовляючи в доступі
за замовчуванням (fail-closed) з кодом `FRONTMATTER_INVALID_ACCESS` для нерозпізнаних
значень. Ви також можете обмежити окремий заголовок або блок за допомогою атрибута
`access` / `data-access` — обмеження заголовка видаляє весь його розділ і вкладені
підрозділи перед експортом у HTML, пошук або Markdown.

## Одне джерело — багато читачів {#one-source-multiple-readers}

Lumen підтримує шість вбудованих типів приміток (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) із синтаксисом `:::<kind>{title="..."}`:

:::note{title="Тримайте контракт видимим"}
Володіння станом, передумови, поведінка у разі збою та очищення поруч із прикладом. Пошук і експорт для агентів бачать те саме дерево публічного документа.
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

Розкрийте **Джерело діаграми** під малюнком, щоб побачити її вхідний код Mermaid. Це той самий код, який рендерить браузер.

Діаграми Mermaid використовують справжній браузерний рушій, включно з його компонуваннями ELK.
Статичний HTML зберігає читабельний вихідний код діаграми. Клієнт реєструє
`MermaidDiagram` і завантажує рушій, коли острівець стає видимим; некоректні діаграми
показують помилку та зберігають свій вихідний код. Спільний допоміжний модуль доступний
у `@omnitron-dev/lumen-ast/diagrams`. Для рендерингу SVG потрібен DOM браузера;
експорт у PDF та Markdown наразі зберігає вихідний код діаграми. Беріть підписи зі знаками
пунктуації в лапки, наприклад `A["Infrastructure (Docker / bare-metal)"]`. Екрановані
послідовності Mermaid використовують `#quot;` або `#40;` без HTML-префікса `&`. На вузьких
екранах прокручуйте діаграму горизонтально або розгорніть її вихідний код.

## Дерева файлів {#file-trees}

Використовуйте вбудований блок дерева файлів для структури каталогів. Зберігайте імена файлів
у вбудованому коді, а описи — у звичайному Markdown. Починаючи з Lumen 0.4.8, теки з дочірніми
елементами використовують нативні елементи розкриття, доступні з клавіатури, і відкриваються розгорнутими.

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

Блок рендериться як статичний HTML. Вкладені списки, імена файлів і примітки залишаються
читабельними в пошуку та експорті в Markdown і PDF; файли не є фіктивними посиланнями.
Це директива збірки Lumen. Prism ResearchEditor зберігає її як непрозорий
вихідний код; автономний читач ResearchDocument повідомляє про невідому директиву
замість рендерингу дерева файлів.

## Вибіркові React-острівці {#selective-react-islands}

Віджет PDX оголошує літеральні пропси. Клієнтська точка входу сайту реєструє його React-компонент у `LumenShell`; спільне середовище виконання порталів активує його за вказаним тригером.

```jsx
<ApiExplorer hydrate="load" />
```

[Оглядач API](../reference/api-index.mdx) цього сайту — це робочий острівець на основі згенерованого реєстру публічних експортів. Решта документа рендериться на сервері й залишається читабельною без JavaScript.

Підтримувані тригери активації: `load`, `idle`, `visible`, `interaction` та
власні тригери DOM-подій (`on<event>`, наприклад `onopen-inspector`, на базі
`setupEventTrigger`).
Пропси проходять через сувору межу JSON, спільну для SSR і браузера, через
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, максимум
`64` рівні вкладеності). Непідтримувані значення, цикли та завеликі пропси
завершуються явною помилкою; вони не перетворюються мовчки на інші значення. Довільні
вирази в документі не є кодом застосунку. Імпортуйте та реєструйте компоненти
застосунку в довіреній клієнтській точці входу.

## Джерело компонента {#component-source}

Використовуйте `ComponentExample` із `@omnitron-dev/lumen-ui/blocks`, щоб тримати довірений React-перегляд поруч із точним модулем, який його реалізує:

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

Блок Source використовує нативний елемент розкриття і залишається читабельним до гідратації. Reset повторно монтує попередній перегляд, залишаючи вихідний код відкритим; помилка клієнтського рендерингу залишається всередині попереднього перегляду, тому Source і Reset лишаються доступними. Елемент керування копіюванням зберігає оригінальний текст, коментарі та переноси рядків. [Каталог Prism](../frontend/prism/components.md) використовує ту саму рамку.

`CodeBlock` додає світлі й темні кольори синтаксису, коли його код стає видимим. Він використовує безпечну для браузера точку входу `@omnitron-dev/lumen-ast/highlight`, яка експортує `highlightCode(code, language?, { signal? })` та літеральні типи токенів і завантажує потрібну граматику мови на вимогу. Передавання `AbortSignal` дає змогу розділяти завантаження граматики між викликами, водночас пропускаючи токенізацію, коли навігація або зміна пропсів роблять блок неактуальним (`CodeBlock` автоматично передає сигнал, прив'язаний до ефекту). Компілятор TypeScript і Twoslash залишаються поза клієнтським бандлом. Невідомі мови залишаються звичайним текстом; у разі збою завантаження граматики поруч із повним вихідним кодом відображається статус.

Починаючи з 0.4.12, кольори синтаксису не залежать від навантаження на машину. Токенізація використовує детермінований бюджет вхідних даних: до 2 500 рядків (перші 400 для більших блоків), 2 048 символів на рядок і 131 072 символи загалом. Вона зупиняється перед першим рядком, що перевищує бюджет, і зберігає цей рядок та весь подальший код як єдиний вузол звичайного тексту зі збереженням точних кодових одиниць UTF-16 і закінчень рядків `\n`/`\r\n`/`\r`. Копіювання завжди зберігає повний оригінальний код і закінчення рядків. Контролер кнопок копіювання в `LumenShell` (`DocumentCode`) інкрементально відстежує належність хосту у `WeakMap` (сторонні видалення в DOM не спричиняють повторного сканування блоків коду), приховує кнопки копіювання всередині областей `contenteditable="true"` і відновлює їх після завершення режиму редагування, а також акуратно оновлює цілі копіювання, коли `<pre>` замінюється або переміщується до `.lumen-doc`.

Блоки коду також підтримують магічні рядкові коментарі (`parseCodeDirectives` у
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (додано в diff),
`[!code --]` (видалено в diff) та `[!code focus]` у коментарях `//`, `#` або `/* */`.

## Перевірка виведених типів {#inspect-inferred-types}

Блок коду `typescript twoslash` запитує аналіз у справжнього мовного сервісу TypeScript. Знак каретки вказує на символ у попередньому рядку:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Наведена вище анотація згенерована під час збірки цього сайту. Це не написана вручну мітка типу. Аналіз використовує запаковані стандартні бібліотеки компілятора в ізольованому віртуальному файлі; він не виконує код і не імпортує залежності робочої області цього вебсайту.

## Математичні документи {#mathematical-documents}

Вбудована математика, наприклад $E = mc^2$, і виключні рівняння використовують KaTeX:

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
`generateMathAnchor` і `QED_SYMBOL` забезпечують автоматичну нумерацію та
зв'язування доведень між документами.

Вбудовані **розумні перехресні посилання** (`@<domain>:<target>`, наприклад
`@thm:spectral-decomp` або `@api:CorpusGraph#resolveAnchor`) розбираються функціями
`parseSmartRef` та `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) і розв'язуються
за графом корпусу.

Для наукової статті вкажіть потрібні ідентифікатори документів або вихідні шляхи в `pdf.paperSections`, а потім виконайте:

```bash
lumen pdf --outDir papers
```

Команда записує по одному PDF-файлу для кожного вибраного публічного документа за допомогою офлайн-компілятора Typst (`compileTypst(ast, options)` із `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` налаштовують `paperSize` (за замовчуванням `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, власні `fontData` (до `16` файлів / `32 MiB`), `timeoutMs` (за замовчуванням `30_000`, максимум `120_000`) та `signal`. Вбудовані офлайн-шрифти — `NewCM10-*`, `NewCMMath-Regular.otf` та `DejaVuSansMono.ttf`; жорсткі ліміти обмежують вихідний код Typst до `2 MiB`, згенерований PDF до `64 MiB`, окремі рівняння до `32 KiB` і паралелізм до `4` воркерів. Вихідний каталог є обов'язковим; порожня публічна вибірка або невідомий запис у `pdf.paperSections` завершуються помилкою ще до компіляції. Ідентифікатори документів визначають імена PDF-файлів у цьому каталозі; абсолютні шляхи та вихід за межі каталогу відхиляються. Непідтримувані математичні команди завершуються явною помилкою. HTML-параметри `katexMacros` не визначають макроси для PDF; блоки діаграм зберігають свій вихідний код у виводі PDF.

Використовуйте `lumen types --outDir generated`, щоб експортувати TypeScript-об'єднання ідентифікаторів публічних документів, маршрутів та ідентифікаторів математичних об'єктів. Навмисно порожній корпус створює об'єднання типу `never`. Обидві команди експорту відхиляють помилки розбору та замінюють всю попередню генерацію через перевірений публікатор Lumen. Невдала компіляція зберігає попередній результат. Використовуйте окремий каталог для кожного експорту, відокремлений від каталогу виводу статичного сайту та його предків або нащадків.

Налаштований вихідний каталог (за замовчуванням `docs`) має існувати. Він може бути порожнім, зокрема для сайту, що має вміст лише в `pagesDir`; явно налаштований каталог сторінок також має існувати. Відсутній каталог — це помилка, а не порожній корпус.

## Запуск ізольованого прикладу {#run-an-isolated-example}

Цей фрагмент JavaScript виконується всередині окремого браузерного воркера з ізольованим
середовищем виконання QuickJS без привілеїв доступу. Він не має доступу до мережі, DOM,
файлової системи чи облікових даних хоста. Редагування фрагмента змінює лише цей локальний
приклад і не викликає жодного сервісу Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Редактор вище запускається з літеральним значенням `code` із цього віджета PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Виконайте початковий вираз, щоб отримати `[2, 4, 6]`. Змініть множник і запустіть його знову. Скиньте вираз, перезавантаживши сторінку. Перевищення часу очікування або некоректний вираз відобразяться в області результату; наступний запуск розпочне нове виконання.

Застосунки, що вбудовують власний інтерактивний майданчик, можуть використовувати `NetronPlayground`
та `executeSandboxedCode` із `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Читання широкого вмісту {#reading-wide-content}

Код, таблиці, діаграми та список символів API зберігають власне нативне прокручування.
Внутрішні смуги прокручування залишаються тонкими та з'являються при наведенні курсора або фокусі з клавіатури без
зміни макета. Сенсорні режими та режими високої контрастності зберігають нативну видимість.
Використовуйте Tab, щоб перейти до блока коду, таблиці або діаграми, а потім клавіші зі стрілками для прокручування; дерева
файлів використовують наявні елементи керування розкриттям. Статичний HTML залишається придатним для використання
без клієнтського JavaScript.

У таблиці Markdown рядок із дефісів позначає заголовки стовпців. Додайте двокрапку в кінці, щоб вирівняти числовий стовпець за правим краєм, або двокрапки з обох боків, щоб вирівняти його по центру. Цей посібник містить виправлення рендерера Lumen, яке зберігає ці параметри вирівнювання в HTML та PDF. Його Markdown-дзеркало зберігає початкове вирівнювання. Ви можете переглянути таблицю у [списку пакетів](../reference/packages.md).

## Перевірка результату {#verify-the-result}

Запускайте `lumen check` під час написання, а потім зберіть і перевірте фактичний результат. Те, що парсер приймає віджет, ще не є доказом того, що його зареєстрований компонент завантажився; перевірте його у попередньому перегляді продакшн-збірки. Перевірте фокус клавіатури, вузькі області перегляду та обидві колірні теми.

## Програмні точки входу AST та UI {#programmatic-ast-and-ui}

Користувацькі інструменти збирання, редактори та інтерактивні острови можуть безпосередньо використовувати базовий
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

`projectTextRange(input, leaf, rendered, space, range)` відображає напіввідкриті діапазони UTF-16 з індексацією від нуля (`LumenTextRange`) в обох напрямках (`'text'` →
`'source'` або `'source'` → `'text'`), допускаючи лише нормалізацію закінчень рядків CRLF/CR → LF
та повертаючи `{ kind: 'unavailable', reason }` щоразу, коли позиції
відсутні, текст було перетворено, межі недійсні або межа розриває
CRLF чи сурогатну пару.

| Точка входу | Ключові експорти |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Дивіться також {#see-also}

- [Архітектура та межі верифікації](./architecture.md)
- [Робоча демонстрація](./showcase.md)
- [Сценарії використання](./use-cases.md)
- [Збірка цього сайту](./this-site.md)
