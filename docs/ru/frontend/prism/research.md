---
sidebar_position: 12
id: "ru/frontend/prism/research"
slug: "/ru/docs/frontend/prism/research"
title: "Исследовательские рабочие пространства"
description: "Научные документы, блочное редактирование и типизированные графы знаний с общей темой MUI."
locale: "ru"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# Исследовательские рабочие пространства {#research-workspaces}

Prism предоставляет независимо компонуемые компоненты для исследовательских приложений:

| Компонент | Импорт | Назначение |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Отрисовка Markdown, формул, диаграмм, индексируемых многостраничных статей, постраничных сравнений и точных цитат с привязкой к источнику (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Редактирование научных блоков, таблиц и визуальных формул LaTeX с совместной работой в реальном времени через Netron (`ResearchCollaboration`, `createNetronResearchTransport`), надёжными офлайн-черновиками (`openResearchDraft`, `listResearchDrafts`), историей ревизий, привязанными обсуждениями и предложениями |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Проектирование условных многоэтапных маршрутов рецензирования (`createResearchRoute`, `researchRouteError`), анализ показателей и трендов рецензирования (`exportReviewOverview`, `researchReviewMetrics`), а также управление личными уведомлениями во входящих |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Просмотр сущностей, типизированных связей и вложенных окрестностей с навигацией, сохраняющей фокус, и ограниченным числом портов |

Импортируйте соответствующий подпуть `styles.css` для каждого компонента и
отрисовывайте их внутри темы Prism вашего приложения. Кнопки, поля поиска,
диалоги вставки и меню блоков построены на MUI, поэтому переопределения
компонентов и настройки локали приложения действуют и внутри рабочего
пространства.

`parseResearchMarkdown` распознаёт строчные и блочные формулы без загрузки
рендерера формул. Передавайте `sourceProfile="docusaurus"` в `ResearchDocument`
или `parseResearchMarkdown` при отрисовке документов, содержащих явные якоря
заголовков `{#id}`, ссылки с пространством имён `#fragment` и выноски в стиле
Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`,
вложенные выноски за счёт дополнительных двоеточий во внешней паре, буквальные
непарные открывающие маркеры с применением ограничений глубины до разворачивания,
нетронутые ограждения внутри кода, формул и сырого HTML, а также выноски сразу
после завершённого HTML-комментария или простого парного `<div>`; сложные
HTML-блоки требуют пустой строки; профиль по умолчанию `'research'`
обрабатывает заголовки буквально). Просмотрщик и редактор используют объявленную
зависимость KaTeX в Prism; токенизатор Markdown поставляется вместе с Prism.
Потребителям не нужно переопределять вторую версию рендерера. Диаграммы
центрируются до своей естественной ширины и на узких экранах уменьшаются до 75%
перед появлением горизонтальной прокрутки; пользовательские рендереры могут
использовать ту же логику расчёта размеров через `diagramMediaStyle(viewBox, fit)`
и `useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`.

## Единая визуальная система {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Цвета берутся из `theme.palette`, а радиусы скругления редактора и графа — из
`theme.shape.borderRadius`. Переопределяйте их через
[тему Prism](./theme.md), а не с помощью глобальных CSS-правил для `button` или
`input`. Научные компоненты также предоставляют две наследуемые CSS-переменные:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Первая управляет структурными границами. Вторая отвечает за фокус с клавиатуры
и индикатор вставки в редакторе. Выделение меняет цвет без смещения вёрстки.
Узлы React Flow, элементы управления, рёбра и индекс с поиском наследуют ту же
палитру. Нативные элементы управления холстом остаются изолированными внутри
графа.

`className` и `sx` позволяют настраивать композицию для каждого экземпляра.
Подписи графа и редактора настраиваются: передайте объект `labels` для
локализации их элементов управления. Слот `renderDetails` графа может содержать
сведения о ревизии и верификации, специфичные для приложения, без привязки Prism
к его бэкенду.

## Разделение семантики документа и знаний {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

`ResearchEditor` принимает `initialSource`. Его обратный вызов `onChange` передаёт
объект `ResearchSnapshot`; вызовите `getSource()`, чтобы получить точный текущий
исходный текст. Императивный метод `ResearchEditorHandle.getSnapshot()`
считывает то же состояние, включая последнюю доставленную транзакцию. Если
фильтр ProseMirror отклоняет транзакцию редактирования документа, исходного
текста блока или ссылки, редактор генерирует событие `source_rejected` и
оставляет диалог редактирования открытым, сохраняя введённые пользователем
данные. При загрузке другой редакции документа заменяйте React-ключ или явно
согласуйте существующий черновик перед заменой. Свойство `readOnly` отключает
редактирование непосредственно на самой поверхности contenteditable.

Зарегистрированные научные виджеты используют явные записи типа и версии.
Документ не может авторизовывать новые исполняемые виджеты. Неподдерживаемые
исходные блоки сохраняются без изменений, а изменение реестра виджетов хоста
не приводит к сбросу черновика.

`KnowledgeGraph` принимает `KnowledgeGraphData` со стабильными идентификаторами
сущностей и связей. Связи имеют упорядоченные порты входа и выхода: они не
сводятся к произвольным попарным рёбрам. Компонент проверяет ссылки перед
проекцией и ограничивает отображаемую окрестность с помощью `visibleBudget`.
Пропущенные связи подсчитываются явно. Перетаскивание изменяет визуальные
координаты через `onLayoutChange`, не затрагивая саму связь в графе знаний.

Роли рёбер измеряются и размещаются совместно, с непересекающимися рамками
подписей, которые также обходят границы узлов. Пунктирные выносные линии
сохраняют визуальную привязку для смещённых подписей; повторяющиеся роли
никогда не объединяются. Параметры `edgeLabelGap` и `edgeLabelMaxWidth`
настраивают отступы и перенос строк. Подгонка масштаба по содержимому
учитывает область подписей. Щелчок по линии выбирает связь; перетаскивание
по-прежнему изменяет только координаты. Разворачивание графа открывает
полноэкранное диалоговое окно, чьё имя для средств доступности берётся из
видимого заголовка графа (`labels.title`), а нажатие Escape или кнопки
сворачивания возвращает фокус клавиатуры на встроенную кнопку разворачивания
(`labels.expand` / `labels.collapse`).

Хост отвечает за сохранение данных, права доступа, выбор ревизий и проверку
доказательств. Визуальное выделение или отрисованная формула не являются
сертификатом доказательства. Передавайте статус верификации и диагностику от
хоста через `renderDetails` и обычные компоненты Prism.

## Редактирование формул на месте {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

Строчные и выключные формулы открываются для редактирования прямо внутри
документа. Щёлкните по формуле или перейдите в соседнюю строчную формулу
клавишей со стрелкой. Сочетание `Ctrl/Command + Shift + M` вставляет строчную
формулу. Клавиши `Escape` или `Enter` возвращают фокус в документ;
`Shift + Enter` остаётся доступным для MathLive. Стрелки на границах формулы
выводят курсор за её пределы. Выключная формула без достижимого текстового
соседа при выходе создаёт один редактируемый абзац. Правки формулы участвуют
в истории отмены и повтора документа, включая изменения в поле исходного кода
LaTeX.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` локализует элементы управления хоста; `math.locale` выбирает
локаль MathLive. MathLive использует общие для всего документа локаль и
виртуальную клавиатуру. Редакторы на одной странице должны разделять локаль
приложения. Хост может настраивать макросы, строчные сокращения и привязки
клавиш через `math.options`. Это начальные доверенные настройки: чтобы
заменить их, перемонтируйте поле ввода. Импортированный текст документа никогда
не задаёт исполняемую конфигурацию.

`MathInput` можно также использовать независимо. Передайте управляемые свойства
`value` и `onChange`; возврат `false` синхронно отклоняет правку. `onExit`
возвращает фокус хосту, а `onHistory` делегирует отмену и повтор действий его
истории транзакций. Свойства `readOnly`, подписи и значение остаются
реактивными. Хранение черновиков и разрешение конфликтов остаются на стороне
хоста.

Визуальным движком выступает [MathLive](https://mathlive.io/mathfield/guides/integration/),
загружаемый при первом редактировании. Шрифты включены в сборку локально;
компонент не загружает ресурсы из CDN, звуковые файлы или вычислительный движок.
Элементы управления MUI и цвета экранной клавиатуры наследуют тему Prism.
Санитайзер сохраняет математическую разметку, редактируемый приёмник ввода и
локальные SVG-иконки, удаляя активную разметку и ссылки на внешние ресурсы.
Если загрузка визуального редактора не удаётся, поле исходного кода LaTeX
остаётся работоспособным.

Незатронутый блок сохраняет свой точный исходный текст, включая символы конца
строки. Отредактированный блок сериализуется как Markdown/LaTeX; соседние
незатронутые блоки остаются побайтово идентичными. Неподдерживаемые
математические метаданные остаются в редакторе блоков с сохранением исходного
текста. Пустой визуальный слот явно сохраняется как `\placeholder{}`.
Синтаксические ошибки остаются видимыми вместе со своим исходным кодом.
Ограничения на размер ввода и документа отклоняют изменение атомарно, не
сохраняя усечённое выражение.

Это редактирование нотации. Оно не устанавливает математическую
эквивалентность, не проверяет доказательство и не выдаёт сертификат — эти
операции относятся к сервису верификации хоста. Ограничения длины не задают
временного предела для произвольного кода LaTeX или доверенных пользовательских
макросов.

### Значки наблюдений в графах знаний {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` и `KnowledgeRelation` принимают необязательное поле
`badges: readonly KnowledgeBadge[]`. Каждый значок содержит `label` и
необязательный параметр MUI `tone` (`default`, `info`, `success`, `warning`,
`error`). Холст и индекс отрисовывают одинаковые переносимые чипы MUI; текст
значков участвует в поиске по индексу. Обновление наблюдений сохраняет
идентичность объектов, выделение и структуру инцидентности.

Значки представляют собой наблюдения, предоставляемые хостом. Prism не выводит
корректность доказательства или актуальность зависимостей на основании цвета,
связи или успешной раскладки. Разделяйте независимые измерения, например
`Judgment verified` и `Review dependencies`, и сохраняйте точную идентичность
наблюдения в инспекторе.

Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph`
при навигации по вложенным окрестностям (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), чтобы фокус и границы
повторяющихся портов оставались предсказуемыми при переходах между графами.
Тот же подпуть экспортирует утилиты модели графа `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` и `defaultKnowledgeGraphLabels` для
валидации и проецирования ограниченных представлений вне React.

## Совместное редактирование, черновики и процессы рецензирования {#collaborative-editing-and-reviews}

В паре с [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx)
пакет `@omnitron-dev/prism/components/research-editor` предоставляет комплексные
примитивы для совместного редактирования и рецензирования публикаций:

- **Совместная работа в реальном времени и офлайн-черновики:** `CollaborativeResearchEditor` оборачивает
  `ResearchEditor` с помощью `ResearchCollaboration` и
  `createNetronResearchTransport`, обеспечивая потоковую передачу правок диапазонов, выделения других участников
  (`ResearchPeerSelection`), историю ревизий (`ResearchHistoryTransport`) и
  разрешение конфликтов на уровне фрагментов (`ResearchMergePlan`), а также надёжно сохраняя
  офлайн-черновики через `openResearchDraft` и `listResearchDrafts`
  (выбрасывая `ResearchDraftConflictError` или `ResearchDraftRevokedError` при
  конкурентных или отозванных сессиях).
- **Крупные статьи, таблицы и визуальные формулы:** `createResearchArticle` и
  `createResearchArticleAsync` индексируют объёмные научные рукописи в
  страницы с привязкой к исходным позициям (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; если в
  `createResearchArticleAsync` передан `signal`, функция уступает микрозадачу
  перед первым синхронным разбором, чтобы устаревшие правки в том же цикле пропускали лишнюю работу, и
  немедленно очищает таймер при отмене), при этом `ResearchEditor` поддерживает редактирование
  между страницами статьи, перестройку таблиц в TipTap и сохранение черновиков
  уравнений при переиндексации.
- **Обсуждения, предложения и рабочие процессы:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` и `ResearchNotifications` связывают
  привязанные к фрагментам ветки комментариев, `@`-упоминания, предложенные изменения и многоэтапные
  статусы согласования с RPC-транспортами Titan-Lumen.
- **Маршруты рецензирования, аналитика и входящие:** `ResearchRouteBuilder` редактирует условные
  вложенные маршруты согласования и этапы рецензентов (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` и `ResearchReviewInsights`
  фильтруют активные окна рецензирования (ограничивая одновременную загрузку страниц максимум до 2 за
  посещение и объединяя завершающие обновления), позволяют переходить от столбцов трендов к соответствующим
  документам и экспортировать авторизованные отчёты в форматах CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` и `ResearchInbox`
  отображают персональные входящие уведомления и синхронизируют отметки о прочтении через Netron.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
