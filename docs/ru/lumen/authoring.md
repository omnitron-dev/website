---
id: "ru/lumen/authoring"
slug: "/ru/docs/lumen/authoring"
title: "Создание документации в Lumen"
description: "Создавайте страницы Lumen со ссылками, вкладками, исполняемыми примерами, математическими формулами и диаграммами."
locale: "ru"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# Создание документации в Lumen {#authoring-with-lumen}

Делайте документ полезным в виде статического HTML. Добавляйте интерактивный остров там, где взаимодействие помогает читателю изучить результат.

## Стабильные маршруты и заголовки {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Начальная косая черта делает `slug` абсолютным маршрутом сайта. Относительный `slug` разрешается от каталога документа. Файл `index.md` использует родительский маршрут. Поле `id` задаёт имя документа в корпусе и боковой панели; оно не зависит от публичного маршрута.

Используйте явные идентификаторы заголовков, когда от ссылки зависят другие страницы или внешние читатели. Повторяющиеся автоматические заголовки получают уникальные числовые суффиксы. Дублирующиеся явные идентификаторы считаются ошибкой.

### Схема frontmatter и проекция доступа {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, с жёсткими ограничениями `MAX_DOCUMENT_BYTES` = `10 MiB` и `MAX_FRONTMATTER_BYTES` = `64 KiB`) проверяет `id`, `title`, `description`, `status`, `version`, `tags`, `relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access` (`'public' | 'internal' | 'confidential'`), `sidebar_position`, `sidebar_label`, `paper`, `authors`, `abstract`, `keywords`, `hide_table_of_contents`, `slug` и `custom_edit_url` (с `.passthrough()`, через который дополнительные ключи, например `locale`, передаются загрузчику корпуса).

Проекция доступа использует `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`) и `defaultRoleGrants` (`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), завершаясь с ошибкой `FRONTMATTER_INVALID_ACCESS` при нераспознанных значениях. Вы также можете ограничить доступ к отдельному заголовку или блоку с помощью атрибута `access` / `data-access` — ограничение для заголовка удаляет весь его раздел и вложенные подразделы до экспорта в HTML, поиск или Markdown.

## Один источник, несколько читателей {#one-source-multiple-readers}

Lumen поддерживает шесть встроенных типов предупреждений и примечаний (`ADMONITION_KINDS`: `note`, `tip`, `warning`, `danger`, `info`, `caution`) с использованием синтаксиса `:::<kind>{title="..."}`:

:::note{title="Держите контракт на виду"}
Размещайте владение состоянием, предварительные требования, поведение при сбоях и очистку рядом с примером. Поиск и экспорт для агентов видят то же публичное дерево документа.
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

Откройте **Diagram source** («Исходный код диаграммы») под рисунком, чтобы увидеть входные данные Mermaid. Именно их отрисовывает браузер.

Диаграммы Mermaid используют настоящий браузерный механизм отрисовки, включая раскладки ELK. Статический HTML сохраняет читаемый исходный код диаграммы. Клиент регистрирует `MermaidDiagram` и инициализирует рендерер при появлении острова в области просмотра; некорректные диаграммы показывают ошибку и сохраняют свой исходный код. Общий вспомогательный модуль доступен из `@omnitron-dev/lumen-ast/diagrams`. Для отрисовки SVG ему требуется браузерный DOM; экспорт в PDF и Markdown на данный момент сохраняет исходный код диаграммы. Заключайте подписи со знаками препинания в кавычки, например `A["Infrastructure (Docker / bare-metal)"]`. Коды экранирования Mermaid используют `#quot;` или `#40;` без HTML-префикса `&`. На узких экранах прокручивайте диаграмму по горизонтали или раскрывайте её исходный код.

## Деревья файлов {#file-trees}

Для отображения структуры каталогов используйте встроенный блок дерева файлов. Имена файлов оформляйте в виде встроенного кода, а описания — обычным Markdown. Начиная с Lumen 0.4.8 папки с дочерними элементами используют нативные элементы раскрытия, доступные с клавиатуры, и по умолчанию отображаются раскрытыми.

:::filetree{title="my-service/"}
- `src/` — исходный код приложения
  - `main.ts` — точка входа
  - `modules/`
    - `users.module.ts` — функциональный модуль
- `package.json` — зависимости и команды
:::

Скопируйте этот Markdown, чтобы воспроизвести дерево:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Блок отображается как статический HTML. Вложенные списки, имена файлов и аннотации остаются читаемыми при поиске, а также при экспорте в Markdown и PDF; файлы не маскируются под ссылки. Это директива сборки Lumen. Prism ResearchEditor сохраняет её как непрозрачный исходный текст; автономное средство чтения ResearchDocument сообщает о неизвестной директиве вместо отрисовки дерева файлов.

## Выборочные React-острова {#selective-react-islands}

Виджет PDX объявляет литеральные пропсы. Клиентская точка входа сайта регистрирует его React-компонент в `LumenShell`; общая среда выполнения порталов активирует его при наступлении объявленного триггера.

```jsx
<ApiExplorer hydrate="load" />
```

[Обозреватель API](../reference/api-index.mdx) на этом сайте представляет собой рабочий остров, опирающийся на сгенерированный реестр публичных экспортов. Остальная часть документа остаётся отрисованной на сервере и доступной для чтения без JavaScript.

Поддерживаемые триггеры активации: `load`, `idle`, `visible`, `interaction` и пользовательские триггеры событий DOM (`on<event>`, например `onopen-inspector`, поддерживаемые `setupEventTrigger`). Пропсы пересекают строгую JSON-границу, общую для SSR и браузера, через `@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, максимум `64` уровня вложенности). Неподдерживаемые значения, циклические ссылки и слишком большие пропсы приводят к явной ошибке; они не преобразуются молча в другие значения. Произвольные выражения в документах не являются кодом приложения. Импортируйте и регистрируйте компоненты приложения в доверенной клиентской точке входа.

## Исходный код компонента {#component-source}

Используйте `ComponentExample` из `@omnitron-dev/lumen-ui/blocks`, чтобы разместить доверенный React-предпросмотр рядом с точным модулем, который его реализует:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Требования к версии"}
`ComponentExample`, его нативный раскрывающийся блок Source и элемент управления Reset доступны начиная с Lumen 0.4.8. Изоляция ошибок предпросмотра, прогрессивная подсветка синтаксиса и точка входа `@omnitron-dev/lumen-ast/highlight` требуют Lumen 0.4.9 или новее.
:::

Блок Source использует нативное раскрытие и остаётся читаемым до гидратации. Reset перемонтирует предпросмотр, сохраняя исходный код открытым; ошибка рендеринга на клиенте остаётся внутри предпросмотра, поэтому Source и Reset остаются доступными. Кнопка копирования сохраняет исходный текст, комментарии и переводы строк. [Каталог Prism](../frontend/prism/components.md) использует ту же самую рамку.

`CodeBlock` добавляет светлые и тёмные цвета подсветки синтаксиса, когда его исходный код становится видимым. Он использует безопасную для браузера точку входа `@omnitron-dev/lumen-ast/highlight`, которая экспортирует `highlightCode(code, language?, { signal? })` и литеральные типы токенов, а также загружает нужную грамматику языка по требованию. Передача `AbortSignal` позволяет разделять загрузку грамматики между вызывающими сторонами и пропускать токенизацию, если переход по страницам или изменение пропсов делает блок неактуальным (`CodeBlock` автоматически передаёт сигнал, привязанный к эффекту). Компилятор TypeScript и Twoslash остаются за пределами клиентского бандла. Неизвестные языки остаются обычным текстом; при неудачной загрузке грамматики рядом с полным исходным кодом отображается статус.

Начиная с версии 0.4.12 цвета подсветки синтаксиса не зависят от нагрузки на машину. Токенизация использует детерминированный бюджет ввода: до 2 500 строк (первые 400 для более крупных блоков), 2 048 символов на строку и 131 072 символа всего. Она останавливается перед первой строкой, превышающей бюджет, и оставляет эту строку и весь последующий исходный текст в виде единого узла простого текста с сохранением точных кодовых единиц UTF-16 и переводов строк `\n`/`\r\n`/`\r`. Копирование всегда сохраняет полный исходный текст и переводы строк. Контроллер элементов управления копированием `LumenShell` (`DocumentCode`) инкрементально отслеживает принадлежность узлов в `WeakMap` (несвязанные удаления из DOM не вызывают повторное сканирование блоков кода), скрывает кнопки копирования внутри областей `contenteditable="true"` и восстанавливает их по завершении режима редактирования, а также аккуратно обновляет цели копирования при замене или перемещении `<pre>` в `.lumen-doc`.

Блоки кода также поддерживают магические строковые комментарии (`parseCodeDirectives` в `@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (добавлено в diff), `[!code --]` (удалено в diff) и `[!code focus]` в комментариях `//`, `#` или `/* */`.

## Проверка выведенных типов {#inspect-inferred-types}

Блок кода `typescript twoslash` запрашивает анализ у реальной языковой службы TypeScript. Каретка указывает на символ в предыдущей строке:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Приведённая выше аннотация генерируется во время сборки этого сайта. Это не написанная вручную метка типа. Анализ использует стандартные библиотеки компилятора из пакета в автономном виртуальном файле; он не выполняет код и не импортирует зависимости рабочей области этого веб-сайта.

## Математические документы {#mathematical-documents}

Встроенные формулы, такие как $E = mc^2$, и выносные уравнения используют KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Клиентская точка входа этого сайта импортирует `@omnitron-dev/prism/components/research/styles.css`, поэтому Vite публикует общую таблицу стилей для математики и её шрифты вместе с другими локальными ресурсами. Внешний CDN шрифтов не требуется.

### Формальные математические окружения и умные перекрёстные ссылки {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` поддерживает десять типов формальных математических окружений (`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`, `proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) с атрибутами `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`, `axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`, `of`/`for` и `access`. `MathNumberingEngine`, `resolveProofLink`, `generateMathAnchor` и `QED_SYMBOL` управляют автоматической нумерацией и связыванием доказательств между документами.

Встроенные **умные перекрёстные ссылки** (`@<domain>:<target>`, например `@thm:spectral-decomp` или `@api:CorpusGraph#resolveAnchor`) разбираются функциями `parseSmartRef` и `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) и разрешаются по графу корпуса.

Для научной статьи укажите в `pdf.paperSections` нужные идентификаторы документов или пути к исходным файлам, а затем выполните:

```bash
lumen pdf --outDir papers
```

Команда записывает по одному PDF для каждого выбранного публичного документа с помощью автономного компилятора Typst (`compileTypst(ast, options)` из `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` настраивают `paperSize` (по умолчанию `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, пользовательские `fontData` (до `16` файлов / `32 MiB`), `timeoutMs` (по умолчанию `30_000`, максимум `120_000`) и `signal`. Встроенные автономные шрифты: `NewCM10-*`, `NewCMMath-Regular.otf` и `DejaVuSansMono.ttf`; жёсткие ограничения ограничивают исходный код Typst `2 MiB`, итоговый PDF — `64 MiB`, отдельные уравнения — `32 KiB`, а параллелизм — `4` воркерами. Выходной каталог обязателен; пустая публичная выборка или неизвестная запись в `pdf.paperSections` приводят к сбою ещё до компиляции. Идентификаторы документов определяют имена PDF-файлов в этом каталоге; абсолютные пути и обход каталогов отклоняются. Неподдерживаемые математические команды завершаются с явной ошибкой. HTML-макросы `katexMacros` не определяют PDF-макросы; блоки диаграмм сохраняют свой исходный код в PDF-выводе.

Используйте `lumen types --outDir generated`, чтобы экспортировать TypeScript-объединения идентификаторов публичных документов, маршрутов и идентификаторов математических объектов. Намеренно пустой корпус порождает объединения `never`. Обе команды экспорта отклоняют ошибки синтаксического анализа и полностью заменяют предыдущее поколение вывода через проверенный публикатор Lumen. При неудачной компиляции предыдущий результат сохраняется. Используйте для каждого экспорта отдельный каталог, не совпадающий с выходным каталогом статического сайта и не являющийся его предком или потомком.

Настроенный каталог исходников (`docs` по умолчанию) должен существовать. Он может быть пустым, включая сайт, у которого контент находится только в `pagesDir`; явно настроенный каталог страниц также должен существовать. Отсутствующий каталог считается ошибкой, а не пустым корпусом.

## Запуск изолированного примера {#run-an-isolated-example}

Этот фрагмент JavaScript выполняется внутри выделенного браузерного воркера со средой выполнения QuickJS без каких-либо полномочий. У него нет доступа к сети, DOM, файловой системе или учётным данным хоста. Редактирование фрагмента изменяет только этот локальный пример и не обращается ни к какому сервису Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Редактор выше запускается с литеральным значением `code` из этого виджета PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Запустите исходное выражение, чтобы получить `[2, 4, 6]`. Измените множитель и запустите его снова. Сбросить выражение можно перезагрузкой страницы. Тайм-аут или некорректное выражение отображаются в области результата; следующий запуск начинает выполнение заново.

Приложения, встраивающие собственный интерактивный песочный полигон, могут использовать `NetronPlayground` и `executeSandboxedCode` из `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`, `execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Чтение широкого контента {#reading-wide-content}

Блоки кода, таблицы, диаграммы и список символов API сохраняют собственную нативную прокрутку. Внутренние полосы прокрутки остаются тонкими и появляются при наведении курсора или фокусе с клавиатуры, не меняя вёрстку. Сенсорные устройства и режимы высокой контрастности сохраняют стандартную видимость полос прокрутки. Используйте клавишу Tab, чтобы перейти к блоку кода, таблице или диаграмме, а затем клавиши со стрелками для прокрутки; для деревьев файлов используются их штатные элементы раскрытия. Статический HTML остаётся работоспособным и без клиентского JavaScript.

В таблице Markdown строка из дефисов отделяет заголовки столбцов. Добавьте двоеточие в конце, чтобы выровнять числовой столбец по правому краю, или двоеточия с обеих сторон, чтобы выровнять его по центру. В этом руководстве уже применяется исправление рендерера Lumen, которое сохраняет выбранное выравнивание в HTML и PDF. Его Markdown-зеркало также сохраняет исходное выравнивание. Вы можете изучить таблицу в [списке пакетов](../reference/packages.md).

## Проверка результата {#verify-the-result}

Запускайте `lumen check` во время написания документации, а затем собирайте сайт и проверяйте итоговый вывод. То, что парсер принял виджет, ещё не доказывает, что его зарегистрированный компонент загрузился — обязательно проверьте его в предпросмотре продакшен-сборки. Протестируйте перемещение фокуса с клавиатуры, узкие области просмотра и обе цветовые темы.

## Программные точки входа AST и UI {#programmatic-ast-and-ui}

Пользовательские инструменты сборки, редакторы и интерактивные острова могут обращаться к базовому компилятору AST и примитивам UI напрямую, без вызова CLI в отдельном процессе:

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

`projectTextRange(input, leaf, rendered, space, range)` отображает полуоткрытые диапазоны UTF-16 с нулевой индексацией (`LumenTextRange`) в любом направлении (`'text'` → `'source'` или `'source'` → `'text'`), допуская только нормализацию окончаний строк CRLF/CR → LF и возвращая `{ kind: 'unavailable', reason }`, если позиции отсутствуют, текст был преобразован, границы некорректны или граница разрезает пару CRLF или суррогатную пару.

| Точка входа | Основные экспорты |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, а также проверки типов AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (удерживает выделение с клавиатуры и `aria-activedescendant` в пределах видимых строк при прокрутке), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Смотрите также {#see-also}

- [Архитектура и границы верификации](./architecture.md)
- [Рабочая демонстрация](./showcase.md)
- [Сценарии использования](./use-cases.md)
- [Сборка этого сайта](./this-site.md)
