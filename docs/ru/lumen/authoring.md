---
id: "ru/lumen/authoring"
slug: "/ru/docs/lumen/authoring"
title: "Создание документации в Lumen"
description: "Создавайте страницы Lumen со ссылками, вкладками, запускаемыми примерами, математическими формулами и диаграммами."
locale: "ru"
canonicalId: "lumen/authoring"
canonicalSha256: "a65c2904cca05484"
---

# Создание документации в Lumen {#authoring-with-lumen}

Сохраняйте документ полезным в виде статического HTML. Добавляйте островки там, где интерактивность помогает читателю изучить результат.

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

Ведущий слэш делает `slug` абсолютным маршрутом сайта. Относительный `slug` разрешается от каталога документа. Файл `index.md` использует родительский маршрут. Поле `id` задаёт имя документа в корпусе и боковой панели; оно не зависит от публичного маршрута.

Используйте явные идентификаторы заголовков, если на ссылку опираются другие страницы или внешние читатели. Повторяющиеся автоматические заголовки получают уникальные числовые суффиксы. Дублирующиеся явные идентификаторы считаются ошибкой.

### Схема frontmatter и проекция доступа {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, с жёсткими ограничениями
`MAX_DOCUMENT_BYTES` = `10 MiB` и `MAX_FRONTMATTER_BYTES` = `64 KiB`)
проверяет `id`, `title`, `titleTemplate` (`false`, чтобы отключить для страницы
шаблон `titleTemplate` сайта), `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` и `custom_edit_url` (с `.passthrough()`,
через который дополнительные ключи, такие как `locale`, передаются загрузчику корпуса).
`toHtmlSsr` и `toHtmlTree` добавляют `data-status` / `properties.dataStatus` к
`<article class="lumen-doc">` **только** тогда, когда в frontmatter объявлено
непустое значение `status` (в противном случае атрибут опускается; объявите `status: draft` и
используйте селектор `article[data-status="draft"]` для стилизации черновиков). Если на странице не указан
`title` в frontmatter, Lumen выводит её публичный заголовок из первого **видимого**
заголовка после проекции доступа (при отсутствии такого заголовка используется ID документа, чтобы заголовки с ограниченным доступом никогда не просочились наружу).

Проекция доступа использует `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) и `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), безопасно завершаясь с ошибкой
`FRONTMATTER_INVALID_ACCESS` при нераспознанных значениях (принцип fail-closed). Вы также можете ограничить доступ
к отдельному заголовку или блоку с помощью атрибута `access` / `data-access` —
ограничение доступа к заголовку удаляет весь его раздел и вложенные подразделы до
экспорта в HTML, поисковый индекс или Markdown.

## Один источник — разные читатели {#one-source-multiple-readers}

Lumen поддерживает шесть встроенных типов уведомлений (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) с синтаксисом `:::<kind>{title="..."}`:

:::note{title="Держите контракт на виду"}
Указывайте владельца состояния, предварительные требования, поведение при сбоях и очистку рядом с примером. Поиск и экспорты для агентов видят одно и то же публичное дерево документа.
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

Откройте **Diagram source** (исходный код диаграммы) под рисунком, чтобы увидеть входной код Mermaid. Именно его отрисовывает браузер.

Диаграммы Mermaid используют настоящий браузерный механизм отрисовки, включая раскладки ELK. Статический
HTML сохраняет читаемый исходный код диаграммы. Клиент регистрирует `MermaidDiagram` и
инициализирует рендерер при попадании островка в область видимости; некорректные диаграммы отображают ошибку
и сохраняют свой исходный код. Общая вспомогательная функция доступна из
`@omnitron-dev/lumen-ast/diagrams`. Для рендеринга SVG ей требуется DOM браузера;
экспорт в PDF и Markdown сейчас сохраняет исходный код диаграммы. Заключайте подписи со знаками препинания в кавычки, например `A["Infrastructure (Docker / bare-metal)"]`. Escape-коды Mermaid используют `#quot;` или `#40;` без HTML-префикса `&`. На узких экранах прокручивайте диаграмму по горизонтали или разверните её исходный код.

## Деревья файлов {#file-trees}

Используйте встроенный блок дерева файлов для отображения структуры каталогов. Имена файлов оформляйте как встроенный
код, а описания — как обычный Markdown. Начиная с Lumen 0.4.8, папки с
дочерними элементами используют нативные элементы раскрытия, доступные с клавиатуры, и по умолчанию развёрнуты.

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

Блок отрисовывается как статический HTML. Вложенные списки, имена файлов и пояснения остаются
читаемыми в поиске, а также при экспорте в Markdown и PDF; файлы не имитируют ссылки.
Это директива сборки Lumen. Prism ResearchEditor сохраняет её как непрозрачный
исходный текст; автономный компонент чтения ResearchDocument сообщает о неизвестной директиве
вместо отрисовки дерева файлов.

## Выборочные React-островки {#selective-react-islands}

Виджет PDX объявляет литеральные пропсы. Клиентская точка входа сайта регистрирует его React-компонент в `LumenShell`; общая среда выполнения портала активирует его по объявленному триггеру.

```jsx
<ApiExplorer hydrate="load" />
```

[Обозреватель API](../reference/api-index.mdx) этого сайта — рабочий островок, опирающийся на сгенерированный перечень публичных экспортов. Остальная часть документа рендерится на сервере и остаётся читаемой без JavaScript.

Поддерживаются триггеры активации `load`, `idle`, `visible`, `interaction`, а также
пользовательские триггеры DOM-событий (`on<event>`, например `onopen-inspector`, на базе
`setupEventTrigger`).
Пропсы пересекают строгую границу JSON, общую для SSR и браузера, через
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, максимум
`64` уровня вложенности). Неподдерживаемые значения, циклы и слишком большие пропсы
явно завершаются ошибкой, а не преобразуются незаметно в другие значения. Произвольные выражения в документе не являются кодом приложения. Импортируйте и регистрируйте компоненты приложения в доверенной клиентской точке входа.

## Исходный код компонента {#component-source}

Используйте `ComponentExample` из `@omnitron-dev/lumen-ui/blocks`, чтобы разместить доверенный предпросмотр React рядом с самим модулем, который его реализует:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Требования к версии"}
`ComponentExample`, его нативный раскрывающийся блок исходного кода и кнопка сброса доступны начиная с Lumen 0.4.8. Изоляция ошибок предпросмотра, прогрессивная подсветка синтаксиса и точка входа `@omnitron-dev/lumen-ast/highlight` требуют Lumen 0.4.9 или новее.
:::

Блок исходного кода использует нативный элемент раскрытия и остаётся читаемым до гидратации. Кнопка сброса перемонтирует предпросмотр, оставляя исходный код открытым; ошибка клиентского рендеринга изолируется внутри предпросмотра, благодаря чему кнопки просмотра исходного кода и сброса остаются доступными. Элемент копирования сохраняет исходный текст, комментарии и переводы строк. [Каталог Prism](../frontend/prism/components.md) использует ту же обёртку.

`CodeBlock` добавляет светлую и тёмную подсветку синтаксиса, когда его исходный код становится видимым. Он использует безопасную для браузера точку входа `@omnitron-dev/lumen-ast/highlight`, которая экспортирует `highlightCode(code, language?, { signal? })` и литеральные типы токенов, а также скачивает грамматику запрошенного языка по требованию. Передача `AbortSignal` позволяет разделять скачивание грамматики между вызывающими сторонами и пропускать токенизацию, если переход или изменение пропсов отменяют актуальность блока (`CodeBlock` передаёт сигнал с областью жизни эффекта автоматически). Компилятор TypeScript и Twoslash остаются за пределами клиентского бандла. Неизвестные языки остаются обычным текстом; при сбое скачивания грамматики рядом с полным исходным кодом отображается статус.

Начиная с версии 0.4.12 цвета синтаксиса не зависят от нагрузки на машину. Токенизация использует детерминированный бюджет входных данных: до 2 500 строк (первые 400 для более крупных блоков), 2 048 символов на строку и 131 072 символа суммарно. Она останавливается перед первой строкой, превышающей бюджет, и оставляет эту строку вместе со всем последующим исходным кодом в виде единого узла обычного текста с точным сохранением кодовых единиц UTF-16 и окончаний строк `\n`/`\r\n`/`\r`. Копирование всегда сохраняет полный исходный текст и окончания строк. Контроллер элементов копирования в `LumenShell` (`DocumentCode`) инкрементально отслеживает принадлежность хосту в `WeakMap` (несвязанные удаления из DOM не вызывают повторное сканирование блоков кода), скрывает элементы копирования внутри областей `contenteditable="true"` и восстанавливает их по завершении режима редактирования, а также корректно обновляет цели копирования при замене `<pre>` или его перемещении внутрь `.lumen-doc`.

Блоки кода также поддерживают специальные построчные комментарии (`parseCodeDirectives` в
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (добавлено в diff),
`[!code --]` (удалено в diff) и `[!code focus]` в комментариях `//`, `#` или `/* */`.

## Проверка выведенных типов {#inspect-inferred-types}

Блок `typescript twoslash` запрашивает анализ у настоящего языкового сервиса TypeScript. Каретка указывает на символ в предыдущей строке:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Аннотация выше сгенерирована во время сборки этого сайта. Это не рукописная метка типа. Анализ использует стандартные библиотеки из комплекта компилятора в изолированном виртуальном файле; он не выполняет код и не импортирует зависимости рабочего пространства этого сайта.

## Математические документы {#mathematical-documents}

Строчные математические выражения, такие как $E = mc^2$, и выключные формулы используют KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Клиентская точка входа этого сайта импортирует `@omnitron-dev/prism/components/research/styles.css`, поэтому Vite публикует общую таблицу стилей для математики и её шрифты вместе с остальными локальными ресурсами. Сторонний CDN для шрифтов не требуется.

### Формальные математические окружения и умные перекрёстные ссылки {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` поддерживает десять типов формальных математических окружений
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) с
атрибутами `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` и `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` и `QED_SYMBOL` обеспечивают автоматическую нумерацию и связывание
доказательств между документами.

Строчные **умные перекрёстные ссылки** (`@<domain>:<target>`, например
`@thm:spectral-decomp` или `@api:CorpusGraph#resolveAnchor`) разбираются функциями
`parseSmartRef` и `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) и разрешаются
по графу корпуса.

Чтобы собрать статью, задайте в `pdf.paperSections` нужные идентификаторы документов или пути к исходным файлам, а затем выполните:

```bash
lumen pdf --outDir papers
```

Команда записывает по одному PDF-файлу для каждого выбранного публичного документа с помощью автономного компилятора Typst (`compileTypst(ast, options)` из `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` настраивают `paperSize` (по умолчанию `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, пользовательские `fontData` (до `16` файлов / `32 MiB`), `timeoutMs` (по умолчанию `30_000`, максимум `120_000`) и `signal`. Встроенные автономные шрифты — `NewCM10-*`, `NewCMMath-Regular.otf` и `DejaVuSansMono.ttf`; жёсткие лимиты ограничивают исходный код Typst размером `2 MiB`, итоговый PDF — `64 MiB`, отдельные уравнения — `32 KiB`, а параллелизм — `4` воркерами. Выходной каталог обязателен; пустая публичная выборка или неизвестная запись в `pdf.paperSections` приводят к ошибке ещё до компиляции. Идентификаторы документов определяют имена PDF-файлов в этом каталоге; абсолютные пути и обход каталогов отклоняются. Неподдерживаемые математические команды явно завершаются ошибкой. HTML-настройка `katexMacros` не определяет макросы для PDF; блоки диаграмм в PDF-выводе сохраняют свой исходный код.

Используйте `lumen types --outDir generated` для экспорта TypeScript-объединений идентификаторов публичных документов, маршрутов и идентификаторов математических объектов. Намеренно пустой корпус порождает объединения `never`. Обе команды экспорта отклоняют ошибки разбора и полностью заменяют предыдущее поколение результатов через верифицированный механизм публикации Lumen. При неудачной компиляции предыдущий вывод сохраняется. Используйте отдельный каталог для каждого экспорта, не пересекающийся с выходным каталогом статического сайта, а также с его родительскими или дочерними каталогами.

Настроенный каталог исходных файлов (по умолчанию `docs`) должен существовать. Он может быть пустым — в том числе для сайта, содержимое которого находится только в `pagesDir`; явно заданный каталог страниц также должен существовать. Отсутствующий каталог считается ошибкой, а не пустым корпусом.

## Запуск изолированного примера {#run-an-isolated-example}

Этот фрагмент JavaScript выполняется внутри выделенного браузерного воркера в среде выполнения QuickJS без каких-либо привилегий. У него нет доступа к сети, DOM, файловой системе или учётным данным хоста. Редактирование фрагмента изменяет только этот локальный пример; оно не вызывает сервисы Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Редактор выше запускается с буквальным значением `code` из этого виджета PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Запустите исходное выражение, чтобы получить `[2, 4, 6]`. Измените множитель и запустите его снова. Сбросить выражение можно перезагрузкой страницы. Тайм-аут или некорректное выражение отображаются в области результатов; следующий запуск начинает выполнение с чистого листа.

Приложения, встраивающие собственную интерактивную песочницу, могут использовать `NetronPlayground`
и `executeSandboxedCode` из `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Чтение широкого содержимого {#reading-wide-content}

Код, таблицы, диаграммы и список символов API сохраняют собственную нативную прокрутку.
Внутренние полосы прокрутки остаются тонкими и появляются при наведении курсора или фокусе с клавиатуры,
не меняя макет. Сенсорный режим и режим высокой контрастности сохраняют стандартную видимость полос прокрутки.
Используйте Tab для перехода к блоку кода, таблице или диаграмме, а затем клавиши со стрелками для прокрутки; деревья
файлов используют свои штатные элементы раскрытия. Статический HTML остаётся работоспособным
без клиентского JavaScript.

В таблице Markdown строка из дефисов отделяет заголовки столбцов. Добавьте двоеточие в конце для выравнивания числового столбца по правому краю или с обеих сторон для выравнивания по центру. В этом руководстве применяется исправление рендерера Lumen, которое сохраняет эти настройки в HTML и PDF. Его зеркало в формате Markdown также сохраняет исходное выравнивание. Вы можете изучить таблицу в [списке пакетов](../reference/packages.md).

## Проверка результата {#verify-the-result}

Запускайте `lumen check` во время написания, а затем выполните сборку и проверьте фактический результат. То, что парсер принял виджет, ещё не доказывает, что его зарегистрированный компонент успешно загрузился; проверьте его работу в предпросмотре продакшн-сборки. Протестируйте фокус с клавиатуры, узкие экраны и обе цветовые темы.

## Программные точки входа AST и UI {#programmatic-ast-and-ui}

Пользовательские инструменты сборки, редакторы и интерактивные островки могут напрямую обращаться к компилятору AST
и примитивам UI без вызова CLI через оболочку:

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

`projectTextRange(input, leaf, rendered, space, range)` отображает полуоткрытые диапазоны
UTF-16 с индексацией от нуля (`LumenTextRange`) в любом направлении (`'text'` →
`'source'` или `'source'` → `'text'`), допуская только нормализацию окончаний строк
CRLF/CR → LF и возвращая `{ kind: 'unavailable', reason }`, если позиции
отсутствуют, текст был преобразован, границы некорректны или граница разрезает
пару CRLF или суррогатную пару.

| Точка входа | Основные экспорты |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `htmlHeadTitles`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, а также защитники типов AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (удерживает выделение с клавиатуры и `aria-activedescendant` в пределах видимых строк при прокрутке), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Смотрите также {#see-also}

- [Архитектура и границы проверки](./architecture.md)
- [Рабочая демонстрация](./showcase.md)
- [Сценарии использования](./use-cases.md)
- [Сборка этого сайта](./this-site.md)
