---
id: "ru/lumen/authoring"
slug: "/ru/docs/lumen/authoring"
title: "Создание документов в Lumen"
description: "Напишите страницу Lumen со ссылками, вкладками, исполняемыми примерами, формулами и диаграммами."
locale: "ru"
canonicalId: "lumen/authoring"
canonicalSha256: "9970072231ae2dae"
---

# Создание документов в Lumen {#authoring-with-lumen}

Сохраняйте документ полезным в виде статического HTML. Добавляйте остров там, где интерактивность помогает читателю изучить результат.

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

Ведущий слэш делает `slug` абсолютным маршрутом сайта. Относительный `slug` разрешается от каталога документа. Файл `index.md` использует маршрут своего родительского каталога. Поле `id` задаёт имя документа в корпусе и боковой панели; оно не зависит от публичного маршрута.

Используйте явные идентификаторы заголовков, если на ссылку полагаются другие страницы или внешние читатели. Повторяющиеся автоматические заголовки получают уникальные числовые суффиксы. Дублирующиеся явные идентификаторы вызывают ошибку.

### Схема frontmatter и проекция доступа {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, с жёсткими ограничениями
`MAX_DOCUMENT_BYTES` = `10 MiB` и `MAX_FRONTMATTER_BYTES` = `64 KiB`)
валидирует `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` и `locale`.

Проекция доступа использует `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) и `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), завершаясь отказом
с ошибкой `FRONTMATTER_INVALID_ACCESS` при неизвестных значениях. Вы также можете ограничить
доступ к отдельному заголовку или блоку с помощью атрибута `access` / `data-access` —
ограничение заголовка вырезает весь его раздел вместе с вложенными подразделами до
экспорта в HTML, поисковый индекс или Markdown.

## Один источник — разные читатели {#one-source-multiple-readers}

Lumen поддерживает шесть встроенных типов предупреждающих блоков (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) с синтаксисом `:::<kind>{title="..."}`:

:::note{title="Держите контракт на виду"}
Описывайте владение состоянием, предварительные условия, поведение при сбоях и очистку рядом с примером. Поиск и экспорт для агентов видят то же публичное дерево документа.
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

Откройте **Diagram source** под рисунком, чтобы увидеть исходный код Mermaid. Именно этот исходный код рендерит браузер.

Диаграммы Mermaid используют настоящий браузерный движок, включая его раскладки ELK. В статическом
HTML сохраняется читаемый исходный код диаграммы. Клиент регистрирует компонент `MermaidDiagram` и
инициализирует движок рендеринга, как только остров попадает в область просмотра; некорректные диаграммы
показывают ошибку и сохраняют исходный код. Общий вспомогательный модуль доступен в
`@omnitron-dev/lumen-ast/diagrams`. Для рендеринга SVG ему требуется браузерный DOM;
экспорт в PDF и Markdown в настоящее время сохраняет исходный код диаграмм. Заключайте подписи со знаками препинания в кавычки, например `A["Infrastructure (Docker / bare-metal)"]`. Коды экранирования Mermaid используют `#quot;` или `#40;` без HTML-префикса `&`. На узких экранах прокручивайте диаграмму по горизонтали или разворачивайте её исходный код.

## Деревья файлов {#file-trees}

Используйте встроенный блок дерева файлов для описания структуры каталогов. Имена файлов оформляйте
как встроенный код, а описания — как обычный Markdown. Начиная с Lumen 0.4.8, каталоги с
дочерними элементами используют нативные элементы раскрытия, доступные с клавиатуры, и по умолчанию отображаются развёрнутыми.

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

Блок рендерится как статический HTML. Вложенные списки, имена файлов и пояснения остаются
читаемыми в поиске, а также при экспорте в Markdown и PDF; файлы не отображаются как фальшивые ссылки.
Это директива сборки Lumen. Редактор Prism ResearchEditor сохраняет её как непрозрачный
исходник; автономный ридер ResearchDocument сообщает о неизвестной директиве
вместо рендеринга дерева файлов.

## Выборочные React-острова {#selective-react-islands}

Виджет PDX объявляет литеральные пропсы. Клиентская точка входа сайта регистрирует его React-компонент в `LumenShell`, а общая среда выполнения порталов активирует его по объявленному триггеру.

```jsx
<ApiExplorer hydrate="load" />
```

[Обозреватель API](../reference/api-index.mdx) этого сайта — рабочий остров, опирающийся на сгенерированный индекс публичных экспортов. Остальная часть документа рендерится на сервере и остаётся читаемой без JavaScript.

Поддерживаются следующие триггеры активации: `load`, `idle`, `visible`, `interaction` и
пользовательские триггеры DOM-событий (`on<event>`, например `onopen-inspector`, реализованные через
`setupEventTrigger`).
Пропсы пересекают строгую границу JSON, общую для SSR и браузера, через
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, максимум
`64` уровня вложенности). Неподдерживаемые значения, циклические ссылки и пропсы превышающего лимит размера
приводят к явной ошибке и не преобразуются молча в другие значения. Произвольные выражения в документе не являются кодом приложения. Импортируйте и регистрируйте компоненты приложения в доверенной клиентской точке входа.

## Исходный код компонентов {#component-source}

Используйте `ComponentExample` из `@omnitron-dev/lumen-ui/blocks`, чтобы держать доверенный предпросмотр React рядом с точным модулем, который его реализует:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Требования к версии"}
Компонент `ComponentExample`, его нативный блок раскрытия Source и кнопка Reset доступны начиная с Lumen 0.4.8. Изоляция ошибок предпросмотра, прогрессивная подсветка синтаксиса и точка входа `@omnitron-dev/lumen-ast/highlight` требуют Lumen 0.4.9 или новее.
:::

Блок Source использует нативный элемент раскрытия и остаётся читаемым ещё до гидратации. Кнопка Reset повторно монтирует предпросмотр, оставляя исходный код открытым; ошибка рендеринга на клиенте изолируется внутри предпросмотра, поэтому элементы Source и Reset остаются доступными. Кнопка копирования сохраняет исходный текст, комментарии и переносы строк. Эта же рамка используется в [каталоге Prism](../frontend/prism/components.md).

`CodeBlock` добавляет светлую и тёмную подсветку синтаксиса, когда его исходный код становится видимым. Он использует безопасную для браузера точку входа `@omnitron-dev/lumen-ast/highlight`, которая экспортирует `highlightCode` и литеральные типы токенов и подгружает нужную грамматику языка по требованию. Компилятор TypeScript и Twoslash остаются за пределами клиентского бандла. Неизвестные языки отображаются обычным текстом; при сбое загрузки грамматики рядом с полным исходным кодом показывается соответствующий статус.

Начиная с версии 0.4.12 подсветка синтаксиса не зависит от нагрузки на машину. Токенизация использует детерминированный бюджет входных данных: до 2 500 строк (первые 400 для крупных блоков), 2 048 символов на строку и 131 072 символа всего. Она останавливается перед первой строкой, превышающей бюджет, и оставляет эту строку и весь последующий код в виде обычного текста. При копировании всегда сохраняются полный исходный код и исходные окончания строк.

Блоки кода также поддерживают магические строковые комментарии (`parseCodeDirectives` в
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (добавлено в diff),
`[!code --]` (удалено в diff) и `[!code focus]` в комментариях `//`, `#` или `/* */`.

## Проверка выведенных типов {#inspect-inferred-types}

Ограждение `typescript twoslash` запрашивает анализ у настоящего языкового сервиса TypeScript. Знак каретки указывает на символ в предыдущей строке:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Аннотация выше генерируется во время сборки этого сайта. Это не написанная вручную метка типа. Для анализа используются стандартные библиотеки из пакета компилятора в отдельном виртуальном файле; при этом код не выполняется и зависимости рабочего пространства этого сайта не импортируются.

## Математические документы {#mathematical-documents}

Встроенная математика вроде $E = mc^2$ и выключные формулы используют KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Клиентская точка входа этого сайта импортирует `@omnitron-dev/prism/components/research/styles.css`, поэтому Vite публикует общую таблицу стилей для математики и её шрифты вместе с остальными локальными ресурсами. Внешний CDN шрифтов не требуется.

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
по графу корпуса.

Для научной статьи укажите нужные идентификаторы документов или пути к исходным файлам в `pdf.paperSections`, затем выполните:

```bash
lumen pdf --outDir papers
```

Команда записывает по одному PDF на каждый выбранный публичный документ с помощью автономного компилятора Typst (`compileTypst(ast, options)` из `@omnitron-dev/lumen-ast/typst`). Параметры `PdfOptions` / `TypstOptions` настраивают `paperSize` (по умолчанию `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, пользовательские `fontData` (до `16` файлов / `32 MiB`), `timeoutMs` (по умолчанию `30_000`, максимум `120_000`) и `signal`. Встроенные автономные шрифты включают `NewCM10-*`, `NewCMMath-Regular.otf` и `DejaVuSansMono.ttf`; жёсткие лимиты ограничивают исходный код Typst объёмом `2 MiB`, результирующий PDF — `64 MiB`, отдельные формулы — `32 KiB`, а параллелизм — `4` воркерами. Выходной каталог обязателен; пустая публичная выборка или неизвестная запись в `pdf.paperSections` приводят к ошибке ещё до компиляции. Идентификаторы документов определяют имена PDF-файлов внутри этого каталога; абсолютные пути и обход каталогов отклоняются. Неподдерживаемые математические команды вызывают явную ошибку. Параметр `katexMacros` для HTML не задаёт макросы PDF; блоки диаграмм сохраняют свой исходный код в выводе PDF.

Используйте `lumen types --outDir generated`, чтобы экспортировать объединения TypeScript для идентификаторов публичных документов, маршрутов и идентификаторов математических объектов. Намеренно пустой корпус даёт объединения `never`. Обе команды экспорта отклоняют ошибки синтаксического разбора и полностью заменяют предыдущее поколение артефактов через верифицированный публикатор Lumen. Неудачная компиляция сохраняет предыдущий вывод. Используйте отдельный каталог для каждого экспорта, обособленный от выходного каталога статического сайта и его родительских или дочерних каталогов.

Настроенный каталог исходников (по умолчанию `docs`) должен существовать. Он может быть пустым — в том числе у сайта, контент которого находится только в `pagesDir`; явно заданный каталог страниц также должен существовать. Отсутствующий каталог считается ошибкой, а не пустым корпусом.

## Запуск изолированного примера {#run-an-isolated-example}

Этот фрагмент JavaScript выполняется в выделенном воркере браузера со средой QuickJS
без каких-либо привилегий. У него нет доступа к сети, DOM, файловой системе или учётным данным хоста. Редактирование
фрагмента изменяет только этот локальный пример и не обращается к сервисам Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Редактор выше запускается с литеральным значением `code` из этого виджета PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Выполните исходное выражение, чтобы получить `[2, 4, 6]`. Измените множитель и запустите снова. Сбросить выражение можно перезагрузкой страницы. Тайм-аут или некорректное выражение отображается в области результата; последующий запуск начинает выполнение с чистого листа.

Приложения, встраивающие собственную интерактивную песочницу, могут использовать `NetronPlayground`
и `executeSandboxedCode` из `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Просмотр широкого содержимого {#reading-wide-content}

Код, таблицы, диаграммы и список символов API сохраняют собственную нативную прокрутку.
Внутренние полосы прокрутки остаются тонкими и появляются при наведении курсора или фокусе с клавиатуры, не
меняя раскладку страницы. Сенсорные экраны и режимы высокой контрастности сохраняют нативную видимость полос прокрутки.
Используйте Tab, чтобы перейти к блоку кода, таблице или диаграмме, а затем клавиши со стрелками для прокрутки; деревья
файлов используют свои существующие элементы управления раскрытием. Статический HTML остаётся пригодным для использования без клиентского JavaScript.

В таблице Markdown строка из дефисов обозначает заголовки столбцов. Добавьте двоеточие справа, чтобы выровнять числовой столбец по правому краю, или двоеточия с обеих сторон для выравнивания по центру. В этом руководстве применяется исправление рендерера Lumen, которое сохраняет выбранное выравнивание в HTML и PDF. Его зеркало в Markdown также сохраняет исходное выравнивание. Вы можете изучить такую таблицу в [списке пакетов](../reference/packages.md).

## Проверка результата {#verify-the-result}

Запускайте `lumen check` во время подготовки материалов, а затем соберите сайт и проверьте фактический вывод. То, что парсер принял виджет, ещё не гарантирует, что зарегистрированный компонент загрузился; проверьте его в рабочем предпросмотре. Обязательно проверьте фокус с клавиатуры, узкие области просмотра и обе цветовые темы.

## Программные точки входа AST и UI {#programmatic-ast-and-ui}

Пользовательские инструменты сборки, редакторы и интерактивные острова могут напрямую использовать базовый компилятор AST и примитивы UI без вызова CLI в отдельном процессе:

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

`projectTextRange(input, leaf, rendered, space, range)` отображает полуоткрытые диапазоны UTF-16 с нулевой индексацией (`LumenTextRange`) в любом направлении (`'text'` → `'source'` или `'source'` → `'text'`), допуская только нормализацию окончаний строк CRLF/CR → LF и возвращая `{ kind: 'unavailable', reason }` всякий раз, когда позиции отсутствуют, текст был преобразован, границы некорректны или граница разделяет пару CRLF или суррогатную пару.

| Точка входа | Ключевые экспорты |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` и `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## См. также {#see-also}

- [Архитектура и границы верификации](./architecture.md)
- [Рабочая витрина](./showcase.md)
- [Сценарии использования](./use-cases.md)
- [Сборка этого сайта](./this-site.md)
