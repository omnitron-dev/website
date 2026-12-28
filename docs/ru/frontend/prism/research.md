---
sidebar_position: 12
id: "ru/frontend/prism/research"
slug: "/ru/docs/frontend/prism/research"
title: "Исследовательские рабочие пространства"
description: "Научные документы, блочное редактирование и типизированные графы знаний с общей темой MUI."
locale: "ru"
canonicalId: "frontend/prism/research"
canonicalSha256: "c8ee27a7ccd5e363"
---

# Исследовательские рабочие пространства {#research-workspaces}

Prism предоставляет независимо компонуемые компоненты для исследовательских приложений:

| Компонент | Импорт | Назначение |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Отрисовка Markdown, формул, диаграмм, индексированных многостраничных статей, постраничных сравнений и точных цитат с привязкой к исходному тексту (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Редактирование научных блоков, таблиц и визуальных формул LaTeX с совместной работой в реальном времени через Netron (`ResearchCollaboration`, `createNetronResearchTransport`), надёжными офлайн-черновиками (`openResearchDraft`, `listResearchDrafts`), историей версий, привязанными обсуждениями и предложениями правок |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Проектирование условных многоэтапных маршрутов рецензирования (`createResearchRoute`, `researchRouteError`), анализ показателей и трендов рецензирования (`exportReviewOverview`, `researchReviewMetrics`), а также управление личными уведомлениями во входящих |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Просмотр сущностей, типизированных связей и вложенных окрестностей с навигацией, сохраняющей фокус, и ограниченными портами |

Импортируйте соответствующий подпуть `styles.css` для каждого компонента.
Отрисовывайте их внутри темы Prism вашего приложения. Кнопки, поля поиска,
диалоги вставки и меню блоков используют MUI, поэтому переопределения
компонентов и настройки локали приложения применяются и внутри рабочего
пространства.

`parseResearchMarkdown` распознаёт строчные и блочные формулы без загрузки
отрисовщика формул. Передавайте `sourceProfile="docusaurus"` в `ResearchDocument`
или `parseResearchMarkdown` при отрисовке документов, в которых явно объявлены
якоря заголовков `{#id}` и ссылки с пространством имён `#fragment` (профиль по
умолчанию `'research'` обрабатывает заголовки буквально). Режим чтения и
редактор выполняют отрисовку через объявленную зависимость KaTeX в Prism;
токенизатор Markdown поставляется вместе с Prism. Потребителям не нужно
переопределять вторую версию отрисовщика. Диаграммы центрируются вплоть до их
естественной ширины и сжимаются до 75% на узких экранах перед появлением
горизонтальной прокрутки; пользовательские отрисовщики могут использовать те же
правила масштабирования через `diagramMediaStyle(viewBox, fit)` и
`useDiagramFontRevision(fontFamily)` из `@omnitron-dev/prism/components/doc-layout`.

## Единая визуальная система {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ru" />

Цвета берутся из `theme.palette`, а радиусы скругления редактора и графа — из
`theme.shape.borderRadius`. Переопределяйте их через
[тему Prism](./theme.md), а не добавлением глобальных CSS-правил для `button`
или `input`. Научные компоненты также предоставляют две наследуемые
CSS-переменные:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Первая управляет структурными границами. Вторая задаёт фокус клавиатуры и
индикатор вставки в редакторе. Выделение изменяет цвет без сдвига вёрстки.
Узлы React Flow, элементы управления, рёбра и индекс с поддержкой поиска
наследуют ту же палитру. Нативные элементы управления холстом остаются
изолированными в пределах графа.

`className` и `sx` позволяют настраивать композицию для каждого экземпляра.
Подписи графа и редактора настраиваются; передайте объект `labels` для
локализации их элементов управления. Слот `renderDetails` у графа может
содержать специфичную для приложения информацию о версии и проверке, не
связывая Prism с бэкендом этого приложения.

## Разделение семантики документа и знаний {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ru" />

`ResearchEditor` принимает `initialSource`. Его обратный вызов `onChange`
передаёт `ResearchSnapshot`; вызовите `getSource()`, чтобы получить точный
текущий исходный текст. Императивный метод `ResearchEditorHandle.getSnapshot()`
считывает то же состояние, включая последнюю доставленную транзакцию.
Заменяйте ключ React при загрузке другой редакции документа либо явно согласуйте
существующий черновик перед его заменой. `readOnly` отключает редактирование на
самой поверхности contenteditable.

Зарегистрированные научные виджеты используют явные записи типа и версии.
Документ не может авторизовывать новые исполняемые виджеты. Неподдерживаемые
блоки исходного кода сохраняются без изменений, а изменение реестра виджетов
хоста не приводит к сбросу черновика.

`KnowledgeGraph` принимает `KnowledgeGraphData` со стабильными идентификаторами
сущностей и связей. Связи имеют упорядоченные входные и выходные порты: они не
сплющиваются в произвольные попарные рёбра. Компонент проверяет ссылки перед
проекцией и ограничивает отображаемую окрестность с помощью `visibleBudget`.
Опущенные связи подсчитываются явно. Перетаскивание изменяет визуальные
координаты через `onLayoutChange`; оно не изменяет саму связь в графе знаний.

Роли рёбер измеряются и размещаются совместно с неперекрывающимися рамками
подписей, которые также избегают границ узлов. Пунктирные выноски сохраняют
привязку к смещённым подписям; повторяющиеся роли никогда не объединяются.
Параметры `edgeLabelGap` и `edgeLabelMaxWidth` настраивают отступы и перенос
строк. Подгонка вида учитывает границы подписей. Щелчок по линии выбирает
связь; перетаскивание по-прежнему изменяет только координаты. Развёртывание
графа открывает полноэкранный диалог, доступное имя которого берётся из видимого
заголовка графа (`labels.title`), а нажатие Escape или кнопки «Свернуть»
возвращает фокус клавиатуры на встроенную кнопку развёртывания (`labels.expand` /
`labels.collapse`).

Хост отвечает за постоянное хранение, права доступа, выбор версии и проверку
доказательств. Визуальное выделение или отрисованная формула не являются
сертификатом доказательства. Передавайте статус верификации и диагностику со
стороны хоста через `renderDetails` и обычные компоненты Prism.

## Формулы на месте {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ru" />

Строчные и выключные формулы открываются непосредственно внутри документа.
Щёлкните по формуле или перейдите в соседнюю строчную формулу клавишей со
стрелкой. Сочетание `Ctrl/Command + Shift + M` вставляет строчную формулу.
`Escape` или `Enter` возвращают в документ; `Shift + Enter` остаётся доступным
для MathLive. Стрелки на границах выводят курсор из формулы. Выключная формула
без достижимого текстового соседа при выходе создаёт один редактируемый абзац.
Правки формул участвуют в истории отмены и повтора документа, включая
изменения в поле исходного кода LaTeX.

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
локаль MathLive. MathLive использует единые для всего документа локаль и
виртуальную клавиатуру. Редакторы на одной странице должны использовать общую
локаль приложения. Хост может настраивать макросы, строчные сокращения и
привязки клавиш через `math.options`. Это начальные доверенные настройки:
перемонтируйте поле ввода, чтобы их заменить. Импортированный текст документа
никогда не передаёт исполняемую конфигурацию.

`MathInput` также можно использовать самостоятельно. Передайте управляемые
`value` и `onChange`; возврат `false` синхронно отклоняет правку. `onExit`
возвращает фокус хосту, а `onHistory` делегирует отмену и повтор действий его
истории транзакций. `readOnly`, подписи и значение остаются реактивными. Хост
отвечает за хранение черновиков и разрешение конфликтов.

В качестве визуального движка используется
[MathLive](https://mathlive.io/mathfield/guides/integration/), загружаемый при
первом редактировании. Шрифты включены в локальную сборку; компонент не
загружает ресурсы с CDN, звуковые файлы или вычислительный движок. Элементы
управления MUI и цвета клавиатуры наследуют тему Prism. Очиститель (санитайзер)
сохраняет математическую вёрстку, редактируемый приёмник ввода и локальные
иконки SVG, удаляя при этом активную разметку и ссылки на внешние ресурсы. Если
загрузка визуального движка не удалась, поле исходного кода LaTeX остаётся
работоспособным.

Нетронутый блок сохраняет точный исходный текст, включая переводы строк.
Отредактированный блок сериализуется в формате Markdown/LaTeX; соседние
нетронутые блоки остаются побайтово идентичными. Неподдерживаемые математические
метаданные остаются в редакторе блоков с сохранением исходного текста. Пустой
визуальный слот сохраняется явно как `\placeholder{}`. Синтаксические ошибки
остаются видимыми вместе со своим исходным кодом. Ограничения на ввод и размер
документа отклоняют изменение атомарно вместо сохранения усечённого выражения.

Это редактирование нотации. Оно не устанавливает математическую эквивалентность,
не проверяет доказательство и не выдаёт сертификат; эти операции относятся к
службе верификации хоста. Ограничения длины не задают лимит времени выполнения
для произвольного LaTeX или доверенных пользовательских макросов.

### Бейджи наблюдений в графах знаний {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` и `KnowledgeRelation` принимают необязательное поле
`badges: readonly KnowledgeBadge[]`. Каждый бейдж содержит `label` и
необязательный параметр MUI `tone` (`default`, `info`, `success`, `warning`,
`error`). На холсте и в индексе отрисовываются одинаковые переносимые чипы MUI;
текст бейджей участвует в поиске по индексу. Обновление наблюдений сохраняет
идентичность объектов, выделение и структуру инцидентности.

Бейджи представляют собой наблюдения, переданные хостом. Prism не делает выводов
о корректности доказательства или актуальности зависимостей по цвету, связи или
успешной раскладке. Разделяйте независимые измерения, например
`Judgment verified` и `Review dependencies`, и сохраняйте точную идентичность
наблюдения в инспекторе.

Используйте `useKnowledgeNavigation` из
`@omnitron-dev/prism/components/knowledge-graph` при навигации по вложенным
окрестностям (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`,
`KnowledgeViewport`), чтобы фокус и границы повторяющихся портов оставались
предсказуемыми при переходах между графами. Тот же подпуть экспортирует утилиты
модели графа `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph`
и `defaultKnowledgeGraphLabels` для валидации и проекции ограниченных
представлений вне React.

## Совместное редактирование, черновики и процессы рецензирования {#collaborative-editing-and-reviews}

При совместном использовании с
[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) модуль
`@omnitron-dev/prism/components/research-editor` предоставляет сквозные примитивы
для совместного редактирования и рецензирования публикаций:

- **Совместная работа в реальном времени и офлайн-черновики:**
  `CollaborativeResearchEditor` оборачивает `ResearchEditor` с помощью
  `ResearchCollaboration` и `createNetronResearchTransport`, обеспечивая потоковую
  передачу диапазонных правок, выделений участников (`ResearchPeerSelection`),
  истории версий (`ResearchHistoryTransport`) и разрешения конфликтов на уровне
  регионов (`ResearchMergePlan`), одновременно сохраняя надёжные
  офлайн-черновики через `openResearchDraft` и `listResearchDrafts` (с
  генерацией ошибок `ResearchDraftConflictError` или `ResearchDraftRevokedError`
  при конкурентных или отозванных сеансах).
- **Крупные статьи, таблицы и визуальная математика:**
  `createResearchArticle` / `createResearchArticleAsync` индексируют крупные
  научные рукописи в страницы с привязкой к исходным позициям (`ResearchArticle`,
  `ResearchComparison`, `createResearchQuoteMapper`, `researchArticleLimits`,
  `researchLimits`), тогда как `ResearchEditor` поддерживает редактирование
  между страницами статьи, реструктуризацию таблиц в TipTap и сохранение
  черновиков формул при переиндексации.
- **Обсуждения, предложения и рабочие процессы:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` и `ResearchNotifications` связывают
  привязанные к фрагментам ветки обсуждений, `@`-упоминания, предлагаемые
  изменения и многоэтапные состояния согласования с RPC-транспортами
  Titan-Lumen.
- **Маршруты рецензирования, аналитика и входящие:** `ResearchRouteBuilder`
  редактирует условные вложенные маршруты согласования и этапы рецензирования
  (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` и
  `ResearchReviewInsights` фильтруют активные окна рецензирования, обеспечивают
  переход от столбцов трендов к соответствующим документам и экспортируют
  авторизованные отчёты в CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` и `ResearchInbox`
  отображают личные входящие уведомления и синхронизируют отметки о прочтении
  через Netron.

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
