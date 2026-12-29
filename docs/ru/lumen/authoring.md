---
id: "ru/lumen/authoring"
slug: "/ru/docs/lumen/authoring"
title: "Создание документов в Lumen"
description: "Создавайте страницы Lumen со ссылками, вкладками, исполняемыми примерами, математическими формулами и диаграммами."
locale: "ru"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Создание документов в Lumen {#authoring-with-lumen}

Сохраняйте полезность документа в виде статического HTML. Добавляйте остров там, где интерактивность помогает читателю изучить результат.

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

Ведущий слэш делает `slug` абсолютным маршрутом сайта. Относительный `slug` вычисляется от каталога документа. Файл `index.md` использует маршрут родительского каталога. Поле `id` задаёт имя документа в корпусе и боковой панели; оно не зависит от публичного маршрута.

Используйте явные идентификаторы заголовков, если на ссылку полагаются другие страницы или внешние читатели. Повторяющиеся автоматические заголовки получают уникальные числовые суффиксы. Дублирующиеся явные идентификаторы считаются ошибкой.

### Схема frontmatter и проекция доступа {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, с жёсткими ограничениями `MAX_DOCUMENT_BYTES` = `10 MiB` и `MAX_FRONTMATTER_BYTES` = `64 KiB`) проверяет поля `id`, `title`, `description`, `status`, `version`, `tags`, `relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access` (`'public' | 'internal' | 'confidential'`), `sidebar_position`, `sidebar_label`, `paper`, `authors`, `abstract`, `keywords`, `hide_table_of_contents`, `slug`, `custom_edit_url` и `locale`.

Проекция доступа использует `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`) и `defaultRoleGrants` (`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), завершаясь с отказом (`FRONTMATTER_INVALID_ACCESS`) при обнаружении неизвестных значений. Вы также можете ограничить отдельный заголовок или блок с помощью атрибута `access` / `data-access` — ограничение заголовка удаляет весь его раздел и вложенные подразделы до экспорта в HTML, индекс поиска или Markdown.

## Один источник — множество читателей {#one-source-multiple-readers}

Lumen поддерживает шесть встроенных типов примечаний (`ADMONITION_KINDS`: `note`, `tip`, `warning`, `danger`, `info`, `caution`) с синтаксисом `:::<kind>{title="..."}`:

:::note{title="Держите контракт на виду"}
Указывайте владение состоянием, предварительные условия, поведение при сбоях и очистку ресурсов рядом с примером. Поиск и экспорт для агентов видят то же самое публичное дерево документа.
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

Откройте **Diagram source** под рисунком, чтобы увидеть исходное описание Mermaid. Именно эти данные отрисовывает браузер.

Диаграммы Mermaid используют настоящий браузерный модуль отрисовки, включая раскладки ELK. Статический HTML сохраняет читаемый исходный код диаграммы. Клиент регистрирует `MermaidDiagram` и подключает библиотеку отрисовки при появлении острова в области видимости; при некорректных диаграммах отображается ошибка и сохраняется исходный код. Общая вспомогательная функция доступна из `@omnitron-dev/lumen-ast/diagrams`. Для отрисовки SVG требуется браузерный DOM; экспорт в PDF и Markdown сейчас сохраняет исходный код диаграммы. Заключайте подписи со знаками препинания в кавычки, например `A["Infrastructure (Docker / bare-metal)"]`. Экранированные коды Mermaid используют `#quot;` или `#40;` без HTML-префикса `&`. На узких экранах прокручивайте диаграмму по горизонтали или раскройте её исходный код.

## Деревья файлов {#file-trees}

Используйте встроенный блок дерева файлов для отображения структуры каталогов. Имена файлов оформляйте как встроенный код, а описания — как обычный Markdown. Начиная с Lumen 0.4.8, каталоги с дочерними элементами используют нативные элементы раскрытия, доступные с клавиатуры, и по умолчанию отображаются развёрнутыми.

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

Этот блок отрисовывается как статический HTML. Вложенные списки, имена файлов и пояснения остаются читаемыми в поиске, а также при экспорте в Markdown и PDF; файлы не маскируются под ссылки. Это директива сборки Lumen. Редактор Prism ResearchEditor сохраняет её как непрозрачный исходный текст; автономный компонент чтения ResearchDocument сообщает о неизвестной директиве вместо отрисовки дерева файлов.

## Выборочные React-острова {#selective-react-islands}

Виджет PDX объявляет литеральные пропсы. Клиентская точка входа сайта регистрирует его React-компонент в `LumenShell`; общая среда выполнения портала активирует его по указанному триггеру.

```jsx
<ApiExplorer hydrate="load" />
```

[Обозреватель API](../reference/api-index.mdx) этого сайта представляет собой работающий остров на основе сгенерированного перечня публичных экспортов. Остальная часть документа остаётся отрисованной на сервере и читаемой без JavaScript.

Поддерживаемые триггеры активации: `load`, `idle`, `visible`, `interaction` и пользовательские триггеры DOM-событий (`on<event>`, например `onopen-inspector`, на базе `setupEventTrigger`).
Пропсы передаются через строгую JSON-границу, общую для SSR и браузера, через `@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, максимум `64` уровня вложенности). Неподдерживаемые значения, циклические ссылки и слишком большие пропсы приводят к явной ошибке и не преобразуются молча в другие значения. Произвольные выражения в документе не являются кодом приложения. Импортируйте и регистрируйте компоненты приложения в доверенной клиентской точке входа.

## Исходный код компонентов {#component-source}

Используйте `ComponentExample` из `@omnitron-dev/lumen-ui/blocks`, чтобы разместить доверенное React-превью рядом с тем самым модулем, который его реализует:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Требования к версии"}
`ComponentExample`, его нативный раскрывающийся блок Source и кнопка Reset доступны начиная с Lumen 0.4.8. Изоляция ошибок превью, прогрессивная подсветка синтаксиса и точка входа `@omnitron-dev/lumen-ast/highlight` требуют Lumen 0.4.9 или новее.
:::

Блок Source использует нативный элемент раскрытия и остаётся читаемым ещё до гидратации. Кнопка Reset перемонтирует превью, сохраняя исходный код открытым; ошибка клиентского рендеринга остаётся внутри области превью, поэтому Source и Reset продолжают работать. Элемент копирования сохраняет исходный текст, комментарии и переносы строк. [Каталог Prism](../frontend/prism/components.md) использует ту же самую обёртку.

`CodeBlock` добавляет светлую и тёмную подсветку синтаксиса, когда его исходный код становится видимым. Он использует безопасную для браузера точку входа `@omnitron-dev/lumen-ast/highlight`, которая экспортирует `highlightCode(code, language?, { signal? })` и литеральные типы токенов, а также скачивает запрошенную грамматику языка по требованию. Передача `AbortSignal` позволяет разделять загрузку грамматики между вызывающими сторонами и пропускать токенизацию, если переход по страницам или изменение пропсов отменяют актуальность блока (`CodeBlock` передаёт сигнал, привязанный к эффекту, автоматически). Компилятор TypeScript и Twoslash не попадают в клиентский бандл. Неизвестные языки остаются обычным текстом; при сбое загрузки грамматики рядом с полным исходным кодом отображается соответствующий статус.

Начиная с версии 0.4.12 цвета синтаксиса не зависят от нагрузки на машину. Токенизация использует детерминированный бюджет входных данных: до 2 500 строк (первые 400 для более крупных блоков), до 2 048 символов на строку и до 131 072 символов суммарно. Она останавливается перед первой строкой, превышающей бюджет, и оставляет эту строку вместе со всем последующим исходным кодом в виде единого текстового узла, сохраняя точные кодовые единицы UTF-16 и окончания строк `\n`/`\r\n`/`\r`. При копировании всегда сохраняется весь исходный текст и окончания строк. Контроллер кнопок копирования в `LumenShell` (`DocumentCode`) инкрементально отслеживает принадлежность узлов в `WeakMap` (удаление несвязанных элементов DOM не вызывает повторное сканирование блоков кода), скрывает кнопки копирования внутри областей `contenteditable="true"` и восстанавливает их после выхода из режима редактирования, а также корректно обновляет цели копирования при замене `<pre>` или перемещении в `.lumen-doc`.

Блоки кода также поддерживают специальные строковые комментарии (`parseCodeDirectives` в `@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (добавлено в diff), `[!code --]` (удалено в diff) и `[!code focus]` в комментариях `//`, `#` или `/* */`.

## Просмотр выведенных типов {#inspect-inferred-types}

Блок кода `typescript twoslash` запрашивает анализ у настоящего языкового сервиса TypeScript. Каретка указывает на символ в предыдущей строке:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Аннотация выше генерируется во время сборки этого сайта. Это не написанная вручную метка типа. Для анализа используются встроенные стандартные библиотеки компилятора в изолированном виртуальном файле; код при этом не выполняется, а зависимости рабочего пространства этого сайта не импортируются.

## Математические документы {#mathematical-documents}

Встроенные математические выражения, такие как $E = mc^2$, и вынесенные формулы используют KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Клиентская точка входа этого сайта импортирует `@omnitron-dev/prism/components/research/styles.css`, поэтому Vite публикует общую таблицу стилей для математики и её шрифты вместе с остальными локальными ресурсами. Сторонний CDN для шрифтов не требуется.

### Формальные математические окружения и умные перекрёстные ссылки {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` поддерживает десять формальных типов математических окружений (`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`, `proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) с атрибутами `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`, `axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`, `of`/`for` и `access`. Автоматическая нумерация и связывание доказательств между документами обеспечиваются с помощью `MathNumberingEngine`, `resolveProofLink`, `generateMathAnchor` и `QED_SYMBOL`.

Встроенные **умные перекрёстные ссылки** (`@<domain>:<target>`, например `@thm:spectral-decomp` или `@api:CorpusGraph#resolveAnchor`) разбираются с помощью `parseSmartRef` и `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) и разрешаются по графу корпуса.

Чтобы собрать научную статью, задайте в `pdf.paperSections` нужные идентификаторы документов или пути к исходным файлам, затем выполните:

```bash
lumen pdf --outDir papers
```

Команда создаёт по одному PDF-файлу для каждого выбранного публичного документа с помощью офлайн-компилятора Typst (`compileTypst(ast, options)` из `@omnitron-dev/lumen-ast/typst`). Параметры `PdfOptions` / `TypstOptions` настраивают `paperSize` (по умолчанию `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, пользовательские данные шрифтов `fontData` (до `16` файлов / `32 MiB`), `timeoutMs` (по умолчанию `30_000`, максимум `120_000`) и `signal`. В комплект офлайн-шрифтов входят `NewCM10-*`, `NewCMMath-Regular.otf` и `DejaVuSansMono.ttf`; жёсткие ограничения устанавливают предел в `2 MiB` для исходного кода Typst, `64 MiB` для итогового PDF, `32 KiB` для отдельных формул и параллелизм в `4` воркера. Выходной каталог обязателен; пустая публичная выборка или неизвестная запись в `pdf.paperSections` вызывают ошибку ещё до компиляции. Идентификаторы документов определяют имена PDF-файлов в этом каталоге; абсолютные пути и обход каталогов отклоняются. Неподдерживаемые математические команды вызывают явную ошибку. HTML-макросы `katexMacros` не определяют макросы для PDF; блоки диаграмм в PDF сохраняют свой исходный код.

Используйте `lumen types --outDir generated` для экспорта TypeScript-объединений идентификаторов публичных документов, маршрутов и идентификаторов математических объектов. Намеренно пустой корпус порождает объединения типа `never`. Обе команды экспорта отклоняют ошибки разбора и полностью заменяют предыдущую генерацию через верифицированный публикатор Lumen. При неудачной компиляции предыдущий вывод сохраняется. Используйте отдельный каталог для каждого экспорта, не пересекающийся с выходным каталогом статического сайта, а также с его родительскими или дочерними каталогами.

Настроенный исходный каталог (по умолчанию `docs`) должен существовать. Он может быть пустым — в том числе для сайта, контент которого находится только в `pagesDir`; явно заданный каталог страниц также должен существовать. Отсутствующий каталог считается ошибкой, а не пустым корпусом.

## Запуск изолированного примера {#run-an-isolated-example}

Этот фрагмент JavaScript выполняется внутри выделенного браузерного воркера в среде выполнения QuickJS без каких-либо полномочий. У него нет доступа к сети, DOM, файловой системе или учётным данным хоста. Редактирование фрагмента изменяет только этот локальный пример и не обращается к сервисам Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Редактор выше запускается с литеральным значением `code` из этого виджета PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Запустите исходное выражение, чтобы получить `[2, 4, 6]`. Измените множитель и запустите его снова. Сбросить выражение можно, перезагрузив страницу. Таймаут или некорректное выражение отображаются в области результата; следующий запуск начинает выполнение заново.

Приложения, встраивающие собственную интерактивную песочницу, могут использовать `NetronPlayground` и `executeSandboxedCode` из `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`, `execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Чтение широкого содержимого {#reading-wide-content}

Код, таблицы, диаграммы и список символов API сохраняют собственную нативную прокрутку. Внутренние полосы прокрутки остаются тонкими и появляются при наведении курсора или фокусе с клавиатуры, не меняя макет. Сенсорные устройства и режим высокой контрастности сохраняют стандартную видимость полос прокрутки. Используйте Tab для перехода к блоку кода, таблице или диаграмме, а затем клавиши со стрелками для прокрутки; деревья файлов используют свои существующие элементы раскрытия. Статический HTML остаётся работоспособным без клиентского JavaScript.

В таблице Markdown строка из дефисов отделяет заголовки столбцов. Добавьте двоеточие в конце, чтобы выровнять числовой столбец по правому краю, или двоеточия с обеих сторон, чтобы отцентрировать его. В этом руководстве применено исправление рендерера Lumen, которое сохраняет выбранное выравнивание в HTML и PDF. Его Markdown-копия сохраняет исходное выравнивание. Вы можете изучить таблицу в [списке пакетов](../reference/packages.md).

## Проверка результата {#verify-the-result}

Запускайте `lumen check` во время написания документации, затем собирайте проект и проверяйте фактический результат. То, что парсер принял виджет, ещё не гарантирует, что его зарегистрированный компонент загрузился; проверьте его работу в предпросмотре продакшен-сборки. Протестируйте навигацию с клавиатуры, узкие экраны и обе цветовые темы.

## Программные точки входа AST и UI {#programmatic-ast-and-ui}

Пользовательские инструменты сборки, редакторы и интерактивные острова могут напрямую использовать базовый компилятор AST и примитивы UI без вызова CLI в дочернем процессе:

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

`projectTextRange(input, leaf, rendered, space, range)` отображает полуоткрытые диапазоны UTF-16 с индексацией с нуля (`LumenTextRange`) в любом направлении (`'text'` → `'source'` или `'source'` → `'text'`), допуская только нормализацию окончаний строк CRLF/CR → LF и возвращая `{ kind: 'unavailable', reason }`, если отсутствуют позиции, текст был преобразован, границы некорректны или граница разрезает пару CRLF или суррогатную пару.

| Точка входа | Основные экспорты |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Смотрите также {#see-also}

- [Архитектура и границы верификации](./architecture.md)
- [Рабочая демонстрация](./showcase.md)
- [Сценарии использования](./use-cases.md)
- [Сборка этого сайта](./this-site.md)
