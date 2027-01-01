---
sidebar_position: 12
id: "ru/frontend/prism/research"
slug: "/ru/docs/frontend/prism/research"
title: "Исследовательские рабочие пространства"
description: "Научные документы, блочное редактирование и типизированные графы знаний с общей темой MUI."
locale: "ru"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# Исследовательские рабочие пространства {#research-workspaces}

Prism предоставляет независимо компонуемые компоненты для исследовательских приложений:

| Компонент | Импорт | Назначение |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Отрисовка Markdown, формул, автономных диаграмм Mermaid (`embeddedMedia="text"` — строгий список разрешений для текстовых блок-схем), индексированных многостраничных статей, постраничных сравнений (с управляемой/неуправляемой навигацией по изменениям и `renderChangeActions`) и точных цитат с привязкой к исходнику (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Редактирование научных блоков, таблиц и визуальных формул LaTeX с совместной работой через Netron в реальном времени (`ResearchCollaboration`, `createNetronResearchTransport`), надёжными офлайн-черновиками (`openResearchDraft`, `listResearchDrafts`), историей версий, привязанными обсуждениями и предложениями правок |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Проектирование условных многоэтапных маршрутов рецензирования (`createResearchRoute`, `researchRouteError`), анализ метрик и трендов рецензирования (`exportReviewOverview`, `researchReviewMetrics`) и управление личными уведомлениями во входящих |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Просмотр сущностей, типизированных связей и вложенных окрестностей с навигацией, сохраняющей фокус, и ограниченными портами |

Импортируйте соответствующий подпуть `styles.css` для каждого компонента. Отрисовывайте их
внутри темы Prism вашего приложения. Кнопки, поля поиска, диалоги вставки
и меню блоков используют MUI, поэтому переопределения компонентов приложения и настройки локали
применяются и внутри рабочего пространства.

`parseResearchMarkdown` распознаёт строчные и блочные формулы без загрузки
средства отрисовки формул. Передавайте `sourceProfile="docusaurus"` в `ResearchDocument` или
`parseResearchMarkdown` при отрисовке документов, которые объявляют явные якоря
заголовков `{#id}`, ссылки с пространством имён `#fragment` и выноски в стиле Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, вложенные выноски с помощью
дополнительных двоеточий на внешней паре, буквальные непарные открывающие маркеры с ограничениями глубины,
применяемыми до сглаживания, нетронутые ограждения внутри кода/математики/сырого HTML и выноски
сразу после завершённого HTML-комментария или простого парного `<div>`; сложные HTML-блоки
требуют пустой строки; профиль `'research'` по умолчанию обрабатывает заголовки
буквально). Средства чтения и редактирования выполняют отрисовку через объявленную зависимость KaTeX в Prism;
токенизатор Markdown поставляется вместе с Prism. Потребителям не нужно
переопределять вторую версию средства отрисовки. Диаграммы центрируются до своей естественной ширины
и сжимаются до 75% на узких экранах перед появлением горизонтальной прокрутки; пользовательские
средства отрисовки могут использовать те же размеры через `diagramMediaStyle(viewBox, fit)` и
`useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`.

## Единая визуальная система {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Цвета берутся из `theme.palette`; радиусы скругления редактора и графа задаются в
`theme.shape.borderRadius`. Переопределяйте их через
[тему Prism](./theme.md), а не добавляйте глобальный CSS для `button` или `input`.
Научные компоненты также предоставляют две наследуемые CSS-переменные:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Первая управляет структурными границами. Вторая управляет фокусом с клавиатуры
и индикатором вставки редактора. Выделение меняет цвет без сдвига
макета. Узлы, элементы управления, рёбра React Flow и доступный для поиска индекс наследуют
ту же палитру. Нативные элементы управления холстом остаются привязанными к области графа.

`className` и `sx` позволяют настраивать композицию для каждого экземпляра. Подписи графа и редактора
настраиваются; передайте объект `labels` для локализации их элементов управления. Слот
`renderDetails` графа может содержать специфичную для приложения информацию о ревизии и проверке
без привязки Prism к бэкенду этого приложения.

## Разделяйте семантику документа и знаний {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

`ResearchEditor` принимает `initialSource`. Его обратный вызов `onChange` передаёт
`ResearchSnapshot`; вызовите `getSource()`, чтобы получить точный текущий исходный текст.
Императивный метод `ResearchEditorHandle.getSnapshot()` считывает то же состояние,
включая последнюю доставленную транзакцию. Если фильтр ProseMirror отклоняет
транзакцию редактирования документа, исходника блока или ссылки, редактор генерирует
`source_rejected` и оставляет диалог редактирования открытым, сохраняя ввод пользователя
нетронутым. Заменяйте ключ React при загрузке
другой редакции документа или явно сверяйте существующий черновик перед его заменой.
`readOnly` отключает редактирование непосредственно на самой области contenteditable.

Зарегистрированные научные виджеты используют явные записи типа/версии. Документ
не может авторизовать новые исполняемые виджеты. Неподдерживаемые блоки исходного кода
сохраняются, а изменение реестра виджетов хоста не приводит к сбросу черновика.

`KnowledgeGraph` принимает `KnowledgeGraphData` со стабильными идентификаторами сущностей
и связей. У связей есть упорядоченные входные/выходные порты: они не сводятся
в произвольные попарные рёбра. Компонент проверяет ссылки перед
проекцией и ограничивает отображаемую окрестность с помощью `visibleBudget`.
Пропущенные связи подсчитываются явно. Перетаскивание изменяет визуальные координаты
через `onLayoutChange`; оно не изменяет саму связь знаний.

Роли рёбер измеряются и размещаются совместно, с непересекающимися рамками подписей,
которые также избегают границ узлов. Пунктирные выносные линии сохраняют связь со смещёнными
подписями; повторяющиеся роли никогда не объединяются. `edgeLabelGap` и `edgeLabelMaxWidth`
настраивают отступы и перенос строк. Масштабирование по размеру области просмотра включает границы подписей. Нажатие
на линию выбирает связь; перетаскивание по-прежнему изменяет только координаты.
Разворачивание графа открывает полноэкранный диалог, доступное имя которого берётся из
видимого заголовка графа (`labels.title`), а нажатие Escape или кнопки «Свернуть»
возвращает фокус клавиатуры на встроенную кнопку «Развернуть» (`labels.expand` /
`labels.collapse`).

Хост отвечает за постоянное хранение, права доступа, выбор ревизии и проверку доказательств.
Визуальное выделение или отрисованная формула не являются сертификатом доказательства. Передавайте
статус проверки и диагностику от хоста через `renderDetails` и
обычные компоненты Prism.

## Формулы на месте {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

Строчные и выключенные формулы открываются прямо внутри документа. Нажмите на формулу или
перейдите в соседнюю строчную формулу клавишей со стрелкой. `Ctrl/Command + Shift + M`
вставляет строчную формулу. `Escape` или `Enter` возвращает в документ;
`Shift + Enter` остаётся доступным для MathLive. Стрелки на границах позволяют выйти из
формулы. Выключенная формула без достижимого текстового соседа создаёт один
редактируемый абзац при выходе. Правки формул участвуют в истории
отмены/повтора документа, включая правки из поля исходного кода LaTeX.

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

`math.labels` локализует элементы управления хоста; `math.locale` выбирает локаль
MathLive. MathLive использует общую для документа локаль и виртуальную клавиатуру. Редакторы на
одной странице должны использовать единую локаль приложения. Хост может настраивать макросы,
встроенные сокращения и привязки клавиш через `math.options`. Это начальные,
доверенные настройки: перемонтируйте поле ввода, чтобы заменить их. Импортированный текст документа
никогда не поставляет исполняемую конфигурацию.

`MathInput` также можно использовать независимо. Передавайте управляемые `value` и
`onChange`; возврат `false` синхронно отклоняет правку. `onExit` передаёт
фокус обратно хосту, а `onHistory` делегирует отмену/повтор его истории
транзакций. `readOnly`, подписи и значение остаются реактивными. Хост отвечает за хранение
черновиков и разрешение конфликтов.

Визуальным движком является [MathLive](https://mathlive.io/mathfield/guides/integration/),
который загружается при первом редактировании. Шрифты включены в локальную сборку; компонент не загружает
ресурсы с CDN, звуковые файлы или вычислительный движок. Элементы управления MUI и цвета клавиатуры
наследуют тему Prism. Санитайзер сохраняет математическую вёрстку, редактируемый
приёмник ввода и локальные иконки SVG, удаляя активную разметку и ссылки на внешние ресурсы.
Если визуальная загрузка не удаётся, поле исходного кода LaTeX остаётся доступным для использования.

Незатронутый блок сохраняет точный исходный текст, включая окончания строк. Отредактированный
блок сериализуется как Markdown/LaTeX; соседние незатронутые блоки остаются
побайтово идентичными. Неподдерживаемые математические метаданные остаются в редакторе блоков с сохранением исходника.
Пустой визуальный слот сохраняется явно как `\placeholder{}`. Синтаксические
ошибки остаются видимыми вместе с их исходным кодом. Ограничения ввода и документа отклоняют
изменение атомарно, а не сохраняют усечённое выражение.

Это редактирование нотации. Оно не устанавливает математическую эквивалентность,
не проверяет доказательство и не выдаёт сертификат; эти операции относятся к службе
верификации хоста. Ограничения длины не задают временных границ для произвольного
LaTeX или доверенных пользовательских макросов.

### Значки наблюдений в графах знаний {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` и `KnowledgeRelation` принимают необязательный параметр `badges: readonly KnowledgeBadge[]`.
Каждый значок содержит `label` и необязательный параметр MUI `tone` (`default`, `info`, `success`, `warning`, `error`).
Холст и индекс отрисовывают одинаковые переносимые чипы MUI; текст значков участвует в поиске по индексу.
Обновление наблюдений сохраняет идентичность объектов, выделение и структуру инцидентности.

Значки представляют собой наблюдения, предоставленные хостом. Prism не делает выводов о валидности доказательства или актуальности зависимостей
на основании цвета, связи или успешной раскладки. Разделяйте независимые измерения, например
`Judgment verified` и `Review dependencies`, и сохраняйте точную идентичность наблюдения в инспекторе.

Используйте `useKnowledgeNavigation` из `@omnitron-dev/prism/components/knowledge-graph`
при навигации по вложенным окрестностям (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), чтобы фокус и границы повторяющихся портов
оставались предсказуемыми при переходах между графами. Тот же подпуть экспортирует
утилиты модели графа `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` и `defaultKnowledgeGraphLabels` для валидации и проецирования
ограниченных представлений вне React.

## Совместное редактирование, черновики и процессы рецензирования {#collaborative-editing-and-reviews}

В паре с [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx)
пакет `@omnitron-dev/prism/components/research-editor` предоставляет сквозные
примитивы для совместного редактирования и рецензирования публикаций:

- **Совместная работа в реальном времени и офлайн-черновики:** `CollaborativeResearchEditor` оборачивает
  `ResearchEditor` в `ResearchCollaboration` и
  `createNetronResearchTransport`, передавая потоковые правки диапазонов, выделения других участников
  (`ResearchPeerSelection`), историю версий (`ResearchHistoryTransport`) и
  разрешение конфликтов на уровне областей (`ResearchMergePlan`), а также сохраняя
  надёжные офлайн-черновики через `openResearchDraft` и `listResearchDrafts`
  (выбрасывая `ResearchDraftConflictError` или `ResearchDraftRevokedError` при
  конкурентных или отозванных сессиях).
- **Крупные статьи, диаграммы, сравнения и визуальная математика:** `createResearchArticle` /
  `createResearchArticleAsync` индексируют крупные научные рукописи в
  страницы с привязкой к позициям в исходном тексте (`ResearchArticle`, `ResearchComparison` — с поддержкой
  `initialChangeIndex`, управляемого `changeIndex` / `onChangeIndexChange(index, change)`
  и `renderChangeActions(change, index)` — автономный `ResearchDiagram` с параметром
  `embeddedMedia?: 'inline' | 'text'`, позволяющим использовать строго текстовые блок-схемы до
  загрузки Mermaid и сохраняющим движки, отличные от Mermaid, в виде блоков исходного кода,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; при передаче
  `signal` в `createResearchArticleAsync` функция уступает управление на одну микрозадачу
  перед первым синхронным разбором, чтобы устаревшие правки в рамках того же цикла пропускали лишнюю работу, и
  немедленно сбрасывает таймер при отмене), при этом `ResearchEditor` поддерживает редактирование
  между страницами статьи, реструктуризацию таблиц в TipTap и сохранение черновиков
  формул при переиндексации.
- **Обсуждения, предложения и рабочие процессы:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` и `ResearchNotifications` связывают
  привязанные к фрагментам ветки комментариев, упоминания через `@`, предложенные правки и многоэтапные
  состояния согласования с RPC-транспортами Titan-Lumen.
- **Маршруты рецензирования, аналитика и входящие:** `ResearchRouteBuilder` редактирует условные
  вложенные маршруты согласования и этапы рецензирования (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` и `ResearchReviewInsights`
  фильтруют активные окна рецензирования (ограничивая одновременную загрузку страниц максимум до 2 за
  визит и объединяя завершающие обновления), позволяют переходить от столбцов трендов к соответствующим
  документам и экспортировать авторизованные отчёты в CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` и `ResearchInbox`
  отображают личные входящие уведомления и синхронизируют отметки о прочтении через Netron.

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
