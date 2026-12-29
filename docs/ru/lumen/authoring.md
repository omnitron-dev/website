---
id: "ru/lumen/authoring"
slug: "/ru/docs/lumen/authoring"
title: "Создание документов в Lumen"
description: "Напишите страницу Lumen со ссылками, вкладками, исполняемыми примерами, математическими формулами и диаграммами."
locale: "ru"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# Создание документов в Lumen {#authoring-with-lumen}

Делайте документ полезным уже в виде статического HTML. Добавляйте интерактивные острова там, где взаимодействие помогает читателю изучить результат.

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

Начальная косая черта делает `slug` абсолютным маршрутом сайта. Относительный `slug` разрешается от каталога документа. Файл `index.md` использует маршрут своего родительского каталога. Поле `id` задаёт имя документа в корпусе и боковой панели; оно не зависит от публичного маршрута.

Используйте явные идентификаторы заголовков, если на ссылку опираются другие страницы или внешние читатели. Повторяющиеся автоматические заголовки получают уникальные числовые суффиксы. Дублирующиеся явные идентификаторы считаются ошибкой.

### Схема frontmatter и проекция доступа {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, с жёсткими ограничениями
`MAX_DOCUMENT_BYTES` = `10 MiB` и `MAX_FRONTMATTER_BYTES` = `64 KiB`)
проверяет поля `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` и `custom_edit_url` (с `.passthrough()`,
через который дополнительные ключи, такие как `locale`, передаются загрузчику корпуса).

Проекция доступа использует `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) и `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), завершаясь с ошибкой
`FRONTMATTER_INVALID_ACCESS` при неизвестных значениях (принцип fail-closed). Вы также можете ограничить
доступ к отдельному заголовку или блоку с помощью атрибута `access` / `data-access` —
ограничение доступа к заголовку удаляет весь его раздел и вложенные подразделы до
экспорта в HTML, поисковый индекс или Markdown.

## Один исходник — множество читателей {#one-source-multiple-readers}

Lumen поддерживает шесть встроенных типов пояснений (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) с использованием синтаксиса `:::<kind>{title="..."}`:

:::note{title="Сохраняйте контракт на виду"}
Размещайте сведения о владении состоянием, предварительных условиях, поведении при сбоях и очистке ресурсов рядом с примером. Поиск и экспорты для агентов видят то же самое публичное дерево документа.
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

Откройте **Diagram source** под рисунком, чтобы увидеть его исходный код Mermaid. Это тот же самый исходник, который отрисовывает браузер.

Диаграммы Mermaid используют настоящий браузерный модуль отрисовки, включая раскладки ELK. Статический
HTML сохраняет читаемый исходник диаграммы. Клиент регистрирует `MermaidDiagram` и
инициализирует библиотеку рендеринга при попадании острова в область видимости; при некорректной диаграмме отображается ошибка,
а её исходный код сохраняется. Общий вспомогательный модуль доступен из
`@omnitron-dev/lumen-ast/diagrams`. Для отрисовки SVG ему требуется браузерный DOM;
экспорты в PDF и Markdown в настоящее время сохраняют исходник диаграммы. Заключайте подписи со знаками препинания в кавычки, например `A["Infrastructure (Docker / bare-metal)"]`. В экранированных последовательностях Mermaid используются коды `#quot;` или `#40;` без HTML-префикса `&`. На узких экранах прокручивайте диаграмму по горизонтали или раскрывайте её исходный код.

## Деревья файлов {#file-trees}

Используйте встроенный блок дерева файлов для отображения структуры каталогов. Имена файлов
оформляйте как встроенный код, а описания — обычным текстом Markdown. Начиная с Lumen 0.4.8 каталоги с
дочерними элементами используют нативные элементы раскрытия, доступные с клавиатуры, и по умолчанию развёрнуты.

:::filetree{title="my-service/"}
- `src/` — исходный код сервиса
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

Этот блок отрисовывается как статический HTML. Вложенные списки, имена файлов и пояснения остаются
читаемыми при поиске и экспорте в Markdown и PDF; файлы не маскируются под ссылки.
Это директива сборки Lumen. Редактор Prism ResearchEditor сохраняет её как непрозрачный
исходный фрагмент; автономный просмотрщик ResearchDocument сообщает о неизвестной директиве
вместо отрисовки дерева файлов.

## Выборочные React-острова {#selective-react-islands}

Виджет PDX объявляет литеральные пропсы. Клиентская точка входа сайта регистрирует его React-компонент в `LumenShell`; общая среда выполнения порталов активирует его по объявленному триггеру.

```jsx
<ApiExplorer hydrate="load" />
```

[Обозреватель API](../reference/api-index.mdx) на этом сайте представляет собой работающий остров на основе сгенерированного реестра публичных экспортов. Остальная часть документа остаётся серверно отрисованной и читаемой без JavaScript.

Поддерживаются следующие триггеры активации: `load`, `idle`, `visible`, `interaction`, а также
пользовательские триггеры DOM-событий (`on<event>`, например `onopen-inspector`, на базе
`setupEventTrigger`).
Пропсы пересекают строгую JSON-границу, общую для SSR и браузера через
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, максимум
`64` уровня вложенности). Неподдерживаемые значения, циклические ссылки и пропсы, превышающие лимит размера,
вызывают явную ошибку, а не преобразуются молча в другие значения. Произвольные выражения в документе не являются кодом приложения. Импортируйте и регистрируйте компоненты приложения в доверенной клиентской точке входа.

## Исходный код компонентов {#component-source}

Используйте `ComponentExample` из `@omnitron-dev/lumen-ui/blocks`, чтобы размещать доверенный предпросмотр React-компонента рядом с точным модулем, который его реализует:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Требования к версиям"}
`ComponentExample`, его нативная панель раскрытия Source и элемент управления Reset доступны начиная с Lumen 0.4.8. Изоляция ошибок предпросмотра, прогрессивная подсветка синтаксиса и точка входа `@omnitron-dev/lumen-ast/highlight` требуют Lumen 0.4.9 или новее.
:::

Панель Source использует нативный элемент раскрытия и остаётся читаемой до гидратации. Reset повторно монтирует предпросмотр, оставляя исходный код открытым; ошибка рендеринга на клиенте остаётся внутри области предпросмотра, поэтому Source и Reset продолжают работать. Элемент управления копированием сохраняет исходный текст, комментарии и переводы строк. В [каталоге Prism](../frontend/prism/components.md) используется та же самая рамка.

`CodeBlock` добавляет светлую и тёмную цветовые темы подсветки синтаксиса, когда его исходный код становится видимым. Он использует безопасную для браузера точку входа `@omnitron-dev/lumen-ast/highlight`, которая экспортирует `highlightCode(code, language?, { signal? })` и литеральные типы токенов и загружает грамматику запрошенного языка по требованию. Передача `AbortSignal` позволяет разделять загрузку грамматики между вызывающими сторонами и пропускать токенизацию, если навигация или изменение пропсов сделали блок неактуальным (`CodeBlock` автоматически передаёт сигнал, привязанный к эффекту). Компилятор TypeScript и Twoslash остаются за пределами клиентского бандла. Неизвестные языки оставляются обычным текстом; при сбое загрузки грамматики рядом с полным исходным кодом показывается статус.

Начиная с версии 0.4.12 цвета подсветки не зависят от нагрузки на машину. Токенизация использует детерминированный бюджет входных данных: до 2 500 строк (первые 400 для крупных блоков), 2 048 символов на строку и 131 072 символа суммарно. Она останавливается перед первой строкой, превышающей бюджет, и оставляет эту строку и весь последующий код в виде единого узла обычного текста с точным сохранением кодовых единиц UTF-16 и окончаний строк `\n`/`\r\n`/`\r`. Копирование всегда сохраняет полный исходный текст и окончания строк. Контроллер копирования в `LumenShell` (`DocumentCode`) инкрементально отслеживает владение хост-элементами в `WeakMap` (не связанные с ним удаления из DOM не вызывают повторного сканирования блоков кода), скрывает кнопки копирования внутри областей `contenteditable="true"` и восстанавливает их после выхода из режима редактирования, а также корректно обновляет цели копирования при замене или перемещении `<pre>` внутрь `.lumen-doc`.

Блоки кода также поддерживают специальные строковые комментарии (`parseCodeDirectives` в
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (добавлено в diff),
`[!code --]` (удалено в diff) и `[!code focus]` в комментариях `//`, `#` или `/* */`.

## Проверка выведенных типов {#inspect-inferred-types}

Ограждённый блок `typescript twoslash` запрашивает анализ у реальной языковой службы TypeScript. Указатель каретки направлен на символ в предыдущей строке:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Приведённая выше аннотация сгенерирована во время сборки этого сайта. Это не рукописная метка типа. Анализ использует встроенные стандартные библиотеки компилятора в автономном виртуальном файле; он не выполняет код и не импортирует зависимости рабочего пространства этого веб-сайта.

## Математические документы {#mathematical-documents}

Встроенные формулы, такие как $E = mc^2$, и выключные уравнения используют KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Клиентская точка входа этого сайта импортирует `@omnitron-dev/prism/components/research/styles.css`, поэтому Vite публикует общую таблицу стилей для математики и шрифты к ней вместе с остальными локальными ресурсами. Внешний CDN для шрифтов не требуется.

### Формальные математические окружения и умные перекрёстные ссылки {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` поддерживает десять типов формальных математических окружений
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) с
атрибутами `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` и `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` и `QED_SYMBOL` управляют автоматической нумерацией и связыванием
доказательств между документами.

Встроенные **умные перекрёстные ссылки** (`@<domain>:<target>`, например
`@thm:spectral-decomp` или `@api:CorpusGraph#resolveAnchor`) разбираются функциями
`parseSmartRef` и `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) и разрешаются
относительно графа корпуса.

Для научной статьи задайте в `pdf.paperSections` нужные идентификаторы документов или пути к исходным файлам, затем выполните:

```bash
lumen pdf --outDir papers
```

Команда записывает по одному PDF-файлу для каждого выбранного публичного документа с помощью автономного компилятора Typst (`compileTypst(ast, options)` из `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` настраивают `paperSize` (по умолчанию `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, пользовательские данные шрифтов `fontData` (до `16` файлов / `32 MiB`), `timeoutMs` (по умолчанию `30_000`, максимум `120_000`) и `signal`. Встроенные автономные шрифты: `NewCM10-*`, `NewCMMath-Regular.otf` и `DejaVuSansMono.ttf`; жёсткие ограничения устанавливают предел для исходного кода Typst в `2 MiB`, для сгенерированного PDF — в `64 MiB`, для отдельных уравнений — в `32 KiB` и для параллелизма — в `4` воркера. Выходной каталог обязателен; пустая публичная выборка или неизвестная запись в `pdf.paperSections` приводят к сбою до начала компиляции. Идентификаторы документов определяют имена PDF-файлов внутри этого каталога; абсолютные пути и выход за пределы каталога отклоняются. Неподдерживаемые математические команды вызывают явную ошибку. Параметры `katexMacros` для HTML не определяют макросы PDF; блоки диаграмм в выводе PDF сохраняют свой исходный код.

Используйте `lumen types --outDir generated`, чтобы экспортировать TypeScript-объединения публичных идентификаторов документов, маршрутов и идентификаторов математических объектов. Намеренно пустой корпус порождает объединения типов `never`. Обе команды экспорта отклоняют ошибки разбора и полностью заменяют предыдущее поколение файлов через верифицированный публикатор Lumen. При неудачной компиляции предыдущий вывод сохраняется. Используйте отдельный каталог для каждого экспорта, изолированный от выходного каталога статического сайта, его предков и потомков.

Настроенный каталог исходников (`docs` по умолчанию) должен существовать. Он может быть пустым, в том числе для сайта, весь контент которого находится в `pagesDir`; явно заданный каталог страниц тоже должен существовать. Отсутствующий каталог считается ошибкой, а не пустым корпусом.

## Запуск изолированного примера {#run-an-isolated-example}

Этот фрагмент JavaScript выполняется внутри выделенного браузерного воркера со средой выполнения
QuickJS без каких-либо полномочий. У него нет доступа к сети, DOM, файловой системе или учётным данным хоста. Редактирование
фрагмента изменяет только этот локальный пример и не обращается к сервису Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Редактор выше запускается с литеральным значением `code` из этого виджета PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Запустите исходное выражение, чтобы получить `[2, 4, 6]`. Измените множитель и запустите его снова. Сбросить выражение можно перезагрузив страницу. Таймаут или некорректное выражение отображаются в области результата; последующий запуск начинает новое выполнение.

Приложения, встраивающие собственный интерактивный редактор-песочницу, могут использовать `NetronPlayground`
и `executeSandboxedCode` из `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Чтение широкого содержимого {#reading-wide-content}

Блоки кода, таблицы, диаграммы и список символов API сохраняют собственную
нативную прокрутку. Внутренние полосы прокрутки остаются тонкими и появляются
при наведении курсора или фокусе клавиатуры, не изменяя раскладку страницы.
В сенсорном режиме и режиме высокой контрастности сохраняется их стандартное
отображение. Нажмите Tab, чтобы перейти к блоку кода, таблице или диаграмме,
а затем используйте клавиши со стрелками для прокрутки; для деревьев файлов
применяются их встроенные элементы раскрытия. Статический HTML остаётся
работоспособным и без клиентского JavaScript.

В таблице Markdown строка из дефисов отделяет заголовки столбцов. Добавьте двоеточие в конце, чтобы выровнять числовой столбец по правому краю, или с обеих сторон для выравнивания по центру. В этом руководстве уже используется исправление рендерера Lumen, которое сохраняет такое выравнивание в HTML и PDF. В Markdown-зеркале исходное выравнивание также сохраняется. Пример таблицы можно посмотреть в [списке пакетов](../reference/packages.md).

## Проверка результата {#verify-the-result}

Во время написания документации запускайте `lumen check`, а затем выполняйте сборку и проверяйте итоговый результат. То, что парсер принял виджет, ещё не гарантирует, что зарегистрированный компонент действительно загрузился: обязательно проверьте его в предпросмотре продакшн-сборки. Протестируйте навигацию с клавиатуры, узкие экраны и обе цветовые темы.

## Программные точки входа AST и UI {#programmatic-ast-and-ui}

Пользовательские инструменты сборки, редакторы и интерактивные острова могут
напрямую использовать базовый компилятор AST и примитивы UI без вызова CLI
через оболочку:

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

Функция `projectTextRange(input, leaf, rendered, space, range)` отображает
полуоткрытые диапазоны UTF-16 с индексацией с нуля (`LumenTextRange`) в любом
направлении (`'text'` → `'source'` или `'source'` → `'text'`), допуская только
нормализацию переводов строк CRLF/CR → LF и возвращая
`{ kind: 'unavailable', reason }` в тех случаях, когда позиции отсутствуют,
текст был преобразован, границы некорректны или граница разрезает пару CRLF
либо суррогатную пару.

| Точка входа | Основные экспорты |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter` и предикаты типов AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Смотрите также {#see-also}

- [Архитектура и границы верификации](./architecture.md)
- [Рабочая демонстрация](./showcase.md)
- [Сценарии использования](./use-cases.md)
- [Сборка этого сайта](./this-site.md)
